/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Microsoft Corporation. All rights reserved.
 *  Licensed under the MIT License. See License.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

/*
 * Ported to BAT (T1202, PLAN-081 route C). License: ./LICENSE.txt (MIT, the original text).
 * Source: microsoft/vscode extensions/git/src/git.ts
 *         @ 3d82c900b387d9694f7bdc6ebda7218fb334b910
 *
 * Kept (bodies unchanged unless a `BAT (T1202)` comment says otherwise):
 *   `IFileStatus`, `IExecutionResult`, `cpErrorHandler`, `SpawnOptions`, `exec`, `IGitErrorData`,
 *   `GitError`, `IGitOptions`, `getGitErrorCode`, `sanitizePath`, `sanitizeRelativePath`,
 *   `Git` (constructor, `open`, `exec`, `exec2`, `stream`, `_exec`, `spawn`, `getCwd`, `log`),
 *   `GitStatusParser`, `IDotGit`, `Repository` (constructor, `kind`, `git`, `root`, `rootRealPath`,
 *   `exec`, `stream`, `spawn`, `add`, `commit`, `handleCommitError`, `reset`, `revert`, `getStatus`,
 *   `sanitizeRelativePath`); T1212: `Repository.fetch` / `pull` / `push` and their error checks.
 * Left out: everything else (clone, fetchTags, branches, stash, log / diff parsers,
 *   blame, worktrees, `findGit` and its `cp.exec('which git')` string calls, telemetry), and the
 *   `which` / `file-type` / `byline` dependencies. BAT gives the git executable itself.
 *
 * BAT (T1202) changes, each marked in place:
 *   1. `vscode` symbols come from ./vscode-shim (`CancellationToken` → `AbortSignal`).
 *   2. Every git child has a timeout (`SpawnOptions.timeoutMs`, `getStatus({ timeoutMs })`), ended
 *      with `killGitChild` (Windows: the process tree); a git killed by a timeout or a signal is an
 *      error (upstream took the `null` exit code as success).
 *   3. `spawn`: the base env is `IGitOptions.baseEnv` (headless: the scrubbed server env) instead of
 *      `process.env`; `GIT_TERMINAL_PROMPT=0`; on Windows `-c core.longpaths=true` goes first;
 *      `windowsHide: true`.
 *   4. `getStatus` drops `similarityThreshold` (needed `Versions`, not ported).
 *   5. `Repository.logger` is `silentLog` in BAT (upstream lines carry paths; see ./vscode-shim).
 * BAT (T1212) changes, each marked in place:
 *   6. `SpawnOptions.onOutput` (each stdout / stderr chunk, for `--progress`) and `idleTimeoutMs` (kill
 *      after that long without any output; `BatGitErrorCodes.IdleTimeout`).
 *   7. Cancelling (`signal`) ends the child with `killGitChild` (Windows: the process tree), as a timeout.
 *   8. `fetch` / `pull` / `push`: `--progress`; pull's `mode` (`--no-rebase` / `--rebase` / `--ff-only`)
 *      in place of upstream's `rebase` flag; push `--porcelain`; no force push (upstream's `forcePushMode`,
 *      `followTags`, `tags`, `autoStash`, `unshallow` dropped); pull also checks "divergent branches",
 *      "Not possible to fast-forward" and "no tracking information"; push "not currently on a branch".
 *   9. `commit`: `opts.env` (the askpass env of ./askpass-env.ts) goes to the child.
 * BAT (T1213) changes, each marked in place:
 *  10. `Git.execBuffer` / `Repository.execBuffer`: stdin and stdout as raw bytes (`inputBytes`, the
 *      index blob of a partial stage) and `maxStdoutBytes` (the child is killed past it,
 *      `BatGitErrorCodes.OutputTooLarge`). `_exec` (UTF-8 only) is unchanged.
 * BAT (T1220) changes, each marked in place:
 *  11. `spawn`: `LC_ALL` / `LANG` come from `gitChildLocale` (Linux `C.UTF-8`, elsewhere upstream's
 *      `en_US.UTF-8`); BUG-292: a Linux host without `en_US.UTF-8` made the bash wrapper of
 *      ../../child-process-fd-guard.ts print a setlocale warning into every git error.
 * The formatting (tabs, semicolons) is upstream's on purpose, so a later upstream diff applies.
 */

import * as cp from 'child_process';
import { EventEmitter } from 'events';
import * as path from 'path';
import { assign, IDisposable, toDisposable, dispose, splitInChunks, isWindows, relativePathWithNoFallback } from './util';
import { CancellationError, ConfigurationChangeEvent, LogOutputChannel, workspace } from './vscode-shim';
import { CommitOptions, GitErrorCodes } from './constants';
import { killProcessTree } from '../../terminal-server/process-tree';

// https://github.com/microsoft/vscode/issues/65693
const MAX_CLI_LENGTH = 30000;

/**
 * BAT (T1220, BUG-292): `LC_ALL` / `LANG` of a git child on `platform` (the host git runs on).
 * Linux gets `C.UTF-8` (also English, so the stderr checks still match; present on glibc 2.35+ and
 * on distros that lack `en_US.UTF-8`, e.g. WSL Ubuntu 24.04); win32 / darwin keep upstream's value.
 */
export function gitChildLocale(platform: NodeJS.Platform = process.platform): string {
	return platform === 'linux' ? 'C.UTF-8' : 'en_US.UTF-8';
}

/** BAT (T1202): error codes BAT adds next to upstream's `GitErrorCodes`. */
export const BatGitErrorCodes = Object.freeze({
	/** The git child ran past its `timeoutMs` and was killed. */
	Timeout: 'Timeout',
	/** The git child ended on a signal BAT did not send (no exit code). */
	KilledBySignal: 'KilledBySignal',
	/** BAT (T1212): the git child wrote nothing for `idleTimeoutMs` and was killed. */
	IdleTimeout: 'IdleTimeout',
	/** BAT (T1212): pull found divergent branches and no `pull.rebase` / `pull.ff` says how to reconcile them. */
	DivergentBranches: 'DivergentBranches',
	/** BAT (T1212): `pull --ff-only` could not fast-forward. */
	NotFastForward: 'NotFastForward',
	/** BAT (T1212): pull without an upstream ("There is no tracking information for the current branch"). */
	NoTrackingInformation: 'NoTrackingInformation',
	/** BAT (T1213): `execBuffer` stdout passed its `maxStdoutBytes` and the child was killed. */
	OutputTooLarge: 'OutputTooLarge',
	/** BAT (T1212): push on a detached HEAD ("You are not currently on a branch"). */
	DetachedHead: 'DetachedHead',
});

/**
 * BAT (T1202): how a timed-out git child is ended. On Windows `git.exe` (Git for Windows `cmd\git.exe`)
 * is a launcher and a commit may be waiting on a hook, so the whole tree is ended (taskkill /T /F, the
 * existing `killProcessTree`); `child.kill()` alone would leave the real git running and the commit
 * could still land after BAT reported a timeout. Elsewhere `child.kill()` (SIGTERM), as upstream.
 */
function killGitChild(child: cp.ChildProcess): void {
	if (isWindows && child.pid !== undefined) {
		void killProcessTree(child.pid).then(result => {
			if (result !== 'killed') {
				try { child.kill(); } catch { /* already gone */ }
			}
		});
		return;
	}
	try { child.kill(); } catch { /* already gone */ }
}

export interface IDotGit {
	readonly path: string;
	readonly commonPath?: string;
	readonly superProjectPath?: string;
	readonly isBare: boolean;
}

export interface IFileStatus {
	x: string;
	y: string;
	path: string;
	rename?: string;
}

export interface IExecutionResult<T extends string | Buffer> {
	exitCode: number;
	stdout: T;
	stderr: string;
}

function cpErrorHandler(cb: (reason?: any) => void): (reason?: any) => void {
	return err => {
		if (/ENOENT/.test(err.message)) {
			err = new GitError({
				error: err,
				message: 'Failed to execute git (ENOENT)',
				gitErrorCode: GitErrorCodes.NotAGitRepository
			});
		}

		cb(err);
	};
}

export interface SpawnOptions extends cp.SpawnOptions {
	input?: string;
	log?: boolean;
	// BAT (T1202): `cancellationToken?: CancellationToken` → the standard `signal?: AbortSignal`
	// (inherited from `cp.SpawnOptions`, but handled by `exec` below, not passed to `cp.spawn`)
	/** BAT (T1202): kill the child and fail with `BatGitErrorCodes.Timeout` after this many ms. */
	timeoutMs?: number;
	/** BAT (T1212): kill the child and fail with `BatGitErrorCodes.IdleTimeout` after this many ms without any output. */
	idleTimeoutMs?: number;
	/** BAT (T1212): every stdout / stderr chunk as it arrives (`--progress`); never logged. */
	onOutput?: (stream: 'stdout' | 'stderr', chunk: string) => void;
	onSpawn?: (childProcess: cp.ChildProcess) => void;
}

/** BAT (T1213): options of `Git.execBuffer`. */
export interface BufferExecOptions extends Omit<SpawnOptions, 'input' | 'onOutput' | 'idleTimeoutMs'> {
	/** Written to stdin as is (no encoding). */
	inputBytes?: Buffer;
	/** Kill the child once stdout passes this many bytes. */
	maxStdoutBytes?: number;
}

// BAT (T1212): `watch` (onOutput / idleTimeoutMs) added
async function exec(child: cp.ChildProcess, signal?: AbortSignal, timeoutMs?: number, watch: { onOutput?: SpawnOptions['onOutput']; idleTimeoutMs?: number } = {}): Promise<IExecutionResult<Buffer>> {
	if (!child.stdout || !child.stderr) {
		throw new GitError({ message: 'Failed to get stdout or stderr from git process.' });
	}

	if (signal && signal.aborted) {
		throw new CancellationError();
	}

	const disposables: IDisposable[] = [];

	const once = (ee: NodeJS.EventEmitter, name: string, fn: (...args: any[]) => void) => {
		ee.once(name, fn);
		disposables.push(toDisposable(() => ee.removeListener(name, fn)));
	};

	const on = (ee: NodeJS.EventEmitter, name: string, fn: (...args: any[]) => void) => {
		ee.on(name, fn);
		disposables.push(toDisposable(() => ee.removeListener(name, fn)));
	};

	// BAT (T1212): output watch — the idle timer restarts on every chunk.
	let idleTimer: ReturnType<typeof setTimeout> | undefined;
	let onIdle: (() => void) | undefined;
	const touch = () => {
		if (idleTimer !== undefined) {
			clearTimeout(idleTimer);
			idleTimer = setTimeout(() => onIdle?.(), watch.idleTimeoutMs);
		}
	};
	const report = (stream: 'stdout' | 'stderr', b: Buffer) => {
		touch();
		if (watch.onOutput) {
			try { watch.onOutput(stream, b.toString('utf8')); } catch { /* never affect the child */ }
		}
	};

	let result = Promise.all<any>([
		new Promise<number>((c, e) => {
			once(child, 'error', cpErrorHandler(e));
			// BAT (T1202): a child ended by a signal has no exit code; upstream resolved `null`,
			// which `_exec` then took as success. Report it as a failure (-1) instead.
			once(child, 'exit', (code: number | null) => c(code === null ? -1 : code));
		}),
		new Promise<Buffer>(c => {
			const buffers: Buffer[] = [];
			on(child.stdout!, 'data', (b: Buffer) => { buffers.push(b); report('stdout', b); }); // BAT (T1212): report
			once(child.stdout!, 'close', () => c(Buffer.concat(buffers)));
		}),
		new Promise<string>(c => {
			const buffers: Buffer[] = [];
			on(child.stderr!, 'data', (b: Buffer) => { buffers.push(b); report('stderr', b); }); // BAT (T1212): report
			once(child.stderr!, 'close', () => c(Buffer.concat(buffers).toString('utf8')));
		})
	]) as Promise<[number, Buffer, string]>;

	if (signal) {
		const cancellationPromise = new Promise<[number, Buffer, string]>((_, e) => {
			const onAbort = () => {
				// BAT (T1212): the whole tree on Windows (a cancelled push / pull may be running ssh or a hook)
				killGitChild(child);

				e(new CancellationError());
			};
			signal.addEventListener('abort', onAbort, { once: true });
			disposables.push(toDisposable(() => signal.removeEventListener('abort', onAbort)));
		});

		result = Promise.race([result, cancellationPromise]);
	}

	// BAT (T1212): idle timeout — no stdout / stderr for `idleTimeoutMs`.
	if (watch.idleTimeoutMs !== undefined && watch.idleTimeoutMs > 0) {
		const idleTimeoutMs = watch.idleTimeoutMs;
		const idlePromise = new Promise<[number, Buffer, string]>((_, e) => {
			onIdle = () => {
				killGitChild(child);
				e(new GitError({ message: `git wrote nothing for ${idleTimeoutMs}ms`, gitErrorCode: BatGitErrorCodes.IdleTimeout }));
			};
			idleTimer = setTimeout(() => onIdle?.(), idleTimeoutMs);
			disposables.push(toDisposable(() => {
				if (idleTimer !== undefined) {
					clearTimeout(idleTimer);
				}
				idleTimer = undefined;
			}));
		});

		result = Promise.race([result, idlePromise]);
	}

	// BAT (T1202): every git child has a timeout (CLAUDE.md「Child Process Spawning」).
	if (timeoutMs !== undefined && timeoutMs > 0) {
		const timeoutPromise = new Promise<[number, Buffer, string]>((_, e) => {
			const timer = setTimeout(() => {
				killGitChild(child);
				e(new GitError({ message: `git timed out after ${timeoutMs}ms`, gitErrorCode: BatGitErrorCodes.Timeout }));
			}, timeoutMs);
			disposables.push(toDisposable(() => clearTimeout(timer)));
		});

		result = Promise.race([result, timeoutPromise]);
	}

	try {
		const [exitCode, stdout, stderr] = await result;
		return { exitCode, stdout, stderr };
	} finally {
		dispose(disposables);
	}
}

export interface IGitErrorData {
	error?: Error;
	message?: string;
	stdout?: string;
	stderr?: string;
	exitCode?: number;
	gitErrorCode?: string;
	gitCommand?: string;
	gitArgs?: string[];
}

export class GitError extends Error {

	error?: Error;
	stdout?: string;
	stderr?: string;
	exitCode?: number;
	gitErrorCode?: string;
	gitCommand?: string;
	gitArgs?: string[];

	constructor(data: IGitErrorData) {
		super(data.error?.message || data.message || 'Git error');

		this.error = data.error;
		this.stdout = data.stdout;
		this.stderr = data.stderr;
		this.exitCode = data.exitCode;
		this.gitErrorCode = data.gitErrorCode;
		this.gitCommand = data.gitCommand;
		this.gitArgs = data.gitArgs;
	}

	override toString(): string {
		let result = this.message + ' ' + JSON.stringify({
			exitCode: this.exitCode,
			gitErrorCode: this.gitErrorCode,
			gitCommand: this.gitCommand,
			stdout: this.stdout,
			stderr: this.stderr
		}, null, 2);

		if (this.error?.stack) {
			result += this.error.stack;
		}

		return result;
	}
}

export interface IGitOptions {
	gitPath: string;
	userAgent: string;
	version: string;
	env?: { [key: string]: string };
	/**
	 * BAT (T1202): the env every child starts from, read at each spawn. Default `process.env`
	 * (upstream). Headless passes the server env minus `BAT_*` (`isHeadlessScrubbedEnvKey`).
	 */
	baseEnv?: () => NodeJS.ProcessEnv;
}

function getGitErrorCode(stderr: string): string | undefined {
	if (/Another git process seems to be running in this repository|If no other git process is currently running/.test(stderr)) {
		return GitErrorCodes.RepositoryIsLocked;
	} else if (/Authentication failed/i.test(stderr)) {
		return GitErrorCodes.AuthenticationFailed;
	} else if (/Not a git repository/i.test(stderr)) {
		return GitErrorCodes.NotAGitRepository;
	} else if (/bad config file/.test(stderr)) {
		return GitErrorCodes.BadConfigFile;
	} else if (/cannot make pipe for command substitution|cannot create standard input pipe/.test(stderr)) {
		return GitErrorCodes.CantCreatePipe;
	} else if (/Repository not found/.test(stderr)) {
		return GitErrorCodes.RepositoryNotFound;
	} else if (/unable to access/.test(stderr)) {
		return GitErrorCodes.CantAccessRemote;
	} else if (/branch '.+' is not fully merged/.test(stderr)) {
		return GitErrorCodes.BranchNotFullyMerged;
	} else if (/Couldn\'t find remote ref/.test(stderr)) {
		return GitErrorCodes.NoRemoteReference;
	} else if (/A branch named '.+' already exists/.test(stderr)) {
		return GitErrorCodes.BranchAlreadyExists;
	} else if (/'.+' is not a valid branch name/.test(stderr)) {
		return GitErrorCodes.InvalidBranchName;
	} else if (/Please,? commit your changes or stash them/.test(stderr)) {
		return GitErrorCodes.DirtyWorkTree;
	} else if (/detected dubious ownership in repository at/.test(stderr)) {
		return GitErrorCodes.NotASafeGitRepository;
	} else if (/contains modified or untracked files|use --force to delete it/.test(stderr)) {
		return GitErrorCodes.WorktreeContainsChanges;
	} else if (/fatal: '[^']+' already exists/.test(stderr)) {
		return GitErrorCodes.WorktreeAlreadyExists;
	} else if (/is already used by worktree at/.test(stderr)) {
		return GitErrorCodes.WorktreeBranchAlreadyUsed;
	}
	return undefined;
}

// https://github.com/microsoft/vscode/issues/89373
// https://github.com/git-for-windows/git/issues/2478
function sanitizePath(path: string): string {
	return path.replace(/^([a-z]):\\/i, (_, letter) => `${letter.toUpperCase()}:\\`);
}

function sanitizeRelativePath(path: string): string {
	return path.replace(/\\/g, '/');
}

export class Git {

	readonly path: string;
	readonly userAgent: string;
	readonly version: string;
	readonly env: { [key: string]: string };
	// BAT (T1202): see `IGitOptions.baseEnv`
	private readonly baseEnv: () => NodeJS.ProcessEnv;

	private commandsToLog: string[] = [];

	private _onOutput = new EventEmitter();
	get onOutput(): EventEmitter { return this._onOutput; }

	constructor(options: IGitOptions) {
		this.path = options.gitPath;
		this.version = options.version;
		this.userAgent = options.userAgent;
		this.env = options.env || {};
		this.baseEnv = options.baseEnv ?? (() => process.env);

		const onConfigurationChanged = (e?: ConfigurationChangeEvent) => {
			if (e !== undefined && !e.affectsConfiguration('git.commandsToLog')) {
				return;
			}

			const config = workspace.getConfiguration('git');
			this.commandsToLog = config.get<string[]>('commandsToLog', []);
		};

		workspace.onDidChangeConfiguration(onConfigurationChanged, this);
		onConfigurationChanged();
	}

	open(repositoryRoot: string, repositoryRootRealPath: string | undefined, dotGit: IDotGit, logger: LogOutputChannel): Repository {
		return new Repository(this, repositoryRoot, repositoryRootRealPath, dotGit, logger);
	}

	async exec(cwd: string, args: string[], options: SpawnOptions = {}): Promise<IExecutionResult<string>> {
		options = assign({ cwd }, options || {});
		return await this._exec(args, options);
	}

	async exec2(args: string[], options: SpawnOptions = {}): Promise<IExecutionResult<string>> {
		return await this._exec(args, options);
	}

	/**
	 * BAT (T1213): `_exec` with raw bytes — `inputBytes` goes to stdin as is, stdout comes back as a Buffer
	 * (index blobs and diffs of non-UTF-8 files must not be decoded / re-encoded). `maxStdoutBytes`: the
	 * child is killed once stdout passes it (`BatGitErrorCodes.OutputTooLarge`). Never logs the output.
	 */
	async execBuffer(cwd: string, args: string[], options: BufferExecOptions = {}): Promise<IExecutionResult<Buffer>> {
		const { inputBytes, maxStdoutBytes, ...rest } = options;
		const spawnOptions: SpawnOptions = assign({ cwd }, rest);
		if (inputBytes) {
			spawnOptions.stdio = ['pipe', null, null];
		}
		const child = this.spawn(args, spawnOptions);
		let tooLarge = false;
		if (maxStdoutBytes !== undefined && child.stdout) {
			let total = 0;
			child.stdout.on('data', (b: Buffer) => {
				total += b.length;
				if (total > maxStdoutBytes && !tooLarge) {
					tooLarge = true;
					killGitChild(child);
				}
			});
		}
		if (inputBytes) {
			child.stdin!.end(inputBytes);
		}
		const result = await exec(child, spawnOptions.signal, spawnOptions.timeoutMs);
		if (tooLarge) {
			throw new GitError({ message: 'git output too large', gitErrorCode: BatGitErrorCodes.OutputTooLarge, gitCommand: args[0] });
		}
		if (result.exitCode) {
			throw new GitError({
				message: 'Failed to execute git',
				stdout: '',
				stderr: result.stderr,
				exitCode: result.exitCode,
				gitErrorCode: result.exitCode === -1 ? BatGitErrorCodes.KilledBySignal : getGitErrorCode(result.stderr),
				gitCommand: args[0],
				gitArgs: args
			});
		}
		return result;
	}

	stream(cwd: string, args: string[], options: SpawnOptions = {}): cp.ChildProcess {
		options = assign({ cwd }, options || {});
		const child = this.spawn(args, options);

		if (options.log !== false) {
			const startTime = Date.now();
			child.on('exit', (_) => {
				this.log(`> git ${args.join(' ')} [${Date.now() - startTime}ms]${child.killed ? ' (cancelled)' : ''}\n`);
			});
		}

		return child;
	}

	private async _exec(args: string[], options: SpawnOptions = {}): Promise<IExecutionResult<string>> {
		const child = this.spawn(args, options);

		options.onSpawn?.(child);

		if (options.input) {
			child.stdin!.end(options.input, 'utf8');
		}

		const startExec = Date.now();
		let bufferResult: IExecutionResult<Buffer>;

		try {
			// BAT (T1212): + onOutput / idleTimeoutMs
			bufferResult = await exec(child, options.signal, options.timeoutMs, { onOutput: options.onOutput, idleTimeoutMs: options.idleTimeoutMs });
		} catch (ex) {
			if (ex instanceof CancellationError) {
				this.log(`> git ${args.join(' ')} [${Date.now() - startExec}ms] (cancelled)\n`);
			}

			throw ex;
		}

		if (options.log !== false) {
			// command
			this.log(`> git ${args.join(' ')} [${Date.now() - startExec}ms]\n`);

			// stdout
			if (bufferResult.stdout.length > 0 && args.find(a => this.commandsToLog.includes(a))) {
				this.log(`${bufferResult.stdout}\n`);
			}

			// stderr
			if (bufferResult.stderr.length > 0) {
				this.log(`${bufferResult.stderr}\n`);
			}
		}

		const result: IExecutionResult<string> = {
			exitCode: bufferResult.exitCode,
			stdout: bufferResult.stdout.toString('utf8'),
			stderr: bufferResult.stderr
		};

		if (bufferResult.exitCode) {
			return Promise.reject<IExecutionResult<string>>(new GitError({
				message: 'Failed to execute git',
				stdout: result.stdout,
				stderr: result.stderr,
				exitCode: result.exitCode,
				// BAT (T1202): -1 = ended by a signal (see `exec`)
				gitErrorCode: bufferResult.exitCode === -1 ? BatGitErrorCodes.KilledBySignal : getGitErrorCode(result.stderr),
				gitCommand: args[0],
				gitArgs: args
			}));
		}

		return result;
	}

	spawn(args: string[], options: SpawnOptions = {}): cp.ChildProcess {
		if (!this.path) {
			throw new Error('git could not be found in the system.');
		}

		if (!options) {
			options = {};
		}

		if (!options.stdio && !options.input) {
			options.stdio = ['ignore', null, null]; // Unless provided, ignore stdin and leave default streams for stdout and stderr
		}

		// When VS Code is launched by git (ex: as `core.editor` during `git commit`), it
		// inherits the temporary index file of that git command. Using it would make every
		// repository look broken, so ignore it unless it is explicitly provided. Environment
		// variable names are case-insensitive on Windows.
		// BAT (T1202): the base env is `this.baseEnv()` instead of `process.env`.
		const processEnv = { ...this.baseEnv() };
		for (const key of Object.keys(processEnv)) {
			if ((isWindows ? key.toUpperCase() : key) === 'GIT_INDEX_FILE') {
				delete processEnv[key];
			}
		}

		options.env = assign({}, processEnv, this.env, options.env || {}, {
			VSCODE_GIT_COMMAND: args[0],
			LANGUAGE: 'en',
			// BAT (T1220): Linux `C.UTF-8` (BUG-292), elsewhere `en_US.UTF-8` as upstream
			LC_ALL: gitChildLocale(),
			LANG: gitChildLocale(),
			GIT_PAGER: 'cat',
			// BAT (T1202): never wait for a credential prompt (BAT has no askpass)
			GIT_TERMINAL_PROMPT: '0'
		});

		const cwd = this.getCwd(options);
		if (cwd) {
			options.cwd = sanitizePath(cwd);
		}

		// BAT (T1202): the signal and the timeout are handled by `exec` / `getStatus`, not by
		// `cp.spawn` (its own `signal` would kill without a GitError); Windows paths over 260
		// characters need core.longpaths (CLAUDE.md「worktree 隔離派工」, T0583).
		// BAT (T1212): + idleTimeoutMs / onOutput (handled by `exec`)
		const { signal: _signal, timeoutMs: _timeoutMs, idleTimeoutMs: _idleTimeoutMs, onOutput: _onOutput, input: _input, log: _log, onSpawn: _onSpawn, ...spawnOptions } = options;
		const spawnArgs = isWindows ? ['-c', 'core.longpaths=true', ...args] : args;
		const child = cp.spawn(this.path, spawnArgs, { ...spawnOptions, windowsHide: true });

		// Writing to stdin fails with EPIPE when git fails to spawn or exits before
		// reading all of its input. The child's `error`/`exit` events already report
		// the failure, so keep the stream error from becoming an uncaught exception.
		child.stdin?.on('error', () => { });

		return child;
	}

	private getCwd(options: SpawnOptions): string | undefined {
		const cwd = options.cwd;
		if (typeof cwd === 'undefined' || typeof cwd === 'string') {
			return cwd;
		}

		// BAT (T1202): upstream also accepted a `file:` URL here (`fileURLToPath`); BAT passes strings only.
		return undefined;
	}

	private log(output: string): void {
		this._onOutput.emit('log', output);
	}
}

export class GitStatusParser {

	private lastRaw = '';
	private result: IFileStatus[] = [];

	get status(): IFileStatus[] {
		return this.result;
	}

	update(raw: string): void {
		let i = 0;
		let nextI: number | undefined;

		raw = this.lastRaw + raw;

		while ((nextI = this.parseEntry(raw, i)) !== undefined) {
			i = nextI;
		}

		this.lastRaw = raw.substr(i);
	}

	private parseEntry(raw: string, i: number): number | undefined {
		if (i + 4 >= raw.length) {
			return;
		}

		let lastIndex: number;
		const entry: IFileStatus = {
			x: raw.charAt(i++),
			y: raw.charAt(i++),
			rename: undefined,
			path: ''
		};

		// space
		i++;

		if (entry.x === 'R' || entry.y === 'R' || entry.x === 'C') {
			lastIndex = raw.indexOf('\0', i);

			if (lastIndex === -1) {
				return;
			}

			entry.rename = raw.substring(i, lastIndex);
			i = lastIndex + 1;
		}

		lastIndex = raw.indexOf('\0', i);

		if (lastIndex === -1) {
			return;
		}

		entry.path = raw.substring(i, lastIndex);

		// If path ends with slash, it must be a nested git repo
		if (entry.path[entry.path.length - 1] !== '/') {
			this.result.push(entry);
		}

		return lastIndex + 1;
	}
}

export class Repository {

	constructor(
		private _git: Git,
		private repositoryRoot: string,
		private repositoryRootRealPath: string | undefined,
		readonly dotGit: IDotGit,
		private logger: LogOutputChannel
	) {
		this._kind = this.dotGit.commonPath
			? 'worktree'
			: this.dotGit.superProjectPath
				? 'submodule'
				: 'repository';
	}

	private readonly _kind: 'repository' | 'submodule' | 'worktree';
	get kind(): 'repository' | 'submodule' | 'worktree' {
		return this._kind;
	}

	get git(): Git {
		return this._git;
	}

	get root(): string {
		return this.repositoryRoot;
	}

	get rootRealPath(): string | undefined {
		return this.repositoryRootRealPath;
	}

	async exec(args: string[], options: SpawnOptions = {}): Promise<IExecutionResult<string>> {
		return await this.git.exec(this.repositoryRoot, args, options);
	}

	// BAT (T1213): raw-byte exec in the repository root (see `Git.execBuffer`).
	async execBuffer(args: string[], options: BufferExecOptions = {}): Promise<IExecutionResult<Buffer>> {
		return await this.git.execBuffer(this.repositoryRoot, args, options);
	}

	stream(args: string[], options: SpawnOptions = {}): cp.ChildProcess {
		return this.git.stream(this.repositoryRoot, args, options);
	}

	spawn(args: string[], options: SpawnOptions = {}): cp.ChildProcess {
		return this.git.spawn(args, options);
	}

	// BAT (T1202): `opts.timeoutMs` is passed to every git child this method starts.
	async add(paths: string[], opts?: { update?: boolean; timeoutMs?: number }): Promise<void> {
		const args = ['add'];
		const options: SpawnOptions = { timeoutMs: opts?.timeoutMs };

		if (opts && opts.update) {
			args.push('-u');
		} else {
			args.push('-A');
		}

		if (paths && paths.length) {
			for (const chunk of splitInChunks(paths.map(p => this.sanitizeRelativePath(p)), MAX_CLI_LENGTH)) {
				await this.exec(['--literal-pathspecs', ...args, '--', ...chunk], options);
			}
		} else {
			await this.exec([...args, '--', '.'], options);
		}
	}

	// BAT (T1202): `opts.timeoutMs` (BAT option, not in upstream `CommitOptions`) is passed to every
	// git child this method starts, `handleCommitError`'s config reads included.
	// BAT (T1212): `opts.env` (the refusing askpass, ./askpass-env.ts) is passed to the commit child.
	async commit(message: string | undefined, opts: CommitOptions & { timeoutMs?: number; env?: { [key: string]: string } } = Object.create(null)): Promise<void> {
		const args = ['commit', '--quiet'];
		const options: SpawnOptions = { timeoutMs: opts.timeoutMs, ...(opts.env ? { env: opts.env } : {}) };

		if (message) {
			options.input = message;
			args.push('--allow-empty-message', '--file', '-');
		}

		if (opts.verbose) {
			args.push('--verbose');
		}

		if (opts.all) {
			args.push('--all');
		}

		if (opts.amend) {
			args.push('--amend');
		}

		if (!opts.useEditor) {
			if (!message) {
				if (opts.amend) {
					args.push('--no-edit');
				} else {
					options.input = '';
					args.push('--file', '-');
				}
			}

			args.push('--allow-empty-message');
		}

		if (opts.signoff) {
			args.push('--signoff');
		}

		if (opts.signCommit !== undefined) {
			if (opts.signCommit) {
				args.push('-S');
			} else {
				args.push('--no-gpg-sign');
			}
		}

		if (opts.empty) {
			args.push('--allow-empty');
		}

		if (opts.noVerify) {
			args.push('--no-verify');
		}

		if (opts.requireUserConfig ?? true) {
			// Stops git from guessing at user/email
			args.splice(0, 0, '-c', 'user.useConfigOnly=true');
		}

		try {
			await this.exec(args, options);
		} catch (commitErr) {
			await this.handleCommitError(commitErr, opts.timeoutMs);
		}
	}

	private async handleCommitError(commitErr: unknown, timeoutMs?: number): Promise<void> {
		if (commitErr instanceof GitError && /not possible because you have unmerged files/.test(commitErr.stderr || '')) {
			commitErr.gitErrorCode = GitErrorCodes.UnmergedChanges;
			throw commitErr;
		} else if (commitErr instanceof GitError && /Aborting commit due to empty commit message/.test(commitErr.stderr || '')) {
			commitErr.gitErrorCode = GitErrorCodes.EmptyCommitMessage;
			throw commitErr;
		}

		// BAT (T1202): a timeout / signal is the answer; reading the config would not explain it.
		if (commitErr instanceof GitError && (commitErr.gitErrorCode === BatGitErrorCodes.Timeout || commitErr.gitErrorCode === BatGitErrorCodes.KilledBySignal)) {
			throw commitErr;
		}

		try {
			await this.exec(['config', '--get-all', 'user.name'], { timeoutMs });
		} catch (err: any) { // BAT (T1202): `: any` — BAT compiles with useUnknownInCatchVariables
			err.gitErrorCode = GitErrorCodes.NoUserNameConfigured;
			throw err;
		}

		try {
			await this.exec(['config', '--get-all', 'user.email'], { timeoutMs });
		} catch (err: any) { // BAT (T1202): `: any` — BAT compiles with useUnknownInCatchVariables
			err.gitErrorCode = GitErrorCodes.NoUserEmailConfigured;
			throw err;
		}

		throw commitErr;
	}

	// BAT (T1202): ported for completeness (T1202 scope); no BAT channel calls it. Unstage is `revert`.
	async reset(treeish: string, hard: boolean = false, options: SpawnOptions = {}): Promise<void> {
		const args = ['reset', hard ? '--hard' : '--soft', treeish];
		await this.exec(args, options);
	}

	// BAT (T1202): VS Code's "Unstage" runs this with treeish `HEAD`. `options` (timeoutMs) is passed
	// to every git child this method starts.
	async revert(treeish: string, paths: string[], options: SpawnOptions = {}): Promise<void> {
		const result = await this.exec(['branch'], options);
		let args: string[];

		// In case there are no branches, we must use rm --cached
		if (!result.stdout) {
			args = ['rm', '--cached', '-r'];
		} else {
			args = ['reset', '-q', treeish];
		}

		try {
			if (paths && paths.length > 0) {
				for (const chunk of splitInChunks(paths.map(p => this.sanitizeRelativePath(p)), MAX_CLI_LENGTH)) {
					await this.exec(['--literal-pathspecs', ...args, '--', ...chunk], options);
				}
			} else {
				await this.exec([...args, '--', '.'], options);
			}
		} catch (err: any) { // BAT (T1202): `: any` — BAT compiles with useUnknownInCatchVariables
			// In case there are merge conflicts to be resolved, git reset will output
			// some "needs merge" data. We try to get around that.
			if (/([^:]+: needs merge\n)+/m.test(err.stdout || '')) {
				return;
			}

			throw err;
		}
	}

	// BAT (T1212): upstream `fetch`. `cancellationToken` → `options.spawn` (signal, timeouts, onOutput, env);
	// `--progress` added (git prints progress only to a terminal otherwise); `depth` / `silent` dropped
	// (no caller; `VSCODE_GIT_FETCH_SILENT` belongs to VS Code's askpass).
	async fetch(options: { remote?: string; ref?: string; all?: boolean; prune?: boolean; spawn?: SpawnOptions } = {}): Promise<void> {
		const args = ['fetch', '--progress'];
		const spawnOptions: SpawnOptions = {
			...options.spawn,
			env: { ...options.spawn?.env, 'GIT_HTTP_USER_AGENT': this.git.userAgent }
		};

		if (options.remote) {
			args.push(options.remote);

			if (options.ref) {
				args.push(options.ref);
			}
		} else if (options.all) {
			args.push('--all');
		}

		if (options.prune) {
			args.push('--prune');
		}

		try {
			await this.exec(args, spawnOptions);
		} catch (err: any) { // BAT (T1212): `: any` — BAT compiles with useUnknownInCatchVariables
			if (/No remote repository specified\./.test(err.stderr || '')) {
				err.gitErrorCode = GitErrorCodes.NoRemoteRepositorySpecified;
			} else if (/Could not read from remote repository/.test(err.stderr || '')) {
				err.gitErrorCode = GitErrorCodes.RemoteConnectionError;
			} else if (/! \[rejected\].*\(non-fast-forward\)/m.test(err.stderr || '')) {
				// The local branch has outgoing changes and it cannot be fast-forwarded.
				err.gitErrorCode = GitErrorCodes.BranchFastForwardRejected;
			}

			throw err;
		}
	}

	// BAT (T1212): upstream `pull`. `rebase?: boolean` → `mode` (`merge` = `--no-rebase`, `rebase` = `--rebase`,
	// `ff-only` = `--ff-only`; undefined = the user's `pull.rebase` / `pull.ff`); `--progress` added; `tags`,
	// `unshallow`, `autoStash` dropped (BAT never passes them; no `--autostash`, T1209 §5.2); three checks added.
	async pull(mode?: 'merge' | 'rebase' | 'ff-only', remote?: string, branch?: string, options: { spawn?: SpawnOptions } = {}): Promise<void> {
		const args = ['pull', '--progress'];

		if (mode === 'rebase') {
			args.push('--rebase');
		} else if (mode === 'merge') {
			args.push('--no-rebase');
		} else if (mode === 'ff-only') {
			args.push('--ff-only');
		}

		if (remote && branch) {
			args.push(remote);
			args.push(branch);
		}

		try {
			await this.exec(args, {
				...options.spawn,
				env: { ...options.spawn?.env, 'GIT_HTTP_USER_AGENT': this.git.userAgent }
			});
		} catch (err: any) { // BAT (T1212): `: any` — BAT compiles with useUnknownInCatchVariables
			if (/^CONFLICT \([^)]+\): \b/m.test(err.stdout || '')) {
				err.gitErrorCode = GitErrorCodes.Conflict;
			} else if (/Please tell me who you are\./.test(err.stderr || '')) {
				err.gitErrorCode = GitErrorCodes.NoUserNameConfigured;
			} else if (/Need to specify how to reconcile divergent branches/.test(err.stderr || '')) {
				// BAT (T1212): git >= 2.33 without pull.rebase / pull.ff on divergent branches
				err.gitErrorCode = BatGitErrorCodes.DivergentBranches;
			} else if (/Not possible to fast-forward, aborting/.test(err.stderr || '')) {
				err.gitErrorCode = BatGitErrorCodes.NotFastForward; // BAT (T1212)
			} else if (/There is no tracking information for the current branch/.test(err.stderr || '')) {
				err.gitErrorCode = BatGitErrorCodes.NoTrackingInformation; // BAT (T1212)
			} else if (/Could not read from remote repository/.test(err.stderr || '')) {
				err.gitErrorCode = GitErrorCodes.RemoteConnectionError;
			} else if (/Pull(?:ing)? is not possible because you have unmerged files|Cannot pull with rebase: You have unstaged changes|Your local changes to the following files would be overwritten|Please, commit your changes before you can merge/i.test(err.stderr || '')) {
				err.stderr = err.stderr.replace(/Cannot pull with rebase: You have unstaged changes/i, 'Cannot pull with rebase, you have unstaged changes');
				err.gitErrorCode = GitErrorCodes.DirtyWorkTree;
			} else if (/cannot lock ref|unable to update local ref/i.test(err.stderr || '')) {
				err.gitErrorCode = GitErrorCodes.CantLockRef;
			} else if (/cannot rebase onto multiple branches/i.test(err.stderr || '')) {
				err.gitErrorCode = GitErrorCodes.CantRebaseMultipleBranches;
			} else if (/! \[rejected\].*\(would clobber existing tag\)/m.test(err.stderr || '')) {
				err.gitErrorCode = GitErrorCodes.TagConflict;
			}

			throw err;
		}
	}

	// BAT (T1212): upstream `push` without force push (`forcePushMode`), `followTags` and `tags` (T1209 §5.2:
	// no force push in this stage); `--progress` and `--porcelain` (one stable line per ref on stdout) added;
	// "not currently on a branch" added. Returns the porcelain stdout.
	async push(remote?: string, name?: string, setUpstream: boolean = false, options: { spawn?: SpawnOptions } = {}): Promise<string> {
		const args = ['push', '--progress', '--porcelain'];

		if (setUpstream) {
			args.push('-u');
		}

		if (remote) {
			args.push(remote);
		}

		if (name) {
			args.push(name);
		}

		try {
			const result = await this.exec(args, { ...options.spawn, env: { ...options.spawn?.env, 'GIT_HTTP_USER_AGENT': this.git.userAgent } });
			return result.stdout;
		} catch (err: any) { // BAT (T1212): `: any` — BAT compiles with useUnknownInCatchVariables
			if (/^error: failed to push some refs to\b/m.test(err.stderr || '')) {
				err.gitErrorCode = GitErrorCodes.PushRejected;
			} else if (/Permission.*denied/.test(err.stderr || '')) {
				err.gitErrorCode = GitErrorCodes.PermissionDenied;
			} else if (/Could not read from remote repository/.test(err.stderr || '')) {
				err.gitErrorCode = GitErrorCodes.RemoteConnectionError;
			} else if (/^fatal: The current branch .* has no upstream branch/m.test(err.stderr || '')) {
				err.gitErrorCode = GitErrorCodes.NoUpstreamBranch;
			} else if (/You are not currently on a branch/.test(err.stderr || '')) {
				err.gitErrorCode = BatGitErrorCodes.DetachedHead; // BAT (T1212)
			}

			throw err;
		}
	}

	// BAT (T1202): `cancellationToken` → `signal`; `timeoutMs` added; `similarityThreshold` dropped.
	async getStatus(opts?: { limit?: number; ignoreSubmodules?: boolean; untrackedChanges?: 'mixed' | 'separate' | 'hidden'; signal?: AbortSignal; timeoutMs?: number }): Promise<{ status: IFileStatus[]; statusLength: number; didHitLimit: boolean }> {
		if (opts?.signal && opts?.signal.aborted) {
			throw new CancellationError();
		}

		const disposables: IDisposable[] = [];

		const env = { GIT_OPTIONAL_LOCKS: '0' };
		const args = ['status', '-z'];

		if (opts?.untrackedChanges === 'hidden') {
			args.push('-uno');
		} else {
			args.push('-uall');
		}

		if (opts?.ignoreSubmodules) {
			args.push('--ignore-submodules');
		}

		const child = this.stream(args, { env });

		let result = new Promise<{ status: IFileStatus[]; statusLength: number; didHitLimit: boolean }>((c, e) => {
			const parser = new GitStatusParser();

			// BAT (T1202): `code` is null when the child was killed by a signal; that is a failure.
			const onClose = (exitCode: number | null) => {
				if (exitCode !== 0) {
					const stderr = stderrData.join('');
					return e(new GitError({
						message: 'Failed to execute git',
						stderr,
						exitCode: exitCode ?? -1,
						gitErrorCode: exitCode === null ? BatGitErrorCodes.KilledBySignal : getGitErrorCode(stderr),
						gitCommand: 'status',
						gitArgs: args
					}));
				}

				c({ status: parser.status, statusLength: parser.status.length, didHitLimit: false });
			};

			const limit = opts?.limit ?? 10000;
			const onStdoutData = (raw: string) => {
				parser.update(raw);

				if (limit !== 0 && parser.status.length > limit) {
					child.removeListener('close', onClose);
					child.stdout?.removeListener('data', onStdoutData);
					child.kill();

					c({ status: parser.status.slice(0, limit), statusLength: parser.status.length, didHitLimit: true });
				}
			};

			if (child.stdout) {
				child.stdout.setEncoding('utf8');
				child.stdout.on('data', onStdoutData);
			}

			const stderrData: string[] = [];
			if (child.stderr) {
				child.stderr.setEncoding('utf8');
				child.stderr.on('data', raw => stderrData.push(raw as string));
			}

			child.on('error', cpErrorHandler(e));
			child.on('close', onClose);
		});

		if (opts?.signal) {
			const signal = opts.signal;
			const cancellationPromise = new Promise<{ status: IFileStatus[]; statusLength: number; didHitLimit: boolean }>((_, e) => {
				const onAbort = () => {
					try {
						child.kill();
					} catch (err) {
						// noop
					}

					e(new CancellationError());
				};
				signal.addEventListener('abort', onAbort, { once: true });
				disposables.push(toDisposable(() => signal.removeEventListener('abort', onAbort)));
			});

			result = Promise.race([result, cancellationPromise]);
		}

		// BAT (T1202): every git child has a timeout (CLAUDE.md「Child Process Spawning」).
		if (opts?.timeoutMs !== undefined && opts.timeoutMs > 0) {
			const timeoutMs = opts.timeoutMs;
			const timeoutPromise = new Promise<{ status: IFileStatus[]; statusLength: number; didHitLimit: boolean }>((_, e) => {
				const timer = setTimeout(() => {
					killGitChild(child);
					e(new GitError({ message: `git timed out after ${timeoutMs}ms`, gitErrorCode: BatGitErrorCodes.Timeout, gitCommand: 'status' }));
				}, timeoutMs);
				disposables.push(toDisposable(() => clearTimeout(timer)));
			});

			result = Promise.race([result, timeoutPromise]);
		}

		try {
			const { status, statusLength, didHitLimit } = await result;
			return { status, statusLength, didHitLimit };
		}
		finally {
			dispose(disposables);
		}
	}

	private sanitizeRelativePath(filePath: string): string {
		this.logger.trace(`[Git][sanitizeRelativePath] filePath: ${filePath}`);

		// Relative path
		if (!path.isAbsolute(filePath)) {
			filePath = sanitizeRelativePath(filePath);
			this.logger.trace(`[Git][sanitizeRelativePath] relativePath (noop): ${filePath}`);
			return filePath;
		}

		let relativePath: string | undefined;

		// Repository root real path
		if (this.repositoryRootRealPath) {
			relativePath = relativePathWithNoFallback(this.repositoryRootRealPath, filePath);
			if (relativePath) {
				relativePath = sanitizeRelativePath(relativePath);
				this.logger.trace(`[Git][sanitizeRelativePath] relativePath (real path): ${relativePath}`);
				return relativePath;
			}
		}

		// Repository root path
		relativePath = relativePathWithNoFallback(this.repositoryRoot, filePath);
		if (relativePath) {
			relativePath = sanitizeRelativePath(relativePath);
			this.logger.trace(`[Git][sanitizeRelativePath] relativePath (path): ${relativePath}`);
			return relativePath;
		}

		// Fallback to relative()
		filePath = sanitizeRelativePath(path.relative(this.repositoryRoot, filePath));
		this.logger.trace(`[Git][sanitizeRelativePath] relativePath (fallback): ${filePath}`);
		return filePath;
	}
}

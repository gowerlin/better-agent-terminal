/**
 * T1202 (PLAN-081 route C): the few `vscode` symbols the ported `git.ts` uses, as local stand-ins.
 * BAT code (not ported). 🔴 No `electron` import and nothing done at import time: the module is
 * loaded by the headless bat-server too.
 *
 * | upstream `vscode` symbol              | here                                                         |
 * |---------------------------------------|--------------------------------------------------------------|
 * | `workspace.getConfiguration('git')`   | `workspace.getConfiguration()` → every `get` returns the default (BAT has no git settings yet) |
 * | `workspace.onDidChangeConfiguration`  | never fires                                                  |
 * | `ConfigurationChangeEvent`            | same shape                                                   |
 * | `LogOutputChannel`                    | `LogOutputChannel` below; `silentLog` drops everything       |
 * | `CancellationToken`                   | `AbortSignal` (`SpawnOptions.signal` in git.ts)              |
 * | `CancellationError`                   | `CancellationError` below                                    |
 * | `Uri`                                 | path strings (only `Git.getCwd` took one; the ported code keeps string cwd) |
 * | `Progress`                            | not needed (only `clone` used it, not ported)                |
 *
 * 🔴 Logging: upstream writes every command line (`> git add -- <paths>`) and `trace` lines with file
 * paths to its output channel. BAT must not log paths or commit messages (T1202), so the ported code
 * gets `silentLog` and nobody listens to `Git.onOutput`; what BAT logs (subcommand, file count, ms,
 * result) is written by `electron/git/vscode-git/bat-git-service.ts`.
 */

export interface ConfigurationChangeEvent {
	affectsConfiguration(section: string): boolean;
}

export interface WorkspaceConfiguration {
	get<T>(section: string, defaultValue: T): T;
}

export interface Disposable {
	dispose(): void;
}

export const workspace = {
	getConfiguration(_section?: string): WorkspaceConfiguration {
		return { get: <T>(_key: string, defaultValue: T): T => defaultValue };
	},
	onDidChangeConfiguration(_listener: (e: ConfigurationChangeEvent) => unknown, _thisArg?: unknown): Disposable {
		return { dispose: () => { /* never fires */ } };
	},
};

export interface LogOutputChannel {
	trace(message: string, ...args: unknown[]): void;
	debug(message: string, ...args: unknown[]): void;
	info(message: string, ...args: unknown[]): void;
	warn(message: string, ...args: unknown[]): void;
	error(error: string | Error, ...args: unknown[]): void;
}

/** The only logger the ported code gets: its lines can carry paths, so none are kept. */
export const silentLog: LogOutputChannel = {
	trace: () => { /* dropped */ },
	debug: () => { /* dropped */ },
	info: () => { /* dropped */ },
	warn: () => { /* dropped */ },
	error: () => { /* dropped */ },
};

/** Same name and message as `vscode.CancellationError`. */
export class CancellationError extends Error {
	constructor() {
		super('Canceled');
		this.name = 'Canceled';
	}
}

/**
 * T1202 (PLAN-081 route C): BAT's Git write operations on top of the ported VS Code `git.ts`
 * (./git.ts). BAT code (not ported). Used by `git:changes` / `git:stage` / `git:unstage` / `git:commit`
 * (`registerGitHandlers`, electron/handlers/git.ts), so the Electron main process and the headless
 * bat-server run the same code.
 *
 * 🔴 No `electron` import, nothing done at import time (no `app.getPath`): headless loads it.
 * 🔴 Every git child: `spawn` + array args + timeout (`GIT_WRITE_TIMEOUTS_MS`), `GIT_TERMINAL_PROMPT=0`,
 *    Windows `-c core.longpaths=true` (both in ./git.ts `Git.spawn`). Paths go after `--` with
 *    `--literal-pathspecs`; each one must resolve under the repository root (`resolveRepoPaths`).
 *    The commit message goes on stdin (`git commit --file -`), never through a shell.
 * 🔴 Logging (`[git-write]`): operation, file count, ms and result code only — never a path, the commit
 *    message or git's output (`formatGitWriteLog`).
 * Writes to one repository run one at a time (`RepoQueue`), so two clicks never race on `index.lock`.
 *
 * T1212 (PLAN-081): `git:sync-state` / `git:fetch` / `git:pull` / `git:push` / `git:remote-progress` /
 * `git:cancel` / `git:abort-operation`. fetch / pull / push / commit get the refusing askpass
 * (./askpass-env.ts), so a prompt fails at once instead of waiting; fetch / pull / push have an idle
 * timeout, a total limit and a cancel (the process tree). 🔴 Logging (`[git-remote]`): operation, ms, result
 * code and reason only — never a URL, a branch / remote name or git's output (`formatGitRemoteLog`).
 *
 * T1213 (PLAN-081 P1): `git:file-diff` / `git:stage-hunks` — one side's diff of one file, and stage /
 * unstage of whole hunks by rebuilding the index blob on the host (route C, ./hunk-stage.ts). The window
 * sends hunk indexes and the host's `diffId` only (never content); the host re-reads the diff and refuses
 * with `STALE` when it changed. Raw bytes throughout (`execBuffer`); `hash-object -w --stdin` 🔴 without
 * `--path`. Logged as `[git-write] file-diff|stage-hunks|unstage-hunks files=1 …` (no path, no content).
 *
 * T1219 (PLAN-081 P2): `git:stage-lines` — the same rebuild with single `+` / `-` lines chosen (indexes only).
 * `git:file-diff` now gives hunks for an untracked text file (base = empty; the file's clean form, written
 * with `update-index --add --cacheinfo`, 🔴 never `git add -N`) and for the staged side of a rename git detects
 * (base = `HEAD:<old path>`, written back to the new path). Logged as `stage-lines|unstage-lines`.
 *
 * T1214 (PLAN-081): `git:commit-context` — read only: the staged numstat, the staged diff cut to
 * `GIT_COMMIT_CONTEXT_DIFF_MAX_CHARS` and the last `GIT_COMMIT_CONTEXT_SUBJECTS` commit subjects, the input of
 * the AI commit message (electron/git-commit-message.ts, local main process). Logged as
 * `[git-write] commit-context files=<n> …` (no path, no diff, no subject).
 */
import { createHash } from 'crypto'
import { promises as fsp } from 'fs'
import * as path from 'path'
import { performance } from 'perf_hooks'
import { BatGitErrorCodes, Git, GitError, Repository, type IFileStatus, type SpawnOptions } from './git'
import { GitErrorCodes } from './constants'
import { isDescendant, pathEquals } from './util'
import { CancellationError, silentLog } from './vscode-shim'
import { refusingAskpassEnv } from './askpass-env'
import { DiffParseError, StaleDiffError, looksBinary, parseGitDiff, rebuildBlob, takeHunks, type ParsedGitDiff, type RawHunk } from './hunk-stage'
import { ProgressReader, classifyGitFailure, isSafeRefName, maskUrlCredentials, parsePushPorcelain, pushWasRejected, stripProgressLines } from './git-remote-model'
// Type-only (erased at build): the one definition of the channel shapes, shared with the renderer.
import type {
  GitAbortKind, GitChangeEntry, GitChangesResult, GitCommitResult, GitFailureReason, GitInProgress, GitPullMode,
  GitRemoteOp, GitRemoteOpResult, GitRemoteProgress, GitSyncState, GitSyncStateResult, GitWriteCode, GitWriteFailure,
  GitWriteResult,
  GitDiffHunk, GitDiffLine, GitDiffSide, GitFileDiffResult, GitWholeFileReason, GitLineSelection,
  GitCommitContextFile, GitCommitContextResult,
} from '../../../src/components/git-panel/git-write-types'

/**
 * Timeouts per git child. status 5 s (same as the existing `git:status`); add / reset 30 s (large
 * files are hashed into the object store); commit 60 s (hooks such as pre-commit lint run inside it).
 */
export const GIT_WRITE_TIMEOUTS_MS = Object.freeze({
  status: 5_000, add: 30_000, reset: 30_000, commit: 60_000, revParse: 5_000,
  // T1213: `git diff` of one file (same 10 s as `git:diff`); ls-files / ls-tree / cat-file / check-attr
  diff: 10_000, read: 10_000,
})

export type GitWriteTimeouts = { [K in keyof typeof GIT_WRITE_TIMEOUTS_MS]: number }

/**
 * T1212: fetch / pull / push have no fixed short timeout (a large fetch takes minutes): `idle` — killed
 * after this long without any output (`--progress` writes while it works) — and `total`. `commitSigned`:
 * the commit timeout when `commit.gpgsign` is true, so a GUI pinentry has time (T1209 §6.2 B). `query`:
 * each config / state read; `abort`: `merge --abort` / `rebase --abort`.
 */
export const GIT_REMOTE_TIMEOUTS_MS = Object.freeze({ idle: 60_000, total: 30 * 60_000, commitSigned: 180_000, query: 5_000, abort: 30_000 })

export type GitRemoteTimeouts = { [K in keyof typeof GIT_REMOTE_TIMEOUTS_MS]: number }

/** The window names its operation with this (`git:remote-progress` / `git:cancel`). */
export const GIT_REMOTE_OP_ID_RE = /^[A-Za-z0-9_-]{8,64}$/

/** At most this many paths per stage / unstage request. */
export const GIT_WRITE_MAX_PATHS = 2_000
/** A single path longer than this is refused (Windows long paths fit well under it). */
export const GIT_WRITE_MAX_PATH_CHARS = 4_096
/** The commit message is at most this many UTF-16 code units. */
export const GIT_COMMIT_MESSAGE_MAX_CHARS = 64 * 1024
/** `detail` (git's stderr / stdout, shown in the panel) is cut to this many characters. */
export const GIT_ERROR_DETAIL_MAX_CHARS = 600
/** `git:changes` lists at most this many entries (upstream `getStatus` default is 10,000). */
export const GIT_CHANGES_LIMIT = 5_000

export type { GitChangeEntry, GitChangesResult, GitCommitResult, GitWriteCode, GitWriteFailure, GitWriteResult }

export interface GitWriteServiceOptions {
  /** git executable (Electron `git`, headless its resolved path). */
  gitPath: () => string
  /** Env every git child starts from (default `process.env`). */
  baseEnv?: () => NodeJS.ProcessEnv
  timeouts?: Partial<GitWriteTimeouts>
  /** Monotonic clock (default `performance.now()`). */
  now?: () => number
  /** `[git-write]` sink (default none). */
  log?: (line: string) => void
  /** T1212: the refusing askpass script (`findAskpassScript`), read per operation; undefined = none. */
  askpassScript?: () => string | undefined
  remoteTimeouts?: Partial<GitRemoteTimeouts>
  /** T1212 test seam (default `process.platform`). */
  platform?: NodeJS.Platform
}

export type GitWriteOp = 'changes' | 'stage' | 'unstage' | 'commit' | 'file-diff' | 'stage-hunks' | 'unstage-hunks' | 'stage-lines' | 'unstage-lines' | 'commit-context'

/** T1214: `git:commit-context` sends at most this many characters of the staged diff (cut at a line boundary). */
export const GIT_COMMIT_CONTEXT_DIFF_MAX_CHARS = 60_000
/** T1214: a staged diff over this many bytes is not read at all (the numstat summary only, `truncated: true`). */
export const GIT_COMMIT_CONTEXT_READ_MAX_BYTES = 4 * 1024 * 1024
/** T1214: at most this many files in the numstat summary. */
export const GIT_COMMIT_CONTEXT_MAX_FILES = 300
/** T1214: this many recent commit subjects (the style examples). */
export const GIT_COMMIT_CONTEXT_SUBJECTS = 20
/** T1214: each subject is cut to this many characters. */
export const GIT_COMMIT_CONTEXT_SUBJECT_MAX_CHARS = 200

/** T1214: `diff` cut to `max` characters at the last line break before it; `truncated` when anything was cut. */
export function truncateDiff(diff: string, max: number = GIT_COMMIT_CONTEXT_DIFF_MAX_CHARS): { diff: string; truncated: boolean } {
  if (diff.length <= max) return { diff, truncated: false }
  const cut = diff.slice(0, max)
  const nl = cut.lastIndexOf('\n')
  return { diff: nl > 0 ? cut.slice(0, nl + 1) : cut, truncated: true }
}

/** T1214: `git diff --cached --numstat -z` → files (binary: `-\t-`). Renames (`-z` gives old and new as two fields) keep the new path. */
export function parseNumstatZ(out: string): GitCommitContextFile[] {
  const fields = out.split('\0')
  const files: GitCommitContextFile[] = []
  for (let i = 0; i < fields.length; i++) {
    const m = /^(-|\d+)\t(-|\d+)\t([\s\S]*)$/.exec(fields[i])
    if (!m) continue
    let filePath = m[3]
    if (filePath === '') {
      // rename / copy: `<a>\t<d>\t\0<old>\0<new>\0`
      filePath = fields[i + 2] ?? fields[i + 1] ?? ''
      i += 2
    }
    const binary = m[1] === '-' && m[2] === '-'
    files.push({ path: filePath, added: binary ? 0 : Number(m[1]), deleted: binary ? 0 : Number(m[2]), binary })
  }
  return files
}

/** T1213: a diff (or blob) over this many bytes is whole-file only — the 5 MB of `git:diff`. */
export const GIT_FILE_DIFF_MAX_BYTES = 5 * 1024 * 1024
/** T1213: at most this many hunks per `git:stage-hunks` request. */
export const GIT_STAGE_HUNKS_MAX = 10_000
/** T1219: at most this many lines (all hunks together) per `git:stage-lines` request. */
export const GIT_STAGE_LINES_MAX = 200_000
/** T1213: fixed `git diff` options — not affected by color.diff / diff.external / textconv / diff.noprefix. */
export const GIT_FILE_DIFF_ARGS: readonly string[] = Object.freeze(['--no-color', '--no-ext-diff', '--no-textconv', '--src-prefix=a/', '--dst-prefix=b/'])
const DIFF_ID_RE = /^[0-9a-f]{64}$/
const OBJECT_ID_RE = /^[0-9a-f]{40}(?:[0-9a-f]{24})?$/
const MODE_RE = /^1[0-7]{5}$/
/** Pathspecs of the T1213 reads are literal (no glob / magic), like `--literal-pathspecs` of the T1202 writes. */
const LITERAL_ENV = Object.freeze({ GIT_LITERAL_PATHSPECS: '1' })

export type GitRemoteLogOp = GitRemoteOp | 'sync-state' | `abort-${GitAbortKind}`

/** T1212: the `[git-remote]` line: operation, ms, result code and reason. 🔴 Nothing else (no URL, no name, no output). */
export function formatGitRemoteLog(op: GitRemoteLogOp, ms: number, result: 'ok' | GitWriteCode, reason?: GitFailureReason): string {
  return `[git-remote] ${op} ${Math.round(ms)}ms ${result}${result !== 'ok' && reason && /^[a-z-]+$/.test(reason) ? `/${reason}` : ''}`
}

/** The `[git-write]` line: operation, file count, ms, result. 🔴 Nothing else. */
export function formatGitWriteLog(op: GitWriteOp, files: number, ms: number, result: 'ok' | GitWriteCode, gitErrorCode?: string): string {
  const code = result === 'GIT_ERROR' && gitErrorCode && /^[A-Za-z]+$/.test(gitErrorCode) ? `${result}/${gitErrorCode}` : result
  return `[git-write] ${op} files=${files} ${Math.round(ms)}ms ${code}`
}

function fail(code: GitWriteCode, extra: Omit<GitWriteFailure, 'ok' | 'code'> = {}): GitWriteFailure {
  return { ok: false, code, ...extra }
}

function detailOf(err: GitError): string | undefined {
  // T1212: `user:password@` of remote URLs masked (fetch / pull / push print the URL); `--progress` lines dropped
  const text = maskUrlCredentials(stripProgressLines((err.stderr && err.stderr.trim()) || '').trim() || (err.stdout && err.stdout.trim()) || '')
  if (!text) return undefined
  return text.length > GIT_ERROR_DETAIL_MAX_CHARS ? `${text.slice(0, GIT_ERROR_DETAIL_MAX_CHARS)}…` : text
}

/** A thrown error → the result the renderer gets. */
export function failureFromError(err: unknown): GitWriteFailure {
  if (err instanceof CancellationError) return fail('CANCELLED') // T1212
  if (err instanceof GitError) {
    if (err.gitErrorCode === BatGitErrorCodes.Timeout) return fail('TIMEOUT', { gitErrorCode: err.gitErrorCode })
    if (err.gitErrorCode === BatGitErrorCodes.IdleTimeout) return fail('TIMEOUT', { gitErrorCode: err.gitErrorCode }) // T1212
    if (err.gitErrorCode === GitErrorCodes.NotAGitRepository) return fail('NOT_A_REPO', { gitErrorCode: err.gitErrorCode })
    return fail('GIT_ERROR', { ...(err.gitErrorCode ? { gitErrorCode: err.gitErrorCode } : {}), ...(detailOf(err) ? { detail: detailOf(err) } : {}) })
  }
  return fail('GIT_ERROR')
}

/**
 * Request paths → repository-relative `/` paths, or null when any one is refused: not a non-empty
 * string, has a NUL, longer than `GIT_WRITE_MAX_PATH_CHARS`, or does not resolve strictly under `root`
 * (`..`, an absolute path elsewhere, the root itself). Relative paths are taken relative to `root`
 * (git status prints them that way). Duplicates are dropped.
 */
export function resolveRepoPaths(root: string, paths: readonly unknown[]): string[] | null {
  const out: string[] = []
  const seen = new Set<string>()
  for (const p of paths) {
    if (typeof p !== 'string' || p.length === 0 || p.length > GIT_WRITE_MAX_PATH_CHARS || p.includes('\0')) return null
    const resolved = path.resolve(root, p)
    if (pathEquals(root, resolved) || !isDescendant(root, resolved)) return null
    const relative = path.relative(root, resolved).split(path.sep).join('/')
    if (!relative || relative === '..' || relative.startsWith('../') || path.isAbsolute(relative)) return null
    if (!seen.has(relative)) {
      seen.add(relative)
      out.push(relative)
    }
  }
  return out
}

/** Runs the writes of one repository one after another. */
class RepoQueue {
  private readonly tails = new Map<string, Promise<unknown>>()

  run<T>(key: string, task: () => Promise<T>): Promise<T> {
    const previous = this.tails.get(key) ?? Promise.resolve()
    const next = previous.then(task, task)
    const tail = next.then(() => undefined, () => undefined)
    this.tails.set(key, tail)
    void tail.then(() => {
      if (this.tails.get(key) === tail) this.tails.delete(key)
    })
    return next
  }
}

export interface GitWriteService {
  changes(cwd: unknown): Promise<GitChangesResult>
  /** T1213 */
  fileDiff(cwd: unknown, path: unknown, side: unknown): Promise<GitFileDiffResult>
  /** T1213: whole hunks of `side`'s diff — `unstaged` stages them, `staged` unstages them. */
  stageHunks(cwd: unknown, path: unknown, side: unknown, diffId: unknown, hunks: unknown): Promise<GitWriteResult>
  /** T1219: single `+` / `-` lines (`GitLineSelection[]`) of `side`'s diff, same direction as `stageHunks`. */
  stageLines(cwd: unknown, path: unknown, side: unknown, diffId: unknown, selection: unknown): Promise<GitWriteResult>
  stage(cwd: unknown, paths: unknown): Promise<GitWriteResult>
  unstage(cwd: unknown, paths: unknown): Promise<GitWriteResult>
  commit(cwd: unknown, message: unknown, options?: unknown): Promise<GitCommitResult>
  /** T1214: staged summary + cut staged diff + recent subjects (read only; the AI commit message input). */
  commitContext(cwd: unknown): Promise<GitCommitContextResult>
  /** T1212 */
  syncState(cwd: unknown): Promise<GitSyncStateResult>
  /** T1212: `owner` = the caller (window / connection); progress and cancel answer only their owner. */
  remote(op: GitRemoteOp, owner: string, cwd: unknown, options: unknown): Promise<GitRemoteOpResult>
  progress(owner: string, opId: unknown): GitRemoteProgress
  cancel(owner: string, opId: unknown): GitWriteResult
  abortOperation(cwd: unknown, kind: unknown): Promise<GitSyncStateResult>
}

interface RunningRemoteOp {
  op: GitRemoteOp
  owner: string
  controller: AbortController
  reader: ProgressReader
  started: number
}

const PULL_MODES: ReadonlySet<string> = new Set<GitPullMode>(['merge', 'rebase', 'ff-only'])
const ABORT_KINDS: ReadonlySet<string> = new Set<GitAbortKind>(['merge', 'rebase', 'cherry-pick'])

export function createGitWriteService(opts: GitWriteServiceOptions): GitWriteService {
  const timeouts: GitWriteTimeouts = { ...GIT_WRITE_TIMEOUTS_MS, ...opts.timeouts }
  const remoteTimeouts: GitRemoteTimeouts = { ...GIT_REMOTE_TIMEOUTS_MS, ...opts.remoteTimeouts }
  const platform = opts.platform ?? process.platform
  const baseEnv = opts.baseEnv ?? (() => process.env)
  const running = new Map<string, RunningRemoteOp>()
  const busyRoots = new Set<string>()
  const now = opts.now ?? (() => performance.now())
  const log = opts.log ?? (() => { /* none */ })
  const queue = new RepoQueue()
  const makeGit = () => new Git({ gitPath: opts.gitPath(), userAgent: 'bat', version: '', baseEnv: opts.baseEnv })

  /** `cwd` → the repository it is in (root from `git rev-parse --show-toplevel`). */
  async function openRepository(cwd: string): Promise<Repository | GitWriteFailure> {
    const git = makeGit()
    let top: string
    try {
      top = (await git.exec(cwd, ['rev-parse', '--show-toplevel'], { timeoutMs: timeouts.revParse, log: false })).stdout.trim()
    } catch (err) {
      const failure = failureFromError(err)
      // `rev-parse` outside a repository: "fatal: not a git repository" (NotAGitRepository), or the
      // cwd does not exist (spawn ENOENT, mapped to NotAGitRepository upstream).
      return failure.code === 'TIMEOUT' ? failure : fail('NOT_A_REPO')
    }
    if (!top) return fail('NOT_A_REPO')
    const root = path.resolve(top)
    let realRoot: string | undefined
    try { realRoot = await fsp.realpath(root) } catch { realRoot = undefined }
    return git.open(root, realRoot, { path: path.join(root, '.git'), isBare: false }, silentLog)
  }

  async function timed<T extends { ok: boolean }>(op: GitWriteOp, files: () => number, task: () => Promise<T>): Promise<T> {
    const started = now()
    let result: T
    try {
      result = await task()
    } catch (err) {
      result = failureFromError(err) as unknown as T
    }
    const failure = result as unknown as GitWriteFailure
    try {
      log(formatGitWriteLog(op, files(), now() - started, result.ok ? 'ok' : failure.code, result.ok ? undefined : failure.gitErrorCode))
    } catch { /* never affect the call */ }
    return result
  }

  /** T1212: one config value of the repository (`git config --get`), undefined when unset / unreadable. */
  async function readConfig(repository: Repository, key: string, type?: 'bool'): Promise<string | undefined> {
    try {
      const args = type ? ['config', `--type=${type}`, '--get', key] : ['config', '--get', key]
      const value = (await repository.exec(args, { timeoutMs: remoteTimeouts.query, log: false })).stdout.trim()
      return value || undefined
    } catch {
      return undefined
    }
  }

  /** T1212: the refusing askpass env of one git child (./askpass-env.ts rules). */
  async function askpassEnvFor(repository: Repository): Promise<Record<string, string>> {
    let script: string | undefined
    try { script = opts.askpassScript?.() } catch { script = undefined }
    if (!script) return {}
    return refusingAskpassEnv({ baseEnv: baseEnv(), coreAskPass: await readConfig(repository, 'core.askPass'), script, platform })
  }

  /** T1212: branch / upstream / remotes / ahead-behind / merge-rebase state. Each read may fail on its own. */
  async function readState(repository: Repository): Promise<GitSyncState> {
    const read = async (args: string[]): Promise<string | null> => {
      try {
        return (await repository.exec(args, { timeoutMs: remoteTimeouts.query, log: false })).stdout.trim()
      } catch {
        return null
      }
    }
    const branch = (await read(['symbolic-ref', '--short', '-q', 'HEAD'])) || null
    const upstream = branch ? (await read(['rev-parse', '--abbrev-ref', '--symbolic-full-name', '@{u}'])) || null : null
    const remotes = ((await read(['remote'])) ?? '').split(/\r?\n/).map(r => r.trim()).filter(Boolean)
    let ahead: number | null = null
    let behind: number | null = null
    if (upstream) {
      const counts = /^(\d+)\s+(\d+)$/.exec((await read(['rev-list', '--left-right', '--count', '@{u}...HEAD'])) ?? '')
      if (counts) {
        behind = Number(counts[1])
        ahead = Number(counts[2])
      }
    }
    let inProgress: GitInProgress = null
    const gitDir = await read(['rev-parse', '--git-dir'])
    if (gitDir) {
      const dir = path.resolve(repository.root, gitDir)
      const has = async (name: string) => { try { await fsp.stat(path.join(dir, name)); return true } catch { return false } }
      if (await has('rebase-merge') || await has('rebase-apply')) inProgress = 'rebase'
      else if (await has('MERGE_HEAD')) inProgress = 'merge'
      else if (await has('CHERRY_PICK_HEAD')) inProgress = 'cherry-pick'
    }
    return { branch, detached: branch === null, upstream, remotes, ahead, behind, inProgress }
  }

  async function timedRemote<T extends { ok: boolean }>(op: GitRemoteLogOp, task: () => Promise<T>): Promise<T> {
    const started = now()
    let result: T
    try {
      result = await task()
    } catch (err) {
      result = failureFromError(err) as unknown as T
    }
    const failure = result as unknown as GitWriteFailure
    try {
      log(formatGitRemoteLog(op, now() - started, result.ok ? 'ok' : failure.code, result.ok ? undefined : failure.reason))
    } catch { /* never affect the call */ }
    return result
  }

  /** T1212: the pull choice the user asked to remember — this repository only (`--local`), never global. */
  async function rememberPullMode(repository: Repository, mode: 'merge' | 'rebase'): Promise<void> {
    try {
      await repository.exec(['config', '--local', 'pull.rebase', mode === 'rebase' ? 'true' : 'false'], { timeoutMs: remoteTimeouts.query, log: false })
    } catch { /* the pull itself is the answer; a failed write is not reported separately */ }
  }

  function writePaths(op: 'stage' | 'unstage', cwd: unknown, paths: unknown): Promise<GitWriteResult> {
    let count = 0
    return timed<GitWriteResult>(op, () => count, async () => {
      if (typeof cwd !== 'string' || !cwd || !Array.isArray(paths) || paths.length === 0 || paths.length > GIT_WRITE_MAX_PATHS) {
        return fail('INVALID_ARGS')
      }
      const repository = await openRepository(cwd)
      if (!(repository instanceof Repository)) return repository
      const relative = resolveRepoPaths(repository.root, paths)
      if (!relative) return fail('PATH_OUTSIDE_REPO')
      count = relative.length
      return queue.run(repository.root, async () => {
        if (op === 'stage') await repository.add(relative, { timeoutMs: timeouts.add })
        else await repository.revert('HEAD', relative, { timeoutMs: timeouts.reset })
        return { ok: true as const }
      })
    })
  }

  // ── T1213: one side's diff of one file, and stage / unstage of whole hunks (route C) ──

  interface TreeEntry { mode: string; hash: string; stage: number }

  /** `<mode> <hash> <stage>\t<path>` (ls-files -s) or `<mode> <type> <hash>\t<path>` (ls-tree) records of exactly `rel`. */
  function parseEntries(out: Buffer, rel: string, tree: boolean): TreeEntry[] {
    const entries: TreeEntry[] = []
    for (const record of out.toString('utf8').split('\0')) {
      const tab = record.indexOf('\t')
      if (tab < 0 || record.slice(tab + 1) !== rel) continue
      const f = record.slice(0, tab).split(' ')
      const entry = tree ? { mode: f[0], hash: f[2], stage: 0 } : { mode: f[0], hash: f[1], stage: Number(f[2]) }
      if (MODE_RE.test(entry.mode) && OBJECT_ID_RE.test(entry.hash ?? '') && Number.isInteger(entry.stage)) entries.push(entry)
    }
    return entries
  }

  async function indexEntries(repository: Repository, rel: string): Promise<TreeEntry[]> {
    const out = await repository.execBuffer(['ls-files', '--stage', '-z', '--', rel], { timeoutMs: timeouts.read, env: LITERAL_ENV, log: false })
    return parseEntries(out.stdout, rel, false)
  }

  /** The HEAD entry, or null (not in HEAD, or no HEAD yet). */
  async function headEntry(repository: Repository, rel: string): Promise<TreeEntry | null> {
    try {
      const out = await repository.execBuffer(['ls-tree', '-z', '--full-tree', 'HEAD', '--', rel], { timeoutMs: timeouts.read, env: LITERAL_ENV, log: false })
      return parseEntries(out.stdout, rel, true)[0] ?? null
    } catch {
      return null
    }
  }

  async function readBlob(repository: Repository, hash: string): Promise<Buffer> {
    return (await repository.execBuffer(['cat-file', 'blob', hash], { timeoutMs: timeouts.read, maxStdoutBytes: GIT_FILE_DIFF_MAX_BYTES, log: false })).stdout
  }

  /** `filter` / `working-tree-encoding` attributes with a value (not `unspecified` / `unset`). */
  async function attributeReason(repository: Repository, rel: string): Promise<GitWholeFileReason | null> {
    const out = await repository.execBuffer(['check-attr', '-z', 'filter', 'working-tree-encoding', '--', rel], { timeoutMs: timeouts.read, env: LITERAL_ENV, log: false })
    const f = out.stdout.toString('utf8').split('\0')
    for (let i = 0; i + 2 < f.length; i += 3) {
      const value = f[i + 2]
      if (value === 'unspecified' || value === 'unset' || value === '') continue
      return f[i + 1] === 'filter' ? 'filter' : 'encoding'
    }
    return null
  }

  /** `skip-worktree` (`S`) / `assume-unchanged` (lower case) entry, or a sparse index. */
  async function skipWorktree(repository: Repository, rel: string): Promise<boolean> {
    if ((await readConfig(repository, 'index.sparse', 'bool')) === 'true') return true
    const out = await repository.execBuffer(['ls-files', '-v', '-z', '--', rel], { timeoutMs: timeouts.read, env: LITERAL_ENV, log: false })
    return out.stdout.toString('utf8').split('\0').some(r => r.length > 2 && (r[0] === 'S' || (r[0] >= 'a' && r[0] <= 'z')))
  }

  /** Where a rebuilt blob goes: its index mode, `--add` (a path not in the index yet), and the base blob (null = empty). */
  interface StageTarget { mode: string; add: boolean; base: string | null }

  interface DiffInfo {
    raw: Buffer
    parsed: ParsedGitDiff | null
    wholeFileOnly: GitWholeFileReason | null
    /** Set when `wholeFileOnly` is null. */
    target: StageTarget | null
  }

  function diffIdOf(side: GitDiffSide, raw: Buffer): string {
    return createHash('sha256').update(side).update('\0').update(raw).digest('hex')
  }

  const wholeFile = (wholeFileOnly: GitWholeFileReason, raw: Buffer = Buffer.alloc(0)): DiffInfo => ({ raw, parsed: null, wholeFileOnly, target: null })

  /** The object id git would give `content` (sha1, or sha256 when the repository's ids are 64 hex). */
  function blobId(content: Buffer, hexLength: number): string {
    return createHash(hexLength === 64 ? 'sha256' : 'sha1').update(`blob ${content.length}\0`).update(content).digest('hex')
  }

  /**
   * T1219: the clean form of an untracked file (what `git add` would store: clean filter, eol conversion).
   * Read from the work tree when `hash-object` (no write) agrees with its bytes; otherwise `hash-object -w`
   * (a loose object only, like `git add`: no index, no ref) and read back.
   */
  async function untrackedCleanContent(repository: Repository, rel: string, abs: string): Promise<Buffer> {
    const bytes = await fsp.readFile(abs)
    const id = (await repository.execBuffer(['hash-object', '--', rel], { timeoutMs: timeouts.add, env: LITERAL_ENV, log: false })).stdout.toString('utf8').trim()
    if (OBJECT_ID_RE.test(id) && blobId(bytes, id.length) === id) return bytes
    const written = (await repository.execBuffer(['hash-object', '-w', '--', rel], { timeoutMs: timeouts.add, env: LITERAL_ENV, log: false })).stdout.toString('utf8').trim()
    if (!OBJECT_ID_RE.test(written)) throw new GitError({ message: 'hash-object gave no object id' })
    return readBlob(repository, written)
  }

  /** T1219: the diff an untracked file would show once added — one hunk of `+` lines against an empty base. */
  function untrackedDiff(rel: string, mode: string, content: Buffer): Buffer {
    const lines: Buffer[] = []
    let start = 0
    for (let i = 0; i < content.length; i++) {
      if (content[i] === 0x0a) { lines.push(content.subarray(start, i)); start = i + 1 }
    }
    const noEol = start < content.length
    if (noEol) lines.push(content.subarray(start))
    const out: Buffer[] = [Buffer.from(`diff --git a/${rel} b/${rel}\nnew file mode ${mode}\n--- /dev/null\n+++ b/${rel}\n@@ -0,0 +1,${lines.length} @@\n`, 'utf8')]
    for (const line of lines) out.push(Buffer.from('+'), line, Buffer.from('\n'))
    if (noEol) out.push(Buffer.from('\\ No newline at end of file\n'))
    return Buffer.concat(out)
  }

  /** T1219 §4.4 untracked: partial stage against an empty base; 🔴 never `git add -N`. */
  async function readUntrackedInfo(repository: Repository, rel: string): Promise<DiffInfo> {
    // git's own list: untracked and not ignored
    const listed = await repository.execBuffer(['ls-files', '--others', '--exclude-standard', '-z', '--', rel], { timeoutMs: timeouts.read, env: LITERAL_ENV, log: false })
    if (!listed.stdout.toString('utf8').split('\0').includes(rel)) return wholeFile('untracked')
    const abs = path.join(repository.root, rel)
    let stat: import('fs').Stats
    try { stat = await fsp.lstat(abs) } catch { return wholeFile('untracked') }
    if (!stat.isFile()) return wholeFile('untracked') // a symlink (120000) stays whole file
    if (stat.size > GIT_FILE_DIFF_MAX_BYTES) return wholeFile('too-large')
    const attribute = await attributeReason(repository, rel)
    if (attribute) return wholeFile(attribute)
    const content = await untrackedCleanContent(repository, rel, abs)
    if (content.length > GIT_FILE_DIFF_MAX_BYTES) return wholeFile('too-large')
    if (looksBinary(content)) return wholeFile('binary')
    if (content.length === 0) return wholeFile('untracked') // nothing to choose
    // Windows or core.filemode=false → 100644; otherwise the executable bit
    const exec = platform !== 'win32' && (await readConfig(repository, 'core.filemode', 'bool')) !== 'false' && (stat.mode & 0o111) !== 0
    const mode = exec ? '100755' : '100644'
    const raw = untrackedDiff(rel, mode, content)
    let parsed: ParsedGitDiff
    try {
      parsed = parseGitDiff(raw)
    } catch (err) {
      if (err instanceof DiffParseError) return wholeFile('unparsable', raw)
      throw err
    }
    return { raw, parsed, wholeFileOnly: null, target: { mode, add: true, base: null } }
  }

  /** T1219: the HEAD path the staged `rel` was renamed from (`git diff --cached -M --diff-filter=R`), or null. */
  async function renameSource(repository: Repository, rel: string): Promise<string | null> {
    let out: Buffer
    try {
      out = (await repository.execBuffer(
        ['diff', '--cached', '-M', '--diff-filter=R', '--name-status', '-z', '--no-color', '--no-ext-diff'],
        { timeoutMs: timeouts.diff, maxStdoutBytes: GIT_FILE_DIFF_MAX_BYTES, log: false },
      )).stdout
    } catch {
      return null
    }
    const f = out.toString('utf8').split('\0')
    for (let i = 0; i + 2 < f.length; i += 3) {
      if (/^R\d*$/.test(f[i]) && f[i + 2] === rel) return f[i + 1]
    }
    return null
  }

  /** T1210 §4.4: the diff of `rel` on `side` and whether it may be staged / unstaged hunk by hunk. */
  async function readDiffInfo(repository: Repository, rel: string, side: GitDiffSide): Promise<DiffInfo> {
    const entries = await indexEntries(repository, rel)
    const index = entries.find(e => e.stage === 0) ?? null
    if (entries.some(e => e.stage !== 0)) return wholeFile('conflict')
    if (side === 'unstaged' && !index) return readUntrackedInfo(repository, rel)
    // Staged side: the HEAD entry, or (T1219) the HEAD entry of the path it was renamed from.
    let head: TreeEntry | null = null
    let renameFrom: string | null = null
    if (side === 'staged' && index) {
      head = await headEntry(repository, rel)
      if (!head) {
        renameFrom = await renameSource(repository, rel)
        head = renameFrom ? await headEntry(repository, renameFrom) : null
        if (!head) renameFrom = null
      }
    }
    let raw: Buffer
    try {
      raw = (await repository.execBuffer(
        ['diff', ...GIT_FILE_DIFF_ARGS, ...(side === 'staged' ? ['--cached'] : []), ...(renameFrom ? ['-M', '--', renameFrom, rel] : ['--', rel])],
        { timeoutMs: timeouts.diff, maxStdoutBytes: GIT_FILE_DIFF_MAX_BYTES, env: LITERAL_ENV, log: false },
      )).stdout
    } catch (err) {
      if (err instanceof GitError && err.gitErrorCode === BatGitErrorCodes.OutputTooLarge) return wholeFile('too-large')
      throw err
    }
    let parsed: ParsedGitDiff
    try {
      parsed = parseGitDiff(raw)
    } catch (err) {
      if (err instanceof DiffParseError) return wholeFile('unparsable', raw)
      throw err
    }
    const reason = await (async (): Promise<GitWholeFileReason | null> => {
      if (parsed.binary) return 'binary'
      if (parsed.submodule || index?.mode === '160000') return 'submodule'
      if (parsed.rename && !renameFrom) return 'rename'
      if (parsed.newFile) return side === 'staged' ? 'new-file' : 'untracked' // unstaged + new file = an intent-to-add entry
      if (parsed.deletedFile) return 'deleted'
      if (parsed.hunks.length === 0) return parsed.modeChange ? 'mode-only' : renameFrom ? 'rename' : null
      if (side === 'staged' && !head) return 'new-file'
      const attribute = await attributeReason(repository, rel)
      if (attribute) return attribute
      if (await skipWorktree(repository, rel)) return 'skip-worktree'
      return null
    })()
    const base = side === 'unstaged' ? index : head
    const target = !reason && index && base ? { mode: index.mode, add: false, base: base.hash } : null
    return { raw, parsed, wholeFileOnly: reason, target }
  }

  /**
   * Route C write: the base blob + `take` → `hash-object -w --stdin` (🔴 no `--path`) → `update-index
   * [--add] --cacheinfo`. Refuses with `WHOLE_FILE_ONLY` / `STALE`; the index is never written on a refusal.
   */
  async function writeRebuilt(repository: Repository, rel: string, info: DiffInfo, take: (hunk: number, line: number) => boolean): Promise<GitWriteResult> {
    if (info.wholeFileOnly || !info.parsed || !info.target) return fail('WHOLE_FILE_ONLY')
    const { mode, add, base: baseId } = info.target
    const base = baseId ? await readBlob(repository, baseId) : Buffer.alloc(0)
    if (looksBinary(base)) return fail('WHOLE_FILE_ONLY')
    let blob: Buffer
    try {
      blob = rebuildBlob(base, info.parsed.hunks, take)
    } catch (err) {
      if (err instanceof StaleDiffError) return fail('STALE')
      throw err
    }
    // 🔴 no `--path`: the blob is already git's clean form (no second filter / eol conversion)
    const hash = (await repository.execBuffer(['hash-object', '-w', '--stdin'], { inputBytes: blob, timeoutMs: timeouts.add, log: false })).stdout.toString('utf8').trim()
    if (!OBJECT_ID_RE.test(hash)) return fail('GIT_ERROR')
    await repository.execBuffer(['update-index', ...(add ? ['--add'] : []), '--cacheinfo', `${mode},${hash},${rel}`], { timeoutMs: timeouts.add, log: false })
    return { ok: true as const }
  }

  /** T1219: `selection` argument → hunk → line indexes, or null (shape only; the host diff is checked later). */
  function selectionOf(selection: unknown): Map<number, Set<number>> | null {
    if (!Array.isArray(selection) || selection.length === 0 || selection.length > GIT_STAGE_HUNKS_MAX) return null
    const out = new Map<number, Set<number>>()
    let total = 0
    for (const item of selection) {
      if (!item || typeof item !== 'object') return null
      const { hunk, lines } = item as Partial<GitLineSelection>
      if (typeof hunk !== 'number' || !Number.isInteger(hunk) || hunk < 0 || out.has(hunk)) return null
      if (!Array.isArray(lines) || lines.length === 0) return null
      total += lines.length
      if (total > GIT_STAGE_LINES_MAX) return null
      const set = new Set<number>()
      for (const l of lines) {
        if (typeof l !== 'number' || !Number.isInteger(l) || l < 0 || set.has(l)) return null
        set.add(l)
      }
      out.set(hunk, set)
    }
    return out
  }

  function displayText(b: Buffer): string {
    const text = b.toString('utf8')
    return text.endsWith('\r') ? text.slice(0, -1) : text
  }

  function displayHunk(h: RawHunk): GitDiffHunk {
    let oldNo = h.oldStart
    let newNo = h.newStart
    const lines: GitDiffLine[] = h.lines.map(l => {
      const line: GitDiffLine = l.kind === '+'
        ? { kind: 'add', oldNo: null, newNo: newNo++, text: displayText(l.content) }
        : l.kind === '-'
          ? { kind: 'del', oldNo: oldNo++, newNo: null, text: displayText(l.content) }
          : { kind: 'context', oldNo: oldNo++, newNo: newNo++, text: displayText(l.content) }
      if (l.noEol) line.noEol = true
      return line
    })
    return { header: h.header.toString('utf8'), oldStart: h.oldStart, oldCount: h.oldCount, newStart: h.newStart, newCount: h.newCount, lines }
  }

  /** `side` argument → the enum, or null. */
  function sideOf(side: unknown): GitDiffSide | null {
    return side === 'unstaged' || side === 'staged' ? side : null
  }

  /** (cwd, path) → the repository and the one repo-relative path, or a failure. */
  async function openOne(cwd: unknown, filePath: unknown): Promise<{ repository: Repository; rel: string } | GitWriteFailure> {
    if (typeof cwd !== 'string' || !cwd || typeof filePath !== 'string') return fail('INVALID_ARGS')
    const repository = await openRepository(cwd)
    if (!(repository instanceof Repository)) return repository
    const relative = resolveRepoPaths(repository.root, [filePath])
    if (!relative || relative.length !== 1) return fail('PATH_OUTSIDE_REPO')
    return { repository, rel: relative[0] }
  }

  return {
    changes(cwd) {
      let count = 0
      return timed<GitChangesResult>('changes', () => count, async () => {
        if (typeof cwd !== 'string' || !cwd) return fail('INVALID_ARGS')
        const repository = await openRepository(cwd)
        if (!(repository instanceof Repository)) return repository
        const { status, didHitLimit } = await repository.getStatus({ limit: GIT_CHANGES_LIMIT, timeoutMs: timeouts.status })
        count = status.length
        return { ok: true as const, entries: status.map(toEntry), didHitLimit }
      })
    },
    stage: (cwd, paths) => writePaths('stage', cwd, paths),
    commitContext(cwd) {
      let count = 0
      return timed<GitCommitContextResult>('commit-context', () => count, async () => {
        if (typeof cwd !== 'string' || !cwd) return fail('INVALID_ARGS')
        const repository = await openRepository(cwd)
        if (!(repository instanceof Repository)) return repository
        // Read only: no index lock (`--no-optional-locks`), fixed diff options (not color / external diff / textconv).
        const diffArgs = ['--no-optional-locks', 'diff', '--cached', ...GIT_FILE_DIFF_ARGS]
        const numstat = (await repository.execBuffer([...diffArgs, '--numstat', '-z'], { timeoutMs: timeouts.diff, log: false })).stdout.toString('utf8')
        const all = parseNumstatZ(numstat)
        count = all.length
        let diff = ''
        let truncated = false
        if (all.length > 0) {
          try {
            const raw = (await repository.execBuffer(diffArgs, { timeoutMs: timeouts.diff, maxStdoutBytes: GIT_COMMIT_CONTEXT_READ_MAX_BYTES, log: false })).stdout
            ;({ diff, truncated } = truncateDiff(raw.toString('utf8')))
          } catch (err) {
            if (!(err instanceof GitError && err.gitErrorCode === BatGitErrorCodes.OutputTooLarge)) throw err
            diff = ''
            truncated = true
          }
        }
        let recentSubjects: string[] = []
        try {
          const out = (await repository.exec(['log', '-n', String(GIT_COMMIT_CONTEXT_SUBJECTS), '--no-color', '--format=%s'], { timeoutMs: timeouts.read, log: false })).stdout
          recentSubjects = out.split(/\r?\n/).map(l => l.trim()).filter(Boolean).slice(0, GIT_COMMIT_CONTEXT_SUBJECTS)
            .map(l => (l.length > GIT_COMMIT_CONTEXT_SUBJECT_MAX_CHARS ? l.slice(0, GIT_COMMIT_CONTEXT_SUBJECT_MAX_CHARS) : l))
        } catch {
          recentSubjects = [] // no commits yet (unborn HEAD)
        }
        return {
          ok: true as const,
          files: all.slice(0, GIT_COMMIT_CONTEXT_MAX_FILES),
          filesTruncated: all.length > GIT_COMMIT_CONTEXT_MAX_FILES,
          diff,
          truncated,
          recentSubjects,
        }
      })
    },
    fileDiff(cwd, filePath, side) {
      return timed<GitFileDiffResult>('file-diff', () => 1, async () => {
        const s = sideOf(side)
        if (!s) return fail('INVALID_ARGS')
        const opened = await openOne(cwd, filePath)
        if ('ok' in opened) return opened
        const info = await readDiffInfo(opened.repository, opened.rel, s)
        const shown = info.parsed && info.wholeFileOnly !== 'binary' ? info.parsed : null
        return {
          ok: true as const,
          side: s,
          diffId: diffIdOf(s, info.raw),
          headerLines: shown ? shown.headerLines.map(b => b.toString('utf8')) : [],
          hunks: shown ? shown.hunks.map(displayHunk) : [],
          wholeFileOnly: info.wholeFileOnly,
        }
      })
    },
    stageHunks(cwd, filePath, side, diffId, hunks) {
      const s = sideOf(side)
      return timed<GitWriteResult>(s === 'staged' ? 'unstage-hunks' : 'stage-hunks', () => 1, async () => {
        if (!s || typeof diffId !== 'string' || !DIFF_ID_RE.test(diffId) || !Array.isArray(hunks) || hunks.length === 0 || hunks.length > GIT_STAGE_HUNKS_MAX) {
          return fail('INVALID_ARGS')
        }
        const chosen = new Set<number>()
        for (const h of hunks) {
          if (typeof h !== 'number' || !Number.isInteger(h) || h < 0 || chosen.has(h)) return fail('INVALID_ARGS')
          chosen.add(h)
        }
        const opened = await openOne(cwd, filePath)
        if ('ok' in opened) return opened
        const { repository, rel } = opened
        return queue.run(repository.root, async () => {
          const info = await readDiffInfo(repository, rel, s)
          if (info.wholeFileOnly || !info.parsed || !info.target) return fail('WHOLE_FILE_ONLY')
          if (diffIdOf(s, info.raw) !== diffId) return fail('STALE')
          const parsed = info.parsed
          if ([...chosen].some(h => h >= parsed.hunks.length)) return fail('STALE')
          // Stage: base + the chosen hunks of `git diff`. Unstage: HEAD blob + the hunks NOT chosen of `git diff --cached`.
          return writeRebuilt(repository, rel, info, takeHunks(chosen, s === 'staged'))
        })
      })
    },
    stageLines(cwd, filePath, side, diffId, selection) {
      const s = sideOf(side)
      return timed<GitWriteResult>(s === 'staged' ? 'unstage-lines' : 'stage-lines', () => 1, async () => {
        const chosen = selectionOf(selection)
        if (!s || typeof diffId !== 'string' || !DIFF_ID_RE.test(diffId) || !chosen) return fail('INVALID_ARGS')
        const opened = await openOne(cwd, filePath)
        if ('ok' in opened) return opened
        const { repository, rel } = opened
        return queue.run(repository.root, async () => {
          const info = await readDiffInfo(repository, rel, s)
          if (info.wholeFileOnly || !info.parsed || !info.target) return fail('WHOLE_FILE_ONLY')
          if (diffIdOf(s, info.raw) !== diffId) return fail('STALE')
          const hunks = info.parsed.hunks
          for (const [h, lines] of chosen) {
            if (h >= hunks.length) return fail('STALE')
            for (const l of lines) {
              const line = hunks[h].lines[l]
              if (!line) return fail('STALE')
              if (line.kind === ' ') return fail('INVALID_ARGS') // only `+` / `-` lines can be chosen
            }
          }
          const invert = s === 'staged' // unstage = HEAD blob + the lines NOT chosen
          return writeRebuilt(repository, rel, info, (h, l) => (chosen.get(h)?.has(l) ?? false) !== invert)
        })
      })
    },
    unstage: (cwd, paths) => writePaths('unstage', cwd, paths),
    commit(cwd, message, options) {
      return timed<GitCommitResult>('commit', () => 0, async () => {
        if (typeof cwd !== 'string' || !cwd || typeof message !== 'string' || message.length > GIT_COMMIT_MESSAGE_MAX_CHARS || message.includes('\0')) {
          return fail('INVALID_ARGS')
        }
        const amend = !!options && typeof options === 'object' && (options as { amend?: unknown }).amend === true
        // A new commit needs a message; an amend without one keeps the previous message (`--no-edit`).
        if (!message.trim() && !amend) return fail('EMPTY_MESSAGE')
        const repository = await openRepository(cwd)
        if (!(repository instanceof Repository)) return repository
        return queue.run(repository.root, async () => {
          // T1212: the refusing askpass (an SSH signing key's passphrase fails at once) and, with
          // `commit.gpgsign`, a longer timeout so a GUI pinentry has time (T1209 §6.2 A / B).
          const env = await askpassEnvFor(repository)
          const signed = (await readConfig(repository, 'commit.gpgsign', 'bool')) === 'true'
          try {
            await repository.commit(message.trim() ? message : undefined, { amend, timeoutMs: signed ? remoteTimeouts.commitSigned : timeouts.commit, env })
          } catch (err) {
            const failure = failureFromError(err)
            return classifyGitFailure('commit', err) === 'signing' ? { ...failure, reason: 'signing' as const } : failure
          }
          let commit: string | null = null
          try {
            commit = (await repository.exec(['rev-parse', '--short', 'HEAD'], { timeoutMs: timeouts.revParse, log: false })).stdout.trim() || null
          } catch { commit = null }
          return { ok: true as const, commit }
        })
      })
    },
    syncState(cwd) {
      return timedRemote<GitSyncStateResult>('sync-state', async () => {
        if (typeof cwd !== 'string' || !cwd) return fail('INVALID_ARGS')
        const repository = await openRepository(cwd)
        if (!(repository instanceof Repository)) return repository
        return { ok: true as const, ...(await readState(repository)) }
      })
    },
    remote(op, owner, cwd, options) {
      const o = (options && typeof options === 'object' ? options : {}) as { opId?: unknown; mode?: unknown; remember?: unknown; publish?: unknown }
      return timedRemote<GitRemoteOpResult>(op, async () => {
        if (typeof cwd !== 'string' || !cwd || typeof o.opId !== 'string' || !GIT_REMOTE_OP_ID_RE.test(o.opId) || running.has(o.opId)) {
          return fail('INVALID_ARGS')
        }
        if (op === 'pull' && o.mode !== undefined && (typeof o.mode !== 'string' || !PULL_MODES.has(o.mode))) return fail('INVALID_ARGS')
        const mode = op === 'pull' ? o.mode as GitPullMode | undefined : undefined
        const remember = op === 'pull' && o.remember === true && (mode === 'merge' || mode === 'rebase')
        let publishRemote: string | undefined
        if (op === 'push' && o.publish !== undefined) {
          const remote = (o.publish && typeof o.publish === 'object' ? o.publish as { remote?: unknown } : {}).remote
          if (!isSafeRefName(remote)) return fail('INVALID_ARGS')
          publishRemote = remote
        }
        const repository = await openRepository(cwd)
        if (!(repository instanceof Repository)) return repository
        const root = repository.root
        if (busyRoots.has(root)) return fail('BUSY')
        const opId = o.opId
        const entry: RunningRemoteOp = { op, owner, controller: new AbortController(), reader: new ProgressReader(), started: now() }
        busyRoots.add(root)
        running.set(opId, entry)
        try {
          const state = await readState(repository)
          if (state.remotes.length === 0) return fail('NO_REMOTE', { state })
          if (op === 'push' && state.detached) return fail('DETACHED', { reason: 'detached', state })
          let publishBranch: string | undefined
          if (publishRemote !== undefined) {
            if (!state.remotes.includes(publishRemote)) return fail('NO_REMOTE', { state })
            if (!isSafeRefName(state.branch)) return fail('INVALID_ARGS', { state })
            publishBranch = state.branch
          }
          const spawn: SpawnOptions = {
            signal: entry.controller.signal,
            timeoutMs: remoteTimeouts.total,
            idleTimeoutMs: remoteTimeouts.idle,
            onOutput: (stream, chunk) => { if (stream === 'stderr') entry.reader.push(chunk) },
            env: await askpassEnvFor(repository),
            log: false,
          }
          try {
            if (entry.controller.signal.aborted) throw new CancellationError() // cancelled before git started
            let refs: ReturnType<typeof parsePushPorcelain> | undefined
            if (op === 'fetch') {
              await repository.fetch({ spawn })
            } else if (op === 'pull') {
              await queue.run(root, () => repository.pull(mode, undefined, undefined, { spawn }))
            } else {
              refs = parsePushPorcelain(await repository.push(publishRemote, publishBranch, publishRemote !== undefined, { spawn }))
            }
            if (remember) await rememberPullMode(repository, mode as 'merge' | 'rebase')
            return { ok: true as const, op, state: await readState(repository), ...(refs ? { refs } : {}) }
          } catch (err) {
            const failure = failureFromError(err)
            let reason = classifyGitFailure(op, err)
            if (op === 'push' && err instanceof GitError && pushWasRejected(parsePushPorcelain(err.stdout ?? ''))) reason = 'push-rejected'
            // a pull that stopped on conflicts still used the chosen way: remember it too
            if (remember && reason === 'conflict') await rememberPullMode(repository, mode as 'merge' | 'rebase')
            return { ...failure, reason, state: await readState(repository) }
          }
        } finally {
          running.delete(opId)
          busyRoots.delete(root)
        }
      })
    },
    progress(owner, opId) {
      const entry = typeof opId === 'string' ? running.get(opId) : undefined
      if (!entry || entry.owner !== owner) return fail('NOT_FOUND')
      const { phase, percent } = entry.reader.snapshot
      return { ok: true as const, running: true, op: entry.op, phase, percent, elapsedMs: Math.max(0, Math.round(now() - entry.started)) }
    },
    cancel(owner, opId) {
      const entry = typeof opId === 'string' ? running.get(opId) : undefined
      if (!entry || entry.owner !== owner) return fail('NOT_FOUND')
      entry.controller.abort()
      return { ok: true as const }
    },
    abortOperation(cwd, kind) {
      const logOp: GitRemoteLogOp = typeof kind === 'string' && ABORT_KINDS.has(kind) ? `abort-${kind as GitAbortKind}` : 'abort-merge'
      return timedRemote<GitSyncStateResult>(logOp, async () => {
        if (typeof cwd !== 'string' || !cwd || typeof kind !== 'string' || !ABORT_KINDS.has(kind)) return fail('INVALID_ARGS')
        const repository = await openRepository(cwd)
        if (!(repository instanceof Repository)) return repository
        return queue.run(repository.root, async () => {
          try {
            await repository.exec([kind, '--abort'], { timeoutMs: remoteTimeouts.abort, log: false })
          } catch (err) {
            return { ...failureFromError(err), state: await readState(repository) }
          }
          return { ok: true as const, ...(await readState(repository)) }
        })
      })
    },

  }
}

function toEntry(status: IFileStatus): GitChangeEntry {
  return { path: status.path, ...(status.rename !== undefined ? { rename: status.rename } : {}), x: status.x, y: status.y }
}

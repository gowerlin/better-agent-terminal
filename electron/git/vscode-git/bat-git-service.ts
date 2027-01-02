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
 */
import { promises as fsp } from 'fs'
import * as path from 'path'
import { performance } from 'perf_hooks'
import { BatGitErrorCodes, Git, GitError, Repository, type IFileStatus } from './git'
import { GitErrorCodes } from './constants'
import { isDescendant, pathEquals } from './util'
import { silentLog } from './vscode-shim'
// Type-only (erased at build): the one definition of the channel shapes, shared with the renderer.
import type {
  GitChangeEntry, GitChangesResult, GitCommitResult, GitWriteCode, GitWriteFailure, GitWriteResult,
} from '../../../src/components/git-panel/git-write-types'

/**
 * Timeouts per git child. status 5 s (same as the existing `git:status`); add / reset 30 s (large
 * files are hashed into the object store); commit 60 s (hooks such as pre-commit lint run inside it).
 */
export const GIT_WRITE_TIMEOUTS_MS = Object.freeze({ status: 5_000, add: 30_000, reset: 30_000, commit: 60_000, revParse: 5_000 })

export type GitWriteTimeouts = { [K in keyof typeof GIT_WRITE_TIMEOUTS_MS]: number }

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
}

export type GitWriteOp = 'changes' | 'stage' | 'unstage' | 'commit'

/** The `[git-write]` line: operation, file count, ms, result. 🔴 Nothing else. */
export function formatGitWriteLog(op: GitWriteOp, files: number, ms: number, result: 'ok' | GitWriteCode, gitErrorCode?: string): string {
  const code = result === 'GIT_ERROR' && gitErrorCode && /^[A-Za-z]+$/.test(gitErrorCode) ? `${result}/${gitErrorCode}` : result
  return `[git-write] ${op} files=${files} ${Math.round(ms)}ms ${code}`
}

function fail(code: GitWriteCode, extra: Omit<GitWriteFailure, 'ok' | 'code'> = {}): GitWriteFailure {
  return { ok: false, code, ...extra }
}

function detailOf(err: GitError): string | undefined {
  const text = (err.stderr && err.stderr.trim()) || (err.stdout && err.stdout.trim()) || ''
  if (!text) return undefined
  return text.length > GIT_ERROR_DETAIL_MAX_CHARS ? `${text.slice(0, GIT_ERROR_DETAIL_MAX_CHARS)}…` : text
}

/** A thrown error → the result the renderer gets. */
export function failureFromError(err: unknown): GitWriteFailure {
  if (err instanceof GitError) {
    if (err.gitErrorCode === BatGitErrorCodes.Timeout) return fail('TIMEOUT', { gitErrorCode: err.gitErrorCode })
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
  stage(cwd: unknown, paths: unknown): Promise<GitWriteResult>
  unstage(cwd: unknown, paths: unknown): Promise<GitWriteResult>
  commit(cwd: unknown, message: unknown, options?: unknown): Promise<GitCommitResult>
}

export function createGitWriteService(opts: GitWriteServiceOptions): GitWriteService {
  const timeouts: GitWriteTimeouts = { ...GIT_WRITE_TIMEOUTS_MS, ...opts.timeouts }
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
          await repository.commit(message.trim() ? message : undefined, { amend, timeoutMs: timeouts.commit })
          let commit: string | null = null
          try {
            commit = (await repository.exec(['rev-parse', '--short', 'HEAD'], { timeoutMs: timeouts.revParse, log: false })).stdout.trim() || null
          } catch { commit = null }
          return { ok: true as const, commit }
        })
      })
    },
  }
}

function toEntry(status: IFileStatus): GitChangeEntry {
  return { path: status.path, ...(status.rename !== undefined ? { rename: status.rename } : {}), x: status.x, y: status.y }
}

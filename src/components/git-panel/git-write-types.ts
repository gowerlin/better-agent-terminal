/**
 * T1202 (PLAN-081 route C): shapes of `git:changes` / `git:stage` / `git:unstage` / `git:commit`.
 * The one definition: the host service (electron/git/vscode-git/bat-git-service.ts), the preload and
 * the Git panel import these types (type-only). docs/agent-guide/git-write-operations.md
 */

export type GitWriteCode =
  | 'INVALID_ARGS'
  | 'FORBIDDEN'
  | 'NOT_A_REPO'
  | 'PATH_OUTSIDE_REPO'
  | 'EMPTY_MESSAGE'
  | 'TIMEOUT'
  | 'GIT_ERROR'
  // T1212: fetch / pull / push
  | 'CANCELLED'
  | 'BUSY'
  | 'DETACHED'
  | 'NO_REMOTE'
  | 'NOT_FOUND'

/**
 * T1212: what went wrong, read from git's output (`classifyGitFailure`, bat-git-service.ts) — the panel's
 * explanation and its "Open in terminal" command (T1209 §7.2).
 */
export type GitFailureReason =
  | 'auth-required'      // https wants a user name / password (`could not read Username`, `refused username`)
  | 'auth-failed'        // `Authentication failed`
  | 'ssh-key'            // a key passphrase (`refused passphrase`) or no accepted key (`Permission denied (publickey)`)
  | 'host-key'           // unknown host key (`refused host-key`, `Host key verification failed`)
  | 'remote-unreachable' // repository missing / host unreachable
  | 'push-rejected'      // the remote has commits this branch lacks
  | 'no-upstream'        // push / pull of a branch without an upstream
  | 'detached'           // not on a branch
  | 'divergent'          // pull needs merge / rebase / fast-forward only
  | 'not-fast-forward'   // `pull --ff-only` could not fast-forward
  | 'conflict'           // the pull stopped with conflicts (merge / rebase in progress)
  | 'dirty'              // local changes would be overwritten / unstaged changes before a rebase
  | 'signing'            // the commit signature needs a passphrase / failed
  | 'timeout'            // total limit
  | 'idle-timeout'       // no output for the idle limit
  | 'cancelled'
  | 'other'

export interface GitWriteFailure {
  ok: false
  code: GitWriteCode
  /** VS Code `GitErrorCodes` value (or BAT's `Timeout` / `KilledBySignal`) when git itself failed. */
  gitErrorCode?: string
  /** First lines of git's stderr (or stdout), for the panel. Never logged. T1212: `user:password@` in URLs masked. */
  detail?: string
  /** T1212: why (fetch / pull / push / commit), when it could be told. */
  reason?: GitFailureReason
  /** T1212: the repository state after a failed / cancelled fetch / pull / push (re-read by the host). */
  state?: GitSyncState
}

export interface GitChangeEntry {
  /** Repository-relative path, `/`-separated (git's own form). For a rename: the old path. */
  path: string
  /** For a rename / copy: the new path (VS Code `IFileStatus.rename`). */
  rename?: string
  /** Index status (`X` of `git status`): ' ' = nothing staged, '?' = untracked, '!' = ignored, else staged. */
  x: string
  /** Working tree status (`Y` of `git status`): ' ' = no unstaged change. */
  y: string
}

export type GitChangesResult = { ok: true; entries: GitChangeEntry[]; didHitLimit: boolean } | GitWriteFailure
export type GitWriteResult = { ok: true } | GitWriteFailure
export type GitCommitResult = { ok: true; commit: string | null } | GitWriteFailure

export interface GitCommitOptions {
  /** `git commit --amend`; with an empty message the previous message is kept (`--no-edit`). */
  amend?: boolean
}

// ── T1212 (PLAN-081): fetch / pull / push ──

export type GitRemoteOp = 'fetch' | 'pull' | 'push'

/** A merge / rebase / cherry-pick the repository is in the middle of (`.git/MERGE_HEAD`, `rebase-merge` …). */
export type GitInProgress = 'merge' | 'rebase' | 'cherry-pick' | null

/** `git:sync-state` — what the fetch / pull / push buttons need. Names only: never a URL. */
export interface GitSyncState {
  /** Current branch (`symbolic-ref --short HEAD`), null on a detached HEAD. */
  branch: string | null
  detached: boolean
  /** `<remote>/<branch>` of the upstream, or null. */
  upstream: string | null
  /** Remote names (`git remote`). */
  remotes: string[]
  /** Commits ahead / behind the upstream (null without one, or when it could not be counted). */
  ahead: number | null
  behind: number | null
  inProgress: GitInProgress
}

export type GitSyncStateResult = ({ ok: true } & GitSyncState) | GitWriteFailure

/** How a pull reconciles divergent branches this time: `--no-rebase` / `--rebase` / `--ff-only`. */
export type GitPullMode = 'merge' | 'rebase' | 'ff-only'

export interface GitRemoteOpOptions {
  /** Chosen by the window (`/^[A-Za-z0-9_-]{8,64}$/`): `git:remote-progress` / `git:cancel` name the operation by it. */
  opId: string
}

export interface GitPullOptions extends GitRemoteOpOptions {
  /** Absent = the user's `pull.rebase` / `pull.ff`. */
  mode?: GitPullMode
  /** With `merge` / `rebase`: write `pull.rebase` (false / true) into this repository's config (never global). */
  remember?: boolean
}

export interface GitPushOptions extends GitRemoteOpOptions {
  /** "Publish branch": `push -u <remote> <current branch>`. */
  publish?: { remote: string }
}

/** One ref of `git push --porcelain` (`<flag>\t<from>:<to>\t<summary>`). */
export interface GitPushRef {
  flag: string
  from: string
  to: string
  summary: string
}

export type GitRemoteOpResult =
  | { ok: true; op: GitRemoteOp; state?: GitSyncState; refs?: GitPushRef[] }
  | GitWriteFailure

/** `git:remote-progress` — the latest `--progress` line of a running operation (polled by its window). */
export type GitRemoteProgress =
  | { ok: true; running: boolean; op: GitRemoteOp; phase: string | null; percent: number | null; elapsedMs: number }
  | GitWriteFailure

export type GitAbortKind = 'merge' | 'rebase' | 'cherry-pick'

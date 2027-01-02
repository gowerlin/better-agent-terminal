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
  // T1213: stage / unstage one hunk
  | 'STALE'           // the file / index changed since the diff was read: re-read it
  | 'WHOLE_FILE_ONLY'  // see `GitWholeFileReason`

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

// ── T1213 (PLAN-081 P1): stage / unstage one hunk (T1210 §4.2 route C, §5 channel shape) ──

/** Which diff of a file: `unstaged` = index vs work tree (`git diff`), `staged` = HEAD vs index (`git diff --cached`). */
export type GitDiffSide = 'unstaged' | 'staged'

/**
 * Why a file can only be staged / unstaged as a whole (T1210 §4.4): the panel shows "whole file only" and the
 * existing checkbox (`git:stage` / `git:unstage`) stays the way to do it.
 */
export type GitWholeFileReason =
  | 'binary'        // git prints "Binary files … differ", or a NUL byte in the blob
  | 'too-large'     // the diff is over the 5 MB limit of `git:diff`
  | 'untracked'     // not in the index and not partially stageable (ignored, not a regular file, empty; an intent-to-add entry). T1219: an ordinary untracked text file has hunks (never `git add -N`)
  | 'new-file'      // staged side: not in HEAD and not the new path of a rename git detects (T1219)
  | 'deleted'       // the file was deleted on this side
  | 'rename'        // a rename / copy without lines to choose (100 % similar, a copy); T1219: the staged side of a detected rename has hunks
  | 'filter'        // `git check-attr filter` has a value (Git LFS …)
  | 'encoding'      // `working-tree-encoding` is set (UTF-16 …)
  | 'submodule'
  | 'mode-only'     // only the file mode changed (no hunk)
  | 'skip-worktree' // `skip-worktree` / `assume-unchanged` entry, or a sparse index
  | 'conflict'      // unmerged entry (stages 1–3)
  | 'unparsable'    // git's diff did not parse as one file's hunks

/** `kind` of one diff line shown in the panel. */
export type GitDiffLineKind = 'context' | 'add' | 'del'

export interface GitDiffLine {
  kind: GitDiffLineKind
  /** Line number in the old / new side (null for an added / removed line on the other side). */
  oldNo: number | null
  newNo: number | null
  /** Display text: UTF-8 decoded (invalid bytes → U+FFFD), without the prefix character and a trailing `\r`. */
  text: string
  /** Followed by `\ No newline at end of file`. */
  noEol?: true
}

export interface GitDiffHunk {
  /** The `@@ … @@` line (decoded). */
  header: string
  oldStart: number
  oldCount: number
  newStart: number
  newCount: number
  lines: GitDiffLine[]
}

/**
 * `git:file-diff(cwd, path, side)`. `diffId` = the host's hash of the raw diff bytes; `git:stage-hunks` sends it
 * back so the host can refuse (`STALE`) when the diff changed in between. `hunks` is empty for `binary` /
 * `too-large`; for the other whole-file reasons it is there for display only.
 */
export type GitFileDiffResult =
  | {
      ok: true
      side: GitDiffSide
      diffId: string
      /** Header lines (`diff --git`, `index`, `---`, `+++`, mode lines), decoded. */
      headerLines: string[]
      hunks: GitDiffHunk[]
      wholeFileOnly: GitWholeFileReason | null
    }
  | GitWriteFailure

/**
 * T1219 (PLAN-081 P2): `git:stage-lines(cwd, path, side, diffId, selection)` — the `+` / `-` lines to stage
 * (`unstaged`) or unstage (`staged`). `hunk` = index in `GitFileDiffResult.hunks`, `lines` = indexes in that
 * hunk's `lines` (only `add` / `del` lines; a context line → `INVALID_ARGS`). Indexes only, never content.
 */
export interface GitLineSelection {
  hunk: number
  lines: number[]
}

/**
 * T1214 (PLAN-081): `git:commit-context(cwd)` — what the AI commit message is made from, read on the host
 * (so a remote window works too). `files` = `git diff --cached --numstat` (binary: `binary: true`, counts 0);
 * `diff` = the staged diff (`--no-color --no-ext-diff --no-textconv`), cut at a line boundary to the host's limit
 * (`truncated: true` then, or when the diff was too large to read at all: `diff` is ''); `recentSubjects` = the
 * subjects of the last commits (newest first; [] in a repository without commits). Used for one request only.
 */
export interface GitCommitContextFile {
  path: string
  added: number
  deleted: number
  binary: boolean
}

export type GitCommitContextResult =
  | {
      ok: true
      files: GitCommitContextFile[]
      /** More staged files than `files` lists. */
      filesTruncated: boolean
      diff: string
      truncated: boolean
      recentSubjects: string[]
    }
  | GitWriteFailure

/**
 * T1214: the local IPC `git-ai:commit-message(requestId, context)` — Claude (the user's subscription login,
 * Haiku) writes a message from a `git:commit-context` result. Runs in the local main process only.
 */
export type GitAiCommitMessageCode =
  | 'INVALID_ARGS'
  | 'FORBIDDEN'
  | 'NOTHING_STAGED'
  | 'BUSY'
  | 'CANCELLED'
  | 'TIMEOUT'
  | 'EMPTY_RESULT'
  | 'CLAUDE_ERROR'

export type GitAiCommitMessageResult =
  | { ok: true; message: string }
  | {
      ok: false
      code: GitAiCommitMessageCode
      /** `CLAUDE_ERROR`: the error text (secrets masked, cut), for `classifyClaudeError` in the window. */
      detail?: string
    }

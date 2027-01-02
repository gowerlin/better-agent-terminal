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

export interface GitWriteFailure {
  ok: false
  code: GitWriteCode
  /** VS Code `GitErrorCodes` value (or BAT's `Timeout` / `KilledBySignal`) when git itself failed. */
  gitErrorCode?: string
  /** First lines of git's stderr (or stdout), for the panel. Never logged. */
  detail?: string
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

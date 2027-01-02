/**
 * T1202 (PLAN-081 route C): pure helpers of the Git panel's staged / unstaged lists and commit box.
 * docs/agent-guide/git-write-operations.md
 */
import { unsupportedRemoteChannel } from '../../lib/remote-unsupported'
import type { GitChangeEntry, GitWriteFailure } from './git-write-types'

export interface GitChangeRow {
  /** Unique within its group. */
  key: string
  /** Path shown and used for the diff: the new path of a rename. */
  path: string
  /** Paths given to stage / unstage: both sides of a rename, so the old path's deletion goes along. */
  paths: string[]
  /** One status letter for the group (index letter in Staged, working-tree letter in Changes; `U` untracked; `!` conflict). */
  status: string
  /** T1211: the file has a merge conflict — git's two letters (`UU`, `AA`, `DD`, `AU`, `UA`, `DU`, `UD`). */
  conflict?: string
}

export interface GitChangeGroups {
  /** T1211: files with a merge conflict, in their own list (not in Staged / Changes). */
  conflicts: GitChangeRow[]
  staged: GitChangeRow[]
  unstaged: GitChangeRow[]
}

/**
 * T1211: `XY` pairs of `git status` that mean "unmerged" (both sides changed the file during a merge,
 * rebase, cherry-pick or stash apply). Staging the file (`git add`) marks it resolved, as in git.
 */
const CONFLICT_CODES = new Set(['DD', 'AU', 'UD', 'UA', 'DU', 'AA', 'UU'])

/** T1211: `code` (two letters, as `git:status` trims them too) is a merge conflict. */
export function isConflictCode(code: string): boolean {
  return CONFLICT_CODES.has(code)
}

/** `X` / `Y` values that mean "nothing on this side". */
const NOTHING = new Set([' ', '?', '!'])

/**
 * Entries → the lists. A file changed in both the index and the working tree (`MM`) is in both,
 * as in VS Code. Untracked (`??`) files are in Changes; ignored (`!!`) files in neither.
 * T1211: a conflicted file (`UU` …) is only in `conflicts` (status `!`, as VS Code's Merge Changes);
 * before T1211 it was in both Staged and Changes with the letter `U`, the same letter as untracked.
 */
export function groupChanges(entries: readonly GitChangeEntry[]): GitChangeGroups {
  const conflicts: GitChangeRow[] = []
  const staged: GitChangeRow[] = []
  const unstaged: GitChangeRow[] = []
  for (const entry of entries) {
    if (entry.x === '!' && entry.y === '!') continue
    const shown = entry.rename ?? entry.path
    const paths = entry.rename !== undefined && entry.rename !== entry.path ? [entry.rename, entry.path] : [entry.path]
    const code = `${entry.x}${entry.y}`
    if (isConflictCode(code)) {
      conflicts.push({ key: `c:${shown}`, path: shown, paths, status: '!', conflict: code })
      continue
    }
    if (!NOTHING.has(entry.x)) staged.push({ key: `s:${shown}`, path: shown, paths, status: entry.x })
    if (entry.x === '?' && entry.y === '?') unstaged.push({ key: `u:${shown}`, path: shown, paths, status: 'U' })
    else if (entry.y !== ' ') unstaged.push({ key: `u:${shown}`, path: shown, paths, status: entry.y })
  }
  return { conflicts, staged, unstaged }
}

type Translate = (key: string, options?: Record<string, unknown>) => string

/** The panel's text for a failed write (`git.write.error.<code>`), with git's own words when there are any. */
export function gitWriteErrorText(failure: GitWriteFailure, t: Translate): string {
  const base = t(`git.write.error.${failure.code}`)
  return failure.detail ? `${base}\n${failure.detail}` : base
}

/**
 * The host has no handler for the new channels (a bat-server older than T1202): the buttons are
 * disabled with a reason instead of showing an error.
 */
export function isWriteUnsupported(err: unknown): boolean {
  const channel = unsupportedRemoteChannel(err)
  return channel !== null && channel.startsWith('git:')
}

/** The commit button is enabled: something staged (or amend) and a message (amend may keep the old one). */
export function canCommit(stagedCount: number, message: string, amend: boolean): boolean {
  if (amend) return true
  return stagedCount > 0 && message.trim().length > 0
}

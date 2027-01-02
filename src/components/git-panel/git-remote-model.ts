/**
 * T1212 (PLAN-081): pure helpers of the Git panel's fetch / pull / push bar (GitRemoteBar) — which buttons
 * are usable, the explanation of a failure (T1209 §7.2) and the command "Open in terminal" prefills.
 * docs/agent-guide/git-write-operations.md「fetch / pull / push」
 */
import type { GitRemoteOp, GitSyncState, GitWriteFailure } from './git-write-types'

/** A fresh operation id (`/^[A-Za-z0-9_-]{8,64}$/`, checked by the host). */
export function newGitOpId(random: () => number = Math.random): string {
  let id = 'op'
  while (id.length < 18) id += Math.floor(random() * 36).toString(36)
  return id
}

export interface RemoteButtons {
  fetch: { enabled: boolean; hintKey?: string }
  pull: { enabled: boolean; hintKey?: string }
  push: { enabled: boolean; hintKey?: string; publish: boolean }
}

/**
 * What the three buttons can do in `state` (while nothing runs). No remote → none; detached HEAD → no push
 * (with the reason); a branch without an upstream → push becomes "Publish branch" and pull is off.
 */
export function remoteButtons(state: GitSyncState | null): RemoteButtons {
  if (!state) return { fetch: { enabled: false }, pull: { enabled: false }, push: { enabled: false, publish: false } }
  if (state.remotes.length === 0) {
    const hintKey = 'git.remote.noRemote'
    return { fetch: { enabled: false, hintKey }, pull: { enabled: false, hintKey }, push: { enabled: false, hintKey, publish: false } }
  }
  const busyHint = state.inProgress ? `git.remote.inProgress.${state.inProgress}` : undefined
  if (state.detached) {
    return {
      fetch: { enabled: true },
      pull: { enabled: false, hintKey: 'git.remote.detachedHint' },
      push: { enabled: false, hintKey: 'git.remote.detachedHint', publish: false },
    }
  }
  if (!state.upstream) {
    return {
      fetch: { enabled: true },
      pull: { enabled: false, hintKey: 'git.remote.noUpstreamHint' },
      push: { enabled: !busyHint, hintKey: busyHint ?? 'git.remote.publishHint', publish: true },
    }
  }
  return {
    fetch: { enabled: true },
    pull: { enabled: !busyHint, ...(busyHint ? { hintKey: busyHint } : {}) },
    push: { enabled: !busyHint, publish: false, ...(busyHint ? { hintKey: busyHint } : {}) },
  }
}

/** The explanation key of a failure: `git.remote.reason.<reason>`, else the generic `git.write.error.<code>`. */
export function failureTextKey(failure: GitWriteFailure): string {
  if (failure.reason && failure.reason !== 'other') return `git.remote.reason.${failure.reason}`
  return `git.write.error.${failure.code}`
}

/** The "how to fix it" key shown under the explanation, when there is one. */
export function failureHowToKey(failure: GitWriteFailure): string | null {
  switch (failure.reason) {
    case 'auth-required':
    case 'auth-failed':
    case 'ssh-key':
    case 'host-key':
    case 'remote-unreachable':
    case 'conflict':
    case 'dirty':
    case 'signing':
    case 'idle-timeout':
      return `git.remote.howTo.${failure.reason}`
    default:
      return null
  }
}

/**
 * The command "Open in terminal" prefills (never run by BAT: the user reads it and presses Enter).
 * Credentials, a passphrase or a host key are answered in the terminal by git / ssh themselves, and the
 * credential helper / agent keeps them for the panel's next try.
 */
export function terminalCommandFor(op: GitRemoteOp | 'commit', failure: GitWriteFailure, publishRemote?: string, branch?: string | null): string | null {
  switch (failure.reason) {
    case 'auth-required':
    case 'auth-failed':
    case 'host-key':
    case 'remote-unreachable':
    case 'idle-timeout':
    case 'timeout':
      if (op === 'commit') return null
      if (op === 'push' && publishRemote && branch) return `git push -u ${publishRemote} ${branch}`
      return `git ${op}`
    case 'ssh-key':
      return 'ssh-add'
    case 'signing':
      return 'git commit'
    case 'conflict':
    case 'dirty':
    case 'divergent':
    case 'not-fast-forward':
      return 'git status'
    default:
      return null
  }
}

/** The reasons whose fix is one of the bar's own buttons (no terminal needed). */
export type FailureAction = 'pull' | 'publish' | 'choose-pull-mode' | null

export function failureAction(op: GitRemoteOp, failure: GitWriteFailure): FailureAction {
  if (op === 'push' && failure.reason === 'push-rejected') return 'pull'
  if (op === 'push' && failure.reason === 'no-upstream') return 'publish'
  if (op === 'pull' && failure.reason === 'divergent') return 'choose-pull-mode'
  return null
}

/** "↑2 ↓1" for the upstream line (empty without counts). */
export function aheadBehindText(state: GitSyncState | null): string {
  if (!state || state.ahead === null || state.behind === null) return ''
  return `↑${state.ahead} ↓${state.behind}`
}

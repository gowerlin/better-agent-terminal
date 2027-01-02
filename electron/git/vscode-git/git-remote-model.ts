/**
 * T1212 (PLAN-081): pure helpers of the Git panel's fetch / pull / push (and the commit signature check).
 * BAT code (not ported). docs/agent-guide/git-write-operations.md「fetch / pull / push」
 *
 * 🔴 No `electron` import; nothing here logs. The text git prints may hold remote URLs: `maskUrlCredentials`
 *    blanks their `user[:password]@` part before anything reaches the panel.
 */
import { GitErrorCodes } from './constants'
import { BatGitErrorCodes, GitError } from './git'
import { askpassRefusals } from './askpass-env'
import { CancellationError } from './vscode-shim'
import type { GitFailureReason, GitPushRef, GitRemoteOp } from '../../../src/components/git-panel/git-write-types'

/** `scheme://user[:password]@host` → `scheme://***@host` (every URL in the text). */
export function maskUrlCredentials(text: string): string {
  return text.replace(/\b([A-Za-z][A-Za-z0-9+.-]*:\/\/)[^/\s@'"]+@/g, '$1***@')
}

/** `--progress` lines (`remote: Counting objects:  25% (1/4)`, `\r` separated) removed: they would push git's words out of the 600 characters. */
export function stripProgressLines(text: string): string {
  return text.split(/\r?\n/).map(line => {
    const parts = line.split('\r').filter(part => part.trim() && !PROGRESS_LINE_RE.test(part))
    return parts.length ? parts[parts.length - 1] : null
  }).filter((line): line is string => line !== null).join('\n')
}

const PROGRESS_LINE_RE = /^\s*(?:remote: )?(?:Enumerating|Counting|Compressing|Receiving|Resolving|Writing|Unpacking|Total|Updating files|Checking out|Filtering content|Finding sources|Delta compression)\b[^\n]*(?:\d+%|done\.?|\d+ \(delta)/

/**
 * Why a fetch / pull / push / commit failed, from the error git gave (T1209 §5.1 / §7.2). The askpass
 * line comes first: it says exactly what was asked, where git's own words are the same for several causes.
 */
export function classifyGitFailure(op: GitRemoteOp | 'commit', err: unknown): GitFailureReason {
  if (err instanceof CancellationError) return 'cancelled'
  if (!(err instanceof GitError)) return 'other'
  const code = err.gitErrorCode
  if (code === BatGitErrorCodes.Timeout) return 'timeout'
  if (code === BatGitErrorCodes.IdleTimeout) return 'idle-timeout'
  const stderr = err.stderr ?? ''
  const stdout = err.stdout ?? ''

  if (op === 'commit') {
    if (/gpg failed to sign the data|failed to write commit object|error: (?:gpg|ssh-keygen)\b|incorrect passphrase supplied|Couldn't (?:load|get agent) .*key|signing failed/i.test(stderr)) {
      return 'signing'
    }
    return 'other'
  }

  const refused = askpassRefusals(stderr)
  if (refused.includes('host-key')) return 'host-key'
  if (refused.includes('passphrase')) return 'ssh-key'
  if (refused.includes('username') || refused.includes('password')) return 'auth-required'

  if (/Host key verification failed/.test(stderr)) return 'host-key'
  if (/Permission denied \((?:publickey|keyboard-interactive|password)/.test(stderr)) return 'ssh-key'
  if (/could not read (?:Username|Password)|terminal prompts disabled|Cannot prompt because/i.test(stderr)) return 'auth-required'
  if (code === GitErrorCodes.AuthenticationFailed || /Authentication failed|Invalid username or (?:password|token)/i.test(stderr)) return 'auth-failed'

  if (code === GitErrorCodes.Conflict || /^CONFLICT \([^)]+\): /m.test(stdout)) return 'conflict'
  if (code === BatGitErrorCodes.DivergentBranches) return 'divergent'
  if (code === BatGitErrorCodes.NotFastForward) return 'not-fast-forward'
  if (code === BatGitErrorCodes.NoTrackingInformation || code === GitErrorCodes.NoUpstreamBranch) return 'no-upstream'
  if (code === BatGitErrorCodes.DetachedHead) return 'detached'
  if (code === GitErrorCodes.PushRejected) return 'push-rejected'
  if (code === GitErrorCodes.DirtyWorkTree) return 'dirty'
  if (code === GitErrorCodes.RemoteConnectionError || code === GitErrorCodes.RepositoryNotFound || code === GitErrorCodes.CantAccessRemote
    || /Could not resolve host|Connection refused|Connection timed out|does not appear to be a git repository|unable to access/i.test(stderr)) {
    return 'remote-unreachable'
  }
  return 'other'
}

/** `git push --porcelain` stdout → one entry per ref (`<flag>\t<from>:<to>\t<summary>`); other lines skipped. */
export function parsePushPorcelain(stdout: string): GitPushRef[] {
  const refs: GitPushRef[] = []
  for (const line of stdout.split(/\r?\n/)) {
    const m = /^([ +\-*!=])\t([^\t]*):([^\t]*)\t(.*)$/.exec(line)
    if (!m) continue
    refs.push({ flag: m[1], from: m[2], to: m[3], summary: m[4].trim() })
  }
  return refs
}

/** A push whose porcelain lists a rejected ref (`!`) was refused by the remote. */
export function pushWasRejected(refs: readonly GitPushRef[]): boolean {
  return refs.some(ref => ref.flag === '!' && /rejected|fetch first|non-fast-forward/.test(ref.summary))
}

/** Phase names git prints with `--progress` (a whitelist: nothing else of the line is kept). */
const PROGRESS_RE = /(?:^|remote: )((?:Enumerating|Counting|Compressing|Receiving|Resolving|Writing|Unpacking|Total|Updating|Checking out|Filtering content|Finding sources)(?: [a-z]+)?):\s+(\d{1,3})%/

export interface ProgressSnapshot {
  phase: string | null
  percent: number | null
}

/**
 * Reads `--progress` output: git separates its updates with `\r`. Keeps the last `<phase>: NN%` seen in
 * the chunk (and the pending tail across chunks). Only the phase name and the number are kept.
 */
export class ProgressReader {
  private tail = ''
  private current: ProgressSnapshot = { phase: null, percent: null }

  get snapshot(): ProgressSnapshot {
    return this.current
  }

  push(chunk: string): void {
    const text = this.tail + chunk
    const parts = text.split(/[\r\n]/)
    this.tail = (parts.pop() ?? '').slice(-512)
    for (const part of parts) this.read(part)
    this.read(this.tail)
  }

  private read(line: string): void {
    const m = PROGRESS_RE.exec(line)
    if (!m) return
    const percent = Math.max(0, Math.min(100, Number(m[2])))
    this.current = { phase: m[1], percent }
  }
}

/** A remote or branch name BAT puts on the command line: no option-like start, no spaces / control / shell-ish characters. */
export function isSafeRefName(name: unknown): name is string {
  return typeof name === 'string' && name.length > 0 && name.length <= 255 && !name.startsWith('-')
    && /^[A-Za-z0-9._/@+-]+$/.test(name) && !name.includes('..')
}

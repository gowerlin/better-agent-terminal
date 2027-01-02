/**
 * T1214 (PLAN-081): pure helpers of the Git panel's "AI commit message" button (AiCommitMessageButton.tsx).
 * docs/agent-guide/git-write-operations.md「AI 產生 commit 訊息」
 */
import { classifyClaudeError } from '../../lib/claude-error-classify'
import type { GitAiCommitMessageResult } from './git-write-types'

type Translate = (key: string, options?: Record<string, unknown>) => string

/** A request id for `git-ai:commit-message` / `git-ai:cancel` (main checks `/^[A-Za-z0-9_-]{8,64}$/`). */
export function newAiRequestId(random: () => number = Math.random): string {
  let id = 'ai'
  while (id.length < 20) id += Math.floor(random() * 36).toString(36)
  return id
}

/** Why the button is disabled (null = enabled). */
export type AiDisabledReason = 'unsupported' | 'nothing-staged' | 'busy' | null

export function aiDisabledReason(opts: { supported: boolean; stagedCount: number; busy: boolean }): AiDisabledReason {
  if (!opts.supported) return 'unsupported'
  if (opts.busy) return 'busy'
  if (opts.stagedCount === 0) return 'nothing-staged'
  return null
}

export type ClaudeFailureKind = 'cli-too-old' | 'auth' | 'limit' | 'other'

const AUTH_RE = /\b(?:not logged in|log ?in|\/login|authenticat\w*|invalid api key|oauth|unauthori[sz]ed|401)\b/i
const LIMIT_RE = /\b(?:usage limit|rate limit\w*|limit reached|quota|overloaded|429|529)\b/i

/** A `CLAUDE_ERROR` detail → what to tell the user (`classifyClaudeError` first). */
export function claudeFailureKind(detail: string | undefined): { kind: ClaudeFailureKind; requiredVersion?: string } {
  const text = detail ?? ''
  const classified = classifyClaudeError(text)
  if (classified.kind === 'cli-too-old') return { kind: 'cli-too-old', ...(classified.requiredVersion ? { requiredVersion: classified.requiredVersion } : {}) }
  if (AUTH_RE.test(text)) return { kind: 'auth' }
  if (LIMIT_RE.test(text)) return { kind: 'limit' }
  return { kind: 'other' }
}

/** A failed result → the line shown under the commit box (null for CANCELLED: nothing to say). */
export function aiErrorText(result: Extract<GitAiCommitMessageResult, { ok: false }>, t: Translate): string | null {
  if (result.code === 'CANCELLED') return null
  if (result.code !== 'CLAUDE_ERROR') return t(`git.write.ai.error.${result.code}`)
  const { kind, requiredVersion } = claudeFailureKind(result.detail)
  if (kind === 'cli-too-old') return t('git.write.ai.error.cliTooOld', { version: requiredVersion ?? '' })
  if (kind === 'auth') return t('git.write.ai.error.auth')
  if (kind === 'limit') return t('git.write.ai.error.limit')
  return t('git.write.ai.error.CLAUDE_ERROR', { detail: result.detail ? result.detail.split('\n')[0] : '' })
}

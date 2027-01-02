/**
 * T1214 (PLAN-081): the "AI message" button left of the commit button. Reads `git:commit-context(cwd)` on the
 * window's host (a remote window reads the remote repo), then asks the local main process
 * (`git-ai:commit-message`, Claude with the user's subscription login, Haiku) for a message and hands it to
 * `onFill` — 🔴 it never commits and never touches amend. docs/agent-guide/git-write-operations.md「AI 產生 commit 訊息」
 *
 * - Disabled with the reason: nothing staged, the panel is busy, or the host has no `git:commit-context`
 *   (a bat-server older than T1214) / the preload has no AI API.
 * - The commit box already has text → an in-page confirm first (no `window.confirm`, no Dialog); "Keep" leaves it.
 * - While running: progress + "Cancel" (`git-ai:cancel`, which ends the CLI process).
 */
import { useCallback, useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { isWriteUnsupported, gitWriteErrorText } from './git-changes-model'
import { aiDisabledReason, aiErrorText, newAiRequestId } from './ai-commit-message-model'

interface AiCommitMessageButtonProps {
  cwd: string
  stagedCount: number
  /** The panel is busy (stage / commit running) or not writable. */
  busy: boolean
  /** The commit box text right now. */
  currentMessage: string
  onFill: (message: string) => void
  /** True while a request runs (the panel disables the commit box and the commit button meanwhile). */
  onRunningChange: (running: boolean) => void
  onError: (text: string | null) => void
}

type Phase = 'idle' | 'confirm' | 'running'

export function AiCommitMessageButton({
  cwd, stagedCount, busy, currentMessage, onFill, onRunningChange, onError,
}: Readonly<AiCommitMessageButtonProps>) {
  const { t } = useTranslation()
  const apiPresent = typeof window.electronAPI?.git?.getCommitContext === 'function'
    && typeof window.electronAPI?.git?.aiCommitMessage === 'function'
  const [hostSupported, setHostSupported] = useState(true)
  const [phase, setPhase] = useState<Phase>('idle')
  const requestId = useRef<string | null>(null)
  const alive = useRef(true)

  useEffect(() => {
    alive.current = true
    return () => {
      alive.current = false
      const id = requestId.current
      if (id) void window.electronAPI.git.cancelAiCommitMessage(id).catch(() => undefined)
    }
  }, [])

  // another repository: the host may differ (a different window / profile) — check again
  useEffect(() => { setHostSupported(true) }, [cwd])

  const reason = aiDisabledReason({ supported: apiPresent && hostSupported, stagedCount, busy })

  const generate = useCallback(async () => {
    const id = newAiRequestId()
    requestId.current = id
    setPhase('running')
    onRunningChange(true)
    onError(null)
    try {
      let context
      try {
        context = await window.electronAPI.git.getCommitContext(cwd)
      } catch (err) {
        if (isWriteUnsupported(err)) {
          if (alive.current) {
            setHostSupported(false)
            onError(t('git.write.ai.unsupported'))
          }
          return
        }
        throw err
      }
      if (!alive.current || requestId.current !== id) return
      if (!context.ok) {
        onError(gitWriteErrorText(context, t))
        return
      }
      if (context.files.length === 0) {
        onError(t('git.write.ai.error.NOTHING_STAGED'))
        return
      }
      const result = await window.electronAPI.git.aiCommitMessage(id, context)
      if (!alive.current || requestId.current !== id) return
      if (result.ok) onFill(result.message)
      else onError(aiErrorText(result, t))
    } catch {
      if (alive.current) onError(t('git.write.ai.error.CLAUDE_ERROR', { detail: '' }))
    } finally {
      if (requestId.current === id) requestId.current = null
      if (alive.current) {
        setPhase('idle')
        onRunningChange(false)
      }
    }
  }, [cwd, onError, onFill, onRunningChange, t])

  const start = useCallback(() => {
    if (reason) return
    if (currentMessage.trim()) setPhase('confirm')
    else void generate()
  }, [currentMessage, generate, reason])

  const cancel = useCallback(() => {
    const id = requestId.current
    if (id) void window.electronAPI.git.cancelAiCommitMessage(id).catch(() => undefined)
  }, [])

  const title = reason === 'unsupported'
    ? t('git.write.ai.unsupported')
    : reason === 'nothing-staged' ? t('git.write.ai.nothingStaged') : t('git.write.ai.hint')

  if (phase === 'running') {
    return (
      <span className="git-ai-running" role="status">
        <span className="git-ai-progress">{t('git.write.ai.running')}</span>
        <button type="button" className="git-ai-cancel-btn" onClick={cancel}>{t('common.cancel')}</button>
      </span>
    )
  }

  return (
    <>
      <button
        type="button"
        className="git-ai-btn"
        data-testid="git-ai-commit-message"
        disabled={reason !== null || phase === 'confirm'}
        title={title}
        aria-label={t('git.write.ai.button')}
        onClick={start}
      >
        ✨ {t('git.write.ai.button')}
      </button>
      {phase === 'confirm' && (
        <div className="git-ai-confirm" role="group" aria-label={t('git.write.ai.replaceConfirm')}>
          <span>{t('git.write.ai.replaceConfirm')}</span>
          <button type="button" className="git-ai-confirm-replace" onClick={() => { void generate() }}>{t('git.write.ai.replace')}</button>
          <button type="button" className="git-ai-confirm-keep" onClick={() => setPhase('idle')}>{t('git.write.ai.keep')}</button>
        </div>
      )}
    </>
  )
}

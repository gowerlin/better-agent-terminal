/**
 * PLAN-078 W2 / T1153: the renderer side of the API credit terminal tab, for one workspace view.
 *
 *   - availability of the "+" menu item: a local window (not a remote profile window, no live remote connection)
 *     with a stored key (`apiCredit.status()`, codes only); re-read each time the add menu opens;
 *   - refusals of `pty:create` / `pty:restart` (`API_MODE_LOCAL_ONLY` / `API_KEY_UNAVAILABLE` /
 *     `AUTH_TOKEN_INHERITED`): one toast + a notice in the tab;
 *   - claude's custom API key prompt in an API tab: one hint per tab (`ClaudeApiKeyPromptWatcher`) — 🔴 read only:
 *     nothing is written to the PTY and the prompt is neither answered nor blocked.
 *
 * Main decides (electron/handlers/pty.ts); this only explains. Logs carry the tab id's first 8 characters and codes.
 */
import { useCallback, useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { TerminalInstance } from '../types'
import { ClaudeApiKeyPromptWatcher, isApiCreditTerminal, isCreditModeRefusalCode } from '../lib/credit-mode'
import { onPtyCreateRefused, showPtyNotice } from '../lib/pty-replay'
import { isLocalBatWindow } from '../lib/agy-plugin-install'
import { onPanelCreditRefused } from './apiCreditPanel'

type AddToast = (text: string, type?: 'info' | 'success' | 'warning', duration?: number) => void

type KeyStatus = { configured: boolean; reason?: 'plaintext-refused' | 'unavailable' | 'decrypt-failed' }

export const API_CREDIT_TOAST_MS = 15_000
export const API_CREDIT_PROMPT_HINT_MS = 30_000

export interface ApiCreditTerminalState {
  /** null = the item may be used; otherwise the reason it is disabled. */
  disabledReason: string | undefined
  /** Re-read the window kind and the key status (the add menu opened). */
  refresh: () => void
  /** Right before a new API tab: re-read, and toast why not (false) when it may not be opened. */
  checkBeforeAdd: () => Promise<boolean>
}

export function useApiCreditTerminal(
  workspaceId: string,
  terminals: readonly TerminalInstance[],
  isRemoteConnected: boolean,
  addToast: AddToast,
): ApiCreditTerminalState {
  const { t } = useTranslation()
  const [local, setLocal] = useState<boolean | null>(null)
  const [status, setStatus] = useState<KeyStatus | null>(null)

  const read = useCallback(async (): Promise<{ local: boolean; status: KeyStatus | null }> => {
    const isLocal = await isLocalBatWindow()
    let next: KeyStatus | null = null
    if (isLocal) {
      try {
        const answer = await window.electronAPI.apiCredit?.status()
        next = answer ? { configured: answer.configured === true, ...(answer.reason ? { reason: answer.reason } : {}) } : null
      } catch {
        next = null
      }
    }
    setLocal(isLocal)
    setStatus(next)
    return { local: isLocal, status: next }
  }, [])

  useEffect(() => { void read() }, [read])

  const reasonOf = useCallback((isLocal: boolean | null, keyStatus: KeyStatus | null): string | undefined => {
    if (isRemoteConnected || isLocal === false) return t('apiCreditTab.disabledRemote')
    if (isLocal === null) return t('apiCreditTab.disabledNoKey')
    if (keyStatus?.configured) return undefined
    return keyStatus?.reason ? t(`settings.apiCredit.reason.${keyStatus.reason}`) : t('apiCreditTab.disabledNoKey')
  }, [isRemoteConnected, t])

  const refresh = useCallback(() => { void read() }, [read])

  const checkBeforeAdd = useCallback(async (): Promise<boolean> => {
    const now = await read()
    const reason = reasonOf(now.local, now.status)
    if (!reason) return true
    addToast(reason, 'warning', API_CREDIT_TOAST_MS)
    return false
  }, [read, reasonOf, addToast])

  // refusals of this workspace's API tabs (restore after BAT reopened, ⏻, a new tab): a toast + a notice in the tab
  useEffect(() => onPtyCreateRefused((options, result) => {
    if (options.workspaceId !== workspaceId || !isCreditModeRefusalCode(result.code)) return
    window.electronAPI?.debug?.log(`[credit-mode] pty refused terminal=${options.id.slice(0, 8)} code=${result.code}`)
    const message = t(`apiCreditTab.refused.${result.code}`)
    showPtyNotice(options.id, t('apiCreditTab.refusedNotice', { message }))
    addToast(message, 'warning', API_CREDIT_TOAST_MS)
  }), [workspaceId, addToast, t])

  // PLAN-078 W5 / T1157: a refused API credit Claude Agent panel of this workspace (new, restored, /resume): a toast
  // (the panel itself shows the reason when it stays; one that never ran is removed — never kept as a plain panel)
  useEffect(() => onPanelCreditRefused(event => {
    if (event.workspaceId !== workspaceId) return
    addToast(t(`apiCreditPanel.refused.${event.code}`), 'warning', API_CREDIT_TOAST_MS)
  }), [workspaceId, addToast, t])

  // claude's custom API key prompt in an API tab of this workspace: one hint per tab (read only)
  const apiIdsRef = useRef<Set<string>>(new Set())
  apiIdsRef.current = new Set(terminals.filter(isApiCreditTerminal).map(term => term.id))
  const hintRef = useRef<(id: string) => void>(() => {})
  hintRef.current = (id: string) => {
    window.electronAPI?.debug?.log(`[credit-mode] claude custom API key prompt seen terminal=${id.slice(0, 8)} (hint shown)`)
    addToast(t('apiCreditTab.claudePromptHint'), 'warning', API_CREDIT_PROMPT_HINT_MS)
  }
  const hasApiTabs = terminals.some(isApiCreditTerminal)
  const watcherRef = useRef<ClaudeApiKeyPromptWatcher | null>(null)
  useEffect(() => {
    if (!hasApiTabs) return
    // kept for the view's life: the hint stays "shown once" per tab even when the last API tab closes and another opens
    const watcher = watcherRef.current ?? (watcherRef.current = new ClaudeApiKeyPromptWatcher())
    const offOutput = window.electronAPI?.pty?.onOutput?.((id: string, data: string) => {
      if (!apiIdsRef.current.has(id)) return
      if (watcher.feed(id, data)) hintRef.current(id)
    })
    const offExit = window.electronAPI?.pty?.onExit?.((id: string) => watcher.forget(id))
    return () => {
      offOutput?.()
      offExit?.()
    }
  }, [hasApiTabs])

  return { disabledReason: reasonOf(local, status), refresh, checkBeforeAdd }
}

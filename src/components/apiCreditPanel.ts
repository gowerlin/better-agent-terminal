/**
 * PLAN-078 W5 / T1157: the renderer side of the API credit Claude Agent panel.
 *
 *   - `openApiCreditPanel` (the "+" menu's "Claude Agent (API credit)"): `checkBeforeAdd` (useApiCreditTerminal: a
 *     local window with a stored key — otherwise a toast, no panel) → a `claude-code` panel with `creditMode: 'api'`
 *     and the " · API" title (`setAutoTitle`), focused. The panel starts its own session on mount (ClaudeAgentPanel),
 *     sending the flag; main decides.
 *   - `reportPanelCreditRefused`: main refused the panel's start / resume (`{ ok: false, code }`). The workspace view
 *     toasts the reason (`onPanelCreditRefused`); a panel that never had a conversation (no `sdkSessionId`) is removed
 *     — 🔴 never kept or restarted as a plain panel. One with a saved conversation stays, not started, with a notice.
 *
 * Only the flag is stored or sent, never a key. Logs carry the panel id's first 8 characters and codes.
 */
import type { AgentPresetId } from '../types/agent-presets'
import { workspaceStore } from '../stores/workspace-store'
import { API_CREDIT_PANEL_PRESET, apiCreditTerminalTitle, type CreditModeRefusalCode } from '../lib/credit-mode'

export interface OpenApiCreditPanelRequest {
  workspaceId: string
  /** useApiCreditTerminal's check (re-reads the window kind and the key status; toasts why not). */
  checkBeforeAdd: () => Promise<boolean>
}

export type OpenApiCreditPanelOutcome =
  | { opened: false; reason: 'not-allowed' }
  | { opened: true; terminalId: string }

const log = (line: string): void => { window.electronAPI?.debug?.log(line) }

export async function openApiCreditPanel(request: OpenApiCreditPanelRequest): Promise<OpenApiCreditPanelOutcome> {
  if (!(await request.checkBeforeAdd())) return { opened: false, reason: 'not-allowed' }
  const terminal = workspaceStore.addTerminal(request.workspaceId, API_CREDIT_PANEL_PRESET as AgentPresetId, { creditMode: 'api' })
  workspaceStore.setAutoTitle(terminal.id, apiCreditTerminalTitle(terminal.title))
  workspaceStore.setFocusedTerminal(terminal.id)
  workspaceStore.save()
  log(`[credit-mode] add panel=${terminal.id.slice(0, 8)}`)
  return { opened: true, terminalId: terminal.id }
}

export interface PanelCreditRefusedEvent {
  terminalId: string
  workspaceId: string | undefined
  code: CreditModeRefusalCode
  /** The panel was removed (it never had a conversation). */
  removed: boolean
}

type Listener = (event: PanelCreditRefusedEvent) => void
const listeners = new Set<Listener>()

/** Listen for refused API panels (the workspace view toasts). Returns the unsubscribe. */
export function onPanelCreditRefused(listener: Listener): () => void {
  listeners.add(listener)
  return () => { listeners.delete(listener) }
}

/**
 * Main refused API panel `terminalId` (`code`). A panel with no saved conversation is removed (it never ran); one
 * with a conversation stays as it is, not started (the panel shows the reason). Listeners hear it either way.
 */
export function reportPanelCreditRefused(terminalId: string, code: CreditModeRefusalCode): PanelCreditRefusedEvent {
  const terminal = workspaceStore.getState().terminals.find(t => t.id === terminalId)
  const removed = !!terminal && !terminal.sdkSessionId
  if (removed) {
    workspaceStore.removeTerminal(terminalId)
    workspaceStore.save()
  }
  const event: PanelCreditRefusedEvent = { terminalId, workspaceId: terminal?.workspaceId, code, removed }
  log(`[credit-mode] panel refused panel=${terminalId.slice(0, 8)} code=${code} removed=${removed}`)
  for (const listener of [...listeners]) {
    try { listener(event) } catch { /* a listener's failure changes nothing else */ }
  }
  return event
}

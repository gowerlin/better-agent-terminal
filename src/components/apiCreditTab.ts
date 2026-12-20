/**
 * PLAN-078 W2 / T1153, W3 / T1154: opening a new API credit terminal tab (the "+" menu item, and a snippet whose
 * action is 'api-tab'). Moved out of WorkspaceView (T1154) so the flow can be tested; W2's steps are unchanged.
 *
 *   1. `checkBeforeAdd` (useApiCreditTerminal): a local window with a stored key — otherwise a toast, no tab;
 *   2. the tab (`creditMode: 'api'`, the " · API" title through `setAutoTitle`), focused;
 *   3. `pty:create` with the flag (main decides; a refusal removes the tab again — never kept as a plain tab);
 *   4. T1154: `launch` (a snippet) is typed into **that** tab with the launch hold (`sendLaunchCommand`, BUG-231 /
 *      T0951: keys pressed before it follow it), only when the new shell really runs. 🔴 Never written to any other
 *      tab: a refusal creates nothing and sends nothing.
 *
 * Logs carry the tab id's first 8 characters and codes, never the snippet.
 */
import { workspaceStore } from '../stores/workspace-store'
import { apiCreditTerminalTitle, snippetApiTabLaunchCommand } from '../lib/credit-mode'
import { createPtyWithReplay, shouldSendLaunchCommand } from '../lib/pty-replay'
import { releaseLaunchHold, sendLaunchCommand } from '../lib/launch-command'
import { getShellFromSettings } from '../lib/terminal-drop'

export interface OpenApiCreditTabRequest {
  workspaceId: string
  cwd: string
  customEnv: Record<string, string>
  /** useApiCreditTerminal's check (re-reads the window kind and the key status; toasts why not). */
  checkBeforeAdd: () => Promise<boolean>
  /** T1154: the snippet to run in the new tab (always with Enter). Absent = the "+" menu: just the tab. */
  launch?: string
}

export interface OpenApiCreditTabDeps {
  getShell: () => Promise<string | undefined>
  createPty: typeof createPtyWithReplay
  sendLaunchCommand: (id: string, data: string) => void
  releaseLaunchHold: (id: string) => void
  log: (line: string) => void
}

const defaultDeps: OpenApiCreditTabDeps = {
  getShell: getShellFromSettings,
  createPty: options => createPtyWithReplay(options),
  sendLaunchCommand: (id, data) => sendLaunchCommand(id, data),
  releaseLaunchHold: id => releaseLaunchHold(id),
  log: line => window.electronAPI?.debug?.log(line),
}

export type OpenApiCreditTabOutcome =
  | { opened: false; reason: 'not-allowed' }
  | { opened: false; reason: 'refused'; code?: string }
  | { opened: true; terminalId: string; launched: boolean }

export async function openApiCreditTab(
  request: OpenApiCreditTabRequest,
  deps: OpenApiCreditTabDeps = defaultDeps,
): Promise<OpenApiCreditTabOutcome> {
  if (!(await request.checkBeforeAdd())) return { opened: false, reason: 'not-allowed' }
  const withLaunch = request.launch !== undefined
  const terminal = workspaceStore.addTerminal(request.workspaceId, undefined, { creditMode: 'api' })
  workspaceStore.setAutoTitle(terminal.id, apiCreditTerminalTitle(terminal.title))
  workspaceStore.setFocusedTerminal(terminal.id)
  const shell = await deps.getShell()
  const result = await deps.createPty({
    id: terminal.id,
    cwd: request.cwd,
    type: 'terminal',
    shell,
    customEnv: request.customEnv,
    workspaceId: request.workspaceId,  // T0176: BAT_WORKSPACE_ID env injection
    creditMode: 'api',
    ...(withLaunch ? { holdInputUntilLaunch: true } : {}), // BUG-231 / T0951
  })
  deps.log(`[credit-mode] add terminal=${terminal.id.slice(0, 8)} ok=${result.ok}${result.code ? ` code=${result.code}` : ''}${withLaunch ? ' snippet=api-tab' : ''}`)
  if (!result.ok) {
    workspaceStore.removeTerminal(terminal.id)
    workspaceStore.save()
    return { opened: false, reason: 'refused', ...(result.code ? { code: result.code } : {}) }
  }
  let launched = false
  if (withLaunch) {
    if (shouldSendLaunchCommand(result)) {
      deps.sendLaunchCommand(terminal.id, snippetApiTabLaunchCommand(request.launch!))
      launched = true
    } else {
      deps.releaseLaunchHold(terminal.id)
    }
  }
  workspaceStore.save()
  return { opened: true, terminalId: terminal.id, launched }
}

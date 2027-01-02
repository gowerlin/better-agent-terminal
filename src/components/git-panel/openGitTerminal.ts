/**
 * T1212 (PLAN-081): the Git panel's "Open in terminal" — a new terminal tab in the repository folder with
 * a command **typed but not run** (no Enter), so the user answers git / ssh's prompt there once
 * (T1209 §7.2). docs/agent-guide/git-write-operations.md「在終端機開啟」
 *
 * 🔴 The existing paths only, no new way to write a PTY: the tab as "+" → "Terminal" makes it
 *    (`addTerminal` + `createPtyWithReplay`, the workspace's env vars, `BAT_WORKSPACE_ID`), and the command
 *    through `sendLaunchCommand` with the launch hold (BUG-231 / T0951) — without the `\r`. A remote
 *    window's tab runs on that host, as every tab of the window does.
 * 🔴 Nothing is logged but the tab id prefix: the command may name a remote / branch.
 */
import { workspaceStore } from '../../stores/workspace-store'
import { settingsStore } from '../../stores/settings-store'
import { createPtyWithReplay, shouldSendLaunchCommand } from '../../lib/pty-replay'
import { releaseLaunchHold, sendLaunchCommand } from '../../lib/launch-command'
import { getShellFromSettings } from '../../lib/terminal-drop'
import type { EnvVariable } from '../../types'

export interface OpenGitTerminalDeps {
  getShell: () => Promise<string | undefined>
  createPty: typeof createPtyWithReplay
  sendLaunchCommand: (id: string, data: string) => void
  releaseLaunchHold: (id: string) => void
}

const defaultDeps: OpenGitTerminalDeps = {
  getShell: getShellFromSettings,
  createPty: options => createPtyWithReplay(options),
  sendLaunchCommand: (id, data) => sendLaunchCommand(id, data),
  releaseLaunchHold: id => releaseLaunchHold(id),
}

// Same merge as WorkspaceView's terminals: global vars, then workspace vars override.
function mergeEnvVars(global: EnvVariable[] = [], workspace: EnvVariable[] = []): Record<string, string> {
  const result: Record<string, string> = {}
  for (const env of [...global, ...workspace]) {
    if (env.enabled && env.key) result[env.key] = env.value
  }
  return result
}

export type OpenGitTerminalOutcome = { opened: false } | { opened: true; terminalId: string; prefilled: boolean }

/**
 * Opens the tab for the workspace whose folder the panel shows (`workspaceFolderPath`; the active workspace
 * when none matches) with `cwd` = the folder the panel shows (the workspace folder or a worktree).
 */
export async function openGitTerminal(
  request: { workspaceFolderPath: string; cwd: string; command: string },
  deps: OpenGitTerminalDeps = defaultDeps,
): Promise<OpenGitTerminalOutcome> {
  const state = workspaceStore.getState()
  const workspace = state.workspaces.find(w => w.folderPath === request.workspaceFolderPath)
    ?? state.workspaces.find(w => w.id === state.activeWorkspaceId)
  if (!workspace) return { opened: false }
  const command = request.command.replace(/[\r\n]+/g, ' ').trim()
  const terminal = workspaceStore.addTerminal(workspace.id)
  workspaceStore.setFocusedTerminal(terminal.id)
  const shell = await deps.getShell()
  const settings = settingsStore.getSettings()
  const result = await deps.createPty({
    id: terminal.id,
    cwd: request.cwd,
    type: 'terminal',
    shell,
    customEnv: mergeEnvVars(settings.globalEnvVars, workspace.envVars),
    workspaceId: workspace.id, // T0176: BAT_WORKSPACE_ID env injection
    ...(command ? { holdInputUntilLaunch: true } : {}), // BUG-231 / T0951
  })
  let prefilled = false
  if (command) {
    if (shouldSendLaunchCommand(result)) {
      deps.sendLaunchCommand(terminal.id, command) // 🔴 no '\r': typed, not run
      prefilled = true
    } else {
      deps.releaseLaunchHold(terminal.id)
    }
  }
  workspaceStore.save()
  return { opened: true, terminalId: terminal.id, prefilled }
}

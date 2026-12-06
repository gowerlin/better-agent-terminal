import { beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('../../lib/pty-replay', () => ({ requestPtyReplay: vi.fn() }))

import { workspaceStore } from '../workspace-store'

beforeEach(() => {
  const state = workspaceStore.getState()
  state.terminals.slice().forEach(terminal => workspaceStore.removeTerminal(terminal.id))
  state.workspaces.slice().forEach(workspace => workspaceStore.removeWorkspace(workspace.id))
  ;(window as unknown as { electronAPI: unknown }).electronAPI = {
    debug: { log: vi.fn() },
    workspace: { save: vi.fn(async () => true), load: vi.fn(async () => null) },
  }
})

describe('workspace terminal focus', () => {
  it('keeps focus on an Agent in the same workspace when its focused shell closes', () => {
    const other = workspaceStore.addWorkspace('other', '/tmp/other')
    const workspace = workspaceStore.addWorkspace('active', '/tmp/active')
    workspaceStore.setActiveWorkspace(workspace.id)

    workspaceStore.addTerminal(other.id)
    const agent = workspaceStore.addTerminal(workspace.id, 'codex-agent')
    const shell = workspaceStore.addTerminal(workspace.id)
    workspaceStore.setFocusedTerminal(shell.id)

    workspaceStore.removeTerminal(shell.id)

    expect(workspaceStore.getState().focusedTerminalId).toBe(agent.id)
  })

  it('clears focus instead of selecting a terminal from another workspace', () => {
    const other = workspaceStore.addWorkspace('other', '/tmp/other')
    const workspace = workspaceStore.addWorkspace('active', '/tmp/active')
    workspaceStore.setActiveWorkspace(workspace.id)

    const otherTerminal = workspaceStore.addTerminal(other.id)
    const shell = workspaceStore.addTerminal(workspace.id)
    workspaceStore.setFocusedTerminal(shell.id)

    workspaceStore.removeTerminal(shell.id)

    expect(workspaceStore.getState().focusedTerminalId).toBeNull()
    expect(workspaceStore.getState().focusedTerminalId).not.toBe(otherTerminal.id)
  })

  it('focuses a new terminal in the active workspace when the old focus was elsewhere', () => {
    const other = workspaceStore.addWorkspace('other', '/tmp/other')
    const workspace = workspaceStore.addWorkspace('active', '/tmp/active')
    workspaceStore.setActiveWorkspace(workspace.id)

    const otherTerminal = workspaceStore.addTerminal(other.id)
    workspaceStore.setFocusedTerminal(otherTerminal.id)

    const terminal = workspaceStore.addTerminal(workspace.id)

    expect(workspaceStore.getState().focusedTerminalId).toBe(terminal.id)
  })
})

/**
 * PLAN-078 W2 / T1153: an API credit tab's flag is saved with the tab (`workspaceStore.save`) and comes back on
 * load, so a new PTY of it (BAT reopened, ⏻) sends `creditMode: 'api'` again. Only the flag: the save never holds
 * a key. A plain tab and an older save carry nothing (their pty:create is unchanged).
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('../pty-replay', () => ({ requestPtyReplay: vi.fn() }))

import { creditModeCreateFields, apiCreditTerminalTitle } from '../credit-mode'
import { workspaceStore } from '../../stores/workspace-store'

const saves: string[] = []
let loadData: string | null = null

beforeEach(() => {
  saves.length = 0
  loadData = null
  ;(window as unknown as { electronAPI: unknown }).electronAPI = {
    debug: { log: vi.fn() },
    pty: { kill: vi.fn() },
    claude: { stopSession: vi.fn() },
    workspace: {
      save: vi.fn(async (data: string) => { saves.push(data); return true }),
      load: vi.fn(async () => loadData),
      adoptDetached: vi.fn(async () => null),
    },
  }
  workspaceStore.getState().workspaces.slice().forEach(w => workspaceStore.removeWorkspace(w.id))
  workspaceStore.getState().terminals.slice().forEach(t => workspaceStore.removeTerminal(t.id))
})

afterEach(() => {
  workspaceStore.stopAutoSave()
})

describe('workspace store: creditMode (T1153)', () => {
  it('addTerminal records the flag; save → load keeps it; plain and older tabs carry none', async () => {
    const ws = workspaceStore.addWorkspace('ws', '/tmp/ws')
    const api = workspaceStore.addTerminal(ws.id, undefined, { creditMode: 'api' })
    workspaceStore.setAutoTitle(api.id, apiCreditTerminalTitle(api.title))
    const plain = workspaceStore.addTerminal(ws.id)
    const find = (id: string) => workspaceStore.getState().terminals.find(t => t.id === id)
    expect(find(api.id)?.creditMode).toBe('api')
    expect(find(api.id)?.title).toBe('New Terminal · API')
    expect(find(api.id)?.autoTitle).toBe('New Terminal · API')
    expect(find(plain.id)?.creditMode).toBeUndefined()

    await workspaceStore.save()
    const data = saves[saves.length - 1]
    const saved = JSON.parse(data).terminals as Array<Record<string, unknown>>
    expect(saved.find(t => t.id === api.id)?.creditMode).toBe('api')
    expect(saved.find(t => t.id === plain.id)?.creditMode).toBeUndefined()
    expect(data).not.toMatch(/ANTHROPIC_API_KEY|sk-ant/)

    loadData = JSON.stringify({
      workspaces: workspaceStore.getState().workspaces,
      activeWorkspaceId: ws.id,
      terminals: [
        ...saved,
        { id: 'old', workspaceId: ws.id, type: 'terminal', title: 'x' },
        { id: 'odd', workspaceId: ws.id, type: 'terminal', title: 'y', creditMode: 'API' },
      ],
    })
    workspaceStore.getState().terminals.slice().forEach(t => workspaceStore.removeTerminal(t.id))
    await workspaceStore.load()
    expect(creditModeCreateFields(find(api.id))).toEqual({ creditMode: 'api' })
    expect(find(api.id)?.title).toBe('New Terminal · API')
    expect(creditModeCreateFields(find(plain.id))).toEqual({})
    expect(creditModeCreateFields(find('old'))).toEqual({})
    expect(find('odd')?.creditMode).toBeUndefined()
  })
})

/**
 * PLAN-079 W1 / T1165 (K-4): a helper-dispatched API credit Worker (`terminal:created-externally` with
 * `creditMode: 'api'`) is added as an API credit tab — the Worker title + ` · API` (an auto title, so a user rename
 * wins), the flag saved with the tab (⏻ / BAT reopen keep API mode). 🔴 Without the flag the tab is exactly as
 * before T1165; a remote server's event never makes one (API credit Workers are local only).
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('../pty-replay', () => ({ requestPtyReplay: vi.fn() }))

import { workspaceStore } from '../../stores/workspace-store'

const saves: string[] = []

beforeEach(() => {
  saves.length = 0
  ;(window as unknown as { electronAPI: unknown }).electronAPI = {
    debug: { log: vi.fn() },
    pty: { kill: vi.fn() },
    claude: { stopSession: vi.fn() },
    workspace: {
      save: vi.fn(async (data: string) => { saves.push(data); return true }),
      load: vi.fn(async () => null),
      adoptDetached: vi.fn(async () => null),
    },
  }
  workspaceStore.getState().workspaces.slice().forEach(w => workspaceStore.removeWorkspace(w.id))
  workspaceStore.getState().terminals.slice().forEach(t => workspaceStore.removeTerminal(t.id))
})

afterEach(() => {
  workspaceStore.stopAutoSave()
})

const worker = (id: string, extra: Record<string, unknown> = {}) => ({
  id,
  cwd: '/tmp/ws',
  command: "claude -p --permission-prompts none --output-format stream-json --verbose --max-budget-usd 5 '/ct-exec T1165'",
  agent: 'claude-cli',
  agentName: 'Claude CLI',
  towerTerminalId: 'tower-1',
  workorder: 'T1165',
  dispatchedByHelper: true,
  ...extra,
})

describe('addExternalTerminal: API credit Worker (T1165)', () => {
  it('creditMode api → the Worker title + " · API", the flag kept and saved', async () => {
    const ws = workspaceStore.addWorkspace('ws', '/tmp/ws')
    const plain = workspaceStore.addExternalTerminal({ ...worker('w-plain'), workspaceId: ws.id })!
    const api = workspaceStore.addExternalTerminal({ ...worker('w-api'), workspaceId: ws.id, creditMode: 'api' })!
    expect(api.title).toBe(`${plain.title} · API`)
    expect(api.autoTitle).toBe(api.title)
    expect(api.creditMode).toBe('api')
    expect(api.workorder).toBe('T1165')
    expect(api.towerTerminalId).toBe('tower-1')

    await workspaceStore.save()
    const saved = JSON.parse(saves[saves.length - 1]).terminals as Array<Record<string, unknown>>
    expect(saved.find(t => t.id === 'w-api')?.creditMode).toBe('api')
    expect(saved.find(t => t.id === 'w-plain')?.creditMode).toBeUndefined()
  })

  it('🔴 without the flag (or any other value) the tab is the one before T1165', () => {
    const ws = workspaceStore.addWorkspace('ws', '/tmp/ws')
    const a = workspaceStore.addExternalTerminal({ ...worker('w-a'), workspaceId: ws.id })!
    const b = workspaceStore.addExternalTerminal({ ...worker('w-b'), workspaceId: ws.id, creditMode: 'API' })!
    for (const t of [a, b]) {
      expect(t).not.toHaveProperty('creditMode')
      expect(t.title).not.toMatch(/ · API$/)
    }
    expect(Object.keys(a).sort()).toEqual(Object.keys(b).sort())
  })

  it('a remote server\'s event never makes an API credit tab', () => {
    const ws = workspaceStore.addWorkspace('ws', '/tmp/ws')
    const t = workspaceStore.addExternalTerminal({ ...worker('w-r'), workspaceId: ws.id, remote: true, creditMode: 'api' })!
    expect(t.creditMode).toBeUndefined()
    expect(t.title).not.toMatch(/ · API$/)
  })
})

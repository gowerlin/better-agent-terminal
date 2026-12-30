/**
 * T1198 / BUG-290: main sends `terminal:created-externally` / `terminal:close-requested` again to a window that
 * became ready (electron/pending-tab-events.ts). The renderer applies them with its existing listeners, so these
 * must be idempotent:
 *
 * - a resent created event for a tab the window already holds (restored from its save, or added before) → no
 *   second tab, no save, the tab unchanged
 * - a resent close request for a tab the window does not hold → `ownsTerminalForCloseRequest` says no; nothing
 *   is closed, nothing throws
 * - App.tsx: the two listeners are the ones the resend reaches (source guard), and the renderer adds no other
 *   path for them
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import * as fs from 'fs'
import * as path from 'path'

const replay = vi.hoisted(() => ({ requestPtyReplay: vi.fn() }))
vi.mock('../../lib/pty-replay', () => replay)

import { ownsTerminalForCloseRequest, workspaceStore } from '../workspace-store'

let saves = 0

beforeEach(() => {
  saves = 0
  ;(window as unknown as { electronAPI: unknown }).electronAPI = {
    debug: { log: vi.fn() },
    pty: { kill: vi.fn() },
    claude: { stopSession: vi.fn() },
    workspace: {
      save: vi.fn(async () => { saves += 1; return true }),
      load: vi.fn(async () => null),
      adoptDetached: vi.fn(async () => null),
    },
  }
  workspaceStore.getState().workspaces.slice().forEach(w => workspaceStore.removeWorkspace(w.id))
})

afterEach(() => {
  workspaceStore.stopAutoSave()
})

describe('resent tab events are idempotent (T1198)', () => {
  it('a created event for a tab the window holds adds nothing', () => {
    const ws = workspaceStore.addWorkspace('ws', '/tmp/ws')
    const info = { id: 'worker-1', cwd: '/tmp/ws', workspaceId: ws.id, workorder: 'T1198', towerTerminalId: 'tower-1', dispatchedByHelper: true, workspaceResolved: true }
    expect(workspaceStore.addExternalTerminal(info)).not.toBeNull()
    const before = workspaceStore.getState().terminals.find(t => t.id === 'worker-1')
    saves = 0
    // the resend: same payload again
    expect(workspaceStore.addExternalTerminal(info)).toBeNull()
    expect(workspaceStore.getState().terminals.filter(t => t.id === 'worker-1')).toHaveLength(1)
    expect(workspaceStore.getState().terminals.find(t => t.id === 'worker-1')).toBe(before)
    expect(saves).toBe(0)
  })

  it('a created event for a workspace another window holds is skipped (as the first send was)', () => {
    workspaceStore.addWorkspace('ws', '/tmp/ws')
    expect(workspaceStore.addExternalTerminal({ id: 'worker-2', cwd: '/x', workspaceId: 'ws-elsewhere', workspaceResolved: true })).toBeNull()
    expect(workspaceStore.getState().terminals).toHaveLength(0)
  })

  it('a close request for a tab this window does not hold: not owned, nothing happens', () => {
    const terminal = workspaceStore.getState().terminals.find(t => t.id === 'gone')
    expect(ownsTerminalForCloseRequest(terminal, null, new Set())).toBe(false)
    expect(ownsTerminalForCloseRequest(terminal, 'ws-detached', new Set())).toBe(false)
  })

  it('App.tsx: the resend reaches the existing listeners (add + save / ownership + closeTerminalNow)', () => {
    const app = fs.readFileSync(path.join(__dirname, '..', '..', 'App.tsx'), 'utf8')
    expect(app).toMatch(/onCreatedExternally\(\(info\) => \{\s*const added = workspaceStore\.addExternalTerminal\(info\)\s*if \(added\) \{[\s\S]*?workspaceStore\.save\(\)/)
    expect(app).toMatch(/onCloseRequested\(\(\{ id \}\) => \{[\s\S]*?ownsTerminalForCloseRequest\(terminal, detachedWorkspaceId, detachedIds\)\) return[\s\S]*?closeTerminalNow\(id, \{ cleanWorktree: false \}\)/)
    // the window-ready call that makes main resend (T1025's resync, after the workspaces are loaded)
    expect(app).toMatch(/if \(!profileReady\) return\s*void resyncTowerRoles\(window\.electronAPI\?\.pty/)
  })
})

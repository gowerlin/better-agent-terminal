// @vitest-environment node
/**
 * PLAN-078 W3 / T1154: the snippet action 'api-tab' is stored and read back like the other actions (create, update,
 * a reload of snippets.json); the old actions and the backfill of an old snippet without `action` are unchanged.
 */
import * as fs from 'fs'
import * as os from 'os'
import * as path from 'path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const state = vi.hoisted(() => ({ userData: '' }))

vi.mock('electron', () => ({
  app: { getPath: () => state.userData },
}))
vi.mock('../logger', () => ({ logger: { log: vi.fn(), error: vi.fn(), warn: vi.fn() } }))

describe('snippetDb action api-tab', () => {
  beforeEach(() => {
    vi.resetModules()
    state.userData = fs.mkdtempSync(path.join(os.tmpdir(), 'bat-t1154-snippets-'))
  })

  afterEach(() => {
    fs.rmSync(state.userData, { recursive: true, force: true })
  })

  const file = () => path.join(state.userData, 'snippets.json')

  it('create → read back → reload from disk keeps api-tab', async () => {
    const { snippetDb } = await import('../snippet-db')
    const created = snippetDb.create({ title: 'run', content: 'claude -p "x"', action: 'api-tab', workspaceId: 'ws' })
    expect(created.action).toBe('api-tab')
    expect(snippetDb.getById(created.id)?.action).toBe('api-tab')
    expect(JSON.parse(fs.readFileSync(file(), 'utf-8')).snippets[0].action).toBe('api-tab')

    vi.resetModules()
    const reloaded = (await import('../snippet-db')).snippetDb
    expect(reloaded.getByWorkspace('ws').map(s => s.action)).toEqual(['api-tab'])
  })

  it('update switches to and from api-tab; an update without action keeps it', async () => {
    const { snippetDb } = await import('../snippet-db')
    const s = snippetDb.create({ title: 't', content: 'c' })
    expect(s.action).toBe('terminal')
    expect(snippetDb.update(s.id, { action: 'api-tab' })?.action).toBe('api-tab')
    expect(snippetDb.update(s.id, { title: 't2' })?.action).toBe('api-tab')
    expect(snippetDb.update(s.id, { action: 'clipboard' })?.action).toBe('clipboard')
  })

  it('old actions and the backfill of a snippet without action are unchanged', async () => {
    fs.writeFileSync(file(), JSON.stringify({
      snippets: [
        { id: 1, title: 'old', content: 'c', format: 'plaintext', isFavorite: false, createdAt: 1, updatedAt: 1 },
        { id: 2, title: 'a', content: 'c', format: 'plaintext', action: 'agent', isFavorite: false, createdAt: 2, updatedAt: 2 },
        { id: 3, title: 'api', content: 'c', format: 'plaintext', action: 'api-tab', isFavorite: false, createdAt: 3, updatedAt: 3 },
      ],
      nextId: 4,
    }))
    const { snippetDb } = await import('../snippet-db')
    const byId = new Map(snippetDb.getAll().map(s => [s.id, s.action]))
    expect(byId.get(1)).toBe('terminal')
    expect(byId.get(2)).toBe('agent')
    expect(byId.get(3)).toBe('api-tab')
  })
})

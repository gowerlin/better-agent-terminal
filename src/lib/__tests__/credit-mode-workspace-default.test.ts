/**
 * PLAN-078 W4 / T1155: the workspace's default credit mode (`Workspace.defaultCreditMode`).
 *   - the lookup (`workspaceDefaultCreditMode`): 'api' or nothing;
 *   - the store method: sets / clears the flag of one workspace only, saved at once; it survives save → load;
 *   - source guards: only the "+" menu reads it. Tower tabs, agent tabs, helper dispatch (main), the panel's
 *     ▶ dispatch (src/utils/control-tower-launch.ts), restoring saved tabs and snippets never do.
 */
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join, relative, resolve } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('../pty-replay', () => ({ requestPtyReplay: vi.fn() }))

import { workspaceDefaultCreditMode } from '../credit-mode'
import { workspaceStore } from '../../stores/workspace-store'

const ROOT = resolve(__dirname, '../../..')
const read = (rel: string) => readFileSync(resolve(ROOT, rel), 'utf8')

function sourceFiles(dir: string): string[] {
  const out: string[] = []
  for (const name of readdirSync(dir)) {
    const full = join(dir, name)
    if (statSync(full).isDirectory()) {
      if (name === '__tests__' || name === 'node_modules') continue
      out.push(...sourceFiles(full))
    } else if (/\.(ts|tsx|mts|cts|js|mjs|cjs)$/.test(name) && !/\.test\./.test(name)) {
      out.push(relative(ROOT, full).replace(/\\/g, '/'))
    }
  }
  return out
}

/** Source without comments (block and line), so a comment that names the field is not a read. */
function code(rel: string): string {
  return read(rel).replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:'"`])\/\/.*$/gm, '$1')
}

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

describe('workspaceDefaultCreditMode (T1155)', () => {
  it("'api' only; anything else (missing, typo, another value, no workspace) is no default", () => {
    expect(workspaceDefaultCreditMode({ defaultCreditMode: 'api' })).toBe('api')
    expect(workspaceDefaultCreditMode({})).toBeUndefined()
    expect(workspaceDefaultCreditMode({ defaultCreditMode: 'API' })).toBeUndefined()
    expect(workspaceDefaultCreditMode({ defaultCreditMode: true })).toBeUndefined()
    expect(workspaceDefaultCreditMode(null)).toBeUndefined()
    expect(workspaceDefaultCreditMode(undefined)).toBeUndefined()
  })
})

describe('workspace store: setWorkspaceDefaultCreditMode (T1155)', () => {
  it('sets / clears the flag of that workspace only, saved at once; save → load keeps it', async () => {
    const a = workspaceStore.addWorkspace('a', '/tmp/a')
    const b = workspaceStore.addWorkspace('b', '/tmp/b')
    await workspaceStore.save()
    const before = saves.length

    workspaceStore.setWorkspaceDefaultCreditMode(a.id, 'api')
    await workspaceStore.save() // drain the save queue
    expect(saves.length).toBeGreaterThan(before)
    const ws = () => workspaceStore.getState().workspaces
    expect(workspaceDefaultCreditMode(ws().find(w => w.id === a.id))).toBe('api')
    expect(workspaceDefaultCreditMode(ws().find(w => w.id === b.id))).toBeUndefined()
    expect('defaultCreditMode' in ws().find(w => w.id === b.id)!).toBe(false)

    const saved = JSON.parse(saves[saves.length - 1])
    expect(saved.workspaces.find((w: { id: string }) => w.id === a.id).defaultCreditMode).toBe('api')
    expect(saved.workspaces.find((w: { id: string }) => w.id === b.id).defaultCreditMode).toBeUndefined()
    // only the flag: no key-shaped value anywhere in the save
    expect(saves[saves.length - 1]).not.toMatch(/sk-ant-/)

    loadData = saves[saves.length - 1]
    await workspaceStore.load()
    expect(workspaceDefaultCreditMode(ws().find(w => w.id === a.id))).toBe('api')
    expect(workspaceDefaultCreditMode(ws().find(w => w.id === b.id))).toBeUndefined()

    workspaceStore.setWorkspaceDefaultCreditMode(a.id, undefined)
    expect('defaultCreditMode' in ws().find(w => w.id === a.id)!).toBe(false)
  })

  it('a new tab of a workspace with the default is still a plain tab (only the "+" menu decides)', () => {
    const a = workspaceStore.addWorkspace('a', '/tmp/a')
    workspaceStore.setWorkspaceDefaultCreditMode(a.id, 'api')
    expect(workspaceStore.addTerminal(a.id).creditMode).toBeUndefined()
    expect(workspaceStore.addTerminal(a.id, 'claude-cli', { launchRole: 'tower' }).creditMode).toBeUndefined()
    expect(workspaceStore.addTerminal(a.id, 'codex-cli').creditMode).toBeUndefined()
  })
})

describe('source guards (T1155): only the "+" menu reads the workspace default', () => {
  const files = [...sourceFiles(resolve(ROOT, 'src')), ...sourceFiles(resolve(ROOT, 'electron')), ...sourceFiles(resolve(ROOT, 'scripts'))]

  it('`defaultCreditMode` appears only in the type, the lookup and the store setter (everyone else uses the lookup)', () => {
    const readers = files.filter(f => /\bdefaultCreditMode\b/.test(code(f))).sort()
    expect(readers).toEqual([
      'src/lib/credit-mode.ts',
      'src/stores/workspace-store.ts',
      'src/types/index.ts',
    ])
  })

  it('`workspaceDefaultCreditMode(` is called only by the "+" menu wiring and the settings dialog', () => {
    const callers = files
      .filter(f => f !== 'src/lib/credit-mode.ts' && /\bworkspaceDefaultCreditMode\(/.test(code(f)))
      .sort()
    expect(callers).toEqual(['src/components/WorkspaceEnvDialog.tsx', 'src/components/WorkspaceView.tsx'])
  })

  it('WorkspaceView: one call, inside the ThumbnailBar `apiCreditTerminal` prop', () => {
    const src = code('src/components/WorkspaceView.tsx')
    const calls = src.match(/\bworkspaceDefaultCreditMode\(/g) ?? []
    expect(calls).toHaveLength(1)
    const start = src.indexOf('apiCreditTerminal={{')
    expect(start).toBeGreaterThan(-1)
    const end = src.indexOf('}}', src.indexOf('isDefault', start))
    const at = src.indexOf('workspaceDefaultCreditMode(')
    expect(at).toBeGreaterThan(start)
    expect(at).toBeLessThan(end)
  })

  it('WorkspaceView: tower / agent / exec / restore paths never ask for an API tab', () => {
    const src = code('src/components/WorkspaceView.tsx')
    // tower tabs (Claude / Antigravity): `launchRole: 'tower'` only, never a credit mode
    for (const m of src.matchAll(/addTerminal\([^)]*launchRole: 'tower'[^)]*\)/g)) expect(m[0]).not.toMatch(/creditMode/)
    // the only API tab: `openApiCreditTab` (./apiCreditTab.ts, addTerminal + createPtyWithReplay; T1154 moved the W2
    // steps there), reached from WorkspaceView only through handleAddApiCreditTerminal (T1156 merge: guard relocated)
    expect(src.match(/creditMode: 'api'/g) ?? []).toHaveLength(0)
    expect(src.match(/openApiCreditTab\(/g) ?? []).toHaveLength(1)
    const handler = src.slice(src.indexOf('const handleAddApiCreditTerminal'), src.indexOf('const handleExecWorkOrder'))
    expect(handler.match(/openApiCreditTab\(/g) ?? []).toHaveLength(1)
    expect(handler).toMatch(/checkBeforeAdd: apiCredit\.checkBeforeAdd/)
    const opener = code('src/components/apiCreditTab.ts')
    expect(opener.match(/creditMode: 'api'/g) ?? []).toHaveLength(2)
    const openerBody = opener.slice(opener.indexOf('export async function openApiCreditTab'))
    expect(openerBody.match(/creditMode: 'api'/g) ?? []).toHaveLength(2)
    expect(openerBody).toMatch(/if \(!\(await request\.checkBeforeAdd\(\)\)\) return/)
    // restore / ⏻ use each tab's own flag
    expect(src.match(/creditModeCreateFields\(terminal\)/g) ?? []).toHaveLength(2)
  })

  it('the panel ▶ dispatch is explicitly excluded (typed `never`, no credit mode in either payload)', () => {
    const src = code('src/utils/control-tower-launch.ts')
    expect(src).toMatch(/creditMode\?: never/)
    expect(src.match(/creditMode/g) ?? []).toHaveLength(1)
  })

  it('main (helper dispatch, pty handlers) never reads the workspace default', () => {
    const electron = files.filter(f => f.startsWith('electron/'))
    expect(electron.length).toBeGreaterThan(10)
    for (const f of electron) expect(read(f), f).not.toMatch(/defaultCreditMode/)
  })
})

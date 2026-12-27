/**
 * T1186 (refs PR #43, U-281: B, D1101):
 *
 * - `CtReadCache` with a stamp from `fs:readdir(dir, { withStats: true })`: a usable stamp replaces
 *   `fs:stat`; a stamp of another shape / missing → `fs:stat` as before (T1141 rules unchanged);
 * - the panel and the Inbox list `_ct-workorders/` with `{ withStats: true }`: a host that knows it saves
 *   every `fs:stat` of a listed file; an older bat-server (ignores the option, no stats) → `fs:stat` per
 *   file, and the shown data is the same either way;
 * - a workspace switch clears the panel in the same render: the previous workspace's work orders never
 *   show while the new one loads, and switching back reports no status change (BUG-127).
 */
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { act, cleanup, render } from '@testing-library/react'
import i18n from '../../i18n'
import { ControlTowerPanel } from '../ControlTowerPanel'
import { loadInboxFiles } from '../inbox/InboxDataSource'
import { CtReadCache, cachedReadMany, stampsFromReaddirEntries } from '../../lib/ct-read-cache'
import { resetInboxStore } from '../../stores/inbox-store'

const order = (id: string, status: string, title = `${id} title`) =>
  `---\nschema_version: 1\nschema_kind: workorder\nid: ${id}\ntitle: "${title}"\nstatus: ${status}\n---\n\n# ${id}\n`
const STATE = '---\nschema_kind: tower-state\nsummary_version: 1\ntodo:\n  - "first"\n---\n# 塔台\n'

interface Gate { promise: Promise<void>; open: () => void }
const gate = (): Gate => {
  let open!: () => void
  const promise = new Promise<void>(resolve => { open = resolve })
  return { promise, open }
}

/**
 * A disk across workspaces. `withStats: 'supported'` = a host that knows the option; `'ignored'` = an
 * older bat-server (answers without stats). `hold(dir)` keeps the next listing of `dir` pending.
 */
function makeDisk(initial: Record<string, string>, withStats: 'supported' | 'ignored' = 'supported') {
  const files = new Map(Object.entries(initial))
  const mtimes = new Map<string, number>()
  let clock = 1_000
  for (const p of files.keys()) mtimes.set(p, clock)
  let changed: ((path: string) => void) | null = null
  const holds = new Map<string, Gate>()
  const fs = {
    readdir: vi.fn(async (dir: string, options?: { withStats?: boolean }) => {
      const held = holds.get(dir)
      if (held) {
        holds.delete(dir)
        await held.promise
      }
      return [...files.keys()]
        .filter(p => p.startsWith(`${dir}/`) && !p.slice(dir.length + 1).includes('/'))
        .sort()
        .map(p => {
          const entry = { name: p.slice(dir.length + 1), path: p, isDirectory: false }
          return withStats === 'supported' && options?.withStats === true
            ? { ...entry, mtimeMs: mtimes.get(p)!, size: files.get(p)!.length }
            : entry
        })
    }),
    readFile: vi.fn(async (p: string) => (files.has(p) ? { content: files.get(p) } : { error: 'Failed to read file' })),
    stat: vi.fn(async (p: string) => (files.has(p) ? { mtimeMs: mtimes.get(p)!, size: files.get(p)!.length } : null)),
    watch: vi.fn(async () => true),
    unwatch: vi.fn(async () => true),
    resetWatch: vi.fn(async () => true),
    onChanged: vi.fn((cb: (path: string) => void) => {
      changed = cb
      return () => { if (changed === cb) changed = null }
    }),
  }
  return {
    fs,
    write(p: string, text: string) {
      files.set(p, text)
      mtimes.set(p, ++clock)
    },
    hold(dir: string): Gate {
      const g = gate()
      holds.set(dir, g)
      return g
    },
    /** `fs:stat` calls for files that exist (a missing file is stat-ed by `readOptional` by rule) since the last call */
    takeStats(): string[] {
      const out = fs.stat.mock.calls.map(call => String(call[0])).filter(p => files.has(p))
      fs.stat.mockClear()
      return out
    },
    takeReads(): string[] {
      const out = fs.readFile.mock.calls.map(call => String(call[0])).filter(p => files.has(p))
      fs.readFile.mockClear()
      return out
    },
    async touch(dir: string) {
      await act(async () => { changed?.(dir) })
      await flush()
    },
  }
}

type Disk = ReturnType<typeof makeDisk>

function install(disk: Disk) {
  ;(window as unknown as { electronAPI: unknown }).electronAPI = {
    fs: disk.fs,
    ctConfig: { readSources: vi.fn(async () => ({ global: { status: 'missing' }, defaults: { status: 'missing' } })) },
    debug: { log: vi.fn() },
  }
}

async function flush() {
  for (let i = 0; i < 8; i++) {
    await act(async () => { await new Promise(resolve => setTimeout(resolve, 0)) })
  }
}

const orderRows = () =>
  [...document.querySelectorAll('.ct-order-list .ct-order-header')].map(el => el.textContent ?? '')
const toasts = () => [...document.querySelectorAll('.ct-toast-text')].map(el => el.textContent ?? '')

beforeAll(async () => {
  await i18n.changeLanguage('en')
})

afterEach(() => {
  cleanup()
  resetInboxStore()
  delete (window as unknown as { electronAPI?: unknown }).electronAPI
})

describe('CtReadCache with readdir stamps (T1186)', () => {
  it('stampsFromReaddirEntries keeps only files with a usable mtimeMs / size', () => {
    const stamps = stampsFromReaddirEntries([
      { path: '/a', isDirectory: false, mtimeMs: 5, size: 3 },
      { path: '/b', isDirectory: false },
      { path: '/c', isDirectory: false, mtimeMs: '5', size: 3 },
      { path: '/d', isDirectory: false, mtimeMs: 5, size: -1 },
      { path: '/e', isDirectory: true, mtimeMs: 5, size: 3 },
      { path: '/f', isDirectory: false, mtimeMs: Number.NaN, size: 3 },
    ])
    expect([...stamps.entries()]).toEqual([['/a', { mtimeMs: 5, size: 3 }]])
  })

  it('a usable stamp replaces fs:stat; reuse needs equal mtime AND size', async () => {
    const stat = vi.fn(async () => ({ mtimeMs: 1, size: 1 }))
    const cache = new CtReadCache(stat)
    const load = vi.fn(async () => 'v')
    await cache.read('k', '/a', load, () => true, { mtimeMs: 10, size: 4 })
    await cache.read('k', '/a', load, () => true, { mtimeMs: 10, size: 4 })
    expect(load).toHaveBeenCalledTimes(1)
    await cache.read('k', '/a', load, () => true, { mtimeMs: 10, size: 5 })
    await cache.read('k', '/a', load, () => true, { mtimeMs: 11, size: 5 })
    expect(load).toHaveBeenCalledTimes(3)
    expect(stat).not.toHaveBeenCalled()
  })

  it('a stamp of another shape, or none, → fs:stat as before', async () => {
    const stat = vi.fn(async () => ({ mtimeMs: 7, size: 2 }))
    const cache = new CtReadCache(stat)
    const load = vi.fn(async () => 'v')
    await cache.read('k', '/a', load, () => true, { mtime: 'x' })
    await cache.read('k', '/a', load, () => true, null)
    await cache.read('k', '/a', load, () => true)
    expect(stat).toHaveBeenCalledTimes(3)
    expect(load).toHaveBeenCalledTimes(1)
  })

  it('cachedReadMany uses the stamps it has and stats the paths it has none for', async () => {
    const stat = vi.fn(async () => ({ mtimeMs: 7, size: 2 }))
    const cache = new CtReadCache(stat)
    const load = vi.fn(async (p: string) => p)
    const stamps = stampsFromReaddirEntries([{ path: '/a', mtimeMs: 1, size: 1 }, { path: '/b' }])
    await cachedReadMany(cache, 'k', ['/a', '/b'], load, () => true, stamps)
    expect(stat.mock.calls.map(c => (c as unknown[])[0])).toEqual(['/b'])
    load.mockClear()
    await cachedReadMany(cache, 'k', ['/a', '/b'], load, () => true, stamps)
    expect(load).not.toHaveBeenCalled()
  })
})

describe('panel and Inbox list _ct-workorders/ with { withStats: true } (T1186)', () => {
  const WS = '/ws'
  const CT = `${WS}/_ct-workorders`
  const seed = () => ({
    [`${CT}/T0001-a.md`]: order('T0001', 'PENDING'),
    [`${CT}/T0002-b.md`]: order('T0002', 'IN_PROGRESS'),
    [`${CT}/T0003-c.md`]: order('T0003', 'DONE'),
    [`${CT}/_tower-state.md`]: STATE,
  })
  const orderPaths = [`${CT}/T0001-a.md`, `${CT}/T0002-b.md`, `${CT}/T0003-c.md`]

  it('panel: the listing is asked with { withStats: true }; listed orders need no fs:stat; unchanged ones are not read again', async () => {
    const disk = makeDisk(seed())
    install(disk)
    render(<ControlTowerPanel isVisible={true} workspaceFolderPath={WS} />)
    await flush()
    expect(orderRows()).toHaveLength(3)
    expect(disk.fs.readdir).toHaveBeenCalledWith(CT, { withStats: true })
    expect(disk.takeStats().filter(p => orderPaths.includes(p))).toEqual([])
    disk.takeReads()

    await disk.touch(CT)
    expect(disk.takeReads().filter(p => orderPaths.includes(p))).toEqual([])
    expect(disk.takeStats().filter(p => orderPaths.includes(p))).toEqual([])

    disk.write(`${CT}/T0002-b.md`, order('T0002', 'DONE'))
    await disk.touch(CT)
    expect(disk.takeReads().filter(p => orderPaths.includes(p))).toEqual([`${CT}/T0002-b.md`])
  })

  it('panel on an older bat-server (no stats in the listing): fs:stat per order, same rows', async () => {
    const fresh = makeDisk(seed(), 'supported')
    install(fresh)
    const first = render(<ControlTowerPanel isVisible={true} workspaceFolderPath={WS} />)
    await flush()
    const rowsWithStats = orderRows()
    first.unmount()

    const old = makeDisk(seed(), 'ignored')
    install(old)
    render(<ControlTowerPanel isVisible={true} workspaceFolderPath={WS} />)
    await flush()
    expect(orderRows()).toEqual(rowsWithStats)
    expect(old.takeStats().filter(p => orderPaths.includes(p)).sort()).toEqual(orderPaths)
    old.takeReads()

    await old.touch(CT)
    expect(old.takeStats().filter(p => orderPaths.includes(p)).sort()).toEqual(orderPaths)
    expect(old.takeReads().filter(p => orderPaths.includes(p))).toEqual([])
  })

  it('Inbox: same data with and without stats; with stats no listed file is stat-ed on a re-read', async () => {
    const fresh = makeDisk(seed(), 'supported')
    install(fresh)
    const cache = new CtReadCache()
    const a = await loadInboxFiles(WS, { cache })
    expect(fresh.fs.readdir).toHaveBeenCalledWith(CT, { withStats: true })
    fresh.takeStats()
    fresh.takeReads()
    const again = await loadInboxFiles(WS, { cache })
    expect(fresh.takeStats()).toEqual([])
    expect(fresh.takeReads()).toEqual([])
    expect(again).toEqual(a)

    const old = makeDisk(seed(), 'ignored')
    install(old)
    const oldCache = new CtReadCache()
    const b = await loadInboxFiles(WS, { cache: oldCache })
    old.takeStats()
    await loadInboxFiles(WS, { cache: oldCache })
    expect(old.takeStats().sort()).toEqual([...orderPaths, `${CT}/_tower-state.md`].sort())
    expect(b).toEqual(a)
  })
})

describe('workspace switch clears the panel in the same render (T1186)', () => {
  const A = '/wsA'
  const B = '/wsB'
  const seed = () => ({
    [`${A}/_ct-workorders/T0101-a.md`]: order('T0101', 'PENDING', 'alpha one'),
    [`${A}/_ct-workorders/T0102-a.md`]: order('T0102', 'IN_PROGRESS', 'alpha two'),
    [`${B}/_ct-workorders/T0201-b.md`]: order('T0201', 'PENDING', 'beta one'),
  })

  it('the previous workspace\'s orders never show while the new one loads', async () => {
    const disk = makeDisk(seed())
    install(disk)
    const view = render(<ControlTowerPanel isVisible={true} workspaceFolderPath={A} />)
    await flush()
    expect(orderRows().join(' ')).toContain('alpha one')

    const listingB = disk.hold(`${B}/_ct-workorders`)
    view.rerender(<ControlTowerPanel isVisible={true} workspaceFolderPath={B} />)
    // same render: nothing of A, the loading line instead
    expect(orderRows()).toEqual([])
    expect(document.body.textContent).not.toContain('alpha')
    expect(document.querySelector('.ct-loading')).not.toBeNull()
    await flush()
    expect(document.body.textContent).not.toContain('alpha')

    await act(async () => { listingB.open() })
    await flush()
    expect(orderRows().join(' ')).toContain('beta one')
    expect(document.body.textContent).not.toContain('alpha')
  })

  it('switching back reports no status change made while away (silent baseline)', async () => {
    const disk = makeDisk(seed())
    install(disk)
    const view = render(<ControlTowerPanel isVisible={true} workspaceFolderPath={A} />)
    await flush()
    view.rerender(<ControlTowerPanel isVisible={true} workspaceFolderPath={B} />)
    await flush()
    disk.write(`${A}/_ct-workorders/T0101-a.md`, order('T0101', 'DONE', 'alpha one'))
    view.rerender(<ControlTowerPanel isVisible={true} workspaceFolderPath={A} />)
    expect(document.body.textContent).not.toContain('beta')
    await flush()
    expect(orderRows().join(' ')).toContain('alpha one')
    expect(toasts().filter(text => text.includes('T0101'))).toEqual([])
  })
})

/**
 * T1187 (refs PR #43, U-281: B, D1101): the Control Tower panel and the Inbox share one read cache per
 * workspace folder, kept across switches for the last 8 folders (src/lib/ct-read-cache.ts).
 *
 * - LRU: the 9th folder pushes the least recently used one out (and clears it); using a folder moves it last;
 * - a cold folder read by the panel and the Inbox at the same time: each file read once (in-flight sharing);
 * - ↻ clears the folder's cache in place and drops its snapshot; the slot stays (the same cache object);
 * - snapshot: switching back to a folder shown before shows its last data in the same render, the re-read
 *   corrects it (no toast for changes made while away), another folder's data never shows; a folder never
 *   shown is cleared as in T1186; peeking does not move the LRU order; StrictMode double renders are harmless;
 * - returning to a visited folder reads (and stats) no unchanged work order; a hidden panel keeps the cache.
 * The four T1183 defects have their own file (ct-shared-read-cache-defects-t1187.test.tsx).
 */
import { StrictMode } from 'react'
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { act, cleanup, render } from '@testing-library/react'
import i18n from '../../i18n'
import { ControlTowerPanel } from '../ControlTowerPanel'
import { InboxDataSource } from '../inbox/InboxDataSource'
import {
  CT_SHARED_CACHE_MAX_WORKSPACES,
  clearSharedCtReadCache,
  getSharedCtReadCache,
  peekWorkspacePanelSnapshot,
  setWorkspacePanelSnapshot,
  sharedCtReadCacheFolders,
} from '../../lib/ct-read-cache'
import { toFolderIdentityKey, toPathKey } from '../../utils/filePathKey'
import { resetInboxStore } from '../../stores/inbox-store'

const order = (id: string, status: string, title = `${id} title`) =>
  `---\nschema_version: 1\nschema_kind: workorder\nid: ${id}\ntitle: "${title}"\nstatus: ${status}\n---\n\n# ${id}\n`

interface Gate { promise: Promise<void>; open: () => void }
const gate = (): Gate => {
  let open!: () => void
  const promise = new Promise<void>(resolve => { open = resolve })
  return { promise, open }
}

function makeDisk(initial: Record<string, string>) {
  const files = new Map(Object.entries(initial))
  const mtimes = new Map<string, number>()
  let clock = 1_000
  for (const p of files.keys()) mtimes.set(p, clock)
  const listeners = new Set<(path: string) => void>()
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
          return options?.withStats === true ? { ...entry, mtimeMs: mtimes.get(p)!, size: files.get(p)!.length } : entry
        })
    }),
    readFile: vi.fn(async (p: string) => (files.has(p) ? { content: files.get(p) } : { error: 'Failed to read file' })),
    stat: vi.fn(async (p: string) => (files.has(p) ? { mtimeMs: mtimes.get(p)!, size: files.get(p)!.length } : null)),
    watch: vi.fn(async () => true),
    unwatch: vi.fn(async () => true),
    resetWatch: vi.fn(async () => true),
    onChanged: vi.fn((cb: (path: string) => void) => {
      listeners.add(cb)
      return () => { listeners.delete(cb) }
    }),
  }
  const existing = (calls: unknown[][]) => calls.map(call => String(call[0])).filter(p => files.has(p))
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
    takeReads(): string[] {
      const out = existing(fs.readFile.mock.calls)
      fs.readFile.mockClear()
      return out
    },
    takeStats(): string[] {
      const out = existing(fs.stat.mock.calls)
      fs.stat.mockClear()
      return out
    },
    async touch(dir: string) {
      await act(async () => { for (const cb of [...listeners]) cb(dir) })
      await flush()
    },
  }
}

function install(disk: ReturnType<typeof makeDisk>) {
  ;(window as unknown as { electronAPI: unknown }).electronAPI = {
    fs: disk.fs,
    ctConfig: { readSources: vi.fn(async () => ({ global: { status: 'missing' }, defaults: { status: 'missing' } })) },
    ctDrift: { log: vi.fn(async () => {}) },
    debug: { log: vi.fn() },
  }
}

async function flush() {
  for (let i = 0; i < 10; i++) {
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
  clearSharedCtReadCache()
  resetInboxStore()
  delete (window as unknown as { electronAPI?: unknown }).electronAPI
})

describe('the shared pool (LRU, ↻, keys)', () => {
  const bind = () => { (window as unknown as { electronAPI: unknown }).electronAPI = { fs: { readFile: vi.fn() } } }

  it('keeps the last 8 folders: the 9th pushes the least recently used one out and clears its cache', async () => {
    bind()
    expect(CT_SHARED_CACHE_MAX_WORKSPACES).toBe(8)
    const folders = Array.from({ length: 8 }, (_, i) => `/w${i}`)
    const caches = folders.map(f => getSharedCtReadCache(f))
    await caches[0].read('k', '/f', async () => 'v', () => true, { mtimeMs: 1, size: 1 })
    expect(caches[0].size).toBe(1)
    getSharedCtReadCache('/w1') // /w1 used again: now the most recent
    getSharedCtReadCache('/w8') // 9th folder
    expect(sharedCtReadCacheFolders()).toEqual(['/w2', '/w3', '/w4', '/w5', '/w6', '/w7', '/w1', '/w8'])
    expect(caches[0].size).toBe(0) // evicted and cleared
    expect(getSharedCtReadCache('/w0')).not.toBe(caches[0]) // a new one, never the evicted one
    expect(sharedCtReadCacheFolders()).not.toContain('/w2')
  })

  it('↻ clears a folder in place: same cache object, nothing kept, snapshot dropped, LRU unchanged', async () => {
    bind()
    const cache = getSharedCtReadCache('/a')
    getSharedCtReadCache('/b')
    await cache.read('k', '/f', async () => 'v', () => true, { mtimeMs: 1, size: 1 })
    setWorkspacePanelSnapshot<{ n: number }>('/a', () => ({ n: 1 }))
    expect(peekWorkspacePanelSnapshot<{ n: number }>('/a')).toEqual({ n: 1 })
    clearSharedCtReadCache('/a')
    expect(sharedCtReadCacheFolders()).toEqual(['/b', '/a']) // the slot stays, in place
    expect(cache.size).toBe(0)
    expect(peekWorkspacePanelSnapshot('/a')).toBeNull()
    expect(getSharedCtReadCache('/a')).toBe(cache)
  })

  it('peeking a snapshot never moves the LRU order (it is called during render)', () => {
    bind()
    setWorkspacePanelSnapshot('/a', () => 1)
    setWorkspacePanelSnapshot('/b', () => 2)
    expect(peekWorkspacePanelSnapshot('/a')).toBe(1)
    expect(peekWorkspacePanelSnapshot('/none')).toBeNull()
    expect(sharedCtReadCacheFolders()).toEqual(['/a', '/b'])
  })

  it('a different electronAPI (another test) starts an empty pool', () => {
    bind()
    const first = getSharedCtReadCache('/a')
    setWorkspacePanelSnapshot('/a', () => 1)
    bind()
    expect(peekWorkspacePanelSnapshot('/a')).toBeNull()
    expect(getSharedCtReadCache('/a')).not.toBe(first)
  })

  it('toFolderIdentityKey lowercases only Windows paths; toPathKey is unchanged', () => {
    expect(toFolderIdentityKey('/home/U/Proj/')).toBe('/home/U/Proj')
    expect(toFolderIdentityKey('C:\\Work\\Proj\\')).toBe('c:/work/proj')
    expect(toFolderIdentityKey('d:/X')).toBe('d:/x')
    expect(toFolderIdentityKey('\\\\Srv\\Share')).toBe('//srv/share')
    expect(toPathKey('/home/U/Proj/')).toBe('/home/u/proj')
  })
})

describe('panel and Inbox share one cache per folder', () => {
  const WS = '/shared'
  const CT = `${WS}/_ct-workorders`
  const seed = () => ({
    [`${CT}/T0001-a.md`]: order('T0001', 'DONE'),
    [`${CT}/T0002-b.md`]: order('T0002', 'PENDING'),
    [`${CT}/T0003-c.md`]: order('T0003', 'IN_PROGRESS'),
    [`${CT}/_bug-tracker.md`]: '# Bugs\n',
    [`${CT}/_backlog.md`]: '# Backlog\n',
  })

  it('a cold folder read by both at the same time: each file is read once', async () => {
    const disk = makeDisk(seed())
    install(disk)
    render(
      <>
        <InboxDataSource folder={WS} />
        <ControlTowerPanel isVisible={true} workspaceFolderPath={WS} />
      </>,
    )
    await flush()
    expect(orderRows()).toHaveLength(3)
    const reads = disk.takeReads()
    const counts = new Map<string, number>()
    for (const p of reads) counts.set(p, (counts.get(p) ?? 0) + 1)
    for (const p of [`${CT}/T0001-a.md`, `${CT}/T0002-b.md`, `${CT}/T0003-c.md`, `${CT}/_bug-tracker.md`, `${CT}/_backlog.md`]) {
      expect(counts.get(p)).toBe(1)
    }
  })

  it('the Inbox data source keeps the folder\'s cache after unmount (switching away and back reads nothing unchanged)', async () => {
    const disk = makeDisk(seed())
    install(disk)
    const first = render(<InboxDataSource folder={WS} />)
    await flush()
    first.unmount()
    disk.takeReads()
    render(<InboxDataSource folder={WS} />)
    await flush()
    expect(disk.takeReads()).toEqual([])
  })
})

describe('switching workspaces: kept cache and snapshot', () => {
  const A = '/wsA'
  const B = '/wsB'
  const C = '/wsC'
  const seed = () => ({
    [`${A}/_ct-workorders/T0101-a.md`]: order('T0101', 'PENDING', 'alpha one'),
    [`${A}/_ct-workorders/T0102-a.md`]: order('T0102', 'IN_PROGRESS', 'alpha two'),
    [`${B}/_ct-workorders/T0201-b.md`]: order('T0201', 'PENDING', 'beta one'),
    [`${C}/_ct-workorders/T0301-c.md`]: order('T0301', 'PENDING', 'gamma one'),
  })
  const aOrders = [`${A}/_ct-workorders/T0101-a.md`, `${A}/_ct-workorders/T0102-a.md`]

  it('back to a visited folder: its snapshot shows in the same render, no unchanged order is read or stat-ed', async () => {
    const disk = makeDisk(seed())
    install(disk)
    const view = render(<ControlTowerPanel isVisible={true} workspaceFolderPath={A} />)
    await flush()
    view.rerender(<ControlTowerPanel isVisible={true} workspaceFolderPath={B} />)
    await flush()
    expect(orderRows().join(' ')).toContain('beta one')
    disk.takeReads()
    disk.takeStats()

    const listingA = disk.hold(`${A}/_ct-workorders`)
    view.rerender(<ControlTowerPanel isVisible={true} workspaceFolderPath={A} />)
    expect(orderRows().join(' ')).toContain('alpha one') // the snapshot, before any read
    expect(document.body.textContent).not.toContain('beta')
    await act(async () => { listingA.open() })
    await flush()
    expect(orderRows().join(' ')).toContain('alpha two')
    expect(disk.takeReads().filter(p => aOrders.includes(p))).toEqual([])
    expect(disk.takeStats().filter(p => aOrders.includes(p))).toEqual([])
  })

  it('the re-read corrects the snapshot, with no toast for a change made while away', async () => {
    const disk = makeDisk(seed())
    install(disk)
    const view = render(<ControlTowerPanel isVisible={true} workspaceFolderPath={A} />)
    await flush()
    view.rerender(<ControlTowerPanel isVisible={true} workspaceFolderPath={B} />)
    await flush()
    disk.write(`${A}/_ct-workorders/T0101-a.md`, order('T0101', 'DONE', 'alpha renamed'))
    view.rerender(<ControlTowerPanel isVisible={true} workspaceFolderPath={A} />)
    expect(orderRows().join(' ')).toContain('alpha one') // snapshot first
    await flush()
    expect(orderRows().join(' ')).toContain('alpha renamed')
    expect(orderRows().join(' ')).not.toContain('alpha one')
    expect(disk.takeReads().filter(p => aOrders.includes(p))).toContain(`${A}/_ct-workorders/T0101-a.md`)
    expect(toasts().filter(text => text.includes('T0101'))).toEqual([])
  })

  it('a folder never shown is cleared as in T1186 (nothing of the previous folder, the loading line)', async () => {
    const disk = makeDisk(seed())
    install(disk)
    const view = render(<ControlTowerPanel isVisible={true} workspaceFolderPath={A} />)
    await flush()
    const listingC = disk.hold(`${C}/_ct-workorders`)
    view.rerender(<ControlTowerPanel isVisible={true} workspaceFolderPath={C} />)
    expect(orderRows()).toEqual([])
    expect(document.querySelector('.ct-loading')).not.toBeNull()
    await act(async () => { listingC.open() })
    await flush()
    expect(orderRows().join(' ')).toContain('gamma one')
    expect(document.body.textContent).not.toContain('alpha')
  })

  it('A → B → A → B under StrictMode: each switch shows only that folder, the panel ends on the right data', async () => {
    const disk = makeDisk(seed())
    install(disk)
    const panel = (folder: string) => <StrictMode><ControlTowerPanel isVisible={true} workspaceFolderPath={folder} /></StrictMode>
    const view = render(panel(A))
    await flush()
    for (const [folder, mine, other] of [[B, 'beta', 'alpha'], [A, 'alpha', 'beta'], [B, 'beta', 'alpha']] as const) {
      view.rerender(panel(folder))
      expect(document.body.textContent).not.toContain(other)
      await flush()
      expect(orderRows().join(' ')).toContain(mine)
      expect(document.body.textContent).not.toContain(other)
    }
    expect(sharedCtReadCacheFolders()).toEqual([A, B])
  })

  it('a hidden panel keeps the cache: shown again, unchanged orders are not read', async () => {
    const disk = makeDisk(seed())
    install(disk)
    const view = render(<ControlTowerPanel isVisible={true} workspaceFolderPath={A} />)
    await flush()
    view.rerender(<ControlTowerPanel isVisible={false} workspaceFolderPath={A} />)
    await flush()
    disk.takeReads()
    view.rerender(<ControlTowerPanel isVisible={true} workspaceFolderPath={A} />)
    await flush()
    expect(orderRows().join(' ')).toContain('alpha one')
    expect(disk.takeReads().filter(p => aOrders.includes(p))).toEqual([])
  })
})

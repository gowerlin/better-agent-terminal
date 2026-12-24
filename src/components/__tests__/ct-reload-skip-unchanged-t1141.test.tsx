/**
 * PLAN-077 W5 / T1141: re-reads of the Control Tower panel and of the Inbox skip CT files whose
 * `fs:stat` mtime and size did not change (src/lib/ct-read-cache.ts, one implementation for both).
 *
 * - the cache itself: reuse only on equal mtime AND size; stat failing / null / another shape, a last
 *   read that failed, `clear()` (also during a read) → read again; files that left the directory are forgotten;
 * - the panel: an unchanged order is not read again on `fs:changed`, a changed one is, ↻ reads every file,
 *   and the shown list is the same as with no cache (stat answering null = every file read);
 * - the Inbox: `loadInboxFiles` with the data source's cache gives the same data as a full read.
 */
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { act, cleanup, fireEvent, render } from '@testing-library/react'
import i18n from '../../i18n'
import { ControlTowerPanel } from '../ControlTowerPanel'
import { loadInboxFiles, InboxDataSource } from '../inbox/InboxDataSource'
import { CtReadCache, cachedReadMany, fileStampOf } from '../../lib/ct-read-cache'
import { getInboxFiles, resetInboxStore } from '../../stores/inbox-store'

const WS = '/ws'
const CT = `${WS}/_ct-workorders`

const order = (id: string, status: string, title = `${id} title`) =>
  `---\nschema_version: 1\nschema_kind: workorder\nid: ${id}\ntitle: "${title}"\nstatus: ${status}\n---\n\n# ${id}\n`
const STATE = '---\nschema_kind: tower-state\nsummary_version: 1\ntodo:\n  - "first"\n---\n# 塔台\n'

/** A disk whose `fs:stat` behaves like a real one: mtime moves on each write, size = text length. */
function makeDisk(initial: Record<string, string>) {
  const files = new Map(Object.entries(initial))
  const mtimes = new Map<string, number>()
  let clock = 1_000
  for (const p of files.keys()) mtimes.set(p, clock)
  let changed: ((path: string) => void) | null = null
  let statMode: 'real' | 'null' | 'odd' | 'throw' = 'real'
  const fs = {
    readdir: vi.fn(async (dir: string) => {
      if (dir !== CT) return []
      return [...files.keys()]
        .filter(p => p.startsWith(`${CT}/`) && !p.slice(CT.length + 1).includes('/'))
        .sort()
        .map(p => ({ name: p.slice(CT.length + 1), path: p, isDirectory: false }))
    }),
    readFile: vi.fn(async (p: string) => (files.has(p) ? { content: files.get(p) } : { error: 'Failed to read file' })),
    stat: vi.fn(async (p: string) => {
      if (statMode === 'throw') throw new Error('no handler')
      if (statMode === 'odd') return files.has(p) ? { mtime: '2026-12-18', bytes: 1 } : null
      if (statMode === 'null' || !files.has(p)) return null
      return { mtimeMs: mtimes.get(p)!, size: files.get(p)!.length }
    }),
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
    remove(p: string) {
      files.delete(p)
      mtimes.delete(p)
    },
    setStatMode(mode: typeof statMode) { statMode = mode },
    /**
     * Paths of files on disk `fs:readFile` was asked for since the last call. A missing file (sprint-status
     * candidates, epics, …) is asked for on every round by rule, so it is left out here (`takeAllReads`).
     */
    takeReads(): string[] {
      const out = fs.readFile.mock.calls.map(call => String(call[0])).filter(p => files.has(p))
      fs.readFile.mockClear()
      return out
    },
    takeAllReads(): string[] {
      const out = fs.readFile.mock.calls.map(call => String(call[0]))
      fs.readFile.mockClear()
      return out
    },
    async touch() {
      await act(async () => { changed?.(CT) })
      await flush()
    },
  }
}

type Disk = ReturnType<typeof makeDisk>

function install(disk: Disk) {
  const log = vi.fn()
  ;(window as unknown as { electronAPI: unknown }).electronAPI = {
    fs: disk.fs,
    ctConfig: { readSources: vi.fn(async () => ({ global: { status: 'missing' }, defaults: { status: 'missing' } })) },
    debug: { log },
  }
  return log
}

async function flush() {
  for (let i = 0; i < 8; i++) {
    await act(async () => { await new Promise(resolve => setTimeout(resolve, 0)) })
  }
}

const orderRows = () =>
  [...document.querySelectorAll('.ct-order-list .ct-order-header')].map(el => el.textContent ?? '')

beforeAll(async () => {
  await i18n.changeLanguage('en')
})

afterEach(() => {
  cleanup()
  resetInboxStore()
  delete (window as unknown as { electronAPI?: unknown }).electronAPI
})

describe('CtReadCache', () => {
  function counter(values: string[]) {
    let i = 0
    return vi.fn(async () => values[Math.min(i++, values.length - 1)])
  }

  it('reuses the last result only while mtime and size are both unchanged', async () => {
    let stamp: unknown = { mtimeMs: 5, size: 10 }
    const cache = new CtReadCache(async () => stamp)
    const load = counter(['a', 'b', 'c', 'd'])
    const keep = () => true
    expect(await cache.read('k', '/f', load, keep)).toBe('a')
    expect(await cache.read('k', '/f', load, keep)).toBe('a')
    expect(load).toHaveBeenCalledTimes(1)
    stamp = { mtimeMs: 6, size: 10 } // mtime moved
    expect(await cache.read('k', '/f', load, keep)).toBe('b')
    stamp = { mtimeMs: 6, size: 11 } // size changed, same mtime
    expect(await cache.read('k', '/f', load, keep)).toBe('c')
    expect(await cache.read('k', '/f', load, keep)).toBe('c')
    expect(load).toHaveBeenCalledTimes(3)
    expect(cache.takeStats('k')).toEqual({ reused: 2, read: 3 })
    expect(cache.takeStats('k')).toEqual({ reused: 0, read: 0 })
  })

  it('reads every time when stat fails, answers null or another shape (older bat-server), and keeps nothing', async () => {
    for (const stat of [
      async () => { throw new Error('no handler') },
      async () => null,
      async () => true,
      async () => ({ mtime: 1, size: 1 }),
      async () => ({ mtimeMs: Number.NaN, size: 1 }),
      async () => ({ mtimeMs: 1, size: '1' }),
    ]) {
      const cache = new CtReadCache(stat)
      const load = counter(['x', 'y'])
      await cache.read('k', '/f', load, () => true)
      await cache.read('k', '/f', load, () => true)
      expect(load).toHaveBeenCalledTimes(2)
      expect(cache.size).toBe(0)
    }
    expect(fileStampOf({ mtimeMs: 1.5, size: 0 })).toEqual({ mtimeMs: 1.5, size: 0 })
    expect(fileStampOf({ mtimeMs: 1, size: -1 })).toBeNull()
  })

  it('reads again after a result the caller does not keep (an error / missing file)', async () => {
    const cache = new CtReadCache(async () => ({ mtimeMs: 1, size: 1 }))
    const load = counter(['error', 'error', 'ok', 'ok'])
    const keep = (v: string) => v === 'ok'
    await cache.read('k', '/f', load, keep)
    await cache.read('k', '/f', load, keep)
    expect(await cache.read('k', '/f', load, keep)).toBe('ok')
    expect(await cache.read('k', '/f', load, keep)).toBe('ok')
    expect(load).toHaveBeenCalledTimes(3)
  })

  it('clear() drops everything, and a read that started before it does not put its result back', async () => {
    const cache = new CtReadCache(async () => ({ mtimeMs: 1, size: 1 }))
    let release: (v: string) => void = () => {}
    const slow = vi.fn(() => new Promise<string>(resolve => { release = resolve }))
    const pending = cache.read('k', '/f', slow, () => true)
    await Promise.resolve()
    await Promise.resolve()
    cache.clear()
    release('old')
    expect(await pending).toBe('old')
    expect(cache.size).toBe(0)
    const load = counter(['new'])
    expect(await cache.read('k', '/f', load, () => true)).toBe('new')
    expect(load).toHaveBeenCalledTimes(1)
  })

  it('keeps kinds apart, forgets files that left the directory, and keeps the order of results', async () => {
    const cache = new CtReadCache(async () => ({ mtimeMs: 1, size: 1 }))
    const paths = Array.from({ length: 20 }, (_, i) => `/d/${i}`)
    const load = vi.fn(async (p: string) => {
      await new Promise(resolve => setTimeout(resolve, Number(p.slice(3)) % 3))
      return `v${p}`
    })
    expect(await cachedReadMany(cache, 'a', paths, load, () => true)).toEqual(paths.map(p => `v${p}`))
    await cache.read('b', '/d/0', async () => 'other', () => true)
    expect(cache.size).toBe(21)
    await cachedReadMany(cache, 'a', paths.slice(0, 5), load, () => true)
    expect(cache.size).toBe(6) // 5 of kind a + 1 of kind b
    expect(await cache.read('b', '/d/0', async () => 'again', () => true)).toBe('other')
  })

  it('without a cache every file is read', async () => {
    const load = vi.fn(async (p: string) => p)
    await cachedReadMany(null, 'a', ['/1', '/2'], load, () => true)
    await cachedReadMany(null, 'a', ['/1', '/2'], load, () => true)
    expect(load).toHaveBeenCalledTimes(4)
  })
})

describe('Control Tower panel re-read', () => {
  const initial = () => ({
    [`${CT}/T0001-a.md`]: order('T0001', 'DONE'),
    [`${CT}/T0002-b.md`]: order('T0002', 'PENDING'),
    [`${CT}/T0003-c.md`]: order('T0003', 'IN_PROGRESS'),
    [`${CT}/_tower-state.md`]: STATE,
    [`${CT}/_bug-tracker.md`]: '# Bugs\n',
    [`${CT}/_decision-log.md`]: '# 決策\n',
  })

  it('skips unchanged files on fs:changed, reads the changed one, ↻ reads every file again', async () => {
    const disk = makeDisk(initial())
    const log = install(disk)
    render(<ControlTowerPanel isVisible={true} workspaceFolderPath={WS} />)
    await flush()
    const first = disk.takeReads()
    expect(first).toEqual(expect.arrayContaining([`${CT}/T0001-a.md`, `${CT}/T0002-b.md`, `${CT}/T0003-c.md`, `${CT}/_decision-log.md`]))

    await disk.touch() // nothing changed
    const round = disk.takeAllReads()
    expect(round.filter(p => p.startsWith(`${CT}/T`) || p.endsWith('_decision-log.md') || p.endsWith('_tower-state.md') || p.endsWith('_bug-tracker.md'))).toEqual([])
    expect(round).toContain(`${CT}/_backlog.md`) // missing: asked for again on every round
    // T1180: a round that re-read nothing writes no `[ct-read-cache]` line; a round that read some does
    const cacheLines = () => log.mock.calls.map(c => String(c[0])).filter(l => l.startsWith('[ct-read-cache] panel orders:'))
    expect(cacheLines()).not.toContain('[ct-read-cache] panel orders: 3 unchanged, 0 read')
    expect(cacheLines().every(l => !l.endsWith(' 0 read'))).toBe(true)

    disk.write(`${CT}/T0002-b.md`, order('T0002', 'BLOCKED', 'T0002 renamed'))
    await disk.touch()
    expect(disk.takeReads()).toEqual([`${CT}/T0002-b.md`])
    expect(cacheLines()).toContain('[ct-read-cache] panel orders: 2 unchanged, 1 read')
    expect(orderRows().some(r => r.includes('T0002 renamed'))).toBe(true)

    fireEvent.click(document.querySelector('.ct-refresh-btn')!)
    await flush()
    expect(new Set(disk.takeReads())).toEqual(new Set(first))
  })

  it('a removed file leaves the list, an error is read again each round', async () => {
    const disk = makeDisk(initial())
    install(disk)
    render(<ControlTowerPanel isVisible={true} workspaceFolderPath={WS} />)
    await flush()
    disk.takeReads()
    disk.fs.readFile.mockImplementation(async (p: string) => (p.endsWith('T0003-c.md') ? { error: 'Permission denied' } : { content: order('X', 'DONE') }))
    disk.write(`${CT}/T0003-c.md`, order('T0003', 'FAILED'))
    await disk.touch()
    expect(disk.takeReads()).toEqual([`${CT}/T0003-c.md`])
    await disk.touch() // still unreadable: read again, nothing else
    expect(disk.takeReads()).toEqual([`${CT}/T0003-c.md`])

    disk.remove(`${CT}/T0003-c.md`)
    await disk.touch()
    expect(orderRows().some(r => r.includes('T0003'))).toBe(false)
  })

  it('shows the same list as a panel that reads every file (stat null)', async () => {
    const scenario = async (statMode: 'real' | 'null' | 'odd' | 'throw') => {
      const disk = makeDisk(initial())
      disk.setStatMode(statMode)
      install(disk)
      render(<ControlTowerPanel isVisible={true} workspaceFolderPath={WS} />)
      await flush()
      disk.write(`${CT}/T0001-a.md`, order('T0001', 'FAILED', 'one changed'))
      disk.write(`${CT}/T0004-d.md`, order('T0004', 'PENDING'))
      await disk.touch()
      await disk.touch()
      const rows = orderRows()
      const reads = disk.takeReads().length
      cleanup()
      return { rows, reads }
    }
    const cached = await scenario('real')
    const full = await scenario('null')
    expect(cached.rows).toEqual(full.rows)
    expect(cached.rows.some(r => r.includes('one changed'))).toBe(true)
    expect(cached.reads).toBeLessThan(full.reads)
    // an older bat-server's stat answer, or no stat handler: read every time, same list
    expect((await scenario('odd'))).toEqual(full)
    expect((await scenario('throw'))).toEqual(full)
  })
})

describe('Inbox re-read', () => {
  const files = () => ({
    [`${CT}/T0001-a.md`]: order('T0001', 'DONE'),
    [`${CT}/T0002-b.md`]: order('T0002', 'PENDING'),
    [`${CT}/_tower-state.md`]: STATE,
    [`${CT}/_backlog.md`]: '# Backlog\n',
  })

  it('loadInboxFiles with a cache gives the same data as a full read and reads only changed files', async () => {
    const disk = makeDisk(files())
    const log = install(disk)
    // T1180: `[ct-read-cache] inbox orders` is written only when some order was read
    const cacheLines = () => log.mock.calls.map(c => String(c[0])).filter(l => l.startsWith('[ct-read-cache] inbox orders:'))
    const cache = new CtReadCache()
    const first = await loadInboxFiles(WS, { cache })
    expect(cacheLines()).toEqual(['[ct-read-cache] inbox orders: 0 unchanged, 2 read'])
    expect(first).toEqual(await loadInboxFiles(WS))
    disk.takeReads()

    const again = await loadInboxFiles(WS, { cache })
    expect(disk.takeReads()).toEqual([])
    expect(again).toEqual(first)
    expect(cacheLines()).toEqual(['[ct-read-cache] inbox orders: 0 unchanged, 2 read']) // 2 unchanged, 0 read: no line

    disk.write(`${CT}/T0002-b.md`, order('T0002', 'IN_PROGRESS'))
    disk.write(`${CT}/_tower-state.md`, STATE.replace('first', 'second'))
    const changed = await loadInboxFiles(WS, { cache })
    expect(new Set(disk.takeReads())).toEqual(new Set([`${CT}/T0002-b.md`, `${CT}/_tower-state.md`]))
    expect(changed).toEqual(await loadInboxFiles(WS))
    expect(changed.orderStatuses).toContain('IN_PROGRESS')
    expect(cacheLines().at(-1)).toBe('[ct-read-cache] inbox orders: 1 unchanged, 1 read')
  })

  it('the data source keeps its cache across fs:changed and follows a change', async () => {
    const disk = makeDisk(files())
    install(disk)
    const { unmount } = render(<InboxDataSource folder={WS} />)
    await flush()
    disk.takeReads()
    await disk.touch()
    expect(disk.takeReads()).toEqual([])
    disk.write(`${CT}/T0001-a.md`, order('T0001', 'BLOCKED'))
    await disk.touch()
    expect(disk.takeReads()).toEqual([`${CT}/T0001-a.md`])
    expect(getInboxFiles(WS).orderStatuses).toContain('BLOCKED')
    unmount()
  })
})

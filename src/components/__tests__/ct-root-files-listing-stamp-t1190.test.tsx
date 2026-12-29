/**
 * T1190 (T1187 選做): one `reloadAll` round of the Control Tower panel lists `_ct-workorders/` once
 * (`fs:readdir(dir, { withStats: true })`) and the root files read by a fixed path (`_bug-tracker.md`,
 * `_backlog.md`, `_decision-log.md`, `_tower-state.md`, `_tower-config.yaml`) take their stamps from that
 * listing instead of one `fs:stat` each.
 *
 * - listing with stamps → 0 `fs:stat` for those files per round; an unchanged file is not read again, a
 *   changed one (stamp changed) is;
 * - an older bat-server (no stamps in the listing) or a file missing from the listing → `fs:stat` as before;
 * - `createCtDirListing` / `ctDirListingFor`: a failed listing, another shape, a directory entry, an entry
 *   without a stamp → `undefined` (fs:stat); a loader called on its own (no listing, or an event) gets `null`.
 */
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { act, cleanup, render } from '@testing-library/react'
import i18n from '../../i18n'
import { ControlTowerPanel } from '../ControlTowerPanel'
import { clearSharedCtReadCache, createCtDirListing, ctDirListingFor } from '../../lib/ct-read-cache'
import { resetInboxStore } from '../../stores/inbox-store'

const WS = '/ws'
const CT = `${WS}/_ct-workorders`
const ROOT_NAMES = ['_bug-tracker.md', '_backlog.md', '_decision-log.md', '_tower-state.md', '_tower-config.yaml']
const ROOT_PATHS = ROOT_NAMES.map(name => `${CT}/${name}`)

const order = (id: string, status: string) =>
  `---\nschema_version: 1\nschema_kind: workorder\nid: ${id}\ntitle: "${id} title"\nstatus: ${status}\n---\n\n# ${id}\n`
const STATE = '---\nschema_kind: tower-state\nsummary_version: 1\ntodo:\n  - "first"\n---\n# 塔台\n'

const seed = () => ({
  [`${CT}/T0001-a.md`]: order('T0001', 'PENDING'),
  [`${CT}/T0002-b.md`]: order('T0002', 'IN_PROGRESS'),
  [`${CT}/_bug-tracker.md`]: '# BUG 追蹤\n',
  [`${CT}/_backlog.md`]: '# Backlog\n',
  [`${CT}/_decision-log.md`]: '# 決策日誌\n',
  [`${CT}/_tower-state.md`]: STATE,
  [`${CT}/_tower-config.yaml`]: 'auto-session: on\n',
})

/**
 * `withStats: 'supported'` = a host that knows the option; `'ignored'` = an older bat-server.
 * `unlisted`: files that exist but are left out of the listing (e.g. created between the listing and the read).
 */
function makeDisk(initial: Record<string, string>, withStats: 'supported' | 'ignored' = 'supported', unlisted: ReadonlySet<string> = new Set()) {
  const files = new Map(Object.entries(initial))
  const mtimes = new Map<string, number>()
  let clock = 1_000
  for (const p of files.keys()) mtimes.set(p, clock)
  let changed: ((path: string) => void) | null = null
  const fs = {
    readdir: vi.fn(async (dir: string, options?: { withStats?: boolean }) =>
      [...files.keys()]
        .filter(p => p.startsWith(`${dir}/`) && !p.slice(dir.length + 1).includes('/') && !unlisted.has(p))
        .sort()
        .map(p => {
          const entry = { name: p.slice(dir.length + 1), path: p, isDirectory: false }
          return withStats === 'supported' && options?.withStats === true
            ? { ...entry, mtimeMs: mtimes.get(p)!, size: files.get(p)!.length }
            : entry
        })),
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
    /** root-file `fs:stat` calls since the last call (sorted) */
    takeRootStats(): string[] {
      const out = fs.stat.mock.calls.map(call => String(call[0])).filter(p => ROOT_PATHS.includes(p)).sort()
      fs.stat.mockClear()
      return out
    },
    /** root-file `fs:readFile` calls since the last call (sorted) */
    takeRootReads(): string[] {
      const out = fs.readFile.mock.calls.map(call => String(call[0])).filter(p => ROOT_PATHS.includes(p)).sort()
      fs.readFile.mockClear()
      return out
    },
    /** listings of `_ct-workorders/` since the last call */
    takeCtListings(): unknown[][] {
      const out = fs.readdir.mock.calls.filter(call => call[0] === CT)
      fs.readdir.mockClear()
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

const orderRows = () => [...document.querySelectorAll('.ct-order-list .ct-order-header')].map(el => el.textContent ?? '')

beforeAll(async () => {
  await i18n.changeLanguage('en')
})

afterEach(() => {
  cleanup()
  resetInboxStore()
  clearSharedCtReadCache()
  delete (window as unknown as { electronAPI?: unknown }).electronAPI
})

describe('panel reloadAll: root files use the round\'s listing stamps (T1190)', () => {
  it('listing with stamps: one listing per round, 0 fs:stat for the root files, unchanged files not read again', async () => {
    const disk = makeDisk(seed())
    install(disk)
    render(<ControlTowerPanel isVisible={true} workspaceFolderPath={WS} />)
    await flush()
    expect(orderRows()).toHaveLength(2)
    expect(disk.takeCtListings()).toEqual([[CT, { withStats: true }]])
    expect(disk.takeRootStats()).toEqual([])
    expect(disk.takeRootReads()).toEqual([...ROOT_PATHS].sort())

    await disk.touch(CT)
    expect(disk.takeCtListings()).toEqual([[CT, { withStats: true }]])
    expect(disk.takeRootStats()).toEqual([])
    expect(disk.takeRootReads()).toEqual([])
  })

  it('a changed root file (its listed stamp changed) is read again; the others are not', async () => {
    const disk = makeDisk(seed())
    install(disk)
    render(<ControlTowerPanel isVisible={true} workspaceFolderPath={WS} />)
    await flush()
    disk.takeRootStats()
    disk.takeRootReads()

    disk.write(`${CT}/_decision-log.md`, '# 決策日誌\n\n| D001 | x |\n')
    disk.write(`${CT}/_tower-state.md`, STATE.replace('first', 'second'))
    await disk.touch(CT)
    expect(disk.takeRootReads()).toEqual([`${CT}/_decision-log.md`, `${CT}/_tower-state.md`])
    expect(disk.takeRootStats()).toEqual([])
  })

  it('an older bat-server (no stamps in the listing): each root file is stat-ed as before, same rows', async () => {
    const fresh = makeDisk(seed(), 'supported')
    install(fresh)
    const first = render(<ControlTowerPanel isVisible={true} workspaceFolderPath={WS} />)
    await flush()
    const rows = orderRows()
    first.unmount()
    clearSharedCtReadCache()

    const old = makeDisk(seed(), 'ignored')
    install(old)
    render(<ControlTowerPanel isVisible={true} workspaceFolderPath={WS} />)
    await flush()
    expect(orderRows()).toEqual(rows)
    expect(old.takeRootStats()).toEqual([...ROOT_PATHS].sort())
    old.takeRootReads()

    await old.touch(CT)
    expect(old.takeRootStats()).toEqual([...ROOT_PATHS].sort())
    expect(old.takeRootReads()).toEqual([])
  })

  it('a root file missing from the listing is stat-ed (and the listed ones are not)', async () => {
    const disk = makeDisk(seed(), 'supported', new Set([`${CT}/_backlog.md`]))
    install(disk)
    render(<ControlTowerPanel isVisible={true} workspaceFolderPath={WS} />)
    await flush()
    expect(disk.takeRootStats()).toEqual([`${CT}/_backlog.md`])
    disk.takeRootReads()

    await disk.touch(CT)
    expect(disk.takeRootStats()).toEqual([`${CT}/_backlog.md`])
    expect(disk.takeRootReads()).toEqual([])
  })
})

describe('createCtDirListing / ctDirListingFor (T1190)', () => {
  it('stampOf gives the listed stamp of a file, by name', async () => {
    const listing = createCtDirListing(CT, Promise.resolve([
      { name: '_backlog.md', path: `${CT}/_backlog.md`, isDirectory: false, mtimeMs: 5, size: 3 },
      { name: '_tower-state.md', path: `${CT}/_tower-state.md`, isDirectory: false },
      { name: '_bug-tracker.md', path: `${CT}/_bug-tracker.md`, isDirectory: false, mtimeMs: '5', size: 3 },
      { name: '_decision-log.md', path: `${CT}/_decision-log.md`, isDirectory: true, mtimeMs: 5, size: 3 },
      null,
    ]))
    expect(await listing.stampOf('_backlog.md')).toEqual({ mtimeMs: 5, size: 3 })
    expect(await listing.stampOf('_tower-state.md')).toBeUndefined()
    expect(await listing.stampOf('_bug-tracker.md')).toBeUndefined()
    expect(await listing.stampOf('_decision-log.md')).toBeUndefined()
    expect(await listing.stampOf('_tower-config.yaml')).toBeUndefined()
  })

  it('a failed listing or an answer of another shape → undefined (fs:stat); the rejection stays visible on entries', async () => {
    const failed = createCtDirListing(CT, Promise.reject(new Error('ENOENT')))
    expect(await failed.stampOf('_backlog.md')).toBeUndefined()
    await expect(failed.entries).rejects.toThrow('ENOENT')
    const odd = createCtDirListing(CT, Promise.resolve({ entries: [] }))
    expect(await odd.stampOf('_backlog.md')).toBeUndefined()
  })

  it('a loader called on its own (no argument, an event, another directory\'s listing) gets null', () => {
    const listing = createCtDirListing(CT, Promise.resolve([]))
    expect(ctDirListingFor(listing, CT)).toBe(listing)
    expect(ctDirListingFor(undefined, CT)).toBeNull()
    expect(ctDirListingFor({ type: 'click', target: null }, CT)).toBeNull()
    expect(ctDirListingFor(listing, '/other/_ct-workorders')).toBeNull()
    expect(ctDirListingFor(listing, null)).toBeNull()
    expect(ctDirListingFor({ dir: CT, stampOf: () => undefined, entries: [] }, CT)).toBeNull()
  })
})

/**
 * T1187 (refs PR #43, U-281: B, D1101): the four defects T1183 found in PR #43's shared read cache, one
 * reproduction each. Every test failed on PR #43's head (`0b862cf5`) and passes with T1187's fix:
 *
 * ① the panel and the Inbox read the same kind / path with different error shapes → a shared in-flight read
 *   handed the panel the Inbox's error (no `CtReadError`): the panel lost the "too large" message;
 * ② the drift telemetry (`ctDrift.log`) lived in the panel's own load → when the Inbox parsed first, the
 *   panel reused the result and the telemetry was never sent;
 * ③ ↻ deleted the folder's slot → the Inbox's data source kept a cache that had left the pool, and re-read
 *   every file on the next change;
 * ④ the pool key was lowercased → two folders on a case-sensitive host shared one slot (and its snapshot).
 *
 * Only behaviour and the functions PR #43 also exports are used, so the file runs on both trees.
 */
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { act, cleanup, fireEvent, render } from '@testing-library/react'
import i18n from '../../i18n'
import { ControlTowerPanel } from '../ControlTowerPanel'
import { InboxDataSource } from '../inbox/InboxDataSource'
import { clearSharedCtReadCache, getSharedCtReadCache } from '../../lib/ct-read-cache'
import { resetInboxStore } from '../../stores/inbox-store'

const order = (id: string, status: string, title = `${id} title`) =>
  `---\nschema_version: 1\nschema_kind: workorder\nid: ${id}\ntitle: "${title}"\nstatus: ${status}\n---\n\n# ${id}\n`

const sleep = (ms: number) => new Promise(resolve => setTimeout(resolve, ms))

/**
 * A disk over several folders; `fs:readdir(dir, { withStats: true })` answers stamps. `readDelay(path)` /
 * `listDelay(dir, call)` (ms) slow a read / a listing down; `tooLarge` paths answer `File too large`.
 */
function makeDisk(initial: Record<string, string>, opts: {
  tooLarge?: string[]
  readDelay?: (path: string) => number
  listDelay?: (dir: string, call: number) => number
} = {}) {
  const files = new Map(Object.entries(initial))
  const mtimes = new Map<string, number>()
  let clock = 1_000
  for (const p of files.keys()) mtimes.set(p, clock)
  const listeners = new Set<(path: string) => void>()
  const listings = new Map<string, number>()
  const fs = {
    readdir: vi.fn(async (dir: string, options?: { withStats?: boolean }) => {
      const call = (listings.get(dir) ?? 0) + 1
      listings.set(dir, call)
      const wait = opts.listDelay?.(dir, call) ?? 0
      if (wait > 0) await sleep(wait)
      return [...files.keys()]
        .filter(p => p.startsWith(`${dir}/`) && !p.slice(dir.length + 1).includes('/'))
        .sort()
        .map(p => {
          const entry = { name: p.slice(dir.length + 1), path: p, isDirectory: false }
          return options?.withStats === true ? { ...entry, mtimeMs: mtimes.get(p)!, size: files.get(p)!.length } : entry
        })
    }),
    readFile: vi.fn(async (p: string) => {
      const wait = opts.readDelay?.(p) ?? 0
      if (wait > 0) await sleep(wait)
      if (opts.tooLarge?.includes(p)) return { error: 'File too large', size: 6 * 1024 * 1024, limit: 4 * 1024 * 1024 }
      return files.has(p) ? { content: files.get(p) } : { error: 'Failed to read file' }
    }),
    stat: vi.fn(async (p: string) => (files.has(p) ? { mtimeMs: mtimes.get(p)!, size: files.get(p)!.length } : null)),
    watch: vi.fn(async () => true),
    unwatch: vi.fn(async () => true),
    resetWatch: vi.fn(async () => true),
    onChanged: vi.fn((cb: (path: string) => void) => {
      listeners.add(cb)
      return () => { listeners.delete(cb) }
    }),
  }
  return {
    fs,
    takeReads(): string[] {
      const out = fs.readFile.mock.calls.map(call => String(call[0])).filter(p => files.has(p))
      fs.readFile.mockClear()
      return out
    },
    async touch(dir: string) {
      await act(async () => { for (const cb of [...listeners]) cb(dir) })
      await flush()
    },
  }
}

function install(disk: ReturnType<typeof makeDisk>) {
  const drift = vi.fn(async () => {})
  ;(window as unknown as { electronAPI: unknown }).electronAPI = {
    fs: disk.fs,
    ctConfig: { readSources: vi.fn(async () => ({ global: { status: 'missing' }, defaults: { status: 'missing' } })) },
    ctDrift: { log: drift },
    debug: { log: vi.fn() },
  }
  return drift
}

async function flush(ms = 0) {
  if (ms > 0) await act(async () => { await sleep(ms) })
  for (let i = 0; i < 10; i++) {
    await act(async () => { await sleep(0) })
  }
}

const orderRows = () =>
  [...document.querySelectorAll('.ct-order-list .ct-order-header')].map(el => el.textContent ?? '')

beforeAll(async () => {
  await i18n.changeLanguage('en')
})

afterEach(() => {
  cleanup()
  clearSharedCtReadCache()
  resetInboxStore()
  delete (window as unknown as { electronAPI?: unknown }).electronAPI
})

describe('T1187 defect ①: one result shape per kind', () => {
  it('a work order read shared with the Inbox still shows the panel its "too large" error', async () => {
    const WS = '/ws1'
    const CT = `${WS}/_ct-workorders`
    const big = `${CT}/T0002-big.md`
    const disk = makeDisk({
      [`${CT}/T0001-a.md`]: order('T0001', 'PENDING'),
      [big]: order('T0002', 'PENDING'),
    }, {
      // the Inbox lists first; the panel's listing (2nd) arrives while the Inbox's read of `big` is running
      listDelay: (dir, call) => (dir === CT && call === 2 ? 40 : 0),
      readDelay: p => (p === big ? 150 : 0),
      tooLarge: [big],
    })
    install(disk)
    render(
      <>
        <InboxDataSource folder={WS} />
        <ControlTowerPanel isVisible={true} workspaceFolderPath={WS} />
      </>,
    )
    await flush(300)
    const errors = [...document.querySelectorAll('.ct-order-list .ct-read-error')].map(el => el.textContent ?? '')
    expect(errors).toHaveLength(1)
    expect(errors[0]).toContain('file too large')
    expect(errors[0]).toContain('_ct-workorders/T0002-big.md')
  })
})

describe('T1187 defect ②: drift telemetry once per parse, whoever parsed', () => {
  it('the Inbox parses first, the panel reuses the result: ctDrift.log is still sent, once', async () => {
    const WS = '/ws2'
    const CT = `${WS}/_ct-workorders`
    const disk = makeDisk({
      [`${CT}/T0001-a.md`]: order('T0001', 'PENDING'),
      [`${CT}/T0005-legacy.md`]: '# T0005 legacy order\n\n- **狀態**：PENDING\n', // no frontmatter → a parse warning
    })
    const drift = install(disk)
    const inbox = render(<InboxDataSource folder={WS} />)
    await flush()
    disk.takeReads()
    inbox.rerender(
      <>
        <InboxDataSource folder={WS} />
        <ControlTowerPanel isVisible={true} workspaceFolderPath={WS} />
      </>,
    )
    await flush()
    expect(orderRows().join(' ')).toContain('T0005')
    expect(disk.takeReads().filter(p => p.includes('/T000'))).toEqual([]) // the panel reused the Inbox's parse
    const sent = drift.mock.calls.map(call => String((call as unknown[])[0]))
    expect(sent).toEqual(['T0005-legacy.md'])
  })
})

describe('T1187 defect ③: ↻ keeps the slot shared', () => {
  it('after the panel\'s ↻ the Inbox still uses the pool: an unchanged file is not read again on fs:changed', async () => {
    const WS = '/ws3'
    const CT = `${WS}/_ct-workorders`
    const disk = makeDisk({
      [`${CT}/T0001-a.md`]: order('T0001', 'PENDING'),
      [`${CT}/T0002-b.md`]: order('T0002', 'DONE'),
    })
    install(disk)
    render(
      <>
        <InboxDataSource folder={WS} />
        <ControlTowerPanel isVisible={true} workspaceFolderPath={WS} />
      </>,
    )
    await flush()
    const before = getSharedCtReadCache(WS)
    fireEvent.click(document.querySelector('.ct-refresh-btn')!)
    await flush()
    expect(new Set(disk.takeReads().filter(p => p.includes('/T000')))).toEqual(new Set([`${CT}/T0001-a.md`, `${CT}/T0002-b.md`]))

    await disk.touch(CT) // nothing changed: neither the panel nor the Inbox reads an order
    expect(disk.takeReads().filter(p => p.includes('/T000'))).toEqual([])
    expect(getSharedCtReadCache(WS)).toBe(before)
  })
})

describe('T1187 defect ④: the pool key keeps case on a case-sensitive path', () => {
  it('POSIX folders that differ only in case get their own slot; Windows paths share one', () => {
    ;(window as unknown as { electronAPI: unknown }).electronAPI = { fs: { readFile: vi.fn() } }
    expect(getSharedCtReadCache('/home/u/Proj')).not.toBe(getSharedCtReadCache('/home/u/proj'))
    expect(getSharedCtReadCache('C:\\Work\\Proj\\')).toBe(getSharedCtReadCache('c:/work/proj'))
    expect(getSharedCtReadCache('\\\\Srv\\Share\\Proj')).toBe(getSharedCtReadCache('//srv/share/proj'))
  })

  it('switching to a folder that differs only in case never shows the other folder\'s orders', async () => {
    const A = '/home/u/Proj'
    const B = '/home/u/proj'
    const disk = makeDisk({
      [`${A}/_ct-workorders/T0101-a.md`]: order('T0101', 'PENDING', 'upper case folder'),
      [`${B}/_ct-workorders/T0201-b.md`]: order('T0201', 'PENDING', 'lower case folder'),
    })
    install(disk)
    const view = render(<ControlTowerPanel isVisible={true} workspaceFolderPath={A} />)
    await flush()
    expect(orderRows().join(' ')).toContain('upper case folder')
    view.rerender(<ControlTowerPanel isVisible={true} workspaceFolderPath={B} />)
    expect(document.body.textContent).not.toContain('upper case folder') // same render: no snapshot of A
    await flush()
    expect(orderRows().join(' ')).toContain('lower case folder')
    expect(document.body.textContent).not.toContain('upper case folder')
  })
})

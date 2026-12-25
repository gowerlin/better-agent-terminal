import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { act, cleanup, fireEvent, render } from '@testing-library/react'
import i18n from '../../i18n'
import en from '../../locales/en.json'
import zhTW from '../../locales/zh-TW.json'
import zhCN from '../../locales/zh-CN.json'
import { ControlTowerPanel } from '../ControlTowerPanel'
import { InboxDataSource } from '../inbox/InboxDataSource'
import { clearSharedCtReadCache } from '../../lib/ct-read-cache'
import {
  HOT_WORKORDERS_ARCHIVE_MIN_CLOSED,
  HOT_WORKORDERS_ARCHIVE_THRESHOLD,
  evaluateWorkOrderArchiveHint,
} from '../../lib/ct-archive-hint'
import { resetInboxStore } from '../../stores/inbox-store'
import { resetDirWatches } from '../../stores/ct-dir-watch'

const makeOrderMd = (id: string, status = 'DONE', title = `${id} title`) =>
  `---\nschema_version: 1\nschema_kind: workorder\nid: ${id}\ntitle: "${title}"\nstatus: ${status}\n---\n\n# ${id}\n`

interface MockFsWorkspace {
  files: Record<string, string>
  delayRead?: () => Promise<void>
}

function installMultiWorkspaceApi(workspaces: Record<string, MockFsWorkspace>, opts: { withReaddirStats?: boolean } = {}) {
  const readCalls: string[] = []
  const statCalls: string[] = []
  const readdirCalls: Array<{ dir: string; options: unknown }> = []

  const resolveFile = (p: string): { content: string; ws: MockFsWorkspace } | null => {
    for (const [root, ws] of Object.entries(workspaces)) {
      if (p in ws.files) return { content: ws.files[p], ws }
      if (p.startsWith(root)) {
        const found = ws.files[p]
        if (found !== undefined) return { content: found, ws }
      }
    }
    return null
  }

  const fsApi = {
    readdir: vi.fn(async (dir: string, options?: unknown) => {
      readdirCalls.push({ dir, options })
      for (const [, ws] of Object.entries(workspaces)) {
        const prefix = `${dir}/`
        const matches = Object.keys(ws.files)
          .filter(p => p.startsWith(prefix) && !p.slice(prefix.length).includes('/'))
          .sort()
        if (matches.length > 0) {
          const includeStats = opts.withReaddirStats !== false && Boolean((options as { withStats?: boolean } | undefined)?.withStats)
          return matches.map(p => ({
            name: p.slice(prefix.length),
            path: p,
            isDirectory: false,
            ...(includeStats ? { mtimeMs: 10_000, size: ws.files[p].length } : {}),
          }))
        }
      }
      return []
    }),
    readFile: vi.fn(async (p: string) => {
      readCalls.push(p)
      const hit = resolveFile(p)
      if (!hit) return { error: 'Failed to read file' }
      if (hit.ws.delayRead) await hit.ws.delayRead()
      return { content: hit.content }
    }),
    stat: vi.fn(async (p: string) => {
      statCalls.push(p)
      const hit = resolveFile(p)
      return hit ? { mtimeMs: 10_000, size: hit.content.length } : null
    }),
    watch: vi.fn(async () => true),
    unwatch: vi.fn(async () => true),
    resetWatch: vi.fn(async () => true),
    onChanged: vi.fn(() => () => {}),
    search: vi.fn(async () => []),
  }

  ;(window as unknown as { electronAPI: unknown }).electronAPI = {
    fs: fsApi,
    debug: { log: vi.fn() },
    ctConfig: { readSources: vi.fn(async () => ({ global: { status: 'missing' }, defaults: { status: 'missing' } })) },
    ctDrift: { log: vi.fn(async () => {}) },
    settings: { load: vi.fn(async () => null), save: vi.fn(async () => {}) },
  }

  return { fsApi, readCalls, statCalls, readdirCalls }
}

const flush = async (ticks = 10) => {
  for (let i = 0; i < ticks; i++) await act(async () => { await Promise.resolve() })
}

const orderIds = () => Array.from(document.querySelectorAll('.ct-order-id')).map(el => el.textContent)

beforeAll(async () => {
  await i18n.changeLanguage('en')
})

afterEach(() => {
  cleanup()
  clearSharedCtReadCache()
  resetInboxStore()
  resetDirWatches()
  localStorage.clear()
  delete (window as unknown as { electronAPI?: unknown }).electronAPI
})

describe('ControlTowerPanel workspace switching, shared cache, pagination, and archive hint', () => {
  it('clears previous workspace orders immediately when switching to an uncached workspace (never shows stale Tower orders)', async () => {
    let releaseB!: () => void
    const gateB = new Promise<void>(resolve => { releaseB = resolve })

    installMultiWorkspaceApi({
      '/ws-a': {
        files: {
          '/ws-a/_ct-workorders/T0001-a.md': makeOrderMd('T0001', 'PENDING', 'Alpha order'),
        },
      },
      '/ws-b': {
        files: {
          '/ws-b/_ct-workorders/LB-T0099-b.md': makeOrderMd('LB-T0099', 'IN_PROGRESS', 'LandBank order'),
        },
        delayRead: () => gateB,
      },
    })

    const view = render(<ControlTowerPanel isVisible={true} workspaceFolderPath="/ws-a" />)
    await flush()
    expect(orderIds()).toEqual(['T0001'])

    // Switch to /ws-b whose reads are still pending: /ws-a's T0001 must disappear immediately
    view.rerender(<ControlTowerPanel isVisible={true} workspaceFolderPath="/ws-b" />)
    expect(orderIds()).toEqual([])
    expect(document.querySelector('.ct-loading')).not.toBeNull()

    // Once /ws-b finishes loading, LB-T0099 appears
    releaseB()
    await flush()
    expect(orderIds()).toEqual(['LB-T0099'])
  })

  it('keeps per-workspace LRU cache across switches: returning to A renders snapshot instantly with 0 fs:readFile and 0 fs:stat', async () => {
    const api = installMultiWorkspaceApi({
      '/ws-a': {
        files: {
          '/ws-a/_ct-workorders/T0001-a.md': makeOrderMd('T0001', 'DONE'),
          '/ws-a/_ct-workorders/T0002-a.md': makeOrderMd('T0002', 'PENDING'),
        },
      },
      '/ws-b': {
        files: {
          '/ws-b/_ct-workorders/T0010-b.md': makeOrderMd('T0010', 'IN_PROGRESS'),
        },
      },
    })

    const view = render(<ControlTowerPanel isVisible={true} workspaceFolderPath="/ws-a" />)
    await flush()
    expect(orderIds()).toEqual(['T0002', 'T0001'])

    // Switch to B and let B load
    view.rerender(<ControlTowerPanel isVisible={true} workspaceFolderPath="/ws-b" />)
    await flush()
    expect(orderIds()).toEqual(['T0010'])

    // Clear counters and switch back to A
    api.readCalls.length = 0
    api.statCalls.length = 0
    view.rerender(<ControlTowerPanel isVisible={true} workspaceFolderPath="/ws-a" />)

    // Snapshot is restored synchronously BEFORE async reload even resolves!
    expect(orderIds()).toEqual(['T0002', 'T0001'])

    await flush()
    // Zero order fs:readFile and zero order fs:stat IPC calls thanks to shared cache + readdir({ withStats: true })
    const orderReads = api.readCalls.filter(p => p.includes('/T000'))
    const orderStats = api.statCalls.filter(p => p.includes('/T000'))
    expect(orderReads).toEqual([])
    expect(orderStats).toEqual([])
  })

  it('shares in-flight reads between InboxDataSource and ControlTowerPanel so each work order is read only ONCE', async () => {
    const api = installMultiWorkspaceApi({
      '/ws-shared': {
        files: {
          '/ws-shared/_ct-workorders/T0001-x.md': makeOrderMd('T0001', 'DONE'),
          '/ws-shared/_ct-workorders/T0002-y.md': makeOrderMd('T0002', 'PENDING'),
          '/ws-shared/_ct-workorders/T0003-z.md': makeOrderMd('T0003', 'IN_PROGRESS'),
        },
      },
    })

    render(
      <>
        <InboxDataSource folder="/ws-shared" />
        <ControlTowerPanel isVisible={true} workspaceFolderPath="/ws-shared" />
      </>,
    )
    await flush(15)

    const orderReads = api.readCalls.filter(p => p.includes('/T000'))
    expect(orderReads.sort()).toEqual([
      '/ws-shared/_ct-workorders/T0001-x.md',
      '/ws-shared/_ct-workorders/T0002-y.md',
      '/ws-shared/_ct-workorders/T0003-z.md',
    ])
  })

  it('paginates large work-order lists (50 per page by default) and shows dismissible *archive hint at >= 300 hot orders', async () => {
    const files: Record<string, string> = {}
    const total = HOT_WORKORDERS_ARCHIVE_THRESHOLD + 10 // 310 hot orders (all DONE)
    for (let i = 1; i <= total; i++) {
      const id = `T${String(i).padStart(4, '0')}`
      files[`/ws-big/_ct-workorders/${id}-item.md`] = makeOrderMd(id, 'DONE')
    }
    installMultiWorkspaceApi({ '/ws-big': { files } })

    render(<ControlTowerPanel isVisible={true} workspaceFolderPath="/ws-big" />)
    await flush(60)

    // Default page size = 50 → only 50 cards mounted in DOM instead of 310
    expect(document.querySelectorAll('.ct-order-card')).toHaveLength(50)
    expect(document.querySelector('[data-ct-orders-page]')?.getAttribute('data-ct-orders-page')).toBe('1/7')

    // Next page works
    fireEvent.click(document.querySelector('[data-ct-orders-pager] [aria-label="Next page"]') as HTMLElement)
    expect(document.querySelector('[data-ct-orders-page]')?.getAttribute('data-ct-orders-page')).toBe('2/7')

    // Changing page size to 100 updates page count & resets to page 1
    fireEvent.change(document.querySelector('[data-ct-orders-pagesize]') as HTMLSelectElement, { target: { value: '100' } })
    expect(document.querySelectorAll('.ct-order-card')).toHaveLength(100)
    expect(document.querySelector('[data-ct-orders-page]')?.getAttribute('data-ct-orders-page')).toBe('1/4')

    // Archive hint banner appears and can be dismissed
    const banner = document.querySelector('[data-ct-archive-hint]')
    expect(banner).not.toBeNull()
    expect(banner?.textContent).toContain('310')
    expect(banner?.textContent).toContain('*archive')
    fireEvent.click(banner!.querySelector('.ct-archive-hint-dismiss') as HTMLElement)
    expect(document.querySelector('[data-ct-archive-hint]')).toBeNull()
  })

  it('evaluates archive hint threshold accurately and ships all three locales', () => {
    const makeOrders = (done: number, pending: number) => [
      ...Array.from({ length: done }, () => ({ status: 'DONE' as const })),
      ...Array.from({ length: pending }, () => ({ status: 'PENDING' as const })),
    ]
    expect(evaluateWorkOrderArchiveHint(makeOrders(HOT_WORKORDERS_ARCHIVE_THRESHOLD - 1, 0)).suggest).toBe(false)
    expect(evaluateWorkOrderArchiveHint(makeOrders(HOT_WORKORDERS_ARCHIVE_MIN_CLOSED - 1, 250)).suggest).toBe(false)
    expect(evaluateWorkOrderArchiveHint(makeOrders(HOT_WORKORDERS_ARCHIVE_MIN_CLOSED, 200))).toEqual({
      suggest: true,
      total: 300,
      closed: 100,
    })

    for (const locale of [en, zhTW, zhCN]) {
      expect(locale.controlTower.archiveHint.length).toBeGreaterThan(0)
      expect(locale.controlTower.ordersRange.length).toBeGreaterThan(0)
      expect(locale.controlTower.ordersPageSize.length).toBeGreaterThan(0)
    }
  })
})

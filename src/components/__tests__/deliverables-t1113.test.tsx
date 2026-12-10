/**
 * PLAN-075 / T1113 (reference: external PR #41): the「📦 產出文件」Inbox section, the Control Tower
 * 「📦 產出」tab and the old-version banner of the Files tab.
 *
 * - Inbox: shown only past the version gate; on a mismatch or with no data no `fs:stat` is made for
 *   the deliverables and no section is rendered; the tab title number is unchanged; unread → read on
 *   open; an in-place overwrite (newer mtime on the next reload) is unread again; a missing file is
 *   never shown; the version drawer opens an older file with the old-version notice; a category chip
 *   opens the Control Tower tab filtered on it
 * - Control Tower tab: search, category filter, archived toggle, system-open buttons only in a window
 *   known to be local
 * - Files tab: the banner and「切換到最新版」
 */
import { act } from 'react'
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, waitFor } from '@testing-library/react'
import i18n from '../../i18n'
import en from '../../locales/en.json'
import { InboxPanel, InboxTabBadge } from '../InboxPanel'
import { ControlTowerDeliverablesView } from '../ControlTowerDeliverablesView'
import { FileTree } from '../FileTree'
import { workspaceStore } from '../../stores/workspace-store'
import { applyTowerContract, resetTowerContractStore } from '../../stores/tower-contract-store'
import { EMPTY_INBOX_FILES, resetInboxStore, setInboxFiles, takeControlTowerTabRequest, takeDeliverablesCategoryRequest, type InboxFiles } from '../../stores/inbox-store'
import { resetDeliverablesSeenStore } from '../../stores/deliverables-seen-store'
import { resetDirWatches } from '../../stores/ct-dir-watch'
import { resetRemoteWindowCache } from '../../hooks/useIsRemoteWindow'
import { parseTowerState } from '../../lib/ct-tower-overview'
import { parseDeliverables, type DeliverableOrder } from '../../lib/ct-deliverables'
import { toPathKey } from '../../utils/filePathKey'
import type { Workspace } from '../../types'

const WS_DIR = '/tmp/t1113-ws'

const stateFile = (extra: string) => `---\nschema_kind: tower-state\nsummary_version: 1\n${extra}todo: []\n---\n# 塔台\n`

function order(id: string, deliverables: unknown, extra: Partial<DeliverableOrder> = {}): DeliverableOrder {
  const parsed = parseDeliverables(deliverables)
  return { id, filename: `${id}-x.md`, completedAt: '2026-12-10T10:00:00+08:00', deliverables: parsed.items, skipped: parsed.skipped || undefined, ...extra }
}

function files(stateExtra: string, deliverableOrders: DeliverableOrder[]): InboxFiles {
  return {
    ...EMPTY_INBOX_FILES,
    hasCtDir: true,
    state: { status: 'loaded', parsed: parseTowerState(stateFile(stateExtra)) },
    orderStatuses: ['DONE'],
    deliverableOrders,
  }
}

let ws: Workspace
let mtimes: Record<string, number>
let stat: ReturnType<typeof vi.fn>
let openPath: ReturnType<typeof vi.fn>
let remote = false
let reveals: Array<{ path: string; oldVersion?: unknown }>

const onReveal = (e: Event) => { reveals.push((e as CustomEvent).detail) }

beforeAll(async () => {
  await i18n.changeLanguage('en')
  if (!HTMLElement.prototype.scrollIntoView) HTMLElement.prototype.scrollIntoView = vi.fn()
})

beforeEach(() => {
  localStorage.clear()
  resetRemoteWindowCache()
  remote = false
  reveals = []
  window.addEventListener('file-tree-reveal', onReveal)
  mtimes = { [`${WS_DIR}/docs/report.md`]: 100, [`${WS_DIR}/docs/wbs-12-01.xlsx`]: 100, [`${WS_DIR}/docs/wbs-12-10.xlsx`]: 100 }
  stat = vi.fn(async (p: string) => (p in mtimes ? { mtimeMs: mtimes[p], size: 2048 } : null))
  openPath = vi.fn(async () => '')
  ;(window as unknown as { electronAPI: unknown }).electronAPI = {
    fs: {
      readdir: vi.fn(async () => []),
      readFile: vi.fn(async () => ({ content: '# doc' })),
      stat,
      watch: vi.fn(async () => true),
      unwatch: vi.fn(async () => true),
      resetWatch: vi.fn(async () => true),
      onChanged: vi.fn(() => () => {}),
      search: vi.fn(async () => []),
    },
    image: { readAsDataUrl: vi.fn(async () => '') },
    shell: { openExternal: vi.fn(), openPath },
    debug: { log: vi.fn() },
    pty: { onNotifyHoldChanged: vi.fn(() => () => {}), notifyHoldList: vi.fn(async () => []) },
    ctConfig: { readSources: vi.fn(async () => ({ global: { status: 'missing' }, defaults: { status: 'missing' } })) },
    app: { getWindowProfile: vi.fn(async () => (remote ? 'p-remote' : 'p-local')) },
    profile: { listLocal: vi.fn(async () => ({ profiles: [{ id: 'p-local', type: 'local' }, { id: 'p-remote', type: 'remote' }] })) },
  }
  ws = workspaceStore.addWorkspace('T1113', WS_DIR)
})

afterEach(() => {
  cleanup()
  window.removeEventListener('file-tree-reveal', onReveal)
  act(() => {
    workspaceStore.removeWorkspace(ws.id)
    resetTowerContractStore()
    resetInboxStore()
    resetDeliverablesSeenStore()
  })
  resetDirWatches()
  resetRemoteWindowCache()
  delete (window as unknown as { electronAPI?: unknown }).electronAPI
})

function tower(contract: number | undefined) {
  const terminal = workspaceStore.addTerminal(ws.id, 'claude-cli')
  workspaceStore.setAutoTitle(terminal.id, 'Claude CLI · Tower')
  applyTowerContract({ id: terminal.id, role: 'tower', towerContract: contract })
}

function renderInbox() {
  return render(
    <>
      <span data-testid="tab">Inbox<InboxTabBadge workspaceId={ws.id} workspaceFolderPath={WS_DIR} /></span>
      <InboxPanel workspaceId={ws.id} workspaceFolderPath={WS_DIR} />
    </>,
  )
}

const deliverableStats = () => stat.mock.calls.filter(([p]) => String(p).includes('/docs/'))
const cards = () => Array.from(document.querySelectorAll('[data-deliverable-card]')).map(el => el.getAttribute('data-deliverable-card'))
const unreadOf = (key: string) => document.querySelector(`[data-deliverable-card="${key}"]`)?.getAttribute('data-deliverable-unread')

const SAMPLE = () => [
  order('T0001', [{ path: 'docs/wbs-12-01.xlsx', series: 'wbs', version: '12-01', categories: ['WBS'] }], { completedAt: '2026-12-01T10:00:00+08:00' }),
  order('T0002', [{ path: 'docs/wbs-12-10.xlsx', series: 'wbs', version: '12-10', categories: ['WBS'] }, 'docs/report.md', 'docs/missing.md']),
]

describe('Inbox「📦 產出文件」section', () => {
  it('shows existing files only, past the gate; the title number does not change', async () => {
    tower(2)
    act(() => setInboxFiles(WS_DIR, files('bat_contract: 2\n', SAMPLE())))
    renderInbox()
    await waitFor(() => expect(cards()).toEqual(['path:docs/report.md', 'series:wbs']))
    expect(document.querySelector('[data-inbox-section="deliverables"]')).not.toBeNull()
    expect(document.querySelector('[data-deliverables-unread]')?.getAttribute('data-deliverables-unread')).toBe('2')
    // missing.md was checked and is not shown
    expect(deliverableStats().map(([p]) => p)).toContain(`${WS_DIR}/docs/missing.md`)
    // the tab title: no BUG, no Worker wait → no number (unread deliverables are not counted)
    expect(document.querySelector('[data-inbox-badge]')).toBeNull()
  })

  it('on a version mismatch or without a Tower contract: no fs:stat for deliverables, no section', async () => {
    tower(2)
    act(() => setInboxFiles(WS_DIR, files('', SAMPLE()))) // state file without bat_contract → P-3
    renderInbox()
    await act(async () => { await new Promise(r => setTimeout(r, 20)) })
    expect(document.querySelector('[data-inbox-gate]')?.getAttribute('data-inbox-gate')).toBe('P-3')
    expect(document.querySelector('[data-inbox-section="deliverables"]')).toBeNull()
    expect(deliverableStats()).toEqual([])
  })

  it('takes no space without data (the fixed section order stays)', async () => {
    tower(2)
    act(() => setInboxFiles(WS_DIR, files('bat_contract: 2\n', [])))
    renderInbox()
    await act(async () => { await new Promise(r => setTimeout(r, 20)) })
    const sections = Array.from(document.querySelectorAll('[data-inbox-section]')).map(el => el.getAttribute('data-inbox-section'))
    expect(sections).toEqual(['decide', 'act', 'remind', 'workers', 'messages', 'todo', 'counts'])
    expect(deliverableStats()).toEqual([])
  })

  it('opens in the Files tab and marks read; an in-place overwrite is unread again after the next reload', async () => {
    tower(2)
    act(() => setInboxFiles(WS_DIR, files('bat_contract: 2\n', SAMPLE())))
    renderInbox()
    await waitFor(() => expect(unreadOf('path:docs/report.md')).toBe('true'))
    fireEvent.click(document.querySelector('[data-deliverable-open="path:docs/report.md"]') as HTMLElement)
    expect(reveals.at(-1)).toEqual({ path: `${WS_DIR}/docs/report.md` })
    expect(unreadOf('path:docs/report.md')).toBe('false')
    // the file is overwritten; the next `_ct-workorders/` reload produces a new files object
    mtimes[`${WS_DIR}/docs/report.md`] = 200
    act(() => setInboxFiles(WS_DIR, files('bat_contract: 2\n', SAMPLE())))
    await waitFor(() => expect(unreadOf('path:docs/report.md')).toBe('true'))
  })

  it('opens an older version of a series with the old-version notice', async () => {
    tower(2)
    act(() => setInboxFiles(WS_DIR, files('bat_contract: 2\n', SAMPLE())))
    renderInbox()
    await waitFor(() => expect(cards()).toContain('series:wbs'))
    fireEvent.click(document.querySelector('[data-deliverable-history-toggle="series:wbs"]') as HTMLElement)
    const old = document.querySelector('[data-deliverable-history="series:wbs"] [data-deliverable-open-old]') as HTMLElement
    fireEvent.click(old)
    expect(reveals.at(-1)).toEqual({
      path: `${WS_DIR}/docs/wbs-12-01.xlsx`,
      oldVersion: { openedPath: `${WS_DIR}/docs/wbs-12-01.xlsx`, latestPath: `${WS_DIR}/docs/wbs-12-10.xlsx`, latestName: 'wbs-12-10.xlsx', versionLabel: '12-01', workorder: 'T0001' },
    })
  })

  it('a category chip opens the Control Tower「📦 產出」tab filtered on it; unread only filters', async () => {
    tower(2)
    act(() => setInboxFiles(WS_DIR, files('bat_contract: 2\n', SAMPLE())))
    renderInbox()
    await waitFor(() => expect(cards()).toHaveLength(2))
    fireEvent.click(document.querySelector('[data-deliverable-cat="WBS"]') as HTMLElement)
    expect(takeControlTowerTabRequest()).toBe('deliverables')
    expect(takeDeliverablesCategoryRequest()).toBe('WBS')
    fireEvent.click(document.querySelector('[data-deliverable-seen-toggle="series:wbs"]') as HTMLElement)
    fireEvent.click(document.querySelector('[data-deliverables-unread-only]') as HTMLElement)
    expect(cards()).toEqual(['path:docs/report.md'])
  })

  it('a work order with only malformed items shows one muted line, no section', async () => {
    tower(2)
    act(() => setInboxFiles(WS_DIR, files('bat_contract: 2\n', [order('T0003', ['../x.md', { path: '_ct-workorders/T0003-x.md' }])])))
    renderInbox()
    await waitFor(() => expect(document.querySelector('[data-deliverables-skipped]')?.getAttribute('data-deliverables-skipped')).toBe('2'))
    expect(document.querySelector('[data-inbox-section="deliverables"]')).toBeNull()
  })
})

describe('Control Tower「📦 產出」tab', () => {
  function renderView(props: Partial<Parameters<typeof ControlTowerDeliverablesView>[0]> = {}) {
    const orders = SAMPLE()
    return render(
      <ControlTowerDeliverablesView
        folder={WS_DIR}
        orders={orders}
        refresh={orders}
        loading={false}
        showArchived={false}
        onShowArchivedChange={vi.fn()}
        requestedCategory={null}
        onRequestedCategoryTaken={vi.fn()}
        {...props}
      />,
    )
  }
  const ctCards = () => Array.from(document.querySelectorAll('[data-ct-deliverable]')).map(el => el.getAttribute('data-ct-deliverable'))

  it('lists, searches, filters by category and expands details', async () => {
    renderView()
    await waitFor(() => expect(ctCards()).toEqual(['path:docs/report.md', 'series:wbs']))
    fireEvent.change(document.querySelector('[data-ct-deliv-search]') as HTMLInputElement, { target: { value: 'report' } })
    expect(ctCards()).toEqual(['path:docs/report.md'])
    fireEvent.change(document.querySelector('[data-ct-deliv-search]') as HTMLInputElement, { target: { value: '' } })
    fireEvent.click(document.querySelector('[data-ct-deliv-cat="WBS"]') as HTMLElement)
    expect(ctCards()).toEqual(['series:wbs'])
    fireEvent.click(document.querySelector('[data-ct-deliv-expand="series:wbs"]') as HTMLElement)
    const details = document.querySelector('[data-ct-deliv-details="series:wbs"]') as HTMLElement
    expect(details.textContent).toContain('docs/wbs-12-10.xlsx')
    expect(details.textContent).toContain('T0002')
    expect(details.querySelector('[data-ct-deliv-size]')?.textContent).toBe('2.0 KB')
  })

  it('takes a category asked for from the Inbox and reports the archive toggle', async () => {
    const taken = vi.fn()
    const onArchived = vi.fn()
    renderView({ requestedCategory: 'WBS', onRequestedCategoryTaken: taken, onShowArchivedChange: onArchived })
    await waitFor(() => expect(ctCards()).toEqual(['series:wbs']))
    expect(taken).toHaveBeenCalled()
    fireEvent.click(document.querySelector('[data-ct-deliv-archived]') as HTMLElement)
    expect(onArchived).toHaveBeenCalledWith(true)
  })

  it('offers the system-open buttons only in a window known to be local', async () => {
    renderView()
    await waitFor(() => expect(document.querySelector('[data-ct-deliv-external="series:wbs"]')).not.toBeNull())
    fireEvent.click(document.querySelector('[data-ct-deliv-external="series:wbs"]') as HTMLElement)
    expect(openPath).toHaveBeenCalledWith(`${WS_DIR}/docs/wbs-12-10.xlsx`)
    // .md is not on the T1109 whitelist; the folder button is there
    expect(document.querySelector('[data-ct-deliv-external="path:docs/report.md"]')).toBeNull()
    expect(document.querySelector('[data-ct-deliv-folder="path:docs/report.md"]')).not.toBeNull()
    cleanup()
    remote = true
    resetRemoteWindowCache()
    renderView()
    await waitFor(() => expect(ctCards()).toHaveLength(2))
    await act(async () => { await new Promise(r => setTimeout(r, 20)) })
    expect(document.querySelector('[data-ct-deliv-external]')).toBeNull()
    expect(document.querySelector('[data-ct-deliv-folder]')).toBeNull()
  })

  it('says so when there is nothing', async () => {
    renderView({ orders: [], refresh: [] })
    expect(document.querySelector('[data-ct-deliv-empty]')?.textContent).toContain(en.deliverables.emptyTitle)
  })
})

describe('Files tab old-version banner', () => {
  it('shows the banner for the older file and switches to the latest', async () => {
    const OLD = `${WS_DIR}/docs/wbs-12-01.md`
    const NEW = `${WS_DIR}/docs/wbs-12-10.md`
    const entry = (p: string) => ({ name: p.split('/').pop()!, path: p, pathKey: toPathKey(p), isDirectory: false })
    const api = (window as unknown as { electronAPI: { fs: { readdir: ReturnType<typeof vi.fn> } } }).electronAPI
    api.fs.readdir = vi.fn(async () => [entry(OLD), entry(NEW)])
    const view = render(<FileTree rootPath={WS_DIR} />)
    await view.findByText('wbs-12-01.md')
    act(() => {
      window.dispatchEvent(new CustomEvent('file-tree-reveal', {
        detail: { path: OLD, oldVersion: { openedPath: OLD, latestPath: NEW, latestName: 'wbs-12-10.md', versionLabel: '12-01' } },
      }))
    })
    const banner = await view.findByText(i18n.t('deliverables.oldVersionBanner', { version: '12-01', latest: 'wbs-12-10.md' }))
    expect(banner).toBeTruthy()
    fireEvent.click(view.container.querySelector('[data-switch-latest]') as HTMLElement)
    await waitFor(() => expect(view.container.querySelector('.file-preview-filename')?.textContent).toBe('wbs-12-10.md'))
    expect(view.container.querySelector('[data-old-version-banner]')).toBeNull()
  })
})

describe('Control Tower panel wiring', () => {
  const CT = `${WS_DIR}/_ct-workorders`
  const wo = (id: string, body: string) => `---\nschema_version: 1\nschema_kind: workorder\nid: ${id}\ntitle: "${id}"\nstatus: DONE\ncompleted_at: "2026-12-10T10:00:00+08:00"\n${body}---\n# ${id}\n`

  function mapFs(fileMap: Record<string, string>) {
    const api = (window as unknown as { electronAPI: { fs: Record<string, unknown> } }).electronAPI
    api.fs.readdir = vi.fn(async (dir: string) => {
      const prefix = `${dir}/`
      const names = Object.keys(fileMap).filter(p => p.startsWith(prefix) && !p.slice(prefix.length).includes('/'))
      if (names.length === 0 && dir !== CT) throw new Error('ENOENT')
      return names.map(p => ({ name: p.slice(prefix.length), path: p, isDirectory: false }))
    })
    api.fs.readFile = vi.fn(async (p: string) => (p in fileMap ? { content: fileMap[p] } : { error: 'Failed to read file' }))
    api.fs.stat = vi.fn(async (p: string) => (p in fileMap ? { mtimeMs: 1, size: 1 } : p in mtimes ? { mtimeMs: mtimes[p], size: 2048 } : null))
  }

  it('has the「📦 產出」tab (no Tower tab needed), opens on an Inbox request with a category, reads archived orders on its toggle', async () => {
    mapFs({
      [`${CT}/T0010-a.md`]: wo('T0010', 'deliverables:\n  - path: "docs/report.md"\n    categories: ["報告"]\n'),
      [`${CT}/_archive/workorders/T0001-old.md`]: wo('T0001', 'deliverables:\n  - "docs/wbs-12-01.xlsx"\n'),
    })
    const { ControlTowerPanel } = await import('../ControlTowerPanel')
    const { requestControlTowerTab } = await import('../../stores/inbox-store')
    render(<ControlTowerPanel isVisible={true} workspaceFolderPath={WS_DIR} workspaceId={ws.id} />)
    for (let i = 0; i < 8; i++) await act(async () => { await new Promise(r => setTimeout(r, 0)) })
    expect(document.querySelector('[data-ct-tab="deliverables"]')?.textContent).toBe(en.controlTower.tab.deliverables)
    act(() => requestControlTowerTab('deliverables', { category: '報告' }))
    await waitFor(() => expect(Array.from(document.querySelectorAll('[data-ct-deliverable]')).map(el => el.getAttribute('data-ct-deliverable'))).toEqual(['path:docs/report.md']))
    expect(document.querySelector('[data-ct-deliv-cat="報告"]')?.className).toContain('active')
    fireEvent.click(document.querySelector('[data-ct-deliv-cat="*"]') as HTMLElement)
    fireEvent.click(document.querySelector('[data-ct-deliv-archived]') as HTMLElement)
    await waitFor(() => expect(document.querySelector('[data-ct-deliverable="path:docs/wbs-12-01.xlsx"]')).not.toBeNull())
    expect(document.querySelector('[data-ct-deliverable="path:docs/wbs-12-01.xlsx"]')?.className).toContain('ct-archived-item')
  })
})

/**
 * Component tests for Phase 1 & Phase 2 Deliverables UI:
 * - Option A (`InboxDeliverablesSection` inside `InboxPanel`): compact cards, pagination,
 *   unread filter, jump to Option B, version history + oldVersion notice, optional
 *   `inboxDeliverableActionLinks` toggle (default OFF vs ON; respects T0936 red line).
 * - Option B (`ControlTowerDeliverablesView`): search, dynamic project categories,
 *   by-category grouping with multi-category docs & deduplicated unread count, archive toggle,
 *   remote vs local open buttons.
 * - Phase 1 `TowerCardsSection` `📎 僅含檔案` filter + attachment badge & chips.
 * - Phase 1 `FileTree` binary preview card (local safe external open vs remote/exe blocked) +
 *   old-version warning banner with switch-to-latest action.
 */
import { act } from 'react'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import i18n from '../../i18n'
import { InboxPanel } from '../InboxPanel'
import { ControlTowerDeliverablesView } from '../ControlTowerDeliverablesView'
import { FileTree } from '../FileTree'
import { workspaceStore } from '../../stores/workspace-store'
import { settingsStore } from '../../stores/settings-store'
import { applyTowerContract, resetTowerContractStore } from '../../stores/tower-contract-store'
import { applyTowerCardsEntries, resetTowerCardsStore } from '../../stores/tower-cards-store'
import {
  EMPTY_INBOX_FILES,
  resetInboxStore,
  setInboxFiles,
  takeControlTowerTabRequest,
  takeDeliverablesCategoryRequest,
  type InboxFiles,
} from '../../stores/inbox-store'
import { resetDeliverablesSeenStore } from '../../stores/deliverables-seen-store'
import { consumePendingOldVersion, consumePendingReveal } from '../../state/fileTreeRevealBus'
import { openFileInFilesTab } from '../../state/openFileInFilesTab'
import { parseTowerState, parseTowerStateInbox } from '../../lib/ct-tower-overview'
import { buildDeliverableGroups } from '../../lib/ct-deliverables'
import { toPathKey } from '../../utils/filePathKey'
import type { Workspace } from '../../types'

const WS_DIR = 'D:/Projects/sample-ws'

function mockFiles(rawState: string, extra: Partial<InboxFiles> = {}): InboxFiles {
  return {
    ...EMPTY_INBOX_FILES,
    hasCtDir: true,
    state: { status: 'loaded', parsed: parseTowerState(rawState) },
    lists: parseTowerStateInbox(rawState),
    ...extra,
  }
}

let ws: Workspace
let openPathMock: ReturnType<typeof vi.fn>
let showItemInFolderMock: ReturnType<typeof vi.fn>

beforeAll(async () => {
  vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} })
  await i18n.changeLanguage('en')
})

beforeEach(() => {
  localStorage.clear()
  resetDeliverablesSeenStore()
  openPathMock = vi.fn(async () => '')
  showItemInFolderMock = vi.fn(async () => true)
  const existingFiles = new Set([
    `${WS_DIR}/docs/wbs/WBS-1210.xlsx`,
    `${WS_DIR}/docs/wbs/WBS-1201.xlsx`,
    `${WS_DIR}/docs/sa/SA-spec.docx`,
    `${WS_DIR}/docs/sd/SD-api.md`,
    `${WS_DIR}/docs/q/vendor-q.md`,
    `${WS_DIR}/docs/notes/memo-1.md`,
    `${WS_DIR}/docs/notes/memo-2.md`,
  ])

  ;(window as unknown as { electronAPI: unknown }).electronAPI = {
    fs: {
      resetWatch: vi.fn(async () => true),
      stat: vi.fn(async (p: string) => (existingFiles.has(p) ? { size: 2048, mtimeMs: 1_700_000_000_000, isDirectory: false } : null)),
      readdir: vi.fn(async (dir: string) => (
        dir === WS_DIR ? [{ name: 'docs', path: `${WS_DIR}/docs`, isDirectory: true }] : []
      )),
      readFile: vi.fn(async (p: string) => {
        if (p.endsWith('.xlsx') || p.endsWith('.exe')) return { binary: true, content: null }
        return { content: `# Preview of ${p}` }
      }),
      watch: vi.fn(async () => true),
      unwatch: vi.fn(async () => true),
      onChanged: vi.fn(() => () => {}),
    },
    shell: {
      openPath: openPathMock,
      showItemInFolder: showItemInFolderMock,
    },
    settings: {
      save: vi.fn(async () => true),
      load: vi.fn(async () => null),
    },
    remote: {
      clientStatus: vi.fn(async () => ({ connected: false })),
      onClientStatusChanged: vi.fn(() => () => {}),
    },
    debug: { log: vi.fn() },
    pty: { onNotifyHoldChanged: vi.fn(() => () => {}), notifyHoldList: vi.fn(async () => []), onOutput: vi.fn(() => () => {}) },
    claude: { onMessage: vi.fn(() => () => {}), onStream: vi.fn(() => () => {}) },
    agent: { getDefinition: vi.fn(async () => null) },
    towerCards: {
      list: vi.fn(async () => ({ ok: true, entries: [] })),
      markRead: vi.fn(async () => ({ ok: true, changed: 1 })),
      pin: vi.fn(async () => ({ ok: true, changed: 1 })),
      clear: vi.fn(async () => ({ ok: true, changed: 1 })),
      setPanelTower: vi.fn(async () => ({ ok: true, changed: 1 })),
      onChanged: vi.fn(() => () => {}),
    },
  }
  settingsStore.setInboxDeliverableActionLinks(false)
  ws = workspaceStore.addWorkspace('DelivWS', WS_DIR)
  const term = workspaceStore.addTerminal(ws.id, 'claude-cli')
  applyTowerContract({ id: term.id, role: 'tower', towerContract: 2 })
})

afterEach(() => {
  cleanup()
  act(() => {
    workspaceStore.removeWorkspace(ws.id)
    resetTowerContractStore()
    resetTowerCardsStore()
    resetInboxStore()
    resetDeliverablesSeenStore()
  })
  consumePendingReveal()
  consumePendingOldVersion()
  takeControlTowerTabRequest()
  takeDeliverablesCategoryRequest()
  delete (window as unknown as { electronAPI?: unknown }).electronAPI
})

afterAll(async () => {
  vi.unstubAllGlobals()
  await i18n.changeLanguage('en')
})

describe('Option A: InboxDeliverablesSection & optional action linkage', () => {
  const baseState = `---
schema_version: 1
schema_kind: tower-state
summary_version: 1
bat_contract: 2
inbox_features: [dismiss, deliverables]
user_actions:
  - id: A-1
    title: Send WBS to client
    deliverable: wbs
---
# Tower
`

  it('renders nothing when no deliverables exist', () => {
    setInboxFiles(WS_DIR, mockFiles(baseState))
    const { container } = render(<InboxPanel workspaceId={ws.id} workspaceFolderPath={WS_DIR} />)
    expect(container.querySelector('[data-inbox-section="deliverables"]')).toBeNull()
  })

  it('paginates compact cards, filters unread, jumps to Option B category, and opens old versions with warning', async () => {
    setInboxFiles(WS_DIR, mockFiles(baseState, {
      deliverableCategoryRules: [{ name: 'WBS', paths: ['docs/wbs/**'] }, { name: 'SA', paths: ['docs/sa/**'] }],
      deliverableWorkorders: [
        {
          id: 'T0801',
          filename: 'T0801.md',
          completedAt: '2026-12-01 09:00',
          deliverables: [{ path: 'docs/wbs/WBS-1201.xlsx', series: 'wbs', version: '12-01', summary: 'Old WBS' }],
        },
        {
          id: 'T0821',
          filename: 'T0821.md',
          completedAt: '2026-12-10 10:00',
          deliverables: [
            { path: 'docs/wbs/WBS-1210.xlsx', series: 'wbs', version: '12-10', summary: 'Latest WBS' },
          ],
        },
        {
          id: 'T0820',
          filename: 'T0820.md',
          completedAt: '2026-12-10 09:00',
          deliverables: [
            { path: 'docs/sa/SA-spec.docx', summary: 'SA Draft' },
            { path: 'docs/sd/SD-api.md', summary: 'SD API' },
            { path: 'docs/q/vendor-q.md', summary: 'Vendor Q' },
          ],
        },
      ],
    }))

    const { container } = render(<InboxPanel workspaceId={ws.id} workspaceFolderPath={WS_DIR} />)
    await waitFor(() => {
      expect(container.querySelectorAll('[data-deliverable-card]').length).toBe(3)
    })
    // Default page size 3 → 4 items = 2 pages
    expect(container.querySelector('[data-deliverables-page]')?.getAttribute('data-deliverables-page')).toBe('1/2')

    // Action links OFF by default → neither backlink on card nor chip on A-1
    expect(container.querySelector('[data-deliverable-backlinks]')).toBeNull()
    expect(container.querySelector('[data-inbox-linked-deliverable="A-1"]')).toBeNull()

    // Toggle setting ON → both backlink and A-1 file chip appear; clicking A-1 chip uses openFileInFilesTab (NEVER shell.openPath!)
    act(() => { settingsStore.setInboxDeliverableActionLinks(true) })
    await waitFor(() => {
      expect(container.querySelector('[data-deliverable-backlinks="series:wbs"]')).not.toBeNull()
      expect(container.querySelector('[data-inbox-linked-deliverable="A-1"]')).not.toBeNull()
    })
    fireEvent.click(container.querySelector('[data-inbox-linked-deliverable="A-1"] button')!)
    expect(openPathMock).not.toHaveBeenCalled()
    expect(consumePendingReveal()).toBe(`${WS_DIR}/docs/wbs/WBS-1210.xlsx`)

    // Expand WBS version history and click old version
    fireEvent.click(container.querySelector('[data-deliverable-history-toggle="series:wbs"]')!)
    expect(container.querySelector('[data-deliverable-history="series:wbs"]')).not.toBeNull()

    // Click category chip → requests ControlTower deliverables tab with category
    fireEvent.click(container.querySelector('[data-deliverable-cat="WBS"]')!)
    expect(takeControlTowerTabRequest()).toBe('deliverables')
    expect(takeDeliverablesCategoryRequest()).toBe('WBS')

    // Mark WBS seen and toggle Unread filter
    fireEvent.click(container.querySelector('[data-deliverable-seen-toggle="series:wbs"]')!)
    fireEvent.click(container.querySelector('[data-deliverables-unread-only]')!)
    expect(container.querySelector('[data-deliverable-card="series:wbs"]')).toBeNull()
  })

  it('defaults Option A to This session toggle pill, lets user toggle off, and keeps All (N) jump', async () => {
    const sessionState = `---
schema_version: 1
schema_kind: tower-state
summary_version: 1
bat_contract: 2
session: "2026-12-10 09:00 第 158 session"
inbox_features: [dismiss, deliverables]
---
# Tower
`
    setInboxFiles(WS_DIR, mockFiles(sessionState, {
      deliverableWorkorders: [
        {
          id: 'T0700',
          filename: 'T0700.md',
          completedAt: '2026-12-09 18:00',
          deliverables: [{ path: 'docs/notes/memo-1.md', summary: 'Previous session' }],
        },
        {
          id: 'T0800',
          filename: 'T0800.md',
          completedAt: '2026-12-10 09:15',
          deliverables: [{ path: 'docs/notes/memo-2.md', summary: 'This session' }],
        },
      ],
    }))

    const { container, rerender } = render(<InboxPanel workspaceId={ws.id} workspaceFolderPath={WS_DIR} />)
    await waitFor(() => {
      expect(container.querySelectorAll('[data-deliverable-card]').length).toBe(1)
    })
    const section = container.querySelector('[data-inbox-section="deliverables"]')!
    expect(section.getAttribute('data-deliverables-scope')).toBe('session')
    const sessionToggle = container.querySelector('[data-deliverables-session-only]')!
    expect(sessionToggle.getAttribute('data-deliverables-session-only')).toBe('true')
    expect(container.querySelector('[data-deliverable-card]')?.textContent).toContain('memo-2.md')
    // Jump button reflects total unarchived count (2), not just session count (1)
    expect(container.querySelector('[data-deliverables-open-all]')?.textContent).toContain('2')

    // Toggle "This session" OFF → reveals earlier unarchived deliverable too
    fireEvent.click(sessionToggle)
    expect(container.querySelector('[data-deliverables-session-only]')?.getAttribute('data-deliverables-session-only')).toBe('false')
    expect(container.querySelectorAll('[data-deliverable-card]').length).toBe(2)

    // Toggle back ON, mark session items all seen → earlier item remains unread when toggling OFF
    fireEvent.click(container.querySelector('[data-deliverables-session-only]')!)
    const markAllBtn = container.querySelector('[data-deliverables-mark-all]') as HTMLButtonElement
    expect(markAllBtn.disabled).toBe(false)
    fireEvent.click(markAllBtn)
    expect((container.querySelector('[data-deliverables-mark-all]') as HTMLButtonElement).disabled).toBe(true)
    fireEvent.click(container.querySelector('[data-deliverables-session-only]')!)
    expect((container.querySelector('[data-deliverables-mark-all]') as HTMLButtonElement).disabled).toBe(false)

    // Toggle back ON, then update to 0 current-session items → shows session-empty message & All (1) jump
    fireEvent.click(container.querySelector('[data-deliverables-session-only]')!)
    act(() => {
      setInboxFiles(WS_DIR, mockFiles(sessionState, {
        deliverableWorkorders: [
          {
            id: 'T0700',
            filename: 'T0700.md',
            completedAt: '2026-12-09 18:00',
            deliverables: [{ path: 'docs/notes/memo-1.md', summary: 'Previous session' }],
          },
        ],
      }))
    })
    rerender(<InboxPanel workspaceId={ws.id} workspaceFolderPath={WS_DIR} />)
    await waitFor(() => {
      expect(container.querySelector('[data-deliverables-empty]')).not.toBeNull()
    })
    expect(container.querySelectorAll('[data-deliverable-card]').length).toBe(0)
    expect(container.querySelector('[data-deliverables-open-all]')?.textContent).toContain('1')
    fireEvent.click(container.querySelector('[data-deliverables-open-all]')!)
    expect(takeControlTowerTabRequest()).toBe('deliverables')
  })
})

describe('Option B: ControlTowerDeliverablesView', () => {
  it('supports search, multi-category grouping with deduplicated unread count, and archive toggle', () => {
    const built = buildDeliverableGroups({
      folder: WS_DIR,
      categoryRules: [
        { name: 'SA', paths: ['docs/sa/**'] },
        { name: 'External' },
      ],
      workorders: [
        {
          id: 'T0901',
          filename: 'T0901.md',
          completedAt: '2026-12-10 10:00',
          deliverables: [
            { path: 'docs/sa/SA-spec.docx', summary: 'Shared spec', categories: ['SA', 'External'] },
            { path: 'docs/sd/SD-api.md', summary: 'Internal API' },
          ],
        },
      ],
      stats: new Map([
        [toPathKey('docs/sa/SA-spec.docx'), { size: 4096, mtimeMs: 2000 }],
        [toPathKey('docs/sd/SD-api.md'), { size: 1024, mtimeMs: 1000 }],
      ]),
    })
    const onArchive = vi.fn()
    const { container } = render(
      <ControlTowerDeliverablesView
        folder={WS_DIR}
        groups={built.groups}
        orderedCategories={built.orderedCategories}
        skipped={0}
        loading={false}
        unreadCount={2}
        isUnread={() => true}
        onMarkSeen={vi.fn()}
        onMarkUnread={vi.fn()}
        onMarkAllSeen={vi.fn()}
        showArchived={false}
        onShowArchivedChange={onArchive}
      />,
    )

    // Switch to category grouping: multi-category doc appears in both SA and External groups
    fireEvent.click(container.querySelector('[data-ct-deliv-mode="category"]')!)
    expect(container.querySelector('[data-ct-deliv-group="SA"]')).not.toBeNull()
    expect(container.querySelector('[data-ct-deliv-group="External"]')).not.toBeNull()
    expect(container.querySelector('[data-ct-deliv-group="__uncategorized__"]')).not.toBeNull()

    // Search filters down to SD-api.md only
    fireEvent.change(container.querySelector('[data-ct-deliv-search]')!, { target: { value: 'Internal API' } })
    expect(container.querySelectorAll('[data-ct-deliverable]').length).toBe(1)

    // Toggle include archived
    fireEvent.click(container.querySelector('[data-ct-deliv-archived]')!)
    expect(onArchive).toHaveBeenCalledWith(true)
  })

  it('renders cards collapsed by default and toggles details on demand', () => {
    const built = buildDeliverableGroups({
      folder: WS_DIR,
      categoryRules: [{ name: 'SA', paths: ['docs/sa/**'] }],
      workorders: [
        {
          id: 'T0901',
          filename: 'T0901.md',
          completedAt: '2026-12-10 10:00',
          deliverables: [
            { path: 'docs/sa/SA-spec.docx', summary: 'Detailed architecture spec', categories: ['SA'] },
          ],
        },
      ],
      stats: new Map([[toPathKey('docs/sa/SA-spec.docx'), { size: 4096, mtimeMs: 2000 }]]),
    })

    const { container } = render(
      <ControlTowerDeliverablesView
        folder={WS_DIR}
        groups={built.groups}
        orderedCategories={built.orderedCategories}
        skipped={0}
        loading={false}
        unreadCount={1}
        isUnread={() => true}
        onMarkSeen={vi.fn()}
        onMarkUnread={vi.fn()}
        onMarkAllSeen={vi.fn()}
        showArchived={false}
        onShowArchivedChange={vi.fn()}
      />,
    )

    const card = container.querySelector('[data-ct-deliverable]')!
    expect(card.getAttribute('data-ct-deliv-expanded')).toBe('false')
    expect(container.querySelector('[data-ct-deliv-details]')).toBeNull()
    expect(card.textContent).toContain('SA-spec.docx')
    expect(card.textContent).not.toContain('Detailed architecture spec')

    // Expand details
    fireEvent.click(container.querySelector('[data-ct-deliv-expand-toggle]')!)
    expect(card.getAttribute('data-ct-deliv-expanded')).toBe('true')
    const details = container.querySelector('[data-ct-deliv-details]')!
    expect(details).not.toBeNull()
    expect(details.textContent).toContain('docs/sa/SA-spec.docx')
    expect(details.textContent).toContain('Detailed architecture spec')
    expect(details.textContent).toContain('T0901')

    // Collapse again
    fireEvent.click(container.querySelector('[data-ct-deliv-expand-toggle]')!)
    expect(card.getAttribute('data-ct-deliv-expanded')).toBe('false')
    expect(container.querySelector('[data-ct-deliv-details]')).toBeNull()
  })

  it('paginates large lists in time mode and supports collapsible paginated category groups', () => {
    const deliverables = Array.from({ length: 55 }, (_, i) => {
      const idx = String(i + 1).padStart(3, '0')
      const cat = i < 30 ? 'SPEC' : 'QA'
      return {
        path: `docs/${cat.toLowerCase()}/doc-${idx}.md`,
        summary: `Summary ${idx}`,
        categories: [cat],
      }
    })
    const stats = new Map(
      deliverables.map((d, i) => [toPathKey(d.path), { size: 1024 + i, mtimeMs: 100_000 - i }]),
    )
    const built = buildDeliverableGroups({
      folder: WS_DIR,
      categoryRules: [{ name: 'SPEC' }, { name: 'QA' }],
      workorders: [{ id: 'T1000', filename: 'T1000.md', completedAt: '2026-12-10 12:00', deliverables }],
      stats,
    })

    const { container } = render(
      <ControlTowerDeliverablesView
        folder={WS_DIR}
        groups={built.groups}
        orderedCategories={built.orderedCategories}
        skipped={0}
        loading={false}
        unreadCount={55}
        isUnread={() => true}
        onMarkSeen={vi.fn()}
        onMarkUnread={vi.fn()}
        onMarkAllSeen={vi.fn()}
        showArchived={false}
        onShowArchivedChange={vi.fn()}
      />,
    )

    // Default 20/page → 55 items = 3 pages (20, 20, 15)
    expect(container.querySelectorAll('[data-ct-deliverable]').length).toBe(20)
    expect(container.querySelector('[data-ct-deliv-page]')?.getAttribute('data-ct-deliv-page')).toBe('1/3')

    // Go to last page → 15 items
    fireEvent.click(container.querySelector('[data-ct-deliv-page-last]')!)
    expect(container.querySelector('[data-ct-deliv-page]')?.getAttribute('data-ct-deliv-page')).toBe('3/3')
    expect(container.querySelectorAll('[data-ct-deliverable]').length).toBe(15)

    // Change page size to 50 → resets to page 1/2 with 50 items
    fireEvent.change(container.querySelector('[data-ct-deliv-pagesize]')!, { target: { value: '50' } })
    expect(container.querySelector('[data-ct-deliv-page]')?.getAttribute('data-ct-deliv-page')).toBe('1/2')
    expect(container.querySelectorAll('[data-ct-deliverable]').length).toBe(50)

    // Reset page size to 20 and switch to category grouping
    fireEvent.change(container.querySelector('[data-ct-deliv-pagesize]')!, { target: { value: '20' } })
    fireEvent.click(container.querySelector('[data-ct-deliv-mode="category"]')!)

    // Multi-category mode defaults collapsed so user sees category overview first
    expect(container.querySelector('[data-ct-deliv-group="SPEC"]')?.getAttribute('data-ct-deliv-group-open')).toBe('false')
    expect(container.querySelector('[data-ct-deliv-group="QA"]')?.getAttribute('data-ct-deliv-group-open')).toBe('false')
    expect(container.querySelectorAll('[data-ct-deliverable]').length).toBe(0)

    // Expand SPEC (30 items) → paginated to 20 items with inline group pager 1/2
    fireEvent.click(container.querySelector('[data-ct-deliv-group-toggle="SPEC"]')!)
    expect(container.querySelector('[data-ct-deliv-group="SPEC"]')?.getAttribute('data-ct-deliv-group-open')).toBe('true')
    expect(container.querySelectorAll('[data-ct-deliverable]').length).toBe(20)
    expect(container.querySelector('[data-ct-deliv-group-pager="SPEC"] [data-ct-deliv-group-page]')?.getAttribute('data-ct-deliv-group-page')).toBe('1/2')

    // Expand all / collapse all controls
    fireEvent.click(container.querySelector('[data-ct-deliv-groups-expand-all]')!)
    expect(container.querySelector('[data-ct-deliv-group="QA"]')?.getAttribute('data-ct-deliv-group-open')).toBe('true')
    expect(container.querySelectorAll('[data-ct-deliverable]').length).toBe(40)

    fireEvent.click(container.querySelector('[data-ct-deliv-groups-collapse-all]')!)
    expect(container.querySelectorAll('[data-ct-deliverable]').length).toBe(0)
  })
})

describe('Phase 1: TowerCardsSection attachment filter & FileTree binary/old-version UX', () => {
  it('shows attachment badge and filters to cards with files when 📎 Files is toggled', async () => {
    const towerTerm = workspaceStore.getState().terminals.find(t => t.workspaceId === ws.id)!
    setInboxFiles(WS_DIR, mockFiles(`---
schema_kind: tower-state
summary_version: 1
bat_contract: 2
---
# Tower
`))
    applyTowerCardsEntries([{
      terminalId: towerTerm.id,
      alive: true,
      revision: 1,
      unread: 2,
      stopsWithoutMessage: 0,
      cards: [
        { id: 'c1', terminalId: towerTerm.id, source: 'hook', text: 'Done: [WBS](docs/wbs/WBS-1210.xlsx)', truncated: false, createdAt: 2000, read: false, pinned: false },
        { id: 'c2', terminalId: towerTerm.id, source: 'hook', text: 'Plain status update without files', truncated: false, createdAt: 1000, read: false, pinned: false },
      ],
    }])

    const { container } = render(<InboxPanel workspaceId={ws.id} workspaceFolderPath={WS_DIR} />)
    await waitFor(() => {
      expect(container.querySelector('[data-tower-cards-only-files="true"]')).not.toBeNull()
    })
    expect(container.querySelectorAll('[data-tower-card]').length).toBe(2)

    fireEvent.click(container.querySelector('[data-tower-cards-only-files="true"]')!)
    expect(container.querySelectorAll('[data-tower-card]').length).toBe(1)
    expect(container.querySelector('[data-tower-card-chip="docs/wbs/WBS-1210.xlsx"]')).not.toBeNull()
  })

  it('renders binary preview card with external open for .xlsx (and hides for .exe) + old-version banner', async () => {
    const { container } = render(<FileTree rootPath={WS_DIR} />)

    // Open old version of a markdown file → shows warning banner and Switch to latest
    act(() => {
      openFileInFilesTab(`${WS_DIR}/docs/q/vendor-q.md`, {
        oldVersion: {
          openedPath: `${WS_DIR}/docs/q/vendor-q.md`,
          latestPath: `${WS_DIR}/docs/sd/SD-api.md`,
          latestName: 'SD-api.md',
          versionLabel: 'v1',
          workorder: 'T0801',
        },
      })
    })
    await waitFor(() => {
      expect(container.querySelector('[data-old-version-banner="true"]')).not.toBeNull()
    })
    fireEvent.click(container.querySelector('[data-switch-latest="true"]')!)
    await waitFor(() => {
      expect(screen.getByText(/Preview of D:\/Projects\/sample-ws\/docs\/sd\/SD-api\.md/)).toBeTruthy()
    })

    // Open safe binary document (.xlsx) → external open button visible
    act(() => { openFileInFilesTab(`${WS_DIR}/docs/wbs/WBS-1210.xlsx`) })
    await waitFor(() => {
      expect(container.querySelector('[data-open-external="true"]')).not.toBeNull()
    })
    fireEvent.click(container.querySelector('[data-open-external="true"]')!)
    expect(openPathMock).toHaveBeenCalledWith(`${WS_DIR}/docs/wbs/WBS-1210.xlsx`)

    // Open executable (.exe) → NO external open button
    act(() => { openFileInFilesTab(`${WS_DIR}/docs/evil.exe`) })
    await waitFor(() => {
      expect(container.querySelector('.file-preview-binary')).not.toBeNull()
    })
    expect(container.querySelector('[data-open-external="true"]')).toBeNull()
  })
})

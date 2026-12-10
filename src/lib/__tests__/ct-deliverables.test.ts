/**
 * Unit tests for Deliverables core (`src/lib/ct-deliverables.ts`),
 * safe external opening (`src/lib/deliverable-open.ts`),
 * and seen-state persistence (`src/stores/deliverables-seen-store.ts`).
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  buildDeliverableGroups,
  filterSessionDeliverables,
  findDeliverableBacklinks,
  matchDeliverableGlob,
  parseDeliverableCategoriesYaml,
  parseDeliverableSpecs,
  parseTowerSessionStartMs,
  resolveDeliverableRelPath,
  resolveLinkedDeliverable,
} from '../ct-deliverables'
import {
  canOpenExternally,
  deliverableFileBadge,
  isBinaryDocument,
  openDeliverableExternally,
  openDeliverableFolder,
} from '../deliverable-open'
import {
  SEEN_MAX_ENTRIES,
  isDeliverableUnread,
  markAllDeliverablesSeen,
  markDeliverableSeen,
  markDeliverableUnread,
  resetDeliverablesSeenStore,
} from '../../stores/deliverables-seen-store'
import { parseWorkOrder } from '../../types/control-tower'
import { parseTowerState, parseTowerStateInbox } from '../ct-tower-overview'
import { INBOX_FEATURES } from '../tower-inbox'
import { toPathKey } from '../../utils/filePathKey'

const WS = 'D:/Projects/sample-repo'

describe('ct-deliverables: parsing & glob matching', () => {
  it('parses workorder deliverables shorthand strings and full objects with error isolation', () => {
    const { items, skipped } = parseDeliverableSpecs([
      'docs/wbs/WBS.xlsx',
      {
        path: 'docs/sa/SA-spec-v2.docx',
        summary: 'Updated API spec',
        categories: ['SA 文件', '對外文件', 'SA 文件'],
        series: 'sa-spec',
        version: 'v2',
        unknown_future_field: 123,
      },
      { summary: 'missing path' },
      '',
      42,
    ])
    expect(skipped).toBe(3)
    expect(items).toEqual([
      { path: 'docs/wbs/WBS.xlsx' },
      {
        path: 'docs/sa/SA-spec-v2.docx',
        summary: 'Updated API spec',
        categories: ['SA 文件', '對外文件'],
        series: 'sa-spec',
        version: 'v2',
      },
    ])
  })

  it('parses deliverable_categories from flat and control-tower nested YAML', () => {
    const flat = parseDeliverableCategoriesYaml(`
deliverable_categories:
  - name: SA 文件
    paths:
      - "docs/sa/**"
  - "對外問題"
`)
    expect(flat).toEqual([
      { name: 'SA 文件', paths: ['docs/sa/**'] },
      { name: '對外問題' },
    ])

    const nested = parseDeliverableCategoriesYaml(`
control-tower:
  deliverable_categories:
    - name: SD 文件
      paths: ["docs/sd/*.md"]
`)
    expect(nested).toEqual([{ name: 'SD 文件', paths: ['docs/sd/*.md'] }])
    expect(parseDeliverableCategoriesYaml(':::invalid:::')).toEqual([])
  })

  it('matches globs with **, *, and ? case-insensitively', () => {
    expect(matchDeliverableGlob('docs/sa/2026/Spec.docx', 'docs/sa/**')).toBe(true)
    expect(matchDeliverableGlob('docs/sa/Spec.docx', 'docs/sa/*.docx')).toBe(true)
    expect(matchDeliverableGlob('docs/sd/Spec.docx', 'docs/sa/**')).toBe(false)
    expect(matchDeliverableGlob('docs/WBS-v1.xlsx', 'docs/wbs-v?.xlsx')).toBe(true)
  })

  it('rejects _ct-workorders/ and workspace-escaping paths', () => {
    expect(resolveDeliverableRelPath(WS, '_ct-workorders/T0100.md')).toBeNull()
    expect(resolveDeliverableRelPath(WS, '../secret.xlsx')).toBeNull()
    expect(resolveDeliverableRelPath(WS, 'C:/Windows/System32/cmd.exe')).toBeNull()
    expect(resolveDeliverableRelPath(WS, 'docs/中文/盤點表.xlsx')).toBe('docs/中文/盤點表.xlsx')
    expect(resolveDeliverableRelPath(WS, 'D:/Projects/sample-repo/docs/a.pdf')).toBe('docs/a.pdf')
  })

  it('parses workorder frontmatter deliverables without affecting existing fields', () => {
    const wo = parseWorkOrder('T0821-wbs.md', `---
schema_version: 1
schema_kind: workorder
id: T0821
status: DONE
created_at: 2026-12-09 10:00
completed_at: 2026-12-09 12:30
deliverables:
  - path: docs/wbs/WBS-1209.xlsx
    summary: Weekly WBS check
    series: wbs
    version: "12-09"
    categories: ["WBS 盤點"]
---
# WBS Inventory
`)
    expect(wo.id).toBe('T0821')
    expect(wo.deliverables).toHaveLength(1)
    expect(wo.deliverables?.[0].series).toBe('wbs')
  })

  it('keeps INBOX_FEATURES fixed while opting into _tower-state.md deliverables only when declared', () => {
    expect(INBOX_FEATURES).toEqual(['recommended', 'dismiss', 'multi'])

    const withoutFlag = parseTowerStateInbox(`---
summary_version: 1
schema_kind: tower-state
bat_contract: 2
deliverables:
  - path: docs/draft.md
---`)
    expect(withoutFlag?.deliverables).toBeUndefined()

    const withFlag = parseTowerStateInbox(`---
summary_version: 1
schema_kind: tower-state
bat_contract: 2
inbox_features: [dismiss, deliverables]
deliverables:
  - path: docs/draft.md
    summary: Draft memo
    ref: T0900
    created_at: 2026-12-10 08:00
user_actions:
  - id: A-1
    title: Send draft
    deliverable: draft-series
    file: docs/draft.md
---`)
    expect(withFlag?.deliverables).toHaveLength(1)
    expect(withFlag?.deliverables?.[0].ref).toBe('T0900')
    expect(withFlag?.actions[0].deliverable).toBe('draft-series')
    expect(withFlag?.actions[0].file).toBe('docs/draft.md')
  })
})

describe('ct-deliverables: grouping, categories, and backlinks', () => {
  it('groups multi-file series, in-place overwrites, and keeps unlinked files separate', () => {
    const result = buildDeliverableGroups({
      folder: WS,
      categoryRules: [
        { name: 'SA 文件', paths: ['docs/sa/**'] },
        { name: 'WBS 盤點', paths: ['docs/wbs/**'] },
      ],
      workorders: [
        {
          id: 'T0801',
          filename: 'T0801.md',
          completedAt: '2026-12-01 09:00',
          deliverables: [
            { path: 'docs/wbs/WBS-1201.xlsx', series: 'wbs', version: '12-01', summary: 'Old WBS' },
            { path: 'docs/sa/SA.docx', summary: 'First draft', categories: ['SA 文件', '對外文件'] },
          ],
        },
        {
          id: 'T0820',
          filename: 'T0820.md',
          completedAt: '2026-12-10 09:00',
          deliverables: [
            { path: 'docs/wbs/WBS-1210.xlsx', series: 'wbs', version: '12-10', summary: 'Latest WBS' },
            { path: 'docs/sa/SA.docx', summary: 'Revised draft', categories: ['SA 文件', '對外文件'] },
            { path: 'docs/notes/misc-1210.md', summary: 'No series' },
          ],
        },
      ],
    })

    expect(result.groups).toHaveLength(3)
    const wbs = result.groups.find(g => g.series === 'wbs')!
    expect(wbs.versionMode).toBe('multi-file')
    expect(wbs.latest.relPath).toBe('docs/wbs/WBS-1210.xlsx')
    expect(wbs.versions).toHaveLength(2)
    expect(wbs.categories).toEqual(['WBS 盤點'])

    const sa = result.groups.find(g => g.latest.relPath === 'docs/sa/SA.docx')!
    expect(sa.versionMode).toBe('in-place')
    expect(sa.versions).toHaveLength(2)
    expect(sa.categories).toEqual(['SA 文件', '對外文件'])

    const misc = result.groups.find(g => g.latest.relPath === 'docs/notes/misc-1210.md')!
    expect(misc.versionMode).toBe('single')
    expect(misc.categories).toEqual([])

    // Category ordering: project config order first, then ad-hoc alphabetically
    expect(result.orderedCategories).toEqual(['SA 文件', 'WBS 盤點', '對外文件'])
  })

  it('filters out missing files when stats map marks them null', () => {
    const stats = new Map([
      [toPathKey('docs/exists.xlsx'), { size: 1024, mtimeMs: 1_700_000_000_000 }],
      [toPathKey('docs/deleted.xlsx'), null],
    ])
    const res = buildDeliverableGroups({
      folder: WS,
      workorders: [
        {
          id: 'T01',
          filename: 'T01.md',
          deliverables: [{ path: 'docs/exists.xlsx' }, { path: 'docs/deleted.xlsx' }],
        },
      ],
      stats,
    })
    expect(res.groups.map(g => g.latest.relPath)).toEqual(['docs/exists.xlsx'])
    expect(res.groups[0].latest.size).toBe(1024)
  })

  it('resolves optional action/reminder links and reverse backlinks by series or file path', () => {
    const { groups } = buildDeliverableGroups({
      folder: WS,
      workorders: [
        {
          id: 'T0810',
          filename: 'T0810.md',
          deliverables: [{ path: 'docs/vendor-q-v2.docx', series: 'vendor-q', version: 'v2' }],
        },
      ],
    })
    const actions = [
      { id: 'A-1', title: 'Send to vendor', deliverable: 'vendor-q' },
      { id: 'A-2', title: 'Unrelated action' },
    ]
    const reminders = [
      { id: 'R-1', title: 'Follow up reply', dueAt: '2026-12-12 09:00', due: Date.parse('2026-12-12T09:00:00'), file: 'docs/vendor-q-v2.docx' },
    ]

    expect(resolveLinkedDeliverable(actions[0], groups, WS)?.series).toBe('vendor-q')
    expect(resolveLinkedDeliverable(reminders[0], groups, WS)?.series).toBe('vendor-q')
    expect(resolveLinkedDeliverable(actions[1], groups, WS)).toBeNull()

    const backlinks = findDeliverableBacklinks(groups[0], actions, reminders, WS)
    expect(backlinks.actions.map(a => a.id)).toEqual(['A-1'])
    expect(backlinks.reminders.map(r => r.id)).toEqual(['R-1'])
  })
})

describe('deliverable-open: strict whitelist & remote guard', () => {
  const openPath = vi.fn(async () => '')
  const showItemInFolder = vi.fn(async () => true)

  beforeEach(() => {
    openPath.mockClear()
    showItemInFolder.mockClear()
    ;(window as unknown as { electronAPI: unknown }).electronAPI = {
      shell: { openPath, showItemInFolder },
    }
  })

  afterEach(() => {
    delete (window as unknown as { electronAPI?: unknown }).electronAPI
  })

  it('allows safe document/image extensions and rejects executables, scripts, and macro-enabled office files', () => {
    for (const ok of ['a.xlsx', 'b.docx', 'c.pptx', 'd.pdf', 'e.csv', 'f.png', 'g.SVG']) {
      expect(canOpenExternally(ok)).toBe(true)
    }
    for (const bad of ['run.exe', 'go.bat', 'fix.cmd', 'p.ps1', 's.sh', 'macro.xlsm', 'macro.docm', 'macro.pptm', 'x.js', 'page.html', 'README.md']) {
      expect(canOpenExternally(bad)).toBe(false)
    }
    expect(isBinaryDocument('report.xlsx')).toBe(true)
    expect(isBinaryDocument('notes.md')).toBe(false)
    expect(deliverableFileBadge('WBS.xlsx').kind).toBe('xlsx')
  })

  it('never calls shell.openPath on remote windows or disallowed extensions', () => {
    expect(openDeliverableExternally('D:/repo/a.xlsx', false)).toBe(true)
    expect(openPath).toHaveBeenCalledWith('D:/repo/a.xlsx')

    openPath.mockClear()
    expect(openDeliverableExternally('D:/repo/a.xlsx', true)).toBe(false)
    expect(openDeliverableExternally('D:/repo/evil.exe', false)).toBe(false)
    expect(openDeliverableExternally('D:/repo/macro.xlsm', false)).toBe(false)
    expect(openPath).not.toHaveBeenCalled()

    expect(openDeliverableFolder('D:/repo/a.xlsx', true)).toBe(false)
    expect(openPath).not.toHaveBeenCalled()
    expect(openDeliverableFolder('D:/repo/a.xlsx', false)).toBe(true)
    expect(openPath).toHaveBeenCalledWith('D:/repo')
  })
})

describe('deliverables-seen-store: version/mtime auto-re-unread & entry cap', () => {
  beforeEach(() => {
    localStorage.clear()
    resetDeliverablesSeenStore()
  })

  it('tracks seen state and automatically marks unread again on newer version or higher mtime', () => {
    const mkGroup = (relPath: string, mtimeMs: number) => buildDeliverableGroups({
      folder: WS,
      workorders: [{ id: 'T1', filename: 'T1.md', deliverables: [{ path: relPath, series: 'wbs' }] }],
      stats: new Map([[toPathKey(relPath), { size: 100, mtimeMs }]]),
    }).groups[0]

    const v1 = mkGroup('docs/WBS-v1.xlsx', 1000)
    expect(isDeliverableUnread(WS, v1)).toBe(true)

    markDeliverableSeen(WS, v1)
    expect(isDeliverableUnread(WS, v1)).toBe(false)

    // In-place overwrite with newer mtime → unread again
    const v1Overwritten = mkGroup('docs/WBS-v1.xlsx', 2000)
    expect(isDeliverableUnread(WS, v1Overwritten)).toBe(true)

    markDeliverableSeen(WS, v1Overwritten)
    expect(isDeliverableUnread(WS, v1Overwritten)).toBe(false)

    // Newer file in same series → unread again
    const v2 = mkGroup('docs/WBS-v2.xlsx', 2000)
    expect(isDeliverableUnread(WS, v2)).toBe(true)

    markDeliverableSeen(WS, v2)
    markDeliverableUnread(WS, v2)
    expect(isDeliverableUnread(WS, v2)).toBe(true)
  })

  it('caps stored entries at SEEN_MAX_ENTRIES', () => {
    const groups = Array.from({ length: SEEN_MAX_ENTRIES + 15 }, (_, i) => buildDeliverableGroups({
      folder: WS,
      workorders: [{ id: `T${i}`, filename: `T${i}.md`, deliverables: [{ path: `docs/f-${i}.md` }] }],
      stats: new Map([[toPathKey(`docs/f-${i}.md`), { size: 10, mtimeMs: 1000 + i }]]),
    }).groups[0])

    markAllDeliverablesSeen(WS, groups)
    const raw = Object.keys(localStorage).map(k => localStorage.getItem(k)).find(Boolean)!
    const parsed = JSON.parse(raw) as Record<string, unknown>
    expect(Object.keys(parsed).length).toBeLessThanOrEqual(SEEN_MAX_ENTRIES)
  })
})

describe('Option A session scoping: parseTowerSessionStartMs & filterSessionDeliverables', () => {
  it('prefers explicit session_started_at, falls back to leading timestamp in session text, else null', () => {
    const parsedState = parseTowerState(`---
schema_kind: tower-state
summary_version: 1
session_started_at: "2026-12-10T09:00:00+08:00"
session: "2026-12-09 11:32 earlier text"
---
# Tower
`)
    expect(parsedState.kind).toBe('summary')
    if (parsedState.kind === 'summary') {
      expect(parsedState.summary.sessionStartedAt).toBe('2026-12-10T09:00:00+08:00')
      expect(parseTowerSessionStartMs(parsedState.summary.sessionStartedAt, parsedState.summary.session))
        .toBe(Date.parse('2026-12-10T09:00:00+08:00'))
    }

    // Fallback to existing CT `session` text format
    const fromSession = parseTowerSessionStartMs(undefined, '2026-12-09 11:32 第一百五十六 session：測試')
    expect(fromSession).toBe(new Date(2026, 11, 9, 11, 32, 0, 0).getTime())

    expect(parseTowerSessionStartMs(undefined, 'Session without timestamp')).toBeNull()
    expect(parseTowerSessionStartMs(undefined, undefined)).toBeNull()
  })

  it('filters groups to current session while keeping timeless tower-state items and graceful null fallback', () => {
    const built = buildDeliverableGroups({
      folder: WS,
      stateDeliverables: [
        { path: 'docs/handoff/live-draft.md', summary: 'No timestamp, from tower-state' },
      ],
      workorders: [
        {
          id: 'T1400',
          filename: 'T1400.md',
          completedAt: '2026-12-09 15:00',
          deliverables: [
            { path: 'docs/old/report.md', summary: 'Old session only' },
            { path: 'docs/wbs/WBS-v1.xlsx', series: 'wbs', version: 'v1' },
          ],
        },
        {
          id: 'T1410',
          filename: 'T1410.md',
          completedAt: '2026-12-10 09:30',
          deliverables: [
            { path: 'docs/wbs/WBS-v2.xlsx', series: 'wbs', version: 'v2' },
            { path: 'docs/sa/SA-new.md', summary: 'Current session' },
          ],
        },
      ],
    })

    // Null sessionStartMs → graceful fallback returns all groups
    expect(filterSessionDeliverables(built.groups, null).length).toBe(4)

    // Session started 2026-12-10 09:00 → excludes T1400 old report, keeps WBS (updated in T1410), SA-new, and timeless tower-state draft
    const sessionStart = parseTowerSessionStartMs(undefined, '2026-12-10 09:00 session 158')!
    const scoped = filterSessionDeliverables(built.groups, sessionStart)
    const names = scoped.map(g => g.latest.name).sort()
    expect(names).toEqual(['SA-new.md', 'WBS-v2.xlsx', 'live-draft.md'])
  })
})

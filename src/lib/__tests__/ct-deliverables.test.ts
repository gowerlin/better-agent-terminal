/**
 * PLAN-075 / T1113: the work orders' 產出文件 (CT 6.10.0 frontmatter `deliverables`).
 *
 * - CT 6.10.0's four example work orders (copies in `src/types/__tests__/fixtures/ct-deliverables-v6100/`, T1117):
 *   mapping and shorthand forms read the same paths and share the spreadsheet's `series`; `deliverables: []` is
 *   nothing; file names containing `..` read
 * - path rules: `_ct-workorders/research/` allowed, the rest of `_ct-workorders/` refused; a `..` segment, `~`,
 *   drive, UNC, leading `/`, backslash refused
 * - ≤ 20 items per work order; over-long summary / version / categories truncated, over-long path skipped
 * - `series` case-insensitive; time = `completed_at`, else `created_at`; `category` is not an alias
 * - `fs:stat` targets capped, newest first; an unchecked path is never shown
 */
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { parseWorkOrder } from '../../types/control-tower'
import {
  DELIVERABLES_PER_ORDER_MAX,
  DELIVERABLES_STAT_MAX,
  buildDeliverableGroups,
  collectDeliverables,
  deliverableCategories,
  deliverableRelPath,
  deliverableStatTargets,
  deliverableWorkorderRelPath,
  parseDeliverables,
  type DeliverableOrder,
  type DeliverableStat,
} from '../ct-deliverables'
import { pathParentDir } from '../file-preview-open'

const FIXTURES = join(__dirname, '..', '..', 'types', '__tests__', 'fixtures', 'ct-deliverables-v6100')
const fixture = (name: string) => readFileSync(join(FIXTURES, name), 'utf-8')
const WS = '/ws'

function order(id: string, deliverables: unknown, extra: Partial<DeliverableOrder> = {}): DeliverableOrder {
  const parsed = parseDeliverables(deliverables)
  return { id, filename: `${id}-x.md`, completedAt: '2026-12-10T10:00:00+08:00', deliverables: parsed.items, skipped: parsed.skipped, ...extra }
}

function allExist(orders: DeliverableOrder[], at = 1000): Map<string, DeliverableStat | null> {
  const { entries } = collectDeliverables(WS, orders)
  return new Map(entries.map(e => [e.pathKey, { size: 10, mtimeMs: at }]))
}

describe('CT 6.10.0 example work orders', () => {
  it('reads the mapping form with every field', () => {
    const wo = parseWorkOrder('T0123-example-wbs-inventory.md', fixture('workorder-deliverables.md'))
    expect(wo.deliverables).toEqual([
      { path: 'docs/wbs/WBS-盤點-2026-12-10.xlsx', summary: '整體進度與驗證結果', categories: ['WBS 盤點'], series: 'wbs-inventory', version: '12-10' },
      { path: '_ct-workorders/research/T0123-example-report.md', summary: '研究報告：方案比較與建議', categories: ['研究報告'] },
    ])
    expect(wo.deliverablesSkipped).toBeUndefined()
  })

  it('reads the shorthand example as the same paths (spreadsheet keeps its series, report is a plain string)', () => {
    const mapping = parseWorkOrder('T0123-a.md', fixture('workorder-deliverables.md'))
    const shorthand = parseWorkOrder('T0124-b.md', fixture('workorder-deliverables-shorthand.md'))
    expect(shorthand.deliverables?.map(d => d.path)).toEqual(mapping.deliverables?.map(d => d.path))
    expect(shorthand.deliverables).toEqual([
      { path: 'docs/wbs/WBS-盤點-2026-12-10.xlsx', series: 'wbs-inventory' },
      { path: '_ct-workorders/research/T0123-example-report.md' },
    ])
    expect(shorthand.deliverablesSkipped).toBeUndefined()
    const rels = (shorthand.deliverables ?? []).map(d => deliverableRelPath(WS, d.path))
    expect(rels).toEqual(['docs/wbs/WBS-盤點-2026-12-10.xlsx', '_ct-workorders/research/T0123-example-report.md'])
  })

  it('groups the spreadsheet of both examples into one card through the shared series', () => {
    const mapping = parseWorkOrder('T0123-a.md', fixture('workorder-deliverables.md'))
    const shorthand = parseWorkOrder('T0124-b.md', fixture('workorder-deliverables-shorthand.md'))
    const orders = [mapping, shorthand].map(wo => ({ ...wo, deliverables: wo.deliverables ?? [] }))
    const groups = buildDeliverableGroups(collectDeliverables(WS, orders).entries, allExist(orders))
    const sheet = groups.filter(g => g.versions.some(v => v.relPath === 'docs/wbs/WBS-盤點-2026-12-10.xlsx'))
    expect(sheet).toHaveLength(1)
    expect(sheet[0].series).toBe('wbs-inventory')
  })

  it('reads file names that contain .. (only a whole .. segment is refused)', () => {
    const wo = parseWorkOrder('T0125-d.md', fixture('workorder-deliverables-dotname.md'))
    expect(wo.deliverables).toEqual([
      { path: 'docs/release/notes-v1..v2.md', summary: 'v1 到 v2 的差異說明' },
      { path: 'docs/a..b.md', summary: '檔名含兩個點' },
    ])
    expect(wo.deliverablesSkipped).toBeUndefined()
    const rels = (wo.deliverables ?? []).map(d => deliverableRelPath(WS, d.path))
    expect(rels).toEqual(['docs/release/notes-v1..v2.md', 'docs/a..b.md'])
  })

  it('treats deliverables: [] as no items and nothing skipped', () => {
    const wo = parseWorkOrder('T0901-c.md', fixture('workorder-deliverables-empty-list.md'))
    expect(wo.deliverables).toBeUndefined()
    expect(wo.deliverablesSkipped).toBeUndefined()
  })

  it('takes the time from completed_at, else created_at', () => {
    const wo = parseWorkOrder('T0123-a.md', fixture('workorder-deliverables.md'))
    const { entries } = collectDeliverables(WS, [{ ...wo, deliverables: wo.deliverables ?? [] }])
    expect(entries[0].timeRaw).toBe('2026-12-10T10:30:00+0800')
    const noCompleted = collectDeliverables(WS, [order('T1', ['docs/a.md'], { completedAt: undefined, createdAt: '2026-12-09T09:00:00+08:00' })])
    expect(noCompleted.entries[0].timeRaw).toBe('2026-12-09T09:00:00+08:00')
    // an unquoted YAML timestamp arrives as a Date
    const asDate = collectDeliverables(WS, [order('T2', ['docs/a.md'], { completedAt: new Date('2026-12-08T00:00:00Z') })])
    expect(asDate.entries[0].timeMs).toBe(Date.parse('2026-12-08T00:00:00Z'))
  })
})

describe('path rules', () => {
  it('allows _ct-workorders/research/** only', () => {
    expect(deliverableRelPath(WS, '_ct-workorders/research/T1-report.md')).toBe('_ct-workorders/research/T1-report.md')
    expect(deliverableRelPath(WS, '_ct-workorders/research/sub/x.pdf')).toBe('_ct-workorders/research/sub/x.pdf')
    expect(deliverableRelPath(WS, '_ct-workorders/T0901-x.md')).toBeNull()
    expect(deliverableRelPath(WS, '_ct-workorders/_tower-state.md')).toBeNull()
    expect(deliverableRelPath(WS, '_CT-Workorders/T0901-x.md')).toBeNull()
    expect(deliverableRelPath(WS, '_ct-workorders/research/')).toBeNull()
    expect(deliverableRelPath(WS, '_ct-workorders')).toBeNull()
  })

  it('refuses .., ~, drives, UNC, absolute paths and backslashes', () => {
    for (const bad of ['../secret.md', 'docs/../../x.md', '~/x.md', 'D:/ws/docs/a.md', 'C:docs/a.md', '//server/share/a.md', '\\\\server\\share\\a.md', '/ws/docs/a.md', 'docs\\a.md']) {
      expect(deliverableRelPath(WS, bad)).toBeNull()
      expect(parseDeliverables([bad]).skipped).toBe(1)
    }
    expect(deliverableRelPath(WS, 'https://example.com/a.md')).toBeNull()
    expect(deliverableRelPath(null, 'docs/a.md')).toBeNull()
    expect(deliverableRelPath(WS, './docs/a.md')).toBe('docs/a.md')
  })

  it('counts refused paths as skipped when collecting', () => {
    const result = collectDeliverables(WS, [order('T1', ['docs/a.md', '_ct-workorders/T1-x.md', 'https://x.example/a.md'])])
    expect(result.entries.map(e => e.relPath)).toEqual(['docs/a.md'])
    expect(result.skipped).toBe(2)
  })

  it('BUG-276 / T1120: a Windows root gives one separator; the seen key does not change', () => {
    const BS = String.fromCharCode(92)
    const orders = [order('T1', ['docs/sheets/T1116-數據.xlsx'])]
    const win = collectDeliverables(`D:${BS}ws`, orders).entries[0]
    expect(win.absPath).toBe(`D:${BS}ws${BS}docs${BS}sheets${BS}T1116-數據.xlsx`)
    expect(pathParentDir(win.absPath)).toBe(`D:${BS}ws${BS}docs${BS}sheets`)
    const posix = collectDeliverables(WS, orders).entries[0]
    expect(posix.absPath).toBe('/ws/docs/sheets/T1116-數據.xlsx')
    expect(win.pathKey).toBe(posix.pathKey)
    expect(win.relPath).toBe('docs/sheets/T1116-數據.xlsx')
  })
})

describe('parseDeliverables', () => {
  it('reads at most 20 items and counts the rest', () => {
    const list = Array.from({ length: 21 }, (_, i) => `docs/r-${i + 1}.md`)
    const { items, skipped } = parseDeliverables(list)
    expect(items).toHaveLength(DELIVERABLES_PER_ORDER_MAX)
    expect(items[19].path).toBe('docs/r-20.md')
    expect(skipped).toBe(1)
  })

  it('truncates over-long summary, version and categories; skips an over-long path', () => {
    const { items, skipped } = parseDeliverables([
      { path: 'docs/a.md', summary: '長'.repeat(400), version: 'v'.repeat(50), categories: ['分'.repeat(70), 'ok'] },
      { path: `docs/${'p'.repeat(500)}.md` },
    ])
    expect(skipped).toBe(1)
    expect(Array.from(items[0].summary ?? '')).toHaveLength(300)
    expect(items[0].summary?.endsWith('…')).toBe(true)
    expect(Array.from(items[0].version ?? '')).toHaveLength(40)
    expect(Array.from(items[0].categories?.[0] ?? '')).toHaveLength(60)
    expect(items[0].categories?.[1]).toBe('ok')
  })

  it('skips malformed items and counts them; a non-list counts once', () => {
    expect(parseDeliverables([42, null, { summary: 'no path' }, { path: '' }, ['x'], 'docs/ok.md'])).toEqual({ items: [{ path: 'docs/ok.md' }], skipped: 5 })
    expect(parseDeliverables('docs/a.md')).toEqual({ items: [], skipped: 1 })
    expect(parseDeliverables({ path: 'docs/a.md' })).toEqual({ items: [], skipped: 1 })
    expect(parseDeliverables(undefined)).toEqual({ items: [], skipped: 0 })
    expect(parseDeliverables(null)).toEqual({ items: [], skipped: 0 })
  })

  it('does not read category (singular) and ignores unknown keys', () => {
    const { items } = parseDeliverables([{ path: 'docs/a.md', category: '報告', ref: 'T1', created_at: 'x' }])
    expect(items).toEqual([{ path: 'docs/a.md' }])
  })

  it('accepts a single string as categories and lower-cases series', () => {
    const { items } = parseDeliverables([{ path: 'docs/a.md', categories: '報告', series: 'WBS-Inventory' }, { path: 'docs/b.md', series: 'has space' }])
    expect(items[0]).toMatchObject({ categories: ['報告'], series: 'wbs-inventory' })
    expect(items[1].series).toBeUndefined()
  })
})

describe('grouping', () => {
  it('folds a series across work orders case-insensitively into versions (multi-file)', () => {
    const orders = [
      order('T1', [{ path: 'docs/wbs-12-01.xlsx', series: 'WBS-Inventory', version: '12-01' }], { completedAt: '2026-12-01T10:00:00+08:00' }),
      order('T2', [{ path: 'docs/wbs-12-10.xlsx', series: 'wbs-inventory', version: '12-10' }], { completedAt: '2026-12-10T10:00:00+08:00' }),
    ]
    const { entries } = collectDeliverables(WS, orders)
    const groups = buildDeliverableGroups(entries, allExist(orders))
    expect(groups).toHaveLength(1)
    expect(groups[0]).toMatchObject({ key: 'series:wbs-inventory', mode: 'multi-file' })
    expect(groups[0].latest.relPath).toBe('docs/wbs-12-10.xlsx')
    expect(groups[0].versions.map(v => v.version)).toEqual(['12-10', '12-01'])
  })

  it('folds the same path listed by several orders (in-place)', () => {
    const orders = [
      order('T1', ['docs/report.md'], { completedAt: '2026-12-01T10:00:00+08:00' }),
      order('T2', [{ path: 'docs/report.md', summary: 'v2' }], { completedAt: '2026-12-05T10:00:00+08:00' }),
      order('T3', ['docs/other.md'], { completedAt: '2026-12-03T10:00:00+08:00' }),
    ]
    const groups = buildDeliverableGroups(collectDeliverables(WS, orders).entries, allExist(orders))
    expect(groups.map(g => [g.mode, g.latest.workorder])).toEqual([['in-place', 'T2'], ['single', 'T3']])
    expect(groups[0].latest.summary).toBe('v2')
  })

  it('shows only files whose stat found something; categories come from the work orders only', () => {
    const orders = [order('T1', [{ path: 'docs/a.md', categories: ['B'] }, { path: 'docs/missing.md', categories: ['A'] }])]
    const { entries } = collectDeliverables(WS, orders)
    const stats = new Map<string, DeliverableStat | null>([['docs/a.md', { size: 3, mtimeMs: 5 }], ['docs/missing.md', null]])
    const groups = buildDeliverableGroups(entries, stats)
    expect(groups.map(g => g.latest.relPath)).toEqual(['docs/a.md'])
    expect(groups[0].latest).toMatchObject({ size: 3, mtimeMs: 5 })
    expect(deliverableCategories(groups)).toEqual(['B'])
  })

  it('checks at most DELIVERABLES_STAT_MAX paths, newest first; the rest are never shown', () => {
    const orders = Array.from({ length: DELIVERABLES_STAT_MAX + 5 }, (_, i) => order(`T${String(i).padStart(4, '0')}`, [`docs/f-${i}.md`], {
      completedAt: new Date(Date.UTC(2026, 0, 1) + i * 60_000),
    }))
    const { entries } = collectDeliverables(WS, orders)
    const { targets, over } = deliverableStatTargets(entries)
    expect(targets).toHaveLength(DELIVERABLES_STAT_MAX)
    expect(over).toBe(5)
    // the newest listing is checked first
    expect(targets[0].pathKey).toBe(entries[0].pathKey)
    // a stat map that only has the checked targets: the unchecked ones stay out even though their file exists
    const stats = new Map(targets.map(t => [t.pathKey, { size: 1, mtimeMs: 1 }]))
    const groups = buildDeliverableGroups(entries, stats)
    expect(groups).toHaveLength(DELIVERABLES_STAT_MAX)
    const shown = new Set(groups.map(g => g.latest.pathKey))
    expect(entries.filter(e => !shown.has(e.pathKey))).toHaveLength(5)
  })

  it('links the work order file of hot and archived orders', () => {
    expect(deliverableWorkorderRelPath({ workorderFilename: 'T1-x.md', archived: false })).toBe('_ct-workorders/T1-x.md')
    expect(deliverableWorkorderRelPath({ workorderFilename: 'T1-x.md', archived: true })).toBe('_ct-workorders/_archive/workorders/T1-x.md')
  })
})

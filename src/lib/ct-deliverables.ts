/**
 * Deliverable files (📦 產出文件) — pure parsing, grouping, project category indexing,
 * cross-workorder version folding, and optional `user_actions` / `reminders` backlinks.
 *
 * Pure module: no React, no DOM, no electron IPC, no logging of file paths or summaries.
 *
 * Contract (opt-in, backward compatible with BAT ↔ CT contract v2):
 *   - Workorder frontmatter `deliverables[]`: `{ path, summary?, categories?, series?, version? }`
 *     (or shorthand string `"docs/wbs/WBS.xlsx"`).
 *   - `_tower-state.md` `inbox_features: deliverables` + `deliverables[]` (same shape + `ref?`, `created_at?`).
 *   - `_tower-config.yaml` `deliverable_categories`: `string[]` or `{ name, paths?: string[] }[]`.
 *   - Optional `user_actions[]` / `reminders[]` linkage: `deliverable?` (matches `series`) or `file?` (path).
 */
import yaml from 'js-yaml'
import { CT_DIR, joinRoot, resolveRefPath } from './inbox-file-refs'
import { parseCtTime, type Reminder, type UserAction } from './tower-inbox'
import { pathBasename } from './deliverable-open'
import { toPathKey } from '../utils/filePathKey'

/** Max distinct deliverable file paths stat'd in one load pass (bounded IO, same spirit as INBOX_FILE_REF_MAX). */
export const DELIVERABLES_STAT_MAX = 80

export interface DeliverableSpec {
  path: string
  summary?: string
  categories?: string[]
  series?: string
  version?: string
  ref?: string
  createdAt?: string
}

export interface DeliverableCategoryRule {
  name: string
  paths?: string[]
}

export interface DeliverableWorkorderInput {
  id: string
  filename: string
  completedAt?: string
  createdAt?: string
  archived?: boolean
  deliverables?: readonly DeliverableSpec[]
}

export interface DeliverableVersionItem {
  vid: string
  relPath: string
  absPath: string
  name: string
  version?: string
  summary?: string
  workorder?: string
  workorderFilename?: string
  archived?: boolean
  timeRaw?: string
  timeMs: number | null
  size?: number
  mtimeMs?: number
  source: 'workorder' | 'tower-state'
}

export interface DeliverableGroup {
  groupKey: string
  versionMode: 'single' | 'in-place' | 'multi-file'
  series?: string
  latest: DeliverableVersionItem
  versions: DeliverableVersionItem[]
  categories: string[]
  sortTimeMs: number
}

export interface DeliverableStat {
  size: number
  mtimeMs: number
}

function trimStr(value: unknown, maxLen = 400): string | undefined {
  if (typeof value !== 'string') return undefined
  const s = value.trim()
  if (!s || s.length > maxLen) return undefined
  return s
}

function parseCategories(raw: unknown): string[] | undefined {
  const list = typeof raw === 'string' ? [raw] : Array.isArray(raw) ? raw : null
  if (!list) return undefined
  const out: string[] = []
  const seen = new Set<string>()
  for (const item of list) {
    const s = trimStr(item, 60)
    if (!s || seen.has(s)) continue
    seen.add(s)
    out.push(s)
  }
  return out.length > 0 ? out : undefined
}

/**
 * Parse a `deliverables` YAML value (from workorder frontmatter or `_tower-state.md`).
 * Error-isolated: non-arrays are ignored; bad entries are skipped and counted; unknown keys ignored.
 */
export function parseDeliverableSpecs(raw: unknown): { items: DeliverableSpec[]; skipped: number } {
  if (!Array.isArray(raw)) return { items: [], skipped: 0 }
  const items: DeliverableSpec[] = []
  let skipped = 0
  for (const entry of raw) {
    if (typeof entry === 'string') {
      const p = trimStr(entry, 500)
      if (!p) { skipped++; continue }
      items.push({ path: p })
      continue
    }
    if (!entry || typeof entry !== 'object' || Array.isArray(entry)) {
      skipped++
      continue
    }
    const obj = entry as Record<string, unknown>
    const p = trimStr(obj.path, 500)
    if (!p) { skipped++; continue }
    const spec: DeliverableSpec = { path: p }
    const summary = trimStr(obj.summary, 300)
    if (summary) spec.summary = summary
    const categories = parseCategories(obj.categories ?? obj.category)
    if (categories) spec.categories = categories
    const series = trimStr(obj.series, 80)
    if (series) spec.series = series
    const version = trimStr(obj.version, 40)
    if (version) spec.version = version
    const ref = trimStr(obj.ref, 40)
    if (ref) spec.ref = ref
    const createdAt = trimStr(obj.created_at, 64)
    if (createdAt) spec.createdAt = createdAt
    items.push(spec)
  }
  return { items, skipped }
}

/**
 * Parse `deliverable_categories` from a `_tower-config.yaml` file (flat or nested under `control-tower:`).
 * Accepts `string[]` or `{ name: string; paths?: string[] }[]`. Never throws.
 */
export function parseDeliverableCategoriesYaml(content: string | null | undefined): DeliverableCategoryRule[] {
  if (!content) return []
  let data: unknown
  try {
    data = yaml.load(content, { schema: yaml.CORE_SCHEMA })
  } catch {
    return []
  }
  if (!data || typeof data !== 'object' || Array.isArray(data)) return []
  const top = data as Record<string, unknown>
  const nested = top['control-tower']
  const nestedObj = nested && typeof nested === 'object' && !Array.isArray(nested)
    ? nested as Record<string, unknown>
    : null
  const raw = nestedObj && Object.prototype.hasOwnProperty.call(nestedObj, 'deliverable_categories')
    ? nestedObj.deliverable_categories
    : top.deliverable_categories
  if (!Array.isArray(raw)) return []

  const rules: DeliverableCategoryRule[] = []
  const seen = new Set<string>()
  for (const item of raw) {
    if (typeof item === 'string') {
      const name = trimStr(item, 60)
      if (!name || seen.has(name)) continue
      seen.add(name)
      rules.push({ name })
      continue
    }
    if (!item || typeof item !== 'object' || Array.isArray(item)) continue
    const obj = item as Record<string, unknown>
    const name = trimStr(obj.name, 60)
    if (!name || seen.has(name)) continue
    seen.add(name)
    const rawPaths = typeof obj.paths === 'string' ? [obj.paths] : Array.isArray(obj.paths) ? obj.paths : []
    const paths = rawPaths.map(p => trimStr(p, 200)).filter((p): p is string => !!p)
    rules.push(paths.length > 0 ? { name, paths } : { name })
  }
  return rules
}

/** Simple segment-safe glob match (`*`, `**`, `?`) on `/`-normalized relative paths (no catastrophic regex). */
export function matchDeliverableGlob(relPath: string, pattern: string): boolean {
  const pathSegs = relPath.replace(/\\/g, '/').replace(/^\/+/, '').split('/').filter(Boolean)
  const patSegs = pattern.replace(/\\/g, '/').replace(/^\/+/, '').split('/').filter(Boolean)
  if (patSegs.length === 0) return false

  const matchSeg = (seg: string, pat: string): boolean => {
    if (pat === '*') return true
    let si = 0
    let pi = 0
    let starPi = -1
    let starSi = 0
    while (si < seg.length) {
      if (pi < pat.length && (pat[pi] === '?' || pat[pi].toLowerCase() === seg[si].toLowerCase())) {
        si++
        pi++
      } else if (pi < pat.length && pat[pi] === '*') {
        starPi = pi++
        starSi = si
      } else if (starPi !== -1) {
        pi = starPi + 1
        si = ++starSi
      } else {
        return false
      }
    }
    while (pi < pat.length && pat[pi] === '*') pi++
    return pi === pat.length
  }

  const memo = new Map<string, boolean>()
  const walk = (si: number, pi: number): boolean => {
    if (pi === patSegs.length) return si === pathSegs.length
    if (si === pathSegs.length) {
      for (let k = pi; k < patSegs.length; k++) if (patSegs[k] !== '**') return false
      return true
    }
    const key = `${si}:${pi}`
    const cached = memo.get(key)
    if (cached !== undefined) return cached
    let ok = false
    if (patSegs[pi] === '**') {
      ok = walk(si, pi + 1) || walk(si + 1, pi)
    } else if (matchSeg(pathSegs[si], patSegs[pi])) {
      ok = walk(si + 1, pi + 1)
    }
    memo.set(key, ok)
    return ok
  }
  return walk(0, 0)
}

/** Resolve a written deliverable path strictly inside `folder` and outside `_ct-workorders/`. */
export function resolveDeliverableRelPath(folder: string | null | undefined, written: string): string | null {
  if (!folder) return null
  const candidates = resolveRefPath(folder, written)
  if (!candidates || candidates.length === 0) return null
  const rel = candidates[0]
  if (rel === CT_DIR || rel.startsWith(`${CT_DIR}/`)) return null
  return rel
}

function inferCategories(relPath: string, rules: readonly DeliverableCategoryRule[]): string[] {
  const out: string[] = []
  for (const rule of rules) {
    if (!rule.paths || rule.paths.length === 0) continue
    if (rule.paths.some(pat => matchDeliverableGlob(relPath, pat))) out.push(rule.name)
  }
  return out
}

export interface BuildDeliverablesInput {
  folder: string | null | undefined
  workorders: readonly DeliverableWorkorderInput[]
  stateDeliverables?: readonly DeliverableSpec[]
  categoryRules?: readonly DeliverableCategoryRule[]
  /** Optional `fs:stat` map keyed by `toPathKey(relPath)` or `relPath`. When provided, missing files are filtered out. */
  stats?: ReadonlyMap<string, DeliverableStat | null>
  /** When `stats` is provided and `requireExisting` is true (default), entries whose stat is null are omitted. */
  requireExisting?: boolean
}

export interface BuildDeliverablesResult {
  groups: DeliverableGroup[]
  skipped: number
  /** Categories present in `groups`, ordered by `categoryRules` first, then ad-hoc categories alphabetically. */
  orderedCategories: string[]
  /** Distinct candidate `{ relPath, absPath }` pairs (capped at `DELIVERABLES_STAT_MAX`) for `fs:stat`. */
  candidates: Array<{ relPath: string; absPath: string }>
}

interface RawRecord {
  relPath: string
  absPath: string
  pathKey: string
  spec: DeliverableSpec
  workorder?: string
  workorderFilename?: string
  archived?: boolean
  timeRaw?: string
  timeMs: number | null
  source: 'workorder' | 'tower-state'
}

/** Collect, validate, group, sort and categorize all deliverables from workorders + `_tower-state.md`. */
export function buildDeliverableGroups(input: BuildDeliverablesInput): BuildDeliverablesResult {
  const { folder, workorders, stateDeliverables = [], categoryRules = [], stats, requireExisting = true } = input
  if (!folder) return { groups: [], skipped: 0, orderedCategories: [], candidates: [] }

  const rawRecords: RawRecord[] = []
  let skipped = 0

  const addSpec = (
    spec: DeliverableSpec,
    meta: { workorder?: string; workorderFilename?: string; archived?: boolean; timeRaw?: string; source: 'workorder' | 'tower-state' },
  ) => {
    const relPath = resolveDeliverableRelPath(folder, spec.path)
    if (!relPath) { skipped++; return }
    const absPath = joinRoot(folder, relPath)
    const timeRaw = spec.createdAt ?? meta.timeRaw
    rawRecords.push({
      relPath,
      absPath,
      pathKey: toPathKey(relPath),
      spec,
      workorder: meta.workorder ?? spec.ref,
      workorderFilename: meta.workorderFilename,
      archived: meta.archived,
      timeRaw,
      timeMs: timeRaw ? parseCtTime(timeRaw) : null,
      source: meta.source,
    })
  }

  for (const spec of stateDeliverables) {
    addSpec(spec, { source: 'tower-state' })
  }
  for (const wo of workorders) {
    if (!wo.deliverables || wo.deliverables.length === 0) continue
    const timeRaw = wo.completedAt || wo.createdAt || undefined
    for (const spec of wo.deliverables) {
      addSpec(spec, {
        workorder: wo.id,
        workorderFilename: wo.filename,
        archived: wo.archived,
        timeRaw,
        source: 'workorder',
      })
    }
  }

  // Distinct candidate paths for stat
  const candidates: Array<{ relPath: string; absPath: string }> = []
  const seenCand = new Set<string>()
  for (const rec of rawRecords) {
    if (seenCand.has(rec.pathKey)) continue
    seenCand.add(rec.pathKey)
    if (candidates.length < DELIVERABLES_STAT_MAX) {
      candidates.push({ relPath: rec.relPath, absPath: rec.absPath })
    }
  }

  const statOf = (rec: RawRecord): DeliverableStat | null | undefined => {
    if (!stats) return undefined
    if (stats.has(rec.pathKey)) return stats.get(rec.pathKey)
    if (stats.has(rec.relPath)) return stats.get(rec.relPath)
    return undefined
  }

  // Group records by `series` (when declared) or normalized `relPath` (in-place overwrite grouping)
  const grouped = new Map<string, { series?: string; records: RawRecord[] }>()
  for (const rec of rawRecords) {
    const st = statOf(rec)
    if (stats && requireExisting && st === null) continue
    const key = rec.spec.series
      ? `series:${rec.spec.series.toLowerCase()}`
      : `path:${rec.pathKey}`
    let bucket = grouped.get(key)
    if (!bucket) {
      bucket = { series: rec.spec.series, records: [] }
      grouped.set(key, bucket)
    } else if (!bucket.series && rec.spec.series) {
      bucket.series = rec.spec.series
    }
    bucket.records.push(rec)
  }

  const groups: DeliverableGroup[] = []
  for (const [groupKey, bucket] of grouped) {
    // Deduplicate identical (pathKey + workorder) records, preferring richer summary / newer time
    const byEntry = new Map<string, RawRecord>()
    for (const rec of bucket.records) {
      const entryKey = `${rec.pathKey}|${rec.workorder ?? ''}`
      const existing = byEntry.get(entryKey)
      if (!existing) {
        byEntry.set(entryKey, rec)
      } else {
        const recTime = rec.timeMs ?? -1
        const exTime = existing.timeMs ?? -1
        if (recTime > exTime || (recTime === exTime && !existing.spec.summary && rec.spec.summary)) {
          byEntry.set(entryKey, {
            ...rec,
            spec: {
              ...rec.spec,
              summary: rec.spec.summary ?? existing.spec.summary,
              categories: rec.spec.categories ?? existing.spec.categories,
              version: rec.spec.version ?? existing.spec.version,
              series: rec.spec.series ?? existing.spec.series,
            },
            workorderFilename: rec.workorderFilename ?? existing.workorderFilename,
          })
        }
      }
    }

    const items: DeliverableVersionItem[] = [...byEntry.values()].map((rec, idx) => {
      const st = statOf(rec) ?? undefined
      return {
        vid: `${groupKey}#${idx}:${rec.pathKey}:${rec.workorder ?? rec.source}`,
        relPath: rec.relPath,
        absPath: rec.absPath,
        name: pathBasename(rec.relPath),
        version: rec.spec.version,
        summary: rec.spec.summary,
        workorder: rec.workorder,
        workorderFilename: rec.workorderFilename,
        archived: rec.archived,
        timeRaw: rec.timeRaw,
        timeMs: rec.timeMs,
        size: st?.size,
        mtimeMs: st?.mtimeMs,
        source: rec.source,
      }
    })

    items.sort((a, b) => {
      const ta = a.timeMs ?? a.mtimeMs ?? 0
      const tb = b.timeMs ?? b.mtimeMs ?? 0
      if (ta !== tb) return tb - ta
      if (!!a.archived !== !!b.archived) return a.archived ? 1 : -1
      return (b.workorder ?? '').localeCompare(a.workorder ?? '')
    })

    const latest = items[0]
    const distinctPaths = new Set(items.map(i => toPathKey(i.relPath)))
    const versionMode: DeliverableGroup['versionMode'] =
      items.length <= 1 ? 'single' : distinctPaths.size === 1 ? 'in-place' : 'multi-file'

    // Explicit categories on latest (or fallback from any record in group), else path glob rules
    const explicitCats = bucket.records
      .filter(r => r.pathKey === toPathKey(latest.relPath) && r.spec.categories?.length)
      .flatMap(r => r.spec.categories ?? [])
    const fallbackGroupCats = explicitCats.length > 0
      ? explicitCats
      : bucket.records.flatMap(r => r.spec.categories ?? [])
    const rawCats = fallbackGroupCats.length > 0 ? fallbackGroupCats : inferCategories(latest.relPath, categoryRules)
    const categories = [...new Set(rawCats)]

    groups.push({
      groupKey,
      versionMode,
      series: bucket.series,
      latest,
      versions: items,
      categories,
      sortTimeMs: latest.timeMs ?? latest.mtimeMs ?? 0,
    })
  }

  groups.sort((a, b) => {
    if (a.sortTimeMs !== b.sortTimeMs) return b.sortTimeMs - a.sortTimeMs
    return a.latest.name.localeCompare(b.latest.name)
  })

  // Category display order: project config order first, then any extra ad-hoc categories alphabetically
  const presentCats = new Set(groups.flatMap(g => g.categories))
  const orderedCategories: string[] = []
  const placed = new Set<string>()
  for (const rule of categoryRules) {
    if (presentCats.has(rule.name) && !placed.has(rule.name)) {
      placed.add(rule.name)
      orderedCategories.push(rule.name)
    }
  }
  const extraCats = [...presentCats].filter(c => !placed.has(c)).sort((a, b) => a.localeCompare(b))
  orderedCategories.push(...extraCats)

  return { groups, skipped, orderedCategories, candidates }
}

/** Resolve a `user_actions` or `reminders` optional `deliverable` (`series`) or `file` (`path`) to a group. */
export function resolveLinkedDeliverable(
  item: { deliverable?: string; file?: string },
  groups: readonly DeliverableGroup[],
  folder: string | null | undefined,
): DeliverableGroup | null {
  if (item.deliverable) {
    const want = item.deliverable.trim().toLowerCase()
    const hit = groups.find(g => g.series?.toLowerCase() === want)
    if (hit) return hit
  }
  if (item.file && folder) {
    const rel = resolveDeliverableRelPath(folder, item.file)
    if (rel) {
      const wantKey = toPathKey(rel)
      const hit = groups.find(g => g.versions.some(v => toPathKey(v.relPath) === wantKey))
      if (hit) return hit
    }
  }
  return null
}

/** Find open `user_actions` / `reminders` referencing `group` (via `deliverable` series or `file` path). */
export function findDeliverableBacklinks(
  group: DeliverableGroup,
  actions: readonly UserAction[],
  reminders: readonly Reminder[],
  folder: string | null | undefined,
): { actions: UserAction[]; reminders: Reminder[] } {
  const pathKeys = new Set(group.versions.map(v => toPathKey(v.relPath)))
  const seriesKey = group.series?.toLowerCase()

  const matches = (item: { deliverable?: string; file?: string }): boolean => {
    if (seriesKey && item.deliverable && item.deliverable.trim().toLowerCase() === seriesKey) return true
    if (item.file && folder) {
      const rel = resolveDeliverableRelPath(folder, item.file)
      if (rel && pathKeys.has(toPathKey(rel))) return true
    }
    return false
  }

  return {
    actions: actions.filter(matches),
    reminders: reminders.filter(matches),
  }
}

/**
 * Extract the current Tower session's start timestamp (ms epoch) from `_tower-state.md`:
 *   1. Prefer structured `sessionStartedAt` (`session_started_at`, optional ISO 8601).
 *   2. Fallback: parse the leading timestamp in existing `session` text
 *      (e.g. `"2026-12-09 11:32 第一百五十六 session：..."`).
 * Returns `null` when neither yields a parseable timestamp.
 */
export function parseTowerSessionStartMs(
  sessionStartedAt?: string | null,
  sessionText?: string | null,
): number | null {
  if (sessionStartedAt) {
    const t = parseCtTime(sessionStartedAt)
    if (t !== null) return t
  }
  if (typeof sessionText === 'string') {
    const m = /^\s*(\d{4}-\d{2}-\d{2}(?:[T ]\d{2}:\d{2}(?::\d{2})?(?:\.\d+)?(?:Z|[+-]\d{2}:?\d{2})?)?)/.exec(sessionText)
    if (m) {
      const t = parseCtTime(m[1])
      if (t !== null) return t
    }
  }
  return null
}

/**
 * Scope deliverable groups to the current Tower session (used by Option A in Inbox).
 * - When `sessionStartMs` is `null`, returns all groups (graceful fallback).
 * - Includes groups whose latest version timestamp (`timeMs ?? mtimeMs`) is `>= sessionStartMs`,
 *   or `_tower-state.md` entries that carry no timestamp at all.
 */
export function filterSessionDeliverables(
  groups: readonly DeliverableGroup[],
  sessionStartMs: number | null,
): DeliverableGroup[] {
  if (sessionStartMs == null) return [...groups]
  return groups.filter(g => {
    const ts = g.latest.timeMs ?? g.latest.mtimeMs
    if (ts == null) return g.latest.source === 'tower-state'
    return ts >= sessionStartMs
  })
}

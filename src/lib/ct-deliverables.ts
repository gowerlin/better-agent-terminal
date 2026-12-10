/**
 * PLAN-075 / T1113 (reference: external PR #41): the work orders' 產出文件 (CT 6.10.0 frontmatter
 * `deliverables[]`) — parsing, path checks and grouping. Pure: no React / DOM / electron / logging.
 *
 * The contract is CT's `work-order-template.md` § `deliverables` (CT 6.10.0-pre.1). What BAT reads:
 *
 *   - only work order frontmatter `deliverables` (hot and archived work orders); any work order that
 *     has the key is read, whatever `inbox_features` says (like `waiting_user`). 🔴 Not read:
 *     `_tower-state.md` `deliverables`, `_tower-config.yaml` `deliverable_categories`,
 *     `user_actions` / `reminders` `deliverable` / `file` (CT deferred or declined them).
 *   - an item is a mapping `{ path, summary?, categories?, series?, version? }` or a plain string
 *     (= `{ path }`). Unknown keys are ignored; `category` (singular) is not an alias.
 *   - `path`: relative to the workspace root, `/`-separated. Rejected: a leading `/`, a drive
 *     (`D:`), `~`, a `..` segment, a backslash (so no UNC), anything `resolveRefPath` refuses, and
 *     anything under `_ct-workorders/` except `_ct-workorders/research/**`.
 *   - at most `DELIVERABLES_PER_ORDER_MAX` items are read per work order; the rest are counted.
 *   - over-long `summary` / `version` / `categories[]` are truncated (not dropped); a `path` over
 *     its limit skips the item (a cut path names another file).
 *   - `series` is compared case-insensitively; time = the work order's `completed_at`, else `created_at`.
 *   - a malformed item is skipped and counted.
 *
 * Existence: an item is shown only after `fs:stat` found a file (not a directory) at its path; at
 * most `DELIVERABLES_STAT_MAX` distinct paths are checked (newest first), the rest are never
 * treated as existing (`unchecked`).
 */
import { CT_DIR, joinRoot, resolveRefPath } from './inbox-file-refs'
import { parseCtTime } from './tower-inbox'
import { toPathKey } from '../utils/filePathKey'

/** CT: at most 20 items per work order. */
export const DELIVERABLES_PER_ORDER_MAX = 20
/** Distinct paths checked with `fs:stat` per pass (bounded IO). */
export const DELIVERABLES_STAT_MAX = 80
/** CT length limits (characters = code points). */
export const DELIVERABLE_LIMITS = Object.freeze({ path: 500, summary: 300, category: 60, series: 80, version: 40 })

/** The research folder: the only part of `_ct-workorders/` a deliverable may sit in. */
export const DELIVERABLE_RESEARCH_DIR = `${CT_DIR}/research/`

export interface DeliverableSpec {
  /** As written (trimmed), already shape-checked. */
  path: string
  summary?: string
  categories?: string[]
  /** Lower-cased. */
  series?: string
  version?: string
}

export interface ParsedDeliverables {
  items: DeliverableSpec[]
  /** Malformed items and items over the per-order limit. */
  skipped: number
}

const CONTROL_CHARS = /[\u0000-\u001f\u007f]/ // eslint-disable-line no-control-regex
const SERIES_SHAPE = /^[a-z0-9][a-z0-9-]*$/i

function codePoints(value: string): string[] {
  return Array.from(value)
}

/** `value` cut to `max` characters with a trailing `…` when it was longer. */
export function truncateDeliverableText(value: string, max: number): string {
  const chars = codePoints(value)
  if (chars.length <= max) return value
  return `${chars.slice(0, Math.max(0, max - 1)).join('')}…`
}

function text(value: unknown): string | undefined {
  if (typeof value === 'number' && Number.isFinite(value)) return String(value)
  // an unquoted YAML date (`version: 2026-12-10`)
  if (value instanceof Date && !Number.isNaN(value.getTime())) return value.toISOString().slice(0, 10)
  if (typeof value !== 'string') return undefined
  const trimmed = value.replace(/\s+/g, ' ').trim()
  return trimmed || undefined
}

/**
 * The shape rules of a written path (no workspace needed): non-empty, ≤ 500 characters, no
 * control characters or backslash, not absolute (`/`, drive, UNC), no `~` start, no `..` segment.
 */
export function deliverablePathShapeOk(path: string): boolean {
  if (!path || codePoints(path).length > DELIVERABLE_LIMITS.path) return false
  if (CONTROL_CHARS.test(path) || path.includes('\\')) return false
  if (path.startsWith('/') || path.startsWith('~')) return false
  if (/^[A-Za-z]:/.test(path)) return false
  return !path.split('/').some(segment => segment === '..')
}

function parseCategories(raw: unknown): string[] | undefined {
  const list = typeof raw === 'string' ? [raw] : Array.isArray(raw) ? raw : null
  if (!list) return undefined
  const out: string[] = []
  for (const item of list) {
    const value = typeof item === 'string' ? text(item) : undefined
    if (!value) continue
    const cut = truncateDeliverableText(value, DELIVERABLE_LIMITS.category)
    if (!out.includes(cut)) out.push(cut)
  }
  return out.length > 0 ? out : undefined
}

function parseSeries(raw: unknown): string | undefined {
  const value = typeof raw === 'string' ? raw.trim() : ''
  if (!value || codePoints(value).length > DELIVERABLE_LIMITS.series || !SERIES_SHAPE.test(value)) return undefined
  return value.toLowerCase()
}

function parseItem(entry: unknown): DeliverableSpec | null {
  if (typeof entry === 'string') {
    const path = entry.trim()
    return deliverablePathShapeOk(path) ? { path } : null
  }
  if (!entry || typeof entry !== 'object' || Array.isArray(entry)) return null
  const obj = entry as Record<string, unknown>
  const path = typeof obj.path === 'string' ? obj.path.trim() : ''
  if (!deliverablePathShapeOk(path)) return null
  const spec: DeliverableSpec = { path }
  const summary = typeof obj.summary === 'string' ? text(obj.summary) : undefined
  if (summary) spec.summary = truncateDeliverableText(summary, DELIVERABLE_LIMITS.summary)
  const categories = parseCategories(obj.categories)
  if (categories) spec.categories = categories
  const series = parseSeries(obj.series)
  if (series) spec.series = series
  const version = text(obj.version)
  if (version) spec.version = truncateDeliverableText(version, DELIVERABLE_LIMITS.version)
  return spec
}

/**
 * A work order's frontmatter `deliverables` value. Absent / null / `[]` → nothing (an empty list is
 * a CT warning, not an error). Not a list → one skipped. Never throws.
 */
export function parseDeliverables(raw: unknown): ParsedDeliverables {
  if (raw === undefined || raw === null) return { items: [], skipped: 0 }
  if (!Array.isArray(raw)) return { items: [], skipped: 1 }
  const items: DeliverableSpec[] = []
  let skipped = Math.max(0, raw.length - DELIVERABLES_PER_ORDER_MAX)
  for (const entry of raw.slice(0, DELIVERABLES_PER_ORDER_MAX)) {
    const spec = parseItem(entry)
    if (spec) items.push(spec)
    else skipped++
  }
  return { items, skipped }
}

/**
 * The workspace-relative path of a written deliverable path, or null when it may not be shown:
 * the shape rules, `resolveRefPath` (inside the root), and `_ct-workorders/` except `research/`.
 */
export function deliverableRelPath(folder: string | null | undefined, written: string): string | null {
  if (!folder || !deliverablePathShapeOk(written)) return null
  const rel = resolveRefPath(folder, written)?.[0]
  if (!rel) return null
  const lower = rel.toLowerCase()
  if (lower === CT_DIR || lower.startsWith(`${CT_DIR}/`)) {
    if (!lower.startsWith(DELIVERABLE_RESEARCH_DIR) || lower.length === DELIVERABLE_RESEARCH_DIR.length) return null
  }
  return rel
}

/** A work order as the deliverables view needs it. */
export interface DeliverableOrder {
  id: string
  filename: string
  /** Frontmatter `completed_at` / `created_at` (a string; a YAML date is accepted). */
  completedAt?: unknown
  createdAt?: unknown
  archived?: boolean
  deliverables: readonly DeliverableSpec[]
  /** Items `parseDeliverables` skipped for this order. */
  skipped?: number
}

/** One listing of a file by one work order. */
export interface DeliverableEntry {
  /** Unique within a build. */
  key: string
  relPath: string
  absPath: string
  pathKey: string
  name: string
  summary?: string
  version?: string
  categories: string[]
  series?: string
  workorder: string
  workorderFilename: string
  archived: boolean
  /** The work order's time as written (for display), if any. */
  timeRaw?: string
  timeMs: number | null
  size?: number
  mtimeMs?: number
}

export interface DeliverableGroup {
  /** `series:<series>` or `path:<path key>`. */
  key: string
  /** single = one listing; in-place = one path listed by several orders; multi-file = a series of files. */
  mode: 'single' | 'in-place' | 'multi-file'
  series?: string
  latest: DeliverableEntry
  /** Newest first; `versions[0]` is `latest`. */
  versions: DeliverableEntry[]
  categories: string[]
  /** For sorting: the latest entry's time, else its file time. */
  timeMs: number
}

export interface DeliverableStat {
  size: number
  mtimeMs: number
}

function timeOf(value: unknown): { raw?: string; ms: number | null } {
  if (value instanceof Date && !Number.isNaN(value.getTime())) return { raw: value.toISOString(), ms: value.getTime() }
  if (typeof value !== 'string' || !value.trim()) return { ms: null }
  return { raw: value.trim(), ms: parseCtTime(value) }
}

function basename(relPath: string): string {
  const parts = relPath.split('/')
  return parts[parts.length - 1] || relPath
}

function newestFirst(a: DeliverableEntry, b: DeliverableEntry): number {
  const ta = a.timeMs ?? -Infinity
  const tb = b.timeMs ?? -Infinity
  if (ta !== tb) return tb - ta
  if (a.archived !== b.archived) return a.archived ? 1 : -1
  return b.workorder.localeCompare(a.workorder)
}

export interface CollectedDeliverables {
  /** Every valid listing, newest first. */
  entries: DeliverableEntry[]
  /** Parse skips + paths refused in this workspace. */
  skipped: number
}

/** Every valid listing of `orders` in `folder` (no file checks yet). */
export function collectDeliverables(folder: string | null | undefined, orders: readonly DeliverableOrder[]): CollectedDeliverables {
  if (!folder) return { entries: [], skipped: 0 }
  const entries: DeliverableEntry[] = []
  let skipped = 0
  for (const order of orders) {
    skipped += order.skipped ?? 0
    const completed = timeOf(order.completedAt)
    const time = completed.raw ? completed : timeOf(order.createdAt)
    order.deliverables.forEach((spec, index) => {
      const relPath = deliverableRelPath(folder, spec.path)
      if (!relPath) { skipped++; return }
      entries.push({
        key: `${order.archived ? 'a' : 'h'}:${order.filename}#${index}`,
        relPath,
        absPath: joinRoot(folder, relPath),
        pathKey: toPathKey(relPath),
        name: basename(relPath),
        summary: spec.summary,
        version: spec.version,
        categories: spec.categories ?? [],
        series: spec.series,
        workorder: order.id,
        workorderFilename: order.filename,
        archived: order.archived === true,
        timeRaw: time.raw,
        timeMs: time.ms,
      })
    })
  }
  entries.sort(newestFirst)
  return { entries, skipped }
}

export interface DeliverableStatTarget {
  pathKey: string
  absPath: string
}

/**
 * The distinct paths to check, newest listing first, at most `DELIVERABLES_STAT_MAX`; `over` =
 * distinct paths left unchecked (never treated as existing).
 */
export function deliverableStatTargets(entries: readonly DeliverableEntry[]): { targets: DeliverableStatTarget[]; over: number } {
  const seen = new Set<string>()
  const targets: DeliverableStatTarget[] = []
  let over = 0
  for (const entry of entries) {
    if (seen.has(entry.pathKey)) continue
    seen.add(entry.pathKey)
    if (targets.length < DELIVERABLES_STAT_MAX) targets.push({ pathKey: entry.pathKey, absPath: entry.absPath })
    else over++
  }
  return { targets, over }
}

/**
 * Groups of the listings whose file exists (`stats` has a non-null value for the path key):
 * one group per `series`, else per path (in-place updates). A listing without a stat is left out.
 */
export function buildDeliverableGroups(
  entries: readonly DeliverableEntry[],
  stats: ReadonlyMap<string, DeliverableStat | null>,
): DeliverableGroup[] {
  const buckets = new Map<string, DeliverableEntry[]>()
  for (const entry of entries) {
    const stat = stats.get(entry.pathKey)
    if (!stat) continue
    const key = entry.series ? `series:${entry.series}` : `path:${entry.pathKey}`
    const withStat: DeliverableEntry = { ...entry, size: stat.size, mtimeMs: stat.mtimeMs }
    const bucket = buckets.get(key)
    if (bucket) bucket.push(withStat)
    else buckets.set(key, [withStat])
  }
  const groups: DeliverableGroup[] = []
  for (const [key, list] of buckets) {
    // one listing per (path, work order): the same order may list a path twice
    const seen = new Set<string>()
    const versions = [...list].sort(newestFirst).filter(entry => {
      const id = `${entry.pathKey}|${entry.workorder}|${entry.archived ? 'a' : 'h'}`
      if (seen.has(id)) return false
      seen.add(id)
      return true
    })
    const latest = versions[0]
    const paths = new Set(versions.map(v => v.pathKey))
    const mode: DeliverableGroup['mode'] = versions.length === 1 ? 'single' : paths.size === 1 ? 'in-place' : 'multi-file'
    const categories = latest.categories.length > 0
      ? latest.categories
      : [...new Set(versions.flatMap(v => v.categories))]
    groups.push({
      key,
      mode,
      series: latest.series ?? versions.find(v => v.series)?.series,
      latest,
      versions,
      categories,
      timeMs: latest.timeMs ?? latest.mtimeMs ?? 0,
    })
  }
  groups.sort((a, b) => (a.timeMs !== b.timeMs ? b.timeMs - a.timeMs : a.latest.name.localeCompare(b.latest.name)))
  return groups
}

/** Categories present in `groups`, alphabetical (CT's `deliverable_categories` order is not read). */
export function deliverableCategories(groups: readonly DeliverableGroup[]): string[] {
  return [...new Set(groups.flatMap(g => g.categories))].sort((a, b) => a.localeCompare(b))
}

/** Lower-case search text of a group (file name, path, summary, series, categories, work orders, versions). */
export function deliverableSearchText(group: DeliverableGroup): string {
  return [
    group.latest.name,
    group.latest.relPath,
    group.latest.summary ?? '',
    group.series ?? '',
    ...group.categories,
    ...group.versions.map(v => `${v.workorder} ${v.version ?? ''} ${v.name}`),
  ].join(' ').toLowerCase()
}

/** The work order file of a listing, relative to the workspace root. */
export function deliverableWorkorderRelPath(entry: Pick<DeliverableEntry, 'workorderFilename' | 'archived'>): string {
  return entry.archived
    ? `${CT_DIR}/_archive/workorders/${entry.workorderFilename}`
    : `${CT_DIR}/${entry.workorderFilename}`
}

/** A short badge for the file type (`XLSX`, `MD`…). */
export function deliverableBadge(name: string): { label: string; kind: 'sheet' | 'doc' | 'md' | 'pdf' | 'image' | 'other' } {
  const dot = name.lastIndexOf('.')
  const ext = dot > 0 ? name.slice(dot + 1).toLowerCase() : ''
  if (!ext) return { label: 'FILE', kind: 'other' }
  const label = ext.toUpperCase().slice(0, 5)
  if (['xlsx', 'xls', 'csv', 'ods'].includes(ext)) return { label, kind: 'sheet' }
  if (['docx', 'doc', 'odt', 'rtf', 'pptx', 'ppt', 'odp'].includes(ext)) return { label, kind: 'doc' }
  if (ext === 'md' || ext === 'mdx') return { label, kind: 'md' }
  if (ext === 'pdf') return { label, kind: 'pdf' }
  if (['png', 'jpg', 'jpeg', 'gif', 'webp', 'svg', 'bmp'].includes(ext)) return { label, kind: 'image' }
  return { label, kind: 'other' }
}

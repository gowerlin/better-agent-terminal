/**
 * Decision Log types and parser for _ct-workorders/_decision-log.md
 * Parses the decisions index table into structured DecisionEntry objects.
 * Supports both v3 (manual migration) and v4 (auto-generated) formats.
 *
 * Type definitions only — component implementation in T0068.
 * Note: _decision-log.md is a single file (no individual per-decision files).
 */

import { parseMdTable } from '../utils/md-table-parser'
import {
  extractFrontmatterBlock,
  parseFrontmatterYaml,
  type ParseSource,
  type ParseWarning,
  type CtIndexFrontmatterV1,
} from '../utils/ct-frontmatter'

export interface DecisionEntry {
  /** Decision identifier, e.g. 'D029' */
  id: string
  /** Decision date, e.g. '2026-04-12' */
  date: string
  /** Decision title / summary */
  title: string
  /** Related work order ID, e.g. 'T0065' */
  relatedWorkOrder?: string
}

// ─── Parser ─────────────────────────────────────────────────────────────────

/**
 * Parse _decision-log.md content into an array of DecisionEntry.
 * Supports two formats:
 *   v3: index table with columns ID | 日期 | 標題 | 相關工單
 *       headings like ### D031 2026-04-13 — Title
 *   v4: index table with columns ID | 時間 | 摘要 | 背景
 *       headings like ## D001：Title
 * Falls back to heading-based extraction when the table yields no results.
 */
export function parseDecisionLog(content: string): DecisionEntry[] {
  // PLAN-034: strip optional frontmatter so legacy table/heading scanners see
  // the body only. Decision entries themselves still live in the body table.
  const { body } = extractFrontmatterBlock(content)

  // 1. Try parsing from the index table first
  const entries = parseFromTable(body)
  if (entries.length > 0) return entries

  // 2. Fallback: extract from heading lines
  return parseFromHeadings(body)
}

// ─── Index frontmatter parser (PLAN-034 Sprint 3) ──────────────────────────

export interface DecisionLogStats {
  total: number
  source: ParseSource
  warnings: ParseWarning[]
}

/**
 * Read `_decision-log.md` index frontmatter for stats panel.
 * Decision indexes carry only `total` (no status breakdown).
 * Falls back to counting entries when frontmatter is missing/invalid.
 */
export function parseDecisionLogStats(content: string): DecisionLogStats {
  const { raw: fmRaw } = extractFrontmatterBlock(content)
  const warnings: ParseWarning[] = []

  if (fmRaw != null) {
    const { data: fm, warning } = parseFrontmatterYaml<CtIndexFrontmatterV1>(fmRaw, 'index')
    if (fm && typeof fm.total === 'number') {
      return { total: fm.total, source: 'frontmatter', warnings }
    }
    if (warning) warnings.push(warning)
  } else {
    warnings.push({ kind: 'missing_frontmatter' })
  }

  return { total: parseDecisionLog(content).length, source: 'legacy_markdown', warnings }
}

/** Parse decision entries from the Markdown index table. */
function parseFromTable(content: string): DecisionEntry[] {
  const entries: DecisionEntry[] = []
  const rows = parseMdTable(content)

  for (const row of rows) {
    const id = (row['ID'] ?? row['編號'])?.trim()
    if (!id) continue

    // v3: 日期/Date    v4: 時間
    const date = (row['日期'] ?? row['Date'] ?? row['時間'])?.trim() ?? ''
    // v3: 標題/決策/Title    v4: 摘要
    const title = (row['標題'] ?? row['決策'] ?? row['Title'] ?? row['摘要'])?.trim() ?? ''
    const relatedWorkOrder = (row['相關工單'] ?? row['工單'] ?? row['Related WO'])?.trim() || undefined

    entries.push({ id, date, title, relatedWorkOrder })
  }

  return entries
}

/**
 * Fallback parser: extract decision entries from heading lines.
 * Matches:
 *   v3: ### D031 2026-04-13 — Title
 *   v4: ## D001：Title  (date extracted from body **時間**：...)
 */
function parseFromHeadings(content: string): DecisionEntry[] {
  const entries: DecisionEntry[] = []
  const lines = content.split('\n')

  // v3 heading: ### D### YYYY-MM-DD — Title
  const v3Pattern = /^#{2,3}\s+(D\d+)\s+(\d{4}-\d{2}-\d{2})\s*[—–-]\s*(.+)/
  // v4 heading: ## D###：Title  or ## D###: Title
  const v4Pattern = /^#{2,3}\s+(D\d+)[：:]\s*(.+)/

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]

    const v3Match = v3Pattern.exec(line)
    if (v3Match) {
      entries.push({
        id: v3Match[1],
        date: v3Match[2],
        title: v3Match[3].trim(),
      })
      continue
    }

    const v4Match = v4Pattern.exec(line)
    if (v4Match) {
      // Try to extract date from body lines below
      const date = extractDateFromBody(lines, i + 1)
      entries.push({
        id: v4Match[1],
        date,
        title: v4Match[2].trim(),
      })
    }
  }

  return entries
}

// ─── Decisions tab: batched rows and archived details (PLAN-077 W3 / W4, T1140) ─────────────

/**
 * How many decision rows the Decisions tab draws at a time (first batch, each「顯示更多」, search results).
 * T1137: drawing every row made switching to the tab 263 ms and clearing the search box 429 ms at 10,000 rows.
 */
export const DECISIONS_PAGE_SIZE = 300

/**
 * Extract the decision detail block for `decisionId` from a decision log (hot file or archive file).
 * Supports both v3 (### D### date — title) and v4 (## D###：title) heading formats.
 * Range ids such as "D001-D012" never have a detail block ('' is returned).
 * T1195 (CT 6.17.0): a merged heading `### D<from>～D<to> <date> — <title>` (also `-` / `~`; both ends carry
 * `D`) is the detail of every id from `from` to `to`; a heading of the id itself is looked for first.
 */
export function extractDecisionDetail(rawContent: string, decisionId: string): string {
  if (!/^D\d+$/.test(decisionId)) return ''

  // Match v3 (### D###) and v4 (## D###) headings
  const startPattern = new RegExp(`^#{2,3}\\s+${decisionId}\\b`, 'm')
  const startMatch = startPattern.exec(rawContent) ?? mergedHeadingCovering(rawContent, Number(decisionId.slice(1)))
  if (!startMatch) return ''

  const afterStart = rawContent.slice(startMatch.index)

  // Detect the heading level used so we stop at the same or higher level
  const headingLevel = afterStart.startsWith('###') ? 3 : 2

  // Stop at next heading of same or higher level, or horizontal rule
  const stopPattern = headingLevel === 3
    ? /\n---\n|\n#{1,3}\s+D\d+/
    : /\n---\n|\n#{1,2}\s+D\d+/
  const stopMatch = stopPattern.exec(afterStart.slice(1))

  const block = stopMatch
    ? afterStart.slice(0, 1 + stopMatch.index)
    : afterStart

  return block.trim()
}

/** T1195: the first merged heading (`### D<from>～D<to>`) whose range covers `n`, as a match with its index. */
function mergedHeadingCovering(rawContent: string, n: number): { index: number } | null {
  const pattern = /^#{2,3}[ \t]+D(\d+)[ \t]*(?:[～~〜]|-{1,2}|[–—])[ \t]*D(\d+)\b/gm
  for (const m of rawContent.matchAll(pattern)) {
    const from = Number(m[1])
    const to = Number(m[2])
    if (from <= to && n >= from && n <= to) return { index: m.index }
  }
  return null
}

/** One link of the hot decision log's `## 封存` section. */
export interface DecisionArchiveLink {
  /** Path relative to `_ct-workorders/`, normalised (no `.` / `..`, forward slashes) */
  path: string
  /** Decision number range the link covers (from its text or file name); absent when none is written */
  from?: number
  to?: number
}

const ARCHIVE_SECTION_HEADING = /^##\s+(?:封存|歸檔|Archive)(?![A-Za-z0-9])/i
const DECISION_RANGE = /D(\d+)\s*(?:[～~〜]|-{1,2}|[–—])\s*D?(\d+)/

/**
 * Resolve a link written in `_ct-workorders/_decision-log.md` to a path relative to `_ct-workorders/`.
 * Returns null for anything that is not a plain relative `.md` path staying inside `_ct-workorders/`
 * (absolute paths, drive letters, `~`, URLs, UNC, `..` climbing above the directory, the hot file itself).
 */
export function resolveDecisionArchivePath(href: string): string | null {
  let written = href.trim()
  if (written.startsWith('<') && written.endsWith('>')) written = written.slice(1, -1).trim()
  written = written.replace(/[?#].*$/, '')
  try {
    written = decodeURIComponent(written)
  } catch {
    return null
  }
  const path = written.replace(/\\/g, '/')
  if (!path || path.startsWith('/') || path.startsWith('~')) return null
  if (/^[A-Za-z][A-Za-z0-9+.-]*:/.test(path)) return null // drive letters (`C:`) and URL schemes
  const out: string[] = []
  for (const segment of path.split('/')) {
    if (segment === '' || segment === '.') continue
    if (segment === '..') {
      if (out.length === 0) return null
      out.pop()
      continue
    }
    out.push(segment)
  }
  const rel = out.join('/')
  if (!/\.md$/i.test(rel) || rel === '_decision-log.md') return null
  return rel
}

/**
 * Links of the `## 封存` section of the hot decision log, in file order. Links whose path does not resolve
 * inside `_ct-workorders/` (resolveDecisionArchivePath) are left out; the same path is listed once.
 */
export function parseDecisionArchiveLinks(content: string): DecisionArchiveLink[] {
  const links: DecisionArchiveLink[] = []
  const seen = new Set<string>()
  let inSection = false
  let inFence = false
  for (const line of content.split('\n')) {
    if (/^\s*(```|~~~)/.test(line)) {
      inFence = !inFence
      continue
    }
    if (inFence) continue
    if (/^#{1,2}\s/.test(line)) {
      inSection = ARCHIVE_SECTION_HEADING.test(line)
      continue
    }
    if (!inSection) continue
    for (const m of line.matchAll(/\[([^\]]*)\]\(([^)\s]+(?:\s+"[^"]*")?)\)/g)) {
      const path = resolveDecisionArchivePath(m[2].replace(/\s+"[^"]*"$/, ''))
      if (!path || seen.has(path)) continue
      seen.add(path)
      const range = DECISION_RANGE.exec(m[1]) ?? DECISION_RANGE.exec(path.split('/').pop() ?? '')
      const from = range ? Number(range[1]) : undefined
      const to = range ? Number(range[2]) : undefined
      links.push(range && from! <= to! ? { path, from, to } : { path })
    }
  }
  return links
}

/**
 * Archive files that may hold `decisionId`'s detail, in the order to read them: links whose range covers the
 * id first, then links without a range. Empty for range ids such as "D001-D012".
 * T1195: index archive files (`isDecisionIndexArchivePath`) hold index rows only, never a detail: left out.
 */
export function decisionArchiveCandidates(links: readonly DecisionArchiveLink[], decisionId: string): DecisionArchiveLink[] {
  const m = /^D(\d+)$/.exec(decisionId)
  if (!m) return []
  const n = Number(m[1])
  const detailLinks = links.filter(l => !isDecisionIndexArchivePath(l.path))
  const covering = detailLinks.filter(l => l.from !== undefined && l.to !== undefined && n >= l.from && n <= l.to)
  const unranged = detailLinks.filter(l => l.from === undefined)
  return [...covering, ...unranged]
}

// ─── Index archive files (PLAN-080 / T1195, CT 6.17.0) ──────────────────────────────────────────────
//
// CT 6.17.0 moves the index rows of archived ranges out of the hot file into
// `_ct-workorders/_archive/decisions/_decision-index-D<from>-D<to>.md` (two lines of text, then one
// `| ID | 日期 | 決策 | 相關工單 |` table, newest first, no details) and links each file from the hot file's
// `## 封存` section. The Decisions tab reads them and shows one list: hot rows + archived rows.

/** A `## 封存` link points at an index archive file when its file name starts with `_decision-index-`. */
export function isDecisionIndexArchivePath(path: string): boolean {
  return /^_decision-index-/i.test(path.split('/').pop() ?? '')
}

/**
 * Index archive files linked from the hot file's `## 封存` section, in file order (same path rules as
 * `parseDecisionArchiveLinks`: only paths that resolve inside `_ct-workorders/`). Empty = nothing to merge.
 */
export function parseDecisionIndexArchiveLinks(content: string): DecisionArchiveLink[] {
  return parseDecisionArchiveLinks(content).filter(l => isDecisionIndexArchivePath(l.path))
}

/**
 * Rows of an index archive file: its index table only (third column `決策`, or `標題` as the hot file of an
 * older CT writes it). No heading fallback: an index file holds no detail headings.
 */
export function parseDecisionIndexArchive(content: string): DecisionEntry[] {
  return parseFromTable(extractFrontmatterBlock(content).body)
}

/** Sort key of a decision id: its last number (`D1124` → 1124, `D001-D012` → 12); none → -1 (listed last). */
function decisionIdNumber(id: string): number {
  const all = id.match(/\d+/g)
  return all ? Number(all[all.length - 1]) : -1
}

/**
 * One list from the hot file's rows and the rows of each index archive file (in link order): one row per id
 * (the hot file's row wins, then the first archive file that has it), newest first by id number; rows with
 * the same number keep their order (stable sort).
 */
export function mergeDecisionEntries(hot: readonly DecisionEntry[], archives: ReadonlyArray<readonly DecisionEntry[]>): DecisionEntry[] {
  const seen = new Set<string>()
  const merged: DecisionEntry[] = []
  for (const list of [hot, ...archives]) {
    for (const entry of list) {
      if (seen.has(entry.id)) continue
      seen.add(entry.id)
      merged.push(entry)
    }
  }
  const keyed = merged.map((entry, index) => ({ entry, index, n: decisionIdNumber(entry.id) }))
  keyed.sort((a, b) => (b.n - a.n) || (a.index - b.index))
  return keyed.map(k => k.entry)
}

/** Scan body lines after a heading to find **時間**：... or **日期**：... */
function extractDateFromBody(lines: string[], startIdx: number): string {
  const dateFieldPattern = /^\*\*(?:時間|日期|Date)\*\*[：:]\s*(.+)/
  for (let i = startIdx; i < lines.length && i < startIdx + 10; i++) {
    const trimmed = lines[i].trim()
    // Stop at the next heading
    if (/^#{1,3}\s/.test(trimmed)) break
    const match = dateFieldPattern.exec(trimmed)
    if (match) return match[1].trim()
  }
  return ''
}

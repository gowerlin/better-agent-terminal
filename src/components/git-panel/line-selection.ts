/**
 * T1219 (PLAN-081 P2): which diff lines of `HunkDiffView` are selected for "Stage / Unstage selected lines".
 * Pure functions (no React, no DOM). A line is named by `(hunk, line)` — its index in `GitFileDiffResult.hunks`
 * and in that hunk's `lines`, exactly what `git:stage-lines` takes. Only `add` / `del` lines can be selected;
 * context lines never are. docs/agent-guide/git-write-operations.md「逐行 stage / unstage」
 */
import type { GitDiffHunk, GitLineSelection } from './git-write-types'

export interface LinePos {
  hunk: number
  line: number
}

export type LineKey = `${number}:${number}`

export const lineKey = (p: LinePos): LineKey => `${p.hunk}:${p.line}`

/** Every selectable (`add` / `del`) line, in display order. */
export function selectableLines(hunks: readonly GitDiffHunk[]): LinePos[] {
  const out: LinePos[] = []
  hunks.forEach((h, hunk) => h.lines.forEach((l, line) => { if (l.kind !== 'context') out.push({ hunk, line }) }))
  return out
}

/** Selectable lines from `a` to `b` (either order, both ends included when selectable). */
export function linesBetween(all: readonly LinePos[], a: LinePos, b: LinePos): LinePos[] {
  const order = (p: LinePos) => p.hunk * 1e9 + p.line
  const lo = Math.min(order(a), order(b))
  const hi = Math.max(order(a), order(b))
  return all.filter(p => order(p) >= lo && order(p) <= hi)
}

/** `selected` with `lines` set to `on` (a new set). */
export function setLines(selected: ReadonlySet<LineKey>, lines: readonly LinePos[], on: boolean): Set<LineKey> {
  const next = new Set(selected)
  for (const p of lines) {
    if (on) next.add(lineKey(p))
    else next.delete(lineKey(p))
  }
  return next
}

/** The `git:stage-lines` payload: one entry per hunk, line indexes ascending; keys that are not selectable are dropped. */
export function toSelection(selected: ReadonlySet<LineKey>, hunks: readonly GitDiffHunk[]): GitLineSelection[] {
  const byHunk = new Map<number, number[]>()
  for (const key of selected) {
    const [hunk, line] = key.split(':').map(Number)
    const l = hunks[hunk]?.lines[line]
    if (!l || l.kind === 'context') continue
    const list = byHunk.get(hunk) ?? []
    list.push(line)
    byHunk.set(hunk, list)
  }
  return [...byHunk.entries()].sort((a, b) => a[0] - b[0]).map(([hunk, lines]) => ({ hunk, lines: lines.sort((a, b) => a - b) }))
}

/** The selectable line `delta` steps from `current` (clamped); the first one when there is no current line. */
export function moveCursor(all: readonly LinePos[], current: LinePos | null, delta: number): LinePos | null {
  if (all.length === 0) return null
  if (!current) return all[0]
  const i = all.findIndex(p => p.hunk === current.hunk && p.line === current.line)
  const j = Math.min(all.length - 1, Math.max(0, (i < 0 ? 0 : i) + delta))
  return all[j]
}

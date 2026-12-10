/**
 * PLAN-075 / T1113: which 產出文件 the viewer has seen, per workspace, kept in this renderer's
 * `localStorage` (`bat:deliverables-seen:v1:<workspace path key>`). Unlike the Inbox「已送出」marks
 * (T0942 / T1102, memory only) this survives a restart: a document read yesterday stays read.
 *
 * A mark is bound to the group's latest `(path, mtimeMs)`: a newer file in the same `series`, or
 * the same file overwritten in place (a newer `mtimeMs`), makes the group unread again. At most
 * `DELIVERABLES_SEEN_MAX` marks per workspace (the oldest marks go first). Nothing is written to
 * the workspace; a failing `localStorage` keeps the marks in memory for this run.
 */
import { useSyncExternalStore } from 'react'
import { toPathKey } from '../utils/filePathKey'
import type { DeliverableGroup } from '../lib/ct-deliverables'

const STORAGE_PREFIX = 'bat:deliverables-seen:v1:'
export const DELIVERABLES_SEEN_MAX = 300

interface SeenMark {
  /** Path key of the latest file when it was seen. */
  path: string
  mtimeMs: number
  seenAt: number
}

type SeenMap = Record<string, SeenMark>

const cache = new Map<string, SeenMap>()
const listeners = new Set<() => void>()
let version = 0

function notify(): void {
  version++
  for (const listener of listeners) listener()
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener)
  return () => { listeners.delete(listener) }
}

function storageKey(folder: string): string {
  return `${STORAGE_PREFIX}${toPathKey(folder)}`
}

function load(folder: string): SeenMap {
  const key = toPathKey(folder)
  const hit = cache.get(key)
  if (hit) return hit
  const map: SeenMap = {}
  try {
    const raw = localStorage.getItem(storageKey(folder))
    const data: unknown = raw ? JSON.parse(raw) : null
    if (data && typeof data === 'object' && !Array.isArray(data)) {
      for (const [group, value] of Object.entries(data as Record<string, unknown>)) {
        const mark = value as Partial<SeenMark> | null
        if (mark && typeof mark.path === 'string' && typeof mark.mtimeMs === 'number' && typeof mark.seenAt === 'number') {
          map[group] = { path: mark.path, mtimeMs: mark.mtimeMs, seenAt: mark.seenAt }
        }
      }
    }
  } catch { /* unreadable → nothing seen */ }
  cache.set(key, map)
  return map
}

function save(folder: string, map: SeenMap): void {
  let next = map
  const entries = Object.entries(map)
  if (entries.length > DELIVERABLES_SEEN_MAX) {
    entries.sort((a, b) => b[1].seenAt - a[1].seenAt)
    next = Object.fromEntries(entries.slice(0, DELIVERABLES_SEEN_MAX))
  }
  cache.set(toPathKey(folder), next)
  try {
    localStorage.setItem(storageKey(folder), JSON.stringify(next))
  } catch { /* quota / unavailable: memory only */ }
  notify()
}

function markOf(group: DeliverableGroup, at: number): SeenMark {
  return { path: group.latest.pathKey, mtimeMs: group.latest.mtimeMs ?? 0, seenAt: at }
}

/** Never seen, a newer file in the series, or the latest file changed since it was seen. */
export function isDeliverableUnread(folder: string | null | undefined, group: DeliverableGroup): boolean {
  if (!folder) return false
  const mark = load(folder)[group.key]
  if (!mark) return true
  if (mark.path !== group.latest.pathKey) return true
  return (group.latest.mtimeMs ?? 0) > mark.mtimeMs
}

export function markDeliverablesSeen(folder: string | null | undefined, groups: readonly DeliverableGroup[]): void {
  if (!folder || groups.length === 0) return
  const map = { ...load(folder) }
  const now = Date.now()
  for (const group of groups) map[group.key] = markOf(group, now)
  save(folder, map)
}

export function markDeliverableUnread(folder: string | null | undefined, group: DeliverableGroup): void {
  if (!folder) return
  const map = { ...load(folder) }
  if (!(group.key in map)) return
  delete map[group.key]
  save(folder, map)
}

/** Re-render on any change of the marks. */
export function useDeliverablesSeenVersion(): number {
  return useSyncExternalStore(subscribe, () => version, () => 0)
}

/** Tests only: forget the in-memory copy (localStorage is left to the caller). */
export function resetDeliverablesSeenStore(): void {
  cache.clear()
  notify()
}

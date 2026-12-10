/**
 * Local per-workspace read/seen state for Deliverable groups (📦 產出文件).
 *
 * Stored in renderer `localStorage` (read-only toward `_ct-workorders/`).
 * Bound to `(latestPathKey, mtimeMs)` so when a newer version arrives in the same `series` OR the
 * same file is overwritten in-place (`mtimeMs` increases), the deliverable automatically becomes
 * unread again. Capped at `SEEN_MAX_ENTRIES` per workspace to prevent unbounded growth.
 */
import { useSyncExternalStore } from 'react'
import { toPathKey } from '../utils/filePathKey'
import type { DeliverableGroup } from '../lib/ct-deliverables'

const STORAGE_PREFIX = 'bat:deliverables-seen:v1:'
export const SEEN_MAX_ENTRIES = 300

export interface DeliverableSeenRecord {
  latestPathKey: string
  mtimeMs: number
  seenAt: number
}

type SeenMap = Record<string, DeliverableSeenRecord>

const cache = new Map<string, SeenMap>()
const listeners = new Set<() => void>()
let version = 0

function notify(): void {
  version++
  for (const fn of listeners) fn()
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener)
  return () => { listeners.delete(listener) }
}

function storageKey(folder: string): string {
  return `${STORAGE_PREFIX}${toPathKey(folder)}`
}

function loadMap(folder: string): SeenMap {
  const key = toPathKey(folder)
  const hit = cache.get(key)
  if (hit) return hit
  let parsed: SeenMap = {}
  try {
    const raw = typeof localStorage !== 'undefined' ? localStorage.getItem(storageKey(folder)) : null
    if (raw) {
      const data = JSON.parse(raw) as unknown
      if (data && typeof data === 'object' && !Array.isArray(data)) {
        for (const [k, v] of Object.entries(data as Record<string, unknown>)) {
          if (!v || typeof v !== 'object') continue
          const rec = v as Record<string, unknown>
          if (typeof rec.latestPathKey === 'string' && typeof rec.mtimeMs === 'number' && typeof rec.seenAt === 'number') {
            parsed[k] = { latestPathKey: rec.latestPathKey, mtimeMs: rec.mtimeMs, seenAt: rec.seenAt }
          }
        }
      }
    }
  } catch {
    parsed = {}
  }
  cache.set(key, parsed)
  return parsed
}

function saveMap(folder: string, map: SeenMap): void {
  const entries = Object.entries(map)
  let next = map
  if (entries.length > SEEN_MAX_ENTRIES) {
    entries.sort((a, b) => b[1].seenAt - a[1].seenAt)
    next = Object.fromEntries(entries.slice(0, SEEN_MAX_ENTRIES))
  }
  cache.set(toPathKey(folder), next)
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(storageKey(folder), JSON.stringify(next))
    }
  } catch { /* quota / private mode: memory still works */ }
  notify()
}

/** Whether `group` is currently unread (never seen, newer file in series, or newer mtimeMs). */
export function isDeliverableUnread(folder: string | null | undefined, group: DeliverableGroup): boolean {
  if (!folder) return false
  const rec = loadMap(folder)[group.groupKey]
  if (!rec) return true
  const currentPathKey = toPathKey(group.latest.relPath)
  if (rec.latestPathKey !== currentPathKey) return true
  const currentMtime = group.latest.mtimeMs ?? group.sortTimeMs
  if (currentMtime > rec.mtimeMs) return true
  return false
}

export function markDeliverableSeen(folder: string | null | undefined, group: DeliverableGroup, seen = true): void {
  if (!folder) return
  const map = { ...loadMap(folder) }
  if (seen) {
    map[group.groupKey] = {
      latestPathKey: toPathKey(group.latest.relPath),
      mtimeMs: group.latest.mtimeMs ?? group.sortTimeMs,
      seenAt: Date.now(),
    }
  } else {
    delete map[group.groupKey]
  }
  saveMap(folder, map)
}

export function markDeliverableUnread(folder: string | null | undefined, group: DeliverableGroup): void {
  markDeliverableSeen(folder, group, false)
}

export function markAllDeliverablesSeen(folder: string | null | undefined, groups: readonly DeliverableGroup[]): void {
  if (!folder || groups.length === 0) return
  const map = { ...loadMap(folder) }
  const now = Date.now()
  for (const group of groups) {
    map[group.groupKey] = {
      latestPathKey: toPathKey(group.latest.relPath),
      mtimeMs: group.latest.mtimeMs ?? group.sortTimeMs,
      seenAt: now,
    }
  }
  saveMap(folder, map)
}

/** React hook to re-render whenever deliverables seen state changes. */
export function useDeliverablesSeenVersion(): number {
  return useSyncExternalStore(subscribe, () => version, () => 0)
}

/** Test helper: clear memory cache (does not clear localStorage unless caller does). */
export function resetDeliverablesSeenStore(): void {
  cache.clear()
  notify()
}

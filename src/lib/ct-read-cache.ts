/**
 * PLAN-077 W5 / T1141 (+ shared per-workspace LRU & pre-populated readdir stamps):
 * skip CT files that did not change since the last read.
 *
 * The Control Tower panel (`ControlTowerPanel.tsx` `reloadAll`) and the Inbox data source
 * (`inbox/InboxDataSource.tsx` `loadInboxFiles`) both read `_ct-workorders/` on workspace switches
 * and `fs:changed` events.
 *   - `fs:readdir(ctDir, { withStats: true })` supplies `(mtimeMs, size)` in one host-side call
 *     (older bat-servers ignore the option and omit them; `CtReadCache` falls back to `fs:stat`).
 *   - When both `mtimeMs` AND `size` match the stamp taken before the last read, the cached parsed
 *     result is reused with zero `fs:readFile` IPC.
 *   - Concurrent reads of the same `(kind, path, stamp)` (e.g. Inbox + Control Tower panel on a
 *     cold workspace switch) share one in-flight Promise so each file is read and parsed only once.
 *   - `getSharedCtReadCache(folder)` keeps up to `CT_SHARED_CACHE_MAX_WORKSPACES` workspaces in an
 *     LRU pool bound to the current `electronAPI.fs.readFile` reference, so switching workspaces
 *     does not wipe the cache and returning to a visited workspace is near-instant.
 *
 * 🔴 Rules (the shown data must be the same with and without the cache):
 *   - reuse only when `mtimeMs` AND `size` are equal; `fs:stat` failing, a missing file (`null`), or an
 *     answer of another shape (an older bat-server) → read, and keep nothing;
 *   - a result is kept only when the caller's `keep` says so (a successful read): an error or a missing
 *     file is read again next time;
 *   - the stamp is taken BEFORE the read, so a write between the two makes the next round read again;
 *   - `clear()` (manual ↻) drops everything; a read that started before `clear()` does not put its
 *     result back;
 *   - memory only; no new IPC channel; nothing about file content or paths is logged here.
 *
 * Without a cache (`null`) the helpers just run `load` — the result is exactly the uncached path.
 */
import { toPathKey } from '../utils/filePathKey'

/** What `fs:stat` (or `fs:readdir({ withStats: true })`) answered, when usable to tell an unchanged file. */
export interface FileStamp {
  mtimeMs: number
  size: number
}

/** `fs:stat`'s answer as a stamp; anything else (null, an error, another shape) → null = "unknown, read it". */
export function fileStampOf(stat: unknown): FileStamp | null {
  if (!stat || typeof stat !== 'object') return null
  const { mtimeMs, size } = stat as { mtimeMs?: unknown; size?: unknown }
  if (typeof mtimeMs !== 'number' || !Number.isFinite(mtimeMs)) return null
  if (typeof size !== 'number' || !Number.isFinite(size) || size < 0) return null
  return { mtimeMs, size }
}

/** Extract a `path → FileStamp` map from `fs:readdir({ withStats: true })` entries (empty for older hosts). */
export function stampsFromReaddirEntries(
  entries: ReadonlyArray<{ path: string; mtimeMs?: unknown; size?: unknown }>,
): Map<string, FileStamp> {
  const map = new Map<string, FileStamp>()
  for (const entry of entries) {
    const stamp = fileStampOf(entry)
    if (stamp) map.set(entry.path, stamp)
  }
  return map
}

/** Counts per `kind` since the last `takeStats(kind)` (tests and the one-line debug log). */
export interface CtReadStats {
  /** files whose last result was reused (no `fs:readFile`) */
  reused: number
  /** files read (`load` ran) */
  read: number
}

export interface CtReadOptions {
  /** Pre-fetched stamp from `fs:readdir({ withStats: true })`; skips `fs:stat` when valid. */
  knownStamp?: FileStamp | null
  /** Optional per-call stats accumulator (isolates counts when multiple callers share one cache). */
  statsOut?: CtReadStats
}

export interface CtReadManyOptions {
  /** Pre-fetched `path → FileStamp` map from `fs:readdir({ withStats: true })`. */
  knownStamps?: ReadonlyMap<string, FileStamp>
  /** Optional per-call stats accumulator. */
  statsOut?: CtReadStats
}

interface Entry {
  stamp: FileStamp
  value: unknown
}

/** How many files are stat-ed / read at the same time by `cachedReadMany`. */
export const CT_READ_CONCURRENCY = 8

/** Maximum workspaces kept warm in the shared LRU cache pool. */
export const CT_SHARED_CACHE_MAX_WORKSPACES = 8

export class CtReadCache {
  private entries = new Map<string, Entry>()
  private inflight = new Map<string, Promise<unknown>>()
  private generation = 0
  private stats = new Map<string, CtReadStats>()

  constructor(private readonly stat: (path: string) => Promise<unknown> = defaultStat) {}

  /** Drop every kept result and ignore any in-flight reads from before the clear (manual ↻). */
  clear(): void {
    this.generation++
    this.entries.clear()
    this.inflight.clear()
  }

  /** Number of kept results (tests). */
  get size(): number {
    return this.entries.size
  }

  /** Counts of `kind` since the last call for it, then reset. */
  takeStats(kind: string): CtReadStats {
    const out = this.stats.get(kind) ?? { reused: 0, read: 0 }
    this.stats.delete(kind)
    return out
  }

  private count(kind: string, field: keyof CtReadStats, statsOut?: CtReadStats): void {
    const stats = this.stats.get(kind) ?? { reused: 0, read: 0 }
    stats[field]++
    this.stats.set(kind, stats)
    if (statsOut) statsOut[field]++
  }

  /**
   * The last result for (`kind`, `path`) when the file did not change, else `load()`.
   * `kind` keeps different results for the same path apart (e.g. a parsed work order vs. raw text).
   */
  async read<T>(
    kind: string,
    path: string,
    load: () => Promise<T>,
    keep: (value: T) => boolean,
    opts?: CtReadOptions,
  ): Promise<T> {
    const key = `${kind}\u0000${path}`
    const generation = this.generation
    let stamp: FileStamp | null = fileStampOf(opts?.knownStamp)
    if (!stamp) {
      try {
        stamp = fileStampOf(await this.stat(path))
      } catch {
        stamp = null
      }
    }
    const entry = this.entries.get(key)
    if (stamp && entry && entry.stamp.mtimeMs === stamp.mtimeMs && entry.stamp.size === stamp.size) {
      this.count(kind, 'reused', opts?.statsOut)
      return entry.value as T
    }
    if (stamp) {
      const inflightKey = `${generation}\u0000${key}\u0000${stamp.mtimeMs}:${stamp.size}`
      const existing = this.inflight.get(inflightKey)
      if (existing) {
        this.count(kind, 'reused', opts?.statsOut)
        return existing as Promise<T>
      }
      this.count(kind, 'read', opts?.statsOut)
      let promise!: Promise<T>
      promise = (async () => {
        try {
          const value = await load()
          if (generation === this.generation) {
            if (keep(value)) this.entries.set(key, { stamp, value })
            else this.entries.delete(key)
          }
          return value
        } finally {
          if (this.inflight.get(inflightKey) === promise) this.inflight.delete(inflightKey)
        }
      })()
      this.inflight.set(inflightKey, promise)
      return promise
    }
    this.count(kind, 'read', opts?.statsOut)
    const value = await load()
    if (generation === this.generation) this.entries.delete(key)
    return value
  }

  /** Forget results of `kind` whose path is not in `paths` (files that left the directory). */
  retain(kind: string, paths: Iterable<string>): void {
    const prefix = `${kind}\u0000`
    const keepKeys = new Set<string>()
    for (const p of paths) keepKeys.add(prefix + p)
    for (const key of this.entries.keys()) {
      if (key.startsWith(prefix) && !keepKeys.has(key)) this.entries.delete(key)
    }
  }
}

function defaultStat(path: string): Promise<unknown> {
  const stat = window.electronAPI?.fs?.stat
  return typeof stat === 'function' ? stat(path) : Promise.resolve(null)
}

/** `cache.read(...)`, or just `load()` without a cache. */
export function cachedRead<T>(
  cache: CtReadCache | null | undefined,
  kind: string,
  path: string,
  load: () => Promise<T>,
  keep: (value: T) => boolean,
  opts?: CtReadOptions,
): Promise<T> {
  if (cache) return cache.read(kind, path, load, keep, opts)
  if (opts?.statsOut) opts.statsOut.read++
  return load()
}

/**
 * `cachedRead` for many files, `CT_READ_CONCURRENCY` at a time; results in the order of `paths`.
 * With a cache, results of `kind` for paths not in this call are forgotten afterwards.
 */
export async function cachedReadMany<T>(
  cache: CtReadCache | null | undefined,
  kind: string,
  paths: readonly string[],
  load: (path: string, index: number) => Promise<T>,
  keep: (value: T) => boolean,
  opts?: CtReadManyOptions,
): Promise<T[]> {
  const out = new Array<T>(paths.length)
  let next = 0
  const worker = async () => {
    while (next < paths.length) {
      const i = next++
      out[i] = await cachedRead(cache, kind, paths[i], () => load(paths[i], i), keep, {
        knownStamp: opts?.knownStamps?.get(paths[i]),
        statsOut: opts?.statsOut,
      })
    }
  }
  await Promise.all(Array.from({ length: Math.min(CT_READ_CONCURRENCY, paths.length) }, worker))
  cache?.retain(kind, paths)
  return out
}

// ─── Shared per-workspace LRU pool (ControlTowerPanel + InboxDataSource) ───

interface WorkspaceCacheSlot {
  cache: CtReadCache
  snapshot?: unknown
}

let boundReadFileFn: unknown = null
const sharedWorkspacePool = new Map<string, WorkspaceCacheSlot>()

function ensurePoolBinding(): void {
  const current = typeof window !== 'undefined' ? window.electronAPI?.fs?.readFile : undefined
  if (current !== boundReadFileFn) {
    for (const slot of sharedWorkspacePool.values()) slot.cache.clear()
    sharedWorkspacePool.clear()
    boundReadFileFn = current
  }
}

function touchSlot(key: string): WorkspaceCacheSlot {
  ensurePoolBinding()
  const existing = sharedWorkspacePool.get(key)
  if (existing) {
    // Move to MRU end
    sharedWorkspacePool.delete(key)
    sharedWorkspacePool.set(key, existing)
    return existing
  }
  const slot: WorkspaceCacheSlot = { cache: new CtReadCache() }
  sharedWorkspacePool.set(key, slot)
  while (sharedWorkspacePool.size > CT_SHARED_CACHE_MAX_WORKSPACES) {
    const oldestKey = sharedWorkspacePool.keys().next().value
    if (oldestKey === undefined) break
    sharedWorkspacePool.get(oldestKey)?.cache.clear()
    sharedWorkspacePool.delete(oldestKey)
  }
  return slot
}

/**
 * Shared `CtReadCache` for `folder` (LRU up to `CT_SHARED_CACHE_MAX_WORKSPACES` workspaces).
 * Survives workspace switches and is shared between `ControlTowerPanel` and `InboxDataSource`,
 * so returning to a visited workspace does not re-read unchanged work orders.
 */
export function getSharedCtReadCache(folder: string): CtReadCache {
  return touchSlot(toPathKey(folder)).cache
}

/** Read the last UI snapshot cached for `folder` (if any), for instant workspace-switch rendering. */
export function getWorkspacePanelSnapshot<T>(folder: string | null | undefined): T | null {
  if (!folder) return null
  ensurePoolBinding()
  const key = toPathKey(folder)
  const slot = sharedWorkspacePool.get(key)
  if (!slot || slot.snapshot === undefined) return null
  sharedWorkspacePool.delete(key)
  sharedWorkspacePool.set(key, slot)
  return slot.snapshot as T
}

/** Store or update the UI snapshot for `folder` in the shared LRU pool. */
export function setWorkspacePanelSnapshot<T>(folder: string | null | undefined, updater: (prev: T | null) => T): void {
  if (!folder) return
  const slot = touchSlot(toPathKey(folder))
  const prev = slot.snapshot === undefined ? null : (slot.snapshot as T)
  slot.snapshot = updater(prev)
}

/** Clear cached file results & UI snapshot for one workspace (manual ↻) or all workspaces (tests). */
export function clearSharedCtReadCache(folder?: string | null): void {
  if (!folder) {
    for (const slot of sharedWorkspacePool.values()) slot.cache.clear()
    sharedWorkspacePool.clear()
    return
  }
  const key = toPathKey(folder)
  const slot = sharedWorkspacePool.get(key)
  if (slot) {
    slot.cache.clear()
    sharedWorkspacePool.delete(key)
  }
}

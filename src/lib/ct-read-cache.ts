/**
 * PLAN-077 W5 / T1141: skip CT files that did not change since the last read.
 *
 * The Control Tower panel (`ControlTowerPanel.tsx` `reloadAll`) and the Inbox data source
 * (`inbox/InboxDataSource.tsx` `loadInboxFiles`) re-read every hot work order on each `fs:changed`
 * for `_ct-workorders/`; for a remote workspace that sends all of them (≈ 9.4 MB in this repo) again.
 * Before a read, `fs:stat` is asked for the file's `mtimeMs` / `size`: both equal to the stamp taken
 * before the last read → the last result is reused (its parse included); otherwise the file is read.
 *
 * 🔴 Rules (the shown data must be the same with and without the cache):
 *   - reuse only when `mtimeMs` AND `size` are equal; `fs:stat` failing, a missing file (`null`), or an
 *     answer of another shape (an older bat-server) → read, and keep nothing;
 *   - a result is kept only when the caller's `keep` says so (a successful read): an error or a missing
 *     file is read again next time;
 *   - the stamp is taken BEFORE the read, so a write between the two makes the next round read again;
 *   - `clear()` (manual ↻) drops everything; a read that started before `clear()` does not put its
 *     result back and is not shared with a read after it;
 *   - memory only; no new IPC (`fs:stat` / `fs:readFile` / `fs:readdir` as before); nothing about file
 *     content or paths is logged here.
 *
 * T1186 (refs PR #43): a caller that listed the directory with `fs:readdir(dir, { withStats: true })`
 * passes the entries' stamps (`stampsFromReaddirEntries` → `knownStamps`); a usable one replaces the
 * `fs:stat` call (the listing also happens before the read, so the rule above holds). An entry without
 * a usable stamp (an older bat-server ignores the option, the file vanished, another shape) → `fs:stat`
 * as before.
 *
 * T1190: the panel's `reloadAll` lists `_ct-workorders/` once (`createCtDirListing`) and hands that listing
 * to the work orders and to the root files read by a fixed path (`stampOf(name)`), so one round needs no
 * `fs:stat` for them; a loader called on its own (no listing) stats as before.
 *
 * T1187 (refs PR #43, U-281: B, D1101) — one cache per workspace, shared and kept across switches:
 *   - `getSharedCtReadCache(folder)`: the panel and the Inbox of one renderer use the same cache for a
 *     folder; the last `CT_SHARED_CACHE_MAX_WORKSPACES` (8) folders are kept (LRU), so returning to a
 *     visited workspace re-reads only what changed. Each window (detached, remote profile) has its own
 *     renderer, so its own pool: nothing is shared across windows.
 *   - one `kind` = one result shape: both callers read a kind through the same function here
 *     (`readCtFileCached` for `ct-file`, `readCtWorkOrdersCached` for `order`), so a result handed from
 *     one caller to the other (kept or shared in flight) is always of the shape the other expects.
 *   - in-flight sharing: the same (kind, path, stamp) asked for while a read is running gets that read's
 *     promise (each file read and parsed once on a cold switch, panel and Inbox together).
 *   - the drift telemetry (`ctDrift.log`) is sent where a work order is parsed (`loadCtWorkOrder`), i.e.
 *     once per change of the file, whichever caller parsed it.
 *   - ↻ (`clearSharedCtReadCache(folder)`) clears the folder's cache in place and drops its snapshot;
 *     the slot stays, so both callers keep sharing it.
 *   - the pool key is `toFolderIdentityKey` (lowercased only for a Windows path).
 *   - `peekWorkspacePanelSnapshot` / `setWorkspacePanelSnapshot`: the panel's last shown data per folder,
 *     shown at once when switching back (then corrected by the re-read). Peeking never changes the LRU
 *     order (it is called during render).
 *
 * Without a cache (`null`) the helpers just run `load` — the result is exactly the uncached path.
 */
import { parseWorkOrder, type WorkOrder } from '../types/control-tower'
import { parseDecisionIndexArchive, type DecisionEntry } from '../types/decision-log'
import { CT_FILE_READ_LIMIT_BYTES } from './file-read-limit'
import { toFolderIdentityKey } from '../utils/filePathKey'

/** What `fs:stat` answered, when it is usable to tell an unchanged file. */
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

/**
 * T1186: `path → stamp` from `fs:readdir(dir, { withStats: true })` entries; entries without a usable
 * `mtimeMs` / `size` (an older bat-server, a file whose stat failed, a directory) are left out.
 */
export function stampsFromReaddirEntries(
  entries: ReadonlyArray<{ path: string; isDirectory?: boolean; mtimeMs?: unknown; size?: unknown }>,
): Map<string, FileStamp> {
  const stamps = new Map<string, FileStamp>()
  for (const entry of entries) {
    if (entry.isDirectory) continue
    const stamp = fileStampOf(entry)
    if (stamp) stamps.set(entry.path, stamp)
  }
  return stamps
}

/** An entry of `fs:readdir` as the CT readers use it (`mtimeMs` / `size` only with `{ withStats: true }`). */
export interface CtListedEntry {
  name: string
  path: string
  isDirectory: boolean
  mtimeMs?: number
  size?: number
}

/**
 * T1190: one round's listing of `_ct-workorders/` (`fs:readdir(dir, { withStats: true })`), shared by the
 * panel's loaders of one `reloadAll`: the work orders use `entries`, the files read by a fixed path at the
 * directory root (`_bug-tracker.md`, `_backlog.md`, `_decision-log.md`, `_tower-state.md`,
 * `_tower-config.yaml`) use `stampOf(name)` instead of their own `fs:stat`.
 *
 * 🔴 `stampOf` never throws: a failed listing, an answer that is not an array, a name not listed (or listed
 * as a directory), or an entry without a usable stamp (an older bat-server ignores `withStats`) → `undefined`,
 * and the reader falls back to `fs:stat` as before. The listing is asked for before any of the reads, so the
 * "stamp before the read" rule of T1141 holds.
 */
export interface CtDirListing {
  /** The directory listed (`<folder>/_ct-workorders`). */
  readonly dir: string
  /** `fs:readdir`'s answer as is (rejects when it rejects). */
  readonly entries: Promise<unknown>
  /** The listed stamp of the root file `name`, or `undefined` ("unknown: `fs:stat` it"). */
  stampOf(name: string): Promise<FileStamp | undefined>
}

/** T1190: a `CtDirListing` over the promise of one `fs:readdir(dir, { withStats: true })`. */
export function createCtDirListing(dir: string, entries: Promise<unknown>): CtDirListing {
  // the loaders that await it handle a rejection; this only keeps it from being reported as unhandled
  entries.catch(() => {})
  let byName: Promise<Map<string, FileStamp>> | null = null
  const stamps = () => {
    byName ??= entries.then(
      value => {
        const out = new Map<string, FileStamp>()
        if (!Array.isArray(value)) return out
        for (const entry of value as ReadonlyArray<Partial<CtListedEntry> | null>) {
          if (!entry || typeof entry !== 'object' || entry.isDirectory || typeof entry.name !== 'string') continue
          const stamp = fileStampOf(entry)
          if (stamp) out.set(entry.name, stamp)
        }
        return out
      },
      () => new Map<string, FileStamp>(),
    )
    return byName
  }
  return {
    dir,
    entries,
    stampOf: async name => (await stamps()).get(name),
  }
}

/**
 * T1190: `value` is a `CtDirListing` of `dir` (a loader may also be called with no argument, or as an
 * event handler with an event: those get `null`, i.e. `fs:stat` as before).
 */
export function ctDirListingFor(value: unknown, dir: string | null | undefined): CtDirListing | null {
  if (!value || typeof value !== 'object' || !dir) return null
  const listing = value as Partial<CtDirListing>
  if (listing.dir !== dir || typeof listing.stampOf !== 'function' || typeof (listing.entries as { then?: unknown } | undefined)?.then !== 'function') return null
  return listing as CtDirListing
}

/** Counts per `kind` since the last `takeStats(kind)` (tests and the one-line debug log). */
export interface CtReadStats {
  /** files whose last result was reused, or that joined a read already running (no `fs:readFile`) */
  reused: number
  /** files read (`load` ran) */
  read: number
}

interface Entry {
  stamp: FileStamp
  value: unknown
}

/** How many files are stat-ed / read at the same time by `cachedReadMany`. */
export const CT_READ_CONCURRENCY = 8

/** T1187: workspaces whose cache (and panel snapshot) one renderer keeps (LRU). */
export const CT_SHARED_CACHE_MAX_WORKSPACES = 8

export class CtReadCache {
  private entries = new Map<string, Entry>()
  private inflight = new Map<string, Promise<unknown>>()
  private generation = 0
  private stats = new Map<string, CtReadStats>()

  constructor(private readonly stat: (path: string) => Promise<unknown> = defaultStat) {}

  /** Drop every kept result, and stop sharing reads that are still running (manual ↻, LRU eviction). */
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
   * `kind` keeps different results for the same path apart (e.g. a parsed work order vs. raw text);
   * 🔴 every caller of one kind passes the same `load` / `keep` (T1187: the shared functions below).
   * `statsOut` (T1187): this call's own counts, so two callers of a shared cache do not mix theirs.
   */
  async read<T>(
    kind: string,
    path: string,
    load: () => Promise<T>,
    keep: (value: T) => boolean,
    knownStamp?: unknown,
    statsOut?: CtReadStats,
  ): Promise<T> {
    const key = `${kind}\u0000${path}`
    const generation = this.generation
    // T1186: a usable stamp from `fs:readdir` `{ withStats: true }` replaces `fs:stat`
    let stamp: FileStamp | null = fileStampOf(knownStamp)
    if (!stamp) {
      try {
        stamp = fileStampOf(await this.stat(path))
      } catch {
        stamp = null
      }
    }
    // a clear() while stat-ing: this read belongs to the new round
    const entry = generation === this.generation ? this.entries.get(key) : undefined
    if (stamp && entry && entry.stamp.mtimeMs === stamp.mtimeMs && entry.stamp.size === stamp.size) {
      this.count(kind, 'reused', statsOut)
      return entry.value as T
    }
    if (!stamp) {
      this.count(kind, 'read', statsOut)
      const value = await load()
      if (generation === this.generation) this.entries.delete(key)
      return value
    }
    // T1187: the same file at the same stamp already being read (the other caller) → share that read
    const flightKey = `${generation}\u0000${key}\u0000${stamp.mtimeMs}:${stamp.size}`
    const running = this.inflight.get(flightKey)
    if (running) {
      this.count(kind, 'reused', statsOut)
      return running as Promise<T>
    }
    this.count(kind, 'read', statsOut)
    const kept = stamp
    // assigned below; read only in `finally`, which runs after the assignment (the body awaits `load()` first)
    let promise!: Promise<T>
    promise = (async () => {
      try {
        const value = await load()
        if (generation === this.generation) {
          if (keep(value)) this.entries.set(key, { stamp: kept, value })
          else this.entries.delete(key)
        }
        return value
      } finally {
        if (this.inflight.get(flightKey) === promise) this.inflight.delete(flightKey)
      }
    })()
    this.inflight.set(flightKey, promise)
    return promise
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
  knownStamp?: unknown,
  statsOut?: CtReadStats,
): Promise<T> {
  if (cache) return cache.read(kind, path, load, keep, knownStamp, statsOut)
  if (statsOut) statsOut.read++
  return load()
}

/**
 * `cachedRead` for many files, `CT_READ_CONCURRENCY` at a time; results in the order of `paths`.
 * With a cache, results of `kind` for paths not in this call are forgotten afterwards.
 * T1186: `knownStamps` (`stampsFromReaddirEntries`) saves the `fs:stat` of each path it has.
 */
export async function cachedReadMany<T>(
  cache: CtReadCache | null | undefined,
  kind: string,
  paths: readonly string[],
  load: (path: string, index: number) => Promise<T>,
  keep: (value: T) => boolean,
  knownStamps?: ReadonlyMap<string, FileStamp>,
  statsOut?: CtReadStats,
): Promise<T[]> {
  const out = new Array<T>(paths.length)
  let next = 0
  const worker = async () => {
    while (next < paths.length) {
      const i = next++
      out[i] = await cachedRead(cache, kind, paths[i], () => load(paths[i], i), keep, knownStamps?.get(paths[i]), statsOut)
    }
  }
  await Promise.all(Array.from({ length: Math.min(CT_READ_CONCURRENCY, paths.length) }, worker))
  cache?.retain(kind, paths)
  return out
}

// ─── T1187: the reads both callers share (one function per kind = one result shape) ───

/**
 * T0708 (BUG-172): a CT file that exists but could not be read — `fs:readFile` refuses files over
 * its limit (`File too large`, with `size`). Shown as an error, never as an empty list.
 * T1139 (PLAN-077 W1): CT reads ask for `CT_FILE_READ_LIMIT_BYTES` (4 MiB); the host answers the
 * limit it applied as `limit` (an older bat-server ignores the option: 512 KiB, no `limit`).
 */
export interface CtReadError {
  /** Path shown to the user, relative to the workspace folder */
  file: string
  error: string
  size?: number
  /** T1139: the limit the host applied (absent from an older bat-server ⇒ 512 KiB) */
  limit?: number
}

export type CtFileRead =
  | { kind: 'loaded'; content: string }
  | { kind: 'missing' }
  | { kind: 'error'; error: CtReadError }

/** T1139: every CT read passes this (one place; see src/lib/file-read-limit.ts). */
export const CT_READ_OPTIONS = { maxBytes: CT_FILE_READ_LIMIT_BYTES } as const

/**
 * Read a CT file and tell "missing" apart from "unreadable". `fs:readFile` reports a missing file
 * as `Failed to read file`, so any error other than `File too large` is checked with `fs:stat`
 * (as loadTowerOverview does): no stat → missing, keeping the empty-list behaviour.
 * `file` is the path relative to the workspace folder (`_ct-workorders/<name>`), the same for every caller.
 */
export async function readCtFile(path: string, file: string): Promise<CtFileRead> {
  let result: { content?: string | null; error?: string; size?: number; limit?: number }
  try {
    result = await window.electronAPI.fs.readFile(path, CT_READ_OPTIONS)
  } catch (err) {
    result = { error: err instanceof Error ? err.message : 'Failed to read file' }
  }
  if (result.content != null) return { kind: 'loaded', content: result.content }
  if (result.error === 'File too large') {
    return { kind: 'error', error: { file, error: result.error, size: result.size, ...(typeof result.limit === 'number' ? { limit: result.limit } : {}) } }
  }
  let exists = false
  try {
    exists = !!(await window.electronAPI.fs.stat(path))
  } catch {
    exists = false
  }
  return exists ? { kind: 'error', error: { file, error: result.error ?? 'Failed to read file' } } : { kind: 'missing' }
}

/**
 * T1141: `readCtFile`, skipped when the file did not change since its last successful read; kind `ct-file`
 * for the panel and the Inbox alike (T1187). T1186: `knownStamp` from a `{ withStats: true }` listing.
 */
export function readCtFileCached(cache: CtReadCache | null | undefined, path: string, file: string, knownStamp?: unknown): Promise<CtFileRead> {
  return cachedRead(cache, 'ct-file', path, () => readCtFile(path, file), read => read.kind === 'loaded', knownStamp)
}

/** PLAN-080 / T1195: one decision index archive file (`_archive/decisions/_decision-index-*.md`), parsed. */
export type CtDecisionIndexLoad =
  | { kind: 'loaded'; entries: DecisionEntry[] }
  | { kind: 'missing' }
  | { kind: 'error'; error: CtReadError }

/**
 * T1195: read and parse one decision index archive file, kind `decision-index`; only a parsed file is kept
 * (a missing / unreadable one is read again next round). The file is not at the root of `_ct-workorders/`,
 * so its stamp comes from `fs:stat` (T1141), never from the root listing. `file` = the path shown to the user.
 */
export function readDecisionIndexArchiveCached(cache: CtReadCache | null | undefined, path: string, file: string): Promise<CtDecisionIndexLoad> {
  return cachedRead<CtDecisionIndexLoad>(cache, 'decision-index', path, async () => {
    const read = await readCtFile(path, file)
    return read.kind === 'loaded' ? { kind: 'loaded', entries: parseDecisionIndexArchive(read.content) } : read
  }, load => load.kind === 'loaded')
}

/** One hot work order as the panel and the Inbox need it — parsed once per file change. */
export type CtOrderLoad =
  | { kind: 'loaded'; order: WorkOrder }
  | { kind: 'missing' }
  | { kind: 'error'; error: CtReadError }

/**
 * Read and parse one hot work order (`_ct-workorders/<name>`).
 * T0348 / BUG-078 — silent fire-and-forget drift telemetry (IO + log path live in the main process, D090).
 * T1187: sent here, where the order is parsed, so it goes out once per change of the file whichever
 * caller (panel or Inbox) parsed it first.
 */
export async function loadCtWorkOrder(path: string, name: string): Promise<CtOrderLoad> {
  const read = await readCtFile(path, `_ct-workorders/${name}`)
  if (read.kind !== 'loaded') return read
  const order = parseWorkOrder(name, read.content)
  if (order.parseWarnings && order.parseWarnings.length > 0 && window.electronAPI?.ctDrift) {
    window.electronAPI.ctDrift.log(name, order.parseWarnings).catch(() => {})
  }
  return { kind: 'loaded', order }
}

/** The hot work orders `files` (in order), kind `order`; only a parsed order is kept. */
export function readCtWorkOrdersCached(
  cache: CtReadCache | null | undefined,
  files: ReadonlyArray<{ name: string; path: string }>,
  knownStamps?: ReadonlyMap<string, FileStamp>,
  statsOut?: CtReadStats,
): Promise<CtOrderLoad[]> {
  return cachedReadMany<CtOrderLoad>(cache, 'order', files.map(f => f.path), (path, i) => loadCtWorkOrder(path, files[i].name),
    load => load.kind === 'loaded', knownStamps, statsOut)
}

// ─── T1187: the per-renderer pool (ControlTowerPanel + InboxDataSource) ───

interface WorkspaceSlot {
  cache: CtReadCache
  snapshot?: unknown
}

const pool = new Map<string, WorkspaceSlot>()
/**
 * The `fs:readFile` the pool's results came from. Tests install a new `window.electronAPI` per test; a
 * different one starts an empty pool (in the app it never changes within a renderer).
 */
let boundReadFile: unknown = null

function currentReadFile(): unknown {
  return typeof window !== 'undefined' ? window.electronAPI?.fs?.readFile : undefined
}

function syncBinding(): void {
  const current = currentReadFile()
  if (current === boundReadFile) return
  for (const slot of pool.values()) slot.cache.clear()
  pool.clear()
  boundReadFile = current
}

function touchSlot(folder: string): WorkspaceSlot {
  syncBinding()
  const key = toFolderIdentityKey(folder)
  const existing = pool.get(key)
  if (existing) {
    pool.delete(key)
    pool.set(key, existing) // most recently used last
    return existing
  }
  const slot: WorkspaceSlot = { cache: new CtReadCache() }
  pool.set(key, slot)
  while (pool.size > CT_SHARED_CACHE_MAX_WORKSPACES) {
    const oldest = pool.keys().next().value
    if (oldest === undefined) break
    pool.get(oldest)?.cache.clear()
    pool.delete(oldest)
  }
  return slot
}

/**
 * The shared `CtReadCache` of `folder` (marks it most recently used). Ask for it at each load rather
 * than holding it: an evicted folder gets a new cache the next time, never a detached one.
 */
export function getSharedCtReadCache(folder: string): CtReadCache {
  return touchSlot(folder).cache
}

/** The panel's last snapshot of `folder`, or null. 🔴 Pure (called during render): no LRU move, no write. */
export function peekWorkspacePanelSnapshot<T>(folder: string | null | undefined): T | null {
  if (!folder || currentReadFile() !== boundReadFile) return null
  const slot = pool.get(toFolderIdentityKey(folder))
  return slot && slot.snapshot !== undefined ? (slot.snapshot as T) : null
}

/** Store the panel's snapshot of `folder` (called after a load applied its result, never during render). */
export function setWorkspacePanelSnapshot<T>(folder: string | null | undefined, update: (prev: T | null) => T): void {
  if (!folder) return
  const slot = touchSlot(folder)
  slot.snapshot = update(slot.snapshot === undefined ? null : (slot.snapshot as T))
}

/**
 * ↻ for `folder`: its cache is cleared in place and its snapshot dropped; the slot stays in the pool, so
 * the panel and the Inbox keep sharing it. Without `folder` (tests): the whole pool is dropped.
 */
export function clearSharedCtReadCache(folder?: string | null): void {
  if (!folder) {
    for (const slot of pool.values()) slot.cache.clear()
    pool.clear()
    return
  }
  syncBinding()
  const slot = pool.get(toFolderIdentityKey(folder))
  if (!slot) return
  slot.cache.clear()
  slot.snapshot = undefined
}

/** Folders in the pool, least recently used first (tests). */
export function sharedCtReadCacheFolders(): string[] {
  syncBinding()
  return [...pool.keys()]
}

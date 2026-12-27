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
 *   - `clear()` (manual ↻, workspace switch, panel hidden) drops everything; a read that started before
 *     `clear()` does not put its result back;
 *   - memory only; no new IPC (`fs:stat` / `fs:readFile` / `fs:readdir` as before); nothing about file
 *     content or paths is logged here.
 *
 * T1186 (refs PR #43): a caller that listed the directory with `fs:readdir(dir, { withStats: true })`
 * passes the entries' stamps (`stampsFromReaddirEntries` → `knownStamps`); a usable one replaces the
 * `fs:stat` call (the listing also happens before the read, so the rule above holds). An entry without
 * a usable stamp (an older bat-server ignores the option, the file vanished, another shape) → `fs:stat`
 * as before.
 *
 * Without a cache (`null`) the helpers just run `load` — the result is exactly the uncached path.
 */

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

/** Counts per `kind` since the last `takeStats(kind)` (tests and the one-line debug log). */
export interface CtReadStats {
  /** files whose last result was reused (no `fs:readFile`) */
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

export class CtReadCache {
  private entries = new Map<string, Entry>()
  private generation = 0
  private stats = new Map<string, CtReadStats>()

  constructor(private readonly stat: (path: string) => Promise<unknown> = defaultStat) {}

  /** Drop every kept result (manual ↻, workspace switch, panel hidden). */
  clear(): void {
    this.generation++
    this.entries.clear()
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

  private count(kind: string, field: keyof CtReadStats): void {
    const stats = this.stats.get(kind) ?? { reused: 0, read: 0 }
    stats[field]++
    this.stats.set(kind, stats)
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
    knownStamp?: unknown,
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
    const entry = this.entries.get(key)
    if (stamp && entry && entry.stamp.mtimeMs === stamp.mtimeMs && entry.stamp.size === stamp.size) {
      this.count(kind, 'reused')
      return entry.value as T
    }
    this.count(kind, 'read')
    const value = await load()
    if (generation !== this.generation) return value
    if (stamp && keep(value)) this.entries.set(key, { stamp, value })
    else this.entries.delete(key)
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
  knownStamp?: unknown,
): Promise<T> {
  return cache ? cache.read(kind, path, load, keep, knownStamp) : load()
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
): Promise<T[]> {
  const out = new Array<T>(paths.length)
  let next = 0
  const worker = async () => {
    while (next < paths.length) {
      const i = next++
      out[i] = await cachedRead(cache, kind, paths[i], () => load(paths[i], i), keep, knownStamps?.get(paths[i]))
    }
  }
  await Promise.all(Array.from({ length: Math.min(CT_READ_CONCURRENCY, paths.length) }, worker))
  cache?.retain(kind, paths)
  return out
}

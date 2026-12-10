/**
 * T1100 / BUG-273: renderer long-task log. Logging only — nothing here changes what the renderer does.
 *
 * A `PerformanceObserver` watches `longtask` entries (main-thread tasks over 50 ms, reported by Chromium after
 * the task ends). Tasks of at least `LONG_TASK_LOG_THRESHOLD_MS` are logged through the main-process logger
 * (`window.electronAPI.debug.log`, CLAUDE.md Logging rule) as
 *
 *   [renderer-longtask] ~<longest>ms
 *   [renderer-longtask] ~<longest>ms (<n> tasks, ~<total>ms total within 1000ms)
 *
 * Tasks reported within `LONG_TASK_LOG_WINDOW_MS` of the first one are merged into one line, so at most one
 * line per window is written. 🔴 Only durations: no entry name, attribution, URL or page content.
 */

/** Long tasks at least this long are logged. */
export const LONG_TASK_LOG_THRESHOLD_MS = 1_000
/** Tasks reported within this window of the first one share one log line. */
export const LONG_TASK_LOG_WINDOW_MS = 1_000

export interface LongTaskLoggerDeps {
  log(message: string): void
  setTimeout?: (fn: () => void, ms: number) => unknown
  thresholdMs?: number
  windowMs?: number
}

export interface LongTaskLogger {
  /** One long task's duration in ms. */
  record(durationMs: number): void
  /** Write the pending line now (if any). */
  flush(): void
}

export function formatLongTask(longestMs: number, count: number, totalMs: number, windowMs: number = LONG_TASK_LOG_WINDOW_MS): string {
  const head = `[renderer-longtask] ~${Math.round(longestMs)}ms`
  return count > 1 ? `${head} (${count} tasks, ~${Math.round(totalMs)}ms total within ${windowMs}ms)` : head
}

export function createLongTaskLogger(deps: LongTaskLoggerDeps): LongTaskLogger {
  const schedule = deps.setTimeout ?? ((fn: () => void, ms: number) => setTimeout(fn, ms))
  const thresholdMs = deps.thresholdMs ?? LONG_TASK_LOG_THRESHOLD_MS
  const windowMs = deps.windowMs ?? LONG_TASK_LOG_WINDOW_MS
  let pending: { longest: number; count: number; total: number } | null = null

  const flush = () => {
    const p = pending
    pending = null
    if (!p) return
    try { deps.log(formatLongTask(p.longest, p.count, p.total, windowMs)) } catch { /* never throw into the observer */ }
  }

  return {
    record(durationMs: number) {
      if (!Number.isFinite(durationMs) || durationMs < thresholdMs) return
      if (pending) {
        pending.count++
        pending.total += durationMs
        if (durationMs > pending.longest) pending.longest = durationMs
        return
      }
      pending = { longest: durationMs, count: 1, total: durationMs }
      schedule(flush, windowMs)
    },
    flush,
  }
}

/**
 * Start observing `longtask` entries. Returns a stop function; a no-op when the renderer has no
 * `PerformanceObserver` or does not support `longtask` (then nothing is logged).
 */
export function installLongTaskLog(log: (message: string) => void): () => void {
  try {
    const Observer = (globalThis as { PerformanceObserver?: typeof PerformanceObserver }).PerformanceObserver
    if (!Observer || !Observer.supportedEntryTypes?.includes('longtask')) return () => undefined
    const logger = createLongTaskLogger({ log })
    const observer = new Observer(list => {
      for (const entry of list.getEntries()) logger.record(entry.duration)
    })
    observer.observe({ type: 'longtask' })
    return () => {
      observer.disconnect()
      logger.flush()
    }
  } catch {
    return () => undefined
  }
}

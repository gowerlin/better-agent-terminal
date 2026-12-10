/**
 * T1100 / BUG-273: main-process event-loop stall log. Logging only — nothing here changes what BAT does.
 *
 * A timer ticks every `MAIN_STALL_CHECK_INTERVAL_MS`; each tick measures the real gap since the previous
 * tick with a monotonic clock (`performance.now()`, never the wall clock). When the gap is later than the
 * interval by at least `MAIN_STALL_THRESHOLD_MS`, the event loop was blocked (or the process was not
 * scheduled) for about that long, and one line is logged:
 *
 *   [main-stall] ~<late>ms (timer gap <gap>ms, expected <interval>ms)
 *
 * The line can only be written once the main process runs again, so the log timestamp is the END of the
 * stall; it started about <late> ms earlier. System sleep also shows up as one large stall on platforms
 * whose monotonic clock keeps counting during sleep (look for `System resumed from sleep` next to it).
 *
 * The timer is `unref`'d (never keeps the process alive). No electron import, nothing read at import time
 * (CLAUDE.md Logging rule ②); `main.ts` only starts it from `app.whenReady`.
 */
import { performance } from 'perf_hooks'

/** How often the stall timer ticks. */
export const MAIN_STALL_CHECK_INTERVAL_MS = 1_000
/** A tick at least this much later than expected is logged. */
export const MAIN_STALL_THRESHOLD_MS = 2_000

export interface MainStallMonitorDeps {
  /** Where the `[main-stall]` line goes (main.ts: `logger.warn`). */
  warn(message: string): void
  /** Monotonic clock in ms. Default `performance.now()`. */
  now?: () => number
  /** Test seams. */
  setInterval?: (fn: () => void, ms: number) => { unref?: () => unknown }
  clearInterval?: (handle: unknown) => void
  intervalMs?: number
  thresholdMs?: number
}

export interface MainStallMonitor {
  stop(): void
}

/** The `[main-stall]` line for a tick that came `gapMs` after the previous one (exported for tests / docs). */
export function formatMainStall(gapMs: number, intervalMs: number = MAIN_STALL_CHECK_INTERVAL_MS): string {
  const late = Math.round(gapMs - intervalMs)
  return `[main-stall] ~${late}ms (timer gap ${Math.round(gapMs)}ms, expected ${intervalMs}ms)`
}

export function startMainStallMonitor(deps: MainStallMonitorDeps): MainStallMonitor {
  const now = deps.now ?? (() => performance.now())
  const setTimer = deps.setInterval ?? ((fn: () => void, ms: number) => setInterval(fn, ms))
  const clearTimer = deps.clearInterval ?? ((handle: unknown) => clearInterval(handle as ReturnType<typeof setInterval>))
  const intervalMs = deps.intervalMs ?? MAIN_STALL_CHECK_INTERVAL_MS
  const thresholdMs = deps.thresholdMs ?? MAIN_STALL_THRESHOLD_MS

  let last = now()
  let stopped = false
  const handle = setTimer(() => {
    if (stopped) return
    const t = now()
    const gap = t - last
    last = t
    if (gap - intervalMs >= thresholdMs) {
      try { deps.warn(formatMainStall(gap, intervalMs)) } catch { /* logging must never throw into the timer */ }
    }
  }, intervalMs)
  try { handle.unref?.() } catch { /* ignore */ }

  return {
    stop() {
      if (stopped) return
      stopped = true
      clearTimer(handle)
    },
  }
}

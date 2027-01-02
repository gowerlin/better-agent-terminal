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
 *
 * T1204: the line ends with what the window was showing when the first task of the line was reported
 * (`formatLongTaskContext`), e.g. ` right=inbox terminals=14 orders=87`:
 *   - `right=` the right sidebar tab (a `DOCKABLE_PANELS` member), `collapsed`, `none` (no panel docked
 *     right) or `other` (a saved value BAT does not know);
 *   - `terminals=` terminal tabs in this window's store;
 *   - `orders=` work order files of the active workspace's `_ct-workorders/` (left out when not loaded or
 *     the folder has none).
 * 🔴 Only enum values and numbers (no path, workspace name, tab title, file name or content), and taken
 * from snapshots already in memory (localStorage + stores): no file read and no IPC during a long task.
 */
import { DOCKABLE_PANELS, normalizeDockingConfig } from '../types'

/** Long tasks at least this long are logged. */
export const LONG_TASK_LOG_THRESHOLD_MS = 1_000
/** Tasks reported within this window of the first one share one log line. */
export const LONG_TASK_LOG_WINDOW_MS = 1_000

export interface LongTaskLoggerDeps {
  log(message: string): void
  /**
   * T1204: the window's state when the first task of a line is reported (`formatLongTaskContext` output,
   * starting with a space, or ''). Called once per line; a throw leaves the state out.
   */
  context?: () => string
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

export function formatLongTask(longestMs: number, count: number, totalMs: number, windowMs: number = LONG_TASK_LOG_WINDOW_MS, context: string = ''): string {
  const head = `[renderer-longtask] ~${Math.round(longestMs)}ms`
  return (count > 1 ? `${head} (${count} tasks, ~${Math.round(totalMs)}ms total within ${windowMs}ms)` : head) + context
}

/** T1204: `right=` value for a right sidebar tab that is not collapsed. */
export type LongTaskRightPanel = (typeof DOCKABLE_PANELS)[number] | 'collapsed' | 'none' | 'other'

export interface LongTaskContext {
  rightPanel?: LongTaskRightPanel | null
  terminals?: number | null
  orders?: number | null
}

const isCount = (n: unknown): n is number => typeof n === 'number' && Number.isInteger(n) && n >= 0

/**
 * T1204: ` right=<enum> terminals=<n> orders=<n>`; a field that is missing / not a valid value is left out
 * ('' when none is left). 🔴 Only the enum and non-negative integers ever reach the line.
 */
export function formatLongTaskContext(ctx: LongTaskContext): string {
  const parts: string[] = []
  const right = ctx.rightPanel
  if (right === 'collapsed' || right === 'none' || right === 'other' || (DOCKABLE_PANELS as readonly string[]).includes(right as string)) {
    parts.push(`right=${right}`)
  }
  if (isCount(ctx.terminals)) parts.push(`terminals=${ctx.terminals}`)
  if (isCount(ctx.orders)) parts.push(`orders=${ctx.orders}`)
  return parts.length ? ` ${parts.join(' ')}` : ''
}

/** localStorage keys App.tsx writes the right sidebar to (read-only here). */
export const LONG_TASK_RIGHT_PANEL_KEYS = {
  tab: 'bat-right-panel-tab',
  panelSettings: 'better-terminal-panel-settings',
  docking: 'better-terminal-docking-config',
} as const

/**
 * T1204: the right sidebar tab App.tsx shows, from the localStorage values it keeps current: collapsed
 * (incl. maximized) → `collapsed`; otherwise the saved tab when it is docked right, else the first panel
 * docked right (App's `effectiveTab`), `none` when no panel is docked right. Never throws.
 */
export function readRightPanelState(storage: Pick<Storage, 'getItem'>): LongTaskRightPanel | null {
  try {
    const rawSettings = storage.getItem(LONG_TASK_RIGHT_PANEL_KEYS.panelSettings)
    const settings = rawSettings ? JSON.parse(rawSettings) as { snippetSidebar?: { collapsed?: unknown } } | null : null
    // App's default (no saved settings / no snippetSidebar) is collapsed
    const collapsed = settings?.snippetSidebar ? settings.snippetSidebar.collapsed === true : true
    if (collapsed) return 'collapsed'
    let docking: unknown = null
    try {
      const rawDocking = storage.getItem(LONG_TASK_RIGHT_PANEL_KEYS.docking)
      docking = rawDocking ? JSON.parse(rawDocking) : null
    } catch { docking = null }
    const config = normalizeDockingConfig(docking)
    const right = DOCKABLE_PANELS.filter(p => config[p] === 'right')
    if (right.length === 0) return 'none'
    const saved = storage.getItem(LONG_TASK_RIGHT_PANEL_KEYS.tab)
    if (saved && !(DOCKABLE_PANELS as readonly string[]).includes(saved)) return 'other'
    const tab = saved ?? 'snippets'
    return right.includes(tab as (typeof DOCKABLE_PANELS)[number]) ? tab as LongTaskRightPanel : right[0]
  } catch {
    return null
  }
}

export function createLongTaskLogger(deps: LongTaskLoggerDeps): LongTaskLogger {
  const schedule = deps.setTimeout ?? ((fn: () => void, ms: number) => setTimeout(fn, ms))
  const thresholdMs = deps.thresholdMs ?? LONG_TASK_LOG_THRESHOLD_MS
  const windowMs = deps.windowMs ?? LONG_TASK_LOG_WINDOW_MS
  let pending: { longest: number; count: number; total: number; context: string } | null = null

  const readContext = (): string => {
    if (!deps.context) return ''
    try {
      const c = deps.context()
      return typeof c === 'string' ? c : ''
    } catch {
      return ''
    }
  }

  const flush = () => {
    const p = pending
    pending = null
    if (!p) return
    try { deps.log(formatLongTask(p.longest, p.count, p.total, windowMs, p.context)) } catch { /* never throw into the observer */ }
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
      pending = { longest: durationMs, count: 1, total: durationMs, context: readContext() }
      schedule(flush, windowMs)
    },
    flush,
  }
}

/**
 * Start observing `longtask` entries. Returns a stop function; a no-op when the renderer has no
 * `PerformanceObserver` or does not support `longtask` (then nothing is logged).
 */
export function installLongTaskLog(log: (message: string) => void, context?: () => string): () => void {
  try {
    const Observer = (globalThis as { PerformanceObserver?: typeof PerformanceObserver }).PerformanceObserver
    if (!Observer || !Observer.supportedEntryTypes?.includes('longtask')) return () => undefined
    const logger = createLongTaskLogger({ log, context })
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

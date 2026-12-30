/**
 * T1196 / BUG-289: a window whose renderer stopped responding.
 *
 * Chromium emits `unresponsive` on a webContents when the renderer did not answer an input event for
 * `kHungRendererDelay` (15 s on desktop, `components/input/input_constants.h`), and `responsive` when it
 * answers again. Before T1196 BAT recorded neither and had no way out but quitting the whole app.
 *
 * - Every BAT window (main, detached, remote profile) logs one `start` line and one `end` line per hang;
 *   the length comes from the monotonic clock only (`performance.now()`, as T1100). Only the window kind,
 *   its webContents id and milliseconds are logged — never page content, title or paths.
 * - A hang still going `RENDERER_UNRESPONSIVE_PROMPT_AFTER_MS` after `unresponsive` → main shows the window
 *   one dialog: reload the window (terminals kept) / keep waiting. Waiting (or closing the dialog) = no
 *   second dialog in the same hang. `responsive` (or the renderer going away) closes a dialog still open.
 * - Reload = `forcefullyCrashRenderer()`, then `reload()` once that renderer is gone (a plain `reload()` waits on
 *   the hung renderer; `reload()` right after the crash, as Electron's docs show, leaves the page crashed on
 *   Electron 45 — measured by T1196). The reload is the View→Reload path
 *   (reload hold, Recovery prompt, T1006 / T1182 / T1185): the Terminal Server and its PTYs are untouched.
 *
 * Pure logic here (`RendererHangTracker`, `createRendererUnresponsiveWatch` with injected deps); main.ts only
 * wires the events. Does not import electron. Details: docs/agent-guide/renderer-unresponsive.md.
 */

export const LOG_PREFIX = '[renderer-unresponsive]'
/** After `unresponsive` (itself ~15 s after the stuck input): ~20 s from the input to the dialog. */
export const RENDERER_UNRESPONSIVE_PROMPT_AFTER_MS = 5_000

/** Button order of the dialog. */
export const PROMPT_RELOAD_BUTTON = 0
export const PROMPT_WAIT_BUTTON = 1

export type HangChoice = 'reload' | 'wait'
export type HangEndReason = 'responsive' | 'gone' | 'destroyed'

interface HangState {
  startedAt: number
  prompted: boolean
  choice: HangChoice | null
}

export interface HangEnd {
  durationMs: number
  prompted: boolean
  choice: HangChoice | null
}

/** Per window (webContents id): the open hang, if any. No timers, no I/O. */
export class RendererHangTracker {
  private readonly hangs = new Map<number, HangState>()

  constructor(private readonly promptAfterMs: number = RENDERER_UNRESPONSIVE_PROMPT_AFTER_MS) {}

  /** `unresponsive`: true = a new hang; false = one is open already (a repeated event changes nothing). */
  start(id: number, now: number): boolean {
    if (this.hangs.has(id)) return false
    this.hangs.set(id, { startedAt: now, prompted: false, choice: null })
    return true
  }

  /** The hang ends (`responsive`, renderer gone, window destroyed): its record, or null when none was open. */
  end(id: number, now: number): HangEnd | null {
    const hang = this.hangs.get(id)
    if (!hang) return null
    this.hangs.delete(id)
    return { durationMs: Math.max(0, Math.round(now - hang.startedAt)), prompted: hang.prompted, choice: hang.choice }
  }

  isUnresponsive(id: number): boolean {
    return this.hangs.has(id)
  }

  /** ms the hang has lasted, or null when none is open. */
  unresponsiveFor(id: number, now: number): number | null {
    const hang = this.hangs.get(id)
    return hang ? Math.max(0, Math.round(now - hang.startedAt)) : null
  }

  /** ms until the dialog is due (0 = now); null = no dialog for this hang (none open, or prompted already). */
  promptDueIn(id: number, now: number): number | null {
    const hang = this.hangs.get(id)
    if (!hang || hang.prompted) return null
    return Math.max(0, this.promptAfterMs - (now - hang.startedAt))
  }

  /** The dialog is shown now. false = not due (no hang, prompted already, threshold not reached). */
  markPrompted(id: number, now: number): boolean {
    if (this.promptDueIn(id, now) !== 0) return false
    this.hangs.get(id)!.prompted = true
    return true
  }

  /** The user's answer for the open hang; false when the hang already ended. */
  choose(id: number, choice: HangChoice): boolean {
    const hang = this.hangs.get(id)
    if (!hang) return false
    hang.choice = choice
    return true
  }

  /** Every open hang, for the quit-dialog log line. */
  open(now: number): Array<{ id: number; durationMs: number }> {
    return [...this.hangs.entries()].map(([id, hang]) => ({ id, durationMs: Math.max(0, Math.round(now - hang.startedAt)) }))
  }
}

export interface UnresponsiveDialogStrings {
  title: string
  message: string
  detail: string
  buttons: [string, string]
}

/** Same language rule as main's other dialogs (BUG-275 / T1119): `lang` comes from `readUiLanguageSync`. */
export function rendererUnresponsiveDialogStrings(lang: string | undefined): UnresponsiveDialogStrings {
  const code = (lang || '').toLowerCase()
  if (code.startsWith('zh-tw') || code === 'zh' || code.startsWith('zh-hant')) {
    return {
      title: 'Better Agent Terminal',
      message: '畫面沒有回應',
      detail: '這個視窗的畫面一段時間沒有回應。終端與 Terminal Server 仍在執行。\n\n'
        + '重新載入視窗：只重新載入畫面，終端保留。若出現「偵測到上次的終端 session」，請選「恢復 session」。\n'
        + '繼續等待：這次不再提示。',
      buttons: ['重新載入視窗（終端保留）', '繼續等待'],
    }
  }
  if (code.startsWith('zh-cn') || code.startsWith('zh-hans')) {
    return {
      title: 'Better Agent Terminal',
      message: '界面没有响应',
      detail: '这个窗口的界面一段时间没有响应。终端与 Terminal Server 仍在运行。\n\n'
        + '重新加载窗口：只重新加载界面，终端保留。若出现恢复提示，请选“恢复 session”。\n'
        + '继续等待：这次不再提示。',
      buttons: ['重新加载窗口（终端保留）', '继续等待'],
    }
  }
  return {
    title: 'Better Agent Terminal',
    message: 'The window is not responding',
    detail: 'This window has not responded for a while. The terminals and the Terminal Server are still running.\n\n'
      + 'Reload window: reloads only the window; the terminals are kept. If asked about the previous terminal session, choose "Restore session".\n'
      + 'Keep waiting: no further prompt this time.',
    buttons: ['Reload window (keep terminals)', 'Keep waiting'],
  }
}

/** What the watch needs to know about a window. */
export interface WatchedWindow {
  /** webContents id (a number, never content). */
  readonly id: number
  /** `main` / `detached` / `remote`, read when a line is logged. */
  kind(): string
  isDestroyed(): boolean
}

export interface RendererUnresponsiveDeps<W extends WatchedWindow> {
  /** Monotonic ms (`performance.now()`). */
  now(): number
  setTimer(fn: () => void, ms: number): unknown
  clearTimer(handle: unknown): void
  log(line: string): void
  warn(line: string): void
  /** UI language for the dialog (main: `readUiLanguageSync`). */
  language(): string
  /** Shows the dialog for `win`; resolves with the button index. `signal` closes it (resolves as cancelled). */
  prompt(win: W, strings: UnresponsiveDialogStrings, signal: AbortSignal): Promise<number>
  /** Crashes the hung renderer and reloads the window; returns a short summary for the log (`shared=<n>`). */
  reload(win: W): string
}

export interface RendererUnresponsiveWatch<W extends WatchedWindow> {
  onUnresponsive(win: W): void
  onResponsive(win: W): void
  /** The renderer process went away (`render-process-gone` of this webContents). */
  onGone(win: W): void
  onDestroyed(win: W): void
  /** One line when the quit dialog opens: which windows were unresponsive and for how long. */
  noteQuitDialog(windows: readonly W[]): void
  readonly tracker: RendererHangTracker
}

const label = (win: WatchedWindow) => {
  let kind = 'window'
  try { kind = win.kind() } catch { /* logging only */ }
  return `window=${kind}#${win.id}`
}

export function createRendererUnresponsiveWatch<W extends WatchedWindow>(
  deps: RendererUnresponsiveDeps<W>,
  tracker: RendererHangTracker = new RendererHangTracker(),
): RendererUnresponsiveWatch<W> {
  const timers = new Map<number, unknown>()
  const dialogs = new Map<number, AbortController>()

  const clearTimer = (id: number) => {
    const handle = timers.get(id)
    if (handle !== undefined) {
      deps.clearTimer(handle)
      timers.delete(id)
    }
  }

  const closeDialog = (id: number) => {
    const dialog = dialogs.get(id)
    if (dialog) {
      dialogs.delete(id)
      dialog.abort()
    }
  }

  const finish = (win: W, reason: HangEndReason) => {
    clearTimer(win.id)
    const hadDialog = dialogs.has(win.id)
    closeDialog(win.id)
    const ended = tracker.end(win.id, deps.now())
    if (!ended) return
    const extra = [
      reason === 'responsive' ? '' : ` reason=${reason}`,
      ended.prompted ? ` prompted=yes choice=${ended.choice ?? (hadDialog ? 'none (dialog closed)' : 'none')}` : '',
    ].join('')
    deps.log(`${LOG_PREFIX} end ${label(win)} durationMs=${ended.durationMs}${extra}`)
  }

  const showPrompt = (win: W) => {
    timers.delete(win.id)
    if (win.isDestroyed()) return
    if (!tracker.markPrompted(win.id, deps.now())) return
    deps.log(`${LOG_PREFIX} prompt ${label(win)} afterMs=${tracker.unresponsiveFor(win.id, deps.now()) ?? 0}`)
    const controller = new AbortController()
    dialogs.set(win.id, controller)
    let shown: Promise<number>
    try {
      shown = deps.prompt(win, rendererUnresponsiveDialogStrings(deps.language()), controller.signal)
    } catch (err) {
      shown = Promise.reject(err)
    }
    void shown.then((response) => {
      if (dialogs.get(win.id) === controller) dialogs.delete(win.id)
      if (controller.signal.aborted) {
        deps.log(`${LOG_PREFIX} prompt closed ${label(win)} (no longer unresponsive)`)
        return
      }
      const choice: HangChoice = response === PROMPT_RELOAD_BUTTON ? 'reload' : 'wait'
      if (!tracker.choose(win.id, choice)) {
        deps.log(`${LOG_PREFIX} choice=${choice} ${label(win)} ignored (responsive again)`)
        return
      }
      deps.log(`${LOG_PREFIX} choice=${choice} ${label(win)}`)
      if (choice !== 'reload' || win.isDestroyed()) return
      try {
        const summary = deps.reload(win)
        deps.log(`${LOG_PREFIX} reload ${label(win)} ${summary}`)
      } catch (err) {
        deps.warn(`${LOG_PREFIX} reload failed ${label(win)}: ${err instanceof Error ? err.message : String(err)}`)
      }
    }, (err) => {
      if (dialogs.get(win.id) === controller) dialogs.delete(win.id)
      deps.warn(`${LOG_PREFIX} prompt failed ${label(win)}: ${err instanceof Error ? err.message : String(err)}`)
    })
  }

  return {
    tracker,
    onUnresponsive(win) {
      if (!tracker.start(win.id, deps.now())) return
      deps.log(`${LOG_PREFIX} start ${label(win)}`)
      const due = tracker.promptDueIn(win.id, deps.now())
      if (due === null) return
      clearTimer(win.id)
      timers.set(win.id, deps.setTimer(() => showPrompt(win), due))
    },
    onResponsive(win) { finish(win, 'responsive') },
    onGone(win) { finish(win, 'gone') },
    onDestroyed(win) { finish(win, 'destroyed') },
    noteQuitDialog(windows) {
      const now = deps.now()
      const hung = windows
        .map(win => ({ win, ms: tracker.unresponsiveFor(win.id, now) }))
        .filter((entry): entry is { win: W; ms: number } => entry.ms !== null)
      const list = hung.map(({ win, ms }) => ` ${label(win)} forMs=${ms}`).join('')
      deps.log(`${LOG_PREFIX} quit dialog: unresponsive=${hung.length}/${windows.length}${list}`)
    },
  }
}

/** A reload that waits this long for `render-process-gone` reloads anyway. */
export const FORCE_RELOAD_FALLBACK_MS = 3_000

export interface ReloadableContents {
  getOSProcessId(): number
  forcefullyCrashRenderer(): void
  reload(): void
  isDestroyed(): boolean
  once(event: 'render-process-gone', listener: () => void): unknown
  removeListener(event: 'render-process-gone', listener: () => void): unknown
}

export interface ForceReloadDeps {
  setTimer(fn: () => void, ms: number): unknown
  clearTimer(handle: unknown): void
  /** One line per reloaded contents: `gone` = after its render-process-gone, `timer` = after the fallback. */
  onReloaded?(contents: ReloadableContents, via: 'gone' | 'timer'): void
}

/**
 * Crash the hung renderer, then reload it in a new process. Electron's docs say `reload()` right after
 * `forcefullyCrashRenderer()` does that; T1196 measured on Electron 45 that it does not (the page stays crashed,
 * not loading), so the reload waits for the contents' `render-process-gone` (fallback `FORCE_RELOAD_FALLBACK_MS`).
 * Windows whose webContents shared that renderer process crash with it and are reloaded the same way.
 * Returns `shared=<n>` for the log.
 */
export function forceReloadRenderer(target: ReloadableContents, others: readonly ReloadableContents[], deps: ForceReloadDeps): string {
  let pid = -1
  try { pid = target.getOSProcessId() } catch { /* unknown → no sharing check */ }
  const sharing = pid > 0
    ? others.filter((other) => {
        try { return other !== target && other.getOSProcessId() === pid } catch { return false }
      })
    : []
  for (const contents of [target, ...sharing]) {
    let done = false
    const reload = (via: 'gone' | 'timer') => {
      if (done) return
      done = true
      deps.clearTimer(timer)
      try { contents.removeListener('render-process-gone', onGone) } catch { /* destroyed */ }
      if (contents.isDestroyed()) return
      try {
        contents.reload()
        deps.onReloaded?.(contents, via)
      } catch { /* window closing */ }
    }
    const onGone = () => reload('gone')
    contents.once('render-process-gone', onGone)
    const timer = deps.setTimer(() => reload('timer'), FORCE_RELOAD_FALLBACK_MS)
  }
  target.forcefullyCrashRenderer()
  return `shared=${sharing.length}`
}

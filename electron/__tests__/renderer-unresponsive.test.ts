// T1196 / BUG-289: renderer hang log + "reload the window (terminals kept) / keep waiting" dialog.
import { describe, expect, it } from 'vitest'
import fs from 'node:fs'
import path from 'node:path'
import {
  createRendererUnresponsiveWatch,
  FORCE_RELOAD_FALLBACK_MS,
  forceReloadRenderer,
  PROMPT_RELOAD_BUTTON,
  PROMPT_WAIT_BUTTON,
  RENDERER_UNRESPONSIVE_PROMPT_AFTER_MS,
  RendererHangTracker,
  rendererUnresponsiveDialogStrings,
  type ReloadableContents,
  type UnresponsiveDialogStrings,
  type WatchedWindow,
} from '../renderer-unresponsive'

const ROOT = path.resolve(__dirname, '..', '..')
const read = (rel: string) => fs.readFileSync(path.join(ROOT, rel), 'utf8')

describe('RendererHangTracker', () => {
  it('start / end measure one hang; a repeated start changes nothing', () => {
    const t = new RendererHangTracker(5_000)
    expect(t.start(1, 100)).toBe(true)
    expect(t.start(1, 900)).toBe(false)
    expect(t.isUnresponsive(1)).toBe(true)
    expect(t.unresponsiveFor(1, 1_100)).toBe(1_000)
    expect(t.end(1, 3_600.4)).toEqual({ durationMs: 3_500, prompted: false, choice: null })
    expect(t.end(1, 4_000)).toBeNull()
    expect(t.isUnresponsive(1)).toBe(false)
  })

  it('the dialog is due once the threshold passed, and only once per hang', () => {
    const t = new RendererHangTracker(5_000)
    expect(t.promptDueIn(1, 0)).toBeNull()
    t.start(1, 1_000)
    expect(t.promptDueIn(1, 2_000)).toBe(4_000)
    expect(t.markPrompted(1, 2_000)).toBe(false)
    expect(t.promptDueIn(1, 6_000)).toBe(0)
    expect(t.markPrompted(1, 6_000)).toBe(true)
    expect(t.markPrompted(1, 9_000)).toBe(false)
    expect(t.promptDueIn(1, 9_000)).toBeNull()
    expect(t.choose(1, 'wait')).toBe(true)
    expect(t.end(1, 10_000)).toEqual({ durationMs: 9_000, prompted: true, choice: 'wait' })
    // a new hang prompts again
    t.start(1, 20_000)
    expect(t.promptDueIn(1, 25_000)).toBe(0)
  })

  it('windows are independent; choose after the end is refused', () => {
    const t = new RendererHangTracker(5_000)
    t.start(1, 0)
    t.start(2, 1_000)
    expect(t.open(3_000)).toEqual([{ id: 1, durationMs: 3_000 }, { id: 2, durationMs: 2_000 }])
    t.end(1, 3_000)
    expect(t.choose(1, 'reload')).toBe(false)
    expect(t.isUnresponsive(2)).toBe(true)
  })

  it('threshold: 5 s after `unresponsive` (Chromium fires it ~15 s after the stuck input)', () => {
    expect(RENDERER_UNRESPONSIVE_PROMPT_AFTER_MS).toBe(5_000)
    expect([PROMPT_RELOAD_BUTTON, PROMPT_WAIT_BUTTON]).toEqual([0, 1])
  })
})

describe('rendererUnresponsiveDialogStrings (BUG-275 language rule)', () => {
  it('zh-TW for zh-TW / zh / zh-Hant, zh-CN for zh-CN / zh-Hans, English otherwise', () => {
    for (const lang of ['zh-TW', 'zh', 'zh-Hant']) {
      expect(rendererUnresponsiveDialogStrings(lang).buttons).toEqual(['重新載入視窗（終端保留）', '繼續等待'])
      expect(rendererUnresponsiveDialogStrings(lang).message).toBe('畫面沒有回應')
    }
    for (const lang of ['zh-CN', 'zh-Hans']) {
      expect(rendererUnresponsiveDialogStrings(lang).buttons[0]).toBe('重新加载窗口（终端保留）')
    }
    for (const lang of ['en', 'ja', '', undefined]) {
      expect(rendererUnresponsiveDialogStrings(lang).buttons).toEqual(['Reload window (keep terminals)', 'Keep waiting'])
    }
  })

  it('names the Recovery prompt button the user will see after the reload', () => {
    const zh = JSON.parse(read('src/locales/zh-TW.json'))
    const en = JSON.parse(read('src/locales/en.json'))
    const find = (o: Record<string, unknown>, key: string): string | undefined => {
      for (const v of Object.values(o)) {
        if (v && typeof v === 'object') {
          const hit = (v as Record<string, unknown>)[key]
          if (typeof hit === 'string') return hit
        }
      }
      return undefined
    }
    expect(rendererUnresponsiveDialogStrings('zh-TW').detail).toContain(`「${find(zh, 'recoveryPromptRecover')}」`)
    expect(rendererUnresponsiveDialogStrings('en').detail).toContain(`"${find(en, 'recoveryPromptRecover')}"`)
  })
})

interface FakeWin extends WatchedWindow { destroyed: boolean }

function setup(opts: { answer?: () => Promise<number> } = {}) {
  let now = 0
  const logs: string[] = []
  const warns: string[] = []
  const timers: Array<{ fn: () => void; at: number; cleared: boolean }> = []
  const prompts: Array<{ win: FakeWin; strings: UnresponsiveDialogStrings; signal: AbortSignal; resolve: (n: number) => void }> = []
  const reloads: FakeWin[] = []
  let language = 'zh-TW'
  const watch = createRendererUnresponsiveWatch<FakeWin>({
    now: () => now,
    setTimer: (fn, ms) => { const t = { fn, at: now + ms, cleared: false }; timers.push(t); return t },
    clearTimer: (h) => { (h as { cleared: boolean }).cleared = true },
    log: line => logs.push(line),
    warn: line => warns.push(line),
    language: () => language,
    prompt: (win, strings, signal) => opts.answer ? opts.answer() : new Promise<number>((resolve) => {
      const entry = { win, strings, signal, resolve }
      prompts.push(entry)
      // the real message box resolves as cancelled (cancelId) when its signal aborts
      signal.addEventListener('abort', () => resolve(PROMPT_WAIT_BUTTON))
    }),
    reload: (win) => { reloads.push(win); return 'shared=0' },
  })
  const advance = async (ms: number) => {
    now += ms
    for (const t of timers) {
      if (!t.cleared && t.at <= now) { t.cleared = true; t.fn() }
    }
    await Promise.resolve(); await Promise.resolve(); await Promise.resolve()
  }
  const flush = async () => { for (let i = 0; i < 5; i++) await Promise.resolve() }
  const win = (id: number, kind = 'main'): FakeWin => {
    const w: FakeWin = { id, kind: () => kind, destroyed: false, isDestroyed: () => w.destroyed }
    return w
  }
  return { watch, logs, warns, timers, prompts, reloads, advance, flush, win, setLanguage: (l: string) => { language = l } }
}

describe('createRendererUnresponsiveWatch', () => {
  it('logs start / end with monotonic ms only (kind#id, no content)', async () => {
    const s = setup()
    const w = s.win(7, 'detached')
    s.watch.onUnresponsive(w)
    await s.advance(1_234)
    s.watch.onResponsive(w)
    expect(s.logs).toEqual([
      '[renderer-unresponsive] start window=detached#7',
      '[renderer-unresponsive] end window=detached#7 durationMs=1234',
    ])
    expect(s.prompts).toHaveLength(0)
    expect(s.timers[0].cleared).toBe(true)
  })

  it('a repeated `unresponsive` logs nothing and does not reschedule', async () => {
    const s = setup()
    const w = s.win(1)
    s.watch.onUnresponsive(w)
    await s.advance(3_000)
    s.watch.onUnresponsive(w)
    expect(s.logs).toHaveLength(1)
    expect(s.timers).toHaveLength(1)
    await s.advance(2_000)
    expect(s.prompts).toHaveLength(1)
  })

  it('prompts once at the threshold with the dialog in the UI language', async () => {
    const s = setup()
    s.setLanguage('en')
    const w = s.win(1)
    s.watch.onUnresponsive(w)
    await s.advance(RENDERER_UNRESPONSIVE_PROMPT_AFTER_MS - 1)
    expect(s.prompts).toHaveLength(0)
    await s.advance(1)
    expect(s.prompts).toHaveLength(1)
    expect(s.prompts[0].strings.buttons[0]).toBe('Reload window (keep terminals)')
    expect(s.logs).toContain('[renderer-unresponsive] prompt window=main#1 afterMs=5000')
  })

  it('reload → crashes and reloads the window; the renderer going away ends the hang', async () => {
    const s = setup()
    const w = s.win(1)
    s.watch.onUnresponsive(w)
    await s.advance(5_000)
    s.prompts[0].resolve(PROMPT_RELOAD_BUTTON)
    await s.flush()
    expect(s.reloads).toEqual([w])
    expect(s.logs).toContain('[renderer-unresponsive] choice=reload window=main#1')
    expect(s.logs).toContain('[renderer-unresponsive] reload window=main#1 shared=0')
    await s.advance(50)
    s.watch.onGone(w)
    expect(s.logs.at(-1)).toBe('[renderer-unresponsive] end window=main#1 durationMs=5050 reason=gone prompted=yes choice=reload')
  })

  it('keep waiting → no second dialog in the same hang; a new hang prompts again', async () => {
    const s = setup()
    const w = s.win(1)
    s.watch.onUnresponsive(w)
    await s.advance(5_000)
    s.prompts[0].resolve(PROMPT_WAIT_BUTTON)
    await s.flush()
    expect(s.logs).toContain('[renderer-unresponsive] choice=wait window=main#1')
    s.watch.onUnresponsive(w)
    await s.advance(60_000)
    expect(s.prompts).toHaveLength(1)
    expect(s.reloads).toHaveLength(0)
    s.watch.onResponsive(w)
    expect(s.logs.at(-1)).toBe('[renderer-unresponsive] end window=main#1 durationMs=65000 prompted=yes choice=wait')
    s.watch.onUnresponsive(w)
    await s.advance(5_000)
    expect(s.prompts).toHaveLength(2)
  })

  it('`responsive` while the dialog is open closes it; its cancelled answer does nothing', async () => {
    const s = setup()
    const w = s.win(1)
    s.watch.onUnresponsive(w)
    await s.advance(5_000)
    const { signal } = s.prompts[0]
    await s.advance(2_000)
    s.watch.onResponsive(w)
    expect(signal.aborted).toBe(true)
    await s.flush()
    expect(s.reloads).toHaveLength(0)
    expect(s.logs).toContain('[renderer-unresponsive] end window=main#1 durationMs=7000 prompted=yes choice=none (dialog closed)')
    expect(s.logs.at(-1)).toBe('[renderer-unresponsive] prompt closed window=main#1 (no longer unresponsive)')
    expect(s.logs.some(l => l.includes('choice=wait'))).toBe(false)
  })

  it('a destroyed window ends the hang and never prompts', async () => {
    const s = setup()
    const w = s.win(1)
    s.watch.onUnresponsive(w)
    await s.advance(1_000)
    w.destroyed = true
    s.watch.onDestroyed(w)
    await s.advance(10_000)
    expect(s.prompts).toHaveLength(0)
    expect(s.logs.at(-1)).toBe('[renderer-unresponsive] end window=main#1 durationMs=1000 reason=destroyed')
  })

  it('a dialog or reload that fails only logs a warning', async () => {
    const s = setup({ answer: () => Promise.reject(new Error('no dialog')) })
    const w = s.win(1)
    s.watch.onUnresponsive(w)
    await s.advance(5_000)
    await s.flush()
    expect(s.warns).toEqual(['[renderer-unresponsive] prompt failed window=main#1: no dialog'])
  })

  it('quit dialog line: which windows were unresponsive, for how long', async () => {
    const s = setup()
    const a = s.win(1)
    const b = s.win(2, 'remote')
    s.watch.onUnresponsive(b)
    await s.advance(42_000)
    s.watch.noteQuitDialog([a, b])
    expect(s.logs.at(-1)).toBe('[renderer-unresponsive] quit dialog: unresponsive=1/2 window=remote#2 forMs=42000')
    s.watch.onResponsive(b)
    s.watch.noteQuitDialog([a, b])
    expect(s.logs.at(-1)).toBe('[renderer-unresponsive] quit dialog: unresponsive=0/2')
  })
})

describe('forceReloadRenderer', () => {
  type Fake = ReloadableContents & { name: string; gone(): void; destroyed: boolean }
  const contents = (pid: number, calls: string[], name: string, peers: Fake[] = []): Fake => {
    let listener: (() => void) | null = null
    const c: Fake = {
      name,
      destroyed: false,
      getOSProcessId: () => pid,
      // the renderer process dies: every contents it hosted gets render-process-gone
      forcefullyCrashRenderer: () => { calls.push(`${name}:crash`) },
      reload: () => { calls.push(`${name}:reload`) },
      isDestroyed: () => c.destroyed,
      once: (_e, fn) => { listener = fn; return c },
      removeListener: (_e, fn) => { if (listener === fn) listener = null; return c },
      gone: () => { const fn = listener; listener = null; fn?.(); for (const p of peers) p.gone() },
    }
    return c
  }
  const timerDeps = () => {
    const timers: Array<{ fn: () => void; cleared: boolean }> = []
    const reloaded: string[] = []
    return {
      timers,
      reloaded,
      deps: {
        setTimer: (fn: () => void) => { const t = { fn, cleared: false }; timers.push(t); return t },
        clearTimer: (h: unknown) => { (h as { cleared: boolean }).cleared = true },
        onReloaded: (c: ReloadableContents, via: 'gone' | 'timer') => reloaded.push(`${(c as Fake).name}:${via}`),
      },
    }
  }

  it('crash first, reload only once the renderer is gone (Electron 45: an immediate reload stays crashed)', () => {
    const calls: string[] = []
    const t = timerDeps()
    const target = contents(10, calls, 'a')
    expect(forceReloadRenderer(target, [], t.deps)).toBe('shared=0')
    expect(calls).toEqual(['a:crash'])
    target.gone()
    expect(calls).toEqual(['a:crash', 'a:reload'])
    expect(t.reloaded).toEqual(['a:gone'])
    expect(t.timers[0].cleared).toBe(true)
  })

  it('windows sharing the renderer process are reloaded too; others are not touched', () => {
    const calls: string[] = []
    const t = timerDeps()
    const b = contents(10, calls, 'b')
    const c = contents(11, calls, 'c')
    const target = contents(10, calls, 'a', [b])
    expect(forceReloadRenderer(target, [b, c], t.deps)).toBe('shared=1')
    target.gone()
    expect(calls).toEqual(['a:crash', 'a:reload', 'b:reload'])
  })

  it('no render-process-gone → the fallback timer reloads; a destroyed window is not reloaded', () => {
    const calls: string[] = []
    const t = timerDeps()
    const target = contents(10, calls, 'a')
    forceReloadRenderer(target, [], t.deps)
    t.timers[0].fn()
    target.gone() // late: no second reload
    expect(calls).toEqual(['a:crash', 'a:reload'])
    expect(t.reloaded).toEqual(['a:timer'])
    expect(FORCE_RELOAD_FALLBACK_MS).toBe(3_000)

    const calls2: string[] = []
    const t2 = timerDeps()
    const closing = contents(10, calls2, 'x')
    forceReloadRenderer(closing, [], t2.deps)
    closing.destroyed = true
    closing.gone()
    expect(calls2).toEqual(['x:crash'])
  })

  it('unknown pid → no sharing check', () => {
    const calls: string[] = []
    const t = timerDeps()
    expect(forceReloadRenderer(contents(0, calls, 'a'), [contents(0, calls, 'b')], t.deps)).toBe('shared=0')
  })
})

describe('main.ts wiring (source guard)', () => {
  const main = read('electron/main.ts')
  const mod = read('electron/renderer-unresponsive.ts')

  it('every BrowserWindow gets the four events, logged by the watch', () => {
    const start = main.indexOf('// T1196 / BUG-289: every window')
    const block = main.slice(start, main.indexOf('\n  })\n', start))
    expect(start).toBeGreaterThan(0)
    expect(block).toContain("app.on('browser-window-created'")
    for (const call of [
      "wc.on('unresponsive', () => rendererUnresponsiveWatch.onUnresponsive(watched))",
      "wc.on('responsive', () => rendererUnresponsiveWatch.onResponsive(watched))",
      "wc.on('render-process-gone', () => rendererUnresponsiveWatch.onGone(watched))",
      "wc.once('destroyed', () => rendererUnresponsiveWatch.onDestroyed(watched))",
    ]) expect(block).toContain(call)
  })

  it('monotonic clock, UI language rule, reload = crash + reload (View→Reload path, no Terminal Server call)', () => {
    const start = main.indexOf('const rendererUnresponsiveWatch = createRendererUnresponsiveWatch')
    const block = main.slice(start, main.indexOf('\n})\n', start))
    expect(block).toContain('now: () => performance.now()')
    expect(block).toContain('language: readUiLanguageSync,')
    expect(block).toContain('signal,')
    expect(block).toContain('reload: ({ win }) => forceReloadRenderer(win.webContents,')
    expect(block).not.toMatch(/stopTerminalServer|ptyManager|holdCreates|releaseCreates|Date\.now/)
    expect(mod).not.toMatch(/Date\.now|from 'electron'/)
  })

  it('the existing crash log lines are unchanged; the quit dialog only gets a log line before it', () => {
    expect(main).toContain("logger.error(`[CRASH] render-process-gone reason=${details.reason} exitCode=${details.exitCode}`)")
    expect(main).toContain("logger.error(`[CRASH] child-process-gone type=${details.type} reason=${details.reason} exitCode=${details.exitCode}`)")
    const quit = main.slice(main.indexOf("app.on('before-quit', async (e) => {"))
    const note = quit.indexOf('rendererUnresponsiveWatch.noteQuitDialog(getAllWindows().map(rendererUnresponsiveWindow))')
    expect(note).toBeGreaterThan(0)
    expect(note).toBeLessThan(quit.indexOf('const s = getQuitDialogStrings(lang)'))
    expect(quit.indexOf('rendererUnresponsiveWatch')).toBe(note)
  })
})

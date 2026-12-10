// @vitest-environment node
/**
 * T1107 (U-189: A, BUG-270 residue): a click on the draft reminder notification asks main to bring the
 * renderer's own window to the front (`window:bring-self-to-front`), falling back to `window.focus()`.
 *
 * - `bringSenderWindowToFront`: main's handler body (sender's window or `no-window`).
 * - `requestOwnWindowFront`: the renderer side — main's answer, or `window.focus()` on any failure.
 * - source guards: the channel is local only (one `ipcMain.handle` in main.ts, no argument, the sender's
 *   window), never registered / proxied / a helper channel; TerminalPanel's reminder click uses it.
 */
import * as fs from 'fs'
import * as path from 'path'
import { describe, expect, it, vi } from 'vitest'
import {
  bringSenderWindowToFront,
  requestOwnWindowFront,
  type FrontableWindow,
} from '../profile-window-front'

const CHANNEL = 'window:bring-self-to-front'
const ROOT = path.resolve(__dirname, '..', '..', '..')
const read = (rel: string) => fs.readFileSync(path.join(ROOT, rel), 'utf8')

function fakeWindow(state: { visible: boolean; minimized: boolean; destroyed?: boolean }) {
  const calls: string[] = []
  const win: FrontableWindow = {
    isDestroyed: () => !!state.destroyed,
    isMinimized: () => state.minimized,
    isVisible: () => state.visible,
    restore: () => { calls.push('restore'); state.minimized = false },
    show: () => { calls.push('show'); state.visible = true },
    focus: () => { calls.push('focus') },
  }
  return { win, calls }
}

describe('bringSenderWindowToFront (T1107, main side)', () => {
  it('no window for the sender → no-window, nothing else happens', () => {
    expect(bringSenderWindowToFront(null)).toBe('no-window')
    expect(bringSenderWindowToFront(undefined)).toBe('no-window')
  })

  it('a minimized window is restored and focused', () => {
    const { win, calls } = fakeWindow({ visible: true, minimized: true })
    expect(bringSenderWindowToFront(win)).toBe('restored')
    expect(calls).toEqual(['restore', 'focus'])
  })

  it('a hidden window (minimize to tray) is shown and focused', () => {
    const { win, calls } = fakeWindow({ visible: false, minimized: false })
    expect(bringSenderWindowToFront(win)).toBe('restored')
    expect(calls).toEqual(['show', 'focus'])
  })

  it('a window on screen (background) only gets the focus', () => {
    const { win, calls } = fakeWindow({ visible: true, minimized: false })
    expect(bringSenderWindowToFront(win)).toBe('focused')
    expect(calls).toEqual(['focus'])
  })

  it('a destroyed window → not-shown', () => {
    const { win, calls } = fakeWindow({ visible: true, minimized: false, destroyed: true })
    expect(bringSenderWindowToFront(win)).toBe('not-shown')
    expect(calls).toEqual([])
  })
})

describe('requestOwnWindowFront (T1107, renderer side)', () => {
  it.each(['focused', 'restored', 'not-shown'] as const)('main answers %s → that answer, no window.focus()', async (answer) => {
    const focus = vi.fn()
    const bring = vi.fn(async () => answer)
    await expect(requestOwnWindowFront(bring, focus)).resolves.toBe(answer)
    expect(bring).toHaveBeenCalledTimes(1)
    expect(bring).toHaveBeenCalledWith()
    expect(focus).not.toHaveBeenCalled()
  })

  it('an older preload without the function → window.focus()', async () => {
    const focus = vi.fn()
    await expect(requestOwnWindowFront(undefined, focus)).resolves.toBe('fallback-no-ipc')
    expect(focus).toHaveBeenCalledTimes(1)
  })

  it('the IPC rejects / throws → window.focus()', async () => {
    const focus = vi.fn()
    await expect(requestOwnWindowFront(() => Promise.reject(new Error('No handler registered')), focus)).resolves.toBe('fallback-error')
    await expect(requestOwnWindowFront(() => { throw new Error('sync') }, focus)).resolves.toBe('fallback-error')
    expect(focus).toHaveBeenCalledTimes(2)
  })

  it('main found no window, or answered something unknown → window.focus()', async () => {
    const focus = vi.fn()
    await expect(requestOwnWindowFront(async () => 'no-window', focus)).resolves.toBe('fallback-no-window')
    await expect(requestOwnWindowFront(async () => undefined, focus)).resolves.toBe('fallback-error')
    expect(focus).toHaveBeenCalledTimes(2)
  })

  it('main does not answer in time → window.focus() (the click goes on)', async () => {
    const focus = vi.fn()
    await expect(requestOwnWindowFront(() => new Promise(() => undefined), focus, 20)).resolves.toBe('fallback-error')
    expect(focus).toHaveBeenCalledTimes(1)
  })

  it('a throwing window.focus() does not break the click', async () => {
    await expect(requestOwnWindowFront(undefined, () => { throw new Error('x') })).resolves.toBe('fallback-no-ipc')
  })
})

describe('window:bring-self-to-front is local only, for the sender\'s own window (source guards)', () => {
  const main = read('electron/main.ts')
  const preload = read('electron/preload.ts')

  it('exactly one ipcMain.handle, in main.ts, taking only the event and using the sender\'s window', () => {
    const handles = [...main.matchAll(/ipcMain\.handle(?:Once)?\(\s*'window:bring-self-to-front'/g)]
    expect(handles).toHaveLength(1)
    const at = main.indexOf(`ipcMain.handle('${CHANNEL}'`)
    const body = main.slice(at, main.indexOf('\n  })', at))
    expect(body).toMatch(/ipcMain\.handle\('window:bring-self-to-front', \(event\) => \{/)
    expect(body).toContain('bringSenderWindowToFront(event.sender.isDestroyed() ? null : BrowserWindow.fromWebContents(event.sender))')
    // the log has the result only
    expect(body).toMatch(/logger\.log\(`\[window-front\] bring self to front → \$\{front\}`\)/)
  })

  // Text scan (src/ type-checks without the electron project, so the channel tables are read as source):
  // the channel string appears in electron/ only in main.ts (the handler) and preload.ts (the invoke) —
  // so it is not in PROXIED_CHANNELS (remote/protocol.ts), HELPER_CHANNEL_ROLES (remote/helper-capability.ts),
  // nor registered through registerHandler / a shared handler module.
  it('appears in electron/ only in main.ts and preload.ts (not registered, proxied or a helper channel)', () => {
    const files: string[] = []
    const walk = (dir: string) => {
      for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
        const full = path.join(dir, e.name)
        if (e.isDirectory()) { if (e.name !== '__tests__' && e.name !== 'node_modules') walk(full) }
        else if (e.name.endsWith('.ts')) files.push(path.relative(ROOT, full).replace(/\\/g, '/'))
      }
    }
    walk(path.join(ROOT, 'electron'))
    expect(files.length).toBeGreaterThan(50)
    expect(files).toContain('electron/remote/protocol.ts')
    expect(files).toContain('electron/remote/helper-capability.ts')
    const using = files.filter(f => read(f).includes(CHANNEL)).sort()
    expect(using).toEqual(['electron/main.ts', 'electron/preload.ts'])
    expect(main).not.toMatch(/registerHandler\(\s*['"`]window:bring-self-to-front/)
    // no window:* channel is proxied or a helper channel at all
    expect(read('electron/remote/protocol.ts')).not.toMatch(/['"`]window:/)
    expect(read('electron/remote/helper-capability.ts')).not.toMatch(/['"`]window:/)
  })

  it('preload invokes it with no argument', () => {
    const calls = [...preload.matchAll(/ipcRenderer\.invoke\('window:bring-self-to-front'([^)]*)\)/g)]
    expect(calls).toHaveLength(1)
    expect(calls[0][1]).toBe('')
    expect(preload).toContain("bringSelfToFront: () => ipcRenderer.invoke('window:bring-self-to-front')")
  })
})

describe('TerminalPanel reminder click (T1107)', () => {
  const panel = read('src/components/TerminalPanel.tsx')
  const at = panel.indexOf('window.electronAPI.pty.onNotifyHoldReminder?.(')
  const block = panel.slice(at, panel.indexOf('return () => { unsubscribe?.() }', at))

  it('asks main first, falling back to window.focus(); then the pre-T1107 steps', () => {
    expect(at).toBeGreaterThan(0)
    // T1112: through reminderWindowFront (on = requestOwnWindowFront with the same arguments), the setting read at click time
    expect(block).toContain('const bringToFront = isNotifyHoldReminderBringToFront(settingsStore.getSettings())')
    expect(block).toContain('reminderWindowFront(bringToFront, window.electronAPI.app?.bringSelfToFront, () => window.focus())')
    // window.focus() is only the fallback (or the setting-off click) now
    expect(block.match(/window\.focus\(\)/g)).toHaveLength(3) // the call + the two comments mentioning it
    expect(block).toContain('workspaceStore.setFocusedTerminal(terminalId)')
    expect(block).toContain("new CustomEvent('workspace-switch-tab', { detail: { tab: 'terminal' } })")
    expect(block).toContain('new CustomEvent(OPEN_NOTIFY_HOLD_LIST_EVENT, { detail: { terminalId } })')
    expect(block).toContain('[notify-hold] reminder clicked terminal=${terminalId} front=${front}')
  })
})

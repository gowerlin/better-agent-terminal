// T1196 / BUG-289: a renderer that stops responding is logged, main offers "reload the window (terminals
// kept)", and the reload brings the renderer back on the same PTY.
//
// Isolated source build (`npx vite build` first), see fixtures/electron-isolation.ts. Nothing exhausts memory:
//   1. one seeded tab; its shell pid is read from the isolated Terminal Server registry
//   2. main runs a busy loop in the renderer (`executeJavaScript`, not awaited); a trivial script then gets no
//      answer (the renderer really is stuck). Chromium does not report a hung renderer while a debugger is
//      attached (`ShouldIgnoreUnresponsiveRenderer`; Playwright attaches CDP to every page — measured: 30 input
//      events over 60 s, no `unresponsive`), so main emits the `unresponsive` Chromium would send
//   3. `dialog.showMessageBox` is replaced in main: the T1196 dialog (its reload button) answers "reload";
//      every other dialog goes to the original
//   4. expect `[renderer-unresponsive] start` / `prompt` / `choice=reload` / `reload` / `end … reason=gone`
//   5. after the reload the Recovery prompt is answered "Restore session"; the tab's PTY is the same shell
//      (registry pid unchanged, `pty:create SKIP (idempotent)` for the tab) and answers a write. Playwright's
//      Page stays on the crashed renderer, so the reloaded page is driven from main (`executeJavaScript`)
//
// The measured time from `unresponsive` to the dialog is logged as evidence.

import { test, expect } from '@playwright/test'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { closeIsolated, launchIsolated, testLogger, type IsolatedInstance } from './fixtures/electron-isolation'

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type AnyApi = any

const log = testLogger('t1196')
const WS = 'e2e-t1196-ws'
const TAB = 'e2e-t1196-tab'

function registryPid(userData: string, id: string): number | null {
  try {
    const reg = JSON.parse(fs.readFileSync(path.join(userData, 'bat-pty-registry.json'), 'utf8')) as { ptys: { id: string; pid: number }[] }
    return reg.ptys.find(p => p.id === id)?.pid ?? null
  } catch {
    return null
  }
}

function readDebugLogs(userData: string): string {
  const dir = path.join(userData, 'Logs')
  if (!fs.existsSync(dir)) return ''
  return fs.readdirSync(dir).filter(f => f.startsWith('debug-')).sort().map(f => fs.readFileSync(path.join(dir, f), 'utf8')).join('\n')
}

test('an unresponsive renderer is logged, prompts once, and "reload" brings it back on the same PTY', async () => {
  test.setTimeout(300_000)
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'bat-t1196-'))
  const folder = path.join(tmp, 'ws')
  fs.mkdirSync(folder, { recursive: true })
  let inst: IsolatedInstance | undefined
  try {
    inst = await launchIsolated('t1196', log)
    const { win, userData, app } = inst
    await expect.poll(async () => (await win.evaluate(async () => (window as AnyApi).electronAPI.workspace.load())) !== null, { timeout: 30_000 }).toBe(true)
    const seed = {
      workspaces: [{ id: WS, name: 'T1196', folderPath: folder, createdAt: Date.now() }],
      activeWorkspaceId: WS,
      activeGroup: null,
      terminals: [{ id: TAB, workspaceId: WS, type: 'terminal', title: 'T1196', cwd: folder }],
      activeTerminalId: TAB,
    }
    expect(await win.evaluate(async (data) => (window as AnyApi).electronAPI.workspace.save(data), JSON.stringify(seed))).toBe(true)
    await win.reload()
    await win.waitForLoadState('domcontentloaded')
    await expect(win.locator('.workspace-container.active .terminal-wrapper')).toHaveCount(1, { timeout: 30_000 })
    await expect.poll(() => registryPid(userData, TAB), { timeout: 30_000 }).not.toBeNull()
    const shell = registryPid(userData, TAB)!
    log(`${TAB} shell pid ${shell}`)

    // 3. the T1196 dialog answers "reload" (button 0); everything else goes to the original
    await app.evaluate(({ dialog }) => {
      const g = globalThis as AnyApi
      g.__t1196 = { prompts: [] as Array<{ at: number; buttons: string[]; hasSignal: boolean }> }
      const original = dialog.showMessageBox.bind(dialog)
      ;(dialog as AnyApi).showMessageBox = async (...args: AnyApi[]) => {
        const opts = (args.length > 1 ? args[1] : args[0]) ?? {}
        const first = String(opts.buttons?.[0] ?? '')
        if (/重新載入視窗|重新加载窗口|Reload window/.test(first)) {
          g.__t1196.prompts.push({ at: performance.now(), buttons: opts.buttons, hasSignal: opts.signal instanceof AbortSignal })
          return { response: 0, checkboxChecked: false }
        }
        return original(...(args as [AnyApi]))
      }
    })

    // 2. busy loop in the renderer, then an input event it cannot ack
    await app.evaluate(({ BrowserWindow }) => {
      const g = globalThis as AnyApi
      const w = BrowserWindow.getAllWindows()[0]
      void w.webContents.executeJavaScript('{ const end = Date.now() + 120000; while (Date.now() < end) {} }').catch(() => undefined)
    })
    // the renderer really is stuck: a trivial script does not come back
    const probe = await app.evaluate(async ({ BrowserWindow }) => {
      const w = BrowserWindow.getAllWindows()[0]
      return Promise.race([
        w.webContents.executeJavaScript('1').then(() => 'answered', () => 'failed'),
        new Promise<string>(resolve => setTimeout(() => resolve('stuck'), 3_000)),
      ])
    })
    expect(probe).toBe('stuck')
    // Chromium ignores a hung renderer while a debugger is attached (Playwright's CDP), so its own
    // `unresponsive` never comes here: main emits the event Chromium would send after kHungRendererDelay
    await app.evaluate(({ BrowserWindow }) => {
      const g = globalThis as AnyApi
      g.__t1196.inputAt = performance.now()
      BrowserWindow.getAllWindows()[0].webContents.emit('unresponsive')
    })

    try {
      await expect.poll(() => readDebugLogs(userData), { timeout: 60_000 }).toMatch(/\[renderer-unresponsive\] start window=main#\d+/)
    } catch (err) {
      log(`no start line: ${JSON.stringify(await app.evaluate(() => (globalThis as AnyApi).__t1196))}`)
      throw err
    }
    await expect.poll(() => readDebugLogs(userData), { timeout: 30_000 }).toMatch(/\[renderer-unresponsive\] reload window=main#\d+ shared=\d+/)
    const timing = await app.evaluate(() => {
      const g = (globalThis as AnyApi).__t1196
      return { inputAt: g.inputAt, prompts: g.prompts }
    })
    expect(timing.prompts).toHaveLength(1)
    expect(timing.prompts[0].hasSignal).toBe(true)
    const toDialog = Math.round(timing.prompts[0].at - timing.inputAt)
    log(`unresponsive → dialog ${toDialog} ms`)
    expect(toDialog).toBeGreaterThanOrEqual(4_900)
    await expect.poll(() => readDebugLogs(userData), { timeout: 30_000 }).toMatch(/\[renderer-unresponsive\] end window=main#\d+ durationMs=\d+ reason=gone prompted=yes choice=reload/)
    const lines = readDebugLogs(userData).split('\n').filter(l => l.includes('[renderer-unresponsive]'))
    for (const line of lines) log(`log: ${line.replace(/^.*?\[renderer-unresponsive\]/, '[renderer-unresponsive]')}`)
    expect(lines.filter(l => l.includes('] prompt window='))).toHaveLength(1)

    // 5. the reloaded window: Recovery prompt → "Restore session" → the same shell
    const state = await app.evaluate(async ({ BrowserWindow }) => {
      const w = BrowserWindow.getAllWindows()[0]
      const answer = await Promise.race([
        w.webContents.executeJavaScript('typeof window.electronAPI').then(String, e => `failed ${e}`),
        new Promise<string>(resolve => setTimeout(() => resolve('stuck'), 10_000)),
      ])
      return { crashed: w.webContents.isCrashed(), loading: w.webContents.isLoading(), pid: w.webContents.getOSProcessId(), answer }
    })
    log(`main after reload: ${JSON.stringify(state)}; pages: ${JSON.stringify(inst.app.windows().map(p => ({ url: p.url().slice(-40), closed: p.isClosed() })))}`)
    expect(state.answer).toBe('object')
    // Playwright's Page stays on the crashed renderer: the reloaded page is driven from main
    const inPage = (code: string) => app.evaluate(async ({ BrowserWindow }, js) => {
      const w = BrowserWindow.getAllWindows()[0]
      return Promise.race([
        w.webContents.executeJavaScript(js).then(v => JSON.stringify(v ?? null), e => `failed ${e}`),
        new Promise<string>(resolve => setTimeout(() => resolve('stuck'), 5_000)),
      ])
    }, code)
    await expect.poll(() => inPage("!!document.querySelector('.recovery-prompt-actions .btn-primary')"), { timeout: 30_000 }).toBe('true')
    expect(await inPage("(document.querySelector('.recovery-prompt-actions .btn-primary').click(), true)")).toBe('true')
    await expect.poll(() => inPage("document.querySelectorAll('.workspace-container.active .terminal-wrapper').length"), { timeout: 30_000 }).toBe('1')
    await expect.poll(() => readDebugLogs(userData), { timeout: 30_000 }).toContain(`pty:create SKIP (idempotent) id=${TAB}`)
    expect(registryPid(userData, TAB)).toBe(shell)
    expect(await inPage(`window.electronAPI.pty.write(${JSON.stringify(TAB)}, 'echo T1196-after-reload\\r').then(r => r?.ok ?? r)`)).toBe('true')
    await expect.poll(async () => (await inPage(`window.electronAPI.pty.getBuffer(${JSON.stringify(TAB)}).then(b => (b?.data ?? '').replace(/\\r?\\n/g, '').includes('T1196-after-reload'))`)), { timeout: 30_000 }).toBe('true')
    expect(registryPid(userData, TAB)).toBe(shell)
    log(`after reload: ${TAB} shell pid ${registryPid(userData, TAB)} (unchanged), Recovery prompt answered "Restore session"`)
  } finally {
    await closeIsolated(inst, log)
    fs.rmSync(tmp, { recursive: true, force: true })
  }
})

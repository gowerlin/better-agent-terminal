// T1121: automated acceptance of v0.8.3-pre.3 — BUG-275 (T1119) beyond the macro-Office confirm that
// e2e/t1115-acceptance-pre2-a.spec.ts F2 covers: the other main-process dialogs that read the language with
// `readUiLanguageSync()` (electron/main.ts) → `resolveUiLanguage` (src/lib/ui-language.ts).
//
//   E0: the isolated runtime's settings.json has no `language` (the condition BUG-275 was about).
//   E1: `shell:open-path` on a minimal `.bat` (never run: the recorder answers 「取消」 and `shell.openPath` is a
//       recorder too) → the executable confirm is in Traditional Chinese, nothing opened; one real native
//       dialog is captured from the screen and closed with an AbortSignal (as T1115).
//   E3: the quit confirm (`app.quit()` → `before-quit`, the recorder answers 「取消」 → the app keeps running).
//   E4: the remote-profile failure dialog (a remote profile pointing at a closed 127.0.0.1 port, opened with
//       `app:open-new-instance`).
//   E2: settings.json saved with `language: "en"` → E1 / E3 / E4 again, all in English (a saved language is used).
//
// Isolated instances only (`--runtime=e2e-*`); `BAT_E2E_EXECUTABLE` runs the installed build. Main-process
// `shell.openPath` / `openExternal` / `showItemInFolder` / `dialog.showMessageBox` are replaced with recorders in
// memory, so nothing is opened or run. Screenshots and `t1121-dialogs.json` go to `%TEMP%/bat-t1121-shots/<version>-<YYYYMMDD-HHMMSS>/`
// (kept for the Tower). Each case PASS / FAIL / SKIP; the test fails at the end on a FAIL. Windows only.
import { test, expect } from '@playwright/test'
import { execFile } from 'node:child_process'
import fs from 'node:fs'
import net from 'node:net'
import os from 'node:os'
import path from 'node:path'
import { E2E_EXECUTABLE, REPO_ROOT, closeIsolated, launchIsolated, testLogger, type IsolatedInstance } from './fixtures/electron-isolation'
import { acceptanceShotsDir } from './fixtures/acceptance-shots'
import { focusWindow } from './helpers/real-focus'

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type AnyApi = any

/** Screenshots and evidence of this run: `<tmp>/bat-t1121-shots/<version>-<YYYYMMDD-HHMMSS>/` (T1128). */
const shotsDir = () => acceptanceShotsDir('t1121')

type Verdict = 'PASS' | 'FAIL' | 'SKIP'
interface CaseResult { id: string; verdict: Verdict; ms: number; evidence: string[]; error?: string }

function caseRecorder(log: (m: string) => void) {
  const cases: CaseResult[] = []
  let current: string[] = []
  const ev = (line: string) => { current.push(line); log(`  ${line}`) }
  const runCase = async (id: string, fn: () => Promise<void | 'SKIP'>) => {
    const start = Date.now()
    const evidence: string[] = []
    const prev = current
    current = evidence
    log(`── ${id} ──`)
    try {
      const out = await fn()
      cases.push({ id, verdict: out === 'SKIP' ? 'SKIP' : 'PASS', ms: Date.now() - start, evidence })
    } catch (e) {
      const error = (e instanceof Error ? e.message : String(e)).split('\n').slice(0, 6).join(' | ').slice(0, 600)
      log(`${id} FAIL: ${error}`)
      cases.push({ id, verdict: 'FAIL', ms: Date.now() - start, evidence, error })
    } finally {
      current = prev
    }
    log(`${id}: ${cases.at(-1)!.verdict} (${Date.now() - start} ms)`)
  }
  return { cases, ev, runCase }
}

function versionUnderTest(): string {
  const file = E2E_EXECUTABLE ? path.join(path.dirname(E2E_EXECUTABLE), 'resources', 'package.json') : path.join(REPO_ROOT, 'package.json')
  try { return JSON.parse(fs.readFileSync(file, 'utf8')).version } catch { return 'unknown' }
}

/** Main-process recorders (isolated instance only), as e2e/t1115-acceptance-pre2-a.spec.ts. */
const INSTALL_MAIN_RECORDER = ({ shell, dialog }: typeof import('electron')) => {
  const g = globalThis as AnyApi
  const rec = { openPath: [] as string[], openExternal: [] as string[], showItemInFolder: [] as string[], dialogs: [] as AnyApi[], mode: 'cancel', realShown: false, abort: null as null | (() => void) }
  const original = dialog.showMessageBox.bind(dialog)
  ;(dialog as AnyApi).showMessageBox = async (a: AnyApi, b?: AnyApi) => {
    const options = b ?? a
    const parent = b ? a : null
    rec.dialogs.push({ type: options.type, title: options.title, message: options.message, detail: options.detail, buttons: options.buttons, checkboxLabel: options.checkboxLabel, defaultId: options.defaultId, cancelId: options.cancelId, mode: rec.mode, hasParent: !!parent })
    const cancel = typeof options.cancelId === 'number' ? options.cancelId : 0
    if (rec.mode === 'real') {
      const ac = new AbortController()
      rec.abort = () => ac.abort()
      rec.realShown = true
      try { await (parent ? original(parent, { ...options, signal: ac.signal }) : original({ ...options, signal: ac.signal })) } catch { /* aborted */ }
      rec.realShown = false
      return { response: cancel, checkboxChecked: false }
    }
    return { response: cancel, checkboxChecked: false }
  }
  ;(shell as AnyApi).openPath = async (p: string) => { rec.openPath.push(p); return '' }
  ;(shell as AnyApi).openExternal = async (u: string) => { rec.openExternal.push(u) }
  ;(shell as AnyApi).showItemInFolder = (p: string) => { rec.showItemInFolder.push(p) }
  g.__t1121 = rec
  return true
}

/** Captures a screen rectangle (physical pixels) with System.Drawing; Windows PowerShell 5.1 (as T1115). */
const CAPTURE_PS1 = [
  'param([int]$x,[int]$y,[int]$w,[int]$h,[string]$out)',
  'Add-Type -AssemblyName System.Drawing',
  'Add-Type -TypeDefinition "using System; using System.Runtime.InteropServices; public static class T1121Dpi { [DllImport(""user32.dll"")] public static extern bool SetProcessDPIAware(); }"',
  '[T1121Dpi]::SetProcessDPIAware() | Out-Null',
  '$bmp = New-Object System.Drawing.Bitmap $w, $h',
  '$g = [System.Drawing.Graphics]::FromImage($bmp)',
  '$g.CopyFromScreen($x, $y, 0, 0, $bmp.Size)',
  '$bmp.Save($out, [System.Drawing.Imaging.ImageFormat]::Png)',
  '$g.Dispose(); $bmp.Dispose()',
].join('\r\n')

/** The texts the work order expects (electron/open-external-guard.ts, electron/main.ts, electron/remote/remote-profile-error.ts). */
const EXPECTED = {
  'zh-TW': {
    exec: { title: '開啟可執行檔', message: '要開啟「t1121.bat」嗎？', buttons: ['取消', '開啟'] },
    quit: { message: '離開 Better Agent Terminal？', checkbox: '結束 Terminal Server', buttons: ['取消', '離開'] },
    remoteTitles: ['無法連線遠端配置', '遠端配置未受信任', '遠端伺服器不相容'],
    remoteOk: '確定',
  },
  en: {
    exec: { title: 'Open executable file', message: 'Open "t1121.bat"?', buttons: ['Cancel', 'Open'] },
    quit: { message: 'Quit Better Agent Terminal?', checkbox: 'Also stop Terminal Server (recommended before version upgrade)', buttons: ['Cancel', 'Quit'] },
    remoteTitles: ['Remote profile unreachable', 'Remote profile not trusted', 'Remote server incompatible'],
    remoteOk: 'OK',
  },
} as const

function closedPort(): Promise<number> {
  return new Promise((resolve, reject) => {
    const s = net.createServer()
    s.once('error', reject)
    s.listen(0, '127.0.0.1', () => {
      const port = (s.address() as net.AddressInfo).port
      s.close(() => resolve(port))
    })
  })
}

test.skip(process.platform !== 'win32', 'Windows executable confirm (.bat), Windows screen capture: Windows only')

test('T1121: BUG-275 main-process dialogs follow the UI language (executable confirm, quit confirm, remote-profile failure)', async () => {
  test.setTimeout(300_000)
  fs.mkdirSync(shotsDir(), { recursive: true })
  const log = testLogger('t1121')
  const { cases, ev, runCase } = caseRecorder(log)
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'bat-t1121-'))
  const bat = path.join(tmp, 't1121.bat')
  // minimal content; never run (the open is a recorder, and the confirm answers 「取消」)
  fs.writeFileSync(bat, '@echo off\r\nrem T1121 test file, never run\r\n')
  const capturePs1 = path.join(tmp, 'capture.ps1')
  fs.writeFileSync(capturePs1, CAPTURE_PS1)
  const dialogs: Record<string, unknown> = {}
  log(`under test: ${E2E_EXECUTABLE ? `installed ${E2E_EXECUTABLE}` : 'source build'} version ${versionUnderTest()}`)

  let inst: IsolatedInstance | undefined
  let profileId: string | null = null
  try {
    inst = await launchIsolated('t1121', log)
    const { app, win, userData } = inst
    await expect.poll(async () => (await win.evaluate(async () => (window as AnyApi).electronAPI.workspace.load())) !== null, { timeout: 30_000 }).toBe(true)
    expect(await app.evaluate(INSTALL_MAIN_RECORDER)).toBe(true)
    const settingsFile = path.join(userData, 'settings.json')
    const rec = () => app.evaluate(() => {
      const r = (globalThis as AnyApi).__t1121
      return { openPath: [...r.openPath], openExternal: [...r.openExternal], showItemInFolder: [...r.showItemInFolder], dialogs: r.dialogs.map((d: AnyApi) => ({ ...d })), realShown: r.realShown }
    })
    const setMode = (mode: 'cancel' | 'real') => app.evaluate((_e, m) => { (globalThis as AnyApi).__t1121.mode = m }, mode)
    const newDialogs = async (fn: () => Promise<unknown>, settle = 1_200) => {
      const before = await rec()
      const out = await fn()
      await win.waitForTimeout(settle)
      const after = await rec()
      return { out, dialogs: after.dialogs.slice(before.dialogs.length), openPath: after.openPath.slice(before.openPath.length), openExternal: after.openExternal.slice(before.openExternal.length) }
    }
    const brief = (d: AnyApi) => ({ type: d.type, title: d.title, message: d.message, detail: d.detail, buttons: d.buttons, checkboxLabel: d.checkboxLabel, hasParent: d.hasParent })

    const execCase = async (lang: 'zh-TW' | 'en') => {
      await setMode('cancel')
      const r = await newDialogs(() => win.evaluate((x) => (window as AnyApi).electronAPI.shell.openPath(x), bat))
      ev(`shell:open-path t1121.bat → result=${JSON.stringify(r.out)} dialogs ${JSON.stringify(r.dialogs.map(brief))} openPath ${r.openPath.length}`)
      dialogs[`exec-${lang}`] = { result: r.out, dialogs: r.dialogs.map(brief), openPath: r.openPath.length }
      expect(r.dialogs.length, 'one confirm').toBe(1)
      expect(r.dialogs[0].title).toBe(EXPECTED[lang].exec.title)
      expect(r.dialogs[0].message).toBe(EXPECTED[lang].exec.message)
      expect(r.dialogs[0].buttons).toEqual(EXPECTED[lang].exec.buttons)
      expect(r.openPath, 'cancel → opened 0 times').toEqual([])
    }
    const quitCase = async (lang: 'zh-TW' | 'en') => {
      await setMode('cancel')
      const r = await newDialogs(() => app.evaluate(({ app: a }) => { a.quit() }), 2_000)
      ev(`app.quit() → dialogs ${JSON.stringify(r.dialogs.map(brief))}`)
      dialogs[`quit-${lang}`] = r.dialogs.map(brief)
      expect(r.dialogs.length, 'one quit confirm').toBe(1)
      expect(r.dialogs[0].message).toBe(EXPECTED[lang].quit.message)
      expect(r.dialogs[0].checkboxLabel).toBe(EXPECTED[lang].quit.checkbox)
      expect(r.dialogs[0].buttons).toEqual(EXPECTED[lang].quit.buttons)
      // 「取消」 → still running
      expect(await win.evaluate(() => document.readyState)).toBe('complete')
      ev('cancelled → the app is still running')
    }
    const remoteCase = async (lang: 'zh-TW' | 'en') => {
      if (!profileId) {
        const port = await closedPort()
        const created = await win.evaluate(async (p) => (window as AnyApi).electronAPI.profile.create('t1121-remote', { type: 'remote', remoteHost: '127.0.0.1', remotePort: p, remoteToken: 't1121-not-a-token' }), port)
        profileId = created?.id ?? null
        ev(`remote profile created: id=${profileId} host 127.0.0.1 port ${port} (closed)`)
        expect(profileId).toBeTruthy()
      }
      await setMode('cancel')
      const before = await rec()
      const out = await win.evaluate(async (id) => (window as AnyApi).electronAPI.app.openNewInstance(id), profileId)
      await expect.poll(async () => (await rec()).dialogs.length - before.dialogs.length, { timeout: 60_000 }).toBeGreaterThanOrEqual(1)
      const shown = (await rec()).dialogs.slice(before.dialogs.length)
      ev(`app:open-new-instance → ${JSON.stringify(out)} dialogs ${JSON.stringify(shown.map(brief))}`)
      dialogs[`remote-${lang}`] = { result: out, dialogs: shown.map(brief) }
      expect(shown.length).toBe(1)
      expect(EXPECTED[lang].remoteTitles as readonly string[], 'title in the UI language').toContain(shown[0].title)
      expect(shown[0].buttons).toEqual([EXPECTED[lang].remoteOk])
      expect(shown[0].message).toContain('t1121-remote')
    }

    await runCase('E0', async () => {
      const parsed = JSON.parse(fs.readFileSync(settingsFile, 'utf8')) as Record<string, unknown>
      ev(`settings.json keys: ${JSON.stringify(Object.keys(parsed))}`)
      expect('language' in parsed, 'settings.json has no `language`').toBe(false)
    })
    await runCase('E1', () => execCase('zh-TW'))
    await runCase('E1-dialog-shot', async () => {
      await focusWindow(app, win, 'main')
      const rect = await app.evaluate(({ BrowserWindow, screen }) => {
        const main = BrowserWindow.getAllWindows().find(w => !w.isDestroyed() && !w.webContents.getURL().includes('detached='))
        return main ? screen.dipToScreenRect(main, main.getBounds()) : null
      })
      await setMode('real')
      const before = await rec()
      await win.evaluate((x) => { void (window as AnyApi).electronAPI.shell.openPath(x) }, bat)
      await expect.poll(async () => (await rec()).realShown, { timeout: 10_000 }).toBe(true)
      await win.waitForTimeout(1_200)
      const out = path.join(shotsDir(), 'e1-executable-confirm-dialog-zh-TW.png')
      let captured = false
      if (rect) {
        const r = await new Promise<{ code: number; stderr: string }>((resolve) => {
          execFile('powershell.exe', ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-File', capturePs1,
            String(Math.round(rect.x)), String(Math.round(rect.y)), String(Math.round(rect.width)), String(Math.round(rect.height)), out],
          { timeout: 30_000, windowsHide: true }, (err, _so, se) => resolve({ code: err ? 1 : 0, stderr: String(se) }))
        })
        captured = r.code === 0 && fs.existsSync(out)
        ev(`screen capture: ${captured ? out : `failed ${r.stderr.trim().slice(0, 200)}`}`)
      }
      await app.evaluate(() => { (globalThis as AnyApi).__t1121.abort?.() })
      await expect.poll(async () => (await rec()).realShown, { timeout: 10_000 }).toBe(false)
      await win.waitForTimeout(800)
      const after = await rec()
      const shown = after.dialogs.slice(before.dialogs.length)
      ev(`real dialog: ${JSON.stringify(shown.map(brief))}`)
      expect(shown.length).toBe(1)
      expect(after.openPath.length - before.openPath.length, 'closed (= cancel) → not opened').toBe(0)
      await setMode('cancel')
      if (!captured) ev('dialog screenshot not captured (recorded the dialog text instead)')
    })
    await runCase('E3', () => quitCase('zh-TW'))
    await runCase('E4', () => remoteCase('zh-TW'))

    await runCase('E2-save-en', async () => {
      const parsed = JSON.parse(fs.readFileSync(settingsFile, 'utf8')) as Record<string, unknown>
      fs.writeFileSync(settingsFile, JSON.stringify({ ...parsed, language: 'en' }, null, 2))
      ev('settings.json: language = "en" written')
    })
    await runCase('E2', () => execCase('en'))
    await runCase('E2-quit', () => quitCase('en'))
    await runCase('E2-remote', () => remoteCase('en'))
  } finally {
    if (inst && profileId) {
      try { ev(`remote profile deleted: ${await inst.win.evaluate(async (id) => (window as AnyApi).electronAPI.profile.delete(id), profileId)}`) } catch (e) { log(`profile delete failed: ${e instanceof Error ? e.message : String(e)}`) }
    }
    const results = { underTest: E2E_EXECUTABLE || 'source build', version: versionUnderTest(), cases, dialogs }
    fs.writeFileSync(test.info().outputPath('t1121-dialogs.json'), JSON.stringify(results, null, 2))
    try { fs.writeFileSync(path.join(shotsDir(), 't1121-dialogs.json'), JSON.stringify(results, null, 2)) } catch { /* evidence only */ }
    if (inst) await closeIsolated(inst, log)
    try { fs.rmSync(tmp, { recursive: true, force: true, maxRetries: 20, retryDelay: 200 }) } catch (e) { log(`could not remove ${tmp}: ${e instanceof Error ? e.message : String(e)}`) }
    log(`removed ${tmp}: ${!fs.existsSync(tmp)}`)
  }
  for (const c of cases) log(`${c.id}: ${c.verdict}${c.error ? ` — ${c.error}` : ''}`)
  expect(cases.filter(c => c.verdict === 'FAIL').map(c => c.id)).toEqual([])
})

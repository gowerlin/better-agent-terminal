// T1200: automated acceptance of v0.8.5-pre.7 (A-68) on the INSTALLED build — BUG-289 (T1196: a renderer that stops
// responding is logged, main offers "reload the window (terminals kept)") and BUG-290 (T1198: tab events the stuck
// renderer could not handle are sent again once the reloaded window is ready).
//
//   V  (test 1) the version under test: `app.getVersion()` equals `expectedInstalledVersion()` (T1122).
//   B0 (test 1) a window that is not stuck gets no dialog: 8 s idle → no `[renderer-unresponsive]` line, no dialog;
//      a hang shorter than the 5 s threshold (`unresponsive` then `responsive` 1 s later, renderer not stuck) → one
//      `start` / `end` pair without `prompted`, still no dialog 7 s later.
//   B  (test 1) the renderer really stuck (a 25 s busy loop; `executeJavaScript('1')` gets no answer for 3 s) →
//      `unresponsive` → `start`, the dialog ~5 s later, answered "keep waiting" → `choice=wait`, no reload; the loop
//      ends, the renderer answers again → `responsive` → `end … prompted=yes choice=wait`; same renderer process, the
//      tab answers an `echo`, no Recovery prompt, no second dialog.
//   A  (test 1) the renderer stuck again (120 s loop) → `unresponsive` → dialog answered "reload the window (terminals
//      kept)" → `choice=reload`, `reload … shared=<n>`, `end … reason=gone prompted=yes choice=reload`; a new renderer
//      process; the Recovery prompt answered "Restore session" → the tab is back on the SAME PTY (registry shell pid
//      unchanged, `pty:create SKIP (idempotent)`), a write is echoed.
//   C  (test 2) while the renderer is stuck: the helper (the installed `resources/scripts/bat-terminal.mjs`) dispatches
//      Worker W2 from the Tower tab and sends `--close-worker` for the earlier Worker W1 (both exit 0; nothing saved —
//      the renderer cannot) → reload as in A → `[pending-tab-events] resend created=1 close=1`; W2's tab is shown and
//      saved, on the same shell (pid unchanged, answers a write, its worker line is in the buffer); W1's tab is gone
//      from the save and its PTY ended.
//
//   BAT_E2E_EXECUTABLE="C:/Program Files/BetterAgentTerminal/BetterAgentTerminal.exe" BAT_E2E_EXPECT_VERSION=0.8.5-pre.7 \
//     npx playwright test e2e/t1200-acceptance-pre7.spec.ts
//
// Stand-ins (the same as t1196 / t1198): Chromium does not report a hung renderer while a debugger is attached
// (`ShouldIgnoreUnresponsiveRenderer`; Playwright attaches CDP), so after checking the renderer really is stuck main
// emits the `unresponsive` Chromium would send; for the same reason Chromium sends no `responsive` either, so B emits
// it after checking the renderer answers again (the log says whether Chromium sent one itself). The native dialog
// cannot be clicked: `dialog.showMessageBox` is replaced in main for the T1196 dialog only (every other dialog goes to
// the original) and answers as the case needs. After the A / C reload Playwright's Page stays on the crashed renderer,
// so the reloaded page is driven from main (`executeJavaScript`, `capturePage`).
//
// No model turn: the Worker agent is a custom CLI running a node script that prints one line. Isolation: each test
// launches its own runtime (`--runtime=e2e-t1200-*`, own userData, own remote port, inherited BAT_* / CT_* dropped;
// fixtures/electron-isolation.ts); the helper talks only to that instance's RemoteServer, its log goes to a temp dir.
// The BAT the user is running is never touched: its processes are listed before and after (they must all still run),
// and the leftover checks at the end look only for `e2e-t1200` runtimes.
//
// Evidence: `t1200-results.json` + screenshots in `%TEMP%/bat-t1200-shots/<version>-<YYYYMMDD-HHMMSS>/` (T1128).
// Each case PASS / FAIL / SKIP; a test fails at its end on a FAIL. Windows only (as the other installed-build specs).
import { test, expect, type ElectronApplication, type Page, type JSHandle } from '@playwright/test'
import { execFile } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { E2E_EXECUTABLE, REPO_ROOT, closeIsolated, launchIsolated, readPid, run, testLogger, type IsolatedInstance, type Log } from './fixtures/electron-isolation'
import { acceptanceShotsDir } from './fixtures/acceptance-shots'
import { expectedInstalledVersion } from './fixtures/installed-version'

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type AnyApi = any

const RUN_TAG = 't1200'
const RUNTIME_MARK = `e2e-${RUN_TAG}`
const WS = 'e2e-t1200-ws'
const TAB = 'e2e-t1200-shell'
const WS_C = 'e2e-t1200-ws-c'
const TOWER = 'e2e-t1200-tower'
const WORKER_AGENT = 'e2e-t1200-worker'
const WORKER_SCRIPT = "process.stdout.write('t1200 worker ran: ' + process.argv.slice(2).join(' ') + '\\n')\n"
const W1_ORDER = 'T9301'
const W2_ORDER = 'T9302'
/** Matches the first button of the T1196 dialog in every UI language. */
const RELOAD_BUTTON = /重新載入視窗|重新加载窗口|Reload window/
/** The dialog is due 5 s after `unresponsive` (RENDERER_UNRESPONSIVE_PROMPT_AFTER_MS). */
const PROMPT_AFTER_MS = 5_000

/** The helper under test: the installed one for an installed build, the repo's otherwise. */
const HELPER = E2E_EXECUTABLE
  ? path.join(path.dirname(E2E_EXECUTABLE), 'resources', 'scripts', 'bat-terminal.mjs')
  : path.join(REPO_ROOT, 'scripts', 'bat-terminal.mjs')

const shotsDir = () => acceptanceShotsDir(RUN_TAG)

type Verdict = 'PASS' | 'FAIL' | 'SKIP'
interface CaseResult { id: string; verdict: Verdict; ms: number; evidence: string[]; error?: string }
const allCases: CaseResult[] = []

function caseRecorder(log: Log) {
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
    allCases.push(cases.at(-1)!)
    log(`${id}: ${cases.at(-1)!.verdict} (${Date.now() - start} ms)`)
  }
  return { cases, ev, runCase }
}

async function shot(win: Page, name: string): Promise<string> {
  const file = path.join(shotsDir(), name)
  await win.screenshot({ path: file }).catch(() => undefined)
  return fs.existsSync(file) ? name : `${name} (not written)`
}

/** Screenshot of the window taken in main (`capturePage`): works after the reload, when Playwright's Page does not. */
async function mainShot(bw: JSHandle, name: string): Promise<string> {
  const file = path.join(shotsDir(), name)
  const b64: string = await bw.evaluate(async (w: AnyApi) => {
    try { return (await w.webContents.capturePage()).toPNG().toString('base64') } catch { return '' }
  }).catch(() => '')
  if (b64) fs.writeFileSync(file, Buffer.from(b64, 'base64'))
  return fs.existsSync(file) ? name : `${name} (not written)`
}

// ── processes, logs, files on disk ──

interface Proc { ProcessId: number; ParentProcessId: number; Name: string; CommandLine: string | null }

async function processTable(): Promise<Proc[]> {
  const out = await run('powershell.exe', [
    '-NoProfile', '-NonInteractive', '-Command',
    'Get-CimInstance Win32_Process | Select-Object ProcessId,ParentProcessId,Name,CommandLine | ConvertTo-Json -Compress',
  ], 60_000)
  return JSON.parse(out) as Proc[]
}

/** The user's own BAT processes: BetterAgentTerminal.exe not started by an e2e runtime. */
function userBatPids(table: Proc[]): number[] {
  return table.filter(p => p.Name.toLowerCase() === 'betteragentterminal.exe' && !(p.CommandLine ?? '').includes('--runtime=e2e-')).map(p => p.ProcessId).sort((a, b) => a - b)
}

function isAlive(pid: number): boolean {
  try { process.kill(pid, 0); return true } catch (err) { return (err as NodeJS.ErrnoException).code === 'EPERM' }
}

/**
 * The debug log lines, without empty ones: the file ends with a newline, so a trailing '' would make
 * `slice(<earlier length>)` skip the first line written after that point.
 */
function debugLog(userData: string): string[] {
  const dir = path.join(userData, 'Logs')
  if (!fs.existsSync(dir)) return []
  return fs.readdirSync(dir).filter(f => f.startsWith('debug-')).sort()
    .flatMap(f => fs.readFileSync(path.join(dir, f), 'utf8').split(/\r?\n/))
    .filter(l => l !== '')
}

/** The `[<prefix>] …` part of a log line (time and level dropped); these lines carry no paths or content. */
const tagged = (lines: string[], prefix: string) => lines.filter(l => l.includes(prefix)).map(l => l.slice(l.indexOf(prefix)).slice(0, 240))

function registry(userData: string): { ptys: { id: string; pid: number }[] } | null {
  try { return JSON.parse(fs.readFileSync(path.join(userData, 'bat-pty-registry.json'), 'utf8')) } catch { return null }
}
const registryPid = (userData: string, id: string): number | null => registry(userData)?.ptys.find(p => p.id === id)?.pid ?? null

/** The terminal ids of the saved window entries (`<userData>/windows.json`), read from disk. */
function savedTerminalIds(userData: string): string[] {
  try {
    const ids: string[] = []
    const walk = (value: unknown) => {
      if (Array.isArray(value)) { value.forEach(walk); return }
      if (!value || typeof value !== 'object') return
      for (const [key, inner] of Object.entries(value as Record<string, unknown>)) {
        if (key === 'terminals' && Array.isArray(inner)) {
          for (const t of inner) if (t && typeof (t as { id?: unknown }).id === 'string') ids.push((t as { id: string }).id)
        } else walk(inner)
      }
    }
    walk(JSON.parse(fs.readFileSync(path.join(userData, 'windows.json'), 'utf8')))
    return ids
  } catch {
    return []
  }
}

// ── window / renderer control from main ──

async function waitWorkspaceStore(win: Page): Promise<void> {
  await expect.poll(async () => (await win.evaluate(async () => (window as AnyApi).electronAPI.workspace.load())) !== null, { timeout: 30_000 }).toBe(true)
}

async function answerRecoveryKeep(win: Page, timeout: number): Promise<boolean> {
  const prompt = win.locator('.recovery-prompt-dialog')
  try { await expect(prompt).toBeVisible({ timeout }) } catch { return false }
  await win.waitForTimeout(500)
  await prompt.locator('.recovery-prompt-actions .btn-primary').click() // "keep" / "Restore session"
  await expect(prompt).toHaveCount(0, { timeout: 15_000 })
  return true
}

/**
 * Replaces `dialog.showMessageBox` in main: the T1196 dialog (its first button is "reload the window") answers with
 * `globalThis.__t1200.answer` (0 = reload, 1 = keep waiting) and is recorded; every other dialog goes to the original.
 */
async function installDialogStub(app: ElectronApplication): Promise<void> {
  await app.evaluate(({ dialog }, source) => {
    const g = globalThis as AnyApi
    const reloadButton = new RegExp(source)
    g.__t1200 = { answer: 1, prompts: [] as Array<{ at: number; buttons: string[]; message: string; hasSignal: boolean; answered: number }> }
    const original = dialog.showMessageBox.bind(dialog)
    ;(dialog as AnyApi).showMessageBox = async (...args: AnyApi[]) => {
      const opts = (args.length > 1 ? args[1] : args[0]) ?? {}
      if (reloadButton.test(String(opts.buttons?.[0] ?? ''))) {
        const answered = g.__t1200.answer
        g.__t1200.prompts.push({ at: performance.now(), buttons: opts.buttons, message: String(opts.message ?? ''), hasSignal: opts.signal instanceof AbortSignal, answered })
        return { response: answered, checkboxChecked: false }
      }
      return original(...(args as [AnyApi]))
    }
  }, RELOAD_BUTTON.source)
}

const setAnswer = (app: ElectronApplication, answer: 0 | 1) => app.evaluate((_e, a) => { (globalThis as AnyApi).__t1200.answer = a }, answer)
const prompts = (app: ElectronApplication): Promise<Array<{ at: number; buttons: string[]; message: string; hasSignal: boolean; answered: number }>> =>
  app.evaluate(() => (globalThis as AnyApi).__t1200.prompts)

/** Starts a busy loop of `ms` in the renderer (not awaited). */
const stickRenderer = (bw: JSHandle, ms: number) => bw.evaluate((w: AnyApi, loop: number) => {
  void w.webContents.executeJavaScript(`{ const end = Date.now() + ${loop}; while (Date.now() < end) {} }`).catch(() => undefined)
}, ms)

/** `answered` / `failed` / `stuck` (no answer to `executeJavaScript('1')` within `ms`). */
const probeRenderer = (bw: JSHandle, ms = 3_000): Promise<string> => bw.evaluate((w: AnyApi, wait: number) => Promise.race([
  w.webContents.executeJavaScript('1').then(() => 'answered', () => 'failed'),
  new Promise<string>(resolve => setTimeout(() => resolve('stuck'), wait)),
]), ms)

/** Emits the `unresponsive` / `responsive` Chromium would send (see the header); returns main's monotonic ms. */
const emitWc = (bw: JSHandle, event: 'unresponsive' | 'responsive'): Promise<number> => bw.evaluate((w: AnyApi, name: string) => {
  w.webContents.emit(name)
  return performance.now()
}, event)

const rendererPid = (bw: JSHandle): Promise<number> => bw.evaluate((w: AnyApi) => w.webContents.getOSProcessId())
const webContentsId = (bw: JSHandle): Promise<number> => bw.evaluate((w: AnyApi) => w.webContents.id)

/** Runs `code` in the window's current renderer from main (JSON of the result, `failed …` or `stuck`). */
const inPage = (bw: JSHandle, code: string): Promise<string> => bw.evaluate(async (w: AnyApi, js: string) => Promise.race([
  w.webContents.executeJavaScript(js).then((v: unknown) => JSON.stringify(v ?? null), (e: unknown) => `failed ${e}`),
  new Promise<string>(resolve => setTimeout(() => resolve('stuck'), 5_000)),
]), code)

/** Answers the Recovery prompt of the reloaded page ("Restore session") from main. */
async function restoreSessionFromMain(bw: JSHandle, ev: (l: string) => void, shotName: string): Promise<void> {
  await expect.poll(() => inPage(bw, "!!document.querySelector('.recovery-prompt-actions .btn-primary')"), { timeout: 60_000 }).toBe('true')
  const text = await inPage(bw, "(document.querySelector('.recovery-prompt-dialog')?.textContent ?? '').replace(/\\s+/g, ' ').trim().slice(0, 160)")
  const button = await inPage(bw, "(document.querySelector('.recovery-prompt-actions .btn-primary')?.textContent ?? '').trim()")
  ev(`Recovery prompt after the reload: ${text}; primary button ${button}; screenshot ${await mainShot(bw, shotName)}`)
  expect(await inPage(bw, "(document.querySelector('.recovery-prompt-actions .btn-primary').click(), true)")).toBe('true')
  await expect.poll(() => inPage(bw, "!!document.querySelector('.recovery-prompt-dialog')"), { timeout: 15_000 }).toBe('false')
}

/** Writes `echo <marker>` to `id` from the page and waits for the marker in the PTY buffer. */
async function echoFromMain(bw: JSHandle, id: string, marker: string): Promise<boolean> {
  const wrote = await inPage(bw, `window.electronAPI.pty.write(${JSON.stringify(id)}, 'echo ${marker}\\r').then(r => r?.ok ?? r)`)
  if (wrote !== 'true') return false
  try {
    await expect.poll(() => inPage(bw, `window.electronAPI.pty.getBuffer(${JSON.stringify(id)}).then(b => (b?.data ?? '').replace(/\\r?\\n/g, '').includes(${JSON.stringify(marker)}))`), { timeout: 30_000 }).toBe('true')
    return true
  } catch {
    return false
  }
}

/** Ends the instance and checks nothing of it is left (its Terminal Server and shells). */
async function closeAndCheck(inst: IsolatedInstance | undefined, log: Log): Promise<string[]> {
  if (!inst) return []
  const serverPid = readPid(inst.userData)
  const shells = registry(inst.userData)?.ptys.map(p => p.pid) ?? []
  const mainPid = await inst.app.evaluate(() => process.pid).catch(() => 0)
  await closeIsolated(inst, log)
  await new Promise(r => setTimeout(r, 3_000))
  const left = [serverPid, mainPid, ...shells].filter((p): p is number => !!p && isAlive(p))
  log(`after close: main ${mainPid ? (isAlive(mainPid) ? 'alive' : 'gone') : 'n/a'}, Terminal Server ${serverPid ? (isAlive(serverPid) ? 'alive' : 'gone') : 'n/a'}, shells alive ${shells.filter(isAlive).length}/${shells.length}`)
  // only this instance's processes (the pid file / registry of its own userData), never the user's
  for (const pid of left) await run('taskkill', ['/T', '/F', '/PID', String(pid)]).catch(() => '')
  return left.map(String)
}

test.skip(process.platform !== 'win32', 'Windows only, as the other installed-build acceptance specs')

let root = ''
let userBatBefore: number[] = []

test.beforeAll(async () => {
  fs.mkdirSync(shotsDir(), { recursive: true })
  root = fs.mkdtempSync(path.join(os.tmpdir(), `bat-e2e-${RUN_TAG}-`))
  userBatBefore = userBatPids(await processTable())
})

test.afterAll(async () => {
  const log = (m: string) => console.log(`[t1200] ${m}`)
  if (root) for (let i = 0; i < 10 && fs.existsSync(root); i++) {
    try { fs.rmSync(root, { recursive: true, force: true }) } catch { await new Promise(r => setTimeout(r, 500)) }
  }
  log(`temp workspaces removed: ${root ? !fs.existsSync(root) : 'n/a'}`)
  const table = await processTable()
  const userBatAfter = userBatPids(table)
  const stillRunning = userBatBefore.filter(p => userBatAfter.includes(p))
  log(`the user's BAT processes: ${userBatBefore.length} before, ${stillRunning.length} of them still running after${stillRunning.length === userBatBefore.length ? ' (untouched)' : ' — SOME ENDED'}`)
  const ours = table.filter(p => (p.CommandLine ?? '').includes(RUNTIME_MARK))
  log(`processes with --runtime=${RUNTIME_MARK}*: ${ours.length}`)
  const appData = process.env.APPDATA || path.join(os.homedir(), 'AppData', 'Roaming')
  const dirs = fs.readdirSync(appData).filter(n => n.toLowerCase().includes(RUN_TAG))
  log(`*${RUN_TAG}* directories under <appData>: ${dirs.length}${dirs.length ? ` ${JSON.stringify(dirs)}` : ''}`)
  const file = path.join(shotsDir(), 't1200-results.json')
  let earlier: CaseResult[] = []
  try { earlier = (JSON.parse(fs.readFileSync(file, 'utf8')) as { cases?: CaseResult[] }).cases ?? [] } catch { /* first worker */ }
  const results = {
    underTest: E2E_EXECUTABLE ? 'installed' : 'source build',
    userBat: { before: userBatBefore.length, stillRunning: stillRunning.length },
    leftovers: { processes: ours.length, appDataDirs: dirs },
    cases: [...earlier, ...allCases],
  }
  try { fs.writeFileSync(file, JSON.stringify(results, null, 2)) } catch { /* evidence only */ }
  for (const c of allCases) log(`${c.id}: ${c.verdict}${c.error ? ` — ${c.error}` : ''}`)
})

test('T1200 V + B0 + B + A: installed version; BUG-289 — no dialog when not stuck, "keep waiting", "reload the window (terminals kept)"', async () => {
  test.setTimeout(360_000)
  const log = testLogger('t1200')
  const { cases, ev, runCase } = caseRecorder(log)
  const expected = expectedInstalledVersion(E2E_EXECUTABLE)
  log(`under test: ${E2E_EXECUTABLE ? 'installed build' : 'source build'}; expected version: ${expected.version ?? 'none'} (${expected.source})`)

  const folder = path.join(root, 'ws')
  fs.mkdirSync(folder, { recursive: true })
  let inst: IsolatedInstance | undefined
  try {
    inst = await launchIsolated(RUN_TAG, log)
    const { app, win, userData } = inst

    await runCase('V', async () => {
      const actual = await app.evaluate(({ app: a }) => a.getVersion())
      ev(`app.getVersion() = ${actual}; expected ${expected.version ?? 'none'} (source ${expected.source})`)
      if (expected.version === null) { ev(`no expected version: ${expected.detail}`); return 'SKIP' }
      expect(actual).toBe(expected.version)
    })

    await waitWorkspaceStore(win)
    expect(await win.evaluate(async (data) => (window as AnyApi).electronAPI.workspace.save(data), JSON.stringify({
      workspaces: [{ id: WS, name: 'T1200', folderPath: folder, createdAt: Date.now() }],
      activeWorkspaceId: WS,
      activeGroup: null,
      terminals: [{ id: TAB, workspaceId: WS, type: 'terminal', title: 'T1200', cwd: folder }],
      activeTerminalId: TAB,
    }))).toBe(true)
    await win.reload()
    await win.waitForLoadState('domcontentloaded')
    if (await answerRecoveryKeep(win, 3_000)) log('a Recovery prompt after the seed reload was answered "keep"')
    await expect(win.locator('.workspace-container.active .terminal-wrapper')).toHaveCount(1, { timeout: 30_000 })
    await expect.poll(() => registryPid(userData, TAB), { timeout: 45_000 }).not.toBeNull()
    const shell = registryPid(userData, TAB)!
    const bw = await app.browserWindow(win)
    const wcId = await webContentsId(bw)
    await installDialogStub(app)
    await win.waitForTimeout(1_500)
    log(`shell tab on a live PTY: registry pid recorded ${shell > 0}; Terminal Server pid file ${readPid(userData) !== null}; main window webContents #${wcId}`)

    await runCase('B0', async () => {
      const logStart = debugLog(userData).length
      await win.waitForTimeout(8_000)
      const idle = tagged(debugLog(userData).slice(logStart), '[renderer-unresponsive]')
      ev(`8 s with the renderer idle: [renderer-unresponsive] lines ${JSON.stringify(idle)}; T1196 dialogs ${(await prompts(app)).length}`)
      expect(idle, 'no line while not stuck').toEqual([])
      expect((await prompts(app)).length, 'no dialog while not stuck').toBe(0)
      // a hang shorter than the threshold: the renderer is not stuck, `responsive` follows within 1 s
      expect(await probeRenderer(bw, 2_000)).toBe('answered')
      await emitWc(bw, 'unresponsive')
      await win.waitForTimeout(1_000)
      await emitWc(bw, 'responsive')
      await win.waitForTimeout(PROMPT_AFTER_MS + 2_000)
      const short = tagged(debugLog(userData).slice(logStart), '[renderer-unresponsive]')
      ev(`unresponsive → responsive after 1 s, then ${PROMPT_AFTER_MS + 2_000} ms: lines ${JSON.stringify(short)}; dialogs ${(await prompts(app)).length}`)
      expect(short.some(l => /\] start window=main#\d+/.test(l))).toBe(true)
      expect(short.some(l => /\] end window=main#\d+ durationMs=\d+$/.test(l)), 'end without reason / prompted').toBe(true)
      expect(short.filter(l => l.includes('] prompt window='))).toEqual([])
      expect((await prompts(app)).length, 'no dialog for a hang shorter than 5 s').toBe(0)
    })

    await runCase('B', async () => {
      const logStart = debugLog(userData).length
      const pidBefore = await rendererPid(bw)
      await setAnswer(app, 1) // keep waiting
      const loopMs = 25_000
      const loopStart = Date.now()
      await stickRenderer(bw, loopMs)
      const probe = await probeRenderer(bw)
      ev(`busy loop ${loopMs} ms in the renderer; executeJavaScript('1') within 3 s: ${probe}`)
      expect(probe, 'the renderer really is stuck').toBe('stuck')
      const emittedAt = await emitWc(bw, 'unresponsive')
      await expect.poll(() => debugLog(userData).slice(logStart).some(l => /\[renderer-unresponsive\] start window=main#\d+/.test(l)), { timeout: 10_000 }).toBe(true)
      await expect.poll(async () => (await prompts(app)).length, { timeout: 20_000 }).toBe(1)
      const p = (await prompts(app))[0]
      const toDialog = Math.round(p.at - emittedAt)
      ev(`dialog ${toDialog} ms after unresponsive: message ${JSON.stringify(p.message)}, buttons ${JSON.stringify(p.buttons)}, closable by signal ${p.hasSignal}; answered "keep waiting" (${p.answered})`)
      expect(toDialog).toBeGreaterThanOrEqual(PROMPT_AFTER_MS - 100)
      expect(toDialog).toBeLessThan(PROMPT_AFTER_MS + 3_000)
      expect(p.hasSignal).toBe(true)
      await expect.poll(() => debugLog(userData).slice(logStart).some(l => /\[renderer-unresponsive\] choice=wait window=main#\d+/.test(l)), { timeout: 10_000 }).toBe(true)
      // the loop ends → the renderer answers again
      await expect.poll(() => probeRenderer(bw, 2_000), { timeout: loopMs + 15_000, intervals: [1_000] }).toBe('answered')
      ev(`the renderer answers again ${Date.now() - loopStart} ms after the loop started`)
      await win.waitForTimeout(3_000)
      const byChromium = debugLog(userData).slice(logStart).some(l => /\[renderer-unresponsive\] end window=/.test(l))
      if (!byChromium) await emitWc(bw, 'responsive')
      ev(`responsive: ${byChromium ? 'sent by Chromium itself' : 'not sent by Chromium within 3 s (debugger attached) — emitted by main (stand-in)'}`)
      await expect.poll(() => debugLog(userData).slice(logStart).some(l => /\[renderer-unresponsive\] end window=main#\d+ durationMs=\d+ prompted=yes choice=wait/.test(l)), { timeout: 10_000 }).toBe(true)
      const pidAfter = await rendererPid(bw)
      ev(`renderer process before / after: same ${pidBefore === pidAfter}`)
      expect(pidAfter, 'no reload: the same renderer process').toBe(pidBefore)
      const lines = tagged(debugLog(userData).slice(logStart), '[renderer-unresponsive]')
      ev(`log: ${JSON.stringify(lines)}`)
      expect(lines.filter(l => l.includes('] reload window='))).toEqual([])
      const recovery = await win.locator('.recovery-prompt-dialog').count()
      const tabs = await win.locator('.workspace-container.active .terminal-wrapper').count()
      const echoed = await echoFromMain(bw, TAB, 'T1200BWAIT')
      ev(`after waiting: ${tabs} tab(s), Recovery prompt shown ${recovery > 0}, the tab answers an echo ${echoed}, registry shell pid unchanged ${registryPid(userData, TAB) === shell}; screenshot ${await shot(win, 'b1-after-wait.png')}`)
      expect(recovery).toBe(0)
      expect(tabs).toBe(1)
      expect(echoed).toBe(true)
      await win.waitForTimeout(PROMPT_AFTER_MS + 2_000)
      ev(`${PROMPT_AFTER_MS + 2_000} ms later: dialogs ${(await prompts(app)).length} (no second one)`)
      expect((await prompts(app)).length).toBe(1)
    })

    await runCase('A', async () => {
      const logStart = debugLog(userData).length
      const before = (await prompts(app)).length
      const pidBefore = await rendererPid(bw)
      ev(`before: registry shell pid recorded ${registryPid(userData, TAB) === shell}, tabs ${await win.locator('.workspace-container.active .terminal-wrapper').count()}; screenshot ${await shot(win, 'a0-before.png')}`)
      await setAnswer(app, 0) // reload the window
      await stickRenderer(bw, 120_000)
      const probe = await probeRenderer(bw)
      ev(`busy loop 120000 ms in the renderer; executeJavaScript('1') within 3 s: ${probe}`)
      expect(probe, 'the renderer really is stuck').toBe('stuck')
      const emittedAt = await emitWc(bw, 'unresponsive')
      await expect.poll(() => debugLog(userData).slice(logStart).some(l => /\[renderer-unresponsive\] start window=main#\d+/.test(l)), { timeout: 10_000 }).toBe(true)
      await expect.poll(async () => (await prompts(app)).length, { timeout: 20_000 }).toBe(before + 1)
      const p = (await prompts(app))[before]
      const toDialog = Math.round(p.at - emittedAt)
      ev(`dialog ${toDialog} ms after unresponsive; answered "reload the window (terminals kept)" (${p.answered})`)
      expect(toDialog).toBeGreaterThanOrEqual(PROMPT_AFTER_MS - 100)
      await expect.poll(() => debugLog(userData).slice(logStart).some(l => /\[renderer-unresponsive\] reload window=main#\d+ shared=\d+/.test(l)), { timeout: 30_000 }).toBe(true)
      await expect.poll(() => debugLog(userData).slice(logStart).some(l => /\[renderer-unresponsive\] end window=main#\d+ durationMs=\d+ reason=gone prompted=yes choice=reload/.test(l)), { timeout: 30_000 }).toBe(true)
      await expect.poll(() => inPage(bw, 'typeof window.electronAPI'), { timeout: 30_000 }).toBe('"object"')
      const pidAfter = await rendererPid(bw)
      ev(`renderer process replaced: ${pidAfter !== pidBefore} (crashed ${await bw.evaluate((w: AnyApi) => w.webContents.isCrashed())})`)
      expect(pidAfter, 'a new renderer process').not.toBe(pidBefore)
      await restoreSessionFromMain(bw, ev, 'a1-recovery-prompt.png')
      await expect.poll(() => inPage(bw, "document.querySelectorAll('.workspace-container.active .terminal-wrapper').length"), { timeout: 30_000 }).toBe('1')
      await expect.poll(() => debugLog(userData).slice(logStart).some(l => l.includes(`pty:create SKIP (idempotent) id=${TAB}`)), { timeout: 30_000 }).toBe(true)
      expect(registryPid(userData, TAB), 'the same shell (registry pid unchanged)').toBe(shell)
      const echoed = await echoFromMain(bw, TAB, 'T1200ARELOAD')
      ev(`after "Restore session": 1 tab, pty:create SKIP (idempotent) for the tab, registry shell pid unchanged ${registryPid(userData, TAB) === shell}, answers an echo ${echoed}; screenshot ${await mainShot(bw, 'a2-after-restore.png')}`)
      expect(echoed).toBe(true)
      expect(registryPid(userData, TAB)).toBe(shell)
      ev(`log: ${JSON.stringify(tagged(debugLog(userData).slice(logStart), '[renderer-unresponsive]'))}`)
      ev(`hold / recovery lines: ${JSON.stringify(tagged(debugLog(userData).slice(logStart), '[BUG-146]'))}`)
    })
  } finally {
    const left = await closeAndCheck(inst, log)
    if (left.length) log(`killed leftovers of this instance: ${left.length}`)
  }
  expect(cases.filter(c => c.verdict === 'FAIL').map(c => c.id)).toEqual([])
})

interface HelperRun { code: number | null; stdout: string; stderr: string; terminalId?: string }

function runHelper(env: NodeJS.ProcessEnv, args: string[], cwd: string): Promise<HelperRun> {
  return new Promise((resolve) => {
    execFile(process.execPath, [HELPER, ...args], { env, cwd, timeout: 30_000, windowsHide: true }, (err, stdout, stderr) => {
      const errCode = (err as { code?: unknown } | null)?.code
      const code = !err ? 0 : typeof errCode === 'number' ? errCode : -1
      resolve({ code, stdout: String(stdout), stderr: String(stderr), terminalId: /Terminal created: (\S+)/.exec(String(stdout))?.[1] })
    })
  })
}

test('T1200 C: BUG-290 — a dispatch and a --close-worker while the renderer is stuck are applied after the reload', async () => {
  test.setTimeout(300_000)
  const log = testLogger('t1200')
  const { cases, ev, runCase } = caseRecorder(log)
  const tmp = path.join(root, 'c')
  const folder = path.join(tmp, 'ws')
  fs.mkdirSync(folder, { recursive: true })
  const workerScript = path.join(tmp, 'worker.mjs').split(path.sep).join('/')
  fs.writeFileSync(workerScript, WORKER_SCRIPT)
  let inst: IsolatedInstance | undefined
  try {
    inst = await launchIsolated(`${RUN_TAG}-c`, log)
    const { app, win, userData, remotePort } = inst
    await waitWorkspaceStore(win)

    await runCase('C', async () => {
      const helperVersion = await runHelper({ ...process.env }, ['--version'], tmp)
      ev(`helper under test: ${E2E_EXECUTABLE ? 'installed resources/scripts/bat-terminal.mjs' : 'repo scripts/bat-terminal.mjs'}; --version → ${helperVersion.stdout.trim()} (exit ${helperVersion.code})`)
      expect(await win.evaluate((def) => (window as AnyApi).electronAPI.agent.registerCustomCli(def), {
        id: WORKER_AGENT, name: 'T1200 worker', icon: 'W', color: '#888888', command: 'node', args: [workerScript],
      })).toBeTruthy()
      expect(await win.evaluate(async (data) => (window as AnyApi).electronAPI.workspace.save(data), JSON.stringify({
        workspaces: [{ id: WS_C, name: 'T1200-C', folderPath: folder, createdAt: Date.now(), defaultAgent: WORKER_AGENT }],
        activeWorkspaceId: WS_C,
        activeGroup: null,
        terminals: [{ id: TOWER, workspaceId: WS_C, type: 'terminal', title: 'Tower', cwd: folder }],
        activeTerminalId: TOWER,
      }))).toBe(true)
      await win.reload()
      await win.waitForLoadState('domcontentloaded')
      if (await answerRecoveryKeep(win, 3_000)) log('a Recovery prompt after the seed reload was answered "keep"')
      await expect(win.locator('.workspace-container.active .terminal-wrapper')).toHaveCount(1, { timeout: 30_000 })

      await expect.poll(() => fs.existsSync(path.join(userData, 'server-token.json')), { timeout: 30_000 }).toBe(true)
      const record = JSON.parse(fs.readFileSync(path.join(userData, 'server-token.json'), 'utf8'))
      const token: string = record.encrypted
        ? await app.evaluate(async ({ safeStorage }, data) => (await safeStorage.decryptStringAsync(Buffer.from(data, 'base64'))).result, record.data as string)
        : record.data
      const env: NodeJS.ProcessEnv = {}
      for (const [k, v] of Object.entries(process.env)) if (!k.startsWith('BAT_') && !k.startsWith('CT_')) env[k] = v
      Object.assign(env, {
        BAT_REMOTE_PORT: String(remotePort),
        BAT_REMOTE_TOKEN: token,
        BAT_SERVER_CERT_PATH: path.join(userData, 'server-cert.json'),
        BAT_HELPER_LOG_DIR: path.join(tmp, 'helper-logs'),
        BAT_USER_DATA: tmp,
      })
      const dispatch = async (workorder: string) => {
        const r = await runHelper(env, ['--notify-id', TOWER, '--workspace', WS_C, '--skill', 'ct-exec', '--workorder', workorder], folder)
        ev(`dispatch ${workorder} from the Tower tab: exit ${r.code}${r.code !== 0 ? `, stderr ${JSON.stringify(r.stderr.trim().slice(0, 200))}` : ''}`)
        expect(r.code, r.stderr).toBe(0)
        expect(r.terminalId).toBeTruthy()
        return r.terminalId!
      }

      // W1 while the renderer works: added and saved (the normal path settles it)
      const w1 = await dispatch(W1_ORDER)
      await expect.poll(() => savedTerminalIds(userData), { timeout: 20_000 }).toContain(w1)
      await expect(win.locator('.workspace-container.active .terminal-wrapper')).toHaveCount(2, { timeout: 20_000 })
      await expect(win.locator('.workspace-container.active')).toContainText(`t1200 worker ran: /ct-exec ${W1_ORDER}`, { timeout: 30_000 })
      await expect.poll(() => debugLog(userData).some(l => l.includes(`[pending-tab-events] confirmed created id=${w1.slice(0, 8)} workorder=${W1_ORDER} by=saved`)), { timeout: 20_000 }).toBe(true)
      await expect.poll(() => registryPid(userData, w1), { timeout: 30_000 }).not.toBeNull()
      ev(`W1 ${w1.slice(0, 8)} (${W1_ORDER}) shown, saved, worker line printed, registry PTY recorded; screenshot ${await shot(win, 'c0-w1.png')}`)

      const bw = await app.browserWindow(win)
      await installDialogStub(app)
      await setAnswer(app, 0) // reload the window
      const logStart = debugLog(userData).length

      // stick the renderer, then dispatch W2 and close W1
      await stickRenderer(bw, 120_000)
      const probe = await probeRenderer(bw)
      ev(`busy loop 120000 ms in the renderer; executeJavaScript('1') within 3 s: ${probe}`)
      expect(probe, 'the renderer really is stuck').toBe('stuck')
      const w2 = await dispatch(W2_ORDER)
      await expect.poll(() => registryPid(userData, w2), { timeout: 30_000 }).not.toBeNull()
      const w2Shell = registryPid(userData, w2)!
      const closed = await runHelper(env, ['--close-worker', W1_ORDER, '--notify-id', TOWER], tmp)
      ev(`--close-worker ${W1_ORDER} --notify-id <Tower>: exit ${closed.code}; stdout ${JSON.stringify(closed.stdout.trim().slice(0, 160))}`)
      expect(closed.code, closed.stderr).toBe(0)
      await expect.poll(() => debugLog(userData).slice(logStart).some(l => l.includes(`[close-worker] tower=${TOWER} workorder=${W1_ORDER} id=${w1} → close requested`)), { timeout: 30_000 }).toBe(true)
      await new Promise(r => setTimeout(r, 1_500))
      const savedWhileStuck = savedTerminalIds(userData)
      ev(`while stuck: W2 ${w2.slice(0, 8)} in the registry (PTY running), saved ${savedWhileStuck.includes(w2)}; W1 still saved ${savedWhileStuck.includes(w1)}, PTY alive ${registryPid(userData, w1) !== null}; renderer still stuck ${await probeRenderer(bw, 1_000)}`)
      expect(savedWhileStuck, 'the stuck renderer saved nothing').not.toContain(w2)
      expect(savedWhileStuck, 'nor closed W1').toContain(w1)

      // unresponsive → dialog → reload; then the Recovery prompt → "Restore session"
      await emitWc(bw, 'unresponsive')
      await expect.poll(() => debugLog(userData).slice(logStart).some(l => /\[renderer-unresponsive\] reload window=main#\d+/.test(l)), { timeout: 60_000 }).toBe(true)
      await restoreSessionFromMain(bw, ev, 'c1-recovery-prompt.png')

      const resend = new RegExp(`\\[pending-tab-events\\] resend created=1 close=1 window=webContents#\\d+ \\((created:${w2.slice(0, 8)}/${W2_ORDER},close:${w1.slice(0, 8)}/${W1_ORDER}|close:${w1.slice(0, 8)}/${W1_ORDER},created:${w2.slice(0, 8)}/${W2_ORDER})\\)`)
      await expect.poll(() => debugLog(userData).slice(logStart).some(l => resend.test(l)), { timeout: 30_000 }).toBe(true)
      await expect.poll(() => savedTerminalIds(userData), { timeout: 30_000 }).toContain(w2)
      await expect.poll(() => savedTerminalIds(userData), { timeout: 30_000 }).not.toContain(w1)
      await expect.poll(() => registryPid(userData, w1), { timeout: 30_000 }).toBeNull()
      await expect.poll(() => inPage(bw, "document.querySelectorAll('.workspace-container.active .terminal-wrapper').length"), { timeout: 30_000 }).toBe('2')
      expect(registryPid(userData, w2), 'W2 on the same shell').toBe(w2Shell)
      const echoed = await echoFromMain(bw, w2, 'T1200CRELOAD')
      const workerLine = await inPage(bw, `window.electronAPI.pty.getBuffer(${JSON.stringify(w2)}).then(b => (b?.data ?? '').replace(/\\r?\\n/g, '').includes(${JSON.stringify(`t1200 worker ran: /ct-exec ${W2_ORDER}`)}))`)
      await expect.poll(() => debugLog(userData).slice(logStart).some(l => l.includes(`[pending-tab-events] confirmed created id=${w2.slice(0, 8)} workorder=${W2_ORDER} by=saved`)), { timeout: 20_000 }).toBe(true)
      const closeConfirmed = debugLog(userData).slice(logStart).some(l => l.includes(`[pending-tab-events] confirmed close id=${w1.slice(0, 8)} workorder=${W1_ORDER} by=pty-ended`))
      const saved = savedTerminalIds(userData)
      ev(`after the reload: 2 tabs (Tower + W2); saved ${JSON.stringify(saved.map(id => id === TOWER ? 'Tower' : id === w2 ? `W2 ${w2.slice(0, 8)}` : id === w1 ? `W1 ${w1.slice(0, 8)}` : id.slice(0, 8)))}; W2 registry shell pid unchanged ${registryPid(userData, w2) === w2Shell}, its worker line in the buffer ${workerLine}, answers an echo ${echoed}; W1 PTY gone ${registryPid(userData, w1) === null}, close confirmed by pty-ended ${closeConfirmed}; screenshot ${await mainShot(bw, 'c2-after-reload.png')}`)
      expect(echoed).toBe(true)
      expect(workerLine).toBe('true')
      expect(closeConfirmed).toBe(true)
      expect(registryPid(userData, w2)).toBe(w2Shell)
      ev(`log: ${JSON.stringify(tagged(debugLog(userData).slice(logStart), '[pending-tab-events]'))}`)
      ev(`log: ${JSON.stringify(tagged(debugLog(userData).slice(logStart), '[renderer-unresponsive]'))}`)
    })
  } finally {
    const left = await closeAndCheck(inst, log)
    if (left.length) log(`killed leftovers of this instance: ${left.length}`)
  }
  expect(cases.filter(c => c.verdict === 'FAIL').map(c => c.id)).toEqual([])
})

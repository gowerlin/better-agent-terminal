// T1189: automated acceptance of v0.8.5-pre.6 (A-65) on the INSTALLED build — BUG-288 (T1182 / T1185), the Control
// Tower workspace switch (T1186 / T1187) and the fixed Settings tab bar (T1184).
//
//   V  (test 1) the version under test: `app.getVersion()` equals `expectedInstalledVersion()` (T1122).
//   A  (test 1, T1182) a live shell tab (the Terminal Server has a PTY), a PDF opened in the Files tab (an iframe: its
//      `did-start-loading` used to start the reload hold, which no `did-finish-load` ended) → a new terminal tab prints
//      shell output within seconds, and the log has no `pty:create held (reload: probing`.
//   B  (test 1, T1006 not regressed) main-process `webContents.reload()` with a live PTY → the Recovery prompt;
//      "keep" → the tabs stay, the log has `pty:create released`, the first tab answers an `echo`.
//   C  (test 1, T1185) a main-frame navigation stopped before it commits → no hold left (`reload stopped before finish`
//      or no hold at all), a new terminal tab prints shell output within seconds. Two timings, both recorded:
//      C1 `reload()` + `stop()` in one main-process turn; C2 `loadURL()` of a local http address that never answers,
//      `stop()` 800 ms later (the navigation cannot commit: no response).
//   D  (test 2, T1186 / T1187) two workspaces with different `_ct-workorders/T*.md`: ① switching to the other one never
//      shows the previous workspace's orders in a frame where the new one is active; ② switching back shows the last
//      orders at once (snapshot), then the same orders; ③ a status changed outside BAT (same size, same mtime: the
//      read cache cannot see it) shows after ↻.
//   E  (test 2, T1184) Settings: the content scrolled to the bottom → the tab bar stays in view; another tab → the
//      content's `scrollTop` is 0.
//
//   BAT_E2E_EXECUTABLE="C:/Program Files/BetterAgentTerminal/BetterAgentTerminal.exe" BAT_E2E_EXPECT_VERSION=0.8.5-pre.6 \
//     npx playwright test e2e/t1189-acceptance-pre6.spec.ts
//
// No model turn (no claude / codex). Isolation: each test launches its own runtime (`--runtime=e2e-t1189-*`, own
// userData, own remote port, inherited BAT_* / CT_* dropped; fixtures/electron-isolation.ts). The BAT the user is
// running is never touched: its processes are listed before and after (they must all still run), and the leftover
// checks at the end look only for `e2e-t1189` runtimes. Workspaces are fresh temp folders, removed afterwards.
//
// Evidence: `t1189-results.json` + screenshots in `%TEMP%/bat-t1189-shots/<version>-<YYYYMMDD-HHMMSS>/` (T1128).
// Each case PASS / FAIL / SKIP; a test fails at its end on a FAIL. Windows only (as the other installed-build specs).
import { test, expect, type ElectronApplication, type Page, type Locator, type JSHandle } from '@playwright/test'
import fs from 'node:fs'
import http from 'node:http'
import type net from 'node:net'
import os from 'node:os'
import path from 'node:path'
import { E2E_EXECUTABLE, closeIsolated, launchIsolated, readPid, run, testLogger, type IsolatedInstance, type Log } from './fixtures/electron-isolation'
import { acceptanceShotsDir } from './fixtures/acceptance-shots'
import { expectedInstalledVersion } from './fixtures/installed-version'

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type AnyApi = any

const RUN_TAG = 't1189'
const RUNTIME_MARK = `e2e-${RUN_TAG}`
const WS = 'e2e-t1189-ws'
const WS_A = 'e2e-t1189-ws-a'
const WS_B = 'e2e-t1189-ws-b'
const SHELL_TAB = 'e2e-t1189-shell'
/** "within seconds": a new tab's first shell output. */
const SHELL_OUTPUT_MS = 10_000
const ORDERS_A = ['T9101', 'T9102']
const ORDERS_B = ['T9201', 'T9202']
/** Seed mtime (whole seconds, so it can be restored exactly after an edit). */
const SEED_MTIME_S = 1_798_000_000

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

async function shot(target: Page | Locator, name: string): Promise<string> {
  const file = path.join(shotsDir(), name)
  await target.screenshot({ path: file }).catch(() => undefined)
  return fs.existsSync(file) ? name : `${name} (not written)`
}

// ── processes, logs ──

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

function debugLog(userData: string): string[] {
  const dir = path.join(userData, 'Logs')
  if (!fs.existsSync(dir)) return []
  return fs.readdirSync(dir).filter(f => f.startsWith('debug-')).sort()
    .flatMap(f => fs.readFileSync(path.join(dir, f), 'utf8').split(/\r?\n/))
}

/** Log lines about the hold / the reload events, with the time prefix dropped; no paths in them. */
const HOLD_LINE = /\[BUG-146\] pty:create (held|released)|reload detected|did-start-loading|did-finish-load|Recovery|recovery/
const trimLine = (l: string) => l.replace(/^\S+\s+(\[[A-Z]+\]\s+)?/, '').slice(0, 200)

function registry(userData: string): { ptys: { id: string; pid: number }[] } | null {
  try { return JSON.parse(fs.readFileSync(path.join(userData, 'bat-pty-registry.json'), 'utf8')) } catch { return null }
}

// ── workspace seeding ──

function minimalPdf(): Buffer {
  const content = 'BT /F1 24 Tf 40 100 Td (T1189) Tj ET'
  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 200 200] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>',
    `<< /Length ${content.length} >>\nstream\n${content}\nendstream`,
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
  ]
  let out = '%PDF-1.4\n'
  const offsets: number[] = []
  objects.forEach((body, i) => { offsets.push(out.length); out += `${i + 1} 0 obj\n${body}\nendobj\n` })
  const xref = out.length
  out += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`
  for (const o of offsets) out += `${String(o).padStart(10, '0')} 00000 n \n`
  out += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`
  return Buffer.from(out, 'latin1')
}

function workOrder(id: string, title: string, status: string): string {
  return [
    '---',
    'schema_version: 1',
    'schema_kind: workorder',
    `id: ${id}`,
    `title: "${title}"`,
    'type: implementation',
    `status: ${status}`,
    'created_at: "2026-12-27T10:00:00+08:00"',
    '---',
    '',
    `# ${id} — ${title}`,
    '',
    'Fake work order of the T1189 acceptance.',
    '',
  ].join('\n')
}

function seedCtFolder(folder: string, ids: string[], label: string): void {
  const dir = path.join(folder, '_ct-workorders')
  fs.mkdirSync(dir, { recursive: true })
  for (const id of ids) {
    const file = path.join(dir, `${id}-${label.toLowerCase()}.md`)
    fs.writeFileSync(file, workOrder(id, `${label} ${id}`, 'PENDING'))
    fs.utimesSync(file, SEED_MTIME_S, SEED_MTIME_S)
  }
}

async function waitWorkspaceStore(win: Page): Promise<void> {
  await expect.poll(async () => (await win.evaluate(async () => (window as AnyApi).electronAPI.workspace.load())) !== null, { timeout: 30_000 }).toBe(true)
}

async function saveAndReload(win: Page, seed: Record<string, unknown>): Promise<void> {
  expect(await win.evaluate(async (data) => (window as AnyApi).electronAPI.workspace.save(data), JSON.stringify(seed))).toBe(true)
  await win.reload()
  await win.waitForLoadState('domcontentloaded')
}

// ── shell output (the canvas renderer leaves no text in the DOM) ──

async function installOutputRecorder(win: Page): Promise<void> {
  await win.evaluate(() => {
    const w = window as AnyApi
    const rec = { first: {} as Record<string, number>, out: {} as Record<string, string> }
    w.__t1189Out = rec
    w.electronAPI.pty.onOutput((id: string, data: string) => {
      if (!(id in rec.first)) rec.first[id] = Date.now()
      rec.out[id] = ((rec.out[id] ?? '') + data).slice(-4000)
    })
  })
}
const outputRec = (win: Page): Promise<{ first: Record<string, number>; out: Record<string, string> }> => win.evaluate(() => (window as AnyApi).__t1189Out)

async function savedIds(win: Page): Promise<string[]> {
  const raw = await win.evaluate(async () => (window as AnyApi).electronAPI.workspace.load())
  return raw ? (JSON.parse(raw) as { terminals: { id: string }[] }).terminals.map(t => t.id) : []
}

/**
 * Opens a new terminal tab from the "+" menu and returns its id and the ms from the click to its first shell output
 * (null = none within `SHELL_OUTPUT_MS`). The output recorder must be installed (after the last reload).
 */
async function newTerminalOutput(win: Page): Promise<{ id: string; ms: number | null; tabs: number }> {
  const view = win.locator('.workspace-container.active')
  const before = await view.locator('.terminal-wrapper').count()
  const known = new Set([...(await savedIds(win)), ...Object.keys((await outputRec(win)).first)])
  await win.evaluate(() => window.dispatchEvent(new CustomEvent('workspace-switch-tab', { detail: { tab: 'terminal' } })))
  await view.locator('.thumbnail-add-btn').click()
  const t0 = Date.now()
  await win.locator('.thumbnail-add-menu-item[data-add-menu="terminal"]').first().click()
  await expect(view.locator('.terminal-wrapper')).toHaveCount(before + 1, { timeout: 15_000 })
  let id = ''
  await expect.poll(async () => (id = (await savedIds(win)).find(t => !known.has(t)) ?? ''), { timeout: 15_000 }).not.toBe('')
  let ms: number | null = null
  try {
    await expect.poll(async () => (await outputRec(win)).first[id] ?? 0, { timeout: SHELL_OUTPUT_MS, intervals: [100] }).toBeGreaterThan(0)
    ms = (await outputRec(win)).first[id] - t0
  } catch { /* asserted by the caller */ }
  return { id, ms, tabs: before + 1 }
}

// ── main-process webContents events of the main window ──

async function installEventRecorder(bw: JSHandle): Promise<void> {
  await bw.evaluate((w: AnyApi) => {
    const g = globalThis as AnyApi
    g.__t1189Ev = [] as AnyApi[]
    const wc = w.webContents
    const push = (name: string, extra: Record<string, unknown> = {}) => g.__t1189Ev.push({ name, t: Date.now(), ...extra })
    wc.on('did-start-navigation', (e: AnyApi) => push('did-start-navigation', { main: e?.isMainFrame, same: e?.isSameDocument, scheme: String(e?.url ?? '').split(':')[0] }))
    wc.on('did-start-loading', () => push('did-start-loading', { mainLoading: wc.isLoadingMainFrame() }))
    wc.on('did-stop-loading', () => push('did-stop-loading', { mainLoading: wc.isLoadingMainFrame() }))
    wc.on('did-finish-load', () => push('did-finish-load'))
    wc.on('did-fail-load', (_e: unknown, code: number, _d: unknown, _u: unknown, main: boolean) => push('did-fail-load', { code, main }))
    wc.on('did-fail-provisional-load', (_e: unknown, code: number, _d: unknown, _u: unknown, main: boolean) => push('did-fail-provisional-load', { code, main }))
    wc.on('did-frame-finish-load', (_e: unknown, main: boolean) => push('did-frame-finish-load', { main }))
  })
}
async function takeEvents(app: ElectronApplication): Promise<string> {
  const evs: AnyApi[] = await app.evaluate(() => { const g = globalThis as AnyApi; const e = g.__t1189Ev ?? []; g.__t1189Ev = []; return e })
  const t0 = evs[0]?.t ?? 0
  return evs.map(e => {
    const { name, t, ...rest } = e
    const extra = Object.entries(rest).map(([k, v]) => `${k}=${v}`).join(' ')
    return `+${t - t0}ms ${name}${extra ? ` (${extra})` : ''}`
  }).join('; ')
}

async function answerRecoveryKeep(win: Page, timeout: number): Promise<boolean> {
  const prompt = win.locator('.recovery-prompt-dialog')
  try { await expect(prompt).toBeVisible({ timeout }) } catch { return false }
  await win.waitForTimeout(500)
  await prompt.locator('.recovery-prompt-actions .btn-primary').click() // "keep"
  await expect(prompt).toHaveCount(0, { timeout: 15_000 })
  return true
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
  const log = (m: string) => console.log(`[t1189] ${m}`)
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
  const file = path.join(shotsDir(), 't1189-results.json')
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

test('T1189 V + A + B + C: installed version; BUG-288 — PDF iframe no hold, View→Reload still prompts, stopped navigation releases', async () => {
  test.setTimeout(300_000)
  const log = testLogger('t1189')
  const { cases, ev, runCase } = caseRecorder(log)
  const expected = expectedInstalledVersion(E2E_EXECUTABLE)
  log(`under test: ${E2E_EXECUTABLE ? 'installed build' : 'source build'}; expected version: ${expected.version ?? 'none'} (${expected.source})`)

  const folder = path.join(root, 'ws')
  fs.mkdirSync(folder, { recursive: true })
  const pdf = path.join(folder, 't1189-sample.pdf')
  fs.writeFileSync(pdf, minimalPdf())

  let inst: IsolatedInstance | undefined
  let slow: http.Server | undefined
  const sockets = new Set<net.Socket>()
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
    await saveAndReload(win, {
      workspaces: [{ id: WS, name: 'T1189', folderPath: folder, createdAt: Date.now() }],
      activeWorkspaceId: WS,
      activeGroup: null,
      terminals: [{ id: SHELL_TAB, workspaceId: WS, type: 'terminal', title: 'New Terminal', cwd: folder }],
      activeTerminalId: SHELL_TAB,
    })
    // the seed's reload happens before any PTY exists; answer a prompt anyway if one comes
    if (await answerRecoveryKeep(win, 3_000)) log('a Recovery prompt after the seed reload was answered "keep"')
    await expect(win.locator('.workspace-container.active .terminal-wrapper')).toHaveCount(1, { timeout: 30_000 })
    await expect.poll(() => registry(userData)?.ptys.some(p => p.id === SHELL_TAB) ?? false, { timeout: 45_000 }).toBe(true)
    await installOutputRecorder(win)
    const bw = await app.browserWindow(win)
    await installEventRecorder(bw)
    await win.waitForTimeout(1_500)
    log(`Terminal Server pid file: ${readPid(userData) !== null}; registry PTYs: ${registry(userData)?.ptys.length ?? 0}`)

    await runCase('A', async () => {
      const logStart = debugLog(userData).length
      ev(`live PTY before: registry ${JSON.stringify(registry(userData)?.ptys.map(p => p.id))}, server pid file ${readPid(userData) !== null}`)
      await win.evaluate((p) => {
        window.dispatchEvent(new CustomEvent('workspace-switch-tab', { detail: { tab: 'files' } }))
        window.dispatchEvent(new CustomEvent('file-tree-reveal', { detail: { path: p } }))
      }, pdf)
      const frame = win.locator('.file-preview-pdf iframe')
      await expect(frame).toBeVisible({ timeout: 20_000 })
      // the iframe's own load (main process): a non-main frame finished loading
      await expect.poll(async () => app.evaluate(() => ((globalThis as AnyApi).__t1189Ev ?? []).some((e: AnyApi) => e.name === 'did-frame-finish-load' && e.main === false)), { timeout: 20_000 }).toBe(true)
      await win.waitForTimeout(1_500)
      ev(`PDF preview: iframe src scheme ${JSON.stringify(((await frame.getAttribute('src')) ?? '').split(':')[0])}; screenshot ${await shot(win, 'a1-pdf-preview.png')}`)
      ev(`main-window events while the PDF loaded: ${await takeEvents(app)}`)
      const r = await newTerminalOutput(win)
      ev(`new terminal tab: first shell output ${r.ms === null ? `none within ${SHELL_OUTPUT_MS} ms` : `${r.ms} ms`} after the click (tabs ${r.tabs})`)
      ev(`screenshot ${await shot(win, 'a2-new-terminal.png')}`)
      await win.waitForTimeout(1_000)
      const lines = debugLog(userData).slice(logStart)
      const holdLines = lines.filter(l => HOLD_LINE.test(l)).map(trimLine)
      ev(`log since the PDF was opened (${lines.length} lines; hold / load lines): ${JSON.stringify(holdLines)}`)
      const probingHold = lines.filter(l => l.includes('pty:create held (reload: probing'))
      ev(`lines with "pty:create held (reload: probing": ${probingHold.length}`)
      expect(lines.filter(l => l.includes('did-start-loading')).length, 'the iframe sent did-start-loading (the T1182 trigger)').toBeGreaterThan(0)
      expect(probingHold, 'no reload hold from the iframe').toEqual([])
      expect(r.ms, 'the new tab printed shell output within seconds').not.toBeNull()
    })

    await runCase('B', async () => {
      const logStart = debugLog(userData).length
      const view = win.locator('.workspace-container.active')
      const tabsBefore = await view.locator('.terminal-wrapper').count()
      ev(`before the reload: ${tabsBefore} tabs; registry ${registry(userData)?.ptys.length ?? 0} PTYs`)
      await bw.evaluate((w: AnyApi) => { w.webContents.reload() })
      await win.waitForLoadState('domcontentloaded')
      const prompt = win.locator('.recovery-prompt-dialog')
      await expect(prompt, 'the Recovery prompt after webContents.reload()').toBeVisible({ timeout: 30_000 })
      ev(`Recovery prompt text: ${JSON.stringify(((await prompt.textContent()) ?? '').replace(/\s+/g, ' ').trim().slice(0, 160))}; screenshot ${await shot(win, 'b1-recovery-prompt.png')}`)
      expect(await answerRecoveryKeep(win, 5_000)).toBe(true)
      await expect(view.locator('.terminal-wrapper')).toHaveCount(tabsBefore, { timeout: 30_000 })
      await installOutputRecorder(win)
      await win.waitForTimeout(1_500)
      const marker = 'T1189BKEEP'
      await win.evaluate(([id, m]) => (window as AnyApi).electronAPI.pty.write(id, `echo ${m}\r`), [SHELL_TAB, marker])
      let echoed = false
      try {
        await expect.poll(async () => ((await outputRec(win)).out[SHELL_TAB] ?? '').includes(marker), { timeout: 10_000 }).toBe(true)
        echoed = true
      } catch { /* asserted below */ }
      ev(`after "keep": ${await view.locator('.terminal-wrapper').count()} tabs; the first tab answers echo: ${echoed}; screenshot ${await shot(win, 'b2-after-keep.png')}`)
      ev(`main-window events: ${await takeEvents(app)}`)
      await expect.poll(() => debugLog(userData).slice(logStart).some(l => l.includes('pty:create released')), { timeout: 10_000 }).toBe(true)
      const lines = debugLog(userData).slice(logStart).filter(l => HOLD_LINE.test(l)).map(trimLine)
      ev(`log (hold / recovery lines): ${JSON.stringify(lines)}`)
      expect(echoed, 'the first tab answers an echo after "keep"').toBe(true)
    })

    const stopCase = async (id: string, navigate: () => Promise<void>) => {
      await runCase(id, async () => {
        const logStart = debugLog(userData).length
        await takeEvents(app) // drop earlier events
        await navigate()
        await win.waitForTimeout(3_000)
        const prompted = await answerRecoveryKeep(win, 1_000)
        if (prompted) {
          ev('the navigation was not stopped in time: the page reloaded and showed the Recovery prompt (answered "keep")')
          await installOutputRecorder(win)
        }
        ev(`main-window events: ${await takeEvents(app)}`)
        const lines = debugLog(userData).slice(logStart)
        const hold = lines.filter(l => HOLD_LINE.test(l) && l.includes('pty:create')).map(trimLine)
        ev(`hold lines: ${JSON.stringify(hold)}`)
        const held = lines.some(l => l.includes('pty:create held (reload: probing'))
        const releasedStopped = lines.some(l => l.includes('pty:create released (reload stopped before finish)'))
        const releasedOther = lines.filter(l => l.includes('pty:create released')).map(trimLine)
        ev(`hold started: ${held}; released "reload stopped before finish": ${releasedStopped}; any release: ${JSON.stringify(releasedOther)}`)
        const r = await newTerminalOutput(win)
        ev(`new terminal tab: first shell output ${r.ms === null ? `none within ${SHELL_OUTPUT_MS} ms` : `${r.ms} ms`} after the click (tabs ${r.tabs}); screenshot ${await shot(win, `${id.toLowerCase()}-new-terminal.png`)}`)
        if (held) expect(releasedOther.length, 'a hold that started was released').toBeGreaterThan(0)
        expect(r.ms, 'no hold left: the new tab printed shell output within seconds').not.toBeNull()
      })
    }

    // C1: reload() + stop() in the same main-process turn
    await stopCase('C1', async () => {
      await bw.evaluate((w: AnyApi) => { w.webContents.reload(); w.webContents.stop() })
    })

    // C2: a navigation to an address that never answers, stopped before it can commit
    slow = http.createServer(() => { /* never answers */ })
    slow.on('connection', s => { sockets.add(s); s.on('close', () => sockets.delete(s)) })
    await new Promise<void>(resolve => slow!.listen(0, '127.0.0.1', () => resolve()))
    const port = (slow.address() as net.AddressInfo).port
    let requests = 0
    slow.on('request', () => { requests++ })
    await stopCase('C2', async () => {
      await bw.evaluate((w: AnyApi, url: string) => { w.webContents.loadURL(url).catch(() => undefined) }, `http://127.0.0.1:${port}/t1189-never-answers`)
      await expect.poll(() => requests, { timeout: 10_000 }).toBeGreaterThan(0)
      await new Promise(r => setTimeout(r, 800))
      await bw.evaluate((w: AnyApi) => { w.webContents.stop() })
      const url = await win.evaluate(() => location.protocol)
      log(`  C2: request reached the local server: ${requests}; page protocol after stop: ${url}`)
    })
  } finally {
    for (const s of sockets) s.destroy()
    if (slow) await new Promise(r => slow!.close(() => r(undefined)))
    const left = await closeAndCheck(inst, log)
    if (left.length) log(`killed leftovers of this instance: ${left.length}`)
  }
  expect(cases.filter(c => c.verdict === 'FAIL').map(c => c.id)).toEqual([])
})

test('T1189 D + E: Control Tower workspace switch (no leftover, snapshot, ↻) and the fixed Settings tab bar', async () => {
  test.setTimeout(240_000)
  const log = testLogger('t1189')
  const { cases, ev, runCase } = caseRecorder(log)
  const folderA = path.join(root, 'ws-a')
  const folderB = path.join(root, 'ws-b')
  seedCtFolder(folderA, ORDERS_A, 'Alpha')
  seedCtFolder(folderB, ORDERS_B, 'Bravo')

  let inst: IsolatedInstance | undefined
  try {
    inst = await launchIsolated(`${RUN_TAG}-ct`, log)
    const { win } = inst
    await waitWorkspaceStore(win)
    await saveAndReload(win, {
      workspaces: [
        { id: WS_A, name: 'T1189-A', folderPath: folderA, createdAt: Date.now() },
        { id: WS_B, name: 'T1189-B', folderPath: folderB, createdAt: Date.now() + 1 },
      ],
      activeWorkspaceId: WS_A,
      activeGroup: null,
      terminals: [],
      activeTerminalId: null,
    })
    if (await answerRecoveryKeep(win, 3_000)) log('a Recovery prompt after the seed reload was answered "keep"')

    const panel = win.locator('.right-sidebar-wrapper .ct-panel')
    const ids = async () => (await panel.locator('.ct-order-id').allTextContents()).map(s => s.trim()).sort()
    const badge = (id: string) => panel.locator('.ct-order-card', { has: win.locator('.ct-order-id', { hasText: new RegExp(`^${id}$`) }) }).locator('.ct-status-badge')
    const wsItem = (name: string) => win.locator('.workspace-item', { hasText: name }).first()

    await runCase('D0', async () => {
      const tab = win.locator('.right-sidebar-tab', { hasText: /^\s*(塔台|Tower)\s*$/ })
      if (!(await tab.isVisible().catch(() => false))) {
        await win.locator('.right-sidebar-collapsed-btn[title="塔台"], .right-sidebar-collapsed-btn[title="Tower"]').first().click()
      }
      await tab.click()
      await expect(panel).toBeVisible({ timeout: 15_000 })
      await expect.poll(ids, { timeout: 20_000 }).toEqual(ORDERS_A)
      ev(`workspace T1189-A: orders ${JSON.stringify(await ids())}; screenshot ${await shot(win, 'd0-ct-a.png')}`)
    })

    // Records, after each DOM change, the active workspace (sidebar) and the order ids the panel shows.
    await win.evaluate(() => {
      const w = window as AnyApi
      const rec = { on: false, states: [] as AnyApi[], last: '' }
      w.__t1189Ct = rec
      const read = () => {
        const active = document.querySelector('.workspace-item.active')?.textContent?.trim().slice(0, 40) ?? ''
        const p = document.querySelector('.right-sidebar-wrapper .ct-panel')
        const orders = p ? [...p.querySelectorAll('.ct-order-id')].map(e => (e.textContent ?? '').trim()).sort().join(',') : '(no panel)'
        const loading = !!p?.querySelector('.ct-loading')
        return { active, orders, loading }
      }
      w.__t1189CtRead = read
      new MutationObserver(() => {
        if (!rec.on) return
        const s = read()
        const key = JSON.stringify(s)
        if (key !== rec.last) { rec.last = key; rec.states.push({ t: Math.round(performance.now()), ...s }) }
      }).observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ['class'] })
    })
    const startRec = () => win.evaluate(() => { const r = (window as AnyApi).__t1189Ct; r.states = []; r.last = ''; r.on = true })
    const stopRec = (): Promise<AnyApi[]> => win.evaluate(() => { const r = (window as AnyApi).__t1189Ct; r.on = false; return r.states })
    const fmtStates = (states: AnyApi[]) => states.map(s => `${s.active.includes('T1189-A') ? 'A' : s.active.includes('T1189-B') ? 'B' : '?'}:[${s.orders}]${s.loading ? ' loading' : ''}`).join(' → ')

    await runCase('D1', async () => {
      await startRec()
      await wsItem('T1189-B').click()
      await expect.poll(ids, { timeout: 20_000 }).toEqual(ORDERS_B)
      await win.waitForTimeout(1_000)
      const states = await stopRec()
      ev(`switch A → B, panel states after each DOM change (${states.length}): ${fmtStates(states)}`)
      ev(`screenshot ${await shot(win, 'd1-ct-b.png')}`)
      const leaked = states.filter(s => s.active.includes('T1189-B') && ORDERS_A.some(id => s.orders.split(',').includes(id)))
      expect(leaked.map(s => s.orders), 'no frame with B active shows A\'s orders').toEqual([])
    })

    await runCase('D2', async () => {
      await startRec()
      await wsItem('T1189-A').click()
      await expect.poll(ids, { timeout: 20_000 }).toEqual(ORDERS_A)
      await expect(panel.locator('.ct-loading')).toHaveCount(0, { timeout: 20_000 })
      await win.waitForTimeout(1_000)
      const states = await stopRec()
      ev(`switch B → A, panel states (${states.length}): ${fmtStates(states)}`)
      const firstA = states.find(s => s.active.includes('T1189-A'))
      ev(`first state with A active: ${firstA ? JSON.stringify({ orders: firstA.orders, loading: firstA.loading }) : 'none'}`)
      const badges = await Promise.all(ORDERS_A.map(async id => `${id} ${(await badge(id).getAttribute('class'))?.replace('ct-status-badge', '').trim()}`))
      ev(`after the reload finished: orders ${JSON.stringify(await ids())}, badges ${JSON.stringify(badges)}; screenshot ${await shot(win, 'd2-ct-a-again.png')}`)
      expect(firstA?.orders, 'the snapshot (A\'s last orders) in the first frame with A active').toBe(ORDERS_A.join(','))
      expect(states.filter(s => s.active.includes('T1189-A') && ORDERS_B.some(id => s.orders.split(',').includes(id))).length, 'no frame with A active shows B\'s orders').toBe(0)
    })

    await runCase('D3', async () => {
      const file = path.join(folderA, '_ct-workorders', `${ORDERS_A[0]}-alpha.md`)
      const before = fs.readFileSync(file, 'utf8')
      const changed = before.replace('status: PENDING', 'status: BLOCKED') // same length: same size
      expect(changed.length).toBe(before.length)
      const badgeClass = async () => (await badge(ORDERS_A[0]).getAttribute('class')) ?? ''
      ev(`${ORDERS_A[0]} badge before: ${JSON.stringify(await badgeClass())} / ${JSON.stringify(((await badge(ORDERS_A[0]).textContent()) ?? '').trim())}`)
      fs.writeFileSync(file, changed)
      fs.utimesSync(file, SEED_MTIME_S, SEED_MTIME_S) // same mtime: the stamp does not change
      const st = fs.statSync(file)
      ev(`status changed outside BAT: PENDING → BLOCKED; size ${st.size} (= ${Buffer.byteLength(before)}), mtime restored ${st.mtimeMs === SEED_MTIME_S * 1000}`)
      await win.waitForTimeout(3_000)
      const beforeRefresh = await badgeClass()
      ev(`3 s later, before ↻: ${JSON.stringify(beforeRefresh)} (${beforeRefresh.includes('blocked') ? 'already updated (watch)' : 'not yet: same stamp, the cache keeps the last result'})`)
      await panel.locator('.ct-refresh-btn').click()
      await expect.poll(badgeClass, { timeout: 15_000 }).toContain('blocked')
      ev(`after ↻: ${JSON.stringify(await badgeClass())} / ${JSON.stringify(((await badge(ORDERS_A[0]).textContent()) ?? '').trim())}; screenshot ${await shot(win, 'd3-ct-after-refresh.png')}`)
    })

    await runCase('E', async () => {
      await win.locator('.sidebar-footer-buttons .settings-btn').nth(1).click()
      const settings = win.locator('.settings-panel')
      await expect(settings).toBeVisible({ timeout: 15_000 })
      const tabs = settings.locator('.settings-tabs')
      const content = settings.locator('.settings-content')
      const metrics = () => content.evaluate((el) => ({ top: el.scrollTop, height: el.scrollHeight, client: el.clientHeight }))
      const inView = async () => {
        const t = await tabs.boundingBox()
        const p = await settings.boundingBox()
        const vp = win.viewportSize() ?? await win.evaluate(() => ({ width: innerWidth, height: innerHeight }))
        return { tabs: t, panel: p, ok: !!t && !!p && t.y >= p.y && t.y + t.height <= p.y + p.height && t.y >= 0 && t.y + t.height <= vp.height }
      }
      const first = await metrics()
      const box0 = await inView()
      ev(`settings opened: content ${JSON.stringify(first)}; tab bar ${JSON.stringify(box0.tabs)} in view ${box0.ok}`)
      expect(first.height, 'the General tab content is taller than its box (scrollable)').toBeGreaterThan(first.client)
      await content.evaluate((el) => { el.scrollTop = el.scrollHeight })
      await win.waitForTimeout(300)
      const bottom = await metrics()
      const box1 = await inView()
      ev(`scrolled to the bottom: content ${JSON.stringify(bottom)}; tab bar ${JSON.stringify(box1.tabs)} in view ${box1.ok}; screenshot ${await shot(win, 'e1-settings-scrolled.png')}`)
      expect(bottom.top, 'the content scrolled').toBeGreaterThan(0)
      expect(box1.ok, 'the tab bar stays in view').toBe(true)
      expect(box1.tabs?.y, 'the tab bar did not move').toBeCloseTo(box0.tabs?.y ?? -1, 0)
      const tabButtons = tabs.locator('[role="tab"]')
      await tabButtons.nth(3).click() // advanced
      await expect(tabButtons.nth(3)).toHaveAttribute('aria-selected', 'true')
      await win.waitForTimeout(300)
      const adv = await metrics()
      ev(`after switching to the 4th tab: content ${JSON.stringify(adv)}; screenshot ${await shot(win, 'e2-settings-advanced.png')}`)
      expect(adv.top, 'scrollTop 0 after a tab switch').toBe(0)
      if (adv.height > adv.client) {
        await content.evaluate((el) => { el.scrollTop = el.scrollHeight })
        await win.waitForTimeout(200)
        await tabButtons.nth(1).click() // appearance
        await win.waitForTimeout(300)
        const app2 = await metrics()
        ev(`4th tab scrolled, then the 2nd tab: content ${JSON.stringify(app2)}`)
        expect(app2.top, 'scrollTop 0 after the second tab switch').toBe(0)
      }
      await settings.locator('.settings-header .close-btn').click()
      await expect(settings).toHaveCount(0)
    })
  } finally {
    const left = await closeAndCheck(inst, log)
    if (left.length) log(`killed leftovers of this instance: ${left.length}`)
  }
  expect(cases.filter(c => c.verdict === 'FAIL').map(c => c.id)).toEqual([])
})

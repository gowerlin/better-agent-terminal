// T1115 (U-198: A, D871): automated acceptance of v0.8.3-pre.2 —
//   T1107  clicking the draft reminder asks main (`window:bring-self-to-front`) to restore / focus the window,
//   T1112  Settings → Notifications「點草稿提醒通知時，把 BAT 視窗還原並拉到前面」(`notifyHoldReminderBringToFront`),
//   T1109  the file preview's card for a file it cannot show (「以系統程式開啟」/「開啟所在資料夾」) and main's
//          open confirmation for macro-enabled Office files.
//
// Runs against an isolated instance (fixtures/electron-isolation.ts): the installed build with
// `BAT_E2E_EXECUTABLE=<…>/BetterAgentTerminal.exe`, the source build otherwise (`npx vite build` first).
//
// Test 1 (T1107 / T1112), the same set-up as e2e/t1104-acceptance-pre1-a.spec.ts BUG-270 (no token: BAT's embedded
// claude CLI talks to fixtures/fake-anthropic-api.ts behind a blocking proxy, temp home):
//   R1  a contract-2 Tower has a draft, a Worker notify is held (`draft`) → the reminder after ~90 s.
//   R2  the reminder's Web Notification (window.Notification swapped for a recorder, test side only) is clicked
//       (its `onclick` called) once per window state: foreground, background (a second window in front),
//       minimized. Recorded: isMinimized / isVisible / isFocused, the `front=` of the click log line, the Tower
//       tab, 「📨 待送」. Asserted: minimized → restored; `front=` present and not `disabled`; the list opened.
//   S1  Settings → General → Notifications has the checkbox, checked by default (UI).
//   S2  unchecked in the UI → the minimized click again: `front=disabled`, the window state as it is, the list opened.
//   S3  checked again in the UI → the minimized click: back to R2 (`front=` not disabled, restored).
//
// Test 2 (T1109): a workspace folder with a.xlsx b.xlsm c.pdf d.png e.txt (+ f.zip, g.docx); main's
// `shell.openPath` / `shell.openExternal` / `shell.showItemInFolder` and `dialog.showMessageBox` are replaced by
// recorders in the isolated instance's main process (no external program is ever started):
//   F1  the 「檔案」 tab previews each file: the card and its buttons (or the normal preview) recorded; the card's
//       buttons → the recorder gets the exact absolute paths.
//   F2  b.xlsm: the card (no 「以系統程式開啟」 by design, T1109 whitelist) / `shell:open-path` (the IPC the card,
//       PathLinker ↗ and the file tree use) / a terminal `file:///` link (`shell:open-external`) → main's confirm;
//       cancel → no open; open → one open. a.xlsx through the same two paths → no confirm. One real dialog is shown
//       (closed by an AbortSignal) and captured from the screen.
//   F3  a remote window's card: needs a remote profile → SKIP.
//
// Screenshots go to %TEMP%/bat-t1115-shots/<version>-<YYYYMMDD-HHMMSS>/ (kept for the Tower). Each case PASS / FAIL / SKIP; later cases still
// run; the test fails at the end on a FAIL. Windows only.
import { test, expect, type ElectronApplication, type Page } from '@playwright/test'
import { execFile } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { E2E_EXECUTABLE, REPO_ROOT, closeIsolated, launchIsolated, testLogger, type IsolatedInstance } from './fixtures/electron-isolation'
import { acceptanceShotsDir } from './fixtures/acceptance-shots'
import { startBlockingProxy, startFakeAnthropicApi, type Scenario, type ScenarioContext } from './fixtures/fake-anthropic-api'
import { FOCUS_SINK_TITLE, closeFocusSink, disableFocusEmulation, focusWindow, openFocusSink } from './helpers/real-focus'

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type AnyApi = any

const FAKE_KEY = 'sk-t1115-fake-key-not-checked-0000000000'
const CLAUDE_ITEM = /^\s*▶\s*Claude CLI\s*(suggested|建議|建议)?\s*$/
const INHERITED = /^(ANTHROPIC_|CLAUDE|OPENAI_|CODEX_)/i
const HELPERS_DIR = E2E_EXECUTABLE ? path.join(path.dirname(E2E_EXECUTABLE), 'resources', 'scripts') : path.join(REPO_ROOT, 'scripts')
/** Screenshots and evidence of this run: `<tmp>/bat-t1115-shots/<version>-<YYYYMMDD-HHMMSS>/` (T1128). */
const shotsDir = () => acceptanceShotsDir('t1115')
const slash = (p: string) => p.split(path.sep).join('/')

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
  const skip = (id: string, reason: string) => { cases.push({ id, verdict: 'SKIP', ms: 0, evidence: [reason] }); log(`${id}: SKIP — ${reason}`) }
  return { cases, ev, runCase, skip }
}

function writeResults(name: string, data: unknown): void {
  const text = JSON.stringify(data, null, 2)
  fs.writeFileSync(test.info().outputPath(name), text)
  try { fs.mkdirSync(shotsDir(), { recursive: true }); fs.writeFileSync(path.join(shotsDir(), name), text) } catch { /* evidence only */ }
}

async function shot(win: Page, name: string, log: (m: string) => void): Promise<string | null> {
  const file = path.join(shotsDir(), name)
  try {
    await win.screenshot({ path: file, timeout: 8_000 })
    return file
  } catch (e) {
    log(`screenshot ${name} failed: ${e instanceof Error ? e.message.split('\n')[0] : String(e)}`)
    return null
  }
}

function translator(language: string): (key: string, options?: Record<string, unknown>) => string {
  const file = path.join(REPO_ROOT, 'src', 'locales', `${['en', 'zh-TW', 'zh-CN'].includes(language) ? language : 'zh-TW'}.json`)
  const dict = JSON.parse(fs.readFileSync(file, 'utf8')) as Record<string, unknown>
  return (key, options = {}) => {
    let v: unknown = dict
    for (const part of key.split('.')) v = v && typeof v === 'object' ? (v as Record<string, unknown>)[part] : undefined
    const s = typeof v === 'string' ? v : key
    return s.replace(/\{\{(\w+)\}\}/g, (_, n) => String(options[n] ?? ''))
  }
}

const XTERM_OF = `(id) => {
  for (const el of document.querySelectorAll('.xterm')) {
    let node = el
    let key
    while (node && !(key = Object.keys(node).find(k => k.startsWith('__reactFiber$')))) node = node.parentElement
    if (!node) continue
    let fiber = node[key]
    while (fiber && !(typeof fiber.type === 'function' && fiber.memoizedProps && fiber.memoizedProps.terminalId !== undefined)) fiber = fiber.return
    if (!fiber || fiber.memoizedProps.terminalId !== id) continue
    for (let h = fiber.memoizedState; h; h = h.next) {
      const v = h.memoizedState
      if (v && v.current && v.current.buffer && v.current.buffer.active && typeof v.current.cols === 'number') return { term: v.current, el }
    }
  }
  return null
}`

async function withoutInheritedAgentEnv<T>(fn: () => Promise<T>): Promise<T> {
  const saved: Record<string, string> = {}
  for (const [k, v] of Object.entries(process.env)) if (INHERITED.test(k) && v !== undefined) { saved[k] = v; delete process.env[k] }
  try { return await fn() } finally { Object.assign(process.env, saved) }
}

interface HelperRun { code: number | null; stdout: string; stderr: string; terminalId?: string }
function runHelper(script: string, env: NodeJS.ProcessEnv, args: string[], cwd: string, timeout = 30_000): Promise<HelperRun> {
  return new Promise((resolve) => {
    execFile(process.execPath, [path.join(HELPERS_DIR, script), ...args], { env, cwd, timeout, windowsHide: true }, (err, stdout, stderr) => {
      const errCode = (err as { code?: unknown } | null)?.code
      const code = !err ? 0 : typeof errCode === 'number' ? errCode : -1
      resolve({ code, stdout: String(stdout), stderr: String(stderr), terminalId: /Terminal created: (\S+)/.exec(String(stdout))?.[1] })
    })
  })
}

function makeHome(tmp: string, trusted: string[], allowBash: boolean): string {
  const home = path.join(tmp, 'home')
  for (const dir of [['AppData', 'Roaming'], ['AppData', 'Local'], ['Documents']]) fs.mkdirSync(path.join(home, ...dir), { recursive: true })
  const entry = { hasTrustDialogAccepted: true, hasCompletedProjectOnboarding: true, allowedTools: [] }
  const projects: Record<string, unknown> = {}
  for (const f of trusted) { projects[f] = entry; projects[slash(f)] = entry }
  fs.writeFileSync(path.join(home, '.claude.json'), JSON.stringify({
    hasCompletedOnboarding: true, theme: 'dark', numStartups: 5, hasSeenAutoDefaultNudge: true,
    customApiKeyResponses: { approved: [FAKE_KEY.slice(-20)], rejected: [] },
    projects,
  }))
  fs.mkdirSync(path.join(home, '.claude'), { recursive: true })
  fs.writeFileSync(path.join(home, '.claude', 'settings.json'), JSON.stringify({ permissions: { defaultMode: 'default', ...(allowBash ? { allow: ['Bash'] } : {}) } }))
  return home
}

async function serverToken(app: ElectronApplication, userData: string): Promise<string> {
  await expect.poll(() => fs.existsSync(path.join(userData, 'server-token.json')), { timeout: 30_000 }).toBe(true)
  const record = JSON.parse(fs.readFileSync(path.join(userData, 'server-token.json'), 'utf8'))
  return record.encrypted
    ? await app.evaluate(async ({ safeStorage }, data) => (await safeStorage.decryptStringAsync(Buffer.from(data, 'base64'))).result, record.data as string)
    : record.data
}

function helperEnvFor(token: string, remotePort: number, userData: string, tmp: string): NodeJS.ProcessEnv {
  const env: NodeJS.ProcessEnv = {}
  for (const [k, v] of Object.entries(process.env)) if (!k.startsWith('BAT_') && !k.startsWith('CT_')) env[k] = v
  return Object.assign(env, {
    BAT_REMOTE_PORT: String(remotePort), BAT_REMOTE_TOKEN: token,
    BAT_SERVER_CERT_PATH: path.join(userData, 'server-cert.json'), BAT_HELPER_LOG_DIR: path.join(tmp, 'helper-logs'), BAT_USER_DATA: tmp,
  })
}

const rowOf = (win: Page, name: string) => win.locator('.workspace-item', { hasText: name })

function versionUnderTest(): string {
  const file = E2E_EXECUTABLE ? path.join(path.dirname(E2E_EXECUTABLE), 'resources', 'package.json') : path.join(REPO_ROOT, 'package.json')
  try { return JSON.parse(fs.readFileSync(file, 'utf8')).version } catch { return 'unknown' }
}

const STEP_FUNCS = `
const fill = v => typeof v === 'string' ? v.replace(/\\{env:([A-Z0-9_]+)\\}/g, (_, n) => env[n] || '') : Array.isArray(v) ? v.map(fill) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, fill(x)])) : v
function helper(step) {
  return new Promise(resolve => {
    const child = spawn(process.execPath, [path.join(env.BAT_HELPER_DIR, step.script), ...step.args.map(fill)], { env, windowsHide: true })
    let stdout = '', stderr = ''
    child.stdout.on('data', d => { stdout += d })
    child.stderr.on('data', d => { stderr += d })
    child.on('close', code => resolve({ kind: 'helper', code, stdout, stderr }))
    child.stdin.end(step.stdin || '')
  })
}
const runSteps = async steps => { const results = []; for (const step of steps) results.push({ at: Date.now(), ...(await helper(step)) }); return results }
`
const TOWER_RUNNER = `
import fs from 'node:fs'
import path from 'node:path'
import { spawn } from 'node:child_process'
const env = process.env
${STEP_FUNCS}
const [jobs, name] = process.argv.slice(2)
const job = JSON.parse(fs.readFileSync(path.join(jobs, name + '.json'), 'utf8'))
const results = await runSteps(job.steps)
fs.writeFileSync(path.join(jobs, name + '.res.json.tmp'), JSON.stringify(results))
fs.renameSync(path.join(jobs, name + '.res.json.tmp'), path.join(jobs, name + '.res.json'))
process.stdout.write('t1115 job ' + name + ': exit codes ' + results.map(r => r.code).join(',') + '\\n')
`
const WORKER_RUNNER = (jobsDir: string) => `
import fs from 'node:fs'
import path from 'node:path'
import { spawn } from 'node:child_process'
const env = process.env
${STEP_FUNCS}
const jobs = ${JSON.stringify(jobsDir)}
const id = env.BAT_TERMINAL_ID
let n = 0, busy = false
fs.writeFileSync(path.join(jobs, id + '.ready'), String(Date.now()))
process.stdout.write('t1115 worker ready\\n')
setInterval(async () => {
  const file = path.join(jobs, id + '-' + n + '.json')
  if (busy || !fs.existsSync(file)) return
  busy = true
  const results = await runSteps(JSON.parse(fs.readFileSync(file, 'utf8')).steps)
  fs.writeFileSync(file + '.tmp', JSON.stringify(results))
  fs.renameSync(file + '.tmp', path.join(jobs, id + '-' + n + '.res.json'))
  n++
  busy = false
}, 100)
`

/** Test-side recorder in the renderer: `window.Notification` → a recorder; the host's reminder events. */
const INSTALL_RECORDER = () => {
  const w = window as AnyApi
  const rec = { notifications: [] as AnyApi[], reminders: [] as AnyApi[], clicks: 0 }
  class RecordedNotification {
    static permission = 'granted'
    static requestPermission() { return Promise.resolve('granted') }
    title: string
    body: string
    onclick: (() => void) | null = null
    createdAt = Date.now()
    constructor(title: string, options?: { body?: string }) {
      this.title = title
      this.body = options?.body ?? ''
      rec.notifications.push(this)
    }
    close() { /* recorder */ }
    addEventListener() { /* recorder */ }
    removeEventListener() { /* recorder */ }
  }
  w.Notification = RecordedNotification
  w.electronAPI.pty.onNotifyHoldReminder?.((info: AnyApi) => rec.reminders.push({ ...info, receivedAt: Date.now() }))
  w.__t1115 = rec
  w.__t1115Click = () => {
    const n = rec.notifications.filter((x: AnyApi) => typeof x.onclick === 'function').at(-1)
    if (!n) return false
    rec.clicks++
    n.onclick()
    return true
  }
}

test.skip(process.platform !== 'win32', 'embedded claude.exe, Git Bash for claude\'s Bash tool, Windows shell paths: Windows only')

// ───────────────────────────────────────────── T1107 / T1112 ─────────────────────────────────────────────

test('T1115 T1107 / T1112: reminder click brings the window to the front (three states); the Settings switch', async () => {
  test.setTimeout(1_200_000)
  fs.mkdirSync(shotsDir(), { recursive: true })
  const log = testLogger('t1115-front')
  const { cases, ev, runCase, skip } = caseRecorder(log)
  const WS = 'e2e-t1115-tower'
  const WS2 = 'e2e-t1115-other'
  const WORKER_AGENT = 'e2e-t1115-worker'

  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'bat-t1115a-'))
  // under %ProgramData% (as t0787 / t1104): claude loads every ancestor's CLAUDE.md
  const root = fs.mkdtempSync(path.join(process.env.ProgramData || 'C:\\ProgramData', 'bat-e2e-t1115a-'))
  const folder = path.join(root, 'w')
  const folder2 = path.join(root, 'o')
  const jobsDir = path.join(root, 'jobs')
  for (const dir of [folder, folder2, jobsDir]) fs.mkdirSync(dir, { recursive: true })
  const towerRunner = slash(path.join(root, 'tower-run.mjs'))
  const workerScript = slash(path.join(root, 'worker.mjs'))
  fs.writeFileSync(towerRunner, TOWER_RUNNER)
  fs.writeFileSync(workerScript, WORKER_RUNNER(slash(jobsDir)))
  const home = makeHome(tmp, [folder], true)

  const bashJob = (job: string) => ({ tool: { name: 'Bash', input: { command: `node "${towerRunner}" "${slash(jobsDir)}" ${job}`, description: `T1115 helper job ${job}` } } })
  const SCENARIOS = new Proxy({} as Record<string, Scenario>, {
    get: (_t, name) => {
      if (typeof name !== 'string') return undefined
      const run = /^t1115-run-([a-z0-9-]+)$/.exec(name)
      if (run) return (ctx: ScenarioContext) => (ctx.step === 0 ? bashJob(run[1]) : ctx.step === 1 ? { text: ['done ', run[1]] } : null)
      return undefined
    },
  })
  const fake = await startFakeAnthropicApi(SCENARIOS)
  const proxy = await startBlockingProxy()
  const env: Record<string, string> = {
    ANTHROPIC_BASE_URL: fake.baseUrl, ANTHROPIC_API_KEY: FAKE_KEY,
    CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC: '1', CLAUDE_CODE_DISABLE_OFFICIAL_MARKETPLACE_AUTOINSTALL: '1',
    USERPROFILE: home, HOME: home, HTTPS_PROXY: proxy.url, HTTP_PROXY: proxy.url, NO_PROXY: '127.0.0.1,localhost',
  }
  log(`under test: ${E2E_EXECUTABLE ? `installed ${E2E_EXECUTABLE}` : 'source build'} version ${versionUnderTest()}; helpers ${HELPERS_DIR}`)
  const clicks: Array<Record<string, unknown>> = []
  const settingsEvidence: Record<string, unknown> = {}
  let inst: IsolatedInstance | undefined
  try {
    inst = await withoutInheritedAgentEnv(() => launchIsolated('t1115a', log, { env }))
    const { app, win, userData, remotePort } = inst
    const debugLog = () => {
      const dir = path.join(userData, 'Logs')
      return fs.readdirSync(dir).filter(f => f.startsWith('debug-')).map(f => fs.readFileSync(path.join(dir, f), 'utf8')).join('\n')
    }
    const write = (id: string, data: string) => win.evaluate(({ tid, d }) => (window as AnyApi).electronAPI.pty.write(tid, d), { tid: id, d: data })
    const savedTabs = async (): Promise<Array<{ id: string; title?: string; workspaceId?: string }>> => {
      const raw = await win.evaluate(async () => (window as AnyApi).electronAPI.workspace.load())
      return raw ? (JSON.parse(raw) as { terminals: Array<{ id: string; title?: string }> }).terminals : []
    }

    await expect.poll(async () => (await win.evaluate(async () => (window as AnyApi).electronAPI.workspace.load())) !== null, { timeout: 30_000 }).toBe(true)
    expect(await win.evaluate((def) => (window as AnyApi).electronAPI.agent.registerCustomCli(def), {
      id: WORKER_AGENT, name: 'T1115 worker', icon: 'W', color: '#888888', command: 'node', args: [workerScript],
    })).toBeTruthy()
    const SHELL = 'e2e-t1115-shell'
    const seed = {
      workspaces: [
        { id: WS, name: WS, folderPath: folder, createdAt: Date.now(), defaultAgent: WORKER_AGENT },
        { id: WS2, name: WS2, folderPath: folder2, createdAt: Date.now() },
      ],
      activeWorkspaceId: WS, activeGroup: null,
      terminals: [
        { id: SHELL, workspaceId: WS, type: 'terminal', title: 'T1115 shell', cwd: folder },
        { id: 'e2e-t1115-shell2', workspaceId: WS2, type: 'terminal', title: 'T1115 other', cwd: folder2 },
      ],
      activeTerminalId: SHELL,
    }
    expect(await win.evaluate(async (data) => (window as AnyApi).electronAPI.workspace.save(data), JSON.stringify(seed))).toBe(true)
    await win.reload()
    await win.waitForLoadState('domcontentloaded')
    await expect.poll(async () => win.evaluate((tid) => (window as AnyApi).electronAPI.pty.getCwd(tid), SHELL), { timeout: 30_000 }).not.toBeNull()
    await disableFocusEmulation(app, win)
    const loadSettings = async () => JSON.parse((await win.evaluate(async () => (window as AnyApi).electronAPI.settings.load())) || '{}') as { language?: string; notifyHoldReminderBringToFront?: boolean }
    const language = (await loadSettings()).language ?? 'zh-TW'
    const t = translator(language)
    log(`UI language ${language}`)

    // ── the Tower: a Claude CLI tab, declared contract 2 with its own capability ──
    const known = new Set((await savedTabs()).map(x => x.id))
    await win.locator('.workspace-container.active .thumbnail-add-btn').click()
    const item = win.locator('.thumbnail-add-menu-item', { hasText: CLAUDE_ITEM }).first()
    await expect(item).toBeVisible()
    await item.click()
    let tower: { id: string; title?: string } | undefined
    await expect.poll(async () => (tower = (await savedTabs()).find(x => !known.has(x.id))) !== undefined, { timeout: 15_000 }).toBe(true)
    const T = tower!.id
    const T8 = T.slice(0, 8)
    const towerLines = (mark: number, re: RegExp) => debugLog().slice(mark).split('\n').filter(l => l.includes(T8) && re.test(l))
      .map(l => l.replace(/^.*?(\[(notify-hold|blocked|turn|agent-start)\])/, '$1').slice(0, 260))
    await expect.poll(() => towerLines(0, /\[agent-start\] .*→ started \(hook session-start\)/).length, { timeout: 120_000 }).toBeGreaterThan(0)
    await win.waitForTimeout(3_000)
    const towerJob = async (job: string, steps: unknown[]): Promise<Array<Record<string, AnyApi>>> => {
      fs.writeFileSync(path.join(jobsDir, `${job}.json`), JSON.stringify({ steps }))
      const res = path.join(jobsDir, `${job}.res.json`)
      await write(T, `[[T0727:t1115-run-${job}]] go`)
      await win.waitForTimeout(600)
      await write(T, '\r')
      await expect.poll(() => fs.existsSync(res), { timeout: 120_000, message: `tower job ${job}` }).toBe(true)
      await fake.waitFor(`t1115-run-${job}`, 1, 60_000)
      await win.waitForTimeout(3_000)
      return JSON.parse(fs.readFileSync(res, 'utf8'))
    }
    const declared = await towerJob('declare', [{ kind: 'helper', script: 'bat-terminal.mjs', args: ['--set-role', 'tower', '--bat-contract', '2'] }])
    log(`--set-role tower --bat-contract 2: exit=${declared[0].code} ${String(declared[0].stdout).trim().split(/\r?\n/).filter((l: string) => /bat-contract|hooks:/.test(l)).join(' / ')}`)
    expect(declared[0].code, declared[0].stderr).toBe(0)
    expect(declared[0].stdout).toContain('bat-contract: 2')

    // ── the Worker: dispatched for real, bound to the Tower ──
    const helperEnv = helperEnvFor(await serverToken(app, userData), remotePort, userData, tmp)
    const dispatched = await runHelper('bat-terminal.mjs', helperEnv, ['--notify-id', T, '--workspace', WS, '--skill', 'ct-exec', '--workorder', 'T1115'], folder)
    log(`dispatch: exit=${dispatched.code} ${dispatched.stdout.trim().split('\n')[0]}`)
    expect(dispatched.code, dispatched.stderr).toBe(0)
    const W = dispatched.terminalId!
    await expect.poll(() => fs.existsSync(path.join(jobsDir, `${W}.ready`)), { timeout: 30_000 }).toBe(true)
    let workerN = 0
    const notify = async (message: string): Promise<Record<string, AnyApi>> => {
      const n = workerN++
      fs.writeFileSync(path.join(jobsDir, `${W}-${n}.json`), JSON.stringify({ steps: [{ kind: 'helper', script: 'bat-notify.mjs', args: ['--source', 'T1115', '--target', '{env:BAT_TOWER_TERMINAL_ID}', '--submit', message] }] }))
      const res = path.join(jobsDir, `${W}-${n}.res.json`)
      await expect.poll(() => fs.existsSync(res), { timeout: 90_000 }).toBe(true)
      return JSON.parse(fs.readFileSync(res, 'utf8'))[0]
    }
    const modelGot = (text: string) => fake.requests.filter(r => r.userText.includes(text)).length
    const towerThumb = () => win.locator('.workspace-container.active .thumbnail').filter({ has: win.locator('.thumbnail-title', { hasText: 'Tower' }) }).first()

    await towerThumb().click()
    await expect(win.locator('.workspace-container.active .thumbnail.active .thumbnail-title')).toContainText('Tower')
    await win.evaluate(INSTALL_RECORDER)
    await win.waitForTimeout(1_000)

    // ── R1: draft + held Worker notify → the reminder after ~90 s ──
    let reminder: Record<string, AnyApi> | undefined
    await runCase('R1', async () => {
      const mark = debugLog().length
      await write(T, 'zq')
      await expect.poll(() => towerLines(mark, /\[notify-hold\] draft set .*cause=printable/).length, { timeout: 15_000 }).toBeGreaterThan(0)
      ev(towerLines(mark, /draft set/)[0])
      const n = await notify('T1115 完成')
      const heldAt = Date.now()
      ev(`bat-notify --submit: exit=${n.code} ${String(n.stdout).trim().split(/\r?\n/)[0]}`)
      expect(n.code, n.stderr).toBe(0)
      await expect.poll(() => towerLines(mark, /\[notify-hold\] held .*reason=draft/).length, { timeout: 15_000 }).toBeGreaterThan(0)
      ev(towerLines(mark, /\[notify-hold\] held/)[0])
      await expect.poll(async () => win.evaluate(() => (window as AnyApi).__t1115.reminders.length), { timeout: 150_000, intervals: [2_000] }).toBeGreaterThan(0)
      const rec = await win.evaluate(() => ({ reminders: (window as AnyApi).__t1115.reminders, notifications: (window as AnyApi).__t1115.notifications.map((x: AnyApi) => ({ title: x.title, body: x.body, hasOnclick: typeof x.onclick === 'function' })) }))
      reminder = rec.reminders[0]
      ev(`reminder event after ${Math.round((Date.now() - heldAt) / 1000)} s: ${JSON.stringify(reminder)}`)
      ev(`notifications: ${JSON.stringify(rec.notifications)}`)
      expect(reminder!.terminalId).toBe(T)
      expect(reminder!.reason).toBe('draft')
      expect(rec.notifications.filter((x: AnyApi) => x.hasOnclick).length, 'one reminder notification').toBe(1)
      expect(modelGot('T1115 完成')).toBe(0)
    })

    const mainState = () => app.evaluate(({ BrowserWindow }, sink) => {
      const main = BrowserWindow.getAllWindows().find(w => !w.isDestroyed() && w.getTitle() !== sink && !w.webContents.getURL().includes('detached='))
      const focused = BrowserWindow.getFocusedWindow()
      return {
        isFocused: main?.isFocused() ?? null, isMinimized: main?.isMinimized() ?? null, isVisible: main?.isVisible() ?? null,
        focusedWindow: !focused ? 'none' : focused.getTitle() === sink ? 'focus-sink' : focused === main ? 'main' : 'other',
      }
    }, FOCUS_SINK_TITLE)
    const rendererState = () => win.evaluate((ws) => ({
      hasFocus: document.hasFocus(),
      towerWorkspaceActive: !!Array.from(document.querySelectorAll('.workspace-item.active')).find(e => e.textContent?.includes(ws)),
      activeTab: document.querySelector('.workspace-container.active .thumbnail.active .thumbnail-title')?.textContent ?? null,
      heldListOpen: !!document.querySelector('.notify-hold-menu'),
      heldListItems: document.querySelectorAll('.notify-hold-menu .notify-hold-item').length,
    }), WS)
    const withMain = (fn: string) => app.evaluate(({ BrowserWindow }, { sink, fn }) => {
      const main = BrowserWindow.getAllWindows().find(w => !w.isDestroyed() && w.getTitle() !== sink && !w.webContents.getURL().includes('detached='))
      if (!main) return
      if (fn === 'minimize') main.minimize()
      if (fn === 'restore') { if (main.isMinimized()) main.restore(); main.show() }
    }, { sink: FOCUS_SINK_TITLE, fn })

    /** One reminder click in a window state; returns the row (also pushed to `clicks`). */
    const clickIn = async (label: string, state: 'foreground' | 'background' | 'minimized') => {
      // the user is elsewhere: the other workspace shown, the list closed
      await withMain('restore')
      await focusWindow(app, win, 'main')
      await win.evaluate(() => document.body.click())
      await rowOf(win, WS2).locator('.workspace-folder').click()
      await expect(rowOf(win, WS2)).toHaveClass(/\bactive\b/)
      await expect(win.locator('.notify-hold-menu')).toHaveCount(0)
      if (state === 'background') {
        ev(`second window in front: main lost the focus=${await openFocusSink(app, win)}`)
      } else {
        await closeFocusSink(app)
        if (state === 'foreground') await focusWindow(app, win, 'main')
        if (state === 'minimized') {
          await withMain('minimize')
          await expect.poll(async () => (await mainState()).isMinimized, { timeout: 10_000 }).toBe(true)
        }
      }
      await win.waitForTimeout(800)
      const before = await mainState()
      const mark = debugLog().length
      expect(await win.evaluate(() => (window as AnyApi).__t1115Click())).toBe(true)
      await expect.poll(() => towerLines(mark, /\[notify-hold\] reminder clicked/).length, { timeout: 10_000 }).toBeGreaterThan(0)
      await win.waitForTimeout(1_500)
      const after = { ...(await mainState()), ...(await rendererState()) }
      const line = towerLines(mark, /\[notify-hold\] reminder clicked/)[0]
      const front = /front=(\S+)/.exec(line)?.[1] ?? null
      const file = await shot(win, `${label}-${state}.png`, log)
      const row = { label, state, before, after, front, logLine: line, screenshot: file }
      clicks.push(row)
      ev(`before ${JSON.stringify(before)}`)
      ev(`after  ${JSON.stringify(after)}`)
      ev(`log: ${line}`)
      return row
    }

    // ── R2: three window states, one click each (default setting) ──
    if (!reminder) {
      skip('R2', 'R1 did not record a reminder notification (nothing to click)')
    } else {
      for (const state of ['foreground', 'background', 'minimized'] as const) {
        await runCase(`R2-${state}`, async () => {
          const row = await clickIn('r2', state)
          expect(row.front, 'front= present').not.toBeNull()
          expect(row.front, 'front= not disabled').not.toBe('disabled')
          expect(row.after.towerWorkspaceActive, 'the Tower workspace is shown').toBe(true)
          expect(row.after.activeTab ?? '', 'the Tower tab is selected').toContain('Tower')
          expect(row.after.heldListOpen, '「📨 待送」 opened').toBe(true)
          expect(row.after.heldListItems).toBe(1)
          if (state === 'minimized') expect(row.after.isMinimized, 'minimized → restored').toBe(false)
          if (!row.after.isFocused) ev(`not focused after the click (state ${state}): recorded only (OS foreground rules), not a FAIL`)
        })
      }
    }
    await withMain('restore')
    await closeFocusSink(app)
    await focusWindow(app, win, 'main')
    await win.evaluate(() => document.body.click())

    // ── S1 / S2 / S3: the Settings switch, through the UI ──
    const label = t('settings.notifyHoldReminderBringToFront')
    const openSettingsBox = async () => {
      await withMain('restore')
      await focusWindow(app, win, 'main')
      await win.evaluate(() => document.body.click())
      await win.locator('.sidebar-footer .settings-btn', { hasText: t('sidebar.settings') }).click()
      await expect(win.locator('.settings-panel')).toBeVisible()
      await win.locator('.settings-tabs [role="tab"]', { hasText: t('settings.tab.general') }).click()
      const box = win.locator('.settings-panel label', { hasText: label }).locator('input[type="checkbox"]')
      await box.scrollIntoViewIfNeeded()
      await expect(box).toBeVisible()
      return box
    }
    const closeSettings = async () => {
      await win.locator('.settings-panel .close-btn').click()
      await expect(win.locator('.settings-panel')).toHaveCount(0)
    }
    await runCase('S1', async () => {
      const box = await openSettingsBox()
      const checked = await box.isChecked()
      const saved = (await loadSettings()).notifyHoldReminderBringToFront
      settingsEvidence.S1 = { label, checked, savedValue: saved ?? '(absent)', screenshot: await shot(win, 's1-settings-default.png', log) }
      ev(`checkbox「${label}」 checked=${checked}; settings.json value=${saved === undefined ? '(absent)' : saved}`)
      await closeSettings()
      expect(checked, 'checked by default').toBe(true)
    })
    if (!reminder) {
      skip('S2', 'no reminder to click (R1)')
      skip('S3', 'no reminder to click (R1)')
    } else {
      await runCase('S2', async () => {
        const box = await openSettingsBox()
        await box.uncheck()
        await expect(box).not.toBeChecked()
        await expect.poll(async () => (await loadSettings()).notifyHoldReminderBringToFront, { timeout: 10_000 }).toBe(false)
        const file = await shot(win, 's2-settings-unchecked.png', log)
        await closeSettings()
        ev('unchecked in the UI; settings.json notifyHoldReminderBringToFront=false')
        const row = await clickIn('s2', 'minimized')
        settingsEvidence.S2 = { settingsScreenshot: file, row }
        expect(row.front, 'front=disabled').toBe('disabled')
        expect(row.after.heldListOpen, '「📨 待送」 opened').toBe(true)
        expect(row.after.activeTab ?? '', 'the Tower tab is selected').toContain('Tower')
        ev(`window after the click: isMinimized=${row.after.isMinimized} isVisible=${row.after.isVisible} isFocused=${row.after.isFocused} (recorded as is)`)
      })
      await runCase('S3', async () => {
        const box = await openSettingsBox()
        await box.check()
        await expect(box).toBeChecked()
        await expect.poll(async () => (await loadSettings()).notifyHoldReminderBringToFront, { timeout: 10_000 }).toBe(true)
        const file = await shot(win, 's3-settings-checked.png', log)
        await closeSettings()
        ev('checked again in the UI; settings.json notifyHoldReminderBringToFront=true')
        const row = await clickIn('s3', 'minimized')
        settingsEvidence.S3 = { settingsScreenshot: file, row }
        expect(row.front, 'front= present').not.toBeNull()
        expect(row.front, 'front= not disabled').not.toBe('disabled')
        expect(row.after.isMinimized, 'minimized → restored').toBe(false)
        expect(row.after.heldListOpen, '「📨 待送」 opened').toBe(true)
      })
    }
    await withMain('restore')
    skip('R2-real-toast', 'a Windows toast is clicked by the OS (Action Center); Playwright cannot click it — the Web Notification\'s own onclick was called instead')

    expect(debugLog()).not.toMatch(/batcap\.[A-Za-z0-9_-]{16,}/)
    expect(proxy.attempts.filter(a => /api\.anthropic\.com/.test(a))).toEqual([])
  } finally {
    writeResults('t1115-front.json', { underTest: E2E_EXECUTABLE || 'source build', version: versionUnderTest(), cases, clicks, settings: settingsEvidence })
    if (inst) {
      await closeFocusSink(inst.app).catch(() => undefined)
      await closeIsolated(inst, log)
    }
    await fake.close()
    await proxy.close()
    for (const dir of [tmp, root]) {
      try { fs.rmSync(dir, { recursive: true, force: true, maxRetries: 20, retryDelay: 200 }) } catch (e) { log(`could not remove ${dir}: ${e instanceof Error ? e.message : String(e)}`) }
      log(`removed ${dir}: ${!fs.existsSync(dir)}`)
    }
  }
  for (const c of cases) log(`${c.id}: ${c.verdict}${c.error ? ` — ${c.error}` : ''}`)
  expect(cases.filter(c => c.verdict === 'FAIL').map(c => c.id)).toEqual([])
})

// ───────────────────────────────────────────── T1109 ─────────────────────────────────────────────

/** Main-process recorders (isolated instance only): shell.openPath / openExternal / showItemInFolder, dialog.showMessageBox. */
const INSTALL_MAIN_RECORDER = ({ shell, dialog }: typeof import('electron')) => {
  const g = globalThis as AnyApi
  const rec = { openPath: [] as string[], openExternal: [] as string[], showItemInFolder: [] as string[], dialogs: [] as AnyApi[], mode: 'cancel', realShown: false, abort: null as null | (() => void) }
  const original = dialog.showMessageBox.bind(dialog)
  ;(dialog as AnyApi).showMessageBox = async (a: AnyApi, b?: AnyApi) => {
    const options = b ?? a
    const parent = b ? a : null
    rec.dialogs.push({ type: options.type, title: options.title, message: options.message, detail: options.detail, buttons: options.buttons, defaultId: options.defaultId, cancelId: options.cancelId, mode: rec.mode, hasParent: !!parent })
    const cancel = typeof options.cancelId === 'number' ? options.cancelId : 0
    if (rec.mode === 'real') {
      const ac = new AbortController()
      rec.abort = () => ac.abort()
      rec.realShown = true
      try { await (parent ? original(parent, { ...options, signal: ac.signal }) : original({ ...options, signal: ac.signal })) } catch { /* aborted */ }
      rec.realShown = false
      return { response: cancel, checkboxChecked: false }
    }
    const open = (options.buttons as string[]).findIndex((_: string, i: number) => i !== cancel)
    return { response: rec.mode === 'open' ? open : cancel, checkboxChecked: false }
  }
  ;(shell as AnyApi).openPath = async (p: string) => { rec.openPath.push(p); return '' }
  ;(shell as AnyApi).openExternal = async (u: string) => { rec.openExternal.push(u) }
  ;(shell as AnyApi).showItemInFolder = (p: string) => { rec.showItemInFolder.push(p) }
  g.__t1115 = rec
  return true
}

/** Captures a screen rectangle (physical pixels) with System.Drawing; Windows PowerShell 5.1. */
const CAPTURE_PS1 = [
  'param([int]$x,[int]$y,[int]$w,[int]$h,[string]$out)',
  'Add-Type -AssemblyName System.Drawing',
  'Add-Type -TypeDefinition "using System; using System.Runtime.InteropServices; public static class T1115Dpi { [DllImport(""user32.dll"")] public static extern bool SetProcessDPIAware(); }"',
  '[T1115Dpi]::SetProcessDPIAware() | Out-Null',
  '$bmp = New-Object System.Drawing.Bitmap $w, $h',
  '$g = [System.Drawing.Graphics]::FromImage($bmp)',
  '$g.CopyFromScreen($x, $y, 0, 0, $bmp.Size)',
  '$bmp.Save($out, [System.Drawing.Imaging.ImageFormat]::Png)',
  '$g.Dispose(); $bmp.Dispose()',
].join('\r\n')

test('T1115 T1109: file preview card (open with system app / containing folder), macro Office confirm', async () => {
  test.setTimeout(300_000)
  fs.mkdirSync(shotsDir(), { recursive: true })
  const log = testLogger('t1115-files')
  const { cases, ev, runCase, skip } = caseRecorder(log)
  const WS = 'e2e-t1115-files'
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'bat-t1115b-'))
  const folder = path.join(tmp, 'w')
  fs.mkdirSync(folder, { recursive: true })
  // minimal content; no real macro anywhere
  const PNG_1X1 = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64')
  const files: Record<string, Buffer | string> = {
    'a.xlsx': Buffer.from('PK\u0005\u0006' + '\u0000'.repeat(18), 'binary'),
    'b.xlsm': Buffer.from('PK\u0005\u0006' + '\u0000'.repeat(18), 'binary'),
    'c.pdf': '%PDF-1.4\n%%EOF\n',
    'd.png': PNG_1X1,
    'e.txt': 'T1115 text file\n',
    'f.zip': Buffer.from('PK\u0005\u0006' + '\u0000'.repeat(18), 'binary'),
    'g.docx': Buffer.from('PK\u0005\u0006' + '\u0000'.repeat(18), 'binary'),
  }
  for (const [name, data] of Object.entries(files)) fs.writeFileSync(path.join(folder, name), data)
  const abs = (name: string) => path.join(folder, name)
  const samePath = (a: string, b: string) => path.resolve(a).toLowerCase() === path.resolve(b).toLowerCase()
  const capturePs1 = path.join(tmp, 'capture.ps1')
  fs.writeFileSync(capturePs1, CAPTURE_PS1)

  log(`under test: ${E2E_EXECUTABLE ? `installed ${E2E_EXECUTABLE}` : 'source build'} version ${versionUnderTest()}`)
  const previews: Array<Record<string, unknown>> = []
  const dialogsSeen: AnyApi[] = []
  let inst: IsolatedInstance | undefined
  try {
    inst = await launchIsolated('t1115b', log)
    const { app, win } = inst
    await expect.poll(async () => (await win.evaluate(async () => (window as AnyApi).electronAPI.workspace.load())) !== null, { timeout: 30_000 }).toBe(true)
    const SHELL = 'e2e-t1115b-shell'
    const seed = {
      workspaces: [{ id: WS, name: WS, folderPath: folder, createdAt: Date.now() }],
      activeWorkspaceId: WS, activeGroup: null,
      terminals: [{ id: SHELL, workspaceId: WS, type: 'terminal', title: 'T1115 shell', cwd: folder }],
      activeTerminalId: SHELL,
    }
    expect(await win.evaluate(async (data) => (window as AnyApi).electronAPI.workspace.save(data), JSON.stringify(seed))).toBe(true)
    await win.reload()
    await win.waitForLoadState('domcontentloaded')
    await expect.poll(async () => win.evaluate((tid) => (window as AnyApi).electronAPI.pty.getCwd(tid), SHELL), { timeout: 30_000 }).not.toBeNull()
    const settings = JSON.parse((await win.evaluate(async () => (window as AnyApi).electronAPI.settings.load())) || '{}') as { language?: string }
    const t = translator(settings.language ?? 'zh-TW')
    expect(await app.evaluate(INSTALL_MAIN_RECORDER)).toBe(true)
    const rec = () => app.evaluate(() => {
      const r = (globalThis as AnyApi).__t1115
      return { openPath: [...r.openPath], openExternal: [...r.openExternal], showItemInFolder: [...r.showItemInFolder], dialogs: r.dialogs.map((d: AnyApi) => ({ ...d })), realShown: r.realShown }
    })
    const setMode = (mode: 'cancel' | 'open' | 'real') => app.evaluate((_e, m) => { (globalThis as AnyApi).__t1115.mode = m }, mode)
    const delta = async <T>(fn: () => Promise<T>) => {
      const before = await rec()
      const out = await fn()
      await win.waitForTimeout(1_200)
      const after = await rec()
      return {
        out,
        openPath: after.openPath.slice(before.openPath.length),
        openExternal: after.openExternal.slice(before.openExternal.length),
        showItemInFolder: after.showItemInFolder.slice(before.showItemInFolder.length),
        dialogs: after.dialogs.slice(before.dialogs.length),
      }
    }

    // ── the 「檔案」 tab ──
    const filesTab = win.locator('.workspace-container.active .workspace-tab-btn', { hasText: t('workspace.files') })
    const termTab = win.locator('.workspace-container.active .workspace-tab-btn', { hasText: t('workspace.terminal') })
    const openFiles = async () => {
      if (await filesTab.count()) await filesTab.first().click()
      else await win.locator('.workspace-tab-btn', { hasText: t('workspace.files') }).first().click()
      await expect(win.locator('.file-tree-name', { hasText: 'a.xlsx' }).first()).toBeVisible({ timeout: 15_000 })
    }
    const card = win.locator('[data-file-preview-unsupported="true"]')
    const preview = async (name: string) => {
      await win.locator('.file-tree-item .file-tree-name').filter({ hasText: new RegExp(`^${name.replace('.', '\\.')}$`) }).first().click()
      await expect(win.locator('.file-preview-filename')).toHaveText(name)
      await win.waitForTimeout(800)
      const state = {
        name,
        card: await card.count() > 0,
        openWithSystem: await win.locator('[data-open-with-system="true"]').count() > 0,
        openFolder: await win.locator('[data-open-folder="true"]').count() > 0,
        pdfFrame: await win.locator('.file-preview-pdf iframe').count() > 0,
        image: await win.locator('.file-preview-image img').count() > 0,
        text: await win.locator('.file-preview-text').count() > 0,
        cardText: (await card.count()) ? (await card.innerText()).replace(/\s+/g, ' ').trim() : null,
        screenshot: await shot(win, `f-${name.replace('.', '-')}.png`, log),
      }
      previews.push(state)
      ev(`preview ${name}: ${JSON.stringify(state)}`)
      return state
    }

    await runCase('F1', async () => {
      await openFiles()
      // a.xlsx: the card, both buttons
      const a = await preview('a.xlsx')
      expect(a.card, 'a.xlsx → card').toBe(true)
      expect(a.openWithSystem, 'a.xlsx → 「以系統程式開啟」').toBe(true)
      expect(a.openFolder, 'a.xlsx → 「開啟所在資料夾」').toBe(true)
      ev(`buttons: ${JSON.stringify(await win.locator('.file-preview-unsupported-actions button').allInnerTexts())} (expected 「${t('filePreview.openWithSystem')}」「${t('filePreview.openFolder')}」)`)
      const o = await delta(() => win.locator('[data-open-with-system="true"]').click())
      ev(`「以系統程式開啟」 → openPath ${JSON.stringify(o.openPath)} dialogs ${o.dialogs.length}`)
      expect(o.openPath.length).toBe(1)
      expect(samePath(o.openPath[0], abs('a.xlsx')), 'the absolute path of a.xlsx').toBe(true)
      expect(path.isAbsolute(o.openPath[0])).toBe(true)
      expect(o.dialogs, 'no confirm for a.xlsx').toEqual([])
      const f = await delta(() => win.locator('[data-open-folder="true"]').click())
      ev(`「開啟所在資料夾」 → openPath ${JSON.stringify(f.openPath)} showItemInFolder ${JSON.stringify(f.showItemInFolder)}`)
      expect(f.openPath.length + f.showItemInFolder.length).toBe(1)
      if (f.openPath.length) expect(samePath(f.openPath[0], folder), 'the containing folder').toBe(true)
      else expect(samePath(f.showItemInFolder[0], abs('a.xlsx'))).toBe(true)
      // c.pdf, g.docx, f.zip, e.txt, d.png: recorded as they are
      const c = await preview('c.pdf')
      if (c.card) {
        const co = await delta(() => win.locator('[data-open-with-system="true"]').click())
        ev(`c.pdf 「以系統程式開啟」 → openPath ${JSON.stringify(co.openPath)}`)
        expect(co.openPath.length).toBe(1)
        expect(samePath(co.openPath[0], abs('c.pdf'))).toBe(true)
      } else {
        ev(`c.pdf: no card — previewed inline (pdf iframe=${c.pdfFrame}); T1109's card is only for files the preview cannot show (canPreview null)`)
      }
      const g = await preview('g.docx')
      expect(g.card && g.openWithSystem && g.openFolder, 'g.docx → card with both buttons').toBe(true)
      const go = await delta(() => win.locator('[data-open-with-system="true"]').click())
      ev(`g.docx 「以系統程式開啟」 → openPath ${JSON.stringify(go.openPath)} dialogs ${go.dialogs.length}`)
      expect(go.openPath.length).toBe(1)
      expect(samePath(go.openPath[0], abs('g.docx'))).toBe(true)
      const z = await preview('f.zip')
      expect(z.card, 'f.zip → card').toBe(true)
      expect(z.openWithSystem, 'f.zip → no 「以系統程式開啟」 (not whitelisted)').toBe(false)
      expect(z.openFolder, 'f.zip → 「開啟所在資料夾」').toBe(true)
      const e = await preview('e.txt')
      expect(e.card, 'e.txt → normal preview, no card').toBe(false)
      expect(e.text, 'e.txt → text preview').toBe(true)
      const d = await preview('d.png')
      expect(d.card, 'd.png → normal preview, no card').toBe(false)
      expect(d.image, 'd.png → image preview').toBe(true)
    })

    await runCase('F2-card', async () => {
      await openFiles()
      const b = await preview('b.xlsm')
      expect(b.card, 'b.xlsm → card').toBe(true)
      expect(b.openFolder, 'b.xlsm → 「開啟所在資料夾」').toBe(true)
      ev(`b.xlsm 「以系統程式開啟」 shown=${b.openWithSystem} (T1109 renderer whitelist leaves macro-enabled Office out: confirm tested through shell:open-path / a terminal link below)`)
      expect(b.openWithSystem, 'b.xlsm → no 「以系統程式開啟」 (whitelist excludes macro Office)').toBe(false)
      const f = await delta(() => win.locator('[data-open-folder="true"]').click())
      ev(`b.xlsm 「開啟所在資料夾」 → openPath ${JSON.stringify(f.openPath)} dialogs ${f.dialogs.length}`)
      expect(f.dialogs, 'opening the folder asks nothing').toEqual([])
    })

    const ipcOpen = (p: string) => win.evaluate((x) => (window as AnyApi).electronAPI.shell.openPath(x), p)
    await runCase('F2-open-path', async () => {
      // the IPC the card / PathLinker ↗ / file tree use (`shell:open-path`)
      await setMode('cancel')
      const c = await delta(() => ipcOpen(abs('b.xlsm')))
      ev(`b.xlsm cancel → dialogs ${JSON.stringify(c.dialogs.map((d: AnyApi) => ({ title: d.title, message: d.message, buttons: d.buttons, cancelId: d.cancelId, defaultId: d.defaultId })))} openPath ${JSON.stringify(c.openPath)} result=${JSON.stringify(c.out)}`)
      dialogsSeen.push(...c.dialogs)
      expect(c.dialogs.length, 'one confirm').toBe(1)
      expect(c.dialogs[0].detail ?? '').toContain('b.xlsm')
      // BUG-275 / T1119: main's dialog is in the UI's language, also with no `language` in settings.json
      expect(c.dialogs[0].title, 'confirm title in the UI language').toBe(t('openMacroOfficeConfirm.title'))
      expect(c.dialogs[0].buttons, 'confirm buttons in the UI language').toEqual([t('openMacroOfficeConfirm.cancel'), t('openMacroOfficeConfirm.open')])
      expect(c.openPath, 'cancel → not opened').toEqual([])
      await setMode('open')
      const o = await delta(() => ipcOpen(abs('b.xlsm')))
      ev(`b.xlsm open → dialogs ${o.dialogs.length} openPath ${JSON.stringify(o.openPath)} result=${JSON.stringify(o.out)}`)
      expect(o.dialogs.length).toBe(1)
      expect(o.openPath.length, 'open → opened once').toBe(1)
      expect(samePath(o.openPath[0], abs('b.xlsm'))).toBe(true)
      await setMode('cancel')
      const a = await delta(() => ipcOpen(abs('a.xlsx')))
      ev(`a.xlsx → dialogs ${a.dialogs.length} openPath ${JSON.stringify(a.openPath)}`)
      expect(a.dialogs, 'a.xlsx → no confirm').toEqual([])
      expect(a.openPath.length).toBe(1)
    })

    await runCase('F2-dialog-shot', async () => {
      // one real dialog (main's own options), captured from the screen, closed by an AbortSignal
      await focusWindow(app, win, 'main')
      const rect = await app.evaluate(({ BrowserWindow, screen }) => {
        const main = BrowserWindow.getAllWindows().find(w => !w.isDestroyed() && !w.webContents.getURL().includes('detached='))
        if (!main) return null
        return screen.dipToScreenRect(main, main.getBounds())
      })
      await setMode('real')
      const before = await rec()
      await win.evaluate((x) => { void (window as AnyApi).electronAPI.shell.openPath(x) }, abs('b.xlsm'))
      await expect.poll(async () => (await rec()).realShown, { timeout: 10_000 }).toBe(true)
      await win.waitForTimeout(1_200)
      const out = path.join(shotsDir(), 'f2-macro-confirm-dialog.png')
      let captured = false
      if (rect) {
        const r = await new Promise<{ code: number; stderr: string }>((resolve) => {
          execFile('powershell.exe', ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-File', capturePs1,
            String(Math.round(rect.x)), String(Math.round(rect.y)), String(Math.round(rect.width)), String(Math.round(rect.height)), out],
          { timeout: 30_000, windowsHide: true }, (err, _so, se) => resolve({ code: err ? 1 : 0, stderr: String(se) }))
        })
        captured = r.code === 0 && fs.existsSync(out)
        ev(`screen capture of the window area ${JSON.stringify(rect)}: ${captured ? out : `failed ${r.stderr.trim().slice(0, 200)}`}`)
      }
      await app.evaluate(() => { (globalThis as AnyApi).__t1115.abort?.() })
      await expect.poll(async () => (await rec()).realShown, { timeout: 10_000 }).toBe(false)
      await win.waitForTimeout(800)
      const after = await rec()
      const shown = after.dialogs.slice(before.dialogs.length)
      ev(`real dialog: ${JSON.stringify(shown.map((d: AnyApi) => ({ type: d.type, title: d.title, message: d.message, detail: d.detail, buttons: d.buttons, hasParent: d.hasParent })))}`)
      expect(shown.length).toBe(1)
      expect(after.openPath.length - before.openPath.length, 'closed (= cancel) → not opened').toBe(0)
      await setMode('cancel')
      if (!captured) ev('dialog screenshot not captured (recorded the dialog text instead)')
    })

    await runCase('F2-terminal-link', async () => {
      // a terminal `file:///` link (`shell:open-external` → main opens file: URLs with openPath, confirm first)
      await termTab.first().click()
      await expect(win.locator('.workspace-container.active .xterm').first()).toBeVisible()
      const urlOf = (name: string) => `file:///${slash(abs(name))}`
      const write = (d: string) => win.evaluate(({ tid, d }) => (window as AnyApi).electronAPI.pty.write(tid, d), { tid: SHELL, d })
      // one URL per command: each output row is shorter than the terminal (no wrap)
      await write(`echo ${urlOf('b.xlsm')}\r`)
      await win.waitForTimeout(1_000)
      await write(`echo ${urlOf('a.xlsx')}\r`)
      await win.waitForTimeout(1_500)
      const cellOf = async (name: string) => win.evaluate(({ id, src, needle }) => {
        // eslint-disable-next-line no-new-func
        const found = (new Function(`return (${src})`)())(id)
        if (!found) return null
        const tm = found.term
        const b = tm.buffer.active
        const screenEl = found.el.querySelector('.xterm-screen') as HTMLElement
        const r = screenEl.getBoundingClientRect()
        const cw = r.width / tm.cols
        const ch = r.height / tm.rows
        for (let y = tm.rows - 1; y >= 0; y--) {
          const text = b.getLine(b.viewportY + y)?.translateToString(true) ?? ''
          const i = text.lastIndexOf(needle)
          if (i >= 0 && !/echo/.test(text)) return { x: r.left + (i + 10) * cw + cw / 2, y: r.top + y * ch + ch / 2, row: text.trim().slice(0, 200) }
        }
        return null
      }, { id: SHELL, src: XTERM_OF, needle: urlOf(name) })
      const clickLink = async (name: string) => {
        const pos = await cellOf(name)
        if (!pos) throw new Error(`link for ${name} not found on screen`)
        ev(`link row: ${pos.row}`)
        await win.mouse.move(pos.x - 20, pos.y)
        await win.mouse.move(pos.x, pos.y, { steps: 4 })
        await win.waitForTimeout(500)
        await win.mouse.down()
        await win.mouse.up()
      }
      await setMode('cancel')
      const c = await delta(() => clickLink('b.xlsm'))
      ev(`b.xlsm link cancel → dialogs ${c.dialogs.length} openPath ${JSON.stringify(c.openPath)} openExternal ${JSON.stringify(c.openExternal)}`)
      dialogsSeen.push(...c.dialogs)
      expect(c.dialogs.length, 'one confirm').toBe(1)
      expect(c.openPath, 'cancel → not opened').toEqual([])
      expect(c.openExternal).toEqual([])
      await setMode('open')
      const o = await delta(() => clickLink('b.xlsm'))
      ev(`b.xlsm link open → dialogs ${o.dialogs.length} openPath ${JSON.stringify(o.openPath)}`)
      expect(o.dialogs.length).toBe(1)
      expect(o.openPath.length, 'open → opened once').toBe(1)
      expect(samePath(o.openPath[0], abs('b.xlsm'))).toBe(true)
      await setMode('cancel')
      const a = await delta(() => clickLink('a.xlsx'))
      ev(`a.xlsx link → dialogs ${a.dialogs.length} openPath ${JSON.stringify(a.openPath)}`)
      expect(a.dialogs, 'a.xlsx → no confirm').toEqual([])
      expect(a.openPath.length).toBe(1)
      expect(samePath(a.openPath[0], abs('a.xlsx'))).toBe(true)
      await shot(win, 'f2-terminal-links.png', log)
    })

    skip('F3', 'a remote window needs a remote profile (WSL / SSH / Docker bat-server); not set up in this isolated run')
  } finally {
    writeResults('t1115-files.json', { underTest: E2E_EXECUTABLE || 'source build', version: versionUnderTest(), cases, previews, dialogs: dialogsSeen })
    if (inst) await closeIsolated(inst, log)
    try { fs.rmSync(tmp, { recursive: true, force: true, maxRetries: 20, retryDelay: 200 }) } catch (e) { log(`could not remove ${tmp}: ${e instanceof Error ? e.message : String(e)}`) }
    log(`removed ${tmp}: ${!fs.existsSync(tmp)}`)
  }
  for (const c of cases) log(`${c.id}: ${c.verdict}${c.error ? ` — ${c.error}` : ''}`)
  expect(cases.filter(c => c.verdict === 'FAIL').map(c => c.id)).toEqual([])
})

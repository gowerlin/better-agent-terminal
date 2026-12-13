// T1104 (D845, A-42): automated acceptance of v0.8.3-pre.1 — BUG-270 (T1088, draft reminder and its click) and
// BUG-272 (T1097, claude at its folder trust prompt shows the "waiting for you" ⚠️).
//
// Runs against an isolated instance (fixtures/electron-isolation.ts): the installed build with
// `BAT_E2E_EXECUTABLE=<…>/BetterAgentTerminal.exe`, the source build otherwise (`npx vite build` first). Real paths,
// no token (as e2e/t0787 / e2e/t1066): the Tower is BAT's embedded claude CLI in a "Claude CLI" tab, talking to
// fixtures/fake-anthropic-api.ts behind a blocking proxy, with a temp home (its `.claude.json` / `.claude/`). The
// user's BAT, claude settings and API key are never touched.
//
// BUG-270 (test 1):
//   D1  a contract-2 Tower (declared with its own capability, as t1066) has a draft; a Worker notify is held
//       (`draft`) → after NOTIFY_HOLD_DRAFT_REMIND_MS (90 s) the reminder: its text = notifyHoldReminderText(...)
//       of the event the host sent (draft kind + age).
//   D2  the reminder is a Web `Notification` made by the renderer (TerminalPanel). The test swaps `window.Notification`
//       for a recorder (test side only) and calls the recorded notification's `onclick` in three window states —
//       foreground, background (a second window of the instance in front), minimized — twice each: (a) a plain call,
//       (b) through `webContents.executeJavaScript(…, true)` (a user gesture). Recorded: BrowserWindow isFocused /
//       isMinimized, the active workspace / tab, whether "📨 Held" opened. Only the tab switch and the list are
//       asserted: Blink raises a window from `window.focus()` only inside a real notification click (window
//       interaction token), which a test cannot produce; a real Windows toast click is SKIP.
//       T1107 (U-189: A): the click now asks main (`window:bring-self-to-front`) to restore / focus the window,
//       so also asserted: background → isFocused; minimized → not isMinimized and isFocused.
//   D3  ↑ / ↓ back to where browsing started → no draft: a held notify is released (D3a) and a notify after ↑↓ is
//       not held at all (D3b).
// BUG-272 (test 2):
//   T1  a Claude CLI tab in a new temp folder that the temp claude config has never trusted → claude's
//       "Quick safety check" → `launch-suspect … pattern="claude folder trust"`, the thumbnail ⚠️ (tooltip), the
//       workspace row ⚠️ seen from another workspace, the collapsed sidebar ⚠️.
//   T3  (optional) a claude Worker dispatched by the helper to another new folder → the same ⚠️, and
//       `--wait-started` still answers `unconfirmed` (exit 8).
//   T2  "Yes, I trust this folder" chosen in the isolated tab (↓ + Enter) while another workspace is shown → the
//       solid ⚠️ goes, a faded ⚠️ is left (unseen), claude starts (SessionStart), the ⚠️ does not come back.
//
// Each case is recorded PASS / FAIL / SKIP (later cases still run; the test fails at the end on a FAIL).
// Results also go to the test output (`t1104-*.json`) and `$T1104_RESULTS_DIR` when set. Screenshots and the results go
// to `%TEMP%/bat-t1104-shots/<version>-<YYYYMMDD-HHMMSS>/` (T1128, kept for the Tower). Windows only.
import { test, expect, type ElectronApplication, type Page } from '@playwright/test'
import { execFile } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { E2E_EXECUTABLE, REPO_ROOT, closeIsolated, launchIsolated, testLogger, type IsolatedInstance } from './fixtures/electron-isolation'
import { acceptanceShotsDir } from './fixtures/acceptance-shots'
import { startBlockingProxy, startFakeAnthropicApi, type Scenario, type ScenarioContext } from './fixtures/fake-anthropic-api'
import { FOCUS_SINK_TITLE, closeFocusSink, disableFocusEmulation, focusWindow, openFocusSink } from './helpers/real-focus'
import { notifyHoldReminderText } from '../src/lib/notify-hold-reminder'
import type { NotifyHoldReminderEvent } from '../src/types/notify-hold'

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type AnyApi = any

const FAKE_KEY = 'sk-t1104-fake-key-not-checked-0000000000'
const CLAUDE_ITEM = /^\s*▶\s*Claude CLI\s*(suggested|建議|建议)?\s*$/
const INHERITED = /^(ANTHROPIC_|CLAUDE|OPENAI_|CODEX_)/i
/** Helpers the test itself runs (dispatch): the installed ones when the installed build is under test. */
const HELPERS_DIR = E2E_EXECUTABLE ? path.join(path.dirname(E2E_EXECUTABLE), 'resources', 'scripts') : path.join(REPO_ROOT, 'scripts')
const slash = (p: string) => p.split(path.sep).join('/')

type Verdict = 'PASS' | 'FAIL' | 'SKIP'
interface CaseResult { id: string; verdict: Verdict; ms: number; evidence: string[]; error?: string }

/** Records cases PASS / FAIL / SKIP; later cases still run. */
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

/** Screenshots and evidence of this run: `<tmp>/bat-t1104-shots/<version>-<YYYYMMDD-HHMMSS>/` (T1128). */
const shotsDir = () => acceptanceShotsDir('t1104')

function writeResults(name: string, data: unknown): void {
  fs.writeFileSync(test.info().outputPath(name), JSON.stringify(data, null, 2))
  if (process.env.T1104_RESULTS_DIR) fs.writeFileSync(path.join(process.env.T1104_RESULTS_DIR, name), JSON.stringify(data, null, 2))
  try { fs.writeFileSync(path.join(shotsDir(), name), JSON.stringify(data, null, 2)) } catch { /* evidence only */ }
}

/** Locale lookup with i18next's `{{name}}` interpolation (enough for the strings compared here). */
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

async function screenOf(win: Page, id: string): Promise<string[]> {
  return win.evaluate(({ id, src }) => {
    // eslint-disable-next-line no-new-func
    const found = (new Function(`return (${src})`)())(id)
    if (!found) return []
    const t = found.term
    const b = t.buffer.active
    const lines: string[] = []
    for (let y = 0; y < t.rows; y++) lines.push(b.getLine(b.viewportY + y)?.translateToString(true) ?? '')
    return lines
  }, { id, src: XTERM_OF })
}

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

/** A temp home whose claude config skips first-run setup; `trusted` folders get a trust record, nothing else does. */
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

/** The version under test: the installed build's resources/package.json, or this repo's package.json. */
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
/** One-shot runner for claude's Bash tool in the Tower (its own capability): `node tower-run.mjs <jobs> <name>`. */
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
process.stdout.write('t1104 job ' + name + ': exit codes ' + results.map(r => r.code).join(',') + '\\n')
`
/** Worker agent (custom CLI): polls `<jobs>/<terminal id>-<n>.json` inside its PTY; writes `<n>.res.json`. */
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
process.stdout.write('t1104 worker ready\\n')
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
  w.__t1104 = rec
  w.__t1104Click = () => {
    const reminders = rec.notifications.filter((n: AnyApi) => typeof n.onclick === 'function')
    const n = reminders.at(-1)
    if (!n) return false
    rec.clicks++
    n.onclick()
    return true
  }
}

test.skip(process.platform !== 'win32', 'embedded claude.exe, Git Bash for claude\'s Bash tool: Windows only')

// ───────────────────────────────────────────── BUG-270 ─────────────────────────────────────────────

test('T1104 BUG-270: draft reminder after 90 s, its click in three window states, ↑ / ↓ back to the start is no draft', async () => {
  test.setTimeout(1_200_000)
  const log = testLogger('t1104-270')
  const { cases, ev, runCase, skip } = caseRecorder(log)
  const WS = 'e2e-t1104-tower'
  const WS2 = 'e2e-t1104-other'
  const WORKER_AGENT = 'e2e-t1104-worker'

  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'bat-t1104a-'))
  // under %ProgramData% (as t0787 / t1066): claude loads every ancestor's CLAUDE.md
  const root = fs.mkdtempSync(path.join(process.env.ProgramData || 'C:\\ProgramData', 'bat-e2e-t1104a-'))
  const folder = path.join(root, 'w')
  const folder2 = path.join(root, 'o')
  const jobsDir = path.join(root, 'jobs')
  for (const dir of [folder, folder2, jobsDir]) fs.mkdirSync(dir, { recursive: true })
  const towerRunner = slash(path.join(root, 'tower-run.mjs'))
  const workerScript = slash(path.join(root, 'worker.mjs'))
  fs.writeFileSync(towerRunner, TOWER_RUNNER)
  fs.writeFileSync(workerScript, WORKER_RUNNER(slash(jobsDir)))
  const home = makeHome(tmp, [folder], true)

  const bashJob = (job: string) => ({ tool: { name: 'Bash', input: { command: `node "${towerRunner}" "${slash(jobsDir)}" ${job}`, description: `T1104 helper job ${job}` } } })
  const SCENARIOS = new Proxy({} as Record<string, Scenario>, {
    get: (_t, name) => {
      if (typeof name !== 'string') return undefined
      const run = /^t1104-run-([a-z0-9-]+)$/.exec(name)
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
  const d2: Array<Record<string, unknown>> = []
  let inst: IsolatedInstance | undefined
  try {
    inst = await withoutInheritedAgentEnv(() => launchIsolated('t1104a', log, { env }))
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
      id: WORKER_AGENT, name: 'T1104 worker', icon: 'W', color: '#888888', command: 'node', args: [workerScript],
    })).toBeTruthy()
    const SHELL = 'e2e-t1104-shell'
    const seed = {
      workspaces: [
        { id: WS, name: WS, folderPath: folder, createdAt: Date.now(), defaultAgent: WORKER_AGENT },
        { id: WS2, name: WS2, folderPath: folder2, createdAt: Date.now() },
      ],
      activeWorkspaceId: WS, activeGroup: null,
      terminals: [
        { id: SHELL, workspaceId: WS, type: 'terminal', title: 'T1104 shell', cwd: folder },
        { id: 'e2e-t1104-shell2', workspaceId: WS2, type: 'terminal', title: 'T1104 other', cwd: folder2 },
      ],
      activeTerminalId: SHELL,
    }
    expect(await win.evaluate(async (data) => (window as AnyApi).electronAPI.workspace.save(data), JSON.stringify(seed))).toBe(true)
    await win.reload()
    await win.waitForLoadState('domcontentloaded')
    await expect.poll(async () => win.evaluate((tid) => (window as AnyApi).electronAPI.pty.getCwd(tid), SHELL), { timeout: 30_000 }).not.toBeNull()
    await disableFocusEmulation(app, win)
    const settings = JSON.parse((await win.evaluate(async () => (window as AnyApi).electronAPI.settings.load())) || '{}') as { language?: string }
    const language = settings.language ?? 'zh-TW'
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
      await write(T, `[[T0727:t1104-run-${job}]] go`)
      await win.waitForTimeout(600)
      await write(T, '\r')
      await expect.poll(() => fs.existsSync(res), { timeout: 120_000, message: `tower job ${job}` }).toBe(true)
      await fake.waitFor(`t1104-run-${job}`, 1, 60_000)
      await win.waitForTimeout(3_000) // the turn's Stop hook
      return JSON.parse(fs.readFileSync(res, 'utf8'))
    }
    const declared = await towerJob('declare', [{ kind: 'helper', script: 'bat-terminal.mjs', args: ['--set-role', 'tower', '--bat-contract', '2'] }])
    log(`--set-role tower --bat-contract 2: exit=${declared[0].code} ${String(declared[0].stdout).trim().split(/\r?\n/).filter((l: string) => /bat-contract|hooks:/.test(l)).join(' / ')}`)
    expect(declared[0].code, declared[0].stderr).toBe(0)
    expect(declared[0].stdout).toContain('bat-contract: 2')

    // ── the Worker: dispatched for real, bound to the Tower ──
    const helperEnv = helperEnvFor(await serverToken(app, userData), remotePort, userData, tmp)
    const dispatched = await runHelper('bat-terminal.mjs', helperEnv, ['--notify-id', T, '--workspace', WS, '--skill', 'ct-exec', '--workorder', 'T1104'], folder)
    log(`dispatch: exit=${dispatched.code} ${dispatched.stdout.trim().split('\n')[0]}`)
    expect(dispatched.code, dispatched.stderr).toBe(0)
    const W = dispatched.terminalId!
    await expect.poll(() => fs.existsSync(path.join(jobsDir, `${W}.ready`)), { timeout: 30_000 }).toBe(true)
    let workerN = 0
    const notify = async (message: string): Promise<Record<string, AnyApi>> => {
      const n = workerN++
      fs.writeFileSync(path.join(jobsDir, `${W}-${n}.json`), JSON.stringify({ steps: [{ kind: 'helper', script: 'bat-notify.mjs', args: ['--source', 'T1104', '--target', '{env:BAT_TOWER_TERMINAL_ID}', '--submit', message] }] }))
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

    // ── D1: draft + held Worker notify → the reminder after ~90 s ──
    let reminder: (NotifyHoldReminderEvent & { receivedAt: number }) | undefined
    await runCase('D1', async () => {
      const mark = debugLog().length
      await write(T, 'zq')
      await expect.poll(() => towerLines(mark, /\[notify-hold\] draft set .*cause=printable/).length, { timeout: 15_000 }).toBeGreaterThan(0)
      ev(towerLines(mark, /draft set/)[0])
      const n = await notify('T1104 完成')
      const heldAt = Date.now()
      ev(`bat-notify --submit: exit=${n.code} ${String(n.stdout).trim().split(/\r?\n/)[0]}`)
      expect(n.code, n.stderr).toBe(0)
      await expect.poll(() => towerLines(mark, /\[notify-hold\] held .*reason=draft/).length, { timeout: 15_000 }).toBeGreaterThan(0)
      ev(towerLines(mark, /\[notify-hold\] held/)[0])
      await expect.poll(async () => win.evaluate(() => (window as AnyApi).__t1104.reminders.length), { timeout: 150_000, intervals: [2_000] }).toBeGreaterThan(0)
      const rec = await win.evaluate(() => ({ reminders: (window as AnyApi).__t1104.reminders, notifications: (window as AnyApi).__t1104.notifications.map((x: AnyApi) => ({ title: x.title, body: x.body, createdAt: x.createdAt, hasOnclick: typeof x.onclick === 'function' })) }))
      reminder = rec.reminders[0]
      const after = Date.now() - heldAt
      ev(`reminder event after ${Math.round(after / 1000)} s: ${JSON.stringify(reminder)}`)
      ev(`host log: ${towerLines(mark, /\[notify-hold\] reminder /).join(' | ')}`)
      expect(reminder!.terminalId).toBe(T)
      expect(reminder!.reason).toBe('draft')
      expect(reminder!.draftCause).toBe('printable')
      expect(reminder!.waitedMs).toBeGreaterThanOrEqual(89_000)
      expect(reminder!.waitedMs).toBeLessThanOrEqual(100_000)
      expect(after).toBeGreaterThanOrEqual(85_000)
      expect(reminder!.draftAgeMs).toBeGreaterThanOrEqual(reminder!.waitedMs!)
      const shown = rec.notifications.filter((x: AnyApi) => x.hasOnclick)
      expect(shown.length, 'one system notification shown by the renderer').toBe(1)
      const tabTitle = (await savedTabs()).find(x => x.id === T)?.title ?? T.slice(0, 8)
      const expected = notifyHoldReminderText(reminder!, tabTitle, t)
      ev(`notification title=${JSON.stringify(shown[0].title)} body=${JSON.stringify(shown[0].body)}`)
      expect(shown[0].title).toBe(expected.title)
      expect(shown[0].body).toBe(expected.body)
      expect(towerLines(mark, /\[notify-hold\] reminder shown .*draftCause=printable/).length).toBeGreaterThan(0)
      // nothing sent while the draft is there
      expect(modelGot('T1104 完成')).toBe(0)
    })

    // ── D2: the click, three window states × (plain call, user gesture) ──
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
    if (!reminder) {
      skip('D2', 'D1 did not record a reminder notification (nothing to click)')
    } else {
      for (const state of ['foreground', 'background', 'minimized'] as const) {
        for (const via of ['call', 'gesture'] as const) {
          await runCase(`D2-${state}-${via}`, async () => {
            // the user is elsewhere: the other workspace shown, the list closed
            await withMain('restore')
            await focusWindow(app, win, 'main')
            await win.evaluate(() => document.body.click())
            await rowOf(win, WS2).locator('.workspace-folder').click()
            await expect(rowOf(win, WS2)).toHaveClass(/\bactive\b/)
            await expect(win.locator('.notify-hold-menu')).toHaveCount(0)
            if (state === 'background') {
              const lost = await openFocusSink(app, win)
              ev(`second window in front: main lost the focus=${lost}`)
            } else {
              await closeFocusSink(app)
              if (state === 'foreground') await focusWindow(app, win, 'main')
              if (state === 'minimized') {
                await withMain('minimize')
                await expect.poll(async () => (await mainState()).isMinimized, { timeout: 10_000 }).toBe(true)
              }
            }
            await win.waitForTimeout(800)
            const before = { ...(await mainState()), ...(await rendererState()) }
            const mark = debugLog().length
            const clicked = via === 'call'
              ? await win.evaluate(() => (window as AnyApi).__t1104Click())
              : await app.evaluate(async ({ BrowserWindow }, sink) => {
                const main = BrowserWindow.getAllWindows().find(w => !w.isDestroyed() && w.getTitle() !== sink && !w.webContents.getURL().includes('detached='))
                return main ? main.webContents.executeJavaScript('window.__t1104Click()', true) : false
              }, FOCUS_SINK_TITLE)
            expect(clicked).toBe(true)
            await expect.poll(() => towerLines(mark, /\[notify-hold\] reminder clicked/).length, { timeout: 10_000 }).toBeGreaterThan(0)
            await win.waitForTimeout(1_500)
            const after = { ...(await mainState()), ...(await rendererState()) }
            const row = { state, via, before, after }
            d2.push(row)
            ev(`before ${JSON.stringify(before)}`)
            ev(`after  ${JSON.stringify(after)}`)
            await win.screenshot({ path: path.join(shotsDir(), `d2-${state}-${via}.png`) }).catch(() => undefined)
            // asserted: the click brings the Tower's workspace / tab and opens "📨 Held" (the window focus is recorded only)
            expect(after.towerWorkspaceActive, 'the Tower workspace is shown').toBe(true)
            expect(after.activeTab ?? '', 'the Tower tab is selected').toContain('Tower')
            expect(after.heldListOpen, '「📨 待送」 opened').toBe(true)
            expect(after.heldListItems).toBe(1)
            // T1107 (U-189: A): main brings the window to the front (window:bring-self-to-front), so a plain call
            // raises it too — a background window gets the focus, a minimized one is restored and focused
            ev(`click log: ${towerLines(mark, /\[notify-hold\] reminder clicked/).join(' | ')}`)
            if (state === 'background') expect(after.isFocused, 'background → the main window is focused').toBe(true)
            if (state === 'minimized') {
              expect(after.isMinimized, 'minimized → restored').toBe(false)
              expect(after.isFocused, 'minimized → the main window is focused').toBe(true)
            }
          })
        }
      }
      await withMain('restore')
      await closeFocusSink(app)
      await focusWindow(app, win, 'main')
      await win.evaluate(() => document.body.click())
      await towerThumb().click()
    }
    skip('D2-real-toast', 'a Windows toast is clicked by the OS (Action Center); Playwright cannot click it — the Web Notification\'s own onclick was called instead')

    // ── D3: ↑ / ↓ back to the start is no draft ──
    await runCase('D3-release-d1', async () => {
      // the D1 draft goes with Ctrl+C → the held notify is sent (also leaves the Tower idle for D3a / D3b)
      const mark = debugLog().length
      await write(T, '\x03')
      await expect.poll(() => towerLines(mark, /draft cleared .*cause=ctrl-c/).length, { timeout: 10_000 }).toBeGreaterThan(0)
      await expect.poll(() => towerLines(mark, /\[notify-hold\] sent .*part=enter/).length, { timeout: 20_000 }).toBeGreaterThan(0)
      await expect.poll(() => modelGot('T1104 完成'), { timeout: 60_000 }).toBeGreaterThan(0)
      ev(towerLines(mark, /draft cleared|\[notify-hold\] sent/).join(' | '))
      await win.waitForTimeout(6_000) // the turn ends (Stop hook)
    })
    await runCase('D3a-held-then-history', async () => {
      const mark = debugLog().length
      await write(T, '\x1b[A')
      await expect.poll(() => towerLines(mark, /\[notify-hold\] draft set .*cause=csi:A/).length, { timeout: 10_000 }).toBeGreaterThan(0)
      await win.waitForTimeout(1_500)
      const recalled = (await screenOf(win, T)).filter(l => /T1104 完成|t1104-run-declare/.test(l)).map(l => l.trim())
      ev(`↑ → screen lines with the history entry: ${JSON.stringify(recalled.slice(-2))}`)
      const n = await notify('T1104 D3a 完成')
      expect(n.code, n.stderr).toBe(0)
      await expect.poll(() => towerLines(mark, /\[notify-hold\] held .*reason=draft/).length, { timeout: 15_000 }).toBeGreaterThan(0)
      await win.waitForTimeout(3_000)
      expect(modelGot('T1104 D3a 完成'), 'held while ↑ shows the history entry').toBe(0)
      const markDown = debugLog().length
      await write(T, '\x1b[B')
      await expect.poll(() => towerLines(markDown, /draft cleared .*cause=history/).length, { timeout: 10_000 }).toBeGreaterThan(0)
      await expect.poll(() => towerLines(markDown, /\[notify-hold\] sent .*part=enter/).length, { timeout: 20_000 }).toBeGreaterThan(0)
      await expect.poll(() => modelGot('T1104 D3a 完成'), { timeout: 60_000 }).toBeGreaterThan(0)
      ev(towerLines(mark, /draft set|held|draft cleared|\[notify-hold\] sent/).join(' | '))
      await win.waitForTimeout(6_000)
    })
    await runCase('D3b-history-then-notify', async () => {
      const mark = debugLog().length
      await write(T, '\x1b[A')
      await win.waitForTimeout(1_000)
      await write(T, '\x1b[B')
      await expect.poll(() => towerLines(mark, /draft cleared .*cause=history/).length, { timeout: 10_000 }).toBeGreaterThan(0)
      await win.waitForTimeout(1_500)
      const n = await notify('T1104 D3b 完成')
      expect(n.code, n.stderr).toBe(0)
      await expect.poll(() => modelGot('T1104 D3b 完成'), { timeout: 60_000 }).toBeGreaterThan(0)
      expect(towerLines(mark, /\[notify-hold\] held/), 'not held: no draft after ↑ ↓').toEqual([])
      ev(towerLines(mark, /draft set|draft cleared|\[notify-hold\]/).join(' | '))
    })

    expect(debugLog()).not.toMatch(/batcap\.[A-Za-z0-9_-]{16,}/)
    expect(proxy.attempts.filter(a => /api\.anthropic\.com/.test(a))).toEqual([])
  } finally {
    writeResults('t1104-bug270.json', { underTest: E2E_EXECUTABLE || 'source build', version: versionUnderTest(), cases, d2 })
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

// ───────────────────────────────────────────── BUG-272 ─────────────────────────────────────────────

test('T1104 BUG-272: claude at its folder trust prompt shows ⚠️ (thumbnail, workspace row, collapsed bar); Yes → faded, gone', async () => {
  test.setTimeout(600_000)
  const log = testLogger('t1104-272')
  const { cases, ev, runCase } = caseRecorder(log)
  const WS = 'e2e-t1104-trust'
  const WS2 = 'e2e-t1104-elsewhere'

  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'bat-t1104b-'))
  const root = fs.mkdtempSync(path.join(process.env.ProgramData || 'C:\\ProgramData', 'bat-e2e-t1104b-'))
  const folder = path.join(root, 'new-folder')
  const folder2 = path.join(root, 'elsewhere')
  const folder3 = path.join(root, 'worker-new-folder')
  for (const dir of [folder, folder2, folder3]) fs.mkdirSync(dir, { recursive: true })
  // first-run setup done, no trust record for any of the three folders
  const home = makeHome(tmp, [], false)
  const fake = await startFakeAnthropicApi({})
  const proxy = await startBlockingProxy()
  const env: Record<string, string> = {
    ANTHROPIC_BASE_URL: fake.baseUrl, ANTHROPIC_API_KEY: FAKE_KEY,
    CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC: '1', CLAUDE_CODE_DISABLE_OFFICIAL_MARKETPLACE_AUTOINSTALL: '1',
    USERPROFILE: home, HOME: home, HTTPS_PROXY: proxy.url, HTTP_PROXY: proxy.url, NO_PROXY: '127.0.0.1,localhost',
  }
  log(`under test: ${E2E_EXECUTABLE ? `installed ${E2E_EXECUTABLE}` : 'source build'} version ${versionUnderTest()}; helpers ${HELPERS_DIR}`)
  let inst: IsolatedInstance | undefined
  try {
    inst = await withoutInheritedAgentEnv(() => launchIsolated('t1104b', log, { env }))
    const { app, win, userData, remotePort } = inst
    const debugLog = () => {
      const dir = path.join(userData, 'Logs')
      return fs.readdirSync(dir).filter(f => f.startsWith('debug-')).map(f => fs.readFileSync(path.join(dir, f), 'utf8')).join('\n')
    }
    const write = (id: string, data: string) => win.evaluate(({ tid, d }) => (window as AnyApi).electronAPI.pty.write(tid, d), { tid: id, d: data })
    const savedTabs = async (): Promise<Array<{ id: string; title?: string; workspaceId?: string; workorder?: string }>> => {
      const raw = await win.evaluate(async () => (window as AnyApi).electronAPI.workspace.load())
      return raw ? (JSON.parse(raw) as { terminals: Array<{ id: string; title?: string }> }).terminals : []
    }
    await expect.poll(async () => (await win.evaluate(async () => (window as AnyApi).electronAPI.workspace.load())) !== null, { timeout: 30_000 }).toBe(true)
    const SHELL = 'e2e-t1104b-shell'
    const seed = {
      workspaces: [
        { id: WS, name: WS, folderPath: folder, createdAt: Date.now() },
        { id: WS2, name: WS2, folderPath: folder2, createdAt: Date.now() },
      ],
      activeWorkspaceId: WS, activeGroup: null,
      terminals: [
        { id: SHELL, workspaceId: WS, type: 'terminal', title: 'T1104 shell', cwd: folder },
        { id: 'e2e-t1104b-shell2', workspaceId: WS2, type: 'terminal', title: 'T1104 elsewhere', cwd: folder2 },
      ],
      activeTerminalId: SHELL,
    }
    expect(await win.evaluate(async (data) => (window as AnyApi).electronAPI.workspace.save(data), JSON.stringify(seed))).toBe(true)
    // the Control Tower panel docked on the left → the 工作區 / 塔台 tabs and their collapse button (as t0735)
    await win.evaluate(() => {
      const raw = localStorage.getItem('better-terminal-docking-config')
      const config = raw ? JSON.parse(raw) : {}
      localStorage.setItem('better-terminal-docking-config', JSON.stringify({ ...config, 'control-tower': 'left' }))
    })
    await win.reload()
    await win.waitForLoadState('domcontentloaded')
    await expect.poll(async () => win.evaluate((tid) => (window as AnyApi).electronAPI.pty.getCwd(tid), SHELL), { timeout: 30_000 }).not.toBeNull()
    await disableFocusEmulation(app, win)
    await focusWindow(app, win, 'main')
    const settings = JSON.parse((await win.evaluate(async () => (window as AnyApi).electronAPI.settings.load())) || '{}') as { language?: string }
    const t = translator(settings.language ?? 'zh-TW')
    const tooltipRe = new RegExp(`^${t('workerTabs.blockedTooltip.trust', { time: '__TIME__' }).replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace('__TIME__', '.+')}$`)

    // the Claude CLI tab, cwd = a folder the temp claude config never trusted
    const known = new Set((await savedTabs()).map(x => x.id))
    await win.locator('.workspace-container.active .thumbnail-add-btn').click()
    const item = win.locator('.thumbnail-add-menu-item', { hasText: CLAUDE_ITEM }).first()
    await expect(item).toBeVisible()
    await item.click()
    let tab: { id: string; title?: string } | undefined
    await expect.poll(async () => (tab = (await savedTabs()).find(x => !known.has(x.id))) !== undefined, { timeout: 15_000 }).toBe(true)
    const T = tab!.id
    const T8 = T.slice(0, 8)
    const lines = (id8: string, mark: number, re: RegExp) => debugLog().slice(mark).split('\n').filter(l => l.includes(id8) && re.test(l))
      .map(l => l.replace(/^.*?(\[(agent-command|claude-trust|agent-start|blocked)\])/, '$1').slice(0, 240))
    const thumbOf = (title: string) => win.locator('.thumbnail').filter({ has: win.locator('.thumbnail-title', { hasText: title }) }).first()
    const rowBadge = rowOf(win, WS).locator('.workspace-waiting-badge')

    await runCase('T1', async () => {
      await expect.poll(() => lines(T8, 0, /launch-suspect .*pattern="claude folder trust"/).length, { timeout: 120_000 }).toBeGreaterThan(0)
      ev(lines(T8, 0, /launch-suspect/)[0])
      const screen = await screenOf(win, T)
      ev(`screen: ${JSON.stringify(screen.map(l => l.trim()).filter(l => /safety|trust|No, exit/i.test(l)))}`)
      expect(screen.join('\n')).toMatch(/Yes, I trust this folder/)
      expect(lines(T8, 0, /\[agent-start\] .*started/), 'claude ran no hook at the prompt').toEqual([])
      // the thumbnail (its workspace shown)
      const badge = thumbOf(tab!.title ?? 'Claude CLI').locator('.attention-badge.blocked[data-blocked-reason="trust"]')
      await expect(badge).toHaveText('⚠️', { timeout: 15_000 })
      const title = await badge.getAttribute('title')
      ev(`thumbnail ⚠️ title=${JSON.stringify(title)}`)
      expect(title ?? '').toMatch(tooltipRe)
      // the workspace list, seen from the other workspace
      await rowOf(win, WS2).locator('.workspace-folder').click()
      await expect(rowOf(win, WS2)).toHaveClass(/\bactive\b/)
      await expect(rowBadge).toContainText('⚠️', { timeout: 15_000 })
      await expect(rowBadge).toHaveAttribute('data-waiting', 'waiting')
      await expect(rowBadge).toHaveAttribute('data-waiting-target', T)
      const rowTitle = await rowBadge.getAttribute('title')
      ev(`row ⚠️ (other workspace shown) title=${JSON.stringify(rowTitle)}`)
      expect(rowTitle ?? '').toContain(tab!.title ?? '')
      await expect(rowOf(win, WS2).locator('.workspace-waiting-badge')).toHaveCount(0)
      await win.screenshot({ path: path.join(shotsDir(), 't1-row.png') }).catch(() => undefined)
      // the collapsed sidebar
      await win.locator('.left-sidebar-collapse').click()
      const collapsed = win.locator('.left-sidebar-collapsed .workspace-waiting-badge')
      await expect(collapsed).toContainText('⚠️', { timeout: 10_000 })
      ev(`collapsed bar ⚠️ title=${JSON.stringify(await collapsed.getAttribute('title'))}`)
      await win.screenshot({ path: path.join(shotsDir(), 't1-collapsed.png') }).catch(() => undefined)
      await collapsed.click()
      await expect(rowBadge).toBeVisible({ timeout: 10_000 })
    })

    await runCase('T2', async () => {
      // the user looks at the other workspace; "Yes, I trust this folder" is chosen in the isolated tab
      await rowOf(win, WS2).locator('.workspace-folder').click()
      await expect(rowOf(win, WS2)).toHaveClass(/\bactive\b/)
      await expect(rowBadge).toHaveAttribute('data-waiting', 'waiting', { timeout: 15_000 })
      const mark = debugLog().length
      const screen = await screenOf(win, T)
      const yesSelected = () => screenOf(win, T).then(s => s.some(l => /❯.*Yes, I trust this folder/.test(l)))
      ev(`before: ${JSON.stringify(screen.map(l => l.trim()).filter(l => /trust|No, exit/i.test(l)))}`)
      for (let i = 0; i < 3 && !(await yesSelected()); i++) {
        await write(T, '\x1b[B')
        await win.waitForTimeout(800)
      }
      expect(await yesSelected(), '「Yes, I trust this folder」 selected').toBe(true)
      await write(T, '\r')
      await expect.poll(() => lines(T8, mark, /\[agent-start\] .*started/).length, { timeout: 60_000, message: 'claude started (SessionStart)' }).toBeGreaterThan(0)
      ev(lines(T8, mark, /\[claude-trust\]|\[agent-start\]|launch-suspect/).join(' | '))
      // waiting ended while the other workspace was shown → the row keeps a faded ⚠️ (unseen)
      await expect(rowBadge).toHaveAttribute('data-waiting', 'missed', { timeout: 15_000 })
      await expect(rowBadge).toHaveClass(/\bmissed\b/)
      ev(`row after Yes: waiting=${await rowBadge.getAttribute('data-waiting')} title=${JSON.stringify(await rowBadge.getAttribute('title'))}`)
      await win.screenshot({ path: path.join(shotsDir(), 't2-row-missed.png') }).catch(() => undefined)
      const thumb = thumbOf(tab!.title ?? 'Claude CLI')
      // the tab is its workspace's active tab: going back to the workspace is looking at it → the faded ⚠️ goes
      await rowOf(win, WS).locator('.workspace-folder').click()
      await expect(rowOf(win, WS)).toHaveClass(/\bactive\b/)
      ev(`active tab on return: ${JSON.stringify(await win.locator('.workspace-container.active .thumbnail.active .thumbnail-title').textContent().catch(() => null))}`)
      await expect(rowBadge).toHaveCount(0, { timeout: 15_000 })
      await expect(thumb.locator('.attention-badge')).toHaveCount(0, { timeout: 15_000 })
      await win.waitForTimeout(10_000)
      expect(await thumb.locator('[data-blocked-reason="trust"]').count(), 'the ⚠️ does not come back').toBe(0)
      expect(await rowBadge.count(), 'the row ⚠️ does not come back').toBe(0)
      expect(lines(T8, 0, /launch-suspect/).length, 'no second trust detection').toBe(1)
      const projects = JSON.parse(fs.readFileSync(path.join(home, '.claude.json'), 'utf8')).projects ?? {}
      const trusted = Object.entries(projects).filter(([, v]) => (v as { hasTrustDialogAccepted?: boolean }).hasTrustDialogAccepted).map(([k]) => k)
      ev(`temp claude config now trusts: ${JSON.stringify(trusted)}`)
    })

    await runCase('T3', async () => {
      // the user looks at the other workspace while a claude Worker is dispatched to another new folder
      await rowOf(win, WS2).locator('.workspace-folder').click()
      await expect(rowOf(win, WS2)).toHaveClass(/\bactive\b/)
      const helperEnv = helperEnvFor(await serverToken(app, userData), remotePort, userData, tmp)
      const started = Date.now()
      const r = await runHelper('bat-terminal.mjs', helperEnv, ['--notify-id', SHELL, '--workspace', WS, '--agent', 'claude-cli', '--skill', 'ct-exec', '--workorder', 'T1104', '--cwd', folder3, '--wait-started', '30000'], folder3, 90_000)
      ev(`dispatch --wait-started 30000: exit=${r.code} after ${Math.round((Date.now() - started) / 1000)} s; last line=${JSON.stringify(r.stdout.trimEnd().split(/\r?\n/).at(-1))}; stderr=${JSON.stringify(r.stderr.trim().slice(0, 400))}`)
      expect(r.code).toBe(8)
      expect(r.stdout.trimEnd().split(/\r?\n/).at(-1)).toBe('  started: unconfirmed')
      expect(r.stderr).toContain('create: LAUNCH_UNCONFIRMED')
      const Wk = r.terminalId!
      expect(Wk).toBeTruthy()
      await expect.poll(() => lines(Wk.slice(0, 8), 0, /launch-suspect .*pattern="claude folder trust"/).length, { timeout: 60_000 }).toBeGreaterThan(0)
      ev(lines(Wk.slice(0, 8), 0, /launch-suspect/)[0])
      const saved = (await savedTabs()).find(x => x.id === Wk)
      ev(`worker tab: title=${JSON.stringify(saved?.title)} workorder=${saved?.workorder} workspace=${saved?.workspaceId}`)
      if (await rowOf(win, WS2).evaluate(el => el.classList.contains('active'))) {
        await expect(rowBadge).toContainText('⚠️', { timeout: 15_000 })
        await expect(rowBadge).toHaveAttribute('data-waiting', 'waiting')
        await expect(rowBadge).toHaveAttribute('data-waiting-target', Wk)
        ev(`row ⚠️ title=${JSON.stringify(await rowBadge.getAttribute('title'))}`)
      } else {
        ev('the dispatch switched to the Worker\'s workspace: row ⚠️ not checked from the other workspace')
      }
      await rowOf(win, WS).locator('.workspace-folder').click()
      await expect(rowOf(win, WS)).toHaveClass(/\bactive\b/)
      const workerMark = win.locator('.workspace-container.active .thumbnail .worker-badge[data-workorder="T1104"]')
      await expect(workerMark).toHaveAttribute('data-blocked-reason', 'trust', { timeout: 15_000 })
      ev(`worker badge: text=${JSON.stringify(await workerMark.textContent())} attention=${await workerMark.getAttribute('data-attention')} title=${JSON.stringify(await workerMark.getAttribute('title'))}`)
      expect(await workerMark.getAttribute('title') ?? '').toContain(t('workerTabs.blockedTooltip.trust', { time: '' }).slice(0, 12))
      await win.screenshot({ path: path.join(shotsDir(), 't3-thumbnails.png') }).catch(() => undefined)
    })

    expect(debugLog()).not.toMatch(/batcap\.[A-Za-z0-9_-]{16,}/)
    expect(proxy.attempts.filter(a => /api\.anthropic\.com/.test(a))).toEqual([])
  } finally {
    writeResults('t1104-bug272.json', { underTest: E2E_EXECUTABLE || 'source build', version: versionUnderTest(), cases })
    if (inst) await closeIsolated(inst, log)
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

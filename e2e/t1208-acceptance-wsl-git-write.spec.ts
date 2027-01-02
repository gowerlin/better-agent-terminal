// T1208 (A-69 → automated, D1160): acceptance on the INSTALLED build of
//   A  T1202 (PLAN-081) — the Git panel's "Uncommitted Changes" write operations in a WSL remote window;
//   B  T1205 (BUG-291) — claude's folder trust prompt (the 2.1.354+ wording) detected for a dispatched Worker.
// OPT-IN: skipped unless BAT_E2E_T1208=1.
//
//   $env:BAT_E2E_T1208='1'
//   $env:BAT_E2E_EXECUTABLE='C:/Program Files/BetterAgentTerminal/BetterAgentTerminal.exe'
//   $env:BAT_E2E_EXPECT_VERSION='0.8.5-pre.8'
//   npx playwright test e2e/t1208-acceptance-wsl-git-write.spec.ts
//
// A (WSL, distro Ubuntu-24.04 or BAT_E2E_T1208_DISTRO, already running; this test never starts it):
//   the server is the released server bundle of the SAME version as the installed build — the tarball from
//   `BAT_E2E_T1208_BUNDLE`, else the wizard cache (`<appData>/BetterAgentTerminal/bat-server-bundles/`), else
//   `gh release download server-bundle-v<version>`; its sha256 is checked against the `.sha256` sidecar. It is
//   unpacked to /tmp/bat-e2e-t1208/install and run as a test-only headless bat-server (own port, own data dir,
//   `env -i`, HOME in /tmp, tagged T1208_E2E_TAG). The user's ~/.local/bat-server, systemd units, WSL keep-alive
//   (the profile sets `wslKeepAlive: false`) and profiles are never touched; asserted before / after.
//   The test repo /tmp/bat-e2e-t1208-repo: `git init`, a local user.name / email (no global config change), one
//   base commit, then a modified `a.txt`, untracked `b.txt` and `sub/新 檔.txt`.
//   A1  the isolated instance opens a wsl-linux profile window on the test server, workspace = the repo; Git tab
//       → "Uncommitted Changes": check two files → both staged (`git diff --cached`), uncheck one → one staged;
//       a commit message with CJK and special characters → `git log -1` has it byte for byte, the commit holds only
//       the staged file, `git status` matches the panel.
//   A2  stage the remaining new file, tick "amend" → one commit rewritten (commit count unchanged, the old commit
//       no longer an ancestor of HEAD, the new message, both files in it).
//   A3  paths: only `cwd` is translated — `git:changes` with the window form of the repo
//       (`\\wsl.localhost\<distro>\…`) returns the same entries as the server form; a file path in window form is
//       NOT translated (the host refuses it, nothing is staged).
//   A4  logs: `[git-write]` lines (on the host that runs git: the test server; and the isolated instance's own log)
//       have only the operation, file count, ms and result — no path, no file name, no message.
// B (local): the same isolated installed instance type (own runtime), a temp HOME whose claude config has no trust
//   record (so the user's ~/.claude.json is never read or written), a fake Anthropic API behind a blocking proxy
//   (no model turn can happen). A shell tab declared Tower (`--set-role tower --mode yolo`); the installed helper
//   dispatches a claude Worker to a NEW temp folder → `[agent-command] launch-suspect … pattern="claude folder trust"`,
//   `[attention] … blocked reason=trust`, the Worker thumbnail ⚠️ (`data-blocked-reason="trust"`), `--wait-started`
//   answers `unconfirmed`. The prompt is never answered; the instance is closed right after.
//
// Evidence: `t1208-results.json` + screenshots in `%TEMP%/bat-t1208-shots/<version>-<YYYYMMDD-HHMMSS>/` (T1128).
// Each case PASS / FAIL / SKIP; a test fails at its end on a FAIL. Windows host only.
import { test, expect, type Locator, type Page } from '@playwright/test'
import { createHash, randomBytes } from 'node:crypto'
import { execFile, execFileSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { E2E_EXECUTABLE, REPO_ROOT, closeIsolated, freePort, launchIsolated, run, testLogger, type IsolatedInstance, type Log } from './fixtures/electron-isolation'
import { acceptanceShotsDir } from './fixtures/acceptance-shots'
import { expectedInstalledVersion } from './fixtures/installed-version'
import { startBlockingProxy, startFakeAnthropicApi } from './fixtures/fake-anthropic-api'

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type AnyApi = any

const ENABLED = process.env.BAT_E2E_T1208 === '1'
const RUN_TAG = 't1208'
const RUNTIME_MARK = `e2e-${RUN_TAG}`
const DISTRO = process.env.BAT_E2E_T1208_DISTRO || 'Ubuntu-24.04'
const ROOT = '/tmp/bat-e2e-t1208'
const REPO = '/tmp/bat-e2e-t1208-repo'
const TAG = 'T1208_E2E_TAG=bat-e2e-t1208'
const GH_REPO = 'gowerlin/better-agent-terminal'
/** The helpers under test: the installed ones for an installed build, the repo's otherwise. */
const HELPERS_DIR = E2E_EXECUTABLE ? path.join(path.dirname(E2E_EXECUTABLE), 'resources', 'scripts') : path.join(REPO_ROOT, 'scripts')
const FAKE_KEY = 'sk-t1208-fake-key-not-checked-0000000000'
const INHERITED = /^(ANTHROPIC_|CLAUDE|OPENAI_|CODEX_)/i

const FILE_A = 'a.txt'
const FILE_B = 'b.txt'
const FILE_C = 'sub/新 檔.txt'
/** Markers that must never reach a log (message text and file names). */
const MSG_MARK = 'T1208遠端提交'
const AMEND_MARK = 'T1208改寫提交'
const MESSAGE = `${MSG_MARK}：中文＋特殊字元 'single' "double" \`back\` $HOME \\ | & ; < > * ? ~ 🚀\n\n第二段：%s %n {{x}} 100%`
const AMEND_MESSAGE = `${AMEND_MARK}：修改上一次提交 ✓ "q" $PATH`

const shotsDir = () => acceptanceShotsDir(RUN_TAG)

// ── cases ──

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

async function shot(page: Page, name: string): Promise<string> {
  const file = path.join(shotsDir(), name)
  await page.screenshot({ path: file }).catch(() => undefined)
  return fs.existsSync(file) ? name : `${name} (not written)`
}

// ── Windows processes ──

interface Proc { ProcessId: number; Name: string; CommandLine: string | null }

async function processTable(): Promise<Proc[]> {
  const out = await run('powershell.exe', [
    '-NoProfile', '-NonInteractive', '-Command',
    'Get-CimInstance Win32_Process | Select-Object ProcessId,Name,CommandLine | ConvertTo-Json -Compress',
  ], 60_000)
  return JSON.parse(out) as Proc[]
}

/** The user's own BAT processes: BetterAgentTerminal.exe not started by an e2e runtime. */
function userBatPids(table: Proc[]): number[] {
  return table.filter(p => p.Name.toLowerCase() === 'betteragentterminal.exe' && !(p.CommandLine ?? '').includes('--runtime=e2e-')).map(p => p.ProcessId).sort((a, b) => a - b)
}

function debugLog(userData: string): string[] {
  const dir = path.join(userData, 'Logs')
  if (!fs.existsSync(dir)) return []
  return fs.readdirSync(dir).filter(f => f.startsWith('debug-')).sort()
    .flatMap(f => fs.readFileSync(path.join(dir, f), 'utf8').split(/\r?\n/))
    .filter(l => l !== '')
}

/** The `[<prefix>] …` part of a log line (time and level dropped). */
const tagged = (lines: string[], prefix: string) => lines.filter(l => l.includes(prefix)).map(l => l.slice(l.indexOf(prefix)).slice(0, 240))

// ── WSL ──

/** `bash -c <script> bash <args…>` in the distro (no login profile); never throws. */
async function wsl(script: string, args: string[] = [], timeout = 60_000): Promise<string> {
  return run('wsl.exe', ['-d', DISTRO, '--exec', 'bash', '-c', script, 'bash', ...args], timeout)
    .catch((err: AnyApi) => `ERR ${String(err?.stdout ?? '')}${String(err?.stderr ?? err?.message ?? '')}`)
}

function distroRunning(): boolean {
  if (process.platform !== 'win32') return false
  try {
    const out = execFileSync('wsl.exe', ['-l', '--running', '-q'], { timeout: 15_000, windowsHide: true })
    return out.toString('utf16le').replace(/\0/g, '').split(/\r?\n/).map(s => s.trim()).includes(DISTRO)
  } catch {
    return false
  }
}

/** Hashes / counts / ports only (no home path, no user name). */
const USER_STATE = `
echo "## home"; ls -A "$HOME" | sha256sum | cut -c1-16
echo "## install"; find "$HOME/.local/bat-server" -printf '%P %s %T@\\n' 2>/dev/null | sort | sha256sum | cut -c1-16
echo "## units"; ls -A "$HOME/.config/systemd/user" 2>/dev/null | sha256sum | cut -c1-16
echo "## bat-units"; systemctl --user list-units --all --no-legend 'bat*' 2>&1 | awk '{print $1, $3, $4}'
echo "## bat-server"; systemctl --user show -p MainPID -p ActiveState bat-server 2>&1 | tr '\\n' ' '; echo
echo "## listeners"; ss -tlnH | awk '{print $4}' | sort | tr '\\n' ' '; echo
echo "## tagged"; grep -lsa '${TAG}' /proc/[0-9]*/environ 2>/dev/null | wc -l
echo "## root"; ls -d /tmp/bat-e2e-t1208* 2>/dev/null | wc -l
`
const USER_STATE_KEYS = ['home', 'install', 'units', 'bat-units', 'bat-server', 'tagged', 'root']

function section(text: string, name: string): string {
  const hit = text.split(/^## /m).find(p => p.startsWith(`${name}\n`))
  return hit ? hit.slice(name.length + 1).trim() : ''
}

const sha256File = (file: string) => createHash('sha256').update(fs.readFileSync(file)).digest('hex')

/** The released linux-x64 server bundle of `version`: env → wizard cache → `gh release download`; sha256 checked. */
function serverBundle(version: string, tmp: string, log: Log): { tarball: string; source: string; sha256: string } {
  const name = `bat-server-linux-x64-v${version}.tar.gz`
  const verify = (tarball: string, source: string) => {
    const sidecar = `${tarball}.sha256`
    const actual = sha256File(tarball)
    const expected = fs.existsSync(sidecar) ? (/[0-9a-f]{64}/i.exec(fs.readFileSync(sidecar, 'utf8'))?.[0] ?? '').toLowerCase() : ''
    log(`server bundle ${name} from ${source}: sha256 ${actual.slice(0, 16)}…, sidecar ${expected ? (expected === actual ? 'matches' : `MISMATCH (${expected.slice(0, 16)}…)`) : 'absent'}`)
    if (expected && expected !== actual) throw new Error(`sha256 mismatch for ${name} (${source})`)
    return { tarball, source: `${source}${expected ? ' (sha256 = sidecar)' : ' (no sidecar)'}`, sha256: actual }
  }
  const pinned = process.env.BAT_E2E_T1208_BUNDLE
  if (pinned) {
    if (path.basename(pinned) !== name) throw new Error(`BAT_E2E_T1208_BUNDLE is not ${name}`)
    return verify(pinned, 'BAT_E2E_T1208_BUNDLE')
  }
  const appData = process.env.APPDATA || path.join(os.homedir(), 'AppData', 'Roaming')
  const cached = path.join(appData, 'BetterAgentTerminal', 'bat-server-bundles', name)
  if (fs.existsSync(cached) && fs.existsSync(`${cached}.sha256`)) return verify(cached, 'wizard cache')
  const dir = path.join(tmp, 'bundle')
  fs.mkdirSync(dir, { recursive: true })
  execFileSync('gh', ['release', 'download', `server-bundle-v${version}`, '-R', GH_REPO, '-p', `${name}*`, '-D', dir, '--clobber'], { timeout: 600_000, windowsHide: true })
  return verify(path.join(dir, name), `GitHub Release server-bundle-v${version}`)
}

async function installBundle(tarball: string): Promise<string> {
  const linux = (await wsl('wslpath -u "$1"', [tarball])).trim()
  return wsl(`set -e
R=${ROOT}; mkdir -p $R/srv/data $R/srv/home
tar -xzf "$1" -C $R
mv $R/staging $R/install
[ -x $R/install/bin/node ] || { echo NO-NODE; exit 3; }
grep -q "git:commit" $R/install/electron/remote/*.js && echo "git write handlers present"
echo "bundle version $(sed -n 's/.*"version": *"\\([^"]*\\)".*/\\1/p' $R/install/package.json)"`, [linux], 300_000)
}

async function startServer(port: number, token: string): Promise<string> {
  return wsl(`R=${ROOT}; D=$R/srv; cd $D || exit 3
setsid nohup env -i HOME=$D/home PATH=/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin SHELL=/bin/bash LANG=C.UTF-8 TERM=xterm-256color ${TAG} \\
  $R/install/bin/node $R/install/bin/bat-server.mjs --data-dir $D/data --port "$1" --bind-interface localhost --token "$2" >>$D/server.log 2>&1 </dev/null &
echo $! > $D/server.pid
for i in $(seq 1 60); do ss -tlnH | grep -q "127.0.0.1:$1 " && { echo listening; exit 0; }; sleep 0.5; done
echo not-listening; tail -20 $D/server.log`, [String(port), token], 60_000)
}

async function stopServer(): Promise<string> {
  return wsl(`D=${ROOT}/srv; [ -f $D/server.pid ] || { echo no-pid; exit 0; }
P=$(cat $D/server.pid); kill $P 2>/dev/null
for i in $(seq 1 40); do kill -0 $P 2>/dev/null || { echo stopped; exit 0; }; sleep 0.25; done
kill -9 $P 2>/dev/null; echo killed`)
}

/** Every process left with the tag: SIGTERM, then SIGKILL; then ROOT and REPO. */
async function cleanupWsl(): Promise<string> {
  return wsl(`R=${ROOT}
tagged() { grep -lsa '${TAG}' /proc/[0-9]*/environ 2>/dev/null | sed 's#/proc/\\([0-9]*\\)/environ#\\1#' | grep -vx "$$"; }
P=$(tagged); echo "tagged before: $(echo $P | wc -w)"
[ -n "$P" ] && kill $P 2>/dev/null; sleep 1
P=$(tagged); [ -n "$P" ] && { echo "SIGKILL $(echo $P | wc -w)"; kill -9 $P 2>/dev/null; sleep 0.5; }
echo "tagged after: $(tagged | wc -w)"
underRoot() { for d in /proc/[0-9]*; do case "$(readlink $d/exe 2>/dev/null)" in "$R"/*) echo \${d#/proc/};; esac; done; }
P=$(underRoot); [ -n "$P" ] && { echo "running from ${ROOT} (untagged): $(echo $P | wc -w), SIGKILL"; kill -9 $P 2>/dev/null; sleep 0.5; }
rm -rf ${ROOT} ${REPO} && echo "removed ${ROOT} ${REPO}"; ls -d /tmp/bat-e2e-t1208* 2>/dev/null | wc -l`)
}

async function makeRepo(): Promise<string> {
  return wsl(`set -e; G=${REPO}; mkdir -p "$G/sub"; cd "$G"
git init -q -b main
git config user.name 'T1208 e2e'; git config user.email 't1208@example.invalid'; git config core.quotepath false
printf 'one\\n' > ${FILE_A}; git add ${FILE_A}; git commit -q -m 'T1208 base'
printf 'two\\n' >> ${FILE_A}
printf 'b\\n' > ${FILE_B}
printf 'new\\n' > '${FILE_C}'
echo "repo ready: $(git rev-list --count HEAD) commit, $(git status --porcelain -uall | wc -l) changes"`)
}

/** `git <args…>` in the test repo (WSL, as the user); stdout decoded from base64 so CJK / NUL survive. */
async function gitIn(args: string[]): Promise<string> {
  const out = (await wsl(`cd "$1" || exit 3; shift; git "$@" | base64 -w0`, [REPO, ...args])).trim()
  if (out.startsWith('ERR')) throw new Error(`git ${args.join(' ')}: ${out.slice(0, 300)}`)
  return Buffer.from(out, 'base64').toString('utf8')
}
const nulList = (s: string) => s.split('\0').filter(Boolean).sort()
const cachedNames = async () => nulList(await gitIn(['diff', '--cached', '--name-only', '-z']))
const headNames = async () => nulList(await gitIn(['show', '--name-only', '-z', '--format=', 'HEAD']))
/** `git status --porcelain=v1 -z -uall` → `XY path` rows, sorted. */
async function statusRows(): Promise<string[]> {
  return nulList(await gitIn(['status', '--porcelain=v1', '-z', '-uall']))
}

const certFingerprintSed = `sed -n 's/^.*"fingerprint"[[:space:]]*:[[:space:]]*"\\([0-9A-Fa-f:]*\\)".*$/\\1/p'`

// ── UI ──

const connectedOf = (page: Page) => page.evaluate(async () => ((await (window as AnyApi).electronAPI.remote.clientStatus()) as { connected: boolean }).connected)

/** The working-changes column as shown: staged (checked) / unstaged paths, sorted; `busy` while any checkbox is disabled. */
async function uiChanges(page: Page): Promise<{ staged: string[]; unstaged: string[]; busy: boolean; note: string }> {
  return page.evaluate(() => {
    const rows = Array.from(document.querySelectorAll('.git-working-changes .git-change-item'))
    const staged: string[] = []
    const unstaged: string[] = []
    let busy = false
    for (const row of rows) {
      const box = row.querySelector('input.git-change-checkbox') as HTMLInputElement | null
      const name = (row.querySelector('.git-file-name') as HTMLElement | null)?.title ?? ''
      if (!box) continue
      if (box.disabled) busy = true
      ;(box.checked ? staged : unstaged).push(name)
    }
    const note = (document.querySelector('.git-working-changes .git-write-note')?.textContent ?? '').trim()
    return { staged: staged.sort(), unstaged: unstaged.sort(), busy, note }
  })
}

const rowOf = (page: Page, file: string): Locator => page.locator('.git-working-changes .git-change-item')
  .filter({ has: page.locator(`.git-file-name[title=${JSON.stringify(file)}]`) }).first()

async function expectUi(page: Page, staged: string[], unstaged: string[]): Promise<void> {
  await expect.poll(async () => {
    const ui = await uiChanges(page)
    return ui.busy ? 'busy' : JSON.stringify({ staged: ui.staged, unstaged: ui.unstaged })
  }, { timeout: 30_000 }).toBe(JSON.stringify({ staged: [...staged].sort(), unstaged: [...unstaged].sort() }))
}

async function toggle(page: Page, file: string): Promise<void> {
  const box = rowOf(page, file).locator('input.git-change-checkbox')
  await expect(box).toBeEnabled({ timeout: 30_000 })
  await box.click()
}

// ── helpers (the installed ones) ──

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

async function withoutInheritedAgentEnv<T>(fn: () => Promise<T>): Promise<T> {
  const saved: Record<string, string> = {}
  for (const [k, v] of Object.entries(process.env)) if (INHERITED.test(k) && v !== undefined) { saved[k] = v; delete process.env[k] }
  try { return await fn() } finally { Object.assign(process.env, saved) }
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

async function screenOf(page: Page, id: string): Promise<string[]> {
  return page.evaluate(({ id, src }) => {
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

// ── suite ──

test.skip(!ENABLED, 'opt-in: set BAT_E2E_T1208=1 (T1208)')
test.skip(process.platform !== 'win32', 'Windows host only')

let userBatBefore: number[] = []

test.beforeAll(async () => {
  fs.mkdirSync(shotsDir(), { recursive: true })
  userBatBefore = userBatPids(await processTable())
})

test.afterAll(async () => {
  const log = (m: string) => console.log(`[t1208] ${m}`)
  const table = await processTable()
  const userBatAfter = userBatPids(table)
  const stillRunning = userBatBefore.filter(p => userBatAfter.includes(p))
  log(`the user's BAT processes: ${userBatBefore.length} before, ${stillRunning.length} of them still running after${stillRunning.length === userBatBefore.length ? ' (untouched)' : ' — SOME ENDED'}`)
  const ours = table.filter(p => (p.CommandLine ?? '').includes(RUNTIME_MARK))
  log(`processes with --runtime=${RUNTIME_MARK}*: ${ours.length}`)
  const appData = process.env.APPDATA || path.join(os.homedir(), 'AppData', 'Roaming')
  const dirs = fs.readdirSync(appData).filter(n => n.toLowerCase().includes(RUN_TAG))
  log(`*${RUN_TAG}* directories under <appData>: ${dirs.length}${dirs.length ? ` ${JSON.stringify(dirs)}` : ''}`)
  // the work dirs (`bat-t1208-a-*` / `bat-t1208-b-*`); `bat-t1208-shots` is the evidence kept for the Tower
  const temps = fs.readdirSync(os.tmpdir()).filter(n => /^bat-t1208-[ab]-/i.test(n) || n.toLowerCase().startsWith(`bat-e2e-${RUN_TAG}`))
  log(`<temp>/bat-${RUN_TAG}-* work dirs left: ${temps.length}`)
  const file = path.join(shotsDir(), 't1208-results.json')
  let earlier: CaseResult[] = []
  try { earlier = (JSON.parse(fs.readFileSync(file, 'utf8')) as { cases?: CaseResult[] }).cases ?? [] } catch { /* first worker */ }
  const results = {
    underTest: E2E_EXECUTABLE ? 'installed' : 'source build',
    userBat: { before: userBatBefore.length, stillRunning: stillRunning.length },
    leftovers: { processes: ours.length, appDataDirs: dirs, tempDirs: temps.length },
    cases: [...earlier, ...allCases],
  }
  try { fs.writeFileSync(file, JSON.stringify(results, null, 2)) } catch { /* evidence only */ }
  for (const c of allCases) log(`${c.id}: ${c.verdict}${c.error ? ` — ${c.error}` : ''}`)
  expect(stillRunning.length, "the user's BAT processes are untouched").toBe(userBatBefore.length)
  expect(ours.length, `no ${RUNTIME_MARK} process left`).toBe(0)
  expect(dirs, `no *${RUN_TAG}* runtime directory left`).toEqual([])
})

test('T1208 A: WSL remote window — Git panel stage → unstage → commit → amend (T1202); paths and logs', async () => {
  test.skip(!distroRunning(), `WSL distro ${DISTRO} is not running (this test never starts it)`)
  test.setTimeout(900_000)
  const log = testLogger('t1208-a')
  const { cases, ev, runCase } = caseRecorder(log)
  const expected = expectedInstalledVersion(E2E_EXECUTABLE)
  log(`under test: ${E2E_EXECUTABLE ? 'installed build' : 'source build'}; expected version ${expected.version ?? 'none'} (${expected.source})`)
  expect(expected.version, 'the version under test (BAT_E2E_EXPECT_VERSION or the installed resources/package.json)').not.toBeNull()
  const version = expected.version!

  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), `bat-${RUN_TAG}-a-`))
  const before = await wsl(USER_STATE)
  log(`WSL before: ${before.replace(/\n/g, ' | ')}`)
  expect(section(before, 'root'), `/tmp/bat-e2e-t1208* already exists: a previous run did not clean up`).toBe('0')

  const token = `t1208-${randomBytes(18).toString('base64url')}`
  let port = 0
  let inst: IsolatedInstance | undefined
  try {
    const bundle = serverBundle(version, tmp, log)
    const installed = await installBundle(bundle.tarball)
    log(`install: ${installed.replace(/\n/g, ' | ')}`)
    expect(installed).toContain('git write handlers present')
    expect(installed).toContain(`bundle version ${version}`)
    const repo = await makeRepo()
    log(repo.trim())
    expect(repo).toContain('repo ready: 1 commit, 3 changes')
    port = await freePort()
    const started = await startServer(port, token)
    log(`test server on 127.0.0.1:${port}: ${started.trim().replace(/\n/g, ' | ')}`)
    expect(started).toContain('listening')
    const fp = (await wsl(`${certFingerprintSed} ${ROOT}/srv/data/server-cert.json`)).trim()
    expect(fp).toMatch(/^[0-9A-F:]{95}$/i)

    inst = await launchIsolated(`${RUN_TAG}-a`, log)
    const { app, win, userData } = inst
    const actualVersion = await app.evaluate(({ app: a }) => a.getVersion())
    log(`app.getVersion() = ${actualVersion}; expected ${version}`)
    expect(actualVersion).toBe(version)
    await expect.poll(async () => (await win.evaluate(async () => (window as AnyApi).electronAPI.workspace.load())) !== null, { timeout: 30_000 }).toBe(true)

    // the wsl-linux profile → its own window on the test server (no keep-alive)
    const profileId = await win.evaluate(async ({ p, t, f, d }) => {
      const api = (window as AnyApi).electronAPI
      const created = await api.profile.create('e2e-t1208 WSL', { type: 'remote', remoteHost: '127.0.0.1', remotePort: p, remoteToken: t, remoteFingerprint: f })
      await api.profile.update(created.id, { targetOS: 'wsl-linux', wslDistro: d, wslKeepAlive: false })
      return created.id as string
    }, { p: port, t: token, f: fp, d: DISTRO })
    const opened = await win.evaluate(async (id) => (window as AnyApi).electronAPI.app.openNewInstance(id), profileId) as { windowIds?: string[]; error?: string }
    log(`openNewInstance → ${JSON.stringify(opened)}`)
    expect(opened.error).toBeUndefined()
    const needle = `windowId=${encodeURIComponent(opened.windowIds![0])}`
    let found: Page | undefined
    await expect.poll(() => (found = app.windows().find(p => p.url().includes(needle))) !== undefined, { timeout: 30_000 }).toBe(true)
    const page = found!
    await page.waitForLoadState('domcontentloaded')
    await expect.poll(() => connectedOf(page), { timeout: 60_000 }).toBe(true)
    const WS = 'e2e-t1208-wsl-repo'
    expect(await page.evaluate(async (data) => (window as AnyApi).electronAPI.workspace.save(data), JSON.stringify({
      workspaces: [{ id: WS, name: WS, folderPath: REPO, createdAt: Date.now() }],
      activeWorkspaceId: WS, activeGroup: null,
      terminals: [{ id: 'e2e-t1208-wsl-shell', workspaceId: WS, type: 'terminal', title: 'T1208 WSL shell', cwd: REPO }],
      activeTerminalId: 'e2e-t1208-wsl-shell',
    }))).toBe(true)
    await page.reload()
    await page.waitForLoadState('domcontentloaded')
    await expect.poll(() => connectedOf(page), { timeout: 60_000 }).toBe(true)
    await expect(page.locator('.workspace-item.active', { hasText: WS })).toHaveCount(1, { timeout: 30_000 })
    const where = (await page.evaluate(async () => (window as AnyApi).electronAPI.remote.clientStatus())) as Record<string, unknown>
    log(`remote window connected: ${JSON.stringify({ connected: where.connected, host: where.host, port: where.port })}`)

    // Git tab → "Uncommitted Changes"
    await page.locator('.workspace-container.active .workspace-tab-btn').filter({ hasText: /^\s*Git\s*$/ }).first().click()
    const working = page.locator('.git-commit-item').filter({ has: page.locator('.git-uncommitted-badge') }).first()
    await expect(working).toBeVisible({ timeout: 30_000 })
    await working.click()
    await expect(page.locator('.git-working-changes .git-change-group-header')).toHaveCount(2, { timeout: 30_000 })
    await expectUi(page, [], [FILE_A, FILE_B, FILE_C])
    const firstUi = await uiChanges(page)
    log(`working changes shown: ${JSON.stringify(firstUi)}`)
    let firstCommit = ''
    let countAfterCommit = 0

    await runCase('A1', async () => {
      ev(`server: released bundle ${bundle.source}, v${version}, on 127.0.0.1:<port> (data dir /tmp/bat-e2e-t1208/srv); window: wsl-linux profile (${DISTRO}, wslKeepAlive false), connected; screenshot ${await shot(page, 'a0-working-changes.png')}`)
      expect(firstUi.note, 'the write channels are there (not the read-only fallback)').toBe('')
      await toggle(page, FILE_A)
      await expectUi(page, [FILE_A], [FILE_B, FILE_C])
      await toggle(page, FILE_C)
      await expectUi(page, [FILE_A, FILE_C], [FILE_B])
      const cached2 = await cachedNames()
      ev(`checked ${FILE_A} + ${FILE_C} → panel staged ${JSON.stringify((await uiChanges(page)).staged)}; WSL \`git diff --cached --name-only\` ${JSON.stringify(cached2)}`)
      expect(cached2).toEqual([FILE_A, FILE_C].sort())
      await toggle(page, FILE_C)
      await expectUi(page, [FILE_A], [FILE_B, FILE_C])
      const cached1 = await cachedNames()
      ev(`unchecked ${FILE_C} → panel staged ${JSON.stringify((await uiChanges(page)).staged)}; \`git diff --cached\` ${JSON.stringify(cached1)}; screenshot ${await shot(page, 'a1-staged-one.png')}`)
      expect(cached1).toEqual([FILE_A])

      const input = page.locator('.git-working-changes .git-commit-input')
      await input.fill(MESSAGE)
      const button = page.locator('.git-working-changes .git-commit-btn')
      await expect(button).toBeEnabled()
      await button.click()
      const notice = page.locator('.git-working-changes .git-write-notice')
      await expect(notice).toBeVisible({ timeout: 60_000 })
      const noticeText = (await notice.textContent()) ?? ''
      const shown = /[0-9a-f]{7,40}/.exec(noticeText)?.[0] ?? ''
      await expectUi(page, [], [FILE_B, FILE_C])
      firstCommit = (await gitIn(['rev-parse', 'HEAD'])).trim()
      const body = await gitIn(['log', '-1', '--format=%B'])
      countAfterCommit = Number((await gitIn(['rev-list', '--count', 'HEAD'])).trim())
      const inCommit = await headNames()
      const status = await statusRows()
      ev(`commit: notice ${JSON.stringify(noticeText.replace(/[0-9a-f]{7,40}/, '<hash>'))}, hash shown ${shown.length} chars = HEAD prefix ${firstCommit.startsWith(shown) && shown.length >= 7}; commits ${countAfterCommit}; files in the commit ${JSON.stringify(inCommit)}; message byte-equal ${body.replace(/\n+$/, '') === MESSAGE} (${Buffer.byteLength(MESSAGE)} bytes, CJK + ' " \` $ \\ | & ; < > * ? ~ emoji + a blank line); \`git status\` ${JSON.stringify(status)}; panel ${JSON.stringify(await uiChanges(page))}`)
      expect(shown.length).toBeGreaterThanOrEqual(7)
      expect(firstCommit.startsWith(shown)).toBe(true)
      expect(body.replace(/\n+$/, '')).toBe(MESSAGE)
      expect(countAfterCommit).toBe(2)
      expect(inCommit).toEqual([FILE_A])
      expect(status).toEqual([`?? ${FILE_B}`, `?? ${FILE_C}`].sort())
      await expect(input).toHaveValue('')
      const topMessage = (await page.locator('.git-commit-item:not(:has(.git-uncommitted-badge)) .git-commit-message').first().textContent()) ?? ''
      ev(`commit list top: ${JSON.stringify(topMessage.includes(MSG_MARK) ? `<first line of the message>` : topMessage.slice(0, 40))}; screenshot ${await shot(page, 'a2-committed.png')}`)
      expect(topMessage).toContain(MESSAGE.split('\n')[0])
    })

    await runCase('A2', async () => {
      expect(firstCommit, 'A1 made the first commit').not.toBe('')
      await toggle(page, FILE_B)
      await expectUi(page, [FILE_B], [FILE_C])
      const amend = page.locator('.git-working-changes .git-commit-amend input[type="checkbox"]')
      await amend.check()
      await page.locator('.git-working-changes .git-commit-input').fill(AMEND_MESSAGE)
      await page.locator('.git-working-changes .git-commit-btn').click()
      const notice = page.locator('.git-working-changes .git-write-notice')
      await expect(notice).toBeVisible({ timeout: 60_000 })
      await expectUi(page, [], [FILE_C])
      const head = (await gitIn(['rev-parse', 'HEAD'])).trim()
      const count = Number((await gitIn(['rev-list', '--count', 'HEAD'])).trim())
      const ancestor = (await wsl(`cd "$1" && git merge-base --is-ancestor "$2" HEAD && echo yes || echo no`, [REPO, firstCommit])).trim()
      const parentIsBase = (await gitIn(['log', '-1', '--format=%s', 'HEAD~1'])).trim()
      const body = await gitIn(['log', '-1', '--format=%B'])
      const inCommit = await headNames()
      const status = await statusRows()
      ev(`amend: commits ${countAfterCommit} → ${count}; HEAD changed ${head !== firstCommit}; the first commit still an ancestor of HEAD: ${ancestor}; parent = base commit ${parentIsBase === 'T1208 base'}; message = the amend message ${body.replace(/\n+$/, '') === AMEND_MESSAGE}; files ${JSON.stringify(inCommit)}; \`git status\` ${JSON.stringify(status)}; amend box cleared ${!(await amend.isChecked())}; screenshot ${await shot(page, 'a3-amended.png')}`)
      expect(count).toBe(countAfterCommit)
      expect(head).not.toBe(firstCommit)
      expect(ancestor).toBe('no')
      expect(parentIsBase).toBe('T1208 base')
      expect(body.replace(/\n+$/, '')).toBe(AMEND_MESSAGE)
      expect(inCommit).toEqual([FILE_A, FILE_B].sort())
      expect(status).toEqual([`?? ${FILE_C}`])
      expect(await amend.isChecked()).toBe(false)
    })

    await runCase('A3', async () => {
      const unc = `\\\\wsl.localhost\\${DISTRO}${REPO.replace(/\//g, '\\')}`
      const serverForm = await page.evaluate((cwd) => (window as AnyApi).electronAPI.git.getChanges(cwd), REPO) as { ok: boolean; entries?: Array<{ path: string; x: string; y: string }> }
      const windowForm = await page.evaluate((cwd) => (window as AnyApi).electronAPI.git.getChanges(cwd), unc) as { ok: boolean; entries?: Array<{ path: string; x: string; y: string }>; code?: string }
      const norm = (r: { entries?: Array<{ path: string; x: string; y: string }> }) => JSON.stringify((r.entries ?? []).map(e => `${e.x}${e.y} ${e.path}`).sort())
      ev(`git:changes cwd in server form → ok ${serverForm.ok} ${norm(serverForm)}; cwd in window form (\\\\wsl.localhost\\<distro>\\…) → ok ${windowForm.ok} ${norm(windowForm)} (same ${norm(serverForm) === norm(windowForm)})`)
      expect(serverForm.ok).toBe(true)
      expect(windowForm.ok, `window-form cwd translated (code ${windowForm.code ?? ''})`).toBe(true)
      expect(norm(windowForm)).toBe(norm(serverForm))
      // a file path in window form is not translated: the host gets it as is and stages nothing
      const before = await cachedNames()
      const stage = await page.evaluate(({ cwd, file }) => (window as AnyApi).electronAPI.git.stage(cwd, [file]), { cwd: REPO, file: `${unc}\\sub\\${path.posix.basename(FILE_C)}` }) as { ok: boolean; code?: string; gitErrorCode?: string }
      const after = await cachedNames()
      ev(`git:stage with a window-form file path → ok ${stage.ok} code ${stage.code ?? ''} ${stage.gitErrorCode ?? ''}; staged before ${JSON.stringify(before)} after ${JSON.stringify(after)} (only cwd is translated, file paths stay repo-relative)`)
      expect(stage.ok).toBe(false)
      expect(after).toEqual(before)
      await page.locator('.git-refresh-btn').first().click().catch(() => undefined)
    })

    await runCase('A4', async () => {
      // grep inside WSL (the whole server log can be larger than execFile's stdout buffer)
      const serverFiles = (await wsl(`cd ${ROOT}/srv && ls server.log data/Logs 2>/dev/null | tr '\\n' ' '; true`)).trim()
      const serverLines = tagged((await wsl(`grep -rha --text '\\[git-write\\]' ${ROOT}/srv/server.log ${ROOT}/srv/data/Logs 2>/dev/null; true`)).replace(/\r/g, '').split('\n'), '[git-write]')
      const serverLeak = (m: string) => wsl(`grep -rlaF --text -- "$1" ${ROOT}/srv/server.log ${ROOT}/srv/data/Logs 2>/dev/null | wc -l`, [m]).then(s => Number(s.trim()) > 0)
      const counts = (await wsl(`wc -l < ${ROOT}/srv/server.log; grep -ca 'git-write' ${ROOT}/srv/server.log; true`)).trim().replace(/\s+/g, ' ')
      ev(`server log files: ${serverFiles}; server.log lines / lines with "git-write": ${counts}`)
      const localLines = tagged(debugLog(userData), '[git-write]')
      ev(`[git-write] lines: test server ${serverLines.length} ${JSON.stringify(serverLines.slice(0, 12))}; isolated instance ${localLines.length} ${JSON.stringify(localLines.slice(0, 6))}`)
      expect(serverLines.length, 'the host that ran git logged its operations').toBeGreaterThan(0)
      const shape = /^\[git-write\] (changes|stage|unstage|commit) files=\d+ \d+ms [A-Za-z_]+$/
      const forbidden = [REPO, 'bat-e2e-t1208', FILE_A, FILE_B, '新 檔', MSG_MARK, AMEND_MARK, '$HOME']
      for (const l of [...serverLines, ...localLines]) {
        expect(l, 'only op, files, ms, result').toMatch(shape)
        for (const f of forbidden) expect(l.includes(f), `"${f}" in a [git-write] line`).toBe(false)
      }
      for (const op of ['stage', 'unstage', 'commit']) expect(serverLines.some(l => l.startsWith(`[git-write] ${op} `)), `a ${op} line`).toBe(true)
      const local = debugLog(userData).join('\n')
      const leaks: string[] = []
      for (const m of [MSG_MARK, AMEND_MARK, '新 檔']) if (local.includes(m) || await serverLeak(m)) leaks.push(m)
      ev(`commit messages / CJK file name anywhere in the isolated instance log or the server log: ${JSON.stringify(leaks)}; token in the instance log ${local.includes(token)}`)
      expect(leaks).toEqual([])
      expect(local.includes(token)).toBe(false)
    })
  } finally {
    if (inst) await closeIsolated(inst, log).catch(e => log(`closeIsolated: ${String(e)}`))
    log(`WSL stop: server ${(await stopServer()).trim()}`)
    log(`WSL cleanup: ${(await cleanupWsl()).trim().replace(/\n/g, ' | ')}`)
    fs.rmSync(tmp, { recursive: true, force: true, maxRetries: 20, retryDelay: 200 })
    log(`Windows temp removed: ${!fs.existsSync(tmp)}`)
    const after = await wsl(USER_STATE)
    const compare: Record<string, string> = {}
    for (const key of USER_STATE_KEYS) compare[key] = section(before, key) === section(after, key) ? 'same' : `before ${JSON.stringify(section(before, key))} after ${JSON.stringify(section(after, key))}`
    const listeners = section(after, 'listeners').split(' ')
    compare.port = port && listeners.includes(`127.0.0.1:${port}`) ? `a listener left on the test port` : 'closed'
    log(`WSL user environment after: ${JSON.stringify(compare)}`)
    allCases.push({ id: 'A-env', verdict: Object.entries(compare).every(([k, v]) => v === (k === 'port' ? 'closed' : 'same')) ? 'PASS' : 'FAIL', ms: 0, evidence: [JSON.stringify(compare)] })
    cases.push(allCases.at(-1)!)
  }
  expect(cases.filter(c => c.verdict === 'FAIL').map(c => c.id)).toEqual([])
})

test('T1208 B: BUG-291 — a claude Worker dispatched to a new folder stops at the 2.1.354+ trust prompt: launch-suspect + ⚠️ trust', async () => {
  test.setTimeout(300_000)
  const log = testLogger('t1208-b')
  const { cases, ev, runCase } = caseRecorder(log)
  const WS = 'e2e-t1208-trust'
  const SHELL = 'e2e-t1208-tower'
  const ORDER = 'T9208'
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), `bat-${RUN_TAG}-b-`))
  const folder = path.join(tmp, 'ws')
  // a new folder inside the landing workspace (no "cwd is not under the workspace" warning); claude never trusted it
  const fresh = path.join(folder, `fresh-${Date.now()}`)
  for (const dir of [folder, fresh]) fs.mkdirSync(dir, { recursive: true })
  // a temp home whose claude config skips first-run setup and trusts no folder
  const home = path.join(tmp, 'home')
  for (const dir of [['AppData', 'Roaming'], ['AppData', 'Local'], ['Documents']]) fs.mkdirSync(path.join(home, ...dir), { recursive: true })
  fs.writeFileSync(path.join(home, '.claude.json'), JSON.stringify({
    hasCompletedOnboarding: true, theme: 'dark', numStartups: 5, hasSeenAutoDefaultNudge: true,
    customApiKeyResponses: { approved: [FAKE_KEY.slice(-20)], rejected: [] }, projects: {},
  }))
  fs.mkdirSync(path.join(home, '.claude'), { recursive: true })
  fs.writeFileSync(path.join(home, '.claude', 'settings.json'), JSON.stringify({ permissions: { defaultMode: 'default' } }))
  const fake = await startFakeAnthropicApi({})
  const proxy = await startBlockingProxy()
  const env: Record<string, string> = {
    ANTHROPIC_BASE_URL: fake.baseUrl, ANTHROPIC_API_KEY: FAKE_KEY,
    CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC: '1', CLAUDE_CODE_DISABLE_OFFICIAL_MARKETPLACE_AUTOINSTALL: '1',
    USERPROFILE: home, HOME: home, HTTPS_PROXY: proxy.url, HTTP_PROXY: proxy.url, NO_PROXY: '127.0.0.1,localhost',
  }
  const expected = expectedInstalledVersion(E2E_EXECUTABLE)
  let inst: IsolatedInstance | undefined
  try {
    inst = await withoutInheritedAgentEnv(() => launchIsolated(`${RUN_TAG}-b`, log, { env }))
    const { app, win, userData, remotePort } = inst
    const actualVersion = await app.evaluate(({ app: a }) => a.getVersion())
    log(`app.getVersion() = ${actualVersion}; expected ${expected.version ?? 'none'} (${expected.source}); helpers ${E2E_EXECUTABLE ? 'installed resources/scripts' : 'repo scripts'}`)
    if (expected.version) expect(actualVersion).toBe(expected.version)
    await expect.poll(async () => (await win.evaluate(async () => (window as AnyApi).electronAPI.workspace.load())) !== null, { timeout: 30_000 }).toBe(true)
    expect(await win.evaluate(async (data) => (window as AnyApi).electronAPI.workspace.save(data), JSON.stringify({
      workspaces: [{ id: WS, name: WS, folderPath: folder, createdAt: Date.now() }],
      activeWorkspaceId: WS, activeGroup: null,
      terminals: [{ id: SHELL, workspaceId: WS, type: 'terminal', title: 'T1208 Tower', cwd: folder }],
      activeTerminalId: SHELL,
    }))).toBe(true)
    await win.reload()
    await win.waitForLoadState('domcontentloaded')
    await expect.poll(async () => win.evaluate((tid) => (window as AnyApi).electronAPI.pty.getCwd(tid), SHELL), { timeout: 30_000 }).not.toBeNull()

    await expect.poll(() => fs.existsSync(path.join(userData, 'server-token.json')), { timeout: 30_000 }).toBe(true)
    const record = JSON.parse(fs.readFileSync(path.join(userData, 'server-token.json'), 'utf8'))
    const token: string = record.encrypted
      ? await app.evaluate(async ({ safeStorage }, data) => (await safeStorage.decryptStringAsync(Buffer.from(data, 'base64'))).result, record.data as string)
      : record.data
    const helperEnv: NodeJS.ProcessEnv = {}
    for (const [k, v] of Object.entries(process.env)) if (!k.startsWith('BAT_') && !k.startsWith('CT_') && !INHERITED.test(k)) helperEnv[k] = v
    Object.assign(helperEnv, {
      BAT_REMOTE_PORT: String(remotePort), BAT_REMOTE_TOKEN: token,
      BAT_SERVER_CERT_PATH: path.join(userData, 'server-cert.json'), BAT_HELPER_LOG_DIR: path.join(tmp, 'helper-logs'), BAT_USER_DATA: tmp,
    })

    await runCase('B', async () => {
      const version = await runHelper('bat-terminal.mjs', helperEnv, ['--version'], tmp)
      ev(`helper under test: ${E2E_EXECUTABLE ? 'installed' : 'repo'} bat-terminal.mjs --version → ${version.stdout.trim()} (exit ${version.code})`)
      const declared = await runHelper('bat-terminal.mjs', helperEnv, ['--set-role', 'tower', '--terminal-id', SHELL, '--mode', 'yolo'], folder)
      ev(`--set-role tower --terminal-id <shell> --mode yolo → exit ${declared.code}`)
      expect(declared.code, declared.stderr).toBe(0)
      const started = Date.now()
      const r = await runHelper('bat-terminal.mjs', helperEnv, ['--notify-id', SHELL, '--workspace', WS, '--agent', 'claude-cli', '--skill', 'ct-exec', '--workorder', ORDER, '--cwd', fresh, '--wait-started', '30000'], fresh, 90_000)
      ev(`dispatch claude Worker ${ORDER} to a new temp folder, --wait-started 30000 → exit ${r.code} after ${Math.round((Date.now() - started) / 1000)} s; last line ${JSON.stringify(r.stdout.trimEnd().split(/\r?\n/).at(-1))}; stderr ${JSON.stringify(r.stderr.trim().slice(0, 200))}`)
      const W = r.terminalId
      expect(W, 'the Worker tab was created').toBeTruthy()
      const W8 = W!.slice(0, 8)
      const lines = (re: RegExp) => debugLog(userData).filter(l => l.includes(W8) && re.test(l)).map(l => l.replace(/^.*?(\[(agent-command|attention|agent-start|claude-trust)\])/, '$1').slice(0, 240))
      await expect.poll(() => lines(/launch-suspect .*pattern="claude folder trust"/).length, { timeout: 60_000 }).toBeGreaterThan(0)
      ev(`log: ${lines(/launch-suspect/)[0]}`)
      await expect.poll(() => lines(/\[attention\].*blocked reason=trust/).length, { timeout: 30_000 }).toBeGreaterThan(0)
      ev(`log: ${lines(/\[attention\].*blocked reason=trust/)[0]}`)
      expect(r.code, '--wait-started: unconfirmed').toBe(8)
      expect(r.stdout.trimEnd().split(/\r?\n/).at(-1)).toBe('  started: unconfirmed')
      const badge = win.locator(`.workspace-container.active .thumbnail .worker-badge[data-workorder="${ORDER}"]`)
      await expect(badge).toHaveAttribute('data-blocked-reason', 'trust', { timeout: 20_000 })
      ev(`Worker thumbnail: text ${JSON.stringify(await badge.textContent())}, data-blocked-reason ${await badge.getAttribute('data-blocked-reason')}, title ${JSON.stringify(await badge.getAttribute('title'))}; screenshot ${await shot(win, 'b1-worker-trust.png')}`)
      const screen = (await screenOf(win, W!)).join('\n')
      const facts = {
        'Files here can run code without asking': screen.includes('Files here can run code without asking'),
        'Yes, I trust this': screen.includes('Yes, I trust this'),
        'Quick safety check': screen.includes('Quick safety check'),
      }
      ev(`Worker screen (booleans only): ${JSON.stringify(facts)}`)
      expect(facts['Files here can run code without asking'] && facts['Yes, I trust this'], 'the 2.1.354+ trust prompt').toBe(true)
      expect(lines(/\[agent-start\] .*started/), 'claude ran no SessionStart hook at the prompt').toEqual([])
      const claudeVersion = tagged(debugLog(userData), '[claude-version]').slice(-1)[0] ?? '(no [claude-version] line: embedded runtime)'
      ev(`claude: ${claudeVersion}; fake API requests ${fake.requests.length}; proxy attempts to api.anthropic.com ${proxy.attempts.filter(a => /anthropic\.com/.test(a)).length} (no model turn)`)
      expect(fake.requests.filter(q => /\/v1\/messages/.test(q.url))).toEqual([])
      expect(proxy.attempts.filter(a => /api\.anthropic\.com/.test(a))).toEqual([])
      const projects = JSON.parse(fs.readFileSync(path.join(home, '.claude.json'), 'utf8')).projects ?? {}
      const trusted = Object.entries(projects).filter(([, v]) => (v as { hasTrustDialogAccepted?: boolean }).hasTrustDialogAccepted).length
      ev(`the prompt was not answered; the temp claude config trusts ${trusted} folder(s); the user's claude config is not used (HOME / USERPROFILE = temp home)`)
      expect(trusted).toBe(0)
      expect(debugLog(userData).join('\n')).not.toMatch(/batcap\.[A-Za-z0-9_-]{16,}/)
    })
  } finally {
    if (inst) await closeIsolated(inst, log).catch(e => log(`closeIsolated: ${String(e)}`))
    await fake.close()
    await proxy.close()
    try { fs.rmSync(tmp, { recursive: true, force: true, maxRetries: 20, retryDelay: 200 }) } catch (e) { log(`could not remove the temp dir: ${e instanceof Error ? e.message : String(e)}`) }
    log(`temp dir (home, workspace, new folder) removed: ${!fs.existsSync(tmp)}`)
  }
  expect(cases.filter(c => c.verdict === 'FAIL').map(c => c.id)).toEqual([])
})

// T1215 (A-71 → automated): acceptance on the INSTALLED build of the Git panel features of 0.8.5-pre.9 —
//   T1212 fetch / pull / push + the refusing askpass, T1213 hunk stage / unstage, T1211 conflict marking —
//   in a local window (A) and in a WSL remote window (B). OPT-IN: skipped unless BAT_E2E_T1215=1.
//
//   $env:BAT_E2E_T1215='1'
//   $env:BAT_E2E_EXECUTABLE='C:/Program Files/BetterAgentTerminal/BetterAgentTerminal.exe'
//   $env:BAT_E2E_EXPECT_VERSION='0.8.5-pre.9'
//   npx playwright test e2e/t1215-acceptance-pre9-git-panel.spec.ts
//
// Everything the test uses is made by the test and removed at the end:
//   - an isolated instance (`--runtime=e2e-t1215-<name>-<ts>`, its own userData) with HOME / GIT_CONFIG_GLOBAL in a
//     temp dir, GIT_CONFIG_NOSYSTEM=1 and no inherited GIT_* / SSH_* / GCM_* variables, so no credential helper,
//     no GCM window, no ssh-agent, no user ~/.ssh or global git config is used;
//   - repos in the temp dir: a bare `origin.git` reached as `file://` (Git for Windows needs `file://C:/…`, T1212),
//     the repo the panel shows, and a second clone `other` that plays "someone else pushed";
//   - a temporary SSH server (paramiko via `uv run --with paramiko`, 127.0.0.1 only, a temp host key, two temp
//     client keys: one without and one with a passphrase). It never runs a command; it only lets ssh reach the
//     host-key check (case 5) and the public-key query (case 6). The repo's own `core.sshCommand` points ssh at
//     temp files (`-F <empty>`, `UserKnownHostsFile`, `IdentityAgent=none`, `-i <temp key>`).
// A (local window): 1 fetch / pull / push succeed; 2 push rejected → the pull hint + "Pull"; 3 pull on divergent
//   branches → the three choices, rebase → done (nothing remembered); 4 no upstream → "Publish branch";
//   5 unknown host → fails within 1 s with the host-key explanation, "Open in terminal" opens a tab with the command
//   typed and NOT run; 6 key with a passphrase → fails within 1 s with the key explanation; 7 a file with two hunks:
//   stage only the first, then unstage it (`git show :<path>`), a CRLF file once; 8 a conflicted file in its own
//   group marked "Conflict", "Open in VS Code" enabled (the main process's `shell:open-in-editor` is replaced by a
//   recorder in this isolated instance: VS Code is never started); screenshots of the bar, the error, the hunk diff.
// B (WSL remote window, Ubuntu-24.04 or BAT_E2E_T1215_DISTRO, already running): the released server bundle of the
//   SAME version (BAT_E2E_T1215_BUNDLE → wizard cache → `gh release download server-bundle-v<version>`, sha256 =
//   sidecar) in /tmp/bat-e2e-t1215 as a test-only headless bat-server (own port / data dir, `env -i`, tagged);
//   the repo in /tmp/bat-e2e-t1215-repo; cases 1–7 as in A, 10 the bundle's `bat-git-askpass.sh` is mode 755 and
//   case 5's stderr class is `host-key`, 11 "Open in VS Code" is disabled in the remote window with the reason.
//   WSL reaches the Windows SSH server on 127.0.0.1 (mirrored networking); otherwise 5 / 6 are SKIP with the reason.
//   The user's ~/.local/bat-server, systemd units, keep-alive (`wslKeepAlive: false`), profiles and ~/.ssh are not
//   touched (hashes before / after).
// Evidence: `t1215-results.json` + screenshots in `%TEMP%/bat-t1215-shots/<version>-<YYYYMMDD-HHMMSS>/` (T1128).
// Each case PASS / FAIL / SKIP; a test fails at its end on a FAIL. Windows host only.
import { test, expect, type Locator, type Page } from '@playwright/test'
import { createHash, randomBytes } from 'node:crypto'
import { execFile, execFileSync, spawn, type ChildProcess } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { E2E_EXECUTABLE, REPO_ROOT, closeIsolated, freePort, launchIsolated, run, testLogger, type IsolatedInstance, type Log } from './fixtures/electron-isolation'
import { acceptanceShotsDir } from './fixtures/acceptance-shots'
import { expectedInstalledVersion } from './fixtures/installed-version'

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type AnyApi = any

const ENABLED = process.env.BAT_E2E_T1215 === '1'
const RUN_TAG = 't1215'
const RUNTIME_MARK = `e2e-${RUN_TAG}`
const DISTRO = process.env.BAT_E2E_T1215_DISTRO || 'Ubuntu-24.04'
const ROOT = '/tmp/bat-e2e-t1215'
const WSL_REPO = '/tmp/bat-e2e-t1215-repo'
const TAG = 'T1215_E2E_TAG=bat-e2e-t1215'
const GH_REPO = 'gowerlin/better-agent-terminal'
/** Inherited variables the isolated instance must not get (credential / ssh / agent state of the user's session). */
const DROP_ENV = [/^GIT_/i, /^SSH_/i, /^GCM_/i, /^(ANTHROPIC_|CLAUDE|OPENAI_|CODEX_)/i]

const FILE_A = 'a.txt'
const FILE_HUNK = 'hunk.txt'
const FILE_CRLF = 'crlf.txt'
const FILE_CONFLICT = 'conflict.txt'
const HUNK_BASE = Array.from({ length: 20 }, (_, i) => `line ${String(i + 1).padStart(2, '0')}`)
const CRLF_BASE = Array.from({ length: 20 }, (_, i) => `row ${String(i + 1).padStart(2, '0')}`)
const lf = (lines: string[]) => Buffer.from(`${lines.join('\n')}\n`)
const crlf = (lines: string[]) => Buffer.from(`${lines.join('\r\n')}\r\n`)
const changed = (lines: string[], at: number[]) => lines.map((l, i) => (at.includes(i) ? `${l} changed by T1215` : l))
/** Two hunks: line 2 and line 19 (16 lines apart, more than twice the 3 lines of context). */
const HUNK_LINES = [1, 18]

const shotsDir = () => acceptanceShotsDir(RUN_TAG)

// ── UI strings (the repo's locale files; the installed build's source is unchanged since v0.8.5-pre.9) ──

const LOCALES = ['zh-TW', 'en', 'zh-CN'].map(l => JSON.parse(fs.readFileSync(path.join(REPO_ROOT, 'src', 'locales', `${l}.json`), 'utf8')) as Record<string, unknown>)
function texts(key: string): string[] {
  return LOCALES.map(root => key.split('.').reduce<unknown>((node, k) => (node && typeof node === 'object' ? (node as Record<string, unknown>)[k] : undefined), root))
    .filter((v): v is string => typeof v === 'string')
}
const isText = (key: string, value: string | null | undefined) => texts(key).includes((value ?? '').trim())

// ── cases ──

type Verdict = 'PASS' | 'FAIL' | 'SKIP'
interface CaseResult { id: string; verdict: Verdict; ms: number; evidence: string[]; error?: string }
const allCases: CaseResult[] = []

function caseRecorder(log: Log, redact: (s: string) => string) {
  const cases: CaseResult[] = []
  let current: string[] = []
  const ev = (line: string) => { const l = redact(line); current.push(l); log(`  ${l}`) }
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
      const error = redact((e instanceof Error ? e.message : String(e)).split('\n').slice(0, 6).join(' | ').slice(0, 600))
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

async function shot(page: Page, name: string, target?: Locator): Promise<string> {
  const file = path.join(shotsDir(), name)
  if (target) await target.screenshot({ path: file }).catch(() => undefined)
  else await page.screenshot({ path: file }).catch(() => undefined)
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

const sha256File = (file: string) => createHash('sha256').update(fs.readFileSync(file)).digest('hex')

/** Names, sizes and mtimes of a directory's entries, hashed (no names in the evidence). */
function dirStamp(dir: string): string {
  if (!fs.existsSync(dir)) return 'absent'
  const rows = fs.readdirSync(dir).sort().map(n => { const s = fs.statSync(path.join(dir, n)); return `${n} ${s.size} ${s.mtimeMs}` })
  return `${rows.length} entries ${createHash('sha256').update(rows.join('\n')).digest('hex').slice(0, 16)}`
}
function fileStamp(file: string): string {
  if (!fs.existsSync(file)) return 'absent'
  const s = fs.statSync(file)
  return createHash('sha256').update(`${s.size} ${s.mtimeMs}`).digest('hex').slice(0, 16)
}
/** The user's ssh / git state on Windows: hashes only. */
function userWindowsState(): Record<string, string> {
  const home = os.homedir()
  return { ssh: dirStamp(path.join(home, '.ssh')), gitconfig: fileStamp(path.join(home, '.gitconfig')) }
}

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
echo "## ssh"; find "$HOME/.ssh" -printf '%P %s %T@\\n' 2>/dev/null | sort | sha256sum | cut -c1-16
echo "## gitconfig"; stat -c '%s %Y' "$HOME/.gitconfig" 2>/dev/null | sha256sum | cut -c1-16
echo "## install"; find "$HOME/.local/bat-server" -printf '%P %s %T@\\n' 2>/dev/null | sort | sha256sum | cut -c1-16
echo "## units"; ls -A "$HOME/.config/systemd/user" 2>/dev/null | sha256sum | cut -c1-16
echo "## bat-units"; systemctl --user list-units --all --no-legend 'bat*' 2>&1 | awk '{print $1, $3, $4}'
echo "## bat-server"; systemctl --user show -p MainPID -p ActiveState bat-server 2>&1 | tr '\\n' ' '; echo
echo "## listeners"; ss -tlnH | awk '{print $4}' | sort | tr '\\n' ' '; echo
echo "## tagged"; grep -lsa '${TAG}' /proc/[0-9]*/environ 2>/dev/null | wc -l
echo "## root"; ls -d /tmp/bat-e2e-t1215* 2>/dev/null | wc -l
`
const USER_STATE_KEYS = ['home', 'ssh', 'gitconfig', 'install', 'units', 'bat-units', 'bat-server', 'tagged', 'root']

function section(text: string, name: string): string {
  const hit = text.split(/^## /m).find(p => p.startsWith(`${name}\n`))
  return hit ? hit.slice(name.length + 1).trim() : ''
}

/** The released linux-x64 server bundle of `version`: env → wizard cache → `gh release download`; sha256 checked. */
function serverBundle(version: string, tmp: string, log: Log): { tarball: string; source: string } {
  const name = `bat-server-linux-x64-v${version}.tar.gz`
  const verify = (tarball: string, source: string) => {
    const sidecar = `${tarball}.sha256`
    const actual = sha256File(tarball)
    const expected = fs.existsSync(sidecar) ? (/[0-9a-f]{64}/i.exec(fs.readFileSync(sidecar, 'utf8'))?.[0] ?? '').toLowerCase() : ''
    log(`server bundle ${name} from ${source}: sha256 ${actual.slice(0, 16)}…, sidecar ${expected ? (expected === actual ? 'matches' : `MISMATCH (${expected.slice(0, 16)}…)`) : 'absent'}`)
    if (expected && expected !== actual) throw new Error(`sha256 mismatch for ${name} (${source})`)
    return { tarball, source: `${source}${expected ? ' (sha256 = sidecar)' : ' (no sidecar)'}` }
  }
  const pinned = process.env.BAT_E2E_T1215_BUNDLE
  if (pinned) {
    if (path.basename(pinned) !== name) throw new Error(`BAT_E2E_T1215_BUNDLE is not ${name}`)
    return verify(pinned, 'BAT_E2E_T1215_BUNDLE')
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
R=${ROOT}; mkdir -p $R/srv/data $R/srv/home $R/git $R/ssh $R/setup-home $R/run
tar -xzf "$1" -C $R
mv $R/staging $R/install
[ -x $R/install/bin/node ] || { echo NO-NODE; exit 3; }
grep -q "git:stage-hunks" $R/install/electron/remote/*.js && echo "hunk handlers present"
echo "askpass mode $(stat -c %a $R/install/scripts/bat-git-askpass.sh 2>/dev/null || echo missing)"
echo "bundle version $(sed -n 's/.*"version": *"\\([^"]*\\)".*/\\1/p' $R/install/package.json)"`, [linux], 300_000)
}

async function startServer(port: number, token: string): Promise<string> {
  return wsl(`R=${ROOT}; D=$R/srv; cd $D || exit 3
setsid nohup env -i HOME=$D/home PATH=/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin SHELL=/bin/bash LANG=C.UTF-8 TERM=xterm-256color GIT_CONFIG_NOSYSTEM=1 ${TAG} \\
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

/** Every process left with the tag: SIGTERM, then SIGKILL; then ROOT and the repo. */
async function cleanupWsl(): Promise<string> {
  return wsl(`R=${ROOT}
tagged() { grep -lsa '${TAG}' /proc/[0-9]*/environ 2>/dev/null | sed 's#/proc/\\([0-9]*\\)/environ#\\1#' | grep -vx "$$"; }
P=$(tagged); echo "tagged before: $(echo $P | wc -w)"
[ -n "$P" ] && kill $P 2>/dev/null; sleep 1
P=$(tagged); [ -n "$P" ] && { echo "SIGKILL $(echo $P | wc -w)"; kill -9 $P 2>/dev/null; sleep 0.5; }
echo "tagged after: $(tagged | wc -w)"
underRoot() { for d in /proc/[0-9]*; do case "$(readlink $d/exe 2>/dev/null)" in "$R"/*) echo \${d#/proc/};; esac; done; }
P=$(underRoot); [ -n "$P" ] && { echo "running from ${ROOT} (untagged): $(echo $P | wc -w), SIGKILL"; kill -9 $P 2>/dev/null; sleep 0.5; }
rm -rf ${ROOT} ${WSL_REPO} && echo "removed ${ROOT} ${WSL_REPO}"; ls -d /tmp/bat-e2e-t1215* 2>/dev/null | wc -l`)
}

const certFingerprintSed = `sed -n 's/^.*"fingerprint"[[:space:]]*:[[:space:]]*"\\([0-9A-Fa-f:]*\\)".*$/\\1/p'`

// ── the temporary SSH server (Windows, 127.0.0.1) ──

const SSHD_PY = String.raw`
import json, socket, sys, threading, time
import paramiko
host_key = paramiko.Ed25519Key.from_private_key_file(sys.argv[1])
events_path = sys.argv[2]
allowed = {}
for i, f in enumerate(sys.argv[3:]):
    allowed[open(f, encoding='utf-8').read().split()[1]] = 'key%d' % i
lock = threading.Lock()
def event(**kw):
    kw['t'] = round(time.monotonic() * 1000)
    with lock, open(events_path, 'a', encoding='utf-8') as fh:
        fh.write(json.dumps(kw) + chr(10))
class Server(paramiko.ServerInterface):
    def get_allowed_auths(self, username):
        return 'publickey'
    def check_auth_publickey(self, username, key):
        name = allowed.get(key.get_base64())
        event(event='publickey', key=name or 'other')
        return paramiko.AUTH_SUCCESSFUL if name else paramiko.AUTH_FAILED
    def check_channel_request(self, kind, chanid):
        return paramiko.OPEN_FAILED_ADMINISTRATIVELY_PROHIBITED
    def check_channel_exec_request(self, channel, command):
        return False
def handle(conn):
    t = paramiko.Transport(conn)
    t.add_server_key(host_key)
    try:
        t.start_server(server=Server())
        while t.is_active():
            time.sleep(0.05)
    except Exception as e:
        event(event='error', type=type(e).__name__)
    finally:
        event(event='closed')
        t.close()
s = socket.socket()
s.bind(('127.0.0.1', 0))
s.listen(16)
print('listening %d' % s.getsockname()[1], flush=True)
while True:
    c, _ = s.accept()
    event(event='connect')
    threading.Thread(target=handle, args=(c,), daemon=True).start()
`

interface SshServer {
  port: number
  dir: string
  /** Git for Windows' ssh.exe (the one core.sshCommand names in A). */
  sshExe: string
  hostPub: string
  events(): Array<{ event: string; key?: string }>
  stop(): Promise<void>
}

/** Git for Windows' usr/bin (ssh, ssh-keygen), from `git --exec-path` (…/mingw64/libexec/git-core). */
function gitForWindowsUsrBin(): string {
  const exec = execFileSync('git', ['--exec-path'], { encoding: 'utf8', windowsHide: true }).trim()
  return path.resolve(exec, '..', '..', '..', 'usr', 'bin')
}

async function startSshServer(tmp: string, log: Log): Promise<SshServer | { unavailable: string }> {
  const dir = path.join(tmp, 'ssh')
  fs.mkdirSync(dir, { recursive: true })
  const usrBin = gitForWindowsUsrBin()
  const keygen = path.join(usrBin, 'ssh-keygen.exe')
  const sshExe = path.join(usrBin, 'ssh.exe')
  if (!fs.existsSync(keygen) || !fs.existsSync(sshExe)) return { unavailable: 'Git for Windows ssh / ssh-keygen not found' }
  const passphrase = `t1215-${randomBytes(9).toString('base64url')}`
  for (const [name, pass] of [['host', ''], ['plain', ''], ['enc', passphrase]] as const) {
    execFileSync(keygen, ['-q', '-t', 'ed25519', '-N', pass, '-C', `t1215-${name}`, '-f', path.join(dir, name).replace(/\\/g, '/')], { windowsHide: true, timeout: 30_000, stdio: ['ignore', 'ignore', 'pipe'] })
  }
  fs.writeFileSync(path.join(dir, 'empty_config'), '')
  fs.writeFileSync(path.join(dir, 'empty_known'), '')
  fs.writeFileSync(path.join(dir, 'sshd.py'), SSHD_PY)
  const events = path.join(dir, 'events.jsonl')
  fs.writeFileSync(events, '')
  let child: ChildProcess
  try {
    child = spawn('uv', ['run', '--no-project', '--with', 'paramiko', 'python', '-X', 'utf8', '-I', '-B',
      path.join(dir, 'sshd.py'), path.join(dir, 'host'), events, path.join(dir, 'plain.pub'), path.join(dir, 'enc.pub')],
    { windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] })
  } catch (e) {
    return { unavailable: `uv: ${e instanceof Error ? e.message : String(e)}` }
  }
  let out = ''
  child.stdout?.on('data', d => { out += String(d) })
  child.stderr?.on('data', d => { out += String(d) })
  const port = await new Promise<number>((resolve) => {
    const timer = setTimeout(() => resolve(0), 120_000)
    const tick = setInterval(() => {
      const m = /listening (\d+)/.exec(out)
      if (m || child.exitCode !== null) { clearInterval(tick); clearTimeout(timer); resolve(m ? Number(m[1]) : 0) }
    }, 100)
  })
  const stop = async () => {
    if (child.pid) await run('taskkill', ['/T', '/F', '/PID', String(child.pid)]).catch(() => '')
  }
  if (!port) {
    await stop()
    return { unavailable: `the SSH server did not start: ${out.trim().split(/\r?\n/).slice(-2).join(' | ').slice(0, 200)}` }
  }
  log(`temporary SSH server on 127.0.0.1:${port} (paramiko, temp host key, 2 temp client keys, one with a passphrase)`)
  return {
    port, dir, sshExe,
    hostPub: fs.readFileSync(path.join(dir, 'host.pub'), 'utf8').trim().split(/\s+/).slice(0, 2).join(' '),
    events: () => fs.readFileSync(events, 'utf8').split('\n').filter(Boolean).map(l => JSON.parse(l) as { event: string; key?: string }),
    stop,
  }
}

// ── the host that runs git (A: this Windows machine; B: the WSL distro) ──

interface GitRun { code: number; out: Buffer; err: string }
interface Host {
  id: 'A' | 'B'
  /** The repo as the window uses it (workspace folder). */
  repo: string
  /** Where `origin.git` and `other` live. */
  root: string
  bare: string
  other: string
  originUrl: string
  git(dir: string, args: string[]): Promise<GitRun>
  write(dir: string, rel: string, data: Buffer): Promise<void>
  /** `core.sshCommand` for case 5 (empty known_hosts, key without passphrase) or 6 (host known, key with a passphrase). */
  sshCommand: ((kind: 'unknown-host' | 'passphrase') => string) | null
  emptyKnownHostsSize(): Promise<number>
  /** `[git-remote] …` lines of the host that runs git. */
  remoteLog(): Promise<string[]>
}

async function must(h: Host, dir: string, args: string[]): Promise<string> {
  const r = await h.git(dir, args)
  if (r.code !== 0) throw new Error(`git ${args.join(' ')} → exit ${r.code}: ${r.err.trim().slice(0, 300)}`)
  return r.out.toString('utf8')
}

const LOCAL_GIT_CONFIG: Array<[string, string]> = [
  ['user.name', 'T1215 e2e'], ['user.email', 't1215@example.invalid'], ['core.autocrlf', 'false'],
  ['core.quotepath', 'false'], ['commit.gpgsign', 'false'], ['init.defaultBranch', 'main'],
]

async function configure(h: Host, dir: string): Promise<void> {
  for (const [k, v] of LOCAL_GIT_CONFIG) await must(h, dir, ['config', '--local', k, v])
}

async function commitFile(h: Host, dir: string, rel: string, data: Buffer, message: string): Promise<string> {
  await h.write(dir, rel, data)
  await must(h, dir, ['add', '--', rel])
  await must(h, dir, ['commit', '-q', '-m', message])
  return (await must(h, dir, ['rev-parse', 'HEAD'])).trim()
}

async function seedRepos(h: Host): Promise<string> {
  await must(h, h.root, ['init', '-q', '--bare', '-b', 'main', h.bare])
  await must(h, h.root, ['init', '-q', '-b', 'main', h.repo])
  await configure(h, h.repo)
  await h.write(h.repo, FILE_A, Buffer.from('one\n'))
  await h.write(h.repo, FILE_HUNK, lf(HUNK_BASE))
  await h.write(h.repo, FILE_CRLF, crlf(CRLF_BASE))
  await h.write(h.repo, FILE_CONFLICT, Buffer.from('base\n'))
  await must(h, h.repo, ['add', '-A'])
  await must(h, h.repo, ['commit', '-q', '-m', 'T1215 base'])
  await must(h, h.repo, ['remote', 'add', 'origin', h.originUrl])
  await must(h, h.repo, ['push', '-q', '-u', 'origin', 'main'])
  await must(h, h.root, ['clone', '-q', h.originUrl, h.other])
  await configure(h, h.other)
  const status = (await must(h, h.repo, ['status', '--porcelain=v1', '-b'])).trim()
  return `repos ready: base ${(await must(h, h.repo, ['rev-parse', '--short', 'HEAD'])).trim()}, ${status}`
}

function localHost(tmp: string, gitEnv: NodeJS.ProcessEnv, userData: () => string, ssh: SshServer | null): Host {
  const root = path.join(tmp, 'git')
  fs.mkdirSync(root, { recursive: true })
  const bare = path.join(root, 'origin.git')
  const fwd = (p: string) => p.replace(/\\/g, '/')
  const q = (p: string) => `'${fwd(p)}'`
  return {
    id: 'A', root, bare, repo: path.join(root, 'repo'), other: path.join(root, 'other'),
    // Git for Windows 2.56 reads `file:///C:/…` as `/C:/…` (T1212); `file://C:/…` works
    originUrl: `file://${fwd(bare)}`,
    git: (dir, args) => new Promise<GitRun>((resolve) => {
      execFile('git', args, { cwd: dir, env: gitEnv, encoding: 'buffer', maxBuffer: 64 * 1024 * 1024, timeout: 60_000, windowsHide: true }, (err, stdout, stderr) => {
        const code = err ? (typeof (err as { code?: unknown }).code === 'number' ? (err as { code: number }).code : -1) : 0
        resolve({ code, out: Buffer.from(stdout), err: Buffer.from(stderr).toString('utf8') })
      })
    }),
    write: async (dir, rel, data) => {
      fs.mkdirSync(path.dirname(path.join(dir, rel)), { recursive: true })
      fs.writeFileSync(path.join(dir, rel), data)
    },
    sshCommand: ssh ? (kind) => {
      const known = kind === 'unknown-host' ? path.join(ssh.dir, 'empty_known') : path.join(ssh.dir, 'known')
      const key = kind === 'unknown-host' ? path.join(ssh.dir, 'plain') : path.join(ssh.dir, 'enc')
      return [q(ssh.sshExe), '-F', q(path.join(ssh.dir, 'empty_config')), '-o', `UserKnownHostsFile=${q(known)}`,
        '-o GlobalKnownHostsFile=/dev/null -o IdentityAgent=none -o IdentitiesOnly=yes -o ConnectTimeout=5',
        '-o StrictHostKeyChecking=ask -o PreferredAuthentications=publickey -o AddKeysToAgent=no', '-i', q(key)].join(' ')
    } : null,
    emptyKnownHostsSize: async () => (ssh ? fs.statSync(path.join(ssh.dir, 'empty_known')).size : -1),
    remoteLog: async () => tagged(debugLog(userData()), '[git-remote]'),
  }
}

function wslHost(reachable: boolean, ssh: SshServer | null): Host {
  const bare = `${ROOT}/git/origin.git`
  return {
    id: 'B', root: `${ROOT}/git`, bare, repo: WSL_REPO, other: `${ROOT}/git/other`,
    originUrl: `file://${bare}`,
    git: async (dir, args) => {
      const out = await wsl(`T=${ROOT}/run; cd "$1" || exit 97; shift
HOME=${ROOT}/setup-home GIT_CONFIG_GLOBAL=${ROOT}/setup-home/.gitconfig GIT_CONFIG_NOSYSTEM=1 GIT_TERMINAL_PROMPT=0 git "$@" >$T/out 2>$T/err </dev/null
echo "$?"; base64 -w0 $T/out; echo; base64 -w0 $T/err; echo`, [dir, ...args])
      if (out.startsWith('ERR')) return { code: -1, out: Buffer.alloc(0), err: out.slice(0, 300) }
      const [code, o, e] = out.replace(/\r/g, '').split('\n')
      return { code: Number(code), out: Buffer.from(o ?? '', 'base64'), err: Buffer.from(e ?? '', 'base64').toString('utf8') }
    },
    write: async (dir, rel, data) => {
      const r = await wsl('mkdir -p "$(dirname "$1/$2")" && printf %s "$3" | base64 -d > "$1/$2" && echo ok', [dir, rel, data.toString('base64')])
      if (r.trim() !== 'ok') throw new Error(`write ${rel}: ${r.slice(0, 200)}`)
    },
    sshCommand: ssh && reachable ? (kind) => {
      const known = kind === 'unknown-host' ? `${ROOT}/ssh/empty_known` : `${ROOT}/ssh/known`
      const key = kind === 'unknown-host' ? `${ROOT}/ssh/plain` : `${ROOT}/ssh/enc`
      return `ssh -F /dev/null -o UserKnownHostsFile=${known} -o GlobalKnownHostsFile=/dev/null -o IdentityAgent=none -o IdentitiesOnly=yes -o ConnectTimeout=5 -o StrictHostKeyChecking=ask -o PreferredAuthentications=publickey -o AddKeysToAgent=no -i ${key}`
    } : null,
    emptyKnownHostsSize: async () => Number((await wsl(`stat -c %s ${ROOT}/ssh/empty_known 2>/dev/null || echo -1`)).trim()),
    remoteLog: async () => tagged((await wsl(`grep -rha --text '\\[git-remote\\]' ${ROOT}/srv/server.log ${ROOT}/srv/data/Logs 2>/dev/null; true`)).replace(/\r/g, '').split('\n'), '[git-remote]'),
  }
}

// ── UI ──

const BAR = '.git-remote-bar'
const RESULT = `${BAR} .git-write-notice, ${BAR} .git-remote-failure`

/**
 * Clicks the `index`-th element matching `selector` and waits, in the page, for a NEW element matching `waitFor`;
 * `ms` = performance.now() from the click to that element (no Playwright round trip inside the measurement).
 */
async function clickAndWait(page: Page, selector: string, index: number, waitFor: string, timeoutMs = 60_000): Promise<{ ms: number; hit: string | null }> {
  return page.evaluate(({ selector, index, waitFor, timeoutMs }) => new Promise<{ ms: number; hit: string | null }>((resolve) => {
    const target = document.querySelectorAll(selector)[index] as HTMLElement | undefined
    if (!target) { resolve({ ms: -1, hit: 'no-target' }); return }
    const before = new Set(Array.from(document.querySelectorAll(waitFor)))
    let done = false
    let timer: ReturnType<typeof setTimeout> | undefined
    const t0 = performance.now()
    const finish = (hit: string | null) => {
      if (done) return
      done = true
      obs.disconnect()
      if (timer) clearTimeout(timer)
      resolve({ ms: Math.round(performance.now() - t0), hit })
    }
    const obs = new MutationObserver(() => {
      for (const el of Array.from(document.querySelectorAll(waitFor))) if (!before.has(el)) { finish(el.className); return }
    })
    obs.observe(document.body, { subtree: true, childList: true })
    timer = setTimeout(() => finish(null), timeoutMs)
    target.click()
  }), { selector, index, waitFor, timeoutMs })
}

const barButtons = `${BAR} .git-remote-actions .git-remote-btn`

interface OpResult { ms: number; kind: 'notice' | 'failure' | 'none'; text: string; hostMs: number | null; hostLine: string }

/** A bar operation (0 fetch, 1 pull, 2 push / publish, or any `selector`); waits for the notice or the failure. */
async function barOp(page: Page, h: Host, op: 'fetch' | 'pull' | 'push', click: { selector: string; index: number }, waitFor = RESULT): Promise<OpResult> {
  const logBefore = (await h.remoteLog()).length
  const r = await clickAndWait(page, click.selector, click.index, waitFor)
  await expect(page.locator(`${BAR} .git-remote-progress`)).toHaveCount(0, { timeout: 60_000 })
  // what the bar shows now (the awaited element may be the pull choice, which comes with the divergent failure)
  const failures = await page.locator(`${BAR} .git-remote-failure`).count()
  const notices = await page.locator(`${BAR} .git-write-notice`).count()
  const kind = r.hit === null || r.hit === 'no-target' ? 'none' : failures > 0 ? 'failure' : notices > 0 ? 'notice' : 'none'
  const text = kind === 'notice'
    ? ((await page.locator(`${BAR} .git-write-notice`).textContent()) ?? '').trim()
    : kind === 'failure' ? ((await page.locator(`${BAR} .git-remote-failure .git-write-error`).first().textContent()) ?? '').trim() : (r.hit ?? 'timeout')
  let hostLine = ''
  await expect.poll(async () => {
    hostLine = (await h.remoteLog()).slice(logBefore).find(l => l.startsWith(`[git-remote] ${op} `)) ?? ''
    return hostLine !== ''
  }, { timeout: 15_000 }).toBe(true).catch(() => undefined)
  const m = /^\[git-remote\] \S+ (\d+)ms/.exec(hostLine)
  return { ms: r.ms, kind, text, hostMs: m ? Number(m[1]) : null, hostLine }
}

const fmt = (r: OpResult) => `${r.kind} ${r.ms} ms in the window (host: ${r.hostLine ? r.hostLine.replace(/^\[git-remote\] /, '') : 'no [git-remote] line'}) — ${JSON.stringify(r.text)}`

async function branchLine(page: Page): Promise<string> {
  return ((await page.locator(`${BAR} .git-remote-branch`).textContent()) ?? '').trim()
}

/** Re-reads everything (the panel remounts, the bar reads its state again). */
async function refreshPanel(page: Page, branch: string): Promise<void> {
  await page.locator('.git-refresh-btn').first().click()
  await expect(page.locator(`${BAR} .git-remote-branch`)).toContainText(branch, { timeout: 30_000 })
  await expect(page.locator(`${BAR} .git-remote-progress`)).toHaveCount(0)
}

async function openWorking(page: Page): Promise<void> {
  const working = page.locator('.git-commit-item').filter({ has: page.locator('.git-uncommitted-badge') }).first()
  await expect(working).toBeVisible({ timeout: 30_000 })
  await working.click()
  await expect(page.locator('.git-working-changes .git-change-group-header').first()).toBeVisible({ timeout: 30_000 })
}

/** The working-changes column as shown: staged (checked) / unstaged paths, sorted; `busy` while any checkbox is disabled. */
async function uiChanges(page: Page): Promise<{ staged: string[]; unstaged: string[]; conflicts: string[]; busy: boolean }> {
  return page.evaluate(() => {
    const staged: string[] = []
    const unstaged: string[] = []
    const conflicts: string[] = []
    let busy = false
    for (const row of Array.from(document.querySelectorAll('.git-working-changes .git-change-item'))) {
      const box = row.querySelector('input.git-change-checkbox') as HTMLInputElement | null
      const name = (row.querySelector('.git-file-name') as HTMLElement | null)?.title ?? ''
      if (!box) continue
      if (box.disabled) busy = true
      if (row.classList.contains('git-change-conflict')) conflicts.push(name)
      else (box.checked ? staged : unstaged).push(name)
    }
    return { staged: staged.sort(), unstaged: unstaged.sort(), conflicts: conflicts.sort(), busy }
  })
}

async function expectUi(page: Page, staged: string[], unstaged: string[]): Promise<void> {
  await expect.poll(async () => {
    const ui = await uiChanges(page)
    return ui.busy ? 'busy' : JSON.stringify({ staged: ui.staged, unstaged: ui.unstaged })
  }, { timeout: 30_000 }).toBe(JSON.stringify({ staged: [...staged].sort(), unstaged: [...unstaged].sort() }))
}

/** The row of `file` in Staged (`checked`) or Changes. */
const rowOf = (page: Page, file: string, checked: boolean): Locator => page.locator('.git-working-changes .git-change-item:not(.git-change-conflict)')
  .filter({ has: page.locator(`.git-file-name[title=${JSON.stringify(file)}]`) })
  .filter({ has: page.locator(`input.git-change-checkbox${checked ? ':checked' : ':not(:checked)'}`) }).first()

/** The terminal ids of the window's saved workspace state. */
async function terminalIds(page: Page): Promise<string[]> {
  const raw = await page.evaluate(async () => (window as AnyApi).electronAPI.workspace.load()) as string | null
  try { return ((JSON.parse(raw ?? '{}') as { terminals?: Array<{ id: string }> }).terminals ?? []).map(t => t.id) } catch { return [] }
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
    for (let y = 0; y <= b.length - 1; y++) lines.push(b.getLine(y)?.translateToString(true) ?? '')
    return lines.filter((l: string) => l.trim() !== '')
  }, { id, src: XTERM_OF })
}

/** Replaces the isolated instance's `shell:open-in-editor` with a recorder (VS Code is never started). */
async function interceptOpenInEditor(inst: IsolatedInstance): Promise<void> {
  await inst.app.evaluate(({ ipcMain }) => {
    const g = globalThis as unknown as { __t1215OpenInEditor: string[][] }
    g.__t1215OpenInEditor = []
    ipcMain.removeHandler('shell:open-in-editor')
    ipcMain.handle('shell:open-in-editor', (_event, ...args: unknown[]) => {
      g.__t1215OpenInEditor.push(args.map(a => (typeof a === 'string' ? a : String(a))))
      return { success: true }
    })
  })
}
const openInEditorCalls = (inst: IsolatedInstance) => inst.app.evaluate(() => (globalThis as unknown as { __t1215OpenInEditor?: string[][] }).__t1215OpenInEditor ?? [])

// ── the cases shared by A and B ──

interface CaseContext {
  h: Host
  page: Page
  inst: IsolatedInstance
  ssh: SshServer | null
  sshSkip: string
  ev: (line: string) => void
  runCase: (id: string, fn: () => Promise<void | 'SKIP'>) => Promise<void>
  remote: boolean
}

async function hostCases(c: CaseContext): Promise<{ detail5: string }> {
  const { h, page, inst, ssh, ev, runCase } = c
  const P = h.id
  const head = async (dir: string, ref = 'HEAD') => (await must(h, dir, ['rev-parse', ref])).trim()
  let detail5 = ''

  await runCase(`${P}1`, async () => {
    await refreshPanel(page, 'main')
    ev(`bar: ${JSON.stringify(await branchLine(page))}; screenshot ${await shot(page, `${P.toLowerCase()}9-remote-bar.png`, page.locator(BAR))}, window ${await shot(page, `${P.toLowerCase()}0-window.png`)}`)
    const remote1 = await commitFile(h, h.other, FILE_A, Buffer.from('one\nremote 1\n'), 'T1215 remote 1')
    await must(h, h.other, ['push', '-q'])
    const fetch = await barOp(page, h, 'fetch', { selector: barButtons, index: 0 })
    const afterFetch = await branchLine(page)
    const tracking = await head(h.repo, 'origin/main')
    ev(`fetch: ${fmt(fetch)}; bar after ${JSON.stringify(afterFetch)}; origin/main = the other clone's push ${tracking === remote1}`)
    expect(fetch.kind).toBe('notice')
    expect(isText('git.remote.done.fetch', fetch.text)).toBe(true)
    expect(tracking).toBe(remote1)
    expect(afterFetch).toContain('↓1')
    const pull = await barOp(page, h, 'pull', { selector: barButtons, index: 1 })
    const pulled = await head(h.repo)
    ev(`pull: ${fmt(pull)}; HEAD = the other clone's commit ${pulled === remote1}; bar ${JSON.stringify(await branchLine(page))}`)
    expect(pull.kind).toBe('notice')
    expect(pulled).toBe(remote1)
    const local1 = await commitFile(h, h.repo, FILE_A, Buffer.from('one\nremote 1\nlocal 1\n'), 'T1215 local 1')
    await refreshPanel(page, 'main')
    const push = await barOp(page, h, 'push', { selector: barButtons, index: 2 })
    const bareHead = await head(h.bare, 'refs/heads/main')
    ev(`push: ${fmt(push)}; origin main = the local commit ${bareHead === local1}; bar ${JSON.stringify(await branchLine(page))}`)
    expect(push.kind).toBe('notice')
    expect(bareHead).toBe(local1)
    for (const r of [fetch, pull, push]) expect(r.hostLine, 'the host logged the operation').toMatch(/ok/)
  })

  let remote2 = ''
  await runCase(`${P}2`, async () => {
    await must(h, h.other, ['pull', '-q', '--ff-only'])
    remote2 = await commitFile(h, h.other, 'other.txt', Buffer.from('other 2\n'), 'T1215 remote 2')
    await must(h, h.other, ['push', '-q'])
    await commitFile(h, h.repo, 'local.txt', Buffer.from('local 2\n'), 'T1215 local 2')
    await refreshPanel(page, 'main')
    const push = await barOp(page, h, 'push', { selector: barButtons, index: 2 })
    const buttons = await page.locator(`${BAR} .git-remote-failure .git-remote-btn`).allTextContents()
    ev(`push with a newer remote: ${fmt(push)}; buttons in the failure ${JSON.stringify(buttons)}`)
    expect(push.kind).toBe('failure')
    expect(isText('git.remote.reason.push-rejected', push.text), 'the push-rejected explanation').toBe(true)
    expect(buttons.length).toBe(1)
    expect(isText('git.remote.pull', buttons[0])).toBe(true)
    expect(await head(h.bare, 'refs/heads/main'), 'origin unchanged').toBe(remote2)
  })

  await runCase(`${P}3`, async () => {
    expect(remote2, `${P}2 set the scene`).not.toBe('')
    const choice = `${BAR} .git-remote-choice[role="group"]`
    const pull = await barOp(page, h, 'pull', { selector: `${BAR} .git-remote-failure .git-remote-btn`, index: 0 }, `${RESULT}, ${choice}`)
    await expect(page.locator(choice)).toBeVisible({ timeout: 30_000 })
    const radios = page.locator(`${choice} input[name="git-pull-mode"]`)
    const labels = (await page.locator(`${choice} label.git-remote-radio`).allTextContents()).map(s => s.trim())
    const checked = await radios.evaluateAll(els => els.map(e => (e as HTMLInputElement).checked))
    const remember = page.locator(`${choice} input[type="checkbox"]`)
    ev(`"Pull" from the failure: ${fmt(pull)}; choice ${JSON.stringify(labels)}, checked ${JSON.stringify(checked)}, remember ${await remember.isChecked()}; screenshot ${await shot(page, `${P.toLowerCase()}3-pull-choice.png`, page.locator(BAR))}`)
    expect(isText('git.remote.reason.divergent', pull.text), 'the divergent explanation').toBe(true)
    expect(await radios.count()).toBe(3)
    expect(checked).toEqual([true, false, false])
    expect(await remember.isChecked()).toBe(false)
    await radios.nth(1).check()
    const rebase = await barOp(page, h, 'pull', { selector: `${choice} .git-remote-btn`, index: 0 })
    const parent = await head(h.repo, 'HEAD~1')
    const merges = (await must(h, h.repo, ['rev-list', '--merges', '--count', 'HEAD'])).trim()
    const rememberedRun = await h.git(h.repo, ['config', '--local', '--get', 'pull.rebase'])
    ev(`rebase: ${fmt(rebase)}; HEAD~1 = the remote commit ${parent === remote2}; merge commits ${merges}; pull.rebase in the repo config: ${rememberedRun.code === 0 ? rememberedRun.out.toString().trim() : 'not set'}`)
    expect(rebase.kind).toBe('notice')
    expect(isText('git.remote.done.pull', rebase.text)).toBe(true)
    expect(parent).toBe(remote2)
    expect(merges).toBe('0')
    expect(rememberedRun.code, 'nothing remembered (the box was not ticked)').not.toBe(0)
    const push = await barOp(page, h, 'push', { selector: barButtons, index: 2 })
    ev(`push after the rebase: ${fmt(push)}; origin main = HEAD ${(await head(h.bare, 'refs/heads/main')) === (await head(h.repo))}`)
    expect(push.kind).toBe('notice')
    expect(await head(h.bare, 'refs/heads/main')).toBe(await head(h.repo))
  })

  await runCase(`${P}4`, async () => {
    await must(h, h.repo, ['checkout', '-q', '-b', 't1215-feature'])
    const feature = await commitFile(h, h.repo, 'feature.txt', Buffer.from('feature\n'), 'T1215 feature')
    await refreshPanel(page, 't1215-feature')
    const line = await branchLine(page)
    const third = ((await page.locator(barButtons).nth(2).textContent()) ?? '').trim()
    const pullEnabled = await page.locator(barButtons).nth(1).isEnabled()
    ev(`new branch without upstream: bar ${JSON.stringify(line)}; third button ${JSON.stringify(third)}; pull enabled ${pullEnabled}`)
    expect(isText('git.remote.publish', third)).toBe(true)
    expect(texts('git.remote.noUpstream').some(t => line.includes(t))).toBe(true)
    expect(pullEnabled).toBe(false)
    const publish = await barOp(page, h, 'push', { selector: barButtons, index: 2 })
    const upstream = (await must(h, h.repo, ['rev-parse', '--abbrev-ref', '--symbolic-full-name', '@{upstream}'])).trim()
    const onOrigin = await head(h.bare, 'refs/heads/t1215-feature')
    const after = await branchLine(page)
    ev(`publish: ${fmt(publish)}; upstream ${upstream}; origin t1215-feature = HEAD ${onOrigin === feature}; bar after ${JSON.stringify(after)}; third button now ${JSON.stringify(((await page.locator(barButtons).nth(2).textContent()) ?? '').trim())}`)
    expect(publish.kind).toBe('notice')
    expect(upstream).toBe('origin/t1215-feature')
    expect(onOrigin).toBe(feature)
    expect(publish.hostLine).toMatch(/^\[git-remote\] push /)
    await must(h, h.repo, ['checkout', '-q', 'main'])
  })

  const sshCase = async (id: string, kind: 'unknown-host' | 'passphrase', body: (r: OpResult, before: number) => Promise<void>) => {
    await runCase(id, async () => {
      if (!ssh || !h.sshCommand) { ev(`SKIP: ${c.sshSkip}`); return 'SKIP' }
      const sshUrl = `ssh://git@127.0.0.1:${ssh.port}/t1215/origin.git`
      await must(h, h.repo, ['remote', 'set-url', 'origin', sshUrl])
      await must(h, h.repo, ['config', '--local', 'core.sshCommand', h.sshCommand(kind)])
      try {
        await refreshPanel(page, 'main')
        const before = ssh.events().length
        const r = await barOp(page, h, 'fetch', { selector: barButtons, index: 0 })
        const seen = ssh.events().slice(before)
        ev(`fetch over ssh (${kind === 'unknown-host' ? 'empty known_hosts' : 'host known, key with a passphrase'}): ${fmt(r)}; the SSH server saw ${JSON.stringify(seen.map(e => e.key ? `${e.event}:${e.key}` : e.event))}`)
        expect(seen.some(e => e.event === 'connect'), 'ssh reached the temporary server').toBe(true)
        expect(r.kind).toBe('failure')
        expect(r.hostMs, 'the host measured the operation').not.toBeNull()
        expect(r.hostMs!, 'failed within 1 s on the host').toBeLessThan(1000)
        expect(r.ms, 'failed within 1 s in the window').toBeLessThan(1000)
        await body(r, ssh.events().length)
      } finally {
        await must(h, h.repo, ['config', '--local', '--unset', 'core.sshCommand']).catch(() => '')
        await must(h, h.repo, ['remote', 'set-url', 'origin', h.originUrl])
      }
    })
  }

  await sshCase(`${P}5`, 'unknown-host', async (r, eventsBefore) => {
    const failure = page.locator(`${BAR} .git-remote-failure`)
    const howTo = ((await failure.locator('.git-remote-howto').textContent()) ?? '').trim()
    const command = ((await failure.locator('.git-remote-command').textContent()) ?? '').trim()
    const detail = ((await failure.locator('.git-remote-detail').textContent()) ?? '').trim()
    detail5 = detail
    const button = failure.locator('.git-remote-btn')
    ev(`explanation ${JSON.stringify(r.text)}; how to ${JSON.stringify(howTo)}; command ${JSON.stringify(command)}; button ${JSON.stringify(((await button.first().textContent()) ?? '').trim())}; git's words contain "bat-askpass: refused host-key" ${detail.includes('bat-askpass: refused host-key')} (${detail.split('\n').length} lines); screenshot ${await shot(page, `${P.toLowerCase()}9-error-host-key.png`, failure)}`)
    expect(isText('git.remote.reason.host-key', r.text)).toBe(true)
    expect(isText('git.remote.howTo.host-key', howTo)).toBe(true)
    expect(command).toBe('git fetch')
    expect(detail).toContain('bat-askpass: refused host-key')
    expect(await button.count()).toBe(1)
    expect(isText('git.remote.openInTerminal', await button.first().textContent())).toBe(true)
    // "Open in terminal": a new tab in this workspace with `git fetch` typed, not run
    const idsBefore = await terminalIds(page)
    await button.first().click()
    let created = ''
    await expect.poll(async () => { created = (await terminalIds(page)).find(id => !idsBefore.includes(id)) ?? ''; return created }, { timeout: 30_000 }).not.toBe('')
    await expect.poll(async () => (await screenOf(page, created)).some(l => l.includes('git fetch')), { timeout: 30_000 }).toBe(true)
    await page.waitForTimeout(4_000)
    const screen = await screenOf(page, created)
    const last = screen.at(-1) ?? ''
    const promptShown = screen.some(l => /authenticity of host|continue connecting|Host key verification/i.test(l))
    const newEvents = ssh!.events().slice(eventsBefore)
    const knownSize = await h.emptyKnownHostsSize()
    ev(`new tab: ${screen.length} non-empty lines, "git fetch" on the last one (the prompt line) ${last.includes('git fetch')}; 4 s later: an ssh prompt on the screen ${promptShown}, connections to the SSH server ${newEvents.filter(e => e.event === 'connect').length}, empty known_hosts still ${knownSize} bytes (typed, not run); screenshot ${await shot(page, `${P.toLowerCase()}5-terminal-prefilled.png`)}`)
    expect(last.includes('git fetch'), 'the command is on the last line (the prompt line), nothing printed after it').toBe(true)
    expect(promptShown).toBe(false)
    expect(newEvents.filter(e => e.event === 'connect')).toEqual([])
    expect(knownSize).toBe(0)
    // back to the Git tab for the next cases
    await page.locator('.workspace-container.active .workspace-tab-btn').filter({ hasText: /^\s*Git\s*$/ }).first().click()
    void inst
  })

  await sshCase(`${P}6`, 'passphrase', async (r) => {
    const failure = page.locator(`${BAR} .git-remote-failure`)
    const howTo = ((await failure.locator('.git-remote-howto').textContent()) ?? '').trim()
    const command = ((await failure.locator('.git-remote-command').textContent()) ?? '').trim()
    const detail = ((await failure.locator('.git-remote-detail').textContent()) ?? '').trim()
    const keyQueried = ssh!.events().some(e => e.event === 'publickey' && e.key === 'key1')
    ev(`explanation ${JSON.stringify(r.text)}; how to ${JSON.stringify(howTo)}; command ${JSON.stringify(command)}; git's words contain "bat-askpass: refused passphrase" ${detail.includes('bat-askpass: refused passphrase')}; the server accepted the key's public half (so ssh needed the passphrase) ${keyQueried}; screenshot ${await shot(page, `${P.toLowerCase()}6-error-passphrase.png`, failure)}`)
    expect(isText('git.remote.reason.ssh-key', r.text)).toBe(true)
    expect(isText('git.remote.howTo.ssh-key', howTo)).toBe(true)
    expect(command).toBe('ssh-add')
    expect(detail).toContain('bat-askpass: refused passphrase')
    expect(keyQueried).toBe(true)
  })

  await runCase(`${P}7`, async () => {
    const indexOf = async (file: string) => (await h.git(h.repo, ['show', `:${file}`])).out
    await h.write(h.repo, FILE_HUNK, lf(changed(HUNK_BASE, HUNK_LINES)))
    await refreshPanel(page, 'main')
    await openWorking(page)
    await expectUi(page, [], [FILE_HUNK])
    await rowOf(page, FILE_HUNK, false).locator('.git-file-name').click()
    const unstagedView = page.locator('.git-hunk-view[data-side="unstaged"]')
    await expect(unstagedView.locator('.git-hunk-header')).toHaveCount(2, { timeout: 30_000 })
    const headers = (await unstagedView.locator('.git-hunk-header-text').allTextContents()).map(s => s.trim())
    const stageLabels = (await unstagedView.locator('.git-hunk-btn').allTextContents()).map(s => s.trim())
    ev(`${FILE_HUNK} (LF, lines 2 and 19 changed) → Changes side: ${headers.length} hunks ${JSON.stringify(headers)}, buttons ${JSON.stringify(stageLabels)}; caption ${JSON.stringify(((await unstagedView.locator('.git-hunk-caption').textContent()) ?? '').trim())}; screenshot ${await shot(page, `${P.toLowerCase()}9-hunk-diff.png`, page.locator('.git-diff-view'))}`)
    expect(stageLabels.every(l => isText('git.hunk.stage', l))).toBe(true)
    const t0 = Date.now()
    await unstagedView.locator('.git-hunk-btn').first().click()
    await expect.poll(async () => (await indexOf(FILE_HUNK)).equals(lf(changed(HUNK_BASE, [HUNK_LINES[0]]))), { timeout: 30_000 }).toBe(true)
    const stagedMs = Date.now() - t0
    await expectUi(page, [FILE_HUNK], [FILE_HUNK])
    await expect(unstagedView.locator('.git-hunk-header')).toHaveCount(1, { timeout: 30_000 })
    ev(`"Stage hunk" on the first → \`git show :${FILE_HUNK}\` = the base with only line 2 changed (${stagedMs} ms); the file is in Staged and in Changes; the Changes side shows 1 hunk left`)
    await rowOf(page, FILE_HUNK, true).locator('.git-file-name').click()
    const stagedView = page.locator('.git-hunk-view[data-side="staged"]')
    await expect(stagedView.locator('.git-hunk-header')).toHaveCount(1, { timeout: 30_000 })
    const unstageLabel = ((await stagedView.locator('.git-hunk-btn').first().textContent()) ?? '').trim()
    expect(isText('git.hunk.unstage', unstageLabel)).toBe(true)
    await stagedView.locator('.git-hunk-btn').first().click()
    await expect.poll(async () => (await indexOf(FILE_HUNK)).equals(lf(HUNK_BASE)), { timeout: 30_000 }).toBe(true)
    await expectUi(page, [], [FILE_HUNK])
    const work = fs.existsSync(path.join(h.repo, FILE_HUNK)) ? fs.readFileSync(path.join(h.repo, FILE_HUNK)) : (await h.git(h.repo, ['cat-file', '--filters', `HEAD:${FILE_HUNK}`])).out
    ev(`Staged side: 1 hunk, button ${JSON.stringify(unstageLabel)} → \`git show :${FILE_HUNK}\` = the base again; the file is only in Changes${h.id === 'A' ? `; the work file still has both changes ${work.equals(lf(changed(HUNK_BASE, HUNK_LINES)))}` : ''}`)
    // CRLF, once
    await h.write(h.repo, FILE_CRLF, crlf(changed(CRLF_BASE, HUNK_LINES)))
    await refreshPanel(page, 'main')
    await openWorking(page)
    await expectUi(page, [], [FILE_CRLF, FILE_HUNK])
    await rowOf(page, FILE_CRLF, false).locator('.git-file-name').click()
    await expect(unstagedView.locator('.git-hunk-header')).toHaveCount(2, { timeout: 30_000 })
    const crLeak = await unstagedView.locator('.git-diff-line').evaluateAll(els => els.filter(e => (e.textContent ?? '').includes('\r')).length)
    await unstagedView.locator('.git-hunk-btn').first().click()
    const want = crlf(changed(CRLF_BASE, [HUNK_LINES[0]]))
    await expect.poll(async () => (await indexOf(FILE_CRLF)).equals(want), { timeout: 30_000 }).toBe(true)
    const got = await indexOf(FILE_CRLF)
    ev(`${FILE_CRLF} (CRLF, core.autocrlf false) → 2 hunks, first staged → \`git show :${FILE_CRLF}\` = the base with only row 2 changed, byte for byte (${got.length} bytes, ${got.toString('latin1').split('\r\n').length - 1} CRLF, bare LF ${got.toString('latin1').replace(/\r\n/g, '').includes('\n')}); diff lines showing a CR: ${crLeak}`)
    expect(got.toString('latin1').replace(/\r\n/g, '').includes('\n')).toBe(false)
    await must(h, h.repo, ['reset', '-q', '--hard', 'HEAD'])
  })

  return { detail5 }
}

async function conflictScene(h: Host): Promise<string> {
  await must(h, h.repo, ['checkout', '-q', '-b', 't1215-side'])
  await commitFile(h, h.repo, FILE_CONFLICT, Buffer.from('side\n'), 'T1215 side')
  await must(h, h.repo, ['checkout', '-q', 'main'])
  await commitFile(h, h.repo, FILE_CONFLICT, Buffer.from('main\n'), 'T1215 main change')
  const merge = await h.git(h.repo, ['merge', '-q', '--no-edit', 't1215-side'])
  const status = (await must(h, h.repo, ['status', '--porcelain=v1'])).trim()
  return `git merge → exit ${merge.code}; status ${JSON.stringify(status)}`
}

async function conflictUi(page: Page): Promise<{ header: string; badge: string; status: string; inProgress: boolean; button: Locator }> {
  await refreshPanel(page, 'main')
  await openWorking(page)
  const header = page.locator('.git-working-changes .git-change-group-conflicts')
  await expect(header).toBeVisible({ timeout: 30_000 })
  const row = page.locator('.git-working-changes .git-change-item.git-change-conflict').first()
  return {
    header: ((await header.textContent()) ?? '').trim(),
    badge: ((await row.locator('.git-conflict-badge').textContent()) ?? '').trim(),
    status: ((await row.locator('.git-file-status-conflict').textContent()) ?? '').trim(),
    inProgress: await page.locator(`${BAR} .git-remote-in-progress`).isVisible(),
    button: page.locator('.git-conflict-bar .git-conflict-open-btn'),
  }
}

// ── suite ──

test.skip(!ENABLED, 'opt-in: set BAT_E2E_T1215=1 (T1215)')
test.skip(process.platform !== 'win32', 'Windows host only')

let userBatBefore: number[] = []
let windowsBefore: Record<string, string> = {}

test.beforeAll(async () => {
  fs.mkdirSync(shotsDir(), { recursive: true })
  userBatBefore = userBatPids(await processTable())
  windowsBefore = userWindowsState()
})

test.afterAll(async () => {
  const log = (m: string) => console.log(`[t1215] ${m}`)
  const table = await processTable()
  const userBatAfter = userBatPids(table)
  const stillRunning = userBatBefore.filter(p => userBatAfter.includes(p))
  log(`the user's BAT processes: ${userBatBefore.length} before, ${stillRunning.length} of them still running after${stillRunning.length === userBatBefore.length ? ' (untouched)' : ' — SOME ENDED'}`)
  const ours = table.filter(p => (p.CommandLine ?? '').includes(RUNTIME_MARK) || (p.CommandLine ?? '').includes('bat-t1215-'))
  log(`processes with --runtime=${RUNTIME_MARK}* or a bat-t1215- work dir: ${ours.length}`)
  const appData = process.env.APPDATA || path.join(os.homedir(), 'AppData', 'Roaming')
  const dirs = fs.readdirSync(appData).filter(n => n.toLowerCase().includes(RUN_TAG))
  log(`*${RUN_TAG}* directories under <appData>: ${dirs.length}${dirs.length ? ` ${JSON.stringify(dirs)}` : ''}`)
  const temps = fs.readdirSync(os.tmpdir()).filter(n => /^bat-t1215-[ab]-/i.test(n))
  log(`<temp>/bat-${RUN_TAG}-[ab]-* work dirs left: ${temps.length}`)
  const windowsAfter = userWindowsState()
  const windowsSame = Object.keys(windowsBefore).every(k => windowsBefore[k] === windowsAfter[k])
  log(`the user's ~/.ssh and ~/.gitconfig (hashes): ${windowsSame ? 'unchanged' : `CHANGED ${JSON.stringify({ before: windowsBefore, after: windowsAfter })}`}`)
  const file = path.join(shotsDir(), 't1215-results.json')
  let earlier: CaseResult[] = []
  try { earlier = (JSON.parse(fs.readFileSync(file, 'utf8')) as { cases?: CaseResult[] }).cases ?? [] } catch { /* first worker */ }
  const results = {
    underTest: E2E_EXECUTABLE ? 'installed' : 'source build',
    userBat: { before: userBatBefore.length, stillRunning: stillRunning.length },
    userWindows: windowsSame ? 'unchanged' : 'changed',
    leftovers: { processes: ours.length, appDataDirs: dirs, tempDirs: temps.length },
    cases: [...earlier, ...allCases],
  }
  try { fs.writeFileSync(file, JSON.stringify(results, null, 2)) } catch { /* evidence only */ }
  for (const c of allCases) log(`${c.id}: ${c.verdict}${c.error ? ` — ${c.error}` : ''}`)
  expect(stillRunning.length, "the user's BAT processes are untouched").toBe(userBatBefore.length)
  expect(ours.length, `no ${RUNTIME_MARK} process left`).toBe(0)
  expect(dirs, `no *${RUN_TAG}* runtime directory left`).toEqual([])
  expect(temps, 'no work dir left').toEqual([])
  expect(windowsSame, "the user's ~/.ssh and ~/.gitconfig are untouched").toBe(true)
})

/** HOME / global git config in `tmp`, no system config, no inherited GIT_* / SSH_* / GCM_*. */
function gitEnvFor(tmp: string): { app: Record<string, string>; setup: NodeJS.ProcessEnv } {
  const home = path.join(tmp, 'home')
  fs.mkdirSync(home, { recursive: true })
  const global = path.join(home, '.gitconfig')
  fs.writeFileSync(global, '')
  const app = { HOME: home, GIT_CONFIG_GLOBAL: global, GIT_CONFIG_NOSYSTEM: '1' }
  const setup: NodeJS.ProcessEnv = {}
  for (const [k, v] of Object.entries(process.env)) if (!DROP_ENV.some(r => r.test(k)) && !k.startsWith('BAT_') && !k.startsWith('CT_')) setup[k] = v
  Object.assign(setup, app, { GIT_TERMINAL_PROMPT: '0' })
  return { app, setup }
}

test('T1215 A: local window — fetch / pull / push, refusing askpass, hunk stage, conflict marking', async () => {
  test.setTimeout(900_000)
  const log = testLogger('t1215-a')
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), `bat-${RUN_TAG}-a-`))
  const redact = (s: string) => s.split(tmp).join('<temp>').split(tmp.replace(/\\/g, '/')).join('<temp>').split(os.homedir()).join('<home>')
  const { cases, ev, runCase } = caseRecorder(log, redact)
  const expected = expectedInstalledVersion(E2E_EXECUTABLE)
  log(`under test: ${E2E_EXECUTABLE ? 'installed build' : 'source build'}; expected version ${expected.version ?? 'none'} (${expected.source})`)
  expect(expected.version, 'the version under test (BAT_E2E_EXPECT_VERSION or the installed resources/package.json)').not.toBeNull()
  const env = gitEnvFor(tmp)
  let inst: IsolatedInstance | undefined
  let sshServer: SshServer | null = null
  try {
    const started = await startSshServer(tmp, log)
    const sshSkip = 'unavailable' in started ? `temporary SSH server: ${started.unavailable}` : ''
    if (!('unavailable' in started)) {
      sshServer = started
      fs.writeFileSync(path.join(started.dir, 'known'), `[127.0.0.1]:${started.port} ${started.hostPub}\n`)
    }
    let userData = ''
    const h = localHost(tmp, env.setup, () => userData, sshServer)
    log(redact(await seedRepos(h)))
    inst = await launchIsolated(`${RUN_TAG}-a`, log, { env: env.app, dropEnv: DROP_ENV })
    userData = inst.userData
    const { app, win } = inst
    const actualVersion = await app.evaluate(({ app: a }) => a.getVersion())
    log(`app.getVersion() = ${actualVersion}; expected ${expected.version}`)
    expect(actualVersion).toBe(expected.version)
    await interceptOpenInEditor(inst)
    const askpass = E2E_EXECUTABLE ? path.join(path.dirname(E2E_EXECUTABLE), 'resources', 'scripts', 'bat-git-askpass.sh') : ''
    log(`installed askpass script: ${askpass ? (fs.existsSync(askpass) ? `present (${fs.statSync(askpass).size} bytes)` : 'MISSING') : 'source build'}`)
    await expect.poll(async () => (await win.evaluate(async () => (window as AnyApi).electronAPI.workspace.load())) !== null, { timeout: 30_000 }).toBe(true)
    const WS = 'e2e-t1215-local-repo'
    expect(await win.evaluate(async (data) => (window as AnyApi).electronAPI.workspace.save(data), JSON.stringify({
      workspaces: [{ id: WS, name: WS, folderPath: h.repo, createdAt: Date.now() }],
      activeWorkspaceId: WS, activeGroup: null,
      terminals: [{ id: 'e2e-t1215-local-shell', workspaceId: WS, type: 'terminal', title: 'T1215 shell', cwd: h.repo }],
      activeTerminalId: 'e2e-t1215-local-shell',
    }))).toBe(true)
    await win.reload()
    await win.waitForLoadState('domcontentloaded')
    await expect(win.locator('.workspace-item.active', { hasText: WS })).toHaveCount(1, { timeout: 30_000 })
    await win.locator('.workspace-container.active .workspace-tab-btn').filter({ hasText: /^\s*Git\s*$/ }).first().click()
    await expect(win.locator(BAR)).toBeVisible({ timeout: 30_000 })
    const credHelpers = await h.git(h.repo, ['config', '--get-all', 'credential.helper'])
    log(`git for the panel: system config off, global config = an empty temp file; credential.helper ${credHelpers.code === 0 ? JSON.stringify(credHelpers.out.toString().trim()) : 'none'}; ssh for cases 5 / 6: Git for Windows' ssh.exe with temp -F / known_hosts / key`)

    await hostCases({ h, page: win, inst, ssh: sshServer, sshSkip, ev, runCase, remote: false })

    await runCase('A8', async () => {
      ev(await conflictScene(h))
      const ui = await conflictUi(win)
      const changes = await uiChanges(win)
      ev(`conflict group ${JSON.stringify(ui.header)}; row status ${JSON.stringify(ui.status)} badge ${JSON.stringify(ui.badge)}; conflicts ${JSON.stringify(changes.conflicts)} staged ${JSON.stringify(changes.staged)} changes ${JSON.stringify(changes.unstaged)}; merge in progress row ${ui.inProgress}; "Open in VS Code" enabled ${await ui.button.isEnabled()} title ${JSON.stringify(await ui.button.getAttribute('title'))}; screenshot ${await shot(win, 'a8-conflict.png', win.locator('.git-panel'))}`)
      expect(texts('git.write.conflicts').some(t => ui.header.startsWith(t))).toBe(true)
      expect(isText('git.write.conflictBadge', ui.badge)).toBe(true)
      expect(ui.status).toBe('!')
      expect(changes.conflicts).toEqual([FILE_CONFLICT])
      expect(changes.staged).toEqual([])
      expect(changes.unstaged).toEqual([])
      expect(ui.inProgress).toBe(true)
      await expect(ui.button).toBeEnabled()
      expect(isText('git.write.openInVscode', await ui.button.textContent())).toBe(true)
      await ui.button.click()
      await expect.poll(async () => (await openInEditorCalls(inst!)).length, { timeout: 10_000 }).toBe(1)
      const call = (await openInEditorCalls(inst!))[0]
      ev(`clicked → shell:open-in-editor called once (recorded, VS Code not started): folder = the repo ${path.resolve(call[0] ?? '').toLowerCase() === path.resolve(h.repo).toLowerCase()}, editor ${JSON.stringify(call[1])}; no error line ${(await win.locator('.git-conflict-bar .git-write-error').count()) === 0}`)
      expect(path.resolve(call[0] ?? '').toLowerCase()).toBe(path.resolve(h.repo).toLowerCase())
      expect(call[1]).toBe('code')
      await must(h, h.repo, ['merge', '--abort'])
    })
    const remoteLines = await h.remoteLog()
    log(`[git-remote] lines in the isolated instance log: ${remoteLines.length}; any temp path / key / passphrase in them: ${remoteLines.some(l => l.includes(tmp) || l.includes('bat-t1215') || l.includes('t1215-'))}`)
    allCases.push({ id: 'A-log', verdict: remoteLines.length > 0 && !remoteLines.some(l => l.includes(tmp) || l.includes('bat-t1215') || /ssh:\/\//.test(l)) ? 'PASS' : 'FAIL', ms: 0, evidence: [`${remoteLines.length} [git-remote] lines, shape ${JSON.stringify(remoteLines.slice(0, 3))}`] })
    cases.push(allCases.at(-1)!)
  } finally {
    if (inst) await closeIsolated(inst, log).catch(e => log(`closeIsolated: ${String(e)}`))
    if (sshServer) await sshServer.stop()
    fs.rmSync(tmp, { recursive: true, force: true, maxRetries: 20, retryDelay: 200 })
    log(`Windows temp (repos, SSH server, keys, home) removed: ${!fs.existsSync(tmp)}`)
  }
  expect(cases.filter(c => c.verdict === 'FAIL').map(c => c.id)).toEqual([])
})

test('T1215 B: WSL remote window — cases 1–7, askpass in the server bundle, "Open in VS Code" disabled', async () => {
  test.skip(!distroRunning(), `WSL distro ${DISTRO} is not running (this test never starts it)`)
  test.setTimeout(900_000)
  const log = testLogger('t1215-b')
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), `bat-${RUN_TAG}-b-`))
  const redact = (s: string) => s.split(tmp).join('<temp>').split(tmp.replace(/\\/g, '/')).join('<temp>').split(os.homedir()).join('<home>')
  const { cases, ev, runCase } = caseRecorder(log, redact)
  const expected = expectedInstalledVersion(E2E_EXECUTABLE)
  expect(expected.version, 'the version under test').not.toBeNull()
  const version = expected.version!
  const before = await wsl(USER_STATE)
  log(`WSL before: ${before.replace(/\n/g, ' | ')}`)
  expect(section(before, 'root'), '/tmp/bat-e2e-t1215* already exists: a previous run did not clean up').toBe('0')
  const env = gitEnvFor(tmp)
  const token = `t1215-${randomBytes(18).toString('base64url')}`
  let port = 0
  let inst: IsolatedInstance | undefined
  let sshServer: SshServer | null = null
  try {
    const bundle = serverBundle(version, tmp, log)
    const installed = await installBundle(bundle.tarball)
    log(`install: ${installed.replace(/\n/g, ' | ')}`)
    expect(installed).toContain('hunk handlers present')
    expect(installed).toContain(`bundle version ${version}`)

    const started = await startSshServer(tmp, log)
    let sshSkip = 'unavailable' in started ? `temporary SSH server: ${started.unavailable}` : ''
    let reachable = false
    if (!('unavailable' in started)) {
      sshServer = started
      // the inner bash gets the port as $0 (a `bash -c` script sees its first extra argument as $0)
      const probe = await wsl(`timeout 5 bash -c 'exec 3<>"/dev/tcp/127.0.0.1/$0" && head -c 7 <&3' "$1" 2>/dev/null || echo unreachable`, [String(started.port)])
      reachable = probe.startsWith('SSH-2.0')
      log(`WSL → Windows 127.0.0.1:${started.port}: ${reachable ? 'reachable (mirrored networking), banner SSH-2.0' : `NOT reachable (${probe.trim().slice(0, 60)})`}`)
      if (!reachable) sshSkip = `the distro cannot reach the temporary SSH server on the Windows loopback (probe: ${probe.trim().slice(0, 60)}); WSL networking is probably not mirrored`
      const known = `[127.0.0.1]:${started.port} ${started.hostPub}\n`
      const copy = await wsl(`set -e; S=${ROOT}/ssh; printf %s "$1" | base64 -d > $S/plain; printf %s "$2" | base64 -d > $S/enc; printf %s "$3" > $S/known; : > $S/empty_known; chmod 600 $S/plain $S/enc; echo ok`,
        [fs.readFileSync(path.join(started.dir, 'plain')).toString('base64'), fs.readFileSync(path.join(started.dir, 'enc')).toString('base64'), known])
      expect(copy.trim()).toBe('ok')
    }
    await wsl(`mkdir -p ${ROOT}/setup-home && : > ${ROOT}/setup-home/.gitconfig`)
    const h = wslHost(reachable, sshServer)
    log(await seedRepos(h))
    port = await freePort()
    const serverStarted = await startServer(port, token)
    log(`test server on 127.0.0.1:${port}: ${serverStarted.trim().replace(/\n/g, ' | ')}`)
    expect(serverStarted).toContain('listening')
    const fp = (await wsl(`${certFingerprintSed} ${ROOT}/srv/data/server-cert.json`)).trim()
    expect(fp).toMatch(/^[0-9A-F:]{95}$/i)

    inst = await launchIsolated(`${RUN_TAG}-b`, log, { env: env.app, dropEnv: DROP_ENV })
    const { app, win } = inst
    const actualVersion = await app.evaluate(({ app: a }) => a.getVersion())
    log(`app.getVersion() = ${actualVersion}; expected ${version}`)
    expect(actualVersion).toBe(version)
    await interceptOpenInEditor(inst)
    await expect.poll(async () => (await win.evaluate(async () => (window as AnyApi).electronAPI.workspace.load())) !== null, { timeout: 30_000 }).toBe(true)
    const profileId = await win.evaluate(async ({ p, t, f, d }) => {
      const api = (window as AnyApi).electronAPI
      const created = await api.profile.create('e2e-t1215 WSL', { type: 'remote', remoteHost: '127.0.0.1', remotePort: p, remoteToken: t, remoteFingerprint: f })
      await api.profile.update(created.id, { targetOS: 'wsl-linux', wslDistro: d, wslKeepAlive: false })
      return created.id as string
    }, { p: port, t: token, f: fp, d: DISTRO })
    const opened = await win.evaluate(async (id) => (window as AnyApi).electronAPI.app.openNewInstance(id), profileId) as { windowIds?: string[]; error?: string }
    expect(opened.error).toBeUndefined()
    const needle = `windowId=${encodeURIComponent(opened.windowIds![0])}`
    let found: Page | undefined
    await expect.poll(() => (found = app.windows().find(p => p.url().includes(needle))) !== undefined, { timeout: 30_000 }).toBe(true)
    const page = found!
    await page.waitForLoadState('domcontentloaded')
    const connectedOf = (pg: Page) => pg.evaluate(async () => ((await (window as AnyApi).electronAPI.remote.clientStatus()) as { connected: boolean }).connected)
    await expect.poll(() => connectedOf(page), { timeout: 60_000 }).toBe(true)
    const WS = 'e2e-t1215-wsl-repo'
    expect(await page.evaluate(async (data) => (window as AnyApi).electronAPI.workspace.save(data), JSON.stringify({
      workspaces: [{ id: WS, name: WS, folderPath: WSL_REPO, createdAt: Date.now() }],
      activeWorkspaceId: WS, activeGroup: null,
      terminals: [{ id: 'e2e-t1215-wsl-shell', workspaceId: WS, type: 'terminal', title: 'T1215 WSL shell', cwd: WSL_REPO }],
      activeTerminalId: 'e2e-t1215-wsl-shell',
    }))).toBe(true)
    await page.reload()
    await page.waitForLoadState('domcontentloaded')
    await expect.poll(() => connectedOf(page), { timeout: 60_000 }).toBe(true)
    await expect(page.locator('.workspace-item.active', { hasText: WS })).toHaveCount(1, { timeout: 30_000 })
    await page.locator('.workspace-container.active .workspace-tab-btn').filter({ hasText: /^\s*Git\s*$/ }).first().click()
    await expect(page.locator(BAR)).toBeVisible({ timeout: 30_000 })
    log(`remote window connected (wsl-linux profile, ${DISTRO}, wslKeepAlive false); server: released bundle ${bundle.source}`)

    const { detail5 } = await hostCases({ h, page, inst, ssh: sshServer, sshSkip, ev, runCase, remote: true })

    await runCase('B10', async () => {
      const mode = (await wsl(`stat -c %a ${ROOT}/install/scripts/bat-git-askpass.sh`)).trim()
      const cls = /bat-askpass: refused (\S+)/.exec(detail5)?.[1] ?? ''
      ev(`server bundle scripts/bat-git-askpass.sh mode ${mode}; B5 stderr class ${cls ? JSON.stringify(cls) : '(B5 did not run)'}`)
      expect(mode).toBe('755')
      if (!cls) { ev(`SKIP for the stderr class: ${sshSkip}`); return }
      expect(cls).toBe('host-key')
    })

    await runCase('B11', async () => {
      ev(await conflictScene(h))
      const ui = await conflictUi(page)
      const reason = ((await page.locator('.git-conflict-bar .git-conflict-bar-remote').textContent()) ?? '').trim()
      const changes = await uiChanges(page)
      ev(`conflict group ${JSON.stringify(ui.header)}; row status ${JSON.stringify(ui.status)} badge ${JSON.stringify(ui.badge)}; conflicts ${JSON.stringify(changes.conflicts)}; "Open in VS Code" enabled ${await ui.button.isEnabled()}; reason ${JSON.stringify(reason)}; title ${JSON.stringify(await ui.button.getAttribute('title'))}; screenshot ${await shot(page, 'b11-conflict-remote.png', page.locator('.git-panel'))}`)
      expect(texts('git.write.conflicts').some(t => ui.header.startsWith(t))).toBe(true)
      expect(isText('git.write.conflictBadge', ui.badge)).toBe(true)
      expect(changes.conflicts).toEqual([FILE_CONFLICT])
      await expect(ui.button).toBeDisabled()
      expect(isText('git.write.openInVscodeRemote', reason)).toBe(true)
      await ui.button.click({ force: true }).catch(() => undefined)
      await page.waitForTimeout(1_000)
      const calls = await openInEditorCalls(inst!)
      ev(`forced click on the disabled button → shell:open-in-editor calls ${calls.length}`)
      expect(calls).toEqual([])
      await must(h, h.repo, ['merge', '--abort'])
    })

    const serverLines = await h.remoteLog()
    log(`[git-remote] lines on the test server: ${serverLines.length} ${JSON.stringify(serverLines.slice(0, 4))}`)
    allCases.push({ id: 'B-log', verdict: serverLines.length > 0 && !serverLines.some(l => l.includes('bat-e2e-t1215') || /ssh:\/\//.test(l)) ? 'PASS' : 'FAIL', ms: 0, evidence: [`${serverLines.length} [git-remote] lines on the server, none with a path or URL`] })
    cases.push(allCases.at(-1)!)
    const sshd = (await wsl('command -v sshd /usr/sbin/sshd 2>/dev/null | head -1; true')).trim()
    allCases.push({ id: 'C', verdict: 'SKIP', ms: 0, evidence: [sshd ? `sshd present (${sshd}); C not automated by this spec` : 'no sshd in the distro (openssh-server not installed; installing needs sudo / apt, which T1215 forbids)'] })
  } finally {
    if (inst) await closeIsolated(inst, log).catch(e => log(`closeIsolated: ${String(e)}`))
    if (sshServer) await sshServer.stop()
    log(`WSL stop: server ${(await stopServer()).trim()}`)
    log(`WSL cleanup: ${(await cleanupWsl()).trim().replace(/\n/g, ' | ')}`)
    fs.rmSync(tmp, { recursive: true, force: true, maxRetries: 20, retryDelay: 200 })
    log(`Windows temp removed: ${!fs.existsSync(tmp)}`)
    const after = await wsl(USER_STATE)
    const compare: Record<string, string> = {}
    for (const key of USER_STATE_KEYS) compare[key] = section(before, key) === section(after, key) ? 'same' : `before ${JSON.stringify(section(before, key))} after ${JSON.stringify(section(after, key))}`
    const listeners = section(after, 'listeners').split(' ')
    compare.port = port && listeners.includes(`127.0.0.1:${port}`) ? 'a listener left on the test port' : 'closed'
    log(`WSL user environment after: ${JSON.stringify(compare)}`)
    allCases.push({ id: 'B-env', verdict: Object.entries(compare).every(([k, v]) => v === (k === 'port' ? 'closed' : 'same')) ? 'PASS' : 'FAIL', ms: 0, evidence: [JSON.stringify(compare)] })
    cases.push(allCases.at(-1)!)
  }
  expect(cases.filter(c => c.verdict === 'FAIL').map(c => c.id)).toEqual([])
})

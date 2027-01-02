// @vitest-environment node
/**
 * T1212 (PLAN-081): `git:sync-state` / `git:fetch` / `git:pull` / `git:push` / `git:remote-progress` /
 * `git:cancel` / `git:abort-operation`, the refusing askpass (scripts/bat-git-askpass.sh,
 * electron/git/vscode-git/askpass-env.ts) and the commit's askpass / GPG timeout.
 *
 * Real git against `mkdtemp` repos with a `file://` bare remote; every git child gets its own `HOME`,
 * `GIT_CONFIG_GLOBAL` and `GIT_CONFIG_NOSYSTEM=1` (no user / system config, no credential manager window).
 * A fake `core.sshCommand` (a node script) stands in for ssh where a test needs one: it records the env it
 * got, or writes nothing for a while (idle timeout / cancel). No network, no real remote.
 */
import { execFileSync, spawnSync } from 'child_process'
import * as fs from 'fs'
import * as os from 'os'
import * as path from 'path'
import { pathToFileURL } from 'url'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { askpassScriptDirs, defaultAskpassScript, gitRemoteOwner, registerGitHandlers, type GitHandlerDeps } from '../handlers/git'
import type { HandlerContext, SharedHandler } from '../handlers/types'
import { HELPER_CHANNEL_ROLES } from '../remote/helper-capability'
import { PROXIED_CHANNELS } from '../remote/protocol'
import { BAT_GIT_ASKPASS_SCRIPT, askpassRefusals, envHas, findAskpassScript, refusingAskpassEnv } from '../git/vscode-git/askpass-env'
import { GIT_REMOTE_TIMEOUTS_MS, formatGitRemoteLog } from '../git/vscode-git/bat-git-service'
import { BatGitErrorCodes, GitError } from '../git/vscode-git/git'
import { GitErrorCodes } from '../git/vscode-git/constants'
import { CancellationError } from '../git/vscode-git/vscode-shim'
import { ProgressReader, classifyGitFailure, isSafeRefName, maskUrlCredentials, parsePushPorcelain, pushWasRejected, stripProgressLines } from '../git/vscode-git/git-remote-model'

const REMOTE_CHANNELS = ['git:sync-state', 'git:fetch', 'git:pull', 'git:push', 'git:remote-progress', 'git:cancel', 'git:abort-operation'] as const
const LOCAL: HandlerContext = { windowId: 'w1' }
const OTHER_WINDOW: HandlerContext = { windowId: 'w2' }
const HELPER_TOWER: HandlerContext = { windowId: null, helper: { terminalId: 't-tower', role: 'tower' } }
const HELPER_WORKER: HandlerContext = { windowId: null, helper: { terminalId: 't-worker', role: 'worker', towerId: 't-tower' } }
const REPO_ROOT = path.resolve(__dirname, '..', '..')
const ASKPASS = path.join(REPO_ROOT, 'scripts', BAT_GIT_ASKPASS_SCRIPT)
const isWin = process.platform === 'win32'
const slash = (p: string) => p.replace(/\\/g, '/')

const created: string[] = []
let home = ''
let ENV: NodeJS.ProcessEnv = {}
let globalConfig = ''
let opCounter = 0
const opId = () => `t1212op${String(++opCounter).padStart(4, '0')}`

beforeAll(() => {
  home = fs.mkdtempSync(path.join(os.tmpdir(), 'bat-t1212-home-'))
  created.push(home)
  globalConfig = path.join(home, 'gitconfig')
  fs.writeFileSync(globalConfig, '[user]\n\tname = t1212\n\temail = t1212@localhost\n[init]\n\tdefaultBranch = main\n[commit]\n\tgpgsign = false\n[core]\n\tautocrlf = false\n')
  ENV = { ...process.env, HOME: home, GIT_CONFIG_GLOBAL: globalConfig, GIT_CONFIG_NOSYSTEM: '1' }
  for (const key of Object.keys(ENV)) {
    if (/^(GIT_ASKPASS|SSH_ASKPASS|SSH_ASKPASS_REQUIRE|GIT_SSH|GIT_SSH_COMMAND|SSH_AUTH_SOCK|GIT_DIR|GIT_WORK_TREE|GIT_INDEX_FILE)$/i.test(key)) delete ENV[key]
  }
})
afterAll(() => {
  for (const dir of created) fs.rmSync(dir, { recursive: true, force: true, maxRetries: 10, retryDelay: 300 })
})

function git(cwd: string, ...args: string[]): string {
  return execFileSync('git', ['-C', cwd, ...args], { encoding: 'utf-8', timeout: 15_000, windowsHide: true, env: ENV })
}

function tmp(label: string): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), `bat-t1212-${label}-`))
  created.push(dir)
  return dir
}

/** bare remote + clone A (one commit pushed) + clone B; both clones track origin/main. */
function makeRemotePair(label: string) {
  const base = tmp(label)
  const bare = path.join(base, 'remote.git')
  execFileSync('git', ['init', '-q', '--bare', bare], { timeout: 15_000, windowsHide: true, env: ENV })
  // Git for Windows 2.56 reads `file:///C:/…` as `/C:/…` (not a repository); `file://C:/…` works
  const url = isWin ? `file://${slash(bare)}` : pathToFileURL(bare).href
  const a = path.join(base, 'a')
  const b = path.join(base, 'b')
  execFileSync('git', ['clone', '-q', url, a], { timeout: 15_000, windowsHide: true, env: ENV })
  fs.writeFileSync(path.join(a, 'base.txt'), 'base\n')
  git(a, 'add', 'base.txt')
  git(a, 'commit', '-q', '-m', 'base')
  git(a, 'push', '-q', '-u', 'origin', 'main')
  execFileSync('git', ['clone', '-q', url, b], { timeout: 15_000, windowsHide: true, env: ENV })
  return { base, bare, url, a, b }
}

function commitFile(repo: string, name: string, content: string, message: string) {
  fs.writeFileSync(path.join(repo, name), content)
  git(repo, 'add', name)
  git(repo, 'commit', '-q', '-m', message)
}

function makeHandlers(overrides: Partial<GitHandlerDeps> = {}) {
  const handlers = new Map<string, SharedHandler>()
  const lines: string[] = []
  registerGitHandlers((channel, handler) => { handlers.set(channel, handler) }, {
    getGithubCliPath: () => undefined,
    getEnv: () => ENV,
    logGitWrite: line => lines.push(line),
    getAskpassScript: () => ASKPASS,
    ...overrides,
  })
  const invoke = (channel: string, ctx: HandlerContext, ...args: unknown[]) => {
    const handler = handlers.get(channel)
    if (!handler) throw new Error(`no handler ${channel}`)
    return Promise.resolve(handler(ctx, ...args)) as Promise<any>
  }
  return { invoke, lines }
}

/** A node script git runs as `core.sshCommand`. */
function fakeSsh(dir: string, body: string): string {
  const file = path.join(dir, `fake-ssh-${++opCounter}.cjs`)
  fs.writeFileSync(file, body)
  return `"${slash(process.execPath)}" "${slash(file)}"`
}

/** `sh` to run the askpass script with (Windows: Git for Windows' own). */
function findSh(): string | null {
  if (!isWin) return 'sh'
  try {
    const execPath = execFileSync('git', ['--exec-path'], { encoding: 'utf-8', timeout: 10_000, windowsHide: true }).trim()
    for (const candidate of [path.join(execPath, '..', '..', '..', 'usr', 'bin', 'sh.exe'), path.join(execPath, '..', '..', '..', 'bin', 'sh.exe')]) {
      if (fs.existsSync(candidate)) return candidate
    }
  } catch { /* no git */ }
  return null
}

// ── askpass env rules ──

describe('refusing askpass env rules (T1212)', () => {
  const script = '/opt/bat/scripts/bat-git-askpass.sh'

  it('sets GIT_ASKPASS and SSH_ASKPASS + SSH_ASKPASS_REQUIRE=force when the user has none', () => {
    expect(refusingAskpassEnv({ baseEnv: { PATH: '/usr/bin' }, coreAskPass: undefined, script, platform: 'linux' }))
      .toEqual({ GIT_ASKPASS: script, SSH_ASKPASS: script, SSH_ASKPASS_REQUIRE: 'force' })
  })

  it('never replaces the user GIT_ASKPASS (even empty) or core.askPass', () => {
    expect(refusingAskpassEnv({ baseEnv: { GIT_ASKPASS: '/home/u/my-askpass' }, coreAskPass: undefined, script, platform: 'linux' }))
      .toEqual({ SSH_ASKPASS: script, SSH_ASKPASS_REQUIRE: 'force' })
    expect(refusingAskpassEnv({ baseEnv: { GIT_ASKPASS: '' }, coreAskPass: undefined, script, platform: 'linux' }))
      .not.toHaveProperty('GIT_ASKPASS')
    expect(refusingAskpassEnv({ baseEnv: {}, coreAskPass: '/usr/lib/git-core/git-gui--askpass', script, platform: 'linux' }))
      .toEqual({ SSH_ASKPASS: script, SSH_ASKPASS_REQUIRE: 'force' })
    expect(refusingAskpassEnv({ baseEnv: {}, coreAskPass: '   ', script, platform: 'linux' })).toHaveProperty('GIT_ASKPASS', script)
  })

  it('never replaces the user SSH_ASKPASS (and then sets no SSH_ASKPASS_REQUIRE)', () => {
    expect(refusingAskpassEnv({ baseEnv: { SSH_ASKPASS: '/usr/bin/ksshaskpass' }, coreAskPass: undefined, script, platform: 'linux' }))
      .toEqual({ GIT_ASKPASS: script })
  })

  it('Windows: names are case-insensitive, the path is written with /', () => {
    const win = 'C:\\Program Files\\BAT\\resources\\scripts\\bat-git-askpass.sh'
    expect(refusingAskpassEnv({ baseEnv: { git_askpass: 'x', Ssh_AskPass: 'y' }, coreAskPass: undefined, script: win, platform: 'win32' })).toEqual({})
    expect(refusingAskpassEnv({ baseEnv: {}, coreAskPass: undefined, script: win, platform: 'win32' }).GIT_ASKPASS)
      .toBe('C:/Program Files/BAT/resources/scripts/bat-git-askpass.sh')
    expect(envHas({ Path: 'x' }, 'PATH', 'win32')).toBe(true)
    expect(envHas({ Path: 'x' }, 'PATH', 'linux')).toBe(false)
  })

  it('no script → nothing added; never GCM_INTERACTIVE', () => {
    expect(refusingAskpassEnv({ baseEnv: {}, coreAskPass: undefined, script: undefined })).toEqual({})
    expect(Object.keys(refusingAskpassEnv({ baseEnv: {}, coreAskPass: undefined, script }))).not.toContain('GCM_INTERACTIVE')
  })

  it('findAskpassScript: first dir holding it; outside Windows it must be executable', () => {
    const dirs = ['/a', '/b', '/c']
    const exists = (f: string) => f.startsWith(path.resolve('/b')) || f.startsWith(path.resolve('/c'))
    expect(findAskpassScript(dirs, { exists, executable: () => true, platform: 'linux' })).toBe(path.resolve('/b', BAT_GIT_ASKPASS_SCRIPT))
    expect(findAskpassScript(dirs, { exists, executable: f => f.startsWith(path.resolve('/c')), platform: 'linux' })).toBe(path.resolve('/c', BAT_GIT_ASKPASS_SCRIPT))
    expect(findAskpassScript(dirs, { exists, executable: () => false, platform: 'win32' })).toBe(path.resolve('/b', BAT_GIT_ASKPASS_SCRIPT))
    expect(findAskpassScript(dirs, { exists: () => false })).toBeUndefined()
  })

  it('the script dirs cover dev, the installer and the server bundle; the default finds the repo script', () => {
    expect(askpassScriptDirs('/app/resources/app.asar/dist-electron', '/app/resources').map(slash)).toEqual([
      '/app/resources/scripts', '/app/resources/app.asar/scripts', '/app/resources/scripts',
    ].map(p => slash(path.join(p))))
    expect(slash(askpassScriptDirs('/opt/bat/electron/remote', undefined)[1])).toBe(slash(path.join('/opt/bat/scripts')))
    expect(defaultAskpassScript()).toBe(path.resolve(ASKPASS))
  })

  it('the script is committed executable (git mode 100755): ssh execs it directly', () => {
    const line = execFileSync('git', ['-C', REPO_ROOT, 'ls-files', '-s', '--', `scripts/${BAT_GIT_ASKPASS_SCRIPT}`], { encoding: 'utf-8', windowsHide: true }).trim()
    if (!line) return // not committed yet in this checkout (the commit adds it with +x)
    expect(line.startsWith('100755 ')).toBe(true)
  })
})

describe('bat-git-askpass.sh (T1212)', () => {
  const sh = findSh()

  it.runIf(sh !== null)('never answers: stdout empty, one stderr line naming the kind, exit 1', () => {
    const cases: Array<[string, string]> = [
      ["Username for 'https://example.invalid': ", 'username'],
      ["Password for 'https://demo@example.invalid': ", 'password'],
      ["Enter passphrase for key '/tmp/k1': ", 'passphrase'],
      ["The authenticity of host '[127.0.0.1]:2222' can't be established.\nED25519 key fingerprint is SHA256:x.\nAre you sure you want to continue connecting (yes/no/[fingerprint])? ", 'host-key'],
      ['Verification code: ', 'unknown'],
      ['"&calc&" $(touch pwned) `id`', 'unknown'],
    ]
    const cwd = tmp('askpass-run')
    for (const [prompt, kind] of cases) {
      const r = spawnSync(sh!, [ASKPASS, prompt], { encoding: 'utf-8', timeout: 10_000, windowsHide: true, cwd })
      expect(r.status, prompt).toBe(1)
      expect(r.stdout, prompt).toBe('')
      expect(r.stderr.trim(), prompt).toBe(`bat-askpass: refused ${kind}`)
    }
    expect(fs.readdirSync(cwd)).toEqual([]) // the prompt was never run
  })

  it('git itself calls it (credential fill, GIT_TERMINAL_PROMPT=0) and fails at once', () => {
    const started = Date.now()
    const r = spawnSync('git', ['credential', 'fill'], {
      input: 'protocol=https\nhost=example.invalid\n\n',
      encoding: 'utf-8', timeout: 15_000, windowsHide: true,
      env: { ...ENV, GIT_TERMINAL_PROMPT: '0', ...refusingAskpassEnv({ baseEnv: ENV, coreAskPass: undefined, script: ASKPASS }) },
    })
    expect(r.status).not.toBe(0)
    expect(r.stdout).not.toMatch(/password=/)
    expect(askpassRefusals(r.stderr)).toContain('username')
    expect(Date.now() - started).toBeLessThan(5_000)
  })
})

// ── pure helpers ──

describe('failure classification (T1212, T1209 §5.1 / §7.2)', () => {
  const err = (stderr: string, gitErrorCode?: string, stdout = '') => new GitError({ message: 'x', stderr, stdout, gitErrorCode, exitCode: 128 })

  it.each([
    ['fetch', err("error: unable to read askpass response\nbat-askpass: refused username\nfatal: could not read Username for 'https://x': terminal prompts disabled"), 'auth-required'],
    ['fetch', err("fatal: could not read Username for 'http://127.0.0.1:1': terminal prompts disabled"), 'auth-required'],
    ['push', err("fatal: Authentication failed for 'https://x/'", GitErrorCodes.AuthenticationFailed), 'auth-failed'],
    ['fetch', err('bat-askpass: refused passphrase\ngit@h: Permission denied (publickey).\nfatal: Could not read from remote repository.', GitErrorCodes.RemoteConnectionError), 'ssh-key'],
    ['fetch', err('git@h: Permission denied (publickey).\nfatal: Could not read from remote repository.'), 'ssh-key'],
    ['fetch', err('bat-askpass: refused host-key\nHost key verification failed.\nfatal: Could not read from remote repository.'), 'host-key'],
    ['pull', err('CreateProcessW failed error:193\nssh_askpass: posix_spawnp: Unknown error\nHost key verification failed.'), 'host-key'],
    ['fetch', err("fatal: 'x' does not appear to be a git repository\nfatal: Could not read from remote repository.", GitErrorCodes.RemoteConnectionError), 'remote-unreachable'],
    ['push', err('error: failed to push some refs to', GitErrorCodes.PushRejected), 'push-rejected'],
    ['push', err('fatal: The current branch feature has no upstream branch.', GitErrorCodes.NoUpstreamBranch), 'no-upstream'],
    ['push', err('fatal: You are not currently on a branch.', BatGitErrorCodes.DetachedHead), 'detached'],
    ['pull', err('fatal: Need to specify how to reconcile divergent branches.', BatGitErrorCodes.DivergentBranches), 'divergent'],
    ['pull', err('fatal: Not possible to fast-forward, aborting.', BatGitErrorCodes.NotFastForward), 'not-fast-forward'],
    ['pull', err('There is no tracking information for the current branch.', BatGitErrorCodes.NoTrackingInformation), 'no-upstream'],
    ['pull', err('', GitErrorCodes.Conflict, 'CONFLICT (content): Merge conflict in a.txt'), 'conflict'],
    ['pull', err('error: cannot pull with rebase: You have unstaged changes.', GitErrorCodes.DirtyWorkTree), 'dirty'],
    ['fetch', new GitError({ message: 't', gitErrorCode: BatGitErrorCodes.Timeout }), 'timeout'],
    ['fetch', new GitError({ message: 't', gitErrorCode: BatGitErrorCodes.IdleTimeout }), 'idle-timeout'],
    ['fetch', new CancellationError(), 'cancelled'],
    ['fetch', err('fatal: something new'), 'other'],
  ] as const)('%s: %j → %s', (op, e, reason) => {
    expect(classifyGitFailure(op, e)).toBe(reason)
  })

  it('commit: signing failures (T1209 §6.1 G1–G3)', () => {
    expect(classifyGitFailure('commit', err('error: gpg failed to sign the data:\nfatal: failed to write commit object'))).toBe('signing')
    expect(classifyGitFailure('commit', err("bat-askpass: refused passphrase\nLoad key \"/k\": incorrect passphrase supplied to decrypt private key?\nfatal: failed to write commit object"))).toBe('signing')
    expect(classifyGitFailure('commit', err('error: pathspec'))).toBe('other')
  })
})

describe('porcelain, progress, masking, names (T1212)', () => {
  it('parsePushPorcelain / pushWasRejected (T1209 §5.1)', () => {
    const out = 'To file:///tmp/r.git\n!\trefs/heads/main:refs/heads/main\t[rejected] (non-fast-forward)\n=\trefs/heads/dev:refs/heads/dev\t[up to date]\nDone\n'
    const refs = parsePushPorcelain(out)
    expect(refs).toEqual([
      { flag: '!', from: 'refs/heads/main', to: 'refs/heads/main', summary: '[rejected] (non-fast-forward)' },
      { flag: '=', from: 'refs/heads/dev', to: 'refs/heads/dev', summary: '[up to date]' },
    ])
    expect(pushWasRejected(refs)).toBe(true)
    expect(pushWasRejected(parsePushPorcelain(' \trefs/heads/a:refs/heads/a\tabc..def\n'))).toBe(false)
  })

  it('ProgressReader keeps the last phase / percent (\\r separated, split across chunks), nothing else', () => {
    const r = new ProgressReader()
    r.push('remote: Enumerating objects: 5, done.\rremote: Counting objects:  20% (1/5)\rremote: Counting')
    expect(r.snapshot).toEqual({ phase: 'Counting objects', percent: 20 })
    r.push(' objects:  60% (3/5)\rReceiving objects:  40% (2/5), 1.2 KiB')
    expect(r.snapshot).toEqual({ phase: 'Receiving objects', percent: 40 })
    r.push("\rfatal: could not read Username for 'https://u:p@h'\n")
    expect(r.snapshot).toEqual({ phase: 'Receiving objects', percent: 40 })
  })

  it('stripProgressLines drops --progress lines so the git message fits the 600 characters', () => {
    const stderr = 'remote: Enumerating objects: 4, done.\nremote: Counting objects:  25% (1/4)\rremote: Counting objects: 100% (4/4), done.\nUnpacking objects: 100% (3/3), 254 bytes | 1 KiB/s, done.\nhint: You have divergent branches\nfatal: Need to specify how to reconcile divergent branches.'
    expect(stripProgressLines(stderr)).toBe('hint: You have divergent branches\nfatal: Need to specify how to reconcile divergent branches.')
    expect(stripProgressLines('fatal: x')).toBe('fatal: x')
  })

  it('maskUrlCredentials blanks user[:password]@ of URLs only', () => {
    expect(maskUrlCredentials("fatal: Authentication failed for 'https://demo:fake-token@127.0.0.1:8080/r.git/'"))
      .toBe("fatal: Authentication failed for 'https://***@127.0.0.1:8080/r.git/'")
    expect(maskUrlCredentials('ssh://git@example.com/r.git and git@example.com:r.git')).toBe('ssh://***@example.com/r.git and git@example.com:r.git')
  })

  it('isSafeRefName refuses option-like and odd names', () => {
    for (const ok of ['origin', 'feature/x-1', 'release@2', 'a.b']) expect(isSafeRefName(ok), ok).toBe(true)
    for (const bad of ['-u', '--force', 'a b', 'a;b', '', 'a..b', 'x\ny', 5]) expect(isSafeRefName(bad), String(bad)).toBe(false)
  })

  it('[git-remote] lines carry op, ms, code and reason only', () => {
    expect(formatGitRemoteLog('push', 12.6, 'GIT_ERROR', 'push-rejected')).toBe('[git-remote] push 13ms GIT_ERROR/push-rejected')
    expect(formatGitRemoteLog('fetch', 3, 'ok', 'other')).toBe('[git-remote] fetch 3ms ok')
  })

  it('limits: idle 60 s, total 30 min, signed commit 180 s', () => {
    expect(GIT_REMOTE_TIMEOUTS_MS).toMatchObject({ idle: 60_000, total: 1_800_000, commitSigned: 180_000 })
  })
})

// ── real git flows ──

describe('fetch / pull / push against a file:// remote (T1212)', { timeout: 120_000 }, () => {
  it('fetch → behind 1 → pull (fast-forward) → ahead 1 → push; state and [git-remote] lines', async () => {
    const { a, b, base } = makeRemotePair('flow')
    const h = makeHandlers()
    commitFile(a, 'a.txt', 'a\n', 'second')
    git(a, 'push', '-q')

    let state = await h.invoke('git:sync-state', LOCAL, b)
    expect(state).toMatchObject({ ok: true, branch: 'main', detached: false, upstream: 'origin/main', remotes: ['origin'], ahead: 0, behind: 0, inProgress: null })

    expect(await h.invoke('git:fetch', LOCAL, b, { opId: opId() })).toMatchObject({ ok: true, op: 'fetch', state: { behind: 1, ahead: 0 } })
    expect(await h.invoke('git:pull', LOCAL, b, { opId: opId() })).toMatchObject({ ok: true, op: 'pull', state: { behind: 0, ahead: 0 } })
    expect(fs.existsSync(path.join(b, 'a.txt'))).toBe(true)

    commitFile(b, 'b.txt', 'b\n', 'from b')
    state = await h.invoke('git:sync-state', LOCAL, b)
    expect(state).toMatchObject({ ahead: 1, behind: 0 })
    const pushed = await h.invoke('git:push', LOCAL, b, { opId: opId() })
    expect(pushed).toMatchObject({ ok: true, op: 'push', state: { ahead: 0 } })
    expect(pushed.refs).toEqual([expect.objectContaining({ from: 'refs/heads/main', to: 'refs/heads/main' })])

    for (const line of h.lines.filter(l => l.startsWith('[git-remote]'))) {
      expect(line).toMatch(/^\[git-remote\] (sync-state|fetch|pull|push) \d+ms ok$/)
      expect(line).not.toContain(slash(base))
      expect(line).not.toContain('origin')
    }
  })

  it('push rejected (non-fast-forward) → push-rejected with the porcelain refs; no force push', async () => {
    const { a, b } = makeRemotePair('reject')
    const h = makeHandlers()
    commitFile(a, 'a.txt', 'a\n', 'a wins')
    git(a, 'push', '-q')
    commitFile(b, 'b.txt', 'b\n', 'b late')
    await h.invoke('git:fetch', LOCAL, b, { opId: opId() })
    const result = await h.invoke('git:push', LOCAL, b, { opId: opId() })
    expect(result).toMatchObject({ ok: false, code: 'GIT_ERROR', reason: 'push-rejected', state: { ahead: 1, behind: 1 } })
    expect(git(a, 'log', '--oneline', '-1', 'origin/main')).toContain('a wins')
  })

  it('no upstream → no-upstream; publish (push -u <remote> <branch>) → upstream set', async () => {
    const { b } = makeRemotePair('publish')
    const h = makeHandlers()
    git(b, 'switch', '-q', '-c', 'feature/x')
    commitFile(b, 'f.txt', 'f\n', 'feature')
    expect(await h.invoke('git:push', LOCAL, b, { opId: opId() })).toMatchObject({ ok: false, reason: 'no-upstream', state: { upstream: null, branch: 'feature/x' } })
    expect(await h.invoke('git:push', LOCAL, b, { opId: opId(), publish: { remote: 'nope' } })).toMatchObject({ ok: false, code: 'NO_REMOTE' })
    expect(await h.invoke('git:push', LOCAL, b, { opId: opId(), publish: { remote: '--force' } })).toMatchObject({ ok: false, code: 'INVALID_ARGS' })
    expect(await h.invoke('git:push', LOCAL, b, { opId: opId(), publish: { remote: 'origin' } }))
      .toMatchObject({ ok: true, state: { upstream: 'origin/feature/x', ahead: 0 } })
  })

  it('detached HEAD → DETACHED before git push runs', async () => {
    const { b } = makeRemotePair('detached')
    const h = makeHandlers()
    git(b, 'switch', '-q', '--detach')
    expect(await h.invoke('git:push', LOCAL, b, { opId: opId() })).toMatchObject({ ok: false, code: 'DETACHED', reason: 'detached', state: { detached: true, branch: null } })
    expect(h.lines.some(l => /^\[git-remote\] push \d+ms DETACHED\/detached$/.test(l))).toBe(true)
  })

  it('divergent without pull.rebase / pull.ff → divergent; rebase + remember writes the repo pull.rebase only', async () => {
    const { a, b } = makeRemotePair('divergent')
    const h = makeHandlers()
    commitFile(a, 'a.txt', 'a\n', 'a side')
    git(a, 'push', '-q')
    commitFile(b, 'b.txt', 'b\n', 'b side')
    const globalBefore = fs.readFileSync(globalConfig, 'utf-8')
    expect(await h.invoke('git:pull', LOCAL, b, { opId: opId() })).toMatchObject({ ok: false, reason: 'divergent' })
    expect(await h.invoke('git:pull', LOCAL, b, { opId: opId(), mode: 'sideways' })).toMatchObject({ ok: false, code: 'INVALID_ARGS' })
    expect(await h.invoke('git:pull', LOCAL, b, { opId: opId(), mode: 'rebase', remember: true })).toMatchObject({ ok: true, state: { ahead: 1, behind: 0 } })
    expect(git(b, 'config', '--local', '--get', 'pull.rebase').trim()).toBe('true')
    expect(fs.readFileSync(globalConfig, 'utf-8')).toBe(globalBefore)
    expect(git(b, 'log', '--oneline', '--merges').trim()).toBe('') // rebased, no merge commit, no autostash
  })

  it('ff-only on divergent branches → not-fast-forward (and nothing remembered)', async () => {
    const { a, b } = makeRemotePair('ffonly')
    const h = makeHandlers()
    commitFile(a, 'a.txt', 'a\n', 'a side')
    git(a, 'push', '-q')
    commitFile(b, 'b.txt', 'b\n', 'b side')
    expect(await h.invoke('git:pull', LOCAL, b, { opId: opId(), mode: 'ff-only', remember: true })).toMatchObject({ ok: false, reason: 'not-fast-forward' })
    expect(spawnSync('git', ['-C', b, 'config', '--local', '--get', 'pull.rebase'], { env: ENV, windowsHide: true }).status).toBe(1)
  })

  it('merge conflict → conflict + inProgress merge (T1211 list shows it) → abort-operation merge', async () => {
    const { a, b } = makeRemotePair('conflict')
    const h = makeHandlers()
    commitFile(a, 'base.txt', 'from a\n', 'a edit')
    git(a, 'push', '-q')
    commitFile(b, 'base.txt', 'from b\n', 'b edit')
    const result = await h.invoke('git:pull', LOCAL, b, { opId: opId(), mode: 'merge' })
    expect(result).toMatchObject({ ok: false, reason: 'conflict', state: { inProgress: 'merge' } })
    const changes = await h.invoke('git:changes', LOCAL, b)
    expect(changes.entries).toEqual([expect.objectContaining({ path: 'base.txt', x: 'U', y: 'U' })])
    expect(await h.invoke('git:abort-operation', LOCAL, b, 'bogus')).toMatchObject({ ok: false, code: 'INVALID_ARGS' })
    expect(await h.invoke('git:abort-operation', LOCAL, b, 'merge')).toMatchObject({ ok: true, inProgress: null, ahead: 1, behind: 1 })
    expect(fs.readFileSync(path.join(b, 'base.txt'), 'utf-8')).toBe('from b\n')
  })

  it('rebase conflict → inProgress rebase → abort-operation rebase', async () => {
    const { a, b } = makeRemotePair('rebase-conflict')
    const h = makeHandlers()
    commitFile(a, 'base.txt', 'from a\n', 'a edit')
    git(a, 'push', '-q')
    commitFile(b, 'base.txt', 'from b\n', 'b edit')
    expect(await h.invoke('git:pull', LOCAL, b, { opId: opId(), mode: 'rebase' })).toMatchObject({ ok: false, reason: 'conflict', state: { inProgress: 'rebase' } })
    expect(await h.invoke('git:abort-operation', LOCAL, b, 'rebase')).toMatchObject({ ok: true, inProgress: null })
  })

  it('no remote → NO_REMOTE; not a repo → NOT_A_REPO; bad op id → INVALID_ARGS', async () => {
    const h = makeHandlers()
    const lonely = tmp('lonely')
    git(lonely, 'init', '-q')
    expect(await h.invoke('git:fetch', LOCAL, lonely, { opId: opId() })).toMatchObject({ ok: false, code: 'NO_REMOTE' })
    expect(await h.invoke('git:fetch', LOCAL, tmp('norepo'), { opId: opId() })).toMatchObject({ ok: false, code: 'NOT_A_REPO' })
    expect(await h.invoke('git:fetch', LOCAL, lonely, { opId: 'x' })).toMatchObject({ ok: false, code: 'INVALID_ARGS' })
    expect(await h.invoke('git:fetch', LOCAL, lonely)).toMatchObject({ ok: false, code: 'INVALID_ARGS' })
    expect(await h.invoke('git:sync-state', LOCAL, 42)).toMatchObject({ ok: false, code: 'INVALID_ARGS' })
  })
})

describe('askpass env reaches the git children only as the rules say (T1212)', { timeout: 120_000 }, () => {
  const capture = `const fs = require('fs'); const keys = ['GIT_ASKPASS', 'SSH_ASKPASS', 'SSH_ASKPASS_REQUIRE', 'GIT_TERMINAL_PROMPT', 'GCM_INTERACTIVE'];
const out = {}; for (const k of keys) out[k] = process.env[k] === undefined ? null : process.env[k];
fs.writeFileSync(process.argv[2], JSON.stringify(out)); process.exit(1);`

  async function seenBy(setup: (repo: string) => void, extraEnv: NodeJS.ProcessEnv = {}) {
    const dir = tmp('envcap')
    const repo = path.join(dir, 'r')
    fs.mkdirSync(repo)
    git(repo, 'init', '-q')
    const out = path.join(dir, 'env.json')
    git(repo, 'remote', 'add', 'origin', 'ssh://t1212-fake.invalid/r.git')
    git(repo, 'config', 'core.sshCommand', `${fakeSsh(dir, capture)} "${slash(out)}"`)
    setup(repo)
    const h = makeHandlers({ getEnv: () => ({ ...ENV, ...extraEnv }) })
    const result = await h.invoke('git:fetch', LOCAL, repo, { opId: opId() })
    expect(result.ok).toBe(false)
    return JSON.parse(fs.readFileSync(out, 'utf-8')) as Record<string, string | null>
  }

  it('default: both askpass vars point at the script, SSH_ASKPASS_REQUIRE=force, no GCM_INTERACTIVE', async () => {
    const env = await seenBy(() => {})
    const expected = isWin ? slash(ASKPASS) : ASKPASS
    expect(env).toEqual({ GIT_ASKPASS: expected, SSH_ASKPASS: expected, SSH_ASKPASS_REQUIRE: 'force', GIT_TERMINAL_PROMPT: '0', GCM_INTERACTIVE: null })
  })

  it('the user GIT_ASKPASS / SSH_ASKPASS / core.askPass are kept', async () => {
    expect(await seenBy(() => {}, { GIT_ASKPASS: '/home/u/mine', SSH_ASKPASS: '/home/u/ssh-mine' }))
      .toMatchObject({ GIT_ASKPASS: '/home/u/mine', SSH_ASKPASS: '/home/u/ssh-mine', SSH_ASKPASS_REQUIRE: null })
    const withCore = await seenBy(repo => git(repo, 'config', 'core.askPass', '/home/u/core-askpass'))
    expect(withCore.GIT_ASKPASS).toBeNull()
    expect(withCore.SSH_ASKPASS).not.toBeNull()
  })

  it('no script found → no askpass vars (the children behave as before T1212)', async () => {
    const dir = tmp('envcap-none')
    const repo = path.join(dir, 'r')
    fs.mkdirSync(repo)
    git(repo, 'init', '-q')
    const out = path.join(dir, 'env.json')
    git(repo, 'remote', 'add', 'origin', 'ssh://t1212-fake.invalid/r.git')
    git(repo, 'config', 'core.sshCommand', `${fakeSsh(dir, capture)} "${slash(out)}"`)
    const h = makeHandlers({ getAskpassScript: () => undefined })
    await h.invoke('git:fetch', LOCAL, repo, { opId: opId() })
    expect(JSON.parse(fs.readFileSync(out, 'utf-8'))).toMatchObject({ GIT_ASKPASS: null, SSH_ASKPASS: null, SSH_ASKPASS_REQUIRE: null })
  })

  it('🔴 source guard: the PTY env builders never set the askpass; only bat-git-service imports the env rules', () => {
    const read = (rel: string) => fs.readFileSync(path.join(REPO_ROOT, rel), 'utf-8')
    for (const rel of ['electron/pty-manager.ts', 'electron/terminal-server/server.ts', 'electron/claude-agent-manager.ts']) {
      const text = read(rel)
      expect(text, rel).not.toMatch(/GIT_ASKPASS|SSH_ASKPASS|askpass-env|bat-git-askpass/)
    }
    const importers: string[] = []
    const walk = (dir: string) => {
      for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        const full = path.join(dir, entry.name)
        if (entry.isDirectory()) { if (entry.name !== '__tests__' && entry.name !== 'node_modules') walk(full) } else if (/\.tsx?$/.test(entry.name) && /from '[./]+(?:git\/vscode-git\/)?askpass-env'/.test(fs.readFileSync(full, 'utf-8')) && !full.endsWith('askpass-env.ts')) importers.push(slash(path.relative(REPO_ROOT, full)))
      }
    }
    walk(path.join(REPO_ROOT, 'electron'))
    walk(path.join(REPO_ROOT, 'src'))
    expect(importers.sort()).toEqual(['electron/git/vscode-git/bat-git-service.ts', 'electron/git/vscode-git/git-remote-model.ts', 'electron/handlers/git.ts'])
  })
})

describe('idle timeout, cancel, progress owner (T1212)', { timeout: 120_000 }, () => {
  const silent = 'setTimeout(() => process.exit(1), 20000)'

  function silentRemote(label: string) {
    const dir = tmp(label)
    const repo = path.join(dir, 'r')
    fs.mkdirSync(repo)
    git(repo, 'init', '-q')
    git(repo, 'remote', 'add', 'origin', 'ssh://t1212-fake.invalid/r.git')
    git(repo, 'config', 'core.sshCommand', fakeSsh(dir, silent))
    return repo
  }

  it('no output for the idle limit → TIMEOUT / idle-timeout, well before the total limit', async () => {
    const repo = silentRemote('idle')
    const h = makeHandlers({ gitRemoteTimeouts: { idle: 800, total: 60_000 } })
    const started = Date.now()
    const result = await h.invoke('git:fetch', LOCAL, repo, { opId: opId() })
    expect(result).toMatchObject({ ok: false, code: 'TIMEOUT', gitErrorCode: 'IdleTimeout', reason: 'idle-timeout', state: { inProgress: null } })
    expect(Date.now() - started).toBeLessThan(15_000)
  })

  it('cancel from the same window → CANCELLED; another window / a helper cannot see or cancel it; BUSY meanwhile', async () => {
    const repo = silentRemote('cancel')
    const h = makeHandlers()
    const id = opId()
    const pending = h.invoke('git:fetch', LOCAL, repo, { opId: id })
    let progress: any
    for (let i = 0; i < 100; i++) {
      progress = await h.invoke('git:remote-progress', LOCAL, id)
      if (progress.ok) break
      await new Promise(r => setTimeout(r, 50))
    }
    expect(progress).toMatchObject({ ok: true, running: true, op: 'fetch' })
    expect(await h.invoke('git:remote-progress', OTHER_WINDOW, id)).toMatchObject({ ok: false, code: 'NOT_FOUND' })
    expect(await h.invoke('git:cancel', OTHER_WINDOW, id)).toMatchObject({ ok: false, code: 'NOT_FOUND' })
    expect(await h.invoke('git:cancel', HELPER_WORKER, id)).toEqual({ ok: false, code: 'FORBIDDEN' })
    expect(await h.invoke('git:fetch', LOCAL, repo, { opId: opId() })).toMatchObject({ ok: false, code: 'BUSY' })
    expect(await h.invoke('git:fetch', LOCAL, repo, { opId: id })).toMatchObject({ ok: false, code: 'INVALID_ARGS' })
    const started = Date.now()
    expect(await h.invoke('git:cancel', LOCAL, id)).toEqual({ ok: true })
    expect(await pending).toMatchObject({ ok: false, code: 'CANCELLED', reason: 'cancelled', state: { inProgress: null } })
    expect(Date.now() - started).toBeLessThan(10_000)
    expect(await h.invoke('git:remote-progress', LOCAL, id)).toMatchObject({ ok: false, code: 'NOT_FOUND' })
  })

  it('owner key: connection + window', () => {
    expect(gitRemoteOwner({ windowId: 'w1' })).toBe('local|w1')
    expect(gitRemoteOwner({ windowId: null, connectionId: 'c7' })).toBe('c7|')
  })
})

describe('commit: askpass and the GPG timeout (T1212, T1209 §6.2 A / B)', { timeout: 120_000 }, () => {
  function fakeGpg(dir: string, ok: boolean): string {
    const file = path.join(dir, ok ? 'gpg-ok.sh' : 'gpg-fail.sh')
    fs.writeFileSync(file, ok
      ? '#!/bin/sh\ncat > /dev/null\nsleep 1\nprintf "\\n[GNUPG:] SIG_CREATED D 1 8 00 0 FAKE\\n" >&2\nprintf -- "-----BEGIN PGP SIGNATURE-----\\n\\nZmFrZQ==\\n-----END PGP SIGNATURE-----\\n"\n'
      : '#!/bin/sh\ncat > /dev/null\necho "gpg: signing failed: No pinentry" >&2\nexit 2\n')
    fs.chmodSync(file, 0o755)
    return slash(file)
  }

  function signedRepo(label: string, ok: boolean): string {
    const dir = tmp(label)
    const repo = path.join(dir, 'r')
    fs.mkdirSync(repo)
    git(repo, 'init', '-q')
    git(repo, 'config', 'commit.gpgsign', 'true')
    git(repo, 'config', 'user.signingkey', 'FAKE')
    git(repo, 'config', 'gpg.program', fakeGpg(dir, ok))
    fs.writeFileSync(path.join(repo, 'a.txt'), 'a\n')
    git(repo, 'add', 'a.txt')
    return repo
  }

  it('commit.gpgsign=true → the commit gets commitSigned instead of the 60 s class timeout', async () => {
    const repo = signedRepo('signed-ok', true)
    const h = makeHandlers({ gitWriteTimeouts: { commit: 300 }, gitRemoteTimeouts: { commitSigned: 30_000 } })
    const result = await h.invoke('git:commit', LOCAL, repo, 'signed', {})
    expect(result).toMatchObject({ ok: true })
    expect(git(repo, 'cat-file', '-p', 'HEAD')).toContain('BEGIN PGP SIGNATURE')
  })

  it('without gpgsign the normal commit timeout still applies (T1202 unchanged)', async () => {
    const repo = signedRepo('unsigned-timeout', true)
    git(repo, 'config', 'commit.gpgsign', 'false')
    const hooks = path.join(repo, '.git', 'hooks')
    fs.writeFileSync(path.join(hooks, 'pre-commit'), '#!/bin/sh\nsleep 3\n')
    fs.chmodSync(path.join(hooks, 'pre-commit'), 0o755)
    const h = makeHandlers({ gitWriteTimeouts: { commit: 500 }, gitRemoteTimeouts: { commitSigned: 30_000 } })
    expect(await h.invoke('git:commit', LOCAL, repo, 'x', {})).toMatchObject({ ok: false, code: 'TIMEOUT' })
  })

  it('a failing signature → reason signing (the panel explains how to unlock)', async () => {
    const repo = signedRepo('signed-fail', false)
    const h = makeHandlers()
    expect(await h.invoke('git:commit', LOCAL, repo, 'x', {})).toMatchObject({ ok: false, code: 'GIT_ERROR', reason: 'signing' })
  })
})

describe('channel rules (T1212)', () => {
  it('helpers are refused by every new channel, none is in HELPER_CHANNEL_ROLES, all are proxied', async () => {
    const h = makeHandlers()
    for (const channel of REMOTE_CHANNELS) {
      expect(Object.prototype.hasOwnProperty.call(HELPER_CHANNEL_ROLES, channel), channel).toBe(false)
      expect(PROXIED_CHANNELS.has(channel), channel).toBe(true)
      for (const ctx of [HELPER_TOWER, HELPER_WORKER]) {
        expect(await h.invoke(channel, ctx, REPO_ROOT, { opId: opId() }), channel).toEqual({ ok: false, code: 'FORBIDDEN' })
      }
    }
  })
})

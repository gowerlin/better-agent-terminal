// @vitest-environment node
/**
 * T0405 (PLAN-036 P2-H): electron/handlers/git.ts — shared git / github / worktree
 * module. Focus: `github:check-cli` decides login from the exit code of
 * `gh auth status` and never runs `gh auth token` (D133).
 */
import { EventEmitter } from 'events'
import { describe, expect, it, vi } from 'vitest'
import type { GhResolveResult } from '../gh-resolver'
import {
  GH_AUTH_STATUS_TIMEOUT_MS,
  GIT_SLOW_CALL_LOG_MS,
  checkGhAuth,
  gitSlowCallName,
  ghAuthStatusArgs,
  parseGhVersion,
  registerGitHandlers,
  type GhAuthChild,
  type GhAuthSpawn,
  type GitExecFileSync,
  type GitHandlerDeps,
} from '../handlers/git'
import type { SharedHandler } from '../handlers/types'

const GH = '/usr/bin/gh'
const FOUND: GhResolveResult = { found: true, path: GH, source: 'path', attemptedPaths: ['/usr/local/bin/gh', GH] }

class FakeChild extends EventEmitter implements GhAuthChild {
  killed = false
  kill(): boolean {
    this.killed = true
    return true
  }
}

interface SpawnCall { file: string; args: string[]; options: unknown; child: FakeChild }

/** spawn fake: `exit` = exit code to emit, 'hang' = never exits, 'error' = spawn error event. */
function fakeSpawn(outcome: number | null | 'hang' | 'error'): { spawn: GhAuthSpawn; calls: SpawnCall[] } {
  const calls: SpawnCall[] = []
  const spawn: GhAuthSpawn = (file, args, options) => {
    const child = new FakeChild()
    calls.push({ file, args, options, child })
    if (outcome === 'error') queueMicrotask(() => child.emit('error', new Error('spawn EACCES')))
    else if (outcome !== 'hang') queueMicrotask(() => child.emit('exit', outcome, outcome === null ? 'SIGKILL' : null))
    return child
  }
  return { spawn, calls }
}

function setup(overrides: Partial<GitHandlerDeps> & { version?: string; versionThrows?: boolean } = {}) {
  const handlers = new Map<string, SharedHandler>()
  const execCalls: Array<{ file: string; args: string[] }> = []
  const execFileSync: GitExecFileSync = (file, args) => {
    execCalls.push({ file, args })
    if (file === GH && args[0] === '--version') {
      if (overrides.versionThrows) throw new Error('spawn gh ENOENT')
      return overrides.version ?? 'gh version 2.102.0 (2026-09-30)\nhttps://github.com/cli/cli/releases/tag/v2.102.0\n'
    }
    throw new Error(`unexpected execFileSync ${file} ${args.join(' ')}`)
  }
  const { version: _v, versionThrows: _t, ...deps } = overrides
  registerGitHandlers((channel, handler) => { handlers.set(channel, handler) }, {
    getGithubCliPath: () => undefined,
    execFileSync,
    resolveGh: async () => FOUND,
    getEnv: () => ({}),
    ...deps,
  })
  const invoke = (channel: string, ...args: unknown[]) => handlers.get(channel)!({ clientId: 'test' } as never, ...args)
  return { handlers, execCalls, invoke }
}

describe('registerGitHandlers', () => {
  // T1202: + git:changes / git:stage / git:unstage / git:commit (Git panel writes, ported VS Code git.ts)
  // T1212: + git:sync-state / fetch / pull / push / remote-progress / cancel / abort-operation
  // T1213: + git:file-diff / git:stage-hunks; T1219: + git:stage-lines
  it('registers the 36 worktree / git / git-scaffold / github channels', () => {
    const { handlers } = setup({ spawn: fakeSpawn(0).spawn })
    expect([...handlers.keys()].sort()).toEqual([
      'git-scaffold:getRepoInfo', 'git-scaffold:healthCheck', 'git-scaffold:listCommits',
      'git:abort-operation', 'git:branch', 'git:cancel', 'git:changes', 'git:commit', 'git:commit-context', 'git:diff', 'git:diff-files', 'git:fetch', 'git:file-diff',
      'git:get-github-url', 'git:getRoot', 'git:log', 'git:pull', 'git:push', 'git:remote-progress',
      'git:stage', 'git:stage-hunks', 'git:stage-lines', 'git:status', 'git:sync-state', 'git:unstage',
      'github:check-cli', 'github:issue-comment', 'github:issue-list', 'github:issue-view',
      'github:pr-comment', 'github:pr-list', 'github:pr-view',
      'worktree:create', 'worktree:rehydrate', 'worktree:remove', 'worktree:status',
    ])
  })

  it('git channels spawn the host git binary with array args (no shell)', async () => {
    const calls: Array<{ file: string; args: string[] }> = []
    const { invoke } = setup({
      getGitBinary: () => '/home/u/.local/bin/git',
      execFileSync: (file, args) => { calls.push({ file, args }); return 'main\n' },
    })
    expect(await invoke('git:branch', '/repo')).toBe('main')
    await invoke('git:getRoot', '/repo')
    await invoke('git:status', '/repo')
    await invoke('git:get-github-url', '/repo')
    expect(calls).toEqual([
      { file: '/home/u/.local/bin/git', args: ['rev-parse', '--abbrev-ref', 'HEAD'] },
      { file: '/home/u/.local/bin/git', args: ['rev-parse', '--show-toplevel'] },
      { file: '/home/u/.local/bin/git', args: ['status', '--porcelain', '-uall'] },
      { file: '/home/u/.local/bin/git', args: ['remote', 'get-url', 'origin'] },
    ])
  })

  it('without getGitBinary (Electron) git is spawned as plain `git`', async () => {
    const calls: string[] = []
    const { invoke } = setup({ execFileSync: (file) => { calls.push(file); return '' } })
    await invoke('git:log', '/repo', 3)
    expect(calls).toEqual(['git'])
  })
})

describe('child env (T0423: headless scrubs BAT_*, Electron unchanged)', () => {
  const HOST_ENV: NodeJS.ProcessEnv = {
    PATH: '/usr/bin',
    HOME: '/home/u',
    LANG: 'C.UTF-8',
    GH_HOST: 'ghe.example.com',
    GIT_TERMINAL_PROMPT: '0',
    BAT_REMOTE_TOKEN: 'secret',
    BAT_TOWER_TERMINAL_ID: 'tower',
    bat_helper_dir: '/opt/bat',
    UNSET: undefined,
  }
  const isBat = (key: string) => key.toUpperCase().startsWith('BAT_')
  const EXPECTED: NodeJS.ProcessEnv = { PATH: '/usr/bin', HOME: '/home/u', LANG: 'C.UTF-8', GH_HOST: 'ghe.example.com', GIT_TERMINAL_PROMPT: '0' }

  function recordingSetup(overrides: Partial<GitHandlerDeps>) {
    const execOptions: Array<{ file: string; options: Record<string, unknown> }> = []
    const { spawn, calls } = fakeSpawn(0)
    const { invoke } = setup({
      spawn,
      getEnv: () => HOST_ENV,
      execFileSync: (file, args, options) => {
        execOptions.push({ file, options: options as unknown as Record<string, unknown> })
        if (file === GH && args[0] === '--version') return 'gh version 2.102.0 (2026-09-30)\n'
        if (file === GH) return '[]'
        return 'git@github.com:o/r.git\n'
      },
      ...overrides,
    })
    return { invoke, execOptions, spawnCalls: calls }
  }

  async function invokeAll(invoke: (channel: string, ...args: unknown[]) => unknown) {
    await invoke('git:get-github-url', '/repo')
    await invoke('git:branch', '/repo')
    await invoke('git:log', '/repo', 3)
    await invoke('git:diff', '/repo', 'working')
    await invoke('git:diff-files', '/repo', 'working')
    await invoke('git:getRoot', '/repo')
    await invoke('git:status', '/repo')
    await invoke('github:check-cli')
    await invoke('github:pr-list', '/repo')
    await invoke('github:issue-list', '/repo')
    await invoke('github:pr-view', '/repo', 1)
    await invoke('github:issue-view', '/repo', 1)
    await invoke('github:pr-comment', '/repo', 1, 'hi')
    await invoke('github:issue-comment', '/repo', 1, 'hi')
  }

  it('with isScrubbedEnvKey every git / gh child gets the host env minus the scrubbed keys', async () => {
    const { invoke, execOptions, spawnCalls } = recordingSetup({ isScrubbedEnvKey: isBat })
    await invokeAll(invoke)
    // 7 git:* + gh --version + 6 x (origin lookup + gh)
    expect(execOptions).toHaveLength(7 + 1 + 6 * 2)
    for (const { file, options } of execOptions) {
      expect(options.env, file).toEqual(EXPECTED)
      expect(options).toMatchObject({ windowsHide: true })
    }
    expect(spawnCalls).toHaveLength(1)
    expect((spawnCalls[0].options as { env?: unknown }).env).toEqual(EXPECTED)
    expect(spawnCalls[0].options).toMatchObject({ stdio: 'ignore', windowsHide: true })
    // GH_HOST still reaches the login check
    expect(spawnCalls[0].args.slice(2, 4)).toEqual(['--hostname', 'ghe.example.com'])
  })

  it('the env is read per call (not frozen at registration)', async () => {
    let env: NodeJS.ProcessEnv = { PATH: '/a', BAT_X: '1' }
    const { invoke, execOptions } = recordingSetup({ isScrubbedEnvKey: isBat, getEnv: () => env })
    await invoke('git:branch', '/repo')
    env = { PATH: '/b', BAT_X: '1' }
    await invoke('git:branch', '/repo')
    expect(execOptions.map(c => c.options.env)).toEqual([{ PATH: '/a' }, { PATH: '/b' }])
  })

  it('without isScrubbedEnvKey (Electron) no child gets an `env` option: process.env is inherited as before', async () => {
    const { invoke, execOptions, spawnCalls } = recordingSetup({})
    await invokeAll(invoke)
    expect(execOptions).toHaveLength(7 + 1 + 6 * 2)
    for (const { file, options } of execOptions) expect(options, file).not.toHaveProperty('env')
    expect(spawnCalls).toHaveLength(1)
    expect(spawnCalls[0].options).toEqual({ stdio: 'ignore', windowsHide: true })
  })
})

describe('github:check-cli (D133: gh auth status exit code, never gh auth token)', () => {
  it('exit 0 → authenticated; spawn args are `auth status --hostname github.com --active`, output discarded', async () => {
    const { spawn, calls } = fakeSpawn(0)
    const { invoke, execCalls } = setup({ spawn })
    const result = await invoke('github:check-cli')
    expect(result).toEqual({
      installed: true, authenticated: true, authState: 'authenticated',
      path: GH, source: 'path', attemptedPaths: FOUND.attemptedPaths,
    })
    expect(calls).toHaveLength(1)
    expect(calls[0].file).toBe(GH)
    expect(calls[0].args).toEqual(['auth', 'status', '--hostname', 'github.com', '--active'])
    expect(calls[0].options).toMatchObject({ stdio: 'ignore', windowsHide: true })
    expect(execCalls).toEqual([{ file: GH, args: ['--version'] }])
  })

  it('never runs `gh auth token` (any spawn / execFileSync)', async () => {
    for (const outcome of [0, 1, 'hang', 'error'] as const) {
      const { spawn, calls } = fakeSpawn(outcome)
      const { invoke, execCalls } = setup({ spawn, ghAuthTimeoutMs: 20 })
      await invoke('github:check-cli')
      for (const args of [...calls.map(c => c.args), ...execCalls.map(c => c.args)]) {
        expect(args).not.toContain('token')
        expect(args).not.toContain('--show-token')
      }
    }
  })

  it('exit 1 → installed, not authenticated (no error)', async () => {
    const { invoke } = setup({ spawn: fakeSpawn(1).spawn })
    const result = await invoke('github:check-cli') as Record<string, unknown>
    expect(result).toMatchObject({ installed: true, authenticated: false, authState: 'unauthenticated', path: GH })
    expect(result.error).toBeUndefined()
  })

  it('timeout → unknown: child killed, authenticated false, error names the timeout', async () => {
    const { spawn, calls } = fakeSpawn('hang')
    const { invoke } = setup({ spawn, ghAuthTimeoutMs: 20 })
    const result = await invoke('github:check-cli') as Record<string, unknown>
    expect(result).toMatchObject({ installed: true, authenticated: false, authState: 'unknown', path: GH })
    expect(String(result.error)).toMatch(/timeout 20ms/)
    expect(calls[0].child.killed).toBe(true)
  })

  it('spawn error or a signal → unknown', async () => {
    for (const outcome of ['error', null] as const) {
      const { invoke } = setup({ spawn: fakeSpawn(outcome).spawn })
      expect(await invoke('github:check-cli')).toMatchObject({ installed: true, authenticated: false, authState: 'unknown' })
    }
  })

  it('gh not found / --version failing → not installed, auth never checked', async () => {
    const { spawn, calls } = fakeSpawn(0)
    const notFound = setup({ spawn, resolveGh: async () => ({ found: false, attemptedPaths: ['/usr/bin/gh'], error: 'GitHub CLI executable was not found.' }) })
    expect(await notFound.invoke('github:check-cli')).toEqual({
      installed: false, authenticated: false, attemptedPaths: ['/usr/bin/gh'], error: 'GitHub CLI executable was not found.',
    })
    const broken = setup({ spawn, versionThrows: true })
    expect(await broken.invoke('github:check-cli')).toMatchObject({ installed: false, authenticated: false, path: GH, error: 'spawn gh ENOENT' })
    expect(calls).toEqual([])
  })

  it('custom path argument is resolved per request; the configured path is cached', async () => {
    const resolveGh = vi.fn(async () => FOUND)
    const { invoke } = setup({ spawn: fakeSpawn(0).spawn, resolveGh, getGithubCliPath: () => ' /opt/gh ' })
    await invoke('github:check-cli', '/custom/gh')
    await invoke('github:check-cli')
    await invoke('github:check-cli')
    expect(resolveGh.mock.calls).toEqual([[{ customPath: '/custom/gh' }], [{ customPath: '/opt/gh' }]])
  })

  it('default timeout is set', () => {
    expect(GH_AUTH_STATUS_TIMEOUT_MS).toBeGreaterThan(0)
  })
})

describe('ghAuthStatusArgs', () => {
  it('uses --active from gh 2.40.0 (multi-account), plain status before', () => {
    expect(ghAuthStatusArgs('gh version 2.40.0 (2023-12-07)', {})).toContain('--active')
    expect(ghAuthStatusArgs('gh version 2.39.2 (2023-11-14)', {})).not.toContain('--active')
    expect(ghAuthStatusArgs('gh version 1.14.0', {})).not.toContain('--active')
    expect(ghAuthStatusArgs('something else', {})).toContain('--active')
  })

  it('checks GH_HOST when set to a plain hostname, else github.com', () => {
    expect(ghAuthStatusArgs('gh version 2.102.0', { GH_HOST: 'ghe.example.com' }).slice(2, 4)).toEqual(['--hostname', 'ghe.example.com'])
    expect(ghAuthStatusArgs('gh version 2.102.0', { GH_HOST: 'evil host; rm' }).slice(2, 4)).toEqual(['--hostname', 'github.com'])
    expect(ghAuthStatusArgs('gh version 2.102.0', {}).slice(2, 4)).toEqual(['--hostname', 'github.com'])
  })

  it('parseGhVersion', () => {
    expect(parseGhVersion('gh version 2.102.0 (2026-09-30)')).toEqual([2, 102, 0])
    expect(parseGhVersion('')).toBeNull()
  })
})

describe('slow git / gh call log (T1100 / BUG-273: logging only)', () => {
  /** A clock that `execFileSync` moves forward by `ms` per call. */
  function timedSetup(ms: number, behave: (file: string, args: string[]) => string = () => 'main\n') {
    let clock = 0
    const logs: string[] = []
    const calls: Array<{ file: string; args: string[]; options: unknown }> = []
    const { invoke } = setup({
      spawn: fakeSpawn(0).spawn,
      now: () => clock,
      logSlowCall: message => { logs.push(message) },
      execFileSync: (file, args, options) => {
        calls.push({ file, args, options })
        clock += ms
        return behave(file, args)
      },
    })
    return { invoke, logs, calls }
  }

  it('threshold constant is 1 s; calls below it are not logged', async () => {
    expect(GIT_SLOW_CALL_LOG_MS).toBe(1_000)
    const { invoke, logs } = timedSetup(999)
    await invoke('git:status', '/repo')
    await invoke('git:branch', '/repo')
    expect(logs).toEqual([])
  })

  it('a slow git call logs only the subcommand name and ms — no path, argument or output', async () => {
    const SECRET = '/Users/tester/secret-repo'
    const { invoke, logs } = timedSetup(1_234, (_f, args) => args[0] === 'status' ? ` M ${SECRET}/a.ts\n` : 'git@github.com:o/r.git\n')
    await invoke('git:status', SECRET)
    await invoke('git:diff', SECRET, 'abc123', `${SECRET}/a.ts`)
    await invoke('git:branch', SECRET)
    await invoke('git:get-github-url', SECRET)
    expect(logs).toEqual([
      '[git] slow status 1234ms',
      '[git] slow diff 1234ms',
      '[git] slow rev-parse 1234ms',
      '[git] slow remote 1234ms',
    ])
    for (const line of logs) {
      expect(line).not.toContain('secret')
      expect(line).not.toContain('abc123')
      expect(line).not.toContain('porcelain')
    }
  })

  it('gh calls are named `gh <subcommand>`; the gh path, repo and body are never logged', async () => {
    const { invoke, logs } = timedSetup(2_000, (file, args) => {
      if (file === GH && args[0] === '--version') return 'gh version 2.102.0\n'
      if (file === GH) return '[]'
      return 'git@github.com:o/r.git\n'
    })
    await invoke('github:check-cli')
    await invoke('github:pr-view', '/repo', 7)
    await invoke('github:issue-comment', '/repo', 7, 'private body text')
    expect(logs).toEqual([
      '[git] slow gh --version 2000ms',
      '[git] slow remote 2000ms', '[git] slow gh pr view 2000ms',
      '[git] slow remote 2000ms', '[git] slow gh issue comment 2000ms',
    ])
    expect(logs.join('\n')).not.toMatch(/usr\/bin|o\/r|private|\b7\b/)
  })

  it('a slow call that fails is still logged (error kind only) and the handler result is unchanged', async () => {
    const { invoke, logs } = timedSetup(5_003, () => {
      throw Object.assign(new Error('spawnSync git ETIMEDOUT /Users/tester/x'), { code: 'ETIMEDOUT' })
    })
    expect(await invoke('git:status', '/repo')).toEqual([])
    expect(await invoke('git:branch', '/repo')).toBeNull()
    expect(logs).toEqual(['[git] slow status 5003ms (timeout)', '[git] slow rev-parse 5003ms (timeout)'])
    const failing = timedSetup(1_500, () => { throw new Error('fatal: not a git repository') })
    expect(await failing.invoke('git:log', '/repo', 3)).toEqual([])
    expect(failing.logs).toEqual(['[git] slow log 1500ms (error)'])
  })

  it('the call itself is unchanged: same file, args and options reach execFileSync', async () => {
    const { invoke, calls } = timedSetup(3_000)
    await invoke('git:status', '/repo')
    expect(calls).toEqual([{ file: 'git', args: ['status', '--porcelain', '-uall'], options: { cwd: '/repo', encoding: 'utf-8', timeout: 5000, windowsHide: true } }])
  })

  it('a throwing log sink never affects the call', async () => {
    const { invoke } = setup({
      now: (() => { let t = 0; return () => (t += 5_000) })(),
      logSlowCall: () => { throw new Error('disk full') },
      execFileSync: () => 'main\n',
    })
    expect(await invoke('git:branch', '/repo')).toBe('main')
  })

  it('gitSlowCallName keeps only subcommand-shaped tokens', () => {
    expect(gitSlowCallName(true, ['status', '--porcelain'])).toBe('status')
    expect(gitSlowCallName(true, ['/etc/passwd'])).toBe('?')
    expect(gitSlowCallName(true, [])).toBe('?')
    expect(gitSlowCallName(false, ['pr', 'list', '--repo', 'o/r'])).toBe('gh pr list')
    expect(gitSlowCallName(false, ['--version'])).toBe('gh --version')
    expect(gitSlowCallName(false, ['pr', '12'])).toBe('gh pr')
    expect(gitSlowCallName(false, ['C:\\x', 'list'])).toBe('gh')
  })
})

describe('checkGhAuth', () => {
  it('a throwing spawn is unknown', async () => {
    const spawn: GhAuthSpawn = () => { throw new Error('EPERM') }
    await expect(checkGhAuth(GH, ['auth', 'status'], { spawn })).resolves.toBe('unknown')
  })

  it('settles once (exit after timeout is ignored)', async () => {
    const { spawn, calls } = fakeSpawn('hang')
    const state = await checkGhAuth(GH, ['auth', 'status'], { spawn, timeoutMs: 10 })
    calls[0].child.emit('exit', 0, null)
    expect(state).toBe('unknown')
  })
})

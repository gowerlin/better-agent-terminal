// @vitest-environment node
/**
 * T1202 (PLAN-081 route C): `git:changes` / `git:stage` / `git:unstage` / `git:commit`
 * (registerGitHandlers → electron/git/vscode-git/bat-git-service.ts on the ported VS Code git.ts).
 *
 * Real git against `mkdtemp` repos — the user's repos are never touched. Covers: stage → unstage →
 * stage → commit, paths escaping the repo, helper callers, a commit that runs past its timeout, the
 * child env / config (GIT_TERMINAL_PROMPT, core.longpaths on Windows) seen from inside a hook, and
 * that `[git-write]` lines carry no path and no commit message.
 */
import { execFileSync } from 'child_process'
import * as fs from 'fs'
import * as os from 'os'
import * as path from 'path'
import { afterAll, afterEach, beforeEach, describe, expect, it } from 'vitest'
import { registerGitHandlers, type GitHandlerDeps } from '../handlers/git'
import type { HandlerContext, SharedHandler } from '../handlers/types'
import { HELPER_CHANNEL_ROLES } from '../remote/helper-capability'
import { GIT_WRITE_MAX_PATHS, formatGitWriteLog, resolveRepoPaths } from '../git/vscode-git/bat-git-service'
import type { GitChangeEntry, GitChangesResult } from '../../src/components/git-panel/git-write-types'

const WRITE_CHANNELS = ['git:changes', 'git:stage', 'git:unstage', 'git:commit'] as const
const LOCAL: HandlerContext = { windowId: 'w1' }
const HELPER_TOWER: HandlerContext = { windowId: null, helper: { terminalId: 't-tower', role: 'tower' } }
const HELPER_WORKER: HandlerContext = { windowId: null, helper: { terminalId: 't-worker', role: 'worker', towerId: 't-tower' } }
const SECRET_MESSAGE = 'T1202 secret commit subject'

const created: string[] = []
afterAll(() => {
  for (const dir of created) fs.rmSync(dir, { recursive: true, force: true, maxRetries: 10, retryDelay: 300 })
})

function gitIn(repo: string, ...args: string[]): string {
  return execFileSync('git', ['-C', repo, ...args], { encoding: 'utf-8', timeout: 10_000, windowsHide: true })
}

/** A repo with one commit and user config of its own (no global config needed). */
function makeRepo(label: string): string {
  const repo = fs.mkdtempSync(path.join(os.tmpdir(), `bat-t1202-${label}-`))
  created.push(repo)
  execFileSync('git', ['-c', 'init.defaultBranch=main', 'init', '-q', repo], { timeout: 10_000, windowsHide: true })
  gitIn(repo, 'config', 'user.name', 't1202')
  gitIn(repo, 'config', 'user.email', 't1202@localhost')
  gitIn(repo, 'config', 'commit.gpgsign', 'false')
  gitIn(repo, 'config', 'core.autocrlf', 'false')
  fs.writeFileSync(path.join(repo, 'base.txt'), 'base\n')
  gitIn(repo, 'add', 'base.txt')
  gitIn(repo, 'commit', '-q', '--no-verify', '-m', 'base')
  return repo
}

function makeHandlers(overrides: Partial<GitHandlerDeps> = {}) {
  const handlers = new Map<string, SharedHandler>()
  const lines: string[] = []
  registerGitHandlers((channel, handler) => { handlers.set(channel, handler) }, {
    getGithubCliPath: () => undefined,
    logGitWrite: line => lines.push(line),
    ...overrides,
  })
  const invoke = (channel: string, ctx: HandlerContext, ...args: unknown[]) => {
    const handler = handlers.get(channel)
    if (!handler) throw new Error(`no handler ${channel}`)
    return Promise.resolve(handler(ctx, ...args)) as Promise<any>
  }
  return { invoke, lines }
}

const byPath = (entries: GitChangeEntry[]) => Object.fromEntries(entries.map(e => [e.path, `${e.x}${e.y}`]))

describe('git write channels (T1202)', { timeout: 60_000 }, () => {
  let repo: string
  let h: ReturnType<typeof makeHandlers>

  beforeEach(() => {
    repo = makeRepo('flow')
    h = makeHandlers()
  })

  it('stage two files → unstage one → stage it again → commit; git agrees with git:changes', async () => {
    fs.writeFileSync(path.join(repo, 'a.txt'), 'a\n')
    fs.mkdirSync(path.join(repo, 'dir'))
    fs.writeFileSync(path.join(repo, 'dir', 'b.txt'), 'b\n')
    fs.writeFileSync(path.join(repo, 'base.txt'), 'base\nchanged\n')

    let changes = await h.invoke('git:changes', LOCAL, repo) as GitChangesResult
    expect(changes).toMatchObject({ ok: true, didHitLimit: false })
    if (!changes.ok) throw new Error('changes failed')
    expect(byPath(changes.entries)).toEqual({ 'a.txt': '??', 'dir/b.txt': '??', 'base.txt': ' M' })

    expect(await h.invoke('git:stage', LOCAL, repo, ['a.txt', 'dir/b.txt'])).toEqual({ ok: true })
    changes = await h.invoke('git:changes', LOCAL, repo) as GitChangesResult
    if (!changes.ok) throw new Error('changes failed')
    expect(byPath(changes.entries)).toEqual({ 'a.txt': 'A ', 'dir/b.txt': 'A ', 'base.txt': ' M' })

    expect(await h.invoke('git:unstage', LOCAL, repo, ['dir/b.txt'])).toEqual({ ok: true })
    changes = await h.invoke('git:changes', LOCAL, repo) as GitChangesResult
    if (!changes.ok) throw new Error('changes failed')
    expect(byPath(changes.entries)).toEqual({ 'a.txt': 'A ', 'dir/b.txt': '??', 'base.txt': ' M' })

    // A subdirectory cwd works too (the repo root comes from rev-parse).
    expect(await h.invoke('git:stage', LOCAL, path.join(repo, 'dir'), ['base.txt'])).toEqual({ ok: true })

    const commit = await h.invoke('git:commit', LOCAL, repo, SECRET_MESSAGE)
    expect(commit).toMatchObject({ ok: true })
    expect(commit.commit).toMatch(/^[0-9a-f]{7,}$/)
    expect(gitIn(repo, 'log', '-1', '--format=%s').trim()).toBe(SECRET_MESSAGE)
    expect(gitIn(repo, 'rev-parse', '--short', 'HEAD').trim()).toBe(commit.commit)
    expect(gitIn(repo, 'show', '--name-only', '--format=', 'HEAD').trim().split('\n').sort()).toEqual(['a.txt', 'base.txt'])

    changes = await h.invoke('git:changes', LOCAL, repo) as GitChangesResult
    if (!changes.ok) throw new Error('changes failed')
    expect(byPath(changes.entries)).toEqual({ 'dir/b.txt': '??' })
    expect(gitIn(repo, 'status', '--porcelain', '-uall').trim()).toBe('?? dir/b.txt')

    // 🔴 The log has operation / count / ms / result only: no path, no message.
    expect(h.lines.length).toBeGreaterThanOrEqual(6)
    for (const line of h.lines) {
      expect(line).toMatch(/^\[git-write\] (changes|stage|unstage|commit) files=\d+ \d+ms [A-Z_/a-z]+$/)
      expect(line).not.toContain('a.txt')
      expect(line).not.toContain('b.txt')
      expect(line).not.toContain(SECRET_MESSAGE)
      expect(line).not.toContain(path.basename(repo))
    }
  })

  it('a path outside the repository is refused and nothing is staged', async () => {
    const outside = path.join(path.dirname(repo), `bat-t1202-outside-${process.pid}.txt`)
    fs.writeFileSync(outside, 'x\n')
    created.push(outside)
    fs.writeFileSync(path.join(repo, 'ok.txt'), 'ok\n')
    for (const bad of [['../' + path.basename(outside)], [outside], ['.'], [''], ['ok.txt', '../x'], ['dir/../../x'], ['a\0b']]) {
      expect(await h.invoke('git:stage', LOCAL, repo, bad), JSON.stringify(bad)).toMatchObject({ ok: false })
      expect(await h.invoke('git:unstage', LOCAL, repo, bad), JSON.stringify(bad)).toMatchObject({ ok: false })
    }
    expect(await h.invoke('git:stage', LOCAL, repo, ['../x'])).toEqual({ ok: false, code: 'PATH_OUTSIDE_REPO' })
    expect(await h.invoke('git:stage', LOCAL, repo, [outside])).toEqual({ ok: false, code: 'PATH_OUTSIDE_REPO' })
    expect(gitIn(repo, 'diff', '--cached', '--name-only').trim()).toBe('')
    // An absolute path inside the repo is fine (made repo-relative).
    expect(await h.invoke('git:stage', LOCAL, repo, [path.join(repo, 'ok.txt')])).toEqual({ ok: true })
    expect(gitIn(repo, 'diff', '--cached', '--name-only').trim()).toBe('ok.txt')
  })

  it('arguments are narrowed: wrong types, too many paths, empty message', async () => {
    expect(await h.invoke('git:stage', LOCAL, repo, 'a.txt')).toEqual({ ok: false, code: 'INVALID_ARGS' })
    expect(await h.invoke('git:stage', LOCAL, repo, [])).toEqual({ ok: false, code: 'INVALID_ARGS' })
    expect(await h.invoke('git:stage', LOCAL, 42, ['a.txt'])).toEqual({ ok: false, code: 'INVALID_ARGS' })
    expect(await h.invoke('git:stage', LOCAL, repo, [1])).toEqual({ ok: false, code: 'PATH_OUTSIDE_REPO' })
    expect(await h.invoke('git:stage', LOCAL, repo, Array.from({ length: GIT_WRITE_MAX_PATHS + 1 }, (_, i) => `f${i}`)))
      .toEqual({ ok: false, code: 'INVALID_ARGS' })
    expect(await h.invoke('git:changes', LOCAL, { cwd: repo })).toEqual({ ok: false, code: 'INVALID_ARGS' })
    expect(await h.invoke('git:commit', LOCAL, repo, '   \n')).toEqual({ ok: false, code: 'EMPTY_MESSAGE' })
    expect(await h.invoke('git:commit', LOCAL, repo, 42)).toEqual({ ok: false, code: 'INVALID_ARGS' })
    expect(await h.invoke('git:commit', LOCAL, repo, 'x'.repeat(64 * 1024 + 1))).toEqual({ ok: false, code: 'INVALID_ARGS' })
  })

  it('nothing staged: the commit fails with git\'s own words', async () => {
    const result = await h.invoke('git:commit', LOCAL, repo, 'nothing here')
    expect(result).toMatchObject({ ok: false, code: 'GIT_ERROR' })
    expect(result.detail).toMatch(/nothing to commit|no changes added/i)
  })

  it('amend with an empty message keeps the previous message', async () => {
    fs.writeFileSync(path.join(repo, 'extra.txt'), 'e\n')
    expect(await h.invoke('git:stage', LOCAL, repo, ['extra.txt'])).toEqual({ ok: true })
    expect(await h.invoke('git:commit', LOCAL, repo, '', { amend: true })).toMatchObject({ ok: true })
    expect(gitIn(repo, 'log', '--format=%s').trim().split('\n')).toEqual(['base'])
    expect(gitIn(repo, 'show', '--name-only', '--format=', 'HEAD').trim().split('\n').sort()).toEqual(['base.txt', 'extra.txt'])
  })

  it('a directory that is not a repository answers NOT_A_REPO on every channel', async () => {
    const plain = fs.mkdtempSync(path.join(os.tmpdir(), 'bat-t1202-plain-'))
    created.push(plain)
    expect(await h.invoke('git:changes', LOCAL, plain)).toEqual({ ok: false, code: 'NOT_A_REPO' })
    expect(await h.invoke('git:stage', LOCAL, plain, ['a'])).toEqual({ ok: false, code: 'NOT_A_REPO' })
    expect(await h.invoke('git:unstage', LOCAL, plain, ['a'])).toEqual({ ok: false, code: 'NOT_A_REPO' })
    expect(await h.invoke('git:commit', LOCAL, plain, 'm')).toEqual({ ok: false, code: 'NOT_A_REPO' })
    expect(await h.invoke('git:changes', LOCAL, path.join(plain, 'missing'))).toEqual({ ok: false, code: 'NOT_A_REPO' })
  })

  it('helper callers (tower and worker capability) are refused on all four channels, and the channels are not helper channels', async () => {
    fs.writeFileSync(path.join(repo, 'h.txt'), 'h\n')
    for (const ctx of [HELPER_TOWER, HELPER_WORKER]) {
      expect(await h.invoke('git:changes', ctx, repo)).toEqual({ ok: false, code: 'FORBIDDEN' })
      expect(await h.invoke('git:stage', ctx, repo, ['h.txt'])).toEqual({ ok: false, code: 'FORBIDDEN' })
      expect(await h.invoke('git:unstage', ctx, repo, ['h.txt'])).toEqual({ ok: false, code: 'FORBIDDEN' })
      expect(await h.invoke('git:commit', ctx, repo, 'm')).toEqual({ ok: false, code: 'FORBIDDEN' })
    }
    expect(gitIn(repo, 'diff', '--cached', '--name-only').trim()).toBe('')
    for (const channel of WRITE_CHANNELS) {
      expect(Object.prototype.hasOwnProperty.call(HELPER_CHANNEL_ROLES, channel), channel).toBe(false)
    }
  })

  it('the commit child gets GIT_TERMINAL_PROMPT=0 (and core.longpaths=true on Windows); the message goes on stdin', async () => {
    const probe = path.join(repo, '.git', 'bat-t1202-probe')
    const hook = path.join(repo, '.git', 'hooks', 'pre-commit')
    fs.writeFileSync(hook, `#!/bin/sh\necho "prompt=$GIT_TERMINAL_PROMPT" > .git/bat-t1202-probe\necho "longpaths=$(git config --get core.longpaths)" >> .git/bat-t1202-probe\n`)
    fs.chmodSync(hook, 0o755)
    fs.writeFileSync(path.join(repo, 'p.txt'), 'p\n')
    expect(await h.invoke('git:stage', LOCAL, repo, ['p.txt'])).toEqual({ ok: true })
    const message = 'line one; $(echo not-run) `id` "quoted"\n\nbody | & > <'
    expect(await h.invoke('git:commit', LOCAL, repo, message)).toMatchObject({ ok: true })
    const text = fs.readFileSync(probe, 'utf-8')
    expect(text).toContain('prompt=0')
    if (process.platform === 'win32') expect(text).toContain('longpaths=true')
    expect(gitIn(repo, 'log', '-1', '--format=%B').trim()).toBe(message)
  })

  it('git:status (the existing channel) is unchanged next to the new ones', async () => {
    fs.writeFileSync(path.join(repo, 'u.txt'), 'u\n')
    expect(await h.invoke('git:status', LOCAL, repo)).toEqual([{ status: '??', file: 'u.txt' }])
  })
})

describe('git:commit timeout (T1202)', { timeout: 60_000 }, () => {
  let repo: string
  afterEach(() => { /* dirs removed in afterAll (the killed hook may still hold the cwd for a moment on Windows) */ })

  it('a commit whose hook runs past the timeout fails with TIMEOUT, and no commit lands later', async () => {
    repo = makeRepo('timeout')
    const hook = path.join(repo, '.git', 'hooks', 'pre-commit')
    fs.writeFileSync(hook, '#!/bin/sh\nsleep 4\n')
    fs.chmodSync(hook, 0o755)
    fs.writeFileSync(path.join(repo, 't.txt'), 't\n')
    const h = makeHandlers({ gitWriteTimeouts: { commit: 800 } })
    expect(await h.invoke('git:stage', LOCAL, repo, ['t.txt'])).toEqual({ ok: true })
    const started = Date.now()
    const result = await h.invoke('git:commit', LOCAL, repo, 'slow')
    expect(result).toMatchObject({ ok: false, code: 'TIMEOUT', gitErrorCode: 'Timeout' })
    expect(Date.now() - started).toBeLessThan(4_000)
    expect(h.lines.at(-1)).toMatch(/^\[git-write\] commit files=0 \d+ms TIMEOUT$/)
    // The killed git (and its hook) must not finish the commit after the timeout was reported.
    await new Promise(resolve => setTimeout(resolve, 5_000))
    expect(gitIn(repo, 'log', '--format=%s').trim().split('\n')).toEqual(['base'])
  })
})

describe('resolveRepoPaths / formatGitWriteLog (T1202)', () => {
  const root = path.resolve(os.tmpdir(), 'bat-t1202-root')
  it('keeps repo-relative / separated paths and drops duplicates', () => {
    expect(resolveRepoPaths(root, ['a.txt', 'dir/b.txt', 'a.txt', path.join(root, 'c.txt')])).toEqual(['a.txt', 'dir/b.txt', 'c.txt'])
    expect(resolveRepoPaths(root, ['dir/../a.txt'])).toEqual(['a.txt'])
  })
  it('refuses the root, `..`, other absolute paths, NUL and non-strings', () => {
    for (const bad of ['.', '', '..', '../x', 'dir/../../x', path.resolve(root, '..', 'x'), 'a\0b']) {
      expect(resolveRepoPaths(root, [bad]), bad).toBeNull()
    }
    expect(resolveRepoPaths(root, [1 as unknown])).toBeNull()
  })
  it('the log line keeps only an upstream-style error code word', () => {
    expect(formatGitWriteLog('stage', 2, 12.4, 'ok')).toBe('[git-write] stage files=2 12ms ok')
    expect(formatGitWriteLog('commit', 0, 3, 'GIT_ERROR', 'NoUserNameConfigured')).toBe('[git-write] commit files=0 3ms GIT_ERROR/NoUserNameConfigured')
    expect(formatGitWriteLog('commit', 0, 3, 'GIT_ERROR', 'weird value/with path')).toBe('[git-write] commit files=0 3ms GIT_ERROR')
  })
})

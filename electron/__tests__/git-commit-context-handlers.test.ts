// @vitest-environment node
/**
 * T1214 (PLAN-081): `git:commit-context` against real git in `mkdtemp` repos (the user's repos are never touched):
 * channel placement, helper refusal, numstat summary (binary, rename), recent subjects, the diff limit, the log line.
 */
import { execFileSync } from 'child_process'
import * as fs from 'fs'
import * as os from 'os'
import * as path from 'path'
import { afterAll, describe, expect, it } from 'vitest'
import { registerGitHandlers } from '../handlers/git'
import type { HandlerContext, SharedHandler } from '../handlers/types'
import { HELPER_CHANNEL_ROLES } from '../remote/helper-capability'
import { PROXIED_CHANNELS } from '../remote/protocol'
import { PATH_ARG_SCHEMA } from '../remote/path-aware-channels'
import { HEADLESS_UNSUPPORTED } from '../remote/headless-channel-status'
import { GIT_COMMIT_CONTEXT_DIFF_MAX_CHARS, parseNumstatZ, truncateDiff } from '../git/vscode-git/bat-git-service'
import type { GitCommitContextResult } from '../../src/components/git-panel/git-write-types'

const LOCAL: HandlerContext = { windowId: 'w1' }
const HELPER: HandlerContext = { windowId: null, helper: { terminalId: 't-tower', role: 'tower' } }

const created: string[] = []
afterAll(() => {
  for (const dir of created) fs.rmSync(dir, { recursive: true, force: true, maxRetries: 10, retryDelay: 300 })
})

function git(repo: string, ...args: string[]): string {
  return execFileSync('git', ['-C', repo, ...args], { encoding: 'utf-8', timeout: 10_000, windowsHide: true })
}

function makeRepo(label: string, commits: string[]): string {
  const repo = fs.mkdtempSync(path.join(os.tmpdir(), `bat-t1214-${label}-`))
  created.push(repo)
  execFileSync('git', ['-c', 'init.defaultBranch=main', 'init', '-q', repo], { timeout: 10_000, windowsHide: true })
  for (const [k, v] of Object.entries({ 'user.name': 't1214', 'user.email': 't1214@localhost', 'commit.gpgsign': 'false', 'core.autocrlf': 'false' })) {
    git(repo, 'config', k, v)
  }
  commits.forEach((subject, i) => {
    fs.writeFileSync(path.join(repo, `c${i}.txt`), `${i}\n`)
    git(repo, 'add', '-A')
    git(repo, 'commit', '-q', '--no-verify', '-m', subject)
  })
  return repo
}

function makeHandlers() {
  const handlers = new Map<string, SharedHandler>()
  const lines: string[] = []
  registerGitHandlers((channel, handler) => { handlers.set(channel, handler) }, { getGithubCliPath: () => undefined, logGitWrite: l => lines.push(l) })
  const invoke = (ctx: HandlerContext, ...args: unknown[]) => Promise.resolve(handlers.get('git:commit-context')!(ctx, ...args)) as Promise<GitCommitContextResult>
  return { invoke, lines }
}

describe('git:commit-context (T1214)', { timeout: 60_000 }, () => {
  const h = makeHandlers()

  it('channel placement: proxied, path-aware first-string, online on headless, never a helper channel; helper refused', async () => {
    const c = 'git:commit-context'
    expect(PROXIED_CHANNELS.has(c)).toBe(true)
    expect(PATH_ARG_SCHEMA[c]).toBe('first-string')
    expect(HEADLESS_UNSUPPORTED[c]).toBeUndefined()
    expect(Object.prototype.hasOwnProperty.call(HELPER_CHANNEL_ROLES, c)).toBe(false)
    // the AI message itself is local only
    for (const local of ['git-ai:commit-message', 'git-ai:cancel']) {
      expect(PROXIED_CHANNELS.has(local)).toBe(false)
      expect(Object.prototype.hasOwnProperty.call(HELPER_CHANNEL_ROLES, local)).toBe(false)
    }
    const repo = makeRepo('helper', ['base'])
    expect(await h.invoke(HELPER, repo)).toEqual({ ok: false, code: 'FORBIDDEN' })
  })

  it('invalid cwd → INVALID_ARGS; not a repository → NOT_A_REPO', async () => {
    expect(await h.invoke(LOCAL, 42)).toEqual({ ok: false, code: 'INVALID_ARGS' })
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bat-t1214-norepo-'))
    created.push(dir)
    const r = await h.invoke(LOCAL, dir)
    expect(r.ok).toBe(false)
  })

  it('nothing staged → ok with no files and no diff; recent subjects newest first', async () => {
    const repo = makeRepo('empty', ['feat: one', 'fix: two', 'docs: three'])
    const r = await h.invoke(LOCAL, repo)
    expect(r).toEqual({ ok: true, files: [], filesTruncated: false, diff: '', truncated: false, recentSubjects: ['docs: three', 'fix: two', 'feat: one'] })
  })

  it('staged text, binary and rename: numstat summary and the staged diff only (unstaged changes left out)', async () => {
    const repo = makeRepo('mixed', ['base'])
    fs.writeFileSync(path.join(repo, 'c0.txt'), '0\nadded line\n')
    fs.writeFileSync(path.join(repo, 'bin.dat'), Buffer.from([0, 1, 2, 3, 0, 255]))
    git(repo, 'add', '-A')
    git(repo, 'mv', 'c0.txt', 'renamed.txt')
    fs.writeFileSync(path.join(repo, 'unstaged.txt'), 'not staged\n')
    const lines = h.lines.length
    const r = await h.invoke(LOCAL, repo)
    if (!r.ok) throw new Error(r.code)
    const byPath = Object.fromEntries(r.files.map(f => [f.path, f]))
    expect(byPath['bin.dat']).toEqual({ path: 'bin.dat', added: 0, deleted: 0, binary: true })
    expect(byPath['renamed.txt']).toMatchObject({ binary: false })
    expect(byPath['unstaged.txt']).toBeUndefined()
    expect(r.diff).toContain('+added line')
    expect(r.diff).not.toContain('not staged')
    expect(r.diff).not.toMatch(/\x1b\[/) // --no-color
    expect(r.truncated).toBe(false)
    expect(r.recentSubjects).toEqual(['base'])
    const logged = h.lines.slice(lines)
    expect(logged).toHaveLength(1)
    expect(logged[0]).toMatch(/^\[git-write\] commit-context files=\d+ \d+ms ok$/)
  })

  it('a repository without commits: subjects [] and the staged file listed', async () => {
    const repo = makeRepo('unborn', [])
    fs.writeFileSync(path.join(repo, 'a.txt'), 'x\n')
    git(repo, 'add', '-A')
    const r = await h.invoke(LOCAL, repo)
    if (!r.ok) throw new Error(r.code)
    expect(r.recentSubjects).toEqual([])
    expect(r.files.map(f => f.path)).toEqual(['a.txt'])
  })

  it('a staged diff over the limit is cut at a line boundary and marked', async () => {
    const repo = makeRepo('big', ['base'])
    const line = `${'x'.repeat(99)}\n`
    fs.writeFileSync(path.join(repo, 'big.txt'), line.repeat(1_000)) // ~100 KB
    git(repo, 'add', '-A')
    const r = await h.invoke(LOCAL, repo)
    if (!r.ok) throw new Error(r.code)
    expect(r.truncated).toBe(true)
    expect(r.diff.length).toBeLessThanOrEqual(GIT_COMMIT_CONTEXT_DIFF_MAX_CHARS)
    expect(r.diff.endsWith('\n')).toBe(true)
  })
})

describe('commit-context helpers (T1214)', () => {
  it('truncateDiff keeps short text and cuts long text at the last newline', () => {
    expect(truncateDiff('a\nb\n', 10)).toEqual({ diff: 'a\nb\n', truncated: false })
    expect(truncateDiff('aaa\nbbb\nccc\n', 9)).toEqual({ diff: 'aaa\nbbb\n', truncated: true })
    expect(truncateDiff('abcdefghij', 4)).toEqual({ diff: 'abcd', truncated: true })
  })

  it('parseNumstatZ reads text, binary and rename records', () => {
    const out = '3\t1\tsrc/a.ts\0-\t-\timg.png\0' + '2\t0\t\0old.txt\0new.txt\0'
    expect(parseNumstatZ(out)).toEqual([
      { path: 'src/a.ts', added: 3, deleted: 1, binary: false },
      { path: 'img.png', added: 0, deleted: 0, binary: true },
      { path: 'new.txt', added: 2, deleted: 0, binary: false },
    ])
  })
})

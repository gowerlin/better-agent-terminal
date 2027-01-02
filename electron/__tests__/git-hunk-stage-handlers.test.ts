// @vitest-environment node
/**
 * T1213 (PLAN-081 P1): `git:file-diff` / `git:stage-hunks` against real git in `mkdtemp` repos (the user's
 * repos are never touched). Every T1210 §4.3 case and the §4.4 whole-file-only reasons; the expected index
 * content is read back with `git cat-file` as bytes.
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
import type { GitFileDiffResult, GitWriteResult } from '../../src/components/git-panel/git-write-types'

const LOCAL: HandlerContext = { windowId: 'w1' }
const HELPER: HandlerContext = { windowId: null, helper: { terminalId: 't-tower', role: 'tower' } }
const CHANNELS = ['git:file-diff', 'git:stage-hunks'] as const

const created: string[] = []
afterAll(() => {
  for (const dir of created) fs.rmSync(dir, { recursive: true, force: true, maxRetries: 10, retryDelay: 300 })
})

function git(repo: string, ...args: string[]): string {
  return execFileSync('git', ['-C', repo, ...args], { encoding: 'utf-8', timeout: 10_000, windowsHide: true })
}
function gitBytes(repo: string, ...args: string[]): Buffer {
  return execFileSync('git', ['-C', repo, ...args], { timeout: 10_000, windowsHide: true })
}
const indexBlob = (repo: string, file: string) => gitBytes(repo, 'cat-file', 'blob', `:${file}`)
const indexMode = (repo: string, file: string) => git(repo, 'ls-files', '-s', '--', file).split(' ')[0]

/** A repo whose first commit has `files` (bytes); `autocrlf` false unless given. */
function makeRepo(label: string, files: Record<string, string | Buffer>, config: Record<string, string> = {}): string {
  const repo = fs.mkdtempSync(path.join(os.tmpdir(), `bat-t1213-${label}-`))
  created.push(repo)
  execFileSync('git', ['-c', 'init.defaultBranch=main', 'init', '-q', repo], { timeout: 10_000, windowsHide: true })
  for (const [k, v] of Object.entries({ 'user.name': 't1213', 'user.email': 't1213@localhost', 'commit.gpgsign': 'false', 'core.autocrlf': 'false', ...config })) {
    git(repo, 'config', k, v)
  }
  for (const [name, content] of Object.entries(files)) write(repo, name, content)
  git(repo, 'add', '-A')
  git(repo, 'commit', '-q', '--no-verify', '-m', 'base')
  return repo
}
function write(repo: string, name: string, content: string | Buffer): void {
  fs.mkdirSync(path.dirname(path.join(repo, name)), { recursive: true })
  fs.writeFileSync(path.join(repo, name), typeof content === 'string' ? Buffer.from(content, 'latin1') : content)
}

function makeHandlers() {
  const handlers = new Map<string, SharedHandler>()
  const lines: string[] = []
  registerGitHandlers((channel, handler) => { handlers.set(channel, handler) }, { getGithubCliPath: () => undefined, logGitWrite: l => lines.push(l) })
  const invoke = <T>(channel: string, ctx: HandlerContext, ...args: unknown[]) => Promise.resolve(handlers.get(channel)!(ctx, ...args)) as Promise<T>
  const diff = async (repo: string, file: string, side: 'unstaged' | 'staged') => {
    const r = await invoke<GitFileDiffResult>('git:file-diff', LOCAL, repo, file, side)
    if (!r.ok) throw new Error(`file-diff failed: ${r.code}`)
    return r
  }
  const stage = async (repo: string, file: string, side: 'unstaged' | 'staged', hunks: number[]) => {
    const d = await diff(repo, file, side)
    return invoke<GitWriteResult>('git:stage-hunks', LOCAL, repo, file, side, d.diffId, hunks)
  }
  return { invoke, diff, stage, lines }
}

const TEN = 'a\nb\nc\nd\ne\nf\ng\nh\ni\nj\n'

describe('git:file-diff / git:stage-hunks (T1213)', { timeout: 60_000 }, () => {
  const h = makeHandlers()

  it('channel placement: proxied, path-aware first-string, online on headless, never a helper channel', async () => {
    for (const c of CHANNELS) {
      expect(PROXIED_CHANNELS.has(c), c).toBe(true)
      expect(PATH_ARG_SCHEMA[c], c).toBe('first-string')
      expect(HEADLESS_UNSUPPORTED[c], c).toBeUndefined()
      expect(Object.prototype.hasOwnProperty.call(HELPER_CHANNEL_ROLES, c), c).toBe(false)
    }
    const repo = makeRepo('helper', { 'f.txt': TEN })
    expect(await h.invoke('git:file-diff', HELPER, repo, 'f.txt', 'unstaged')).toEqual({ ok: false, code: 'FORBIDDEN' })
    expect(await h.invoke('git:stage-hunks', HELPER, repo, 'f.txt', 'unstaged', 'a'.repeat(64), [0])).toEqual({ ok: false, code: 'FORBIDDEN' })
  })

  it('LF, two hunks: the unstaged diff has both; stage the first → staged diff has it, unstaged the other', async () => {
    const repo = makeRepo('lf', { 'f.txt': TEN })
    write(repo, 'f.txt', 'A\nb\nc\nd\ne\nf\ng\nh\ni\nJ\n')
    const d = await h.diff(repo, 'f.txt', 'unstaged')
    expect(d.wholeFileOnly).toBeNull()
    expect(d.hunks).toHaveLength(2)
    expect(d.hunks[0].lines.find(l => l.kind === 'add')).toMatchObject({ text: 'A', newNo: 1, oldNo: null })
    expect(await h.stage(repo, 'f.txt', 'unstaged', [0])).toEqual({ ok: true })
    expect(indexBlob(repo, 'f.txt').toString()).toBe('A\nb\nc\nd\ne\nf\ng\nh\ni\nj\n')
    const staged = await h.diff(repo, 'f.txt', 'staged')
    const unstaged = await h.diff(repo, 'f.txt', 'unstaged')
    expect(staged.hunks.flatMap(x => x.lines.filter(l => l.kind === 'add').map(l => l.text))).toEqual(['A'])
    expect(unstaged.hunks.flatMap(x => x.lines.filter(l => l.kind === 'add').map(l => l.text))).toEqual(['J'])
    // log: operation, count, ms, result — never the path
    expect(h.lines.some(l => /^\[git-write\] stage-hunks files=1 \d+ms ok$/.test(l))).toBe(true)
    expect(h.lines.join('\n')).not.toContain('f.txt')
  })

  it('work tree CRLF, autocrlf=true, index LF → index stays LF', async () => {
    const repo = makeRepo('crlf-auto', { 'f.txt': TEN }, { 'core.autocrlf': 'true' })
    write(repo, 'f.txt', 'A\r\nb\r\nc\r\nd\r\ne\r\nf\r\ng\r\nh\r\ni\r\nJ\r\n')
    expect(await h.stage(repo, 'f.txt', 'unstaged', [0])).toEqual({ ok: true })
    expect(indexBlob(repo, 'f.txt').toString()).toBe('A\nb\nc\nd\ne\nf\ng\nh\ni\nj\n')
  })

  it('index and work tree CRLF, autocrlf=false → CRLF kept', async () => {
    const crlf = TEN.replace(/\n/g, '\r\n')
    const repo = makeRepo('crlf-off', { 'f.txt': crlf })
    write(repo, 'f.txt', crlf.replace('a\r\n', 'A\r\n').replace('j\r\n', 'J\r\n'))
    expect(await h.stage(repo, 'f.txt', 'unstaged', [1])).toEqual({ ok: true })
    expect(indexBlob(repo, 'f.txt').toString()).toBe(crlf.replace('j\r\n', 'J\r\n'))
  })

  it('index stores CRLF, autocrlf=true turned on later → index keeps CRLF (route A converted it to LF)', async () => {
    const crlf = TEN.replace(/\n/g, '\r\n')
    const repo = makeRepo('crlf-late', { 'f.txt': crlf })
    git(repo, 'config', 'core.autocrlf', 'true')
    write(repo, 'f.txt', crlf.replace('a\r\n', 'A\r\n').replace('j\r\n', 'J\r\n'))
    const d = await h.diff(repo, 'f.txt', 'unstaged')
    expect(await h.invoke('git:stage-hunks', LOCAL, repo, 'f.txt', 'unstaged', d.diffId, d.hunks.map((_, i) => i).slice(0, 1))).toEqual({ ok: true })
    expect(indexBlob(repo, 'f.txt').toString()).toBe(crlf.replace('a\r\n', 'A\r\n'))
  })

  it('last line without newline, changed and still without one', async () => {
    const repo = makeRepo('noeol', { 'f.txt': 'a\nb\nj' })
    write(repo, 'f.txt', 'a\nb\nJ')
    const d = await h.diff(repo, 'f.txt', 'unstaged')
    expect(d.hunks[0].lines.filter(l => l.noEol).length).toBe(2)
    expect(await h.stage(repo, 'f.txt', 'unstaged', [0])).toEqual({ ok: true })
    expect(indexBlob(repo, 'f.txt').toString()).toBe('a\nb\nJ')
  })

  it('last line without newline: newline and a line added, whole hunk', async () => {
    const repo = makeRepo('noeol-grow', { 'f.txt': 'a\nb\nj' })
    write(repo, 'f.txt', 'a\nb\nj\nk\n')
    expect(await h.stage(repo, 'f.txt', 'unstaged', [0])).toEqual({ ok: true })
    expect(indexBlob(repo, 'f.txt').toString()).toBe('a\nb\nj\nk\n')
  })

  it('Big5 (not UTF-8): one hunk staged byte for byte; display text decoded with U+FFFD', async () => {
    const zh = Buffer.from([0xa4, 0xa4, 0xa4, 0xe5])
    const test = Buffer.from([0xb4, 0xfa, 0xb8, 0xd5])
    const lines = (first: Buffer, last: Buffer) => Buffer.concat([first, Buffer.from('\nb\nc\nd\ne\nf\ng\nh\ni\n'), last, Buffer.from('\n')])
    const repo = makeRepo('big5', { 'f.txt': lines(zh, zh) })
    write(repo, 'f.txt', lines(test, test))
    const d = await h.diff(repo, 'f.txt', 'unstaged')
    expect(d.hunks).toHaveLength(2)
    expect(d.hunks[0].lines.find(l => l.kind === 'add')!.text).toContain('\ufffd')
    expect(await h.stage(repo, 'f.txt', 'unstaged', [0])).toEqual({ ok: true })
    expect(indexBlob(repo, 'f.txt').equals(lines(test, zh))).toBe(true)
  })

  it('binary → whole file only, no hunks; stage-hunks refused', async () => {
    const repo = makeRepo('binary', { 'b.bin': Buffer.from([0, 1, 2, 3]) })
    write(repo, 'b.bin', Buffer.from([0, 1, 2, 4]))
    const d = await h.diff(repo, 'b.bin', 'unstaged')
    expect([d.wholeFileOnly, d.hunks.length]).toEqual(['binary', 0])
    expect(await h.invoke('git:stage-hunks', LOCAL, repo, 'b.bin', 'unstaged', d.diffId, [0])).toEqual({ ok: false, code: 'WHOLE_FILE_ONLY' })
  })

  it('git mv, then the content changed: stage a hunk under the new path; the staged rename has hunks (T1219)', async () => {
    const repo = makeRepo('mv', { 'old.txt': TEN })
    git(repo, 'mv', 'old.txt', 'new.txt')
    write(repo, 'new.txt', 'A\nb\nc\nd\ne\nf\ng\nh\ni\nJ\n')
    expect(await h.stage(repo, 'new.txt', 'unstaged', [1])).toEqual({ ok: true })
    expect(indexBlob(repo, 'new.txt').toString()).toBe('a\nb\nc\nd\ne\nf\ng\nh\ni\nJ\n')
    // T1219: the staged side of a detected rename is no longer whole file only (git-line-stage.test.ts)
    expect((await h.diff(repo, 'new.txt', 'staged')).wholeFileOnly).toBeNull()
  })

  it('executable bit 100755 kept', async () => {
    const repo = makeRepo('mode', { 'run.sh': TEN })
    git(repo, 'update-index', '--chmod=+x', 'run.sh')
    git(repo, 'commit', '-q', '--no-verify', '-m', 'x')
    write(repo, 'run.sh', 'A\nb\nc\nd\ne\nf\ng\nh\ni\nJ\n')
    expect(await h.stage(repo, 'run.sh', 'unstaged', [0])).toEqual({ ok: true })
    expect(indexMode(repo, 'run.sh')).toBe('100755')
  })

  it('partial unstage: two staged hunks, unstage the second; the work tree is untouched', async () => {
    const repo = makeRepo('unstage', { 'f.txt': TEN })
    const changed = 'A\nb\nc\nd\ne\nf\ng\nh\ni\nJ\n'
    write(repo, 'f.txt', changed)
    git(repo, 'add', 'f.txt')
    expect(await h.stage(repo, 'f.txt', 'staged', [1])).toEqual({ ok: true })
    expect(indexBlob(repo, 'f.txt').toString()).toBe('A\nb\nc\nd\ne\nf\ng\nh\ni\nj\n')
    expect(fs.readFileSync(path.join(repo, 'f.txt'), 'latin1')).toBe(changed)
    expect(h.lines.some(l => /^\[git-write\] unstage-hunks files=1 \d+ms ok$/.test(l))).toBe(true)
  })

  it('stale: the file changed after the diff was read → STALE, index unchanged', async () => {
    const repo = makeRepo('stale', { 'f.txt': TEN })
    write(repo, 'f.txt', 'A\nb\nc\nd\ne\nf\ng\nh\ni\nj\n')
    const d = await h.diff(repo, 'f.txt', 'unstaged')
    write(repo, 'f.txt', 'X\nb\nc\nd\ne\nf\ng\nh\ni\nj\n')
    expect(await h.invoke('git:stage-hunks', LOCAL, repo, 'f.txt', 'unstaged', d.diffId, [0])).toEqual({ ok: false, code: 'STALE' })
    expect(indexBlob(repo, 'f.txt').toString()).toBe(TEN)
    // a hunk index past the end (the diff shrank) is STALE too
    const d2 = await h.diff(repo, 'f.txt', 'unstaged')
    expect(await h.invoke('git:stage-hunks', LOCAL, repo, 'f.txt', 'unstaged', d2.diffId, [5])).toEqual({ ok: false, code: 'STALE' })
  })

  it('whole file only: untracked, new file (staged side), deleted, mode only, filter attribute, conflict-free args checks', async () => {
    const repo = makeRepo('whole', { 'f.txt': TEN, 'gone.txt': 'x\n', 'm.sh': 'm\n', 'lfs.dat': 'l\n', '.gitattributes': 'lfs.dat filter=lfs\n' })
    // T1219: an untracked text file has hunks; an empty one stays whole file only (git-line-stage.test.ts)
    write(repo, 'u.txt', '')
    expect((await h.diff(repo, 'u.txt', 'unstaged')).wholeFileOnly).toBe('untracked')
    write(repo, 'n.txt', 'n\n')
    git(repo, 'add', 'n.txt')
    expect((await h.diff(repo, 'n.txt', 'staged')).wholeFileOnly).toBe('new-file')
    fs.rmSync(path.join(repo, 'gone.txt'))
    expect((await h.diff(repo, 'gone.txt', 'unstaged')).wholeFileOnly).toBe('deleted')
    git(repo, 'update-index', '--chmod=+x', 'm.sh')
    expect((await h.diff(repo, 'm.sh', 'staged')).wholeFileOnly).toBe('mode-only')
    write(repo, 'lfs.dat', 'l2\n')
    expect((await h.diff(repo, 'lfs.dat', 'unstaged')).wholeFileOnly).toBe('filter')
    // no change → no hunks, nothing refused
    expect(await h.diff(repo, 'f.txt', 'unstaged')).toMatchObject({ hunks: [], wholeFileOnly: null })
    // argument checks
    expect(await h.invoke('git:file-diff', LOCAL, repo, 'f.txt', 'both')).toMatchObject({ ok: false, code: 'INVALID_ARGS' })
    expect(await h.invoke('git:file-diff', LOCAL, repo, '../outside.txt', 'unstaged')).toMatchObject({ ok: false, code: 'PATH_OUTSIDE_REPO' })
    const id = 'a'.repeat(64)
    for (const bad of [[], [-1], [1.5], [0, 0], ['0']]) {
      expect(await h.invoke('git:stage-hunks', LOCAL, repo, 'f.txt', 'unstaged', id, bad)).toMatchObject({ ok: false, code: 'INVALID_ARGS' })
    }
    expect(await h.invoke('git:stage-hunks', LOCAL, repo, 'f.txt', 'unstaged', 'not-a-hash', [0])).toMatchObject({ ok: false, code: 'INVALID_ARGS' })
  })

  it('too large: a diff over 5 MB is whole file only', async () => {
    const repo = makeRepo('large', { 'big.txt': 'x\n' })
    write(repo, 'big.txt', `${'y'.repeat(99)}\n`.repeat(60_000)) // ~6 MB
    const d = await h.diff(repo, 'big.txt', 'unstaged')
    expect([d.wholeFileOnly, d.hunks.length]).toEqual(['too-large', 0])
  })

  it('conflicted file → whole file only', async () => {
    const repo = makeRepo('conflict', { 'f.txt': 'base\n' })
    git(repo, 'switch', '-q', '-c', 'other')
    write(repo, 'f.txt', 'other\n')
    git(repo, 'commit', '-q', '-am', 'other')
    git(repo, 'switch', '-q', 'main')
    write(repo, 'f.txt', 'main\n')
    git(repo, 'commit', '-q', '-am', 'main')
    try { git(repo, 'merge', '-q', 'other') } catch { /* conflict expected */ }
    expect((await h.diff(repo, 'f.txt', 'unstaged')).wholeFileOnly).toBe('conflict')
  })
})

// @vitest-environment node
/**
 * T1219 (PLAN-081 P2): stage / unstage single lines. The route C rebuild with a line-level `take`
 * (pure, hand-written diffs) and `git:stage-lines` against real git in `mkdtemp` repos (the user's repos are
 * never touched): only `-`, only `+`, mixed, two ranges in one hunk, "no newline" before / after the marker,
 * CRLF, Big5, the untracked file (partial, whole, mode, eol conversion), the partial unstage of a rename and
 * STALE. Index content is read back with `git cat-file` as bytes.
 */
import { execFileSync } from 'child_process'
import * as fs from 'fs'
import * as os from 'os'
import * as path from 'path'
import { afterAll, describe, expect, it } from 'vitest'
import { parseGitDiff, rebuildBlob } from '../git/vscode-git/hunk-stage'
import { registerGitHandlers } from '../handlers/git'
import type { HandlerContext, SharedHandler } from '../handlers/types'
import { HELPER_CHANNEL_ROLES } from '../remote/helper-capability'
import { PROXIED_CHANNELS } from '../remote/protocol'
import { PATH_ARG_SCHEMA } from '../remote/path-aware-channels'
import { HEADLESS_UNSUPPORTED } from '../remote/headless-channel-status'
import type { GitFileDiffResult, GitLineSelection, GitWriteResult } from '../../src/components/git-panel/git-write-types'

const bytes = (text: string) => Buffer.from(text, 'latin1')
const diffOf = (...lines: string[]) => bytes(`${lines.join('\n')}\n`)
const HEADER = ['diff --git a/f.txt b/f.txt', 'index 1111111..2222222 100644', '--- a/f.txt', '+++ b/f.txt']
/** `take` for `rebuildBlob` from the chosen line indexes of hunk 0 (`invert` for unstage). */
const lines0 = (chosen: number[], invert = false) => (h: number, l: number) => (h === 0 && chosen.includes(l)) !== invert

describe('rebuildBlob with single lines (T1219)', () => {
  // 0 ' a', 1 '-b', 2 '+B', 3 '+X', 4 ' c'
  const { hunks } = parseGitDiff(diffOf(...HEADER, '@@ -1,3 +1,4 @@', ' a', '-b', '+B', '+X', ' c'))
  const base = bytes('a\nb\nc\n')

  it('only a removed line / only an added line / mixed', () => {
    expect(rebuildBlob(base, hunks, lines0([1])).toString('latin1')).toBe('a\nc\n')
    expect(rebuildBlob(base, hunks, lines0([2])).toString('latin1')).toBe('a\nb\nB\nc\n')
    expect(rebuildBlob(base, hunks, lines0([1, 3])).toString('latin1')).toBe('a\nX\nc\n')
  })

  it('two separate ranges in one hunk', () => {
    // 0 ' a', 1 '-b', 2 '+B', 3 ' c', 4 '-d', 5 '+D', 6 ' e'
    const two = parseGitDiff(diffOf(...HEADER, '@@ -1,5 +1,5 @@', ' a', '-b', '+B', ' c', '-d', '+D', ' e')).hunks
    expect(rebuildBlob(bytes('a\nb\nc\nd\ne\n'), two, lines0([1, 2, 5])).toString('latin1')).toBe('a\nB\nc\nd\nD\ne\n')
  })

  it('last line without newline: only the lines before the marker / only the line after it', () => {
    // 0 ' b', 1 '-j' (no newline), 2 '+j', 3 '+k' (no newline)
    const h = parseGitDiff(diffOf(...HEADER, '@@ -2,2 +2,3 @@', ' b', '-j', '\\ No newline at end of file', '+j', '+k', '\\ No newline at end of file')).hunks
    expect(rebuildBlob(bytes('a\nb\nj'), h, lines0([1, 2])).toString('latin1')).toBe('a\nb\nj\n')
    expect(rebuildBlob(bytes('a\nb\nj'), h, lines0([3])).toString('latin1')).toBe('a\nb\nj\nk')
    expect(rebuildBlob(bytes('a\nb\nj'), h, lines0([1])).toString('latin1')).toBe('a\nb\n')
  })

  it('CRLF lines keep their CR; Big5 bytes copied as they are', () => {
    const crlf = parseGitDiff(diffOf(...HEADER, '@@ -1,3 +1,4 @@', ' a\r', '-b\r', '+B\r', '+X\r', ' c\r')).hunks
    expect(rebuildBlob(bytes('a\r\nb\r\nc\r\n'), crlf, lines0([3])).toString('latin1')).toBe('a\r\nb\r\nX\r\nc\r\n')
    const big5 = Buffer.from([0xb4, 0xfa, 0xb8, 0xd5]).toString('latin1')
    const b = parseGitDiff(diffOf(...HEADER, '@@ -1,2 +1,4 @@', ' a', `+${big5}`, '+y', ' c')).hunks
    expect(rebuildBlob(bytes('a\nc\n'), b, lines0([1])).equals(bytes(`a\n${big5}\nc\n`))).toBe(true)
  })

  it('unstage = HEAD blob + the lines NOT chosen', () => {
    // staged diff HEAD 'a\nb\nc\n' → index 'a\nB\nX\nc\n'; unstage '+X' → index 'a\nB\nc\n'
    expect(rebuildBlob(base, hunks, lines0([3], true)).toString('latin1')).toBe('a\nB\nc\n')
    // unstage '-b' (put b back) → 'a\nb\nB\nX\nc\n'
    expect(rebuildBlob(base, hunks, lines0([1], true)).toString('latin1')).toBe('a\nb\nB\nX\nc\n')
  })

  it('an untracked file: empty base and one insertion hunk', () => {
    const h = parseGitDiff(diffOf('diff --git a/u b/u', 'new file mode 100644', '--- /dev/null', '+++ b/u', '@@ -0,0 +1,3 @@', '+x', '+y', '+z')).hunks
    expect(rebuildBlob(Buffer.alloc(0), h, lines0([1])).toString('latin1')).toBe('y\n')
    expect(rebuildBlob(Buffer.alloc(0), h, () => true).toString('latin1')).toBe('x\ny\nz\n')
  })
})

// ── real git ──

const LOCAL: HandlerContext = { windowId: 'w1' }
const HELPER: HandlerContext = { windowId: null, helper: { terminalId: 't-tower', role: 'tower' } }
const created: string[] = []
afterAll(() => {
  for (const dir of created) fs.rmSync(dir, { recursive: true, force: true, maxRetries: 10, retryDelay: 300 })
})

function git(repo: string, ...args: string[]): string {
  return execFileSync('git', ['-C', repo, ...args], { encoding: 'utf-8', timeout: 10_000, windowsHide: true })
}
const gitBytes = (repo: string, ...args: string[]) => execFileSync('git', ['-C', repo, ...args], { timeout: 10_000, windowsHide: true })
const indexBlob = (repo: string, file: string) => gitBytes(repo, 'cat-file', 'blob', `:${file}`)
const indexMode = (repo: string, file: string) => git(repo, 'ls-files', '-s', '--', file).split(' ')[0]

function write(repo: string, name: string, content: string | Buffer): void {
  fs.mkdirSync(path.dirname(path.join(repo, name)), { recursive: true })
  fs.writeFileSync(path.join(repo, name), typeof content === 'string' ? Buffer.from(content, 'latin1') : content)
}
function makeRepo(label: string, files: Record<string, string | Buffer>, config: Record<string, string> = {}): string {
  const repo = fs.mkdtempSync(path.join(os.tmpdir(), `bat-t1219-${label}-`))
  created.push(repo)
  execFileSync('git', ['-c', 'init.defaultBranch=main', 'init', '-q', repo], { timeout: 10_000, windowsHide: true })
  for (const [k, v] of Object.entries({ 'user.name': 't1219', 'user.email': 't1219@localhost', 'commit.gpgsign': 'false', 'core.autocrlf': 'false', ...config })) {
    git(repo, 'config', k, v)
  }
  for (const [name, content] of Object.entries(files)) write(repo, name, content)
  git(repo, 'add', '-A')
  git(repo, 'commit', '-q', '--no-verify', '-m', 'base')
  return repo
}

function makeHandlers() {
  const handlers = new Map<string, SharedHandler>()
  const logs: string[] = []
  registerGitHandlers((channel, handler) => { handlers.set(channel, handler) }, { getGithubCliPath: () => undefined, logGitWrite: l => logs.push(l) })
  const invoke = <T>(channel: string, ctx: HandlerContext, ...args: unknown[]) => Promise.resolve(handlers.get(channel)!(ctx, ...args)) as Promise<T>
  const diff = async (repo: string, file: string, side: 'unstaged' | 'staged') => {
    const r = await invoke<GitFileDiffResult>('git:file-diff', LOCAL, repo, file, side)
    if (!r.ok) throw new Error(`file-diff failed: ${r.code}`)
    return r
  }
  /** Stage / unstage the lines whose `kind + text` is in `pick` (e.g. `-b`, `+X`). */
  const stageText = async (repo: string, file: string, side: 'unstaged' | 'staged', pick: string[]) => {
    const d = await diff(repo, file, side)
    const selection: GitLineSelection[] = []
    d.hunks.forEach((hunk, h) => {
      const lines = hunk.lines.flatMap((l, i) => (l.kind !== 'context' && pick.includes(`${l.kind === 'add' ? '+' : '-'}${l.text}`) ? [i] : []))
      if (lines.length > 0) selection.push({ hunk: h, lines })
    })
    return invoke<GitWriteResult>('git:stage-lines', LOCAL, repo, file, side, d.diffId, selection)
  }
  return { invoke, diff, stageText, logs }
}

const FIVE = 'a\nb\nc\nd\ne\n'

describe('git:stage-lines (T1219)', { timeout: 60_000 }, () => {
  const h = makeHandlers()

  it('channel placement: proxied, path-aware first-string, online on headless, never a helper channel', async () => {
    const c = 'git:stage-lines'
    expect(PROXIED_CHANNELS.has(c)).toBe(true)
    expect(PATH_ARG_SCHEMA[c]).toBe('first-string')
    expect(HEADLESS_UNSUPPORTED[c]).toBeUndefined()
    expect(Object.prototype.hasOwnProperty.call(HELPER_CHANNEL_ROLES, c)).toBe(false)
    const repo = makeRepo('helper', { 'f.txt': FIVE })
    expect(await h.invoke(c, HELPER, repo, 'f.txt', 'unstaged', 'a'.repeat(64), [{ hunk: 0, lines: [1] }])).toEqual({ ok: false, code: 'FORBIDDEN' })
  })

  it('only a removed line, only an added line, mixed (unstaged side)', async () => {
    const repo = makeRepo('kinds', { 'f.txt': FIVE })
    write(repo, 'f.txt', 'a\nB\nX\nc\nd\ne\n')
    expect(await h.stageText(repo, 'f.txt', 'unstaged', ['-b'])).toEqual({ ok: true })
    expect(indexBlob(repo, 'f.txt').toString()).toBe('a\nc\nd\ne\n')
    git(repo, 'reset', '-q')
    expect(await h.stageText(repo, 'f.txt', 'unstaged', ['+X'])).toEqual({ ok: true })
    expect(indexBlob(repo, 'f.txt').toString()).toBe('a\nb\nX\nc\nd\ne\n')
    git(repo, 'reset', '-q')
    expect(await h.stageText(repo, 'f.txt', 'unstaged', ['-b', '+X'])).toEqual({ ok: true })
    expect(indexBlob(repo, 'f.txt').toString()).toBe('a\nX\nc\nd\ne\n')
    // the work tree is never touched
    expect(fs.readFileSync(path.join(repo, 'f.txt'), 'latin1')).toBe('a\nB\nX\nc\nd\ne\n')
    expect(h.logs.some(l => /^\[git-write\] stage-lines files=1 \d+ms ok$/.test(l))).toBe(true)
    expect(h.logs.join('\n')).not.toContain('f.txt')
  })

  it('two separate ranges in one hunk', async () => {
    const repo = makeRepo('ranges', { 'f.txt': FIVE })
    write(repo, 'f.txt', 'a\nB\nc\nD\ne\n')
    const d = await h.diff(repo, 'f.txt', 'unstaged')
    expect(d.hunks).toHaveLength(1)
    expect(await h.stageText(repo, 'f.txt', 'unstaged', ['-b', '+B', '+D'])).toEqual({ ok: true })
    expect(indexBlob(repo, 'f.txt').toString()).toBe('a\nB\nc\nd\nD\ne\n')
  })

  it('last line without newline: only the lines before the marker, then only the line after it', async () => {
    const repo = makeRepo('noeol', { 'f.txt': 'a\nb\nj' })
    write(repo, 'f.txt', 'a\nb\nj\nk')
    expect(await h.stageText(repo, 'f.txt', 'unstaged', ['-j', '+j'])).toEqual({ ok: true })
    expect(indexBlob(repo, 'f.txt').toString()).toBe('a\nb\nj\n')
    git(repo, 'reset', '-q')
    expect(await h.stageText(repo, 'f.txt', 'unstaged', ['+k'])).toEqual({ ok: true })
    expect(indexBlob(repo, 'f.txt').toString()).toBe('a\nb\nj\nk')
  })

  it('CRLF (autocrlf=false): one added line keeps CRLF', async () => {
    const crlf = FIVE.replace(/\n/g, '\r\n')
    const repo = makeRepo('crlf', { 'f.txt': crlf })
    write(repo, 'f.txt', 'a\r\nB\r\nX\r\nc\r\nd\r\ne\r\n')
    expect(await h.stageText(repo, 'f.txt', 'unstaged', ['+X'])).toEqual({ ok: true })
    expect(indexBlob(repo, 'f.txt').toString()).toBe('a\r\nb\r\nX\r\nc\r\nd\r\ne\r\n')
  })

  it('Big5: one line staged byte for byte', async () => {
    const test = Buffer.from([0xb4, 0xfa, 0xb8, 0xd5])
    const repo = makeRepo('big5', { 'f.txt': 'a\nc\n' })
    write(repo, 'f.txt', Buffer.concat([bytes('a\n'), test, bytes('\ny\nc\n')]))
    const d = await h.diff(repo, 'f.txt', 'unstaged')
    const big5Line = d.hunks[0].lines.findIndex(l => l.kind === 'add' && l.text.includes('\ufffd'))
    expect(await h.invoke('git:stage-lines', LOCAL, repo, 'f.txt', 'unstaged', d.diffId, [{ hunk: 0, lines: [big5Line] }])).toEqual({ ok: true })
    expect(indexBlob(repo, 'f.txt').equals(Buffer.concat([bytes('a\n'), test, bytes('\nc\n')]))).toBe(true)
  })

  it('partial unstage (staged side): the lines NOT chosen stay staged', async () => {
    const repo = makeRepo('unstage', { 'f.txt': FIVE })
    write(repo, 'f.txt', 'a\nB\nX\nc\nd\ne\n')
    git(repo, 'add', 'f.txt')
    expect(await h.stageText(repo, 'f.txt', 'staged', ['+X'])).toEqual({ ok: true })
    expect(indexBlob(repo, 'f.txt').toString()).toBe('a\nB\nc\nd\ne\n')
    expect(h.logs.some(l => /^\[git-write\] unstage-lines files=1 \d+ms ok$/.test(l))).toBe(true)
  })

  it('untracked file: hunks instead of whole file only; partial stage with --add (no intent-to-add)', async () => {
    const repo = makeRepo('untracked', { 'f.txt': FIVE })
    write(repo, 'u.txt', 'x\ny\nz\n')
    const d = await h.diff(repo, 'u.txt', 'unstaged')
    expect(d.wholeFileOnly).toBeNull()
    expect(d.hunks).toHaveLength(1)
    expect(d.hunks[0].lines.map(l => `${l.kind}:${l.text}`)).toEqual(['add:x', 'add:y', 'add:z'])
    expect(await h.stageText(repo, 'u.txt', 'unstaged', ['+y'])).toEqual({ ok: true })
    expect(indexBlob(repo, 'u.txt').toString()).toBe('y\n')
    expect(indexMode(repo, 'u.txt')).toBe('100644')
    // a real entry (not `git add -N`): status AM, and the remaining lines show on the unstaged side
    expect(git(repo, 'status', '--porcelain', '--', 'u.txt')).toBe('AM u.txt\n')
    const rest = await h.diff(repo, 'u.txt', 'unstaged')
    expect(rest.wholeFileOnly).toBeNull()
    expect(rest.hunks.flatMap(x => x.lines.filter(l => l.kind === 'add').map(l => l.text))).toEqual(['x', 'z'])
  })

  it('untracked file, every line chosen = the same blob as `git add`', async () => {
    const repo = makeRepo('untracked-all', { 'f.txt': FIVE })
    write(repo, 'u.txt', 'x\ny\nz')
    expect(await h.stageText(repo, 'u.txt', 'unstaged', ['+x', '+y', '+z'])).toEqual({ ok: true })
    expect(git(repo, 'ls-files', '-s', '--', 'u.txt').split(' ')[1]).toBe(git(repo, 'hash-object', '--', 'u.txt').trim())
  })

  it('untracked file, autocrlf=true and CRLF in the work tree: the clean (LF) form is staged', async () => {
    const repo = makeRepo('untracked-crlf', { 'f.txt': FIVE }, { 'core.autocrlf': 'true' })
    write(repo, 'u.txt', 'x\r\ny\r\nz\r\n')
    const d = await h.diff(repo, 'u.txt', 'unstaged')
    expect(d.hunks[0].lines.map(l => l.text)).toEqual(['x', 'y', 'z'])
    expect(await h.stageText(repo, 'u.txt', 'unstaged', ['+x', '+z'])).toEqual({ ok: true })
    expect(indexBlob(repo, 'u.txt').toString()).toBe('x\nz\n')
  })

  it('untracked file mode: executable bit on POSIX with core.filemode, 100644 on Windows or core.filemode=false', async () => {
    const repo = makeRepo('untracked-mode', { 'f.txt': FIVE })
    write(repo, 'run.sh', 'echo 1\necho 2\n')
    fs.chmodSync(path.join(repo, 'run.sh'), 0o755)
    const filemode = git(repo, 'config', '--type=bool', '--get', 'core.filemode').trim()
    const expected = process.platform !== 'win32' && filemode !== 'false' ? '100755' : '100644'
    expect(await h.stageText(repo, 'run.sh', 'unstaged', ['+echo 1'])).toEqual({ ok: true })
    expect(indexMode(repo, 'run.sh')).toBe(expected)
    if (process.platform !== 'win32') {
      git(repo, 'config', 'core.filemode', 'false')
      write(repo, 'run2.sh', 'echo 1\n')
      fs.chmodSync(path.join(repo, 'run2.sh'), 0o755)
      expect(await h.stageText(repo, 'run2.sh', 'unstaged', ['+echo 1'])).toEqual({ ok: true })
      expect(indexMode(repo, 'run2.sh')).toBe('100644')
    }
  })

  it('untracked but still whole file only: ignored, empty, binary', async () => {
    const repo = makeRepo('untracked-whole', { 'f.txt': FIVE, '.gitignore': 'ign.txt\n' })
    write(repo, 'ign.txt', 'i\n')
    expect((await h.diff(repo, 'ign.txt', 'unstaged')).wholeFileOnly).toBe('untracked')
    write(repo, 'empty.txt', '')
    expect((await h.diff(repo, 'empty.txt', 'unstaged')).wholeFileOnly).toBe('untracked')
    write(repo, 'b.bin', Buffer.from([0, 1, 2]))
    const b = await h.diff(repo, 'b.bin', 'unstaged')
    expect(b.wholeFileOnly).toBe('binary')
    expect(await h.invoke('git:stage-lines', LOCAL, repo, 'b.bin', 'unstaged', b.diffId, [{ hunk: 0, lines: [0] }])).toEqual({ ok: false, code: 'WHOLE_FILE_ONLY' })
    expect(git(repo, 'ls-files', '--', 'b.bin', 'ign.txt', 'empty.txt')).toBe('')
  })

  it('rename: the staged side has hunks against HEAD:<old path>; partial unstage keeps the new path and the rename', async () => {
    const TEN = 'a\nb\nc\nd\ne\nf\ng\nh\ni\nj\n'
    const repo = makeRepo('rename', { 'old.txt': TEN })
    git(repo, 'mv', 'old.txt', 'new.txt')
    const changed = 'A\nb\nc\nd\ne\nf\ng\nh\ni\nJ\n'
    write(repo, 'new.txt', changed)
    git(repo, 'add', 'new.txt')
    const d = await h.diff(repo, 'new.txt', 'staged')
    expect(d.wholeFileOnly).toBeNull()
    expect(d.headerLines).toContain('rename from old.txt')
    expect(d.hunks).toHaveLength(2)
    // unstage the second change ('-j' / '+J')
    expect(await h.stageText(repo, 'new.txt', 'staged', ['-j', '+J'])).toEqual({ ok: true })
    expect(indexBlob(repo, 'new.txt').toString()).toBe('A\nb\nc\nd\ne\nf\ng\nh\ni\nj\n')
    expect(git(repo, 'ls-files', '--', 'old.txt')).toBe('')
    expect(git(repo, 'diff', '--cached', '-M', '--name-status')).toMatch(/^R\d+\told\.txt\tnew\.txt\n$/)
    expect(fs.readFileSync(path.join(repo, 'new.txt'), 'latin1')).toBe(changed)
    // unstage the rest → the new path holds HEAD:old.txt, a 100 % rename with nothing left to choose
    expect(await h.stageText(repo, 'new.txt', 'staged', ['-a', '+A'])).toEqual({ ok: true })
    expect(indexBlob(repo, 'new.txt').toString()).toBe(TEN)
    expect(git(repo, 'diff', '--cached', '-M', '--name-status')).toBe('R100\told.txt\tnew.txt\n')
    expect((await h.diff(repo, 'new.txt', 'staged')).wholeFileOnly).toBe('rename')
  })

  it('whole hunks (git:stage-hunks) use the same untracked / rename paths', async () => {
    const repo = makeRepo('hunks-new', { 'old.txt': 'a\nb\nc\nd\ne\nf\ng\nh\ni\nj\n' })
    write(repo, 'u.txt', 'x\n')
    const u = await h.diff(repo, 'u.txt', 'unstaged')
    expect(await h.invoke('git:stage-hunks', LOCAL, repo, 'u.txt', 'unstaged', u.diffId, [0])).toEqual({ ok: true })
    expect(indexBlob(repo, 'u.txt').toString()).toBe('x\n')
  })

  it('STALE / INVALID_ARGS: changed file, index past the end, a context line, bad shapes; the index is untouched', async () => {
    const repo = makeRepo('stale', { 'f.txt': FIVE })
    write(repo, 'f.txt', 'a\nB\nc\nd\ne\n')
    const d = await h.diff(repo, 'f.txt', 'unstaged')
    write(repo, 'f.txt', 'a\nZ\nc\nd\ne\n')
    expect(await h.invoke('git:stage-lines', LOCAL, repo, 'f.txt', 'unstaged', d.diffId, [{ hunk: 0, lines: [1] }])).toEqual({ ok: false, code: 'STALE' })
    const d2 = await h.diff(repo, 'f.txt', 'unstaged')
    expect(await h.invoke('git:stage-lines', LOCAL, repo, 'f.txt', 'unstaged', d2.diffId, [{ hunk: 3, lines: [0] }])).toEqual({ ok: false, code: 'STALE' })
    expect(await h.invoke('git:stage-lines', LOCAL, repo, 'f.txt', 'unstaged', d2.diffId, [{ hunk: 0, lines: [99] }])).toEqual({ ok: false, code: 'STALE' })
    const context = d2.hunks[0].lines.findIndex(l => l.kind === 'context')
    expect(await h.invoke('git:stage-lines', LOCAL, repo, 'f.txt', 'unstaged', d2.diffId, [{ hunk: 0, lines: [context] }])).toEqual({ ok: false, code: 'INVALID_ARGS' })
    for (const bad of [[], [{ hunk: 0, lines: [] }], [{ hunk: -1, lines: [1] }], [{ hunk: 0, lines: [1, 1] }], [{ hunk: 0, lines: [1.5] }], [{ hunk: 0, lines: [1] }, { hunk: 0, lines: [2] }], [0], 'x', null]) {
      expect(await h.invoke('git:stage-lines', LOCAL, repo, 'f.txt', 'unstaged', d2.diffId, bad)).toMatchObject({ ok: false, code: 'INVALID_ARGS' })
    }
    expect(await h.invoke('git:stage-lines', LOCAL, repo, 'f.txt', 'both', d2.diffId, [{ hunk: 0, lines: [1] }])).toMatchObject({ ok: false, code: 'INVALID_ARGS' })
    expect(await h.invoke('git:stage-lines', LOCAL, repo, 'f.txt', 'unstaged', 'nope', [{ hunk: 0, lines: [1] }])).toMatchObject({ ok: false, code: 'INVALID_ARGS' })
    expect(await h.invoke('git:stage-lines', LOCAL, repo, '../x.txt', 'unstaged', d2.diffId, [{ hunk: 0, lines: [1] }])).toMatchObject({ ok: false, code: 'PATH_OUTSIDE_REPO' })
    expect(indexBlob(repo, 'f.txt').toString()).toBe(FIVE)
  })
})

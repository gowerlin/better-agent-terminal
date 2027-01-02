// @vitest-environment node
/**
 * T1213 (PLAN-081 P1): the route C pure functions (electron/git/vscode-git/hunk-stage.ts) — `parseGitDiff`
 * and `rebuildBlob` on hand-written diffs, one test per T1210 §4.3 / §4.4 case that does not need git itself.
 * The same cases against real git (autocrlf, Big5, `git mv`, 100755, STALE …) are in
 * git-hunk-stage-handlers.test.ts.
 */
import { describe, expect, it } from 'vitest'
import { DiffParseError, StaleDiffError, looksBinary, parseGitDiff, rebuildBlob, takeHunks } from '../git/vscode-git/hunk-stage'

/** Lines joined with `\n` (plus a final `\n`), as bytes; `\r` stays in a line. latin1 = one byte per char. */
const bytes = (text: string) => Buffer.from(text, 'latin1')
const diffOf = (...lines: string[]) => bytes(`${lines.join('\n')}\n`)
const HEADER = ['diff --git a/f.txt b/f.txt', 'index 1111111..2222222 100644', '--- a/f.txt', '+++ b/f.txt']
const all = () => true
const none = () => false

describe('parseGitDiff (T1213)', () => {
  it('empty diff → no hunks, no flags', () => {
    const p = parseGitDiff(Buffer.alloc(0))
    expect(p.hunks).toEqual([])
    expect(p.binary || p.newFile || p.deletedFile || p.modeChange || p.rename || p.submodule).toBe(false)
  })

  it('two hunks with their numbers and line kinds; CR kept in the content', () => {
    const p = parseGitDiff(diffOf(...HEADER, '@@ -1,2 +1,2 @@', '-a\r', '+A\r', ' b\r', '@@ -9 +9,0 @@', '-z\r'))
    expect(p.headerLines.map(b => b.toString())).toEqual(HEADER)
    expect(p.hunks.map(h => [h.oldStart, h.oldCount, h.newStart, h.newCount])).toEqual([[1, 2, 1, 2], [9, 1, 9, 0]])
    expect(p.hunks[0].lines.map(l => `${l.kind}${l.content.toString('latin1')}`)).toEqual(['-a\r', '+A\r', ' b\r'])
  })

  it('"\\ No newline at end of file" marks the line before it (inside and after the hunk)', () => {
    const p = parseGitDiff(diffOf(...HEADER, '@@ -2,2 +2,3 @@', ' b', '-j', '\\ No newline at end of file', '+j', '+k', '\\ No newline at end of file'))
    expect(p.hunks[0].lines.map(l => l.noEol)).toEqual([false, true, false, true])
  })

  it('diff.suppressBlankEmpty: an empty line inside a hunk is empty context', () => {
    const p = parseGitDiff(diffOf(...HEADER, '@@ -1,3 +1,3 @@', '', '-x', '+y', ''))
    expect(p.hunks[0].lines.map(l => `${l.kind}|${l.content.length}`)).toEqual([' |0', '-|1', '+|1', ' |0'])
  })

  it('flags: binary, new / deleted file, mode change, rename, submodule', () => {
    expect(parseGitDiff(diffOf('diff --git a/b.bin b/b.bin', 'index 1..2 100644', 'Binary files a/b.bin and b/b.bin differ')).binary).toBe(true)
    expect(parseGitDiff(diffOf('diff --git a/n b/n', 'new file mode 100644', 'index 0..1', '--- /dev/null', '+++ b/n', '@@ -0,0 +1 @@', '+n')).newFile).toBe(true)
    expect(parseGitDiff(diffOf('diff --git a/n b/n', 'deleted file mode 100644', 'index 1..0', '--- a/n', '+++ /dev/null', '@@ -1 +0,0 @@', '-n')).deletedFile).toBe(true)
    const mode = parseGitDiff(diffOf('diff --git a/x b/x', 'old mode 100644', 'new mode 100755'))
    expect([mode.modeChange, mode.hunks.length]).toEqual([true, 0])
    expect(parseGitDiff(diffOf('diff --git a/o b/n', 'similarity index 90%', 'rename from o', 'rename to n')).rename).toBe(true)
    expect(parseGitDiff(diffOf('diff --git a/s b/s', 'index 1..2 160000', '--- a/s', '+++ b/s', '@@ -1 +1 @@', '-Subproject commit 1', '+Subproject commit 2')).submodule).toBe(true)
  })

  it('refuses what it cannot trust: two files, wrong counts, a hunk without a file header', () => {
    expect(() => parseGitDiff(diffOf(...HEADER, '@@ -1 +1 @@', '-a', '+b', 'diff --git a/g b/g'))).toThrow(DiffParseError)
    expect(() => parseGitDiff(diffOf(...HEADER, '@@ -1,2 +1,2 @@', '-a', '+b'))).toThrow(DiffParseError)
    expect(() => parseGitDiff(diffOf(...HEADER, '@@ -1 +1 @@', '-a', '+b', '+c'))).toThrow(DiffParseError)
    expect(() => parseGitDiff(diffOf('@@ -1 +1 @@', '-a', '+b'))).toThrow(DiffParseError)
  })
})

describe('rebuildBlob — route C (T1213, T1210 §4.3)', () => {
  const twoHunks = diffOf(...HEADER, '@@ -1,3 +1,3 @@', '-a', '+A', ' b', ' c', '@@ -7,3 +7,3 @@', ' g', ' h', '-i', '+I')
  const base = bytes('a\nb\nc\nd\ne\nf\ng\nh\ni\n')

  it('LF, two hunks, stage only the first', () => {
    const { hunks } = parseGitDiff(twoHunks)
    expect(rebuildBlob(base, hunks, takeHunks(new Set([0]), false)).toString('latin1')).toBe('A\nb\nc\nd\ne\nf\ng\nh\ni\n')
    expect(rebuildBlob(base, hunks, takeHunks(new Set([1]), false)).toString('latin1')).toBe('a\nb\nc\nd\ne\nf\ng\nh\nI\n')
    expect(rebuildBlob(base, hunks, all).toString('latin1')).toBe('A\nb\nc\nd\ne\nf\ng\nh\nI\n')
    expect(rebuildBlob(base, hunks, none).equals(base)).toBe(true)
  })

  it('one hunk adding two lines, take only the first added line (line level, for P2)', () => {
    const { hunks } = parseGitDiff(diffOf(...HEADER, '@@ -1,2 +1,4 @@', ' a', '+x', '+y', ' b'))
    expect(rebuildBlob(bytes('a\nb\n'), hunks, (_h, l) => l === 1).toString('latin1')).toBe('a\nx\nb\n')
  })

  it('CRLF index blob: lines keep CRLF, added lines keep their own CR', () => {
    const { hunks } = parseGitDiff(diffOf(...HEADER, '@@ -1,2 +1,2 @@', '-a\r', '+A\r', ' b\r'))
    expect(rebuildBlob(bytes('a\r\nb\r\n'), hunks, all).toString('latin1')).toBe('A\r\nb\r\n')
  })

  it('last line without newline, changed and still without newline', () => {
    const { hunks } = parseGitDiff(diffOf(...HEADER, '@@ -1,2 +1,2 @@', ' a', '-b', '\\ No newline at end of file', '+B', '\\ No newline at end of file'))
    expect(rebuildBlob(bytes('a\nb'), hunks, all).toString('latin1')).toBe('a\nB')
  })

  const noEolGrow = diffOf(...HEADER, '@@ -2,2 +2,3 @@', ' b', '-j', '\\ No newline at end of file', '+j', '+k')
  it('last line without newline: newline added and a line added, all taken', () => {
    expect(rebuildBlob(bytes('a\nb\nj'), parseGitDiff(noEolGrow).hunks, all).toString('latin1')).toBe('a\nb\nj\nk\n')
  })

  it('same diff, only the line after the marker ("+k") — the case where a patch (route B) gave "jk"', () => {
    // lines: 0 ' b', 1 '-j'(no eol), 2 '+j', 3 '+k'
    expect(rebuildBlob(bytes('a\nb\nj'), parseGitDiff(noEolGrow).hunks, (_h, l) => l === 3).toString('latin1')).toBe('a\nb\nj\nk\n')
  })

  it('same diff, only the lines before / at the marker ("-j" and "+j")', () => {
    expect(rebuildBlob(bytes('a\nb\nj'), parseGitDiff(noEolGrow).hunks, (_h, l) => l === 1 || l === 2).toString('latin1')).toBe('a\nb\nj\n')
  })

  it('the line break added after a line without one follows the base (CRLF)', () => {
    const { hunks } = parseGitDiff(diffOf(...HEADER, '@@ -2 +2,2 @@', '-j', '\\ No newline at end of file', '+j\r', '+k\r'))
    expect(rebuildBlob(bytes('a\r\nj'), hunks, (_h, l) => l === 2).toString('latin1')).toBe('a\r\nj\r\nk\r\n')
  })

  it('non-UTF-8 (Big5) bytes are copied as they are', () => {
    const big5A = Buffer.from([0xa4, 0xa4, 0xa4, 0xe5]) // 中文
    const big5B = Buffer.from([0xb4, 0xfa, 0xb8, 0xd5]) // 測試
    const diff = Buffer.concat([bytes(`${HEADER.join('\n')}\n@@ -1,2 +1,2 @@\n-`), big5A, bytes('\n+'), big5B, bytes('\n x\n')])
    const out = rebuildBlob(Buffer.concat([big5A, bytes('\nx\n')]), parseGitDiff(diff).hunks, all)
    expect(out.equals(Buffer.concat([big5B, bytes('\nx\n')]))).toBe(true)
  })

  it('unstage = HEAD blob + the hunks NOT chosen of the cached diff', () => {
    const { hunks } = parseGitDiff(twoHunks) // HEAD → index changed a and i
    // unstage hunk 0: the index keeps only the i → I change
    expect(rebuildBlob(base, hunks, takeHunks(new Set([0]), true)).toString('latin1')).toBe('a\nb\nc\nd\ne\nf\ng\nh\nI\n')
  })

  it('stale: a context / removed line differs, or a line break differs → StaleDiffError', () => {
    const { hunks } = parseGitDiff(twoHunks)
    expect(() => rebuildBlob(bytes('a\nB\nc\nd\ne\nf\ng\nh\ni\n'), hunks, all)).toThrow(StaleDiffError)
    expect(() => rebuildBlob(bytes('a\nb\nc\n'), hunks, all)).toThrow(StaleDiffError)
    expect(() => rebuildBlob(bytes('a\r\nb\r\nc\r\nd\r\ne\r\nf\r\ng\r\nh\r\ni\r\n'), hunks, all)).toThrow(StaleDiffError)
    expect(() => rebuildBlob(bytes('a\nb\nj\n'), parseGitDiff(noEolGrow).hunks, all)).toThrow(StaleDiffError)
  })

  it('insertion hunk "-k,0" goes after line k; deletion at the start', () => {
    const { hunks } = parseGitDiff(diffOf(...HEADER, '@@ -0,0 +1 @@', '+top', '@@ -2,0 +4 @@', '+mid'))
    expect(rebuildBlob(bytes('a\nb\nc\n'), hunks, all).toString('latin1')).toBe('top\na\nb\nmid\nc\n')
    expect(rebuildBlob(bytes('a\nb\nc\n'), hunks, takeHunks(new Set([1]), false)).toString('latin1')).toBe('a\nb\nmid\nc\n')
  })
})

describe('looksBinary (T1213)', () => {
  it('NUL in the first 8,000 bytes (UTF-16 text too)', () => {
    expect(looksBinary(Buffer.from('abc'))).toBe(false)
    expect(looksBinary(Buffer.from('a\0b'))).toBe(true)
    expect(looksBinary(Buffer.from('\ufeffhi', 'utf16le'))).toBe(true)
  })
})

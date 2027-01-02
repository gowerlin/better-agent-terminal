/**
 * T1213 (PLAN-081 P1): stage / unstage one hunk at a time — T1210 §4.2 route C. BAT code (not ported).
 * docs/agent-guide/git-write-operations.md「逐段 stage / unstage」
 *
 * Pure functions, no `electron`, no git, no I/O. The host (bat-git-service.ts `fileDiff` / `stageHunks`)
 * runs git and hands the raw bytes here:
 *   - `parseGitDiff(diff)`: `git diff` output (one path, raw bytes) → file header flags + hunks whose
 *     lines keep their original bytes (a CRLF file's lines keep the `\r`).
 *   - `rebuildBlob(base, hunks, take)`: route C. Walks the base blob line by line and, per hunk line:
 *     context → copied from the base; `-` taken → dropped; `-` not taken → copied; `+` taken → written;
 *     `+` not taken → not written. A line written after a line without a newline first gets a line break.
 *     🔴 Every context / `-` line must equal the base line (bytes and "no newline" flag), otherwise
 *     `StaleDiffError` — a refusal, never a wrong index.
 *   Stage: base = the index blob, diff = `git diff` (index vs work tree), take = the chosen hunks.
 *   Unstage: base = the HEAD blob, diff = `git diff --cached`, take = the hunks NOT chosen.
 * Both diff sides and the index blob are git's "clean" form, so the result is clean too: the host hashes it
 * with `hash-object -w --stdin` 🔴 without `--path` (no second filter / eol conversion, T1210 §4.3).
 */

export type RawLineKind = ' ' | '-' | '+'

export interface RawDiffLine {
  kind: RawLineKind
  /** The line's bytes after the prefix character, without the `\n` (a CRLF line keeps its `\r`). */
  content: Buffer
  /** Followed by `\ No newline at end of file`. */
  noEol: boolean
}

export interface RawHunk {
  oldStart: number
  oldCount: number
  newStart: number
  newCount: number
  /** The `@@ … @@` line (bytes, without the `\n`). */
  header: Buffer
  lines: RawDiffLine[]
}

export interface ParsedGitDiff {
  /** Lines before the first hunk (`diff --git`, `index`, `---`, `+++`, mode lines …), without `\n`. */
  headerLines: Buffer[]
  hunks: RawHunk[]
  binary: boolean
  newFile: boolean
  deletedFile: boolean
  modeChange: boolean
  rename: boolean
  submodule: boolean
}

const HUNK_RE = /^@@ -(\d+)(?:,(\d+))? \+(\d+)(?:,(\d+))? @@/

/** Thrown by `parseGitDiff` when the text is not a diff this module can trust. */
export class DiffParseError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'DiffParseError'
  }
}

/** Thrown by `rebuildBlob` when the diff does not match the base (someone changed the index / file). */
export class StaleDiffError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'StaleDiffError'
  }
}

/** Splits on `\n`; each element excludes the `\n`. A trailing `\n` gives no empty last element. */
function splitLines(buf: Buffer): Buffer[] {
  const out: Buffer[] = []
  let start = 0
  for (let i = 0; i < buf.length; i++) {
    if (buf[i] === 0x0a) {
      out.push(buf.subarray(start, i))
      start = i + 1
    }
  }
  if (start < buf.length) out.push(buf.subarray(start))
  return out
}

function startsWithAscii(line: Buffer, prefix: string): boolean {
  if (line.length < prefix.length) return false
  for (let i = 0; i < prefix.length; i++) if (line[i] !== prefix.charCodeAt(i)) return false
  return true
}

/**
 * `git diff` of ONE path (raw bytes, `--no-color --no-ext-diff --no-textconv --src-prefix=a/ --dst-prefix=b/`)
 * → header flags and hunks. An empty buffer → no hunks. More than one `diff --git` → `DiffParseError`.
 * A hunk whose line counts do not add up → `DiffParseError` (the host reports it as whole-file only).
 * `diff.suppressBlankEmpty`: an empty line inside a hunk is a context line with no content.
 */
export function parseGitDiff(diff: Buffer): ParsedGitDiff {
  const result: ParsedGitDiff = {
    headerLines: [], hunks: [], binary: false, newFile: false, deletedFile: false, modeChange: false, rename: false, submodule: false,
  }
  const lines = splitLines(diff)
  let fileHeaders = 0
  let hunk: RawHunk | null = null
  let oldLeft = 0
  let newLeft = 0
  const closeHunk = () => {
    if (hunk && (oldLeft !== 0 || newLeft !== 0)) throw new DiffParseError('hunk line counts do not match its header')
    hunk = null
  }
  for (const line of lines) {
    if (hunk && (oldLeft > 0 || newLeft > 0)) {
      const c = line.length === 0 ? 0x20 : line[0]
      if (c === 0x5c /* \ */) {
        const last = hunk.lines[hunk.lines.length - 1]
        if (!last) throw new DiffParseError('"No newline" marker before any line')
        last.noEol = true
        continue
      }
      const kind: RawLineKind | null = c === 0x20 ? ' ' : c === 0x2d ? '-' : c === 0x2b ? '+' : null
      if (!kind) throw new DiffParseError('unexpected line inside a hunk')
      if (kind !== '+') oldLeft--
      if (kind !== '-') newLeft--
      if (oldLeft < 0 || newLeft < 0) throw new DiffParseError('hunk has more lines than its header')
      hunk.lines.push({ kind, content: line.length === 0 ? Buffer.alloc(0) : line.subarray(1), noEol: false })
      continue
    }
    if (hunk && line.length > 0 && line[0] === 0x5c) {
      // the marker after the hunk's last line
      const last = hunk.lines[hunk.lines.length - 1]
      if (!last) throw new DiffParseError('"No newline" marker before any line')
      last.noEol = true
      continue
    }
    const text = line.toString('latin1')
    const m = HUNK_RE.exec(text)
    if (m) {
      closeHunk()
      if (fileHeaders !== 1) throw new DiffParseError('hunk without a file header')
      const h: RawHunk = {
        oldStart: Number(m[1]), oldCount: m[2] === undefined ? 1 : Number(m[2]),
        newStart: Number(m[3]), newCount: m[4] === undefined ? 1 : Number(m[4]),
        header: line, lines: [],
      }
      hunk = h
      oldLeft = h.oldCount
      newLeft = h.newCount
      result.hunks.push(h)
      continue
    }
    if (hunk) closeHunk()
    if (result.hunks.length > 0) throw new DiffParseError('header line after a hunk')
    if (startsWithAscii(line, 'diff --git ')) {
      fileHeaders++
      if (fileHeaders > 1) throw new DiffParseError('more than one file in the diff')
    } else if (startsWithAscii(line, 'Binary files ') || startsWithAscii(line, 'GIT binary patch')) {
      result.binary = true
    } else if (startsWithAscii(line, 'new file mode ')) {
      result.newFile = true
    } else if (startsWithAscii(line, 'deleted file mode ')) {
      result.deletedFile = true
    } else if (startsWithAscii(line, 'old mode ') || startsWithAscii(line, 'new mode ')) {
      result.modeChange = true
    } else if (startsWithAscii(line, 'rename from ') || startsWithAscii(line, 'rename to ') || startsWithAscii(line, 'copy from ')) {
      result.rename = true
    } else if (startsWithAscii(line, 'index ') && / 160000$/.test(text)) {
      result.submodule = true
    }
    result.headerLines.push(line)
  }
  closeHunk()
  for (const h of result.hunks) {
    for (const l of h.lines) if (startsWithAscii(l.content, 'Subproject commit ') && h.lines.length <= 2) result.submodule = true
  }
  return result
}

interface BaseLine {
  /** Without the `\n` (keeps `\r`). */
  content: Buffer
  /** false only for a last line without `\n`. */
  eol: boolean
}

function baseLinesOf(base: Buffer): BaseLine[] {
  const out: BaseLine[] = []
  let start = 0
  for (let i = 0; i < base.length; i++) {
    if (base[i] === 0x0a) {
      out.push({ content: base.subarray(start, i), eol: true })
      start = i + 1
    }
  }
  if (start < base.length) out.push({ content: base.subarray(start), eol: false })
  return out
}

/** The line break added after a line that had none: CRLF when the base's last line break is CRLF. */
function lineBreakOf(lines: readonly BaseLine[]): Buffer {
  for (let i = lines.length - 1; i >= 0; i--) {
    if (lines[i].eol) {
      const c = lines[i].content
      return c.length > 0 && c[c.length - 1] === 0x0d ? Buffer.from('\r\n') : Buffer.from('\n')
    }
  }
  return Buffer.from('\n')
}

/**
 * Route C. `take(hunkIndex, lineIndex)` — whether a `-` / `+` line of the diff is applied (context lines
 * are always kept). Returns the new blob bytes, or throws `StaleDiffError`.
 */
export function rebuildBlob(base: Buffer, hunks: readonly RawHunk[], take: (hunk: number, line: number) => boolean): Buffer {
  const lines = baseLinesOf(base)
  const lineBreak = lineBreakOf(lines)
  const parts: Buffer[] = []
  /** The last thing written had no line break (a base line without `\n`, or a `+` line marked "no newline"). */
  let openLine = false
  const write = (content: Buffer, eol: boolean) => {
    if (openLine) parts.push(lineBreak)
    parts.push(content)
    if (eol) parts.push(Buffer.from('\n'))
    openLine = !eol
  }
  const writeBase = (line: BaseLine) => write(line.content, line.eol)
  let next = 0 // index of the next base line not yet handled
  hunks.forEach((hunk, h) => {
    // `@@ -k,0 …` inserts after line k; otherwise the hunk starts at line k.
    const startIndex = hunk.oldCount === 0 ? hunk.oldStart : hunk.oldStart - 1
    if (startIndex < next || startIndex > lines.length) throw new StaleDiffError('hunk position does not fit the base')
    while (next < startIndex) writeBase(lines[next++])
    hunk.lines.forEach((line, l) => {
      if (line.kind === '+') {
        if (take(h, l)) write(line.content, !line.noEol)
        return
      }
      const baseLine = lines[next]
      if (!baseLine || !baseLine.content.equals(line.content) || baseLine.eol === line.noEol) {
        throw new StaleDiffError('a context / removed line does not match the base')
      }
      next++
      if (line.kind === ' ' || !take(h, l)) writeBase(baseLine)
    })
  })
  while (next < lines.length) writeBase(lines[next++])
  return Buffer.concat(parts)
}

/** Whole hunks: `take` for `rebuildBlob` from a set of hunk indexes. `invert` for unstage. */
export function takeHunks(chosen: ReadonlySet<number>, invert: boolean): (hunk: number) => boolean {
  return (hunk: number) => chosen.has(hunk) !== invert
}

/** A NUL byte in the first 8,000 bytes (git's own binary heuristic) — UTF-16 and other non-ASCII-safe encodings. */
export function looksBinary(buf: Buffer): boolean {
  const end = Math.min(buf.length, 8000)
  for (let i = 0; i < end; i++) if (buf[i] === 0) return true
  return false
}

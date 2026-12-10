/**
 * PLAN-068 W2 / T0904 (T0902 S1): the conservative guess of "the Tower's input box holds the user's
 * unsent text" from the bytes the user sends (src/lib/tower-input-draft.ts).
 */
import { describe, expect, test } from 'vitest'
import { NO_DRAFT, draftKeyDiagnostics, formatDraftKeyCounts, trackDraft, trackDraftDuringPrompt, type DraftState } from '../tower-input-draft'

const ESC = '\x1b'

/** Feeds chunks one after another. */
function feed(...chunks: string[]): DraftState {
  return chunks.reduce((state, chunk) => trackDraft(state, chunk), NO_DRAFT)
}

describe('what makes a draft', () => {
  test.each([
    ['a letter', 'a'],
    ['CJK text (IME commit)', '你好'],
    ['Tab', '\t'],
    ['Ctrl+J / \\n (a new line in the input)', '\n'],
    ['Alt+Enter (a new line in claude)', `${ESC}\r`],
    ['Alt+key', `${ESC}b`],
    ['↑ (history)', `${ESC}[A`],
    ['↓ (history)', `${ESC}[B`],
    ['↑ in application mode', `${ESC}OA`],
    ['Shift+Enter as CSI u', `${ESC}[13;2u`],
    ['F5 (unknown key)', `${ESC}[15~`],
  ])('%s', (_name, data) => {
    expect(feed(data).draft).toBe(true)
  })

  test('a bracketed paste is a draft — its `\\r` does not send it', () => {
    expect(feed(`${ESC}[200~line 1\rline 2${ESC}[201~`)).toEqual({ draft: true, inPaste: false })
  })

  test('a paste split over two writes stays a paste', () => {
    const state = feed(`${ESC}[200~part 1\r`, `part 2${ESC}[201~`)
    expect(state).toEqual({ draft: true, inPaste: false })
  })
})

describe('what clears it', () => {
  test('Enter', () => {
    expect(feed('abc', '\r').draft).toBe(false)
    expect(feed('abc\r').draft).toBe(false)
  })

  test('Ctrl+C', () => {
    expect(feed('abc', '\x03').draft).toBe(false)
  })

  test('text after Enter in the same write is a new draft', () => {
    expect(feed('abc\rde').draft).toBe(true)
  })

  test('Enter after a paste sends it', () => {
    expect(feed(`${ESC}[200~text${ESC}[201~`, '\r').draft).toBe(false)
  })
})

describe('what leaves it as it was', () => {
  test.each([
    ['a lone Esc (interrupts the agent)', ESC],
    ['← / →', `${ESC}[D${ESC}[C`],
    ['Home / End', `${ESC}[H${ESC}[F`],
    ['PageUp / PageDown / Delete', `${ESC}[5~${ESC}[6~${ESC}[3~`],
    ['focus in / out reports', `${ESC}[I${ESC}[O`],
    ['an SGR mouse report', `${ESC}[<64;10;5M`],
    ['an X10 mouse report', `${ESC}[M\x60!!`],
    ['a cursor position report', `${ESC}[12;5R`],
    ['Backspace (0x7f)', '\x7f'],
    ['Ctrl+L', '\x0c'],
  ])('%s', (_name, data) => {
    expect(feed(data).draft).toBe(false)
    expect(feed('abc', data).draft).toBe(true)
  })
})

test('pure: the previous state is not changed', () => {
  const prev: DraftState = { draft: false, inPaste: false }
  trackDraft(prev, 'abc')
  expect(prev).toEqual({ draft: false, inPaste: false })
})

// ── T1088 / BUG-270: browsing claude's prompt history from an empty input box ──
// Measured on claude 2.1.331 (classic and fullscreen): empty box → ↑ recalls history → ↓ back to the bottom
// shows the empty box again; ↑ past the oldest entry and ↓ at the bottom change nothing.

describe('T1088: ↑ / ↓ back to where the browsing began → no draft again', () => {
  const UP = `${ESC}[A`
  const DOWN = `${ESC}[B`

  test.each([
    ['↑ ↓', [UP, DOWN]],
    ['↑ ↑ ↓ ↓', [UP, UP, DOWN, DOWN]],
    ['↑↓ in one write', [`${UP}${DOWN}`]],
    ['application mode ↑ ↓ (SS3)', [`${ESC}OA`, `${ESC}OB`]],
    ['↑ ← → Home End ↓ (cursor keys are neutral)', [UP, `${ESC}[D`, `${ESC}[C`, `${ESC}[H`, `${ESC}[F`, DOWN]],
    ['↑, focus / mouse reports, ↓', [UP, `${ESC}[O`, `${ESC}[I`, `${ESC}[<0;10;5M`, `${ESC}[<0;10;5m`, DOWN]],
    ['↑ PageUp PageDown ↓', [UP, `${ESC}[5~`, `${ESC}[6~`, DOWN]],
    ['↑ ↓ ↓ (one ↓ too many: still the empty box)', [UP, DOWN, DOWN]],
    ['↑ ↓ ↓ ↑ ↓', [UP, DOWN, DOWN, UP, DOWN]],
  ])('%s → no draft', (_name, chunks) => {
    expect(feed(...chunks).draft).toBe(false)
  })

  test.each([
    ['↑ only', [UP]],
    ['↑ ↑ ↓ (not back yet)', [UP, UP, DOWN]],
    ['↑, typed, ↓ ↓', [UP, 'x', DOWN, DOWN]],
    ['↑, Backspace, ↓', [UP, '\x7f', DOWN]],
    ['↑, Delete, ↓', [UP, `${ESC}[3~`, DOWN]],
    ['↑, lone Esc, ↓', [UP, ESC, DOWN]],
    ['↑, Ctrl+U, ↓', [UP, '\x15', DOWN]],
    ['↑, Alt+key, ↓', [UP, `${ESC}b`, DOWN]],
    ['↑, Shift+↑ (modified arrow), ↓', [UP, `${ESC}[1;2A`, DOWN]],
    ['↑, a paste, ↓', [UP, `${ESC}[200~text${ESC}[201~`, DOWN]],
    ['↓ alone (no browsing first): as before', [DOWN]],
  ])('%s → still a draft', (_name, chunks) => {
    expect(feed(...chunks).draft).toBe(true)
  })

  test('a draft already there: ↑ ↓ keep it', () => {
    expect(feed('abc', UP, DOWN).draft).toBe(true)
    expect(feed('abc', UP, UP, DOWN, DOWN, DOWN).draft).toBe(true)
  })

  test('↑ inside a paste is pasted text: still a draft', () => {
    expect(feed(`${ESC}[200~${UP}`, `${DOWN}${ESC}[201~`).draft).toBe(true)
    expect(feed(`${ESC}[200~a${UP}${ESC}[201~`, DOWN).draft).toBe(true)
  })

  test('Enter / Ctrl+C while browsing: no draft, the browsing ends (a later ↓ is a draft, as before)', () => {
    expect(feed(UP, '\r').draft).toBe(false)
    expect(feed(UP, '\r', DOWN).draft).toBe(true)
    expect(feed(UP, '\x03', DOWN).draft).toBe(true)
  })

  test('the state carries the depth only while browsing', () => {
    expect(feed(UP)).toEqual({ draft: true, inPaste: false, history: 1 })
    expect(feed(UP, DOWN)).toEqual({ draft: false, inPaste: false, history: 0 })
    expect(feed(UP, 'x')).toEqual({ draft: true, inPaste: false })
    expect(feed('abc', UP)).toEqual({ draft: true, inPaste: false })
  })

  test('during a prompt one key leaves the browsing state as it was', () => {
    const browsing = feed(UP)
    expect(trackDraftDuringPrompt(browsing, DOWN)).toEqual(browsing)
  })
})

describe('T1088 diagnostics: key kinds and what cleared the draft (categories, never the text)', () => {
  test('kinds: one per key, a paste counted once', () => {
    expect(draftKeyDiagnostics(NO_DRAFT, `ab${ESC}[B${ESC}\x7f\x08\x15\t\n${ESC}[3~${ESC}OA${ESC}x`).kinds).toEqual([
      'printable', 'printable', 'csi:B', 'alt-key', 'bs', 'c0', 'tab', 'newline', 'csi~:3', 'ss3:A', 'alt-key',
    ])
    expect(draftKeyDiagnostics(NO_DRAFT, `${ESC}[200~secret\r${ESC}[201~`).kinds).toEqual(['paste'])
    expect(draftKeyDiagnostics(NO_DRAFT, ESC).kinds).toEqual(['esc'])
    expect(draftKeyDiagnostics(NO_DRAFT, `${ESC}[<0;1;1M${ESC}[M !!`).kinds).toEqual(['mouse', 'mouse'])
  })

  test('clearedBy: enter / ctrl-c / history, only when a draft turned into none', () => {
    const draft: DraftState = { draft: true, inPaste: false }
    expect(draftKeyDiagnostics(draft, '\r').clearedBy).toBe('enter')
    expect(draftKeyDiagnostics(draft, '\x03').clearedBy).toBe('ctrl-c')
    expect(draftKeyDiagnostics(feed(`${ESC}[A`), `${ESC}[B`).clearedBy).toBe('history')
    expect(draftKeyDiagnostics(NO_DRAFT, '\r').clearedBy).toBeNull()
    expect(draftKeyDiagnostics(draft, '\rx').clearedBy).toBeNull() // a new draft in the same write
    expect(draftKeyDiagnostics(draft, 'x').clearedBy).toBeNull()
  })

  test('formatDraftKeyCounts: kind×count in first-seen order, capped', () => {
    expect(formatDraftKeyCounts(new Map())).toBe('-')
    expect(formatDraftKeyCounts(new Map([['csi:B', 1], ['esc', 2], ['bs', 5]]))).toBe('csi:B×1 esc×2 bs×5')
    expect(formatDraftKeyCounts(new Map([['a', 1], ['b', 1], ['c', 1]]), 2)).toBe('a×1 b×1 +1 kinds')
  })
})

test('T1088: `history: false` (a running turn) = the rules before T1088', () => {
  const steps = [`${ESC}[A`, `${ESC}[B`]
  const state = steps.reduce((s, chunk) => trackDraft(s, chunk, { history: false }), NO_DRAFT)
  expect(state).toEqual({ draft: true, inPaste: false })
  // a browsing state from before the turn began is not continued
  expect(trackDraft(feed(`${ESC}[A`), `${ESC}[B`, { history: false })).toEqual({ draft: true, inPaste: false })
})

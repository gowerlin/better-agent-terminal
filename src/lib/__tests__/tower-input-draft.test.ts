/**
 * PLAN-068 W2 / T0904 (T0902 S1): the conservative guess of "the Tower's input box holds the user's
 * unsent text" from the bytes the user sends (src/lib/tower-input-draft.ts).
 */
import { describe, expect, test } from 'vitest'
import {
  KILL_LINE_MAX_CHARS,
  NO_DRAFT,
  SINGLE_KEY_PROMPT_MAX_AGE_MS,
  SINGLE_KEY_PROMPT_SETTLE_MS,
  answersSingleKeyPrompt,
  draftKeyDiagnostics,
  formatDraftKeyCounts,
  singleKeyAnswerVerdict,
  surveyKeyOf,
  terminalReplyKinds,
  trackDraft,
  trackDraftDuringPrompt,
  type DraftState,
} from '../tower-input-draft'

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

// ── T1125 / BUG-278 ──

describe('T1125 (D899): the terminal\'s own writes are neutral, also inside a write with keys', () => {
  const REPLIES: Array<[string, string, string]> = [
    ['focus in', `${ESC}[I`, 'focus'],
    ['focus out', `${ESC}[O`, 'focus'],
    ['an SGR mouse press', `${ESC}[<0;10;5M`, 'mouse'],
    ['an X10 mouse report', `${ESC}[M !!`, 'mouse'],
    ['a cursor position report', `${ESC}[12;40R`, 'report'],
    ['a device status report', `${ESC}[0n`, 'report'],
    ['a device attributes reply', `${ESC}[?1;2c`, 'report'],
    ['a window report', `${ESC}[8;30;120t`, 'report'],
    ['a mode report', `${ESC}[?2004;1$y`, 'report'],
    ['a kitty keyboard flags reply', `${ESC}[?0u`, 'report'],
    ['an OSC colour reply (BEL)', `${ESC}]11;rgb:0000/0000/0000\x07`, 'report'],
    ['an OSC colour reply (ST)', `${ESC}]10;rgb:ffff/ffff/ffff${ESC}\\`, 'report'],
    ['a DCS reply', `${ESC}P1$r0m${ESC}\\`, 'report'],
  ]

  test.each(REPLIES)('%s: no draft from an empty box, kind `%s`', (_name, data, kind) => {
    expect(trackDraft(NO_DRAFT, data)).toEqual(NO_DRAFT)
    expect(draftKeyDiagnostics(NO_DRAFT, data).kinds).toEqual([kind])
    expect(terminalReplyKinds(data)).toEqual([kind])
  })

  test.each(REPLIES)('%s: a draft stays a draft (no clear)', (_name, data) => {
    expect(trackDraft({ draft: true, inPaste: false }, data)).toEqual({ draft: true, inPaste: false })
  })

  test.each(REPLIES)('%s: the ↑ / ↓ browsing goes on (T1088)', (_name, data) => {
    expect(feed(`${ESC}[A`, data, `${ESC}[B`).draft).toBe(false)
  })

  test.each(REPLIES)('%s: the line BAT follows stays followed', (_name, data) => {
    const steps = ['ab', data, '\x7f', '\x7f']
    expect(steps.reduce((s, c) => trackDraft(s, c, { edit: true }), NO_DRAFT)).toEqual(NO_DRAFT)
  })

  test('a reply glued to a key: only the key counts', () => {
    expect(trackDraft(NO_DRAFT, `${ESC}[Ia`)).toEqual({ draft: true, inPaste: false })
    expect(draftKeyDiagnostics(NO_DRAFT, `${ESC}[I${ESC}[O1`).kinds).toEqual(['focus', 'focus', 'printable'])
  })

  test('keys that look alike stay keys: a kitty key, Alt+] / Alt+P without a terminator', () => {
    expect(trackDraft(NO_DRAFT, `${ESC}[13;2u`).draft).toBe(true)
    expect(trackDraft(NO_DRAFT, `${ESC}]`).draft).toBe(true)
    expect(trackDraft(NO_DRAFT, `${ESC}P`).draft).toBe(true)
  })
})

describe('T1125 (D900): the input box emptied again (`edit: true`)', () => {
  const run = (...chunks: string[]): DraftState => chunks.reduce((s, c) => trackDraft(s, c, { edit: true }), NO_DRAFT)
  const cleared = (prev: DraftState, data: string) => draftKeyDiagnostics(prev, data, { edit: true }).clearedBy

  test.each([
    ['Backspace one by one', ['z', 'q', '\x7f', '\x7f']],
    ['Ctrl+H one by one', ['abc', '\x08', '\x08', '\x08']],
    ['an IME commit, then Backspace per character', ['你好', '\x7f', '\x7f']],
    ['Ctrl+U at the end of a short line', ['abc', '\x15']],
    ['← to the start, then Delete', ['abc', `${ESC}[D`, `${ESC}[D`, `${ESC}[D`, `${ESC}[3~`, `${ESC}[3~`, `${ESC}[3~`]],
    ['← in the middle, Delete and Backspace', ['abc', `${ESC}[D`, `${ESC}[3~`, '\x7f', '\x7f']],
    ['→ back after ←, then Backspace', ['ab', `${ESC}[D`, `${ESC}[C`, '\x7f', '\x7f']],
  ])('%s → no draft', (_name, chunks) => {
    expect(run(...chunks)).toEqual(NO_DRAFT)
  })

  test('which key emptied it (log cause)', () => {
    expect(cleared(run('a'), '\x7f')).toBe('backspace')
    expect(cleared(run('a'), '\x08')).toBe('backspace')
    expect(cleared(run('ab'), '\x15')).toBe('kill-line')
    expect(cleared(run('a', `${ESC}[D`), `${ESC}[3~`)).toBe('delete') // the cursor is before `a`
    expect(cleared(run('ab', `${ESC}[D`, '\x7f'), `${ESC}[3~`)).toBe('delete')
  })

  test.each([
    ['one character left', ['abc', '\x7f', '\x7f']],
    ['typed again after emptying', ['ab', '\x7f', '\x7f', 'c']],
    ['Home (not followed)', ['abc', `${ESC}[H`, `${ESC}[3~`, `${ESC}[3~`, `${ESC}[3~`]],
    ['→ at the end (may take a suggestion)', ['abc', `${ESC}[C`, '\x7f', '\x7f', '\x7f']],
    ['a paste', [`${ESC}[200~abc${ESC}[201~`, '\x7f', '\x7f', '\x7f']],
    ['a paste after typing', ['a', `${ESC}[200~b${ESC}[201~`, '\x7f']],
    ['Tab (completion)', ['ab', '\t', '\x7f', '\x7f']],
    ['a new line', ['a', '\n', '\x7f']],
    ['↑ (history)', ['a', `${ESC}[A`, '\x7f']],
    ['Alt + key', ['a', `${ESC}b`, '\x7f']],
    ['an emoji (two UTF-16 units)', ['😀', '\x7f']],
    ['a combining mark', ['é', '\x7f']],
    ['Ctrl+U not at the end', ['abc', `${ESC}[D`, '\x15']],
    ['Ctrl+U on a long line', ['a'.repeat(KILL_LINE_MAX_CHARS + 1), '\x15']],
    ['Ctrl+W (not followed)', ['ab cd', '\x17', '\x17']],
  ])('%s → still a draft', (_name, chunks) => {
    expect(run(...chunks).draft).toBe(true)
  })

  test('a draft from before T1125 followed nothing (no `edit`): Backspace keeps it', () => {
    const state = ['\x7f', '\x7f'].reduce((s, c) => trackDraft(s, c, { edit: true }), { draft: true, inPaste: false } as DraftState)
    expect(state.draft).toBe(true)
  })

  test('browsing history then typing is not followed (the recalled text is unknown)', () => {
    expect(run(`${ESC}[A`, 'x', '\x7f').draft).toBe(true)
  })

  test('`/` or `@` marks the line (Esc Esc is then not trusted)', () => {
    expect(run('/co').edit).toEqual({ len: 3, pos: 3, trigger: true })
    expect(run('hi').edit).toEqual({ len: 2, pos: 2, trigger: false })
  })

  test('without `edit: true` the rules are the ones before T1125 (no `edit` in the state)', () => {
    expect(feed('ab', '\x7f', '\x7f')).toEqual({ draft: true, inPaste: false })
    expect(feed('ab', '\x15')).toEqual({ draft: true, inPaste: false })
  })

  test('T0940 案 A: one key during a prompt keeps the followed line as it was', () => {
    const typed = run('ab')
    expect(trackDraftDuringPrompt(typed, '1', { edit: true })).toEqual(typed)
    expect(trackDraftDuringPrompt(typed, '1')).toEqual({ draft: true, inPaste: false })
  })
})

describe('T1125 / BUG-278: survey keys as claude reads them', () => {
  const rec = (legend: string, keys: string[], shownAt = 0) => ({ legend, keys, shownAt })
  const rating = rec('rating', ['0', '1', '2', '3'])

  test.each([
    ['a full-width digit (IME)', '１', '1'],
    ['a full-width zero', '０', '0'],
    ['an AZERTY 1', '&', '1'],
    ['an AZERTY 0', 'à', '0'],
    ['a plain digit', '2', '2'],
  ])('%s is taken as `%s`', (_name, key, as) => {
    expect(surveyKeyOf('rating', key, rating.keys)).toBe(as)
    expect(singleKeyAnswerVerdict(rating, NO_DRAFT, key, SINGLE_KEY_PROMPT_SETTLE_MS)).toBe('answer')
  })

  test('the transcript survey compares as is', () => {
    expect(surveyKeyOf('transcript', 'ｙ', ['y', 'n', 'd'])).toBe('ｙ')
  })

  test.each([
    ['no record', null, NO_DRAFT, '1', SINGLE_KEY_PROMPT_SETTLE_MS, 'no-record'],
    ['in a paste', rating, { draft: false, inPaste: true }, '1', SINGLE_KEY_PROMPT_SETTLE_MS, 'in-paste'],
    ['a draft before', rating, { draft: true, inPaste: false }, '1', SINGLE_KEY_PROMPT_SETTLE_MS, 'draft-before'],
    ['another key', rating, NO_DRAFT, '7', SINGLE_KEY_PROMPT_SETTLE_MS, 'not-a-key'],
    ['two keys', rating, NO_DRAFT, '12', SINGLE_KEY_PROMPT_SETTLE_MS, 'not-a-key'],
    ['too early', rating, NO_DRAFT, '1', SINGLE_KEY_PROMPT_SETTLE_MS - 1, 'too-early'],
    ['too old', rating, NO_DRAFT, '1', SINGLE_KEY_PROMPT_MAX_AGE_MS + 1, 'too-old'],
  ] as const)('%s → %s', (_name, record, prev, key, now, verdict) => {
    expect(singleKeyAnswerVerdict(record, prev as DraftState, key, now)).toBe(verdict)
    expect(answersSingleKeyPrompt(record, prev as DraftState, key, now)).toBe(false)
  })
})

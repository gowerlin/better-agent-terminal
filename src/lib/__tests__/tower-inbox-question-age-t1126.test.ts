/**
 * T1126 / BUG-279: what the window tells the host about a question — how long ago it first saw it (a duration on
 * its own monotonic clock) and whether it has options — and the host's range check of it.
 */
import { describe, expect, it } from 'vitest'
import {
  AwaitingFirstSeen,
  INBOX_QUESTION_AGE_MAX_MS,
  INBOX_QUESTION_INFO_MAX,
  checkInboxQuestionInfos,
  freshQuestionCandidates,
  inboxQuestionInfos,
} from '../tower-inbox'

describe('checkInboxQuestionInfos', () => {
  it('absent → undefined; well formed → copies; anything implausible → invalid (the host ignores the field)', () => {
    expect(checkInboxQuestionInfos(undefined)).toBeUndefined()
    expect(checkInboxQuestionInfos([])).toEqual([])
    const ok = [{ id: 'U-59', ageMs: 2_000, withOptions: true }, { id: 'U-60', ageMs: 0, withOptions: false }]
    const copy = checkInboxQuestionInfos(ok)
    expect(copy).toEqual(ok)
    expect(copy).not.toBe(ok)
    expect(checkInboxQuestionInfos([{ id: 'U-1', ageMs: INBOX_QUESTION_AGE_MAX_MS, withOptions: true, extra: 'x' }])).toEqual([{ id: 'U-1', ageMs: INBOX_QUESTION_AGE_MAX_MS, withOptions: true }])
    const bad: unknown[] = [
      null, 'x', {}, [null], [{ id: 'U-1', ageMs: -1, withOptions: true }],
      [{ id: 'U-1', ageMs: INBOX_QUESTION_AGE_MAX_MS + 1, withOptions: true }],
      [{ id: 'U-1', ageMs: 1.5, withOptions: true }], [{ id: 'U-1', ageMs: '1', withOptions: true }],
      [{ id: 'U-1', ageMs: 1, withOptions: 1 }], [{ id: 'A-1', ageMs: 1, withOptions: true }],
      [{ id: 'U-1', ageMs: 1, withOptions: true }, { id: 'U-1', ageMs: 2, withOptions: true }],
      new Array(INBOX_QUESTION_INFO_MAX + 1).fill(0).map((_, i) => ({ id: `U-${i}`, ageMs: 1, withOptions: true })),
    ]
    for (const value of bad) expect(checkInboxQuestionInfos(value)).toBe('invalid')
  })
})

describe('AwaitingFirstSeen', () => {
  it('first sight per scope; kept while listed; forgotten when gone (a reused id is new again)', () => {
    const seen = new AwaitingFirstSeen()
    seen.note('ws', ['U-1', 'U-2'], 1_000)
    seen.note('ws', ['U-1', 'U-2', 'U-3'], 4_000)
    expect(seen.ageMs('ws', 'U-1', 5_000)).toBe(4_000)
    expect(seen.ageMs('ws', 'U-3', 5_000)).toBe(1_000)
    expect(seen.ageMs('other', 'U-1', 5_000)).toBeNull()
    seen.note('ws', ['U-3'], 6_000)
    expect(seen.ageMs('ws', 'U-1', 6_000)).toBeNull()
    seen.note('ws', ['U-1', 'U-3'], 7_000)
    expect(seen.ageMs('ws', 'U-1', 7_500)).toBe(500)
    expect(seen.ageMs('ws', 'U-3', 2_000)).toBe(0) // never negative
    seen.clear()
    expect(seen.ageMs('ws', 'U-3', 8_000)).toBeNull()
  })
})

describe('inboxQuestionInfos / freshQuestionCandidates', () => {
  const items = [
    { id: 'U-5', options: [{ code: 'A', label: 'a' }, { code: 'B', label: 'b' }] },
    { id: 'U-6', options: [] },
    { id: 'U-7', options: null },
    { id: 'U-8', options: [{ code: 'A', label: 'a' }] },
  ]
  it('infos of the listed, noted ids — youngest first, `withOptions` from options; unknown / unnoted left out', () => {
    const ages: Record<string, number> = { 'U-5': 9_000, 'U-6': 100, 'U-8': 2_000 }
    expect(inboxQuestionInfos(items, ['U-5', 'U-6', 'U-7', 'U-8', 'U-99', 'U-5'], id => ages[id] ?? null)).toEqual([
      { id: 'U-6', ageMs: 100, withOptions: false },
      { id: 'U-8', ageMs: 2_000, withOptions: true },
      { id: 'U-5', ageMs: 9_000, withOptions: true },
    ])
    expect(inboxQuestionInfos(items, ['U-5'], () => INBOX_QUESTION_AGE_MAX_MS * 2)).toEqual([{ id: 'U-5', ageMs: INBOX_QUESTION_AGE_MAX_MS, withOptions: true }])
  })
  it('candidates: options, not in menu_open; none when the Tower does not declare `menu`', () => {
    expect(freshQuestionCandidates(items, null)).toEqual(['U-5', 'U-8'])
    expect(freshQuestionCandidates(items, { ids: ['U-5'], openedAt: '2026-12-11T18:41:00+08:00' })).toEqual(['U-8'])
    expect(freshQuestionCandidates(items, undefined)).toEqual([])
  })
})

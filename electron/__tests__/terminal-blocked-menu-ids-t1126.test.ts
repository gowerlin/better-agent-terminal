// @vitest-environment node
/**
 * T1126 / BUG-279: an `ask-user-question` hook report carries the menu's question numbers (`menuIds` /
 * `menuQuestions`); the tracker keeps them with the menu record (`questionMenuIds`), the handler validates them and
 * passes them on only when present (a report without them is applied exactly as before).
 */
import { describe, expect, it, vi } from 'vitest'

vi.mock('electron', () => {
  throw new Error('terminal-blocked-state must not import electron')
})

import {
  TerminalBlockedTracker,
  parseHookMenuIds,
  registerReportHookHandler,
  type ReportHookPtyManager,
} from '../terminal-blocked-state'
import type { HandlerContext } from '../remote/handler-registry'

describe('parseHookMenuIds', () => {
  it('short U-n, distinct, ≤ questions, 1–4 questions; anything else → undefined', () => {
    expect(parseHookMenuIds(['U-10'], 1)).toEqual({ ids: ['U-10'], questions: 1 })
    expect(parseHookMenuIds(['U-10', 'U-11'], 3)).toEqual({ ids: ['U-10', 'U-11'], questions: 3 })
    expect(parseHookMenuIds([], 2)).toEqual({ ids: [], questions: 2 })
    expect(parseHookMenuIds(['XX-U-10'], 1)).toBeUndefined() // the hook sends the short form only
    expect(parseHookMenuIds(['U-10', 'U-10'], 2)).toBeUndefined()
    expect(parseHookMenuIds(['U-10', 'U-11'], 1)).toBeUndefined()
    expect(parseHookMenuIds(['U-10'], 0)).toBeUndefined()
    expect(parseHookMenuIds(['U-10'], 5)).toBeUndefined()
    expect(parseHookMenuIds(['U-10'], '1')).toBeUndefined()
    expect(parseHookMenuIds('U-10', 1)).toBeUndefined()
    expect(parseHookMenuIds(undefined, undefined)).toBeUndefined()
  })
})

describe('TerminalBlockedTracker: the menu record keeps the numbers', () => {
  it('set by ask-user-question; kept by its permission-request; replaced by the next call; gone with the record', () => {
    const lines: string[] = []
    const tracker = new TerminalBlockedTracker({ log: (m: string) => { lines.push(m) } } as never, () => 1_000)
    expect(tracker.questionMenuIds('t')).toBeNull()
    tracker.report('t', 'ask-user-question', undefined, undefined, undefined, undefined, { ids: ['U-10'], questions: 1 })
    expect(tracker.questionMenuIds('t')).toEqual({ ids: ['U-10'], questions: 1 })
    expect(lines).toContain('[blocked] terminal=t question menu ids=U-10 questions=1')
    tracker.report('t', 'permission-request', 'AskUserQuestion')
    expect(tracker.questionMenuIds('t')).toEqual({ ids: ['U-10'], questions: 1 })
    tracker.clearForUserInput('t', 'x')
    tracker.report('t', 'ask-user-question') // the next call, from an older hook: no numbers
    expect(tracker.questionMenuIds('t')).toBeNull()
    expect(tracker.hasOpenQuestionMenu('t')).toBe(true)
    tracker.report('t', 'ask-user-question', undefined, undefined, undefined, undefined, { ids: ['U-11', 'U-12'], questions: 2 })
    expect(tracker.questionMenuIds('t')).toEqual({ ids: ['U-11', 'U-12'], questions: 2 })
    tracker.closeQuestionMenu('t', 'BAT Esc')
    expect(tracker.questionMenuIds('t')).toBeNull()
    // the log line names the tab by its first 8 characters only
    tracker.report('0123abcd-long-tab-id', 'ask-user-question', undefined, undefined, undefined, undefined, { ids: ['U-9'], questions: 1 })
    expect(lines).toContain('[blocked] terminal=0123abcd question menu ids=U-9 questions=1')
  })

  it('without numbers the menu record and `blocked` are exactly as before', () => {
    const a = new TerminalBlockedTracker(undefined, () => 5)
    const b = new TerminalBlockedTracker(undefined, () => 5)
    const ra = a.report('t', 'ask-user-question')
    const rb = b.report('t', 'ask-user-question', undefined, undefined, undefined, undefined, { ids: ['U-1'], questions: 1 })
    expect(rb).toEqual(ra)
    expect(b.questionMenuOpenedAt('t')).toBe(a.questionMenuOpenedAt('t'))
  })
})

describe('terminal:report-hook passes the numbers of ask-user-question only', () => {
  const setup = () => {
    let handler: ((ctx: HandlerContext, raw?: unknown) => unknown) | null = null
    const reportHookEvent = vi.fn(() => ({ result: 'blocked' as const, state: { reason: 'question' as const, since: 1, event: 'ask-user-question' as const } }))
    const pm: ReportHookPtyManager = { isAlive: () => true, reportHookEvent }
    registerReportHookHandler({ registerHandler: (_c, h) => { handler = h }, getPtyManager: () => pm, logger: { log: () => {} } })
    const ctx: HandlerContext = { windowId: null, connectionId: 'c', helper: { terminalId: 'tower', role: 'tower' } }
    return { call: (raw: unknown) => handler!(ctx, raw), reportHookEvent }
  }

  it('well formed → 7th argument; malformed / absent / another event → the call of before (6 arguments), no error', () => {
    const s = setup()
    expect(s.call({ event: 'ask-user-question', menuIds: ['U-10'], menuQuestions: 1 })).toMatchObject({ ok: true })
    expect(s.reportHookEvent).toHaveBeenLastCalledWith('tower', 'ask-user-question', undefined, undefined, undefined, undefined, { ids: ['U-10'], questions: 1 })
    expect(s.call({ event: 'ask-user-question', menuIds: ['U-10', 'bad'], menuQuestions: 2 })).toMatchObject({ ok: true })
    expect(s.reportHookEvent.mock.lastCall).toEqual(['tower', 'ask-user-question', undefined, undefined, undefined, undefined])
    s.call({ event: 'ask-user-question' })
    expect(s.reportHookEvent.mock.lastCall).toEqual(['tower', 'ask-user-question', undefined, undefined, undefined, undefined])
    s.call({ event: 'stop', menuIds: ['U-10'], menuQuestions: 1 })
    expect(s.reportHookEvent.mock.lastCall).toEqual(['tower', 'stop', undefined, undefined, undefined, undefined])
  })
})

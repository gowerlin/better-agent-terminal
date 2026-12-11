// @vitest-environment node
/**
 * T1126 / BUG-279 (U-212：A): an Inbox answer that came before CT opened its menu.
 *
 * Log reading (BAT 0.8.3-pre.3 / pre.4, UTC):
 *   U-10  (12-11 11:18:49)  menu_open U-10, the turn had ended (11:17:56 stop) → sent; the menu opened +5.2 s
 *   U-59  (12-11 18:41:59)  no menu_open, the turn running                        → sent; the menu opened +2.7 s
 *   U-61  (12-11 18:54:00)  no menu_open                                           → sent; the menu opened +9.3 s
 *                           (U-62 answered meanwhile: `no-menu-open`, no Esc)
 *   U-209 (12-10 19:25:22)  no menu_open, the turn running                        → sent; the menu opened +4.8 s
 * Each time the menu stayed until the user clicked it away.
 *
 * (a) a fresh question (the window saw it < NOTIFY_HOLD_FRESH_QUESTION_MS ago, options, not in `menu_open`) during the
 *     turn is held like T1021's `menu pending`; the menu opens → T0965's Esc → the line.
 * (b) a menu whose every question number (the hook's `menuIds`) was answered from the Inbox within
 *     NOTIFY_HOLD_ANSWERED_MENU_MS, nothing held for it → one Esc at T0965's moment, never the answer again.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('electron', () => {
  throw new Error('notify-hold must not import electron')
})

import {
  NOTIFY_HOLD_ANSWERED_MENU_MS,
  NOTIFY_HOLD_ENTER_DELAY_MS,
  NOTIFY_HOLD_FRESH_QUESTION_MS,
  NOTIFY_HOLD_MENU_ESC_MAX_MS,
  NOTIFY_HOLD_MENU_INPUT_QUIET_MS,
  NOTIFY_HOLD_MENU_OPENED_BEFORE_MS,
  NOTIFY_HOLD_MENU_OUTPUT_QUIET_MS,
  NOTIFY_HOLD_QUIET_MS,
  NotifyHoldController,
  freshMenuEscDecision,
  freshQuestionIds,
  registerTowerInboxAnswerHandler,
  registerTowerInboxMenuHintHandler,
  type NotifyHoldKeypress,
  type NotifyHoldPtyManager,
} from '../notify-hold'
import type { HandlerContext } from '../remote/handler-registry'
import type { BlockedDetection, BlockedState, QuestionMenuIds } from '../terminal-blocked-state'
import type { InboxMenuInfo, InboxQuestionInfo } from '../../src/lib/tower-inbox'

const ESC = '\x1b'
const T0 = Date.parse('2026-12-11T18:41:59+08:00')

class FakeManager implements NotifyHoldPtyManager {
  alive = new Set<string>(['tower'])
  blocked = new Map<string, BlockedState>()
  menus = new Map<string, number>()
  menuIds = new Map<string, QuestionMenuIds | null>()
  turn = new Set<string>(['tower'])
  role = new Map<string, string>([['tower', 'tower']])
  contract = new Map<string, number>([['tower', 2]])
  lastOutput: number | null = null
  writes: Array<[string, string]> = []
  closed: string[] = []
  isAlive(id: string): boolean { return this.alive.has(id) }
  getBlockedState(id: string): BlockedState | null { return this.blocked.get(id) ?? null }
  getBlockedDetection(): BlockedDetection { return 'hook' }
  writeWithResult(id: string, data: string) {
    this.writes.push([id, data])
    return { ok: true }
  }
  getTerminalRole(id: string): string | undefined { return this.role.get(id) }
  getTowerContract(id: string): number | undefined { return this.role.get(id) === 'tower' ? this.contract.get(id) : undefined }
  hasOpenQuestionMenu(id: string): boolean { return this.menus.has(id) }
  getQuestionMenuOpenedAt(id: string): number | null { return this.menus.get(id) ?? null }
  closeQuestionMenu(id: string, cause: string): boolean {
    this.closed.push(cause)
    const had = this.menus.delete(id)
    if (this.blocked.get(id)?.reason === 'question') {
      this.blocked.delete(id)
      return true
    }
    return had
  }
  getQuestionMenuIds(id: string): QuestionMenuIds | null { return this.menus.has(id) ? this.menuIds.get(id) ?? null : null }
  getLastOutputAt(): number | null { return this.lastOutput }
  isAgentTurnActive(id: string): boolean { return this.turn.has(id) }
}

/** A PtyManager before T1126: no `getQuestionMenuIds` at all. */
class OldHookManager extends FakeManager {
  constructor() {
    super()
    ;(this as { getQuestionMenuIds?: unknown }).getQuestionMenuIds = undefined
  }
}

function setup(pm: FakeManager = new FakeManager()) {
  const lines: string[] = []
  const keypresses: NotifyHoldKeypress[] = []
  const controller = new NotifyHoldController({
    getPtyManager: () => pm,
    emitKeypress: (payload) => { keypresses.push(payload); return true },
    logger: { log: (m) => { lines.push(m) } },
    now: () => Date.now(), // the fake timers' clock (also `monotonicNow`)
  })
  /** claude's AskUserQuestion menu opens (the `ask-user-question` hook, with its question numbers or none). */
  const menu = (ids?: string[], questions = ids?.length ?? 1) => {
    pm.blocked.set('tower', { reason: 'question', since: Date.now(), event: 'ask-user-question' })
    pm.menus.set('tower', Date.now())
    pm.menuIds.set('tower', ids ? { ids, questions } : null)
    controller.onBlockedChange('tower')
  }
  const startTurn = () => { pm.turn.add('tower'); controller.onBlockedChange('tower') }
  const endTurn = () => { pm.turn.delete('tower'); controller.onBlockedChange('tower') }
  const escs = () => pm.writes.filter(([, d]) => d === ESC).length
  const texts = () => pm.writes.filter(([, d]) => d !== ESC).map(([, d]) => d)
  const settle = () => vi.advanceTimersByTimeAsync(NOTIFY_HOLD_QUIET_MS + NOTIFY_HOLD_ENTER_DELAY_MS + 10)
  /** One answer written at once (nothing holds it), its Enter out. */
  const answerNow = async (text: string, opts: { menu?: InboxMenuInfo; questions?: InboxQuestionInfo[] } = {}) => {
    expect(controller.enqueueAnswer('tower', text, opts)).toMatchObject({ ok: true, held: false })
    await settle()
  }
  return { pm, controller, lines, keypresses, menu, startTurn, endTurn, escs, texts, settle, answerNow }
}

const q = (id: string, ageMs: number, withOptions = true): InboxQuestionInfo => ({ id, ageMs, withOptions })

beforeEach(() => {
  vi.useFakeTimers()
  vi.setSystemTime(T0)
})
afterEach(() => { vi.useRealTimers() })

describe('pure functions', () => {
  it('freshQuestionIds: only with `menu` declared and questions sent; options, young, not in menu_open', () => {
    expect(NOTIFY_HOLD_FRESH_QUESTION_MS).toBe(60_000)
    expect(NOTIFY_HOLD_ANSWERED_MENU_MS).toBe(10 * 60_000)
    expect(freshQuestionIds(null, 'U-59：A', [q('U-59', 2_000)])).toEqual(['U-59'])
    expect(freshQuestionIds({ ids: ['U-5'], openedAt: '2026-12-11T18:41:00+08:00' }, 'U-59：A', [q('U-59', 2_000)])).toEqual(['U-59'])
    expect(freshQuestionIds({ ids: ['U-59'], openedAt: '2026-12-11T18:41:00+08:00' }, 'U-59：A', [q('U-59', 2_000)])).toEqual([]) // T1021 decides
    expect(freshQuestionIds(undefined, 'U-59：A', [q('U-59', 2_000)])).toEqual([]) // CT without `menu`
    expect(freshQuestionIds(null, 'U-59：A', undefined)).toEqual([]) // an older window
    expect(freshQuestionIds(null, 'U-59：A', [q('U-59', NOTIFY_HOLD_FRESH_QUESTION_MS)])).toEqual([]) // old
    expect(freshQuestionIds(null, 'U-59：A', [q('U-59', 1_000, false)])).toEqual([]) // options: [] (a free answer)
    expect(freshQuestionIds(null, 'A-3：完成', [q('U-59', 1_000)])).toEqual([])
    expect(freshQuestionIds(null, 'U-59、U-60：放棄', [q('U-59', 1_000), q('U-60', 90_000)])).toEqual(['U-59'])
  })

  it('freshMenuEscDecision: the record names it (or names none: T0965); not a record from before the question / long after', () => {
    expect(freshMenuEscDecision(['U-59'], T0, 2_000, T0 + 2_700, { ids: ['U-59'], questions: 1 })).toBe('esc')
    expect(freshMenuEscDecision(['U-59'], T0, 2_000, T0 + 2_700, null)).toBe('esc')
    expect(freshMenuEscDecision(['U-59'], T0, 2_000, T0 + 2_700, { ids: ['U-60'], questions: 1 })).toBe('not-in-menu')
    expect(freshMenuEscDecision(['U-59'], T0, 2_000, null, null)).toBe('no-record')
    expect(freshMenuEscDecision(['U-59'], T0, 2_000, T0 + NOTIFY_HOLD_MENU_OPENED_BEFORE_MS + 1, null)).toBe('stale')
    expect(freshMenuEscDecision(['U-59'], T0, 2_000, T0 - 60_000, null)).toBe('not-this-menu')
    expect(freshMenuEscDecision([], T0, 0, T0, null)).toBe('not-in-menu')
  })
})

describe('(a) a fresh question whose menu has not opened yet', () => {
  it('U-59 / U-209: no menu_open, the turn running → held; the menu opens → one Esc, the redraw, then the line', async () => {
    const s = setup()
    expect(s.controller.enqueueAnswer('tower', 'U-59：A', { menu: null, questions: [q('U-59', 2_000)] })).toMatchObject({ ok: true, held: true })
    expect(s.texts()).toEqual([])
    expect(s.controller.list('tower')[0]).toMatchObject({ reason: 'question' })
    expect(s.lines.some(l => l.includes('menu pending terminal=tower') && l.includes('(fresh question, no menu_open yet: U-59 age=2000ms'))).toBe(true)
    await vi.advanceTimersByTimeAsync(2_700)
    s.menu(['U-59'])
    expect(s.escs()).toBe(1)
    expect(s.lines.some(l => l.includes('menu esc terminal=tower') && l.includes('fresh question U-59'))).toBe(true)
    expect(s.lines.some(l => l.includes('menu pending ended') && l.includes('(the menu opened)'))).toBe(true)
    s.controller.onPtyOutput('tower', 'redraw')
    await s.settle()
    expect(s.texts()).toEqual(['U-59：A'])
    expect(s.escs()).toBe(1)
    expect(s.keypresses).toEqual([expect.objectContaining({ source: 'answer', userInput: true })])
  })

  it('a menu_open of another menu (U-5) still holds the fresh U-59', async () => {
    const s = setup()
    const menu: InboxMenuInfo = { ids: ['U-5'], openedAt: '2026-12-11T18:30:00+08:00' }
    expect(s.controller.enqueueAnswer('tower', 'U-59：A', { menu, questions: [q('U-59', 2_000)] })).toMatchObject({ held: true })
  })

  it('the hook sent no numbers (an older hook) → T0965: the Esc for the menu that opens', async () => {
    const s = setup()
    expect(s.controller.enqueueAnswer('tower', 'U-59：A', { menu: null, questions: [q('U-59', 2_000)] })).toMatchObject({ held: true })
    await vi.advanceTimersByTimeAsync(2_700)
    s.menu()
    expect(s.escs()).toBe(1)
  })

  it('the menu that opens names another question → no Esc; the line waits for that menu to close', async () => {
    const s = setup()
    expect(s.controller.enqueueAnswer('tower', 'U-59：A', { menu: null, questions: [q('U-59', 2_000)] })).toMatchObject({ held: true })
    await vi.advanceTimersByTimeAsync(2_700)
    s.menu(['U-60'])
    expect(s.escs()).toBe(0)
    expect(s.texts()).toEqual([])
    expect(s.lines.some(l => l.includes('menu esc skipped terminal=tower') && l.includes('no-menu-open'))).toBe(true)
  })

  it('the turn ends with no menu → sent as before', async () => {
    const s = setup()
    expect(s.controller.enqueueAnswer('tower', 'U-59：A', { menu: null, questions: [q('U-59', 2_000)] })).toMatchObject({ held: true })
    s.endTurn()
    expect(s.lines.some(l => l.includes('menu pending ended') && l.includes('(the turn ended)'))).toBe(true)
    await s.settle()
    expect(s.texts()).toEqual(['U-59：A'])
    expect(s.escs()).toBe(0)
  })

  it('the 5 minute limit (T1021) → sent; 「立即送出」→ sent', async () => {
    const s = setup()
    expect(s.controller.enqueueAnswer('tower', 'U-59：A', { menu: null, questions: [q('U-59', 2_000)] })).toMatchObject({ held: true })
    await vi.advanceTimersByTimeAsync(NOTIFY_HOLD_MENU_OPENED_BEFORE_MS + 5)
    await s.settle()
    expect(s.texts()).toEqual(['U-59：A'])
    expect(s.lines.some(l => l.includes('menu pending ended') && l.includes('(held too long)'))).toBe(true)

    const t = setup()
    expect(t.controller.enqueueAnswer('tower', 'U-61：B', { menu: null, questions: [q('U-61', 1_000)] })).toMatchObject({ held: true })
    expect(t.controller.sendNow('tower')).toBe(1)
    await t.settle()
    expect(t.texts()).toEqual(['U-61：B'])
  })

  it('not held: an old question (≥ 60 s), options: [], no questions (an older window), no `menu` (CT before 6.4.0), the turn idle', async () => {
    const cases: Array<{ menu?: InboxMenuInfo; questions?: InboxQuestionInfo[]; idle?: boolean }> = [
      { menu: null, questions: [q('U-59', NOTIFY_HOLD_FRESH_QUESTION_MS + 1)] },
      { menu: null, questions: [q('U-59', 1_000, false)] },
      { menu: null },
      { questions: [q('U-59', 1_000)] },
      { menu: null, questions: [q('U-59', 1_000)], idle: true },
    ]
    for (const c of cases) {
      const s = setup()
      if (c.idle) s.pm.turn.delete('tower')
      await s.answerNow('U-59：A', { ...(c.menu !== undefined ? { menu: c.menu } : {}), ...(c.questions ? { questions: c.questions } : {}) })
      expect(s.texts()).toEqual(['U-59：A'])
      expect(s.lines.some(l => l.includes('menu pending'))).toBe(false)
    }
  })

  it('not a contract-2 Tower → refused as before', () => {
    const s = setup()
    s.pm.contract.set('tower', 1)
    expect(s.controller.enqueueAnswer('tower', 'U-59：A', { menu: null, questions: [q('U-59', 1_000)] })).toEqual({ ok: false, reason: 'not-contract-tower' })
  })
})

describe('(b) a menu every question of which was already answered', () => {
  it('U-10: the turn had ended, menu_open U-10 → the line went at once; the next turn opens U-10\'s menu → one Esc, never the line again', async () => {
    const s = setup()
    s.pm.turn.delete('tower')
    await s.answerNow('U-10：A', { menu: { ids: ['U-10'], openedAt: '2026-12-11T19:17:50+08:00' } })
    expect(s.texts()).toEqual(['U-10：A'])
    s.startTurn()
    await vi.advanceTimersByTimeAsync(5_200)
    s.menu(['U-10'])
    expect(s.escs()).toBe(1)
    expect(s.lines).toContain('[notify-hold] menu esc (already answered: U-10) terminal=tower')
    s.controller.onPtyOutput('tower', 'redraw')
    expect(s.pm.closed).toContain('BAT Esc (already answered)')
    expect(s.lines.some(l => l.includes('menu esc answered terminal=tower') && l.includes('already answered'))).toBe(true)
    await s.settle()
    expect(s.texts()).toEqual(['U-10：A'])
    expect(s.keypresses).toHaveLength(1)
  })

  it('U-59: no questions sent (an older window), the line went at once; the menu opens 2.7 s later → one Esc', async () => {
    const s = setup()
    await s.answerNow('U-59：A', { menu: null })
    await vi.advanceTimersByTimeAsync(2_700)
    s.menu(['U-59'])
    expect(s.escs()).toBe(1)
  })

  it('U-61 then U-62 while U-61\'s menu is open: U-61\'s menu closes; U-62\'s answer is held, decided by T0965 / T0968 as before', async () => {
    const s = setup()
    await s.answerNow('U-61：A', { menu: null })
    await vi.advanceTimersByTimeAsync(9_300)
    s.menu(['U-61'])
    expect(s.escs()).toBe(1) // the answered menu closes
    s.controller.onPtyOutput('tower', 'redraw')

    // the same moment as the report: a menu open and U-62 answered with no menu_open → held, no Esc for it
    const t = setup()
    await t.answerNow('U-61：A', { menu: null })
    t.menu(['U-62'])
    expect(t.escs()).toBe(0)
    expect(t.lines.some(l => l.includes('menu esc skipped') && l.includes('not answered: U-62'))).toBe(true)
    expect(t.controller.enqueueAnswer('tower', 'U-62：B', { menu: null })).toMatchObject({ held: true })
    expect(t.escs()).toBe(0)
  })

  it('U-209 (a project prefix in the header reaches the host short): one Esc', async () => {
    const s = setup()
    await s.answerNow('U-209：C', { menu: null })
    await vi.advanceTimersByTimeAsync(4_800)
    s.menu(['U-209'])
    expect(s.escs()).toBe(1)
  })

  it('no Esc: one of two questions answered, a question without a number, no numbers (older hook), an answer still held', async () => {
    const partial = setup()
    await partial.answerNow('U-10：A')
    partial.menu(['U-10', 'U-11'])
    expect(partial.escs()).toBe(0)
    expect(partial.lines.some(l => l.includes('not answered: U-11'))).toBe(true)

    const unnumbered = setup()
    await unnumbered.answerNow('U-10：A')
    unnumbered.menu(['U-10'], 2)
    expect(unnumbered.escs()).toBe(0)
    expect(unnumbered.lines.some(l => l.includes('a question without a number (1/2)'))).toBe(true)

    const old = setup()
    await old.answerNow('U-10：A')
    old.menu()
    expect(old.escs()).toBe(0)
    expect(old.lines.some(l => l.includes('no menu ids'))).toBe(true)

    const noApi = setup(new OldHookManager())
    await noApi.answerNow('U-10：A')
    noApi.menu(['U-10'])
    expect(noApi.escs()).toBe(0)

    const held = setup()
    await held.answerNow('U-10：A')
    held.controller.onUserInput('held', 'x') // another tab: nothing
    held.pm.blocked.set('tower', { reason: 'permission', since: Date.now(), event: 'permission-request' })
    expect(held.controller.enqueueAnswer('tower', 'U-11：B')).toMatchObject({ held: true })
    held.pm.blocked.delete('tower')
    held.menu(['U-10'])
    expect(held.lines.some(l => l.includes('an answer is still held'))).toBe(true)
  })

  it('the user types or clicks while BAT waits for quiet output → no Esc', async () => {
    for (const touch of ['input', 'mouse'] as const) {
      const s = setup()
      await s.answerNow('U-10：A')
      s.pm.lastOutput = Date.now()
      s.menu(['U-10'])
      expect(s.escs()).toBe(0) // output not quiet yet
      await vi.advanceTimersByTimeAsync(300)
      if (touch === 'input') s.controller.onUserInput('tower', '\x1b[B', { duringPrompt: true })
      else s.controller.onMousePress('tower')
      await vi.advanceTimersByTimeAsync(NOTIFY_HOLD_MENU_OUTPUT_QUIET_MS + NOTIFY_HOLD_MENU_INPUT_QUIET_MS + 10)
      s.controller.onBlockedChange('tower')
      expect(s.escs()).toBe(0)
      expect(s.lines.some(l => l.includes('menu esc skipped') && l.includes(touch === 'input' ? 'user input' : 'mouse press'))).toBe(true)
    }
  })

  it('waits for quiet output, then the Esc; no effect within 3 s → logged, never retried', async () => {
    const s = setup()
    await s.answerNow('U-10：A')
    s.pm.lastOutput = Date.now()
    s.menu(['U-10'])
    expect(s.escs()).toBe(0)
    await vi.advanceTimersByTimeAsync(NOTIFY_HOLD_MENU_OUTPUT_QUIET_MS + 5)
    expect(s.escs()).toBe(1)
    await vi.advanceTimersByTimeAsync(NOTIFY_HOLD_MENU_ESC_MAX_MS + 5)
    expect(s.lines.some(l => l.includes('menu esc no effect terminal=tower') && l.includes('not retried'))).toBe(true)
    s.controller.onBlockedChange('tower')
    await vi.advanceTimersByTimeAsync(10_000)
    expect(s.escs()).toBe(1)
  })

  it('an answer older than 10 minutes, a pre-fill helper line, a Tower that is not contract 2 → no Esc', async () => {
    const old = setup()
    await old.answerNow('U-10：A')
    await vi.advanceTimersByTimeAsync(NOTIFY_HOLD_ANSWERED_MENU_MS + 1)
    old.menu(['U-10'])
    expect(old.escs()).toBe(0)

    const other = setup()
    await other.answerNow('U-10：A')
    other.pm.contract.set('tower', 1)
    other.menu(['U-10'])
    expect(other.escs()).toBe(0)
  })

  it('the PTY ends → forgotten', async () => {
    const s = setup()
    await s.answerNow('U-10：A')
    s.controller.onPtyExit('tower')
    s.menu(['U-10'])
    expect(s.escs()).toBe(0)
  })
})

describe('menuEscPreview with questions (the hint)', () => {
  it('fresh = held now for a menu about to open; without questions the answer has no `fresh` key (T0971)', () => {
    const s = setup()
    const preview = s.controller.menuEscPreview('tower', null, [q('U-59', 2_000), q('U-60', 90_000), q('U-61', 1_000, false)])
    expect(preview).toEqual({ ids: [], via: null, decision: 'no-menu', fresh: ['U-59'] })
    s.pm.turn.delete('tower')
    expect(s.controller.menuEscPreview('tower', null, [q('U-59', 2_000)]).fresh).toEqual([])
    const plain = s.controller.menuEscPreview('tower', { ids: ['U-5'], openedAt: '2026-12-11T18:41:00+08:00' })
    expect(plain).not.toHaveProperty('fresh')
  })

  it('a menu open that names the fresh question → in `ids` (an answer closes it first)', () => {
    const s = setup()
    s.menu(['U-59'])
    const preview = s.controller.menuEscPreview('tower', null, [q('U-59', 2_000)])
    expect(preview.ids).toEqual(['U-59'])
    expect(preview.via).toBe('question')
    expect(preview.fresh).toEqual([])
  })
})

describe('the channels', () => {
  type Handler = (ctx: HandlerContext, ...args: unknown[]) => unknown
  const register = () => {
    const handlers = new Map<string, Handler>()
    const lines: string[] = []
    const enqueueAnswer = vi.fn(() => ({ ok: true as const, held: false, holdId: 'h-1' }))
    const menuEscPreview = vi.fn(() => ({ ids: [], via: null, decision: 'no-menu' as const }))
    registerTowerInboxAnswerHandler({ registerHandler: (c, h) => { handlers.set(c, h) }, getNotifyHold: () => ({ enqueueAnswer }), logger: { log: m => { lines.push(m) } } })
    registerTowerInboxMenuHintHandler({ registerHandler: (c, h) => { handlers.set(c, h) }, getNotifyHold: () => ({ menuEscPreview }), logger: { log: m => { lines.push(m) } } })
    return { handlers, lines, enqueueAnswer, menuEscPreview }
  }
  const win: HandlerContext = { windowId: 'w1', connectionId: null }
  const helper: HandlerContext = { windowId: null, connectionId: 'c', helper: { terminalId: 'w', role: 'worker', towerId: 'tower' } }

  it('answer: questions passed through when well formed; malformed → as if absent; without them the call is unchanged', () => {
    const r = register()
    const answer = r.handlers.get('tower-inbox:answer')!
    answer(win, { terminalId: 'tower', text: 'U-59：A', menu: null, questions: [q('U-59', 2_000)] })
    expect(r.enqueueAnswer).toHaveBeenLastCalledWith('tower', 'U-59：A', { connectionId: null, menu: null, questions: [q('U-59', 2_000)] })
    for (const bad of [[{ id: 'U-59', ageMs: -1, withOptions: true }], [{ id: 'U-59', ageMs: 25 * 3_600_000, withOptions: true }], [{ id: 'A-1', ageMs: 1, withOptions: true }], [{ id: 'U-59', ageMs: 1.5, withOptions: true }], [{ id: 'U-59', ageMs: 1, withOptions: 'yes' }], 'x']) {
      answer(win, { terminalId: 'tower', text: 'U-59：A', menu: null, questions: bad })
      expect(r.enqueueAnswer).toHaveBeenLastCalledWith('tower', 'U-59：A', { connectionId: null, menu: null })
    }
    expect(r.lines.filter(l => l.includes('answer questions ignored'))).toHaveLength(6)
    answer(win, { terminalId: 'tower', text: 'U-59：A' })
    expect(r.enqueueAnswer).toHaveBeenLastCalledWith('tower', 'U-59：A', { connectionId: null })
    expect(answer(helper, { terminalId: 'tower', text: 'U-59：A', questions: [q('U-59', 2_000)] })).toEqual({ ok: false, reason: 'FORBIDDEN' })
  })

  it('menu-hint: a null menu only with questions; without questions exactly as before; a helper is refused', () => {
    const r = register()
    const hint = r.handlers.get('tower-inbox:menu-hint')!
    expect(hint(win, { terminalId: 'tower', menu: null })).toEqual({ ok: false, reason: 'INVALID_ARGS' })
    expect(hint(win, { terminalId: 'tower', menu: null, questions: [q('U-59', 2_000)] })).toMatchObject({ ok: true })
    expect(r.menuEscPreview).toHaveBeenLastCalledWith('tower', null, [q('U-59', 2_000)])
    const menu = { ids: ['U-5'], openedAt: '2026-12-11T18:41:00+08:00' }
    hint(win, { terminalId: 'tower', menu })
    expect(r.menuEscPreview).toHaveBeenLastCalledWith('tower', menu)
    hint(win, { terminalId: 'tower', menu, questions: 'bad' })
    expect(r.menuEscPreview).toHaveBeenLastCalledWith('tower', menu)
    expect(hint(helper, { terminalId: 'tower', menu, questions: [q('U-59', 2_000)] })).toEqual({ ok: false, reason: 'FORBIDDEN' })
  })
})

// @vitest-environment node
/**
 * T1088 / BUG-270: a contract-2 Tower's draft went stale (the user emptied the input box in a way BAT cannot
 * see) and held a Worker report until the 5-minute reminder (T1086). What NotifyHoldController adds:
 *
 *   - diagnostics only (nothing is held, sent or cleared differently): `draft cleared … cause=enter|ctrl-c|history`
 *     with the key kinds counted while the draft was set, `draft keys … cause=hook` after a hook clear (the
 *     T0964 line stays as it was), `release … release=<why>` when the queue stops being held, and
 *     `draft stale? … enter-without-submit` when an Enter cleared a hook Tower's draft and no
 *     `user-prompt-submit` followed within NOTIFY_HOLD_SUBMIT_ENTER_GUARD_MS
 *   - ↑ / ↓ back to where the history browsing began → no draft (src/lib/tower-input-draft.ts) → a held
 *     report goes out
 *   - the draft reminder after 90 s (was 5 min), once; its event says how the draft was judged (kind + age)
 *     and how long it waited — never the text
 *   - only contract-2 Towers: a plain tab logs none of it
 *
 * notify-hold.test.ts (T0788) is not changed (CLAUDE.md).
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('electron', () => {
  throw new Error('notify-hold must not import electron')
})

import {
  NOTIFY_HOLD_DRAFT_REMIND_MS,
  NOTIFY_HOLD_ENTER_DELAY_MS,
  NOTIFY_HOLD_QUIET_MS,
  NOTIFY_HOLD_SUBMIT_ENTER_GUARD_MS,
  NotifyHoldController,
  type NotifyHoldKeypress,
  type NotifyHoldPtyManager,
} from '../notify-hold'
import type { HandlerContext } from '../remote/handler-registry'
import type { BlockedDetection, BlockedState } from '../terminal-blocked-state'
import type { NotifyHoldReminderEvent } from '../../src/types/notify-hold'

const TOWER = 'tower-0123456789'
const SHORT = 'tower-01'
const SECRET = 'top secret plan'

class FakeManager implements NotifyHoldPtyManager {
  alive = new Set<string>([TOWER, 'plain-0123456789'])
  blocked = new Map<string, BlockedState>()
  detection = new Map<string, BlockedDetection>()
  role = new Map<string, string>([[TOWER, 'tower']])
  turn = false
  writes: Array<[string, string]> = []
  isAlive(id: string): boolean { return this.alive.has(id) }
  getBlockedState(id: string): BlockedState | null { return this.blocked.get(id) ?? null }
  getBlockedDetection(id: string): BlockedDetection { return this.detection.get(id) ?? 'hook' }
  writeWithResult(id: string, data: string) {
    this.writes.push([id, data])
    return { ok: true }
  }
  getTerminalRole(id: string): string | undefined { return this.role.get(id) }
  getTowerContract(id: string): number | undefined { return this.role.get(id) === 'tower' ? 2 : undefined }
  isAgentTurnActive(): boolean { return this.turn }
}

function setup() {
  const pm = new FakeManager()
  const lines: string[] = []
  const keypresses: NotifyHoldKeypress[] = []
  const reminders: NotifyHoldReminderEvent[] = []
  const controller = new NotifyHoldController({
    getPtyManager: () => pm,
    emitKeypress: (payload) => { keypresses.push(payload); return true },
    emitReminder: (event) => { reminders.push(event) },
    logger: { log: (m) => { lines.push(m) } },
    now: () => Date.now(), // the fake timers' clock (also the monotonic one)
  })
  /** What pty.ts does for a user write: track it, then write it. */
  const userTypes = (data: string, id = TOWER) => {
    controller.onUserInput(id, data)
    if (!controller.holdUserWrite(id, data)) pm.writeWithResult(id, data)
  }
  /** A Worker's `bat-notify --submit`: text, then its Enter. */
  const notify = (id = TOWER) => {
    const ctx: HandlerContext = { windowId: null, connectionId: 'conn-w', helper: { terminalId: 'worker-1', role: 'worker', towerId: id } }
    controller.interceptWrite(ctx, id, 'T9999 完成')
    vi.advanceTimersByTime(NOTIFY_HOLD_ENTER_DELAY_MS)
    controller.interceptKeypress(ctx, { targetId: id, key: 'Enter', code: 'Enter', keyCode: 13, source: 'T9999' })
  }
  const flush = () => vi.advanceTimersByTimeAsync(NOTIFY_HOLD_QUIET_MS + NOTIFY_HOLD_ENTER_DELAY_MS * 2 + 10)
  return { pm, controller, lines, keypresses, reminders, userTypes, notify, flush }
}

const noText = (lines: string[]) => lines.every(l => !l.includes(SECRET) && !l.includes('top') && !l.includes('T9999 完成'))

beforeEach(() => { vi.useFakeTimers() })
afterEach(() => { vi.useRealTimers() })

describe('T1088 task 1: draft clear / key / release logs (no behavior change)', () => {
  it('Enter clears: `draft cleared … cause=enter` with the age, what set it and the key kinds — never the text', async () => {
    const { lines, userTypes } = setup()
    userTypes('\x1b[A') // ↑ sets it
    vi.advanceTimersByTime(3_000)
    userTypes(SECRET) // an edit: the browsing ends, still a draft
    userTypes('\x7f')
    userTypes('\x1b')
    userTypes('\x1b')
    userTypes('\r')
    const cleared = lines.filter(l => l.startsWith('[notify-hold] draft cleared'))
    expect(cleared).toEqual([`[notify-hold] draft cleared terminal=${SHORT} cause=enter draftAge=3s setBy=csi:A keys: printable×${SECRET.length} bs×1 esc×2 enter×1`])
    expect(noText(lines)).toBe(true)
  })

  it('Ctrl+C clears: cause=ctrl-c; no stale check (only an Enter submits)', async () => {
    const { lines, userTypes } = setup()
    userTypes('ab')
    userTypes('\x03')
    expect(lines).toContain(`[notify-hold] draft cleared terminal=${SHORT} cause=ctrl-c draftAge=0s setBy=printable keys: ctrl-c×1`)
    await vi.advanceTimersByTimeAsync(NOTIFY_HOLD_SUBMIT_ENTER_GUARD_MS + 10)
    expect(lines.some(l => l.includes('draft stale?'))).toBe(false)
  })

  it('a hook clear keeps its T0964 line and adds `draft keys … cause=hook`', () => {
    const { controller, lines, userTypes } = setup()
    userTypes('abc')
    vi.advanceTimersByTime(NOTIFY_HOLD_SUBMIT_ENTER_GUARD_MS)
    controller.onPromptSubmitted(TOWER)
    expect(lines).toContain(`[notify-hold] draft cleared terminal=${TOWER} (user-prompt-submit)`)
    expect(lines).toContain(`[notify-hold] draft keys terminal=${SHORT} cause=hook draftAge=2s setBy=printable keys: -`)
  })

  it('release lines: draft-cleared(enter) / send-now, with how long it was held', async () => {
    const s = setup()
    s.userTypes('half')
    s.notify()
    await s.flush()
    expect(s.controller.count(TOWER)).toBe(1)
    vi.advanceTimersByTime(4_000)
    s.userTypes('\r')
    await s.flush()
    expect(s.controller.count(TOWER)).toBe(0)
    expect(s.lines.filter(l => l.startsWith('[notify-hold] release'))).toEqual([
      expect.stringMatching(new RegExp(`^\\[notify-hold\\] release terminal=${SHORT} held=draft release=draft-cleared\\(enter\\) heldFor=\\d+s count=1$`)),
    ])

    const t = setup()
    t.userTypes('half')
    t.notify()
    await t.flush()
    t.controller.sendNow(TOWER)
    await t.flush()
    expect(t.controller.count(TOWER)).toBe(0)
    expect(t.lines.some(l => /^\[notify-hold\] release terminal=tower-01 held=draft release=send-now heldFor=\d+s count=1$/.test(l))).toBe(true)
  })

  it('a plain tab (not a contract-2 Tower): none of the new lines', async () => {
    const { lines, userTypes } = setup()
    userTypes('ls', 'plain-0123456789')
    userTypes('\r', 'plain-0123456789')
    await vi.advanceTimersByTimeAsync(NOTIFY_HOLD_SUBMIT_ENTER_GUARD_MS + 10)
    expect(lines.filter(l => /draft cleared|draft keys|draft stale\?|\] release /.test(l))).toEqual([])
  })
})

describe('T1088 task 2: enter-without-submit (log only)', () => {
  it('Enter clears a hook Tower\'s draft and no user-prompt-submit follows → `draft stale?` once', async () => {
    const { controller, lines, userTypes } = setup()
    userTypes('\x1b[A')
    vi.advanceTimersByTime(118_000)
    userTypes('x') // edited: still a draft
    userTypes('\r')
    await vi.advanceTimersByTimeAsync(NOTIFY_HOLD_SUBMIT_ENTER_GUARD_MS - 1)
    expect(lines.some(l => l.includes('draft stale?'))).toBe(false)
    await vi.advanceTimersByTimeAsync(1)
    expect(lines.filter(l => l.includes('draft stale?'))).toEqual([`[notify-hold] draft stale? terminal=${SHORT} enter-without-submit draftAge=118s cause=csi:A turn=idle`])
    expect(controller.hasDraft(TOWER)).toBe(false) // nothing else changed
  })

  it('the submit comes within the window → nothing logged', async () => {
    const { controller, lines, userTypes } = setup()
    userTypes('hello')
    userTypes('\r')
    vi.advanceTimersByTime(100)
    controller.onPromptSubmitted(TOWER)
    await vi.advanceTimersByTimeAsync(NOTIFY_HOLD_SUBMIT_ENTER_GUARD_MS + 10)
    expect(lines.some(l => l.includes('draft stale?'))).toBe(false)
  })

  it('a Tower without hooks (osc / none) never has a submit hook → not checked', async () => {
    const { pm, lines, userTypes } = setup()
    pm.detection.set(TOWER, 'osc')
    userTypes('hello')
    userTypes('\r')
    await vi.advanceTimersByTimeAsync(NOTIFY_HOLD_SUBMIT_ENTER_GUARD_MS + 10)
    expect(lines.some(l => l.includes('draft stale?'))).toBe(false)
  })

  it('Enter during a turn is noted (claude may queue it): turn=active', async () => {
    const { pm, lines, userTypes } = setup()
    pm.turn = true
    userTypes('hello')
    userTypes('\r')
    await vi.advanceTimersByTimeAsync(NOTIFY_HOLD_SUBMIT_ENTER_GUARD_MS + 10)
    expect(lines.some(l => l.endsWith('cause=printable turn=active'))).toBe(true)
  })

  it('the PTY ends before the window closes → nothing logged', async () => {
    const { controller, lines, userTypes } = setup()
    userTypes('hello')
    userTypes('\r')
    controller.onPtyExit(TOWER)
    await vi.advanceTimersByTimeAsync(NOTIFY_HOLD_SUBMIT_ENTER_GUARD_MS + 10)
    expect(lines.some(l => l.includes('draft stale?'))).toBe(false)
  })
})

describe('T1088 task 3: ↑ / ↓ back to where the browsing began releases a held report', () => {
  it('the reported case: ↑ (a look at history) then ↓ back → the report goes out (held before T1088)', async () => {
    const s = setup()
    s.userTypes('\x1b[A')
    s.notify()
    await s.flush()
    expect(s.controller.count(TOWER)).toBe(1) // ↑ recalled history: really a draft
    s.userTypes('\x1b[B')
    expect(s.controller.hasDraft(TOWER)).toBe(false)
    await s.flush()
    expect(s.controller.count(TOWER)).toBe(0)
    expect(s.pm.writes).toContainEqual([TOWER, 'T9999 完成'])
    expect(s.lines.some(l => /^\[notify-hold\] draft cleared terminal=tower-01 cause=history draftAge=\d+s setBy=csi:A keys: csi:B×1$/.test(l))).toBe(true)
    expect(s.lines.some(l => /^\[notify-hold\] release terminal=tower-01 held=draft release=draft-cleared\(history\) /.test(l))).toBe(true)
  })

  it('during a turn (claude\'s ↑ may take a queued message) or with the turn unknown: ↑ ↓ stay a draft, as before', async () => {
    const s = setup()
    s.pm.turn = true
    s.userTypes('\x1b[A')
    s.notify()
    s.userTypes('\x1b[B')
    await s.flush()
    expect(s.controller.hasDraft(TOWER)).toBe(true)
    expect(s.controller.count(TOWER)).toBe(1)

    const u = setup()
    ;(u.pm as { isAgentTurnActive?: unknown }).isAgentTurnActive = undefined // an older PtyManager: unknown
    u.userTypes('\x1b[A')
    u.userTypes('\x1b[B')
    expect(u.controller.hasDraft(TOWER)).toBe(true)
  })

  it('↑, an edit, ↓ → still held (conservative, as before)', async () => {
    const s = setup()
    s.userTypes('\x1b[A')
    s.userTypes('x')
    s.notify()
    s.userTypes('\x1b[B')
    s.userTypes('\x1b[B')
    await s.flush()
    expect(s.controller.count(TOWER)).toBe(1)
  })
})

describe('T1088 task 4: the draft reminder after 90 s, with how the draft was judged', () => {
  it('90 s after the hold (not before), once; kind + age + waited, never the text', async () => {
    const s = setup()
    expect(NOTIFY_HOLD_DRAFT_REMIND_MS).toBe(90_000)
    s.userTypes(SECRET)
    vi.advanceTimersByTime(30_000)
    s.notify()
    await vi.advanceTimersByTimeAsync(NOTIFY_HOLD_DRAFT_REMIND_MS - NOTIFY_HOLD_ENTER_DELAY_MS - 1)
    expect(s.reminders).toEqual([])
    await vi.advanceTimersByTimeAsync(1)
    expect(s.reminders).toHaveLength(1)
    const event = s.reminders[0]
    expect(event).toMatchObject({ terminalId: TOWER, count: 1, reason: 'draft', draftCause: 'printable' })
    expect(event.waitedMs).toBeGreaterThanOrEqual(NOTIFY_HOLD_DRAFT_REMIND_MS - NOTIFY_HOLD_ENTER_DELAY_MS)
    expect(event.waitedMs).toBeLessThanOrEqual(NOTIFY_HOLD_DRAFT_REMIND_MS)
    expect(Math.round((event.draftAgeMs ?? 0) / 1000)).toBe(120)
    expect(Object.keys(event).sort()).toEqual(['count', 'draftAgeMs', 'draftCause', 'heldSince', 'reason', 'terminalId', 'waitedMs'])
    expect(JSON.stringify(event)).not.toContain('secret')
    expect(s.lines.some(l => /^\[notify-hold\] reminder terminal=tower-0123456789 reason=draft count=1 waited=\d+s draftCause=printable draftAge=120s$/.test(l))).toBe(true)
    await vi.advanceTimersByTimeAsync(60 * 60_000)
    expect(s.reminders).toHaveLength(1)
    expect(noText(s.lines)).toBe(true)
  })

  it('no reminder for a prompt hold (only `draft` has one)', async () => {
    const s = setup()
    s.pm.blocked.set(TOWER, { reason: 'permission' } as BlockedState)
    s.notify()
    await vi.advanceTimersByTimeAsync(10 * 60_000)
    expect(s.controller.count(TOWER)).toBe(1)
    expect(s.reminders).toEqual([])
  })
})

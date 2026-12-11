// @vitest-environment node
/**
 * T1125 / BUG-278 (U-210: A, D898; addenda D899 / D900 / D901): a contract-2 Tower's empty input box judged a draft
 * held Worker notifications until the user pressed Enter.
 *
 *   - 情境 1: text typed into the AskUserQuestion menu's own box (during the menu) is gone when the menu closes after
 *     Enter / Esc / a click → no draft; the menu closing right after text → kept (conservative)
 *   - 情境 2: claude's survey record is no longer dropped by a click / focus report; a full-width digit answers it;
 *     `single-key not answer … reason=…` says why a key did not
 *   - D899: the terminal's own writes (focus, mouse, reports) neither set nor clear a draft; counted for CHECKPOINT
 *   - D900 / D901: Backspace / Delete / Ctrl+U / Esc Esc back to empty → no draft, the held items go after 5 s
 *     without the user's input (any key restarts it, typing makes a draft again); Enter / Ctrl+C / hook / the two
 *     buttons as before
 *   - 「我沒在輸入」: one CHECKPOINT line, the draft goes, the items go; refused for a helper capability
 *
 * Fake timers only advance; no `vi.waitFor` (CLAUDE.md「Frontend unit tests」). notify-hold.test.ts is not changed.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('electron', () => {
  throw new Error('notify-hold must not import electron')
})

import {
  NOTIFY_HOLD_DRAFT_EMPTIED_QUIET_MS,
  NOTIFY_HOLD_ENTER_DELAY_MS,
  NOTIFY_HOLD_ESC_ESC_MS,
  NOTIFY_HOLD_QUIET_MS,
  NotifyHoldController,
  registerNotifyHoldHandlers,
  type NotifyHoldKeypress,
  type NotifyHoldPtyManager,
} from '../notify-hold'
import { registerPtyHandlers } from '../handlers/pty'
import type { HandlerContext } from '../remote/handler-registry'
import type { BlockedDetection, BlockedState } from '../terminal-blocked-state'
import type { NotifyHoldChangedEvent } from '../../src/types/notify-hold'
import { SINGLE_KEY_PROMPT_SETTLE_MS } from '../../src/lib/tower-input-draft'

const ESC = '\x1b'
const WORKER: HandlerContext = { windowId: null, connectionId: 'conn-w', helper: { terminalId: 'worker-1', role: 'worker', towerId: 'tower' } }
const TOWER_HELPER: HandlerContext = { windowId: null, connectionId: 'conn-t', helper: { terminalId: 'tower', role: 'tower' } }
const LOCAL: HandlerContext = { windowId: 'win-1' }

const RATING_SURVEY =
  `${ESC}[1CHow is Claude doing this session? (optional)      ` +
  `${ESC}[30;3H1${ESC}[m:${ESC}[1CBad    2${ESC}[m: Fine   3${ESC}[m: Good   0${ESC}[m: Dismiss        `

class FakeManager implements NotifyHoldPtyManager {
  alive = new Set<string>(['tower'])
  blocked = new Map<string, BlockedState>()
  detection = new Map<string, BlockedDetection>([['tower', 'hook']])
  role = new Map<string, string>([['tower', 'tower']])
  contract = new Map<string, number>([['tower', 2]])
  menu = new Set<string>()
  menuClose: { cause: string; at: number } | null = null
  turnActive = false
  writes: Array<[string, string]> = []
  isAlive(id: string): boolean { return this.alive.has(id) }
  getBlockedState(id: string): BlockedState | null { return this.blocked.get(id) ?? null }
  getBlockedDetection(id: string): BlockedDetection { return this.detection.get(id) ?? 'none' }
  writeWithResult(id: string, data: string) {
    this.writes.push([id, data])
    return { ok: true }
  }
  getTerminalRole(id: string): string | undefined { return this.role.get(id) }
  getTowerContract(id: string): number | undefined { return this.role.get(id) === 'tower' ? this.contract.get(id) : undefined }
  hasOpenQuestionMenu(id: string): boolean { return this.menu.has(id) }
  getLastQuestionMenuClose(): { cause: string; at: number } | null { return this.menuClose }
  isAgentTurnActive(): boolean { return this.turnActive }
  // what pty.ts calls on a user write (the hook reason is cleared by the user's input; the menu record stays)
  noteUserInput(id: string, data?: string): void {
    this.blocked.delete(id)
    if (data === ESC) this.closeMenu('user-esc')
  }
  noteMousePress(id: string): void { this.blocked.delete(id) }
  closeMenu(cause: string): void {
    if (this.menu.delete('tower')) this.menuClose = { cause, at: Date.now() }
  }
}

function setup() {
  const pm = new FakeManager()
  const lines: string[] = []
  const keypresses: NotifyHoldKeypress[] = []
  const changes: NotifyHoldChangedEvent[] = []
  const controller = new NotifyHoldController({
    getPtyManager: () => pm,
    emitKeypress: (payload) => { keypresses.push(payload); return true },
    emitChanged: (event) => { changes.push(event) },
    logger: { log: (m) => { lines.push(m) } },
    now: () => Date.now(),
  })
  const handlers = new Map<string, (ctx: HandlerContext, ...args: unknown[]) => unknown>()
  const register = (channel: string, handler: unknown) => { handlers.set(channel, handler as never) }
  registerPtyHandlers(register as never, { getPtyManager: () => pm as never, notifyHold: controller })
  registerNotifyHoldHandlers({ registerHandler: register as never, getNotifyHold: () => controller, logger: { log: (m) => { lines.push(m) } } })
  const userTypes = (data: string) => handlers.get('pty:write')!(LOCAL, 'tower', data)
  const output = (data: string) => controller.onPtyOutput('tower', data)
  /** A Worker's `bat-notify --submit` (its text, then its Enter). */
  const notify = () => {
    controller.interceptWrite(WORKER, 'tower', 'T0001 完成')
    controller.interceptKeypress(WORKER, { targetId: 'tower', key: 'Enter', code: 'Enter', keyCode: 13, source: 'T0001' })
  }
  const sent = () => pm.writes.filter(w => w[1] === 'T0001 完成').length
  return { pm, controller, lines, keypresses, changes, handlers, userTypes, output, notify, sent }
}

beforeEach(() => { vi.useFakeTimers() })
afterEach(() => { vi.useRealTimers() })

describe('情境 1: text typed into the AskUserQuestion menu', () => {
  function openMenu(s: ReturnType<typeof setup>) {
    s.pm.blocked.set('tower', { reason: 'question' } as BlockedState)
    s.pm.menu.add('tower')
  }

  it('IME text in the menu, Enter submits, the menu closes → no draft; the held report goes', async () => {
    const s = setup()
    openMenu(s)
    s.userTypes('你好嗎') // the menu's「Type something」box (several characters at once)
    expect(s.controller.hasDraft('tower')).toBe(true)
    expect(s.lines.some(l => l.includes('draft set') && l.includes('(during prompt)'))).toBe(true)
    s.userTypes('\r') // submits the menu answer (案 A: one key during the menu leaves the draft)
    s.notify()
    expect(s.changes.at(-1)?.reason).toBe('question') // the menu is still open
    s.pm.closeMenu('hook ask-user-question-done')
    s.output('claude goes on')
    expect(s.controller.hasDraft('tower')).toBe(false)
    expect(s.lines.some(l => /draft cleared terminal=tower cause=menu-closed .*menuClose=hook-ask-user-question-done/.test(l))).toBe(true)
    await vi.advanceTimersByTimeAsync(NOTIFY_HOLD_QUIET_MS + NOTIFY_HOLD_ENTER_DELAY_MS)
    expect(s.sent()).toBe(1)
    expect(s.keypresses).toHaveLength(1)
  })

  it('a click on an option submits it too', () => {
    const s = setup()
    openMenu(s)
    s.userTypes('abc')
    s.userTypes(`${ESC}[<0;10;5M`) // a left press (the terminal's own write + noteMousePress)
    s.pm.closeMenu('hook ask-user-question-done')
    s.output('x')
    expect(s.controller.hasDraft('tower')).toBe(false)
  })

  it('Esc closes the menu → no draft', () => {
    const s = setup()
    openMenu(s)
    s.userTypes('abc')
    s.userTypes(ESC) // FakeManager: a lone Esc closes the menu record (as the tracker)
    s.output('x')
    expect(s.controller.hasDraft('tower')).toBe(false)
  })

  it('the menu closed right after text (no Enter / Esc / click) → kept', () => {
    const s = setup()
    openMenu(s)
    s.userTypes('abc')
    s.pm.closeMenu('hook stop')
    s.output('x')
    expect(s.controller.hasDraft('tower')).toBe(true)
    expect(s.lines.some(l => l.includes('draft kept terminal=tower (menu closed: hook-stop; text was the last write in the menu)'))).toBe(true)
  })

  it('typing into the input box after the menu closed is a draft again', () => {
    const s = setup()
    openMenu(s)
    s.userTypes('abc')
    s.userTypes('\r')
    s.pm.closeMenu('hook ask-user-question-done')
    s.userTypes('new text') // the first write after the close: the menu's text goes, this one counts
    expect(s.controller.hasDraft('tower')).toBe(true)
    expect(s.lines.filter(l => l.includes('draft set terminal=tower')).length).toBe(2)
  })

  it('a draft typed before the menu stays after it (as T0940)', () => {
    const s = setup()
    s.userTypes('half typed')
    openMenu(s)
    s.userTypes('xyz')
    s.userTypes('\r')
    s.pm.closeMenu('hook ask-user-question-done')
    s.output('x')
    expect(s.controller.hasDraft('tower')).toBe(true)
  })
})

describe('情境 2 / D899: claude\'s survey and the terminal\'s own writes', () => {
  it('a click and focus reports between the survey and the key keep the record → no draft', () => {
    const s = setup()
    s.output(RATING_SURVEY)
    vi.advanceTimersByTime(SINGLE_KEY_PROMPT_SETTLE_MS)
    s.userTypes(`${ESC}[I`)
    s.userTypes(`${ESC}[<0;10;5M`)
    s.userTypes(`${ESC}[<0;10;5m`)
    s.userTypes('1')
    expect(s.controller.hasDraft('tower')).toBe(false)
    expect(s.lines).toContain('[notify-hold] single-key prompt answered terminal=tower legend=rating (no draft)')
  })

  it('a full-width digit from an IME answers it (claude reads it as NFKC)', () => {
    const s = setup()
    s.output(RATING_SURVEY)
    vi.advanceTimersByTime(SINGLE_KEY_PROMPT_SETTLE_MS)
    s.userTypes('２')
    expect(s.controller.hasDraft('tower')).toBe(false)
  })

  it('a key that does not answer it: one diagnostics line with the reason (never the key)', () => {
    const s = setup()
    s.output(RATING_SURVEY)
    s.userTypes('1') // too early
    expect(s.lines).toContain('[notify-hold] single-key not answer terminal=tower legend=rating reason=too-early')
    expect(s.controller.hasDraft('tower')).toBe(true)
  })

  it('a record a helper write dropped: the next key says `consumed-by=helper`', () => {
    const s = setup()
    s.output(RATING_SURVEY)
    vi.advanceTimersByTime(SINGLE_KEY_PROMPT_SETTLE_MS)
    s.controller.interceptWrite(WORKER, 'tower', 'T0001 完成')
    s.controller.cancel('tower')
    s.userTypes('1')
    expect(s.lines).toContain('[notify-hold] single-key not answer terminal=tower legend=rating reason=consumed-by=helper')
  })

  it.each([
    ['focus in / out', `${ESC}[I${ESC}[O`],
    ['a mouse press', `${ESC}[<0;3;4M`],
    ['a wheel report', `${ESC}[<64;3;4M`],
    ['a cursor position report', `${ESC}[5;7R`],
  ])('%s: no draft from an empty box, and a draft is not cleared', (_name, data) => {
    const s = setup()
    s.userTypes(data)
    expect(s.controller.hasDraft('tower')).toBe(false)
    s.userTypes('abc')
    s.userTypes(data)
    expect(s.controller.hasDraft('tower')).toBe(true)
  })

  it('↑ browsing (T1088) goes on across focus reports', () => {
    const s = setup()
    s.userTypes(`${ESC}[A`)
    s.userTypes(`${ESC}[O`)
    s.userTypes(`${ESC}[I`)
    s.userTypes(`${ESC}[B`)
    expect(s.controller.hasDraft('tower')).toBe(false)
  })
})

describe('D900 / D901: the input box emptied — 5 s without input before the held items go', () => {
  function heldByDraft(s: ReturnType<typeof setup>) {
    s.userTypes('ab')
    s.notify()
    expect(s.changes.at(-1)?.reason).toBe('draft')
  }

  it('Backspace to empty → still held; after 5 s quiet it goes, logged draft-emptied', async () => {
    const s = setup()
    heldByDraft(s)
    s.userTypes('\x7f')
    s.userTypes('\x7f')
    expect(s.controller.hasDraft('tower')).toBe(false)
    expect(s.lines.some(l => l.startsWith('[notify-hold] draft cleared terminal=tower cause=backspace'))).toBe(true)
    expect(s.changes.at(-1)).toMatchObject({ reason: 'draft', draft: { cause: 'backspace', emptiedRemainingMs: NOTIFY_HOLD_DRAFT_EMPTIED_QUIET_MS } })
    await vi.advanceTimersByTimeAsync(NOTIFY_HOLD_DRAFT_EMPTIED_QUIET_MS - 1)
    expect(s.sent()).toBe(0)
    await vi.advanceTimersByTimeAsync(1)
    expect(s.lines.some(l => /release terminal=tower held=draft release=draft-emptied\(backspace\) waited=5000/.test(l))).toBe(true)
    await vi.advanceTimersByTimeAsync(NOTIFY_HOLD_QUIET_MS + NOTIFY_HOLD_ENTER_DELAY_MS)
    expect(s.sent()).toBe(1)
  })

  it('a key at 3 s starts the 5 s again', async () => {
    const s = setup()
    heldByDraft(s)
    s.userTypes('\x7f\x7f')
    await vi.advanceTimersByTimeAsync(3_000)
    s.userTypes(`${ESC}[D`) // a key that types nothing
    await vi.advanceTimersByTimeAsync(NOTIFY_HOLD_DRAFT_EMPTIED_QUIET_MS - 1)
    expect(s.sent()).toBe(0)
    await vi.advanceTimersByTimeAsync(1 + NOTIFY_HOLD_QUIET_MS + NOTIFY_HOLD_ENTER_DELAY_MS)
    expect(s.sent()).toBe(1)
  })

  it('typing at 3 s is a draft again; nothing goes', async () => {
    const s = setup()
    heldByDraft(s)
    s.userTypes('\x7f\x7f')
    await vi.advanceTimersByTimeAsync(3_000)
    s.userTypes('c')
    expect(s.lines.some(l => /draft set terminal=tower cause=printable bytes=1 \(after emptied 3000ms\)/.test(l))).toBe(true)
    await vi.advanceTimersByTimeAsync(60_000)
    expect(s.sent()).toBe(0)
  })

  it.each([
    ['Ctrl+U', ['\x15'], 'kill-line'],
    ['← ← then Delete Delete', [`${ESC}[D`, `${ESC}[D`, `${ESC}[3~`, `${ESC}[3~`], 'delete'],
  ])('%s empties it too (cause %s)', async (_name, keys, cause) => {
    const s = setup()
    heldByDraft(s)
    for (const k of keys) s.userTypes(k)
    expect(s.controller.hasDraft('tower')).toBe(false)
    await vi.advanceTimersByTimeAsync(NOTIFY_HOLD_DRAFT_EMPTIED_QUIET_MS + NOTIFY_HOLD_QUIET_MS + NOTIFY_HOLD_ENTER_DELAY_MS)
    expect(s.sent()).toBe(1)
    expect(s.lines.some(l => l.includes(`release=draft-emptied(${cause})`))).toBe(true)
  })

  it('Esc Esc within 500 ms with the agent idle empties it; 800 ms apart does not', async () => {
    const s = setup()
    heldByDraft(s)
    s.userTypes(ESC)
    await vi.advanceTimersByTimeAsync(800)
    s.userTypes(ESC)
    expect(s.controller.hasDraft('tower')).toBe(true)
    await vi.advanceTimersByTimeAsync(NOTIFY_HOLD_ESC_ESC_MS)
    s.userTypes(ESC)
    expect(s.controller.hasDraft('tower')).toBe(false)
    expect(s.lines.some(l => l.startsWith('[notify-hold] draft cleared terminal=tower cause=esc-esc'))).toBe(true)
  })

  it('Esc Esc during a turn (Esc interrupts) or after `/` (a menu) is not trusted', () => {
    const s = setup()
    s.pm.turnActive = true
    s.userTypes('ab')
    s.userTypes(ESC)
    s.userTypes(ESC)
    expect(s.controller.hasDraft('tower')).toBe(true)
    const t = setup()
    t.userTypes('/co')
    t.userTypes(ESC)
    t.userTypes(ESC)
    expect(t.controller.hasDraft('tower')).toBe(true)
  })

  it.each([
    ['Enter', '\r'],
    ['Ctrl+C', '\x03'],
  ])('%s: the timing as before (1 s quiet)', async (_name, key) => {
    const s = setup()
    heldByDraft(s)
    s.userTypes(key)
    await vi.advanceTimersByTimeAsync(NOTIFY_HOLD_QUIET_MS + NOTIFY_HOLD_ENTER_DELAY_MS)
    expect(s.sent()).toBe(1)
  })

  it('user-prompt-submit: the timing as before', async () => {
    const s = setup()
    heldByDraft(s)
    await vi.advanceTimersByTimeAsync(3_000)
    s.controller.onPromptSubmitted('tower')
    await vi.advanceTimersByTimeAsync(NOTIFY_HOLD_QUIET_MS + NOTIFY_HOLD_ENTER_DELAY_MS)
    expect(s.sent()).toBe(1)
  })

  it('「立即送出」during the 5 s goes at once', async () => {
    const s = setup()
    heldByDraft(s)
    s.userTypes('\x7f\x7f')
    s.controller.sendNow('tower')
    await vi.advanceTimersByTimeAsync(NOTIFY_HOLD_ENTER_DELAY_MS)
    expect(s.sent()).toBe(1)
  })
})

describe('「我沒在輸入（回報誤判）」', () => {
  it('one CHECKPOINT line (categories / numbers only), the draft goes, the held items go at once', async () => {
    const s = setup()
    s.pm.blocked.set('tower', { reason: 'question' } as BlockedState)
    s.pm.menu.add('tower')
    s.userTypes('秘密的字') // never in a log line
    s.pm.blocked.delete('tower')
    await vi.advanceTimersByTimeAsync(2_000)
    s.userTypes(`${ESC}[I`)
    s.userTypes(`${ESC}[I`)
    s.pm.closeMenu('hook ask-user-question-done')
    s.notify()
    await vi.advanceTimersByTimeAsync(1_000)
    const released = s.handlers.get('terminal:notify-hold-report-false-draft')!(LOCAL, 'tower')
    expect(released).toBe(1)
    const line = s.lines.find(l => l.startsWith('[notify-hold] CHECKPOINT false-draft '))!
    expect(line).toMatch(/^\[notify-hold\] CHECKPOINT false-draft terminal=tower draftCause=printable draftAgeMs=3000 heldCount=1 heldForMs=1000 keysSinceDraft=focus×2 duringPrompt=yes lastPrompt=question@3000 lastMenuClose=hook-ask-user-question-done@1000$/)
    expect(s.lines.join('\n')).not.toContain('秘密')
    expect(s.controller.hasDraft('tower')).toBe(false)
    await vi.advanceTimersByTimeAsync(NOTIFY_HOLD_ENTER_DELAY_MS)
    expect(s.sent()).toBe(1)
  })

  it('no draft and nothing held: the line still goes (none / -1 / 0), nothing else happens', () => {
    const s = setup()
    expect(s.controller.reportFalseDraft('tower')).toBe(0)
    expect(s.lines).toContain('[notify-hold] CHECKPOINT false-draft terminal=tower draftCause=none draftAgeMs=-1 heldCount=0 heldForMs=0 keysSinceDraft=- duringPrompt=no lastPrompt=none lastMenuClose=none')
  })

  it('a prompt still holds the items (their Enter would answer it, BUG-196)', () => {
    const s = setup()
    s.userTypes('abc')
    s.notify()
    s.pm.blocked.set('tower', { reason: 'permission' } as BlockedState)
    s.controller.reportFalseDraft('tower')
    vi.advanceTimersByTime(10_000)
    expect(s.sent()).toBe(0)
  })

  it('a helper capability is refused (not a helper channel)', () => {
    const s = setup()
    s.userTypes('abc')
    s.notify()
    expect(s.handlers.get('terminal:notify-hold-report-false-draft')!(TOWER_HELPER, 'tower')).toBe(0)
    expect(s.lines).toContain('[notify-hold] terminal:notify-hold-report-false-draft refused: helper capability terminal=tower')
    expect(s.lines.some(l => l.includes('CHECKPOINT'))).toBe(false)
    expect(s.controller.hasDraft('tower')).toBe(true)
  })
})

describe('the windows\' event', () => {
  it('`draft` carries the kind and the age; not for other reasons, not for non-contract tabs', () => {
    const s = setup()
    s.userTypes('ab')
    vi.advanceTimersByTime(4_000)
    s.notify()
    expect(s.changes.at(-1)).toMatchObject({ reason: 'draft', draft: { cause: 'printable', ageMs: 4_000 } })
    const t = setup()
    t.pm.contract.set('tower', 1)
    t.userTypes('ab')
    t.controller.interceptWrite(WORKER, 'tower', 'x')
    expect(t.changes.every(e => e.reason === undefined && e.draft === undefined)).toBe(true)
  })
})

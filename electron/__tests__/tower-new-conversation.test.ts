// @vitest-environment node
/**
 * D1287: Tower auto new conversation (`electron/tower-new-conversation.ts` + `NotifyHoldController`
 * swap-hold / sendSystemLine extensions).
 *
 * Covers:
 *   - normal swap (waiting-turn -> 30m idle -> 60s countdown -> 5s quiet output -> /clear -> session id change -> /control-tower -> user-prompt-submit)
 *   - --now skips 30m idle & 30m cooldown
 *   - cancellation: countdown cancel, user typing (each pre-clear phase), new turn (Worker notify / bg task wake), PTY exit, server recovery, independent session id change
 *   - Review #1: user typing during /clear or before launch command (draft in input box) -> waits in `waiting-draft` past 1s atomic window while keeping Worker notifications held; sends launch command cleanly once draft clears + 1s quiet; atomic window prevents gluing during 250ms Enter window
 *   - Review #2: Worker notifications held in FIFO order until launch command's `onUserPromptSubmit`; if /clear succeeded but launch command fails (e.g. window disconnected / no-client), Worker notifications stay held (not bypassable by sendNow), user notified, and released only when Tower declares `--set-role tower`
 *   - Review #3: 5-second consecutive output silence required right before /clear; recent output cancels immediately
 *   - Review #4: 30s timeout without session id change -> stops & notifies; if session id changes later AND user did not type -> sends launch command; if user typed meanwhile -> does NOT send
 *   - eligibility rejections: setting off, non-contract-v2, Codex, Antigravity (including agy plugin `state: 'ok'`), no hooks, PTY not found, cooldown, headless no window
 *   - handler registration guards (helper capability / renderer channels)
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  NOTIFY_HOLD_ENTER_DELAY_MS,
  NOTIFY_HOLD_QUIET_MS,
  NotifyHoldController,
  type NotifyHoldKeypress,
  type NotifyHoldPtyManager,
} from '../notify-hold'
import {
  TOWER_CLEAR_COMMAND,
  TOWER_START_COMMAND,
  TowerNewConversationController,
  registerTowerNewConversationHandlers,
  type TowerNewConvPtyManager,
} from '../tower-new-conversation'
import {
  TOWER_NEW_CONV_CLEAR_TIMEOUT_MS,
  TOWER_NEW_CONV_COOLDOWN_MS,
  TOWER_NEW_CONV_COUNTDOWN_MS,
  TOWER_NEW_CONV_DRAFT_QUIET_MS,
  TOWER_NEW_CONV_IDLE_MS,
  TOWER_NEW_CONV_OUTPUT_QUIET_MS,
  TOWER_NEW_CONV_POST_CLEAR_DELAY_MS,
  type TowerNewConversationStatusEvent,
} from '../../src/types/tower-new-conversation'
import type { HooksStatus } from '../../src/lib/hooks-status'
import type { BlockedDetection, BlockedState } from '../terminal-blocked-state'
import type { HandlerContext } from '../remote/handler-registry'

interface TabState {
  alive: boolean
  role?: 'tower'
  towerContract?: number
  agentPreset?: string
  hooksStatus: HooksStatus | null
  turnActive: boolean
  sessionId: string | null
  lastUserInputAt: number | null
  lastOutputAt: number | null
  createdAt: number | null
  blocked: BlockedState | null
  blockedDetection: BlockedDetection
  questionMenuOpen: boolean
  writeOk: boolean
}

function makeHarness(overrides: Partial<TabState> = {}) {
  let clock = 10_000_000
  let enabled = true
  let canDeliver = true
  let emitKeypressOk = true

  const tab: TabState = {
    alive: true,
    role: 'tower',
    towerContract: 2,
    agentPreset: 'claude-cli',
    hooksStatus: { state: 'ok', origin: 'injected', set: 2 },
    turnActive: true,
    sessionId: '11111111-1111-1111-1111-111111111111',
    lastUserInputAt: clock - TOWER_NEW_CONV_IDLE_MS - 60_000, // already idle > 30 min by default
    lastOutputAt: clock - TOWER_NEW_CONV_OUTPUT_QUIET_MS - 1_000, // already quiet > 5 s by default
    createdAt: clock - TOWER_NEW_CONV_IDLE_MS - 120_000,
    blocked: null,
    blockedDetection: 'hook',
    questionMenuOpen: false,
    writeOk: true,
    ...overrides,
  }

  const writes: Array<{ id: string; data: string }> = []
  const keypresses: NotifyHoldKeypress[] = []
  const statusEvents: TowerNewConversationStatusEvent[] = []
  const logs: string[] = []

  const pm: NotifyHoldPtyManager & TowerNewConvPtyManager = {
    isAlive: id => id === 'tower-1' && tab.alive,
    getBlockedState: id => (id === 'tower-1' ? tab.blocked : null),
    getBlockedDetection: id => (id === 'tower-1' ? tab.blockedDetection : 'none'),
    writeWithResult: (id, data) => {
      if (id !== 'tower-1' || !tab.alive || !tab.writeOk) return { ok: false, reason: 'write-failed' }
      writes.push({ id, data })
      return { ok: true }
    },
    getTerminalRole: id => (id === 'tower-1' ? tab.role : undefined),
    getTowerContract: id => (id === 'tower-1' ? tab.towerContract : undefined),
    getAgentPreset: id => (id === 'tower-1' ? tab.agentPreset : undefined),
    getHooksStatus: id => (id === 'tower-1' ? tab.hooksStatus : null),
    isAgentTurnActive: id => id === 'tower-1' && tab.turnActive,
    getClaudeSessionId: id => (id === 'tower-1' ? tab.sessionId : null),
    getLastUserInputAt: id => (id === 'tower-1' ? tab.lastUserInputAt : null),
    getLastOutputAt: id => (id === 'tower-1' ? tab.lastOutputAt : null),
    getCreatedAt: id => (id === 'tower-1' ? tab.createdAt : null),
    hasOpenQuestionMenu: id => id === 'tower-1' && tab.questionMenuOpen,
  }

  // Track pending timers using vitest fake timers + deterministic clock
  const notifyHold = new NotifyHoldController({
    getPtyManager: () => pm,
    emitKeypress: (payload) => {
      if (!emitKeypressOk) return false
      keypresses.push(payload)
      // Simulate renderer delivering `\r` back to PTY synchronously on next microtask/timer tick
      setTimeout(() => {
        writes.push({ id: payload.targetId, data: '\r' })
        notifyHold.afterSubmitWrite(payload.targetId, '\r')
      }, 10)
      return true
    },
    logger: { log: msg => logs.push(msg) },
    now: () => clock,
    monotonicNow: () => clock,
    setTimer: (fn, ms) => setTimeout(() => { clock += 0; fn() }, ms),
    clearTimer: h => clearTimeout(h as ReturnType<typeof setTimeout>),
  })

  const controller = new TowerNewConversationController({
    getPtyManager: () => pm,
    getNotifyHold: () => notifyHold,
    isEnabled: () => enabled,
    emit: (_ch, payload) => { statusEvents.push(payload) },
    canDeliver: () => canDeliver,
    logger: { log: msg => logs.push(msg) },
    now: () => clock,
    setTimer: (fn, ms) => setTimeout(fn, ms),
    clearTimer: h => clearTimeout(h as ReturnType<typeof setTimeout>),
  })

  const advance = async (ms: number) => {
    const step = 100
    let left = ms
    while (left > 0) {
      const chunk = Math.min(step, left)
      clock += chunk
      left -= chunk
      await vi.advanceTimersByTimeAsync(chunk)
    }
  }

  const userTypes = (data: string) => {
    tab.lastUserInputAt = clock
    notifyHold.onUserInput('tower-1', data)
    controller.onUserInput('tower-1')
    if (!notifyHold.holdUserWrite('tower-1', data)) {
      writes.push({ id: 'tower-1', data })
    }
  }

  const workerNotifies = (workerId: string, text: string) => {
    const ctx: HandlerContext = {
      windowId: null,
      connectionId: `conn-${workerId}`,
      helper: { terminalId: workerId, role: 'worker', towerId: 'tower-1' },
    }
    const w = notifyHold.interceptWrite(ctx, 'tower-1', text)
    const k = notifyHold.interceptKeypress(ctx, {
      targetId: 'tower-1',
      key: 'Enter',
      code: 'Enter',
      keyCode: 13,
      source: workerId,
    })
    return { write: w, keypress: k }
  }

  return {
    tab,
    pm,
    notifyHold,
    controller,
    writes,
    keypresses,
    statusEvents,
    logs,
    advance,
    userTypes,
    workerNotifies,
    now: () => clock,
    setEnabled: (v: boolean) => { enabled = v },
    setCanDeliver: (v: boolean) => { canDeliver = v },
    setEmitKeypressOk: (v: boolean) => { emitKeypressOk = v },
  }
}

beforeEach(() => { vi.useFakeTimers() })
afterEach(() => { vi.useRealTimers() })

describe('TowerNewConversationController (D1287)', () => {
  it('normal swap: waits for turn -> waits 30m idle -> 60s countdown -> /clear -> session id change -> /control-tower -> user-prompt-submit', async () => {
    const h = makeHarness()
    // User typed 10 min ago → 20 min remaining
    h.tab.lastUserInputAt = h.now() - 10 * 60_000
    h.tab.turnActive = true

    const req = h.controller.request('tower-1', { now: false })
    expect(req).toEqual({ ok: true, terminalId: 'tower-1', now: false, phase: 'waiting-turn' })

    // Turn ends → enters waiting-idle (20 min left)
    h.tab.turnActive = false
    h.controller.onBlockedChange('tower-1')
    expect(h.controller.getPhase('tower-1')).toBe('waiting-idle')

    await h.advance(19 * 60_000)
    expect(h.controller.getPhase('tower-1')).toBe('waiting-idle')

    // Remaining 1 min elapses → enters 60s countdown
    await h.advance(60_000)
    expect(h.controller.getPhase('tower-1')).toBe('countdown')
    expect(h.statusEvents.at(-1)?.phase).toBe('countdown')

    // Countdown finishes → sends /clear + Enter
    await h.advance(TOWER_NEW_CONV_COUNTDOWN_MS + NOTIFY_HOLD_ENTER_DELAY_MS + 50)
    expect(h.controller.getPhase('tower-1')).toBe('clearing')
    expect(h.writes.map(w => w.data)).toEqual([TOWER_CLEAR_COMMAND, '\r'])
    expect(h.notifyHold.isSwapHeld('tower-1')).toBe(true)

    // Claude reports new session id via SessionStart
    h.tab.sessionId = '22222222-2222-2222-2222-222222222222'
    h.controller.onClaudeSessionChange('tower-1')
    await h.advance(TOWER_NEW_CONV_POST_CLEAR_DELAY_MS + NOTIFY_HOLD_ENTER_DELAY_MS + 50)

    expect(h.writes.map(w => w.data)).toEqual([TOWER_CLEAR_COMMAND, '\r', TOWER_START_COMMAND, '\r'])
    // Review #2: swapHold stays active until onUserPromptSubmit confirms launch command
    expect(h.notifyHold.isSwapHeld('tower-1')).toBe(true)

    h.controller.onUserPromptSubmit('tower-1')
    expect(h.notifyHold.isSwapHeld('tower-1')).toBe(false)
    expect(h.controller.getPhase('tower-1')).toBe(null)
    expect(h.statusEvents.at(-1)).toEqual({ terminalId: 'tower-1', phase: null })

    // Cooldown: another auto request within 30 min is refused; --now is allowed
    const cooldown = h.controller.request('tower-1', { now: false })
    expect(cooldown.ok).toBe(false)
    if (!cooldown.ok) expect(cooldown.code).toBe('COOLDOWN')

    const nowReq = h.controller.request('tower-1', { now: true })
    expect(nowReq).toEqual({ ok: true, terminalId: 'tower-1', now: true, phase: 'countdown' })
  })

  it('countdown cancel button cancels cleanly and sends nothing', async () => {
    const h = makeHarness({ turnActive: false })
    const req = h.controller.request('tower-1', { now: true })
    expect(req.ok).toBe(true)
    expect(h.controller.getPhase('tower-1')).toBe('countdown')
    expect(h.controller.list()).toHaveLength(1)

    await h.advance(20_000)
    expect(h.controller.cancel('tower-1')).toBe(true)
    expect(h.controller.getPhase('tower-1')).toBe(null)
    expect(h.controller.list()).toHaveLength(0)

    await h.advance(TOWER_NEW_CONV_COUNTDOWN_MS)
    expect(h.writes).toHaveLength(0)
  })

  it('user typing cancels during waiting-turn, waiting-idle, and countdown', async () => {
    const h = makeHarness({ turnActive: true })
    h.controller.request('tower-1', { now: true })
    h.userTypes('a')
    expect(h.controller.getPhase('tower-1')).toBe(null)

    h.tab.turnActive = false
    h.tab.lastUserInputAt = h.now() - 10 * 60_000
    h.controller.request('tower-1', { now: false })
    expect(h.controller.getPhase('tower-1')).toBe('waiting-idle')
    h.userTypes('b')
    expect(h.controller.getPhase('tower-1')).toBe(null)

    h.controller.request('tower-1', { now: true })
    expect(h.controller.getPhase('tower-1')).toBe('countdown')
    h.userTypes('c')
    expect(h.controller.getPhase('tower-1')).toBe(null)

    await h.advance(TOWER_NEW_CONV_COUNTDOWN_MS + 1000)
    expect(h.writes.some(w => w.data === TOWER_CLEAR_COMMAND)).toBe(false)
  })

  it('new turn cancels during waiting-turn (user-prompt-submit), waiting-idle, and countdown; calling turn itself does not', async () => {
    const h = makeHarness({ turnActive: true })
    h.controller.request('tower-1', { now: true })
    expect(h.controller.getPhase('tower-1')).toBe('waiting-turn')
    // Calling turn stays active on blockedChange → does NOT cancel
    h.controller.onBlockedChange('tower-1')
    expect(h.controller.getPhase('tower-1')).toBe('waiting-turn')
    // A new user-prompt-submit (Worker notify or bg task wake) cancels immediately
    h.controller.onUserPromptSubmit('tower-1')
    expect(h.controller.getPhase('tower-1')).toBe(null)

    // In countdown: new turn via onBlockedChange (isAgentTurnActive = true) cancels
    h.tab.turnActive = false
    h.controller.request('tower-1', { now: true })
    expect(h.controller.getPhase('tower-1')).toBe('countdown')
    h.tab.turnActive = true
    h.controller.onBlockedChange('tower-1')
    expect(h.controller.getPhase('tower-1')).toBe(null)
  })

  it('PTY exit, server recovery, or independent session id change cancels', () => {
    const h = makeHarness({ turnActive: false })
    h.controller.request('tower-1', { now: true })
    h.tab.sessionId = '99999999-9999-9999-9999-999999999999'
    h.controller.onClaudeSessionChange('tower-1')
    expect(h.controller.getPhase('tower-1')).toBe(null)

    h.controller.request('tower-1', { now: true })
    h.controller.onPtyExit('tower-1')
    expect(h.controller.getPhase('tower-1')).toBe(null)

    h.controller.request('tower-1', { now: true })
    h.controller.onServerRecovery()
    expect(h.controller.getPhase('tower-1')).toBe(null)
  })

  it('Review #3: recent PTY output (< 5s before /clear) cancels immediately without sending /clear', async () => {
    const h = makeHarness({ turnActive: false })
    h.controller.request('tower-1', { now: true })
    // Advance 58s, then simulate PTY output at t=58s (2s before countdown expires)
    await h.advance(TOWER_NEW_CONV_COUNTDOWN_MS - 2_000)
    h.tab.lastOutputAt = h.now()
    await h.advance(2_500)

    expect(h.controller.getPhase('tower-1')).toBe(null)
    expect(h.writes).toHaveLength(0)
    expect(h.logs.some(l => l.includes('reason=output-active'))).toBe(true)
  })

  it('Review #1: user draft during /clear waits in waiting-draft past 1s while holding Worker notifications, then sends /control-tower cleanly after draft clears', async () => {
    const h = makeHarness({ turnActive: false })
    h.controller.request('tower-1', { now: true })
    await h.advance(TOWER_NEW_CONV_COUNTDOWN_MS + NOTIFY_HOLD_ENTER_DELAY_MS + 50)
    expect(h.controller.getPhase('tower-1')).toBe('clearing')

    // User starts typing a draft while clearing!
    h.userTypes('hello')
    expect(h.notifyHold.hasDraft('tower-1')).toBe(true)

    // Worker notification arrives while swapping
    expect(h.workerNotifies('w1', 'W1 done').write).toEqual({ ok: true, held: true })

    // Session id changes → enters waiting-draft instead of gluing /control-tower onto "hello"
    h.tab.sessionId = '22222222-2222-2222-2222-222222222222'
    h.controller.onClaudeSessionChange('tower-1')
    await h.advance(TOWER_NEW_CONV_POST_CLEAR_DELAY_MS + 50)
    expect(h.controller.getPhase('tower-1')).toBe('waiting-draft')

    // Wait 15 seconds (well past 1s atomic window!) — still waiting, nothing glued, Worker notify still held
    await h.advance(15_000)
    expect(h.controller.getPhase('tower-1')).toBe('waiting-draft')
    expect(h.writes.some(w => w.data === TOWER_START_COMMAND)).toBe(false)
    expect(h.writes.some(w => w.data === 'W1 done')).toBe(false)
    expect(h.notifyHold.isSwapHeld('tower-1')).toBe(true)

    // User clears draft with Ctrl+C → after 1s quiet, /control-tower is sent cleanly!
    h.userTypes('\x03')
    expect(h.notifyHold.hasDraft('tower-1')).toBe(false)
    await h.advance(TOWER_NEW_CONV_DRAFT_QUIET_MS + NOTIFY_HOLD_ENTER_DELAY_MS + 50)
    expect(h.writes.some(w => w.data === TOWER_START_COMMAND)).toBe(true)

    // Confirm start submit → Worker notification flushes after quiet
    h.controller.onUserPromptSubmit('tower-1')
    await h.advance(NOTIFY_HOLD_QUIET_MS + NOTIFY_HOLD_ENTER_DELAY_MS + 50)
    const startIdx = h.writes.findIndex(w => w.data === TOWER_START_COMMAND)
    const w1Idx = h.writes.findIndex(w => w.data === 'W1 done')
    expect(startIdx).toBeGreaterThan(-1)
    expect(w1Idx).toBeGreaterThan(startIdx)
  })

  it('Review #1 (atomic window): user typing during the 250ms between /control-tower text and Enter is buffered and written AFTER Enter', async () => {
    const h = makeHarness({ turnActive: false })
    h.controller.request('tower-1', { now: true })
    await h.advance(TOWER_NEW_CONV_COUNTDOWN_MS + NOTIFY_HOLD_ENTER_DELAY_MS + 50)
    h.tab.sessionId = '22222222-2222-2222-2222-222222222222'
    h.controller.onClaudeSessionChange('tower-1')

    // Advance just past the 500ms settle so /control-tower text is written, BEFORE its Enter (250ms later)
    await h.advance(TOWER_NEW_CONV_POST_CLEAR_DELAY_MS + 100)
    expect(h.writes.map(w => w.data)).toEqual([TOWER_CLEAR_COMMAND, '\r', TOWER_START_COMMAND])

    // User types "xyz" right inside the 250ms window before Enter!
    h.userTypes('xyz')
    // Buffered — NOT glued onto /control-tower!
    expect(h.writes.map(w => w.data)).toEqual([TOWER_CLEAR_COMMAND, '\r', TOWER_START_COMMAND])

    // Enter arrives and closes the atomic window → "xyz" lands AFTER `\r`
    await h.advance(NOTIFY_HOLD_ENTER_DELAY_MS + 50)
    expect(h.writes.map(w => w.data)).toEqual([TOWER_CLEAR_COMMAND, '\r', TOWER_START_COMMAND, '\r', 'xyz'])
  })

  it('Review #2 (normal): holds multiple Worker notifications in FIFO order until launch command onUserPromptSubmit', async () => {
    const h = makeHarness({ turnActive: false })
    h.controller.request('tower-1', { now: true })
    await h.advance(TOWER_NEW_CONV_COUNTDOWN_MS + NOTIFY_HOLD_ENTER_DELAY_MS + 50)
    expect(h.controller.getPhase('tower-1')).toBe('clearing')

    // Two Workers report during the swap
    expect(h.workerNotifies('w1', 'T0001 DONE').write).toEqual({ ok: true, held: true })
    expect(h.workerNotifies('w2', 'T0002 DONE').write).toEqual({ ok: true, held: true })
    expect(h.notifyHold.count('tower-1')).toBe(2)

    // Session changes & /control-tower is sent
    h.tab.sessionId = '22222222-2222-2222-2222-222222222222'
    h.controller.onClaudeSessionChange('tower-1')
    await h.advance(TOWER_NEW_CONV_POST_CLEAR_DELAY_MS + NOTIFY_HOLD_ENTER_DELAY_MS + 50)

    // Even after waiting 5 seconds WITHOUT onUserPromptSubmit, Worker notifications are STILL held!
    await h.advance(5_000)
    expect(h.writes.some(w => w.data === 'T0001 DONE')).toBe(false)
    expect(h.notifyHold.count('tower-1')).toBe(2)

    // Claude confirms launch command via onUserPromptSubmit → notifications flush in FIFO order
    h.controller.onUserPromptSubmit('tower-1')
    await h.advance(NOTIFY_HOLD_QUIET_MS + 2 * (NOTIFY_HOLD_ENTER_DELAY_MS + 100) + 500)
    const texts = h.writes.map(w => w.data)
    expect(texts).toEqual([
      TOWER_CLEAR_COMMAND, '\r',
      TOWER_START_COMMAND, '\r',
      'T0001 DONE', '\r',
      'T0002 DONE', '\r',
    ])
  })

  it('Review #2 (failure after /clear): window disconnects before launch command -> keeps Worker notifications held & notifies user until Tower declares set-role', async () => {
    const h = makeHarness({ turnActive: false })
    h.controller.request('tower-1', { now: true })
    await h.advance(TOWER_NEW_CONV_COUNTDOWN_MS + NOTIFY_HOLD_ENTER_DELAY_MS + 50)
    expect(h.controller.getPhase('tower-1')).toBe('clearing')

    h.workerNotifies('w1', 'T0001 DONE')

    // Session changes, but window disconnected right before launch command!
    h.setCanDeliver(false)
    h.tab.sessionId = '22222222-2222-2222-2222-222222222222'
    h.controller.onClaudeSessionChange('tower-1')
    await h.advance(TOWER_NEW_CONV_POST_CLEAR_DELAY_MS + 50)

    expect(h.controller.getPhase('tower-1')).toBe('failed')
    expect(h.statusEvents.at(-1)).toMatchObject({ phase: 'failed', failReason: 'no-client', notifyHeld: true })
    // Worker notifications STAY held and cannot be skipped by sendNow
    expect(h.notifyHold.isSwapHeld('tower-1')).toBe(true)
    h.notifyHold.sendNow('tower-1')
    await h.advance(NOTIFY_HOLD_QUIET_MS + 500)
    expect(h.writes.some(w => w.data === 'T0001 DONE')).toBe(false)

    // User reconnects and manually starts Tower → CT runs --set-role tower
    h.setCanDeliver(true)
    h.controller.onTowerRoleDeclared('tower-1')
    expect(h.notifyHold.isSwapHeld('tower-1')).toBe(false)
    expect(h.controller.getPhase('tower-1')).toBe(null)

    await h.advance(NOTIFY_HOLD_QUIET_MS + NOTIFY_HOLD_ENTER_DELAY_MS + 100)
    expect(h.writes.some(w => w.data === 'T0001 DONE')).toBe(true)
  })

  it('Review #4: 30s timeout stops and notifies; late session id change WITHOUT user input sends launch command', async () => {
    const h = makeHarness({ turnActive: false })
    h.controller.request('tower-1', { now: true })
    await h.advance(TOWER_NEW_CONV_COUNTDOWN_MS + NOTIFY_HOLD_ENTER_DELAY_MS + 50)
    expect(h.controller.getPhase('tower-1')).toBe('clearing')

    // 30s passes without session id change → clear-timeout, does NOT send /control-tower
    await h.advance(TOWER_NEW_CONV_CLEAR_TIMEOUT_MS + 50)
    expect(h.controller.getPhase('tower-1')).toBe('clear-timeout')
    expect(h.statusEvents.at(-1)).toMatchObject({ phase: 'clear-timeout', failReason: 'clear-timeout' })
    expect(h.writes.map(w => w.data)).toEqual([TOWER_CLEAR_COMMAND, '\r'])
    expect(h.notifyHold.isSwapHeld('tower-1')).toBe(false)

    // 15s later (45s after /clear), session id FINALLY changes and user has NOT typed → sends /control-tower!
    await h.advance(15_000)
    h.tab.sessionId = '33333333-3333-3333-3333-333333333333'
    h.controller.onClaudeSessionChange('tower-1')
    expect(h.notifyHold.isSwapHeld('tower-1')).toBe(true)
    await h.advance(TOWER_NEW_CONV_POST_CLEAR_DELAY_MS + NOTIFY_HOLD_ENTER_DELAY_MS + 50)
    expect(h.writes.map(w => w.data)).toEqual([TOWER_CLEAR_COMMAND, '\r', TOWER_START_COMMAND, '\r'])

    h.controller.onUserPromptSubmit('tower-1')
    expect(h.notifyHold.isSwapHeld('tower-1')).toBe(false)
    expect(h.controller.getPhase('tower-1')).toBe(null)
  })

  it('Review #4 (user typed): late session id change AFTER user input does NOT send launch command', async () => {
    const h = makeHarness({ turnActive: false })
    h.controller.request('tower-1', { now: true })
    await h.advance(TOWER_NEW_CONV_COUNTDOWN_MS + NOTIFY_HOLD_ENTER_DELAY_MS + 50)
    await h.advance(TOWER_NEW_CONV_CLEAR_TIMEOUT_MS + 50)
    expect(h.controller.getPhase('tower-1')).toBe('clear-timeout')

    // User types during timeout → late watch ends
    h.userTypes('x')
    expect(h.controller.getPhase('tower-1')).toBe(null)

    // Later session id changes → nothing sent
    h.tab.sessionId = '33333333-3333-3333-3333-333333333333'
    h.controller.onClaudeSessionChange('tower-1')
    await h.advance(TOWER_NEW_CONV_POST_CLEAR_DELAY_MS + 1000)
    expect(h.writes.some(w => w.data === TOWER_START_COMMAND)).toBe(false)
  })

  it('refuses disabled setting, non-contract-v2, Codex, Antigravity (even with agy plugin ok), missing hooks, dead PTY, and no window', () => {
    const h = makeHarness({ turnActive: false })

    h.setEnabled(false)
    expect(h.controller.request('tower-1')).toMatchObject({ ok: false, code: 'DISABLED' })
    h.setEnabled(true)

    h.tab.towerContract = 1
    expect(h.controller.request('tower-1')).toMatchObject({ ok: false, code: 'UNSUPPORTED' })
    h.tab.towerContract = 2

    h.tab.role = undefined
    expect(h.controller.request('tower-1')).toMatchObject({ ok: false, code: 'UNSUPPORTED' })
    h.tab.role = 'tower'

    h.tab.agentPreset = 'codex-cli'
    expect(h.controller.request('tower-1')).toMatchObject({ ok: false, code: 'UNSUPPORTED' })

    // Antigravity with agy plugin hooks `state: 'ok', agent: 'antigravity'` must still be refused!
    h.tab.agentPreset = 'antigravity-cli'
    h.tab.hooksStatus = { state: 'ok', origin: 'plugin', set: 1, agent: 'antigravity' }
    expect(h.controller.request('tower-1')).toMatchObject({ ok: false, code: 'UNSUPPORTED' })

    h.tab.agentPreset = 'claude-cli'
    h.tab.hooksStatus = { state: 'none', reason: 'no-report' }
    expect(h.controller.request('tower-1')).toMatchObject({ ok: false, code: 'UNSUPPORTED' })

    h.tab.hooksStatus = { state: 'ok', origin: 'injected', set: 2 }
    h.setCanDeliver(false)
    expect(h.controller.request('tower-1')).toMatchObject({ ok: false, code: 'NO_CLIENT' })
    h.setCanDeliver(true)

    h.tab.alive = false
    expect(h.controller.request('tower-1')).toMatchObject({ ok: false, code: 'NOT_FOUND' })
  })

  it('headless: window disconnects between request and countdown end -> stops before /clear without leaving cleared tab', async () => {
    const h = makeHarness({ turnActive: false })
    expect(h.controller.request('tower-1', { now: true }).ok).toBe(true)
    h.setCanDeliver(false)
    await h.advance(TOWER_NEW_CONV_COUNTDOWN_MS + 100)
    expect(h.writes).toHaveLength(0)
    expect(h.controller.getPhase('tower-1')).toBe('failed')
    expect(h.statusEvents.at(-1)).toMatchObject({ phase: 'failed', failReason: 'no-client' })
    expect(h.notifyHold.isSwapHeld('tower-1')).toBe(false)
  })

  it('registerTowerNewConversationHandlers enforces tower helper identity and blocks helper access to renderer channels', () => {
    const h = makeHarness({ turnActive: false })
    const handlers = new Map<string, (ctx: HandlerContext, ...args: unknown[]) => unknown>()
    registerTowerNewConversationHandlers({
      registerHandler: (ch, fn) => { handlers.set(ch, fn) },
      getController: () => h.controller,
      logger: { log: () => {} },
    })

    const towerCtx: HandlerContext = { windowId: null, helper: { terminalId: 'tower-1', role: 'tower' } }
    const workerCtx: HandlerContext = { windowId: null, helper: { terminalId: 'w1', role: 'worker', towerId: 'tower-1' } }
    const windowCtx: HandlerContext = { windowId: 'win-1' }

    // Worker refused on terminal:new-conversation
    expect(handlers.get('terminal:new-conversation')!(workerCtx, {})).toMatchObject({ ok: false, code: 'UNSUPPORTED' })
    // Extra keys / text refused
    expect(handlers.get('terminal:new-conversation')!(towerCtx, { text: '/clear' })).toMatchObject({ ok: false, code: 'INVALID_ARGS' })
    // Valid tower request schedules on caller's own tab
    expect(handlers.get('terminal:new-conversation')!(towerCtx, { now: true })).toEqual({ ok: true, terminalId: 'tower-1', now: true, phase: 'countdown' })
    // Helper refused on renderer list / cancel
    expect(handlers.get('terminal:new-conversation-list')!(towerCtx)).toEqual([])
    expect(handlers.get('terminal:new-conversation-cancel')!(towerCtx, 'tower-1')).toBe(false)
    // Window allowed on list / cancel
    expect(handlers.get('terminal:new-conversation-list')!(windowCtx)).toHaveLength(1)
    expect(handlers.get('terminal:new-conversation-cancel')!(windowCtx, 'tower-1')).toBe(true)
  })
})

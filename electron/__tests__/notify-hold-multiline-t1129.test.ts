// @vitest-environment node
/**
 * T1129 (U-217：A): the Inbox's「送出勾選」sends the checked rows' lines as ONE multi-line message. On the host it is
 * one queue item with one Enter, written as a bracketed paste (`ESC[200~` + lines joined with `\r` + `ESC[201~`) —
 * only while the Tower's program turned bracketed paste on (DECSET 2004, `BracketedPasteTracker`). Otherwise it is
 * refused (`multiline-unsupported`; `invalid` on the wire) and the window sends the lines one by one; one already held
 * when the mode went off is split into one-line answers. Hold / Esc rules are the strictest line's; duplicates are
 * judged per line. One-line answers are unchanged (the other notify-hold tests pin them).
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('electron', () => {
  throw new Error('notify-hold must not import electron')
})
vi.mock('../remote/remote-logger', () => ({
  mirrorToBatScripts: () => {},
  pickWhitelistedEnv: () => ({}),
}))

import {
  BRACKETED_PASTE_END,
  BRACKETED_PASTE_START,
  BracketedPasteTracker,
  NOTIFY_HOLD_ENTER_DELAY_MS,
  NOTIFY_HOLD_MAX_PER_TARGET,
  NOTIFY_HOLD_QUIET_MS,
  NotifyHoldController,
  lastBracketedPasteMode,
  menuEscDecisionForLines,
  registerTowerInboxAnswerHandler,
  type NotifyHoldKeypress,
  type NotifyHoldPtyManager,
} from '../notify-hold'
import type { HandlerContext } from '../remote/handler-registry'
import type { BlockedDetection, BlockedState } from '../terminal-blocked-state'
import type { InboxMenuInfo } from '../../src/lib/tower-inbox'

const ESC = '\x1b'
const NOW = Date.parse('2026-12-13T15:00:00+08:00')
const OPENED_AT = '2026-12-13T14:59:50+08:00'
const L1 = 'U-1：A'
const L2 = 'U-2：B'
const L3 = 'A-3：完成'
const MESSAGE = `${L1}\n${L2}`
const PASTE = `${BRACKETED_PASTE_START}${L1}\r${L2}${BRACKETED_PASTE_END}`

class FakeManager implements NotifyHoldPtyManager {
  alive = new Set<string>(['tower'])
  blocked = new Map<string, BlockedState>()
  menus = new Map<string, number>()
  turn = new Set<string>()
  paste: boolean | null = true
  role = new Map<string, string>([['tower', 'tower']])
  contract = new Map<string, number>([['tower', 2]])
  writes: Array<[string, string]> = []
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
  closeQuestionMenu(id: string): boolean {
    const had = this.menus.delete(id)
    if (this.blocked.get(id)?.reason === 'question') {
      this.blocked.delete(id)
      return true
    }
    return had
  }
  getLastOutputAt(): number | null { return null }
  isAgentTurnActive(id: string): boolean { return this.turn.has(id) }
  isBracketedPasteOn(): boolean | null { return this.paste }
}

function setup(pm = new FakeManager()) {
  const lines: string[] = []
  const keypresses: NotifyHoldKeypress[] = []
  const controller = new NotifyHoldController({
    getPtyManager: () => pm,
    emitKeypress: (payload) => { keypresses.push(payload); return true },
    logger: { log: (m) => { lines.push(m) } },
    now: () => Date.now(),
  })
  const menu = () => {
    pm.blocked.set('tower', { reason: 'question', since: Date.now(), event: 'ask-user-question' })
    pm.menus.set('tower', Date.now())
    controller.onBlockedChange('tower')
  }
  const escs = () => pm.writes.filter(([, d]) => d === ESC).length
  const texts = () => pm.writes.filter(([, d]) => d !== ESC).map(([, d]) => d)
  /** The window's `{ submit: true }` Enter for each keypress (closes the atomic window). */
  const enterAll = () => { for (let i = 0; i < keypresses.length; i++) controller.afterSubmitWrite?.('tower', '\r') }
  const settle = async (rounds = 1) => {
    for (let i = 0; i < rounds; i++) {
      await vi.advanceTimersByTimeAsync(NOTIFY_HOLD_QUIET_MS + NOTIFY_HOLD_ENTER_DELAY_MS + 10)
      controller.afterSubmitWrite?.('tower', '\r')
      await vi.advanceTimersByTimeAsync(NOTIFY_HOLD_ENTER_DELAY_MS + 10)
    }
  }
  return { pm, controller, lines, keypresses, menu, escs, texts, enterAll, settle }
}

beforeEach(() => {
  vi.useFakeTimers()
  vi.setSystemTime(NOW)
})
afterEach(() => { vi.useRealTimers() })

describe('BracketedPasteTracker (DECSET / DECRST 2004, read only)', () => {
  it('the last mode set wins; unknown until one is seen', () => {
    const tracker = new BracketedPasteTracker()
    expect(tracker.get('t')).toBeNull()
    tracker.scan('t', 'hello')
    expect(tracker.get('t')).toBeNull()
    tracker.scan('t', '\x1b[?2004h prompt')
    expect(tracker.get('t')).toBe(true)
    tracker.scan('t', 'x\x1b[?2004l')
    expect(tracker.get('t')).toBe(false)
    tracker.scan('t', '\x1b[?1004;2004h')
    expect(tracker.get('t')).toBe(true)
    tracker.scan('t', '\x1bc')
    expect(tracker.get('t')).toBe(false)
  })

  it('claude 2.1.331 as measured on Windows ConPTY: on at start, off around the trust dialog, on again', () => {
    expect(lastBracketedPasteMode('\x1b[?9001h\x1b[?1004h\x1b[?25h\x1b[?2004h\x1b[?2031h')).toBe(true)
    expect(lastBracketedPasteMode('\x1b[?2031l\x1b[?2004l\x1b[?1016l')).toBe(false)
    expect(lastBracketedPasteMode('\x1b[?1049h\x1b[?25l')).toBeNull()
    expect(lastBracketedPasteMode('\x1b[?20045h')).toBeNull() // another mode
  })

  it('a sequence split between two chunks is joined; other modes and other ids are left alone', () => {
    const tracker = new BracketedPasteTracker()
    tracker.scan('t', 'out\x1b[?20')
    expect(tracker.get('t')).toBeNull()
    tracker.scan('t', '04h')
    expect(tracker.get('t')).toBe(true)
    tracker.scan('t', '\x1b')
    tracker.scan('t', '[?2004l')
    expect(tracker.get('t')).toBe(false)
    tracker.scan('t', '\x1b[?25h\x1b[31m')
    expect(tracker.get('t')).toBe(false)
    expect(tracker.get('other')).toBeNull()
    tracker.forget('t')
    expect(tracker.get('t')).toBeNull()
  })
})

describe('a multi-line answer is one queue item with one Enter', () => {
  it('bracketed paste on, nothing holds: written as ONE paste (lines joined with \\r), then ONE Enter', async () => {
    const s = setup()
    expect(s.controller.enqueueAnswer('tower', MESSAGE)).toMatchObject({ ok: true, held: false })
    await s.settle()
    expect(s.texts()).toEqual([PASTE])
    expect(s.keypresses).toEqual([expect.objectContaining({ source: 'answer', userInput: true })])
    expect(s.lines.some(l => l.includes('lines=2') && !l.includes(L1))).toBe(true)
    expect(s.lines.join('\n')).not.toContain('U-1：A') // 🔴 never the text
  })

  it('bracketed paste off / unknown: refused (the window sends the lines one by one), nothing written', () => {
    for (const mode of [false, null]) {
      const pm = new FakeManager()
      pm.paste = mode
      const s = setup(pm)
      expect(s.controller.enqueueAnswer('tower', MESSAGE)).toEqual({ ok: false, reason: 'multiline-unsupported' })
      expect(s.controller.list('tower')).toEqual([])
      expect(pm.writes).toEqual([])
    }
  })

  it('a host without the mode reader (absent) refuses it too; a one-line answer is unaffected', async () => {
    const pm = new FakeManager()
    ;(pm as { isBracketedPasteOn?: unknown }).isBracketedPasteOn = undefined
    const s = setup(pm)
    expect(s.controller.enqueueAnswer('tower', MESSAGE)).toEqual({ ok: false, reason: 'multiline-unsupported' })
    expect(s.controller.enqueueAnswer('tower', L1)).toMatchObject({ ok: true })
    await s.settle()
    expect(s.texts()).toEqual([L1])
  })

  it('a draft holds it like a one-line answer; it counts as one item (one 📨 entry)', async () => {
    const s = setup()
    s.controller.onUserInput('tower', 'abc') // the user's draft
    expect(s.controller.enqueueAnswer('tower', MESSAGE)).toMatchObject({ ok: true, held: true })
    expect(s.controller.list('tower')[0].items).toHaveLength(1)
    expect(s.controller.list('tower')[0]).toMatchObject({ reason: 'draft' })
    s.controller.onUserInput('tower', '\r') // the user's own Enter sends the draft
    await s.settle(2)
    expect(s.texts()).toEqual([PASTE])
    expect(s.keypresses).toHaveLength(1)
  })

  it('invalid messages are refused before anything else (a bad line, a \\r, an empty line, > 20 lines)', () => {
    const s = setup()
    for (const bad of [`${L1}\nhello`, `${L1}\r\n${L2}`, `${L1}\n`, Array.from({ length: 21 }, (_, i) => `U-${i + 1}：A`).join('\n')]) {
      expect(s.controller.enqueueAnswer('tower', bad)).toEqual({ ok: false, reason: 'invalid' })
    }
    expect(s.pm.writes).toEqual([])
  })

  it('the per-tab limit counts the message once', () => {
    const s = setup()
    s.controller.onUserInput('tower', 'abc')
    for (let i = 0; i < NOTIFY_HOLD_MAX_PER_TARGET - 1; i++) s.controller.enqueueAnswer('tower', `A-${10 + i}：完成`)
    expect(s.controller.enqueueAnswer('tower', MESSAGE)).toMatchObject({ ok: true, held: true })
    expect(s.controller.list('tower')[0].items).toHaveLength(NOTIFY_HOLD_MAX_PER_TARGET)
  })
})

describe('the mode went off while it waited: split into one-line answers in its place', () => {
  it('each line then goes with its own Enter, in order; the first keeps the holdId', async () => {
    const s = setup()
    s.controller.onUserInput('tower', 'abc')
    const result = s.controller.enqueueAnswer('tower', `${MESSAGE}\n${L3}`)
    expect(result).toMatchObject({ ok: true, held: true })
    const holdId = (result as { holdId: string }).holdId
    s.pm.paste = false // claude exited / turned it off
    s.controller.onUserInput('tower', '\r')
    await s.settle(4)
    expect(s.texts()).toEqual([L1, L2, L3])
    expect(s.texts().some(t => t.includes('\n') || t.includes('\r'))).toBe(false) // 🔴 never a raw line break
    expect(s.keypresses).toHaveLength(3)
    expect(s.lines.some(l => l.includes(`answer split terminal=tower holdId=${holdId} lines=3`))).toBe(true)
  })
})

describe('duplicates are judged per line', () => {
  it('a message whose every line already waits → a duplicate (the waiting item)', () => {
    const s = setup()
    s.controller.onUserInput('tower', 'abc')
    const first = s.controller.enqueueAnswer('tower', MESSAGE) as { holdId: string }
    expect(s.controller.enqueueAnswer('tower', MESSAGE)).toEqual({ ok: true, held: true, holdId: first.holdId })
    expect(s.controller.enqueueAnswer('tower', L2)).toEqual({ ok: true, held: true, holdId: first.holdId }) // a line of it
    expect(s.controller.list('tower')[0].items).toHaveLength(1)
  })

  it('lines already waiting are dropped from a new message; one line left goes as a one-line answer', async () => {
    const s = setup()
    s.controller.onUserInput('tower', 'abc')
    s.controller.enqueueAnswer('tower', L1)
    expect(s.controller.enqueueAnswer('tower', MESSAGE)).toMatchObject({ ok: true, held: true })
    expect(s.controller.list('tower')[0].items).toHaveLength(2)
    expect(s.lines.some(l => l.includes('answer duplicate lines terminal=tower dropped=1 kept=1'))).toBe(true)
    s.controller.onUserInput('tower', '\r')
    await s.settle(3)
    expect(s.texts()).toEqual([L1, L2]) // no paste: the remaining one line went as a one-line answer
  })
})

describe('menu rules: the strictest line holds the whole message', () => {
  const MENU: InboxMenuInfo = { ids: ['U-1', 'U-2'], openedAt: OPENED_AT }

  it('menuEscDecisionForLines: one line = as before; several lines need every line to get `esc`', () => {
    const record = NOW
    expect(menuEscDecisionForLines({ menu: MENU, text: L1, heldAt: NOW }, record, null)).toEqual({ decision: 'esc', freshEsc: false })
    expect(menuEscDecisionForLines({ menu: MENU, text: L3, heldAt: NOW }, record, null).decision).toBe('not-in-menu')
    expect(menuEscDecisionForLines({ menu: MENU, text: MESSAGE, lines: [L1, L2], heldAt: NOW }, record, null).decision).toBe('esc')
    expect(menuEscDecisionForLines({ menu: MENU, text: `${L1}\n${L3}`, lines: [L1, L3], heldAt: NOW }, record, null).decision).toBe('not-in-menu')
    expect(menuEscDecisionForLines({ menu: undefined, text: `${L1}\n${L3}`, lines: [L1, L3], heldAt: NOW }, record, null).decision).toBe('esc') // T0965
    expect(menuEscDecisionForLines({ menu: null, text: MESSAGE, lines: [L1, L2], heldAt: NOW }, record, null).decision).toBe('no-menu-open')
    // T1126 (a): a fresh line the menu record names counts as `esc` for that line only
    expect(menuEscDecisionForLines({ menu: null, text: MESSAGE, lines: [L1, L2], fresh: ['U-1', 'U-2'], heldAt: NOW, freshAgeMs: 1_000 }, NOW + 2_000, { ids: ['U-1', 'U-2'] } as never))
      .toEqual({ decision: 'esc', freshEsc: true })
    expect(menuEscDecisionForLines({ menu: null, text: MESSAGE, lines: [L1, L2], fresh: ['U-1'], heldAt: NOW, freshAgeMs: 1_000 }, NOW + 2_000, { ids: ['U-1'] } as never).decision)
      .toBe('no-menu-open')
  })

  it('every line answers the open menu → one Esc, the redraw, then the one paste', async () => {
    const s = setup()
    s.menu()
    expect(s.controller.enqueueAnswer('tower', MESSAGE, { menu: MENU })).toMatchObject({ held: true })
    await vi.advanceTimersByTimeAsync(10)
    s.controller.onBlockedChange('tower')
    expect(s.escs()).toBe(1)
    s.controller.onPtyOutput('tower', 'redraw')
    await s.settle()
    expect(s.texts()).toEqual([PASTE])
    expect(s.escs()).toBe(1)
  })

  it('one line is not in the menu (an A-n) → no Esc: the whole message waits for the menu to close', async () => {
    const s = setup()
    s.menu()
    expect(s.controller.enqueueAnswer('tower', `${L1}\n${L3}`, { menu: MENU })).toMatchObject({ held: true })
    await vi.advanceTimersByTimeAsync(10_000)
    s.controller.onBlockedChange('tower')
    expect(s.escs()).toBe(0)
    expect(s.texts()).toEqual([])
    expect(s.lines.some(l => l.includes('menu esc skipped') && l.includes('not-in-menu'))).toBe(true)
    s.pm.blocked.delete('tower') // the user answered the menu in the tab
    s.pm.menus.delete('tower')
    s.controller.onBlockedChange('tower')
    await s.settle()
    expect(s.texts()).toEqual([`${BRACKETED_PASTE_START}${L1}\r${L3}${BRACKETED_PASTE_END}`])
  })

  it('menu about to open (T1021): any line in `menu_open` during the turn holds the whole message', async () => {
    const s = setup()
    s.pm.turn.add('tower')
    expect(s.controller.enqueueAnswer('tower', `${L3}\n${L1}`, { menu: { ids: ['U-1'], openedAt: OPENED_AT } })).toMatchObject({ held: true })
    expect(s.controller.list('tower')[0]).toMatchObject({ reason: 'question' })
    s.pm.turn.delete('tower') // the turn ends without a menu → as before
    s.controller.onBlockedChange('tower')
    await s.settle()
    expect(s.texts()).toEqual([`${BRACKETED_PASTE_START}${L3}\r${L1}${BRACKETED_PASTE_END}`])
  })

  it('T1126 (b): every U-n of a sent message counts as answered', async () => {
    const s = setup()
    s.controller.enqueueAnswer('tower', MESSAGE)
    await s.settle()
    expect(s.texts()).toEqual([PASTE])
    // a menu for U-1 / U-2 opens after it: both answered → BAT's one Esc (never the answer again)
    s.pm.blocked.set('tower', { reason: 'question', since: Date.now(), event: 'ask-user-question' })
    s.pm.menus.set('tower', Date.now())
    ;(s.pm as unknown as { getQuestionMenuIds: () => unknown }).getQuestionMenuIds = () => ({ ids: ['U-1', 'U-2'] })
    s.controller.onBlockedChange('tower')
    await vi.advanceTimersByTimeAsync(3_000)
    s.controller.onBlockedChange('tower')
    expect(s.escs()).toBe(1)
    expect(s.texts()).toEqual([PASTE])
  })
})

describe('tower-inbox:answer with a multi-line text', () => {
  function handler(pm = new FakeManager()) {
    const s = setup(pm)
    let fn: ((ctx: HandlerContext, raw?: unknown) => unknown) | null = null
    registerTowerInboxAnswerHandler({
      registerHandler: (_channel, h) => { fn = h },
      getNotifyHold: () => s.controller,
      logger: { log: (m) => { s.lines.push(m) } },
    })
    const window: HandlerContext = { windowId: 'w-1', connectionId: null }
    return { s, call: (raw: unknown, ctx: HandlerContext = window) => fn!(ctx, raw) }
  }

  it('accepted (one item) while bracketed paste is on; logs ids and the line count, never the text', () => {
    const { s, call } = handler()
    expect(call({ terminalId: 'tower', text: MESSAGE })).toMatchObject({ ok: true })
    const line = s.lines.find(l => l.startsWith('[tower-inbox] answer terminal=tower'))
    expect(line).toContain('id=U-1 ids=2 lines=2')
    expect(s.lines.join('\n')).not.toContain('U-2：B')
  })

  it('bracketed paste off → `invalid` on the wire (a bat-server before T1129 answers the same) — the window falls back', () => {
    const pm = new FakeManager()
    pm.paste = false
    const { s, call } = handler(pm)
    expect(call({ terminalId: 'tower', text: MESSAGE })).toEqual({ ok: false, reason: 'invalid' })
    expect(s.lines.some(l => l.includes('multiline-unsupported'))).toBe(true)
  })

  it('🔴 a helper capability is still refused', () => {
    const { call } = handler()
    const helper: HandlerContext = { windowId: null, connectionId: 'c', helper: { terminalId: 'w', role: 'worker', towerId: 'tower' } }
    expect(call({ terminalId: 'tower', text: MESSAGE }, helper)).toEqual({ ok: false, reason: 'FORBIDDEN' })
  })
})

describe('draft detection is not fooled by the multi-line paste', () => {
  it('BAT writes the paste itself (not user input): no draft; the window\'s submit Enter leaves none; a Worker notification then passes', async () => {
    const s = setup()
    s.controller.enqueueAnswer('tower', MESSAGE)
    await vi.advanceTimersByTimeAsync(NOTIFY_HOLD_QUIET_MS + NOTIFY_HOLD_ENTER_DELAY_MS + 10)
    expect(s.texts()).toEqual([PASTE])
    expect(s.keypresses).toHaveLength(1)
    // the window writes the answer's Enter `{ submit: true }` — user input (electron/handlers/pty.ts) + the atomic close
    s.controller.onUserInput('tower', '\r')
    s.controller.afterSubmitWrite('tower', '\r')
    s.controller.onPromptSubmitted('tower')
    await vi.advanceTimersByTimeAsync(NOTIFY_HOLD_ENTER_DELAY_MS + 10)
    const worker: HandlerContext = { windowId: null, connectionId: 'conn-w', helper: { terminalId: 'worker-1', role: 'worker', towerId: 'tower' } }
    expect(s.controller.interceptWrite(worker, 'tower', 'T0001 完成')).toEqual({ ok: true }) // written at once (no draft)
  })
})

describe('source guard: PtyManager reads the mode from every output path', () => {
  it('enqueuePtyOutput and the replay scan it; an ended PTY forgets it', async () => {
    const fs = await import('node:fs')
    const path = await import('node:path')
    const src = fs.readFileSync(path.join(__dirname, '..', 'pty-manager.ts'), 'utf8')
    expect(src).toMatch(/private enqueuePtyOutput\(id: string, data: string\) \{\n\s+this\.lastOutputAt\.set\(id, Date\.now\(\)\)\n\s+this\.bracketedPaste\.scan\(id, data\)/)
    expect(src).toContain('if (this.instances.has(id)) this.bracketedPaste.scan(id, data)')
    expect(src).toContain('this.bracketedPaste.forget(id) // T1129')
    expect(src).toContain('isBracketedPasteOn(id: string): boolean | null {')
  })
})

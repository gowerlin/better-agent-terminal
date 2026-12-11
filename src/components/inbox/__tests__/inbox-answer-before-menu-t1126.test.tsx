/**
 * T1126 / BUG-279: the「待辦」(Inbox) tab tells the host how long it has seen a question (a duration) and whether it has
 * options — only for a Tower tab in a turn (attention `busy`) and only for questions CT's `menu_open` does not hold;
 * anything else goes exactly as T0968 (no extra argument). The hint「選單即將打開，回答會先保留」shows where the host
 * says it would hold an answer now (`menuHintWithQuestions` → `fresh`).
 */
import { act } from 'react'
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render } from '@testing-library/react'
import i18n from '../../../i18n'
import en from '../../../locales/en.json'
import zhTW from '../../../locales/zh-TW.json'
import zhCN from '../../../locales/zh-CN.json'
import { InboxPanel } from '../../InboxPanel'
import { workspaceStore } from '../../../stores/workspace-store'
import { applyTowerContract, resetTowerContractStore } from '../../../stores/tower-contract-store'
import { resetNotifyHoldStore } from '../../../stores/notify-hold-store'
import { resetTerminalAttention, setTerminalAttention } from '../../../stores/terminal-attention-store'
import { EMPTY_INBOX_FILES, resetInboxStore, setInboxFiles, type InboxFiles } from '../../../stores/inbox-store'
import { resetDirWatches } from '../../../stores/ct-dir-watch'
import { parseTowerState, parseTowerStateInbox } from '../../../lib/ct-tower-overview'
import { awaitingFirstSeen } from '../../../lib/tower-inbox'
import type { Workspace } from '../../../types'

const WS_DIR = '/tmp/t1126-ws'

const STATE = (head: string) => `---
schema_kind: tower-state
summary_version: 1
bat_contract: 2
${head}
awaiting_user:
  - id: "U-59"
    summary: "made-up question 59"
    options: ["A 甲", "B 乙"]
    created_at: "2026-12-11T18:41:50+08:00"
  - id: "U-60"
    summary: "made-up free question"
    options: []
    created_at: "2026-12-11T18:41:51+08:00"
---
# 塔台
`
const NO_MENU_OPEN = 'inbox_features: ["recommended", "dismiss", "multi", "menu"]'
const MENU_OPEN_U59 = 'inbox_features: ["recommended", "dismiss", "multi", "menu"]\nmenu_open: { ids: ["U-59"], opened_at: "2026-12-11T18:41:55+08:00" }'
const V630 = 'inbox_features: ["recommended", "dismiss", "multi"]'

function files(state: string): InboxFiles {
  return {
    ...EMPTY_INBOX_FILES,
    hasCtDir: true,
    state: { status: 'loaded', parsed: parseTowerState(state) },
    lists: parseTowerStateInbox(state),
    waitingOrders: [],
    userInbox: 'on',
  }
}

let ws: Workspace
let answer: ReturnType<typeof vi.fn>
let answerWithQuestions: ReturnType<typeof vi.fn>
let menuHintWithQuestions: ReturnType<typeof vi.fn>
let hostHint: () => unknown

beforeAll(async () => {
  await i18n.changeLanguage('en')
})

beforeEach(() => {
  awaitingFirstSeen.clear()
  answer = vi.fn(async () => ({ ok: true, held: false, holdId: 'h-1' }))
  answerWithQuestions = vi.fn(async () => ({ ok: true, held: true, holdId: 'h-2' }))
  hostHint = () => ({ ok: true, ids: [], via: null, decision: 'no-menu', fresh: [] })
  menuHintWithQuestions = vi.fn(async () => hostHint())
  ;(window as unknown as { electronAPI: unknown }).electronAPI = {
    fs: { readdir: vi.fn(async () => []), readFile: vi.fn(async () => ({ error: 'x' })), stat: vi.fn(async () => null), watch: vi.fn(async () => true), unwatch: vi.fn(async () => true), resetWatch: vi.fn(async () => true), onChanged: vi.fn(() => () => {}) },
    debug: { log: vi.fn() },
    pty: { onNotifyHoldChanged: vi.fn(() => () => {}), notifyHoldList: vi.fn(async () => []) },
    ctConfig: { readSources: vi.fn(async () => ({ global: { status: 'missing' }, defaults: { status: 'missing' } })) },
    towerInbox: { answer, answerWithQuestions, menuHintWithQuestions },
  }
  ws = workspaceStore.addWorkspace('T1126', WS_DIR)
})

afterEach(async () => {
  cleanup()
  act(() => {
    workspaceStore.removeWorkspace(ws.id)
    resetTowerContractStore()
    resetNotifyHoldStore()
    resetInboxStore()
    resetTerminalAttention()
  })
  resetDirWatches()
  awaitingFirstSeen.clear()
  delete (window as unknown as { electronAPI?: unknown }).electronAPI
  await i18n.changeLanguage('en')
})

function tower(busy: boolean) {
  const terminal = workspaceStore.addTerminal(ws.id, 'claude-cli')
  workspaceStore.setAutoTitle(terminal.id, 'Tower')
  applyTowerContract({ id: terminal.id, role: 'tower', towerContract: 2 })
  if (busy) act(() => setTerminalAttention({ id: terminal.id, pendingQuestions: 0, busy: true }))
  return terminal
}

function renderPanel(head: string) {
  act(() => setInboxFiles(WS_DIR, files(STATE(head))))
  return render(<InboxPanel workspaceId={ws.id} workspaceFolderPath={WS_DIR} />)
}

const q = (selector: string) => document.querySelector(selector) as HTMLElement | null
const row = (id: string) => q(`[data-inbox-awaiting="${id}"]`)!
const flush = () => act(async () => { await new Promise(r => setTimeout(r, 0)) })
const sendButton = (el: HTMLElement) => Array.from(el.querySelectorAll('button')).find(b => b.textContent === en.inbox.answer.send) as HTMLButtonElement
const pick = (id: string, code: string) => {
  fireEvent.click(row(id).querySelector(`[data-inbox-option="${code}"] input`)!)
  fireEvent.click(sendButton(row(id)))
}

describe('the answer carries the question infos only when the host could hold it', () => {
  it('a Tower in a turn, no menu_open: answerWithQuestions with the duration (never a time) and has-options', async () => {
    const t1 = tower(true)
    renderPanel(NO_MENU_OPEN)
    await flush()
    pick('U-59', 'A')
    await flush()
    expect(answer).not.toHaveBeenCalled()
    expect(answerWithQuestions).toHaveBeenCalledTimes(1)
    const [id, text, menu, questions] = answerWithQuestions.mock.calls[0]
    expect([id, text, menu]).toEqual([t1.id, 'U-59：A', null])
    expect(questions).toEqual([{ id: 'U-59', ageMs: expect.any(Number), withOptions: true }])
    expect(questions[0].ageMs).toBeGreaterThanOrEqual(0)
    expect(questions[0].ageMs).toBeLessThan(60_000)
  })

  it('unchanged (T0968): the turn idle', async () => {
    const t1 = tower(false)
    renderPanel(NO_MENU_OPEN)
    await flush()
    pick('U-59', 'A')
    await flush()
    expect(answer).toHaveBeenLastCalledWith(t1.id, 'U-59：A', null)
    expect(answerWithQuestions).not.toHaveBeenCalled()
  })

  it('unchanged (T0968): the item is in menu_open', async () => {
    const t1 = tower(true)
    renderPanel(MENU_OPEN_U59)
    await flush()
    pick('U-59', 'B')
    await flush()
    expect(answer).toHaveBeenLastCalledWith(t1.id, 'U-59：B', { ids: ['U-59'], openedAt: '2026-12-11T18:41:55+08:00' })
    expect(answerWithQuestions).not.toHaveBeenCalled()
  })

  it('unchanged (T0908): CT without `menu` → two arguments', async () => {
    const t1 = tower(true)
    renderPanel(V630)
    await flush()
    pick('U-59', 'A')
    await flush()
    expect(answer.mock.lastCall).toEqual([t1.id, 'U-59：A'])
    expect(answerWithQuestions).not.toHaveBeenCalled()
  })

  it('an older preload (no answerWithQuestions) → T0968', async () => {
    ;(window as unknown as { electronAPI: { towerInbox: Record<string, unknown> } }).electronAPI.towerInbox = { answer }
    const t1 = tower(true)
    renderPanel(NO_MENU_OPEN)
    await flush()
    pick('U-59', 'A')
    await flush()
    expect(answer).toHaveBeenLastCalledWith(t1.id, 'U-59：A', null)
  })
})

describe('the hint line', () => {
  it('the host holds it now (`fresh`) → 「選單即將打開」; a menu open for it (`ids`) → the T0971 line; options: [] never asked', async () => {
    tower(true)
    hostHint = () => ({ ok: true, ids: [], via: null, decision: 'no-menu', fresh: ['U-59'] })
    renderPanel(NO_MENU_OPEN)
    await flush()
    await flush()
    expect(menuHintWithQuestions).toHaveBeenCalled()
    const [, menu, questions] = menuHintWithQuestions.mock.lastCall!
    expect(menu).toBeNull()
    expect(questions.map((x: { id: string }) => x.id)).toEqual(['U-59']) // U-60 has no options: not a candidate
    expect(q('[data-inbox-menu-pending-hint="U-59"]')?.textContent).toBe(en.inbox.answer.menuPendingHint)
    expect(q('[data-inbox-menu-pending-hint="U-60"]')).toBeNull()
    cleanup()

    hostHint = () => ({ ok: true, ids: ['U-59'], via: 'question', decision: 'esc', fresh: [] })
    renderPanel(NO_MENU_OPEN)
    await flush()
    await flush()
    expect(q('[data-inbox-menu-hint="U-59"]')?.textContent).toBe(en.inbox.answer.menuOpenHint)
    expect(q('[data-inbox-menu-pending-hint="U-59"]')).toBeNull()
  })

  it('no hint and nothing asked: the turn idle', async () => {
    tower(false)
    renderPanel(NO_MENU_OPEN)
    await flush()
    expect(menuHintWithQuestions).not.toHaveBeenCalled()
    expect(q('[data-inbox-menu-pending-hint]')).toBeNull()
  })

  it('no hint: an older host (no `fresh`), a rejected call', async () => {
    tower(true)
    hostHint = () => ({ ok: true, ids: [], via: null, decision: 'no-menu' })
    renderPanel(NO_MENU_OPEN)
    await flush()
    await flush()
    expect(menuHintWithQuestions).toHaveBeenCalled()
    expect(q('[data-inbox-menu-pending-hint]')).toBeNull()
    cleanup()

    hostHint = () => { throw new Error('No handler for channel') }
    renderPanel(NO_MENU_OPEN)
    await flush()
    await flush()
    expect(q('[data-inbox-menu-pending-hint]')).toBeNull()
  })

  it('three languages', () => {
    expect(zhTW.inbox.answer.menuPendingHint).toContain('選單即將打開')
    expect(zhCN.inbox.answer.menuPendingHint).toContain('选单即将打开')
    expect(en.inbox.answer.menuPendingHint).toContain('about to open')
  })
})

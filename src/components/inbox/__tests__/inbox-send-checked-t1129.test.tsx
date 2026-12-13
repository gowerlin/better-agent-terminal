/**
 * T1129 (U-217：A / U-218 / U-219): the Inbox's「送出勾選（N）」— ⏸ and 🙋 each have their own button (only with
 * `inbox_features: dismiss`, where the check boxes are). It sends only the checked rows, each row's line exactly as its
 * own 送出 would send it now, as ONE message of `\n`-joined lines; a checked row with nothing to send stops the batch.
 * An in-page confirmation lists the lines (T1073 prefix shown, short ids sent;「重送」for a row already sent). A host
 * that cannot take one message (`invalid`) → the lines go one by one. Each sent row is recorded「已送出」on its own.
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
import { EMPTY_INBOX_FILES, resetInboxStore, setInboxFiles, type InboxFiles } from '../../../stores/inbox-store'
import { resetDirWatches } from '../../../stores/ct-dir-watch'
import { parseTowerState, parseTowerStateInbox } from '../../../lib/ct-tower-overview'
import type { Workspace } from '../../../types'

const WS_DIR = '/tmp/t1129-ws'
const SECRET = '原文標記T1129'

const AWAITING = `  - id: "U-3"
    workorder: "T0901"
    summary: "${SECRET} 收單方式"
    options: ["A 接受（推薦）", "B 退回", "C 先放著"]
    recommended: "a"
  - id: "U-5"
    summary: "${SECRET} 沒有推薦"
    options: ["A 甲", "B 乙"]
  - id: "U-7"
    summary: "${SECRET} 自由回答"
`
const ACTIONS = `  - id: "A-2"
    title: "${SECRET} 重裝驗收"
    kind: "verify"
  - id: "A-3"
    title: "${SECRET} 手動設定"
    kind: "manual"
`
const STATE = (features: string | null, extra = '') => `---
schema_kind: tower-state
summary_version: 1
bat_contract: 2
${extra}${features === null ? '' : `inbox_features: ${features}\n`}awaiting_user:
${AWAITING}user_actions:
${ACTIONS}---
# 塔台
`
const DISMISS = '["recommended", "dismiss"]'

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
let debugLog: ReturnType<typeof vi.fn>

beforeAll(async () => {
  await i18n.changeLanguage('en')
})

beforeEach(() => {
  answer = vi.fn(async () => ({ ok: true, held: false, holdId: 'h-1' }))
  debugLog = vi.fn()
  ;(window as unknown as { electronAPI: unknown }).electronAPI = {
    fs: { readdir: vi.fn(async () => []), readFile: vi.fn(async () => ({ error: 'x' })), stat: vi.fn(async () => null), watch: vi.fn(async () => true), unwatch: vi.fn(async () => true), resetWatch: vi.fn(async () => true), onChanged: vi.fn(() => () => {}) },
    debug: { log: debugLog },
    pty: { onNotifyHoldChanged: vi.fn(() => () => {}), notifyHoldList: vi.fn(async () => []) },
    ctConfig: { readSources: vi.fn(async () => ({ global: { status: 'missing' }, defaults: { status: 'missing' } })) },
    towerInbox: { answer },
  }
  ws = workspaceStore.addWorkspace('T1129', WS_DIR)
})

afterEach(() => {
  cleanup()
  act(() => {
    workspaceStore.removeWorkspace(ws.id)
    resetTowerContractStore()
    resetNotifyHoldStore()
    resetInboxStore()
  })
  resetDirWatches()
  delete (window as unknown as { electronAPI?: unknown }).electronAPI
})

function tower() {
  const terminal = workspaceStore.addTerminal(ws.id, 'claude-cli')
  workspaceStore.setAutoTitle(terminal.id, 'Tower')
  applyTowerContract({ id: terminal.id, role: 'tower', towerContract: 2 })
  return terminal
}

function renderPanel(state: string) {
  act(() => setInboxFiles(WS_DIR, files(state)))
  return render(<InboxPanel workspaceId={ws.id} workspaceFolderPath={WS_DIR} />)
}

const q = (selector: string) => document.querySelector(selector) as HTMLElement | null
const flush = () => act(async () => { await new Promise(r => setTimeout(r, 0)) })
const check = (id: string) => fireEvent.click(q(`[data-inbox-check="${id}"]`)!)
const sendChecked = (kind: 'awaiting' | 'action') => fireEvent.click(q(`[data-inbox-send-checked="${kind}"]`)!)
const confirm = async (kind: 'awaiting' | 'action') => {
  fireEvent.click(q(`[data-inbox-send-batch-send="${kind}"]`)!)
  await flush()
}
const shownLines = () => Array.from(document.querySelectorAll('[data-inbox-send-line] .inbox-send-line-text')).map(el => el.textContent)

describe('「送出勾選」appears only with `dismiss`', () => {
  it('without `dismiss`: no button (the T0908 rows as before)', () => {
    tower()
    renderPanel(STATE(null))
    expect(q('[data-inbox-send-checked]')).toBeNull()
    expect(q('[data-inbox-awaiting="U-3"]')).not.toBeNull()
  })

  it('with `dismiss`: one button per list, counting its checked rows; disabled at 0', () => {
    tower()
    renderPanel(STATE(DISMISS))
    const awaiting = q('[data-inbox-send-checked="awaiting"]') as HTMLButtonElement
    const action = q('[data-inbox-send-checked="action"]') as HTMLButtonElement
    expect(awaiting.disabled).toBe(true)
    expect(action.disabled).toBe(true)
    expect(awaiting.textContent).toBe('Send selected (0)')
    check('U-3')
    check('U-5')
    expect(awaiting.textContent).toBe('Send selected (2)')
    expect(awaiting.disabled).toBe(false)
    expect(action.disabled).toBe(true) // each list its own
  })
})

describe('⏸ 待你決定', () => {
  it('only the checked rows, as ONE message in list order, after the in-page confirmation', async () => {
    const t1 = tower()
    renderPanel(STATE(DISMISS))
    fireEvent.click(q('[data-inbox-awaiting="U-5"] [data-inbox-option="B"] input')!)
    check('U-5')
    check('U-3') // checked after U-5: the list order wins
    sendChecked('awaiting')
    expect(answer).not.toHaveBeenCalled()
    expect(q('[data-inbox-send-confirm]')!.getAttribute('data-inbox-send-confirm')).toBe('U-3,U-5')
    expect(shownLines()).toEqual(['U-3：A', 'U-5：B'])
    expect(q('[data-inbox-send-how]')!.textContent).toBe(en.inbox.sendChecked.howMany.replace(/\{\{count\}\}/g, '2'))
    await confirm('awaiting')
    expect(answer).toHaveBeenCalledTimes(1)
    expect(answer).toHaveBeenCalledWith(t1.id, 'U-3：A\nU-5：B')
    // each row「已送出」with its own line; check boxes cleared; the result line
    expect(q('[data-inbox-sent="U-3"]')!.getAttribute('title')).toContain('U-3：A')
    expect(q('[data-inbox-sent="U-5"]')!.getAttribute('title')).toContain('U-5：B')
    expect(q('[data-inbox-awaiting="U-7"] [data-inbox-sent]')).toBeNull() // not checked → not sent
    expect((q('[data-inbox-check="U-3"]') as HTMLInputElement).checked).toBe(false)
    expect(q('[data-inbox-send-result]')!.getAttribute('data-inbox-send-result')).toBe('one')
    expect(q('[data-inbox-send-confirm]')).toBeNull()
    // 🔴 logs: ids / counts only
    expect(debugLog.mock.calls.map(c => String(c[0])).join('\n')).not.toContain('U-5：B')
  })

  it('a checked row with nothing to send (no recommended, nothing picked) stops the batch and names it', () => {
    tower()
    renderPanel(STATE(DISMISS))
    check('U-3')
    check('U-5')
    sendChecked('awaiting')
    expect(q('[data-inbox-send-confirm]')).toBeNull()
    expect(q('[data-inbox-send-hint]')!.getAttribute('data-inbox-send-missing')).toBe('U-5')
    expect(answer).not.toHaveBeenCalled()
  })

  it('「其他」picked but empty, or an empty free box, stops it too; filled in → its free line', async () => {
    const t1 = tower()
    renderPanel(STATE(DISMISS))
    fireEvent.click(q('[data-inbox-option-other="U-5"] input')!)
    check('U-5')
    check('U-7')
    sendChecked('awaiting')
    expect(q('[data-inbox-send-hint]')!.getAttribute('data-inbox-send-missing')).toBe('U-5,U-7')
    fireEvent.change(q('[data-inbox-other-input="U-5"]')!, { target: { value: '改用第三案' } })
    fireEvent.change(q('[data-inbox-awaiting="U-7"] .inbox-free-input')!, { target: { value: '照舊' } })
    sendChecked('awaiting')
    expect(shownLines()).toEqual(['U-5：改用第三案', 'U-7：照舊'])
    await confirm('awaiting')
    expect(answer).toHaveBeenCalledWith(t1.id, 'U-5：改用第三案\nU-7：照舊')
  })

  it('one checked row → sent as a single answer (no multi-line message)', async () => {
    const t1 = tower()
    renderPanel(STATE(DISMISS))
    check('U-3')
    sendChecked('awaiting')
    expect(q('[data-inbox-send-how]')!.textContent).toBe(en.inbox.sendChecked.howOne)
    await confirm('awaiting')
    expect(answer).toHaveBeenCalledWith(t1.id, 'U-3：A')
  })

  it('a row already sent is marked「重送」and sent again with its kept choice', async () => {
    const t1 = tower()
    renderPanel(STATE(DISMISS))
    fireEvent.click(Array.from(q('[data-inbox-awaiting="U-3"]')!.querySelectorAll('button')).find(b => b.textContent === en.inbox.answer.send)!)
    await flush()
    expect(answer).toHaveBeenLastCalledWith(t1.id, 'U-3：A')
    fireEvent.click(q('[data-inbox-awaiting="U-5"] [data-inbox-option="A"] input')!)
    check('U-3') // the check box stays usable on the folded card
    check('U-5')
    sendChecked('awaiting')
    expect(q('[data-inbox-send-resend="U-3"]')!.textContent).toBe(en.inbox.sendChecked.resend)
    expect(q('[data-inbox-send-resend="U-5"]')).toBeNull()
    await confirm('awaiting')
    expect(answer).toHaveBeenLastCalledWith(t1.id, 'U-3：A\nU-5：A')
  })

  it('a row changed while the confirmation was open: shown again, nothing sent until confirmed again', async () => {
    const t1 = tower()
    renderPanel(STATE(DISMISS))
    check('U-3')
    fireEvent.click(q('[data-inbox-awaiting="U-5"] [data-inbox-option="A"] input')!)
    check('U-5')
    sendChecked('awaiting')
    fireEvent.click(q('[data-inbox-awaiting="U-3"] [data-inbox-option="C"] input')!)
    await confirm('awaiting')
    expect(answer).not.toHaveBeenCalled()
    expect(q('[data-inbox-send-hint]')!.getAttribute('data-inbox-send-hint')).toBe('changed')
    expect(shownLines()).toEqual(['U-3：C', 'U-5：A'])
    await confirm('awaiting')
    expect(answer).toHaveBeenCalledWith(t1.id, 'U-3：C\nU-5：A')
  })

  it('the host cannot take one message (`invalid`: bracketed paste off / an older bat-server) → line by line', async () => {
    const t1 = tower()
    answer.mockImplementation(async (_id: string, text: string) => (text.includes('\n') ? { ok: false, reason: 'invalid' } : { ok: true, held: false, holdId: 'h-2' }))
    renderPanel(STATE(DISMISS))
    fireEvent.click(q('[data-inbox-awaiting="U-5"] [data-inbox-option="B"] input')!)
    check('U-3')
    check('U-5')
    sendChecked('awaiting')
    await confirm('awaiting')
    expect(answer.mock.calls.map(c => c[1])).toEqual(['U-3：A\nU-5：B', 'U-3：A', 'U-5：B'])
    expect(answer.mock.calls.every(c => c[0] === t1.id)).toBe(true)
    expect(q('[data-inbox-send-result]')!.getAttribute('data-inbox-send-result')).toBe('lines')
    expect(q('[data-inbox-sent="U-3"]')).not.toBeNull()
    expect(q('[data-inbox-sent="U-5"]')).not.toBeNull()
  })

  it('held (📨 待送) → every row「已排入待送」; a failure records nothing and keeps the check boxes', async () => {
    tower()
    answer.mockResolvedValueOnce({ ok: true, held: true, holdId: 'h-9' })
    renderPanel(STATE(DISMISS))
    check('U-3')
    fireEvent.click(q('[data-inbox-awaiting="U-5"] [data-inbox-option="A"] input')!)
    check('U-5')
    sendChecked('awaiting')
    await confirm('awaiting')
    expect(q('[data-inbox-sent="U-3"]')!.getAttribute('data-inbox-sent-status')).toBe('held')
    expect(q('[data-inbox-sent="U-5"]')!.getAttribute('data-inbox-sent-status')).toBe('held')
    expect(q('[data-inbox-send-result]')!.getAttribute('data-inbox-send-result')).toBe('one')

    answer.mockResolvedValueOnce({ ok: false, reason: 'held-full' })
    check('U-3')
    sendChecked('awaiting')
    await confirm('awaiting')
    expect(q('[data-inbox-sent="U-3"]')!.getAttribute('data-inbox-sent-status')).toBe('held') // the earlier record stays
    expect((q('[data-inbox-check="U-3"]') as HTMLInputElement).checked).toBe(true)
  })

  it('T1073 prefix: shown in the confirmation, never sent', async () => {
    const t1 = tower()
    renderPanel(STATE('["recommended", "dismiss", "prefix"]', 'id_prefix: "BG"\n'))
    check('U-3')
    fireEvent.click(q('[data-inbox-awaiting="U-5"] [data-inbox-option="B"] input')!)
    check('U-5')
    sendChecked('awaiting')
    expect(shownLines()).toEqual(['BG-U-3：A', 'BG-U-5：B'])
    await confirm('awaiting')
    expect(answer).toHaveBeenCalledWith(t1.id, 'U-3：A\nU-5：B')
  })
})

describe('🙋 待你執行', () => {
  it('「完成」by default; an open「失敗」box with a note → `A-n：失敗 <說明>`; an empty one stops the batch', async () => {
    const t1 = tower()
    renderPanel(STATE(DISMISS))
    const failButton = (id: string) => Array.from(q(`[data-inbox-action="${id}"]`)!.querySelectorAll('button')).find(b => b.textContent === en.inbox.action.failed)!
    fireEvent.click(failButton('A-3'))
    check('A-2')
    check('A-3')
    sendChecked('action')
    expect(q('[data-inbox-send-hint]')!.getAttribute('data-inbox-send-missing')).toBe('A-3')
    expect(answer).not.toHaveBeenCalled()
    fireEvent.change(q('[data-inbox-action="A-3"] .inbox-free-input')!, { target: { value: '沒有權限' } })
    sendChecked('action')
    expect(shownLines()).toEqual(['A-2：完成', 'A-3：失敗 沒有權限'])
    await confirm('action')
    expect(answer).toHaveBeenCalledWith(t1.id, 'A-2：完成\nA-3：失敗 沒有權限')
    expect(q('[data-inbox-sent="A-2"]')).not.toBeNull()
    expect(q('[data-inbox-sent="A-3"]')).not.toBeNull()
    // the 失敗 box closed after it went, as after the row's own send
    expect(q('[data-inbox-action="A-3"] .inbox-free-input')).toBeNull()
  })

  it('the ⏸ and 🙋 batches are separate messages', async () => {
    const t1 = tower()
    renderPanel(STATE(DISMISS))
    check('U-3')
    check('A-2')
    sendChecked('awaiting')
    await confirm('awaiting')
    expect(answer).toHaveBeenLastCalledWith(t1.id, 'U-3：A')
    sendChecked('action')
    await confirm('action')
    expect(answer).toHaveBeenLastCalledWith(t1.id, 'A-2：完成')
    expect(answer).toHaveBeenCalledTimes(2)
  })
})

describe('locales', () => {
  it('the three locales have the same `inbox.sendChecked` keys', () => {
    for (const locale of [zhTW, zhCN]) {
      expect(Object.keys(locale.inbox.sendChecked).sort()).toEqual(Object.keys(en.inbox.sendChecked).sort())
    }
    expect(zhTW.inbox.sendChecked.button).toBe('送出勾選（{{count}}）')
  })
})

describe('sendInboxAnswerLines', () => {
  it('a panel Tower: its input box takes the multi-line message as one (one send)', async () => {
    const { sendInboxAnswerLines, PANEL_TOWER_ANSWER_EVENT } = await import('../../../lib/inbox-answer')
    const got: string[] = []
    const handler = (e: Event) => {
      const detail = (e as CustomEvent<{ sessionId: string; text: string; respond: (r: 'sent' | 'draft') => void }>).detail
      got.push(detail.text)
      detail.respond('sent')
    }
    window.addEventListener(PANEL_TOWER_ANSWER_EVENT, handler)
    try {
      const result = await sendInboxAnswerLines({ kind: 'panel', id: 's1', title: 'P' } as never, ['U-1：A', 'A-2：完成'])
      expect(result).toEqual({ mode: 'one', outcomes: [{ status: 'sent' }, { status: 'sent' }] })
      expect(got).toEqual(['U-1：A\nA-2：完成'])
    } finally {
      window.removeEventListener(PANEL_TOWER_ANSWER_EVENT, handler)
    }
  })

  it('a refusal other than `invalid` (a draft, held-full) is every line\'s outcome — never line by line', async () => {
    const { sendInboxAnswerLines } = await import('../../../lib/inbox-answer')
    answer.mockResolvedValue({ ok: false, reason: 'held-full' })
    const result = await sendInboxAnswerLines({ kind: 'tab', id: 't1', title: 'T' } as never, ['U-1：A', 'U-2：B'])
    expect(result.mode).toBe('one')
    expect(result.outcomes).toEqual([{ status: 'failed', reason: 'held-full' }, { status: 'failed', reason: 'held-full' }])
    expect(answer).toHaveBeenCalledTimes(1)
  })
})

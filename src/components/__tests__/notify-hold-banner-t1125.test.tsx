/**
 * T1125 / BUG-278: the bar on a contract-2 Tower tab while Worker notifications are held (NotifyHoldBanner).
 *
 * - only while items are held with a reason the host sends (contract-2 Towers only): none → nothing
 * - `draft`: the kind of input and how long ago, 「立即送出」and「我沒在輸入（回報誤判）」calling the right IPC,
 *   neither taking the focus
 * - the input box emptied (D901): the countdown from the event's ms and this window's `performance.now()`;
 *   no report button
 * - `reading` / a prompt: the reason only (`reading` with「立即送出」), no report button
 * - the thumbnail's badge stands out while `draft` holds it
 * - three languages carry the new keys
 */
import { act } from 'react'
import { afterEach, beforeAll, beforeEach, describe, expect, test, vi } from 'vitest'
import { fireEvent, render } from '@testing-library/react'
import i18n from '../../i18n'
import en from '../../locales/en.json'
import zhTW from '../../locales/zh-TW.json'
import zhCN from '../../locales/zh-CN.json'
import { NotifyHoldBanner } from '../NotifyHoldBanner'
import { applyNotifyHold, resetNotifyHoldStore } from '../../stores/notify-hold-store'
import type { NotifyHoldChangedEvent, NotifyHoldItem } from '../../types/notify-hold'

const sendNow = vi.fn(async () => 1)
const report = vi.fn(async () => 1)
let perfNow = 10_000

const ITEM: NotifyHoldItem = { holdId: 'h-1', sourceTerminalId: 'worker-1', workorder: 'T0001', heldAt: 1, hasText: true, hasEnter: true }

beforeAll(async () => {
  await i18n.changeLanguage('en')
  ;(window as unknown as { electronAPI: unknown }).electronAPI = {
    debug: { log: vi.fn() },
    pty: {
      notifyHoldSendNow: sendNow,
      notifyHoldReportFalseDraft: report,
      onNotifyHoldChanged: vi.fn(() => () => {}),
      notifyHoldList: vi.fn(async () => []),
    },
  }
})

beforeEach(() => {
  vi.useFakeTimers()
  perfNow = 10_000
  vi.spyOn(performance, 'now').mockImplementation(() => perfNow)
  resetNotifyHoldStore()
  sendNow.mockClear()
  report.mockClear()
})

afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
})

function apply(event: Partial<NotifyHoldChangedEvent>): void {
  act(() => { applyNotifyHold({ terminalId: 'tower', items: [ITEM], ...event } as NotifyHoldChangedEvent) })
}

describe('NotifyHoldBanner', () => {
  test('nothing without held items, without a reason (not a contract-2 Tower), or for `queued`', () => {
    const { container } = render(<NotifyHoldBanner terminalId="tower" />)
    expect(container.querySelector('.notify-hold-banner')).toBeNull()
    apply({})
    expect(container.querySelector('.notify-hold-banner')).toBeNull()
    apply({ reason: 'queued' })
    expect(container.querySelector('.notify-hold-banner')).toBeNull()
    apply({ reason: 'new-conversation' })
    expect(container.querySelector('.notify-hold-banner')).toBeNull()
  })

  test('`draft`: kind and age; both buttons call the right IPC without taking the focus', () => {
    const { container } = render(<NotifyHoldBanner terminalId="tower" />)
    apply({ reason: 'draft', draft: { cause: 'printable', ageMs: 5_000 } })
    const bar = container.querySelector('[data-notify-hold-banner="draft"]')!
    expect(bar.textContent).toContain('Worker notifications paused (1): BAT judged the input box has text from typed text 5 s ago')
    perfNow += 60_000
    act(() => { vi.advanceTimersByTime(500) })
    expect(bar.textContent).toContain('1 min 5 s ago')
    const sendBtn = container.querySelector('[data-action="notify-hold-send-now"]') as HTMLButtonElement
    const reportBtn = container.querySelector('[data-action="notify-hold-report-false-draft"]') as HTMLButtonElement
    expect(fireEvent.mouseDown(sendBtn)).toBe(false) // preventDefault: the focus stays in xterm
    expect(fireEvent.mouseDown(reportBtn)).toBe(false)
    expect(sendBtn.tabIndex).toBe(-1)
    fireEvent.click(sendBtn)
    expect(sendNow).toHaveBeenCalledWith('tower', undefined)
    fireEvent.click(reportBtn)
    expect(report).toHaveBeenCalledWith('tower')
  })

  test('the input box emptied: a countdown from this window\'s clock, no report button', () => {
    const { container } = render(<NotifyHoldBanner terminalId="tower" />)
    apply({ reason: 'draft', draft: { cause: 'backspace', ageMs: 0, emptiedRemainingMs: 5_000 } })
    const bar = container.querySelector('[data-notify-hold-emptied="true"]')!
    expect(bar.textContent).toContain('go in 5 s')
    perfNow += 2_100
    act(() => { vi.advanceTimersByTime(500) })
    expect(bar.textContent).toContain('go in 3 s')
    expect(container.querySelector('[data-action="notify-hold-report-false-draft"]')).toBeNull()
    expect(container.querySelector('[data-action="notify-hold-send-now"]')).not.toBeNull()
  })

  test('`reading`: the reason and「立即送出」; a prompt: the reason only', () => {
    const { container } = render(<NotifyHoldBanner terminalId="tower" />)
    apply({ reason: 'reading' })
    expect(container.querySelector('[data-notify-hold-banner="reading"]')).not.toBeNull()
    expect(container.querySelector('[data-action="notify-hold-send-now"]')).not.toBeNull()
    expect(container.querySelector('[data-action="notify-hold-report-false-draft"]')).toBeNull()
    apply({ reason: 'permission' })
    expect(container.querySelector('[data-notify-hold-banner="permission"]')).not.toBeNull()
    expect(container.querySelectorAll('button')).toHaveLength(0)
  })

  test('an older host (no `draft` detail): a plain draft line, both buttons', () => {
    const { container } = render(<NotifyHoldBanner terminalId="tower" />)
    apply({ reason: 'draft' })
    expect(container.textContent).toContain('BAT judged the input box has text')
    expect(container.querySelectorAll('button')).toHaveLength(2)
  })

  test('the bar goes when nothing is held any more', () => {
    const { container } = render(<NotifyHoldBanner terminalId="tower" />)
    apply({ reason: 'draft', draft: { cause: 'printable', ageMs: 1 } })
    act(() => { applyNotifyHold({ terminalId: 'tower', items: [] }) })
    expect(container.querySelector('.notify-hold-banner')).toBeNull()
  })
})

test('three languages carry the new keys', () => {
  const keys = ['bannerDraft', 'bannerDraftNoCause', 'bannerEmptied', 'bannerReading', 'bannerPrompt', 'reportFalseDraft', 'reportFalseDraftTooltip']
  for (const locale of [en, zhTW, zhCN] as Array<{ notifyHold: Record<string, string> }>) {
    for (const key of keys) expect(typeof locale.notifyHold[key]).toBe('string')
  }
})

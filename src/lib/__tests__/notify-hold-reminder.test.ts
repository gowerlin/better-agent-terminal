/**
 * T1088 / BUG-270: the draft reminder's text (src/lib/notify-hold-reminder.ts) — how long it waited, how BAT
 * judged the input box holds text (kind + how long ago), what to do if it is empty; never any text the user
 * typed or the notification's text. Checked against the real locale files.
 */
import { describe, expect, test } from 'vitest'
import en from '../../locales/en.json'
import zhCN from '../../locales/zh-CN.json'
import zhTW from '../../locales/zh-TW.json'
import {
  OPEN_NOTIFY_HOLD_LIST_EVENT,
  draftCauseKey,
  draftCauseLabel,
  formatHoldDuration,
  notifyHoldReminderText,
  openNotifyHoldListTarget,
} from '../notify-hold-reminder'
import type { NotifyHoldReminderEvent } from '../../types/notify-hold'

type Locale = { notifyHold: Record<string, string> }

/** i18next's `{{name}}` interpolation, enough for these strings; a missing key throws. */
function translator(locale: Locale) {
  return (key: string, options: Record<string, unknown> = {}) => {
    const [ns, name] = key.split('.')
    if (ns !== 'notifyHold') throw new Error(`unexpected namespace ${key}`)
    const template = locale.notifyHold[name]
    if (typeof template !== 'string') throw new Error(`missing ${key}`)
    return template.replace(/\{\{(\w+)\}\}/g, (_m, k: string) => String(options[k]))
  }
}

const LOCALES: Array<[string, Locale]> = [['zh-TW', zhTW as Locale], ['zh-CN', zhCN as Locale], ['en', en as Locale]]
const zh = translator(zhTW as Locale)

const event = (extra: Partial<NotifyHoldReminderEvent> = {}): NotifyHoldReminderEvent => ({
  terminalId: 't-1', count: 1, heldSince: 1_000, reason: 'draft', ...extra,
})

describe('formatHoldDuration', () => {
  test.each([
    [0, '0 秒'],
    [45_400, '45 秒'],
    [59_600, '1 分鐘'],
    [90_000, '1 分 30 秒'],
    [120_000, '2 分鐘'],
    [208_000, '3 分 28 秒'],
    [Number.NaN, '0 秒'],
  ])('%d ms → %s', (ms, text) => {
    expect(formatHoldDuration(ms, zh)).toBe(text)
  })
})

describe('draft cause labels', () => {
  test('known kinds have their own words; ↑ / ↓ in both encodings', () => {
    expect(draftCauseLabel('csi:A', zh)).toBe(' ↑ 鍵')
    expect(draftCauseLabel('ss3:A', zh)).toBe(' ↑ 鍵')
    expect(draftCauseLabel('csi:B', zh)).toBe(' ↓ 鍵')
    expect(draftCauseLabel('printable', zh)).toBe('輸入文字')
    expect(draftCauseLabel('paste', zh)).toBe('貼上')
  })

  test('other category codes are shown as the code; anything else as「?」(never free text)', () => {
    expect(draftCauseKey('csi~:15')).toBeNull()
    expect(draftCauseLabel('csi~:15', zh)).toBe('按鍵（csi~:15）')
    expect(draftCauseLabel('csi-cut', zh)).toBe('按鍵（csi-cut）')
    expect(draftCauseLabel('hello world', zh)).toBe('按鍵（?）')
  })
})

describe('notifyHoldReminderText', () => {
  test('the reported case: ↑ 2 min before, waited 90 s', () => {
    const { title, body } = notifyHoldReminderText(event({ waitedMs: 90_000, draftCause: 'csi:A', draftAgeMs: 208_000 }), 'Claude CLI · Tower', zh)
    expect(title).toBe('塔台有 1 則通知等了 1 分 30 秒')
    expect(body).toBe('Claude CLI · Tower：BAT 依 3 分 28 秒前的 ↑ 鍵判斷塔台輸入框有字，Worker 通知先保留。輸入框若是空的，按 Enter 或在「📨 待送」按「立即送出」即可；點這則通知會帶出「📨 待送」。')
  })

  test('an older host (no waitedMs / draftCause): the generic title and body, no 「5 分鐘」 written in', () => {
    const { title, body } = notifyHoldReminderText(event({ count: 2 }), 'Tower', zh)
    expect(title).toBe('塔台有 2 則通知在等你的輸入框')
    expect(body).toContain('Tower：BAT 判斷塔台輸入框有你還沒送出的文字')
    expect(`${title}${body}`).not.toContain('5 分鐘')
  })

  test.each(LOCALES)('%s: every key exists and interpolates; nothing but the tab title, counts, times and kind', (_name, locale) => {
    const t = translator(locale)
    for (const info of [event({ waitedMs: 90_000, draftCause: 'paste', draftAgeMs: 30_000 }), event()]) {
      const { title, body } = notifyHoldReminderText(info, 'TAB', t)
      expect(`${title}\n${body}`).not.toMatch(/\{\{|undefined|NaN/)
      expect(body.startsWith('TAB')).toBe(true)
    }
    for (const cause of ['printable', 'paste', 'tab', 'newline', 'alt-key', 'csi:A', 'csi:B', 'csi:Z', 'csi~:15']) {
      expect(draftCauseLabel(cause, t)).not.toMatch(/\{\{|undefined/)
    }
  })
})

describe('the open-「📨 待送」event (this renderer only, the tab id only)', () => {
  test('its detail names a tab id, or nothing', () => {
    expect(OPEN_NOTIFY_HOLD_LIST_EVENT).toBe('bat:open-notify-hold-list')
    expect(openNotifyHoldListTarget({ terminalId: 't-1' })).toBe('t-1')
    expect(openNotifyHoldListTarget({ terminalId: '' })).toBeNull()
    expect(openNotifyHoldListTarget(null)).toBeNull()
    expect(openNotifyHoldListTarget('t-1')).toBeNull()
  })
})

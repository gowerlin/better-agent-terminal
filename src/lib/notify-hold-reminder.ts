/**
 * T1088 / BUG-270: the text of the `draft` reminder (`terminal:notify-hold-reminder`, shown by the window
 * that holds the Tower tab as a system notification, src/components/TerminalPanel.tsx).
 *
 * The title says how long the notification waited; the body says how BAT judged that the input box holds
 * text — the kind of input and how long ago (`draftCause` / `draftAgeMs`, measured on the host) — and that an
 * empty box only needs Enter or「立即送出」. Only categories and times: never the draft or the notification
 * text. An older host sends neither field → the generic text.
 *
 * Pure functions only (T1088 Q-1 ③). Locale keys: `notifyHold.reminder*`, `notifyHold.duration*`,
 * `notifyHold.draftCause*`.
 */
import type { NotifyHoldReminderEvent } from '../types/notify-hold'

type Translate = (key: string, options?: Record<string, unknown>) => string

/**
 * T1088: a click on the reminder asks this window's thumbnail of `detail.terminalId` to open its「📨 待送」
 * list (a DOM event inside this renderer only: no IPC; the detail is the tab id, nothing else).
 */
export const OPEN_NOTIFY_HOLD_LIST_EVENT = 'bat:open-notify-hold-list'

/** The tab id an `OPEN_NOTIFY_HOLD_LIST_EVENT` names, or null (not that event's shape). */
export function openNotifyHoldListTarget(detail: unknown): string | null {
  if (!detail || typeof detail !== 'object') return null
  const id = (detail as { terminalId?: unknown }).terminalId
  return typeof id === 'string' && id.length > 0 ? id : null
}

/** `90000` → 「1 分 30 秒」, `45000` → 「45 秒」, `120000` → 「2 分鐘」 (rounded to the second). */
export function formatHoldDuration(ms: number, t: Translate): string {
  const total = Math.max(0, Math.round((Number.isFinite(ms) ? ms : 0) / 1000))
  if (total < 60) return t('notifyHold.durationSeconds', { s: total })
  const m = Math.floor(total / 60)
  const s = total % 60
  return s === 0 ? t('notifyHold.durationMinutes', { m }) : t('notifyHold.durationMinutesSeconds', { m, s })
}

/** The locale key naming a `DraftCause` (src/lib/tower-input-draft.ts), or null for the generic one. */
export function draftCauseKey(cause: string): string | null {
  switch (cause) {
    case 'printable': return 'notifyHold.draftCausePrintable'
    case 'paste': return 'notifyHold.draftCausePaste'
    case 'tab': return 'notifyHold.draftCauseTab'
    case 'newline': return 'notifyHold.draftCauseNewline'
    case 'alt-key': return 'notifyHold.draftCauseAltKey'
    case 'csi:A':
    case 'ss3:A': return 'notifyHold.draftCauseUp'
    case 'csi:B':
    case 'ss3:B': return 'notifyHold.draftCauseDown'
    case 'csi:Z': return 'notifyHold.draftCauseShiftTab'
    default: return null
  }
}

/** A cause shown as-is only when it is one of the category codes (`csi:x`, `csi~:n`, …): never free text. */
const CAUSE_CODE = /^(?:csi~?:[0-9A-Za-z?@[\]^_`{|}~]{1,3}|ss3:.?|csi-cut|unknown)$/

export function draftCauseLabel(cause: string, t: Translate): string {
  const key = draftCauseKey(cause)
  if (key) return t(key)
  return t('notifyHold.draftCauseOther', { cause: CAUSE_CODE.test(cause) ? cause : '?' })
}

/** The system notification's title and body for `info` in the tab titled `tabTitle`. */
export function notifyHoldReminderText(info: NotifyHoldReminderEvent, tabTitle: string, t: Translate): { title: string; body: string } {
  const title = typeof info.waitedMs === 'number'
    ? t('notifyHold.reminderTitle', { count: info.count, duration: formatHoldDuration(info.waitedMs, t) })
    : t('notifyHold.reminderTitleNoTime', { count: info.count })
  const body = typeof info.draftCause === 'string' && typeof info.draftAgeMs === 'number'
    ? t('notifyHold.reminderBodyCause', {
        title: tabTitle,
        ago: formatHoldDuration(info.draftAgeMs, t),
        cause: draftCauseLabel(info.draftCause, t),
      })
    : t('notifyHold.reminderBody', { title: tabTitle })
  return { title, body }
}

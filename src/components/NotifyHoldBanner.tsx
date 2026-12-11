/**
 * T1125 / BUG-278: the bar at the bottom of a contract-2 Tower tab while Worker notifications are held — so the
 * user sees at once that BAT is waiting and why, and can judge it.
 *
 *   - `draft`: 「⏸ Worker 通知暫停中（N 則）：BAT 依 <類別>（<多久前>）判斷輸入框有字」 with「立即送出」and
 *     「我沒在輸入（回報誤判）」(a CHECKPOINT log line on the host, then the items go).
 *   - the input box was emptied (D901): 「輸入框已清空，N 秒後送出 Worker 通知」 with「立即送出」.
 *   - `reading` / a prompt: the reason only (`reading` also「立即送出」); no report button.
 *   - `queued` (one is being sent) and `new-conversation` (TowerNewConversationBanner shows it): nothing.
 *
 * Only contract-2 Towers: the host sends a reason for no other tab (NotifyHoldController.shownReason), so a tab
 * without a reason shows nothing. 🔴 Never takes the focus or a key from xterm: no key listener; its buttons keep
 * the focus where it is (`onMouseDown` preventDefault). Text nodes only; never the draft text (the host never has
 * it). 🔴 "How long ago" / the countdown = the host's ms + this window's `performance.now()` since the event came;
 * never the host's clock against this window's.
 */
import { memo, useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import {
  reportFalseDraftNotifyHold,
  sendNowNotifyHold,
  useNotifyHold,
  useNotifyHoldDraftDetail,
  useNotifyHoldReason,
  type NotifyHoldDraftDetail,
} from '../stores/notify-hold-store'
import { draftCauseLabel, formatHoldDuration } from '../lib/notify-hold-reminder'
import type { NotifyHoldReason } from '../types/notify-hold'

/** How often the age / countdown re-renders. */
export const NOTIFY_HOLD_BANNER_TICK_MS = 500

function keepFocus(e: React.MouseEvent): void {
  e.preventDefault()
}

function elapsedSince(detail: NotifyHoldDraftDetail): number {
  const now = typeof performance !== 'undefined' ? performance.now() : detail.receivedAt
  return Math.max(0, now - detail.receivedAt)
}

/** The reasons the bar shows (others: nothing). */
const SHOWN: ReadonlySet<NotifyHoldReason> = new Set(['draft', 'reading', 'permission', 'question', 'elicitation', 'input'])

export const NotifyHoldBanner = memo(function NotifyHoldBanner({ terminalId }: { terminalId: string }) {
  const { t } = useTranslation()
  const items = useNotifyHold(terminalId)
  const reason = useNotifyHoldReason(terminalId)
  const detail = useNotifyHoldDraftDetail(terminalId)
  const [, setTick] = useState(0)
  const ticking = items.length > 0 && reason === 'draft' && !!detail
  useEffect(() => {
    if (!ticking) return
    const handle = setInterval(() => setTick(n => n + 1), NOTIFY_HOLD_BANNER_TICK_MS)
    return () => clearInterval(handle)
  }, [ticking, detail])
  if (items.length === 0 || !reason || !SHOWN.has(reason)) return null

  const count = items.length
  let text: string
  let emptied = false
  if (reason === 'draft') {
    if (detail && typeof detail.emptiedRemainingMs === 'number') {
      emptied = true
      const left = Math.max(0, detail.emptiedRemainingMs - elapsedSince(detail))
      text = t('notifyHold.bannerEmptied', { count, seconds: Math.ceil(left / 1000) })
    } else if (detail && detail.ageMs >= 0) {
      text = t('notifyHold.bannerDraft', {
        count,
        cause: draftCauseLabel(detail.cause, t),
        ago: formatHoldDuration(detail.ageMs + elapsedSince(detail), t),
      })
    } else {
      text = t('notifyHold.bannerDraftNoCause', { count })
    }
  } else if (reason === 'reading') {
    text = t('notifyHold.bannerReading', { count })
  } else {
    text = t('notifyHold.bannerPrompt', { count })
  }
  const canSendNow = reason === 'draft' || reason === 'reading'
  const canReport = reason === 'draft' && !emptied

  return (
    <div
      className={`notify-hold-banner${reason === 'draft' && !emptied ? ' warning' : ''}`}
      data-notify-hold-banner={reason}
      data-notify-hold-emptied={emptied ? 'true' : undefined}
      role="status"
    >
      <span className="notify-hold-banner-icon" aria-hidden="true">⏸</span>
      <span className="notify-hold-banner-text">{text}</span>
      {canSendNow && (
        <button
          type="button"
          className="notify-hold-banner-btn"
          data-action="notify-hold-send-now"
          tabIndex={-1}
          onMouseDown={keepFocus}
          title={t('notifyHold.sendNowTooltip')}
          onClick={() => { void sendNowNotifyHold(terminalId) }}
        >
          {t('notifyHold.sendNow')}
        </button>
      )}
      {canReport && (
        <button
          type="button"
          className="notify-hold-banner-btn"
          data-action="notify-hold-report-false-draft"
          tabIndex={-1}
          onMouseDown={keepFocus}
          title={t('notifyHold.reportFalseDraftTooltip')}
          onClick={() => { void reportFalseDraftNotifyHold(terminalId) }}
        >
          {t('notifyHold.reportFalseDraft')}
        </button>
      )}
    </div>
  )
})

/**
 * PLAN-068 W5 / T0908: the CT contract v2 lists of the「待辦」(Inbox) tab (T0902 §1 / §2.1 / §2.2):
 *
 *   ⏸ 待你決定   `awaiting_user` — option buttons (`<代號> <說明>`) + 送出, or a free answer box;
 *                 ⏸ + 「暫停中」for the open work orders whose `waiting_user` names it
 *   🙋 待你執行   `user_actions` — `command` has only「複製」(🔴 BAT never runs it);「完成」/「失敗…」
 *                 T0936: references in `command` link; a `command` that is one existing file as a whole
 *                 (`soleFileRef`) shows as a link with「開啟」instead of「複製」(opens in the「檔案」tab)
 *   ⏰ 到期提醒   `reminders` due or due within 7 days
 *   最近已結      the last 10 items that left the two lists (memory only)
 *
 * An answer is one line (`U-n：<代號或自由文字>` / `A-n：完成` / `A-n：失敗 <說明>`, src/lib/tower-inbox.ts)
 * sent by `sendInboxAnswer` to the workspace's Tower (`answerTargets`: exactly one → sent; several →
 * the user picks; none → nothing to send to). Read-only otherwise: nothing here writes a CT file.
 * 🔴 Logs (in src/lib/inbox-answer.ts) carry ids and lengths only.
 *
 * PLAN-069 / T0922 (CT 6.2.0):
 *   - `recommended` → a「推薦」mark on that option, selected by default until the user picks one
 *     (CT's order kept, the「（推薦）」in the text kept); shown whenever the field matches
 *   - `dismiss` (only when `inbox_features` lists it; otherwise nothing below is drawn): per row
 *    「放棄…」/「略過…」with an optional one-line note (`U-n：放棄[ 文字]` / `A-n：略過[ 文字]`), a check
 *     box per row, and per list「放棄勾選（N）」/「全部放棄」(「略過…」) with one note and an in-page
 *     confirmation listing the ids. 🔴「全部」is expanded when sent to the ids listed then; one line
 *     per list (`U-1、U-3：放棄 …`), never a wildcard or a range.
 *
 * T0929 (layout only): an entry is the head line (check box, id, work order, tags), then the summary
 * on a full-width line of its own, then one line per option (or the answer box), then 送出 / 放棄…
 * on a line of their own; the 放棄 note opens below that line. `.inbox-options` / `.inbox-free` stay
 * the outer answer block (e2e t0913 selects the send button through them).
 *
 * T0937: an awaiting item with options ends its radio group with「其他（自由回答）」(never the default,
 * never 推薦; `options: []` / invalid options keep the plain answer box). Picking it opens a one-line box
 * below the list; 送出 sends `U-n：<文字>` through the same path. Text starting with the word 放棄 / 略過
 * shows a hint (CT reads it as giving up) but still sends. The 放棄 note is a reason only.
 * T0938: the plain answer box (`options: []` / invalid options) shows the same hint.
 *
 * T0938 (CT 6.3.0): an item with `multi` (`awaitingIsMulti`: `inbox_features: multi` + `multi: true` +
 * ≥ 2 options) is drawn as check boxes (`role="group"`, a「可複選」line above): every recommended code
 * (`recommendedCodes`) marked and checked by default;「其他」stays last and is exclusive with the checks
 * (picking it clears them, checking one clears it). 送出 sends `U-n：A、C` in `options` order
 * (`multiAnswerText`) or `U-n：<文字>`. Without `multi` the item is drawn exactly as before.
 *
 * T0930: the `workorder` / `ref` tags and the summary / title text show their existing file references
 * as links that open in the「檔案」tab (`InboxRefTag` / `InboxRefText`, existence check
 * `useInboxFileRefs` per list, recognition src/lib/inbox-file-refs.ts). Without `folder`: plain text.
 *
 * T0942 (D412, only a reminder — nothing is blocked): an answer that went out (`sent`, or `held` in
 * the Tower tab's「📨 待送」) marks its row「✓ 已送出：<line>（HH:MM）」(「已排入待送」when held), and a
 * batch line marks its toolbar and each of its rows. The row keeps what it was sent with (option,
 * checks,「其他」text, answer box; never reset to the 推薦 default, which applies only to a row never
 * sent) and its 送出 reads「重新送出」: another pick sends a new line, no confirmation. The records live
 * in `inbox-sent-store` (memory only, per folder + item id), so a tab switch / remount keeps them; they
 * are forgotten when the item leaves the list. Failed sends are shown as before, never marked.
 *
 * T1102 (external PR #34 as a reference, D826 / D833; revises the D412 layout): a sent ⏸ / 🙋 row folds into a
 * compact card (`sentCard`: head + status pill「✓ 已送出 · HH:MM」, the summary on one line,「回答：<answer>」,
 * 「修改 / 重送 ▾」). Expanding shows the full row as T0942 (kept selection,「重新送出」, the「✓ 已送出：<line>」
 * mark with the line that went out, short ids under T1073) plus「收合 ▴」; a new record folds it again, a failed
 * resend leaves it open, a row with the Tower chooser never folds. While folded the `dismiss` check box stays
 * (batch 放棄 / 略過 without expanding); the line that went out is the answer's tooltip; a code becomes its option
 * text only when the user picked that option (`rowSentAnswer`, never a free answer equal to a code).
 *
 * T0968 (CT 6.4.0 `menu_open`): every answer carries the Tower's menu (`menu`, only when CT declares
 * `inbox_features: menu`) so the host closes the menu only for an item in it; an item the Tower asks in its
 * open menu now (`menuHintIds`) shows one line「塔台正以選單詢問此題：在這裡回答會先關掉選單」. Buttons unchanged.
 *
 * T1126 / BUG-279: an answer also carries how long this window has seen its `U-n` and whether they have options
 * (`inboxQuestionInfos`, only when CT declares `menu`), so the host can hold an answer to a question whose menu CT has
 * not opened yet; such an item shows「選單即將打開，回答會先保留」(`useInboxFreshHint`).
 *
 * T1129 (U-217：A / U-218 / U-219): with `dismiss`, each list's toolbar also has「送出勾選（N）」: the checked rows' lines
 * (each exactly what its own 送出 would send now — rows register a getter, `useRowLine`; one with nothing to send stops
 * the batch and is named) are confirmed in the page (「重送」for a row already sent, the T1073 prefix shown) and sent as
 * ONE message of `\n`-joined lines (`sendInboxAnswerLines`; line by line when the Tower cannot take one). Every row is
 * recorded on its own (its line, its selection, held as held); failures are not recorded. Rows change in no other way.
 *
 * PLAN-074 / T1073 (CT 6.8.0 `id_prefix`): with a project prefix (`idPrefix`) every place that says which item
 * it is shows `XX-U-48` / `XX-A-3` (`displayInboxId`: the row's id, its check box / option group label, the
 * batch confirmation, 最近已結); what is sent and every `data-*` hook stay short (`U-48：A`, the「✓ 已送出」line).
 */
import { useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import type { TFunction } from 'i18next'
import {
  INBOX_ANSWER_MAX_LINES,
  INBOX_LIST_RENDER_MAX,
  INBOX_MULTI_ANSWER_MAX_CHARS,
  actionAnswerText,
  awaitingAnswerText,
  awaitingSourceLabelKey,
  dismissAnswerText,
  displayInboxId,
  displayInboxLine,
  formatCtTime,
  formatSentClock,
  awaitingFirstSeen,
  freshQuestionCandidates,
  inboxAnswerIds,
  inboxQuestionInfos,
  isDismissAnswer,
  multiAnswerText,
  userActionKindLabelKey,
  type AwaitingItem,
  type InboxMenuInfo,
  type InboxQuestionInfo,
  type DueReminder,
  type UserAction,
} from '../../lib/tower-inbox'
import { sendInboxAnswer, sendInboxAnswerLines, type InboxAnswerLinesResult, type InboxAnswerOutcome } from '../../lib/inbox-answer'
import { useInboxFreshHint } from './useInboxFreshHint'
import { getTerminalAttention } from '../../stores/terminal-attention-store'
import { InboxRefTag, InboxRefText, RefLink } from './InboxRefText'
import { commandFileRefs, itemFileRefs, useInboxFileRefs, type InboxRefLinks } from './useInboxFileRefs'
import { fileRefKey, soleFileRef } from '../../lib/inbox-file-refs'
import { openFileInFilesTab } from '../../state/openFileInFilesTab'
import { useNotifyHold, useNotifyHoldReason } from '../../stores/notify-hold-store'
import { notifyHoldReasonKey } from '../TerminalThumbnail'
import type { InboxAnswerTarget, RecentlyClosed } from '../../lib/inbox-model'
import {
  batchSentKey,
  recordInboxSent,
  useInboxSentMap,
  type InboxAwaitingSelection,
  type InboxSentRecord,
} from '../../stores/inbox-sent-store'

type Targets = { targets: InboxAnswerTarget[]; auto: InboxAnswerTarget | null }

/** Per item: the last answer's outcome, shown under it. */
type Status = InboxAnswerOutcome | { status: 'no-target' } | { status: 'sending' }

/** T0942: how a line that goes out is recorded (`inbox-sent-store`). */
interface SentInfo {
  /** The store key: the item id, or `batchSentKey(kind)` for a batch line. */
  key: string
  /** The ids the line answers; a batch line also marks each of them. */
  ids: readonly string[]
  /** A ⏸ row's selection when sent (restored on remount). */
  selection?: InboxAwaitingSelection
}

/**
 * Sends answer lines for one Inbox: to `auto` directly; with several targets the user picks one
 * first (`pending`); with none, nothing is sent. T0942: a line that went out (`sent` / `held`) is
 * recorded under `scope` (the workspace folder) for the「已送出」mark.
 */
function useAnswerSender(targets: Targets, scope: string, menu?: InboxMenuInfo, questionsFor?: (text: string, target: InboxAnswerTarget) => InboxQuestionInfo[]) {
  const [statuses, setStatuses] = useState<Record<string, Status>>({})
  // the send waiting for the user to pick a Tower (`TargetChooser` under `itemId`); T1129: a「送出勾選」batch too
  const [pending, setPending] = useState<{ itemId: string; run: (target: InboxAnswerTarget) => Promise<unknown> } | null>(null)

  const deliver = async (itemId: string, text: string, info: SentInfo, target: InboxAnswerTarget): Promise<boolean> => {
    setStatuses(prev => ({ ...prev, [itemId]: { status: 'sending' } }))
    // T1126: the line's question infos, only when CT declares `menu` (sent only when non-empty)
    const questions = menu !== undefined ? questionsFor?.(text, target) : undefined
    const outcome = questions && questions.length > 0
      ? await sendInboxAnswer(target, text, menu, questions)
      : await sendInboxAnswer(target, text, menu) // T0968: `menu` only when CT declares it
    setStatuses(prev => ({ ...prev, [itemId]: outcome }))
    if (outcome.status !== 'sent' && outcome.status !== 'held') return false
    const at = Date.now()
    // T0966: a held line remembers its queue item, so the mark can say why it still waits
    const hold = outcome.status === 'held' && outcome.holdId && target.kind === 'tab'
      ? { hold: { terminalId: target.id, holdId: outcome.holdId } }
      : {}
    recordInboxSent(scope, info.key, { text, at, status: outcome.status, ids: info.ids, selection: info.selection, ...hold })
    // a batch line marks each of its rows too (no selection: the row's own choice is not what went out)
    if (info.ids.length > 1 || info.ids[0] !== info.key) {
      for (const id of info.ids) recordInboxSent(scope, id, { text, at, status: outcome.status, ids: [id], ...hold })
    }
    return true
  }

  const send = async (itemId: string, text: string, info: SentInfo): Promise<boolean> => {
    if (targets.auto) return deliver(itemId, text, info, targets.auto)
    if (targets.targets.length === 0) {
      setStatuses(prev => ({ ...prev, [itemId]: { status: 'no-target' } }))
      return false
    }
    setPending({ itemId, run: target => deliver(itemId, text, info, target) })
    return false
  }

  /**
   * T1129: the「送出勾選」batch — every row's line in one message (`sendInboxAnswerLines`; line by line when the Tower
   * cannot take it). Each row gets its own status and, sent / held, its own「已送出」record (its line and selection,
   * then `pin`); a failed row is not recorded. `onDone` gets the result (after the user picked a Tower, if asked).
   */
  const deliverLines = async (rows: readonly CheckedRowLine[], target: InboxAnswerTarget, onDone: (result: InboxAnswerLinesResult) => void) => {
    setStatuses(prev => {
      const next: Record<string, Status> = { ...prev, [SEND_CHECKED_KEY]: { status: 'sending' } }
      for (const row of rows) next[row.id] = { status: 'sending' }
      return next
    })
    const result = await sendInboxAnswerLines(
      target,
      rows.map(row => row.line),
      menu, // T0968: only when CT declares it
      menu !== undefined && questionsFor ? (text: string) => questionsFor(text, target) : undefined, // T1126
    )
    const at = Date.now()
    setStatuses(prev => {
      const next = { ...prev }
      delete next[SEND_CHECKED_KEY]
      rows.forEach((row, i) => { next[row.id] = result.outcomes[i] ?? { status: 'failed', reason: 'unknown' } })
      return next
    })
    rows.forEach((row, i) => {
      const outcome = result.outcomes[i]
      if (!outcome || (outcome.status !== 'sent' && outcome.status !== 'held')) return
      const hold = outcome.status === 'held' && outcome.holdId && target.kind === 'tab'
        ? { hold: { terminalId: target.id, holdId: outcome.holdId } }
        : {}
      recordInboxSent(scope, row.id, { text: row.line, at, status: outcome.status, ids: [row.id], selection: row.selection, ...hold })
      row.pin()
    })
    onDone(result)
  }

  const sendLines = (rows: readonly CheckedRowLine[], onDone: (result: InboxAnswerLinesResult) => void): void => {
    if (targets.auto) { void deliverLines(rows, targets.auto, onDone); return }
    if (targets.targets.length === 0) {
      setStatuses(prev => ({ ...prev, [SEND_CHECKED_KEY]: { status: 'no-target' } }))
      return
    }
    setPending({ itemId: SEND_CHECKED_KEY, run: target => deliverLines(rows, target, onDone) })
  }

  const choose = async (target: InboxAnswerTarget | null) => {
    const current = pending
    setPending(null)
    if (current && target) await current.run(target)
  }

  return { statuses, pending, send, sendLines, choose }
}

/** T1129: the key the「送出勾選」status / Tower chooser of a list is kept under (never a `U-n` / `A-n`). */
const SEND_CHECKED_KEY = '__send_checked__'

/**
 * T1129: what a row would send now — exactly the line its own 送出 (⏸) /「完成」or the open「失敗」box (🙋) sends, the
 * selection it is recorded with, and `pin` (what the row does after its own send: keep the shown choice / close the
 * 失敗 box); `missing` = the row has nothing to send now (its 送出 is disabled, an empty「其他」/ 失敗 box).
 */
type RowLine = { line: string; selection?: InboxAwaitingSelection; pin: () => void } | { missing: true }
type CheckedRowLine = { id: string; line: string; selection?: InboxAwaitingSelection; pin: () => void }
/** T1129: per list, each mounted row's `RowLine` getter (rows keep their own state; the toolbar reads it when used). */
type RowLineRegistry = Map<string, () => RowLine>

/** T1129: registers row `id`'s getter (the latest render's) while the row is mounted. */
function useRowLine(registry: RowLineRegistry | undefined, id: string, get: () => RowLine): void {
  useLayoutEffect(() => {
    if (!registry) return
    registry.set(id, get)
    return () => { if (registry.get(id) === get) registry.delete(id) }
  })
}

/** T1129: the checked rows' lines in list order, and the checked ids with nothing to send. */
function collectRowLines(registry: RowLineRegistry, ids: readonly string[]): { rows: CheckedRowLine[]; missing: string[] } {
  const rows: CheckedRowLine[] = []
  const missing: string[] = []
  for (const id of ids) {
    const got = registry.get(id)?.()
    if (!got || 'missing' in got) missing.push(id)
    else rows.push({ id, ...got })
  }
  return { rows, missing }
}

function StatusLine({ status }: { status: Status | undefined }) {
  const { t } = useTranslation()
  if (!status) return null
  const text = status.status === 'failed'
    ? t('inbox.answer.failed', { reason: status.reason })
    : t(`inbox.answer.${status.status}`)
  return <div className={`inbox-answer-status inbox-answer-${status.status}`} data-inbox-answer-status={status.status}>{text}</div>
}

/**
 * T0942: the live status and the「已送出」mark of a row / a batch toolbar. A `sent` / `held` outcome is
 * shown by the mark (it carries `data-inbox-answer-status` then); sending / failures keep their status
 * line, above an earlier mark. 🔴 The line is drawn as text only.
 */
function AnswerStatus({ status, sent, id }: { status: Status | undefined; sent: InboxSentRecord | undefined; id: string }) {
  const { t } = useTranslation()
  const live = status && status.status !== 'sent' && status.status !== 'held' ? status : undefined
  if (!sent) return <StatusLine status={status} />
  const values = { text: sent.text, time: formatSentClock(sent.at) }
  return (
    <>
      <StatusLine status={live} />
      <div
        className={`inbox-sent-marker inbox-sent-${sent.status}`}
        data-inbox-sent={id}
        data-inbox-sent-status={sent.status}
        {...(live ? {} : { 'data-inbox-answer-status': sent.status })}
        title={t(sent.status === 'held' ? 'inbox.answer.held' : 'inbox.answer.sent')}
      >
        {t(sent.status === 'held' ? 'inbox.answer.heldMarker' : 'inbox.answer.sentMarker', values)}
      </div>
      {sent.status === 'held' && sent.hold && <HeldAnswerReason hold={sent.hold} id={id} />}
    </>
  )
}

/** The short id(s) a sent line starts with (`U-3：` / `A-2：` / a batch's `U-1、U-3：`). */
const SENT_LINE_IDS = /^[UA]-\d+(?:、[UA]-\d+)*[：:]([\s\S]*)$/

/**
 * T1102 (PR #34 reference): the answer a collapsed card shows — the sent line without its short id(s) (the
 * card's head already says which item it is). 🔴 A single-choice code becomes「<代號> <選項文字>」only when the
 * user picked that option (the recorded selection: not「其他」, not multiple choice, `choice` = the code); a free
 * answer that happens to equal a code, a multiple-choice `A、C`, 放棄 / 略過 and batch lines show as sent.
 */
function rowSentAnswer(sent: InboxSentRecord, options?: ReadonlyArray<{ code: string; label: string }> | null): string {
  const match = SENT_LINE_IDS.exec(sent.text)
  const payload = match ? match[1] : sent.text
  const selection = sent.selection
  if (options && selection && !selection.other && selection.checks === null && selection.choice === payload) {
    const picked = options.find(option => option.code === payload)
    if (picked) return `${picked.code} ${picked.label}`
  }
  return payload
}

/**
 * T1102: a sent row's expanded / collapsed state. A row starts collapsed whenever it has a record; the user
 * expands the record they are looking at (`opened` = that record object; `recordInboxSent` stores a new object
 * for every line that goes out), so a new record (a resend, a batch line) folds the row again and a failed resend
 * (no new record) leaves it open.
 */
function useSentCollapse(sent: InboxSentRecord | undefined, chooser: ReactNode) {
  const [opened, setOpened] = useState<InboxSentRecord | null>(null)
  // a row waiting for the user to pick a Tower (`chooser`) never folds
  const collapsed = !!sent && opened !== sent && !chooser
  return {
    collapsed,
    expand: () => setOpened(sent ?? null),
    collapse: () => setOpened(null),
  }
}

/** T1102: the「✓ 已送出 · HH:MM」/「✓ 已排入待送 · HH:MM」pill of a sent row's head. */
function SentPill({ sent, id }: { sent: InboxSentRecord; id: string }) {
  const { t } = useTranslation()
  return (
    <span className={`inbox-sent-pill inbox-sent-pill-${sent.status}`} data-inbox-sent-pill={id}>
      {t(sent.status === 'held' ? 'inbox.answer.heldPill' : 'inbox.answer.sentPill', { time: formatSentClock(sent.at) })}
    </span>
  )
}

/** T1102: the expanded sent row's head controls (the pill and「收合 ▴」). */
function SentHeadControls({ sent, id, onCollapse }: { sent: InboxSentRecord; id: string; onCollapse: () => void }) {
  const { t } = useTranslation()
  return (
    <span className="inbox-entry-head-right">
      <SentPill sent={sent} id={id} />
      <button type="button" className="inbox-btn inbox-sent-toggle" data-inbox-sent-toggle={id} aria-expanded={true} onClick={onCollapse}>
        {t('inbox.answer.collapseSent')}
      </button>
    </span>
  )
}

function entryClassName(sent: InboxSentRecord | undefined, collapsed: boolean): string {
  return [
    'inbox-item',
    'inbox-entry',
    sent ? `inbox-entry-sent inbox-entry-${sent.status}` : '',
    collapsed ? 'inbox-entry-collapsed' : '',
  ].filter(Boolean).join(' ')
}

/**
 * T1102 (PR #34 reference, D826 / D833): a sent ⏸ / 🙋 row folded into a compact card — the head (check box
 * when `dismiss`, id, work order / ref, the status pill), the summary on one clamped line, then「回答：<answer>」
 * and「修改 / 重送 ▾」. The line that went out (short ids, T1073) is the answer's tooltip and is shown in full
 * once expanded. Keeps `data-inbox-sent` / `data-inbox-sent-status` / `data-inbox-answer-status` and the held
 * reason (T0966). 🔴 Text nodes and `<button>` only. A plain function (not a component), so the row keeps its
 * `<li>` element when it folds / unfolds.
 */
function sentCard(t: TFunction, { rowAttr, id, shownId, tag, text, sent, answer, status, onExpand, check, links }: {
  /** `data-inbox-awaiting` / `data-inbox-action`. */
  rowAttr: 'data-inbox-awaiting' | 'data-inbox-action'
  id: string
  shownId: string
  /** The work order / ref tag value. */
  tag: string | undefined
  /** The summary / title. */
  text: string
  sent: InboxSentRecord
  answer: string
  status: Status | undefined
  onExpand: () => void
  /** PLAN-069 `dismiss`: the batch check box stays usable while folded. */
  check: ReactNode
  links: InboxRefLinks
}): ReactNode {
  const live = status && status.status !== 'sent' && status.status !== 'held' ? status : undefined
  const note = t(sent.status === 'held' ? 'inbox.answer.held' : 'inbox.answer.sent')
  return (
    <li className={entryClassName(sent, true)} {...{ [rowAttr]: id }} data-inbox-collapsed="true">
      <div className="inbox-entry-head">
        {check}
        <span className="inbox-item-id">{shownId}</span>
        {tag && <InboxRefTag value={tag} links={links} />}
        <SentPill sent={sent} id={id} />
      </div>
      <div className="inbox-entry-summary inbox-entry-summary-clamped" data-inbox-summary={id} title={text}>
        <InboxRefText text={text} links={links} />
      </div>
      <StatusLine status={live} />
      <div className="inbox-sent-collapsed-row">
        <div
          className={`inbox-sent-inline inbox-sent-${sent.status}`}
          data-inbox-sent={id}
          data-inbox-sent-status={sent.status}
          {...(live ? {} : { 'data-inbox-answer-status': sent.status })}
          title={`${sent.text} — ${note}`}
        >
          {t('inbox.answer.sentAnswer', { text: answer })}
        </div>
        <button type="button" className="inbox-btn inbox-sent-toggle" data-inbox-sent-toggle={id} aria-expanded={false} onClick={onExpand}>
          {t('inbox.answer.editResend')}
        </button>
      </div>
      {sent.status === 'held' && sent.hold && <HeldAnswerReason hold={sent.hold} id={id} />}
    </li>
  )
}

/**
 * T0966 (U-58: A): under a「已排入待送」mark, why the answer still waits — the same text as the Tower
 * thumbnail's 📨 menu (`notifyHoldReasonKey`: 你在輸入 / 你在閱讀 / 等你回答對話框 / 排隊). Shown only while
 * the answer's queue item is still in the tab's queue and the tab reports a reason (contract-2 Tower);
 * otherwise nothing — the mark stays as before. 🔴 Reads the renderer's notify-hold store only.
 */
function HeldAnswerReason({ hold, id }: { hold: { terminalId: string; holdId: string }; id: string }) {
  const { t } = useTranslation()
  const items = useNotifyHold(hold.terminalId)
  const reason = useNotifyHoldReason(hold.terminalId)
  if (!reason || !items.some(item => item.holdId === hold.holdId)) return null
  return (
    <div
      className="inbox-sent-hold-reason"
      data-inbox-sent-hold-reason={id}
      data-reason={reason}
      style={{ fontSize: 12, padding: '2px 6px 0 9px', color: 'var(--text-secondary)', whiteSpace: 'normal' }}
    >
      {t('inbox.answer.heldReason', { reason: t(notifyHoldReasonKey(reason)) })}
    </div>
  )
}

function TargetChooser({ targets, onChoose }: { targets: InboxAnswerTarget[]; onChoose: (target: InboxAnswerTarget | null) => void }) {
  const { t } = useTranslation()
  return (
    <div className="inbox-answer-chooser" data-inbox-target-chooser="">
      <span>{t('inbox.answer.chooseTarget')}</span>
      {targets.map(target => (
        <button key={target.id} className="inbox-btn" data-inbox-target={target.id} onClick={() => onChoose(target)}>
          {target.kind === 'panel' ? t('inbox.answer.panelTarget', { title: target.title }) : target.title}
        </button>
      ))}
      <button className="inbox-btn" onClick={() => onChoose(null)}>{t('common.cancel')}</button>
    </div>
  )
}

type DismissKind = 'awaiting' | 'action'

/** The key the batch toolbar's status / target chooser is kept under (never a `U-n` / `A-n`). */
const BATCH_KEY = '__batch__'

/**
 * PLAN-069: a row's「放棄…」/「略過…」: opens an optional one-line note with send / cancel (in the
 * page, no `window.confirm`), sends `U-n：放棄[ 文字]` / `A-n：略過[ 文字]`.
 *
 * T0929: the button and the note form are returned separately, so the button sits in the row's
 * button line and the form opens below that line (never inside it).
 */
function useDismissControl({ id, kind, busy, onAnswer }: {
  id: string
  kind: DismissKind
  busy: boolean
  onAnswer: (text: string) => Promise<boolean>
}): { button: ReactNode; form: ReactNode } {
  const { t } = useTranslation()
  const [open, setOpen] = useState(false)
  const [note, setNote] = useState('')
  const send = async () => {
    const text = dismissAnswerText([id], kind, note)
    if (text && await onAnswer(text)) {
      setOpen(false)
      setNote('')
    }
  }
  const noteLabel = t(kind === 'awaiting' ? 'inbox.dismiss.dismissNote' : 'inbox.dismiss.skipNote')
  return {
    button: (
      <button className="inbox-btn inbox-dismiss-btn" disabled={busy} data-inbox-dismiss={id} aria-expanded={open} onClick={() => setOpen(v => !v)}>
        {t(kind === 'awaiting' ? 'inbox.dismiss.dismiss' : 'inbox.dismiss.skip')}
      </button>
    ),
    form: open && (
        <div className="inbox-free inbox-dismiss-form" data-inbox-dismiss-form={id}>
          <input
            className="inbox-free-input"
            type="text"
            maxLength={900}
            value={note}
            placeholder={noteLabel}
            aria-label={noteLabel}
            data-inbox-dismiss-note={id}
            onChange={e => setNote(e.target.value)}
            onKeyDown={e => { if (e.key === 'Enter' && !e.nativeEvent.isComposing) void send() }}
          />
          <button className="inbox-btn primary" disabled={busy} data-inbox-dismiss-send={id} onClick={() => void send()}>
            {t(kind === 'awaiting' ? 'inbox.dismiss.sendDismiss' : 'inbox.dismiss.sendSkip')}
          </button>
          <button className="inbox-btn" data-inbox-dismiss-cancel={id} onClick={() => { setOpen(false); setNote('') }}>
            {t('common.cancel')}
          </button>
        </div>
    ),
  }
}

/** PLAN-069: a row's check box for the batch toolbar. */
function DismissCheck({ id, idPrefix, checked, onCheck }: { id: string; idPrefix?: string; checked: boolean; onCheck: (id: string, checked: boolean) => void }) {
  const { t } = useTranslation()
  return (
    <input
      type="checkbox"
      className="inbox-check"
      checked={checked}
      data-inbox-check={id}
      aria-label={t('inbox.dismiss.check', { id: displayInboxId(id, idPrefix) })}
      onChange={e => onCheck(id, e.target.checked)}
    />
  )
}

/**
 * PLAN-069: the list's「放棄勾選（N）」/「全部放棄」(「略過…」) toolbar: one optional note, an in-page
 * confirmation listing the ids, then one line for the list. 🔴 The ids are taken when sent: the checked
 * ones still listed, or (「全部」) every id listed then — never a wildcard or a range.
 */
/**
 * T1129: the list's「送出勾選（N）」(U-218：⏸ and 🙋 each have their own; U-219：only the checked rows). Pressing it
 * takes every checked row's line now (`collectRowLines`, the line its own 送出 would send); a row with nothing to send
 * stops the batch (a hint names it). Otherwise an in-page confirmation lists the lines (ids with the T1073 prefix; a row
 * already sent is marked「重送」) and says how they go: one message, or line by line when the Tower cannot take one.
 * Confirm takes the lines again — anything changed meanwhile is shown again, not sent.
 */
interface SendCheckedProps {
  registry: RowLineRegistry
  /** The row has a「已送出」record (sending it again is a resend). */
  isSent: (id: string) => boolean
  send: (rows: readonly CheckedRowLine[], onDone: (result: InboxAnswerLinesResult) => void) => void
  /** The batch's status while it is sent / when it found no Tower. */
  status: Status | undefined
  chooser: ReactNode
  /** Rows sent (or held): their check boxes are cleared. */
  onSent: (ids: readonly string[]) => void
}

function DismissToolbar({ kind, listedIds, checked, busy, onSend, status, sent, chooser, idPrefix, sendChecked }: {
  kind: DismissKind
  listedIds: readonly string[]
  /** T1073: the project prefix the confirmation shows the ids with (the line sent stays short). */
  idPrefix?: string
  checked: ReadonlySet<string>
  busy: boolean
  /** T0942: `ids` = the ids the line answers (each row is marked「已送出」too). */
  onSend: (text: string, ids: readonly string[]) => Promise<boolean>
  status: Status | undefined
  /** T0942: the list's last batch line that went out. */
  sent: InboxSentRecord | undefined
  chooser: ReactNode
  /** T1129:「送出勾選」(absent: not drawn). */
  sendChecked?: SendCheckedProps
}) {
  const { t } = useTranslation()
  const [mode, setMode] = useState<'checked' | 'all' | null>(null)
  const [note, setNote] = useState('')
  // T1129: the「送出勾選」confirmation (the lines shown), a stop hint, and the last batch's result
  const [sendRows, setSendRows] = useState<CheckedRowLine[] | null>(null)
  const [sendHint, setSendHint] = useState<{ key: 'missing' | 'tooMany' | 'changed'; ids?: string[] } | null>(null)
  const [sendResult, setSendResult] = useState<{ mode: 'one' | 'lines'; count: number; sent: number; held: number } | null>(null)
  const checkedIds = listedIds.filter(id => checked.has(id))
  const idsOf = (which: 'checked' | 'all') => (which === 'all' ? [...listedIds] : checkedIds)
  const awaiting = kind === 'awaiting'
  const send = async () => {
    if (!mode) return
    const ids = idsOf(mode)
    const text = dismissAnswerText(ids, kind, note)
    if (!text) { setMode(null); return }
    if (await onSend(text, ids)) {
      setMode(null)
      setNote('')
    }
  }
  /** T1129: the checked rows' lines now, or why the batch cannot go (the hint is shown, nothing is sent). */
  const takeRows = (): CheckedRowLine[] | null => {
    if (!sendChecked) return null
    const { rows, missing } = collectRowLines(sendChecked.registry, checkedIds)
    if (missing.length > 0) { setSendHint({ key: 'missing', ids: missing }); return null }
    if (rows.length === 0) return null
    if (rows.length > INBOX_ANSWER_MAX_LINES || rows.map(row => row.line).join('\n').length > INBOX_MULTI_ANSWER_MAX_CHARS) {
      setSendHint({ key: 'tooMany' })
      return null
    }
    return rows
  }
  const openSend = () => {
    setMode(null)
    setSendHint(null)
    setSendResult(null)
    setSendRows(takeRows())
  }
  const confirmSend = () => {
    if (!sendChecked || !sendRows) return
    setSendHint(null)
    const rows = takeRows()
    if (!rows) { setSendRows(null); return }
    // a row changed (or was checked / unchecked) while the confirmation was open → show the new lines, send nothing
    if (rows.length !== sendRows.length || rows.some((row, i) => row.id !== sendRows[i].id || row.line !== sendRows[i].line)) {
      setSendRows(rows)
      setSendHint({ key: 'changed' })
      return
    }
    setSendRows(null)
    sendChecked.send(rows, result => {
      const done = rows.filter((_, i) => result.outcomes[i]?.status === 'sent' || result.outcomes[i]?.status === 'held').map(row => row.id)
      setSendResult({
        mode: result.mode,
        count: rows.length,
        sent: result.outcomes.filter(outcome => outcome.status === 'sent').length,
        held: result.outcomes.filter(outcome => outcome.status === 'held').length,
      })
      sendChecked.onSent(done)
    })
  }
  const sendBusy = sendChecked?.status?.status === 'sending'
  const noteLabel = t(awaiting ? 'inbox.dismiss.dismissNote' : 'inbox.dismiss.skipNote')
  const shown = mode ? idsOf(mode) : []
  return (
    <div className="inbox-dismiss-toolbar" data-inbox-dismiss-toolbar={kind}>
      <div className="inbox-actions-row">
        {sendChecked && (
          <button
            className="inbox-btn primary"
            disabled={busy || sendBusy || checkedIds.length === 0}
            data-inbox-send-checked={kind}
            onClick={openSend}
          >
            {t('inbox.sendChecked.button', { count: checkedIds.length })}
          </button>
        )}
        <button className="inbox-btn" disabled={busy || checkedIds.length === 0} data-inbox-dismiss-checked={kind} onClick={() => { setSendRows(null); setMode('checked') }}>
          {t(awaiting ? 'inbox.dismiss.dismissChecked' : 'inbox.dismiss.skipChecked', { count: checkedIds.length })}
        </button>
        <button className="inbox-btn" disabled={busy || listedIds.length === 0} data-inbox-dismiss-all={kind} onClick={() => { setSendRows(null); setMode('all') }}>
          {t(awaiting ? 'inbox.dismiss.dismissAll' : 'inbox.dismiss.skipAll')}
        </button>
      </div>
      {mode && (
        <div className="inbox-dismiss-confirm" data-inbox-dismiss-confirm={shown.join(',')}>
          <div>{t(awaiting ? 'inbox.dismiss.confirmDismiss' : 'inbox.dismiss.confirmSkip', { ids: shown.map(id => displayInboxId(id, idPrefix)).join('、') })}</div>
          <div className="inbox-free">
            <input
              className="inbox-free-input"
              type="text"
              maxLength={900}
              value={note}
              placeholder={noteLabel}
              aria-label={noteLabel}
              data-inbox-dismiss-batch-note={kind}
              onChange={e => setNote(e.target.value)}
            />
            <button className="inbox-btn primary" disabled={busy || shown.length === 0} data-inbox-dismiss-batch-send={kind} onClick={() => void send()}>
              {t('inbox.dismiss.confirm')}
            </button>
            <button className="inbox-btn" data-inbox-dismiss-batch-cancel={kind} onClick={() => { setMode(null); setNote('') }}>
              {t('common.cancel')}
            </button>
          </div>
        </div>
      )}
      {/* T1129:「送出勾選」— why it did not go, the confirmation, the Tower chooser, the result */}
      {sendChecked && sendHint && (
        <div className="inbox-muted inbox-send-hint" data-inbox-send-hint={sendHint.key} {...(sendHint.ids ? { 'data-inbox-send-missing': sendHint.ids.join(',') } : {})}>
          {sendHint.key === 'missing'
            ? t(awaiting ? 'inbox.sendChecked.missingAwaiting' : 'inbox.sendChecked.missingAction', { ids: (sendHint.ids ?? []).map(id => displayInboxId(id, idPrefix)).join('、') })
            : sendHint.key === 'tooMany'
              ? t('inbox.sendChecked.tooMany', { lines: INBOX_ANSWER_MAX_LINES, chars: INBOX_MULTI_ANSWER_MAX_CHARS })
              : t('inbox.sendChecked.changed')}
        </div>
      )}
      {sendChecked && sendRows && (
        <div className="inbox-dismiss-confirm inbox-send-confirm" data-inbox-send-confirm={sendRows.map(row => row.id).join(',')}>
          <div>{t('inbox.sendChecked.confirm', { count: sendRows.length })}</div>
          <ul className="inbox-send-lines">
            {sendRows.map(row => (
              <li key={row.id} className="inbox-send-line" data-inbox-send-line={row.id}>
                <span className="inbox-send-line-text">{displayInboxLine(row.line, idPrefix)}</span>
                {sendChecked.isSent(row.id) && (
                  <span className="inbox-item-tag inbox-send-resend" data-inbox-send-resend={row.id}>{t('inbox.sendChecked.resend')}</span>
                )}
              </li>
            ))}
          </ul>
          <div className="inbox-muted" data-inbox-send-how={sendRows.length}>
            {t(sendRows.length > 1 ? 'inbox.sendChecked.howMany' : 'inbox.sendChecked.howOne', { count: sendRows.length })}
          </div>
          <div className="inbox-actions-row">
            <button className="inbox-btn primary" disabled={busy || sendBusy} data-inbox-send-batch-send={kind} onClick={confirmSend}>
              {t('inbox.sendChecked.confirmSend')}
            </button>
            <button className="inbox-btn" data-inbox-send-batch-cancel={kind} onClick={() => { setSendRows(null); setSendHint(null) }}>
              {t('common.cancel')}
            </button>
          </div>
        </div>
      )}
      {sendChecked?.chooser}
      {sendChecked && <StatusLine status={sendChecked.status} />}
      {sendChecked && sendResult && (
        <div className="inbox-muted inbox-send-result" data-inbox-send-result={sendResult.mode} data-inbox-send-count={sendResult.count}>
          {t(sendResult.mode === 'one'
            ? (sendResult.held > 0 ? 'inbox.sendChecked.resultOneHeld' : sendResult.sent > 0 ? 'inbox.sendChecked.resultOne' : 'inbox.sendChecked.resultFailed')
            : 'inbox.sendChecked.resultLines', { count: sendResult.count, done: sendResult.sent + sendResult.held })}
        </div>
      )}
      {chooser}
      <AnswerStatus status={status} sent={sent} id={batchSentKey(kind)} />
    </div>
  )
}

/** PLAN-069: the batch check boxes of one list (ids no longer listed are simply not sent). */
function useChecked() {
  const [checked, setChecked] = useState<Set<string>>(() => new Set())
  const onCheck = (id: string, on: boolean) => setChecked(prev => {
    const next = new Set(prev)
    if (on) next.add(id)
    else next.delete(id)
    return next
  })
  const clear = () => setChecked(new Set())
  return { checked, onCheck, clear }
}

/** "另有 N 筆" below a list cut at `INBOX_LIST_RENDER_MAX` (§3). */
function MoreLine({ total }: { total: number }) {
  const { t } = useTranslation()
  if (total <= INBOX_LIST_RENDER_MAX) return null
  return <div className="inbox-muted" data-inbox-more={total - INBOX_LIST_RENDER_MAX}>{t('inbox.more', { count: total - INBOX_LIST_RENDER_MAX })}</div>
}

function SkippedLine({ count }: { count: number }) {
  const { t } = useTranslation()
  if (count <= 0) return null
  return <div className="inbox-muted" data-inbox-skipped={count}>{t('inbox.skipped', { count })}</div>
}

function AwaitingRow({ item, onAnswer, status, sent, chooser, dismiss, checked, onCheck, links, menuHint = false, menuPendingHint = false, idPrefix, lineRegistry }: {
  item: AwaitingItem & { waitingOrders: string[] }
  /** T1129: where the row tells「送出勾選」the line its 送出 would send now. */
  lineRegistry?: RowLineRegistry
  /** T1073: the project prefix the id is shown with (`XX-U-48`); answers stay short. */
  idPrefix?: string
  /** T0968: the Tower asks this item in its open menu now (`inboxMenuHintIds`) → one hint line. */
  menuHint?: boolean
  /** T1126: the host would hold an answer to this item now (its menu is about to open) → one hint line. */
  menuPendingHint?: boolean
  /** T0930: the found file references (links in the tag and the summary). */
  links: InboxRefLinks
  /** T0942: `selection` = what the row showed when sent (recorded with the「已送出」mark). */
  onAnswer: (text: string, selection?: InboxAwaitingSelection) => Promise<boolean>
  status: Status | undefined
  /** T0942: the item's「已送出」record (this run, memory only). */
  sent: InboxSentRecord | undefined
  chooser: ReactNode
  /** PLAN-069: `inbox_features` lists `dismiss` → check box + 放棄…. */
  dismiss: boolean
  checked: boolean
  onCheck: (id: string, checked: boolean) => void
}) {
  const { t } = useTranslation()
  // T0942: a row mounted again starts from what it was sent with
  const saved = sent?.selection
  const [choice, setChoice] = useState<string | null>(() => saved?.choice ?? null)
  // T0937:「其他（自由回答）」picked (never the default, never marked 推薦)
  const [other, setOther] = useState(() => saved?.other ?? false)
  const [otherText, setOtherText] = useState(() => saved?.otherText ?? '')
  // PLAN-069: the recommended option is selected until the user picks one;
  // T0942: only while the row was never sent (a sent row shows what went out, or what the user picked since)
  const selected = other ? null : (choice ?? (sent ? null : item.recommended ?? null))
  // T0938: a multiple-choice item (`awaitingIsMulti`); null = untouched → the recommended codes are checked
  const multi = item.multi === true && !!item.options
  const [checks, setChecks] = useState<ReadonlySet<string> | null>(() => (saved?.checks ? new Set(saved.checks) : null))
  const checkedCodes: ReadonlySet<string> = other ? new Set() : (checks ?? new Set(sent ? [] : item.recommendedCodes ?? []))
  const [free, setFree] = useState(() => saved?.free ?? '')
  const sourceKey = awaitingSourceLabelKey(item.source)
  const shownId = displayInboxId(item.id, idPrefix)
  const busy = status?.status === 'sending'
  // T1102: a sent row folds into a compact card (a new record folds it again)
  const fold = useSentCollapse(sent, chooser)
  const dismissControl = useDismissControl({ id: item.id, kind: 'awaiting', busy, onAnswer: text => onAnswer(text) })
  // T0942: nothing is reset after sending; the shown default is pinned first, so it stays once the row is
  // marked sent (the 推薦 default no longer applies then)
  const sendLine = async (line: string) => {
    const pinned = other ? choice : selected
    const pinnedChecks = multi && !other ? [...checkedCodes] : null
    if (!other) {
      setChoice(pinned)
      if (pinnedChecks) setChecks(new Set(pinnedChecks))
    }
    await onAnswer(line, { choice: pinned, checks: pinnedChecks, other, otherText, free })
  }
  const submit = async (answer: string) => {
    if (!answer.trim()) return
    await sendLine(awaitingAnswerText(item.id, answer))
  }
  const pick = (code: string) => { setOther(false); setChoice(code) }
  // T0938: checking an option clears「其他」; picking「其他」clears every check (never a mixed answer)
  const toggle = (code: string, on: boolean) => {
    const next = new Set(checkedCodes)
    if (on) next.add(code)
    else next.delete(code)
    setOther(false)
    setChecks(next)
  }
  const pickOther = (on: boolean) => {
    if (on) setChecks(new Set())
    setOther(on)
  }
  const canSend = other ? !!otherText.trim() : multi ? checkedCodes.size > 0 : !!selected
  const sendChoice = () => {
    if (other) void submit(otherText)
    else if (multi) {
      const line = item.options ? multiAnswerText(item.id, checkedCodes, item.options) : null
      if (line) void sendLine(line)
    } else if (selected) void submit(selected)
  }
  // T1129: the line 送出 would send now (same rules as `sendChoice` / the free box), for「送出勾選」; after the batch
  // sent it, the row keeps the shown choice exactly as after its own send (`sendLine`)
  useRowLine(lineRegistry, item.id, () => {
    const pinned = other ? choice : selected
    const pinnedChecks = multi && !other ? [...checkedCodes] : null
    let line: string | null = null
    if (item.options && other) line = otherText.trim() ? awaitingAnswerText(item.id, otherText) : null
    else if (item.options && multi) line = multiAnswerText(item.id, checkedCodes, item.options)
    else if (item.options) line = selected ? awaitingAnswerText(item.id, selected) : null
    else line = free.trim() ? awaitingAnswerText(item.id, free) : null
    if (!line) return { missing: true }
    return {
      line,
      selection: { choice: pinned, checks: pinnedChecks, other, otherText, free },
      pin: () => {
        if (other) return
        setChoice(pinned)
        if (pinnedChecks) setChecks(new Set(pinnedChecks))
      },
    }
  })
  // T0942: a sent row's 送出 sends a new line (no confirmation)
  const sendLabel = t(sent ? 'inbox.answer.resend' : 'inbox.answer.send')
  const recommendedMark = (code: string) => (
    <span className="inbox-option-recommended" data-inbox-recommended={code}>{t('inbox.recommended')}</span>
  )
  // T0937: the「其他」box below the option list (single and, T0938, multiple choice share it)
  const otherBox = (
    <>
      <input
        className="inbox-free-input"
        type="text"
        maxLength={900}
        value={otherText}
        placeholder={t('inbox.answer.freePlaceholder')}
        aria-label={t('inbox.answer.other')}
        data-inbox-other-input={item.id}
        autoFocus
        onChange={e => setOtherText(e.target.value)}
        onKeyDown={e => { if (e.key === 'Enter' && !e.nativeEvent.isComposing) void submit(otherText) }}
      />
      {/* CT reads an answer starting with the word 放棄 / 略過 as giving up (its rule, `isDismissAnswer`); a hint, never a block */}
      {isDismissAnswer(otherText) && (
        <div className="inbox-muted inbox-other-hint" data-inbox-other-hint={item.id}>{t('inbox.answer.otherDismissHint')}</div>
      )}
    </>
  )
  // T0929: 送出 and 放棄… share one line of their own, after the options / the answer box
  const buttons = (sendButton: ReactNode) => (
    <div className="inbox-actions-row inbox-entry-buttons" data-inbox-entry-buttons={item.id}>
      {sendButton}
      {dismiss && dismissControl.button}
    </div>
  )
  const check = dismiss && <DismissCheck id={item.id} idPrefix={idPrefix} checked={checked} onCheck={onCheck} />
  if (fold.collapsed && sent) {
    return sentCard(t, {
      rowAttr: 'data-inbox-awaiting',
      id: item.id,
      shownId,
      tag: item.workorder,
      text: item.summary,
      sent,
      answer: rowSentAnswer(sent, item.options),
      status,
      onExpand: fold.expand,
      check,
      links,
    })
  }
  return (
    <li className={entryClassName(sent, false)} data-inbox-awaiting={item.id}>
      <div className="inbox-entry-head">
        {check}
        <span className="inbox-item-id">{shownId}</span>
        {item.workorder && <InboxRefTag value={item.workorder} links={links} />}
        {item.source && <span className="inbox-item-tag" title={item.source}>{sourceKey ? t(sourceKey) : item.source}</span>}
        {item.kind && <span className="inbox-item-tag">{item.kind}</span>}
        {sent && <SentHeadControls sent={sent} id={item.id} onCollapse={fold.collapse} />}
      </div>
      {/* T0929: the summary is its own full-width block below the head line */}
      <div className="inbox-entry-summary" data-inbox-summary={item.id}><InboxRefText text={item.summary} links={links} /></div>
      {/* T0968: a hint only — the buttons and the send path are unchanged */}
      {menuHint && <div className="inbox-muted inbox-menu-hint" data-inbox-menu-hint={item.id}>{t('inbox.answer.menuOpenHint')}</div>}
      {/* T1126: the menu of a question just asked has not opened yet; an answer waits for it */}
      {!menuHint && menuPendingHint && <div className="inbox-muted inbox-menu-hint" data-inbox-menu-pending-hint={item.id}>{t('inbox.answer.menuPendingHint')}</div>}
      {item.options && multi ? (
        // T0938: multiple choice — check boxes (`role="group"`), every recommended code checked by default
        <div className="inbox-answer-block inbox-options">
          <div className="inbox-muted inbox-multi-hint" data-inbox-multi-hint={item.id}>{t('inbox.answer.multiHint')}</div>
          <div className="inbox-option-list" role="group" aria-label={shownId} data-inbox-option-list={item.id} data-inbox-multi={item.id}>
            {item.options.map(option => (
              <label key={option.code} className="inbox-option" data-inbox-option={option.code}>
                <input
                  type="checkbox"
                  name={`inbox-${item.id}`}
                  checked={checkedCodes.has(option.code)}
                  onChange={e => toggle(option.code, e.target.checked)}
                />
                <span className="inbox-option-code">{option.code}</span> <span className="inbox-option-label">{option.label}</span>
                {item.recommendedCodes?.includes(option.code) && recommendedMark(option.code)}
              </label>
            ))}
            {/* T0937 / T0938: the last option is a free answer, exclusive with the checks */}
            <label className="inbox-option inbox-option-other" data-inbox-option-other={item.id}>
              <input
                type="checkbox"
                name={`inbox-${item.id}`}
                checked={other}
                onChange={e => pickOther(e.target.checked)}
              />
              <span className="inbox-option-label">{t('inbox.answer.other')}</span>
            </label>
          </div>
          {other && otherBox}
          {buttons(
            <button className="inbox-btn primary" disabled={!canSend || busy} onClick={sendChoice}>
              {sendLabel}
            </button>,
          )}
        </div>
      ) : item.options ? (
        <div className="inbox-answer-block inbox-options">
          <div className="inbox-option-list" role="radiogroup" aria-label={shownId} data-inbox-option-list={item.id}>
            {item.options.map(option => (
              <label key={option.code} className="inbox-option" data-inbox-option={option.code}>
                <input
                  type="radio"
                  name={`inbox-${item.id}`}
                  checked={selected === option.code}
                  onChange={() => pick(option.code)}
                />
                <span className="inbox-option-code">{option.code}</span> <span className="inbox-option-label">{option.label}</span>
                {item.recommended === option.code && recommendedMark(option.code)}
              </label>
            ))}
            {/* T0937: the last option is a free answer (`U-n：<文字>`); no `data-inbox-option` (not a CT code) */}
            <label className="inbox-option inbox-option-other" data-inbox-option-other={item.id}>
              <input
                type="radio"
                name={`inbox-${item.id}`}
                checked={other}
                onChange={() => setOther(true)}
              />
              <span className="inbox-option-label">{t('inbox.answer.other')}</span>
            </label>
          </div>
          {other && otherBox}
          {buttons(
            <button className="inbox-btn primary" disabled={!canSend || busy} onClick={sendChoice}>
              {sendLabel}
            </button>,
          )}
        </div>
      ) : (
        <div className="inbox-answer-block inbox-free">
          {item.optionsInvalid && <div className="inbox-muted">{t('inbox.answer.optionsInvalid')}</div>}
          <input
            className="inbox-free-input"
            type="text"
            maxLength={900}
            value={free}
            placeholder={t('inbox.answer.freePlaceholder')}
            aria-label={t('inbox.answer.freePlaceholder')}
            onChange={e => setFree(e.target.value)}
            onKeyDown={e => { if (e.key === 'Enter' && !e.nativeEvent.isComposing) void submit(free) }}
          />
          {/* T0938 (T0937 follow-up): the same 放棄 / 略過 hint as the「其他」box; never a block */}
          {isDismissAnswer(free) && (
            <div className="inbox-muted inbox-other-hint" data-inbox-free-hint={item.id}>{t('inbox.answer.otherDismissHint')}</div>
          )}
          {buttons(
            <button className="inbox-btn primary" disabled={!free.trim() || busy} onClick={() => void submit(free)}>
              {sendLabel}
            </button>,
          )}
        </div>
      )}
      {dismiss && dismissControl.form}
      {item.waitingOrders.length > 0 && (
        <div className="inbox-paused" data-inbox-paused={item.waitingOrders.join(',')}>
          {t('inbox.paused', { orders: item.waitingOrders.join(', ') })}
        </div>
      )}
      {chooser}
      <AnswerStatus status={status} sent={sent} id={item.id} />
      {item.createdAt && <div className="inbox-muted inbox-entry-time">{formatCtTime(item.createdAt)}</div>}
    </li>
  )
}

function ActionRow({ item, onAnswer, status, sent, chooser, dismiss, checked, onCheck, links, idPrefix, lineRegistry }: {
  item: UserAction
  /** T1129: where the row tells「送出勾選」the line it would send now. */
  lineRegistry?: RowLineRegistry
  /** T1073: the project prefix the id is shown with (`XX-A-3`); answers stay short. */
  idPrefix?: string
  /** T0930: the found file references (links in the tag and the title). */
  links: InboxRefLinks
  onAnswer: (text: string) => Promise<boolean>
  status: Status | undefined
  /** T0942: the item's「已送出」record (this run, memory only). */
  sent: InboxSentRecord | undefined
  chooser: ReactNode
  /** PLAN-069: `inbox_features` lists `dismiss` → check box + 略過…. */
  dismiss: boolean
  checked: boolean
  onCheck: (id: string, checked: boolean) => void
}) {
  const { t } = useTranslation()
  const [failing, setFailing] = useState(false)
  const [note, setNote] = useState('')
  const [copied, setCopied] = useState(false)
  const kindKey = userActionKindLabelKey(item.kind)
  const shownId = displayInboxId(item.id, idPrefix)
  const busy = status?.status === 'sending'
  // T1102: a sent row folds into a compact card (a new record folds it again)
  const fold = useSentCollapse(sent, chooser)
  const dismissControl = useDismissControl({ id: item.id, kind: 'action', busy, onAnswer })
  const sole = soleFileRef(item.command)
  const commandFile = sole ? links.get(fileRefKey(sole)) : undefined
  const copy = async () => {
    if (!item.command) return
    try {
      await navigator.clipboard.writeText(item.command)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1500)
    } catch { /* clipboard refused: nothing copied */ }
  }
  // T1129: for「送出勾選」— the open「失敗」box with a note → `A-n：失敗 <說明>` (empty → nothing to send), else `A-n：完成`
  useRowLine(lineRegistry, item.id, () => {
    if (!failing) return { line: actionAnswerText(item.id, 'done'), pin: () => {} }
    if (!note.trim()) return { missing: true }
    return { line: actionAnswerText(item.id, 'failed', note), pin: () => { setFailing(false); setNote('') } }
  })
  const check = dismiss && <DismissCheck id={item.id} idPrefix={idPrefix} checked={checked} onCheck={onCheck} />
  if (fold.collapsed && sent) {
    return sentCard(t, {
      rowAttr: 'data-inbox-action',
      id: item.id,
      shownId,
      tag: item.ref,
      text: item.title,
      sent,
      answer: rowSentAnswer(sent),
      status,
      onExpand: fold.expand,
      check,
      links,
    })
  }
  return (
    <li className={entryClassName(sent, false)} data-inbox-action={item.id}>
      <div className="inbox-entry-head">
        {check}
        <span className="inbox-item-id">{shownId}</span>
        {item.ref && <InboxRefTag value={item.ref} links={links} />}
        {item.kind && <span className="inbox-item-tag" title={item.kind}>{kindKey ? t(kindKey) : item.kind}</span>}
        {sent && <SentHeadControls sent={sent} id={item.id} onCollapse={fold.collapse} />}
      </div>
      {/* T0929: the title is its own full-width block below the head line */}
      <div className="inbox-entry-summary" data-inbox-summary={item.id}><InboxRefText text={item.title} links={links} /></div>
      {item.command && (commandFile
        ? (
          // T0936: the command is one existing file → a link and「開啟」(never「複製指令」, never run)
          <div className="inbox-command" data-inbox-command-file={item.id}>
            <code className="inbox-command-text" title={t('inbox.action.openNote')}>
              <RefLink text={item.command} target={commandFile} className="inbox-file-link" />
            </code>
            <button className="inbox-btn" data-inbox-open={item.id} title={commandFile.rel} onClick={() => openFileInFilesTab(commandFile.abs)}>
              {t('inbox.action.open')}
            </button>
          </div>
        )
        : (
          <div className="inbox-command">
            <code className="inbox-command-text" title={t('inbox.action.commandNote')}><InboxRefText text={item.command} links={links} /></code>
            <button className="inbox-btn" data-inbox-copy={item.id} onClick={() => void copy()}>
              {copied ? t('inbox.action.copied') : t('inbox.action.copy')}
            </button>
          </div>
        ))}
      <div className="inbox-actions-row inbox-entry-buttons" data-inbox-entry-buttons={item.id}>
        <button className="inbox-btn primary" disabled={busy} data-inbox-done={item.id} onClick={() => void onAnswer(actionAnswerText(item.id, 'done'))}>
          {t('inbox.action.done')}
        </button>
        <button className="inbox-btn" disabled={busy} onClick={() => setFailing(v => !v)}>{t('inbox.action.failed')}</button>
        {dismiss && dismissControl.button}
      </div>
      {dismiss && dismissControl.form}
      {failing && (
        <div className="inbox-free">
          <input
            className="inbox-free-input"
            type="text"
            maxLength={900}
            value={note}
            placeholder={t('inbox.action.failedPlaceholder')}
            aria-label={t('inbox.action.failedPlaceholder')}
            onChange={e => setNote(e.target.value)}
          />
          <button
            className="inbox-btn primary"
            disabled={busy}
            data-inbox-fail-send={item.id}
            onClick={async () => {
              if (await onAnswer(actionAnswerText(item.id, 'failed', note))) {
                setFailing(false)
                setNote('')
              }
            }}
          >
            {t(sent ? 'inbox.answer.resend' : 'inbox.answer.send')}
          </button>
        </div>
      )}
      {chooser}
      <AnswerStatus status={status} sent={sent} id={item.id} />
      {item.createdAt && <div className="inbox-muted inbox-entry-time">{formatCtTime(item.createdAt)}</div>}
    </li>
  )
}

/** The `⏸ 待你決定` list. */
export function AwaitingList({ items, skipped, targets, dismiss = false, folder = null, menu, menuHintIds = [], idPrefix }: {
  items: Array<AwaitingItem & { waitingOrders: string[] }>
  /** T1073 (CT 6.8.0): the project prefix the ids are shown with (`XX-U-48`); undefined = short. */
  idPrefix?: string
  skipped: number
  targets: Targets
  /** T0968: the Tower's `menu_open` for the host (`inboxMenuInfo`; undefined = CT does not declare `menu`). */
  menu?: InboxMenuInfo
  /** T0968: the ids the Tower asks in its open menu now (`inboxMenuHintIds`). */
  menuHintIds?: readonly string[]
  /** PLAN-069: `inbox_features` lists `dismiss`. */
  dismiss?: boolean
  /** T0930: the workspace root the file references resolve against; none → plain text. */
  folder?: string | null
}) {
  // T1126 / BUG-279: how long this window has seen each `U-n` of a line (durations; `awaitingFirstSeen`)
  const scope = folder ?? ''
  // — only for a Tower tab in a turn (attention `busy`: the host holds nothing otherwise) and only the `U-n` whose
  // menu CT has not announced (`freshQuestionCandidates`); anything else goes exactly as before (no 4th argument)
  const questionsFor = (text: string, target: InboxAnswerTarget): InboxQuestionInfo[] => {
    if (target.kind !== 'tab' || getTerminalAttention(target.id)?.busy !== true) return []
    const candidates = freshQuestionCandidates(items, menu)
    const ids = inboxAnswerIds(text).filter(id => candidates.includes(id))
    return inboxQuestionInfos(items, ids, id => awaitingFirstSeen.ageMs(scope, id, performance.now()))
  }
  const sender = useAnswerSender(targets, scope, menu, questionsFor)
  const freshHint = useInboxFreshHint(items, menu, targets.targets, scope)
  const sentMap = useInboxSentMap(folder ?? '')
  const batch = useChecked()
  const lineRegistry = useRef<RowLineRegistry>(new Map()).current // T1129
  const listed = items.slice(0, INBOX_LIST_RENDER_MAX)
  const links = useInboxFileRefs(folder, listed.flatMap(item => itemFileRefs([item.workorder], [item.summary])))
  const chooserFor = (key: string) => sender.pending?.itemId === key ? <TargetChooser targets={targets.targets} onChoose={sender.choose} /> : null
  return (
    <>
      {dismiss && listed.length > 0 && (
        <DismissToolbar
          kind="awaiting"
          idPrefix={idPrefix}
          listedIds={listed.map(item => item.id)}
          checked={batch.checked}
          busy={sender.statuses[BATCH_KEY]?.status === 'sending'}
          onSend={async (text, ids) => { const ok = await sender.send(BATCH_KEY, text, { key: batchSentKey('awaiting'), ids }); if (ok) batch.clear(); return ok }}
          status={sender.statuses[BATCH_KEY]}
          sent={sentMap.get(batchSentKey('awaiting'))}
          chooser={chooserFor(BATCH_KEY)}
          sendChecked={{
            registry: lineRegistry,
            isSent: id => sentMap.has(id),
            send: sender.sendLines,
            status: sender.statuses[SEND_CHECKED_KEY],
            chooser: chooserFor(SEND_CHECKED_KEY),
            onSent: ids => { for (const id of ids) batch.onCheck(id, false) },
          }}
        />
      )}
      <ul className="inbox-list inbox-entry-list">
        {listed.map(item => (
          <AwaitingRow
            key={item.id}
            item={item}
            status={sender.statuses[item.id]}
            sent={sentMap.get(item.id)}
            onAnswer={(text, selection) => sender.send(item.id, text, { key: item.id, ids: [item.id], selection })}
            chooser={chooserFor(item.id)}
            dismiss={dismiss}
            checked={batch.checked.has(item.id)}
            onCheck={batch.onCheck}
            links={links}
            menuHint={menuHintIds.includes(item.id) || freshHint.open.includes(item.id)}
            menuPendingHint={freshHint.fresh.includes(item.id)}
            idPrefix={idPrefix}
            lineRegistry={lineRegistry}
          />
        ))}
      </ul>
      <MoreLine total={items.length} />
      <SkippedLine count={skipped} />
    </>
  )
}

/** The `user_actions` part of `🙋 待你執行`. */
export function ActionList({ items, skipped, targets, dismiss = false, folder = null, menu, idPrefix }: {
  items: UserAction[]
  /** T1073 (CT 6.8.0): as `AwaitingList` (`XX-A-3`). */
  idPrefix?: string
  skipped: number
  targets: Targets
  /** T0968: as `AwaitingList` (an `A-n` line never closes the menu; the host holds it while the menu is open). */
  menu?: InboxMenuInfo
  /** PLAN-069: `inbox_features` lists `dismiss`. */
  dismiss?: boolean
  /** T0930: the workspace root the file references resolve against; none → plain text. */
  folder?: string | null
}) {
  const sender = useAnswerSender(targets, folder ?? '', menu)
  const sentMap = useInboxSentMap(folder ?? '')
  const batch = useChecked()
  const lineRegistry = useRef<RowLineRegistry>(new Map()).current // T1129
  const listed = items.slice(0, INBOX_LIST_RENDER_MAX)
  // T0936: the command's references too (the whole command first when it is one file)
  const links = useInboxFileRefs(folder, listed.flatMap(item => [...itemFileRefs([item.ref], [item.title]), ...commandFileRefs(item.command)]))
  const chooserFor = (key: string) => sender.pending?.itemId === key ? <TargetChooser targets={targets.targets} onChoose={sender.choose} /> : null
  return (
    <>
      {dismiss && listed.length > 0 && (
        <DismissToolbar
          kind="action"
          idPrefix={idPrefix}
          listedIds={listed.map(item => item.id)}
          checked={batch.checked}
          busy={sender.statuses[BATCH_KEY]?.status === 'sending'}
          onSend={async (text, ids) => { const ok = await sender.send(BATCH_KEY, text, { key: batchSentKey('action'), ids }); if (ok) batch.clear(); return ok }}
          status={sender.statuses[BATCH_KEY]}
          sent={sentMap.get(batchSentKey('action'))}
          chooser={chooserFor(BATCH_KEY)}
          sendChecked={{
            registry: lineRegistry,
            isSent: id => sentMap.has(id),
            send: sender.sendLines,
            status: sender.statuses[SEND_CHECKED_KEY],
            chooser: chooserFor(SEND_CHECKED_KEY),
            onSent: ids => { for (const id of ids) batch.onCheck(id, false) },
          }}
        />
      )}
      <ul className="inbox-list inbox-entry-list">
        {listed.map(item => (
          <ActionRow
            key={item.id}
            item={item}
            status={sender.statuses[item.id]}
            sent={sentMap.get(item.id)}
            onAnswer={text => sender.send(item.id, text, { key: item.id, ids: [item.id] })}
            chooser={chooserFor(item.id)}
            dismiss={dismiss}
            checked={batch.checked.has(item.id)}
            onCheck={batch.onCheck}
            links={links}
            idPrefix={idPrefix}
            lineRegistry={lineRegistry}
          />
        ))}
      </ul>
      <MoreLine total={items.length} />
      <SkippedLine count={skipped} />
    </>
  )
}

/** The `⏰ 到期提醒` list. */
export function ReminderList({ items, skipped, folder = null }: {
  items: DueReminder[]
  skipped: number
  /** T0930: the workspace root the file references resolve against; none → plain text. */
  folder?: string | null
}) {
  const { t } = useTranslation()
  const listed = items.slice(0, INBOX_LIST_RENDER_MAX)
  const links = useInboxFileRefs(folder, listed.flatMap(item => itemFileRefs([item.ref], [item.title])))
  return (
    <>
      <ul className="inbox-list">
        {listed.map(item => {
          const when = item.days > 0
            ? t('inbox.remind.overdue', { count: item.days })
            : item.days === 0 ? t('inbox.remind.today') : t('inbox.remind.dueIn', { count: -item.days })
          return (
            <li key={item.id} className="inbox-item" data-inbox-reminder={item.id}>
              {item.ref && <InboxRefTag value={item.ref} links={links} />}
              <span className="inbox-item-text" title={formatCtTime(item.dueAt)}>
                <InboxRefText text={item.title} links={links} /> · {when}{item.lastAt ? ` ${t('inbox.remind.last', { at: formatCtTime(item.lastAt) })}` : ''}
              </span>
            </li>
          )
        })}
      </ul>
      <MoreLine total={items.length} />
      <SkippedLine count={skipped} />
    </>
  )
}

/** 最近已結 (§2.1): folded by default; nothing when empty. */
export function RecentlyClosedList({ items, idPrefix }: {
  items: readonly RecentlyClosed[]
  /** T1073: the project prefix the ids are shown with (the current one). */
  idPrefix?: string
}) {
  const { t } = useTranslation()
  if (items.length === 0) return null
  return (
    <details className="inbox-recent" data-inbox-recent={items.length}>
      <summary>{t('inbox.recentlyClosed', { count: items.length })}</summary>
      <ul className="inbox-list">
        {items.map(item => (
          <li key={`${item.id}:${item.closedAt}`} className="inbox-item inbox-recent-item">
            <span className="inbox-item-id">{displayInboxId(item.id, idPrefix)}</span>
            <span className="inbox-item-text">{item.text}</span>
          </li>
        ))}
      </ul>
    </details>
  )
}

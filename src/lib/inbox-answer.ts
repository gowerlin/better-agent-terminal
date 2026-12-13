/**
 * PLAN-068 W5 / T0908 (T0902 §2.4 / §4): sending one answer line from the「待辦」(Inbox) tab.
 *
 *   target                         path
 *   contract-2 Tower tab (PTY)     `tower-inbox:answer` (local IPC, or proxied to the tab's bat-server)
 *                                  → `NotifyHoldController.enqueueAnswer` (held by a prompt / `draft`)
 *   panel Tower (Claude Agent)     window event `PANEL_TOWER_ANSWER_EVENT` → the mounted panel puts
 *                                  the line in its input box and sends it (T0815's queued send path);
 *                                  refused while the panel's input box has text (`draft`, the panel
 *                                  knows it — no guessing)
 *
 * T0968 (CT 6.4.0): `menu` = the Tower's `menu_open` as `inboxMenuInfo` built it — passed to the tab's host
 * only when given (undefined: the call is exactly T0908's), so it can tell whether the line answers the open
 * menu (Esc, then the line) or must wait for the menu to close. A panel Tower ignores it.
 *
 * T1126 / BUG-279: `questions` = how long this window has seen the line's `U-n` and whether they have options
 * (`inboxQuestionInfos`) — passed only when given and non-empty, so the host can hold an answer to a question whose
 * menu CT has not opened yet. Without them the call is exactly T0968's.
 *
 * T1129: `sendInboxAnswerLines` — the「送出勾選」batch as one message of `\n`-joined lines (a panel Tower always; a Tower
 * tab while its program has bracketed paste on), else line by line through `sendInboxAnswer`.
 *
 * 🔴 Logs ids, lengths and results only, never the line.
 */
import { checkInboxAnswerMessage, inboxAnswerLogIds, type InboxMenuInfo, type InboxQuestionInfo } from './tower-inbox'
import type { InboxAnswerTarget } from './inbox-model'

/** Window event a Claude Agent panel (its `sessionId` = the tab id) answers synchronously. */
export const PANEL_TOWER_ANSWER_EVENT = 'bat:panel-tower-answer'

export interface PanelTowerAnswerDetail {
  sessionId: string
  text: string
  /** Called by the panel before the dispatch returns. */
  respond: (result: 'sent' | 'draft') => void
}

export type InboxAnswerOutcome =
  | { status: 'sent' }
  /**
   * Waits in the Tower tab's queue (why: the tab's "📨 待送" reason). T0966: `holdId` = its queue item
   * (absent for an older host), so the row's mark can tell whether it still waits and why.
   */
  | { status: 'held'; holdId?: string }
  /** The panel's input box has text: the user sends or clears it first. */
  | { status: 'draft' }
  /** No panel with that id is mounted in this window. */
  | { status: 'not-mounted' }
  | { status: 'failed'; reason: string }

function log(message: string): void {
  try { window.electronAPI?.debug?.log?.(message) } catch { /* logging only */ }
}

/** `id=U-3`, or `id=U-1 ids=3` for a PLAN-069 batch line (ids and counts only). */
function answerId(text: string): string {
  return inboxAnswerLogIds(text)
}

/** Sends `text` to a Claude Agent panel Tower in this window. */
export function sendPanelTowerAnswer(sessionId: string, text: string): InboxAnswerOutcome {
  let result: 'sent' | 'draft' | null = null
  const detail: PanelTowerAnswerDetail = { sessionId, text, respond: (r) => { if (result === null) result = r } }
  window.dispatchEvent(new CustomEvent<PanelTowerAnswerDetail>(PANEL_TOWER_ANSWER_EVENT, { detail }))
  const outcome: InboxAnswerOutcome = result === 'sent' ? { status: 'sent' } : result === 'draft' ? { status: 'draft' } : { status: 'not-mounted' }
  log(`[tower-inbox] answer panel=${sessionId} ${answerId(text)} len=${text.length} → ${outcome.status}`)
  return outcome
}

/**
 * T1129: how a「送出勾選」batch went — `one`: as one multi-line message (every line has the message's outcome);
 * `lines`: one line at a time (`outcomes[i]` = line i's). `fallback` = why it went line by line (absent for `one`).
 */
export interface InboxAnswerLinesResult {
  mode: 'one' | 'lines'
  outcomes: InboxAnswerOutcome[]
  fallback?: 'host-refused' | 'single-line'
}

/**
 * T1129 (U-217：A / U-218): sends the answer lines of one Inbox list (the「送出勾選」batch, in list order) as ONE message
 * of `\n`-joined lines — a panel Tower's input box takes it as is; a Tower tab's host takes it only while the Tower's
 * program has bracketed paste on (else it answers `invalid`, as a bat-server before T1129 does). Refused that way →
 * every line goes on its own through `sendInboxAnswer`, in order (as if the user pressed each row's 送出). Any other
 * refusal (a draft, held-full, no host…) is the message's outcome for every line. One line → `sendInboxAnswer`.
 * `questionsFor` (T1126) gives the question infos of a text (a line or the message). Never throws.
 */
export async function sendInboxAnswerLines(
  target: InboxAnswerTarget,
  lines: readonly string[],
  menu?: InboxMenuInfo,
  questionsFor?: (text: string) => InboxQuestionInfo[] | undefined,
): Promise<InboxAnswerLinesResult> {
  const sendOne = (text: string) => {
    const questions = questionsFor?.(text)
    return questions && questions.length > 0 ? sendInboxAnswer(target, text, menu, questions) : sendInboxAnswer(target, text, menu)
  }
  if (lines.length === 0) return { mode: 'lines', outcomes: [] }
  if (lines.length === 1) return { mode: 'lines', outcomes: [await sendOne(lines[0])], fallback: 'single-line' }
  const message = lines.join('\n')
  const outcome = await sendOne(message)
  if (target.kind === 'tab' && outcome.status === 'failed' && outcome.reason === 'invalid') {
    log(`[tower-inbox] answer terminal=${target.id} lines=${lines.length} → one by one (the host took no multi-line message)`)
    const outcomes: InboxAnswerOutcome[] = []
    for (const line of lines) outcomes.push(await sendOne(line))
    return { mode: 'lines', outcomes, fallback: 'host-refused' }
  }
  return { mode: 'one', outcomes: lines.map(() => outcome) }
}

/** Sends one answer line to `target`. Never throws. */
export async function sendInboxAnswer(target: InboxAnswerTarget, text: string, menu?: InboxMenuInfo, questions?: InboxQuestionInfo[]): Promise<InboxAnswerOutcome> {
  const check = checkInboxAnswerMessage(text) // T1129: one line as before, or a「送出勾選」message
  if (check !== 'ok') return { status: 'failed', reason: check }
  if (target.kind === 'panel') return sendPanelTowerAnswer(target.id, text)
  const api = window.electronAPI?.towerInbox
  if (!api?.answer) return { status: 'failed', reason: 'unsupported' }
  try {
    // T1126: with question infos through `answerWithQuestions` (an older preload: as before, without them)
    const withQuestions = questions !== undefined && questions.length > 0 && typeof api.answerWithQuestions === 'function'
    const result = withQuestions
      ? await api.answerWithQuestions!(target.id, text, menu, questions)
      : menu === undefined ? await api.answer(target.id, text) : await api.answer(target.id, text, menu)
    const outcome: InboxAnswerOutcome = result?.ok
      ? (result.held ? { status: 'held', ...(typeof result.holdId === 'string' ? { holdId: result.holdId } : {}) } : { status: 'sent' })
      : { status: 'failed', reason: result?.reason ?? 'unknown' }
    log(`[tower-inbox] answer terminal=${target.id} ${answerId(text)} len=${text.length} → ${outcome.status}${outcome.status === 'failed' ? ` (${outcome.reason})` : ''}`)
    return outcome
  } catch (err) {
    const reason = err instanceof Error && /No handler/i.test(err.message) ? 'unsupported' : 'error'
    log(`[tower-inbox] answer terminal=${target.id} ${answerId(text)} len=${text.length} → failed (${reason})`)
    return { status: 'failed', reason }
  }
}

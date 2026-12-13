/**
 * T0788 / BUG-196 (D227): while a tab waits for the user — a claude permission prompt,
 * AskUserQuestion, an MCP elicitation (hook reasons `permission` / `question` / `elicitation`) or a
 * codex approval (OSC 7501 `input`) — the text and the Enter a helper sends into it
 * (`bat-notify --submit`: `pty:write` + `terminal:keypress`) are held here, not written. The Enter
 * used to answer the prompt for the user (T0787: 30 / 30 — "1. Yes", the first option); the text
 * alone was swallowed by the prompt.
 *
 * Contract (T0787 契約草案 v0, D227; items 5 / 9 / 10 are the Tower's interim values):
 *
 *   1. Held: a `pty:write` / `terminal:keypress` that came in with a helper capability
 *      (`ctx.helper`, i.e. over RemoteServer), to a tab whose `TerminalBlockedTracker` state is a
 *      hook / osc reason. `tower` (a Worker waiting for its Tower) never holds. A tab with
 *      `blockedDetection: none` is not held (BAT cannot tell), logged `skipped (detection none)`.
 *      While a tab has held items, every later helper write to it queues behind them (order kept).
 *   2. One item: a `pty:write`, plus the `terminal:keypress` of the same connection to the same tab
 *      within `NOTIFY_HOLD_PAIR_WINDOW_MS` (bat-notify waits 250 ms between them). A lone write
 *      (pre-fill) or a lone keypress is an item of its own.
 *   3. Held → `{ ok: true, held: true }`; bat-notify only checks `ok === false`, so its exit code
 *      and stdout do not change.
 *   4. Sent: once the tab left the hook / osc `blocked` and stayed quiet `NOTIFY_HOLD_QUIET_MS`
 *      (no user input, no new `blocked`), in order — text, `NOTIFY_HOLD_ENTER_DELAY_MS`, Enter (the
 *      `terminal:keypress` event: the window's xterm makes it, as before). `blocked` is checked
 *      again before every step.
 *   5. At most `NOTIFY_HOLD_MAX_PER_TARGET` items per tab (one more → `{ ok: false, reason:
 *      'held-full' }`, bat-notify exit 1; under `--ask` it cancels the question first). The Enter of
 *      a held write joins it and never counts as one more. Renew #1 (D228): no expiry — dropping it
 *      would lose a notify silently (the helper got `ok`), sending it would bring BUG-196 back.
 *   6. The windows show "N held" and cancel one or all (`list` / `cancel`, renderer IPC only);
 *      cancelling drops the PTY write only (toast, Worker ✓ unchanged).
 *   7. The PTY ending (exit / kill, so ⏻ restart), the Terminal Server recovery drop everything;
 *      nothing is persisted.
 *   8. Logs `[notify-hold] held|sent|cancelled|dropped terminal=<id> source=<id>
 *      reason=<r> len=<n>` — 🔴 never the text.
 *
 * Items 9 (the submit Enter is not user input: the renderer writes it `{ auto: true }`,
 * src/components/TerminalPanel.tsx) and 10 (no `--report-hold`) live outside this file.
 *
 * PLAN-068 W2 / T0904 (T0902 §2.4, R2′; GitHub #23 / #24) — only for a Tower tab that declared the
 * BAT ↔ CT contract 2 (`towerContractStatus` `match`, src/lib/tower-contract.ts); every other tab
 * behaves exactly as above (R9′):
 *
 *   - `draft`: the user's unsent text in the input box (S1, src/lib/tower-input-draft.ts, fed by
 *     `onUserInput`) holds helper notifications and answers. Released by the user's Enter / Ctrl+C and
 *     `NOTIFY_HOLD_QUIET_MS` quiet, or「立即送出」(`sendNow`). No time limit; after
 *     `NOTIFY_HOLD_DRAFT_REMIND_MS` the windows are told once (`emitReminder`, a system notification;
 *     T1088: with the kind of input that set the draft and how long ago, never the text).
 *   - T1088 / BUG-270 (diagnostics only, nothing held or sent differently): `draft cleared … cause=enter|ctrl-c`
 *     with the key kinds counted while the draft was set, `draft keys … cause=hook` after a hook clear,
 *     `release … release=<why>` when a contract-2 Tower's queue stops being held, and `draft stale? …
 *     enter-without-submit` when an Enter cleared a hook Tower's draft and no `user-prompt-submit` followed
 *     within `NOTIFY_HOLD_SUBMIT_ENTER_GUARD_MS` (the input box was most likely empty: a stale draft).
 *   - `reading`: the window reports the user reads the tab (`setReading`, proxied
 *     `terminal:reading-state`); holds helper notifications only (🔴 never an answer), at most
 *     `NOTIFY_HOLD_READING_MAX_MS` per queue.
 *   - atomic send: every helper notification goes through here — written at once when nothing holds
 *     it (pass-through) — and from its text until the submit Enter reaches the PTY (the window's
 *     `{ auto: true }` / `{ submit: true }` `\r`, at most `NOTIFY_HOLD_ATOMIC_MAX_MS`), the user's input
 *     to that tab is kept here and written right after it (`holdUserWrite` / `afterSubmitWrite`).
 *   - answers (`enqueueAnswer`, the inbox of W5): held by a prompt and by `draft`, not by `reading`;
 *     their Enter is the user's input (`userInput` on the keypress → the window writes `{ submit }`).
 *   - the T0788 reasons hold every tab, as before; 8 items per tab and no expiry still apply.
 *
 * T0940 / BUG-227 (D406) — keys that never stay in the input box do not make a `draft`:
 *   - 案 A: one key that came while a hook / osc prompt was shown (`onUserInput` `duringPrompt`,
 *     taken by electron/handlers/pty.ts before `noteUserInput` clears the hook reason) leaves the
 *     draft as it was (`trackDraftDuringPrompt`); a paste / several characters as before.
 *   - 案 B: claude's single-key survey seen in a contract-2 Tower's output (`onPtyOutput`, read only,
 *     `SingleKeyPromptScanner`) and answered by exactly one of its keys (`answersSingleKeyPrompt`).
 *     Every other write to the tab (the user's, a helper's, an answer, BAT's own, a mouse press)
 *     forgets the survey first.
 *
 * T0965 / BUG-236 (U-59：A) — an inbox answer never goes into claude's AskUserQuestion menu: a contract-2
 * Tower's answer is held while the tab is `question` or its menu may still be open (`hasOpenQuestionMenu`:
 * the user's input / a mouse press cleared `question`, the menu stayed — the reported case). Then, with
 * no draft, no user input / mouse press for `NOTIFY_HOLD_MENU_INPUT_QUIET_MS` and no PTY output for
 * `NOTIFY_HOLD_MENU_OUTPUT_QUIET_MS`, BAT writes one Esc (not user input) to close the menu; the PTY
 * output that follows says claude closed it (`closeQuestionMenu`), and after `NOTIFY_HOLD_QUIET_MS` the
 * answer goes as before. No output within `NOTIFY_HOLD_MENU_ESC_MAX_MS` → the answer stays held (never a
 * second Esc for it), logged. 🔴 Answers only: Worker notifications, `permission` / `elicitation` / codex
 * `input` and every other tab hold exactly as before. 「立即送出」releases a held answer only when the tab is
 * not `question` (the menu record alone may be stale). Logs `[notify-hold] menu esc …` (ids only).
 * PLAN-071 P4 / T0993 (H-4 (c)(d)): the same for a contract-2 agy Tower — its OSC `kind=question` is the
 * `question` and the menu record (TerminalBlockedTracker); after the Esc agy's turn goes on (`A1: User
 * Skipped`, OSC `working` clears `question`) and the answer follows as above. P2 (T0988) sent it no Esc.
 *
 * T0968 (CT 6.4.0-pre.1 `menu_open`, D492) — which answer may close the menu:
 *   - the window sends the Tower's `menu_open` with the answer (`tower-inbox:answer`'s optional `menu`,
 *     only when CT declares `inbox_features: menu`; `null` = CT declares it and no menu holds a `U-n`).
 *   - with that information, BAT writes the Esc only when one of the answer's `U-n` is in `menu.ids` and
 *     `opened_at` belongs to the menu record now open (`menuEscDecision`: from
 *     `NOTIFY_HOLD_MENU_OPENED_BEFORE_MS` before the record began to `NOTIFY_HOLD_MENU_OPENED_AFTER_MS` after
 *     it). Otherwise (an `A-n`, a `U-n` not in the menu, no `menu_open`, a `menu_open` left from an earlier
 *     menu) no Esc: the answer is held until the menu closes, logged `menu esc skipped … (<why>)` once.
 *   - without it (CT before 6.4.0, an older window, a malformed `menu`): exactly T0965.
 *   - a contract-2 Tower's Worker notifications are held by the menu record too (not only by `question`;
 *     never an Esc), whatever the CT version; sent by the T0788 rules once the record closes.
 *
 * T1021 / BUG-250 (T1021 Q-1：A) — the menu is about to open: CT writes `menu_open` before the AskUserQuestion
 * call, and its turn may still run tools for a while (19 s in the report) before the menu shows. An answer
 * that came in that gap was written at once and claude queued it. Now a contract-2 Tower's answer whose
 * `U-n` is in `menu.ids`, with `opened_at` that would match a menu record starting now (`menuEscDecision`
 * with the current time = `esc`), no menu record yet and the Tower's turn running (`isAgentTurnActive`) is
 * held (`menuPending`; shown to the windows as `question`, logged `menu pending`). It goes on when the menu
 * opens (the T0968 Esc), the turn ends without a menu, `opened_at` gets older than
 * `NOTIFY_HOLD_MENU_OPENED_BEFORE_MS`, or「立即送出」. Answers only; nothing else changes.
 *
 * T1126 / BUG-279 (U-212：A) — an answer that came before its menu:
 *   (a) fresh question: the window sends with the answer how long ago it first saw each of the answer's `U-n` and
 *       whether it has options (`questions`, durations only). A contract-2 Tower's answer to a question with options
 *       seen less than `NOTIFY_HOLD_FRESH_QUESTION_MS` ago, that `menu_open` does not hold (none written yet, or
 *       another menu), while the Tower's turn runs, is held as T1021's `menu pending` (`freshQuestionIds`,
 *       `freshPendingFor`): the menu opens → T0965's Esc, then the answer (`freshMenuEscDecision`: the menu
 *       record's question numbers, when the hook sent them, must name it); the turn ends,
 *       `NOTIFY_HOLD_MENU_OPENED_BEFORE_MS` after it was held, or「立即送出」→ it goes as before.
 *   (b) answered menu: every Inbox answer whose Enter went out is remembered per tab for
 *       `NOTIFY_HOLD_ANSWERED_MENU_MS` (`answered`). A menu that opens with every question numbered (the hook's
 *       `menuIds`, `getQuestionMenuIds`) and every number answered — nothing held for it — gets one Esc at T0965's
 *       moment (no draft, input / output quiet); never the answer again. The user's key or click before it, a missing
 *       number, an unanswered one, an answer still held: nothing. No effect within `NOTIFY_HOLD_MENU_ESC_MAX_MS` →
 *       logged, never retried (`considerAnsweredMenu`).
 *   Without `questions` (an older window) and without `menuIds` (an older hook) nothing changes.
 *
 * T1129 (U-217：A) — the Inbox's「送出勾選」message: several answer lines joined with `\n` (`checkInboxAnswerMessage`) are
 * ONE item with one Enter, written as a bracketed paste (`BRACKETED_PASTE_START` + lines joined with `\r` +
 * `BRACKETED_PASTE_END`, what xterm's own paste writes) — accepted only while the Tower's program turned DECSET 2004 on
 * (`isBracketedPasteOn`, PtyManager's read-only `BracketedPasteTracker`); otherwise `multiline-unsupported` (`invalid` on
 * the wire) and the window sends the lines one by one. Turned off while it waited → split into one-line answers in its
 * place (`splitIntoLines`). The strictest line decides: any line held by T1021 / T1126 (a) holds it; T0965's Esc only
 * when every line gets `esc` (`menuEscDecisionForLines`); duplicates per line; T1126 (b) remembers every `U-n`. One-line
 * answers are unchanged.
 *
 * PLAN-068 W5 / T0908: the windows' channels are registered here for both hosts and proxied
 * (`registerNotifyHoldHandlers`: `terminal:notify-hold-list` / `-cancel` / `-send-now`;
 * `registerTowerInboxAnswerHandler`: `tower-inbox:answer`), so a remote window sees and drives its
 * bat-server's queue. 🔴 None of them is a helper channel.
 *
 * Only reads `TerminalBlockedTracker` (through PtyManager); never changes how it decides.
 * Details: docs/agent-guide/notify-hold.md, docs/agent-guide/tower-inbox.md.
 *
 * 🔴 No `electron` import here (Electron main and headless bat-server share it).
 */
import type {
  NotifyHoldChangedEvent,
  NotifyHoldItem,
  NotifyHoldReason,
  NotifyHoldReminderEvent,
  TowerInboxAnswerResult,
  TowerInboxMenuHintResult,
} from '../src/types/notify-hold'
import { towerContractStatus } from '../src/lib/tower-contract'
import {
  INBOX_ANSWER_MAX_LINES,
  INBOX_MULTI_ANSWER_MAX_CHARS,
  checkInboxAnswerMessage,
  checkInboxMenuInfo,
  checkInboxQuestionInfos,
  inboxAnswerIds,
  inboxAnswerLogIds,
  parseCtTime,
  type InboxMenuInfo,
  type InboxQuestionInfo,
  type MenuOpen,
} from '../src/lib/tower-inbox'
import {
  NO_DRAFT,
  SingleKeyPromptScanner,
  draftCause,
  draftKeyDiagnostics,
  formatDraftKeyCounts,
  isSingleKeyInput,
  singleKeyAnswerVerdict,
  terminalReplyKinds,
  trackDraft,
  trackDraftDuringPrompt,
  type DraftClearKey,
  type DraftEditClearKey,
  type DraftState,
  type DraftTrackOptions,
} from '../src/lib/tower-input-draft'
import type { BlockedDetection, BlockedState, QuestionMenuIds } from './terminal-blocked-state'
import type { HandlerContext } from './remote/handler-registry'

/** Items held per tab at most; one more is refused (`held-full`). */
export const NOTIFY_HOLD_MAX_PER_TARGET = 8
/** After the tab left `blocked`, this long without user input / a new `blocked` before sending. */
export const NOTIFY_HOLD_QUIET_MS = 1_000
/** A `terminal:keypress` this soon after a held `pty:write` (same connection, same tab) joins it. */
export const NOTIFY_HOLD_PAIR_WINDOW_MS = 2_000
/** Between the text and its Enter, and between two items (bat-notify's `SUBMIT_KEYPRESS_DELAY_MS`). */
export const NOTIFY_HOLD_ENTER_DELAY_MS = 250
/** T0904: `reading` delays a queue at most this long (then it is sent while the user still reads). */
export const NOTIFY_HOLD_READING_MAX_MS = 60_000
/**
 * T0904: a queue held by `draft` this long → the windows are told once (a system notification). T1088 /
 * BUG-270: 90 s (was 5 min) — a stale draft (the user emptied the input box in a way BAT cannot see) held a
 * Worker report until the reminder. Only `draft` has a reminder (`reading` has its own limit).
 */
export const NOTIFY_HOLD_DRAFT_REMIND_MS = 90_000
/** T0904: the user's input is kept at most this long after a notification's text, waiting for its Enter. */
export const NOTIFY_HOLD_ATOMIC_MAX_MS = 1_000
/** T0904: an inbox answer (W5) is one line of at most this many characters. */
export const NOTIFY_HOLD_ANSWER_MAX_CHARS = 1_000
/**
 * T1129: the Inbox's「送出勾選」message — 2 … this many answer lines (`\n`-separated), each ≤
 * `NOTIFY_HOLD_ANSWER_MAX_CHARS`, ≤ `NOTIFY_HOLD_MULTI_ANSWER_MAX_CHARS` in all (`checkInboxAnswerMessage`, one place).
 */
export const NOTIFY_HOLD_MULTI_ANSWER_MAX_LINES = INBOX_ANSWER_MAX_LINES
export const NOTIFY_HOLD_MULTI_ANSWER_MAX_CHARS = INBOX_MULTI_ANSWER_MAX_CHARS
/**
 * T1129: a multi-line answer is written as one bracketed paste (what xterm's own paste writes when the program turned
 * DECSET 2004 on: these markers, the lines joined with `\r`), then its one Enter.
 */
export const BRACKETED_PASTE_START = '\x1b[200~'
export const BRACKETED_PASTE_END = '\x1b[201~'

/**
 * T1129: the bracketed paste mode (DECSET / DECRST 2004) a PTY's program last set, read from its output (read only,
 * like the OSC 7501 scan): `ESC [ ? … 2004 … h` → on, `… l` → off, RIS (`ESC c`) → off. A sequence split between two
 * output chunks is joined (a short tail is kept). Unknown (nothing seen yet) = null — never treated as on.
 */
export class BracketedPasteTracker {
  private readonly modes = new Map<string, boolean>()
  private readonly tails = new Map<string, string>()

  /** Reads one output chunk of PTY `id`. */
  scan(id: string, data: string): void {
    if (typeof data !== 'string' || data.length === 0) return
    const text = (this.tails.get(id) ?? '') + data
    const mode = lastBracketedPasteMode(text)
    if (mode !== null) this.modes.set(id, mode)
    const tail = BRACKETED_PASTE_PARTIAL.exec(text)
    if (tail) this.tails.set(id, tail[0])
    else this.tails.delete(id)
  }

  /** The mode PTY `id`'s program last set (null = not seen). */
  get(id: string): boolean | null {
    return this.modes.get(id) ?? null
  }

  /** The PTY ended / was replaced: its program's modes are gone. */
  forget(id: string): void {
    this.modes.delete(id)
    this.tails.delete(id)
  }
}

const BRACKETED_PASTE_SEQUENCE = /\x1b\[\?([0-9;]*)([hl])|\x1bc/g
/** An unfinished `ESC [ ? <params>` (or its start) at the end of a chunk. */
const BRACKETED_PASTE_PARTIAL = /\x1b(?:\[(?:\?[0-9;]{0,32})?)?$/

/** T1129: the last bracketed paste mode `data` sets (true / false), or null when it sets none. */
export function lastBracketedPasteMode(data: string): boolean | null {
  let mode: boolean | null = null
  for (const m of data.matchAll(BRACKETED_PASTE_SEQUENCE)) {
    if (m[0] === '\x1bc') mode = false
    else if (m[1].split(';').includes('2004')) mode = m[2] === 'h'
  }
  return mode
}
/**
 * T0964 / BUG-235: claude's `user-prompt-submit` clears a tab's draft (T0972: any tab) only when the user sent
 * nothing to the tab this long before the hook arrived (the hook comes 100–150 ms after claude took the
 * input box; what the user typed after that must stay a draft).
 */
export const NOTIFY_HOLD_SUBMIT_QUIET_MS = 300
/** T0964: …nor an Enter of the user's this long before it (that Enter itself submitted; what follows is new). */
export const NOTIFY_HOLD_SUBMIT_ENTER_GUARD_MS = 2_000
/**
 * T1125 (D900): two lone Esc this close (and the agent known idle) clear claude's input box — claude's own window
 * is 800 ms (2.1.331, measured: 100 ms apart cleared, 800 ms apart did not); the margin covers the IPC delay.
 */
export const NOTIFY_HOLD_ESC_ESC_MS = 500
/**
 * T1125 (D901): once BAT judged the input box emptied (Backspace / Delete / Ctrl+U / Esc Esc), a held item still
 * waits until the user sent nothing for this long (any key starts it again); then it goes as before.
 */
export const NOTIFY_HOLD_DRAFT_EMPTIED_QUIET_MS = 5_000
/** T1125: the edit keys that empty the input box (`NOTIFY_HOLD_DRAFT_EMPTIED_QUIET_MS` applies after them). */
const EMPTYING_KEYS: readonly string[] = ['backspace', 'delete', 'kill-line', 'esc-esc']
/**
 * T0965 / BUG-236: after BAT's Esc to an AskUserQuestion menu, the PTY must answer (claude redraws) within
 * this long; otherwise the answer stays held (the menu may still be open — its text never goes into it).
 */
export const NOTIFY_HOLD_MENU_ESC_MAX_MS = 3_000
/** T0965: no Esc while the user typed / clicked in the tab this recently (they may be answering in the menu). */
export const NOTIFY_HOLD_MENU_INPUT_QUIET_MS = 2_000
/** T0965: no Esc while the PTY wrote output this recently (an open menu is quiet; a working claude is not). */
export const NOTIFY_HOLD_MENU_OUTPUT_QUIET_MS = 1_000
/** T0965: what BAT writes to close the menu. */
const MENU_ESC = '\x1b'
/**
 * T0968: CT's `menu_open.opened_at` still belongs to the menu record that began this long after it. CT takes
 * the time, writes `_tower-state.md`, then the model writes the AskUserQuestion call and its PreToolUse hook
 * reaches BAT: seconds, up to about a minute for a long question (or a permission prompt for the write in a
 * non-yolo Tower). Older → a `menu_open` left from an earlier menu (CT stopped before its next write) — no Esc.
 * Erring this way only keeps the answer until the user closes the menu; erring the other way would close a
 * menu the answer is not for.
 */
export const NOTIFY_HOLD_MENU_OPENED_BEFORE_MS = 5 * 60_000
/**
 * T0968: …and at most this long before it (`opened_at` has whole seconds and comes from the same host's
 * clock; a later one was written after this menu opened, so it is not this menu's).
 */
export const NOTIFY_HOLD_MENU_OPENED_AFTER_MS = 5_000

/** T0968: why an answer may (`esc`) or may not close the open menu (`menuEscDecision`). */
export type MenuEscDecision = 'esc' | 'no-menu-open' | 'not-in-menu' | 'no-record' | 'stale' | 'not-this-menu'

/**
 * T0968: whether BAT may write the Esc for answer `text`. `menu` undefined = no information (T0965: `esc`);
 * `null` = CT declares `menu` and wrote no `menu_open`; else the answer's `U-n` (one of a batch line's is
 * enough) must be in `menu.ids` and `menu.openedAt` within [record − BEFORE, record + AFTER] of the record's
 * start `recordOpenedAt` (ms epoch, same clock as CT's time on this host; null = no record).
 */
export function menuEscDecision(menu: InboxMenuInfo | undefined, text: string, recordOpenedAt: number | null): MenuEscDecision {
  if (menu === undefined) return 'esc'
  if (menu === null) return 'no-menu-open'
  const ids = inboxAnswerIds(text).filter(id => id.startsWith('U-'))
  if (!ids.some(id => menu.ids.includes(id))) return 'not-in-menu'
  if (recordOpenedAt === null) return 'no-record'
  const openedAt = parseCtTime(menu.openedAt)
  if (openedAt === null || openedAt < recordOpenedAt - NOTIFY_HOLD_MENU_OPENED_BEFORE_MS) return 'stale'
  if (openedAt > recordOpenedAt + NOTIFY_HOLD_MENU_OPENED_AFTER_MS) return 'not-this-menu'
  return 'esc'
}

/**
 * T1126 / BUG-279 (a): an answer to a question the window first saw less than this long ago (a question with options
 * that `menu_open` does not hold) may come before CT opens its menu (CT writes `awaiting_user`, commits, then writes
 * `menu_open` and opens the menu: seconds — 2.7–9.3 s in the report). During the Tower's turn it is held.
 */
export const NOTIFY_HOLD_FRESH_QUESTION_MS = 60_000
/**
 * T1126 (b): an Inbox answer whose Enter went out this recently still answers a menu that opens after it (BUG-279:
 * 2.7–9.3 s; the turn may run tools for minutes first). Older answers are forgotten.
 */
export const NOTIFY_HOLD_ANSWERED_MENU_MS = 10 * 60_000

/**
 * T1126 (a): the `U-n` of answer `text` that are fresh questions with no menu yet — only when the Tower declares
 * `menu` (`menu` is not undefined) and the window sent `questions`: options to choose from, seen less than
 * `NOTIFY_HOLD_FRESH_QUESTION_MS` ago, and not in `menu_open` (`menu` null or without the id). Otherwise [].
 */
export function freshQuestionIds(menu: InboxMenuInfo | undefined, text: string, questions: readonly InboxQuestionInfo[] | undefined): string[] {
  if (menu === undefined || !questions || questions.length === 0) return []
  return inboxAnswerIds(text).filter(id => id.startsWith('U-')).filter(id => {
    if (menu?.ids.includes(id)) return false
    const info = questions.find(question => question.id === id)
    return !!info && info.withOptions && info.ageMs < NOTIFY_HOLD_FRESH_QUESTION_MS
  })
}

/**
 * T1126 (a): whether BAT may write T0965's Esc for an answer held as fresh (`fresh` ids, held at `heldAt` ms epoch,
 * the oldest of them first seen `ageMs` before it) to the menu record that began at `recordOpenedAt` (ms epoch, the
 * same host clock; null = none) naming the questions `recordIds` (null = the hook sent none: T0965, as without
 * `menu_open`). A record from before the question was seen, or `NOTIFY_HOLD_MENU_OPENED_BEFORE_MS` after the answer,
 * is another menu.
 */
export function freshMenuEscDecision(
  fresh: readonly string[],
  heldAt: number,
  ageMs: number,
  recordOpenedAt: number | null,
  recordIds: QuestionMenuIds | null,
): MenuEscDecision {
  if (fresh.length === 0) return 'not-in-menu'
  if (recordOpenedAt === null) return 'no-record'
  if (recordOpenedAt > heldAt + NOTIFY_HOLD_MENU_OPENED_BEFORE_MS) return 'stale'
  if (recordOpenedAt < heldAt - ageMs - NOTIFY_HOLD_MENU_OPENED_AFTER_MS) return 'not-this-menu'
  if (recordIds && !fresh.some(id => recordIds.ids.includes(id))) return 'not-in-menu'
  return 'esc'
}

/**
 * T1129: whether BAT may write T0965's Esc for a held answer of one or several lines. One line: `menuEscDecision`, then
 * T1126 (a)'s `freshMenuEscDecision` for its fresh questions — exactly as before. Several lines (strictest): every
 * line must get `esc` on its own (by `menu_open`, or as a fresh question the record names); the first line that does
 * not gives the answer's decision (no Esc: the whole message waits for the menu to close).
 */
export function menuEscDecisionForLines(
  answer: { menu?: InboxMenuInfo; text?: string; lines?: readonly string[]; fresh?: readonly string[]; heldAt: number; freshAgeMs?: number },
  recordOpenedAt: number | null,
  recordIds: QuestionMenuIds | null,
): { decision: MenuEscDecision; freshEsc: boolean } {
  const judge = (line: string, fresh: readonly string[] | undefined): { decision: MenuEscDecision; freshEsc: boolean } => {
    const decision = menuEscDecision(answer.menu, line, recordOpenedAt)
    if (decision !== 'esc' && fresh && fresh.length > 0
      && freshMenuEscDecision(fresh, answer.heldAt, answer.freshAgeMs ?? 0, recordOpenedAt, recordIds) === 'esc') {
      return { decision: 'esc', freshEsc: true }
    }
    return { decision, freshEsc: false }
  }
  if (!answer.lines || answer.lines.length < 2) return judge(answer.text ?? '', answer.fresh)
  let freshEsc = false
  for (const line of answer.lines) {
    const ids = inboxAnswerIds(line)
    const result = judge(line, answer.fresh?.filter(id => ids.includes(id)))
    if (result.decision !== 'esc') return { decision: result.decision, freshEsc: false }
    freshEsc = freshEsc || result.freshEsc
  }
  return { decision: 'esc', freshEsc }
}

/** The `blocked` reasons that hold (a prompt in the tab waits for a key). */
export const NOTIFY_HOLD_REASONS: readonly string[] = ['permission', 'question', 'elicitation', 'input']

export const NOTIFY_HOLD_CHANGED_CHANNEL = 'terminal:notify-hold-changed'
/** T0904: once per draft-held queue after `NOTIFY_HOLD_DRAFT_REMIND_MS` (`NotifyHoldReminderEvent`). */
export const NOTIFY_HOLD_REMINDER_CHANNEL = 'terminal:notify-hold-reminder'

/** A work order id as accepted from `terminal:keypress` `source` (shown in the list, logged). */
const WORKORDER_PATTERN = /^[A-Za-z0-9._-]{1,64}$/

/** The `terminal:keypress` event payload (electron/handlers/terminal.ts builds the same). */
export interface NotifyHoldKeypress {
  targetId: string
  key: 'Enter'
  code: 'Enter'
  keyCode: 13
  source?: string
  reason?: string
  traceId?: string
  /** T0904: the Enter of an inbox answer — the user's input (the window writes it `{ submit: true }`). */
  userInput?: true
}

/** What the controller needs from PtyManager (the class satisfies it). */
export interface NotifyHoldPtyManager {
  isAlive(id: string): boolean
  getBlockedState(id: string): BlockedState | null
  getBlockedDetection(id: string): BlockedDetection
  writeWithResult(id: string, data: string): { ok: boolean; reason?: string }
  getWorkorder?(id: string): string | undefined
  /** T0904: the declared role / BAT ↔ CT contract (W0, T0903); absent = never a contract-2 Tower. */
  getTerminalRole?(id: string): string | undefined
  getTowerContract?(id: string): number | undefined
  /**
   * T0965 / BUG-236: the AskUserQuestion menu of tab `id` may still be open (also after `question` was
   * cleared by the user's input / a mouse press). Absent = never (no Esc, nothing more held).
   */
  hasOpenQuestionMenu?(id: string): boolean
  /** T0965: BAT's Esc closed the menu (the tracker drops it and a `question` still set). Absent = no Esc is sent. */
  closeQuestionMenu?(id: string, cause: string): boolean
  /** T0968: ms epoch (the wall clock) the menu record of tab `id` began, or null. Absent = unknown (`no-record`). */
  getQuestionMenuOpenedAt?(id: string): number | null
  /**
   * T1126 / BUG-279: the question numbers of tab `id`'s open menu record (the hook's `menuIds`), or null (no record,
   * an older hook). Absent = never known (no Esc for an answered menu, a fresh answer's Esc as T0965).
   */
  getQuestionMenuIds?(id: string): QuestionMenuIds | null
  /** T0965: ms epoch of tab `id`'s last output (`now`'s clock), or null. Absent = unknown (quiet). */
  getLastOutputAt?(id: string): number | null
  /**
   * T1021 / BUG-250: the agent of tab `id` is in a turn (PtyManager `isAgentTurnActive`). Absent = unknown
   * (no answer is held for a menu that has not opened yet).
   */
  isAgentTurnActive?(id: string): boolean
  /**
   * T0978 / D516: the `user-prompt-submit` being reported for tab `id` is its launch-prompt turn (the first
   * one after a launch command ending with the tower tab's prompt, PtyManager). Absent = never (the 2 s
   * Enter guard applies as before).
   */
  isLaunchPromptTurn?(id: string): boolean
  /**
   * T1125: the last time tab `id`'s AskUserQuestion menu record closed — why (a category) and when (ms epoch, the
   * wall clock, as `now`). Absent / null = unknown (the CHECKPOINT line writes `none`).
   */
  getLastQuestionMenuClose?(id: string): { cause: string; at: number } | null
  /**
   * T1129: the bracketed paste mode tab `id`'s program last set (`BracketedPasteTracker`); null = not seen. Absent /
   * anything but true = a multi-line answer is not accepted (the window sends its lines one by one) and one already
   * held is split into its lines when it goes.
   */
  isBracketedPasteOn?(id: string): boolean | null
}

export interface NotifyHoldDeps {
  getPtyManager(): NotifyHoldPtyManager | null
  /** Sends the held Enter (the `terminal:keypress` event); false = nobody can make it (headless, no client). */
  emitKeypress(payload: NotifyHoldKeypress): boolean
  /** The windows' "N held" (`terminal:notify-hold-changed`). Absent: nobody shows it. */
  emitChanged?(event: NotifyHoldChangedEvent): void
  /** T0904: a queue waited `NOTIFY_HOLD_DRAFT_REMIND_MS` for the user's draft. Absent: nobody is told. */
  emitReminder?(event: NotifyHoldReminderEvent): void
  logger: { log(message: string): void }
  mirrorToBatScripts?(event: string, payload: Record<string, unknown>): void
  /** Tests. Default `Date.now`. */
  now?(): number
  /** T0964: the clock of the submit windows. Default `now` when given (tests), else `performance.now()`. */
  monotonicNow?(): number
  /** Tests. Default `setTimeout` (unref'd) / `clearTimeout`. */
  setTimer?(fn: () => void, ms: number): unknown
  clearTimer?(handle: unknown): void
}

interface HeldItem {
  holdId: string
  targetId: string
  connectionId: string | null
  sourceTerminalId?: string
  workorder?: string
  heldAt: number
  /** The `blocked` reason when it was held (`queued` = held behind earlier items). */
  reason: string
  text?: string
  /** ms epoch the text came in (the pair window counts from it). */
  textAt?: number
  enter?: NotifyHoldKeypress
  /** T0904: an inbox answer (W5). */
  kind: 'notify' | 'answer'
  /** T0904: its text went out; only a prompt may still hold its Enter. */
  textSent?: boolean
  /** T0904:「立即送出」— `draft` / `reading` no longer hold it. */
  forced?: boolean
  /** T0968: an answer's `menu` from the window (`menuEscDecision`); undefined = none sent (T0965). */
  menu?: InboxMenuInfo
  /**
   * T1021: a menu (`question` or the menu record) was open while this answer waited — it no longer waits for
   * a menu to open (after BAT's Esc, or the user answering in the menu, the turn goes on).
   */
  menuSeen?: boolean
  /** T1126 (b): an answer's `U-n` (remembered as answered once its Enter went out). */
  answerIds?: string[]
  /** T1126 (a): the answer's fresh question ids (`freshQuestionIds`) and the oldest one's age when it came. */
  fresh?: string[]
  freshAgeMs?: number
  /** T1129: a multi-line answer's lines (≥ 2; `text` = them joined with `\n`); absent = one line. */
  lines?: string[]
}

/** T1126 (b): BAT's Esc to a menu every question of which was already answered from the Inbox. */
interface AnsweredMenuEsc {
  /** The menu record it is for (`getQuestionMenuOpenedAt`). */
  openedAt: number
  /** When BAT first looked at it (`monotonicNow`): the user's key / click after this → no Esc. */
  startedAt: number
  state: 'waiting' | 'sent' | 'closed' | 'failed' | 'skipped'
  timer: unknown
  ids: string[]
}

interface TargetQueue {
  items: HeldItem[]
  quietTimer: unknown
  sending: boolean
  /** T0904: ms epoch `reading` began to hold this queue (null = it has not). */
  readingSince: number | null
  readingCapTimer: unknown
  /** T0904: the draft reminder of this queue (armed / sent). */
  remindTimer: unknown
  reminded: boolean
  /** T0904: the reason last told to the windows. */
  lastReason: NotifyHoldReason | null
  /** T1125: the draft detail the windows were last told (`detailKey`). */
  lastDetail: string
  /** T0965: the Esc BAT wrote for the head answer (one per answer), or null. */
  menuEsc: MenuEsc | null
  /** T0965: waits for the input / output quiet before the Esc. */
  menuTimer: unknown
  /** T0965: the answer whose wait before the Esc was logged (once per answer). */
  menuWaitLogged: string | null
  /** T0968: the answer whose skipped Esc was logged, and why (once per answer and reason). */
  menuSkipLogged: string | null
  /** T1021: the answer held for a menu about to open (logged once), and the timer of its `opened_at` limit. */
  menuPendingLogged: string | null
  menuPendingTimer: unknown
  /** T1088: the last reason that held this contract-2 Tower's head (for the `release` log line), or null. */
  heldBy: NotifyHoldReason | null
}

/** T0965 / BUG-236: BAT's Esc to the AskUserQuestion menu, for answer `holdId`. */
interface MenuEsc {
  holdId: string
  /** `sent` = waiting for the PTY to answer; `closed` = it did; `failed` = it did not / the write failed. */
  state: 'sent' | 'closed' | 'failed'
  timer: unknown
}

/** T0904: from a notification's text until its Enter reached the PTY, the user's input waits here. */
interface AtomicWindow {
  /** The helper connection whose keypress belongs to it; null = a send of this controller. */
  connectionId: string | null
  keypressSeen: boolean
  buffered: string[]
  timer: unknown
  /** Sends of this controller waiting for it to close. */
  waiters: Array<() => void>
}

export type NotifyHoldDecision =
  | { ok: true; held: true }
  | { ok: false; reason: 'held-full' }

/** T0904: `interceptWrite` of a contract-2 Tower that nothing holds — the write's own result. */
export type NotifyHoldWriteResult = { ok: boolean; reason?: string }

export type NotifyHoldAnswerResult =
  | { ok: true; held: boolean; holdId: string }
  /** T1129 `multiline-unsupported`: a multi-line answer to a tab whose program has not turned bracketed paste on. */
  | { ok: false; reason: 'invalid' | 'pty-not-found' | 'not-contract-tower' | 'held-full' | 'multiline-unsupported' }

/**
 * T1053: `sendSystemLine`'s answer. `textWritten` = the line was typed into the tab (only its Enter
 * failed); false = nothing reached the PTY.
 */
export type NotifyHoldSystemLineResult =
  | { ok: true }
  | { ok: false; reason: 'invalid' | 'pty-not-found' | 'not-contract-tower' | 'prompt' | 'draft' | 'write-failed' | 'no-receiver'; textWritten: boolean }

/** One line of `[notify-hold]` (no text: its length only). */
function describe(item: HeldItem): string {
  return `terminal=${item.targetId} source=${item.kind === 'answer' ? 'answer' : item.sourceTerminalId ?? 'n/a'}${item.workorder ? ` workorder=${item.workorder}` : ''}${item.lines ? ` lines=${item.lines.length}` : ''}`
}

function partsOf(item: HeldItem): string {
  if (item.text !== undefined && item.enter) return 'text+enter'
  return item.enter ? 'enter' : 'text'
}

export class NotifyHoldController {
  private readonly queues = new Map<string, TargetQueue>()
  /** T0904: per tab, the S1 draft state (every tab is tracked; only contract-2 Towers use it). */
  private readonly drafts = new Map<string, DraftState>()
  /** T0904: per tab, the windows / clients that report the user reads it. */
  private readonly readers = new Map<string, Set<string>>()
  /** T0904: per tab, the open atomic window. */
  private readonly atomics = new Map<string, AtomicWindow>()
  /** T0940 案 B: per contract-2 Tower, claude's single-key survey seen in its output. */
  private readonly singleKey = new SingleKeyPromptScanner()
  /** T0964: per tab, when the user last sent anything / an Enter (`monotonicNow`). */
  private readonly lastInputAt = new Map<string, number>()
  private readonly lastEnterAt = new Map<string, number>()
  /** T0965: per tab, when the user last typed or pressed a mouse button in it (`monotonicNow`). */
  private readonly lastTouchAt = new Map<string, number>()
  /**
   * T1053: tabs BAT swaps to a new Tower conversation (electron/tower-new-conversation.ts) — every helper
   * notification and inbox answer is held (`new-conversation`). `releasable` = the swap is stuck and
   *「立即送出」(`sendNow`) may end the hold; otherwise nothing skips it.
   */
  private readonly swapHolds = new Map<string, { releasable: boolean }>()
  private swapReleaseListener: ((id: string) => void) | null = null
  /**
   * T1088 / BUG-270 (diagnostics only): per tab with a draft, the kind of input that set it, when
   * (`monotonicNow`) and the key kinds counted since (categories and counts, never the text).
   */
  private readonly draftInfo = new Map<string, DraftInfo>()
  /** T1088: per tab, what last cleared its draft (the `release` log line). T1125: + `menu-closed` / `user-report`. */
  private readonly lastDraftClear = new Map<string, DraftClearKey | 'hook' | 'menu-closed' | 'user-report'>()
  /**
   * T1125 / BUG-278 情境 1: per tab, a draft set by a write while an AskUserQuestion menu was open (the menu's own
   * text box) — whether the last write in the menu was text or one that may submit / close it (Enter, Esc, a click).
   * When the menu is gone and the last was `submit`, the draft goes (`settleMenuDraft`).
   */
  private readonly menuDrafts = new Map<string, { last: 'text' | 'submit' }>()
  /** T1125 (D900): per tab, the last lone Esc of the user's (`monotonicNow`) — Esc Esc clears the input box. */
  private readonly loneEscAt = new Map<string, number>()
  /** T1125 (D901): per tab, the input box BAT judged emptied by an edit key — how and when (`monotonicNow`). */
  private readonly emptied = new Map<string, { how: DraftEditClearKey; at: number }>()
  private readonly emptiedTimers = new Map<string, unknown>()
  /** T1125 (diagnostics): per tab, a survey record dropped by a write that was not the user's key — by what. */
  private readonly surveyDropped = new Map<string, { legend: string; by: string }>()
  /** T1125 (CHECKPOINT): per tab, the last prompt seen (`question` / a hook reason / `single-key:<legend>`). */
  private readonly lastPromptSeen = new Map<string, { kind: string; at: number }>()
  /** T1126 (b): per tab, the Inbox answers' `U-n` whose Enter went out, and when (`monotonicNow`). */
  private readonly answered = new Map<string, Map<string, number>>()
  /** T1126 (b): per tab, the answered menu BAT looks at / closed. */
  private readonly answeredMenus = new Map<string, AnsweredMenuEsc>()
  /** T1088: per hook Tower, an Enter that cleared its draft and waits for its `user-prompt-submit`. */
  private readonly staleChecks = new Map<string, unknown>()
  private seq = 0
  private disposed = false
  private readonly now: () => number
  private readonly monotonicNow: () => number

  constructor(private readonly deps: NotifyHoldDeps) {
    this.now = deps.now ?? (() => Date.now())
    this.monotonicNow = deps.monotonicNow ?? deps.now ?? (() => performance.now())
  }

  // ── intake (electron/handlers/pty.ts, electron/handlers/terminal.ts) ──

  /**
   * A `pty:write`: null = write it now (as before); otherwise the answer to give. T0904: a helper
   * write to a contract-2 Tower that nothing holds is written here (the write's result is the answer)
   * and opens the atomic window.
   */
  interceptWrite(ctx: HandlerContext, targetId: string, data: string): NotifyHoldDecision | NotifyHoldWriteResult | null {
    if (!ctx.helper || typeof targetId !== 'string' || typeof data !== 'string') return null
    this.dropSurvey(targetId, 'helper') // T0940: a helper write ends the single-key survey record
    const hold = this.holdReason(ctx, targetId, 'pty:write', 'notify')
    if (!hold) {
      const pm = this.deps.getPtyManager()
      if (this.disposed || !pm || !pm.isAlive(targetId) || !this.isContractTower(targetId)) return null
      const result = pm.writeWithResult(targetId, data)
      if (result.ok) {
        this.openAtomic(targetId, ctx.connectionId ?? null)
        this.deps.logger.log(`[notify-hold] passed terminal=${targetId} source=${ctx.helper.terminalId ?? 'n/a'} part=text len=${data.length} (atomic)`)
      }
      return result
    }
    const queue = this.queueOf(targetId)
    if (queue.items.length >= NOTIFY_HOLD_MAX_PER_TARGET) return this.full(ctx, targetId, hold, data.length)
    const now = this.now()
    const item = this.newItem(ctx, targetId, hold, now)
    item.text = data
    item.textAt = now
    queue.items.push(item)
    this.logHeld(item, 'text', data.length)
    this.afterChange(targetId)
    return { ok: true, held: true }
  }

  /** A `terminal:keypress` (already checked to be Enter): null = send it now; otherwise the answer. */
  interceptKeypress(ctx: HandlerContext, payload: NotifyHoldKeypress): NotifyHoldDecision | null {
    if (!ctx.helper) return null
    const targetId = payload.targetId
    const connectionId = ctx.connectionId ?? null
    // T0904: the Enter of a passed-through write goes out as before (the window makes it)
    const atomic = this.atomics.get(targetId)
    if (atomic && !atomic.keypressSeen && atomic.connectionId !== null && atomic.connectionId === connectionId
      && !this.promptReason(targetId)) {
      atomic.keypressSeen = true
      return null
    }
    const queue = this.queues.get(targetId)
    const now = this.now()
    // 2. the Enter of a held write from the same connection joins it
    if (queue) {
      for (let i = queue.items.length - 1; i >= 0; i--) {
        const item = queue.items[i]
        if (item.connectionId !== connectionId || item.kind === 'answer') continue
        if (item.text === undefined || item.enter || item.textAt === undefined) break
        if (now - item.textAt > NOTIFY_HOLD_PAIR_WINDOW_MS) break
        item.enter = payload
        // the notify's own `--source` wins over the Worker tab's work order (a write carries none)
        const workorder = workorderOf(payload.source)
        if (workorder) item.workorder = workorder
        this.logHeld(item, 'enter', 0)
        this.afterChange(targetId)
        return { ok: true, held: true }
      }
    }
    const hold = this.holdReason(ctx, targetId, 'terminal:keypress', 'notify')
    if (!hold) return null
    const current = this.queueOf(targetId)
    if (current.items.length >= NOTIFY_HOLD_MAX_PER_TARGET) return this.full(ctx, targetId, hold, 0)
    const item = this.newItem(ctx, targetId, hold, now)
    item.enter = payload
    const workorder = workorderOf(payload.source)
    if (workorder) item.workorder = workorder
    current.items.push(item)
    this.logHeld(item, 'enter', 0)
    this.afterChange(targetId)
    return { ok: true, held: true }
  }

  /**
   * T0904 (T0902 §2.4, for W5): the user's answer from the inbox — one line, typed into the Tower
   * tab and submitted. Held by a prompt and by `draft` (never by `reading`), queued behind held
   * notifications; otherwise sent at once. Its Enter is the user's input. Contract-2 Towers only.
   */
  enqueueAnswer(targetId: string, answer: string, opts: { connectionId?: string | null; menu?: InboxMenuInfo; questions?: InboxQuestionInfo[] } = {}): NotifyHoldAnswerResult {
    // T1129: a text with `\n` is a multi-line answer (`checkInboxAnswerMessage`); one line is checked exactly as before
    const multiline = typeof answer === 'string' && answer.includes('\n')
    if (typeof targetId !== 'string' || typeof answer !== 'string' || answer.length === 0
      || (multiline
        ? checkInboxAnswerMessage(answer) !== 'ok'
        : answer.length > NOTIFY_HOLD_ANSWER_MAX_CHARS || /[\r\n]/.test(answer))) {
      return { ok: false, reason: 'invalid' }
    }
    const pm = this.deps.getPtyManager()
    if (this.disposed || !pm || !pm.isAlive(targetId)) return { ok: false, reason: 'pty-not-found' }
    if (!this.isContractTower(targetId)) return { ok: false, reason: 'not-contract-tower' }
    // T0964 / BUG-235: the same line already waits in this tab's queue (its text not sent yet) → not
    // queued twice; answered as held, the item already there (a resend after it went out is not caught).
    // T1129: per line — a line of a waiting multi-line answer counts too; a multi-line answer drops its lines that
    // already wait (every line waiting → a duplicate; one left → it goes as a one-line answer)
    const waitingAnswers = this.queues.get(targetId)?.items.filter(item => item.kind === 'answer' && !item.textSent) ?? []
    const waitingWith = (line: string) => waitingAnswers.find(item => item.text === line || !!item.lines?.includes(line))
    let text = answer
    let lines: string[] | undefined
    if (multiline) {
      const all = answer.split('\n')
      const left = all.filter(line => !waitingWith(line))
      if (left.length === 0) {
        const waiting = waitingWith(all[0])!
        if (opts.menu !== undefined) waiting.menu = opts.menu // T0968
        this.deps.logger.log(`[notify-hold] answer duplicate ${describe(waiting)} holdId=${waiting.holdId} lines=${all.length} len=${answer.length} (already held)`)
        return { ok: true, held: true, holdId: waiting.holdId }
      }
      if (left.length < all.length) this.deps.logger.log(`[notify-hold] answer duplicate lines terminal=${targetId} dropped=${all.length - left.length} kept=${left.length} (already held)`)
      text = left.join('\n')
      lines = left.length > 1 ? left : undefined
    }
    const waiting = lines ? undefined : waitingWith(text)
    if (waiting) {
      if (opts.menu !== undefined) waiting.menu = opts.menu // T0968: the window's newer reading of the menu
      this.deps.logger.log(`[notify-hold] answer duplicate ${describe(waiting)} holdId=${waiting.holdId} len=${text.length} (already held)`)
      return { ok: true, held: true, holdId: waiting.holdId }
    }
    // T1129: one message of several lines only into a program that turned bracketed paste on (else the window sends
    // the lines one by one — never a raw `\r` / `\n` into the PTY, which would submit the first line)
    if (lines && pm.isBracketedPasteOn?.(targetId) !== true) {
      this.deps.logger.log(`[notify-hold] answer multiline refused terminal=${targetId} lines=${lines.length} len=${text.length} (bracketed paste ${pm.isBracketedPasteOn?.(targetId) === false ? 'off' : 'unknown'})`)
      return { ok: false, reason: 'multiline-unsupported' }
    }
    let hold = this.holdReason(null, targetId, 'answer', 'answer')
    // T1126 / BUG-279 (a): a question seen moments ago whose menu CT has not announced yet
    const fresh = freshQuestionIds(opts.menu, text, opts.questions)
    const freshAgeMs = fresh.length > 0 ? Math.max(...fresh.map(id => opts.questions?.find(q => q.id === id)?.ageMs ?? 0)) : 0
    // T1021 / BUG-250: CT announced the menu for this answer and its turn has not opened it yet
    // T1129: any line of a multi-line answer (the strictest line holds the whole message)
    const pending = !hold && (this.menuPendingForLines(targetId, opts.menu, lines ?? [text]) || this.freshPendingFor(targetId, fresh, this.now()))
    if (pending) hold = 'question'
    const queue = this.queueOf(targetId)
    if (queue.items.length >= NOTIFY_HOLD_MAX_PER_TARGET) {
      this.deps.logger.log(`[notify-hold] dropped terminal=${targetId} source=answer reason=held-full (${hold ?? 'none'}) len=${text.length} max=${NOTIFY_HOLD_MAX_PER_TARGET}`)
      if (queue.items.length === 0) this.deleteQueue(targetId, queue)
      return { ok: false, reason: 'held-full' }
    }
    const now = this.now()
    const item: HeldItem = {
      holdId: `h-${++this.seq}`,
      targetId,
      connectionId: opts.connectionId ?? null,
      heldAt: now,
      reason: pending ? 'menu-pending' : hold ?? 'none',
      kind: 'answer',
      text,
      textAt: now,
      enter: { targetId, key: 'Enter', code: 'Enter', keyCode: 13, source: 'answer', reason: 'answer', userInput: true },
      ...(opts.menu !== undefined ? { menu: opts.menu } : {}),
      answerIds: inboxAnswerIds(text).filter(id => id.startsWith('U-')), // T1126 (b)
      ...(fresh.length > 0 ? { fresh, freshAgeMs } : {}), // T1126 (a)
      ...(lines ? { lines } : {}), // T1129: one item, one Enter
    }
    queue.items.push(item)
    if (hold) {
      this.logHeld(item, 'text', text.length)
      this.afterChange(targetId)
    } else {
      this.deps.logger.log(`[notify-hold] answer ${describe(item)} len=${text.length} (sending)`) // T1129: `describe` adds `lines=<n>`
      this.emitChangedEvent(targetId)
      void this.send(targetId, queue)
    }
    return { ok: true, held: !!hold, holdId: item.holdId }
  }

  // ── T1053: Tower auto new conversation (electron/tower-new-conversation.ts) ──

  /**
   * T1053: holds (`active`) or lets go every helper notification and inbox answer of tab `targetId` while
   * BAT swaps it to a new conversation (`new-conversation`, after a prompt reason in `holdReason` and
   * `headHold` alike). `releasable` = stuck: then「立即送出」(`sendNow`) ends it. Off → the queue goes
   * on in order under the usual rules (a prompt, `draft`, `reading` still hold it).
   */
  setSwapHold(targetId: string, active: boolean, opts: { releasable?: boolean } = {}): void {
    if (this.disposed || typeof targetId !== 'string' || !targetId) return
    const current = this.swapHolds.get(targetId)
    if (!active) {
      if (!current) return
      this.swapHolds.delete(targetId)
      this.deps.logger.log(`[notify-hold] swap-hold off terminal=${targetId} queued=${this.count(targetId)}`)
      if (this.queues.has(targetId)) this.schedule(targetId)
      return
    }
    const releasable = opts.releasable === true
    if (current) {
      if (current.releasable === releasable) return
      current.releasable = releasable
      this.deps.logger.log(`[notify-hold] swap-hold ${releasable ? 'stalled' : 'resumed'} terminal=${targetId} queued=${this.count(targetId)}`)
      return
    }
    this.swapHolds.set(targetId, { releasable })
    this.deps.logger.log(`[notify-hold] swap-hold on terminal=${targetId} queued=${this.count(targetId)}`)
    if (this.queues.has(targetId)) this.schedule(targetId)
  }

  /** T1053: tab `targetId` is held by a conversation swap. */
  isSwapHeld(targetId: string): boolean {
    return this.swapHolds.has(targetId)
  }

  /** T1053: called when「立即送出」ended a stuck swap hold (the controller drops the swap). One listener. */
  onSwapHoldReleased(listener: ((id: string) => void) | null): void {
    this.swapReleaseListener = listener
  }

  /**
   * T1053: types one fixed line of the host's (`/clear`, `/control-tower`) into contract-2 Tower `targetId`
   * and sends its Enter as a held notification's (`emitKeypress`; the window writes it `{ auto: true }`, so
   * neither is the user's input). Refused while a prompt / the menu shows or the user has a draft; waits for
   * an open atomic window; the user's keys meanwhile wait in its own atomic window. Not held by `swapHolds`.
   */
  async sendSystemLine(targetId: string, text: string, opts: { reason?: string } = {}): Promise<NotifyHoldSystemLineResult> {
    const why = opts.reason ?? 'system-line'
    if (typeof targetId !== 'string' || typeof text !== 'string' || text.length === 0
      || text.length > NOTIFY_HOLD_ANSWER_MAX_CHARS || /[\r\n]/.test(text)) {
      return { ok: false, reason: 'invalid', textWritten: false }
    }
    const notReady = (): NotifyHoldSystemLineResult | null => {
      const pm = this.deps.getPtyManager()
      if (this.disposed || !pm || !pm.isAlive(targetId)) return { ok: false, reason: 'pty-not-found', textWritten: false }
      if (!this.isContractTower(targetId)) return { ok: false, reason: 'not-contract-tower', textWritten: false }
      if (this.promptReason(targetId) !== null || this.questionMenuOpen(targetId)) return { ok: false, reason: 'prompt', textWritten: false }
      if (this.hasDraft(targetId)) return { ok: false, reason: 'draft', textWritten: false }
      return null
    }
    const before = notReady()
    if (before) return before
    if (this.atomics.has(targetId)) {
      await this.whenAtomicClosed(targetId)
      const after = notReady()
      if (after) return after
    }
    const pm = this.deps.getPtyManager()
    if (!pm) return { ok: false, reason: 'pty-not-found', textWritten: false }
    this.dropSurvey(targetId, 'system-line') // T0940
    const written = pm.writeWithResult(targetId, text)
    if (!written.ok) {
      this.deps.logger.log(`[notify-hold] system-line write-failed terminal=${targetId} reason=${why} len=${text.length} (${written.reason ?? 'unknown'})`)
      return { ok: false, reason: 'write-failed', textWritten: false }
    }
    this.openAtomic(targetId, null)
    this.deps.logger.log(`[notify-hold] system-line sent terminal=${targetId} reason=${why} part=text len=${text.length}`)
    await this.wait(NOTIFY_HOLD_ENTER_DELAY_MS)
    if (this.disposed || !this.deps.getPtyManager()?.isAlive(targetId)) {
      this.closeAtomic(targetId, 'replaced')
      return { ok: false, reason: 'pty-not-found', textWritten: true }
    }
    if (this.promptReason(targetId) !== null) {
      this.closeAtomic(targetId, 'replaced')
      return { ok: false, reason: 'prompt', textWritten: true }
    }
    const delivered = this.deps.emitKeypress({ targetId, key: 'Enter', code: 'Enter', keyCode: 13, source: 'new-conversation', reason: why })
    if (!delivered) {
      this.closeAtomic(targetId, 'replaced')
      this.deps.logger.log(`[notify-hold] system-line no-receiver terminal=${targetId} reason=${why}`)
      return { ok: false, reason: 'no-receiver', textWritten: true }
    }
    this.deps.logger.log(`[notify-hold] system-line sent terminal=${targetId} reason=${why} part=enter len=0`)
    if (this.atomics.has(targetId)) await this.whenAtomicClosed(targetId)
    return { ok: true }
  }

  // ── events (PtyManager deps, pty:write's user input) ──

  /** PTY `id`'s `blocked` (or turn) changed: arm / cancel the quiet wait. */
  onBlockedChange(id: string): void {
    const prompt = this.promptReason(id)
    if (prompt) this.lastPromptSeen.set(id, { kind: prompt, at: this.monotonicNow() }) // T1125 (CHECKPOINT)
    this.settleMenuDraft(id, false) // T1125: the menu may have closed
    if (this.queues.has(id)) this.schedule(id)
    this.considerAnsweredMenu(id) // T1126 (b): a menu may have opened for questions already answered
  }

  /**
   * The user typed into tab `id`: the quiet wait starts again. T0904: `data` feeds the S1 draft state
   * (only user input that is not a terminal reply comes here, electron/handlers/pty.ts). T0940:
   * `duringPrompt` = a hook / osc prompt was shown when it came (案 A); a single-key survey seen in
   * the output is answered by it or forgotten (案 B).
   */
  onUserInput(id: string, data?: string, opts: { duringPrompt?: boolean } = {}): void {
    if (typeof data === 'string' && data.length > 0) {
      const at = this.monotonicNow()
      // T1125: an AskUserQuestion menu that closed before this write takes its own text with it
      if (!opts.duringPrompt) this.settleMenuDraft(id, false)
      const prev = this.drafts.get(id) ?? NO_DRAFT
      const now = this.now()
      const survey = this.singleKey.take(id, now)
      const dropped = this.surveyDropped.get(id)
      this.surveyDropped.delete(id)
      const pm = this.deps.getPtyManager()
      // T1088: ↑ / ↓ count as history browsing only while the agent is known to be idle — during a turn
      // claude's ↑ in an empty box takes a queued message into the input box (not history).
      // T1125 (D900): BAT follows the line typed into an empty box (Backspace / Delete / Ctrl+U back to empty).
      const track: DraftTrackOptions = { history: pm?.isAgentTurnActive?.(id) === false, edit: true }
      let next: DraftState
      if (opts.duringPrompt) {
        next = trackDraftDuringPrompt(prev, data, track)
        if (this.questionMenuOpen(id)) this.lastPromptSeen.set(id, { kind: 'question', at })
      } else {
        const verdict = singleKeyAnswerVerdict(survey, prev, data, now)
        if (survey && verdict === 'answer') {
          next = prev
          this.deps.logger.log(`[notify-hold] single-key prompt answered terminal=${id} legend=${survey.legend} (no draft)`)
        } else {
          // T1125 / BUG-278 (diagnostics): a survey was there and this write did not answer it — why (a category)
          if (survey) this.deps.logger.log(`[notify-hold] single-key not answer terminal=${shortId(id)} legend=${survey.legend} reason=${verdict}`)
          else if (dropped && isSingleKeyInput(data)) this.deps.logger.log(`[notify-hold] single-key not answer terminal=${shortId(id)} legend=${dropped.legend} reason=consumed-by=${dropped.by}`)
          next = trackDraft(prev, data, track)
        }
      }
      // T1125 (D900): Esc Esc in a line BAT follows (no `/` / `@` menu, the agent idle) empties the input box
      let escCleared = false
      if (!opts.duringPrompt && data === '\x1b') {
        const last = this.loneEscAt.get(id)
        if (last !== undefined && at - last <= NOTIFY_HOLD_ESC_ESC_MS && next.draft && next.edit && !next.edit.trigger
          && pm?.isAgentTurnActive?.(id) === false) {
          next = { draft: false, inPaste: false }
          escCleared = true
          this.loneEscAt.delete(id)
        } else {
          this.loneEscAt.set(id, at)
        }
      } else {
        this.loneEscAt.delete(id)
      }
      if (next.draft || next.inPaste || next.history !== undefined) this.drafts.set(id, next) // T1088: + browsing history
      else this.drafts.delete(id)
      // T0964 / BUG-235 (diagnostics): what made the draft — a kind and a length, never the text
      if (!prev.draft && next.draft) {
        const cause = draftCause(prev, data, track) ?? 'unknown'
        const emptied = this.emptied.get(id)
        const after = emptied ? ` (after emptied ${Math.round(at - emptied.at)}ms)` : '' // T1125 (D901)
        this.clearEmptied(id)
        this.deps.logger.log(`[notify-hold] draft set terminal=${id} cause=${cause} bytes=${data.length}${opts.duringPrompt ? ' (during prompt)' : ''}${after}`)
        this.draftInfo.set(id, { cause, setAt: at, keys: new Map(), replies: new Map(), duringPrompt: opts.duringPrompt === true }) // T1088
        this.lastDraftClear.delete(id)
        // T1125 / BUG-278 情境 1: typed into the AskUserQuestion menu's own text box
        if (opts.duringPrompt && this.questionMenuOpen(id)) this.menuDrafts.set(id, { last: 'text' })
      } else if (prev.draft) {
        const cleared = escCleared ? null : this.noteDraftKeys(id, prev, data, next, at, track) // T1088 / BUG-270 (diagnostics only)
        const how = escCleared ? 'esc-esc' : cleared
        if (escCleared) {
          this.countDraftKeys(id, prev, data, track)
          this.endDraftInfo(id, 'esc-esc', at)
        }
        if (how && EMPTYING_KEYS.includes(how)) this.emptied.set(id, { how: how as DraftEditClearKey, at }) // T1125 (D901)
        else if (how) this.clearEmptied(id)
        const menu = this.menuDrafts.get(id)
        if (menu && opts.duringPrompt) menu.last = data.includes('\r') || data === '\x1b' ? 'submit' : (next.draft ? 'text' : menu.last)
      }
      if (!next.draft) this.menuDrafts.delete(id)
      this.lastInputAt.set(id, at)
      this.lastTouchAt.set(id, at) // T0965
      if (!prev.inPaste && data.includes('\r')) this.lastEnterAt.set(id, at)
      this.userTouchedAnsweredMenu(id, 'user input') // T1126 (b)
    }
    const queue = this.queues.get(id)
    if (!queue) return
    if (queue.quietTimer !== null) {
      this.clearTimer(queue.quietTimer)
      queue.quietTimer = null
    }
    this.schedule(id)
  }

  /**
   * T1125 (D899): a write the terminal made on its own in tab `id` (focus / mouse / cursor-position, status, window
   * reports, OSC / DCS replies; pty.ts `isTerminalAutoReply`) — switching a tab / window or clicking into it. It
   * neither sets nor clears a draft, nor ends the ↑ / ↓ browsing, nor touches the survey record; only counted for
   * the CHECKPOINT line (`keysSinceDraft`, e.g. `focus×2`).
   */
  onTerminalReply(id: string, data: string): void {
    if (this.disposed || typeof id !== 'string' || typeof data !== 'string' || data.length === 0) return
    const info = this.draftInfo.get(id)
    if (!info) return
    for (const kind of terminalReplyKinds(data)) info.replies.set(kind, (info.replies.get(kind) ?? 0) + 1)
  }

  /**
   * T0964 / BUG-235: claude took the input box of tab `id` (an applied `user-prompt-submit` hook,
   * PtyManager `onUserPromptSubmit`). The draft typed before that is gone from the input box, so it no
   * longer holds anything — unless the user sent anything in the last `NOTIFY_HOLD_SUBMIT_QUIET_MS`, or an
   * Enter in the last `NOTIFY_HOLD_SUBMIT_ENTER_GUARD_MS` (the hook may come after what the user typed next;
   * BAT cannot order the two, so then the draft is kept). A paste still open, no draft: nothing changes.
   *
   * T0972 (D503 ①): every tab, not only a contract-2 Tower — the launch-prompt turn (`/control-tower`) submits
   * about a minute before the Tower declares `--set-role tower --bat-contract 2`, and the draft typed before
   * it used to stay and hold the first inbox answer. Only a contract-2 Tower reads the draft (`holdReason`,
   * `headHold`, `considerMenuEsc` all check `isContractTower` first), so clearing it in any other tab changes
   * nothing there; the queue is rescheduled for a contract-2 Tower only (as before).
   *
   * T0978 (D516 / U-72: B): the launch-prompt turn (PtyManager `isLaunchPromptTurn`: the PTY's first
   * submit after a launch command ending with `/control-tower`) skips the Enter guard — no Enter before
   * it can be a submit of the user's whose hook comes late, because this hook is the PTY's first (T0970
   * B3: the trust dialog's Enter 517 ms before it). The quiet window and an open paste apply as before;
   * every later submit, and every tab without such a launch command, keeps the Enter guard.
   */
  onPromptSubmitted(id: string): void {
    if (this.disposed || typeof id !== 'string') return
    this.endStaleCheck(id) // T1088: the Enter that cleared the draft was a submit after all
    const state = this.drafts.get(id)
    if (!state?.draft || state.inPaste) return
    const now = this.monotonicNow()
    const sinceInput = now - (this.lastInputAt.get(id) ?? -Infinity)
    const lastEnter = this.lastEnterAt.get(id)
    const sinceEnter = lastEnter === undefined ? Infinity : now - lastEnter
    const launchTurn = this.deps.getPtyManager()?.isLaunchPromptTurn?.(id) === true
    const enterGuarded = !launchTurn && sinceEnter < NOTIFY_HOLD_SUBMIT_ENTER_GUARD_MS
    if (sinceInput < NOTIFY_HOLD_SUBMIT_QUIET_MS || enterGuarded) {
      this.deps.logger.log(`[notify-hold] draft kept terminal=${id} (user-prompt-submit${launchTurn ? '; launch-prompt turn' : ''}; input ${Math.round(sinceInput)} ms / Enter ${Number.isFinite(sinceEnter) ? Math.round(sinceEnter) : 'none'} ms before)`)
      return
    }
    this.drafts.delete(id)
    this.menuDrafts.delete(id) // T1125
    this.clearEmptied(id)
    const tower = this.isContractTower(id)
    const enterNote = launchTurn && sinceEnter < NOTIFY_HOLD_SUBMIT_ENTER_GUARD_MS ? `; launch-prompt turn, Enter ${Math.round(sinceEnter)} ms before not guarded` : ''
    this.deps.logger.log(`[notify-hold] draft cleared terminal=${id} (user-prompt-submit${tower ? '' : '; not a contract-2 Tower yet'}${enterNote})`)
    this.endDraftInfo(id, 'hook', now) // T1088 (a separate line: the one above stays as it was)
    if (tower && this.queues.has(id)) this.schedule(id)
  }

  /**
   * T0904: a user write to tab `id` (not a helper's). true = kept here (the atomic window of a
   * notification is open; written right after its Enter); false = write it now. `submit` = the
   * window's `{ auto: true }` / `{ submit: true }` write: its `\r` is the notification's Enter.
   */
  holdUserWrite(id: string, data: string, opts: { submit?: boolean } = {}): boolean {
    if (opts.submit) this.dropSurvey(id, 'submit') // T0940: BAT's own write ends the survey record
    const atomic = this.atomics.get(id)
    if (!atomic || typeof data !== 'string') return false
    if (opts.submit && data.includes('\r')) return false
    atomic.buffered.push(data)
    return true
  }

  /** T0904: a `{ auto: true }` / `{ submit: true }` write reached PTY `id`; its `\r` closes the atomic window. */
  afterSubmitWrite(id: string, data: string): void {
    this.dropSurvey(id, 'submit') // T0940
    if (typeof data === 'string' && data.includes('\r') && this.atomics.has(id)) this.closeAtomic(id, 'enter')
  }

  /**
   * T0940 案 B: output of PTY `id` (PtyManager `onPtyOutput`; read only, nothing is changed). Only a
   * contract-2 Tower is scanned for claude's single-key survey.
   */
  onPtyOutput(id: string, data: string): void {
    if (this.disposed || typeof id !== 'string' || typeof data !== 'string' || data.length === 0) return
    // T0965: the PTY answered BAT's Esc — claude closed the AskUserQuestion menu
    const queue = this.queues.get(id)
    if (queue?.menuEsc?.state === 'sent') this.menuEscAnswered(id, queue, queue.menuEsc)
    const answeredEsc = this.answeredMenus.get(id) // T1126 (b): the PTY answered BAT's Esc to an answered menu
    if (answeredEsc?.state === 'sent') this.answeredMenuEscAnswered(id, answeredEsc)
    this.settleMenuDraft(id, true) // T1125: the menu closed and claude went on
    if (!this.isContractTower(id)) {
      if (this.singleKey.has(id)) this.singleKey.forget(id)
      return
    }
    const record = this.singleKey.scan(id, data, this.now())
    if (record) {
      this.deps.logger.log(`[notify-hold] single-key prompt shown terminal=${id} legend=${record.legend}`)
      this.surveyDropped.delete(id)
      this.lastPromptSeen.set(id, { kind: `single-key:${record.legend}`, at: this.monotonicNow() }) // T1125 (CHECKPOINT)
    }
  }

  /**
   * The user pressed a mouse button in tab `id`. T1125 (D899): a click into the tab or its input box (also to give
   * it the focus) no longer forgets claude's survey record (T0940 did: BUG-278 情境 2). A click on a menu option
   * may submit the AskUserQuestion menu (`settleMenuDraft`).
   */
  onMousePress(id: string): void {
    this.lastTouchAt.set(id, this.monotonicNow()) // T0965: no Esc to a menu the user just clicked
    this.userTouchedAnsweredMenu(id, 'mouse press') // T1126 (b)
    const menu = this.menuDrafts.get(id)
    if (menu) menu.last = 'submit'
  }

  /**
   * T0940 案 A: tab `id` shows a hook / osc prompt now (asked before `noteUserInput` clears it).
   * T0965: + a contract-2 Tower's AskUserQuestion menu that may still be open (an arrow key after the first
   * key cleared `question` is a menu key, not a draft).
   */
  isPromptShown(id: string): boolean {
    return this.promptReason(id) !== null || (this.questionMenuOpen(id) && this.isContractTower(id))
  }

  /**
   * T0971 / BUG-237: the inbox hint line (proxied `tower-inbox:menu-hint`, read only) — which `U-n` of `menu`
   * BAT would close tab `id`'s menu for, were the answer held now: `considerMenuEsc`'s conditions without its
   * waits (draft, input / output quiet) — a contract-2 Tower that shows `question` (`via: 'question'`) or whose
   * menu record alone is open (`via: 'menu'`), and `menuEscDecision` = `esc` for that id. `via: null` = no
   * menu BAT could close (then `ids` is empty). Changes nothing.
   */
  menuEscPreview(id: string, menu: MenuOpen | null, questions?: readonly InboxQuestionInfo[]): { ids: string[]; via: 'question' | 'menu' | null; decision: MenuEscDecision | 'no-menu'; fresh?: string[] } {
    const base: { ids: string[]; via: 'question' | 'menu' | null; decision: MenuEscDecision | 'no-menu' } = menu
      ? this.menuOpenPreview(id, menu)
      : { ids: [], via: null, decision: 'no-menu' }
    if (!questions) return base
    return this.freshPreview(id, menu, questions, base)
  }

  /**
   * T1126 / BUG-279 (a): `menuEscPreview` with the window's `questions` — `fresh` = the fresh questions (no
   * `menu_open` for them yet) an answer would be held for now (`freshPendingFor`); and when a menu is open whose
   * record names one of them (or names none: T0965), that id joins `ids` as `considerMenuEsc` would close it.
   */
  private freshPreview(
    id: string,
    menu: MenuOpen | null,
    questions: readonly InboxQuestionInfo[],
    base: { ids: string[]; via: 'question' | 'menu' | null; decision: MenuEscDecision | 'no-menu' },
  ): { ids: string[]; via: 'question' | 'menu' | null; decision: MenuEscDecision | 'no-menu'; fresh: string[] } {
    const pm = this.deps.getPtyManager()
    const candidates = questions.filter(q => freshQuestionIds(menu, `${q.id}：-`, questions).length > 0)
    if (this.disposed || !pm || !pm.isAlive(id) || !pm.closeQuestionMenu || !this.isContractTower(id) || candidates.length === 0) {
      return { ...base, fresh: [] }
    }
    const now = this.now()
    const fresh = candidates.filter(q => this.freshPendingFor(id, [q.id], now)).map(q => q.id)
    const prompt = this.promptReason(id)
    const via = prompt === 'question' ? 'question' : prompt === null && this.questionMenuOpen(id) ? 'menu' : null
    if (!via) return { ...base, fresh }
    const recordOpenedAt = pm.getQuestionMenuOpenedAt?.(id) ?? null
    const recordIds = pm.getQuestionMenuIds?.(id) ?? null
    const ids = [...base.ids]
    for (const q of candidates) {
      if (!ids.includes(q.id) && freshMenuEscDecision([q.id], now, q.ageMs, recordOpenedAt, recordIds) === 'esc') ids.push(q.id)
    }
    const decision: MenuEscDecision | 'no-menu' = ids.length > 0 ? 'esc' : base.decision === 'no-menu' ? 'no-menu-open' : base.decision
    return { ids, via, decision, fresh }
  }

  /** T0971: `menuEscPreview` for CT's `menu_open` `menu` (unchanged by T1126). */
  private menuOpenPreview(id: string, menu: MenuOpen): { ids: string[]; via: 'question' | 'menu' | null; decision: MenuEscDecision | 'no-menu' } {
    const pm = this.deps.getPtyManager()
    if (this.disposed || !pm || !pm.isAlive(id) || !pm.closeQuestionMenu || !this.isContractTower(id)) return { ids: [], via: null, decision: 'no-menu' }
    const prompt = this.promptReason(id)
    // T0993 (H-4 (c)): agy's OSC `question` is a menu like claude's (P2 / T0988 sent it no Esc)
    const via = prompt === 'question' ? 'question' : prompt === null && this.questionMenuOpen(id) ? 'menu' : null
    if (!via) {
      // T1021 / BUG-250: the menu is about to open — an answer now is held and closes it once it shows.
      // `via: 'menu'` (no record says so yet; the window asks again every 2 s, as for the record alone)
      const pendingIds = prompt === null ? menu.ids.filter(answerId => this.menuPendingFor(id, menu, `${answerId}：-`)) : []
      return pendingIds.length > 0 ? { ids: pendingIds, via: 'menu', decision: 'esc' } : { ids: [], via: null, decision: 'no-menu' }
    }
    const recordOpenedAt = pm.getQuestionMenuOpenedAt?.(id) ?? null
    let decision: MenuEscDecision | 'no-menu' = 'no-menu'
    const ids: string[] = []
    for (const answerId of menu.ids) {
      // the same decision an answer `U-n：…` gets in considerMenuEsc (one id per call)
      const one = menuEscDecision(menu, `${answerId}：-`, recordOpenedAt)
      if (decision === 'no-menu' || one === 'esc') decision = one
      if (one === 'esc') ids.push(answerId)
    }
    return { ids, via, decision }
  }

  /**
   * T0904: a window / client (`reporter`) reports whether the user reads tab `id` (proxied
   * `terminal:reading-state`). Reading while any reporter says so.
   */
  setReading(id: string, reporter: string, reading: boolean): void {
    if (typeof id !== 'string' || !id) return
    let set = this.readers.get(id)
    const before = !!set && set.size > 0
    if (reading) {
      if (!set) {
        set = new Set()
        this.readers.set(id, set)
      }
      set.add(reporter)
    } else if (set) {
      set.delete(reporter)
      if (set.size === 0) this.readers.delete(id)
    }
    const after = this.readingActive(id)
    if (before === after) return
    this.deps.logger.log(`[notify-hold] reading terminal=${id} reading=${after}`)
    if (this.queues.has(id)) this.schedule(id)
  }

  /** PTY `id` is gone (exit / kill / restart's kill): everything held for it is dropped. */
  onPtyExit(id: string): void {
    this.dropAll(id, 'pty-ended')
    this.forgetTab(id)
  }

  /** The Terminal Server died; the rebuilt shells run none of the agents: everything is dropped. */
  onServerRecovery(): void {
    for (const id of [...this.queues.keys()]) this.dropAll(id, 'server-recovery')
    for (const id of new Set([...this.drafts.keys(), ...this.readers.keys(), ...this.atomics.keys(), ...this.answered.keys(), ...this.answeredMenus.keys()])) this.forgetTab(id)
    this.singleKey.clear()
  }

  // ── the windows (renderer IPC) ──

  /** Held items of tab `id`, or of every tab. */
  list(id?: string): NotifyHoldChangedEvent[] {
    const ids = id !== undefined ? (this.queues.has(id) ? [id] : []) : [...this.queues.keys()]
    return ids.map(terminalId => this.eventOf(terminalId))
  }

  /** Cancels one held item of tab `id` (`holdId`), or all of them; returns how many. */
  cancel(id: string, holdId?: string): number {
    const queue = this.queues.get(id)
    if (!queue) return 0
    const victims = holdId === undefined ? [...queue.items] : queue.items.filter(item => item.holdId === holdId)
    for (const item of victims) this.remove(queue, item, 'cancelled', 'user')
    if (victims.length > 0) this.afterChange(id)
    return victims.length
  }

  /**
   * T0904「立即送出」: `draft` / `reading` no longer hold tab `id`'s items up to `holdId` (all when
   * absent; order kept). A prompt still holds them (their Enter would answer it, BUG-196). Returns how
   * many items were released.
   */
  sendNow(id: string, holdId?: string): number {
    const queue = this.queues.get(id)
    if (!queue) return 0
    const last = holdId === undefined ? queue.items.length - 1 : queue.items.findIndex(item => item.holdId === holdId)
    if (last < 0) return 0
    for (let i = 0; i <= last; i++) queue.items[i].forced = true
    // T1053: a stuck conversation swap (no `--set-role tower`) ends here — the only way past its hold
    if (this.swapHolds.get(id)?.releasable) {
      this.swapHolds.delete(id)
      this.deps.logger.log(`[notify-hold] swap-hold released terminal=${id} (send-now) queued=${queue.items.length}`)
      try {
        this.swapReleaseListener?.(id)
      } catch (e) {
        this.deps.logger.log(`[notify-hold] swap-hold release listener failed terminal=${id}: ${e instanceof Error ? e.message : String(e)}`)
      }
    }
    this.deps.logger.log(`[notify-hold] send-now terminal=${id} count=${last + 1}${this.promptReason(id) ? ` (still held: ${this.promptReason(id)})` : ''}`)
    if (queue.quietTimer !== null) {
      this.clearTimer(queue.quietTimer)
      queue.quietTimer = null
    }
    if (!queue.sending && this.headHold(id) === null) {
      this.noteRelease(id, queue, null) // T1088 (log only)
      this.emitChangedEvent(id)
      void this.send(id, queue)
    } else {
      this.schedule(id)
    }
    return last + 1
  }

  /**
   * T1125 / BUG-278:「我沒在輸入（回報誤判）」— the user says tab `id`'s input box is empty. One CHECKPOINT line
   * (categories and numbers only), then the draft state goes and the held items go as「立即送出」(a prompt still
   * holds them). A user's action (D228 unchanged). Returns how many items were released.
   */
  reportFalseDraft(id: string): number {
    if (this.disposed || typeof id !== 'string' || !id) return 0
    const at = this.monotonicNow()
    const now = this.now()
    const info = this.draftInfo.get(id)
    const state = this.drafts.get(id)
    const queue = this.queues.get(id)
    const head = queue?.items[0]
    const counts = new Map<string, number>(info?.keys ?? [])
    for (const [kind, n] of info?.replies ?? []) counts.set(kind, (counts.get(kind) ?? 0) + n)
    const keys = formatDraftKeyCounts(counts).replace(/ /g, ',')
    const prompt = this.lastPromptSeen.get(id)
    const close = this.deps.getPtyManager()?.getLastQuestionMenuClose?.(id) ?? null
    const emptied = this.emptied.get(id)
    const draftCauseValue = info?.cause ?? (state?.draft ? 'unknown' : emptied ? `emptied:${emptied.how}` : 'none')
    this.deps.logger.log(
      `[notify-hold] CHECKPOINT false-draft terminal=${shortId(id)} draftCause=${field(draftCauseValue)}`
      + ` draftAgeMs=${info ? Math.max(0, Math.round(at - info.setAt)) : -1}`
      + ` heldCount=${queue?.items.length ?? 0} heldForMs=${head ? Math.max(0, Math.round(now - head.heldAt)) : 0}`
      + ` keysSinceDraft=${field(keys)} duringPrompt=${info?.duringPrompt ? 'yes' : 'no'}`
      + ` lastPrompt=${prompt ? `${field(prompt.kind)}@${Math.max(0, Math.round(at - prompt.at))}` : 'none'}`
      + ` lastMenuClose=${close ? `${field(close.cause)}@${Math.max(0, Math.round(now - close.at))}` : 'none'}`,
    )
    if (state) this.drafts.delete(id)
    this.menuDrafts.delete(id)
    this.loneEscAt.delete(id)
    this.clearEmptied(id)
    if (info || state?.draft) this.endDraftInfo(id, 'user-report', at)
    return queue ? this.sendNow(id) : 0
  }

  /** Items held for tab `id` (tests, logs). */
  count(id: string): number {
    return this.queues.get(id)?.items.length ?? 0
  }

  /** T0904: tab `id`'s S1 draft state (tests, logs). */
  hasDraft(id: string): boolean {
    return this.drafts.get(id)?.draft ?? false
  }

  dispose(): void {
    this.disposed = true
    for (const queue of this.queues.values()) this.clearQueueTimers(queue)
    this.queues.clear()
    for (const atomic of this.atomics.values()) {
      this.clearTimer(atomic.timer)
      for (const resolve of atomic.waiters.splice(0)) resolve()
    }
    this.atomics.clear()
    this.drafts.clear()
    this.draftInfo.clear() // T1088
    this.lastDraftClear.clear()
    this.menuDrafts.clear() // T1125
    this.loneEscAt.clear()
    for (const timer of this.emptiedTimers.values()) this.clearTimer(timer)
    this.emptiedTimers.clear()
    this.emptied.clear()
    this.surveyDropped.clear()
    this.lastPromptSeen.clear()
    for (const timer of this.staleChecks.values()) this.clearTimer(timer)
    this.staleChecks.clear()
    this.lastInputAt.clear() // T0964
    this.lastEnterAt.clear()
    this.lastTouchAt.clear() // T0965
    this.readers.clear()
    this.singleKey.clear()
    this.swapHolds.clear() // T1053
    this.swapReleaseListener = null
    this.answered.clear() // T1126
    for (const state of this.answeredMenus.values()) this.clearTimer(state.timer)
    this.answeredMenus.clear()
  }

  // ── internals ──

  // ── T1088 / BUG-270: draft diagnostics (logs only; nothing is held, sent or cleared differently) ──

  /**
   * A write while tab `id` had a draft: count its key kinds; when `trackDraft` cleared the draft with
   * Enter / Ctrl+C, log it (contract-2 Towers) and, for an Enter in a hook Tower, wait for its submit.
   */
  private noteDraftKeys(id: string, prev: DraftState, data: string, next: DraftState, at: number, track: DraftTrackOptions): DraftClearKey | null {
    const info = this.draftInfo.get(id)
    const clearedBy = this.countDraftKeys(id, prev, data, track)
    if (next.draft || !clearedBy) return null
    this.endDraftInfo(id, clearedBy, at)
    if (clearedBy === 'enter') this.startStaleCheck(id, info, at)
    return clearedBy
  }

  /** T1088: counts the key kinds of `data` into tab `id`'s draft info; returns the key that cleared it (if any). */
  private countDraftKeys(id: string, prev: DraftState, data: string, track: DraftTrackOptions): DraftClearKey | null {
    const info = this.draftInfo.get(id)
    const { kinds, clearedBy } = draftKeyDiagnostics(prev, data, track)
    if (info) for (const kind of kinds) info.keys.set(kind, (info.keys.get(kind) ?? 0) + 1)
    return clearedBy
  }

  /** T1125 (diagnostics): tab `id`'s survey record goes because of a write that was not the user's key (`by`). */
  private dropSurvey(id: string, by: string): void {
    const record = this.singleKey.peek(id)
    if (record) this.surveyDropped.set(id, { legend: record.legend, by })
    this.singleKey.drop(id)
  }

  /**
   * T1125 / BUG-278 情境 1: a draft set while tab `id`'s AskUserQuestion menu was open was typed into the menu's
   * own text box (claude 2.1.331: the menu's「Type something」field has the focus; the prompt input box is not
   * shown). Once no prompt and no menu record remain: the last write in the menu was Enter / Esc / a click (the
   * menu answered or closed) → the draft goes, logged `draft cleared … cause=menu-closed`; the last was text →
   * kept (the user may be typing into the input box already; BAT cannot tell). `reschedule` = schedule the queue.
   */
  private settleMenuDraft(id: string, reschedule: boolean): void {
    const record = this.menuDrafts.get(id)
    if (!record || this.promptReason(id) !== null || this.questionMenuOpen(id)) return
    this.menuDrafts.delete(id)
    const close = this.deps.getPtyManager()?.getLastQuestionMenuClose?.(id) ?? null
    const cause = field(close?.cause ?? 'prompt-ended')
    const state = this.drafts.get(id)
    if (!state?.draft || state.inPaste) return
    if (record.last !== 'submit') {
      this.deps.logger.log(`[notify-hold] draft kept terminal=${shortId(id)} (menu closed: ${cause}; text was the last write in the menu)`)
      return
    }
    this.drafts.delete(id)
    this.endDraftInfo(id, 'menu-closed', this.monotonicNow(), ` menuClose=${cause}`)
    if (reschedule && this.isContractTower(id) && this.queues.has(id)) this.schedule(id)
  }

  /**
   * T1125 (D901): how long tab `id` must still wait after its input box was emptied (0 = not waiting): until
   * `NOTIFY_HOLD_DRAFT_EMPTIED_QUIET_MS` without the user's input (`lastInputAt`).
   */
  private emptiedWait(id: string): number {
    const emptied = this.emptied.get(id)
    if (!emptied) return 0
    const since = Math.max(emptied.at, this.lastInputAt.get(id) ?? -Infinity)
    return Math.max(0, NOTIFY_HOLD_DRAFT_EMPTIED_QUIET_MS - (this.monotonicNow() - since))
  }

  private clearEmptied(id: string): void {
    this.emptied.delete(id)
    const timer = this.emptiedTimers.get(id)
    if (timer === undefined) return
    this.emptiedTimers.delete(id)
    this.clearTimer(timer)
  }

  /** T1125 (D901): re-checks tab `id` when its emptied wait ends (one timer per tab, moved by every key). */
  private armEmptiedTimer(id: string): void {
    const wait = this.emptiedWait(id)
    const old = this.emptiedTimers.get(id)
    if (old !== undefined) this.clearTimer(old)
    this.emptiedTimers.delete(id)
    if (wait <= 0) return
    const timer = this.setTimer(() => {
      if (this.emptiedTimers.get(id) !== timer) return
      this.emptiedTimers.delete(id)
      if (!this.disposed && this.queues.has(id)) this.schedule(id)
    }, wait)
    this.emptiedTimers.set(id, timer)
  }

  /** The draft of tab `id` is gone (`cause`): one log line with its age and key counts (contract-2 Towers). */
  private endDraftInfo(id: string, cause: DraftClearKey | 'hook' | 'menu-closed' | 'user-report', at: number, extra = ''): void {
    const info = this.draftInfo.get(id)
    this.draftInfo.delete(id)
    this.lastDraftClear.set(id, cause)
    if (!this.isContractTower(id)) return
    const age = info ? `${Math.round((at - info.setAt) / 1000)}s` : '?'
    const keys = info ? formatDraftKeyCounts(info.keys) : '?'
    // the hook clear keeps its own `draft cleared … (user-prompt-submit)` line (T0964); this one is extra
    const head = cause === 'hook' ? 'draft keys' : 'draft cleared'
    this.deps.logger.log(`[notify-hold] ${head} terminal=${shortId(id)} cause=${cause} draftAge=${age} setBy=${info?.cause ?? 'unknown'}${extra} keys: ${keys}`)
  }

  /**
   * An Enter cleared a hook Tower's draft: claude submits a non-empty input box and fires
   * `user-prompt-submit` (~0.1 s, T1086); none within `NOTIFY_HOLD_SUBMIT_ENTER_GUARD_MS` → the box was most
   * likely empty, the draft stale. Logged only.
   */
  private startStaleCheck(id: string, info: { cause: string; setAt: number } | undefined, at: number): void {
    this.endStaleCheck(id)
    const pm = this.deps.getPtyManager()
    if (!pm || !this.isContractTower(id) || pm.getBlockedDetection(id) !== 'hook') return
    const turn = pm.isAgentTurnActive ? ` turn=${pm.isAgentTurnActive(id) ? 'active' : 'idle'}` : ''
    const age = info ? `${Math.round((at - info.setAt) / 1000)}s` : '?'
    const timer = this.setTimer(() => {
      if (this.staleChecks.get(id) !== timer) return
      this.staleChecks.delete(id)
      if (this.disposed) return
      this.deps.logger.log(`[notify-hold] draft stale? terminal=${shortId(id)} enter-without-submit draftAge=${age} cause=${info?.cause ?? 'unknown'}${turn}`)
    }, NOTIFY_HOLD_SUBMIT_ENTER_GUARD_MS)
    this.staleChecks.set(id, timer)
  }

  private endStaleCheck(id: string): void {
    const timer = this.staleChecks.get(id)
    if (timer === undefined) return
    this.staleChecks.delete(id)
    this.clearTimer(timer)
  }

  /**
   * T1088: a contract-2 Tower's head is held (`reason`) or no longer held (null): when a hold ends, one line
   * saying why it ended. Logs only.
   */
  private noteRelease(id: string, queue: TargetQueue, reason: NotifyHoldReason | null): void {
    if (reason !== null) {
      if (reason !== 'queued' && this.isContractTower(id)) queue.heldBy = reason
      return
    }
    const held = queue.heldBy
    if (held === null) return
    queue.heldBy = null
    const head = queue.items[0]
    let why: string
    if (head?.forced) why = 'send-now'
    else if (held === 'draft' && this.emptied.has(id)) {
      // T1125 (D901): the input box was emptied and the user sent nothing for NOTIFY_HOLD_DRAFT_EMPTIED_QUIET_MS
      const emptied = this.emptied.get(id)!
      why = `draft-emptied(${emptied.how}) waited=${Math.round(this.monotonicNow() - emptied.at)}`
      this.clearEmptied(id)
    } else if (held === 'draft') why = `draft-cleared(${this.lastDraftClear.get(id) ?? 'other'})`
    else if (held === 'reading') why = this.readingCapped(queue) ? 'reading-limit' : 'reading-ended'
    else if (held === 'new-conversation') why = 'swap-ended'
    else why = `prompt-ended(${held})`
    const heldFor = head ? ` heldFor=${Math.round((this.now() - head.heldAt) / 1000)}s` : ''
    this.deps.logger.log(`[notify-hold] release terminal=${shortId(id)} held=${held} release=${why}${heldFor} count=${queue.items.length}`)
  }

  /** T0904: tab `id` is a Tower that declared the BAT ↔ CT contract this BAT speaks (W0). */
  private isContractTower(id: string): boolean {
    const pm = this.deps.getPtyManager()
    if (!pm?.getTowerContract) return false
    return towerContractStatus(pm.getTerminalRole?.(id) ?? null, pm.getTowerContract(id) ?? null) === 'match'
  }

  /** T0788: the prompt reason tab `id` waits on (every tab), or null. */
  private promptReason(id: string): NotifyHoldReason | null {
    const state = this.deps.getPtyManager()?.getBlockedState(id) ?? null
    return state && NOTIFY_HOLD_REASONS.includes(state.reason) ? state.reason as NotifyHoldReason : null
  }

  /** T0965: tab `id`'s AskUserQuestion menu may still be open (PtyManager; absent = never). */
  private questionMenuOpen(id: string): boolean {
    return this.deps.getPtyManager()?.hasOpenQuestionMenu?.(id) === true
  }

  private readingActive(id: string): boolean {
    return (this.readers.get(id)?.size ?? 0) > 0
  }

  /** Why a helper write (or an answer) to `targetId` is held now, or null (written as before). */
  private holdReason(ctx: HandlerContext | null, targetId: string, channel: string, kind: 'notify' | 'answer'): NotifyHoldReason | null {
    if (this.disposed) return null
    const queue = this.queues.get(targetId)
    if (queue && queue.items.length > 0) return 'queued'
    const pm = this.deps.getPtyManager()
    if (!pm || !pm.isAlive(targetId)) return null
    const prompt = this.promptReason(targetId)
    if (prompt) return prompt
    if (this.swapHolds.has(targetId)) return 'new-conversation' // T1053 (after a prompt, as in headHold)
    if (this.isContractTower(targetId)) {
      if (this.atomics.has(targetId)) return 'queued'
      // T0965 / BUG-236: the menu may still be open though `question` was cleared — never typed into it
      // T0968: Worker notifications too (their Enter would pick an option); never an Esc for them
      if (this.questionMenuOpen(targetId)) return 'question'
      this.settleMenuDraft(targetId, false) // T1125
      if (this.hasDraft(targetId) || this.emptiedWait(targetId) > 0) return 'draft' // T1125 (D901): + emptied, waiting
      if (kind === 'notify' && this.readingActive(targetId)) return 'reading'
    }
    if (ctx && pm.getBlockedDetection(targetId) === 'none') {
      this.deps.logger.log(`[notify-hold] skipped (detection none) terminal=${targetId} source=${ctx.helper?.terminalId ?? 'n/a'} channel=${channel}`)
    }
    return null
  }

  /**
   * What holds the first item of tab `id`'s queue now (null = it may go). A prompt holds every tab
   * (T0788); `draft` / `reading` / an open atomic window only a contract-2 Tower, and only before the
   * item's text went out.
   */
  private headHold(id: string): NotifyHoldReason | null {
    const prompt = this.promptReason(id)
    if (prompt) return prompt
    const queue = this.queues.get(id)
    const head = queue?.items[0]
    // T1053 (after a prompt, as in holdReason): an item whose text already went out still gets its Enter
    if (this.swapHolds.has(id) && !head?.textSent) return 'new-conversation'
    if (!queue || !head || head.textSent || !this.isContractTower(id)) return null
    if (this.atomics.has(id)) return 'queued'
    // T0965 / BUG-236: an answer waits for the menu to close (「立即送出」releases it: the record may be stale)
    // T0968: a Worker notification too
    if (!head.forced && this.questionMenuOpen(id)) return 'question'
    // T1021 / BUG-250: the menu this answer belongs to is about to open (「立即送出」releases it)
    if (this.menuPending(id, head)) return 'question'
    if (head.forced) return null
    this.settleMenuDraft(id, false) // T1125
    if (this.hasDraft(id) || this.emptiedWait(id) > 0) return 'draft' // T1125 (D901): + emptied, waiting
    if (head.kind !== 'answer' && this.readingActive(id) && !this.readingCapped(queue)) return 'reading'
    return null
  }

  private readingCapped(queue: TargetQueue): boolean {
    return queue.readingSince !== null && this.now() - queue.readingSince >= NOTIFY_HOLD_READING_MAX_MS
  }

  private queueOf(id: string): TargetQueue {
    let queue = this.queues.get(id)
    if (!queue) {
      queue = {
        items: [],
        quietTimer: null,
        sending: false,
        readingSince: null,
        readingCapTimer: null,
        remindTimer: null,
        reminded: false,
        lastReason: null,
        lastDetail: '',
        menuEsc: null,
        menuTimer: null,
        menuWaitLogged: null,
        menuSkipLogged: null,
        menuPendingLogged: null,
        menuPendingTimer: null,
        heldBy: null,
      }
      this.queues.set(id, queue)
    }
    return queue
  }

  private deleteQueue(id: string, queue: TargetQueue): void {
    this.clearQueueTimers(queue)
    if (this.queues.get(id) === queue) this.queues.delete(id)
  }

  private clearQueueTimers(queue: TargetQueue): void {
    if (queue.quietTimer !== null) this.clearTimer(queue.quietTimer)
    if (queue.readingCapTimer !== null) this.clearTimer(queue.readingCapTimer)
    if (queue.remindTimer !== null) this.clearTimer(queue.remindTimer)
    queue.quietTimer = null
    queue.readingCapTimer = null
    queue.remindTimer = null
    this.clearMenuTimer(queue) // T0965
    this.endMenuEsc(queue)
    this.clearMenuPendingTimer(queue) // T1021
  }

  private newItem(ctx: HandlerContext, targetId: string, reason: string, now: number): HeldItem {
    const sourceTerminalId = ctx.helper?.terminalId
    const workorder = sourceTerminalId ? this.deps.getPtyManager()?.getWorkorder?.(sourceTerminalId) : undefined
    const item: HeldItem = {
      holdId: `h-${++this.seq}`,
      targetId,
      connectionId: ctx.connectionId ?? null,
      ...(sourceTerminalId ? { sourceTerminalId } : {}),
      ...(workorder ? { workorder } : {}),
      heldAt: now,
      reason,
      kind: 'notify',
    }
    return item
  }

  private full(ctx: HandlerContext, targetId: string, reason: string, len: number): NotifyHoldDecision {
    this.deps.logger.log(`[notify-hold] dropped terminal=${targetId} source=${ctx.helper?.terminalId ?? 'n/a'} reason=held-full (${reason}) len=${len} max=${NOTIFY_HOLD_MAX_PER_TARGET}`)
    this.mirror('dropped', { targetTerminalId: targetId, sourceTerminalId: ctx.helper?.terminalId, reason: 'held-full', len })
    return { ok: false, reason: 'held-full' }
  }

  private logHeld(item: HeldItem, part: 'text' | 'enter', len: number): void {
    this.deps.logger.log(`[notify-hold] held ${describe(item)} reason=${item.reason} part=${part} len=${len} queued=${this.count(item.targetId)}`)
    this.mirror('held', { targetTerminalId: item.targetId, sourceTerminalId: item.sourceTerminalId, holdId: item.holdId, reason: item.reason, part, len })
  }

  private mirror(action: string, payload: Record<string, unknown>): void {
    try {
      this.deps.mirrorToBatScripts?.('notify-hold', { action, ...payload })
    } catch { /* logging only */ }
  }

  private itemsOf(id: string): NotifyHoldItem[] {
    return (this.queues.get(id)?.items ?? []).map(item => ({
      holdId: item.holdId,
      ...(item.sourceTerminalId ? { sourceTerminalId: item.sourceTerminalId } : {}),
      ...(item.workorder ? { workorder: item.workorder } : {}),
      heldAt: item.heldAt,
      hasText: item.text !== undefined,
      hasEnter: !!item.enter,
      ...(item.kind === 'answer' ? { kind: 'answer' as const } : {}),
    }))
  }

  private eventOf(id: string): NotifyHoldChangedEvent {
    const items = this.itemsOf(id)
    const reason = this.shownReason(id, items.length > 0 ? this.headHold(id) : null)
    const draft = reason === 'draft' ? this.draftDetail(id) : null
    return { terminalId: id, items, ...(reason ? { reason } : {}), ...(draft ? { draft } : {}) }
  }

  /**
   * T1125 / BUG-278: why a contract-2 Tower's queue waits for `draft` — the kind of input BAT judged and how long ago
   * (ms on the host), or the emptied input box and how long it still waits. Never the text.
   */
  private draftDetail(id: string): NonNullable<NotifyHoldChangedEvent['draft']> | null {
    const wait = this.emptiedWait(id)
    const emptied = this.emptied.get(id)
    if (wait > 0 && emptied) return { cause: emptied.how, ageMs: Math.max(0, Math.round(this.monotonicNow() - emptied.at)), emptiedRemainingMs: Math.round(wait) }
    const info = this.draftInfo.get(id)
    return { cause: info?.cause ?? 'unknown', ageMs: info ? Math.max(0, Math.round(this.monotonicNow() - info.setAt)) : -1 }
  }

  /** T1125: what of the draft detail the windows were last told (a new one is sent when it changes). */
  private detailKey(id: string, reason: NotifyHoldReason | null): string {
    if (reason !== 'draft') return ''
    const emptied = this.emptied.get(id)
    if (emptied && this.emptiedWait(id) > 0) return `emptied:${emptied.how}:${this.lastInputAt.get(id) ?? emptied.at}`
    return `draft:${this.draftInfo.get(id)?.setAt ?? '?'}`
  }

  /** T0904: the reason the windows see — contract-2 Towers only (every other tab: as before, none). */
  private shownReason(id: string, reason: NotifyHoldReason | null): NotifyHoldReason | null {
    return reason && this.isContractTower(id) ? reason : null
  }

  /** Tells the windows the queue of `id` now (items and why the first waits). */
  private emitChangedEvent(id: string): void {
    const event = this.eventOf(id)
    const queue = this.queues.get(id)
    if (queue) {
      queue.lastReason = event.reason ?? null
      queue.lastDetail = this.detailKey(id, event.reason ?? null) // T1125
    }
    try {
      this.deps.emitChanged?.(event)
    } catch (e) {
      this.deps.logger.log(`[notify-hold] emitChanged failed terminal=${id}: ${e instanceof Error ? e.message : String(e)}`)
    }
  }

  /** The queue changed: tell the windows, drop an empty queue, (re)consider sending. */
  private afterChange(id: string): void {
    const queue = this.queues.get(id)
    this.emitChangedEvent(id)
    if (!queue) return
    if (queue.items.length === 0) {
      if (queue.quietTimer !== null) this.clearTimer(queue.quietTimer)
      queue.quietTimer = null
      if (!queue.sending) this.deleteQueue(id, queue)
      return
    }
    this.schedule(id)
  }

  /** 4. held → no wait; not held → wait `NOTIFY_HOLD_QUIET_MS` (unless a wait / a send runs). */
  private schedule(id: string): void {
    const queue = this.queues.get(id)
    if (!queue || queue.items.length === 0 || this.disposed) return
    this.markMenuSeen(id, queue) // T1021 (before headHold: an answer that saw the menu never waits for one again)
    const reason = this.headHold(id)
    this.noteRelease(id, queue, reason) // T1088 (log only)
    this.noteHold(id, queue, reason)
    this.noteMenuPending(id, queue) // T1021
    if (reason === 'draft') this.armEmptiedTimer(id) // T1125 (D901)
    if (this.shownReason(id, reason) !== queue.lastReason || this.detailKey(id, reason) !== queue.lastDetail) this.emitChangedEvent(id)
    if (reason) {
      if (queue.quietTimer !== null) {
        this.clearTimer(queue.quietTimer)
        queue.quietTimer = null
      }
      if (reason === 'question') this.considerMenuEsc(id, queue) // T0965
      else this.clearMenuTimer(queue)
      return
    }
    this.clearMenuTimer(queue) // T0965
    if (queue.sending || queue.quietTimer !== null) return
    queue.quietTimer = this.setTimer(() => {
      if (this.queues.get(id) !== queue) return
      queue.quietTimer = null
      void this.send(id, queue)
    }, NOTIFY_HOLD_QUIET_MS)
  }

  /** T0904: the `reading` limit and the `draft` reminder of a queue held by them. */
  private noteHold(id: string, queue: TargetQueue, reason: NotifyHoldReason | null): void {
    if (reason === 'reading' && queue.readingSince === null) {
      queue.readingSince = this.now()
      queue.readingCapTimer = this.setTimer(() => {
        queue.readingCapTimer = null
        if (this.queues.get(id) !== queue) return
        this.deps.logger.log(`[notify-hold] reading limit terminal=${id} after=${NOTIFY_HOLD_READING_MAX_MS}ms count=${queue.items.length}`)
        this.schedule(id)
      }, NOTIFY_HOLD_READING_MAX_MS)
    }
    if (reason === 'draft' && !queue.reminded && queue.remindTimer === null && queue.items.length > 0) {
      const heldSince = queue.items[0].heldAt
      queue.remindTimer = this.setTimer(() => {
        queue.remindTimer = null
        if (this.queues.get(id) !== queue || queue.reminded) return
        if (this.headHold(id) !== 'draft') return // armed again the next time `draft` holds it
        queue.reminded = true
        // T1088 / BUG-270: how the draft was judged (its kind and age; never the text) and how long it waited
        const since = queue.items[0]?.heldAt ?? heldSince
        const info = this.draftInfo.get(id)
        const draftAgeMs = info ? Math.max(0, Math.round(this.monotonicNow() - info.setAt)) : undefined
        const waitedMs = Math.max(0, this.now() - since)
        this.deps.logger.log(`[notify-hold] reminder terminal=${id} reason=draft count=${queue.items.length} waited=${Math.round(waitedMs / 1000)}s draftCause=${info?.cause ?? 'unknown'} draftAge=${draftAgeMs === undefined ? '?' : `${Math.round(draftAgeMs / 1000)}s`}`)
        try {
          this.deps.emitReminder?.({
            terminalId: id,
            count: queue.items.length,
            heldSince: since,
            reason: 'draft',
            waitedMs,
            ...(info ? { draftCause: info.cause, draftAgeMs } : {}),
          })
        } catch (e) {
          this.deps.logger.log(`[notify-hold] emitReminder failed terminal=${id}: ${e instanceof Error ? e.message : String(e)}`)
        }
      }, Math.max(0, heldSince + NOTIFY_HOLD_DRAFT_REMIND_MS - this.now()))
    }
  }

  // ── T1021 / BUG-250: an answer to a menu that is about to open ──

  /**
   * Answer `text` with the window's `menu` would be held now because its menu is about to open: a contract-2
   * Tower that can close a menu (`closeQuestionMenu`) and reports its turn, no prompt and no menu record yet,
   * the turn running, and `menuEscDecision` = `esc` for a record that would begin now (the `U-n` in `ids`,
   * `opened_at` within [now − BEFORE, now + AFTER]). No `menu` (CT ≤ 6.3.x) or `null` → never.
   */
  private menuPendingFor(id: string, menu: InboxMenuInfo | undefined, text: string): boolean {
    if (!menu || this.disposed) return false
    const pm = this.deps.getPtyManager()
    if (!pm?.closeQuestionMenu || !pm.isAgentTurnActive || !pm.isAlive(id) || !this.isContractTower(id)) return false
    if (this.promptReason(id) !== null || this.questionMenuOpen(id) || !pm.isAgentTurnActive(id)) return false
    return menuEscDecision(menu, text, this.now()) === 'esc'
  }

  /**
   * T1126 / BUG-279 (a): an answer to the fresh questions `fresh` (`freshQuestionIds`), held at `heldAt`, would be held
   * now because their menu has not opened yet — the conditions of `menuPendingFor` without CT's `menu_open` (a
   * contract-2 Tower that can close a menu and reports its turn, no prompt, no menu record, the turn running), for at
   * most `NOTIFY_HOLD_MENU_OPENED_BEFORE_MS` (T1021's limit) from `heldAt`.
   */
  private freshPendingFor(id: string, fresh: readonly string[] | undefined, heldAt: number): boolean {
    if (!fresh || fresh.length === 0 || this.disposed) return false
    const pm = this.deps.getPtyManager()
    if (!pm?.closeQuestionMenu || !pm.isAgentTurnActive || !pm.isAlive(id) || !this.isContractTower(id)) return false
    if (this.promptReason(id) !== null || this.questionMenuOpen(id) || !pm.isAgentTurnActive(id)) return false
    return this.now() - heldAt < NOTIFY_HOLD_MENU_OPENED_BEFORE_MS
  }

  /**
   * T1129: `menuPendingFor` for an answer of one or several lines — held when any line would be (a line of a
   * multi-line answer is judged as that line alone; the strictest line holds the whole message).
   */
  private menuPendingForLines(id: string, menu: InboxMenuInfo | undefined, lines: readonly string[]): boolean {
    return lines.some(line => this.menuPendingFor(id, menu, line))
  }

  /** `item` (an answer whose text has not gone out, not「立即送出」) is held by `menuPendingFor` (T1126: or `freshPendingFor`). */
  private menuPending(id: string, item: HeldItem): boolean {
    if (item.kind !== 'answer' || item.textSent || item.forced || item.menuSeen) return false
    return this.menuPendingForLines(id, item.menu, item.lines ?? [item.text ?? '']) || this.freshPendingFor(id, item.fresh, item.heldAt)
  }

  /** A menu is open in tab `id` now: every answer waiting in its queue has seen one (`menuSeen`). */
  private markMenuSeen(id: string, queue: TargetQueue): void {
    if (this.promptReason(id) !== 'question' && !this.questionMenuOpen(id)) return
    for (const item of queue.items) if (item.kind === 'answer' && !item.textSent) item.menuSeen = true
  }

  /**
   * Logs when the head answer starts / stops waiting for its menu (once each), and looks again when its
   * `opened_at` gets too old (no other event says so; the menu opening and the turn's end do).
   */
  private noteMenuPending(id: string, queue: TargetQueue): void {
    const head = queue.items[0]
    if (head && this.menuPending(id, head)) {
      // T1126 (a): held for a fresh question (no `menu_open` for it), not for CT's announced menu
      const byFresh = !this.menuPendingForLines(id, head.menu, head.lines ?? [head.text ?? ''])
      if (queue.menuPendingLogged !== head.holdId) {
        queue.menuPendingLogged = head.holdId
        this.deps.logger.log(byFresh
          ? `[notify-hold] menu pending terminal=${shortId(id)} holdId=${head.holdId} (fresh question, no menu_open yet: ${(head.fresh ?? []).join(',')} age=${head.freshAgeMs ?? 0}ms; held until the menu opens or the turn ends)`
          : `[notify-hold] menu pending terminal=${id} holdId=${head.holdId} (menu_open, no menu yet; held until the menu opens or the turn ends)`)
      }
      if (queue.menuPendingTimer === null) {
        const openedAt = byFresh ? head.heldAt : parseCtTime(head.menu?.openedAt ?? '')
        const left = openedAt === null ? 0 : openedAt + NOTIFY_HOLD_MENU_OPENED_BEFORE_MS - this.now()
        queue.menuPendingTimer = this.setTimer(() => {
          queue.menuPendingTimer = null
          if (this.queues.get(id) === queue) this.schedule(id)
        }, Math.max(1, Math.ceil(left) + 1))
      }
      return
    }
    this.clearMenuPendingTimer(queue)
    if (queue.menuPendingLogged === null) return
    const logged = queue.items.find(item => item.holdId === queue.menuPendingLogged)
    queue.menuPendingLogged = null
    if (!logged) return
    const pm = this.deps.getPtyManager()
    const cause = logged.forced ? 'send-now'
      : this.promptReason(id) !== null || this.questionMenuOpen(id) ? 'the menu opened'
        : pm?.isAgentTurnActive && !pm.isAgentTurnActive(id) ? 'the turn ended'
          : logged.fresh && !this.menuPendingForLines(id, logged.menu, logged.lines ?? [logged.text ?? '']) ? 'held too long' // T1126
            : 'menu_open too old'
    this.deps.logger.log(`[notify-hold] menu pending ended terminal=${id} holdId=${logged.holdId} (${cause})`)
  }

  private clearMenuPendingTimer(queue: TargetQueue): void {
    if (queue.menuPendingTimer !== null) this.clearTimer(queue.menuPendingTimer)
    queue.menuPendingTimer = null
  }

  // ── T0965 / BUG-236: BAT's Esc to the AskUserQuestion menu (answers only) ──

  /**
   * Tab `id`'s head is an answer held by `question` (the prompt, or the menu record alone): writes one Esc
   * once the user left the tab alone and its output is quiet. One Esc per answer, whatever came of it.
   */
  private considerMenuEsc(id: string, queue: TargetQueue): void {
    const head = queue.items[0]
    const pm = this.deps.getPtyManager()
    if (!head || head.kind !== 'answer' || head.textSent || !pm?.closeQuestionMenu || !this.isContractTower(id)) return
    const prompt = this.promptReason(id)
    if (prompt !== 'question' && (prompt !== null || head.forced || !this.questionMenuOpen(id))) return
    if (queue.menuEsc?.holdId === head.holdId) return
    // T0968: with CT's `menu_open`, only an answer to this very menu closes it; any other waits for it to close
    const recordOpenedAt = pm.getQuestionMenuOpenedAt?.(id) ?? null
    // T1126 / BUG-279 (a): an answer to a fresh question CT had not announced yet closes the menu that names it
    // T1129: a multi-line answer closes it only when every line would (`menuEscDecisionForLines`)
    const { decision, freshEsc } = menuEscDecisionForLines(head, recordOpenedAt, pm.getQuestionMenuIds?.(id) ?? null)
    if (decision !== 'esc') {
      this.clearMenuTimer(queue)
      const logged = `${head.holdId}:${decision}`
      if (queue.menuSkipLogged !== logged) {
        queue.menuSkipLogged = logged
        this.deps.logger.log(`[notify-hold] menu esc skipped terminal=${id} holdId=${head.holdId} (${decision}; held until the menu closes)`)
      }
      return
    }
    let wait: 'draft' | 'input' | 'output' | null = null
    let waitMs = 0
    if (this.hasDraft(id)) {
      wait = 'draft' // the user types into the menu's text field; the next input / change looks again
    } else {
      const touched = this.lastTouchAt.get(id)
      const inputLeft = touched === undefined ? 0 : touched + NOTIFY_HOLD_MENU_INPUT_QUIET_MS - this.monotonicNow()
      const lastOutput = pm.getLastOutputAt?.(id) ?? null
      const outputLeft = lastOutput === null ? 0 : lastOutput + NOTIFY_HOLD_MENU_OUTPUT_QUIET_MS - this.now()
      if (inputLeft > 0) wait = 'input'
      else if (outputLeft > 0) wait = 'output'
      waitMs = Math.max(inputLeft, outputLeft)
    }
    if (wait) {
      if (queue.menuWaitLogged !== head.holdId) {
        queue.menuWaitLogged = head.holdId
        this.deps.logger.log(`[notify-hold] menu esc waits terminal=${id} holdId=${head.holdId} (${wait})`)
      }
      if (wait !== 'draft' && queue.menuTimer === null) {
        queue.menuTimer = this.setTimer(() => {
          queue.menuTimer = null
          if (this.queues.get(id) === queue) this.schedule(id)
        }, Math.ceil(waitMs))
      }
      return
    }
    this.clearMenuTimer(queue)
    this.dropSurvey(id, 'held-item') // T0940: BAT's own write
    const result = pm.writeWithResult(id, MENU_ESC)
    const esc: MenuEsc = { holdId: head.holdId, state: result.ok ? 'sent' : 'failed', timer: null }
    queue.menuEsc = esc
    if (!result.ok) {
      this.deps.logger.log(`[notify-hold] menu esc failed terminal=${id} holdId=${head.holdId} (${result.reason ?? 'unknown'}; the answer stays held)`)
      return
    }
    this.deps.logger.log(`[notify-hold] menu esc terminal=${id} holdId=${head.holdId} (${prompt === 'question' ? 'question' : 'menu still open'}${freshEsc ? `; fresh question ${(head.fresh ?? []).join(',')}` : ''})`)
    esc.timer = this.setTimer(() => {
      esc.timer = null
      if (queue.menuEsc !== esc || esc.state !== 'sent') return
      esc.state = 'failed'
      this.deps.logger.log(`[notify-hold] menu esc no effect terminal=${id} holdId=${esc.holdId} after=${NOTIFY_HOLD_MENU_ESC_MAX_MS}ms (the answer stays held)`)
    }, NOTIFY_HOLD_MENU_ESC_MAX_MS)
  }

  /** The PTY wrote output after BAT's Esc: claude closed the menu; the answer goes after the quiet wait. */
  private menuEscAnswered(id: string, queue: TargetQueue, esc: MenuEsc): void {
    esc.state = 'closed'
    if (esc.timer !== null) this.clearTimer(esc.timer)
    esc.timer = null
    this.deps.logger.log(`[notify-hold] menu esc answered terminal=${id} holdId=${esc.holdId} (the menu closed)`)
    this.deps.getPtyManager()?.closeQuestionMenu?.(id, 'BAT Esc')
    if (this.queues.get(id) === queue) this.schedule(id)
  }

  private clearMenuTimer(queue: TargetQueue): void {
    if (queue.menuTimer !== null) this.clearTimer(queue.menuTimer)
    queue.menuTimer = null
  }

  private endMenuEsc(queue: TargetQueue): void {
    if (queue.menuEsc?.timer !== null && queue.menuEsc?.timer !== undefined) this.clearTimer(queue.menuEsc.timer)
    queue.menuEsc = null
  }

  // ── T1126 / BUG-279 (b): a menu every question of which was already answered from the Inbox ──

  /** An Inbox answer's Enter went out to tab `id`: its `U-n` count as answered for `NOTIFY_HOLD_ANSWERED_MENU_MS`. */
  private noteAnswered(id: string, item: HeldItem): void {
    if (item.kind !== 'answer' || !item.answerIds || item.answerIds.length === 0) return
    let ids = this.answered.get(id)
    if (!ids) {
      ids = new Map()
      this.answered.set(id, ids)
    }
    const at = this.monotonicNow()
    for (const answerId of item.answerIds) ids.set(answerId, at)
  }

  /** The `U-n` answered in tab `id` within `NOTIFY_HOLD_ANSWERED_MENU_MS` (older ones are dropped). */
  private recentAnswers(id: string): Map<string, number> {
    const ids = this.answered.get(id)
    if (!ids) return new Map()
    const now = this.monotonicNow()
    for (const [answerId, at] of [...ids]) if (now - at > NOTIFY_HOLD_ANSWERED_MENU_MS) ids.delete(answerId)
    if (ids.size === 0) this.answered.delete(id)
    return ids
  }

  /**
   * A menu record is open in contract-2 Tower `id`: when the hook named every question (`getQuestionMenuIds`) and
   * every one was answered from the Inbox (Enter out) within `NOTIFY_HOLD_ANSWERED_MENU_MS`, no answer is still held,
   * there is no draft and the user did nothing since BAT first looked at this menu → one Esc once input / output are
   * quiet (T0965's moment). Decided once per menu record; logged once.
   */
  private considerAnsweredMenu(id: string): void {
    if (this.disposed) return
    const pm = this.deps.getPtyManager()
    let state = this.answeredMenus.get(id)
    const prompt = this.promptReason(id)
    const usable = !!pm?.closeQuestionMenu && !!pm.getQuestionMenuIds && !!pm.getQuestionMenuOpenedAt && pm.isAlive(id) && this.isContractTower(id)
    const open = usable && (prompt === 'question' || (prompt === null && this.questionMenuOpen(id)))
    const openedAt = open ? pm?.getQuestionMenuOpenedAt?.(id) ?? null : null
    if (openedAt === null) {
      // no menu (any more): a waiting look ends; a sent Esc keeps its own timer until the output or the limit
      if (state && state.state !== 'sent') this.endAnsweredMenu(id, state)
      return
    }
    if (state && state.openedAt !== openedAt) {
      this.endAnsweredMenu(id, state)
      state = undefined
    }
    if (state && state.state !== 'waiting') return
    if (!state) {
      const recent = this.recentAnswers(id)
      if (recent.size === 0) return // nothing answered: the menu is for the user (looked at again on the next change)
      const menuIds = pm?.getQuestionMenuIds?.(id) ?? null
      state = { openedAt, startedAt: this.monotonicNow(), state: 'waiting', timer: null, ids: menuIds?.ids ?? [] }
      this.answeredMenus.set(id, state)
      const why = !menuIds ? 'no menu ids'
        : menuIds.ids.length === 0 || menuIds.ids.length < menuIds.questions ? `a question without a number (${menuIds.ids.length}/${menuIds.questions})`
          : menuIds.ids.some(answerId => !recent.has(answerId)) ? `not answered: ${menuIds.ids.filter(answerId => !recent.has(answerId)).join(',')}`
            : null
      if (why) {
        state.state = 'skipped'
        this.deps.logger.log(`[notify-hold] menu esc skipped terminal=${shortId(id)} ids=${state.ids.join(',') || 'none'} (already answered? ${why})`)
        return
      }
    }
    const queue = this.queues.get(id)
    if (queue?.items.some(item => item.kind === 'answer')) {
      state.state = 'skipped'
      this.deps.logger.log(`[notify-hold] menu esc skipped terminal=${shortId(id)} ids=${state.ids.join(',')} (already answered, but an answer is still held: T0965 / T0968 decide)`)
      return
    }
    const touched = this.lastTouchAt.get(id)
    if (touched !== undefined && touched > state.startedAt) {
      this.skipAnsweredMenu(id, state, 'user input')
      return
    }
    if (this.hasDraft(id)) {
      this.skipAnsweredMenu(id, state, 'draft')
      return
    }
    const inputLeft = touched === undefined ? 0 : touched + NOTIFY_HOLD_MENU_INPUT_QUIET_MS - this.monotonicNow()
    const lastOutput = pm?.getLastOutputAt?.(id) ?? null
    const outputLeft = lastOutput === null ? 0 : lastOutput + NOTIFY_HOLD_MENU_OUTPUT_QUIET_MS - this.now()
    const waitMs = Math.max(inputLeft, outputLeft)
    if (waitMs > 0) {
      if (state.timer === null) {
        const waiting = state
        waiting.timer = this.setTimer(() => {
          waiting.timer = null
          if (this.answeredMenus.get(id) === waiting) this.considerAnsweredMenu(id)
        }, Math.ceil(waitMs))
      }
      return
    }
    this.dropSurvey(id, 'menu-esc') // T0940: BAT's own write
    const result = pm?.writeWithResult(id, MENU_ESC) ?? { ok: false, reason: 'no-pty' }
    if (!result.ok) {
      state.state = 'failed'
      this.deps.logger.log(`[notify-hold] menu esc failed terminal=${shortId(id)} ids=${state.ids.join(',')} (already answered; ${result.reason ?? 'unknown'})`)
      return
    }
    state.state = 'sent'
    this.deps.logger.log(`[notify-hold] menu esc (already answered: ${state.ids.join(',')}) terminal=${shortId(id)}`)
    const sent = state
    sent.timer = this.setTimer(() => {
      sent.timer = null
      if (sent.state !== 'sent') return
      sent.state = 'failed'
      this.deps.logger.log(`[notify-hold] menu esc no effect terminal=${shortId(id)} ids=${sent.ids.join(',')} after=${NOTIFY_HOLD_MENU_ESC_MAX_MS}ms (already answered; not retried)`)
    }, NOTIFY_HOLD_MENU_ESC_MAX_MS)
  }

  /** The PTY wrote output after BAT's Esc to an answered menu: claude closed it. */
  private answeredMenuEscAnswered(id: string, state: AnsweredMenuEsc): void {
    state.state = 'closed'
    if (state.timer !== null) this.clearTimer(state.timer)
    state.timer = null
    this.deps.logger.log(`[notify-hold] menu esc answered terminal=${shortId(id)} ids=${state.ids.join(',')} (already answered; the menu closed)`)
    this.deps.getPtyManager()?.closeQuestionMenu?.(id, 'BAT Esc (already answered)')
  }

  /** The user typed / clicked in tab `id`: an answered menu BAT is waiting to close is left to them. */
  private userTouchedAnsweredMenu(id: string, by: string): void {
    const state = this.answeredMenus.get(id)
    if (state?.state === 'waiting') this.skipAnsweredMenu(id, state, by)
  }

  private skipAnsweredMenu(id: string, state: AnsweredMenuEsc, why: string): void {
    if (state.timer !== null) this.clearTimer(state.timer)
    state.timer = null
    state.state = 'skipped'
    this.deps.logger.log(`[notify-hold] menu esc skipped terminal=${shortId(id)} ids=${state.ids.join(',')} (already answered; ${why})`)
  }

  private endAnsweredMenu(id: string, state: AnsweredMenuEsc): void {
    if (state.timer !== null) this.clearTimer(state.timer)
    state.timer = null
    if (this.answeredMenus.get(id) === state) this.answeredMenus.delete(id)
  }

  /** Sends the held items of `id` in order; stops (keeps the rest) when something holds the tab again. */
  private async send(id: string, queue: TargetQueue): Promise<void> {
    if (queue.sending) return
    queue.sending = true
    try {
      let pause = false
      while (queue.items.length > 0 && !this.disposed && this.queues.get(id) === queue) {
        const pm = this.deps.getPtyManager()
        if (!pm || !pm.isAlive(id)) {
          this.dropAll(id, 'pty-ended')
          return
        }
        if (this.headHold(id)) return // waits for the next change
        if (pause) {
          // between two items; everything is checked again after it
          pause = false
          await this.wait(NOTIFY_HOLD_ENTER_DELAY_MS)
          continue
        }
        pause = true
        const item = queue.items[0]
        if (item.text !== undefined) {
          const text = item.text
          // T1129: a multi-line answer goes as one bracketed paste — only while the program has it on; otherwise
          // (it turned it off since the answer was accepted) its lines become one-line answers in its place
          if (item.lines && pm.isBracketedPasteOn?.(id) !== true) {
            this.splitIntoLines(queue, item)
            this.afterChange(id)
            pause = false
            continue
          }
          this.dropSurvey(id, 'menu-esc') // T0940
          const result = pm.writeWithResult(id, item.lines ? `${BRACKETED_PASTE_START}${item.lines.join('\r')}${BRACKETED_PASTE_END}` : text)
          delete item.text
          if (!result.ok) {
            this.remove(queue, item, 'dropped', `write-failed:${result.reason ?? 'unknown'}`, text.length)
            this.afterChange(id)
            continue
          }
          item.textSent = true
          // T0904: the user's input waits until this item's Enter reached the PTY
          if (item.enter && this.isContractTower(id)) this.openAtomic(id, null)
          this.deps.logger.log(`[notify-hold] sent ${describe(item)} reason=${item.reason} part=text len=${text.length}`)
          this.mirror('sent', { targetTerminalId: id, sourceTerminalId: item.sourceTerminalId, holdId: item.holdId, part: 'text', len: text.length })
          if (item.enter) {
            this.afterChange(id)
            await this.wait(NOTIFY_HOLD_ENTER_DELAY_MS)
            if (!queue.items.includes(item) || this.queues.get(id) !== queue) continue // cancelled / dropped meanwhile
            if (this.promptReason(id)) return // the Enter waits for the next change
            if (!this.deps.getPtyManager()?.isAlive(id)) {
              this.dropAll(id, 'pty-ended')
              return
            }
          }
        }
        if (item.enter) {
          if (!this.deps.emitKeypress(item.enter)) {
            this.remove(queue, item, 'dropped', 'no-receiver')
            this.afterChange(id)
            continue
          }
          this.deps.logger.log(`[notify-hold] sent ${describe(item)} reason=${item.reason} part=enter len=0`)
          this.mirror('sent', { targetTerminalId: id, sourceTerminalId: item.sourceTerminalId, holdId: item.holdId, part: 'enter' })
          this.noteAnswered(id, item) // T1126 (b)
        }
        this.remove(queue, item, null, '')
        this.afterChange(id)
        // T0904: the next item waits until this one's Enter reached the PTY (the window's `\r`)
        if (this.atomics.has(id)) await this.whenAtomicClosed(id)
      }
    } finally {
      queue.sending = false
      if (this.queues.get(id) === queue) {
        if (queue.items.length === 0) this.deleteQueue(id, queue)
        else this.schedule(id)
      }
    }
  }

  /**
   * T1129: multi-line answer `item` can no longer go as one paste — its lines take its place as one-line answers, in
   * order (the first keeps its `holdId`, so the window's「已排入待送」mark still finds it), each with its own Enter, as if
   * the user had pressed every row's 送出. Each goes under the one-line rules. The per-tab limit is not applied again
   * (the lines were accepted as one item).
   */
  private splitIntoLines(queue: TargetQueue, item: HeldItem): void {
    const index = queue.items.indexOf(item)
    const lines = item.lines
    if (index < 0 || !lines) return
    const parts: HeldItem[] = lines.map((line, i) => {
      const ids = inboxAnswerIds(line)
      const fresh = item.fresh?.filter(freshId => ids.includes(freshId))
      const part: HeldItem = {
        ...item,
        holdId: i === 0 ? item.holdId : `h-${++this.seq}`,
        text: line,
        enter: item.enter ? { ...item.enter } : undefined,
        answerIds: ids.filter(answerId => answerId.startsWith('U-')),
      }
      delete part.lines
      if (fresh && fresh.length > 0) part.fresh = fresh
      else {
        delete part.fresh
        delete part.freshAgeMs
      }
      return part
    })
    queue.items.splice(index, 1, ...parts)
    if (queue.menuEsc?.holdId === item.holdId) this.endMenuEsc(queue)
    this.deps.logger.log(`[notify-hold] answer split terminal=${item.targetId} holdId=${item.holdId} lines=${lines.length} (bracketed paste ${this.deps.getPtyManager()?.isBracketedPasteOn?.(item.targetId) === false ? 'off' : 'unknown'}; one Enter per line)`)
  }

  // ── T0904: the atomic window ──

  private openAtomic(id: string, connectionId: string | null): void {
    if (this.atomics.has(id)) this.closeAtomic(id, 'replaced')
    const atomic: AtomicWindow = { connectionId, keypressSeen: false, buffered: [], timer: null, waiters: [] }
    atomic.timer = this.setTimer(() => {
      if (this.atomics.get(id) === atomic) this.closeAtomic(id, 'timeout')
    }, NOTIFY_HOLD_ATOMIC_MAX_MS)
    this.atomics.set(id, atomic)
  }

  /** Writes the kept user input of `id` (in order) and lets held items go again. */
  private closeAtomic(id: string, cause: 'enter' | 'timeout' | 'replaced'): void {
    const atomic = this.atomics.get(id)
    if (!atomic) return
    this.atomics.delete(id)
    this.clearTimer(atomic.timer)
    let bytes = 0
    if (atomic.buffered.length > 0) {
      const pm = this.deps.getPtyManager()
      for (const chunk of atomic.buffered) {
        bytes += chunk.length
        pm?.writeWithResult(id, chunk)
      }
    }
    if (atomic.buffered.length > 0 || cause !== 'enter') {
      this.deps.logger.log(`[notify-hold] atomic closed terminal=${id} cause=${cause} kept=${atomic.buffered.length} bytes=${bytes}`)
    }
    for (const resolve of atomic.waiters.splice(0)) resolve()
    if (this.queues.has(id)) this.schedule(id)
  }

  private whenAtomicClosed(id: string): Promise<void> {
    const atomic = this.atomics.get(id)
    if (!atomic) return Promise.resolve()
    return new Promise(resolve => { atomic.waiters.push(resolve) })
  }

  /** The PTY is gone: its draft, readers and atomic window too (nothing kept is written). */
  private forgetTab(id: string): void {
    this.drafts.delete(id)
    this.draftInfo.delete(id) // T1088
    this.menuDrafts.delete(id) // T1125
    this.loneEscAt.delete(id)
    this.clearEmptied(id)
    this.surveyDropped.delete(id)
    this.lastPromptSeen.delete(id)
    this.lastDraftClear.delete(id)
    this.endStaleCheck(id)
    this.lastInputAt.delete(id) // T0964
    this.lastEnterAt.delete(id)
    this.lastTouchAt.delete(id) // T0965
    this.readers.delete(id)
    this.singleKey.forget(id)
    this.swapHolds.delete(id) // T1053
    this.answered.delete(id) // T1126
    const answeredMenu = this.answeredMenus.get(id)
    if (answeredMenu) this.endAnsweredMenu(id, answeredMenu)
    const atomic = this.atomics.get(id)
    if (atomic) {
      this.atomics.delete(id)
      this.clearTimer(atomic.timer)
      for (const resolve of atomic.waiters.splice(0)) resolve()
    }
  }

  private dropAll(id: string, cause: string): void {
    const queue = this.queues.get(id)
    if (!queue) return
    const count = queue.items.length
    for (const item of [...queue.items]) this.remove(queue, item, 'dropped', cause)
    this.deleteQueue(id, queue)
    if (count > 0) {
      this.deps.logger.log(`[notify-hold] dropped terminal=${id} count=${count} (${cause})`)
      try {
        this.deps.emitChanged?.({ terminalId: id, items: [] })
      } catch { /* the windows may be gone */ }
    }
  }

  /** Takes `item` out; logs `action` (null = it was sent, already logged). */
  private remove(queue: TargetQueue, item: HeldItem, action: 'cancelled' | 'dropped' | null, cause: string, len?: number): void {
    const index = queue.items.indexOf(item)
    if (index < 0) return
    queue.items.splice(index, 1)
    if (queue.menuEsc?.holdId === item.holdId) this.endMenuEsc(queue) // T0965
    if (queue.menuWaitLogged === item.holdId) queue.menuWaitLogged = null
    if (queue.menuSkipLogged?.startsWith(`${item.holdId}:`)) queue.menuSkipLogged = null // T0968
    if (queue.menuPendingLogged === item.holdId) { // T1021
      queue.menuPendingLogged = null
      this.clearMenuPendingTimer(queue)
    }
    if (!action) return
    const parts = len !== undefined ? 'text' : partsOf(item)
    const length = len ?? item.text?.length ?? 0
    this.deps.logger.log(`[notify-hold] ${action} ${describe(item)} reason=${item.reason} part=${parts} len=${length} (${cause})`)
    this.mirror(action, { targetTerminalId: item.targetId, sourceTerminalId: item.sourceTerminalId, holdId: item.holdId, cause, len: length })
  }

  private wait(ms: number): Promise<void> {
    return new Promise(resolve => { this.setTimer(resolve, ms) })
  }

  private setTimer(fn: () => void, ms: number): unknown {
    if (this.deps.setTimer) return this.deps.setTimer(fn, ms)
    const handle = setTimeout(fn, ms)
    ;(handle as { unref?: () => void }).unref?.()
    return handle
  }

  private clearTimer(handle: unknown): void {
    if (handle === null || handle === undefined) return
    if (this.deps.clearTimer) this.deps.clearTimer(handle)
    else clearTimeout(handle as ReturnType<typeof setTimeout>)
  }
}

/** T1088: a tab id in the new diagnostics lines — its first 8 characters. */
/**
 * T1088 / BUG-270 (diagnostics only): a tab's draft — the kind of input that set it, when (`monotonicNow`) and the
 * key kinds counted since. T1125: + the terminal's own writes since (`replies`: `focus` / `mouse` / `report`, D899)
 * and whether it was set while a prompt was shown. Categories and counts, never the text.
 */
interface DraftInfo {
  cause: string
  setAt: number
  keys: Map<string, number>
  replies: Map<string, number>
  duringPrompt: boolean
}

/** T1125: a CHECKPOINT value without spaces (`key=value` fields). */
function field(value: string): string {
  return value.replace(/\s+/g, '-')
}

function shortId(id: string): string {
  return id.slice(0, 8)
}

function workorderOf(source: unknown): string | undefined {
  return typeof source === 'string' && WORKORDER_PATTERN.test(source) ? source : undefined
}

// ─── PLAN-068 W5 / T0908: the windows' channels (Electron main and headless alike; proxied) ───

type RegisterHandler = (channel: string, handler: (ctx: HandlerContext, ...args: unknown[]) => unknown) => void

export const TOWER_INBOX_ANSWER_CHANNEL = 'tower-inbox:answer'

/**
 * T0908 (T0902 §2.4 / §5, R7): `tower-inbox:answer { terminalId, text }` — the Inbox tab's answer
 * line into a contract-2 Tower tab, through `enqueueAnswer` (held by a prompt / `draft`, not by
 * `reading`; its Enter is the user's input). Local window: Electron main; remote window: proxied to
 * the bat-server running the tab. 🔴 Not in `HELPER_CHANNEL_ROLES`, and a helper capability is refused
 * here too (`FORBIDDEN`): no agent can answer for the user. The text must pass `checkInboxAnswerMessage` (T1129: one line as `checkInboxAnswer`, or a「送出勾選」message)
 * (one line, ≤ 1,000 chars, `^[UA]-\d+[：:]` + text). Logs ids and lengths only, never the text.
 * T0968: an optional `menu` (CT 6.4.0 `menu_open`, `checkInboxMenuInfo`) goes with the answer
 * (`menuEscDecision`); absent or malformed → none (T0965), a malformed one logged.
 */
export function registerTowerInboxAnswerHandler(opts: {
  registerHandler: RegisterHandler
  getNotifyHold: () => Pick<NotifyHoldController, 'enqueueAnswer'> | null
  logger: { log(message: string): void }
}): void {
  // literal channel name: the IPC binding guard scans for it (proxied-channels-binding.test.ts)
  opts.registerHandler('tower-inbox:answer', (ctx: HandlerContext, raw?: unknown): TowerInboxAnswerResult => {
    if (ctx?.helper) {
      opts.logger.log(`[tower-inbox] answer refused: helper capability terminal=${ctx.helper.terminalId}`)
      return { ok: false, reason: 'FORBIDDEN' }
    }
    const args = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw as Record<string, unknown> : null
    const terminalId = args?.terminalId
    if (!args || typeof terminalId !== 'string' || !terminalId || terminalId.length > 256) return { ok: false, reason: 'INVALID_ARGS' }
    const check = checkInboxAnswerMessage(args.text) // T1129: one line as before, or a「送出勾選」message
    if (check !== 'ok') {
      opts.logger.log(`[tower-inbox] answer rejected terminal=${terminalId} check=${check} len=${typeof args.text === 'string' ? args.text.length : 0}`)
      return { ok: false, reason: 'invalid' }
    }
    const text = args.text as string
    const controller = opts.getNotifyHold()
    if (!controller) return { ok: false, reason: 'unavailable' }
    // T0968: only an object given by the window counts (an older window sends no `menu` key)
    const menuCheck = checkInboxMenuInfo(args.menu)
    const menu = menuCheck === 'invalid' ? undefined : menuCheck
    if (menuCheck === 'invalid') opts.logger.log(`[tower-inbox] answer menu ignored terminal=${terminalId} (malformed)`)
    else if (menu !== undefined) opts.logger.log(`[tower-inbox] answer menu terminal=${terminalId} ${menu === null ? 'menu_open=none' : `menu_open=${menu.ids.join(',')}`}`)
    // T1126 / BUG-279: the window's question infos (ids, ages, has-options); malformed → as if absent
    const questionCheck = checkInboxQuestionInfos(args.questions)
    const questions = questionCheck === 'invalid' ? undefined : questionCheck
    if (questionCheck === 'invalid') opts.logger.log(`[tower-inbox] answer questions ignored terminal=${shortId(terminalId)} (malformed)`)
    const result = controller.enqueueAnswer(terminalId, text, {
      connectionId: ctx?.connectionId ?? null,
      ...(menu !== undefined ? { menu } : {}),
      ...(questions !== undefined ? { questions } : {}),
    })
    // PLAN-069 / T0922: a batch line logs its first id and the id count (`id=U-1 ids=3`); one id as before
    // T1129: a multi-line one adds `lines=<n>`
    opts.logger.log(`[tower-inbox] answer terminal=${terminalId} ${inboxAnswerLogIds(text)} len=${text.length} → ${result.ok ? (result.held ? 'held' : 'sending') : result.reason}`)
    // T1129: a multi-line answer the tab cannot take as one message answers `invalid` on the wire (the window then sends
    // its lines one by one — what it does for a bat-server before T1129, which rejects every multi-line text so)
    if (!result.ok) return { ok: false, reason: result.reason === 'multiline-unsupported' ? 'invalid' : result.reason }
    return result
  })
}

export const TOWER_INBOX_MENU_HINT_CHANNEL = 'tower-inbox:menu-hint'

/**
 * T0971 / BUG-237: `tower-inbox:menu-hint { terminalId, menu }` — read only, for the Inbox hint line
 * 「塔台正以選單詢問此題：在這裡回答會先關掉選單」: which `U-n` of the Tower's `menu_open` (`menu`, the object
 * `inboxMenuInfo` builds) BAT would close the menu for (`menuEscPreview`, i.e. `menuEscDecision` — the one
 * implementation; the window never compares the times itself). Proxied like `tower-inbox:answer`; a bat-server
 * before T0971 rejects with `No handler for channel` (the window falls back to T0968's `question` rule).
 * 🔴 Not in `HELPER_CHANNEL_ROLES`, and a helper capability is refused here too (`FORBIDDEN`). Called again on
 * every change the window sees, so nothing is logged for an answered call.
 */
export function registerTowerInboxMenuHintHandler(opts: {
  registerHandler: RegisterHandler
  getNotifyHold: () => Pick<NotifyHoldController, 'menuEscPreview'> | null
  logger: { log(message: string): void }
}): void {
  // literal channel name: the IPC binding guard scans for it (proxied-channels-binding.test.ts)
  opts.registerHandler('tower-inbox:menu-hint', (ctx: HandlerContext, raw?: unknown): TowerInboxMenuHintResult => {
    if (ctx?.helper) {
      opts.logger.log(`[tower-inbox] menu-hint refused: helper capability terminal=${ctx.helper.terminalId}`)
      return { ok: false, reason: 'FORBIDDEN' }
    }
    const args = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw as Record<string, unknown> : null
    const terminalId = args?.terminalId
    if (!args || typeof terminalId !== 'string' || !terminalId || terminalId.length > 256) return { ok: false, reason: 'INVALID_ARGS' }
    const menu = checkInboxMenuInfo(args.menu)
    // T1126: optional `questions` (malformed → as if absent); with them `menu` may be null (no `menu_open`)
    const questionCheck = checkInboxQuestionInfos(args.questions)
    const questions = questionCheck === 'invalid' ? undefined : questionCheck
    if (menu === undefined || menu === 'invalid' || (menu === null && !questions)) return { ok: false, reason: 'INVALID_ARGS' }
    const controller = opts.getNotifyHold()
    if (!controller) return { ok: false, reason: 'unavailable' }
    return { ok: true, ...(questions ? controller.menuEscPreview(terminalId, menu, questions) : controller.menuEscPreview(terminalId, menu as MenuOpen)) }
  })
}

/**
 * T0908 (T0904 follow-up 1): `terminal:notify-hold-list` / `-cancel` / `-send-now` — the windows'
 * "📨 待送" list, cancel and「立即送出」. Registered on both hosts (was Electron-local IPC until T0908),
 * so a remote profile window reaches its bat-server's queue; the events `terminal:notify-hold-changed`
 * / `-reminder` go to the connected clients too (PROXIED_EVENTS). Answers keep their T0788 shapes (a
 * list / a number). 🔴 Not in `HELPER_CHANNEL_ROLES`; a helper capability gets `[]` / `0`.
 */
export function registerNotifyHoldHandlers(opts: {
  registerHandler: RegisterHandler
  getNotifyHold: () => (Pick<NotifyHoldController, 'list' | 'cancel' | 'sendNow'> & Partial<Pick<NotifyHoldController, 'reportFalseDraft'>>) | null
  logger: { log(message: string): void }
}): void {
  const refused = (ctx: HandlerContext, channel: string): boolean => {
    if (!ctx?.helper) return false
    opts.logger.log(`[notify-hold] ${channel} refused: helper capability terminal=${ctx.helper.terminalId}`)
    return true
  }
  opts.registerHandler('terminal:notify-hold-list', (ctx: HandlerContext) => {
    if (refused(ctx, 'terminal:notify-hold-list')) return []
    return opts.getNotifyHold()?.list() ?? []
  })
  opts.registerHandler('terminal:notify-hold-cancel', (ctx: HandlerContext, terminalId?: unknown, holdId?: unknown) => {
    if (refused(ctx, 'terminal:notify-hold-cancel')) return 0
    const controller = opts.getNotifyHold()
    if (typeof terminalId !== 'string' || !controller) return 0
    return controller.cancel(terminalId, typeof holdId === 'string' ? holdId : undefined)
  })
  opts.registerHandler('terminal:notify-hold-send-now', (ctx: HandlerContext, terminalId?: unknown, holdId?: unknown) => {
    if (refused(ctx, 'terminal:notify-hold-send-now')) return 0
    const controller = opts.getNotifyHold()
    if (typeof terminalId !== 'string' || !controller) return 0
    return controller.sendNow(terminalId, typeof holdId === 'string' ? holdId : undefined)
  })
  // T1125 / BUG-278:「我沒在輸入（回報誤判）」— a window only (never a helper), terminal id only
  opts.registerHandler('terminal:notify-hold-report-false-draft', (ctx: HandlerContext, terminalId?: unknown) => {
    if (refused(ctx, 'terminal:notify-hold-report-false-draft')) return 0
    const controller = opts.getNotifyHold()
    if (typeof terminalId !== 'string' || !terminalId || !controller?.reportFalseDraft) return 0
    return controller.reportFalseDraft(terminalId)
  })
}

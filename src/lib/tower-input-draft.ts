/**
 * PLAN-068 W2 / T0904 (T0902 §1 signal S1, §2.4 `draft`, GitHub #23): does the input box of a Tower
 * tab hold text the user typed and has not sent?
 *
 * The host sees every byte the user sends into the PTY (`pty:write` from a local window or a headless
 * client), not the screen. It guesses conservatively: once the user sends anything that may edit the
 * input after the last Enter / Ctrl+C, the tab has a draft. A wrong guess only holds a notification
 * longer (the user still has「立即送出」), never mixes it into the user's text.
 *
 *   - `\r` (Enter, outside a bracketed paste) and `\x03` (Ctrl+C) → no draft
 *   - printable text, Tab, `\n`, a bracketed paste (its `\r` included), Alt + key, ↑ / ↓ (history)
 *     and any other key sequence → draft
 *   - T1088 / BUG-270: ↑ / ↓ from "no draft" with only navigation-neutral keys in between, back to where
 *     the browsing began (↑ count = ↓ count) → no draft again (claude shows the empty box again; measured on
 *     2.1.331, classic and fullscreen). Anything else while browsing keeps it a draft, as before. Only while
 *     the agent is known to be idle (`trackDraft(..., { history: false })` otherwise: during a turn ↑ takes a
 *     queued message into the box).
 *   - left alone (neither): a lone Esc (interrupts the agent, types nothing), other C0 controls and
 *     Backspace, ← / → / Home / End / Insert / Delete / PageUp / PageDown, focus and mouse reports,
 *     cursor position reports
 *
 * T0940 / BUG-227 — keys that never stay in the input box (both only narrow `trackDraft`; when BAT
 * cannot tell, `trackDraft` decides as before):
 *
 *   - 案 A `trackDraftDuringPrompt`: while a hook / osc prompt is shown (permission, AskUserQuestion,
 *     elicitation, codex approval) one key (`isSingleKeyInput`) goes to the dialog: the draft is left
 *     as it was — not set, not cleared (an Enter that answers the prompt keeps a draft typed before it).
 *     A bracketed paste or several characters at once is tracked as before.
 *   - 案 B claude's single-key surveys (`SINGLE_KEY_PROMPT_LEGENDS`, claude 2.1.331): the key goes into
 *     the input box and the survey takes it out 400 ms later. `SingleKeyPromptScanner` reads the PTY
 *     output (read only) for a survey's legend; `answersSingleKeyPrompt` says whether the user's write
 *     answered it (no draft before, exactly one valid key, the survey shown ≥ `SINGLE_KEY_PROMPT_SETTLE_MS`
 *     and ≤ `SINGLE_KEY_PROMPT_MAX_AGE_MS`; nothing else written since — the caller forgets the record on
 *     every other write).
 *
 * T1125 / BUG-278:
 *
 *   - 案 B keys are compared the way claude does (`surveyKeyOf`): a digit survey takes the NFKC form of the
 *     key (a full-width `１` from an IME is `1`) or the AZERTY key of that digit (`&` → `1` …); claude
 *     2.1.331's digit hook (`zS` / `J6e`). `singleKeyAnswerVerdict` says why a key was not taken as the
 *     answer (diagnostics: `not-a-key` / `too-early` / `too-old` / `draft-before` / `in-paste`).
 *   - D899: what the terminal writes on its own when the user switches a tab / window or clicks into it —
 *     focus reports (`ESC [ I` / `ESC [ O`), mouse reports, cursor-position / status / attribute / window
 *     reports, OSC / DCS replies — is neutral here even inside a write with keys: no draft, no clear, the
 *     ↑ / ↓ browsing goes on. Kinds `focus` / `mouse` / `report` (`terminalReplyKinds`).
 *
 * 🔴 No `electron` / DOM import (main and headless share it through electron/notify-hold.ts).
 */

export interface DraftState {
  /** The input box may hold text the user has not sent. */
  draft: boolean
  /** Inside a bracketed paste (`ESC [200~` … `ESC [201~`) that is still open. */
  inPaste: boolean
  /**
   * T1088 / BUG-270: present only while the user browses claude's prompt history from an input box BAT
   * judged empty — ↑ count minus ↓ count (never below 0), with nothing else but navigation-neutral keys
   * (`NAV_NEUTRAL_*`) in between. Back at 0 → no draft (and a further ↓ stays so); any other key ends it.
   */
  history?: number
  /**
   * T1125 (D900): present only while BAT can follow what the user typed into an input box it judged empty
   * (`trackDraft(..., { edit: true })`): characters `len` and the cursor `pos` of one line edited by printable
   * keys, Backspace, ← / →, Delete. Back to 0 characters → no draft. `trigger` = a `/` or `@` was typed (claude
   * may show a menu, so Esc Esc is not trusted to clear). Any key it cannot follow ends it (the draft stays).
   */
  edit?: DraftEdit
}

/** T1125: the line BAT follows (`DraftState.edit`). */
export interface DraftEdit {
  len: number
  pos: number
  trigger: boolean
}

/** T1125: Ctrl+U clears only a line this short (claude's line kill may stop at a wrapped row). */
export const KILL_LINE_MAX_CHARS = 30

export const NO_DRAFT: DraftState = Object.freeze({ draft: false, inPaste: false })

const PASTE_START = '\x1b[200~'
const PASTE_END = '\x1b[201~'

/** CSI finals that leave the draft alone: cursor moves, focus / cursor-position reports. */
const NEUTRAL_CSI_FINALS = new Set(['C', 'D', 'H', 'F', 'I', 'O', 'R'])
/** `CSI <n> ~` keys that leave it alone: Home 1 / Insert 2 / Delete 3 / End 4 / PageUp 5 / PageDown 6 / 7 / 8. */
const NEUTRAL_TILDE_KEYS = new Set(['1', '2', '3', '4', '5', '6', '7', '8'])

type Effect = 'draft' | 'clear' | 'none'

/**
 * T1088: keys that change neither the input box's text nor the history position — cursor moves (← → Home
 * End), focus / cursor-position reports, PageUp / PageDown, mouse reports. Measured (claude 2.1.331, classic
 * and fullscreen): from an empty box ↑ recalls history and ↓ back to the bottom shows the empty box again; ↑
 * past the oldest entry and ↓ at the bottom change nothing, so the count is never lower than the real depth.
 * Backspace / Delete / Insert / a lone Esc / any C0 or other key ends the history state (kept as a draft).
 */
const NAV_NEUTRAL_CSI_FINALS = new Set(['C', 'D', 'H', 'F', 'I', 'O', 'R'])
const NAV_NEUTRAL_TILDE_KEYS = new Set(['1', '4', '5', '6', '7', '8'])
const NAV_NEUTRAL_SS3 = new Set(['C', 'D', 'H', 'F'])

/**
 * T1125 (D899): a CSI the terminal writes on its own (never a key) — DSR (`n`), DA (`?`/`>`/`=` … `c`),
 * XTWINOPS (`t`), DECRQM (`$y`), the kitty keyboard flags reply (`? … u`). Focus (`I` / `O`), mouse and
 * cursor-position (`R`) reports are told apart by the caller. A kitty key (`CSI 13 ; 2 u`, no `?`) is a key.
 */
function isCsiReport(p: string, f: string): boolean {
  if (f === 'n') return /^\??\d*$/.test(p)
  if (f === 'c') return /^[?>=][\d;]*$/.test(p)
  if (f === 't') return /^\d+(?:;\d+)*$/.test(p)
  if (f === 'y') return /^\??\d+;\d+\$$/.test(p)
  if (f === 'u') return /^\?\d*$/.test(p)
  return false
}

/** The effect of one CSI sequence (params `p`, final byte `f`). */
function csiEffect(p: string, f: string): Effect {
  if (p.startsWith('<') && (f === 'M' || f === 'm')) return 'none' // SGR mouse report
  if (f === '~') return NEUTRAL_TILDE_KEYS.has(p.split(';')[0]) ? 'none' : 'draft'
  if (NEUTRAL_CSI_FINALS.has(f)) return 'none'
  return 'draft' // ↑ / ↓ (A / B: history), CSI u keys (Shift+Enter …), anything unknown
}

/**
 * T0964 / BUG-235: what kind of input made a tab's draft (log only, never the text): `printable` / `tab` /
 * `newline` / `paste` / `alt-key` / `ss3:A` / `ss3:B` / `csi:<final>` / `csi~:<first param>` / `csi-cut`.
 * The final byte is 0x40–0x7e and the param only digits, so nothing the user typed is in it.
 */
export type DraftCause = string

/**
 * T1088 / BUG-270: what turned a draft into "no draft": `\r` / Ctrl+C, or ↓ back to the bottom of the prompt
 * history browsed from an empty input box (`history`).
 */
export type DraftClearKey = 'enter' | 'ctrl-c' | 'history' | DraftEditClearKey

/**
 * T1125 (D900): the line BAT followed (`DraftState.edit`) got empty by Backspace / Ctrl+H (`backspace`),
 * Delete (`delete`), Ctrl+U (`kill-line`), or Esc Esc (`esc-esc`, decided by the caller with the time between
 * the two keys: electron/notify-hold.ts).
 */
export type DraftEditClearKey = 'backspace' | 'delete' | 'kill-line' | 'esc-esc'

interface DraftScan extends DraftState {
  /** The input of the last no-draft → draft step (null = none in this write). */
  cause: DraftCause | null
  /** The last key that cleared a draft in this write (null = none). */
  clearedBy: DraftClearKey | null
}

/**
 * T1125: one character claude's input box takes as one character, one cell or two (claude deletes it with one
 * Backspace; measured with CJK). A surrogate half, a combining mark or a format character (ZWJ …) is not: BAT
 * stops following the line there.
 */
function isPlainChar(ch: string): boolean {
  const code = ch.charCodeAt(0)
  if (code >= 0xd800 && code <= 0xdfff) return false
  return !/[\p{M}\p{Cf}]/u.test(ch)
}

/**
 * The scan `trackDraft` and the diagnostics share. T1088: `kinds` (optional) collects one kind per key —
 * a category, never the key's text: `printable` / `tab` / `newline` / `enter` / `ctrl-c` / `esc` / `bs` /
 * `c0` / `paste` (one per paste) / `alt-key` / `mouse` / `ss3:<f>` / `csi:<final>` / `csi~:<param>` /
 * `csi-cut`. Collecting them changes nothing else.
 */
function scanDraft(prev: DraftState, data: string, kinds?: string[], allowHistory = true, followEdit = false): DraftScan {
  let { draft, inPaste } = prev
  let history = allowHistory ? prev.history : undefined
  let cause: DraftCause | null = null
  let clearedBy: DraftClearKey | null = null
  // T1125 (D900): the line BAT follows; undefined = not followed (the draft is kept as before)
  let edit: DraftEdit | undefined = followEdit && prev.edit && prev.draft ? { ...prev.edit } : undefined
  let i = 0
  const note = (kind: string) => { kinds?.push(kind) }
  /** T1125: the line got empty — no draft (`how` = the key). */
  const emptied = (how: DraftEditClearKey) => {
    edit = undefined
    if (draft) clearedBy = how
    draft = false
  }
  /** `nav`: the key keeps the history state (T1088); otherwise the state ends (the draft stays as it is). */
  const apply = (effect: Effect, kind: () => DraftCause, nav = false) => {
    if (!nav) history = undefined
    if (effect === 'draft') {
      if (!draft) cause = kind()
      draft = true
    } else if (effect === 'clear') {
      draft = false
    }
  }
  /** T1125: Backspace / Ctrl+H in the line BAT follows; true = the line got empty. */
  const backspace = (): boolean => {
    if (!edit) return false
    if (edit.pos > 0) {
      edit.len -= 1
      edit.pos -= 1
    }
    if (edit.len > 0) return false
    emptied('backspace')
    return true
  }
  /** T1088: plain ↑ / ↓ (history in claude). */
  const arrow = (up: boolean, kind: () => DraftCause) => {
    if (up) {
      if (allowHistory && (history !== undefined || !draft)) {
        history = (history ?? 0) + 1
        apply('draft', kind, true)
      } else {
        apply('draft', kind) // a draft already there: as before
      }
      return
    }
    if (history === undefined) {
      apply('draft', kind) // ↓ without browsing from an empty box first: as before
      return
    }
    history = Math.max(0, history - 1)
    if (history > 0) {
      apply('draft', kind, true)
    } else if (draft) {
      draft = false // back at the bottom: the empty box the browsing started from
      clearedBy = 'history'
    }
  }
  while (i < data.length) {
    if (data.startsWith(PASTE_START, i)) {
      inPaste = true
      history = undefined
      edit = undefined // T1125
      note('paste')
      i += PASTE_START.length
      continue
    }
    if (data.startsWith(PASTE_END, i)) {
      inPaste = false
      i += PASTE_END.length
      continue
    }
    const ch = data[i]
    if (inPaste) {
      // the pasted text, its `\r` included, is part of the draft
      apply('draft', () => 'paste')
      i += 1
      continue
    }
    if (ch === '\r' || ch === '\x03') {
      const key: DraftClearKey = ch === '\r' ? 'enter' : 'ctrl-c'
      note(key)
      if (draft) clearedBy = key
      edit = undefined
      apply('clear', () => '')
      i += 1
      continue
    }
    if (ch === '\x1b') {
      if (i + 1 >= data.length) {
        // a lone Esc: interrupts / closes a menu, types nothing (T1088: it ends the history state)
        note('esc')
        history = undefined
        i += 1
        continue
      }
      const next = data[i + 1]
      if (next === '[') {
        // X10 mouse report: ESC [ M + 3 bytes
        if (data[i + 2] === 'M' && data.length >= i + 6) {
          note('mouse') // navigation-neutral: the history state stays
          i += 6
          continue
        }
        let j = i + 2
        while (j < data.length && data.charCodeAt(j) >= 0x20 && data.charCodeAt(j) <= 0x3f) j += 1 // params / intermediates
        if (j >= data.length) {
          // a cut-off sequence: count it as a key
          note('csi-cut')
          apply('draft', () => 'csi-cut')
          i = j
          continue
        }
        const params = data.slice(i + 2, j)
        const final = data[j]
        const kind = final === '~' ? `csi~:${/^\d{1,3}/.exec(params)?.[0] ?? '?'}` : `csi:${final}`
        const mouse = params.startsWith('<') && (final === 'M' || final === 'm')
        // T1125 (D899): the terminal's own reports — neutral, the browsing goes on
        const focus = params === '' && (final === 'I' || final === 'O')
        const report = !mouse && !focus && ((final === 'R' && /^\??\d+;\d+(?:;\d+)?$/.test(params)) || isCsiReport(params, final))
        note(mouse ? 'mouse' : focus ? 'focus' : report ? 'report' : kind)
        if (focus || report) {
          i = j + 1
          continue
        }
        // T1125 (D900): ← / → / Delete move in or edit the line BAT follows; mouse reports leave it
        if (edit && params === '' && (final === 'C' || final === 'D')) {
          if (final === 'D') edit.pos = Math.max(0, edit.pos - 1)
          else if (edit.pos < edit.len) edit.pos += 1
          else edit = undefined // → at the end may take claude's suggestion
        } else if (edit && final === '~' && params === '3') {
          if (edit.pos < edit.len) edit.len -= 1
          if (edit.len === 0) {
            emptied('delete')
            i = j + 1
            continue
          }
        } else if (!mouse) {
          edit = undefined
        }
        if (params === '' && (final === 'A' || final === 'B')) {
          arrow(final === 'A', () => kind) // T1088
        } else {
          const nav = mouse || (final === '~' ? NAV_NEUTRAL_TILDE_KEYS.has(params.split(';')[0]) : NAV_NEUTRAL_CSI_FINALS.has(final))
          apply(csiEffect(params, final), () => kind, nav)
        }
        i = j + 1
        continue
      }
      if (next === ']' || next === 'P') {
        // T1125 (D899): an OSC reply (`ESC ] … BEL` / `ESC ] … ESC \`) or a DCS reply (`ESC P … ESC \`) — neutral.
        // Not terminated in this write → Alt + key, as before.
        const end = replyEnd(data, i, next === ']')
        if (end > 0) {
          note('report')
          i = end
          continue
        }
      }
      if (next === 'O') {
        // SS3: F1–F4 / application cursor keys (A / B = ↑ / ↓)
        const f = data[i + 2]
        note(`ss3:${f ?? '?'}`)
        if (edit && (f === 'C' || f === 'D')) {
          if (f === 'D') edit.pos = Math.max(0, edit.pos - 1)
          else if (edit.pos < edit.len) edit.pos += 1
          else edit = undefined
        } else {
          edit = undefined
        }
        if (f === 'A' || f === 'B') arrow(f === 'A', () => `ss3:${f}`) // T1088
        else apply('none', () => `ss3:${f}`, f !== undefined && NAV_NEUTRAL_SS3.has(f))
        i += f === undefined ? 2 : 3
        continue
      }
      // Alt + key (Alt+Enter is a new line in claude's input)
      edit = undefined
      note('alt-key')
      apply('draft', () => 'alt-key')
      i += 2
      continue
    }
    const code = ch.charCodeAt(0)
    if (ch === '\t' || ch === '\n' || code >= 0x20) {
      if (code !== 0x7f) {
        const kind = ch === '\t' ? 'tab' : ch === '\n' ? 'newline' : 'printable'
        note(kind)
        // T1125 (D900): one plain character typed into the line BAT follows, or the first into an empty box
        const plain = kind === 'printable' && isPlainChar(ch)
        if (!plain) edit = undefined
        else if (edit) {
          edit.len += 1
          edit.pos += 1
          if (ch === '/' || ch === '@') edit.trigger = true
        } else if (followEdit && !draft && history === undefined) {
          edit = { len: 1, pos: 1, trigger: ch === '/' || ch === '@' }
        }
        apply('draft', () => kind)
      } else {
        note('bs')
        history = undefined // T1088: an edit while browsing (the draft stays as it is)
        if (backspace()) {
          i += 1
          continue
        }
      }
      i += 1
      continue
    }
    // other C0 controls (Ctrl+L, Ctrl+D, Backspace 0x08 …): leave it (T1088: they end the history state)
    note(code === 0x08 ? 'bs' : 'c0')
    history = undefined
    if (code === 0x08) {
      backspace()
    } else if (code === 0x15 && edit && edit.pos === edit.len && edit.len <= KILL_LINE_MAX_CHARS) {
      emptied('kill-line') // T1125: Ctrl+U at the end of a short line (measured: claude 2.1.331 empties it)
    } else {
      edit = undefined
    }
    i += 1
  }
  return { draft, inPaste, cause, clearedBy, ...(history !== undefined ? { history } : {}), ...(edit && draft ? { edit } : {}) }
}

/**
 * T1125: the index after an OSC / DCS reply starting at `start` (`ESC ]` / `ESC P`), or 0 when it is not
 * terminated in `data` (BEL for OSC; ST `ESC \` for both) or a DCS has no body.
 */
function replyEnd(data: string, start: number, osc: boolean): number {
  for (let k = start + 2; k < data.length; k++) {
    const c = data[k]
    if (osc && c === '\x07') return k + 1
    if (c === '\x1b') {
      if (data[k + 1] !== '\\') return 0
      return !osc && k === start + 2 ? 0 : k + 2
    }
  }
  return 0
}

/**
 * T1125 (D899): the kinds of a write the terminal made on its own (focus / mouse / cursor-position, status,
 * attribute, window reports, OSC / DCS replies): `focus` / `mouse` / `report` per sequence; any other key in it
 * has its usual kind. For the CHECKPOINT log only — such a write never reaches `trackDraft` (pty.ts).
 */
export function terminalReplyKinds(data: string): string[] {
  if (typeof data !== 'string' || data.length === 0) return []
  const kinds: string[] = []
  scanDraft(NO_DRAFT, data, kinds)
  return kinds
}

/**
 * The draft state after the user sent `data`. Pure; `prev` is not changed.
 *
 * T1088: `opts.history: false` = ↑ / ↓ never count as history browsing (a running turn: claude's ↑ in an
 * empty box then edits a queued message, not history) — exactly the rules before T1088.
 */
export function trackDraft(prev: DraftState, data: string, opts: DraftTrackOptions = {}): DraftState {
  const { draft, inPaste, history, edit } = scanDraft(prev, data, undefined, opts.history !== false, opts.edit === true)
  return stateOf(draft, inPaste, history, edit)
}

/**
 * T1088 `history: false` = ↑ / ↓ never count as history browsing. T1125 `edit: true` = follow the line typed into an
 * empty box (`DraftState.edit`, D900); absent = the rules before T1125 (the state never carries `edit`).
 */
export interface DraftTrackOptions {
  history?: boolean
  edit?: boolean
}

function stateOf(draft: boolean, inPaste: boolean, history: number | undefined, edit: DraftEdit | undefined): DraftState {
  const state: DraftState = { draft, inPaste }
  if (history !== undefined) state.history = history
  if (edit !== undefined) state.edit = edit
  return state
}

/**
 * T0964 / BUG-235 (diagnostics): when `trackDraft(prev, data)` turns "no draft" into "draft", the kind of
 * input that did it (`DraftCause`); otherwise null. Pure; for the log line only.
 */
export function draftCause(prev: DraftState, data: string, opts: DraftTrackOptions = {}): DraftCause | null {
  if (prev.draft || typeof data !== 'string' || data.length === 0) return null
  const scanned = scanDraft(prev, data, undefined, opts.history !== false, opts.edit === true)
  return scanned.draft ? scanned.cause : null
}

/**
 * T1088 / BUG-270 (diagnostics only): what `trackDraft(prev, data)` saw — the key kinds of `data` (one per
 * key, categories only: see `scanDraft`) and, when it turned a draft into "no draft", which key did it.
 * Pure; never the text.
 */
export function draftKeyDiagnostics(prev: DraftState, data: string, opts: DraftTrackOptions = {}): { kinds: string[]; clearedBy: DraftClearKey | null } {
  if (typeof data !== 'string' || data.length === 0) return { kinds: [], clearedBy: null }
  const kinds: string[] = []
  const scanned = scanDraft(prev, data, kinds, opts.history !== false, opts.edit === true)
  return { kinds, clearedBy: prev.draft && !scanned.draft ? scanned.clearedBy : null }
}

/** T1088: per-kind counts as one log field, in first-seen order: `csi:B×1 esc×2 bs×5` (`-` = none). */
export function formatDraftKeyCounts(counts: ReadonlyMap<string, number>, maxKinds = 16): string {
  if (counts.size === 0) return '-'
  const parts = [...counts].slice(0, maxKinds).map(([kind, n]) => `${kind}×${n}`)
  if (counts.size > maxKinds) parts.push(`+${counts.size - maxKinds} kinds`)
  return parts.join(' ')
}

// ── T0940 / BUG-227 案 A: keys that answer a hook / osc prompt ──

/**
 * One key in one write: a single character (Enter, Esc, Tab, Backspace, a digit, a letter …) or one
 * complete escape sequence (an arrow, Alt + key, F-keys, a mouse report). Not a bracketed paste and
 * not several characters at once (an IME commit, typing that arrived together).
 */
export function isSingleKeyInput(data: string): boolean {
  if (typeof data !== 'string' || data.length === 0) return false
  if (data.includes(PASTE_START) || data.includes(PASTE_END)) return false
  const chars = Array.from(data)
  if (chars.length === 1) return true
  if (data[0] !== '\x1b') return false
  if (chars.length === 2) return true // Alt + key (Alt+Enter included)
  if (data[1] === '[') {
    if (data[2] === 'M') return data.length === 6 // X10 mouse report
    let j = 2
    while (j < data.length && data.charCodeAt(j) >= 0x20 && data.charCodeAt(j) <= 0x3f) j += 1
    return j === data.length - 1 && data.charCodeAt(j) >= 0x40 && data.charCodeAt(j) <= 0x7e
  }
  if (data[1] === 'O') return data.length === 3 // SS3
  return false
}

/**
 * 案 A: the draft state after `data` came while a hook / osc prompt was shown. One key goes to the
 * dialog, not to the input box: the state is kept as it was (not set, not cleared). Anything else (a
 * paste, several characters — the prompt may be stale and the user types into the input box) is
 * tracked by `trackDraft` as before.
 */
export function trackDraftDuringPrompt(prev: DraftState, data: string, opts: DraftTrackOptions = {}): DraftState {
  if (prev.inPaste || !isSingleKeyInput(data)) return trackDraft(prev, data, opts)
  // T1125: the key went to the dialog — the line BAT follows is unchanged (kept only when following)
  return stateOf(prev.draft, prev.inPaste, prev.history, opts.edit === true ? prev.edit : undefined)
}

// ── T0940 / BUG-227 案 B: claude's single-key surveys ──

/**
 * A claude survey that takes one key out of the input box. Matched on the legend (`<key>: <label>`
 * list), not on the title (titles vary; a document may quote a title). 🔴 The only copy of these
 * strings: taken from the claude CLI 2.1.331 binary (the survey component and its shared key hook);
 * when the CLI changes them, change them here and in src/lib/__tests__/tower-input-draft.test.ts. A
 * legend that no longer matches only falls back to `trackDraft` (the draft is kept, as before).
 */
export interface SingleKeyPromptLegend {
  id: string
  /** Matched against `normalizeScreenText` output (one space between words). */
  pattern: RegExp
  /** The keys that answer it (claude: the input box is exactly that one key). */
  keys(match: RegExpExecArray): readonly string[]
  /**
   * T1125 / BUG-278: `digit` = claude reads the key through its digit hook, which normalises it
   * (`surveyKeyOf`); absent = compared as is.
   */
  normalize?: 'digit'
}

export const SINGLE_KEY_PROMPT_LEGENDS: readonly SingleKeyPromptLegend[] = Object.freeze([
  // "How is Claude doing this session? (optional)", the memory / long-context / post-compact /
  // organisation surveys: `1: Bad 2: Fine 3: Good [4: Unsure] 0: Dismiss`
  { id: 'rating', pattern: /1: Bad 2: Fine 3: Good (4: Unsure )?0: Dismiss/, keys: (m: RegExpExecArray) => (m[1] ? ['0', '1', '2', '3', '4'] : ['0', '1', '2', '3']), normalize: 'digit' as const },
  // "Can Anthropic look at your session transcript to help us improve Claude Code?" (lower-cased by claude)
  { id: 'transcript', pattern: /y: Yes n: No d: Don't ask again/, keys: () => ['y', 'n', 'd', 'Y', 'N', 'D'] },
  // "Why bypass permissions instead of auto mode?"
  { id: 'bypass-reason', pattern: /1: Auto mode blocks safe work 2: Auto mode is too slow 3: Unattended runs 4: Sandboxed setup 5: Other 0: Not now/, keys: () => ['0', '1', '2', '3', '4', '5'], normalize: 'digit' as const },
])

/**
 * T1125 / BUG-278: claude 2.1.331's digit hook (the shared hook of the digit surveys, minified `qm`) reads the
 * one character in the input box as its NFKC form (a full-width `１` from an IME is `1`) and, when that is no
 * valid digit, as the AZERTY key of a digit (its `J6e` table, copied here; 🔴 the only copy — change it with
 * the CLI). A key claude would not take stays a draft.
 */
const SURVEY_AZERTY_DIGITS: ReadonlyMap<string, string> = new Map([
  ['&', '1'], ['é', '2'], ['"', '3'], ["'", '4'], ['(', '5'], ['-', '6'], ['§', '6'], ['è', '7'], ['_', '8'], ['ç', '9'], ['à', '0'],
])

/** T1125: the key `data` as survey `legend` (`SingleKeyPromptLegend.id`) takes it, given its valid `keys`. */
export function surveyKeyOf(legend: string, data: string, keys: readonly string[]): string {
  const def = SINGLE_KEY_PROMPT_LEGENDS.find(l => l.id === legend)
  if (def?.normalize !== 'digit' || typeof data !== 'string' || Array.from(data).length !== 1) return data
  const nfkc = data.normalize('NFKC')
  if (keys.includes(nfkc)) return nfkc
  return SURVEY_AZERTY_DIGITS.get(data) ?? nfkc
}

/** claude ignores a key for 600 ms after the survey appears (it stays in the input box); + margin. */
export const SINGLE_KEY_PROMPT_SETTLE_MS = 1_000
/** A survey seen longer ago than this no longer counts (the record may be stale). */
export const SINGLE_KEY_PROMPT_MAX_AGE_MS = 30 * 60_000
/** After a key, the survey's legend in this much output (claude's echo frame) is not recorded again. */
export const SINGLE_KEY_PROMPT_REARM_MS = 2_000
/** Raw output kept between chunks (a legend split over two chunks). */
const SCAN_TAIL_CHARS = 2_048
/** A chunk without any of these needs no normalising (cheap pre-check). */
const LEGEND_ANCHORS = /Dismiss|Don|Not/

/**
 * Screen text from raw PTY output, good enough to find a legend: OSC / other escapes dropped, cursor
 * moves (claude writes spaces as `CSI n C`) and control characters as a space, spaces collapsed.
 */
export function normalizeScreenText(raw: string): string {
  return raw
    .replace(/\x1b\][^\x07\x1b]*(?:\x07|\x1b\\)?/g, '')
    .replace(/\x1b\[[0-?]*[ -/]*([@-~])/g, (_m, final: string) => ('ABCDEFGHfd'.includes(final) ? ' ' : ''))
    .replace(/\x1b[^[\]]?/g, '')
    .replace(/[\x00-\x1f\x7f]/g, ' ')
    .replace(/\s+/g, ' ')
}

/** The single-key survey whose legend is in `text` (normalised), or null. */
export function findSingleKeyPrompt(text: string): { legend: string; keys: readonly string[] } | null {
  for (const legend of SINGLE_KEY_PROMPT_LEGENDS) {
    const match = legend.pattern.exec(text)
    if (match) return { legend: legend.id, keys: legend.keys(match) }
  }
  return null
}

export interface SingleKeyPromptRecord {
  legend: string
  keys: readonly string[]
  /** When its legend was first seen (ms; the caller's clock). */
  shownAt: number
}

/**
 * Per tab: the single-key survey last seen in the output and not followed by any write yet. Pure
 * state, the caller gives the time. `take` / `drop` on every write into the tab (condition ④).
 */
export class SingleKeyPromptScanner {
  private readonly tails = new Map<string, string>()
  private readonly shown = new Map<string, SingleKeyPromptRecord>()
  private readonly rearmAt = new Map<string, number>()

  /** Output of tab `id`; returns the record when a survey was newly recorded. */
  scan(id: string, data: string, now: number): SingleKeyPromptRecord | null {
    if (typeof data !== 'string' || data.length === 0) return null
    const raw = (this.tails.get(id) ?? '') + data
    const found = LEGEND_ANCHORS.test(raw) ? findSingleKeyPrompt(normalizeScreenText(raw)) : null
    if (!found) {
      this.tails.set(id, raw.length > SCAN_TAIL_CHARS ? raw.slice(-SCAN_TAIL_CHARS) : raw)
      return null
    }
    this.tails.delete(id)
    const rearm = this.rearmAt.get(id)
    if (rearm !== undefined && now < rearm) return null
    this.rearmAt.delete(id)
    const current = this.shown.get(id)
    if (current && current.legend === found.legend) return null // a redraw: keep when it appeared
    const record: SingleKeyPromptRecord = { legend: found.legend, keys: found.keys, shownAt: now }
    this.shown.set(id, record)
    return record
  }

  /** The user's write to tab `id`: returns the record (if any) and forgets it. */
  take(id: string, now: number): SingleKeyPromptRecord | null {
    const record = this.shown.get(id) ?? null
    this.shown.delete(id)
    this.tails.delete(id)
    this.rearmAt.set(id, now + SINGLE_KEY_PROMPT_REARM_MS)
    return record
  }

  /** Any other write to tab `id` (helper, answer, BAT's own, a mouse press): forget the record. */
  drop(id: string): void {
    this.shown.delete(id)
    this.tails.delete(id)
  }

  has(id: string): boolean {
    return this.shown.has(id)
  }

  /** T1125: the record of tab `id` (if any), not forgotten (diagnostics). */
  peek(id: string): SingleKeyPromptRecord | null {
    return this.shown.get(id) ?? null
  }

  forget(id: string): void {
    this.shown.delete(id)
    this.tails.delete(id)
    this.rearmAt.delete(id)
  }

  clear(): void {
    this.shown.clear()
    this.tails.clear()
    this.rearmAt.clear()
  }
}

/**
 * 案 B: did the user's `data` answer the survey `record` (so the input box stays empty)? All of: no
 * draft before (not in a paste); exactly one key the survey takes; the survey shown at least
 * `SINGLE_KEY_PROMPT_SETTLE_MS` and at most `SINGLE_KEY_PROMPT_MAX_AGE_MS` ago. Otherwise false
 * (`trackDraft` decides, as before).
 */
export function answersSingleKeyPrompt(record: SingleKeyPromptRecord | null, prev: DraftState, data: string, now: number): boolean {
  return singleKeyAnswerVerdict(record, prev, data, now) === 'answer'
}

/**
 * T1125 / BUG-278: `answer` = `answersSingleKeyPrompt`'s yes; otherwise why not (diagnostics, a category
 * only): `no-record`, `in-paste`, `draft-before`, `not-a-key` (several characters, or a key the survey does
 * not take after `surveyKeyOf`), `too-early` (< `SINGLE_KEY_PROMPT_SETTLE_MS`), `too-old`.
 */
export type SingleKeyVerdict = 'answer' | 'no-record' | 'in-paste' | 'draft-before' | 'not-a-key' | 'too-early' | 'too-old'

export function singleKeyAnswerVerdict(record: SingleKeyPromptRecord | null, prev: DraftState, data: string, now: number): SingleKeyVerdict {
  if (!record) return 'no-record'
  if (prev.inPaste) return 'in-paste'
  if (prev.draft) return 'draft-before'
  if (typeof data !== 'string' || !record.keys.includes(surveyKeyOf(record.legend, data, record.keys))) return 'not-a-key'
  const age = now - record.shownAt
  if (age < SINGLE_KEY_PROMPT_SETTLE_MS) return 'too-early'
  if (age > SINGLE_KEY_PROMPT_MAX_AGE_MS) return 'too-old'
  return 'answer'
}

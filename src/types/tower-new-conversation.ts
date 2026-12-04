/**
 * Tower auto new conversation (D1287): shared pure types, constants, and settings helper
 * for `bat-terminal.mjs --new-conversation [--now]` (electron/tower-new-conversation.ts,
 * renderer store / banner / thumbnail).
 *
 * 🔴 No `electron` or DOM imports here.
 */

/** Wait until the user has been idle in this tab for 30 minutes (skipped with `--now`). */
export const TOWER_NEW_CONV_IDLE_MS = 30 * 60_000
/** Visible, cancelable countdown before sending `/clear`. */
export const TOWER_NEW_CONV_COUNTDOWN_MS = 60_000
/** Tab must have no PTY output for 5 consecutive seconds right before sending `/clear`. */
export const TOWER_NEW_CONV_OUTPUT_QUIET_MS = 5_000
/** Timeout waiting for Claude's `SessionStart` hook to report a new session id after `/clear`. */
export const TOWER_NEW_CONV_CLEAR_TIMEOUT_MS = 30_000
/** Minimum interval between automatic swaps on the same tab (bypassed by `--now`). */
export const TOWER_NEW_CONV_COOLDOWN_MS = 30 * 60_000
/** Brief settle delay after `SessionStart` before typing the Tower launch command. */
export const TOWER_NEW_CONV_POST_CLEAR_DELAY_MS = 500
/** Quiet wait after the user's input draft clears before typing the Tower launch command. */
export const TOWER_NEW_CONV_DRAFT_QUIET_MS = 1_000

/** Channel pushed from host to windows whenever a tab's auto-new-conversation state changes. */
export const TOWER_NEW_CONV_STATUS_CHANNEL = 'terminal:new-conversation-status'
/** Helper-only channel invoked by `bat-terminal.mjs --new-conversation [--now]`. */
export const TOWER_NEW_CONV_REQUEST_CHANNEL = 'terminal:new-conversation'
/** Renderer channels (proxied, refused for helpers). */
export const TOWER_NEW_CONV_LIST_CHANNEL = 'terminal:new-conversation-list'
export const TOWER_NEW_CONV_CANCEL_CHANNEL = 'terminal:new-conversation-cancel'

export type TowerNewConversationPhase =
  | 'waiting-turn'
  | 'waiting-idle'
  | 'countdown'
  | 'clearing'
  | 'waiting-draft'
  | 'starting'
  | 'clear-timeout'
  | 'failed'

export type TowerNewConversationFailReason =
  | 'clear-timeout'
  | 'no-client'
  | 'start-failed'

/** `terminal:new-conversation-status` payload (phase === null clears the tab's status). */
export interface TowerNewConversationStatusEvent {
  terminalId: string
  phase: TowerNewConversationPhase | null
  /** ms epoch when `countdown` ends (only present during `countdown`). */
  deadlineAt?: number
  nowMode?: boolean
  failReason?: TowerNewConversationFailReason
  /** True when Worker notifications remain held after `/clear` succeeded but launch failed. */
  notifyHeld?: boolean
}

export type TowerNewConversationErrorCode =
  | 'DISABLED'
  | 'UNSUPPORTED'
  | 'COOLDOWN'
  | 'IN_PROGRESS'
  | 'NOT_FOUND'
  | 'NO_CLIENT'
  | 'INVALID_ARGS'

export type TowerNewConversationRequestResult =
  | {
      ok: true
      terminalId: string
      now: boolean
      phase: 'waiting-turn' | 'waiting-idle' | 'countdown'
    }
  | {
      ok: false
      code: TowerNewConversationErrorCode
      detail?: string
      retryAfterMs?: number
    }

export interface TowerAutoNewConversationSettingsFields {
  towerAutoNewConversation?: unknown
}

/** Default off: only `towerAutoNewConversation === true` enables it. */
export function normalizeTowerAutoNewConversation(raw: TowerAutoNewConversationSettingsFields | null | undefined): boolean {
  return raw?.towerAutoNewConversation === true
}

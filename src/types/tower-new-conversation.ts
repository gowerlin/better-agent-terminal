/**
 * Tower auto new conversation (D1287): shared pure types, constants, and settings helpers
 * for `bat-terminal.mjs --new-conversation [--now] [--countdown <sec>]`
 * (electron/tower-new-conversation.ts, electron/terminal-query-handlers.ts,
 * renderer store / banner / thumbnail overlay / settings).
 *
 * 🔴 No `electron` or DOM imports here.
 */

export const TOWER_NEW_CONV_CONTEXT_THRESHOLD_PCT_DEFAULT = 25
export const TOWER_NEW_CONV_CONTEXT_THRESHOLD_PCT_MIN = 5
export const TOWER_NEW_CONV_CONTEXT_THRESHOLD_PCT_MAX = 95

export const TOWER_NEW_CONV_IDLE_MINUTES_DEFAULT = 30
export const TOWER_NEW_CONV_IDLE_MINUTES_MIN = 1
export const TOWER_NEW_CONV_IDLE_MINUTES_MAX = 240

export const TOWER_NEW_CONV_COUNTDOWN_SECONDS_DEFAULT = 60
export const TOWER_NEW_CONV_COUNTDOWN_SECONDS_MIN = 5
export const TOWER_NEW_CONV_COUNTDOWN_SECONDS_MAX = 600

/** Default idle wait before countdown (skipped with `--now`). */
export const TOWER_NEW_CONV_IDLE_MS = TOWER_NEW_CONV_IDLE_MINUTES_DEFAULT * 60_000
/** Default visible, cancelable countdown before sending `/clear`. */
export const TOWER_NEW_CONV_COUNTDOWN_MS = TOWER_NEW_CONV_COUNTDOWN_SECONDS_DEFAULT * 1_000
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
/** Helper-only channel invoked by `bat-terminal.mjs --new-conversation [--now] [--countdown <sec>]`. */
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

export type TowerNewConversationCountdownSource = 'settings' | 'tower'

/** `terminal:new-conversation-status` payload (phase === null clears the tab's status). */
export interface TowerNewConversationStatusEvent {
  terminalId: string
  phase: TowerNewConversationPhase | null
  /** ms epoch when `countdown` ends (only present during `countdown`). */
  deadlineAt?: number
  /** Total countdown duration in seconds (only present during `countdown`). */
  countdownSeconds?: number
  /** Origin of `countdownSeconds`: BAT settings or `--countdown` passed by Tower. */
  countdownSource?: TowerNewConversationCountdownSource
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
  towerAutoNewConversationContextThresholdPct?: unknown
  towerAutoNewConversationIdleMinutes?: unknown
  towerAutoNewConversationCountdownSeconds?: unknown
}

/** Normalized Tower auto new conversation settings (also returned to declared Towers in `bat_whoami`). */
export interface TowerAutoNewConversationConfig {
  enabled: boolean
  contextThresholdPct: number
  idleMinutes: number
  countdownSeconds: number
}

/** True only when `raw` is a safe integer within `[min, max]` (never clamps). */
export function isValidTowerNewConvInt(raw: unknown, min: number, max: number): raw is number {
  return typeof raw === 'number' && Number.isInteger(raw) && raw >= min && raw <= max
}

/** Strict validator for `--countdown` / `countdownSeconds` (no clamping; reports allowed range). */
export function validateTowerNewConvCountdownSeconds(
  raw: unknown,
): { ok: true; value: number } | { ok: false; detail: string } {
  if (isValidTowerNewConvInt(raw, TOWER_NEW_CONV_COUNTDOWN_SECONDS_MIN, TOWER_NEW_CONV_COUNTDOWN_SECONDS_MAX)) {
    return { ok: true, value: raw }
  }
  return {
    ok: false,
    detail: `countdownSeconds must be an integer between ${TOWER_NEW_CONV_COUNTDOWN_SECONDS_MIN} and ${TOWER_NEW_CONV_COUNTDOWN_SECONDS_MAX}`,
  }
}

/** Default off: only `towerAutoNewConversation === true` enables it. */
export function normalizeTowerAutoNewConversation(raw: TowerAutoNewConversationSettingsFields | null | undefined): boolean {
  return raw?.towerAutoNewConversation === true
}

/** Normalize all Tower auto new conversation settings; out-of-range or non-integer values fall back to defaults. */
export function normalizeTowerAutoNewConversationConfig(
  raw: TowerAutoNewConversationSettingsFields | null | undefined,
): TowerAutoNewConversationConfig {
  return {
    enabled: normalizeTowerAutoNewConversation(raw),
    contextThresholdPct: isValidTowerNewConvInt(
      raw?.towerAutoNewConversationContextThresholdPct,
      TOWER_NEW_CONV_CONTEXT_THRESHOLD_PCT_MIN,
      TOWER_NEW_CONV_CONTEXT_THRESHOLD_PCT_MAX,
    )
      ? raw.towerAutoNewConversationContextThresholdPct
      : TOWER_NEW_CONV_CONTEXT_THRESHOLD_PCT_DEFAULT,
    idleMinutes: isValidTowerNewConvInt(
      raw?.towerAutoNewConversationIdleMinutes,
      TOWER_NEW_CONV_IDLE_MINUTES_MIN,
      TOWER_NEW_CONV_IDLE_MINUTES_MAX,
    )
      ? raw.towerAutoNewConversationIdleMinutes
      : TOWER_NEW_CONV_IDLE_MINUTES_DEFAULT,
    countdownSeconds: isValidTowerNewConvInt(
      raw?.towerAutoNewConversationCountdownSeconds,
      TOWER_NEW_CONV_COUNTDOWN_SECONDS_MIN,
      TOWER_NEW_CONV_COUNTDOWN_SECONDS_MAX,
    )
      ? raw.towerAutoNewConversationCountdownSeconds
      : TOWER_NEW_CONV_COUNTDOWN_SECONDS_DEFAULT,
  }
}

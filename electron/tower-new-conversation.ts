/**
 * Tower auto new conversation (D1287): lets a declared contract-2 Claude Tower tab ask BAT to
 * swap it to a fresh conversation (`/clear` → confirm new session id → `/control-tower`).
 *
 * Flow:
 *   1. `waiting-turn`: wait for the calling turn to end (`isAgentTurnActive` false via `onBlockedChange`).
 *   2. `waiting-idle`: (skipped with `--now`) wait until the user has been idle in this tab for 30 min
 *      (`getLastUserInputAt`, falling back to `getCreatedAt`).
 *   3. `countdown`: 60 s visible cancelable countdown on the tab.
 *      Any user input, cancel button, new turn (`onUserPromptSubmit` or `isAgentTurnActive` turning true),
 *      PTY exit/restart, server recovery, or independent session id change cancels Steps 1–3.
 *   4. Pre-`/clear` gate: re-verify setting enabled, eligibility, no prompt/menu/draft, window available
 *      to deliver Enter (`canDeliver`), AND tab has had no PTY output for 5 consecutive seconds (otherwise
 *      cancel immediately).
 *   5. `clearing`: enable `NotifyHoldController.setSwapHold(id, true)` so Worker notifications queue in
 *      order, snapshot `sessionIdBefore`, send `/clear` via `sendSystemLine`.
 *      - Session id changes within 30 s → settle 500 ms → proceed to Step 6.
 *      - 30 s timeout → `clear-timeout`, release swapHold, notify user; keep watching for a late session id
 *        change as long as the user has NOT typed since `/clear` (if it changes later without user input,
 *        re-acquire swapHold and proceed to Step 6).
 *   6. `waiting-draft` / `starting`:
 *      - If the input box has a user draft (`hasDraft`), or a prompt/menu/turn is active, wait in
 *        `waiting-draft` (keeping Worker notifications held!) until the draft clears and 1 s passes quietly.
 *      - Send `/control-tower` via `sendSystemLine` (`auto: true`, `withoutFocus: true`, atomic window).
 *      - Keep Worker notifications held until `onUserPromptSubmit(id)` confirms Claude accepted the launch
 *        command (or `onTowerRoleDeclared(id)` fires).
 *      - If `/clear` succeeded but the launch command fails to send (e.g. window disconnected / `no-client`),
 *        keep Worker notifications held (`notifyHeld: true`), notify the user, and release once the Tower
 *        declares `--set-role tower` (`onTowerRoleDeclared`) or the PTY ends.
 *
 * 🔴 No `electron` import here (Electron main and headless bat-server share it).
 * 🔴 Fixed commands only — never accepts caller-supplied text or another terminal id.
 */
import { towerContractStatus } from '../src/lib/tower-contract'
import { TOWER_LAUNCH_PROMPT } from '../src/lib/tower-launch-prompt'
import type { HooksStatus } from '../src/lib/hooks-status'
import {
  TOWER_NEW_CONV_CLEAR_TIMEOUT_MS,
  TOWER_NEW_CONV_COOLDOWN_MS,
  TOWER_NEW_CONV_CONTEXT_THRESHOLD_PCT_DEFAULT,
  TOWER_NEW_CONV_COUNTDOWN_SECONDS_DEFAULT,
  TOWER_NEW_CONV_DRAFT_QUIET_MS,
  TOWER_NEW_CONV_IDLE_MINUTES_DEFAULT,
  TOWER_NEW_CONV_OUTPUT_QUIET_MS,
  TOWER_NEW_CONV_POST_CLEAR_DELAY_MS,
  TOWER_NEW_CONV_STATUS_CHANNEL,
  validateTowerNewConvCountdownSeconds,
  type TowerAutoNewConversationConfig,
  type TowerNewConversationCountdownSource,
  type TowerNewConversationErrorCode,
  type TowerNewConversationFailReason,
  type TowerNewConversationPhase,
  type TowerNewConversationRequestResult,
  type TowerNewConversationStatusEvent,
} from '../src/types/tower-new-conversation'
import type { NotifyHoldController, NotifyHoldSystemLineResult } from './notify-hold'
import type { BlockedState } from './terminal-blocked-state'
import type { HandlerContext } from './remote/handler-registry'

export const TOWER_CLEAR_COMMAND = '/clear'
export const TOWER_START_COMMAND = TOWER_LAUNCH_PROMPT
/** Safety cap waiting for `onUserPromptSubmit` after the launch command's Enter went out. */
export const TOWER_NEW_CONV_START_CONFIRM_TIMEOUT_MS = 30_000

export interface TowerNewConvPtyManager {
  isAlive(id: string): boolean
  getTerminalRole(id: string): 'tower' | undefined
  getTowerContract(id: string): number | undefined
  getAgentPreset(id: string): string | undefined
  getHooksStatus(id: string): HooksStatus | null
  isAgentTurnActive(id: string): boolean
  getClaudeSessionId(id: string): string | null
  getLastUserInputAt(id: string): number | null
  getLastOutputAt(id: string): number | null
  getCreatedAt?(id: string): number | null
  getBlockedState(id: string): BlockedState | null
  hasOpenQuestionMenu?(id: string): boolean
}

export interface TowerNewConvNotifyHold {
  setSwapHold(id: string, active: boolean): void
  isSwapHeld(id: string): boolean
  hasDraft(id: string): boolean
  sendSystemLine(id: string, text: string, opts?: { source?: string; reason?: string }): Promise<NotifyHoldSystemLineResult>
}

export interface TowerNewConversationDeps {
  getPtyManager(): TowerNewConvPtyManager | null
  getNotifyHold(): TowerNewConvNotifyHold | null
  /** Whether Settings → Advanced → Tower auto new conversation is enabled (read fresh; fallback when `readConfig` is omitted). */
  isEnabled?: () => boolean
  /** Fresh normalized Tower auto new conversation settings (read once per request and for enabled re-checks). */
  readConfig?: () => TowerAutoNewConversationConfig
  /** Emits `terminal:new-conversation-status` to windows / remote clients. */
  emit(channel: string, payload: TowerNewConversationStatusEvent): unknown
  /** Whether at least one window / client is connected to deliver Enter. Absent = always true. */
  canDeliver?(): boolean
  logger: { log(message: string): void }
  mirrorToBatScripts?(event: string, payload: Record<string, unknown>): void
  /** Tests. Default `Date.now`. */
  now?(): number
  /** Tests. Default `setTimeout` (unref'd) / `clearTimeout`. */
  setTimer?(fn: () => void, ms: number): unknown
  clearTimer?(handle: unknown): void
}

interface SwapJob {
  terminalId: string
  nowMode: boolean
  /** Snapshotted idle wait duration (ms) at `request()` time so mid-flight settings edits don't alter this run. */
  idleMs: number
  /** Snapshotted countdown duration (seconds) at `request()` time (`--countdown` overrides settings). */
  countdownSeconds: number
  countdownSource: TowerNewConversationCountdownSource
  phase: TowerNewConversationPhase
  requestedAt: number
  initialSessionId: string | null
  /** Snapshot right before sending `/clear`. */
  sessionIdBeforeClear: string | null
  deadlineAt?: number
  failReason?: TowerNewConversationFailReason
  notifyHeld: boolean
  /** Set true if the user typed at any time after `/clear` began (blocks late-clear auto-start). */
  userTypedSinceClear: boolean
  /** True while `sendSystemLine(TOWER_START_COMMAND)` is in flight or waiting for its `onUserPromptSubmit`. */
  awaitingStartSubmit: boolean
  /** True if `onUserPromptSubmit` arrived while `sendSystemLine(TOWER_START_COMMAND)` was still awaiting Enter close. */
  startSubmitSeen: boolean
  /** True while an async `sendSystemLine` call is currently running for this job. */
  sending: boolean
  /** Last user input timestamp seen while in `waiting-draft` (to enforce quiet wait after draft clears). */
  lastDraftInputAt: number | null
  timer: unknown
}

function isPreClearPhase(phase: TowerNewConversationPhase): boolean {
  return phase === 'waiting-turn' || phase === 'waiting-idle' || phase === 'countdown'
}

function isInProgressPhase(phase: TowerNewConversationPhase): boolean {
  return phase === 'clearing' || phase === 'waiting-draft' || phase === 'starting'
}

/** Checks that tab `id` is a declared contract-2 Claude Tower with working BAT hooks. */
export function checkTowerNewConvEligibility(
  pm: TowerNewConvPtyManager,
  id: string,
): { ok: true } | { ok: false; reason: string } {
  if (towerContractStatus(pm.getTerminalRole(id) ?? null, pm.getTowerContract(id) ?? null) !== 'match') {
    return { ok: false, reason: 'tab is not a declared contract-v2 Tower (--set-role tower --bat-contract 2)' }
  }
  const preset = pm.getAgentPreset(id)
  if (preset === 'codex-cli') return { ok: false, reason: 'Codex tabs are not supported (Claude only)' }
  if (preset === 'antigravity-cli') return { ok: false, reason: 'Antigravity CLI tabs are not supported (Claude only)' }
  const hooks = pm.getHooksStatus(id)
  if (!hooks) return { ok: false, reason: 'BAT hooks status unknown (Claude with BAT hooks required)' }
  if (hooks.state === 'n/a') return { ok: false, reason: `${hooks.reason} tabs are not supported (Claude only)` }
  if (hooks.state === 'none') return { ok: false, reason: `BAT hooks are not active (${hooks.reason})` }
  if (hooks.agent === 'antigravity') return { ok: false, reason: 'Antigravity CLI tabs are not supported (Claude only)' }
  return { ok: true }
}

export class TowerNewConversationController {
  private readonly jobs = new Map<string, SwapJob>()
  private readonly lastCompletedAt = new Map<string, number>()
  private disposed = false
  private readonly now: () => number

  constructor(private readonly deps: TowerNewConversationDeps) {
    this.now = deps.now ?? (() => Date.now())
  }

  private readCurrentConfig(): TowerAutoNewConversationConfig {
    if (this.deps.readConfig) return this.deps.readConfig()
    return {
      enabled: this.deps.isEnabled?.() === true,
      contextThresholdPct: TOWER_NEW_CONV_CONTEXT_THRESHOLD_PCT_DEFAULT,
      idleMinutes: TOWER_NEW_CONV_IDLE_MINUTES_DEFAULT,
      countdownSeconds: TOWER_NEW_CONV_COUNTDOWN_SECONDS_DEFAULT,
    }
  }

  /** Helper entry point (`terminal:new-conversation`). Caller id comes strictly from `ctx.helper.terminalId`. */
  request(terminalId: string, opts: { now?: boolean; countdownSeconds?: number } = {}): TowerNewConversationRequestResult {
    const nowMode = opts.now === true
    const refuse = (code: TowerNewConversationErrorCode, detail?: string, retryAfterMs?: number): TowerNewConversationRequestResult => {
      this.deps.logger.log(`[tower-new-conv] refused terminal=${terminalId} now=${nowMode} code=${code}${detail ? ` (${detail})` : ''}`)
      this.mirror('refused', { terminalId, now: nowMode, code, ...(detail ? { detail } : {}) })
      return {
        ok: false,
        code,
        ...(detail ? { detail } : {}),
        ...(retryAfterMs !== undefined ? { retryAfterMs } : {}),
      }
    }

    if (this.disposed || typeof terminalId !== 'string' || !terminalId) return refuse('INVALID_ARGS', 'invalid terminal id')
    let overrideCountdownSeconds: number | undefined
    if (opts.countdownSeconds !== undefined) {
      const check = validateTowerNewConvCountdownSeconds(opts.countdownSeconds)
      if (!check.ok) return refuse('INVALID_ARGS', check.detail)
      overrideCountdownSeconds = check.value
    }
    const config = this.readCurrentConfig()
    if (!config.enabled) {
      return refuse('DISABLED', 'Setting "Tower auto new conversation" is off. Enable it in Settings -> Advanced -> Tower auto new conversation.')
    }
    const pm = this.deps.getPtyManager()
    if (!pm || !pm.isAlive(terminalId)) return refuse('NOT_FOUND', 'terminal is not running')
    const eligibility = checkTowerNewConvEligibility(pm, terminalId)
    if (!eligibility.ok) return refuse('UNSUPPORTED', eligibility.reason)

    const existing = this.jobs.get(terminalId)
    if (existing && (isInProgressPhase(existing.phase) || existing.notifyHeld)) {
      return refuse('IN_PROGRESS', `conversation swap is already ${existing.phase}`)
    }

    const currentNow = this.now()
    if (!nowMode) {
      const last = this.lastCompletedAt.get(terminalId)
      if (last !== undefined && currentNow - last < TOWER_NEW_CONV_COOLDOWN_MS) {
        const retryAfterMs = TOWER_NEW_CONV_COOLDOWN_MS - (currentNow - last)
        return refuse('COOLDOWN', `last automatic swap was less than 30 minutes ago (${Math.ceil(retryAfterMs / 1000)}s remaining; pass --now to bypass)`, retryAfterMs)
      }
    }

    if (this.deps.canDeliver && !this.deps.canDeliver()) {
      return refuse('NO_CLIENT', 'no BAT window connected to deliver Enter')
    }

    // Replace any existing pre-clear schedule or dismissed timeout state
    if (existing) {
      this.clearJobTimer(existing)
      this.jobs.delete(terminalId)
    }

    const countdownSeconds = overrideCountdownSeconds ?? config.countdownSeconds
    const countdownSource: TowerNewConversationCountdownSource = overrideCountdownSeconds !== undefined ? 'tower' : 'settings'
    const job: SwapJob = {
      terminalId,
      nowMode,
      idleMs: config.idleMinutes * 60_000,
      countdownSeconds,
      countdownSource,
      phase: 'waiting-turn',
      requestedAt: currentNow,
      initialSessionId: pm.getClaudeSessionId(terminalId),
      sessionIdBeforeClear: null,
      notifyHeld: false,
      userTypedSinceClear: false,
      awaitingStartSubmit: false,
      startSubmitSeen: false,
      sending: false,
      lastDraftInputAt: null,
      timer: null,
    }
    this.jobs.set(terminalId, job)

    if (pm.isAgentTurnActive(terminalId)) {
      this.deps.logger.log(`[tower-new-conv] scheduled terminal=${terminalId} now=${nowMode} phase=waiting-turn idleMin=${config.idleMinutes} countdownSec=${countdownSeconds} source=${countdownSource}`)
      this.mirror('scheduled', { terminalId, now: nowMode, phase: 'waiting-turn', idleMinutes: config.idleMinutes, countdownSeconds, countdownSource })
      return { ok: true, terminalId, now: nowMode, phase: 'waiting-turn' }
    }

    const nextPhase = this.advanceAfterTurn(job)
    this.deps.logger.log(`[tower-new-conv] scheduled terminal=${terminalId} now=${nowMode} phase=${nextPhase} idleMin=${config.idleMinutes} countdownSec=${countdownSeconds} source=${countdownSource}`)
    this.mirror('scheduled', { terminalId, now: nowMode, phase: nextPhase, idleMinutes: config.idleMinutes, countdownSeconds, countdownSource })
    return { ok: true, terminalId, now: nowMode, phase: nextPhase }
  }

  /** Renderer pull (`terminal:new-conversation-list`): active statuses for windows mounted mid-swap. */
  list(): TowerNewConversationStatusEvent[] {
    const out: TowerNewConversationStatusEvent[] = []
    for (const job of this.jobs.values()) {
      if (job.phase === 'waiting-turn' || job.phase === 'waiting-idle') continue
      out.push(this.statusOf(job))
    }
    return out
  }

  /** Renderer cancel (`terminal:new-conversation-cancel`). Returns true if something was cancelled/dismissed. */
  cancel(terminalId: string): boolean {
    const job = this.jobs.get(terminalId)
    if (!job) return false
    if (isPreClearPhase(job.phase)) {
      this.cancelJob(job, 'user-cancel')
      return true
    }
    if (job.phase === 'clear-timeout') {
      // Dismisses the timeout banner and stops watching for a late session change
      this.clearJobTimer(job)
      this.jobs.delete(terminalId)
      this.emitCleared(terminalId)
      this.deps.logger.log(`[tower-new-conv] dismissed terminal=${terminalId} (clear-timeout)`)
      return true
    }
    return false
  }

  /** Diagnostics / tests. */
  getPhase(terminalId: string): TowerNewConversationPhase | null {
    return this.jobs.get(terminalId)?.phase ?? null
  }

  // ── host events ──

  /**
   * User typed in tab `id` (called AFTER `notifyHold.onUserInput` so `hasDraft(id)` is already up to date).
   */
  onUserInput(id: string): void {
    const job = this.jobs.get(id)
    if (!job || this.disposed) return
    if (isPreClearPhase(job.phase)) {
      this.cancelJob(job, 'user-input')
      return
    }
    if (job.phase === 'clearing') {
      job.userTypedSinceClear = true
      job.lastDraftInputAt = this.now()
      return
    }
    if (job.phase === 'starting') {
      job.lastDraftInputAt = this.now()
      return
    }
    if (job.phase === 'clear-timeout') {
      // Review point #4: user typed during timeout → do NOT auto-start on a late session change
      job.userTypedSinceClear = true
      this.clearJobTimer(job)
      this.jobs.delete(id)
      this.emitCleared(id)
      this.deps.logger.log(`[tower-new-conv] late-clear watch ended terminal=${id} (user-input)`)
      return
    }
    if (job.phase === 'waiting-draft') {
      job.lastDraftInputAt = this.now()
      this.rescheduleDraftCheck(job)
    }
  }

  /**
   * Claude `user-prompt-submit` hook applied for tab `id` (called AFTER `notifyHold.onPromptSubmitted`).
   */
  onUserPromptSubmit(id: string): void {
    const job = this.jobs.get(id)
    if (!job || this.disposed) return
    if (isPreClearPhase(job.phase)) {
      // Any user-prompt-submit after request() is unambiguously a NEW turn (Worker notify, bg task wake, etc.)
      this.cancelJob(job, 'new-turn')
      return
    }
    if (job.awaitingStartSubmit) {
      // Review point #2: Claude confirmed receipt of `/control-tower`
      job.startSubmitSeen = true
      this.deps.logger.log(`[tower-new-conv] start command submitted terminal=${id} (user-prompt-submit)`)
      if (!job.sending) this.completeSwap(job)
      return
    }
    if (job.phase === 'waiting-draft') {
      this.rescheduleDraftCheck(job)
    }
  }

  /**
   * PTY `id`'s blocked state or turn activity (`isAgentTurnActive`) changed.
   */
  onBlockedChange(id: string): void {
    const job = this.jobs.get(id)
    if (!job || this.disposed) return
    const pm = this.deps.getPtyManager()
    if (!pm || !pm.isAlive(id)) return
    const active = pm.isAgentTurnActive(id)
    if (job.phase === 'waiting-turn') {
      if (!active) this.advanceAfterTurn(job)
      return
    }
    if (job.phase === 'waiting-idle' || job.phase === 'countdown') {
      if (active) this.cancelJob(job, 'new-turn')
      return
    }
    if (job.phase === 'waiting-draft') {
      this.rescheduleDraftCheck(job)
    }
  }

  /**
   * Claude `SessionStart` hook reported a (new) session id for tab `id`.
   */
  onClaudeSessionChange(id: string): void {
    const job = this.jobs.get(id)
    if (!job || this.disposed) return
    const pm = this.deps.getPtyManager()
    const currentSessionId = pm?.getClaudeSessionId(id) ?? null
    if (isPreClearPhase(job.phase)) {
      if (currentSessionId !== job.initialSessionId) {
        this.cancelJob(job, 'session-changed')
      }
      return
    }
    if (job.phase === 'clearing') {
      if (currentSessionId !== null && currentSessionId !== job.sessionIdBeforeClear) {
        this.clearJobTimer(job)
        this.deps.logger.log(`[tower-new-conv] clear confirmed terminal=${id} session=${currentSessionId.slice(0, 8)}`)
        this.mirror('clear-confirmed', { terminalId: id, late: false })
        this.scheduleStartAfterClear(job)
      }
      return
    }
    if (job.phase === 'clear-timeout') {
      // Review point #4: session id changed after the 30 s timeout while user did NOT type → send launch command!
      if (!job.userTypedSinceClear && currentSessionId !== null && currentSessionId !== job.sessionIdBeforeClear) {
        if (!this.readCurrentConfig().enabled || !pm || !pm.isAlive(id)) {
          this.jobs.delete(id)
          this.emitCleared(id)
          return
        }
        this.deps.logger.log(`[tower-new-conv] late clear confirmed terminal=${id} session=${currentSessionId.slice(0, 8)} — sending start command`)
        this.mirror('clear-confirmed', { terminalId: id, late: true })
        this.acquireSwapHold(job)
        this.scheduleStartAfterClear(job)
      }
    }
  }

  /**
   * Tab `id` declared `--set-role tower` (Tower is now running!).
   * Releases any held Worker notifications kept after a start failure (Review point #2).
   */
  onTowerRoleDeclared(id: string): void {
    const job = this.jobs.get(id)
    if (!job || this.disposed) return
    if (job.phase === 'failed' && job.notifyHeld) {
      this.deps.logger.log(`[tower-new-conv] tower started manually terminal=${id} — releasing held notifications`)
      this.releaseSwapHold(job)
      this.clearJobTimer(job)
      this.jobs.delete(id)
      this.emitCleared(id)
      return
    }
    if (job.awaitingStartSubmit) {
      this.deps.logger.log(`[tower-new-conv] tower role declared terminal=${id} — completing swap`)
      job.startSubmitSeen = true
      if (!job.sending) this.completeSwap(job)
    }
  }

  onPtyExit(id: string): void {
    const job = this.jobs.get(id)
    if (job) {
      this.clearJobTimer(job)
      this.releaseSwapHold(job)
      this.jobs.delete(id)
      this.emitCleared(id)
      this.deps.logger.log(`[tower-new-conv] cancelled terminal=${id} reason=pty-exit`)
    }
    this.lastCompletedAt.delete(id)
  }

  onServerRecovery(): void {
    for (const [id, job] of [...this.jobs.entries()]) {
      this.clearJobTimer(job)
      this.releaseSwapHold(job)
      this.jobs.delete(id)
      this.emitCleared(id)
      this.deps.logger.log(`[tower-new-conv] cancelled terminal=${id} reason=server-recovery`)
    }
    this.lastCompletedAt.clear()
  }

  dispose(): void {
    this.disposed = true
    for (const job of this.jobs.values()) {
      this.clearJobTimer(job)
      this.releaseSwapHold(job)
    }
    this.jobs.clear()
    this.lastCompletedAt.clear()
  }

  // ── internal transitions ──

  private advanceAfterTurn(job: SwapJob): 'waiting-idle' | 'countdown' {
    if (job.nowMode) {
      this.enterCountdown(job)
      return 'countdown'
    }
    const pm = this.deps.getPtyManager()
    const lastInput = pm?.getLastUserInputAt(job.terminalId) ?? null
    const createdAt = pm?.getCreatedAt?.(job.terminalId) ?? null
    const idleAnchor = lastInput ?? createdAt ?? job.requestedAt
    const elapsed = this.now() - idleAnchor
    const remaining = job.idleMs - elapsed
    if (remaining <= 0) {
      this.enterCountdown(job)
      return 'countdown'
    }
    job.phase = 'waiting-idle'
    this.deps.logger.log(`[tower-new-conv] waiting-idle terminal=${job.terminalId} remainingMs=${remaining}`)
    this.armTimer(job, remaining, () => {
      if (this.jobs.get(job.terminalId) !== job || job.phase !== 'waiting-idle') return
      this.enterCountdown(job)
    })
    return 'waiting-idle'
  }

  private enterCountdown(job: SwapJob): void {
    const pm = this.deps.getPtyManager()
    if (!pm || !pm.isAlive(job.terminalId)) {
      this.cancelJob(job, 'pty-not-found')
      return
    }
    if (pm.isAgentTurnActive(job.terminalId)) {
      this.cancelJob(job, 'new-turn')
      return
    }
    const countdownMs = job.countdownSeconds * 1_000
    job.phase = 'countdown'
    job.deadlineAt = this.now() + countdownMs
    this.deps.logger.log(`[tower-new-conv] countdown terminal=${job.terminalId} ms=${countdownMs} source=${job.countdownSource}`)
    this.emitStatus(job)
    this.armTimer(job, countdownMs, () => {
      if (this.jobs.get(job.terminalId) !== job || job.phase !== 'countdown') return
      void this.beginClear(job)
    })
  }

  private async beginClear(job: SwapJob): Promise<void> {
    const id = job.terminalId
    if (this.disposed || this.jobs.get(id) !== job) return
    if (!this.readCurrentConfig().enabled) {
      this.cancelJob(job, 'settings-disabled')
      return
    }
    const pm = this.deps.getPtyManager()
    const nh = this.deps.getNotifyHold()
    if (!pm || !nh || !pm.isAlive(id)) {
      this.cancelJob(job, 'pty-not-found')
      return
    }
    const eligibility = checkTowerNewConvEligibility(pm, id)
    if (!eligibility.ok) {
      this.cancelJob(job, `ineligible:${eligibility.reason}`)
      return
    }
    if (pm.isAgentTurnActive(id)) {
      this.cancelJob(job, 'new-turn')
      return
    }
    if (pm.getBlockedState(id) !== null || pm.hasOpenQuestionMenu?.(id) === true || nh.hasDraft(id)) {
      this.cancelJob(job, 'prompt-or-draft')
      return
    }
    // Review point #3: must have 5 consecutive seconds of no PTY output right before `/clear`; otherwise cancel.
    const lastOutput = pm.getLastOutputAt(id)
    if (lastOutput !== null && this.now() - lastOutput < TOWER_NEW_CONV_OUTPUT_QUIET_MS) {
      this.cancelJob(job, `output-active(${this.now() - lastOutput}ms)`)
      return
    }
    if (this.deps.canDeliver && !this.deps.canDeliver()) {
      this.deps.logger.log(`[tower-new-conv] stopped terminal=${id} reason=no-client (before /clear)`)
      this.mirror('stopped', { terminalId: id, reason: 'no-client', stage: 'before-clear' })
      job.phase = 'failed'
      job.failReason = 'no-client'
      job.deadlineAt = undefined
      this.emitStatus(job)
      return
    }

    job.phase = 'clearing'
    job.deadlineAt = undefined
    job.sessionIdBeforeClear = pm.getClaudeSessionId(id)
    job.userTypedSinceClear = false
    this.acquireSwapHold(job)
    this.emitStatus(job)
    this.deps.logger.log(`[tower-new-conv] sending /clear terminal=${id} sessionBefore=${job.sessionIdBeforeClear?.slice(0, 8) ?? 'null'}`)
    this.mirror('sending-clear', { terminalId: id })

    job.sending = true
    const clearResult = await nh.sendSystemLine(id, TOWER_CLEAR_COMMAND, {
      source: 'new-conversation',
      reason: 'new-conversation-clear',
    })
    job.sending = false

    if (this.disposed || this.jobs.get(id) !== job) return
    if (!clearResult.ok) {
      this.deps.logger.log(`[tower-new-conv] /clear failed terminal=${id} reason=${clearResult.reason}`)
      this.mirror('clear-failed', { terminalId: id, reason: clearResult.reason })
      this.releaseSwapHold(job)
      if (clearResult.reason === 'pty-not-found') {
        this.jobs.delete(id)
        this.emitCleared(id)
        return
      }
      job.phase = 'failed'
      job.failReason = clearResult.reason === 'no-receiver' ? 'no-client' : 'start-failed'
      this.emitStatus(job)
      return
    }

    // Session id may already have changed while awaiting Enter close!
    const afterNow = pm.getClaudeSessionId(id)
    if (afterNow !== null && afterNow !== job.sessionIdBeforeClear) {
      this.deps.logger.log(`[tower-new-conv] clear confirmed immediately terminal=${id} session=${afterNow.slice(0, 8)}`)
      this.mirror('clear-confirmed', { terminalId: id, late: false })
      this.scheduleStartAfterClear(job)
      return
    }

    // Wait up to 30 s for SessionStart with a new session id
    this.armTimer(job, TOWER_NEW_CONV_CLEAR_TIMEOUT_MS, () => {
      if (this.jobs.get(id) !== job || job.phase !== 'clearing') return
      this.deps.logger.log(`[tower-new-conv] clear timeout terminal=${id} after=${TOWER_NEW_CONV_CLEAR_TIMEOUT_MS}ms`)
      this.mirror('clear-timeout', { terminalId: id })
      this.releaseSwapHold(job)
      if (job.userTypedSinceClear) {
        // User already typed while waiting — notify once and do not watch for late clear
        job.phase = 'failed'
        job.failReason = 'clear-timeout'
        this.emitStatus(job)
        return
      }
      job.phase = 'clear-timeout'
      job.failReason = 'clear-timeout'
      this.emitStatus(job)
    })
  }

  /** Brief settle delay after `SessionStart` before attempting to send the Tower launch command. */
  private scheduleStartAfterClear(job: SwapJob): void {
    const id = job.terminalId
    job.phase = 'starting'
    job.failReason = undefined
    this.emitStatus(job)
    this.armTimer(job, TOWER_NEW_CONV_POST_CLEAR_DELAY_MS, () => {
      if (this.jobs.get(id) !== job || job.phase !== 'starting') return
      void this.trySendStartCommand(job)
    })
  }

  /**
   * Review point #1: if the input box has a draft (or prompt/menu/turn active), wait in `waiting-draft`
   * while keeping Worker notifications held, until the draft clears and 1 s passes quietly.
   * Review point #2: if sending fails after `/clear` succeeded, keep `swapHold` active and notify user.
   */
  private async trySendStartCommand(job: SwapJob): Promise<void> {
    const id = job.terminalId
    if (this.disposed || this.jobs.get(id) !== job) return
    const pm = this.deps.getPtyManager()
    const nh = this.deps.getNotifyHold()
    if (!pm || !nh || !pm.isAlive(id)) {
      this.onPtyExit(id)
      return
    }

    if (this.needsDraftWait(pm, nh, job)) {
      this.enterWaitingDraft(job)
      return
    }

    if (this.deps.canDeliver && !this.deps.canDeliver()) {
      this.failAfterClear(job, 'no-client', 'no BAT window connected for Tower launch command')
      return
    }

    job.phase = 'starting'
    job.failReason = undefined
    job.awaitingStartSubmit = true
    job.startSubmitSeen = false
    this.emitStatus(job)
    this.deps.logger.log(`[tower-new-conv] sending start command terminal=${id}`)
    this.mirror('sending-start', { terminalId: id })

    job.sending = true
    const startResult = await nh.sendSystemLine(id, TOWER_START_COMMAND, {
      source: 'new-conversation',
      reason: 'new-conversation-start',
    })
    job.sending = false

    if (this.disposed || this.jobs.get(id) !== job) return
    if (!startResult.ok) {
      job.awaitingStartSubmit = false
      if (startResult.reason === 'draft' || startResult.reason === 'prompt') {
        // User started typing or a prompt opened right before send — wait cleanly instead of failing
        this.enterWaitingDraft(job)
        return
      }
      if (startResult.reason === 'pty-not-found') {
        this.onPtyExit(id)
        return
      }
      const failReason: TowerNewConversationFailReason = startResult.reason === 'no-receiver' ? 'no-client' : 'start-failed'
      this.failAfterClear(job, failReason, `sendSystemLine failed: ${startResult.reason}`)
      return
    }

    // If `onUserPromptSubmit` already arrived while awaiting Enter close, complete immediately!
    if (job.startSubmitSeen) {
      this.completeSwap(job)
      return
    }

    // Review point #2: wait for `onUserPromptSubmit` (or `onTowerRoleDeclared`) before releasing Worker notifications
    this.armTimer(job, TOWER_NEW_CONV_START_CONFIRM_TIMEOUT_MS, () => {
      if (this.jobs.get(id) !== job || !job.awaitingStartSubmit) return
      job.awaitingStartSubmit = false
      this.failAfterClear(job, 'start-failed', `no user-prompt-submit confirmation within ${TOWER_NEW_CONV_START_CONFIRM_TIMEOUT_MS}ms`)
    })
  }

  private needsDraftWait(pm: TowerNewConvPtyManager, nh: TowerNewConvNotifyHold, job: SwapJob): boolean {
    const id = job.terminalId
    if (nh.hasDraft(id)) return true
    if (pm.getBlockedState(id) !== null || pm.hasOpenQuestionMenu?.(id) === true) return true
    if (pm.isAgentTurnActive(id)) return true
    if (job.lastDraftInputAt !== null && this.now() - job.lastDraftInputAt < TOWER_NEW_CONV_DRAFT_QUIET_MS) return true
    return false
  }

  private enterWaitingDraft(job: SwapJob): void {
    const id = job.terminalId
    const wasWaiting = job.phase === 'waiting-draft'
    job.phase = 'waiting-draft'
    job.failReason = undefined
    this.acquireSwapHold(job)
    if (!wasWaiting) {
      this.deps.logger.log(`[tower-new-conv] waiting-draft terminal=${id} (holding Worker notifications until draft clears)`)
      this.mirror('waiting-draft', { terminalId: id })
      this.emitStatus(job)
    }
    this.rescheduleDraftCheck(job)
  }

  private rescheduleDraftCheck(job: SwapJob): void {
    const id = job.terminalId
    if (job.phase !== 'waiting-draft' || this.disposed) return
    this.clearJobTimer(job)
    const pm = this.deps.getPtyManager()
    const nh = this.deps.getNotifyHold()
    if (!pm || !nh || !pm.isAlive(id)) return
    if (nh.hasDraft(id) || pm.getBlockedState(id) !== null || pm.hasOpenQuestionMenu?.(id) === true || pm.isAgentTurnActive(id)) {
      return // wait for next onUserInput / onUserPromptSubmit / onBlockedChange
    }
    const sinceInput = job.lastDraftInputAt !== null ? this.now() - job.lastDraftInputAt : TOWER_NEW_CONV_DRAFT_QUIET_MS
    const delay = Math.max(0, TOWER_NEW_CONV_DRAFT_QUIET_MS - sinceInput)
    this.armTimer(job, delay, () => {
      if (this.jobs.get(id) !== job || job.phase !== 'waiting-draft') return
      void this.trySendStartCommand(job)
    })
  }

  /** Review point #2: `/clear` succeeded but launch command failed — KEEP `swapHold` active and notify user. */
  private failAfterClear(job: SwapJob, reason: TowerNewConversationFailReason, detail: string): void {
    const id = job.terminalId
    this.clearJobTimer(job)
    job.phase = 'failed'
    job.failReason = reason
    this.acquireSwapHold(job)
    this.deps.logger.log(`[tower-new-conv] start failed after /clear terminal=${id} reason=${reason} (${detail}); Worker notifications remain held`)
    this.mirror('start-failed', { terminalId: id, reason, notifyHeld: true })
    this.emitStatus(job)
  }

  private completeSwap(job: SwapJob): void {
    const id = job.terminalId
    this.clearJobTimer(job)
    job.awaitingStartSubmit = false
    this.lastCompletedAt.set(id, this.now())
    this.jobs.delete(id)
    this.releaseSwapHold(job)
    this.emitCleared(id)
    this.deps.logger.log(`[tower-new-conv] completed terminal=${id} now=${job.nowMode}`)
    this.mirror('completed', { terminalId: id, now: job.nowMode })
  }

  private cancelJob(job: SwapJob, reason: string): void {
    const id = job.terminalId
    this.clearJobTimer(job)
    this.releaseSwapHold(job)
    this.jobs.delete(id)
    this.emitCleared(id)
    this.deps.logger.log(`[tower-new-conv] cancelled terminal=${id} phase=${job.phase} reason=${reason}`)
    this.mirror('cancelled', { terminalId: id, phase: job.phase, reason })
  }

  private acquireSwapHold(job: SwapJob): void {
    job.notifyHeld = true
    this.deps.getNotifyHold()?.setSwapHold(job.terminalId, true)
  }

  private releaseSwapHold(job: SwapJob): void {
    if (!job.notifyHeld) return
    job.notifyHeld = false
    this.deps.getNotifyHold()?.setSwapHold(job.terminalId, false)
  }

  private statusOf(job: SwapJob): TowerNewConversationStatusEvent {
    return {
      terminalId: job.terminalId,
      phase: job.phase,
      ...(job.deadlineAt !== undefined ? { deadlineAt: job.deadlineAt } : {}),
      ...(job.phase === 'countdown' ? { countdownSeconds: job.countdownSeconds, countdownSource: job.countdownSource } : {}),
      nowMode: job.nowMode,
      ...(job.failReason !== undefined ? { failReason: job.failReason } : {}),
      ...(job.notifyHeld ? { notifyHeld: true } : {}),
    }
  }

  private emitStatus(job: SwapJob): void {
    try {
      this.deps.emit(TOWER_NEW_CONV_STATUS_CHANNEL, this.statusOf(job))
    } catch { /* window closing */ }
  }

  private emitCleared(terminalId: string): void {
    try {
      this.deps.emit(TOWER_NEW_CONV_STATUS_CHANNEL, { terminalId, phase: null })
    } catch { /* window closing */ }
  }

  private mirror(action: string, payload: Record<string, unknown>): void {
    try {
      this.deps.mirrorToBatScripts?.('tower-new-conversation', { action, ...payload })
    } catch { /* logging only */ }
  }

  private armTimer(job: SwapJob, ms: number, fn: () => void): void {
    this.clearJobTimer(job)
    const handle = this.setTimer(() => {
      if (job.timer === handle) job.timer = null
      fn()
    }, Math.max(0, ms))
    job.timer = handle
  }

  private clearJobTimer(job: SwapJob): void {
    if (job.timer !== null && job.timer !== undefined) {
      this.clearTimer(job.timer)
      job.timer = null
    }
  }

  private setTimer(fn: () => void, ms: number): unknown {
    if (this.deps.setTimer) return this.deps.setTimer(fn, ms)
    const handle = setTimeout(fn, ms)
    ;(handle as { unref?: () => void }).unref?.()
    return handle
  }

  private clearTimer(handle: unknown): void {
    if (this.deps.clearTimer) this.deps.clearTimer(handle)
    else clearTimeout(handle as ReturnType<typeof setTimeout>)
  }
}

// ─── Handler registration (Electron main & headless bat-server share this) ───

type RegisterHandler = (channel: string, handler: (ctx: HandlerContext, ...args: unknown[]) => unknown) => void

export function registerTowerNewConversationHandlers(opts: {
  registerHandler: RegisterHandler
  getController: () => Pick<TowerNewConversationController, 'request' | 'list' | 'cancel'> | null
  logger: { log(message: string): void }
}): void {
  // Literal channel names: scanned by proxied-channels-binding.test.ts (BUG-095 guard)
  opts.registerHandler('terminal:new-conversation', (ctx: HandlerContext, raw?: unknown): TowerNewConversationRequestResult => {
    const callerId = ctx?.helper?.terminalId
    if (!callerId || ctx.helper?.role !== 'tower') {
      opts.logger.log(`[tower-new-conv] terminal:new-conversation refused: missing tower helper capability`)
      return { ok: false, code: 'UNSUPPORTED', detail: 'only a Tower helper may request a new conversation' }
    }
    const args = raw === undefined || raw === null
      ? {}
      : typeof raw === 'object' && !Array.isArray(raw)
        ? raw as Record<string, unknown>
        : null
    if (!args) return { ok: false, code: 'INVALID_ARGS', detail: 'invalid request payload' }
    for (const key of Object.keys(args)) {
      if (key !== 'now' && key !== 'countdownSeconds') return { ok: false, code: 'INVALID_ARGS', detail: `unknown option: ${key}` }
    }
    if (args.now !== undefined && typeof args.now !== 'boolean') {
      return { ok: false, code: 'INVALID_ARGS', detail: 'now must be a boolean' }
    }
    let countdownSeconds: number | undefined
    if (args.countdownSeconds !== undefined) {
      const check = validateTowerNewConvCountdownSeconds(args.countdownSeconds)
      if (!check.ok) return { ok: false, code: 'INVALID_ARGS', detail: check.detail }
      countdownSeconds = check.value
    }
    const controller = opts.getController()
    if (!controller) return { ok: false, code: 'NOT_FOUND', detail: 'controller unavailable' }
    return controller.request(callerId, {
      now: args.now === true,
      ...(countdownSeconds !== undefined ? { countdownSeconds } : {}),
    })
  })

  opts.registerHandler('terminal:new-conversation-list', (ctx: HandlerContext): TowerNewConversationStatusEvent[] => {
    if (ctx?.helper) {
      opts.logger.log(`[tower-new-conv] terminal:new-conversation-list refused: helper capability terminal=${ctx.helper.terminalId}`)
      return []
    }
    return opts.getController()?.list() ?? []
  })

  opts.registerHandler('terminal:new-conversation-cancel', (ctx: HandlerContext, terminalId?: unknown): boolean => {
    if (ctx?.helper) {
      opts.logger.log(`[tower-new-conv] terminal:new-conversation-cancel refused: helper capability terminal=${ctx.helper.terminalId}`)
      return false
    }
    if (typeof terminalId !== 'string' || !terminalId) return false
    return opts.getController()?.cancel(terminalId) ?? false
  })
}

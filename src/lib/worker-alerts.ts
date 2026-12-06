/**
 * Worker alerts: a sound and / or a system notification when a Worker needs someone (A, `question`),
 * a work order is done (B, `complete`) or the Tower ends a turn (C, `towerReply`). Settings →
 * Notifications → Worker alerts; every part is off by default (no sound, no notification), so nothing
 * changes until the user turns it on.
 *
 *   alert      when                                                        signal
 *   question   a Worker asks its Tower (?) or waits for the user's answer  attention: `tower` / pending
 *              in its own tab (⚠️ question / elicitation / input — not a   questions / hook reason; old CT
 *              permission prompt)                                          `T#### 提問` notify
 *   complete   B.1 (Tower not yolo): a Worker reports to its Tower         `terminal:notified` report
 *              B.2 (Tower yolo): the Tower's next turn that starts after   report arms the Tower; its
 *              the report has ended (it handled / verified the report)     attention `busy` true → false
 *   towerReply C: a Tower tab ends any turn (it answered the user, or        Tower attention `busy`
 *              dispatched and now waits) — not the turn end that fires B.2   true → false
 *
 * A Tower tab = `WorkerAlertTab.tower` (the caller: "以塔台開啟 Claude" or some tab's
 * `towerTerminalId`), a `terminal:role-changed` tower (`markTower`), or a Worker notify target.
 * Yolo comes from main (`terminal:notified` `towerYolo`, electron/handlers/terminal.ts
 * `notifyTowerYolo`); an older BAT / server without it = B.1. B.2 goes by the order this window
 * received the events, never by comparing main's / a remote host's clock (as T0694). A Tower without
 * turn signals (`blockedDetection: none`) never ends a turn here: its arm expires after
 * `WORKER_ALERT_ARM_TTL_MS` (`expired` is returned so the caller can log it).
 * The same kind within `WORKER_ALERT_COALESCE_MS` is one alert (several Workers reporting at once).
 * 🔴 Alerts carry ids and the work order only — never a report message or question text (D155).
 *
 * Pure: no DOM / electron import. App.tsx feeds it; src/lib/alert-sound.ts plays / notifies.
 */
import { isHookReason, workerNotifyKind, type TerminalAttentionEvent } from './terminal-attention'

export type WorkerAlertKind = 'question' | 'complete' | 'towerReply'
export const WORKER_ALERT_KINDS: readonly WorkerAlertKind[] = ['question', 'complete', 'towerReply']

export type WorkerAlertSound = 'off' | 'chime' | 'ding' | 'custom'
export const WORKER_ALERT_SOUNDS: readonly WorkerAlertSound[] = ['off', 'chime', 'ding', 'custom']

/** Custom sound files: extensions the picker offers and main reads (electron/worker-alert-sound.ts). */
export const WORKER_ALERT_SOUND_EXTENSIONS: readonly string[] = ['wav', 'mp3', 'ogg', 'm4a']

export interface WorkerAlertConfig {
  sound: WorkerAlertSound
  /** Absolute path of the `custom` sound file (local to this BAT). */
  customSoundPath?: string
  /** 0–100. */
  volume: number
  systemNotification: boolean
}

export interface WorkerAlertSettings {
  question: WorkerAlertConfig
  complete: WorkerAlertConfig
  towerReply: WorkerAlertConfig
  /** Alert while a BAT window has focus too (default: only in the background). */
  alsoWhenFocused: boolean
}

export const DEFAULT_WORKER_ALERT_VOLUME = 70

function normalizeConfig(raw: unknown): WorkerAlertConfig {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>
  const sound = WORKER_ALERT_SOUNDS.includes(r.sound as WorkerAlertSound) ? r.sound as WorkerAlertSound : 'off'
  const path = typeof r.customSoundPath === 'string' && r.customSoundPath.trim() !== '' ? r.customSoundPath : undefined
  const volume = typeof r.volume === 'number' && Number.isFinite(r.volume)
    ? Math.min(100, Math.max(0, Math.round(r.volume)))
    : DEFAULT_WORKER_ALERT_VOLUME
  return {
    sound,
    ...(path ? { customSoundPath: path } : {}),
    volume,
    systemNotification: r.systemNotification === true,
  }
}

/** The only reader of `settings.workerAlerts` (renderer and main). Anything malformed → off. */
export function normalizeWorkerAlertSettings(raw: unknown): WorkerAlertSettings {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>
  return {
    question: normalizeConfig(r.question),
    complete: normalizeConfig(r.complete),
    towerReply: normalizeConfig(r.towerReply),
    alsoWhenFocused: r.alsoWhenFocused === true,
  }
}

/** Whether the alert would do anything (`custom` without a file plays nothing). */
export function isWorkerAlertConfigActive(config: WorkerAlertConfig): boolean {
  return config.systemNotification || hasWorkerAlertSound(config)
}

export function hasWorkerAlertSound(config: WorkerAlertConfig): boolean {
  if (config.sound === 'off') return false
  return config.sound !== 'custom' || !!config.customSoundPath
}

export interface WorkerAlert {
  kind: WorkerAlertKind
  /** `complete` only: B.1 (`ask`) or B.2 (`yolo`). */
  mode?: 'ask' | 'yolo'
  /** The Worker tab (question / B.1) or the Tower tab (B.2 / towerReply). */
  tabId: string
  towerId: string
  /** The work order(s) the alert is about, when known. */
  workorders: string[]
}

/** The tab fields the tracker reads. */
export interface WorkerAlertTab {
  id: string
  towerTerminalId?: string
  workorder?: string
  /** The caller knows this tab is a Tower (launched as one, or some tab's `towerTerminalId`). */
  tower?: boolean
}

export interface WorkerAlertNotifyInfo {
  targetId: string
  message?: unknown
  source?: unknown
  questionId?: unknown
  towerYolo?: unknown
}

export const WORKER_ALERT_COALESCE_MS = 2000
/** B.2: a report arms its yolo Tower this long; a Tower without turn signals never fires. */
export const WORKER_ALERT_ARM_TTL_MS = 30 * 60 * 1000

/** A Worker waits for its Tower or for the user's answer (not a permission prompt). */
export function isWorkerWaitingAttention(event: TerminalAttentionEvent | null | undefined): boolean {
  if (!event) return false
  if (event.blockedReason === 'tower' || event.pendingQuestions > 0) return true
  return isHookReason(event.blockedReason) && event.blockedReason !== 'permission'
}

interface Arm {
  armedAt: number
  turnStarted: boolean
  workorders: string[]
}

export interface WorkerAlertTrackerOptions {
  now?: () => number
}

export class WorkerAlertTracker {
  private readonly now: () => number
  /** Tab id → its last attention this tracker saw (null = empty). */
  private readonly attention = new Map<string, TerminalAttentionEvent>()
  /** B.2: Tower id → waiting for its next turn to start and end. */
  private readonly arms = new Map<string, Arm>()
  private readonly lastFired = new Map<WorkerAlertKind, number>()
  /** Tabs known as Towers from events (`terminal:role-changed`, Worker notify targets). */
  private readonly towers = new Set<string>()

  constructor(opts: WorkerAlertTrackerOptions = {}) {
    this.now = opts.now ?? (() => Date.now())
  }

  /** A `terminal:attention-changed` for `event.id`; `tab` = that tab in this window (if any). */
  onAttention(event: TerminalAttentionEvent, tab: WorkerAlertTab | undefined): { alerts: WorkerAlert[]; expired: string[] } {
    const expired = this.pruneArms()
    const prev = this.attention.get(event.id) ?? null
    this.attention.set(event.id, event)
    const alerts: WorkerAlert[] = []

    if (tab?.towerTerminalId && !isWorkerWaitingAttention(prev) && isWorkerWaitingAttention(event)) {
      this.push(alerts, { kind: 'question', tabId: tab.id, towerId: tab.towerTerminalId, workorders: tab.workorder ? [tab.workorder] : [] })
    }

    const wasBusy = prev?.busy === true
    const busy = event.busy === true
    const turnEnded = wasBusy && !busy
    let verified = false
    const arm = this.arms.get(event.id)
    if (arm) {
      if (!wasBusy && busy) arm.turnStarted = true
      else if (turnEnded && arm.turnStarted) {
        this.arms.delete(event.id)
        verified = true
        this.push(alerts, { kind: 'complete', mode: 'yolo', tabId: event.id, towerId: event.id, workorders: arm.workorders })
      }
    }
    if (turnEnded && !verified && tab && (tab.tower === true || this.towers.has(event.id))) {
      this.push(alerts, { kind: 'towerReply', tabId: event.id, towerId: event.id, workorders: [] })
    }
    return { alerts, expired }
  }

  /** The tab's PTY ended: forget its state; a Tower that ends while armed never fires. */
  onExit(id: string): void {
    this.attention.delete(id)
    this.arms.delete(id)
    this.towers.delete(id)
  }

  /** `terminal:role-changed` declared `id` a Tower. */
  markTower(id: string): void {
    this.towers.add(id)
  }

  /**
   * A `terminal:notified`. `workers` = this window's Worker tabs it is from (`findReportingWorkers`);
   * none → not a Worker notify this window shows, nothing happens.
   */
  onNotify(info: WorkerAlertNotifyInfo, workers: readonly WorkerAlertTab[]): { alerts: WorkerAlert[]; armed: boolean } {
    this.pruneArms()
    if (workers.length === 0) return { alerts: [], armed: false }
    this.towers.add(info.targetId)
    const kind = workerNotifyKind(info)
    const workorders = [...new Set(workers.map(w => w.workorder).filter((w): w is string => !!w))]
    const alerts: WorkerAlert[] = []
    // `ask` (structured question): the attention change that follows is the alert
    if (kind === 'ask') return { alerts, armed: false }
    if (kind === 'question') {
      this.push(alerts, { kind: 'question', tabId: workers[0].id, towerId: info.targetId, workorders })
      return { alerts, armed: false }
    }
    if (info.towerYolo === true) {
      const arm = this.arms.get(info.targetId)
      if (arm) arm.workorders = [...new Set([...arm.workorders, ...workorders])]
      else this.arms.set(info.targetId, { armedAt: this.now(), turnStarted: false, workorders })
      return { alerts, armed: true }
    }
    this.push(alerts, { kind: 'complete', mode: 'ask', tabId: workers[0].id, towerId: info.targetId, workorders })
    return { alerts, armed: false }
  }

  private push(alerts: WorkerAlert[], alert: WorkerAlert): void {
    const now = this.now()
    const last = this.lastFired.get(alert.kind)
    if (last !== undefined && now - last < WORKER_ALERT_COALESCE_MS) return
    this.lastFired.set(alert.kind, now)
    alerts.push(alert)
  }

  private pruneArms(): string[] {
    const now = this.now()
    const expired: string[] = []
    for (const [id, arm] of this.arms) {
      if (now - arm.armedAt >= WORKER_ALERT_ARM_TTL_MS) {
        this.arms.delete(id)
        expired.push(id)
      }
    }
    return expired
  }
}

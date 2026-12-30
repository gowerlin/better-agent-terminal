/**
 * T1198 / BUG-290: the tab events main sent that no renderer has acted on yet, sent again to a window once it
 * is ready.
 *
 * A helper dispatch (`createWithCommand`, electron/terminal-command-handlers.ts) tells the windows about its
 * new tab with `terminal:created-externally`; `--close-worker` (`WorkerCloseScheduler`, electron/close-worker.ts)
 * asks them to close one with `terminal:close-requested`. Both need a renderer to act (add the tab to the store
 * and save it / close the tab). A renderer that hangs, crashes or reloads (T1196's「重新載入視窗」) drops what
 * was queued for it: the Worker's PTY kept running with no tab and no saved entry, and the tab to close stayed.
 *
 * What this module keeps, in the order main sent it:
 *   - `created`: the payload of a `terminal:created-externally`, until the tab is in a saved window entry
 *     (`confirmSaved`, called after every `workspace:save` — a detached window's too) or its PTY ends.
 *     Saved, not merely "added": a renderer that added the tab and then hung before its save would lose it again.
 *   - `close`: a `terminal:close-requested { id }`, until the PTY ends (closing the tab kills it).
 * `takeResend` drops what is already settled (saved, PTY gone) and returns the rest in that order; main sends
 * each one to the window that asked, as the same event (its existing listener applies it). The renderer side is
 * idempotent already: `addExternalTerminal` skips an id it holds; a close for a tab this window does not hold
 * is ignored (`ownsTerminalForCloseRequest`). A created + close of the same id are sent created first.
 *
 * 🔴 Only these two events of these two paths. Main keeps nothing else; nothing is written to disk (BAT
 * reopening is out of this module). The normal path is unchanged: the event goes out as before, the entry
 * is dropped by the first save that holds the tab, and a window that becomes ready finds nothing to resend.
 * 🔴 Logs `[pending-tab-events] …` with a terminal id's first 8 characters, a work order id and counts only —
 * never the command, env or a token (the payload is kept in memory for the resend only).
 *
 * 🔴 No `electron` import (unit-tested without Electron); main only wires it (electron/main.ts).
 */

export const CREATED_EXTERNALLY_CHANNEL = 'terminal:created-externally'
/** = `CLOSE_REQUESTED_CHANNEL` (electron/close-worker.ts); literal here so this module imports nothing. */
export const CLOSE_REQUESTED_EVENT_CHANNEL = 'terminal:close-requested'
/** At most this many entries are kept; the oldest goes first (logged). */
export const PENDING_TAB_EVENTS_MAX = 64

export type PendingTabEventKind = 'created' | 'close'

export interface PendingTabEvent {
  kind: PendingTabEventKind
  id: string
  /** The event's channel (`terminal:created-externally` / `terminal:close-requested`). */
  channel: string
  /** The payload as main sent it the first time. */
  payload: unknown
  workorder?: string
  seq: number
}

export interface PendingTabEventsOptions {
  log?: (line: string) => void
  max?: number
}

export interface ResendChecks {
  /** The tab is in a saved window entry (its window will restore it). */
  isSaved(id: string): boolean
  /** The PTY is still running. */
  isAlive(id: string): boolean
}

export interface ResendResult {
  created: number
  close: number
}

const ID_LOG_LENGTH = 8

function shortId(id: string): string {
  return id.slice(0, ID_LOG_LENGTH)
}

function workorderOf(payload: unknown): string | undefined {
  const value = (payload as { workorder?: unknown } | null)?.workorder
  return typeof value === 'string' && /^[A-Za-z0-9._-]{1,64}$/.test(value) ? value : undefined
}

function idOf(payload: unknown): string | null {
  const value = (payload as { id?: unknown } | null)?.id
  return typeof value === 'string' && value ? value : null
}

export class PendingTabEvents {
  private readonly entries: PendingTabEvent[] = []
  private nextSeq = 1
  private readonly max: number

  constructor(private readonly opts: PendingTabEventsOptions = {}) {
    this.max = Math.max(1, Math.floor(opts.max ?? PENDING_TAB_EVENTS_MAX))
  }

  private log(line: string): void {
    try { this.opts.log?.(`[pending-tab-events] ${line}`) } catch { /* no logger */ }
  }

  private describe(entry: PendingTabEvent): string {
    return `${entry.kind} id=${shortId(entry.id)}${entry.workorder ? ` workorder=${entry.workorder}` : ''}`
  }

  private add(kind: PendingTabEventKind, id: string, channel: string, payload: unknown, workorder?: string): void {
    // a newer event of the same kind for the same id replaces the older one (keeps the latest payload, new place)
    const existing = this.entries.findIndex(e => e.kind === kind && e.id === id)
    if (existing >= 0) this.entries.splice(existing, 1)
    this.entries.push({ kind, id, channel, payload, ...(workorder ? { workorder } : {}), seq: this.nextSeq++ })
    while (this.entries.length > this.max) {
      const dropped = this.entries.shift()!
      this.log(`dropped ${this.describe(dropped)} reason=limit`)
    }
  }

  /** Main sent `terminal:created-externally` with this payload. Ignored without a string `id`. */
  recordCreated(payload: unknown): void {
    const id = idOf(payload)
    if (!id) return
    this.add('created', id, CREATED_EXTERNALLY_CHANNEL, payload, workorderOf(payload))
  }

  /** Main sent `terminal:close-requested { id }` for this tab. */
  recordCloseRequested(id: string, workorder?: string): void {
    if (typeof id !== 'string' || !id) return
    this.add('close', id, CLOSE_REQUESTED_EVENT_CHANNEL, { id }, workorder && /^[A-Za-z0-9._-]{1,64}$/.test(workorder) ? workorder : undefined)
  }

  /** Whether any `created` entry waits (main computes the saved tabs only then). */
  hasCreated(): boolean {
    return this.entries.some(e => e.kind === 'created')
  }

  /** After a save: the `created` entries whose tab is now saved are settled. Returns how many. */
  confirmSaved(isSaved: (id: string) => boolean): number {
    let confirmed = 0
    for (let i = this.entries.length - 1; i >= 0; i--) {
      const entry = this.entries[i]
      if (entry.kind !== 'created') continue
      let saved = false
      try { saved = isSaved(entry.id) } catch { saved = false }
      if (!saved) continue
      this.entries.splice(i, 1)
      confirmed += 1
      this.log(`confirmed ${this.describe(entry)} by=saved`)
    }
    return confirmed
  }

  /** The PTY ended (kill / exit): every entry of it is settled (a close request did its job; a tab of a gone PTY is not re-added). */
  terminalEnded(id: string): number {
    let removed = 0
    for (let i = this.entries.length - 1; i >= 0; i--) {
      const entry = this.entries[i]
      if (entry.id !== id) continue
      this.entries.splice(i, 1)
      removed += 1
      this.log(`confirmed ${this.describe(entry)} by=pty-ended`)
    }
    return removed
  }

  /** Nothing left to send to (every window closed). */
  clear(reason: string): number {
    const count = this.entries.length
    this.entries.length = 0
    if (count > 0) this.log(`cleared ${count} entr${count === 1 ? 'y' : 'ies'} reason=${reason}`)
    return count
  }

  /**
   * What a window that became ready gets again, in the order main sent it. Settled entries are dropped first
   * (a `created` whose tab is saved, anything whose PTY is gone). The rest stay until they are settled: another
   * window may be the one holding the workspace.
   */
  takeResend(checks: ResendChecks): PendingTabEvent[] {
    for (let i = this.entries.length - 1; i >= 0; i--) {
      const entry = this.entries[i]
      let alive = true
      let saved = false
      try { alive = checks.isAlive(entry.id) } catch { alive = true }
      if (!alive) {
        this.entries.splice(i, 1)
        this.log(`confirmed ${this.describe(entry)} by=pty-ended`)
        continue
      }
      if (entry.kind !== 'created') continue
      try { saved = checks.isSaved(entry.id) } catch { saved = false }
      if (saved) {
        this.entries.splice(i, 1)
        this.log(`confirmed ${this.describe(entry)} by=saved`)
      }
    }
    return [...this.entries].sort((a, b) => a.seq - b.seq)
  }

  size(): number {
    return this.entries.length
  }
}

/**
 * The event sink main hands to `createWithCommand` / `WorkerCloseScheduler`: records the two events, then sends
 * as before (the return value — the window count close-worker logs — is unchanged). `workorderOfTerminal`: the
 * work order the PTY recorded, for the close request's log line.
 */
export function withPendingTabEventRecording<R>(
  emit: (channel: string, payload: unknown) => R,
  store: PendingTabEvents,
  workorderOfTerminal?: (id: string) => string | undefined,
): (channel: string, payload: unknown) => R {
  return (channel, payload) => {
    try {
      if (channel === CREATED_EXTERNALLY_CHANNEL) store.recordCreated(payload)
      else if (channel === CLOSE_REQUESTED_EVENT_CHANNEL) {
        const id = idOf(payload)
        if (id) store.recordCloseRequested(id, workorderOfTerminal?.(id))
      }
    } catch { /* recording never stops the event */ }
    return emit(channel, payload)
  }
}

/** Sends the pending events to one window (`send` = that window's `webContents.send`); one log line when any. */
export function resendPendingTabEvents(
  store: PendingTabEvents,
  checks: ResendChecks,
  send: (channel: string, payload: unknown) => void,
  windowLabel: string,
  log?: (line: string) => void,
): ResendResult {
  const pending = store.takeResend(checks)
  const result: ResendResult = { created: 0, close: 0 }
  for (const entry of pending) {
    try {
      send(entry.channel, entry.payload)
      result[entry.kind] += 1
    } catch { /* window closing */ }
  }
  if (result.created + result.close > 0) {
    const ids = pending.map(e => `${e.kind}:${shortId(e.id)}${e.workorder ? `/${e.workorder}` : ''}`).join(',')
    try { log?.(`[pending-tab-events] resend created=${result.created} close=${result.close} window=${windowLabel} (${ids})`) } catch { /* no logger */ }
  }
  return result
}

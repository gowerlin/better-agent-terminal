/**
 * PLAN-079 W3 / T1167: the API credit ledger — what BAT itself saw spent on API credit, in
 * `<userData>/api-credit-ledger.json`. Electron main only (headless keeps none).
 *
 * Entries `{ at, usd, source: 'worker' | 'panel' | 'batch', estimate: true, workorder? }`:
 *   - worker: the W2 wrapper's `apiCost` `final: true` `usd` (`terminal:report-api-cost`, once per run of a tab);
 *   - panel: an API credit Claude Agent panel query's cost (ClaudeAgentManager, the result's `total_cost_usd` delta);
 *   - batch: bat-batch's `meta.json` `total_cost_usd` (`terminal:report-api-credit-spend`, an API credit tab only).
 * Plus one calibration of the current period (Settings → "correct used this period by the Console").
 *
 * 🔴 PLAN-078 principle 2: numbers and codes only — never a key or any part of one, model output, a work order's text
 * or a file name (a worker entry carries its work order id only). 🔴 userData is read lazily (`filePath` is a getter);
 * no electron import. Writes are serialized (one queue) and atomic (temp file + rename); entries older than
 * `API_CREDIT_LEDGER_KEEP_DAYS` are dropped when writing. A corrupt file is renamed to
 * `api-credit-ledger.corrupt-<ms>.json` and the ledger starts empty (one log line). Recording goes on while the
 * "auto API credit" switch is off.
 *
 * Docs: docs/agent-guide/api-credit-mode.md「API 額度 Worker 記帳與設定（PLAN-079 W3 / T1167）」.
 */
import {
  API_CREDIT_LEDGER_KEEP_DAYS,
  API_CREDIT_WORKORDER_PATTERN,
  apiCreditUsage,
  isApiCreditCalibrationAmount,
  isApiCreditLedgerUsd,
  parseApiCreditCalibration,
  parseApiCreditLedgerEntry,
  roundUsd,
  type ApiCreditCalibrateResult,
  type ApiCreditCalibration,
  type ApiCreditLedgerEntry,
  type ApiCreditLedgerSource,
  type ApiCreditUsage,
  type ApiCreditWorkerSettings,
} from '../src/lib/api-credit-worker'

export const API_CREDIT_LEDGER_FILE = 'api-credit-ledger.json'
export const API_CREDIT_LEDGER_FILE_VERSION = 1

export interface ApiCreditLedgerDeps {
  /** `<userData>/api-credit-ledger.json` (a getter: userData is never read at import time). */
  filePath(): string
  readFile(p: string): string
  writeFile(p: string, data: string): void
  rename(from: string, to: string): void
  log(message: string): void
  /** Tests. Default `Date.now`. */
  now?(): number
}

interface LedgerState {
  entries: ApiCreditLedgerEntry[]
  calibration: ApiCreditCalibration | null
}

const DAY_MS = 24 * 60 * 60 * 1000

function errnoOf(err: unknown): string {
  const code = (err as { code?: unknown } | null)?.code
  return typeof code === 'string' && /^[A-Z0-9_]{1,32}$/.test(code) ? code : 'error'
}

export class ApiCreditLedger {
  private state: LedgerState | null = null
  private queue: Promise<unknown> = Promise.resolve()

  constructor(private readonly deps: ApiCreditLedgerDeps) {}

  private now(): number {
    return this.deps.now ? this.deps.now() : Date.now()
  }

  /** Reads the file once (missing → empty; corrupt → backed up, empty). */
  private load(): LedgerState {
    if (this.state) return this.state
    let text: string
    try {
      text = this.deps.readFile(this.deps.filePath())
    } catch (err) {
      if (errnoOf(err) !== 'ENOENT') this.deps.log(`[api-credit-ledger] read failed: ${errnoOf(err)} (starting empty)`)
      this.state = { entries: [], calibration: null }
      return this.state
    }
    let parsed: unknown
    try {
      parsed = JSON.parse(text)
    } catch {
      parsed = null
    }
    const root = parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed as Record<string, unknown> : null
    if (!root || root.v !== API_CREDIT_LEDGER_FILE_VERSION || !Array.isArray(root.entries)) {
      this.backupCorrupt()
      this.state = { entries: [], calibration: null }
      return this.state
    }
    const entries: ApiCreditLedgerEntry[] = []
    let dropped = 0
    for (const raw of root.entries) {
      const entry = parseApiCreditLedgerEntry(raw)
      if (entry) entries.push(entry)
      else dropped++
    }
    if (dropped) this.deps.log(`[api-credit-ledger] dropped ${dropped} invalid entr${dropped === 1 ? 'y' : 'ies'}`)
    this.state = { entries, calibration: parseApiCreditCalibration(root.calibration) }
    return this.state
  }

  private backupCorrupt(): void {
    const file = this.deps.filePath()
    const backup = file.replace(/\.json$/i, '') + `.corrupt-${this.now()}.json`
    try {
      this.deps.rename(file, backup)
      this.deps.log('[api-credit-ledger] corrupt file backed up; starting a new ledger')
    } catch (err) {
      this.deps.log(`[api-credit-ledger] corrupt file; backup failed: ${errnoOf(err)} (starting a new ledger)`)
    }
  }

  /** Drops entries older than the keep window, then writes atomically. Throws on a write failure. */
  private persist(state: LedgerState): void {
    const cutoff = this.now() - API_CREDIT_LEDGER_KEEP_DAYS * DAY_MS
    state.entries = state.entries.filter(e => Date.parse(e.at) >= cutoff)
    const file = this.deps.filePath()
    const tmp = `${file}.tmp`
    const body = JSON.stringify({ v: API_CREDIT_LEDGER_FILE_VERSION, entries: state.entries, calibration: state.calibration }, null, 2)
    this.deps.writeFile(tmp, body)
    this.deps.rename(tmp, file)
  }

  /** Runs `fn` after every earlier write (one queue); a failure does not stop later ones. */
  private serialize<T>(fn: () => T): Promise<T> {
    const next = this.queue.then(fn, fn)
    this.queue = next.catch(() => undefined)
    return next
  }

  /**
   * Adds one entry (`usd` 0–100,000; 0 is not recorded). Resolves true when written. Logs the source and the amount
   * only (a worker entry: its work order id too).
   */
  record(input: { usd: number; source: ApiCreditLedgerSource; workorder?: string }): Promise<boolean> {
    return this.serialize(() => {
      if (!isApiCreditLedgerUsd(input.usd) || input.usd === 0) return false
      const state = this.load()
      const entry: ApiCreditLedgerEntry = { at: new Date(this.now()).toISOString(), usd: roundUsd(input.usd), source: input.source, estimate: true }
      if (input.source === 'worker' && typeof input.workorder === 'string' && API_CREDIT_WORKORDER_PATTERN.test(input.workorder)) entry.workorder = input.workorder
      state.entries.push(entry)
      try {
        this.persist(state)
        this.deps.log(`[api-credit-ledger] recorded source=${entry.source} usd=${entry.usd}${entry.workorder ? ` workorder=${entry.workorder}` : ''}`)
        return true
      } catch (err) {
        this.deps.log(`[api-credit-ledger] write failed: ${errnoOf(err)} (kept in memory)`)
        return false
      }
    })
  }

  /** Used / remaining this period (waits for earlier writes). */
  usage(settings: ApiCreditWorkerSettings): Promise<ApiCreditUsage> {
    return this.serialize(() => {
      const state = this.load()
      return apiCreditUsage(settings, state.entries, state.calibration, new Date(this.now()))
    })
  }

  /** The entries and calibration (tests / diagnostics; copies). */
  snapshot(): Promise<{ entries: ApiCreditLedgerEntry[]; calibration: ApiCreditCalibration | null }> {
    return this.serialize(() => {
      const state = this.load()
      return { entries: state.entries.map(e => ({ ...e })), calibration: state.calibration ? { ...state.calibration } : null }
    })
  }

  /**
   * "Used this period" := `consoleUsd` (the Console's amount) — kept as the offset to this period's ledger sum, for
   * this period only. Answers the new usage.
   */
  calibrate(settings: ApiCreditWorkerSettings, consoleUsd: unknown): Promise<ApiCreditCalibrateResult> {
    return this.serialize(() => {
      if (!isApiCreditCalibrationAmount(consoleUsd)) return { ok: false as const, error: 'invalid-amount' as const }
      const state = this.load()
      const now = new Date(this.now())
      const before = apiCreditUsage(settings, state.entries, null, now)
      const previous = state.calibration
      state.calibration = { periodStart: before.periodStart, offsetUsd: roundUsd(consoleUsd - before.ledgerUsd), at: now.toISOString() }
      try {
        this.persist(state)
      } catch (err) {
        state.calibration = previous
        this.deps.log(`[api-credit-ledger] calibrate write failed: ${errnoOf(err)}`)
        return { ok: false as const, error: 'write-failed' as const }
      }
      const usage = apiCreditUsage(settings, state.entries, state.calibration, now)
      this.deps.log(`[api-credit-ledger] calibrated used=${usage.usedUsd}`)
      return { ok: true as const, status: { ...usage, settings } }
    })
  }
}

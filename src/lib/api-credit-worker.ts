/**
 * PLAN-079 W3 / T1167: the API credit Worker settings, billing period and remaining-budget estimate — pure functions
 * shared by main (electron/api-credit-ledger.ts, `terminal:whoami`, the dispatch's `disabled` refusal) and the renderer
 * (Settings → Advanced → "API credit Worker"). 🔴 No electron / DOM import; no key, no model output, no file name.
 *
 * Contract C-1 (with CT 6.12.0, not to be changed one-sided): `terminal:whoami` of a declared Tower carries
 * `apiCreditWorker: { supported, version: 1, enabled, keyStored, remainingUsdEstimate, budgetUsd, periodEndsAt,
 * estimate: true }`. CT dispatches an API credit Worker only when supported, enabled and keyStored are true,
 * version == 1, remainingUsdEstimate is a number and budgetUsd is not null.
 *
 * Period: it starts on the billing day (1–31; a month without that day → its last day) at 00:00 local time. Used this
 * period = the ledger entries since the period start + the calibration of this period (if any). Remaining =
 * budget × (1 − safety margin) − used, at least 0. No billing day: the period is the calendar month (used is still
 * counted from the 1st) and `periodEndsAt` is null (C-1).
 *
 * Docs: docs/agent-guide/api-credit-mode.md「API 額度 Worker 記帳與設定（PLAN-079 W3 / T1167）」.
 */

/** C-1 `version`. */
export const API_CREDIT_WORKER_VERSION = 1 as const

/** Settings keys (settings.json; the renderer's settings store writes them, main reads them per request). */
export const API_CREDIT_WORKER_SETTING_KEYS = [
  'apiCreditWorkerEnabled',
  'apiCreditWorkerBudgetUsd',
  'apiCreditWorkerBillingDay',
  'apiCreditWorkerSafetyMarginPct',
] as const

export const API_CREDIT_WORKER_BUDGET_MIN_USD = 0.01
export const API_CREDIT_WORKER_BUDGET_MAX_USD = 100_000
export const API_CREDIT_WORKER_BILLING_DAY_MIN = 1
export const API_CREDIT_WORKER_BILLING_DAY_MAX = 31
export const API_CREDIT_WORKER_SAFETY_MARGIN_MIN_PCT = 0
export const API_CREDIT_WORKER_SAFETY_MARGIN_MAX_PCT = 90
export const API_CREDIT_WORKER_DEFAULT_SAFETY_MARGIN_PCT = 20
/** One ledger entry / a calibration amount: USD 0–100,000 (same ceiling as `API_COST_MAX_USD`). */
export const API_CREDIT_LEDGER_MAX_USD = 100_000
/** Ledger entries older than this are dropped when the ledger is written. */
export const API_CREDIT_LEDGER_KEEP_DAYS = 400

export interface ApiCreditWorkerSettings {
  /** "Let Control Tower decide to use API credit" — off by default. */
  enabled: boolean
  /** The credit of one billing period (USD); null = not set. */
  budgetUsd: number | null
  /** 1–31; null = not set (calendar month, `periodEndsAt` null). */
  billingDay: number | null
  /** 0–90, default 20. */
  safetyMarginPct: number
}

export function isApiCreditWorkerBudget(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value)
    && value >= API_CREDIT_WORKER_BUDGET_MIN_USD && value <= API_CREDIT_WORKER_BUDGET_MAX_USD
}

export function isApiCreditWorkerBillingDay(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value)
    && value >= API_CREDIT_WORKER_BILLING_DAY_MIN && value <= API_CREDIT_WORKER_BILLING_DAY_MAX
}

export function isApiCreditWorkerSafetyMargin(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value)
    && value >= API_CREDIT_WORKER_SAFETY_MARGIN_MIN_PCT && value <= API_CREDIT_WORKER_SAFETY_MARGIN_MAX_PCT
}

/**
 * 🔴 The one entry point for reading the settings (main per request, the renderer for display). Anything missing or
 * invalid falls back: enabled only for `true`, budget / billing day null, margin 20.
 */
export function normalizeApiCreditWorkerSettings(raw: unknown): ApiCreditWorkerSettings {
  const s = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw as Record<string, unknown> : {}
  return {
    enabled: s.apiCreditWorkerEnabled === true,
    budgetUsd: isApiCreditWorkerBudget(s.apiCreditWorkerBudgetUsd) ? s.apiCreditWorkerBudgetUsd : null,
    billingDay: isApiCreditWorkerBillingDay(s.apiCreditWorkerBillingDay) ? s.apiCreditWorkerBillingDay : null,
    safetyMarginPct: isApiCreditWorkerSafetyMargin(s.apiCreditWorkerSafetyMarginPct)
      ? s.apiCreditWorkerSafetyMarginPct
      : API_CREDIT_WORKER_DEFAULT_SAFETY_MARGIN_PCT,
  }
}

// ── billing period (local time) ─────────────────────────────────────────

function daysInMonth(year: number, month: number): number {
  return new Date(year, month + 1, 0).getDate()
}

/** 00:00 local time of `day` in that month, clamped to the month's last day. */
function billingDate(year: number, month: number, day: number): Date {
  const y = year + Math.floor(month / 12)
  const m = ((month % 12) + 12) % 12
  return new Date(y, m, Math.min(day, daysInMonth(y, m)), 0, 0, 0, 0)
}

export interface BillingPeriod {
  start: Date
  /** The next billing day 00:00 (the start of the next period). */
  end: Date
}

/** The billing period `now` falls in (local time; `billingDay` 1–31, a month without it → its last day). */
export function billingPeriod(now: Date, billingDay: number): BillingPeriod {
  const day = isApiCreditWorkerBillingDay(billingDay) ? billingDay : 1
  const y = now.getFullYear()
  const m = now.getMonth()
  const thisMonth = billingDate(y, m, day)
  const start = now.getTime() >= thisMonth.getTime() ? thisMonth : billingDate(y, m - 1, day)
  const end = billingDate(start.getFullYear(), start.getMonth() + 1, day)
  return { start, end }
}

/** A local-time ISO 8601 string with the offset (`2026-12-21T00:00:00+08:00`). */
export function localIsoString(date: Date): string {
  const pad = (n: number, w = 2) => String(Math.trunc(Math.abs(n))).padStart(w, '0')
  const offsetMin = -date.getTimezoneOffset()
  const sign = offsetMin >= 0 ? '+' : '-'
  return `${pad(date.getFullYear(), 4)}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}${sign}${pad(offsetMin / 60)}:${pad(offsetMin % 60)}`
}

// ── ledger shape ─────────────────────────────────────────────────────────

/** Where a ledger entry came from: the W2 wrapper's `apiCost` (worker), an API credit panel query (panel), bat-batch. */
export type ApiCreditLedgerSource = 'worker' | 'panel' | 'batch'
export const API_CREDIT_LEDGER_SOURCES: readonly ApiCreditLedgerSource[] = ['worker', 'panel', 'batch']

/** One ledger entry — numbers and codes only (a worker entry may carry its work order id). */
export interface ApiCreditLedgerEntry {
  /** ISO 8601 (UTC) when BAT recorded it. */
  at: string
  usd: number
  source: ApiCreditLedgerSource
  estimate: true
  workorder?: string
}

/**
 * The manual correction of one period: "used this period" was set to the Console's amount at that time, kept as the
 * offset to the ledger sum then (`offsetUsd`, may be negative). It counts only while `periodStart` is the current one.
 */
export interface ApiCreditCalibration {
  /** `localIsoString` of the period start it belongs to. */
  periodStart: string
  offsetUsd: number
  /** ISO 8601 (UTC) of the calibration. */
  at: string
}

/** A work order id as `--close-worker` normalizes it (electron/close-worker.ts `WORKORDER_ID_PATTERN`; copy). */
export const API_CREDIT_WORKORDER_PATTERN = /^(?:[A-Z]{2,4}-)?T\d{1,8}$/

export function isApiCreditLedgerUsd(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0 && value <= API_CREDIT_LEDGER_MAX_USD
}

/** A ledger entry read back from disk, or null (dropped). */
export function parseApiCreditLedgerEntry(raw: unknown): ApiCreditLedgerEntry | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null
  const e = raw as Record<string, unknown>
  if (typeof e.at !== 'string' || !Number.isFinite(Date.parse(e.at))) return null
  if (!isApiCreditLedgerUsd(e.usd)) return null
  if (!(API_CREDIT_LEDGER_SOURCES as readonly unknown[]).includes(e.source)) return null
  const entry: ApiCreditLedgerEntry = { at: e.at, usd: e.usd, source: e.source as ApiCreditLedgerSource, estimate: true }
  if (typeof e.workorder === 'string' && API_CREDIT_WORKORDER_PATTERN.test(e.workorder)) entry.workorder = e.workorder
  return entry
}

export function parseApiCreditCalibration(raw: unknown): ApiCreditCalibration | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null
  const c = raw as Record<string, unknown>
  if (typeof c.periodStart !== 'string' || !Number.isFinite(Date.parse(c.periodStart))) return null
  if (typeof c.offsetUsd !== 'number' || !Number.isFinite(c.offsetUsd) || Math.abs(c.offsetUsd) > API_CREDIT_LEDGER_MAX_USD) return null
  if (typeof c.at !== 'string' || !Number.isFinite(Date.parse(c.at))) return null
  return { periodStart: c.periodStart, offsetUsd: c.offsetUsd, at: c.at }
}

/** The ledger sum of entries recorded at or after `sinceMs`. */
export function ledgerSumSince(entries: readonly ApiCreditLedgerEntry[], sinceMs: number): number {
  let sum = 0
  for (const e of entries) {
    const at = Date.parse(e.at)
    if (Number.isFinite(at) && at >= sinceMs) sum += e.usd
  }
  return sum
}

/** Rounded to 1/10,000 USD (floating-point sums). */
export function roundUsd(value: number): number {
  return Math.round(value * 10_000) / 10_000
}

/** `budget × (1 − margin) − used`, at least 0; null without a budget. */
export function remainingUsdEstimate(budgetUsd: number | null, safetyMarginPct: number, usedUsd: number): number | null {
  if (budgetUsd === null) return null
  const margin = isApiCreditWorkerSafetyMargin(safetyMarginPct) ? safetyMarginPct : API_CREDIT_WORKER_DEFAULT_SAFETY_MARGIN_PCT
  return roundUsd(Math.max(0, budgetUsd * (1 - margin / 100) - usedUsd))
}

/** The period of the settings at `now`: the billing period, or the calendar month without a billing day. */
export function currentPeriod(settings: ApiCreditWorkerSettings, now: Date): { start: Date; endsAt: Date | null } {
  if (settings.billingDay !== null) {
    const p = billingPeriod(now, settings.billingDay)
    return { start: p.start, endsAt: p.end }
  }
  return { start: billingPeriod(now, 1).start, endsAt: null }
}

export interface ApiCreditUsage {
  periodStart: string
  periodEndsAt: string | null
  /** Ledger sum this period. */
  ledgerUsd: number
  /** The calibration offset that applies to this period, or null. */
  calibrationOffsetUsd: number | null
  /** Used this period (estimate) = ledger + calibration, at least 0. */
  usedUsd: number
  remainingUsdEstimate: number | null
}

/** Used / remaining this period from the settings, ledger entries and calibration. */
export function apiCreditUsage(
  settings: ApiCreditWorkerSettings,
  entries: readonly ApiCreditLedgerEntry[],
  calibration: ApiCreditCalibration | null,
  now: Date,
): ApiCreditUsage {
  const period = currentPeriod(settings, now)
  const periodStart = localIsoString(period.start)
  const ledgerUsd = roundUsd(ledgerSumSince(entries, period.start.getTime()))
  const applies = calibration !== null && Date.parse(calibration.periodStart) === period.start.getTime()
  const calibrationOffsetUsd = applies ? calibration.offsetUsd : null
  const usedUsd = roundUsd(Math.max(0, ledgerUsd + (calibrationOffsetUsd ?? 0)))
  return {
    periodStart,
    periodEndsAt: period.endsAt ? localIsoString(period.endsAt) : null,
    ledgerUsd,
    calibrationOffsetUsd,
    usedUsd,
    remainingUsdEstimate: remainingUsdEstimate(settings.budgetUsd, settings.safetyMarginPct, usedUsd),
  }
}

/** Contract C-1: `terminal:whoami`'s `apiCreditWorker` of a declared Tower. */
export interface ApiCreditWorkerWhoami {
  supported: boolean
  version: typeof API_CREDIT_WORKER_VERSION
  enabled: boolean
  keyStored: boolean
  remainingUsdEstimate: number | null
  budgetUsd: number | null
  periodEndsAt: string | null
  estimate: true
}

/**
 * C-1 from the parts. `usage` null = this host keeps no ledger (headless): `remainingUsdEstimate` null,
 * `periodEndsAt` still from the settings.
 */
export function apiCreditWorkerWhoami(parts: {
  supported: boolean
  keyStored: boolean
  settings: ApiCreditWorkerSettings
  usage: ApiCreditUsage | null
  now: Date
}): ApiCreditWorkerWhoami {
  const periodEndsAt = parts.usage
    ? parts.usage.periodEndsAt
    : (() => { const p = currentPeriod(parts.settings, parts.now); return p.endsAt ? localIsoString(p.endsAt) : null })()
  return {
    supported: parts.supported,
    version: API_CREDIT_WORKER_VERSION,
    enabled: parts.settings.enabled,
    keyStored: parts.keyStored,
    remainingUsdEstimate: parts.usage ? parts.usage.remainingUsdEstimate : null,
    budgetUsd: parts.settings.budgetUsd,
    periodEndsAt,
    estimate: true,
  }
}

/**
 * C-1 of a host that holds no API credit key and keeps no ledger (a headless bat-server: `supported: false`,
 * `keyStored: false`, `remainingUsdEstimate: null`; the rest from its own settings). Named without "apiCredit" so the
 * T1157 source guard of electron/remote/headless-entry.ts (no key source there) stays as it is.
 */
export function whoamiWithoutCreditKey(rawSettings: unknown, now: Date = new Date()): ApiCreditWorkerWhoami {
  return apiCreditWorkerWhoami({ supported: false, keyStored: false, settings: normalizeApiCreditWorkerSettings(rawSettings), usage: null, now })
}

/** The local IPC `api-credit-worker:status` answer (Settings; numbers only). */
export interface ApiCreditWorkerStatus extends ApiCreditUsage {
  settings: ApiCreditWorkerSettings
}

/** `api-credit-worker:calibrate` — the Console's amount for this period (USD 0–100,000). */
export function isApiCreditCalibrationAmount(value: unknown): value is number {
  return isApiCreditLedgerUsd(value)
}

export type ApiCreditCalibrateResult = { ok: true; status: ApiCreditWorkerStatus } | { ok: false; error: 'invalid-amount' | 'write-failed' }

/** The local IPC channels of the Settings section (🔴 `ipcMain.handle` only — not proxied, not a helper channel). */
export const API_CREDIT_WORKER_STATUS_CHANNEL = 'api-credit-worker:status'
export const API_CREDIT_WORKER_CALIBRATE_CHANNEL = 'api-credit-worker:calibrate'
/** The helper channel bat-batch reports its `total_cost_usd` on (target = the caller itself, an API credit tab only). */
export const API_CREDIT_SPEND_REPORT_CHANNEL = 'terminal:report-api-credit-spend'

/** `terminal:report-api-credit-spend` `{ usd, source: 'batch' }` → the amount, or why not. */
export function parseApiCreditSpendReport(raw: unknown): { ok: true; usd: number } | { ok: false; error: string } {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return { ok: false, error: 'the report must be an object' }
  const r = raw as Record<string, unknown>
  if (r.source !== 'batch') return { ok: false, error: 'source must be batch' }
  if (!isApiCreditLedgerUsd(r.usd)) return { ok: false, error: `usd must be a number 0-${API_CREDIT_LEDGER_MAX_USD}` }
  return { ok: true, usd: r.usd }
}

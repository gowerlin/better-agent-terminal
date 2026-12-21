/**
 * PLAN-079 W3 / T1167: src/lib/api-credit-worker.ts — settings, billing period (month end, February, leap year, time
 * zones), remaining estimate and its edges, calibration, the C-1 whoami shape, the batch spend report.
 */
import { afterEach, describe, expect, it } from 'vitest'
import {
  API_CREDIT_WORKER_DEFAULT_SAFETY_MARGIN_PCT,
  apiCreditUsage,
  apiCreditWorkerWhoami,
  billingPeriod,
  currentPeriod,
  localIsoString,
  normalizeApiCreditWorkerSettings,
  parseApiCreditCalibration,
  parseApiCreditLedgerEntry,
  parseApiCreditSpendReport,
  remainingUsdEstimate,
  whoamiWithoutCreditKey,
  type ApiCreditLedgerEntry,
} from '../api-credit-worker'

// the zone the other tests run in: restored explicitly (deleting TZ does not bring the system zone back in every Node)
const ORIGINAL_TZ = process.env.TZ ?? Intl.DateTimeFormat().resolvedOptions().timeZone
afterEach(() => {
  process.env.TZ = ORIGINAL_TZ
})

const local = (y: number, m: number, d: number, h = 0, min = 0) => new Date(y, m - 1, d, h, min, 0, 0)
const ymd = (date: Date) => [date.getFullYear(), date.getMonth() + 1, date.getDate(), date.getHours(), date.getMinutes()]
const entry = (at: Date, usd: number, source: ApiCreditLedgerEntry['source'] = 'worker'): ApiCreditLedgerEntry => ({ at: at.toISOString(), usd, source, estimate: true })

describe('normalizeApiCreditWorkerSettings (the one entry point)', () => {
  it('defaults: off, no budget, no billing day, margin 20', () => {
    for (const raw of [null, undefined, {}, [], 'x', 3]) {
      expect(normalizeApiCreditWorkerSettings(raw)).toEqual({ enabled: false, budgetUsd: null, billingDay: null, safetyMarginPct: 20 })
    }
    expect(API_CREDIT_WORKER_DEFAULT_SAFETY_MARGIN_PCT).toBe(20)
  })

  it('valid values are taken; enabled only for true; invalid ones fall back (never clamped)', () => {
    expect(normalizeApiCreditWorkerSettings({ apiCreditWorkerEnabled: true, apiCreditWorkerBudgetUsd: 25.5, apiCreditWorkerBillingDay: 31, apiCreditWorkerSafetyMarginPct: 0 }))
      .toEqual({ enabled: true, budgetUsd: 25.5, billingDay: 31, safetyMarginPct: 0 })
    expect(normalizeApiCreditWorkerSettings({ apiCreditWorkerEnabled: 'true', apiCreditWorkerBudgetUsd: 0, apiCreditWorkerBillingDay: 32, apiCreditWorkerSafetyMarginPct: 91 }))
      .toEqual({ enabled: false, budgetUsd: null, billingDay: null, safetyMarginPct: 20 })
    expect(normalizeApiCreditWorkerSettings({ apiCreditWorkerBudgetUsd: 100_001, apiCreditWorkerBillingDay: 1.5, apiCreditWorkerSafetyMarginPct: 12.5 }))
      .toEqual({ enabled: false, budgetUsd: null, billingDay: null, safetyMarginPct: 20 })
    expect(normalizeApiCreditWorkerSettings({ apiCreditWorkerBudgetUsd: Number.NaN, apiCreditWorkerBillingDay: 0 }).budgetUsd).toBeNull()
  })
})

describe('billingPeriod (local time)', () => {
  it('on / after the billing day → this month; before → last month', () => {
    expect(ymd(billingPeriod(local(2026, 12, 21, 10), 15).start)).toEqual([2026, 12, 15, 0, 0])
    expect(ymd(billingPeriod(local(2026, 12, 21, 10), 15).end)).toEqual([2027, 1, 15, 0, 0])
    expect(ymd(billingPeriod(local(2026, 12, 15, 0), 15).start)).toEqual([2026, 12, 15, 0, 0])
    expect(ymd(billingPeriod(local(2026, 12, 14, 23, 59), 15).start)).toEqual([2026, 11, 15, 0, 0])
    expect(ymd(billingPeriod(local(2026, 1, 5), 20).start)).toEqual([2025, 12, 20, 0, 0])
    expect(ymd(billingPeriod(local(2026, 1, 5), 20).end)).toEqual([2026, 1, 20, 0, 0])
  })

  it('month end: a month without the day → its last day (30-day months, February, leap year)', () => {
    expect(ymd(billingPeriod(local(2026, 4, 30, 12), 31).start)).toEqual([2026, 4, 30, 0, 0])
    expect(ymd(billingPeriod(local(2026, 4, 30, 12), 31).end)).toEqual([2026, 5, 31, 0, 0])
    expect(ymd(billingPeriod(local(2026, 4, 29, 12), 31).start)).toEqual([2026, 3, 31, 0, 0])
    expect(ymd(billingPeriod(local(2026, 3, 5), 31).start)).toEqual([2026, 2, 28, 0, 0]) // 2026: not a leap year
    expect(ymd(billingPeriod(local(2026, 3, 5), 31).end)).toEqual([2026, 3, 31, 0, 0])
    expect(ymd(billingPeriod(local(2028, 3, 5), 30).start)).toEqual([2028, 2, 29, 0, 0]) // 2028: leap year
    expect(ymd(billingPeriod(local(2028, 2, 29, 1), 29).start)).toEqual([2028, 2, 29, 0, 0])
    expect(ymd(billingPeriod(local(2027, 2, 28, 1), 29).start)).toEqual([2027, 2, 28, 0, 0])
    expect(ymd(billingPeriod(local(2027, 2, 28, 1), 29).end)).toEqual([2027, 3, 29, 0, 0])
  })

  it('no billing day: the calendar month for "used", periodEndsAt null (C-1)', () => {
    const settings = normalizeApiCreditWorkerSettings({})
    const p = currentPeriod(settings, local(2026, 12, 21, 10))
    expect(ymd(p.start)).toEqual([2026, 12, 1, 0, 0])
    expect(p.endsAt).toBeNull()
  })

  it('time zones: 00:00 of the billing day in the local zone, ISO with that offset', () => {
    process.env.TZ = 'Asia/Taipei'
    const taipei = billingPeriod(new Date('2026-12-21T02:00:00Z'), 21)
    expect(localIsoString(taipei.start)).toBe('2026-12-21T00:00:00+08:00')
    expect(taipei.start.toISOString()).toBe('2026-12-20T16:00:00.000Z')
    expect(localIsoString(taipei.end)).toBe('2027-01-21T00:00:00+08:00')
    process.env.TZ = 'America/New_York'
    // the same instant is still the 20th in New York → the period started on November 21
    const ny = billingPeriod(new Date('2026-12-21T02:00:00Z'), 21)
    expect(localIsoString(ny.start)).toBe('2026-11-21T00:00:00-05:00')
    expect(localIsoString(ny.end)).toBe('2026-12-21T00:00:00-05:00')
    // DST: the offset of the date itself
    expect(localIsoString(billingPeriod(new Date('2026-07-10T12:00:00Z'), 1).start)).toBe('2026-07-01T00:00:00-04:00')
    process.env.TZ = 'UTC'
    expect(localIsoString(billingPeriod(new Date('2026-12-21T02:00:00Z'), 1).start)).toBe('2026-12-01T00:00:00+00:00')
  })
})

describe('remainingUsdEstimate', () => {
  it('budget × (1 − margin) − used, at least 0; no budget → null', () => {
    expect(remainingUsdEstimate(null, 20, 0)).toBeNull()
    expect(remainingUsdEstimate(25, 20, 5)).toBe(15)
    expect(remainingUsdEstimate(25, 0, 5)).toBe(20)
    expect(remainingUsdEstimate(25, 20, 20)).toBe(0) // over the margin-reduced budget
    expect(remainingUsdEstimate(25, 20, 1000)).toBe(0)
    expect(remainingUsdEstimate(10, 20, 0.1 + 0.2)).toBe(7.7) // rounded, no float noise
  })
})

describe('apiCreditUsage: ledger since the period start + this period\'s calibration', () => {
  const settings = normalizeApiCreditWorkerSettings({ apiCreditWorkerBudgetUsd: 50, apiCreditWorkerBillingDay: 15 })
  const now = local(2026, 12, 21, 10)
  const entries = [
    entry(local(2026, 12, 14, 23, 59), 9), // last period
    entry(local(2026, 12, 15, 0, 0), 1.25),
    entry(local(2026, 12, 20), 0.75, 'panel'),
    entry(local(2026, 12, 21), 2, 'batch'),
  ]

  it('sums this period only; remaining with the default 20% margin', () => {
    const u = apiCreditUsage(settings, entries, null, now)
    expect(u.ledgerUsd).toBe(4)
    expect(u.usedUsd).toBe(4)
    expect(u.calibrationOffsetUsd).toBeNull()
    expect(u.remainingUsdEstimate).toBe(36)
    expect(u.periodStart).toBe(localIsoString(local(2026, 12, 15)))
    expect(u.periodEndsAt).toBe(localIsoString(local(2027, 1, 15)))
  })

  it('a calibration of this period adds its offset; of another period it is ignored; never below 0', () => {
    const cal = { periodStart: localIsoString(local(2026, 12, 15)), offsetUsd: 6, at: now.toISOString() }
    expect(apiCreditUsage(settings, entries, cal, now)).toMatchObject({ usedUsd: 10, calibrationOffsetUsd: 6, remainingUsdEstimate: 30 })
    const old = { ...cal, periodStart: localIsoString(local(2026, 11, 15)) }
    expect(apiCreditUsage(settings, entries, old, now)).toMatchObject({ usedUsd: 4, calibrationOffsetUsd: null })
    const down = { ...cal, offsetUsd: -10 }
    expect(apiCreditUsage(settings, entries, down, now)).toMatchObject({ usedUsd: 0, remainingUsdEstimate: 40 })
  })

  it('no budget → remaining null; no billing day → calendar month and periodEndsAt null', () => {
    const noBudget = normalizeApiCreditWorkerSettings({ apiCreditWorkerBillingDay: 15 })
    expect(apiCreditUsage(noBudget, entries, null, now).remainingUsdEstimate).toBeNull()
    const noDay = normalizeApiCreditWorkerSettings({ apiCreditWorkerBudgetUsd: 50 })
    const u = apiCreditUsage(noDay, entries, null, now)
    expect(u.ledgerUsd).toBe(13)
    expect(u.periodEndsAt).toBeNull()
  })
})

describe('C-1 apiCreditWorker', () => {
  it('the exact key set and types (supported, version 1, enabled, keyStored, remaining, budget, periodEndsAt, estimate)', () => {
    const settings = normalizeApiCreditWorkerSettings({ apiCreditWorkerEnabled: true, apiCreditWorkerBudgetUsd: 50, apiCreditWorkerBillingDay: 15 })
    const now = local(2026, 12, 21, 10)
    const w = apiCreditWorkerWhoami({ supported: true, keyStored: true, settings, usage: apiCreditUsage(settings, [], null, now), now })
    expect(w).toEqual({ supported: true, version: 1, enabled: true, keyStored: true, remainingUsdEstimate: 40, budgetUsd: 50, periodEndsAt: localIsoString(local(2027, 1, 15)), estimate: true })
    expect(Object.keys(w).sort()).toEqual(['budgetUsd', 'enabled', 'estimate', 'keyStored', 'periodEndsAt', 'remainingUsdEstimate', 'supported', 'version'])
  })

  it('defaults (switch off, nothing set): enabled false, nulls', () => {
    const settings = normalizeApiCreditWorkerSettings(null)
    const now = local(2026, 12, 21)
    expect(apiCreditWorkerWhoami({ supported: true, keyStored: false, settings, usage: apiCreditUsage(settings, [], null, now), now }))
      .toEqual({ supported: true, version: 1, enabled: false, keyStored: false, remainingUsdEstimate: null, budgetUsd: null, periodEndsAt: null, estimate: true })
  })

  it('headless (whoamiWithoutCreditKey): supported false, keyStored false, remaining null; settings it can read', () => {
    const now = local(2026, 12, 21)
    expect(whoamiWithoutCreditKey({ apiCreditWorkerEnabled: true, apiCreditWorkerBudgetUsd: 50, apiCreditWorkerBillingDay: 15 }, now))
      .toEqual({ supported: false, version: 1, enabled: true, keyStored: false, remainingUsdEstimate: null, budgetUsd: 50, periodEndsAt: localIsoString(local(2027, 1, 15)), estimate: true })
    expect(whoamiWithoutCreditKey(null, now)).toMatchObject({ supported: false, enabled: false, budgetUsd: null, periodEndsAt: null })
  })
})

describe('ledger shapes and the batch report', () => {
  it('entries: numbers and codes only; invalid ones dropped; a workorder only when it looks like an id', () => {
    const at = '2026-12-21T02:00:00.000Z'
    expect(parseApiCreditLedgerEntry({ at, usd: 1, source: 'worker', estimate: true, workorder: 'BG-T1167' })).toEqual({ at, usd: 1, source: 'worker', estimate: true, workorder: 'BG-T1167' })
    expect(parseApiCreditLedgerEntry({ at, usd: 1, source: 'panel', workorder: 'has space' })).toEqual({ at, usd: 1, source: 'panel', estimate: true })
    expect(parseApiCreditLedgerEntry({ at, usd: 1, source: 'panel', note: 'dropped', text: 'x' })).toEqual({ at, usd: 1, source: 'panel', estimate: true })
    for (const bad of [null, [], { at: 'x', usd: 1, source: 'worker' }, { at, usd: -1, source: 'worker' }, { at, usd: 100_001, source: 'worker' }, { at, usd: 1, source: 'other' }, { at, usd: '1', source: 'worker' }]) {
      expect(parseApiCreditLedgerEntry(bad)).toBeNull()
    }
    expect(parseApiCreditCalibration({ periodStart: '2026-12-15T00:00:00+08:00', offsetUsd: -2, at })).toEqual({ periodStart: '2026-12-15T00:00:00+08:00', offsetUsd: -2, at })
    expect(parseApiCreditCalibration({ periodStart: 'x', offsetUsd: 1, at })).toBeNull()
  })

  it('terminal:report-api-credit-spend payload: { usd, source: batch } only', () => {
    expect(parseApiCreditSpendReport({ usd: 0.12, source: 'batch' })).toEqual({ ok: true, usd: 0.12 })
    expect(parseApiCreditSpendReport({ usd: 0, source: 'batch' })).toEqual({ ok: true, usd: 0 })
    for (const bad of [null, [], { usd: 1 }, { usd: 1, source: 'worker' }, { usd: -1, source: 'batch' }, { usd: 'x', source: 'batch' }, { usd: 1e9, source: 'batch' }]) {
      expect(parseApiCreditSpendReport(bad).ok).toBe(false)
    }
  })
})

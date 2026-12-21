/**
 * PLAN-079 W3 / T1167: electron/api-credit-ledger.ts — lazy file path, missing / corrupt file (backed up, rebuilt),
 * serialized writes, the 400-day window, zero / invalid amounts, calibration, write failures, numbers only.
 * 🔴 A fake key (built at run time) never reaches the file or the log.
 */
import * as fs from 'fs'
import * as os from 'os'
import * as path from 'path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { API_CREDIT_LEDGER_FILE, ApiCreditLedger } from '../api-credit-ledger'
import { localIsoString, normalizeApiCreditWorkerSettings } from '../../src/lib/api-credit-worker'

const fakeKey = () => ['sk', 'ant', 'api03', 'Lg9'.repeat(16)].join('-')
const fragments = (key: string) => Array.from({ length: key.length - 7 }, (_, i) => key.slice(i, i + 8))

let dir: string
let file: string
let logs: string[]
let nowMs: number

beforeEach(() => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bat-t1167-ledger-'))
  file = path.join(dir, API_CREDIT_LEDGER_FILE)
  logs = []
  nowMs = Date.parse('2026-12-21T02:00:00.000Z')
})

afterEach(() => {
  fs.rmSync(dir, { recursive: true, force: true })
})

function ledger(overrides: Partial<ConstructorParameters<typeof ApiCreditLedger>[0]> = {}) {
  return new ApiCreditLedger({
    filePath: () => file,
    readFile: p => fs.readFileSync(p, 'utf-8'),
    writeFile: (p, data) => fs.writeFileSync(p, data, 'utf-8'),
    rename: (from, to) => fs.renameSync(from, to),
    log: msg => logs.push(msg),
    now: () => nowMs,
    ...overrides,
  })
}

const settings = normalizeApiCreditWorkerSettings({ apiCreditWorkerBudgetUsd: 50, apiCreditWorkerBillingDay: 1 })

describe('ApiCreditLedger (T1167)', () => {
  it('userData is lazy: the file path is not read at construction; a missing file is an empty ledger', async () => {
    let asked = 0
    const l = ledger({ filePath: () => { asked++; return file } })
    expect(asked).toBe(0)
    expect(await l.snapshot()).toEqual({ entries: [], calibration: null })
    expect(logs).toEqual([]) // ENOENT is not worth a line
  })

  it('records { at, usd, source, estimate: true[, workorder] }, persists, reloads', async () => {
    const l = ledger()
    expect(await l.record({ usd: 0.42, source: 'worker', workorder: 'T1167' })).toBe(true)
    expect(await l.record({ usd: 0.1, source: 'panel', workorder: 'T1' })).toBe(true) // workorder only for worker
    expect(await l.record({ usd: 0.03, source: 'batch' })).toBe(true)
    const onDisk = JSON.parse(fs.readFileSync(file, 'utf-8'))
    expect(onDisk.v).toBe(1)
    expect(onDisk.entries).toEqual([
      { at: '2026-12-21T02:00:00.000Z', usd: 0.42, source: 'worker', estimate: true, workorder: 'T1167' },
      { at: '2026-12-21T02:00:00.000Z', usd: 0.1, source: 'panel', estimate: true },
      { at: '2026-12-21T02:00:00.000Z', usd: 0.03, source: 'batch', estimate: true },
    ])
    expect(fs.existsSync(`${file}.tmp`)).toBe(false) // written atomically (temp + rename)
    expect((await ledger().snapshot()).entries).toHaveLength(3)
    expect(logs).toContain('[api-credit-ledger] recorded source=worker usd=0.42 workorder=T1167')
  })

  it('0, negative, too large or non-numbers are not recorded', async () => {
    const l = ledger()
    for (const usd of [0, -1, 100_001, Number.NaN, Number.POSITIVE_INFINITY]) expect(await l.record({ usd, source: 'worker' })).toBe(false)
    expect((await l.snapshot()).entries).toEqual([])
    expect(fs.existsSync(file)).toBe(false)
  })

  it('serialized: concurrent records all land, in order', async () => {
    const l = ledger()
    await Promise.all(Array.from({ length: 25 }, (_, i) => l.record({ usd: i + 1, source: 'panel' })))
    const entries = JSON.parse(fs.readFileSync(file, 'utf-8')).entries as Array<{ usd: number }>
    expect(entries.map(e => e.usd)).toEqual(Array.from({ length: 25 }, (_, i) => i + 1))
  })

  it('keeps the last 400 days (older entries dropped when writing)', async () => {
    const day = 24 * 60 * 60 * 1000
    fs.writeFileSync(file, JSON.stringify({
      v: 1,
      entries: [
        { at: new Date(nowMs - 401 * day).toISOString(), usd: 1, source: 'worker', estimate: true },
        { at: new Date(nowMs - 399 * day).toISOString(), usd: 2, source: 'worker', estimate: true },
      ],
      calibration: null,
    }))
    const l = ledger()
    await l.record({ usd: 3, source: 'batch' })
    expect(JSON.parse(fs.readFileSync(file, 'utf-8')).entries.map((e: { usd: number }) => e.usd)).toEqual([2, 3])
  })

  it('corrupt file → backed up (api-credit-ledger.corrupt-<ms>.json), a new ledger, one log line', async () => {
    for (const body of ['{not json', JSON.stringify({ v: 2, entries: [] }), JSON.stringify([1, 2]), JSON.stringify({ v: 1 })]) {
      fs.rmSync(dir, { recursive: true, force: true })
      fs.mkdirSync(dir)
      logs = []
      fs.writeFileSync(file, body)
      const l = ledger()
      expect((await l.snapshot()).entries).toEqual([])
      const backups = fs.readdirSync(dir).filter(n => n.startsWith('api-credit-ledger.corrupt-'))
      expect(backups, body).toEqual([`api-credit-ledger.corrupt-${nowMs}.json`])
      expect(fs.readFileSync(path.join(dir, backups[0]), 'utf-8')).toBe(body)
      expect(logs).toEqual(['[api-credit-ledger] corrupt file backed up; starting a new ledger'])
      expect(await l.record({ usd: 1, source: 'worker' })).toBe(true)
      expect(JSON.parse(fs.readFileSync(file, 'utf-8')).entries).toHaveLength(1)
    }
  })

  it('invalid entries in a valid file are dropped (counted), the rest kept', async () => {
    fs.writeFileSync(file, JSON.stringify({ v: 1, entries: [{ at: '2026-12-20T00:00:00Z', usd: 1, source: 'worker', estimate: true }, { usd: 'x' }, 5], calibration: { bad: 1 } }))
    expect(await ledger().snapshot()).toEqual({ entries: [{ at: '2026-12-20T00:00:00Z', usd: 1, source: 'worker', estimate: true }], calibration: null })
    expect(logs).toEqual(['[api-credit-ledger] dropped 2 invalid entries'])
  })

  it('a write failure keeps the entry in memory, logs the errno code only, and later writes go on', async () => {
    let fail = true
    const l = ledger({ writeFile: (p, data) => { if (fail) throw Object.assign(new Error(`EACCES ${p}`), { code: 'EACCES' }); fs.writeFileSync(p, data) } })
    expect(await l.record({ usd: 1, source: 'worker' })).toBe(false)
    expect(logs).toEqual(['[api-credit-ledger] write failed: EACCES (kept in memory)'])
    fail = false
    expect(await l.record({ usd: 2, source: 'worker' })).toBe(true)
    expect(JSON.parse(fs.readFileSync(file, 'utf-8')).entries.map((e: { usd: number }) => e.usd)).toEqual([1, 2])
  })

  it('usage: this period only; calibrate sets "used" to the Console amount for this period, later spend adds on', async () => {
    const l = ledger()
    nowMs = Date.parse('2026-11-20T02:00:00.000Z')
    await l.record({ usd: 9, source: 'worker' }) // last period
    nowMs = Date.parse('2026-12-21T02:00:00.000Z')
    await l.record({ usd: 1, source: 'worker' })
    await l.record({ usd: 2, source: 'panel' })
    expect(await l.usage(settings)).toMatchObject({ ledgerUsd: 3, usedUsd: 3, remainingUsdEstimate: 37 })

    const result = await l.calibrate(settings, 10)
    expect(result).toMatchObject({ ok: true, status: { usedUsd: 10, calibrationOffsetUsd: 7, remainingUsdEstimate: 30 } })
    await l.record({ usd: 0.5, source: 'batch' })
    expect(await l.usage(settings)).toMatchObject({ usedUsd: 10.5, remainingUsdEstimate: 29.5 })
    const calibration = (await l.snapshot()).calibration!
    expect(calibration.periodStart).toBe(localIsoString(new Date(2026, 11, 1)))

    // the next period: the calibration no longer applies
    nowMs = Date.parse('2027-01-10T02:00:00.000Z')
    expect(await l.usage(settings)).toMatchObject({ usedUsd: 0, calibrationOffsetUsd: null })
    expect(logs.filter(m => m.includes('calibrated'))).toEqual(['[api-credit-ledger] calibrated used=10'])
  })

  it('calibrate refuses a bad amount and reports a write failure (calibration unchanged)', async () => {
    expect(await ledger().calibrate(settings, -1)).toEqual({ ok: false, error: 'invalid-amount' })
    expect(await ledger().calibrate(settings, '5')).toEqual({ ok: false, error: 'invalid-amount' })
    const l = ledger({ writeFile: () => { throw Object.assign(new Error('x'), { code: 'ENOSPC' }) } })
    expect(await l.calibrate(settings, 5)).toEqual({ ok: false, error: 'write-failed' })
    expect((await l.snapshot()).calibration).toBeNull()
  })

  it('🔴 numbers only: a key-shaped work order is not stored; file and log hold no 8-character fragment of a fake key', async () => {
    const key = fakeKey()
    const l = ledger()
    await l.record({ usd: 1, source: 'worker', workorder: key })
    await l.calibrate(settings, 2)
    const text = `${fs.readFileSync(file, 'utf-8')}\n${logs.join('\n')}`
    for (const f of fragments(key)) expect(text.includes(f), f).toBe(false)
    expect(JSON.parse(fs.readFileSync(file, 'utf-8')).entries[0]).not.toHaveProperty('workorder')
  })

  it('source guard: no electron import, no userData at import time', () => {
    const src = fs.readFileSync(path.join(__dirname, '..', 'api-credit-ledger.ts'), 'utf-8')
    expect(src).not.toMatch(/from ['"]electron['"]/)
    expect(src).not.toMatch(/getPath\(/)
  })
})

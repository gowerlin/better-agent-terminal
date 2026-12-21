/**
 * PLAN-079 W3 / T1167: Settings → Advanced → "API credit Worker" (ApiCreditWorkerSection).
 *  - the switch is off by default and saves through the settings store;
 *  - budget / billing day / margin: a valid value is saved, empty = not set (null), out of range not saved (never
 *    clamped) with a message;
 *  - used / remaining this period from main (numbers only);
 *  - calibration: an in-page confirm row (no window.confirm), cancel sends nothing, confirm calls main once;
 *  - a remote-profile window: "local only", every control disabled, main is not asked;
 *  - mounted in Settings → Advanced right after the key section; the three locales have the same keys.
 */
import * as fs from 'fs'
import * as path from 'path'
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import i18n from '../../i18n'
import en from '../../locales/en.json'
import zhTW from '../../locales/zh-TW.json'
import zhCN from '../../locales/zh-CN.json'
import { resetLocalBatWindowCache } from '../../lib/agy-plugin-install'
import { settingsStore } from '../../stores/settings-store'
import type { AppSettings } from '../../types'
import { ApiCreditWorkerSection, parseApiCreditCalibration, parseApiCreditWorkerField } from '../ApiCreditWorkerSection'

const s = en.settings.apiCreditWorker

const STATUS = {
  periodStart: '2026-12-15T00:00:00+08:00',
  periodEndsAt: '2027-01-15T00:00:00+08:00',
  ledgerUsd: 4,
  calibrationOffsetUsd: null as number | null,
  usedUsd: 4,
  remainingUsdEstimate: 36 as number | null,
  settings: { enabled: false, budgetUsd: 50, billingDay: 15, safetyMarginPct: 20 },
}

let api: { status: ReturnType<typeof vi.fn>; calibrate: ReturnType<typeof vi.fn> }
let windowProfile: string | null
let originalApi: unknown
let confirmSpy: ReturnType<typeof vi.spyOn>

beforeAll(async () => {
  await i18n.changeLanguage('en')
})

beforeEach(() => {
  resetLocalBatWindowCache()
  windowProfile = null
  api = {
    status: vi.fn(async () => ({ ...STATUS })),
    calibrate: vi.fn(async (usd: number) => ({ ok: true, status: { ...STATUS, usedUsd: usd, calibrationOffsetUsd: usd - 4, remainingUsdEstimate: 40 - usd } })),
  }
  originalApi = (window as unknown as { electronAPI?: unknown }).electronAPI
  ;(window as unknown as { electronAPI: unknown }).electronAPI = {
    apiCreditWorker: api,
    app: { getWindowProfile: vi.fn(async () => windowProfile) },
    profile: { listLocal: vi.fn(async () => ({ profiles: [{ id: 'local-1', type: 'local' }, { id: 'ssh-1', type: 'remote' }] })) },
  }
  confirmSpy = vi.spyOn(window, 'confirm')
})

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
  ;(window as unknown as { electronAPI?: unknown }).electronAPI = originalApi
})

const used = () => document.querySelector('[data-api-credit-worker-used]') as HTMLElement
const remaining = () => document.querySelector('[data-api-credit-worker-remaining]') as HTMLElement
const field = (key: string) => document.querySelector(`[data-api-credit-worker-field="${key}"]`) as HTMLInputElement
const toggle = () => document.querySelector('[data-api-credit-worker-enabled]') as HTMLInputElement

async function renderLocal(settings: AppSettings = {} as AppSettings) {
  render(<ApiCreditWorkerSection settings={settings} />)
  await waitFor(() => expect(used().textContent).toBe('USD 4'))
}

describe('ApiCreditWorkerSection (T1167)', () => {
  it('defaults: the switch off, budget / billing day empty, margin 20; used / remaining / period from main', async () => {
    await renderLocal()
    expect(toggle().checked).toBe(false)
    expect(toggle().disabled).toBe(false)
    expect(field('apiCreditWorkerBudgetUsd').value).toBe('')
    expect(field('apiCreditWorkerBillingDay').value).toBe('')
    expect(field('apiCreditWorkerSafetyMarginPct').value).toBe('20')
    expect(remaining().textContent).toBe('USD 36')
    expect(document.querySelector('[data-api-credit-worker-period]')!.textContent).toBe('This period: from 2026-12-15, ends 2027-01-15')
    expect(screen.getByText(s.enabled)).toBeTruthy()
  })

  it('the switch saves through the settings store', async () => {
    const set = vi.spyOn(settingsStore, 'setApiCreditWorkerEnabled').mockImplementation(() => {})
    await renderLocal()
    fireEvent.click(toggle())
    expect(set).toHaveBeenCalledWith(true)
    cleanup()
    await renderLocal({ apiCreditWorkerEnabled: true } as AppSettings)
    expect(toggle().checked).toBe(true)
  })

  it('numbers: valid saved, empty → null (not set), out of range not saved with a message (never clamped)', async () => {
    const set = vi.spyOn(settingsStore, 'setApiCreditWorkerNumber').mockImplementation(() => true)
    await renderLocal()
    fireEvent.change(field('apiCreditWorkerBudgetUsd'), { target: { value: '25.5' } })
    fireEvent.change(field('apiCreditWorkerBillingDay'), { target: { value: '31' } })
    fireEvent.change(field('apiCreditWorkerSafetyMarginPct'), { target: { value: '0' } })
    expect(set.mock.calls).toEqual([['apiCreditWorkerBudgetUsd', 25.5], ['apiCreditWorkerBillingDay', 31], ['apiCreditWorkerSafetyMarginPct', 0]])
    set.mockClear()
    fireEvent.change(field('apiCreditWorkerBillingDay'), { target: { value: '32' } })
    fireEvent.change(field('apiCreditWorkerSafetyMarginPct'), { target: { value: '91' } })
    expect(set).not.toHaveBeenCalled()
    expect(document.querySelector('[data-api-credit-worker-invalid="apiCreditWorkerBillingDay"]')!.textContent).toBe(s.invalid)
    fireEvent.change(field('apiCreditWorkerBudgetUsd'), { target: { value: '' } })
    expect(set).toHaveBeenCalledWith('apiCreditWorkerBudgetUsd', null)
  })

  it('parse helpers', () => {
    expect(parseApiCreditWorkerField('apiCreditWorkerBudgetUsd', ' 12.25 ')).toEqual({ value: 12.25 })
    expect(parseApiCreditWorkerField('apiCreditWorkerBudgetUsd', '')).toEqual({ value: null })
    for (const bad of ['0', '-1', '1e3', 'x', '100000.01']) expect(parseApiCreditWorkerField('apiCreditWorkerBudgetUsd', bad), bad).toEqual({ invalid: true })
    expect(parseApiCreditWorkerField('apiCreditWorkerBillingDay', '1')).toEqual({ value: 1 })
    for (const bad of ['0', '32', '1.5']) expect(parseApiCreditWorkerField('apiCreditWorkerBillingDay', bad), bad).toEqual({ invalid: true })
    expect(parseApiCreditWorkerField('apiCreditWorkerSafetyMarginPct', '90')).toEqual({ value: 90 })
    expect(parseApiCreditWorkerField('apiCreditWorkerSafetyMarginPct', '91')).toEqual({ invalid: true })
    expect(parseApiCreditCalibration('7.5')).toBe(7.5)
    expect(parseApiCreditCalibration('0')).toBe(0)
    for (const bad of ['', '-1', 'x', '100001', '1e2']) expect(parseApiCreditCalibration(bad), bad).toBeNull()
  })

  it('calibration: in-page confirm (no window.confirm); cancel sends nothing; confirm calls main once and shows the new value', async () => {
    await renderLocal()
    const input = screen.getByLabelText(s.calibrateLabel) as HTMLInputElement
    fireEvent.change(input, { target: { value: '12.5' } })
    fireEvent.click(document.querySelector('[data-api-credit-worker-calibrate]') as HTMLButtonElement)
    const row = document.querySelector('[data-api-credit-worker-calibrate-confirm]') as HTMLElement
    expect(row.textContent).toContain('Set used this period to USD 12.5?')
    fireEvent.click(screen.getByRole('button', { name: en.common.cancel }))
    expect(document.querySelector('[data-api-credit-worker-calibrate-confirm]')).toBeNull()
    expect(api.calibrate).not.toHaveBeenCalled()

    fireEvent.click(document.querySelector('[data-api-credit-worker-calibrate]') as HTMLButtonElement)
    fireEvent.click(document.querySelector('[data-api-credit-worker-calibrate-yes]') as HTMLButtonElement)
    await waitFor(() => expect(used().textContent).toBe(`USD 12.5${s.calibrated}`))
    expect(api.calibrate).toHaveBeenCalledTimes(1)
    expect(api.calibrate).toHaveBeenCalledWith(12.5)
    expect(document.querySelector('[data-api-credit-worker-message="ok"]')!.textContent).toBe(s.calibrateDone)
    expect(confirmSpy).not.toHaveBeenCalled()
  })

  it('calibration: an invalid amount is refused in the page; a failed write is reported', async () => {
    await renderLocal()
    const input = screen.getByLabelText(s.calibrateLabel) as HTMLInputElement
    fireEvent.change(input, { target: { value: '-3' } })
    fireEvent.click(document.querySelector('[data-api-credit-worker-calibrate]') as HTMLButtonElement)
    expect(document.querySelector('[data-api-credit-worker-message="error"]')!.textContent).toBe(s.calibrateInvalid)
    expect(document.querySelector('[data-api-credit-worker-calibrate-confirm]')).toBeNull()
    api.calibrate.mockResolvedValueOnce({ ok: false, error: 'write-failed' })
    fireEvent.change(input, { target: { value: '3' } })
    fireEvent.click(document.querySelector('[data-api-credit-worker-calibrate]') as HTMLButtonElement)
    fireEvent.click(document.querySelector('[data-api-credit-worker-calibrate-yes]') as HTMLButtonElement)
    await waitFor(() => expect(document.querySelector('[data-api-credit-worker-message="error"]')!.textContent).toBe(s.calibrateFailed))
  })

  it('a remote-profile window: local only, everything disabled, main not asked', async () => {
    render(<ApiCreditWorkerSection settings={{} as AppSettings} targetOS="linux" />)
    await waitFor(() => expect(document.querySelector('[data-api-credit-worker-local-only]')).not.toBeNull())
    expect(toggle().disabled).toBe(true)
    for (const key of ['apiCreditWorkerBudgetUsd', 'apiCreditWorkerBillingDay', 'apiCreditWorkerSafetyMarginPct']) expect(field(key).disabled, key).toBe(true)
    expect((screen.getByLabelText(s.calibrateLabel) as HTMLInputElement).disabled).toBe(true)
    expect(used().textContent).toBe(s.unknown)
    expect(api.status).not.toHaveBeenCalled()
    cleanup()
    // a remote profile window (no targetOS, its profile is remote)
    resetLocalBatWindowCache()
    windowProfile = 'ssh-1'
    render(<ApiCreditWorkerSection settings={{} as AppSettings} />)
    await waitFor(() => expect(document.querySelector('[data-api-credit-worker-local-only]')).not.toBeNull())
    expect(toggle().disabled).toBe(true)
    expect(api.status).not.toHaveBeenCalled()
  })

  it('no budget → remaining "Not set"', async () => {
    api.status.mockResolvedValue({ ...STATUS, remainingUsdEstimate: null, settings: { ...STATUS.settings, budgetUsd: null } })
    await renderLocal()
    expect(remaining().textContent).toBe(s.notSet)
  })

  it('mounted in Settings → Advanced right after the key section', () => {
    const panel = fs.readFileSync(path.join(__dirname, '..', 'SettingsPanel.tsx'), 'utf8')
    const key = panel.indexOf('<ApiCreditKeySection targetOS={targetOS} />')
    const worker = panel.indexOf('<ApiCreditWorkerSection settings={settings} targetOS={targetOS} />')
    expect(key).toBeGreaterThan(-1)
    expect(worker).toBeGreaterThan(key)
    expect(panel.slice(key, worker)).not.toMatch(/<div className="settings-section">/)
  })

  it('the three locales have the same keys', () => {
    const keys = (o: Record<string, unknown>) => Object.keys(o).sort()
    expect(keys(zhTW.settings.apiCreditWorker)).toEqual(keys(en.settings.apiCreditWorker))
    expect(keys(zhCN.settings.apiCreditWorker)).toEqual(keys(en.settings.apiCreditWorker))
    for (const lang of [en, zhTW, zhCN]) for (const v of Object.values(lang.settings.apiCreditWorker)) expect(typeof v === 'string' && v.length > 0).toBe(true)
  })

  it('settings store: the switch and numbers (valid saved, null removes, invalid refused)', () => {
    const save = vi.spyOn(settingsStore as unknown as { save: () => void }, 'save').mockImplementation(() => {})
    settingsStore.setApiCreditWorkerEnabled(true)
    expect(settingsStore.getSettings().apiCreditWorkerEnabled).toBe(true)
    expect(settingsStore.setApiCreditWorkerNumber('apiCreditWorkerBudgetUsd', 30)).toBe(true)
    expect(settingsStore.getSettings().apiCreditWorkerBudgetUsd).toBe(30)
    expect(settingsStore.setApiCreditWorkerNumber('apiCreditWorkerBudgetUsd', 0)).toBe(false)
    expect(settingsStore.setApiCreditWorkerNumber('apiCreditWorkerBillingDay', 32)).toBe(false)
    expect(settingsStore.setApiCreditWorkerNumber('apiCreditWorkerSafetyMarginPct', 12.5)).toBe(false)
    expect(settingsStore.getSettings().apiCreditWorkerBudgetUsd).toBe(30)
    expect(settingsStore.setApiCreditWorkerNumber('apiCreditWorkerBudgetUsd', null)).toBe(true)
    expect(settingsStore.getSettings()).not.toHaveProperty('apiCreditWorkerBudgetUsd')
    settingsStore.setApiCreditWorkerEnabled(false)
    expect(save).toHaveBeenCalled()
  })
})

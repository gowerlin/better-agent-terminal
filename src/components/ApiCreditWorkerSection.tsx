/**
 * PLAN-079 W3 / T1167: Settings → Advanced → "API credit Worker" (after the API credit key section).
 * - The switch "Let Control Tower decide to use API credit" (off by default; `bat_whoami.apiCreditWorker.enabled`).
 * - The credit budget per billing period (USD; empty = not set), the billing day (1–31; empty = not set) and the safety
 *   margin (%; empty = the default 20). Saved in settings.json through the settings store; main reads them per request
 *   (`normalizeApiCreditWorkerSettings`, src/lib/api-credit-worker.ts). A value out of range is not saved (never
 *   clamped) and the field says why.
 * - Used / remaining this period (estimates, read-only) from main's ledger (`api-credit-worker:status`, local IPC).
 * - "Correct used this period from the Console": an amount → an in-page confirm row (no window.confirm, no Dialog) →
 *   `api-credit-worker:calibrate`.
 * The ledger and the key live on this machine: a remote-profile window shows the section disabled ("local only"), the
 * same local check as the key section. Numbers only — this component never sees a key.
 */
import { useCallback, useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { AppSettings } from '../types'
import { settingsStore } from '../stores/settings-store'
import { isLocalBatWindow } from '../lib/agy-plugin-install'
import {
  API_CREDIT_LEDGER_MAX_USD,
  API_CREDIT_WORKER_BILLING_DAY_MAX,
  API_CREDIT_WORKER_BILLING_DAY_MIN,
  API_CREDIT_WORKER_BUDGET_MAX_USD,
  API_CREDIT_WORKER_BUDGET_MIN_USD,
  API_CREDIT_WORKER_DEFAULT_SAFETY_MARGIN_PCT,
  API_CREDIT_WORKER_SAFETY_MARGIN_MAX_PCT,
  API_CREDIT_WORKER_SAFETY_MARGIN_MIN_PCT,
  isApiCreditCalibrationAmount,
  isApiCreditWorkerBillingDay,
  isApiCreditWorkerBudget,
  isApiCreditWorkerSafetyMargin,
  normalizeApiCreditWorkerSettings,
  type ApiCreditWorkerStatus,
} from '../lib/api-credit-worker'

type NumberKey = 'apiCreditWorkerBudgetUsd' | 'apiCreditWorkerBillingDay' | 'apiCreditWorkerSafetyMarginPct'
type Message = { kind: 'ok' | 'error'; text: string }

/**
 * The text of a number field → `{ value }` to save (null = empty: not set / default) or `{ invalid: true }` (pure).
 * Budget: a decimal; billing day and margin: an integer. Out of range → invalid (never clamped).
 */
export function parseApiCreditWorkerField(key: NumberKey, raw: string): { value: number | null } | { invalid: true } {
  const text = raw.trim()
  if (!text) return { value: null }
  if (key === 'apiCreditWorkerBudgetUsd') {
    if (!/^\d+(\.\d+)?$/.test(text)) return { invalid: true }
    const value = Number(text)
    return isApiCreditWorkerBudget(value) ? { value } : { invalid: true }
  }
  if (!/^\d+$/.test(text)) return { invalid: true }
  const value = Number(text)
  const ok = key === 'apiCreditWorkerBillingDay' ? isApiCreditWorkerBillingDay(value) : isApiCreditWorkerSafetyMargin(value)
  return ok ? { value } : { invalid: true }
}

/** An amount as typed for the calibration → USD, or null (pure). */
export function parseApiCreditCalibration(raw: string): number | null {
  const text = raw.trim()
  if (!/^\d+(\.\d+)?$/.test(text)) return null
  const value = Number(text)
  return isApiCreditCalibrationAmount(value) ? value : null
}

function formatUsd(value: number | null | undefined): string | null {
  return typeof value === 'number' && Number.isFinite(value) ? `USD ${value.toFixed(value >= 100 ? 2 : 4).replace(/0+$/, '').replace(/\.$/, '')}` : null
}

function NumberField({ field, label, placeholder, hint, saved, min, max, step, disabled }: Readonly<{
  field: NumberKey
  label: string
  placeholder: string
  hint?: string
  saved: number | null
  min: number
  max: number
  step: number | 'any'
  disabled: boolean
}>) {
  const { t } = useTranslation()
  const [draft, setDraft] = useState(saved === null ? '' : String(saved))
  const [invalid, setInvalid] = useState(false)
  useEffect(() => {
    setDraft(saved === null ? '' : String(saved))
    setInvalid(false)
  }, [saved])
  const id = `api-credit-worker-${field}`
  return (
    <div className="settings-group">
      <label htmlFor={id}>{label}</label>
      <input
        id={id}
        type="number"
        data-api-credit-worker-field={field}
        min={min}
        max={max}
        step={step}
        value={draft}
        placeholder={placeholder}
        disabled={disabled}
        aria-invalid={invalid || undefined}
        onChange={e => {
          setDraft(e.target.value)
          const parsed = parseApiCreditWorkerField(field, e.target.value)
          if ('invalid' in parsed) {
            setInvalid(true)
            return
          }
          setInvalid(false)
          settingsStore.setApiCreditWorkerNumber(field, parsed.value)
        }}
        style={{ width: '140px' }}
      />
      {invalid && (
        <p className="settings-hint" role="alert" data-api-credit-worker-invalid={field} style={{ color: 'var(--warning-color, #e8a838)' }}>
          {t('settings.apiCreditWorker.invalid')}
        </p>
      )}
      {hint && <p className="settings-hint">{hint}</p>}
    </div>
  )
}

export function ApiCreditWorkerSection({ settings, targetOS }: Readonly<{ settings: AppSettings; targetOS?: string | null }>) {
  const { t } = useTranslation()
  const [local, setLocal] = useState<boolean | null>(null)
  const [status, setStatus] = useState<ApiCreditWorkerStatus | null>(null)
  const [calibrationInput, setCalibrationInput] = useState('')
  const [confirming, setConfirming] = useState<number | null>(null)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState<Message | null>(null)

  const api = typeof window !== 'undefined' ? window.electronAPI?.apiCreditWorker : undefined
  const normalized = normalizeApiCreditWorkerSettings(settings)

  useEffect(() => {
    let alive = true
    if (targetOS) {
      setLocal(false)
    } else {
      void isLocalBatWindow().then(isLocal => { if (alive) setLocal(isLocal) })
    }
    return () => { alive = false }
  }, [targetOS])

  const refresh = useCallback(async () => {
    try {
      const next = await api?.status()
      setStatus(next && typeof next.usedUsd === 'number' ? next : null)
    } catch {
      setStatus(null)
    }
  }, [api])

  // the period and the remaining estimate depend on the settings: read again when they change
  useEffect(() => {
    if (local) void refresh()
  }, [local, refresh, normalized.budgetUsd, normalized.billingDay, normalized.safetyMarginPct])

  const disabled = local !== true || busy

  const askCalibrate = () => {
    const usd = parseApiCreditCalibration(calibrationInput)
    if (usd === null) {
      setMessage({ kind: 'error', text: t('settings.apiCreditWorker.calibrateInvalid') })
      return
    }
    setMessage(null)
    setConfirming(usd)
  }

  const calibrate = async () => {
    if (!api || confirming === null) return
    setBusy(true)
    try {
      const result = await api.calibrate(confirming)
      if (result?.ok) {
        setStatus(result.status)
        setCalibrationInput('')
        setMessage({ kind: 'ok', text: t('settings.apiCreditWorker.calibrateDone') })
      } else {
        setMessage({ kind: 'error', text: t(result?.error === 'invalid-amount' ? 'settings.apiCreditWorker.calibrateInvalid' : 'settings.apiCreditWorker.calibrateFailed') })
      }
    } catch {
      setMessage({ kind: 'error', text: t('settings.apiCreditWorker.calibrateFailed') })
    } finally {
      setConfirming(null)
      setBusy(false)
    }
  }

  const notSet = t('settings.apiCreditWorker.notSet')
  const unknown = t('settings.apiCreditWorker.unknown')
  const usedText = status ? `${formatUsd(status.usedUsd)}${status.calibrationOffsetUsd !== null ? t('settings.apiCreditWorker.calibrated') : ''}` : unknown
  const remainingText = status ? (formatUsd(status.remainingUsdEstimate) ?? notSet) : unknown

  return (
    <div className="settings-section api-credit-worker-settings" data-api-credit-worker-section>
      <h3>{t('settings.apiCreditWorker.title')}</h3>
      <p className="settings-hint">{t('settings.apiCreditWorker.hint')}</p>
      {local === false && (
        <p className="settings-hint" data-api-credit-worker-local-only>{t('settings.apiCreditWorker.localOnly')}</p>
      )}
      <div className="settings-group checkbox-group">
        <label>
          <input
            type="checkbox"
            data-api-credit-worker-enabled
            checked={normalized.enabled}
            disabled={disabled}
            onChange={e => settingsStore.setApiCreditWorkerEnabled(e.target.checked)}
          />
          {t('settings.apiCreditWorker.enabled')}
        </label>
      </div>
      <NumberField
        field="apiCreditWorkerBudgetUsd"
        label={t('settings.apiCreditWorker.budget')}
        placeholder={t('settings.apiCreditWorker.budgetPlaceholder')}
        saved={normalized.budgetUsd}
        min={API_CREDIT_WORKER_BUDGET_MIN_USD}
        max={API_CREDIT_WORKER_BUDGET_MAX_USD}
        step="any"
        disabled={disabled}
      />
      <NumberField
        field="apiCreditWorkerBillingDay"
        label={t('settings.apiCreditWorker.billingDay')}
        placeholder={t('settings.apiCreditWorker.billingDayPlaceholder')}
        hint={t('settings.apiCreditWorker.billingDayHint')}
        saved={normalized.billingDay}
        min={API_CREDIT_WORKER_BILLING_DAY_MIN}
        max={API_CREDIT_WORKER_BILLING_DAY_MAX}
        step={1}
        disabled={disabled}
      />
      <NumberField
        field="apiCreditWorkerSafetyMarginPct"
        label={t('settings.apiCreditWorker.safetyMargin')}
        placeholder={String(API_CREDIT_WORKER_DEFAULT_SAFETY_MARGIN_PCT)}
        saved={normalized.safetyMarginPct}
        min={API_CREDIT_WORKER_SAFETY_MARGIN_MIN_PCT}
        max={API_CREDIT_WORKER_SAFETY_MARGIN_MAX_PCT}
        step={1}
        disabled={disabled}
      />
      <div className="settings-group" data-api-credit-worker-usage>
        <label>
          {t('settings.apiCreditWorker.used')}
          <span data-api-credit-worker-used>{local === false ? unknown : usedText}</span>
        </label>
        <label>
          {t('settings.apiCreditWorker.remaining')}
          <span data-api-credit-worker-remaining>{local === false ? unknown : remainingText}</span>
        </label>
        {local === true && status && (
          <p className="settings-hint" data-api-credit-worker-period>
            {t('settings.apiCreditWorker.period', { start: status.periodStart.slice(0, 10) })}
            {status.periodEndsAt ? t('settings.apiCreditWorker.periodEnds', { end: status.periodEndsAt.slice(0, 10) }) : ''}
          </p>
        )}
      </div>
      <div className="settings-group">
        <label htmlFor="api-credit-worker-calibration">{t('settings.apiCreditWorker.calibrateLabel')}</label>
        <div style={{ display: 'flex', gap: 6, alignItems: 'center', flexWrap: 'wrap' }}>
          <input
            id="api-credit-worker-calibration"
            type="number"
            min={0}
            max={API_CREDIT_LEDGER_MAX_USD}
            step="any"
            value={calibrationInput}
            disabled={disabled || confirming !== null}
            placeholder={t('settings.apiCreditWorker.calibratePlaceholder')}
            onChange={e => setCalibrationInput(e.target.value)}
            onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); askCalibrate() } }}
            style={{ width: '160px' }}
          />
          <button type="button" className="action-btn" data-api-credit-worker-calibrate disabled={disabled || confirming !== null || !calibrationInput.trim()} onClick={askCalibrate}>
            {t('settings.apiCreditWorker.calibrate')}
          </button>
        </div>
        {confirming !== null && (
          <div className="settings-hint" data-api-credit-worker-calibrate-confirm style={{ display: 'flex', gap: 6, alignItems: 'center', flexWrap: 'wrap' }}>
            <span>{t('settings.apiCreditWorker.calibrateConfirm', { usd: confirming })}</span>
            <button type="button" className="action-btn" data-api-credit-worker-calibrate-yes disabled={busy} onClick={() => { void calibrate() }}>
              {t('settings.apiCreditWorker.calibrateConfirmYes')}
            </button>
            <button type="button" className="action-btn" disabled={busy} onClick={() => setConfirming(null)}>
              {t('common.cancel')}
            </button>
          </div>
        )}
      </div>
      {message && (
        <p className="settings-hint" role={message.kind === 'error' ? 'alert' : 'status'} data-api-credit-worker-message={message.kind}>
          {message.text}
        </p>
      )}
    </div>
  )
}

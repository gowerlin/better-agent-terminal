import { useCallback, useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { isLocalBatWindow } from '../lib/agy-plugin-install'

/**
 * PLAN-078 W1 / T1148: Settings → Advanced → "API credit key". Paste a key (password field) → main encrypts
 * it with safeStorage (electron/api-credit-key.ts); clear (in-page confirm, no window.confirm); test (one
 * `GET /v1/models`); current status. 🔴 The key goes to main once and never comes back: this component only
 * ever sees status / result codes, and drops the typed text after a successful save.
 * Only "API mode" tabs (W2) will use the key; every other tab keeps using the subscription.
 * The key lives on this machine: a remote-profile window shows the section disabled ("local only").
 */
type Status = { configured: boolean; reason?: 'plaintext-refused' | 'unavailable' | 'decrypt-failed' }
type Message = { kind: 'ok' | 'error'; text: string }

export function ApiCreditKeySection({ targetOS }: Readonly<{ targetOS?: string | null }>) {
  const { t } = useTranslation()
  const [local, setLocal] = useState<boolean | null>(null)
  const [status, setStatus] = useState<Status | null>(null)
  const [input, setInput] = useState('')
  const [busy, setBusy] = useState(false)
  const [confirmingClear, setConfirmingClear] = useState(false)
  const [message, setMessage] = useState<Message | null>(null)

  const api = typeof window !== 'undefined' ? window.electronAPI?.apiCredit : undefined

  const refresh = useCallback(async () => {
    try {
      const next = await api?.status()
      setStatus(next && typeof next.configured === 'boolean' ? next : null)
    } catch {
      setStatus(null)
    }
  }, [api])

  useEffect(() => {
    let alive = true
    if (targetOS) {
      setLocal(false)
    } else {
      void isLocalBatWindow().then(isLocal => { if (alive) setLocal(isLocal) })
    }
    return () => { alive = false }
  }, [targetOS])

  useEffect(() => {
    if (local) void refresh()
  }, [local, refresh])

  const disabled = local !== true || !api || busy

  const save = async () => {
    if (!api || !input.trim()) return
    setBusy(true)
    setMessage(null)
    try {
      const result = await api.set(input)
      if (result?.ok) {
        setInput('')
        setMessage({ kind: 'ok', text: t('settings.apiCredit.saved') })
      } else {
        setMessage({ kind: 'error', text: t(`settings.apiCredit.setError.${result?.error ?? 'unavailable'}`) })
      }
    } catch {
      setMessage({ kind: 'error', text: t('settings.apiCredit.setError.unavailable') })
    } finally {
      setBusy(false)
      void refresh()
    }
  }

  const clear = async () => {
    if (!api) return
    setBusy(true)
    setMessage(null)
    try {
      const result = await api.clear()
      setMessage(result?.ok
        ? { kind: 'ok', text: t('settings.apiCredit.cleared') }
        : { kind: 'error', text: t('settings.apiCredit.clearFailed') })
    } catch {
      setMessage({ kind: 'error', text: t('settings.apiCredit.clearFailed') })
    } finally {
      setConfirmingClear(false)
      setBusy(false)
      void refresh()
    }
  }

  const test = async () => {
    if (!api) return
    setBusy(true)
    setMessage(null)
    try {
      const result = await api.test()
      if (result?.result === 'ok') setMessage({ kind: 'ok', text: t('settings.apiCredit.testOk') })
      else if (result?.result === 'http') setMessage({ kind: 'error', text: t('settings.apiCredit.testHttp', { status: result.status }) })
      else if (result?.result === 'not-configured') setMessage({ kind: 'error', text: t('settings.apiCredit.testNotConfigured') })
      else setMessage({ kind: 'error', text: t('settings.apiCredit.testNetworkError') })
    } catch {
      setMessage({ kind: 'error', text: t('settings.apiCredit.testNetworkError') })
    } finally {
      setBusy(false)
    }
  }

  const statusText = !status
    ? t('settings.apiCredit.statusUnknown')
    : status.configured
      ? t('settings.apiCredit.statusConfigured')
      : status.reason
        ? t(`settings.apiCredit.reason.${status.reason}`)
        : t('settings.apiCredit.statusNotConfigured')
  const canStore = status?.reason !== 'plaintext-refused' && status?.reason !== 'unavailable'

  return (
    <div className="settings-section api-credit-settings" data-api-credit-section>
      <h3>{t('settings.apiCredit.title')}</h3>
      <p className="settings-hint">{t('settings.apiCredit.hint')}</p>
      <p className="settings-hint">{t('settings.apiCredit.workspaceHint')}</p>
      {local === false && (
        <p className="settings-hint" data-api-credit-local-only>{t('settings.apiCredit.localOnly')}</p>
      )}
      <div className="settings-group">
        <label>
          {t('settings.apiCredit.status')}{' '}
          <span data-api-credit-status={status ? (status.configured ? 'configured' : status.reason ?? 'not-configured') : 'unknown'}>
            {local === false ? t('settings.apiCredit.statusUnknown') : statusText}
          </span>
        </label>
      </div>
      <div className="settings-group">
        <label htmlFor="api-credit-key-input">{t('settings.apiCredit.inputLabel')}</label>
        <div style={{ display: 'flex', gap: 6, alignItems: 'center', flexWrap: 'wrap' }}>
          <input
            id="api-credit-key-input"
            type="password"
            autoComplete="off"
            spellCheck={false}
            value={input}
            disabled={disabled || !canStore}
            placeholder={t('settings.apiCredit.placeholder')}
            onChange={e => setInput(e.target.value)}
            onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); void save() } }}
            style={{ flex: 1, minWidth: 200 }}
          />
          <button type="button" className="action-btn" disabled={disabled || !canStore || !input.trim()} onClick={() => { void save() }}>
            {t('settings.apiCredit.save')}
          </button>
          <button type="button" className="action-btn" disabled={disabled || !status?.configured} onClick={() => { void test() }}>
            {t('settings.apiCredit.test')}
          </button>
          {!confirmingClear && (
            <button
              type="button"
              className="action-btn danger"
              disabled={disabled || (!status?.configured && status?.reason !== 'decrypt-failed')}
              onClick={() => { setMessage(null); setConfirmingClear(true) }}
            >
              {t('settings.apiCredit.clear')}
            </button>
          )}
        </div>
        {confirmingClear && (
          <div className="settings-group" data-api-credit-clear-confirm style={{ display: 'flex', gap: 6, alignItems: 'center', flexWrap: 'wrap' }}>
            <span>{t('settings.apiCredit.clearConfirm')}</span>
            <button type="button" className="action-btn danger" disabled={disabled} onClick={() => { void clear() }}>
              {t('settings.apiCredit.clearConfirmYes')}
            </button>
            <button type="button" className="action-btn" disabled={busy} onClick={() => setConfirmingClear(false)}>
              {t('common.cancel')}
            </button>
          </div>
        )}
        {message && (
          <p className="settings-hint" role="status" data-api-credit-message={message.kind}
            style={{ color: message.kind === 'ok' ? 'var(--success-color, #4caf50)' : 'var(--error-color, #f44336)' }}>
            {message.text}
          </p>
        )}
      </div>
    </div>
  )
}

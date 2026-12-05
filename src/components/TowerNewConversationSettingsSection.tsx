import React, { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { AppSettings } from '../types'
import {
  isValidTowerNewConvInt,
  normalizeTowerAutoNewConversationConfig,
  TOWER_NEW_CONV_CONTEXT_THRESHOLD_PCT_DEFAULT,
  TOWER_NEW_CONV_CONTEXT_THRESHOLD_PCT_MAX,
  TOWER_NEW_CONV_CONTEXT_THRESHOLD_PCT_MIN,
  TOWER_NEW_CONV_COUNTDOWN_SECONDS_DEFAULT,
  TOWER_NEW_CONV_COUNTDOWN_SECONDS_MAX,
  TOWER_NEW_CONV_COUNTDOWN_SECONDS_MIN,
  TOWER_NEW_CONV_IDLE_MINUTES_DEFAULT,
  TOWER_NEW_CONV_IDLE_MINUTES_MAX,
  TOWER_NEW_CONV_IDLE_MINUTES_MIN,
} from '../types/tower-new-conversation'
import { settingsStore } from '../stores/settings-store'

interface TowerNewConversationSettingsSectionProps {
  settings: AppSettings
}

interface IntFieldProps {
  id: string
  className: string
  label: string
  hint: string
  value: number
  min: number
  max: number
  onCommit: (next: number) => boolean
}

const ValidatedIntField: React.FC<IntFieldProps> = ({
  id,
  className,
  label,
  hint,
  value,
  min,
  max,
  onCommit,
}) => {
  const { t } = useTranslation()
  const [draft, setDraft] = useState<string>(String(value))
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    setDraft(String(value))
    setError(null)
  }, [value])

  const handleChange = (raw: string) => {
    setDraft(raw)
    const trimmed = raw.trim()
    if (!/^[+-]?\d+$/.test(trimmed)) {
      setError(t('settings.towerAutoNewConversationRangeError', { min, max }))
      return
    }
    const parsed = Number(trimmed)
    if (!isValidTowerNewConvInt(parsed, min, max)) {
      setError(t('settings.towerAutoNewConversationRangeError', { min, max }))
      return
    }
    if (!onCommit(parsed)) {
      setError(t('settings.towerAutoNewConversationRangeError', { min, max }))
      return
    }
    setError(null)
  }

  return (
    <div className="settings-group">
      <label htmlFor={id}>{label}</label>
      <input
        id={id}
        type="number"
        className={className}
        min={min}
        max={max}
        step={1}
        value={draft}
        aria-invalid={error ? 'true' : undefined}
        onChange={e => handleChange(e.target.value)}
        style={{ width: '100px' }}
      />
      {error && (
        <p
          className="settings-error"
          role="alert"
          style={{ color: 'var(--error-color, #f48771)', fontSize: '12px', margin: '4px 0 0' }}
        >
          {error}
        </p>
      )}
      <p className="settings-hint">{hint}</p>
    </div>
  )
}

/**
 * Settings → Advanced → Tower auto new conversation:
 * enable switch + context threshold (%), idle wait (minutes), and countdown (seconds).
 */
export const TowerNewConversationSettingsSection: React.FC<TowerNewConversationSettingsSectionProps> = ({ settings }) => {
  const { t } = useTranslation()
  const config = normalizeTowerAutoNewConversationConfig(settings)

  return (
    <div className="settings-section tower-new-conversation-settings">
      <h3>{t('settings.towerAutoNewConversationTitle')}</h3>
      <div className="settings-group checkbox-group">
        <label>
          <input
            type="checkbox"
            checked={config.enabled}
            onChange={e => settingsStore.setTowerAutoNewConversation(e.target.checked)}
          />
          {t('settings.towerAutoNewConversation')}
        </label>
        <p className="settings-hint">{t('settings.towerAutoNewConversationHint')}</p>
      </div>
      <ValidatedIntField
        id="tower-new-conv-context-threshold"
        className="tower-new-conv-threshold-input"
        label={t('settings.towerAutoNewConversationContextThreshold')}
        hint={t('settings.towerAutoNewConversationContextThresholdHint', {
          min: TOWER_NEW_CONV_CONTEXT_THRESHOLD_PCT_MIN,
          max: TOWER_NEW_CONV_CONTEXT_THRESHOLD_PCT_MAX,
          defaultValue: TOWER_NEW_CONV_CONTEXT_THRESHOLD_PCT_DEFAULT,
        })}
        value={config.contextThresholdPct}
        min={TOWER_NEW_CONV_CONTEXT_THRESHOLD_PCT_MIN}
        max={TOWER_NEW_CONV_CONTEXT_THRESHOLD_PCT_MAX}
        onCommit={v => settingsStore.setTowerAutoNewConversationContextThresholdPct(v)}
      />
      <ValidatedIntField
        id="tower-new-conv-idle-minutes"
        className="tower-new-conv-idle-input"
        label={t('settings.towerAutoNewConversationIdleMinutes')}
        hint={t('settings.towerAutoNewConversationIdleMinutesHint', {
          min: TOWER_NEW_CONV_IDLE_MINUTES_MIN,
          max: TOWER_NEW_CONV_IDLE_MINUTES_MAX,
          defaultValue: TOWER_NEW_CONV_IDLE_MINUTES_DEFAULT,
        })}
        value={config.idleMinutes}
        min={TOWER_NEW_CONV_IDLE_MINUTES_MIN}
        max={TOWER_NEW_CONV_IDLE_MINUTES_MAX}
        onCommit={v => settingsStore.setTowerAutoNewConversationIdleMinutes(v)}
      />
      <ValidatedIntField
        id="tower-new-conv-countdown-seconds"
        className="tower-new-conv-countdown-input"
        label={t('settings.towerAutoNewConversationCountdownSeconds')}
        hint={t('settings.towerAutoNewConversationCountdownSecondsHint', {
          min: TOWER_NEW_CONV_COUNTDOWN_SECONDS_MIN,
          max: TOWER_NEW_CONV_COUNTDOWN_SECONDS_MAX,
          defaultValue: TOWER_NEW_CONV_COUNTDOWN_SECONDS_DEFAULT,
        })}
        value={config.countdownSeconds}
        min={TOWER_NEW_CONV_COUNTDOWN_SECONDS_MIN}
        max={TOWER_NEW_CONV_COUNTDOWN_SECONDS_MAX}
        onCommit={v => settingsStore.setTowerAutoNewConversationCountdownSeconds(v)}
      />
    </div>
  )
}

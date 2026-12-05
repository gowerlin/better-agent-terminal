/**
 * Tower auto new conversation banner (D1287).
 *
 * Shown inside TerminalPanel for the tab that owns the swap:
 *   - `countdown`: live remaining seconds + Cancel button (keeps xterm focus/selection via onMouseDown)
 *   - `clearing` / `waiting-draft` / `starting`: progress notice (plus draft-wait explanation)
 *   - `clear-timeout` / `failed`: warning notice + system notification (once per failure event) + dismiss
 */
import React, { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import {
  cancelTowerNewConversation,
  clearTowerNewConversationStatus,
  useTowerNewConversation,
} from '../stores/tower-new-conversation-store'
import { workspaceStore } from '../stores/workspace-store'

interface TowerNewConversationBannerProps {
  terminalId: string
}

export const TowerNewConversationBanner: React.FC<TowerNewConversationBannerProps> = ({ terminalId }) => {
  const { t } = useTranslation()
  const status = useTowerNewConversation(terminalId)
  const [now, setNow] = useState(() => Date.now())
  const lastNotifiedRef = useRef<string | null>(null)

  const phase = status?.phase ?? null
  const deadlineAt = status?.deadlineAt

  // Tick every 500 ms while counting down so the seconds stay smooth.
  useEffect(() => {
    if (phase !== 'countdown' || typeof deadlineAt !== 'number') return
    setNow(Date.now())
    const timer = window.setInterval(() => setNow(Date.now()), 500)
    return () => window.clearInterval(timer)
  }, [phase, deadlineAt])

  // Show a system notification once per timeout / failure so an unattended user notices.
  useEffect(() => {
    if (!status || (status.phase !== 'clear-timeout' && status.phase !== 'failed')) {
      lastNotifiedRef.current = null
      return
    }
    const key = `${status.phase}:${status.failReason ?? ''}:${status.notifyHeld ? '1' : '0'}`
    if (lastNotifiedRef.current === key) return
    lastNotifiedRef.current = key
    const tabTitle = workspaceStore.getState().terminals.find(tm => tm.id === terminalId)?.title ?? terminalId.slice(0, 8)
    const body = status.phase === 'clear-timeout'
      ? t('towerNewConversation.clearTimeoutBody', { title: tabTitle })
      : status.failReason === 'no-client'
        ? t('towerNewConversation.noClientBody', { title: tabTitle })
        : t('towerNewConversation.startFailedBody', { title: tabTitle })
    try {
      new Notification(t('towerNewConversation.failedNotificationTitle'), { body })
    } catch { /* Notification unavailable */ }
  }, [status, terminalId, t])

  if (!status || !phase || phase === 'waiting-turn' || phase === 'waiting-idle') return null

  const seconds = phase === 'countdown' && typeof deadlineAt === 'number'
    ? Math.max(0, Math.ceil((deadlineAt - now) / 1000))
    : 0
  const countdownSource = status.countdownSource ?? 'settings'

  const isWarning = phase === 'clear-timeout' || phase === 'failed'

  let message: string
  if (phase === 'countdown') {
    const sourceLabel = countdownSource === 'tower'
      ? t('towerNewConversation.countdownSourceTower')
      : t('towerNewConversation.countdownSourceSettings')
    message = t('towerNewConversation.countdownBanner', { seconds, source: sourceLabel })
  } else if (phase === 'clearing') {
    message = t('towerNewConversation.clearingBanner')
  } else if (phase === 'waiting-draft') {
    message = t('towerNewConversation.waitingDraftBanner')
  } else if (phase === 'starting') {
    message = t('towerNewConversation.startingBanner')
  } else if (phase === 'clear-timeout') {
    message = t('towerNewConversation.clearTimeoutBanner')
  } else if (status.failReason === 'no-client') {
    message = t('towerNewConversation.noClientBanner')
  } else {
    message = t('towerNewConversation.startFailedBanner')
  }

  return (
    <div
      className={`tower-new-conv-banner${isWarning ? ' warning' : ''}`}
      role={isWarning ? 'alert' : 'status'}
      data-tower-new-conv-phase={phase}
      data-countdown-source={phase === 'countdown' ? countdownSource : undefined}
      data-countdown-seconds={phase === 'countdown' ? status.countdownSeconds : undefined}
      style={{
        position: 'absolute',
        top: 8,
        left: '50%',
        transform: 'translateX(-50%)',
        zIndex: 25,
        display: 'flex',
        alignItems: 'center',
        gap: 10,
        padding: '6px 12px',
        borderRadius: 6,
        fontSize: 12,
        maxWidth: 'calc(100% - 32px)',
        background: isWarning ? 'var(--warning-bg, #3a2b14)' : 'var(--bg-secondary, #252526)',
        color: 'var(--text-primary, #e6e6e6)',
        border: isWarning ? '1px solid var(--warning-color, #e8a838)' : '1px solid var(--border-color, #444)',
        boxShadow: '0 2px 10px rgba(0, 0, 0, 0.35)',
      }}
    >
      <span>{message}</span>
      {phase === 'countdown' && (
        <button
          type="button"
          className="tower-new-conv-cancel-btn"
          onMouseDown={e => e.preventDefault()}
          onClick={() => { void cancelTowerNewConversation(terminalId) }}
          style={{
            padding: '2px 8px',
            borderRadius: 4,
            border: '1px solid var(--border-color, #666)',
            background: 'var(--bg-tertiary, #3c3c3c)',
            color: 'var(--text-primary, #fff)',
            cursor: 'pointer',
            fontSize: 12,
            flexShrink: 0,
          }}
        >
          {t('towerNewConversation.cancel')}
        </button>
      )}
      {isWarning && (
        <button
          type="button"
          className="tower-new-conv-dismiss-btn"
          onMouseDown={e => e.preventDefault()}
          onClick={() => {
            if (phase === 'clear-timeout') void cancelTowerNewConversation(terminalId)
            else clearTowerNewConversationStatus(terminalId)
          }}
          style={{
            padding: '2px 8px',
            borderRadius: 4,
            border: '1px solid var(--border-color, #666)',
            background: 'var(--bg-tertiary, #3c3c3c)',
            color: 'var(--text-primary, #fff)',
            cursor: 'pointer',
            fontSize: 12,
            flexShrink: 0,
          }}
        >
          {t('towerNewConversation.dismiss')}
        </button>
      )}
    </div>
  )
}

import React, { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { TowerNewConversationStatusEvent } from '../types/tower-new-conversation'

interface TowerNewConversationThumbnailOverlayProps {
  status: TowerNewConversationStatusEvent | null
}

/**
 * Centered translucent mask overlay on the bottom terminal thumbnail during a Tower auto
 * new-conversation countdown, showing the remaining seconds in a large, high-contrast font
 * plus whether the countdown came from BAT settings or was specified by the Tower.
 */
export const TowerNewConversationThumbnailOverlay: React.FC<TowerNewConversationThumbnailOverlayProps> = ({ status }) => {
  const { t } = useTranslation()
  const [now, setNow] = useState(() => Date.now())

  const isCountdown = status?.phase === 'countdown' && typeof status.deadlineAt === 'number'
  const deadlineAt = status?.deadlineAt

  useEffect(() => {
    if (!isCountdown) return
    setNow(Date.now())
    const timer = window.setInterval(() => setNow(Date.now()), 500)
    return () => window.clearInterval(timer)
  }, [isCountdown, deadlineAt])

  if (!isCountdown || typeof deadlineAt !== 'number') return null

  const seconds = Math.max(0, Math.ceil((deadlineAt - now) / 1000))
  const source = status.countdownSource ?? 'settings'
  const sourceLabel = source === 'tower'
    ? t('towerNewConversation.countdownSourceTower')
    : t('towerNewConversation.countdownSourceSettings')

  return (
    <div
      className="tower-new-conv-overlay countdown"
      data-tower-new-conv="countdown"
      data-countdown-source={source}
      data-countdown-seconds={status.countdownSeconds}
      title={t('towerNewConversation.countdownBadgeTooltip')}
      style={{
        position: 'absolute',
        inset: 0,
        zIndex: 5,
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 2,
        background: 'rgba(15, 20, 30, 0.74)',
        backdropFilter: 'blur(2px)',
        color: '#ffffff',
        textAlign: 'center',
        padding: '4px 8px',
        userSelect: 'none',
      }}
    >
      <div
        className="tower-new-conv-overlay-seconds"
        style={{
          fontSize: '22px',
          fontWeight: 700,
          lineHeight: 1.05,
          letterSpacing: '0.02em',
          fontVariantNumeric: 'tabular-nums',
          color: 'var(--accent-color, #6ec1ff)',
          textShadow: '0 1px 6px rgba(0, 0, 0, 0.75)',
        }}
      >
        🔄 {seconds}s
      </div>
      <div
        className="tower-new-conv-overlay-source"
        style={{
          fontSize: '10px',
          fontWeight: 500,
          lineHeight: 1.15,
          color: 'rgba(255, 255, 255, 0.9)',
          textShadow: '0 1px 3px rgba(0, 0, 0, 0.7)',
        }}
      >
        {sourceLabel}
      </div>
    </div>
  )
}

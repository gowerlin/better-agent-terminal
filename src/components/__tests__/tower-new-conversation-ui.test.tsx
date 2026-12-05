/**
 * Tower auto new conversation UI & settingsStore tests:
 *   - settingsStore rejects out-of-range / non-integer values and saves valid integers
 *   - TowerNewConversationSettingsSection shows defaults, saves valid integers, and blocks out-of-range inputs with error
 *   - TowerNewConversationBanner displays actual remaining seconds and source (settings vs tower)
 *   - TerminalThumbnail renders a large centered mask overlay during countdown (not top-right header badge)
 *     and preserves click bubbling
 */
import { act } from 'react'
import { afterAll, afterEach, beforeAll, describe, expect, test, vi } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import i18n from '../../i18n'
import { settingsStore } from '../../stores/settings-store'
import { TowerNewConversationSettingsSection } from '../TowerNewConversationSettingsSection'
import { TowerNewConversationBanner } from '../TowerNewConversationBanner'
import { TerminalThumbnail, clearPreviewCache } from '../TerminalThumbnail'
import {
  applyTowerNewConversationStatus,
  resetTowerNewConversationStore,
} from '../../stores/tower-new-conversation-store'
import type { TerminalInstance } from '../../types'
import en from '../../locales/en.json'
import zhTW from '../../locales/zh-TW.json'

const saveSpy = vi.fn(async () => true)

beforeAll(async () => {
  vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} })
  await i18n.changeLanguage('en')
  ;(window as unknown as { electronAPI: unknown }).electronAPI = {
    debug: { log: vi.fn() },
    settings: { save: saveSpy, load: vi.fn(async () => null) },
    pty: {
      onOutput: vi.fn(() => () => {}),
      onNewConversationStatus: vi.fn(() => () => {}),
      newConversationList: vi.fn(async () => []),
      newConversationCancel: vi.fn(async () => true),
    },
    claude: { onMessage: vi.fn(() => () => {}), onStream: vi.fn(() => () => {}) },
    agent: { getDefinition: vi.fn(async () => null) },
  }
})

afterEach(async () => {
  act(() => resetTowerNewConversationStore())
  saveSpy.mockClear()
  settingsStore.setTowerAutoNewConversation(false)
  settingsStore.setTowerAutoNewConversationContextThresholdPct(25)
  settingsStore.setTowerAutoNewConversationIdleMinutes(30)
  settingsStore.setTowerAutoNewConversationCountdownSeconds(60)
  saveSpy.mockClear()
  await i18n.changeLanguage('en')
})

afterAll(() => {
  vi.unstubAllGlobals()
})

const term = (id: string): TerminalInstance => ({
  id, workspaceId: 'ws', type: 'terminal', title: `Tower ${id}`, cwd: '/tmp/ws', scrollbackBuffer: [],
})

describe('settingsStore Tower auto new conversation setters', () => {
  test('accepts valid integers within range and rejects out-of-range / non-integer values', () => {
    expect(settingsStore.setTowerAutoNewConversationContextThresholdPct(40)).toBe(true)
    expect(settingsStore.getSettings().towerAutoNewConversationContextThresholdPct).toBe(40)
    expect(settingsStore.setTowerAutoNewConversationContextThresholdPct(4)).toBe(false)
    expect(settingsStore.setTowerAutoNewConversationContextThresholdPct(96)).toBe(false)
    expect(settingsStore.setTowerAutoNewConversationContextThresholdPct(25.5)).toBe(false)
    expect(settingsStore.getSettings().towerAutoNewConversationContextThresholdPct).toBe(40)

    expect(settingsStore.setTowerAutoNewConversationIdleMinutes(15)).toBe(true)
    expect(settingsStore.getSettings().towerAutoNewConversationIdleMinutes).toBe(15)
    expect(settingsStore.setTowerAutoNewConversationIdleMinutes(0)).toBe(false)
    expect(settingsStore.setTowerAutoNewConversationIdleMinutes(241)).toBe(false)
    expect(settingsStore.setTowerAutoNewConversationIdleMinutes(10.2)).toBe(false)
    expect(settingsStore.getSettings().towerAutoNewConversationIdleMinutes).toBe(15)

    expect(settingsStore.setTowerAutoNewConversationCountdownSeconds(90)).toBe(true)
    expect(settingsStore.getSettings().towerAutoNewConversationCountdownSeconds).toBe(90)
    expect(settingsStore.setTowerAutoNewConversationCountdownSeconds(4)).toBe(false)
    expect(settingsStore.setTowerAutoNewConversationCountdownSeconds(601)).toBe(false)
    expect(settingsStore.setTowerAutoNewConversationCountdownSeconds(60.5)).toBe(false)
    expect(settingsStore.getSettings().towerAutoNewConversationCountdownSeconds).toBe(90)
  })
})

describe('TowerNewConversationSettingsSection', () => {
  test('displays defaults, saves valid integer edits, and blocks out-of-range values with an alert', () => {
    render(<TowerNewConversationSettingsSection settings={settingsStore.getSettings()} />)

    const thresholdInput = screen.getByLabelText(en.settings.towerAutoNewConversationContextThreshold) as HTMLInputElement
    const idleInput = screen.getByLabelText(en.settings.towerAutoNewConversationIdleMinutes) as HTMLInputElement
    const countdownInput = screen.getByLabelText(en.settings.towerAutoNewConversationCountdownSeconds) as HTMLInputElement

    expect(thresholdInput.value).toBe('25')
    expect(idleInput.value).toBe('30')
    expect(countdownInput.value).toBe('60')

    // Valid edits persist
    fireEvent.change(thresholdInput, { target: { value: '45' } })
    fireEvent.change(idleInput, { target: { value: '12' } })
    fireEvent.change(countdownInput, { target: { value: '120' } })
    expect(settingsStore.getSettings().towerAutoNewConversationContextThresholdPct).toBe(45)
    expect(settingsStore.getSettings().towerAutoNewConversationIdleMinutes).toBe(12)
    expect(settingsStore.getSettings().towerAutoNewConversationCountdownSeconds).toBe(120)
    expect(screen.queryAllByRole('alert')).toHaveLength(0)

    // Out-of-range / non-integer edits are blocked and show range error
    fireEvent.change(thresholdInput, { target: { value: '99' } })
    fireEvent.change(idleInput, { target: { value: '0' } })
    fireEvent.change(countdownInput, { target: { value: '15.5' } })

    expect(settingsStore.getSettings().towerAutoNewConversationContextThresholdPct).toBe(45)
    expect(settingsStore.getSettings().towerAutoNewConversationIdleMinutes).toBe(12)
    expect(settingsStore.getSettings().towerAutoNewConversationCountdownSeconds).toBe(120)
    const alerts = screen.getAllByRole('alert')
    expect(alerts).toHaveLength(3)
    expect(alerts[0].textContent).toContain('5')
    expect(alerts[0].textContent).toContain('95')
    expect(alerts[1].textContent).toContain('1')
    expect(alerts[1].textContent).toContain('240')
    expect(alerts[2].textContent).toContain('5')
    expect(alerts[2].textContent).toContain('600')
  })
})

describe('TowerNewConversationBanner countdown source display', () => {
  test('displays actual seconds and source label (settings vs tower) in en and zh-TW', async () => {
    const deadlineAt = Date.now() + 15_000
    act(() => {
      applyTowerNewConversationStatus({
        terminalId: 'tw-1',
        phase: 'countdown',
        deadlineAt,
        countdownSeconds: 15,
        countdownSource: 'tower',
      })
    })
    const { rerender } = render(<TowerNewConversationBanner terminalId="tw-1" />)
    const banner = screen.getByRole('status')
    expect(banner.getAttribute('data-countdown-source')).toBe('tower')
    expect(banner.textContent).toContain('15')
    expect(banner.textContent).toContain(en.towerNewConversation.countdownSourceTower)

    // Switch to settings source + zh-TW
    await act(async () => {
      await i18n.changeLanguage('zh-TW')
      applyTowerNewConversationStatus({
        terminalId: 'tw-1',
        phase: 'countdown',
        deadlineAt: Date.now() + 45_000,
        countdownSeconds: 45,
        countdownSource: 'settings',
      })
    })
    rerender(<TowerNewConversationBanner terminalId="tw-1" />)
    const zhBanner = screen.getByRole('status')
    expect(zhBanner.getAttribute('data-countdown-source')).toBe('settings')
    expect(zhBanner.textContent).toContain('45')
    expect(zhBanner.textContent).toContain(zhTW.towerNewConversation.countdownSourceSettings)
  })
})

describe('TerminalThumbnail centered countdown mask overlay', () => {
  test('shows large centered overlay over thumbnail during countdown (not in header badge) and preserves clicks', () => {
    const t = term('tw-thumb')
    const onClick = vi.fn()
    clearPreviewCache(t.id)
    act(() => {
      applyTowerNewConversationStatus({
        terminalId: t.id,
        phase: 'countdown',
        deadlineAt: Date.now() + 18_000,
        countdownSeconds: 18,
        countdownSource: 'tower',
      })
    })

    render(<TerminalThumbnail terminal={t} isActive={false} onClick={onClick} />)
    const thumb = screen.getByText(t.title).closest('.thumbnail') as HTMLElement

    // Header badge must NOT be shown for countdown
    expect(thumb.querySelector('.tower-new-conv-badge')).toBeNull()

    // Centered mask overlay MUST be shown with large seconds + source
    const overlay = thumb.querySelector('.tower-new-conv-overlay') as HTMLElement
    expect(overlay).not.toBeNull()
    expect(overlay.getAttribute('data-tower-new-conv')).toBe('countdown')
    expect(overlay.getAttribute('data-countdown-source')).toBe('tower')
    expect(overlay.style.position).toBe('absolute')
    const secondsEl = overlay.querySelector('.tower-new-conv-overlay-seconds') as HTMLElement
    expect(secondsEl.textContent).toContain('18s')
    expect(Number.parseInt(secondsEl.style.fontSize, 10)).toBeGreaterThanOrEqual(20)
    expect(overlay.querySelector('.tower-new-conv-overlay-source')?.textContent).toBe(en.towerNewConversation.countdownSourceTower)

    // Clicking overlay bubbles up to thumbnail onClick
    fireEvent.click(overlay)
    expect(onClick).toHaveBeenCalledTimes(1)

    // When moving to clearing phase, overlay disappears and compact header badge appears
    act(() => {
      applyTowerNewConversationStatus({ terminalId: t.id, phase: 'clearing' })
    })
    expect(thumb.querySelector('.tower-new-conv-overlay')).toBeNull()
    expect(thumb.querySelector('.tower-new-conv-badge')?.textContent).toBe('🔄')
  })
})

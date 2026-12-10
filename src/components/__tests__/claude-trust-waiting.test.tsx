/**
 * BUG-272 / T1097 (U-178, D819): a claude tab stopped at its folder trust prompt (`blockedReason: 'trust'`
 * in `terminal:attention-changed`) shows the "waits for the user" ⚠️ on its thumbnail — a Worker's badge
 * too — with a tooltip saying claude asks whether to trust the folder; the workspace row of another
 * workspace shows it as well (`WorkspaceWaitingBadge`, the same `waitingSummary`). Clearing the event
 * removes it.
 */
import { act } from 'react'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, test, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import i18n from '../../i18n'
import en from '../../locales/en.json'
import { ThumbnailBar } from '../ThumbnailBar'
import { WorkspaceWaitingBadge } from '../WorkspaceWaitingBadge'
import { resetTerminalAttention, setTerminalAttention } from '../../stores/terminal-attention-store'
import { workspaceStore } from '../../stores/workspace-store'
import type { TerminalAttentionEvent } from '../../lib/terminal-attention'
import type { TerminalInstance } from '../../types'

const replay = vi.hoisted(() => ({ requestPtyReplay: vi.fn() }))
vi.mock('../../lib/pty-replay', () => replay)

/** Any electronAPI call resolves to undefined, any `on*` returns an unsubscribe (as sidebar-waiting-badge.test.tsx). */
function permissiveApi(): unknown {
  const leaf = (name: string) => vi.fn((..._args: unknown[]) => (name.startsWith('on') ? () => {} : Promise.resolve(undefined)))
  const namespace = () => {
    const cache: Record<string, unknown> = {}
    return new Proxy(cache, {
      get(target, prop) {
        if (typeof prop !== 'string' || prop === 'then') return undefined
        if (!(prop in target)) target[prop] = leaf(prop)
        return target[prop]
      },
    })
  }
  const namespaces: Record<string, unknown> = {}
  return new Proxy(namespaces, {
    get(target, prop) {
      if (typeof prop !== 'string' || prop === 'then') return undefined
      if (!(prop in target)) target[prop] = namespace()
      return target[prop]
    },
  })
}

beforeAll(async () => {
  vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} })
  await i18n.changeLanguage('en')
})

afterAll(() => {
  vi.unstubAllGlobals()
})

beforeEach(() => {
  resetTerminalAttention()
  ;(window as unknown as { electronAPI: unknown }).electronAPI = permissiveApi()
})

afterEach(() => {
  resetTerminalAttention()
})

const term = (id: string, title: string, extra: Partial<TerminalInstance> = {}): TerminalInstance => ({
  id, workspaceId: 'ws', type: 'terminal', title, cwd: '/tmp/ws', scrollbackBuffer: [], ...extra,
})
const T = new Date(2026, 11, 10, 20, 30).getTime()
const clock = (epoch: number) => new Date(epoch).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
const trust = (id: string): TerminalAttentionEvent => ({ id, blockedReason: 'trust', blockedSince: T, pendingQuestions: 0 })
const tooltip = () => en.workerTabs.blockedTooltip.trust.replace('{{time}}', clock(T))

function renderBar(terminals: TerminalInstance[]) {
  render(
    <ThumbnailBar
      terminals={terminals}
      focusedTerminalId={null}
      onFocus={() => {}}
      showAddButton={true}
      onCloseWorker={vi.fn()}
      onCloseReportedWorkers={vi.fn()}
    />,
  )
}

const thumbnailOf = (title: string) => screen.getByText(title).closest('.thumbnail') as HTMLElement

describe('claude folder trust prompt → "waits for the user" ⚠️ (T1097)', () => {
  test('a claude tab: ⚠️ with the trust tooltip; cleared → gone', () => {
    renderBar([term('cl', 'Trust tab', { agentPreset: 'claude-cli' })])
    act(() => setTerminalAttention(trust('cl')))
    const badge = thumbnailOf('Trust tab').querySelector('[data-attention="blocked"]') as HTMLElement
    expect(badge).not.toBeNull()
    expect(badge.getAttribute('data-blocked-reason')).toBe('trust')
    expect(badge.getAttribute('title')).toBe(tooltip())
    expect(badge.getAttribute('title')).toContain('trust this folder')
    act(() => setTerminalAttention({ id: 'cl', pendingQuestions: 0 }))
    expect(thumbnailOf('Trust tab').querySelector('[data-attention="blocked"]')).toBeNull()
  })

  test('a dispatched Worker: its badge is ⚠️ with the same tooltip', () => {
    renderBar([term('wk', 'Worker T0001', { agentPreset: 'claude-cli', towerTerminalId: 'tw', workorder: 'T0001' })])
    act(() => setTerminalAttention(trust('wk')))
    const badge = thumbnailOf('Worker T0001').querySelector('.worker-badge') as HTMLElement
    expect(badge.getAttribute('data-blocked-reason')).toBe('trust')
    expect(badge.getAttribute('title')).toContain(tooltip())
  })

  test('the workspace row of another workspace shows ⚠️ and names the tab', () => {
    const active = workspaceStore.addWorkspace('T1097-active', '/tmp/t1097-a')
    const other = workspaceStore.addWorkspace('T1097-other', '/tmp/t1097-b')
    try {
      const tab = workspaceStore.addTerminal(other.id, 'claude-cli')
      workspaceStore.setAutoTitle(tab.id, 'Trust tab')
      workspaceStore.setActiveWorkspace(active.id)
      render(<WorkspaceWaitingBadge workspace={other} onSelectWorkspace={vi.fn()} />)
      act(() => setTerminalAttention(trust(tab.id)))
      const mark = document.body.querySelector('[title]') as HTMLElement
      expect(mark).not.toBeNull()
      expect(mark.textContent).toContain('⚠️')
      expect(mark.getAttribute('title')).toContain(`• Trust tab: ${tooltip()}`)
      act(() => setTerminalAttention({ id: tab.id, pendingQuestions: 0 }))
      // D203: the wait ended unseen → only the faded ⚠️ is left, no longer the waiting line
      const after = document.body.querySelector('[title]') as HTMLElement
      expect(after.getAttribute('title')).not.toContain(tooltip())
      expect(after.className).toContain('missed')
    } finally {
      workspaceStore.removeWorkspace(active.id)
      workspaceStore.removeWorkspace(other.id)
    }
  })
})

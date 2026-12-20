/**
 * PLAN-078 W2 / T1153: the API credit terminal tab in the renderer.
 *   - "+" → 「終端 ▸」 submenu: "Terminal (API credit)" last; disabled with the reason (no key, a remote window)
 *   - the fixed "API" badge (ApiCreditBadge); shown on an API tab's thumbnail-style title
 *   - useApiCreditTerminal: the reason from `apiCredit.status()` / the window kind; a refusal → toast + tab notice;
 *     claude's custom API key prompt in an API tab → one hint (read only: nothing written to the PTY)
 *   - the three locales have the same apiCreditTab keys
 */
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, fireEvent, render, renderHook, screen, waitFor } from '@testing-library/react'
import i18n from '../../i18n'
import en from '../../locales/en.json'
import zhTW from '../../locales/zh-TW.json'
import zhCN from '../../locales/zh-CN.json'
import { ThumbnailBar } from '../ThumbnailBar'
import { ApiCreditBadge } from '../ApiCreditBadge'
import { useApiCreditTerminal } from '../useApiCreditTerminal'
import { resetLocalBatWindowCache } from '../../lib/agy-plugin-install'
import { createPtyWithReplay, registerPtyNoticeSink, resetPtyReplayRegistry } from '../../lib/pty-replay'
import { API_CREDIT_BADGE_COLOR } from '../../lib/credit-mode'
import type { TerminalInstance } from '../../types'

beforeAll(async () => {
  vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} })
  await i18n.changeLanguage('en')
})

afterAll(async () => {
  vi.unstubAllGlobals()
  await i18n.changeLanguage('en')
})

function openTerminalSubmenu(props: Partial<Parameters<typeof ThumbnailBar>[0]>) {
  render(
    <ThumbnailBar terminals={[]} focusedTerminalId={null} onFocus={() => {}} onAddTerminal={() => {}} showAddButton={true} {...props} />,
  )
  fireEvent.click(screen.getByTitle(en.terminal.addTerminalOrAgent))
  const terminalItem = Array.from(document.querySelectorAll('.thumbnail-add-menu-item'))
    .find(el => el.textContent?.includes(en.terminal.terminalLabel)) as HTMLElement
  fireEvent.mouseEnter(terminalItem)
}

const apiItem = () => document.querySelector('[data-add-menu="api-credit-terminal"]') as HTMLElement | null

describe('"+" menu item', () => {
  it('enabled: last in the shell submenu, with the badge; click → onAdd; the menu opening asks for a refresh', () => {
    const onAdd = vi.fn()
    const onMenuOpen = vi.fn()
    openTerminalSubmenu({ onAddTerminalWithShell: () => {}, apiCreditTerminal: { onAdd, onMenuOpen } })
    expect(onMenuOpen).toHaveBeenCalled()
    const item = apiItem()!
    expect(item).not.toBeNull()
    expect(item.textContent).toContain(en.apiCreditTab.menuItem)
    expect(item.parentElement?.lastElementChild).toBe(item)
    expect(item.querySelector('.api-credit-badge')?.textContent).toBe('API')
    fireEvent.click(item)
    expect(onAdd).toHaveBeenCalledTimes(1)
  })

  it('disabled: shows the reason and does nothing on click', () => {
    const onAdd = vi.fn()
    openTerminalSubmenu({ apiCreditTerminal: { onAdd, disabledReason: en.apiCreditTab.disabledRemote } })
    const item = apiItem()!
    expect(item.getAttribute('aria-disabled')).toBe('true')
    expect(item.textContent).toContain(en.apiCreditTab.disabledRemote)
    fireEvent.click(item)
    expect(onAdd).not.toHaveBeenCalled()
  })

  it('without the prop the submenu is exactly as before (no API item)', () => {
    openTerminalSubmenu({ onAddTerminalWithShell: () => {} })
    expect(apiItem()).toBeNull()
  })
})

describe('ApiCreditBadge', () => {
  it('fixed text and colour, with the tooltip', () => {
    render(<ApiCreditBadge />)
    const badge = document.querySelector('.api-credit-badge') as HTMLElement
    expect(badge.textContent).toBe('API')
    expect(badge.getAttribute('title')).toBe(en.apiCreditTab.badgeTooltip)
    expect(badge.style.backgroundColor).not.toBe('')
    expect(API_CREDIT_BADGE_COLOR).toMatch(/^#[0-9a-f]{6}$/i)
  })
})

describe('useApiCreditTerminal', () => {
  let outputListener: ((id: string, data: string) => void) | null
  const write = vi.fn()
  let status: { configured: boolean; reason?: string }
  let profileId: string | null

  beforeEach(() => {
    outputListener = null
    write.mockClear()
    status = { configured: true }
    profileId = null
    resetLocalBatWindowCache()
    ;(window as unknown as { electronAPI: unknown }).electronAPI = {
      debug: { log: vi.fn() },
      app: { getWindowProfile: async () => profileId },
      profile: { listLocal: async () => ({ profiles: [{ id: 'remote-1', type: 'remote' }] }) },
      apiCredit: { status: vi.fn(async () => status) },
      pty: {
        write,
        create: vi.fn(async () => ({ ok: false, created: false, code: 'AUTH_TOKEN_INHERITED' })),
        onOutput: (cb: (id: string, data: string) => void) => { outputListener = cb; return () => { outputListener = null } },
        onExit: () => () => {},
      },
    }
  })

  afterEach(() => {
    resetPtyReplayRegistry()
    resetLocalBatWindowCache()
  })

  const tab = (id: string, extra: Partial<TerminalInstance> = {}): TerminalInstance =>
    ({ id, workspaceId: 'ws', type: 'terminal', title: 't', cwd: '/', scrollbackBuffer: [], ...extra })

  it('local window with a key → enabled; no key → the reason; a remote connection → local only', async () => {
    const toast = vi.fn()
    const { result, rerender } = renderHook(({ remote }) => useApiCreditTerminal('ws', [], remote, toast), { initialProps: { remote: false } })
    await waitFor(() => expect(result.current.disabledReason).toBeUndefined())
    status = { configured: false, reason: 'decrypt-failed' }
    await act(async () => { result.current.refresh() })
    await waitFor(() => expect(result.current.disabledReason).toBe(en.settings.apiCredit.reason['decrypt-failed']))
    status = { configured: false }
    expect(await act(async () => result.current.checkBeforeAdd())).toBe(false)
    expect(toast).toHaveBeenCalledWith(en.apiCreditTab.disabledNoKey, 'warning', expect.any(Number))
    rerender({ remote: true })
    expect(result.current.disabledReason).toBe(en.apiCreditTab.disabledRemote)
  })

  it('a remote profile window → local only (the key status is not even asked)', async () => {
    profileId = 'remote-1'
    const { result } = renderHook(() => useApiCreditTerminal('ws', [], false, vi.fn()))
    await waitFor(() => expect(result.current.disabledReason).toBe(en.apiCreditTab.disabledRemote))
    const api = (window as unknown as { electronAPI: { apiCredit: { status: ReturnType<typeof vi.fn> } } }).electronAPI
    expect(api.apiCredit.status).not.toHaveBeenCalled()
  })

  it('a refusal of this workspace\'s API tab → toast + notice in the tab', async () => {
    const toast = vi.fn()
    renderHook(() => useApiCreditTerminal('ws', [], false, toast))
    const notice = vi.fn()
    registerPtyNoticeSink('x1', notice)
    await createPtyWithReplay({ id: 'x1', cwd: '/', type: 'terminal', workspaceId: 'ws', creditMode: 'api' })
    expect(toast).toHaveBeenCalledWith(en.apiCreditTab.refused.AUTH_TOKEN_INHERITED, 'warning', expect.any(Number))
    expect(notice).toHaveBeenCalledWith(expect.stringContaining(en.apiCreditTab.refused.AUTH_TOKEN_INHERITED))
  })

  it("claude's custom key prompt in an API tab → one hint; plain tabs ignored; nothing written to the PTY", async () => {
    const toast = vi.fn()
    renderHook(() => useApiCreditTerminal('ws', [tab('api-1', { creditMode: 'api' }), tab('plain-1')], false, toast))
    await waitFor(() => expect(outputListener).not.toBeNull())
    const prompt = 'Detected a custom API key in your environment\r\nDo you want to use this API key?\r\n'
    act(() => { outputListener!('plain-1', prompt) })
    expect(toast).not.toHaveBeenCalledWith(en.apiCreditTab.claudePromptHint, expect.anything(), expect.anything())
    act(() => { outputListener!('api-1', prompt) })
    act(() => { outputListener!('api-1', prompt) })
    expect(toast.mock.calls.filter(c => c[0] === en.apiCreditTab.claudePromptHint)).toHaveLength(1)
    expect(write).not.toHaveBeenCalled()
  })
})

describe('locales', () => {
  const keys = (obj: unknown, prefix = ''): string[] => Object.entries(obj as Record<string, unknown>)
    .flatMap(([k, v]) => (v && typeof v === 'object' ? keys(v, `${prefix}${k}.`) : [`${prefix}${k}`])).sort()
  it('apiCreditTab has the same keys in en / zh-TW / zh-CN, one per refusal code', () => {
    expect(keys(zhTW.apiCreditTab)).toEqual(keys(en.apiCreditTab))
    expect(keys(zhCN.apiCreditTab)).toEqual(keys(en.apiCreditTab))
    expect(Object.keys(en.apiCreditTab.refused).sort()).toEqual(['API_KEY_UNAVAILABLE', 'API_MODE_LOCAL_ONLY', 'AUTH_TOKEN_INHERITED'])
  })
})

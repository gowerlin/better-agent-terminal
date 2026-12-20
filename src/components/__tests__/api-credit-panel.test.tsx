/**
 * PLAN-078 W5 / T1157: the API credit Claude Agent panel in the renderer.
 *   - pure helpers (src/lib/credit-mode.ts "Claude Agent panel" section): the flag in start / resume arguments (nothing
 *     for a plain panel), proxied refusal, the `claude:error` text round trip, the `apiKeySource` label
 *   - "+" menu: "Claude Agent (API credit)" right after Claude Agent (end of the agents otherwise), with the badge;
 *     disabled with the reason; absent without the prop (menu exactly as before)
 *   - openApiCreditPanel: no panel when the check fails; else a claude-code panel with the flag and the " · API" title
 *   - reportPanelCreditRefused: a panel that never ran is removed; one with a conversation stays; listeners + toast
 *   - saved / loaded with the flag only (no key); the three locales have the same apiCreditPanel keys
 *   - ClaudeAgentPanel source guards: start / resume / `/resume` / fork carry the flag; header items only for an API panel
 */
import * as fs from 'fs'
import * as path from 'path'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, renderHook, screen } from '@testing-library/react'
import i18n from '../../i18n'
import en from '../../locales/en.json'
import zhTW from '../../locales/zh-TW.json'
import zhCN from '../../locales/zh-CN.json'
import { ThumbnailBar } from '../ThumbnailBar'
import { onPanelCreditRefused, openApiCreditPanel, reportPanelCreditRefused } from '../apiCreditPanel'
import { useApiCreditTerminal } from '../useApiCreditTerminal'
import { resetLocalBatWindowCache } from '../../lib/agy-plugin-install'
import { workspaceStore } from '../../stores/workspace-store'
import {
  API_CREDIT_PANEL_PRESET, API_CREDIT_TITLE_SUFFIX, API_KEY_UNAVAILABLE, API_MODE_LOCAL_ONLY, AUTH_TOKEN_INHERITED,
  PANEL_RESUME_CREDIT_ARG, isPanelCreditRefusal, panelApiKeySourceLabel, panelCreditErrorText, panelCreditModeProxyRefusal,
  panelCreditRefusalCodeOf, panelCreditResumeArgs, panelCreditStartFields, requestsPanelCreditMode,
} from '../../lib/credit-mode'
import type { AgentDefinition } from '../../types/agent-runtime'

beforeAll(async () => {
  vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} })
  await i18n.changeLanguage('en')
})
afterAll(async () => {
  vi.unstubAllGlobals()
  await i18n.changeLanguage('en')
})

const saves: string[] = []
beforeEach(() => {
  saves.length = 0
  ;(window as unknown as { electronAPI: unknown }).electronAPI = {
    debug: { log: vi.fn() },
    pty: { kill: vi.fn() },
    claude: { stopSession: vi.fn(), disposeSession: vi.fn() },
    workspace: {
      save: vi.fn(async (data: string) => { saves.push(data); return true }),
      load: vi.fn(async () => null),
      adoptDetached: vi.fn(async () => null),
    },
  }
  workspaceStore.getState().workspaces.slice().forEach(w => workspaceStore.removeWorkspace(w.id))
  workspaceStore.getState().terminals.slice().forEach(t => workspaceStore.removeTerminal(t.id))
})
afterEach(() => {
  workspaceStore.stopAutoSave()
})

describe('pure helpers (credit-mode.ts, T1157)', () => {
  it('start / resume arguments: the flag for an API panel, nothing for a plain one', () => {
    expect(panelCreditStartFields({ creditMode: 'api' })).toEqual({ creditMode: 'api' })
    expect(panelCreditStartFields({})).toEqual({})
    expect(panelCreditStartFields({ creditMode: 'API' })).toEqual({})
    expect(panelCreditStartFields(undefined)).toEqual({})
    expect(panelCreditResumeArgs({ creditMode: 'api' })).toEqual([{ creditMode: 'api' }])
    expect(panelCreditResumeArgs({})).toEqual([])
    expect(PANEL_RESUME_CREDIT_ARG).toBe(13)
  })

  it('requests / proxied refusal: only start / resume with the flag at their own position', () => {
    const resume: unknown[] = ['s', 'sdk', '/w']
    resume[PANEL_RESUME_CREDIT_ARG] = { creditMode: 'api' }
    expect(requestsPanelCreditMode('claude:start-session', ['s', { cwd: '/w', creditMode: 'api' }])).toBe(true)
    expect(requestsPanelCreditMode('claude:resume-session', resume)).toBe(true)
    expect(requestsPanelCreditMode('claude:start-session', ['s', { cwd: '/w' }])).toBe(false)
    expect(requestsPanelCreditMode('claude:resume-session', ['s', 'sdk', '/w'])).toBe(false)
    expect(requestsPanelCreditMode('claude:send-message', ['s', { creditMode: 'api' }])).toBe(false)
    expect(requestsPanelCreditMode('pty:create', [{ creditMode: 'api' }])).toBe(false) // W2's own check covers it
    expect(panelCreditModeProxyRefusal('claude:start-session', ['s', { cwd: '/w', creditMode: 'api' }])).toEqual({ ok: false, code: API_MODE_LOCAL_ONLY })
    expect(panelCreditModeProxyRefusal('claude:start-session', ['s', { cwd: '/w' }])).toBeNull()
  })

  it('refusal answers and the claude:error text round trip', () => {
    expect(isPanelCreditRefusal({ ok: false, code: API_KEY_UNAVAILABLE })).toBe(true)
    expect(isPanelCreditRefusal({ ok: false, code: 'OTHER' })).toBe(false)
    expect(isPanelCreditRefusal(true)).toBe(false)
    expect(isPanelCreditRefusal(undefined)).toBe(false)
    for (const code of [API_MODE_LOCAL_ONLY, API_KEY_UNAVAILABLE, AUTH_TOKEN_INHERITED] as const) {
      expect(panelCreditRefusalCodeOf(panelCreditErrorText(code))).toBe(code)
    }
    expect(panelCreditRefusalCodeOf('Invalid API key · Fix external API key')).toBeNull()
    expect(panelCreditRefusalCodeOf('API credit mode: not sent (SOMETHING)')).toBeNull()
  })

  it('apiKeySource label: short labels as is; absent / long / key-like → none (never guessed)', () => {
    expect(panelApiKeySourceLabel('ANTHROPIC_API_KEY')).toBe('ANTHROPIC_API_KEY')
    expect(panelApiKeySourceLabel('apiKeyHelper')).toBe('apiKeyHelper')
    expect(panelApiKeySourceLabel('/login managed key')).toBe('/login managed key')
    expect(panelApiKeySourceLabel(undefined)).toBeNull()
    expect(panelApiKeySourceLabel('')).toBeNull()
    expect(panelApiKeySourceLabel('x'.repeat(41))).toBeNull()
    expect(panelApiKeySourceLabel(['sk', 'ant', 'abc'].join('-'))).toBeNull()
    expect(panelApiKeySourceLabel('a\nb')).toBeNull()
  })
})

describe('"+" menu item (T1157)', () => {
  const defs: AgentDefinition[] = [
    { id: 'claude-code', name: 'Claude Agent', icon: '✦', color: '#d97706' },
    { id: 'codex-cli', name: 'Codex CLI', icon: 'C', color: '#000' },
  ] as unknown as AgentDefinition[]

  function openMenu(props: Partial<Parameters<typeof ThumbnailBar>[0]>) {
    render(<ThumbnailBar terminals={[]} focusedTerminalId={null} onFocus={() => {}} onAddTerminal={() => {}} showAddButton={true} {...props} />)
    fireEvent.click(screen.getByTitle(en.terminal.addTerminalOrAgent))
  }
  const item = () => document.querySelector('[data-add-menu="api-credit-agent-panel"]') as HTMLElement | null
  const labels = () => Array.from(document.querySelectorAll('.thumbnail-add-menu-item')).map(el => el.textContent ?? '')

  it('enabled: right after Claude Agent, with the badge; click → onAdd', () => {
    const onAdd = vi.fn()
    openMenu({ onAddAgent: () => {}, agentDefinitions: defs, apiCreditAgentPanel: { onAdd } })
    const all = labels()
    const claude = all.findIndex(l => l === '✦Claude Agent')
    expect(all[claude + 1]).toContain(en.apiCreditPanel.menuItem)
    expect(item()!.querySelector('.api-credit-badge')?.textContent).toBe('API')
    fireEvent.click(item()!)
    expect(onAdd).toHaveBeenCalledTimes(1)
  })

  it('disabled: the reason, no action', () => {
    const onAdd = vi.fn()
    openMenu({ onAddAgent: () => {}, agentDefinitions: defs, apiCreditAgentPanel: { onAdd, disabledReason: en.apiCreditTab.disabledRemote } })
    expect(item()!.getAttribute('aria-disabled')).toBe('true')
    expect(item()!.textContent).toContain(en.apiCreditTab.disabledRemote)
    fireEvent.click(item()!)
    expect(onAdd).not.toHaveBeenCalled()
  })

  it('Claude Agent not listed → at the end; legacy menu → after Claude Agent', () => {
    openMenu({ onAddAgent: () => {}, agentDefinitions: [defs[1]], apiCreditAgentPanel: { onAdd: () => {} } })
    expect(labels().at(-1)).toContain(en.apiCreditPanel.menuItem)
  })

  it('legacy menu: right after Claude Agent', () => {
    openMenu({ onAddClaudeAgent: () => {}, onAddClaudeCli: () => {}, apiCreditAgentPanel: { onAdd: () => {} } })
    const all = labels()
    expect(all[all.findIndex(l => l === '✦Claude Agent') + 1]).toContain(en.apiCreditPanel.menuItem)
  })

  it('without the prop: no item, the menu as before', () => {
    openMenu({ onAddAgent: () => {}, agentDefinitions: defs })
    expect(item()).toBeNull()
    expect(labels().filter(l => l.includes('Claude Agent'))).toEqual(['✦Claude Agent'])
  })
})

describe('openApiCreditPanel / reportPanelCreditRefused (T1157)', () => {
  it('the check fails → no panel', async () => {
    const ws = workspaceStore.addWorkspace('ws', '/tmp/ws')
    expect(await openApiCreditPanel({ workspaceId: ws.id, checkBeforeAdd: async () => false })).toEqual({ opened: false, reason: 'not-allowed' })
    expect(workspaceStore.getState().terminals).toHaveLength(0)
  })

  it('a claude-code panel with the flag and the " · API" title, focused and saved (flag only)', async () => {
    const ws = workspaceStore.addWorkspace('ws', '/tmp/ws')
    const outcome = await openApiCreditPanel({ workspaceId: ws.id, checkBeforeAdd: async () => true })
    expect(outcome.opened).toBe(true)
    const panel = workspaceStore.getState().terminals[0]
    expect(panel.agentPreset).toBe(API_CREDIT_PANEL_PRESET)
    expect(panel.creditMode).toBe('api')
    expect(panel.title.endsWith(API_CREDIT_TITLE_SUFFIX)).toBe(true)
    expect(workspaceStore.getState().focusedTerminalId).toBe(panel.id)
    await workspaceStore.save()
    const saved = JSON.parse(saves.at(-1)!) as { terminals: Array<Record<string, unknown>> }
    const entry = saved.terminals.find(t => t.id === panel.id)!
    expect(entry.creditMode).toBe('api')
    expect(JSON.stringify(entry)).not.toMatch(/ANTHROPIC_API_KEY|sk-/)
  })

  it('a refused panel that never ran is removed; one with a conversation stays; listeners hear both', async () => {
    const ws = workspaceStore.addWorkspace('ws', '/tmp/ws')
    const heard = vi.fn()
    const off = onPanelCreditRefused(heard)
    const fresh = workspaceStore.addTerminal(ws.id, 'claude-code', { creditMode: 'api' })
    expect(reportPanelCreditRefused(fresh.id, API_KEY_UNAVAILABLE).removed).toBe(true)
    expect(workspaceStore.getState().terminals.find(t => t.id === fresh.id)).toBeUndefined()
    const ran = workspaceStore.addTerminal(ws.id, 'claude-code', { creditMode: 'api' })
    workspaceStore.setTerminalSdkSessionId(ran.id, '11111111-2222-3333-4444-555555555555')
    expect(reportPanelCreditRefused(ran.id, AUTH_TOKEN_INHERITED).removed).toBe(false)
    expect(workspaceStore.getState().terminals.find(t => t.id === ran.id)?.creditMode).toBe('api')
    expect(heard).toHaveBeenCalledTimes(2)
    expect(heard).toHaveBeenLastCalledWith({ terminalId: ran.id, workspaceId: ws.id, code: AUTH_TOKEN_INHERITED, removed: false })
    off()
  })

  it('useApiCreditTerminal: a refused panel of this workspace → one toast (another workspace: none)', async () => {
    resetLocalBatWindowCache()
    ;(window as unknown as { electronAPI: Record<string, unknown> }).electronAPI = {
      ...(window as unknown as { electronAPI: Record<string, unknown> }).electronAPI,
      app: { getWindowProfile: async () => null },
      apiCredit: { status: vi.fn(async () => ({ configured: true })) },
    }
    const ws = workspaceStore.addWorkspace('ws', '/tmp/ws')
    const other = workspaceStore.addWorkspace('other', '/tmp/other')
    const toast = vi.fn()
    renderHook(() => useApiCreditTerminal(ws.id, [], false, toast))
    const mine = workspaceStore.addTerminal(ws.id, 'claude-code', { creditMode: 'api' })
    reportPanelCreditRefused(mine.id, API_KEY_UNAVAILABLE)
    expect(toast).toHaveBeenCalledWith(en.apiCreditPanel.refused.API_KEY_UNAVAILABLE, 'warning', expect.any(Number))
    toast.mockClear()
    const theirs = workspaceStore.addTerminal(other.id, 'claude-code', { creditMode: 'api' })
    reportPanelCreditRefused(theirs.id, API_KEY_UNAVAILABLE)
    expect(toast).not.toHaveBeenCalled()
    resetLocalBatWindowCache()
  })
})

describe('locales (T1157)', () => {
  const keys = (o: unknown, prefix = ''): string[] => Object.entries(o as Record<string, unknown>).flatMap(([k, v]) =>
    v && typeof v === 'object' ? keys(v, `${prefix}${k}.`) : [`${prefix}${k}`]).sort()
  it('apiCreditPanel has the same keys in en / zh-TW / zh-CN, one refused / notSent text per refusal code', () => {
    expect(keys(zhTW.apiCreditPanel)).toEqual(keys(en.apiCreditPanel))
    expect(keys(zhCN.apiCreditPanel)).toEqual(keys(en.apiCreditPanel))
    for (const code of [API_MODE_LOCAL_ONLY, API_KEY_UNAVAILABLE, AUTH_TOKEN_INHERITED]) {
      expect(en.apiCreditPanel.refused).toHaveProperty(code)
      expect(en.apiCreditPanel.notSent).toHaveProperty(code)
    }
  })
})

describe('ClaudeAgentPanel source guards (T1157)', () => {
  const src = fs.readFileSync(path.resolve(__dirname, '../ClaudeAgentPanel.tsx'), 'utf8')

  it('start / resume (mount) / `/resume` carry the flag; refusals are handled', () => {
    expect(src).toContain('...panelCreditStartFields(terminal), // PLAN-078 W5 / T1157')
    expect(src).toContain('undefined, undefined, undefined, undefined, undefined, ...panelCreditResumeArgs(terminal))')
    expect(src).toMatch(/const creditArgs = panelCreditResumeArgs\(/)
    expect(src.match(/\.then\(showPanelCreditRefusal\)/g)).toHaveLength(2)
    expect(src).toMatch(/reportPanelCreditRefused\(sessionId, result\.code\)/)
  })

  it('a fork of an API panel is one (flag + title)', () => {
    expect(src).toMatch(/workspaceStore\.addTerminal\(workspaceId, 'claude-code' as AgentPresetId, creditModeCreateFields\(sourceTerminal\)\)/)
    expect(src).toMatch(/setAutoTitle\(newTerminal\.id, apiCreditTerminalTitle\(newTerminal\.title\)\)/)
  })

  it('header: the badge, key source and cost hint only for an API panel; never a guessed key source', () => {
    expect(src).toContain('{isApiPanel && <ApiCreditBadge />}')
    expect(src).toContain("{isApiPanel && panelApiKeySourceLabel(accountInfo?.apiKeySource) && (")
    expect(src).toMatch(/\{isApiPanel && \(\s*<span className="api-credit-cost-hint"/)
  })

  it('the claude.ai login guide is skipped for an API panel (it authenticates with the key)', () => {
    const guide = src.slice(src.indexOf('const refreshLoginGuide = useCallback('), src.indexOf('const refreshLoginGuide = useCallback(') + 700)
    expect(guide).toMatch(/if \(isApiCreditTerminal\(workspaceStore\.getState\(\)\.terminals\.find\(t => t\.id === sessionId\)\)\) \{\s*loginGuideShownRef\.current = false\s*setLoginGuide\(null\)\s*return/)
    expect(guide.indexOf('isApiCreditTerminal(')).toBeLessThan(guide.indexOf('getClaudeAuthStatus('))
  })

  it('a main "not sent" error is shown with the translated text', () => {
    expect(src).toMatch(/const creditCode = panelCreditRefusalCodeOf\(error\)\s*\n\s*if \(creditCode\) error = t\(`apiCreditPanel\.notSent\.\$\{creditCode\}`\)/)
  })
})

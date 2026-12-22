/**
 * T1061 (T1059 W2, D708): the Codex panel takes Settings "Codex default model" for a new session.
 *   - empty setting → startSession model gpt-6.3-astra (BAT_DEFAULT_CODEX_MODEL since T1174; gpt-5.5 before)
 *   - a setting → startSession and the model button use it
 *   - the tab's saved model wins
 *   - a resume (saved SDK session) calls resumeSession with the saved model, never the setting
 *   - a new session whose model does not support the effort: setEffort once, after the start IPC, saved effort or
 *     not (T1061 Q-1 A: addTerminal always stores effortLevel 'high'); supported effort or a resume: no setEffort
 *   - empty setting (gpt-6.3-astra) + 'high': zero change; + an effort it does not list: corrected once to its default
 * T1176 (BUG-287): an empty setting (no saved model) starts the session WITHOUT a model — the main process takes the
 *   account catalog's first model (BAT default without one) — and the panel shows what getSessionMeta reports, then
 *   corrects the effort once for it; a model not in the account catalog (getSupportedModels `source: 'cache'`) shows
 *   one hint line (no auto change, sending not blocked); the built-in list (no cache) shows none; the selected model is
 *   marked in the list.
 */
import { afterEach, beforeAll, beforeEach, describe, expect, test, vi } from 'vitest'
import { act, cleanup, render, waitFor } from '@testing-library/react'
import i18n from '../../i18n'
import { CodexAgentPanel } from '../CodexAgentPanel'
import { workspaceStore } from '../../stores/workspace-store'
import { settingsStore } from '../../stores/settings-store'

/** Same permissive stand-in as fork-pending-images-budget.test.tsx. */
function permissiveApi(overrides: Record<string, Record<string, unknown>>): unknown {
  const leaf = (name: string) => vi.fn((..._args: unknown[]) => (name.startsWith('on') ? () => {} : Promise.resolve(undefined)))
  const namespace = (ns: string) => {
    const cache: Record<string, unknown> = { ...(overrides[ns] ?? {}) }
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
      if (!(prop in target)) target[prop] = namespace(prop)
      return target[prop]
    },
  })
}

const MODELS = [
  { value: 'gpt-6.3-astra', displayName: 'GPT-6.3-Astra', description: '', efforts: ['low', 'medium', 'high', 'xhigh', 'max', 'ultra', 'persistent'], defaultEffort: 'low' },
  { value: 'gpt-6-luna', displayName: 'GPT-6-Luna', description: '', efforts: ['low', 'medium'], defaultEffort: 'medium' },
  { value: 'gpt-5.5', displayName: 'GPT-5.5', description: '', efforts: ['low', 'medium', 'high', 'xhigh'] },
  { value: 'gpt-5.4', displayName: 'GPT-5.4', description: '', efforts: ['low', 'medium', 'high'] },
]

const order: string[] = []
let resolveStart: () => void = () => {}
const startSession = vi.fn((_sid: string, _opts: { model?: string; effort?: string }) => {
  order.push('startSession')
  return new Promise<void>(r => { resolveStart = () => { order.push('started'); r() } })
})
const resumeSession = vi.fn(async (..._args: unknown[]) => { order.push('resumeSession') })
const setEffort = vi.fn(async (_sid: string, effort: string) => { order.push(`setEffort:${effort}`) })
const getSupportedModels = vi.fn(async (): Promise<unknown> => MODELS)
/** What the main process reports for the session (T1176: the model it chose when the panel sent none). */
let mainModel: string | undefined = 'gpt-6.3-astra'
const getSessionMeta = vi.fn(async () => {
  // like main: no session (no meta) before the start completed; the panel's mount-time refresh gets null
  if (!order.includes('started')) return null
  order.push('getSessionMeta')
  return mainModel ? { model: mainModel } : null
})
const createdWorkspaces: string[] = []

beforeAll(async () => {
  vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} })
  vi.stubGlobal('IntersectionObserver', class { observe() {} unobserve() {} disconnect() {} takeRecords() { return [] } })
  Element.prototype.scrollIntoView = vi.fn()
  await i18n.changeLanguage('en')
})

beforeEach(() => {
  order.length = 0
  startSession.mockClear()
  resumeSession.mockClear()
  setEffort.mockClear()
  getSupportedModels.mockClear()
  getSupportedModels.mockImplementation(async () => MODELS)
  getSessionMeta.mockClear()
  mainModel = 'gpt-6.3-astra' // main without an account catalog: DEFAULT_CODEX_MODEL
  ;(window as unknown as { electronAPI: unknown }).electronAPI = permissiveApi({
    app: { getWindowProfile: vi.fn(async () => null) },
    debug: { log: vi.fn(), isDebugMode: false },
    claude: { getStatuslineExtras: vi.fn(async () => ({})), startSession, resumeSession, setEffort, getSupportedModels, getSessionMeta },
  })
  settingsStore.setCodexDefaultModel('')
  settingsStore.setDefaultEffort('high') // the panel's starting effort when the tab has none saved
})

afterEach(() => {
  cleanup()
  settingsStore.setCodexDefaultModel('')
  for (const id of createdWorkspaces.splice(0)) workspaceStore.removeWorkspace(id)
})

function codexTab(opts: { model?: string; sdkSessionId?: string; effortLevel?: string } = {}): string {
  const ws = workspaceStore.addWorkspace('T1061', '/repo')
  createdWorkspaces.push(ws.id)
  const terminal = workspaceStore.addTerminal(ws.id, 'codex-agent')
  if (opts.model) workspaceStore.updateTerminalModel(terminal.id, opts.model)
  if (opts.sdkSessionId) workspaceStore.setTerminalSdkSessionId(terminal.id, opts.sdkSessionId)
  if (opts.effortLevel) workspaceStore.updateTerminalAgentParams(terminal.id, { effortLevel: opts.effortLevel })
  return terminal.id
}

async function settle() {
  await act(async () => { await new Promise(r => setTimeout(r, 0)) })
}

/** The effort dropdown (the sandbox / approval dropdowns share its class; only it has a 'low' option). */
const effortSelect = (container: HTMLElement) =>
  [...container.querySelectorAll<HTMLSelectElement>('select.claude-effort-select')].find(s => s.querySelector('option[value="low"]')) as HTMLSelectElement
const modelButton = (container: HTMLElement) => container.querySelector('[title^="Model: "]')?.getAttribute('title')

describe('CodexAgentPanel new session model (T1061)', () => {
  test('empty setting → startSession without a model (T1176: main decides); no catalog → the BAT fallback gpt-6.3-astra (T1174)', async () => {
    const sid = codexTab()
    const { container } = render(<CodexAgentPanel sessionId={sid} cwd="/repo" isActive={true} />)
    await settle()
    expect(startSession).toHaveBeenCalledTimes(1)
    expect(startSession.mock.calls[0][1].model).toBeUndefined()
    await act(async () => { resolveStart() })
    await settle()
    expect(getSessionMeta).toHaveBeenCalled()
    expect(modelButton(container)).toMatch(/^Model: gpt-6\.3-astra /)
    expect(resumeSession).not.toHaveBeenCalled()
  })

  test('a setting → startSession and the model button use it', async () => {
    settingsStore.setCodexDefaultModel(' gpt-5.4 ')
    const sid = codexTab()
    const { container } = render(<CodexAgentPanel sessionId={sid} cwd="/repo" isActive={true} />)
    await settle()
    expect(startSession.mock.calls[0][1].model).toBe('gpt-5.4')
    expect(modelButton(container)).toMatch(/^Model: gpt-5\.4 /)
  })

  test("the tab's saved model wins over the setting", async () => {
    settingsStore.setCodexDefaultModel('gpt-5.4')
    const sid = codexTab({ model: 'gpt-5.3-codex' })
    render(<CodexAgentPanel sessionId={sid} cwd="/repo" isActive={true} />)
    await settle()
    expect(startSession.mock.calls[0][1].model).toBe('gpt-5.3-codex')
  })

  test('a resume keeps the saved model and never takes the setting', async () => {
    settingsStore.setCodexDefaultModel('gpt-5.4')
    const sid = codexTab({ model: 'gpt-5.3-codex', sdkSessionId: 'thread-1' })
    const { container } = render(<CodexAgentPanel sessionId={sid} cwd="/repo" isActive={true} />)
    await settle()
    expect(startSession).not.toHaveBeenCalled()
    expect(resumeSession).toHaveBeenCalledTimes(1)
    expect(resumeSession.mock.calls[0][1]).toBe('thread-1')
    expect(resumeSession.mock.calls[0][3]).toBe('gpt-5.3-codex')
    expect(modelButton(container)).toMatch(/^Model: gpt-5\.3-codex /)
  })

  test('a resume without a saved model passes no model (main keeps the session model); UI shows the BAT fallback, not the setting', async () => {
    settingsStore.setCodexDefaultModel('gpt-5.4')
    const sid = codexTab({ sdkSessionId: 'thread-2' })
    const { container } = render(<CodexAgentPanel sessionId={sid} cwd="/repo" isActive={true} />)
    await settle()
    expect(resumeSession.mock.calls[0][3]).toBeUndefined()
    expect(modelButton(container)).toMatch(/^Model: gpt-6\.3-astra /)
  })
})

describe('CodexAgentPanel new session effort correction (T1061)', () => {
  test('model does not support the starting effort: corrected once, setEffort after the start IPC', async () => {
    settingsStore.setCodexDefaultModel('gpt-6-luna')
    const sid = codexTab()
    const { container } = render(<CodexAgentPanel sessionId={sid} cwd="/repo" isActive={true} />)
    await settle()
    expect(startSession.mock.calls[0][1].effort).toBe('high')
    expect(setEffort).not.toHaveBeenCalled() // waits for the session to exist
    await act(async () => { resolveStart() })
    await waitFor(() => expect(setEffort).toHaveBeenCalledTimes(1))
    expect(setEffort.mock.calls[0][1]).toBe('medium')
    expect(order.indexOf('started')).toBeLessThan(order.indexOf('setEffort:medium'))
    const saved = workspaceStore.getState().terminals.find(t => t.id === sid)?.agentParams as { effortLevel?: string } | undefined
    expect(saved?.effortLevel).toBe('medium')
    expect(effortSelect(container).value).toBe('medium')
    await settle()
    expect(setEffort).toHaveBeenCalledTimes(1)
  })

  test('a saved effort the model does not support is corrected too (Q-1 A)', async () => {
    settingsStore.setCodexDefaultModel('gpt-6-luna')
    const sid = codexTab({ effortLevel: 'xhigh' })
    render(<CodexAgentPanel sessionId={sid} cwd="/repo" isActive={true} />)
    await settle()
    expect(startSession.mock.calls[0][1].effort).toBe('xhigh')
    await act(async () => { resolveStart() })
    await waitFor(() => expect(setEffort).toHaveBeenCalledTimes(1))
    expect(setEffort.mock.calls[0][1]).toBe('medium')
  })

  test('empty setting (main reports gpt-6.3-astra) + high: zero change', async () => {
    const sid = codexTab()
    const { container } = render(<CodexAgentPanel sessionId={sid} cwd="/repo" isActive={true} />)
    await settle()
    expect(startSession.mock.calls[0][1]).toMatchObject({ model: undefined, effort: 'high' })
    await act(async () => { resolveStart() })
    await settle()
    expect(setEffort).not.toHaveBeenCalled()
    expect(effortSelect(container).value).toBe('high')
  })

  test('supported effort: no correction', async () => {
    settingsStore.setCodexDefaultModel('gpt-5.5')
    const sid = codexTab()
    render(<CodexAgentPanel sessionId={sid} cwd="/repo" isActive={true} />)
    await settle()
    await act(async () => { resolveStart() })
    await settle()
    expect(startSession.mock.calls[0][1].effort).toBe('high')
    expect(setEffort).not.toHaveBeenCalled()
  })

  test('a resume: no correction even when the model does not support the effort', async () => {
    settingsStore.setCodexDefaultModel('gpt-6-luna')
    const sid = codexTab({ model: 'gpt-6-luna', sdkSessionId: 'thread-3' })
    render(<CodexAgentPanel sessionId={sid} cwd="/repo" isActive={true} />)
    await settle()
    await settle()
    expect(getSupportedModels).toHaveBeenCalled()
    expect(setEffort).not.toHaveBeenCalled()
  })
})

/** A ChatGPT account's catalog (models_cache.json as getSupportedModels returns it): no gpt-6.3-astra. */
const ACCOUNT_MODELS = [
  { value: 'gpt-6-luna', displayName: 'GPT-6-Luna', description: '', efforts: ['low', 'medium', 'high', 'xhigh', 'max'], defaultEffort: 'medium', source: 'cache' },
  { value: 'gpt-5.6-luna', displayName: 'GPT-5.6-Luna', description: '', efforts: ['low', 'medium', 'high', 'xhigh', 'max'], defaultEffort: 'medium', source: 'cache' },
]
const BUILTIN_MODELS = MODELS.map(m => ({ ...m, source: 'builtin' }))
const hint = (container: HTMLElement) => container.querySelector('[data-codex-model-catalog-hint]')

describe('CodexAgentPanel account catalog (T1176 / BUG-287)', () => {
  test('empty setting + account catalog → started without a model, the model main chose (its first) is shown; no hint', async () => {
    getSupportedModels.mockImplementation(async () => ACCOUNT_MODELS)
    mainModel = 'gpt-6-luna'
    const sid = codexTab()
    const { container } = render(<CodexAgentPanel sessionId={sid} cwd="/repo" isActive={true} />)
    await settle()
    expect(startSession).toHaveBeenCalledTimes(1)
    expect(startSession.mock.calls[0][1].model).toBeUndefined()
    expect(hint(container)).toBeNull() // waiting for the session: no hint for the BAT fallback shown meanwhile
    await act(async () => { resolveStart() })
    await settle()
    expect(order.indexOf('started')).toBeLessThan(order.indexOf('getSessionMeta'))
    expect(modelButton(container)).toMatch(/^Model: gpt-6-luna /)
    expect(hint(container)).toBeNull()
    expect(setEffort).not.toHaveBeenCalled() // 'high' is supported by gpt-6-luna
  })

  test('the model main chose does not support the effort → corrected once, after the start', async () => {
    getSupportedModels.mockImplementation(async () => [{ ...ACCOUNT_MODELS[0], efforts: ['low', 'medium'] }, ACCOUNT_MODELS[1]])
    mainModel = 'gpt-6-luna'
    const sid = codexTab()
    const { container } = render(<CodexAgentPanel sessionId={sid} cwd="/repo" isActive={true} />)
    await settle()
    expect(setEffort).not.toHaveBeenCalled()
    await act(async () => { resolveStart() })
    await waitFor(() => expect(setEffort).toHaveBeenCalledTimes(1))
    expect(setEffort.mock.calls[0][1]).toBe('medium')
    expect(effortSelect(container).value).toBe('medium')
    await settle()
    expect(setEffort).toHaveBeenCalledTimes(1)
  })

  test('no session meta (start failed) → the UI keeps the BAT fallback; nothing else is sent', async () => {
    getSupportedModels.mockImplementation(async () => BUILTIN_MODELS)
    mainModel = undefined
    const sid = codexTab()
    const { container } = render(<CodexAgentPanel sessionId={sid} cwd="/repo" isActive={true} />)
    await settle()
    await act(async () => { resolveStart() })
    await settle()
    expect(startSession).toHaveBeenCalledTimes(1)
    expect(modelButton(container)).toMatch(/^Model: gpt-6\.3-astra /)
    expect(hint(container)).toBeNull()
    expect(setEffort).not.toHaveBeenCalled()
  })

  test('no cache (built-in list) → BAT default gpt-6.3-astra, no hint', async () => {
    getSupportedModels.mockImplementation(async () => BUILTIN_MODELS)
    const sid = codexTab()
    const { container } = render(<CodexAgentPanel sessionId={sid} cwd="/repo" isActive={true} />)
    await settle()
    await act(async () => { resolveStart() })
    await settle()
    expect(modelButton(container)).toMatch(/^Model: gpt-6\.3-astra /)
    expect(hint(container)).toBeNull()
  })

  test('a setting not in the catalog wins (never changed) and shows the hint; sending is not blocked', async () => {
    getSupportedModels.mockImplementation(async () => ACCOUNT_MODELS)
    settingsStore.setCodexDefaultModel('gpt-6.3-astra')
    const sid = codexTab()
    const { container } = render(<CodexAgentPanel sessionId={sid} cwd="/repo" isActive={true} />)
    await settle()
    await settle()
    expect(startSession.mock.calls[0][1].model).toBe('gpt-6.3-astra')
    expect(modelButton(container)).toMatch(/^Model: gpt-6\.3-astra /)
    await waitFor(() => expect(hint(container)).not.toBeNull())
    expect(hint(container)?.textContent).toBe(i18n.t('claude.codexModelNotInCatalog', { model: 'gpt-6.3-astra' }))
    expect(hint(container)?.textContent).toContain('gpt-6.3-astra')
    expect((container.querySelector('textarea.claude-input') as HTMLTextAreaElement | null)?.disabled).toBe(false)
    expect(settingsStore.getSettings().codexDefaultModel).toBe('gpt-6.3-astra')
  })

  test("a saved model not in the catalog: kept, hint shown; a saved model in it: no hint", async () => {
    getSupportedModels.mockImplementation(async () => ACCOUNT_MODELS)
    const sid = codexTab({ model: 'gpt-5.5' })
    const { container } = render(<CodexAgentPanel sessionId={sid} cwd="/repo" isActive={true} />)
    await settle()
    expect(startSession.mock.calls[0][1].model).toBe('gpt-5.5')
    await waitFor(() => expect(hint(container)).not.toBeNull())
    expect(workspaceStore.getState().terminals.find(t => t.id === sid)?.model).toBe('gpt-5.5')
    cleanup()
    const sid2 = codexTab({ model: 'gpt-5.6-luna' })
    const second = render(<CodexAgentPanel sessionId={sid2} cwd="/repo" isActive={true} />)
    await settle()
    await settle()
    expect(hint(second.container)).toBeNull()
  })

  test('the model list marks the selected model', async () => {
    getSupportedModels.mockImplementation(async () => ACCOUNT_MODELS)
    mainModel = 'gpt-6-luna'
    const sid = codexTab()
    const { container } = render(<CodexAgentPanel sessionId={sid} cwd="/repo" isActive={true} />)
    await settle()
    await act(async () => { resolveStart() })
    await settle()
    await act(async () => { (container.querySelector('[title^="Model: "]') as HTMLElement).click() })
    await settle()
    const items = [...container.querySelectorAll('.claude-resume-item')]
    expect(items.map(i => i.querySelector('.claude-resume-item-id')?.textContent)).toEqual(['GPT-6-Luna', 'GPT-5.6-Luna'])
    const marked = items.filter(i => i.querySelector('[data-codex-model-selected]'))
    expect(marked.map(i => i.querySelector('.claude-resume-item-id')?.textContent)).toEqual(['GPT-6-Luna'])
    expect(marked[0].getAttribute('aria-current')).toBe('true')
    expect(marked[0].classList.contains('active')).toBe(true)
  })
})

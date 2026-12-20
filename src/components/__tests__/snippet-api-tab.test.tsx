/**
 * PLAN-078 W3 / T1154: snippet action 'api-tab' — "run in a new API credit tab".
 *   - pure helpers (src/lib/credit-mode.ts): the launch command, the event detail, the interactive-claude hint rule
 *   - `snippetDoubleClickAction`: the old actions unchanged; an unknown action → the editor (what an older BAT does
 *     with 'api-tab', so it never sends such a snippet anywhere)
 *   - SnippetSidebar: double-click 'api-tab' → the request event only (never a PTY write / paste / agent message);
 *     a remote window shows it disabled with the reason; the editor offers the action and the hints
 *   - `openApiCreditTab`: a new API tab + the snippet through the launch hold; a refusal creates and sends nothing
 */
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import i18n from '../../i18n'
import en from '../../locales/en.json'
import zhTW from '../../locales/zh-TW.json'
import zhCN from '../../locales/zh-CN.json'
import { SnippetSidebar, snippetDoubleClickAction } from '../SnippetPanel'
import { openApiCreditTab, type OpenApiCreditTabDeps } from '../apiCreditTab'
import { resetLocalBatWindowCache } from '../../lib/agy-plugin-install'
import {
  API_CREDIT_TITLE_SUFFIX,
  API_KEY_UNAVAILABLE,
  API_MODE_LOCAL_ONLY,
  AUTH_TOKEN_INHERITED,
  isInteractiveClaudeSnippet,
  parseSnippetApiTabRequest,
  SNIPPET_API_TAB_ACTION,
  SNIPPET_API_TAB_EVENT,
  snippetApiTabLaunchCommand,
} from '../../lib/credit-mode'
import { workspaceStore } from '../../stores/workspace-store'
import type { CreatePtyOptions, PtyCreateResult } from '../../types'

beforeAll(async () => {
  await i18n.changeLanguage('en')
})

afterAll(async () => {
  await i18n.changeLanguage('en')
})

describe('credit-mode helpers (T1154)', () => {
  it('the action id and event name', () => {
    expect(SNIPPET_API_TAB_ACTION).toBe('api-tab')
    expect(SNIPPET_API_TAB_EVENT).toBe('bat:snippet-api-tab')
  })

  it('launch command: trailing line breaks dropped, always one \\r', () => {
    expect(snippetApiTabLaunchCommand('claude -p "hi"')).toBe('claude -p "hi"\r')
    expect(snippetApiTabLaunchCommand('npm test\n\r\n')).toBe('npm test\r')
  })

  it('request detail: needs a workspace id and non-blank content', () => {
    expect(parseSnippetApiTabRequest({ workspaceId: 'ws', content: 'x' })).toEqual({ workspaceId: 'ws', content: 'x' })
    expect(parseSnippetApiTabRequest({ workspaceId: '', content: 'x' })).toBeNull()
    expect(parseSnippetApiTabRequest({ workspaceId: 'ws', content: '  ' })).toBeNull()
    expect(parseSnippetApiTabRequest({ workspaceId: 1, content: 'x' })).toBeNull()
    expect(parseSnippetApiTabRequest(null)).toBeNull()
    expect(parseSnippetApiTabRequest('ws')).toBeNull()
  })

  it('interactive claude: claude without -p / --print', () => {
    expect(isInteractiveClaudeSnippet('claude')).toBe(true)
    expect(isInteractiveClaudeSnippet('  claude --model opus')).toBe(true)
    expect(isInteractiveClaudeSnippet('claude.exe --continue')).toBe(true)
    expect(isInteractiveClaudeSnippet('claude -p "summarise"')).toBe(false)
    expect(isInteractiveClaudeSnippet('claude --print "x"')).toBe(false)
    expect(isInteractiveClaudeSnippet('claude --print="x"')).toBe(false)
    expect(isInteractiveClaudeSnippet('claude-code-helper')).toBe(false)
    expect(isInteractiveClaudeSnippet('npx claude')).toBe(false)
    expect(isInteractiveClaudeSnippet('node script.js')).toBe(false)
    expect(isInteractiveClaudeSnippet('')).toBe(false)
  })
})

describe('snippetDoubleClickAction', () => {
  it('old actions unchanged (none → terminal), api-tab known, unknown → editor (the older-BAT fallback)', () => {
    expect(snippetDoubleClickAction(undefined)).toBe('terminal')
    expect(snippetDoubleClickAction('')).toBe('terminal')
    expect(snippetDoubleClickAction('terminal')).toBe('terminal')
    expect(snippetDoubleClickAction('agent')).toBe('agent')
    expect(snippetDoubleClickAction('clipboard')).toBe('clipboard')
    expect(snippetDoubleClickAction('edit')).toBe('edit')
    expect(snippetDoubleClickAction('api-tab')).toBe('api-tab')
    expect(snippetDoubleClickAction('some-future-action')).toBe('edit')
  })

  it('the T1154-before dispatch (what an older BAT runs) opens the editor for api-tab', () => {
    // the else-branch of the old `handleDoubleClick`, kept verbatim as a model
    const oldDispatch = (action: string | undefined) => {
      const a = action || 'terminal'
      if (a === 'clipboard') return 'clipboard'
      if (a === 'terminal') return 'terminal'
      if (a === 'agent') return 'agent'
      return 'edit'
    }
    expect(oldDispatch('api-tab')).toBe('edit')
  })
})

type SnippetRow = { id: number; title: string; content: string; format: 'plaintext'; action?: string; workspaceId?: string }

describe('SnippetSidebar (T1154)', () => {
  let rows: SnippetRow[]
  let profileId: string | null
  const write = vi.fn()
  const create = vi.fn(async (input: unknown) => input)
  const requests: unknown[] = []
  const onRequest = (event: Event) => { requests.push((event as CustomEvent).detail) }

  beforeEach(() => {
    rows = []
    profileId = null
    write.mockClear()
    create.mockClear()
    requests.length = 0
    resetLocalBatWindowCache()
    window.addEventListener(SNIPPET_API_TAB_EVENT, onRequest)
    ;(window as unknown as { electronAPI: unknown }).electronAPI = {
      debug: { log: vi.fn() },
      app: { getWindowProfile: async () => profileId },
      profile: { listLocal: async () => ({ profiles: [{ id: 'remote-1', type: 'remote' }] }) },
      pty: { write },
      snippet: {
        getByWorkspace: vi.fn(async () => rows),
        search: vi.fn(async () => rows),
        create,
        update: vi.fn(async () => null),
        delete: vi.fn(async () => true),
      },
    }
  })

  afterEach(() => {
    window.removeEventListener(SNIPPET_API_TAB_EVENT, onRequest)
    resetLocalBatWindowCache()
  })

  const row = (id: number, action: string | undefined): SnippetRow =>
    ({ id, title: `s-${action ?? 'none'}`, content: `content-${id}`, format: 'plaintext', ...(action ? { action } : {}) })

  async function renderPanel(props: Partial<Parameters<typeof SnippetSidebar>[0]> = {}) {
    const onPasteToTerminal = vi.fn()
    const onSendToAgent = vi.fn()
    const onPasteToClipboard = vi.fn()
    render(<SnippetSidebar isVisible={true} workspaceId="ws" onPasteToTerminal={onPasteToTerminal} onSendToAgent={onSendToAgent} onPasteToClipboard={onPasteToClipboard} {...props} />)
    await waitFor(() => expect(document.querySelectorAll('.snippet-sidebar-item').length).toBe(rows.length))
    return { onPasteToTerminal, onSendToAgent, onPasteToClipboard }
  }

  const item = (title: string) => screen.getByText(title).closest('.snippet-sidebar-item') as HTMLElement

  it('double-click api-tab → only the request event for this workspace (no PTY write, no paste, no agent message)', async () => {
    rows = [row(1, 'api-tab')]
    const { onPasteToTerminal, onSendToAgent, onPasteToClipboard } = await renderPanel()
    const el = item('s-api-tab')
    expect(el.getAttribute('data-snippet-action')).toBe('api-tab')
    expect(el.querySelector('.api-credit-badge')?.textContent).toBe('API')
    fireEvent.doubleClick(el)
    expect(requests).toEqual([{ workspaceId: 'ws', content: 'content-1' }])
    expect(write).not.toHaveBeenCalled()
    expect(onPasteToTerminal).not.toHaveBeenCalled()
    expect(onSendToAgent).not.toHaveBeenCalled()
    expect(onPasteToClipboard).not.toHaveBeenCalled()
    expect(document.querySelector('.snippet-edit-dialog')).toBeNull()
  })

  it('the old actions behave as before', async () => {
    rows = [row(1, undefined), row(2, 'terminal'), row(3, 'agent'), row(4, 'clipboard'), row(5, 'edit')]
    const { onPasteToTerminal, onSendToAgent, onPasteToClipboard } = await renderPanel()
    fireEvent.doubleClick(item('s-none'))
    fireEvent.doubleClick(item('s-terminal'))
    expect(onPasteToTerminal.mock.calls).toEqual([['content-1\r'], ['content-2\r']])
    fireEvent.doubleClick(item('s-agent'))
    expect(onSendToAgent).toHaveBeenCalledWith('content-3')
    fireEvent.doubleClick(item('s-clipboard'))
    expect(onPasteToClipboard).toHaveBeenCalledWith('content-4')
    expect(requests).toEqual([])
    fireEvent.doubleClick(item('s-edit'))
    expect(screen.getByText(en.snippets.editSnippet)).toBeTruthy()
    // badges of the old actions are unchanged
    expect(item('s-terminal').querySelector('.snippet-item-action-badge')?.textContent).toBe('▶')
    expect(item('s-agent').querySelector('.snippet-item-action-badge')?.textContent).toBe('✦')
    expect(item('s-clipboard').querySelector('.snippet-item-action-badge')?.textContent).toBe('📋')
    expect(item('s-edit').querySelector('.snippet-item-action-badge')?.textContent).toBe('✏')
  })

  it('an unknown action → the editor, nothing sent', async () => {
    rows = [row(1, 'some-future-action')]
    const { onPasteToTerminal } = await renderPanel()
    fireEvent.doubleClick(item('s-some-future-action'))
    expect(screen.getByText(en.snippets.editSnippet)).toBeTruthy()
    expect(onPasteToTerminal).not.toHaveBeenCalled()
    expect(requests).toEqual([])
    expect(write).not.toHaveBeenCalled()
  })

  it('no workspace → api-tab opens the editor (nowhere to open the tab), nothing sent', async () => {
    rows = [row(1, 'api-tab')]
    await renderPanel({ workspaceId: undefined })
    fireEvent.doubleClick(item('s-api-tab'))
    expect(requests).toEqual([])
    expect(screen.getByText(en.snippets.editSnippet)).toBeTruthy()
  })

  it('a remote profile window: api-tab shown disabled with the reason; the request still goes to the view (which refuses with a toast)', async () => {
    profileId = 'remote-1'
    rows = [row(1, 'api-tab'), row(2, 'terminal')]
    await renderPanel()
    await waitFor(() => expect(item('s-api-tab').classList.contains('snippet-api-tab-disabled')).toBe(true))
    expect(item('s-api-tab').getAttribute('title')).toBe(en.apiCreditTab.disabledRemote)
    expect(item('s-terminal').classList.contains('snippet-api-tab-disabled')).toBe(false)
    fireEvent.doubleClick(item('s-api-tab'))
    expect(write).not.toHaveBeenCalled()
  })

  it('a local window: not disabled', async () => {
    rows = [row(1, 'api-tab')]
    await renderPanel()
    await act(async () => { await Promise.resolve() })
    expect(item('s-api-tab').classList.contains('snippet-api-tab-disabled')).toBe(false)
  })

  it('editor: the api-tab option, its note, the interactive-claude hint only for api-tab + claude without -p; saves the action', async () => {
    await renderPanel()
    fireEvent.click(screen.getByTitle(en.snippets.newSnippet))
    const selects = document.querySelectorAll('.snippet-edit-dialog select')
    const actionSelect = selects[1] as HTMLSelectElement
    expect(Array.from(actionSelect.options).map(o => o.value)).toEqual(['terminal', 'agent', 'clipboard', 'edit', 'api-tab'])
    const textarea = document.querySelector('.snippet-edit-dialog textarea') as HTMLTextAreaElement
    const hint = () => document.querySelector('[data-snippet-api-tab-note="interactive-claude"]')

    fireEvent.change(textarea, { target: { value: 'claude' } })
    expect(hint()).toBeNull() // terminal action: no hint
    fireEvent.change(actionSelect, { target: { value: 'api-tab' } })
    expect(document.querySelector('[data-snippet-api-tab-note="help"]')?.textContent).toBe(en.snippets.runInApiTabHint)
    expect(hint()?.textContent).toBe(en.snippets.apiTabInteractiveClaudeHint)
    expect(document.querySelector('[data-snippet-api-tab-note="disabled"]')).toBeNull()
    fireEvent.change(textarea, { target: { value: 'claude -p "summarise the log"' } })
    expect(hint()).toBeNull()
    fireEvent.change(textarea, { target: { value: 'claude --continue' } })
    expect(hint()).not.toBeNull()

    // the hint never blocks saving
    fireEvent.change(document.querySelector('.snippet-edit-dialog input[type="text"]') as HTMLInputElement, { target: { value: 'run' } })
    const save = screen.getByText(en.common.save) as HTMLButtonElement
    expect(save.disabled).toBe(false)
    await act(async () => { fireEvent.click(save) })
    expect(create).toHaveBeenCalledWith(expect.objectContaining({ title: 'run', content: 'claude --continue', action: 'api-tab' }))
  })

  it('editor in a remote window: the local-only reason under the api-tab action', async () => {
    profileId = 'remote-1'
    await renderPanel()
    await act(async () => { await Promise.resolve() })
    fireEvent.click(screen.getByTitle(en.snippets.newSnippet))
    const actionSelect = document.querySelectorAll('.snippet-edit-dialog select')[1] as HTMLSelectElement
    fireEvent.change(actionSelect, { target: { value: 'api-tab' } })
    await waitFor(() => expect(document.querySelector('[data-snippet-api-tab-note="disabled"]')?.textContent).toBe(en.apiCreditTab.disabledRemote))
  })
})

describe('openApiCreditTab (T1154 flow; the W2 "+" path unchanged)', () => {
  let ws: string
  let current: string

  beforeEach(() => {
    ;(window as unknown as { electronAPI: unknown }).electronAPI = {
      debug: { log: vi.fn() },
      pty: { kill: vi.fn(), write: vi.fn() },
      claude: { stopSession: vi.fn() },
      workspace: { save: vi.fn(async () => true), load: vi.fn(async () => null), adoptDetached: vi.fn(async () => null) },
    }
    workspaceStore.getState().workspaces.slice().forEach(w => workspaceStore.removeWorkspace(w.id))
    workspaceStore.getState().terminals.slice().forEach(t => workspaceStore.removeTerminal(t.id))
    ws = workspaceStore.addWorkspace('ws', '/tmp/ws').id
    current = workspaceStore.addTerminal(ws).id
    workspaceStore.setFocusedTerminal(current)
  })

  afterEach(() => {
    workspaceStore.stopAutoSave()
  })

  function deps(result: PtyCreateResult) {
    const created: CreatePtyOptions[] = []
    const d = {
      getShell: vi.fn(async () => 'pwsh'),
      createPty: vi.fn(async (options: CreatePtyOptions) => { created.push(options); return result }),
      sendLaunchCommand: vi.fn(),
      releaseLaunchHold: vi.fn(),
      log: vi.fn(),
    } satisfies OpenApiCreditTabDeps
    return { d, created }
  }

  const terminals = () => workspaceStore.getState().terminals

  it('snippet: a new API tab (flag, title, focus) with the launch hold; the snippet goes to that tab only', async () => {
    const { d, created } = deps({ ok: true, created: true })
    const outcome = await openApiCreditTab({ workspaceId: ws, cwd: '/tmp/ws', customEnv: { A: '1' }, checkBeforeAdd: async () => true, launch: 'node -e "1"\n' }, d)
    expect(outcome.opened).toBe(true)
    const id = outcome.opened ? outcome.terminalId : ''
    expect(id).not.toBe(current)
    const tab = terminals().find(t => t.id === id)!
    expect(tab.creditMode).toBe('api')
    expect(tab.title.endsWith(API_CREDIT_TITLE_SUFFIX)).toBe(true)
    expect(workspaceStore.getState().focusedTerminalId).toBe(id)
    expect(created).toEqual([expect.objectContaining({ id, creditMode: 'api', holdInputUntilLaunch: true, workspaceId: ws, cwd: '/tmp/ws', shell: 'pwsh', customEnv: { A: '1' } })])
    expect(d.sendLaunchCommand.mock.calls).toEqual([[id, 'node -e "1"\r']])
    expect(d.releaseLaunchHold).not.toHaveBeenCalled()
    expect((window.electronAPI.pty.write as ReturnType<typeof vi.fn>)).not.toHaveBeenCalled()
    expect(d.log.mock.calls.flat().join('\n')).not.toContain('node -e')
  })

  it('a refusal by main: the tab is removed, nothing is sent (no fallback to a plain tab or the current tab)', async () => {
    for (const code of [API_KEY_UNAVAILABLE, AUTH_TOKEN_INHERITED, API_MODE_LOCAL_ONLY]) {
      const before = terminals().map(t => t.id)
      const { d } = deps({ ok: false, created: false, code })
      const outcome = await openApiCreditTab({ workspaceId: ws, cwd: '/tmp/ws', customEnv: {}, checkBeforeAdd: async () => true, launch: 'echo x' }, d)
      expect(outcome).toEqual({ opened: false, reason: 'refused', code })
      expect(terminals().map(t => t.id)).toEqual(before)
      expect(d.sendLaunchCommand).not.toHaveBeenCalled()
      expect(d.releaseLaunchHold).not.toHaveBeenCalled()
    }
    expect((window.electronAPI.pty.write as ReturnType<typeof vi.fn>)).not.toHaveBeenCalled()
  })

  it('not allowed (no key / remote window): no tab, no pty:create, nothing sent', async () => {
    const { d } = deps({ ok: true, created: true })
    const before = terminals().map(t => t.id)
    const outcome = await openApiCreditTab({ workspaceId: ws, cwd: '/tmp/ws', customEnv: {}, checkBeforeAdd: async () => false, launch: 'echo x' }, d)
    expect(outcome).toEqual({ opened: false, reason: 'not-allowed' })
    expect(terminals().map(t => t.id)).toEqual(before)
    expect(d.createPty).not.toHaveBeenCalled()
    expect(d.sendLaunchCommand).not.toHaveBeenCalled()
  })

  it('"+" menu (no snippet): as W2 — no launch hold, nothing typed', async () => {
    const { d, created } = deps({ ok: true, created: true })
    const outcome = await openApiCreditTab({ workspaceId: ws, cwd: '/tmp/ws', customEnv: {}, checkBeforeAdd: async () => true }, d)
    expect(outcome).toMatchObject({ opened: true, launched: false })
    expect(created[0]).not.toHaveProperty('holdInputUntilLaunch')
    expect(created[0]).toMatchObject({ creditMode: 'api' })
    expect(d.sendLaunchCommand).not.toHaveBeenCalled()
    expect(d.releaseLaunchHold).not.toHaveBeenCalled()
  })

  it('an already running PTY (created: false): the hold is released, nothing typed', async () => {
    const { d } = deps({ ok: true, created: false })
    const outcome = await openApiCreditTab({ workspaceId: ws, cwd: '/tmp/ws', customEnv: {}, checkBeforeAdd: async () => true, launch: 'echo x' }, d)
    expect(outcome).toMatchObject({ opened: true, launched: false })
    expect(d.sendLaunchCommand).not.toHaveBeenCalled()
    expect(d.releaseLaunchHold).toHaveBeenCalledTimes(1)
  })
})

describe('wiring and invariants (source guards)', () => {
  const read = (rel: string) => readFileSync(resolve(__dirname, rel), 'utf8')

  it('WorkspaceView listens for the request of its own workspace and opens the tab through openApiCreditTab', () => {
    const view = read('../WorkspaceView.tsx')
    expect(view).toContain('window.addEventListener(SNIPPET_API_TAB_EVENT, onRequest)')
    expect(view).toContain('request.workspaceId !== workspace.id')
    expect(view).toContain('await openApiCreditTab({')
  })

  it('snippet:* stays ALWAYS_LOCAL', () => {
    const table = read('../../../electron/remote/path-aware-channels.ts')
    for (const channel of ['snippet:create', 'snippet:update', 'snippet:getByWorkspace']) {
      expect(table).toMatch(new RegExp(`\\['${channel}', 'ALWAYS_LOCAL`))
    }
  })

  it('the three locales have the new snippet keys', () => {
    for (const locale of [en, zhTW, zhCN]) {
      const s = locale.snippets as Record<string, string>
      for (const key of ['runInApiTab', 'runInApiTabHint', 'apiTabInteractiveClaudeHint']) expect(typeof s[key]).toBe('string')
    }
  })
})

/**
 * T1214 (PLAN-081): the Git panel's "AI message" button (src/components/git-panel/AiCommitMessageButton.tsx, wired in
 * WorkingChangesPanel.tsx) on a mocked `window.electronAPI.git` — 🔴 nothing here reaches Claude.
 *
 * - disabled with nothing staged / an older host (No handler) / no AI API in the preload
 * - fills the commit box and never commits, never ticks amend
 * - text in the box → in-page confirm first (no window.confirm); "Keep mine" keeps the text
 * - while running: the commit box and the commit button are disabled, "Cancel" calls git-ai:cancel
 * - errors: not signed in, CLI too old, a context failure
 */
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import i18n from '../../i18n'
import { WorkingChangesPanel } from '../git-panel/WorkingChangesPanel'
import { aiDisabledReason, claudeFailureKind, newAiRequestId } from '../git-panel/ai-commit-message-model'
import type { GitChangeEntry } from '../git-panel/git-write-types'

const CWD = '/tmp/t1214-repo'
let changes: GitChangeEntry[]
let api: Record<string, ReturnType<typeof vi.fn>>
const CONTEXT = { ok: true, files: [{ path: 'a.ts', added: 1, deleted: 0, binary: false }], filesTruncated: false, diff: '+x\n', truncated: false, recentSubjects: ['feat: a'] }

beforeAll(async () => {
  await i18n.changeLanguage('en')
})

beforeEach(() => {
  changes = [{ path: 'a.ts', x: 'M', y: ' ' }]
  api = {
    getChanges: vi.fn(async () => ({ ok: true, entries: changes, didHitLimit: false })),
    stage: vi.fn(async () => ({ ok: true })),
    unstage: vi.fn(async () => ({ ok: true })),
    commit: vi.fn(async () => ({ ok: true, commit: '1234abc' })),
    getCommitContext: vi.fn(async () => CONTEXT),
    aiCommitMessage: vi.fn(async () => ({ ok: true, message: 'feat: generated message' })),
    cancelAiCommitMessage: vi.fn(async () => true),
  }
  ;(window as unknown as { electronAPI: unknown }).electronAPI = { platform: 'linux', git: api }
  vi.spyOn(window, 'confirm').mockImplementation(() => { throw new Error('window.confirm must not be used') })
})

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

function renderPanel() {
  render(
    <WorkingChangesPanel cwd={CWD} selectedFile={null} onSelectFile={() => {}} fallbackFiles={[]} onChanged={() => {}} onCommitted={() => {}} statusColor={() => '#fff'} />,
  )
}

const aiButton = () => screen.getByTestId('git-ai-commit-message') as HTMLButtonElement
const box = () => screen.getByLabelText(i18n.t('git.write.messageLabel')) as HTMLTextAreaElement
const commitButton = () => screen.getByRole('button', { name: i18n.t('git.write.commit') }) as HTMLButtonElement

describe('Git panel AI commit message (T1214)', () => {
  it('fills the empty commit box with the message; no commit, amend untouched', async () => {
    renderPanel()
    await waitFor(() => expect(aiButton().disabled).toBe(false))
    fireEvent.click(aiButton())
    await waitFor(() => expect(box().value).toBe('feat: generated message'))
    expect(api.getCommitContext).toHaveBeenCalledWith(CWD)
    expect(api.aiCommitMessage).toHaveBeenCalledTimes(1)
    const [id, ctx] = api.aiCommitMessage.mock.calls[0]
    expect(id).toMatch(/^[A-Za-z0-9_-]{8,64}$/)
    expect(ctx).toEqual(CONTEXT)
    expect(api.commit).not.toHaveBeenCalled()
    expect((screen.getByRole('checkbox', { name: i18n.t('git.write.amend') }) as HTMLInputElement).checked).toBe(false)
  })

  it('disabled with nothing staged (reason on hover)', async () => {
    changes = [{ path: 'a.ts', x: ' ', y: 'M' }]
    renderPanel()
    await waitFor(() => expect(api.getChanges).toHaveBeenCalled())
    await waitFor(() => expect(aiButton().title).toBe(i18n.t('git.write.ai.nothingStaged')))
    expect(aiButton().disabled).toBe(true)
  })

  it('an older host (No handler for git:commit-context): disabled with the reason, nothing sent to Claude', async () => {
    api.getCommitContext.mockRejectedValue(new Error("Error invoking remote method 'git:commit-context': Error: No handler for channel: git:commit-context"))
    renderPanel()
    await waitFor(() => expect(aiButton().disabled).toBe(false))
    fireEvent.click(aiButton())
    await waitFor(() => expect(aiButton().disabled).toBe(true))
    expect(aiButton().title).toBe(i18n.t('git.write.ai.unsupported'))
    expect(api.aiCommitMessage).not.toHaveBeenCalled()
  })

  it('a preload without the AI API: disabled', async () => {
    delete api.aiCommitMessage
    renderPanel()
    await waitFor(() => expect(api.getChanges).toHaveBeenCalled())
    expect(aiButton().disabled).toBe(true)
    expect(aiButton().title).toBe(i18n.t('git.write.ai.unsupported'))
  })

  it('text in the box → in-page confirm; "Keep mine" keeps it and sends nothing', async () => {
    renderPanel()
    await waitFor(() => expect(aiButton().disabled).toBe(false))
    fireEvent.change(box(), { target: { value: 'my own words' } })
    fireEvent.click(aiButton())
    expect(screen.getByText(i18n.t('git.write.ai.replaceConfirm'))).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: i18n.t('git.write.ai.keep') }))
    expect(box().value).toBe('my own words')
    expect(api.getCommitContext).not.toHaveBeenCalled()
    expect(screen.queryByText(i18n.t('git.write.ai.replaceConfirm'))).toBeNull()
  })

  it('text in the box → "Replace" generates and replaces it', async () => {
    renderPanel()
    await waitFor(() => expect(aiButton().disabled).toBe(false))
    fireEvent.change(box(), { target: { value: 'old' } })
    fireEvent.click(aiButton())
    fireEvent.click(screen.getByRole('button', { name: i18n.t('git.write.ai.replace') }))
    await waitFor(() => expect(box().value).toBe('feat: generated message'))
    expect(api.commit).not.toHaveBeenCalled()
  })

  it('while running: box and commit disabled; Cancel calls git-ai:cancel and the text stays', async () => {
    let finish: (v: unknown) => void = () => {}
    api.aiCommitMessage.mockImplementation(() => new Promise(resolve => { finish = resolve }))
    renderPanel()
    await waitFor(() => expect(aiButton().disabled).toBe(false))
    fireEvent.click(aiButton())
    await waitFor(() => expect(screen.getByText(i18n.t('git.write.ai.running'))).toBeTruthy())
    expect(box().disabled).toBe(true)
    expect(commitButton().disabled).toBe(true)
    fireEvent.click(screen.getByRole('button', { name: i18n.t('common.cancel') }))
    const id = api.aiCommitMessage.mock.calls[0][0]
    expect(api.cancelAiCommitMessage).toHaveBeenCalledWith(id)
    await act(async () => { finish({ ok: false, code: 'CANCELLED' }) })
    await waitFor(() => expect(box().disabled).toBe(false))
    expect(box().value).toBe('')
    expect(screen.queryByRole('alert')).toBeNull()
  })

  it('errors: not signed in / CLI too old / context failure are shown; the box is kept', async () => {
    api.aiCommitMessage.mockResolvedValueOnce({ ok: false, code: 'CLAUDE_ERROR', detail: 'Not logged in · Please run /login' })
    renderPanel()
    await waitFor(() => expect(aiButton().disabled).toBe(false))
    fireEvent.click(aiButton())
    await waitFor(() => expect(screen.getByRole('alert').textContent).toBe(i18n.t('git.write.ai.error.auth')))

    api.aiCommitMessage.mockResolvedValueOnce({ ok: false, code: 'CLAUDE_ERROR', detail: 'Claude Code 2.1.1 does not support this model; version 2.1.280 or newer is required (claude_code_version_too_old)' })
    fireEvent.click(aiButton())
    await waitFor(() => expect(screen.getByRole('alert').textContent).toBe(i18n.t('git.write.ai.error.cliTooOld', { version: '2.1.280' })))

    api.getCommitContext.mockResolvedValueOnce({ ok: false, code: 'NOT_A_REPO' })
    fireEvent.click(aiButton())
    await waitFor(() => expect(screen.getByRole('alert').textContent).toBe(i18n.t('git.write.error.NOT_A_REPO')))
    expect(box().value).toBe('')
  })

  it('existing commit flow unchanged: type, Ctrl+Enter commits', async () => {
    renderPanel()
    await waitFor(() => expect(aiButton().disabled).toBe(false))
    fireEvent.change(box(), { target: { value: 'manual' } })
    fireEvent.keyDown(box(), { key: 'Enter', ctrlKey: true })
    await waitFor(() => expect(api.commit).toHaveBeenCalledWith(CWD, 'manual', { amend: false }))
    expect(api.aiCommitMessage).not.toHaveBeenCalled()
  })
})

describe('ai-commit-message-model (T1214)', () => {
  it('disabled reasons', () => {
    expect(aiDisabledReason({ supported: false, stagedCount: 3, busy: false })).toBe('unsupported')
    expect(aiDisabledReason({ supported: true, stagedCount: 3, busy: true })).toBe('busy')
    expect(aiDisabledReason({ supported: true, stagedCount: 0, busy: false })).toBe('nothing-staged')
    expect(aiDisabledReason({ supported: true, stagedCount: 1, busy: false })).toBeNull()
  })

  it('request ids match the main-side pattern; failure kinds', () => {
    expect(newAiRequestId()).toMatch(/^[A-Za-z0-9_-]{8,64}$/)
    expect(claudeFailureKind('API Error: 429 rate limit').kind).toBe('limit')
    expect(claudeFailureKind('Invalid API key · Please run /login').kind).toBe('auth')
    expect(claudeFailureKind('something else').kind).toBe('other')
  })

  it('the AI button never uses window.confirm (source guard)', async () => {
    const fs = await import('fs')
    const path = await import('path')
    const src = fs.readFileSync(path.resolve(__dirname, '../git-panel/AiCommitMessageButton.tsx'), 'utf8')
    const code = src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '')
    expect(code).not.toMatch(/window\.confirm|\bconfirm\(/)
  })
})

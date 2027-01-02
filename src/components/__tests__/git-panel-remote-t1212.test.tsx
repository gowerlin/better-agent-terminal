/**
 * T1212 (PLAN-081): the Git panel's fetch / pull / push bar (src/components/git-panel/GitRemoteBar.tsx,
 * git-remote-model.ts, openGitTerminal.ts) on a mocked `window.electronAPI.git`.
 *
 * - branch / upstream / ↑↓; the three buttons call the channels with an op id; success re-reads the log
 * - running: progress polled with the same op id, "Cancel" cancels that op
 * - failures: the explanation, git's words, "Open in terminal" prefilling (no Enter) the command in a
 *   new tab of the workspace in the panel's folder; push rejected → "Pull"; no upstream → "Publish branch"
 *   (remote picked when several); divergent → merge / rebase / ff-only once, "remember" off by default
 * - detached HEAD: push / pull disabled with the reason; merge / rebase in progress: "Abort"
 * - a host without the channels (`No handler`): one line, no buttons
 * - 🔴 no regression: the working-changes column (T1202 / T1211) still works with the bar above it
 */
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import i18n from '../../i18n'
import { GitPanel } from '../GitPanel'
import { GitRemoteBar, GIT_PROGRESS_POLL_MS } from '../git-panel/GitRemoteBar'
import { failureAction, failureTextKey, newGitOpId, remoteButtons, terminalCommandFor } from '../git-panel/git-remote-model'
import { openGitTerminal } from '../git-panel/openGitTerminal'
import { workspaceStore } from '../../stores/workspace-store'
import type { GitSyncState, GitWriteFailure } from '../git-panel/git-write-types'

const CWD = '/tmp/t1212-repo'
let state: GitSyncState
let api: Record<string, ReturnType<typeof vi.fn>>

const baseState = (over: Partial<GitSyncState> = {}): GitSyncState => ({
  branch: 'main', detached: false, upstream: 'origin/main', remotes: ['origin'], ahead: 2, behind: 1, inProgress: null, ...over,
})

beforeAll(async () => {
  await i18n.changeLanguage('en')
})

beforeEach(() => {
  state = baseState()
  api = {
    getLog: vi.fn(async () => [{ hash: 'abcdef1234567890', author: 'me', date: new Date().toISOString(), message: 'first commit' }]),
    getStatus: vi.fn(async () => [{ status: 'M', file: 'a.txt' }]),
    getBranch: vi.fn(async () => 'main'),
    getRoot: vi.fn(async () => CWD),
    getDiffFiles: vi.fn(async () => []),
    getDiff: vi.fn(async () => ''),
    getChanges: vi.fn(async () => ({ ok: true, entries: [{ path: 'a.txt', x: ' ', y: 'M' }], didHitLimit: false })),
    stage: vi.fn(async () => ({ ok: true })),
    unstage: vi.fn(async () => ({ ok: true })),
    commit: vi.fn(async () => ({ ok: true, commit: '1234abc' })),
    getSyncState: vi.fn(async () => ({ ok: true, ...state })),
    fetch: vi.fn(async () => ({ ok: true, op: 'fetch', state })),
    pull: vi.fn(async () => ({ ok: true, op: 'pull', state })),
    push: vi.fn(async () => ({ ok: true, op: 'push', state })),
    getRemoteProgress: vi.fn(async () => ({ ok: true, running: true, op: 'fetch', phase: 'Receiving objects', percent: 42, elapsedMs: 10 })),
    cancelRemote: vi.fn(async () => ({ ok: true })),
    abortOperation: vi.fn(async () => ({ ok: true, ...baseState({ inProgress: null }) })),
  }
  ;(window as unknown as { electronAPI: unknown }).electronAPI = {
    platform: 'linux',
    git: api,
    fs: { readFile: vi.fn(async () => ({ content: 'x' })) },
  }
})

afterEach(() => {
  cleanup()
  vi.useRealTimers()
})

async function renderBar() {
  const onSynced = vi.fn()
  render(<GitRemoteBar cwd={CWD} workspaceFolderPath={CWD} onSynced={onSynced} />)
  await screen.findByRole('button', { name: 'Fetch' })
  return { onSynced }
}

const fail = (f: Partial<GitWriteFailure>, over: Partial<GitSyncState> = {}) => ({ ok: false, code: 'GIT_ERROR', ...f, state: baseState(over) })

describe('fetch / pull / push bar (T1212)', () => {
  it('shows branch → upstream ↑↓ and runs fetch / pull / push with an op id; success re-reads the panel', async () => {
    const { onSynced } = await renderBar()
    expect(screen.getByText(/origin\/main ↑2 ↓1/)).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Fetch' }))
    await screen.findByText('Fetched.')
    expect(api.fetch).toHaveBeenCalledWith(CWD, { opId: expect.stringMatching(/^[A-Za-z0-9_-]{8,64}$/) })
    fireEvent.click(screen.getByRole('button', { name: 'Pull' }))
    await screen.findByText('Pulled.')
    expect(api.pull).toHaveBeenCalledWith(CWD, { opId: expect.any(String) })
    fireEvent.click(screen.getByRole('button', { name: 'Push' }))
    await screen.findByText('Pushed.')
    expect(api.push).toHaveBeenCalledWith(CWD, { opId: expect.any(String) })
    expect(onSynced).toHaveBeenCalledTimes(3)
  })

  it('running: polls the progress of that op and "Cancel" cancels it', async () => {
    let release!: (v: unknown) => void
    api.fetch.mockImplementation(() => new Promise(r => { release = r }))
    await renderBar()
    fireEvent.click(screen.getByRole('button', { name: 'Fetch' }))
    const opId = api.fetch.mock.calls[0][1].opId
    await waitFor(() => expect(api.getRemoteProgress).toHaveBeenCalledWith(opId), { timeout: GIT_PROGRESS_POLL_MS * 5 })
    await screen.findByText('Fetching… Receiving objects 42%')
    expect(screen.getByRole('button', { name: 'Fetch' })).toBeDisabled()
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }))
    expect(api.cancelRemote).toHaveBeenCalledWith(opId)
    await act(async () => { release({ ok: false, code: 'CANCELLED', reason: 'cancelled', state }) })
    await screen.findByText('Cancelled.')
  })

  it('auth needed → explanation, git words, "Open in terminal" prefills `git fetch` in a new tab (no Enter)', async () => {
    api.fetch.mockResolvedValue(fail({ reason: 'auth-required', detail: "bat-askpass: refused username\nfatal: could not read Username for 'https://***@example.invalid'" }))
    const ws = workspaceStore.addWorkspace('repo', CWD)
    const addTerminal = vi.spyOn(workspaceStore, 'addTerminal')
    const create = vi.fn(async () => ({ ok: true, created: true }))
    const send = vi.fn()
    ;(window as unknown as { electronAPI: Record<string, unknown> }).electronAPI.pty = { create, launchCommand: vi.fn(async () => undefined), write: send }
    ;(window as unknown as { electronAPI: Record<string, unknown> }).electronAPI.settings = { getShellPath: vi.fn(async () => undefined) }
    await renderBar()
    fireEvent.click(screen.getByRole('button', { name: 'Fetch' }))
    await screen.findByText('This remote needs a user name and password, which the panel cannot ask for.')
    expect(screen.getByText(/refused username/)).toBeInTheDocument()
    expect(screen.getByText('git fetch')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Open in terminal' }))
    await waitFor(() => expect(create).toHaveBeenCalledWith(expect.objectContaining({ cwd: CWD, type: 'terminal', workspaceId: ws.id, holdInputUntilLaunch: true })))
    expect(addTerminal).toHaveBeenCalledWith(ws.id)
    addTerminal.mockRestore()
    workspaceStore.removeWorkspace(ws.id)
  })

  it('push rejected → "Pull" button; no upstream → "Publish branch" (push -u to the only remote)', async () => {
    api.push.mockResolvedValueOnce(fail({ reason: 'push-rejected' }))
    await renderBar()
    fireEvent.click(screen.getByRole('button', { name: 'Push' }))
    await screen.findByText('Push rejected: the remote has commits you do not have. Pull first, then push.')
    const pulls = screen.getAllByRole('button', { name: 'Pull' })
    fireEvent.click(pulls[pulls.length - 1])
    await waitFor(() => expect(api.pull).toHaveBeenCalledTimes(1))
    cleanup()

    state = baseState({ upstream: null, ahead: null, behind: null, branch: 'feature/x' })
    await renderBar()
    expect(screen.getByRole('button', { name: 'Pull' })).toBeDisabled()
    fireEvent.click(screen.getByRole('button', { name: 'Publish branch' }))
    await waitFor(() => expect(api.push).toHaveBeenLastCalledWith(CWD, { opId: expect.any(String), publish: { remote: 'origin' } }))
  })

  it('publish with several remotes → pick one (origin first)', async () => {
    state = baseState({ upstream: null, ahead: null, behind: null, remotes: ['fork', 'origin'] })
    await renderBar()
    fireEvent.click(screen.getByRole('button', { name: 'Publish branch' }))
    const select = screen.getByRole('combobox', { name: 'Publish to remote:' }) as HTMLSelectElement
    expect(select.value).toBe('origin')
    fireEvent.change(select, { target: { value: 'fork' } })
    const publishButtons = screen.getAllByRole('button', { name: 'Publish branch' })
    fireEvent.click(publishButtons[publishButtons.length - 1])
    await waitFor(() => expect(api.push).toHaveBeenCalledWith(CWD, { opId: expect.any(String), publish: { remote: 'fork' } }))
  })

  it('divergent → merge / rebase / ff-only once; remember off by default, off for ff-only', async () => {
    api.pull.mockResolvedValueOnce(fail({ reason: 'divergent' }))
    await renderBar()
    fireEvent.click(screen.getByRole('button', { name: 'Pull' }))
    await screen.findByText('Both the local branch and the remote have new commits. How should this pull integrate them?')
    const remember = screen.getByRole('checkbox', { name: 'Remember (write pull.rebase in this repository)' })
    expect(remember).not.toBeChecked()
    fireEvent.click(screen.getByRole('radio', { name: 'Fast-forward only' }))
    expect(remember).toBeDisabled()
    fireEvent.click(screen.getByRole('radio', { name: 'Rebase' }))
    fireEvent.click(remember)
    const pulls = screen.getAllByRole('button', { name: 'Pull' })
    fireEvent.click(pulls[pulls.length - 1])
    await waitFor(() => expect(api.pull).toHaveBeenLastCalledWith(CWD, { opId: expect.any(String), mode: 'rebase', remember: true }))
  })

  it('detached HEAD: push / pull disabled with the reason; merge in progress: "Abort merge"', async () => {
    state = baseState({ detached: true, branch: null, upstream: null, ahead: null, behind: null })
    await renderBar()
    expect(screen.getByRole('button', { name: 'Push' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Pull' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Fetch' })).toBeEnabled()
    expect(screen.getAllByText(/Not on a branch \(detached HEAD\)/).length).toBeGreaterThan(0)
    cleanup()

    state = baseState({ inProgress: 'merge' })
    const { onSynced } = await renderBar()
    expect(screen.getByRole('button', { name: 'Pull' })).toBeDisabled()
    fireEvent.click(screen.getByRole('button', { name: 'Abort merge' }))
    await waitFor(() => expect(api.abortOperation).toHaveBeenCalledWith(CWD, 'merge'))
    await screen.findByText('Aborted.')
    expect(onSynced).toHaveBeenCalled()
  })

  it('a host without the channels (No handler) → one line, no buttons', async () => {
    api.getSyncState.mockRejectedValue(new Error("Error invoking remote method 'git:sync-state': Error: No handler for channel: git:sync-state"))
    render(<GitRemoteBar cwd={CWD} workspaceFolderPath={CWD} onSynced={vi.fn()} />)
    await screen.findByText(/does not support fetch \/ pull \/ push/)
    expect(screen.queryByRole('button', { name: 'Fetch' })).toBeNull()
  })

  it('🔴 no regression: the panel still opens the working changes and stages a file with the bar above', async () => {
    render(<GitPanel workspaceFolderPath={CWD} />)
    await screen.findByRole('button', { name: 'Fetch' })
    fireEvent.click(await screen.findByText('Uncommitted Changes'))
    fireEvent.click(await screen.findByRole('checkbox', { name: 'Stage a.txt' }))
    await waitFor(() => expect(api.stage).toHaveBeenCalledWith(CWD, ['a.txt']))
  })
})

describe('git-remote-model (T1212)', () => {
  it('op ids match the host rule', () => {
    for (let i = 0; i < 20; i++) expect(newGitOpId()).toMatch(/^[A-Za-z0-9_-]{8,64}$/)
  })

  it('buttons per state', () => {
    expect(remoteButtons(null).fetch.enabled).toBe(false)
    expect(remoteButtons(baseState({ remotes: [] })).fetch).toEqual({ enabled: false, hintKey: 'git.remote.noRemote' })
    expect(remoteButtons(baseState({ detached: true, branch: null })).push).toMatchObject({ enabled: false, publish: false })
    expect(remoteButtons(baseState({ upstream: null })).push).toMatchObject({ enabled: true, publish: true })
    expect(remoteButtons(baseState({ inProgress: 'rebase' })).pull).toEqual({ enabled: false, hintKey: 'git.remote.inProgress.rebase' })
    expect(remoteButtons(baseState()).push).toEqual({ enabled: true, publish: false })
  })

  it('terminal commands: never with a secret, the failed op itself, ssh-add, git status', () => {
    const f = (reason: GitWriteFailure['reason']): GitWriteFailure => ({ ok: false, code: 'GIT_ERROR', reason })
    expect(terminalCommandFor('fetch', f('auth-required'))).toBe('git fetch')
    expect(terminalCommandFor('push', f('host-key'), 'origin', 'feature/x')).toBe('git push -u origin feature/x')
    expect(terminalCommandFor('pull', f('ssh-key'))).toBe('ssh-add')
    expect(terminalCommandFor('commit', f('signing'))).toBe('git commit')
    expect(terminalCommandFor('pull', f('conflict'))).toBe('git status')
    expect(terminalCommandFor('push', f('push-rejected'))).toBeNull()
    expect(failureAction('push', f('push-rejected'))).toBe('pull')
    expect(failureAction('push', f('no-upstream'))).toBe('publish')
    expect(failureAction('pull', f('divergent'))).toBe('choose-pull-mode')
    expect(failureTextKey({ ok: false, code: 'BUSY' })).toBe('git.write.error.BUSY')
    expect(failureTextKey(f('other'))).toBe('git.write.error.GIT_ERROR')
  })

  it('every reason / code the host returns has text in the three locales', async () => {
    const reasons = ['auth-required', 'auth-failed', 'ssh-key', 'host-key', 'remote-unreachable', 'push-rejected', 'no-upstream', 'detached',
      'divergent', 'not-fast-forward', 'conflict', 'dirty', 'signing', 'timeout', 'idle-timeout', 'cancelled']
    const codes = ['CANCELLED', 'BUSY', 'DETACHED', 'NO_REMOTE', 'NOT_FOUND', 'TIMEOUT', 'GIT_ERROR']
    for (const lng of ['en', 'zh-TW', 'zh-CN']) {
      for (const r of reasons) expect(i18n.exists(`git.remote.reason.${r}`, { lng }), `${lng} ${r}`).toBe(true)
      for (const c of codes) expect(i18n.exists(`git.write.error.${c}`, { lng }), `${lng} ${c}`).toBe(true)
    }
  })

  it('openGitTerminal: no workspace → nothing opened; the command is typed without Enter', async () => {
    const deps = { getShell: vi.fn(async () => undefined), createPty: vi.fn(async () => ({ ok: true, created: true })), sendLaunchCommand: vi.fn(), releaseLaunchHold: vi.fn() }
    const none = vi.spyOn(workspaceStore, 'getState').mockReturnValue({ ...workspaceStore.getState(), workspaces: [], activeWorkspaceId: null })
    expect(await openGitTerminal({ workspaceFolderPath: '/nowhere', cwd: '/nowhere', command: 'git fetch' }, deps as never)).toEqual({ opened: false })
    none.mockRestore()
    const ws = workspaceStore.addWorkspace('repo2', '/tmp/t1212-repo2')
    const outcome = await openGitTerminal({ workspaceFolderPath: '/tmp/t1212-repo2', cwd: '/tmp/t1212-repo2/wt', command: 'git push\r\n' }, deps as never)
    expect(outcome).toMatchObject({ opened: true, prefilled: true })
    expect(deps.sendLaunchCommand).toHaveBeenCalledWith(expect.any(String), 'git push')
    expect(deps.createPty).toHaveBeenCalledWith(expect.objectContaining({ cwd: '/tmp/t1212-repo2/wt', workspaceId: ws.id }))
    workspaceStore.removeWorkspace(ws.id)
  })
})

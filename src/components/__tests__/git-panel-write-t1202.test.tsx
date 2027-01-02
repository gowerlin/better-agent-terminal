/**
 * T1202 (PLAN-081 route C): the Git panel's working-changes column (src/components/git-panel/
 * WorkingChangesPanel.tsx, git-changes-model.ts) on a mocked `window.electronAPI.git`.
 *
 * - "Uncommitted Changes" → Staged / Changes lists; a checkbox stages / unstages exactly that file
 *   (both paths of a rename); the lists are reloaded from `git:changes` afterwards
 * - commit: disabled until something is staged and a message is typed; the message and amend go to
 *   `git:commit`; success shows the short hash and reloads the log; failure shows git's words
 * - a host without the channels (`No handler`, older bat-server): read-only old list, disabled commit
 *   box with the reason, no error
 * - 🔴 no regression: the commit list, a commit's file list and its diff are as before
 */
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import i18n from '../../i18n'
import { GitPanel } from '../GitPanel'
import { canCommit, groupChanges } from '../git-panel/git-changes-model'
import type { GitChangeEntry } from '../git-panel/git-write-types'

const CWD = '/tmp/t1202-repo'
let changes: GitChangeEntry[]
let api: Record<string, ReturnType<typeof vi.fn>>

beforeAll(async () => {
  await i18n.changeLanguage('en')
})

beforeEach(() => {
  changes = [
    { path: 'a.txt', x: '?', y: '?' },
    { path: 'src/b.ts', x: 'M', y: ' ' },
    { path: 'old.txt', rename: 'new.txt', x: 'R', y: ' ' },
  ]
  api = {
    getLog: vi.fn(async () => [{ hash: 'abcdef1234567890', author: 'me', date: new Date().toISOString(), message: 'first commit' }]),
    getStatus: vi.fn(async () => [{ status: '??', file: 'a.txt' }, { status: 'M', file: 'src/b.ts' }]),
    getBranch: vi.fn(async () => 'main'),
    getRoot: vi.fn(async () => CWD),
    getDiffFiles: vi.fn(async () => [{ status: 'M', file: 'x.ts' }]),
    getDiff: vi.fn(async () => 'diff --git a/x b/x\n+added line'),
    getChanges: vi.fn(async () => ({ ok: true, entries: changes, didHitLimit: false })),
    stage: vi.fn(async () => ({ ok: true })),
    unstage: vi.fn(async () => ({ ok: true })),
    commit: vi.fn(async () => ({ ok: true, commit: '1234abc' })),
  }
  ;(window as unknown as { electronAPI: unknown }).electronAPI = {
    platform: 'linux',
    git: api,
    fs: { readFile: vi.fn(async () => ({ content: 'x' })) },
  }
})

afterEach(() => {
  cleanup()
})

async function openWorking() {
  render(<GitPanel workspaceFolderPath={CWD} />)
  fireEvent.click(await screen.findByText('Uncommitted Changes'))
  await screen.findByText('Staged')
}

describe('Git panel working changes (T1202)', () => {
  it('lists Staged and Changes with checkboxes; a checkbox stages / unstages that file', async () => {
    await openWorking()
    const stageA = screen.getByRole('checkbox', { name: 'Stage a.txt' })
    expect(stageA).not.toBeChecked()
    expect(screen.getByRole('checkbox', { name: 'Unstage src/b.ts' })).toBeChecked()
    expect(screen.getByRole('checkbox', { name: 'Unstage new.txt' })).toBeChecked()

    fireEvent.click(stageA)
    await waitFor(() => expect(api.stage).toHaveBeenCalledWith(CWD, ['a.txt']))
    await waitFor(() => expect(api.getChanges).toHaveBeenCalledTimes(2))

    fireEvent.click(screen.getByRole('checkbox', { name: 'Unstage new.txt' }))
    // A rename: both sides, so the old path's deletion is unstaged too.
    await waitFor(() => expect(api.unstage).toHaveBeenCalledWith(CWD, ['new.txt', 'old.txt']))
  })

  it('commit is enabled with something staged and a message; sends message + amend; shows the hash', async () => {
    await openWorking()
    const button = screen.getByRole('button', { name: 'Commit' })
    expect(button).toBeDisabled()
    fireEvent.change(screen.getByRole('textbox', { name: 'Commit message' }), { target: { value: 'T1202 message' } })
    expect(button).toBeEnabled()
    fireEvent.click(button)
    await waitFor(() => expect(api.commit).toHaveBeenCalledWith(CWD, 'T1202 message', { amend: false }))
    expect(await screen.findByRole('status')).toHaveTextContent('Committed 1234abc')
    await waitFor(() => expect(api.getLog).toHaveBeenCalledTimes(2))
    expect(screen.getByRole('textbox', { name: 'Commit message' })).toHaveValue('')
    // The column stays open after the commit (the selection is not reset).
    expect(screen.getByText('Staged')).toBeInTheDocument()
  })

  it('amend may keep the old message (empty) and is sent as amend', async () => {
    changes = [{ path: 'a.txt', x: '?', y: '?' }]
    await openWorking()
    const button = screen.getByRole('button', { name: 'Commit' })
    expect(button).toBeDisabled()
    fireEvent.click(screen.getByRole('checkbox', { name: 'Amend' }))
    expect(button).toBeEnabled()
    fireEvent.click(button)
    await waitFor(() => expect(api.commit).toHaveBeenCalledWith(CWD, '', { amend: true }))
  })

  it('a failed write shows the code text and git\'s own words', async () => {
    api.commit.mockResolvedValueOnce({ ok: false, code: 'GIT_ERROR', gitErrorCode: 'NoUserNameConfigured', detail: 'Author identity unknown' })
    await openWorking()
    fireEvent.change(screen.getByRole('textbox', { name: 'Commit message' }), { target: { value: 'm' } })
    fireEvent.click(screen.getByRole('button', { name: 'Commit' }))
    const alert = await screen.findByRole('alert')
    expect(alert).toHaveTextContent('git failed.')
    expect(alert).toHaveTextContent('Author identity unknown')
  })

  it('an older bat-server (No handler): read-only old list, disabled commit box with the reason, no error', async () => {
    api.getChanges.mockRejectedValue(new Error("Error invoking remote method 'git:changes': Error: No handler for channel: git:changes"))
    render(<GitPanel workspaceFolderPath={CWD} />)
    fireEvent.click(await screen.findByText('Uncommitted Changes'))
    expect(await screen.findByRole('note')).toHaveTextContent(/no Git write support/)
    expect(screen.queryAllByRole('checkbox', { name: /^(Stage|Unstage) / })).toHaveLength(0)
    expect(screen.getByText('a.txt')).toBeInTheDocument()
    expect(screen.getByRole('textbox', { name: 'Commit message' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Commit' })).toBeDisabled()
    expect(screen.queryByRole('alert')).toBeNull()
  })

  it('🔴 no regression: selecting a commit shows its files and diff as before', async () => {
    render(<GitPanel workspaceFolderPath={CWD} />)
    fireEvent.click(await screen.findByText('first commit'))
    await waitFor(() => expect(api.getDiffFiles).toHaveBeenCalledWith(CWD, 'abcdef1234567890'))
    const fileList = document.querySelector('.git-file-list') as HTMLElement
    fireEvent.click(await within(fileList).findByText('x.ts'))
    expect(await screen.findByText('+added line')).toBeInTheDocument()
    expect(api.getChanges).not.toHaveBeenCalled()
    expect(screen.queryByText('Staged')).toBeNull()
  })

  it('not a git repository: the panel says so (no write controls)', async () => {
    api.getBranch.mockResolvedValue(null)
    render(<GitPanel workspaceFolderPath={CWD} />)
    expect(await screen.findByText('Not a git repository')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Commit' })).toBeNull()
  })
})

describe('git-changes-model (T1202)', () => {
  it('groups by index / worktree side; MM is in both; ignored in neither', () => {
    const groups = groupChanges([
      { path: 'mm.txt', x: 'M', y: 'M' },
      { path: 'u.txt', x: '?', y: '?' },
      { path: 'i.txt', x: '!', y: '!' },
      { path: 'd.txt', x: ' ', y: 'D' },
      { path: 'a.txt', x: 'A', y: ' ' },
    ])
    expect(groups.staged.map(r => `${r.status}:${r.path}`)).toEqual(['M:mm.txt', 'A:a.txt'])
    expect(groups.unstaged.map(r => `${r.status}:${r.path}`)).toEqual(['M:mm.txt', 'U:u.txt', 'D:d.txt'])
  })
  it('canCommit', () => {
    expect(canCommit(0, 'm', false)).toBe(false)
    expect(canCommit(1, '  ', false)).toBe(false)
    expect(canCommit(1, 'm', false)).toBe(true)
    expect(canCommit(0, '', true)).toBe(true)
  })
})

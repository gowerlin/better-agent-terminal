/**
 * T1211 (PLAN-081): merge conflicts in the Git panel's working-changes column
 * (src/components/git-panel/WorkingChangesPanel.tsx, GitConflictBar.tsx, git-changes-model.ts).
 *
 * - conflicted files (`UU` / `AA` / `DD` / `AU` / `UA` / `DU` / `UD`) are in their own "Merge Conflicts"
 *   list, marked `!` + "Conflict" with the hint on hover, and no longer in Staged / Changes
 * - checking a conflicted file still stages it (`git:stage`), as before
 * - the line above the lists: "merge or rebase in progress" + "Open in VS Code" → the existing
 *   `shell.openInEditor(cwd, editorType, customPath)` with the editor from Settings; failures shown
 * - a remote window: the button is disabled with the reason, `openInEditor` is never called
 * - untracked files keep `U` with their own hover text (not the conflict mark); no conflicts → no line
 */
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import i18n from '../../i18n'
import { GitPanel } from '../GitPanel'
import { groupChanges, isConflictCode } from '../git-panel/git-changes-model'
import type { GitChangeEntry } from '../git-panel/git-write-types'
import { resetRemoteWindowCache } from '../../hooks/useIsRemoteWindow'
import { settingsStore } from '../../stores/settings-store'

const CWD = '/tmp/t1211-repo'
let changes: GitChangeEntry[]
let api: Record<string, ReturnType<typeof vi.fn>>
let openInEditor: ReturnType<typeof vi.fn>
let windowProfile: string | null

beforeAll(async () => {
  await i18n.changeLanguage('en')
})

beforeEach(() => {
  resetRemoteWindowCache()
  windowProfile = null
  changes = [
    { path: 'src/both.ts', x: 'U', y: 'U' },
    { path: 'added.txt', x: 'A', y: 'A' },
    { path: 'new.txt', x: '?', y: '?' },
    { path: 'src/b.ts', x: 'M', y: ' ' },
  ]
  api = {
    getLog: vi.fn(async () => [{ hash: 'abcdef1234567890', author: 'me', date: new Date().toISOString(), message: 'first commit' }]),
    getStatus: vi.fn(async () => [{ status: 'UU', file: 'src/both.ts' }, { status: '??', file: 'new.txt' }]),
    getBranch: vi.fn(async () => 'main'),
    getRoot: vi.fn(async () => CWD),
    getDiffFiles: vi.fn(async () => []),
    getDiff: vi.fn(async () => ''),
    getChanges: vi.fn(async () => ({ ok: true, entries: changes, didHitLimit: false })),
    stage: vi.fn(async () => ({ ok: true })),
    unstage: vi.fn(async () => ({ ok: true })),
    commit: vi.fn(async () => ({ ok: true, commit: '1234abc' })),
  }
  openInEditor = vi.fn(async () => ({ success: true }))
  ;(window as unknown as { electronAPI: unknown }).electronAPI = {
    platform: 'linux',
    git: api,
    fs: { readFile: vi.fn(async () => ({ content: 'x' })) },
    shell: { openInEditor },
    app: { getWindowProfile: vi.fn(async () => windowProfile) },
    profile: { listLocal: vi.fn(async () => ({ profiles: [{ id: 'p-remote', type: 'remote' }, { id: 'p-local', type: 'local' }] })) },
  }
  vi.spyOn(settingsStore, 'getSettings').mockReturnValue({
    ...settingsStore.getSettings(),
    vscodeEditorType: 'code-insiders',
    vscodeInsidersPath: '/opt/insiders/code',
    vscodePath: '/opt/code/code',
  })
})

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

async function openWorking() {
  render(<GitPanel workspaceFolderPath={CWD} />)
  fireEvent.click(await screen.findByText('Uncommitted Changes'))
  await screen.findByText('Staged')
}

function groupOf(header: string): string[] {
  // Rows after a group header, up to the next header.
  const headerEl = screen.getByText(header).closest('.git-change-group-header')!
  const out: string[] = []
  let el = headerEl.nextElementSibling
  while (el && !el.classList.contains('git-change-group-header')) {
    if (el.classList.contains('git-change-item')) out.push(el.querySelector('.git-file-name')!.textContent ?? '')
    el = el.nextElementSibling
  }
  return out
}

describe('Git panel merge conflicts (T1211)', () => {
  it('lists conflicted files in their own group with the conflict mark and hint', async () => {
    await openWorking()
    expect(groupOf('Merge Conflicts')).toEqual(['both.ts', 'added.txt'])
    expect(groupOf('Staged')).toEqual(['b.ts'])
    expect(groupOf('Changes')).toEqual(['new.txt'])

    const row = screen.getByText('both.ts').closest('.git-change-item') as HTMLElement
    expect(row).toHaveClass('git-change-conflict')
    expect(row.getAttribute('title')).toMatch(/Resolve the conflict in the editor first/)
    expect(within(row).getByText('Conflict')).toBeInTheDocument()
    const status = row.querySelector('.git-file-status')!
    expect(status.textContent).toBe('!')
    expect(status.getAttribute('title')).toMatch(/^Conflict \(UU\)/)
  })

  it('checking a conflicted file still stages it', async () => {
    await openWorking()
    const box = screen.getByRole('checkbox', { name: 'Stage src/both.ts' })
    expect(box).not.toBeChecked()
    fireEvent.click(box)
    await waitFor(() => expect(api.stage).toHaveBeenCalledWith(CWD, ['src/both.ts']))
  })

  it('shows the in-progress line; "Open in VS Code" opens the folder with the Settings editor', async () => {
    await openWorking()
    const bar = document.querySelector('.git-conflict-bar') as HTMLElement
    expect(bar).not.toBeNull()
    expect(bar).toHaveAttribute('role', 'note')
    expect(within(bar).getByText(/A merge or rebase is in progress: 2 file\(s\) have conflicts/)).toBeInTheDocument()
    const btn = within(bar).getByRole('button', { name: 'Open in VS Code' })
    await waitFor(() => expect(btn).toBeEnabled())
    fireEvent.click(btn)
    await waitFor(() => expect(openInEditor).toHaveBeenCalledWith(CWD, 'code-insiders', '/opt/insiders/code'))
  })

  it('shows why opening failed', async () => {
    openInEditor.mockResolvedValueOnce({ success: false, error: { type: 'ENOENT', executable: 'code', message: 'x' } })
    await openWorking()
    const btn = screen.getByRole('button', { name: 'Open in VS Code' })
    await waitFor(() => expect(btn).toBeEnabled())
    fireEvent.click(btn)
    expect(await screen.findByRole('alert')).toHaveTextContent('VS Code executable not found: code')
  })

  it('a remote window: the button is disabled with the reason and never calls openInEditor', async () => {
    windowProfile = 'p-remote'
    await openWorking()
    expect(await screen.findByText(/Not available in a remote window/)).toBeInTheDocument()
    const btn = screen.getByRole('button', { name: 'Open in VS Code' })
    expect(btn).toBeDisabled()
    fireEvent.click(btn)
    expect(openInEditor).not.toHaveBeenCalled()
  })

  it('untracked files keep U with their own hover text; no conflicts → no line', async () => {
    changes = [{ path: 'new.txt', x: '?', y: '?' }]
    await openWorking()
    const row = screen.getByText('new.txt').closest('.git-change-item') as HTMLElement
    expect(row).not.toHaveClass('git-change-conflict')
    expect(row.getAttribute('title')).toBeNull()
    const status = row.querySelector('.git-file-status')!
    expect(status.textContent).toBe('U')
    expect(status.getAttribute('title')).toMatch(/^Untracked: .*not a conflict/)
    expect(within(row).queryByText('Conflict')).toBeNull()
    expect(screen.queryByText('Merge Conflicts')).toBeNull()
    expect(document.querySelector('.git-conflict-bar')).toBeNull()
  })

  it('an older host (read-only list): conflicted entries are marked and the line is shown', async () => {
    api.getChanges.mockRejectedValue(new Error("Error invoking remote method 'git:changes': Error: No handler for channel: git:changes"))
    render(<GitPanel workspaceFolderPath={CWD} />)
    fireEvent.click(await screen.findByText('Uncommitted Changes'))
    await screen.findByText(/has no Git write support/)
    const row = screen.getByText('both.ts').closest('.git-file-item') as HTMLElement
    expect(row).toHaveClass('git-change-conflict')
    expect(within(row).getByText('Conflict')).toBeInTheDocument()
    expect(document.querySelector('.git-conflict-bar')).not.toBeNull()
  })
})

describe('git-changes-model conflicts (T1211)', () => {
  it('isConflictCode: the seven unmerged pairs only', () => {
    for (const code of ['UU', 'AA', 'DD', 'AU', 'UA', 'DU', 'UD']) expect(isConflictCode(code)).toBe(true)
    for (const code of ['??', 'MM', 'M', 'A', 'U', 'D', 'R', '!!']) expect(isConflictCode(code)).toBe(false)
  })
  it('conflicts go only to their own list; untracked stays U in Changes', () => {
    const groups = groupChanges([
      { path: 'c.txt', x: 'D', y: 'U' },
      { path: 'u.txt', x: '?', y: '?' },
      { path: 'm.txt', x: 'M', y: 'M' },
    ])
    expect(groups.conflicts.map(r => `${r.status}:${r.conflict}:${r.path}`)).toEqual(['!:DU:c.txt'])
    expect(groups.staged.map(r => r.path)).toEqual(['m.txt'])
    expect(groups.unstaged.map(r => `${r.status}:${r.path}`)).toEqual(['U:u.txt', 'M:m.txt'])
  })
})

/**
 * T1213 (PLAN-081 P1): the Git panel's per-side diff with "Stage hunk" / "Unstage hunk"
 * (src/components/git-panel/HunkDiffView.tsx, wired in GitPanel.tsx / WorkingChangesPanel.tsx) on a mocked
 * `window.electronAPI.git`.
 *
 * - a Changes row shows the `unstaged` diff, a Staged row the `staged` diff (side passed to git:file-diff)
 * - a hunk button sends the hunk index and the host's diffId only; afterwards the lists and the diff re-read
 * - STALE → "the file changed, reloaded" and the diff is read again
 * - whole file only → a note and no hunk button; the old diff is shown when there are no hunks
 * - an older host (No handler) → the old diff (git:diff); conflicted files keep the old diff
 */
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import i18n from '../../i18n'
import { GitPanel } from '../GitPanel'
import type { GitChangeEntry, GitFileDiffResult } from '../git-panel/git-write-types'

const CWD = '/tmp/t1213-repo'
const ID = 'f'.repeat(64)
let changes: GitChangeEntry[]
let api: Record<string, ReturnType<typeof vi.fn>>

const diffResult = (side: 'unstaged' | 'staged', extra: Partial<Extract<GitFileDiffResult, { ok: true }>> = {}): GitFileDiffResult => ({
  ok: true,
  side,
  diffId: ID,
  headerLines: ['diff --git a/m.ts b/m.ts', '--- a/m.ts', '+++ b/m.ts'],
  hunks: [
    { header: '@@ -1,2 +1,2 @@', oldStart: 1, oldCount: 2, newStart: 1, newCount: 2, lines: [
      { kind: 'del', oldNo: 1, newNo: null, text: `old-${side}` },
      { kind: 'add', oldNo: null, newNo: 1, text: `new-${side}` },
      { kind: 'context', oldNo: 2, newNo: 2, text: 'same' },
    ] },
    { header: '@@ -9 +9 @@', oldStart: 9, oldCount: 1, newStart: 9, newCount: 1, lines: [
      { kind: 'del', oldNo: 9, newNo: null, text: 'z' },
      { kind: 'add', oldNo: null, newNo: 9, text: 'Z', noEol: true },
    ] },
  ],
  wholeFileOnly: null,
  ...extra,
})

beforeAll(async () => {
  await i18n.changeLanguage('en')
})

beforeEach(() => {
  changes = [
    { path: 'm.ts', x: 'M', y: 'M' },
    { path: 'c.ts', x: 'U', y: 'U' },
  ]
  api = {
    getLog: vi.fn(async () => []),
    getStatus: vi.fn(async () => [{ status: 'MM', file: 'm.ts' }, { status: 'UU', file: 'c.ts' }]),
    getBranch: vi.fn(async () => 'main'),
    getRoot: vi.fn(async () => CWD),
    getDiffFiles: vi.fn(async () => []),
    getDiff: vi.fn(async () => 'diff --git a/x b/x\n+legacy line'),
    getChanges: vi.fn(async () => ({ ok: true, entries: changes, didHitLimit: false })),
    stage: vi.fn(async () => ({ ok: true })),
    unstage: vi.fn(async () => ({ ok: true })),
    commit: vi.fn(async () => ({ ok: true, commit: '1234abc' })),
    getFileDiff: vi.fn(async (_cwd: string, _path: string, side: 'unstaged' | 'staged') => diffResult(side)),
    stageHunks: vi.fn(async () => ({ ok: true })),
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

/** The row of `file` under the group header `group` ("Staged" / "Changes"). */
function rowIn(group: 'Staged' | 'Changes', file: string): HTMLElement {
  const rows = screen.getAllByText(file).map(el => el.closest('.git-change-item') as HTMLElement)
  const checkbox = group === 'Staged' ? `Unstage ${file}` : `Stage ${file}`
  return rows.find(r => r.querySelector(`input[aria-label="${checkbox}"]`))!
}

describe('Git panel hunk stage / unstage (T1213)', () => {
  it('a Changes row shows the unstaged diff; "Stage hunk" sends the index and diffId, then re-reads', async () => {
    await openWorking()
    fireEvent.click(rowIn('Changes', 'm.ts'))
    expect(await screen.findByText('+new-unstaged')).toBeInTheDocument()
    expect(api.getFileDiff).toHaveBeenCalledWith(CWD, 'm.ts', 'unstaged')
    expect(api.getDiff).not.toHaveBeenCalled()
    expect(screen.getByText('\\ No newline at end of file')).toBeInTheDocument()
    const buttons = screen.getAllByRole('button', { name: 'Stage hunk' })
    expect(buttons).toHaveLength(2)
    const changesCalls = api.getChanges.mock.calls.length
    fireEvent.click(buttons[1])
    await waitFor(() => expect(api.stageHunks).toHaveBeenCalledWith(CWD, 'm.ts', 'unstaged', ID, [1]))
    await waitFor(() => expect(api.getFileDiff).toHaveBeenCalledTimes(2))
    await waitFor(() => expect(api.getChanges.mock.calls.length).toBeGreaterThan(changesCalls))
  })

  it('a Staged row shows the staged diff with "Unstage hunk"', async () => {
    await openWorking()
    fireEvent.click(rowIn('Staged', 'm.ts'))
    expect(await screen.findByText('+new-staged')).toBeInTheDocument()
    expect(api.getFileDiff).toHaveBeenCalledWith(CWD, 'm.ts', 'staged')
    fireEvent.click(screen.getAllByRole('button', { name: 'Unstage hunk' })[0])
    await waitFor(() => expect(api.stageHunks).toHaveBeenCalledWith(CWD, 'm.ts', 'staged', ID, [0]))
  })

  it('STALE → "the file changed" notice and the diff is read again', async () => {
    api.stageHunks.mockResolvedValue({ ok: false, code: 'STALE' })
    await openWorking()
    fireEvent.click(rowIn('Changes', 'm.ts'))
    fireEvent.click((await screen.findAllByRole('button', { name: 'Stage hunk' }))[0])
    expect(await screen.findByText('The file changed; the diff was reloaded.')).toBeInTheDocument()
    expect(api.getFileDiff).toHaveBeenCalledTimes(2)
  })

  it('whole file only with hunks (e.g. LFS filter): note, diff shown, no hunk button', async () => {
    api.getFileDiff.mockResolvedValue(diffResult('unstaged', { wholeFileOnly: 'filter' }))
    await openWorking()
    fireEvent.click(rowIn('Changes', 'm.ts'))
    expect(await screen.findByText('Whole file only (filter such as Git LFS): use the checkbox in the list.')).toBeInTheDocument()
    expect(screen.getByText('+new-unstaged')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Stage hunk' })).toBeNull()
  })

  it('whole file only without hunks (binary): note plus the old diff', async () => {
    api.getFileDiff.mockResolvedValue(diffResult('unstaged', { wholeFileOnly: 'binary', hunks: [], headerLines: [] }))
    await openWorking()
    fireEvent.click(rowIn('Changes', 'm.ts'))
    expect(await screen.findByText('Whole file only (binary file): use the checkbox in the list.')).toBeInTheDocument()
    expect(await screen.findByText('+legacy line')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Stage hunk' })).toBeNull()
  })

  it('an older host (No handler for git:file-diff) → the old diff, no hunk buttons', async () => {
    api.getFileDiff.mockRejectedValue(new Error("Error invoking remote method 'git:file-diff': Error: No handler for channel: git:file-diff"))
    await openWorking()
    fireEvent.click(rowIn('Changes', 'm.ts'))
    expect(await screen.findByText('+legacy line')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Stage hunk' })).toBeNull()
  })

  it('a conflicted file keeps the old diff (no side, no hunk stage)', async () => {
    await openWorking()
    fireEvent.click(screen.getByText('c.ts'))
    expect(await screen.findByText('+legacy line')).toBeInTheDocument()
    expect(api.getFileDiff).not.toHaveBeenCalled()
  })
})

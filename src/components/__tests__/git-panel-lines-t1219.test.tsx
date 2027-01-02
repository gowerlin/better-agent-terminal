/**
 * T1219 (PLAN-081 P2): line selection in the Git panel's per-side diff (src/components/git-panel/HunkDiffView.tsx,
 * ./line-selection.ts) on a mocked `window.electronAPI.git`.
 *
 * - only `+` / `-` lines are selectable (click toggles, Shift+click range, drag; ↑ / ↓ + Space)
 * - "Stage selected lines" sends hunk + line indexes and the diffId only (no content); "Unstage …" on the staged side
 * - the hunk buttons stay; STALE → notice and reload; selection cleared after a write
 * - a host without `git:stage-lines` (older bat-server): only the line button is disabled, hunks still work
 * - whole file only → no selection
 */
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import i18n from '../../i18n'
import { HunkDiffView } from '../git-panel/HunkDiffView'
import { linesBetween, moveCursor, selectableLines, setLines, toSelection } from '../git-panel/line-selection'
import type { GitDiffHunk, GitFileDiffResult } from '../git-panel/git-write-types'

const CWD = '/tmp/t1219-repo'
const ID = 'e'.repeat(64)
const HUNKS: GitDiffHunk[] = [
  { header: '@@ -1,3 +1,3 @@', oldStart: 1, oldCount: 3, newStart: 1, newCount: 3, lines: [
    { kind: 'context', oldNo: 1, newNo: 1, text: 'ctx1' },
    { kind: 'del', oldNo: 2, newNo: null, text: 'old2' },
    { kind: 'add', oldNo: null, newNo: 2, text: 'new2' },
    { kind: 'context', oldNo: 3, newNo: 3, text: 'ctx3' },
  ] },
  { header: '@@ -9 +9 @@', oldStart: 9, oldCount: 1, newStart: 9, newCount: 1, lines: [
    { kind: 'del', oldNo: 9, newNo: null, text: 'old9' },
    { kind: 'add', oldNo: null, newNo: 9, text: 'new9' },
  ] },
]
let api: Record<string, ReturnType<typeof vi.fn>>
let diff: GitFileDiffResult

beforeAll(async () => {
  await i18n.changeLanguage('en')
})

beforeEach(() => {
  diff = { ok: true, side: 'unstaged', diffId: ID, headerLines: ['diff --git a/m.ts b/m.ts'], hunks: HUNKS, wholeFileOnly: null }
  api = {
    getFileDiff: vi.fn(async (_c: string, _p: string, side: 'unstaged' | 'staged') => ({ ...diff, side })),
    stageHunks: vi.fn(async () => ({ ok: true })),
    stageLines: vi.fn(async () => ({ ok: true })),
  }
  ;(window as unknown as { electronAPI: unknown }).electronAPI = { platform: 'linux', git: api }
})

afterEach(() => {
  cleanup()
})

function renderView(side: 'unstaged' | 'staged' = 'unstaged') {
  const onChanged = vi.fn()
  const onUnsupported = vi.fn()
  render(<HunkDiffView cwd={CWD} path="m.ts" side={side} onChanged={onChanged} onUnsupported={onUnsupported} onNeedLegacy={vi.fn()} legacy={null} />)
  return { onChanged, onUnsupported }
}
const line = (text: string) => screen.getByText(text).closest('.git-diff-line') as HTMLElement

describe('line-selection model (T1219)', () => {
  it('selectable lines skip context; ranges, payload and cursor', () => {
    const all = selectableLines(HUNKS)
    expect(all).toEqual([{ hunk: 0, line: 1 }, { hunk: 0, line: 2 }, { hunk: 1, line: 0 }, { hunk: 1, line: 1 }])
    expect(linesBetween(all, { hunk: 1, line: 0 }, { hunk: 0, line: 2 })).toEqual([{ hunk: 0, line: 2 }, { hunk: 1, line: 0 }])
    const s = setLines(new Set(), [{ hunk: 1, line: 1 }, { hunk: 0, line: 2 }, { hunk: 0, line: 1 }], true)
    expect(toSelection(s, HUNKS)).toEqual([{ hunk: 0, lines: [1, 2] }, { hunk: 1, lines: [1] }])
    expect(toSelection(new Set(['0:0', '7:1'] as const), HUNKS)).toEqual([]) // context / unknown keys dropped
    expect(moveCursor(all, null, 1)).toEqual({ hunk: 0, line: 1 })
    expect(moveCursor(all, { hunk: 0, line: 2 }, 1)).toEqual({ hunk: 1, line: 0 })
    expect(moveCursor(all, { hunk: 1, line: 1 }, 1)).toEqual({ hunk: 1, line: 1 })
  })
})

describe('HunkDiffView line selection (T1219)', () => {
  it('click selects + / - lines only; "Stage selected lines" sends indexes and the diffId, then reloads', async () => {
    const { onChanged } = renderView()
    await screen.findByText('+new2')
    expect(screen.queryByRole('button', { name: 'Stage selected lines' })).toBeNull()
    fireEvent.mouseDown(line('ctx1'))
    expect(line('ctx1').getAttribute('aria-selected')).toBeNull()
    fireEvent.mouseDown(line('-old2'))
    fireEvent.mouseUp(window)
    fireEvent.mouseDown(line('+new9'))
    fireEvent.mouseUp(window)
    expect(line('-old2')).toHaveAttribute('aria-selected', 'true')
    expect(screen.getByText('2 line(s) selected')).toBeInTheDocument()
    // the hunk buttons stay
    expect(screen.getAllByRole('button', { name: 'Stage hunk' })).toHaveLength(2)
    fireEvent.click(screen.getByRole('button', { name: 'Stage selected lines' }))
    await waitFor(() => expect(api.stageLines).toHaveBeenCalledWith(CWD, 'm.ts', 'unstaged', ID, [{ hunk: 0, lines: [1] }, { hunk: 1, lines: [1] }]))
    await waitFor(() => expect(onChanged).toHaveBeenCalled())
    await waitFor(() => expect(api.getFileDiff).toHaveBeenCalledTimes(2))
    await waitFor(() => expect(line('-old2')).toHaveAttribute('aria-selected', 'false'))
  })

  it('click again deselects; Shift+click selects a range; drag selects what it passes', async () => {
    renderView()
    await screen.findByText('+new2')
    fireEvent.mouseDown(line('-old2'))
    fireEvent.mouseUp(window)
    fireEvent.mouseDown(line('-old2'))
    fireEvent.mouseUp(window)
    expect(line('-old2')).toHaveAttribute('aria-selected', 'false')
    fireEvent.mouseDown(line('+new2'))
    fireEvent.mouseUp(window)
    fireEvent.mouseDown(line('+new9'), { shiftKey: true })
    expect(['+new2', '-old9', '+new9'].map(t => line(t).getAttribute('aria-selected'))).toEqual(['true', 'true', 'true'])
    expect(line('-old2')).toHaveAttribute('aria-selected', 'false')
    fireEvent.click(screen.getByRole('button', { name: 'Clear selection' }))
    fireEvent.mouseDown(line('-old2'))
    fireEvent.mouseEnter(line('-old9'))
    fireEvent.mouseUp(window)
    fireEvent.mouseEnter(line('+new9')) // after mouse up: no effect
    expect(['-old2', '+new2', '-old9', '+new9'].map(t => line(t).getAttribute('aria-selected'))).toEqual(['true', 'true', 'true', 'false'])
  })

  it('keyboard: ↓ / ↑ move over + / - lines, Space toggles', async () => {
    renderView()
    await screen.findByText('+new2')
    const list = screen.getByRole('listbox')
    fireEvent.keyDown(list, { key: 'ArrowDown' }) // -old2
    fireEvent.keyDown(list, { key: 'ArrowDown' }) // +new2
    fireEvent.keyDown(list, { key: ' ' })
    fireEvent.keyDown(list, { key: 'ArrowDown' }) // -old9
    fireEvent.keyDown(list, { key: 'ArrowUp' }) // +new2
    fireEvent.keyDown(list, { key: 'ArrowUp' }) // -old2
    fireEvent.keyDown(list, { key: ' ' })
    expect(['-old2', '+new2', '-old9'].map(t => line(t).getAttribute('aria-selected'))).toEqual(['true', 'true', 'false'])
  })

  it('staged side: "Unstage selected lines"; STALE → notice and reload', async () => {
    api.stageLines.mockResolvedValueOnce({ ok: false, code: 'STALE' })
    renderView('staged')
    await screen.findByText('+new2')
    fireEvent.mouseDown(line('+new2'))
    fireEvent.mouseUp(window)
    fireEvent.click(screen.getByRole('button', { name: 'Unstage selected lines' }))
    await waitFor(() => expect(api.stageLines).toHaveBeenCalledWith(CWD, 'm.ts', 'staged', ID, [{ hunk: 0, lines: [2] }]))
    expect(await screen.findByText('The file changed; the diff was reloaded.')).toBeInTheDocument()
    expect(api.getFileDiff).toHaveBeenCalledTimes(2)
  })

  it('older host: no preload function or No handler → only the line button is disabled; hunks still work', async () => {
    api.stageLines.mockRejectedValueOnce(new Error("Error invoking remote method 'git:stage-lines': Error: No handler registered for 'git:stage-lines'"))
    const { onUnsupported } = renderView()
    await screen.findByText('+new2')
    fireEvent.mouseDown(line('+new2'))
    fireEvent.mouseUp(window)
    fireEvent.click(screen.getByRole('button', { name: 'Stage selected lines' }))
    await waitFor(() => expect(screen.getAllByText(/cannot stage single lines/).length).toBeGreaterThan(0))
    expect(onUnsupported).not.toHaveBeenCalled()
    await waitFor(() => expect(screen.getAllByRole('button', { name: 'Stage hunk' })[0]).not.toBeDisabled())
    fireEvent.mouseDown(line('+new2'))
    fireEvent.mouseUp(window)
    expect(screen.getByRole('button', { name: 'Stage selected lines' })).toBeDisabled()
    fireEvent.click(screen.getAllByRole('button', { name: 'Stage hunk' })[0])
    await waitFor(() => expect(api.stageHunks).toHaveBeenCalledWith(CWD, 'm.ts', 'unstaged', ID, [0]))
  })

  it('a preload without stageLines: hunk view works, line button disabled', async () => {
    delete api.stageLines
    const { onUnsupported } = renderView()
    await screen.findByText('+new2')
    expect(onUnsupported).not.toHaveBeenCalled()
    fireEvent.mouseDown(line('+new2'))
    fireEvent.mouseUp(window)
    expect(screen.getByRole('button', { name: 'Stage selected lines' })).toBeDisabled()
  })

  it('whole file only: no listbox, nothing selectable', async () => {
    diff = { ...diff, wholeFileOnly: 'filter' } as GitFileDiffResult
    renderView()
    await screen.findByText('+new2')
    expect(screen.queryByRole('listbox')).toBeNull()
    fireEvent.mouseDown(line('+new2'))
    expect(line('+new2').getAttribute('aria-selected')).toBeNull()
    expect(screen.queryByText(/line\(s\) selected/)).toBeNull()
  })
})

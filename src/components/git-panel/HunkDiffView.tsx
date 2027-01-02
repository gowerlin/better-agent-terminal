/**
 * T1213 (PLAN-081 P1): the diff of one side of a file in the Git panel's "Uncommitted Changes" — `unstaged`
 * (Changes: index vs work tree) or `staged` (Staged: HEAD vs index) — with "Stage hunk" / "Unstage hunk" on
 * every hunk header. The host rebuilds the index blob (route C, electron/git/vscode-git/hunk-stage.ts); the
 * window only sends the hunk index and the host's `diffId`. docs/agent-guide/git-write-operations.md
 *
 * - `STALE` (the file / index changed since the diff was read) → "File changed, reloaded" and the diff is read again.
 * - Whole file only (binary, too large, ignored / empty untracked, LFS …, `GitWholeFileReason`) → a note and no
 *   hunk buttons; the file's checkbox in the list stays the way to stage it. With no hunks to show (binary / too
 *   large / untracked) the panel's old diff (`legacy`) is shown under the note.
 * - A host without the channels (bat-server older than T1213) or without the preload function → `onUnsupported`
 *   (the panel falls back to the old diff).
 *
 * T1219 (PLAN-081 P2): `+` / `-` lines can be selected (click toggles, Shift+click selects a range, drag;
 * keyboard: ↑ / ↓ move, Space toggles; context lines never) and "Stage / Unstage selected lines" sends
 * `git:stage-lines` (indexes only, `./line-selection.ts`). A host without `git:stage-lines` (bat-server older
 * than T1219) disables that button only; the hunk buttons keep working.
 * No new frontend dependency; no "discard selected change".
 */
import { Fragment, useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent, type MouseEvent as ReactMouseEvent, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { gitWriteErrorText, isWriteUnsupported } from './git-changes-model'
import type { GitDiffLine, GitDiffSide, GitFileDiffResult, GitWriteResult } from './git-write-types'
import { lineKey, linesBetween, moveCursor, selectableLines, setLines, toSelection, type LineKey, type LinePos } from './line-selection'

interface HunkDiffViewProps {
  cwd: string
  path: string
  side: GitDiffSide
  /** After a successful stage / unstage: the lists re-read. */
  onChanged: () => void
  /** The host has no `git:file-diff` / `git:stage-hunks`. */
  onUnsupported: () => void
  /** Whole file only with no hunks to show: the panel loads its old diff and passes it here. */
  onNeedLegacy: () => void
  legacy: ReactNode
}

type Loaded = Extract<GitFileDiffResult, { ok: true }>

const PREFIX: Record<GitDiffLine['kind'], string> = { context: ' ', add: '+', del: '-' }
const LINE_CLASS: Record<GitDiffLine['kind'], string> = { context: 'git-diff-line', add: 'git-diff-line git-diff-add', del: 'git-diff-line git-diff-del' }

export function HunkDiffView({ cwd, path, side, onChanged, onUnsupported, onNeedLegacy, legacy }: Readonly<HunkDiffViewProps>) {
  const { t } = useTranslation()
  const [loaded, setLoaded] = useState<Loaded | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  // T1219: line selection (reset whenever the diff is read again)
  const [selected, setSelected] = useState<Set<LineKey>>(() => new Set())
  const [cursor, setCursor] = useState<LinePos | null>(null)
  const [linesUnsupported, setLinesUnsupported] = useState(false)
  const anchor = useRef<LinePos | null>(null)
  const drag = useRef<{ from: LinePos; on: boolean; base: Set<LineKey> } | null>(null)
  const alive = useRef(true)
  const request = useRef(0)
  // callbacks from refs: a new function from the panel on every render must not reload the diff
  const callbacks = useRef({ onChanged, onUnsupported, onNeedLegacy })
  callbacks.current = { onChanged, onUnsupported, onNeedLegacy }

  useEffect(() => {
    alive.current = true
    const endDrag = () => { drag.current = null }
    window.addEventListener('mouseup', endDrag)
    return () => {
      alive.current = false
      window.removeEventListener('mouseup', endDrag)
    }
  }, [])

  const load = useCallback(async () => {
    const mine = ++request.current
    const api = window.electronAPI.git
    if (typeof api.getFileDiff !== 'function' || typeof api.stageHunks !== 'function') {
      callbacks.current.onUnsupported()
      return
    }
    try {
      const result = await api.getFileDiff(cwd, path, side)
      if (!alive.current || mine !== request.current) return
      setSelected(new Set())
      setCursor(null)
      anchor.current = null
      if (!result.ok) {
        setLoaded(null)
        setError(gitWriteErrorText(result, t))
        return
      }
      setLoaded(result)
      if (result.hunks.length === 0 && result.wholeFileOnly) callbacks.current.onNeedLegacy()
    } catch (err) {
      if (!alive.current || mine !== request.current) return
      if (isWriteUnsupported(err)) callbacks.current.onUnsupported()
      else setError(t('git.write.error.GIT_ERROR'))
    }
  }, [cwd, path, side, t])

  useEffect(() => {
    setLoaded(null)
    setError(null)
    setNotice(null)
    void load()
  }, [load])

  /** Runs one write; `lines` = whether it is `git:stage-lines` (an older host disables only that button). */
  const run = useCallback(async (write: (diffId: string) => Promise<GitWriteResult>, lines: boolean) => {
    if (!loaded) return
    setBusy(true)
    setError(null)
    setNotice(null)
    try {
      const result = await write(loaded.diffId)
      if (!alive.current) return
      if (result.ok) callbacks.current.onChanged()
      else if (result.code === 'STALE') setNotice(t('git.hunk.stale'))
      else setError(gitWriteErrorText(result, t))
    } catch (err) {
      if (!alive.current) return
      if (isWriteUnsupported(err)) {
        if (!lines) { callbacks.current.onUnsupported(); return }
        setLinesUnsupported(true)
      } else {
        setError(t('git.write.error.GIT_ERROR'))
      }
    }
    await load()
    if (alive.current) setBusy(false)
  }, [loaded, load, t])

  const act = useCallback((hunk: number) => run(diffId => window.electronAPI.git.stageHunks(cwd, path, side, diffId, [hunk]), false), [cwd, path, side, run])

  const reason = loaded?.wholeFileOnly ?? null
  const hunks = useMemo(() => loaded?.hunks ?? [], [loaded])
  const all = useMemo(() => (reason ? [] : selectableLines(hunks)), [hunks, reason])
  const selection = useMemo(() => toSelection(selected, hunks), [selected, hunks])
  const selectedCount = selection.reduce((n, s) => n + s.lines.length, 0)
  const canStageLines = !linesUnsupported && typeof window.electronAPI.git.stageLines === 'function'

  const actLines = useCallback(() => {
    if (selection.length === 0) return
    void run(diffId => window.electronAPI.git.stageLines(cwd, path, side, diffId, selection), true)
  }, [cwd, path, side, run, selection])

  const onLineMouseDown = (p: LinePos, shift: boolean) => {
    if (busy) return
    setCursor(p)
    if (shift && anchor.current) {
      setSelected(prev => setLines(prev, linesBetween(all, anchor.current!, p), true))
      return
    }
    anchor.current = p
    const on = !selected.has(lineKey(p))
    drag.current = { from: p, on, base: selected }
    setSelected(setLines(selected, [p], on))
  }

  const onLineMouseEnter = (p: LinePos) => {
    const d = drag.current
    if (!d || busy) return
    setCursor(p)
    setSelected(setLines(d.base, linesBetween(all, d.from, p), d.on))
  }

  const onKeyDown = (e: KeyboardEvent<HTMLPreElement>) => {
    if (all.length === 0 || busy) return
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault()
      const next = moveCursor(all, cursor, e.key === 'ArrowDown' ? 1 : -1)
      setCursor(next)
      if (next && e.shiftKey && anchor.current) setSelected(prev => setLines(prev, linesBetween(all, anchor.current!, next), true))
      else if (next && !e.shiftKey) anchor.current = next
    } else if (e.key === ' ' && cursor) {
      e.preventDefault()
      const on = !selected.has(lineKey(cursor))
      anchor.current = cursor
      setSelected(setLines(selected, [cursor], on))
    }
  }

  const caption = side === 'staged' ? t('git.hunk.sideStaged') : t('git.hunk.sideUnstaged')

  return (
    <div className="git-hunk-view" data-side={side}>
      <div className="git-hunk-caption">{caption}</div>
      {reason && (
        <div className="git-write-note git-hunk-note" role="note">
          {t('git.hunk.wholeFileOnly', { reason: t(`git.hunk.reason.${reason}`) })}
        </div>
      )}
      {error && <div className="git-write-error" role="alert">{error}</div>}
      {notice && !error && <div className="git-write-notice" role="status">{notice}</div>}
      {loaded && !reason && hunks.length > 0 && (
        <div className="git-line-toolbar">
          <span className="git-line-hint">{selectedCount > 0 ? t('git.hunk.selectedCount', { count: selectedCount }) : t('git.hunk.selectHint')}</span>
          {selectedCount > 0 && (
            <>
              <button
                type="button"
                className="git-hunk-btn git-line-btn"
                disabled={busy || !canStageLines}
                title={canStageLines ? undefined : t('git.hunk.linesUnsupported')}
                onClick={actLines}
              >
                {side === 'staged' ? t('git.hunk.unstageLines') : t('git.hunk.stageLines')}
              </button>
              <button type="button" className="git-hunk-btn" disabled={busy} onClick={() => { setSelected(new Set()); anchor.current = null }}>
                {t('git.hunk.clearSelection')}
              </button>
            </>
          )}
          {!canStageLines && <span className="git-line-hint">{t('git.hunk.linesUnsupported')}</span>}
        </div>
      )}
      {!loaded ? (
        !error && <div className="git-diff-empty">{t('common.loading')}</div>
      ) : loaded.hunks.length === 0 ? (
        reason ? legacy : <div className="git-diff-empty">{t('git.hunk.noChanges')}</div>
      ) : (
        <pre
          className="git-diff-content"
          tabIndex={reason ? undefined : 0}
          role={reason ? undefined : 'listbox'}
          aria-multiselectable={reason ? undefined : true}
          aria-label={reason ? undefined : t('git.hunk.selectHint')}
          onKeyDown={reason ? undefined : onKeyDown}
        >
          {loaded.headerLines.map((line, i) => <div key={`h${i}`} className="git-diff-line git-diff-header">{line || ' '}</div>)}
          {loaded.hunks.map((hunk, i) => (
            <Fragment key={`k${i}`}>
              <div className="git-diff-line git-diff-hunk git-hunk-header">
                <span className="git-hunk-header-text">{hunk.header}</span>
                {!reason && (
                  <button
                    type="button"
                    className="git-hunk-btn"
                    disabled={busy}
                    onClick={() => { void act(i) }}
                  >
                    {side === 'staged' ? t('git.hunk.unstage') : t('git.hunk.stage')}
                  </button>
                )}
              </div>
              {hunk.lines.map((line, j) => {
                const selectable = !reason && line.kind !== 'context'
                const p = { hunk: i, line: j }
                const isSelected = selectable && selected.has(lineKey(p))
                const isCursor = selectable && cursor?.hunk === i && cursor.line === j
                return (
                  <Fragment key={j}>
                    <div
                      className={`${LINE_CLASS[line.kind]}${selectable ? ' git-diff-selectable' : ''}${isSelected ? ' git-diff-line-selected' : ''}${isCursor ? ' git-diff-line-cursor' : ''}`}
                      {...(selectable ? {
                        role: 'option',
                        'aria-selected': isSelected,
                        'data-line': `${i}:${j}`,
                        onMouseDown: (e: ReactMouseEvent) => { e.preventDefault(); onLineMouseDown(p, e.shiftKey) },
                        onMouseEnter: () => onLineMouseEnter(p),
                      } : {})}
                    >
                      {`${PREFIX[line.kind]}${line.text}`}
                    </div>
                    {line.noEol && <div className="git-diff-line git-diff-header">{'\\ No newline at end of file'}</div>}
                  </Fragment>
                )
              })}
            </Fragment>
          ))}
        </pre>
      )}
    </div>
  )
}

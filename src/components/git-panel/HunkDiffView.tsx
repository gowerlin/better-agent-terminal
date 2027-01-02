/**
 * T1213 (PLAN-081 P1): the diff of one side of a file in the Git panel's "Uncommitted Changes" — `unstaged`
 * (Changes: index vs work tree) or `staged` (Staged: HEAD vs index) — with "Stage hunk" / "Unstage hunk" on
 * every hunk header. The host rebuilds the index blob (route C, electron/git/vscode-git/hunk-stage.ts); the
 * window only sends the hunk index and the host's `diffId`. docs/agent-guide/git-write-operations.md
 *
 * - `STALE` (the file / index changed since the diff was read) → "File changed, reloaded" and the diff is read again.
 * - Whole file only (binary, too large, untracked, rename, LFS …, `GitWholeFileReason`) → a note and no hunk
 *   buttons; the file's checkbox in the list stays the way to stage it. With no hunks to show (binary / too
 *   large / untracked) the panel's old diff (`legacy`) is shown under the note.
 * - A host without the channels (bat-server older than T1213) or without the preload function → `onUnsupported`
 *   (the panel falls back to the old diff).
 * No new frontend dependency; no "discard selected change".
 */
import { Fragment, useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { gitWriteErrorText, isWriteUnsupported } from './git-changes-model'
import type { GitDiffLine, GitDiffSide, GitFileDiffResult } from './git-write-types'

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
  const alive = useRef(true)
  const request = useRef(0)
  // callbacks from refs: a new function from the panel on every render must not reload the diff
  const callbacks = useRef({ onChanged, onUnsupported, onNeedLegacy })
  callbacks.current = { onChanged, onUnsupported, onNeedLegacy }

  useEffect(() => {
    alive.current = true
    return () => { alive.current = false }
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

  const act = useCallback(async (hunk: number) => {
    if (!loaded) return
    setBusy(true)
    setError(null)
    setNotice(null)
    try {
      const result = await window.electronAPI.git.stageHunks(cwd, path, side, loaded.diffId, [hunk])
      if (!alive.current) return
      if (result.ok) callbacks.current.onChanged()
      else if (result.code === 'STALE') setNotice(t('git.hunk.stale'))
      else setError(gitWriteErrorText(result, t))
    } catch (err) {
      if (!alive.current) return
      if (isWriteUnsupported(err)) { callbacks.current.onUnsupported(); return }
      setError(t('git.write.error.GIT_ERROR'))
    }
    await load()
    if (alive.current) setBusy(false)
  }, [cwd, path, side, loaded, load, t])

  const caption = side === 'staged' ? t('git.hunk.sideStaged') : t('git.hunk.sideUnstaged')
  const reason = loaded?.wholeFileOnly ?? null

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
      {!loaded ? (
        !error && <div className="git-diff-empty">{t('common.loading')}</div>
      ) : loaded.hunks.length === 0 ? (
        reason ? legacy : <div className="git-diff-empty">{t('git.hunk.noChanges')}</div>
      ) : (
        <pre className="git-diff-content">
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
              {hunk.lines.map((line, j) => (
                <Fragment key={j}>
                  <div className={LINE_CLASS[line.kind]}>{`${PREFIX[line.kind]}${line.text}`}</div>
                  {line.noEol && <div className="git-diff-line git-diff-header">{'\\ No newline at end of file'}</div>}
                </Fragment>
              ))}
            </Fragment>
          ))}
        </pre>
      )}
    </div>
  )
}

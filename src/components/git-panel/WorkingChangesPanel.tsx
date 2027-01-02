/**
 * T1202 (PLAN-081 route C): the Git panel's "Uncommitted Changes" column with write operations —
 * Staged / Changes lists with a checkbox per file (check = `git:stage`, uncheck = `git:unstage`) and a
 * commit box (`git:commit`, optional amend). docs/agent-guide/git-write-operations.md
 *
 * A host without the channels (a bat-server older than T1202: `No handler`) → the lists stay read-only
 * (the old status list, `fallbackFiles`) and the commit box is disabled with the reason.
 *
 * T1211: files with a merge conflict get their own "Merge Conflicts" list (marked `!` + "Conflict", the
 * hint on hover) and a line above the lists with "Open in VS Code" (`GitConflictBar`); checking a
 * conflicted file still stages it (`git add` = mark resolved), as before. Untracked files keep `U`
 * with their own hover text, so the two are not confused.
 *
 * T1213: a click in Staged / Changes passes its side (`staged` / `unstaged`) so the panel shows that side's
 * diff with hunk buttons (HunkDiffView); a conflicted file passes no side (old diff, no hunk stage).
 *
 * T1214: "AI message" left of the commit button (AiCommitMessageButton) fills the commit box — never commits;
 * while it runs the commit box and the commit button are disabled.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { canCommit, gitWriteErrorText, groupChanges, isConflictCode, isWriteUnsupported, type GitChangeRow } from './git-changes-model'
import { GitConflictBar } from './GitConflictBar'
import { AiCommitMessageButton } from './AiCommitMessageButton'
import type { GitChangeEntry, GitDiffSide, GitWriteFailure } from './git-write-types'

interface LegacyStatusEntry {
  status: string
  file: string
}

interface WorkingChangesPanelProps {
  cwd: string
  selectedFile: string | null
  /** T1213: the side of the selected file (null = no side: conflict / old list). */
  selectedSide?: GitDiffSide | null
  /** T1213: `side` given for a Staged / Changes row; absent for a conflict and the old read-only list. */
  onSelectFile: (path: string, side?: GitDiffSide) => void
  /** The old `git:status` list, shown read-only when the host has no write channels. */
  fallbackFiles: LegacyStatusEntry[]
  /** After a stage / unstage: the host's status changed (the panel refreshes its own `git:status` copy). */
  onChanged: () => void
  /** After a commit: reload the log. */
  onCommitted: () => void
  statusColor: (status: string) => string
  /** T1212: changes after a fetch / pull / push / abort of the bar above (GitRemoteBar): re-read the lists. */
  refreshSignal?: number
}

type Support = 'checking' | 'ready' | 'unsupported'

function fileName(p: string): string {
  return p.split('/').pop() || p
}

function dirName(p: string): string {
  return p.includes('/') ? p.substring(0, p.lastIndexOf('/') + 1) : ''
}

export function WorkingChangesPanel({
  cwd, selectedFile, selectedSide = null, onSelectFile, fallbackFiles, onChanged, onCommitted, statusColor, refreshSignal,
}: Readonly<WorkingChangesPanelProps>) {
  const { t } = useTranslation()
  const [support, setSupport] = useState<Support>('checking')
  const [entries, setEntries] = useState<GitChangeEntry[]>([])
  const [didHitLimit, setDidHitLimit] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [message, setMessage] = useState('')
  const [amend, setAmend] = useState(false)
  const [aiRunning, setAiRunning] = useState(false)
  const alive = useRef(true)

  useEffect(() => {
    alive.current = true
    return () => { alive.current = false }
  }, [])

  const refresh = useCallback(async (): Promise<void> => {
    try {
      const result = await window.electronAPI.git.getChanges(cwd)
      if (!alive.current) return
      if (result.ok) {
        setSupport('ready')
        setEntries(result.entries)
        setDidHitLimit(result.didHitLimit)
      } else {
        setSupport('ready')
        setEntries([])
        setError(gitWriteErrorText(result, t))
      }
    } catch (err) {
      if (!alive.current) return
      if (isWriteUnsupported(err)) {
        setSupport('unsupported')
      } else {
        setSupport('ready')
        setError(t('git.write.error.GIT_ERROR'))
      }
    }
  }, [cwd, t])

  useEffect(() => {
    setSupport('checking')
    setEntries([])
    setError(null)
    setNotice(null)
    void refresh()
  }, [refresh])

  // T1212: a pull / abort changed the repository (the first render is covered by the effect above)
  const firstSignal = useRef(refreshSignal)
  useEffect(() => {
    if (refreshSignal === undefined || refreshSignal === firstSignal.current) return
    void refresh()
  }, [refreshSignal, refresh])

  const groups = useMemo(() => groupChanges(entries), [entries])

  const run = useCallback(async (task: () => Promise<{ ok: true } | GitWriteFailure>, after: () => void) => {
    setBusy(true)
    setError(null)
    setNotice(null)
    try {
      const result = await task()
      if (!alive.current) return
      if (!result.ok) setError(gitWriteErrorText(result, t))
      else after()
    } catch (err) {
      if (!alive.current) return
      if (isWriteUnsupported(err)) setSupport('unsupported')
      else setError(t('git.write.error.GIT_ERROR'))
    } finally {
      if (alive.current) {
        await refresh()
        if (alive.current) setBusy(false)
      }
    }
  }, [refresh, t])

  const toggle = useCallback((row: GitChangeRow, stage: boolean) => {
    void run(
      () => (stage ? window.electronAPI.git.stage(cwd, row.paths) : window.electronAPI.git.unstage(cwd, row.paths)),
      onChanged,
    )
  }, [cwd, onChanged, run])

  const commit = useCallback(() => {
    void run(async () => {
      const result = await window.electronAPI.git.commit(cwd, message, { amend })
      if (result.ok) {
        setNotice(t('git.write.committed', { hash: result.commit ?? '' }))
        setMessage('')
        setAmend(false)
      }
      return result
    }, onCommitted)
  }, [amend, cwd, message, onCommitted, run, t])

  const writable = support === 'ready'
  const conflictCount = support === 'ready'
    ? groups.conflicts.length
    : support === 'unsupported' ? fallbackFiles.filter(f => isConflictCode(f.status)).length : 0
  const commitEnabled = writable && !busy && !aiRunning && canCommit(groups.staged.length, message, amend)
  const fillAiMessage = useCallback((text: string) => {
    setMessage(text)
    setNotice(null)
  }, [])
  const showAiError = useCallback((text: string | null) => {
    setError(text)
    if (text) setNotice(null)
  }, [])

  /** T1211: the status letter — conflict `!` in its own color, untracked `U` with its own hover text. */
  const renderStatus = (row: GitChangeRow) => {
    if (row.conflict) {
      return (
        <span className="git-file-status git-file-status-conflict" title={t('git.write.conflictStatus', { code: row.conflict })}>!</span>
      )
    }
    return (
      <span
        className="git-file-status"
        style={{ color: statusColor(row.status === 'U' ? '??' : row.status) }}
        title={row.status === 'U' ? t('git.write.untrackedStatus') : undefined}
      >{row.status}</span>
    )
  }

  const renderRow = (row: GitChangeRow, checked: boolean, side?: GitDiffSide) => (
    <div
      key={row.key}
      className={`git-file-item git-change-item ${row.conflict ? 'git-change-conflict' : ''} ${selectedFile === row.path && (selectedSide ?? undefined) === side ? 'active' : ''}`}
      title={row.conflict ? t('git.write.conflictHint') : undefined}
      onClick={() => (side ? onSelectFile(row.path, side) : onSelectFile(row.path))}
    >
      <input
        type="checkbox"
        className="git-change-checkbox"
        checked={checked}
        disabled={!writable || busy}
        aria-label={checked ? t('git.write.unstageFile', { file: row.path }) : t('git.write.stageFile', { file: row.path })}
        title={checked ? t('git.write.unstage') : t('git.write.stage')}
        onClick={e => e.stopPropagation()}
        onChange={() => toggle(row, !checked)}
      />
      {renderStatus(row)}
      <span className="git-file-name" title={row.path}>{fileName(row.path)}</span>
      {row.conflict && <span className="git-conflict-badge">{t('git.write.conflictBadge')}</span>}
      <span className="git-file-path" title={row.path}>{dirName(row.path)}</span>
    </div>
  )

  return (
    <div className="git-working-changes">
      {conflictCount > 0 && <GitConflictBar cwd={cwd} count={conflictCount} />}
      <div className="git-file-list-items">
        {support === 'checking' && <div className="git-col-placeholder">{t('common.loading')}</div>}
        {support === 'unsupported' && (
          <>
            <div className="git-write-note" role="note">{t('git.write.unsupported')}</div>
            {fallbackFiles.map(f => {
              const conflict = isConflictCode(f.status)
              return (
                <div
                  key={f.file}
                  className={`git-file-item ${conflict ? 'git-change-conflict' : ''} ${selectedFile === f.file ? 'active' : ''}`}
                  title={conflict ? t('git.write.conflictHint') : undefined}
                  onClick={() => onSelectFile(f.file)}
                >
                  <span
                    className={`git-file-status ${conflict ? 'git-file-status-conflict' : ''}`}
                    style={conflict ? undefined : { color: statusColor(f.status) }}
                    title={conflict ? t('git.write.conflictStatus', { code: f.status }) : undefined}
                  >{f.status}</span>
                  <span className="git-file-name" title={f.file}>{fileName(f.file)}</span>
                  {conflict && <span className="git-conflict-badge">{t('git.write.conflictBadge')}</span>}
                  <span className="git-file-path" title={f.file}>{dirName(f.file)}</span>
                </div>
              )
            })}
          </>
        )}
        {support === 'ready' && (
          <>
            {groups.conflicts.length > 0 && (
              <>
                <div className="git-change-group-header git-change-group-conflicts">
                  <span>{t('git.write.conflicts')}</span>
                  <span className="git-file-count">{groups.conflicts.length}</span>
                </div>
                {groups.conflicts.map(row => renderRow(row, false))}
              </>
            )}
            <div className="git-change-group-header">
              <span>{t('git.write.staged')}</span>
              <span className="git-file-count">{groups.staged.length}</span>
            </div>
            {groups.staged.length === 0 && <div className="git-col-placeholder">{t('git.write.nothingStaged')}</div>}
            {groups.staged.map(row => renderRow(row, true, 'staged'))}
            <div className="git-change-group-header">
              <span>{t('git.write.changes')}</span>
              <span className="git-file-count">{groups.unstaged.length}</span>
            </div>
            {groups.unstaged.length === 0 && <div className="git-col-placeholder">{t('git.noChangedFiles')}</div>}
            {groups.unstaged.map(row => renderRow(row, false, 'unstaged'))}
            {didHitLimit && <div className="git-write-note" role="note">{t('git.write.limitHit')}</div>}
          </>
        )}
      </div>
      <div className="git-commit-box">
        <textarea
          className="git-commit-input"
          value={message}
          disabled={!writable || busy || aiRunning}
          placeholder={writable ? t('git.write.messagePlaceholder') : t('git.write.unsupportedShort')}
          aria-label={t('git.write.messageLabel')}
          rows={3}
          onChange={e => setMessage(e.target.value)}
          onKeyDown={e => {
            if (e.key === 'Enter' && (e.ctrlKey || e.metaKey) && commitEnabled) {
              e.preventDefault()
              commit()
            }
          }}
        />
        <div className="git-commit-actions">
          <label className="git-commit-amend" title={t('git.write.amendHint')}>
            <input type="checkbox" checked={amend} disabled={!writable || busy} onChange={e => setAmend(e.target.checked)} />
            {t('git.write.amend')}
          </label>
          <AiCommitMessageButton
            cwd={cwd}
            stagedCount={writable ? groups.staged.length : 0}
            busy={!writable || busy}
            currentMessage={message}
            onFill={fillAiMessage}
            onRunningChange={setAiRunning}
            onError={showAiError}
          />
          <button
            type="button"
            className="git-commit-btn"
            disabled={!commitEnabled}
            title={writable ? t('git.write.commitHint') : t('git.write.unsupportedShort')}
            onClick={commit}
          >
            {busy ? t('git.write.working') : t('git.write.commit')}
          </button>
        </div>
        {error && <div className="git-write-error" role="alert">{error}</div>}
        {notice && !error && <div className="git-write-notice" role="status">{notice}</div>}
      </div>
    </div>
  )
}

/**
 * T1202 (PLAN-081 route C): the Git panel's "Uncommitted Changes" column with write operations —
 * Staged / Changes lists with a checkbox per file (check = `git:stage`, uncheck = `git:unstage`) and a
 * commit box (`git:commit`, optional amend). docs/agent-guide/git-write-operations.md
 *
 * A host without the channels (a bat-server older than T1202: `No handler`) → the lists stay read-only
 * (the old status list, `fallbackFiles`) and the commit box is disabled with the reason.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { canCommit, gitWriteErrorText, groupChanges, isWriteUnsupported, type GitChangeRow } from './git-changes-model'
import type { GitChangeEntry, GitWriteFailure } from './git-write-types'

interface LegacyStatusEntry {
  status: string
  file: string
}

interface WorkingChangesPanelProps {
  cwd: string
  selectedFile: string | null
  onSelectFile: (path: string) => void
  /** The old `git:status` list, shown read-only when the host has no write channels. */
  fallbackFiles: LegacyStatusEntry[]
  /** After a stage / unstage: the host's status changed (the panel refreshes its own `git:status` copy). */
  onChanged: () => void
  /** After a commit: reload the log. */
  onCommitted: () => void
  statusColor: (status: string) => string
}

type Support = 'checking' | 'ready' | 'unsupported'

function fileName(p: string): string {
  return p.split('/').pop() || p
}

function dirName(p: string): string {
  return p.includes('/') ? p.substring(0, p.lastIndexOf('/') + 1) : ''
}

export function WorkingChangesPanel({
  cwd, selectedFile, onSelectFile, fallbackFiles, onChanged, onCommitted, statusColor,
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
  const commitEnabled = writable && !busy && canCommit(groups.staged.length, message, amend)

  const renderRow = (row: GitChangeRow, checked: boolean) => (
    <div
      key={row.key}
      className={`git-file-item git-change-item ${selectedFile === row.path ? 'active' : ''}`}
      onClick={() => onSelectFile(row.path)}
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
      <span className="git-file-status" style={{ color: statusColor(row.status === 'U' ? '??' : row.status) }}>{row.status}</span>
      <span className="git-file-name" title={row.path}>{fileName(row.path)}</span>
      <span className="git-file-path" title={row.path}>{dirName(row.path)}</span>
    </div>
  )

  return (
    <div className="git-working-changes">
      <div className="git-file-list-items">
        {support === 'checking' && <div className="git-col-placeholder">{t('common.loading')}</div>}
        {support === 'unsupported' && (
          <>
            <div className="git-write-note" role="note">{t('git.write.unsupported')}</div>
            {fallbackFiles.map(f => (
              <div
                key={f.file}
                className={`git-file-item ${selectedFile === f.file ? 'active' : ''}`}
                onClick={() => onSelectFile(f.file)}
              >
                <span className="git-file-status" style={{ color: statusColor(f.status) }}>{f.status}</span>
                <span className="git-file-name" title={f.file}>{fileName(f.file)}</span>
                <span className="git-file-path" title={f.file}>{dirName(f.file)}</span>
              </div>
            ))}
          </>
        )}
        {support === 'ready' && (
          <>
            <div className="git-change-group-header">
              <span>{t('git.write.staged')}</span>
              <span className="git-file-count">{groups.staged.length}</span>
            </div>
            {groups.staged.length === 0 && <div className="git-col-placeholder">{t('git.write.nothingStaged')}</div>}
            {groups.staged.map(row => renderRow(row, true))}
            <div className="git-change-group-header">
              <span>{t('git.write.changes')}</span>
              <span className="git-file-count">{groups.unstaged.length}</span>
            </div>
            {groups.unstaged.length === 0 && <div className="git-col-placeholder">{t('git.noChangedFiles')}</div>}
            {groups.unstaged.map(row => renderRow(row, false))}
            {didHitLimit && <div className="git-write-note" role="note">{t('git.write.limitHit')}</div>}
          </>
        )}
      </div>
      <div className="git-commit-box">
        <textarea
          className="git-commit-input"
          value={message}
          disabled={!writable || busy}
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

/**
 * T1211 (PLAN-081): the line above the working-changes lists while files have merge conflicts —
 * "a merge or rebase is in progress" + "Open in VS Code" on the folder the panel shows.
 * docs/agent-guide/git-write-operations.md
 *
 * 🔴 No new IPC: the button calls the existing `shell.openInEditor` (the sidebar's "Open in VS Code",
 * T1171 / BUG-286) with the editor chosen in Settings. That channel runs on this computer with the
 * path as given, so in a remote window (WSL / SSH / Docker) — where the path is on the remote host —
 * the button is disabled with the reason; BAT does not translate paths. While the window kind is
 * still unknown the button is disabled too.
 */
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useIsKnownLocalWindow, useIsRemoteWindow } from '../../hooks/useIsRemoteWindow'
import { settingsStore } from '../../stores/settings-store'

interface GitConflictBarProps {
  /** The repository folder the panel shows (the workspace folder, or the worktree picked in the panel). */
  cwd: string
  /** Files with a merge conflict. */
  count: number
}

export function GitConflictBar({ cwd, count }: Readonly<GitConflictBarProps>) {
  const { t } = useTranslation()
  const remote = useIsRemoteWindow()
  const local = useIsKnownLocalWindow()
  const [error, setError] = useState<string | null>(null)
  const [opening, setOpening] = useState(false)

  const open = async () => {
    const s = settingsStore.getSettings()
    const editorType = s.vscodeEditorType || 'code'
    const customPath = editorType === 'code-insiders' ? s.vscodeInsidersPath : s.vscodePath
    setError(null)
    setOpening(true)
    try {
      const result = await window.electronAPI.shell.openInEditor(cwd, editorType, customPath)
      if (result && !result.success) {
        setError(result.error?.type === 'ENOENT'
          ? t('sidebar.vscodeNotFound', { executable: result.error.executable })
          : t('sidebar.vscodeOpenFailed', { executable: result.error?.executable ?? '', message: result.error?.message ?? '' }))
      }
    } catch (err) {
      setError(t('sidebar.vscodeOpenFailed', {
        executable: customPath || editorType,
        message: err instanceof Error ? err.message : String(err),
      }))
    } finally {
      setOpening(false)
    }
  }

  return (
    <div className="git-conflict-bar" role="note">
      <div className="git-conflict-bar-row">
        <span className="git-conflict-bar-text">{t('git.write.conflictBanner', { count })}</span>
        <button
          type="button"
          className="git-conflict-open-btn"
          disabled={!local || opening}
          title={remote ? t('git.write.openInVscodeRemote') : t('git.write.openInVscodeHint')}
          onClick={() => { void open() }}
        >
          {t('git.write.openInVscode')}
        </button>
      </div>
      {remote && <div className="git-conflict-bar-remote">{t('git.write.openInVscodeRemote')}</div>}
      {error && <div className="git-write-error" role="alert">{error}</div>}
    </div>
  )
}

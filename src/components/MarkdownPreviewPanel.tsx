import { useState, useEffect, useCallback, useRef } from 'react'
import { useTranslation } from 'react-i18next'
import { MarkdownPreview } from './FileTree'
import { useIsKnownLocalWindow, useIsRemoteWindow } from '../hooks/useIsRemoteWindow'
import { copyRemotePath } from '../lib/client-paths'

interface MarkdownPreviewPanelProps {
  filePath: string
  onClose: () => void
}

export function MarkdownPreviewPanel({ filePath, onClose }: MarkdownPreviewPanelProps) {
  const { t } = useTranslation()
  const isRemoteWindow = useIsRemoteWindow()
  // T1131 / BUG-280: "Open in file manager" hands a local path to the OS, so it shows only once the
  // window is known to be local (false while unknown and for a remote window).
  const isKnownLocalWindow = useIsKnownLocalWindow()
  const [content, setContent] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const watchingDir = useRef<string | null>(null)

  const fileName = filePath.split(/[/\\]/).pop() || filePath

  const loadContent = useCallback(() => {
    window.electronAPI.fs.readFile(filePath).then(result => {
      if (result.error) {
        setError(result.error)
        setContent(null)
      } else {
        setContent(result.content ?? '')
        setError(null)
      }
    }).catch(err => {
      setError(String(err))
      setContent(null)
    })
  }, [filePath])

  // Load content on mount and when filePath changes
  useEffect(() => {
    loadContent()
  }, [loadContent])

  // Watch for file changes
  useEffect(() => {
    // Get parent directory (JS string manipulation, no path module needed)
    const lastSlash = Math.max(filePath.lastIndexOf('/'), filePath.lastIndexOf('\\'))
    const dir = lastSlash > 0 ? filePath.substring(0, lastSlash) : filePath

    window.electronAPI.fs.watch(dir)
    watchingDir.current = dir

    const unsub = window.electronAPI.fs.onChanged((changedDir: string) => {
      if (filePath.startsWith(changedDir)) {
        loadContent()
      }
    })

    return () => {
      if (watchingDir.current) {
        window.electronAPI.fs.unwatch(watchingDir.current)
        watchingDir.current = null
      }
      unsub()
    }
  }, [filePath, loadContent])

  return (
    <div className="md-preview-panel">
      <div className="md-preview-header">
        <span className="md-preview-filename" title={filePath}>{fileName}</span>
        <div className="md-preview-actions">
          <button
            className="md-preview-action-btn"
            onClick={() => navigator.clipboard.writeText(filePath)}
            title={t('sidebar.copyPath')}
          >
            &#x2398;
          </button>
          {isRemoteWindow && (
            <button
              className="md-preview-action-btn"
              onClick={() => { void copyRemotePath(filePath) }}
              title={t('sidebar.copyRemotePath')}
              aria-label={t('sidebar.copyRemotePath')}
            >
              &#x29C9;
            </button>
          )}
          {isKnownLocalWindow && (
            <button
              className="md-preview-action-btn"
              data-md-preview-show-in-folder="true"
              onClick={() => { void window.electronAPI.shell.showItemInFolder(filePath) }}
              title={t('sidebar.openInExplorer')}
              aria-label={t('sidebar.openInExplorer')}
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                <path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z" />
              </svg>
            </button>
          )}
          <button className="md-preview-action-btn" onClick={onClose} title={t('common.close')}>
            &times;
          </button>
        </div>
      </div>
      <div className="md-preview-content">
        {error && <div className="md-preview-error">{error}</div>}
        {content !== null && <MarkdownPreview content={content} />}
      </div>
    </div>
  )
}

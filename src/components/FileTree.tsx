import { useState, useEffect, useCallback, useRef } from 'react'
import { createPortal } from 'react-dom'
import { useTranslation } from 'react-i18next'
import { useMenuPosition } from '../hooks/useMenuPosition'
import { isRemoteWindow as detectRemoteWindow, useIsKnownLocalWindow, useIsRemoteWindow } from '../hooks/useIsRemoteWindow'
import { copyRemotePath } from '../lib/client-paths'
import { canOpenWithSystemApp, formatFileSize, pathParentDir } from '../lib/file-preview-open'
import { HighlightedCode } from './PathLinker'
import { ResizeHandle } from './ResizeHandle'
import { consumePendingOldVersion, consumePendingReveal, oldVersionOf, type OldVersionNotice } from '../state/fileTreeRevealBus'
import { FileTreeNode } from './FileTreeNode'
import { MarkdownPreview } from './FileTreeMarkdown'
import type { FileEntry } from '../types/file'
import { toPathKey, getFileExt, canPreview, getFileIcon } from '../utils/filePathKey'

interface FileTreeProps {
  rootPath: string
}

/** fs:readFile's answer for a file over the size limit: a lasting state, not a transient failure. */
const FILE_TOO_LARGE = 'File too large'

/**
 * T1109 (reference: external PR #41): card for a file the preview cannot show — name, size,
 * "Open with system app" (whitelisted types only, `canOpenWithSystemApp`) and "Open containing
 * folder". Both buttons exist only once the window is known to be local: a remote window's
 * paths are on the remote host. Both go through `shell:open-path`, whose main-side confirm
 * (executables, macro-enabled Office files) is the security boundary.
 */
function UnsupportedFileCard({ filePath, fileName, size }: Readonly<{ filePath: string; fileName: string; size: number | null }>) {
  const { t } = useTranslation()
  // null until the window binding is known, so a remote window never shows the buttons.
  const [remote, setRemote] = useState<boolean | null>(null)
  useEffect(() => {
    let alive = true
    detectRemoteWindow().then(value => { if (alive) setRemote(value) }, () => { if (alive) setRemote(true) })
    return () => { alive = false }
  }, [])
  const sizeText = size === null ? '' : formatFileSize(size)
  return (
    <div className="file-preview-unsupported" data-file-preview-unsupported="true">
      <div className="file-preview-unsupported-icon" aria-hidden="true">{getFileIcon(fileName)}</div>
      <div className="file-preview-unsupported-name">{fileName}</div>
      {sizeText && <div className="file-preview-unsupported-size" data-file-size="true">{sizeText}</div>}
      <div className="file-preview-unsupported-hint">{t('filePreview.noPreview')}</div>
      {remote === true && <div className="file-preview-unsupported-hint">{t('filePreview.remoteHint')}</div>}
      {remote === false && (
        <div className="file-preview-unsupported-actions">
          {canOpenWithSystemApp(filePath) && (
            <button
              type="button"
              className="file-preview-unsupported-btn primary"
              data-open-with-system="true"
              onClick={() => { void window.electronAPI.shell.openPath(filePath) }}
            >
              {t('filePreview.openWithSystem')}
            </button>
          )}
          <button
            type="button"
            className="file-preview-unsupported-btn"
            data-open-folder="true"
            onClick={() => { void window.electronAPI.shell.openPath(pathParentDir(filePath)) }}
          >
            {t('filePreview.openFolder')}
          </button>
        </div>
      )}
    </div>
  )
}

/**
 * PLAN-075 / T1113 (reference: external PR #41): the file was opened as an older version of a
 * 產出文件 series (「開啟舊版」in the Inbox / Control Tower). Says so above the preview and offers
 * the latest version; picking another file drops it.
 */
function OldVersionBanner({ notice, onSwitch }: Readonly<{ notice: OldVersionNotice; onSwitch: (latestPath: string) => void }>) {
  const { t } = useTranslation()
  const label = notice.versionLabel || notice.workorder || t('deliverables.oldVersionLabel')
  return (
    <div className="file-preview-old-version" data-old-version-banner="true" role="status">
      <span className="file-preview-old-version-text">{t('deliverables.oldVersionBanner', { version: label, latest: notice.latestName })}</span>
      <button type="button" className="file-preview-old-version-btn" data-switch-latest="true" onClick={() => onSwitch(notice.latestPath)}>
        {t('deliverables.switchToLatest')}
      </button>
    </div>
  )
}

/**
 * T1095 (reference: external PR #40): a background fs-watch refresh of the same file reloads
 * in place — the preview stays mounted, identical content does not re-render and the scroll
 * position of `.file-preview-body` is kept. Only switching files shows Loading..., from the
 * first render of the new file (BUG-281 / T1134).
 * A background reload that fails (for example a temp-file-then-rename save read at the wrong
 * moment) keeps what is shown; only a file switch or the manual ↻ (`manualRefreshKey`) shows
 * the error. A file that grew over the size limit is not a transient failure and shows it.
 */
function FilePreview({ filePath, fileName, refreshKey, manualRefreshKey }: Readonly<{ filePath: string; fileName: string; refreshKey: number; manualRefreshKey: number }>) {
  const [content, setContent] = useState<string | null>(null)
  const [imageUrl, setImageUrl] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  // T1109: a file type the preview cannot show → UnsupportedFileCard (size from fs:stat).
  const [unsupported, setUnsupported] = useState(false)
  const [fileSize, setFileSize] = useState<number | null>(null)
  const [loading, setLoading] = useState(true)
  const [viewMode, setViewMode] = useState<'source' | 'rendered'>('rendered')
  // BUG-281 / T1134: switching to another file clears the previous file's content / card / size
  // / error during render, so the first render of the new file already shows Loading... (the
  // reset in the effect below only lands one render later). Not a `key` on FilePreview: that
  // would also reset the Preview / Source choice, which stays across files. A background or
  // manual refresh of the same file never gets here (T1095).
  const [renderedPath, setRenderedPath] = useState(filePath)
  if (renderedPath !== filePath) {
    setRenderedPath(filePath)
    setContent(null)
    setImageUrl(null)
    setError(null)
    setUnsupported(false)
    setFileSize(null)
    setLoading(true)
  }
  const loadedPathRef = useRef<string | null>(null)
  const manualRefreshKeyRef = useRef(manualRefreshKey)
  // Whether this file's content / image is on screen (a background failure may keep it).
  const shownRef = useRef(false)
  const isMarkdown = getFileExt(fileName) === 'md'

  useEffect(() => {
    let cancelled = false
    const isSameFile = loadedPathRef.current === filePath
    const isManual = manualRefreshKeyRef.current !== manualRefreshKey
    loadedPathRef.current = filePath
    manualRefreshKeyRef.current = manualRefreshKey
    const isBackground = isSameFile && !isManual

    if (!isSameFile) {
      shownRef.current = false
      setContent(null)
      setImageUrl(null)
      setError(null)
      setUnsupported(false)
      setFileSize(null)
      setLoading(true)
    }

    const showFailure = (message: string, clear: () => void, transient: boolean) => {
      if (isBackground && transient && shownRef.current) {
        setLoading(false)
        return
      }
      shownRef.current = false
      setError(message)
      clear()
      setLoading(false)
    }

    const type = canPreview(fileName)
    if (type === 'text') {
      window.electronAPI.fs.readFile(filePath).then(result => {
        if (cancelled) return
        if (result.error) {
          const message = result.error === FILE_TOO_LARGE ? `File too large (${Math.round((result.size || 0) / 1024)}KB)` : result.error
          showFailure(message, () => setContent(null), result.error !== FILE_TOO_LARGE)
          return
        }
        const next = result.content ?? ''
        shownRef.current = true
        setError(null)
        setContent(prev => (prev === next ? prev : next))
        setLoading(false)
      }).catch(() => {
        if (cancelled) return
        showFailure('Failed to read file', () => setContent(null), true)
      })
    } else if (type === 'image') {
      window.electronAPI.image.readAsDataUrl(filePath).then(url => {
        if (cancelled) return
        shownRef.current = true
        setError(null)
        setImageUrl(prev => (prev === url ? prev : url))
        setLoading(false)
      }).catch(() => {
        if (cancelled) return
        showFailure('Failed to load image', () => setImageUrl(null), true)
      })
    } else if (type === 'pdf') {
      setError(null)
      setLoading(false)
    } else {
      setError(null)
      setUnsupported(true)
      setLoading(false)
      // The size is extra: a failed stat keeps the last value on a background refresh.
      const stat = window.electronAPI.fs.stat
      if (typeof stat === 'function') {
        stat(filePath).then(result => {
          if (!cancelled && result) setFileSize(prev => (prev === result.size ? prev : result.size))
        }).catch(() => { /* the card shows no size */ })
      }
    }

    return () => { cancelled = true }
  }, [filePath, fileName, refreshKey, manualRefreshKey])

  if (loading) return <div className="file-preview-status">Loading...</div>
  if (error) return <div className="file-preview-status">{error}</div>
  if (unsupported) return <UnsupportedFileCard filePath={filePath} fileName={fileName} size={fileSize} />

  if (imageUrl) {
    return (
      <div className="file-preview-image">
        <img src={imageUrl} alt={fileName} />
      </div>
    )
  }

  if (canPreview(fileName) === 'pdf') {
    return (
      <div className="file-preview-pdf">
        <iframe
          src={`file://${filePath}`}
          style={{ width: '100%', height: '100%', border: 'none' }}
          title={`PDF Preview: ${fileName}`}
        />
      </div>
    )
  }

  if (content !== null) {
    return (
      <>
        {isMarkdown && (
          <div className="file-preview-mode-bar">
            <button className={`git-diff-mode-btn${viewMode === 'rendered' ? ' active' : ''}`} onClick={() => setViewMode('rendered')}>Preview</button>
            <button className={`git-diff-mode-btn${viewMode === 'source' ? ' active' : ''}`} onClick={() => setViewMode('source')}>Source</button>
          </div>
        )}
        {isMarkdown && viewMode === 'rendered'
          ? <MarkdownPreview content={content} />
          : <HighlightedCode code={content} ext={getFileExt(fileName)} className="file-preview-text" />
        }
      </>
    )
  }

  return null
}

export { MarkdownPreview }

export function FileTree({ rootPath }: Readonly<FileTreeProps>) {
  const { t } = useTranslation()
  const isRemoteWindow = useIsRemoteWindow()
  // T1130: the preview header's "Open with app" hands a local path to the OS, so it shows only
  // once the window is known to be local (false while unknown and for a remote window).
  const isKnownLocalWindow = useIsKnownLocalWindow()
  const [entries, setEntries] = useState<FileEntry[]>([])
  const [loading, setLoading] = useState(true)
  const [selectedFile, setSelectedFile] = useState<FileEntry | null>(null)
  // T1113: set by a reveal that opens an older 產出文件 version; shown while that file is selected
  const [oldVersionNotice, setOldVersionNotice] = useState<OldVersionNotice | null>(null)
  const [expandedKeys, setExpandedKeys] = useState<Set<string>>(() => new Set())
  const restoredRef = useRef(false)
  // T0209 (CONCERN-3): tracks whether an explicit source (bus reveal or user click) has
  // already set selectedFile. Late-arriving localStorage restore callback must skip
  // setSelectedFile when this is true, so bus reveals are not clobbered.
  const bootstrapConsumedRef = useRef(false)
  const [contextMenu, setContextMenu] = useState<{ x: number; y: number; entry: FileEntry } | null>(null)
  const { pos: ctxMenuPos, menuRef: contextMenuRef } = useMenuPosition(contextMenu)
  const [searchQuery, setSearchQuery] = useState('')
  const [searchResults, setSearchResults] = useState<FileEntry[] | null>(null)
  const [searching, setSearching] = useState(false)
  const searchTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const [refreshKey, setRefreshKey] = useState(0)
  // T1095: bumped only by the manual ↻ (not by fs-watch), so FilePreview can show a read error.
  const [manualRefreshKey, setManualRefreshKey] = useState(0)

  const handleToggle = useCallback((path: string, nextExpanded: boolean) => {
    const key = toPathKey(path)
    setExpandedKeys(prev => {
      const next = new Set(prev)
      if (nextExpanded) next.add(key)
      else next.delete(key)
      return next
    })
  }, [])

  // Resizable split: tree width in pixels (persisted)
  const TREE_WIDTH_KEY = 'file-tree-split-width'
  const splitRef = useRef<HTMLDivElement>(null)
  // T1095: switching files starts the preview at the top.
  const previewBodyRef = useRef<HTMLDivElement>(null)
  const selectedFilePath = selectedFile?.path ?? null
  useEffect(() => {
    if (previewBodyRef.current) previewBodyRef.current.scrollTop = 0
  }, [selectedFilePath])
  const [treeWidth, setTreeWidth] = useState<number | null>(() => {
    try {
      const saved = localStorage.getItem(TREE_WIDTH_KEY)
      return saved ? Number(saved) : null
    } catch { return null }
  })

  const handleSplitResize = useCallback((delta: number) => {
    setTreeWidth(prev => {
      const container = splitRef.current
      if (!container) return prev
      const total = container.clientWidth
      const current = prev ?? Math.round(total * 0.35)
      const next = Math.max(120, Math.min(total - 120, current + delta))
      try { localStorage.setItem(TREE_WIDTH_KEY, String(next)) } catch { /* ignore */ }
      return next
    })
  }, [])

  const loadRoot = useCallback(async () => {
    setLoading(true)
    try {
      const result = await window.electronAPI.fs.readdir(rootPath)
      setEntries(result)
    } catch {
      setEntries([])
    }
    setLoading(false)
  }, [rootPath])

  const handleRefresh = useCallback(() => {
    setRefreshKey(k => k + 1)
    setManualRefreshKey(k => k + 1)
    loadRoot()
  }, [loadRoot])

  useEffect(() => { loadRoot() }, [loadRoot])

  // Watch for file system changes and auto-refresh
  useEffect(() => {
    window.electronAPI.fs.watch(rootPath)
    const unsubscribe = window.electronAPI.fs.onChanged((changedPath: string) => {
      if (changedPath === rootPath) {
        setRefreshKey(k => k + 1)
        loadRoot()
      }
    })
    return () => {
      unsubscribe()
      window.electronAPI.fs.unwatch(rootPath)
    }
  }, [rootPath, loadRoot])

  // Close context menu on outside click
  useEffect(() => {
    if (!contextMenu) return
    const handleClickOutside = (e: MouseEvent) => {
      if (contextMenuRef.current && !contextMenuRef.current.contains(e.target as Node)) {
        setContextMenu(null)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [contextMenu])

  // Debounced search
  useEffect(() => {
    if (searchTimerRef.current) clearTimeout(searchTimerRef.current)
    const q = searchQuery.trim()
    if (!q) {
      setSearchResults(null)
      setSearching(false)
      return
    }
    setSearching(true)
    searchTimerRef.current = setTimeout(async () => {
      try {
        const results = await window.electronAPI.fs.search(rootPath, q)
        setSearchResults(results)
      } catch {
        setSearchResults([])
      }
      setSearching(false)
    }, 300)
    return () => { if (searchTimerRef.current) clearTimeout(searchTimerRef.current) }
  }, [searchQuery, rootPath])

  // Restore last selected file on mount
  useEffect(() => {
    if (restoredRef.current) return
    restoredRef.current = true
    const storageKey = `file-tree-selected:${rootPath}`
    const saved = localStorage.getItem(storageKey)
    if (!saved) return
    try {
      const { path, name } = JSON.parse(saved)
      // Check if file still exists
      window.electronAPI.fs.readFile(path).then(result => {
        if (result.error) {
          localStorage.removeItem(storageKey)
          return
        }
        // T0209 (CONCERN-3): if a bus reveal (or user click) already set selectedFile
        // while this async readFile was in flight, do NOT overwrite — bus intent wins.
        if (bootstrapConsumedRef.current) return
        setSelectedFile({ path, name, pathKey: toPathKey(path), isDirectory: false })
      })
    } catch {
      localStorage.removeItem(storageKey)
    }
  }, [rootPath])

  const handleSelect = useCallback((entry: FileEntry) => {
    setSelectedFile(entry)
    setOldVersionNotice(null)
    bootstrapConsumedRef.current = true
    localStorage.setItem(`file-tree-selected:${rootPath}`, JSON.stringify({ path: entry.path, name: entry.name }))
  }, [rootPath])

  // BUG-048 fix: programmatically expand every directory along a path and select the file.
  // Intermediate directories' children get loaded via FileTreeNode's useEffect as expansion cascades.
  // pathKey-normalized comparisons (PLAN-023) ensure expansion lookups match regardless of separator/case.
  const expandToPath = useCallback((filePath: string) => {
    const rootKey = toPathKey(rootPath)
    const targetKey = toPathKey(filePath)
    if (!targetKey.startsWith(rootKey)) return

    const rel = targetKey.slice(rootKey.length).replace(/^\/+/, '')
    const segments = rel.split('/').filter(Boolean)
    if (segments.length === 0) return

    const ancestorKeys: string[] = []
    let acc = rootKey
    for (let i = 0; i < segments.length - 1; i++) {
      acc = acc + '/' + segments[i]
      ancestorKeys.push(acc)
    }

    setExpandedKeys(prev => {
      if (ancestorKeys.every(k => prev.has(k))) return prev
      const next = new Set(prev)
      for (const k of ancestorKeys) next.add(k)
      return next
    })

    // Derive display name from the ORIGINAL filePath (preserves case/separator for UI),
    // not the normalized key.
    const nameMatch = filePath.split(/[\\/]/).filter(Boolean)
    const name = nameMatch[nameMatch.length - 1] ?? segments[segments.length - 1]
    const entry: FileEntry = { path: filePath, name, pathKey: targetKey, isDirectory: false }
    setSelectedFile(entry)
    bootstrapConsumedRef.current = true
    localStorage.setItem(`file-tree-selected:${rootPath}`, JSON.stringify({ path: filePath, name }))
  }, [rootPath])

  // Listen for external file-tree-reveal events (e.g. from Control Tower)
  useEffect(() => {
    const handler = (e: Event) => {
      const detail = (e as CustomEvent).detail as { path: string }
      setOldVersionNotice(oldVersionOf(detail))
      expandToPath(detail.path)
    }
    window.addEventListener('file-tree-reveal', handler)
    return () => window.removeEventListener('file-tree-reveal', handler)
  }, [expandToPath])

  // BUG-048 现象 1 fix: replay pending reveal that was buffered before FileTree mounted.
  useEffect(() => {
    const pending = consumePendingReveal()
    const pendingOld = consumePendingOldVersion()
    if (pending) {
      setOldVersionNotice(pendingOld)
      expandToPath(pending)
    }
    // Intentionally run once per FileTree instance.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const handleContextMenu = useCallback((e: React.MouseEvent, entry: FileEntry) => {
    e.preventDefault()
    e.stopPropagation()
    setContextMenu({ x: e.clientX, y: e.clientY, entry })
  }, [])

  const getRelativePath = useCallback((filePath: string) => {
    const norm = (p: string) => p.replace(/\\/g, '/')
    const rel = norm(filePath).replace(norm(rootPath), '').replace(/^\//, '')
    return rel
  }, [rootPath])

  const handleCopyRelativePath = useCallback(() => {
    if (!contextMenu) return
    navigator.clipboard.writeText(getRelativePath(contextMenu.entry.path))
    setContextMenu(null)
  }, [contextMenu, getRelativePath])

  const handleCopyAbsolutePath = useCallback(() => {
    if (!contextMenu) return
    navigator.clipboard.writeText(contextMenu.entry.path)
    setContextMenu(null)
  }, [contextMenu])

  // T0438: the path on the remote host (entries are shown in client form)
  const handleCopyRemotePath = useCallback(() => {
    if (!contextMenu) return
    void copyRemotePath(contextMenu.entry.path)
    setContextMenu(null)
  }, [contextMenu])

  // T1131 / BUG-280: a file opens the OS file manager at its folder with the file selected
  // (shell:show-item-in-folder); a folder still opens itself (shell:open-path). Shown only in a
  // window known to be local (see the menu below).
  const handleOpenInExplorer = useCallback(() => {
    if (!contextMenu) return
    if (contextMenu.entry.isDirectory) {
      void window.electronAPI.shell.openPath(contextMenu.entry.path)
    } else {
      void window.electronAPI.shell.showItemInFolder(contextMenu.entry.path)
    }
    setContextMenu(null)
  }, [contextMenu])

  if (loading && entries.length === 0) {
    return <div className="file-tree-empty">Loading...</div>
  }

  if (entries.length === 0) {
    return <div className="file-tree-empty">No files found</div>
  }

  const displayEntries = searchResults !== null ? searchResults : entries
  const selectedKey = selectedFile?.pathKey ?? null

  return (
    <div className="file-tree-split" ref={splitRef}>
      <div className="file-tree" style={treeWidth != null ? { flex: `0 0 ${treeWidth}px`, maxWidth: `${treeWidth}px` } : undefined}>
        <div className="file-tree-header">
          <input
            className="file-tree-search"
            type="text"
            placeholder="Search files..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
          <button className="file-tree-refresh-btn" onClick={handleRefresh} title="Refresh">↻</button>
        </div>
        <div className="file-tree-list">
          {searching && <div className="file-tree-item file-tree-loading-row">Searching...</div>}
          {searchResults !== null ? (
            // Search results: flat list with relative paths
            displayEntries.map(entry => (
              <div
                key={entry.pathKey}
                className={`file-tree-item file-tree-file ${
                  selectedKey !== null && entry.pathKey === selectedKey ? 'selected' : ''
                }`}
                style={{ paddingLeft: '12px' }}
                onClick={() => {
                  if (!entry.isDirectory) handleSelect(entry)
                }}
                onContextMenu={(e) => handleContextMenu(e, entry)}
              >
                <span className="file-tree-icon">{entry.isDirectory ? '📁' : getFileIcon(entry.name)}</span>
                <span className="file-tree-name file-tree-search-path">{getRelativePath(entry.path)}</span>
              </div>
            ))
          ) : (
            entries.map(entry => (
              <FileTreeNode
                key={`${entry.pathKey}:${refreshKey}`}
                entry={entry}
                depth={0}
                selectedKey={selectedKey}
                expandedKeys={expandedKeys}
                onToggle={handleToggle}
                onSelect={handleSelect}
                onContextMenu={handleContextMenu}
              />
            ))
          )}
          {searchResults !== null && searchResults.length === 0 && !searching && (
            <div className="file-tree-empty">No matches</div>
          )}
        </div>
      </div>
      <ResizeHandle direction="horizontal" onResize={handleSplitResize} />
      <div className="file-preview">
        {selectedFile ? (
          <>
            <div className="file-preview-header">
              <span className="file-preview-filename">{selectedFile.name}</span>
              <button className="file-tree-refresh-btn" onClick={handleRefresh} title="Refresh">↻</button>
              {/* T1130: any previewed file, opened with the app registered for its extension.
                  shell:open-path's main-side confirm (executables, macro-enabled Office files) is
                  the security boundary, so there is no renderer whitelist here. */}
              {isKnownLocalWindow && (
                <button
                  type="button"
                  className="file-preview-open-app-btn"
                  data-preview-open-with-app="true"
                  title={t('filePreview.openWithAppTitle')}
                  aria-label={t('filePreview.openWithAppTitle')}
                  onClick={() => { void window.electronAPI.shell.openPath(selectedFile.path) }}
                >
                  ↗ {t('filePreview.openWithApp')}
                </button>
              )}
            </div>
            {oldVersionNotice && toPathKey(oldVersionNotice.openedPath) === selectedFile.pathKey && (
              <OldVersionBanner
                notice={oldVersionNotice}
                onSwitch={latestPath => {
                  setOldVersionNotice(null)
                  expandToPath(latestPath)
                }}
              />
            )}
            <div className="file-preview-body" ref={previewBodyRef}>
              <FilePreview filePath={selectedFile.path} fileName={selectedFile.name} refreshKey={refreshKey} manualRefreshKey={manualRefreshKey} />
            </div>
          </>
        ) : (
          <div className="file-preview-status">Select a file to preview</div>
        )}
      </div>

      {/* Context Menu — Fix BUG-002: portal to body to avoid position:fixed offset from parent transforms */}
      {contextMenu && createPortal(
        <div
          ref={contextMenuRef}
          className="workspace-context-menu"
          style={ctxMenuPos
            ? { left: ctxMenuPos.x, top: ctxMenuPos.y }
            : { left: contextMenu.x, top: contextMenu.y, visibility: 'hidden' as const }
          }
        >
          <div className="context-menu-item" onClick={handleCopyRelativePath}>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2" />
              <rect x="8" y="2" width="8" height="4" rx="1" ry="1" />
            </svg>
            Copy Relative Path
          </div>
          <div className="context-menu-item" onClick={handleCopyAbsolutePath}>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2" />
              <rect x="8" y="2" width="8" height="4" rx="1" ry="1" />
              <line x1="8" y1="10" x2="16" y2="10" />
              <line x1="8" y1="14" x2="12" y2="14" />
            </svg>
            Copy Absolute Path
          </div>
          {isRemoteWindow && (
            <div className="context-menu-item" onClick={handleCopyRemotePath}>
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <rect x="9" y="9" width="13" height="13" rx="2" ry="2" />
                <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
              </svg>
              {t('sidebar.copyRemotePath')}
            </div>
          )}
          {isKnownLocalWindow && (
            <>
              <div className="context-menu-divider" />
              <div className="context-menu-item" data-file-tree-open-in-explorer="true" onClick={handleOpenInExplorer}>
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z" />
                </svg>
                {t('sidebar.openInExplorer')}
              </div>
            </>
          )}
        </div>,
        document.body
      )}
    </div>
  )
}

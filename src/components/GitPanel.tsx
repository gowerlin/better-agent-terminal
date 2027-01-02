import { useState, useEffect, useCallback } from 'react'
import { useTranslation } from 'react-i18next'
import i18next from 'i18next'
import { WorkingChangesPanel } from './git-panel/WorkingChangesPanel'
import { GitRemoteBar } from './git-panel/GitRemoteBar'
import { HunkDiffView } from './git-panel/HunkDiffView'
import type { GitDiffSide } from './git-panel/git-write-types'

interface GitCommit {
  hash: string
  author: string
  date: string
  message: string
}

interface GitStatusEntry {
  status: string
  file: string
}

interface WorktreeEntry {
  path: string
  branch: string
}

interface GitPanelProps {
  workspaceFolderPath: string
  worktreePaths?: WorktreeEntry[]
}

const TEXT_EXTS = new Set([
  'ts', 'tsx', 'js', 'jsx', 'json', 'css', 'scss', 'less', 'html', 'htm',
  'md', 'txt', 'yml', 'yaml', 'toml', 'xml', 'svg', 'sh', 'bash', 'zsh',
  'py', 'rb', 'go', 'rs', 'java', 'c', 'cpp', 'h', 'hpp', 'cs',
  'env', 'gitignore', 'editorconfig', 'prettierrc', 'eslintrc',
  'dockerfile', 'makefile', 'cfg', 'ini', 'conf', 'log',
])

function isTextFile(name: string): boolean {
  const ext = name.split('.').pop()?.toLowerCase() || ''
  return TEXT_EXTS.has(ext)
}

function formatDate(dateStr: string): string {
  try {
    const d = new Date(dateStr)
    const now = new Date()
    const diffMs = now.getTime() - d.getTime()
    const diffMins = Math.floor(diffMs / 60000)
    if (diffMins < 1) return i18next.t('git.justNow')
    if (diffMins < 60) return i18next.t('git.minutesAgo', { count: diffMins })
    const diffHours = Math.floor(diffMins / 60)
    if (diffHours < 24) return i18next.t('git.hoursAgo', { count: diffHours })
    const diffDays = Math.floor(diffHours / 24)
    if (diffDays < 30) return i18next.t('git.daysAgo', { count: diffDays })
    return d.toLocaleDateString()
  } catch {
    return dateStr
  }
}

function statusColor(s: string): string {
  switch (s) {
    case 'M': return '#d97706'
    case 'A': case '??': return '#4ec9b0'
    case 'D': return '#f44336'
    case 'R': return '#569cd6'
    default: return 'var(--text-secondary)'
  }
}

function DiffView({ diff }: { diff: string }) {
  const { t } = useTranslation()
  if (!diff) {
    return <div className="git-diff-empty">{t('git.selectFileToViewDiff')}</div>
  }

  const lines = diff.split('\n')

  return (
    <pre className="git-diff-content">
      {lines.map((line, i) => {
        let className = 'git-diff-line'
        if (line.startsWith('+') && !line.startsWith('+++')) {
          className += ' git-diff-add'
        } else if (line.startsWith('-') && !line.startsWith('---')) {
          className += ' git-diff-del'
        } else if (line.startsWith('@@')) {
          className += ' git-diff-hunk'
        } else if (line.startsWith('diff ') || line.startsWith('index ') || line.startsWith('---') || line.startsWith('+++')) {
          className += ' git-diff-header'
        }
        return <div key={i} className={className}>{line || ' '}</div>
      })}
    </pre>
  )
}

export function GitPanel({ workspaceFolderPath, worktreePaths = [] }: Readonly<GitPanelProps>) {
  const { t } = useTranslation()
  const [commits, setCommits] = useState<GitCommit[]>([])
  const [status, setStatus] = useState<GitStatusEntry[]>([])
  const [selectedCommit, setSelectedCommit] = useState<string | null>(null)
  const [changedFiles, setChangedFiles] = useState<GitStatusEntry[]>([])
  const [selectedFile, setSelectedFile] = useState<string | null>(null)
  // T1213: Staged / Changes side of the selected file (hunk view); null = commit file, conflict, or the old diff
  const [selectedSide, setSelectedSide] = useState<GitDiffSide | null>(null)
  // T1213: the host has no git:file-diff (bat-server older than T1213) → the old diff for every file
  const [hunkUnsupported, setHunkUnsupported] = useState(false)
  const [changesSignal, setChangesSignal] = useState(0)
  const [diff, setDiff] = useState('')
  const [fileContent, setFileContent] = useState<string | null>(null)
  const [viewMode, setViewMode] = useState<'diff' | 'file'>('diff')
  const [loading, setLoading] = useState(true)
  const [filesLoading, setFilesLoading] = useState(false)
  const [diffLoading, setDiffLoading] = useState(false)
  const [isGitRepo, setIsGitRepo] = useState(true)
  const [gitRoot, setGitRoot] = useState<string | null>(null)
  const [activePath, setActivePath] = useState(workspaceFolderPath)
  // T1212: a fetch / pull / push / abort changed the repository → the changes column re-reads; a commit → the bar re-reads
  const [remoteSignal, setRemoteSignal] = useState(0)
  const [commitSignal, setCommitSignal] = useState(0)

  // Build path options: main + worktrees
  const pathOptions = [
    { path: workspaceFolderPath, label: 'Main' },
    ...worktreePaths.map(w => ({ path: w.path, label: `🌳 ${w.branch}` })),
  ]
  const hasWorktrees = worktreePaths.length > 0

  useEffect(() => { setHunkUnsupported(false) }, [activePath])

  const loadData = useCallback(async () => {
    setLoading(true)
    setSelectedCommit(null)
    setChangedFiles([])
    setSelectedFile(null)
    setSelectedSide(null)
    setDiff('')
    try {
      const [logResult, statusResult, branch, root] = await Promise.all([
        window.electronAPI.git.getLog(activePath),
        window.electronAPI.git.getStatus(activePath),
        window.electronAPI.git.getBranch(activePath),
        window.electronAPI.git.getRoot(activePath),
      ])
      setIsGitRepo(branch !== null)
      setGitRoot(root)
      setCommits(logResult)
      setStatus(statusResult)
    } catch {
      setIsGitRepo(false)
    }
    setLoading(false)
  }, [activePath])

  useEffect(() => {
    loadData()
  }, [loadData])

  // T1202: after a stage / unstage / commit in the working-changes column — refresh the log and the
  // status list without resetting the selection (loadData would close the column).
  const refreshStatus = useCallback(async () => {
    try {
      const statusResult = await window.electronAPI.git.getStatus(activePath)
      setStatus(statusResult)
      setChangedFiles(prev => (selectedCommit === 'working' ? statusResult : prev))
    } catch { /* keep the old list */ }
  }, [activePath, selectedCommit])

  const refreshAfterCommit = useCallback(async () => {
    try {
      setCommits(await window.electronAPI.git.getLog(activePath))
    } catch { /* keep the old log */ }
    await refreshStatus()
  }, [activePath, refreshStatus])

  const afterCommit = useCallback(async () => {
    await refreshAfterCommit()
    setCommitSignal(n => n + 1)
  }, [refreshAfterCommit])

  const afterRemoteOp = useCallback(() => {
    void refreshAfterCommit()
    setRemoteSignal(n => n + 1)
  }, [refreshAfterCommit])

  // T1213: a hunk was staged / unstaged → the status list and the Staged / Changes lists re-read
  const afterHunkChange = useCallback(() => {
    void refreshStatus()
    setChangesSignal(n => n + 1)
  }, [refreshStatus])

  const handleSelectCommit = useCallback(async (hash: string) => {
    setSelectedCommit(hash)
    setSelectedFile(null)
    setSelectedSide(null)
    setDiff('')
    setFilesLoading(true)
    try {
      if (hash === 'working') {
        setChangedFiles(status)
      } else {
        const files = await window.electronAPI.git.getDiffFiles(activePath, hash)
        setChangedFiles(files)
      }
    } catch {
      setChangedFiles([])
    }
    setFilesLoading(false)
  }, [activePath, status])

  /** The old diff (`git:diff`, or the file read for an untracked / added file). */
  // `showLoading: false` from HunkDiffView: the loading state would unmount it (and it would ask again)
  const loadLegacyDiff = useCallback(async (filePath: string, showLoading = true) => {
    if (showLoading) setDiffLoading(true)
    try {
      const d = await window.electronAPI.git.getDiff(activePath, selectedCommit || undefined, filePath)
      if (d.trim()) {
        setDiff(d)
      } else {
        // For untracked/new files, git diff returns empty - read file content directly
        const fileEntry = changedFiles.find(f => f.file === filePath)
        if (fileEntry && (fileEntry.status === '??' || fileEntry.status === 'A')) {
          const base = gitRoot || activePath
          const sep = window.electronAPI.platform === 'win32' ? '\\' : '/'
          const fullPath = base + sep + filePath.replace(/[/\\]/g, sep)
          const result = await window.electronAPI.fs.readFile(fullPath)
          if (result.content) {
            const lines = result.content.split('\n').map(l => '+' + l).join('\n')
            setDiff(`diff --git a/${filePath} b/${filePath}\nnew file\n--- /dev/null\n+++ b/${filePath}\n@@ -0,0 +1,${result.content.split('\n').length} @@\n${lines}`)
          } else {
            setDiff(result.error || '')
          }
        } else {
          setDiff('')
        }
      }
    } catch {
      setDiff('')
    }
    if (showLoading) setDiffLoading(false)
  }, [activePath, selectedCommit, changedFiles, gitRoot])

  const handleSelectFile = useCallback(async (filePath: string, side?: GitDiffSide) => {
    setSelectedFile(filePath)
    setSelectedSide(side ?? null)
    setViewMode('diff')
    setFileContent(null)
    setDiff('')
    // T1213: a Staged / Changes row → HunkDiffView reads that side itself
    if (side && !hunkUnsupported) return
    await loadLegacyDiff(filePath)
  }, [hunkUnsupported, loadLegacyDiff])

  const hunkFallback = useCallback(() => {
    setHunkUnsupported(true)
    if (selectedFile) void loadLegacyDiff(selectedFile)
  }, [selectedFile, loadLegacyDiff])

  const hunkNeedLegacy = useCallback(() => {
    if (selectedFile) void loadLegacyDiff(selectedFile, false)
  }, [selectedFile, loadLegacyDiff])

  const handleViewFile = useCallback(async () => {
    if (!selectedFile) return
    setViewMode('file')
    if (fileContent !== null) return // already loaded
    const base = gitRoot || activePath
    const sep = window.electronAPI.platform === 'win32' ? '\\' : '/'
    const fullPath = base + sep + selectedFile.replace(/[/\\]/g, sep)
    const result = await window.electronAPI.fs.readFile(fullPath)
    setFileContent(result.content || result.error || 'Unable to read file')
  }, [selectedFile, fileContent, activePath, gitRoot])

  if (loading) {
    return <div className="git-panel-empty">{t('common.loading')}</div>
  }

  if (!isGitRepo) {
    return <div className="git-panel-empty">{t('git.notAGitRepo')}</div>
  }

  return (
    <div className="git-panel">
      {/* Worktree path selector */}
      {hasWorktrees && (
        <div className="git-path-selector">
          {pathOptions.map(opt => (
            <button
              key={opt.path}
              className={`git-path-btn${activePath === opt.path ? ' active' : ''}`}
              onClick={() => { setActivePath(opt.path); }}
              title={opt.path}
            >{opt.label}</button>
          ))}
        </div>
      )}
      {/* T1212: fetch / pull / push */}
      <GitRemoteBar cwd={activePath} workspaceFolderPath={workspaceFolderPath} onSynced={afterRemoteOp} refreshSignal={commitSignal} />
      <div className="git-panel-columns">
      {/* Column 1: Commit log */}
      <div className="git-commit-list">
        <div className="git-col-header">
          <span>{t('git.commits')}</span>
          <button className="git-refresh-btn" onClick={loadData} title={t('git.refresh')}>↻</button>
        </div>
        <div className="git-commit-list-items">
          {(status.length > 0 || selectedCommit === 'working') && (
            <div
              className={`git-commit-item ${selectedCommit === 'working' ? 'active' : ''}`}
              onClick={() => handleSelectCommit('working')}
            >
              <div className="git-commit-message">
                <span className="git-uncommitted-badge">●</span>
                {t('git.uncommittedChanges')}
              </div>
              <div className="git-commit-meta">
                {t('git.filesChanged', { count: status.length })}
              </div>
            </div>
          )}
          {commits.map(commit => (
            <div
              key={commit.hash}
              className={`git-commit-item ${selectedCommit === commit.hash ? 'active' : ''}`}
              onClick={() => handleSelectCommit(commit.hash)}
            >
              <div className="git-commit-message">{commit.message}</div>
              <div className="git-commit-meta">
                <span className="git-commit-hash">{commit.hash.substring(0, 7)}</span>
                <span className="git-commit-author">{commit.author}</span>
                <span className="git-commit-date">{formatDate(commit.date)}</span>
              </div>
            </div>
          ))}
          {commits.length === 0 && status.length === 0 && (
            <div className="git-panel-empty">{t('git.noCommitsYet')}</div>
          )}
        </div>
      </div>

      {/* Column 2: Changed files */}
      <div className={`git-file-list${selectedCommit === 'working' ? ' git-file-list-working' : ''}`}>
        <div className="git-col-header">
          <span>{t('git.files')}</span>
          {changedFiles.length > 0 && (
            <span className="git-file-count">{changedFiles.length}</span>
          )}
        </div>
        {selectedCommit === 'working' ? (
          <WorkingChangesPanel
            cwd={activePath}
            selectedFile={selectedFile}
            selectedSide={selectedSide}
            onSelectFile={handleSelectFile}
            fallbackFiles={changedFiles}
            onChanged={refreshStatus}
            onCommitted={afterCommit}
            statusColor={statusColor}
            refreshSignal={remoteSignal + changesSignal}
          />
        ) : (
        <div className="git-file-list-items">
          {!selectedCommit && (
            <div className="git-col-placeholder">{t('git.selectACommit')}</div>
          )}
          {selectedCommit && filesLoading && (
            <div className="git-col-placeholder">{t('common.loading')}</div>
          )}
          {selectedCommit && !filesLoading && changedFiles.length === 0 && (
            <div className="git-col-placeholder">{t('git.noChangedFiles')}</div>
          )}
          {changedFiles.map(f => (
            <div
              key={f.file}
              className={`git-file-item ${selectedFile === f.file ? 'active' : ''}`}
              onClick={() => handleSelectFile(f.file)}
            >
              <span className="git-file-status" style={{ color: statusColor(f.status) }}>
                {f.status}
              </span>
              <span className="git-file-name" title={f.file}>
                {f.file.split('/').pop()}
              </span>
              <span className="git-file-path" title={f.file}>
                {f.file.includes('/') ? f.file.substring(0, f.file.lastIndexOf('/') + 1) : ''}
              </span>
            </div>
          ))}
        </div>
        )}
      </div>

      {/* Column 3: Diff / File preview */}
      <div className="git-diff-view">
        {selectedFile && isTextFile(selectedFile.split('/').pop() || '') && (
          <div className="git-diff-mode-bar">
            <button
              className={`git-diff-mode-btn ${viewMode === 'diff' ? 'active' : ''}`}
              onClick={() => setViewMode('diff')}
            >
              {t('git.diff')}
            </button>
            <button
              className={`git-diff-mode-btn ${viewMode === 'file' ? 'active' : ''}`}
              onClick={handleViewFile}
            >
              {t('git.file')}
            </button>
          </div>
        )}
        {diffLoading ? (
          <div className="git-diff-empty">{t('common.loading')}</div>
        ) : viewMode === 'file' && fileContent !== null ? (
          <pre className="git-file-content">{fileContent}</pre>
        ) : selectedFile && selectedSide && !hunkUnsupported && selectedCommit === 'working' ? (
          <HunkDiffView
            key={`${activePath}\0${selectedSide}\0${selectedFile}`}
            cwd={activePath}
            path={selectedFile}
            side={selectedSide}
            onChanged={afterHunkChange}
            onUnsupported={hunkFallback}
            onNeedLegacy={hunkNeedLegacy}
            legacy={<DiffView diff={diff} />}
          />
        ) : (
          <DiffView diff={diff} />
        )}
      </div>
      </div>
    </div>
  )
}

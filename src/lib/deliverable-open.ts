/**
 * Safe external-open whitelist & display helpers for deliverable files.
 *
 * 🔴 Security boundary:
 * - Only explicitly whitelisted non-executable document/media extensions may be opened via
 *   `shell.openPath`. Executables, scripts and macro-enabled Office files (`.exe`, `.bat`, `.cmd`,
 *   `.ps1`, `.vbs`, `.js`, `.sh`, `.xlsm`, `.docm`, etc.) are NEVER opened externally.
 * - Remote windows (WSL / SSH / Docker) never invoke local `shell.openPath`.
 * - Pure helpers (no React / DOM import); runtime open helpers guard `window.electronAPI?.shell?.openPath`.
 */

/** Non-executable document & media extensions safe for one-click system open on local windows. */
export const SAFE_EXTERNAL_OPEN_EXTENSIONS: ReadonlySet<string> = new Set([
  'xlsx', 'xls', 'csv', 'ods',
  'docx', 'doc', 'odt',
  'pptx', 'ppt', 'odp',
  'pdf',
  'png', 'jpg', 'jpeg', 'gif', 'webp', 'svg',
])

/** Extensions that open externally by default (cannot be previewed as text in BAT's Files tab). */
export const BINARY_DOCUMENT_EXTENSIONS: ReadonlySet<string> = new Set([
  'xlsx', 'xls', 'ods',
  'docx', 'doc', 'odt',
  'pptx', 'ppt', 'odp',
])

export type DeliverableFileKind = 'xlsx' | 'docx' | 'md' | 'pdf' | 'image' | 'other'

/** Lowercase extension without leading dot, or `''` if absent. */
export function deliverableExtension(fileNameOrPath: string): string {
  const normalized = fileNameOrPath.replace(/\\/g, '/')
  const base = normalized.split('/').pop() ?? ''
  const dot = base.lastIndexOf('.')
  if (dot <= 0 || dot === base.length - 1) return ''
  return base.slice(dot + 1).toLowerCase()
}

/** Whether `fileNameOrPath` is in the strict non-executable external-open whitelist. */
export function canOpenExternally(fileNameOrPath: string): boolean {
  const ext = deliverableExtension(fileNameOrPath)
  return ext !== '' && SAFE_EXTERNAL_OPEN_EXTENSIONS.has(ext)
}

/** Whether `fileNameOrPath` is a binary Office document (prefers external app over BAT text preview). */
export function isBinaryDocument(fileNameOrPath: string): boolean {
  const ext = deliverableExtension(fileNameOrPath)
  return ext !== '' && BINARY_DOCUMENT_EXTENSIONS.has(ext)
}

/** Short badge label & style kind for a file path/name. */
export function deliverableFileBadge(fileNameOrPath: string): { label: string; kind: DeliverableFileKind } {
  const ext = deliverableExtension(fileNameOrPath)
  if (!ext) return { label: 'FILE', kind: 'other' }
  const label = ext.toUpperCase().slice(0, 5)
  if (ext === 'xlsx' || ext === 'xls' || ext === 'csv' || ext === 'ods') return { label, kind: 'xlsx' }
  if (ext === 'docx' || ext === 'doc' || ext === 'odt') return { label, kind: 'docx' }
  if (ext === 'md' || ext === 'mdx') return { label, kind: 'md' }
  if (ext === 'pdf') return { label, kind: 'pdf' }
  if (ext === 'png' || ext === 'jpg' || ext === 'jpeg' || ext === 'gif' || ext === 'webp' || ext === 'svg') return { label, kind: 'image' }
  return { label, kind: 'other' }
}

/** Basename of a POSIX or Windows path. */
export function pathBasename(filePath: string): string {
  const normalized = filePath.replace(/\\/g, '/').replace(/\/+$/, '')
  return normalized.split('/').pop() ?? filePath
}

/** Parent directory of a POSIX or Windows path, or `filePath` if none. */
export function pathParentDir(filePath: string): string {
  const stripped = filePath.replace(/[\\/]+$/, '')
  const next = stripped.replace(/[\\/][^\\/]+$/, '')
  return next || stripped
}

/** Open a whitelisted file via OS default app on local windows only. Returns true when invoked. */
export function openDeliverableExternally(absPath: string, isRemoteWindow: boolean): boolean {
  if (isRemoteWindow || !canOpenExternally(absPath)) return false
  const openPath = typeof window !== 'undefined' ? window.electronAPI?.shell?.openPath : undefined
  if (!openPath) return false
  void openPath(absPath)
  return true
}

/** Open a file's parent folder in OS file manager on local windows only. Returns true when invoked. */
export function openDeliverableFolder(absPath: string, isRemoteWindow: boolean): boolean {
  if (isRemoteWindow) return false
  const openPath = typeof window !== 'undefined' ? window.electronAPI?.shell?.openPath : undefined
  if (!openPath) return false
  void openPath(pathParentDir(absPath))
  return true
}

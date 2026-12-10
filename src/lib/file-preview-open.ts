/**
 * T1109 (reference: external PR #41): the file tree preview's card for a file it cannot show
 * ("Open with system app" / "Open containing folder").
 *
 * 🔴 This list only decides whether the "Open with system app" button is shown. The security
 * boundary is the main process: both buttons go through the existing `shell:open-path`
 * (`handleOpenPath`, `electron/open-external-guard.ts`), which takes absolute local paths only
 * and asks before an executable or a macro-enabled Office file whatever the renderer decided.
 * Pure helpers: no React / DOM / electron import.
 */

/**
 * Lower-case extensions (no dot) offered for "Open with system app": spreadsheets, documents,
 * presentations, PDF and common images. Executables, scripts and macro-enabled Office files
 * (.xlsm / .docm / .pptm ...) are not listed. The legacy .xls / .doc / .ppt can carry macros
 * too; they are left to Office's macro settings, as the main process does.
 */
export const SYSTEM_OPEN_EXTENSIONS: ReadonlySet<string> = new Set([
  // spreadsheets
  'xlsx', 'xls', 'csv', 'ods',
  // documents
  'docx', 'doc', 'odt', 'rtf',
  // presentations
  'pptx', 'ppt', 'odp',
  // PDF
  'pdf',
  // common images
  'png', 'jpg', 'jpeg', 'gif', 'webp', 'bmp', 'svg', 'tif', 'tiff',
])

/** Basename of a POSIX or Windows path. */
export function pathBasename(filePath: string): string {
  const parts = filePath.replace(/[\\/]+$/, '').split(/[\\/]/)
  return parts[parts.length - 1] ?? filePath
}

/** Parent directory of a POSIX or Windows path; the path itself when it has none. */
export function pathParentDir(filePath: string): string {
  const stripped = filePath.replace(/[\\/]+$/, '')
  const parent = stripped.replace(/[\\/][^\\/]*$/, '')
  if (!parent) return stripped.startsWith('/') ? '/' : stripped
  // `C:\x.pdf` → `C:\` (a bare `C:` is relative to the drive's current directory).
  if (/^[A-Za-z]:$/.test(parent)) return `${parent}${stripped.charAt(parent.length)}`
  return parent
}

/**
 * Lower-case extension (no dot) for the whitelist, or '' when the name does not qualify: no
 * extension, a `:` (a Windows alternate data stream such as `a.exe:x.pdf`), or trailing dots /
 * spaces (Windows drops them, so the name may resolve to another extension).
 */
function whitelistExtension(fileNameOrPath: string): string {
  const base = pathBasename(fileNameOrPath)
  if (base.includes(':') || /[. ]$/.test(base)) return ''
  const dot = base.lastIndexOf('.')
  if (dot <= 0) return ''
  return base.slice(dot + 1).toLowerCase()
}

/** Whether "Open with system app" is offered for this file (UI only; main still decides). */
export function canOpenWithSystemApp(fileNameOrPath: string): boolean {
  const ext = whitelistExtension(fileNameOrPath)
  return ext !== '' && SYSTEM_OPEN_EXTENSIONS.has(ext)
}

/** File size for the card: `512 B`, `1.5 KB`, `12 MB`, `1.2 GB`. */
export function formatFileSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes < 0) return ''
  if (bytes < 1024) return `${bytes} B`
  const units = ['KB', 'MB', 'GB', 'TB']
  let value = bytes / 1024
  let unit = 0
  while (value >= 1024 && unit < units.length - 1) {
    value /= 1024
    unit++
  }
  return `${value < 10 ? value.toFixed(1) : Math.round(value)} ${units[unit]}`
}

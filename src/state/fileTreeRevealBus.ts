// BUG-048 Option B — eager-installed pending reveal buffer.
// Dispatchers call `window.dispatchEvent('file-tree-reveal')` synchronously from click handlers.
// When FileTree is lazy and not yet mounted the event is lost; this module keeps the latest
// requested path so FileTree can replay it on mount.
//
// Must be imported eagerly (non-lazy) so the listener is installed before any dispatch.

/**
 * PLAN-075 / T1113: carried by a reveal that opens an older version of a 產出文件 series, so the
 * preview can say so and offer the latest one. Display data only (paths are absolute, as revealed).
 */
export interface OldVersionNotice {
  /** The older file being opened. */
  openedPath: string
  /** The latest file of the same series. */
  latestPath: string
  latestName: string
  /** The older file's `version`, if any. */
  versionLabel?: string
  /** The work order that listed the older file. */
  workorder?: string
}

/** The notice of a `file-tree-reveal` event detail, if it carries a well-formed one. */
export function oldVersionOf(detail: unknown): OldVersionNotice | null {
  const notice = (detail as { oldVersion?: Partial<OldVersionNotice> } | null)?.oldVersion
  if (!notice || typeof notice.openedPath !== 'string' || typeof notice.latestPath !== 'string' || typeof notice.latestName !== 'string') return null
  return {
    openedPath: notice.openedPath,
    latestPath: notice.latestPath,
    latestName: notice.latestName,
    ...(typeof notice.versionLabel === 'string' ? { versionLabel: notice.versionLabel } : {}),
    ...(typeof notice.workorder === 'string' ? { workorder: notice.workorder } : {}),
  }
}

let pendingReveal: string | null = null
let pendingOldVersion: OldVersionNotice | null = null

if (typeof window !== 'undefined') {
  window.addEventListener('file-tree-reveal', (e: Event) => {
    const detail = (e as CustomEvent).detail as { path?: unknown } | null
    if (detail && typeof detail.path === 'string') {
      pendingReveal = detail.path
      pendingOldVersion = oldVersionOf(detail)
    }
  })
}

export function consumePendingReveal(): string | null {
  const p = pendingReveal
  pendingReveal = null
  return p
}

/** T1113: the old-version notice of the buffered reveal (taken with it). */
export function consumePendingOldVersion(): OldVersionNotice | null {
  const notice = pendingOldVersion
  pendingOldVersion = null
  return notice
}

export function clearPendingReveal(): void {
  pendingReveal = null
  pendingOldVersion = null
}

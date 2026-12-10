// BUG-048 Option B — eager-installed pending reveal buffer.
// Dispatchers call `window.dispatchEvent('file-tree-reveal')` synchronously from click handlers.
// When FileTree is lazy and not yet mounted the event is lost; this module keeps the latest
// requested path so FileTree can replay it on mount.
//
// Must be imported eagerly (non-lazy) so the listener is installed before any dispatch.

export interface OldVersionRevealNotice {
  /** Absolute path of the older version being opened. */
  openedPath: string
  /** Absolute path of the latest version in the same deliverable series. */
  latestPath: string
  /** Display name (basename) of the latest version. */
  latestName: string
  /** Optional version label of the opened older file (e.g. `12-02` / `v1`). */
  versionLabel?: string
  /** Optional workorder id of the opened older file. */
  workorder?: string
}

let pendingReveal: string | null = null
let pendingOldVersion: OldVersionRevealNotice | null = null

if (typeof window !== 'undefined') {
  window.addEventListener('file-tree-reveal', (e: Event) => {
    const detail = (e as CustomEvent).detail as { path?: unknown; oldVersion?: OldVersionRevealNotice | null } | null
    if (detail && typeof detail.path === 'string') {
      pendingReveal = detail.path
      pendingOldVersion = detail.oldVersion ?? null
    }
  })
}

export function consumePendingReveal(): string | null {
  const p = pendingReveal
  pendingReveal = null
  return p
}

export function consumePendingOldVersion(): OldVersionRevealNotice | null {
  const n = pendingOldVersion
  pendingOldVersion = null
  return n
}

export function clearPendingReveal(): void {
  pendingReveal = null
  pendingOldVersion = null
}

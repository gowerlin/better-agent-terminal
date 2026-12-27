/**
 * BUG-244 / T1006, BUG-288 / T1182 / T1185: when the `pty:create` hold of a main-window View→Reload ends.
 *
 * The reloaded page re-sends `pty:create` for its tabs; main.ts holds them from the main frame's new-page navigation
 * until `did-finish-load` has re-probed the Terminal Server (keep / fresh start). This module only tracks that hold and
 * decides when a webContents event ends it; main.ts starts the hold and calls `holdCreates` / `releaseCreates` itself.
 * No electron import: the decisions are tested with a fake webContents (`__tests__/reload-recovery-hold.test.ts`).
 *
 * T1185: a navigation cancelled before it commits, or a renderer that dies mid-navigation, sends neither `did-fail-load`
 * nor `did-fail-provisional-load` — only `did-stop-loading` (T1183, Electron 45.2.1 source and runs). That event also
 * comes within ~1 ms after every normal `did-finish-load`, while main.ts still awaits the re-probe, so it ends the hold
 * only outside a probe, and only when the main frame is no longer loading. `did-fail-provisional-load` is sent only for
 * an error page that committed, together with `did-fail-load`, so releasing on a failure is idempotent.
 */

/**
 * BUG-288 / T1182: whether a `did-start-navigation` of the main window is a load of a new page there (View→Reload) —
 * the only start that may hold `pty:create` for the T1006 re-probe. `did-start-loading` also fires for an iframe (the
 * Files tab PDF preview), and no `did-finish-load` follows one, so a hold started there stayed on until quit and every
 * dispatch answered RECOVERY_PENDING with no prompt to answer. A same-document navigation (hash, pushState) keeps the page.
 */
export function isPageLoadNavigation(details: { isMainFrame?: unknown; isSameDocument?: unknown } | null | undefined): boolean {
  return details?.isMainFrame === true && details.isSameDocument === false
}

export interface ReloadRecoveryHoldDeps {
  /** A Recovery prompt is pending: its answer releases the creates, never a load event. */
  hasPendingRecovery(): boolean
  /** `webContents.isLoadingMainFrame()`. */
  isLoadingMainFrame(): boolean
}

export interface ReloadRecoveryHold {
  /** main.ts has just held the creates for a reload (`did-start-navigation`). */
  noteHeld(): void
  isHolding(): boolean
  /** `did-fail-load` / `did-fail-provisional-load`: true → release now. Only the main frame; at most once per hold. */
  takeFailedRelease(isMainFrame: boolean): boolean
  /** `did-stop-loading`: true → release now. Not during a re-probe, not while the main frame is still loading. */
  takeStoppedRelease(): boolean
  /**
   * `did-finish-load`, before its first `await`: marks the re-probe. The returned `end` goes in `finally` (a probe that
   * throws ends it too); it answers whether the hold was still on, which it ends — the caller then releases unless a
   * Recovery prompt is pending. Calling `end` again answers false.
   */
  beginProbe(): () => boolean
}

export function createReloadRecoveryHold(deps: ReloadRecoveryHoldDeps): ReloadRecoveryHold {
  let holding = false
  let probes = 0

  return {
    noteHeld() {
      holding = true
    },

    isHolding() {
      return holding
    },

    takeFailedRelease(isMainFrame) {
      if (!isMainFrame || !holding || deps.hasPendingRecovery()) return false
      holding = false
      return true
    },

    takeStoppedRelease() {
      if (!holding || probes > 0 || deps.hasPendingRecovery() || deps.isLoadingMainFrame()) return false
      holding = false
      return true
    },

    beginProbe() {
      probes++
      let ended = false
      return () => {
        if (ended) return false
        ended = true
        probes--
        const wasHolding = holding
        holding = false
        return wasHolding
      }
    },
  }
}

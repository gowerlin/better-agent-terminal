/**
 * Coordinates the temporary `pty:create` hold during a main-window View→Reload (BUG-244 / T1006).
 *
 * Why `did-start-navigation` instead of `did-start-loading`:
 * In Electron, `did-start-loading` also fires when a subframe (`<iframe>`, such as PDF preview in
 * FileTree or HTML preview in Agent panels) loads, whereas `did-finish-load` only fires for the
 * main frame. Holding on `did-start-loading` left `ptyManager.isCreateHeld()` stuck `true` with
 * `pendingRecovery === null` (no Recovery dialog ever shown), blocking all subsequent new tabs and
 * helper dispatches with `RECOVERY_PENDING`.
 */

export interface ReloadNavigationDetails {
  isMainFrame: boolean
  isSameDocument: boolean
}

export interface ReloadRecoveryHoldDeps {
  canHold: () => boolean
  holdCreates: (reason: string) => void
  releaseCreates: (reason: string) => void
  hasPendingRecovery: () => boolean
  isLoadingMainFrame: () => boolean
}

export interface ReloadRecoveryHold {
  markLoadedOnce(): void
  onDidStartNavigation(details: ReloadNavigationDetails): void
  onDidFailLoad(isMainFrame: boolean): void
  onDidStopLoading(): void
  /** Must be called synchronously at the start of `did-finish-load` before any `await`. */
  beginFinishProbe(): void
  /** Must be called in `finally` at the end of `did-finish-load` after the server probe settles. */
  endFinishProbe(): void
  isHolding(): boolean
}

export function createReloadRecoveryHold(deps: ReloadRecoveryHoldDeps): ReloadRecoveryHold {
  let loadedOnce = false
  let holding = false
  let probing = false

  return {
    markLoadedOnce() {
      loadedOnce = true
    },

    onDidStartNavigation(details) {
      if (!details.isMainFrame || details.isSameDocument) return
      if (!loadedOnce || deps.hasPendingRecovery() || !deps.canHold()) return
      deps.holdCreates('reload: probing the Terminal Server for live PTYs')
      holding = true
      probing = false
    },

    onDidFailLoad(isMainFrame) {
      if (!isMainFrame) return
      if (holding && !probing && !deps.hasPendingRecovery()) {
        holding = false
        deps.releaseCreates('reload failed to load')
      }
    },

    onDidStopLoading() {
      if (holding && !probing && !deps.hasPendingRecovery() && !deps.isLoadingMainFrame()) {
        holding = false
        deps.releaseCreates('reload stopped before finish')
      }
    },

    beginFinishProbe() {
      if (holding) probing = true
    },

    endFinishProbe() {
      if (!holding) return
      holding = false
      probing = false
      if (!deps.hasPendingRecovery()) {
        deps.releaseCreates('reload: no Recovery prompt')
      }
    },

    isHolding() {
      return holding
    },
  }
}

/**
 * Regression tests for `createReloadRecoveryHold`:
 *
 * Ensures that:
 * 1. Subframe (`<iframe>`) loads (e.g. PDF preview in FileTree or HTML preview in Agent panels)
 *    never trigger the reload `pty:create` hold — previously, listening to `did-start-loading`
 *    held creates without `did-finish-load` ever firing, wedging all new tabs and helper dispatches
 *    in `RECOVERY_PENDING` with no Recovery dialog shown.
 * 2. Same-document navigations never trigger the hold.
 * 3. Real main-frame reloads hold creates until `did-finish-load` finishes probing, and a
 *    `did-stop-loading` fired while the probe is in flight does not release prematurely.
 * 4. Failed or aborted main-frame reloads always release the hold.
 */

import { describe, expect, it, vi } from 'vitest'
import { createReloadRecoveryHold } from '../reload-recovery-hold'

function makeHarness(opts: { canHold?: boolean; pendingRecovery?: boolean; loadingMainFrame?: boolean } = {}) {
  let canHold = opts.canHold ?? true
  let pendingRecovery = opts.pendingRecovery ?? false
  let loadingMainFrame = opts.loadingMainFrame ?? false
  const holdCreates = vi.fn(() => { canHold = false })
  const releaseCreates = vi.fn(() => { canHold = true })

  const ctrl = createReloadRecoveryHold({
    canHold: () => canHold,
    holdCreates,
    releaseCreates,
    hasPendingRecovery: () => pendingRecovery,
    isLoadingMainFrame: () => loadingMainFrame,
  })

  return {
    ctrl,
    holdCreates,
    releaseCreates,
    setCanHold: (v: boolean) => { canHold = v },
    setPendingRecovery: (v: boolean) => { pendingRecovery = v },
    setLoadingMainFrame: (v: boolean) => { loadingMainFrame = v },
  }
}

describe('createReloadRecoveryHold', () => {
  it('does not hold during the initial page load before markLoadedOnce()', () => {
    const h = makeHarness()
    h.ctrl.onDidStartNavigation({ isMainFrame: true, isSameDocument: false })
    expect(h.holdCreates).not.toHaveBeenCalled()
    expect(h.ctrl.isHolding()).toBe(false)
  })

  it('ignores subframe (iframe) navigations after initial load — never wedges pty:create', () => {
    const h = makeHarness()
    h.ctrl.markLoadedOnce()

    // Simulate opening a PDF or HTML preview <iframe>: main frame does not reload, did-finish-load never fires.
    h.ctrl.onDidStartNavigation({ isMainFrame: false, isSameDocument: false })
    h.ctrl.onDidStopLoading()

    expect(h.holdCreates).not.toHaveBeenCalled()
    expect(h.releaseCreates).not.toHaveBeenCalled()
    expect(h.ctrl.isHolding()).toBe(false)
  })

  it('ignores same-document navigations (hash / pushState)', () => {
    const h = makeHarness()
    h.ctrl.markLoadedOnce()

    h.ctrl.onDidStartNavigation({ isMainFrame: true, isSameDocument: true })
    expect(h.holdCreates).not.toHaveBeenCalled()
    expect(h.ctrl.isHolding()).toBe(false)
  })

  it('holds on real main-frame reload, resists mid-probe did-stop-loading, and keeps hold when live PTYs exist', () => {
    const h = makeHarness({ loadingMainFrame: true })
    h.ctrl.markLoadedOnce()

    h.ctrl.onDidStartNavigation({ isMainFrame: true, isSameDocument: false })
    expect(h.holdCreates).toHaveBeenCalledTimes(1)
    expect(h.holdCreates).toHaveBeenCalledWith('reload: probing the Terminal Server for live PTYs')
    expect(h.ctrl.isHolding()).toBe(true)

    // did-finish-load starts async probe; Chromium fires did-stop-loading before the probe resolves.
    h.ctrl.beginFinishProbe()
    h.setLoadingMainFrame(false)
    h.ctrl.onDidStopLoading()
    expect(h.releaseCreates).not.toHaveBeenCalled()

    // Probe finds live PTYs and sets pendingRecovery before endFinishProbe().
    h.setPendingRecovery(true)
    h.ctrl.endFinishProbe()
    expect(h.releaseCreates).not.toHaveBeenCalled()
    expect(h.ctrl.isHolding()).toBe(false)
  })

  it('releases the hold when main-frame reload probe finds no live PTYs', () => {
    const h = makeHarness({ loadingMainFrame: true })
    h.ctrl.markLoadedOnce()

    h.ctrl.onDidStartNavigation({ isMainFrame: true, isSameDocument: false })
    h.ctrl.beginFinishProbe()
    h.setLoadingMainFrame(false)
    h.ctrl.onDidStopLoading()
    expect(h.releaseCreates).not.toHaveBeenCalled()

    h.ctrl.endFinishProbe()
    expect(h.releaseCreates).toHaveBeenCalledTimes(1)
    expect(h.releaseCreates).toHaveBeenCalledWith('reload: no Recovery prompt')
    expect(h.ctrl.isHolding()).toBe(false)
  })

  it('ignores subframe did-fail-load during a real reload, and releases on main-frame did-fail-load', () => {
    const h = makeHarness({ loadingMainFrame: true })
    h.ctrl.markLoadedOnce()

    h.ctrl.onDidStartNavigation({ isMainFrame: true, isSameDocument: false })
    h.ctrl.onDidFailLoad(false)
    expect(h.releaseCreates).not.toHaveBeenCalled()
    expect(h.ctrl.isHolding()).toBe(true)

    h.ctrl.onDidFailLoad(true)
    expect(h.releaseCreates).toHaveBeenCalledTimes(1)
    expect(h.releaseCreates).toHaveBeenCalledWith('reload failed to load')
    expect(h.ctrl.isHolding()).toBe(false)
  })

  it('releases the hold when a main-frame reload is aborted before did-finish-load', () => {
    const h = makeHarness({ loadingMainFrame: true })
    h.ctrl.markLoadedOnce()

    h.ctrl.onDidStartNavigation({ isMainFrame: true, isSameDocument: false })
    expect(h.holdCreates).toHaveBeenCalledTimes(1)

    // Still loading main frame → do not release yet
    h.ctrl.onDidStopLoading()
    expect(h.releaseCreates).not.toHaveBeenCalled()

    // Navigation stopped without firing did-finish-load or did-fail-load
    h.setLoadingMainFrame(false)
    h.ctrl.onDidStopLoading()
    expect(h.releaseCreates).toHaveBeenCalledTimes(1)
    expect(h.releaseCreates).toHaveBeenCalledWith('reload stopped before finish')
    expect(h.ctrl.isHolding()).toBe(false)
  })
})

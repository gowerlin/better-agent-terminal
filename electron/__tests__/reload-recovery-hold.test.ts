/**
 * BUG-288 / T1185: the T1006 reload hold also ends on `did-stop-loading`, never during the did-finish-load re-probe.
 *
 * T1183 (Electron 45.2.1 source and runs): a main-frame navigation cancelled before it commits, or a renderer that dies
 * mid-navigation, sends neither `did-fail-load` nor `did-fail-provisional-load` — only `did-stop-loading` — so after
 * T1182 the hold stayed on (RECOVERY_PENDING with no prompt) until another View→Reload. Every normal reload also sends
 * `did-stop-loading` within ~1 ms after `did-finish-load`, while main.ts still awaits `probeServerPtyCount`, so ending
 * the hold there without the probe guard would release the creates before the re-probe could keep them.
 *
 * The decisions are a pure module; the harness below wires it to a fake webContents the way main.ts does (main.ts is
 * not importable here — its wiring is checked in its source at the end). Approach from external PR #44 (PR author).
 */
import { EventEmitter } from 'events'
import * as fs from 'fs'
import * as path from 'path'
import { describe, expect, it, vi } from 'vitest'

vi.mock('electron', () => {
  throw new Error('reload-recovery-hold must not import electron')
})

import { createReloadRecoveryHold, isPageLoadNavigation } from '../reload-recovery-hold'

const MAIN_FRAME = { isMainFrame: true, isSameDocument: false }
const IFRAME = { isMainFrame: false, isSameDocument: false }

class FakeWebContents extends EventEmitter {
  loadingMainFrame = false
  isLoadingMainFrame(): boolean {
    return this.loadingMainFrame
  }
}

/** A deferred probe result, so a test can send events while main.ts awaits `probeServerPtyCount`. */
function deferred<T>() {
  let resolve!: (v: T) => void
  let reject!: (e: unknown) => void
  const promise = new Promise<T>((res, rej) => { resolve = res; reject = rej })
  return { promise, resolve, reject }
}

/** The first window's listeners in main.ts, with a fake ptyManager and a controllable re-probe. */
function harness() {
  const wc = new FakeWebContents()
  const holds: string[] = []
  const releases: string[] = []
  let held = false
  const ptyManager = {
    isCreateHeld: () => held,
    holdCreates: (reason: string) => { held = true; holds.push(reason) },
    releaseCreates: (reason: string) => { held = false; releases.push(reason) },
  }
  let pendingRecovery: { ptyCount: number } | null = null
  let loadedOnce = false
  let probe: () => Promise<number> = async () => 0

  const reloadHold = createReloadRecoveryHold({
    hasPendingRecovery: () => pendingRecovery !== null,
    isLoadingMainFrame: () => wc.isLoadingMainFrame(),
  })
  wc.on('did-start-navigation', (details) => {
    if (loadedOnce && !pendingRecovery && !ptyManager.isCreateHeld() && isPageLoadNavigation(details)) {
      ptyManager.holdCreates('reload: probing the Terminal Server for live PTYs')
      reloadHold.noteHeld()
    }
  })
  const releaseFailedReload = (isMainFrame: boolean) => {
    if (reloadHold.takeFailedRelease(isMainFrame)) ptyManager.releaseCreates('reload failed to load')
  }
  wc.on('did-fail-load', (_e, _code, _desc, _url, isMainFrame: boolean) => releaseFailedReload(isMainFrame))
  wc.on('did-fail-provisional-load', (_e, _code, _desc, _url, isMainFrame: boolean) => releaseFailedReload(isMainFrame))
  wc.on('did-stop-loading', () => {
    if (reloadHold.takeStoppedRelease()) ptyManager.releaseCreates('reload stopped before finish')
  })
  const onFinish = async () => {
    const endProbe = reloadHold.beginProbe()
    loadedOnce = true
    try {
      if (!pendingRecovery) {
        const ptyCount = await probe()
        if (ptyCount > 0) {
          pendingRecovery = { ptyCount }
          ptyManager.holdCreates('Recovery prompt pending')
        }
      }
    } finally {
      if (endProbe()) {
        if (!pendingRecovery) ptyManager.releaseCreates('reload: no Recovery prompt')
      }
    }
  }

  return {
    wc,
    holds,
    releases,
    reloadHold,
    isHeld: () => held,
    pending: () => pendingRecovery,
    setProbe: (fn: () => Promise<number>) => { probe = fn },
    navigate: (details: { isMainFrame: boolean; isSameDocument: boolean }) => {
      if (details.isMainFrame) wc.loadingMainFrame = true
      wc.emit('did-start-navigation', details)
    },
    /** `did-finish-load` (main frame done loading); resolves when main.ts's async listener has finished. */
    finish: () => {
      wc.loadingMainFrame = false
      return onFinish()
    },
    stop: () => { wc.emit('did-stop-loading') },
    fail: (isMainFrame: boolean, provisional = false) => {
      if (isMainFrame) wc.loadingMainFrame = false
      wc.emit(provisional ? 'did-fail-provisional-load' : 'did-fail-load', {}, -105, 'ERR_NAME_NOT_RESOLVED', 'app://x', isMainFrame)
    },
  }
}

/** The first load (startup): no hold yet. Every test then reloads from a loaded page. */
async function loaded() {
  const h = harness()
  await h.finish()
  h.stop()
  expect(h.holds).toEqual([])
  expect(h.releases).toEqual([])
  return h
}

describe('reload hold: did-stop-loading ends a reload that never finishes (BUG-288 / T1185)', () => {
  it('① held, then only did-stop-loading with the main frame no longer loading → released', async () => {
    const h = await loaded()
    h.navigate(MAIN_FRAME)
    expect(h.holds).toEqual(['reload: probing the Terminal Server for live PTYs'])
    // cancelled before commit / renderer died mid-navigation: no did-fail-*, no did-finish-load
    h.wc.loadingMainFrame = false
    h.stop()
    expect(h.releases).toEqual(['reload stopped before finish'])
    expect(h.isHeld()).toBe(false)
    expect(h.reloadHold.isHolding()).toBe(false)
  })

  it('② did-stop-loading while the main frame is still loading → kept', async () => {
    const h = await loaded()
    h.navigate(MAIN_FRAME)
    h.wc.loadingMainFrame = true
    h.stop()
    expect(h.releases).toEqual([])
    expect(h.isHeld()).toBe(true)
  })

  it('③ did-stop-loading during the re-probe → kept; the probe then releases (no live PTYs)', async () => {
    const h = await loaded()
    const probe = deferred<number>()
    h.setProbe(() => probe.promise)
    h.navigate(MAIN_FRAME)
    const finishing = h.finish()
    h.stop() // a normal reload: did-stop-loading ~1 ms after did-finish-load
    expect(h.releases).toEqual([])
    expect(h.isHeld()).toBe(true)
    probe.resolve(0)
    await finishing
    expect(h.releases).toEqual(['reload: no Recovery prompt'])
    expect(h.isHeld()).toBe(false)
  })

  it('③ did-stop-loading during the re-probe → kept; live PTYs keep it for the Recovery prompt', async () => {
    const h = await loaded()
    const probe = deferred<number>()
    h.setProbe(() => probe.promise)
    h.navigate(MAIN_FRAME)
    const finishing = h.finish()
    h.stop()
    probe.resolve(3)
    await finishing
    h.stop() // a late one changes nothing either
    expect(h.releases).toEqual([])
    expect(h.isHeld()).toBe(true)
    expect(h.pending()).toEqual({ ptyCount: 3 })
    expect(h.holds).toEqual(['reload: probing the Terminal Server for live PTYs', 'Recovery prompt pending'])
  })

  it('④ a re-probe that throws still releases (finally)', async () => {
    const h = await loaded()
    const probe = deferred<number>()
    h.setProbe(() => probe.promise)
    h.navigate(MAIN_FRAME)
    const finishing = h.finish()
    h.stop()
    expect(h.releases).toEqual([])
    probe.reject(new Error('hello failed'))
    await expect(finishing).rejects.toThrow('hello failed')
    expect(h.releases).toEqual(['reload: no Recovery prompt'])
    expect(h.isHeld()).toBe(false)
    expect(h.reloadHold.isHolding()).toBe(false)
  })

  it('⑤ without a hold, an iframe load and its did-stop-loading do nothing', async () => {
    const h = await loaded()
    h.navigate(IFRAME)
    h.stop()
    h.fail(false)
    expect(h.holds).toEqual([])
    expect(h.releases).toEqual([])
    expect(h.isHeld()).toBe(false)
  })

  it('⑥ a second navigation replacing the first → released only by the second did-finish-load', async () => {
    const h = await loaded()
    h.navigate(MAIN_FRAME)
    h.navigate(MAIN_FRAME) // replaces the first before it committed; the hold is already on
    h.wc.loadingMainFrame = true
    h.stop() // the first one's stop: the main frame is still loading the second
    expect(h.releases).toEqual([])
    expect(h.holds).toEqual(['reload: probing the Terminal Server for live PTYs'])
    await h.finish()
    h.stop()
    expect(h.releases).toEqual(['reload: no Recovery prompt'])
    expect(h.isHeld()).toBe(false)
  })

  it('⑦ T1182 unchanged: an iframe navigation after the first load never holds; an iframe failure never releases', async () => {
    const h = await loaded()
    h.navigate(IFRAME)
    h.navigate(IFRAME)
    expect(h.holds).toEqual([])
    h.navigate({ isMainFrame: true, isSameDocument: true }) // hash / pushState
    expect(h.holds).toEqual([])
    h.navigate(MAIN_FRAME)
    h.fail(false)
    h.fail(false, true)
    expect(h.releases).toEqual([])
    expect(h.isHeld()).toBe(true)
  })

  it('a committed error page sends did-fail-load and did-fail-provisional-load: released once', async () => {
    const h = await loaded()
    h.navigate(MAIN_FRAME)
    h.fail(true)
    h.fail(true, true)
    h.stop()
    expect(h.releases).toEqual(['reload failed to load'])
  })

  it('a pending Recovery prompt is never released by a load event (its answer releases)', async () => {
    const h = await loaded()
    h.setProbe(async () => 2)
    h.navigate(MAIN_FRAME)
    await h.finish()
    h.stop()
    h.fail(true)
    expect(h.releases).toEqual([])
    expect(h.isHeld()).toBe(true)
    // with the prompt pending, a further reload does not start another hold (main.ts checks !pendingRecovery)
    h.navigate(MAIN_FRAME)
    expect(h.holds).toEqual(['reload: probing the Terminal Server for live PTYs', 'Recovery prompt pending'])
  })

  it('beginProbe: end answers once; overlapping probes keep did-stop-loading out until both ended', () => {
    const hold = createReloadRecoveryHold({ hasPendingRecovery: () => false, isLoadingMainFrame: () => false })
    hold.noteHeld()
    const endA = hold.beginProbe()
    const endB = hold.beginProbe()
    expect(hold.takeStoppedRelease()).toBe(false)
    expect(endA()).toBe(true)
    expect(endA()).toBe(false)
    hold.noteHeld()
    expect(hold.takeStoppedRelease()).toBe(false) // B still probing
    expect(endB()).toBe(true)
    hold.noteHeld()
    expect(hold.takeStoppedRelease()).toBe(true)
  })
})

describe('main.ts wires the reload hold as the harness does (BUG-288 / T1185)', () => {
  const src = fs.readFileSync(path.join(__dirname, '..', 'main.ts'), 'utf8')

  function listener(event: string): string {
    const start = src.indexOf(`win.webContents.on('${event}'`)
    expect(start, `listener ${event}`).toBeGreaterThan(-1)
    const next = src.indexOf('win.webContents.on(', start + 1)
    return src.slice(start, next === -1 ? undefined : next)
  }

  it('the module is created with pendingRecovery and isLoadingMainFrame', () => {
    expect(src.match(/createReloadRecoveryHold\(/g)).toHaveLength(1)
    expect(src).toContain('hasPendingRecovery: () => pendingRecovery !== null')
    expect(src).toContain('isLoadingMainFrame: () => win.webContents.isLoadingMainFrame()')
  })

  it('did-stop-loading releases only on takeStoppedRelease()', () => {
    expect(listener('did-stop-loading')).toContain(
      "if (reloadHold.takeStoppedRelease()) ptyManager?.releaseCreates('reload stopped before finish')",
    )
    expect(src.match(/releaseCreates\('reload stopped before finish'\)/g)).toHaveLength(1)
  })

  it('did-finish-load marks the probe before its first await and ends it in finally', () => {
    const at = src.indexOf("win.webContents.on('did-finish-load', async () => {")
    expect(at).toBeGreaterThan(-1)
    const body = src.slice(at, src.indexOf("win.webContents.send('terminal-server:recovery-available'", at))
    const begin = body.indexOf('const endProbe = reloadHold.beginProbe()')
    expect(begin).toBeGreaterThan(-1)
    // the first await expression (the comment above the call says "first await —", which is not one)
    expect(begin).toBeLessThan(body.search(/\bawait\s+[A-Za-z(]/))
    const fin = body.indexOf('} finally {')
    expect(fin).toBeGreaterThan(body.indexOf('const probe = await probeServerPtyCount('))
    expect(body.slice(fin)).toMatch(/if \(endProbe\(\)\) \{[\s\S]*if \(!pendingRecovery\) ptyManager\?\.releaseCreates\('reload: no Recovery prompt'\)/)
  })

  it('isPageLoadNavigation has one definition (the module); handlers/pty re-exports it', () => {
    const pty = fs.readFileSync(path.join(__dirname, '..', 'handlers', 'pty.ts'), 'utf8')
    expect(pty).not.toMatch(/function isPageLoadNavigation/)
    expect(pty).toContain("export { isPageLoadNavigation } from '../reload-recovery-hold'")
  })
})

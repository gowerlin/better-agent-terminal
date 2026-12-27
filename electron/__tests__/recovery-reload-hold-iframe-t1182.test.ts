/**
 * BUG-288 / T1182: the T1006 reload hold must start only on a new page in the main frame.
 *
 * 2026-12-27 (two BAT sessions, the same sequence): long after the first load, the main window logged two
 * `did-start-loading` ~0.1 s apart and no `did-finish-load` — the page itself did not reload (the renderer's render
 * counters and read caches went on), an iframe loaded (the Files tab PDF preview). `did-start-loading` held
 * `pty:create` ("reload: probing the Terminal Server for live PTYs"); only `did-finish-load` / `did-fail-load` released
 * it, neither came, no Recovery prompt was offered, and every helper dispatch until quit answered RECOVERY_PENDING.
 *
 * main.ts is not importable here, so its wiring is checked in its source; the decision itself is a pure function.
 */
import * as fs from 'fs'
import * as path from 'path'
import { describe, expect, it, vi } from 'vitest'

vi.mock('electron', () => {
  throw new Error('handlers/pty must not import electron (PLAN-036 T0389)')
})

import { isPageLoadNavigation } from '../handlers/pty'
import { createReloadRecoveryHold } from '../reload-recovery-hold'

const src = fs.readFileSync(path.join(__dirname, '..', 'main.ts'), 'utf8')

/** The source of one `win.webContents.on('<event>', …)` listener: from its start to the next listener. */
function listener(event: string): string {
  const start = src.indexOf(`win.webContents.on('${event}'`)
  expect(start, `listener ${event}`).toBeGreaterThan(-1)
  const next = src.indexOf('win.webContents.on(', start + 1)
  return src.slice(start, next === -1 ? undefined : next)
}

describe('isPageLoadNavigation (BUG-288 / T1182)', () => {
  it('a new page in the main frame (View→Reload) is a page load', () => {
    expect(isPageLoadNavigation({ isMainFrame: true, isSameDocument: false })).toBe(true)
  })

  it('the 2026-12-27 sequence: two iframe loads (PDF preview) after the first load are not', () => {
    const seen = [
      { isMainFrame: false, isSameDocument: false },
      { isMainFrame: false, isSameDocument: false },
    ]
    expect(seen.map(isPageLoadNavigation)).toEqual([false, false])
  })

  it('a same-document navigation of the main frame (hash, pushState) keeps the page', () => {
    expect(isPageLoadNavigation({ isMainFrame: true, isSameDocument: true })).toBe(false)
  })

  it('unknown shapes never hold', () => {
    expect(isPageLoadNavigation(null)).toBe(false)
    expect(isPageLoadNavigation(undefined)).toBe(false)
    expect(isPageLoadNavigation({})).toBe(false)
    expect(isPageLoadNavigation({ isMainFrame: 'true', isSameDocument: false })).toBe(false)
    expect(isPageLoadNavigation({ isMainFrame: true })).toBe(false)
  })
})

describe('main.ts: where the reload hold starts and ends (BUG-288 / T1182)', () => {
  it('did-start-loading (fires for iframes too) only logs: it never holds creates', () => {
    const body = listener('did-start-loading')
    expect(body).toContain('[startup] did-start-loading')
    expect(body).not.toMatch(/holdCreates\(/)
    expect(body).not.toMatch(/reloadHold\s*=\s*true/)
  })

  it('the hold starts in did-start-navigation, gated by isPageLoadNavigation(details)', () => {
    const body = listener('did-start-navigation')
    const gate = body.indexOf('isPageLoadNavigation(details)')
    expect(gate).toBeGreaterThan(-1)
    expect(gate).toBeLessThan(body.indexOf("ptyManager.holdCreates('reload: probing"))
    // the only place in main.ts that starts the reload hold
    expect(src.match(/holdCreates\('reload: probing/g)).toHaveLength(1)
    // T1185: the hold's state lives in electron/reload-recovery-hold.ts; main.ts tells it here, and only here
    expect(src.match(/reloadHold\.noteHeld\(\)/g)).toHaveLength(1)
    expect(body.indexOf('reloadHold.noteHeld()')).toBeGreaterThan(body.indexOf("ptyManager.holdCreates('reload: probing"))
  })

  it('a main-frame load failure ends it (did-fail-load; did-fail-provisional-load comes with it for a committed error page); an iframe failure does not', () => {
    const release = src.slice(src.indexOf('const releaseFailedReload'), src.indexOf("win.webContents.on('dom-ready'"))
    // T1185: the main-frame / pending-Recovery decision moved to takeFailedRelease (checked below and in
    // reload-recovery-hold.test.ts); main.ts releases only on its answer
    expect(release).toContain("if (reloadHold.takeFailedRelease(isMainFrame)) ptyManager?.releaseCreates('reload failed to load')")
    expect(listener('did-fail-load')).toMatch(/releaseFailedReload\(isMainFrame\)/)
    expect(listener('did-fail-provisional-load')).toMatch(/releaseFailedReload\(isMainFrame\)/)
  })

  it('takeFailedRelease: an iframe failure or a pending Recovery prompt never ends the hold; a main-frame failure does, once', () => {
    let pending = false
    const hold = createReloadRecoveryHold({ hasPendingRecovery: () => pending, isLoadingMainFrame: () => false })
    hold.noteHeld()
    expect(hold.takeFailedRelease(false)).toBe(false)
    pending = true
    expect(hold.takeFailedRelease(true)).toBe(false)
    pending = false
    expect(hold.takeFailedRelease(true)).toBe(true)
    expect(hold.takeFailedRelease(true)).toBe(false)
  })
})

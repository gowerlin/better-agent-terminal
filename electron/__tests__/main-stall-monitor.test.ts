// @vitest-environment node
/**
 * T1100 / BUG-273: `[main-stall]` — the main-process event-loop stall log (logging only).
 */
import { readFileSync } from 'fs'
import { join } from 'path'
import { describe, expect, it, vi } from 'vitest'
import {
  MAIN_STALL_CHECK_INTERVAL_MS,
  MAIN_STALL_THRESHOLD_MS,
  formatMainStall,
  startMainStallMonitor,
} from '../main-stall-monitor'

/** A fake monotonic clock and a manually fired interval timer. */
function harness() {
  let clock = 1_000
  let tick: (() => void) | null = null
  const unref = vi.fn()
  const clearInterval = vi.fn()
  const setInterval = vi.fn((fn: () => void, _ms: number) => { tick = fn; return { unref } })
  const warn = vi.fn()
  const monitor = startMainStallMonitor({ warn, now: () => clock, setInterval, clearInterval })
  /** The clock moves `ms`, then the timer fires once. */
  const fireAfter = (ms: number) => { clock += ms; tick!() }
  return { monitor, warn, unref, setInterval, clearInterval, fireAfter }
}

describe('startMainStallMonitor', () => {
  it('ticks every 1 s with an unref\'d timer; threshold constant is 2 s', () => {
    const h = harness()
    expect(MAIN_STALL_CHECK_INTERVAL_MS).toBe(1_000)
    expect(MAIN_STALL_THRESHOLD_MS).toBe(2_000)
    expect(h.setInterval).toHaveBeenCalledWith(expect.any(Function), MAIN_STALL_CHECK_INTERVAL_MS)
    expect(h.unref).toHaveBeenCalledTimes(1)
  })

  it('on-time and slightly late ticks are not logged (below the threshold)', () => {
    const h = harness()
    h.fireAfter(1_000)
    h.fireAfter(1_050)
    h.fireAfter(2_999) // 1999 ms late
    expect(h.warn).not.toHaveBeenCalled()
  })

  it('a tick ≥ 2 s late logs one `[main-stall] ~<ms>ms` line with the gap', () => {
    const h = harness()
    h.fireAfter(1_000)
    h.fireAfter(14_600) // the event loop was blocked ~13.6 s
    expect(h.warn).toHaveBeenCalledTimes(1)
    expect(h.warn).toHaveBeenCalledWith('[main-stall] ~13600ms (timer gap 14600ms, expected 1000ms)')
    h.fireAfter(1_000) // back to normal: measured from the late tick, not from the start
    expect(h.warn).toHaveBeenCalledTimes(1)
  })

  it('exactly at the threshold is logged', () => {
    const h = harness()
    h.fireAfter(3_000)
    expect(h.warn).toHaveBeenCalledWith(formatMainStall(3_000))
  })

  it('stop() clears the timer once; a late callback after stop logs nothing', () => {
    const h = harness()
    h.monitor.stop()
    h.monitor.stop()
    expect(h.clearInterval).toHaveBeenCalledTimes(1)
    h.fireAfter(60_000)
    expect(h.warn).not.toHaveBeenCalled()
  })

  it('a throwing log sink never throws into the timer', () => {
    const h = harness()
    h.warn.mockImplementation(() => { throw new Error('disk full') })
    expect(() => h.fireAfter(5_000)).not.toThrow()
  })

  it('the default clock is monotonic (not Date.now)', () => {
    vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval', 'Date'] })
    try {
      const warn = vi.fn()
      const monitor = startMainStallMonitor({ warn })
      vi.setSystemTime(Date.now() + 60_000) // a wall-clock jump (NTP) is not a stall
      vi.advanceTimersByTime(MAIN_STALL_CHECK_INTERVAL_MS)
      expect(warn).not.toHaveBeenCalled()
      monitor.stop()
    } finally {
      vi.useRealTimers()
    }
  })
})

describe('main.ts wiring (source guard)', () => {
  const source = readFileSync(join(__dirname, '..', 'main.ts'), 'utf-8')
  const ready = source.indexOf('app.whenReady().then(')

  it('started once, inside app.whenReady, logging through logger.warn', () => {
    const calls = source.split('startMainStallMonitor(').length - 1
    expect(calls).toBe(1)
    expect(ready).toBeGreaterThan(0)
    expect(source.indexOf('startMainStallMonitor({ warn: message => logger.warn(message) })')).toBeGreaterThan(ready)
  })

  it('the module has no electron import and reads nothing at import time', () => {
    const mod = readFileSync(join(__dirname, '..', 'main-stall-monitor.ts'), 'utf-8')
    expect(mod).not.toMatch(/from 'electron'/)
    expect(mod).not.toMatch(/getPath\(/)
    expect(mod).not.toMatch(/Date\.now/)
  })
})

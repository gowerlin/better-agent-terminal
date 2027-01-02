/**
 * T1100 / BUG-273: `[renderer-longtask]` — renderer long-task log (logging only, rate limited).
 */
import { readFileSync } from 'fs'
import { join } from 'path'
import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  LONG_TASK_LOG_THRESHOLD_MS,
  LONG_TASK_LOG_WINDOW_MS,
  createLongTaskLogger,
  formatLongTask,
  installLongTaskLog,
} from '../long-task-log'

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

describe('createLongTaskLogger', () => {
  it('constants: threshold 1 s, one line per 1 s window', () => {
    expect(LONG_TASK_LOG_THRESHOLD_MS).toBe(1_000)
    expect(LONG_TASK_LOG_WINDOW_MS).toBe(1_000)
  })

  it('tasks below the threshold are not logged', () => {
    vi.useFakeTimers()
    const log = vi.fn()
    const l = createLongTaskLogger({ log })
    l.record(51)
    l.record(999)
    l.record(Number.NaN)
    vi.advanceTimersByTime(5_000)
    expect(log).not.toHaveBeenCalled()
  })

  it('one long task → one line after the window', () => {
    vi.useFakeTimers()
    const log = vi.fn()
    const l = createLongTaskLogger({ log })
    l.record(1_234.4)
    expect(log).not.toHaveBeenCalled()
    vi.advanceTimersByTime(LONG_TASK_LOG_WINDOW_MS)
    expect(log.mock.calls).toEqual([['[renderer-longtask] ~1234ms']])
  })

  it('tasks within one window are merged into one line (rate limit)', () => {
    vi.useFakeTimers()
    const log = vi.fn()
    const l = createLongTaskLogger({ log })
    for (let i = 0; i < 50; i++) l.record(1_000 + i) // a flood within the window
    vi.advanceTimersByTime(LONG_TASK_LOG_WINDOW_MS)
    expect(log).toHaveBeenCalledTimes(1)
    expect(log.mock.calls[0][0]).toBe(formatLongTask(1_049, 50, 50 * 1_000 + (49 * 50) / 2))
    expect(log.mock.calls[0][0]).toMatch(/^\[renderer-longtask\] ~1049ms \(50 tasks, ~51225ms total within 1000ms\)$/)
    l.record(2_000) // the next window gets its own line
    vi.advanceTimersByTime(LONG_TASK_LOG_WINDOW_MS)
    expect(log).toHaveBeenCalledTimes(2)
    expect(log.mock.calls[1][0]).toBe('[renderer-longtask] ~2000ms')
  })

  it('flush() writes the pending line at once; a throwing sink never throws', () => {
    const log = vi.fn(() => { throw new Error('ipc gone') })
    const l = createLongTaskLogger({ log, setTimeout: () => undefined })
    l.record(3_000)
    expect(() => l.flush()).not.toThrow()
    expect(log).toHaveBeenCalledTimes(1)
    l.flush()
    expect(log).toHaveBeenCalledTimes(1)
  })
})

describe('installLongTaskLog', () => {
  it('no PerformanceObserver / no longtask support → no-op', () => {
    vi.stubGlobal('PerformanceObserver', undefined)
    expect(() => installLongTaskLog(vi.fn())()).not.toThrow()
    class NoLongTask { static supportedEntryTypes = ['mark']; observe() { throw new Error('unexpected') } disconnect() {} }
    vi.stubGlobal('PerformanceObserver', NoLongTask)
    expect(() => installLongTaskLog(vi.fn())()).not.toThrow()
  })

  it('observes `longtask` and logs only the durations', () => {
    vi.useFakeTimers()
    let callback: ((list: { getEntries(): Array<{ duration: number; name: string }> }) => void) | null = null
    const observe = vi.fn()
    const disconnect = vi.fn()
    class FakeObserver {
      static supportedEntryTypes = ['longtask']
      constructor(cb: typeof callback) { callback = cb }
      observe = observe
      disconnect = disconnect
    }
    vi.stubGlobal('PerformanceObserver', FakeObserver)
    const log = vi.fn()
    const stop = installLongTaskLog(log)
    expect(observe).toHaveBeenCalledWith({ type: 'longtask' })
    callback!({ getEntries: () => [{ duration: 1_500, name: 'self' }, { duration: 60, name: 'secret-frame' }] })
    vi.advanceTimersByTime(LONG_TASK_LOG_WINDOW_MS)
    expect(log.mock.calls).toEqual([['[renderer-longtask] ~1500ms']])
    stop()
    expect(disconnect).toHaveBeenCalledTimes(1)
  })
})

describe('main.tsx wiring (source guard)', () => {
  it('installed once at the renderer entry, through the main-process logger (dlog)', () => {
    const source = readFileSync(join(__dirname, '..', '..', 'main.tsx'), 'utf-8')
    expect(source.split('installLongTaskLog(').length - 1).toBe(1)
    // T1204: + the state context (second argument)
    expect(source).toContain('installLongTaskLog(message => dlog(message), () => {')
  })
})

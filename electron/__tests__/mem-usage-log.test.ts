// @vitest-environment node
/**
 * T1204: `[mem]` — the main-process memory trend log (every 6 h, numbers only, logging only).
 */
import { readFileSync } from 'fs'
import { join } from 'path'
import { describe, expect, it, vi } from 'vitest'
import {
  MEM_USAGE_LOG_INTERVAL_MS,
  formatMemUsage,
  memFailureReason,
  startMemUsageLog,
  type MemProcessMetric,
  type MemUsageLogDeps,
} from '../mem-usage-log'

const METRICS: MemProcessMetric[] = [
  { pid: 100, type: 'Browser', memory: { workingSetSize: 200 * 1024, privateBytes: 150 * 1024 } },
  { pid: 101, type: 'GPU', memory: { workingSetSize: 90 * 1024, privateBytes: 80 * 1024 } },
  { pid: 102, type: 'Tab', memory: { workingSetSize: 300 * 1024, privateBytes: 250 * 1024 } },
  { pid: 103, type: 'Tab', memory: { workingSetSize: 100 * 1024, privateBytes: 50 * 1024 } },
]

/** A manually fired interval timer + injected values. */
function harness(over: Partial<MemUsageLogDeps> = {}) {
  let tick: (() => void) | null = null
  const unref = vi.fn()
  const clearInterval = vi.fn()
  const setInterval = vi.fn((fn: () => void, _ms: number) => { tick = fn; return { unref } })
  const log = vi.fn()
  const mem = startMemUsageLog({
    log,
    getAppMetrics: () => METRICS,
    getWindowCount: () => 2,
    getTerminalCount: () => 14,
    platform: 'win32',
    pid: 100,
    uptimeSeconds: () => 6 * 3600 + 30,
    readHandleCount: async () => 1_840,
    setInterval,
    clearInterval,
    ...over,
  })
  return { mem, log, unref, setInterval, clearInterval, fire: () => tick!() }
}

const NUMBERS_ONLY = /^\[mem\] main( (ws|private|handles|fds)=\d+)* renderer( (ws|private|procs|windows|terminals)=\d+)*( uptime=\d+\.\dh)?$/

describe('startMemUsageLog', () => {
  it('every 6 h with an unref\'d timer; nothing at start', () => {
    expect(MEM_USAGE_LOG_INTERVAL_MS).toBe(6 * 60 * 60 * 1_000)
    const h = harness({ intervalMs: undefined })
    expect(h.setInterval).toHaveBeenCalledTimes(1)
    expect(h.setInterval.mock.calls[0][1]).toBe(MEM_USAGE_LOG_INTERVAL_MS)
    expect(h.unref).toHaveBeenCalledTimes(1)
    expect(h.log).not.toHaveBeenCalled()
  })

  it('the default timer is a real unref\'d interval (never keeps the process alive)', () => {
    vi.useFakeTimers()
    try {
      const log = vi.fn()
      const mem = startMemUsageLog({ log, getAppMetrics: () => METRICS, getWindowCount: () => 1, getTerminalCount: () => 0, platform: 'darwin', uptimeSeconds: () => 3600 })
      vi.advanceTimersByTime(MEM_USAGE_LOG_INTERVAL_MS - 1)
      expect(log).not.toHaveBeenCalled()
      mem.stop()
    } finally {
      vi.useRealTimers()
    }
  })

  it('Windows: one line with main / handles / renderer sum / windows / terminals / uptime, numbers only', async () => {
    const h = harness()
    h.fire()
    await h.mem.sample() // the tick's sample is still running → the same promise
    expect(h.log.mock.calls).toEqual([
      ['[mem] main ws=200 private=150 handles=1840 renderer ws=400 private=300 procs=2 windows=2 terminals=14 uptime=6.0h'],
    ])
    expect(h.log.mock.calls[0][0]).toMatch(NUMBERS_ONLY)
  })

  it('Linux writes fds=; macOS leaves the handle field out; no private bytes → left out', async () => {
    const noPrivate = METRICS.map(m => ({ ...m, memory: { workingSetSize: m.memory!.workingSetSize } }))
    const linux = harness({ platform: 'linux', readFdCount: () => 57, getAppMetrics: () => noPrivate })
    await linux.mem.sample()
    expect(linux.log.mock.calls[0][0]).toBe('[mem] main ws=200 fds=57 renderer ws=400 procs=2 windows=2 terminals=14 uptime=6.0h')
    const readHandleCount = vi.fn(async () => 1)
    const mac = harness({ platform: 'darwin', getAppMetrics: () => noPrivate, readHandleCount })
    await mac.mem.sample()
    expect(mac.log.mock.calls[0][0]).toBe('[mem] main ws=200 renderer ws=400 procs=2 windows=2 terminals=14 uptime=6.0h')
    expect(readHandleCount).not.toHaveBeenCalled()
    for (const h of [linux, mac]) expect(h.log.mock.calls[0][0]).toMatch(NUMBERS_ONLY)
  })

  it('a failed handle lookup: the line without handles + one reason line (code only, never the message)', async () => {
    const err = Object.assign(new Error('spawn C:\\Users\\demo\\secret ENOENT'), { code: 'ENOENT' })
    const h = harness({ readHandleCount: async () => { throw err } })
    await h.mem.sample()
    expect(h.log.mock.calls).toEqual([
      ['[mem] main ws=200 private=150 renderer ws=400 private=300 procs=2 windows=2 terminals=14 uptime=6.0h'],
      ['[mem] handles unavailable: ENOENT'],
    ])
    expect(JSON.stringify(h.log.mock.calls)).not.toContain('demo')
  })

  it('metrics throwing → one `[mem] unavailable:` line; counters throwing → the field is left out; never throws', async () => {
    const h = harness({ getAppMetrics: () => { throw new TypeError('gone') } })
    await expect(h.mem.sample()).resolves.toBeUndefined()
    expect(h.log.mock.calls).toEqual([['[mem] unavailable: TypeError']])
    const h2 = harness({ getWindowCount: () => { throw new Error('x') }, getTerminalCount: () => { throw new Error('y') } })
    await h2.mem.sample()
    expect(h2.log.mock.calls[0][0]).toBe('[mem] main ws=200 private=150 handles=1840 renderer ws=400 private=300 procs=2 uptime=6.0h')
    const h3 = harness({ log: () => { throw new Error('logger gone') } })
    expect(() => h3.fire()).not.toThrow()
    await expect(h3.mem.sample()).resolves.toBeUndefined()
  })

  it('a slow lookup is not started twice; stop() clears the timer and drops a line still being collected', async () => {
    let release: (n: number) => void = () => undefined
    const readHandleCount = vi.fn(() => new Promise<number>(resolve => { release = resolve }))
    const h = harness({ readHandleCount })
    h.fire()
    h.fire()
    expect(readHandleCount).toHaveBeenCalledTimes(1)
    h.mem.stop()
    expect(h.clearInterval).toHaveBeenCalledTimes(1)
    release(10)
    await h.mem.sample()
    expect(h.log).not.toHaveBeenCalled()
    h.mem.stop()
    expect(h.clearInterval).toHaveBeenCalledTimes(1)
  })
})

describe('formatMemUsage / memFailureReason', () => {
  it('invalid numbers are left out', () => {
    expect(formatMemUsage({ mainWsKb: Number.NaN, handles: -1, terminals: 3, uptimeHours: 0.25 })).toBe('[mem] main renderer terminals=3 uptime=0.3h')
  })

  it('reason = code / exit code / name, else unknown', () => {
    expect(memFailureReason(Object.assign(new Error('a path'), { code: 'ETIMEDOUT' }))).toBe('ETIMEDOUT')
    expect(memFailureReason(Object.assign(new Error('a path'), { code: 1 }))).toBe('exit 1')
    expect(memFailureReason(new RangeError('a path'))).toBe('RangeError')
    expect(memFailureReason('C:\\Users\\demo')).toBe('unknown')
    expect(memFailureReason(Object.assign(new Error('x'), { code: 'has a space /path' }))).toBe('Error')
  })
})

describe('main.ts wiring (source guard)', () => {
  const source = readFileSync(join(__dirname, '..', 'main.ts'), 'utf-8')
  const ready = source.indexOf('app.whenReady().then(')

  it('started once, inside app.whenReady, through logger.log', () => {
    expect(source.split('startMemUsageLog(').length - 1).toBe(1)
    expect(ready).toBeGreaterThan(0)
    const at = source.indexOf('startMemUsageLog({')
    expect(at).toBeGreaterThan(ready)
    expect(source.slice(at, at + 400)).toContain('log: message => logger.log(message)')
  })

  it('the headless server does not start it; the module has no electron import and reads nothing at import time', () => {
    for (const f of [join(__dirname, '..', 'remote', 'headless-entry.ts'), join(__dirname, '..', '..', 'scripts', 'bat-server.mjs')]) {
      expect(readFileSync(f, 'utf-8')).not.toContain('mem-usage-log')
    }
    const mod = readFileSync(join(__dirname, '..', 'mem-usage-log.ts'), 'utf-8')
    expect(mod).not.toMatch(/from 'electron'/)
    expect(mod).not.toMatch(/getPath\(/)
    expect(mod).not.toMatch(/uncaughtException/)
  })

  it('app-paths-bootstrap import allow-list unchanged (no mem-usage-log there)', () => {
    const boot = readFileSync(join(__dirname, '..', 'app-paths-bootstrap.ts'), 'utf-8')
    expect(boot).not.toContain('mem-usage-log')
  })
})

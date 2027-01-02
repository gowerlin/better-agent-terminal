/**
 * T1204: main-process memory trend log. Logging only — nothing here changes what BAT does.
 *
 * Every `MEM_USAGE_LOG_INTERVAL_MS` (6 h; the first line also comes 6 h after start, never at start) one line:
 *
 *   [mem] main ws=<MB> private=<MB> handles=<n> renderer ws=<MB> private=<MB> procs=<n> windows=<n> terminals=<n> uptime=<h>h
 *
 *   - `main` = the Browser process of `app.getAppMetrics()`: working set / private bytes in MB (private bytes
 *     is Windows-only in Electron; left out elsewhere);
 *   - `handles=` Windows handle count of the main process (`Get-Process -Id <pid>`, one short child process
 *     per line); Linux writes `fds=` (entries of `/proc/self/fd`) instead; macOS leaves it out;
 *   - `renderer` = every `Tab` process of `app.getAppMetrics()` summed, `procs=` how many;
 *   - `windows=` local BrowserWindows (main + detached), `terminals=` running PTYs, `uptime=` process hours.
 *
 * 🔴 Only numbers after the labels: no path, title, name or content. A value that cannot be read is left out;
 * a failed handle / fd lookup adds one `[mem] handles unavailable: <reason>` line, and a failed line one
 * `[mem] unavailable: <reason>` line (reason = error code / name, never the message, which can carry paths).
 * Nothing throws into the timer.
 *
 * The timer is `unref`'d (never keeps the process alive). No electron import, nothing read at import time
 * (CLAUDE.md Logging rule ②); `main.ts` only starts it from `app.whenReady`. 🔴 Local main process only: the
 * headless bat-server does not start it.
 */
import { execFile } from 'child_process'
import { readdirSync } from 'fs'
import { join } from 'path'

/** How often a `[mem]` line is written (and how long after start the first one comes). */
export const MEM_USAGE_LOG_INTERVAL_MS = 6 * 60 * 60 * 1_000
/** Limit for the Windows handle count lookup. */
export const MEM_HANDLE_LOOKUP_TIMEOUT_MS = 30_000

/** The part of Electron's `ProcessMetric` this module reads (memory values in KB). */
export interface MemProcessMetric {
  pid?: number
  type?: string
  memory?: { workingSetSize?: number; privateBytes?: number }
}

export interface MemUsageSample {
  mainWsKb?: number | null
  mainPrivateKb?: number | null
  handles?: number | null
  fds?: number | null
  rendererWsKb?: number | null
  rendererPrivateKb?: number | null
  rendererProcs?: number | null
  windows?: number | null
  terminals?: number | null
  uptimeHours?: number | null
}

export interface MemUsageLogDeps {
  /** Where the `[mem]` lines go (main.ts: `logger.log`). */
  log(message: string): void
  /** `app.getAppMetrics()`. */
  getAppMetrics(): readonly MemProcessMetric[]
  getWindowCount(): number
  getTerminalCount(): number
  /** Default `process.platform`. */
  platform?: NodeJS.Platform
  /** Default `process.pid`. */
  pid?: number
  /** Seconds since the process started. Default `process.uptime()`. */
  uptimeSeconds?: () => number
  /** Windows handle count of `pid`. Default: `Get-Process` via PowerShell (`readWindowsHandleCount`). */
  readHandleCount?: (pid: number) => Promise<number>
  /** Linux open descriptors of this process. Default: entries of `/proc/self/fd`. */
  readFdCount?: () => number
  /** Test seams. */
  setInterval?: (fn: () => void, ms: number) => { unref?: () => unknown }
  clearInterval?: (handle: unknown) => void
  intervalMs?: number
}

export interface MemUsageLog {
  /** Write one line now (tests / docs); resolves when it was written. */
  sample(): Promise<void>
  stop(): void
}

const isNum = (n: unknown): n is number => typeof n === 'number' && Number.isFinite(n) && n >= 0
const mb = (kb: number) => Math.round(kb / 1024)

/** The `[mem]` line; a field that is missing / not a valid number is left out (exported for tests / docs). */
export function formatMemUsage(s: MemUsageSample): string {
  const parts: string[] = ['[mem]', 'main']
  if (isNum(s.mainWsKb)) parts.push(`ws=${mb(s.mainWsKb)}`)
  if (isNum(s.mainPrivateKb)) parts.push(`private=${mb(s.mainPrivateKb)}`)
  if (isNum(s.handles)) parts.push(`handles=${Math.round(s.handles)}`)
  if (isNum(s.fds)) parts.push(`fds=${Math.round(s.fds)}`)
  parts.push('renderer')
  if (isNum(s.rendererWsKb)) parts.push(`ws=${mb(s.rendererWsKb)}`)
  if (isNum(s.rendererPrivateKb)) parts.push(`private=${mb(s.rendererPrivateKb)}`)
  if (isNum(s.rendererProcs)) parts.push(`procs=${Math.round(s.rendererProcs)}`)
  if (isNum(s.windows)) parts.push(`windows=${Math.round(s.windows)}`)
  if (isNum(s.terminals)) parts.push(`terminals=${Math.round(s.terminals)}`)
  if (isNum(s.uptimeHours)) parts.push(`uptime=${s.uptimeHours.toFixed(1)}h`)
  return parts.join(' ')
}

/** A short reason for a failure: the error's code or name, never its message (can carry paths). */
export function memFailureReason(err: unknown): string {
  if (err && typeof err === 'object') {
    const { code, name } = err as { code?: unknown; name?: unknown }
    if (typeof code === 'string' && /^[A-Za-z0-9_-]{1,40}$/.test(code)) return code
    if (typeof code === 'number' && Number.isFinite(code)) return `exit ${code}`
    if (typeof name === 'string' && /^[A-Za-z0-9_-]{1,40}$/.test(name)) return name
  }
  return 'unknown'
}

/** Windows: handle count of `pid` via `Get-Process` (execFile, array args, timeout; `pid` is an integer). */
export function readWindowsHandleCount(pid: number): Promise<number> {
  return new Promise((resolve, reject) => {
    if (!Number.isInteger(pid) || pid <= 0) {
      reject(Object.assign(new Error('invalid pid'), { code: 'INVALID_PID' }))
      return
    }
    const root = process.env.SystemRoot || process.env.windir || 'C:\\Windows'
    const exe = join(root, 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe')
    execFile(
      exe,
      ['-NoLogo', '-NoProfile', '-NonInteractive', '-Command', `(Get-Process -Id ${pid}).HandleCount`],
      { timeout: MEM_HANDLE_LOOKUP_TIMEOUT_MS, windowsHide: true },
      (err, stdout) => {
        if (err) {
          reject(err)
          return
        }
        const n = Number.parseInt(String(stdout).trim(), 10)
        if (Number.isInteger(n) && n >= 0) resolve(n)
        else reject(Object.assign(new Error('unparsable'), { code: 'UNPARSABLE' }))
      },
    )
  })
}

function sumMemory(metrics: readonly MemProcessMetric[], key: 'workingSetSize' | 'privateBytes'): number | null {
  let total = 0
  let any = false
  for (const m of metrics) {
    const v = m.memory?.[key]
    if (isNum(v)) {
      total += v
      any = true
    }
  }
  return any ? total : null
}

export function startMemUsageLog(deps: MemUsageLogDeps): MemUsageLog {
  const platform = deps.platform ?? process.platform
  const pid = deps.pid ?? process.pid
  const uptimeSeconds = deps.uptimeSeconds ?? (() => process.uptime())
  const readHandleCount = deps.readHandleCount ?? readWindowsHandleCount
  const readFdCount = deps.readFdCount ?? (() => readdirSync('/proc/self/fd').length)
  const setTimer = deps.setInterval ?? ((fn: () => void, ms: number) => setInterval(fn, ms))
  const clearTimer = deps.clearInterval ?? ((handle: unknown) => clearInterval(handle as ReturnType<typeof setInterval>))
  const intervalMs = deps.intervalMs ?? MEM_USAGE_LOG_INTERVAL_MS

  const write = (message: string) => {
    try { deps.log(message) } catch { /* logging must never throw into the timer */ }
  }

  let stopped = false
  let running: Promise<void> | null = null

  const collect = async (): Promise<void> => {
    try {
      const metrics = deps.getAppMetrics() ?? []
      const main = metrics.find(m => m.type === 'Browser') ?? metrics.find(m => m.pid === pid)
      const renderers = metrics.filter(m => m.type === 'Tab')
      const sample: MemUsageSample = {
        mainWsKb: main?.memory?.workingSetSize ?? null,
        mainPrivateKb: main?.memory?.privateBytes ?? null,
        rendererWsKb: sumMemory(renderers, 'workingSetSize'),
        rendererPrivateKb: sumMemory(renderers, 'privateBytes'),
        rendererProcs: renderers.length,
      }
      try { sample.windows = deps.getWindowCount() } catch { sample.windows = null }
      try { sample.terminals = deps.getTerminalCount() } catch { sample.terminals = null }
      try { sample.uptimeHours = uptimeSeconds() / 3600 } catch { sample.uptimeHours = null }
      let handleFailure: string | null = null
      if (platform === 'win32') {
        try { sample.handles = await readHandleCount(pid) } catch (err) { handleFailure = memFailureReason(err) }
      } else if (platform === 'linux') {
        try { sample.fds = readFdCount() } catch (err) { handleFailure = memFailureReason(err) }
      }
      if (stopped) return
      write(formatMemUsage(sample))
      if (handleFailure) write(`[mem] handles unavailable: ${handleFailure}`)
    } catch (err) {
      if (!stopped) write(`[mem] unavailable: ${memFailureReason(err)}`)
    }
  }

  const sample = (): Promise<void> => {
    // A lookup still running (slow PowerShell) is not started twice
    if (running) return running
    running = collect().finally(() => { running = null })
    return running
  }

  const handle = setTimer(() => {
    if (stopped) return
    void sample()
  }, intervalMs)
  try { handle.unref?.() } catch { /* ignore */ }

  return {
    sample,
    stop() {
      if (stopped) return
      stopped = true
      clearTimer(handle)
    },
  }
}

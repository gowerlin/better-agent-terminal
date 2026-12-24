// @vitest-environment node
/**
 * T1180: the `[startup] Debug logging started` line carries `version=<app version>`. logger.ts
 * does not import electron: app-paths-bootstrap passes `app.getVersion()` to `logger.init`.
 */
import * as fs from 'fs'
import * as os from 'os'
import * as path from 'path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

type LoggerModule = typeof import('../logger')

let userData: string
let mod: LoggerModule

function startupLines(): string[] {
  const dir = path.join(userData, 'Logs')
  const files = fs.existsSync(dir) ? fs.readdirSync(dir).filter(n => n.startsWith('debug-') && n.endsWith('.log')) : []
  expect(files).toHaveLength(1)
  return fs.readFileSync(path.join(dir, files[0]), 'utf-8').split(/\r?\n/).filter(l => l.includes('[startup] Debug logging started'))
}

beforeEach(async () => {
  vi.resetModules()
  userData = fs.mkdtempSync(path.join(os.tmpdir(), 'bat-t1180-logger-'))
  for (const m of ['error', 'warn', 'log', 'info'] as const) vi.spyOn(console, m).mockImplementation(() => {})
  mod = await import('../logger')
})

afterEach(() => {
  mod.logger.mirrorConsoleErrors(false)
  vi.restoreAllMocks()
  fs.rmSync(userData, { recursive: true, force: true })
})

describe('T1180 — startup line carries the app version', () => {
  it('writes version= between PID and argv, once', () => {
    mod.logger.init(userData, { loggingEnabled: true, logLevel: 'debug' }, '0.8.5-pre.4')
    mod.logger.init(userData, { loggingEnabled: true, logLevel: 'debug' })
    const lines = startupLines()
    expect(lines).toHaveLength(1)
    expect(lines[0]).toContain('[startup] Debug logging started.')
    expect(lines[0]).toMatch(/PID=\d+ version=0\.8\.5-pre\.4 argv=/)
  })

  it('without a version the line says version=unknown', () => {
    mod.logger.init(userData, { loggingEnabled: true, logLevel: 'debug' })
    expect(startupLines()[0]).toMatch(/PID=\d+ version=unknown argv=/)
  })

  it('a version given to an init that could not open the log directory is used by the next init', () => {
    const blocker = path.join(userData, 'not-a-dir')
    fs.writeFileSync(blocker, '')
    mod.logger.init(blocker, { loggingEnabled: true, logLevel: 'debug' }, '1.2.3')
    mod.logger.init(userData, { loggingEnabled: true, logLevel: 'debug' })
    expect(startupLines()[0]).toMatch(/version=1\.2\.3 argv=/)
  })

  it('logger.ts still imports no electron; the bootstrap passes app.getVersion()', () => {
    const logger = fs.readFileSync(path.join(__dirname, '..', 'logger.ts'), 'utf-8')
    expect(logger).not.toMatch(/from ['"]electron['"]/)
    const bootstrap = fs.readFileSync(path.join(__dirname, '..', 'app-paths-bootstrap.ts'), 'utf-8')
    expect(bootstrap).toContain('logger.init(resolvedUserData, logger.readSettings(resolvedUserData), app.getVersion())')
  })
})

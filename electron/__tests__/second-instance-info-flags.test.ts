// @vitest-environment node
/**
 * T1142: `BetterAgentTerminal.exe --version` reaches the running BAT as `second-instance` argv (single-instance
 * lock); the running BAT opens no window and does not focus one for an informational flag. The installer /
 * uninstaller quit requests (T0823 / T0860) and every other second instance are unchanged.
 * main.ts imports electron, so `secondInstanceInfoFlag` is evaluated from its source (transpiled with esbuild)
 * and the handler order is checked as a source guard, like second-instance-startup.test.ts.
 */
import * as fs from 'fs'
import * as path from 'path'
import { transformSync } from 'esbuild'
import { describe, expect, it } from 'vitest'

const main = fs.readFileSync(path.resolve(__dirname, '..', 'main.ts'), 'utf8')
const HANDLER = "app.on('second-instance', async (_event, argv) => {"
const LOG_LINE = 'logger.log(`[startup] second-instance: informational flag ${infoFlag}, no window opened`)'

function loadInfoFlag(): (argv: readonly string[]) => string | null {
  const start = main.indexOf('function secondInstanceInfoFlag(')
  expect(start).toBeGreaterThan(0)
  const end = main.indexOf('\n}\n', start) + 2
  const js = transformSync(main.slice(start, end), { loader: 'ts' }).code
  return new Function(`${js}\nreturn secondInstanceInfoFlag`)() as (argv: readonly string[]) => string | null
}

/** The whenReady `second-instance` handler's code lines, comments and blank lines removed. */
function handlerCode(): string[] {
  const start = main.indexOf(HANDLER)
  expect(start).toBeGreaterThan(0)
  return main
    .slice(start + HANDLER.length, start + 4000)
    .split('\n')
    .map(line => line.trim())
    .filter(line => line && !line.startsWith('//'))
}

describe('T1142: secondInstanceInfoFlag', () => {
  const infoFlag = loadInfoFlag()
  const EXE = 'C:/Program Files/BetterAgentTerminal/BetterAgentTerminal.exe'

  it.each(['--version', '-v', '--help', '-h'])('%s is an informational flag', flag => {
    expect(infoFlag([EXE, flag])).toBe(flag)
    expect(infoFlag([EXE, '--runtime=e2e-x', flag])).toBe(flag)
  })

  it.each([
    [[EXE]],
    [[EXE, '--profile=abc']],
    [[EXE, '--profile=--version']],
    [[EXE, '--installer-quit-request']],
    [[EXE, '--uninstall-quit-request']],
    [[EXE, '--versions']],
    [[EXE, '--version=1']],
    [[EXE, '--v=1']],
    [[EXE, '-V']],
    [[EXE, 'C:/work/README.md']],
  ])('%j opens a window as before', argv => {
    expect(infoFlag(argv)).toBeNull()
  })
})

describe('T1142: second-instance handler order', () => {
  it('quit requests return first (unchanged), then the informational flag returns before any window code', () => {
    const code = handlerCode()
    expect(code.slice(0, 7)).toEqual([
      'if (isInstallerQuitRequest(argv)) return',
      "if (isUninstallQuitRequest(argv)) return // T0860: the uninstaller's request, same listener",
      'const infoFlag = secondInstanceInfoFlag(argv)',
      'if (infoFlag) {',
      LOG_LINE,
      'return',
      '}',
    ])
    expect(code[7]).toBe("const profileArg2 = argv.find(a => a.startsWith('--profile='))")
  })

  it('the log line names only the flag, never argv', () => {
    expect(LOG_LINE).not.toMatch(/argv/)
    expect(main.split('secondInstanceInfoFlag(argv)').length - 1).toBe(1)
  })

  it('the load-time installer-quit listener is unchanged (T0823 / T0860)', () => {
    expect(main).toContain(
      "app.on('second-instance', (_event, argv) => {\n" +
        '  if (isInstallerQuitRequest(argv)) installerQuit.request()\n' +
        "  else if (isUninstallQuitRequest(argv)) installerQuit.request('uninstall') // T0860: a real uninstall stops the server\n" +
        '})',
    )
  })

  it('without an informational flag the handler still opens a profile window or a new window', () => {
    const start = main.indexOf(HANDLER)
    const body = main.slice(start, main.indexOf('installerQuit.markReady()', start))
    expect(body).toContain('bringWindowToFront(windowMap.get(openWin.id)!)')
    expect(body.split('createWindow(entry.id').length - 1).toBe(3)
  })
})

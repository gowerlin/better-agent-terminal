// @vitest-environment node
/**
 * T0485: the macOS GUI-launch PATH fix, moved from main.ts into early-path-fix.ts
 * (called by app-paths-bootstrap). Same rules as before: darwin only — login shell
 * PATH, otherwise prepend common node locations + the newest nvm version; Linux and
 * Windows are left alone.
 *
 * T1096: the login shell prints PATH between a random marker (rules aligned with the
 * headless server, T0755): only the last marker pair counts, only absolute entries are
 * kept, a newline / NUL rejects the value, nothing usable → the fallback.
 */
import { describe, expect, it, vi } from 'vitest'
import {
  buildGuiLaunchPathCommand,
  extractGuiLaunchPathValue,
  makeGuiLaunchPathMarker,
  parseGuiLaunchPath,
  resolveGuiLaunchPath,
  type GuiLaunchPathDeps,
} from '../early-path-fix'

const M = '__BAT_GUI_PATH_test_0123456789abcdef01234567__'
const FALLBACK_HEAD = '/opt/homebrew/bin:/usr/local/bin:/Users/u/.volta/bin'

/** What the login shell would print: `\n<M><value><M>\n`, with optional rc output around it. */
function marked(value: string, before = '', after = ''): string {
  return `${before}\n${M}${value}${M}\n${after}`
}

function deps(overrides: Partial<GuiLaunchPathDeps> = {}): GuiLaunchPathDeps & {
  execFileSync: ReturnType<typeof vi.fn>
  readdirSync: ReturnType<typeof vi.fn>
} {
  return {
    platform: 'darwin',
    env: { SHELL: '/bin/zsh', HOME: '/Users/u', PATH: '/usr/bin:/bin' },
    execFileSync: vi.fn(() => marked('/opt/homebrew/bin:/usr/bin:/bin')),
    readdirSync: vi.fn(() => []),
    makeMarker: () => M,
    ...overrides,
  } as never
}

function withOutput(stdout: string) {
  return deps({ execFileSync: vi.fn(() => stdout) })
}

describe('resolveGuiLaunchPath — darwin', () => {
  it('uses the login shell PATH, printed between the marker', () => {
    const d = deps()
    expect(resolveGuiLaunchPath(d)).toEqual({ path: '/opt/homebrew/bin:/usr/bin:/bin', source: 'login-shell' })
    expect(d.execFileSync).toHaveBeenCalledWith(
      '/bin/zsh',
      ['-l', '-c', `printf '\\n%s%s%s\\n' '${M}' "$PATH" '${M}'`],
      { timeout: 3000, encoding: 'utf8', windowsHide: true },
    )
  })

  it('defaults to /bin/zsh and uses `(string join : $PATH)` without -n for fish', () => {
    const noShell = deps({ env: { HOME: '/Users/u' } })
    resolveGuiLaunchPath(noShell)
    expect(noShell.execFileSync.mock.calls[0][0]).toBe('/bin/zsh')

    for (const shell of ['/opt/homebrew/bin/fish', 'fish']) {
      const fish = deps({ env: { SHELL: shell, HOME: '/Users/u' } })
      resolveGuiLaunchPath(fish)
      const args = fish.execFileSync.mock.calls[0][1] as string[]
      expect(args).toEqual(['-l', '-c', `printf '\\n%s%s%s\\n' '${M}' (string join : $PATH) '${M}'`])
      expect(args[2]).not.toMatch(/string join -n|--no-empty/)
    }
  })

  it('banners before and after the marker are ignored', () => {
    const d = withOutput(marked('/opt/homebrew/bin:/usr/bin', 'Welcome to fish\nLast login: today\n', 'bye from .zlogin\n'))
    expect(resolveGuiLaunchPath(d)).toEqual({ path: '/opt/homebrew/bin:/usr/bin', source: 'login-shell' })
  })

  it('a forged marker earlier in the output does not count: only the last pair', () => {
    const forged = `${M}/evil/bin${M}\n`
    const d = withOutput(marked('/opt/homebrew/bin:/usr/bin', forged))
    expect(resolveGuiLaunchPath(d)).toEqual({ path: '/opt/homebrew/bin:/usr/bin', source: 'login-shell' })
  })

  it('empty entries, `.` and `~/bin` are dropped, the other entries kept (and deduplicated)', () => {
    const d = withOutput(marked('.:/opt/homebrew/bin::~/bin:/usr/bin:/opt/homebrew/bin:bin'))
    expect(resolveGuiLaunchPath(d)).toEqual({ path: '/opt/homebrew/bin:/usr/bin', source: 'login-shell' })
  })

  it('a trailing `:` (export PATH=$PATH:) does not reject the PATH', () => {
    const d = withOutput(marked('/opt/homebrew/bin:/usr/bin:'))
    expect(resolveGuiLaunchPath(d)).toEqual({ path: '/opt/homebrew/bin:/usr/bin', source: 'login-shell' })
  })

  it('spaces and non-ASCII characters inside entries are kept', () => {
    const d = withOutput(marked('/Users/u/My Tools/bin:/Users/u/工具/bin:/usr/bin'))
    expect(resolveGuiLaunchPath(d)).toEqual({ path: '/Users/u/My Tools/bin:/Users/u/工具/bin:/usr/bin', source: 'login-shell' })
  })

  it('no absolute entry at all → the fallback (T1096 behaviour change: was the raw value)', () => {
    const d = withOutput(marked('.:~/bin::'))
    expect(resolveGuiLaunchPath(d)).toEqual({ path: `${FALLBACK_HEAD}:/usr/bin:/bin`, source: 'fallback', reason: 'no-absolute-entries' })
  })

  it('an empty PATH between the markers → the fallback', () => {
    expect(resolveGuiLaunchPath(withOutput(marked('')))).toMatchObject({ source: 'fallback', reason: 'no-absolute-entries' })
  })

  it.each([
    ['newline', '/opt/homebrew/bin\n:/usr/bin'],
    ['CR', '/opt/homebrew/bin\r:/usr/bin'],
    ['NUL', '/opt/homebrew/bin\0:/usr/bin'],
  ])('a %s inside the marked value rejects the whole value → the fallback', (_name, value) => {
    expect(resolveGuiLaunchPath(withOutput(marked(value)))).toEqual({
      path: `${FALLBACK_HEAD}:/usr/bin:/bin`,
      source: 'fallback',
      reason: 'invalid-chars',
    })
  })

  it('no marker in the output (banner only, or empty) → the fallback (T1096: was "PATH unchanged" for empty)', () => {
    expect(resolveGuiLaunchPath(withOutput('/opt/homebrew/bin:/usr/bin\n'))).toMatchObject({ source: 'fallback', reason: 'no-marker' })
    expect(resolveGuiLaunchPath(withOutput('  \n'))).toMatchObject({ source: 'fallback', reason: 'no-marker' })
    expect(resolveGuiLaunchPath(withOutput(`only one ${M}/usr/bin\n`))).toMatchObject({ source: 'fallback', reason: 'no-marker' })
  })

  it('login shell failure prepends homebrew / usr-local / volta and the newest nvm version', () => {
    const d = deps({
      execFileSync: vi.fn(() => { throw new Error('timeout') }),
      readdirSync: vi.fn(() => ['v18.20.1', 'v20.9.0', 'v20.10.0', 'system', 'v9.11.2']),
    })
    expect(resolveGuiLaunchPath(d)).toEqual({
      path: `${FALLBACK_HEAD}:/Users/u/.nvm/versions/node/v20.10.0/bin:/usr/bin:/bin`,
      source: 'fallback',
      reason: 'shell-failed',
    })
    expect(d.readdirSync).toHaveBeenCalledWith('/Users/u/.nvm/versions/node')
  })

  it('fallback without nvm and without an inherited PATH', () => {
    const d = deps({
      env: { HOME: '/Users/u' },
      execFileSync: vi.fn(() => { throw new Error('ENOENT') }),
      readdirSync: vi.fn(() => { throw new Error('ENOENT') }),
    })
    expect(resolveGuiLaunchPath(d)).toEqual({ path: `${FALLBACK_HEAD}:`, source: 'fallback', reason: 'shell-failed' })
  })

  it('uses a fresh marker per run by default', () => {
    const d = deps({ makeMarker: undefined, execFileSync: vi.fn(() => '') })
    resolveGuiLaunchPath(d)
    resolveGuiLaunchPath(d)
    const first = (d.execFileSync.mock.calls[0][1] as string[])[2]
    const second = (d.execFileSync.mock.calls[1][1] as string[])[2]
    expect(first).toMatch(/^printf '\\n%s%s%s\\n' '__BAT_GUI_PATH_[A-Za-z0-9_]+__' "\$PATH" '__BAT_GUI_PATH_[A-Za-z0-9_]+__'$/)
    expect(first).not.toBe(second)
  })
})

describe('marker helpers', () => {
  it('makeGuiLaunchPathMarker: [A-Za-z0-9_] only, different every call', () => {
    const markers = new Set(Array.from({ length: 50 }, () => makeGuiLaunchPathMarker()))
    expect(markers.size).toBe(50)
    for (const m of markers) expect(m).toMatch(/^__BAT_GUI_PATH_[A-Za-z0-9_]+__$/)
  })

  it('buildGuiLaunchPathCommand quotes the marker and the value', () => {
    expect(buildGuiLaunchPathCommand(false, M)).toBe(`printf '\\n%s%s%s\\n' '${M}' "$PATH" '${M}'`)
    expect(buildGuiLaunchPathCommand(true, M)).toBe(`printf '\\n%s%s%s\\n' '${M}' (string join : $PATH) '${M}'`)
  })

  it('extractGuiLaunchPathValue takes the last pair', () => {
    expect(extractGuiLaunchPathValue(`${M}a${M}x${M}b${M}`, M)).toBe('b')
    expect(extractGuiLaunchPathValue(`${M}${M}`, M)).toBe('')
    expect(extractGuiLaunchPathValue(`${M}a`, M)).toBeNull()
    expect(extractGuiLaunchPathValue('nothing', M)).toBeNull()
  })

  it('parseGuiLaunchPath reports the reason', () => {
    expect(parseGuiLaunchPath(marked('/a:/b'), M)).toEqual({ ok: true, path: '/a:/b' })
    expect(parseGuiLaunchPath('x', M)).toEqual({ ok: false, reason: 'no-marker' })
    expect(parseGuiLaunchPath(marked('/a\n/b'), M)).toEqual({ ok: false, reason: 'invalid-chars' })
    expect(parseGuiLaunchPath(marked('a:b'), M)).toEqual({ ok: false, reason: 'no-absolute-entries' })
  })
})

describe('resolveGuiLaunchPath — other platforms are a no-op', () => {
  it.each(['linux', 'win32'] as const)('%s: no shell is spawned and PATH stays', (platform) => {
    const d = deps({ platform })
    expect(resolveGuiLaunchPath(d)).toBeNull()
    expect(d.execFileSync).not.toHaveBeenCalled()
    expect(d.readdirSync).not.toHaveBeenCalled()
  })
})

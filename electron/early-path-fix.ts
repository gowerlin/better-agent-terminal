// T0485: PATH fix for GUI-launched apps on macOS, moved out of main.ts.
//
// When launched via .dmg / Applications, macOS gives a minimal PATH that doesn't
// include Homebrew (/opt/homebrew/bin), NVM, etc. We source the user's login shell
// to get the real PATH. Linux and Windows are left untouched.
//
// app-paths-bootstrap calls applyGuiLaunchPathFix() from its body, which runs before
// every other module body of the main bundle. Written in main.ts, the fix ran after
// all of them (rollup places imported module bodies ahead of main.ts's own body).
// Keep the imports to child_process / fs — see app-paths-bootstrap-order.test.ts.
//
// T1096 (designed from the external PR #37 as a reference only): the login shell's rc
// files may print banners to stdout, which used to end up inside PATH. The PATH is now
// printed between a marker, with the same rules as the headless server (T0755,
// electron/remote/headless-login-path.ts — not imported here, see the whitelist above):
//   - a fresh random marker (`[A-Za-z0-9_]`) per run, only the last marker pair counts;
//   - fish gets `(string join : $PATH)` (no `-n`: older fish does not know it);
//   - a newline / CR / NUL inside the marked value rejects the whole value;
//   - only absolute entries are kept (empty, `.`, `~/bin` are dropped), deduplicated;
//   - nothing usable (no marker, rejected value, no absolute entry) → the Homebrew / nvm
//     fallback, the same as when the shell fails.
// The marker is built from Math.random / Date.now so no `crypto` import is needed.
import { execFileSync } from 'child_process'
import * as fs from 'fs'

export interface GuiLaunchPathDeps {
  platform: NodeJS.Platform
  env: NodeJS.ProcessEnv
  execFileSync: (file: string, args: string[], options: { timeout: number; encoding: 'utf8'; windowsHide: boolean }) => string
  readdirSync: (dir: string) => string[]
  /** Marker for this run; default `makeGuiLaunchPathMarker()`. Tests pass a fixed one. */
  makeMarker?: () => string
}

/** Why the fallback was used. */
export type GuiLaunchPathFallbackReason = 'shell-failed' | 'no-marker' | 'invalid-chars' | 'no-absolute-entries'

export interface GuiLaunchPathResult {
  path: string
  source: 'login-shell' | 'fallback'
  /** Only on `source: 'fallback'`. */
  reason?: GuiLaunchPathFallbackReason
}

/**
 * A fresh marker per run, so nothing an rc file prints can forge it. `[A-Za-z0-9_]` only,
 * safe inside single quotes. Not cryptographic: the rc files run before the marker is known
 * to them, guessing is not the threat.
 */
export function makeGuiLaunchPathMarker(): string {
  let rand = ''
  while (rand.length < 24) rand += Math.floor(Math.random() * 0x100000000).toString(16).padStart(8, '0')
  return `__BAT_GUI_PATH_${Date.now().toString(36)}_${rand.slice(0, 24)}__`
}

function isFishShell(shell: string): boolean {
  return shell.endsWith('/fish') || shell === 'fish'
}

/** `-c` command printing PATH between the marker (fish stores PATH as a list). */
export function buildGuiLaunchPathCommand(fish: boolean, marker: string): string {
  const value = fish ? '(string join : $PATH)' : '"$PATH"'
  return `printf '\\n%s%s%s\\n' '${marker}' ${value} '${marker}'`
}

/** The value between the last marker pair in `stdout`, or `null`. */
export function extractGuiLaunchPathValue(stdout: string, marker: string): string | null {
  const end = stdout.lastIndexOf(marker)
  if (end < 0) return null
  const start = stdout.lastIndexOf(marker, end - marker.length)
  if (start < 0 || start + marker.length > end) return null
  return stdout.slice(start + marker.length, end)
}

export type GuiLaunchPathParse =
  | { ok: true; path: string }
  | { ok: false; reason: Exclude<GuiLaunchPathFallbackReason, 'shell-failed'> }

/** Parse the login shell's stdout. Pure. */
export function parseGuiLaunchPath(stdout: string, marker: string): GuiLaunchPathParse {
  const raw = extractGuiLaunchPathValue(stdout, marker)
  if (raw === null) return { ok: false, reason: 'no-marker' }
  if (/[\n\r\0]/.test(raw)) return { ok: false, reason: 'invalid-chars' }
  const seen = new Set<string>()
  const entries: string[] = []
  for (const entry of raw.split(':')) {
    if (!entry.startsWith('/') || seen.has(entry)) continue
    seen.add(entry)
    entries.push(entry)
  }
  if (entries.length === 0) return { ok: false, reason: 'no-absolute-entries' }
  return { ok: true, path: entries.join(':') }
}

/** Prepend the most common node locations and the newest nvm version to the inherited PATH. */
function fallbackPath(deps: GuiLaunchPathDeps, reason: GuiLaunchPathFallbackReason): GuiLaunchPathResult {
  const { env } = deps
  const extraPaths = [
    '/opt/homebrew/bin',
    '/usr/local/bin',
    `${env.HOME}/.volta/bin`,
  ]
  // Resolve nvm: find the latest installed version's bin directory.
  // NOTE: This intentionally duplicates the semver sort from node-resolver.ts:
  // importing node-resolver here would pull it into the bootstrap's import graph.
  try {
    const nvmDir = `${env.HOME}/.nvm/versions/node`
    const versions = deps.readdirSync(nvmDir).filter((v: string) => v.startsWith('v'))
    if (versions.length > 0) {
      versions.sort((a: string, b: string) => {
        const pa = a.replace(/^v/, '').split('.').map(Number)
        const pb = b.replace(/^v/, '').split('.').map(Number)
        for (let i = 0; i < 3; i++) { const d = (pa[i]||0) - (pb[i]||0); if (d !== 0) return d; }
        return 0
      })
      extraPaths.push(`${nvmDir}/${versions[versions.length - 1]}/bin`)
    }
  } catch { /* nvm not installed */ }
  return { path: `${extraPaths.join(':')}:${env.PATH || ''}`, source: 'fallback', reason }
}

/** Returns the PATH to use, or null to leave PATH as it is. */
export function resolveGuiLaunchPath(deps: GuiLaunchPathDeps): GuiLaunchPathResult | null {
  if (deps.platform !== 'darwin') return null
  const shell = deps.env.SHELL || '/bin/zsh'
  const marker = (deps.makeMarker ?? makeGuiLaunchPathMarker)()
  let stdout: string
  try {
    // stderr is not read (execFileSync returns stdout only).
    stdout = deps.execFileSync(shell, ['-l', '-c', buildGuiLaunchPathCommand(isFishShell(shell), marker)], {
      timeout: 3000,
      encoding: 'utf8',
      windowsHide: true,
    })
  } catch {
    return fallbackPath(deps, 'shell-failed')
  }
  const parsed = parseGuiLaunchPath(stdout, marker)
  return parsed.ok ? { path: parsed.path, source: 'login-shell' } : fallbackPath(deps, parsed.reason)
}

/** Applies the fix to process.env.PATH; returns where the new PATH came from, or null. */
export function applyGuiLaunchPathFix(): GuiLaunchPathResult['source'] | null {
  const result = resolveGuiLaunchPath({
    platform: process.platform,
    env: process.env,
    execFileSync: (file, args, options) => execFileSync(file, args, options),
    readdirSync: (dir) => fs.readdirSync(dir),
  })
  if (!result) return null
  process.env.PATH = result.path
  return result.source
}

/**
 * T1212 (PLAN-081): the "refuse to answer" askpass of the Git panel's git children (fetch / pull / push /
 * commit). BAT code (not ported). docs/agent-guide/git-write-operations.md「askpass（拒絕回答）」
 *
 * Without an askpass a git / ssh child that wants a user name, a password, a key passphrase or a host key
 * answer either fails (no terminal: `GIT_TERMINAL_PROMPT=0`) or — Windows' own OpenSSH under a process
 * without a console — waits for a prompt nobody sees until the timeout (T1209 §3, S1 / S2). With
 * `scripts/bat-git-askpass.sh` as the askpass they all fail at once, and the script's stderr line
 * (`bat-askpass: refused <kind>`) tells the panel what was asked. Secrets never pass through BAT.
 *
 * Rules (T1209 §7.3; 🔴 never replace what the user has set up):
 *   - `GIT_ASKPASS` only when the env has no `GIT_ASKPASS` (set, even empty) and the repository has no
 *     `core.askPass` (git's order: `GIT_ASKPASS` > `core.askPass` > `SSH_ASKPASS`).
 *   - `SSH_ASKPASS` + `SSH_ASKPASS_REQUIRE=force` only when the env has no `SSH_ASKPASS`.
 *   - Never `GCM_INTERACTIVE` (the Git Credential Manager window is how most Windows https users sign in).
 * 🔴 Only the env of these git children: never `buildPtyEnv`, a PTY, or the global `process.env`.
 * 🔴 One script for every platform, a POSIX `sh` file: Git for Windows runs it (git and its ssh honour the
 *    `#!`), Linux / macOS exec it (it must be executable there, `findAskpassScript`). Windows' own OpenSSH
 *    cannot start a `.sh` (`CreateProcessW failed error:193`) and then fails at once too — measured
 *    77 ms instead of 15 s. No `.cmd`: Windows would run it through `cmd.exe`, which parses the prompt text,
 *    and a keyboard-interactive prompt comes from the server.
 *
 * 🔴 No `electron` import, nothing done at import time (headless loads it).
 */
import * as fs from 'fs'
import * as path from 'path'

/** The askpass file name in the helper directory (installer `resources/scripts`, server bundle `scripts`, dev `scripts`). */
export const BAT_GIT_ASKPASS_SCRIPT = 'bat-git-askpass.sh'

/** What the script says it refused (`bat-askpass: refused <kind>`). */
export type AskpassRefusedKind = 'username' | 'password' | 'passphrase' | 'host-key' | 'unknown'

const REFUSED_LINE_RE = /^bat-askpass: refused (username|password|passphrase|host-key|unknown)\s*$/gm

/** Every kind the script refused in this output, in order (duplicates dropped). */
export function askpassRefusals(stderr: string | undefined): AskpassRefusedKind[] {
  const out: AskpassRefusedKind[] = []
  for (const m of (stderr ?? '').matchAll(REFUSED_LINE_RE)) {
    const kind = m[1] as AskpassRefusedKind
    if (!out.includes(kind)) out.push(kind)
  }
  return out
}

export interface FindAskpassDeps {
  exists?: (file: string) => boolean
  /** POSIX: the file can be executed by the current user. Windows: not used. */
  executable?: (file: string) => boolean
  platform?: NodeJS.Platform
}

function defaultExecutable(file: string): boolean {
  try {
    fs.accessSync(file, fs.constants.X_OK)
    return true
  } catch {
    return false
  }
}

/**
 * The first directory of `dirs` holding the askpass script (and, outside Windows, executable), as an
 * absolute path — or undefined (then no askpass is set and the children behave as before T1212).
 */
export function findAskpassScript(dirs: readonly string[], deps: FindAskpassDeps = {}): string | undefined {
  const exists = deps.exists ?? ((file: string) => { try { return fs.statSync(file).isFile() } catch { return false } })
  const executable = deps.executable ?? defaultExecutable
  const platform = deps.platform ?? process.platform
  for (const dir of dirs) {
    const file = path.resolve(dir, BAT_GIT_ASKPASS_SCRIPT)
    if (!exists(file)) continue
    if (platform !== 'win32' && !executable(file)) continue
    return file
  }
  return undefined
}

/** `key` is in `env` (Windows: names are case-insensitive). An empty value counts as set. */
export function envHas(env: NodeJS.ProcessEnv, key: string, platform: NodeJS.Platform = process.platform): boolean {
  if (platform === 'win32') {
    const upper = key.toUpperCase()
    return Object.keys(env).some(k => k.toUpperCase() === upper && env[k] !== undefined)
  }
  return env[key] !== undefined
}

export interface RefusingAskpassInput {
  /** The env the git child starts from (the user's / server's env). */
  baseEnv: NodeJS.ProcessEnv
  /** `git config --get core.askPass` of the repository (undefined / empty = not set). */
  coreAskPass: string | undefined
  /** `findAskpassScript` result; undefined = none (nothing is added). */
  script: string | undefined
  platform?: NodeJS.Platform
}

/**
 * The env to add to one git child. Empty when there is no script. On Windows the path is written with `/`
 * (Git for Windows' sh and ssh read it either way; a `\` would need quoting in sh).
 */
export function refusingAskpassEnv(input: RefusingAskpassInput): Record<string, string> {
  const platform = input.platform ?? process.platform
  if (!input.script) return {}
  const script = platform === 'win32' ? input.script.replace(/\\/g, '/') : input.script
  const out: Record<string, string> = {}
  if (!envHas(input.baseEnv, 'GIT_ASKPASS', platform) && !(input.coreAskPass && input.coreAskPass.trim())) {
    out.GIT_ASKPASS = script
  }
  if (!envHas(input.baseEnv, 'SSH_ASKPASS', platform)) {
    out.SSH_ASKPASS = script
    out.SSH_ASKPASS_REQUIRE = 'force'
  }
  return out
}

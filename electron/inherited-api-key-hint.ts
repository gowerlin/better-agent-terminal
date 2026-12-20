/**
 * T1147 (PLAN-078 W0): a hint when BAT itself started with an Anthropic API key in its environment.
 *
 * `PtyManager.buildPtyEnv` and the Claude panel's `sdkSpawnEnv` pass `process.env` on, so a key set
 * as a system / user environment variable reaches every tab, Tower, Worker and panel: claude then
 * bills the key, and the interactive claude asks whether to use it (T1146). That stays as it is —
 * removing the variables would change what existing users get (PLAN-078 principle 1) — and BAT only
 * says so, once per start: one `[api-key-hint] inherited: <names>` log line, and a toast in the first
 * local main window that asks (`claim`).
 *
 * 🔴 Names only: the log, the IPC answer and the toast carry the variable names, never a value, its
 * length or any of its characters. Reads `process.env` when `createInheritedApiKeyHint` is called
 * (main.ts, after app ready), never at import; no `electron` import, no userData.
 */

/** The variables claude takes as an API credential, in the order they are listed. */
export const INHERITED_API_KEY_NAMES = ['ANTHROPIC_API_KEY', 'ANTHROPIC_AUTH_TOKEN'] as const

export type InheritedApiKeyName = typeof INHERITED_API_KEY_NAMES[number]

/** Local `ipcMain.handle` only: not a helper channel, not proxied. */
export const INHERITED_API_KEY_HINT_IPC = {
  claim: 'api-key-hint:claim',
} as const

/**
 * The names of `INHERITED_API_KEY_NAMES` set to a non-blank value in `env`. Pass `process.env`
 * itself (on Windows its lookup ignores case); only the names are returned.
 */
export function findInheritedApiKeyNames(env: Readonly<Record<string, string | undefined>>): InheritedApiKeyName[] {
  return INHERITED_API_KEY_NAMES.filter(name => {
    const value = env[name]
    return typeof value === 'string' && value.trim() !== ''
  })
}

/** The startup log line, or null when no variable is set. */
export function inheritedApiKeyLogLine(names: readonly InheritedApiKeyName[]): string | null {
  return names.length > 0 ? `[api-key-hint] inherited: ${names.join(', ')}` : null
}

export interface InheritedApiKeyHint {
  /** The variables found at startup (names only). */
  readonly names: readonly InheritedApiKeyName[]
  /**
   * The names for the first local window that asks; null for every later ask, for a window that is
   * not local, and when nothing was found.
   */
  claim(senderIsLocal: boolean): InheritedApiKeyName[] | null
}

/** Checks `env` once and logs the result line when a variable is set. */
export function createInheritedApiKeyHint(
  env: Readonly<Record<string, string | undefined>>,
  log: (line: string) => void,
): InheritedApiKeyHint {
  const names = findInheritedApiKeyNames(env)
  const line = inheritedApiKeyLogLine(names)
  if (line) log(line)
  let claimed = false
  return {
    names,
    claim(senderIsLocal) {
      if (names.length === 0 || claimed || !senderIsLocal) return null
      claimed = true
      log('[api-key-hint] hint handed to a window')
      return [...names]
    },
  }
}

/** The part of `ipcMain` this module uses (kept structural so the module does not import electron). */
export interface InheritedApiKeyHintIpc {
  handle(channel: string, listener: (event: { sender: unknown }) => unknown): void
}

/** `api-key-hint:claim` → the names for the first local window (main.ts wires `senderIsLocalWindow`). */
export function registerInheritedApiKeyHintHandler(
  ipc: InheritedApiKeyHintIpc,
  hint: InheritedApiKeyHint,
  senderIsLocal: (sender: unknown) => boolean | Promise<boolean>,
): void {
  ipc.handle(INHERITED_API_KEY_HINT_IPC.claim, async (event) => hint.claim(await senderIsLocal(event.sender)))
}

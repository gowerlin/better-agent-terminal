/**
 * PLAN-078 W2 / T1153: the "API credit" terminal tab — a shell tab whose shell alone gets the API credit key
 * (`ANTHROPIC_API_KEY`, electron/api-credit-key.ts `apiCreditEnv()`). The one place that says what an API tab
 * is, how its env is changed, how it is labelled, and when a request for one is refused. Shared by main
 * (electron/pty-manager.ts `buildPtyEnv`, electron/handlers/pty.ts, the proxied route in electron/main.ts) and
 * the renderer (the "+" menu, thumbnail / title badge, the claude custom-key prompt hint).
 *
 * 🔴 Only the flag (`creditMode: 'api'`) is ever stored or sent: the tab, the workspace save, `pty:create` /
 * `pty:restart`. The key itself is read by main at spawn time and goes only into that PTY's spawn env.
 * 🔴 Without the flag nothing changes (PLAN-078 principle 1): `applyApiCreditEnv` is called only for an API tab.
 * No DOM and no electron import (main and renderer both load it).
 */
import { API_KEY_UNAVAILABLE, API_MODE_LOCAL_ONLY, AUTH_TOKEN_INHERITED, type PtyCreateResult } from '../types'

export { API_KEY_UNAVAILABLE, API_MODE_LOCAL_ONLY, AUTH_TOKEN_INHERITED }

/** The only credit mode there is (absent = the subscription, as before PLAN-078). */
export type CreditMode = 'api'

export type CreditModeRefusalCode = typeof API_MODE_LOCAL_ONLY | typeof API_KEY_UNAVAILABLE | typeof AUTH_TOKEN_INHERITED

/** `'api'` or undefined — any other value (a typo, an older / newer payload) is no credit mode at all. */
export function normalizeCreditMode(value: unknown): CreditMode | undefined {
  return value === 'api' ? 'api' : undefined
}

/** Whether tab / options `t` is an API credit tab. */
export function isApiCreditTerminal(t: { creditMode?: unknown } | null | undefined): boolean {
  return normalizeCreditMode(t?.creditMode) === 'api'
}

/** What a new PTY of tab `t` sends with `pty:create` / `pty:restart` (BAT reopened, ⏻): the flag, never a key. */
export function creditModeCreateFields(t: { creditMode?: unknown } | null | undefined): { creditMode?: CreditMode } {
  return isApiCreditTerminal(t) ? { creditMode: 'api' } : {}
}

export function isCreditModeRefusalCode(code: unknown): code is CreditModeRefusalCode {
  return code === API_MODE_LOCAL_ONLY || code === API_KEY_UNAVAILABLE || code === AUTH_TOKEN_INHERITED
}

/** The log fragment of an API tab (🔴 never the key, its length or any part of it). */
export const CREDIT_MODE_LOG_TAG = 'creditMode=api'

// ── title / badge ─────────────────────────────────────────────────────────

/** The fixed suffix of an API tab's title (set through `workspaceStore.setAutoTitle`, so a user rename wins). */
export const API_CREDIT_TITLE_SUFFIX = ' · API'
/** The badge text on the thumbnail and the tab title bar. */
export const API_CREDIT_BADGE_TEXT = 'API'
/** The badge's fixed colour (the same in every theme: an API tab must always look the same). */
export const API_CREDIT_BADGE_COLOR = '#c2410c'

/** `base` + the fixed suffix, once (a title that already ends with it is kept). */
export function apiCreditTerminalTitle(base: string): string {
  const title = base.trim() || 'Terminal'
  return title.endsWith(API_CREDIT_TITLE_SUFFIX) ? title : `${title}${API_CREDIT_TITLE_SUFFIX}`
}

// ── env (main only) ───────────────────────────────────────────────────────

const API_KEY_NAME = 'ANTHROPIC_API_KEY'
/** The variable that would make an API tab's key unused (claude prefers it); its name is all a log line may carry. */
export const AUTH_TOKEN_NAME = 'ANTHROPIC_AUTH_TOKEN'

/**
 * An API tab's env: `credit` (`{ ANTHROPIC_API_KEY }` from `apiCreditEnv()`) is set over any inherited / custom
 * value. Windows env names are case-insensitive: a differently cased copy is removed first (otherwise which one
 * the child sees is undefined). Changes `env` in place. 🔴 Called only for an API tab. `ANTHROPIC_AUTH_TOKEN` is
 * not touched here: a tab that would get one is never created (`hasAuthToken`, T1153 Q-1).
 */
export function applyApiCreditEnv(
  env: Record<string, string>,
  credit: { ANTHROPIC_API_KEY: string },
  platform: NodeJS.Platform | string,
): void {
  const caseless = platform === 'win32'
  for (const key of Object.keys(env)) {
    if ((caseless ? key.toUpperCase() : key) === API_KEY_NAME) delete env[key]
  }
  env[API_KEY_NAME] = credit.ANTHROPIC_API_KEY
}

/**
 * T1153 (Q-1): whether `env` passes on a non-empty `ANTHROPIC_AUTH_TOKEN` (Windows: any casing). Main checks the
 * env a new shell would inherit (its own `process.env`, which the Terminal Server shares) with the tab's custom
 * env vars. True → the API tab is refused (`AUTH_TOKEN_INHERITED`): the Terminal Server adds its own copy back, so
 * removing it from the PTY env would not work.
 */
export function hasAuthToken(env: Record<string, string | undefined>, platform: NodeJS.Platform | string): boolean {
  const caseless = platform === 'win32'
  return Object.entries(env).some(([key, value]) =>
    (caseless ? key.toUpperCase() : key) === AUTH_TOKEN_NAME && typeof value === 'string' && value.trim() !== '')
}

// ── requests (main only) ──────────────────────────────────────────────────

/** Whether `pty:create` / `pty:restart` arguments `args` ask for an API tab. Other channels: false. */
export function requestsCreditMode(channel: string, args: readonly unknown[]): boolean {
  if (channel === 'pty:create') return isApiCreditTerminal(args[0] as { creditMode?: unknown } | null)
  if (channel === 'pty:restart') return isApiCreditTerminal(args[3] as { creditMode?: unknown } | null)
  return false
}

/**
 * The answer to a remote profile window's `pty:create` / `pty:restart` that asks for an API tab (main's
 * proxied route): refused here, never forwarded — the key stays on this machine. null = not such a request.
 */
export function creditModeProxyRefusal(channel: string, args: readonly unknown[]): PtyCreateResult | null {
  if (!requestsCreditMode(channel, args)) return null
  return { ok: false, created: false, code: API_MODE_LOCAL_ONLY }
}

// ── claude's custom API key prompt (renderer, read only) ──────────────────

/**
 * Interactive claude's question when it finds a key in its env (T1146 M5 / M6; the screen the T1147 masking
 * tests use): "Detected a custom API key in your environment … Do you want to use this API key?". Both must
 * be in the output (one alone may be a file quoting it). 🔴 When claude changes these strings, change this
 * list and src/lib/__tests__/credit-mode.test.ts together.
 */
export const CLAUDE_CUSTOM_API_KEY_PROMPT_MARKERS: readonly string[] = ['Detected a custom API key', 'Do you want to use this API key']
/** The raw output tail kept per API tab (the strings may be split across chunks and ANSI sequences). */
export const CLAUDE_CUSTOM_API_KEY_PROMPT_MAX_CHARS = 16_384

// CSI / OSC / other ESC sequences (enough to join words a TUI separated with cursor moves)
// eslint-disable-next-line no-control-regex
const ANSI = /\x1b\[[0-?]*[ -/]*[@-~]|\x1b\][^\x07\x1b]*(?:\x07|\x1b\\)|\x1b[@-Z\\-_]/g

function compactPromptText(text: string): string {
  return text.replace(ANSI, '').replace(/\s+/g, '').toLowerCase()
}

const COMPACT_PROMPT_MARKERS = CLAUDE_CUSTOM_API_KEY_PROMPT_MARKERS.map(compactPromptText)

/** Whether `output` (raw, ANSI included) shows claude's custom API key prompt (every marker). */
export function hasClaudeCustomApiKeyPrompt(output: string): boolean {
  const compact = compactPromptText(output)
  return COMPACT_PROMPT_MARKERS.every(marker => compact.includes(marker))
}

/**
 * Per API tab: `feed` answers true the first time the prompt shows, then never again for that tab (the hint is
 * shown once). 🔴 Read only: it never writes to the PTY, never answers or blocks the prompt; it keeps no more
 * than the last `CLAUDE_CUSTOM_API_KEY_PROMPT_MAX_CHARS` characters and drops them once matched.
 */
export class ClaudeApiKeyPromptWatcher {
  private readonly tails = new Map<string, string>()
  private readonly shown = new Set<string>()

  feed(id: string, data: string): boolean {
    if (this.shown.has(id)) return false
    const tail = `${this.tails.get(id) ?? ''}${data}`.slice(-CLAUDE_CUSTOM_API_KEY_PROMPT_MAX_CHARS)
    if (!hasClaudeCustomApiKeyPrompt(tail)) {
      this.tails.set(id, tail)
      return false
    }
    this.tails.delete(id)
    this.shown.add(id)
    return true
  }

  /** The tab is gone: its tail goes (the "shown once" mark stays for this window's life). */
  forget(id: string): void {
    this.tails.delete(id)
  }
}

// ── snippet action api-tab (PLAN-078 W3 / T1154) ──────────────────────────

/**
 * The snippet action "run in a new API credit tab" (`Snippet.action`, electron/snippet-db.ts). Double-click opens a
 * new API tab in the snippet's workspace (the W2 path) and types the snippet there with the launch hold
 * (`sendLaunchCommand`). 🔴 Never written into the current tab; a refusal creates nothing and sends nothing.
 * An older BAT does not know it and opens the editor (its fallback for an unknown action), so nothing is sent.
 */
export const SNIPPET_API_TAB_ACTION = 'api-tab'

/**
 * The window event a snippet panel sends for an `api-tab` double-click (`detail`: `SnippetApiTabRequest`); the
 * workspace view of `workspaceId` in the same window opens the tab. Renderer only (no IPC, nothing proxied).
 */
export const SNIPPET_API_TAB_EVENT = 'bat:snippet-api-tab'

export interface SnippetApiTabRequest {
  workspaceId: string
  content: string
}

/** A valid `SNIPPET_API_TAB_EVENT` detail, or null (wrong shape, empty content). */
export function parseSnippetApiTabRequest(detail: unknown): SnippetApiTabRequest | null {
  if (!detail || typeof detail !== 'object') return null
  const { workspaceId, content } = detail as { workspaceId?: unknown; content?: unknown }
  if (typeof workspaceId !== 'string' || workspaceId === '') return null
  if (typeof content !== 'string' || content.trim() === '') return null
  return { workspaceId, content }
}

/** What the new API tab gets: the snippet without its trailing line breaks + `\r` (always run: `autoExecute` is ignored). */
export function snippetApiTabLaunchCommand(content: string): string {
  return `${content.replace(/[\r\n]+$/, '')}\r`
}

/**
 * Whether snippet `content` starts interactive claude: its first word is `claude` (`.exe` / `.cmd` too) and no
 * `-p` / `--print` argument follows. Interactive claude does not spend the included API credit (T1146), so the
 * editor shows a hint for an `api-tab` snippet like this. 🔴 A hint only: saving is never blocked.
 */
export function isInteractiveClaudeSnippet(content: string): boolean {
  const words = content.trim().split(/\s+/)
  if (!/^claude(?:\.exe|\.cmd)?$/i.test(words[0] ?? '')) return false
  return !words.slice(1).some(word => word === '-p' || word === '--print' || word.startsWith('--print='))
}

// ── workspace default (PLAN-078 W4 / T1155, renderer, "+" menu only) ──────

/**
 * PLAN-078 W4 / T1155: the credit mode the "+" menu's 「終端」 of workspace `w` opens by default
 * (`Workspace.defaultCreditMode`; any other value = none). 🔴 Its only caller is the "+" menu (WorkspaceView →
 * ThumbnailBar `apiCreditTerminal.isDefault`). Tower tabs (`launchRole: 'tower'`), agent tabs, helper dispatch (main
 * never reads it), the panel's ▶ dispatch (src/utils/control-tower-launch.ts), restoring saved tabs (each tab's own
 * `creditMode`) and snippets never read it (source guard: src/lib/__tests__/credit-mode-workspace-default.test.ts).
 * 🔴 No silent fallback: when the default is API and an API tab cannot be opened, nothing is opened instead.
 */
export function workspaceDefaultCreditMode(w: { defaultCreditMode?: unknown } | null | undefined): CreditMode | undefined {
  return normalizeCreditMode(w?.defaultCreditMode)
}

// ── Claude Agent panel (PLAN-078 W5 / T1157) ──────────────────────────────

/**
 * PLAN-078 W5 / T1157: the "API credit" Claude Agent panel — a `claude-code` panel (`TerminalInstance.creditMode:
 * 'api'`) whose SDK spawn env alone gets the key (electron/claude-agent-manager.ts `sdkSpawnEnv(…, { apiKey })`, the
 * key read by main right before each query). The renderer sends the flag with `claude:start-session` (in its options)
 * and `claude:resume-session` (`PANEL_RESUME_CREDIT_ARG`); 🔴 never a key, and nothing extra without the flag.
 */
export const API_CREDIT_PANEL_PRESET = 'claude-code'

/**
 * `claude:resume-session`'s argument index of `{ creditMode: 'api' }` — after the 13 positional arguments preload has
 * sent since T0718 (main reads them by position). Without the flag preload does not send it at all.
 */
export const PANEL_RESUME_CREDIT_ARG = 13

/** What `claude:start-session`'s options gain for panel `t`: the flag, or nothing (options unchanged). */
export function panelCreditStartFields(t: { creditMode?: unknown } | null | undefined): { creditMode?: CreditMode } {
  return creditModeCreateFields(t)
}

/** `claude:resume-session`'s extra trailing argument for panel `t` — `[]` for a plain panel (arguments unchanged). */
export function panelCreditResumeArgs(t: { creditMode?: unknown } | null | undefined): [] | [{ creditMode: CreditMode }] {
  return isApiCreditTerminal(t) ? [{ creditMode: 'api' }] : []
}

/** Whether `claude:start-session` / `claude:resume-session` arguments `args` ask for an API panel. Other channels: false. */
export function requestsPanelCreditMode(channel: string, args: readonly unknown[]): boolean {
  if (channel === 'claude:start-session') return isApiCreditTerminal(args[1] as { creditMode?: unknown } | null)
  if (channel === 'claude:resume-session') return isApiCreditTerminal(args[PANEL_RESUME_CREDIT_ARG] as { creditMode?: unknown } | null)
  return false
}

/** A refused API panel start / resume (`claude:start-session` / `claude:resume-session` answer). */
export interface PanelCreditRefusal {
  ok: false
  code: CreditModeRefusalCode
}

export function isPanelCreditRefusal(value: unknown): value is PanelCreditRefusal {
  return !!value && typeof value === 'object' && (value as { ok?: unknown }).ok === false
    && isCreditModeRefusalCode((value as { code?: unknown }).code)
}

/**
 * The answer to a remote profile window's `claude:start-session` / `claude:resume-session` that asks for an API panel
 * (main's proxied route): refused here, never forwarded — the key stays on this machine. null = not such a request.
 */
export function panelCreditModeProxyRefusal(channel: string, args: readonly unknown[]): PanelCreditRefusal | null {
  if (!requestsPanelCreditMode(channel, args)) return null
  return { ok: false, code: API_MODE_LOCAL_ONLY }
}

/**
 * The `claude:error` text main sends when an API panel's query cannot run with the key (the key was cleared, an
 * `ANTHROPIC_AUTH_TOKEN` appeared): nothing is sent — 🔴 never on the subscription instead. The panel shows its own
 * translated text for it (`panelCreditRefusalCodeOf`).
 */
export function panelCreditErrorText(code: CreditModeRefusalCode): string {
  return `API credit mode: not sent (${code})`
}

/** The refusal code in a `claude:error` text from `panelCreditErrorText`, or null. */
export function panelCreditRefusalCodeOf(text: unknown): CreditModeRefusalCode | null {
  if (typeof text !== 'string') return null
  const match = /^API credit mode: not sent \(([A-Z_]+)\)$/.exec(text.trim())
  return match && isCreditModeRefusalCode(match[1]) ? match[1] : null
}

/**
 * The panel header's `apiKeySource` (the SDK's `accountInfo().apiKeySource`, e.g. `ANTHROPIC_API_KEY` /
 * `apiKeyHelper` / `/login managed key`): shown as is when it is a short label; anything else (absent, empty, long,
 * or looking like a key) → null, and nothing is shown (never guessed).
 */
export function panelApiKeySourceLabel(value: unknown): string | null {
  if (typeof value !== 'string') return null
  const label = value.trim()
  if (label === '' || label.length > 40 || !/^[A-Za-z0-9_ ./-]+$/.test(label) || /\bsk-/i.test(label)) return null
  return label
}

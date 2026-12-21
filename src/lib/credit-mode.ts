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

// ── API credit Worker dispatch (PLAN-079 W1 / T1165, main + helper contract) ──

/**
 * PLAN-079 W1 / T1165: a Tower's helper dispatch `bat-terminal.mjs … --skill ct-exec --workorder <ID> --credit api
 * [--max-budget-usd <n>] [--model <id>]` → an API credit Worker tab (`creditMode: 'api'`, the W2 env path) whose claude
 * runs `-p` (`creditWorkerPrintArgs`). The one exception to PLAN-078 principle 1: only an explicit `--credit api`
 * dispatch; 🔴 without it the request, the command, the env and the helper output are unchanged.
 * Contract K-1…K-7 (T1165, sent to CT): docs/agent-guide/api-credit-mode.md「API 額度 Worker 派工（PLAN-079 W1）」.
 */
export const CREDIT_UNAVAILABLE = 'CREDIT_UNAVAILABLE' as const
/** K-2: the helper's exit code of a refused API credit Worker (scripts/bat-terminal.mjs keeps a copy). */
export const CREDIT_UNAVAILABLE_EXIT = 14
/** K-2: why an API credit Worker was refused (stderr `credit: CREDIT_UNAVAILABLE <reason>`). */
/** PLAN-079 W3 / T1167 (C-3): + `disabled` (Settings "let Control Tower decide to use API credit" is off). */
export type CreditWorkerRefusalReason = 'no-key' | 'auth-token' | 'remote' | 'not-claude' | 'not-ct-exec' | 'disabled'
export const CREDIT_WORKER_REFUSAL_REASONS: readonly CreditWorkerRefusalReason[] = ['no-key', 'auth-token', 'remote', 'not-claude', 'not-ct-exec', 'disabled']
/**
 * PLAN-079 W3 / T1167 (C-3): the order the reasons are checked in — not-ct-exec → not-claude → remote → disabled →
 * no-key / auth-token (electron/terminal-command-handlers.ts `terminal:create-agent-command`).
 */
export const CREDIT_WORKER_REFUSAL_ORDER: readonly CreditWorkerRefusalReason[] = ['not-ct-exec', 'not-claude', 'remote', 'disabled', 'no-key', 'auth-token']

/** K-1: `--max-budget-usd` range and default (USD). */
export const CREDIT_WORKER_MAX_BUDGET_MIN_USD = 0.01
export const CREDIT_WORKER_MAX_BUDGET_MAX_USD = 100
export const CREDIT_WORKER_DEFAULT_MAX_BUDGET_USD = 5
/** K-1: `--model` — the same id rule as `codexModelLaunchArg` (src/lib/codex-model-args.ts `CODEX_MODEL_ID_*`). */
export const CREDIT_WORKER_MODEL_PATTERN = /^[A-Za-z0-9][A-Za-z0-9._:-]*$/
export const CREDIT_WORKER_MODEL_MAX_LENGTH = 128

/** K-4: the env main adds to an API credit Worker (a caller's own `CT_RUN_MODE` is dropped). */
export const CT_RUN_MODE_ENV = 'CT_RUN_MODE'
export const CT_RUN_MODE_PRINT = 'print'

/** What main runs an API credit Worker with (never a key). */
export interface CreditWorkerSpec {
  maxBudgetUsd: number
  model?: string
}

/** A refused API credit Worker (the create-agent-command answer; nothing created). */
export interface CreditWorkerRefusal {
  ok: false
  code: typeof CREDIT_UNAVAILABLE
  reason: CreditWorkerRefusalReason
  /** English, one line; bat-terminal.mjs prints it. */
  error: string
}

export function creditWorkerRefusal(reason: CreditWorkerRefusalReason): CreditWorkerRefusal {
  const why: Record<CreditWorkerRefusalReason, string> = {
    'no-key': 'no usable API credit key is stored in BAT (Settings → Advanced)',
    'auth-token': 'the Worker would inherit a non-empty ANTHROPIC_AUTH_TOKEN (claude would use it instead of the key)',
    remote: 'API credit Workers are local only (not a remote profile, not a headless bat-server)',
    'not-claude': 'the agent is not claude-cli',
    'not-ct-exec': 'only --skill ct-exec --workorder <ID> (not ct-done, --prompt or a raw command)',
    disabled: 'BAT Settings → Advanced → API credit Worker → "Let Control Tower decide to use API credit" is off',
  }
  return { ok: false, code: CREDIT_UNAVAILABLE, reason, error: `API credit Worker not created: ${why[reason]}. Nothing was created (not dispatched on the subscription instead).` }
}

/** K-2: the W2 refusal code of an API credit tab → the API credit Worker reason. */
export function creditWorkerReasonOf(code: CreditModeRefusalCode): CreditWorkerRefusalReason {
  if (code === API_KEY_UNAVAILABLE) return 'no-key'
  if (code === AUTH_TOKEN_INHERITED) return 'auth-token'
  return 'remote'
}

export function isCreditWorkerModel(value: unknown): value is string {
  return typeof value === 'string' && value.length <= CREDIT_WORKER_MODEL_MAX_LENGTH && CREDIT_WORKER_MODEL_PATTERN.test(value)
}

export function isCreditWorkerBudget(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value)
    && value >= CREDIT_WORKER_MAX_BUDGET_MIN_USD && value <= CREDIT_WORKER_MAX_BUDGET_MAX_USD
}

/**
 * K-1: the API credit Worker fields of a `terminal:create-agent-command` payload (`credit`, `maxBudgetUsd`, `model`).
 * `requested: false` = none of them is there (🔴 the dispatch is then exactly as before). A field without
 * `credit: 'api'`, another `credit` value or a value out of range → `ok: false` (a usage error, nothing created).
 */
export function parseCreditWorkerRequest(payload: unknown):
  | { requested: false }
  | { requested: true; ok: true; spec: CreditWorkerSpec }
  | { requested: true; ok: false; error: string } {
  const p = payload && typeof payload === 'object' ? payload as Record<string, unknown> : {}
  const has = (key: string) => Object.prototype.hasOwnProperty.call(p, key) && p[key] !== undefined && p[key] !== null
  if (!has('credit') && !has('maxBudgetUsd') && !has('model')) return { requested: false }
  if (!has('credit')) return { requested: true, ok: false, error: '--max-budget-usd / --model need --credit api' }
  if (p.credit !== 'api') return { requested: true, ok: false, error: `invalid credit '${String(p.credit)}' (expected: api)` }
  const maxBudgetUsd = has('maxBudgetUsd') ? p.maxBudgetUsd : CREDIT_WORKER_DEFAULT_MAX_BUDGET_USD
  if (!isCreditWorkerBudget(maxBudgetUsd)) {
    return { requested: true, ok: false, error: `invalid maxBudgetUsd (expected a number ${CREDIT_WORKER_MAX_BUDGET_MIN_USD}-${CREDIT_WORKER_MAX_BUDGET_MAX_USD})` }
  }
  if (has('model') && !isCreditWorkerModel(p.model)) return { requested: true, ok: false, error: 'invalid model id' }
  return { requested: true, ok: true, spec: { maxBudgetUsd, ...(has('model') ? { model: p.model as string } : {}) } }
}

/** A budget as the command and the helper print it (`5`, `0.5`, `12.25`). */
export function formatCreditWorkerBudget(usd: number): string {
  return String(Number(usd.toFixed(6)))
}

/**
 * K-5: what the claude dispatch command gets before its prompt (after BAT's args and the custom args): `-p` + stream
 * JSON + the budget [+ the model]. T1166 (Tower addendum #1, CT's second line of defence): + `--permission-prompts none`
 * (a request nobody can answer is refused; AskUserQuestion is not offered — under `-p` it is not offered anyway, Q-3). 🔴 Only the API credit Worker branch of `createAgentPromptCommandBuilder` uses it;
 * never in `agentCustomArgs` or any shared setting. The budget is a number and the model matches
 * `CREDIT_WORKER_MODEL_PATTERN`, so neither needs quoting in any shell.
 */
export function creditWorkerPrintArgs(spec: CreditWorkerSpec): string {
  const model = spec.model && isCreditWorkerModel(spec.model) ? ` --model ${spec.model}` : ''
  return `-p --permission-prompts none --output-format stream-json --verbose --max-budget-usd ${formatCreditWorkerBudget(spec.maxBudgetUsd)}${model}`
}

/** K-6: the stdout line after `agent:` (scripts/bat-terminal.mjs prints the same text). */
export function creditWorkerStdoutLine(spec: CreditWorkerSpec): string {
  return `  credit: api (max-budget-usd ${formatCreditWorkerBudget(spec.maxBudgetUsd)}${spec.model ? `, model ${spec.model}` : ''})`
}

/** K-4: an API credit Worker's custom env — the caller's `CT_RUN_MODE` dropped, `CT_RUN_MODE=print` added. */
export function creditWorkerCustomEnv(customEnv: Record<string, string> | undefined): Record<string, string> {
  const kept = Object.fromEntries(Object.entries(customEnv ?? {}).filter(([key]) => key.toUpperCase() !== CT_RUN_MODE_ENV))
  return { ...kept, [CT_RUN_MODE_ENV]: CT_RUN_MODE_PRINT }
}

// ── API credit Worker wrapper (PLAN-079 W2 / T1166, main + helper contract) ──

/**
 * PLAN-079 W2 / T1166: the API credit Worker's claude runs under BAT's wrapper `scripts/bat-p-worker.mjs`
 * (`<node> <BAT_HELPER_DIR>/bat-p-worker.mjs --workorder <ID> --claude <claude> <claude args…>`): it checks the key
 * source, prints one readable line per tool call, reads the work order when claude ends (C-5), reports the cost
 * (C-6, `terminal:report-api-cost`) and sends `<ID> 需要協助` when the work order did not reach a final status.
 * Contract C-5 / C-6 (D1041, CT reply): docs/agent-guide/api-credit-mode.md「API 額度 Worker 包裝程式」.
 */
export const CREDIT_WORKER_WRAPPER_SCRIPT = 'bat-p-worker.mjs'
/** The wrapper's flag after which every argument is claude's (its first = the claude to run). */
export const CREDIT_WORKER_WRAPPER_CLAUDE_FLAG = '--claude'

/** C-6 ①: the helper channel the wrapper reports with (worker capability, the target is the caller itself). */
export const API_COST_REPORT_CHANNEL = 'terminal:report-api-cost'

/** The wrapper's reason codes (contract table「原因代號」; `scripts/bat-p-worker.mjs` keeps a copy). */
export type ApiWorkerReason =
  | 'credit-exhausted'
  | 'budget-reached'
  | 'max-turns'
  | 'permission-denied'
  | 'question-pending'
  | 'key-source-mismatch'
  | 'claude-error'
  | 'incomplete'
  | 'ok'
export const API_WORKER_REASONS: readonly ApiWorkerReason[] = [
  'credit-exhausted', 'budget-reached', 'max-turns', 'permission-denied', 'question-pending',
  'key-source-mismatch', 'claude-error', 'incomplete', 'ok',
]

/**
 * C-6 ①: what `terminal:get-state` carries for an API credit Worker tab (`apiCost`; no other tab has the key).
 * `usd` = claude's `total_cost_usd` (a local estimate: `estimate` is always true); `final: false` while the wrapper
 * runs, `true` once it ended (the amount no longer changes). Main memory only, dropped when the PTY ends.
 */
export interface ApiCost {
  usd: number | null
  estimate: true
  reason: ApiWorkerReason | null
  final: boolean
  turns: number | null
}

/** Upper bounds of a report (anything above is a malformed report, never stored). */
export const API_COST_MAX_USD = 100_000
export const API_COST_MAX_TURNS = 1_000_000

function isApiWorkerReason(value: unknown): value is ApiWorkerReason {
  return typeof value === 'string' && (API_WORKER_REASONS as readonly string[]).includes(value)
}

/**
 * The `terminal:report-api-cost` payload `{ final, usd?, turns?, reason? }` checked at run time (the IPC / remote frame
 * is not). `final` must be a boolean; `usd` a finite number 0…`API_COST_MAX_USD` or null; `turns` a safe integer
 * 0…`API_COST_MAX_TURNS` or null; `reason` one of `API_WORKER_REASONS` or null. Other keys are ignored.
 */
export function parseApiCostReport(raw: unknown): { ok: true; cost: ApiCost } | { ok: false; error: string } {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return { ok: false, error: 'payload' }
  const p = raw as Record<string, unknown>
  if (typeof p.final !== 'boolean') return { ok: false, error: 'final' }
  const usd = p.usd === undefined || p.usd === null ? null : p.usd
  if (usd !== null && !(typeof usd === 'number' && Number.isFinite(usd) && usd >= 0 && usd <= API_COST_MAX_USD)) return { ok: false, error: 'usd' }
  const turns = p.turns === undefined || p.turns === null ? null : p.turns
  if (turns !== null && !(typeof turns === 'number' && Number.isSafeInteger(turns) && turns >= 0 && turns <= API_COST_MAX_TURNS)) return { ok: false, error: 'turns' }
  const reason = p.reason === undefined || p.reason === null ? null : p.reason
  if (reason !== null && !isApiWorkerReason(reason)) return { ok: false, error: 'reason' }
  return { ok: true, cost: { usd: usd as number | null, estimate: true, reason, final: p.final, turns: turns as number | null } }
}

/** C-6 ②: how long `--close-worker` waits past its due time for the wrapper's `final: true` (then the usual rules). */
export const API_WORKER_CLOSE_MAX_WAIT_MS = 30 * 60_000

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

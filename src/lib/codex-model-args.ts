/**
 * T1060 (T1059 W1, D708): Settings "Codex default model" (`AppSettings.codexDefaultModel`) on the command line of
 * a codex-cli tab and a codex dispatch.
 *
 *   tab:      codex [elevated -c] <BAT MCP -c | --no-daemon> -m <model> <custom args>
 *   dispatch: codex <BAT MCP -c> -m <model> -c check_for_update_on_startup=false [-c projects trust] <custom args> <prompt>
 *
 * 🔴 Empty setting → nothing added: every command stays byte for byte what it was (codex uses its own
 * `config.toml`). Also nothing added when
 *   - the value is not a model id (`normalizeCodexModelSetting`: `/^[A-Za-z0-9][A-Za-z0-9._:-]*$/`, ≤ 128 chars;
 *     never lower-cased, no allow-list — `gpt-oss:20b`-style local tags pass, `/` does not),
 *   - it is a resume (`codex resume`: the resumed session keeps its own model, D708 decision 3),
 *   - the custom args already choose the model (`userArgsSetCodexModel`): `-m` / `--model` (`--model=x`, `-mx`),
 *     `-c` / `--config` setting `model=` (not `model_reasoning_effort=` / `model_provider=`), `-p` / `--profile`
 *     (a profile may carry its own model), `--oss` (the local provider's default model).
 *
 * `-m <model>`, not `-c model=…`: no TOML quoting, so Windows PowerShell 5.1 cannot strip anything (BUG-256). The value
 * goes through `quoteArgForShell` (an id that passes the check needs no quotes in pwsh / bash / cmd).
 *
 * Single implementation, called once in `withBatMcpLaunchArgs` (src/lib/bat-mcp-launch.ts, renderer tabs) and once
 * in `createAgentPromptCommandBuilder` (electron/terminal-command-handlers.ts, helper / panel dispatch). No electron /
 * DOM import (main, headless and renderer share it).
 *
 * T1061 (T1059 W2, D708): the Codex panel (Codex Agent SDK) takes the same setting for a **new** session.
 *   - `BAT_DEFAULT_CODEX_MODEL` is BAT's own fallback (`gpt-6.3-astra` since T1174; `gpt-5.5` before), the only
 *     quoted default literal of that id (a model list entry with the same id is not a default):
 *     `DEFAULT_CODEX_MODEL` in electron/codex-agent-manager.ts is this constant (the main-process fallback stays).
 *   - `codexPanelModel` is the panel's model, both the UI's first value and the `startSession` model:
 *     the tab's saved `model` → the setting (new session only) → the account catalog's first model (T1176 / BUG-287:
 *     codex's `models_cache.json`, `codexAccountCatalog`; new session only) → `BAT_DEFAULT_CODEX_MODEL`. A resumed
 *     session (`resumeSession`) never takes the setting or the catalog (D708 decision 3). 🔴 Empty setting and no
 *     cache → `BAT_DEFAULT_CODEX_MODEL`. `codexModelMissingFromCatalog`: the panel's hint (display only).
 *   - `codexPanelStartEffort`: a new session whose model does not support the starting effort is corrected once
 *     (`codexEffortForModel`, T0373) when the model list arrives, saved effort or not (T1061 Q-1 A: `addTerminal`
 *     always stores `effortLevel: 'high'`, so "no saved effort" never holds; same as `autoCorrectCodexEffort` on a
 *     model switch). Only an unsupported effort changes; a resume is never touched.
 *   - No Codex-only effort setting (D708 decision 5 A).
 */
import { quoteArgForShell, type ShellFamily } from '../utils/shell-quote'
import { CODEX_EFFORT_LEVELS, type CodexEffortLevel } from '../types'

/** The characters a model id may hold; the first one alphanumeric. */
export const CODEX_MODEL_ID_PATTERN = /^[A-Za-z0-9][A-Za-z0-9._:-]*$/

/** Longest model id taken. */
export const CODEX_MODEL_ID_MAX_LENGTH = 128

/** What the setting holds: nothing, a usable model id, or something that is not one. */
export type CodexModelSetting =
  | { kind: 'empty' }
  | { kind: 'valid'; model: string }
  | { kind: 'invalid' }

/** Reads the setting: trimmed; empty → `empty`; a model id → `valid` (as written); anything else → `invalid`. */
export function normalizeCodexModelSetting(value: unknown): CodexModelSetting {
  if (value === undefined || value === null) return { kind: 'empty' }
  if (typeof value !== 'string') return { kind: 'invalid' }
  const model = value.trim()
  if (!model) return { kind: 'empty' }
  if (model.length > CODEX_MODEL_ID_MAX_LENGTH || !CODEX_MODEL_ID_PATTERN.test(model)) return { kind: 'invalid' }
  return { kind: 'valid', model }
}

/** `-m` / `--model` (also `--model=x`, `-mx`). */
const USER_MODEL_FLAG = /(?:^|\s)(?:--model(?=[\s=]|$)|-m)/
/** A `model` key set in a `-c` / `--config` value (`-c model=x`, `-c 'model="x"'`, `--config=model=x`). */
const USER_MODEL_KEY = /(?:^|[\s"'=])model\s*=/
/** `-p` / `--profile` (also `--profile=x`, `-px`). */
const USER_PROFILE_FLAG = /(?:^|\s)(?:--profile(?=[\s=]|$)|-p)/
/** `--oss`. */
const USER_OSS_FLAG = /(?:^|\s)--oss(?=[\s=]|$)/

/** Why the custom args leave the model alone, or null when they do not choose one. */
export function userArgsCodexModelReason(extraArgs: string | null | undefined): 'user-model-arg' | 'user-profile-arg' | 'user-oss-arg' | null {
  const args = extraArgs ?? ''
  if (USER_MODEL_FLAG.test(args) || USER_MODEL_KEY.test(args)) return 'user-model-arg'
  if (USER_PROFILE_FLAG.test(args)) return 'user-profile-arg'
  if (USER_OSS_FLAG.test(args)) return 'user-oss-arg'
  return null
}

/** Whether the user's own custom args choose codex's model (then BAT adds no `-m`). */
export function userArgsSetCodexModel(extraArgs: string | null | undefined): boolean {
  return userArgsCodexModelReason(extraArgs) !== null
}

/** Why BAT did / did not add `-m` (the `[agent-command] codex model … decision=<decision>` log). */
export type CodexModelDecision =
  | 'setting'
  | 'none'
  | 'skipped(invalid)'
  | 'skipped(resume)'
  | 'skipped(user-model-arg)'
  | 'skipped(user-profile-arg)'
  | 'skipped(user-oss-arg)'

export interface CodexModelLaunchArg {
  /** `-m <quoted model>`, or null when BAT adds none. */
  arg: string | null
  decision: CodexModelDecision
  /** The model id of `arg` (a model id is not a secret; logged as is). */
  model?: string
}

/** BAT's `-m` for a codex launch with these custom args. */
export function codexModelLaunchArg(
  setting: unknown,
  extraArgs: string | null | undefined,
  shellFamily: ShellFamily,
  opts?: { resume?: boolean },
): CodexModelLaunchArg {
  const normalized = normalizeCodexModelSetting(setting)
  if (normalized.kind === 'empty') return { arg: null, decision: 'none' }
  if (normalized.kind === 'invalid') return { arg: null, decision: 'skipped(invalid)' }
  if (opts?.resume) return { arg: null, decision: 'skipped(resume)', model: normalized.model }
  const userReason = userArgsCodexModelReason(extraArgs)
  if (userReason) return { arg: null, decision: `skipped(${userReason})`, model: normalized.model }
  return { arg: `-m ${quoteArgForShell(normalized.model, shellFamily)}`, decision: 'setting', model: normalized.model }
}

/** The log line of a decision (no custom args, no token). */
export function codexModelLogLine(where: string, result: CodexModelLaunchArg): string {
  return `[agent-command] codex model ${where} decision=${result.decision}${result.model ? ` model=${result.model}` : ''}`
}

/**
 * BAT's fallback Codex model (Codex panel, main-process `DEFAULT_CODEX_MODEL`): used when nothing else chooses one.
 * T1174 (U-272 A): `gpt-6.3-astra`, the embedded codex 0.179.0 catalog's own default (priority 1); `gpt-5.5` is
 * Legacy there. Codex CLI tabs and dispatch never use it (empty setting → no `-m`).
 */
export const BAT_DEFAULT_CODEX_MODEL = 'gpt-6.3-astra'

/** A model list entry as `getSupportedModels` returns it (`source: 'cache'` = codex's `models_cache.json`). */
export interface CodexListedModel {
  value: string
  source?: string
}

/**
 * T1176 (BUG-287): the account catalog — the model ids of codex's `models_cache.json` in the codex home, as
 * `getSupportedModels` returns them (`source: 'cache'`: parsed by `parseCodexModelsCache`, visible entries only, in
 * priority order; electron/codex-models.ts). null when the list is BAT's built-in one (no cache, an unreadable cache,
 * no visible entry), empty, or not known yet. No second parser: this only reads what that one produced.
 */
export function codexAccountCatalog(models: readonly CodexListedModel[] | null | undefined): string[] | null {
  if (!Array.isArray(models)) return null
  const ids: string[] = []
  for (const m of models) {
    if (m && m.source === 'cache' && typeof m.value === 'string' && m.value && !ids.includes(m.value)) ids.push(m.value)
  }
  return ids.length > 0 ? ids : null
}

/** Where the Codex panel's model came from. */
export type CodexPanelModelSource = 'saved' | 'setting' | 'catalog' | 'builtin'

/**
 * The Codex panel's model (T1061, T1176): the UI's first value and the model `startSession` gets.
 *   saved `model` of the tab → the setting (`normalizeCodexModelSetting`, new session only) → the account catalog's
 *   first model (`catalog`, `codexAccountCatalog`; new session only) → `BAT_DEFAULT_CODEX_MODEL`.
 * `resume: true` (the tab has a saved SDK session) → neither the setting nor the catalog is used (D708 decision 3).
 * `source: 'builtin'` on a new session = "no saved model, no setting": the panel then asks for the catalog first.
 */
export function codexPanelModelChoice(
  savedModel: string | null | undefined,
  setting: unknown,
  opts?: { resume?: boolean; catalog?: readonly string[] | null },
): { model: string; source: CodexPanelModelSource } {
  if (typeof savedModel === 'string' && savedModel) return { model: savedModel, source: 'saved' }
  if (!opts?.resume) {
    const normalized = normalizeCodexModelSetting(setting)
    if (normalized.kind === 'valid') return { model: normalized.model, source: 'setting' }
    const first = opts?.catalog?.[0]
    if (typeof first === 'string' && first) return { model: first, source: 'catalog' }
  }
  return { model: BAT_DEFAULT_CODEX_MODEL, source: 'builtin' }
}

/** `codexPanelModelChoice(...).model`. */
export function codexPanelModel(
  savedModel: string | null | undefined,
  setting: unknown,
  opts?: { resume?: boolean; catalog?: readonly string[] | null },
): string {
  return codexPanelModelChoice(savedModel, setting, opts).model
}

/**
 * T1176: whether the panel shows "this account's model list has no <model>": the catalog is known (a cache list) and
 * the model is not in it. No catalog (BAT's built-in list, or not loaded yet) or no model → false. Display only: the
 * panel never changes the model or blocks sending because of it.
 */
export function codexModelMissingFromCatalog(model: string | null | undefined, catalog: readonly string[] | null | undefined): boolean {
  if (!model || !catalog || catalog.length === 0) return false
  return !catalog.includes(model)
}

/** What `codexEffortForModel` reads of a model list entry. */
export interface CodexEffortModel {
  efforts?: readonly string[]
  defaultEffort?: string
}

/**
 * T0373: effort to switch to when `current` is not supported by `model`; undefined = keep it (also when the
 * model lists no efforts). Prefers the model's defaultEffort, else the supported level closest to `medium`
 * (on a tie the lower one).
 */
export function codexEffortForModel(model: CodexEffortModel | undefined, current: string): string | undefined {
  const supported = (model?.efforts ?? []).filter(e => CODEX_EFFORT_LEVELS.includes(e as CodexEffortLevel))
  if (supported.length === 0 || supported.includes(current)) return undefined
  const fallback = model?.defaultEffort
  if (fallback && CODEX_EFFORT_LEVELS.includes(fallback as CodexEffortLevel)) return fallback
  const rank = (e: string) => CODEX_EFFORT_LEVELS.indexOf(e as CodexEffortLevel)
  const medium = rank('medium')
  return supported.reduce((best, e) => {
    const d = Math.abs(rank(e) - medium)
    const bestD = Math.abs(rank(best) - medium)
    return d < bestD || (d === bestD && rank(e) < rank(best)) ? e : best
  })
}

/**
 * T1061: the one effort correction of a new Codex panel session, made when the model list arrives.
 * undefined (no change) for a resume, or when the model supports `effort` (or lists none); otherwise
 * `codexEffortForModel`'s choice. A saved effort does not matter (T1061 Q-1 A): the tab always has one.
 */
export function codexPanelStartEffort(input: {
  resume: boolean
  model: CodexEffortModel | undefined
  effort: string
}): string | undefined {
  if (input.resume) return undefined
  return codexEffortForModel(input.model, input.effort)
}

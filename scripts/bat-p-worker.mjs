#!/usr/bin/env node
// scripts/bat-p-worker.mjs
// PLAN-079 W2 / T1166: the wrapper an API credit Worker's claude runs under (BAT ↔ CT contract C-5 / C-6, D1041).
//
// A Tower's `bat-terminal.mjs … --skill ct-exec --workorder <ID> --credit api` opens an API credit Worker tab (W1,
// T1165) whose command is (electron/terminal-command-handlers.ts `creditWorkerWrapperCommand`):
//
//   <node> <BAT_HELPER_DIR>/bat-p-worker.mjs --workorder <ID> --claude <claude> <claude args…>
//
// Everything after `--claude` is the W1 claude command, unchanged (`<claude> --mcp-config=… --settings=… --name=… <custom
// args> -p --permission-prompts none --output-format stream-json --verbose --max-budget-usd <n> [--model <id>] '/ct-exec <ID>'`). This script:
//
//   1. reports `final: false` (`terminal:report-api-cost`, the tab's own worker capability) — from now on the tab's
//      `--close-worker` waits for the final report (C-6 ②);
//   2. runs claude (`spawn` + an argument array, never a shell; stdin ignored, stderr passed through) and reads its
//      stream JSON: the init event's `apiKeySource` must be `ANTHROPIC_API_KEY`, else claude is ended at once
//      (`key-source-mismatch`, as tools/api-prep/lib/common.mjs); one short line per tool call, the final turns / cost;
//   3. when claude ends: reads the work order's frontmatter `status` (C-5 ①: `$CT_HOME/_ct-workorders/` when CT_HOME is
//      set, else the `_ct-workorders/` of the repo the cwd is in — never the worktree's copy; `<ID>-*.md`, then
//      `_archive/workorders/`), classifies the reason, reports `final: true` (C-6 ①);
//   4. only when the status is PENDING / IN_PROGRESS, or the work order cannot be read / parsed, or (T1167, C-5 ②
//      corrected) it cannot be found / has duplicates AND claude failed midway (`CLAUDE_FAILURE_REASONS`), sends
//      `<ID> 需要協助` through bat-notify.mjs (`--source <ID>`; `--submit` when CT_MODE=yolo; CT_MODE=off or no BAT
//      notify env → the manual message is printed instead; C-5 ③);
//   5. prints `api-worker: <reason> (usd <n>, turns <n>, exit <n>)` as its last line and exits with claude's exit code
//      (`key-source-mismatch`: 1). It never ends the shell.
//
// 🔴 PLAN-078 principle 2: this script never reads, prints or logs the key (it looks at the init event's `apiKeySource`
// name only). bat-scripts.log gets the work order id, reason codes and numbers only — never model output, tool
// arguments or file contents. Printed progress lines carry a tool name and a short target (a file name, a command's
// first word), control characters removed.
//
// Zero external dependencies — Node.js 18+ built-in modules only.

import { spawn as spawnChild } from 'child_process'
import { existsSync, readdirSync, readFileSync, realpathSync, statSync } from 'fs'
import { basename, dirname, isAbsolute, join, resolve } from 'path'
import { fileURLToPath } from 'url'
import { logEvent } from './_bat-logger.mjs'
import { BatConnection } from './bat-mcp.mjs'

export const VERSION = '1.0.0'

// ⚠️ Copies of src/lib/credit-mode.ts (API_COST_REPORT_CHANNEL, API_WORKER_REASONS, CREDIT_WORKER_WRAPPER_CLAUDE_FLAG):
// no module path is shared with the helper scripts; scripts/__tests__/bat-p-worker.test.mjs checks both sides agree.
export const API_COST_REPORT_CHANNEL = 'terminal:report-api-cost'
export const API_WORKER_REASONS = [
  'credit-exhausted', 'budget-reached', 'max-turns', 'permission-denied', 'question-pending',
  'key-source-mismatch', 'claude-error', 'incomplete', 'ok',
]
export const CLAUDE_FLAG = '--claude'
export const REQUIRED_KEY_SOURCE = 'ANTHROPIC_API_KEY'
/** C-5 ②: the statuses for which the wrapper sends `<ID> 需要協助` (and any work order it cannot read). */
export const UNFINISHED_STATUSES = ['PENDING', 'IN_PROGRESS']
/** Same grammar as `--workorder` (scripts/bat-terminal.mjs, electron/close-worker.ts). */
export const WORKORDER_ID_PATTERN = /^(?:[A-Z]{2,4}-)?T\d+$/
export const REPORT_TIMEOUT_MS = 3000
export const NOTIFY_TIMEOUT_MS = 120_000
/** The work order is read up to this size (frontmatter only; a larger file is read up to here). */
export const WORKORDER_READ_MAX_BYTES = 1024 * 1024
/** Width of a progress line's target / of a printed message line. */
export const TARGET_MAX_CHARS = 60
export const TEXT_MAX_CHARS = 160

// ── arguments ────────────────────────────────────────────────────────────

/** `--workorder <ID> --claude <claude> [claude args…]` → `{ workorder, claude, claudeArgs }` or `{ error }`. */
export function parseWrapperArgs(argv) {
  let workorder = null
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i]
    if (arg === CLAUDE_FLAG) {
      const claude = argv[i + 1]
      if (!claude) return { error: `${CLAUDE_FLAG} needs the claude to run` }
      if (!workorder) return { error: '--workorder <ID> is required (before --claude)' }
      return { workorder, claude, claudeArgs: argv.slice(i + 2) }
    }
    if (arg === '--workorder') {
      const value = typeof argv[i + 1] === 'string' ? argv[i + 1].trim().toUpperCase() : ''
      if (!WORKORDER_ID_PATTERN.test(value)) return { error: `invalid --workorder '${String(argv[i + 1] ?? '')}'` }
      workorder = value
      i++
      continue
    }
    return { error: `unknown argument '${String(arg).slice(0, 40)}'` }
  }
  return { error: `${CLAUDE_FLAG} <claude> [args…] is required` }
}

// ── claude executable ────────────────────────────────────────────────────

/**
 * The file to spawn for `launch` (what the dispatch command had: an absolute path, or a bare `claude`). A path is used
 * as it is. A bare name is looked up on PATH (Windows: `.exe` / `.com` first; an npm `claude.cmd` shim → the
 * `@anthropic-ai/claude-code` package's `bin/claude.exe` beside it, since a `.cmd` cannot be spawned without a shell).
 * null = not found.
 */
export function resolveClaudeExecutable(launch, { env = process.env, platform = process.platform, exists = existsSync } = {}) {
  if (!launch) return null
  if (isAbsolute(launch) || launch.includes('/') || launch.includes('\\')) return launch
  const pathValue = env.PATH ?? env.Path ?? ''
  const dirs = pathValue.split(platform === 'win32' ? ';' : ':').filter(Boolean)
  if (platform !== 'win32') {
    for (const dir of dirs) {
      const file = join(dir, launch)
      if (exists(file)) return file
    }
    return null
  }
  const hasExt = /\.[A-Za-z0-9]+$/.test(launch)
  for (const dir of dirs) {
    for (const ext of hasExt ? [''] : ['.exe', '.com']) {
      const file = join(dir, `${launch}${ext}`)
      if (exists(file) && !/\.(?:cmd|bat)$/i.test(file)) return file
    }
  }
  for (const dir of dirs) {
    if (exists(join(dir, `${launch.replace(/\.(?:cmd|bat)$/i, '')}.cmd`))) {
      const shimTarget = join(dir, 'node_modules', '@anthropic-ai', 'claude-code', 'bin', 'claude.exe')
      if (exists(shimTarget)) return shimTarget
    }
  }
  return null
}

// ── work order (C-5 ①) ───────────────────────────────────────────────────

/** The directory whose `_ct-workorders/` holds the work order: `CT_HOME`, else the repo (a `.git` above) of `cwd`. */
export function workorderRoot({ env = process.env, cwd = process.cwd(), exists = existsSync } = {}) {
  const ctHome = typeof env.CT_HOME === 'string' ? env.CT_HOME.trim() : ''
  if (ctHome) return ctHome
  let dir = resolve(cwd)
  for (;;) {
    if (exists(join(dir, '.git'))) return dir
    const parent = dirname(dir)
    if (parent === dir) return null
    dir = parent
  }
}

/**
 * `{ file }` — the work order `<ID>-*.md` in `<root>/_ct-workorders/` (else `<root>/_ct-workorders/_archive/workorders/`),
 * or `{ problem: 'not-found' | 'ambiguous' }`.
 */
export function findWorkorderFile(id, root, { readdir = readdirSync } = {}) {
  if (!root) return { problem: 'not-found' }
  const prefix = `${id}-`
  for (const dir of [join(root, '_ct-workorders'), join(root, '_ct-workorders', '_archive', 'workorders')]) {
    let names
    try {
      names = readdir(dir)
    } catch {
      continue
    }
    const hits = names.filter(name => typeof name === 'string' && name.startsWith(prefix) && name.endsWith('.md'))
    if (hits.length === 1) return { file: join(dir, hits[0]) }
    if (hits.length > 1) return { problem: 'ambiguous' }
  }
  return { problem: 'not-found' }
}

/** The frontmatter `status` of a work order's text (upper case), or null (no frontmatter / no status / not a word). */
export function frontmatterStatus(text) {
  if (typeof text !== 'string') return null
  const lines = text.replace(/^﻿/, '').split(/\r?\n/)
  if (lines[0]?.trim() !== '---') return null
  for (let i = 1; i < lines.length; i++) {
    const line = lines[i]
    if (line.trim() === '---' || line.trim() === '...') return null
    const m = /^status:\s*(.*)$/.exec(line)
    if (!m) continue
    let value = m[1].replace(/\s+#.*$/, '').trim()
    if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) value = value.slice(1, -1).trim()
    value = value.toUpperCase()
    return /^[A-Z][A-Z_]*$/.test(value) ? value : null
  }
  return null
}

/** `{ status }` or `{ status: null, problem: 'not-found' | 'ambiguous' | 'unreadable' | 'unparsable' }`. */
export function readWorkorderStatus(id, { env = process.env, cwd = process.cwd(), exists = existsSync, readdir = readdirSync, readFile = readFileSync, stat = statSync } = {}) {
  const found = findWorkorderFile(id, workorderRoot({ env, cwd, exists }), { readdir })
  if (!found.file) return { status: null, problem: found.problem }
  let text
  try {
    const size = stat(found.file).size
    const buffer = readFile(found.file)
    text = (size > WORKORDER_READ_MAX_BYTES ? buffer.subarray(0, WORKORDER_READ_MAX_BYTES) : buffer).toString('utf8')
  } catch {
    return { status: null, problem: 'unreadable' }
  }
  const status = frontmatterStatus(text)
  return status ? { status } : { status: null, problem: 'unparsable' }
}

/** C-5 ②: whether the work order read is not final (PENDING / IN_PROGRESS, or not found / read / parsed). */
export function needsHelp(read) {
  return !read || !read.status || UNFINISHED_STATUSES.includes(read.status)
}

/**
 * PLAN-079 W3 / T1167 (C-5 ② corrected, HANDOVER addendum #3, CT D1246): reasons where claude did not end on its own —
 * with a work order that cannot be found or has duplicates, the wrapper still sends `需要協助` (CT print ⑤'s Worker
 * cannot have sent one). Copy of the contract list; the other reasons (ok, incomplete, permission-denied,
 * question-pending) mean claude ran to its end, and CT print ⑤'s Worker sends it.
 */
export const CLAUDE_FAILURE_REASONS = ['key-source-mismatch', 'claude-error', 'credit-exhausted', 'budget-reached', 'max-turns']

/** The work order problems where only a claude failure makes the wrapper notify (T1167). */
export const NOT_LOCATED_PROBLEMS = ['not-found', 'ambiguous']

/**
 * C-5 ② (T1167 corrected): whether the wrapper sends `<ID> 需要協助` — the work order is PENDING / IN_PROGRESS, or
 * cannot be read / parsed (as before); not found / duplicates → only when claude failed midway (`reason` in
 * `CLAUDE_FAILURE_REASONS`). A final status: never.
 */
export function shouldSendHelp(read, reason) {
  if (!needsHelp(read)) return false
  if (read && !read.status && NOT_LOCATED_PROBLEMS.includes(read.problem)) return CLAUDE_FAILURE_REASONS.includes(reason)
  return true
}

// ── reason (contract table「原因代號」) ──────────────────────────────────

const CREDIT_PATTERN = /credit balance is too low|reached your specified (?:workspace )?api usage limits?|spend(?:ing)? limit|enforced_spend_limit|insufficient (?:credit|balance)/i
const QUESTION_PATTERN = /[?？]|請(?:選擇|確認|回覆|決定|告訴|問)|要選|哪一個|which (?:option|one)|would you like|do you want|please (?:choose|confirm|select|reply|let me know)/i

/** Whether `text` (the last assistant message) ends by asking someone something (its last 400 characters). */
export function asksQuestion(text) {
  if (typeof text !== 'string' || !text.trim()) return false
  return QUESTION_PATTERN.test(text.trim().slice(-400))
}

/**
 * The reason code, from what the run left (T1164 r1–r6 field shapes): `keySourceMismatch`, `read` (the work order),
 * `result` (claude's `result` event, or null), `lastText` (the last assistant text), `apiError` (an assistant
 * message's `error` code), `askedUser` (the model called AskUserQuestion), `exitCode`, `spawnFailed`. Order: key-source-mismatch → ok (the work order is final) →
 * credit-exhausted → budget-reached → max-turns → question-pending (AskUserQuestion called / refused) → permission-denied →
 * question-pending (the last message asks) → claude-error → incomplete.
 */
export function classifyReason({ keySourceMismatch = false, read = null, result = null, lastText = '', apiError = null, askedUser = false, exitCode = 0, spawnFailed = false } = {}) {
  if (keySourceMismatch) return 'key-source-mismatch'
  if (!needsHelp(read)) return 'ok'
  const resultText = result && typeof result.result === 'string' ? result.result : ''
  const errors = Array.isArray(result?.errors) ? result.errors.filter(e => typeof e === 'string').join('\n') : ''
  if (apiError === 'billing_error' || ((result?.is_error || apiError) && CREDIT_PATTERN.test(`${resultText}\n${lastText}\n${errors}`))) return 'credit-exhausted'
  if (result?.subtype === 'error_max_budget_usd' || result?.terminal_reason === 'budget_exhausted') return 'budget-reached'
  if (result?.subtype === 'error_max_turns' || result?.terminal_reason === 'max_turns') return 'max-turns'
  const denials = Array.isArray(result?.permission_denials) ? result.permission_denials : []
  // T1166 Q-3 (a): under `-p` AskUserQuestion is not offered at all ("No such tool available"), so a call to it is the
  // model asking the user (`askedUser`); a permission denial of it (other claude versions) counts the same
  if (askedUser || denials.some(d => d && d.tool_name === 'AskUserQuestion')) return 'question-pending'
  if (denials.length > 0) return 'permission-denied'
  if (result && !result.is_error && asksQuestion(resultText || lastText)) return 'question-pending'
  if (spawnFailed || !result || result.is_error || exitCode !== 0) return 'claude-error'
  return 'incomplete'
}

// ── progress lines ───────────────────────────────────────────────────────

/** One line of model / tool text for the terminal: control characters → spaces, cut to `max`. */
export function printable(text, max = TEXT_MAX_CHARS) {
  // eslint-disable-next-line no-control-regex
  const flat = String(text ?? '').replace(/[\u0000-\u001f\u007f-\u009f]+/g, ' ').replace(/\s+/g, ' ').trim()
  return flat.length > max ? `${flat.slice(0, max - 1)}…` : flat
}

/** The short target of a tool call: a file's name, a command's first word, a pattern, a host, a skill … ('' = none). */
export function toolTarget(name, input) {
  if (!input || typeof input !== 'object') return ''
  const file = input.file_path ?? input.notebook_path ?? input.path
  if (typeof file === 'string' && file) return basename(file.replace(/\\/g, '/'))
  if (typeof input.command === 'string' && input.command.trim()) return input.command.trim().split(/\s+/)[0]
  if (typeof input.skill === 'string') return input.skill
  if (typeof input.pattern === 'string') return input.pattern
  if (typeof input.url === 'string') {
    try {
      return new URL(input.url).host
    } catch {
      return ''
    }
  }
  if (typeof input.subagent_type === 'string') return input.subagent_type
  if (typeof input.query === 'string') return input.query
  return ''
}

/** `  - <Tool> <target>` for one `tool_use` block. */
export function toolLine(block) {
  const name = printable(block?.name ?? 'tool', 40)
  const target = printable(toolTarget(block?.name, block?.input), TARGET_MAX_CHARS)
  return `  - ${name}${target ? ` ${target}` : ''}`
}

function formatUsd(usd) {
  return typeof usd === 'number' && Number.isFinite(usd) ? String(Number(usd.toFixed(4))) : 'n/a'
}

/** The wrapper's last line. */
export function finalLine({ reason, usd, turns, exitCode }) {
  return `api-worker: ${reason} (usd ${formatUsd(usd)}, turns ${typeof turns === 'number' ? turns : 'n/a'}, exit ${exitCode})`
}

/**
 * Reads claude's stream JSON line by line. `onLine(event)` gets every parsed event; the returned object keeps what the
 * reason needs (init, result, last assistant text, an assistant `error` code).
 */
export function createStreamState() {
  return { init: null, result: null, lastText: '', apiError: null, askedUser: false, toolCalls: 0 }
}

/** Applies one stream JSON event to `state` and returns the lines to print for it. */
export function applyStreamEvent(state, event) {
  const lines = []
  if (!event || typeof event !== 'object') return lines
  if (event.type === 'system' && event.subtype === 'init') {
    if (!state.init) state.init = event
    return lines
  }
  if (event.type === 'assistant' && event.message && Array.isArray(event.message.content)) {
    if (typeof event.error === 'string') state.apiError = event.error
    const texts = []
    for (const block of event.message.content) {
      if (block?.type === 'tool_use') {
        state.toolCalls++
        if (block.name === 'AskUserQuestion') state.askedUser = true
        lines.push(toolLine(block))
      } else if (block?.type === 'text' && typeof block.text === 'string' && block.text.trim()) {
        texts.push(block.text)
      }
    }
    if (texts.length > 0) {
      state.lastText = texts.join('\n')
      lines.push(`  · ${printable(state.lastText)}`)
    }
    return lines
  }
  if (event.type === 'result') {
    // T1166 Q-3: `-p` may end with more than one `result` (a background task finishing starts another turn).
    // `total_cost_usd` / `modelUsage` are the session's running totals (the last one counts); `num_turns` and
    // `permission_denials` are per result (summed / joined); an error subtype of an earlier result is kept.
    const previous = state.result
    if (!previous) {
      state.result = event
    } else {
      const turns = [previous.num_turns, event.num_turns].filter(Number.isSafeInteger)
      const denials = [...(Array.isArray(previous.permission_denials) ? previous.permission_denials : []), ...(Array.isArray(event.permission_denials) ? event.permission_denials : [])]
      const errorSubtype = previous.subtype && previous.subtype !== 'success' ? previous.subtype : null
      state.result = {
        ...event,
        ...(turns.length > 0 ? { num_turns: turns.reduce((a, b) => a + b, 0) } : {}),
        permission_denials: denials,
        ...(errorSubtype && event.subtype === 'success' ? { subtype: errorSubtype, terminal_reason: previous.terminal_reason } : {}),
      }
      state.results = (state.results ?? 1) + 1
    }
    lines.push(`api-worker: claude ended — turns ${typeof state.result.num_turns === 'number' ? state.result.num_turns : 'n/a'}, usd ${formatUsd(event.total_cost_usd)} (${printable(event.subtype ?? 'n/a', 40)}${event.is_error ? ', error' : ''})`)
  }
  return lines
}

// ── reporting / notify ───────────────────────────────────────────────────

/** C-6 ①: one `terminal:report-api-cost`; `{ ok, code? }`, never throws. No BAT endpoint → `{ ok: false, code: 'not-in-bat' }`. */
export async function reportApiCost(cost, { env = process.env, connection } = {}) {
  if (!connection && (!env.BAT_REMOTE_PORT || !env.BAT_REMOTE_TOKEN)) return { ok: false, code: 'not-in-bat' }
  const conn = connection ?? new BatConnection({ port: env.BAT_REMOTE_PORT, token: env.BAT_REMOTE_TOKEN, clientName: 'bat-p-worker' })
  try {
    const outcome = await conn.invoke(API_COST_REPORT_CHANNEL, [cost], REPORT_TIMEOUT_MS)
    if (!outcome.ok) return { ok: false, code: outcome.code ?? 'ERROR' }
    const value = outcome.result
    if (value && typeof value === 'object' && value.ok === false) return { ok: false, code: typeof value.code === 'string' ? value.code : 'ERROR' }
    return { ok: true }
  } catch {
    return { ok: false, code: 'ERROR' }
  } finally {
    if (!connection) {
      try { conn.close() } catch { /* ignore */ }
    }
  }
}

/**
 * C-5 ③: how `<ID> 需要協助` is sent — `{ mode: 'notify', args }` (bat-notify.mjs arguments; `--submit` when
 * CT_MODE=yolo, as ct-exec) or `{ mode: 'manual', why }` (CT_MODE=off, or no BAT notify env: the message is printed).
 */
export function notifyPlan(id, env = process.env) {
  const message = `${id} 需要協助`
  const mode = typeof env.CT_MODE === 'string' ? env.CT_MODE.trim().toLowerCase() : ''
  if (mode === 'off') return { mode: 'manual', why: 'CT_MODE=off', message }
  if (!env.BAT_TOWER_TERMINAL_ID || !env.BAT_REMOTE_PORT || !env.BAT_REMOTE_TOKEN) return { mode: 'manual', why: 'no BAT notify env', message }
  return {
    mode: 'notify',
    message,
    submit: mode === 'yolo',
    args: ['--source', id, '--target', env.BAT_TOWER_TERMINAL_ID, ...(mode === 'yolo' ? ['--submit'] : []), message],
  }
}

/** Runs bat-notify.mjs (beside this script) with `args`; resolves its exit code (null = could not run / timed out). */
export function runNotify(args, { spawn = spawnChild, nodePath = process.execPath, scriptDir = dirname(fileURLToPath(import.meta.url)), env = process.env, timeoutMs = NOTIFY_TIMEOUT_MS } = {}) {
  return new Promise((resolvePromise) => {
    let child
    try {
      child = spawn(nodePath, [join(scriptDir, 'bat-notify.mjs'), ...args], { stdio: ['ignore', 'ignore', 'ignore'], env, windowsHide: true })
    } catch {
      resolvePromise(null)
      return
    }
    let done = false
    const finish = (code) => {
      if (done) return
      done = true
      clearTimeout(timer)
      resolvePromise(code)
    }
    const timer = setTimeout(() => {
      try { child.kill() } catch { /* ignore */ }
      finish(null)
    }, timeoutMs)
    child.on('error', () => finish(null))
    child.on('exit', (code) => finish(typeof code === 'number' ? code : null))
  })
}

// ── run ──────────────────────────────────────────────────────────────────

/**
 * The whole run; resolves the wrapper's exit code. `deps` (tests): `spawn`, `env`, `cwd`, `print`, `log`,
 * `report(cost)`, `notify(args)`, `readStatus(id)`, `resolveClaude(launch)`.
 */
export async function runWorker(argv, deps = {}) {
  const env = deps.env ?? process.env
  const cwd = deps.cwd ?? process.cwd()
  const print = deps.print ?? (line => process.stdout.write(`${line}\n`))
  const log = deps.log ?? ((event, data) => logEvent('bat-p-worker', event, data))
  const report = deps.report ?? (cost => reportApiCost(cost, { env }))
  const notify = deps.notify ?? (args => runNotify(args, { env }))
  const readStatus = deps.readStatus ?? (id => readWorkorderStatus(id, { env, cwd }))
  const resolveClaude = deps.resolveClaude ?? (launch => resolveClaudeExecutable(launch, { env }))
  const spawn = deps.spawn ?? spawnChild

  const parsed = parseWrapperArgs(argv)
  if (parsed.error) {
    print(`api-worker: usage error: ${parsed.error}`)
    print('Usage: bat-p-worker.mjs --workorder <ID> --claude <claude> [claude args…]')
    log('exit', { code: 2, reason: 'usage' })
    return 2
  }
  const { workorder } = parsed
  const terminalId = env.BAT_TERMINAL_ID ?? null
  log('start', { version: VERSION, workorder, terminalId, ctHome: Boolean(env.CT_HOME) })
  print(`api-worker: ${workorder} — claude -p on the API credit (BAT wrapper ${VERSION})`)

  const started = await report({ final: false, usd: null, turns: null, reason: null })
  log('report', { workorder, final: false, result: started.ok ? 'ok' : started.code })

  const state = createStreamState()
  let keySourceMismatch = false
  let spawnFailed = false
  let exitCode = 1
  const file = resolveClaude(parsed.claude)
  if (!file) {
    spawnFailed = true
    print('api-worker: claude was not found (the dispatch command named it, but it is not on this PATH)')
  } else {
    exitCode = await new Promise((resolveExit) => {
      let child
      try {
        child = spawn(file, parsed.claudeArgs, { stdio: ['ignore', 'pipe', 'inherit'], env, cwd, windowsHide: false })
      } catch {
        spawnFailed = true
        resolveExit(1)
        return
      }
      let buffer = ''
      const onLine = (line) => {
        if (!line.trim()) return
        let event
        try {
          event = JSON.parse(line)
        } catch {
          print(`  ${printable(line)}`)
          return
        }
        const hadInit = Boolean(state.init)
        for (const out of applyStreamEvent(state, event)) print(out)
        if (!hadInit && state.init) {
          const source = state.init.apiKeySource
          if (source !== REQUIRED_KEY_SOURCE) {
            keySourceMismatch = true
            print(`api-worker: claude's apiKeySource is ${JSON.stringify(printable(source ?? null, 40))}, not ${REQUIRED_KEY_SOURCE}: stopping claude (the work order is not run)`)
            log('key-source', { workorder, ok: false })
            try { child.kill() } catch { /* ignore */ }
          } else {
            print(`api-worker: key source ${REQUIRED_KEY_SOURCE}, model ${printable(state.init.model ?? 'n/a', 60)}`)
            log('key-source', { workorder, ok: true })
          }
        }
      }
      child.stdout?.setEncoding?.('utf8')
      child.stdout?.on('data', (chunk) => {
        buffer += chunk
        let i
        while ((i = buffer.indexOf('\n')) >= 0) {
          onLine(buffer.slice(0, i))
          buffer = buffer.slice(i + 1)
        }
      })
      let settled = false
      const settle = (code) => {
        if (settled) return
        settled = true
        if (buffer.trim()) onLine(buffer)
        buffer = ''
        resolveExit(code)
      }
      child.on('error', () => {
        spawnFailed = true
        settle(1)
      })
      child.on('close', (code) => settle(typeof code === 'number' ? code : 1))
    })
  }
  if (keySourceMismatch && exitCode === 0) exitCode = 1

  const read = readStatus(workorder)
  const reason = classifyReason({ keySourceMismatch, read, result: state.result, lastText: state.lastText, apiError: state.apiError, askedUser: state.askedUser, exitCode, spawnFailed })
  const usd = typeof state.result?.total_cost_usd === 'number' && Number.isFinite(state.result.total_cost_usd) && state.result.total_cost_usd >= 0 ? state.result.total_cost_usd : null
  const turns = Number.isSafeInteger(state.result?.num_turns) && state.result.num_turns >= 0 ? state.result.num_turns : null
  const finalReport = await report({ final: true, usd, turns, reason })
  log('report', { workorder, final: true, reason, usd, turns, result: finalReport.ok ? 'ok' : finalReport.code })

  let notified = 'not-needed'
  if (shouldSendHelp(read, reason)) {
    const plan = notifyPlan(workorder, env)
    if (plan.mode === 'notify') {
      const code = await notify(plan.args)
      notified = code === 0 ? 'sent' : `failed(${code ?? 'n/a'})`
      if (code === 0) print(`api-worker: told the Tower "${plan.message}"${plan.submit ? ' (submitted)' : ' (prefilled)'}`)
      else print(`api-worker: could not notify the Tower (bat-notify exit ${code ?? 'n/a'}); send it by hand: ${plan.message}`)
    } else {
      notified = `manual(${plan.why})`
      print(`api-worker: send the Tower this message (${plan.why}): ${plan.message}`)
    }
  }
  log('end', { workorder, reason, usd, turns, exit: exitCode, status: read?.status ?? null, problem: read?.problem ?? null, notified, toolCalls: state.toolCalls })
  print(finalLine({ reason, usd, turns, exitCode }))
  return exitCode
}

function isMainModule() {
  if (!process.argv[1]) return false
  try {
    const self = realpathSync(fileURLToPath(import.meta.url))
    const entry = realpathSync(resolve(process.argv[1]))
    return process.platform === 'win32' ? self.toLowerCase() === entry.toLowerCase() : self === entry
  } catch {
    return false
  }
}

if (isMainModule()) {
  // Ctrl+C reaches claude too (same terminal): the wrapper stays to close out (report, notify) after claude ends
  process.on('SIGINT', () => {})
  runWorker(process.argv.slice(2)).then(
    code => process.exit(code),
    (err) => {
      process.stderr.write(`[bat-p-worker] ${err?.message || String(err)}\n`)
      logEvent('bat-p-worker', 'exit', { code: 1, reason: 'unhandled' })
      process.exit(1)
    },
  )
}

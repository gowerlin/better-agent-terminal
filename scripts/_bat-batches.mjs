// scripts/_bat-batches.mjs
// T1162 (PLAN-078 W6): the one implementation of the Message Batches flow and the pieces it needs.
// Zero external dependencies (Node 18+ built-ins and global fetch). Used by:
//   - scripts/bat-batch.mjs (helper shipped in the installer and the server bundle)
//   - tools/api-prep (developer tool; lib/batches.mjs, lib/redact.mjs, lib/glob.mjs and the
//     estimates in lib/common.mjs re-export or wrap this file)
// Ships with the helpers: listed in package.json build.extraResources (scripts filter) and in
// serverBundleHelperScripts (scripts/build-server-bundle.mjs); `npm run verify:helpers`.
//
// Rules (PLAN-078):
//   - The key is read from ANTHROPIC_API_KEY and only ever put in the request header: never
//     printed, logged, written, or put in an error message.
//   - Material sent to the model goes through `sanitize` first (secrets masked, home directory
//     replaced by <使用者資料夾>).
//   - `fetch` and `sleep` are injectable for tests.

import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

// ---------------------------------------------------------------------------------------------
// Errors and exit codes (same numbers as tools/api-prep EXIT)

export const BATCH_EXIT = {
  OK: 0,
  ERROR: 1,
  USAGE: 2,
  OVER_LIMIT: 3,
  NO_API_KEY: 4,
  ITEMS_FAILED: 6,
  INTERRUPTED: 130,
}

export class BatchError extends Error {
  constructor(code, message) {
    super(message)
    this.code = code
  }
}

export const NO_KEY_MESSAGE = 'Message Batches API 需要 ANTHROPIC_API_KEY：請在 API 額度分頁執行。'

export function hasApiKey(env = process.env) {
  return typeof env.ANTHROPIC_API_KEY === 'string' && env.ANTHROPIC_API_KEY.trim() !== ''
}

// ---------------------------------------------------------------------------------------------
// Estimates

/** ASCII characters counted as one token by `estimateTokens`. */
export const ASCII_CHARS_PER_TOKEN = 1.8
/** Tokens counted for every non-ASCII character by `estimateTokens`. */
export const NON_ASCII_TOKENS_PER_CHAR = 2

/**
 * Offline input token estimate (no tokenizer), meant to err high: the input cap and the worst-case
 * budget are checked against it, so it must not come out below what the API counts.
 * ASCII ≈ 1.8 characters per token, any other character ≈ 2 tokens.
 *
 * T1163 / BUG-285: the earlier rule (ASCII 3.5 per token, other 1) estimated 39,074 tokens for ten
 * Markdown work orders (mixed Chinese and English) that claude-haiku-5-5 counted as 61,981 — every
 * request about 1.6 × the estimate, so the "worst case" was below the real cost. Fitted on that run:
 * ASCII ≈ 2.1 characters per token, CJK ≈ 1.5 tokens per character. The rule above sits 19–29 %
 * above every one of those requests (scripts/__tests__/bat-batch-estimate.test.mjs).
 */
export function estimateTokens(text) {
  let ascii = 0
  let other = 0
  for (const ch of text) {
    if (ch.codePointAt(0) < 128) ascii++
    else other++
  }
  return Math.ceil(ascii / ASCII_CHARS_PER_TOKEN + other * NON_ASCII_TOKENS_PER_CHAR)
}

// USD per million tokens. A copy of the models these tools default to, from src/lib/model-pricing.ts
// (estimates only).
const PRICES = [
  { match: 'haiku-5-5', input: 0.1, output: 0.5, long: { above: 100_000, input: 0.5, output: 2.5 } },
  { match: 'opus-5-6', input: 4, output: 20 },
  { match: 'opus-5-5', input: 4, output: 20 },
  { match: 'fable-5-2', input: 8, output: 40 },
  { match: 'sonnet-5-6', input: 2, output: 10 },
  { match: 'sonnet-5-5', input: 2, output: 10 },
]

/** Models `priceFor` knows (for messages). */
export const PRICED_MODELS = PRICES.map((p) => p.match)

/** The Message Batches API charges half price. */
export const BATCHES_DISCOUNT = 0.5

/** { input, output } USD / MTok for `model` at `inputTokens`, or null when unknown. */
export function priceFor(model, inputTokens = 0) {
  const p = PRICES.find((x) => model.includes(x.match))
  if (!p) return null
  if (p.long && inputTokens > p.long.above) return { input: p.long.input, output: p.long.output }
  return { input: p.input, output: p.output }
}

/** Estimated USD, or null for an unknown model. `discount` 0.5 for the Message Batches API. */
export function estimateCost(model, inputTokens, outputTokens, discount = 1) {
  const p = priceFor(model, inputTokens)
  if (!p) return null
  return ((inputTokens * p.input + outputTokens * p.output) / 1_000_000) * discount
}

/**
 * Batches cost of `inputTokens` (one entry per request) when every request writes `outputTokens`,
 * priced per request (Haiku's long-prompt price depends on each request's own input). With
 * `outputTokens` = max_tokens this is the worst case the budget is checked against. Null for an
 * unknown model.
 */
export function batchCost(model, inputTokens, outputTokens, discount = BATCHES_DISCOUNT) {
  let sum = 0
  for (const t of inputTokens) {
    const c = estimateCost(model, t, outputTokens, discount)
    if (c === null) return null
    sum += c
  }
  return sum
}

/**
 * Totals of indexed results ({ custom_id → { usage, error } }): tokens, succeeded count, and the
 * estimated Batches cost (priced per request; null for an unknown model).
 */
export function tallyResults(results, model, discount = BATCHES_DISCOUNT) {
  let input = 0
  let output = 0
  let ok = 0
  let cost = 0
  for (const r of Object.values(results)) {
    const i = r.usage?.input_tokens ?? 0
    const o = r.usage?.output_tokens ?? 0
    input += i
    output += o
    const c = estimateCost(model, i, o, discount)
    cost = cost === null || c === null ? null : cost + c
    if (!r.error) ok++
  }
  return { input, output, ok, cost }
}

export function formatUsd(v) {
  if (v === null || v === undefined || !Number.isFinite(v)) return '不明'
  return `USD ${v < 0.01 ? v.toFixed(4) : v.toFixed(3)}`
}

// ---------------------------------------------------------------------------------------------
// Time (system clock)

/** `YYYYMMDD-HHMMSS` in local time. */
export function fileStamp(d = new Date()) {
  const z = (n) => String(n).padStart(2, '0')
  return `${d.getFullYear()}${z(d.getMonth() + 1)}${z(d.getDate())}-${z(d.getHours())}${z(d.getMinutes())}${z(d.getSeconds())}`
}

/** ISO 8601 with the local offset (e.g. 2026-12-20T16:43:30+08:00). */
export function isoLocal(d = new Date()) {
  const z = (n) => String(n).padStart(2, '0')
  const off = -d.getTimezoneOffset()
  const sign = off >= 0 ? '+' : '-'
  const abs = Math.abs(off)
  return `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}T${z(d.getHours())}:${z(d.getMinutes())}:${z(d.getSeconds())}${sign}${z(Math.floor(abs / 60))}:${z(abs % 60)}`
}

// ---------------------------------------------------------------------------------------------
// Masking (T1159 rules, moved here by T1162)
//
// `redactSecrets` is a plain-JS copy of `redactTerminalSecrets` in src/lib/terminal-output-redaction.ts
// (the app's one implementation): helpers run under plain `node`, which may not load TypeScript.
// tools/api-prep/__tests__/redact.test.mjs runs both on the same samples and fails when they
// differ, so change the TypeScript file first and copy the rule here.
//
// `replaceHomePaths` replaces the user's home directory with `<使用者資料夾>` (D176).

const KNOWN_SECRET_MIN_LENGTH = 16

function placeholder(kind) {
  return `[REDACTED:${kind}]`
}

function escapeRegExp(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

// Same order and patterns as RULES in src/lib/terminal-output-redaction.ts.
const RULES = [
  { kind: 'pem', pattern: /^(?:(?!-----BEGIN )[\s\S])*?-----END [A-Z0-9 ]*PRIVATE KEY-----/ },
  { kind: 'pem', pattern: /-----BEGIN ([A-Z0-9 ]*PRIVATE KEY)-----[\s\S]*?(?:-----END \1-----|$(?![\s\S]))/g },
  { kind: 'authorization', pattern: /(\bAuthorization[ \t]*:[ \t]*)(?![ \t]*\[REDACTED:)[^\r\n]+/gi, keepPrefix: true },
  { kind: 'bearer', pattern: /(\bBearer[ \t]+)(?!\[REDACTED:)[A-Za-z0-9._~+/=-]{8,}/g, keepPrefix: true },
  { kind: 'batcap', pattern: /\bbatcap\.(?:[A-Za-z0-9_-]{16,}|[A-Za-z0-9_-]*$(?![\s\S]))/g },
  {
    kind: 'sk',
    pattern: /\bsk-[A-Za-z0-9_-]*(?:(?:\.\.\.|…)(?:[A-Za-z0-9_-]{4,}|[A-Za-z0-9_-]*$(?![\s\S]))|\.{1,2}$(?![\s\S]))/g,
  },
  { kind: 'sk', pattern: /\bsk-(?:[A-Za-z0-9_-]{20,}|[A-Za-z0-9_-]*$(?![\s\S]))/g },
  { kind: 'github', pattern: /\b(?:gh[pousr]_(?:[A-Za-z0-9]{20,}|[A-Za-z0-9]*$(?![\s\S]))|github_pat_(?:[A-Za-z0-9_]{20,}|[A-Za-z0-9_]*$(?![\s\S])))/g },
  { kind: 'aws', pattern: /\b(?:AKIA|ASIA)[A-Z0-9]{16}\b/g },
  {
    kind: 'secret-env',
    pattern: /(\b[A-Za-z0-9_]*(?:TOKEN|SECRET|PASSWORD|API_KEY|APIKEY|ACCESS_KEY)[ \t]*[=:][ \t]*)(?!["']?\[REDACTED:)["']?[^\s"']+["']?/g,
    keepPrefix: true,
  },
  {
    kind: 'server-token',
    pattern: /(?<![A-Za-z0-9_-])(?=[A-Za-z0-9_-]{0,42}[A-Z])(?=[A-Za-z0-9_-]{0,42}[a-z])(?=[A-Za-z0-9_-]{0,42}[0-9])[A-Za-z0-9_-]{43}(?![A-Za-z0-9_-])/g,
  },
]

/** `{ text, count }`: `text` with every secret replaced by `[REDACTED:<kind>]`. */
export function redactSecrets(text, knownSecrets = []) {
  let out = text
  let count = 0
  for (const secret of knownSecrets) {
    if (typeof secret !== 'string' || secret.length < KNOWN_SECRET_MIN_LENGTH) continue
    out = out.replace(new RegExp(escapeRegExp(secret), 'g'), () => {
      count++
      return placeholder('server-token')
    })
  }
  for (const rule of RULES) {
    out = out.replace(rule.pattern, (_match, prefix) => {
      count++
      return rule.keepPrefix && typeof prefix === 'string' ? prefix + placeholder(rule.kind) : placeholder(rule.kind)
    })
  }
  return { text: out, count }
}

export const HOME_PLACEHOLDER = '<使用者資料夾>'

/**
 * Every spelling of `home` (backslashes, forward slashes, Git Bash `/c/...`) replaced by
 * `<使用者資料夾>`. Case-insensitive on Windows paths. A home shorter than 4 characters is ignored.
 */
export function replaceHomePaths(text, home = os.homedir()) {
  if (typeof home !== 'string' || home.length < 4) return { text, count: 0 }
  const variants = new Set()
  const back = home.replace(/\//g, '\\')
  const fwd = home.replace(/\\/g, '/')
  variants.add(back)
  variants.add(fwd)
  variants.add(back.replace(/\\/g, '\\\\')) // JSON-escaped form in log lines
  const drive = /^([A-Za-z]):[\\/]/.exec(home)
  if (drive) variants.add(`/${drive[1].toLowerCase()}/${fwd.slice(3)}`)
  let out = text
  let count = 0
  // Longest first, so the JSON-escaped form is not half-replaced by the plain one.
  for (const v of [...variants].sort((a, b) => b.length - a.length)) {
    const re = new RegExp(`${escapeRegExp(v)}(?![A-Za-z0-9_.-])`, drive ? 'gi' : 'g')
    out = out.replace(re, () => {
      count++
      return HOME_PLACEHOLDER
    })
  }
  return { text: out, count }
}

/** Secrets masked, then home paths replaced. `opts` = { knownSecrets?, home? }. */
export function sanitize(text, opts = {}) {
  const a = redactSecrets(text, opts.knownSecrets ?? [])
  const b = replaceHomePaths(a.text, opts.home)
  return { text: b.text, redactions: a.count, homePaths: b.count }
}

// ---------------------------------------------------------------------------------------------
// Glob (no dependencies). Supports `**`, `*`, `?`; paths are root-relative with forward slashes.
// `node_modules` and `.git` are never walked.

const SKIP_DIRS = new Set(['node_modules', '.git'])

export function hasWildcard(pattern) {
  return /[*?[]/.test(pattern)
}

/** RegExp matching a whole root-relative path for `pattern`. */
export function globToRegExp(pattern) {
  const p = pattern.replace(/\\/g, '/').replace(/^\.\//, '')
  let re = ''
  for (let i = 0; i < p.length; i++) {
    const c = p[i]
    if (c === '*') {
      if (p[i + 1] === '*') {
        if (p[i + 2] === '/') {
          re += '(?:.*/)?'
          i += 2
        } else {
          re += '.*'
          i += 1
        }
      } else {
        re += '[^/]*'
      }
    } else if (c === '?') {
      re += '[^/]'
    } else {
      re += c.replace(/[.+^${}()|[\]\\]/g, '\\$&')
    }
  }
  return new RegExp(`^${re}$`)
}

function walk(root, rel, out, limit) {
  let entries
  try {
    entries = fs.readdirSync(path.join(root, rel), { withFileTypes: true })
  } catch {
    return
  }
  for (const e of entries) {
    if (out.length >= limit) return
    const r = rel ? `${rel}/${e.name}` : e.name
    if (e.isDirectory()) {
      if (!SKIP_DIRS.has(e.name)) walk(root, r, out, limit)
    } else if (e.isFile()) {
      out.push(r)
    }
  }
}

/**
 * Root-relative files under `root` matching `pattern`, sorted. A pattern without a wildcard names
 * one file (returned when it exists) or a directory (every file under it).
 */
export function globFiles(root, pattern, { limit = 5000 } = {}) {
  const p = pattern.replace(/\\/g, '/').replace(/^\.\//, '').replace(/\/$/, '')
  if (!hasWildcard(p)) {
    const abs = path.join(root, p)
    let st
    try {
      st = fs.statSync(abs)
    } catch {
      return []
    }
    if (st.isFile()) return [p]
    if (!st.isDirectory()) return []
    const out = []
    walk(root, p, out, limit)
    return out.sort()
  }
  const segs = p.split('/')
  const firstWild = segs.findIndex((s) => hasWildcard(s))
  const base = segs.slice(0, firstWild).join('/')
  const re = globToRegExp(p)
  const out = []
  walk(root, base, out, limit * 4)
  return out.filter((f) => re.test(f)).sort().slice(0, limit)
}

// ---------------------------------------------------------------------------------------------
// Message Batches API

export const BATCHES_URL = 'https://api.anthropic.com/v1/messages/batches'
export const ANTHROPIC_VERSION = '2023-06-01'
export const MIN_POLL_INTERVAL_S = 30
export const DEFAULT_POLL_INTERVAL_S = 60
/** `apiKeySource` written into .meta.json / meta.json: the key goes straight into the HTTP header. */
export const BATCH_KEY_SOURCE = 'ANTHROPIC_API_KEY（Message Batches API 直接呼叫）'

const BATCH_ID = /^[A-Za-z0-9_-]{1,128}$/
const CUSTOM_ID = /^[A-Za-z0-9_-]{1,64}$/

export function isBatchId(id) {
  return typeof id === 'string' && BATCH_ID.test(id)
}

/** A request's `custom_id` as the Batches API accepts it. */
export function isCustomId(id) {
  return typeof id === 'string' && CUSTOM_ID.test(id)
}

function apiHeaders(env) {
  const key = env.ANTHROPIC_API_KEY
  if (typeof key !== 'string' || key.trim() === '') throw new BatchError(BATCH_EXIT.NO_API_KEY, NO_KEY_MESSAGE)
  return { 'x-api-key': key.trim(), 'anthropic-version': ANTHROPIC_VERSION, 'content-type': 'application/json' }
}

const HTTP_HINTS = {
  400: '請求不合法：檢查模型名稱、max_tokens 與輸入格式',
  401: 'API key 無效或已撤銷：檢查 Settings 的「API 額度 key」',
  403: '這把 key 沒有權限：檢查 Console 的工作區與模型權限',
  404: '找不到：batch id 錯誤，或 batch 已被刪除',
  413: '請求太大：減少筆數或縮短內容（一個 batch 上限 256 MB）',
  429: '速率限制或額度用完：稍後再試，並到 Console 查看用量與花費上限',
  500: 'Anthropic 端錯誤：稍後再試',
  529: 'Anthropic 端忙碌（overloaded）：稍後再試',
}

/** A short hint for an HTTP status, or ''. */
export function httpErrorHint(status) {
  if (HTTP_HINTS[status]) return HTTP_HINTS[status]
  if (status >= 500) return 'Anthropic 端錯誤：稍後再試'
  return ''
}

async function call(fetchFn, url, init, what) {
  if (typeof fetchFn !== 'function') throw new BatchError(BATCH_EXIT.ERROR, `${what}：這個 node 沒有 fetch（需要 Node 18 以上）`)
  let res
  try {
    res = await fetchFn(url, init)
  } catch (err) {
    throw new BatchError(BATCH_EXIT.ERROR, `${what}：連線失敗（${sanitize(String(err?.message ?? err)).text}）`)
  }
  if (!res.ok) {
    let detail = ''
    try {
      const body = await res.json()
      detail = [body?.error?.type, body?.error?.message].filter(Boolean).join(': ')
    } catch {
      // not JSON
    }
    const hint = httpErrorHint(res.status)
    const e = new BatchError(
      BATCH_EXIT.ERROR,
      `${what}：HTTP ${res.status}${detail ? `（${sanitize(detail).text.slice(0, 300)}）` : ''}${hint ? ` — ${hint}` : ''}`,
    )
    e.httpStatus = res.status
    throw e
  }
  return res
}

/** `requests` = [{ custom_id, params }]. Returns the batch object. */
export async function createBatch({ requests, env, fetch: fetchFn = globalThis.fetch }) {
  const res = await call(fetchFn, BATCHES_URL, { method: 'POST', headers: apiHeaders(env), body: JSON.stringify({ requests }) }, '建立 batch')
  return res.json()
}

export async function getBatch({ id, env, fetch: fetchFn = globalThis.fetch }) {
  if (!isBatchId(id)) throw new BatchError(BATCH_EXIT.USAGE, `batch id 不合法：${id}`)
  const res = await call(fetchFn, `${BATCHES_URL}/${id}`, { method: 'GET', headers: apiHeaders(env) }, '查詢 batch')
  return res.json()
}

/** Parsed result lines (JSONL) of an ended batch. */
export async function getResults({ batch, env, fetch: fetchFn = globalThis.fetch }) {
  const url = batch.results_url ?? `${BATCHES_URL}/${batch.id}/results`
  if (!/^https:\/\/api\.anthropic\.com\//.test(url)) throw new BatchError(BATCH_EXIT.ERROR, '取結果：results_url 不是 api.anthropic.com，已拒絕')
  const res = await call(fetchFn, url, { method: 'GET', headers: apiHeaders(env) }, '取 batch 結果')
  const text = await res.text()
  return text
    .split(/\r?\n/)
    .filter((l) => l.trim())
    .map((l) => {
      try {
        return JSON.parse(l)
      } catch {
        return null
      }
    })
    .filter(Boolean)
}

export function abortableSleep(ms, signal) {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(new Error('aborted'))
      return
    }
    const t = setTimeout(() => {
      signal?.removeEventListener('abort', onAbort)
      resolve()
    }, ms)
    const onAbort = () => {
      clearTimeout(t)
      reject(new Error('aborted'))
    }
    signal?.addEventListener('abort', onAbort, { once: true })
  })
}

/** The BatchError for an interrupted wait; `resumeCommand(id)` is the command that continues it. */
export function interruptedError(id, resumeCommand) {
  const cmd = resumeCommand ? resumeCommand(id) : null
  const e = new BatchError(BATCH_EXIT.INTERRUPTED, `已中斷等待；batch ${id} 仍在 Anthropic 端處理。${cmd ? `之後以 \`${cmd}\` 續取。` : ''}`)
  e.batchId = id
  return e
}

/**
 * Poll until `processing_status === 'ended'` (interval ≥ 30 s). Aborting `signal` (Ctrl+C) throws
 * BatchError INTERRUPTED naming `resumeCommand(id)`; the batch keeps running and can be resumed.
 */
export async function pollBatch({ id, env, fetch: fetchFn, intervalS = DEFAULT_POLL_INTERVAL_S, sleep = abortableSleep, signal, onStatus = () => {}, resumeCommand }) {
  const ms = Math.max(MIN_POLL_INTERVAL_S, intervalS) * 1000
  for (;;) {
    if (signal?.aborted) throw interruptedError(id, resumeCommand)
    const b = await getBatch({ id, env, fetch: fetchFn })
    onStatus(b)
    if (b.processing_status === 'ended') return b
    try {
      await sleep(ms, signal)
    } catch {
      throw interruptedError(id, resumeCommand)
    }
  }
}

// Pending-batch state: <outDir>/.batches/<id>.json (items, model, start time), deleted after the
// output is written. Holds no key and no document text.

export function stateDir(outDir) {
  return path.join(outDir, '.batches')
}

export function saveState(outDir, state) {
  const dir = stateDir(outDir)
  fs.mkdirSync(dir, { recursive: true })
  const file = path.join(dir, `${state.batch_id}.json`)
  fs.writeFileSync(file, `${JSON.stringify(state, null, 2)}\n`, 'utf8')
  return file
}

export function loadState(outDir, id) {
  if (!isBatchId(id)) throw new BatchError(BATCH_EXIT.USAGE, `batch id 不合法：${id}`)
  const file = path.join(stateDir(outDir), `${id}.json`)
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8'))
  } catch {
    throw new BatchError(BATCH_EXIT.ERROR, `找不到 batch ${id} 的紀錄（${path.join('.batches', `${id}.json`)}）：只能續取本工具建立的 batch`)
  }
}

export function removeState(outDir, id) {
  try {
    fs.rmSync(path.join(stateDir(outDir), `${id}.json`), { force: true })
  } catch {
    // best effort
  }
}

/**
 * { custom_id → { text, usage, model, error, errorType } } from result lines. `error` is the result
 * type when it did not succeed (`errored` / `canceled` / `expired`); `errorType` the API error type
 * of an errored request when given. No error message text is kept.
 */
export function indexResults(lines) {
  const out = {}
  for (const r of lines) {
    const id = r.custom_id
    if (!id) continue
    if (r.result?.type === 'succeeded') {
      const msg = r.result.message ?? {}
      const text = (msg.content ?? []).filter((c) => c.type === 'text').map((c) => c.text).join('\n')
      out[id] = { text, usage: msg.usage ?? {}, model: msg.model ?? null, error: null, errorType: null }
    } else {
      const err = r.result?.error
      const errorType = typeof err?.error?.type === 'string' ? err.error.type : typeof err?.type === 'string' ? err.type : null
      out[id] = { text: '', usage: {}, model: null, error: r.result?.type ?? 'unknown', errorType }
    }
  }
  return out
}

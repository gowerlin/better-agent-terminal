#!/usr/bin/env node
// scripts/bat-batch.mjs
// T1162 (PLAN-078 W6): Message Batches runner for BAT's API credit tabs. Shipped in the installer
// and the server bundle (BAT_HELPER_DIR). Zero external dependencies — Node.js 18+ built-ins only.
//
//   "${BAT_HELPER_NODE:-node}" "$BAT_HELPER_DIR/bat-batch.mjs" --files "docs/*.md" [--prompt-file <檔>]
//   "${BAT_HELPER_NODE:-node}" "$BAT_HELPER_DIR/bat-batch.mjs" --jsonl items.jsonl
//
// One request per file (or per JSONL line), sent as one batch at half price; polls (≥ 30 s) until
// it ends and writes results.jsonl / summary.md / meta.json to --out-dir (default
// <cwd>/.bat-batches/<YYYYMMDD-HHMMSS>/). Ctrl+C keeps the batch; --resume <id> collects it later.
//
// Rules (PLAN-078, work order T1162):
//   - Only API credit: a real run needs ANTHROPIC_API_KEY (= a BAT API credit tab); without it the
//     helper stops (exit 4). --dry-run needs no key and never touches the network.
//   - The key is only put in the request header (scripts/_bat-batches.mjs): never printed, written,
//     logged, or put on a command line.
//   - Every input is masked before it is sent (`sanitize`: secrets, home directory).
//   - bat-scripts.log gets the batch id, counts, result and cost only — no content, no paths, no key.
//   - The flow (create → poll → results, resume, budget, HTTP errors) is scripts/_bat-batches.mjs;
//     this file only reads the input, builds the requests and writes the output.
// Guide: docs/api-prep-guide.md「安裝版也能用：bat-batch」; docs/agent-guide/api-credit-mode.md.

import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

import {
  BATCH_EXIT,
  BATCH_KEY_SOURCE,
  BatchError,
  DEFAULT_POLL_INTERVAL_S,
  MIN_POLL_INTERVAL_S,
  PRICED_MODELS,
  batchCost,
  createBatch,
  estimateTokens,
  fileStamp,
  formatUsd,
  getResults,
  globFiles,
  hasApiKey,
  hasWildcard,
  indexResults,
  isBatchId,
  isCustomId,
  isoLocal,
  loadState,
  pollBatch,
  removeState,
  replaceHomePaths,
  sanitize,
  saveState,
  stateDir,
  tallyResults,
} from './_bat-batches.mjs'
import { logEvent } from './_bat-logger.mjs'
import { BatConnection } from './bat-mcp.mjs'

const SCRIPT = 'bat-batch'

// PLAN-079 W3 / T1167: the API credit ledger. ⚠️ Copy of src/lib/api-credit-worker.ts `API_CREDIT_SPEND_REPORT_CHANNEL`
// (a test compares them). The target is always this tab; BAT records it only for an API credit tab.
export const API_CREDIT_SPEND_REPORT_CHANNEL = 'terminal:report-api-credit-spend'
const SPEND_REPORT_TIMEOUT_MS = 5_000

/**
 * T1167: tells BAT (this tab's own capability) what the batch cost (`meta.json` `total_cost_usd`, an estimate) for its
 * API credit ledger. Outside BAT (no `BAT_REMOTE_PORT` / `BAT_REMOTE_TOKEN`) → `not-in-bat`. 🔴 Numbers only (never a
 * key, a file name or content); never throws; the run's result and exit code do not depend on it.
 */
export async function reportBatchSpend(usd, { env = process.env, connection } = {}) {
  if (typeof usd !== 'number' || !Number.isFinite(usd) || usd < 0) return { ok: false, code: 'no-cost' }
  if (!connection && (!env.BAT_REMOTE_PORT || !env.BAT_REMOTE_TOKEN)) return { ok: false, code: 'not-in-bat' }
  const conn = connection ?? new BatConnection({ port: env.BAT_REMOTE_PORT, token: env.BAT_REMOTE_TOKEN, clientName: 'bat-batch' })
  try {
    const outcome = await conn.invoke(API_CREDIT_SPEND_REPORT_CHANNEL, [{ usd, source: 'batch' }], SPEND_REPORT_TIMEOUT_MS)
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
export const DEFAULT_MODEL = 'claude-haiku-5-5'
export const DEFAULT_MAX_TOKENS = 2_048
export const MAX_MAX_TOKENS = 128_000
export const DEFAULT_MAX_BUDGET_USD = 1
export const DEFAULT_MAX_INPUT_TOKENS = 150_000
export const DEFAULT_MAX_ITEMS = 1_000
/** Batches API limit: requests per batch. */
export const API_MAX_ITEMS = 100_000
/**
 * Output tokens per item assumed for the typical estimate; the typical estimate uses
 * min(--max-tokens, this), and the budget check always uses the worst case (--max-tokens).
 * T1193: 800 → 1,800. Two real runs with the default --max-tokens 2048 averaged 1,818 output
 * tokens per item (T1163, 10 items, 4 of them hit 2048) and 1,674 (12 items, D1035).
 */
export const ASSUMED_OUTPUT_PER_ITEM = 1_800
export const DEFAULT_OUT_PARENT = '.bat-batches'
export const NO_KEY_MESSAGE = '請在 API 額度分頁執行：目前的環境沒有 ANTHROPIC_API_KEY（Settings → 進階「API 額度 key」，再開「終端（API 額度）」分頁或用片段「在新的 API 額度分頁執行」）。'
const MODEL_ID = /^[A-Za-z0-9][A-Za-z0-9._:[\]-]{0,127}$/
const REQUEST_OVERHEAD_TOKENS = 20

export const SYSTEM_PROMPT = [
  'Follow the instructions in the user message.',
  'Use only the material given; never invent files, functions, numbers or facts that are not in it.',
  'When the material is not enough to be sure, say so explicitly.',
  'Keep identifiers, paths, commands and IDs exactly as written.',
].join('\n')

export const DEFAULT_INSTRUCTIONS = `請為下面這一份材料寫獨立摘要（不要參考其他文件），以繁體中文輸出 Markdown：
- **重點**（3～6 點）
- **決定或結論**（有才寫）
- **未結事項**（有才寫）
只依材料，不確定就寫「不確定」。`

export const HELP = `bat-batch：在 API 額度分頁以 Message Batches API（半價）批次處理一組檔案或 JSONL（PLAN-078 W6）。

用法：
  "\${BAT_HELPER_NODE:-node}" "$BAT_HELPER_DIR/bat-batch.mjs" --files <glob…> [選項]
  "\${BAT_HELPER_NODE:-node}" "$BAT_HELPER_DIR/bat-batch.mjs" --jsonl <檔> [選項]
  "\${BAT_HELPER_NODE:-node}" "$BAT_HELPER_DIR/bat-batch.mjs" --resume <batch id> [--out-dir <目錄>]

輸入（擇一）：
  --files <glob…>          每個檔案一筆（相對目前目錄；可多個，也可重複 --files；支援 * ? **）
  --jsonl <檔>             每行一筆 JSON：{ "id"?: "...", "prompt": "..." } 或 { "id"?: "...", "content": "..." }
                           prompt＝整段提示；content＝材料（套用 --prompt-file 或預設指示）
選項：
  --prompt-file <檔>       共同指示（預設：逐份摘要成繁體中文 Markdown）
  --model <id>             模型（預設 ${DEFAULT_MODEL}）
  --max-tokens <n>         每筆輸出上限（預設 ${DEFAULT_MAX_TOKENS}）
  --max-budget-usd <n>     最壞情況（每筆都寫滿 --max-tokens、輸入用偏高的估計）超過就不送（預設 ${DEFAULT_MAX_BUDGET_USD}）
  --max-input-tokens <n>   任一筆估計輸入超過就不送（預設 ${DEFAULT_MAX_INPUT_TOKENS}）
  --max-items <n>          筆數上限（預設 ${DEFAULT_MAX_ITEMS}）
  --poll-interval <秒>     查詢間隔（預設 ${DEFAULT_POLL_INTERVAL_S}，最少 ${MIN_POLL_INTERVAL_S}）
  --out-dir <目錄>          輸出目錄（預設 <目前目錄>/${DEFAULT_OUT_PARENT}/<YYYYMMDD-HHMMSS>）
  --dry-run                只印筆數、估計 token 與花費；不需要 key、不連網路、不寫檔
                           （token 是離線估計，刻意偏高：英數約 1.8 字一個、其他字元一字兩個；實際以 meta.json 為準）
  --resume <batch id>      續取中斷的 batch（不加 --out-dir 時在 <目前目錄>/${DEFAULT_OUT_PARENT}/ 下找）

輸出：results.jsonl（每筆 id、狀態、文字、token）、summary.md（彙整）、meta.json（batch id、筆數、花費估計）。
結束碼：0 全部成功、1 錯誤、2 參數錯誤、3 超過上限、4 不在 API 額度分頁、6 有筆數失敗（結果已寫）、130 中斷（batch 保留）
說明文件：docs/api-prep-guide.md「安裝版也能用：bat-batch」`

// ---------------------------------------------------------------------------------------------
// Arguments

const VALUE_OPTS = new Set(['jsonl', 'prompt-file', 'model', 'max-tokens', 'max-budget-usd', 'max-input-tokens', 'max-items', 'poll-interval', 'out-dir', 'resume'])
const FLAG_OPTS = new Set(['dry-run', 'help'])

/**
 * `{ files: string[], ...opts }` with camelCased names. `--files` takes every following value up to
 * the next `--option` (a shell may expand one glob into many paths) and may repeat.
 */
export function parseArgs(argv) {
  const camel = (s) => s.replace(/-([a-z])/g, (_, c) => c.toUpperCase())
  const opts = { files: [] }
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i]
    if (a === '-h') {
      opts.help = true
      continue
    }
    if (!a.startsWith('--')) throw new BatchError(BATCH_EXIT.USAGE, `多出來的參數：${a}（檔案請放在 --files 之後）`)
    const eq = a.indexOf('=')
    const name = eq > 0 ? a.slice(2, eq) : a.slice(2)
    if (name === 'files') {
      if (eq > 0) opts.files.push(a.slice(eq + 1))
      let n = 0
      while (i + 1 < argv.length && !argv[i + 1].startsWith('--')) {
        opts.files.push(argv[++i])
        n++
      }
      if (eq < 0 && n === 0) throw new BatchError(BATCH_EXIT.USAGE, '--files 需要至少一個檔案或 glob')
    } else if (FLAG_OPTS.has(name)) {
      if (eq > 0) throw new BatchError(BATCH_EXIT.USAGE, `--${name} 不接受值`)
      opts[camel(name)] = true
    } else if (VALUE_OPTS.has(name)) {
      let v
      if (eq > 0) v = a.slice(eq + 1)
      else {
        if (i + 1 >= argv.length) throw new BatchError(BATCH_EXIT.USAGE, `--${name} 需要一個值`)
        v = argv[++i]
      }
      if (opts[camel(name)] !== undefined) throw new BatchError(BATCH_EXIT.USAGE, `--${name} 只能給一次`)
      opts[camel(name)] = v
    } else {
      throw new BatchError(BATCH_EXIT.USAGE, `不認得的參數 --${name}（--help 看說明）`)
    }
  }
  return opts
}

function numberOpt(name, v, def, { min, max, integer = false }) {
  if (v === undefined) return def
  const n = Number(String(v).replace(/[_,]/g, ''))
  if (!Number.isFinite(n) || n < min || (max !== undefined && n > max) || (integer && !Number.isInteger(n))) {
    throw new BatchError(BATCH_EXIT.USAGE, `--${name} 要是 ${min}${max !== undefined ? `～${max}` : ' 以上'} 的${integer ? '整數' : '數字'}：${v}`)
  }
  return n
}

/** Validated options; throws BatchError(USAGE). */
export function normalizeOptions(opts) {
  const model = opts.model ?? DEFAULT_MODEL
  if (!MODEL_ID.test(model)) throw new BatchError(BATCH_EXIT.USAGE, `--model 的值不合法：${model}`)
  const inputs = (opts.files.length ? 1 : 0) + (opts.jsonl !== undefined ? 1 : 0)
  if (opts.resume !== undefined) {
    if (!isBatchId(opts.resume)) throw new BatchError(BATCH_EXIT.USAGE, `--resume 的值不合法：${opts.resume}`)
    if (inputs || opts.promptFile !== undefined || opts.dryRun) throw new BatchError(BATCH_EXIT.USAGE, '--resume 不能與 --files / --jsonl / --prompt-file / --dry-run 一起用')
  } else if (inputs !== 1) {
    throw new BatchError(BATCH_EXIT.USAGE, '要給 --files 或 --jsonl 其中一個（--help 看說明）')
  }
  return {
    resume: opts.resume,
    files: opts.files,
    jsonl: opts.jsonl,
    promptFile: opts.promptFile,
    model,
    maxTokens: numberOpt('max-tokens', opts.maxTokens, DEFAULT_MAX_TOKENS, { min: 1, max: MAX_MAX_TOKENS, integer: true }),
    maxBudgetUsd: numberOpt('max-budget-usd', opts.maxBudgetUsd, DEFAULT_MAX_BUDGET_USD, { min: 0.01 }),
    maxInputTokens: numberOpt('max-input-tokens', opts.maxInputTokens, DEFAULT_MAX_INPUT_TOKENS, { min: 1, integer: true }),
    maxItems: numberOpt('max-items', opts.maxItems, DEFAULT_MAX_ITEMS, { min: 1, max: API_MAX_ITEMS, integer: true }),
    pollIntervalS: numberOpt('poll-interval', opts.pollInterval, DEFAULT_POLL_INTERVAL_S, { min: MIN_POLL_INTERVAL_S, integer: true }),
    pollIntervalGiven: opts.pollInterval !== undefined,
    outDir: opts.outDir,
    dryRun: Boolean(opts.dryRun),
  }
}

// ---------------------------------------------------------------------------------------------
// Input

function readText(file, what) {
  let buf
  try {
    buf = fs.readFileSync(file)
  } catch (e) {
    throw new BatchError(BATCH_EXIT.ERROR, `讀不到${what}：${sanitize(file).text}（${e.code ?? e.message}）`)
  }
  return buf.toString('utf8').replace(/^﻿/, '')
}

/** Display label of an input file: cwd-relative with forward slashes, else the masked absolute path. */
function fileLabel(cwd, abs) {
  const rel = path.relative(cwd, abs)
  if (rel && !rel.startsWith('..') && !path.isAbsolute(rel)) return rel.replace(/\\/g, '/')
  return sanitize(abs.replace(/\\/g, '/')).text
}

/** Absolute paths of the files `patterns` match (relative to `cwd`), in order, without duplicates. */
export function resolveFiles(cwd, patterns, limit) {
  const seen = new Set()
  const out = []
  for (const raw of patterns) {
    const p = raw.replace(/\\/g, '/')
    let root = cwd
    let rel = p
    if (path.isAbsolute(p)) {
      root = path.parse(p).root
      rel = p.slice(root.length)
    }
    const hits = globFiles(root, rel, { limit: limit + 1 })
    if (hits.length === 0) throw new BatchError(BATCH_EXIT.USAGE, `--files 沒有命中任何檔案：${sanitize(raw).text}${hasWildcard(raw) ? '' : '（檔案不存在）'}`)
    for (const h of hits) {
      const abs = path.resolve(root, h)
      const k = process.platform === 'win32' ? abs.toLowerCase() : abs
      if (seen.has(k)) continue
      seen.add(k)
      out.push(abs)
    }
  }
  return out
}

/**
 * Items `{ id, label, kind: 'material' | 'prompt', text }` from `--files` or `--jsonl`. Binary files
 * (a NUL byte) are skipped and counted.
 */
export function collectItems(cwd, o) {
  if (o.files.length) {
    const files = resolveFiles(cwd, o.files, o.maxItems)
    if (files.length > o.maxItems) throw new BatchError(BATCH_EXIT.OVER_LIMIT, `檔案超過 --max-items ${o.maxItems}：縮小 glob，或確定要送再加大 --max-items`)
    const items = []
    let skipped = 0
    for (const f of files) {
      const text = readText(f, '檔案')
      if (text.includes('\u0000')) {
        skipped++
        continue
      }
      items.push({ id: `file-${String(items.length + 1).padStart(3, '0')}`, label: fileLabel(cwd, f), kind: 'material', text })
    }
    return { items, skipped }
  }
  const text = readText(path.resolve(cwd, o.jsonl), ' --jsonl 檔')
  const items = []
  const ids = new Set()
  const lines = text.split(/\r?\n/)
  for (let n = 0; n < lines.length; n++) {
    const line = lines[n].trim()
    if (!line) continue
    const where = `--jsonl 第 ${n + 1} 行`
    let obj
    try {
      obj = JSON.parse(line)
    } catch {
      throw new BatchError(BATCH_EXIT.USAGE, `${where} 不是 JSON`)
    }
    if (!obj || typeof obj !== 'object' || Array.isArray(obj)) throw new BatchError(BATCH_EXIT.USAGE, `${where} 要是一個 JSON 物件`)
    const hasPrompt = typeof obj.prompt === 'string'
    const hasContent = typeof obj.content === 'string'
    if (hasPrompt === hasContent) throw new BatchError(BATCH_EXIT.USAGE, `${where} 要有 prompt 或 content（字串，二擇一）`)
    const body = hasPrompt ? obj.prompt : obj.content
    if (!body.trim()) throw new BatchError(BATCH_EXIT.USAGE, `${where} 的 ${hasPrompt ? 'prompt' : 'content'} 是空的`)
    let id = obj.id
    if (id !== undefined) {
      if (!isCustomId(id)) throw new BatchError(BATCH_EXIT.USAGE, `${where} 的 id 只能用英數、_、-，1～64 字`)
    } else {
      id = `item-${String(items.length + 1).padStart(3, '0')}`
    }
    if (ids.has(id)) throw new BatchError(BATCH_EXIT.USAGE, `${where} 的 id 重複：${id}`)
    ids.add(id)
    items.push({ id, label: id, kind: hasPrompt ? 'prompt' : 'material', text: body })
    if (items.length > o.maxItems) throw new BatchError(BATCH_EXIT.OVER_LIMIT, `--jsonl 超過 --max-items ${o.maxItems} 筆`)
  }
  if (items.length === 0) throw new BatchError(BATCH_EXIT.USAGE, '--jsonl 沒有任何一筆')
  return { items, skipped: 0 }
}

/**
 * The masked user message of every item plus its estimated input tokens. `instructions` = the
 * --prompt-file text (null = none given). A material item gets the instructions (or the default)
 * and its text inside <material>; a prompt item is sent as written, after the instructions when given.
 * `label` (terminal and the local output files) only has the home directory replaced: the secret
 * rules can mistake a long file name for a token (a 43-character name matches `server-token`), and
 * the user has to recognise their own files. What is sent (`<material label>`) is fully masked.
 */
export function buildRequests(items, instructions, o, sanitizeOpts = {}) {
  let redactions = 0
  let homePaths = 0
  const clean = (t) => {
    const s = sanitize(t, sanitizeOpts)
    redactions += s.redactions
    homePaths += s.homePaths
    return s.text
  }
  const shared = instructions === null ? null : clean(instructions).trim()
  const systemTokens = estimateTokens(SYSTEM_PROMPT)
  const built = items.map((it) => {
    const label = replaceHomePaths(it.label, sanitizeOpts.home).text
    const sentLabel = clean(it.label).replace(/"/g, "'")
    const body = clean(it.text).trimEnd()
    let message
    if (it.kind === 'prompt') message = shared ? `<instructions>\n${shared}\n</instructions>\n\n${body}\n` : `${body}\n`
    else message = `<instructions>\n${shared ?? DEFAULT_INSTRUCTIONS}\n</instructions>\n\n<material label="${sentLabel}">\n${body}\n</material>\n`
    return {
      id: it.id,
      label,
      tokens: estimateTokens(message) + systemTokens + REQUEST_OVERHEAD_TOKENS,
      request: { custom_id: it.id, params: { model: o.model, max_tokens: o.maxTokens, system: SYSTEM_PROMPT, messages: [{ role: 'user', content: message }] } },
    }
  })
  return { built, redactions, homePaths }
}

// ---------------------------------------------------------------------------------------------
// Output

/** Default out dir `<cwd>/.bat-batches/<stamp>` (a `.gitignore` of `*` keeps it out of git). */
function defaultOutDir(cwd, now) {
  const parent = path.join(cwd, DEFAULT_OUT_PARENT)
  let dir = path.join(parent, fileStamp(now))
  for (let n = 2; fs.existsSync(dir); n++) dir = path.join(parent, `${fileStamp(now)}-${n}`)
  return dir
}

function prepareOutDir(cwd, outDir, isDefault) {
  if (fs.existsSync(path.join(outDir, 'results.jsonl'))) throw new BatchError(BATCH_EXIT.USAGE, `輸出目錄已經有 results.jsonl：${outDir}（換一個 --out-dir）`)
  fs.mkdirSync(outDir, { recursive: true })
  if (isDefault) {
    const ignore = path.join(cwd, DEFAULT_OUT_PARENT, '.gitignore')
    if (!fs.existsSync(ignore)) fs.writeFileSync(ignore, '# bat-batch output (T1162): not for version control\n*\n', 'utf8')
  }
}

/** The out dir holding `.batches/<id>.json` under `<cwd>/.bat-batches/`, or null. */
export function findStateOutDir(cwd, id) {
  const parent = path.join(cwd, DEFAULT_OUT_PARENT)
  let names = []
  try {
    names = fs.readdirSync(parent, { withFileTypes: true }).filter((e) => e.isDirectory()).map((e) => e.name).sort().reverse()
  } catch {
    return null
  }
  for (const n of names) {
    if (fs.existsSync(path.join(stateDir(path.join(parent, n)), `${id}.json`))) return path.join(parent, n)
  }
  return null
}

function resultStatus(r) {
  if (!r) return 'missing'
  return r.error ? r.error : 'succeeded'
}

function summaryMarkdown(state, results, tally, meta) {
  const failed = state.items.length - tally.ok
  const out = [
    `> bat-batch 批次結果（Message Batches API，模型 ${state.model}）：每筆各自產生，僅供參考，細節以原始材料為準。`,
    '',
    `# 批次結果（${state.items.length} 筆）`,
    '',
    `- batch：\`${state.batch_id}\``,
    `- 成功 ${tally.ok} 筆、失敗 ${failed} 筆`,
    `- token：輸入 ${tally.input.toLocaleString('en-US')}／輸出 ${tally.output.toLocaleString('en-US')}`,
    `- 花費（估計，Batches 半價）：${formatUsd(meta.total_cost_usd)}；實際以 Console 為準`,
  ]
  for (const it of state.items) {
    const r = results[it.id]
    out.push('', `## ${it.label}`, '')
    if (r && !r.error) out.push(r.text.trim() || '（空白回覆）')
    else out.push(`（沒有結果：${resultStatus(r)}${r?.errorType ? ` / ${r.errorType}` : ''}）`)
  }
  return `${out.join('\n')}\n`
}

/** Writes results.jsonl, summary.md and meta.json; returns their paths and the tally. */
export function writeOutputs(outDir, state, results, now = new Date()) {
  const tally = tallyResults(results, state.model)
  const counts = {}
  for (const it of state.items) {
    const s = resultStatus(results[it.id])
    counts[s] = (counts[s] ?? 0) + 1
  }
  const started = Date.parse(state.created_at)
  const meta = {
    tool: 'bat-batch',
    mode: 'batches',
    batch_id: state.batch_id,
    model: state.model,
    max_tokens: state.max_tokens,
    apiKeySource: BATCH_KEY_SOURCE,
    created_at: state.created_local ?? state.created_at,
    completed_at: isoLocal(now),
    duration_ms: Number.isNaN(started) ? null : Math.max(0, now.getTime() - started),
    items_total: state.items.length,
    items_succeeded: tally.ok,
    items_failed: state.items.length - tally.ok,
    status_counts: counts,
    input_tokens: tally.input,
    output_tokens: tally.output,
    total_cost_usd: tally.cost,
    cost_is_estimate: true,
    cost_note: 'Batches API 不回報花費：依 usage × 單價 × 0.5 估算，實際以 Console 為準',
    estimated_input_tokens: state.estimated_input_tokens,
    redactions: state.redactions,
    home_paths_replaced: state.home_paths,
    items: state.items.map((it) => ({ id: it.id, label: it.label })),
  }
  const lines = state.items.map((it) => {
    const r = results[it.id]
    return JSON.stringify({
      id: it.id,
      label: it.label,
      status: resultStatus(r),
      text: r && !r.error ? r.text : '',
      input_tokens: r?.usage?.input_tokens ?? null,
      output_tokens: r?.usage?.output_tokens ?? null,
      error_type: r?.errorType ?? null,
    })
  })
  const resultsPath = path.join(outDir, 'results.jsonl')
  const summaryPath = path.join(outDir, 'summary.md')
  const metaPath = path.join(outDir, 'meta.json')
  fs.writeFileSync(resultsPath, `${lines.join('\n')}\n`, 'utf8')
  fs.writeFileSync(summaryPath, summaryMarkdown(state, results, tally, meta), 'utf8')
  fs.writeFileSync(metaPath, `${JSON.stringify(meta, null, 2)}\n`, 'utf8')
  return { resultsPath, summaryPath, metaPath, tally }
}

// ---------------------------------------------------------------------------------------------
// Run

/** The command that resumes `id` (printed on Ctrl+C). */
export function resumeCommandFor(outDir) {
  return (id) => `node "${path.join(fileURLToPath(new URL('.', import.meta.url)), 'bat-batch.mjs')}" --resume ${id} --out-dir "${outDir}"`
}

async function finish(ctx, outDir, state) {
  const { out, log } = ctx
  out(`[bat-batch] 等待 batch ${state.batch_id}（每 ${state.poll_interval_s} 秒查一次；Ctrl+C 只停止等待，batch 保留）`)
  let ended
  try {
    ended = await pollBatch({
      id: state.batch_id,
      env: ctx.env,
      fetch: ctx.fetch,
      intervalS: state.poll_interval_s,
      sleep: ctx.sleep,
      signal: ctx.signal,
      resumeCommand: resumeCommandFor(outDir),
      onStatus: (b) => {
        const c = b.request_counts ?? {}
        out(`  ${b.processing_status}：處理中 ${c.processing ?? '?'}、成功 ${c.succeeded ?? '?'}、失敗 ${c.errored ?? '?'}`)
      },
    })
  } catch (e) {
    if (e instanceof BatchError && e.code === BATCH_EXIT.INTERRUPTED) log('interrupted', { batchId: state.batch_id, items: state.items.length })
    throw e
  }
  const results = indexResults(await getResults({ batch: ended, env: ctx.env, fetch: ctx.fetch }))
  const { resultsPath, summaryPath, metaPath, tally } = writeOutputs(outDir, state, results, ctx.now())
  removeState(outDir, state.batch_id)
  try {
    fs.rmdirSync(stateDir(outDir))
  } catch {
    // not empty (another pending batch) or already gone
  }
  const failed = state.items.length - tally.ok
  log('ended', { batchId: state.batch_id, items: state.items.length, succeeded: tally.ok, failed, costUsd: tally.cost })
  // T1167: BAT's API credit ledger (an API credit tab only; the outcome never changes the exit code)
  let spend
  try {
    spend = await ctx.reportSpend(tally.cost)
  } catch {
    spend = { ok: false, code: 'ERROR' }
  }
  log('spend-report', { batchId: state.batch_id, result: spend?.ok ? 'ok' : (spend?.code ?? 'ERROR') })
  out(`結果：${resultsPath}`)
  out(`彙整：${summaryPath}`)
  out(`紀錄：${metaPath}`)
  out(`花費（估計，Batches 半價）：${formatUsd(tally.cost)}；${tally.ok}/${state.items.length} 筆成功；輸入 ${tally.input} / 輸出 ${tally.output} token`)
  return failed === 0 ? BATCH_EXIT.OK : BATCH_EXIT.ITEMS_FAILED
}

async function runNew(ctx, o) {
  const { out, log, cwd } = ctx
  const instructions = o.promptFile === undefined ? null : readText(path.resolve(cwd, o.promptFile), ' --prompt-file')
  if (instructions !== null && !instructions.trim()) throw new BatchError(BATCH_EXIT.USAGE, '--prompt-file 是空的')
  const { items, skipped } = collectItems(cwd, o)
  if (items.length === 0) throw new BatchError(BATCH_EXIT.USAGE, `沒有可送的檔案（${skipped} 個二進位檔已略過）`)
  const { built, redactions, homePaths } = buildRequests(items, instructions, o, ctx.sanitizeOpts)
  const tokens = built.map((b) => b.tokens)
  const totalTokens = tokens.reduce((s, t) => s + t, 0)
  const over = built.filter((b) => b.tokens > o.maxInputTokens)
  const estCost = batchCost(o.model, tokens, Math.min(o.maxTokens, ASSUMED_OUTPUT_PER_ITEM))
  const worstCost = batchCost(o.model, tokens, o.maxTokens)
  const keyPresent = hasApiKey(ctx.env)

  const describe = () => {
    out(`模型：${o.model}（Message Batches API，半價）`)
    out(`筆數：${built.length}${skipped ? `（另有 ${skipped} 個二進位檔已略過）` : ''}`)
    const shown = built.slice(0, 20)
    for (const b of shown) out(`  - ${b.label}　≈ ${b.tokens.toLocaleString('en-US')} token${b.tokens > o.maxInputTokens ? '　⚠️ 超過上限' : ''}`)
    if (built.length > shown.length) out(`  …另 ${built.length - shown.length} 筆`)
    out(`估計輸入：≈ ${totalTokens.toLocaleString('en-US')} token（離線估計、刻意偏高；每筆上限 ${o.maxInputTokens.toLocaleString('en-US')}；遮罩 ${redactions} 處、家目錄路徑 ${homePaths} 處）`)
    out(`估計花費：≈ ${formatUsd(estCost)}（每筆假設輸出 ${Math.min(o.maxTokens, ASSUMED_OUTPUT_PER_ITEM)} token，Batches 半價；估計值）`)
    out(`最壞情況：≈ ${formatUsd(worstCost)}（每筆都寫滿 --max-tokens ${o.maxTokens}）；預算上限 --max-budget-usd ${o.maxBudgetUsd}`)
    out(`指示：${instructions === null ? '預設（逐份摘要）' : '--prompt-file'}`)
    out(`ANTHROPIC_API_KEY：${keyPresent ? '有' : '沒有（真跑需要在 API 額度分頁執行）'}`)
  }
  const unknownPrice = worstCost === null
  const overBudget = worstCost !== null && worstCost > o.maxBudgetUsd

  if (o.dryRun) {
    out('[bat-batch] dry-run（不建立 batch、不連網路、不寫檔）')
    describe()
    if (over.length) out(`⚠️ ${over.length} 筆估計超過 --max-input-tokens：真跑會停止。`)
    if (unknownPrice) out(`⚠️ 不認得 ${o.model} 的單價：真跑會停止（已知：${PRICED_MODELS.join('、')}）。`)
    if (overBudget) out('⚠️ 最壞情況超過 --max-budget-usd：真跑會停止。')
    out(`輸出位置（真跑時）：${o.outDir ? path.resolve(cwd, o.outDir) : path.join(cwd, DEFAULT_OUT_PARENT, '<YYYYMMDD-HHMMSS>')}`)
    log('dry-run', { items: built.length, estimatedInputTokens: totalTokens, estimatedCostUsd: estCost, worstCaseUsd: worstCost })
    return BATCH_EXIT.OK
  }

  if (!keyPresent) throw new BatchError(BATCH_EXIT.NO_API_KEY, NO_KEY_MESSAGE)
  if (over.length) {
    describe()
    throw new BatchError(BATCH_EXIT.OVER_LIMIT, `${over.length} 筆估計超過 --max-input-tokens ${o.maxInputTokens.toLocaleString('en-US')}：已停止，沒有送出任何一筆。`)
  }
  if (unknownPrice) throw new BatchError(BATCH_EXIT.OVER_LIMIT, `不認得 ${o.model} 的單價，無法以 --max-budget-usd 檢查：已停止（已知：${PRICED_MODELS.join('、')}）。`)
  if (overBudget) {
    describe()
    throw new BatchError(BATCH_EXIT.OVER_LIMIT, `最壞情況估計 ${formatUsd(worstCost)}（每筆輸出 ${o.maxTokens} token）超過 --max-budget-usd ${o.maxBudgetUsd}：已停止。`)
  }

  const isDefault = !o.outDir
  const outDir = isDefault ? defaultOutDir(cwd, ctx.now()) : path.resolve(cwd, o.outDir)
  prepareOutDir(cwd, outDir, isDefault)
  let batch
  try {
    batch = await createBatch({ requests: built.map((b) => b.request), env: ctx.env, fetch: ctx.fetch })
    if (!isBatchId(batch?.id)) throw new BatchError(BATCH_EXIT.ERROR, '建立 batch：回應沒有 id')
  } catch (e) {
    try {
      fs.rmdirSync(outDir) // only when still empty: nothing was created
    } catch {
      // not empty or already gone
    }
    throw e
  }
  const created = ctx.now()
  const state = {
    tool: 'bat-batch',
    batch_id: batch.id,
    model: o.model,
    max_tokens: o.maxTokens,
    created_at: created.toISOString(),
    created_local: isoLocal(created),
    poll_interval_s: o.pollIntervalS,
    estimated_input_tokens: totalTokens,
    redactions,
    home_paths: homePaths,
    items: built.map((b) => ({ id: b.id, label: b.label })),
  }
  saveState(outDir, state)
  log('created', { batchId: batch.id, items: built.length, estimatedCostUsd: estCost })
  out(`[bat-batch] 已建立 batch ${batch.id}（${built.length} 筆；估計 ${formatUsd(estCost)}）`)
  out(`輸出目錄：${outDir}`)
  return finish(ctx, outDir, state)
}

async function runResume(ctx, o) {
  const outDir = o.outDir ? path.resolve(ctx.cwd, o.outDir) : findStateOutDir(ctx.cwd, o.resume)
  if (!outDir) throw new BatchError(BATCH_EXIT.ERROR, `在 ${DEFAULT_OUT_PARENT}/ 下找不到 batch ${o.resume} 的紀錄：請加 --out-dir <當初的輸出目錄>（只能續取 bat-batch 建立的 batch）`)
  if (!hasApiKey(ctx.env)) throw new BatchError(BATCH_EXIT.NO_API_KEY, NO_KEY_MESSAGE)
  const state = loadState(outDir, o.resume)
  if (o.pollIntervalGiven || !Number.isInteger(state.poll_interval_s)) state.poll_interval_s = o.pollIntervalS
  if (!Array.isArray(state.items)) throw new BatchError(BATCH_EXIT.ERROR, `batch ${o.resume} 的紀錄不是 bat-batch 建立的（沒有 items）`)
  ctx.out(`[bat-batch] 續取 batch ${o.resume}（${state.items.length} 筆）`)
  return finish(ctx, outDir, state)
}

/**
 * Run the CLI. `io` = { env, cwd, out, err, fetch, sleep, signal, now, log, sanitizeOpts }.
 * Returns the exit code; never calls process.exit.
 */
export async function main(argv, io = {}) {
  const ctx = {
    env: io.env ?? process.env,
    cwd: io.cwd ?? process.cwd(),
    out: io.out ?? ((s) => process.stdout.write(`${s}\n`)),
    err: io.err ?? ((s) => process.stderr.write(`${s}\n`)),
    fetch: io.fetch ?? globalThis.fetch,
    sleep: io.sleep,
    signal: io.signal,
    now: io.now ?? (() => new Date()),
    sanitizeOpts: io.sanitizeOpts ?? {},
    reportSpend: io.reportSpend ?? ((usd) => reportBatchSpend(usd, { env: io.env ?? process.env })),
  }
  const logFn = io.log ?? ((event, data) => logEvent(SCRIPT, event, data))
  ctx.log = (event, data = {}) => {
    try {
      logFn(event, data)
    } catch {
      // logging never breaks the run
    }
  }
  try {
    const opts = parseArgs(argv)
    if (opts.help || argv.length === 0) {
      ctx.out(HELP)
      return opts.help ? BATCH_EXIT.OK : BATCH_EXIT.USAGE
    }
    const o = normalizeOptions(opts)
    ctx.log('invoke', { mode: o.resume ? 'resume' : o.dryRun ? 'dry-run' : 'run' })
    return o.resume ? await runResume(ctx, o) : await runNew(ctx, o)
  } catch (e) {
    if (e instanceof BatchError) {
      ctx.err(`[bat-batch] ${e.message}`)
      ctx.log('error', { code: e.code, ...(e.httpStatus ? { httpStatus: e.httpStatus } : {}), ...(e.batchId ? { batchId: e.batchId } : {}) })
      return e.code
    }
    ctx.err(`[bat-batch] 未預期的錯誤：${sanitize(String(e?.stack ?? e)).text}`)
    ctx.log('error', { code: BATCH_EXIT.ERROR, unexpected: true })
    return BATCH_EXIT.ERROR
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  const ac = new AbortController()
  process.on('SIGINT', () => {
    if (ac.signal.aborted) process.exit(BATCH_EXIT.INTERRUPTED)
    ac.abort()
  })
  main(process.argv.slice(2), { signal: ac.signal }).then((code) => {
    process.exitCode = code
  })
}

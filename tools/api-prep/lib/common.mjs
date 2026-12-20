// T1159 (PLAN-078): shared pieces of tools/api-prep — arguments, token / cost estimates, the
// material → prompt step, the `claude -p` run, and the `.api-prep/` output.
//
// Rules (work order T1159):
//   - Only API credit: a real run needs ANTHROPIC_API_KEY (= a BAT API credit tab) unless
//     --allow-subscription; the init line's apiKeySource must be ANTHROPIC_API_KEY or nothing is written.
//   - The key value is never printed, written or put on a command line (claude inherits it from env).
//   - Material goes to `claude -p` on stdin, run in an empty temp directory, no tools.

import { execFileSync, spawn } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

import { globFiles } from './glob.mjs'
import { sanitize } from './redact.mjs'

export const EXIT = {
  OK: 0,
  ERROR: 1,
  USAGE: 2,
  OVER_LIMIT: 3,
  NO_API_KEY: 4,
  KEY_SOURCE: 5,
  CLAUDE_FAILED: 6,
  INTERRUPTED: 130,
}

export class PrepError extends Error {
  constructor(code, message) {
    super(message)
    this.code = code
  }
}

export const DEFAULT_MODEL = 'claude-haiku-5-5'
export const DEFAULT_STRONG_MODEL = 'claude-sonnet-5-5'
export const DEFAULT_MAX_INPUT_TOKENS = 150_000
export const DEFAULT_MAX_BUDGET_USD = 1
export const DEFAULT_TIMEOUT_MIN = 15
export const REQUIRED_KEY_SOURCE = 'ANTHROPIC_API_KEY'
export const NO_KEY_MESSAGE = '請在 API 額度分頁執行（或加 --allow-subscription）：目前的環境沒有 ANTHROPIC_API_KEY。'

const MODEL_ID = /^[A-Za-z0-9][A-Za-z0-9._:[\]-]{0,127}$/

// ---------------------------------------------------------------------------------------------
// Arguments

/**
 * Parse `argv` against `spec` = { values: Set<string>, flags: Set<string>, multi?: Set<string> }.
 * Returns { positional, opts } with camelCased option names.
 */
export function parseArgs(argv, spec) {
  const positional = []
  const opts = {}
  const camel = (s) => s.replace(/-([a-z])/g, (_, c) => c.toUpperCase())
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i]
    if (a === '--') {
      positional.push(...argv.slice(i + 1))
      break
    }
    if (a.startsWith('--')) {
      const eq = a.indexOf('=')
      const name = eq > 0 ? a.slice(2, eq) : a.slice(2)
      if (spec.flags.has(name)) {
        if (eq > 0) throw new PrepError(EXIT.USAGE, `--${name} 不接受值`)
        opts[camel(name)] = true
      } else if (spec.values.has(name) || spec.multi?.has(name)) {
        let v
        if (eq > 0) v = a.slice(eq + 1)
        else {
          if (i + 1 >= argv.length) throw new PrepError(EXIT.USAGE, `--${name} 需要一個值`)
          v = argv[++i]
        }
        if (spec.multi?.has(name)) (opts[camel(name)] ??= []).push(v)
        else opts[camel(name)] = v
      } else {
        throw new PrepError(EXIT.USAGE, `不認得的參數 --${name}`)
      }
    } else {
      positional.push(a)
    }
  }
  return { positional, opts }
}

export const COMMON_VALUES = ['model', 'max-input-tokens', 'out-dir', 'max-budget-usd', 'claude', 'repo', 'timeout-min']
export const COMMON_FLAGS = ['dry-run', 'allow-subscription']

/** Common options normalized; throws PrepError(USAGE) on a bad value. */
export function commonOptions(opts, { defaultModel = DEFAULT_MODEL } = {}) {
  const model = opts.model ?? defaultModel
  if (!MODEL_ID.test(model)) throw new PrepError(EXIT.USAGE, `--model 的值不合法：${model}`)
  const num = (name, v, def, min) => {
    if (v === undefined) return def
    const n = Number(String(v).replace(/[_,]/g, ''))
    if (!Number.isFinite(n) || n < min) throw new PrepError(EXIT.USAGE, `--${name} 要是 ≥ ${min} 的數字`)
    return n
  }
  return {
    model,
    dryRun: Boolean(opts.dryRun),
    allowSubscription: Boolean(opts.allowSubscription),
    maxInputTokens: num('max-input-tokens', opts.maxInputTokens, DEFAULT_MAX_INPUT_TOKENS, 1),
    maxBudgetUsd: num('max-budget-usd', opts.maxBudgetUsd, DEFAULT_MAX_BUDGET_USD, 0.01),
    timeoutMin: num('timeout-min', opts.timeoutMin, DEFAULT_TIMEOUT_MIN, 1),
    outDir: opts.outDir,
    claude: opts.claude,
  }
}

// ---------------------------------------------------------------------------------------------
// Estimates

/**
 * Rough input token estimate (no tokenizer offline): ASCII ≈ 3.5 characters per token, any other
 * character ≈ 1 token. Errs high for CJK text, which is the safe side for the input cap.
 */
export function estimateTokens(text) {
  let ascii = 0
  let other = 0
  for (const ch of text) {
    if (ch.codePointAt(0) < 128) ascii++
    else other++
  }
  return Math.ceil(ascii / 3.5 + other)
}

/** Tokens claude -p adds around the stdin text with --bare, --tools "" and a short system prompt (estimate). */
export const PROMPT_OVERHEAD_TOKENS = 600

// USD per million tokens. A copy of the models this tool defaults to, from src/lib/model-pricing.ts
// (estimates only; the real cost is the result line's total_cost_usd).
const PRICES = [
  { match: 'haiku-5-5', input: 0.1, output: 0.5, long: { above: 100_000, input: 0.5, output: 2.5 } },
  { match: 'opus-5-5', input: 4, output: 20 },
  { match: 'fable-5-2', input: 8, output: 40 },
  { match: 'sonnet-5-5', input: 2, output: 10 },
]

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

export function formatUsd(v) {
  if (v === null || v === undefined || !Number.isFinite(v)) return '不明'
  return `USD ${v < 0.01 ? v.toFixed(4) : v.toFixed(3)}`
}

export function formatBytes(n) {
  if (n < 1024) return `${n} B`
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KiB`
  return `${(n / 1024 / 1024).toFixed(2)} MiB`
}

// ---------------------------------------------------------------------------------------------
// Time and output

/** `YYYYMMDD-HHMMSS` in local time (system clock). */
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

export function safeSlug(s) {
  return String(s).replace(/[^A-Za-z0-9._-]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 80) || 'out'
}

export function resolveOutDir(repo, outDir) {
  return path.resolve(repo, outDir ?? '.api-prep')
}

/**
 * Write `<outDir>/<stamp>-<slug>.md` and `.meta.json`; returns both paths. Never overwrites: a
 * second write in the same second gets `-2`, `-3`…
 */
export function writeOutput(outDir, slug, markdown, meta, now = new Date()) {
  fs.mkdirSync(outDir, { recursive: true })
  const base = `${fileStamp(now)}-${safeSlug(slug)}`
  let name = base
  for (let n = 2; fs.existsSync(path.join(outDir, `${name}.md`)); n++) name = `${base}-${n}`
  const mdPath = path.join(outDir, `${name}.md`)
  const metaPath = path.join(outDir, `${name}.meta.json`)
  fs.writeFileSync(mdPath, markdown.endsWith('\n') ? markdown : `${markdown}\n`, 'utf8')
  fs.writeFileSync(metaPath, `${JSON.stringify(meta, null, 2)}\n`, 'utf8')
  return { mdPath, metaPath }
}

// ---------------------------------------------------------------------------------------------
// Repo, git, work orders

export function defaultGit(repo) {
  return (args, { allowFail = false } = {}) => {
    try {
      return execFileSync('git', ['-c', 'core.longpaths=true', '-c', 'core.quotepath=false', ...args], {
        cwd: repo,
        encoding: 'utf8',
        maxBuffer: 64 * 1024 * 1024,
        timeout: 30_000,
        windowsHide: true,
        env: { ...process.env, GIT_TERMINAL_PROMPT: '0' },
        stdio: ['ignore', 'pipe', 'pipe'],
      })
    } catch (err) {
      if (allowFail) return ''
      const stderr = String(err.stderr ?? '').trim().split('\n').slice(-2).join(' ')
      throw new PrepError(EXIT.ERROR, `git ${args[0]} 失敗：${stderr || err.message}`)
    }
  }
}

/** Repo root: --repo, else the git toplevel of the cwd, else the repo this script lives in. */
export function resolveRepo(repoOpt, scriptRepo) {
  if (repoOpt) return path.resolve(repoOpt)
  try {
    const top = execFileSync('git', ['rev-parse', '--show-toplevel'], {
      encoding: 'utf8',
      timeout: 10_000,
      windowsHide: true,
      stdio: ['ignore', 'pipe', 'ignore'],
    }).trim()
    if (top) return path.resolve(top)
  } catch {
    // not a git repo
  }
  return scriptRepo
}

/** The `_ct-workorders/` root: CT_HOME (a BAT worktree) when set, else the repo. */
export function ctRoot(repo, env = process.env) {
  const home = env.CT_HOME
  if (home && fs.existsSync(path.join(home, '_ct-workorders'))) return home
  return repo
}

/** Path of `<id>-*.md` (or `<id>.md`) under `<root>/_ct-workorders/`, archive included, or null. */
export function findRecordFile(root, id) {
  const dir = path.join(root, '_ct-workorders')
  const hits = globFiles(dir, '**/*.md').filter((f) => {
    const b = path.posix.basename(f)
    return b === `${id}.md` || b.startsWith(`${id}-`)
  })
  if (hits.length === 0) return null
  // Hot area first, then the shortest path.
  hits.sort((a, b) => a.split('/').length - b.split('/').length || a.localeCompare(b))
  return path.join(dir, hits[0])
}

/** { frontmatter: string, body: string } — frontmatter text without the `---` lines. */
export function splitFrontmatter(text) {
  const m = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?/.exec(text)
  if (!m) return { frontmatter: '', body: text }
  return { frontmatter: m[1], body: text.slice(m[0].length) }
}

function unquote(v) {
  const t = v.trim()
  if (t.startsWith('"') && t.endsWith('"') && t.length >= 2) {
    try {
      return JSON.parse(t)
    } catch {
      return t.slice(1, -1)
    }
  }
  if (t.startsWith("'") && t.endsWith("'") && t.length >= 2) return t.slice(1, -1).replace(/''/g, "'")
  return t
}

/** A scalar top-level frontmatter value, or undefined. */
export function frontmatterScalar(fm, key) {
  const m = new RegExp(`^${key}:[ \\t]*(.+)$`, 'm').exec(fm)
  if (!m) return undefined
  const v = m[1].trim()
  if (v === '' || v.startsWith('#')) return undefined
  return unquote(v)
}

/** A top-level block list (`key:` then `  - item` lines) or an inline `[a, b]` list. */
export function frontmatterList(fm, key) {
  const lines = fm.split(/\r?\n/)
  const i = lines.findIndex((l) => new RegExp(`^${key}:`).test(l))
  if (i < 0) return []
  const inline = lines[i].slice(key.length + 1).trim()
  if (inline.startsWith('[')) {
    return inline
      .replace(/^\[|\]$/g, '')
      .split(',')
      .map((s) => unquote(s))
      .filter(Boolean)
  }
  const out = []
  for (let j = i + 1; j < lines.length; j++) {
    const l = lines[j]
    if (/^\S/.test(l)) break
    const m = /^\s+-\s+(.*)$/.exec(l)
    if (m) out.push(unquote(m[1]))
  }
  return out
}

/** Work order text without its report section (`## 回報區` onwards). */
export function workOrderWithoutReport(text) {
  const i = text.search(/^## 回報區/m)
  return i < 0 ? text : text.slice(0, i).trimEnd()
}

/** The body of a `### <title>` section (up to the next `##`/`###` heading), or ''. */
export function sectionText(text, heading) {
  const lines = text.split(/\r?\n/)
  const start = lines.findIndex((l) => l.trim() === heading || l.startsWith(`${heading} `) || l.startsWith(`${heading}（`))
  if (start < 0) return ''
  const level = /^(#+)/.exec(heading)?.[1].length ?? 3
  const out = []
  for (let i = start + 1; i < lines.length; i++) {
    const h = /^(#+)\s/.exec(lines[i])
    if (h && h[1].length <= level) break
    out.push(lines[i])
  }
  return out.join('\n').trim()
}

export function truncate(text, max, note = '…（以下截斷）') {
  if (text.length <= max) return text
  return `${text.slice(0, max)}\n${note}`
}

// ---------------------------------------------------------------------------------------------
// Prompt

export const SYSTEM_PROMPT = [
  'You are a pre-processing assistant for a software project.',
  'You have no tools: use only the material given in the user message, and never invent files, functions, numbers or facts that are not in it.',
  'When the material is not enough to be sure, say so explicitly.',
  'Write in Traditional Chinese (zh-TW); keep identifiers, paths, commands and IDs exactly as written.',
  'Output Markdown only.',
].join('\n')

/**
 * Build the stdin prompt from { instructions, materials: [{ label, text, source }] }. Material text
 * is sanitized (secrets masked, home path replaced) here, once, for every use case.
 */
export function buildPrompt(job, sanitizeOpts = {}) {
  let redactions = 0
  let homePaths = 0
  const parts = [`<instructions>\n${job.instructions.trim()}\n</instructions>`]
  const sources = []
  for (const m of job.materials) {
    const s = sanitize(m.text, sanitizeOpts)
    redactions += s.redactions
    homePaths += s.homePaths
    const label = sanitize(m.label, sanitizeOpts).text.replace(/"/g, "'")
    parts.push(`<material label="${label}">\n${s.text.trimEnd()}\n</material>`)
    sources.push({ ...m.source, label, bytes: Buffer.byteLength(s.text, 'utf8') })
  }
  const prompt = `${parts.join('\n\n')}\n`
  return { prompt, sources, redactions, homePaths }
}

// ---------------------------------------------------------------------------------------------
// claude -p

/** { file, prefixArgs } for the claude executable. */
export function resolveClaude(claudeOpt, env = process.env, platform = process.platform) {
  const explicit = claudeOpt ?? env.API_PREP_CLAUDE
  // A .mjs / .js / .cjs path runs under this node (tests use a fake claude written in JS).
  if (explicit && /\.[cm]?js$/i.test(explicit)) return { file: process.execPath, prefixArgs: [path.resolve(explicit)] }
  if (explicit) return { file: explicit, prefixArgs: [] }
  const names = platform === 'win32' ? ['claude.exe'] : ['claude']
  const dirs = String(env.PATH ?? env.Path ?? '').split(path.delimiter).filter(Boolean)
  for (const d of dirs) {
    for (const n of names) {
      const p = path.join(d, n)
      if (fs.existsSync(p)) return { file: p, prefixArgs: [] }
    }
  }
  if (platform === 'win32') {
    for (const d of dirs) {
      if (fs.existsSync(path.join(d, 'claude.cmd'))) {
        throw new PrepError(
          EXIT.ERROR,
          'PATH 上只找到 claude.cmd（npm 安裝）。請以 --claude <claude.exe 的路徑> 指定（例：<npm 全域目錄>/node_modules/@anthropic-ai/claude-code/bin/claude.exe），或安裝原生版 claude。',
        )
      }
    }
  }
  throw new PrepError(EXIT.ERROR, '找不到 claude：請確認 PATH 上有 claude，或以 --claude <路徑> 指定。')
}

/** Arguments for `claude -p` (the prompt itself goes on stdin). */
export function claudeArgs({ model, systemPromptFile, maxBudgetUsd, allowSubscription }) {
  const args = [
    '-p',
    '--output-format',
    'stream-json',
    '--verbose',
    '--model',
    model,
    '--system-prompt-file',
    systemPromptFile,
    '--no-session-persistence',
    '--strict-mcp-config',
    '--disable-slash-commands',
    '--max-budget-usd',
    String(maxBudgetUsd),
  ]
  // --bare: only ANTHROPIC_API_KEY authenticates (OAuth / keychain never read), and CLAUDE.md
  // discovery, hooks, plugins and auto-memory are skipped. Not with --allow-subscription, which
  // has to be able to use the login.
  if (!allowSubscription) args.push('--bare')
  // Last: `--tools` is variadic; "" = no built-in tools.
  args.push('--tools', '')
  return args
}

export function hasApiKey(env = process.env) {
  return typeof env.ANTHROPIC_API_KEY === 'string' && env.ANTHROPIC_API_KEY.trim() !== ''
}

/** Throws NO_API_KEY unless the env has ANTHROPIC_API_KEY or --allow-subscription. */
export function requireApiKey(allowSubscription, env = process.env) {
  if (allowSubscription || hasApiKey(env)) return
  throw new PrepError(EXIT.NO_API_KEY, NO_KEY_MESSAGE)
}

/**
 * Run `claude -p` with `prompt` on stdin in an empty temp directory. Resolves
 * { text, init, result, durationMs }. Rejects with PrepError KEY_SOURCE (child killed at the init
 * line) or CLAUDE_FAILED. `deps.spawn` for tests.
 */
export function runClaude({ prompt, model, maxBudgetUsd, allowSubscription, claude, timeoutMin = DEFAULT_TIMEOUT_MIN, env = process.env, deps = {} }) {
  const spawnFn = deps.spawn ?? spawn
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'api-prep-'))
  const work = path.join(tmp, 'work')
  fs.mkdirSync(work)
  const systemPromptFile = path.join(tmp, 'system-prompt.txt')
  fs.writeFileSync(systemPromptFile, SYSTEM_PROMPT, 'utf8')
  const args = [...claude.prefixArgs, ...claudeArgs({ model, systemPromptFile, maxBudgetUsd, allowSubscription })]
  const started = Date.now()
  const cleanup = () => {
    try {
      fs.rmSync(tmp, { recursive: true, force: true })
    } catch {
      // best effort
    }
  }
  return new Promise((resolve, reject) => {
    let child
    try {
      child = spawnFn(claude.file, args, { cwd: work, env, stdio: ['pipe', 'pipe', 'pipe'], windowsHide: true })
    } catch (err) {
      cleanup()
      reject(new PrepError(EXIT.CLAUDE_FAILED, `無法啟動 claude：${err.message}`))
      return
    }
    let init = null
    let result = null
    let failure = null
    let buf = ''
    let stderrTail = ''
    const timer = setTimeout(() => {
      failure = new PrepError(EXIT.CLAUDE_FAILED, `claude 超過 ${timeoutMin} 分鐘沒有結束，已停止。`)
      child.kill()
    }, timeoutMin * 60_000)
    const onLine = (line) => {
      if (!line.trim()) return
      let msg
      try {
        msg = JSON.parse(line)
      } catch {
        return
      }
      if (msg.type === 'system' && msg.subtype === 'init' && !init) {
        init = msg
        if (!allowSubscription && msg.apiKeySource !== REQUIRED_KEY_SOURCE) {
          failure = new PrepError(
            EXIT.KEY_SOURCE,
            `claude 回報的 apiKeySource 是 ${JSON.stringify(msg.apiKeySource ?? null)}，不是 ${REQUIRED_KEY_SOURCE}：已停止，不寫結果。`,
          )
          child.kill()
        }
      } else if (msg.type === 'result') {
        result = msg
      }
    }
    child.stdout.setEncoding('utf8')
    child.stdout.on('data', (d) => {
      buf += d
      let i
      while ((i = buf.indexOf('\n')) >= 0) {
        onLine(buf.slice(0, i))
        buf = buf.slice(i + 1)
      }
    })
    child.stderr.setEncoding('utf8')
    child.stderr.on('data', (d) => {
      stderrTail = (stderrTail + d).slice(-2000)
    })
    child.on('error', (err) => {
      failure ??= new PrepError(EXIT.CLAUDE_FAILED, `無法執行 claude：${err.message}`)
    })
    child.on('close', (code) => {
      clearTimeout(timer)
      if (buf) onLine(buf)
      cleanup()
      const durationMs = Date.now() - started
      if (failure) {
        failure.init = init
        failure.result = result
        reject(failure)
        return
      }
      if (!result) {
        const tail = sanitize(stderrTail.trim()).text.split('\n').slice(-3).join(' ')
        reject(new PrepError(EXIT.CLAUDE_FAILED, `claude 結束（exit ${code}）但沒有結果行。${tail ? `stderr：${tail}` : ''}`))
        return
      }
      if (result.is_error || result.subtype !== 'success') {
        const e = new PrepError(
          EXIT.CLAUDE_FAILED,
          `claude 回報失敗（${result.subtype ?? 'error'}）：${sanitize(String(result.result ?? '')).text.slice(0, 300)}`,
        )
        e.init = init
        e.result = result
        reject(e)
        return
      }
      resolve({ text: String(result.result ?? ''), init, result, durationMs })
    })
    child.stdin.on('error', () => {
      // claude exited before reading everything (e.g. killed at init); reported via close.
    })
    child.stdin.end(prompt, 'utf8')
  })
}

/** The `.meta.json` object for one claude -p run. */
export function metaFromRun({ usecase, args, model, run, estimatedInputTokens, sources, redactions, homePaths, now = new Date() }) {
  const u = run.result.usage ?? {}
  return {
    tool: 'tools/api-prep',
    usecase,
    args,
    created_at: isoLocal(now),
    mode: 'claude-p',
    model: run.init?.model ?? model,
    requested_model: model,
    apiKeySource: run.init?.apiKeySource ?? null,
    claude_code_version: run.init?.claude_code_version ?? null,
    input_tokens: u.input_tokens ?? null,
    output_tokens: u.output_tokens ?? null,
    cache_creation_input_tokens: u.cache_creation_input_tokens ?? null,
    cache_read_input_tokens: u.cache_read_input_tokens ?? null,
    total_cost_usd: run.result.total_cost_usd ?? null,
    duration_ms: run.result.duration_ms ?? run.durationMs,
    estimated_input_tokens: estimatedInputTokens,
    redactions,
    home_paths_replaced: homePaths,
    sources,
  }
}

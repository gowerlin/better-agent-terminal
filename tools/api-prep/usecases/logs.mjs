// T1159 use case B: `logs [--since <date>] [--log-dir <dir>]` — pre-screen for the PLAN-067 weekly
// log review. Counts known patterns in BAT's debug-*.log and bat-scripts*.log locally (count, first
// and last time, per day, top messages) and sends the model only that table plus a few masked sample
// lines per category. The local table is also appended to the output unchanged.

import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import readline from 'node:readline'

import { EXIT, PrepError, ctRoot, findRecordFile, frontmatterScalar, splitFrontmatter } from '../lib/common.mjs'
import { redactSecrets, sanitize } from '../lib/redact.mjs'

/** Categories counted locally. A line can fall into several. */
export const LOG_CATEGORIES = [
  { id: 'error', label: 'ERROR 等級', test: (l) => /\]\s\[ERROR\]\s/.test(l) },
  { id: 'warn', label: 'WARN 等級', test: (l) => /\]\s\[WARN(?:ING)?\]\s/.test(l) },
  // bat-scripts.log JSON lines: a non-null error, a failed / error result or an upper-case error code
  // (NOT_FOUND, …), a failing event name, or a helper exit with a non-zero code. Normal lines carry
  // `"error":null` and results such as ok / OK / unchanged / started / blocked / held / pending.
  {
    id: 'helper-error',
    label: 'bat-scripts 失敗事件',
    test: (l) =>
      l.startsWith('{') &&
      (/"error":"/.test(l) ||
        /"result":"(?:fail(?:ed|ure)?|error|timeout|reject(?:ed)?)\b/i.test(l) ||
        /"result":"(?!OK")[A-Z][A-Z_]{2,}"/.test(l) ||
        /"event":"[^"]*(?:fail|error|reject|timeout)/i.test(l) ||
        /"event":"exit"[^}]*"code":[1-9]/.test(l)),
  },
  { id: 'main-stall', label: '[main-stall]', test: (l) => l.includes('[main-stall]') },
  { id: 'renderer-longtask', label: '[renderer-longtask]', test: (l) => l.includes('[renderer-longtask]') },
  { id: 'git-slow', label: '[git] slow', test: (l) => l.includes('[git] slow') },
  { id: 'late-pong', label: 'late pong', test: (l) => l.includes('late pong') },
  { id: 'launch-suspect', label: 'launch-suspect', test: (l) => l.includes('launch-suspect') },
  { id: 'ask-invalid-input', label: 'ask-invalid-input / INVALID_INPUT', test: (l) => /ask-invalid-input|INVALID_INPUT/.test(l) },
  { id: 'uncaught', label: 'uncaughtException / unhandledRejection', test: (l) => /uncaughtException|unhandledRejection/.test(l) },
  { id: 'recovery', label: 'Terminal Server recovery / RECOVERY_PENDING', test: (l) => /RECOVERY_PENDING|\[recovery\]|attempting recovery|Terminal Server died/.test(l) },
  { id: 'worktree-failed', label: 'WORKTREE_FAILED', test: (l) => l.includes('WORKTREE_FAILED') },
  { id: 'held-full', label: 'notify-hold held-full', test: (l) => l.includes('held-full') },
  { id: 'crash', label: 'crash / render-process-gone', test: (l) => !l.includes('crashDumps path') && /render-process-gone|child-process-gone|(?<!not a )\bcrash(?:ed|es)?\b/i.test(l) },
]

const SAMPLES_PER_CATEGORY = 3
const TOP_MESSAGES = 5
const SAMPLE_MAX_CHARS = 300

/** Timestamp (ms) of a log line: `[ISO] [LEVEL] …` (debug log) or `{"ts":"ISO",…}` (bat-scripts), or null. */
export function lineTime(line) {
  const m = /^\[(\d{4}-\d\d-\d\dT[\d:.]+Z?)\]/.exec(line) ?? /"ts":"(\d{4}-\d\d-\d\dT[\d:.]+Z?)"/.exec(line)
  if (!m) return null
  const t = Date.parse(m[1])
  return Number.isNaN(t) ? null : t
}

/** A message with times, numbers, ids and paths flattened, for grouping similar lines. */
export function normalizeMessage(line) {
  return line
    .replace(/^\[[^\]]*\]\s*/, '')
    .replace(/"ts":"[^"]*",?/, '')
    .replace(/\b[0-9a-f]{8}-[0-9a-f-]{27,}\b/gi, '<id>')
    .replace(/[A-Za-z]:\\[^\s"']+|\/(?:Users|home)\/[^\s"']+/g, '<path>')
    .replace(/\d+(?:\.\d+)?/g, '#')
    .slice(0, 160)
}

export function newStats() {
  const cats = {}
  for (const c of LOG_CATEGORIES) cats[c.id] = { count: 0, first: null, last: null, perDay: {}, perFile: {}, messages: new Map(), samples: [] }
  return { files: [], linesRead: 0, linesInRange: 0, cats }
}

/**
 * Count one line into `stats` (sinceMs filter applied by the caller). A counted line is masked
 * first, so neither its sample nor its grouped message (digits flattened) can carry a key.
 */
export function countLine(stats, line, t, file) {
  let masked = null
  for (const c of LOG_CATEGORIES) {
    if (!c.test(line)) continue
    masked ??= redactSecrets(line).text
    const s = stats.cats[c.id]
    s.count++
    if (t !== null) {
      if (s.first === null || t < s.first) s.first = t
      if (s.last === null || t > s.last) s.last = t
      const day = new Date(t).toISOString().slice(0, 10)
      s.perDay[day] = (s.perDay[day] ?? 0) + 1
    }
    s.perFile[file] = (s.perFile[file] ?? 0) + 1
    const key = normalizeMessage(masked)
    const prev = s.messages.get(key)
    s.messages.set(key, prev ? prev + 1 : 1)
    if (s.samples.length < SAMPLES_PER_CATEGORY && !s.samples.some((x) => normalizeMessage(x) === key)) {
      s.samples.push(masked.length > SAMPLE_MAX_CHARS ? `${masked.slice(0, SAMPLE_MAX_CHARS)}…` : masked)
    }
  }
}

/** Read one log file line by line into `stats`, keeping lines at or after `sinceMs`. */
export async function scanFile(stats, filePath, sinceMs) {
  const name = path.basename(filePath)
  stats.files.push(name)
  const rl = readline.createInterface({ input: fs.createReadStream(filePath, { encoding: 'utf8' }), crlfDelay: Infinity })
  let lastT = null
  for await (const line of rl) {
    stats.linesRead++
    const t = lineTime(line)
    if (t !== null) lastT = t
    const eff = t ?? lastT
    if (eff !== null && eff < sinceMs) continue
    stats.linesInRange++
    countLine(stats, line, eff, name)
  }
}

/** BAT's Logs directory: --log-dir, BAT_USER_DATA/Logs (inside a BAT tab), else the platform default. */
export function resolveLogDir(opt, env = process.env, platform = process.platform, home = os.homedir()) {
  if (opt) return path.resolve(opt)
  if (env.BAT_USER_DATA && path.isAbsolute(env.BAT_USER_DATA)) return path.join(env.BAT_USER_DATA, 'Logs')
  if (platform === 'win32') return path.join(env.APPDATA ?? path.join(home, 'AppData', 'Roaming'), 'BetterAgentTerminal', 'Logs')
  if (platform === 'darwin') return path.join(home, 'Library', 'Application Support', 'BetterAgentTerminal', 'Logs')
  return path.join(env.XDG_CONFIG_HOME ?? path.join(home, '.config'), 'BetterAgentTerminal', 'Logs')
}

/** Start of the window: --since, else PLAN-067 last_review_at, else 7 days ago. */
export function resolveSince(opt, root, now = Date.now()) {
  if (opt) {
    const t = Date.parse(/^\d{4}-\d\d-\d\d$/.test(opt) ? `${opt}T00:00:00` : opt)
    if (Number.isNaN(t)) throw new PrepError(EXIT.USAGE, `--since 的值不是日期：${opt}`)
    return { ms: t, from: '--since' }
  }
  const plan = findRecordFile(root, 'PLAN-067')
  if (plan) {
    const v = frontmatterScalar(splitFrontmatter(fs.readFileSync(plan, 'utf8')).frontmatter, 'last_review_at')
    const t = v ? Date.parse(v) : NaN
    if (!Number.isNaN(t)) return { ms: t, from: `PLAN-067 last_review_at（${v}）` }
  }
  return { ms: now - 7 * 86_400_000, from: '預設：7 天前' }
}

/** Log files in `dir` worth reading for a window starting at `sinceMs` (by modification time). */
export function listLogFiles(dir, sinceMs) {
  let names
  try {
    names = fs.readdirSync(dir)
  } catch {
    return null
  }
  return names
    .filter((n) => /^debug-.*\.log$/.test(n) || /^bat-scripts.*\.log$/.test(n))
    .map((n) => ({ n, st: fs.statSync(path.join(dir, n)) }))
    .filter(({ st }) => st.isFile() && st.mtimeMs >= sinceMs)
    .sort((a, b) => a.n.localeCompare(b.n))
    .map(({ n }) => path.join(dir, n))
}

const fmtTime = (t) => (t === null ? '—' : new Date(t).toISOString().replace('T', ' ').slice(0, 19) + 'Z')

/** Markdown table + per-category detail of `stats` (already masked). */
export function renderStats(stats, { since, sanitizeOpts } = {}) {
  const lines = []
  lines.push(`範圍：${since ? fmtTime(since.ms) : '—'} 起（${since?.from ?? ''}）；讀了 ${stats.files.length} 個檔、${stats.linesRead} 行，範圍內 ${stats.linesInRange} 行。`)
  lines.push('')
  lines.push('| 類別 | 次數 | 第一次 | 最後一次 |')
  lines.push('|---|---:|---|---|')
  for (const c of LOG_CATEGORIES) {
    const s = stats.cats[c.id]
    lines.push(`| ${c.label} | ${s.count} | ${fmtTime(s.first)} | ${fmtTime(s.last)} |`)
  }
  for (const c of LOG_CATEGORIES) {
    const s = stats.cats[c.id]
    if (s.count === 0) continue
    lines.push('', `### ${c.label}（${s.count}）`)
    const days = Object.entries(s.perDay).sort(([a], [b]) => a.localeCompare(b))
    if (days.length) lines.push(`每日：${days.map(([d, n]) => `${d.slice(5)} ${n}`).join('、')}`)
    const files = Object.entries(s.perFile).sort((a, b) => b[1] - a[1]).slice(0, 5)
    lines.push(`檔案：${files.map(([f, n]) => `${f} ${n}`).join('、')}`)
    const top = [...s.messages.entries()].sort((a, b) => b[1] - a[1]).slice(0, TOP_MESSAGES)
    lines.push('最常見的訊息（數字已換成 #）：')
    for (const [m, n] of top) lines.push(`- ${n}× ${sanitize(m, sanitizeOpts).text}`)
    lines.push('樣本行（已遮罩）：')
    for (const x of s.samples) lines.push(`    ${sanitize(x, sanitizeOpts).text}`)
  }
  return lines.join('\n')
}

export const INSTRUCTIONS = `你要替 BAT 的每週日誌清查（PLAN-067）寫一份「清查預篩報告」。材料是腳本在本機統計的結果：每個類別的次數、時間範圍、每日分布、最常見訊息與少量樣本行（已遮罩，原始日誌沒有送出）。

請輸出：
1. **摘要**（三行內）：這段期間最值得注意的事。
2. **異常類別**：依嚴重度列出有出現的類別，每項寫次數、集中在哪幾天或哪個檔、代表的可能原因（標明是推測）。
3. **趨勢**：從每日分布看得出的增加、集中爆發或消失。
4. **建議深查項目**：清查工單應該打開原始日誌細看的項目，每項寫要看哪個檔、搜尋什麼字串、要確認什麼。
5. **看起來正常的類別**：一行列出。

只依統計與樣本判斷，不得推測沒有出現在材料裡的錯誤訊息。`

export async function collectLogs(ctx, _positional, opts) {
  const root = ctRoot(ctx.repo, ctx.env)
  const since = resolveSince(opts.since, root, ctx.now?.().getTime() ?? Date.now())
  const dir = resolveLogDir(opts.logDir, ctx.env)
  const files = listLogFiles(dir, since.ms)
  const shownDir = sanitize(dir, ctx.sanitizeOpts).text
  if (files === null) throw new PrepError(EXIT.ERROR, `讀不到日誌目錄：${shownDir}（可用 --log-dir 指定）`)
  if (files.length === 0) throw new PrepError(EXIT.ERROR, `${shownDir} 在 ${new Date(since.ms).toISOString()} 之後沒有日誌檔`)
  const stats = newStats()
  for (const f of files) await scanFile(stats, f, since.ms)
  const table = renderStats(stats, { since, sanitizeOpts: ctx.sanitizeOpts })
  ctx.appendix = `## 附錄：本機統計（未經模型）\n\n${table}`
  const materials = [
    {
      label: `日誌統計（${stats.files.length} 個檔：${stats.files.join(', ')}）`,
      text: table,
      source: { kind: 'log-stats', dir: shownDir, files: stats.files, since: new Date(since.ms).toISOString(), since_from: since.from, lines_read: stats.linesRead, lines_in_range: stats.linesInRange },
    },
  ]
  return { slug: 'logs', job: { instructions: INSTRUCTIONS, materials, outputTokens: 2_000 } }
}

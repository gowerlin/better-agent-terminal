// T1159 use case D: `summarize <glob>… | <D###[-D###]>` — one independent summary per document,
// collected into one Markdown file. Many documents (≥ --batch-threshold, default 4) with
// ANTHROPIC_API_KEY go through the Message Batches API at half price (poll ≥ 30 s; Ctrl+C keeps the
// batch, `--resume-batch <id>` collects it later); a few go through `claude -p` one by one.
//
// Decision range mode (`D110-D118`): each decision is one document made of its index row, its
// detail section (when any), the work orders it names and `git log --grep`. The output is a draft
// only: the decision log itself is never edited.

import fs from 'node:fs'
import path from 'node:path'

import {
  EXIT,
  PROMPT_OVERHEAD_TOKENS,
  PrepError,
  SYSTEM_PROMPT,
  buildPrompt,
  ctRoot,
  estimateCost,
  estimateTokens,
  findRecordFile,
  formatBytes,
  formatUsd,
  hasApiKey,
  isoLocal,
  resolveOutDir,
  runClaude,
  safeSlug,
  sectionText,
  truncate,
  workOrderWithoutReport,
  writeOutput,
} from '../lib/common.mjs'
import { globFiles } from '../lib/glob.mjs'
import {
  DEFAULT_POLL_INTERVAL_S,
  MIN_POLL_INTERVAL_S,
  createBatch,
  getResults,
  indexResults,
  isBatchId,
  loadState,
  pollBatch,
  removeState,
  saveState,
} from '../lib/batches.mjs'

export const DEFAULT_BATCH_THRESHOLD = 4
export const DEFAULT_MAX_DOCS = 50
export const DEFAULT_MAX_OUTPUT_TOKENS = 2_048
const MAX_DOC_CHARS = 60_000
const ASSUMED_OUTPUT_PER_DOC = 800
const BATCH_KEY_SOURCE = 'ANTHROPIC_API_KEY（Message Batches API 直接呼叫）'

/** [from, to] numbers for `D110`, `D110-D118`, `D110~118`, `D110..D118`, `D110～D118`; else null. */
export function parseDecisionRange(s) {
  const m = /^D(\d+)(?:\s*(?:-|~|～|\.\.)\s*D?(\d+))?$/i.exec(String(s).trim())
  if (!m) return null
  const a = Number(m[1])
  const b = m[2] === undefined ? a : Number(m[2])
  return a <= b ? [a, b] : [b, a]
}

export const DOC_INSTRUCTIONS = `請為下面這一份材料寫獨立摘要（不要參考其他文件）。輸出：
- **重點**（3～6 點）
- **決定或結論**（有才寫）
- **未結事項**（有才寫）
- **提到的編號**（T／BUG／PLAN／D 編號，照原文）
只依材料，不確定就寫「不確定」。`

export const DECISION_INSTRUCTIONS = `材料是某一筆決策的索引列，以及從當時的工單、commit 找到的相關紀錄。這筆決策缺少詳細紀錄，請寫一段「詳細紀錄草稿」：
- **背景**：當時要解決什麼問題
- **決定**：決定了什麼（以索引列為準）
- **理由**：材料看得出的理由；看不出就寫「材料不足」
- **影響**：影響哪些功能、工單或後續決策
- **來源**：列出用到的工單編號與 commit hash
這只是草稿（不會直接寫進決策日誌）：不得推測材料沒有的內容，不確定就標「不確定」。`

/** Decision log files under _ct-workorders/ (hot file and archives). */
function decisionFiles(root) {
  const dir = path.join(root, '_ct-workorders')
  return globFiles(dir, '**/*decision*.md').map((f) => path.join(dir, f))
}

/** One document per decision number in [a, b]. */
export function collectDecisionDocs(root, git, [a, b], maxDocs) {
  const files = decisionFiles(root).map((f) => ({ f, text: fs.readFileSync(f, 'utf8') }))
  const docs = []
  for (let n = a; n <= b && docs.length < maxDocs; n++) {
    const id = `D${n}`
    const rows = []
    let detail = ''
    for (const { text } of files) {
      for (const l of text.split(/\r?\n/)) if (new RegExp(`^\\|\\s*${id}\\s*\\|`).test(l)) rows.push(l)
      if (!detail) detail = sectionText(text, `### ${id}`)
    }
    const commits = git(['log', '--all', '-E', `--grep=(^|[^0-9A-Za-z])${id}([^0-9]|$)`, '--format=%h %ad %s', '--date=short', '-n', '15'], { allowFail: true }).trim()
    const woIds = [...new Set([...`${rows.join('\n')}\n${detail}`.matchAll(/\b(?:[A-Z]{2,4}-)?T\d{4,5}\b/g)].map((m) => m[0]))].slice(0, 5)
    const wos = []
    for (const w of woIds) {
      const f = findRecordFile(root, w)
      if (!f) continue
      const t = fs.readFileSync(f, 'utf8')
      const summary = sectionText(t, '### 結果摘要')
      wos.push(`#### ${w}\n${truncate(workOrderWithoutReport(t), 3_000)}${summary ? `\n\n〈結果摘要〉\n${truncate(summary, 2_000)}` : ''}`)
    }
    if (!rows.length && !detail && !commits && !wos.length) continue
    const parts = [
      `### 索引列\n${rows.join('\n') || '（沒有）'}`,
      `### 詳細紀錄\n${detail || '（沒有）'}`,
      `### git log --grep ${id}\n${commits || '（沒有）'}`,
      `### 相關工單\n${wos.join('\n\n') || '（沒有）'}`,
    ]
    docs.push({ label: `決策 ${id}`, text: parts.join('\n\n'), source: { kind: 'decision', id, workorders: woIds, has_detail: Boolean(detail) } })
  }
  return docs
}

/** One document per file matching the globs. */
export function collectFileDocs(repo, patterns, maxDocs) {
  const seen = new Set()
  const docs = []
  for (const p of patterns) {
    for (const f of globFiles(repo, p)) {
      if (seen.has(f) || docs.length >= maxDocs) continue
      seen.add(f)
      const text = fs.readFileSync(path.join(repo, f), 'utf8')
      docs.push({ label: f, text: truncate(text, MAX_DOC_CHARS, `…（超過 ${MAX_DOC_CHARS} 字，以下截斷）`), source: { kind: 'file', path: f, bytes: Buffer.byteLength(text, 'utf8') } })
    }
  }
  return docs
}

function intOpt(name, v, def, min) {
  if (v === undefined) return def
  const n = Number(v)
  if (!Number.isInteger(n) || n < min) throw new PrepError(EXIT.USAGE, `--${name} 要是 ≥ ${min} 的整數`)
  return n
}

function combinedMarkdown(title, model, mode, docs, results) {
  const out = [`> 批次摘要（tools/api-prep \`summarize\`，模型 ${model}，${mode}）：每份文件各自摘要，僅供參考，細節以原始檔案為準。`, '', `# ${title}`]
  for (const d of docs) {
    const r = results[d.custom_id]
    out.push('', `## ${d.label}`, '')
    out.push(r && !r.error ? r.text.trim() : `（這份沒有結果：${r?.error ?? '缺少'}）`)
  }
  return out.join('\n')
}

/** Batch path: create → save state → poll → results → output. Also used by --resume-batch. */
async function finishBatch(ctx, state) {
  const { out, env, common } = ctx
  const outDir = resolveOutDir(ctx.repo, common.outDir)
  out(`[api-prep] summarize：等待 batch ${state.batch_id}（每 ${state.poll_interval_s} 秒查一次；Ctrl+C 可中斷，之後以 --resume-batch ${state.batch_id} 續取）`)
  const ended = await pollBatch({
    id: state.batch_id,
    env,
    fetch: ctx.deps.fetch,
    intervalS: state.poll_interval_s,
    sleep: ctx.deps.sleep,
    signal: ctx.signal,
    onStatus: (b) => {
      const c = b.request_counts ?? {}
      out(`  ${b.processing_status}：處理中 ${c.processing ?? '?'}、成功 ${c.succeeded ?? '?'}、失敗 ${c.errored ?? '?'}`)
    },
  })
  const results = indexResults(await getResults({ batch: ended, env, fetch: ctx.deps.fetch }))
  let input = 0
  let output = 0
  let ok = 0
  let cost = 0
  for (const r of Object.values(results)) {
    const i = r.usage.input_tokens ?? 0
    const o = r.usage.output_tokens ?? 0
    input += i
    output += o
    // Priced per request: Haiku's long-prompt price depends on each request's own input.
    const c = estimateCost(state.model, i, o, 0.5)
    cost = cost === null || c === null ? null : cost + c
    if (!r.error) ok++
  }
  const started = Date.parse(state.created_at)
  const meta = {
    tool: 'tools/api-prep',
    usecase: 'summarize',
    args: state.args,
    created_at: isoLocal(ctx.now?.() ?? new Date()),
    mode: 'batches',
    batch_id: state.batch_id,
    model: state.model,
    requested_model: state.model,
    apiKeySource: BATCH_KEY_SOURCE,
    input_tokens: input,
    output_tokens: output,
    total_cost_usd: cost,
    cost_is_estimate: true,
    cost_note: 'Batches API 不回報花費：依 usage × 單價 × 0.5 估算，實際以 Console 為準',
    duration_ms: Number.isNaN(started) ? null : Date.now() - started,
    docs_total: state.docs.length,
    docs_succeeded: ok,
    estimated_input_tokens: state.estimated_input_tokens,
    redactions: state.redactions,
    home_paths_replaced: state.home_paths,
    sources: state.docs.map((d) => d.source),
  }
  const md = combinedMarkdown(state.title, state.model, 'Message Batches API', state.docs, results)
  const { mdPath, metaPath } = writeOutput(outDir, state.slug, md, meta, ctx.now?.())
  removeState(outDir, state.batch_id)
  out(`輸出：${mdPath}`)
  out(`紀錄：${metaPath}`)
  out(`花費（估計，Batches 半價）：${formatUsd(meta.total_cost_usd)}；${ok}/${state.docs.length} 份成功；輸入 ${input} / 輸出 ${output} token`)
  return ok === state.docs.length ? EXIT.OK : EXIT.CLAUDE_FAILED
}

export async function runSummarize(ctx, positional, opts) {
  const { out, env, common } = ctx
  const outDir = resolveOutDir(ctx.repo, common.outDir)
  const pollS = intOpt('poll-interval', opts.pollInterval, DEFAULT_POLL_INTERVAL_S, MIN_POLL_INTERVAL_S)

  if (opts.resumeBatch) {
    if (!isBatchId(opts.resumeBatch)) throw new PrepError(EXIT.USAGE, `--resume-batch 的值不合法：${opts.resumeBatch}`)
    const state = loadState(outDir, opts.resumeBatch)
    if (opts.pollInterval !== undefined) state.poll_interval_s = pollS
    return finishBatch(ctx, state)
  }

  if (positional.length === 0) throw new PrepError(EXIT.USAGE, '用法：summarize <glob>… 或 summarize D110-D118（或 --resume-batch <id>）')
  const maxDocs = intOpt('max-docs', opts.maxDocs, DEFAULT_MAX_DOCS, 1)
  const threshold = intOpt('batch-threshold', opts.batchThreshold, DEFAULT_BATCH_THRESHOLD, 1)
  const maxOut = intOpt('max-output-tokens', opts.maxOutputTokens, DEFAULT_MAX_OUTPUT_TOKENS, 64)
  if (opts.batch && opts.noBatch) throw new PrepError(EXIT.USAGE, '--batch 與 --no-batch 只能擇一')

  const range = positional.length === 1 ? parseDecisionRange(positional[0]) : null
  const root = ctRoot(ctx.repo, ctx.env)
  let docs
  let instructions
  let title
  let slug
  if (range) {
    docs = collectDecisionDocs(root, ctx.git, range, maxDocs)
    instructions = DECISION_INSTRUCTIONS
    title = `決策 D${range[0]}${range[1] !== range[0] ? `～D${range[1]}` : ''} 詳細紀錄草稿`
    slug = `summarize-D${range[0]}-D${range[1]}`
  } else {
    docs = collectFileDocs(ctx.repo, positional, maxDocs)
    instructions = opts.focus ? `${DOC_INSTRUCTIONS}\n\n另外特別注意：${opts.focus}` : DOC_INSTRUCTIONS
    title = `文件摘要（${positional.join(' ')}）`
    slug = `summarize-${positional[0]}`
  }
  if (docs.length === 0) throw new PrepError(EXIT.ERROR, '沒有找到任何文件（glob 沒有命中，或決策範圍內沒有材料）')

  const built = docs.map((d, i) => {
    const b = buildPrompt({ instructions, materials: [d] }, ctx.sanitizeOpts)
    return { ...d, custom_id: `doc-${String(i + 1).padStart(3, '0')}`, prompt: b.prompt, source: b.sources[0], redactions: b.redactions, homePaths: b.homePaths, tokens: estimateTokens(b.prompt) + PROMPT_OVERHEAD_TOKENS }
  })
  const totalTokens = built.reduce((s, d) => s + d.tokens, 0)
  const redactions = built.reduce((s, d) => s + d.redactions, 0)
  const homePaths = built.reduce((s, d) => s + d.homePaths, 0)
  const over = built.filter((d) => d.tokens > common.maxInputTokens)
  const keyPresent = hasApiKey(env)
  const useBatch = Boolean(opts.batch) || (!opts.noBatch && keyPresent && built.length >= threshold)
  const discount = useBatch ? 0.5 : 1
  // Priced per request (Haiku's long-prompt price depends on each request's own input).
  const sumCost = (outTokens) =>
    built.reduce((s, d) => {
      const c = estimateCost(common.model, d.tokens, outTokens, discount)
      return s === null || c === null ? null : s + c
    }, 0)
  const estCost = sumCost(ASSUMED_OUTPUT_PER_DOC)
  const worstCost = sumCost(maxOut)

  const describe = () => {
    out(`模型：${common.model}`)
    out(`方式：${useBatch ? `Message Batches API（半價；${built.length} 份 ≥ 門檻 ${threshold} 或指定 --batch）` : `claude -p 逐份（${built.length} 份）`}`)
    out('文件：')
    for (const d of built) out(`  - ${d.label}　${formatBytes(d.source.bytes)}　≈ ${d.tokens.toLocaleString('en-US')} token${d.tokens > common.maxInputTokens ? '　⚠️ 超過上限' : ''}`)
    out(`合計：≈ ${totalTokens.toLocaleString('en-US')} token（每份上限 ${common.maxInputTokens.toLocaleString('en-US')}；遮罩 ${redactions} 處、家目錄路徑 ${homePaths} 處）`)
    out(`估計花費：≈ ${formatUsd(estCost)}（每份假設輸出 ${ASSUMED_OUTPUT_PER_DOC} token${useBatch ? '，Batches 半價' : ''}；估計值）`)
    out(`ANTHROPIC_API_KEY：${keyPresent ? '有' : '沒有（真跑需要在 API 額度分頁執行）'}`)
  }

  if (common.dryRun) {
    out(`[api-prep] summarize — dry-run（不呼叫 claude、不建立 batch）`)
    describe()
    if (over.length) out(`⚠️ ${over.length} 份估計超過上限：真跑會停止。`)
    out('每份的指示：')
    for (const l of instructions.split('\n').slice(0, 12)) out(`  │ ${l}`)
    out(`輸出位置（真跑時）：${path.join(outDir, `<時間>-${safeSlug(slug)}.md`)}（＋ .meta.json）`)
    return EXIT.OK
  }

  if (useBatch && !keyPresent) throw new PrepError(EXIT.NO_API_KEY, 'Message Batches API 需要 ANTHROPIC_API_KEY：請在 API 額度分頁執行（或加 --no-batch）。')
  if (!useBatch && !keyPresent && !common.allowSubscription) throw new PrepError(EXIT.NO_API_KEY, '請在 API 額度分頁執行（或加 --allow-subscription）：目前的環境沒有 ANTHROPIC_API_KEY。')
  if (over.length) {
    describe()
    throw new PrepError(EXIT.OVER_LIMIT, `${over.length} 份估計超過上限 ${common.maxInputTokens.toLocaleString('en-US')} token：已停止，沒有送出任何一份。`)
  }

  const docMeta = built.map((d) => ({ custom_id: d.custom_id, label: d.label, source: d.source }))

  if (useBatch) {
    if (worstCost !== null && worstCost > common.maxBudgetUsd) {
      describe()
      throw new PrepError(EXIT.OVER_LIMIT, `最壞情況估計 ${formatUsd(worstCost)}（每份輸出 ${maxOut} token）超過 --max-budget-usd ${common.maxBudgetUsd}：已停止。`)
    }
    const requests = built.map((d) => ({
      custom_id: d.custom_id,
      params: { model: common.model, max_tokens: maxOut, system: SYSTEM_PROMPT, messages: [{ role: 'user', content: d.prompt }] },
    }))
    const batch = await createBatch({ requests, env, fetch: ctx.deps.fetch })
    if (!isBatchId(batch?.id)) throw new PrepError(EXIT.ERROR, '建立 batch：回應沒有 id')
    const state = {
      batch_id: batch.id,
      usecase: 'summarize',
      args: ctx.argv,
      model: common.model,
      title,
      slug,
      created_at: new Date().toISOString(),
      poll_interval_s: pollS,
      estimated_input_tokens: totalTokens,
      redactions,
      home_paths: homePaths,
      docs: docMeta,
    }
    saveState(outDir, state)
    out(`[api-prep] summarize：已建立 batch ${batch.id}（${built.length} 份）`)
    return finishBatch(ctx, state)
  }

  // claude -p, one document at a time, within --max-budget-usd overall.
  const claude = ctx.getClaude()
  const results = {}
  let spent = 0
  let input = 0
  let output = 0
  let firstInit = null
  const started = Date.now()
  let stopped = null
  for (const d of built) {
    const remaining = common.maxBudgetUsd - spent
    if (remaining < 0.01) {
      stopped = `累計花費 ${formatUsd(spent)} 已達 --max-budget-usd，其餘未送出`
      break
    }
    out(`[api-prep] summarize：${d.label}（≈ ${d.tokens.toLocaleString('en-US')} token）…`)
    const run = await runClaude({
      prompt: d.prompt,
      model: common.model,
      maxBudgetUsd: Number(remaining.toFixed(2)),
      allowSubscription: common.allowSubscription,
      claude,
      timeoutMin: common.timeoutMin,
      env,
      deps: ctx.deps,
    })
    firstInit ??= run.init
    spent += run.result.total_cost_usd ?? 0
    input += run.result.usage?.input_tokens ?? 0
    output += run.result.usage?.output_tokens ?? 0
    results[d.custom_id] = { text: run.text, error: null }
  }
  for (const d of built) results[d.custom_id] ??= { text: '', error: stopped ? '超過預算未送出' : '缺少' }
  const meta = {
    tool: 'tools/api-prep',
    usecase: 'summarize',
    args: ctx.argv,
    created_at: isoLocal(ctx.now?.() ?? new Date()),
    mode: 'claude-p',
    model: firstInit?.model ?? common.model,
    requested_model: common.model,
    apiKeySource: firstInit?.apiKeySource ?? null,
    claude_code_version: firstInit?.claude_code_version ?? null,
    input_tokens: input,
    output_tokens: output,
    total_cost_usd: spent,
    duration_ms: Date.now() - started,
    docs_total: built.length,
    docs_succeeded: Object.values(results).filter((r) => !r.error).length,
    stopped,
    estimated_input_tokens: totalTokens,
    redactions,
    home_paths_replaced: homePaths,
    sources: docMeta.map((d) => d.source),
  }
  const md = combinedMarkdown(title, meta.model, 'claude -p 逐份', docMeta, results)
  const { mdPath, metaPath } = writeOutput(outDir, slug, md, meta, ctx.now?.())
  out(`輸出：${mdPath}`)
  out(`紀錄：${metaPath}`)
  out(`花費：${formatUsd(spent)}（apiKeySource=${meta.apiKeySource}）${stopped ? `；⚠️ ${stopped}` : ''}`)
  return stopped ? EXIT.OVER_LIMIT : EXIT.OK
}

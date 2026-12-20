// T1159: the one-prompt flow shared by use cases A, B, C and E:
// material → prompt → (dry-run report | input cap → claude -p → .api-prep/ output).

import path from 'node:path'

import {
  EXIT,
  PROMPT_OVERHEAD_TOKENS,
  PrepError,
  buildPrompt,
  estimateCost,
  estimateTokens,
  formatBytes,
  formatUsd,
  hasApiKey,
  metaFromRun,
  resolveOutDir,
  runClaude,
  writeOutput,
} from './common.mjs'

/** Output tokens assumed by the dry-run cost estimate. */
export const ASSUMED_OUTPUT_TOKENS = 2_000

/** Lines describing a prompt for --dry-run (and the over-limit stop). */
export function describePrompt({ usecase, model, built, estimatedTokens, maxInputTokens, env, outputTokens = ASSUMED_OUTPUT_TOKENS, discount = 1 }) {
  const lines = []
  lines.push(`模型：${model}`)
  lines.push('材料：')
  for (const s of built.sources) lines.push(`  - ${s.label}　${formatBytes(s.bytes)}`)
  const total = Buffer.byteLength(built.prompt, 'utf8')
  lines.push(`提示詞合計：${formatBytes(total)}（遮罩 ${built.redactions} 處、家目錄路徑 ${built.homePaths} 處）`)
  lines.push(`估計輸入 token：≈ ${estimatedTokens.toLocaleString('en-US')}（上限 ${maxInputTokens.toLocaleString('en-US')}）`)
  lines.push(
    `估計花費：≈ ${formatUsd(estimateCost(model, estimatedTokens, outputTokens, discount))}（輸入＋假設輸出 ${outputTokens.toLocaleString('en-US')} token${discount !== 1 ? '，Batches 半價' : ''}；估計值，實際以 .meta.json 的 total_cost_usd 為準）`,
  )
  lines.push(`ANTHROPIC_API_KEY：${hasApiKey(env) ? '有' : '沒有（真跑需要在 API 額度分頁執行）'}`)
  return lines
}

/** First lines of the instructions, for the dry-run summary. */
export function promptPreview(instructions, maxLines = 25) {
  const lines = instructions.trim().split('\n')
  const head = lines.slice(0, maxLines)
  if (lines.length > maxLines) head.push(`…（另 ${lines.length - maxLines} 行）`)
  return head.map((l) => `  │ ${l}`)
}

/**
 * Run one job. `ctx` = { usecase, argv, slug, repo, common, env, out, deps, appendix? }.
 * `job` = { instructions, materials, outputTokens?, header? }. Returns an exit code.
 */
export async function runSingleJob(ctx, job) {
  const { common, env, out } = ctx
  const built = buildPrompt(job, ctx.sanitizeOpts)
  const estimatedTokens = estimateTokens(built.prompt) + PROMPT_OVERHEAD_TOKENS
  const desc = describePrompt({
    usecase: ctx.usecase,
    model: common.model,
    built,
    estimatedTokens,
    maxInputTokens: common.maxInputTokens,
    env,
    outputTokens: job.outputTokens ?? ASSUMED_OUTPUT_TOKENS,
  })
  const over = estimatedTokens > common.maxInputTokens
  const outDir = resolveOutDir(ctx.repo, common.outDir)

  if (common.dryRun) {
    out(`[api-prep] ${ctx.usecase} — dry-run（不呼叫 claude）`)
    for (const l of desc) out(l)
    if (over) out(`⚠️ 估計輸入超過上限：真跑會停止（可縮小範圍，或加 --max-input-tokens）。`)
    out('提示詞（指示部分）：')
    for (const l of promptPreview(job.instructions)) out(l)
    out(`輸出位置（真跑時）：${path.join(outDir, `<時間>-${ctx.slug}.md`)}（＋ .meta.json）`)
    return EXIT.OK
  }

  if (over) {
    for (const l of desc) out(l)
    throw new PrepError(
      EXIT.OVER_LIMIT,
      `估計輸入 ≈ ${estimatedTokens.toLocaleString('en-US')} token，超過上限 ${common.maxInputTokens.toLocaleString('en-US')}：已停止，沒有呼叫 claude。可縮小範圍，或加 --max-input-tokens。`,
    )
  }

  out(`[api-prep] ${ctx.usecase}：送出 ≈ ${estimatedTokens.toLocaleString('en-US')} token 給 ${common.model}…`)
  const run = await runClaude({
    prompt: built.prompt,
    model: common.model,
    maxBudgetUsd: common.maxBudgetUsd,
    allowSubscription: common.allowSubscription,
    claude: ctx.claude,
    timeoutMin: common.timeoutMin,
    env,
    deps: ctx.deps,
  })
  const meta = metaFromRun({
    usecase: ctx.usecase,
    args: ctx.argv,
    model: common.model,
    run,
    estimatedInputTokens: estimatedTokens,
    sources: built.sources,
    redactions: built.redactions,
    homePaths: built.homePaths,
    now: ctx.now?.(),
  })
  const header = job.header ?? `> 預整理摘要（tools/api-prep \`${ctx.usecase}\`，模型 ${meta.model}）：由便宜模型依收集的材料產生，僅供參考，細節以原始檔案為準。`
  const body = [header, '', run.text.trim()]
  if (ctx.appendix) body.push('', ctx.appendix.trim())
  const { mdPath, metaPath } = writeOutput(outDir, ctx.slug, body.join('\n'), meta, ctx.now?.())
  out(`輸出：${mdPath}`)
  out(`紀錄：${metaPath}`)
  out(
    `花費：${formatUsd(meta.total_cost_usd)}（apiKeySource=${meta.apiKeySource}；輸入 ${meta.input_tokens ?? '?'} / 輸出 ${meta.output_tokens ?? '?'} token；${Math.round((meta.duration_ms ?? 0) / 1000)} s）`,
  )
  return EXIT.OK
}

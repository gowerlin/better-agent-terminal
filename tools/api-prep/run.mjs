#!/usr/bin/env node
// T1159 (PLAN-078): API pre-processing toolkit — a cheap model reads and summarizes first (charged
// to the API credit), the main session only reads the summary. Developer tool: not in the installer.
//
//   node tools/api-prep/run.mjs <use case> [arguments] [common options]
//
// Guide: docs/api-prep-guide.md. Output: <repo>/.api-prep/<YYYYMMDD-HHMMSS>-<name>.md + .meta.json.

import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

import {
  COMMON_FLAGS,
  COMMON_VALUES,
  DEFAULT_MAX_BUDGET_USD,
  DEFAULT_MAX_INPUT_TOKENS,
  DEFAULT_MODEL,
  DEFAULT_STRONG_MODEL,
  EXIT,
  PrepError,
  commonOptions,
  defaultGit,
  parseArgs,
  requireApiKey,
  resolveClaude,
  resolveRepo,
} from './lib/common.mjs'
import { runSingleJob } from './lib/pipeline.mjs'
import { collectLogs } from './usecases/logs.mjs'
import { collectReleaseNotes } from './usecases/release-notes.mjs'
import { collectReview } from './usecases/review.mjs'
import { runSummarize } from './usecases/summarize.mjs'
import { collectWorkorder } from './usecases/workorder.mjs'

const SCRIPT_REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..')

export const USECASES = {
  workorder: { collect: collectWorkorder, model: DEFAULT_MODEL, values: [], flags: [] },
  logs: { collect: collectLogs, model: DEFAULT_MODEL, values: ['since', 'log-dir'], flags: [] },
  'release-notes': { collect: collectReleaseNotes, model: DEFAULT_STRONG_MODEL, values: ['from', 'to'], flags: [] },
  summarize: {
    run: runSummarize,
    model: DEFAULT_MODEL,
    values: ['resume-batch', 'max-docs', 'batch-threshold', 'poll-interval', 'max-output-tokens', 'focus'],
    flags: ['batch', 'no-batch'],
  },
  review: { collect: collectReview, model: DEFAULT_STRONG_MODEL, values: ['base', 'workorder'], flags: [], multi: ['path'] },
}

export const HELP = `API 預整理工具組（PLAN-078 / T1159）：便宜模型先讀材料寫摘要（扣 API 額度），主力只讀摘要。

用法：node tools/api-prep/run.mjs <用例> [參數] [共用選項]

用例：
  workorder <T####>                 A 工單開工前程式盤點（預設 ${DEFAULT_MODEL}）
  logs [--since <日期>] [--log-dir <目錄>]
                                    B 每週日誌清查預篩（PLAN-067；預設從 last_review_at 起）
  release-notes [--from <tag>] [--to <ref>]
                                    C 更版重點初稿（預設 ${DEFAULT_STRONG_MODEL}）
  summarize <glob>… | <D###-D###>   D 多份文件各自摘要；多份時走 Message Batches API（半價）
      [--batch | --no-batch] [--batch-threshold <n>=4] [--max-docs <n>=50]
      [--poll-interval <秒>=60（≥30）] [--max-output-tokens <n>=2048] [--focus <文字>]
      [--resume-batch <batch id>]   中斷後續取
  review <branch> [--base main] [--path <pathspec>]… [--workorder <T####>]
                                    E 收單前 diff 預審（預設 ${DEFAULT_STRONG_MODEL}）

共用選項：
  --dry-run                只印提示詞摘要、材料大小、估計 token 與花費，不呼叫 claude
  --model <id>             覆寫模型
  --max-input-tokens <n>   估計輸入超過就停止（預設 ${DEFAULT_MAX_INPUT_TOKENS}）
  --max-budget-usd <n>     交給 claude -p 的花費上限（預設 ${DEFAULT_MAX_BUDGET_USD}）
  --allow-subscription     沒有 ANTHROPIC_API_KEY 也照跑（扣訂閱；不建議）
  --out-dir <目錄>          輸出目錄（預設 <repo>/.api-prep）
  --repo <目錄>             repo 根目錄（預設：目前目錄的 git 根目錄）
  --claude <路徑>           claude 執行檔（預設 PATH 上的 claude；也可設 API_PREP_CLAUDE）
  --timeout-min <n>        claude 執行上限分鐘（預設 15）

結束碼：0 成功、1 錯誤、2 參數錯誤、3 超過上限、4 不在 API 額度分頁、5 apiKeySource 不符、6 claude 失敗、130 中斷
說明文件：docs/api-prep-guide.md`

/**
 * Run the CLI. `io` = { env, out, err, deps: { spawn, fetch, sleep }, signal, now, git }.
 * Returns the exit code; never calls process.exit.
 */
export async function main(argv, io = {}) {
  const env = io.env ?? process.env
  const out = io.out ?? ((s) => process.stdout.write(`${s}\n`))
  const err = io.err ?? ((s) => process.stderr.write(`${s}\n`))
  try {
    const [name, ...rest] = argv
    if (!name || name === '--help' || name === '-h' || name === 'help') {
      out(HELP)
      return name ? EXIT.OK : EXIT.USAGE
    }
    const uc = USECASES[name]
    if (!uc) throw new PrepError(EXIT.USAGE, `不認得的用例：${name}（可用：${Object.keys(USECASES).join('、')}；--help 看說明）`)
    const { positional, opts } = parseArgs(rest, {
      values: new Set([...COMMON_VALUES, ...uc.values]),
      flags: new Set([...COMMON_FLAGS, ...uc.flags, 'help']),
      multi: new Set(uc.multi ?? []),
    })
    if (opts.help) {
      out(HELP)
      return EXIT.OK
    }
    const common = commonOptions(opts, { defaultModel: uc.model })
    const repo = resolveRepo(opts.repo, SCRIPT_REPO)
    let claude = null
    const ctx = {
      usecase: name,
      argv,
      repo,
      common,
      env,
      out,
      deps: io.deps ?? {},
      signal: io.signal,
      now: io.now,
      git: io.git ?? defaultGit(repo),
      sanitizeOpts: io.sanitizeOpts ?? {},
      getClaude: () => (claude ??= resolveClaude(common.claude, env)),
    }
    if (uc.run) return await uc.run(ctx, positional, opts)
    if (!common.dryRun) requireApiKey(common.allowSubscription, env)
    const { slug, job } = await uc.collect(ctx, positional, opts)
    ctx.slug = slug
    if (!common.dryRun) ctx.claude = ctx.getClaude()
    return await runSingleJob(ctx, job)
  } catch (e) {
    if (e instanceof PrepError) {
      err(`[api-prep] ${e.message}`)
      return e.code
    }
    err(`[api-prep] 未預期的錯誤：${e?.stack ?? e}`)
    return EXIT.ERROR
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  const ac = new AbortController()
  process.on('SIGINT', () => {
    if (ac.signal.aborted) process.exit(EXIT.INTERRUPTED)
    ac.abort()
  })
  main(process.argv.slice(2), { signal: ac.signal }).then((code) => {
    process.exitCode = code
  })
}

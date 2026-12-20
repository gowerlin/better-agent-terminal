// T1159 use case E: `review <branch> [--base main] [--path <pathspec>]…` — a first-pass diff review
// before Tower accepts a work order. `git diff <merge-base>..<branch>` without _ct-workorders/ and
// lock files; for a `ct/T####` branch the work order (without its report) is added so the model
// can compare the change with the scope.

import fs from 'node:fs'
import path from 'node:path'

import { EXIT, PrepError, ctRoot, findRecordFile, workOrderWithoutReport, truncate } from '../lib/common.mjs'

const BRANCH = /^[A-Za-z0-9][A-Za-z0-9._/@{}~^-]{0,199}$/

export const DIFF_EXCLUDES = [
  ':(exclude)_ct-workorders/**',
  ':(exclude)package-lock.json',
  ':(exclude)**/package-lock.json',
  ':(exclude)*.lock',
  ':(exclude)**/*.lock',
  ':(exclude)pnpm-lock.yaml',
  ':(exclude)yarn.lock',
]

export const INSTRUCTIONS = `你要對下列 git diff 做「第一輪預審」，產出可能的問題清單給塔台複核。

輸出第一行固定寫：「> 第一輪預審（模型產出，僅供參考）：塔台仍需逐條複核，沒列出的不代表沒有問題。」

接著列問題，依嚴重度排序，每條一行開頭：
- **[正確性｜回歸風險｜範圍不符｜缺測試｜其他]** \`檔案:行\` — 問題描述（一兩句，說明會怎樣出錯）

規則：
- 行號用新檔的行號（依 diff 的 @@ -a,b +c,d @@ 推算）；推算不出就只寫檔案。
- 「範圍不符」只在材料有工單時判斷：改了 affects_files 以外的檔、或做了工單排除的事。
- 「缺測試」：改了行為卻沒有對應的測試變更。
- 只依 diff 判斷，不推測 diff 外的程式；看不出來的寫進最後一節「需要讀原始檔才能判斷」。
- 沒有發現問題的類別不用寫。最後附一節「整體觀察」（三行內）。`

export async function collectReview(ctx, positional, opts) {
  const branch = positional[0]
  if (!branch || !BRANCH.test(branch)) throw new PrepError(EXIT.USAGE, '用法：review <branch> [--base main] [--path <pathspec>]…')
  const base = opts.base ?? 'main'
  if (!BRANCH.test(base)) throw new PrepError(EXIT.USAGE, `--base 的值不合法：${base}`)
  const git = ctx.git
  const mb = git(['merge-base', base, branch]).trim()
  if (!mb) throw new PrepError(EXIT.ERROR, `找不到 ${base} 與 ${branch} 的 merge-base`)
  const spec = ['--', ...(opts.path?.length ? opts.path : ['.']), ...DIFF_EXCLUDES]
  const range = `${mb}..${branch}`
  const log = git(['log', '--format=%h %s', range]).trim()
  const stat = git(['diff', '--stat=160', range, ...spec]).trim()
  const diff = git(['diff', '-U3', '--no-color', range, ...spec])
  if (!diff.trim()) throw new PrepError(EXIT.ERROR, `${range} 沒有差異（排除 _ct-workorders/ 與 lock 檔後）`)

  const materials = [
    { label: `commits（${base} 的 merge-base ${mb.slice(0, 8)}..${branch}）`, text: log || '（沒有 commit）', source: { kind: 'git-log', range } },
    { label: 'diff --stat', text: stat, source: { kind: 'git-diff-stat', range } },
    { label: 'diff', text: diff, source: { kind: 'git-diff', range, paths: opts.path ?? ['.'] } },
  ]
  const woId = opts.workorder ?? /^ct\/([A-Z]{0,4}-?T\d{4,5})$/.exec(branch)?.[1]
  if (woId) {
    const root = ctRoot(ctx.repo, ctx.env)
    const file = findRecordFile(root, woId)
    if (file) {
      materials.unshift({
        label: `工單 ${woId}（不含回報區，判斷範圍用）`,
        text: truncate(workOrderWithoutReport(fs.readFileSync(file, 'utf8')), 30_000),
        source: { kind: 'workorder', path: path.relative(root, file).replace(/\\/g, '/') },
      })
    }
  }
  return { slug: `review-${branch}`, job: { instructions: INSTRUCTIONS, materials, outputTokens: 3_000 } }
}

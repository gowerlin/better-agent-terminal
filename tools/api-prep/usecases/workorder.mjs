// T1159 use case A: `workorder <T####>` — code survey before a Worker starts a work order.
// Collects: the work order (without its report), the files `affects_files` expands to (with sizes),
// `git grep` hits of the identifiers the work order names, and the headings of related
// docs/agent-guide/*.md files. The model writes a start-up summary for the Worker.

import fs from 'node:fs'
import path from 'node:path'

import {
  EXIT,
  PrepError,
  ctRoot,
  findRecordFile,
  formatBytes,
  frontmatterList,
  splitFrontmatter,
  truncate,
  workOrderWithoutReport,
} from '../lib/common.mjs'
import { globFiles, hasWildcard } from '../lib/glob.mjs'

export const WORKORDER_ID = /^[A-Z]{0,4}-?T\d{4,5}$/

const MAX_FILES_LISTED = 200
const MAX_IDENTIFIERS = 30
const MAX_GREP_LINES_PER_ID = 30
const MAX_DOC_FILES = 12
const MAX_HEADINGS_PER_DOC = 60

const GREP_EXCLUDES = [':(exclude)_ct-workorders/**', ':(exclude)package-lock.json', ':(exclude)**/*.lock', ':(exclude)CHANGELOG.md', ':(exclude)release-note.md']

// Backticked words too generic to grep usefully.
const STOP_WORDS = new Set(['true', 'false', 'null', 'undefined', 'main', 'node', 'npm', 'git', 'yolo', 'DONE', 'PARTIAL', 'BLOCKED', 'PENDING', 'IN_PROGRESS', 'claude', 'codex', 'string', 'number'])

/**
 * Identifiers worth `git grep`: backticked tokens that look like code names or file names
 * (`fooBar`, `foo_bar()`, `foo-bar.ts`). Paths with `/`, flags, and work order / plan ids are skipped.
 */
export function extractIdentifiers(text, max = MAX_IDENTIFIERS) {
  const seen = new Set()
  const out = []
  for (const m of text.matchAll(/`([^`\n]{3,80})`/g)) {
    let t = m[1].trim().replace(/\(\)$/, '')
    if (t.includes('/') || t.includes(' ') || t.startsWith('-') || t.startsWith('$')) continue
    if (!/^[A-Za-z_][A-Za-z0-9_.:-]*$/.test(t)) continue
    if (/^(?:[A-Z]+-)?(?:T\d{4,5}|PLAN-\d+|BUG-\d+|D\d+|U-\d+|A-\d+)$/.test(t)) continue
    if (STOP_WORDS.has(t) || t.length < 4) continue
    t = t.replace(/[.:]+$/, '')
    if (seen.has(t)) continue
    seen.add(t)
    out.push(t)
    if (out.length >= max) break
  }
  return out
}

/** Lines `path　size` for every `affects_files` entry (globs expanded; missing ones marked). */
export function expandAffectsFiles(repo, entries) {
  const lines = []
  let listed = 0
  for (const e of entries) {
    if (e.startsWith('_ct-workorders/')) continue
    const files = globFiles(repo, e, { limit: MAX_FILES_LISTED })
    if (files.length === 0) {
      lines.push(`${e}　（目前不存在：可能由工單新建）`)
      continue
    }
    if (hasWildcard(e)) lines.push(`${e}　（展開 ${files.length} 個檔）`)
    for (const f of files) {
      if (listed >= MAX_FILES_LISTED) break
      let size = 0
      try {
        size = fs.statSync(path.join(repo, f)).size
      } catch {
        // vanished
      }
      lines.push(`${hasWildcard(e) ? '  ' : ''}${f}　${formatBytes(size)}`)
      listed++
    }
  }
  if (listed >= MAX_FILES_LISTED) lines.push(`…（只列前 ${MAX_FILES_LISTED} 個檔）`)
  return lines
}

/** `git grep` hits for each identifier (a line of context around each hit), capped. */
export function grepIdentifiers(git, identifiers) {
  const blocks = []
  for (const id of identifiers) {
    const files = git(['grep', '-l', '-I', '-F', '-e', id, '--', '.', ...GREP_EXCLUDES], { allowFail: true })
      .split('\n')
      .filter(Boolean)
    if (files.length === 0) {
      blocks.push(`### ${id}\n（沒有命中）`)
      continue
    }
    const hits = git(['grep', '-n', '-I', '-F', '-C', '1', '-m', '3', '-e', id, '--', '.', ...GREP_EXCLUDES], { allowFail: true })
      .split('\n')
      .filter(Boolean)
      .map((l) => (l.length > 220 ? `${l.slice(0, 220)}…` : l))
    const shown = hits.slice(0, MAX_GREP_LINES_PER_ID)
    const more = hits.length > shown.length ? `\n…（另有 ${hits.length - shown.length} 行）` : ''
    blocks.push(`### ${id}（${files.length} 個檔命中）\n${shown.join('\n')}${more}`)
  }
  return blocks.join('\n\n')
}

/** Headings of docs/agent-guide/*.md files that mention any of `terms`, most mentions first. */
export function relatedDocHeadings(repo, terms) {
  const dir = path.join(repo, 'docs', 'agent-guide')
  let names = []
  try {
    names = fs.readdirSync(dir).filter((n) => n.endsWith('.md') && n !== 'README.md')
  } catch {
    return []
  }
  const scored = []
  for (const n of names) {
    const text = fs.readFileSync(path.join(dir, n), 'utf8')
    let score = 0
    for (const t of terms) if (text.includes(t)) score++
    if (score > 0) scored.push({ n, score, text })
  }
  scored.sort((a, b) => b.score - a.score || a.n.localeCompare(b.n))
  return scored.slice(0, MAX_DOC_FILES).map(({ n, score, text }) => {
    const heads = text.split(/\r?\n/).filter((l) => /^#{1,3}\s/.test(l))
    const shown = heads.slice(0, MAX_HEADINGS_PER_DOC)
    if (heads.length > shown.length) shown.push(`…（另 ${heads.length - shown.length} 個標題）`)
    return { file: `docs/agent-guide/${n}`, score, headings: shown }
  })
}

export const INSTRUCTIONS = `你要替即將執行下列工單的 Worker 寫一份「開工摘要」。材料是腳本收集的：工單本文（不含回報區）、affects_files 展開後的檔案清單與大小、工單提到的識別字在 repo 的 git grep 命中（只有命中行附近幾行）、相關 docs/agent-guide 文件的節標題。

請輸出以下各節（Markdown）：
1. **一句話**：這張工單要做什麼。
2. **相關檔案與函式**：依重要性列出，每項附路徑（有行號就附 檔案:行），說明它和工單的關係。只列材料裡出現過的。
3. **既有規則（🔴）**：工單 memory_overrides 與材料中看得到的必守規則、不變式；註明出處（工單或 docs 檔名＋節標題）。
4. **可能的衝突點**：與既有程式、規則或其他功能可能衝突的地方，各附理由。
5. **建議先讀的順序**：檔案或 docs 節，最多 10 項，每項一句理由。
6. **材料不足之處**：哪些問題憑這些材料無法判斷，Worker 需要自己讀原始檔確認。

材料只是摘錄：不得推測材料沒有的內容；不確定就寫「不確定」。`

export async function collectWorkorder(ctx, positional) {
  const id = positional[0]
  if (!id || !WORKORDER_ID.test(id)) throw new PrepError(EXIT.USAGE, '用法：workorder <工單 ID>（例：workorder T1160）')
  const root = ctRoot(ctx.repo, ctx.env)
  const file = findRecordFile(root, id)
  if (!file) throw new PrepError(EXIT.ERROR, `找不到工單 ${id}（_ct-workorders/ 底下）`)
  const raw = fs.readFileSync(file, 'utf8')
  const wo = workOrderWithoutReport(raw)
  const { frontmatter } = splitFrontmatter(raw)
  const affects = frontmatterList(frontmatter, 'affects_files')
  const identifiers = extractIdentifiers(wo)
  const ids = [...new Set([...wo.matchAll(/\b(?:PLAN|BUG)-\d+\b/g)].map((m) => m[0]))]
  const docs = relatedDocHeadings(ctx.repo, [...identifiers, ...ids, id])
  const rel = path.relative(root, file).replace(/\\/g, '/')

  const materials = [
    { label: `工單 ${id}（不含回報區）`, text: truncate(wo, 40_000), source: { kind: 'workorder', path: rel } },
    {
      label: 'affects_files 展開',
      text: affects.length ? expandAffectsFiles(ctx.repo, affects).join('\n') : '（工單沒有 affects_files）',
      source: { kind: 'affects_files', count: affects.length },
    },
    {
      label: `識別字 git grep（${identifiers.length} 個）`,
      text: identifiers.length ? grepIdentifiers(ctx.git, identifiers) : '（工單沒有可搜尋的識別字）',
      source: { kind: 'git-grep', identifiers },
    },
    {
      label: `相關 docs/agent-guide 節標題（${docs.length} 份）`,
      text: docs.length ? docs.map((d) => `## ${d.file}（相關度 ${d.score}）\n${d.headings.join('\n')}`).join('\n\n') : '（沒有相關文件）',
      source: { kind: 'docs-headings', files: docs.map((d) => d.file) },
    },
  ]
  return { slug: `workorder-${id}`, job: { instructions: INSTRUCTIONS, materials, outputTokens: 2_500 } }
}

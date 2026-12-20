// T1159 use case C: `release-notes [--from <tag>]` — a first draft of the release notes.
// `git log <previous v0.x tag>..HEAD` without Tower bookkeeping commits (subject ending in `(ct)`,
// and `merge(ct)`; `fix(ct): …` stays, L154), plus the 〈結果摘要〉 of the work orders those commits
// name, formatted by the rule in _ct-workorders/_local-rules.md 〈更版重點（Release notes）必寫〉.

import fs from 'node:fs'
import path from 'node:path'

import { EXIT, PrepError, ctRoot, findRecordFile, sectionText, truncate } from '../lib/common.mjs'

const TAG = /^[A-Za-z0-9][A-Za-z0-9._/-]{0,99}$/
const MAX_WORKORDERS = 40
const SUMMARY_MAX_CHARS = 2_500

/** True for a Tower bookkeeping commit subject: ends in `(ct)`, or starts with `merge(ct)`. */
export function isTowerBookkeeping(subject) {
  const s = subject.trim()
  return /\(ct\)\s*$/.test(s) || /^merge\(ct\)/i.test(s)
}

/** `<hash>\t<subject>` lines → kept commits { hash, subject }. */
export function filterReleaseCommits(logText) {
  return logText
    .split(/\r?\n/)
    .filter(Boolean)
    .map((l) => {
      const i = l.indexOf('\t')
      return i < 0 ? { hash: '', subject: l } : { hash: l.slice(0, i), subject: l.slice(i + 1) }
    })
    .filter((c) => !isTowerBookkeeping(c.subject))
}

/** Work order ids named in commit subjects, in first-seen order. */
export function workOrderIdsOf(commits) {
  const ids = []
  for (const c of commits) {
    for (const m of c.subject.matchAll(/\b(?:[A-Z]{2,4}-)?T\d{4,5}\b/g)) if (!ids.includes(m[0])) ids.push(m[0])
  }
  return ids
}

/** The previous v0.x desktop tag (the main line of this fork), or null. */
export function previousTag(git) {
  const tags = git(['tag', '-l', 'v0.*', '--sort=-v:refname'], { allowFail: true }).split(/\r?\n/).filter(Boolean)
  return tags[0] ?? null
}

/** The 〈更版重點（Release notes）必寫〉 rule text from _local-rules.md, or ''. */
export function releaseNotesRule(root) {
  try {
    const text = fs.readFileSync(path.join(root, '_ct-workorders', '_local-rules.md'), 'utf8')
    const lines = text.split(/\r?\n/)
    const start = lines.findIndex((l) => l.startsWith('### 更版重點'))
    if (start < 0) return ''
    const out = [lines[start]]
    for (let i = start + 1; i < lines.length && !/^#{2,3}\s/.test(lines[i]); i++) out.push(lines[i])
    return out.join('\n').trim()
  } catch {
    return ''
  }
}

/**
 * The newest entry of release-note.md, as a style sample: from the first `## v…` heading up to the
 * next one (its `## 新增` / `## 修正` sections are at the same level).
 */
export function latestReleaseNote(repo, maxLines = 80) {
  try {
    const lines = fs.readFileSync(path.join(repo, 'release-note.md'), 'utf8').split(/\r?\n/)
    const heads = lines.map((l, i) => (/^##\s+v\d/.test(l) ? i : -1)).filter((i) => i >= 0)
    if (heads.length === 0) return ''
    const end = heads.length >= 2 ? heads[1] : lines.length
    return lines.slice(heads[0], Math.min(end, heads[0] + maxLines)).join('\n').trim()
  } catch {
    return ''
  }
}

export const INSTRUCTIONS = `你要寫本次發佈的「更版重點」繁體中文初稿。材料：上一版 tag 之後的 commit（已排除塔台記帳 commit）、這些 commit 提到的工單〈結果摘要〉、本專案的更版重點規則、上一版的更版重點（寫法範例）。

要求：
- 完全照「更版重點規則」的格式：第一行「版號 <待定>，接續 \`<上一版 tag>\`。」（版號留 <待定>）、依內容取用 ## 新增／## 修正／## 更新、## 已知事項；規則要求時加 ## 歡迎協助測試；結尾兩行照規則（Full Changelog 的本版寫 v<待定>）。
- 每項寫使用者看得到的行為，附 BUG／PLAN 編號；不寫內部實作細節、不寫檔名。
- 同一功能的多個 commit 合併成一項。只做開發流程或測試、使用者看不到的改動，集中在最後一節「（以下不列入更版重點，供塔台參考）」。
- 材料不足以判斷使用者看得到什麼時，在該項後面加「（待確認）」。
- 只依材料，不得編造功能或編號。`

export async function collectReleaseNotes(ctx, positional, opts) {
  const git = ctx.git
  const from = opts.from ?? previousTag(git)
  if (!from) throw new PrepError(EXIT.ERROR, '找不到上一個 v0.x tag，請以 --from <tag> 指定')
  if (!TAG.test(from)) throw new PrepError(EXIT.USAGE, `--from 的值不合法：${from}`)
  const to = opts.to ?? 'HEAD'
  if (!TAG.test(to)) throw new PrepError(EXIT.USAGE, `--to 的值不合法：${to}`)
  const raw = git(['log', '--no-merges', '--format=%h%x09%s', `${from}..${to}`])
  const all = raw.split(/\r?\n/).filter(Boolean)
  const commits = filterReleaseCommits(raw)
  if (commits.length === 0) throw new PrepError(EXIT.ERROR, `${from}..${to} 排除塔台記帳後沒有 commit`)
  const root = ctRoot(ctx.repo, ctx.env)
  const ids = workOrderIdsOf(commits).slice(0, MAX_WORKORDERS)
  const summaries = []
  for (const id of ids) {
    const file = findRecordFile(root, id)
    if (!file) continue
    const text = fs.readFileSync(file, 'utf8')
    const title = /^title:\s*(.+)$/m.exec(text)?.[1]?.replace(/^["']|["']$/g, '') ?? ''
    const summary = sectionText(text, '### 結果摘要')
    summaries.push(`## ${id}　${title}\n${summary ? truncate(summary, SUMMARY_MAX_CHARS) : '（沒有〈結果摘要〉）'}`)
  }
  const rule = releaseNotesRule(root)
  const sample = latestReleaseNote(ctx.repo)
  const materials = [
    {
      label: `commit（${from}..${to}，共 ${all.length} 個，排除塔台記帳後 ${commits.length} 個）`,
      text: commits.map((c) => `${c.hash} ${c.subject}`).join('\n'),
      source: { kind: 'git-log', range: `${from}..${to}`, total: all.length, kept: commits.length },
    },
    { label: `工單〈結果摘要〉（${summaries.length} 張）`, text: summaries.join('\n\n') || '（沒有）', source: { kind: 'workorder-summaries', ids } },
    { label: '更版重點規則（_local-rules.md）', text: rule || '（找不到規則節）', source: { kind: 'rule', path: '_ct-workorders/_local-rules.md' } },
    { label: '上一版更版重點（寫法範例）', text: sample || '（找不到 release-note.md）', source: { kind: 'sample', path: 'release-note.md' } },
  ]
  return { slug: `release-notes-from-${from}`, job: { instructions: INSTRUCTIONS.replace('<上一版 tag>', from), materials, outputTokens: 3_000 } }
}

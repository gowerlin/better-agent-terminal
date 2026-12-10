/**
 * T1110 (ref. PR #41): the pure side of the「💬 塔台訊息」📎 attachments and the collapsed preview's
 * Markdown cleanup (`src/lib/tower-card-view.ts`).
 *
 * - candidates: path references / file names, not CT ids, not under `_ct-workorders/`, deduplicated
 * - the text checked: the folded head until「顯示全部」
 * - the cap: the shown references first, the 📎 candidates after; never one in place of a shown one
 * - the count: only what the existence check found, outside `_ct-workorders/`, one per file
 * - the preview: `**bold**` / `[label](target)` syntax dropped, code block lines as written
 * All paths are made up.
 */
import { describe, expect, it } from 'vitest'
import { INBOX_FILE_REF_MAX, fileRefKey, type FileRef, type ResolvedRef } from '../inbox-file-refs'
import {
  TOWER_CARD_FOLD_LINES,
  attachmentName,
  stripPreviewInline,
  towerCardAttachmentRefs,
  towerCardAttachmentText,
  towerCardAttachments,
  towerCardPreview,
  towerCardRefsToCheck,
} from '../tower-card-view'

const path = (p: string): FileRef => ({ kind: 'path', path: p })

describe('towerCardAttachmentRefs', () => {
  it('path references and file names; never CT ids or _ct-workorders/ paths; deduplicated, in order', () => {
    const text = [
      '報告在 docs/sample/report.md，表格 `out/盤點表.xlsx`',
      'T0901 / D370 / BUG-001 完成；見 _ct-workorders/T0901-x.md 與 D:/ws/_ct-workorders/_decision-log.md',
      '另見 package.json、docs/sample/report.md、https://example.test/a/b.md',
    ].join('\n')
    expect(towerCardAttachmentRefs(text)).toEqual([
      path('docs/sample/report.md'),
      path('out/盤點表.xlsx'),
      path('package.json'),
    ])
  })

  it('a Markdown link to a file is a candidate (its target)', () => {
    expect(towerCardAttachmentRefs('看 [報告](docs/sample/report.md) 與 [網站](https://example.test/x.md)')).toEqual([
      path('docs/sample/report.md'),
    ])
  })

  it('nothing for plain text', () => {
    expect(towerCardAttachmentRefs('完成，沒有檔案')).toEqual([])
  })
})

describe('towerCardAttachmentText', () => {
  it('the folded head until「顯示全部」, the whole text after', () => {
    const lines = Array.from({ length: TOWER_CARD_FOLD_LINES + 3 }, (_, i) => `line ${i}`)
    lines[lines.length - 1] = 'tail docs/tail/late.md'
    const text = lines.join('\n')
    expect(towerCardAttachmentText(text, false)).not.toContain('late.md')
    expect(towerCardAttachmentText(text, true)).toBe(text)
    expect(towerCardAttachmentText('short docs/a.md', false)).toBe('short docs/a.md')
  })
})

describe('towerCardRefsToCheck', () => {
  const shown = (n: number) => Array.from({ length: n }, (_, i) => path(`docs/shown/s${i}.md`))
  const extra = (n: number) => Array.from({ length: n }, (_, i) => path(`docs/extra/e${i}.md`))

  it('🔴 shown references fill the cap first: none of them is pushed out by 📎 candidates', () => {
    const out = towerCardRefsToCheck(shown(INBOX_FILE_REF_MAX), extra(10))
    expect(out.map(fileRefKey)).toEqual(shown(INBOX_FILE_REF_MAX).map(fileRefKey))
  })

  it('candidates take what is left of the cap, in order', () => {
    const out = towerCardRefsToCheck(shown(35), extra(10))
    expect(out).toHaveLength(INBOX_FILE_REF_MAX)
    expect(out.slice(0, 35).map(fileRefKey)).toEqual(shown(35).map(fileRefKey))
    expect(out.slice(35).map(fileRefKey)).toEqual(extra(5).map(fileRefKey))
  })

  it('a candidate already shown keeps its shown place and is not counted twice', () => {
    const out = towerCardRefsToCheck([path('docs/a.md'), { kind: 'id', id: 'T0901', idKind: 'workorder' }], [path('docs/a.md'), path('docs/b.md')])
    expect(out.map(fileRefKey)).toEqual(['path:docs/a.md', 'id:T0901', 'path:docs/b.md'])
  })
})

describe('towerCardAttachments', () => {
  const found = new Map<string, ResolvedRef>([
    ['path:docs/a.md', { abs: '/ws/docs/a.md', rel: 'docs/a.md' }],
    ['path:./docs/a.md', { abs: '/ws/docs/a.md', rel: 'docs/a.md' }],
    ['path:notes.md', { abs: '/ws/_ct-workorders/notes.md', rel: '_ct-workorders/notes.md' }],
    ['path:out/b.xlsx', { abs: '/ws/out/b.xlsx', rel: 'out/b.xlsx' }],
  ])

  it('only found files, outside _ct-workorders/, one per file', () => {
    const got = towerCardAttachments(
      [path('docs/a.md'), path('docs/missing.md'), path('./docs/a.md'), path('notes.md'), path('out/b.xlsx')],
      found,
    )
    expect(got.map(target => target.rel)).toEqual(['docs/a.md', 'out/b.xlsx'])
  })

  it('🔴 a candidate not checked (past the cap) is not counted', () => {
    expect(towerCardAttachments([path('docs/unchecked.md')], found)).toEqual([])
  })

  it('a chip shows the file name', () => {
    expect(attachmentName('docs/中文/盤點表.xlsx')).toBe('盤點表.xlsx')
    expect(attachmentName('package.json')).toBe('package.json')
  })
})

describe('the collapsed preview without Markdown link / bold syntax', () => {
  it('a link shows its label, **bold** its words', () => {
    expect(stripPreviewInline('**完成**：見 [報告](docs/a.md) 與 [官網](https://example.test)')).toBe('完成：見 報告 與 官網')
    expect(towerCardPreview('## **T0901 完成**\n詳見 [報告](file:///D:/ws/docs/a.md)')).toBe('T0901 完成')
    expect(towerCardPreview('結果見 [盤點表](docs/中文/盤點表.xlsx)，**全部通過**')).toBe('結果見 盤點表，全部通過')
  })

  it('other text is kept as written (single `*`, brackets without a target, unclosed **)', () => {
    expect(towerCardPreview('a * b [x] (y) **open')).toBe('a * b [x] (y) **open')
  })

  it('a line that is only syntax-free words after the cleanup is still the preview', () => {
    expect(towerCardPreview('---\n**重點**\n其他')).toBe('重點')
  })

  it('a code block line (the fallback) is kept as written', () => {
    expect(towerCardPreview('```\n**not bold** [x](a.md)\n```')).toBe('**not bold** [x](a.md)')
  })
})

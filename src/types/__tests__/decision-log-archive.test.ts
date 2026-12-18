/**
 * PLAN-077 W4 (T1140): links of the hot decision log's `## 封存` section, path safety and candidate order.
 */
import { describe, expect, it } from 'vitest'
import {
  DECISIONS_PAGE_SIZE,
  decisionArchiveCandidates,
  extractDecisionDetail,
  parseDecisionArchiveLinks,
  parseDecisionLog,
  resolveDecisionArchivePath,
} from '../decision-log'

const HOT = [
  '# 決策日誌',
  '',
  '## 決策索引',
  '',
  '| ID | 日期 | 標題 | 相關工單 |',
  '|----|------|------|---------|',
  '| D900 | 2026-12-01 | 熱檔決策 | T1 |',
  '| D150 | 2026-10-01 | 封存決策 | T2 |',
  '',
  '---',
  '',
  '## 封存',
  '',
  '- D001～D185（不含留在熱檔的 9 筆）：[_archive/decisions/_decision-log-D001-D185.md](_archive/decisions/_decision-log-D001-D185.md)',
  '- D186～D425：[_archive/decisions/_decision-log-D186-D425.md](_archive/decisions/_decision-log-D186-D425.md)',
  '- 沒有範圍：[其他封存](_archive/decisions/misc.md)',
  '- 跑出去：[x](../../secrets.md) [y](/etc/passwd.md) [z](C:/Users/demo/a.md) [w](https://example.com/a.md) [v](~/a.md)',
  '- 不是 md：[x](_archive/decisions/a.txt)',
  '',
  '## 決策紀錄（降序，最新在上）',
  '',
  '- [不算封存區](_archive/decisions/not-in-section.md)',
  '',
  '### D900 2026-12-01 — 熱檔決策',
  '',
  '- 熱檔內容',
  '',
].join('\n')

describe('resolveDecisionArchivePath', () => {
  it('keeps relative .md paths inside _ct-workorders/', () => {
    expect(resolveDecisionArchivePath('_archive/decisions/a.md')).toBe('_archive/decisions/a.md')
    expect(resolveDecisionArchivePath('./_archive/./decisions/a.md')).toBe('_archive/decisions/a.md')
    expect(resolveDecisionArchivePath('_archive/x/../decisions/a.md')).toBe('_archive/decisions/a.md')
    expect(resolveDecisionArchivePath('_archive\\decisions\\a.md')).toBe('_archive/decisions/a.md')
    expect(resolveDecisionArchivePath('<_archive/decisions/a b.md>')).toBe('_archive/decisions/a b.md')
    expect(resolveDecisionArchivePath('_archive/decisions/a%20b.md#D150')).toBe('_archive/decisions/a b.md')
  })

  it('refuses paths that leave _ct-workorders/ or are not plain relative .md files', () => {
    for (const href of [
      '../x.md', '_archive/../../x.md', '..\\x.md', '/etc/x.md', 'C:/x.md', 'c:x.md', '~/x.md',
      'https://example.com/x.md', 'file:///x.md', '//server/share/x.md', '_archive/decisions/a.txt',
      '_decision-log.md', './_decision-log.md', '%2e%2e/x.md', '', '%E0%A4%A.md',
    ]) {
      expect(resolveDecisionArchivePath(href), href).toBeNull()
    }
  })
})

describe('parseDecisionArchiveLinks', () => {
  it('reads only the ## 封存 section, with ranges from the text or the file name', () => {
    expect(parseDecisionArchiveLinks(HOT)).toEqual([
      { path: '_archive/decisions/_decision-log-D001-D185.md', from: 1, to: 185 },
      { path: '_archive/decisions/_decision-log-D186-D425.md', from: 186, to: 425 },
      { path: '_archive/decisions/misc.md' },
    ])
  })

  it('returns nothing without a ## 封存 section', () => {
    expect(parseDecisionArchiveLinks('# x\n\n## 決策索引\n\n[a](_archive/decisions/a.md)\n')).toEqual([])
  })

  it('ignores links inside fenced code blocks', () => {
    const content = '## 封存\n\n```\n[a](_archive/decisions/a.md)\n```\n[b](_archive/decisions/b.md)\n'
    expect(parseDecisionArchiveLinks(content)).toEqual([{ path: '_archive/decisions/b.md' }])
  })
})

describe('decisionArchiveCandidates', () => {
  const links = parseDecisionArchiveLinks(HOT)

  it('puts the file whose range covers the id first, then files without a range', () => {
    expect(decisionArchiveCandidates(links, 'D150').map(l => l.path)).toEqual([
      '_archive/decisions/_decision-log-D001-D185.md',
      '_archive/decisions/misc.md',
    ])
    expect(decisionArchiveCandidates(links, 'D186').map(l => l.path)).toEqual([
      '_archive/decisions/_decision-log-D186-D425.md',
      '_archive/decisions/misc.md',
    ])
  })

  it('has no candidate for range ids', () => {
    expect(decisionArchiveCandidates(links, 'D001-D012')).toEqual([])
  })
})

describe('extractDecisionDetail', () => {
  it('finds a v3 block in an archive file and stops at the next decision', () => {
    const archive = '# 封存\n\n### D150 2026-10-01 — 封存決策\n\n- 內容 A\n\n### D149 2026-09-30 — 前一筆\n\n- 內容 B\n'
    expect(extractDecisionDetail(archive, 'D150')).toBe('### D150 2026-10-01 — 封存決策\n\n- 內容 A')
    expect(extractDecisionDetail(archive, 'D15')).toBe('')
    expect(extractDecisionDetail(archive, 'D001-D012')).toBe('')
  })
})

describe('parseDecisionLog is unchanged by the archive section', () => {
  it('still lists the index rows only, in file order', () => {
    expect(parseDecisionLog(HOT).map(d => d.id)).toEqual(['D900', 'D150'])
    expect(DECISIONS_PAGE_SIZE).toBe(300)
  })
})

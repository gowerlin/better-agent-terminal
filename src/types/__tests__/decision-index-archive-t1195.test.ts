/**
 * PLAN-080 / T1195 (CT 6.17.0): decision index archive files (`_archive/decisions/_decision-index-D<from>-D<to>.md`)
 * linked from the hot decision log's `## 封存` section — which links count, their rows, the merged list
 * (newest first, one row per id, the hot file's row wins), and merged detail headings `### D<from>～D<to>`.
 * The decision texts below are made up.
 */
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import {
  decisionArchiveCandidates,
  extractDecisionDetail,
  isDecisionIndexArchivePath,
  mergeDecisionEntries,
  parseDecisionArchiveLinks,
  parseDecisionIndexArchive,
  parseDecisionIndexArchiveLinks,
  parseDecisionLog,
} from '../decision-log'

const HOT = [
  '# 決策日誌',
  '',
  '## 決策索引',
  '',
  '| ID | 日期 | 標題 | 相關工單 |',
  '|----|------|------|---------|',
  '| D020 | 2026-12-20 | 熱檔決策二十 | T20 |',
  '| D019 | 2026-12-19 | 熱檔決策十九 | T19 |',
  '| D005 | 2026-12-05 | 🔴 留在熱檔的危害規則 | T05 |',
  '',
  '---',
  '',
  '## 封存',
  '',
  '- 索引 D001～D018：[_archive/decisions/_decision-index-D001-D018.md](_archive/decisions/_decision-index-D001-D018.md)',
  '- D001～D018 詳細紀錄：[_archive/decisions/_decision-log-D001-D018.md](_archive/decisions/_decision-log-D001-D018.md)',
  '- 跑出去：[x](../outside/_decision-index-D900-D999.md) [y](/abs/_decision-index-D1-D2.md)',
  '',
  '## 決策紀錄（降序，最新在上）',
  '',
  '### D020 2026-12-20 — 熱檔決策二十',
  '',
  '- 內容二十',
  '',
].join('\n')

/** An index archive file as CT 6.17.0 writes it: two lines, one table (third column `決策`), newest first. */
function indexArchive(from: number, to: number, column = '決策', skip: ReadonlySet<number> = new Set()): string {
  const rows: string[] = []
  for (let n = to; n >= from; n--) {
    if (skip.has(n)) continue
    rows.push(`| D${String(n).padStart(3, '0')} | 2026-11-${String((n % 28) + 1).padStart(2, '0')} | 封存決策 ${n} | T${n} |`)
  }
  return [
    `# 決策索引封存 D${String(from).padStart(3, '0')}～D${String(to).padStart(3, '0')}`,
    '> 從熱檔搬來的索引列；詳細紀錄在 _decision-log-*.md。',
    '',
    `| ID | 日期 | ${column} | 相關工單 |`,
    '|----|------|------|---------|',
    ...rows,
    '',
  ].join('\n')
}

describe('index archive links', () => {
  it('only `_decision-index-*` links of `## 封存`, inside `_ct-workorders/`', () => {
    expect(parseDecisionIndexArchiveLinks(HOT)).toEqual([
      { path: '_archive/decisions/_decision-index-D001-D018.md', from: 1, to: 18 },
    ])
    expect(isDecisionIndexArchivePath('_archive/decisions/_decision-index-D001-D018.md')).toBe(true)
    expect(isDecisionIndexArchivePath('_archive/decisions/_decision-log-D001-D018.md')).toBe(false)
    expect(isDecisionIndexArchivePath('_decision-index/x.md')).toBe(false) // the file name decides, not a folder
  })

  it('a hot file without such a link (every file before CT 6.17.0) has none', () => {
    const before = HOT.replace(/^- 索引 .*\n/m, '')
    expect(parseDecisionIndexArchiveLinks(before)).toEqual([])
    expect(parseDecisionIndexArchiveLinks('# 決策日誌\n\n| ID | 日期 | 標題 |\n|--|--|--|\n| D1 | d | t |\n')).toEqual([])
  })

  it('detail candidates never include an index archive file', () => {
    const links = parseDecisionArchiveLinks(HOT)
    expect(links.map(l => l.path)).toContain('_archive/decisions/_decision-index-D001-D018.md')
    expect(decisionArchiveCandidates(links, 'D010').map(l => l.path)).toEqual(['_archive/decisions/_decision-log-D001-D018.md'])
  })
})

describe('index archive rows', () => {
  it('reads the table with the third column `決策` (CT 6.17.0) or `標題` (the hot file of this repo)', () => {
    for (const column of ['決策', '標題']) {
      const rows = parseDecisionIndexArchive(indexArchive(1, 3, column))
      expect(rows).toEqual([
        { id: 'D003', date: '2026-11-04', title: '封存決策 3', relatedWorkOrder: 'T3' },
        { id: 'D002', date: '2026-11-03', title: '封存決策 2', relatedWorkOrder: 'T2' },
        { id: 'D001', date: '2026-11-02', title: '封存決策 1', relatedWorkOrder: 'T1' },
      ])
    }
  })

  it('no table → no rows (no heading fallback)', () => {
    expect(parseDecisionIndexArchive('# 決策索引封存\n\n### D001 2026-01-01 — 不算\n')).toEqual([])
  })
})

describe('mergeDecisionEntries', () => {
  it('hot rows + archived rows, newest first by id number; the hot file wins a duplicate', () => {
    const hot = parseDecisionLog(HOT)
    const archived = parseDecisionIndexArchive(indexArchive(1, 18))
    const merged = mergeDecisionEntries(hot, [archived])
    expect(merged).toHaveLength(20) // 3 hot + 18 archived − D005 twice
    expect(merged.map(d => d.id)).toEqual(Array.from({ length: 20 }, (_, i) => `D${String(20 - i).padStart(3, '0')}`))
    expect(merged.find(d => d.id === 'D005')!.title).toBe('🔴 留在熱檔的危害規則')
  })

  it('across files: the first file that has an id wins; ids of other widths and ranges sort by number', () => {
    const merged = mergeDecisionEntries(
      [{ id: 'D1001', date: 'a', title: 'hot' }],
      [
        [{ id: 'D999', date: 'b', title: 'first file' }, { id: 'D001-D012', date: 'b', title: 'range row' }],
        [{ id: 'D999', date: 'c', title: 'second file' }, { id: 'D013', date: 'c', title: 'x' }, { id: 'X', date: '', title: 'no number' }],
      ],
    )
    expect(merged.map(d => `${d.id}:${d.title}`)).toEqual(['D1001:hot', 'D999:first file', 'D013:x', 'D001-D012:range row', 'X:no number'])
  })

  it('no archived rows: the hot list sorted (the panel only merges when a link exists)', () => {
    const hot = parseDecisionLog(HOT)
    expect(mergeDecisionEntries(hot, [])).toEqual(hot)
  })
})

describe('merged detail headings `### D<from>～D<to>`', () => {
  const LOG = [
    '## 決策紀錄',
    '',
    '### D012 2026-12-12 — 單一',
    '',
    '- 單一內容',
    '',
    '### D008～D011 2026-12-10 — 合併四筆',
    '',
    '- 合併內容',
    '',
    '### D004-D006 2026-12-06 — 半形連字號',
    '',
    '- 連字號內容',
    '',
    '### D002~D003 2026-12-03 — 波浪號',
    '',
    '- 波浪號內容',
    '',
    '### D001 2026-12-01 — 最早',
    '',
    '- 最早內容',
    '',
  ].join('\n')

  it('every id in the range sees the block; a single heading is unchanged', () => {
    for (const id of ['D008', 'D009', 'D010', 'D011']) {
      const detail = extractDecisionDetail(LOG, id)
      expect(detail.startsWith('### D008～D011'), id).toBe(true)
      expect(detail).toContain('- 合併內容')
      expect(detail).not.toContain('單一內容')
      expect(detail).not.toContain('連字號內容')
    }
    for (const id of ['D004', 'D005', 'D006']) expect(extractDecisionDetail(LOG, id)).toContain('- 連字號內容')
    for (const id of ['D002', 'D003']) expect(extractDecisionDetail(LOG, id)).toContain('- 波浪號內容')
    expect(extractDecisionDetail(LOG, 'D012')).toBe('### D012 2026-12-12 — 單一\n\n- 單一內容')
    expect(extractDecisionDetail(LOG, 'D001')).toBe('### D001 2026-12-01 — 最早\n\n- 最早內容')
    expect(extractDecisionDetail(LOG, 'D007')).toBe('')
    expect(extractDecisionDetail(LOG, 'D013')).toBe('')
  })

  it('a heading of the id itself wins over a range covering it; a date after a dash is not a range', () => {
    const log = '### D010～D020 2026-12-20 — 合併\n\n- 合併\n\n### D015 2026-12-15 — 自己\n\n- 自己\n'
    expect(extractDecisionDetail(log, 'D015')).toBe('### D015 2026-12-15 — 自己\n\n- 自己')
    expect(extractDecisionDetail(log, 'D016')).toContain('- 合併')
    expect(extractDecisionDetail('### D030 - 2026-12-30 標題\n\n- x\n', 'D031')).toBe('')
    expect(extractDecisionDetail('### D040～D035 反向\n\n- x\n', 'D036')).toBe('')
  })
})

describe('performance (要回覆 CT)', () => {
  /** ≈ 470 KB hot file shaped like this repo's (1,100 index rows + detail blocks); fake text. */
  function syntheticHot(): string {
    const rows: string[] = []
    const details: string[] = []
    for (let n = 2600; n > 1500; n--) {
      rows.push(`| D${n} | 2026-12-${String((n % 28) + 1).padStart(2, '0')} | 假決策 ${n}：U-${n}：A：派工單 T${n}，處理某項範例工作，附帶說明文字以接近實際長度 | T${n}, BUG-${n % 300} |`)
      details.push(`### D${n} 2026-12-01 — 假決策 ${n}\n\n- 背景：範例文字範例文字範例文字\n- 決定：範例文字範例文字\n`)
    }
    return [
      '# 決策日誌', '', '## 決策索引', '', '| ID | 日期 | 標題 | 相關工單 |', '|----|------|------|---------|',
      ...rows, '', '---', '', '## 封存', '',
      '- 索引 D001～D1500：[_archive/decisions/_decision-index-D001-D1500.md](_archive/decisions/_decision-index-D001-D1500.md)',
      '', '## 決策紀錄', '', ...details,
    ].join('\n')
  }

  /** ≈ 265 KB index archive file, 1,500 rows. */
  function syntheticIndex(): string {
    const rows: string[] = []
    for (let n = 1500; n >= 1; n--) {
      rows.push(`| D${String(n).padStart(3, '0')} | 2026-0${(n % 9) + 1}-${String((n % 28) + 1).padStart(2, '0')} | 假封存決策 ${n}：U-${n}：A：範例文字範例文字範例文字範例文字範例文字範例文字範例文字範例範例範例 | T${String(n).padStart(4, '0')}, PLAN-${n % 80} |`)
    }
    return ['# 決策索引封存 D001～D1500', '> 範例說明。', '', '| ID | 日期 | 決策 | 相關工單 |', '|----|------|------|---------|', ...rows, ''].join('\n')
  }

  it('parse + merge of a 265 KB index archive with the hot file stays well under a second', () => {
    // T1195_HOT_FILE: measure with a real hot file instead (not committed; the report lists the numbers)
    const hot = process.env.T1195_HOT_FILE ? readFileSync(process.env.T1195_HOT_FILE, 'utf8') : syntheticHot()
    const index = syntheticIndex()
    const bytes = new TextEncoder().encode(index).length
    expect(bytes).toBeGreaterThan(240_000)
    expect(bytes).toBeLessThan(300_000)

    const runs = 20
    const times: number[] = []
    let merged = 0
    for (let i = 0; i < runs; i++) {
      const t0 = performance.now()
      const hotRows = parseDecisionLog(hot)
      parseDecisionIndexArchiveLinks(hot)
      const archived = parseDecisionIndexArchive(index)
      merged = mergeDecisionEntries(hotRows, [archived]).length
      times.push(performance.now() - t0)
    }
    times.sort((a, b) => a - b)
    if (process.env.T1195_PERF) {
      process.stdout.write(`[T1195 perf] hot ${new TextEncoder().encode(hot).length} bytes, index ${bytes} bytes, merged ${merged} rows; ` +
        `runs ${runs}: min ${times[0].toFixed(1)} ms, median ${times[runs >> 1].toFixed(1)} ms, max ${times[runs - 1].toFixed(1)} ms\n`)
    }
    expect(merged).toBeGreaterThanOrEqual(1500)
    expect(times[runs >> 1]).toBeLessThan(1000) // generous: a loaded CI runner; the report records the real numbers
  })
})

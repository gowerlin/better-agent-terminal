/**
 * PLAN-077 W3 / W4 (T1140): the Decisions tab draws at most DECISIONS_PAGE_SIZE rows at a time
 * (「顯示更多」, search counts), and an archived decision's detail is read from its archive file on expand,
 * once per file, never from a path outside `_ct-workorders/`.
 * T1141: that read passes the CT read limit (same options as `readCtFile`).
 */
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import i18n from '../../i18n'
import { DecisionsView } from '../DecisionsView'
import { DECISIONS_PAGE_SIZE, parseDecisionLog, type DecisionEntry } from '../../types/decision-log'
import { CT_FILE_READ_LIMIT_BYTES } from '../../lib/file-read-limit'

const CT = '/ws/_ct-workorders'
const N = DECISIONS_PAGE_SIZE

function makeDecisions(count: number): DecisionEntry[] {
  return Array.from({ length: count }, (_, i) => {
    const n = count - i
    return { id: `D${String(n).padStart(5, '0')}`, date: '2026-12-18', title: `決策 ${n}${n % 10 === 0 ? ' needle' : ''}` }
  })
}

const rows = () => document.querySelectorAll('.ct-decision-item').length
const countText = () => document.querySelector('[data-testid="decision-count"]')?.textContent ?? null
const showMore = () => document.querySelector('.ct-decision-show-more') as HTMLButtonElement | null
const typeSearch = (value: string) => fireEvent.change(document.querySelector('input.ct-decision-search')!, { target: { value } })

async function flush() {
  for (let i = 0; i < 6; i++) {
    await act(async () => { await new Promise(resolve => setTimeout(resolve, 0)) })
  }
}

beforeAll(async () => {
  await i18n.changeLanguage('en')
})

afterEach(() => {
  cleanup()
  delete (window as unknown as { electronAPI?: unknown }).electronAPI
})

describe('W3: batched rows', () => {
  it('draws at most N rows of 10,000, then N more per「顯示更多」until all are shown', () => {
    const decisions = makeDecisions(10_000)
    render(<DecisionsView decisions={decisions} loading={false} />)
    expect(rows()).toBe(N)
    expect(document.querySelector('.ct-decision-id')!.textContent).toBe('D10000') // list order unchanged
    expect(countText()).toBe(i18n.t('controlTower.decisions.showing', { shown: N, count: 10_000 }))
    expect(showMore()!.textContent).toBe(i18n.t('controlTower.decisions.showMore', { count: N }))

    fireEvent.click(showMore()!)
    expect(rows()).toBe(2 * N)
    expect(countText()).toBe(i18n.t('controlTower.decisions.showing', { shown: 2 * N, count: 10_000 }))
  })

  it('the last「顯示更多」offers only what is left and then disappears', () => {
    render(<DecisionsView decisions={makeDecisions(N + 7)} loading={false} />)
    expect(showMore()!.textContent).toBe(i18n.t('controlTower.decisions.showMore', { count: 7 }))
    fireEvent.click(showMore()!)
    expect(rows()).toBe(N + 7)
    expect(showMore()).toBeNull()
    expect(countText()).toBeNull()
  })

  it('no count line and no button when everything fits', () => {
    render(<DecisionsView decisions={makeDecisions(12)} loading={false} />)
    expect(rows()).toBe(12)
    expect(countText()).toBeNull()
    expect(showMore()).toBeNull()
  })

  it('search counts every match but draws the first N; clearing the search draws N again', () => {
    render(<DecisionsView decisions={makeDecisions(10_000)} loading={false} />)
    fireEvent.click(showMore()!) // 2N before searching
    typeSearch('needle') // 1,000 matches
    expect(rows()).toBe(N)
    expect(countText()).toBe(i18n.t('controlTower.decisions.matchesShowing', { count: 1000, shown: N }))
    fireEvent.click(showMore()!)
    expect(rows()).toBe(2 * N)

    typeSearch('D00010 needle') // id + title must both be searched; this matches nothing
    expect(rows()).toBe(0)
    typeSearch('D00010')
    expect(countText()).toBe(i18n.t('controlTower.decisions.matches', { count: 1 }))
    expect(rows()).toBe(1)

    typeSearch('')
    expect(rows()).toBe(N)
    expect(countText()).toBe(i18n.t('controlTower.decisions.showing', { shown: N, count: 10_000 }))
  })

  it('a reload with new objects does not draw every row', () => {
    const { rerender } = render(<DecisionsView decisions={makeDecisions(10_000)} loading={false} />)
    rerender(<DecisionsView decisions={makeDecisions(10_000)} loading={false} rawContent=" " />)
    expect(rows()).toBe(N)
  })
})

const HOT = [
  '# 決策日誌',
  '',
  '## 決策索引',
  '',
  '| ID | 日期 | 標題 | 相關工單 |',
  '|----|------|------|---------|',
  '| D900 | 2026-12-01 | 熱檔決策 | T1 |',
  '| D150 | 2026-10-01 | 封存決策 | T2 |',
  '| D300 | 2026-11-01 | 找不到的封存決策 | T3 |',
  '| D500 | 2026-11-15 | 只有跑出去的連結 | T4 |',
  '',
  '## 封存',
  '',
  '- D001～D185：[_archive/decisions/_decision-log-D001-D185.md](_archive/decisions/_decision-log-D001-D185.md)',
  '- D186～D425：[_archive/decisions/_decision-log-D186-D425.md](_archive/decisions/_decision-log-D186-D425.md)',
  '- D426～D620：[x](../../outside/_decision-log-D426-D620.md)',
  '',
  '## 決策紀錄',
  '',
  '### D900 2026-12-01 — 熱檔決策',
  '',
  '- 熱檔內容',
  '',
].join('\n')

const ARCHIVE_1 = '# 封存\n\n### D151 2026-10-02 — 後一筆\n\n- 151\n\n### D150 2026-10-01 — 封存決策\n\n- 封存內容 150\n\n### D149 2026-09-30 — 前一筆\n\n- 149\n'
const ARCHIVE_2 = '# 封存\n\n### D301 2026-11-02 — 別筆\n\n- 301\n'

function setupFs(files: Record<string, string>) {
  const fs = {
    readFile: vi.fn(async (path: string) => (path in files ? { content: files[path] } : { error: 'Failed to read file' })),
    onChanged: vi.fn(() => () => {}),
  }
  ;(window as unknown as { electronAPI: unknown }).electronAPI = { fs, debug: { log: vi.fn() } }
  return { fs }
}

function renderHot() {
  return render(<DecisionsView decisions={parseDecisionLog(HOT)} loading={false} rawContent={HOT} ctDirPath={CT} />)
}

const toggle = (id: string) => fireEvent.click(screen.getByText(id).closest('.ct-decision-header')!)
const detailText = () => document.querySelector('.ct-decision-detail')?.textContent ?? null

describe('W4: archived decision detail', () => {
  it('shows a hot-file detail without reading anything', async () => {
    const { fs } = setupFs({})
    renderHot()
    toggle('D900')
    await flush()
    expect(detailText()).toContain('熱檔內容')
    expect(fs.readFile).not.toHaveBeenCalled()
  })

  it('reads the archive file covering the id on expand, shows loading first, and reads it only once', async () => {
    let release: () => void = () => {}
    const { fs } = setupFs({})
    fs.readFile.mockImplementation((path: string) => new Promise(resolve => {
      release = () => resolve(path === `${CT}/_archive/decisions/_decision-log-D001-D185.md` ? { content: ARCHIVE_1 } : { error: 'Failed to read file' })
    }))
    renderHot()
    expect(fs.readFile).not.toHaveBeenCalled() // nothing read before a decision is expanded

    toggle('D150')
    await flush()
    expect(detailText()).toBe(i18n.t('controlTower.decisions.loadingDetail'))
    expect(fs.readFile).toHaveBeenCalledTimes(1)
    // T1141: the CT read limit, as readCtFile
    expect(fs.readFile).toHaveBeenCalledWith(`${CT}/_archive/decisions/_decision-log-D001-D185.md`, { maxBytes: CT_FILE_READ_LIMIT_BYTES })

    await act(async () => { release() })
    await flush()
    expect(detailText()).toContain('封存內容 150')
    expect(detailText()).not.toContain('149')

    toggle('D150') // collapse
    toggle('D150') // expand again: cached
    await flush()
    expect(detailText()).toContain('封存內容 150')
    expect(fs.readFile).toHaveBeenCalledTimes(1)
  })

  it('shows the no-detail text when the archive file does not have the id', async () => {
    const { fs } = setupFs({ [`${CT}/_archive/decisions/_decision-log-D186-D425.md`]: ARCHIVE_2 })
    renderHot()
    toggle('D300')
    await flush()
    expect(fs.readFile).toHaveBeenCalledTimes(1)
    expect(detailText()).toBe(i18n.t('controlTower.decisions.noDetail'))
  })

  it('shows the no-detail text when the archive file cannot be read', async () => {
    const { fs } = setupFs({})
    renderHot()
    toggle('D150')
    await flush()
    expect(fs.readFile).toHaveBeenCalledTimes(1)
    expect(detailText()).toBe(i18n.t('controlTower.decisions.noDetail'))
  })

  it('never reads a link that resolves outside _ct-workorders/', async () => {
    const { fs } = setupFs({})
    renderHot()
    toggle('D500')
    await flush()
    expect(fs.readFile).not.toHaveBeenCalled()
    expect(detailText()).toBe(i18n.t('controlTower.decisions.noDetail'))
  })

  it('reads again after a reload (the panel gives new decisions on fs:changed), not after a re-render with the same data', async () => {
    const { fs } = setupFs({ [`${CT}/_archive/decisions/_decision-log-D001-D185.md`]: ARCHIVE_1 })
    const decisions = parseDecisionLog(HOT)
    const { rerender } = render(<DecisionsView decisions={decisions} loading={false} rawContent={HOT} ctDirPath={CT} />)
    toggle('D150')
    await flush()
    expect(fs.readFile).toHaveBeenCalledTimes(1)

    rerender(<DecisionsView decisions={decisions} loading={false} rawContent={HOT} ctDirPath={CT} />)
    await flush()
    expect(fs.readFile).toHaveBeenCalledTimes(1)

    rerender(<DecisionsView decisions={parseDecisionLog(HOT)} loading={false} rawContent={HOT} ctDirPath={CT} />)
    await flush()
    expect(fs.readFile).toHaveBeenCalledTimes(2)
    expect(detailText()).toContain('封存內容 150')
  })

  it('has no fs.onChanged subscription of its own (it would take the panel\'s place in single-listener mocks)', async () => {
    const { fs } = setupFs({})
    renderHot()
    toggle('D150')
    await flush()
    expect(fs.onChanged).not.toHaveBeenCalled()
  })

  it('without ctDirPath nothing is read', async () => {
    const { fs } = setupFs({})
    render(<DecisionsView decisions={parseDecisionLog(HOT)} loading={false} rawContent={HOT} />)
    toggle('D150')
    await flush()
    expect(fs.readFile).not.toHaveBeenCalled()
    expect(detailText()).toBe(i18n.t('controlTower.decisions.noDetail'))
  })
})

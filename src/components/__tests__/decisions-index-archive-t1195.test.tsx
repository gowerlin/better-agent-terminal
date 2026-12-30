/**
 * PLAN-080 / T1195 (CT 6.17.0): the Control Tower panel's Decisions tab merges the decision index archive
 * files linked from the hot file's `## 封存` section with the hot rows.
 *
 * - one list: hot rows + archived rows, newest first, one row per id (the hot file wins); the badge, the total
 *   and the search cover every row;
 * - an index archive file that cannot be read (missing, too large, read error): the hot rows still show, plus
 *   one line naming the file and the reason (never a silently shorter list);
 * - a link outside `_ct-workorders/` is never read; a hot file without such a link reads nothing more;
 * - the index archive file is `fs:stat`-ed each round and read again only when its stamp changed (T1141).
 * The decision texts below are made up.
 */
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { act, cleanup, fireEvent, render } from '@testing-library/react'
import i18n from '../../i18n'
import { ControlTowerPanel } from '../ControlTowerPanel'
import { CT_FILE_READ_LIMIT_BYTES } from '../../lib/file-read-limit'

const WS = '/ws'
const CT = `${WS}/_ct-workorders`
const INDEX_REL = '_archive/decisions/_decision-index-D001-D004.md'
const INDEX = `${CT}/${INDEX_REL}`

const hotLog = (extraLinks = '') => [
  '# 決策日誌',
  '',
  '## 決策索引',
  '',
  '| ID | 日期 | 標題 | 相關工單 |',
  '|----|------|------|---------|',
  '| D006 | 2026-12-06 | 熱檔六 | T6 |',
  '| D005 | 2026-12-05 | 熱檔五 | T5 |',
  '| D002 | 2026-12-02 | 🔴 留在熱檔的二 | T2 |',
  '',
  '## 封存',
  '',
  `- 索引 D001～D004：[${INDEX_REL}](${INDEX_REL})`,
  extraLinks,
  '',
].join('\n')

const indexFile = (title3 = '封存三') => [
  '# 決策索引封存 D001～D004',
  '> 範例說明。',
  '',
  '| ID | 日期 | 決策 | 相關工單 |',
  '|----|------|------|---------|',
  '| D004 | 2026-11-04 | 封存四 | T4 |',
  `| D003 | 2026-11-03 | ${title3} | T3 |`,
  '| D002 | 2026-11-02 | 封存二（熱檔有） | T2 |',
  '| D001 | 2026-11-01 | 封存一 | T1 |',
  '',
].join('\n')

function makeDisk(initial: Record<string, string>) {
  const files = new Map(Object.entries(initial))
  const mtimes = new Map<string, number>()
  let clock = 1_000
  for (const p of files.keys()) mtimes.set(p, clock)
  let changed: ((path: string) => void) | null = null
  const overrides = new Map<string, unknown>()
  const fs = {
    readdir: vi.fn(async (dir: string) => {
      if (dir !== CT) return []
      return [...files.keys()]
        .filter(p => p.startsWith(`${CT}/`) && !p.slice(CT.length + 1).includes('/'))
        .sort()
        .map(p => ({ name: p.slice(CT.length + 1), path: p, isDirectory: false, mtimeMs: mtimes.get(p), size: files.get(p)!.length }))
    }),
    readFile: vi.fn(async (p: string) => {
      if (overrides.has(p)) return overrides.get(p)
      return files.has(p) ? { content: files.get(p) } : { error: 'Failed to read file' }
    }),
    stat: vi.fn(async (p: string) => (files.has(p) ? { mtimeMs: mtimes.get(p)!, size: files.get(p)!.length } : null)),
    watch: vi.fn(async () => true),
    unwatch: vi.fn(async () => true),
    resetWatch: vi.fn(async () => true),
    onChanged: vi.fn((cb: (path: string) => void) => {
      changed = cb
      return () => { if (changed === cb) changed = null }
    }),
  }
  return {
    fs,
    write(p: string, text: string) {
      files.set(p, text)
      mtimes.set(p, ++clock)
    },
    answer(p: string, result: unknown) { overrides.set(p, result) },
    reads(match: (p: string) => boolean): string[] {
      return fs.readFile.mock.calls.map(call => String(call[0])).filter(match)
    },
    async touch() {
      await act(async () => { changed?.(CT) })
      await flush()
    },
  }
}

type Disk = ReturnType<typeof makeDisk>

function install(disk: Disk) {
  ;(window as unknown as { electronAPI: unknown }).electronAPI = {
    fs: disk.fs,
    ctConfig: { readSources: vi.fn(async () => ({ global: { status: 'missing' }, defaults: { status: 'missing' } })) },
    debug: { log: vi.fn() },
  }
}

async function flush() {
  for (let i = 0; i < 8; i++) {
    await act(async () => { await new Promise(resolve => setTimeout(resolve, 0)) })
  }
}

async function openDecisions(disk: Disk) {
  install(disk)
  render(<ControlTowerPanel isVisible={true} workspaceFolderPath={WS} />)
  await flush()
  const tab = [...document.querySelectorAll('.ct-tab')].find(el => el.textContent === i18n.t('controlTower.tab.decisions'))!
  fireEvent.click(tab)
  await flush()
}

const ids = () => [...document.querySelectorAll('.ct-decisions .ct-decision-item .ct-decision-id')].map(el => el.textContent)
const titles = () => [...document.querySelectorAll('.ct-decisions .ct-decision-item .ct-decision-title')].map(el => el.textContent)
const badge = () => document.querySelector('.ct-decisions .ct-decision-badge')?.textContent?.trim()
const issues = () => [...document.querySelectorAll('.ct-decisions .ct-read-error')].map(el => el.textContent)

beforeAll(async () => {
  await i18n.changeLanguage('en')
})

afterEach(() => {
  cleanup()
  delete (window as unknown as { electronAPI?: unknown }).electronAPI
})

describe('Decisions tab: index archive files (T1195)', () => {
  it('one list: hot + archived rows, newest first, hot row wins; badge and search cover every row', async () => {
    const disk = makeDisk({ [`${CT}/_decision-log.md`]: hotLog(), [INDEX]: indexFile() })
    await openDecisions(disk)
    expect(ids()).toEqual(['D006', 'D005', 'D004', 'D003', 'D002', 'D001'])
    expect(titles()[ids().indexOf('D002')]).toBe('🔴 留在熱檔的二')
    expect(badge()).toBe('📌 6')
    expect(issues()).toEqual([])
    // the CT read limit, as every CT read
    expect(disk.fs.readFile).toHaveBeenCalledWith(INDEX, { maxBytes: CT_FILE_READ_LIMIT_BYTES })

    fireEvent.change(document.querySelector('input.ct-decision-search')!, { target: { value: '封存三' } })
    expect(ids()).toEqual(['D003'])
    fireEvent.change(document.querySelector('input.ct-decision-search')!, { target: { value: 'D001' } })
    expect(ids()).toEqual(['D001'])
  })

  it('the index archive file is read again only when its stamp changed', async () => {
    const disk = makeDisk({ [`${CT}/_decision-log.md`]: hotLog(), [INDEX]: indexFile() })
    await openDecisions(disk)
    expect(disk.reads(p => p === INDEX)).toHaveLength(1)
    const statsBefore = disk.fs.stat.mock.calls.filter(c => c[0] === INDEX).length

    await disk.touch() // nothing changed
    expect(disk.reads(p => p === INDEX)).toHaveLength(1)
    expect(disk.fs.stat.mock.calls.filter(c => c[0] === INDEX).length).toBeGreaterThan(statsBefore) // stat-ed, not listed
    expect(ids()).toEqual(['D006', 'D005', 'D004', 'D003', 'D002', 'D001'])

    disk.write(INDEX, indexFile('封存三改'))
    await disk.touch()
    expect(disk.reads(p => p === INDEX)).toHaveLength(2)
    expect(titles()[ids().indexOf('D003')]).toBe('封存三改')
  })

  it('a missing index archive file: hot rows still shown, plus a line naming the file', async () => {
    const disk = makeDisk({ [`${CT}/_decision-log.md`]: hotLog() })
    await openDecisions(disk)
    expect(ids()).toEqual(['D006', 'D005', 'D002'])
    expect(issues()).toEqual([`⚠️ ${i18n.t('controlTower.decisions.indexArchiveIssue', {
      reason: i18n.t('controlTower.decisions.indexArchiveMissing', { file: `_ct-workorders/${INDEX_REL}` }),
    })}`])
    expect(issues()[0]).toContain(`_ct-workorders/${INDEX_REL}`)
    expect(document.querySelector('.ct-decisions .ct-empty-list:not(.ct-read-error)')).toBeNull()
  })

  it('too large / a read error: hot rows still shown, the line gives the file and the reason; fixed → merged', async () => {
    const disk = makeDisk({ [`${CT}/_decision-log.md`]: hotLog(), [INDEX]: indexFile() })
    disk.answer(INDEX, { error: 'File too large', size: 5 * 1024 * 1024, limit: CT_FILE_READ_LIMIT_BYTES })
    await openDecisions(disk)
    expect(ids()).toEqual(['D006', 'D005', 'D002'])
    expect(issues()).toHaveLength(1)
    expect(issues()[0]).toContain(`_ct-workorders/${INDEX_REL}`)
    expect(issues()[0]).toContain(i18n.t('controlTower.readError.tooLarge', { file: `_ct-workorders/${INDEX_REL}`, kb: 5120, limitKb: 4096 }))

    disk.answer(INDEX, { error: 'Permission denied' })
    disk.write(INDEX, indexFile())
    await disk.touch()
    expect(issues()[0]).toContain(i18n.t('controlTower.readError.failed', { file: `_ct-workorders/${INDEX_REL}`, error: 'Permission denied' }))

    disk.answer(INDEX, { content: indexFile() })
    await disk.touch() // an error is not kept: read again next round
    expect(issues()).toEqual([])
    expect(ids()).toEqual(['D006', 'D005', 'D004', 'D003', 'D002', 'D001'])
  })

  it('a link outside `_ct-workorders/` is never read', async () => {
    const outside = `${WS}/outside/_decision-index-D900-D999.md`
    const disk = makeDisk({
      [`${CT}/_decision-log.md`]: hotLog('- [x](../outside/_decision-index-D900-D999.md) [y](/abs/_decision-index-D1-D2.md)'),
      [INDEX]: indexFile(),
      [outside]: indexFile(),
    })
    await openDecisions(disk)
    expect(disk.reads(p => p.includes('outside') || p.includes('/abs/'))).toEqual([])
    expect(ids()).toEqual(['D006', 'D005', 'D004', 'D003', 'D002', 'D001'])
  })

  it('no index archive link (a hot file before CT 6.17.0): the list as before, nothing else read', async () => {
    const hot = hotLog().replace(/^- 索引 .*$/m, '- D001～D004：[_archive/decisions/_decision-log-D001-D004.md](_archive/decisions/_decision-log-D001-D004.md)')
    const disk = makeDisk({ [`${CT}/_decision-log.md`]: hot, [INDEX]: indexFile() })
    await openDecisions(disk)
    expect(ids()).toEqual(['D006', 'D005', 'D002']) // file order, unchanged
    expect(disk.reads(p => p.includes('/_archive/decisions/'))).toEqual([])
    expect(issues()).toEqual([])
  })
})

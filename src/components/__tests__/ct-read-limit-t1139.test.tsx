/**
 * PLAN-077 W1 / T1139 (U-225: A, D943): CT reads ask `fs:readFile` for 4 MiB.
 *
 * - every CT read of the Control Tower panel (readCtFile + the overview's state / config) and of the
 *   Inbox tab (`readOptional`) passes `{ maxBytes: CT_FILE_READ_LIMIT_BYTES }`
 * - a CT file over 512 KiB is read (the mock answers like electron/handlers/fs.ts: the option's
 *   limit when given, 512 KiB otherwise)
 * - "limit N KB" comes from the answer's `limit`; without it (an older bat-server) 512 KB
 * - the overview's state file error now carries the size
 * - non-CT readers (Files tab, PathLinker, Git, Markdown preview) never pass the option
 */
import * as nodeFs from 'fs'
import * as nodePath from 'path'
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import i18n from '../../i18n'
import en from '../../locales/en.json'
import { CT_FILE_READ_LIMIT_BYTES, DEFAULT_FILE_READ_LIMIT_BYTES } from '../../lib/file-read-limit'
import { ControlTowerPanel, ctReadLimitKb, formatCtReadError, readCtFile } from '../ControlTowerPanel'
import { loadInboxFiles } from '../inbox/InboxDataSource'

const WS = '/ws'
const CT = `${WS}/_ct-workorders`
const KIB = 1024
const CT_OPTIONS = { maxBytes: CT_FILE_READ_LIMIT_BYTES }

const decisionLog = (pad: number) =>
  `# Decision log\n\n| ID | 日期 | 標題 | 相關工單 |\n|---|---|---|---|\n| D999 | 2026-12-18 | Big log decision | T1139 |\n\n<!-- ${'x'.repeat(pad)} -->\n`

type ReadResult = { content?: string; error?: string; size?: number; limit?: number }

/**
 * `files`: path → content. `host: 'new'` answers like the T1139 handler (the clamped option, `limit`
 * on too large); `host: 'old'` ignores the option (512 KiB, no `limit`), as an older bat-server.
 */
function mockApi(files: Record<string, string>, host: 'new' | 'old') {
  const readFile = vi.fn(async (path: string, options?: { maxBytes?: number }): Promise<ReadResult> => {
    const content = files[path]
    if (content === undefined) return { error: 'Failed to read file' }
    const size = Buffer.byteLength(content)
    const withOption = host === 'new' && options !== undefined
    const limit = withOption ? Math.min(8 * 1024 * KIB, Math.max(DEFAULT_FILE_READ_LIMIT_BYTES, options?.maxBytes ?? 0)) : DEFAULT_FILE_READ_LIMIT_BYTES
    if (size > limit) return withOption ? { error: 'File too large', size, limit } : { error: 'File too large', size }
    return { content }
  })
  const fs = {
    readdir: vi.fn(async (dir: string) => {
      const prefix = `${dir}/`
      return Object.keys(files)
        .filter(p => p.startsWith(prefix) && !p.slice(prefix.length).includes('/'))
        .map(p => ({ name: p.slice(prefix.length), path: p, isDirectory: false }))
    }),
    readFile,
    stat: vi.fn(async (path: string) => (path in files ? { mtimeMs: 0, size: Buffer.byteLength(files[path]) } : null)),
    watch: vi.fn(async () => true),
    unwatch: vi.fn(async () => true),
    resetWatch: vi.fn(async () => true),
    onChanged: vi.fn(() => () => {}),
  }
  ;(window as unknown as { electronAPI: unknown }).electronAPI = {
    fs,
    debug: { log: vi.fn() },
    ctConfig: { readSources: vi.fn(async () => ({ global: { status: 'missing' }, defaults: { status: 'missing' } })) },
  }
  return fs
}

async function flush() {
  for (let i = 0; i < 8; i++) {
    await act(async () => { await new Promise(resolve => setTimeout(resolve, 0)) })
  }
}

const readErrorTexts = () => Array.from(document.querySelectorAll('.ct-read-error')).map(el => el.textContent)

beforeAll(async () => {
  await i18n.changeLanguage('en')
})

afterEach(() => {
  cleanup()
  delete (window as unknown as { electronAPI?: unknown }).electronAPI
})

describe('readCtFile / formatCtReadError (T1139)', () => {
  it('asks for the CT limit and keeps the answer\'s `limit`', async () => {
    const fs = mockApi({ [`${CT}/mid.md`]: 'm'.repeat(600 * KIB), [`${CT}/huge.md`]: 'h'.repeat(5 * 1024 * KIB) }, 'new')
    expect(await readCtFile(`${CT}/mid.md`, 'mid.md')).toEqual({ kind: 'loaded', content: 'm'.repeat(600 * KIB) })
    expect(await readCtFile(`${CT}/huge.md`, 'huge.md')).toEqual({
      kind: 'error', error: { file: 'huge.md', error: 'File too large', size: 5 * 1024 * KIB, limit: CT_FILE_READ_LIMIT_BYTES },
    })
    for (const call of fs.readFile.mock.calls) expect(call[1]).toEqual(CT_OPTIONS)
  })

  it('an older bat-server (no `limit`): still "cannot read", limit shown as 512 KB', async () => {
    mockApi({ [`${CT}/mid.md`]: 'm'.repeat(600 * KIB) }, 'old')
    const read = await readCtFile(`${CT}/mid.md`, 'mid.md')
    expect(read).toEqual({ kind: 'error', error: { file: 'mid.md', error: 'File too large', size: 600 * KIB } })
    const t = i18n.t.bind(i18n)
    if (read.kind !== 'error') throw new Error('expected an error')
    expect(formatCtReadError(t, read.error)).toBe('Cannot read mid.md: file too large to display (600 KB, limit 512 KB)')
  })

  it('formats the limit from `limit`', () => {
    const t = i18n.t.bind(i18n)
    expect(formatCtReadError(t, { file: '_ct-workorders/_decision-log.md', error: 'File too large', size: 5 * 1024 * KIB, limit: CT_FILE_READ_LIMIT_BYTES }))
      .toBe('Cannot read _ct-workorders/_decision-log.md: file too large to display (5120 KB, limit 4096 KB)')
    expect(ctReadLimitKb(undefined)).toBe(512)
    expect(ctReadLimitKb(0)).toBe(512)
    expect(ctReadLimitKb(CT_FILE_READ_LIMIT_BYTES)).toBe(4096)
  })
})

describe('ControlTowerPanel with a CT file over 512 KiB (T1139)', () => {
  it('the decisions tab reads a 600 KiB decision log; every panel read passes the CT limit', async () => {
    const fs = mockApi({
      [`${CT}/_decision-log.md`]: decisionLog(600 * KIB),
      [`${CT}/_tower-state.md`]: `---\nschema_kind: tower-state\n---\n# state\n<!-- ${'s'.repeat(600 * KIB)} -->\n`,
    }, 'new')
    render(<ControlTowerPanel isVisible={true} workspaceFolderPath={WS} />)
    await flush()
    expect(readErrorTexts()).toEqual([])
    fireEvent.click(screen.getByText(en.controlTower.tab.decisions))
    await flush()
    expect(screen.getByText('Big log decision')).toBeTruthy()
    expect(screen.queryByText(en.controlTower.decisions.noDecisions)).toBeNull()
    expect(fs.readFile.mock.calls.length).toBeGreaterThan(0)
    for (const call of fs.readFile.mock.calls) expect(call[1], String(call[0])).toEqual(CT_OPTIONS)
  })

  it('the overview\'s state file error carries the size and the limit', async () => {
    mockApi({ [`${CT}/_tower-state.md`]: 's'.repeat(5 * 1024 * KIB) }, 'new')
    render(<ControlTowerPanel isVisible={true} workspaceFolderPath={WS} />)
    await flush()
    fireEvent.click(screen.getByText(en.controlTower.tab.sprint))
    await flush()
    const short = i18n.t('controlTower.readError.tooLargeShort', { kb: 5120, limitKb: 4096 })
    expect(screen.getByText(i18n.t('controlTower.overview.towerStateError', { error: short }))).toBeTruthy()
  })

  it('an older bat-server: the overview error says 512 KB', async () => {
    mockApi({ [`${CT}/_tower-state.md`]: 's'.repeat(600 * KIB) }, 'old')
    render(<ControlTowerPanel isVisible={true} workspaceFolderPath={WS} />)
    await flush()
    fireEvent.click(screen.getByText(en.controlTower.tab.sprint))
    await flush()
    const short = i18n.t('controlTower.readError.tooLargeShort', { kb: 600, limitKb: 512 })
    expect(screen.getByText(i18n.t('controlTower.overview.towerStateError', { error: short }))).toBeTruthy()
  })
})

describe('Inbox tab readOptional (T1139)', () => {
  it('passes the CT limit for every file and reads a state file over 512 KiB', async () => {
    const state = `---\nschema_kind: tower-state\nsummary_version: 1\n---\n# state\n<!-- ${'s'.repeat(600 * KIB)} -->\n`
    const fs = mockApi({
      [`${CT}/_tower-state.md`]: state,
      [`${CT}/_bug-tracker.md`]: 'b'.repeat(600 * KIB),
      [`${CT}/T0001-a.md`]: '---\nschema_version: 1\nschema_kind: workorder\nid: T0001\ntitle: "a"\nstatus: PENDING\n---\n',
    }, 'new')
    const files = await loadInboxFiles(WS)
    expect(files.state?.status).toBe('loaded')
    expect(files.readErrors).toEqual([])
    expect(fs.readFile.mock.calls.length).toBeGreaterThanOrEqual(4)
    for (const call of fs.readFile.mock.calls) expect(call[1], String(call[0])).toEqual(CT_OPTIONS)
  })

  it('an older bat-server: the too-large file is a read error, not an empty list', async () => {
    mockApi({ [`${CT}/_bug-tracker.md`]: 'b'.repeat(600 * KIB) }, 'old')
    const files = await loadInboxFiles(WS)
    expect(files.readErrors).toEqual(['_bug-tracker.md'])
  })
})

describe('non-CT readers keep the 512 KiB default (source guard)', () => {
  it('FileTree / PathLinker / GitPanel / MarkdownPreviewPanel call fs.readFile with the path only', () => {
    for (const file of ['FileTree.tsx', 'PathLinker.tsx', 'GitPanel.tsx', 'MarkdownPreviewPanel.tsx']) {
      const source = nodeFs.readFileSync(nodePath.resolve(__dirname, '..', file), 'utf8')
      const calls = source.match(/fs\.readFile\(/g) ?? []
      expect(calls.length, file).toBeGreaterThan(0)
      expect(source, file).not.toMatch(/fs\.readFile\([^()]*,/)
      expect(source, file).not.toContain('file-read-limit')
    }
  })
})

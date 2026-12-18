/**
 * T0701 (D184): the Control Tower panel「總覽」— tower state summary / fallback, open work orders,
 * *config layers with sources, the sprint block only when sprint-status.yaml exists, the R4
 * pending count, and R5: the overview follows file changes without pressing refresh.
 */
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import i18n from '../../i18n'
import en from '../../locales/en.json'
import type { CtConfigSources } from '../../types/ct-config-sources'
import { ControlTowerPanel } from '../ControlTowerPanel'

const WS = '/ws'
const CT = `${WS}/_ct-workorders`
const ov = en.controlTower.overview

const workOrder = (id: string, status: string) =>
  `---\nschema_version: 1\nschema_kind: workorder\nid: ${id}\ntitle: "${id} title"\nstatus: ${status}\n---\n\n# ${id}\n`

const SUMMARY = `---
schema_kind: tower-state
summary_version: 1
updated_at: "2026-10-25T19:17:48+0800"
session: "S92"
next_ids:
  workorder: T0702
  decision: D185
todo:
  - todo-1
  - todo-2
  - todo-3
  - todo-4
  - todo-5
  - todo-6
---
# Tower State
`

const DEFAULTS_MD = `### 可用選項

| 選項 | 有效值 | 預設 | 說明 |
|---|---|---|---|
| \`auto-session\` | \`on\` / \`ask\` | \`ask\` | auto session |
| \`verbose\` | \`on\` / \`off\` | \`on\` | verbose |
| \`archive_days\` | \`0\` - \`365\` | \`7\` | archive |
`

/**
 * T1141: `fs:stat` as a real disk answers it — `mtimeMs` moves on when the file's text changes, `size` is its
 * length — so the panel's unchanged-file cache (src/lib/ct-read-cache.ts) sees every write.
 */
function diskStat(disk: Map<string, string>, baseMs: number) {
  const versions = new Map<string, { text: string; n: number }>()
  return (p: string) => {
    const text = disk.get(p)
    if (text === undefined) return null
    let v = versions.get(p)
    if (!v || v.text !== text) {
      v = { text, n: v ? v.n + 1 : 0 }
      versions.set(p, v)
    }
    return { mtimeMs: baseMs + v.n, size: text.length }
  }
}

function setup(
  files: Record<string, string>,
  sources: () => Promise<CtConfigSources>,
  actions: { onExecWorkOrder?: (id: string) => void; onDoneWorkOrder?: (id: string) => void } = {},
) {
  const disk = new Map(Object.entries(files))
  const stamp = diskStat(disk, new Date(2026, 9, 25, 8, 30).getTime())
  let changed: ((path: string) => void) | null = null
  const fs = {
    readdir: vi.fn(async (dir: string) => {
      if (dir !== CT) throw new Error(`ENOENT ${dir}`)
      return [...disk.keys()]
        .filter(p => p.startsWith(`${CT}/`) && !p.slice(CT.length + 1).includes('/'))
        .map(p => ({ name: p.slice(CT.length + 1), path: p, isDirectory: false }))
    }),
    readFile: vi.fn(async (p: string) => (disk.has(p) ? { content: disk.get(p) } : { error: 'Failed to read file' })),
    stat: vi.fn(async (p: string) => stamp(p)),
    watch: vi.fn(async () => true),
    unwatch: vi.fn(async () => true),
    resetWatch: vi.fn(async () => true),
    onChanged: vi.fn((cb: (path: string) => void) => {
      changed = cb
      return () => { if (changed === cb) changed = null }
    }),
  }
  const readSources = vi.fn(sources)
  const log = vi.fn()
  ;(window as unknown as { electronAPI: unknown }).electronAPI = { fs, ctConfig: { readSources }, debug: { log } }
  render(<ControlTowerPanel isVisible={true} workspaceFolderPath={WS} {...actions} />)
  return {
    disk,
    readSources,
    log,
    /** Simulate the `_ct-workorders/` watcher firing. */
    async touch() {
      await act(async () => { changed?.(CT) })
      await flush()
    },
  }
}

async function flush() {
  for (let i = 0; i < 6; i++) {
    await act(async () => { await new Promise(resolve => setTimeout(resolve, 0)) })
  }
}

async function openOverview() {
  await flush()
  fireEvent.click(screen.getByText(en.controlTower.tab.sprint))
  await flush()
}

const sourcesWith = (global: string | null, defaults: string | null): CtConfigSources => ({
  homeDir: '/home/u',
  global: global == null
    ? { status: 'missing', tried: ['/home/u/.claude/control-tower-data/config.yaml'] }
    : { status: 'found', path: '/home/u/.claude/control-tower-data/config.yaml', content: global },
  defaults: defaults == null
    ? { status: 'missing', tried: ['/home/u/.claude/skills/control-tower/references/tower-config.md'] }
    : { status: 'found', path: '/home/u/.claude/skills/control-tower/references/tower-config.md', content: defaults },
})

/** [effective, source] of a config row. */
function configRow(key: string): [string, string] {
  const row = [...document.querySelectorAll('.ct-overview-config-row')]
    .find(r => r.querySelector('.ct-overview-config-key')?.textContent === key)
  if (!row) throw new Error(`no config row ${key}`)
  return [row.querySelector('.ct-overview-config-value')!.textContent!, row.querySelector('.ct-overview-source')!.textContent!]
}

beforeAll(async () => {
  await i18n.changeLanguage('en')
})

afterEach(() => {
  cleanup()
  delete (window as unknown as { electronAPI?: unknown }).electronAPI
})

describe('TowerOverview — tower state (R1)', () => {
  it('summary: last updated, session, next ids, first 5 to-dos, open orders', async () => {
    setup({
      [`${CT}/_tower-state.md`]: SUMMARY,
      [`${CT}/T0001-x.md`]: workOrder('T0001', 'IN_PROGRESS'),
      [`${CT}/T0002-x.md`]: workOrder('T0002', 'DONE'),
      [`${CT}/T0003-x.md`]: workOrder('T0003', 'PENDING'),
      [`${CT}/T0004-x.md`]: workOrder('T0004', 'TODO'),
      [`${CT}/T0005-report.md`]: '# T0005 report\n\nno status here\n',
    }, async () => sourcesWith(null, null))
    await openOverview()

    expect(screen.getByText('2026-10-25T19:17:48+0800')).toBeTruthy()
    expect(screen.getByText('S92')).toBeTruthy()
    expect(document.querySelector('.ct-overview-chips')!.textContent).toBe('workorder T0702decision D185')
    const todos = [...document.querySelectorAll('.ct-overview-todo li')].map(li => li.textContent)
    expect(todos).toEqual(['todo-1', 'todo-2', 'todo-3', 'todo-4', 'todo-5'])
    expect(screen.getByText('1 more in the file')).toBeTruthy()

    const listed = [...document.querySelectorAll('.ct-overview-order .ct-order-id')].map(el => el.textContent)
    expect(listed.sort()).toEqual(['T0001', 'T0003', 'T0004']) // DONE and the status-less report are not listed
    expect(screen.queryByText(/sprint-status\.yaml/)).toBeNull()
  })

  it('no summary: last-updated line from the body and the open-the-file hint', async () => {
    setup({ [`${CT}/_tower-state.md`]: '# Tower State\n\n> 最後更新:2026-10-25 09:17 (UTC+8) — S92\n' }, async () => sourcesWith(null, null))
    await openOverview()
    expect(screen.getByText('2026-10-25 09:17 (UTC+8) — S92')).toBeTruthy()
    expect(screen.getByText(ov.noSummary)).toBeTruthy()
    expect(document.querySelector('.ct-overview-chips')).toBeNull()
  })

  it('no summary and no last-updated line: file modified time, labelled', async () => {
    setup({ [`${CT}/_tower-state.md`]: '# Tower State\n' }, async () => sourcesWith(null, null))
    await openOverview()
    expect(screen.getByText(`2026-10-25 08:30 ${ov.fileMtime}`)).toBeTruthy()
  })

  it('broken summary YAML: treated as no summary and logged', async () => {
    const { log } = setup(
      { [`${CT}/_tower-state.md`]: '---\nschema_kind: tower-state\nsummary_version: [1\n---\n最後更新：X\n' },
      async () => sourcesWith(null, null),
    )
    await openOverview()
    expect(screen.getByText('X')).toBeTruthy()
    expect(log).toHaveBeenCalledWith(expect.stringMatching(/^\[ct-overview\] _tower-state\.md summary ignored: YAML parse error/))
  })

  it('T0894 (BUG-217): an unescaped backslash is logged once, on one line, without the file content', async () => {
    // `\U` in a double-quoted YAML string expects 8 hex digits → js-yaml throws with a snippet
    const broken = (note: string) =>
      `---\nschema_kind: tower-state\nsummary_version: 1\nnote: "C:\\Users\\demo\\${note}"\n---\n最後更新：X\n`
    const { disk, log, touch } = setup({ [`${CT}/_tower-state.md`]: broken('a') }, async () => sourcesWith(null, null))
    await openOverview()
    const ctLines = () => log.mock.calls.map(c => String(c[0])).filter(l => l.startsWith('[ct-overview] _tower-state.md'))

    expect(screen.getByText('X')).toBeTruthy() // the screen is unchanged: no summary, last-updated line
    expect(screen.getByText(ov.noSummary)).toBeTruthy()
    for (let i = 0; i < 3; i++) await touch() // the watcher reloads on every change in the directory
    expect(ctLines()).toEqual([
      '[ct-overview] _tower-state.md summary ignored: YAML parse error: expected hexadecimal character at line 4, column 12',
    ])
    for (const line of ctLines()) {
      expect(line).not.toContain('\n')
      expect(line).not.toContain('demo')
      expect(line).not.toContain('schema_kind')
      expect(line).not.toContain(CT)
    }

    disk.set(`${CT}/_tower-state.md`, broken('b')) // same error, changed content → logged again
    await touch()
    await touch()
    expect(ctLines()).toHaveLength(2)

    disk.set(`${CT}/_tower-state.md`, SUMMARY) // fixed → one line saying so, then the summary shows
    await touch()
    await touch()
    expect(ctLines()).toEqual([
      expect.stringContaining('summary ignored'),
      expect.stringContaining('summary ignored'),
      '[ct-overview] _tower-state.md summary error cleared',
    ])
    expect(screen.getByText('S92')).toBeTruthy()
  })

  it('no _tower-state.md', async () => {
    setup({ [`${CT}/T0001-x.md`]: workOrder('T0001', 'DONE') }, async () => sourcesWith(null, null))
    await openOverview()
    expect(screen.getByText(ov.noTowerState)).toBeTruthy()
    expect(screen.getByText(ov.noOpenOrders)).toBeTruthy()
  })
})

describe('summary badges (R4)', () => {
  it('a status-less file is "no status", not pending', async () => {
    setup({
      [`${CT}/T0001-x.md`]: workOrder('T0001', 'PENDING'),
      [`${CT}/T0022-research-report.md`]: '# T0022 研究報告\n',
      [`${CT}/T0099-audit-report.md`]: '# T0099\n',
    }, async () => sourcesWith(null, null))
    await flush()
    // the panel's summary bar is the first `.ct-summary` (Bugs / Backlog have their own)
    const badges = [...document.querySelector('.ct-summary')!.querySelectorAll('.ct-badge')].map(b => b.textContent)
    expect(badges).toEqual(['1 pending', '2 no status', '3 total'])
  })

  it('a report sharing a work order ID does not hide the work order, whichever sorts first', async () => {
    setup({
      [`${CT}/T0177-report-fit-rules.md`]: '# T0177 report\n',
      [`${CT}/T0177-fit-rules.md`]: workOrder('T0177', 'DONE'),
      [`${CT}/T0189-course-plan.md`]: workOrder('T0189', 'DONE'),
      [`${CT}/T0189-report-course.md`]: '# T0189 report\n',
    }, async () => sourcesWith(null, null))
    await flush()
    const badges = [...document.querySelector('.ct-summary')!.querySelectorAll('.ct-badge')].map(b => b.textContent)
    expect(badges).toEqual(['2 done', '2 total'])
  })
})

describe('T0702: TODO alias, PAUSED, blockquote status', () => {
  /** Expand a work order card in the 工單 tab and return it. */
  function expandCard(id: string): HTMLElement {
    const card = [...document.querySelectorAll<HTMLElement>('.ct-order-card')]
      .find(c => c.querySelector('.ct-order-id')?.textContent === id)
    if (!card) throw new Error(`no card ${id}`)
    fireEvent.click(card)
    return card
  }

  it('counts: TODO is pending, PAUSED is not, a blockquote DONE is done; badges and actions', async () => {
    const onExecWorkOrder = vi.fn()
    const onDoneWorkOrder = vi.fn()
    setup({
      [`${CT}/T0001-x.md`]: workOrder('T0001', 'TODO'),
      [`${CT}/T0002-x.md`]: workOrder('T0002', 'PAUSED'),
      [`${CT}/T0098-meta-plan.md`]: '# T0098 — meta-PLAN\n\n> 類型:planning\n> 狀態:✅ DONE（原 💡 IDEA 未隨結案更新）\n',
      [`${CT}/T0099-audit-report.md`]: '# T0099 Audit Report\n\n> 量測時間:2026-04-22 13:18 (UTC+8)\n',
    }, async () => sourcesWith(null, null), { onExecWorkOrder, onDoneWorkOrder })
    await flush()

    const badges = [...document.querySelector('.ct-summary')!.querySelectorAll('.ct-badge')].map(b => b.textContent)
    expect(badges).toEqual(['1 pending', '1 done', '1 no status', '4 total'])

    const todo = expandCard('T0001')
    expect(todo.querySelector('.ct-status-badge')!.textContent).toBe('⏳ Pending')
    expect(within(todo).getByText(`▶ ${en.controlTower.execute}`)).toBeTruthy()

    const paused = expandCard('T0002')
    expect(paused.querySelector('.ct-status-badge')!.textContent).toBe('⏸ Paused')
    expect(paused.querySelector('.ct-status-badge')!.classList.contains('ct-status-paused')).toBe(true)
    expect(within(paused).queryByText(`▶ ${en.controlTower.execute}`)).toBeNull()
    expect(within(paused).getByText(`🔧 ${en.controlTower.done}`)).toBeTruthy()
  })

  it('overview lists TODO (as Pending) and PAUSED, not the blockquote DONE', async () => {
    setup({
      [`${CT}/T0001-x.md`]: workOrder('T0001', 'TODO'),
      [`${CT}/T0002-x.md`]: workOrder('T0002', 'PAUSED'),
      [`${CT}/T0098-meta-plan.md`]: '# T0098\n\n> 狀態：DONE\n',
    }, async () => sourcesWith(null, null))
    await openOverview()
    const listed = [...document.querySelectorAll('.ct-overview-order')].map(el => [
      el.querySelector('.ct-order-id')!.textContent,
      el.querySelector('.ct-status-badge')!.textContent,
    ])
    expect(listed.sort()).toEqual([['T0001', '⏳ Pending'], ['T0002', '⏸ Paused']])
  })
})

describe('TowerOverview — *config (R2)', () => {
  it('union of the three layers with effective value and source', async () => {
    setup({
      [`${CT}/_tower-config.yaml`]: 'auto-session: on\nmethodology: bmad\n',
    }, async () => sourcesWith('control-tower:\n  verbose: off\n  auto-session: ask\n', DEFAULTS_MD))
    await openOverview()
    expect(configRow('auto-session')).toEqual(['on', 'project'])
    expect(configRow('verbose')).toEqual(['off', 'global'])
    expect(configRow('archive_days')).toEqual(['7', 'default'])
    expect(configRow('methodology')).toEqual(['bmad', 'project'])
    expect(screen.getByText(ov.noSessionLayer)).toBeTruthy()

    // overridden lower-layer values on request
    expect(document.querySelector('.ct-overview-config-overridden')).toBeNull()
    fireEvent.click(screen.getByLabelText(ov.showOverridden))
    const overridden = [...document.querySelectorAll('.ct-overview-config-overridden')].map(e => e.textContent)
    expect(overridden).toContain('global: ask · default: ask')
  })

  it('no installed CT and no global file', async () => {
    setup({ [`${CT}/_tower-config.yaml`]: 'verbose: on\n' }, async () => sourcesWith(null, null))
    await openOverview()
    expect(screen.getByText(ov.noInstalledCt)).toBeTruthy()
    expect(screen.getAllByText(ov.layerMissing)).toHaveLength(1) // global
    expect(configRow('verbose')).toEqual(['on', 'project'])
  })

  it('remote bat-server without the channel: says so, never reads this machine instead', async () => {
    setup({ [`${CT}/_tower-config.yaml`]: 'verbose: on\n' }, async () => {
      throw new Error("Error invoking remote method 'ct:read-config-sources': Error: No handler for channel: ct:read-config-sources")
    })
    await openOverview()
    expect(screen.getAllByText(ov.remoteUnsupported)).toHaveLength(2)
    expect(configRow('verbose')).toEqual(['on', 'project'])
  })
})

describe('T0711: CT installed both as a zip and as a plugin', () => {
  const dualNotices = () => [...document.querySelectorAll('.ct-overview-dual-install')]
    .map(e => [e.getAttribute('data-level'), e.textContent])
  const withInstalls = (installs: CtConfigSources['installs']): CtConfigSources => ({ ...sourcesWith(null, DEFAULTS_MD), installs })

  it('different versions → warning under the default layer; same version → info; each agent named', async () => {
    setup({}, async () => withInstalls({
      claude: { manual: { version: '5.13.2' }, plugin: { version: '5.14.0', marketplace: 'control-tower' } },
      codex: { manual: { version: '5.14.0' }, plugin: { version: '5.14.0', marketplace: 'control-tower' } },
    }))
    await openOverview()
    expect(dualNotices()).toEqual([
      ['warn', '⚠️ CT is installed for Claude both as a zip (v5.13.2) and as a plugin (v5.14.0); /ct-exec uses the zip one. To use the plugin, remove the manually installed ct-* skill directories.'],
      ['info', 'ℹ️ CT is installed for Codex both as a zip (v5.14.0) and as a plugin (v5.14.0); $ct-exec uses the zip one. To use the plugin, remove the manually installed ct-* skill directories.'],
    ])
    const notice = document.querySelector('.ct-overview-dual-install')!
    expect(notice.parentElement?.classList.contains('ct-overview-layers')).toBe(true)
    expect(notice.previousElementSibling?.textContent).toContain(ov.layer.default)
  })

  it('an unreadable version is left out of the text', async () => {
    setup({}, async () => withInstalls({
      claude: { manual: { version: null }, plugin: { version: '5.14.0', marketplace: 'control-tower' } },
      codex: { manual: null, plugin: null },
    }))
    await openOverview()
    expect(dualNotices()).toEqual([
      ['info', 'ℹ️ CT is installed for Claude both as a zip and as a plugin (v5.14.0); /ct-exec uses the zip one. To use the plugin, remove the manually installed ct-* skill directories.'],
    ])
  })

  it('only one kind installed, or an older server without the field → nothing shown', async () => {
    setup({}, async () => withInstalls({
      claude: { manual: { version: '5.14.0' }, plugin: null },
      codex: { manual: null, plugin: { version: '5.14.0', marketplace: 'control-tower' } },
    }))
    await openOverview()
    expect(dualNotices()).toEqual([])
    cleanup()

    setup({}, async () => sourcesWith(null, DEFAULTS_MD))
    await openOverview()
    expect(dualNotices()).toEqual([])
    expect(configRow('archive_days')).toEqual(['7', 'default'])
  })
})

describe('R3 / R5: sprint block and live updates', () => {
  it('sprint block only when sprint-status.yaml exists', async () => {
    setup({
      [`${CT}/sprint-status.yaml`]: 'sprint:\n  name: S1\nmilestones:\n  - name: M1\n    status: done\n',
    }, async () => sourcesWith(null, null))
    await openOverview()
    expect(screen.queryByText(/未找到 sprint-status\.yaml/)).toBeNull()
    expect(screen.getByText('📊 Sprint')).toBeTruthy()
    expect(screen.getByText('M1')).toBeTruthy()
  })

  it('no sprint-status.yaml: no sprint block and no empty state', async () => {
    setup({ [`${CT}/_tower-state.md`]: SUMMARY }, async () => sourcesWith(null, null))
    await openOverview()
    expect(screen.queryByText('📊 Sprint')).toBeNull()
    expect(screen.queryByText(/sprint-status\.yaml/)).toBeNull()
  })

  it('a change in _ct-workorders/ updates the overview without pressing refresh', async () => {
    const env = setup({
      [`${CT}/_tower-state.md`]: SUMMARY,
      [`${CT}/_tower-config.yaml`]: 'verbose: on\n',
    }, async () => sourcesWith(null, DEFAULTS_MD))
    await openOverview()
    expect(configRow('verbose')).toEqual(['on', 'project'])

    env.disk.set(`${CT}/_tower-config.yaml`, 'verbose: off\n')
    env.disk.set(`${CT}/_tower-state.md`, SUMMARY.replace('todo-1', 'todo-changed'))
    env.disk.set(`${CT}/T0007-x.md`, workOrder('T0007', 'IN_PROGRESS'))
    await env.touch()
    expect(configRow('verbose')).toEqual(['off', 'project'])
    expect(screen.getByText('todo-changed')).toBeTruthy()
    expect(within(document.querySelector('.ct-overview') as HTMLElement).getByText('T0007 title')).toBeTruthy()

    env.disk.delete(`${CT}/_tower-config.yaml`)
    await env.touch()
    expect(configRow('verbose')).toEqual(['on', 'default'])
  })

  it('global / default layers are re-read when the overview becomes visible and on refresh', async () => {
    let global = 'verbose: off\n'
    const env = setup({}, async () => sourcesWith(global, DEFAULTS_MD))
    await flush()
    expect(env.readSources).not.toHaveBeenCalled() // orders tab first
    await openOverview()
    expect(env.readSources).toHaveBeenCalledTimes(1)
    expect(configRow('verbose')).toEqual(['off', 'global'])

    global = 'verbose: on\n'
    fireEvent.click(screen.getByTitle(en.controlTower.refresh))
    await flush()
    expect(configRow('verbose')).toEqual(['on', 'global'])

    fireEvent.click(screen.getByText(en.controlTower.tab.orders))
    await flush()
    fireEvent.click(screen.getByText(en.controlTower.tab.sprint))
    await flush()
    expect(env.readSources).toHaveBeenCalledTimes(3)
  })
})

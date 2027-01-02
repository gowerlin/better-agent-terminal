/**
 * T1204: `[renderer-longtask]` line ends with what the window showed (right sidebar tab, terminal tabs,
 * work orders) — enum values and numbers only, from in-memory snapshots.
 */
import { readFileSync } from 'fs'
import { join } from 'path'
import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  LONG_TASK_LOG_WINDOW_MS,
  LONG_TASK_RIGHT_PANEL_KEYS,
  createLongTaskLogger,
  formatLongTask,
  formatLongTaskContext,
  readRightPanelState,
} from '../long-task-log'

afterEach(() => {
  vi.useRealTimers()
})

function storage(values: Record<string, string | null | undefined>): Pick<Storage, 'getItem'> {
  return { getItem: key => values[key] ?? null }
}

const open = JSON.stringify({ snippetSidebar: { width: 280, collapsed: false } })

describe('formatLongTaskContext', () => {
  it('` right=<enum> terminals=<n> orders=<n>`', () => {
    expect(formatLongTaskContext({ rightPanel: 'inbox', terminals: 14, orders: 87 })).toBe(' right=inbox terminals=14 orders=87')
    expect(formatLongTaskContext({ rightPanel: 'control-tower', terminals: 0 })).toBe(' right=control-tower terminals=0')
    expect(formatLongTaskContext({ rightPanel: 'collapsed', terminals: 3, orders: null })).toBe(' right=collapsed terminals=3')
    expect(formatLongTaskContext({})).toBe('')
  })

  it('only the enum and non-negative integers reach the line (no path / name)', () => {
    const line = formatLongTaskContext({
      rightPanel: 'C:\\Users\\demo\\project' as never,
      terminals: 'my tab title' as never,
      orders: -1,
    })
    expect(line).toBe('')
    expect(formatLongTaskContext({ rightPanel: 'other', terminals: 2.5, orders: Number.NaN })).toBe(' right=other')
  })

  it('formatLongTask appends the context after the duration part', () => {
    expect(formatLongTask(1_500, 1, 1_500, 1_000, ' right=inbox terminals=2')).toBe('[renderer-longtask] ~1500ms right=inbox terminals=2')
    expect(formatLongTask(1_500, 2, 2_600, 1_000, ' terminals=2')).toBe('[renderer-longtask] ~1500ms (2 tasks, ~2600ms total within 1000ms) terminals=2')
    expect(formatLongTask(1_500, 1, 1_500)).toBe('[renderer-longtask] ~1500ms')
  })
})

describe('readRightPanelState', () => {
  it('collapsed (incl. no saved settings, App default) → `collapsed`', () => {
    expect(readRightPanelState(storage({}))).toBe('collapsed')
    expect(readRightPanelState(storage({ [LONG_TASK_RIGHT_PANEL_KEYS.panelSettings]: JSON.stringify({ snippetSidebar: { collapsed: true } }), [LONG_TASK_RIGHT_PANEL_KEYS.tab]: 'inbox' }))).toBe('collapsed')
  })

  it('open: the saved tab when docked right, else the first right-docked panel (App effectiveTab)', () => {
    expect(readRightPanelState(storage({ [LONG_TASK_RIGHT_PANEL_KEYS.panelSettings]: open, [LONG_TASK_RIGHT_PANEL_KEYS.tab]: 'inbox' }))).toBe('inbox')
    expect(readRightPanelState(storage({ [LONG_TASK_RIGHT_PANEL_KEYS.panelSettings]: open }))).toBe('snippets')
    // files is docked in main by default → the first right-docked panel
    expect(readRightPanelState(storage({ [LONG_TASK_RIGHT_PANEL_KEYS.panelSettings]: open, [LONG_TASK_RIGHT_PANEL_KEYS.tab]: 'files' }))).toBe('snippets')
    const docking = JSON.stringify({ files: 'right', snippets: 'main', skills: 'main', agents: 'main', inbox: 'main', 'control-tower': 'right' })
    expect(readRightPanelState(storage({ [LONG_TASK_RIGHT_PANEL_KEYS.panelSettings]: open, [LONG_TASK_RIGHT_PANEL_KEYS.docking]: docking, [LONG_TASK_RIGHT_PANEL_KEYS.tab]: 'inbox' }))).toBe('files')
  })

  it('nothing docked right → `none`; an unknown saved tab → `other` (never the raw value)', () => {
    const allMain = JSON.stringify({ snippets: 'main', skills: 'main', agents: 'main', inbox: 'main', 'control-tower': 'left' })
    expect(readRightPanelState(storage({ [LONG_TASK_RIGHT_PANEL_KEYS.panelSettings]: open, [LONG_TASK_RIGHT_PANEL_KEYS.docking]: allMain }))).toBe('none')
    expect(readRightPanelState(storage({ [LONG_TASK_RIGHT_PANEL_KEYS.panelSettings]: open, [LONG_TASK_RIGHT_PANEL_KEYS.tab]: '/home/tester/secret' }))).toBe('other')
  })

  it('broken JSON / a throwing storage → null or defaults, never throws', () => {
    expect(readRightPanelState(storage({ [LONG_TASK_RIGHT_PANEL_KEYS.panelSettings]: '{oops' }))).toBeNull()
    expect(readRightPanelState(storage({ [LONG_TASK_RIGHT_PANEL_KEYS.panelSettings]: open, [LONG_TASK_RIGHT_PANEL_KEYS.docking]: '{oops' }))).toBe('snippets')
    expect(readRightPanelState({ getItem: () => { throw new Error('denied') } })).toBeNull()
  })
})

describe('createLongTaskLogger with context', () => {
  it('context is read once, when the first task of a line is reported', () => {
    vi.useFakeTimers()
    const log = vi.fn()
    let n = 0
    const context = vi.fn(() => ` terminals=${++n}`)
    const l = createLongTaskLogger({ log, context })
    l.record(1_200)
    l.record(1_300)
    vi.advanceTimersByTime(LONG_TASK_LOG_WINDOW_MS)
    expect(context).toHaveBeenCalledTimes(1)
    expect(log.mock.calls).toEqual([['[renderer-longtask] ~1300ms (2 tasks, ~2500ms total within 1000ms) terminals=1']])
  })

  it('a throwing / non-string context leaves the state out; short tasks never read it', () => {
    vi.useFakeTimers()
    const log = vi.fn()
    const context = vi.fn((): string => { throw new Error('store gone') })
    const l = createLongTaskLogger({ log, context })
    l.record(500)
    expect(context).not.toHaveBeenCalled()
    l.record(1_500)
    vi.advanceTimersByTime(LONG_TASK_LOG_WINDOW_MS)
    expect(log.mock.calls).toEqual([['[renderer-longtask] ~1500ms']])
    const l2 = createLongTaskLogger({ log, context: () => 42 as never })
    l2.record(1_500)
    vi.advanceTimersByTime(LONG_TASK_LOG_WINDOW_MS)
    expect(log.mock.calls[1]).toEqual(['[renderer-longtask] ~1500ms'])
  })
})

describe('main.tsx wiring (source guard)', () => {
  const source = readFileSync(join(__dirname, '..', '..', 'main.tsx'), 'utf-8').replace(/\r\n/g, '\n')
  const start = source.indexOf('installLongTaskLog(')
  const block = source.slice(start, source.indexOf('\n})\n', start))

  it('context from in-memory snapshots only: no file read, no IPC', () => {
    expect(start).toBeGreaterThan(0)
    expect(block).toContain('readRightPanelState(localStorage)')
    expect(block).toContain('workspaceStore.getState()')
    expect(block).toContain('getInboxFiles(')
    expect(block).not.toMatch(/electronAPI|\bfs\b|readFile|invoke\(/)
    // only numbers / the enum are passed on: no folder, name or title
    expect(block).toMatch(/formatLongTaskContext\(\{\s*rightPanel:/)
    expect(block).not.toMatch(/\.name\b|\.title\b/)
  })
})

/**
 * Middle-click on a terminal tab in the thumbnail bar closes it through the same path as ✕
 * (WorkspaceView handleCloseTerminal, so the confirm rules are unchanged).
 *   - middle button → onCloseTerminal(id), mousedown default cancelled (no Windows autoscroll)
 *   - left click still focuses, right click still opens the menu, neither closes
 *   - source guard: WorkspaceView wires the bar to handleCloseTerminal
 */
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { afterAll, beforeAll, beforeEach, describe, expect, test, vi } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import i18n from '../../i18n'
import { ThumbnailBar } from '../ThumbnailBar'
import type { TerminalInstance } from '../../types'

beforeAll(async () => {
  vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} })
  await i18n.changeLanguage('en')
})

afterAll(() => {
  vi.unstubAllGlobals()
})

beforeEach(() => {
  ;(window as unknown as { electronAPI: unknown }).electronAPI = {
    debug: { log: vi.fn() },
    pty: { onOutput: vi.fn(() => () => {}) },
    claude: { onMessage: vi.fn(() => () => {}), onStream: vi.fn(() => () => {}) },
    agent: { getDefinition: vi.fn(async () => null) },
  }
})

const term = (id: string, title: string): TerminalInstance => ({
  id, workspaceId: 'ws', type: 'terminal', title, cwd: '/tmp/ws', scrollbackBuffer: [],
})

function renderBar(withClose = true) {
  const onCloseTerminal = vi.fn()
  const onFocus = vi.fn()
  render(
    <ThumbnailBar
      terminals={[term('t1', 'Shell 1'), term('t2', 'Shell 2')]}
      focusedTerminalId="t1"
      onFocus={onFocus}
      showAddButton={true}
      onCloseTerminal={withClose ? onCloseTerminal : undefined}
    />,
  )
  return { onCloseTerminal, onFocus }
}

const thumbnailOf = (title: string) => screen.getByText(title).closest('.thumbnail') as HTMLElement

describe('thumbnail middle-click close', () => {
  test('middle-click closes that tab only', () => {
    const { onCloseTerminal, onFocus } = renderBar()
    const tab = thumbnailOf('Shell 2')
    const down = fireEvent.mouseDown(tab, { button: 1 })
    expect(down).toBe(false) // default prevented → no autoscroll
    fireEvent(tab, new MouseEvent('auxclick', { bubbles: true, cancelable: true, button: 1 }))
    expect(onCloseTerminal).toHaveBeenCalledTimes(1)
    expect(onCloseTerminal).toHaveBeenCalledWith('t2')
    expect(onFocus).not.toHaveBeenCalled()
  })

  test('left and right clicks do not close', () => {
    const { onCloseTerminal, onFocus } = renderBar()
    const tab = thumbnailOf('Shell 1')
    expect(fireEvent.mouseDown(tab, { button: 0 })).toBe(true)
    fireEvent.click(tab)
    fireEvent(tab, new MouseEvent('auxclick', { bubbles: true, cancelable: true, button: 2 }))
    fireEvent.contextMenu(tab)
    expect(onFocus).toHaveBeenCalledWith('t1')
    expect(onCloseTerminal).not.toHaveBeenCalled()
  })

  test('without onCloseTerminal the middle button is left alone', () => {
    renderBar(false)
    expect(fireEvent.mouseDown(thumbnailOf('Shell 1'), { button: 1 })).toBe(true)
  })

  test('WorkspaceView closes middle-clicked tabs through handleCloseTerminal (same confirm as ✕)', () => {
    const src = readFileSync(resolve(__dirname, '..', 'WorkspaceView.tsx'), 'utf8')
    expect(src).toContain('onCloseTerminal={handleCloseTerminal}')
  })
})

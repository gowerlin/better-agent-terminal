// Closing all terminals must leave a usable empty workspace without exposing
// the active tab retained inside another, hidden workspace.

import { test, expect, type Page } from '@playwright/test'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { closeIsolated, launchIsolated, testLogger, type IsolatedInstance } from './fixtures/electron-isolation'

// The renderer bridge is untyped from the test's point of view.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type AnyApi = any

const log = testLogger('t0531-terminal-focus')
const WS_ID = 'e2e-t0531-workspace'
const AGENT_ID = 'e2e-t0531-agent'
const SHELL_ID = 'e2e-t0531-shell'

async function saveSeed(page: Page, folder: string): Promise<void> {
  const seed = {
    workspaces: [{ id: WS_ID, name: 'T0531 Focus', folderPath: folder, createdAt: Date.now() }],
    activeWorkspaceId: WS_ID,
    activeGroup: null,
    terminals: [
      { id: AGENT_ID, workspaceId: WS_ID, type: 'terminal', agentPreset: 'codex-agent', title: 'Default Agent', cwd: folder },
      { id: SHELL_ID, workspaceId: WS_ID, type: 'terminal', agentPreset: 'none', title: 'Shell', cwd: folder },
    ],
    activeTerminalId: null,
  }
  expect(await page.evaluate(async data => (window as AnyApi).electronAPI.workspace.save(data), JSON.stringify(seed))).toBe(true)
}

test('focus returns to the visible Agent after closing the last shell terminal', async () => {
  test.setTimeout(120_000)
  let inst: IsolatedInstance | undefined
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), 't0531-'))
  try {
    inst = await launchIsolated('t0531-terminal-focus', log)
    const { win } = inst
    await saveSeed(win, folder)
    await win.reload()
    await win.waitForLoadState('domcontentloaded')

    const view = win.locator('.workspace-container.active')
    await expect(view.locator('.terminal-wrapper')).toHaveCount(2, { timeout: 30_000 })
    const agentInput = view.locator('textarea.claude-input')
    await expect(agentInput).toBeVisible({ timeout: 30_000 })

    // Close the active shell, matching the normal UI flow; the Agent becomes
    // the visible panel as the last shell disappears.
    await view.locator('.thumbnail', { hasText: 'Shell' }).click()
    await expect(view.locator('.terminal-wrapper.active')).toContainText('Shell')
    await view.locator('.terminal-wrapper', { hasText: 'Shell' }).locator('button.action-btn.danger', { hasText: '×' }).last().click()
    await expect(view.locator('.terminal-wrapper')).toHaveCount(1, { timeout: 15_000 })
    await expect(view.locator('.terminal-wrapper.active')).toContainText('Default Agent')

    await expect(agentInput).toBeFocused()
    await agentInput.fill('focus restored')
    await expect(agentInput).toHaveValue('focus restored')

    // Clear the remaining Agent too, including its close confirmation.
    await view.locator('.terminal-wrapper.active button.action-btn.danger', { hasText: '×' }).click()
    await win.locator('.dialog-overlay .dialog-btn.confirm').click()
    await expect(view.locator('.terminal-wrapper')).toHaveCount(0)
    await expect(view.locator('.terminals-empty-state')).toBeVisible()
    await expect(view.locator('textarea.claude-input')).toHaveCount(0)
    await view.locator('.terminals-empty-state button').click()
    await expect(view.locator('.terminal-wrapper')).toHaveCount(1)
    await expect(view.locator('.xterm-helper-textarea')).toBeFocused()
  } finally {
    await closeIsolated(inst, log)
    fs.rmSync(folder, { recursive: true, force: true })
  }
})

test('clearing a workspace hides the other workspace and permits a new working shell', async () => {
  test.setTimeout(120_000)
  let inst: IsolatedInstance | undefined
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'empty-workspace-'))
  const otherId = 'e2e-other-workspace'
  const otherTitle = 'Other workspace Agent'
  try {
    inst = await launchIsolated('empty-workspace', log)
    const { win } = inst
    await expect.poll(async () => win.evaluate(async () => (window as AnyApi).electronAPI.workspace.load())).not.toBeNull()
    const seed = {
      workspaces: [
        { id: WS_ID, name: 'Clear this workspace', folderPath: folder, createdAt: Date.now() },
        { id: otherId, name: 'Keep this workspace', folderPath: folder, createdAt: Date.now() },
      ],
      activeWorkspaceId: WS_ID,
      activeGroup: null,
      terminals: [
        { id: SHELL_ID, workspaceId: WS_ID, type: 'terminal', title: 'First shell', cwd: folder },
        { id: 'e2e-second-shell', workspaceId: WS_ID, type: 'terminal', title: 'Last shell', cwd: folder },
        { id: AGENT_ID, workspaceId: otherId, type: 'terminal', agentPreset: 'codex-agent', title: otherTitle, cwd: folder },
      ],
      activeTerminalId: null,
    }
    expect(await win.evaluate(async data => (window as AnyApi).electronAPI.workspace.save(data), JSON.stringify(seed))).toBe(true)
    await win.reload()
    const activeView = win.locator('.workspace-container.active')
    await expect(activeView.locator('.terminal-wrapper')).toHaveCount(2)

    // Both views must be mounted: otherwise hidden descendants cannot leak.
    await win.locator('.workspace-item', { hasText: 'Keep this workspace' }).click()
    await expect(activeView.locator('textarea.claude-input')).toBeVisible()
    await activeView.locator('textarea.claude-input').fill('preserved draft')
    await win.locator('.workspace-item', { hasText: 'Clear this workspace' }).click()
    for (const remaining of [1, 0]) {
      await activeView.locator('.terminal-wrapper.active button.action-btn.danger', { hasText: '×' }).click()
      await expect(activeView.locator('.terminal-wrapper')).toHaveCount(remaining)
    }
    await expect(win.locator('.workspace-item.active')).toContainText('Clear this workspace')
    const hiddenAgent = win.locator('.workspace-container.hidden .main-panel-title', { hasText: otherTitle })
    await expect(hiddenAgent).toHaveCount(1)
    await expect(hiddenAgent).toBeHidden()
    await expect(win.locator('.workspace-container.hidden textarea.claude-input')).toBeHidden()
    await expect(activeView.locator('.terminals-empty-state')).toBeVisible()
    log('after closing every terminal, the other workspace remains mounted but invisible')

    // The existing add menu must create a usable PTY in the empty workspace.
    await activeView.locator('.thumbnail-add-btn').click()
    await win.locator('.thumbnail-add-menu-item.has-submenu').first().click()
    await expect(activeView.locator('.terminal-wrapper')).toHaveCount(1)
    const input = activeView.locator('.xterm-helper-textarea')
    await expect(input).toBeFocused()
    await win.evaluate(() => {
      const probe = window as AnyApi
      probe.__emptyWorkspaceOutput = ''
      probe.__emptyWorkspaceUnsubscribe = probe.electronAPI.pty.onOutput((_id: string, data: string) => {
        probe.__emptyWorkspaceOutput += data
      })
    })
    await win.keyboard.type('echo BAT_EMPTY_WORKSPACE_OK')
    await win.keyboard.press('Enter')
    await expect.poll(async () => win.evaluate(() => (window as AnyApi).__emptyWorkspaceOutput)).toContain('BAT_EMPTY_WORKSPACE_OK')
    await win.evaluate(() => (window as AnyApi).__emptyWorkspaceUnsubscribe())
    await expect.poll(async () => win.evaluate(async () => {
      const entry = JSON.parse(await (window as AnyApi).electronAPI.workspace.load())
      return entry.terminals.filter((terminal: { workspaceId: string }) => terminal.workspaceId === 'e2e-t0531-workspace').length
    })).toBe(1)

    await win.locator('.workspace-item', { hasText: 'Keep this workspace' }).click()
    await expect(activeView.locator('.main-panel-title')).toContainText(otherTitle)
    await expect(activeView.locator('textarea.claude-input')).toHaveValue('preserved draft')
    log('new shell accepts keyboard input; switching back preserves the other Agent draft')
  } finally {
    await closeIsolated(inst, log)
    fs.rmSync(folder, { recursive: true, force: true })
  }
})

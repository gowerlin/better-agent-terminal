/**
 * PLAN-078 W4 / T1155: the workspace's default credit mode in the renderer.
 *   - "+" → 「終端 ▸」 with the default: the parent item opens the API tab (never a plain one instead); the submenu
 *     lists "Terminal (API credit)" first, tagged as the default (disabled with the reason when it cannot be used),
 *     then an explicit "Terminal (regular / subscription)";
 *   - without the default: the menu is as in W2 (parent = plain terminal, API item last, no extra item);
 *   - Workspace Settings: the checkbox (saved through the store by default; read-only in a detached window);
 *   - the three locales have the same workspaceCreditDefault keys.
 */
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import i18n from '../../i18n'
import en from '../../locales/en.json'
import zhTW from '../../locales/zh-TW.json'
import zhCN from '../../locales/zh-CN.json'
import { ThumbnailBar } from '../ThumbnailBar'
import { WorkspaceEnvDialog } from '../WorkspaceEnvDialog'
import { workspaceStore } from '../../stores/workspace-store'
import type { Workspace } from '../../types'

beforeAll(async () => {
  vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} })
  await i18n.changeLanguage('en')
})

afterAll(async () => {
  vi.unstubAllGlobals()
  await i18n.changeLanguage('en')
})

beforeEach(() => {
  ;(window as unknown as { electronAPI: unknown }).electronAPI = {
    debug: { log: vi.fn() },
    settings: { save: vi.fn(async () => true) },
    workspace: { save: vi.fn(async () => true) },
  }
})

function openMenu(props: Partial<Parameters<typeof ThumbnailBar>[0]>) {
  render(
    <ThumbnailBar terminals={[]} focusedTerminalId={null} onFocus={() => {}} onAddTerminal={() => {}} showAddButton={true} {...props} />,
  )
  fireEvent.click(screen.getByTitle(en.terminal.addTerminalOrAgent))
  return document.querySelector('[data-add-menu="terminal"]') as HTMLElement
}

const apiItem = () => document.querySelector('[data-add-menu="api-credit-terminal"]') as HTMLElement | null
const plainItem = () => document.querySelector('[data-add-menu="plain-terminal"]') as HTMLElement | null

describe('"+" menu with the workspace default API (T1155)', () => {
  it('parent item → the API tab; submenu: API first (tagged default), then the explicit plain item', () => {
    const onAdd = vi.fn()
    const onAddTerminal = vi.fn()
    const parent = openMenu({ onAddTerminal, onAddTerminalWithShell: () => {}, apiCreditTerminal: { onAdd, isDefault: true } })
    expect(parent.querySelector('.api-credit-badge')?.textContent).toBe('API')
    fireEvent.mouseEnter(parent)
    const submenu = parent.querySelector('.thumbnail-add-submenu') as HTMLElement
    expect(submenu.firstElementChild).toBe(apiItem())
    expect(apiItem()!.nextElementSibling).toBe(plainItem())
    expect(apiItem()!.textContent).toContain(en.workspaceCreditDefault.defaultTag)
    expect(plainItem()!.textContent).toContain(en.workspaceCreditDefault.plainItem)

    fireEvent.click(plainItem()!)
    expect(onAddTerminal).toHaveBeenCalledTimes(1)
    expect(onAdd).not.toHaveBeenCalled()
  })

  it('parent click opens the API tab, not a plain one', () => {
    const onAdd = vi.fn()
    const onAddTerminal = vi.fn()
    const parent = openMenu({ onAddTerminal, apiCreditTerminal: { onAdd, isDefault: true } })
    fireEvent.click(parent)
    expect(onAdd).toHaveBeenCalledTimes(1)
    expect(onAddTerminal).not.toHaveBeenCalled()
  })

  it('API unavailable: no silent fallback — the parent still asks for the API tab (whose check toasts the reason), the API item is disabled with the reason', () => {
    const onAdd = vi.fn()
    const onAddTerminal = vi.fn()
    const parent = openMenu({ onAddTerminal, apiCreditTerminal: { onAdd, isDefault: true, disabledReason: en.apiCreditTab.disabledNoKey } })
    fireEvent.mouseEnter(parent)
    const item = apiItem()!
    expect(item.getAttribute('aria-disabled')).toBe('true')
    expect(item.textContent).toContain(en.apiCreditTab.disabledNoKey)
    expect(item.textContent).toContain(en.workspaceCreditDefault.defaultTag)
    fireEvent.click(item)
    expect(onAdd).not.toHaveBeenCalled()
    expect(onAddTerminal).not.toHaveBeenCalled()

    fireEvent.click(parent)
    expect(onAdd).toHaveBeenCalledTimes(1)
    expect(onAddTerminal).not.toHaveBeenCalled()
  })

  it('without the default (another workspace): as in W2 — parent = plain, API last, no plain item, no tag', () => {
    const onAdd = vi.fn()
    const onAddTerminal = vi.fn()
    const parent = openMenu({ onAddTerminal, onAddTerminalWithShell: () => {}, apiCreditTerminal: { onAdd } })
    expect(parent.querySelector('.api-credit-badge')).toBeNull()
    fireEvent.mouseEnter(parent)
    expect(plainItem()).toBeNull()
    expect(apiItem()!.parentElement?.lastElementChild).toBe(apiItem())
    expect(apiItem()!.textContent).not.toContain(en.workspaceCreditDefault.defaultTag)
    fireEvent.click(parent)
    expect(onAddTerminal).toHaveBeenCalledTimes(1)
    expect(onAdd).not.toHaveBeenCalled()
  })
})

function renderDialog(workspace: Partial<Workspace>, props: Partial<Parameters<typeof WorkspaceEnvDialog>[0]> = {}) {
  render(
    <WorkspaceEnvDialog
      workspace={{ id: 'ws', name: 'WS', folderPath: '/ws', createdAt: 0, ...workspace }}
      onAdd={vi.fn()}
      onRemove={vi.fn()}
      onUpdate={vi.fn()}
      onClose={vi.fn()}
      {...props}
    />,
  )
  return screen.getByTestId('workspace-default-credit-mode') as HTMLInputElement
}

describe('Workspace Settings: default credit mode (T1155)', () => {
  it('shows the flag; toggling calls back with api / undefined; the hint says what it affects', () => {
    const onSetDefaultCreditMode = vi.fn()
    const box = renderDialog({}, { onSetDefaultCreditMode })
    expect(box.checked).toBe(false)
    expect(screen.getByTestId('workspace-settings-credit-mode').textContent).toContain(en.workspaceCreditDefault.hint)
    fireEvent.click(box)
    expect(onSetDefaultCreditMode).toHaveBeenLastCalledWith('api')
  })

  it('checked when the workspace has the default; unchecking clears it', () => {
    const onSetDefaultCreditMode = vi.fn()
    const box = renderDialog({ defaultCreditMode: 'api' }, { onSetDefaultCreditMode })
    expect(box.checked).toBe(true)
    fireEvent.click(box)
    expect(onSetDefaultCreditMode).toHaveBeenLastCalledWith(undefined)
  })

  it('without a callback it saves through the store (setWorkspaceDefaultCreditMode)', () => {
    const spy = vi.spyOn(workspaceStore, 'setWorkspaceDefaultCreditMode').mockImplementation(() => {})
    const box = renderDialog({ id: 'ws-1' })
    fireEvent.click(box)
    expect(spy).toHaveBeenCalledWith('ws-1', 'api')
    spy.mockRestore()
  })

  it('detached window (readOnly): disabled, nothing is written', () => {
    const spy = vi.spyOn(workspaceStore, 'setWorkspaceDefaultCreditMode').mockImplementation(() => {})
    const onSetDefaultCreditMode = vi.fn()
    const box = renderDialog({ defaultCreditMode: 'api' }, { readOnly: true, onSetDefaultCreditMode })
    expect(box.disabled).toBe(true)
    expect(box.checked).toBe(true)
    fireEvent.click(box)
    expect(onSetDefaultCreditMode).not.toHaveBeenCalled()
    expect(spy).not.toHaveBeenCalled()
    spy.mockRestore()
  })
})

describe('locales', () => {
  it('workspaceCreditDefault has the same keys in en / zh-TW / zh-CN', () => {
    const keys = (o: Record<string, unknown>) => Object.keys(o).sort()
    expect(keys(zhTW.workspaceCreditDefault)).toEqual(keys(en.workspaceCreditDefault))
    expect(keys(zhCN.workspaceCreditDefault)).toEqual(keys(en.workspaceCreditDefault))
  })
})

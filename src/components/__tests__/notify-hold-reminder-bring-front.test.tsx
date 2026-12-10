/**
 * T1112 (D858): Settings → Notifications「bring the BAT window to the front when the draft reminder is clicked」.
 *  - absent = on (T1107); only `false` turns it off; the setter saves
 *  - `reminderWindowFront`: on → T1107's IPC; off → only `focus()`, `front=disabled`, the IPC never called
 *  - the reminder's click (TerminalPanel, rendered) reads the setting at click time; both ways it still
 *    switches to the Tower's workspace / tab and opens「📨 待送」
 *  - the Settings checkbox writes the setting; three locales have the strings
 */
import * as fs from 'node:fs'
import * as path from 'node:path'
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import i18n from '../../i18n'
import en from '../../locales/en.json'
import zhTW from '../../locales/zh-TW.json'
import zhCN from '../../locales/zh-CN.json'
import { settingsStore } from '../../stores/settings-store'
import { workspaceStore } from '../../stores/workspace-store'
import { isNotifyHoldReminderBringToFront, reminderWindowFront } from '../../lib/profile-window-front'
import { OPEN_NOTIFY_HOLD_LIST_EVENT } from '../../lib/notify-hold-reminder'
import { NotifyHoldReminderBringToFrontField } from '../SettingsPanel'
import type { NotifyHoldReminderEvent } from '../../types/notify-hold'

const { deepStub } = vi.hoisted(() => {
  const deepStub = (): unknown => new Proxy(function () {}, {
    get(_target, prop) {
      if (prop === 'then') return undefined
      if (prop === Symbol.toPrimitive) return () => 0
      return deepStub()
    },
    apply: () => deepStub(),
    construct: () => deepStub() as object,
  })
  return { deepStub }
})

vi.mock('@xterm/xterm', () => ({
  Terminal: class {
    constructor() {
      const stub = deepStub() as Record<string | symbol, unknown>
      return new Proxy({}, {
        get(_target, prop) {
          if (prop === 'cols') return 80
          if (prop === 'rows') return 24
          return stub[prop]
        },
        set: () => true,
      })
    }
  },
}))
const stubClass = () => class { constructor() { return deepStub() as object } }
vi.mock('@xterm/addon-fit', () => ({ FitAddon: class { activate() {} dispose() {} fit() {} } }))
vi.mock('@xterm/addon-web-links', () => ({ WebLinksAddon: stubClass() }))
vi.mock('@xterm/addon-unicode11', () => ({ Unicode11Addon: stubClass() }))
vi.mock('@xterm/addon-canvas', () => ({ CanvasAddon: stubClass() }))
vi.mock('../../utils/terminal-decoration-manager', () => ({ TerminalDecorationManager: stubClass() }))

/** Every namespace / method resolves; `on*` subscriptions return an unsubscribe. */
function permissiveApi(overrides: Record<string, Record<string, unknown>>): unknown {
  const leaf = (name: string) => vi.fn((..._args: unknown[]) => (name.startsWith('on') ? () => {} : Promise.resolve(undefined)))
  const namespace = (ns: string) => {
    const cache: Record<string, unknown> = { ...(overrides[ns] ?? {}) }
    return new Proxy(cache, {
      get(target, prop) {
        if (typeof prop !== 'string' || prop === 'then') return undefined
        if (!(prop in target)) target[prop] = leaf(prop)
        return target[prop]
      },
    })
  }
  const namespaces: Record<string, unknown> = { platform: 'win32' }
  return new Proxy(namespaces, {
    get(target, prop) {
      if (typeof prop !== 'string' || prop === 'then') return undefined
      if (!(prop in target)) target[prop] = namespace(prop)
      return target[prop]
    },
  })
}

let save: ReturnType<typeof vi.spyOn>

beforeAll(async () => {
  vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} })
  vi.stubGlobal('MutationObserver', class { observe() {} disconnect() {} takeRecords() { return [] } })
  await i18n.changeLanguage('en')
})
beforeEach(() => {
  save = vi.spyOn(settingsStore, 'save').mockResolvedValue(undefined as never)
})
afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
  // back to absent (= on) for the next test
  const s = settingsStore.getSettings() as { notifyHoldReminderBringToFront?: boolean }
  delete s.notifyHoldReminderBringToFront
})

describe('the setting (absent = on)', () => {
  it('isNotifyHoldReminderBringToFront: only an explicit false is off', () => {
    expect(isNotifyHoldReminderBringToFront(undefined)).toBe(true)
    expect(isNotifyHoldReminderBringToFront(null)).toBe(true)
    expect(isNotifyHoldReminderBringToFront({})).toBe(true)
    expect(isNotifyHoldReminderBringToFront({ notifyHoldReminderBringToFront: true })).toBe(true)
    expect(isNotifyHoldReminderBringToFront({ notifyHoldReminderBringToFront: false })).toBe(false)
  })

  it('settings-store: not set by default (= on); the setter writes and saves', () => {
    expect(settingsStore.getSettings().notifyHoldReminderBringToFront).toBeUndefined()
    expect(isNotifyHoldReminderBringToFront(settingsStore.getSettings())).toBe(true)
    settingsStore.setNotifyHoldReminderBringToFront(false)
    expect(settingsStore.getSettings().notifyHoldReminderBringToFront).toBe(false)
    expect(isNotifyHoldReminderBringToFront(settingsStore.getSettings())).toBe(false)
    settingsStore.setNotifyHoldReminderBringToFront(true)
    expect(settingsStore.getSettings().notifyHoldReminderBringToFront).toBe(true)
    expect(save).toHaveBeenCalledTimes(2)
  })
})

describe('reminderWindowFront', () => {
  it('on → T1107: main is asked, its answer returned, no focus()', async () => {
    const bring = vi.fn(async () => 'restored')
    const focus = vi.fn()
    await expect(reminderWindowFront(true, bring, focus)).resolves.toBe('restored')
    expect(bring).toHaveBeenCalledTimes(1)
    expect(focus).not.toHaveBeenCalled()
  })

  it('on with T1107 fallbacks unchanged (no IPC → focus())', async () => {
    const focus = vi.fn()
    await expect(reminderWindowFront(true, undefined, focus)).resolves.toBe('fallback-no-ipc')
    expect(focus).toHaveBeenCalledTimes(1)
  })

  it('off → only focus(), the IPC never called, `disabled`', async () => {
    const bring = vi.fn(async () => 'focused')
    const focus = vi.fn()
    await expect(reminderWindowFront(false, bring, focus)).resolves.toBe('disabled')
    expect(bring).not.toHaveBeenCalled()
    expect(focus).toHaveBeenCalledTimes(1)
  })

  it('off and focus() throws → still `disabled` (the click\'s other steps run)', async () => {
    await expect(reminderWindowFront(false, undefined, () => { throw new Error('x') })).resolves.toBe('disabled')
  })
})

describe('the reminder click in TerminalPanel (rendered)', () => {
  let reminder: ((info: NotifyHoldReminderEvent) => void) | undefined
  let notifications: Array<{ title: string; onclick: (() => void) | null }>
  let bringSelfToFront: ReturnType<typeof vi.fn>
  let log: ReturnType<typeof vi.fn>

  async function mountWithReminder() {
    reminder = undefined
    notifications = []
    bringSelfToFront = vi.fn(async () => 'restored')
    log = vi.fn()
    vi.stubGlobal('Notification', class {
      onclick: (() => void) | null = null
      constructor(public title: string) { notifications.push(this) }
    })
    ;(window as unknown as { electronAPI: unknown }).electronAPI = permissiveApi({
      pty: {
        getBuffer: vi.fn(async () => null),
        onNotifyHoldReminder: vi.fn((cb: (info: NotifyHoldReminderEvent) => void) => { reminder = cb; return () => { reminder = undefined } }),
      },
      app: { bringSelfToFront },
      debug: { log, isDebugMode: false },
    })
    vi.spyOn(workspaceStore, 'save').mockResolvedValue(undefined as never)
    const towerWs = workspaceStore.addWorkspace('tower-ws', '/tower')
    const tab = workspaceStore.addTerminal(towerWs.id)
    const otherWs = workspaceStore.addWorkspace('other-ws', '/other')
    workspaceStore.setActiveWorkspace(otherWs.id)
    const { TerminalPanel } = await import('../TerminalPanel')
    render(<TerminalPanel terminalId={tab.id} isActive={false} />)
    await waitFor(() => expect(reminder).toBeTypeOf('function'))
    const opened: unknown[] = []
    const onOpen = (e: Event) => opened.push((e as CustomEvent).detail)
    window.addEventListener(OPEN_NOTIFY_HOLD_LIST_EVENT, onOpen)
    return { towerWs, tab, opened, stop: () => window.removeEventListener(OPEN_NOTIFY_HOLD_LIST_EVENT, onOpen) }
  }

  async function clickReminder(terminalId: string) {
    act(() => reminder!({ terminalId, count: 1 } as NotifyHoldReminderEvent))
    expect(notifications).toHaveLength(1)
    const focus = vi.spyOn(window, 'focus').mockImplementation(() => undefined)
    await act(async () => { notifications[0].onclick!() })
    return focus
  }

  const clickLog = () => log.mock.calls.map(c => String(c[0])).filter(l => l.startsWith('[notify-hold] reminder clicked'))

  it('setting absent (default on) → main brings the window to the front (T1107); tab switched, 待送 opened', async () => {
    const { towerWs, tab, opened, stop } = await mountWithReminder()
    const focus = await clickReminder(tab.id)
    await waitFor(() => expect(clickLog()).toEqual([`[notify-hold] reminder clicked terminal=${tab.id} front=restored`]))
    expect(bringSelfToFront).toHaveBeenCalledTimes(1)
    expect(focus).not.toHaveBeenCalled()
    expect(workspaceStore.getState().activeWorkspaceId).toBe(towerWs.id)
    expect(workspaceStore.getState().focusedTerminalId).toBe(tab.id)
    await waitFor(() => expect(opened).toEqual([{ terminalId: tab.id }]))
    stop()
  })

  it('off (read at click time, after the notification was shown) → only window.focus(), front=disabled; tab switched, 待送 opened', async () => {
    const { towerWs, tab, opened, stop } = await mountWithReminder()
    act(() => reminder!({ terminalId: tab.id, count: 2 } as NotifyHoldReminderEvent))
    // turned off after the reminder was shown: the click still sees it
    settingsStore.setNotifyHoldReminderBringToFront(false)
    const focus = vi.spyOn(window, 'focus').mockImplementation(() => undefined)
    await act(async () => { notifications[0].onclick!() })
    await waitFor(() => expect(clickLog()).toEqual([`[notify-hold] reminder clicked terminal=${tab.id} front=disabled`]))
    expect(bringSelfToFront).not.toHaveBeenCalled()
    expect(focus).toHaveBeenCalledTimes(1)
    expect(workspaceStore.getState().activeWorkspaceId).toBe(towerWs.id)
    expect(workspaceStore.getState().focusedTerminalId).toBe(tab.id)
    await waitFor(() => expect(opened).toEqual([{ terminalId: tab.id }]))
    stop()
  })
})

describe('Settings checkbox', () => {
  it('absent → checked; unchecking writes false, checking writes true', () => {
    const view = render(<NotifyHoldReminderBringToFrontField value={undefined} />)
    const box = screen.getByLabelText(en.settings.notifyHoldReminderBringToFront) as HTMLInputElement
    expect(box.checked).toBe(true)
    fireEvent.click(box)
    expect(settingsStore.getSettings().notifyHoldReminderBringToFront).toBe(false)
    view.rerender(<NotifyHoldReminderBringToFrontField value={false} />)
    expect((screen.getByLabelText(en.settings.notifyHoldReminderBringToFront) as HTMLInputElement).checked).toBe(false)
    fireEvent.click(screen.getByLabelText(en.settings.notifyHoldReminderBringToFront))
    expect(settingsStore.getSettings().notifyHoldReminderBringToFront).toBe(true)
    expect(save).toHaveBeenCalledTimes(2)
  })

  it('three locales have the strings; SettingsPanel shows it in Notifications, before the Worker / Tower alerts', () => {
    for (const locale of [en, zhTW, zhCN]) {
      for (const key of ['notifyHoldReminderBringToFront', 'notifyHoldReminderBringToFrontHint'] as const) {
        expect(typeof locale.settings[key], key).toBe('string')
        expect(locale.settings[key].length, key).toBeGreaterThan(0)
      }
    }
    const source = fs.readFileSync(path.resolve(__dirname, '..', 'SettingsPanel.tsx'), 'utf8')
    const field = source.indexOf('<NotifyHoldReminderBringToFrontField value={settings.notifyHoldReminderBringToFront} />')
    expect(field).toBeGreaterThan(source.indexOf("t('settings.notifyOnlyBackgroundHint')"))
    expect(field).toBeLessThan(source.indexOf('<WorkerAlertsSection settings={settings} />'))
  })
})

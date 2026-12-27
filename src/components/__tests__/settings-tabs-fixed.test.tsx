import * as fs from 'node:fs'
import * as path from 'node:path'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import i18n from '../../i18n'
import en from '../../locales/en.json'
import { SettingsPanel } from '../SettingsPanel'

function permissiveApi(overrides: Record<string, Record<string, unknown>>): Record<string, unknown> {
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
  const namespaces: Record<string, unknown> = {}
  return new Proxy(namespaces, {
    get(target, prop) {
      if (typeof prop !== 'string' || prop === 'then') return undefined
      if (!(prop in target)) target[prop] = namespace(prop)
      return target[prop]
    },
  })
}

let originalApi: unknown

beforeAll(async () => {
  vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} })
  vi.stubGlobal('IntersectionObserver', class { observe() {} unobserve() {} disconnect() {} takeRecords() { return [] } })
  Element.prototype.scrollIntoView = vi.fn()
  await i18n.changeLanguage('en')
  if (!('fonts' in document)) {
    Object.defineProperty(document, 'fonts', { configurable: true, value: { ready: Promise.resolve(), check: () => false } })
  }
})

afterAll(() => {
  vi.unstubAllGlobals()
})

beforeEach(() => {
  originalApi = (window as unknown as { electronAPI?: unknown }).electronAPI
  const api = permissiveApi({
    debug: { log: vi.fn(), isDebugMode: false },
    settings: { save: vi.fn(async () => true), getLoggingInfo: vi.fn(async () => null), cleanupLogs: vi.fn() },
    agent: { listCustomClis: vi.fn(async () => []) },
    remote: {
      serverStatus: vi.fn(async () => ({ running: false, port: null, clients: [] })),
      clientStatus: vi.fn(async () => ({ connected: false, info: null })),
      listProfiles: vi.fn(async () => ({ profiles: [], activeProfileIds: [] })),
      profileConnectionStates: vi.fn(async () => []),
      onProfileConnectionsChanged: vi.fn(() => () => {}),
    },
    app: { getWindowProfile: vi.fn(async () => 'default') },
    claude: { getStatuslineExtras: vi.fn(async () => ({})) },
  })
  api.platform = 'win32'
  ;(window as unknown as { electronAPI: unknown }).electronAPI = api
})

afterEach(() => {
  cleanup()
  ;(window as unknown as { electronAPI?: unknown }).electronAPI = originalApi
})

describe('SettingsPanel fixed tab bar', () => {
  it('renders .settings-tabs outside the scrollable .settings-content', async () => {
    const { container } = render(<SettingsPanel onClose={vi.fn()} />)
    await screen.findByRole('heading', { name: en.settings.title })

    const panel = container.querySelector('.settings-panel')
    const header = container.querySelector('.settings-header')
    const tabs = container.querySelector('.settings-tabs[role="tablist"]')
    const content = container.querySelector('.settings-content')

    expect(panel).toBeTruthy()
    expect(header).toBeTruthy()
    expect(tabs).toBeTruthy()
    expect(content).toBeTruthy()

    expect(tabs!.parentElement).toBe(panel)
    expect(content!.contains(tabs)).toBe(false)
    expect(header!.nextElementSibling).toBe(tabs)
    expect(tabs!.nextElementSibling).toBe(content)
  })

  it('resets .settings-content scrollTop to 0 when switching tabs', async () => {
    const { container } = render(<SettingsPanel onClose={vi.fn()} />)
    await screen.findByRole('heading', { name: en.settings.title })

    const content = container.querySelector('.settings-content') as HTMLDivElement
    content.scrollTop = 240
    expect(content.scrollTop).toBe(240)

    fireEvent.click(screen.getByRole('tab', { name: en.settings.tab.appearance }))
    await screen.findByRole('heading', { name: en.settings.appearance })
    expect(content.scrollTop).toBe(0)
  })

  it('keeps .settings-tabs pinned and .settings-content scrollable in CSS', () => {
    const css = fs.readFileSync(path.resolve(__dirname, '../../styles/settings.css'), 'utf8')
    const tabsRule = css.match(/\.settings-tabs\s*\{[^}]*\}/)?.[0] ?? ''
    const contentRule = css.match(/\.settings-content\s*\{[^}]*\}/)?.[0] ?? ''

    expect(tabsRule).toMatch(/flex-shrink:\s*0/)
    expect(contentRule).toMatch(/overflow-y:\s*auto/)
    expect(contentRule).toMatch(/min-height:\s*0/)
  })

  it('lets .settings-tabs scroll horizontally in a narrow window (T1184)', () => {
    const css = fs.readFileSync(path.resolve(__dirname, '../../styles/settings.css'), 'utf8')
    const tabsRule = css.match(/\.settings-tabs\s*\{[^}]*\}/)?.[0] ?? ''
    const buttonRule = css.match(/\.settings-tabs button\s*\{[^}]*\}/)?.[0] ?? ''

    expect(tabsRule).toMatch(/overflow-x:\s*auto/)
    expect(buttonRule).toMatch(/white-space:\s*nowrap/)
    // overflow clips at the padding box, so the button must not reach past it with a negative margin
    expect(buttonRule).not.toMatch(/margin-bottom:\s*-/)
  })
})

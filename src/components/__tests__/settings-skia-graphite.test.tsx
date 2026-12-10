/**
 * T1098 / BUG-269: Settings → Advanced "Disable Skia Graphite (macOS)" (`disableSkiaGraphite`).
 *  - shown only in a local window on macOS (main.ts reads the local settings.json at startup);
 *    Windows / Linux and remote profile windows (whose settings.json is the remote host's) never show it
 *  - off unless the setting is true; checking saves `disableSkiaGraphite: true`
 *  - three locales have the strings
 */
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, test, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import i18n from '../../i18n'
import en from '../../locales/en.json'
import zhTW from '../../locales/zh-TW.json'
import zhCN from '../../locales/zh-CN.json'
import { settingsStore } from '../../stores/settings-store'
import { SettingsPanel } from '../SettingsPanel'

/** Permissive electronAPI stand-in (same shape as dialog-escape.test.tsx). */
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
let save: ReturnType<typeof vi.fn>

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

function installApi(platform: string): void {
  save = vi.fn(async () => true)
  const api = permissiveApi({
    debug: { log: vi.fn(), isDebugMode: false },
    settings: { save, getLoggingInfo: vi.fn(async () => null), cleanupLogs: vi.fn() },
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
  api.platform = platform
  ;(window as unknown as { electronAPI: unknown }).electronAPI = api
}

beforeEach(() => {
  originalApi = (window as unknown as { electronAPI?: unknown }).electronAPI
  installApi('darwin')
})

afterEach(() => {
  cleanup()
  ;(window as unknown as { electronAPI?: unknown }).electronAPI = originalApi
})

async function openAdvanced(platform: string, targetOS?: string | null): Promise<void> {
  installApi(platform)
  render(<SettingsPanel onClose={vi.fn()} targetOS={targetOS} />)
  await screen.findByRole('heading', { name: en.settings.title })
  fireEvent.click(screen.getByRole('tab', { name: en.settings.tab.advanced }))
  await screen.findByRole('heading', { name: en.settings.batMcpTitle })
}

describe('Settings: Disable Skia Graphite (T1098)', () => {
  test.each([undefined, null])('local macOS window (targetOS %s) shows it, unchecked by default', async (targetOS) => {
    settingsStore.setDisableSkiaGraphite(false)
    await openAdvanced('darwin', targetOS)
    expect(screen.getByRole('heading', { name: en.settings.skiaGraphiteTitle })).toBeTruthy()
    const box = screen.getByRole('checkbox', { name: en.settings.disableSkiaGraphite }) as HTMLInputElement
    expect(box.checked).toBe(false)
  })

  test.each(['win32', 'linux'])('local %s window does not show it', async (platform) => {
    await openAdvanced(platform, undefined)
    expect(screen.queryByRole('heading', { name: en.settings.skiaGraphiteTitle })).toBeNull()
    expect(screen.queryByRole('checkbox', { name: en.settings.disableSkiaGraphite })).toBeNull()
  })

  test.each(['ssh-darwin', 'wsl-linux', 'ssh-linux'])('remote %s window on macOS does not show it', async (targetOS) => {
    await openAdvanced('darwin', targetOS)
    expect(screen.queryByRole('heading', { name: en.settings.skiaGraphiteTitle })).toBeNull()
  })

  test('checking saves disableSkiaGraphite: true; unchecking saves false', async () => {
    settingsStore.setDisableSkiaGraphite(false)
    await openAdvanced('darwin', undefined)
    save.mockClear()
    const box = screen.getByRole('checkbox', { name: en.settings.disableSkiaGraphite }) as HTMLInputElement
    fireEvent.click(box)
    expect(settingsStore.getSettings().disableSkiaGraphite).toBe(true)
    expect(box.checked).toBe(true)
    expect(JSON.parse(String(save.mock.calls.at(-1)?.[0])).disableSkiaGraphite).toBe(true)
    fireEvent.click(box)
    expect(settingsStore.getSettings().disableSkiaGraphite).toBe(false)
    expect(JSON.parse(String(save.mock.calls.at(-1)?.[0])).disableSkiaGraphite).toBe(false)
  })

  test('three locales have the strings', () => {
    for (const locale of [en, zhTW, zhCN]) {
      const s = locale.settings as unknown as Record<string, unknown>
      for (const key of ['skiaGraphiteTitle', 'disableSkiaGraphite', 'disableSkiaGraphiteHint']) {
        expect(typeof s[key]).toBe('string')
        expect((s[key] as string).length).toBeGreaterThan(0)
      }
    }
  })
})

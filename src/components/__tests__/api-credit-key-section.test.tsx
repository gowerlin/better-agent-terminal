/**
 * PLAN-078 W1 / T1148: Settings → Advanced → API credit key (ApiCreditKeySection).
 *  - local window: status shown; a password field; Save sends the typed key once and clears the field
 *  - the renderer never gets the key back (the API has no read; the DOM drops it after a save)
 *  - Clear asks in the page (no window.confirm); Cancel keeps the key
 *  - Test shows ok / http <code> / network error
 *  - plaintext-refused / decrypt-failed explained; a remote-profile window: "local only", all disabled,
 *    main is not asked
 *  - mounted in Settings → Advanced; three locales have the same keys
 * 🔴 The fake key is built at run time; no file holds a complete key-shaped literal.
 */
import * as fs from 'fs'
import * as path from 'path'
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import i18n from '../../i18n'
import en from '../../locales/en.json'
import zhTW from '../../locales/zh-TW.json'
import zhCN from '../../locales/zh-CN.json'
import { resetLocalBatWindowCache } from '../../lib/agy-plugin-install'
import { ApiCreditKeySection } from '../ApiCreditKeySection'

const s = en.settings.apiCredit
const fakeKey = () => ['sk', 'ant', 'api03', 'Zq7'.repeat(16)].join('-')

type Status = { configured: boolean; reason?: string }
let status: Status
let api: {
  status: ReturnType<typeof vi.fn>
  set: ReturnType<typeof vi.fn>
  clear: ReturnType<typeof vi.fn>
  test: ReturnType<typeof vi.fn>
}
let windowProfile: string | null
let originalApi: unknown

beforeAll(async () => {
  await i18n.changeLanguage('en')
})

beforeEach(() => {
  resetLocalBatWindowCache()
  status = { configured: false }
  windowProfile = null
  api = {
    status: vi.fn(async () => ({ ...status })),
    set: vi.fn(async () => { status = { configured: true }; return { ok: true } }),
    clear: vi.fn(async () => { status = { configured: false }; return { ok: true } }),
    test: vi.fn(async () => ({ result: 'ok' })),
  }
  originalApi = (window as unknown as { electronAPI?: unknown }).electronAPI
  ;(window as unknown as { electronAPI: unknown }).electronAPI = {
    apiCredit: api,
    app: { getWindowProfile: vi.fn(async () => windowProfile) },
    profile: { listLocal: vi.fn(async () => ({ profiles: [{ id: 'local-1', type: 'local' }, { id: 'ssh-1', type: 'remote' }] })) },
  }
})

afterEach(() => {
  cleanup()
  ;(window as unknown as { electronAPI?: unknown }).electronAPI = originalApi
})

const statusEl = () => document.querySelector('[data-api-credit-status]') as HTMLElement
const input = () => screen.getByLabelText(s.inputLabel) as HTMLInputElement
const button = (name: string) => screen.getByRole('button', { name }) as HTMLButtonElement

async function renderLocal() {
  render(<ApiCreditKeySection />)
  await waitFor(() => expect(statusEl().textContent).toBe(s.statusNotConfigured))
}

describe('ApiCreditKeySection (T1148)', () => {
  it('local window: password field; Save sends the key once, clears the field, status → configured', async () => {
    await renderLocal()
    expect(input().type).toBe('password')
    expect(button(s.save).disabled).toBe(true)
    expect(button(s.test).disabled).toBe(true)
    const key = fakeKey()
    fireEvent.change(input(), { target: { value: key } })
    fireEvent.click(button(s.save))
    await waitFor(() => expect(statusEl().textContent).toBe(s.statusConfigured))
    expect(api.set).toHaveBeenCalledTimes(1)
    expect(api.set).toHaveBeenCalledWith(key)
    expect(input().value).toBe('')
    expect(document.body.innerHTML).not.toContain(key)
    expect(screen.getByRole('status').textContent).toBe(s.saved)
    expect(Object.keys(window.electronAPI.apiCredit).sort()).toEqual(['clear', 'set', 'status', 'test'])
  })

  it('a refused save shows the reason and keeps the status', async () => {
    api.set.mockResolvedValueOnce({ ok: false, error: 'bad-chars' })
    await renderLocal()
    fireEvent.change(input(), { target: { value: 'not a key at all, really' } })
    fireEvent.keyDown(input(), { key: 'Enter' })
    await waitFor(() => expect(screen.getByRole('status').textContent).toBe(s.setError['bad-chars']))
    expect(statusEl().textContent).toBe(s.statusNotConfigured)
  })

  it('Clear asks in the page (no window.confirm); Cancel keeps it; Delete clears it', async () => {
    status = { configured: true }
    const confirmSpy = vi.spyOn(window, 'confirm')
    render(<ApiCreditKeySection />)
    await waitFor(() => expect(statusEl().textContent).toBe(s.statusConfigured))
    fireEvent.click(button(s.clear))
    expect(screen.getByText(s.clearConfirm)).toBeTruthy()
    fireEvent.click(button(en.common.cancel))
    expect(screen.queryByText(s.clearConfirm)).toBeNull()
    expect(api.clear).not.toHaveBeenCalled()
    fireEvent.click(button(s.clear))
    fireEvent.click(button(s.clearConfirmYes))
    await waitFor(() => expect(statusEl().textContent).toBe(s.statusNotConfigured))
    expect(api.clear).toHaveBeenCalledTimes(1)
    expect(confirmSpy).not.toHaveBeenCalled()
    confirmSpy.mockRestore()
  })

  it.each([
    [{ result: 'ok' }, s.testOk],
    [{ result: 'http', status: 401 }, s.testHttp.replace('{{status}}', '401')],
    [{ result: 'network-error' }, s.testNetworkError],
  ])('Test → %j', async (result, text) => {
    status = { configured: true }
    api.test.mockResolvedValueOnce(result)
    render(<ApiCreditKeySection />)
    await waitFor(() => expect(button(s.test).disabled).toBe(false))
    fireEvent.click(button(s.test))
    await waitFor(() => expect(screen.getByRole('status').textContent).toBe(text))
    expect(api.test).toHaveBeenCalledTimes(1)
  })

  it('plaintext-refused: explained, the field and Save disabled', async () => {
    status = { configured: false, reason: 'plaintext-refused' }
    render(<ApiCreditKeySection />)
    await waitFor(() => expect(statusEl().textContent).toBe(s.reason['plaintext-refused']))
    expect(input().disabled).toBe(true)
    expect(button(s.save).disabled).toBe(true)
  })

  it('decrypt-failed: explained; Clear is offered and pasting a new key is allowed', async () => {
    status = { configured: false, reason: 'decrypt-failed' }
    render(<ApiCreditKeySection />)
    await waitFor(() => expect(statusEl().textContent).toBe(s.reason['decrypt-failed']))
    expect(button(s.clear).disabled).toBe(false)
    expect(input().disabled).toBe(false)
  })

  it.each([
    ['targetOS set', 'ssh-linux', null],
    ['window bound to a remote profile', undefined, 'ssh-1'],
  ])('remote window (%s): local only, everything disabled, main not asked', async (_label, targetOS, profile) => {
    windowProfile = profile
    render(<ApiCreditKeySection targetOS={targetOS} />)
    await waitFor(() => expect(document.querySelector('[data-api-credit-local-only]')).not.toBeNull())
    expect(screen.getByText(s.localOnly)).toBeTruthy()
    expect(input().disabled).toBe(true)
    expect(button(s.save).disabled).toBe(true)
    expect(button(s.test).disabled).toBe(true)
    expect(button(s.clear).disabled).toBe(true)
    expect(api.status).not.toHaveBeenCalled()
  })

  it('three locales carry the same apiCredit keys', () => {
    const keys = (o: unknown, prefix = ''): string[] =>
      Object.entries(o as Record<string, unknown>).flatMap(([k, v]) =>
        v && typeof v === 'object' ? keys(v, `${prefix}${k}.`) : [`${prefix}${k}`])
    const enKeys = keys(en.settings.apiCredit).sort()
    expect(keys(zhTW.settings.apiCredit).sort()).toEqual(enKeys)
    expect(keys(zhCN.settings.apiCredit).sort()).toEqual(enKeys)
  })
  it('mounted in Settings → Advanced with the window\'s targetOS', () => {
    const src = fs.readFileSync(path.resolve(__dirname, '..', 'SettingsPanel.tsx'), 'utf8')
    const advanced = src.slice(src.indexOf("activeTab === 'advanced'"))
    expect(advanced).toContain('<ApiCreditKeySection targetOS={targetOS} />')
  })
})

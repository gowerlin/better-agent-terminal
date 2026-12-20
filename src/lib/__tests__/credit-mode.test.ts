/**
 * PLAN-078 W2 / T1153: src/lib/credit-mode.ts — the API credit terminal tab's flag, env, title, refusals and the
 * claude custom API key prompt detection; the renderer's pty-replay handling of the flag and of refusals.
 * The fake key is built at run time (PLAN-078 principle 5).
 */
import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  API_CREDIT_TITLE_SUFFIX,
  CLAUDE_CUSTOM_API_KEY_PROMPT_MARKERS,
  ClaudeApiKeyPromptWatcher,
  apiCreditTerminalTitle,
  applyApiCreditEnv,
  creditModeCreateFields,
  creditModeProxyRefusal,
  hasAuthToken,
  hasClaudeCustomApiKeyPrompt,
  isApiCreditTerminal,
  isCreditModeRefusalCode,
  normalizeCreditMode,
  requestsCreditMode,
} from '../credit-mode'
import { normalizePtyCreateResult, onPtyCreateRefused, resetPtyReplayRegistry, restartOrCreatePty } from '../pty-replay'
import type { CreatePtyOptions } from '../../types'

const FAKE_KEY = ['sk', 'ant', 'api03', 'Zq9Xw3RtLm5Vn8KsYp2Hj6DfGc4Bb1NuWe7Ao0EiQ'].join('-')

describe('flag', () => {
  it("only 'api' is a credit mode; anything else is none", () => {
    expect(normalizeCreditMode('api')).toBe('api')
    for (const v of [undefined, null, '', 'API', 'subscription', 1, true, {}]) expect(normalizeCreditMode(v)).toBeUndefined()
    expect(isApiCreditTerminal({ creditMode: 'api' })).toBe(true)
    expect(isApiCreditTerminal({})).toBe(false)
    expect(isApiCreditTerminal(undefined)).toBe(false)
  })

  it('creditModeCreateFields: the flag only, and nothing for a plain tab (its pty:create is unchanged)', () => {
    expect(creditModeCreateFields({ creditMode: 'api' })).toEqual({ creditMode: 'api' })
    expect(creditModeCreateFields({})).toEqual({})
    expect(creditModeCreateFields({ creditMode: 'other' })).toEqual({})
    expect(creditModeCreateFields(null)).toEqual({})
  })

  it('refusal codes', () => {
    for (const code of ['API_MODE_LOCAL_ONLY', 'API_KEY_UNAVAILABLE', 'AUTH_TOKEN_INHERITED']) expect(isCreditModeRefusalCode(code)).toBe(true)
    for (const code of ['PTY_LIMIT_REACHED', undefined, '']) expect(isCreditModeRefusalCode(code)).toBe(false)
  })
})

describe('title', () => {
  it('adds the fixed suffix once', () => {
    expect(apiCreditTerminalTitle('New Terminal')).toBe(`New Terminal${API_CREDIT_TITLE_SUFFIX}`)
    expect(apiCreditTerminalTitle(`New Terminal${API_CREDIT_TITLE_SUFFIX}`)).toBe(`New Terminal${API_CREDIT_TITLE_SUFFIX}`)
    expect(apiCreditTerminalTitle('  ')).toBe(`Terminal${API_CREDIT_TITLE_SUFFIX}`)
  })
})

describe('env', () => {
  it('sets the key over an existing value; other entries untouched', () => {
    const env: Record<string, string> = { PATH: '/bin', ANTHROPIC_API_KEY: 'old' }
    applyApiCreditEnv(env, { ANTHROPIC_API_KEY: FAKE_KEY }, 'linux')
    expect(env).toEqual({ PATH: '/bin', ANTHROPIC_API_KEY: FAKE_KEY })
  })

  it('Windows: a differently cased copy is removed; POSIX keeps it (another variable there)', () => {
    const win: Record<string, string> = { Anthropic_Api_Key: 'old' }
    applyApiCreditEnv(win, { ANTHROPIC_API_KEY: FAKE_KEY }, 'win32')
    expect(win).toEqual({ ANTHROPIC_API_KEY: FAKE_KEY })
    const posix: Record<string, string> = { Anthropic_Api_Key: 'old' }
    applyApiCreditEnv(posix, { ANTHROPIC_API_KEY: FAKE_KEY }, 'linux')
    expect(posix).toEqual({ Anthropic_Api_Key: 'old', ANTHROPIC_API_KEY: FAKE_KEY })
  })

  it('does not touch ANTHROPIC_AUTH_TOKEN (Q-1: a tab that would get one is refused instead)', () => {
    const env: Record<string, string> = { ANTHROPIC_AUTH_TOKEN: 't' }
    applyApiCreditEnv(env, { ANTHROPIC_API_KEY: FAKE_KEY }, 'linux')
    expect(env.ANTHROPIC_AUTH_TOKEN).toBe('t')
  })

  it('hasAuthToken: non-empty only; any casing on Windows only', () => {
    expect(hasAuthToken({ ANTHROPIC_AUTH_TOKEN: 'x' }, 'linux')).toBe(true)
    expect(hasAuthToken({ ANTHROPIC_AUTH_TOKEN: '' }, 'linux')).toBe(false)
    expect(hasAuthToken({ ANTHROPIC_AUTH_TOKEN: '   ' }, 'linux')).toBe(false)
    expect(hasAuthToken({ ANTHROPIC_AUTH_TOKEN: undefined }, 'linux')).toBe(false)
    expect(hasAuthToken({}, 'linux')).toBe(false)
    expect(hasAuthToken({ anthropic_auth_token: 'x' }, 'win32')).toBe(true)
    expect(hasAuthToken({ anthropic_auth_token: 'x' }, 'linux')).toBe(false)
  })
})

describe('requests', () => {
  it('pty:create carries the flag in its options, pty:restart in its 4th argument', () => {
    expect(requestsCreditMode('pty:create', [{ creditMode: 'api' }])).toBe(true)
    expect(requestsCreditMode('pty:create', [{}])).toBe(false)
    expect(requestsCreditMode('pty:create', [null])).toBe(false)
    expect(requestsCreditMode('pty:restart', ['id', '/', '/bin/sh', { creditMode: 'api' }])).toBe(true)
    expect(requestsCreditMode('pty:restart', ['id', '/', '/bin/sh'])).toBe(false)
    expect(requestsCreditMode('fs:readFile', [{ creditMode: 'api' }])).toBe(false)
    expect(creditModeProxyRefusal('pty:create', [{ creditMode: 'api' }])).toEqual({ ok: false, created: false, code: 'API_MODE_LOCAL_ONLY' })
  })
})

describe("claude's custom API key prompt", () => {
  const SCREEN = [
    '\x1b[2J\x1b[H╭──────────────────────────────────────────────╮',
    '│ \x1b[1mDetected a custom API key in your environment\x1b[0m │',
    `│ ANTHROPIC_API_KEY: ${'sk-ant-'}...Ao0EiQ                       │`,
    '│ Do you want to use this API key?            │',
    '│ ❯ 1. Yes                                    │',
    '│   2. No (recommended)                       │',
  ].join('\r\n')

  it('needs every marker; ANSI sequences and cursor-move spacing do not matter', () => {
    expect(CLAUDE_CUSTOM_API_KEY_PROMPT_MARKERS.length).toBe(2)
    expect(hasClaudeCustomApiKeyPrompt(SCREEN)).toBe(true)
    expect(hasClaudeCustomApiKeyPrompt('Detected\x1b[1Ca\x1b[1Ccustom API key … Do you\x1b[3Cwant to use this API key?')).toBe(true)
    expect(hasClaudeCustomApiKeyPrompt('Detected a custom API key in your environment')).toBe(false)
    expect(hasClaudeCustomApiKeyPrompt('Do you want to use this API key?')).toBe(false)
    expect(hasClaudeCustomApiKeyPrompt('$ ls\r\nREADME.md\r\n')).toBe(false)
  })

  it('the watcher reports a tab once, across chunks; other tabs on their own', () => {
    const watcher = new ClaudeApiKeyPromptWatcher()
    const half = Math.floor(SCREEN.length / 2)
    expect(watcher.feed('a', SCREEN.slice(0, half))).toBe(false)
    expect(watcher.feed('a', SCREEN.slice(half))).toBe(true)
    expect(watcher.feed('a', SCREEN)).toBe(false)
    expect(watcher.feed('b', SCREEN)).toBe(true)
    watcher.forget('a')
    expect(watcher.feed('a', SCREEN)).toBe(false)
  })
})

describe('pty-replay', () => {
  afterEach(() => resetPtyReplayRegistry())

  const OPTS: CreatePtyOptions = { id: 'c1', cwd: '/w', type: 'terminal', shell: '/bin/sh', workspaceId: 'ws', creditMode: 'api' }

  it('normalizePtyCreateResult keeps a credit-mode refusal code', () => {
    expect(normalizePtyCreateResult({ ok: false, created: false, code: 'AUTH_TOKEN_INHERITED' })).toEqual({ ok: false, created: false, code: 'AUTH_TOKEN_INHERITED' })
    expect(normalizePtyCreateResult({ ok: false, created: false, code: 'SOMETHING_ELSE' })).toEqual({ ok: false, created: false })
  })

  it('⏻ sends the flag with pty:restart (4th argument); a plain tab still sends 3 arguments', async () => {
    const restart = vi.fn(async () => true)
    const create = vi.fn()
    expect(await restartOrCreatePty(OPTS, { restart, create })).toEqual({ ok: true, via: 'restart', spawned: true })
    expect(restart).toHaveBeenCalledWith('c1', '/w', '/bin/sh', { creditMode: 'api' })
    const { creditMode: _m, ...plain } = OPTS
    await restartOrCreatePty(plain, { restart, create })
    expect(restart).toHaveBeenLastCalledWith('c1', '/w', '/bin/sh')
  })

  it('a refused restart is reported and never retried as a create (no plain tab in its place)', async () => {
    const restart = vi.fn(async () => ({ ok: false, created: false, code: 'API_KEY_UNAVAILABLE' as const }))
    const create = vi.fn()
    const refused = vi.fn()
    const off = onPtyCreateRefused(refused)
    expect(await restartOrCreatePty(OPTS, { restart, create })).toEqual({ ok: false, via: 'restart', reason: 'API_KEY_UNAVAILABLE', limited: false })
    expect(create).not.toHaveBeenCalled()
    expect(refused).toHaveBeenCalledWith(OPTS, { ok: false, created: false, code: 'API_KEY_UNAVAILABLE' })
    off()
  })

  it('PTY gone → pty:create with the flag; its refusal reaches the listeners', async () => {
    const restart = vi.fn(async () => false)
    const create = vi.fn(async () => ({ ok: false, created: false, code: 'API_KEY_UNAVAILABLE' as const }))
    const refused = vi.fn()
    const off = onPtyCreateRefused(refused)
    const outcome = await restartOrCreatePty(OPTS, { restart, create })
    expect(create).toHaveBeenCalledWith(OPTS)
    expect(outcome).toEqual({ ok: false, via: 'create', reason: 'API_KEY_UNAVAILABLE', limited: false })
    expect(refused).toHaveBeenCalledTimes(1)
    off()
  })
})

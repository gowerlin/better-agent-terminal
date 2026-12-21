// @vitest-environment node
/**
 * PLAN-078 W5 / T1157: the API credit Claude Agent panel — main side.
 *  - `sdkSpawnEnv`: without `apiKey` exactly as before T1157 (compared with the pre-T1157 formula); with it the key is
 *    in the spawn env only (inherited copy replaced); the global `process.env` is never written.
 *  - ClaudeAgentManager: only an API panel's query (and fork) gets the key, read right before the query; a plain panel
 *    never asks for it; no key / an inherited ANTHROPIC_AUTH_TOKEN / no key source (headless) → nothing is sent (never
 *    on the subscription instead); the mark survives resume / reset and goes with disposeSession.
 *  - `claude:start-session` / `claude:resume-session`: a plain request reaches the manager unchanged; an API request
 *    is refused for a RemoteServer connection, a helper, a host without the key (headless), no key, an AUTH_TOKEN —
 *    with no session made; the 14th resume argument carries the flag.
 *  - main.ts: the proxied route refuses an API panel for a remote profile window before forwarding (source guard).
 *  - 🔴 no log line, event, handler answer or session state carries any 8-character fragment of the (fake) key.
 * 🔴 The fake key is built at run time; no file holds a complete key-shaped literal.
 */
import * as crypto from 'crypto'
import * as fs from 'fs'
import * as path from 'path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('electron', () => new Proxy({}, {
  get(_target, prop) {
    throw new Error(`claude-agent-manager must not touch electron: electron.${String(prop)}`)
  },
}))
const log = vi.hoisted(() => ({ log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() }))
vi.mock('../logger', () => ({ logger: log }))
vi.mock('../node-resolver', () => ({
  getNodeExecutable: () => 'node',
  isElectronFallback: () => false,
}))
const sdk = vi.hoisted(() => ({ query: vi.fn() }))
vi.mock('@anthropic-ai/claude-agent-sdk', () => ({
  query: sdk.query,
  listSessions: vi.fn(),
  getSessionMessages: vi.fn(async () => []),
  getSubagentMessages: vi.fn(),
  listSubagents: vi.fn(),
}))

import { ClaudeAgentManager, claudeTodoToolsEnv, sdkSpawnEnv } from '../claude-agent-manager'
import { claudeUpdateGuardEnv } from '../claude-resolver'
import { withoutClaudeSessionIdentityEnv } from '../claude-session-env'
import { registerClaudeHandlers } from '../handlers/claude'
import {
  API_KEY_UNAVAILABLE, API_MODE_LOCAL_ONLY, AUTH_TOKEN_INHERITED, PANEL_RESUME_CREDIT_ARG, panelCreditErrorText,
} from '../../src/lib/credit-mode'

const FAKE_KEY = ['sk', 'ant', 'api03', `FAKEt1157${crypto.randomBytes(24).toString('hex')}`].join('-')
const SECRET = FAKE_KEY.slice('sk-ant-api03-'.length)
const FRAGMENTS = Array.from({ length: SECRET.length - 7 }, (_, i) => SECRET.slice(i, i + 8))
const leaks = (value: unknown): boolean => {
  const text = typeof value === 'string' ? value : JSON.stringify(value, (_k, v) => (v instanceof Error ? v.message : v)) ?? ''
  return FRAGMENTS.some(f => text.includes(f))
}
const CREDIT = { ANTHROPIC_API_KEY: FAKE_KEY }
const SDK_SESSION = '11111111-2222-3333-4444-555555555555'

/** The pre-T1157 `sdkSpawnEnv` (verbatim logic) — a plain panel's env must stay exactly this. */
function legacySdkSpawnEnv(runtime: { source: 'embedded' | 'system' | 'system-fallback-to-embedded' }, { electronRunAsNode = false } = {}) {
  const extra: Record<string, string> = {
    ...claudeUpdateGuardEnv(runtime.source),
    ...claudeTodoToolsEnv(process.env),
    ...(electronRunAsNode ? { ELECTRON_RUN_AS_NODE: '1' } : {}),
  }
  const { env: inherited, dropped } = withoutClaudeSessionIdentityEnv(process.env)
  if (Object.keys(extra).length === 0 && dropped.length === 0) return {}
  return { env: { ...inherited, ...extra } }
}

function fakeQuery() {
  const queue: unknown[] = []
  let wake: (() => void) | null = null
  let ended = false
  async function* messages() {
    for (;;) {
      if (queue.length) { yield queue.shift(); continue }
      if (ended) return
      await new Promise<void>(resolve => { wake = resolve })
      wake = null
    }
  }
  const q = Object.assign(messages(), {
    streamInput: vi.fn(async () => {}),
    interrupt: vi.fn(async () => {}),
    close: vi.fn(),
    accountInfo: vi.fn(async () => ({ apiKeySource: 'ANTHROPIC_API_KEY', tokenSource: 'none' })),
    supportedCommands: vi.fn(async () => []),
    supportedAgents: vi.fn(async () => []),
  })
  return { q, push: (...m: unknown[]) => { queue.push(...m); wake?.() }, end: () => { ended = true; wake?.() } }
}

const managers: ClaudeAgentManager[] = []
let savedAuthToken: string | undefined
beforeEach(() => {
  savedAuthToken = process.env.ANTHROPIC_AUTH_TOKEN
  delete process.env.ANTHROPIC_AUTH_TOKEN
  for (const fn of Object.values(log)) fn.mockClear()
})
afterEach(() => {
  for (const m of managers.splice(0)) { m.killAll(); m.dispose() }
  sdk.query.mockReset()
  if (savedAuthToken === undefined) delete process.env.ANTHROPIC_AUTH_TOKEN
  else process.env.ANTHROPIC_AUTH_TOKEN = savedAuthToken
})

type QueryArgs = { prompt: unknown; options: { env?: Record<string, string | undefined>; resume?: string; forkSession?: boolean } }

function harness(creditEnv?: () => Promise<{ ANTHROPIC_API_KEY: string } | null>, recordApiCreditSpend?: (usd: number) => void) {
  const emit = vi.fn()
  const m = new ClaudeAgentManager({ emit, getSettings: () => ({ notifyOnComplete: false }), ...(creditEnv ? { creditEnv } : {}), ...(recordApiCreditSpend ? { recordApiCreditSpend } : {}) })
  ;(m as unknown as { resolveRuntimeForSession: () => Promise<unknown> }).resolveRuntimeForSession = async () => ({ source: 'embedded', path: 'C:\\demo\\claude.exe' })
  managers.push(m)
  const calls: QueryArgs[] = []
  const queries: Array<ReturnType<typeof fakeQuery>> = []
  sdk.query.mockImplementation((args: QueryArgs) => {
    calls.push(args)
    const fq = fakeQuery()
    queries.push(fq)
    return fq.q
  })
  const sessions = (m as unknown as { sessions: Map<string, { state: { isStreaming: boolean } }> }).sessions
  return { m, emit, calls, queries, sessions }
}

async function oneTurn(h: ReturnType<typeof harness>, id: string, index: number) {
  void h.m.sendMessage(id, 'hello')
  await vi.waitFor(() => expect(h.queries).toHaveLength(index + 1))
  h.queries[index].push({ type: 'system', subtype: 'init', session_id: SDK_SESSION, model: 'm', cwd: process.cwd(), permissionMode: 'default' },
    { type: 'result', subtype: 'success', num_turns: 1, result: 'ok', total_cost_usd: 0, usage: { input_tokens: 1, output_tokens: 1 } })
  h.queries[index].end()
  await vi.waitFor(() => expect(h.sessions.get(id)?.state.isStreaming).toBe(false))
}

const allLogs = () => Object.values(log).flatMap(fn => fn.mock.calls)

describe('sdkSpawnEnv (T1157)', () => {
  it('without apiKey: exactly the pre-T1157 result, every runtime and fallback', () => {
    for (const source of ['embedded', 'system', 'system-fallback-to-embedded'] as const) {
      for (const electronRunAsNode of [false, true]) {
        expect(sdkSpawnEnv({ source }, { electronRunAsNode })).toEqual(legacySdkSpawnEnv({ source }, { electronRunAsNode }))
      }
      expect(sdkSpawnEnv({ source })).toEqual(legacySdkSpawnEnv({ source }))
      expect(sdkSpawnEnv({ source }).env?.ANTHROPIC_API_KEY).toBe(process.env.ANTHROPIC_API_KEY)
    }
  })

  it('with apiKey: the key in the spawn env (over an inherited copy), the rest as without; process.env untouched', () => {
    const inheritedBefore = process.env.ANTHROPIC_API_KEY
    process.env.ANTHROPIC_API_KEY = 'inherited-value-not-a-key'
    try {
      const before = { ...process.env }
      const plain = sdkSpawnEnv({ source: 'embedded' }).env ?? process.env
      const { env } = sdkSpawnEnv({ source: 'embedded' }, { apiKey: FAKE_KEY })
      expect(env?.ANTHROPIC_API_KEY).toBe(FAKE_KEY)
      expect({ ...env, ANTHROPIC_API_KEY: undefined }).toEqual({ ...plain, ANTHROPIC_API_KEY: undefined })
      expect(process.env).toEqual(before)
      expect(process.env.ANTHROPIC_API_KEY).toBe('inherited-value-not-a-key')
    } finally {
      if (inheritedBefore === undefined) delete process.env.ANTHROPIC_API_KEY
      else process.env.ANTHROPIC_API_KEY = inheritedBefore
    }
  })
})

describe('ClaudeAgentManager: API credit ledger of panel queries (PLAN-079 W3 / T1167)', () => {
  const init = { type: 'system', subtype: 'init', session_id: SDK_SESSION, model: 'm', cwd: process.cwd(), permissionMode: 'default' }
  const result = (total: number) => ({ type: 'result', subtype: 'success', num_turns: 1, result: 'ok', total_cost_usd: total, usage: { input_tokens: 1, output_tokens: 1 } })
  async function query(h: ReturnType<typeof harness>, id: string, index: number, totals: number[]) {
    void h.m.sendMessage(id, 'hello')
    await vi.waitFor(() => expect(h.queries).toHaveLength(index + 1))
    h.queries[index].push(init, ...totals.map(result))
    h.queries[index].end()
    await vi.waitFor(() => expect(h.sessions.get(id)?.state.isStreaming).toBe(false))
  }

  it('an API credit panel: each query\'s new cost (total_cost_usd is cumulative per query process; reset per query)', async () => {
    const record = vi.fn()
    const h = harness(async () => CREDIT, record)
    await h.m.startSession('api', { cwd: process.cwd(), creditMode: 'api' })
    await query(h, 'api', 0, [0.3, 0.5])
    await query(h, 'api', 1, [0.1])
    expect(record.mock.calls.map(c => Math.round(c[0] * 1000) / 1000)).toEqual([0.3, 0.2, 0.1])
    expect(leaks(record.mock.calls)).toBe(false)
  })

  it('a zero or missing cost is not recorded; a plain panel never records', async () => {
    const record = vi.fn()
    const h = harness(async () => CREDIT, record)
    await h.m.startSession('api', { cwd: process.cwd(), creditMode: 'api' })
    await query(h, 'api', 0, [0])
    await h.m.startSession('plain', { cwd: process.cwd() })
    await query(h, 'plain', 1, [0.7])
    expect(record).not.toHaveBeenCalled()
  })
})

describe('ClaudeAgentManager: API credit panel queries (T1157)', () => {
  it('a plain panel: the query env is the pre-T1157 one and the key source is never asked', async () => {
    const creditEnv = vi.fn(async () => CREDIT)
    const h = harness(creditEnv)
    await h.m.startSession('plain', { cwd: process.cwd() })
    await oneTurn(h, 'plain', 0)
    expect(creditEnv).not.toHaveBeenCalled()
    expect(h.calls[0].options.env).toEqual(legacySdkSpawnEnv({ source: 'embedded' }).env)
    expect(h.m.isApiCreditSession('plain')).toBe(false)
  })

  it('an API panel: the key only in that query env, read right before each query; process.env never has it', async () => {
    const creditEnv = vi.fn(async () => CREDIT)
    const h = harness(creditEnv)
    await h.m.startSession('api', { cwd: process.cwd(), creditMode: 'api' })
    expect(creditEnv).not.toHaveBeenCalled() // nothing is read until a query runs
    await oneTurn(h, 'api', 0)
    expect(creditEnv).toHaveBeenCalledTimes(1)
    expect(h.calls[0].options.env?.ANTHROPIC_API_KEY).toBe(FAKE_KEY)
    expect(process.env.ANTHROPIC_API_KEY).not.toBe(FAKE_KEY)
    await oneTurn(h, 'api', 1)
    expect(creditEnv).toHaveBeenCalledTimes(2)
    expect(h.calls[1].options.env?.ANTHROPIC_API_KEY).toBe(FAKE_KEY)
    expect(allLogs().some(args => args.some(a => typeof a === 'string' && a.includes('creditMode=api')))).toBe(true)
    expect(leaks(allLogs())).toBe(false)
    expect(leaks(h.emit.mock.calls)).toBe(false)
    expect(leaks((h.m as unknown as { sessions: Map<string, unknown> }).sessions.get('api'))).toBe(false)
  })

  it.each([
    ['no key', async () => null, undefined, API_KEY_UNAVAILABLE],
    ['the key source throws', async () => { throw new Error('boom') }, undefined, API_KEY_UNAVAILABLE],
    ['an inherited ANTHROPIC_AUTH_TOKEN', async () => CREDIT, 'token-value', AUTH_TOKEN_INHERITED],
  ])('%s → nothing is sent (never on the subscription), one claude:error with the code', async (_name, creditEnv, authToken, code) => {
    if (authToken) process.env.ANTHROPIC_AUTH_TOKEN = authToken
    const h = harness(creditEnv as () => Promise<{ ANTHROPIC_API_KEY: string } | null>)
    await h.m.startSession('api', { cwd: process.cwd(), creditMode: 'api' })
    await h.m.sendMessage('api', 'hello')
    await vi.waitFor(() => expect(h.emit).toHaveBeenCalledWith('claude:error', 'api', panelCreditErrorText(code)))
    expect(sdk.query).not.toHaveBeenCalled()
    expect(h.sessions.get('api')?.state.isStreaming).toBe(false)
    expect(allLogs().some(args => args.some(a => typeof a === 'string' && a.includes('token-value')))).toBe(false)
  })

  it('no key source on this host (headless) → API_MODE_LOCAL_ONLY, nothing sent', async () => {
    const h = harness()
    await h.m.startSession('api', { cwd: process.cwd(), creditMode: 'api' })
    await h.m.sendMessage('api', 'hello')
    await vi.waitFor(() => expect(h.emit).toHaveBeenCalledWith('claude:error', 'api', panelCreditErrorText(API_MODE_LOCAL_ONLY)))
    expect(sdk.query).not.toHaveBeenCalled()
  })

  it('the mode survives resume (with or without the flag) and reset; disposeSession drops it', async () => {
    const h = harness(async () => CREDIT)
    await h.m.startSession('api', { cwd: process.cwd(), creditMode: 'api' })
    await h.m.resumeSession('api', SDK_SESSION, process.cwd()) // e.g. an older caller without the flag
    await oneTurn(h, 'api', 0)
    expect(h.calls[0].options.env?.ANTHROPIC_API_KEY).toBe(FAKE_KEY)
    await h.m.resetSession('api')
    await oneTurn(h, 'api', 1)
    expect(h.calls[1].options.env?.ANTHROPIC_API_KEY).toBe(FAKE_KEY)
    h.m.disposeSession('api')
    expect(h.m.isApiCreditSession('api')).toBe(false)
  })

  it('resumeSession with the flag marks the panel (BAT reopened)', async () => {
    const h = harness(async () => CREDIT)
    await h.m.resumeSession('api', SDK_SESSION, process.cwd(), undefined, undefined, undefined, undefined, 'api')
    expect(h.m.isApiCreditSession('api')).toBe(true)
    await oneTurn(h, 'api', 0)
    expect(h.calls[0].options.env?.ANTHROPIC_API_KEY).toBe(FAKE_KEY)
  })

  it('fork: an API panel forks with the key; no key → no fork query, null', async () => {
    const h = harness(async () => CREDIT)
    await h.m.startSession('api', { cwd: process.cwd(), creditMode: 'api', sdkSessionId: SDK_SESSION })
    const forked = h.m.forkSession('api')
    await vi.waitFor(() => expect(h.queries).toHaveLength(1))
    expect(h.calls[0].options.forkSession).toBe(true)
    expect(h.calls[0].options.env?.ANTHROPIC_API_KEY).toBe(FAKE_KEY)
    h.queries[0].push({ type: 'system', subtype: 'init', session_id: 'new-session' }, { type: 'result', subtype: 'success' })
    h.queries[0].end()
    expect(await forked).toEqual({ newSdkSessionId: 'new-session' })

    const none = harness(async () => null)
    sdk.query.mockClear()
    await none.m.startSession('api2', { cwd: process.cwd(), creditMode: 'api', sdkSessionId: SDK_SESSION })
    expect(await none.m.forkSession('api2')).toBeNull()
    expect(none.calls).toHaveLength(0)
  })

  it('a plain panel fork: env unchanged, no key asked', async () => {
    const creditEnv = vi.fn(async () => CREDIT)
    const h = harness(creditEnv)
    await h.m.startSession('plain', { cwd: process.cwd(), sdkSessionId: SDK_SESSION })
    void h.m.forkSession('plain')
    await vi.waitFor(() => expect(h.queries).toHaveLength(1))
    expect(h.calls[0].options.env).toEqual(legacySdkSpawnEnv({ source: 'embedded' }).env)
    expect(creditEnv).not.toHaveBeenCalled()
    h.queries[0].end()
  })
})

describe('claude:start-session / claude:resume-session (T1157)', () => {
  function handlers(opts: { creditModeLocal?: boolean; manager: Partial<ClaudeAgentManager> }) {
    const map = new Map<string, (...args: unknown[]) => unknown>()
    registerClaudeHandlers(((channel: string, fn: (...args: unknown[]) => unknown) => { map.set(channel, fn) }) as never, {
      emit: vi.fn(),
      homeDir: process.cwd(),
      getClaudeManager: () => opts.manager as never,
      ...(opts.creditModeLocal ? { creditModeLocal: true } : {}),
    })
    return map
  }
  const manager = (refusal: string | null = null) => ({
    startSession: vi.fn(async () => true),
    resumeSession: vi.fn(async () => true),
    panelCreditRefusal: vi.fn(async () => refusal),
  }) as unknown as Partial<ClaudeAgentManager> & { startSession: ReturnType<typeof vi.fn>; resumeSession: ReturnType<typeof vi.fn>; panelCreditRefusal: ReturnType<typeof vi.fn> }
  const LOCAL = { windowId: 'w1' }

  it('a plain request: the manager gets the same options / arguments as before, no credit check', async () => {
    const m = manager()
    const h = handlers({ creditModeLocal: true, manager: m })
    const options = { cwd: process.cwd(), model: 'claude-haiku-5-5', permissionMode: 'default' }
    await h.get('claude:start-session')!(LOCAL, 's1', options)
    expect(m.startSession).toHaveBeenCalledWith('s1', options)
    expect(Object.keys(m.startSession.mock.calls[0][1])).toEqual(Object.keys(options))
    await h.get('claude:resume-session')!(LOCAL, 's1', SDK_SESSION, process.cwd(), 'm', undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined)
    expect(m.resumeSession).toHaveBeenCalledWith('s1', SDK_SESSION, process.cwd(), 'm', undefined, undefined, undefined)
    expect(m.resumeSession.mock.calls[0]).toHaveLength(7)
    expect(m.panelCreditRefusal).not.toHaveBeenCalled()
  })

  it('an API request from a local window: checked, then started / resumed with the flag', async () => {
    const m = manager()
    const h = handlers({ creditModeLocal: true, manager: m })
    await h.get('claude:start-session')!(LOCAL, 's1', { cwd: process.cwd(), creditMode: 'api' })
    expect(m.startSession).toHaveBeenCalledWith('s1', { cwd: process.cwd(), creditMode: 'api' })
    const resumeArgs: unknown[] = ['s1', SDK_SESSION, process.cwd(), 'm', undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined]
    resumeArgs[PANEL_RESUME_CREDIT_ARG] = { creditMode: 'api' }
    await h.get('claude:resume-session')!(LOCAL, ...resumeArgs)
    expect(m.resumeSession).toHaveBeenCalledWith('s1', SDK_SESSION, process.cwd(), 'm', undefined, undefined, undefined, 'api')
    expect(m.panelCreditRefusal).toHaveBeenCalledTimes(2)
  })

  it.each([
    ['a RemoteServer connection', { windowId: null, connectionId: 'c1' }, true, null, API_MODE_LOCAL_ONLY],
    ['a helper', { windowId: null, helper: { terminalId: 't', role: 'tower' } }, true, null, API_MODE_LOCAL_ONLY],
    ['a host without the key (headless)', LOCAL, false, null, API_MODE_LOCAL_ONLY],
    ['no key', LOCAL, true, API_KEY_UNAVAILABLE, API_KEY_UNAVAILABLE],
    ['an inherited AUTH_TOKEN', LOCAL, true, AUTH_TOKEN_INHERITED, AUTH_TOKEN_INHERITED],
  ])('refused for %s: { ok: false, code }, no session made (start and resume)', async (_name, ctx, local, managerRefusal, code) => {
    const m = manager(managerRefusal)
    const h = handlers({ creditModeLocal: local, manager: m })
    expect(await h.get('claude:start-session')!(ctx, 's1', { cwd: process.cwd(), creditMode: 'api' })).toEqual({ ok: false, code })
    const resumeArgs: unknown[] = ['s1', SDK_SESSION, process.cwd()]
    resumeArgs[PANEL_RESUME_CREDIT_ARG] = { creditMode: 'api' }
    expect(await h.get('claude:resume-session')!(ctx, ...resumeArgs)).toEqual({ ok: false, code })
    expect(m.startSession).not.toHaveBeenCalled()
    expect(m.resumeSession).not.toHaveBeenCalled()
    expect(log.warn.mock.calls.some(args => String(args[0]).includes(`creditMode=api refused: ${code}`))).toBe(true)
  })

  it('an unknown flag value is no API request (plain path, flag dropped)', async () => {
    const m = manager()
    const h = handlers({ creditModeLocal: true, manager: m })
    await h.get('claude:start-session')!(LOCAL, 's1', { cwd: process.cwd(), creditMode: 'API' })
    expect(m.startSession).toHaveBeenCalledWith('s1', { cwd: process.cwd() })
    expect(m.panelCreditRefusal).not.toHaveBeenCalled()
  })
})

describe('source guards (T1157)', () => {
  const ELECTRON_DIR = path.resolve(__dirname, '..')
  const read = (rel: string) => fs.readFileSync(path.join(ELECTRON_DIR, rel), 'utf8')

  it('the manager passes apiKey to sdkSpawnEnv only when an API panel has one; the model list probe never does', () => {
    const src = read('claude-agent-manager.ts')
    const calls = src.match(/sdkSpawnEnv\([^\n]*\)/g) ?? []
    for (const call of calls.filter(c => c.includes('apiKey'))) expect(call).toMatch(/apiKey !== undefined \?/)
    expect(src).toContain('...sdkSpawnEnv(resolvedRuntime),') // getSupportedModels: no request, no key
    expect(src).not.toMatch(/process\.env\.ANTHROPIC_API_KEY\s*=/)
    expect(src).not.toMatch(/process\.env\[[^\]]*\]\s*=\s*[^=]*apiKey/)
  })

  it('main.ts: the proxied route refuses an API panel before forwarding to a remote host; Claude deps get the key source', () => {
    const main = read('main.ts')
    const local = main.indexOf("if (route.kind === 'local') return invokeHandler(channel, args, windowId)")
    const refusal = main.indexOf('panelCreditModeProxyRefusal(channel, args)')
    const forward = main.indexOf('if (senderClient) return senderClient.invoke(channel, args)')
    expect(local).toBeGreaterThan(0)
    expect(refusal).toBeGreaterThan(local)
    expect(forward).toBeGreaterThan(refusal)
    const handlerDeps = main.slice(main.indexOf('registerClaudeHandlers(registerHandler, {'), main.indexOf('registerClaudeHandlers(registerHandler, {') + 900)
    expect(handlerDeps).toContain('creditModeLocal: true')
  })

  it('headless never gets a key source or creditModeLocal', () => {
    const headless = read('remote/headless-entry.ts')
    expect(headless).not.toMatch(/creditEnv|creditModeLocal|apiCredit/)
  })

  it('preload sends the resume flag as argument PANEL_RESUME_CREDIT_ARG + 1 only when given', () => {
    const preload = read('preload.ts')
    const block = preload.slice(preload.indexOf('resumeSession: (sessionId: string'), preload.indexOf('forkSession: (sessionId: string'))
    const withCredit = block.match(/ipcRenderer\.invoke\('claude:resume-session', ([^)]*credit)\)/)
    expect(withCredit).not.toBeNull()
    expect(withCredit![1].split(',').map(s => s.trim()).indexOf('credit')).toBe(PANEL_RESUME_CREDIT_ARG)
    expect(block).toMatch(/credit\s*\?\s*ipcRenderer\.invoke/)
  })
})

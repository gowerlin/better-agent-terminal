// @vitest-environment node
/**
 * PLAN-078 W2 / T1153: the API credit terminal tab in main.
 *
 *   - no `creditMode` → the PTY env is exactly what it was (PLAN-078 principle 1), even with a key stored
 *   - `creditMode: 'api'` + a key → that PTY alone gets `ANTHROPIC_API_KEY` (node-pty and Terminal Server)
 *   - no usable key → `API_KEY_UNAVAILABLE`, nothing spawned, no helper capability issued (never a plain tab)
 *   - Q-1 (D990): a non-empty `ANTHROPIC_AUTH_TOKEN` inherited or in the custom env → `AUTH_TOKEN_INHERITED`,
 *     nothing spawned; without the flag it passes on unchanged
 *   - ⏻ restart and the Terminal Server recovery keep API mode (same key source); a restart refused for want of a
 *     key keeps the running shell; a recovery without a key does not rebuild the tab (it ends)
 *   - `pty:create` / `pty:restart` (electron/handlers/pty.ts): only a local window of the host with the key
 *     (`creditModeLocal`); a remote connection, a helper, headless → `API_MODE_LOCAL_ONLY`
 *   - main's proxied route refuses a remote profile window's request (`creditModeProxyRefusal`)
 *   - 🔴 the key, or any 8-character part of it, is in no log line, handler answer or recorded PTY state
 *
 * The fake key is built at run time (no full key pattern in the source, PLAN-078 principle 5).
 */
import type { ChildProcess } from 'child_process'
import { EventEmitter } from 'events'
import { createRequire } from 'module'
import * as fs from 'fs'
import * as os from 'os'
import * as path from 'path'
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('electron', () => {
  throw new Error('pty-manager must not import electron (PLAN-036 T0389)')
})

import { logger } from '../logger'
import type { CreditModeRefusedError as CreditModeRefusedErrorType, PtyManager as PtyManagerType, PtyManagerDeps } from '../pty-manager'
import type { registerPtyHandlers as RegisterPtyHandlers } from '../handlers/pty'
import type { SharedHandler } from '../handlers/types'
import { creditModeProxyRefusal } from '../../src/lib/credit-mode'

class FakePty {
  onData = vi.fn()
  onExit = vi.fn()
  kill = vi.fn()
  write = vi.fn()
  resize = vi.fn()
}

const ptySpawn = vi.fn((_shell: string, _args: string[], _opts: { env: Record<string, string> }) => new FakePty())
const CWD = os.tmpdir()
let PtyManager: typeof PtyManagerType
let CreditModeRefusedError: typeof CreditModeRefusedErrorType
let registerPtyHandlers: typeof RegisterPtyHandlers

beforeAll(async () => {
  const req = createRequire(path.resolve(__dirname, '..', 'pty-manager.ts'))
  const resolved = req.resolve('@lydell/node-pty')
  req.cache[resolved] = { id: resolved, filename: resolved, loaded: true, exports: { spawn: ptySpawn } } as unknown as NodeJS.Module
  ;({ PtyManager, CreditModeRefusedError } = await import('../pty-manager'))
  ;({ registerPtyHandlers } = await import('../handlers/pty'))
})

/** A fake key, built at run time. */
const FAKE_KEY = ['sk', 'ant', 'api03', 'Zq9Xw3RtLm5Vn8KsYp2Hj6DfGc4Bb1NuWe7Ao0EiQ'].join('-')
const CREDIT = { ANTHROPIC_API_KEY: FAKE_KEY }
const FRAGMENTS = Array.from({ length: FAKE_KEY.length - 7 }, (_, i) => FAKE_KEY.slice(i, i + 8))

function expectNoKey(text: string, label: string): void {
  for (const fragment of FRAGMENTS) expect(text.includes(fragment), `${label} contains "${fragment}"`).toBe(false)
}

class FakeServer extends EventEmitter {
  connected = true
  sent: Array<{ type: string; id?: string; env?: Record<string, string> }> = []
  send = (msg: { type: string; id?: string; env?: Record<string, string> }) => { this.sent.push(msg); return true }
}
const ptyCreates = (server: FakeServer) => server.sent.filter(msg => msg.type === 'pty:create')

const SAVED_KEYS = ['ANTHROPIC_API_KEY', 'ANTHROPIC_AUTH_TOKEN', 'BAT_REMOTE_PORT', 'BAT_REMOTE_TOKEN'] as const
const saved: Record<string, string | undefined> = {}
let managers: PtyManagerType[] = []
let logLines: string[] = []
let dataDir: string

function makeManager(extra: Partial<PtyManagerDeps> = {}): PtyManagerType {
  const manager = new PtyManager({ emit: vi.fn(), dataDir, ...extra })
  managers.push(manager)
  return manager
}

const spawnedEnv = (call = 0): Record<string, string> => ptySpawn.mock.calls[call][2].env
const OPTS = { cwd: CWD, type: 'terminal' as const, shell: '/bin/sh' }

beforeEach(() => {
  logLines = []
  const capture = (...args: unknown[]) => { logLines.push(args.map(a => (typeof a === 'string' ? a : JSON.stringify(a))).join(' ')) }
  vi.spyOn(logger, 'log').mockImplementation(capture)
  vi.spyOn(logger, 'warn').mockImplementation(capture)
  vi.spyOn(logger, 'error').mockImplementation(capture)
  ptySpawn.mockClear()
  for (const key of SAVED_KEYS) {
    saved[key] = process.env[key]
    delete process.env[key]
  }
  dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 't1153-pty-'))
})

afterEach(() => {
  for (const manager of managers.splice(0)) manager.dispose()
  for (const key of SAVED_KEYS) {
    if (saved[key] === undefined) delete process.env[key]
    else process.env[key] = saved[key]
  }
  fs.rmSync(dataDir, { recursive: true, force: true })
  // 🔴 nothing any test here logged carries the key
  expectNoKey(logLines.join('\n'), 'log')
  vi.restoreAllMocks()
})

describe('buildPtyEnv (node-pty)', () => {
  it('without the flag the env is unchanged — the same as a manager with no key source at all', () => {
    const withSource = makeManager({ creditEnv: async () => CREDIT })
    const without = makeManager()
    withSource.create({ id: 'n-1', ...OPTS, customEnv: { FOO: 'bar' }, workspaceId: 'ws' })
    without.create({ id: 'n-1', ...OPTS, customEnv: { FOO: 'bar' }, workspaceId: 'ws' })
    expect(spawnedEnv(0)).toEqual(spawnedEnv(1))
    expect(spawnedEnv(0).ANTHROPIC_API_KEY).toBeUndefined()
    expectNoKey(JSON.stringify(spawnedEnv(0)), 'plain env')
  })

  it('with the flag and a key: that PTY alone gets ANTHROPIC_API_KEY; the rest of its env is a plain tab\'s', () => {
    const manager = makeManager()
    manager.create({ id: 'a-1', ...OPTS, workspaceId: 'ws', creditMode: 'api' }, CREDIT)
    manager.create({ id: 'a-2', ...OPTS, workspaceId: 'ws' })
    const api = spawnedEnv(0)
    const plain = spawnedEnv(1)
    expect(api.ANTHROPIC_API_KEY).toBe(FAKE_KEY)
    expect(plain.ANTHROPIC_API_KEY).toBeUndefined()
    const { ANTHROPIC_API_KEY: _key, ...rest } = api
    expect({ ...rest, BAT_TERMINAL_ID: 'a-2' }).toEqual(plain)
    expect(manager.creditModeOf('a-1')).toBe('api')
    expect(manager.creditModeOf('a-2')).toBeUndefined()
  })

  it('the key wins over an inherited / custom ANTHROPIC_API_KEY (Windows: any casing is replaced)', () => {
    process.env.ANTHROPIC_API_KEY = 'inherited-value'
    const manager = makeManager({ hostPlatform: 'win32' })
    manager.create({ id: 'a-3', ...OPTS, customEnv: { anthropic_api_key: 'custom-value' }, creditMode: 'api' }, CREDIT)
    const env = spawnedEnv(0)
    expect(env.ANTHROPIC_API_KEY).toBe(FAKE_KEY)
    expect(Object.keys(env).filter(k => k.toUpperCase() === 'ANTHROPIC_API_KEY')).toEqual(['ANTHROPIC_API_KEY'])
  })

  it('no usable key → API_KEY_UNAVAILABLE: nothing spawned, no helper capability issued, not recorded', () => {
    const helperEnv = vi.fn(() => ({ BAT_REMOTE_TOKEN: 'cap' }))
    const manager = makeManager({ helperEnv })
    let error: unknown
    try { manager.create({ id: 'k-1', ...OPTS, creditMode: 'api' }, null) } catch (err) { error = err }
    expect(error).toBeInstanceOf(CreditModeRefusedError)
    expect((error as CreditModeRefusedErrorType).code).toBe('API_KEY_UNAVAILABLE')
    expect(ptySpawn).not.toHaveBeenCalled()
    expect(helperEnv).not.toHaveBeenCalled()
    expect(manager.isAlive('k-1')).toBe(false)
    expect(logLines.some(l => l.includes('pty:create REFUSED id=k-1 creditMode=api'))).toBe(true)
  })

  it('Q-1: an inherited non-empty ANTHROPIC_AUTH_TOKEN → AUTH_TOKEN_INHERITED, nothing spawned; the log names the variable only', () => {
    process.env.ANTHROPIC_AUTH_TOKEN = 'inherited-auth-token-value'
    const manager = makeManager()
    let error: unknown
    try { manager.create({ id: 't-1', ...OPTS, creditMode: 'api' }, CREDIT) } catch (err) { error = err }
    expect((error as CreditModeRefusedErrorType).code).toBe('AUTH_TOKEN_INHERITED')
    expect(ptySpawn).not.toHaveBeenCalled()
    expect(logLines.join('\n')).toContain('ANTHROPIC_AUTH_TOKEN is set')
    expect(logLines.join('\n')).not.toContain('inherited-auth-token-value')
  })

  it('Q-1: a custom env ANTHROPIC_AUTH_TOKEN is refused too; an empty / blank one is not', () => {
    const manager = makeManager()
    expect(() => manager.create({ id: 't-2', ...OPTS, customEnv: { ANTHROPIC_AUTH_TOKEN: 'x' }, creditMode: 'api' }, CREDIT)).toThrow(CreditModeRefusedError)
    process.env.ANTHROPIC_AUTH_TOKEN = '  '
    expect(manager.create({ id: 't-3', ...OPTS, creditMode: 'api' }, CREDIT)).toBe(true)
    expect(spawnedEnv(0).ANTHROPIC_API_KEY).toBe(FAKE_KEY)
  })

  it('Q-1: Windows — a differently cased Anthropic_Auth_Token counts', () => {
    process.env.Anthropic_Auth_Token = 'v'
    try {
      const manager = makeManager({ hostPlatform: 'win32' })
      expect(manager.creditSpawnRefusal(CREDIT, undefined)).toBe('AUTH_TOKEN_INHERITED')
    } finally {
      delete process.env.Anthropic_Auth_Token
    }
  })

  it('without the flag an inherited ANTHROPIC_AUTH_TOKEN passes on unchanged (principle 1)', () => {
    process.env.ANTHROPIC_AUTH_TOKEN = 'inherited-auth-token-value'
    const manager = makeManager({ creditEnv: async () => CREDIT })
    manager.create({ id: 'p-1', ...OPTS })
    expect(spawnedEnv(0).ANTHROPIC_AUTH_TOKEN).toBe('inherited-auth-token-value')
    expect(spawnedEnv(0).ANTHROPIC_API_KEY).toBeUndefined()
  })

  it('the recorded PTY state carries the flag, never the key', () => {
    const manager = makeManager()
    manager.create({ id: 's-1', ...OPTS, creditMode: 'api' }, CREDIT)
    const instances = (manager as unknown as { instances: Map<string, Record<string, unknown>> }).instances
    const { process: _proc, ...recorded } = instances.get('s-1')!
    expect(recorded.creditMode).toBe('api')
    expectNoKey(JSON.stringify(recorded), 'PtyInstance')
  })
})

describe('⏻ restart', () => {
  it('keeps API mode with the key passed again; refused without one and the running shell is kept', () => {
    const manager = makeManager()
    manager.create({ id: 'r-1', ...OPTS, creditMode: 'api' }, CREDIT)
    const first = ptySpawn.mock.results[0].value as FakePty
    expect(manager.restart('r-1', CWD, '/bin/sh', null)).toBe(false)
    expect(first.kill).not.toHaveBeenCalled()
    expect(ptySpawn).toHaveBeenCalledTimes(1)
    expect(manager.creditRestartRefusal('r-1', null)).toBe('API_KEY_UNAVAILABLE')
    expect(manager.restart('r-1', CWD, '/bin/sh', CREDIT)).toBe(true)
    expect(spawnedEnv(1).ANTHROPIC_API_KEY).toBe(FAKE_KEY)
    expect(manager.creditModeOf('r-1')).toBe('api')
  })

  it('a plain tab restarts exactly as before (no key, no refusal)', () => {
    const manager = makeManager()
    manager.create({ id: 'r-2', ...OPTS })
    expect(manager.creditRestartRefusal('r-2', null)).toBeNull()
    expect(manager.restart('r-2', CWD, '/bin/sh')).toBe(true)
    expect(spawnedEnv(1)).toEqual(spawnedEnv(0))
    expect(spawnedEnv(1).ANTHROPIC_API_KEY).toBeUndefined()
  })
})

describe('Terminal Server', () => {
  it('pty:create carries the key for the API tab only', () => {
    const manager = makeManager()
    const server = new FakeServer()
    manager.setServerProcess(server as unknown as ChildProcess)
    manager.create({ id: 'v-1', ...OPTS, creditMode: 'api' }, CREDIT)
    manager.create({ id: 'v-2', ...OPTS })
    const [api, plain] = ptyCreates(server)
    expect(api.env?.ANTHROPIC_API_KEY).toBe(FAKE_KEY)
    expect(plain.env?.ANTHROPIC_API_KEY).toBeUndefined()
    expect(logLines.some(l => l.includes('pty:create v-1 → Terminal Server creditMode=api'))).toBe(true)
  })

  it('a PTY reattached from the server list takes the tab\'s flag from the idempotent re-create; ⏻ then keeps API mode', () => {
    const manager = makeManager()
    const server = new FakeServer()
    manager.setServerProcess(server as unknown as ChildProcess)
    ;(manager as unknown as { handleReplayList(p: Array<{ id: string; pid: number; cwd: string }>): void })
      .handleReplayList([{ id: 'v-3', pid: 1, cwd: CWD }])
    // no key needed: the running shell keeps its env
    expect(manager.create({ id: 'v-3', ...OPTS, creditMode: 'api' }, null)).toBe(true)
    expect(ptyCreates(server)).toEqual([])
    expect(manager.creditModeOf('v-3')).toBe('api')
    expect(manager.restart('v-3', CWD, '/bin/sh', null)).toBe(false)
    expect(manager.restart('v-3', CWD, '/bin/sh', CREDIT)).toBe(true)
    expect(ptyCreates(server)[0].env?.ANTHROPIC_API_KEY).toBe(FAKE_KEY)
  })

  async function recover(manager: PtyManagerType, dead: FakeServer, next: FakeServer): Promise<void> {
    manager.onRequestNewServer = async () => next as unknown as ChildProcess
    dead.connected = false
    await (manager as unknown as { handleServerDeath(): Promise<void> }).handleServerDeath()
  }

  it('recovery rebuilds the API tab with the key again (asked once) and the plain tab as before', async () => {
    const creditEnv = vi.fn(async () => CREDIT)
    const manager = makeManager({ creditEnv })
    const server = new FakeServer()
    manager.setServerProcess(server as unknown as ChildProcess)
    manager.create({ id: 'w-1', ...OPTS, creditMode: 'api' }, CREDIT)
    manager.create({ id: 'w-2', ...OPTS })
    const first = Object.fromEntries(ptyCreates(server).map(msg => [msg.id, msg.env]))
    const next = new FakeServer()
    await recover(manager, server, next)
    const rebuilt = Object.fromEntries(ptyCreates(next).map(msg => [msg.id, msg.env]))
    expect(creditEnv).toHaveBeenCalledTimes(1)
    expect(rebuilt['w-1']).toEqual(first['w-1'])
    expect(rebuilt['w-1']?.ANTHROPIC_API_KEY).toBe(FAKE_KEY)
    expect(rebuilt['w-2']).toEqual(first['w-2'])
    expect(manager.creditModeOf('w-1')).toBe('api')
  })

  it('recovery without a usable key: the API tab is not rebuilt (it ends), the plain tab is', async () => {
    const emit = vi.fn()
    const manager = makeManager({ creditEnv: async () => null, emit })
    const server = new FakeServer()
    manager.setServerProcess(server as unknown as ChildProcess)
    manager.create({ id: 'w-3', ...OPTS, creditMode: 'api' }, CREDIT)
    manager.create({ id: 'w-4', ...OPTS })
    const next = new FakeServer()
    await recover(manager, server, next)
    expect(ptyCreates(next).map(msg => msg.id)).toEqual(['w-4'])
    expect(manager.isAlive('w-3')).toBe(false)
    expect(emit).toHaveBeenCalledWith('pty:exit', 'w-3', 1)
  })

  it('a manager with no key source (headless) has none', async () => {
    expect(await makeManager().resolveCreditEnv()).toBeNull()
    expect(await makeManager({ creditEnv: async () => { throw new Error('boom') } }).resolveCreditEnv()).toBeNull()
    expect(await makeManager({ creditEnv: async () => CREDIT }).resolveCreditEnv()).toEqual(CREDIT)
  })
})

describe('pty:create / pty:restart handlers', () => {
  function setup(manager: PtyManagerType, creditModeLocal?: boolean) {
    const handlers = new Map<string, SharedHandler>()
    registerPtyHandlers((channel, handler) => { handlers.set(channel, handler) }, {
      getPtyManager: () => manager,
      ...(creditModeLocal !== undefined ? { creditModeLocal } : {}),
    })
    return {
      create: (ctx: object, options: unknown) => handlers.get('pty:create')!(ctx as never, options),
      restart: (ctx: object, ...args: unknown[]) => handlers.get('pty:restart')!(ctx as never, ...args),
    }
  }
  const LOCAL = { windowId: 'w1' }

  it('a local window of the host with the key: created, the key asked for right before the spawn', async () => {
    const creditEnv = vi.fn(async () => CREDIT)
    const manager = makeManager({ creditEnv })
    const { create } = setup(manager, true)
    const result = await create(LOCAL, { id: 'h-1', ...OPTS, creditMode: 'api' })
    expect(result).toEqual({ ok: true, created: true })
    expect(creditEnv).toHaveBeenCalledTimes(1)
    expect(spawnedEnv(0).ANTHROPIC_API_KEY).toBe(FAKE_KEY)
    expectNoKey(JSON.stringify(result), 'pty:create answer')
  })

  it('a create without the flag stays synchronous and never asks for the key', () => {
    const creditEnv = vi.fn(async () => CREDIT)
    const manager = makeManager({ creditEnv })
    const { create } = setup(manager, true)
    expect(create(LOCAL, { id: 'h-2', ...OPTS })).toEqual({ ok: true, created: true })
    expect(creditEnv).not.toHaveBeenCalled()
    expect(spawnedEnv(0).ANTHROPIC_API_KEY).toBeUndefined()
  })

  it('an unknown creditMode value is dropped (a plain tab)', () => {
    const manager = makeManager({ creditEnv: async () => CREDIT })
    const { create } = setup(manager, true)
    expect(create(LOCAL, { id: 'h-3', ...OPTS, creditMode: 'API' })).toEqual({ ok: true, created: true })
    expect(spawnedEnv(0).ANTHROPIC_API_KEY).toBeUndefined()
    expect(manager.creditModeOf('h-3')).toBeUndefined()
  })

  it('a remote connection, a helper, or a host without the key (headless) → API_MODE_LOCAL_ONLY, nothing asked or spawned', async () => {
    const creditEnv = vi.fn(async () => CREDIT)
    const manager = makeManager({ creditEnv })
    const refused = { ok: false, created: false, code: 'API_MODE_LOCAL_ONLY' }
    expect(setup(manager, true).create({ windowId: null, connectionId: 'c1' }, { id: 'h-4', ...OPTS, creditMode: 'api' })).toEqual(refused)
    expect(setup(manager, true).create({ windowId: null, helper: { terminalId: 'x' } }, { id: 'h-4', ...OPTS, creditMode: 'api' })).toEqual(refused)
    expect(setup(manager).create(LOCAL, { id: 'h-4', ...OPTS, creditMode: 'api' })).toEqual(refused)
    expect(creditEnv).not.toHaveBeenCalled()
    expect(ptySpawn).not.toHaveBeenCalled()
  })

  it('no usable key → API_KEY_UNAVAILABLE; an inherited AUTH_TOKEN → AUTH_TOKEN_INHERITED (no tab either way)', async () => {
    expect(await setup(makeManager({ creditEnv: async () => null }), true).create(LOCAL, { id: 'h-5', ...OPTS, creditMode: 'api' }))
      .toEqual({ ok: false, created: false, code: 'API_KEY_UNAVAILABLE' })
    process.env.ANTHROPIC_AUTH_TOKEN = 'v'
    expect(await setup(makeManager({ creditEnv: async () => CREDIT }), true).create(LOCAL, { id: 'h-6', ...OPTS, creditMode: 'api' }))
      .toEqual({ ok: false, created: false, code: 'AUTH_TOKEN_INHERITED' })
    expect(ptySpawn).not.toHaveBeenCalled()
  })

  it('pty:restart of an API tab: refused with a code object (the shell is kept), local only; restarted with the key', async () => {
    let credit: { ANTHROPIC_API_KEY: string } | null = CREDIT
    const manager = makeManager({ creditEnv: async () => credit })
    const { create, restart } = setup(manager, true)
    await create(LOCAL, { id: 'h-7', ...OPTS, creditMode: 'api' })
    const first = ptySpawn.mock.results[0].value as FakePty
    expect(restart({ windowId: null, connectionId: 'c1' }, 'h-7', CWD, '/bin/sh')).toEqual({ ok: false, created: false, code: 'API_MODE_LOCAL_ONLY' })
    credit = null
    expect(await restart(LOCAL, 'h-7', CWD, '/bin/sh', { creditMode: 'api' })).toEqual({ ok: false, created: false, code: 'API_KEY_UNAVAILABLE' })
    expect(first.kill).not.toHaveBeenCalled()
    credit = CREDIT
    expect(await restart(LOCAL, 'h-7', CWD, '/bin/sh', { creditMode: 'api' })).toBe(true)
    expect(spawnedEnv(1).ANTHROPIC_API_KEY).toBe(FAKE_KEY)
  })

  it('pty:restart of a plain tab is unchanged (synchronous true, no key asked)', () => {
    const creditEnv = vi.fn(async () => CREDIT)
    const manager = makeManager({ creditEnv })
    const { create, restart } = setup(manager, true)
    create(LOCAL, { id: 'h-8', ...OPTS })
    expect(restart(LOCAL, 'h-8', CWD, '/bin/sh')).toBe(true)
    expect(creditEnv).not.toHaveBeenCalled()
  })
})

describe("main's proxied route (remote profile windows)", () => {
  it('refuses pty:create / pty:restart that ask for an API tab; anything else passes', () => {
    const refused = { ok: false, created: false, code: 'API_MODE_LOCAL_ONLY' }
    expect(creditModeProxyRefusal('pty:create', [{ id: 'x', creditMode: 'api' }])).toEqual(refused)
    expect(creditModeProxyRefusal('pty:restart', ['x', '/', undefined, { creditMode: 'api' }])).toEqual(refused)
    expect(creditModeProxyRefusal('pty:create', [{ id: 'x' }])).toBeNull()
    expect(creditModeProxyRefusal('pty:restart', ['x', '/', undefined, { holdInputUntilLaunch: true }])).toBeNull()
    expect(creditModeProxyRefusal('pty:write', ['x', 'data'])).toBeNull()
  })

  it('main.ts checks it before forwarding to the remote client', () => {
    const main = fs.readFileSync(path.join(__dirname, '..', 'main.ts'), 'utf8')
    const route = main.indexOf("if (route.kind === 'local') return invokeHandler(channel, args, windowId)")
    const refusal = main.indexOf('const creditRefusal = creditModeProxyRefusal(channel, args)')
    const forward = main.indexOf('if (senderClient) return senderClient.invoke(channel, args)')
    expect(route).toBeGreaterThan(0)
    expect(refusal).toBeGreaterThan(route)
    expect(forward).toBeGreaterThan(refusal)
    expect(main).toMatch(/registerPtyHandlers\(registerHandler, \{[\s\S]*?creditModeLocal: true,[\s\S]*?\}\)/)
  })
})

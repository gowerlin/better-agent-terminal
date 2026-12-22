// @vitest-environment node
/**
 * PLAN-079 W1 / T1165: a Tower's helper dispatch `--credit api` (contract K-1…K-7).
 *
 *   - builder (`createAgentPromptCommandBuilder`): 🔴 without `creditWorker` the command is byte for byte the one
 *     before T1165; with it the claude-cli command gets `-p --permission-prompts none --output-format stream-json --verbose --max-budget-usd <n>
 *     [--model <id>]` after BAT's args and the custom args, before the prompt; another agent → `creditRefusal:
 *     'not-claude'` before anything is built (no BAT MCP / hooks records)
 *   - `terminal:create-agent-command`: 🔴 without the fields nothing changes (one-argument `create`, no key asked for,
 *     same env, report, event); with them (tower capability) the PTY is an API credit tab (`creditMode: 'api'`, the
 *     key as `create`'s second argument), `CT_RUN_MODE=print` from main (the caller's dropped), the report's `credit`
 *     and the event's `creditMode`; K-2 refusals (no-key / auth-token / remote / not-claude / not-ct-exec) create
 *     nothing — no worktree either — and never fall back to the subscription; K-3: not a tower → FORBIDDEN, invalid
 *     values → INVALID_ARGS, `terminal:create-with-command` refuses the fields
 *   - with the real PtyManager (node-pty mocked): the key is in that PTY's spawn env only — not in the command, the
 *     handler answer, the event, bat-scripts events, the log or the recorded PTY state (no 8-character fragment)
 *   - `authorizeHelperInvoke`: the fields only on a tower's create-agent-command, values checked
 *   - source guards: `-p` only in the credit branch; `agentCustomArgs` / settings never carry it; W4 guard kept
 *
 * The fake key is built at run time (no full key pattern in the source, PLAN-078 principle 5).
 */
import { createRequire } from 'module'
import * as fs from 'fs'
import * as os from 'os'
import * as path from 'path'
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('electron', () => {
  throw new Error('terminal-command-handlers / pty-manager must not import electron')
})

import { logger } from '../logger'
import { agentRegistry } from '../agent-runtime/agent-registry'
import {
  createAgentPromptCommandBuilder,
  registerTerminalCommandHandlers,
  type AgentCommandSettings,
  type AgentPromptCommandOptions,
  type BuiltAgentCommand,
  type TerminalCommandHandlerDeps,
} from '../terminal-command-handlers'
import { authorizeHelperInvoke, type HelperCapability } from '../remote/helper-capability'
import type { CtWorktreeService } from '../ct-worktree'
import type { PtyManager as PtyManagerType } from '../pty-manager'
import {
  API_KEY_UNAVAILABLE,
  AUTH_TOKEN_INHERITED,
  creditWorkerPrintArgs,
  creditWorkerStdoutLine,
  parseCreditWorkerRequest,
} from '../../src/lib/credit-mode'

const ROOT = path.resolve(__dirname, '..', '..')
const FAKE_KEY = ['sk', 'ant', 'api03', 'Hp4Vt8NqWz2Lc6Xr9Bm3Ks7Jd1Fg5Ty0UeAoQiRw'].join('-')
const CREDIT = { ANTHROPIC_API_KEY: FAKE_KEY }
const FRAGMENTS = Array.from({ length: FAKE_KEY.length - 7 }, (_, i) => FAKE_KEY.slice(i, i + 8))
function expectNoKey(value: unknown, label: string): void {
  const text = typeof value === 'string' ? value : JSON.stringify(value)
  for (const fragment of FRAGMENTS) expect(text.includes(fragment), `${label} contains "${fragment}"`).toBe(false)
}

let logLines: string[] = []
beforeEach(() => {
  logLines = []
  const capture = (...args: unknown[]) => { logLines.push(args.map(a => (typeof a === 'string' ? a : JSON.stringify(a))).join(' ')) }
  vi.spyOn(logger, 'log').mockImplementation(capture)
  vi.spyOn(logger, 'warn').mockImplementation(capture)
  vi.spyOn(logger, 'error').mockImplementation(capture)
})
afterEach(() => {
  expectNoKey(logLines.join('\n'), 'logger')
  vi.restoreAllMocks()
})

// ── builder ──────────────────────────────────────────────────────────────

describe('createAgentPromptCommandBuilder: the API credit Worker branch (K-5)', () => {
  const CLAUDE_BASE = "& 'C:\\BAT\\claude.exe'"
  const mcp = vi.fn(() => ({ injected: true as const, args: "'--mcp-config=C:/d/bat-mcp/mcp.json'" }))
  function builder(settings: AgentCommandSettings | null) {
    mcp.mockClear()
    return createAgentPromptCommandBuilder({
      readSettings: () => settings,
      resolveWorkspaceAgentSettings: async () => null,
      ensureElevationApplied: async () => {},
      buildLaunchCommand: (agentId, extraArgs) => agentRegistry.buildLaunchCommand(agentId, undefined, extraArgs),
      resolveClaudeBaseCommand: async () => CLAUDE_BASE,
      batMcpLaunchArgs: mcp as unknown as NonNullable<Parameters<typeof createAgentPromptCommandBuilder>[0]['batMcpLaunchArgs']>,
      logger: { warn: vi.fn() },
    })
  }
  const settings: AgentCommandSettings = { agentCustomArgs: { 'claude-cli': '--dangerously-skip-permissions', 'codex-cli': '--yolo' } }
  const base = { skill: 'ct-exec', workorder: 'T1165', agent: 'claude-cli' }

  it('🔴 without creditWorker: the command is the one before T1165, byte for byte (pwsh and posix)', async () => {
    const pwsh = await builder(settings)({ ...base, shellFamily: 'pwsh' })
    expect(pwsh?.command).toBe(`${CLAUDE_BASE} '--mcp-config=C:/d/bat-mcp/mcp.json' --dangerously-skip-permissions '/ct-exec T1165'`)
    const posix = await builder(settings)({ ...base, shellFamily: 'posix' })
    expect(posix?.command).toBe(`${CLAUDE_BASE} '--mcp-config=C:/d/bat-mcp/mcp.json' --dangerously-skip-permissions '/ct-exec T1165'`)
    expect(pwsh?.command).not.toMatch(/ -p |output-format|max-budget-usd/)
    expect(pwsh).not.toHaveProperty('creditRefusal')
  })

  it('with creditWorker: BAT args, custom args, then -p … before the prompt', async () => {
    const r = await builder(settings)({ ...base, shellFamily: 'pwsh', creditWorker: { maxBudgetUsd: 5 } })
    expect(r?.command).toBe(`${CLAUDE_BASE} '--mcp-config=C:/d/bat-mcp/mcp.json' --dangerously-skip-permissions -p --permission-prompts none --output-format stream-json --verbose --max-budget-usd 5 '/ct-exec T1165'`)
    const m = await builder(null)({ ...base, shellFamily: 'posix', creditWorker: { maxBudgetUsd: 0.5, model: 'claude-sonnet-5-5' } })
    expect(m?.command).toBe(`${CLAUDE_BASE} '--mcp-config=C:/d/bat-mcp/mcp.json' -p --permission-prompts none --output-format stream-json --verbose --max-budget-usd 0.5 --model claude-sonnet-5-5 '/ct-exec T1165'`)
    expect(m?.agentId).toBe('claude-cli')
  })

  it('another agent → creditRefusal not-claude, nothing built (no BAT MCP / hooks records)', async () => {
    for (const agent of ['codex-cli', 'antigravity-cli', 'gemini-cli', 'claude-cli-worktree']) {
      const b = builder(settings)
      const r = await b({ ...base, agent, shellFamily: 'posix', creditWorker: { maxBudgetUsd: 5 } }) as BuiltAgentCommand
      expect(r?.creditRefusal, agent).toBe('not-claude')
      expect(r?.command, agent).toBe('')
      expect(mcp, agent).not.toHaveBeenCalled()
    }
  })

  it('creditWorkerPrintArgs / creditWorkerStdoutLine / parseCreditWorkerRequest', () => {
    expect(creditWorkerPrintArgs({ maxBudgetUsd: 5 })).toBe('-p --permission-prompts none --output-format stream-json --verbose --max-budget-usd 5')
    expect(creditWorkerPrintArgs({ maxBudgetUsd: 12.25, model: 'm.1:x-y_z' })).toBe('-p --permission-prompts none --output-format stream-json --verbose --max-budget-usd 12.25 --model m.1:x-y_z')
    expect(creditWorkerPrintArgs({ maxBudgetUsd: 1, model: 'bad model' })).toBe('-p --permission-prompts none --output-format stream-json --verbose --max-budget-usd 1')
    expect(creditWorkerStdoutLine({ maxBudgetUsd: 5 })).toBe('  credit: api (max-budget-usd 5)')
    expect(creditWorkerStdoutLine({ maxBudgetUsd: 2.5, model: 'claude-haiku-5-5' })).toBe('  credit: api (max-budget-usd 2.5, model claude-haiku-5-5)')
    expect(parseCreditWorkerRequest({ skill: 'ct-exec' })).toEqual({ requested: false })
    expect(parseCreditWorkerRequest({ credit: null, maxBudgetUsd: undefined })).toEqual({ requested: false })
    expect(parseCreditWorkerRequest({ credit: 'api' })).toEqual({ requested: true, ok: true, spec: { maxBudgetUsd: 5 } })
    expect(parseCreditWorkerRequest({ credit: 'api', maxBudgetUsd: 100, model: 'x' })).toEqual({ requested: true, ok: true, spec: { maxBudgetUsd: 100, model: 'x' } })
    for (const bad of [{ credit: 'API' }, { credit: 'subscription' }, { maxBudgetUsd: 3 }, { model: 'x' }, { credit: 'api', maxBudgetUsd: 0 },
      { credit: 'api', maxBudgetUsd: 100.01 }, { credit: 'api', maxBudgetUsd: '5' }, { credit: 'api', maxBudgetUsd: Number.NaN },
      { credit: 'api', model: '-x' }, { credit: 'api', model: 'a'.repeat(129) }, { credit: 'api', model: 5 }]) {
      expect(parseCreditWorkerRequest(bad), JSON.stringify(bad)).toMatchObject({ requested: true, ok: false })
    }
  })
})

// ── handler with a fake PTY manager ──────────────────────────────────────

const TOWER_CTX = { windowId: null, connectionId: 'helper', helper: { terminalId: 'tower-1', role: 'tower' as const } }
const DISPATCH = {
  id: 'worker-1',
  cwd: path.resolve('/w/repo'),
  shell: '/bin/sh',
  skill: 'ct-exec',
  workorder: 'T1165',
  reportLanding: true,
  customEnv: { MSYS_NO_PATHCONV: '1', BAT_TOWER_TERMINAL_ID: 'tower-1', CT_MODE: 'yolo', CT_INTERACTIVE: '0' },
}

interface CreateArgs { options: Record<string, unknown>; argCount: number; credit: unknown }

/** T1167 (C-3): settings.json with the switch on (W1 / W2 tests run with it on; `disabled` is tested in api-credit-worker-w3.test.ts). */
const SWITCH_ON = { apiCreditWorkerEnabled: true } as unknown as ReturnType<TerminalCommandHandlerDeps['readPersistedSettingsSync']>

function setupHandlers(opts: {
  holdsKey?: boolean
  credit?: typeof CREDIT | null
  refusal?: string | null
  build?: (o: AgentPromptCommandOptions) => BuiltAgentCommand | null
  createThrows?: unknown
  noCreditApi?: boolean
  /** T1167: the settings.json the handler reads (default: the switch on). */
  settings?: ReturnType<TerminalCommandHandlerDeps['readPersistedSettingsSync']>
} = {}) {
  const handlers = new Map<string, (ctx: unknown, ...args: unknown[]) => unknown>()
  const creates: CreateArgs[] = []
  const emitted: Array<{ channel: string; payload: Record<string, unknown> }> = []
  const events: Array<{ event: string; payload: Record<string, unknown> }> = []
  const builds: AgentPromptCommandOptions[] = []
  const writes: string[] = []
  const order: string[] = []
  const resolveCreditEnv = vi.fn(async () => { order.push('key'); return opts.credit === undefined ? CREDIT : opts.credit })
  const creditSpawnRefusal = vi.fn((credit: unknown) => (opts.refusal !== undefined ? opts.refusal : credit ? null : API_KEY_UNAVAILABLE))
  const prepare = vi.fn(async () => {
    order.push('prepare')
    return { ok: true as const, record: { path: '/w/.bat-worktrees/repo/T1165', branch: 'ct/T1165', base: 'b'.repeat(40), mainCheckout: '/w/repo', workorder: 'T1165' }, reused: false, createdBranch: true, cwd: '/w/.bat-worktrees/repo/T1165' }
  })
  const ptyManager = {
    isAlive: () => false,
    create: vi.fn((...args: unknown[]) => {
      order.push('create')
      if (opts.createThrows) throw opts.createThrows
      creates.push({ options: args[0] as Record<string, unknown>, argCount: args.length, credit: args[1] })
      return true
    }),
    write: vi.fn(),
    writeDispatchCommand: vi.fn((_id: string, command: string) => { writes.push(command) }),
    ...(opts.noCreditApi ? {} : {
      holdsApiCreditKey: () => opts.holdsKey !== false,
      resolveCreditEnv,
      creditSpawnRefusal,
    }),
  }
  const deps: TerminalCommandHandlerDeps = {
    registerHandler: (channel, handler) => { handlers.set(channel, handler as (ctx: unknown, ...args: unknown[]) => unknown) },
    getPtyManager: () => ptyManager as unknown as ReturnType<TerminalCommandHandlerDeps['getPtyManager']>,
    emit: (channel, payload) => { emitted.push({ channel, payload: payload as Record<string, unknown> }) },
    readPersistedSettingsSync: () => (opts.settings === undefined ? SWITCH_ON : opts.settings),
    buildAgentPromptCommand: async (o) => {
      builds.push(o)
      if (opts.build) return opts.build(o)
      const print = o.creditWorker ? ` ${creditWorkerPrintArgs(o.creditWorker)}` : ''
      return { command: `claude --name=w${print} '/${o.skill} ${o.workorder}'`, agentId: 'claude-cli', prompt: `/${o.skill} ${o.workorder}`, prefixNormalized: false }
    },
    pickWhitelistedEnv: env => ({ ...(env ?? {}) }),
    mirrorToBatScripts: (event, payload) => { events.push({ event, payload }) },
    logger,
    setTimeout: (cb: () => void) => { cb(); return 0 },
    ctWorktree: { prepare } as unknown as CtWorktreeService,
  }
  registerTerminalCommandHandlers(deps)
  const invoke = (channel: string, ctx: unknown, ...args: unknown[]) => Promise.resolve(handlers.get(channel)!(ctx, ...args))
  return { invoke, creates, emitted, events, builds, writes, order, prepare, resolveCreditEnv, creditSpawnRefusal, ptyManager }
}

describe('terminal:create-agent-command without --credit (🔴 unchanged)', () => {
  it('one-argument create, no key asked for, env / report / event as before', async () => {
    const h = setupHandlers()
    const result = await h.invoke('terminal:create-agent-command', TOWER_CTX, DISPATCH) as Record<string, unknown>
    expect(h.creates).toHaveLength(1)
    expect(h.creates[0].argCount).toBe(1)
    expect(h.creates[0].options).toEqual({
      id: 'worker-1', cwd: DISPATCH.cwd, type: 'terminal', shell: '/bin/sh', customEnv: DISPATCH.customEnv,
      workspaceId: undefined, workorder: 'T1165', agentPreset: 'claude-cli',
    })
    expect(h.resolveCreditEnv).not.toHaveBeenCalled()
    expect(h.creditSpawnRefusal).not.toHaveBeenCalled()
    expect(h.builds[0]).not.toHaveProperty('creditWorker')
    expect(h.writes).toEqual(["claude --name=w '/ct-exec T1165'\r"])
    expect(result).not.toHaveProperty('credit')
    expect(Object.keys(result).sort()).toEqual(['agent', 'ok', 'terminalId', 'workspace'])
    const created = h.emitted.find(e => e.channel === 'terminal:created-externally')!.payload
    expect(created).not.toHaveProperty('creditMode')
    expect(h.events.map(e => e.event)).not.toContain('credit-worker')
  })

  it('a window / worker sending nothing credit-related is unaffected too (no FORBIDDEN without the fields)', async () => {
    const h = setupHandlers()
    expect(await h.invoke('terminal:create-agent-command', { windowId: 'w1' }, DISPATCH)).toMatchObject({ ok: true })
    expect(h.creates[0].argCount).toBe(1)
  })
})

describe('terminal:create-agent-command --credit api (K-4 / K-5 / K-6)', () => {
  it('an API credit Worker: creditMode api + the key as create\'s 2nd argument, CT_RUN_MODE=print, report and event', async () => {
    const h = setupHandlers()
    const request = { ...DISPATCH, customEnv: { ...DISPATCH.customEnv, CT_RUN_MODE: 'interactive' }, credit: 'api', maxBudgetUsd: 3, model: 'claude-sonnet-5-5' }
    const result = await h.invoke('terminal:create-agent-command', TOWER_CTX, request) as Record<string, unknown>
    expect(h.order).toEqual(['key', 'create'])
    expect(h.creates).toHaveLength(1)
    expect(h.creates[0].argCount).toBe(2)
    expect(h.creates[0].credit).toEqual(CREDIT)
    expect(h.creates[0].options).toMatchObject({ creditMode: 'api', agentPreset: 'claude-cli', workorder: 'T1165' })
    expect(h.creates[0].options.customEnv).toEqual({
      MSYS_NO_PATHCONV: '1', BAT_TOWER_TERMINAL_ID: 'tower-1', CT_MODE: 'yolo', CT_INTERACTIVE: '0', CT_RUN_MODE: 'print',
    })
    expect(h.builds[0].creditWorker).toEqual({ maxBudgetUsd: 3, model: 'claude-sonnet-5-5' })
    expect(h.writes).toEqual(["claude --name=w -p --permission-prompts none --output-format stream-json --verbose --max-budget-usd 3 --model claude-sonnet-5-5 '/ct-exec T1165'\r"])
    expect(result).toMatchObject({ ok: true, terminalId: 'worker-1', credit: { mode: 'api', maxBudgetUsd: 3, model: 'claude-sonnet-5-5' } })
    expect(h.emitted.find(e => e.channel === 'terminal:created-externally')!.payload).toMatchObject({ id: 'worker-1', creditMode: 'api', workorder: 'T1165' })
    expect(h.events.find(e => e.event === 'credit-worker')!.payload).toMatchObject({ credit: 'api', created: true, maxBudgetUsd: 3, model: 'claude-sonnet-5-5' })
    // 🔴 the key: only `create`'s second argument
    expectNoKey(result, 'report')
    expectNoKey(h.emitted, 'events')
    expectNoKey(h.events, 'bat-scripts')
    expectNoKey(h.creates.map(c => c.options), 'create options')
    expectNoKey(h.writes, 'command')
  })

  it('the default budget (5) when none is given; works with --isolation worktree (key checked before the worktree)', async () => {
    const h = setupHandlers()
    const result = await h.invoke('terminal:create-agent-command', TOWER_CTX, { ...DISPATCH, credit: 'api', isolation: 'worktree' }) as Record<string, unknown>
    expect(h.order).toEqual(['key', 'prepare', 'create'])
    expect(h.builds[0].creditWorker).toEqual({ maxBudgetUsd: 5 })
    expect(h.creates[0].options.customEnv).toMatchObject({ CT_RUN_MODE: 'print', CT_HOME: '/w/repo', CT_WORKTREE_BRANCH: 'ct/T1165' })
    expect(h.creates[0].options).toMatchObject({ creditMode: 'api', worktree: { branch: 'ct/T1165' } })
    expect(result).toMatchObject({ credit: { mode: 'api', maxBudgetUsd: 5 }, worktree: { branch: 'ct/T1165' } })
  })
})

describe('K-2 refusals: nothing created (no worktree), never on the subscription', () => {
  const expectRefused = (result: unknown, reason: string, h: ReturnType<typeof setupHandlers>) => {
    expect(result).toMatchObject({ ok: false, code: 'CREDIT_UNAVAILABLE', reason })
    expect((result as { error: string }).error).toMatch(/^API credit Worker not created: /)
    expect(h.creates, reason).toHaveLength(0)
    expect(h.prepare, reason).not.toHaveBeenCalled()
    expect(h.writes, reason).toEqual([])
    expect(h.emitted.filter(e => e.channel === 'terminal:created-externally'), reason).toEqual([])
    expect(h.events.find(e => e.event === 'ipc-result')?.payload).toMatchObject({ result: false, reason: 'CREDIT_UNAVAILABLE', creditReason: reason })
  }
  const CREDIT_DISPATCH = { ...DISPATCH, credit: 'api', isolation: 'worktree' }

  it('no-key: no stored key (W2 API_KEY_UNAVAILABLE)', async () => {
    const h = setupHandlers({ credit: null })
    expectRefused(await h.invoke('terminal:create-agent-command', TOWER_CTX, CREDIT_DISPATCH), 'no-key', h)
  })

  it('auth-token: an ANTHROPIC_AUTH_TOKEN would be inherited (W2 AUTH_TOKEN_INHERITED); the caller env is checked', async () => {
    const h = setupHandlers({ refusal: AUTH_TOKEN_INHERITED })
    expectRefused(await h.invoke('terminal:create-agent-command', TOWER_CTX, CREDIT_DISPATCH), 'auth-token', h)
    expect(h.creditSpawnRefusal).toHaveBeenCalledWith(CREDIT, CREDIT_DISPATCH.customEnv)
  })

  it('auth-token / no-key thrown by PtyManager.create (the W2 guard) → refused, not thrown', async () => {
    const h = setupHandlers({ createThrows: Object.assign(new Error('API credit tab refused'), { code: AUTH_TOKEN_INHERITED }) })
    expect(await h.invoke('terminal:create-agent-command', TOWER_CTX, { ...DISPATCH, credit: 'api' })).toMatchObject({ code: 'CREDIT_UNAVAILABLE', reason: 'auth-token' })
    const other = setupHandlers({ createThrows: new Error('PTY limit') })
    await expect(other.invoke('terminal:create-agent-command', TOWER_CTX, { ...DISPATCH, credit: 'api' })).rejects.toThrow('PTY limit')
  })

  it('remote: a host without the key (headless: no holdsApiCreditKey / false) — no key asked for, nothing created', async () => {
    for (const h of [setupHandlers({ holdsKey: false }), setupHandlers({ noCreditApi: true })]) {
      expectRefused(await h.invoke('terminal:create-agent-command', TOWER_CTX, CREDIT_DISPATCH), 'remote', h)
      expect(h.resolveCreditEnv).not.toHaveBeenCalled()
      // T1167 (C-3): not-claude is checked first (the builder runs), then remote
      expect(h.builds).toHaveLength(1)
    }
  })

  it('not-claude: the builder refuses another agent', async () => {
    const h = setupHandlers({ build: o => ({ command: '', agentId: 'codex-cli', prompt: '', prefixNormalized: false, ...(o.creditWorker ? { creditRefusal: 'not-claude' as const } : {}) }) })
    expectRefused(await h.invoke('terminal:create-agent-command', TOWER_CTX, { ...CREDIT_DISPATCH, agent: 'codex-cli' }), 'not-claude', h)
    expect(h.resolveCreditEnv).not.toHaveBeenCalled()
  })

  // ── PLAN-079 W3 / T1167 (C-3): disabled and the check order ─────────────────────────────────────
  it('T1167 disabled: the switch off (default / false / not exactly true) → refused, no key asked for, nothing created', async () => {
    const off = [null, {}, { apiCreditWorkerEnabled: false }, { apiCreditWorkerEnabled: 'true' }, { apiCreditWorkerEnabled: 1 }]
    for (const settings of off) {
      const h = setupHandlers({ settings: settings as unknown as typeof SWITCH_ON })
      expectRefused(await h.invoke('terminal:create-agent-command', TOWER_CTX, CREDIT_DISPATCH), 'disabled', h)
      expect(h.resolveCreditEnv, JSON.stringify(settings)).not.toHaveBeenCalled()
    }
  })

  it('T1167 check order: not-ct-exec → not-claude → remote → disabled → no-key / auth-token', async () => {
    const off = { apiCreditWorkerEnabled: false } as unknown as typeof SWITCH_ON
    // not-ct-exec before everything (switch off, no key, another agent)
    const a = setupHandlers({ settings: off, holdsKey: false, credit: null })
    expectRefused(await a.invoke('terminal:create-agent-command', TOWER_CTX, { ...CREDIT_DISPATCH, skill: 'ct-done', isolation: undefined }), 'not-ct-exec', a)
    // not-claude before remote and disabled
    const notClaude = (o: AgentPromptCommandOptions) => ({ command: '', agentId: 'codex-cli', prompt: '', prefixNormalized: false, ...(o.creditWorker ? { creditRefusal: 'not-claude' as const } : {}) })
    const b = setupHandlers({ settings: off, holdsKey: false, build: notClaude })
    expectRefused(await b.invoke('terminal:create-agent-command', TOWER_CTX, { ...CREDIT_DISPATCH, agent: 'codex-cli' }), 'not-claude', b)
    // remote before disabled
    const c = setupHandlers({ settings: off, holdsKey: false })
    expectRefused(await c.invoke('terminal:create-agent-command', TOWER_CTX, CREDIT_DISPATCH), 'remote', c)
    // disabled before no-key / auth-token (the key is not even asked for)
    for (const h of [setupHandlers({ settings: off, credit: null }), setupHandlers({ settings: off, refusal: AUTH_TOKEN_INHERITED })]) {
      expectRefused(await h.invoke('terminal:create-agent-command', TOWER_CTX, CREDIT_DISPATCH), 'disabled', h)
      expect(h.resolveCreditEnv).not.toHaveBeenCalled()
    }
    // the switch on → no-key / auth-token as before
    const d = setupHandlers({ credit: null })
    expectRefused(await d.invoke('terminal:create-agent-command', TOWER_CTX, CREDIT_DISPATCH), 'no-key', d)
  })

  it('T1167 🔴 the switch does not change a dispatch without --credit (same create, command, report, events)', async () => {
    const off = setupHandlers({ settings: null })
    const on = setupHandlers()
    const r1 = await off.invoke('terminal:create-agent-command', TOWER_CTX, DISPATCH)
    const r2 = await on.invoke('terminal:create-agent-command', TOWER_CTX, DISPATCH)
    expect(r1).toEqual(r2)
    expect(off.creates).toEqual(on.creates)
    expect(off.writes).toEqual(on.writes)
    expect(off.emitted).toEqual(on.emitted)
    expect(off.events).toEqual(on.events)
    expect(off.resolveCreditEnv).not.toHaveBeenCalled()
  })

  it('not-ct-exec: ct-done, a prompt, and the create-with-command channel', async () => {
    const h = setupHandlers()
    expectRefused(await h.invoke('terminal:create-agent-command', TOWER_CTX, { ...CREDIT_DISPATCH, skill: 'ct-done', isolation: undefined }), 'not-ct-exec', h)
    const p = setupHandlers()
    const { skill: _s, workorder: _w, ...noSkill } = DISPATCH
    expectRefused(await p.invoke('terminal:create-agent-command', TOWER_CTX, { ...noSkill, prompt: '/ct-exec T1165', credit: 'api' }), 'not-ct-exec', p)
    const raw = setupHandlers()
    for (const payload of [{ credit: 'api' }, { maxBudgetUsd: 5 }, { creditMode: 'api' }]) {
      expect(await raw.invoke('terminal:create-with-command', TOWER_CTX, { id: 'raw-1', cwd: DISPATCH.cwd, command: 'claude -p hi', ...payload }))
        .toMatchObject({ ok: false, code: 'CREDIT_UNAVAILABLE', reason: 'not-ct-exec' })
    }
    expect(raw.creates).toHaveLength(0)
  })
})

describe('K-3 / K-1 in the handler', () => {
  it('only a tower capability (a worker, a window, a server-token client → FORBIDDEN; nothing created)', async () => {
    for (const ctx of [{ windowId: 'w1' }, { windowId: null, connectionId: 'c1' }, { windowId: null, connectionId: 'h', helper: { terminalId: 'w', role: 'worker' } },
      { windowId: null, connectionId: 'h', helper: { terminalId: 'r', role: 'restricted' } }]) {
      const h = setupHandlers()
      expect(await h.invoke('terminal:create-agent-command', ctx, { ...DISPATCH, credit: 'api' }), JSON.stringify(ctx)).toMatchObject({ ok: false, code: 'FORBIDDEN' })
      expect(h.creates).toHaveLength(0)
      expect(h.resolveCreditEnv).not.toHaveBeenCalled()
    }
  })

  it('invalid values → INVALID_ARGS (a usage error: exit 1), nothing created', async () => {
    for (const bad of [{ credit: 'subscription' }, { maxBudgetUsd: 2 }, { model: 'x' }, { credit: 'api', maxBudgetUsd: 500 }, { credit: 'api', model: 'a b' }]) {
      const h = setupHandlers()
      expect(await h.invoke('terminal:create-agent-command', TOWER_CTX, { ...DISPATCH, ...bad }), JSON.stringify(bad)).toMatchObject({ ok: false, code: 'INVALID_ARGS' })
      expect(h.creates).toHaveLength(0)
    }
  })
})

// ── the real PtyManager (node-pty mocked) ─────────────────────────────────

class FakePty {
  onData = vi.fn()
  onExit = vi.fn()
  kill = vi.fn()
  write = vi.fn()
  resize = vi.fn()
}
const ptySpawn = vi.fn((_shell: string, _args: string[], _opts: { env: Record<string, string> }) => new FakePty())
let PtyManager: typeof PtyManagerType

describe('with the real PtyManager: the key is in that PTY\'s env only', () => {
  beforeAll(async () => {
    const req = createRequire(path.resolve(__dirname, '..', 'pty-manager.ts'))
    const resolved = req.resolve('@lydell/node-pty')
    req.cache[resolved] = { id: resolved, filename: resolved, loaded: true, exports: { spawn: ptySpawn } } as unknown as NodeJS.Module
    ;({ PtyManager } = await import('../pty-manager'))
  })

  // CT_RUN_MODE: an API credit Worker tab runs the suite with CT_RUN_MODE=print, which the real PtyManager would inherit (T1174).
  const SAVED = ['ANTHROPIC_API_KEY', 'ANTHROPIC_AUTH_TOKEN', 'CT_RUN_MODE'] as const
  const saved: Record<string, string | undefined> = {}
  let dataDir: string
  let manager: PtyManagerType | null = null
  beforeEach(() => {
    ptySpawn.mockClear()
    for (const key of SAVED) { saved[key] = process.env[key]; delete process.env[key] }
    dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 't1165-'))
  })
  afterEach(() => {
    manager?.dispose()
    manager = null
    for (const key of SAVED) { if (saved[key] === undefined) delete process.env[key]; else process.env[key] = saved[key] }
    fs.rmSync(dataDir, { recursive: true, force: true })
  })

  function setup(creditEnv: (() => Promise<typeof CREDIT | null>) | undefined) {
    manager = new PtyManager({ emit: vi.fn(), dataDir, ...(creditEnv ? { creditEnv } : {}) })
    const handlers = new Map<string, (ctx: unknown, ...args: unknown[]) => unknown>()
    const emitted: unknown[] = []
    const events: unknown[] = []
    const m = manager
    registerTerminalCommandHandlers({
      registerHandler: (channel, handler) => { handlers.set(channel, handler as (ctx: unknown, ...args: unknown[]) => unknown) },
      getPtyManager: () => m as unknown as ReturnType<TerminalCommandHandlerDeps['getPtyManager']>,
      emit: (_channel, payload) => { emitted.push(payload) },
      readPersistedSettingsSync: () => SWITCH_ON,
      buildAgentPromptCommand: async o => ({ command: `claude${o.creditWorker ? ` ${creditWorkerPrintArgs(o.creditWorker)}` : ''} '/ct-exec T1165'`, agentId: 'claude-cli', prompt: '', prefixNormalized: false }),
      pickWhitelistedEnv: env => ({ ...(env ?? {}) }),
      mirrorToBatScripts: (event, payload) => { events.push({ event, payload }) },
      logger,
      setTimeout: (cb: () => void) => { cb(); return 0 },
    })
    const invoke = (...args: unknown[]) => Promise.resolve(handlers.get('terminal:create-agent-command')!(TOWER_CTX, ...args))
    return { invoke, emitted, events, manager: m }
  }
  const spawnedEnv = (call = 0): Record<string, string> => ptySpawn.mock.calls[call][2].env

  it('API credit Worker: ANTHROPIC_API_KEY + CT_RUN_MODE in the spawn env; nowhere else', async () => {
    const h = setup(async () => CREDIT)
    const result = await h.invoke({ ...DISPATCH, credit: 'api' })
    expect(result).toMatchObject({ ok: true, credit: { mode: 'api', maxBudgetUsd: 5 } })
    expect(spawnedEnv().ANTHROPIC_API_KEY).toBe(FAKE_KEY)
    expect(spawnedEnv().CT_RUN_MODE).toBe('print')
    expect(spawnedEnv().CT_MODE).toBe('yolo')
    expect(h.manager.creditModeOf('worker-1')).toBe('api')
    expectNoKey(result, 'report')
    expectNoKey(h.emitted, 'created-externally')
    expectNoKey(h.events, 'bat-scripts')
    const instance = (h.manager as unknown as { instances: Map<string, Record<string, unknown>> }).instances.get('worker-1')!
    expectNoKey(JSON.stringify(instance, (key, value) => (key === 'process' ? undefined : value)), 'PtyInstance')
    // the command typed into the shell carries -p, never the key
    const typed = (instance.process as FakePty).write.mock.calls.map(c => String(c[0])).join('')
    expect(typed).toContain('-p --permission-prompts none --output-format stream-json --verbose --max-budget-usd 5')
    expectNoKey(typed, 'typed command')
  })

  it('🔴 without --credit: the spawn env is the same as before (no key even with a key source), no CT_RUN_MODE', async () => {
    const withKey = setup(async () => CREDIT)
    await withKey.invoke(DISPATCH)
    const first = spawnedEnv(0)
    withKey.manager.dispose()
    const withoutKey = setup(undefined)
    await withoutKey.invoke(DISPATCH)
    const strip = (env: Record<string, string>) => Object.fromEntries(Object.entries(env).filter(([k]) => !/^BAT_(REMOTE_TOKEN|HELPER|USER_DATA|REMOTE_PORT)/.test(k)))
    expect(strip(first)).toEqual(strip(spawnedEnv(1)))
    expect(first.ANTHROPIC_API_KEY).toBeUndefined()
    expect(first.CT_RUN_MODE).toBeUndefined()
  })

  it('headless (a PtyManager without creditEnv) → remote, nothing spawned', async () => {
    const h = setup(undefined)
    expect(await h.invoke({ ...DISPATCH, credit: 'api' })).toMatchObject({ code: 'CREDIT_UNAVAILABLE', reason: 'remote' })
    expect(ptySpawn).not.toHaveBeenCalled()
  })

  it('no-key / auth-token through the real W2 checks → nothing spawned', async () => {
    const none = setup(async () => null)
    expect(await none.invoke({ ...DISPATCH, credit: 'api' })).toMatchObject({ code: 'CREDIT_UNAVAILABLE', reason: 'no-key' })
    none.manager.dispose()
    process.env.ANTHROPIC_AUTH_TOKEN = 'inherited'
    const token = setup(async () => CREDIT)
    expect(await token.invoke({ ...DISPATCH, credit: 'api' })).toMatchObject({ code: 'CREDIT_UNAVAILABLE', reason: 'auth-token' })
    expect(ptySpawn).not.toHaveBeenCalled()
  })
})

// ── helper capability ───────────────────────────────────────────────────

describe('authorizeHelperInvoke (K-3)', () => {
  const cap = (role: HelperCapability['role']): HelperCapability => ({ terminalId: 'tower-1', role, ...(role === 'worker' ? { towerId: 'tower-0' } : {}) } as HelperCapability)
  const ctx = { isTerminalAlive: () => false, isKnownAgent: () => true }
  const payload = (extra: Record<string, unknown>) => [{ id: 'w-9', cwd: '/w', skill: 'ct-exec', workorder: 'T1165', customEnv: { BAT_TOWER_TERMINAL_ID: 'tower-1' }, ...extra }]

  it('a tower: create-agent-command with valid fields is allowed; without fields as before', () => {
    expect(authorizeHelperInvoke(cap('tower'), 'terminal:create-agent-command', payload({ credit: 'api', maxBudgetUsd: 2, model: 'claude-haiku-5-5' }), ctx)).toEqual({ ok: true })
    expect(authorizeHelperInvoke(cap('tower'), 'terminal:create-agent-command', payload({}), ctx)).toEqual({ ok: true })
  })

  it('invalid values, raw command mode, a worker → denied', () => {
    for (const bad of [{ credit: 'sub' }, { maxBudgetUsd: 2 }, { credit: 'api', maxBudgetUsd: 0 }, { credit: 'api', model: 'a b' }]) {
      expect(authorizeHelperInvoke(cap('tower'), 'terminal:create-agent-command', payload(bad), ctx), JSON.stringify(bad)).toEqual({ ok: false, reason: 'invalid-credit' })
    }
    expect(authorizeHelperInvoke(cap('tower'), 'terminal:create-with-command', [{ id: 'w-9', cwd: '/w', command: 'claude', credit: 'api' }], ctx)).toEqual({ ok: false, reason: 'credit-not-allowed' })
    expect(authorizeHelperInvoke(cap('worker'), 'terminal:create-agent-command', payload({ credit: 'api' }), ctx)).toMatchObject({ ok: false })
  })
})

// ── source guards ───────────────────────────────────────────────────────

describe('source guards (T1165)', () => {
  const read = (rel: string) => fs.readFileSync(path.join(ROOT, rel), 'utf8')
  const walk = (dir: string): string[] => fs.readdirSync(path.join(ROOT, dir), { withFileTypes: true }).flatMap(e => {
    const rel = path.posix.join(dir, e.name)
    if (e.isDirectory()) return e.name === '__tests__' || e.name === 'node_modules' ? [] : walk(rel)
    return /\.(ts|tsx|mjs)$/.test(e.name) ? [rel] : []
  })

  it('-p / stream-json only in the credit Worker args (src/lib/credit-mode.ts), used only by the builder\'s credit branch', () => {
    const files = [...walk('src'), ...walk('electron'), ...walk('scripts')]
    // the code that builds the args (a template literal / string with the budget after it); comments and help text
    // may name the flags
    const builds = files.filter(f => /[`'"]-p --permission-prompts none --output-format stream-json --verbose --max-budget-usd \$\{/.test(read(f)))
    expect(builds).toEqual(['src/lib/credit-mode.ts'])
    const otherPrint = files.filter(f => f !== 'src/lib/credit-mode.ts' && /[`'"][^`'"\n]*\s-p\s[^`'"\n]*--output-format/.test(read(f).replace(/^\s*(\/\/|\*).*$/gm, '')))
    expect(otherPrint).toEqual(['scripts/bat-terminal.mjs']) // its --help text only (HELP_TEXT)
    expect(read('scripts/bat-terminal.mjs')).not.toMatch(/invokePayload[^\n]*-p /)
    const users = files.filter(f => /\bcreditWorkerPrintArgs\(/.test(read(f)))
    expect(users.sort()).toEqual(['electron/terminal-command-handlers.ts', 'src/lib/credit-mode.ts'])
    const handlers = read('electron/terminal-command-handlers.ts')
    expect(handlers.match(/creditWorkerPrintArgs\(/g)).toHaveLength(1)
    const at = handlers.indexOf('creditWorkerPrintArgs(opts.creditWorker)')
    expect(at).toBeGreaterThan(handlers.indexOf('export function createAgentPromptCommandBuilder'))
    expect(handlers.slice(at - 120, at)).toMatch(/opts\.creditWorker && !opts\.resume \?/)
  })

  it('agentCustomArgs / settings / workspace launch settings never carry the credit Worker args or flag', () => {
    for (const f of ['src/lib/agent-launch-settings.ts', 'src/stores/settings-store.ts', 'electron/dispatch-workspace.ts']) {
      const src = read(f)
      expect(src, f).not.toMatch(/creditWorker|max-budget-usd|CT_RUN_MODE/)
    }
  })

  it('the panel ▶ dispatch and the W4 workspace default stay out of helper dispatch', () => {
    expect(read('src/utils/control-tower-launch.ts')).toMatch(/creditMode\?: never/)
    for (const f of walk('electron')) expect(read(f), f).not.toMatch(/defaultCreditMode/)
    expect(read('electron/terminal-command-handlers.ts')).not.toMatch(/workspaceDefaultCreditMode/)
  })

  it('K-7 → W3 (T1167, C-1): only whoami (declared Towers) and the MCP description declare apiCreditWorker; never --set-role / the helper', () => {
    for (const f of ['electron/terminal-query-handlers.ts', 'scripts/bat-mcp.mjs']) expect(read(f), f).toMatch(/apiCreditWorker/)
    for (const f of ['electron/terminal-role.ts', 'scripts/bat-terminal.mjs']) expect(read(f), f).not.toMatch(/apiCreditWorker/)
  })

  it('no full key pattern in sources, tests or docs', () => {
    const pattern = new RegExp(['sk', 'ant', '[A-Za-z0-9_-]{20,}'].join('-'))
    for (const f of [...walk('src'), ...walk('electron'), ...walk('scripts'), 'electron/__tests__/api-credit-worker-dispatch.test.ts', 'scripts/__tests__/bat-terminal-credit.test.mjs', 'docs/agent-guide/api-credit-mode.md']) {
      expect(pattern.test(read(f)), f).toBe(false)
    }
  })
})

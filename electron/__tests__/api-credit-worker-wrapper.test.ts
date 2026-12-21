// @vitest-environment node
/**
 * PLAN-079 W2 / T1166: the API credit Worker wrapper (contract C-5 / C-6, D1041) — main side.
 *
 *   - builder: with `creditWorker` and `creditWorkerWrapper`, the W1 claude command runs under
 *     `<node> <wrapper> --workorder <ID> --claude <claude> …` (claude's arguments unchanged, same order; pwsh drops `& `);
 *     🔴 without `creditWorker` the command is unchanged even with the wrapper dep; no dep → the W1 command
 *   - `terminal:report-api-cost`: the caller's own tab only (`ctx.helper`), values checked at run time, an API credit
 *     Worker only (other tabs NOT_FOUND), the log carries codes and numbers
 *   - the real PtyManager: `apiCost` stored on an API credit Worker only, `isApiCostPending` = reported `final: false`,
 *     gone when the PTY ends; `terminal:get-state` carries `apiCost` for that tab only (no key on other tabs)
 *   - `authorizeHelperInvoke`: worker capability only, payload must be an object
 *   - `WorkerCloseScheduler` (C-6 ②): a due close waits for `final: true`, then the usual quiet wait; at most 30 min;
 *     the PTY ending → skipped with a log line; other tabs and the request's answer unchanged
 *   - source guards: main / headless wiring, the channel is not proxied, both helper lists name the wrapper
 *   - 🔴 no 8-character fragment of a fake key in answers, logs or bat-scripts events
 *
 * The fake key is built at run time (no full key pattern in the source, PLAN-078 principle 5).
 */
import { createRequire } from 'module'
import * as fs from 'fs'
import * as os from 'os'
import * as path from 'path'
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('electron', () => {
  throw new Error('terminal-command-handlers / pty-manager / close-worker must not import electron')
})

import { logger } from '../logger'
import { agentRegistry } from '../agent-runtime/agent-registry'
import {
  claudeLaunchAsArgument,
  createAgentPromptCommandBuilder,
  creditWorkerWrapperCommand,
  registerTerminalCommandHandlers,
  type AgentCommandSettings,
  type TerminalCommandHandlerDeps,
} from '../terminal-command-handlers'
import { registerTerminalQueryHandlers } from '../terminal-query-handlers'
import { authorizeHelperInvoke, HELPER_CHANNEL_ROLES, type HelperCapability } from '../remote/helper-capability'
import { CLOSE_REQUESTED_CHANNEL, CLOSE_WORKER_IDLE_MS, WorkerCloseScheduler, type CloseWorkerPtyManager } from '../close-worker'
import type { PtyManager as PtyManagerType } from '../pty-manager'
import type { HandlerContext } from '../remote/handler-registry'
import {
  API_COST_REPORT_CHANNEL,
  API_WORKER_CLOSE_MAX_WAIT_MS,
  API_WORKER_REASONS,
  CREDIT_WORKER_WRAPPER_SCRIPT,
  creditWorkerPrintArgs,
  parseApiCostReport,
} from '../../src/lib/credit-mode'

const ROOT = path.resolve(__dirname, '..', '..')
const read = (rel: string) => fs.readFileSync(path.join(ROOT, rel), 'utf8')
const FAKE_KEY = ['sk', 'ant', 'api03', 'Zq8Lw3Rt6Yp1Mn4Vb7Xc2Kd9Hf5Gs0JeAuIoPa'].join('-')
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

describe('createAgentPromptCommandBuilder: the wrapper around the API credit Worker (T1166)', () => {
  const CLAUDE_PWSH = "& 'C:\\BAT\\claude.exe'"
  const CLAUDE_POSIX = "'/opt/bat/claude'"
  const WRAPPER = { node: 'node', script: 'C:\\BAT\\resources\\scripts\\bat-p-worker.mjs' }
  const mcp = vi.fn(() => ({ injected: true as const, args: "'--mcp-config=C:/d/bat-mcp/mcp.json'" }))
  function builder(settings: AgentCommandSettings | null, claudeBase: string, wrapper: (() => typeof WRAPPER | null) | undefined) {
    return createAgentPromptCommandBuilder({
      readSettings: () => settings,
      resolveWorkspaceAgentSettings: async () => null,
      ensureElevationApplied: async () => {},
      buildLaunchCommand: (agentId, extraArgs) => agentRegistry.buildLaunchCommand(agentId, undefined, extraArgs),
      resolveClaudeBaseCommand: async () => claudeBase,
      batMcpLaunchArgs: mcp as unknown as NonNullable<Parameters<typeof createAgentPromptCommandBuilder>[0]['batMcpLaunchArgs']>,
      ...(wrapper ? { creditWorkerWrapper: wrapper } : {}),
      logger: { warn: vi.fn() },
    })
  }
  const settings: AgentCommandSettings = { agentCustomArgs: { 'claude-cli': '--dangerously-skip-permissions' } }
  const base = { skill: 'ct-exec', workorder: 'T1166', agent: 'claude-cli' }
  const W1_TAIL = "'--mcp-config=C:/d/bat-mcp/mcp.json' --dangerously-skip-permissions -p --permission-prompts none --output-format stream-json --verbose --max-budget-usd 5 '/ct-exec T1166'"

  it('pwsh: & node <wrapper> --workorder <ID> --claude <claude path> + the W1 claude arguments, unchanged', async () => {
    const r = await builder(settings, CLAUDE_PWSH, () => WRAPPER)({ ...base, shellFamily: 'pwsh', creditWorker: { maxBudgetUsd: 5 } })
    expect(r?.command).toBe(`& 'node' 'C:\\BAT\\resources\\scripts\\bat-p-worker.mjs' --workorder T1166 --claude 'C:\\BAT\\claude.exe' ${W1_TAIL}`)
    // the W1 command (no wrapper dep) = the same claude arguments after the launch
    const w1 = await builder(settings, CLAUDE_PWSH, undefined)({ ...base, shellFamily: 'pwsh', creditWorker: { maxBudgetUsd: 5 } })
    expect(w1?.command).toBe(`${CLAUDE_PWSH} ${W1_TAIL}`)
    expect(r?.command.endsWith(w1!.command.slice(CLAUDE_PWSH.length))).toBe(true)
  })

  it('posix (Git Bash) and cmd', async () => {
    const posix = await builder(null, CLAUDE_POSIX, () => ({ node: 'node', script: '/opt/bat/scripts/bat-p-worker.mjs' }))({ ...base, shellFamily: 'posix', creditWorker: { maxBudgetUsd: 0.5, model: 'claude-sonnet-5-5' } })
    expect(posix?.command).toBe("'node' /opt/bat/scripts/bat-p-worker.mjs --workorder T1166 --claude '/opt/bat/claude' '--mcp-config=C:/d/bat-mcp/mcp.json' -p --permission-prompts none --output-format stream-json --verbose --max-budget-usd 0.5 --model claude-sonnet-5-5 '/ct-exec T1166'")
    const cmd = await builder(null, '"C:\\BAT\\claude.exe"', () => WRAPPER)({ ...base, shellFamily: 'cmd', creditWorker: { maxBudgetUsd: 5 } })
    expect(cmd?.command.startsWith('"node" "C:\\BAT\\resources\\scripts\\bat-p-worker.mjs" --workorder T1166 --claude "C:\\BAT\\claude.exe" ')).toBe(true)
    // a bare `claude` (the resolver fell back) is passed on as it is (the wrapper looks it up on PATH)
    const bare = await builder(null, 'claude', () => WRAPPER)({ ...base, shellFamily: 'pwsh', creditWorker: { maxBudgetUsd: 5 } })
    expect(bare?.command).toContain(' --claude claude ')
  })

  it('a prefixed work order id (LB-T0184) is passed whole', async () => {
    const r = await builder(null, CLAUDE_POSIX, () => WRAPPER)({ ...base, workorder: 'LB-T0184', shellFamily: 'posix', creditWorker: { maxBudgetUsd: 5 } })
    expect(r?.command).toContain(' --workorder LB-T0184 --claude ')
    expect(r?.command.endsWith("'/ct-exec LB-T0184'")).toBe(true)
  })

  it('🔴 without creditWorker the command is unchanged, wrapper dep or not', async () => {
    const withDep = await builder(settings, CLAUDE_PWSH, () => WRAPPER)({ ...base, shellFamily: 'pwsh' })
    const withoutDep = await builder(settings, CLAUDE_PWSH, undefined)({ ...base, shellFamily: 'pwsh' })
    expect(withDep?.command).toBe(`${CLAUDE_PWSH} '--mcp-config=C:/d/bat-mcp/mcp.json' --dangerously-skip-permissions '/ct-exec T1166'`)
    expect(withDep).toEqual(withoutDep)
    expect(withDep?.command).not.toContain(CREDIT_WORKER_WRAPPER_SCRIPT)
  })

  it('a wrapper dep answering null → the W1 command', async () => {
    const r = await builder(settings, CLAUDE_PWSH, () => null)({ ...base, shellFamily: 'pwsh', creditWorker: { maxBudgetUsd: 5 } })
    expect(r?.command).toBe(`${CLAUDE_PWSH} ${W1_TAIL}`)
  })

  it('claudeLaunchAsArgument / creditWorkerWrapperCommand', () => {
    expect(claudeLaunchAsArgument("& 'C:\\a b\\claude.exe'", 'pwsh')).toBe("'C:\\a b\\claude.exe'")
    expect(claudeLaunchAsArgument("'/x/claude'", 'posix')).toBe("'/x/claude'")
    expect(claudeLaunchAsArgument('"C:\\x\\claude.exe"', 'cmd')).toBe('"C:\\x\\claude.exe"')
    expect(claudeLaunchAsArgument('claude', 'pwsh')).toBe('claude')
    expect(creditWorkerWrapperCommand({ node: 'node', script: '/s/bat-p-worker.mjs', workorder: 'T1', launch: "'/c'", rest: ' -p x', shellFamily: 'posix' }))
      .toBe("'node' /s/bat-p-worker.mjs --workorder T1 --claude '/c' -p x")
  })
})

// ── terminal:report-api-cost with a fake PTY manager ─────────────────────

function setupReport(pm: Record<string, unknown> | null, ledger?: TerminalCommandHandlerDeps['recordApiCreditSpend']) {
  const handlers = new Map<string, (ctx: unknown, ...args: unknown[]) => unknown>()
  const events: Array<{ event: string; payload: Record<string, unknown> }> = []
  const deps: TerminalCommandHandlerDeps = {
    registerHandler: (channel, handler) => { handlers.set(channel, handler as (ctx: unknown, ...args: unknown[]) => unknown) },
    getPtyManager: () => pm as unknown as ReturnType<TerminalCommandHandlerDeps['getPtyManager']>,
    emit: () => {},
    readPersistedSettingsSync: () => null,
    buildAgentPromptCommand: async () => null,
    pickWhitelistedEnv: env => ({ ...(env ?? {}) }),
    mirrorToBatScripts: (event, payload) => { events.push({ event, payload }) },
    logger,
    ...(ledger ? { recordApiCreditSpend: ledger } : {}), // T1167
  }
  registerTerminalCommandHandlers(deps)
  const call = (ctx: unknown, ...args: unknown[]) => handlers.get(API_COST_REPORT_CHANNEL)!(ctx, ...args) as Record<string, unknown>
  const callSpend = (ctx: unknown, ...args: unknown[]) => handlers.get('terminal:report-api-credit-spend')!(ctx, ...args) as Record<string, unknown>
  return { call, callSpend, events }
}
const WORKER_CTX = (id = 'worker-1'): HandlerContext => ({ windowId: null, connectionId: 'helper', helper: { terminalId: id, role: 'worker', towerId: 'tower-1' } })

describe('PLAN-079 W3 / T1167: the API credit ledger from terminal:report-api-cost and terminal:report-api-credit-spend', () => {
  function ledgerPm() {
    let last: { final: boolean } | undefined
    return {
      isAlive: (id: string) => ['worker-1', 'plain-1', 'api-shell'].includes(id),
      creditModeOf: (id: string) => (id === 'worker-1' || id === 'api-shell' ? 'api' : undefined),
      setApiCost: vi.fn((id: string, cost: { final: boolean }) => { if (id !== 'worker-1') return false; last = cost; return true }),
      getApiCost: (id: string) => (id === 'worker-1' ? last : undefined),
      getWorkorder: (id: string) => (id === 'worker-1' ? 'BG-T1167' : undefined),
      create: vi.fn(),
    }
  }

  it('a run\'s first final: true with usd > 0 is recorded once (source worker + its work order); repeats and final false are not', () => {
    const record = vi.fn()
    const h = setupReport(ledgerPm(), record)
    h.call(WORKER_CTX(), { final: false })
    expect(record).not.toHaveBeenCalled()
    h.call(WORKER_CTX(), { final: true, usd: 0.42, turns: 3, reason: 'ok' })
    h.call(WORKER_CTX(), { final: true, usd: 0.42, turns: 3, reason: 'ok' }) // a duplicate report
    expect(record.mock.calls).toEqual([[{ usd: 0.42, source: 'worker', workorder: 'BG-T1167' }]])
    // a new run in the same tab (final false, then final true) is a new spend
    h.call(WORKER_CTX(), { final: false })
    h.call(WORKER_CTX(), { final: true, usd: 0.1, reason: 'incomplete' })
    expect(record).toHaveBeenCalledTimes(2)
    // usd null / 0 → nothing
    const r2 = vi.fn()
    const h2 = setupReport(ledgerPm(), r2)
    h2.call(WORKER_CTX(), { final: true, usd: null, reason: 'key-source-mismatch' })
    const h3 = setupReport(ledgerPm(), r2)
    h3.call(WORKER_CTX(), { final: true, usd: 0, reason: 'ok' })
    expect(r2).not.toHaveBeenCalled()
  })

  it('a refused report (not an API credit Worker) is not recorded; no ledger dep (headless) → report as before', () => {
    const record = vi.fn()
    const h = setupReport(ledgerPm(), record)
    expect(h.call(WORKER_CTX('plain-1'), { final: true, usd: 1 })).toMatchObject({ ok: false, code: 'NOT_FOUND' })
    expect(record).not.toHaveBeenCalled()
    expect(setupReport(ledgerPm()).call(WORKER_CTX(), { final: true, usd: 1, reason: 'ok' })).toMatchObject({ ok: true })
  })

  it('terminal:report-api-credit-spend: the caller\'s own API credit tab only; numbers only; 0 not recorded', () => {
    const record = vi.fn()
    const h = setupReport(ledgerPm(), record)
    const shell: HandlerContext = { windowId: null, connectionId: 'helper', helper: { terminalId: 'api-shell', role: 'tower' } }
    expect(h.callSpend(shell, { usd: 0.25, source: 'batch', terminalId: 'plain-1', note: FAKE_KEY })).toEqual({ ok: true, terminalId: 'api-shell', usd: 0.25 })
    expect(record.mock.calls).toEqual([[{ usd: 0.25, source: 'batch' }]])
    expect(h.callSpend(shell, { usd: 0, source: 'batch' })).toMatchObject({ ok: true })
    expect(record).toHaveBeenCalledTimes(1)
    const plain: HandlerContext = { windowId: null, connectionId: 'helper', helper: { terminalId: 'plain-1', role: 'tower' } }
    expect(h.callSpend(plain, { usd: 1, source: 'batch' })).toMatchObject({ ok: false, code: 'NOT_FOUND' })
    expect(h.callSpend({ windowId: 'w1' }, { usd: 1, source: 'batch' })).toMatchObject({ ok: false, code: 'INVALID_ARGS' })
    for (const bad of [null, { usd: 1 }, { usd: -1, source: 'batch' }, { usd: '1', source: 'batch' }, { usd: 1, source: 'worker' }]) {
      expect(h.callSpend(shell, bad), JSON.stringify(bad)).toMatchObject({ ok: false, code: 'INVALID_ARGS' })
    }
    expect(record).toHaveBeenCalledTimes(1)
    // headless: no ledger → NOT_FOUND
    expect(setupReport(ledgerPm()).callSpend(shell, { usd: 1, source: 'batch' })).toMatchObject({ ok: false, code: 'NOT_FOUND' })
    expectNoKey(h.events, 'bat-scripts')
    expectNoKey(record.mock.calls, 'ledger')
  })

  it('authorizeHelperInvoke: tower / worker with an object; restricted denied', () => {
    expect(authorizeHelperInvoke({ terminalId: 'a', role: 'tower' }, 'terminal:report-api-credit-spend', [{ usd: 1, source: 'batch' }])).toEqual({ ok: true })
    expect(authorizeHelperInvoke({ terminalId: 'b', role: 'worker', towerId: 'a' }, 'terminal:report-api-credit-spend', [{ usd: 1, source: 'batch' }])).toEqual({ ok: true })
    expect(authorizeHelperInvoke({ terminalId: 'b', role: 'worker', towerId: 'a' }, 'terminal:report-api-credit-spend', ['x'])).toMatchObject({ ok: false })
    expect(authorizeHelperInvoke({ terminalId: 'c', role: 'restricted' }, 'terminal:report-api-credit-spend', [{ usd: 1, source: 'batch' }])).toMatchObject({ ok: false })
  })
})

describe('terminal:report-api-cost (C-6 ①)', () => {
  function fakePm() {
    const stored = new Map<string, unknown>()
    return {
      stored,
      pm: {
        isAlive: (id: string) => id === 'worker-1' || id === 'plain-1',
        creditModeOf: (id: string) => (id === 'worker-1' ? 'api' : undefined),
        setApiCost: vi.fn((id: string, cost: unknown) => { if (id !== 'worker-1') return false; stored.set(id, cost); return true }),
        create: vi.fn(),
      },
    }
  }

  it('stores the caller\'s own report; answers it; logs codes and numbers only', () => {
    const f = fakePm()
    const h = setupReport(f.pm)
    const r = h.call(WORKER_CTX(), { final: true, usd: 0.0123, turns: 7, reason: 'budget-reached', extra: FAKE_KEY })
    expect(r).toEqual({ ok: true, terminalId: 'worker-1', apiCost: { usd: 0.0123, estimate: true, reason: 'budget-reached', final: true, turns: 7 } })
    expect(f.stored.get('worker-1')).toEqual({ usd: 0.0123, estimate: true, reason: 'budget-reached', final: true, turns: 7 })
    expect(logLines.join('\n')).toContain('[api-cost] id=worker-1 final=true reason=budget-reached usd=0.0123 turns=7')
    expect(h.events).toEqual([{ event: 'api-cost', payload: { channel: API_COST_REPORT_CHANNEL, terminalId: 'worker-1', result: 'ok', final: true, reason: 'budget-reached', usd: 0.0123, turns: 7 } }])
    expectNoKey(r, 'answer')
    expectNoKey(h.events, 'bat-scripts')
  })

  it('the target is always the caller: a terminalId in the payload is ignored; no helper → INVALID_ARGS', () => {
    const f = fakePm()
    const h = setupReport(f.pm)
    expect(h.call(WORKER_CTX(), { final: false, terminalId: 'plain-1' })).toMatchObject({ ok: true, terminalId: 'worker-1' })
    expect(h.call({ windowId: 'w1' }, { final: false })).toMatchObject({ ok: false, code: 'INVALID_ARGS' })
    expect(f.pm.setApiCost).toHaveBeenCalledTimes(1)
  })

  it('a tab that is not an API credit Worker / not running → NOT_FOUND (nothing stored)', () => {
    const f = fakePm()
    const h = setupReport(f.pm)
    expect(h.call(WORKER_CTX('plain-1'), { final: false })).toMatchObject({ ok: false, code: 'NOT_FOUND' })
    expect(h.call(WORKER_CTX('gone'), { final: false })).toMatchObject({ ok: false, code: 'NOT_FOUND' })
    expect(setupReport(null).call(WORKER_CTX(), { final: false })).toMatchObject({ ok: false, code: 'NOT_FOUND' })
    // headless-like PTY manager without the W2 methods
    expect(setupReport({ isAlive: () => true }).call(WORKER_CTX(), { final: false })).toMatchObject({ ok: false, code: 'NOT_FOUND' })
    expect(f.stored.size).toBe(0)
  })

  it('values are checked at run time (parseApiCostReport)', () => {
    const f = fakePm()
    const h = setupReport(f.pm)
    for (const bad of [null, 'x', [], {}, { final: 'yes' }, { final: true, usd: -1 }, { final: true, usd: Number.NaN }, { final: true, usd: '1' },
      { final: true, usd: 1e9 }, { final: true, turns: 1.5 }, { final: true, turns: -1 }, { final: true, reason: 'other' }, { final: true, reason: 5 }]) {
      expect(h.call(WORKER_CTX(), bad), JSON.stringify(bad)).toMatchObject({ ok: false, code: 'INVALID_ARGS' })
    }
    expect(f.stored.size).toBe(0)
    expect(parseApiCostReport({ final: false })).toEqual({ ok: true, cost: { usd: null, estimate: true, reason: null, final: false, turns: null } })
    for (const reason of API_WORKER_REASONS) expect(parseApiCostReport({ final: true, reason }).ok).toBe(true)
  })
})

// ── authorizeHelperInvoke ────────────────────────────────────────────────

describe('authorizeHelperInvoke: terminal:report-api-cost', () => {
  const cap = (role: HelperCapability['role']): HelperCapability => ({ terminalId: 'x', role, ...(role === 'worker' ? { towerId: 'tower-1' } : {}) } as HelperCapability)
  it('a worker capability with an object payload only', () => {
    expect(HELPER_CHANNEL_ROLES[API_COST_REPORT_CHANNEL]).toEqual(['worker'])
    expect(authorizeHelperInvoke(cap('worker'), API_COST_REPORT_CHANNEL, [{ final: false }])).toEqual({ ok: true })
    expect(authorizeHelperInvoke(cap('worker'), API_COST_REPORT_CHANNEL, ['x'])).toMatchObject({ ok: false })
    expect(authorizeHelperInvoke(cap('tower'), API_COST_REPORT_CHANNEL, [{ final: false }])).toMatchObject({ ok: false })
    expect(authorizeHelperInvoke(cap('restricted'), API_COST_REPORT_CHANNEL, [{ final: false }])).toMatchObject({ ok: false })
  })
})

// ── the real PtyManager (node-pty mocked) + get-state ─────────────────────

class FakePty {
  onData = vi.fn()
  onExit = vi.fn()
  kill = vi.fn()
  write = vi.fn()
  resize = vi.fn()
}
const ptySpawn = vi.fn((_shell: string, _args: string[], _opts: { env: Record<string, string> }) => new FakePty())
let PtyManager: typeof PtyManagerType

describe('the real PtyManager: apiCost on an API credit Worker only; terminal:get-state', () => {
  beforeAll(async () => {
    const req = createRequire(path.resolve(__dirname, '..', 'pty-manager.ts'))
    const resolved = req.resolve('@lydell/node-pty')
    req.cache[resolved] = { id: resolved, filename: resolved, loaded: true, exports: { spawn: ptySpawn } } as unknown as NodeJS.Module
    ;({ PtyManager } = await import('../pty-manager'))
  })

  const SAVED = ['ANTHROPIC_API_KEY', 'ANTHROPIC_AUTH_TOKEN'] as const
  const saved: Record<string, string | undefined> = {}
  let dataDir: string
  let manager: PtyManagerType | null = null
  beforeEach(() => {
    ptySpawn.mockClear()
    for (const key of SAVED) { saved[key] = process.env[key]; delete process.env[key] }
    dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 't1166-'))
  })
  afterEach(() => {
    manager?.dispose()
    manager = null
    for (const key of SAVED) { if (saved[key] === undefined) delete process.env[key]; else process.env[key] = saved[key] }
    fs.rmSync(dataDir, { recursive: true, force: true })
  })

  const TOWER_CTX = { windowId: null, connectionId: 'helper', helper: { terminalId: 'tower-1', role: 'tower' as const } }
  const DISPATCH = {
    cwd: path.resolve('/w/repo'),
    shell: '/bin/sh',
    skill: 'ct-exec',
    workorder: 'T1166',
    reportLanding: true,
    customEnv: { BAT_TOWER_TERMINAL_ID: 'tower-1', CT_MODE: 'yolo', CT_INTERACTIVE: '0' },
  }

  async function setup() {
    manager = new PtyManager({ emit: vi.fn(), dataDir, creditEnv: async () => CREDIT })
    const m = manager
    const handlers = new Map<string, (ctx: HandlerContext, ...args: unknown[]) => unknown>()
    const events: unknown[] = []
    const register = (channel: string, handler: unknown) => { handlers.set(channel, handler as (ctx: HandlerContext, ...args: unknown[]) => unknown) }
    registerTerminalCommandHandlers({
      registerHandler: register,
      getPtyManager: () => m as unknown as ReturnType<TerminalCommandHandlerDeps['getPtyManager']>,
      emit: () => {},
      // T1167 (C-3): the switch on (W2 tests dispatch an API credit Worker)
      readPersistedSettingsSync: () => ({ apiCreditWorkerEnabled: true }) as unknown as ReturnType<TerminalCommandHandlerDeps['readPersistedSettingsSync']>,
      buildAgentPromptCommand: async o => ({ command: `claude${o.creditWorker ? ` ${creditWorkerPrintArgs(o.creditWorker)}` : ''} '/ct-exec ${o.workorder}'`, agentId: 'claude-cli', prompt: '', prefixNormalized: false }),
      pickWhitelistedEnv: env => ({ ...(env ?? {}) }),
      mirrorToBatScripts: (event, payload) => { events.push({ event, payload }) },
      logger,
      setTimeout: (cb: () => void) => { cb(); return 0 },
    })
    const queries = registerTerminalQueryHandlers({ registerHandler: register, getPtyManager: () => m, isWorkerOf: () => true, logger: { log: () => {} } })
    const call = (channel: string, ctx: unknown, ...args: unknown[]) => Promise.resolve(handlers.get(channel)!(ctx as HandlerContext, ...args)) as Promise<Record<string, unknown>>
    expect(await call('terminal:create-agent-command', TOWER_CTX, { ...DISPATCH, id: 'worker-api', credit: 'api' })).toMatchObject({ ok: true })
    expect(await call('terminal:create-agent-command', TOWER_CTX, { ...DISPATCH, id: 'worker-plain', workorder: 'T1167' })).toMatchObject({ ok: true })
    return { m, call, queries, events }
  }
  const LOCAL = { windowId: 'w1' }

  it('lifecycle: no key before a report, final false → pending, final true → not pending, PTY end → gone', async () => {
    const h = await setup()
    const state = (id: string) => h.call('terminal:get-state', LOCAL, { terminalId: id })
    expect(await state('worker-api')).not.toHaveProperty('apiCost')
    expect(h.m.isApiCostPending('worker-api')).toBe(false)

    expect(await h.call(API_COST_REPORT_CHANNEL, WORKER_CTX('worker-api'), { final: false })).toMatchObject({ ok: true })
    expect((await state('worker-api')).apiCost).toEqual({ usd: null, estimate: true, reason: null, final: false, turns: null })
    expect(h.m.isApiCostPending('worker-api')).toBe(true)

    expect(await h.call(API_COST_REPORT_CHANNEL, WORKER_CTX('worker-api'), { final: true, usd: 0.42, turns: 12, reason: 'ok' })).toMatchObject({ ok: true })
    expect((await state('worker-api')).apiCost).toEqual({ usd: 0.42, estimate: true, reason: 'ok', final: true, turns: 12 })
    expect(h.m.isApiCostPending('worker-api')).toBe(false)

    // 🔴 other tabs: no key, a report is refused
    expect(await h.call(API_COST_REPORT_CHANNEL, WORKER_CTX('worker-plain'), { final: false })).toMatchObject({ ok: false, code: 'NOT_FOUND' })
    expect(await state('worker-plain')).not.toHaveProperty('apiCost')
    expect(h.m.isApiCostPending('worker-plain')).toBe(false)
    expect(h.m.setApiCost('worker-plain', { usd: 1, estimate: true, reason: null, final: false, turns: null })).toBe(false)

    // the PTY ends → the report goes with it
    const instance = (h.m as unknown as { instances: Map<string, { process: FakePty }> }).instances.get('worker-api')!
    const onExit = instance.process.onExit.mock.calls[0][0] as (e: { exitCode: number }) => void
    onExit({ exitCode: 0 })
    expect(h.m.getApiCost('worker-api')).toBeUndefined()
    expect(h.m.isApiCostPending('worker-api')).toBe(false)
    expect(await state('worker-api')).not.toHaveProperty('apiCost')

    expectNoKey(h.events, 'bat-scripts')
    expectNoKey(await state('worker-plain'), 'get-state')
    h.queries.dispose()
  })
})

// ── close-worker (C-6 ②) ─────────────────────────────────────────────────

describe('WorkerCloseScheduler: an API credit Worker closes after its final report (C-6 ②)', () => {
  function scene(opts: { apiPending?: boolean; withDep?: boolean } = {}) {
    let now = 1_000_000
    let lastOutput: number | null = null
    let alive = true
    let pending = opts.apiPending ?? true
    const timers: Array<{ at: number; cb: () => void; handle: number }> = []
    let nextHandle = 1
    const emitted: unknown[] = []
    const logs: string[] = []
    const pm: CloseWorkerPtyManager = {
      findWorkerTerminals: () => ['worker-1'],
      getTowerTerminalId: () => 'tower-1',
      getLastOutputAt: () => lastOutput,
      getLastUserInputAt: () => null,
      isAlive: () => alive,
    }
    const scheduler = new WorkerCloseScheduler({
      getPtyManager: () => pm,
      emit: (channel, payload) => { emitted.push({ channel, payload }); return 1 },
      logger: { log: (m: unknown) => { logs.push(String(m)) }, warn: (m: unknown) => { logs.push(String(m)) } },
      ...(opts.withDep === false ? {} : { apiCostPending: () => pending }),
      now: () => now,
      setTimeout: (cb, ms) => { const handle = nextHandle++; timers.push({ at: now + ms, cb, handle }); return handle },
      clearTimeout: (handle) => { const i = timers.findIndex(t => t.handle === handle); if (i >= 0) timers.splice(i, 1) },
    })
    /** Runs every timer due up to `now + ms`, in order. */
    const advance = (ms: number) => {
      const end = now + ms
      for (;;) {
        timers.sort((a, b) => a.at - b.at)
        const next = timers[0]
        if (!next || next.at > end) break
        timers.shift()
        now = next.at
        next.cb()
      }
      now = end
    }
    return {
      scheduler, emitted, logs, advance,
      setPending: (v: boolean) => { pending = v },
      print: () => { lastOutput = now },
      end: () => { alive = false },
      now: () => now,
    }
  }
  const closes = (s: { emitted: unknown[] }) => s.emitted.filter(e => (e as { channel: string }).channel === CLOSE_REQUESTED_CHANNEL).length

  it('the answer is unchanged (scheduled); the due close waits while the wrapper runs, then closes after quiet', () => {
    const s = scene()
    const r = s.scheduler.request({ towerId: 'tower-1', workorder: 'T1166', delayMs: 1000 })
    expect(r).toEqual({ ok: true, terminalId: 'worker-1', closeAt: 1_001_000, delayMs: 1000 })
    s.advance(1000)
    expect(closes(s)).toBe(0)
    expect(s.logs.join('\n')).toContain('API credit Worker still running (no final cost report): waiting for it (at most 30 min)')
    s.advance(10 * 60_000)
    expect(closes(s)).toBe(0)
    // the wrapper prints its last line and reports final: true
    s.print()
    s.setPending(false)
    s.advance(1000)
    expect(closes(s)).toBe(0) // printing within 5 s: the usual quiet wait, from now
    expect(s.logs.join('\n')).toContain('reported its final cost after')
    s.advance(CLOSE_WORKER_IDLE_MS)
    expect(closes(s)).toBe(1)
    expect(s.logs.at(-1)).toMatch(/close requested after waiting \d+\.\d s for quiet/)
  })

  it('no final report within 30 min → closed by the usual rules, one log line', () => {
    const s = scene()
    s.scheduler.request({ towerId: 'tower-1', workorder: 'T1166', delayMs: 0 })
    expect(closes(s)).toBe(0)
    s.advance(API_WORKER_CLOSE_MAX_WAIT_MS - 1000)
    expect(closes(s)).toBe(0)
    s.advance(1000)
    expect(closes(s)).toBe(1)
    expect(s.logs.join('\n')).toContain('reported no final cost 30 min after the delay: closing by the usual rules')
  })

  it('the PTY ends while waiting → skipped as before, with a note', () => {
    const s = scene()
    s.scheduler.request({ towerId: 'tower-1', workorder: 'T1166', delayMs: 0 })
    s.end()
    s.advance(1000)
    expect(closes(s)).toBe(0)
    expect(s.logs.at(-1)).toContain("skipped (terminal no longer exists while waiting for the API credit Worker's final cost)")
    expect(s.scheduler.pendingIds()).toEqual([])
  })

  it('🔴 a tab whose wrapper already reported final (or any other tab / no dep) closes exactly as before', () => {
    for (const s of [scene({ apiPending: false }), scene({ withDep: false })]) {
      s.scheduler.request({ towerId: 'tower-1', workorder: 'T1166', delayMs: 0 })
      expect(closes(s)).toBe(1)
      expect(s.logs.join('\n')).not.toContain('API credit')
    }
  })
})

// ── source guards ────────────────────────────────────────────────────────

describe('source guards (T1166)', () => {
  it('main / headless wire the close rule; main gives the builder the wrapper', () => {
    const main = read('electron/main.ts')
    expect(main).toContain('apiCostPending: id => ptyManager?.isApiCostPending(id) ?? false')
    expect(main).toMatch(/creditWorkerWrapper: \(\) => \(\{ node: batMcpHost\.nodeCommand\(\), script: path\.join\(localHelperDir\(\), CREDIT_WORKER_WRAPPER_SCRIPT\) \}\)/)
    expect(read('electron/remote/headless-entry.ts')).toContain('apiCostPending: id => opts.getPtyManager()?.isApiCostPending(id) ?? false')
  })

  it('the channel is a helper channel only (not proxied), registered with its literal name', () => {
    expect(read('electron/remote/protocol.ts')).not.toContain(API_COST_REPORT_CHANNEL)
    expect(read('electron/terminal-command-handlers.ts')).toContain(`deps.registerHandler('${API_COST_REPORT_CHANNEL}'`)
  })

  it('the wrapper is in both helper lists', () => {
    const pkg = JSON.parse(read('package.json')) as { build: { extraResources: Array<{ from: string; filter: string[] }> } }
    expect(pkg.build.extraResources.find(e => e.from === 'scripts')!.filter).toContain(CREDIT_WORKER_WRAPPER_SCRIPT)
    expect(read('scripts/build-server-bundle.mjs')).toMatch(/serverBundleHelperScripts = \[[\s\S]*'bat-p-worker\.mjs'[\s\S]*?\]/)
  })

  it('no full key pattern in the sources touched by T1166', () => {
    for (const rel of ['scripts/bat-p-worker.mjs', 'src/lib/credit-mode.ts', 'electron/close-worker.ts', 'electron/terminal-command-handlers.ts', 'electron/__tests__/api-credit-worker-wrapper.test.ts']) {
      expect(read(rel), rel).not.toMatch(/sk-ant-[A-Za-z0-9_-]{20,}/)
    }
  })
})

// @vitest-environment node
/**
 * Tower auto new conversation settings & `--countdown` override:
 *   - Default values (contextThresholdPct=25, idleMinutes=30, countdownSeconds=60, enabled=false)
 *   - Out-of-range / non-integer settings rejected (fall back to defaults, never clamped)
 *   - Changing idleMinutes & countdownSeconds changes actual waiting / countdown durations
 *   - `--countdown` overrides settings (both with and without `--now`) and sets countdownSource='tower'
 *   - `--countdown` non-integer or out of range rejected with INVALID_ARGS + range in detail (no clamping)
 *   - Changing settings during waiting-turn / waiting-idle / countdown does not affect the in-progress swap;
 *     the next `--new-conversation` uses the new settings
 *   - `terminal:whoami` & MCP `bat_whoami`:
 *     - declared Tower receives `towerAutoNewConversation` with live settings (no tab restart needed)
 *     - enabled=false still returns the numbers
 *     - Worker (normal & restricted) and undeclared shell do NOT receive `towerAutoNewConversation`
 *     - Headless query module reads fresh `<dataDir>/settings.json`
 */
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { NotifyHoldController, type NotifyHoldPtyManager } from '../notify-hold'
import {
  TOWER_CLEAR_COMMAND,
  TowerNewConversationController,
  registerTowerNewConversationHandlers,
  type TowerNewConvPtyManager,
} from '../tower-new-conversation'
import { registerTerminalQueryHandlers, type TerminalQueryPtyManager } from '../terminal-query-handlers'
import { createHeadlessHostDeps, createHeadlessTerminalQueryModule } from '../remote/headless-entry'
import type { PtyManager, PtyTerminalInfo } from '../pty-manager'
import {
  TOWER_NEW_CONV_CONTEXT_THRESHOLD_PCT_DEFAULT,
  TOWER_NEW_CONV_CONTEXT_THRESHOLD_PCT_MAX,
  TOWER_NEW_CONV_CONTEXT_THRESHOLD_PCT_MIN,
  TOWER_NEW_CONV_COUNTDOWN_SECONDS_DEFAULT,
  TOWER_NEW_CONV_COUNTDOWN_SECONDS_MAX,
  TOWER_NEW_CONV_COUNTDOWN_SECONDS_MIN,
  TOWER_NEW_CONV_IDLE_MINUTES_DEFAULT,
  TOWER_NEW_CONV_IDLE_MINUTES_MAX,
  TOWER_NEW_CONV_IDLE_MINUTES_MIN,
  TOWER_NEW_CONV_OUTPUT_QUIET_MS,
  normalizeTowerAutoNewConversationConfig,
  validateTowerNewConvCountdownSeconds,
  type TowerAutoNewConversationConfig,
  type TowerNewConversationStatusEvent,
} from '../../src/types/tower-new-conversation'
import type { HooksStatus } from '../../src/lib/hooks-status'
import type { BlockedDetection, BlockedState } from '../terminal-blocked-state'
import type { HandlerContext } from '../remote/handler-registry'
// @ts-expect-error .mjs helper module
import { TOOLS, toolResult } from '../../scripts/bat-mcp.mjs'

function makeControllerHarness(initialConfig: Partial<TowerAutoNewConversationConfig> = {}) {
  let clock = 10_000_000
  let config: TowerAutoNewConversationConfig = {
    enabled: true,
    contextThresholdPct: TOWER_NEW_CONV_CONTEXT_THRESHOLD_PCT_DEFAULT,
    idleMinutes: TOWER_NEW_CONV_IDLE_MINUTES_DEFAULT,
    countdownSeconds: TOWER_NEW_CONV_COUNTDOWN_SECONDS_DEFAULT,
    ...initialConfig,
  }

  const tab = {
    alive: true,
    role: 'tower' as const,
    towerContract: 2,
    agentPreset: 'claude-cli',
    hooksStatus: { state: 'ok', origin: 'injected', set: 2 } as HooksStatus,
    turnActive: true,
    sessionId: '11111111-1111-1111-1111-111111111111',
    lastUserInputAt: clock, // user just typed at t=0
    lastOutputAt: clock - TOWER_NEW_CONV_OUTPUT_QUIET_MS - 1_000,
    createdAt: clock - 60_000,
    blocked: null as BlockedState | null,
    blockedDetection: 'hook' as BlockedDetection,
    questionMenuOpen: false,
  }

  const writes: Array<{ id: string; data: string }> = []
  const statusEvents: TowerNewConversationStatusEvent[] = []
  const logs: string[] = []

  const pm: NotifyHoldPtyManager & TowerNewConvPtyManager = {
    isAlive: id => id === 'tower-1' && tab.alive,
    getBlockedState: id => (id === 'tower-1' ? tab.blocked : null),
    getBlockedDetection: id => (id === 'tower-1' ? tab.blockedDetection : 'none'),
    writeWithResult: (id, data) => {
      if (id !== 'tower-1' || !tab.alive) return { ok: false, reason: 'write-failed' }
      writes.push({ id, data })
      return { ok: true }
    },
    getTerminalRole: id => (id === 'tower-1' ? tab.role : undefined),
    getTowerContract: id => (id === 'tower-1' ? tab.towerContract : undefined),
    getAgentPreset: id => (id === 'tower-1' ? tab.agentPreset : undefined),
    getHooksStatus: id => (id === 'tower-1' ? tab.hooksStatus : null),
    isAgentTurnActive: id => id === 'tower-1' && tab.turnActive,
    getClaudeSessionId: id => (id === 'tower-1' ? tab.sessionId : null),
    getLastUserInputAt: id => (id === 'tower-1' ? tab.lastUserInputAt : null),
    getLastOutputAt: id => (id === 'tower-1' ? tab.lastOutputAt : null),
    getCreatedAt: id => (id === 'tower-1' ? tab.createdAt : null),
    hasOpenQuestionMenu: id => id === 'tower-1' && tab.questionMenuOpen,
  }

  const notifyHold = new NotifyHoldController({
    getPtyManager: () => pm,
    emitKeypress: (payload) => {
      setTimeout(() => {
        writes.push({ id: payload.targetId, data: '\r' })
        notifyHold.afterSubmitWrite(payload.targetId, '\r')
      }, 10)
      return true
    },
    logger: { log: msg => logs.push(msg) },
    now: () => clock,
    monotonicNow: () => clock,
    setTimer: (fn, ms) => setTimeout(fn, ms),
    clearTimer: h => clearTimeout(h as ReturnType<typeof setTimeout>),
  })

  const controller = new TowerNewConversationController({
    getPtyManager: () => pm,
    getNotifyHold: () => notifyHold,
    readConfig: () => ({ ...config }),
    emit: (_ch, payload) => statusEvents.push(payload),
    canDeliver: () => true,
    logger: { log: msg => logs.push(msg) },
    now: () => clock,
    setTimer: (fn, ms) => setTimeout(fn, ms),
    clearTimer: h => clearTimeout(h as ReturnType<typeof setTimeout>),
  })

  const advance = async (ms: number) => {
    clock += ms
    await vi.advanceTimersByTimeAsync(ms)
  }

  return {
    tab,
    writes,
    statusEvents,
    controller,
    advance,
    getClock: () => clock,
    setConfig: (patch: Partial<TowerAutoNewConversationConfig>) => {
      config = { ...config, ...patch }
    },
    endTurn: () => {
      tab.turnActive = false
      controller.onBlockedChange('tower-1')
    },
    cleanup: () => {
      controller.dispose()
      notifyHold.dispose()
    },
  }
}

describe('normalizeTowerAutoNewConversationConfig & validation', () => {
  it('returns defaults when settings are empty or missing', () => {
    expect(normalizeTowerAutoNewConversationConfig(undefined)).toEqual({
      enabled: false,
      contextThresholdPct: 25,
      idleMinutes: 30,
      countdownSeconds: 60,
    })
    expect(normalizeTowerAutoNewConversationConfig({})).toEqual({
      enabled: false,
      contextThresholdPct: 25,
      idleMinutes: 30,
      countdownSeconds: 60,
    })
  })

  it('accepts boundary values and custom integers', () => {
    expect(normalizeTowerAutoNewConversationConfig({
      towerAutoNewConversation: true,
      towerAutoNewConversationContextThresholdPct: TOWER_NEW_CONV_CONTEXT_THRESHOLD_PCT_MIN,
      towerAutoNewConversationIdleMinutes: TOWER_NEW_CONV_IDLE_MINUTES_MIN,
      towerAutoNewConversationCountdownSeconds: TOWER_NEW_CONV_COUNTDOWN_SECONDS_MIN,
    })).toEqual({
      enabled: true,
      contextThresholdPct: 5,
      idleMinutes: 1,
      countdownSeconds: 5,
    })
    expect(normalizeTowerAutoNewConversationConfig({
      towerAutoNewConversation: false,
      towerAutoNewConversationContextThresholdPct: TOWER_NEW_CONV_CONTEXT_THRESHOLD_PCT_MAX,
      towerAutoNewConversationIdleMinutes: TOWER_NEW_CONV_IDLE_MINUTES_MAX,
      towerAutoNewConversationCountdownSeconds: TOWER_NEW_CONV_COUNTDOWN_SECONDS_MAX,
    })).toEqual({
      enabled: false,
      contextThresholdPct: 95,
      idleMinutes: 240,
      countdownSeconds: 600,
    })
  })

  it('rejects out-of-range or non-integer settings (falls back to defaults, never clamps)', () => {
    expect(normalizeTowerAutoNewConversationConfig({
      towerAutoNewConversation: true,
      towerAutoNewConversationContextThresholdPct: 4,
      towerAutoNewConversationIdleMinutes: 0,
      towerAutoNewConversationCountdownSeconds: 4,
    })).toEqual({
      enabled: true,
      contextThresholdPct: 25,
      idleMinutes: 30,
      countdownSeconds: 60,
    })

    expect(normalizeTowerAutoNewConversationConfig({
      towerAutoNewConversation: true,
      towerAutoNewConversationContextThresholdPct: 96,
      towerAutoNewConversationIdleMinutes: 241,
      towerAutoNewConversationCountdownSeconds: 601,
    })).toEqual({
      enabled: true,
      contextThresholdPct: 25,
      idleMinutes: 30,
      countdownSeconds: 60,
    })

    expect(normalizeTowerAutoNewConversationConfig({
      towerAutoNewConversation: true,
      towerAutoNewConversationContextThresholdPct: 25.5,
      towerAutoNewConversationIdleMinutes: '15',
      towerAutoNewConversationCountdownSeconds: Number.NaN,
    })).toEqual({
      enabled: true,
      contextThresholdPct: 25,
      idleMinutes: 30,
      countdownSeconds: 60,
    })
  })

  it('validateTowerNewConvCountdownSeconds rejects non-integers and out-of-range values with range detail', () => {
    expect(validateTowerNewConvCountdownSeconds(5)).toEqual({ ok: true, value: 5 })
    expect(validateTowerNewConvCountdownSeconds(600)).toEqual({ ok: true, value: 600 })
    for (const bad of [4, 601, 0, -10, 15.5, Number.NaN, Number.POSITIVE_INFINITY, '60', null, true]) {
      const r = validateTowerNewConvCountdownSeconds(bad)
      expect(r.ok).toBe(false)
      if (!r.ok) {
        expect(r.detail).toContain('5')
        expect(r.detail).toContain('600')
      }
    }
  })
})

describe('TowerNewConversationController custom timings & --countdown override', () => {
  beforeEach(() => { vi.useFakeTimers() })
  afterEach(() => { vi.useRealTimers() })

  it('uses configured idleMinutes and countdownSeconds for actual wait and countdown', async () => {
    const h = makeControllerHarness({ idleMinutes: 10, countdownSeconds: 20 })
    try {
      h.tab.turnActive = false
      const req = h.controller.request('tower-1')
      expect(req).toEqual({ ok: true, terminalId: 'tower-1', now: false, phase: 'waiting-idle' })

      // Still waiting-idle at 9m 59s
      await h.advance(9 * 60_000 + 59_000)
      expect(h.controller.getPhase('tower-1')).toBe('waiting-idle')

      // Enters countdown at 10m with 20s from settings
      await h.advance(1_000)
      expect(h.controller.getPhase('tower-1')).toBe('countdown')
      expect(h.statusEvents.at(-1)).toMatchObject({
        phase: 'countdown',
        deadlineAt: h.getClock() + 20_000,
        countdownSeconds: 20,
        countdownSource: 'settings',
      })

      // Still counting down at 19s
      await h.advance(19_000)
      expect(h.controller.getPhase('tower-1')).toBe('countdown')
      expect(h.writes).toHaveLength(0)

      // Sends /clear at 20s
      await h.advance(1_000)
      expect(h.controller.getPhase('tower-1')).toBe('clearing')
      expect(h.writes[0]?.data).toBe(TOWER_CLEAR_COMMAND)
    } finally {
      h.cleanup()
    }
  })

  it('--countdown takes priority over settings WITHOUT --now', async () => {
    const h = makeControllerHarness({ idleMinutes: 5, countdownSeconds: 120 })
    try {
      h.tab.turnActive = false
      const req = h.controller.request('tower-1', { countdownSeconds: 15 })
      expect(req).toEqual({ ok: true, terminalId: 'tower-1', now: false, phase: 'waiting-idle' })

      // Idle wait still uses settings (5 min)
      await h.advance(5 * 60_000)
      expect(h.controller.getPhase('tower-1')).toBe('countdown')
      expect(h.statusEvents.at(-1)).toMatchObject({
        phase: 'countdown',
        deadlineAt: h.getClock() + 15_000,
        countdownSeconds: 15,
        countdownSource: 'tower',
      })

      await h.advance(14_000)
      expect(h.controller.getPhase('tower-1')).toBe('countdown')
      await h.advance(1_000)
      expect(h.controller.getPhase('tower-1')).toBe('clearing')
    } finally {
      h.cleanup()
    }
  })

  it('--countdown takes priority over settings WITH --now', async () => {
    const h = makeControllerHarness({ idleMinutes: 30, countdownSeconds: 120 })
    try {
      h.tab.turnActive = false
      const req = h.controller.request('tower-1', { now: true, countdownSeconds: 12 })
      expect(req).toEqual({ ok: true, terminalId: 'tower-1', now: true, phase: 'countdown' })
      expect(h.statusEvents.at(-1)).toMatchObject({
        phase: 'countdown',
        deadlineAt: h.getClock() + 12_000,
        countdownSeconds: 12,
        countdownSource: 'tower',
      })

      await h.advance(11_000)
      expect(h.controller.getPhase('tower-1')).toBe('countdown')
      await h.advance(1_000)
      expect(h.controller.getPhase('tower-1')).toBe('clearing')
    } finally {
      h.cleanup()
    }
  })

  it('rejects invalid countdownSeconds in request() and IPC handler (no clamping)', () => {
    const h = makeControllerHarness()
    try {
      for (const bad of [4, 601, 0, -5, 15.5, Number.NaN]) {
        const res = h.controller.request('tower-1', { countdownSeconds: bad })
        expect(res).toMatchObject({ ok: false, code: 'INVALID_ARGS' })
        if (!res.ok) {
          expect(res.detail).toContain('5')
          expect(res.detail).toContain('600')
        }
      }

      const handlers = new Map<string, (ctx: HandlerContext, ...args: unknown[]) => unknown>()
      registerTowerNewConversationHandlers({
        registerHandler: (ch, fn) => { handlers.set(ch, fn) },
        getController: () => h.controller,
        logger: { log: () => {} },
      })
      const towerCtx: HandlerContext = { windowId: null, connectionId: 'h1', helper: { terminalId: 'tower-1', role: 'tower' } }
      for (const bad of [4, 601, 10.5, '60', null]) {
        const res = handlers.get('terminal:new-conversation')!(towerCtx, { countdownSeconds: bad }) as { ok: false; code: string; detail?: string }
        expect(res.ok).toBe(false)
        expect(res.code).toBe('INVALID_ARGS')
        expect(res.detail).toContain('5')
        expect(res.detail).toContain('600')
      }

      // Valid IPC request with countdownSeconds succeeds
      h.tab.turnActive = false
      const okRes = handlers.get('terminal:new-conversation')!(towerCtx, { now: true, countdownSeconds: 8 })
      expect(okRes).toEqual({ ok: true, terminalId: 'tower-1', now: true, phase: 'countdown' })
      expect(h.statusEvents.at(-1)).toMatchObject({ countdownSeconds: 8, countdownSource: 'tower' })
    } finally {
      h.cleanup()
    }
  })

  it('changing settings during waiting-turn, waiting-idle, or countdown does not affect the in-progress swap; next request uses new settings', async () => {
    const h = makeControllerHarness({ idleMinutes: 10, countdownSeconds: 20 })
    try {
      // 1. Start in waiting-turn with idle=10m, countdown=20s
      expect(h.controller.request('tower-1')).toEqual({ ok: true, terminalId: 'tower-1', now: false, phase: 'waiting-turn' })

      // Mutate settings while in waiting-turn
      h.setConfig({ idleMinutes: 2, countdownSeconds: 5 })
      h.endTurn()
      expect(h.controller.getPhase('tower-1')).toBe('waiting-idle')

      // Still waiting-idle past 2m (proves original 10m snapshot is honored)
      await h.advance(5 * 60_000)
      expect(h.controller.getPhase('tower-1')).toBe('waiting-idle')

      // Mutate settings again while in waiting-idle
      h.setConfig({ idleMinutes: 1, countdownSeconds: 7 })
      await h.advance(5 * 60_000)
      expect(h.controller.getPhase('tower-1')).toBe('countdown')
      expect(h.statusEvents.at(-1)).toMatchObject({
        countdownSeconds: 20,
        countdownSource: 'settings',
      })

      // Mutate settings again during countdown
      h.setConfig({ idleMinutes: 3, countdownSeconds: 9 })
      await h.advance(10_000)
      expect(h.controller.getPhase('tower-1')).toBe('countdown')
      await h.advance(9_000)
      expect(h.controller.getPhase('tower-1')).toBe('countdown')
      await h.advance(1_000)
      expect(h.controller.getPhase('tower-1')).toBe('clearing')

      // Cancel / start fresh cycle: next --new-conversation picks up the latest settings (idle=3m, countdown=9s)
      h.controller.onPtyExit('tower-1')
      h.tab.lastUserInputAt = h.getClock()
      const next = h.controller.request('tower-1')
      expect(next).toEqual({ ok: true, terminalId: 'tower-1', now: false, phase: 'waiting-idle' })

      await h.advance(3 * 60_000)
      expect(h.controller.getPhase('tower-1')).toBe('countdown')
      expect(h.statusEvents.at(-1)).toMatchObject({
        countdownSeconds: 9,
        countdownSource: 'settings',
      })
    } finally {
      h.cleanup()
    }
  })
})

describe('terminal:whoami & bat_whoami towerAutoNewConversation settings', () => {
  const tempDirs: string[] = []
  afterEach(() => {
    while (tempDirs.length > 0) rmSync(tempDirs.pop()!, { recursive: true, force: true })
  })

  function makeStubQueryPtyManager(entries: PtyTerminalInfo[]): TerminalQueryPtyManager {
    const byId = new Map(entries.map(e => [e.id, e]))
    return {
      listTerminalIds: () => [...byId.keys()],
      getTerminalInfo: id => byId.get(id) ?? null,
      getExitedPty: () => null,
      listExitedPtyIds: () => [],
      getLastOutputAt: () => null,
      getReplayBuffer: () => null,
      getTerminalRole: id => byId.get(id)?.role,
    }
  }

  function setupWhoamiScene(initial: Partial<TowerAutoNewConversationConfig> = {}) {
    let config: TowerAutoNewConversationConfig = {
      enabled: false,
      contextThresholdPct: 25,
      idleMinutes: 30,
      countdownSeconds: 60,
      ...initial,
    }
    const manager = makeStubQueryPtyManager([
      { id: 'tw', cwd: process.cwd(), workspaceId: 'ws-1', yolo: false, agentPreset: 'claude-cli', role: 'tower' },
      { id: 'wk', cwd: process.cwd(), workspaceId: 'ws-1', yolo: true, agentPreset: 'claude-cli', towerTerminalId: 'tw', workorder: 'T0001' },
      { id: 'wk-restricted', cwd: process.cwd(), workspaceId: 'ws-1', yolo: false, agentPreset: 'claude-cli', helperRole: 'restricted' },
      { id: 'sh', cwd: process.cwd(), workspaceId: 'ws-1', yolo: false, agentPreset: 'claude-cli' },
    ])
    const handlers = new Map<string, (ctx: HandlerContext, ...args: unknown[]) => unknown>()

    const queries = registerTerminalQueryHandlers({
      registerHandler: (ch, fn) => { handlers.set(ch, fn) },
      getPtyManager: () => manager,
      isWorkerOf: (childId, towerId) => childId === 'wk' && towerId === 'tw',
      getTowerAutoNewConversationConfig: () => ({ ...config }),
      logger: { log: () => {} },
    })

    const callWhoami = (ctx: HandlerContext, args?: unknown) =>
      handlers.get('terminal:whoami')!(ctx, args) as Record<string, unknown>

    return {
      callWhoami,
      setConfig: (patch: Partial<TowerAutoNewConversationConfig>) => { config = { ...config, ...patch } },
      dispose: () => { queries.dispose() },
    }
  }

  it('returns settings for declared Tower (including when disabled) and updates live on next call', () => {
    const s = setupWhoamiScene({ enabled: false, contextThresholdPct: 35, idleMinutes: 15, countdownSeconds: 45 })
    try {
      const towerCtx: HandlerContext = { windowId: null, connectionId: 'c1', helper: { terminalId: 'tw', role: 'tower' } }
      const r1 = s.callWhoami(towerCtx)
      expect(r1.ok).toBe(true)
      expect(r1.role).toBe('tower')
      expect(r1.towerAutoNewConversation).toEqual({
        enabled: false,
        contextThresholdPct: 35,
        idleMinutes: 15,
        countdownSeconds: 45,
      })

      // Update settings without recreating the tab -> next call immediately sees new values
      s.setConfig({ enabled: true, contextThresholdPct: 40, idleMinutes: 20, countdownSeconds: 90 })
      const r2 = s.callWhoami(towerCtx)
      expect(r2.towerAutoNewConversation).toEqual({
        enabled: true,
        contextThresholdPct: 40,
        idleMinutes: 20,
        countdownSeconds: 90,
      })
    } finally {
      s.dispose()
    }
  })

  it('omits towerAutoNewConversation for Worker (normal & restricted) and undeclared shell tabs', () => {
    const s = setupWhoamiScene({ enabled: true, contextThresholdPct: 25, idleMinutes: 30, countdownSeconds: 60 })
    try {
      const workerCtx: HandlerContext = { windowId: null, connectionId: 'c2', helper: { terminalId: 'wk', role: 'worker', towerId: 'tw' } }
      const restrictedCtx: HandlerContext = { windowId: null, connectionId: 'c3', helper: { terminalId: 'wk-restricted', role: 'restricted' } }
      const shellCtx: HandlerContext = { windowId: null, connectionId: 'c4', helper: { terminalId: 'sh', role: 'tower' } }

      const wRes = s.callWhoami(workerCtx)
      expect(wRes.role).toBe('worker')
      expect('towerAutoNewConversation' in wRes).toBe(false)

      const rwRes = s.callWhoami(restrictedCtx)
      expect(rwRes.role).toBe('worker')
      expect('towerAutoNewConversation' in rwRes).toBe(false)

      const shRes = s.callWhoami(shellCtx)
      expect(shRes.role).toBe('shell')
      expect('towerAutoNewConversation' in shRes).toBe(false)
    } finally {
      s.dispose()
    }
  })

  it('bat_whoami MCP toolResult preserves towerAutoNewConversation in structuredContent and text summary', () => {
    const whoamiTool = TOOLS.find((t: { name: string }) => t.name === 'bat_whoami')
    const towerOut = toolResult(whoamiTool, {
      ok: true,
      result: {
        ok: true,
        terminalId: 'tw',
        role: 'tower',
        yolo: true,
        towerAutoNewConversation: { enabled: true, contextThresholdPct: 40, idleMinutes: 15, countdownSeconds: 90 },
      },
    })
    expect(towerOut.structuredContent.towerAutoNewConversation).toEqual({
      enabled: true,
      contextThresholdPct: 40,
      idleMinutes: 15,
      countdownSeconds: 90,
    })
    expect(towerOut.content[0].text).toContain('auto-new-conv=on(threshold=40%,idle=15m,countdown=90s)')

    const workerOut = toolResult(whoamiTool, {
      ok: true,
      result: { ok: true, terminalId: 'wk', role: 'worker', yolo: true },
    })
    expect('towerAutoNewConversation' in workerOut.structuredContent).toBe(false)
    expect(workerOut.content[0].text).not.toContain('auto-new-conv=')
  })

  it('headless terminal query module reads live settings.json changes for terminal:whoami', () => {
    const dataDir = mkdtempSync(join(tmpdir(), 'bat-headless-whoami-'))
    tempDirs.push(dataDir)
    const settingsPath = join(dataDir, 'settings.json')
    writeFileSync(settingsPath, JSON.stringify({
      towerAutoNewConversation: false,
      towerAutoNewConversationContextThresholdPct: 30,
      towerAutoNewConversationIdleMinutes: 12,
      towerAutoNewConversationCountdownSeconds: 40,
    }), 'utf8')

    const manager = makeStubQueryPtyManager([
      { id: 'tw-h', cwd: process.cwd(), workspaceId: 'ws', yolo: false, agentPreset: 'claude-cli', role: 'tower' },
    ]) as unknown as PtyManager

    const handlers = new Map<string, (ctx: HandlerContext, ...args: unknown[]) => unknown>()
    const host = createHeadlessHostDeps(dataDir)
    const mod = createHeadlessTerminalQueryModule({ getPtyManager: () => manager })
    const dispose = mod((ch, fn) => { handlers.set(ch, fn) }, host)

    try {
      const towerCtx: HandlerContext = { windowId: null, connectionId: 'h1', helper: { terminalId: 'tw-h', role: 'tower' } }
      expect(handlers.get('terminal:whoami')!(towerCtx)).toMatchObject({
        ok: true,
        role: 'tower',
        towerAutoNewConversation: { enabled: false, contextThresholdPct: 30, idleMinutes: 12, countdownSeconds: 40 },
      })

      // Edit settings.json on disk -> immediately reflected
      writeFileSync(settingsPath, JSON.stringify({
        towerAutoNewConversation: true,
        towerAutoNewConversationContextThresholdPct: 50,
        towerAutoNewConversationIdleMinutes: 45,
        towerAutoNewConversationCountdownSeconds: 120,
      }), 'utf8')
      expect(handlers.get('terminal:whoami')!(towerCtx)).toMatchObject({
        ok: true,
        role: 'tower',
        towerAutoNewConversation: { enabled: true, contextThresholdPct: 50, idleMinutes: 45, countdownSeconds: 120 },
      })
    } finally {
      dispose?.()
    }
  })
})

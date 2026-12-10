// @vitest-environment node
/**
 * BUG-271 / T1089: Windows may end the PTY holder before BAT's `session-end`. The Terminal Server recovery then
 * runs first — it lists the agent tabs (`onAgentsInterrupted`, before `clearAll`) and clears the tracker's claude
 * session ids — and the end record used to carry the names only (`session=unknown` on the next start).
 *   - the end record (session-end / installer quit) takes the cleared ids from the interrupted-agents list
 *     (`ClaudeSessionPersistence.endRecordEntries`), with a real PtyManager recovery and a real store;
 *   - without a recovery, the snapshot and the log line are what they were (`entries()` filtered to running PTYs);
 *   - a recovery right before `session-end` gets one log line saying it came from the session end;
 *   - source guards: main's shared `collectEndedTerminals`, the recovery's recorded start (steps unchanged).
 * Same fake fork IPC server as pty-manager-interrupted-agents.test.ts (nothing signals a real process).
 */
import { EventEmitter } from 'events'
import * as fs from 'fs'
import * as os from 'os'
import * as path from 'path'
import type { ChildProcess } from 'child_process'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('electron', () => {
  throw new Error('these modules must not import electron')
})

import { PtyManager, type ServerWatchdogDeps } from '../pty-manager'
import { logger } from '../logger'
import { ClaudeSessionNameRecords, ClaudeSessionPersistence, type ClaudeSessionPtySource } from '../claude-session-name-record'
import { InterruptedAgentsStore, buildInterruptedAgentSnapshot } from '../interrupted-agents'
import { SESSION_END_RECOVERY_WINDOW_MS, SessionEndRecorder, recoveryBeforeSessionEnd, type SessionEndRecord } from '../session-end-record'
import { buildInstallerQuitRecord } from '../installer-quit-request'
import type { ServerRequest, ServerResponse } from '../terminal-server/protocol'

const CWD = os.tmpdir()
const S1 = '0f1e2d3c-4b5a-4968-8778-695a4b3c2d1e'
const S2 = '1a2b3c4d-5e6f-4a7b-8c9d-0e1f2a3b4c5d'
const S3 = '2b3c4d5e-6f70-4b8c-9dae-1f2a3b4c5d6e'

class FakeServer extends EventEmitter {
  connected = true
  exitCode: number | null = null
  signalCode: string | null = null
  sent: ServerRequest[] = []
  disconnect = vi.fn(() => { this.connected = false })
  constructor(readonly pid: number) { super() }
  send = (msg: ServerRequest) => {
    this.sent.push(msg)
    if (msg.type === 'server:ping') this.reply({ type: 'server:pong' })
    return true
  }
  reply(msg: ServerResponse) { this.emit('message', msg) }
}

describe('a recovery before session-end (real PtyManager, real interrupted-agents store)', () => {
  let dataDir: string
  let alive: Set<number>
  let manager: PtyManager
  let old: FakeServer
  let records: ClaudeSessionNameRecords
  let store: InterruptedAgentsStore
  let persistence: ClaudeSessionPersistence
  let lines: string[]

  function start(id: string, opts: Record<string, unknown> = {}): void {
    expect(manager.create({ id, cwd: CWD, type: 'terminal', shell: 'test-shell', ...opts } as Parameters<PtyManager['create']>[0])).toBe(true)
    old.reply({ type: 'pty:created', id, pid: 100 })
  }

  /** main's `collectEndedTerminals` */
  function collect() {
    const ids = manager.listTerminalIds()
    const { sessions, fromInterrupted } = persistence.endRecordEntries(ids)
    return { ptys: ids.map(id => ({ id, cwd: manager.getCwd(id) ?? undefined })), claudeSessions: sessions, fromInterrupted }
  }

  function recorder(writes: SessionEndRecord[]) {
    return new SessionEndRecorder({
      version: '0.8.3',
      collect,
      writeRecord: record => { writes.push(record); return true },
      logger: { log: m => lines.push(m) },
      lastRecovery: () => manager.getLastServerDeath(),
    })
  }

  beforeEach(() => {
    dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 't1089-pty-'))
    alive = new Set()
    lines = []
    const watchdog: ServerWatchdogDeps = {
      now: () => 0,
      isProcessAlive: (pid) => alive.has(pid),
      killTree: vi.fn(async (pid: number) => { alive.delete(pid); return 'killed' as const }),
      kill: vi.fn((pid: number) => { alive.delete(pid) }),
      platform: 'win32',
    }
    vi.spyOn(logger, 'log').mockImplementation(() => {})
    vi.spyOn(logger, 'warn').mockImplementation(() => {})
    vi.spyOn(logger, 'error').mockImplementation(() => {})
    records = new ClaudeSessionNameRecords()
    store = new InterruptedAgentsStore()
    // main's `onAgentsInterrupted`
    manager = new PtyManager({
      emit: vi.fn(),
      dataDir,
      serverWatchdog: watchdog,
      onAgentsInterrupted: sources => {
        const snapshot = buildInterruptedAgentSnapshot(sources, { nameOf: id => records.get(id)?.name ?? null, now: Date.now() })
        if (snapshot.length > 0) store.record(snapshot)
      },
    })
    persistence = new ClaudeSessionPersistence({ records, getPtyManager: () => manager, log: { log: () => {}, warn: () => {} }, getInterrupted: () => store.interruptedSessions() })
    old = new FakeServer(4000)
    manager.setServerProcess(old as unknown as ChildProcess)
    alive.add(old.pid)
  })

  afterEach(() => {
    manager.beginShutdown()
    manager.dispose()
    vi.restoreAllMocks()
    fs.rmSync(dataDir, { recursive: true, force: true })
  })

  it('session-end during the recovery (before the re-fork): the record still carries the claude session id', async () => {
    start('claude-tab', { agentPreset: 'claude-cli', workspaceId: 'ws-1' })
    records.set('claude-tab', { name: 'BAT · Tower', at: 1 })
    expect(manager.reportHookEvent('claude-tab', 'session-start', undefined, S1)?.result).toBe('started')
    start('shell-tab')
    expect(manager.getLastServerDeath()).toBeNull()

    // Windows ended the holder: the recovery runs; the session end arrives before the re-fork returns
    let reached!: () => void
    const atRefork = new Promise<void>(resolve => { reached = resolve })
    let release!: (server: ChildProcess | null) => void
    manager.onRequestNewServer = vi.fn(() => {
      reached()
      return new Promise<ChildProcess | null>(resolve => { release = resolve })
    })
    const recovery = (manager as unknown as { handleServerDeath(r?: string): Promise<void> }).handleServerDeath('ipc-exit')
    await atRefork

    // what the bug saw: the tracker was cleared, entries() has the name only
    expect(manager.getClaudeSessionId('claude-tab')).toBeNull()
    expect(persistence.entries().find(s => s.terminalId === 'claude-tab')).toEqual({ terminalId: 'claude-tab', name: 'BAT · Tower', sessionId: null })

    const writes: SessionEndRecord[] = []
    recorder(writes).record(['shutdown'])
    release(null) // the process would end here
    await recovery

    expect(writes).toHaveLength(1)
    expect(writes[0].ptys.map(p => p.id).sort()).toEqual(['claude-tab', 'shell-tab'])
    expect(writes[0].claudeSessions).toEqual([{ terminalId: 'claude-tab', name: 'BAT · Tower', sessionId: S1 }])
    expect(lines[0]).toBe('[session-end] reasons=shutdown ptys=2 claude-sessions=1 from-interrupted=1 result=written')
    expect(lines[1]).toMatch(/^\[session-end\] the Terminal Server recovery \d+ ms earlier \(reason=ipc-exit\) came from this session end — Windows ended the PTY holder first; not a crash$/)
    // counts and reasons only: no session id, no cwd
    expect(lines.join('\n')).not.toContain(S1.slice(0, 8))
    expect(lines.join('\n')).not.toContain(CWD)

    // the installer quit's record (same snapshot, same cleaning) carries it too
    expect(buildInstallerQuitRecord({ version: '0.8.3', source: 'running-app', ...collect() }).claudeSessions).toEqual([{ terminalId: 'claude-tab', name: 'BAT · Tower', sessionId: S1 }])
  })

  it('without a recovery: the record and the log line are as before', () => {
    start('claude-tab', { agentPreset: 'claude-cli' })
    records.set('claude-tab', { name: 'BAT · 1234', at: 1 })
    expect(manager.reportHookEvent('claude-tab', 'session-start', undefined, S1)?.result).toBe('started')
    start('shell-tab')
    const snapshot = collect()
    expect(snapshot.fromInterrupted).toBe(0)
    const running = new Set(manager.listTerminalIds())
    expect(snapshot.claudeSessions).toEqual(persistence.entries().filter(s => running.has(s.terminalId)))
    const writes: SessionEndRecord[] = []
    recorder(writes).record(['shutdown'])
    expect(writes[0].claudeSessions).toEqual([{ terminalId: 'claude-tab', name: 'BAT · 1234', sessionId: S1 }])
    expect(lines).toEqual(['[session-end] reasons=shutdown ptys=2 claude-sessions=1 result=written'])
  })
})

describe('ClaudeSessionPersistence.endRecordEntries (T1089)', () => {
  let live: Map<string, { claude: string | null; agy?: string | null }>
  let interrupted: Array<{ terminalId: string; sessionId: string; at: number }>
  let records: ClaudeSessionNameRecords
  const pm: ClaudeSessionPtySource = {
    listTerminalIds: () => [...live.keys()],
    getClaudeSessionId: id => live.get(id)?.claude ?? null,
    getAgySessionId: id => live.get(id)?.agy ?? null,
    restoreClaudeSessionId: () => true,
  }
  function persistence() {
    return new ClaudeSessionPersistence({ records, getPtyManager: () => pm, log: { log: () => {}, warn: () => {} }, getInterrupted: () => interrupted })
  }
  beforeEach(() => {
    live = new Map()
    interrupted = []
    records = new ClaudeSessionNameRecords()
  })

  it('fills a cleared id; a current id wins; a non-running listed id is ignored; a listed tab without a name record is added', () => {
    live.set('a', { claude: null })
    records.set('a', { name: 'A', at: 1 })
    live.set('b', { claude: S2 }) // a new claude reported since (session-start)
    live.set('c', { claude: null }) // no name record, no current id
    interrupted = [
      { terminalId: 'a', sessionId: S1, at: 1 },
      { terminalId: 'b', sessionId: S3, at: 1 },
      { terminalId: 'c', sessionId: S3, at: 1 },
      { terminalId: 'gone', sessionId: S1, at: 1 },
    ]
    const r = persistence().endRecordEntries(live.keys())
    expect(r.sessions).toEqual([
      { terminalId: 'a', name: 'A', sessionId: S1 },
      { terminalId: 'b', name: null, sessionId: S2 },
      { terminalId: 'c', name: null, sessionId: S3 },
    ])
    expect(r.fromInterrupted).toBe(2)
  })

  it('an agy entry (kind) is left as is; only running PTYs; no list → entries() filtered', () => {
    live.set('agy', { claude: null, agy: S2 })
    live.set('x', { claude: S1 })
    const p = persistence()
    expect(p.endRecordEntries(['x'])).toEqual({ sessions: [{ terminalId: 'x', name: null, sessionId: S1 }], fromInterrupted: 0 })
    interrupted = [{ terminalId: 'agy', sessionId: S3, at: 1 }]
    expect(p.endRecordEntries(live.keys()).sessions).toEqual([
      { terminalId: 'agy', name: null, sessionId: S2, kind: 'antigravity' },
      { terminalId: 'x', name: null, sessionId: S1 },
    ])
  })

  it('a throwing interrupted source → as before (interruptedEntries swallows it)', () => {
    live.set('a', { claude: null })
    records.set('a', { name: 'A', at: 1 })
    const p = new ClaudeSessionPersistence({ records, getPtyManager: () => pm, log: { log: () => {}, warn: () => {} }, getInterrupted: () => { throw new Error('boom') } })
    expect(p.endRecordEntries(['a'])).toEqual({ sessions: [{ terminalId: 'a', name: 'A', sessionId: null }], fromInterrupted: 0 })
  })
})

describe('recoveryBeforeSessionEnd (T1089)', () => {
  it('within the window → how long before; outside / later / none → null', () => {
    expect(recoveryBeforeSessionEnd({ reason: 'tcp-close', at: 100 }, 130.4)).toEqual({ reason: 'tcp-close', msBefore: 30 })
    expect(recoveryBeforeSessionEnd({ reason: 'ipc-exit', at: 100 }, 100 + SESSION_END_RECOVERY_WINDOW_MS)).toEqual({ reason: 'ipc-exit', msBefore: SESSION_END_RECOVERY_WINDOW_MS })
    expect(recoveryBeforeSessionEnd({ reason: 'ipc-exit', at: 100 }, 101 + SESSION_END_RECOVERY_WINDOW_MS)).toBeNull()
    expect(recoveryBeforeSessionEnd({ reason: 'ipc-exit', at: 200 }, 100)).toBeNull()
    expect(recoveryBeforeSessionEnd(null, 100)).toBeNull()
    expect(recoveryBeforeSessionEnd({ reason: 'ipc-exit', at: Number.NaN }, 100)).toBeNull()
    expect(recoveryBeforeSessionEnd({ reason: 'Weird Reason!', at: 1 }, 2)).toEqual({ reason: 'unknown', msBefore: 1 })
  })

  it('the recorder: an old recovery or a throwing source → no extra line, still written', () => {
    const lines: string[] = []
    const base = { version: '1', collect: () => ({ ptys: [], claudeSessions: [] }), writeRecord: () => true, logger: { log: (m: string) => lines.push(m) } }
    new SessionEndRecorder({ ...base, lastRecovery: () => ({ reason: 'heartbeat', at: 0 }), monotonicNow: () => 60_000 }).record(['shutdown'])
    new SessionEndRecorder({ ...base, lastRecovery: () => { throw new Error('boom') } }).record(['shutdown'])
    expect(lines).toEqual([
      '[session-end] reasons=shutdown ptys=0 claude-sessions=0 result=written',
      '[session-end] reasons=shutdown ptys=0 claude-sessions=0 result=written',
    ])
  })
})

describe('source guards (T1089)', () => {
  const main = fs.readFileSync(path.join(__dirname, '..', 'main.ts'), 'utf8')
  const ptySrc = fs.readFileSync(path.join(__dirname, '..', 'pty-manager.ts'), 'utf8')

  it('main.ts: session-end and the installer quit share collectEndedTerminals (endRecordEntries of the running PTYs)', () => {
    const fn = main.slice(main.indexOf('function collectEndedTerminals() {'), main.indexOf('const sessionEndRecorder = new SessionEndRecorder({'))
    expect(fn).toContain('const ids = ptyManager?.listTerminalIds() ?? []')
    expect(fn).toContain('claudeSessionPersistence.endRecordEntries(ids)')
    const recorder = main.slice(main.indexOf('const sessionEndRecorder = new SessionEndRecorder({'), main.indexOf('const installerQuit = new InstallerQuitController({'))
    expect(recorder).toContain('collect: collectEndedTerminals,')
    expect(recorder).toContain('lastRecovery: () => ptyManager?.getLastServerDeath() ?? null,')
    const installerAt = main.indexOf('const installerQuit = new InstallerQuitController({')
    const installer = main.slice(installerAt, main.indexOf('writeRecord: record => writeInstallerQuitRecord(', installerAt))
    expect(installer).toContain('const snapshot = collectEndedTerminals()')
    // no second collect of the claude sessions left in main
    expect(main).not.toContain('claudeSessionPersistence.entries().filter(session => running.has(session.terminalId))')
  })

  it('pty-manager.ts: the recovery start is recorded after the guards and before the T0704 log line; the steps keep their order', () => {
    const body = ptySrc.slice(ptySrc.indexOf('private async handleServerDeath('))
    const guard = body.indexOf('this.isRecovering = true')
    const mark = body.indexOf('this.lastServerDeath = { reason, at: performance.now() }')
    const errorLine = body.indexOf('Terminal Server died — attempting recovery... (reason=${reason})')
    expect(mark).toBeGreaterThan(guard)
    expect(errorLine).toBeGreaterThan(mark)
    const order = [
      'const oldServer = this.cutOffServer()',
      'this.notifySurvivingPtys([])',
      'this.deps.onAgentsInterrupted?.(this.collectInterruptedAgentSources())',
      "this.blockedTracker.clearAll('Terminal Server recovery')",
      'this.deps.onServerRecovery?.()',
      'await this.endReplacedServer(oldServer, registry?.serverPid)',
      'await killOrphanPtyProcesses(',
      'clearRegistry(userDataPath)',
      'await this.onRequestNewServer()',
    ].map(s => body.indexOf(s))
    expect(order.every(i => i > 0)).toBe(true)
    expect([...order].sort((a, b) => a - b)).toEqual(order)
  })
})

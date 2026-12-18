// @vitest-environment node
/**
 * BUG-282 / T1143: a claude tab resumed from the interrupted-agents list knows its session id at once, but the
 * tracker only records one on `SessionStart`. A resumed Worker whose claude never reported it left the end record
 * (session-end / installer quit, `collectEndedTerminals`) with `session=unknown`.
 *   - `ClaudeSessionPersistence` keeps the resume's id as provisional: the end record and the next recovery's
 *     snapshot use it only when no `SessionStart` id exists; the reported id always wins;
 *   - provisional is never the tracker's / the query's id, never in claude-sessions.json;
 *   - the two resume paths: main's dispatch resume (`onResumedSession`) and the renderer's tab resume (PTY end
 *     keeps the listed id → the renderer's dismiss confirms it);
 *   - 60 s without `SessionStart` → one `launch-suspect … resumed without session-start` line (8 characters);
 *   - a tab that was not resumed: unchanged.
 */
import * as fs from 'fs'
import * as os from 'os'
import * as path from 'path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('electron', () => {
  throw new Error('these modules must not import electron')
})

import {
  CLAUDE_SESSION_STORE_FILE,
  ClaudeSessionNameRecords,
  ClaudeSessionPersistence,
  RESUMED_SESSION_START_WAIT_MS,
  TAB_RESUME_CONFIRM_MS,
  readClaudeSessionStore,
  type ClaudeSessionPtySource,
} from '../claude-session-name-record'
import {
  InterruptedAgentsStore,
  buildInterruptedAgentSnapshot,
  resumeInterruptedDispatchAgent,
  type InterruptedAgent,
  type InterruptedAgentSource,
  type ResumeCommandRequest,
} from '../interrupted-agents'

const S1 = '11111111-2222-4333-8444-555555555555'
const S2 = 'aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee'

describe('ClaudeSessionPersistence: provisional session id of a resumed tab (T1143)', () => {
  let live: Map<string, { claude: string | null }>
  let interrupted: Array<{ terminalId: string; sessionId: string; at: number }>
  let records: ClaudeSessionNameRecords
  let lines: string[]
  let clock: number
  const restored: Array<[string, string]> = []
  const pm: ClaudeSessionPtySource = {
    listTerminalIds: () => [...live.keys()],
    getClaudeSessionId: id => live.get(id)?.claude ?? null,
    restoreClaudeSessionId: (id, sessionId) => { restored.push([id, sessionId]); return true },
  }
  function persistence() {
    return new ClaudeSessionPersistence({
      records,
      getPtyManager: () => pm,
      log: { log: m => lines.push(m), warn: m => lines.push(m) },
      getInterrupted: () => interrupted,
      now: () => clock,
    })
  }
  beforeEach(() => {
    vi.useFakeTimers()
    live = new Map()
    interrupted = []
    records = new ClaudeSessionNameRecords()
    lines = []
    clock = 1_000
    restored.length = 0
  })
  afterEach(() => {
    vi.useRealTimers()
  })

  it('resumed without SessionStart → the end record carries the provisional id (fromResumed)', () => {
    live.set('w', { claude: null })
    records.set('w', { name: 'ws · Worker · T0001', at: 1 })
    live.set('shell', { claude: null })
    const p = persistence()
    expect(p.noteResumed('w', S1, 'dispatch')).toBe(true)
    expect(p.provisionalSessionId('w')).toBe(S1)
    expect(p.endRecordEntries(live.keys())).toEqual({
      sessions: [{ terminalId: 'w', name: 'ws · Worker · T0001', sessionId: S1 }],
      fromInterrupted: 0,
      fromResumed: 1,
    })
  })

  it('a resumed tab without a name record is still added', () => {
    live.set('w', { claude: null })
    const p = persistence()
    p.noteResumed('w', S1, 'tab')
    expect(p.endRecordEntries(['w'])).toEqual({ sessions: [{ terminalId: 'w', name: null, sessionId: S1 }], fromInterrupted: 0, fromResumed: 1 })
  })

  it('SessionStart reported → the reported id wins (also before the drop), then the provisional is gone', () => {
    live.set('w', { claude: null })
    const p = persistence()
    p.noteResumed('w', S1, 'dispatch')
    live.set('w', { claude: S2 }) // the tracker got SessionStart
    expect(p.endRecordEntries(['w'])).toEqual({ sessions: [{ terminalId: 'w', name: null, sessionId: S2 }], fromInterrupted: 0 })
    expect(p.dropProvisional('w', 'session-start')).toBe(true)
    expect(p.provisionalSessionId('w')).toBeNull()
    expect(p.dropProvisional('w', 'session-start')).toBe(false)
  })

  it('a listed interrupted id comes first (BUG-271 unchanged); provisional only fills what is still empty', () => {
    live.set('a', { claude: null })
    live.set('b', { claude: null })
    interrupted = [{ terminalId: 'a', sessionId: S2, at: 1 }]
    const p = persistence()
    p.noteResumed('a', S1, 'dispatch')
    p.noteResumed('b', S1, 'dispatch')
    expect(p.endRecordEntries(live.keys())).toEqual({
      sessions: [{ terminalId: 'a', name: null, sessionId: S2 }, { terminalId: 'b', name: null, sessionId: S1 }],
      fromInterrupted: 1,
      fromResumed: 1,
    })
  })

  it('a tab that was not resumed: the result has no fromResumed (as before); a non-running provisional is ignored', () => {
    live.set('x', { claude: S2 })
    const p = persistence()
    p.noteResumed('gone', S1, 'dispatch')
    expect(p.endRecordEntries(live.keys())).toEqual({ sessions: [{ terminalId: 'x', name: null, sessionId: S2 }], fromInterrupted: 0 })
  })

  it('never the tracker / persisted id: entries() and claude-sessions.json leave it out, nothing restored', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bat-t1143-'))
    try {
      live.set('w', { claude: null })
      records.set('w', { name: 'N', at: 1 })
      const p = persistence()
      const file = path.join(dir, CLAUDE_SESSION_STORE_FILE)
      p.load(file)
      p.noteResumed('w', S1, 'dispatch')
      p.persist()
      expect(p.entries()).toEqual([{ terminalId: 'w', name: 'N', sessionId: null }])
      expect(readClaudeSessionStore(file)).toMatchObject({ status: 'ok', sessions: [{ terminalId: 'w', name: 'N', sessionId: null }] })
      expect(restored).toEqual([])
    } finally {
      fs.rmSync(dir, { recursive: true, force: true })
    }
  })

  it('an invalid session id or terminal id is not kept', () => {
    const p = persistence()
    expect(p.noteResumed('w', 'not-a-uuid', 'dispatch')).toBe(false)
    expect(p.noteResumed('bad id!', S1, 'dispatch')).toBe(false)
    expect(p.provisionalSessionId('w')).toBeNull()
  })

  it('launch-suspect after 60 s without SessionStart (once, 8 characters); none when SessionStart / PTY end came first', () => {
    const p = persistence()
    p.noteResumed('a', S1, 'dispatch')
    p.noteResumed('b', S2, 'tab')
    vi.advanceTimersByTime(RESUMED_SESSION_START_WAIT_MS - 1)
    p.dropProvisional('b', 'session-start')
    expect(lines.filter(l => l.includes('launch-suspect'))).toEqual([])
    vi.advanceTimersByTime(1)
    expect(lines.filter(l => l.includes('launch-suspect'))).toEqual([
      `[agent-command] launch-suspect terminal=a pattern="resumed without session-start" session=11111111 after=${RESUMED_SESSION_START_WAIT_MS}ms`,
    ])
    vi.advanceTimersByTime(RESUMED_SESSION_START_WAIT_MS * 3)
    expect(lines.filter(l => l.includes('launch-suspect'))).toHaveLength(1)
    // the provisional id stays after the log line (only SessionStart / PTY end / recovery drop it)
    expect(p.provisionalSessionId('a')).toBe(S1)
    // logs never hold a full session id
    expect(lines.join('\n')).not.toContain(S1)
    expect(lines.join('\n')).not.toContain(S2)
  })

  it('a second resume of the same tab replaces the first (its timer too)', () => {
    const p = persistence()
    p.noteResumed('a', S1, 'dispatch')
    p.noteResumed('a', S2, 'tab')
    expect(p.provisionalSessionId('a')).toBe(S2)
    vi.advanceTimersByTime(RESUMED_SESSION_START_WAIT_MS)
    expect(lines.filter(l => l.includes('launch-suspect'))).toEqual([
      `[agent-command] launch-suspect terminal=a pattern="resumed without session-start" session=aaaaaaaa after=${RESUMED_SESSION_START_WAIT_MS}ms`,
    ])
  })

  it('renderer tab path: PTY end keeps the listed id, the dismiss after the resume confirms it (one-shot)', () => {
    const p = persistence()
    p.noteListedTabEnded('t', S1)
    clock += 5_000
    expect(p.confirmTabResume('t', true)).toBe(true)
    expect(p.provisionalSessionId('t')).toBe(S1)
    expect(p.confirmTabResume('t', true)).toBe(false) // one-shot
  })

  it('renderer tab path refused: no candidate, PTY not running, too late, unknown id', () => {
    const p = persistence()
    expect(p.confirmTabResume('none', true)).toBe(false)
    p.noteListedTabEnded('t', S1)
    expect(p.confirmTabResume('t', false)).toBe(false) // ✕ then dismiss: no PTY
    p.noteListedTabEnded('t', S1)
    clock += TAB_RESUME_CONFIRM_MS + 1
    expect(p.confirmTabResume('t', true)).toBe(false) // ⏻ restart long ago, not a resume
    p.noteListedTabEnded('t', null)
    expect(p.confirmTabResume('t', true)).toBe(false)
    expect(p.provisionalSessionId('t')).toBeNull()
  })

  it('a recovery: the snapshot sources take the provisional id (claude only), then every provisional goes', () => {
    const p = persistence()
    p.noteResumed('w', S1, 'dispatch')
    p.noteResumed('agy', S2, 'dispatch')
    p.noteListedTabEnded('t', S2)
    const src = (extra: Partial<InterruptedAgentSource> & { terminalId: string }): InterruptedAgentSource =>
      ({ cwd: '/w', startedAt: null, sessionId: null, blockedDetection: 'none', ...extra })
    const { sources, filled } = p.fillResumedSessionIds([
      src({ terminalId: 'w' }),
      src({ terminalId: 'agy', agentPreset: 'antigravity-cli', agySessionId: S1 }),
      src({ terminalId: 'started', sessionId: S2 }),
      src({ terminalId: 'shell' }),
    ])
    expect(filled).toBe(1)
    expect(sources.map(s => s.sessionId)).toEqual([S1, null, S2, null])
    // the resumed Worker without SessionStart is listed again with its id (wasRunningAgent via the id)
    const snapshot = buildInterruptedAgentSnapshot(sources, { nameOf: () => null, now: 1 })
    expect(snapshot.find(a => a.terminalId === 'w')).toMatchObject({ agent: 'claude-cli', claudeSessionId: S1 })
    expect(snapshot.find(a => a.terminalId === 'shell')).toBeUndefined()
    p.dropAllProvisional('Terminal Server recovery')
    expect(p.provisionalSessionId('w')).toBeNull()
    expect(p.provisionalSessionId('agy')).toBeNull()
    expect(p.confirmTabResume('t', true)).toBe(false)
    vi.advanceTimersByTime(RESUMED_SESSION_START_WAIT_MS)
    expect(lines.filter(l => l.includes('launch-suspect'))).toEqual([])
  })
})

describe('resumeInterruptedDispatchAgent: onResumedSession (T1143)', () => {
  function agent(extra: Partial<InterruptedAgent> & { terminalId: string }): InterruptedAgent {
    return { agent: 'claude-cli', claudeSessionId: null, claudeSessionName: null, launchedBy: 'dispatch', cwd: '/w', at: 1, ...extra }
  }
  function run(entry: InterruptedAgent, mode: 'session' | 'picker' | 'none' | 'continue' | undefined) {
    const store = new InterruptedAgentsStore()
    store.record([entry])
    const noted: Array<[string, string]> = []
    return resumeInterruptedDispatchAgent({
      store,
      isRunning: () => true,
      buildCommand: async (request: ResumeCommandRequest) => ({ command: `x ${request.resume.sessionId}`, ...(mode ? { resume: { mode } } : {}) }),
      writeCommand: () => {},
      logger: { log: () => {} },
      onResumedSession: (id, sessionId) => { noted.push([id, sessionId]) },
    }, entry.terminalId).then(result => ({ result, noted }))
  }

  it('a claude tab resumed with --resume=<id> → noted with the listed id', async () => {
    const { result, noted } = await run(agent({ terminalId: 'w', claudeSessionId: S1 }), 'session')
    expect(result).toMatchObject({ ok: true, mode: 'session' })
    expect(noted).toEqual([['w', S1]])
  })

  it('not noted: picker (no id), custom args chose the session, codex, agy', async () => {
    expect((await run(agent({ terminalId: 'p' }), 'picker')).noted).toEqual([])
    expect((await run(agent({ terminalId: 'u', claudeSessionId: S1 }), 'none')).noted).toEqual([])
    expect((await run(agent({ terminalId: 'c', agent: 'codex-cli', claudeSessionId: S1 }), undefined)).noted).toEqual([])
    expect((await run(agent({ terminalId: 'g', agent: 'antigravity-cli', agySessionId: S2 }), 'session')).noted).toEqual([])
  })

  it('a throwing listener does not fail the resume (the entry still leaves the list)', async () => {
    const store = new InterruptedAgentsStore()
    store.record([agent({ terminalId: 'w', claudeSessionId: S1 })])
    const result = await resumeInterruptedDispatchAgent({
      store,
      isRunning: () => true,
      buildCommand: async () => ({ command: 'x', resume: { mode: 'session' } }),
      writeCommand: () => {},
      logger: { log: () => {} },
      onResumedSession: () => { throw new Error('boom') },
    }, 'w')
    expect(result).toMatchObject({ ok: true })
    expect(store.has('w')).toBe(false)
  })
})

describe('source guards: main.ts wiring (T1143)', () => {
  const main = fs.readFileSync(path.join(__dirname, '..', 'main.ts'), 'utf8').replace(/\r\n/g, '\n')

  function block(start: string, end: string): string {
    const from = main.indexOf(start)
    expect(from).toBeGreaterThan(-1)
    const to = main.indexOf(end, from)
    expect(to).toBeGreaterThan(from)
    return main.slice(from, to)
  }

  it('onPtyExit: drop the provisional, keep the listed claude id, then the entry leaves the list', () => {
    const b = block('onPtyExit: (id) => {', 'onAgentsInterrupted:')
    const order = [
      b.indexOf("claudeSessionPersistence.dropProvisional(id, 'pty-ended')"),
      b.indexOf('claudeSessionPersistence.noteListedTabEnded(id, listedAgent.claudeSessionId)'),
      b.indexOf("interruptedAgents.remove(id, 'pty-ended')"),
    ]
    expect(order.every(i => i > -1)).toBe(true)
    expect([...order].sort((x, y) => x - y)).toEqual(order)
  })

  it('the recovery snapshot fills resumed ids; onServerRecovery drops them; SessionStart drops one', () => {
    expect(block('onAgentsInterrupted: (rawSources) => {', 'interruptedAgents.record(snapshot)')).toContain('claudeSessionPersistence.fillResumedSessionIds(rawSources)')
    expect(block('onServerRecovery: () => {', '},')).toContain("claudeSessionPersistence.dropAllProvisional('Terminal Server recovery')")
    expect(block('onClaudeSessionChange: (id) => {', '},')).toContain("claudeSessionPersistence.dropProvisional(id, 'session-start')")
  })

  it('the dismiss confirms a renderer resume only when the entry was already gone; the dispatch resume notes its id', () => {
    const dismiss = block("ipcMain.handle('terminal:dismiss-interrupted-agent'", '})')
    expect(dismiss).toContain("const removed = interruptedAgents.remove(terminalId, 'dismissed')")
    expect(dismiss).toContain('if (!removed) claudeSessionPersistence.confirmTabResume(terminalId, !!ptyManager?.getTerminalInfo(terminalId))')
    expect(block("ipcMain.handle('terminal:resume-interrupted-agent'", '}, terminalId))')).toContain("claudeSessionPersistence.noteResumed(id, sessionId, 'dispatch')")
  })

  it('collectEndedTerminals logs the resumed count', () => {
    const fn = block('function collectEndedTerminals()', '\n}\n')
    expect(fn).toContain('claudeSessionPersistence.endRecordEntries(ids)')
    expect(fn).toContain('if (fromResumed) logger.log(')
  })
})

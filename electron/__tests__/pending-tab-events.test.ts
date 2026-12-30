/**
 * T1198 / BUG-290: main keeps the helper dispatches' `terminal:created-externally` and `--close-worker`'s
 * `terminal:close-requested` until they are settled, and sends them again to a window once it is ready.
 *
 * - record / confirm (saved tab, PTY ended) / resend order / idempotent resend / cleared when every window closed
 * - the normal path: an event settled by the first save is never sent again
 * - the emit wrapper records only the two channels and returns what the sink returned
 * - log lines: id's first 8 characters, work order, counts — never the command
 * - main.ts wiring (source guard)
 */
import { describe, expect, it } from 'vitest'
import * as fs from 'fs'
import * as path from 'path'
import {
  CLOSE_REQUESTED_EVENT_CHANNEL,
  CREATED_EXTERNALLY_CHANNEL,
  PendingTabEvents,
  resendPendingTabEvents,
  withPendingTabEventRecording,
} from '../pending-tab-events'
import { CLOSE_REQUESTED_CHANNEL } from '../close-worker'

const WORKER_A = 'aaaaaaaa-1111-2222-3333-444444444444'
const WORKER_B = 'bbbbbbbb-1111-2222-3333-444444444444'
const COMMAND = 'claude --secret-looking-arg "/ct-exec T1198"'

function created(id: string, workorder?: string) {
  return { id, cwd: '/work/repo', command: COMMAND, workspaceId: 'ws-1', ...(workorder ? { workorder } : {}), dispatchedByHelper: true }
}

function harness(max?: number) {
  const lines: string[] = []
  const store = new PendingTabEvents({ log: line => lines.push(line), ...(max ? { max } : {}) })
  const saved = new Set<string>()
  const alive = new Set<string>([WORKER_A, WORKER_B])
  const checks = { isSaved: (id: string) => saved.has(id), isAlive: (id: string) => alive.has(id) }
  const sent: Array<{ channel: string; payload: unknown }> = []
  const resend = () => resendPendingTabEvents(store, checks, (channel, payload) => sent.push({ channel, payload }), 'webContents#1', line => lines.push(line))
  return { store, saved, alive, checks, sent, lines, resend }
}

describe('PendingTabEvents (T1198)', () => {
  it('the channel literals are the ones main sends', () => {
    expect(CLOSE_REQUESTED_EVENT_CHANNEL).toBe(CLOSE_REQUESTED_CHANNEL)
    expect(CREATED_EXTERNALLY_CHANNEL).toBe('terminal:created-externally')
  })

  it('normal path: the first save holding the tab settles it, a ready window gets nothing', () => {
    const h = harness()
    h.store.recordCreated(created(WORKER_A, 'T1198'))
    h.saved.add(WORKER_A)
    expect(h.store.confirmSaved(h.checks.isSaved)).toBe(1)
    expect(h.store.size()).toBe(0)
    expect(h.resend()).toEqual({ created: 0, close: 0 })
    expect(h.sent).toEqual([])
    expect(h.lines).toEqual([`[pending-tab-events] confirmed created id=aaaaaaaa workorder=T1198 by=saved`])
  })

  it('a close request is settled by the PTY ending (closing the tab kills it)', () => {
    const h = harness()
    h.store.recordCloseRequested(WORKER_A, 'T1197')
    expect(h.store.confirmSaved(() => true)).toBe(0) // a save never settles a close
    expect(h.store.terminalEnded(WORKER_A)).toBe(1)
    expect(h.store.size()).toBe(0)
    expect(h.lines).toEqual([`[pending-tab-events] confirmed close id=aaaaaaaa workorder=T1197 by=pty-ended`])
  })

  it('a renderer that never saved: the ready window gets the events again, in the order main sent them', () => {
    const h = harness()
    h.store.recordCloseRequested(WORKER_A, 'T1197')
    h.store.recordCreated(created(WORKER_B, 'T1198'))
    const result = h.resend()
    expect(result).toEqual({ created: 1, close: 1 })
    expect(h.sent).toEqual([
      { channel: 'terminal:close-requested', payload: { id: WORKER_A } },
      { channel: 'terminal:created-externally', payload: created(WORKER_B, 'T1198') },
    ])
    // the payload is the one main sent the first time (the renderer's listener applies it as before)
    expect((h.sent[1].payload as { command: string }).command).toBe(COMMAND)
    expect(h.lines).toContain('[pending-tab-events] resend created=1 close=1 window=webContents#1 (close:aaaaaaaa/T1197,created:bbbbbbbb/T1198)')
  })

  it('created then close of the same tab: created first (the tab is added, then closed)', () => {
    const h = harness()
    h.store.recordCreated(created(WORKER_A, 'T1198'))
    h.store.recordCloseRequested(WORKER_A, 'T1198')
    h.resend()
    expect(h.sent.map(e => e.channel)).toEqual(['terminal:created-externally', 'terminal:close-requested'])
  })

  it('kept until settled: a second ready window gets them again (the first one may not hold the workspace)', () => {
    const h = harness()
    h.store.recordCreated(created(WORKER_A))
    h.resend()
    h.resend()
    expect(h.sent).toHaveLength(2)
    h.saved.add(WORKER_A)
    h.resend()
    expect(h.sent).toHaveLength(2) // saved meanwhile → dropped, not sent
    expect(h.store.size()).toBe(0)
  })

  it('a PTY that ended is not sent (no tab for a gone process, no close for a closed tab)', () => {
    const h = harness()
    h.store.recordCreated(created(WORKER_A))
    h.store.recordCloseRequested(WORKER_B)
    h.alive.clear()
    expect(h.resend()).toEqual({ created: 0, close: 0 })
    expect(h.sent).toEqual([])
    expect(h.store.size()).toBe(0)
  })

  it('the same event again replaces the older entry (one resend per tab and kind)', () => {
    const h = harness()
    h.store.recordCloseRequested(WORKER_A)
    h.store.recordCreated(created(WORKER_B))
    h.store.recordCloseRequested(WORKER_A)
    h.resend()
    expect(h.sent.map(e => `${e.channel}:${(e.payload as { id: string }).id}`)).toEqual([
      `terminal:created-externally:${WORKER_B}`,
      `terminal:close-requested:${WORKER_A}`,
    ])
  })

  it('every window closed → cleared', () => {
    const h = harness()
    h.store.recordCreated(created(WORKER_A))
    h.store.recordCloseRequested(WORKER_B)
    expect(h.store.clear('all-windows-closed')).toBe(2)
    expect(h.store.size()).toBe(0)
    expect(h.lines).toEqual(['[pending-tab-events] cleared 2 entries reason=all-windows-closed'])
    expect(h.store.clear('all-windows-closed')).toBe(0)
    expect(h.lines).toHaveLength(1)
  })

  it('a limit: the oldest entry goes first (logged)', () => {
    const h = harness(2)
    h.store.recordCreated(created('id-one-xxxx'))
    h.store.recordCreated(created('id-two-xxxx'))
    h.store.recordCreated(created('id-three-x'))
    expect(h.store.size()).toBe(2)
    expect(h.lines).toEqual(['[pending-tab-events] dropped created id=id-one-x reason=limit'])
  })

  it('ignores a payload without an id, a bad work order is not logged', () => {
    const h = harness()
    h.store.recordCreated({ cwd: '/x' })
    h.store.recordCreated(null)
    h.store.recordCloseRequested('')
    expect(h.store.size()).toBe(0)
    h.store.recordCreated({ ...created(WORKER_A), workorder: 'T1198 ; rm -rf' })
    h.store.terminalEnded(WORKER_A)
    expect(h.lines).toEqual(['[pending-tab-events] confirmed created id=aaaaaaaa by=pty-ended'])
  })

  it('a failing send (window closing) is skipped; a check that throws keeps the entry', () => {
    const h = harness()
    h.store.recordCreated(created(WORKER_A))
    const result = resendPendingTabEvents(h.store, { isSaved: () => { throw new Error('x') }, isAlive: () => true }, () => { throw new Error('destroyed') }, 'w', () => undefined)
    expect(result).toEqual({ created: 0, close: 0 })
    expect(h.store.size()).toBe(1)
  })

  it('log lines never hold the command, cwd or env', () => {
    const h = harness()
    h.store.recordCreated(created(WORKER_A, 'T1198'))
    h.store.recordCloseRequested(WORKER_B, 'T1197')
    h.resend()
    h.store.terminalEnded(WORKER_A)
    h.store.terminalEnded(WORKER_B)
    const all = h.lines.join('\n')
    expect(all).not.toContain('claude')
    expect(all).not.toContain('/work/repo')
    expect(all).not.toContain(WORKER_A) // only the first 8 characters
  })
})

describe('withPendingTabEventRecording (T1198)', () => {
  it('records the two channels only, sends every event, returns the sink\'s value', () => {
    const store = new PendingTabEvents()
    const calls: string[] = []
    const emit = withPendingTabEventRecording((channel) => { calls.push(channel); return 3 }, store, id => (id === WORKER_A ? 'T1197' : undefined))
    expect(emit('terminal:notified', { targetId: WORKER_A })).toBe(3)
    expect(emit('terminal:keypress', { id: WORKER_A })).toBe(3)
    expect(store.size()).toBe(0)
    expect(emit('terminal:created-externally', created(WORKER_B))).toBe(3)
    expect(emit(CLOSE_REQUESTED_CHANNEL, { id: WORKER_A })).toBe(3)
    expect(calls).toEqual(['terminal:notified', 'terminal:keypress', 'terminal:created-externally', 'terminal:close-requested'])
    const pending = store.takeResend({ isSaved: () => false, isAlive: () => true })
    expect(pending.map(e => [e.kind, e.id, e.workorder])).toEqual([['created', WORKER_B, undefined], ['close', WORKER_A, 'T1197']])
  })

  it('a recording failure never stops the event', () => {
    const store = new PendingTabEvents()
    store.recordCreated = () => { throw new Error('boom') }
    let sent = 0
    const emit = withPendingTabEventRecording(() => { sent += 1 }, store)
    emit('terminal:created-externally', created(WORKER_A))
    expect(sent).toBe(1)
  })
})

describe('main.ts wiring (T1198 source guard)', () => {
  const main = fs.readFileSync(path.join(__dirname, '..', 'main.ts'), 'utf8')

  it('the dispatch and close-worker sinks record; other emitters are unchanged', () => {
    expect(main).toMatch(/const tabEventEmit = withPendingTabEventRecording\(terminalEmit, pendingTabEvents,/)
    expect(main).toMatch(/workerCloseScheduler = new WorkerCloseScheduler\(\{[\s\S]{0,300}emit: tabEventEmit,/)
    expect(main).toMatch(/registerTerminalHandlers\(registerHandler, \{\s*getPtyManager: \(\) => ptyManager,\s*emit: tabEventEmit,/)
    expect(main.match(/tabEventEmit/g)).toHaveLength(3)
  })

  it('settled by every save (window and detached), by the PTY ending; cleared when every window closed', () => {
    expect(main.match(/confirmPendingTabsSaved\(\) \/\/ T1198/g)).toHaveLength(2)
    expect(main).toMatch(/onPtyExit: \(id\) => \{[\s\S]*?pendingTabEvents\.terminalEnded\(id\)[\s\S]*?\n {4}\},/)
    expect(main).toMatch(/app\.on\('window-all-closed', \(\) => \{\s*pendingTabEvents\.clear\('all-windows-closed'\)/)
  })

  it('resent on the window-ready call (T1025), to a local window only; the return value stays the Tower count', () => {
    expect(main).toMatch(/ipcMain\.handle\('terminal:resend-tower-roles', \(event\) => \{[\s\S]{0,700}void resendPendingTabEventsTo\(sender\)[\s\S]{0,60}return sent\n/)
    expect(main).toMatch(/async function resendPendingTabEventsTo\(sender: Electron\.WebContents\): Promise<void> \{[\s\S]{0,200}if \(!\(await senderIsLocalWindow\(sender\)\)\) return/)
  })
})

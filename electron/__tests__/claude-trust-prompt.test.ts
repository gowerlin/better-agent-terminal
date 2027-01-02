// @vitest-environment node
/**
 * BUG-272 / T1097 (U-178, D819): a claude tab stopped at its folder trust prompt waits for the user,
 * but claude holds every hook there. Main reads the PTY output (`ClaudeTrustPromptWatcher`,
 * electron/terminal-blocked-state.ts) and pushes `blockedReason: 'trust'` in `terminal:attention-changed`
 * only — never in `blocked` / the query answers (CT contract, T0590 / T0600).
 *
 *   - markers: every string of one set (2.1.331–2.1.345 / 2.1.354+, BUG-291 / T1205), ANSI / cursor moves
 *     instead of spaces / split across chunks; one string of a set alone is not the prompt
 *   - watcher: armed only by a launch command, read only within the window and outside a turn, cleared by
 *     input / mouse / hook / exit / recovery, the log line (8-char id, pattern name, never output)
 *   - PtyManager + notifier (wired as main.ts / headless): claude tabs only, replay not read, contract unchanged
 *   - source guards: the wiring, and the query handlers never read it
 */
import * as fs from 'fs'
import { createRequire } from 'module'
import * as os from 'os'
import * as path from 'path'
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('electron', () => {
  throw new Error('terminal-blocked-state / terminal-attention / pty-manager must not import electron')
})
vi.mock('../remote/remote-logger', () => ({
  mirrorToBatScripts: () => {},
  pickWhitelistedEnv: () => ({}),
}))

import { logger } from '../logger'
import type { PtyManager as PtyManagerType } from '../pty-manager'
import { ATTENTION_CHANGED_CHANNEL, computeTerminalAttention, TerminalAttentionNotifier } from '../terminal-attention'
import {
  CLAUDE_TRUST_PROMPT_CLI_VERSIONS,
  CLAUDE_TRUST_PROMPT_LABEL,
  CLAUDE_TRUST_PROMPT_MARKERS,
  CLAUDE_TRUST_PROMPT_WATCH_MS,
  ClaudeTrustPromptWatcher,
  hasClaudeTrustPrompt,
} from '../terminal-blocked-state'
import type { TerminalAttentionEvent } from '../../src/lib/terminal-attention'

const ESC = '\x1b'
/** The prompt as claude 2.1.339 draws it (shape of T1090's capture; colors and cursor moves made up). */
const PROMPT = [
  `${ESC}[?25l${ESC}[2J${ESC}[H`,
  `${ESC}[38;2;215;119;87m Quick safety check:${ESC}[39m Is this a project you created or one you trust?\r\n`,
  '\r\n',
  ` ${ESC}[1m❯${ESC}[22m 1. No, exit\r\n`,
  `   2. Yes,${ESC}[1CI${ESC}[1Ctrust${ESC}[1Cthis${ESC}[1Cfolder\r\n`,
].join('')
/**
 * BUG-291 / T1205: the prompt as claude 2.1.354 / 2.1.358 draw it (shape of T1203's ConPTY capture: title,
 * path, an OSC 8 link ended by `ESC \`, the menu; colors and cursor moves made up, the path is a placeholder).
 */
const URL_2354 = 'https://code.claude.com/docs/en/permissions'
const PROMPT_2354 = [
  `${ESC}[?25l${ESC}[2J${ESC}[H`,
  `${ESC}[38;2;215;119;87m Trust this folder?${ESC}[39m\r\n`,
  ` ${ESC}[2m<temp-folder>${ESC}[22m\r\n`,
  '\r\n',
  ` Files${ESC}[1Chere${ESC}[1Ccan${ESC}[1Crun${ESC}[1Ccode${ESC}[1Cwithout${ESC}[1Casking.`,
  ` Learn more: ${ESC}]8;;${URL_2354}${ESC}\\${URL_2354}${ESC}]8;;${ESC}\\\r\n`,
  '\r\n',
  ` ${ESC}[1m❯${ESC}[22m No, exit\r\n`,
  `   Yes,${ESC}[1CI${ESC}[1Ctrust${ESC}[1Cthis${ESC}[1Cfolder\r\n`,
  '\r\n',
  ` ${ESC}[2menter to confirm · esc to cancel${ESC}[22m\r\n`,
].join('')

describe('hasClaudeTrustPrompt (marker sets of claude 2.1.331–2.1.345 and 2.1.354 / 2.1.358)', () => {
  it('records the marker sets and the versions they come from', () => {
    expect(CLAUDE_TRUST_PROMPT_MARKERS).toEqual([
      ['Quick safety check', 'Yes, I trust this folder'],
      ['Files here can run code without asking', 'Yes, I trust this'],
    ])
    expect(CLAUDE_TRUST_PROMPT_CLI_VERSIONS).toEqual(['2.1.331', '2.1.339', '2.1.354', '2.1.358'])
    expect(CLAUDE_TRUST_PROMPT_LABEL).toBe('claude folder trust')
  })

  it('finds the prompt in plain text, with ANSI, and with cursor moves instead of spaces', () => {
    expect(hasClaudeTrustPrompt('Quick safety check: Is this a project…\n❯ No, exit\n  Yes, I trust this folder')).toBe(true)
    expect(hasClaudeTrustPrompt(PROMPT)).toBe(true)
    expect(hasClaudeTrustPrompt(`${ESC}[1mQuick${ESC}[0m ${ESC}[3msafety${ESC}[0m check … yes, i TRUST this folder`)).toBe(true)
  })

  it('BUG-291: finds the 2.1.354 / 2.1.358 screen (no "Quick safety check"; an OSC 8 link ended by ESC \\)', () => {
    expect(PROMPT_2354).not.toMatch(/Quick safety check/i)
    expect(hasClaudeTrustPrompt(PROMPT_2354)).toBe(true)
    expect(hasClaudeTrustPrompt(' Trust this folder? <temp-folder> Files here can run code without asking. Learn more: https://code.claude.com/docs/en/permissions ❯ No, exit\r\n   Yes, I trust this folder enter to confirm · esc to cancel')).toBe(true)
    // the repository / home folder variants (from the CLI's strings, not measured)
    expect(hasClaudeTrustPrompt('Trust this repository? … Files here can run code without asking. … ❯ No, exit / Yes, I trust this folder and its repository')).toBe(true)
    expect(hasClaudeTrustPrompt('Trust this repository and your home folder? … Files here can run code without asking. … Yes, I trust this repository and my home folder')).toBe(true)
  })

  it('one marker of a set alone, or neither, is not the prompt', () => {
    expect(hasClaudeTrustPrompt('Quick safety check')).toBe(false)
    expect(hasClaudeTrustPrompt('> Yes, I trust this folder')).toBe(false)
    expect(hasClaudeTrustPrompt('Files here can run code without asking.')).toBe(false)
    expect(hasClaudeTrustPrompt('Yes, I trust this')).toBe(false)
    // one string of each set is not a whole set either
    expect(hasClaudeTrustPrompt('Quick safety check … Files here can run code without asking')).toBe(false)
    expect(hasClaudeTrustPrompt('Welcome to Claude Code!\r\n> ')).toBe(false)
  })
})

function makeWatcher() {
  let t = 1_000_000
  const lines: string[] = []
  const changes: string[] = []
  const w = new ClaudeTrustPromptWatcher({ log: m => { lines.push(m) } }, id => { changes.push(id) }, () => t)
  return { w, lines, changes, advance: (ms: number) => { t += ms }, now: () => t }
}

describe('ClaudeTrustPromptWatcher', () => {
  it('reads nothing before a launch command (a reattached PTY, a recovery rebuild, a plain shell)', () => {
    const h = makeWatcher()
    h.w.output('abcdefgh-1234', PROMPT)
    expect(h.w.sinceOf('abcdefgh-1234')).toBeNull()
    expect(h.lines).toEqual([])
    expect(h.changes).toEqual([])
  })

  it('marks across chunks (a marker and an ANSI sequence split between them); logs the 8-char id and the pattern only', () => {
    const h = makeWatcher()
    h.w.arm('abcdefgh-1234')
    h.advance(1500)
    const cut1 = PROMPT.indexOf('safety') + 3
    const cut2 = PROMPT.indexOf(`${ESC}[1Ctrust`) + 2 // inside `ESC [ 1 C`
    h.w.output('abcdefgh-1234', PROMPT.slice(0, cut1))
    h.w.output('abcdefgh-1234', PROMPT.slice(cut1, cut2))
    expect(h.w.sinceOf('abcdefgh-1234')).toBeNull()
    h.w.output('abcdefgh-1234', PROMPT.slice(cut2))
    expect(h.w.sinceOf('abcdefgh-1234')).toBe(h.now())
    expect(h.changes).toEqual(['abcdefgh-1234'])
    expect(h.lines).toEqual(['[agent-command] launch-suspect terminal=abcdefgh pattern="claude folder trust" after=1500ms'])
    expect(h.lines.join('\n')).not.toMatch(/safety|trust this|1234/)
    // marked: more output changes nothing
    h.w.output('abcdefgh-1234', PROMPT)
    expect(h.changes).toHaveLength(1)
  })

  it('BUG-291: marks the 2.1.354 screen across chunks (the OSC 8 link split inside its `ESC \\`)', () => {
    const h = makeWatcher()
    h.w.arm('abcdefgh-2354')
    h.advance(700)
    const cut1 = PROMPT_2354.indexOf(`${ESC}\\`) + 1 // between ESC and `\`
    const cut2 = PROMPT_2354.indexOf('without') + 3
    h.w.output('abcdefgh-2354', PROMPT_2354.slice(0, cut1))
    h.w.output('abcdefgh-2354', PROMPT_2354.slice(cut1, cut2))
    expect(h.w.sinceOf('abcdefgh-2354')).toBeNull()
    h.w.output('abcdefgh-2354', PROMPT_2354.slice(cut2))
    expect(h.w.sinceOf('abcdefgh-2354')).toBe(h.now())
    expect(h.lines).toEqual(['[agent-command] launch-suspect terminal=abcdefgh pattern="claude folder trust" after=700ms'])
    expect(h.lines.join('\n')).not.toMatch(/Files here|trust this|2354/)
  })

  it('output during an agent turn is never the prompt (a reply that quotes the strings)', () => {
    const h = makeWatcher()
    h.w.arm('t1')
    h.w.output('t1', PROMPT, () => true)
    expect(h.w.sinceOf('t1')).toBeNull()
    h.w.output('t1', 'x', () => false) // the quoted text was not kept either
    expect(h.w.sinceOf('t1')).toBeNull()
  })

  it('only within CLAUDE_TRUST_PROMPT_WATCH_MS of the launch command; a mark stays past it', () => {
    const h = makeWatcher()
    h.w.arm('late')
    h.advance(CLAUDE_TRUST_PROMPT_WATCH_MS + 1)
    h.w.output('late', PROMPT)
    expect(h.w.sinceOf('late')).toBeNull()
    expect(h.w.isWatching('late')).toBe(false)

    h.w.arm('kept')
    h.w.output('kept', PROMPT)
    h.advance(CLAUDE_TRUST_PROMPT_WATCH_MS * 10)
    expect(h.w.sinceOf('kept')).not.toBeNull()
  })

  it('user input / a mouse press clear it and keep watching (a redraw still showing the prompt marks again)', () => {
    const h = makeWatcher()
    h.w.arm('t1')
    h.w.output('t1', PROMPT)
    h.w.clearForUser('t1', 'user input')
    expect(h.w.sinceOf('t1')).toBeNull()
    expect(h.lines.at(-1)).toBe('[claude-trust] terminal=t1 cleared (user input)')
    expect(h.w.isWatching('t1')).toBe(true)
    h.w.output('t1', 'Welcome to Claude Code') // after "Yes": the old screen is not read again
    expect(h.w.sinceOf('t1')).toBeNull()
    h.w.output('t1', PROMPT) // the menu redrawn after an arrow key
    expect(h.w.sinceOf('t1')).not.toBeNull()
    h.w.clearForUser('t1', 'mouse press')
    expect(h.lines.at(-1)).toBe('[claude-trust] terminal=t1 cleared (mouse press)')
    expect(h.changes).toEqual(['t1', 't1', 't1', 't1'])
    h.w.clearForUser('t1', 'user input') // nothing marked: no change, no log
    expect(h.changes).toHaveLength(4)
  })

  it('a hook report, the PTY ending and the recovery end the watch', () => {
    const h = makeWatcher()
    for (const id of ['a', 'b', 'c', 'd']) h.w.arm(id)
    for (const id of ['a', 'b', 'c']) h.w.output(id, PROMPT)
    h.w.hookReported('a')
    h.w.forget('b')
    h.w.hookReported('d') // watched, not marked: ends silently
    expect(h.w.isWatching('d')).toBe(false)
    h.w.clearAll()
    expect(['a', 'b', 'c', 'd'].map(id => h.w.sinceOf(id))).toEqual([null, null, null, null])
    expect(h.lines.filter(l => l.startsWith('[claude-trust]'))).toEqual([
      '[claude-trust] terminal=a cleared (hook report)',
      '[claude-trust] terminal=b cleared (the PTY ended)',
      '[claude-trust] terminal=c cleared (Terminal Server recovery)',
    ])
    h.w.output('a', PROMPT) // no longer watched
    expect(h.w.sinceOf('a')).toBeNull()
  })

  it('a new launch command into a marked PTY starts over', () => {
    const h = makeWatcher()
    h.w.arm('t1')
    h.w.output('t1', PROMPT)
    h.w.arm('t1')
    expect(h.w.sinceOf('t1')).toBeNull()
    expect(h.lines.at(-1)).toBe('[claude-trust] terminal=t1 cleared (a new launch command)')
  })
})

describe('computeTerminalAttention: trust', () => {
  it('trust after a hook reason and before tower; no trust = unchanged', () => {
    expect(computeTerminalAttention('t', null, null, false, 42)).toEqual({ id: 't', blockedReason: 'trust', blockedSince: 42, pendingQuestions: 0 })
    expect(computeTerminalAttention('t', { reason: 'permission', since: 7, source: 'hook' } as never, null, false, 42)).toMatchObject({ blockedReason: 'permission', blockedSince: 7 })
    expect(computeTerminalAttention('t', null, { pending: 1, blockingSince: 5, pendingSince: 5 } as never, false, 42)).toMatchObject({ blockedReason: 'trust', blockedSince: 42, pendingQuestions: 1 })
    expect(computeTerminalAttention('t', null, null)).toEqual({ id: 't', pendingQuestions: 0 })
  })
})

// ── PtyManager (fake node-pty) + the notifier, wired as main.ts / headless do ──

class FakePty {
  onData = vi.fn()
  onExit = vi.fn()
  kill = vi.fn()
  write = vi.fn()
  resize = vi.fn()
  pid = 0
}

const ptySpawn = vi.fn((_shell: string, _args: string[], _opts: unknown) => new FakePty())
const TAB = { cwd: os.tmpdir(), type: 'terminal' as const, shell: '/bin/sh' }
let PtyManager: typeof PtyManagerType

beforeAll(async () => {
  const req = createRequire(path.resolve(__dirname, '..', 'pty-manager.ts'))
  const resolved = req.resolve('@lydell/node-pty')
  req.cache[resolved] = { id: resolved, filename: resolved, loaded: true, exports: { spawn: ptySpawn } } as unknown as NodeJS.Module
  ;({ PtyManager } = await import('../pty-manager'))
})

let dataDir: string
const managers: PtyManagerType[] = []
const logs: string[] = []

beforeEach(() => {
  logs.length = 0
  vi.spyOn(logger, 'log').mockImplementation((...args: unknown[]) => { logs.push(args.map(String).join(' ')) })
  vi.spyOn(logger, 'warn').mockImplementation(() => {})
  vi.spyOn(logger, 'error').mockImplementation(() => {})
  ptySpawn.mockClear()
  dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 't1097-pty-'))
})

afterEach(() => {
  for (const manager of managers.splice(0)) manager.dispose()
  fs.rmSync(dataDir, { recursive: true, force: true })
  vi.restoreAllMocks()
})

const settle = () => new Promise(resolve => setImmediate(resolve))

function setup() {
  const sent: TerminalAttentionEvent[] = []
  let notifier: TerminalAttentionNotifier | null = null
  const fakes = new Map<string, FakePty>()
  const manager = new PtyManager({ emit: vi.fn(), dataDir, onBlockedChange: id => notifier?.refresh(id) })
  managers.push(manager)
  notifier = new TerminalAttentionNotifier({
    getBlockedState: id => manager.getBlockedState(id),
    isTurnActive: id => manager.isAgentTurnActive(id),
    getClaudeTrustPromptSince: id => manager.getClaudeTrustPromptSince(id),
    emit: (channel, payload) => {
      expect(channel).toBe(ATTENTION_CHANGED_CHANNEL)
      sent.push(payload as TerminalAttentionEvent)
      return 1
    },
    logger,
  })
  const create = (id: string, agentPreset?: string) => {
    const before = ptySpawn.mock.results.length
    expect(manager.create({ id, ...TAB, ...(agentPreset ? { agentPreset } : {}) })).toBe(true)
    fakes.set(id, ptySpawn.mock.results[before].value as FakePty)
  }
  const output = (id: string, data: string) => {
    const onData = fakes.get(id)!.onData.mock.calls.at(-1)![0] as (d: string) => void
    onData(data)
  }
  const exit = (id: string) => {
    const onExit = fakes.get(id)!.onExit.mock.calls.at(-1)![0] as (e: { exitCode: number }) => void
    onExit({ exitCode: 0 })
  }
  const of = (id: string) => sent.filter(e => e.id === id)
  return { manager, sent, create, output, exit, of, fakes }
}

describe('PtyManager: a claude tab at its folder trust prompt → terminal:attention-changed trust (T1097)', () => {
  it('launch command → prompt → trust; Enter clears it; session-start ends the watch', async () => {
    const h = setup()
    h.create('cl', 'claude-cli')
    h.manager.writeLaunchCommand('cl', 'claude\r')
    h.output('cl', PROMPT)
    await settle()
    expect(h.of('cl')).toEqual([{ id: 'cl', blockedReason: 'trust', blockedSince: expect.any(Number), pendingQuestions: 0 }])
    expect(h.manager.getClaudeTrustPromptSince('cl')).toEqual(expect.any(Number))
    expect(logs.some(l => /^\[agent-command\] launch-suspect terminal=cl pattern="claude folder trust" after=\d+ms$/.test(l))).toBe(true)
    // 🔴 contract: not `blocked`, not started, detection unchanged
    expect(h.manager.getBlockedState('cl')).toBeNull()
    expect(h.manager.getAgentStartedAt('cl')).toBeNull()
    // read only: nothing written into the PTY but the launch command
    expect(h.fakes.get('cl')!.write.mock.calls.map(c => c[0])).toEqual(['claude\r'])

    h.manager.noteUserInput('cl', '\r')
    await settle()
    expect(h.of('cl').at(-1)).toEqual({ id: 'cl', pendingQuestions: 0 })
    h.manager.reportHookEvent('cl', 'session-start')
    h.output('cl', PROMPT) // past the prompt: a later screen quoting it is not read
    await settle()
    expect(h.manager.getClaudeTrustPromptSince('cl')).toBeNull()
    expect(h.of('cl')).toHaveLength(2)
  })

  it('a hook report and the PTY ending clear a marked tab', async () => {
    const h = setup()
    for (const id of ['h1', 'x1']) {
      h.create(id, 'claude-cli')
      h.manager.writeLaunchCommand(id, 'claude\r')
      h.output(id, PROMPT)
    }
    await settle()
    h.manager.reportHookEvent('h1', 'session-start')
    h.exit('x1')
    await settle()
    expect(h.of('h1').at(-1)).toEqual({ id: 'h1', pendingQuestions: 0 })
    expect(h.of('x1').at(-1)).toEqual({ id: 'x1', pendingQuestions: 0 })
    expect(h.manager.getClaudeTrustPromptSince('x1')).toBeNull()
  })

  it('a mouse press clears it too', async () => {
    const h = setup()
    h.create('m1', 'claude-cli')
    h.manager.writeLaunchCommand('m1', 'claude\r')
    h.output('m1', PROMPT)
    h.manager.noteMousePress('m1')
    await settle()
    expect(h.manager.getClaudeTrustPromptSince('m1')).toBeNull()
  })

  it('a helper dispatch command arms it as well', async () => {
    const h = setup()
    h.create('wk', 'claude-cli')
    h.manager.holdInputForDispatch('wk')
    h.manager.writeDispatchCommand('wk', 'claude "/ct-exec T0001"\r')
    h.output('wk', PROMPT)
    await settle()
    expect(h.of('wk').at(-1)).toMatchObject({ blockedReason: 'trust' })
  })

  it('BUG-291: the 2.1.354 / 2.1.358 screen after a launch command and after a helper dispatch command', async () => {
    const h = setup()
    h.create('cl2', 'claude-cli')
    h.manager.writeLaunchCommand('cl2', 'claude\r')
    h.output('cl2', PROMPT_2354)
    h.create('wk2', 'claude-cli')
    h.manager.holdInputForDispatch('wk2')
    h.manager.writeDispatchCommand('wk2', 'claude "/ct-exec T0001"\r')
    h.output('wk2', PROMPT_2354)
    await settle()
    for (const id of ['cl2', 'wk2']) {
      expect(h.of(id).at(-1)).toEqual({ id, blockedReason: 'trust', blockedSince: expect.any(Number), pendingQuestions: 0 })
      const line = new RegExp(`^\\[agent-command\\] launch-suspect terminal=${id} pattern="claude folder trust" after=\\d+ms$`)
      expect(logs.some(l => line.test(l))).toBe(true)
      // 🔴 contract unchanged: not `blocked`, not started, read only
      expect(h.manager.getBlockedState(id)).toBeNull()
      expect(h.manager.getAgentStartedAt(id)).toBeNull()
    }
    expect(h.fakes.get('cl2')!.write.mock.calls.map(c => c[0])).toEqual(['claude\r'])
    expect(logs.join('\n')).not.toMatch(/Files here|trust this folder|<temp-folder>/)
  })

  it('only claude tabs: a shell, codex, agy or a tab without a launch command is never marked', async () => {
    const h = setup()
    h.create('sh')
    h.create('cx', 'codex-cli')
    h.create('ag', 'antigravity-cli')
    h.create('nl', 'claude-cli') // no launch command (as a PTY reattached after BAT reopened)
    for (const id of ['sh', 'cx', 'ag']) h.manager.writeLaunchCommand(id, 'x\r')
    for (const id of ['sh', 'cx', 'ag', 'nl']) h.output(id, PROMPT)
    await settle()
    for (const id of ['sh', 'cx', 'ag', 'nl']) {
      expect(h.manager.getClaudeTrustPromptSince(id)).toBeNull()
      expect(h.of(id).filter(e => e.blockedReason === 'trust')).toEqual([])
    }
  })

  it('the replay after BAT reopened is not read', async () => {
    const h = setup()
    h.create('rp', 'claude-cli')
    h.manager.writeLaunchCommand('rp', 'claude\r')
    const internals = h.manager as unknown as { handleReplayBuffer(id: string, lines: string[]): void }
    internals.handleReplayBuffer('rp', PROMPT.split('\r\n'))
    await settle()
    expect(h.manager.getClaudeTrustPromptSince('rp')).toBeNull()
  })

  it('D155: the event carries state fields only; no log line carries the output', async () => {
    const h = setup()
    h.create('cl', 'claude-cli')
    h.manager.writeLaunchCommand('cl', 'claude\r')
    h.output('cl', `SECRET-T1097 ${PROMPT}`)
    await settle()
    for (const event of h.sent) {
      for (const key of Object.keys(event)) expect(['id', 'blockedReason', 'blockedSince', 'pendingQuestions', 'questionsSince', 'busy']).toContain(key)
    }
    expect(logs.join('\n')).not.toMatch(/SECRET-T1097|Quick safety|trust this folder/)
  })
})

describe('wiring and the contract (source guard, T1097)', () => {
  const read = (...p: string[]) => fs.readFileSync(path.resolve(__dirname, '..', ...p), 'utf8')

  it('Electron main and headless pass the trust prompt to their notifier', () => {
    expect(read('main.ts')).toMatch(/terminalAttention = new TerminalAttentionNotifier\(\{[^}]*getClaudeTrustPromptSince: id => ptyManager\?\.getClaudeTrustPromptSince\(id\) \?\? null,/)
    expect(read('remote', 'headless-entry.ts')).toMatch(/attention = new TerminalAttentionNotifier\(\{[^}]*getClaudeTrustPromptSince: id => opts\.getPtyManager\(\)\?\.getClaudeTrustPromptSince\(id\) \?\? null,/)
  })

  it('🔴 the query answers (`blockedReason`, `agentStarted`) never read it', () => {
    const query = read('terminal-query-handlers.ts')
    expect(query).not.toMatch(/ClaudeTrust|getClaudeTrustPromptSince|'trust'/)
    const blocked = read('terminal-blocked-state.ts')
    // the tracker's reasons stay as they were (no `trust` among them)
    expect(blocked).not.toMatch(/(?:BlockedReason|HookBlockedReason)\s*=[^\n]*'trust'/)
  })
})

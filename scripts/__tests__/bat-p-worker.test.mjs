// @vitest-environment node
// PLAN-079 W2 / T1166 — scripts/bat-p-worker.mjs, the API credit Worker wrapper (contract C-5 / C-6, D1041):
//   - reason codes from T1164 r1–r6-shaped stream JSON (and the T1166 Q-3 (a) AskUserQuestion shape)
//   - C-5 ①: the work order under $CT_HOME (never the worktree's copy), else the cwd's repo; hot then archive
//   - C-5 ②: `<ID> 需要協助` only for PENDING / IN_PROGRESS or an unreadable work order (DONE + a last turn over the
//     budget → nothing sent); ③ `--source <full ID>`, `--submit` only with CT_MODE=yolo, manual message otherwise
//   - C-6 ①: `final: false` first, `final: true` with usd / turns / reason last
//   - key-source-mismatch ends claude; exit code = claude's (mismatch: 1)
//   - 🔴 no 8-character fragment of a fake key in printed lines, log records or reports
//   - the copied constants agree with src/lib/credit-mode.ts; a real child process run (node as a fake claude)
// The fake key is built at run time (no full key pattern in the source, PLAN-078 principle 5).
import { EventEmitter } from 'events'
import { PassThrough } from 'stream'
import { spawnSync } from 'child_process'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'fs'
import { tmpdir } from 'os'
import { dirname, join } from 'path'
import { fileURLToPath } from 'url'
import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  API_COST_REPORT_CHANNEL,
  API_WORKER_REASONS,
  CLAUDE_FAILURE_REASONS,
  CLAUDE_FLAG,
  classifyReason,
  finalLine,
  frontmatterStatus,
  needsHelp,
  notifyPlan,
  parseWrapperArgs,
  readWorkorderStatus,
  resolveClaudeExecutable,
  runWorker,
  shouldSendHelp,
  toolLine,
  workorderRoot,
} from '../bat-p-worker.mjs'
import * as creditMode from '../../src/lib/credit-mode'

const HERE = dirname(fileURLToPath(import.meta.url))
const WRAPPER = join(HERE, '..', 'bat-p-worker.mjs')
const FAKE_KEY = ['sk', 'ant', 'api03', 'Wd5Qa9Ze2Rx7Tc4Yv1Ub8In3Om6Pl0KjHgFfEeDd'].join('-')
const FRAGMENTS = Array.from({ length: FAKE_KEY.length - 7 }, (_, i) => FAKE_KEY.slice(i, i + 8))
function expectNoKey(value, label) {
  const text = typeof value === 'string' ? value : JSON.stringify(value)
  for (const fragment of FRAGMENTS) expect(text.includes(fragment), `${label} contains "${fragment}"`).toBe(false)
}

const temps = []
const tempDir = (prefix) => {
  const dir = mkdtempSync(join(tmpdir(), prefix))
  temps.push(dir)
  return dir
}
afterEach(() => {
  for (const dir of temps.splice(0)) rmSync(dir, { recursive: true, force: true })
})
const workorderText = (status) => `---\nschema_version: 1\nid: T9001\nstatus: ${status}\ntitle: "x"\n---\n# T9001\n\nstatus: DONE (body text, not frontmatter)\n`

// ── stream JSON shapes (T1164 r1–r6, T1166 Q-3; trimmed) ─────────────────

const init = (apiKeySource = 'ANTHROPIC_API_KEY') => ({ type: 'system', subtype: 'init', apiKeySource, permissionMode: 'auto', model: 'claude-haiku-5-5', tools: ['Bash', 'Read'] })
const toolUse = (name, input) => ({ type: 'assistant', message: { content: [{ type: 'tool_use', id: 'toolu_1', name, input }] } })
const text = (t, extra = {}) => ({ type: 'assistant', message: { content: [{ type: 'text', text: t }] }, ...extra })
const toolResult = (content, isError = false) => ({ type: 'user', message: { content: [{ type: 'tool_result', tool_use_id: 'toolu_1', is_error: isError, content }] } })
const result = (fields = {}) => ({ type: 'result', subtype: 'success', is_error: false, num_turns: 19, total_cost_usd: 0.028, terminal_reason: 'completed', permission_denials: [], result: 'Done.', ...fields })

// ── parsing ──────────────────────────────────────────────────────────────

describe('parseWrapperArgs', () => {
  it('--workorder <ID> --claude <claude> [args…] (everything after --claude is claude\'s, flags included)', () => {
    expect(parseWrapperArgs(['--workorder', 't1166', '--claude', 'C:/c/claude.exe', '-p', '--workorder', 'x', '/ct-exec T1166']))
      .toEqual({ workorder: 'T1166', claude: 'C:/c/claude.exe', claudeArgs: ['-p', '--workorder', 'x', '/ct-exec T1166'] })
    expect(parseWrapperArgs(['--workorder', 'LB-T0184', '--claude', 'claude'])).toEqual({ workorder: 'LB-T0184', claude: 'claude', claudeArgs: [] })
    for (const bad of [[], ['--workorder', 'T1'], ['--claude', 'c'], ['--workorder', 'bad', '--claude', 'c'], ['--workorder', 'T1', '--claude'], ['-x']]) {
      expect(parseWrapperArgs(bad), JSON.stringify(bad)).toHaveProperty('error')
    }
  })

  it('frontmatterStatus reads the frontmatter only', () => {
    expect(frontmatterStatus(workorderText('IN_PROGRESS'))).toBe('IN_PROGRESS')
    expect(frontmatterStatus('\uFEFF---\r\nstatus: "done"  # final\r\n---\r\n')).toBe('DONE')
    expect(frontmatterStatus("---\nstatus: 'PARTIAL'\n---\n")).toBe('PARTIAL')
    expect(frontmatterStatus('# no frontmatter\nstatus: DONE\n')).toBeNull()
    expect(frontmatterStatus('---\nid: T1\n---\nstatus: DONE\n')).toBeNull()
    expect(frontmatterStatus('---\n  status: DONE\n---\n')).toBeNull() // nested key, not the top-level status
    expect(frontmatterStatus('---\nstatus: 1 2\n---\n')).toBeNull()
  })
})

// ── C-5 ① which work order ───────────────────────────────────────────────

describe('C-5 ①: the work order that is read', () => {
  function scene() {
    const root = tempDir('t1166-wo-')
    const main = join(root, 'repo')
    const worktree = join(root, '.bat-worktrees', 'repo', 'T9001')
    mkdirSync(join(main, '_ct-workorders', '_archive', 'workorders'), { recursive: true })
    mkdirSync(join(main, '.git'))
    mkdirSync(join(worktree, '_ct-workorders'), { recursive: true })
    writeFileSync(join(worktree, '.git'), 'gitdir: ../../../repo/.git/worktrees/T9001\n')
    return { main, worktree }
  }

  it('🔴 Q-3 (c): with CT_HOME the main checkout\'s copy is read, never the worktree\'s (two different statuses)', () => {
    const s = scene()
    writeFileSync(join(s.main, '_ct-workorders', 'T9001-fake.md'), workorderText('DONE'))
    writeFileSync(join(s.worktree, '_ct-workorders', 'T9001-fake.md'), workorderText('IN_PROGRESS'))
    const isolated = readWorkorderStatus('T9001', { env: { CT_HOME: s.main }, cwd: s.worktree })
    expect(isolated).toEqual({ status: 'DONE' })
    expect(needsHelp(isolated)).toBe(false)
    // without CT_HOME: the cwd's repo (here the worktree) — a non-isolated Worker's cwd is the main checkout
    expect(readWorkorderStatus('T9001', { env: {}, cwd: s.worktree })).toEqual({ status: 'IN_PROGRESS' })
    expect(readWorkorderStatus('T9001', { env: {}, cwd: join(s.main, '_ct-workorders') })).toEqual({ status: 'DONE' })
    expect(workorderRoot({ env: { CT_HOME: ` ${s.main} ` }, cwd: s.worktree })).toBe(s.main)
  })

  it('hot first, then _archive/workorders; not found / ambiguous / unparsable / no repo', () => {
    const s = scene()
    writeFileSync(join(s.main, '_ct-workorders', '_archive', 'workorders', 'T9001-old.md'), workorderText('DONE'))
    expect(readWorkorderStatus('T9001', { env: { CT_HOME: s.main } })).toEqual({ status: 'DONE' })
    expect(readWorkorderStatus('T9002', { env: { CT_HOME: s.main } })).toEqual({ status: null, problem: 'not-found' })
    expect(readWorkorderStatus('T900', { env: { CT_HOME: s.main } })).toEqual({ status: null, problem: 'not-found' }) // T900- ≠ T9001-
    writeFileSync(join(s.main, '_ct-workorders', 'T9003-a.md'), workorderText('DONE'))
    writeFileSync(join(s.main, '_ct-workorders', 'T9003-b.md'), workorderText('DONE'))
    expect(readWorkorderStatus('T9003', { env: { CT_HOME: s.main } })).toEqual({ status: null, problem: 'ambiguous' })
    writeFileSync(join(s.main, '_ct-workorders', 'T9004-x.md'), '# no frontmatter\n')
    expect(readWorkorderStatus('T9004', { env: { CT_HOME: s.main } })).toEqual({ status: null, problem: 'unparsable' })
    const outside = tempDir('t1166-norepo-')
    expect(readWorkorderStatus('T9001', { env: {}, cwd: outside, exists: () => false })).toEqual({ status: null, problem: 'not-found' })
  })

  it('C-5 ②: only PENDING / IN_PROGRESS or no readable status needs help', () => {
    expect(needsHelp({ status: 'PENDING' })).toBe(true)
    expect(needsHelp({ status: 'IN_PROGRESS' })).toBe(true)
    for (const problem of ['not-found', 'ambiguous', 'unreadable', 'unparsable']) expect(needsHelp({ status: null, problem })).toBe(true)
    for (const status of ['DONE', 'FIXED', 'PARTIAL', 'BLOCKED', 'FAILED', 'ABANDONED']) expect(needsHelp({ status }), status).toBe(false)
  })
})

// ── reason codes ─────────────────────────────────────────────────────────

describe('classifyReason (contract table「原因代號」)', () => {
  const PENDING = { status: 'PENDING' }
  const IN_PROGRESS = { status: 'IN_PROGRESS' }
  it('T1164 r1–r6 and the other codes', () => {
    // r1: the work order is DONE
    expect(classifyReason({ read: { status: 'DONE' }, result: result() })).toBe('ok')
    // DONE, then a last turn over the budget (exit 1) → still ok (nothing sent, C-5 ②)
    expect(classifyReason({ read: { status: 'DONE' }, result: result({ subtype: 'error_max_budget_usd', is_error: true }), exitCode: 1 })).toBe('ok')
    // r6: BLOCKED by the Worker itself → ok (a final status)
    expect(classifyReason({ read: { status: 'BLOCKED' }, result: result() })).toBe('ok')
    // r2: permissions refused (dontAsk), exit 0, success
    expect(classifyReason({ read: PENDING, result: result({ permission_denials: [{ tool_name: 'Bash', tool_use_id: 'x' }, { tool_name: 'Write' }] }) })).toBe('permission-denied')
    // r3 / r4
    expect(classifyReason({ read: PENDING, result: result({ subtype: 'error_max_budget_usd', is_error: true, terminal_reason: 'budget_exhausted' }), exitCode: 1 })).toBe('budget-reached')
    expect(classifyReason({ read: IN_PROGRESS, result: result({ subtype: 'error_max_turns', is_error: true }), exitCode: 1 })).toBe('max-turns')
    // r5: the last message asks the user
    expect(classifyReason({ read: IN_PROGRESS, result: result({ result: '請選擇 A 或 B 後告訴我。' }) })).toBe('question-pending')
    expect(classifyReason({ read: IN_PROGRESS, result: result({ result: 'Which option do you prefer, A or B?' }) })).toBe('question-pending')
    // Q-3 (a): AskUserQuestion called (not offered under -p) / refused
    expect(classifyReason({ read: IN_PROGRESS, result: result({ result: 'The tool is not available.' }), askedUser: true })).toBe('question-pending')
    expect(classifyReason({ read: IN_PROGRESS, result: result({ permission_denials: [{ tool_name: 'AskUserQuestion' }, { tool_name: 'Bash' }] }) })).toBe('question-pending')
    // credit / spend limit
    expect(classifyReason({ read: IN_PROGRESS, result: result({ is_error: true, result: 'Credit balance is too low' }), exitCode: 1 })).toBe('credit-exhausted')
    expect(classifyReason({ read: IN_PROGRESS, result: result({ is_error: true, result: 'API Error: 400 You have reached your specified workspace API usage limits.' }) })).toBe('credit-exhausted')
    expect(classifyReason({ read: PENDING, result: null, apiError: 'billing_error', exitCode: 1 })).toBe('credit-exhausted')
    // other errors / no result / spawn failure
    expect(classifyReason({ read: PENDING, result: result({ is_error: true, result: 'API Error: 500' }) })).toBe('claude-error')
    expect(classifyReason({ read: PENDING, result: null, exitCode: 1 })).toBe('claude-error')
    expect(classifyReason({ read: PENDING, spawnFailed: true })).toBe('claude-error')
    // nothing of the above, the work order not finished
    expect(classifyReason({ read: IN_PROGRESS, result: result({ result: 'I made the change.' }) })).toBe('incomplete')
    // key source first, whatever else
    expect(classifyReason({ keySourceMismatch: true, read: { status: 'DONE' } })).toBe('key-source-mismatch')
  })

  it('every code is one of the contract\'s, and the copies agree with src/lib/credit-mode.ts', () => {
    expect(API_WORKER_REASONS).toEqual([...creditMode.API_WORKER_REASONS])
    expect(API_COST_REPORT_CHANNEL).toBe(creditMode.API_COST_REPORT_CHANNEL)
    expect(CLAUDE_FLAG).toBe(creditMode.CREDIT_WORKER_WRAPPER_CLAUDE_FLAG)
    expect(creditMode.CREDIT_WORKER_WRAPPER_SCRIPT).toBe('bat-p-worker.mjs')
  })
})

describe('progress lines', () => {
  it('a tool name and a short target; control characters removed', () => {
    expect(toolLine({ name: 'Read', input: { file_path: 'C:\\repo\\src\\a.ts' } })).toBe('  - Read a.ts')
    expect(toolLine({ name: 'Bash', input: { command: 'git commit -m "x"' } })).toBe('  - Bash git')
    expect(toolLine({ name: 'Grep', input: { pattern: 'foo.*bar' } })).toBe('  - Grep foo.*bar')
    expect(toolLine({ name: 'WebFetch', input: { url: 'https://example.com/a?b=1' } })).toBe('  - WebFetch example.com')
    expect(toolLine({ name: 'TodoWrite', input: { todos: [] } })).toBe('  - TodoWrite')
    expect(toolLine({ name: 'Bash', input: { command: '\u001b]0;evil\u0007ls' } })).not.toMatch(/[\u0000-\u001f]/)
    expect(toolLine({ name: 'Read', input: { file_path: `/x/${'a'.repeat(200)}.md` } }).length).toBeLessThanOrEqual(4 + 4 + 1 + 60)
    expect(finalLine({ reason: 'ok', usd: 0.0281234, turns: 19, exitCode: 0 })).toBe('api-worker: ok (usd 0.0281, turns 19, exit 0)')
    expect(finalLine({ reason: 'claude-error', usd: null, turns: null, exitCode: 1 })).toBe('api-worker: claude-error (usd n/a, turns n/a, exit 1)')
  })
})

describe('notifyPlan (C-5 ③)', () => {
  const ENV = { BAT_TOWER_TERMINAL_ID: 'tower-1', BAT_REMOTE_PORT: '1', BAT_REMOTE_TOKEN: 'batcap.x' }
  it('yolo → --submit; on / ask / missing → prefilled; off / no notify env → manual; the full ID', () => {
    expect(notifyPlan('LB-T0184', { ...ENV, CT_MODE: 'yolo' })).toEqual({ mode: 'notify', message: 'LB-T0184 需要協助', submit: true, args: ['--source', 'LB-T0184', '--target', 'tower-1', '--submit', 'LB-T0184 需要協助'] })
    for (const mode of ['on', 'ask', undefined, 'weird']) {
      const plan = notifyPlan('T1', { ...ENV, ...(mode ? { CT_MODE: mode } : {}) })
      expect(plan, String(mode)).toEqual({ mode: 'notify', message: 'T1 需要協助', submit: false, args: ['--source', 'T1', '--target', 'tower-1', 'T1 需要協助'] })
    }
    expect(notifyPlan('T1', { ...ENV, CT_MODE: 'off' })).toMatchObject({ mode: 'manual', why: 'CT_MODE=off' })
    expect(notifyPlan('T1', { CT_MODE: 'yolo', BAT_REMOTE_PORT: '1', BAT_REMOTE_TOKEN: 't' })).toMatchObject({ mode: 'manual', why: 'no BAT notify env' })
  })
})

describe('resolveClaudeExecutable', () => {
  it('a path as it is; a bare name on PATH; a Windows npm shim → its claude.exe; else null', () => {
    expect(resolveClaudeExecutable('C:/x/claude.exe', { platform: 'win32', exists: () => false })).toBe('C:/x/claude.exe')
    expect(resolveClaudeExecutable('claude', { env: { PATH: '/a:/b' }, platform: 'linux', exists: f => f === join('/b', 'claude') })).toBe(join('/b', 'claude'))
    expect(resolveClaudeExecutable('claude', { env: { PATH: 'C:\\a;C:\\b' }, platform: 'win32', exists: f => f === join('C:\\b', 'claude.exe') })).toBe(join('C:\\b', 'claude.exe'))
    const shim = join('C:\\npm', 'node_modules', '@anthropic-ai', 'claude-code', 'bin', 'claude.exe')
    expect(resolveClaudeExecutable('claude', { env: { Path: 'C:\\npm' }, platform: 'win32', exists: f => f === join('C:\\npm', 'claude.cmd') || f === shim })).toBe(shim)
    expect(resolveClaudeExecutable('claude', { env: { PATH: 'C:\\npm' }, platform: 'win32', exists: f => f === join('C:\\npm', 'claude.cmd') })).toBeNull()
    expect(resolveClaudeExecutable('', {})).toBeNull()
  })
})

// ── runWorker with a fake claude ─────────────────────────────────────────

function fakeSpawn(events, { exitCode = 0, onKill } = {}) {
  const calls = []
  const spawn = vi.fn((file, args, opts) => {
    const child = new EventEmitter()
    child.stdout = new PassThrough()
    let killed = false
    child.kill = vi.fn(() => {
      killed = true
      onKill?.()
      setImmediate(() => child.emit('close', null, 'SIGTERM'))
      return true
    })
    calls.push({ file, args, opts, child })
    setImmediate(() => {
      for (const e of events) {
        if (killed) break
        child.stdout.write(`${JSON.stringify(e)}\n`)
      }
      setImmediate(() => { if (!killed) child.emit('close', exitCode, null) })
    })
    return child
  })
  return { spawn, calls }
}

function harness({ events, exitCode = 0, status = 'PENDING', env = {}, notifyCode = 0 } = {}) {
  const printed = []
  const logs = []
  const reports = []
  const notifies = []
  const fake = fakeSpawn(events, { exitCode })
  const deps = {
    env: { BAT_TOWER_TERMINAL_ID: 'tower-1', BAT_REMOTE_PORT: '1', BAT_REMOTE_TOKEN: 'batcap.test', CT_MODE: 'yolo', ANTHROPIC_API_KEY: FAKE_KEY, ...env },
    cwd: '/w/repo',
    print: line => printed.push(line),
    log: (event, data) => logs.push({ event, ...data }),
    report: async (cost) => { reports.push(cost); return { ok: true } },
    notify: async (args) => { notifies.push(args); return notifyCode },
    readStatus: () => (status ? { status } : { status: null, problem: 'not-found' }),
    resolveClaude: launch => launch,
    spawn: fake.spawn,
  }
  return { deps, printed, logs, reports, notifies, fake }
}
const ARGV = ['--workorder', 'T1166', '--claude', 'C:/c/claude.exe', '-p', '--output-format', 'stream-json', '--verbose', '/ct-exec T1166']

describe('runWorker', () => {
  it('r1: DONE → final report ok, nothing sent, exit = claude\'s; claude gets the W1 arguments as an array', async () => {
    const h = harness({ status: 'DONE', events: [init(), toolUse('Read', { file_path: '/w/repo/_ct-workorders/T1166-x.md' }), toolUse('Bash', { command: 'git commit -m x' }), text('Done; reported.'), result()] })
    expect(await runWorker(ARGV, h.deps)).toBe(0)
    expect(h.fake.calls[0].file).toBe('C:/c/claude.exe')
    expect(h.fake.calls[0].args).toEqual(['-p', '--output-format', 'stream-json', '--verbose', '/ct-exec T1166'])
    expect(h.fake.calls[0].opts).toMatchObject({ stdio: ['ignore', 'pipe', 'inherit'], cwd: '/w/repo' })
    expect(h.reports).toEqual([
      { final: false, usd: null, turns: null, reason: null },
      { final: true, usd: 0.028, turns: 19, reason: 'ok' },
    ])
    expect(h.notifies).toEqual([])
    expect(h.printed).toContain('  - Read T1166-x.md')
    expect(h.printed).toContain('  - Bash git')
    expect(h.printed.at(-1)).toBe('api-worker: ok (usd 0.028, turns 19, exit 0)')
    expect(h.logs.find(l => l.event === 'end')).toMatchObject({ workorder: 'T1166', reason: 'ok', usd: 0.028, turns: 19, exit: 0, status: 'DONE', notified: 'not-needed', toolCalls: 2 })
  })

  it('Q-3: two result events (a background task finished after the first) → usd = the last (running total), turns summed, denials joined, an earlier error kept', async () => {
    const h = harness({ status: 'IN_PROGRESS', events: [init(),
      result({ num_turns: 3, total_cost_usd: 0.0063, permission_denials: [{ tool_name: 'Write' }] }),
      { type: 'system', subtype: 'task_notification', status: 'completed' },
      text('The background command finished.'),
      result({ num_turns: 1, total_cost_usd: 0.0068 })] })
    await runWorker(ARGV, h.deps)
    expect(h.reports.at(-1)).toEqual({ final: true, usd: 0.0068, turns: 4, reason: 'permission-denied' })
    const budget = harness({ status: 'IN_PROGRESS', exitCode: 1, events: [init(),
      result({ subtype: 'error_max_budget_usd', is_error: true, num_turns: 5, total_cost_usd: 0.5 }),
      result({ num_turns: 1, total_cost_usd: 0.52 })] })
    await runWorker(ARGV, budget.deps)
    expect(budget.reports.at(-1)).toEqual({ final: true, usd: 0.52, turns: 6, reason: 'budget-reached' })
  })

  it('addendum #1 item 4: a work order already final when dispatched — ct-exec (print ⑤) sends its own 需要協助, the wrapper sends none', async () => {
    for (const status of ['DONE', 'PARTIAL', 'BLOCKED', 'FAILED']) {
      const h = harness({ status, events: [init(), toolUse('Read', { file_path: '/w/repo/_ct-workorders/T1166-x.md' }),
        toolUse('Bash', { command: 'node bat-notify.mjs --source T1166 --target tower-1 --submit "T1166 需要協助"' }),
        text('The work order is already final; told the Tower.'), result({ num_turns: 3 })] })
      expect(await runWorker(ARGV, h.deps), status).toBe(0)
      expect(h.notifies, status).toEqual([])
      expect(h.reports.at(-1), status).toMatchObject({ final: true, reason: 'ok' })
    }
  })

  it('C-5 ②: DONE, then the last turn over the budget (exit 1) → no 需要協助, exit 1', async () => {
    const h = harness({ status: 'DONE', exitCode: 1, events: [init(), result({ subtype: 'error_max_budget_usd', is_error: true, total_cost_usd: 1.07, num_turns: 30 })] })
    expect(await runWorker(ARGV, h.deps)).toBe(1)
    expect(h.notifies).toEqual([])
    expect(h.reports.at(-1)).toEqual({ final: true, usd: 1.07, turns: 30, reason: 'ok' })
    expect(h.printed.at(-1)).toBe('api-worker: ok (usd 1.07, turns 30, exit 1)')
  })

  it('r3 budget-reached on a PENDING work order: yolo → 需要協助 with --submit and the full ID', async () => {
    const h = harness({ exitCode: 1, events: [init(), result({ subtype: 'error_max_budget_usd', is_error: true, total_cost_usd: 0.01, num_turns: 3 })] })
    expect(await runWorker(['--workorder', 'lb-t0184', '--claude', 'c', '/ct-exec LB-T0184'], h.deps)).toBe(1)
    expect(h.notifies).toEqual([['--source', 'LB-T0184', '--target', 'tower-1', '--submit', 'LB-T0184 需要協助']])
    expect(h.reports.at(-1)).toMatchObject({ final: true, reason: 'budget-reached' })
    expect(h.printed.at(-1)).toBe('api-worker: budget-reached (usd 0.01, turns 3, exit 1)')
    expect(h.printed).toContain('api-worker: told the Tower "LB-T0184 需要協助" (submitted)')
  })

  it('r2 / r4 / r5 / Q-3 (a) — each unfinished work order is reported once', async () => {
    const cases = [
      { status: 'PENDING', exitCode: 0, events: [init(), result({ permission_denials: [{ tool_name: 'Bash' }] })], reason: 'permission-denied' },
      { status: 'IN_PROGRESS', exitCode: 1, events: [init(), result({ subtype: 'error_max_turns', is_error: true })], reason: 'max-turns' },
      { status: 'IN_PROGRESS', exitCode: 0, events: [init(), text('請選擇 A 或 B？'), result({ result: '請選擇 A 或 B？' })], reason: 'question-pending' },
      { status: 'IN_PROGRESS', exitCode: 0, events: [init(), toolUse('AskUserQuestion', { questions: [] }), toolResult('<tool_use_error>Error: No such tool available: AskUserQuestion.</tool_use_error>', true), text('The tool is disabled.'), result({ num_turns: 2 })], reason: 'question-pending' },
      // T1167 (C-5 ② corrected): a work order that cannot be found + claude ended on its own → not sent (see bat-p-worker-w3.test.mjs)
      { status: 'IN_PROGRESS', exitCode: 0, events: [init(), result()], reason: 'incomplete' },
    ]
    for (const c of cases) {
      const h = harness({ status: c.status, exitCode: c.exitCode, events: c.events, env: { CT_MODE: 'on' } })
      expect(await runWorker(ARGV, h.deps), c.reason).toBe(c.exitCode)
      expect(h.reports.at(-1).reason, c.reason).toBe(c.reason)
      // CT_MODE=on → prefilled (no --submit)
      expect(h.notifies, c.reason).toEqual([['--source', 'T1166', '--target', 'tower-1', 'T1166 需要協助']])
    }
  })

  it('key-source-mismatch: claude is ended at init, the work order is not run, exit 1, 需要協助 sent', async () => {
    const h = harness({ events: [init('none'), toolUse('Write', { file_path: 'x' }), result()] })
    expect(await runWorker(ARGV, h.deps)).toBe(1)
    expect(h.fake.calls[0].child.kill).toHaveBeenCalledTimes(1)
    expect(h.printed.some(l => l.includes('- Write'))).toBe(false)
    expect(h.printed).toContain('api-worker: claude\'s apiKeySource is "none", not ANTHROPIC_API_KEY: stopping claude (the work order is not run)')
    expect(h.reports.at(-1)).toEqual({ final: true, usd: null, turns: null, reason: 'key-source-mismatch' })
    expect(h.notifies).toHaveLength(1)
    expect(h.printed.at(-1)).toBe('api-worker: key-source-mismatch (usd n/a, turns n/a, exit 1)')
    expect(h.logs.find(l => l.event === 'key-source')).toEqual({ event: 'key-source', workorder: 'T1166', ok: false })
  })

  it('CT_MODE=off or no notify env → the manual message instead; a failed notify → the manual message too', async () => {
    const off = harness({ env: { CT_MODE: 'off' }, events: [init(), result()] })
    await runWorker(ARGV, off.deps)
    expect(off.notifies).toEqual([])
    expect(off.printed).toContain('api-worker: send the Tower this message (CT_MODE=off): T1166 需要協助')
    const failed = harness({ notifyCode: 1, events: [init(), result()] })
    await runWorker(ARGV, failed.deps)
    expect(failed.printed).toContain('api-worker: could not notify the Tower (bat-notify exit 1); send it by hand: T1166 需要協助')
    expect(failed.printed.at(-1)).toBe('api-worker: incomplete (usd 0.028, turns 19, exit 0)')
  })

  it('claude not found → claude-error, exit 1, reports and notify still done', async () => {
    const h = harness({ events: [] })
    h.deps.resolveClaude = () => null
    expect(await runWorker(ARGV, h.deps)).toBe(1)
    expect(h.fake.spawn).not.toHaveBeenCalled()
    expect(h.reports.map(r => r.final)).toEqual([false, true])
    expect(h.reports.at(-1).reason).toBe('claude-error')
    expect(h.notifies).toHaveLength(1)
  })

  it('usage error → exit 2, nothing spawned, nothing reported', async () => {
    const h = harness({ events: [] })
    expect(await runWorker(['--claude', 'c'], h.deps)).toBe(2)
    expect(h.fake.spawn).not.toHaveBeenCalled()
    expect(h.reports).toEqual([])
  })

  it('🔴 the key: never printed, logged or reported (env holds a fake key; the model echoes part of nothing)', async () => {
    const h = harness({ events: [init(), toolUse('Bash', { command: `echo ${FAKE_KEY}` }), text('ok'), result()] })
    await runWorker(ARGV, h.deps)
    expectNoKey(h.printed, 'printed')
    expectNoKey(h.logs, 'log')
    expectNoKey(h.reports, 'reports')
    expectNoKey(h.notifies, 'notify')
  })
})

// ── a real process ───────────────────────────────────────────────────────

describe('a real run (node as a fake claude)', () => {
  it('prints progress, reads the work order under CT_HOME, ends with the reason line and claude\'s exit code', () => {
    const root = tempDir('t1166-run-')
    const home = join(root, 'main')
    mkdirSync(join(home, '_ct-workorders'), { recursive: true })
    writeFileSync(join(home, '_ct-workorders', 'T9001-fake.md'), workorderText('IN_PROGRESS'))
    const logDir = join(root, 'logs')
    const fakeClaude = join(root, 'fake-claude.mjs')
    const lines = [init(), toolUse('Edit', { file_path: join(home, 'hello.txt') }), result({ subtype: 'error_max_turns', is_error: true, num_turns: 3, total_cost_usd: 0.004 })]
    writeFileSync(fakeClaude, `process.stdout.write(${JSON.stringify(lines.map(l => JSON.stringify(l)).join('\n') + '\n')}); process.exit(1)\n`)
    const env = { PATH: process.env.PATH ?? '', SystemRoot: process.env.SystemRoot ?? '', CT_HOME: home, CT_MODE: 'yolo', BAT_HELPER_LOG_DIR: logDir, ANTHROPIC_API_KEY: FAKE_KEY }
    const r = spawnSync(process.execPath, [WRAPPER, '--workorder', 'T9001', '--claude', process.execPath, fakeClaude], { cwd: root, env, encoding: 'utf8', timeout: 30_000 })
    expect(r.status).toBe(1)
    const out = r.stdout.trim().split(/\r?\n/)
    expect(out).toContain('  - Edit hello.txt')
    expect(out).toContain('api-worker: send the Tower this message (no BAT notify env): T9001 需要協助')
    expect(out.at(-1)).toBe('api-worker: max-turns (usd 0.004, turns 3, exit 1)')
    const log = readFileSync(join(logDir, 'bat-scripts.log'), 'utf8')
    expect(log).toContain('"event":"end"')
    expect(log).toContain('"reason":"max-turns"')
    expectNoKey(r.stdout, 'stdout')
    expectNoKey(log, 'bat-scripts.log')
  })
})

describe('PLAN-079 W3 / T1167: C-5 ② corrected (work order not found / duplicates)', () => {
  const FAILURES = ['key-source-mismatch', 'claude-error', 'credit-exhausted', 'budget-reached', 'max-turns']
  const ENDED = ['ok', 'incomplete', 'permission-denied', 'question-pending']

  it('the failure list is the contract\'s, a subset of the reason codes; the two lists cover every code', () => {
    expect(CLAUDE_FAILURE_REASONS).toEqual(FAILURES)
    for (const r of CLAUDE_FAILURE_REASONS) expect(API_WORKER_REASONS).toContain(r)
    expect([...FAILURES, ...ENDED].sort()).toEqual([...API_WORKER_REASONS].sort())
  })

  it('shouldSendHelp, every reason × every read', () => {
    for (const problem of ['not-found', 'ambiguous']) {
      const read = { status: null, problem }
      for (const r of FAILURES) expect(shouldSendHelp(read, r), `${problem} ${r}`).toBe(true)
      for (const r of ENDED) expect(shouldSendHelp(read, r), `${problem} ${r}`).toBe(false)
    }
    // unchanged: unreadable / unparsable / no read / PENDING / IN_PROGRESS → sent; a final status → never
    for (const read of [{ status: null, problem: 'unreadable' }, { status: null, problem: 'unparsable' }, null, { status: 'PENDING' }, { status: 'IN_PROGRESS' }]) {
      for (const r of [...FAILURES, ...ENDED]) expect(shouldSendHelp(read, r), `${JSON.stringify(read)} ${r}`).toBe(true)
    }
    for (const status of ['DONE', 'FIXED', 'PARTIAL', 'BLOCKED', 'FAILED']) {
      for (const r of [...FAILURES, ...ENDED]) expect(shouldSendHelp({ status }, r), `${status} ${r}`).toBe(false)
    }
  })

  const notFound = (h, problem = 'not-found') => { h.deps.readStatus = () => ({ status: null, problem }); return h }

  it('runWorker: not found + claude ended on its own (incomplete / permission-denied / question-pending) → not sent', async () => {
    const cases = [
      { events: [init(), result()], reason: 'incomplete' },
      { events: [init(), result({ permission_denials: [{ tool_name: 'Bash' }] })], reason: 'permission-denied' },
      { events: [init(), text('請選擇 A 或 B？'), result({ result: '請選擇 A 或 B？' })], reason: 'question-pending' },
    ]
    for (const problem of ['not-found', 'ambiguous']) {
      for (const c of cases) {
        const h = notFound(harness({ events: c.events }), problem)
        await runWorker(ARGV, h.deps)
        expect(h.reports.at(-1).reason, `${problem} ${c.reason}`).toBe(c.reason)
        expect(h.notifies, `${problem} ${c.reason}`).toEqual([])
        expect(h.logs.find(l => l.event === 'end'), c.reason).toMatchObject({ problem, notified: 'not-needed' })
      }
    }
  })

  it('runWorker: not found + claude failed midway (claude-error / credit-exhausted / budget-reached / max-turns / key-source-mismatch) → sent once', async () => {
    const cases = [
      { exitCode: 1, events: [init(), result({ is_error: true, subtype: 'error_during_execution' })], reason: 'claude-error' },
      { exitCode: 1, events: [init(), text('Credit balance is too low', { error: 'billing_error' }), result({ is_error: true })], reason: 'credit-exhausted' },
      { exitCode: 1, events: [init(), result({ subtype: 'error_max_budget_usd', is_error: true })], reason: 'budget-reached' },
      { exitCode: 1, events: [init(), result({ subtype: 'error_max_turns', is_error: true })], reason: 'max-turns' },
      { exitCode: 0, events: [init('none'), result()], reason: 'key-source-mismatch' },
    ]
    for (const problem of ['not-found', 'ambiguous']) {
      for (const c of cases) {
        const h = notFound(harness({ events: c.events, exitCode: c.exitCode }), problem)
        await runWorker(ARGV, h.deps)
        expect(h.reports.at(-1).reason, `${problem} ${c.reason}`).toBe(c.reason)
        expect(h.notifies, `${problem} ${c.reason}`).toEqual([['--source', 'T1166', '--target', 'tower-1', '--submit', 'T1166 需要協助']])
      }
    }
  })

  it('runWorker: a work order that cannot be read / parsed is still reported (unchanged)', async () => {
    for (const problem of ['unreadable', 'unparsable']) {
      const h = notFound(harness({ events: [init(), result()] }), problem)
      await runWorker(ARGV, h.deps)
      expect(h.notifies, problem).toHaveLength(1)
    }
  })
})

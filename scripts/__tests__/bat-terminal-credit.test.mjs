// @vitest-environment node
// PLAN-079 W1 / T1165 (contract K-1 / K-2 / K-6): bat-terminal.mjs … --skill ct-exec --workorder <ID> --credit api
// [--max-budget-usd <n>] [--model <id>], against a mock RemoteServer (_question-mock-remote.mjs):
//   - without --credit: the create-agent-command payload, stdout and exit code are exactly as before (no credit keys,
//     no "credit:" line)
//   - with it: payload { credit: 'api', maxBudgetUsd?, model? } (no default sent: BAT applies 5); stdout
//     "  credit: api (max-budget-usd <n>[, model <id>])" right after the agent line; with --isolation / --wait-started
//   - BAT's { ok: false, code: 'CREDIT_UNAVAILABLE', reason } → exit 14, stderr "credit: CREDIT_UNAVAILABLE <reason>"
//     for every K-2 reason; nothing else is printed as created
//   - usage errors before any connection (exit 1): --credit <other>, --max-budget-usd / --model without --credit,
//     out-of-range budget, bad model id; not-ct-exec (ct-done, --prompt, raw <command>) → exit 14 before connecting
//   - bat-scripts.log: credit=api, the budget, the model id, the refusal reason only
import { afterAll, describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { cleanupTempDirs, helperEvents, helperLogText, offlineEnv, repoRoot, runHelper, startMockRemote } from './_question-mock-remote.mjs'

afterAll(() => cleanupTempDirs())

const run = (args, env) => runHelper('bat-terminal.mjs', args, env)
const DISPATCH = ['--notify-id', 'tower-1', '--workspace', 'ws-1', '--mode', 'yolo', '--skill', 'ct-exec', '--workorder', 'T1165']
const report = (payload, extra = {}) => ({
  result: {
    ok: true,
    terminalId: payload.id,
    workspace: { id: 'ws-1', name: 'BAT', source: 'tower-terminal', mismatch: false },
    agent: { requested: 'default', id: 'claude-cli', source: 'workspace' },
    ...extra,
  },
})
const lines = text => text.split(/\r?\n/).filter(Boolean)

describe('bat-terminal --credit api (T1165)', () => {
  it('without --credit: the payload, stdout and exit code are unchanged (no credit keys, no credit line)', async () => {
    const remote = await startMockRemote({ 'terminal:create-agent-command': invoke => report(invoke.args[0]) })
    try {
      const r = await run(DISPATCH, remote.env)
      expect(r.code, r.stderr).toBe(0)
      const payload = remote.invokes[0].args[0]
      expect(Object.keys(payload).sort()).toEqual(['agent', 'customEnv', 'cwd', 'id', 'reportLanding', 'skill', 'workorder', 'workspaceId'])
      expect(payload.customEnv).toEqual({ MSYS_NO_PATHCONV: '1', BAT_TOWER_TERMINAL_ID: 'tower-1', CT_MODE: 'yolo' })
      expect(lines(r.stdout)).toEqual([
        `✓ Terminal created: ${payload.id}`,
        '  workspace: BAT (ws-1) — the Tower terminal\'s workspace (--notify-id)',
        `  agent: claude-cli (--agent default: the workspace's default agent)`,
      ])
      expect(r.stdout).not.toContain('credit')
      expect(r.stderr).not.toContain('credit')
      expect(helperEvents(remote.dir, 'bat-terminal', 'parsed').at(-1)).not.toHaveProperty('credit')
    } finally {
      await remote.close()
    }
  }, 20000)

  it('with --credit api: the fields go to BAT (no default budget sent) and the credit line follows the agent line', async () => {
    const remote = await startMockRemote({
      'terminal:create-agent-command': invoke => report(invoke.args[0], { credit: { mode: 'api', maxBudgetUsd: invoke.args[0].maxBudgetUsd ?? 5, ...(invoke.args[0].model ? { model: invoke.args[0].model } : {}) } }),
    })
    try {
      const plain = await run([...DISPATCH, '--credit', 'api'], remote.env)
      expect(plain.code, plain.stderr).toBe(0)
      expect(remote.invokes[0].args[0]).toMatchObject({ credit: 'api', skill: 'ct-exec', workorder: 'T1165' })
      expect(remote.invokes[0].args[0]).not.toHaveProperty('maxBudgetUsd')
      expect(remote.invokes[0].args[0]).not.toHaveProperty('model')
      const out = lines(plain.stdout)
      expect(out[2]).toBe(`  agent: claude-cli (--agent default: the workspace's default agent)`)
      expect(out[3]).toBe('  credit: api (max-budget-usd 5)')

      const full = await run([...DISPATCH, '--credit', ' API ', '--max-budget-usd', '2.5', '--model', 'claude-sonnet-5-5'], remote.env)
      expect(full.code, full.stderr).toBe(0)
      expect(remote.invokes[1].args[0]).toMatchObject({ credit: 'api', maxBudgetUsd: 2.5, model: 'claude-sonnet-5-5' })
      expect(lines(full.stdout)[3]).toBe('  credit: api (max-budget-usd 2.5, model claude-sonnet-5-5)')

      expect(helperEvents(remote.dir, 'bat-terminal', 'parsed').at(-1)).toMatchObject({ credit: 'api', maxBudgetUsd: 2.5, model: 'claude-sonnet-5-5' })
      expect(helperEvents(remote.dir, 'bat-terminal', 'terminal-created').at(-1)).toMatchObject({ result: 'ok', credit: 'api', maxBudgetUsd: 2.5, model: 'claude-sonnet-5-5' })
    } finally {
      await remote.close()
    }
  }, 30000)

  it('works with --isolation worktree (credit line before the worktree lines) and --no-interactive', async () => {
    const worktree = { path: '/w/.bat-worktrees/repo/T1165', branch: 'ct/T1165', base: 'b'.repeat(40), mainCheckout: '/w/repo', reused: false }
    const remote = await startMockRemote({
      'terminal:create-agent-command': invoke => report(invoke.args[0], { worktree, credit: { mode: 'api', maxBudgetUsd: 5 } }),
    })
    try {
      const r = await run([...DISPATCH, '--no-interactive', '--isolation', 'worktree', '--credit', 'api'], remote.env)
      expect(r.code, r.stderr).toBe(0)
      expect(remote.invokes[0].args[0]).toMatchObject({ credit: 'api', isolation: 'worktree', customEnv: { CT_INTERACTIVE: '0', CT_MODE: 'yolo' } })
      expect(lines(r.stdout).slice(2)).toEqual([
        `  agent: claude-cli (--agent default: the workspace's default agent)`,
        '  credit: api (max-budget-usd 5)',
        `  worktree: ${worktree.path}`,
        '  branch: ct/T1165',
        `  base: ${worktree.base}`,
      ])
    } finally {
      await remote.close()
    }
  }, 20000)

  it('works with --wait-started (the started line after the credit line)', async () => {
    const remote = await startMockRemote({
      'terminal:create-agent-command': invoke => report(invoke.args[0], { credit: { mode: 'api', maxBudgetUsd: 5 } }),
      // the fake SessionStart: the wait sees agentStarted at once
      'terminal:wait': { result: { ok: true, state: 'idle', agentStarted: true, agentStartedAt: Date.parse('2026-12-21T01:00:00.000Z'), blockedDetection: 'hook' } },
    })
    try {
      const r = await run([...DISPATCH, '--credit', 'api', '--wait-started', '30000'], remote.env)
      expect(r.code, r.stderr).toBe(0)
      expect(remote.invokes.map(i => i.channel)).toEqual(['terminal:create-agent-command', 'terminal:wait'])
      const out = lines(r.stdout)
      expect(out[3]).toBe('  credit: api (max-budget-usd 5)')
      expect(out[4]).toBe('  started: 2026-12-21T01:00:00.000Z')
    } finally {
      await remote.close()
    }
  }, 20000)

  it('CREDIT_UNAVAILABLE → exit 14 and "credit: CREDIT_UNAVAILABLE <reason>" for every K-2 reason', async () => {
    for (const reason of ['no-key', 'auth-token', 'remote', 'not-claude', 'not-ct-exec']) {
      const remote = await startMockRemote({
        'terminal:create-agent-command': { result: { ok: false, code: 'CREDIT_UNAVAILABLE', reason, error: `API credit Worker not created: ${reason}` } },
      })
      try {
        const r = await run([...DISPATCH, '--credit', 'api'], remote.env)
        expect(r.code, `${reason}: ${r.stderr}`).toBe(14)
        expect(lines(r.stderr)).toContain(`credit: CREDIT_UNAVAILABLE ${reason}`)
        expect(r.stdout).not.toContain('Terminal created')
        expect(helperEvents(remote.dir, 'bat-terminal', 'exit').at(-1)).toMatchObject({ code: 14, reason: 'credit-unavailable', creditReason: reason })
      } finally {
        await remote.close()
      }
    }
  }, 90000)

  it('usage errors (exit 1) and not-ct-exec (exit 14) before any connection', async () => {
    const { env, dir } = offlineEnv()
    const usage = [
      [...DISPATCH, '--credit', 'subscription'],
      [...DISPATCH, '--credit'],
      [...DISPATCH, '--max-budget-usd', '3'],
      [...DISPATCH, '--model', 'claude-sonnet-5-5'],
      [...DISPATCH, '--credit', 'api', '--max-budget-usd', '0'],
      [...DISPATCH, '--credit', 'api', '--max-budget-usd', '0.001'],
      [...DISPATCH, '--credit', 'api', '--max-budget-usd', '100.5'],
      [...DISPATCH, '--credit', 'api', '--max-budget-usd', '-1'],
      [...DISPATCH, '--credit', 'api', '--max-budget-usd', 'five'],
      [...DISPATCH, '--credit', 'api', '--model', 'bad model'],
      [...DISPATCH, '--credit', 'api', '--model', '-x'],
      [...DISPATCH, '--credit', 'api', '--model', 'a'.repeat(129)],
      ['--close-worker', 'T1165', '--notify-id', 'tower-1', '--credit', 'api'],
      ['--set-role', 'tower', '--credit', 'api'],
    ]
    for (const args of usage) {
      const r = await run(args, env)
      expect(r.code, `${args.join(' ')}: ${r.stderr}`).toBe(1)
      expect(r.stderr).not.toContain('CONNECT_FAILED')
      expect(r.stderr).not.toContain('Cannot connect')
    }
    const notCtExec = [
      ['--notify-id', 'tower-1', '--skill', 'ct-done', '--workorder', 'T1165', '--credit', 'api'],
      ['--notify-id', 'tower-1', '--prompt', '/ct-exec T1165', '--credit', 'api'],
      ['--notify-id', 'tower-1', '--credit', 'api', 'claude', '-p', '/ct-exec T1165'],
    ]
    for (const args of notCtExec) {
      const r = await run(args, env)
      expect(r.code, `${args.join(' ')}: ${r.stderr}`).toBe(14)
      expect(lines(r.stderr)).toContain('credit: CREDIT_UNAVAILABLE not-ct-exec')
      expect(r.stderr).not.toContain('Cannot connect')
    }
    expect(helperEvents(dir, 'bat-terminal', 'exit').filter(e => e.code === 14)).toHaveLength(3)
  }, 120000)

  it('bat-scripts.log has the flag, budget, model id and reason only (no key material reaches the helper)', async () => {
    const remote = await startMockRemote({
      'terminal:create-agent-command': { result: { ok: false, code: 'CREDIT_UNAVAILABLE', reason: 'no-key', error: 'API credit Worker not created' } },
    })
    try {
      await run([...DISPATCH, '--credit', 'api', '--max-budget-usd', '1', '--model', 'claude-haiku-5-5'], remote.env)
      const log = helperLogText(remote.dir)
      expect(log).toContain('"credit":"api"')
      expect(log).toContain('"creditReason":"no-key"')
      expect(log).not.toMatch(/sk-ant-/)
      expect(log).not.toMatch(/ANTHROPIC_API_KEY/)
    } finally {
      await remote.close()
    }
  }, 20000)

  it('the helper copies match src/lib/credit-mode.ts (exit code, budget range, model rule)', () => {
    const helper = readFileSync(join(repoRoot, 'scripts', 'bat-terminal.mjs'), 'utf8')
    const lib = readFileSync(join(repoRoot, 'src', 'lib', 'credit-mode.ts'), 'utf8')
    expect(helper).toMatch(/const CREDIT_UNAVAILABLE_EXIT = 14\n/)
    expect(lib).toMatch(/export const CREDIT_UNAVAILABLE_EXIT = 14\n/)
    expect(helper).toMatch(/const CREDIT_MAX_BUDGET_MIN_USD = 0\.01\n/)
    expect(lib).toMatch(/export const CREDIT_WORKER_MAX_BUDGET_MIN_USD = 0\.01\n/)
    expect(helper).toMatch(/const CREDIT_MAX_BUDGET_MAX_USD = 100\n/)
    expect(lib).toMatch(/export const CREDIT_WORKER_MAX_BUDGET_MAX_USD = 100\n/)
    const pattern = '/^[A-Za-z0-9][A-Za-z0-9._:-]*$/'
    expect(helper).toContain(`const CREDIT_MODEL_PATTERN = ${pattern}`)
    expect(lib).toContain(`export const CREDIT_WORKER_MODEL_PATTERN = ${pattern}`)
    expect(helper).toMatch(/const CREDIT_MODEL_MAX_LENGTH = 128\n/)
    expect(lib).toMatch(/export const CREDIT_WORKER_MODEL_MAX_LENGTH = 128\n/)
  })
})

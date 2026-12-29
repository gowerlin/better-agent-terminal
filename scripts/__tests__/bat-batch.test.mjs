// @vitest-environment node
// T1162 (PLAN-078 W6) — scripts/bat-batch.mjs, the Message Batches runner shipped with the helpers,
// and its shared flow scripts/_bat-batches.mjs:
//   - arguments; no ANTHROPIC_API_KEY → stop (exit 4) without touching the network
//   - --dry-run: counts / tokens / cost only, no network, no files
//   - mock fetch: create → poll (≥ 30 s) → results; the three output files; interrupt → --resume
//   - budget (worst case) and unknown prices stop before anything is sent; HTTP errors with hints
//   - masking of every input (secrets, home directory); the log never holds the key or content
// The fake key is assembled at run time (PLAN-078 principle 5).

import { spawnSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { afterAll, afterEach, describe, expect, it } from 'vitest'

import {
  ANTHROPIC_VERSION,
  BATCHES_URL,
  BATCH_EXIT,
  HOME_PLACEHOLDER,
  batchCost,
  httpErrorHint,
  indexResults,
  tallyResults,
} from '../_bat-batches.mjs'
import { API_CREDIT_SPEND_REPORT_CHANNEL, ASSUMED_OUTPUT_PER_ITEM, DEFAULT_MAX_TOKENS, main, parseArgs, reportBatchSpend } from '../bat-batch.mjs'
import { API_CREDIT_SPEND_REPORT_CHANNEL as LIB_SPEND_CHANNEL } from '../../src/lib/api-credit-worker'
import { cleanupHelperLogDir, helperLogDir, helperLogEnv } from './_helper-test-env.mjs'

const HELPER = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'bat-batch.mjs')
const FAKE_KEY = ['sk', 'ant', 'api03', 'TESTONLY', 'y'.repeat(24)].join('-')
const SECRET_IN_DOC = ['sk', 'ant', 'api03', 'INDOC', 'z'.repeat(24)].join('-')

const dirs = []
const tempDir = (prefix = 'bat-batch-test-') => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), prefix))
  dirs.push(d)
  return d
}
afterEach(() => {
  while (dirs.length) fs.rmSync(dirs.pop(), { recursive: true, force: true })
})
afterAll(() => cleanupHelperLogDir())

function write(root, rel, text) {
  const p = path.join(root, rel)
  fs.mkdirSync(path.dirname(p), { recursive: true })
  fs.writeFileSync(p, text, 'utf8')
  return p
}

/** A cwd with `n` markdown notes (+ one .txt that the glob must skip). */
function notesDir(n = 3) {
  const cwd = tempDir()
  for (let i = 1; i <= n; i++) write(cwd, `notes/n${i}.md`, `# note ${i}\n\nCONTENT-${i}\n`)
  write(cwd, 'notes/skip.txt', 'not markdown')
  return cwd
}

/** Mock Batches API; `errorIndex` = the request that errors; records calls (no key stored). */
function mockApi({ processingPolls = 1, errorIndex = -1, failCreate = null } = {}) {
  const state = { created: null, polls: 0, calls: [] }
  const json = (body, status = 200) => ({ ok: status < 400, status, json: async () => body, text: async () => JSON.stringify(body) })
  const fetch = async (url, init) => {
    const h = init.headers
    state.calls.push({ url, method: init.method, keyOk: h['x-api-key'] === FAKE_KEY, version: h['anthropic-version'] })
    if (url === BATCHES_URL && init.method === 'POST') {
      if (failCreate) return json({ error: { type: failCreate.type, message: failCreate.message } }, failCreate.status)
      state.created = JSON.parse(init.body)
      return json({ id: 'msgbatch_test01', processing_status: 'in_progress' })
    }
    if (url === `${BATCHES_URL}/msgbatch_test01`) {
      state.polls++
      const ended = state.polls > processingPolls
      const n = state.created.requests.length
      return json({
        id: 'msgbatch_test01',
        processing_status: ended ? 'ended' : 'in_progress',
        request_counts: { processing: ended ? 0 : n, succeeded: ended ? n : 0, errored: 0 },
        results_url: ended ? `${BATCHES_URL}/msgbatch_test01/results` : null,
      })
    }
    if (url === `${BATCHES_URL}/msgbatch_test01/results`) {
      const lines = state.created.requests.map((r, i) =>
        JSON.stringify(
          i === errorIndex
            ? { custom_id: r.custom_id, result: { type: 'errored', error: { type: 'error', error: { type: 'overloaded_error', message: 'busy' } } } }
            : { custom_id: r.custom_id, result: { type: 'succeeded', message: { model: r.params.model, content: [{ type: 'text', text: `result of ${r.custom_id}` }], usage: { input_tokens: 1000, output_tokens: 100 } } } },
        ),
      )
      return { ok: true, status: 200, text: async () => lines.join('\n') }
    }
    return json({ error: { type: 'not_found_error' } }, 404)
  }
  return { fetch, state }
}

const noNetwork = async () => {
  throw new Error('no network in this test')
}

async function run(argv, { cwd, key = true, fetch = noNetwork, sleep = async () => {}, signal, home } = {}) {
  const outLines = []
  const errLines = []
  const events = []
  const env = key ? { ANTHROPIC_API_KEY: FAKE_KEY } : {}
  const code = await main(argv, {
    env,
    cwd,
    fetch,
    sleep,
    signal,
    out: (s) => outLines.push(s),
    err: (s) => errLines.push(s),
    log: (event, data) => events.push({ event, ...data }),
    sanitizeOpts: home ? { home } : {},
  })
  return { code, stdout: outLines.join('\n'), stderr: errLines.join('\n'), events }
}

const outDirs = (cwd) => {
  const parent = path.join(cwd, '.bat-batches')
  return fs.existsSync(parent) ? fs.readdirSync(parent).filter((n) => !n.startsWith('.')) : []
}

describe('arguments', () => {
  it('--files takes every value up to the next option and may repeat', () => {
    expect(parseArgs(['--files', 'a.md', 'b.md', '--dry-run', '--files=c.md']).files).toEqual(['a.md', 'b.md', 'c.md'])
    expect(parseArgs(['--jsonl', 'x.jsonl', '--max-tokens=100'])).toMatchObject({ jsonl: 'x.jsonl', maxTokens: '100' })
  })

  it('rejects unknown, repeated or conflicting options (exit 2)', async () => {
    const cwd = notesDir()
    expect((await run(['--nope'], { cwd })).code).toBe(BATCH_EXIT.USAGE)
    expect((await run(['--files'], { cwd })).code).toBe(BATCH_EXIT.USAGE)
    expect((await run(['--model', 'a', '--model', 'b', '--files', 'notes/*.md'], { cwd })).code).toBe(BATCH_EXIT.USAGE)
    expect((await run(['--files', 'notes/*.md', '--jsonl', 'x.jsonl'], { cwd })).code).toBe(BATCH_EXIT.USAGE)
    expect((await run(['--resume', 'msgbatch_1', '--files', 'notes/*.md'], { cwd })).code).toBe(BATCH_EXIT.USAGE)
    expect((await run(['--resume', 'bad id!'], { cwd })).code).toBe(BATCH_EXIT.USAGE)
    expect((await run(['--files', 'notes/*.md', '--poll-interval', '29'], { cwd })).code).toBe(BATCH_EXIT.USAGE)
    expect((await run(['--files', 'notes/*.md', '--max-tokens', '0'], { cwd })).code).toBe(BATCH_EXIT.USAGE)
    expect((await run(['--files', 'nothing/*.md'], { cwd })).code).toBe(BATCH_EXIT.USAGE)
  })

  it('--help exits 0; no arguments prints help and exits 2', async () => {
    const cwd = notesDir()
    const h = await run(['--help'], { cwd })
    expect(h.code).toBe(0)
    expect(h.stdout).toContain('--resume <batch id>')
    expect((await run([], { cwd })).code).toBe(BATCH_EXIT.USAGE)
  })
})

describe('only API credit', () => {
  it('stops without ANTHROPIC_API_KEY before anything is sent or written', async () => {
    const cwd = notesDir()
    const api = mockApi()
    const r = await run(['--files', 'notes/*.md'], { cwd, key: false, fetch: api.fetch })
    expect(r.code).toBe(BATCH_EXIT.NO_API_KEY)
    expect(r.stderr).toContain('請在 API 額度分頁執行')
    expect(api.state.calls).toEqual([])
    expect(fs.existsSync(path.join(cwd, '.bat-batches'))).toBe(false)
    const resumed = await run(['--resume', 'msgbatch_test01', '--out-dir', 'x'], { cwd, key: false, fetch: api.fetch })
    expect(resumed.code).toBe(BATCH_EXIT.NO_API_KEY)
  })
})

describe('--dry-run', () => {
  it('prints counts, tokens and cost, with no network, no key and no files', async () => {
    const cwd = notesDir(3)
    const r = await run(['--files', 'notes/*.md', '--dry-run'], { cwd, key: false, fetch: noNetwork })
    expect(r.code).toBe(0)
    expect(r.stdout).toContain('筆數：3')
    expect(r.stdout).toContain('notes/n1.md')
    expect(r.stdout).not.toContain('skip.txt')
    expect(r.stdout).toMatch(/估計花費：≈ USD/)
    expect(r.stdout).toMatch(/最壞情況：≈ USD/)
    expect(r.stdout).toContain('ANTHROPIC_API_KEY：沒有')
    expect(fs.readdirSync(cwd)).toEqual(['notes'])
    expect(r.events.map((e) => e.event)).toEqual(['invoke', 'dry-run'])
  })

  // T1193: the typical estimate assumes 1,800 output tokens per item (two real runs averaged 1,818
  // and 1,674 with the default --max-tokens 2048), capped at --max-tokens; the worst case is unchanged.
  it('typical estimate assumes min(--max-tokens, 1800) output tokens per item (T1193)', async () => {
    expect(ASSUMED_OUTPUT_PER_ITEM).toBe(1800)
    const cwd = notesDir(2)
    const cost = (stdout, label) => stdout.match(new RegExp(`${label}：≈ (USD [^（]+)（`))?.[1]

    const d = await run(['--files', 'notes/*.md', '--dry-run'], { cwd, key: false, fetch: noNetwork })
    expect(d.code).toBe(0)
    expect(d.stdout).toContain('每筆假設輸出 1800 token')
    expect(d.stdout).toContain(`每筆都寫滿 --max-tokens ${DEFAULT_MAX_TOKENS}`)
    // Same inputs, --max-tokens 1800: its worst case is exactly the default run's typical estimate.
    const at1800 = await run(['--files', 'notes/*.md', '--dry-run', '--max-tokens', '1800'], { cwd, key: false, fetch: noNetwork })
    expect(cost(d.stdout, '估計花費')).toBeDefined()
    expect(cost(d.stdout, '估計花費')).toBe(cost(at1800.stdout, '最壞情況'))
    expect(cost(at1800.stdout, '估計花費')).toBe(cost(at1800.stdout, '最壞情況'))

    // --max-tokens below 1,800: the typical estimate still takes --max-tokens.
    const small = await run(['--files', 'notes/*.md', '--dry-run', '--max-tokens', '500'], { cwd, key: false, fetch: noNetwork })
    expect(small.code).toBe(0)
    expect(small.stdout).toContain('每筆假設輸出 500 token')
    expect(small.stdout).not.toContain('每筆假設輸出 1800 token')
    expect(cost(small.stdout, '估計花費')).toBe(cost(small.stdout, '最壞情況'))
  })

  it('warns when the real run would stop (budget, unknown price)', async () => {
    const cwd = notesDir(2)
    const b = await run(['--files', 'notes/*.md', '--dry-run', '--model', 'claude-sonnet-5-5', '--max-tokens', '100000', '--max-budget-usd', '0.01'], { cwd })
    expect(b.stdout).toContain('最壞情況超過 --max-budget-usd')
    const u = await run(['--files', 'notes/*.md', '--dry-run', '--model', 'claude-unknown-9'], { cwd })
    expect(u.stdout).toContain('不認得 claude-unknown-9 的單價')
  })
})

describe('Message Batches flow (mock fetch)', () => {
  it('creates one batch, polls every ≥ 30 s, writes results.jsonl / summary.md / meta.json and removes the state', async () => {
    const cwd = notesDir(3)
    const api = mockApi({ processingPolls: 1, errorIndex: 2 })
    const sleeps = []
    const r = await run(['--files', 'notes/*.md'], { cwd, fetch: api.fetch, sleep: async (ms) => sleeps.push(ms) })
    expect(r.stderr).toBe('')
    expect(r.code).toBe(BATCH_EXIT.ITEMS_FAILED) // one of three errored
    expect(sleeps).toEqual([60_000])
    expect(api.state.calls.every((c) => c.keyOk && c.version === ANTHROPIC_VERSION)).toBe(true)
    expect(api.state.calls.filter((c) => c.method === 'POST')).toHaveLength(1)

    const reqs = api.state.created.requests
    expect(reqs.map((q) => q.custom_id)).toEqual(['file-001', 'file-002', 'file-003'])
    expect(reqs[0].params).toMatchObject({ model: 'claude-haiku-5-5', max_tokens: DEFAULT_MAX_TOKENS })
    expect(reqs[0].params.messages[0].content).toContain('<material label="notes/n1.md">')
    expect(reqs[0].params.messages[0].content).toContain('CONTENT-1')

    const [dir] = outDirs(cwd)
    expect(dir).toMatch(/^\d{8}-\d{6}$/)
    const out = path.join(cwd, '.bat-batches', dir)
    expect(fs.readFileSync(path.join(cwd, '.bat-batches', '.gitignore'), 'utf8')).toContain('*')
    expect(fs.readdirSync(out).sort()).toEqual(['meta.json', 'results.jsonl', 'summary.md'])

    const lines = fs.readFileSync(path.join(out, 'results.jsonl'), 'utf8').trim().split('\n').map((l) => JSON.parse(l))
    expect(lines).toHaveLength(3)
    expect(lines[0]).toEqual({ id: 'file-001', label: 'notes/n1.md', status: 'succeeded', text: 'result of file-001', input_tokens: 1000, output_tokens: 100, error_type: null })
    expect(lines[2]).toMatchObject({ id: 'file-003', status: 'errored', text: '', error_type: 'overloaded_error' })

    const summary = fs.readFileSync(path.join(out, 'summary.md'), 'utf8')
    expect(summary).toContain('## notes/n1.md')
    expect(summary).toContain('result of file-002')
    expect(summary).toContain('（沒有結果：errored / overloaded_error）')
    expect(summary).toContain('成功 2 筆、失敗 1 筆')

    const meta = JSON.parse(fs.readFileSync(path.join(out, 'meta.json'), 'utf8'))
    expect(meta).toMatchObject({
      tool: 'bat-batch',
      mode: 'batches',
      batch_id: 'msgbatch_test01',
      model: 'claude-haiku-5-5',
      apiKeySource: 'ANTHROPIC_API_KEY（Message Batches API 直接呼叫）',
      items_total: 3,
      items_succeeded: 2,
      items_failed: 1,
      input_tokens: 2000,
      output_tokens: 200,
      cost_is_estimate: true,
    })
    // Haiku 5.5: (2000 × 0.10 + 200 × 0.50) / 1e6 × 0.5
    expect(meta.total_cost_usd).toBeCloseTo(0.00015, 10)
    for (const f of ['meta.json', 'results.jsonl', 'summary.md']) expect(fs.readFileSync(path.join(out, f), 'utf8')).not.toContain('TESTONLY')
    expect(r.stdout).not.toContain('TESTONLY')
    // T1167: + the ledger report (outside BAT here → result not-in-bat)
    expect(r.events.map((e) => e.event)).toEqual(['invoke', 'created', 'ended', 'spend-report'])
    expect(r.events.at(-1)).toEqual({ event: 'spend-report', batchId: expect.any(String), result: 'not-in-bat' })
    expect(r.events[2]).toMatchObject({ batchId: 'msgbatch_test01', items: 3, succeeded: 2, failed: 1 })
  })

  it('exits 0 when every item succeeds; --out-dir, --model and --max-tokens are honoured', async () => {
    const cwd = notesDir(2)
    const api = mockApi()
    const r = await run(['--files', 'notes/n1.md', 'notes/n2.md', '--out-dir', 'out/x', '--model', 'claude-sonnet-5-5', '--max-tokens', '512'], { cwd, fetch: api.fetch })
    expect(r.code).toBe(0)
    expect(api.state.created.requests[0].params).toMatchObject({ model: 'claude-sonnet-5-5', max_tokens: 512 })
    expect(fs.readdirSync(path.join(cwd, 'out', 'x')).sort()).toEqual(['meta.json', 'results.jsonl', 'summary.md'])
    expect(fs.existsSync(path.join(cwd, '.bat-batches'))).toBe(false)
    // An out dir that already has results is never overwritten.
    const again = await run(['--files', 'notes/n1.md', '--out-dir', 'out/x'], { cwd, fetch: mockApi().fetch })
    expect(again.code).toBe(BATCH_EXIT.USAGE)
  })

  it('--jsonl: prompt items as written, content items with --prompt-file; ids kept or numbered', async () => {
    const cwd = tempDir()
    write(cwd, 'ask.txt', '請用一句話回答。')
    write(cwd, 'items.jsonl', [JSON.stringify({ id: 'q1', prompt: 'What is 2+2?' }), '', JSON.stringify({ content: 'MATERIAL-B' })].join('\n'))
    const api = mockApi()
    const r = await run(['--jsonl', 'items.jsonl', '--prompt-file', 'ask.txt'], { cwd, fetch: api.fetch })
    expect(r.code).toBe(0)
    const [a, b] = api.state.created.requests
    expect(a.custom_id).toBe('q1')
    expect(a.params.messages[0].content).toBe('<instructions>\n請用一句話回答。\n</instructions>\n\nWhat is 2+2?\n')
    expect(b.custom_id).toBe('item-002')
    expect(b.params.messages[0].content).toContain('<material label="item-002">\nMATERIAL-B\n</material>')
  })

  it('--jsonl rejects bad lines (exit 2) before sending', async () => {
    const cwd = tempDir()
    const cases = [
      'not json',
      JSON.stringify({ id: 'a', prompt: 'x', content: 'y' }),
      JSON.stringify({ id: 'bad id', prompt: 'x' }),
      [JSON.stringify({ id: 'a', prompt: 'x' }), JSON.stringify({ id: 'a', prompt: 'y' })].join('\n'),
      '',
    ]
    for (const text of cases) {
      write(cwd, 'items.jsonl', text)
      const api = mockApi()
      const r = await run(['--jsonl', 'items.jsonl'], { cwd, fetch: api.fetch })
      expect(r.code, text).toBe(BATCH_EXIT.USAGE)
      expect(api.state.calls).toEqual([])
    }
  })

  it('keeps the batch on interrupt and finishes it with --resume (found under .bat-batches/)', async () => {
    const cwd = notesDir(3)
    const api = mockApi({ processingPolls: 5 })
    const ac = new AbortController()
    const first = await run(['--files', 'notes/*.md', '--poll-interval', '30'], {
      cwd,
      fetch: api.fetch,
      signal: ac.signal,
      sleep: async () => {
        ac.abort()
        throw new Error('aborted')
      },
    })
    expect(first.code).toBe(BATCH_EXIT.INTERRUPTED)
    expect(first.stderr).toContain('--resume msgbatch_test01')
    expect(first.events.map((e) => e.event)).toEqual(['invoke', 'created', 'interrupted', 'error'])
    const [dir] = outDirs(cwd)
    const statePath = path.join(cwd, '.bat-batches', dir, '.batches', 'msgbatch_test01.json')
    const saved = JSON.parse(fs.readFileSync(statePath, 'utf8'))
    expect(saved).toMatchObject({ batch_id: 'msgbatch_test01', poll_interval_s: 30, model: 'claude-haiku-5-5' })
    expect(JSON.stringify(saved)).not.toContain('CONTENT-1') // no document text in the state file
    expect(fs.existsSync(path.join(cwd, '.bat-batches', dir, 'results.jsonl'))).toBe(false)

    const again = await run(['--resume', 'msgbatch_test01'], { cwd, fetch: api.fetch })
    expect(again.code).toBe(0)
    expect(fs.readdirSync(path.join(cwd, '.bat-batches', dir)).sort()).toEqual(['meta.json', 'results.jsonl', 'summary.md'])
    expect(api.state.calls.filter((c) => c.method === 'POST')).toHaveLength(1)

    const missing = await run(['--resume', 'msgbatch_other'], { cwd, fetch: api.fetch })
    expect(missing.code).toBe(BATCH_EXIT.ERROR)
    expect(missing.stderr).toContain('--out-dir')
  })
})

describe('limits and errors', () => {
  it('stops before creating a batch when the worst case exceeds --max-budget-usd, or the price is unknown', async () => {
    const cwd = notesDir(3)
    const api = mockApi()
    const r = await run(['--files', 'notes/*.md', '--model', 'claude-sonnet-5-5', '--max-tokens', '100000', '--max-budget-usd', '0.01'], { cwd, fetch: api.fetch })
    expect(r.code).toBe(BATCH_EXIT.OVER_LIMIT)
    expect(r.stderr).toContain('超過 --max-budget-usd')
    const u = await run(['--files', 'notes/*.md', '--model', 'claude-unknown-9'], { cwd, fetch: api.fetch })
    expect(u.code).toBe(BATCH_EXIT.OVER_LIMIT)
    const big = await run(['--files', 'notes/*.md', '--max-input-tokens', '5'], { cwd, fetch: api.fetch })
    expect(big.code).toBe(BATCH_EXIT.OVER_LIMIT)
    const many = await run(['--files', 'notes/*.md', '--max-items', '2'], { cwd, fetch: api.fetch })
    expect(many.code).toBe(BATCH_EXIT.OVER_LIMIT)
    expect(api.state.calls).toEqual([])
    expect(fs.existsSync(path.join(cwd, '.bat-batches'))).toBe(false)
  })

  it('reports HTTP errors with a hint, never the key, and leaves no empty out dir', async () => {
    const cwd = notesDir(2)
    const api = mockApi({ failCreate: { status: 401, type: 'authentication_error', message: 'invalid x-api-key' } })
    const r = await run(['--files', 'notes/*.md'], { cwd, fetch: api.fetch })
    expect(r.code).toBe(BATCH_EXIT.ERROR)
    expect(r.stderr).toContain('HTTP 401（authentication_error: invalid x-api-key）')
    expect(r.stderr).toContain(httpErrorHint(401))
    expect(r.stderr).not.toContain('TESTONLY')
    expect(outDirs(cwd)).toEqual([])
    expect(r.events.at(-1)).toEqual({ event: 'error', code: BATCH_EXIT.ERROR, httpStatus: 401 })
    expect(httpErrorHint(429)).toContain('速率限制')
    expect(httpErrorHint(503)).toContain('Anthropic 端')
    expect(httpErrorHint(418)).toBe('')
  })

  it('a failed connection is an error, not a crash', async () => {
    const cwd = notesDir(1)
    const r = await run(['--files', 'notes/*.md'], { cwd, fetch: noNetwork })
    expect(r.code).toBe(BATCH_EXIT.ERROR)
    expect(r.stderr).toContain('連線失敗')
  })
})

describe('masking and logs', () => {
  it('masks secrets and the home directory in every input before it is sent', async () => {
    const cwd = tempDir()
    const home = path.join(cwd, 'Users', 'someone')
    write(cwd, 'doc.md', `token ${SECRET_IN_DOC}\npath ${home}${path.sep}proj${path.sep}a.md\n`)
    write(cwd, 'ask.txt', `see ${home}/notes`)
    const api = mockApi()
    const r = await run(['--files', 'doc.md', '--prompt-file', 'ask.txt'], { cwd, fetch: api.fetch, home })
    expect(r.code).toBe(0)
    const body = api.state.created.requests[0].params.messages[0].content
    expect(body).not.toContain('INDOC')
    expect(body).toContain('[REDACTED:sk]')
    expect(body).toContain(`${HOME_PLACEHOLDER}${path.sep}proj`)
    expect(body).toContain(`see ${HOME_PLACEHOLDER}/notes`)
    const [dir] = outDirs(cwd)
    expect(JSON.parse(fs.readFileSync(path.join(cwd, '.bat-batches', dir, 'meta.json'), 'utf8'))).toMatchObject({ redactions: 1, home_paths_replaced: 2 })
  })

  it('a token-shaped file name is masked in what is sent but kept in the local output', async () => {
    const cwd = tempDir()
    // 43 characters with upper case, lower case and digits: matches the server-token rule.
    const name = 'T0284-impl-plan007-ssh-tunnel-and-reconnect'
    expect(name).toHaveLength(43)
    write(cwd, `${name}.md`, 'hello\n')
    const api = mockApi()
    const r = await run(['--files', `${name}.md`], { cwd, fetch: api.fetch })
    expect(r.code).toBe(0)
    expect(api.state.created.requests[0].params.messages[0].content).toContain('<material label="[REDACTED:server-token].md">')
    const [dir] = outDirs(cwd)
    const line = JSON.parse(fs.readFileSync(path.join(cwd, '.bat-batches', dir, 'results.jsonl'), 'utf8').trim())
    expect(line.label).toBe(`${name}.md`)
    expect(fs.readFileSync(path.join(cwd, '.bat-batches', dir, 'summary.md'), 'utf8')).toContain(`## ${name}.md`)
  })

  it('log events carry only ids, counts, results and cost', async () => {
    const cwd = notesDir(2)
    const r = await run(['--files', 'notes/*.md'], { cwd, fetch: mockApi().fetch })
    const allowed = new Set(['event', 'mode', 'batchId', 'items', 'succeeded', 'failed', 'costUsd', 'estimatedCostUsd', 'estimatedInputTokens', 'worstCaseUsd', 'code', 'httpStatus', 'result'])
    for (const e of r.events) for (const k of Object.keys(e)) expect(allowed.has(k), k).toBe(true)
    const text = JSON.stringify(r.events)
    expect(text).not.toContain('TESTONLY')
    expect(text).not.toContain('CONTENT-')
    expect(text).not.toContain('notes/')
  })

  it('as a process: no key → exit 4; --dry-run → exit 0; bat-scripts.log holds neither key nor content', () => {
    const cwd = notesDir(2)
    const base = { ...Object.fromEntries(Object.entries(process.env).filter(([k]) => !/^(BAT_|ANTHROPIC_)/i.test(k))), ...helperLogEnv() }
    const noKey = spawnSync(process.execPath, [HELPER, '--files', 'notes/*.md'], { cwd, env: base, encoding: 'utf8', timeout: 20_000 })
    expect(noKey.status).toBe(BATCH_EXIT.NO_API_KEY)
    expect(noKey.stderr).toContain('請在 API 額度分頁執行')
    const dry = spawnSync(process.execPath, [HELPER, '--files', 'notes/*.md', '--dry-run'], { cwd, env: { ...base, ANTHROPIC_API_KEY: FAKE_KEY }, encoding: 'utf8', timeout: 20_000 })
    expect(dry.status).toBe(0)
    expect(dry.stdout).toContain('筆數：2')
    expect(dry.stdout).toContain('ANTHROPIC_API_KEY：有')
    expect(`${dry.stdout}${dry.stderr}`).not.toContain('TESTONLY')
    const log = fs.readFileSync(path.join(helperLogDir(), 'Logs', 'bat-scripts.log'), 'utf8')
    const mine = log.split('\n').filter(Boolean).map((l) => JSON.parse(l)).filter((e) => e.script === 'bat-batch')
    expect(mine.map((e) => e.event)).toEqual(['invoke', 'error', 'invoke', 'dry-run'])
    expect(log).not.toContain('TESTONLY')
    expect(log).not.toContain('CONTENT-')
  }, 30_000)
})

describe('shared flow pieces (scripts/_bat-batches.mjs)', () => {
  it('worst-case Batches cost is priced per request at half price', () => {
    // Haiku 5.5: 2 × (1000 × 0.10 + 2048 × 0.50) / 1e6 × 0.5
    expect(batchCost('claude-haiku-5-5', [1000, 1000], 2048)).toBeCloseTo(0.001124, 9)
    // The long-prompt price applies per request (> 100k input).
    expect(batchCost('claude-haiku-5-5', [200_000], 0)).toBeCloseTo(0.05, 9)
    // T1172: Opus 5.6 / Sonnet 5.6 have the 5.5 prices ($4 / $20, $2 / $10): 1 × (1e6 × p.in + 1e5 × p.out) / 1e6 × 0.5
    expect(batchCost('claude-opus-5-6', [1_000_000], 100_000)).toBeCloseTo(3, 9)
    expect(batchCost('claude-sonnet-5-6', [1_000_000], 100_000)).toBeCloseTo(1.5, 9)
    expect(batchCost('claude-unknown', [1], 1)).toBeNull()
  })

  it('indexResults keeps the error type but no message; tallyResults sums usage', () => {
    const idx = indexResults([
      { custom_id: 'a', result: { type: 'succeeded', message: { content: [{ type: 'text', text: 'hi' }], usage: { input_tokens: 10, output_tokens: 2 } } } },
      { custom_id: 'b', result: { type: 'errored', error: { type: 'error', error: { type: 'invalid_request_error', message: 'SECRET DETAIL' } } } },
      { custom_id: 'c', result: { type: 'expired' } },
    ])
    expect(idx.a).toMatchObject({ text: 'hi', error: null })
    expect(idx.b).toMatchObject({ error: 'errored', errorType: 'invalid_request_error' })
    expect(JSON.stringify(idx)).not.toContain('SECRET DETAIL')
    expect(idx.c).toMatchObject({ error: 'expired', errorType: null })
    expect(tallyResults(idx, 'claude-haiku-5-5')).toMatchObject({ input: 10, output: 2, ok: 1 })
  })
})

describe('PLAN-079 W3 / T1167: the batch cost goes to BAT\'s API credit ledger', () => {
  it('the channel name is the one in src/lib/api-credit-worker.ts', () => {
    expect(API_CREDIT_SPEND_REPORT_CHANNEL).toBe(LIB_SPEND_CHANNEL)
  })

  it('reportBatchSpend: { usd, source: batch } on this tab\'s connection; outside BAT / no cost → not sent; never throws', async () => {
    const sent = []
    const connection = { invoke: async (channel, args) => { sent.push([channel, args]); return { ok: true, result: { ok: true } } } }
    expect(await reportBatchSpend(0.0123, { env: {}, connection })).toEqual({ ok: true })
    expect(sent).toEqual([['terminal:report-api-credit-spend', [{ usd: 0.0123, source: 'batch' }]]])
    expect(await reportBatchSpend(1, { env: {} })).toEqual({ ok: false, code: 'not-in-bat' })
    expect(await reportBatchSpend(Number.NaN, { env: {}, connection })).toEqual({ ok: false, code: 'no-cost' })
    const refused = { invoke: async () => ({ ok: true, result: { ok: false, code: 'NOT_FOUND' } }) }
    expect(await reportBatchSpend(1, { env: {}, connection: refused })).toEqual({ ok: false, code: 'NOT_FOUND' })
    const broken = { invoke: async () => { throw new Error('socket') } }
    expect(await reportBatchSpend(1, { env: {}, connection: broken })).toEqual({ ok: false, code: 'ERROR' })
  })

  it('main reports tally.cost once at the end; a failing report changes neither the output nor the exit code', async () => {
    for (const reportSpend of [async () => ({ ok: true }), async () => { throw new Error('x') }]) {
      const cwd = notesDir(2)
      const costs = []
      const events = []
      const code = await main(['--files', 'notes/*.md'], {
        env: { ANTHROPIC_API_KEY: FAKE_KEY },
        cwd,
        fetch: mockApi().fetch,
        sleep: async () => {},
        out: () => {},
        err: () => {},
        log: (event, data) => events.push({ event, ...data }),
        reportSpend: async (usd) => { costs.push(usd); return reportSpend() },
      })
      expect(code).toBe(BATCH_EXIT.OK)
      expect(costs).toHaveLength(1)
      expect(costs[0]).toBeGreaterThan(0)
      expect(events.at(-1)).toMatchObject({ event: 'spend-report' })
      expect(JSON.stringify(events)).not.toContain('TESTONLY')
    }
  })

  it('--dry-run reports nothing', async () => {
    const costs = []
    const code = await main(['--files', 'notes/*.md', '--dry-run'], { env: { ANTHROPIC_API_KEY: FAKE_KEY }, cwd: notesDir(1), fetch: noNetwork, out: () => {}, err: () => {}, log: () => {}, reportSpend: async (usd) => { costs.push(usd); return { ok: true } } })
    expect(code).toBe(BATCH_EXIT.OK)
    expect(costs).toEqual([])
  })
})

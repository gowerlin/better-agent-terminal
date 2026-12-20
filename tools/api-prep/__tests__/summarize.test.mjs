// @vitest-environment node
// T1159 — use case D (summarize): document collection (globs, decision ranges), the Message Batches
// flow with a mock fetch (create → poll → results, interrupt → resume), the claude -p path for a few
// documents, and that the key never leaves the request header.

import fs from 'node:fs'
import path from 'node:path'

import { afterEach, describe, expect, it } from 'vitest'

import { ANTHROPIC_VERSION, BATCHES_URL, MIN_POLL_INTERVAL_S } from '../lib/batches.mjs'
import { EXIT } from '../lib/common.mjs'
import { main } from '../run.mjs'
import { parseDecisionRange } from '../usecases/summarize.mjs'
import { FAKE_KEY, capture, commit, fakeEnv, initRepo, outputs, readCalls, rm, tempDir } from './_helpers.mjs'

const dirs = []
afterEach(() => {
  while (dirs.length) rm(dirs.pop())
})
const track = (d) => {
  dirs.push(d)
  return d
}

function docsRepo(n = 5) {
  const repo = track(initRepo())
  const files = {}
  for (let i = 1; i <= n; i++) files[`notes/n${i}.md`] = `# note ${i}\n\ncontent ${i}\n`
  files['notes/skip.txt'] = 'not markdown'
  commit(repo, files, 'docs: notes')
  return repo
}

/** A mock Batches API: `processing` polls before ended; records requests (headers checked, key never stored). */
function mockApi({ processingPolls = 1, failCreate = false } = {}) {
  const state = { created: null, polls: 0, calls: [] }
  const json = (body, status = 200) => ({ ok: status < 400, status, json: async () => body, text: async () => JSON.stringify(body) })
  const fetch = async (url, init) => {
    const h = init.headers
    state.calls.push({ url, method: init.method, keyOk: h['x-api-key'] === FAKE_KEY, version: h['anthropic-version'] })
    if (url === BATCHES_URL && init.method === 'POST') {
      if (failCreate) return json({ error: { type: 'invalid_request_error', message: 'bad model' } }, 400)
      state.created = JSON.parse(init.body)
      return json({ id: 'msgbatch_test01', processing_status: 'in_progress' })
    }
    if (url === `${BATCHES_URL}/msgbatch_test01`) {
      state.polls++
      const ended = state.polls > processingPolls
      return json({
        id: 'msgbatch_test01',
        processing_status: ended ? 'ended' : 'in_progress',
        request_counts: { processing: ended ? 0 : 5, succeeded: ended ? 4 : 0, errored: ended ? 1 : 0 },
        results_url: ended ? `${BATCHES_URL}/msgbatch_test01/results` : null,
      })
    }
    if (url === `${BATCHES_URL}/msgbatch_test01/results`) {
      const lines = state.created.requests.map((r, i) =>
        JSON.stringify(
          i === 4
            ? { custom_id: r.custom_id, result: { type: 'errored', error: { type: 'overloaded' } } }
            : { custom_id: r.custom_id, result: { type: 'succeeded', message: { model: r.params.model, content: [{ type: 'text', text: `summary of ${r.custom_id}` }], usage: { input_tokens: 1000, output_tokens: 100 } } } },
        ),
      )
      return { ok: true, status: 200, text: async () => lines.join('\n') }
    }
    return json({ error: { type: 'not_found' } }, 404)
  }
  return { fetch, state }
}

async function run(argv, env, extra = {}) {
  const io = capture()
  const code = await main(argv, { env, out: io.out, err: io.err, ...extra })
  return { code, stdout: io.stdout(), stderr: io.stderr() }
}

describe('decision ranges', () => {
  it('parses the accepted spellings', () => {
    expect(parseDecisionRange('D110-D118')).toEqual([110, 118])
    expect(parseDecisionRange('D110..118')).toEqual([110, 118])
    expect(parseDecisionRange('D118～D110')).toEqual([110, 118])
    expect(parseDecisionRange('D7')).toEqual([7, 7])
    expect(parseDecisionRange('docs/*.md')).toBeNull()
  })

  it('builds one document per decision from the index row, work orders and git log (dry-run)', async () => {
    const repo = track(initRepo())
    commit(
      repo,
      {
        '_ct-workorders/_decision-log.md': '# 決策日誌\n\n| ID | 日期 | 決策 | 關聯 |\n|---|---|---|---|\n| D11 | 2026-01-01 | 選 A | T0011 |\n| D12 | 2026-01-02 | 選 B | — |\n',
        '_ct-workorders/T0011-a.md': '---\ntitle: "A"\n---\n\n## 背景\n\nwhy A\n\n## 回報區\n\n### 結果摘要\n\nA done\n',
      },
      'chore: D11 decided (T0011)',
    )
    const r = await run(['summarize', 'D10-D12', '--repo', repo, '--dry-run'], {})
    expect(r.code).toBe(EXIT.OK)
    expect(r.stdout).toContain('決策 D11')
    expect(r.stdout).toContain('決策 D12')
    expect(r.stdout).not.toContain('決策 D10')
    expect(r.stdout).toContain('claude -p 逐份（2 份）')
  })
})

describe('Message Batches flow', () => {
  it('creates a batch at half price, polls ≥ 30 s, writes the combined summary and removes the state file', async () => {
    const repo = docsRepo(5)
    const api = mockApi({ processingPolls: 1 })
    const sleeps = []
    const r = await run(['summarize', 'notes/*.md', '--repo', repo], fakeEnv(), {
      deps: { fetch: api.fetch, sleep: async (ms) => sleeps.push(ms) },
    })
    expect(r.stderr).toBe('')
    expect(r.code).toBe(EXIT.CLAUDE_FAILED) // one of five errored
    expect(api.state.created.requests).toHaveLength(5)
    const req = api.state.created.requests[0]
    expect(req.custom_id).toBe('doc-001')
    expect(req.params.model).toBe('claude-haiku-5-5')
    expect(req.params.max_tokens).toBe(2048)
    expect(req.params.messages[0].content).toContain('<material label="notes/n1.md">')
    expect(api.state.calls.every((c) => c.keyOk && c.version === ANTHROPIC_VERSION)).toBe(true)
    expect(sleeps).toEqual([60_000])
    expect(r.stdout).not.toContain('TESTONLY')

    const files = outputs(path.join(repo, '.api-prep'))
    expect(files).toHaveLength(2)
    const md = fs.readFileSync(path.join(repo, '.api-prep', files[0]), 'utf8')
    expect(md).toContain('## notes/n1.md')
    expect(md).toContain('summary of doc-001')
    expect(md).toContain('（這份沒有結果：errored）')
    const meta = JSON.parse(fs.readFileSync(path.join(repo, '.api-prep', files[1]), 'utf8'))
    expect(meta).toMatchObject({ mode: 'batches', batch_id: 'msgbatch_test01', input_tokens: 4000, output_tokens: 400, docs_total: 5, docs_succeeded: 4, cost_is_estimate: true })
    // Haiku 5.5: (4000 × 0.10 + 400 × 0.50) / 1e6 × 0.5
    expect(meta.total_cost_usd).toBeCloseTo(0.0003, 8)
    expect(JSON.stringify(meta)).not.toContain('TESTONLY')
    expect(fs.readdirSync(path.join(repo, '.api-prep', '.batches'))).toEqual([])
  })

  it('keeps the batch on interrupt and finishes it with --resume-batch', async () => {
    const repo = docsRepo(5)
    const api = mockApi({ processingPolls: 5 })
    const ac = new AbortController()
    const first = await run(['summarize', 'notes/*.md', '--repo', repo, '--poll-interval', '30'], fakeEnv(), {
      signal: ac.signal,
      deps: {
        fetch: api.fetch,
        sleep: async () => {
          ac.abort()
          throw new Error('aborted')
        },
      },
    })
    expect(first.code).toBe(EXIT.INTERRUPTED)
    expect(first.stderr).toContain('--resume-batch msgbatch_test01')
    const statePath = path.join(repo, '.api-prep', '.batches', 'msgbatch_test01.json')
    const saved = JSON.parse(fs.readFileSync(statePath, 'utf8'))
    expect(saved).toMatchObject({ batch_id: 'msgbatch_test01', poll_interval_s: 30, model: 'claude-haiku-5-5' })
    expect(JSON.stringify(saved)).not.toContain('content 1') // no document text in the state file
    expect(outputs(path.join(repo, '.api-prep'))).toEqual([])

    const again = await run(['summarize', '--resume-batch', 'msgbatch_test01', '--repo', repo], fakeEnv(), {
      deps: { fetch: api.fetch, sleep: async () => {} },
    })
    expect(again.code).toBe(EXIT.CLAUDE_FAILED)
    expect(outputs(path.join(repo, '.api-prep'))).toHaveLength(2)
    expect(fs.existsSync(statePath)).toBe(false)
    expect(api.state.calls.filter((c) => c.method === 'POST')).toHaveLength(1)
  })

  it('enforces the minimum poll interval and needs a key for --batch', async () => {
    const repo = docsRepo(2)
    expect((await run(['summarize', 'notes/*.md', '--repo', repo, '--poll-interval', String(MIN_POLL_INTERVAL_S - 1)], fakeEnv())).code).toBe(EXIT.USAGE)
    const r = await run(['summarize', 'notes/*.md', '--repo', repo, '--batch'], fakeEnv({ key: false }))
    expect(r.code).toBe(EXIT.NO_API_KEY)
  })

  it('reports an API error without creating output', async () => {
    const repo = docsRepo(5)
    const api = mockApi({ failCreate: true })
    const r = await run(['summarize', 'notes/*.md', '--repo', repo], fakeEnv(), { deps: { fetch: api.fetch, sleep: async () => {} } })
    expect(r.code).toBe(EXIT.ERROR)
    expect(r.stderr).toContain('HTTP 400（invalid_request_error: bad model）')
    expect(r.stderr).not.toContain('TESTONLY')
    expect(outputs(path.join(repo, '.api-prep'))).toEqual([])
  })

  it('stops before creating a batch when the worst case exceeds --max-budget-usd', async () => {
    const repo = docsRepo(5)
    const api = mockApi()
    const r = await run(['summarize', 'notes/*.md', '--repo', repo, '--model', 'claude-sonnet-5-5', '--max-output-tokens', '100000', '--max-budget-usd', '0.01'], fakeEnv(), {
      deps: { fetch: api.fetch },
    })
    expect(r.code).toBe(EXIT.OVER_LIMIT)
    expect(api.state.calls).toEqual([])
  })
})

describe('a few documents: claude -p one by one', () => {
  it('runs claude once per document and writes one combined file', async () => {
    const repo = docsRepo(2)
    const log = path.join(track(tempDir()), 'calls.jsonl')
    const r = await run(['summarize', 'notes/*.md', '--repo', repo], fakeEnv({ log }), { deps: { fetch: async () => { throw new Error('no network in this test') } } })
    expect(r.stderr).toBe('')
    expect(r.code).toBe(EXIT.OK)
    const calls = readCalls(log)
    expect(calls).toHaveLength(2)
    expect(calls[0].stdinHead).toContain('notes/n1.md')
    expect(calls[1].stdinHead).toContain('notes/n2.md')
    const files = outputs(path.join(repo, '.api-prep'))
    const meta = JSON.parse(fs.readFileSync(path.join(repo, '.api-prep', files[1]), 'utf8'))
    expect(meta).toMatchObject({ mode: 'claude-p', apiKeySource: 'ANTHROPIC_API_KEY', docs_total: 2, docs_succeeded: 2 })
    expect(meta.total_cost_usd).toBeCloseTo(0.0246)
  })

  it('--no-batch with many documents still uses claude -p', async () => {
    const repo = docsRepo(4)
    const r = await run(['summarize', 'notes/*.md', '--repo', repo, '--no-batch', '--dry-run'], fakeEnv())
    expect(r.stdout).toContain('claude -p 逐份（4 份）')
    const b = await run(['summarize', 'notes/*.md', '--repo', repo, '--dry-run'], fakeEnv())
    expect(b.stdout).toContain('Message Batches API（半價')
  })
})

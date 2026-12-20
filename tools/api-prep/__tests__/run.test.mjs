// @vitest-environment node
// T1159 — tools/api-prep end to end through main(): API key check, --dry-run, the input cap,
// apiKeySource, the .meta.json shape, and the material each use case collects (temp git repos,
// a fake claude). No real claude, no key, no network.

import fs from 'node:fs'
import path from 'node:path'

import { afterEach, describe, expect, it } from 'vitest'

import { EXIT, runClaude } from '../lib/common.mjs'
import { main } from '../run.mjs'
import { FAKE_CLAUDE, FAKE_KEY, WORKORDER_TEXT, capture, commit, fakeEnv, git, initRepo, outputs, readCalls, rm, tempDir, write } from './_helpers.mjs'
import { filterReleaseCommits, isTowerBookkeeping, workOrderIdsOf } from '../usecases/release-notes.mjs'
import { extractIdentifiers } from '../usecases/workorder.mjs'

const dirs = []
afterEach(() => {
  while (dirs.length) rm(dirs.pop())
})
const track = (d) => {
  dirs.push(d)
  return d
}

/** A repo with a work order, the files it names, and a docs page. */
function workorderRepo() {
  const repo = track(initRepo())
  commit(
    repo,
    {
      '_ct-workorders/T9001-demo.md': WORKORDER_TEXT,
      'src/feature.ts': 'export function computeWidget() {\n  return renderWidget()\n}\nexport const renderWidget = () => 1\n',
      'docs/guide.md': '# Guide\n\n## Widgets\n\n`computeWidget` rules (PLAN-001)\n',
      'docs/agent-guide/widgets.md': '# Widgets\n\n## computeWidget 規則\n\n### 不變式\n',
    },
    'feat: widgets',
  )
  return repo
}

async function run(argv, env, extra = {}) {
  const io = capture()
  const code = await main(argv, { env, out: io.out, err: io.err, ...extra })
  return { code, stdout: io.stdout(), stderr: io.stderr() }
}

describe('guards', () => {
  it('stops without ANTHROPIC_API_KEY, before collecting or calling claude', async () => {
    const repo = workorderRepo()
    const log = path.join(track(tempDir()), 'calls.jsonl')
    const r = await run(['workorder', 'T9001', '--repo', repo], fakeEnv({ log, key: false }))
    expect(r.code).toBe(EXIT.NO_API_KEY)
    expect(r.stderr).toContain('請在 API 額度分頁執行（或加 --allow-subscription）')
    expect(readCalls(log)).toEqual([])
    expect(outputs(path.join(repo, '.api-prep'))).toEqual([])
  })

  it('--dry-run never calls claude and writes nothing', async () => {
    const repo = workorderRepo()
    const log = path.join(track(tempDir()), 'calls.jsonl')
    const r = await run(['workorder', 'T9001', '--repo', repo, '--dry-run'], fakeEnv({ log, key: false }))
    expect(r.code).toBe(EXIT.OK)
    expect(r.stdout).toContain('dry-run（不呼叫 claude）')
    expect(r.stdout).toMatch(/估計輸入 token：≈ [\d,]+（上限 150,000）/)
    expect(r.stdout).toMatch(/估計花費：≈ USD/)
    expect(r.stdout).toContain('ANTHROPIC_API_KEY：沒有')
    expect(readCalls(log)).toEqual([])
    expect(fs.existsSync(path.join(repo, '.api-prep'))).toBe(false)
  })

  it('stops over --max-input-tokens without calling claude', async () => {
    const repo = workorderRepo()
    const log = path.join(track(tempDir()), 'calls.jsonl')
    const r = await run(['workorder', 'T9001', '--repo', repo, '--max-input-tokens', '100'], fakeEnv({ log }))
    expect(r.code).toBe(EXIT.OVER_LIMIT)
    expect(r.stderr).toMatch(/超過上限 100/)
    expect(readCalls(log)).toEqual([])
  })

  it('does not write anything when apiKeySource is not ANTHROPIC_API_KEY (child killed at init)', async () => {
    const repo = workorderRepo()
    const log = path.join(track(tempDir()), 'calls.jsonl')
    const started = Date.now()
    const r = await run(['workorder', 'T9001', '--repo', repo], fakeEnv({ log, mode: 'wrong-source' }))
    expect(r.code).toBe(EXIT.KEY_SOURCE)
    expect(r.stderr).toContain('/login managed key')
    expect(Date.now() - started).toBeLessThan(15_000)
    expect(outputs(path.join(repo, '.api-prep'))).toEqual([])
  })

  it('reports a claude error result and writes nothing', async () => {
    const repo = workorderRepo()
    const log = path.join(track(tempDir()), 'calls.jsonl')
    const r = await run(['workorder', 'T9001', '--repo', repo], fakeEnv({ log, mode: 'error' }))
    expect(r.code).toBe(EXIT.CLAUDE_FAILED)
    expect(r.stderr).toContain('Not logged in')
    expect(outputs(path.join(repo, '.api-prep'))).toEqual([])
  })

  it('unknown use case and --help', async () => {
    expect((await run(['nope'], {})).code).toBe(EXIT.USAGE)
    const h = await run(['--help'], {})
    expect(h.code).toBe(EXIT.OK)
    expect(h.stdout).toContain('workorder <T####>')
  })
})

describe('use case A: workorder', () => {
  it('sends the work order, files, grep hits and doc headings on stdin, from an empty temp dir, and writes md + meta', async () => {
    const repo = workorderRepo()
    const log = path.join(track(tempDir()), 'calls.jsonl')
    const r = await run(['workorder', 'T9001', '--repo', repo], fakeEnv({ log }))
    expect(r.code).toBe(EXIT.OK)
    const [call] = readCalls(log)
    expect(call.cwdEntries).toEqual([])
    expect(path.resolve(call.cwd).startsWith(path.resolve(repo))).toBe(false)
    expect(call.argv).toContain('--bare')
    expect(call.argv[call.argv.indexOf('--model') + 1]).toBe('claude-haiku-5-5')
    expect(call.argv.join(' ')).not.toContain('TESTONLY')
    const stdin = call.stdinHead + call.stdinTail
    expect(stdin).toContain('<instructions>')
    expect(call.stdinHead).toContain('computeWidget')
    expect(call.stdinHead).not.toContain('SECRET REPORT TEXT')

    const files = outputs(path.join(repo, '.api-prep'))
    expect(files).toHaveLength(2)
    expect(files[0]).toMatch(/^\d{8}-\d{6}-workorder-T9001\.md$/)
    expect(files[1]).toMatch(/^\d{8}-\d{6}-workorder-T9001\.meta\.json$/)
    const md = fs.readFileSync(path.join(repo, '.api-prep', files[0]), 'utf8')
    expect(md).toContain('預整理摘要')
    expect(md).toContain('# 假摘要')
    const meta = JSON.parse(fs.readFileSync(path.join(repo, '.api-prep', files[1]), 'utf8'))
    expect(meta).toMatchObject({
      usecase: 'workorder',
      mode: 'claude-p',
      model: 'claude-haiku-5-5',
      apiKeySource: 'ANTHROPIC_API_KEY',
      input_tokens: 1000,
      output_tokens: 200,
      total_cost_usd: 0.0123,
      duration_ms: 42,
    })
    expect(meta.created_at).toMatch(/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d[+-]\d\d:\d\d$/)
    expect(meta.sources.map((s) => s.kind)).toEqual(['workorder', 'affects_files', 'git-grep', 'docs-headings'])
    expect(meta.sources[2].identifiers).toEqual(expect.arrayContaining(['computeWidget', 'renderWidget', 'legacyThing']))
    expect(JSON.stringify(meta)).not.toContain('TESTONLY')
    expect(r.stdout).toMatch(/花費：USD 0\.012/)
  })

  it('extracts identifiers but not paths, flags or ids', () => {
    expect(extractIdentifiers('`computeWidget()` `src/a.ts` `--flag` `T1234` `PLAN-078` `foo.ts` `true` `a b`')).toEqual(['computeWidget', 'foo.ts'])
  })

  it('lists affects_files with sizes and marks missing ones', async () => {
    const repo = workorderRepo()
    const log = path.join(track(tempDir()), 'calls.jsonl')
    await run(['workorder', 'T9001', '--repo', repo], fakeEnv({ log }))
    const head = readCalls(log)[0].stdinHead
    expect(head).toMatch(/src\/feature\.ts　\d+ B/)
    expect(head).toContain('src/new-file.ts　（目前不存在：可能由工單新建）')
    expect(head).toContain('docs/**　（展開 2 個檔）')
    expect(head).toContain('  docs/agent-guide/widgets.md')
  })
})

describe('use case C: release-notes', () => {
  it('excludes Tower bookkeeping commits but keeps fix(ct)', () => {
    expect(isTowerBookkeeping('chore: T1159 start (ct)')).toBe(true)
    expect(isTowerBookkeeping('merge(ct): T1156 into main')).toBe(true)
    expect(isTowerBookkeeping('fix(ct): repair notify')).toBe(false)
    expect(isTowerBookkeeping('feat: thing (T1153)')).toBe(false)
    const kept = filterReleaseCommits('a1\tfeat: A (T0001)\nb2\tchore: log (ct)\nc3\tfix(ct): B T0002\nd4\tmerge(ct): T0003\n')
    expect(kept.map((c) => c.hash)).toEqual(['a1', 'c3'])
    expect(workOrderIdsOf(kept)).toEqual(['T0001', 'T0002'])
  })

  it('collects commits since the previous v0.x tag, work order summaries and the format rule', async () => {
    const repo = track(initRepo())
    git(repo, ['tag', 'v0.1.0'])
    commit(repo, { '_ct-workorders/T0001-a.md': '---\ntitle: "feature A"\n---\n\n## 回報區\n\n### 結果摘要\n\nA 完成了。\n\n### 其他\nx\n' }, 'feat: A (T0001)')
    commit(repo, { 'x.txt': '1' }, 'chore: T0001 done (ct)')
    commit(repo, { 'y.txt': '1' }, 'fix(ct): helper exit code')
    commit(repo, { '_ct-workorders/_local-rules.md': '# rules\n\n### 更版重點（Release notes）必寫\n\n- 第一行寫版號\n\n### 下一節\nno\n' }, 'docs: rules')
    write(repo, 'release-note.md', '# Release Notes\n\nintro\n\n## v0.1.0（2026-01-01）\n\n版號 0.1.0。\n\n## 新增\n\n- 東西\n\n## v0.0.9\n\nold\n')
    const log = path.join(track(tempDir()), 'calls.jsonl')
    const r = await run(['release-notes', '--repo', repo], fakeEnv({ log }))
    expect(r.code).toBe(EXIT.OK)
    const call = readCalls(log)[0]
    const text = call.stdinHead + call.stdinTail
    expect(call.argv[call.argv.indexOf('--model') + 1]).toBe('claude-sonnet-5-5')
    expect(call.stdinHead).toContain('接續 `v0.1.0`')
    expect(call.stdinHead).toContain('feat: A (T0001)')
    expect(call.stdinHead).toContain('fix(ct): helper exit code')
    expect(call.stdinHead).not.toContain('T0001 done (ct)')
    expect(text).toContain('A 完成了。')
    expect(text).toContain('- 第一行寫版號')
    expect(text).not.toContain('### 下一節')
    expect(text).toContain('## 新增')
    expect(text).not.toContain('old')
    expect(outputs(path.join(repo, '.api-prep'))[0]).toMatch(/-release-notes-from-v0\.1\.0\.md$/)
  })
})

describe('use case E: review', () => {
  it('sends the diff without _ct-workorders/ and lock files, plus the work order of a ct/ branch', async () => {
    const repo = workorderRepo()
    git(repo, ['checkout', '-q', '-b', 'ct/T9001'])
    commit(
      repo,
      { 'src/feature.ts': 'export function computeWidget() {\n  return 2\n}\n', '_ct-workorders/T9001-demo.md': `${WORKORDER_TEXT}\nreport filled\n`, 'package-lock.json': '{"lock":true}' },
      'feat: T9001 change',
    )
    git(repo, ['checkout', '-q', 'main'])
    const log = path.join(track(tempDir()), 'calls.jsonl')
    const r = await run(['review', 'ct/T9001', '--repo', repo], fakeEnv({ log }))
    expect(r.code).toBe(EXIT.OK)
    const call = readCalls(log)[0]
    const text = call.stdinHead + call.stdinTail
    expect(call.argv[call.argv.indexOf('--model') + 1]).toBe('claude-sonnet-5-5')
    expect(text).toContain('第一輪預審')
    expect(text).toContain('工單 T9001（不含回報區')
    expect(text).toContain('src/feature.ts')
    expect(text).not.toContain('report filled')
    expect(text).not.toContain('"lock":true')
    expect(outputs(path.join(repo, '.api-prep'))[0]).toMatch(/-review-ct-T9001\.md$/)
  })
})

describe('runClaude', () => {
  it('rejects with CLAUDE_FAILED when claude ends without a result line', async () => {
    const claude = { file: process.execPath, prefixArgs: [FAKE_CLAUDE] }
    await expect(
      runClaude({ prompt: 'x', model: 'm', maxBudgetUsd: 1, allowSubscription: false, claude, env: { ...fakeEnv({ mode: 'no-result' }) } }),
    ).rejects.toMatchObject({ code: EXIT.CLAUDE_FAILED })
  })

  it('passes the key only through the inherited environment', async () => {
    const dir = track(tempDir())
    const log = path.join(dir, 'calls.jsonl')
    const claude = { file: process.execPath, prefixArgs: [FAKE_CLAUDE] }
    const res = await runClaude({ prompt: 'hello', model: 'm', maxBudgetUsd: 1, allowSubscription: false, claude, env: fakeEnv({ log }) })
    expect(res.init.apiKeySource).toBe('ANTHROPIC_API_KEY')
    const call = readCalls(log)[0]
    expect(call.hasKey).toBe(true)
    expect(JSON.stringify(call.argv)).not.toContain(FAKE_KEY)
    expect(call.stdinLength).toBe(5)
  })
})

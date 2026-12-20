// @vitest-environment node
// T1159 — use case B (logs): local pattern counts, the time window, masking of samples (keys and
// the home directory), and that only the statistics reach the model.

import path from 'node:path'

import { afterEach, describe, expect, it } from 'vitest'

import { EXIT } from '../lib/common.mjs'
import { HOME_PLACEHOLDER } from '../lib/redact.mjs'
import { main } from '../run.mjs'
import { LOG_CATEGORIES, countLine, lineTime, newStats, normalizeMessage, renderStats, resolveLogDir, resolveSince } from '../usecases/logs.mjs'
import { FAKE_KEY, capture, fakeEnv, initRepo, outputs, readCalls, rm, tempDir, write } from './_helpers.mjs'

const dirs = []
afterEach(() => {
  while (dirs.length) rm(dirs.pop())
})
const track = (d) => {
  dirs.push(d)
  return d
}

const cat = (line) => LOG_CATEGORIES.filter((c) => c.test(line)).map((c) => c.id)

describe('categories', () => {
  it('counts error levels, known markers and failing helper events', () => {
    expect(cat('[2026-12-20T08:00:00.000Z] [ERROR] [PtyManager] Terminal Server died — attempting recovery')).toEqual(['error', 'recovery'])
    expect(cat('[2026-12-20T08:00:00.000Z] [WARN] x')).toEqual(['warn'])
    expect(cat('[t] [LOG] [main-stall] 812ms')).toEqual(['main-stall'])
    expect(cat('[t] [LOG] [RENDERER] [renderer-longtask] ~2781ms')).toEqual(['renderer-longtask'])
    expect(cat('[t] [LOG] [agent-command] launch-suspect id=1')).toEqual(['launch-suspect'])
    expect(cat('{"ts":"x","script":"bat-terminal","event":"exit","code":1,"reason":"ask-invalid-input"}')).toEqual(['helper-error', 'ask-invalid-input'])
    expect(cat('{"ts":"x","script":"bat-notify","event":"send","result":"failed","error":"connect ECONNREFUSED"}')).toEqual(['helper-error'])
    expect(cat('{"ts":"x","script":"bat-terminal","event":"exit","code":3,"result":"NOT_FOUND"}')).toEqual(['helper-error'])
  })

  it('does not count normal lines', () => {
    expect(cat('{"ts":"x","script":"bat-notify","event":"send","result":"ok","error":null}')).toEqual([])
    expect(cat('{"ts":"x","script":"bat-hook","event":"report-hook","result":"unchanged"}')).toEqual([])
    expect(cat('{"ts":"x","script":"bat-terminal","event":"exit","code":0,"reason":"close-worker-scheduled"}')).toEqual([])
    expect(cat('{"ts":"x","script":"x","event":"invoke","result":"OK"}')).toEqual([])
    expect(cat('[t] [LOG] [startup] crashDumps path: C:\\Users\\demo\\AppData\\Roaming\\BetterAgentTerminal\\Crashes')).toEqual([])
    expect(cat('[t] [LOG] [session-end] … ended the PTY holder first; not a crash')).toEqual([])
  })

  it('reads times from both log formats', () => {
    expect(lineTime('[2026-12-20T08:21:43.302Z] [INFO] x')).toBe(Date.parse('2026-12-20T08:21:43.302Z'))
    expect(lineTime('{"ts":"2026-12-20T08:45:38.606Z","script":"bat-hook"}')).toBe(Date.parse('2026-12-20T08:45:38.606Z'))
    expect(lineTime('continuation line')).toBeNull()
  })

  it('groups similar messages', () => {
    expect(normalizeMessage('[2026-12-20T08:00:00Z] [LOG] [main-stall] 812ms')).toBe(normalizeMessage('[2026-12-21T09:00:00Z] [LOG] [main-stall] 95ms'))
  })
})

describe('window and directory', () => {
  it('uses --since, then PLAN-067 last_review_at, then 7 days', () => {
    const root = track(tempDir())
    expect(resolveSince('2026-12-01', root).from).toBe('--since')
    expect(() => resolveSince('nope', root)).toThrow(/--since/)
    const now = Date.parse('2026-12-20T00:00:00Z')
    expect(resolveSince(undefined, root, now)).toEqual({ ms: now - 7 * 86_400_000, from: '預設：7 天前' })
    write(root, '_ct-workorders/PLAN-067-weekly-log-review.md', '---\nid: PLAN-067\nlast_review_at: "2026-12-18T09:48:42+08:00"\n---\n')
    expect(resolveSince(undefined, root, now)).toMatchObject({ ms: Date.parse('2026-12-18T09:48:42+08:00') })
  })

  it('finds the Logs directory from BAT_USER_DATA or the platform default', () => {
    expect(resolveLogDir('/x/logs', {})).toBe(path.resolve('/x/logs'))
    const ud = path.resolve('/ud')
    expect(resolveLogDir(undefined, { BAT_USER_DATA: ud })).toBe(path.join(ud, 'Logs'))
    expect(resolveLogDir(undefined, { APPDATA: 'C:\\R' }, 'win32', 'C:\\H')).toBe(path.join('C:\\R', 'BetterAgentTerminal', 'Logs'))
    expect(resolveLogDir(undefined, {}, 'darwin', '/Users/tester')).toBe(path.join('/Users/tester', 'Library', 'Application Support', 'BetterAgentTerminal', 'Logs'))
  })
})

describe('rendering and masking', () => {
  it('masks keys and the home directory in samples and top messages', () => {
    const stats = newStats()
    const line = `[2026-12-20T08:00:00.000Z] [ERROR] failed reading C:\\Users\\demo\\x with ${FAKE_KEY}`
    countLine(stats, line, Date.parse('2026-12-20T08:00:00.000Z'), 'debug-1.log')
    const text = renderStats(stats, { sanitizeOpts: { home: 'C:\\Users\\demo' } })
    expect(text).toContain('| ERROR 等級 | 1 | 2026-12-20 08:00:00Z | 2026-12-20 08:00:00Z |')
    expect(text).toContain('每日：12-20 1')
    expect(text).not.toContain('TESTONLY')
    expect(text).toContain(`${HOME_PLACEHOLDER}\\x`)
  })
})

describe('end to end', () => {
  it('sends only statistics and samples, inside the window, and appends the local table', async () => {
    const repo = track(initRepo())
    const logs = track(tempDir())
    write(
      logs,
      'debug-20261219-100000.log',
      [
        '[2026-12-10T00:00:00.000Z] [ERROR] old error before the window',
        '[2026-12-19T10:00:00.000Z] [ERROR] boom in C:\\Users\\demo\\proj',
        '  continuation of boom',
        '[2026-12-19T10:00:01.000Z] [LOG] [main-stall] 900ms',
        `[2026-12-19T10:00:02.000Z] [LOG] token ${FAKE_KEY}`,
        ...Array.from({ length: 50 }, (_, i) => `[2026-12-19T10:01:${String(i).padStart(2, '0')}.000Z] [LOG] ordinary line ${i} UNIQUE-ORDINARY`),
      ].join('\n'),
    )
    write(logs, 'bat-scripts.log', '{"ts":"2026-12-19T11:00:00.000Z","script":"bat-terminal","event":"exit","code":1,"reason":"ask-invalid-input"}\n')
    write(logs, 'unrelated.txt', 'x')
    const log = path.join(track(tempDir()), 'calls.jsonl')
    const io = capture()
    const code = await main(['logs', '--repo', repo, '--log-dir', logs, '--since', '2026-12-15'], {
      env: fakeEnv({ log }),
      out: io.out,
      err: io.err,
      sanitizeOpts: { home: 'C:\\Users\\demo' },
    })
    expect(io.stderr()).toBe('')
    expect(code).toBe(EXIT.OK)
    const call = readCalls(log)[0]
    const sent = call.stdinHead + call.stdinTail
    expect(sent).toContain('| ERROR 等級 | 1 |')
    expect(sent).toContain('| [main-stall] | 1 |')
    expect(sent).toContain('| ask-invalid-input / INVALID_INPUT | 1 |')
    expect(sent).not.toContain('old error before the window')
    expect(sent).not.toContain('UNIQUE-ORDINARY')
    expect(sent).not.toContain('TESTONLY')
    expect(sent).not.toContain('Users\\demo')
    const files = outputs(path.join(repo, '.api-prep'))
    expect(files[0]).toMatch(/-logs\.md$/)
    const md = await import('node:fs').then((fs) => fs.readFileSync(path.join(repo, '.api-prep', files[0]), 'utf8'))
    expect(md).toContain('## 附錄：本機統計（未經模型）')
  })

  it('reports a missing log directory', async () => {
    const repo = track(initRepo())
    const io = capture()
    const code = await main(['logs', '--repo', repo, '--log-dir', path.join(repo, 'nope'), '--dry-run'], { env: {}, out: io.out, err: io.err })
    expect(code).toBe(EXIT.ERROR)
    expect(io.stderr()).toContain('讀不到日誌目錄')
  })
})

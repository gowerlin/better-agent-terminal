// T1126 / BUG-279: scripts/bat-hook.mjs `ask-user-question` also sends the AskUserQuestion menu's question numbers —
// only each question's `header`, only when it is a CT number (`U-n` / `XX-U-n`, sent short), with the question count.
// The question text, the options and any other header are never sent or logged. The T0590 rules are unchanged:
// exit 0, nothing on stdout (the whole script is run as claude runs it).
import { describe, expect, it } from 'vitest'
import { spawnSync } from 'child_process'
import { mkdtempSync, readFileSync, rmSync, existsSync } from 'fs'
import { tmpdir } from 'os'
import path from 'path'
import { fileURLToPath } from 'url'
import { askMenuIds, hookReport, MENU_HEADER_PATTERN, reportHook } from '../bat-hook.mjs'

const HOOK = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'bat-hook.mjs')
const SECRET_QUESTION = '要不要把機密文字送出去？'
const SECRET_OPTION = '選項說明-不得外送'
const input = (headers) => ({
  hook_event_name: 'PreToolUse',
  tool_name: 'AskUserQuestion',
  tool_input: {
    questions: headers.map(header => ({
      question: SECRET_QUESTION,
      header,
      multiSelect: false,
      options: [{ label: 'A', description: SECRET_OPTION }, { label: 'B', description: SECRET_OPTION }],
    })),
  },
})
const conn = () => {
  const calls = []
  return { calls, close() {}, async invoke(channel, args) { calls.push([channel, args]); return { ok: true, result: { ok: true, result: 'blocked' } } } }
}

describe('askMenuIds / hookReport', () => {
  it('a CT number (with or without the project prefix) → short U-n; any other header is left out', () => {
    expect(MENU_HEADER_PATTERN.exec('U-10')?.[1]).toBe('U-10')
    expect(MENU_HEADER_PATTERN.exec('XX-U-48')?.[1]).toBe('U-48')
    expect(MENU_HEADER_PATTERN.exec('ABCD-U-1')?.[1]).toBe('U-1')
    for (const other of ['Library', 'u-10', 'U-', 'U-10 ', 'A-3', 'X-U-1', 'ABCDE-U-1', 'U-10a']) expect(MENU_HEADER_PATTERN.test(other)).toBe(false)
    expect(askMenuIds(input(['U-10'])['tool_input'])).toEqual({ menuIds: ['U-10'], menuQuestions: 1 })
    expect(askMenuIds(input(['XX-U-61', 'Library', 'U-62', 'U-62'])['tool_input'])).toEqual({ menuIds: ['U-61', 'U-62'], menuQuestions: 4 })
    expect(askMenuIds({ questions: [] })).toBeNull()
    expect(askMenuIds({ questions: new Array(5).fill({ header: 'U-1' }) })).toBeNull()
    expect(askMenuIds(undefined)).toBeNull()
    expect(askMenuIds({ questions: [{ header: 42 }, null, { header: 'x'.repeat(40) }] })).toEqual({ menuIds: [], menuQuestions: 3 })
  })

  it('hookReport: the numbers only — never the question, the options or another header; no number → the event alone', () => {
    const report = hookReport('ask-user-question', input(['XX-U-209']))
    expect(report).toEqual({ event: 'ask-user-question', menuIds: ['U-209'], menuQuestions: 1 })
    expect(JSON.stringify(report)).not.toContain(SECRET_QUESTION)
    expect(JSON.stringify(report)).not.toContain(SECRET_OPTION)
    expect(hookReport('ask-user-question', input(['Library']))).toEqual({ event: 'ask-user-question' })
    expect(hookReport('ask-user-question', { hook_event_name: 'PreToolUse', tool_name: 'AskUserQuestion' })).toEqual({ event: 'ask-user-question' })
    expect(hookReport('ask-user-question', { hook_event_name: 'PreToolUse', tool_name: 'Bash', tool_input: { questions: [{ header: 'U-1' }] } })).toBeNull()
    // another event never reads tool_input
    expect(hookReport('ask-user-question-done', { hook_event_name: 'PostToolUse', tool_name: 'AskUserQuestion', tool_input: { questions: [{ header: 'U-1' }] } })).toEqual({ event: 'ask-user-question-done' })
  })

  it('reportHook sends them in the report; nothing else of the menu', async () => {
    const c = conn()
    const outcome = await reportHook('ask-user-question', input(['U-10']), { env: { BAT_REMOTE_PORT: '1', BAT_REMOTE_TOKEN: 'batcap.x' }, connection: c })
    expect(c.calls).toEqual([['terminal:report-hook', [{ event: 'ask-user-question', menuIds: ['U-10'], menuQuestions: 1 }]]])
    expect(outcome).toMatchObject({ result: 'blocked', menuIds: ['U-10'], menuQuestions: 1 })
  })
})

describe('the whole script, as claude runs it', () => {
  it('exit 0, nothing on stdout; the log has the numbers and the count, never the question / options', () => {
    const dir = mkdtempSync(path.join(tmpdir(), 'bat-hook-t1126-'))
    try {
      const child = spawnSync(process.execPath, [HOOK, 'ask-user-question'], {
        input: JSON.stringify(input(['XX-U-59', 'Library'])),
        encoding: 'utf8',
        timeout: 30_000,
        // a closed port: the report fails silently
        env: { ...process.env, BAT_REMOTE_PORT: '1', BAT_REMOTE_TOKEN: 'batcap.x', BAT_HELPER_LOG_DIR: dir, BAT_USER_DATA: dir, BAT_TERMINAL_ID: 'test-tab' },
      })
      expect(child.status).toBe(0)
      expect(child.stdout).toBe('')
      const logFile = path.join(dir, 'bat-scripts.log')
      expect(existsSync(logFile)).toBe(true)
      const log = readFileSync(logFile, 'utf8')
      expect(log).toContain('"menuIds":"U-59"')
      expect(log).toContain('"menuQuestions":2')
      expect(log).not.toContain(SECRET_QUESTION)
      expect(log).not.toContain(SECRET_OPTION)
      expect(log).not.toContain('Library')
    } finally {
      rmSync(dir, { recursive: true, force: true })
    }
  })
})

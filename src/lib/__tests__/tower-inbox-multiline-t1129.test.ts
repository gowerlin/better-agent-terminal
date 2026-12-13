/**
 * T1129 (U-217：A): the「送出勾選」message — several answer lines joined with `\n`. `checkInboxAnswerMessage` checks
 * every line with the one-line check (`checkInboxAnswer`, unchanged), plus a line and a total limit; the ids / log
 * helpers cover every line; `displayInboxLine` shows the T1073 prefix in the confirmation only.
 */
import { describe, expect, it } from 'vitest'
import {
  INBOX_ANSWER_MAX_CHARS,
  INBOX_ANSWER_MAX_LINES,
  INBOX_MULTI_ANSWER_MAX_CHARS,
  checkInboxAnswer,
  checkInboxAnswerMessage,
  displayInboxLine,
  inboxAnswerIds,
  inboxAnswerLines,
  inboxAnswerLogIds,
} from '../tower-inbox'

describe('checkInboxAnswerMessage', () => {
  it('one line (no \\n): exactly checkInboxAnswer', () => {
    const samples: unknown[] = [
      3, '', 'U-3：B', 'U-3：', 'hello', 'U-1、U-3：放棄', 'U-1、U-3：A', 'U-*：放棄', 'A-2：完成', 'A-2：失敗 太慢',
      `U-3：${'x'.repeat(INBOX_ANSWER_MAX_CHARS)}`, 'U-3：B\r', 'U-3：B\rU-4：C',
    ]
    for (const sample of samples) expect(checkInboxAnswerMessage(sample)).toBe(checkInboxAnswer(sample))
  })

  it('checkInboxAnswer itself still refuses any line break (unchanged)', () => {
    expect(checkInboxAnswer('U-1：A\nU-2：B')).toBe('multiline')
  })

  it('several lines: ok when every line passes the one-line check (answers, 放棄 / 略過 batch lines, A-n)', () => {
    expect(checkInboxAnswerMessage('U-1：A\nU-2：B')).toBe('ok')
    expect(checkInboxAnswerMessage('U-1：A、C\nU-2：自由回答\nA-3：完成\nA-4：失敗 沒有權限')).toBe('ok')
    expect(checkInboxAnswerMessage('U-1、U-3：放棄 不需要\nA-2、A-5：略過')).toBe('ok')
  })

  it('a failing line gives its code; \\r and empty lines are `multiline`', () => {
    expect(checkInboxAnswerMessage('U-1：A\nhello')).toBe('bad-prefix')
    expect(checkInboxAnswerMessage('U-1：A\nU-2：')).toBe('bad-prefix')
    expect(checkInboxAnswerMessage('U-1：A\nU-1、U-2：A')).toBe('bad-batch')
    expect(checkInboxAnswerMessage(`U-1：A\nU-2：${'x'.repeat(INBOX_ANSWER_MAX_CHARS)}`)).toBe('too-long')
    expect(checkInboxAnswerMessage('U-1：A\r\nU-2：B')).toBe('multiline')
    expect(checkInboxAnswerMessage('U-1：A\n')).toBe('multiline')
    expect(checkInboxAnswerMessage('U-1：A\n\nU-2：B')).toBe('multiline')
  })

  it('limits: at most INBOX_ANSWER_MAX_LINES lines and INBOX_MULTI_ANSWER_MAX_CHARS characters', () => {
    const lines = (n: number) => Array.from({ length: n }, (_, i) => `U-${i + 1}：A`).join('\n')
    expect(INBOX_ANSWER_MAX_LINES).toBe(20)
    expect(INBOX_MULTI_ANSWER_MAX_CHARS).toBe(8_000)
    expect(checkInboxAnswerMessage(lines(20))).toBe('ok')
    expect(checkInboxAnswerMessage(lines(21))).toBe('too-many-lines')
    const long = Array.from({ length: 9 }, (_, i) => `U-${i + 1}：${'x'.repeat(INBOX_ANSWER_MAX_CHARS - 10)}`).join('\n')
    expect(long.length).toBeGreaterThan(INBOX_MULTI_ANSWER_MAX_CHARS)
    expect(checkInboxAnswerMessage(long)).toBe('too-long')
  })
})

describe('ids, lines and log fragments', () => {
  it('one line: as before', () => {
    expect(inboxAnswerIds('U-3：B')).toEqual(['U-3'])
    expect(inboxAnswerIds('U-1、U-3：放棄')).toEqual(['U-1', 'U-3'])
    expect(inboxAnswerLogIds('U-3：B')).toBe('id=U-3')
    expect(inboxAnswerLogIds('U-1、U-3：放棄')).toBe('id=U-1 ids=2')
    expect(inboxAnswerLogIds('hello')).toBe('id=?')
    expect(inboxAnswerLines('U-3：B')).toEqual(['U-3：B'])
  })

  it('several lines: every line\'s ids, in order, each once; the log adds `lines=<n>` and never the text', () => {
    const text = 'U-2：A\nA-4：完成\nU-1、U-2：放棄'
    expect(inboxAnswerIds(text)).toEqual(['U-2', 'A-4', 'U-1'])
    expect(inboxAnswerLines(text)).toEqual(['U-2：A', 'A-4：完成', 'U-1、U-2：放棄'])
    const log = inboxAnswerLogIds(text)
    expect(log).toBe('id=U-2 ids=3 lines=3')
    expect(log).not.toContain('完成')
  })
})

describe('displayInboxLine (T1073: only what is shown)', () => {
  it('the leading id(s) get the prefix; the rest of the line is left as is', () => {
    expect(displayInboxLine('U-48：A', 'BG')).toBe('BG-U-48：A')
    expect(displayInboxLine('A-3：失敗 U-2 沒過', 'BG')).toBe('BG-A-3：失敗 U-2 沒過')
    expect(displayInboxLine('U-1、U-3：放棄', 'BG')).toBe('BG-U-1、BG-U-3：放棄')
    expect(displayInboxLine('U-48：A', undefined)).toBe('U-48：A')
    expect(displayInboxLine('hello', 'BG')).toBe('hello')
  })
})

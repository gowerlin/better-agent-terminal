// T1147 (PLAN-078 W0): the thumbnail preview masks secrets (redactTerminalSecrets) on the preview
// already cut to its limits; the last line only once it is complete.
import { describe, expect, it } from 'vitest'
import {
  PREVIEW_LINE_MAX_CHARS,
  PREVIEW_MAX_CHARS,
  appendPreviewInput,
  outputPreview,
  textPreview,
} from '../thumbnail-preview'

// Built at run time (PLAN-078 principle 5): no key-looking string sits in the source.
const PREFIX = ['sk', 'ant', ''].join('-')
const run = (n: number, seed = 'Qz7_x') => seed.repeat(Math.ceil(n / seed.length)).slice(0, n)
const FULL_KEY = PREFIX + 'api03-' + run(80)
const TAIL_20 = run(20, 'Mn4-k')

/** TerminalThumbnail's flush: the previous preview plus the new output (scheduleBatchedPreviewUpdate). */
function flushes(chunks: readonly string[]): string[] {
  const out: string[] = []
  let preview = ''
  for (const chunk of chunks) {
    preview = outputPreview(appendPreviewInput(preview, chunk))
    out.push(preview)
  }
  return out
}

describe('thumbnail preview: secrets masked', () => {
  it('masks a key on a complete line and keeps the prompt line after it', () => {
    const p = outputPreview(`$ echo $ANTHROPIC_API_KEY\r\n${FULL_KEY}\r\n$ `)
    expect(p).toBe('$ echo $ANTHROPIC_API_KEY\n[REDACTED:sk]\n$ ')
  })

  it('masks the shortened key of the claude prompt drawn with colours and a box', () => {
    const raw = [
      '\x1b[2J\x1b[H',
      '\x1b[38;5;174m╭──────────────────────────────╮\x1b[39m\r\n',
      '│ Detected a custom API key in your environment │\r\n',
      `│ \x1b[1mANTHROPIC_API_KEY\x1b[22m: ${PREFIX}...${TAIL_20} │\r\n`,
      '│ Do you want to use this API key? │\r\n',
      '│ \x1b[36m❯ 1. Yes\x1b[39m │\r\n',
      '│   2. No (recommended) │\r\n',
      '╰──────────────────────────────╯',
    ].join('')
    const p = outputPreview(raw)
    expect(p).not.toContain(TAIL_20)
    expect(p).toContain('[REDACTED:sk]')
    expect(p).toContain('Do you want to use this API key?')
  })

  it('keeps an unfinished last line until it is complete, then masks all of it', () => {
    // a NAME=value cut by the flush, then the rest of it with the next flush
    const [first, second] = flushes(['PS> $env:GH_TOKEN\r\nGH_TOKEN=ab', 'cd1234efgh\r\nPS> '])
    expect(first).toBe('PS> $env:GH_TOKEN\nGH_TOKEN=ab')
    expect(second).toBe('PS> $env:GH_TOKEN\nGH_TOKEN=[REDACTED:secret-env]\nPS> ')
    expect(second).not.toContain('cd1234')
  })

  it('masks a shortened key written over several flushes', () => {
    const previews = flushes([`│ ${PREFIX}`, '...', `${TAIL_20.slice(0, 9)}`, `${TAIL_20.slice(9)} │\r\n│ next │`])
    const last = previews[previews.length - 1]
    // stripAnsi drops the box drawing characters (T0667)
    expect(last).toBe(' [REDACTED:sk] \n next ')
    expect(last).not.toContain(TAIL_20.slice(9))
  })

  it('masks Claude agent text', () => {
    expect(textPreview(`Your key is ${FULL_KEY}\nDone.`)).toBe('Your key is [REDACTED:sk]\nDone.')
    // streamed: the previous preview plus the next text
    const first = textPreview('token: Bearer abcd')
    expect(first).toBe('token: Bearer abcd')
    expect(textPreview(first + 'efgh12345\nok')).toBe('token: Bearer [REDACTED:bearer]\nok')
  })

  it('keeps the preview limits when a placeholder is longer than the value it replaces', () => {
    const line = 'y'.repeat(PREVIEW_LINE_MAX_CHARS - 11) + ' A_TOKEN=bc'
    expect(line.length).toBe(PREVIEW_LINE_MAX_CHARS)
    const p = outputPreview(Array.from({ length: 10 }, () => line).join('\r\n') + '\r\n$ ')
    expect(p.length).toBeLessThanOrEqual(PREVIEW_MAX_CHARS)
    for (const l of p.split('\n')) expect(l.length).toBeLessThanOrEqual(PREVIEW_LINE_MAX_CHARS)
    // the placeholder is cut with the line, never the value it replaced
    expect(p).toContain(' A_TOKEN=[R')
    expect(p).not.toContain('=bc')
  })

  it('returns the same text when nothing is masked', () => {
    const raw = 'PS C:\\work> npm test\r\n  ✓ 12 passed\r\ncommit 0123456789abcdef\r\nPS C:\\work> '
    expect(outputPreview(raw)).toBe('PS C:\\work> npm test\n  ✓ 12 passed\ncommit 0123456789abcdef\nPS C:\\work> ')
  })
})

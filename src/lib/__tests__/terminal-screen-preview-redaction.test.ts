/**
 * T1150 (PLAN-078): the screen preview of agy tabs (T1013 / T1017) goes through the same masking as
 * outputPreview / textPreview (T1147): `redactTerminalSecrets` on the rows it picks. Which rows are picked,
 * and the preview when there is nothing to mask, are unchanged. Real xterm instances, like
 * terminal-screen-preview.test.ts: run this file when upgrading xterm.
 *
 * Fake keys are put together at run time (PLAN-078 principle 5: no key-shaped literal in the repo).
 */
import { describe, expect, test } from 'vitest'
import { Terminal } from '@xterm/xterm'
import { PREVIEW_LINE_MAX_CHARS, capPreviewLine } from '../thumbnail-preview'
import { registerTerminalScreen, refreshScreenPreview, screenPreview } from '../terminal-screen-preview'

const SK = ['sk', 'ant', 'api03'].join('-')
/** A full fake key: prefix plus 95 key characters. */
const FULL_KEY = `${SK}-${'Ab3_'.repeat(23)}xyz`
/** The interactive claude prompt's shortened form: prefix, `...`, the last 20. */
const SHORT_KEY = `${SK}...${'Zq7-'.repeat(5)}`
const SHORT_KEY_ELLIPSIS = `${SK}…${'Wv5x'.repeat(2)}`

function xterm(cols: number, rows: number): Terminal {
  return new Terminal({ allowProposedApi: true, cols, rows })
}
const written = (terminal: Terminal, data: string) => new Promise<void>(resolve => terminal.write(data, resolve))
const lines = (preview: string) => preview.split('\n')

/** The preview without masking (T1013): the last 8 non-blank rows, each capped. */
function unmasked(rows: string[]): string {
  return rows.filter(r => r.trim() !== '').slice(-8).map(capPreviewLine).join('\n')
}

/** A stand-in buffer (only the shape screenPreview reads). */
function fakeScreen(rows: string[]) {
  return {
    rows: rows.length,
    buffer: { active: { viewportY: 0, getLine: (y: number) => ({ translateToString: () => rows[y] ?? '' }) } },
  }
}

describe('agy screen preview: secrets masked', () => {
  test('a shortened key (prefix...tail, also …) and a full key are masked; other rows unchanged', async () => {
    const terminal = xterm(200, 12)
    await written(terminal, [
      'Detected a custom API key in your environment',
      `ANTHROPIC_API_KEY: ${SHORT_KEY}`,
      `key ${SHORT_KEY_ELLIPSIS} in use`,
      `echo ${FULL_KEY}`,
      '  ok',
    ].join('\r\n'))
    const preview = screenPreview(terminal)
    expect(lines(preview)).toEqual([
      'Detected a custom API key in your environment',
      'ANTHROPIC_API_KEY: [REDACTED:sk]',
      'key [REDACTED:sk] in use',
      'echo [REDACTED:sk]',
      '  ok',
    ])
    expect(preview).not.toContain(SK)
    terminal.dispose()
  })

  test('the bottom row is masked too (the screen is read afresh, nothing is appended)', async () => {
    const terminal = xterm(160, 6)
    await written(terminal, `one\r\ntwo\r\n${FULL_KEY}`)
    expect(screenPreview(terminal)).toBe('one\ntwo\n[REDACTED:sk]')
    terminal.dispose()
  })

  test('masked before the cap: a key that starts just before the cap leaves no prefix behind', async () => {
    const terminal = xterm(400, 4)
    const row = `${'x'.repeat(240)} ${FULL_KEY}`
    await written(terminal, row)
    // without masking, the capped row would end in the first 15 characters of the key
    expect(capPreviewLine(row)).toContain(SK)
    const preview = screenPreview(terminal)
    expect(preview).toBe(`${'x'.repeat(240)} [REDACTED:sk]`)
    expect(preview.length).toBeLessThanOrEqual(PREVIEW_LINE_MAX_CHARS)
    terminal.dispose()
  })

  test('a placeholder longer than what it replaced is capped again', () => {
    // `sk-ab` ends the text, so the end-of-text rule masks it; the placeholder is longer than `sk-ab`
    const row = `${'y'.repeat(250)} sk-ab`
    expect(row.length).toBe(PREVIEW_LINE_MAX_CHARS)
    const preview = screenPreview(fakeScreen([row]))
    expect(preview).toBe(`${'y'.repeat(250)} [REDACTED:sk]`.slice(0, PREVIEW_LINE_MAX_CHARS))
  })

  test('nothing to mask: exactly the T1013 preview (same rows, same caps, no placeholder)', async () => {
    const rows = [
      ' 👤 demo.usr  Gemini 4 Neon  0% (1M)',
      '',
      'tasks: 3 (sk-?)  ask- risk-free',
      'z'.repeat(300),
      ...Array.from({ length: 9 }, (_, i) => `row ${i}`),
    ]
    expect(screenPreview(fakeScreen(rows))).toBe(unmasked(rows))
    const terminal = xterm(120, 8)
    await written(terminal, 'plain\r\n  Generating...\r\n  ok')
    expect(screenPreview(terminal)).toBe('plain\n  Generating...\n  ok')
    terminal.dispose()
  })

  test('only the picked rows are read: a key above the last 8 non-blank rows is not in the preview at all', () => {
    const rows = [FULL_KEY, ...Array.from({ length: 8 }, (_, i) => `r${i}`)]
    expect(screenPreview(fakeScreen(rows))).toBe(unmasked(rows))
  })

  test('refreshScreenPreview hands the masked preview to the thumbnail', async () => {
    const terminal = xterm(160, 4)
    await written(terminal, `token ${FULL_KEY}`)
    const unregister = registerTerminalScreen('t1150-agy', terminal)
    const seen: string[] = []
    expect(refreshScreenPreview('t1150-agy', 'antigravity-cli', p => seen.push(p))).toBe(true)
    expect(seen).toEqual(['token [REDACTED:sk]'])
    unregister()
    terminal.dispose()
  })

  test('known limitation: a key xterm wrapped onto the next row is matched row by row', async () => {
    const terminal = xterm(40, 6)
    await written(terminal, `key ${FULL_KEY}`)
    const preview = lines(screenPreview(terminal))
    // first row: prefix + enough characters → masked; continued rows carry no prefix and show
    expect(preview[0]).toBe('key [REDACTED:sk]')
    expect(preview.join('\n')).not.toContain(SK)
    expect(preview.length).toBeGreaterThan(1)
    expect(preview.slice(1).join('')).toBe(FULL_KEY.slice(36))
    terminal.dispose()
  })
})

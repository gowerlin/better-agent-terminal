// T1147 (PLAN-078 W0): the shortened key the interactive claude prompt shows — key prefix, `...`,
// then the last 20 characters (T1146 M5 / M6) — is masked like a whole key.
import { describe, expect, it } from 'vitest'
import { redactTerminalSecrets } from '../terminal-output-redaction'

// Built at run time (PLAN-078 principle 5): no key-looking string sits in the source.
const PREFIX = ['sk', 'ant', ''].join('-')
const tail = (n: number, seed = 'Qz7_x') => seed.repeat(Math.ceil(n / seed.length)).slice(0, n)
const TAIL_20 = tail(20)

/** The prompt's layout: a bordered box, the env name, the shortened key, the Yes / No choices. */
function claudeKeyPrompt(shown: string): string {
  return [
    '╭────────────────────────────────────────────────────╮',
    '│ Detected a custom API key in your environment      │',
    '│                                                    │',
    `│ ANTHROPIC_API_KEY: ${shown}       │`,
    '│                                                    │',
    '│ Do you want to use this API key?                   │',
    '│                                                    │',
    '│ ❯ 1. Yes                                           │',
    '│   2. No (recommended)                              │',
    '╰────────────────────────────────────────────────────╯',
  ].join('\n')
}

describe('redactTerminalSecrets: shortened key (prefix ... last characters)', () => {
  it('masks the key line of the claude prompt and leaves the rest of the box', () => {
    const shown = `${PREFIX}...${TAIL_20}`
    const r = redactTerminalSecrets(claudeKeyPrompt(shown))
    expect(r.count).toBe(1)
    expect(r.text).toBe(claudeKeyPrompt('[REDACTED:sk]'))
    expect(r.text).not.toContain(TAIL_20)
  })

  it('masks the shortened key without an env-name label in front (not a NAME=value line)', () => {
    // e.g. the label on its own line, or the thumbnail / a read where the label was cut off
    const text = `│ ANTHROPIC_API_KEY                │\n│ ${PREFIX}...${TAIL_20}        │\n`
    const r = redactTerminalSecrets(text)
    expect(r.text).toBe('│ ANTHROPIC_API_KEY                │\n│ [REDACTED:sk]        │\n')
    expect(r.count).toBe(1)
  })

  it('masks the unicode ellipsis form', () => {
    const r = redactTerminalSecrets(`ANTHROPIC_API_KEY: ${PREFIX}…${TAIL_20}\n`)
    expect(r.text).toBe('ANTHROPIC_API_KEY: [REDACTED:sk]\n')
    expect(r.count).toBe(1)
  })

  it('masks tails of other lengths, not only 20', () => {
    for (const n of [4, 8, 16, 24, 32, 40]) {
      const r = redactTerminalSecrets(`key ${PREFIX}...${tail(n)} ok`)
      expect(r.text, `tail ${n}`).toBe('key [REDACTED:sk] ok')
      expect(r.count, `tail ${n}`).toBe(1)
    }
    // other prefixes after `sk-` (a longer key prefix, a bare `sk-`)
    expect(redactTerminalSecrets(`${PREFIX}api03-...${TAIL_20}`).text).toBe('[REDACTED:sk]')
    expect(redactTerminalSecrets(`sk-...${TAIL_20} x`).text).toBe('[REDACTED:sk] x')
  })

  it('masks a shortened key cut off at the end of the text', () => {
    expect(redactTerminalSecrets(`ANTHROPIC_API_KEY: ${PREFIX}...${tail(7)}`).text).toBe('ANTHROPIC_API_KEY: [REDACTED:sk]')
    expect(redactTerminalSecrets(`ANTHROPIC_API_KEY: ${PREFIX}...`).text).toBe('ANTHROPIC_API_KEY: [REDACTED:sk]')
    expect(redactTerminalSecrets(`ANTHROPIC_API_KEY: ${PREFIX}..`).text).toBe('ANTHROPIC_API_KEY: [REDACTED:sk]')
    expect(redactTerminalSecrets(`ANTHROPIC_API_KEY: ${PREFIX}.`).text).toBe('ANTHROPIC_API_KEY: [REDACTED:sk]')
  })

  it('leaves text that is not a shortened key', () => {
    // a 3-character tail in the middle of the text, a word ending in `sk-`, dots in the middle
    for (const text of [`${PREFIX}...abc and more`, 'task-...done', 'see sk-.. later', 'disk-…full']) {
      expect(redactTerminalSecrets(text), text).toEqual({ text, count: 0 })
    }
  })

  it('does not change an already masked text', () => {
    const once = redactTerminalSecrets(claudeKeyPrompt(`${PREFIX}...${TAIL_20}`)).text
    expect(redactTerminalSecrets(once)).toEqual({ text: once, count: 0 })
  })
})

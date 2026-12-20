// @vitest-environment node
// T1159 — tools/api-prep masking: the JS copy must behave exactly like the app's one implementation
// (src/lib/terminal-output-redaction.ts), and home paths become <使用者資料夾>.

import { describe, expect, it } from 'vitest'

import { redactTerminalSecrets } from '../../../src/lib/terminal-output-redaction'
import { HOME_PLACEHOLDER, redactSecrets, replaceHomePaths, sanitize } from '../lib/redact.mjs'
import { FAKE_KEY } from './_helpers.mjs'

// Key-shaped samples are assembled at run time (no key-shaped literal in the source).
const j = (...p) => p.join('')
const SAMPLES = [
  'plain text, nothing to mask',
  `ANTHROPIC_API_KEY=${FAKE_KEY}`,
  `key ${j('sk-ant', '-api03-', 'abc')}...${'Z'.repeat(20)} shown`,
  `tail ${j('sk-', 'ant-', 'api03-', 'abcdef')}`,
  'Authorization: Bearer abcdefghijklmnop',
  `token ${j('batcap', '.', 'A'.repeat(30))} ok`,
  `gh ${j('ghp', '_', 'a'.repeat(30))} and ${j('github', '_pat_', 'B'.repeat(30))}`,
  `aws ${j('AKIA', 'ABCDEFGHIJKLMNOP')}`,
  'BAT_REMOTE_TOKEN=abc123 PASSWORD: "hunter2"',
  `-----BEGIN RSA PRIVATE KEY-----\nMIIE\n-----END RSA PRIVATE KEY-----\nafter`,
  `server ${'aB3'.repeat(14)}x end`,
  '{"ts":"2026-12-20T08:45:38.606Z","script":"bat-hook","error":null}',
]

describe('redactSecrets (copy of redactTerminalSecrets)', () => {
  it.each(SAMPLES.map((s, i) => [i, s]))('sample %i matches the TypeScript implementation', (_i, s) => {
    expect(redactSecrets(s)).toEqual(redactTerminalSecrets(s))
  })

  it('known secrets behave the same', () => {
    const known = ['knownsecretvalue-1234567890']
    const s = 'a knownsecretvalue-1234567890 b'
    expect(redactSecrets(s, known)).toEqual(redactTerminalSecrets(s, known))
  })

  it('masks the fake key completely', () => {
    const r = redactSecrets(`x ${FAKE_KEY} y`)
    expect(r.text).not.toContain('TESTONLY')
    expect(r.text).toContain('[REDACTED:sk]')
  })
})

describe('replaceHomePaths', () => {
  it('replaces Windows home in backslash, slash, JSON-escaped and Git Bash forms', () => {
    const home = 'C:\\Users\\demo'
    const text = [
      'C:\\Users\\demo\\AppData\\Roaming\\x.log',
      'c:/users/demo/project',
      '{"p":"C:\\\\Users\\\\demo\\\\a"}',
      '/c/Users/demo/b',
      'C:\\Users\\demo2\\other',
    ].join('\n')
    const r = replaceHomePaths(text, home)
    const lines = r.text.split('\n')
    expect(lines[0]).toBe(`${HOME_PLACEHOLDER}\\AppData\\Roaming\\x.log`)
    expect(lines[1]).toBe(`${HOME_PLACEHOLDER}/project`)
    expect(lines[2]).toBe(`{"p":"${HOME_PLACEHOLDER}\\\\a"}`)
    expect(lines[3]).toBe(`${HOME_PLACEHOLDER}/b`)
    expect(lines[4]).toBe('C:\\Users\\demo2\\other')
    expect(r.count).toBe(4)
  })

  it('replaces a POSIX home', () => {
    expect(replaceHomePaths('/Users/tester/x and /Users/tester', '/Users/tester').text).toBe(`${HOME_PLACEHOLDER}/x and ${HOME_PLACEHOLDER}`)
  })

  it('sanitize does both and counts', () => {
    const r = sanitize(`C:\\Users\\demo\\k ${FAKE_KEY}`, { home: 'C:\\Users\\demo' })
    expect(r.text).toBe(`${HOME_PLACEHOLDER}\\k [REDACTED:sk]`)
    expect(r.redactions).toBe(1)
    expect(r.homePaths).toBe(1)
  })
})

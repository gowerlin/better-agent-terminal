// @vitest-environment node
// T1159 — tools/api-prep shared pieces: arguments, estimates, frontmatter, glob, output files,
// claude arguments and the API key check.

import fs from 'node:fs'
import path from 'node:path'

import { afterEach, describe, expect, it } from 'vitest'

import {
  DEFAULT_STRONG_MODEL,
  EXIT,
  NO_KEY_MESSAGE,
  PrepError,
  buildPrompt,
  claudeArgs,
  commonOptions,
  estimateCost,
  estimateTokens,
  fileStamp,
  findRecordFile,
  frontmatterList,
  frontmatterScalar,
  parseArgs,
  priceFor,
  requireApiKey,
  resolveClaude,
  sectionText,
  splitFrontmatter,
  workOrderWithoutReport,
  writeOutput,
} from '../lib/common.mjs'
import { globFiles, globToRegExp } from '../lib/glob.mjs'
import { FAKE_KEY, WORKORDER_TEXT, rm, tempDir, write } from './_helpers.mjs'

const dirs = []
afterEach(() => {
  while (dirs.length) rm(dirs.pop())
})
const tmp = () => {
  const d = tempDir()
  dirs.push(d)
  return d
}

describe('parseArgs / commonOptions', () => {
  const spec = { values: new Set(['model', 'max-input-tokens', 'since']), flags: new Set(['dry-run']), multi: new Set(['path']) }

  it('parses values, flags, multi values and positionals', () => {
    const r = parseArgs(['T1', '--model', 'm', '--dry-run', '--since=2026-01-01', '--path', 'a', '--path', 'b'], spec)
    expect(r.positional).toEqual(['T1'])
    expect(r.opts).toEqual({ model: 'm', dryRun: true, since: '2026-01-01', path: ['a', 'b'] })
  })

  it('rejects unknown options and missing values', () => {
    expect(() => parseArgs(['--nope'], spec)).toThrow(PrepError)
    expect(() => parseArgs(['--model'], spec)).toThrow(/需要一個值/)
  })

  it('defaults and validates common options', () => {
    const c = commonOptions({}, { defaultModel: 'claude-sonnet-5-5' })
    expect(c).toMatchObject({ model: 'claude-sonnet-5-5', maxInputTokens: 150_000, maxBudgetUsd: 1, dryRun: false, allowSubscription: false })
    expect(commonOptions({ maxInputTokens: '20,000' }).maxInputTokens).toBe(20_000)
    expect(() => commonOptions({ model: 'a b' })).toThrow(/--model/)
    expect(() => commonOptions({ maxInputTokens: '0' })).toThrow(/--max-input-tokens/)
  })
})

describe('estimates', () => {
  it('estimates ASCII at ~1.8 chars/token and other characters at 2 tokens (T1163: errs high)', () => {
    expect(estimateTokens('a'.repeat(36))).toBe(20)
    expect(estimateTokens('a'.repeat(35))).toBe(20)
    expect(estimateTokens('中文字')).toBe(6)
    expect(estimateTokens('')).toBe(0)
  })

  it('prices the default models and Haiku long prompts', () => {
    expect(priceFor('claude-haiku-5-5', 1000)).toEqual({ input: 0.1, output: 0.5 })
    expect(priceFor('claude-haiku-5-5', 200_000)).toEqual({ input: 0.5, output: 2.5 })
    expect(priceFor('claude-sonnet-5-5')).toEqual({ input: 2, output: 10 })
    // T1172: the strong default is Sonnet 5.6; Opus 5.6 is priced too
    expect(DEFAULT_STRONG_MODEL).toBe('claude-sonnet-5-6')
    expect(priceFor(DEFAULT_STRONG_MODEL)).toEqual({ input: 2, output: 10 })
    expect(priceFor('claude-opus-5-6')).toEqual({ input: 4, output: 20 })
    expect(priceFor('unknown-model')).toBeNull()
    expect(estimateCost('claude-sonnet-5-5', 1_000_000, 100_000)).toBeCloseTo(3)
    expect(estimateCost('claude-sonnet-5-5', 1_000_000, 100_000, 0.5)).toBeCloseTo(1.5)
    expect(estimateCost('unknown', 1, 1)).toBeNull()
  })
})

describe('frontmatter and sections', () => {
  it('reads scalars and block / inline lists', () => {
    const { frontmatter, body } = splitFrontmatter(WORKORDER_TEXT)
    expect(frontmatterScalar(frontmatter, 'id')).toBe('T9001')
    expect(frontmatterScalar(frontmatter, 'title')).toBe('demo work order')
    expect(frontmatterList(frontmatter, 'affects_files')).toEqual(['src/feature.ts', 'src/new-file.ts', 'docs/**'])
    expect(frontmatterList('related: [A, "B"]', 'related')).toEqual(['A', 'B'])
    expect(body.startsWith('\n# T9001')).toBe(true)
  })

  it('drops the report section and extracts a ### section', () => {
    expect(workOrderWithoutReport(WORKORDER_TEXT)).not.toContain('SECRET REPORT TEXT')
    const text = '## 回報區\n\n### 結果摘要\n\nline 1\nline 2\n\n### 其他\nx'
    expect(sectionText(text, '### 結果摘要')).toBe('line 1\nline 2')
    expect(sectionText(text, '### 沒有')).toBe('')
  })

  it('finds a record in the hot area before the archive', () => {
    const root = tmp()
    write(root, '_ct-workorders/_archive/2026/T9001-old.md', 'old')
    write(root, '_ct-workorders/T9001-new.md', 'new')
    write(root, '_ct-workorders/T90011-other.md', 'other')
    expect(path.basename(findRecordFile(root, 'T9001'))).toBe('T9001-new.md')
    expect(findRecordFile(root, 'T9999')).toBeNull()
  })
})

describe('glob', () => {
  it('converts patterns', () => {
    expect(globToRegExp('docs/**').test('docs/a/b.md')).toBe(true)
    expect(globToRegExp('docs/**/*.md').test('docs/x.md')).toBe(true)
    expect(globToRegExp('docs/*.md').test('docs/a/b.md')).toBe(false)
    expect(globToRegExp('src/?.ts').test('src/a.ts')).toBe(true)
  })

  it('walks a tree, skipping node_modules', () => {
    const root = tmp()
    write(root, 'docs/a.md', '')
    write(root, 'docs/sub/b.md', '')
    write(root, 'docs/sub/c.txt', '')
    write(root, 'docs/node_modules/x.md', '')
    expect(globFiles(root, 'docs/**/*.md')).toEqual(['docs/a.md', 'docs/sub/b.md'])
    expect(globFiles(root, 'docs')).toEqual(['docs/a.md', 'docs/sub/b.md', 'docs/sub/c.txt'])
    expect(globFiles(root, 'docs/a.md')).toEqual(['docs/a.md'])
    expect(globFiles(root, 'missing/**')).toEqual([])
  })
})

describe('output files', () => {
  it('writes <stamp>-<slug>.md and .meta.json without overwriting', () => {
    const dir = tmp()
    const now = new Date(2026, 11, 20, 9, 5, 7)
    expect(fileStamp(now)).toBe('20261220-090507')
    const a = writeOutput(dir, 'workorder T1', '# x', { a: 1 }, now)
    const b = writeOutput(dir, 'workorder T1', '# y', { a: 2 }, now)
    expect(path.basename(a.mdPath)).toBe('20261220-090507-workorder-T1.md')
    expect(path.basename(a.metaPath)).toBe('20261220-090507-workorder-T1.meta.json')
    expect(path.basename(b.mdPath)).toBe('20261220-090507-workorder-T1-2.md')
    expect(JSON.parse(fs.readFileSync(b.metaPath, 'utf8'))).toEqual({ a: 2 })
  })
})

describe('prompt', () => {
  it('wraps instructions and materials, masking secrets and home paths', () => {
    const r = buildPrompt(
      { instructions: 'do it', materials: [{ label: 'log', text: `C:\\Users\\demo\\x ${FAKE_KEY}`, source: { kind: 'test' } }] },
      { home: 'C:\\Users\\demo' },
    )
    expect(r.prompt).toContain('<instructions>\ndo it\n</instructions>')
    expect(r.prompt).toContain('<material label="log">')
    expect(r.prompt).not.toContain('TESTONLY')
    expect(r.prompt).not.toContain('Users\\demo')
    expect(r.redactions).toBe(1)
    expect(r.homePaths).toBe(1)
    expect(r.sources[0]).toMatchObject({ kind: 'test', label: 'log' })
  })
})

describe('claude arguments and the key check', () => {
  it('uses stream-json, no tools, --bare and a budget; no --bare with --allow-subscription', () => {
    const a = claudeArgs({ model: 'claude-haiku-5-5', systemPromptFile: 'sp.txt', maxBudgetUsd: 1, allowSubscription: false })
    expect(a.slice(0, 4)).toEqual(['-p', '--output-format', 'stream-json', '--verbose'])
    expect(a).toContain('--bare')
    expect(a.slice(-2)).toEqual(['--tools', ''])
    expect(a[a.indexOf('--model') + 1]).toBe('claude-haiku-5-5')
    expect(a[a.indexOf('--max-budget-usd') + 1]).toBe('1')
    expect(a.join(' ')).not.toMatch(/sk-/)
    expect(claudeArgs({ model: 'm', systemPromptFile: 's', maxBudgetUsd: 1, allowSubscription: true })).not.toContain('--bare')
  })

  it('stops without ANTHROPIC_API_KEY unless --allow-subscription', () => {
    expect(() => requireApiKey(false, {})).toThrow(NO_KEY_MESSAGE)
    try {
      requireApiKey(false, { ANTHROPIC_API_KEY: '  ' })
    } catch (e) {
      expect(e.code).toBe(EXIT.NO_API_KEY)
    }
    expect(() => requireApiKey(true, {})).not.toThrow()
    expect(() => requireApiKey(false, { ANTHROPIC_API_KEY: FAKE_KEY })).not.toThrow()
  })

  it('resolves an explicit claude, a JS fake, and PATH', () => {
    expect(resolveClaude('/x/claude')).toEqual({ file: '/x/claude', prefixArgs: [] })
    expect(resolveClaude(undefined, { API_PREP_CLAUDE: 'fake.mjs' }).file).toBe(process.execPath)
    const dir = tmp()
    const name = process.platform === 'win32' ? 'claude.exe' : 'claude'
    write(dir, name, '')
    expect(resolveClaude(undefined, { PATH: dir }).file).toBe(path.join(dir, name))
    expect(() => resolveClaude(undefined, { PATH: tmp() })).toThrow(/找不到 claude/)
  })

  it('refuses an npm claude.cmd on Windows with a hint', () => {
    const dir = tmp()
    write(dir, 'claude.cmd', '')
    expect(() => resolveClaude(undefined, { PATH: dir }, 'win32')).toThrow(/claude\.cmd/)
  })
})

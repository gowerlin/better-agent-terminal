// T1142: a Markdown code block in a language highlight.js does not know is shown as escaped plain text
// without the `console.error` highlight.js writes before throwing (preload logs it as `[ERROR]`).
// Registered languages are still colored. PathLinker.tsx registers the languages (imported here for that).
import { afterEach, describe, expect, it, vi } from 'vitest'
import { render } from '@testing-library/react'
import hljs from 'highlight.js/lib/core'

vi.mock('mermaid', () => ({ default: { initialize: vi.fn(), run: vi.fn() } }))

import '../PathLinker'
import { MarkdownPreview, highlightCodeBlock } from '../FileTreeMarkdown'

const CODE = 'if (a < b && c > d) { echo "x" }'
const ESCAPED = 'if (a &lt; b &amp;&amp; c &gt; d) { echo "x" }'

afterEach(() => {
  vi.restoreAllMocks()
})

describe('T1142: unknown code block languages', () => {
  it.each(['foo', 'text', 'plaintext', 'TEXT'])('%s: escaped plain text, no console.error, no hljs.highlight', lang => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {})
    const highlight = vi.spyOn(hljs, 'highlight')
    expect(highlightCodeBlock(CODE, lang)).toBe(ESCAPED)
    expect(error).not.toHaveBeenCalled()
    expect(highlight).not.toHaveBeenCalled()
  })

  it('the rendered preview has the escaped text and the language class, no console.error', () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {})
    const { container } = render(<MarkdownPreview content={'```foo\n' + CODE + '\n```'} />)
    const code = container.querySelector('pre > code')!
    expect(code.className).toBe('hljs language-foo')
    expect(code.textContent).toBe(CODE)
    expect(code.querySelector('span')).toBeNull()
    expect(error).not.toHaveBeenCalled()
  })
})

describe('T1142: registered languages are still colored', () => {
  it.each(['powershell', 'pwsh', 'ps1', 'dos', 'batch', 'bat', 'cmd', 'nginx', 'typescript', 'bash'])('%s is registered', lang => {
    expect(hljs.getLanguage(lang)).toBeTruthy()
  })

  it.each([
    ['powershell', 'Get-ChildItem -Path $env:TEMP | Where-Object { $_.Length -gt 0 }'],
    ['batch', '@echo off\nset FOO=bar\nif exist %FOO% echo yes'],
    ['nginx', 'server {\n  listen 80;\n  location / { return 200; }\n}'],
    ['typescript', 'const a: number = 1'],
  ])('%s: highlighted spans, same as hljs.highlight', (lang, code) => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {})
    const html = highlightCodeBlock(code, lang)
    expect(html).toBe(hljs.highlight(code, { language: lang }).value)
    expect(html).toContain('<span class="hljs-')
    expect(error).not.toHaveBeenCalled()
  })

  it('a block without a language still uses highlightAuto', () => {
    const auto = vi.spyOn(hljs, 'highlightAuto')
    highlightCodeBlock('const a = 1')
    expect(auto).toHaveBeenCalledTimes(1)
  })

  it('the rendered preview colors a powershell block', () => {
    const { container } = render(<MarkdownPreview content={'```powershell\nGet-ChildItem -Path C:/\n```'} />)
    const code = container.querySelector('pre > code')!
    expect(code.className).toBe('hljs language-powershell')
    expect(code.querySelector('span[class^="hljs-"]')).not.toBeNull()
  })
})

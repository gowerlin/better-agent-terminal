/**
 * BUG-283 / T1158: the snippet editor's 「限定此工作區」 row (checkbox + text).
 *
 * Cause: `.snippet-edit-body .form-group input` (text-field look: `width: 100%`, padding) has the same specificity as
 * `.form-group-inline input[type="checkbox"]` and comes later in env-snippets.css, so the checkbox was stretched and
 * the label pushed to the far right, where it wrapped. The fix adds rules scoped to the inline row that are more
 * specific than the text-field rules. jsdom does not lay out, so the layout itself is checked by screenshot (T1158
 * report); here:
 *   - structure: the row holds the checkbox, then its label (`htmlFor`), and clicking the text toggles it
 *   - CSS guard: the inline-row rules exist, reset width / padding / margin, and out-rank the text-field rules,
 *     and the text-field rules themselves are unchanged (other fields keep their look)
 */
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import i18n from '../../i18n'
import en from '../../locales/en.json'
import { SnippetSidebar } from '../SnippetPanel'

beforeAll(async () => {
  await i18n.changeLanguage('en')
})

afterAll(async () => {
  await i18n.changeLanguage('en')
})

describe('snippet editor scope row structure (BUG-283)', () => {
  beforeEach(() => {
    ;(window as unknown as { electronAPI: unknown }).electronAPI = {
      debug: { log: vi.fn() },
      app: { getWindowProfile: async () => null },
      profile: { listLocal: async () => ({ profiles: [] }) },
      pty: { write: vi.fn() },
      snippet: {
        getByWorkspace: vi.fn(async () => []),
        search: vi.fn(async () => []),
        create: vi.fn(async (input: unknown) => input),
        update: vi.fn(async () => null),
        delete: vi.fn(async () => true),
      },
    }
  })

  async function openNewSnippetDialog(workspaceId?: string) {
    render(
      <SnippetSidebar
        isVisible={true}
        workspaceId={workspaceId}
        onPasteToTerminal={vi.fn()}
        onSendToAgent={vi.fn()}
        onPasteToClipboard={vi.fn()}
      />,
    )
    fireEvent.click(screen.getByTitle(en.snippets.newSnippet))
    await waitFor(() => expect(document.querySelector('.snippet-edit-dialog')).not.toBeNull())
  }

  it('checkbox then its label in one inline row; clicking the text toggles the checkbox', async () => {
    await openNewSnippetDialog('ws')
    const row = document.querySelector('.snippet-edit-body .form-group.form-group-inline') as HTMLElement
    expect(row).not.toBeNull()
    const children = Array.from(row.children)
    expect(children.map(el => el.tagName)).toEqual(['INPUT', 'LABEL'])
    const checkbox = children[0] as HTMLInputElement
    const label = children[1] as HTMLLabelElement
    expect(checkbox.type).toBe('checkbox')
    expect(checkbox.id).toBe('scope-workspace')
    expect(label.htmlFor).toBe('scope-workspace')
    expect(label.textContent).toBe(en.snippets.scopeToWorkspace)

    const before = checkbox.checked
    fireEvent.click(label)
    expect(checkbox.checked).toBe(!before)
    fireEvent.click(label)
    expect(checkbox.checked).toBe(before)
  })

  it('no workspace → no scope row (unchanged)', async () => {
    await openNewSnippetDialog(undefined)
    expect(document.querySelector('.form-group-inline')).toBeNull()
  })
})

// ---- CSS guard -------------------------------------------------------------------------------------------------

interface CssRule { selectors: string[]; body: string }

function parseRules(css: string): CssRule[] {
  const noComments = css.replace(/\/\*[\s\S]*?\*\//g, '')
  const rules: CssRule[] = []
  const re = /([^{}]+)\{([^{}]*)\}/g
  let m: RegExpExecArray | null
  while ((m = re.exec(noComments)) !== null) {
    rules.push({ selectors: m[1].split(',').map(s => s.trim().replace(/\s+/g, ' ')), body: m[2] })
  }
  return rules
}

function declarations(body: string): Record<string, string> {
  const out: Record<string, string> = {}
  for (const part of body.split(';')) {
    const i = part.indexOf(':')
    if (i < 0) continue
    out[part.slice(0, i).trim()] = part.slice(i + 1).trim()
  }
  return out
}

/** [ids, classes + attributes + pseudo-classes, elements] — enough for the plain selectors in this file. */
function specificity(selector: string): [number, number, number] {
  const ids = (selector.match(/#[\w-]+/g) ?? []).length
  const classes = (selector.match(/\.[\w-]+/g) ?? []).length
    + (selector.match(/\[[^\]]+\]/g) ?? []).length
    + (selector.match(/:(?!:)[\w-]+/g) ?? []).length
  const elements = selector
    .replace(/\[[^\]]+\]/g, ' ')
    .split(/[\s>+~]+/)
    .filter(part => /^[a-z]/i.test(part)).length
  return [ids, classes, elements]
}

function compare(a: [number, number, number], b: [number, number, number]): number {
  for (let i = 0; i < 3; i++) if (a[i] !== b[i]) return a[i] - b[i]
  return 0
}

describe('env-snippets.css scope row rules (BUG-283)', () => {
  const rules = parseRules(readFileSync(resolve(__dirname, '../../styles/env-snippets.css'), 'utf-8'))
  const find = (selector: string) => rules.find(rule => rule.selectors.includes(selector))

  const TEXT_FIELD_INPUT = '.snippet-edit-body .form-group input'
  const TEXT_FIELD_LABEL = '.snippet-edit-body .form-group label'
  const ROW_CHECKBOX = '.snippet-edit-body .form-group.form-group-inline input[type="checkbox"]'
  const ROW_LABEL = '.snippet-edit-body .form-group.form-group-inline label'

  it('text-field rules unchanged (other fields keep their look)', () => {
    const input = find(TEXT_FIELD_INPUT)
    expect(input).toBeDefined()
    expect(declarations(input!.body)).toMatchObject({ width: '100%', padding: '10px 12px' })
    const label = find(TEXT_FIELD_LABEL)
    expect(label).toBeDefined()
    expect(declarations(label!.body)).toMatchObject({ display: 'block', 'margin-bottom': '6px' })
  })

  it('the row checkbox: natural size, no padding / margin, out-ranks the text-field input rule', () => {
    const rule = find(ROW_CHECKBOX)
    expect(rule).toBeDefined()
    expect(declarations(rule!.body)).toMatchObject({ width: 'auto', padding: '0', margin: '0', flex: 'none' })
    expect(compare(specificity(ROW_CHECKBOX), specificity(TEXT_FIELD_INPUT))).toBeGreaterThan(0)
    expect(compare(specificity(ROW_CHECKBOX), specificity('.snippet-edit-body .form-group input:focus'))).toBeGreaterThan(0)
  })

  it('the row label: inline, no margin, one line, out-ranks the text-field label rule', () => {
    const rule = find(ROW_LABEL)
    expect(rule).toBeDefined()
    expect(declarations(rule!.body)).toMatchObject({ display: 'inline', margin: '0', 'white-space': 'nowrap' })
    expect(compare(specificity(ROW_LABEL), specificity(TEXT_FIELD_LABEL))).toBeGreaterThan(0)
  })

  it('specificity helper sanity', () => {
    expect(specificity(TEXT_FIELD_INPUT)).toEqual([0, 2, 1])
    expect(specificity(ROW_CHECKBOX)).toEqual([0, 4, 1])
    expect(specificity('.form-group-inline input[type="checkbox"]')).toEqual([0, 2, 1])
  })
})

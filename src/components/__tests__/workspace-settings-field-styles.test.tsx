/**
 * BUG-284 / T1160: Workspace Settings dialog field look.
 *
 * The default-agent select and the 8 launch-args inputs had the browser's native (light) look, and the API credit
 * default row (T1155) was a block label whose checkbox sat only its own margin away from the text. The fix is CSS
 * only (env-snippets.css), scoped to `.workspace-settings-dialog`. jsdom does not lay out or apply stylesheets, so the
 * look itself is checked by screenshot (T1160 report); here:
 *   - structure: the classes the new rules target are on the select, inputs and credit row (normal and read-only)
 *   - CSS guard: the new rules exist, are scoped to the dialog, use the same colour variables / border / radius as the
 *     Settings fields, have focus and disabled states, keep the "inherited" dimmed text, the credit row uses the
 *     override row's gap; and no rule in env-snippets.css / settings.css styles a bare `select` / `input`
 */
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { beforeAll, beforeEach, describe, expect, test, vi } from 'vitest'
import { render } from '@testing-library/react'
import i18n from '../../i18n'
import { settingsStore } from '../../stores/settings-store'
import type { Workspace } from '../../types'
import { WorkspaceEnvDialog } from '../WorkspaceEnvDialog'

beforeAll(async () => {
  await i18n.changeLanguage('en')
})

beforeEach(() => {
  ;(window as unknown as { electronAPI: unknown }).electronAPI = {
    debug: { log: vi.fn() },
    settings: { save: vi.fn(async () => true) },
  }
  settingsStore.setDefaultAgent('claude-code')
})

function renderDialog(readOnly: boolean) {
  render(
    <WorkspaceEnvDialog
      workspace={{ id: 'ws', name: 'WS', folderPath: '/ws', createdAt: 0 }}
      onAdd={vi.fn()}
      onRemove={vi.fn()}
      onUpdate={vi.fn()}
      onClose={vi.fn()}
      onSetDefaultAgent={vi.fn()}
      onSetAgentArg={vi.fn()}
      readOnly={readOnly}
    />,
  )
}

describe('Workspace Settings field structure (BUG-284)', () => {
  test.each([false, true])('readOnly=%s: select, args inputs and credit row carry the targeted classes', readOnly => {
    renderDialog(readOnly)
    const dialog = document.querySelector('.workspace-settings-dialog') as HTMLElement
    expect(dialog).not.toBeNull()

    const select = dialog.querySelector('.workspace-settings-section select#workspace-default-agent') as HTMLSelectElement
    expect(select).not.toBeNull()
    expect(select.disabled).toBe(readOnly)

    const inputs = Array.from(dialog.querySelectorAll('.workspace-args-row input[type="text"]')) as HTMLInputElement[]
    expect(inputs.length).toBeGreaterThan(0)
    for (const input of inputs) {
      expect(input.classList.contains('workspace-args-input')).toBe(true)
      expect(input.disabled).toBe(readOnly)
    }

    const credit = dialog.querySelector('label.workspace-credit-default') as HTMLLabelElement
    expect(credit).not.toBeNull()
    const checkbox = credit.querySelector('input[type="checkbox"]') as HTMLInputElement
    expect(checkbox).toBe(credit.firstElementChild)
    expect(checkbox.disabled).toBe(readOnly)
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

const stylesDir = resolve(__dirname, '../../styles')
const envCss = readFileSync(resolve(stylesDir, 'env-snippets.css'), 'utf-8')
const settingsCss = readFileSync(resolve(stylesDir, 'settings.css'), 'utf-8')
const envRules = parseRules(envCss)

function ruleFor(rules: CssRule[], selector: string): Record<string, string> {
  const rule = rules.find(r => r.selectors.includes(selector))
  expect(rule, `rule for ${selector}`).toBeDefined()
  return declarations(rule!.body)
}

const SELECT = '.workspace-settings-dialog .workspace-settings-section select'
const INPUT = '.workspace-settings-dialog .workspace-args-input'

describe('Workspace Settings field CSS guard (BUG-284)', () => {
  test('select and args inputs use the Settings field colours, border and radius', () => {
    const settingsField = ruleFor(parseRules(settingsCss), '.settings-group select')
    for (const selector of [SELECT, INPUT]) {
      const field = ruleFor(envRules, selector)
      for (const prop of ['background', 'border', 'border-radius', 'color']) {
        expect(field[prop], `${selector} ${prop}`).toBe(settingsField[prop])
      }
    }
  })

  test('focus matches Settings; disabled is dimmed and not-allowed', () => {
    const settingsFocus = ruleFor(parseRules(settingsCss), '.settings-group select:focus')
    for (const selector of [`${SELECT}:focus`, `${INPUT}:focus`]) {
      const focus = ruleFor(envRules, selector)
      expect(focus.outline).toBe(settingsFocus.outline)
      expect(focus['border-color']).toBe(settingsFocus['border-color'])
    }
    for (const selector of [`${SELECT}:disabled`, `${INPUT}:disabled`]) {
      const disabled = ruleFor(envRules, selector)
      expect(Number(disabled.opacity)).toBeLessThan(1)
      expect(disabled.cursor).toBe('not-allowed')
    }
  })

  test('inherited args keep the dimmed text on the dark field', () => {
    const inherited = ruleFor(envRules, '.workspace-settings-dialog .workspace-args-input.inherited')
    expect(inherited.color).toBe('var(--text-secondary)')
    // the inherited rule must come after the field rule (same specificity + 1 class, but keep it explicit)
    expect(envCss.indexOf('.workspace-settings-dialog .workspace-args-input.inherited'))
      .toBeGreaterThan(envCss.indexOf(INPUT))
  })

  test('credit row is laid out like the override rows', () => {
    const override = ruleFor(envRules, '.workspace-args-override')
    const credit = ruleFor(envRules, '.workspace-settings-dialog .workspace-credit-default')
    expect(credit.display).toBe('flex')
    expect(credit['align-items']).toBe(override['align-items'])
    expect(credit.gap).toBe(override.gap)
  })

  test('new rules are scoped to the dialog; no bare select / input rule in env-snippets.css or settings.css', () => {
    // every BUG-284 rule (fields, their states, the credit row) starts with the dialog class
    const bug284 = envRules.flatMap(r => r.selectors).filter(s =>
      /\bselect\b|workspace-args-input|workspace-credit-default/.test(s) && s.includes('workspace-settings-dialog'))
    expect(bug284.length).toBe(8)
    for (const s of bug284) expect(s.startsWith('.workspace-settings-dialog ')).toBe(true)

    for (const rules of [envRules, parseRules(settingsCss)]) {
      for (const s of rules.flatMap(r => r.selectors)) {
        expect(/^(select|input)\b/.test(s), `bare selector: ${s}`).toBe(false)
      }
    }
  })
})

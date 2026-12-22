/**
 * T1061 (T1059 W2, D708): the Codex panel's model and its one effort correction (src/lib/codex-model-args.ts).
 *   - codexPanelModel: saved model → setting (new session only) → BAT_DEFAULT_CODEX_MODEL ('gpt-6.3-astra' since T1174)
 *   - codexPanelStartEffort: new session → codexEffortForModel, saved effort or not (Q-1 A); resume → none
 *   - the 'gpt-6.3-astra' default literal lives only in codex-model-args.ts (source guard; T1061 guarded 'gpt-5.5')
 */
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import {
  BAT_DEFAULT_CODEX_MODEL,
  codexEffortForModel,
  codexPanelModel,
  codexPanelStartEffort,
} from '../codex-model-args'

const root = resolve(__dirname, '../../..')
const read = (rel: string) => readFileSync(resolve(root, rel), 'utf8')

describe('codexPanelModel (T1061)', () => {
  it('empty / missing / invalid setting → BAT fallback gpt-6.3-astra (T1174; gpt-5.5 before)', () => {
    expect(BAT_DEFAULT_CODEX_MODEL).toBe('gpt-6.3-astra')
    for (const setting of [undefined, null, '', '   ', 'bad model', 'a/b', 42, 'x'.repeat(129)]) {
      expect(codexPanelModel(undefined, setting), String(setting)).toBe('gpt-6.3-astra')
    }
  })

  it('a valid setting is the new session model (trimmed, case kept)', () => {
    expect(codexPanelModel(undefined, 'gpt-5.4')).toBe('gpt-5.4')
    expect(codexPanelModel('', ' GPT-5.4-Codex ')).toBe('GPT-5.4-Codex')
    expect(codexPanelModel(null, 'gpt-oss:20b')).toBe('gpt-oss:20b')
  })

  it("the tab's saved model wins over the setting", () => {
    expect(codexPanelModel('gpt-5.3-codex', 'gpt-5.4')).toBe('gpt-5.3-codex')
    expect(codexPanelModel('gpt-5.3-codex', undefined)).toBe('gpt-5.3-codex')
  })

  it('a resume never takes the setting: saved model, else BAT fallback', () => {
    expect(codexPanelModel('gpt-5.3-codex', 'gpt-5.4', { resume: true })).toBe('gpt-5.3-codex')
    expect(codexPanelModel(undefined, 'gpt-5.4', { resume: true })).toBe('gpt-6.3-astra')
  })
})

describe('codexPanelStartEffort (T1061)', () => {
  const luna = { efforts: ['low', 'medium'], defaultEffort: 'medium' }
  // codex 0.179.0 bundled catalog entry of gpt-6.3-astra (T1173)
  const astra = { efforts: ['low', 'medium', 'high', 'xhigh', 'max', 'ultra', 'persistent'], defaultEffort: 'low' }

  it('new session, effort not supported → corrected (codexEffortForModel)', () => {
    expect(codexPanelStartEffort({ resume: false, model: luna, effort: 'high' })).toBe('medium')
    expect(codexPanelStartEffort({ resume: false, model: { efforts: ['low', 'xhigh'] }, effort: 'ultra' }))
      .toBe(codexEffortForModel({ efforts: ['low', 'xhigh'] }, 'ultra'))
  })

  it('no change: supported effort, model without efforts, unknown model', () => {
    expect(codexPanelStartEffort({ resume: false, model: luna, effort: 'low' })).toBeUndefined()
    expect(codexPanelStartEffort({ resume: false, model: {}, effort: 'high' })).toBeUndefined()
    expect(codexPanelStartEffort({ resume: false, model: undefined, effort: 'high' })).toBeUndefined()
    // empty setting (gpt-6.3-astra since T1174) + the tab's 'high': zero change
    expect(codexPanelStartEffort({ resume: false, model: astra, effort: 'high' })).toBeUndefined()
    // the gpt-5.5 entry (the fallback before T1174) + 'high': zero change
    expect(codexPanelStartEffort({ resume: false, model: { efforts: ['low', 'medium', 'high', 'xhigh'] }, effort: 'high' })).toBeUndefined()
  })

  it('T1174: the gpt-6.3-astra fallback corrects an effort it does not list to its defaultEffort (low), once', () => {
    expect(codexPanelStartEffort({ resume: false, model: astra, effort: 'minimal' })).toBe('low')
    expect(codexPanelStartEffort({ resume: false, model: astra, effort: 'persistent' })).toBeUndefined()
    expect(codexPanelStartEffort({ resume: true, model: astra, effort: 'minimal' })).toBeUndefined()
  })

  it('no change: resume', () => {
    expect(codexPanelStartEffort({ resume: true, model: luna, effort: 'high' })).toBeUndefined()
  })
})

describe('codexEffortForModel (T0373, moved to codex-model-args.ts by T1061)', () => {
  it('prefers defaultEffort, else the supported level closest to medium (lower on a tie)', () => {
    expect(codexEffortForModel({ efforts: ['low', 'high'], defaultEffort: 'high' }, 'max')).toBe('high')
    expect(codexEffortForModel({ efforts: ['low', 'high'] }, 'max')).toBe('low')
    expect(codexEffortForModel({ efforts: ['minimal', 'xhigh', 'max'] }, 'medium')).toBe('minimal')
    expect(codexEffortForModel({ efforts: ['low', 'high'] }, 'low')).toBeUndefined()
  })

  // T1173: codex 0.178.0+ lists `persistent` for gpt-6.3-astra (default `low`); the other models do not.
  it('persistent: kept on gpt-6.3-astra, corrected to the default on a model without it', () => {
    const astra = { efforts: ['low', 'medium', 'high', 'xhigh', 'max', 'ultra', 'persistent'], defaultEffort: 'low' }
    const sol = { efforts: ['low', 'medium', 'high', 'xhigh', 'max', 'ultra'], defaultEffort: 'low' }
    expect(codexEffortForModel(astra, 'persistent')).toBeUndefined()
    expect(codexEffortForModel(sol, 'persistent')).toBe('low')
    expect(codexPanelStartEffort({ resume: false, model: astra, effort: 'high' })).toBeUndefined()
    expect(codexPanelStartEffort({ resume: false, model: astra, effort: 'minimal' })).toBe('low')
    // no default: persistent ranks last, so the level closest to medium still wins
    expect(codexEffortForModel({ efforts: ['low', 'persistent'] }, 'minimal')).toBe('low')
    expect(codexEffortForModel({ efforts: ['persistent'] }, 'high')).toBe('persistent')
  })
})

describe('Settings hint mentions the Codex panel (T1061)', () => {
  it('three languages say new panel conversations take the setting', () => {
    const hint = (lang: string) => JSON.parse(read(`src/locales/${lang}.json`)).settings.codexDefaultModelHint as string
    expect(hint('en')).toMatch(/new Codex panel conversations/)
    expect(hint('zh-TW')).toMatch(/Codex 面板的新對話/)
    expect(hint('zh-CN')).toMatch(/Codex 面板的新对话/)
  })
})

describe('one default constant (T1061 source guard; guards gpt-6.3-astra since T1174)', () => {
  it("main-process DEFAULT_CODEX_MODEL is the shared constant (source only: the manager pulls in electron modules)", () => {
    const manager = read('electron/codex-agent-manager.ts')
    expect(manager).toMatch(/export const DEFAULT_CODEX_MODEL = BAT_DEFAULT_CODEX_MODEL\n/)
    expect(manager).toMatch(/import \{ BAT_DEFAULT_CODEX_MODEL \} from '\.\.\/src\/lib\/codex-model-args'/)
    expect(manager).not.toMatch(/DEFAULT_CODEX_MODEL = 'gpt-/)
    // the one quoted 'gpt-6.3-astra' / 'gpt-5.5' each left in the manager is a built-in model list entry (CODEX_MODELS),
    // not a default
    expect(manager.match(/'gpt-6\.3-astra'/g)?.length).toBe(1)
    expect(manager.match(/'gpt-5\.5'/g)?.length).toBe(1)
  })

  it("codex-model-args.ts has exactly one quoted 'gpt-6.3-astra': BAT_DEFAULT_CODEX_MODEL (T1174)", () => {
    const args = read('src/lib/codex-model-args.ts')
    expect(args).toMatch(/export const BAT_DEFAULT_CODEX_MODEL = 'gpt-6\.3-astra'\n/)
    // quoted string literals only (comments name the model in backticks)
    expect(args.match(/['"]gpt-6\.3-astra['"]/g)?.length).toBe(1)
    expect(args).not.toMatch(/['"]gpt-5\.5['"]/)
  })

  it("the Codex panel has no 'gpt-5.5' literal and decides its model with codexPanelModel twice (UI + startSession)", () => {
    const panel = read('src/components/CodexAgentPanel.tsx')
    expect(panel).not.toMatch(/['"`]gpt-5\.5['"`]/)
    expect(panel).not.toMatch(/['"`]gpt-6\.3-astra['"`]/)
    expect(panel.match(/codexPanelModel\(/g)?.length).toBe(2)
    expect(panel).not.toMatch(/function codexEffortForModel/)
  })
})

/**
 * T1061 (T1059 W2, D708): the Codex panel's model and its one effort correction (src/lib/codex-model-args.ts).
 *   - codexPanelModel: saved model → setting (new session only) → BAT_DEFAULT_CODEX_MODEL ('gpt-6.3-astra' since T1174)
 *   - codexPanelStartEffort: new session → codexEffortForModel, saved effort or not (Q-1 A); resume → none
 *   - the 'gpt-6.3-astra' default literal lives only in codex-model-args.ts (source guard; T1061 guarded 'gpt-5.5')
 * T1176 (BUG-287): saved model → setting → account catalog (models_cache.json, first visible) → BAT_DEFAULT_CODEX_MODEL;
 *   codexAccountCatalog only reads getSupportedModels' `source: 'cache'` list; the hint (codexModelMissingFromCatalog).
 */
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import {
  BAT_DEFAULT_CODEX_MODEL,
  codexAccountCatalog,
  codexEffortForModel,
  codexModelMissingFromCatalog,
  codexPanelModel,
  codexPanelModelChoice,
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

describe('account catalog (T1176 / BUG-287)', () => {
  const cache = (...ids: string[]) => ids.map(value => ({ value, source: 'cache' }))
  const builtin = (...ids: string[]) => ids.map(value => ({ value, source: 'builtin' }))

  it('codexAccountCatalog: the cache list ids in the order given; built-in / empty / unknown → null', () => {
    expect(codexAccountCatalog(cache('gpt-6-luna', 'gpt-5.6-luna'))).toEqual(['gpt-6-luna', 'gpt-5.6-luna'])
    expect(codexAccountCatalog(builtin('gpt-6.3-astra', 'gpt-5.5'))).toBeNull()
    expect(codexAccountCatalog([{ value: 'gpt-6-luna' }])).toBeNull() // no source: not the account's list
    expect(codexAccountCatalog([])).toBeNull()
    expect(codexAccountCatalog(undefined)).toBeNull()
    expect(codexAccountCatalog(null)).toBeNull()
    expect(codexAccountCatalog('x' as unknown as [])).toBeNull()
    expect(codexAccountCatalog([...cache('a', 'a'), { value: '', source: 'cache' }, ...cache('b')])).toEqual(['a', 'b'])
  })

  it('order: saved model → setting → catalog first → BAT default', () => {
    const catalog = ['gpt-6-luna', 'gpt-5.6-luna']
    expect(codexPanelModelChoice('gpt-5.3-codex', 'gpt-5.4', { catalog })).toEqual({ model: 'gpt-5.3-codex', source: 'saved' })
    expect(codexPanelModelChoice(undefined, 'gpt-5.4', { catalog })).toEqual({ model: 'gpt-5.4', source: 'setting' })
    expect(codexPanelModelChoice(undefined, '', { catalog })).toEqual({ model: 'gpt-6-luna', source: 'catalog' })
    expect(codexPanelModelChoice(undefined, 'bad model', { catalog })).toEqual({ model: 'gpt-6-luna', source: 'catalog' })
    expect(codexPanelModelChoice(undefined, '')).toEqual({ model: BAT_DEFAULT_CODEX_MODEL, source: 'builtin' })
    expect(codexPanelModel(undefined, undefined, { catalog })).toBe('gpt-6-luna')
  })

  it('no cache / no visible entry / unreadable cache (all → built-in list) → BAT default', () => {
    for (const list of [undefined, [], builtin('gpt-6.3-astra')]) {
      expect(codexPanelModel(undefined, '', { catalog: codexAccountCatalog(list) })).toBe('gpt-6.3-astra')
    }
    expect(codexPanelModel(undefined, '', { catalog: [] })).toBe('gpt-6.3-astra')
    expect(codexPanelModel(undefined, '', { catalog: null })).toBe('gpt-6.3-astra')
  })

  it('a resume takes neither the setting nor the catalog', () => {
    expect(codexPanelModelChoice(undefined, 'gpt-5.4', { resume: true, catalog: ['gpt-6-luna'] }))
      .toEqual({ model: 'gpt-6.3-astra', source: 'builtin' })
    expect(codexPanelModel('gpt-5.3-codex', '', { resume: true, catalog: ['gpt-6-luna'] })).toBe('gpt-5.3-codex')
  })

  it('the hint: shown only when a catalog is known and lacks the model', () => {
    expect(codexModelMissingFromCatalog('gpt-6.3-astra', ['gpt-6-luna', 'gpt-5.6-luna'])).toBe(true)
    expect(codexModelMissingFromCatalog('gpt-6-luna', ['gpt-6-luna', 'gpt-5.6-luna'])).toBe(false)
    expect(codexModelMissingFromCatalog('gpt-6.3-astra', null)).toBe(false) // built-in list: no hint
    expect(codexModelMissingFromCatalog('gpt-6.3-astra', [])).toBe(false)
    expect(codexModelMissingFromCatalog('', ['gpt-6-luna'])).toBe(false)
    expect(codexModelMissingFromCatalog(undefined, ['gpt-6-luna'])).toBe(false)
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
    expect(manager).toMatch(/import \{[^}]*\bBAT_DEFAULT_CODEX_MODEL\b[^}]*\} from '\.\.\/src\/lib\/codex-model-args'/)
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

  it("the Codex panel has no 'gpt-5.5' literal; UI and startSession take one lookup (codexPanelModel / codexPanelModelChoice, T1176)", () => {
    const panel = read('src/components/CodexAgentPanel.tsx')
    expect(panel).not.toMatch(/['"`]gpt-5\.5['"`]/)
    expect(panel).not.toMatch(/['"`]gpt-6\.3-astra['"`]/)
    // T1061: codexPanelModel twice; T1176: the mount effect uses codexPanelModelChoice (same function + its source)
    expect(panel.match(/codexPanelModel\(/g)?.length).toBe(1)
    expect(panel.match(/codexPanelModelChoice\(/g)?.length).toBe(1)
    expect(panel).not.toMatch(/function codexEffortForModel/)
  })

  it('T1176: no saved model / setting → startSession without a model (main decides), then the model is read from the session meta', () => {
    const panel = read('src/components/CodexAgentPanel.tsx')
    expect(panel).toMatch(/const decideInMain = codexChoice\?\.source === 'builtin'\n/)
    expect(panel).toMatch(/const startModel = decideInMain \? undefined : effectiveModel\n/)
    const startAt = panel.indexOf('window.electronAPI.claude.startSession(sessionId, {')
    const metaAt = panel.indexOf('.then(() => window.electronAPI.claude.getSessionMeta(sessionId))')
    expect(startAt).toBeGreaterThan(-1)
    expect(metaAt).toBeGreaterThan(startAt)
    // the mount effect asks for no model list before startSession (claude:get-supported-models is routed to the
    // Codex manager only once the session is started)
    const mountAt = panel.indexOf('// Start session on mount')
    expect(panel.slice(mountAt, startAt)).not.toMatch(/getSupportedModels\(/)
    // no parser of its own: the catalog is only what getSupportedModels returned
    expect(panel).not.toMatch(/parseCodexModelsCache|loadCodexModels|getCodexHome/)
    expect(panel).not.toMatch(/\bvisibility\b/)
  })

  it('T1176: the manager falls back to the catalog only when no model is passed (same getSupportedModels list)', () => {
    const manager = read('electron/codex-agent-manager.ts')
    expect(manager).toMatch(/const effectiveModel = options\.model \|\| await this\.defaultModelForNewSession\(stag\)/)
    expect(manager).toMatch(/codexAccountCatalog\(await this\.getSupportedModels\(''\)\)/)
    expect(manager).not.toMatch(/auth\.json/)
  })
})

describe('T1176 strings (three languages)', () => {
  it('hint and selected mark exist; Settings hint names the account list', () => {
    for (const lang of ['en', 'zh-TW', 'zh-CN']) {
      const locale = JSON.parse(read(`src/locales/${lang}.json`))
      const claude = locale.claude as Record<string, string>
      expect(claude.codexModelNotInCatalog, lang).toContain('{{model}}')
      expect(claude.codexModelSelected, lang).toBeTruthy()
      const hint = locale.settings.codexDefaultModelHint as string
      expect(hint, lang).toMatch(/models_cache\.json/)
      expect(hint, lang).toMatch(/gpt-6\.3-astra/)
    }
  })
})

// BUG-083 / T0370 — models_cache.json parsing and loading.
//
// The fixture mirrors the shape of a Codex 0.159.2 `~/.codex/models_cache.json` (fields BAT does
// not read, e.g. `model_messages`, are trimmed).

import { describe, it, expect, afterEach } from 'vitest'
import { promises as fs } from 'fs'
import os from 'os'
import * as path from 'path'

import { parseCodexModelsCache, loadCodexModels, getCodexHome, CODEX_MODELS_CACHE_FILE } from '../codex-models'

const levels = (...efforts: string[]) => efforts.map(effort => ({ effort, description: `${effort} desc` }))

const CACHE = {
  fetched_at: '2026-10-04T08:05:48.401393700Z',
  client_version: '0.159.2',
  models: [
    { slug: 'gpt-6-luna', display_name: 'GPT-6-Luna', description: 'Fast and affordable model for easier tasks.', default_reasoning_level: 'medium', supported_reasoning_levels: levels('low', 'medium', 'high', 'xhigh', 'max'), visibility: 'list', supported_in_api: true, priority: 4 },
    { slug: 'gpt-reserve', display_name: 'GPT-Reserve', description: 'Fast and affordable agentic coding model.', default_reasoning_level: 'medium', supported_reasoning_levels: levels('low', 'medium', 'high', 'xhigh', 'max'), visibility: 'hide', supported_in_api: true, priority: 4 },
    { slug: 'gpt-5.6-terra', display_name: 'GPT-5.6-Terra', description: 'Older balanced model for straightforward work.', default_reasoning_level: 'medium', supported_reasoning_levels: levels('low', 'medium', 'high', 'xhigh', 'max', 'ultra'), visibility: 'list', supported_in_api: true, priority: 8 },
    { slug: 'gpt-5.6-luna', display_name: 'GPT-5.6-Luna', description: 'Older fast and efficient model.', default_reasoning_level: 'medium', supported_reasoning_levels: levels('low', 'medium', 'high', 'xhigh', 'max'), visibility: 'list', supported_in_api: true, priority: 9 },
    { slug: 'gpt-5.5', display_name: 'GPT-5.5', description: 'Legacy coding model.', default_reasoning_level: 'medium', supported_reasoning_levels: levels('low', 'medium', 'high', 'xhigh'), visibility: 'list', supported_in_api: true, priority: 13 },
    { slug: 'codex-auto-review', display_name: 'Codex Auto Review', description: 'Automatic approval review model for Codex.', default_reasoning_level: 'medium', supported_reasoning_levels: levels('low', 'medium', 'high', 'xhigh', 'max'), visibility: 'hide', supported_in_api: true, priority: 43 },
  ],
}

describe('parseCodexModelsCache', () => {
  it('maps a valid cache to visible models in priority order', () => {
    expect(parseCodexModelsCache(CACHE)).toEqual([
      { value: 'gpt-6-luna', displayName: 'GPT-6-Luna', description: 'Fast and affordable model for easier tasks.', efforts: ['low', 'medium', 'high', 'xhigh', 'max'], defaultEffort: 'medium' },
      { value: 'gpt-5.6-terra', displayName: 'GPT-5.6-Terra', description: 'Older balanced model for straightforward work.', efforts: ['low', 'medium', 'high', 'xhigh', 'max', 'ultra'], defaultEffort: 'medium' },
      { value: 'gpt-5.6-luna', displayName: 'GPT-5.6-Luna', description: 'Older fast and efficient model.', efforts: ['low', 'medium', 'high', 'xhigh', 'max'], defaultEffort: 'medium' },
      { value: 'gpt-5.5', displayName: 'GPT-5.5', description: 'Legacy coding model.', efforts: ['low', 'medium', 'high', 'xhigh'], defaultEffort: 'medium' },
    ])
  })

  it('filters visibility "hide" entries', () => {
    const slugs = parseCodexModelsCache(CACHE)?.map(m => m.value)
    expect(slugs).not.toContain('gpt-reserve')
    expect(slugs).not.toContain('codex-auto-review')
  })

  it('keeps entries without visibility, sorts missing priority last, keeps cache order on ties', () => {
    const result = parseCodexModelsCache({
      models: [
        { slug: 'no-priority' },
        { slug: 'b', priority: 2 },
        { slug: 'a', priority: 1 },
        { slug: 'b2', priority: 2 },
      ],
    })
    expect(result?.map(m => m.value)).toEqual(['a', 'b', 'b2', 'no-priority'])
    expect(result?.[3]).toEqual({ value: 'no-priority', displayName: 'no-priority', description: '' })
  })

  it('skips malformed entries and duplicate slugs', () => {
    const result = parseCodexModelsCache({
      models: [null, 'gpt-x', { slug: '' }, { display_name: 'No slug' }, { slug: 'ok', priority: 1 }, { slug: 'ok', priority: 0 }],
    })
    expect(result?.map(m => m.value)).toEqual(['ok'])
  })

  it('accepts plain-string reasoning levels and drops junk ones', () => {
    const result = parseCodexModelsCache({ models: [{ slug: 'm', supported_reasoning_levels: ['low', { effort: 'max' }, 42, { effort: '' }, 'low'] }] })
    expect(result?.[0].efforts).toEqual(['low', 'max'])
  })

  it('returns undefined for a malformed cache', () => {
    expect(parseCodexModelsCache(undefined)).toBeUndefined()
    expect(parseCodexModelsCache(null)).toBeUndefined()
    expect(parseCodexModelsCache('models')).toBeUndefined()
    expect(parseCodexModelsCache([])).toBeUndefined()
    expect(parseCodexModelsCache({})).toBeUndefined()
    expect(parseCodexModelsCache({ models: {} })).toBeUndefined()
  })

  it('returns undefined when no visible model remains', () => {
    expect(parseCodexModelsCache({ models: [] })).toBeUndefined()
    expect(parseCodexModelsCache({ models: [{ slug: 'x', visibility: 'hide' }] })).toBeUndefined()
  })
})

describe('loadCodexModels', () => {
  const tempDirs: string[] = []
  const makeHome = async () => {
    const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'bat-codex-models-'))
    tempDirs.push(dir)
    return dir
  }

  afterEach(async () => {
    await Promise.all(tempDirs.splice(0).map(dir => fs.rm(dir, { recursive: true, force: true })))
  })

  it('reads models_cache.json from the given CODEX_HOME', async () => {
    const home = await makeHome()
    await fs.writeFile(path.join(home, CODEX_MODELS_CACHE_FILE), JSON.stringify(CACHE), 'utf8')
    expect((await loadCodexModels(home))?.map(m => m.value)).toEqual(['gpt-6-luna', 'gpt-5.6-terra', 'gpt-5.6-luna', 'gpt-5.5'])
  })

  it('returns undefined when the file does not exist', async () => {
    expect(await loadCodexModels(await makeHome())).toBeUndefined()
  })

  it('returns undefined for invalid JSON', async () => {
    const home = await makeHome()
    await fs.writeFile(path.join(home, CODEX_MODELS_CACHE_FILE), '{ not json', 'utf8')
    expect(await loadCodexModels(home)).toBeUndefined()
  })

  it('returns undefined when the JSON has the wrong shape', async () => {
    const home = await makeHome()
    await fs.writeFile(path.join(home, CODEX_MODELS_CACHE_FILE), JSON.stringify({ models: 'nope' }), 'utf8')
    expect(await loadCodexModels(home)).toBeUndefined()
  })
})

describe('getCodexHome', () => {
  const original = process.env.CODEX_HOME

  afterEach(() => {
    if (original === undefined) delete process.env.CODEX_HOME
    else process.env.CODEX_HOME = original
  })

  it('uses CODEX_HOME when set', () => {
    process.env.CODEX_HOME = path.join('custom', 'codex-home')
    expect(getCodexHome()).toBe(path.join('custom', 'codex-home'))
  })

  it('falls back to ~/.codex when CODEX_HOME is unset or blank', () => {
    delete process.env.CODEX_HOME
    expect(getCodexHome()).toBe(path.join(os.homedir(), '.codex'))
    process.env.CODEX_HOME = '   '
    expect(getCodexHome()).toBe(path.join(os.homedir(), '.codex'))
  })
})

// T1173: the visible entries of the catalog bundled with codex 0.179.0 (`codex debug models --bundled` =
// upstream codex-rs/models-manager/models.json at rust-v0.179.0), in priority order. `gpt-6.3-astra` (new in
// 0.178.0, #67276) is the first and the only one listing `persistent`.
const CATALOG_0179_VISIBLE: Array<[slug: string, displayName: string, defaultEffort: string, efforts: string[]]> = [
  ['gpt-6.3-astra', 'GPT-6.3-Astra', 'low', ['low', 'medium', 'high', 'xhigh', 'max', 'ultra', 'persistent']],
  ['gpt-6.2-sol', 'GPT-6.2-Sol', 'low', ['low', 'medium', 'high', 'xhigh', 'max', 'ultra']],
  ['gpt-6.2-astra', 'GPT-6.2-Astra', 'low', ['low', 'medium', 'high', 'xhigh', 'max', 'ultra']],
  ['gpt-6.1-terra', 'GPT-6.1 Terra', 'low', ['low', 'medium', 'high', 'xhigh', 'max', 'ultra']],
  ['gpt-6.1-sol', 'GPT-6.1-Sol', 'low', ['low', 'medium', 'high', 'xhigh', 'max', 'ultra']],
  ['gpt-6-astra', 'GPT-6-Astra', 'low', ['low', 'medium', 'high', 'xhigh', 'max', 'ultra']],
  ['gpt-6-sol', 'GPT-6-Sol', 'medium', ['low', 'medium', 'high', 'xhigh', 'max', 'ultra']],
  ['gpt-6-luna', 'GPT-6-Luna', 'medium', ['low', 'medium', 'high', 'xhigh', 'max']],
  ['gpt-5.6-sol', 'GPT-5.6-Sol', 'low', ['low', 'medium', 'high', 'xhigh', 'max', 'ultra']],
  ['gpt-5.6-terra', 'GPT-5.6-Terra', 'medium', ['low', 'medium', 'high', 'xhigh', 'max', 'ultra']],
  ['gpt-5.6-luna', 'GPT-5.6-Luna', 'medium', ['low', 'medium', 'high', 'xhigh', 'max']],
  ['gpt-5.5', 'GPT-5.5', 'medium', ['low', 'medium', 'high', 'xhigh']],
]

/** Older entries BAT keeps after the mirrored ones (users may have pinned them). */
const KEPT_OLDER_MODELS = ['gpt-5.4-mini', 'gpt-5.3-codex', 'gpt-5.3-codex-spark', 'codex-mini-latest', 'o4-mini', 'gpt-4.1']

describe('codex 0.179.0 catalog (T1173)', () => {
  it('parses a 0.179.0-shaped cache: hidden Daybreak / auto-review dropped, persistent kept', () => {
    const cache = {
      client_version: '0.179.0',
      models: [
        // cache order differs from priority order on purpose
        { slug: 'gpt-daybreak-blue-latest', display_name: 'Daybreak Blue', description: 'x', default_reasoning_level: 'low', supported_reasoning_levels: levels('low', 'medium'), visibility: 'hide', priority: 12 },
        ...CATALOG_0179_VISIBLE.map(([slug, displayName, defaultEffort, efforts], i) => ({
          slug, display_name: displayName, description: `${slug} desc`, default_reasoning_level: defaultEffort,
          supported_reasoning_levels: levels(...efforts), visibility: 'list', supported_in_api: true, priority: i < 11 ? i + 1 : 14,
        })).reverse(),
        { slug: 'codex-auto-review', display_name: 'Codex Auto Review', description: 'x', default_reasoning_level: 'medium', supported_reasoning_levels: levels('low'), visibility: 'hide', priority: 43 },
      ],
    }
    const parsed = parseCodexModelsCache(cache)
    expect(parsed?.map(m => m.value)).toEqual(CATALOG_0179_VISIBLE.map(([slug]) => slug))
    expect(parsed?.[0]).toEqual({
      value: 'gpt-6.3-astra', displayName: 'GPT-6.3-Astra', description: 'gpt-6.3-astra desc',
      efforts: ['low', 'medium', 'high', 'xhigh', 'max', 'ultra', 'persistent'], defaultEffort: 'low',
    })
  })

  describe('built-in fallback list (CodexAgentManager.getSupportedModels without a cache)', () => {
    const original = process.env.CODEX_HOME
    let home = ''

    afterEach(async () => {
      if (original === undefined) delete process.env.CODEX_HOME
      else process.env.CODEX_HOME = original
      if (home) await fs.rm(home, { recursive: true, force: true })
      home = ''
    })

    const builtin = async () => {
      home = await fs.mkdtemp(path.join(os.tmpdir(), 'bat-codex-models-builtin-'))
      process.env.CODEX_HOME = home // empty: no models_cache.json, never the user's ~/.codex
      const { CodexAgentManager } = await import('../codex-agent-manager')
      return new CodexAgentManager(() => []).getSupportedModels('t1173')
    }

    it('mirrors the 0.179.0 visible entries in priority order, then keeps the older entries', async () => {
      const models = await builtin()
      expect(models.every(m => m.source === 'builtin')).toBe(true)
      expect(models.map(m => m.value)).toEqual([...CATALOG_0179_VISIBLE.map(([slug]) => slug), ...KEPT_OLDER_MODELS])
      for (const [slug, displayName, defaultEffort, efforts] of CATALOG_0179_VISIBLE) {
        const m = models.find(x => x.value === slug)
        expect(m?.displayName, slug).toBe(displayName)
        expect(m?.efforts, slug).toEqual(efforts)
        expect(m?.defaultEffort, slug).toBe(defaultEffort)
        expect(m?.description, slug).toBeTruthy()
      }
    })

    it('T1174: the BAT default note sits on gpt-6.3-astra (= BAT_DEFAULT_CODEX_MODEL) only; gpt-5.5 keeps the catalog text', async () => {
      const { BAT_DEFAULT_CODEX_MODEL } = await import('../../src/lib/codex-model-args')
      const models = await builtin()
      const noted = models.filter(m => /BAT default/.test(m.description ?? ''))
      expect(noted.map(m => m.value)).toEqual([BAT_DEFAULT_CODEX_MODEL])
      expect(BAT_DEFAULT_CODEX_MODEL).toBe('gpt-6.3-astra')
      expect(models.find(m => m.value === 'gpt-5.5')?.description).toBe('Legacy coding model.')
      expect(models.some(m => /ChatGPT login/.test(m.description ?? ''))).toBe(false)
    })

    it('every built-in effort is a BAT Codex effort level (persistent included)', async () => {
      const { CODEX_EFFORT_LEVELS } = await import('../../src/types')
      expect(CODEX_EFFORT_LEVELS).toContain('persistent')
      for (const m of await builtin()) {
        for (const effort of m.efforts ?? []) expect(CODEX_EFFORT_LEVELS as readonly string[], `${m.value} ${effort}`).toContain(effort)
      }
    })
  })
})

describe('account catalog → new session model (T1176 / BUG-287)', () => {
  const original = process.env.CODEX_HOME
  let home = ''

  afterEach(async () => {
    if (original === undefined) delete process.env.CODEX_HOME
    else process.env.CODEX_HOME = original
    if (home) await fs.rm(home, { recursive: true, force: true })
    home = ''
  })

  /** A temp CODEX_HOME (never the user's ~/.codex) with `content` as models_cache.json (null = no file). */
  const managerWithCache = async (content: string | null) => {
    home = await fs.mkdtemp(path.join(os.tmpdir(), 'bat-codex-models-t1176-'))
    if (content !== null) await fs.writeFile(path.join(home, CODEX_MODELS_CACHE_FILE), content)
    process.env.CODEX_HOME = home
    const { CodexAgentManager } = await import('../codex-agent-manager')
    return new CodexAgentManager(() => [])
  }
  const panelModel = async (models: Array<{ value: string; source?: string }>, setting: unknown = '') => {
    const { codexAccountCatalog, codexPanelModel } = await import('../../src/lib/codex-model-args')
    return codexPanelModel(undefined, setting, { catalog: codexAccountCatalog(models) })
  }
  const managerDefault = (m: unknown): Promise<string> =>
    (m as { defaultModelForNewSession(stag: string): Promise<string> }).defaultModelForNewSession('[t1176]')

  it('a ChatGPT-account cache (gpt-6-luna, gpt-5.6-luna; no gpt-6.3-astra) → gpt-6-luna, from getSupportedModels', async () => {
    const cache = {
      client_version: '0.179.0',
      models: [
        { slug: 'gpt-5.6-luna', display_name: 'GPT-5.6-Luna', description: 'x', visibility: 'list', priority: 9 },
        { slug: 'codex-auto-review', display_name: 'Codex Auto Review', description: 'x', visibility: 'hide', priority: 1 },
        { slug: 'gpt-6-luna', display_name: 'GPT-6-Luna', description: 'x', visibility: 'list', priority: 4 },
      ],
    }
    const manager = await managerWithCache(JSON.stringify(cache))
    const models = await manager.getSupportedModels('t1176')
    expect(models.map(m => [m.value, m.source])).toEqual([['gpt-6-luna', 'cache'], ['gpt-5.6-luna', 'cache']])
    expect(await panelModel(models)).toBe('gpt-6-luna')
    expect(await panelModel(models, 'gpt-5.4')).toBe('gpt-5.4') // the setting still wins
    expect(await managerDefault(manager)).toBe('gpt-6-luna')
  })

  it('the 0.179.0 fixture cache (gpt-6-luna priority 4 first visible) → gpt-6-luna', async () => {
    const manager = await managerWithCache(JSON.stringify(CACHE))
    expect(await panelModel(await manager.getSupportedModels('t1176'))).toBe('gpt-6-luna')
  })

  it('no cache / bad JSON / wrong shape / no visible entry → built-in list → BAT default gpt-6.3-astra', async () => {
    const hiddenOnly = JSON.stringify({ models: [{ slug: 'codex-auto-review', visibility: 'hide', priority: 1 }] })
    for (const content of [null, '{not json', JSON.stringify({ models: 'x' }), hiddenOnly]) {
      const manager = await managerWithCache(content)
      const models = await manager.getSupportedModels('t1176')
      expect(models.every(m => m.source === 'builtin'), String(content)).toBe(true)
      expect(await panelModel(models), String(content)).toBe('gpt-6.3-astra')
      expect(await managerDefault(manager), String(content)).toBe('gpt-6.3-astra')
      await fs.rm(home, { recursive: true, force: true })
      home = ''
    }
  })
})

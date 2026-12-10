// @vitest-environment node
/**
 * BUG-275 / T1119: main-process dialogs pick the language the UI shows, including when settings.json
 * has no `language` (new install). One rule, `resolveUiLanguage`, used by main and the renderer.
 */
import { afterEach, describe, expect, it, vi } from 'vitest'
import fs from 'fs'
import path from 'path'
import { DEFAULT_UI_LANGUAGE, resolveUiLanguage } from '../ui-language'

const root = path.resolve(__dirname, '../../..')
const read = (rel: string) => fs.readFileSync(path.join(root, rel), 'utf8')

describe('resolveUiLanguage', () => {
  it('is zh-TW when settings.json is missing / unparsable (main reads null)', () => {
    expect(DEFAULT_UI_LANGUAGE).toBe('zh-TW')
    expect(resolveUiLanguage(null)).toBe('zh-TW')
    expect(resolveUiLanguage(undefined)).toBe('zh-TW')
  })

  it('is zh-TW when settings.json has no language key', () => {
    expect(resolveUiLanguage({})).toBe('zh-TW')
    expect(resolveUiLanguage({ minimizeToTray: false })).toBe('zh-TW')
    // non-object JSON values: the renderer spreads them over its defaults → the default stays
    expect(resolveUiLanguage([])).toBe('zh-TW')
    expect(resolveUiLanguage(5)).toBe('zh-TW')
    expect(resolveUiLanguage('zh-CN')).toBe('zh-TW')
  })

  it('keeps a saved language (saved value wins over the default)', () => {
    expect(resolveUiLanguage({ language: 'en' })).toBe('en')
    expect(resolveUiLanguage({ language: 'zh-TW' })).toBe('zh-TW')
    expect(resolveUiLanguage({ language: 'zh-CN' })).toBe('zh-CN')
    // unsupported codes pass through; every string table falls back to English for them
    expect(resolveUiLanguage({ language: 'ja' })).toBe('ja')
  })

  it("is en for an empty / non-string language (App.tsx `language || 'en'`)", () => {
    expect(resolveUiLanguage({ language: '' })).toBe('en')
    expect(resolveUiLanguage({ language: null })).toBe('en')
    expect(resolveUiLanguage({ language: 0 })).toBe('en')
  })

  it('ignores an inherited language (only an own key counts)', () => {
    expect(resolveUiLanguage(Object.create({ language: 'en' }))).toBe('zh-TW')
  })

  describe('does not depend on the system locale', () => {
    afterEach(() => { vi.unstubAllEnvs() })
    it.each(['zh-TW', 'zh-CN', 'en-US', 'ja-JP'])('system locale %s: no saved language → zh-TW, saved en → en', (locale) => {
      vi.stubEnv('LANG', `${locale.replace('-', '_')}.UTF-8`)
      vi.stubEnv('LC_ALL', `${locale.replace('-', '_')}.UTF-8`)
      vi.spyOn(Intl.DateTimeFormat.prototype, 'resolvedOptions').mockReturnValue({ locale } as Intl.ResolvedDateTimeFormatOptions)
      expect(resolveUiLanguage(null)).toBe('zh-TW')
      expect(resolveUiLanguage({})).toBe('zh-TW')
      expect(resolveUiLanguage({ language: 'en' })).toBe('en')
      vi.restoreAllMocks()
    })
  })
})

describe('source guard: one rule for the UI language', () => {
  it('main.ts picks every dialog language through readUiLanguageSync → resolveUiLanguage', () => {
    const main = read('electron/main.ts')
    expect(main).not.toMatch(/readPersistedSettingsSync\(\)\?\.language/)
    expect(main).toMatch(/function readUiLanguageSync\(\): string \{\n\s*return resolveUiLanguage\(readPersistedSettingsSync\(\)\)/)
    // remote profile failure, quit dialog, executable / macro-enabled Office confirm
    expect(main.match(/readUiLanguageSync\(\)/g)?.length).toBe(4) // 3 call sites + the definition
  })

  // The renderer keeps its own code (T1119 scope); these pin it to the rule above, so a change on
  // either side fails here until both agree.
  it("the renderer's default language is DEFAULT_UI_LANGUAGE (settings-store defaultSettings)", () => {
    const store = read('src/stores/settings-store.ts')
    const defaults = store.slice(store.indexOf('const defaultSettings: AppSettings = {'), store.indexOf('\n}\n', store.indexOf('const defaultSettings: AppSettings = {')))
    expect(defaults).toContain(`  language: '${DEFAULT_UI_LANGUAGE}',`)
    // settings.json is spread over the defaults (a missing key keeps the default)
    expect(store).toMatch(/\.\.\.defaultSettings,\n\s*\.\.\.parsed,/)
  })

  it("App.tsx applies `language || 'en'` (the empty / non-string case)", () => {
    const app = read('src/App.tsx')
    expect(app.match(/const savedLang = settingsStore\.getSettings\(\)\.language \|\| 'en'/g)?.length).toBe(2)
    expect(app.match(/i18next\.changeLanguage\(savedLang\)/g)?.length).toBe(2)
  })

  it("src/i18n.ts `lng: 'en'` is only the value before settings load", () => {
    expect(read('src/i18n.ts')).toMatch(/lng: 'en',/)
  })
})

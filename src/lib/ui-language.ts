/**
 * BUG-275 / T1119: the language the UI shows for the persisted settings, so main-process dialogs
 * (main has no i18next) pick the same language as the renderer.
 *
 * The renderer's rule (unchanged by T1119): `settings-store` merges settings.json over its defaults,
 * whose `language` is `DEFAULT_UI_LANGUAGE`, then `App.tsx` calls `i18next.changeLanguage(language || 'en')`.
 * So: no settings.json, an unreadable one, or one without a `language` key → `DEFAULT_UI_LANGUAGE`;
 * a `language` key with an empty / non-string value → `'en'`; any other value → that value
 * (unsupported codes fall back to English in i18next and in the main-process string tables alike).
 * The system locale plays no part (`src/i18n.ts` `lng: 'en'` is only the value before settings load).
 *
 * Pure: no electron / DOM import. Main uses it (`readUiLanguageSync`, electron/main.ts); the renderer keeps
 * its own code, pinned to this rule by src/lib/__tests__/ui-language.test.ts (change both together).
 */

/** = `defaultSettings.language` in src/stores/settings-store.ts. */
export const DEFAULT_UI_LANGUAGE = 'zh-TW' as const

/** Value used when the `language` key exists but is empty or not a string (`App.tsx` `|| 'en'`). */
const EMPTY_LANGUAGE_FALLBACK = 'en'

/**
 * `settings`: the parsed settings.json (main: `readPersistedSettingsSync()`, `null` when missing or
 * unparsable) or the renderer's merged settings object.
 */
export function resolveUiLanguage(settings: unknown): string {
  if (settings === null || typeof settings !== 'object' || !Object.prototype.hasOwnProperty.call(settings, 'language')) {
    return DEFAULT_UI_LANGUAGE
  }
  const language = (settings as { language?: unknown }).language
  return typeof language === 'string' && language !== '' ? language : EMPTY_LANGUAGE_FALLBACK
}

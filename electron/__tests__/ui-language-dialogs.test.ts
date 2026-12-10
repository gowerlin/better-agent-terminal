// @vitest-environment node
/**
 * BUG-275 / T1119: with no `language` in settings.json the main-process dialogs use the UI's
 * language (`resolveUiLanguage`, src/lib/ui-language.ts); buttons, defaultId / cancelId unchanged.
 */
import { describe, expect, it } from 'vitest'
import fs from 'fs'
import path from 'path'
import { resolveUiLanguage } from '../../src/lib/ui-language'
import {
  buildExecutableConfirmDialog,
  EXECUTABLE_CONFIRM_CANCEL_INDEX,
  getExecutableConfirmStrings,
  getMacroOfficeConfirmStrings,
} from '../open-external-guard'
import { describeRemoteProfileFailure, getRemoteProfileLimitStrings } from '../remote/remote-profile-error'
import type { RemoteProfileFailure } from '../remote/remote-profile-error'

const read = (rel: string) => fs.readFileSync(path.resolve(__dirname, '../..', rel), 'utf8')

describe('main-process dialogs with no saved language (BUG-275)', () => {
  const zhTW = JSON.parse(read('src/locales/zh-TW.json'))

  it('macro-enabled Office confirm is zh-TW, buttons / defaults unchanged', () => {
    const opts = buildExecutableConfirmDialog('C:\\tmp\\a.docm', 'win32', resolveUiLanguage(null))
    expect(opts.title).toBe(zhTW.openMacroOfficeConfirm.title)
    expect(opts).toEqual(buildExecutableConfirmDialog('C:\\tmp\\a.docm', 'win32', 'zh-TW'))
    expect(opts.buttons).toEqual([getMacroOfficeConfirmStrings('zh-TW').cancel, getMacroOfficeConfirmStrings('zh-TW').open])
    expect(opts.defaultId).toBe(EXECUTABLE_CONFIRM_CANCEL_INDEX)
    expect(opts.cancelId).toBe(EXECUTABLE_CONFIRM_CANCEL_INDEX)
  })

  it('executable confirm is zh-TW', () => {
    const opts = buildExecutableConfirmDialog('C:\\tmp\\x.bat', 'win32', resolveUiLanguage({}))
    expect(opts.title).toBe(getExecutableConfirmStrings('zh-TW').title)
    expect(opts).toEqual(buildExecutableConfirmDialog('C:\\tmp\\x.bat', 'win32', 'zh-TW'))
  })

  it('a saved en keeps the English dialogs', () => {
    const opts = buildExecutableConfirmDialog('C:\\tmp\\a.docm', 'win32', resolveUiLanguage({ language: 'en' }))
    expect(opts.title).toBe('Open macro-enabled Office file')
  })

  it('remote profile limit dialog is zh-TW', () => {
    const lang = resolveUiLanguage(null)
    const failure: RemoteProfileFailure = { reason: 'limit', host: 'h', port: 1, label: 'p', limit: 8 }
    const d = describeRemoteProfileFailure(failure, { lang })
    expect(d.title).toBe(getRemoteProfileLimitStrings('zh-TW').title)
    expect(d).toEqual(describeRemoteProfileFailure(failure, { lang: 'zh-TW' }))
    const unreachable: RemoteProfileFailure = { reason: 'unreachable', host: 'h', port: 1, label: 'p' }
    expect(describeRemoteProfileFailure(unreachable, { lang })).toEqual(describeRemoteProfileFailure(unreachable, { lang: 'zh-TW' }))
    expect(describeRemoteProfileFailure(unreachable, { lang })).not.toEqual(describeRemoteProfileFailure(unreachable, { lang: 'en' }))
  })

  it('legacy remote profile (no pinned fingerprint) dialog is zh-TW (T1123 / BUG-277)', () => {
    const lang = resolveUiLanguage(null)
    const legacy: RemoteProfileFailure = { reason: 'trust', legacy: true, host: 'h', port: 1, label: 'p' }
    const d = describeRemoteProfileFailure(legacy, { lang })
    expect(d.detail).toBe(zhTW.remoteProfileFailure.legacy.detail.replace('{{host}}', 'h').replace('{{port}}', '1'))
    expect(d).toEqual(describeRemoteProfileFailure(legacy, { lang: 'zh-TW' }))
    expect(d).not.toEqual(describeRemoteProfileFailure(legacy, { lang: 'en' }))
  })
})

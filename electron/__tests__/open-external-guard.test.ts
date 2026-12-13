// @vitest-environment node
/**
 * T0460 / BUG-105: shell:open-external opens local file: paths with shell.openPath,
 * which runs .bat / .exe / .sh files. Executable files now need a main-side confirm.
 * T0461: non-file URLs reach openExternal only for http / https / mailto, and
 * shell:open-path asks before opening an executable too.
 */
import { describe, expect, it, vi } from 'vitest'
import fs from 'fs'
import path from 'path'
import {
  buildExecutableConfirmDialog,
  EXECUTABLE_CONFIRM_CANCEL_INDEX,
  EXECUTABLE_CONFIRM_OPEN_INDEX,
  fileUrlToLocalPath,
  getExecutableConfirmStrings,
  getMacroOfficeConfirmStrings,
  handleOpenExternal,
  handleOpenPath,
  handleShowItemInFolder,
  isAbsoluteLocalPath,
  isAllowedExternalUrl,
  isExecutablePath,
  isMacroOfficePath,
  MACRO_OFFICE_EXTENSIONS,
  requiresOpenConfirm,
  type OpenExternalDeps,
  type OpenPathDeps,
  type ShowItemInFolderDeps,
} from '../open-external-guard'
import { PROXIED_CHANNELS } from '../remote/protocol'
import { HELPER_CHANNEL_ROLES } from '../remote/helper-capability'

describe('isExecutablePath', () => {
  it.each([
    '.bat', '.cmd', '.com', '.exe', '.msi', '.ps1', '.psm1', '.vbs', '.vbe', '.js', '.jse', '.wsf', '.wsh',
    '.hta', '.scr', '.pif', '.cpl', '.reg', '.lnk', '.url',
  ])('flags Windows %s (any case)', (ext) => {
    expect(isExecutablePath(`C:\\tmp\\x${ext}`, 'win32')).toBe(true)
    expect(isExecutablePath(`C:\\tmp\\x${ext.toUpperCase()}`, 'win32')).toBe(true)
  })

  it.each(['.app', '.command', '.pkg', '.dmg', '.terminal'])('flags macOS %s (any case)', (ext) => {
    expect(isExecutablePath(`/Users/me/x${ext}`, 'darwin')).toBe(true)
    expect(isExecutablePath(`/Users/me/X${ext.toUpperCase()}`, 'darwin')).toBe(true)
  })

  it.each(['.sh', '.run', '.AppImage', '.desktop'])('flags Linux / generic %s (any case)', (ext) => {
    expect(isExecutablePath(`/home/me/x${ext}`, 'linux')).toBe(true)
    expect(isExecutablePath(`/home/me/x${ext.toLowerCase()}`, 'linux')).toBe(true)
    expect(isExecutablePath(`/home/me/x${ext.toUpperCase()}`, 'linux')).toBe(true)
  })

  it('uses the same list on every platform', () => {
    expect(isExecutablePath('/home/me/x.bat', 'linux')).toBe(true)
    expect(isExecutablePath('C:\\tmp\\x.sh', 'win32')).toBe(true)
  })

  it.each(['x.txt', 'x.md', 'x.png', 'x.pdf', 'x.json', 'x.bat.txt', 'bat', 'x.exe.md'])('does not flag %s', (name) => {
    expect(isExecutablePath(`C:\\tmp\\${name}`, 'win32')).toBe(false)
    expect(isExecutablePath(`/home/me/${name}`, 'linux')).toBe(false)
  })

  it('does not flag a file without an extension when nothing is known about it', () => {
    expect(isExecutablePath('/home/me/Makefile', 'linux')).toBe(false)
    expect(isExecutablePath('/home/me/Makefile', 'linux', null)).toBe(false)
    expect(isExecutablePath('C:\\tmp\\README', 'win32')).toBe(false)
  })

  it('flags an extensionless POSIX file with an execute bit', () => {
    expect(isExecutablePath('/home/me/run-me', 'linux', { isFile: true, mode: 0o100755 })).toBe(true)
    expect(isExecutablePath('/home/me/run-me', 'darwin', { isFile: true, mode: 0o100744 })).toBe(true)
  })

  it('does not flag an extensionless POSIX file without an execute bit, or a directory', () => {
    expect(isExecutablePath('/home/me/notes', 'linux', { isFile: true, mode: 0o100644 })).toBe(false)
    expect(isExecutablePath('/home/me/src', 'linux', { isFile: false, mode: 0o040755 })).toBe(false)
  })

  it('ignores mode bits on Windows', () => {
    expect(isExecutablePath('C:\\tmp\\README', 'win32', { isFile: true, mode: 0o100777 })).toBe(false)
  })

  it('ignores mode bits when the file has a (non-executable) extension', () => {
    expect(isExecutablePath('/home/me/x.txt', 'linux', { isFile: true, mode: 0o100755 })).toBe(false)
  })

  it('sees through Windows trailing dots / spaces and alternate data streams', () => {
    expect(isExecutablePath('C:\\tmp\\x.bat.', 'win32')).toBe(true)
    expect(isExecutablePath('C:\\tmp\\x.bat. . ', 'win32')).toBe(true)
    expect(isExecutablePath('C:\\tmp\\x.bat::$DATA', 'win32')).toBe(true)
    expect(isExecutablePath('C:/tmp/x.exe', 'win32')).toBe(true)
  })
})

describe('fileUrlToLocalPath', () => {
  it('keeps the existing file:/// conversion (drive letter, percent-decoding)', () => {
    expect(fileUrlToLocalPath('file:///C:/Users/me/my%20x.bat', 'win32')).toBe('C:/Users/me/my x.bat')
    expect(fileUrlToLocalPath('file:///home/me/x.sh', 'linux')).toBe('/home/me/x.sh')
  })

  it('accepts other spellings of a local file URL', () => {
    expect(fileUrlToLocalPath('FILE:///C:/x.bat', 'win32')).toBe('C:/x.bat')
    expect(fileUrlToLocalPath('file://localhost/C:/x.bat', 'win32')).toBe('C:/x.bat')
    expect(fileUrlToLocalPath('file:/home/me/x.sh', 'linux')).toBe('/home/me/x.sh')
  })

  it('maps a host to a UNC path on Windows and refuses it elsewhere', () => {
    expect(fileUrlToLocalPath('file://server/share/x.bat', 'win32')).toBe('\\\\server\\share\\x.bat')
    expect(fileUrlToLocalPath('file://server/share/x.sh', 'linux')).toBeNull()
  })

  it('returns null for something that is not a file URL', () => {
    expect(fileUrlToLocalPath('https://example.com/x.bat', 'win32')).toBeNull()
    expect(fileUrlToLocalPath('not a url', 'win32')).toBeNull()
  })
})

function fakeDeps(overrides: Partial<OpenExternalDeps> = {}) {
  const deps = {
    platform: 'win32' as NodeJS.Platform,
    openPath: vi.fn(async (_p: string) => ''),
    openExternal: vi.fn(async (_u: string) => {}),
    exists: vi.fn((_p: string) => true),
    stat: vi.fn((_p: string) => ({ isFile: true, mode: 0o100644 })),
    confirmExecutable: vi.fn(async (_p: string) => false),
    notifyNotFound: vi.fn((_p: string) => {}),
    logError: vi.fn((_m: string) => {}),
    ...overrides,
  }
  return deps
}

describe('handleOpenExternal', () => {
  it('asks before opening an executable, and does not open it on cancel', async () => {
    const deps = fakeDeps({ confirmExecutable: vi.fn(async () => false) })
    await expect(handleOpenExternal('file:///C:/tmp/x.bat', deps)).resolves.toBe('cancelled')
    expect(deps.confirmExecutable).toHaveBeenCalledWith('C:/tmp/x.bat')
    expect(deps.openPath).not.toHaveBeenCalled()
    expect(deps.openExternal).not.toHaveBeenCalled()
  })

  it('opens the executable once the user confirms', async () => {
    const deps = fakeDeps({ confirmExecutable: vi.fn(async () => true) })
    await expect(handleOpenExternal('file:///C:/tmp/x.EXE', deps)).resolves.toBe('opened')
    expect(deps.confirmExecutable).toHaveBeenCalledTimes(1)
    expect(deps.openPath).toHaveBeenCalledWith('C:/tmp/x.EXE')
  })

  it('opens a non-executable file directly, without a dialog', async () => {
    const deps = fakeDeps()
    await expect(handleOpenExternal('file:///C:/tmp/notes.txt', deps)).resolves.toBe('opened')
    expect(deps.confirmExecutable).not.toHaveBeenCalled()
    expect(deps.openPath).toHaveBeenCalledWith('C:/tmp/notes.txt')
  })

  it('asks for an extensionless POSIX file with an execute bit', async () => {
    const deps = fakeDeps({ platform: 'linux', stat: vi.fn(() => ({ isFile: true, mode: 0o100755 })) })
    await expect(handleOpenExternal('file:///home/me/run-me', deps)).resolves.toBe('cancelled')
    expect(deps.confirmExecutable).toHaveBeenCalledWith('/home/me/run-me')
    expect(deps.openPath).not.toHaveBeenCalled()
  })

  it('does not block an extensionless file whose mode cannot be read', async () => {
    const deps = fakeDeps({ platform: 'linux', stat: vi.fn(() => null) })
    await expect(handleOpenExternal('file:///home/me/run-me', deps)).resolves.toBe('opened')
    expect(deps.confirmExecutable).not.toHaveBeenCalled()
  })

  it('routes every spelling of a file URL through the file branch, never openExternal', async () => {
    for (const url of ['FILE:///C:/x.bat', 'file://localhost/C:/x.bat', 'file://server/share/x.bat', ' file:///C:/x.bat']) {
      const deps = fakeDeps()
      await expect(handleOpenExternal(url, deps)).resolves.toBe('cancelled')
      expect(deps.openExternal).not.toHaveBeenCalled()
      expect(deps.openPath).not.toHaveBeenCalled()
    }
  })

  it('refuses a file URL it cannot map to a local path, without openExternal', async () => {
    const deps = fakeDeps({ platform: 'linux' })
    await expect(handleOpenExternal('file://server/share/x.sh', deps)).resolves.toBe('invalid')
    expect(deps.openExternal).not.toHaveBeenCalled()
    expect(deps.openPath).not.toHaveBeenCalled()
    expect(deps.logError).toHaveBeenCalledTimes(1)
  })

  it('reports a missing file without a confirm dialog', async () => {
    const deps = fakeDeps({ exists: vi.fn(() => false) })
    await expect(handleOpenExternal('file:///C:/tmp/gone.bat', deps)).resolves.toBe('not-found')
    expect(deps.notifyNotFound).toHaveBeenCalledWith('C:/tmp/gone.bat')
    expect(deps.confirmExecutable).not.toHaveBeenCalled()
    expect(deps.openPath).not.toHaveBeenCalled()
  })

  it('logs and reports an openPath failure', async () => {
    const deps = fakeDeps({ openPath: vi.fn(async () => 'no app') })
    await expect(handleOpenExternal('file:///C:/tmp/notes.txt', deps)).resolves.toBe('failed')
    expect(deps.logError).toHaveBeenCalledTimes(1)
  })

  it.each(['https://example.com/x.bat', 'http://127.0.0.1:8080/', 'mailto:a@b.c'])('sends %s to openExternal unchanged', async (url) => {
    const deps = fakeDeps()
    await expect(handleOpenExternal(url, deps)).resolves.toBe('opened')
    expect(deps.openExternal).toHaveBeenCalledWith(url)
    expect(deps.openPath).not.toHaveBeenCalled()
    expect(deps.confirmExecutable).not.toHaveBeenCalled()
  })

  it.each([
    'ms-msdt:/id PCWDiagnostic /skip force',
    'MS-MSDT:/id PCWDiagnostic',
    'search-ms:query=x&crumb=location:\\\\attacker\\share',
    'ms-settings:privacy',
    'javascript:alert(1)',
    'data:text/html,<script>alert(1)</script>',
    'vbscript:msgbox(1)',
    'tel:+15551234',
    'unknown-scheme://payload',
    ' https://example.com/',
    'not a url',
  ])('refuses %s without opening anything, logging only the scheme', async (url) => {
    const deps = fakeDeps()
    const result = await handleOpenExternal(url, deps)
    expect(['blocked', 'invalid']).toContain(result)
    expect(deps.openExternal).not.toHaveBeenCalled()
    expect(deps.openPath).not.toHaveBeenCalled()
    expect(deps.logError).toHaveBeenCalledTimes(1)
    const logged = vi.mocked(deps.logError).mock.calls[0][0] as string
    expect(logged).not.toContain('PCWDiagnostic')
    expect(logged).not.toContain('attacker')
    expect(logged).not.toContain('payload')
  })

  it('reports a disallowed scheme as blocked', async () => {
    const deps = fakeDeps()
    await expect(handleOpenExternal('ms-msdt:/id x', deps)).resolves.toBe('blocked')
    expect(vi.mocked(deps.logError).mock.calls[0][0]).toContain('ms-msdt:')
  })

  it.each(['HTTPS://Example.com/Docs', 'mailto:a@b.c?subject=hi'])('keeps opening %s', async (url) => {
    const deps = fakeDeps()
    await expect(handleOpenExternal(url, deps)).resolves.toBe('opened')
    expect(deps.openExternal).toHaveBeenCalledWith(url)
  })
})

describe('isAllowedExternalUrl', () => {
  it.each(['https://example.com', 'http://localhost:5173/', 'HTTP://x.y', 'mailto:a@b.c'])('allows %s', (url) => {
    expect(isAllowedExternalUrl(url)).toBe(true)
  })

  it.each([
    'ms-msdt:/id x', 'MS-MSDT:/id x', 'search-ms:query=x', 'ms-appinstaller:?source=x', 'javascript:alert(1)',
    'data:text/html,hi', 'vbscript:x', 'file:///C:/x.bat', 'tel:123', 'ftp://x.y/', 'x-unknown:1',
    '\thttps://example.com', ' https://example.com', 'https:', '', 'nonsense',
  ])('refuses %s', (url) => {
    expect(isAllowedExternalUrl(url)).toBe(false)
  })

  it('refuses a non-string', () => {
    expect(isAllowedExternalUrl(undefined as unknown as string)).toBe(false)
    expect(isAllowedExternalUrl(42 as unknown as string)).toBe(false)
  })
})

function fakePathDeps(overrides: Partial<OpenPathDeps> = {}) {
  return {
    platform: 'win32' as NodeJS.Platform,
    openPath: vi.fn(async (_p: string) => ''),
    stat: vi.fn((_p: string) => ({ isFile: true, mode: 0o100644 }) as { isFile: boolean; mode: number } | null),
    confirmExecutable: vi.fn(async (_p: string) => false),
    logError: vi.fn((_m: string) => {}),
    ...overrides,
  }
}

describe('handleOpenPath', () => {
  it('asks before opening an executable file and does not open it on cancel', async () => {
    const deps = fakePathDeps()
    await expect(handleOpenPath('C:\\tmp\\x.bat', deps)).resolves.toBe('cancelled')
    expect(deps.confirmExecutable).toHaveBeenCalledWith('C:\\tmp\\x.bat')
    expect(deps.openPath).not.toHaveBeenCalled()
  })

  it('opens an executable file once the user chooses Open', async () => {
    const deps = fakePathDeps({ confirmExecutable: vi.fn(async () => true) })
    await expect(handleOpenPath('C:\\tmp\\setup.EXE', deps)).resolves.toBe('opened')
    expect(deps.openPath).toHaveBeenCalledWith('C:\\tmp\\setup.EXE')
  })

  it('asks for an extensionless POSIX file with an execute bit', async () => {
    const deps = fakePathDeps({ platform: 'linux', stat: vi.fn(() => ({ isFile: true, mode: 0o100755 })) })
    await expect(handleOpenPath('/home/u/run-me', deps)).resolves.toBe('cancelled')
    expect(deps.openPath).not.toHaveBeenCalled()
  })

  it('opens an ordinary file directly', async () => {
    const deps = fakePathDeps()
    await expect(handleOpenPath('C:\\tmp\\notes.txt', deps)).resolves.toBe('opened')
    expect(deps.confirmExecutable).not.toHaveBeenCalled()
    expect(deps.openPath).toHaveBeenCalledWith('C:\\tmp\\notes.txt')
  })

  it.each([
    ['win32', 'C:\\work\\three.js'],
    ['win32', 'D:\\ForgejoGit\\repo'],
    ['win32', '/home/u/remote-workspace'],
    ['linux', '/home/u/project.sh'],
    ['darwin', '/Users/u/logs'],
  ] as const)('opens a %s folder %s directly, whatever its name', async (platform, dir) => {
    const deps = fakePathDeps({ platform, stat: vi.fn(() => ({ isFile: false, mode: 0o40755 })) })
    await expect(handleOpenPath(dir, deps)).resolves.toBe('opened')
    expect(deps.confirmExecutable).not.toHaveBeenCalled()
    expect(deps.openPath).toHaveBeenCalledWith(dir)
  })

  it('asks before opening a macOS .app bundle (a folder the OS launches)', async () => {
    const deps = fakePathDeps({ platform: 'darwin', stat: vi.fn(() => ({ isFile: false, mode: 0o40755 })) })
    await expect(handleOpenPath('/Users/u/Downloads/Evil.app', deps)).resolves.toBe('cancelled')
    expect(deps.openPath).not.toHaveBeenCalled()
  })

  it('asks by extension when the path cannot be stat-ed', async () => {
    const deps = fakePathDeps({ stat: vi.fn(() => null) })
    await expect(handleOpenPath('\\\\server\\share\\x.cmd', deps)).resolves.toBe('cancelled')
    expect(deps.openPath).not.toHaveBeenCalled()
  })

  it.each(['ms-msdt:/id x', 'search-ms:query=x', 'https://example.com', 'relative\\x.txt', '', '   '])('refuses %s (not an absolute local path)', async (p) => {
    const deps = fakePathDeps()
    await expect(handleOpenPath(p, deps)).resolves.toBe('invalid')
    expect(deps.openPath).not.toHaveBeenCalled()
    expect(deps.confirmExecutable).not.toHaveBeenCalled()
  })

  it('refuses a non-string path', async () => {
    const deps = fakePathDeps()
    await expect(handleOpenPath(undefined as unknown as string, deps)).resolves.toBe('invalid')
    expect(deps.openPath).not.toHaveBeenCalled()
  })

  it('logs and reports an openPath failure', async () => {
    const deps = fakePathDeps({ openPath: vi.fn(async () => 'no app') })
    await expect(handleOpenPath('C:\\tmp\\notes.txt', deps)).resolves.toBe('failed')
    expect(deps.logError).toHaveBeenCalledTimes(1)
  })
})

describe('executable confirm dialog', () => {
  it('defaults to Cancel and maps Esc to Cancel', () => {
    const opts = buildExecutableConfirmDialog('C:\\tmp\\x.bat', 'win32', 'en')
    expect(opts.defaultId).toBe(EXECUTABLE_CONFIRM_CANCEL_INDEX)
    expect(opts.cancelId).toBe(EXECUTABLE_CONFIRM_CANCEL_INDEX)
    expect(opts.buttons[EXECUTABLE_CONFIRM_CANCEL_INDEX]).toBe('Cancel')
    expect(opts.buttons[EXECUTABLE_CONFIRM_OPEN_INDEX]).toBe('Open')
    expect(opts.type).toBe('warning')
  })

  it('names the file in the message and the full path in the detail', () => {
    const opts = buildExecutableConfirmDialog('C:/tmp/sub/x.bat', 'win32', 'zh-TW')
    expect(opts.message).toContain('x.bat')
    expect(opts.message).not.toContain('C:/tmp')
    expect(opts.detail).toContain('C:/tmp/sub/x.bat')
    expect(opts.buttons).toEqual(['取消', '開啟'])
  })

  it.each([
    ['en', 'en.json'],
    ['zh-TW', 'zh-TW.json'],
    ['zh-CN', 'zh-CN.json'],
  ])('main-side strings for %s match src/locales/%s', (lang, file) => {
    const locale = JSON.parse(fs.readFileSync(path.resolve(__dirname, '../../src/locales', file), 'utf8'))
    expect(getExecutableConfirmStrings(lang)).toEqual(locale.openExecutableConfirm)
  })

  it('falls back to English for an unknown or missing language', () => {
    expect(getExecutableConfirmStrings(undefined).open).toBe('Open')
    expect(getExecutableConfirmStrings('ja').open).toBe('Open')
  })
})

// Wiring guard: the IPC handler must go through handleOpenExternal (decision in main).
describe('main.ts wiring', () => {
  const mainSource = fs.readFileSync(path.resolve(__dirname, '../main.ts'), 'utf8')

  it('shell:open-external delegates to handleOpenExternal', () => {
    const handler = mainSource.slice(mainSource.indexOf("ipcMain.handle('shell:open-external'"))
    expect(handler.length).toBeGreaterThan(0)
    expect(handler.slice(0, 400)).toContain('handleOpenExternal(')
  })

  it('shell:open-path delegates to handleOpenPath', () => {
    const handler = mainSource.slice(mainSource.indexOf("ipcMain.handle('shell:open-path'"))
    expect(handler.length).toBeGreaterThan(0)
    expect(handler.slice(0, 200)).toContain('handleOpenPath(')
  })
})

// T1109 (U-191: A): macro-enabled Office files get the same main-side confirm, worded for macros.
describe('macro-enabled Office files (T1109)', () => {
  const MACRO_EXTS = ['.xlsm', '.xltm', '.xlam', '.docm', '.dotm', '.pptm', '.potm', '.ppsm', '.ppam', '.sldm']

  it('lists exactly the agreed extensions', () => {
    expect([...MACRO_OFFICE_EXTENSIONS].sort()).toEqual([...MACRO_EXTS].sort())
  })

  it.each(MACRO_EXTS)('flags %s on every platform, in any case', (ext) => {
    expect(isMacroOfficePath(`C:\\tmp\\a${ext}`, 'win32')).toBe(true)
    expect(isMacroOfficePath(`C:\\tmp\\A${ext.toUpperCase()}`, 'win32')).toBe(true)
    expect(isMacroOfficePath(`/home/me/a${ext}`, 'linux')).toBe(true)
    expect(isMacroOfficePath(`/Users/me/A${ext.toUpperCase()}`, 'darwin')).toBe(true)
  })

  it('sees through a Windows alternate data stream and trailing dots / spaces', () => {
    expect(isMacroOfficePath('C:\\tmp\\a.xlsm:stream', 'win32')).toBe(true)
    expect(isMacroOfficePath('C:\\tmp\\a.xlsm::$DATA', 'win32')).toBe(true)
    expect(isMacroOfficePath('C:\\tmp\\a.docm.', 'win32')).toBe(true)
    expect(isMacroOfficePath('C:\\tmp\\a.pptm. . ', 'win32')).toBe(true)
  })

  it.each(['a.xlsx', 'a.docx', 'a.pptx', 'a.xls', 'a.doc', 'a.ppt', 'a.xlsb', 'a.pdf', 'a.xlsm.txt', 'xlsm'])('does not flag %s', (name) => {
    expect(isMacroOfficePath(`C:\\tmp\\${name}`, 'win32')).toBe(false)
    expect(isMacroOfficePath(`/home/me/${name}`, 'linux')).toBe(false)
    expect(requiresOpenConfirm(`C:\\tmp\\${name}`, 'win32')).toBe(false)
  })

  it('does not change what counts as an executable', () => {
    expect(isExecutablePath('C:\\tmp\\a.xlsm', 'win32')).toBe(false)
    expect(requiresOpenConfirm('C:\\tmp\\a.xlsm', 'win32')).toBe(true)
    expect(requiresOpenConfirm('C:\\tmp\\a.bat', 'win32')).toBe(true)
    expect(requiresOpenConfirm('/home/me/run-me', 'linux', { isFile: true, mode: 0o100755 })).toBe(true)
  })

  it.each([
    'C:\\tmp\\a.xlsm',
    'C:\\tmp\\A.DOCM',
    'C:\\tmp\\a.xlsm:stream',
  ])('shell:open-path asks before %s and does not open it on cancel', async (p) => {
    const deps = fakePathDeps()
    await expect(handleOpenPath(p, deps)).resolves.toBe('cancelled')
    expect(deps.confirmExecutable).toHaveBeenCalledWith(p)
    expect(deps.openPath).not.toHaveBeenCalled()
  })

  it('shell:open-path opens a macro-enabled file once the user chooses Open', async () => {
    const deps = fakePathDeps({ confirmExecutable: vi.fn(async () => true) })
    await expect(handleOpenPath('C:\\tmp\\a.xlsm', deps)).resolves.toBe('opened')
    expect(deps.openPath).toHaveBeenCalledWith('C:\\tmp\\a.xlsm')
  })

  it('shell:open-path opens a plain a.xlsx without asking', async () => {
    const deps = fakePathDeps()
    await expect(handleOpenPath('C:\\tmp\\a.xlsx', deps)).resolves.toBe('opened')
    expect(deps.confirmExecutable).not.toHaveBeenCalled()
    expect(deps.openPath).toHaveBeenCalledWith('C:\\tmp\\a.xlsx')
  })

  it('shell:open-path opens a folder named like a macro file directly', async () => {
    const deps = fakePathDeps({ stat: vi.fn(() => ({ isFile: false, mode: 0o40755 })) })
    await expect(handleOpenPath('C:\\tmp\\report.xlsm', deps)).resolves.toBe('opened')
    expect(deps.confirmExecutable).not.toHaveBeenCalled()
  })

  it('shell:open-path asks by extension when the macro file cannot be stat-ed', async () => {
    const deps = fakePathDeps({ stat: vi.fn(() => null) })
    await expect(handleOpenPath('\\\\server\\share\\a.pptm', deps)).resolves.toBe('cancelled')
    expect(deps.openPath).not.toHaveBeenCalled()
  })

  it('shell:open-external asks before a file: URL to a macro-enabled file', async () => {
    const deps = fakeDeps()
    await expect(handleOpenExternal('file:///C:/tmp/A.DOCM', deps)).resolves.toBe('cancelled')
    expect(deps.confirmExecutable).toHaveBeenCalledWith('C:/tmp/A.DOCM')
    expect(deps.openPath).not.toHaveBeenCalled()
  })

  it('shell:open-external opens a file: URL to a plain a.xlsx without asking', async () => {
    const deps = fakeDeps()
    await expect(handleOpenExternal('file:///C:/tmp/a.xlsx', deps)).resolves.toBe('opened')
    expect(deps.confirmExecutable).not.toHaveBeenCalled()
    expect(deps.openPath).toHaveBeenCalledWith('C:/tmp/a.xlsx')
  })

  it('uses the macro wording for a macro-enabled file and keeps buttons / defaults', () => {
    const opts = buildExecutableConfirmDialog('C:\\tmp\\sub\\a.xlsm:stream', 'win32', 'zh-TW')
    expect(opts.title).toBe(getMacroOfficeConfirmStrings('zh-TW').title)
    expect(opts.message).toContain('a.xlsm:stream')
    expect(opts.detail).toContain('C:\\tmp\\sub\\a.xlsm:stream')
    expect(opts.buttons).toEqual(['取消', '開啟'])
    expect(opts.defaultId).toBe(EXECUTABLE_CONFIRM_CANCEL_INDEX)
    expect(opts.cancelId).toBe(EXECUTABLE_CONFIRM_CANCEL_INDEX)
    expect(opts.type).toBe('warning')
  })

  it('keeps the executable wording for an executable', () => {
    expect(buildExecutableConfirmDialog('C:\\tmp\\x.bat', 'win32', 'en').title).toBe(getExecutableConfirmStrings('en').title)
    expect(buildExecutableConfirmDialog('C:\\tmp\\x.bat', 'win32', 'en').title).not.toBe(getMacroOfficeConfirmStrings('en').title)
  })

  it.each([
    ['en', 'en.json'],
    ['zh-TW', 'zh-TW.json'],
    ['zh-CN', 'zh-CN.json'],
  ])('main-side macro strings for %s match src/locales/%s', (lang, file) => {
    const locale = JSON.parse(fs.readFileSync(path.resolve(__dirname, '../../src/locales', file), 'utf8'))
    expect(getMacroOfficeConfirmStrings(lang)).toEqual(locale.openMacroOfficeConfirm)
  })

  it('falls back to English macro wording for an unknown or missing language', () => {
    expect(getMacroOfficeConfirmStrings(undefined).title).toBe('Open macro-enabled Office file')
    expect(getMacroOfficeConfirmStrings('ja').open).toBe('Open')
  })
})

// T1131 / BUG-280: shell:show-item-in-folder — the file manager at the item's folder, item selected.
describe('isAbsoluteLocalPath (T1131)', () => {
  it.each([
    ['win32', 'C:\\tmp\\notes.md'],
    ['win32', 'D:/sample-repo/README.md'],
    ['win32', '\\\\server\\share\\a.txt'],
    ['linux', '/home/u/notes.md'],
    ['darwin', '/Users/u/notes.md'],
  ] as const)('accepts a %s absolute path %s', (platform, p) => {
    expect(isAbsoluteLocalPath(p, platform)).toBe(true)
  })

  it.each([
    ['win32', 'relative\\x.md'],
    ['win32', 'x.md'],
    ['win32', ''],
    ['win32', 'ms-msdt:/id x'],
    ['linux', 'relative/x.md'],
    ['linux', ''],
    ['linux', 'C:\\tmp\\x.md'],
  ] as const)('refuses a %s path %j', (platform, p) => {
    expect(isAbsoluteLocalPath(p, platform)).toBe(false)
  })

  it('refuses a non-string', () => {
    expect(isAbsoluteLocalPath(undefined, 'win32')).toBe(false)
    expect(isAbsoluteLocalPath(42, 'linux')).toBe(false)
  })
})

describe('handleShowItemInFolder (T1131)', () => {
  function fakeShowDeps(overrides: Partial<ShowItemInFolderDeps> = {}): ShowItemInFolderDeps {
    return {
      platform: 'win32',
      showItemInFolder: vi.fn(),
      logError: vi.fn(),
      ...overrides,
    }
  }

  it('shows an absolute file in the file manager', () => {
    const deps = fakeShowDeps()
    expect(handleShowItemInFolder('C:\\tmp\\notes.md', deps)).toBe('shown')
    expect(deps.showItemInFolder).toHaveBeenCalledTimes(1)
    expect(deps.showItemInFolder).toHaveBeenCalledWith('C:\\tmp\\notes.md')
    expect(deps.logError).not.toHaveBeenCalled()
  })

  it('never asks, even for an executable (it does not open the file)', () => {
    const deps = fakeShowDeps()
    expect(handleShowItemInFolder('C:\\tmp\\setup.exe', deps)).toBe('shown')
    expect(deps.showItemInFolder).toHaveBeenCalledWith('C:\\tmp\\setup.exe')
  })

  it('accepts a POSIX absolute path on linux', () => {
    const deps = fakeShowDeps({ platform: 'linux' })
    expect(handleShowItemInFolder('/home/u/notes.md', deps)).toBe('shown')
    expect(deps.showItemInFolder).toHaveBeenCalledWith('/home/u/notes.md')
  })

  it.each(['relative\\notes.md', 'notes.md', '', 'search-ms:query=x', 'https://example.com'])('refuses %j and logs without the path', (p) => {
    const deps = fakeShowDeps()
    expect(handleShowItemInFolder(p, deps)).toBe('invalid')
    expect(deps.showItemInFolder).not.toHaveBeenCalled()
    expect(deps.logError).toHaveBeenCalledTimes(1)
    const logged = (deps.logError as ReturnType<typeof vi.fn>).mock.calls[0][0] as string
    expect(logged).toBe('[shell:show-item-in-folder] refused a path that is not absolute')
  })

  it('refuses a non-string path', () => {
    const deps = fakeShowDeps()
    expect(handleShowItemInFolder(undefined as unknown as string, deps)).toBe('invalid')
    expect(deps.showItemInFolder).not.toHaveBeenCalled()
  })
})

describe('shell:show-item-in-folder wiring (T1131)', () => {
  const mainSource = fs.readFileSync(path.resolve(__dirname, '../main.ts'), 'utf8')
  const channel = 'shell:show-item-in-folder'

  it('main.ts answers it with ipcMain.handle through handleShowItemInFolder and shell.showItemInFolder', () => {
    const at = mainSource.indexOf(`ipcMain.handle('${channel}'`)
    expect(at).toBeGreaterThan(0)
    const handler = mainSource.slice(at, at + 400)
    expect(handler).toContain('handleShowItemInFolder(')
    expect(handler).toContain('shell.showItemInFolder(')
    expect(mainSource.split(`'${channel}'`).length - 1).toBe(1)
  })

  it('is local only: not registered, not proxied, not a helper channel', () => {
    expect(mainSource).not.toContain(`registerHandler('${channel}'`)
    expect(PROXIED_CHANNELS.has(channel)).toBe(false)
    expect(Object.prototype.hasOwnProperty.call(HELPER_CHANNEL_ROLES, channel)).toBe(false)
  })

  it('shell:open-path still delegates to handleOpenPath with shell.openPath', () => {
    const at = mainSource.indexOf("ipcMain.handle('shell:open-path'")
    expect(mainSource.slice(at, at + 300)).toContain('shell.openPath(')
  })
})

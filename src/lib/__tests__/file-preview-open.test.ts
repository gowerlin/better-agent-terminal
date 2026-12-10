/**
 * T1109 (reference: external PR #41): which files the preview card offers to open with the
 * system app. UI only — the main process (`handleOpenPath`) still confirms executables and
 * macro-enabled Office files.
 */
import { describe, expect, it } from 'vitest'
import { canOpenWithSystemApp, formatFileSize, pathBasename, pathParentDir, SYSTEM_OPEN_EXTENSIONS } from '../file-preview-open'

describe('canOpenWithSystemApp', () => {
  it.each([
    'report.xlsx', 'old.xls', 'data.csv', 'sheet.ods',
    'spec.docx', 'old.doc', 'notes.odt', 'letter.rtf',
    'deck.pptx', 'old.ppt', 'slides.odp',
    'manual.pdf',
    'a.png', 'a.JPG', 'a.jpeg', 'a.gif', 'a.webp', 'a.bmp', 'a.svg', 'a.tif', 'a.TIFF',
  ])('offers %s', (name) => {
    expect(canOpenWithSystemApp(name)).toBe(true)
    expect(canOpenWithSystemApp(`D:\\work\\out\\${name}`)).toBe(true)
    expect(canOpenWithSystemApp(`/home/u/out/${name}`)).toBe(true)
  })

  it.each([
    // executables and scripts
    'setup.exe', 'run.bat', 'run.cmd', 'x.ps1', 'x.vbs', 'x.js', 'x.sh', 'x.msi', 'x.lnk', 'x.hta', 'x.jar', 'x.app',
    // macro-enabled Office
    'a.xlsm', 'a.xltm', 'a.xlam', 'a.docm', 'a.dotm', 'a.pptm', 'a.potm', 'a.ppsm', 'a.ppam', 'a.sldm', 'A.XLSM', 'A.DOCM',
    // others
    'archive.zip', 'model.bin', 'Makefile', 'noext', '.xlsx', 'a.pdf.exe',
  ])('does not offer %s', (name) => {
    expect(canOpenWithSystemApp(name)).toBe(false)
  })

  it('does not offer a name with an alternate data stream or trailing dots / spaces', () => {
    expect(canOpenWithSystemApp('C:\\tmp\\a.exe:x.pdf')).toBe(false)
    expect(canOpenWithSystemApp('C:\\tmp\\a.xlsm:x.xlsx')).toBe(false)
    expect(canOpenWithSystemApp('C:\\tmp\\a.pdf.')).toBe(false)
    expect(canOpenWithSystemApp('C:\\tmp\\a.pdf ')).toBe(false)
  })

  it('never lists a macro-enabled Office extension', () => {
    for (const ext of ['xlsm', 'xltm', 'xlam', 'docm', 'dotm', 'pptm', 'potm', 'ppsm', 'ppam', 'sldm']) {
      expect(SYSTEM_OPEN_EXTENSIONS.has(ext)).toBe(false)
    }
  })
})

describe('path helpers', () => {
  it.each([
    ['D:/sample-repo/out/report.xlsx', 'D:/sample-repo/out'],
    ['D:\\sample-repo\\out\\report.xlsx', 'D:\\sample-repo\\out'],
    ['C:\\report.xlsx', 'C:\\'],
    ['C:/report.xlsx', 'C:/'],
    ['/home/u/report.xlsx', '/home/u'],
    ['/report.xlsx', '/'],
    ['\\\\server\\share\\report.xlsx', '\\\\server\\share'],
  ])('parent of %s is %s', (p, parent) => {
    expect(pathParentDir(p)).toBe(parent)
  })

  it('takes the basename of either separator', () => {
    expect(pathBasename('D:\\a\\b.xlsx')).toBe('b.xlsx')
    expect(pathBasename('/a/b.xlsx')).toBe('b.xlsx')
  })
})

describe('formatFileSize', () => {
  it.each([
    [0, '0 B'],
    [512, '512 B'],
    [1536, '1.5 KB'],
    [20 * 1024, '20 KB'],
    [5 * 1024 * 1024, '5.0 MB'],
    [1.25 * 1024 * 1024 * 1024, '1.3 GB'],
  ])('%d bytes → %s', (bytes, text) => {
    expect(formatFileSize(bytes)).toBe(text)
  })

  it('returns an empty string for an invalid size', () => {
    expect(formatFileSize(-1)).toBe('')
    expect(formatFileSize(Number.NaN)).toBe('')
  })
})

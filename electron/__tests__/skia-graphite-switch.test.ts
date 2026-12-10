// @vitest-environment node
/**
 * T0669 / BUG-164 → T1098 / BUG-269: macOS keeps Skia Graphite by default. Order (darwin only):
 * env `BAT_SKIA_GRAPHITE` (`0` disables, `1` keeps it) → Settings `disableSkiaGraphite` → not
 * disabled. Windows / Linux get no switch and never read the setting. main.ts must keep a single
 * `disable-features` switch — a second one would replace `disable-features=ServiceWorker`.
 * main.ts also tells every window when the GPU process died, so visible terminals redraw.
 */
import * as fs from 'fs'
import * as os from 'os'
import * as path from 'path'
import { describe, expect, it, vi } from 'vitest'
import {
  decideSkiaGraphite,
  formatSkiaGraphiteDecision,
  readSkiaGraphiteSetting,
  SKIA_GRAPHITE_ENV,
  SKIA_GRAPHITE_SETTING,
} from '../gpu-status-log'

const setting = (value: boolean | undefined) => () => value

describe('decideSkiaGraphite', () => {
  it('names the env and the settings key', () => {
    expect(SKIA_GRAPHITE_ENV).toBe('BAT_SKIA_GRAPHITE')
    expect(SKIA_GRAPHITE_SETTING).toBe('disableSkiaGraphite')
  })

  it('darwin → not disabled by default (no env, setting unset)', () => {
    expect(decideSkiaGraphite('darwin', {})).toEqual({ disable: false, source: 'default' })
    expect(decideSkiaGraphite('darwin', {}, setting(undefined))).toEqual({ disable: false, source: 'default' })
  })

  it('darwin + BAT_SKIA_GRAPHITE=0 → disabled; =1 → not disabled', () => {
    expect(decideSkiaGraphite('darwin', { BAT_SKIA_GRAPHITE: '0' })).toEqual({ disable: true, source: 'env' })
    expect(decideSkiaGraphite('darwin', { BAT_SKIA_GRAPHITE: ' 0 ' })).toEqual({ disable: true, source: 'env' })
    expect(decideSkiaGraphite('darwin', { BAT_SKIA_GRAPHITE: '1' })).toEqual({ disable: false, source: 'env' })
    expect(decideSkiaGraphite('darwin', { BAT_SKIA_GRAPHITE: ' 1 ' })).toEqual({ disable: false, source: 'env' })
  })

  it('darwin + setting on / off', () => {
    expect(decideSkiaGraphite('darwin', {}, setting(true))).toEqual({ disable: true, source: 'setting' })
    expect(decideSkiaGraphite('darwin', {}, setting(false))).toEqual({ disable: false, source: 'setting' })
  })

  it('env wins over the setting, and then the setting is not read', () => {
    const on = vi.fn(() => true)
    const off = vi.fn(() => false)
    expect(decideSkiaGraphite('darwin', { BAT_SKIA_GRAPHITE: '1' }, on)).toEqual({ disable: false, source: 'env' })
    expect(decideSkiaGraphite('darwin', { BAT_SKIA_GRAPHITE: '0' }, off)).toEqual({ disable: true, source: 'env' })
    expect(on).not.toHaveBeenCalled()
    expect(off).not.toHaveBeenCalled()
  })

  it('other BAT_SKIA_GRAPHITE values are ignored → setting, then default', () => {
    for (const value of ['', 'true', 'false', 'yes', 'off']) {
      expect(decideSkiaGraphite('darwin', { BAT_SKIA_GRAPHITE: value })).toEqual({ disable: false, source: 'default' })
      expect(decideSkiaGraphite('darwin', { BAT_SKIA_GRAPHITE: value }, setting(true))).toEqual({ disable: true, source: 'setting' })
    }
  })

  it('a setting reader that throws → not disabled (default)', () => {
    const broken = () => { throw new Error('boom') }
    expect(decideSkiaGraphite('darwin', {}, broken)).toEqual({ disable: false, source: 'default' })
  })

  it('win32 / linux → never disabled and never read the setting, with or without env / setting', () => {
    for (const platform of ['win32', 'linux']) {
      const read = vi.fn(() => true)
      expect(decideSkiaGraphite(platform, {})).toEqual({ disable: false, source: 'not-darwin' })
      expect(decideSkiaGraphite(platform, { BAT_SKIA_GRAPHITE: '0' }, read)).toEqual({ disable: false, source: 'not-darwin' })
      expect(decideSkiaGraphite(platform, { BAT_SKIA_GRAPHITE: '1' }, read)).toEqual({ disable: false, source: 'not-darwin' })
      expect(decideSkiaGraphite(platform, {}, read)).toEqual({ disable: false, source: 'not-darwin' })
      expect(read).not.toHaveBeenCalled()
    }
  })

  it('startup log line names the decision and its source', () => {
    expect(formatSkiaGraphiteDecision(decideSkiaGraphite('darwin', {}), 'darwin'))
      .toBe('[gpu] skia graphite: not disabled (source=default; Settings or BAT_SKIA_GRAPHITE=0 disables it)')
    expect(formatSkiaGraphiteDecision(decideSkiaGraphite('darwin', { BAT_SKIA_GRAPHITE: '0' }), 'darwin'))
      .toBe('[gpu] skia graphite: disabled (source=env, BAT_SKIA_GRAPHITE=0, --disable-skia-graphite)')
    expect(formatSkiaGraphiteDecision(decideSkiaGraphite('darwin', { BAT_SKIA_GRAPHITE: '1' }), 'darwin'))
      .toBe('[gpu] skia graphite: not disabled (source=env, BAT_SKIA_GRAPHITE=1)')
    expect(formatSkiaGraphiteDecision(decideSkiaGraphite('darwin', {}, setting(true)), 'darwin'))
      .toBe('[gpu] skia graphite: disabled (source=setting, disableSkiaGraphite=true, --disable-skia-graphite)')
    expect(formatSkiaGraphiteDecision(decideSkiaGraphite('darwin', {}, setting(false)), 'darwin'))
      .toBe('[gpu] skia graphite: not disabled (source=setting, disableSkiaGraphite=false)')
    // Windows / Linux line unchanged since T0669
    expect(formatSkiaGraphiteDecision(decideSkiaGraphite('win32', {}), 'win32'))
      .toBe('[gpu] skia graphite: not disabled (platform=win32)')
  })
})

describe('readSkiaGraphiteSetting', () => {
  const fromText = (text: string) => (file: string) => {
    expect(path.basename(file)).toBe('settings.json')
    return text
  }

  it('reads only a boolean disableSkiaGraphite', () => {
    expect(readSkiaGraphiteSetting('/u', fromText('{"disableSkiaGraphite":true}'))).toBe(true)
    expect(readSkiaGraphiteSetting('/u', fromText('{"disableSkiaGraphite":false,"loggingEnabled":true}'))).toBe(false)
    for (const text of ['{}', '{"disableSkiaGraphite":"true"}', '{"disableSkiaGraphite":1}', '{"disableSkiaGraphite":null}', 'null', '[]', '"x"']) {
      expect(readSkiaGraphiteSetting('/u', fromText(text))).toBeUndefined()
    }
  })

  it('bad JSON or an unreadable file → undefined (never throws)', () => {
    expect(readSkiaGraphiteSetting('/u', fromText('{not json'))).toBeUndefined()
    expect(readSkiaGraphiteSetting('/u', () => { throw new Error('ENOENT') })).toBeUndefined()
  })

  it('default reader: <userData>/settings.json on disk', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bat-skia-'))
    try {
      expect(readSkiaGraphiteSetting(dir)).toBeUndefined()
      fs.writeFileSync(path.join(dir, 'settings.json'), JSON.stringify({ disableSkiaGraphite: true }), 'utf-8')
      expect(readSkiaGraphiteSetting(dir)).toBe(true)
    } finally {
      fs.rmSync(dir, { recursive: true, force: true })
    }
  })
})

describe('main.ts command-line switches (source guard)', () => {
  const source = fs.readFileSync(path.resolve(__dirname, '..', 'main.ts'), 'utf-8')
  const count = (pattern: RegExp) => (source.match(pattern) ?? []).length

  it('exactly one disable-features switch, still ServiceWorker', () => {
    expect(count(/appendSwitch\(\s*['"]disable-features['"]/g)).toBe(1)
    expect(source).toContain("app.commandLine.appendSwitch('disable-features', 'ServiceWorker')")
  })

  it('disable-skia-graphite is appended only behind decideSkiaGraphite, at module load', () => {
    expect(count(/['"]disable-skia-graphite['"]/g)).toBe(1)
    expect(source).toContain(
      'const skiaGraphite = decideSkiaGraphite(process.platform, process.env, () => readSkiaGraphiteSetting(resolvedUserData))',
    )
    expect(source).toContain("if (skiaGraphite.disable) app.commandLine.appendSwitch('disable-skia-graphite')")
    expect(source).toContain('logger.log(formatSkiaGraphiteDecision(skiaGraphite, process.platform))')
    // before app.whenReady — switches appended later do not reach the GPU process
    expect(source.indexOf('decideSkiaGraphite(process.platform')).toBeLessThan(source.indexOf('app.whenReady()'))
  })

  it('the setting is read from the userData app-paths-bootstrap fixed (no getPath at that point)', () => {
    expect(source).toMatch(/import \{[^}]*\bresolvedUserData\b[^}]*\} from '\.\/app-paths-bootstrap'/)
  })

  it('a GPU child-process-gone is sent to every window with the crash count', () => {
    const handler = source.slice(source.indexOf("app.on('child-process-gone'"))
    const body = handler.slice(0, handler.indexOf('\n  })'))
    expect(body).toContain('const gpuCrash = gpuStatusLog.onChildProcessGone(details)')
    expect(body).toContain("if (details.type === 'GPU')")
    expect(body).toContain('for (const win of getAllWindows())')
    expect(body).toContain("win.webContents.send('system:gpu-process-gone', { crash: gpuCrash })")
  })
})

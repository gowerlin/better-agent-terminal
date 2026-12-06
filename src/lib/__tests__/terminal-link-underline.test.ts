/**
 * OSC 8 link underline style, checked against a real xterm 5.5.0 buffer: the cell attributes the
 * canvas renderer (`ext`) and the DOM renderer (`underlineStyle` / `underlineColor`) read.
 * Fails when an xterm upgrade moves the internals the patch relies on.
 */
import { afterAll, describe, expect, test, vi } from 'vitest'
import { Terminal } from '@xterm/xterm'
import {
  blendTerminalColor,
  DEFAULT_LINK_UNDERLINE,
  installLinkUnderlineStyle,
  linkUnderlineCssColor,
  normalizeLinkUnderlineSettings,
  setLinkUnderlineConfig,
  type LinkUnderlineSettings,
} from '../terminal-link-underline'

const ESC = '\x1b'
const ST = `${ESC}\\`
const osc8 = (uri: string, text: string) => `${ESC}]8;;${uri}${ST}${text}${ESC}]8;;${ST}`
const COLORS = { background: '#1f1d1a', foreground: '#dfdbc3' }
// cols 0-1: link; 3-4: link inside ESC[4m; 6: plain; 8: ESC[4m plain
const INPUT = `${osc8('file:///D:/a.md', 'AB')} ${ESC}[4m${osc8('file:///D:/b.md', 'CD')}${ESC}[24m E ${ESC}[4mF${ESC}[24m`

interface CellAttrs {
  urlId: number
  style: number
  styleBits: number
  color: number
  colorBits: number
  isUnderline: boolean
}

type InternalTerminal = {
  _core: { buffer: { lines: { get(y: number): { loadCell(x: number, cell: unknown): CellLike } }; getNullCell(): object } }
}
interface CellLike {
  extended: { urlId: number; underlineStyle: number; underlineColor: number; ext: number }
  isUnderline(): number
}

function attrs(terminal: Terminal, x: number): CellAttrs {
  const core = (terminal as unknown as InternalTerminal)._core
  const Cell = core.buffer.getNullCell().constructor as new () => unknown
  const cell = core.buffer.lines.get(0).loadCell(x, new Cell())
  const e = cell.extended
  return {
    urlId: e.urlId,
    style: e.underlineStyle,
    styleBits: (e.ext >>> 26) & 7,
    color: e.underlineColor >>> 0,
    colorBits: (e.ext & 0x3FFFFFF) >>> 0,
    isUnderline: !!cell.isUnderline(),
  }
}

async function written(): Promise<Terminal> {
  const terminal = new Terminal({ allowProposedApi: true, cols: 40, rows: 3 })
  expect(installLinkUnderlineStyle(terminal)).toBe(true)
  await new Promise<void>(resolve => terminal.write(INPUT, resolve))
  return terminal
}

function use(settings: Partial<LinkUnderlineSettings>) {
  setLinkUnderlineConfig({ ...DEFAULT_LINK_UNDERLINE, ...settings }, COLORS)
}

afterAll(() => use({}))

describe('normalizeLinkUnderlineSettings', () => {
  test('absent / malformed → dotted 35 %', () => {
    for (const raw of [undefined, null, 'x', {}, { style: 'wavy', strength: 'a' }]) {
      expect(normalizeLinkUnderlineSettings(raw)).toEqual({ style: 'dotted', strength: 35 })
    }
  })

  test('keeps a valid style and clamps / rounds the strength', () => {
    expect(normalizeLinkUnderlineSettings({ style: 'none', strength: 52.4 })).toEqual({ style: 'none', strength: 52 })
    expect(normalizeLinkUnderlineSettings({ style: 'default', strength: 0 })).toEqual({ style: 'default', strength: 10 })
    expect(normalizeLinkUnderlineSettings({ style: 'solid', strength: 400 })).toEqual({ style: 'solid', strength: 100 })
  })
})

describe('blendTerminalColor', () => {
  test('0 % = background, 100 % = foreground, in between rounded per channel', () => {
    expect(blendTerminalColor('#1f1d1a', '#dfdbc3', 0)).toBe(0x1f1d1a)
    expect(blendTerminalColor('#1f1d1a', '#dfdbc3', 100)).toBe(0xdfdbc3)
    expect(blendTerminalColor('#000', '#fff', 50)).toBe(0x808080)
  })

  test('non-hex colors → null; the CSS preview falls back to the foreground', () => {
    expect(blendTerminalColor('rgb(0,0,0)', '#fff', 50)).toBeNull()
    expect(linkUnderlineCssColor('transparent', '#dfdbc3', 35)).toBe('#dfdbc3')
    expect(linkUnderlineCssColor('#000000', '#ffffff', 50)).toBe('#808080')
  })
})

describe('installLinkUnderlineStyle on a real xterm', () => {
  test('dotted: a link gets a dotted underline in the blended color; other cells are untouched', async () => {
    use({ style: 'dotted', strength: 35 })
    const terminal = await written()
    const blended = blendTerminalColor(COLORS.background, COLORS.foreground, 35)!
    const link = attrs(terminal, 0)
    expect(link).toMatchObject({ style: 4, styleBits: 4, isUnderline: true })
    expect(link.urlId).toBeGreaterThan(0)
    expect(link.color).toBe((0x3000000 | blended) >>> 0)
    expect(link.colorBits).toBe((0x3000000 | blended) >>> 0)
    // the program's own ESC[4m stays a single underline in the text color, link or not
    expect(attrs(terminal, 3)).toMatchObject({ style: 1, styleBits: 1, color: 0, isUnderline: true })
    expect(attrs(terminal, 8)).toMatchObject({ urlId: 0, style: 1, styleBits: 1, color: 0, isUnderline: true })
    expect(attrs(terminal, 6)).toMatchObject({ urlId: 0, style: 0, styleBits: 0, isUnderline: false })
  })

  test('the style changes for cells already in the buffer (Settings applies live)', async () => {
    use({ style: 'dotted' })
    const terminal = await written()
    use({ style: 'none' })
    expect(attrs(terminal, 0)).toMatchObject({ style: 0, styleBits: 0, isUnderline: false })
    use({ style: 'solid', strength: 100 })
    expect(attrs(terminal, 0)).toMatchObject({ style: 1, styleBits: 1, color: (0x3000000 | 0xdfdbc3) >>> 0 })
    use({ style: 'dashed', strength: 50 })
    expect(attrs(terminal, 0)).toMatchObject({ style: 5, styleBits: 5 })
  })

  test('default = xterm 5.5 as shipped: every link dashed in the text color, even inside ESC[4m', async () => {
    use({ style: 'default' })
    const terminal = await written()
    expect(attrs(terminal, 0)).toMatchObject({ style: 5, styleBits: 5, color: 0, isUnderline: true })
    expect(attrs(terminal, 3)).toMatchObject({ style: 5, styleBits: 5 })
    expect(attrs(terminal, 6)).toMatchObject({ style: 0, isUnderline: false })
  })

  test('non-hex terminal colors: the underline keeps the text color', async () => {
    setLinkUnderlineConfig({ style: 'dotted', strength: 35 }, { background: 'transparent', foreground: '#dfdbc3' })
    const terminal = await written()
    expect(attrs(terminal, 0)).toMatchObject({ style: 4, styleBits: 4, color: 0, colorBits: 0 })
  })

  test('installing twice is a no-op; missing internals → false and a log, nothing thrown', () => {
    const terminal = new Terminal({ allowProposedApi: true, cols: 10, rows: 2 })
    expect(installLinkUnderlineStyle(terminal)).toBe(true)
    expect(installLinkUnderlineStyle(terminal)).toBe(true)
    const log = vi.fn()
    expect(installLinkUnderlineStyle({} as Terminal, log)).toBe(false)
    expect(log).toHaveBeenCalledWith(expect.stringContaining('xterm internals not found'))
  })
})

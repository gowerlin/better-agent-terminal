/**
 * OSC 8 link underline style (Settings → Appearance → Link underline).
 *
 * xterm 5.5 draws every OSC 8 link with a dashed underline in the text's own color:
 * `ExtendedAttrs.underlineStyle` returns 5 (dashed) whenever the cell has a `urlId`, and there is no
 * option for it. With Claude Code's links (FORCE_HYPERLINK=1) that underline runs under most file
 * names and hurts reading. This module replaces three `ExtendedAttrs` getters so a link without an
 * underline of its own gets the user's style and a color blended between the terminal background and
 * foreground (`strength` %), or no underline at all.
 *
 *   - Only cells with a `urlId` and no underline of their own change; an `ESC[4m` underline (link or
 *     not) is drawn as the program asked. Hovering still shows xterm's solid hover underline, the
 *     pointer and BAT's tooltip (terminal-file-links.ts).
 *   - The canvas renderer reads the packed `ext` value (it has its own AttributeData copy), the DOM
 *     renderer `underlineStyle` / `underlineColor`; all three getters are replaced.
 *   - The getters live on xterm's shared `ExtendedAttrs` class, so the style applies to every
 *     terminal in this renderer; `setLinkUnderlineConfig` changes it, each terminal then refreshes.
 *   - `default` = xterm's own behavior (the original getters).
 *   - 🔴 Reads xterm internals (`_core._inputHandler._curAttrData.extended`). If they are missing the
 *     patch is skipped and logged, and xterm keeps its dashed underline. Run
 *     src/lib/__tests__/terminal-link-underline.test.ts when upgrading xterm.
 */
import type { Terminal } from '@xterm/xterm'

export type LinkUnderlineStyle = 'default' | 'dotted' | 'dashed' | 'solid' | 'none'
export const LINK_UNDERLINE_STYLES: readonly LinkUnderlineStyle[] = ['dotted', 'dashed', 'solid', 'none', 'default']

export interface LinkUnderlineSettings {
  style: LinkUnderlineStyle
  /** Underline color between the terminal background (0) and foreground (100), in %. */
  strength: number
}

export const LINK_UNDERLINE_STRENGTH_MIN = 10
export const LINK_UNDERLINE_STRENGTH_MAX = 100
export const DEFAULT_LINK_UNDERLINE: LinkUnderlineSettings = { style: 'dotted', strength: 35 }

/** The only reader of `settings.terminalLinkUnderline`; absent / malformed → the default. */
export function normalizeLinkUnderlineSettings(raw: unknown): LinkUnderlineSettings {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>
  const style = LINK_UNDERLINE_STYLES.includes(r.style as LinkUnderlineStyle) ? r.style as LinkUnderlineStyle : DEFAULT_LINK_UNDERLINE.style
  const strength = typeof r.strength === 'number' && Number.isFinite(r.strength)
    ? Math.min(LINK_UNDERLINE_STRENGTH_MAX, Math.max(LINK_UNDERLINE_STRENGTH_MIN, Math.round(r.strength)))
    : DEFAULT_LINK_UNDERLINE.strength
  return { style, strength }
}

function parseHex(color: string): [number, number, number] | null {
  const m = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(color.trim())
  if (!m) return null
  const hex = m[1].length === 3 ? m[1].split('').map(c => c + c).join('') : m[1]
  return [0, 2, 4].map(i => parseInt(hex.slice(i, i + 2), 16)) as [number, number, number]
}

/** `strength` % of the way from `background` to `foreground`, as 0xRRGGBB; null if either is not `#rgb` / `#rrggbb`. */
export function blendTerminalColor(background: string, foreground: string, strength: number): number | null {
  const bg = parseHex(background)
  const fg = parseHex(foreground)
  if (!bg || !fg) return null
  const [r, g, b] = bg.map((v, i) => Math.round(v + (fg[i] - v) * strength / 100))
  return (r << 16) | (g << 8) | b
}

/** CSS color of the same blend (Settings preview); the foreground when the colors are not hex. */
export function linkUnderlineCssColor(background: string, foreground: string, strength: number): string {
  const rgb = blendTerminalColor(background, foreground, strength)
  return rgb === null ? foreground : `#${rgb.toString(16).padStart(6, '0')}`
}

// xterm's packed extended attributes (common/buffer/AttributeData.ts)
const STYLE_SHIFT = 26
const STYLE_MASK = 0x1C000000
const COLOR_MASK = 0x3FFFFFF // underline color incl. its color-mode bits
const COLOR_MODE_MASK = 0x3000000
const CM_RGB = 0x3000000
const XTERM_STYLE: Record<Exclude<LinkUnderlineStyle, 'default'>, number> = { solid: 1, dotted: 4, dashed: 5, none: 0 }

interface ActiveStyle {
  /** xterm underline style for links; null = xterm's own getters. */
  style: number | null
  /** 0xRRGGBB; null = the text color. */
  rgb: number | null
}

const active: ActiveStyle = { style: XTERM_STYLE[DEFAULT_LINK_UNDERLINE.style as 'dotted'], rgb: null }

/** Sets the style every patched terminal draws with; callers refresh their terminals afterwards. */
export function setLinkUnderlineConfig(settings: LinkUnderlineSettings, colors: { background: string; foreground: string }): void {
  active.style = settings.style === 'default' ? null : XTERM_STYLE[settings.style]
  active.rgb = blendTerminalColor(colors.background, colors.foreground, settings.strength)
}

interface ExtendedAttrsLike {
  _ext: number
  _urlId: number
}

const patched = new WeakSet<object>()

/**
 * Replaces the link underline getters on `terminal`'s xterm `ExtendedAttrs` class (once per class).
 * Returns false (and logs) when xterm's internals are not where xterm 5.5 keeps them.
 */
export function installLinkUnderlineStyle(terminal: Terminal, log: (msg: string) => void = () => {}): boolean {
  const extended = (terminal as unknown as { _core?: { _inputHandler?: { _curAttrData?: { extended?: object } } } })
    ._core?._inputHandler?._curAttrData?.extended
  const proto = extended ? Object.getPrototypeOf(extended) as object : null
  if (!proto) {
    log('[terminal-links] link underline style not applied: xterm internals not found')
    return false
  }
  if (patched.has(proto)) return true
  const styleDesc = Object.getOwnPropertyDescriptor(proto, 'underlineStyle')
  const colorDesc = Object.getOwnPropertyDescriptor(proto, 'underlineColor')
  const extDesc = Object.getOwnPropertyDescriptor(proto, 'ext')
  if (!styleDesc?.get || !styleDesc.set || !colorDesc?.get || !colorDesc.set || !extDesc?.get || !extDesc.set) {
    log('[terminal-links] link underline style not applied: xterm ExtendedAttrs accessors not found')
    return false
  }
  const origStyle = styleDesc.get
  const origColor = colorDesc.get
  const origExt = extDesc.get
  const ownStyle = (a: ExtendedAttrsLike) => (a._ext & STYLE_MASK) >> STYLE_SHIFT
  // a link the program did not underline itself
  const restyled = (a: ExtendedAttrsLike) => active.style !== null && !!a._urlId && ownStyle(a) === 0
  const linkColor = (a: ExtendedAttrsLike) => (a._ext & COLOR_MODE_MASK) !== 0 || active.rgb === null
    ? a._ext & COLOR_MASK
    : CM_RGB | active.rgb

  Object.defineProperty(proto, 'underlineStyle', {
    configurable: true,
    get(this: ExtendedAttrsLike) {
      if (active.style === null) return origStyle.call(this)
      return restyled(this) ? active.style : ownStyle(this)
    },
    set: styleDesc.set,
  })
  Object.defineProperty(proto, 'underlineColor', {
    configurable: true,
    get(this: ExtendedAttrsLike) {
      return restyled(this) && active.style ? linkColor(this) : origColor.call(this)
    },
    set: colorDesc.set,
  })
  Object.defineProperty(proto, 'ext', {
    configurable: true,
    get(this: ExtendedAttrsLike) {
      if (active.style === null) return origExt.call(this)
      if (!restyled(this)) return this._ext
      let value = (this._ext & ~STYLE_MASK) | (active.style << STYLE_SHIFT)
      if (active.style) value = (value & ~COLOR_MASK) | linkColor(this)
      return value
    },
    set: extDesc.set,
  })
  patched.add(proto)
  return true
}

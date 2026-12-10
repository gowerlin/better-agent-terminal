/**
 * T1099: the macOS app menu carries Hide / Hide Others / Show All so Cmd+H works;
 * other platforms keep their File menu unchanged.
 */
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { appMenuHideItems } from '../app-menu-hide'

describe('appMenuHideItems', () => {
  it('darwin: a separator, then hide / hideOthers / unhide roles', () => {
    expect(appMenuHideItems('darwin')).toEqual([
      { type: 'separator' },
      { role: 'hide' },
      { role: 'hideOthers' },
      { role: 'unhide' },
    ])
  })

  it.each(['win32', 'linux'] as const)('%s: no items', platform => {
    expect(appMenuHideItems(platform)).toEqual([])
  })
})

describe('buildMenu() wiring (source guard)', () => {
  const src = readFileSync(resolve(__dirname, '../main.ts'), 'utf8')
  const start = src.indexOf('function buildMenu()')
  const body = src.slice(start, src.indexOf('Menu.setApplicationMenu(menu)', start))
  // First submenu = the app menu on macOS (File elsewhere): up to the Edit menu.
  const firstSubmenu = body.slice(body.indexOf('submenu: ['), body.indexOf("label: 'Edit'"))

  it('spreads the items once, in the first submenu, just above the separator and Quit', () => {
    expect(start).toBeGreaterThan(-1)
    expect(body.match(/appMenuHideItems\(/g)).toHaveLength(1)
    const hide = firstSubmenu.indexOf('...appMenuHideItems(process.platform),')
    const quit = firstSubmenu.indexOf("{ role: 'quit' }")
    expect(hide).toBeGreaterThan(-1)
    expect(quit).toBeGreaterThan(hide)
    expect(firstSubmenu.slice(hide, quit)).toMatch(
      /^\.\.\.appMenuHideItems\(process\.platform\),\s*\{ type: 'separator' \},\s*$/,
    )
  })
})

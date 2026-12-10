/**
 * T1099 (U-181: A): BAT's window shortcuts use Command on macOS and Control elsewhere.
 */
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { appShortcutModifier } from '../app-shortcut'

const key = (ctrlKey: boolean, metaKey: boolean) => ({ ctrlKey, metaKey })

describe('appShortcutModifier', () => {
  it('darwin: Command only', () => {
    expect(appShortcutModifier(key(false, true), 'darwin')).toBe(true)
    expect(appShortcutModifier(key(true, true), 'darwin')).toBe(false)
    expect(appShortcutModifier(key(true, false), 'darwin')).toBe(false)
    expect(appShortcutModifier(key(false, false), 'darwin')).toBe(false)
  })

  it.each(['win32', 'linux'])('%s: Control only', platform => {
    expect(appShortcutModifier(key(true, false), platform)).toBe(true)
    expect(appShortcutModifier(key(false, true), platform)).toBe(false)
    expect(appShortcutModifier(key(true, true), platform)).toBe(false)
    expect(appShortcutModifier(key(false, false), platform)).toBe(false)
  })
})

describe('App.tsx window keydown handlers (source guard)', () => {
  const src = readFileSync(resolve(__dirname, '../../App.tsx'), 'utf8')
  // Every useEffect block that registers a window keydown listener.
  const keydownEffects = src
    .split(/\n\s*useEffect\(/)
    .slice(1)
    .map(block => block.slice(0, block.indexOf('\n  }, [')))
    .filter(block => block.includes("window.addEventListener('keydown'"))

  it('has the three shortcut handlers', () => {
    expect(keydownEffects).toHaveLength(3)
  })

  it('each one checks the modifier through appShortcutModifier', () => {
    for (const block of keydownEffects) {
      expect(block).toContain('appShortcutModifier(e, window.electronAPI.platform)')
    }
  })

  it('no longer reads metaKey / ctrlKey directly', () => {
    expect(src).not.toMatch(/\.(metaKey|ctrlKey)\b/)
  })
})

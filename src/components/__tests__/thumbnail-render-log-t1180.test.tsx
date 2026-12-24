/**
 * T1180: the `[render] Thumbnail render #N id=… active=…` debug line is written for render #1 and
 * then every 1,000 renders (it used to be the first 30 and every 50th). The render itself is unchanged.
 */
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, test } from 'vitest'
import { THUMBNAIL_RENDER_LOG_EVERY, shouldLogThumbnailRender } from '../TerminalThumbnail'

describe('T1180 — thumbnail render log', () => {
  test('render #1 and every 1,000th render are logged', () => {
    expect(THUMBNAIL_RENDER_LOG_EVERY).toBe(1000)
    expect(shouldLogThumbnailRender(1)).toBe(true)
    expect(shouldLogThumbnailRender(1000)).toBe(true)
    expect(shouldLogThumbnailRender(2000)).toBe(true)
    expect(shouldLogThumbnailRender(37_000)).toBe(true)
  })

  test('every other render is not logged', () => {
    const logged: number[] = []
    for (let n = 1; n <= 3000; n++) if (shouldLogThumbnailRender(n)) logged.push(n)
    expect(logged).toEqual([1, 1000, 2000, 3000])
    // the old rule's lines are gone
    for (const n of [2, 30, 50, 100, 999, 1001, 1050]) expect(shouldLogThumbnailRender(n)).toBe(false)
  })

  test('the component uses it, and the line keeps #N and the id', () => {
    const source = readFileSync(resolve(__dirname, '../TerminalThumbnail.tsx'), 'utf-8')
    expect(source).toContain('if (shouldLogThumbnailRender(thumbRenderCount)) {')
    expect(source).toContain('dlog(`[render] Thumbnail render #${thumbRenderCount} id=${terminal.id.slice(0,8)} active=${isActive}`)')
    expect(source).not.toMatch(/thumbRenderCount <= 30/)
  })
})

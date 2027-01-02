/**
 * T1204: `[render] MutationObserver #<n> terminal=<id>` — only #1 and every 100th line per tab are written;
 * the count and the IME fix-up still run on every mutation (only what is logged changed).
 */
import { readFileSync } from 'fs'
import { join } from 'path'
import { describe, expect, it } from 'vitest'
import { shouldLogMutationObserver } from '../TerminalPanel'

describe('shouldLogMutationObserver', () => {
  it('#1 and the milestones #100, #200, … only', () => {
    const logged: number[] = []
    for (let n = 1; n <= 1_000; n++) if (shouldLogMutationObserver(n)) logged.push(n)
    expect(logged).toEqual([1, 100, 200, 300, 400, 500, 600, 700, 800, 900, 1_000])
  })

  it('#2–#20 are no longer logged; 0 / negative never', () => {
    for (let n = 2; n <= 20; n++) expect(shouldLogMutationObserver(n)).toBe(false)
    expect(shouldLogMutationObserver(0)).toBe(false)
    expect(shouldLogMutationObserver(-100)).toBe(false)
  })
})

describe('TerminalPanel wiring (source guard)', () => {
  const source = readFileSync(join(__dirname, '..', 'TerminalPanel.tsx'), 'utf-8').replace(/\r\n/g, '\n')
  const start = source.indexOf('const observer = new MutationObserver(() => {')
  const body = source.slice(start, source.indexOf('\n    })\n', start))

  it('the count is incremented on every mutation, before the log condition; the IME fix-up is unconditional', () => {
    expect(start).toBeGreaterThan(0)
    const inc = body.indexOf('mutationCount++')
    const cond = body.indexOf('if (shouldLogMutationObserver(mutationCount)) {')
    expect(inc).toBeGreaterThan(0)
    expect(cond).toBeGreaterThan(inc)
    expect(body).toContain('dlog(`[render] MutationObserver #${mutationCount} terminal=${terminalId}`)')
    // the RAF fix-up sits after the log `if` block, not inside it
    const ifEnd = body.indexOf('\n      }\n', cond)
    expect(body.indexOf('if (!imePendingRaf) {')).toBeGreaterThan(ifEnd)
    expect(body).not.toContain('mutationCount <= 20')
  })
})

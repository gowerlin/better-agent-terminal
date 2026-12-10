/**
 * T1095 (reference: external PR #38): updatePreviewCache notifies subscribers only when
 * the preview text changes. The first value, a change and clearing to '' still notify.
 */
import { afterEach, describe, expect, it, vi } from 'vitest'
import { clearPreviewCache, subscribeToPreview, updatePreviewCache } from '../TerminalThumbnail'

describe('updatePreviewCache (T1095)', () => {
  afterEach(() => {
    clearPreviewCache('dedup')
    clearPreviewCache('dedup-b')
  })

  it('notifies only changed text, including empty and Unicode values', () => {
    const fn = vi.fn()
    const unsubscribe = subscribeToPreview('dedup', fn)
    for (const text of ['', '', '同一畫面', '同一畫面', '', '']) updatePreviewCache('dedup', text)
    // '' (first value) → '同一畫面' (change) → '' (cleared)
    expect(fn).toHaveBeenCalledTimes(3)
    unsubscribe()
    updatePreviewCache('dedup', 'changed')
    expect(fn).toHaveBeenCalledTimes(3)
  })

  it('notifies again after the cache entry is cleared', () => {
    const fn = vi.fn()
    subscribeToPreview('dedup', fn)
    updatePreviewCache('dedup', 'line')
    expect(fn).toHaveBeenCalledTimes(1)
    clearPreviewCache('dedup')
    const fn2 = vi.fn()
    subscribeToPreview('dedup', fn2)
    updatePreviewCache('dedup', 'line')
    expect(fn2).toHaveBeenCalledTimes(1)
  })

  it('keeps terminals independent', () => {
    const a = vi.fn()
    const b = vi.fn()
    subscribeToPreview('dedup', a)
    subscribeToPreview('dedup-b', b)
    updatePreviewCache('dedup', 'same')
    updatePreviewCache('dedup-b', 'same')
    updatePreviewCache('dedup', 'same')
    expect(a).toHaveBeenCalledTimes(1)
    expect(b).toHaveBeenCalledTimes(1)
  })
})

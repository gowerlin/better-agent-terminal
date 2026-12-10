/**
 * PLAN-075 / T1113: 產出文件 seen marks (localStorage, per workspace) — unread again on a newer file in
 * the series or on an in-place overwrite (newer `mtimeMs`); survives a reload; capped per workspace.
 */
import { afterEach, describe, expect, it } from 'vitest'
import type { DeliverableEntry, DeliverableGroup } from '../../lib/ct-deliverables'
import {
  DELIVERABLES_SEEN_MAX,
  isDeliverableUnread,
  markDeliverableUnread,
  markDeliverablesSeen,
  resetDeliverablesSeenStore,
} from '../deliverables-seen-store'

const WS = '/ws/seen'

function group(key: string, relPath: string, mtimeMs: number): DeliverableGroup {
  const latest: DeliverableEntry = {
    key: `${key}#0`, relPath, absPath: `${WS}/${relPath}`, pathKey: relPath.toLowerCase(), name: relPath.split('/').pop() ?? relPath,
    categories: [], workorder: 'T1', workorderFilename: 'T1-x.md', archived: false, timeMs: 1, mtimeMs, size: 1,
  }
  return { key, mode: 'single', latest, versions: [latest], categories: [], timeMs: 1 }
}

afterEach(() => {
  localStorage.clear()
  resetDeliverablesSeenStore()
})

describe('deliverables seen store', () => {
  it('starts unread, is read after marking, and unread again after markUnread', () => {
    const g = group('path:docs/a.md', 'docs/a.md', 100)
    expect(isDeliverableUnread(WS, g)).toBe(true)
    markDeliverablesSeen(WS, [g])
    expect(isDeliverableUnread(WS, g)).toBe(false)
    markDeliverableUnread(WS, g)
    expect(isDeliverableUnread(WS, g)).toBe(true)
  })

  it('turns unread again when the file is overwritten in place (newer mtimeMs)', () => {
    markDeliverablesSeen(WS, [group('path:docs/a.md', 'docs/a.md', 100)])
    expect(isDeliverableUnread(WS, group('path:docs/a.md', 'docs/a.md', 100))).toBe(false)
    expect(isDeliverableUnread(WS, group('path:docs/a.md', 'docs/a.md', 200))).toBe(true)
  })

  it('turns unread again when a series gets a newer file', () => {
    markDeliverablesSeen(WS, [group('series:wbs', 'docs/wbs-12-01.xlsx', 100)])
    expect(isDeliverableUnread(WS, group('series:wbs', 'docs/wbs-12-10.xlsx', 50))).toBe(true)
  })

  it('keeps marks in localStorage per workspace (survives a reload of the store)', () => {
    const g = group('path:docs/a.md', 'docs/a.md', 100)
    markDeliverablesSeen(WS, [g])
    resetDeliverablesSeenStore()
    expect(isDeliverableUnread(WS, g)).toBe(false)
    expect(isDeliverableUnread('/ws/other', g)).toBe(true)
    expect(Object.keys(localStorage).some(k => k.startsWith('bat:deliverables-seen:v1:'))).toBe(true)
  })

  it('keeps at most DELIVERABLES_SEEN_MAX marks per workspace', () => {
    const groups = Array.from({ length: DELIVERABLES_SEEN_MAX + 10 }, (_, i) => group(`path:docs/${i}.md`, `docs/${i}.md`, 1))
    markDeliverablesSeen(WS, groups)
    resetDeliverablesSeenStore()
    const raw = JSON.parse(localStorage.getItem('bat:deliverables-seen:v1:/ws/seen') ?? '{}') as Record<string, unknown>
    expect(Object.keys(raw)).toHaveLength(DELIVERABLES_SEEN_MAX)
  })

  it('reads a corrupt entry as nothing seen', () => {
    localStorage.setItem('bat:deliverables-seen:v1:/ws/seen', 'not json')
    expect(isDeliverableUnread(WS, group('path:docs/a.md', 'docs/a.md', 1))).toBe(true)
  })
})

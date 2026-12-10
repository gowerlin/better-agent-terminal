/**
 * PLAN-075 / T1113: the 產出文件 of a workspace for one view (the Inbox section, the Control Tower
 * tab): collect the work orders' `deliverables`, check the files with `fs:stat` (proxied to the
 * window's host; at most `DELIVERABLES_STAT_MAX` paths per pass, newest first), group them and
 * read the seen marks.
 *
 * 🔴 `enabled: false` (the Inbox when its version gate does not apply) → no `fs:stat` at all.
 * Files are checked again whenever `refresh` changes (the caller passes the object a
 * `_ct-workorders/` reload produces), so a file overwritten in place gets its new `mtimeMs` and
 * turns unread again. While a pass runs, the previous results stay shown; a path never checked is
 * never shown.
 */
import { useEffect, useMemo, useRef, useState } from 'react'
import {
  buildDeliverableGroups,
  collectDeliverables,
  deliverableStatTargets,
  type DeliverableGroup,
  type DeliverableOrder,
  type DeliverableStat,
  type DeliverableStatTarget,
} from '../lib/ct-deliverables'
import {
  isDeliverableUnread,
  markDeliverableUnread,
  markDeliverablesSeen,
  useDeliverablesSeenVersion,
} from '../stores/deliverables-seen-store'

export interface UseDeliverablesInput {
  folder: string | null | undefined
  orders: readonly DeliverableOrder[]
  /** false → nothing is collected or checked. */
  enabled?: boolean
  /** Any value; a change checks the files again. */
  refresh?: unknown
}

export interface UseDeliverablesResult {
  groups: DeliverableGroup[]
  /** Malformed or refused items. */
  skipped: number
  /** Distinct paths over the check limit (not shown). */
  unchecked: number
  /** The first check of this set of paths is still running. */
  checking: boolean
  unreadCount: number
  isUnread: (group: DeliverableGroup) => boolean
  markSeen: (groups: readonly DeliverableGroup[]) => void
  markUnread: (group: DeliverableGroup) => void
}

const NO_ORDERS: readonly DeliverableOrder[] = []
const NO_STATS: ReadonlyMap<string, DeliverableStat | null> = new Map()

async function statTargets(targets: readonly DeliverableStatTarget[]): Promise<Map<string, DeliverableStat | null>> {
  const stat = window.electronAPI?.fs?.stat
  const results = await Promise.all(targets.map(async target => {
    if (typeof stat !== 'function') return [target.pathKey, null] as const
    try {
      const st = await stat(target.absPath)
      return [target.pathKey, st && typeof st.size === 'number' && typeof st.mtimeMs === 'number' ? { size: st.size, mtimeMs: st.mtimeMs } : null] as const
    } catch {
      return [target.pathKey, null] as const
    }
  }))
  return new Map(results)
}

export function useDeliverables({ folder, orders, enabled = true, refresh }: UseDeliverablesInput): UseDeliverablesResult {
  useDeliverablesSeenVersion()
  const active = enabled && !!folder
  const collected = useMemo(() => collectDeliverables(active ? folder : null, active ? orders : NO_ORDERS), [active, folder, orders])
  const { targets, over } = useMemo(() => deliverableStatTargets(collected.entries), [collected])
  const signature = `${folder ?? ''}\n${targets.map(target => target.absPath).join('\n')}`
  const targetsRef = useRef(targets)
  targetsRef.current = targets

  const [checked, setChecked] = useState<{ folder: string | null; signature: string | null; stats: ReadonlyMap<string, DeliverableStat | null> }>(
    { folder: null, signature: null, stats: NO_STATS },
  )

  useEffect(() => {
    const current = targetsRef.current
    if (!active || !folder || current.length === 0) return
    let cancelled = false
    void statTargets(current).then(stats => {
      if (!cancelled) setChecked({ folder, signature, stats })
    })
    return () => { cancelled = true }
  }, [active, folder, signature, refresh])

  // results of another workspace are never used
  const stats = checked.folder === folder ? checked.stats : NO_STATS
  const groups = useMemo(() => buildDeliverableGroups(collected.entries, stats), [collected, stats])
  const checking = active && targets.length > 0 && checked.signature !== signature && stats === NO_STATS

  const isUnread = (group: DeliverableGroup) => isDeliverableUnread(folder, group)
  let unreadCount = 0
  for (const group of groups) if (isUnread(group)) unreadCount++

  return {
    groups,
    skipped: collected.skipped,
    unchecked: over,
    checking,
    unreadCount,
    isUnread,
    markSeen: list => markDeliverablesSeen(folder, list),
    markUnread: group => markDeliverableUnread(folder, group),
  }
}

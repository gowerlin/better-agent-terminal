/**
 * Shared hook for Deliverables (📦 產出文件) — used by both Option A (`InboxDeliverablesSection`)
 * and Option B (`ControlTowerDeliverablesView`).
 *
 * - Runs `buildDeliverableGroups` on workorder + `_tower-state.md` specs.
 * - Stats each distinct candidate path (capped at `DELIVERABLES_STAT_MAX`) via `fs:stat` when the
 *   candidate set changes (no timer polling; re-triggered by directory watcher reloads).
 * - Filters out missing files once `stat` completes, and exposes reactive unread state from
 *   `deliverables-seen-store`.
 */
import { useEffect, useMemo, useRef, useState } from 'react'
import {
  buildDeliverableGroups,
  type DeliverableCategoryRule,
  type DeliverableGroup,
  type DeliverableSpec,
  type DeliverableStat,
  type DeliverableWorkorderInput,
} from '../lib/ct-deliverables'
import {
  isDeliverableUnread,
  markAllDeliverablesSeen,
  markDeliverableSeen,
  markDeliverableUnread,
  useDeliverablesSeenVersion,
} from '../stores/deliverables-seen-store'
import { toPathKey } from '../utils/filePathKey'

export interface UseDeliverablesInput {
  folder: string | null | undefined
  workorders: readonly DeliverableWorkorderInput[]
  stateDeliverables?: readonly DeliverableSpec[]
  categoryRules?: readonly DeliverableCategoryRule[]
  /** Optional revision token (e.g. reload counter) to re-stat existing candidates after file changes. */
  refreshKey?: number
}

export interface UseDeliverablesResult {
  groups: DeliverableGroup[]
  skipped: number
  orderedCategories: string[]
  unreadCount: number
  isUnread: (group: DeliverableGroup) => boolean
  markSeen: (group: DeliverableGroup) => void
  markUnread: (group: DeliverableGroup) => void
  markAllSeen: (subset?: readonly DeliverableGroup[]) => void
  statting: boolean
}

const EMPTY_SPECS: readonly DeliverableSpec[] = []
const EMPTY_RULES: readonly DeliverableCategoryRule[] = []

export function useDeliverables({
  folder,
  workorders,
  stateDeliverables = EMPTY_SPECS,
  categoryRules = EMPTY_RULES,
  refreshKey = 0,
}: UseDeliverablesInput): UseDeliverablesResult {
  useDeliverablesSeenVersion()

  // First pass (no stats): discover valid candidate file paths (bounded by DELIVERABLES_STAT_MAX)
  const pre = useMemo(
    () => buildDeliverableGroups({ folder, workorders, stateDeliverables, categoryRules }),
    [folder, workorders, stateDeliverables, categoryRules],
  )

  const candidateSig = useMemo(
    () => `${folder ?? ''}\0${refreshKey}\0${pre.candidates.map(c => c.absPath).join('\n')}`,
    [folder, refreshKey, pre.candidates],
  )
  const candidatesRef = useRef(pre.candidates)
  candidatesRef.current = pre.candidates

  const [statState, setStatState] = useState<{ sig: string; map: Map<string, DeliverableStat | null> }>({
    sig: '',
    map: new Map(),
  })

  useEffect(() => {
    const candidates = candidatesRef.current
    if (!folder || candidates.length === 0) {
      setStatState(prev => (prev.sig === candidateSig && prev.map.size === 0 ? prev : { sig: candidateSig, map: new Map() }))
      return
    }
    const statFn = window.electronAPI?.fs?.stat
    if (!statFn) {
      setStatState(prev => (prev.sig === candidateSig && prev.map.size === 0 ? prev : { sig: candidateSig, map: new Map() }))
      return
    }
    let cancelled = false
    void Promise.all(
      candidates.map(async c => {
        try {
          const st = await statFn(c.absPath)
          if (st && !(st as { isDirectory?: boolean }).isDirectory) {
            return [toPathKey(c.relPath), { size: st.size, mtimeMs: st.mtimeMs }] as const
          }
          return [toPathKey(c.relPath), null] as const
        } catch {
          return [toPathKey(c.relPath), null] as const
        }
      }),
    ).then(entries => {
      if (cancelled) return
      const next = new Map<string, DeliverableStat | null>()
      for (const [k, v] of entries) next.set(k, v)
      setStatState({ sig: candidateSig, map: next })
    })
    return () => { cancelled = true }
  }, [folder, candidateSig])

  const statsReady = statState.sig === candidateSig && statState.map.size > 0
  const result = useMemo(
    () => (statsReady
      ? buildDeliverableGroups({ folder, workorders, stateDeliverables, categoryRules, stats: statState.map, requireExisting: true })
      : pre),
    [statsReady, folder, workorders, stateDeliverables, categoryRules, statState.map, pre],
  )

  const isUnread = (group: DeliverableGroup) => isDeliverableUnread(folder, group)
  let unreadCount = 0
  for (const g of result.groups) {
    if (isDeliverableUnread(folder, g)) unreadCount++
  }

  return {
    groups: result.groups,
    skipped: result.skipped,
    orderedCategories: result.orderedCategories,
    unreadCount,
    isUnread,
    markSeen: group => markDeliverableSeen(folder, group),
    markUnread: group => markDeliverableUnread(folder, group),
    markAllSeen: subset => markAllDeliverablesSeen(folder, Array.isArray(subset) ? subset : result.groups),
    statting: pre.candidates.length > 0 && statState.sig !== candidateSig,
  }
}

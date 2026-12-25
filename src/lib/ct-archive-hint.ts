/**
 * Pure helper for suggesting Control Tower `*archive` when hot-zone work orders grow large.
 * Read-only UI hint: BAT never mutates `_ct-workorders/` or runs `*archive` automatically.
 */
import type { WorkOrder, WorkOrderStatus } from '../types/control-tower'

/** Suggest `*archive` when hot-zone work orders reach this count (and enough are closed). */
export const HOT_WORKORDERS_ARCHIVE_THRESHOLD = 300
/** Minimum closed hot-zone orders required before suggesting `*archive`. */
export const HOT_WORKORDERS_ARCHIVE_MIN_CLOSED = 100

const ARCHIVABLE_STATUSES: ReadonlySet<WorkOrderStatus> = new Set([
  'DONE',
  'FIXED',
  'FAILED',
  'ABANDONED',
])

export interface WorkOrderArchiveHint {
  suggest: boolean
  total: number
  closed: number
}

export function evaluateWorkOrderArchiveHint(hotOrders: readonly Pick<WorkOrder, 'status' | 'isArchived'>[]): WorkOrderArchiveHint {
  let total = 0
  let closed = 0
  for (const order of hotOrders) {
    if (order.isArchived) continue
    total++
    if (ARCHIVABLE_STATUSES.has(order.status)) closed++
  }
  return {
    suggest: total >= HOT_WORKORDERS_ARCHIVE_THRESHOLD && closed >= HOT_WORKORDERS_ARCHIVE_MIN_CLOSED,
    total,
    closed,
  }
}

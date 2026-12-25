import { useState, useEffect, useCallback, useMemo, useRef } from 'react'
import { useTranslation } from 'react-i18next'
import type { TFunction } from 'i18next'
import {
  type WorkOrder,
  type WorkOrderStatus,
  parseWorkOrder,
  isWorkOrderFile,
  statusColor,
  statusLabel,
} from '../types/control-tower'
import {
  type SprintStatus,
  parseSprintStatus,
  getSprintYamlPaths,
} from '../types/sprint-status'
import { BmadWorkflowView, BmadWorkflowSummaryBadges } from './BmadWorkflowView'
import { CtToast, useCtToast } from './CtToast'
import { BugTrackerView } from './BugTrackerView'
import { BacklogView } from './BacklogView'
import { DecisionsView } from './DecisionsView'
import { ControlTowerDeliverablesView } from './ControlTowerDeliverablesView'
import type { DeliverableOrder } from '../lib/ct-deliverables'
import { openFileInFilesTab } from '../state/openFileInFilesTab'
import { type BugEntry, parseBugTracker, parseBugFile } from '../types/bug-tracker'
import { type BacklogEntry, parseBacklog, parsePlanFile, extractPriorityFromPlanContent } from '../types/backlog'
import { type DecisionEntry, parseDecisionLog } from '../types/decision-log'
import { type BmadWorkflow, summarizeWorkflow } from '../types/bmad-workflow'
import { type BmadEpic, buildSprintStoryMap, summarizeEpics } from '../types/bmad-epic'
import { BmadEpicsView, BmadEpicsSummaryBadges, BmadDetectionBadge } from './BmadEpicsView'
import { type BmadDetection, type BmadReader, DEFAULT_BMAD_OUTPUT_FOLDER, loadBmadProject } from '../lib/bmad-project'
import { TowerOverview, type TowerStateLoad, type ProjectConfigLoad, type ConfigSourcesLoad, type ConfigEditBinding } from './TowerOverview'
import { parseTowerState, towerStateBatContract, towerStateSummaryLog, type SummaryErrorLogState } from '../lib/ct-tower-overview'
import { unsupportedRemoteChannel } from '../lib/remote-unsupported'
import { CT_FILE_READ_LIMIT_BYTES, DEFAULT_FILE_READ_LIMIT_BYTES } from '../lib/file-read-limit'
import { acquireDirWatch } from '../stores/ct-dir-watch'
import {
  CtReadCache,
  cachedRead,
  cachedReadMany,
  clearSharedCtReadCache,
  getSharedCtReadCache,
  getWorkspacePanelSnapshot,
  setWorkspacePanelSnapshot,
  stampsFromReaddirEntries,
  type CtReadStats,
} from '../lib/ct-read-cache'
import { evaluateWorkOrderArchiveHint } from '../lib/ct-archive-hint'
import { OPEN_CONTROL_TOWER_TAB_EVENT, requestOpenInbox, takeControlTowerTabRequest, takeDeliverablesCategoryRequest, type ControlTowerTabRequest } from '../stores/inbox-store'
import { useInboxVerdict } from './inbox/useInboxModel'
import { CtFrontmatterTable } from './CtFrontmatterTable'
import { ctItemTooltip } from '../lib/ct-frontmatter-summary'

type CtTab = 'sprint' | 'orders' | 'deliverables' | 'kanban' | 'workflow' | 'bugs' | 'backlog' | 'decisions'

const ORDER_PAGE_SIZES = [50, 100, 200] as const
type OrderPageSize = (typeof ORDER_PAGE_SIZES)[number]
const ORDER_PAGE_SIZE_KEY = 'bat-ct-orders-page-size'

function loadOrderPageSize(): OrderPageSize {
  try {
    const value = Number(localStorage.getItem(ORDER_PAGE_SIZE_KEY))
    if (value === 100 || value === 200) return value
  } catch { /* a preference */ }
  return 50
}

interface ControlTowerPanelSnapshot {
  hasCtDir: boolean
  workOrders: WorkOrder[]
  orderReadErrors: Record<string, CtReadError>
  bugEntries: BugEntry[]
  bugReadError: CtReadError | null
  backlogEntries: BacklogEntry[]
  backlogReadError: CtReadError | null
  decisions: DecisionEntry[]
  decisionRawContent: string
  decisionReadError: CtReadError | null
  towerState: TowerStateLoad | null
  projectConfig: ProjectConfigLoad | null
}

function emptyPanelSnapshot(): ControlTowerPanelSnapshot {
  return {
    hasCtDir: false,
    workOrders: [],
    orderReadErrors: {},
    bugEntries: [],
    bugReadError: null,
    backlogEntries: [],
    backlogReadError: null,
    decisions: [],
    decisionRawContent: '',
    decisionReadError: null,
    towerState: null,
    projectConfig: null,
  }
}

interface ControlTowerPanelProps {
  isVisible: boolean
  workspaceFolderPath: string | null
  /** PLAN-068 W4 / T0906 (R6): the workspace shown, to know whether its Inbox tab is on. */
  workspaceId?: string | null
  onExecWorkOrder?: (workOrderId: string) => void
  onDoneWorkOrder?: (workOrderId: string) => void
}

/** Statuses eligible for ct-done remedial close */
const DONE_ELIGIBLE: ReadonlySet<WorkOrderStatus> = new Set(['IN_PROGRESS', 'INTERRUPTED', 'PAUSED', 'PARTIAL', 'BLOCKED', 'FAILED'])

/**
 * Last seen work order statuses, tagged with the `_ct-workorders/` dir they came from (BUG-127).
 * The right-sidebar panel is one instance whose `workspaceFolderPath` changes on workspace switch,
 * so the baseline must belong to a workspace, not to the panel.
 */
export interface WorkOrderBaseline {
  ctDir: string
  statuses: Map<string, WorkOrderStatus>
}

export type WorkOrderNotice =
  | { kind: 'new'; id: string }
  | { kind: 'completed' | 'started' | 'attention'; id: string; status: WorkOrderStatus }

/** More new orders than this in one load are merged into a single toast. */
export const MAX_NEW_ORDER_TOASTS = 3
/** Toasts kept on screen at once; the oldest are dismissed first. */
export const MAX_VISIBLE_CT_TOASTS = 5

/**
 * Compare a fresh load against the baseline. A load for a dir the baseline does not belong to
 * (first load, or after a workspace switch) only becomes the new baseline: switching workspaces
 * never notifies, and changes made while another workspace was shown are absorbed silently.
 */
export function diffWorkOrders(
  baseline: WorkOrderBaseline | null,
  ctDir: string,
  orders: readonly WorkOrder[],
): { baseline: WorkOrderBaseline; notices: WorkOrderNotice[] } {
  const statuses = new Map<string, WorkOrderStatus>()
  for (const wo of orders) statuses.set(wo.id, wo.status)
  const next = { ctDir, statuses }
  if (!baseline || baseline.ctDir !== ctDir) return { baseline: next, notices: [] }

  const notices: WorkOrderNotice[] = []
  for (const wo of orders) {
    const prevStatus = baseline.statuses.get(wo.id)
    if (prevStatus && prevStatus !== wo.status) {
      if (wo.status === 'DONE' || wo.status === 'FIXED' || wo.status === 'ABANDONED') {
        notices.push({ kind: 'completed', id: wo.id, status: wo.status })
      } else if (wo.status === 'IN_PROGRESS' && prevStatus === 'PENDING') {
        notices.push({ kind: 'started', id: wo.id, status: wo.status })
      } else if (wo.status === 'BLOCKED' || wo.status === 'FAILED') {
        notices.push({ kind: 'attention', id: wo.id, status: wo.status })
      }
    } else if (!prevStatus) {
      notices.push({ kind: 'new', id: wo.id })
    }
  }
  return { baseline: next, notices }
}

/**
 * T0708 (BUG-172): a CT file that exists but could not be read — `fs:readFile` refuses files over
 * its limit (`File too large`, with `size`). Shown as an error, never as an empty list.
 * T1139 (PLAN-077 W1): CT reads ask for `CT_FILE_READ_LIMIT_BYTES` (4 MiB); the host answers the
 * limit it applied as `limit` (an older bat-server ignores the option: 512 KiB, no `limit`).
 */
export interface CtReadError {
  /** Path shown to the user, relative to the workspace folder */
  file: string
  error: string
  size?: number
  /** T1139: the limit the host applied (absent from an older bat-server ⇒ 512 KiB) */
  limit?: number
}

/** T1139: every CT read passes this (one place; see src/lib/file-read-limit.ts). */
const CT_READ_OPTIONS = { maxBytes: CT_FILE_READ_LIMIT_BYTES } as const

/** T1139: the limit in KB a `File too large` answer reports; 512 KB when the host did not say (older bat-server). */
export function ctReadLimitKb(limit: number | undefined): number {
  return Math.round((typeof limit === 'number' && limit > 0 ? limit : DEFAULT_FILE_READ_LIMIT_BYTES) / 1024)
}

/** T1139: `fs:readFile` for the overview's `_tower-state.md` / `_tower-config.yaml` — CT limit, never throws. */
function readOverviewFile(path: string): Promise<{ content?: string; error?: string; size?: number; limit?: number }> {
  return window.electronAPI.fs.readFile(path, CT_READ_OPTIONS)
    .catch(() => ({ error: 'Failed to read file' }))
}

/** T1139: an overview read error; `File too large` carries the size and the limit (before T1139 it had no size). */
function overviewReadError(t: TFunction, result: { error?: string; size?: number; limit?: number }): string {
  if (result.error !== 'File too large') return result.error ?? 'Failed to read file'
  return t('controlTower.readError.tooLargeShort', { kb: Math.round((result.size ?? 0) / 1024), limitKb: ctReadLimitKb(result.limit) })
}

export type CtFileRead =
  | { kind: 'loaded'; content: string }
  | { kind: 'missing' }
  | { kind: 'error'; error: CtReadError }

/**
 * Read a CT file and tell "missing" apart from "unreadable". `fs:readFile` reports a missing file
 * as `Failed to read file`, so any error other than `File too large` is checked with `fs:stat`
 * (as loadTowerOverview does): no stat → missing, keeping the empty-list behaviour.
 */
export async function readCtFile(path: string, file: string): Promise<CtFileRead> {
  let result: { content?: string | null; error?: string; size?: number; limit?: number }
  try {
    result = await window.electronAPI.fs.readFile(path, CT_READ_OPTIONS)
  } catch (err) {
    result = { error: err instanceof Error ? err.message : 'Failed to read file' }
  }
  if (result.content != null) return { kind: 'loaded', content: result.content }
  if (result.error === 'File too large') {
    return { kind: 'error', error: { file, error: result.error, size: result.size, ...(typeof result.limit === 'number' ? { limit: result.limit } : {}) } }
  }
  let exists = false
  try {
    exists = !!(await window.electronAPI.fs.stat(path))
  } catch {
    exists = false
  }
  return exists ? { kind: 'error', error: { file, error: result.error ?? 'Failed to read file' } } : { kind: 'missing' }
}

/**
 * T1141 (PLAN-077 W5): `readCtFile`, skipped when the file did not change since the last successful read
 * (src/lib/ct-read-cache.ts). `cache` null = the plain read.
 */
function readCtFileCached(cache: CtReadCache | null, path: string, file: string): Promise<CtFileRead> {
  return cachedRead(cache, 'ct-file', path, () => readCtFile(path, file), read => read.kind === 'loaded')
}

/** T1141: one hot work order as the order list needs it — parsed once per file change. */
type OrderLoad =
  | { kind: 'loaded'; order: WorkOrder }
  | { kind: 'missing' }
  | { kind: 'error'; error: CtReadError }

export function formatCtReadError(t: TFunction, e: CtReadError): string {
  return e.error === 'File too large'
    ? t('controlTower.readError.tooLarge', { file: e.file, kb: Math.round((e.size ?? 0) / 1024), limitKb: ctReadLimitKb(e.limit) })
    : t('controlTower.readError.failed', { file: e.file, error: e.error })
}

/** T0708: list entry for a work order file that exists but could not be read */
/** T0998: frontmatter keys whose row the expanded card already shows (建立 / 開始 / 規模). */
function keysShownAbove(order: WorkOrder): ReadonlySet<string> {
  const keys = new Set<string>()
  if (order.createdAt) keys.add('created_at')
  if (order.startedAt) keys.add('started_at')
  if (order.estimatedSize) keys.add('sizing')
  return keys
}

function unreadableWorkOrder(filename: string): WorkOrder {
  return { ...parseWorkOrder(filename, ''), status: 'UNKNOWN', parseWarnings: undefined }
}

/** Format file mtime to YYYY-MM-DD HH:mm */
function formatMtime(mtimeMs: number): string {
  const d = new Date(mtimeMs)
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`
}

export function ControlTowerPanel({ isVisible, workspaceFolderPath, workspaceId, onExecWorkOrder, onDoneWorkOrder }: ControlTowerPanelProps) {
  const { t } = useTranslation()
  const [workOrders, setWorkOrders] = useState<WorkOrder[]>([])
  const [loading, setLoading] = useState(false)
  const [hasCtDir, setHasCtDir] = useState(false)
  const [expandedId, setExpandedId] = useState<string | null>(null)
  const [filterStatus, setFilterStatus] = useState<WorkOrderStatus | 'all'>('all')
  const [ordersPageSize, setOrdersPageSize] = useState<OrderPageSize>(loadOrderPageSize)
  const [ordersPage, setOrdersPage] = useState(1)
  const [dismissedArchiveHints, setDismissedArchiveHints] = useState<ReadonlySet<string>>(() => new Set())
  const [renderedFolder, setRenderedFolder] = useState<string | null>(workspaceFolderPath)
  const orderListRef = useRef<HTMLDivElement>(null)
  const [activeTab, setActiveTab] = useState<CtTab>('orders')
  const [sprintStatus, setSprintStatus] = useState<SprintStatus | null>(null)
  const [bugEntries, setBugEntries] = useState<BugEntry[]>([])
  const [backlogEntries, setBacklogEntries] = useState<BacklogEntry[]>([])
  const [decisions, setDecisions] = useState<DecisionEntry[]>([])
  const [decisionRawContent, setDecisionRawContent] = useState<string>('')
  const [bmadWorkflow, setBmadWorkflow] = useState<BmadWorkflow | null>(null)
  const [bmadEpics, setBmadEpics] = useState<BmadEpic[]>([])
  const [showArchivedOrders, setShowArchivedOrders] = useState(false)
  const [archivedOrders, setArchivedOrders] = useState<WorkOrder[]>([])
  // PLAN-075 / T1113: the「📦 產出」tab's own「含歸檔」(shares the archived work order load) and a category asked for from the Inbox
  const [showArchivedDeliverables, setShowArchivedDeliverables] = useState(false)
  const [requestedDeliverableCategory, setRequestedDeliverableCategory] = useState<string | null>(null)
  const [showArchivedBugs, setShowArchivedBugs] = useState(false)
  const [archivedBugs, setArchivedBugs] = useState<BugEntry[]>([])
  const [showArchivedBacklog, setShowArchivedBacklog] = useState(false)
  const [archivedBacklog, setArchivedBacklog] = useState<BacklogEntry[]>([])
  // T0708 (BUG-172): files that exist but could not be read, per view (null / empty = none)
  const [bugReadError, setBugReadError] = useState<CtReadError | null>(null)
  const [backlogReadError, setBacklogReadError] = useState<CtReadError | null>(null)
  const [decisionReadError, setDecisionReadError] = useState<CtReadError | null>(null)
  // T1178: files of the BMad load (epics.md, spec flow files) that exist but could not be read
  const [bmadReadErrors, setBmadReadErrors] = useState<CtReadError[]>([])
  const [bmadDetection, setBmadDetection] = useState<BmadDetection | null>(null)
  const [sprintReadError, setSprintReadError] = useState<CtReadError | null>(null)
  const [archivedBugReadErrors, setArchivedBugReadErrors] = useState<CtReadError[]>([])
  const [archivedBacklogReadErrors, setArchivedBacklogReadErrors] = useState<CtReadError[]>([])
  /** Unreadable work orders stay in the list as `UNKNOWN`; keyed by filename */
  const [orderReadErrors, setOrderReadErrors] = useState<Record<string, CtReadError>>({})
  const [archivedOrderReadErrors, setArchivedOrderReadErrors] = useState<Record<string, CtReadError>>({})
  // T0701: overview inputs (null = not loaded yet for this workspace)
  const [towerState, setTowerState] = useState<TowerStateLoad | null>(null)
  const [projectConfig, setProjectConfig] = useState<ProjectConfigLoad | null>(null)
  const [configSources, setConfigSources] = useState<ConfigSourcesLoad | null>(null)
  // PLAN-073 W2 / T1071: this workspace's host answered `No handler for channel` to `ct:update-config`
  const [configEditUnsupported, setConfigEditUnsupported] = useState(false)
  // PLAN-068 W4 / T0906 (R6, Tower answer Q-2): the overview links its `todo` to the Inbox tab only while
  // that tab is on for this workspace (§6′ match); otherwise the overview shows `todo` as before.
  const stateContract = towerState?.status === 'loaded' ? towerStateBatContract(towerState.parsed) : null
  const { verdict: inboxVerdict } = useInboxVerdict(workspaceId ?? null, stateContract)
  const todoInInbox = !!workspaceId && towerState?.status === 'loaded' && inboxVerdict.kind === 'match'
  const ctDirRef = useRef<string | null>(null)
  const bmadOutputRef = useRef<string | null>(null)
  // T1178: configured sprint-status.yaml candidates (from the `_bmad` config), used by loadSprintStatus
  const bmadSprintPathsRef = useRef<{ folder: string; paths: string[] } | null>(null)
  const orderBaselineRef = useRef<WorkOrderBaseline | null>(null)
  const orderLoadSeqRef = useRef(0)
  const appliedOrderLoadSeqRef = useRef(0)
  const sprintStatusRef = useRef<SprintStatus | null>(null)
  // T0894 (BUG-217): last logged `_tower-state.md` summary error per `_ct-workorders/` dir (memory only)
  const summaryErrorLogRef = useRef(new Map<string, SummaryErrorLogState>())
  const { messages: toastMessages, addToast, dismissToast } = useCtToast()
  const toastMessagesRef = useRef(toastMessages)
  toastMessagesRef.current = toastMessages

  // Build paths
  const ctDirPath = workspaceFolderPath ? `${workspaceFolderPath}/_ct-workorders` : null
  // T1178: the BMad output folder from the project's `_bmad` config (default `_bmad-output`), for the watcher
  const [configuredBmadOutput, setConfiguredBmadOutput] = useState<{ folder: string; path: string } | null>(null)
  const bmadOutputPath = workspaceFolderPath
    ? (configuredBmadOutput?.folder === workspaceFolderPath ? configuredBmadOutput.path : `${workspaceFolderPath}/${DEFAULT_BMAD_OUTPUT_FOLDER}`)
    : null

  // Loads are async; a result for a workspace that is no longer shown is dropped (BUG-127)
  const currentWorkspaceRef = useRef(workspaceFolderPath)
  currentWorkspaceRef.current = workspaceFolderPath
  const isStale = useCallback((folder: string | null) => currentWorkspaceRef.current !== folder, [])

  // Synchronously swap or clear workspace state when switching workspaces so the previous
  // workspace's work orders never linger on screen while the target workspace loads.
  if (renderedFolder !== workspaceFolderPath) {
    setRenderedFolder(workspaceFolderPath)
    const snap = getWorkspacePanelSnapshot<ControlTowerPanelSnapshot>(workspaceFolderPath)
    setHasCtDir(snap?.hasCtDir ?? false)
    setWorkOrders(snap?.workOrders ?? [])
    setOrderReadErrors(snap?.orderReadErrors ?? {})
    setBugEntries(snap?.bugEntries ?? [])
    setBugReadError(snap?.bugReadError ?? null)
    setBacklogEntries(snap?.backlogEntries ?? [])
    setBacklogReadError(snap?.backlogReadError ?? null)
    setDecisions(snap?.decisions ?? [])
    setDecisionRawContent(snap?.decisionRawContent ?? '')
    setDecisionReadError(snap?.decisionReadError ?? null)
    setTowerState(snap?.towerState ?? null)
    setProjectConfig(snap?.projectConfig ?? null)
    setSprintStatus(null)
    setSprintReadError(null)
    setBmadEpics([])
    setBmadReadErrors([])
    setBmadDetection(null)
    setBmadWorkflow(null)
    setConfigSources(null)
    setConfigEditUnsupported(false)
    setShowArchivedOrders(false)
    setArchivedOrders([])
    setArchivedOrderReadErrors({})
    setShowArchivedBugs(false)
    setArchivedBugs([])
    setArchivedBugReadErrors([])
    setShowArchivedBacklog(false)
    setArchivedBacklog([])
    setArchivedBacklogReadErrors([])
    setExpandedId(null)
    setOrdersPage(1)
    setLoading(!snap && Boolean(isVisible && workspaceFolderPath))
  }

  // Shared per-workspace LRU CtReadCache: survives workspace switches and is shared with
  // InboxDataSource so returning to a visited workspace avoids re-reading unchanged work orders.
  const readCacheFor = useCallback((folder: string | null): CtReadCache | null => {
    if (!folder || currentWorkspaceRef.current !== folder) return null
    return getSharedCtReadCache(folder)
  }, [])

  // Toasts belong to the workspace that raised them: clear them on switch
  useEffect(() => {
    for (const m of toastMessagesRef.current) dismissToast(m.id)
  }, [workspaceFolderPath, dismissToast])

  // Cap the stack; the oldest toasts go first
  useEffect(() => {
    if (toastMessages.length <= MAX_VISIBLE_CT_TOASTS) return
    for (const m of toastMessages.slice(0, toastMessages.length - MAX_VISIBLE_CT_TOASTS)) dismissToast(m.id)
  }, [toastMessages, dismissToast])

  // T1178: one BMad load for the Epics and Workflow tabs (paths from the `_bmad` config; classic flow,
  // v6.12 spec flow, v7 detection — src/lib/bmad-project.ts). The lists, empty states and the summary
  // bar counts all come from this one result. Uses the sprintStatus ref to keep the callback stable.
  const loadEpics = useCallback(async () => {
    if (!workspaceFolderPath) return
    const folder = workspaceFolderPath
    const cache = readCacheFor(folder)
    const reader: BmadReader = {
      readText: async (path, file) => {
        const read = await readCtFileCached(cache, path, file)
        return read.kind === 'error'
          ? { kind: 'error', error: read.error.error, ...(read.error.size !== undefined ? { size: read.error.size } : {}), ...(read.error.limit !== undefined ? { limit: read.error.limit } : {}) }
          : read
      },
      listDir: async path => {
        try {
          return await window.electronAPI.fs.readdir(path)
        } catch {
          return []
        }
      },
    }

    // Build sprint story map for status cross-reference (read from ref)
    const currentSprintStatus = sprintStatusRef.current
    const sprintStoryMap = currentSprintStatus
      ? buildSprintStoryMap(currentSprintStatus.stories.map(s => ({ id: s.id, status: s.status, workOrderId: s.workOrderId })))
      : undefined

    try {
      const project = await loadBmadProject(reader, folder, { sprintStoryMap })
      if (isStale(folder)) return
      setBmadDetection(project.detection)
      setBmadEpics(project.epics)
      setBmadWorkflow(project.workflow)
      setBmadReadErrors(project.readErrors)
      setConfiguredBmadOutput(prev => (prev?.folder === folder && prev.path === project.detection.paths.outputFolder
        ? prev
        : { folder, path: project.detection.paths.outputFolder }))
      bmadSprintPathsRef.current = {
        folder,
        paths: [
          `${project.detection.paths.implementationArtifacts}/sprint-status.yaml`,
          `${project.detection.paths.outputFolder}/sprint-status.yaml`,
        ],
      }
    } catch {
      if (isStale(folder)) return
      setBmadEpics([])
      setBmadWorkflow(null)
      setBmadReadErrors([])
    }
  }, [workspaceFolderPath, isStale, readCacheFor])

  // Load sprint-status.yaml from multiple possible locations
  const loadSprintStatus = useCallback(async () => {
    if (!workspaceFolderPath) return
    const folder = workspaceFolderPath
    const configured = bmadSprintPathsRef.current?.folder === folder ? bmadSprintPathsRef.current.paths : []
    const paths = getSprintYamlPaths(workspaceFolderPath, configured)

    // T0708: the first unreadable candidate is reported only when no later candidate parses
    let firstError: CtReadError | null = null
    const cache = readCacheFor(folder)
    for (const yamlPath of paths) {
      try {
        const read = await readCtFileCached(cache, yamlPath, yamlPath.slice(workspaceFolderPath.length + 1))
        if (read.kind === 'error') firstError ??= read.error
        if (read.kind === 'loaded' && read.content) {
          const parsed = parseSprintStatus(read.content)
          if (parsed) {
            const stat = await window.electronAPI.fs.stat(yamlPath)
            if (isStale(folder)) return
            const withMtime = stat?.mtimeMs
              ? { ...parsed, lastUpdated: formatMtime(stat.mtimeMs) }
              : parsed
            setSprintStatus(withMtime)
            setSprintReadError(null)
            return
          }
        }
      } catch {
        // Try next path
      }
    }
    if (isStale(folder)) return
    setSprintStatus(null)
    setSprintReadError(firstError)
  }, [workspaceFolderPath, isStale, readCacheFor])

  // Keep sprintStatus ref in sync and reload epics when sprint data changes
  useEffect(() => {
    sprintStatusRef.current = sprintStatus
    if (sprintStatus && isVisible) {
      loadEpics()
    }
  }, [sprintStatus, isVisible, loadEpics])

  // Load bug entries from _bug-tracker.md
  const loadBugs = useCallback(async () => {
    if (!ctDirPath) return
    const folder = workspaceFolderPath
    try {
      const bugTrackerPath = `${ctDirPath}/_bug-tracker.md`
      const read = await readCtFileCached(readCacheFor(folder), bugTrackerPath, '_ct-workorders/_bug-tracker.md')
      if (isStale(folder)) return
      // Always update state: parse content if available, clear if missing / unreadable
      const nextBugs = read.kind === 'loaded' ? parseBugTracker(read.content) : []
      const nextErr = read.kind === 'error' ? read.error : null
      setBugEntries(nextBugs)
      setBugReadError(nextErr)
      setWorkspacePanelSnapshot<ControlTowerPanelSnapshot>(folder, prev => ({
        ...(prev ?? emptyPanelSnapshot()),
        bugEntries: nextBugs,
        bugReadError: nextErr,
      }))
    } catch {
      if (isStale(folder)) return
      setBugEntries([])
      setBugReadError(null)
    }
  }, [ctDirPath, workspaceFolderPath, isStale, readCacheFor])

  // Load backlog entries from _backlog.md
  const loadBacklog = useCallback(async () => {
    if (!ctDirPath) return
    const folder = workspaceFolderPath
    try {
      const backlogPath = `${ctDirPath}/_backlog.md`
      const cache = readCacheFor(folder)
      const read = await readCtFileCached(cache, backlogPath, '_ct-workorders/_backlog.md')
      const entries = read.kind === 'loaded' ? parseBacklog(read.content) : []

      // Enrich entries whose 優先級 is missing in _backlog.md (e.g. Completed table)
      // by reading the PLAN file and parsing its metadata block.
      const enriched = await Promise.all(
        entries.map(async entry => {
          if (entry.priority !== 'Unknown' || !entry.linkPath) return entry
          const planPath = `${ctDirPath}/${entry.linkPath}`
          // T1141: the PLAN file's priority, read again only when the PLAN file changed
          const plan = await cachedRead(cache, 'plan-priority', planPath, async () => {
            try {
              const planResult = await window.electronAPI.fs.readFile(planPath)
              return planResult.content == null ? null : extractPriorityFromPlanContent(planResult.content)
            } catch {
              return null
            }
          }, priority => priority !== null)
          return plan && plan !== 'Unknown' ? { ...entry, priority: plan } : entry
        }),
      )

      if (isStale(folder)) return
      const nextErr = read.kind === 'error' ? read.error : null
      setBacklogEntries(enriched)
      setBacklogReadError(nextErr)
      setWorkspacePanelSnapshot<ControlTowerPanelSnapshot>(folder, prev => ({
        ...(prev ?? emptyPanelSnapshot()),
        backlogEntries: enriched,
        backlogReadError: nextErr,
      }))
    } catch {
      if (isStale(folder)) return
      setBacklogEntries([])
      setBacklogReadError(null)
    }
  }, [ctDirPath, workspaceFolderPath, isStale, readCacheFor])

  // Load decision log from _decision-log.md
  const loadDecisions = useCallback(async () => {
    if (!ctDirPath) return
    const folder = workspaceFolderPath
    try {
      const decisionPath = `${ctDirPath}/_decision-log.md`
      const read = await readCtFileCached(readCacheFor(folder), decisionPath, '_ct-workorders/_decision-log.md')
      if (isStale(folder)) return
      const content = read.kind === 'loaded' ? read.content : ''
      const nextDecisions = read.kind === 'loaded' ? parseDecisionLog(content) : []
      const nextErr = read.kind === 'error' ? read.error : null
      setDecisions(nextDecisions)
      setDecisionRawContent(content)
      setDecisionReadError(nextErr)
      setWorkspacePanelSnapshot<ControlTowerPanelSnapshot>(folder, prev => ({
        ...(prev ?? emptyPanelSnapshot()),
        decisions: nextDecisions,
        decisionRawContent: content,
        decisionReadError: nextErr,
      }))
    } catch {
      if (isStale(folder)) return
      setDecisions([])
      setDecisionRawContent('')
      setDecisionReadError(null)
    }
  }, [ctDirPath, workspaceFolderPath, isStale, readCacheFor])

  // Load archived work orders from _archive/workorders/ (batched stats + shared cache)
  const loadArchivedOrders = useCallback(async () => {
    if (!workspaceFolderPath) return
    const folder = workspaceFolderPath
    const archivePath = `${workspaceFolderPath}/_ct-workorders/_archive/workorders`
    try {
      const entries = await window.electronAPI.fs.readdir(archivePath, { withStats: true })
      const orderFiles = entries.filter(e => !e.isDirectory && isWorkOrderFile(e.name))
      const stamps = stampsFromReaddirEntries(entries)
      const cache = readCacheFor(folder)
      const loads = await cachedReadMany<OrderLoad>(cache, 'archived-order', orderFiles.map(f => f.path), async (path, i) => {
        const file = orderFiles[i]
        const read = await readCtFile(path, `_ct-workorders/_archive/workorders/${file.name}`)
        if (read.kind !== 'loaded') return read
        return { kind: 'loaded', order: { ...parseWorkOrder(file.name, read.content), isArchived: true } }
      }, load => load.kind === 'loaded', { knownStamps: stamps })
      const orders: WorkOrder[] = []
      const readErrors: Record<string, CtReadError> = {}
      orderFiles.forEach((file, i) => {
        const load = loads[i]
        if (load.kind === 'loaded') {
          orders.push(load.order)
        } else if (load.kind === 'error') {
          orders.push({ ...unreadableWorkOrder(file.name), isArchived: true })
          readErrors[file.name] = load.error
        }
      })
      orders.sort((a, b) => b.id.localeCompare(a.id)) // newest first
      if (isStale(folder)) return
      setArchivedOrders(orders)
      setArchivedOrderReadErrors(readErrors)
    } catch {
      if (isStale(folder)) return
      setArchivedOrders([])
      setArchivedOrderReadErrors({})
    }
  }, [workspaceFolderPath, isStale])

  // Load archived bugs from _archive/bugs/ — lazy on toggle flip
  const loadArchivedBugs = useCallback(async () => {
    if (!workspaceFolderPath) return
    const folder = workspaceFolderPath
    const archivePath = `${workspaceFolderPath}/_ct-workorders/_archive/bugs`
    try {
      const entries = await window.electronAPI.fs.readdir(archivePath)
      const bugFiles = entries.filter(e => !e.isDirectory && e.name.startsWith('BUG-') && e.name.endsWith('.md'))
      const bugs: BugEntry[] = []
      const readErrors: CtReadError[] = []
      for (const file of bugFiles) {
        const read = await readCtFile(file.path, `_ct-workorders/_archive/bugs/${file.name}`)
        if (read.kind === 'loaded') {
          const entry = parseBugFile(read.content, `_archive/bugs/${file.name}`)
          if (entry) bugs.push(entry)
        } else if (read.kind === 'error') {
          readErrors.push(read.error)
        }
      }
      bugs.sort((a, b) => b.id.localeCompare(a.id, undefined, { numeric: true }))
      if (isStale(folder)) return
      setArchivedBugs(bugs)
      setArchivedBugReadErrors(readErrors)
    } catch {
      if (isStale(folder)) return
      setArchivedBugs([])
      setArchivedBugReadErrors([])
    }
  }, [workspaceFolderPath, isStale])

  // Load archived plans from _archive/plans/ — lazy on toggle flip
  const loadArchivedBacklog = useCallback(async () => {
    if (!workspaceFolderPath) return
    const folder = workspaceFolderPath
    const archivePath = `${workspaceFolderPath}/_ct-workorders/_archive/plans`
    try {
      const entries = await window.electronAPI.fs.readdir(archivePath)
      const planFiles = entries.filter(e => !e.isDirectory && e.name.startsWith('PLAN-') && e.name.endsWith('.md'))
      const plans: BacklogEntry[] = []
      const readErrors: CtReadError[] = []
      for (const file of planFiles) {
        const read = await readCtFile(file.path, `_ct-workorders/_archive/plans/${file.name}`)
        if (read.kind === 'loaded') {
          const entry = parsePlanFile(read.content, `_archive/plans/${file.name}`)
          if (entry) plans.push(entry)
        } else if (read.kind === 'error') {
          readErrors.push(read.error)
        }
      }
      plans.sort((a, b) => b.id.localeCompare(a.id, undefined, { numeric: true }))
      if (isStale(folder)) return
      setArchivedBacklog(plans)
      setArchivedBacklogReadErrors(readErrors)
    } catch {
      if (isStale(folder)) return
      setArchivedBacklog([])
      setArchivedBacklogReadErrors([])
    }
  }, [workspaceFolderPath, isStale])

  // T0701: `_tower-state.md` + `_tower-config.yaml` (project layer). Both live in `_ct-workorders/`,
  // so the directory watcher's reloadAll keeps them current (R5).
  const loadTowerOverview = useCallback(async () => {
    if (!ctDirPath) return
    const folder = workspaceFolderPath
    const statePath = `${ctDirPath}/_tower-state.md`
    const configPath = `${ctDirPath}/_tower-config.yaml`
    // T1141: skipped when unchanged; only a result with content is kept
    const cache = readCacheFor(folder)
    const readOverview = (path: string) => cachedRead(cache, 'overview', path, () => readOverviewFile(path), r => r.content != null)
    const [stateResult, configResult] = await Promise.all([
      readOverview(statePath),
      readOverview(configPath),
    ])

    let nextState: TowerStateLoad
    if (stateResult.content != null) {
      const parsed = parseTowerState(stateResult.content)
      const logged = summaryErrorLogRef.current
      const { next, line } = towerStateSummaryLog(logged.get(ctDirPath) ?? null, stateResult.content, parsed)
      if (next) logged.set(ctDirPath, next)
      else logged.delete(ctDirPath)
      if (line) window.electronAPI.debug.log(line)
      let mtime: string | null = null
      if (parsed.kind === 'no-summary' && !parsed.lastUpdated) {
        const stat = await window.electronAPI.fs.stat(statePath).catch(() => null)
        mtime = stat?.mtimeMs ? formatMtime(stat.mtimeMs) : null
      }
      nextState = { status: 'loaded', parsed, mtime }
    } else {
      // fs:readFile reports a missing file as a read failure; tell them apart with stat
      const stat = await window.electronAPI.fs.stat(statePath).catch(() => null)
      nextState = stat ? { status: 'error', error: overviewReadError(t, stateResult) } : { status: 'missing' }
    }

    let nextConfig: ProjectConfigLoad
    if (configResult.content != null) {
      nextConfig = { status: 'loaded', content: configResult.content }
    } else {
      const stat = await window.electronAPI.fs.stat(configPath).catch(() => null)
      nextConfig = stat ? { status: 'error', error: overviewReadError(t, configResult) } : { status: 'missing' }
    }

    if (isStale(folder)) return
    setTowerState(nextState)
    setProjectConfig(nextConfig)
    setWorkspacePanelSnapshot<ControlTowerPanelSnapshot>(folder, prev => ({
      ...(prev ?? emptyPanelSnapshot()),
      towerState: nextState,
      projectConfig: nextConfig,
    }))
  }, [ctDirPath, workspaceFolderPath, isStale, t, readCacheFor])

  // T0701: global + default config layers, read by the host this window is bound to. Outside the
  // watched directory, so reloaded when the overview becomes visible and on refresh (R5).
  const loadConfigSources = useCallback(async () => {
    if (!workspaceFolderPath) return
    const folder = workspaceFolderPath
    let next: ConfigSourcesLoad
    try {
      next = { status: 'ok', sources: await window.electronAPI.ctConfig.readSources() }
    } catch (err) {
      next = unsupportedRemoteChannel(err)
        ? { status: 'unsupported' }
        : { status: 'error', error: err instanceof Error ? err.message : String(err) }
      window.electronAPI.debug.log(`[ct-overview] config sources unavailable: ${next.status === 'error' ? next.error : 'no handler on this host'}`)
    }
    if (isStale(folder)) return
    setConfigSources(next)
  }, [workspaceFolderPath, isStale])

  // Detect work order status changes → toast notification
  const detectStatusChanges = useCallback((ctDir: string, newOrders: WorkOrder[]) => {
    const { baseline, notices } = diffWorkOrders(orderBaselineRef.current, ctDir, newOrders)
    orderBaselineRef.current = baseline

    const newIds = notices.filter(n => n.kind === 'new').map(n => n.id)
    if (newIds.length > MAX_NEW_ORDER_TOASTS) {
      const shown = newIds.slice(0, MAX_NEW_ORDER_TOASTS).join(', ')
      addToast(`📋 ${t('controlTower.toast.newOrder')}: ${shown} +${newIds.length - MAX_NEW_ORDER_TOASTS}`, 'info')
    }
    for (const n of notices) {
      if (n.kind === 'completed') {
        addToast(`✅ ${n.id} ${t('controlTower.toast.completed')}`, 'success', 6000)
      } else if (n.kind === 'started') {
        addToast(`🔄 ${n.id} ${t('controlTower.toast.started')}`, 'info')
      } else if (n.kind === 'attention') {
        addToast(`⚠️ ${n.id} → ${statusLabel(n.status)}`, 'warning')
      } else if (newIds.length <= MAX_NEW_ORDER_TOASTS) {
        addToast(`📋 ${t('controlTower.toast.newOrder')}: ${n.id}`, 'info')
      }
    }
  }, [addToast, t])

  // Load work orders from _ct-workorders/
  const loadWorkOrders = useCallback(async () => {
    if (!ctDirPath) return
    const folder = workspaceFolderPath
    const seq = ++orderLoadSeqRef.current
    // A newer load already applied, or the workspace changed while reading (BUG-127)
    const superseded = () => isStale(folder) || seq < appliedOrderLoadSeqRef.current
    const hasCachedOrders = Boolean(getWorkspacePanelSnapshot<ControlTowerPanelSnapshot>(folder)?.hasCtDir)
    if (!hasCachedOrders) setLoading(true)
    try {
      const entries = await window.electronAPI.fs.readdir(ctDirPath, { withStats: true })
      const orderFiles = entries.filter(e => !e.isDirectory && isWorkOrderFile(e.name))
      const stamps = stampsFromReaddirEntries(entries)

      // T1141 (PLAN-077 W5) + shared LRU + readdir stamps: skip unchanged files with zero extra fs:stat IPC
      const cache = readCacheFor(folder)
      const orderStats: CtReadStats = { reused: 0, read: 0 }
      const loads = await cachedReadMany<OrderLoad>(cache, 'order', orderFiles.map(f => f.path), async (path, i) => {
        const file = orderFiles[i]
        const read = await readCtFile(path, `_ct-workorders/${file.name}`)
        if (read.kind !== 'loaded') return read
        const wo = parseWorkOrder(file.name, read.content)
        // T0348 / BUG-078 — silent fire-and-forget drift telemetry.
        // IO + log path live in main process (D090). One caller is enough
        // for Sprint 5 wiring; full ParseWarning fan-out is Sprint 6 polish.
        // T1141: sent when the file is parsed, i.e. once per change of the file.
        if (wo.parseWarnings && wo.parseWarnings.length > 0 && window.electronAPI?.ctDrift) {
          window.electronAPI.ctDrift.log(file.name, wo.parseWarnings).catch(() => {})
        }
        return { kind: 'loaded', order: wo }
      }, load => load.kind === 'loaded', { knownStamps: stamps, statsOut: orderStats })
      if (cache) {
        // T1180: a reload that re-read nothing writes no line.
        if (orderStats.read > 0) window.electronAPI.debug?.log?.(`[ct-read-cache] panel orders: ${orderStats.reused} unchanged, ${orderStats.read} read`)
      }

      const orders: WorkOrder[] = []
      const readErrors: Record<string, CtReadError> = {}
      orderFiles.forEach((file, i) => {
        const load = loads[i]
        if (load.kind === 'error') {
          // T0708 (BUG-172): an unreadable order stays listed as UNKNOWN instead of disappearing
          orders.push(unreadableWorkOrder(file.name))
          readErrors[file.name] = load.error
        } else if (load.kind === 'loaded') {
          orders.push(load.order)
        }
      })

      // Deduplicate by order ID (defensive — prevents React key collisions).
      // T0701 (R4): a status-less report sharing the ID (`T0177-report-….md` next to
      // `T0177-….md`) must not hide the work order itself, whichever sorts first.
      const seen = new Map<string, number>()
      const uniqueOrders: WorkOrder[] = []
      for (const o of orders) {
        const at = seen.get(o.id)
        if (at === undefined) {
          seen.set(o.id, uniqueOrders.length)
          uniqueOrders.push(o)
        } else if (uniqueOrders[at].status === 'UNKNOWN' && o.status !== 'UNKNOWN') {
          uniqueOrders[at] = o
        }
      }

      // Sort: URGENT first, then IN_PROGRESS, PENDING, others, DONE last
      const priority: Record<string, number> = {
        URGENT: 0, IN_PROGRESS: 1, PENDING: 2, BLOCKED: 3,
        PARTIAL: 4, INTERRUPTED: 5, PAUSED: 5, FAILED: 6, FIXED: 7, DONE: 7, ABANDONED: 8,
      }
      uniqueOrders.sort((a, b) => {
        const statusOrder = (priority[a.status] ?? 99) - (priority[b.status] ?? 99)
        if (statusOrder !== 0) return statusOrder
        return b.id.localeCompare(a.id, undefined, { numeric: true })
      })

      if (superseded()) return
      appliedOrderLoadSeqRef.current = seq
      // An unreadable order keeps its last known status for toasts, so becoming readable
      // again is not reported as a status change
      const prev = orderBaselineRef.current
      const forDiff = uniqueOrders.map(o => {
        const known = readErrors[o.filename] && prev?.ctDir === ctDirPath ? prev.statuses.get(o.id) : undefined
        return known ? { ...o, status: known } : o
      })
      detectStatusChanges(ctDirPath, forDiff)
      setWorkOrders(uniqueOrders)
      setOrderReadErrors(readErrors)
      setHasCtDir(true)
      setWorkspacePanelSnapshot<ControlTowerPanelSnapshot>(folder, prev => ({
        ...(prev ?? emptyPanelSnapshot()),
        hasCtDir: true,
        workOrders: uniqueOrders,
        orderReadErrors: readErrors,
      }))
    } catch {
      if (superseded()) return
      appliedOrderLoadSeqRef.current = seq
      // No readable dir: the next successful load starts a fresh, silent baseline
      orderBaselineRef.current = null
      setWorkOrders([])
      setOrderReadErrors({})
      setHasCtDir(false)
      setWorkspacePanelSnapshot<ControlTowerPanelSnapshot>(folder, prev => ({
        ...(prev ?? emptyPanelSnapshot()),
        hasCtDir: false,
        workOrders: [],
        orderReadErrors: {},
      }))
    } finally {
      if (!isStale(folder) && seq === orderLoadSeqRef.current) setLoading(false)
    }
  }, [ctDirPath, workspaceFolderPath, isStale, detectStatusChanges, readCacheFor])

  // Reload all CT data (used by auto-refresh and initial load)
  const reloadAll = useCallback(() => {
    loadWorkOrders()
    loadSprintStatus()
    loadBugs()
    loadBacklog()
    loadDecisions()
    loadEpics()
    loadTowerOverview()
  }, [loadWorkOrders, loadSprintStatus, loadBugs, loadBacklog, loadDecisions, loadEpics, loadTowerOverview])

  // Force-refresh: destroy + recreate watcher, then re-read all data from disk.
  // This recovers from broken watcher state (e.g. after git mv buffer overflow on Windows).
  const forceRefresh = useCallback(async () => {
    if (!ctDirPath) return
    // Reset watchers to recover from broken state
    await window.electronAPI.fs.resetWatch(ctDirPath)
    if (bmadOutputPath) {
      window.electronAPI.fs.resetWatch(bmadOutputPath)
    }
    // Re-read all data fresh from disk (T1141: nothing kept from earlier reads)
    clearSharedCtReadCache(workspaceFolderPath)
    reloadAll()
    loadConfigSources()
    if (showArchivedOrders || showArchivedDeliverables) loadArchivedOrders()
    if (showArchivedBugs) loadArchivedBugs()
    if (showArchivedBacklog) loadArchivedBacklog()
  }, [ctDirPath, bmadOutputPath, reloadAll, loadConfigSources, showArchivedOrders, showArchivedDeliverables, loadArchivedOrders, showArchivedBugs, loadArchivedBugs, showArchivedBacklog, loadArchivedBacklog])

  // Initial load
  useEffect(() => {
    if (!isVisible || !ctDirPath) return
    reloadAll()
  }, [isVisible, ctDirPath, reloadAll])

  // BUG-127: on any workspace switch, reset the toast baseline so changes made while another
  // workspace was shown are absorbed silently by the first reload of the target workspace.
  useEffect(() => {
    orderBaselineRef.current = null
  }, [workspaceFolderPath])

  // Reset pagination when filter, archive toggle, or page size changes
  useEffect(() => {
    setOrdersPage(1)
  }, [filterStatus, showArchivedOrders, ordersPageSize])

  // PLAN-073 W2 / T1071: the overview's *config edit dialog. BAT only writes the file: a running
  // Tower applies it at its next start or `*rescan`; `auto-session` changes the tab mode only after
  // the Tower's next `--set-role` (CT, D751). Project layer: the `_ct-workorders/` watcher re-reads it;
  // global layer: re-read here.
  const configEdit = useMemo<ConfigEditBinding | undefined>(() => {
    if (!workspaceFolderPath) return undefined
    return {
      workspaceFolder: workspaceFolderPath,
      unsupported: configEditUnsupported,
      onUnsupported: () => setConfigEditUnsupported(true),
      onSaved: ({ layer, key, op }) => {
        const layerText = t(`controlTower.overview.layer.${layer}`)
        const parts = [t(op === 'remove' ? 'controlTower.overview.edit.savedRemove' : 'controlTower.overview.edit.saved', { key, layer: layerText })]
        if (key === 'auto-session') parts.push(t('controlTower.overview.edit.savedAutoSession'))
        addToast(`⚙️ ${parts.join(' ')}`, 'success', 10000)
        if (layer === 'global') loadConfigSources()
      },
      onConflict: layer => {
        if (layer === 'global') loadConfigSources()
        else loadTowerOverview()
      },
    }
  }, [workspaceFolderPath, configEditUnsupported, t, addToast, loadConfigSources, loadTowerOverview])

  // T0701: re-read the out-of-workspace config layers each time the overview becomes visible
  const overviewVisible = isVisible && activeTab === 'sprint' && !!ctDirPath
  useEffect(() => {
    if (overviewVisible) loadConfigSources()
  }, [overviewVisible, loadConfigSources])

  // Watch _ct-workorders/, _bmad-output/, and .git/index for changes
  useEffect(() => {
    if (!isVisible || !ctDirPath || !workspaceFolderPath) return

    ctDirRef.current = ctDirPath
    // T0906: shared with the Inbox data source (one fs:watch per directory per window)
    const releaseCtDir = acquireDirWatch(ctDirPath)

    // Also watch _bmad-output/ if present (for Workflow/Epics auto-refresh)
    if (bmadOutputPath) {
      window.electronAPI.fs.watch(bmadOutputPath).then((ok: boolean) => {
        if (ok) bmadOutputRef.current = bmadOutputPath
      })
    }

    // P1: Watch .git/ directory for git operations (merge, pull, mv, checkout)
    const gitDirPath = `${workspaceFolderPath}/.git`
    let gitWatchActive = false
    window.electronAPI.fs.watch(gitDirPath).then((ok: boolean) => {
      gitWatchActive = ok
    })

    const unsubscribe = window.electronAPI.fs.onChanged((changedPath: string) => {
      if (changedPath === ctDirRef.current) {
        reloadAll()
      } else if (changedPath === bmadOutputRef.current) {
        loadEpics()
      } else if (changedPath === gitDirPath) {
        // Git operation detected (commit, merge, pull, checkout, mv)
        // Trigger a full refresh to catch any file changes
        reloadAll()
      }
    })

    return () => {
      unsubscribe()
      releaseCtDir()
      if (bmadOutputRef.current) {
        window.electronAPI.fs.unwatch(bmadOutputRef.current)
        bmadOutputRef.current = null
      }
      if (gitWatchActive) {
        window.electronAPI.fs.unwatch(gitDirPath)
      }
    }
  }, [isVisible, ctDirPath, bmadOutputPath, workspaceFolderPath, reloadAll, loadEpics])

  // PLAN-068 W4 / T0906: the Inbox asked for a sub-tab (BUG to accept → Bugs, counts → Bugs / Backlog / Work orders)
  useEffect(() => {
    // T1113: a request for「📦 產出」may carry a category (a category chip in the Inbox)
    const show = (tab: ControlTowerTabRequest | null) => {
      const category = takeDeliverablesCategoryRequest()
      if (tab) setActiveTab(tab)
      if (tab === 'deliverables' && category !== null) setRequestedDeliverableCategory(category)
    }
    show(takeControlTowerTabRequest())
    const onRequest = () => show(takeControlTowerTabRequest())
    window.addEventListener(OPEN_CONTROL_TOWER_TAB_EVENT, onRequest)
    return () => window.removeEventListener(OPEN_CONTROL_TOWER_TAB_EVENT, onRequest)
  }, [])

  // Load/clear archived orders when toggle changes (T1113: either the Orders or the「📦 產出」toggle)
  const needsArchivedOrders = showArchivedOrders || showArchivedDeliverables
  useEffect(() => {
    if (needsArchivedOrders) {
      loadArchivedOrders()
    } else {
      setArchivedOrders([])
      setArchivedOrderReadErrors({})
    }
  }, [needsArchivedOrders, loadArchivedOrders])

  useEffect(() => {
    if (showArchivedBugs) {
      loadArchivedBugs()
    } else {
      setArchivedBugs([])
      setArchivedBugReadErrors([])
    }
  }, [showArchivedBugs, loadArchivedBugs])

  useEffect(() => {
    if (showArchivedBacklog) {
      loadArchivedBacklog()
    } else {
      setArchivedBacklog([])
      setArchivedBacklogReadErrors([])
    }
  }, [showArchivedBacklog, loadArchivedBacklog])

  // Combined active + archived orders, then apply status filter (consistent with BugTrackerView/BacklogView)
  const allOrders = showArchivedOrders ? [...workOrders, ...archivedOrders] : workOrders

  // PLAN-075 / T1113: the work orders whose frontmatter has `deliverables` (archived ones with the tab's own toggle)
  const deliverableOrders = useMemo<DeliverableOrder[]>(() => {
    const source = showArchivedDeliverables ? [...workOrders, ...archivedOrders] : workOrders
    return source
      .filter(order => order.deliverables || order.deliverablesSkipped)
      .map(order => ({
        id: order.id,
        filename: order.filename,
        completedAt: order.completedAt,
        createdAt: order.createdAt,
        archived: order.isArchived === true,
        deliverables: order.deliverables ?? [],
        skipped: order.deliverablesSkipped,
      }))
  }, [workOrders, archivedOrders, showArchivedDeliverables])
  const takeRequestedDeliverableCategory = useCallback(() => setRequestedDeliverableCategory(null), [])
  const displayOrders = filterStatus === 'all'
    ? allOrders
    : allOrders.filter(o => o.status === filterStatus)
  const totalOrderPages = Math.max(1, Math.ceil(displayOrders.length / ordersPageSize))
  const safeOrderPage = Math.min(ordersPage, totalOrderPages)
  const orderStart = (safeOrderPage - 1) * ordersPageSize
  const pagedOrders = displayOrders.slice(orderStart, orderStart + ordersPageSize)
  const archiveHint = useMemo(() => evaluateWorkOrderArchiveHint(workOrders), [workOrders])

  const changeOrdersPage = (next: number) => {
    setOrdersPage(Math.max(1, Math.min(totalOrderPages, next)))
    if (orderListRef.current) orderListRef.current.scrollTop = 0
  }
  const changeOrdersPageSize = (next: OrderPageSize) => {
    setOrdersPageSize(next)
    try { localStorage.setItem(ORDER_PAGE_SIZE_KEY, String(next)) } catch { /* a preference */ }
  }

  const activeCount = workOrders.filter(o => o.status === 'IN_PROGRESS' || o.status === 'URGENT').length
  const pendingCount = workOrders.filter(o => o.status === 'PENDING').length
  const doneCount = workOrders.filter(o => o.status === 'DONE').length
  const abandonedCount = workOrders.filter(o => o.status === 'ABANDONED').length
  // T0701 (R4): legacy files with no status (reports) — shown apart, never as pending
  const noStatusCount = workOrders.filter(o => o.status === 'UNKNOWN').length

  // T0708 (BUG-172): read failures, formatted for the views
  const orderReadError = (o: WorkOrder) => (o.isArchived ? archivedOrderReadErrors : orderReadErrors)[o.filename]
  /** T0998: full id + title on hover (the title text stays truncated); a read error shows its full text. */
  const orderCardTooltip = (o: WorkOrder) => {
    const error = orderReadError(o)
    return ctItemTooltip(o.id, error ? `⚠️ ${formatCtReadError(t, error)}` : o.title)
  }
  const readErrorTexts = (...errors: Array<CtReadError | null | undefined>) =>
    errors.filter((e): e is CtReadError => !!e).map(e => formatCtReadError(t, e))

  if (!isVisible) return null

  // No workspace folder
  if (!workspaceFolderPath) {
    return (
      <div className="ct-panel">
        <div className="ct-panel-header">
          <h3>{t('controlTower.title')}</h3>
        </div>
        <div className="ct-empty">{t('controlTower.noWorkspace')}</div>
      </div>
    )
  }

  // No _ct-workorders/ directory
  if (!hasCtDir && !loading) {
    return (
      <div className="ct-panel">
        <div className="ct-panel-header">
          <h3>{t('controlTower.title')}</h3>
        </div>
        <div className="ct-empty">
          <div className="ct-empty-icon">🗼</div>
          <p>{t('controlTower.notDetected')}</p>
          <code className="ct-path">_ct-workorders/</code>
        </div>
      </div>
    )
  }

  return (
    <div className="ct-panel">
      <CtToast messages={toastMessages} onDismiss={dismissToast} />

      <div className="ct-panel-header">
        <h3>{t('controlTower.title')}</h3>
        <div className="ct-header-actions">
          <button className="ct-refresh-btn" onClick={forceRefresh} title={t('controlTower.refresh')}>
            ↻
          </button>
        </div>
      </div>

      {/* Sub-tabs: Sprint | Orders | Epics | ... */}
      <div className="ct-tabs">
        <button
          className={`ct-tab${activeTab === 'sprint' ? ' active' : ''}`}
          onClick={() => setActiveTab('sprint')}
        >
          {t('controlTower.tab.sprint')}
        </button>
        <button
          className={`ct-tab${activeTab === 'orders' ? ' active' : ''}`}
          onClick={() => setActiveTab('orders')}
        >
          {t('controlTower.tab.orders')}
        </button>
        <button
          className={`ct-tab${activeTab === 'deliverables' ? ' active' : ''}`}
          data-ct-tab="deliverables"
          onClick={() => setActiveTab('deliverables')}
        >
          {t('controlTower.tab.deliverables')}
        </button>
        <button
          className={`ct-tab${activeTab === 'kanban' ? ' active' : ''}`}
          onClick={() => setActiveTab('kanban')}
        >
          {t('controlTower.tab.epics')}
        </button>
        <button
          className={`ct-tab${activeTab === 'workflow' ? ' active' : ''}`}
          onClick={() => setActiveTab('workflow')}
        >
          {t('controlTower.tab.workflow')}
        </button>
        <button
          className={`ct-tab${activeTab === 'bugs' ? ' active' : ''}`}
          onClick={() => setActiveTab('bugs')}
        >
          {t('controlTower.tab.bugs')}
        </button>
        <button
          className={`ct-tab${activeTab === 'backlog' ? ' active' : ''}`}
          onClick={() => setActiveTab('backlog')}
        >
          {t('controlTower.tab.backlog')}
        </button>
        <button
          className={`ct-tab${activeTab === 'decisions' ? ' active' : ''}`}
          onClick={() => setActiveTab('decisions')}
        >
          {t('controlTower.tab.decisions')}
        </button>
      </div>

      {/* Summary bar. T1178: on the Epics / Workflow tabs it counts the BMad data the list below shows
          (same result object); the work order counts stay on every other tab. */}
      <div className="ct-summary">
        {activeTab === 'kanban' && (
          <>
            <BmadEpicsSummaryBadges summary={summarizeEpics(bmadEpics)} />
            <BmadDetectionBadge detection={bmadDetection} />
          </>
        )}
        {activeTab === 'workflow' && (
          <>
            <BmadWorkflowSummaryBadges summary={summarizeWorkflow(bmadWorkflow)} />
            <BmadDetectionBadge detection={bmadDetection} />
          </>
        )}
        {activeTab !== 'kanban' && activeTab !== 'workflow' && (
          <>
            {activeCount > 0 && <span className="ct-badge ct-status-in-progress">{activeCount} active</span>}
            {pendingCount > 0 && <span className="ct-badge ct-status-pending">{pendingCount} pending</span>}
            {doneCount > 0 && <span className="ct-badge ct-status-done">{doneCount} done</span>}
            {abandonedCount > 0 && <span className="ct-badge ct-status-abandoned">{abandonedCount} inactive</span>}
            {noStatusCount > 0 && <span className="ct-badge ct-status-unknown">{noStatusCount} no status</span>}
            <span className="ct-badge ct-total">{workOrders.length} total</span>
          </>
        )}
        {activeTab === 'orders' && (
          <label className="ct-archive-toggle">
            <input
              type="checkbox"
              checked={showArchivedOrders}
              onChange={e => setShowArchivedOrders(e.target.checked)}
            />
            📦 {t('controlTower.includeArchived')}
          </label>
        )}
      </div>

      {/* Tab content */}
      <div className="ct-tab-content" style={{ display: activeTab === 'sprint' ? undefined : 'none' }}>
        {/* T0701: mounted only while shown — it repeats work order titles from the Orders tab */}
        {activeTab === 'sprint' && (
          <TowerOverview
            towerState={towerState}
            workOrders={workOrders}
            projectConfig={projectConfig}
            configSources={configSources}
            sprintStatus={sprintStatus}
            sprintReadError={sprintReadError ? formatCtReadError(t, sprintReadError) : null}
            ctDirPath={ctDirPath}
            onOpenFile={openFileInFilesTab}
            todoInInbox={todoInInbox}
            onOpenInbox={requestOpenInbox}
            configEdit={configEdit}
          />
        )}
      </div>

      <div className="ct-orders-tab" style={{ display: activeTab === 'orders' ? undefined : 'none' }}>
        {/* Filter bar */}
        <div className="ct-filter-bar">
          {(['all', 'URGENT', 'IN_PROGRESS', 'PENDING', 'BLOCKED', 'FIXED', 'DONE', 'ABANDONED'] as const).map(s => (
            <button
              key={s}
              className={`ct-filter-btn${filterStatus === s ? ' active' : ''}`}
              onClick={() => setFilterStatus(s)}
            >
              {s === 'all' ? t('controlTower.all') : statusLabel(s)}
            </button>
          ))}
        </div>

        {archiveHint.suggest && ctDirPath && !dismissedArchiveHints.has(ctDirPath) && (
          <div className="ct-archive-hint-banner" data-ct-archive-hint="" role="status">
            <span className="ct-archive-hint-text">
              📦 {t('controlTower.archiveHint', { total: archiveHint.total, closed: archiveHint.closed })}
            </span>
            <button
              type="button"
              className="ct-archive-hint-dismiss"
              aria-label={t('common.close')}
              title={t('common.close')}
              onClick={() => setDismissedArchiveHints(prev => new Set(prev).add(ctDirPath))}
            >
              ×
            </button>
          </div>
        )}

        {/* Work order list */}
        <div className="ct-order-list" ref={orderListRef}>
          {loading && <div className="ct-loading">{t('controlTower.loading')}</div>}
          {!loading && displayOrders.length === 0 && (
            <div className="ct-empty-list">{t('controlTower.noOrders')}</div>
          )}
          {pagedOrders.map(order => (
            <div
              key={order.isArchived ? `arch-${order.id}` : order.id}
              className={`ct-order-card ${statusColor(order.status)}${expandedId === order.id ? ' expanded' : ''}${order.isArchived ? ' ct-archived-item' : ''}`}
              onClick={() => setExpandedId(prev => prev === order.id ? null : order.id)}
            >
              <div className="ct-order-header" title={orderCardTooltip(order)}>
                <span className="ct-order-id">{order.id}</span>
                {orderReadError(order) ? (
                  <span className="ct-order-title ct-read-error">⚠️ {formatCtReadError(t, orderReadError(order))}</span>
                ) : (
                  <span className="ct-order-title">{order.title}</span>
                )}
                <span className={`ct-status-badge ${statusColor(order.status)}`}>
                  {statusLabel(order.status)}
                </span>
              </div>

              {expandedId === order.id && (
                <div className="ct-order-detail">
                  {order.createdAt && (
                    <div className="ct-detail-row">
                      <span className="ct-detail-label">{t('controlTower.created')}</span>
                      <span>{order.createdAt}</span>
                    </div>
                  )}
                  {order.startedAt && (
                    <div className="ct-detail-row">
                      <span className="ct-detail-label">{t('controlTower.started')}</span>
                      <span>{order.startedAt}</span>
                    </div>
                  )}
                  {order.estimatedSize && (
                    <div className="ct-detail-row">
                      <span className="ct-detail-label">{t('controlTower.size')}</span>
                      <span>{order.estimatedSize}</span>
                    </div>
                  )}
                  {order.contextRisk && (
                    <div className="ct-detail-row">
                      <span className="ct-detail-label">{t('controlTower.risk')}</span>
                      <span>{order.contextRisk}</span>
                    </div>
                  )}
                  {order.targetSubproject && (
                    <div className="ct-detail-row">
                      <span className="ct-detail-label">{t('controlTower.subproject')}</span>
                      <span>{order.targetSubproject}</span>
                    </div>
                  )}
                  {order.frontmatter && (
                    <CtFrontmatterTable frontmatter={order.frontmatter} kind="workorder" skipKeys={keysShownAbove(order)} viewFileHint />
                  )}
                  <div className="ct-order-actions">
                    {onExecWorkOrder && (order.status === 'PENDING' || order.status === 'URGENT') && (
                      <button
                        className="ct-exec-btn"
                        onClick={e => { e.stopPropagation(); onExecWorkOrder(order.id) }}
                      >
                        ▶ {t('controlTower.execute')}
                      </button>
                    )}
                    {onDoneWorkOrder && DONE_ELIGIBLE.has(order.status) && (
                      <button
                        className="ct-done-btn"
                        onClick={e => { e.stopPropagation(); onDoneWorkOrder(order.id) }}
                      >
                        🔧 {t('controlTower.done')}
                      </button>
                    )}
                    <button
                      className="ct-view-file-btn"
                      onClick={e => {
                        e.stopPropagation()
                        if (!ctDirPath) return
                        const filePath = order.isArchived
                          ? `${ctDirPath}/_archive/workorders/${order.filename}`
                          : `${ctDirPath}/${order.filename}`
                        openFileInFilesTab(filePath)
                      }}
                    >
                      📄 {t('controlTower.viewFile')}
                    </button>
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>

        {(displayOrders.length > ORDER_PAGE_SIZES[0] || totalOrderPages > 1) && (
          <div className="ct-deliv-pager ct-orders-pager" data-ct-orders-pager="">
            <span className="deliv-muted">
              {t('controlTower.ordersRange', { start: orderStart + 1, end: orderStart + pagedOrders.length, total: displayOrders.length })}
            </span>
            {totalOrderPages > 1 && (
              <div className="ct-deliv-pager-controls">
                <button type="button" className="inbox-btn deliv-page-btn" disabled={safeOrderPage <= 1} aria-label={t('deliverables.firstPage')} onClick={() => changeOrdersPage(1)}>«</button>
                <button type="button" className="inbox-btn deliv-page-btn" disabled={safeOrderPage <= 1} aria-label={t('deliverables.prevPage')} onClick={() => changeOrdersPage(safeOrderPage - 1)}>‹</button>
                <span className="deliv-page-num" data-ct-orders-page={`${safeOrderPage}/${totalOrderPages}`}>{safeOrderPage} / {totalOrderPages}</span>
                <button type="button" className="inbox-btn deliv-page-btn" disabled={safeOrderPage >= totalOrderPages} aria-label={t('deliverables.nextPage')} onClick={() => changeOrdersPage(safeOrderPage + 1)}>›</button>
                <button type="button" className="inbox-btn deliv-page-btn" disabled={safeOrderPage >= totalOrderPages} aria-label={t('deliverables.lastPage')} onClick={() => changeOrdersPage(totalOrderPages)}>»</button>
              </div>
            )}
            <select
              className="deliv-pagesize"
              aria-label={t('deliverables.perPage')}
              data-ct-orders-pagesize=""
              value={ordersPageSize}
              onChange={e => {
                const n = Number(e.target.value)
                changeOrdersPageSize(n === 100 ? 100 : n === 200 ? 200 : 50)
              }}
            >
              {ORDER_PAGE_SIZES.map(size => <option key={size} value={size}>{t('controlTower.ordersPageSize', { count: size })}</option>)}
            </select>
          </div>
        )}
      </div>

      {/* PLAN-075 / T1113: mounted only while shown — its fs:stat pass runs only then */}
      {activeTab === 'deliverables' && workspaceFolderPath && (
        <div className="ct-tab-content">
          <ControlTowerDeliverablesView
            folder={workspaceFolderPath}
            orders={deliverableOrders}
            refresh={deliverableOrders}
            loading={loading}
            showArchived={showArchivedDeliverables}
            onShowArchivedChange={setShowArchivedDeliverables}
            requestedCategory={requestedDeliverableCategory}
            onRequestedCategoryTaken={takeRequestedDeliverableCategory}
          />
        </div>
      )}

      <div className="ct-tab-content" style={{ display: activeTab === 'kanban' ? undefined : 'none' }}>
        <BmadEpicsView
          epics={bmadEpics}
          loading={loading}
          ctDirPath={ctDirPath}
          readErrors={readErrorTexts(...bmadReadErrors)}
          detection={bmadDetection}
          workspaceFolderPath={workspaceFolderPath}
        />
      </div>

      <div className="ct-tab-content" style={{ display: activeTab === 'workflow' ? undefined : 'none' }}>
        <BmadWorkflowView
          workflow={bmadWorkflow}
          loading={loading}
          bmadOutputPath={bmadOutputPath ?? ''}
          detection={bmadDetection}
          workspaceFolderPath={workspaceFolderPath}
        />
      </div>

      <div className="ct-tab-content" style={{ display: activeTab === 'bugs' ? undefined : 'none' }}>
        <BugTrackerView
          bugs={showArchivedBugs ? [...bugEntries, ...archivedBugs] : bugEntries}
          loading={loading}
          ctDirPath={ctDirPath}
          showArchived={showArchivedBugs}
          onShowArchivedChange={setShowArchivedBugs}
          readErrors={readErrorTexts(bugReadError, ...(showArchivedBugs ? archivedBugReadErrors : []))}
        />
      </div>

      <div className="ct-tab-content" style={{ display: activeTab === 'backlog' ? undefined : 'none' }}>
        <BacklogView
          entries={showArchivedBacklog ? [...backlogEntries, ...archivedBacklog] : backlogEntries}
          loading={loading}
          ctDirPath={ctDirPath}
          showArchived={showArchivedBacklog}
          onShowArchivedChange={setShowArchivedBacklog}
          readErrors={readErrorTexts(backlogReadError, ...(showArchivedBacklog ? archivedBacklogReadErrors : []))}
        />
      </div>

      <div className="ct-tab-content" style={{ display: activeTab === 'decisions' ? undefined : 'none' }}>
        <DecisionsView
          decisions={decisions}
          loading={loading}
          rawContent={decisionRawContent}
          ctDirPath={ctDirPath}
          readErrors={readErrorTexts(decisionReadError)}
        />
      </div>
    </div>
  )
}

// BMad Workflow data model — tracks 4-phase BMad-Method completion via file existence.
// T1178: the v6.12 spec flow gets its own phases (`buildSpecWorkflowPhases`); src/lib/bmad-project.ts
// decides which phases a project shows and where the BMad output directories are (`_bmad` config).

import type { BmadV7State, StoryStatus } from './bmad-epic'

export type PhaseStatus = 'NOT_STARTED' | 'PARTIAL' | 'DONE'

export interface BmadPhaseArtifact {
  name: string          // e.g. 'PRD.md'
  displayName: string   // e.g. 'Product Requirements Document'
  exists: boolean
  dir: string           // subdirectory within _bmad-output/
  /** T1178: the file to open (resolved from the `_bmad` config); without it the view joins output path + dir + name */
  path?: string
  /** T1178: spec flow — status of a story / implementation spec (raw value in `statusLabel`) */
  itemStatus?: StoryStatus
  statusLabel?: string
}

export interface BmadPhase {
  id: number
  name: string          // English phase name
  status: PhaseStatus
  artifacts: BmadPhaseArtifact[]
  isRequired: boolean   // Phase 1 is optional
  /** T1178: 'spec' for the v6.12 spec-flow phases; T1181: 'v7' for a v7 board group; absent = classic */
  flow?: 'spec' | 'v7'
  /** T1181: i18n key of the shown name (v7 groups); `name` stays the stable id */
  labelKey?: string
}

export interface BmadWorkflow {
  phases: BmadPhase[]
  completedPhases: number
  totalPhases: number
  /** T1181: v7 — the phases are board groups (counted by items, not by phases) */
  board?: true
}

// Phase → artifact mapping calibrated with actual BMad output
// Reference: D:\ForgejoGit\<專案A>\_bmad-output\
interface PhaseDefinition {
  id: number
  name: string
  required: boolean
  artifacts: ReadonlyArray<{ name: string; displayName: string; dir: string }>
}

export const PHASE_DEFINITIONS: readonly PhaseDefinition[] = [
  {
    id: 1,
    name: 'Analysis',
    required: false,
    artifacts: [
      { name: 'product-brief.md', displayName: 'Product Brief', dir: 'planning-artifacts' },
    ],
  },
  {
    id: 2,
    name: 'Planning',
    required: true,
    artifacts: [
      { name: 'PRD.md', displayName: 'Product Requirements Document', dir: 'planning-artifacts' },
      { name: 'ux-design.md', displayName: 'UX Design', dir: 'planning-artifacts' },
    ],
  },
  {
    id: 3,
    name: 'Solutioning',
    required: true,
    artifacts: [
      { name: 'architecture.md', displayName: 'Architecture', dir: 'planning-artifacts' },
      { name: 'epics.md', displayName: 'Epics', dir: 'planning-artifacts' },
      { name: 'implementation-readiness.md', displayName: 'Implementation Readiness', dir: 'planning-artifacts' },
    ],
  },
  {
    id: 4,
    name: 'Implementation',
    required: true,
    artifacts: [
      { name: 'sprint-status.yaml', displayName: 'Sprint Status', dir: 'implementation-artifacts' },
    ],
  },
]

function computePhaseStatus(artifacts: BmadPhaseArtifact[]): PhaseStatus {
  const existCount = artifacts.filter(a => a.exists).length
  if (existCount === 0) return 'NOT_STARTED'
  if (existCount === artifacts.length) return 'DONE'
  return 'PARTIAL'
}

/** Build workflow state from a map of "dir/filename" → exists */
export function buildBmadWorkflow(
  fileExistsMap: Record<string, boolean>,
): BmadWorkflow {
  const phases: BmadPhase[] = PHASE_DEFINITIONS.map(def => {
    const artifacts: BmadPhaseArtifact[] = def.artifacts.map(a => ({
      name: a.name,
      displayName: a.displayName,
      exists: fileExistsMap[`${a.dir}/${a.name}`] ?? false,
      dir: a.dir,
    }))
    return {
      id: def.id,
      name: def.name,
      status: computePhaseStatus(artifacts),
      artifacts,
      isRequired: def.required,
    }
  })

  return {
    phases,
    completedPhases: phases.filter(p => p.status === 'DONE').length,
    totalPhases: phases.length,
  }
}

// ─── T1178: v6.12 spec flow ────────────────────────────────────────────────

export interface SpecWorkflowInput {
  /** entries of `{planning_artifacts}` (files and folders), shown only when the classic phases are not */
  planning: ReadonlyArray<{ name: string; path: string }> | null
  /** spec folders under the spec root (`{output_folder}/specs` by default), each with its SPEC.md */
  specFolders: ReadonlyArray<{ folder: string; specPath: string; storiesPath: string | null }>
  /** story spec files and implementation specs, with their frontmatter status */
  builds: ReadonlyArray<{ name: string; title: string; path: string; status: StoryStatus; rawStatus?: string; note?: string }>
  /** other files of `{implementation_artifacts}` that belong to the spec flow (e.g. deferred-work.md) */
  extras: ReadonlyArray<{ name: string; path: string }>
}

/**
 * T1178: phases of the v6.12 spec flow — Planning (optional, `{planning_artifacts}` entries),
 * Spec (`bmad-spec`: SPEC.md per spec folder), Story Breakdown (optional, `stories.yaml` per folder),
 * Implementation (`bmad-build`: story spec files + `{implementation_artifacts}/spec-*.md`, by status).
 * Ids are 1-based here; `combineWorkflow` renumbers when classic phases come first.
 */
export function buildSpecWorkflowPhases(input: SpecWorkflowInput): BmadPhase[] {
  const phases: BmadPhase[] = []
  if (input.planning) {
    const artifacts = input.planning.map(e => ({ name: e.name, displayName: e.name, exists: true, dir: 'planning-artifacts', path: e.path }))
    phases.push({ id: 0, name: 'Planning', status: artifacts.length ? 'DONE' : 'NOT_STARTED', artifacts, isRequired: false, flow: 'spec' })
  }
  const specArtifacts = input.specFolders.map(f => ({ name: `${f.folder}/SPEC.md`, displayName: f.folder, exists: true, dir: 'specs', path: f.specPath }))
  phases.push({ id: 0, name: 'Spec', status: specArtifacts.length ? 'DONE' : 'NOT_STARTED', artifacts: specArtifacts, isRequired: true, flow: 'spec' })
  const storyArtifacts = input.specFolders.map(f => ({
    name: `${f.folder}/stories.yaml`, displayName: f.folder, exists: f.storiesPath !== null, dir: 'specs', ...(f.storiesPath ? { path: f.storiesPath } : {}),
  }))
  phases.push({ id: 0, name: 'Story Breakdown', status: computePhaseStatus(storyArtifacts), artifacts: storyArtifacts, isRequired: false, flow: 'spec' })
  const buildArtifacts: BmadPhaseArtifact[] = [
    ...input.builds.map(b => ({
      name: b.note ? `${b.name} · ${b.note}` : b.name, displayName: b.title, exists: true, dir: 'implementation-artifacts', path: b.path,
      itemStatus: b.status, ...(b.rawStatus ? { statusLabel: b.rawStatus } : {}),
    })),
    ...input.extras.map(e => ({ name: e.name, displayName: e.name, exists: true, dir: 'implementation-artifacts', path: e.path })),
  ]
  const statuses = input.builds.map(b => b.status)
  const buildStatus: PhaseStatus = statuses.length === 0
    ? 'NOT_STARTED'
    : statuses.every(s => s === 'DONE') ? 'DONE' : 'PARTIAL'
  phases.push({ id: 0, name: 'Implementation', status: buildStatus, artifacts: buildArtifacts, isRequired: true, flow: 'spec' })
  return phases.map((p, i) => ({ ...p, id: i + 1 }))
}

/** T1178: classic phases first (when shown), then spec-flow phases, numbered 1… */
export function combineWorkflow(classic: BmadWorkflow | null, specPhases: readonly BmadPhase[]): BmadWorkflow {
  if (specPhases.length === 0 && classic) return classic
  const offset = classic ? classic.phases.length : 0
  const phases = [...(classic?.phases ?? []), ...specPhases.map((p, i) => ({ ...p, id: offset + i + 1 }))]
  return {
    phases,
    completedPhases: phases.filter(p => p.status === 'DONE').length,
    totalPhases: phases.length,
  }
}

// ─── T1181: BMad v7.3.0 ticket tree ────────────────────────────────────────

export interface V7WorkflowItem {
  /** shown file / ref, e.g. `initiative-shop/tickets/epic-cart/tickets/story-add.md` */
  name: string
  title: string
  path: string
  status: StoryStatus
  rawStatus?: string
  state: BmadV7State
}

/** Board groups in `tickets.py` order (`STATES`), `planned` (a bare entry) first */
export const V7_BOARD_STATES: readonly BmadV7State[] = ['planned', 'backlog', 'in-progress', 'review', 'done', 'dropped']

/**
 * T1181: Workflow tab for v7 — the ticket-tree tickets by board state (`tickets.py:64-74` `STATE_OF`),
 * then `{output_folder}/backlog/` (standalone tickets) and the work outside the ticket tree
 * (`{initiative_folder}/spec-<slug>.md` and result files), each as one group. `planned` is shown only
 * when a bare entry exists; the other board states always (empty = NOT_STARTED, so a tree with no
 * tickets is the empty state).
 */
export function buildV7WorkflowPhases(input: {
  tree: readonly V7WorkflowItem[]
  backlog: readonly V7WorkflowItem[]
  unticketed: readonly V7WorkflowItem[]
}): BmadWorkflow {
  const artifact = (i: V7WorkflowItem): BmadPhaseArtifact => ({
    name: i.name, displayName: i.title, exists: true, dir: '', path: i.path, itemStatus: i.status, ...(i.rawStatus ? { statusLabel: i.rawStatus } : {}),
  })
  const phase = (name: string, labelKey: string, items: readonly V7WorkflowItem[], doneGroup: boolean): BmadPhase => ({
    id: 0, name, labelKey, flow: 'v7', isRequired: true, artifacts: items.map(artifact),
    status: items.length === 0 ? 'NOT_STARTED' : doneGroup ? 'DONE' : 'PARTIAL',
  })
  const phases: BmadPhase[] = []
  for (const state of V7_BOARD_STATES) {
    const items = input.tree.filter(i => i.state === state)
    if (state === 'planned' && items.length === 0) continue
    phases.push(phase(state, `controlTower.workflow.v7State.${state}`, items, state === 'done' || state === 'dropped'))
  }
  if (input.backlog.length > 0) phases.push(phase('backlog-folder', 'controlTower.workflow.v7BacklogFolder', input.backlog, false))
  if (input.unticketed.length > 0) phases.push(phase('unticketed', 'controlTower.workflow.v7Unticketed', input.unticketed, false))
  const numbered = phases.map((p, i) => ({ ...p, id: i + 1 }))
  return { phases: numbered, completedPhases: numbered.filter(p => p.status === 'DONE').length, totalPhases: numbered.length, board: true }
}

export interface BmadWorkflowSummary {
  completedPhases: number
  totalPhases: number
  /** artifacts that exist (the rows with ✅) */
  itemCount: number
  /** stories / implementation specs whose status is done (spec flow) */
  doneCount: number
  /** T1181: v7 board only (absent otherwise) — `built` (awaiting acceptance), `blocked`, `dropped` rows */
  builtCount?: number
  blockedCount?: number
  droppedCount?: number
  board?: true
}

/**
 * T1178: counts shown above the Workflow list, read from the same `BmadWorkflow` the list renders;
 * `itemCount` is 0 exactly when every phase is NOT_STARTED (the empty state).
 * T1181: a v7 board also counts `built` / `blocked` / `dropped` rows (v6 results unchanged).
 */
export function summarizeWorkflow(workflow: BmadWorkflow | null): BmadWorkflowSummary {
  if (!workflow || isWorkflowEmpty(workflow)) return { completedPhases: 0, totalPhases: 0, itemCount: 0, doneCount: 0 }
  const artifacts = workflow.phases.flatMap(p => p.artifacts)
  const summary: BmadWorkflowSummary = {
    completedPhases: workflow.completedPhases,
    totalPhases: workflow.totalPhases,
    itemCount: artifacts.filter(a => a.exists).length,
    doneCount: artifacts.filter(a => a.itemStatus === 'DONE').length,
  }
  if (workflow.board) {
    Object.assign(summary, {
      builtCount: artifacts.filter(a => a.itemStatus === 'BUILT').length,
      blockedCount: artifacts.filter(a => a.itemStatus === 'BLOCKED').length,
      droppedCount: artifacts.filter(a => a.itemStatus === 'DROPPED').length,
      board: true as const,
    })
  }
  return summary
}

/** The Workflow view's empty state (unchanged rule): no workflow, or every phase NOT_STARTED */
export function isWorkflowEmpty(workflow: BmadWorkflow | null): boolean {
  return !workflow || workflow.phases.every(p => p.status === 'NOT_STARTED')
}

export function phaseStatusColor(status: PhaseStatus): string {
  switch (status) {
    case 'DONE': return 'ct-phase-status-done'
    case 'PARTIAL': return 'ct-phase-status-partial'
    case 'NOT_STARTED': return 'ct-phase-status-not-started'
  }
}

export function phaseStatusLabel(status: PhaseStatus): string {
  switch (status) {
    case 'DONE': return 'Done'
    case 'PARTIAL': return 'In Progress'
    case 'NOT_STARTED': return 'Not Started'
  }
}

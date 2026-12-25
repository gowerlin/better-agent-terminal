// BMad Epic/Story data model — parses epics.md (classic flow) for Epic/Story hierarchy display.
// T1178: the v6.12 spec flow (spec folder = epic, stories.yaml entry = story) is built by
// src/lib/bmad-project.ts into the same shape; `key` / `badge` / `source` tell the two apart.
// T1181: the BMad v7.3.0 ticket tree (`epic-*` container = epic, `[[entry]]` = ticket) uses the same
// shape too (`source: 'v7'`); `BUILT` / `DROPPED` (and epic `DROPPED`) only ever come from v7.

export type EpicStatus = 'NOT_STARTED' | 'IN_PROGRESS' | 'DONE' | 'DROPPED'
export type StoryStatus = 'TODO' | 'IN_PROGRESS' | 'REVIEW' | 'DONE' | 'BLOCKED' | 'BUILT' | 'DROPPED'

/** T1181: v7 board state (`tickets.py` `STATE_OF`, plus `planned` for a bare entry with no leaf / result file) */
export type BmadV7State = 'planned' | 'backlog' | 'in-progress' | 'review' | 'done' | 'dropped'

export interface BmadStory {
  id: string           // e.g. '1.1', '1.2' (classic) / '1', '3-2' (spec flow stories.yaml id)
  title: string
  status: StoryStatus
  workOrderId?: string // T#### association (optional)
  /** T1178: spec flow — the story spec file (`<spec-folder>/stories/<id>-*.md`) when there is one */
  path?: string
  /** T1178: spec flow — the raw frontmatter `status` value (e.g. `ready-for-dev`) */
  rawStatus?: string
  /** T1178: spec flow — no `stories/<id>-*.md` yet: shown as「未建檔」, no status inferred (T0699 B-4) */
  noFile?: boolean
  /** T1181: v7 — `story` / `spike` / `bug` */
  ticketType?: string
  /** T1181: v7 — the board state (`tickets.py` `STATE_OF`) */
  v7State?: BmadV7State
  /** T1181: v7 — the result file (`*-result.md`, legacy `*-plan.md`) that holds the status */
  resultPath?: string
  /** T1181: v7 — `blocked_reason` as written (shown as is, never interpreted) */
  blockedReason?: string
}

/** T1181: v7 — the program / initiative an epic sits under (the Epics tab groups by it) */
export interface BmadEpicGroup {
  key: string
  /** container titles joined with ` › `; '' = top-level standalone epics */
  label: string
  /** path relative to the output folder ('' for standalone epics) */
  path: string
  /** `core.active_initiative` names this group (or a container in / above it) */
  current: boolean
}

/** T1178: an implementation spec of the spec flow (`{implementation_artifacts}/spec-*.md`) */
export interface BmadSpecItem {
  name: string         // file name, e.g. 'spec-foo.md'
  title: string        // frontmatter `title`, else the file name
  status: StoryStatus
  rawStatus?: string
  /** frontmatter `type` (feature / bugfix / …) and `route` (oneshot / dispatch) */
  type?: string
  route?: string
  path: string
}

export interface BmadEpic {
  id: number           // e.g. 1, 2, 3 (classic: the epic number; spec flow: 1-based position)
  title: string        // e.g. 'Epic 1: 專案基礎與本地帳號認證'
  description: string  // paragraph after title
  stories: BmadStory[]
  status: EpicStatus   // derived from stories
  frs?: string         // FRs covered line
  /** T1178: unique React key (`classic:<n>` / `spec:<folder>` / `spec:standalone`) */
  key: string
  /** T1178: short label shown on the card (`E<n>` classic, `S<n>` spec flow; T1181 v7: `E<[[epic]] id>`) */
  badge: string
  source: 'classic' | 'spec' | 'v7'
  /** T1178: spec flow — implementation specs whose `context` points into this spec folder */
  specs?: BmadSpecItem[]
  /** T1178: spec flow — implementation specs that point into no spec folder (one group at the end) */
  standalone?: boolean
  /** T1178: spec flow — the spec folder name and its SPEC.md (opened from the card) */
  folder?: string
  path?: string
  /** T1178: spec flow — the folder has `stories.yaml` (without it: 「規格文件（未拆 story）」) */
  hasStoriesFile?: boolean
  /** T1178: spec flow — a `status` the project added to SPEC.md (not upstream): shown as a note only */
  specNote?: string
  /** T1181: v7 — the program / initiative group */
  group?: BmadEpicGroup
  /** T1181: v7 — an initiative's own `[[entry]]` tickets (an initiative with no epics) */
  direct?: boolean
  /** T1181: v7 — the container `status` as written (`in-progress` / `done` / `dropped`; absent = not started) */
  rawStatus?: string
}

// ─── Status Utilities ──────────────────────────────────────────────────────

export function epicStatusColor(status: EpicStatus): string {
  switch (status) {
    case 'DONE': return 'ct-epic-status-done'
    case 'IN_PROGRESS': return 'ct-epic-status-in-progress'
    case 'NOT_STARTED': return 'ct-epic-status-not-started'
    case 'DROPPED': return 'ct-epic-status-not-started'
  }
}

export function epicStatusLabel(status: EpicStatus): string {
  switch (status) {
    case 'DONE': return 'Done'
    case 'IN_PROGRESS': return 'In Progress'
    case 'NOT_STARTED': return 'Not Started'
    case 'DROPPED': return 'Dropped'
  }
}

export function storyStatusColor(status: StoryStatus): string {
  switch (status) {
    case 'DONE': return 'ct-story-status-done'
    case 'IN_PROGRESS': return 'ct-story-status-in-progress'
    case 'REVIEW': return 'ct-story-status-review'
    case 'BLOCKED': return 'ct-story-status-blocked'
    case 'TODO': return 'ct-story-status-todo'
    // T1181: v7 only; existing colors (built = awaiting acceptance, shown like review)
    case 'BUILT': return 'ct-story-status-review'
    case 'DROPPED': return 'ct-story-status-todo'
  }
}

export function storyStatusLabel(status: StoryStatus): string {
  switch (status) {
    case 'DONE': return 'Done'
    case 'IN_PROGRESS': return 'In Progress'
    case 'REVIEW': return 'Review'
    case 'BLOCKED': return 'Blocked'
    case 'TODO': return 'Todo'
    case 'BUILT': return 'Built (awaiting acceptance)'
    case 'DROPPED': return 'Dropped'
  }
}

// ─── Derive Epic Status ────────────────────────────────────────────────────

export function deriveEpicStatus(stories: ReadonlyArray<{ status: StoryStatus }>): EpicStatus {
  if (stories.length === 0) return 'NOT_STARTED'
  const allDone = stories.every(s => s.status === 'DONE')
  if (allDone) return 'DONE'
  const anyStarted = stories.some(s => s.status !== 'TODO')
  if (anyStarted) return 'IN_PROGRESS'
  return 'NOT_STARTED'
}

/**
 * T1178: spec flow status (`bmad-build` spec template: draft | ready-for-dev | in-progress | in-review | done;
 * CT bmad adapter adds `blocked`) → story status. Unknown / missing → TODO.
 */
export function specStatusToStoryStatus(raw: string | undefined | null): StoryStatus {
  switch ((raw ?? '').trim().toLowerCase()) {
    case 'in-progress': case 'in_progress': case 'in progress': return 'IN_PROGRESS'
    case 'in-review': case 'in_review': case 'in review': case 'review': return 'REVIEW'
    case 'done': case 'completed': case 'complete': return 'DONE'
    case 'blocked': return 'BLOCKED'
    default: return 'TODO' // draft, ready-for-dev, …
  }
}

/** T1178: every countable item of an epic — its stories, then (spec flow) its implementation specs. */
export function epicItems(epic: BmadEpic): Array<{ status: StoryStatus }> {
  return [...epic.stories, ...(epic.specs ?? [])]
}

export interface BmadEpicsSummary {
  epicCount: number
  storyCount: number
  specCount: number
  doneCount: number
  itemCount: number
  /** T1181: v7 only (absent otherwise) — tickets at `built` (awaiting acceptance; not done) */
  builtCount?: number
  /** T1181: v7 only (absent otherwise) — `dropped` tickets: neither done nor open */
  droppedCount?: number
  /** T1181: v7 only — the list is a ticket tree (the badge says "tickets", not "stories") */
  ticketTree?: true
}

/**
 * T1178: the counts shown above the Epics list. The summary bar and the list read this from the
 * same `BmadEpic[]`, so counts are zero exactly when the list is empty.
 * T1181: v7 lists also get `builtCount` / `droppedCount` / `ticketTree` (v6 results unchanged).
 */
export function summarizeEpics(epics: readonly BmadEpic[]): BmadEpicsSummary {
  let storyCount = 0
  let specCount = 0
  let doneCount = 0
  let builtCount = 0
  let droppedCount = 0
  for (const e of epics) {
    storyCount += e.stories.length
    specCount += e.specs?.length ?? 0
    const items = epicItems(e)
    doneCount += items.filter(i => i.status === 'DONE').length
    builtCount += items.filter(i => i.status === 'BUILT').length
    droppedCount += items.filter(i => i.status === 'DROPPED').length
  }
  const summary: BmadEpicsSummary = { epicCount: epics.length, storyCount, specCount, doneCount, itemCount: storyCount + specCount }
  if (epics.some(e => e.source === 'v7')) Object.assign(summary, { builtCount, droppedCount, ticketTree: true as const })
  return summary
}

/** T1181: share of done items with `dropped` left out of both sides (neither done nor open) */
export function progressPercent(done: number, total: number, dropped = 0): number {
  const open = total - dropped
  return open > 0 ? Math.round((done / open) * 100) : 0
}

// ─── Parser ────────────────────────────────────────────────────────────────

/**
 * Parse a single epics.md file (BMad planning artifact).
 *
 * Expected format (from real BMad output):
 *   ## Epic N: Title
 *   Description paragraph...
 *   **FRs covered:** FR-01, FR-06, FR-09
 *   ### Story N.M: Title
 *   As a ..., I want ..., So that ...
 *   **Acceptance Criteria:** ...
 */
export function parseEpicsFile(
  content: string,
  sprintStoryMap?: Map<string, { status: StoryStatus; workOrderId?: string }>,
): BmadEpic[] {
  const epics: BmadEpic[] = []
  const lines = content.split('\n')

  let currentEpic: {
    id: number
    title: string
    description: string
    frs?: string
    stories: BmadStory[]
    descLines: string[]
  } | null = null

  let currentStory: { id: string; title: string } | null = null
  let inEpicList = false // track when inside "## Epic List" summary section

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]

    // Detect "## Epic List" summary section — skip it (we want the detailed sections)
    if (/^##\s+Epic\s+List\s*$/i.test(line)) {
      inEpicList = true
      continue
    }

    // Detect detailed epic section: ## Epic N: Title
    const epicMatch = line.match(/^##\s+Epic\s+(\d+)\s*[:\uff1a]\s*(.+)$/i)
    if (epicMatch) {
      // Flush previous epic
      if (currentEpic) {
        flushEpic(currentEpic, epics, sprintStoryMap)
      }
      inEpicList = false
      currentStory = null
      currentEpic = {
        id: parseInt(epicMatch[1], 10),
        title: epicMatch[2].trim(),
        description: '',
        stories: [],
        descLines: [],
      }
      continue
    }

    // If we're in the summary Epic List section, skip lines until next H2
    if (inEpicList) continue

    // We need a current epic context for the rest
    if (!currentEpic) continue

    // Story heading: ### Story N.M: Title
    const storyMatch = line.match(/^###\s+Story\s+([\d.]+)\s*[:\uff1a]\s*(.+)$/i)
    if (storyMatch) {
      currentStory = {
        id: storyMatch[1],
        title: storyMatch[2].trim(),
      }
      // Default status; may be overridden by sprint map
      const sprintInfo = sprintStoryMap?.get(`story-${currentStory.id}`)
        ?? sprintStoryMap?.get(currentStory.id)
      currentEpic.stories.push({
        id: currentStory.id,
        title: currentStory.title,
        status: sprintInfo?.status ?? 'TODO',
        workOrderId: sprintInfo?.workOrderId,
      })
      continue
    }

    // FRs covered line
    const frsMatch = line.match(/^\*\*FRs?\s+covered\s*[:\uff1a]\*\*\s*(.+)/i)
    if (frsMatch && !currentStory) {
      currentEpic.frs = frsMatch[1].trim()
      continue
    }

    // Description lines (between epic heading and first story)
    if (!currentStory && line.trim() && !line.startsWith('**')) {
      currentEpic.descLines.push(line.trim())
    }
  }

  // Flush last epic
  if (currentEpic) {
    flushEpic(currentEpic, epics, sprintStoryMap)
  }

  return epics
}

function flushEpic(
  raw: {
    id: number
    title: string
    description: string
    frs?: string
    stories: BmadStory[]
    descLines: string[]
  },
  out: BmadEpic[],
  _sprintMap?: Map<string, { status: StoryStatus; workOrderId?: string }>,
): void {
  out.push({
    id: raw.id,
    title: raw.title,
    description: raw.descLines.join(' '),
    stories: raw.stories,
    status: deriveEpicStatus(raw.stories),
    frs: raw.frs,
    key: `classic:${raw.id}`,
    badge: `E${raw.id}`,
    source: 'classic',
  })
}

/**
 * Build a sprint story lookup map from sprint-status stories.
 * Key formats tried: "story-1.1", "1.1", "Story 1.1"
 */
export function buildSprintStoryMap(
  sprintStories: Array<{ id: string; status: string; workOrderId?: string }>,
): Map<string, { status: StoryStatus; workOrderId?: string }> {
  const map = new Map<string, { status: StoryStatus; workOrderId?: string }>()
  const statusNorm: Record<string, StoryStatus> = {
    'todo': 'TODO', 'pending': 'TODO',
    'in_progress': 'IN_PROGRESS', 'in progress': 'IN_PROGRESS', 'in-progress': 'IN_PROGRESS', 'wip': 'IN_PROGRESS',
    'review': 'REVIEW', 'ready for review': 'REVIEW', 'in review': 'REVIEW',
    'done': 'DONE', 'completed': 'DONE', 'complete': 'DONE',
    'blocked': 'BLOCKED',
  }

  for (const s of sprintStories) {
    const status = statusNorm[s.status.toLowerCase()] ?? 'TODO'
    const entry = { status, workOrderId: s.workOrderId }
    map.set(s.id, entry)
    // Also index without "story-" prefix or with it
    if (s.id.startsWith('story-')) {
      map.set(s.id.replace('story-', ''), entry)
    } else {
      map.set(`story-${s.id}`, entry)
    }
  }
  return map
}

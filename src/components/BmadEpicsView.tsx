import { Fragment, useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { BmadEpic, BmadSpecItem, BmadStory, BmadEpicsSummary, EpicStatus, StoryStatus } from '../types/bmad-epic'
import { epicStatusColor, epicStatusLabel, progressPercent, storyStatusColor, storyStatusLabel, summarizeEpics } from '../types/bmad-epic'
import {
  type BmadDetection,
  V7_MAX_CONTAINER_DEPTH,
  V7_MAX_FILES,
  V7_MAX_FOLDERS,
  bmadEmptyHint,
  relativeToWorkspace,
} from '../lib/bmad-project'
import { openFileInFilesTab } from '../state/openFileInFilesTab'

type TFn = (key: string, options?: Record<string, unknown>) => string

/** T1181: status text; v7 `built` reads「待驗收」(not done), `dropped` its own label */
export function storyStatusText(status: StoryStatus, t: TFn): string {
  if (status === 'BUILT') return t('controlTower.bmad.status.built')
  if (status === 'DROPPED') return t('controlTower.bmad.status.dropped')
  return storyStatusLabel(status)
}

function epicStatusText(status: EpicStatus, t: TFn): string {
  return status === 'DROPPED' ? t('controlTower.bmad.status.dropped') : epicStatusLabel(status)
}

/**
 * T1181: one-line notes of a v7 load, above both lists: still migrating (the v7 tree is listed, the
 * migration notice stays), read limits reached, `active_initiative` pointing nowhere, unjoined files.
 */
export function BmadV7Notes({ detection }: { detection: BmadDetection | null | undefined }) {
  const { t } = useTranslation()
  const info = detection?.v7
  if (!detection || !info) return null
  return (
    <>
      {detection.migrating && <div className="ct-story-empty" data-bmad-note="migrating">{t('controlTower.epics.emptyMigrating')}</div>}
      {info.truncated.length > 0 && (
        <div className="ct-story-empty ct-read-error" data-bmad-note="truncated">
          ⚠️ {t('controlTower.bmad.v7Truncated', { folders: V7_MAX_FOLDERS, files: V7_MAX_FILES, depth: V7_MAX_CONTAINER_DEPTH })}
        </div>
      )}
      {info.activeInitiative && !info.activeFound && (
        <div className="ct-story-empty" data-bmad-note="active-missing">{t('controlTower.bmad.v7ActiveMissing', { path: info.activeInitiative })}</div>
      )}
      {info.problems > 0 && (
        <div className="ct-story-empty" data-bmad-note="problems">{t('controlTower.bmad.v7Problems', { count: info.problems })}</div>
      )}
    </>
  )
}

interface BmadEpicsViewProps {
  epics: BmadEpic[]
  loading: boolean
  ctDirPath: string | null
  /** T0708 (BUG-172): `epics.md` exists but could not be read (shown instead of the empty state) */
  readErrors?: string[]
  /** T1178: detected BMad version / flow / paths (null = not loaded yet → the classic empty state) */
  detection?: BmadDetection | null
  workspaceFolderPath?: string | null
}

/**
 * T1178: the Epics tab's counts in the panel summary bar, from the same `BmadEpic[]` as the list
 * (`summarizeEpics`), so the bar can no longer show numbers above an empty list.
 */
export function BmadEpicsSummaryBadges({ summary }: { summary: BmadEpicsSummary }) {
  const { t } = useTranslation()
  return (
    <>
      <span className="ct-badge ct-total" data-bmad-count="epics">{summary.epicCount} {t('controlTower.epics.epicCount')}</span>
      {summary.storyCount > 0 && <span className="ct-badge ct-total" data-bmad-count="stories">{summary.storyCount} {t(summary.ticketTree ? 'controlTower.epics.ticketCount' : 'controlTower.epics.storyCount')}</span>}
      {summary.specCount > 0 && <span className="ct-badge ct-total" data-bmad-count="specs">{summary.specCount} {t('controlTower.epics.specCount')}</span>}
      {summary.doneCount > 0 && <span className="ct-badge ct-status-done" data-bmad-count="done">{summary.doneCount} {t('controlTower.epics.doneCount')}</span>}
      {/* T1181: v7 — `built` is awaiting acceptance (not done); `dropped` is neither done nor open */}
      {(summary.builtCount ?? 0) > 0 && <span className="ct-badge ct-status-in-progress" data-bmad-count="built">{summary.builtCount} {t('controlTower.epics.builtCount')}</span>}
      {(summary.droppedCount ?? 0) > 0 && <span className="ct-badge ct-status-abandoned" data-bmad-count="dropped">{summary.droppedCount} {t('controlTower.epics.droppedCount')}</span>}
    </>
  )
}

/** T1178: one badge naming the detected BMad version and flow(s) */
export function BmadDetectionBadge({ detection }: { detection: BmadDetection | null | undefined }) {
  const { t } = useTranslation()
  if (!detection) return null
  const version = detection.version ? t('controlTower.bmad.version', { version: detection.version }) : t('controlTower.bmad.versionUnknown')
  const flows = detection.flows.map(f => t(`controlTower.bmad.flow.${f}`)).join(' + ')
  return <span className="ct-badge ct-status-unknown" data-bmad-detection>{flows ? `${version} · ${flows}` : version}</span>
}

export function BmadEpicsView({ epics, loading, ctDirPath, readErrors = [], detection = null, workspaceFolderPath = null }: BmadEpicsViewProps) {
  const { t } = useTranslation()
  const [expandedKey, setExpandedKey] = useState<string | null>(null)

  if (loading) {
    return <div className="ct-loading">{t('controlTower.loading')}</div>
  }

  if (epics.length === 0 && readErrors.length > 0) {
    return (
      <div className="ct-epics-empty">
        {readErrors.map(msg => (
          <div key={msg} className="ct-empty-list ct-read-error">⚠️ {msg}</div>
        ))}
      </div>
    )
  }

  if (epics.length === 0 && detection?.v7?.truncated.length) {
    // T1181: nothing was listed because a read limit was reached first: say so, not「no tickets」
    return <div className="ct-epics-empty"><BmadV7Notes detection={detection} /></div>
  }

  if (epics.length === 0) {
    const hint = bmadEmptyHint(detection)
    const rel = (p: string) => (workspaceFolderPath ? relativeToWorkspace(p, workspaceFolderPath) : p)
    const epicsPath = detection ? `${rel(detection.paths.planningArtifacts)}/epics.md` : '_bmad-output/planning-artifacts/epics.md'
    return (
      <div className="ct-epics-empty" data-bmad-empty={hint.kind}>
        <div className="ct-empty-icon">📋</div>
        {hint.kind === 'migrating' && <p>{t('controlTower.epics.emptyMigrating')}</p>}
        {hint.kind === 'v7' && <p>{t('controlTower.epics.emptyV7', { version: hint.version ?? t('controlTower.bmad.unknown') })}</p>}
        {hint.kind === 'spec-capable' && <p>{t('controlTower.epics.emptySpec')}</p>}
        {hint.kind === 'classic' && <p>{t('controlTower.epics.empty')}</p>}
        {(hint.kind === 'v7' || hint.kind === 'migrating') && detection
          ? <code className="ct-path">{rel(detection.paths.outputFolder)}/</code>
          : <code className="ct-path">{epicsPath}</code>}
        {hint.kind === 'spec-capable' && detection && <code className="ct-path">{rel(detection.paths.specsRoot)}/</code>}
      </div>
    )
  }

  // Summary stats (same function as the panel summary bar)
  const summary = summarizeEpics(epics)
  // T0699 B-4: say where the epics come from when the project uses only the spec flow
  const specOnly = !!detection && detection.flows.length === 1 && detection.flows[0] === 'spec'
  const specsLabel = detection ? (workspaceFolderPath ? relativeToWorkspace(detection.paths.specsRoot, workspaceFolderPath) : detection.paths.specsRoot) : ''

  return (
    <div className="ct-epics">
      {specOnly && <div className="ct-story-empty" data-bmad-spec-note>{t('controlTower.epics.specFlowNote', { path: specsLabel })}</div>}
      <BmadV7Notes detection={detection} />
      {summary.itemCount > 0 && (
        <div className="ct-epics-summary">
          <div className="ct-epics-progress-bar">
            <div
              className="ct-epics-progress-fill"
              style={{ width: `${progressPercent(summary.doneCount, summary.itemCount, summary.droppedCount ?? 0)}%` }}
            />
          </div>
        </div>
      )}

      {/* Epic cards (T1181: v7 rows under a program / initiative header, the active one first) */}
      <div className="ct-epic-list">
        {epics.map((epic, i) => (
          <Fragment key={epic.key}>
            {epic.group && (i === 0 || epics[i - 1].group?.key !== epic.group.key || epics[i - 1].group?.current !== epic.group.current) && (
              <div className="ct-story-list-header" data-bmad-group={epic.group.key} {...(epic.group.current ? { 'data-bmad-current': '' } : {})}>
                {epic.group.label || t('controlTower.epics.standaloneEpics')}
                {epic.group.current && <span className="ct-badge ct-status-in-progress"> {t('controlTower.epics.currentGroup')}</span>}
              </div>
            )}
            <EpicCard
              epic={epic}
              expanded={expandedKey === epic.key}
              onToggle={() => setExpandedKey(prev => prev === epic.key ? null : epic.key)}
              ctDirPath={ctDirPath}
            />
          </Fragment>
        ))}
      </div>
    </div>
  )
}

// ─── Epic Card ──────────────────────────────────────────────────────────────

function EpicCard({
  epic,
  expanded,
  onToggle,
  ctDirPath,
}: {
  epic: BmadEpic
  expanded: boolean
  onToggle: () => void
  ctDirPath: string | null
}) {
  const { t } = useTranslation()
  const items = [...epic.stories, ...(epic.specs ?? [])]
  const doneCount = items.filter(s => s.status === 'DONE').length
  const totalCount = items.length
  // T1181: `dropped` counts on neither side (always 0 outside v7, so the classic / spec card is unchanged)
  const droppedCount = items.filter(s => s.status === 'DROPPED').length
  const progressPct = progressPercent(doneCount, totalCount, droppedCount)
  const title = epic.standalone
    ? t('controlTower.epics.standaloneTitle')
    : epic.direct ? `${epic.title} · ${t('controlTower.epics.directTickets')}` : epic.title
  const specs = epic.specs ?? []

  return (
    <div className={`ct-epic-card ${epicStatusColor(epic.status)}${expanded ? ' expanded' : ''}`} data-bmad-epic={epic.key}>
      <div className="ct-epic-header" onClick={onToggle}>
        <span className="ct-epic-expand">{expanded ? '▼' : '▶'}</span>
        <span className="ct-epic-id">{epic.badge}</span>
        <span className="ct-epic-title">{title}</span>
        {totalCount > 0 && (
          <span className="ct-epic-story-count">{doneCount}/{totalCount - droppedCount}</span>
        )}
        <span className={`ct-status-badge ${epicStatusColor(epic.status)}`} title={epic.rawStatus}>
          {epicStatusText(epic.status, t)}
        </span>
      </div>

      {/* Progress bar */}
      {totalCount > 0 && (
        <div className="ct-epic-progress-bar">
          <div className="ct-epic-progress-fill" style={{ width: `${progressPct}%` }} />
        </div>
      )}

      {expanded && (
        <div className="ct-epic-detail">
          {epic.description && (
            <p className="ct-epic-desc">{epic.description}</p>
          )}
          {epic.folder && (
            <div className="ct-epic-frs">
              <span className="ct-detail-label">{epic.folder}</span>
              {epic.path && (
                <button className="ct-view-file-btn" onClick={() => openFileInFilesTab(epic.path!)}>
                  📄 {t('controlTower.viewFile')}
                </button>
              )}
            </div>
          )}
          {epic.specNote && (
            <div className="ct-epic-frs" data-bmad-spec-status>{t('controlTower.epics.specNote', { status: epic.specNote })}</div>
          )}
          {epic.frs && (
            <div className="ct-epic-frs">
              <span className="ct-detail-label">FRs:</span> {epic.frs}
            </div>
          )}

          {/* Story list */}
          {epic.stories.length > 0 && (
            <div className="ct-story-list">
              <div className="ct-story-list-header">{t(epic.source === 'v7' ? 'controlTower.epics.tickets' : 'controlTower.epics.stories')}</div>
              {epic.stories.map(story => (
                <StoryItem key={story.id} story={story} ctDirPath={ctDirPath} />
              ))}
            </div>
          )}
          {specs.length > 0 && (
            <div className="ct-story-list">
              <div className="ct-story-list-header">{t('controlTower.epics.specs')}</div>
              {specs.map(spec => (
                <SpecItem key={spec.name} spec={spec} />
              ))}
            </div>
          )}
          {epic.source === 'spec' && !epic.standalone && !epic.hasStoriesFile && (
            <div className="ct-story-empty" data-bmad-no-stories-file>{t('controlTower.epics.noStoriesFile')}</div>
          )}
          {epic.stories.length === 0 && specs.length === 0 && epic.source !== 'spec' && (
            <div className="ct-story-empty">{t('controlTower.epics.noStories')}</div>
          )}
        </div>
      )}
    </div>
  )
}

// ─── Story Item ─────────────────────────────────────────────────────────────

function StoryItem({
  story,
  ctDirPath,
}: {
  story: BmadStory
  ctDirPath: string | null
}) {
  const { t } = useTranslation()
  // T1181 v7: `blocked_reason` only as the tooltip, as written
  const tooltip = [story.rawStatus, story.blockedReason].filter(Boolean).join(' — ') || undefined
  return (
    <div
      className={`ct-story-item ${storyStatusColor(story.status)}`}
      {...(story.noFile ? { 'data-bmad-no-file': '' } : {})}
      {...(story.v7State ? { 'data-bmad-v7-state': story.v7State, 'data-bmad-status': story.status } : {})}
    >
      <span className="ct-story-id">{story.id}</span>
      <span className="ct-story-title">{story.ticketType && story.ticketType !== 'story' ? `[${story.ticketType}] ${story.title}` : story.title}</span>
      <span className={`ct-status-badge ${storyStatusColor(story.status)}`} title={tooltip}>
        {story.noFile ? t('controlTower.epics.storyNoFile') : storyStatusText(story.status, t)}
      </span>
      {story.path && (
        <button className="ct-view-file-btn" onClick={() => openFileInFilesTab(story.path!)}>
          📄 {t('controlTower.viewFile')}
        </button>
      )}
      {story.workOrderId && (
        <button
          className="ct-story-wo-badge"
          title={story.workOrderId}
          onClick={() => {
            if (!ctDirPath) return
            // Switch to Orders tab and try to reveal the work order
            window.dispatchEvent(new CustomEvent('ct-switch-tab', { detail: { tab: 'orders' } }))
          }}
        >
          {story.workOrderId}
        </button>
      )}
    </div>
  )
}

// ─── Spec Item (T1178: spec flow implementation spec) ───────────────────────

function SpecItem({ spec }: { spec: BmadSpecItem }) {
  const { t } = useTranslation()
  return (
    <div className={`ct-story-item ${storyStatusColor(spec.status)}`} data-bmad-spec={spec.name}>
      <span className="ct-story-title" title={spec.name}>{spec.title}</span>
      <span className={`ct-status-badge ${storyStatusColor(spec.status)}`} title={spec.rawStatus}>
        {storyStatusText(spec.status, t)}
      </span>
      <button className="ct-view-file-btn" onClick={() => openFileInFilesTab(spec.path)}>
        📄 {t('controlTower.viewFile')}
      </button>
    </div>
  )
}

import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { BmadWorkflow, BmadPhase, BmadPhaseArtifact, BmadWorkflowSummary } from '../types/bmad-workflow'
import { phaseStatusColor, phaseStatusLabel, isWorkflowEmpty } from '../types/bmad-workflow'
import { progressPercent, storyStatusColor } from '../types/bmad-epic'
import { type BmadDetection, bmadEmptyHint, relativeToWorkspace } from '../lib/bmad-project'
import { openFileInFilesTab } from '../state/openFileInFilesTab'
import { BmadV7Notes, storyStatusText } from './BmadEpicsView'

interface BmadWorkflowViewProps {
  workflow: BmadWorkflow | null
  loading: boolean
  bmadOutputPath: string
  /** T1178: detected BMad version / flow / paths (null = not loaded yet → the classic empty state) */
  detection?: BmadDetection | null
  workspaceFolderPath?: string | null
}

/**
 * T1178: the Workflow tab's counts in the panel summary bar, from the same `BmadWorkflow` as the
 * list (`summarizeWorkflow`); all zero exactly when the list shows its empty state.
 */
export function BmadWorkflowSummaryBadges({ summary }: { summary: BmadWorkflowSummary }) {
  const { t } = useTranslation()
  return (
    <>
      {/* T1181: a v7 board is counted by items, not by phases */}
      {!summary.board && <span className="ct-badge ct-total" data-bmad-count="phases">{summary.completedPhases}/{summary.totalPhases} {t('controlTower.workflow.phasesComplete')}</span>}
      <span className="ct-badge ct-total" data-bmad-count="items">{summary.itemCount} {t('controlTower.workflow.itemCount')}</span>
      {summary.doneCount > 0 && <span className="ct-badge ct-status-done" data-bmad-count="done">{summary.doneCount} {t('controlTower.epics.doneCount')}</span>}
      {(summary.builtCount ?? 0) > 0 && <span className="ct-badge ct-status-in-progress" data-bmad-count="built">{summary.builtCount} {t('controlTower.epics.builtCount')}</span>}
      {(summary.blockedCount ?? 0) > 0 && <span className="ct-badge ct-status-pending" data-bmad-count="blocked">{summary.blockedCount} {t('controlTower.workflow.blockedCount')}</span>}
      {(summary.droppedCount ?? 0) > 0 && <span className="ct-badge ct-status-abandoned" data-bmad-count="dropped">{summary.droppedCount} {t('controlTower.epics.droppedCount')}</span>}
    </>
  )
}

export function BmadWorkflowView({ workflow, loading, bmadOutputPath, detection = null, workspaceFolderPath = null }: BmadWorkflowViewProps) {
  const { t } = useTranslation()
  const [expandedPhase, setExpandedPhase] = useState<number | null>(null)

  if (loading) {
    return <div className="ct-loading">{t('controlTower.loading')}</div>
  }

  // Empty state: no workflow or all phases NOT_STARTED
  const allEmpty = isWorkflowEmpty(workflow)

  if (allEmpty && detection?.v7?.truncated.length) {
    // T1181: nothing listed because a read limit was reached first
    return <div className="ct-workflow-empty"><BmadV7Notes detection={detection} /></div>
  }

  if (allEmpty) {
    const hint = bmadEmptyHint(detection)
    const rel = (p: string) => (workspaceFolderPath ? relativeToWorkspace(p, workspaceFolderPath) : p)
    const outputLabel = detection ? rel(detection.paths.outputFolder) : '_bmad-output'
    return (
      <div className="ct-workflow-empty" data-bmad-empty={hint.kind}>
        <div className="ct-empty-icon">🔄</div>
        {hint.kind === 'migrating' && <p>{t('controlTower.workflow.emptyMigrating')}</p>}
        {hint.kind === 'v7' && <p>{t('controlTower.workflow.emptyV7', { version: hint.version ?? t('controlTower.bmad.unknown') })}</p>}
        {hint.kind === 'spec-capable' && <p>{t('controlTower.workflow.emptySpec')}</p>}
        {hint.kind === 'classic' && <p>{t('controlTower.workflow.empty')}</p>}
        {hint.kind === 'spec-capable' && detection
          ? (
            <>
              {/* T0699 B-4: name the paths that were read, so the user can check the config */}
              <code className="ct-path">{rel(detection.paths.specsRoot)}/*/SPEC.md</code>
              <code className="ct-path">{rel(detection.paths.implementationArtifacts)}/spec-*.md</code>
            </>
          )
          : <code className="ct-path">{outputLabel}/</code>}
      </div>
    )
  }

  // T1181: a v7 board shows item progress (done of the non-dropped rows) instead of phase progress
  const rows = workflow!.board ? workflow!.phases.flatMap(p => p.artifacts) : []
  const boardDone = rows.filter(a => a.itemStatus === 'DONE').length
  const boardDropped = rows.filter(a => a.itemStatus === 'DROPPED').length

  return (
    <div className="ct-workflow">
      <BmadV7Notes detection={detection} />
      {/* Overall progress */}
      <div className="ct-workflow-overview">
        <span className="ct-workflow-progress-label">
          {workflow!.board
            ? t('controlTower.workflow.v7Overview', { items: rows.length, done: boardDone })
            : `${workflow!.completedPhases}/${workflow!.totalPhases} ${t('controlTower.workflow.phasesComplete')}`}
        </span>
        <div className="ct-workflow-progress-bar">
          <div
            className="ct-workflow-progress-fill"
            style={{ width: `${workflow!.board ? progressPercent(boardDone, rows.length, boardDropped) : (workflow!.completedPhases / workflow!.totalPhases) * 100}%` }}
          />
        </div>
      </div>

      {/* Phase list */}
      <div className="ct-workflow-phases">
        {workflow!.phases.map(phase => (
          <PhaseCard
            key={phase.id}
            phase={phase}
            expanded={expandedPhase === phase.id}
            onToggle={() => setExpandedPhase(prev => prev === phase.id ? null : phase.id)}
            bmadOutputPath={bmadOutputPath}
            t={t}
          />
        ))}
      </div>
    </div>
  )
}

// ─── Phase Card ─────────────────────────────────────────────────────────────

function PhaseCard({
  phase,
  expanded,
  onToggle,
  bmadOutputPath,
  t,
}: {
  phase: BmadPhase
  expanded: boolean
  onToggle: () => void
  bmadOutputPath: string
  t: (key: string) => string
}) {
  const existCount = phase.artifacts.filter(a => a.exists).length

  return (
    <div className={`ct-workflow-phase ${phaseStatusColor(phase.status)}${expanded ? ' expanded' : ''}`} data-bmad-phase={phase.name}>
      <div className="ct-phase-header" onClick={onToggle}>
        <span className="ct-phase-expand">{expanded ? '▼' : '▶'}</span>
        <span className="ct-phase-id">{phase.id}</span>
        <span className="ct-phase-name">
          {phase.labelKey ? t(phase.labelKey) : phase.name}
          {!phase.isRequired && (
            <span className="ct-phase-optional"> ({t('controlTower.workflow.optional')})</span>
          )}
        </span>
        {/* T1181: a v7 board group shows its row count only (a board state has no "done" of its own) */}
        <span className="ct-phase-artifact-count">
          {phase.flow === 'v7' ? phase.artifacts.length : `${existCount}/${phase.artifacts.length}`}
        </span>
        {phase.flow !== 'v7' && (
          <span className={`ct-status-badge ${phaseStatusColor(phase.status)}`}>
            {phaseStatusLabel(phase.status)}
          </span>
        )}
      </div>

      {expanded && (
        <div className="ct-phase-artifacts">
          {phase.artifacts.map(artifact => (
            <ArtifactItem
              key={`${artifact.name}|${artifact.path ?? ''}`}
              artifact={artifact}
              bmadOutputPath={bmadOutputPath}
              t={t}
            />
          ))}
        </div>
      )}
    </div>
  )
}

// ─── Artifact Item ──────────────────────────────────────────────────────────

function ArtifactItem({
  artifact,
  bmadOutputPath,
  t,
}: {
  artifact: BmadPhaseArtifact
  bmadOutputPath: string
  t: (key: string) => string
}) {
  const filePath = artifact.path ?? `${bmadOutputPath}/${artifact.dir}/${artifact.name}`

  return (
    <div className={`ct-artifact-item ${artifact.exists ? 'ct-artifact-exists' : 'ct-artifact-missing'}`}>
      <span className="ct-artifact-icon">{artifact.exists ? '✅' : '⬜'}</span>
      <span className="ct-artifact-name">{artifact.displayName}</span>
      <span className="ct-artifact-file">{artifact.name}</span>
      {artifact.itemStatus && (
        <span className={`ct-status-badge ${storyStatusColor(artifact.itemStatus)}`} title={artifact.statusLabel} data-bmad-status={artifact.itemStatus}>
          {storyStatusText(artifact.itemStatus, t)}
        </span>
      )}
      {artifact.exists && (
        <button
          className="ct-view-file-btn"
          onClick={() => openFileInFilesTab(filePath)}
        >
          📄 {t('controlTower.viewFile')}
        </button>
      )}
    </div>
  )
}

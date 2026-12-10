/**
 * PLAN-075 / T1113 (reference: external PR #41): what the Inbox「📦 產出文件」section and the
 * Control Tower「📦 產出」tab share — opening a document, its work order or an older version, and
 * the version-history drawer.
 *
 * 🔴 Opening is always `openFileInFilesTab` (the Files tab; a type it cannot preview gets the T1109
 * card, whose「以系統程式開啟」goes through `shell:open-path` and the main-process confirm). An older
 * version carries the old-version notice (FileTree banner,「切換到最新版」). No new event or IPC.
 */
import { useTranslation } from 'react-i18next'
import { joinRoot } from '../../lib/inbox-file-refs'
import { formatCtTime } from '../../lib/tower-inbox'
import { deliverableWorkorderRelPath, type DeliverableEntry, type DeliverableGroup } from '../../lib/ct-deliverables'
import { openFileInFilesTab } from '../../state/openFileInFilesTab'

/** Opens the latest file of `group` in the Files tab. */
export function openDeliverable(group: DeliverableGroup): void {
  openFileInFilesTab(group.latest.absPath)
}

/** Opens an older file of a series, with the old-version banner. */
export function openDeliverableVersion(group: DeliverableGroup, version: DeliverableEntry): void {
  if (version.pathKey === group.latest.pathKey) {
    openFileInFilesTab(version.absPath)
    return
  }
  openFileInFilesTab(version.absPath, {
    oldVersion: {
      openedPath: version.absPath,
      latestPath: group.latest.absPath,
      latestName: group.latest.name,
      ...(version.version ? { versionLabel: version.version } : {}),
      workorder: version.workorder,
    },
  })
}

/** Opens the work order that listed `entry`. */
export function openDeliverableWorkorder(folder: string, entry: DeliverableEntry): void {
  openFileInFilesTab(joinRoot(folder, deliverableWorkorderRelPath(entry)))
}

/** The work order's time of a listing (`completed_at`, else `created_at`), as shown. */
export function deliverableTimeText(entry: DeliverableEntry): string {
  return entry.timeRaw ? formatCtTime(entry.timeRaw) : ''
}

export function DeliverableVersions({ folder, group, testId }: Readonly<{ folder: string; group: DeliverableGroup; testId: string }>) {
  const { t } = useTranslation()
  return (
    <div className="deliv-history" data-deliverable-history={testId}>
      {group.mode === 'in-place' && <div className="deliv-history-note">{t('deliverables.inPlaceNote')}</div>}
      <ul className="deliv-history-list">
        {group.versions.map((version, index) => {
          const isLatest = index === 0
          const time = deliverableTimeText(version)
          return (
            <li key={version.key} className={`deliv-history-item${isLatest ? ' latest' : ''}`} data-deliverable-version={version.key}>
              <span className="deliv-history-meta">
                {version.version && <span className="deliv-ver">{version.version}</span>}
                {isLatest && <span className="deliv-latest-tag">{t('deliverables.latest')}</span>}
                <button
                  type="button"
                  className="deliv-wo"
                  title={t('deliverables.openWorkorder', { id: version.workorder })}
                  onClick={() => openDeliverableWorkorder(folder, version)}
                >
                  {version.workorder}
                </button>
                {time && <span className="deliv-muted">{time}</span>}
              </span>
              <span className="deliv-history-desc" title={version.relPath}>
                {group.mode === 'multi-file' ? version.name : (version.summary || version.relPath)}
              </span>
              {group.mode === 'multi-file' && !isLatest && (
                <button
                  type="button"
                  className="inbox-link"
                  data-deliverable-open-old={version.key}
                  onClick={() => openDeliverableVersion(group, version)}
                >
                  {t('deliverables.openOldVersion')}
                </button>
              )}
            </li>
          )
        })}
      </ul>
    </div>
  )
}

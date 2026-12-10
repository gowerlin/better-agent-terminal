/**
 * Option B: Full Deliverables View (`📦 產出`) sub-tab inside `ControlTowerPanel`.
 *
 * Features:
 * - Search by filename, relative path, category, series, workorder ID, or summary.
 * - `☑ 含歸檔` toggle (loads `_archive/workorders/` deliverables via parent `ControlTowerPanel`).
 * - View mode toggle: `依時間` (flat chronological) or `📁 依分類分組` (grouped by project category;
 *   multi-category deliverables appear under each category group while total/unread counts remain
 *   deduplicated by unique deliverable group).
 * - Dynamic project category filter pills (ordered by `_tower-config.yaml` `deliverable_categories`,
 *   with unread dot indicators).
 * - Full cards with all category tags, relative path, summary, Preview / safe External Open (local
 *   only) / Open Folder (local only) / `🕒` version history drawer / seen toggle.
 * - Opening an older version passes `oldVersion` notice to `FileTree` preview banner.
 */
import { useEffect, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { DeliverableGroup, DeliverableVersionItem } from '../lib/ct-deliverables'
import {
  canOpenExternally,
  deliverableFileBadge,
  isBinaryDocument,
  openDeliverableExternally,
  openDeliverableFolder,
} from '../lib/deliverable-open'
import { formatCtTime } from '../lib/tower-inbox'
import { openFileInFilesTab } from '../state/openFileInFilesTab'
import { useIsRemoteWindow } from '../hooks/useIsRemoteWindow'

type ViewMode = 'time' | 'category'

function formatSize(bytes?: number): string {
  if (bytes == null || bytes < 0) return ''
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

function formatTime(item: DeliverableVersionItem): string {
  if (item.timeRaw) return formatCtTime(item.timeRaw)
  if (item.mtimeMs) {
    const d = new Date(item.mtimeMs)
    const p = (n: number) => String(n).padStart(2, '0')
    return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`
  }
  return ''
}

function openWorkorderFile(folder: string, item: DeliverableVersionItem): void {
  if (!item.workorderFilename) return
  const sub = item.archived ? `_archive/workorders/${item.workorderFilename}` : item.workorderFilename
  openFileInFilesTab(`${folder}/_ct-workorders/${sub}`)
}

export interface ControlTowerDeliverablesViewProps {
  folder: string
  groups: readonly DeliverableGroup[]
  orderedCategories: readonly string[]
  skipped: number
  loading: boolean
  unreadCount: number
  isUnread: (group: DeliverableGroup) => boolean
  onMarkSeen: (group: DeliverableGroup) => void
  onMarkUnread: (group: DeliverableGroup) => void
  onMarkAllSeen: () => void
  showArchived: boolean
  onShowArchivedChange: (show: boolean) => void
  /** Pre-selected category filter requested from Option A (null = All). */
  requestedCategory?: string | null
  onClearRequestedCategory?: () => void
}

const UNCATEGORIZED_KEY = '__uncategorized__'

export function ControlTowerDeliverablesView({
  folder,
  groups,
  orderedCategories,
  skipped,
  loading,
  unreadCount,
  isUnread,
  onMarkSeen,
  onMarkUnread,
  onMarkAllSeen,
  showArchived,
  onShowArchivedChange,
  requestedCategory,
  onClearRequestedCategory,
}: Readonly<ControlTowerDeliverablesViewProps>) {
  const { t } = useTranslation()
  const isRemoteWindow = useIsRemoteWindow()
  const [query, setQuery] = useState('')
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null)
  const [viewMode, setViewMode] = useState<ViewMode>('time')
  const [unreadOnly, setUnreadOnly] = useState(false)
  const [openHistoryKey, setOpenHistoryKey] = useState<string | null>(null)

  useEffect(() => {
    if (requestedCategory) {
      setSelectedCategory(requestedCategory)
      onClearRequestedCategory?.()
    }
  }, [requestedCategory, onClearRequestedCategory])

  // Reset invalid selectedCategory if workspace changed and category no longer exists
  useEffect(() => {
    if (!selectedCategory || selectedCategory === UNCATEGORIZED_KEY) return
    if (!orderedCategories.includes(selectedCategory)) setSelectedCategory(null)
  }, [orderedCategories, selectedCategory])

  const hasUncategorized = useMemo(
    () => groups.some(g => g.categories.length === 0),
    [groups],
  )

  const categoryCounts = useMemo(() => {
    const counts = new Map<string, { total: number; unread: number }>()
    for (const g of groups) {
      const unread = isUnread(g)
      const cats = g.categories.length > 0 ? g.categories : [UNCATEGORIZED_KEY]
      for (const c of cats) {
        const cur = counts.get(c) ?? { total: 0, unread: 0 }
        cur.total++
        if (unread) cur.unread++
        counts.set(c, cur)
      }
    }
    return counts
  }, [groups, isUnread])

  const filteredGroups = useMemo(() => {
    const q = query.trim().toLowerCase()
    return groups.filter(g => {
      if (unreadOnly && !isUnread(g)) return false
      if (selectedCategory) {
        if (selectedCategory === UNCATEGORIZED_KEY) {
          if (g.categories.length > 0) return false
        } else if (!g.categories.includes(selectedCategory)) {
          return false
        }
      }
      if (!q) return true
      const haystack = [
        g.latest.name,
        g.latest.relPath,
        g.latest.summary ?? '',
        g.series ?? '',
        ...g.categories,
        ...g.versions.map(v => `${v.workorder ?? ''} ${v.version ?? ''} ${v.name}`),
      ].join(' ').toLowerCase()
      return haystack.includes(q)
    })
  }, [groups, query, selectedCategory, unreadOnly, isUnread])

  // Category-grouped sections (multi-category deliverables appear in each matching category)
  const categorySections = useMemo(() => {
    if (viewMode !== 'category') return []
    const order = selectedCategory
      ? [selectedCategory]
      : [...orderedCategories, ...(hasUncategorized ? [UNCATEGORIZED_KEY] : [])]
    const sections: Array<{ key: string; label: string; items: DeliverableGroup[] }> = []
    for (const cat of order) {
      const items = filteredGroups.filter(g =>
        cat === UNCATEGORIZED_KEY ? g.categories.length === 0 : g.categories.includes(cat),
      )
      if (items.length === 0) continue
      sections.push({
        key: cat,
        label: cat === UNCATEGORIZED_KEY ? t('deliverables.uncategorized') : cat,
        items,
      })
    }
    return sections
  }, [viewMode, selectedCategory, orderedCategories, hasUncategorized, filteredGroups, t])

  const openLatestInFiles = (group: DeliverableGroup) => {
    onMarkSeen(group)
    openFileInFilesTab(group.latest.absPath)
  }

  const openLatestExternal = (group: DeliverableGroup) => {
    onMarkSeen(group)
    openDeliverableExternally(group.latest.absPath, isRemoteWindow)
  }

  const openOldVersion = (group: DeliverableGroup, ver: DeliverableVersionItem) => {
    if (!isRemoteWindow && isBinaryDocument(ver.absPath) && openDeliverableExternally(ver.absPath, isRemoteWindow)) {
      return
    }
    openFileInFilesTab(ver.absPath, {
      oldVersion: {
        openedPath: ver.absPath,
        latestPath: group.latest.absPath,
        latestName: group.latest.name,
        versionLabel: ver.version,
        workorder: ver.workorder,
      },
    })
  }

  const renderCard = (group: DeliverableGroup, sectionPrefix = '') => {
    const unread = isUnread(group)
    const latest = group.latest
    const badge = deliverableFileBadge(latest.name)
    const canExternal = !isRemoteWindow && canOpenExternally(latest.absPath)
    const cardKey = `${sectionPrefix}${group.groupKey}`
    const historyOpen = openHistoryKey === cardKey
    const sizeText = formatSize(latest.size)
    const timeText = formatTime(latest)

    return (
      <div
        key={cardKey}
        className={`ct-deliv-card${unread ? ' unread' : ''}${latest.archived ? ' ct-archived-item' : ''}`}
        data-ct-deliverable={group.groupKey}
        data-ct-deliverable-unread={unread ? 'true' : 'false'}
      >
        <div className="ct-deliv-card-head">
          <span className={`inbox-deliv-dot${unread ? ' on' : ''}`} aria-hidden="true" />
          <span className={`inbox-deliv-ext ext-${badge.kind}`}>{badge.label}</span>
          <button
            type="button"
            className="ct-deliv-name"
            title={latest.relPath}
            onClick={() => (canExternal && isBinaryDocument(latest.absPath) ? openLatestExternal(group) : openLatestInFiles(group))}
          >
            {latest.name}
          </button>
          {latest.version && <span className="inbox-deliv-ver">{latest.version}</span>}
          {group.versions.length > 1 && (
            <span className="ct-deliv-ver-mode">
              {group.versionMode === 'in-place'
                ? t('deliverables.mode.inPlace', { count: group.versions.length })
                : t('deliverables.mode.multiFile', { count: group.versions.length })}
            </span>
          )}
          <button
            type="button"
            className="inbox-deliv-seen-btn"
            title={unread ? t('deliverables.action.markSeen') : t('deliverables.action.markUnread')}
            aria-label={unread ? t('deliverables.action.markSeen') : t('deliverables.action.markUnread')}
            onClick={() => (unread ? onMarkSeen(group) : onMarkUnread(group))}
          >
            {unread ? '✓' : '↺'}
          </button>
        </div>

        <div className="ct-deliv-path" title={latest.relPath}>{latest.relPath}</div>

        {latest.summary && <div className="ct-deliv-summary">{latest.summary}</div>}

        <div className="ct-deliv-meta">
          {latest.workorder && (
            <button
              type="button"
              className="inbox-deliv-wo"
              disabled={!latest.workorderFilename}
              onClick={() => openWorkorderFile(folder, latest)}
            >
              {latest.workorder}
            </button>
          )}
          {group.categories.map(cat => (
            <button
              key={cat}
              type="button"
              className={`inbox-deliv-cat${selectedCategory === cat ? ' active' : ''}`}
              onClick={() => setSelectedCategory(prev => (prev === cat ? null : cat))}
            >
              {cat}
            </button>
          ))}
          {sizeText && <span className="ct-deliv-meta-text">{sizeText}</span>}
          {timeText && <span className="ct-deliv-meta-text">{timeText}</span>}
        </div>

        <div className="ct-deliv-actions">
          <button type="button" className="ct-view-file-btn" onClick={() => openLatestInFiles(group)}>
            👁 {t('deliverables.action.preview')}
          </button>
          {canExternal && (
            <button
              type="button"
              className="ct-view-file-btn"
              data-ct-deliv-external={group.groupKey}
              onClick={() => openLatestExternal(group)}
            >
              ↗ {t('deliverables.action.openExternal')}
            </button>
          )}
          {!isRemoteWindow && (
            <button
              type="button"
              className="ct-view-file-btn"
              data-ct-deliv-folder={group.groupKey}
              onClick={() => openDeliverableFolder(latest.absPath, isRemoteWindow)}
            >
              📂 {t('deliverables.action.openFolder')}
            </button>
          )}
          {group.versions.length > 1 && (
            <button
              type="button"
              className={`ct-view-file-btn${historyOpen ? ' active' : ''}`}
              aria-expanded={historyOpen}
              data-ct-deliv-history-toggle={group.groupKey}
              onClick={() => setOpenHistoryKey(prev => (prev === cardKey ? null : cardKey))}
            >
              🕒 {t('deliverables.versionHistoryCount', { count: group.versions.length })}
            </button>
          )}
        </div>

        {historyOpen && group.versions.length > 1 && (
          <div className="inbox-deliv-history" data-ct-deliv-history={group.groupKey}>
            {group.versionMode === 'in-place' && (
              <div className="inbox-deliv-history-note">{t('deliverables.inPlaceNote')}</div>
            )}
            <ul className="inbox-deliv-history-list">
              {group.versions.map((ver, idx) => {
                const isLatest = idx === 0
                return (
                  <li key={ver.vid} className={`inbox-deliv-history-item${isLatest ? ' latest' : ''}`}>
                    <span className="inbox-deliv-history-meta">
                      {ver.version && <span className="inbox-deliv-ver">{ver.version}</span>}
                      {isLatest && <span className="inbox-deliv-latest-tag">{t('deliverables.latest')}</span>}
                      {ver.workorder && (
                        <button
                          type="button"
                          className="inbox-deliv-wo"
                          disabled={!ver.workorderFilename}
                          onClick={() => openWorkorderFile(folder, ver)}
                        >
                          {ver.workorder}
                        </button>
                      )}
                      {formatTime(ver) && <span className="ct-deliv-meta-text">{formatTime(ver)}</span>}
                    </span>
                    <span className="inbox-deliv-history-desc" title={ver.summary || ver.relPath}>
                      {group.versionMode === 'multi-file' ? ver.name : (ver.summary || ver.relPath)}
                    </span>
                    {group.versionMode === 'multi-file' && !isLatest && (
                      <button
                        type="button"
                        className="inbox-link"
                        data-ct-deliv-open-old={ver.vid}
                        onClick={() => openOldVersion(group, ver)}
                      >
                        {t('deliverables.openOldVersion')}
                      </button>
                    )}
                  </li>
                )
              })}
            </ul>
          </div>
        )}
      </div>
    )
  }

  return (
    <div className="ct-deliverables-view" data-ct-deliverables="">
      {/* Search + Archive + View Mode + Unread toolbar */}
      <div className="ct-deliv-toolbar">
        <input
          type="search"
          className="ct-deliv-search"
          value={query}
          onChange={e => setQuery(e.target.value)}
          placeholder={t('deliverables.searchPlaceholder')}
          aria-label={t('deliverables.searchPlaceholder')}
          data-ct-deliv-search=""
        />
        <div className="ct-deliv-toolbar-row">
          <div className="ct-deliv-mode-switch" role="group" aria-label={t('deliverables.viewMode.label')}>
            <button
              type="button"
              className={`ct-filter-btn${viewMode === 'time' ? ' active' : ''}`}
              data-ct-deliv-mode="time"
              onClick={() => setViewMode('time')}
            >
              {t('deliverables.viewMode.time')}
            </button>
            <button
              type="button"
              className={`ct-filter-btn${viewMode === 'category' ? ' active' : ''}`}
              data-ct-deliv-mode="category"
              onClick={() => setViewMode('category')}
            >
              📁 {t('deliverables.viewMode.category')}
            </button>
          </div>
          <label className="ct-archive-toggle">
            <input
              type="checkbox"
              checked={showArchived}
              onChange={e => onShowArchivedChange(e.target.checked)}
              data-ct-deliv-archived=""
            />
            📦 {t('controlTower.includeArchived')}
          </label>
          <label className="ct-archive-toggle">
            <input
              type="checkbox"
              checked={unreadOnly}
              onChange={e => setUnreadOnly(e.target.checked)}
              data-ct-deliv-unread-only=""
            />
            {t('deliverables.unreadOnly')}
          </label>
          {unreadCount > 0 && (
            <button type="button" className="inbox-link" onClick={onMarkAllSeen}>
              {t('deliverables.markAllSeen')}
            </button>
          )}
        </div>
      </div>

      {/* Dynamic project category index pills */}
      {(orderedCategories.length > 0 || hasUncategorized) && (
        <div className="ct-deliv-cats" data-ct-deliv-cats="">
          <button
            type="button"
            className={`ct-filter-btn${selectedCategory === null ? ' active' : ''}`}
            data-ct-deliv-cat="all"
            onClick={() => setSelectedCategory(null)}
          >
            {t('controlTower.all')} ({groups.length})
          </button>
          {orderedCategories.map(cat => {
            const stat = categoryCounts.get(cat)
            if (!stat) return null
            return (
              <button
                key={cat}
                type="button"
                className={`ct-filter-btn${selectedCategory === cat ? ' active' : ''}`}
                data-ct-deliv-cat={cat}
                onClick={() => setSelectedCategory(prev => (prev === cat ? null : cat))}
              >
                {stat.unread > 0 && <span className="ct-deliv-cat-dot" aria-hidden="true" />}
                {cat} ({stat.total})
              </button>
            )
          })}
          {hasUncategorized && (() => {
            const stat = categoryCounts.get(UNCATEGORIZED_KEY)
            if (!stat) return null
            return (
              <button
                type="button"
                className={`ct-filter-btn${selectedCategory === UNCATEGORIZED_KEY ? ' active' : ''}`}
                data-ct-deliv-cat={UNCATEGORIZED_KEY}
                onClick={() => setSelectedCategory(prev => (prev === UNCATEGORIZED_KEY ? null : UNCATEGORIZED_KEY))}
              >
                {stat.unread > 0 && <span className="ct-deliv-cat-dot" aria-hidden="true" />}
                {t('deliverables.uncategorized')} ({stat.total})
              </button>
            )
          })()}
        </div>
      )}

      {/* Content */}
      <div className="ct-deliv-list">
        {loading && groups.length === 0 && <div className="ct-loading">{t('controlTower.loading')}</div>}

        {!loading && groups.length === 0 && (
          <div className="ct-deliv-empty" data-ct-deliv-empty="">
            <div className="ct-empty-icon">📦</div>
            <p>{t('deliverables.emptyTitle')}</p>
            <p className="ct-deliv-empty-hint">{t('deliverables.emptyHint')}</p>
          </div>
        )}

        {groups.length > 0 && filteredGroups.length === 0 && (
          <div className="ct-empty-list" data-ct-deliv-no-match="">
            {t('deliverables.noMatches')}
          </div>
        )}

        {viewMode === 'time' && filteredGroups.map(g => renderCard(g))}

        {viewMode === 'category' && categorySections.map(sec => (
          <div key={sec.key} className="ct-deliv-cat-group" data-ct-deliv-group={sec.key}>
            <div className="ct-deliv-cat-group-title">
              <span>📁 {sec.label}</span>
              <span className="ct-deliv-cat-group-count">{sec.items.length}</span>
            </div>
            {sec.items.map(g => renderCard(g, `${sec.key}::`))}
          </div>
        ))}

        {skipped > 0 && (
          <div className="ct-deliv-skipped">{t('inbox.skipped', { count: skipped })}</div>
        )}
      </div>
    </div>
  )
}

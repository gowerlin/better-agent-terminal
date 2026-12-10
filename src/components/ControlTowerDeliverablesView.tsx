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
import { useEffect, useMemo, useRef, useState } from 'react'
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

const PAGE_SIZES = [20, 50, 100] as const
type PageSize = (typeof PAGE_SIZES)[number]
const PAGE_SIZE_STORAGE_KEY = 'bat-ct-deliverables-page-size'

function loadPageSize(): PageSize {
  try {
    const raw = Number(localStorage.getItem(PAGE_SIZE_STORAGE_KEY))
    if (raw === 50 || raw === 100) return raw
  } catch { /* preference */ }
  return 20
}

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
  const [expandedCards, setExpandedCards] = useState<Set<string>>(() => new Set())
  const [groupOpenOverrides, setGroupOpenOverrides] = useState<Record<string, boolean>>({})
  const [pageSize, setPageSize] = useState<PageSize>(loadPageSize)
  const [page, setPage] = useState(1)
  const [groupPages, setGroupPages] = useState<Record<string, number>>({})
  const listRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (requestedCategory) {
      setSelectedCategory(requestedCategory)
      onClearRequestedCategory?.()
    }
  }, [requestedCategory, onClearRequestedCategory])

  // Reset pagination whenever filters, mode, or workspace change
  useEffect(() => {
    setPage(1)
    setGroupPages({})
  }, [folder, query, selectedCategory, unreadOnly, showArchived, viewMode])

  // Reset per-group open overrides when query, selected category, or workspace changes
  useEffect(() => {
    setGroupOpenOverrides({})
  }, [folder, query, selectedCategory])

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
    const sections: Array<{ key: string; label: string; items: DeliverableGroup[]; unread: number }> = []
    for (const cat of order) {
      const items = filteredGroups.filter(g =>
        cat === UNCATEGORIZED_KEY ? g.categories.length === 0 : g.categories.includes(cat),
      )
      if (items.length === 0) continue
      let unread = 0
      for (const item of items) {
        if (isUnread(item)) unread++
      }
      sections.push({
        key: cat,
        label: cat === UNCATEGORIZED_KEY ? t('deliverables.uncategorized') : cat,
        items,
        unread,
      })
    }
    return sections
  }, [viewMode, selectedCategory, orderedCategories, hasUncategorized, filteredGroups, isUnread, t])

  // Pagination for flat chronological ("time") view
  const totalPages = Math.max(1, Math.ceil(filteredGroups.length / pageSize))
  const safePage = Math.min(page, totalPages)
  const pageStartIdx = (safePage - 1) * pageSize
  const pagedGroups = useMemo(
    () => (viewMode === 'time' ? filteredGroups.slice(pageStartIdx, pageStartIdx + pageSize) : []),
    [viewMode, filteredGroups, pageStartIdx, pageSize],
  )

  useEffect(() => {
    if (page > totalPages) setPage(totalPages)
  }, [page, totalPages])

  const changePage = (next: number) => {
    const clamped = Math.max(1, Math.min(totalPages, next))
    setPage(clamped)
    if (listRef.current) listRef.current.scrollTop = 0
  }

  const changePageSize = (next: PageSize) => {
    setPageSize(next)
    setPage(1)
    setGroupPages({})
    try { localStorage.setItem(PAGE_SIZE_STORAGE_KEY, String(next)) } catch { /* preference */ }
    if (listRef.current) listRef.current.scrollTop = 0
  }

  const toggleCardExpanded = (cardKey: string) => {
    setExpandedCards(prev => {
      const next = new Set(prev)
      if (next.has(cardKey)) next.delete(cardKey)
      else next.add(cardKey)
      return next
    })
  }

  const autoOpenGroups = selectedCategory !== null || query.trim().length > 0 || categorySections.length === 1
  const isGroupOpen = (secKey: string) => (
    secKey in groupOpenOverrides ? groupOpenOverrides[secKey] : autoOpenGroups
  )

  const toggleGroupOpen = (secKey: string) => {
    setGroupOpenOverrides(prev => {
      const currentlyOpen = secKey in prev ? prev[secKey] : autoOpenGroups
      return { ...prev, [secKey]: !currentlyOpen }
    })
  }

  const setAllGroupsOpen = (open: boolean) => {
    const next: Record<string, boolean> = {}
    for (const sec of categorySections) next[sec.key] = open
    setGroupOpenOverrides(next)
  }

  const changeGroupPage = (secKey: string, next: number, maxPages: number) => {
    const clamped = Math.max(1, Math.min(maxPages, next))
    setGroupPages(prev => ({ ...prev, [secKey]: clamped }))
  }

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
    const detailsOpen = expandedCards.has(cardKey)
    const historyOpen = openHistoryKey === cardKey
    const sizeText = formatSize(latest.size)
    const timeText = formatTime(latest)
    const nameTitle = latest.summary ? `${latest.relPath}\n${latest.summary}` : latest.relPath

    return (
      <div
        key={cardKey}
        className={`ct-deliv-card${detailsOpen ? ' expanded' : ' compact'}${unread ? ' unread' : ''}${latest.archived ? ' ct-archived-item' : ''}`}
        data-ct-deliverable={group.groupKey}
        data-ct-deliverable-unread={unread ? 'true' : 'false'}
        data-ct-deliv-expanded={detailsOpen ? 'true' : 'false'}
      >
        <div className="ct-deliv-card-head">
          <span className={`inbox-deliv-dot${unread ? ' on' : ''}`} aria-hidden="true" />
          <span className={`inbox-deliv-ext ext-${badge.kind}`}>{badge.label}</span>
          <button
            type="button"
            className="ct-deliv-name"
            title={nameTitle}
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
          <button
            type="button"
            className={`ct-deliv-expand-btn${detailsOpen ? ' active' : ''}`}
            aria-expanded={detailsOpen}
            data-ct-deliv-expand-toggle={group.groupKey}
            onClick={() => toggleCardExpanded(cardKey)}
          >
            <span className="ct-deliv-expand-caret" aria-hidden="true">{detailsOpen ? '▾' : '▸'}</span>
            {detailsOpen ? t('deliverables.action.collapseDetails') : t('deliverables.action.details')}
          </button>
        </div>

        {detailsOpen && (
          <div className="ct-deliv-details" data-ct-deliv-details={group.groupKey}>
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
          </div>
        )}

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
          <button
            type="button"
            className="inbox-link"
            data-ct-deliv-mark-all=""
            disabled={unreadCount === 0}
            onClick={() => onMarkAllSeen()}
          >
            {t('deliverables.markAllSeen')}
          </button>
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
      <div className="ct-deliv-list" ref={listRef}>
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

        {viewMode === 'time' && pagedGroups.map(g => renderCard(g))}

        {viewMode === 'category' && categorySections.length > 1 && (
          <div className="ct-deliv-groups-bar">
            <button
              type="button"
              className="inbox-link"
              data-ct-deliv-groups-expand-all=""
              onClick={() => setAllGroupsOpen(true)}
            >
              {t('deliverables.groups.expandAll')}
            </button>
            <span className="ct-deliv-groups-sep" aria-hidden="true">·</span>
            <button
              type="button"
              className="inbox-link"
              data-ct-deliv-groups-collapse-all=""
              onClick={() => setAllGroupsOpen(false)}
            >
              {t('deliverables.groups.collapseAll')}
            </button>
          </div>
        )}

        {viewMode === 'category' && categorySections.map(sec => {
          const open = isGroupOpen(sec.key)
          const secTotalPages = Math.max(1, Math.ceil(sec.items.length / pageSize))
          const secPage = Math.min(groupPages[sec.key] ?? 1, secTotalPages)
          const secStart = (secPage - 1) * pageSize
          const secItems = open ? sec.items.slice(secStart, secStart + pageSize) : []
          return (
            <div
              key={sec.key}
              className={`ct-deliv-cat-group${open ? ' open' : ' collapsed'}`}
              data-ct-deliv-group={sec.key}
              data-ct-deliv-group-open={open ? 'true' : 'false'}
            >
              <button
                type="button"
                className="ct-deliv-cat-group-title"
                aria-expanded={open}
                data-ct-deliv-group-toggle={sec.key}
                onClick={() => toggleGroupOpen(sec.key)}
              >
                <span className="ct-deliv-cat-group-label">
                  <span className="ct-deliv-cat-group-caret" aria-hidden="true">{open ? '▾' : '▸'}</span>
                  <span>📁 {sec.label}</span>
                </span>
                <span className="ct-deliv-cat-group-counts">
                  {sec.unread > 0 && (
                    <span className="ct-deliv-cat-group-unread">
                      <span className="ct-deliv-cat-dot" aria-hidden="true" />
                      {t('deliverables.unreadCount', { count: sec.unread })}
                    </span>
                  )}
                  <span className="ct-deliv-cat-group-count">{sec.items.length}</span>
                </span>
              </button>

              {open && (
                <div className="ct-deliv-cat-group-body">
                  {secItems.map(g => renderCard(g, `${sec.key}::`))}
                  {secTotalPages > 1 && (
                    <div className="ct-deliv-group-pager" data-ct-deliv-group-pager={sec.key}>
                      <span className="ct-deliv-pager-info">
                        {t('deliverables.pager.range', {
                          start: secStart + 1,
                          end: secStart + secItems.length,
                          total: sec.items.length,
                        })}
                      </span>
                      <div className="ct-deliv-pager-controls">
                        <button
                          type="button"
                          className="inbox-btn ct-deliv-page-btn"
                          disabled={secPage <= 1}
                          aria-label={t('deliverables.pager.first')}
                          onClick={() => changeGroupPage(sec.key, 1, secTotalPages)}
                        >
                          «
                        </button>
                        <button
                          type="button"
                          className="inbox-btn ct-deliv-page-btn"
                          disabled={secPage <= 1}
                          aria-label={t('deliverables.pager.prev')}
                          onClick={() => changeGroupPage(sec.key, secPage - 1, secTotalPages)}
                        >
                          ‹
                        </button>
                        <span className="ct-deliv-page-num" data-ct-deliv-group-page={`${secPage}/${secTotalPages}`}>
                          {secPage} / {secTotalPages}
                        </span>
                        <button
                          type="button"
                          className="inbox-btn ct-deliv-page-btn"
                          disabled={secPage >= secTotalPages}
                          aria-label={t('deliverables.pager.next')}
                          onClick={() => changeGroupPage(sec.key, secPage + 1, secTotalPages)}
                        >
                          ›
                        </button>
                        <button
                          type="button"
                          className="inbox-btn ct-deliv-page-btn"
                          disabled={secPage >= secTotalPages}
                          aria-label={t('deliverables.pager.last')}
                          onClick={() => changeGroupPage(sec.key, secTotalPages, secTotalPages)}
                        >
                          »
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          )
        })}

        {skipped > 0 && (
          <div className="ct-deliv-skipped">{t('inbox.skipped', { count: skipped })}</div>
        )}
      </div>

      {/* Pinned pagination / page-size footer */}
      {filteredGroups.length > 0 && (
        <div className="ct-deliv-pager" data-ct-deliv-pager="">
          <span className="ct-deliv-pager-info">
            {viewMode === 'time'
              ? t('deliverables.pager.range', {
                  start: pageStartIdx + 1,
                  end: pageStartIdx + pagedGroups.length,
                  total: filteredGroups.length,
                })
              : t('deliverables.pager.total', { count: filteredGroups.length })}
          </span>
          <div className="ct-deliv-pager-controls">
            {viewMode === 'time' && totalPages > 1 && (
              <>
                <button
                  type="button"
                  className="inbox-btn ct-deliv-page-btn"
                  disabled={safePage <= 1}
                  aria-label={t('deliverables.pager.first')}
                  data-ct-deliv-page-first=""
                  onClick={() => changePage(1)}
                >
                  «
                </button>
                <button
                  type="button"
                  className="inbox-btn ct-deliv-page-btn"
                  disabled={safePage <= 1}
                  aria-label={t('deliverables.pager.prev')}
                  data-ct-deliv-page-prev=""
                  onClick={() => changePage(safePage - 1)}
                >
                  ‹
                </button>
                <span className="ct-deliv-page-num" data-ct-deliv-page={`${safePage}/${totalPages}`}>
                  {safePage} / {totalPages}
                </span>
                <button
                  type="button"
                  className="inbox-btn ct-deliv-page-btn"
                  disabled={safePage >= totalPages}
                  aria-label={t('deliverables.pager.next')}
                  data-ct-deliv-page-next=""
                  onClick={() => changePage(safePage + 1)}
                >
                  ›
                </button>
                <button
                  type="button"
                  className="inbox-btn ct-deliv-page-btn"
                  disabled={safePage >= totalPages}
                  aria-label={t('deliverables.pager.last')}
                  data-ct-deliv-page-last=""
                  onClick={() => changePage(totalPages)}
                >
                  »
                </button>
              </>
            )}
            <select
              className="ct-deliv-pagesize"
              aria-label={t('deliverables.pager.perPage')}
              data-ct-deliv-pagesize=""
              value={pageSize}
              onChange={e => {
                const n = Number(e.target.value)
                changePageSize(n === 50 ? 50 : n === 100 ? 100 : 20)
              }}
            >
              {PAGE_SIZES.map(sz => (
                <option key={sz} value={sz}>{t('deliverables.pager.size', { count: sz })}</option>
              ))}
            </select>
          </div>
        </div>
      )}
    </div>
  )
}

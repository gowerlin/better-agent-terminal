/**
 * PLAN-075 / T1113 (reference: external PR #41, option B): the Control Tower「📦 產出」tab — every
 * 產出文件 the work orders declare (CT 6.10.0 frontmatter `deliverables`), hot work orders and, with
 * 「含歸檔」, archived ones. Works without any Tower tab (only the work order files are read).
 *
 * Search, unread only, by time or by category, pages of 20 / 50 / 100, cards that expand (path,
 * summary, work order, categories, size, time), the version drawer. Mounted only while the tab is
 * shown, so its `fs:stat` pass (≤ `DELIVERABLES_STAT_MAX`) runs only then and on each reload.
 *
 * Opening: the Files tab (`openFileInFilesTab`); on a window known to be local, also「以系統程式開啟」
 * (T1109 whitelist, `canOpenWithSystemApp`) and「開啟所在資料夾」, both `shell:open-path` whose
 * main-process confirm is the security boundary. A remote window shows neither.
 */
import { useEffect, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import {
  DELIVERABLES_STAT_MAX,
  deliverableBadge,
  deliverableCategories,
  deliverableSearchText,
  type DeliverableGroup,
  type DeliverableOrder,
} from '../lib/ct-deliverables'
import { canOpenWithSystemApp, formatFileSize, pathParentDir } from '../lib/file-preview-open'
import { useDeliverables } from '../hooks/useDeliverables'
import { useIsKnownLocalWindow } from '../hooks/useIsRemoteWindow'
import { DeliverableVersions, deliverableTimeText, openDeliverable, openDeliverableWorkorder } from './inbox/DeliverableVersions'
// the shared .deliv-* styles
import '../styles/inbox.css'

type ViewMode = 'time' | 'category'
const PAGE_SIZES = [20, 50, 100] as const
type PageSize = (typeof PAGE_SIZES)[number]
const PAGE_SIZE_KEY = 'bat-ct-deliverables-page-size'
/** The「未分類」filter / section key (never a category: categories are non-empty text). */
export const UNCATEGORIZED = ''

function loadPageSize(): PageSize {
  try {
    const value = Number(localStorage.getItem(PAGE_SIZE_KEY))
    if (value === 50 || value === 100) return value
  } catch { /* a preference */ }
  return 20
}

function inCategory(group: DeliverableGroup, category: string): boolean {
  return category === UNCATEGORIZED ? group.categories.length === 0 : group.categories.includes(category)
}

export interface ControlTowerDeliverablesViewProps {
  folder: string
  /** Hot work orders, plus archived ones when `showArchived`. */
  orders: readonly DeliverableOrder[]
  /** Any value; a change checks the files again (the panel's reload). */
  refresh: unknown
  loading: boolean
  showArchived: boolean
  onShowArchivedChange: (show: boolean) => void
  /** A category asked for from the Inbox (taken once). */
  requestedCategory: string | null
  onRequestedCategoryTaken: () => void
}

export function ControlTowerDeliverablesView({
  folder, orders, refresh, loading, showArchived, onShowArchivedChange, requestedCategory, onRequestedCategoryTaken,
}: Readonly<ControlTowerDeliverablesViewProps>) {
  const { t } = useTranslation()
  const local = useIsKnownLocalWindow()
  const deliverables = useDeliverables({ folder, orders, refresh })
  const { groups, isUnread } = deliverables
  const [query, setQuery] = useState('')
  const [category, setCategory] = useState<string | null>(null)
  const [mode, setMode] = useState<ViewMode>('time')
  const [unreadOnly, setUnreadOnly] = useState(false)
  const [pageSize, setPageSize] = useState<PageSize>(loadPageSize)
  const [page, setPage] = useState(1)
  const [sectionPages, setSectionPages] = useState<Record<string, number>>({})
  const [expanded, setExpanded] = useState<Set<string>>(() => new Set())
  const [openHistory, setOpenHistory] = useState<string | null>(null)
  const listRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (requestedCategory === null) return
    setCategory(requestedCategory)
    setMode('time')
    onRequestedCategoryTaken()
  }, [requestedCategory, onRequestedCategoryTaken])

  useEffect(() => {
    setPage(1)
    setSectionPages({})
  }, [folder, query, category, unreadOnly, showArchived, mode, pageSize])

  const categories = useMemo(() => deliverableCategories(groups), [groups])
  const hasUncategorized = groups.some(g => g.categories.length === 0)
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    return groups.filter(group => {
      if (unreadOnly && !isUnread(group)) return false
      if (category !== null && !inCategory(group, category)) return false
      return !q || deliverableSearchText(group).includes(q)
    })
  }, [groups, query, category, unreadOnly, isUnread])

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize))
  const safePage = Math.min(page, totalPages)
  const start = (safePage - 1) * pageSize
  const pageItems = mode === 'time' ? filtered.slice(start, start + pageSize) : []

  const sections = useMemo(() => {
    if (mode !== 'category') return []
    const keys = category !== null ? [category] : [...categories, ...(hasUncategorized ? [UNCATEGORIZED] : [])]
    return keys
      .map(key => ({ key, items: filtered.filter(g => inCategory(g, key)) }))
      .filter(section => section.items.length > 0)
  }, [mode, category, categories, hasUncategorized, filtered])

  const categoryLabel = (key: string) => (key === UNCATEGORIZED ? t('deliverables.uncategorized') : key)
  const countIn = (key: string) => groups.filter(g => inCategory(g, key)).length
  const unreadIn = (key: string) => groups.some(g => inCategory(g, key) && isUnread(g))

  const open = (group: DeliverableGroup) => {
    deliverables.markSeen([group])
    openDeliverable(group)
  }
  const openWithSystem = (group: DeliverableGroup) => {
    deliverables.markSeen([group])
    void window.electronAPI.shell.openPath(group.latest.absPath)
  }
  const toggleExpanded = (key: string) => setExpanded(prev => {
    const next = new Set(prev)
    if (next.has(key)) next.delete(key)
    else next.add(key)
    return next
  })
  const changePage = (next: number) => {
    setPage(Math.max(1, Math.min(totalPages, next)))
    if (listRef.current) listRef.current.scrollTop = 0
  }
  const changePageSize = (next: PageSize) => {
    setPageSize(next)
    try { localStorage.setItem(PAGE_SIZE_KEY, String(next)) } catch { /* a preference */ }
  }

  const renderCard = (group: DeliverableGroup, prefix = '') => {
    const unread = isUnread(group)
    const { latest } = group
    const badge = deliverableBadge(latest.name)
    const cardKey = `${prefix}${group.key}`
    const detailsOpen = expanded.has(cardKey)
    const historyOpen = openHistory === cardKey
    const size = latest.size === undefined ? '' : formatFileSize(latest.size)
    const time = deliverableTimeText(latest)
    return (
      <div
        key={cardKey}
        className={`ct-deliv-card${unread ? ' unread' : ''}${latest.archived ? ' ct-archived-item' : ''}`}
        data-ct-deliverable={group.key}
        data-ct-deliverable-unread={unread ? 'true' : 'false'}
      >
        <div className="ct-deliv-card-head">
          <span className={`deliv-dot${unread ? ' on' : ''}`} aria-hidden="true" />
          <span className={`deliv-ext ext-${badge.kind}`}>{badge.label}</span>
          <button type="button" className="ct-deliv-name" title={latest.relPath} data-ct-deliv-open={group.key} onClick={() => open(group)}>
            {latest.name}
          </button>
          {latest.version && <span className="deliv-ver">{latest.version}</span>}
          {group.versions.length > 1 && (
            <span className="ct-deliv-mode">
              {group.mode === 'in-place'
                ? t('deliverables.modeInPlace', { count: group.versions.length })
                : t('deliverables.modeMultiFile', { count: group.versions.length })}
            </span>
          )}
          <button
            type="button"
            className="deliv-seen-btn"
            title={unread ? t('deliverables.markSeen') : t('deliverables.markUnread')}
            aria-label={unread ? t('deliverables.markSeen') : t('deliverables.markUnread')}
            data-ct-deliv-seen-toggle={group.key}
            onClick={() => (unread ? deliverables.markSeen([group]) : deliverables.markUnread(group))}
          >
            {unread ? '✓' : '↺'}
          </button>
        </div>
        {latest.summary && <div className="ct-deliv-summary-line" title={latest.summary}>{latest.summary}</div>}
        <div className="ct-deliv-actions">
          <button type="button" className="ct-view-file-btn" onClick={() => open(group)}>{t('deliverables.preview')}</button>
          {local && canOpenWithSystemApp(latest.absPath) && (
            <button type="button" className="ct-view-file-btn" data-ct-deliv-external={group.key} onClick={() => openWithSystem(group)}>
              {t('filePreview.openWithSystem')}
            </button>
          )}
          {local && (
            <button
              type="button"
              className="ct-view-file-btn"
              data-ct-deliv-folder={group.key}
              onClick={() => { void window.electronAPI.shell.openPath(pathParentDir(latest.absPath)) }}
            >
              {t('filePreview.openFolder')}
            </button>
          )}
          {group.versions.length > 1 && (
            <button
              type="button"
              className={`ct-view-file-btn${historyOpen ? ' active' : ''}`}
              aria-expanded={historyOpen}
              data-ct-deliv-history-toggle={group.key}
              onClick={() => setOpenHistory(prev => (prev === cardKey ? null : cardKey))}
            >
              🕒 {t('deliverables.versionCount', { count: group.versions.length })}
            </button>
          )}
          <button
            type="button"
            className={`ct-deliv-expand-btn${detailsOpen ? ' active' : ''}`}
            aria-expanded={detailsOpen}
            data-ct-deliv-expand={group.key}
            onClick={() => toggleExpanded(cardKey)}
          >
            {detailsOpen ? `▾ ${t('deliverables.hideDetails')}` : `▸ ${t('deliverables.details')}`}
          </button>
        </div>
        {detailsOpen && (
          <div className="ct-deliv-details" data-ct-deliv-details={group.key}>
            <div className="ct-deliv-path" title={latest.relPath}>{latest.relPath}</div>
            {latest.summary && <div className="ct-deliv-summary">{latest.summary}</div>}
            <div className="ct-deliv-meta">
              <button
                type="button"
                className="deliv-wo"
                title={t('deliverables.openWorkorder', { id: latest.workorder })}
                onClick={() => openDeliverableWorkorder(folder, latest)}
              >
                {latest.workorder}
              </button>
              {group.categories.map(cat => (
                <button
                  key={cat}
                  type="button"
                  className={`deliv-cat${category === cat ? ' active' : ''}`}
                  onClick={() => setCategory(prev => (prev === cat ? null : cat))}
                >
                  {cat}
                </button>
              ))}
              {size && <span className="deliv-muted" data-ct-deliv-size="">{size}</span>}
              {time && <span className="deliv-muted">{time}</span>}
            </div>
          </div>
        )}
        {historyOpen && <DeliverableVersions folder={folder} group={group} testId={group.key} />}
      </div>
    )
  }

  const pager = (current: number, pages: number, go: (n: number) => void, testKey: string) => (
    <div className="ct-deliv-pager-controls">
      <button type="button" className="inbox-btn deliv-page-btn" disabled={current <= 1} aria-label={t('deliverables.firstPage')} onClick={() => go(1)}>«</button>
      <button type="button" className="inbox-btn deliv-page-btn" disabled={current <= 1} aria-label={t('deliverables.prevPage')} onClick={() => go(current - 1)}>‹</button>
      <span className="deliv-page-num" data-ct-deliv-page={testKey ? `${testKey}:${current}/${pages}` : `${current}/${pages}`}>{current} / {pages}</span>
      <button type="button" className="inbox-btn deliv-page-btn" disabled={current >= pages} aria-label={t('deliverables.nextPage')} onClick={() => go(current + 1)}>›</button>
      <button type="button" className="inbox-btn deliv-page-btn" disabled={current >= pages} aria-label={t('deliverables.lastPage')} onClick={() => go(pages)}>»</button>
    </div>
  )

  return (
    <div className="ct-deliverables-view" data-ct-deliverables="">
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
          <div className="ct-deliv-mode-switch" role="group" aria-label={t('deliverables.viewMode')}>
            <button type="button" className={`ct-filter-btn${mode === 'time' ? ' active' : ''}`} data-ct-deliv-mode="time" onClick={() => setMode('time')}>
              {t('deliverables.byTime')}
            </button>
            <button type="button" className={`ct-filter-btn${mode === 'category' ? ' active' : ''}`} data-ct-deliv-mode="category" onClick={() => setMode('category')}>
              {t('deliverables.byCategory')}
            </button>
          </div>
          <label className="ct-archive-toggle">
            <input type="checkbox" checked={showArchived} onChange={e => onShowArchivedChange(e.target.checked)} data-ct-deliv-archived="" />
            📦 {t('controlTower.includeArchived')}
          </label>
          <label className="ct-archive-toggle">
            <input type="checkbox" checked={unreadOnly} onChange={e => setUnreadOnly(e.target.checked)} data-ct-deliv-unread-only="" />
            {t('deliverables.unreadOnly')}
          </label>
          {deliverables.unreadCount > 0 && (
            <button type="button" className="inbox-link" data-ct-deliv-mark-all="" onClick={() => deliverables.markSeen(groups)}>
              {t('deliverables.markAllSeen')} ({deliverables.unreadCount})
            </button>
          )}
        </div>
      </div>

      {(categories.length > 0 || hasUncategorized) && groups.length > 0 && (
        <div className="ct-deliv-cats" data-ct-deliv-cats="">
          <button type="button" className={`ct-filter-btn${category === null ? ' active' : ''}`} data-ct-deliv-cat="*" onClick={() => setCategory(null)}>
            {t('controlTower.all')} ({groups.length})
          </button>
          {[...categories, ...(hasUncategorized ? [UNCATEGORIZED] : [])].map(key => (
            <button
              key={key || '(none)'}
              type="button"
              className={`ct-filter-btn${category === key ? ' active' : ''}`}
              data-ct-deliv-cat={key}
              onClick={() => setCategory(prev => (prev === key ? null : key))}
            >
              {unreadIn(key) && <span className="deliv-dot on" aria-hidden="true" />}
              {categoryLabel(key)} ({countIn(key)})
            </button>
          ))}
        </div>
      )}
      {category !== null && !groups.some(g => inCategory(g, category)) && groups.length > 0 && (
        <div className="ct-deliv-note" data-ct-deliv-missing-cat="">
          {t('deliverables.categoryEmpty', { category: categoryLabel(category) })}{' '}
          <button type="button" className="inbox-link" onClick={() => setCategory(null)}>{t('deliverables.clearFilter')}</button>
        </div>
      )}

      <div className="ct-deliv-list" ref={listRef}>
        {(loading || deliverables.checking) && groups.length === 0 && <div className="ct-loading">{t('controlTower.loading')}</div>}
        {!loading && !deliverables.checking && groups.length === 0 && (
          <div className="ct-deliv-empty" data-ct-deliv-empty="">
            <div className="ct-empty-icon">📦</div>
            <p>{t('deliverables.emptyTitle')}</p>
            <p className="ct-deliv-empty-hint">{t('deliverables.emptyHint')}</p>
          </div>
        )}
        {groups.length > 0 && filtered.length === 0 && <div className="ct-empty-list" data-ct-deliv-no-match="">{t('deliverables.noMatches')}</div>}

        {mode === 'time' && pageItems.map(group => renderCard(group))}

        {mode === 'category' && sections.map(section => {
          const pages = Math.max(1, Math.ceil(section.items.length / pageSize))
          const current = Math.min(sectionPages[section.key] ?? 1, pages)
          const from = (current - 1) * pageSize
          return (
            <div key={section.key || '(none)'} className="ct-deliv-section" data-ct-deliv-section={section.key}>
              <div className="ct-deliv-section-title">📁 {categoryLabel(section.key)} <span className="deliv-muted">({section.items.length})</span></div>
              {section.items.slice(from, from + pageSize).map(group => renderCard(group, `${section.key}::`))}
              {pages > 1 && (
                <div className="ct-deliv-pager">
                  {pager(current, pages, n => setSectionPages(prev => ({ ...prev, [section.key]: Math.max(1, Math.min(pages, n)) })), section.key)}
                </div>
              )}
            </div>
          )
        })}

        {deliverables.skipped > 0 && <div className="ct-deliv-note" data-ct-deliv-skipped={deliverables.skipped}>{t('deliverables.skipped', { count: deliverables.skipped })}</div>}
        {deliverables.unchecked > 0 && <div className="ct-deliv-note" data-ct-deliv-unchecked={deliverables.unchecked}>{t('deliverables.unchecked', { count: deliverables.unchecked, max: DELIVERABLES_STAT_MAX })}</div>}
      </div>

      {filtered.length > 0 && (
        <div className="ct-deliv-pager" data-ct-deliv-pager="">
          <span className="deliv-muted">
            {mode === 'time'
              ? t('deliverables.range', { start: start + 1, end: start + pageItems.length, total: filtered.length })
              : t('deliverables.total', { count: filtered.length })}
          </span>
          {mode === 'time' && totalPages > 1 && pager(safePage, totalPages, changePage, '')}
          <select
            className="deliv-pagesize"
            aria-label={t('deliverables.perPage')}
            data-ct-deliv-pagesize=""
            value={pageSize}
            onChange={e => {
              const n = Number(e.target.value)
              changePageSize(n === 50 ? 50 : n === 100 ? 100 : 20)
            }}
          >
            {PAGE_SIZES.map(size => <option key={size} value={size}>{t('deliverables.pageSize', { count: size })}</option>)}
          </select>
        </div>
      )}
    </div>
  )
}

/**
 * Option A: Compact Deliverables section (`📦 產出文件`) in the「待辦」(Inbox) panel.
 *
 * Design:
 * - Renders `null` when there are 0 deliverables and 0 skipped entries (zero impact on existing Inbox).
 * - Manages its own fold state (`bat-inbox-deliverables-folded`) outside `INBOX_SECTIONS`.
 * - Ultra-compact 2-line cards + header `僅未閱` filter + `全部 (N) →` jump to Control Tower
 *   Deliverables tab (Option B) + `3 / 5 筆/頁` pagination to keep sidebar height bounded.
 * - Optional `user_actions` / `reminders` backlink chips are shown ONLY when
 *   `showActionLinks === true` (`settings.inboxDeliverableActionLinks`, default `false`).
 * - Clicking a file opens binary docs externally on local windows (`canOpenExternally`) and
 *   text/markdown files in the Files tab. Opening an older version passes `oldVersion` notice so
 *   `FilePreview` shows a warning banner with a one-click jump to the latest version.
 */
import { useEffect, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import {
  filterSessionDeliverables,
  findDeliverableBacklinks,
  type DeliverableGroup,
  type DeliverableVersionItem,
} from '../../lib/ct-deliverables'
import {
  canOpenExternally,
  deliverableFileBadge,
  isBinaryDocument,
  openDeliverableExternally,
} from '../../lib/deliverable-open'
import { displayInboxId, formatCtTime, type DueReminder, type UserAction } from '../../lib/tower-inbox'
import { openFileInFilesTab } from '../../state/openFileInFilesTab'
import { requestControlTowerTab } from '../../stores/inbox-store'
import { useIsRemoteWindow } from '../../hooks/useIsRemoteWindow'

const FOLD_STORAGE_KEY = 'bat-inbox-deliverables-folded'
const PAGE_SIZE_STORAGE_KEY = 'bat-inbox-deliverables-page-size'

function loadFolded(): boolean {
  try { return localStorage.getItem(FOLD_STORAGE_KEY) === '1' } catch { return false }
}

function loadPageSize(): 3 | 5 {
  try { return localStorage.getItem(PAGE_SIZE_STORAGE_KEY) === '5' ? 5 : 3 } catch { return 3 }
}

function formatTimeShort(item: DeliverableVersionItem): string {
  if (item.timeRaw) return formatCtTime(item.timeRaw)
  if (item.mtimeMs) {
    const d = new Date(item.mtimeMs)
    const p = (n: number) => String(n).padStart(2, '0')
    return `${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`
  }
  return ''
}

function openWorkorderFile(folder: string, item: DeliverableVersionItem): void {
  if (item.workorderFilename) {
    const sub = item.archived ? `_archive/workorders/${item.workorderFilename}` : item.workorderFilename
    openFileInFilesTab(`${folder}/_ct-workorders/${sub}`)
    return
  }
  requestControlTowerTab('orders')
}

export interface InboxDeliverablesSectionProps {
  folder: string
  groups: readonly DeliverableGroup[]
  /** Parsed start timestamp (ms epoch) of the current Tower session; enables the default-ON `本輪` pill. */
  sessionStartMs?: number | null
  skipped: number
  isUnread: (group: DeliverableGroup) => boolean
  onMarkSeen: (group: DeliverableGroup) => void
  onMarkUnread: (group: DeliverableGroup) => void
  onMarkAllSeen: (subset?: readonly DeliverableGroup[]) => void
  /** Optional `user_actions` / `reminders` for backlinks (only shown when `showActionLinks` is true). */
  actions?: readonly UserAction[]
  reminders?: readonly DueReminder[]
  showActionLinks?: boolean
  idPrefix?: string
}

export function InboxDeliverablesSection({
  folder,
  groups,
  sessionStartMs = null,
  skipped,
  isUnread,
  onMarkSeen,
  onMarkUnread,
  onMarkAllSeen,
  actions = [],
  reminders = [],
  showActionLinks = false,
  idPrefix,
}: Readonly<InboxDeliverablesSectionProps>) {
  const { t } = useTranslation()
  const isRemoteWindow = useIsRemoteWindow()
  const [folded, setFolded] = useState(loadFolded)
  const [sessionOnly, setSessionOnly] = useState(true)
  const [unreadOnly, setUnreadOnly] = useState(false)
  const [pageSize, setPageSize] = useState<3 | 5>(loadPageSize)
  const [page, setPage] = useState(1)
  const [openHistoryKey, setOpenHistoryKey] = useState<string | null>(null)

  const hasSessionScope = sessionStartMs != null
  const sessionGroups = useMemo(
    () => (hasSessionScope ? filterSessionDeliverables(groups, sessionStartMs) : groups),
    [groups, hasSessionScope, sessionStartMs],
  )
  const scopedGroups = hasSessionScope && sessionOnly ? sessionGroups : groups
  const unreadCount = scopedGroups.reduce((n, g) => n + (isUnread(g) ? 1 : 0), 0)

  const filtered = useMemo(
    () => (unreadOnly ? scopedGroups.filter(g => isUnread(g)) : scopedGroups),
    [scopedGroups, unreadOnly, isUnread],
  )

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize))
  const safePage = Math.min(page, totalPages)
  const pageItems = filtered.slice((safePage - 1) * pageSize, safePage * pageSize)

  useEffect(() => {
    if (page > totalPages) setPage(totalPages)
  }, [page, totalPages])

  // Nothing declared anywhere and nothing malformed → keep Inbox completely clean
  if (groups.length === 0 && skipped === 0) return null

  const toggleFold = () => {
    setFolded(prev => {
      const next = !prev
      try { localStorage.setItem(FOLD_STORAGE_KEY, next ? '1' : '0') } catch { /* preference */ }
      return next
    })
  }

  const changePageSize = (next: 3 | 5) => {
    setPageSize(next)
    setPage(1)
    try { localStorage.setItem(PAGE_SIZE_STORAGE_KEY, String(next)) } catch { /* preference */ }
  }

  const openLatest = (group: DeliverableGroup) => {
    onMarkSeen(group)
    if (!isRemoteWindow && isBinaryDocument(group.latest.absPath) && openDeliverableExternally(group.latest.absPath, isRemoteWindow)) {
      return
    }
    openFileInFilesTab(group.latest.absPath)
  }

  const openOldVersion = (group: DeliverableGroup, item: DeliverableVersionItem) => {
    if (!isRemoteWindow && isBinaryDocument(item.absPath) && openDeliverableExternally(item.absPath, isRemoteWindow)) {
      return
    }
    openFileInFilesTab(item.absPath, {
      oldVersion: {
        openedPath: item.absPath,
        latestPath: group.latest.absPath,
        latestName: group.latest.name,
        versionLabel: item.version,
        workorder: item.workorder,
      },
    })
  }

  return (
    <section
      className="inbox-section inbox-deliverables-section"
      data-inbox-section="deliverables"
      data-deliverables-scope={hasSessionScope && sessionOnly ? 'session' : 'all'}
    >
      <div className="inbox-section-head">
        <button
          className="inbox-section-title inbox-section-toggle"
          type="button"
          aria-expanded={!folded}
          onClick={toggleFold}
        >
          <span>{t('deliverables.inbox.title')}</span>
          {unreadCount > 0 ? (
            <span className="inbox-section-count" data-deliverables-unread={unreadCount}>
              {t('deliverables.unreadCount', { count: unreadCount })}
            </span>
          ) : (
            <span className="inbox-section-none">{scopedGroups.length}</span>
          )}
          <span className="inbox-section-caret" aria-hidden="true">{folded ? '▸' : '▾'}</span>
        </button>

        <div className="inbox-section-actions inbox-deliv-head-actions">
          {hasSessionScope && (
            <button
              type="button"
              className={`inbox-deliv-pill${sessionOnly ? ' active' : ''}`}
              aria-pressed={sessionOnly}
              data-deliverables-session-only={sessionOnly ? 'true' : 'false'}
              onClick={() => { setSessionOnly(v => !v); setPage(1) }}
            >
              {t('deliverables.inbox.thisSession')}
            </button>
          )}
          {groups.length > 0 && (
            <button
              type="button"
              className={`inbox-deliv-pill${unreadOnly ? ' active' : ''}`}
              aria-pressed={unreadOnly}
              data-deliverables-unread-only={unreadOnly ? 'true' : 'false'}
              onClick={() => { setUnreadOnly(v => !v); setPage(1) }}
            >
              {t('deliverables.unreadOnly')}
            </button>
          )}
          <button
            type="button"
            className="inbox-link"
            data-deliverables-open-all=""
            onClick={() => requestControlTowerTab('deliverables')}
          >
            {t('deliverables.inbox.viewAll', { count: groups.length })}
          </button>
          <button
            type="button"
            className="inbox-link"
            data-deliverables-mark-all=""
            disabled={unreadCount === 0}
            onClick={() => onMarkAllSeen(scopedGroups)}
          >
            {t('deliverables.markAllSeen')}
          </button>
        </div>
      </div>

      {!folded && (
        <div className="inbox-section-body inbox-deliv-body">
          {pageItems.length === 0 ? (
            <div className="inbox-muted" data-deliverables-empty="">
              {unreadOnly
                ? t('deliverables.noUnread')
                : hasSessionScope && sessionOnly
                  ? t('deliverables.inbox.emptySession')
                  : t('deliverables.emptyShort')}
            </div>
          ) : (
            <ul className="inbox-deliv-list">
              {pageItems.map(group => {
                const unread = isUnread(group)
                const latest = group.latest
                const badge = deliverableFileBadge(latest.name)
                const isExternalPrimary = !isRemoteWindow && isBinaryDocument(latest.absPath) && canOpenExternally(latest.absPath)
                const historyOpen = openHistoryKey === group.groupKey
                const backlinks = showActionLinks
                  ? findDeliverableBacklinks(group, actions, reminders, folder)
                  : { actions: [], reminders: [] }
                const hasBacklinks = backlinks.actions.length > 0 || backlinks.reminders.length > 0
                const firstCat = group.categories[0]
                const extraCatCount = Math.max(0, group.categories.length - 1)

                return (
                  <li
                    key={group.groupKey}
                    className={`inbox-deliv-card${unread ? ' unread' : ''}`}
                    data-deliverable-card={group.groupKey}
                    data-deliverable-unread={unread ? 'true' : 'false'}
                  >
                    {/* Row 1: unread dot, file badge, filename, primary open/preview, seen toggle */}
                    <div className="inbox-deliv-row1">
                      <span className={`inbox-deliv-dot${unread ? ' on' : ''}`} aria-hidden="true" />
                      <span className={`inbox-deliv-ext ext-${badge.kind}`}>{badge.label}</span>
                      <button
                        type="button"
                        className="inbox-deliv-name"
                        title={latest.relPath}
                        onClick={() => openLatest(group)}
                      >
                        {latest.name}
                      </button>
                      {latest.version && <span className="inbox-deliv-ver">{latest.version}</span>}
                      <button
                        type="button"
                        className="inbox-btn inbox-deliv-open-btn"
                        data-deliverable-open={group.groupKey}
                        onClick={() => openLatest(group)}
                      >
                        {isExternalPrimary ? t('deliverables.action.openExternalShort') : t('deliverables.action.preview')}
                      </button>
                      <button
                        type="button"
                        className="inbox-deliv-seen-btn"
                        title={unread ? t('deliverables.action.markSeen') : t('deliverables.action.markUnread')}
                        aria-label={unread ? t('deliverables.action.markSeen') : t('deliverables.action.markUnread')}
                        data-deliverable-seen-toggle={group.groupKey}
                        onClick={() => (unread ? onMarkSeen(group) : onMarkUnread(group))}
                      >
                        {unread ? '✓' : '↺'}
                      </button>
                    </div>

                    {/* Row 2: workorder, first category (+k), truncated summary, version history */}
                    <div className="inbox-deliv-row2">
                      {latest.workorder && (
                        <button
                          type="button"
                          className="inbox-deliv-wo"
                          title={t('deliverables.openWorkorder', { id: latest.workorder })}
                          onClick={() => openWorkorderFile(folder, latest)}
                        >
                          {latest.workorder}
                        </button>
                      )}
                      {firstCat && (
                        <button
                          type="button"
                          className="inbox-deliv-cat"
                          title={group.categories.join(' · ')}
                          data-deliverable-cat={firstCat}
                          onClick={() => requestControlTowerTab('deliverables', { category: firstCat })}
                        >
                          {firstCat}{extraCatCount > 0 ? ` +${extraCatCount}` : ''}
                        </button>
                      )}
                      <span className="inbox-deliv-summary" title={latest.summary || latest.relPath}>
                        {latest.summary || latest.relPath}
                      </span>
                      {group.versions.length > 1 && (
                        <button
                          type="button"
                          className={`inbox-deliv-hist-btn${historyOpen ? ' active' : ''}`}
                          aria-expanded={historyOpen}
                          data-deliverable-history-toggle={group.groupKey}
                          title={t('deliverables.versionHistoryCount', { count: group.versions.length })}
                          onClick={() => setOpenHistoryKey(prev => (prev === group.groupKey ? null : group.groupKey))}
                        >
                          🕒{group.versions.length}
                        </button>
                      )}
                    </div>

                    {/* Optional backlinks row (only when user enabled settings.inboxDeliverableActionLinks) */}
                    {hasBacklinks && (
                      <div className="inbox-deliv-backlinks" data-deliverable-backlinks={group.groupKey}>
                        {backlinks.actions.map(act => (
                          <span key={act.id} className="inbox-deliv-link-chip action" title={act.title}>
                            🙋 {displayInboxId(act.id, idPrefix)}
                          </span>
                        ))}
                        {backlinks.reminders.map(rem => (
                          <span key={rem.id} className="inbox-deliv-link-chip remind" title={rem.title}>
                            ⏰ {rem.title}
                          </span>
                        ))}
                      </div>
                    )}

                    {/* Expandable version history drawer */}
                    {historyOpen && group.versions.length > 1 && (
                      <div className="inbox-deliv-history" data-deliverable-history={group.groupKey}>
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
                                      onClick={() => openWorkorderFile(folder, ver)}
                                    >
                                      {ver.workorder}
                                    </button>
                                  )}
                                  {formatTimeShort(ver) && <span className="inbox-muted">{formatTimeShort(ver)}</span>}
                                </span>
                                <span className="inbox-deliv-history-desc" title={ver.summary || ver.relPath}>
                                  {group.versionMode === 'multi-file' ? ver.name : (ver.summary || ver.relPath)}
                                </span>
                                {group.versionMode === 'multi-file' && !isLatest && (
                                  <button
                                    type="button"
                                    className="inbox-link"
                                    data-deliverable-open-old={ver.vid}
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
                  </li>
                )
              })}
            </ul>
          )}

          {/* Pagination footer */}
          {filtered.length > 0 && (
            <div className="inbox-deliv-pager" data-deliverables-pager="">
              <span className="inbox-muted">
                {t('deliverables.pager.total', { count: filtered.length })}
              </span>
              <div className="inbox-deliv-pager-controls">
                {totalPages > 1 && (
                  <>
                    <button
                      type="button"
                      className="inbox-btn inbox-deliv-page-btn"
                      disabled={safePage <= 1}
                      aria-label={t('deliverables.pager.prev')}
                      onClick={() => setPage(p => Math.max(1, p - 1))}
                    >
                      ‹
                    </button>
                    <span className="inbox-deliv-page-num" data-deliverables-page={`${safePage}/${totalPages}`}>
                      {safePage} / {totalPages}
                    </span>
                    <button
                      type="button"
                      className="inbox-btn inbox-deliv-page-btn"
                      disabled={safePage >= totalPages}
                      aria-label={t('deliverables.pager.next')}
                      onClick={() => setPage(p => Math.min(totalPages, p + 1))}
                    >
                      ›
                    </button>
                  </>
                )}
                <select
                  className="inbox-deliv-pagesize"
                  aria-label={t('deliverables.pager.perPage')}
                  value={pageSize}
                  onChange={e => changePageSize(Number(e.target.value) === 5 ? 5 : 3)}
                >
                  <option value={3}>{t('deliverables.pager.size', { count: 3 })}</option>
                  <option value={5}>{t('deliverables.pager.size', { count: 5 })}</option>
                </select>
              </div>
            </div>
          )}

          {skipped > 0 && (
            <div className="inbox-muted" data-deliverables-skipped={skipped}>
              {t('inbox.skipped', { count: skipped })}
            </div>
          )}
        </div>
      )}
    </section>
  )
}

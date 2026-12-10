/**
 * PLAN-075 / T1113 (reference: external PR #41, option A): the「📦 產出文件」section of the「待辦」
 * (Inbox) tab — a compact list of the 產出文件 the hot work orders declare (CT 6.10.0 frontmatter
 * `deliverables`).
 *
 * 🔴 Rendered by `InboxPanel` only past its version gate (`inboxVerdict` applies and matches), so a
 * mismatching or undetected workspace never runs `fs:stat` for it. Nothing to show → nothing
 * rendered (no empty title). Unread counts stay inside this section: the tab title number
 * (`inboxTabBadge`) is unchanged. Read-only: seen marks live in this renderer's localStorage.
 *
 * Unread only, pages of 3 / 5, a version drawer, a category chip and「全部 →」opening the Control
 * Tower「📦 產出」tab. A click opens the file in the Files tab (`DeliverableVersions.tsx`).
 */
import { useEffect, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { DELIVERABLES_STAT_MAX, deliverableBadge, type DeliverableGroup, type DeliverableOrder } from '../../lib/ct-deliverables'
import { useDeliverables } from '../../hooks/useDeliverables'
import { requestControlTowerTab, type InboxFiles } from '../../stores/inbox-store'
import { DeliverableVersions, openDeliverable, openDeliverableWorkorder } from './DeliverableVersions'

const FOLD_KEY = 'bat-inbox-deliverables-folded'
const PAGE_SIZE_KEY = 'bat-inbox-deliverables-page-size'
const NO_ORDERS: readonly DeliverableOrder[] = []

function loadFolded(): boolean {
  try { return localStorage.getItem(FOLD_KEY) === '1' } catch { return false }
}

function loadPageSize(): 3 | 5 {
  try { return localStorage.getItem(PAGE_SIZE_KEY) === '5' ? 5 : 3 } catch { return 3 }
}

export function InboxDeliverablesSection({ folder, files }: Readonly<{ folder: string; files: InboxFiles }>) {
  const { t } = useTranslation()
  const deliverables = useDeliverables({ folder, orders: files.deliverableOrders ?? NO_ORDERS, refresh: files })
  const { groups, isUnread, unreadCount } = deliverables
  const [folded, setFolded] = useState(loadFolded)
  const [unreadOnly, setUnreadOnly] = useState(false)
  const [pageSize, setPageSize] = useState<3 | 5>(loadPageSize)
  const [page, setPage] = useState(1)
  const [openHistory, setOpenHistory] = useState<string | null>(null)

  const filtered = useMemo(() => (unreadOnly ? groups.filter(isUnread) : groups), [groups, unreadOnly, isUnread])
  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize))
  const safePage = Math.min(page, totalPages)
  const pageItems = filtered.slice((safePage - 1) * pageSize, safePage * pageSize)
  useEffect(() => { if (page > totalPages) setPage(totalPages) }, [page, totalPages])

  const notes = (
    <>
      {deliverables.skipped > 0 && (
        <div className="inbox-muted" data-deliverables-skipped={deliverables.skipped}>{t('deliverables.skipped', { count: deliverables.skipped })}</div>
      )}
      {deliverables.unchecked > 0 && (
        <div className="inbox-muted" data-deliverables-unchecked={deliverables.unchecked}>{t('deliverables.unchecked', { count: deliverables.unchecked, max: DELIVERABLES_STAT_MAX })}</div>
      )}
    </>
  )

  // nothing to show → no section at all (a malformed item still gets its muted line)
  if (groups.length === 0) {
    return deliverables.skipped > 0 || deliverables.unchecked > 0
      ? <div className="inbox-deliv-notes" data-inbox-section="deliverables-notes">{notes}</div>
      : null
  }

  const toggleFold = () => setFolded(prev => {
    const next = !prev
    try { localStorage.setItem(FOLD_KEY, next ? '1' : '0') } catch { /* a preference */ }
    return next
  })
  const changePageSize = (next: 3 | 5) => {
    setPageSize(next)
    setPage(1)
    try { localStorage.setItem(PAGE_SIZE_KEY, String(next)) } catch { /* a preference */ }
  }
  const countText = unreadCount > 0 ? t('deliverables.unreadCount', { count: unreadCount }) : `(${groups.length})`
  const open = (group: DeliverableGroup) => {
    deliverables.markSeen([group])
    openDeliverable(group)
  }

  return (
    <section className={`inbox-section inbox-deliv-section${folded ? ' folded' : ''}`} data-inbox-section="deliverables">
      <div className="inbox-section-head">
        <button
          type="button"
          className="inbox-section-title inbox-section-toggle"
          aria-expanded={!folded}
          title={`${t('deliverables.inboxTitle')} ${countText}`}
          onClick={toggleFold}
        >
          <span>{t('deliverables.inboxTitle')}</span>{' '}
          <span className="inbox-section-count" data-deliverables-unread={unreadCount}>
            {countText}
          </span>
          <span className="inbox-section-caret">{folded ? '▸' : '▾'}</span>
        </button>
        <span className="inbox-section-actions">
          <button
            type="button"
            className={`inbox-deliv-pill${unreadOnly ? ' active' : ''}`}
            aria-pressed={unreadOnly}
            data-deliverables-unread-only={unreadOnly ? 'true' : 'false'}
            onClick={() => { setUnreadOnly(v => !v); setPage(1) }}
          >
            {t('deliverables.unreadOnly')}
          </button>
          {unreadCount > 0 && (
            <button type="button" className="inbox-link" data-deliverables-mark-all="" onClick={() => deliverables.markSeen(groups)}>
              {t('deliverables.markAllSeen')}
            </button>
          )}
          <button type="button" className="inbox-link" data-deliverables-open-all="" onClick={() => requestControlTowerTab('deliverables')}>
            {t('deliverables.viewAll', { count: groups.length })}
          </button>
        </span>
      </div>
      {!folded && (
        <div className="inbox-section-body">
          {pageItems.length === 0 ? (
            <div className="inbox-muted" data-deliverables-empty="">{t('deliverables.noUnread')}</div>
          ) : (
            <ul className="inbox-deliv-list">
              {pageItems.map(group => {
                const unread = isUnread(group)
                const { latest } = group
                const badge = deliverableBadge(latest.name)
                const historyOpen = openHistory === group.key
                const firstCat = group.categories[0]
                return (
                  <li
                    key={group.key}
                    className={`inbox-deliv-card${unread ? ' unread' : ''}`}
                    data-deliverable-card={group.key}
                    data-deliverable-unread={unread ? 'true' : 'false'}
                  >
                    <div className="inbox-deliv-row">
                      <span className={`deliv-dot${unread ? ' on' : ''}`} aria-hidden="true" />
                      <span className={`deliv-ext ext-${badge.kind}`}>{badge.label}</span>
                      <button type="button" className="inbox-deliv-name" title={latest.relPath} data-deliverable-open={group.key} onClick={() => open(group)}>
                        {latest.name}
                      </button>
                      {latest.version && <span className="deliv-ver">{latest.version}</span>}
                      <button
                        type="button"
                        className="deliv-seen-btn"
                        title={unread ? t('deliverables.markSeen') : t('deliverables.markUnread')}
                        aria-label={unread ? t('deliverables.markSeen') : t('deliverables.markUnread')}
                        data-deliverable-seen-toggle={group.key}
                        onClick={() => (unread ? deliverables.markSeen([group]) : deliverables.markUnread(group))}
                      >
                        {unread ? '✓' : '↺'}
                      </button>
                    </div>
                    <div className="inbox-deliv-row inbox-deliv-row2">
                      <button
                        type="button"
                        className="deliv-wo"
                        title={t('deliverables.openWorkorder', { id: latest.workorder })}
                        onClick={() => openDeliverableWorkorder(folder, latest)}
                      >
                        {latest.workorder}
                      </button>
                      {firstCat && (
                        <button
                          type="button"
                          className="deliv-cat"
                          title={group.categories.join(' · ')}
                          data-deliverable-cat={firstCat}
                          onClick={() => requestControlTowerTab('deliverables', { category: firstCat })}
                        >
                          {firstCat}{group.categories.length > 1 ? ` +${group.categories.length - 1}` : ''}
                        </button>
                      )}
                      <span className="inbox-deliv-summary" title={latest.summary || latest.relPath}>{latest.summary || latest.relPath}</span>
                      {group.versions.length > 1 && (
                        <button
                          type="button"
                          className={`deliv-hist-btn${historyOpen ? ' active' : ''}`}
                          aria-expanded={historyOpen}
                          title={t('deliverables.versionCount', { count: group.versions.length })}
                          data-deliverable-history-toggle={group.key}
                          onClick={() => setOpenHistory(prev => (prev === group.key ? null : group.key))}
                        >
                          🕒{group.versions.length}
                        </button>
                      )}
                    </div>
                    {historyOpen && <DeliverableVersions folder={folder} group={group} testId={group.key} />}
                  </li>
                )
              })}
            </ul>
          )}
          {filtered.length > 0 && (
            <div className="inbox-deliv-pager" data-deliverables-pager="">
              <span className="inbox-muted">{t('deliverables.total', { count: filtered.length })}</span>
              {totalPages > 1 && (
                <>
                  <button type="button" className="inbox-btn deliv-page-btn" disabled={safePage <= 1} aria-label={t('deliverables.prevPage')} onClick={() => setPage(p => Math.max(1, p - 1))}>‹</button>
                  <span className="deliv-page-num" data-deliverables-page={`${safePage}/${totalPages}`}>{safePage} / {totalPages}</span>
                  <button type="button" className="inbox-btn deliv-page-btn" disabled={safePage >= totalPages} aria-label={t('deliverables.nextPage')} onClick={() => setPage(p => Math.min(totalPages, p + 1))}>›</button>
                </>
              )}
              <select
                className="deliv-pagesize"
                aria-label={t('deliverables.perPage')}
                value={pageSize}
                onChange={e => changePageSize(Number(e.target.value) === 5 ? 5 : 3)}
              >
                <option value={3}>{t('deliverables.pageSize', { count: 3 })}</option>
                <option value={5}>{t('deliverables.pageSize', { count: 5 })}</option>
              </select>
            </div>
          )}
          {notes}
        </div>
      )}
    </section>
  )
}

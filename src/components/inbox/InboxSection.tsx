/**
 * PLAN-068 W4 / T0906: one section of the「待辦」(Inbox) tab (§1). An empty section keeps a one-line
 * title (「⏸ 待你決定（無）」) so it never looks broken; a non-empty one folds on its title.
 * W5 / W6 fill the sections W4 leaves empty (待你決定、到期提醒、塔台訊息) through this same interface.
 */
import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import type { InboxSectionId } from '../../lib/inbox-model'

export interface InboxSectionProps {
  id: InboxSectionId
  title: string
  /** Items in the section; 0 = the one-line empty title. */
  count: number
  folded: boolean
  onToggle: (id: InboxSectionId) => void
  children?: ReactNode
  /** W6 / T0909: text instead of `(count)` (e.g.「3 未讀」). */
  countLabel?: string
  /** W6 / T0909: buttons beside the title (not inside the fold toggle). */
  actions?: ReactNode
  /** W6 / T0909: a line shown under the title even when the section is empty (codex / G7 notes). */
  note?: ReactNode
}

export function InboxSection({ id, title, count, folded, onToggle, children, countLabel, actions, note }: InboxSectionProps) {
  const { t } = useTranslation()
  if (count === 0) {
    return (
      <section className="inbox-section inbox-section-empty" data-inbox-section={id}>
        <div className="inbox-section-title">
          <span>{title}</span> <span className="inbox-section-none">{t('inbox.none')}</span>
        </div>
        {note}
      </section>
    )
  }
  return (
    <section className={`inbox-section${folded ? ' folded' : ''}`} data-inbox-section={id}>
      <div className="inbox-section-head">
        <button
          type="button"
          className="inbox-section-title inbox-section-toggle"
          aria-expanded={!folded}
          title={`${title} ${countLabel ?? `(${count})`}`}
          onClick={() => onToggle(id)}
        >
          <span>{title}</span> <span className="inbox-section-count">{countLabel ?? `(${count})`}</span>
          <span className="inbox-section-caret">{folded ? '▸' : '▾'}</span>
        </button>
        {actions && <span className="inbox-section-actions">{actions}</span>}
      </div>
      {note}
      {!folded && <div className="inbox-section-body">{children}</div>}
    </section>
  )
}

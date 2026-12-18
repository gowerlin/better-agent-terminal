import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import {
  type DecisionEntry,
  DECISIONS_PAGE_SIZE,
  decisionArchiveCandidates,
  extractDecisionDetail,
  parseDecisionArchiveLinks,
} from '../types/decision-log'
import { openFileInFilesTab } from '../state/openFileInFilesTab'
import { ctItemTooltip } from '../lib/ct-frontmatter-summary'
import { CT_FILE_READ_LIMIT_BYTES } from '../lib/file-read-limit'

interface DecisionsViewProps {
  decisions: DecisionEntry[]
  loading: boolean
  rawContent?: string
  ctDirPath?: string | null
  /** T0708 (BUG-172): `_decision-log.md` exists but could not be read (shown instead of an empty list) */
  readErrors?: string[]
}

/** Detail shown for the expanded decision: the block, still reading an archive file, or none. */
type DetailState = { kind: 'detail'; text: string } | { kind: 'loading' } | { kind: 'none' }

/**
 * PLAN-077 W4 (T1140): archive files read for decisions whose detail is not in the hot file.
 * Read only when a decision is expanded, through `fs:readFile` with the CT read limit (T1141: same options as
 * `readCtFile`, src/lib/file-read-limit.ts), once per file: the text (null = could not be
 * read) stays here until the panel reloads the decision log (`reloadKey`: ControlTowerPanel's `reloadAll` on
 * `fs:changed` for `_ct-workorders/` or `.git` gives a new `decisions` array), the hot file changes, or the CT
 * folder changes. No `fs.onChanged` subscription of its own: the panel already reloads on those events.
 */
function useArchivedDecisionDetail(rawContent: string, ctDirPath: string | null | undefined, expandedId: string | null, reloadKey: unknown): DetailState {
  const archiveLinks = useMemo(() => parseDecisionArchiveLinks(rawContent), [rawContent])
  const cacheRef = useRef(new Map<string, string | null>())
  const inflightRef = useRef(new Set<string>())
  const generationRef = useRef(0)
  const [generation, setGeneration] = useState(0)
  const [, setVersion] = useState(0)

  const clearCache = useCallback(() => {
    generationRef.current++
    cacheRef.current = new Map()
    inflightRef.current = new Set()
    setGeneration(generationRef.current)
  }, [])

  // A reload (fs:changed), a new hot file or another CT folder: archived details may have moved.
  useEffect(() => clearCache(), [reloadKey, rawContent, ctDirPath, clearCache])

  const hotDetail = expandedId && rawContent ? extractDecisionDetail(rawContent, expandedId) : ''
  const candidates = useMemo(
    () => (expandedId && !hotDetail && ctDirPath ? decisionArchiveCandidates(archiveLinks, expandedId) : []),
    [expandedId, hotDetail, ctDirPath, archiveLinks],
  )

  // Walk the candidates in order; the first file not read yet decides: read it, or wait for it.
  let state: DetailState = hotDetail ? { kind: 'detail', text: hotDetail } : { kind: 'none' }
  let toRead: string | null = null
  if (!hotDetail && expandedId) {
    for (const c of candidates) {
      if (!cacheRef.current.has(c.path)) {
        state = { kind: 'loading' }
        toRead = c.path
        break
      }
      const text = cacheRef.current.get(c.path)
      const detail = text ? extractDecisionDetail(text, expandedId) : ''
      if (detail) {
        state = { kind: 'detail', text: detail }
        break
      }
    }
  }

  useEffect(() => {
    if (!toRead || !ctDirPath || inflightRef.current.has(toRead)) return
    const readFile = window.electronAPI?.fs?.readFile
    const path = toRead
    const generation = generationRef.current
    const finish = (text: string | null) => {
      if (generation !== generationRef.current) return
      inflightRef.current.delete(path)
      cacheRef.current.set(path, text)
      setVersion(v => v + 1)
    }
    if (typeof readFile !== 'function') {
      finish(null)
      return
    }
    inflightRef.current.add(path)
    readFile(`${ctDirPath}/${path}`, { maxBytes: CT_FILE_READ_LIMIT_BYTES })
      .then(result => finish(typeof result?.content === 'string' ? result.content : null))
      .catch(() => finish(null))
  }, [toRead, ctDirPath, generation])

  return state
}

export function DecisionsView({ decisions, loading, rawContent = '', ctDirPath, readErrors = [] }: DecisionsViewProps) {
  const { t } = useTranslation()
  const [expandedId, setExpandedId] = useState<string | null>(null)
  const [search, setSearch] = useState('')
  // PLAN-077 W3 (T1140): rows drawn = the first `limit` of the (filtered) list; a new search starts over.
  const [limit, setLimit] = useState(DECISIONS_PAGE_SIZE)

  const query = search.trim().toLowerCase()
  const filteredDecisions = useMemo(
    () => query
      ? decisions.filter(d => d.title.toLowerCase().includes(query) || d.id.toLowerCase().includes(query))
      : decisions,
    [decisions, query],
  )
  const shownDecisions = filteredDecisions.length > limit ? filteredDecisions.slice(0, limit) : filteredDecisions
  const hiddenCount = filteredDecisions.length - shownDecisions.length

  const detail = useArchivedDecisionDetail(rawContent, ctDirPath, expandedId, decisions)

  return (
    <div className="ct-decisions">

      {/* Summary bar */}
      <div className="ct-summary">
        <span className="ct-badge ct-decision-badge">
          📌 {decisions.length}
        </span>
        <span className="ct-badge ct-total">
          {decisions.length} {t('controlTower.decisions.total')}
        </span>
      </div>

      {/* Search bar + view file */}
      <div className="ct-filter-bar">
        <input
          className="ct-decision-search"
          type="text"
          placeholder={t('controlTower.decisions.searchPlaceholder')}
          value={search}
          onChange={e => {
            setSearch(e.target.value)
            setLimit(DECISIONS_PAGE_SIZE)
          }}
        />
        {ctDirPath && (
          <button
            className="ct-view-file-btn"
            onClick={() => {
              const filePath = `${ctDirPath}/_decision-log.md`
              openFileInFilesTab(filePath)
            }}
          >
            📄 {t('controlTower.viewFile')}
          </button>
        )}
      </div>

      {(query || hiddenCount > 0) && !loading && (
        <div className="ct-decision-count" data-testid="decision-count">
          {query
            ? (hiddenCount > 0
              ? t('controlTower.decisions.matchesShowing', { count: filteredDecisions.length, shown: shownDecisions.length })
              : t('controlTower.decisions.matches', { count: filteredDecisions.length }))
            : t('controlTower.decisions.showing', { shown: shownDecisions.length, count: filteredDecisions.length })}
        </div>
      )}

      {/* Decision list */}
      <div className="ct-decision-list">
        {loading && <div className="ct-loading">{t('controlTower.loading')}</div>}

        {!loading && readErrors.map(msg => (
          <div key={msg} className="ct-empty-list ct-read-error">⚠️ {msg}</div>
        ))}

        {!loading && filteredDecisions.length === 0 && readErrors.length === 0 && (
          <div className="ct-empty-list">{t('controlTower.decisions.noDecisions')}</div>
        )}

        {shownDecisions.map(decision => (
          <div
            key={decision.id}
            className={`ct-decision-item${expandedId === decision.id ? ' expanded' : ''}`}
            onClick={() => setExpandedId(prev => prev === decision.id ? null : decision.id)}
          >
            {/* Row header */}
            <div className="ct-decision-header" title={ctItemTooltip(decision.id, decision.title)}>
              <span className="ct-decision-id">{decision.id}</span>
              <span className="ct-decision-date">{decision.date}</span>
              <span className="ct-decision-title">{decision.title}</span>
              {decision.relatedWorkOrder && (
                <span className="ct-decision-wo">{decision.relatedWorkOrder}</span>
              )}
            </div>

            {/* Expanded detail */}
            {expandedId === decision.id && (
              <div className="ct-decision-detail" onClick={e => e.stopPropagation()}>
                {detail.kind === 'detail' ? (
                  <pre className="ct-decision-markdown">{detail.text}</pre>
                ) : detail.kind === 'loading' ? (
                  <div className="ct-decision-no-detail ct-decision-loading-detail">
                    {t('controlTower.decisions.loadingDetail')}
                  </div>
                ) : (
                  <div className="ct-decision-no-detail">
                    {t('controlTower.decisions.noDetail')}
                  </div>
                )}
              </div>
            )}
          </div>
        ))}

        {hiddenCount > 0 && (
          <button
            type="button"
            className="ct-decision-show-more"
            onClick={() => setLimit(l => l + DECISIONS_PAGE_SIZE)}
          >
            {t('controlTower.decisions.showMore', { count: Math.min(DECISIONS_PAGE_SIZE, hiddenCount) })}
          </button>
        )}
      </div>
    </div>
  )
}

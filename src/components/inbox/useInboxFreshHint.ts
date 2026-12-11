/**
 * T1126 / BUG-279: the「選單即將打開，回答會先保留」hint of the Inbox's ⏸ rows — the `U-n` whose answer the host that
 * runs a Tower tab would hold now because the menu of a question just asked has not opened yet
 * (`NotifyHoldController.menuEscPreview` with `questions` → `fresh`; the window never decides "fresh" itself), and the
 * ones such a menu is already open for (`open`: an answer closes it first, the T0971 hint line).
 *
 *   - candidates: items with options that the Tower's `menu_open` does not hold (`freshQuestionCandidates`), only when
 *     CT declares `menu`, asked only of Tower tabs whose turn runs (attention `busy`); none → nothing is asked
 *   - asked again when the candidates, `menu_open`, the Tower tabs, any attention (the turn's start / end) or the
 *     "📨 待送" lists change; while a hint shows, also every `INBOX_FRESH_HINT_REFRESH_MS` (a question stops being
 *     fresh with no event)
 *   - each call sends the current durations (`inboxQuestionInfos`, `awaitingFirstSeen`); until a tab's host answers,
 *     nothing is shown for it; an older preload / host (no `menuHint`, a rejected call, no `fresh` key) → no hint
 */
import { useEffect, useRef, useState } from 'react'
import { getTerminalAttention, useTerminalAttentionVersion } from '../../stores/terminal-attention-store'
import { useNotifyHoldVersion } from '../../stores/notify-hold-store'
import {
  awaitingFirstSeen,
  freshQuestionCandidates,
  inboxQuestionInfos,
  type AwaitingItem,
  type InboxMenuInfo,
} from '../../lib/tower-inbox'
import type { InboxAnswerTarget } from '../../lib/inbox-model'

/** While a fresh hint shows, ask again this often. */
export const INBOX_FRESH_HINT_REFRESH_MS = 2_000

export interface InboxFreshHint {
  /** Held now for a menu about to open (`menuPendingHint`). */
  fresh: readonly string[]
  /** A menu is open that an answer would close first (shown with the T0971 line). */
  open: readonly string[]
}

const NONE: InboxFreshHint = { fresh: [], open: [] }

export function useInboxFreshHint(
  items: ReadonlyArray<Pick<AwaitingItem, 'id' | 'options'>>,
  menu: InboxMenuInfo | undefined,
  targets: readonly InboxAnswerTarget[],
  scope: string,
): InboxFreshHint {
  const api = typeof window !== 'undefined' ? window.electronAPI?.towerInbox?.menuHintWithQuestions : undefined
  const attentionVersion = useTerminalAttentionVersion()
  const notifyHoldVersion = useNotifyHoldVersion()
  const candidates = freshQuestionCandidates(items, menu)
  // only Tower tabs in a turn (attention `busy`): the host holds nothing for any other
  const tabIds = targets.filter(target => target.kind === 'tab' && getTerminalAttention(target.id)?.busy === true).map(target => target.id)
  const menuKey = menu === undefined ? '' : menu === null ? 'none' : `${menu.ids.join(',')}@${menu.openedAt}`
  const key = candidates.length > 0 && tabIds.length > 0 ? `${scope}|${candidates.join(',')}|${menuKey}|${tabIds.join(',')}` : ''
  const [state, setState] = useState<{ key: string; answers: Record<string, InboxFreshHint> }>({ key: '', answers: {} })
  const [tick, setTick] = useState(0)
  const generation = useRef(0)

  useEffect(() => {
    if (!api || !key || menu === undefined) return
    const questions = inboxQuestionInfos(items, candidates, id => awaitingFirstSeen.ageMs(scope, id, performance.now()))
    if (questions.length === 0) return
    const gen = ++generation.current
    for (const id of tabIds) {
      let pending: Promise<unknown>
      try {
        pending = Promise.resolve(api(id, menu, questions))
      } catch (err) {
        pending = Promise.reject(err)
      }
      pending.then(
        (result): InboxFreshHint => {
          const r = result as { ok?: unknown; ids?: unknown; fresh?: unknown } | null
          if (!r || r.ok !== true) return NONE
          const strings = (value: unknown) => Array.isArray(value) ? value.filter((v): v is string => typeof v === 'string' && candidates.includes(v)) : []
          return { fresh: strings(r.fresh), open: strings(r.ids) }
        },
        (): InboxFreshHint => NONE,
      ).then((answer) => {
        if (generation.current !== gen) return
        setState(prev => ({ key, answers: { ...(prev.key === key ? prev.answers : {}), [id]: answer } }))
      })
    }
    // `items` / `menu` / `candidates` / `tabIds` are captured through `key`
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [api, key, attentionVersion, notifyHoldVersion, tick])

  const answers = key && state.key === key ? Object.values(state.answers) : []
  const showing = answers.some(answer => answer.fresh.length > 0 || answer.open.length > 0)
  useEffect(() => {
    if (!showing) return
    const timer = setInterval(() => setTick(t => t + 1), INBOX_FRESH_HINT_REFRESH_MS)
    return () => clearInterval(timer)
  }, [showing])

  if (answers.length === 0) return NONE
  const union = (pick: (answer: InboxFreshHint) => readonly string[]) => [...new Set(answers.flatMap(pick))]
  return { fresh: union(answer => answer.fresh), open: union(answer => answer.open) }
}

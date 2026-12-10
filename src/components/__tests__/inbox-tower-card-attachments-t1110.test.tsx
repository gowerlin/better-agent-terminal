/**
 * T1110 (ref. PR #41): 📎 attachments on the「💬 塔台訊息」cards.
 *
 * - `📎 N` on a card = its found files inside the workspace, outside `_ct-workorders/` (CT ids, missing
 *   files, URLs, paths outside the workspace not counted); outside the toggle button
 * - 「📎 僅含檔案 (N)」: only those cards, with file chips (a click = `openFileInFilesTab`, no toggle / read /
 *   pin); off again → all cards; the section's unread label and the tab title number are unchanged
 * - 🔴 the cap: many cards with long highlighted lines (40 shown references) keep every shown link;
 *   the 📎 candidates come after them, and one past the cap is neither checked nor counted
 * - the collapsed preview has no `**` / `[label](path)` syntax and still no element inside the button
 * All paths are made up.
 */
import { act } from 'react'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, waitFor } from '@testing-library/react'
import i18n from '../../i18n'
import { InboxPanel, InboxTabBadge } from '../InboxPanel'
import { workspaceStore } from '../../stores/workspace-store'
import { applyTowerContract, resetTowerContractStore } from '../../stores/tower-contract-store'
import { applyTowerCardsEntries, resetTowerCardsStore } from '../../stores/tower-cards-store'
import { resetPanelTowerStore } from '../../stores/panel-tower-store'
import { resetNotifyHoldStore } from '../../stores/notify-hold-store'
import { EMPTY_INBOX_FILES, resetInboxStore, setInboxFiles, type InboxFiles } from '../../stores/inbox-store'
import { resetDirWatches } from '../../stores/ct-dir-watch'
import { parseTowerState } from '../../lib/ct-tower-overview'
import { INBOX_FOLDED_STORAGE_KEY } from '../../lib/inbox-model'
import { INBOX_FILE_REF_MAX } from '../../lib/inbox-file-refs'
import type { TowerCard, TowerCardsEntry } from '../../types/tower-cards'
import type { Workspace } from '../../types'

const WS_DIR = '/tmp/t1110-ws'
const CT = `${WS_DIR}/_ct-workorders`

/** Every file under `docs/` / `out/` exists unless its name has `missing`; `_ct-workorders/` has two files. */
function exists(p: string): boolean {
  if (p === `${CT}/notes.md` || p === `${CT}/_decision-log.md`) return true
  return (p.startsWith(`${WS_DIR}/docs/`) || p.startsWith(`${WS_DIR}/out/`)) && !p.includes('missing')
}
const LISTINGS: Record<string, Array<{ name: string; path: string; isDirectory: boolean }>> = {
  [CT]: [{ name: 'T0901-sample-order.md', path: `${CT}/T0901-sample-order.md`, isDirectory: false }],
}

function files(): InboxFiles {
  return {
    ...EMPTY_INBOX_FILES,
    hasCtDir: true,
    state: { status: 'loaded', parsed: parseTowerState('---\nschema_kind: tower-state\nsummary_version: 1\nbat_contract: 2\n---\n# 塔台\n') },
  }
}

let seq = 0
function card(terminalId: string, text: string, extra: Partial<TowerCard> = {}): TowerCard {
  seq++
  return { id: `tc-a-${seq}`, terminalId, source: 'hook', text, truncated: false, createdAt: 1_000_000 + seq * 60_000, read: false, pinned: false, ...extra }
}

function entry(terminalId: string, cards: TowerCard[]): TowerCardsEntry {
  return { terminalId, alive: true, revision: ++seq, cards, unread: cards.filter(c => !c.read).length, stopsWithoutMessage: 0 }
}

let ws: Workspace
let towerId: string
let fsApi: { readdir: ReturnType<typeof vi.fn>; stat: ReturnType<typeof vi.fn> }
let cardsApi: Record<'list' | 'markRead' | 'pin' | 'clear' | 'setPanelTower' | 'onChanged', ReturnType<typeof vi.fn>>

beforeAll(async () => {
  vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} })
  await i18n.changeLanguage('en')
})

beforeEach(() => {
  fsApi = {
    readdir: vi.fn(async (dir: string) => LISTINGS[dir] ?? []),
    stat: vi.fn(async (p: string) => (exists(p) ? { mtimeMs: 1, size: 1 } : null)),
  }
  cardsApi = {
    list: vi.fn(async () => ({ ok: true, entries: [] })),
    markRead: vi.fn(async () => ({ ok: true, changed: 1 })),
    pin: vi.fn(async () => ({ ok: true, changed: 1 })),
    clear: vi.fn(async () => ({ ok: true, changed: 1 })),
    setPanelTower: vi.fn(async () => ({ ok: true, changed: 1 })),
    onChanged: vi.fn(() => () => {}),
  }
  ;(window as unknown as { electronAPI: unknown }).electronAPI = {
    fs: { ...fsApi, readFile: vi.fn(async () => ({ error: 'x' })), watch: vi.fn(async () => true), unwatch: vi.fn(async () => true), resetWatch: vi.fn(async () => true), onChanged: vi.fn(() => () => {}) },
    debug: { log: vi.fn() },
    pty: { onNotifyHoldChanged: vi.fn(() => () => {}), notifyHoldList: vi.fn(async () => []), onOutput: vi.fn(() => () => {}) },
    claude: { onMessage: vi.fn(() => () => {}), onStream: vi.fn(() => () => {}) },
    agent: { getDefinition: vi.fn(async () => null) },
    ctConfig: { readSources: vi.fn(async () => ({ global: { status: 'missing' }, defaults: { status: 'missing' } })) },
    towerCards: cardsApi,
  }
  localStorage.removeItem(INBOX_FOLDED_STORAGE_KEY)
  ws = workspaceStore.addWorkspace('T1110', WS_DIR)
  const terminal = workspaceStore.addTerminal(ws.id, 'claude-cli')
  workspaceStore.setAutoTitle(terminal.id, 'Tower')
  applyTowerContract({ id: terminal.id, role: 'tower', towerContract: 2 })
  towerId = terminal.id
})

afterEach(() => {
  cleanup()
  act(() => {
    workspaceStore.removeWorkspace(ws.id)
    resetTowerContractStore()
    resetTowerCardsStore()
    resetPanelTowerStore()
    resetNotifyHoldStore()
    resetInboxStore()
  })
  resetDirWatches()
  delete (window as unknown as { electronAPI?: unknown }).electronAPI
})

afterAll(async () => {
  vi.unstubAllGlobals()
  await i18n.changeLanguage('en')
})

function renderWith(cards: TowerCard[]) {
  act(() => {
    setInboxFiles(WS_DIR, files())
    applyTowerCardsEntries([entry(towerId, cards)])
  })
  render(
    <>
      <span data-testid="tab">Inbox<InboxTabBadge workspaceId={ws.id} workspaceFolderPath={WS_DIR} /></span>
      <InboxPanel workspaceId={ws.id} workspaceFolderPath={WS_DIR} />
    </>,
  )
}

const section = () => document.querySelector('[data-inbox-section="messages"]') as HTMLElement
const cardEl = (id: string) => document.querySelector(`[data-tower-card="${id}"]`) as HTMLElement | null
const cardIds = () => Array.from(document.querySelectorAll('[data-tower-card]')).map(el => el.getAttribute('data-tower-card'))
const toggleOf = (id: string) => cardEl(id)!.querySelector('.tower-card-toggle') as HTMLButtonElement
const badgeOf = (id: string) => cardEl(id)?.querySelector('[data-tower-card-attachments]')?.getAttribute('data-tower-card-attachments') ?? null
const filterPill = () => document.querySelector('[data-tower-cards-only-files]') as HTMLButtonElement | null
const tabBadge = () => document.querySelector('[data-inbox-badge]')?.getAttribute('data-inbox-badge') ?? null
const statted = () => fsApi.stat.mock.calls.map(call => String(call[0]))

describe('📎 N on a card', () => {
  it('counts found files inside the workspace, outside _ct-workorders/; outside the toggle button', async () => {
    const withFiles = card(towerId, [
      '**完成**：報告 [報告](docs/sample/report.md)、`out/table.xlsx`',
      'T0901、D370、notes.md、docs/sample/missing.md、https://example.test/a/b.md、/elsewhere/c.md',
      '再提一次 docs/sample/report.md',
    ].join('\n'))
    const onlyCt = card(towerId, 'T0901 完成，見 _ct-workorders/notes.md 與 D370')
    const none = card(towerId, '沒有檔案')
    renderWith([withFiles, onlyCt, none])
    await waitFor(() => expect(badgeOf(withFiles.id)).toBe('2'))
    expect(badgeOf(onlyCt.id)).toBeNull()
    expect(badgeOf(none.id)).toBeNull()
    const badge = cardEl(withFiles.id)!.querySelector('[data-tower-card-attachments]')!
    expect(badge.textContent).toBe('📎 2')
    expect(badge.getAttribute('title')).toBe('docs/sample/report.md\nout/table.xlsx')
    expect(toggleOf(withFiles.id).contains(badge)).toBe(false)
    // CT ids were never looked up for 📎 (no highlighted line shows them)
    expect(fsApi.readdir).not.toHaveBeenCalled()
    expect(statted().some(p => p.endsWith('_decision-log.md'))).toBe(false)
    // nothing outside the workspace was checked
    expect(statted().every(p => p.startsWith(`${WS_DIR}/`))).toBe(true)
  })

  it('the collapsed preview has no Markdown syntax and no element inside the button', async () => {
    const c = card(towerId, '**完成**：報告 [報告](docs/sample/report.md)')
    renderWith([c])
    await waitFor(() => expect(badgeOf(c.id)).toBe('1'))
    const toggle = toggleOf(c.id)
    expect(toggle.querySelector('.tower-card-preview')?.textContent).toBe('完成：報告 報告')
    expect(toggle.querySelectorAll('button, a, [data-inbox-file-ref]').length).toBe(0)
  })
})

describe('「📎 僅含檔案」', () => {
  it('shows only the cards with files and their chips; off again → all; unread counts unchanged', async () => {
    const a = card(towerId, '報告 docs/sample/a.md、docs/sample/b.md、out/c.xlsx、out/d.pdf、out/e.docx')
    const plain = card(towerId, '沒有檔案')
    const b = card(towerId, '表格 out/only.xlsx', { read: true })
    renderWith([a, plain, b])
    const unreadLabel = i18n.t('inbox.cards.unread', { count: 2 })
    expect(section().textContent).toContain(unreadLabel)
    expect(tabBadge()).toBeNull()
    await waitFor(() => expect(filterPill()?.textContent).toBe(i18n.t('inbox.cards.onlyFiles', { count: 2 })))
    expect(filterPill()!.getAttribute('aria-pressed')).toBe('false')
    expect(document.querySelectorAll('[data-tower-card-chips]').length).toBe(0)

    fireEvent.click(filterPill()!)
    expect(filterPill()!.getAttribute('aria-pressed')).toBe('true')
    expect(cardIds()).toEqual([b.id, a.id])
    expect(cardIds()).toHaveLength(2)
    // 🔴 a view filter only: the section still counts every card, the tab title has no number
    expect(section().textContent).toContain(unreadLabel)
    expect(tabBadge()).toBeNull()
    expect(cardsApi.markRead).not.toHaveBeenCalled()

    const chipsA = cardEl(a.id)!.querySelector('[data-tower-card-chips]')!
    expect(Array.from(chipsA.querySelectorAll('.inbox-file-chip')).map(chip => [chip.textContent, chip.getAttribute('data-inbox-file-ref')])).toEqual([
      ['a.md', 'docs/sample/a.md'],
      ['b.md', 'docs/sample/b.md'],
      ['c.xlsx', 'out/c.xlsx'],
    ])
    expect(chipsA.querySelector('.inbox-muted-inline')?.textContent).toBe('+2')
    expect(toggleOf(a.id).contains(chipsA)).toBe(false)

    fireEvent.click(filterPill()!)
    expect(cardIds()).toContain(plain.id)
    expect(cardIds()).toHaveLength(3)
    expect(document.querySelectorAll('[data-tower-card-chips]').length).toBe(0)
  })

  it('a chip opens the file in the「檔案」tab; the card stays collapsed, unread, not pinned', async () => {
    const a = card(towerId, '報告 docs/sample/a.md')
    renderWith([a])
    await waitFor(() => expect(filterPill()).not.toBeNull())
    fireEvent.click(filterPill()!)
    const chip = cardEl(a.id)!.querySelector('.inbox-file-chip')!
    const seen: Array<[string, unknown]> = []
    const onTab = (e: Event) => seen.push(['workspace-switch-tab', (e as CustomEvent).detail])
    const onReveal = (e: Event) => seen.push(['file-tree-reveal', (e as CustomEvent).detail])
    window.addEventListener('workspace-switch-tab', onTab)
    window.addEventListener('file-tree-reveal', onReveal)
    fireEvent.click(chip)
    window.removeEventListener('workspace-switch-tab', onTab)
    window.removeEventListener('file-tree-reveal', onReveal)
    expect(seen).toEqual([
      ['workspace-switch-tab', { tab: 'files' }],
      ['file-tree-reveal', { path: `${WS_DIR}/docs/sample/a.md` }],
    ])
    expect(toggleOf(a.id).getAttribute('aria-expanded')).toBe('false')
    expect(cardsApi.markRead).not.toHaveBeenCalled()
    expect(cardsApi.pin).not.toHaveBeenCalled()
  })

  it('no card with files → no filter button', async () => {
    renderWith([card(towerId, 'T0901 完成，見 D370')])
    await Promise.resolve()
    expect(filterPill()).toBeNull()
  })
})

describe('🔴 the reference cap: shown links first', () => {
  // 4 cards, each a highlighted line with 10 distinct paths (= 40 shown references) and a plain line with
  // 5 more paths in the head (📎 candidates only), plus one card whose only path is in a plain line.
  const PER_CARD = INBOX_FILE_REF_MAX / 4
  function highlightCard(n: number) {
    const shownPaths = Array.from({ length: PER_CARD }, (_, i) => `docs/c${n}/s${i}.md`)
    const extraPaths = Array.from({ length: 5 }, (_, i) => `docs/c${n}/x${i}.md`)
    return {
      shownPaths,
      card: card(towerId, [`第 ${n} 張`, `⏸ 待你決定：U-${n} 看 ${shownPaths.join('、')}`, `另附 ${extraPaths.join('、')}`].join('\n')),
    }
  }

  it('every highlighted line keeps all its links; a 📎 candidate past the cap is neither checked nor counted', async () => {
    const cards = [1, 2, 3, 4].map(highlightCard)
    const extra = card(towerId, '附件 docs/extra/attach.md')
    renderWith([...cards.map(c => c.card), extra])
    for (const { card: c, shownPaths } of cards) {
      await waitFor(() => {
        const line = cardEl(c.id)!.querySelector('[data-tower-card-highlight="true"]')!
        expect(Array.from(line.querySelectorAll('[data-inbox-file-ref]')).map(a => a.getAttribute('data-inbox-file-ref'))).toEqual(shownPaths)
      })
    }
    expect(statted()).toHaveLength(INBOX_FILE_REF_MAX)
    expect(statted().some(p => p.includes('/x') || p.includes('attach.md'))).toBe(false)
    // 📎 counts only what was found: the highlighted paths (the head's other paths were past the cap)
    for (const { card: c } of cards) expect(badgeOf(c.id)).toBe(String(PER_CARD))
    expect(badgeOf(extra.id)).toBeNull()
  })

  it('below the cap the 📎 candidates are checked after the shown ones and counted', async () => {
    const cards = [1, 2, 3].map(highlightCard)
    const extra = card(towerId, '附件 docs/extra/attach.md')
    renderWith([...cards.map(c => c.card), extra])
    await waitFor(() => expect(badgeOf(extra.id)).toBe('1'))
    const order = statted()
    const lastShown = Math.max(...cards.flatMap(c => c.shownPaths).map(p => order.indexOf(`${WS_DIR}/${p}`)))
    // every shown reference was checked, and before any 📎-only candidate
    expect(lastShown).toBeGreaterThanOrEqual(0)
    expect(order.findIndex(p => p.includes('/x') || p.includes('attach.md'))).toBeGreaterThan(lastShown)
    expect(order).toHaveLength(INBOX_FILE_REF_MAX)
    // newest first: 30 shown + 10 candidates fill the cap — attach.md, the 3rd card's 5 extras, 4 of the 2nd's
    expect(badgeOf(cards[2].card.id)).toBe(String(PER_CARD + 5))
    expect(badgeOf(cards[1].card.id)).toBe(String(PER_CARD + 4))
    expect(badgeOf(cards[0].card.id)).toBe(String(PER_CARD))
  })
})

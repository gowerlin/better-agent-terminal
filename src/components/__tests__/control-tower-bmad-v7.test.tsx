/**
 * T1181: the Epics (「史詩」) and Workflow (「工作流程」) tabs on a BMad v7.3.0 ticket tree. The summary bar
 * counts the same `loadBmadProject` result the lists show; `built` reads「awaiting acceptance」, not done.
 * Fixtures are made up (keys follow the upstream ticket-tree templates).
 */
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import i18n from '../../i18n'
import en from '../../locales/en.json'
import { ControlTowerPanel } from '../ControlTowerPanel'

const WS = '/ws'
const CT = `${WS}/_ct-workorders`
const OUT = `${WS}/_bmad-output`
const SHOP = `${OUT}/initiative-shop`
const CART = `${SHOP}/tickets/epic-cart`

const workOrder = (id: string, status: string) =>
  `---\nschema_version: 1\nschema_kind: workorder\nid: ${id}\ntitle: "${id} title"\nstatus: ${status}\n---\n\n# ${id}\n`

function setup(files: Record<string, string>) {
  const fs = {
    readdir: vi.fn(async (dir: string) => {
      const prefix = `${dir}/`
      const seen = new Map<string, boolean>()
      for (const p of Object.keys(files)) {
        if (!p.startsWith(prefix)) continue
        const rest = p.slice(prefix.length)
        const slash = rest.indexOf('/')
        const name = slash === -1 ? rest : rest.slice(0, slash)
        seen.set(name, (seen.get(name) ?? false) || slash !== -1)
      }
      return [...seen].map(([name, isDirectory]) => ({ name, path: `${prefix}${name}`, isDirectory }))
    }),
    readFile: vi.fn(async (path: string) => (path in files ? { content: files[path] } : { error: 'Failed to read file' })),
    stat: vi.fn(async (path: string) => (path in files ? { mtimeMs: 0, size: 1 } : null)),
    watch: vi.fn(async () => true),
    unwatch: vi.fn(async () => true),
    resetWatch: vi.fn(async () => true),
    onChanged: vi.fn(() => () => {}),
  }
  ;(window as unknown as { electronAPI: unknown }).electronAPI = {
    fs,
    debug: { log: vi.fn() },
    ctConfig: { readSources: vi.fn(async () => ({ global: { status: 'missing' }, defaults: { status: 'missing' } })) },
  }
  render(<ControlTowerPanel isVisible={true} workspaceFolderPath={WS} />)
  return fs
}

async function flush() {
  for (let i = 0; i < 16; i++) {
    await act(async () => { await new Promise(resolve => setTimeout(resolve, 0)) })
  }
}

const counts = () =>
  Object.fromEntries(Array.from(document.querySelectorAll('.ct-summary [data-bmad-count]')).map(el => [el.getAttribute('data-bmad-count'), el.textContent]))

const v7Project: Record<string, string> = {
  [`${CT}/T0001-a.md`]: workOrder('T0001', 'DONE'),
  [`${WS}/.claude/skills/bmod-method/bmod.toml`]: '[bmod]\nversion = "7.3.0"\n',
  [`${WS}/_bmad/config.toml`]: '[core]\noutput_folder = "{project-root}/_bmad-output"\n',
  [`${WS}/_bmad/custom/config.user.toml`]: '[core]\nactive_initiative = "initiative-shop"\n',
  [`${SHOP}/initiative-shop.md`]: '---\ntype: initiative\ntitle: Shop\n---\n',
  [`${SHOP}/tickets/tickets.toml`]: '[[epic]]\nid = 1\nslug = "epic-cart"\ntitle = "Cart"\n',
  [`${CART}/epic-cart.md`]: '---\ntype: epic\ntitle: Cart\nstatus: in-progress\n---\n',
  [`${CART}/tickets/tickets.toml`]: [
    '[[entry]]', 'id = 1', 'type = "story"', 'title = "Add item"',
    '[[entry]]', 'id = 2', 'type = "story"', 'title = "Remove item"',
    '[[entry]]', 'id = 3', 'type = "bug"', 'title = "Price rounding"',
    '[[entry]]', 'id = 4', 'type = "story"', 'title = "Wishlist"',
  ].join('\n'),
  [`${CART}/tickets/story-add-item.md`]: '---\ntype: story\nid: 1\ntitle: Add item\n---\n',
  [`${CART}/tickets/story-add-item-result.md`]: '---\nticket: "1"\nstatus: built\n---\n',
  [`${CART}/tickets/story-remove-item.md`]: '---\ntype: story\nid: 2\ntitle: Remove item\n---\n',
  [`${CART}/tickets/story-remove-item-result.md`]: '---\nticket: 2\nstatus: done\n---\n',
  [`${CART}/tickets/bug-price-rounding-result.md`]: '---\nticket: 3\nstatus: blocked\nblocked_reason: tax table missing\n---\n',
  [`${CART}/tickets/story-wishlist-result.md`]: '---\nticket: 4\nstatus: dropped\n---\n',
  [`${OUT}/epic-onboarding/epic-onboarding.md`]: '---\ntype: epic\ntitle: Onboarding\n---\n',
  [`${OUT}/epic-onboarding/tickets/tickets.toml`]: '[[entry]]\nid = 1\ntype = "story"\ntitle = "Welcome page"\n',
  [`${OUT}/backlog/bug-typo.md`]: '---\ntype: bug\ntitle: Typo\n---\n',
}

beforeAll(async () => {
  await i18n.changeLanguage('en')
})

afterEach(() => {
  cleanup()
  delete (window as unknown as { electronAPI?: unknown }).electronAPI
})

describe('Control Tower Epics / Workflow tabs on a v7 ticket tree (T1181)', () => {
  it('Epics: epic rows grouped by initiative (current first), counts = list, built = awaiting acceptance', async () => {
    setup(v7Project)
    await flush()
    fireEvent.click(screen.getByText(en.controlTower.tab.epics))
    await flush()

    const cards = Array.from(document.querySelectorAll('[data-bmad-epic]')).map(c => c.getAttribute('data-bmad-epic'))
    expect(cards).toEqual(['v7:initiative-shop/tickets/epic-cart', 'v7:epic-onboarding'])
    const groups = Array.from(document.querySelectorAll('[data-bmad-group]'))
    expect(groups.map(g => [g.getAttribute('data-bmad-group'), g.hasAttribute('data-bmad-current')])).toEqual([['initiative-shop', true], ['', false]])
    expect(groups[0].textContent).toContain('Shop')
    expect(groups[0].textContent).toContain(en.controlTower.epics.currentGroup)
    expect(groups[1].textContent).toContain(en.controlTower.epics.standaloneEpics)
    expect(screen.queryByText(en.controlTower.epics.emptyV7)).toBeNull()

    expect(counts()).toEqual({
      epics: `2 ${en.controlTower.epics.epicCount}`,
      stories: `5 ${en.controlTower.epics.ticketCount}`,
      done: `1 ${en.controlTower.epics.doneCount}`,
      built: `1 ${en.controlTower.epics.builtCount}`,
      dropped: `1 ${en.controlTower.epics.droppedCount}`,
    })
    expect(document.querySelector('.ct-summary [data-bmad-detection]')?.textContent).toBe('BMad 7.3.0 · v7 ticket tree')

    // 1 done of 3 open tickets: the dropped one is on neither side
    expect(document.querySelector('[data-bmad-epic="v7:initiative-shop/tickets/epic-cart"] .ct-epic-story-count')?.textContent).toBe('1/3')
    fireEvent.click(screen.getByText('Cart'))
    // one open-file button per ticket row (the narrow sidebar keeps the title visible)
    expect(document.querySelectorAll('[data-bmad-v7-state] .ct-view-file-btn')).toHaveLength(4)
    const rows = Array.from(document.querySelectorAll('[data-bmad-v7-state]'))
    expect(rows.map(r => [r.getAttribute('data-bmad-v7-state'), r.getAttribute('data-bmad-status')])).toEqual([
      ['review', 'BUILT'], ['done', 'DONE'], ['in-progress', 'BLOCKED'], ['dropped', 'DROPPED'],
    ])
    expect(rows[0].textContent).toContain(en.controlTower.bmad.status.built)
    expect(rows[0].textContent).not.toContain('Done')
    expect(rows[2].textContent).toContain('[bug] Price rounding')
    expect(rows[2].querySelector('.ct-status-badge')?.getAttribute('title')).toBe('blocked — tax table missing')
    expect(rows[3].textContent).toContain(en.controlTower.bmad.status.dropped)
  })

  it('Workflow: board groups by state, backlog/ apart, counts = rows', async () => {
    setup(v7Project)
    await flush()
    fireEvent.click(screen.getByText(en.controlTower.tab.workflow))
    await flush()
    expect(screen.queryByText(en.controlTower.workflow.empty)).toBeNull()
    const phases = Array.from(document.querySelectorAll('[data-bmad-phase]')).map(p => p.getAttribute('data-bmad-phase'))
    expect(phases).toEqual(['planned', 'backlog', 'in-progress', 'review', 'done', 'dropped', 'backlog-folder'])
    expect(screen.getByText(en.controlTower.workflow.v7State.review)).toBeTruthy()
    expect(screen.getByText(en.controlTower.workflow.v7BacklogFolder)).toBeTruthy()
    // 5 ticket-tree rows + 1 backlog/ ticket; no phase count on a board
    expect(counts()).toEqual({
      items: `6 ${en.controlTower.workflow.itemCount}`,
      done: `1 ${en.controlTower.epics.doneCount}`,
      built: `1 ${en.controlTower.epics.builtCount}`,
      blocked: `1 ${en.controlTower.workflow.blockedCount}`,
      dropped: `1 ${en.controlTower.epics.droppedCount}`,
    })
    expect(document.querySelector('.ct-workflow-progress-label')?.textContent).toBe(i18n.t('controlTower.workflow.v7Overview', { items: 6, done: 1 }))

    fireEvent.click(screen.getByText(en.controlTower.workflow.v7State.review))
    const badge = document.querySelector('[data-bmad-phase="review"] [data-bmad-status]')
    expect(badge?.getAttribute('data-bmad-status')).toBe('BUILT')
    expect(badge?.textContent).toBe(en.controlTower.bmad.status.built)
  })

  it('migrating with a ticket tree: lists the tree and keeps the migration notice; a missing active_initiative is noted', async () => {
    setup({
      ...v7Project,
      [`${WS}/_bmad/_config/manifest.yaml`]: 'installation:\n  version: 6.12.4\n',
      [`${WS}/_bmad/custom/config.user.toml`]: '[core]\nactive_initiative = "initiative-gone"\n',
    })
    await flush()
    fireEvent.click(screen.getByText(en.controlTower.tab.epics))
    await flush()
    expect(document.querySelectorAll('[data-bmad-epic]')).toHaveLength(2)
    expect(document.querySelector('[data-bmad-note="migrating"]')?.textContent).toBe(en.controlTower.epics.emptyMigrating)
    expect(document.querySelector('[data-bmad-note="active-missing"]')?.textContent).toBe(i18n.t('controlTower.bmad.v7ActiveMissing', { path: 'initiative-gone' }))
    expect(document.querySelectorAll('[data-bmad-current]')).toHaveLength(0)
    fireEvent.click(screen.getByText(en.controlTower.tab.workflow))
    await flush()
    expect(document.querySelector('[data-bmad-note="migrating"]')).toBeTruthy()
  })

  it('v7 without tickets: the Sofia empty state names no retired v6 command', async () => {
    setup({
      [`${CT}/T0001-a.md`]: workOrder('T0001', 'DONE'),
      [`${WS}/.claude/skills/bmod-method/bmod.toml`]: '[bmod]\nversion = "7.3.0"\n',
      [`${SHOP}/initiative-shop.md`]: '---\ntype: initiative\ntitle: Shop\n---\n',
    })
    await flush()
    fireEvent.click(screen.getByText(en.controlTower.tab.epics))
    await flush()
    const text = i18n.t('controlTower.epics.emptyV7', { version: '7.3.0' })
    expect(screen.getByText(text)).toBeTruthy()
    expect(text).toContain('bmad-agent-po')
    for (const retired of ['bmad-create-epics-and-stories', 'bmad-sprint-planning', 'bmad-spec']) expect(text).not.toContain(retired)
    expect(counts()).toEqual({ epics: `0 ${en.controlTower.epics.epicCount}` })
    fireEvent.click(screen.getByText(en.controlTower.tab.workflow))
    await flush()
    expect(screen.getByText(i18n.t('controlTower.workflow.emptyV7', { version: '7.3.0' }))).toBeTruthy()
    expect(counts()).toEqual({ phases: `0/0 ${en.controlTower.workflow.phasesComplete}`, items: `0 ${en.controlTower.workflow.itemCount}` })
  })
})

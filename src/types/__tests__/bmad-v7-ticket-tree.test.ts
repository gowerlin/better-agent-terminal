/**
 * T1181: BMad v7.3.0 ticket-tree lists for the Control Tower Epics / Workflow tabs.
 * Rules: upstream BMAD-METHOD v7.3.0 `docs/reference/ticket-tree.md` and `tickets.py` (`load_folder` /
 * `join_plans`), via BMad-Guide T0699 B-1 / B-4. Fixtures are made up; keys follow the upstream templates.
 */
import { describe, expect, it } from 'vitest'
import {
  type BmadReader,
  V7_MAX_CONTAINER_DEPTH,
  V7_MAX_FILES,
  V7_MAX_FOLDERS,
  bmadEmptyHint,
  loadBmadProject,
  parseBmadToml,
  parseBmadTomlTables,
} from '../../lib/bmad-project'
import { summarizeEpics } from '../bmad-epic'
import { isWorkflowEmpty, summarizeWorkflow } from '../bmad-workflow'

const WS = 'C:/work/demo-shop'
const OUT = `${WS}/_bmad-output`
const SHOP = `${OUT}/initiative-shop`
const CART = `${SHOP}/tickets/epic-cart`

type Files = Record<string, string>

function memReader(files: Files): BmadReader & { reads: string[]; lists: string[] } {
  const reads: string[] = []
  const lists: string[] = []
  return {
    reads,
    lists,
    async readText(path) {
      reads.push(path)
      return path in files ? { kind: 'loaded', content: files[path] } : { kind: 'missing' }
    },
    async listDir(path) {
      lists.push(path)
      const prefix = `${path}/`
      const seen = new Map<string, boolean>()
      for (const p of Object.keys(files)) {
        if (!p.startsWith(prefix)) continue
        const rest = p.slice(prefix.length)
        const slash = rest.indexOf('/')
        const name = slash === -1 ? rest : rest.slice(0, slash)
        seen.set(name, (seen.get(name) ?? false) || slash !== -1)
      }
      return [...seen].map(([name, isDirectory]) => ({ name, isDirectory }))
    },
  }
}

const fm = (fields: Record<string, string | number>, body = '') =>
  `---\n${Object.entries(fields).map(([k, v]) => `${k}: ${v}`).join('\n')}\n---\n${body}`

const V7_INSTALL: Files = {
  [`${WS}/.claude/skills/bmod-method/bmod.toml`]: '[bmod]\nversion = "7.3.0"\n',
  [`${WS}/_bmad/config.toml`]: '[core]\nproject_name = "demo-shop"\noutput_folder = "{project-root}/_bmad-output"\n',
  [`${WS}/_bmad/method/scripts/tickets.py`]: '# stub\n',
}

/** One initiative (current) with three epics, a standalone epic, a program, backlog/ and unticketed work */
function v7Project(active: string | null = 'initiative-shop'): Files {
  return {
    ...V7_INSTALL,
    ...(active !== null ? { [`${WS}/_bmad/custom/config.user.toml`]: `[core]\nactive_initiative = "${active}"\n` } : {}),
    [`${SHOP}/initiative-shop.md`]: fm({ type: 'initiative', title: 'Shop' }, '\n# Shop\n'),
    [`${SHOP}/initiative-shop-result.md`]: fm({ title: 'Shop', ticket: '""', status: 'in-progress' }),
    [`${SHOP}/tickets/tickets.toml`]: [
      'next_id = 3',
      '[[epic]]', 'id = 1', 'slug = "epic-cart"', 'title = "Cart"', 'covers = ["CAP-01"]',
      '[[epic]]', 'id = 2', 'slug = "epic-search"', 'title = "Search"', 'after = [{ epic = 1, needs = "cart ids" }]',
    ].join('\n'),
    [`${CART}/epic-cart.md`]: fm({ type: 'epic', title: '"Cart: people fill a cart"', parent: 'initiative-shop' }),
    [`${CART}/tickets/tickets.toml`]: [
      'next_id = 8',
      '[[entry]]', 'id = 1', 'type = "story"', 'title = "Add item"',
      'description = """', 'Lines in a multi-line string are not keys:', 'title = "not a key"', '"""',
      '[[entry]]', 'id = 2', 'type = "story"', 'title = "Remove item"',
      '[[entry]]', 'id = 3', 'type = "bug"', 'title = "Price rounding"  # P2',
      '[[entry]]', 'id = 4', 'type = "spike"', 'title = "Payment API"',
      '[[entry]]', 'id = 5', 'type = "story"', 'title = "Wishlist"',
      '[[entry]]', 'id = 6', 'type = "story"', 'title = "Gift wrap"',
      '[[entry]]', 'id = 7', 'type = "story"', 'title = "Bare entry"', 'refine = true',
    ].join('\n'),
    // leaf + result (`built`: awaiting acceptance, not done)
    [`${CART}/tickets/story-add-item.md`]: fm({ type: 'story', id: 1, title: '"Add item"', refined: 'true' }),
    [`${CART}/tickets/story-add-item-result.md`]: fm({ title: '"Add item"', ticket: '"1"', status: 'built', review: 'low' }),
    // leaf + legacy plan
    [`${CART}/tickets/story-remove-item.md`]: fm({ type: 'story', id: 2, title: '"Remove item"' }),
    [`${CART}/tickets/story-remove-item-plan.md`]: fm({ ticket: 2, status: 'done' }),
    // leaf + result with the id in its name (name collision)
    [`${CART}/tickets/bug-price-rounding.md`]: fm({ type: 'bug', id: 3, title: '"Price rounding"', severity: 'P2' }),
    [`${CART}/tickets/bug-price-rounding-3-result.md`]: fm({ ticket: 3, status: 'blocked', blocked_reason: '"tax table missing"' }),
    // leaf, no result yet → backlog
    [`${CART}/tickets/spike-payment-api.md`]: fm({ type: 'spike', id: 4, title: '"Payment API"', hitl: 'true' }),
    // result without a leaf file
    [`${CART}/tickets/story-wishlist-result.md`]: fm({ ticket: 5, status: 'dropped' }),
    // leaf + result in progress
    [`${CART}/tickets/story-gift-wrap.md`]: fm({ type: 'story', id: 6, title: '"Gift wrap"' }),
    [`${CART}/tickets/story-gift-wrap-result.md`]: fm({ ticket: 6, status: 'in-progress', baseline_revision: '"abc123"' }),
    // a result file that names no ticket: skipped, counted as a problem
    [`${CART}/tickets/story-gone-result.md`]: fm({ ticket: 99, status: 'done' }),
    [`${SHOP}/tickets/epic-search/epic-search.md`]: fm({ type: 'epic', title: 'Search', status: 'in-progress' }),
    [`${SHOP}/tickets/epic-search/tickets/tickets.toml`]: '[[entry]]\nid = 1\ntype = "story"\ntitle = "Search box"\n',
    [`${SHOP}/tickets/epic-search/tickets/story-search-box.md`]: fm({ type: 'story', id: 1, title: '"Search box"' }),
    [`${SHOP}/tickets/epic-search/tickets/story-search-box-result.md`]: fm({ ticket: 1, status: 'done' }),
    // not listed in [[epic]]: after the listed ones
    [`${SHOP}/tickets/epic-zeta/epic-zeta.md`]: fm({ type: 'epic', title: 'Zeta', status: 'dropped' }),
    // work outside the ticket tree, in the initiative folder
    [`${SHOP}/spec-quick-fix.md`]: fm({ title: '"Quick fix"' }, '\n## Intent & Invariants\n'),
    [`${SHOP}/spec-quick-fix-result.md`]: fm({ title: '"Quick fix"', ticket: '""', source: `"${SHOP}/spec-quick-fix.md"`, status: 'built' }),
    [`${SHOP}/hotfix-result.md`]: fm({ title: '"Hotfix from an issue"', ticket: '""', source: '"https://example.invalid/issues/1"', status: 'in-review' }),
    // standalone top-level epic
    [`${OUT}/epic-onboarding/epic-onboarding.md`]: fm({ type: 'epic', title: 'Onboarding' }),
    [`${OUT}/epic-onboarding/tickets/tickets.toml`]: '[[entry]]\nid = 1\ntype = "story"\ntitle = "Welcome page"\n',
    [`${OUT}/epic-onboarding/tickets/story-welcome-page.md`]: fm({ type: 'story', id: 1, title: '"Welcome page"' }),
    // program → initiative → epic
    [`${OUT}/program-growth/program-growth.md`]: fm({ type: 'program', title: 'Growth' }),
    [`${OUT}/program-growth/tickets/tickets.toml`]: '[[initiative]]\nid = 1\nslug = "initiative-ads"\ntitle = "Ads"\n',
    [`${OUT}/program-growth/tickets/initiative-ads/initiative-ads.md`]: fm({ type: 'initiative', title: 'Ads' }),
    [`${OUT}/program-growth/tickets/initiative-ads/tickets/tickets.toml`]: '[[epic]]\nid = 1\nslug = "epic-campaigns"\ntitle = "Campaigns"\n',
    [`${OUT}/program-growth/tickets/initiative-ads/tickets/epic-campaigns/epic-campaigns.md`]: fm({ type: 'epic', title: 'Campaigns' }),
    [`${OUT}/program-growth/tickets/initiative-ads/tickets/epic-campaigns/tickets/tickets.toml`]: '[[entry]]\nid = 1\ntype = "story"\ntitle = "Campaign list"\n',
    // backlog/: a standalone ticket and its result (joined by the leaf file stem)
    [`${OUT}/backlog/bug-typo.md`]: fm({ type: 'bug', title: '"Typo on the home page"', severity: 'P3' }),
    [`${OUT}/backlog/bug-typo-result.md`]: fm({ ticket: 'bug-typo', status: 'in-progress' }),
  }
}

describe('parseBmadTomlTables (T1181 tickets.toml subset)', () => {
  it('reads [[epic]] / [[entry]] tables in order, skipping arrays, inline tables and multi-line strings', () => {
    const tables = parseBmadTomlTables([
      'next_id = 4  # counter',
      '[[epic]]', 'id = 1', 'slug = "epic-a"', "title = 'A # not a comment'", 'covers = ["CAP-01"]',
      'after = [{ epic = 2, needs = "x" }]',
      '[[epic]]', 'id = 2', 'slug = "epic-b"', 'hitl = true',
      'description = """', 'slug = "inside a string"', '"""',
      'title = "B"',
      '[other]', 'id = 9',
    ].join('\r\n'))
    expect(tables).toEqual({
      epic: [
        { id: 1, slug: 'epic-a', title: 'A # not a comment' },
        { id: 2, slug: 'epic-b', hitl: true, title: 'B' },
      ],
    })
  })

  it('leaves parseBmadToml unchanged (arrays of tables still skipped)', () => {
    expect(parseBmadToml('[core]\nactive_initiative = "initiative-shop"\n[[entry]]\nid = 1\n')).toEqual({ core: { active_initiative: 'initiative-shop' } })
  })
})

describe('loadBmadProject — v7.3.0 ticket tree', () => {
  it('lists epic containers by [[epic]] order, tickets from [[entry]] + leaf files, status from result files', async () => {
    const project = await loadBmadProject(memReader(v7Project()), WS)
    expect(project.detection).toMatchObject({ flows: ['v7'], version: '7.3.0', migrating: false })
    expect(project.detection.v7).toEqual({ activeInitiative: 'initiative-shop', activeFound: true, truncated: [], problems: 1 })

    expect(project.epics.map(e => [e.key, e.badge, e.title, e.status, e.group?.key, e.group?.current])).toEqual([
      // the active initiative's group first, [[epic]] order, then the unlisted epic
      ['v7:initiative-shop/tickets/epic-cart', 'E1', 'Cart: people fill a cart', 'NOT_STARTED', 'initiative-shop', true],
      ['v7:initiative-shop/tickets/epic-search', 'E2', 'Search', 'IN_PROGRESS', 'initiative-shop', true],
      ['v7:initiative-shop/tickets/epic-zeta', 'E', 'Zeta', 'DROPPED', 'initiative-shop', true],
      ['v7:epic-onboarding', 'E', 'Onboarding', 'NOT_STARTED', '', false],
      ['v7:program-growth/tickets/initiative-ads/tickets/epic-campaigns', 'E1', 'Campaigns', 'NOT_STARTED', 'program-growth/tickets/initiative-ads', false],
    ])
    expect(project.epics.map(e => e.id)).toEqual([1, 2, 3, 4, 5])
    expect(project.epics[0].group?.label).toBe('Shop')
    expect(project.epics[4].group?.label).toBe('Growth › Ads')
    expect(project.epics[0].path).toBe(`${CART}/epic-cart.md`)

    const cart = project.epics[0].stories
    expect(cart.map(s => [s.id, s.ticketType, s.title, s.status, s.v7State, s.rawStatus, !!s.noFile])).toEqual([
      ['1.1', 'story', 'Add item', 'BUILT', 'review', 'built', false],
      ['1.2', 'story', 'Remove item', 'DONE', 'done', 'done', false],
      ['1.3', 'bug', 'Price rounding', 'BLOCKED', 'in-progress', 'blocked', false],
      ['1.4', 'spike', 'Payment API', 'TODO', 'backlog', undefined, false],
      ['1.5', 'story', 'Wishlist', 'DROPPED', 'dropped', 'dropped', false],
      ['1.6', 'story', 'Gift wrap', 'IN_PROGRESS', 'in-progress', 'in-progress', false],
      ['1.7', 'story', 'Bare entry', 'TODO', 'planned', undefined, true],
    ])
    expect(cart[0].path).toBe(`${CART}/tickets/story-add-item.md`)
    expect(cart[0].resultPath).toBe(`${CART}/tickets/story-add-item-result.md`)
    expect(cart[1].resultPath).toBe(`${CART}/tickets/story-remove-item-plan.md`)
    expect(cart[2].resultPath).toBe(`${CART}/tickets/bug-price-rounding-3-result.md`)
    expect(cart[2].blockedReason).toBe('tax table missing')
    expect(cart[4].path).toBe(`${CART}/tickets/story-wishlist-result.md`)
    expect(cart[6].path).toBeUndefined()

    // `built` is not done; `dropped` is neither done nor open
    expect(summarizeEpics(project.epics)).toEqual({
      epicCount: 5, storyCount: 10, specCount: 0, doneCount: 2, itemCount: 10, builtCount: 1, droppedCount: 1, ticketTree: true,
    })
  })

  it('groups the Workflow tab by board state (tickets.py STATE_OF), then backlog/ and the unticketed work', async () => {
    const project = await loadBmadProject(memReader(v7Project()), WS)
    const wf = project.workflow
    expect(wf.board).toBe(true)
    expect(wf.phases.map(p => [p.name, p.artifacts.length])).toEqual([
      ['planned', 2], ['backlog', 2], ['in-progress', 2], ['review', 1], ['done', 2], ['dropped', 1],
      ['backlog-folder', 1], ['unticketed', 2],
    ])
    const by = (name: string) => wf.phases.find(p => p.name === name)!.artifacts.map(a => [a.displayName, a.itemStatus])
    expect(by('planned')).toEqual([['1.7 · Bare entry', 'TODO'], ['1.1 · Campaign list', 'TODO']])
    expect(by('in-progress')).toEqual([['1.3 · Price rounding', 'BLOCKED'], ['1.6 · Gift wrap', 'IN_PROGRESS']])
    expect(by('review')).toEqual([['1.1 · Add item', 'BUILT']])
    expect(by('backlog-folder')).toEqual([['bug-typo · Typo on the home page', 'IN_PROGRESS']])
    expect(by('unticketed')).toEqual([['Quick fix', 'BUILT'], ['Hotfix from an issue', 'REVIEW']])
    const unticketed = wf.phases.find(p => p.name === 'unticketed')!.artifacts
    expect(unticketed[0].name).toBe('spec-quick-fix.md → spec-quick-fix-result.md')
    // the initiative's own result file is not unticketed work
    expect(unticketed.map(a => a.name).some(n => n.startsWith('initiative-shop-result'))).toBe(false)
    // a row opens its result file (where the status lives), else its leaf file; a bare entry its tickets.toml
    expect(wf.phases[0].artifacts[0].path).toBe(`${CART}/tickets/tickets.toml`)
    expect(wf.phases.find(p => p.name === 'review')!.artifacts[0].path).toBe(`${CART}/tickets/story-add-item-result.md`)
    expect(wf.phases.find(p => p.name === 'backlog')!.artifacts[0].path).toBe(`${CART}/tickets/spike-payment-api.md`)

    expect(summarizeWorkflow(wf)).toEqual({
      completedPhases: 2, totalPhases: 8, itemCount: 13, doneCount: 2, builtCount: 2, blockedCount: 1, droppedCount: 1, board: true,
    })
  })

  it('counts and lists come from one result: ticket-tree rows of the Workflow tab = tickets of the Epics tab', async () => {
    for (const active of ['initiative-shop', null, 'program-growth']) {
      const project = await loadBmadProject(memReader(v7Project(active)), WS)
      const epics = summarizeEpics(project.epics)
      const treeRows = project.workflow.phases.filter(p => !['backlog-folder', 'unticketed'].includes(p.name)).flatMap(p => p.artifacts)
      expect(epics.epicCount).toBe(project.epics.length)
      expect(epics.itemCount).toBe(treeRows.length)
      expect(epics.doneCount).toBe(treeRows.filter(a => a.itemStatus === 'DONE').length)
      expect(epics.builtCount).toBe(treeRows.filter(a => a.itemStatus === 'BUILT').length)
      expect(summarizeWorkflow(project.workflow).itemCount).toBe(project.workflow.phases.flatMap(p => p.artifacts).length)
    }
  })

  it('active_initiative: a program puts its initiatives first; unset or missing lists everything in tree order', async () => {
    const program = await loadBmadProject(memReader(v7Project('program-growth')), WS)
    expect(program.epics[0].key).toBe('v7:program-growth/tickets/initiative-ads/tickets/epic-campaigns')
    expect(program.epics[0].group?.current).toBe(true)
    expect(program.epics.filter(e => e.group?.current)).toHaveLength(1)

    const epic = await loadBmadProject(memReader(v7Project('program-growth/tickets/initiative-ads/tickets/epic-campaigns')), WS)
    expect(epic.epics[0].group?.current).toBe(true)
    expect(epic.detection.v7?.activeFound).toBe(true)

    const standalone = await loadBmadProject(memReader(v7Project('epic-onboarding')), WS)
    expect(standalone.epics.map(e => [e.key, e.group?.current])[0]).toEqual(['v7:epic-onboarding', true])

    const tree = ['v7:epic-onboarding', 'v7:initiative-shop/tickets/epic-cart', 'v7:initiative-shop/tickets/epic-search',
      'v7:initiative-shop/tickets/epic-zeta', 'v7:program-growth/tickets/initiative-ads/tickets/epic-campaigns']
    const unset = await loadBmadProject(memReader(v7Project(null)), WS)
    expect(unset.epics.map(e => e.key)).toEqual(tree)
    expect(unset.epics.some(e => e.group?.current)).toBe(false)
    expect(unset.detection.v7).toMatchObject({ activeInitiative: null, activeFound: false })
    // no active initiative: the initiative folder is the output folder (no unticketed work there)
    expect(unset.workflow.phases.some(p => p.name === 'unticketed')).toBe(false)

    const missing = await loadBmadProject(memReader(v7Project('initiative-gone')), WS)
    expect(missing.epics.map(e => e.key)).toEqual(tree)
    expect(missing.detection.v7).toMatchObject({ activeInitiative: 'initiative-gone', activeFound: false })
  })

  it('an initiative with its own [[entry]] tickets (no epics) gets one row', async () => {
    const project = await loadBmadProject(memReader({
      ...V7_INSTALL,
      [`${OUT}/initiative-tiny/initiative-tiny.md`]: fm({ type: 'initiative', title: 'Tiny', status: 'in-progress' }),
      [`${OUT}/initiative-tiny/tickets/tickets.toml`]: '[[entry]]\nid = 1\ntype = "story"\ntitle = "Only story"\n',
      [`${OUT}/initiative-tiny/tickets/story-only-story.md`]: fm({ type: 'story', id: 1, title: '"Only story"', status: 'ready-for-dev' }),
    }), WS)
    expect(project.epics.map(e => [e.key, e.badge, e.direct, e.status])).toEqual([['v7:initiative-tiny#direct', 'I', true, 'IN_PROGRESS']])
    expect(project.epics[0].stories.map(s => [s.id, s.status, s.v7State, s.rawStatus])).toEqual([['1', 'TODO', 'backlog', 'ready-for-dev']])
  })

  it('an unknown result status reads as blocked (as join_plans does) and is counted as a problem', async () => {
    const files = v7Project()
    files[`${CART}/tickets/story-gift-wrap-result.md`] = fm({ ticket: 6, status: 'shipped' })
    const project = await loadBmadProject(memReader(files), WS)
    const gift = project.epics[0].stories.find(s => s.id === '1.6')!
    expect([gift.status, gift.v7State, gift.rawStatus]).toEqual(['BLOCKED', 'in-progress', 'shipped'])
    expect(project.detection.v7?.problems).toBe(2)
  })

  it('a leaf tracker_status replaces the board state (tracker stores)', async () => {
    const files = v7Project()
    files[`${CART}/tickets/spike-payment-api.md`] = fm({ type: 'spike', id: 4, title: '"Payment API"', tracker_status: 'review' })
    const project = await loadBmadProject(memReader(files), WS)
    const spike = project.epics[0].stories.find(s => s.id === '1.4')!
    expect([spike.status, spike.v7State]).toEqual(['REVIEW', 'review'])
  })

  it('no tickets at all: the v7 empty state (Sofia), both lists empty', async () => {
    const project = await loadBmadProject(memReader({
      ...V7_INSTALL,
      [`${SHOP}/initiative-shop.md`]: fm({ type: 'initiative', title: 'Shop' }),
    }), WS)
    expect(project.epics).toEqual([])
    expect(isWorkflowEmpty(project.workflow)).toBe(true)
    expect(summarizeWorkflow(project.workflow).itemCount).toBe(0)
    expect(bmadEmptyHint(project.detection)).toEqual({ kind: 'v7', version: '7.3.0' })
  })

  it('migrating (v6 manifest + v7 marker): the v7 tree wins and archive-v6/ is never read', async () => {
    const reader = memReader({
      ...v7Project(),
      [`${WS}/_bmad/_config/manifest.yaml`]: 'installation:\n  version: 6.12.4\n',
      [`${SHOP}/archive-v6/sprint-status.yaml`]: 'development_status:\n  epic-1: done\n',
      [`${SHOP}/archive-v6/epics.md`]: '## Epic 1: Old\n### Story 1.1: Old story\n',
      [`${SHOP}/archive-v6/spec-old.md`]: fm({ title: 'Old', status: 'done' }),
      [`${SHOP}/tickets/archive-v6/epic-old/epic-old.md`]: fm({ type: 'epic', title: 'Old' }),
      [`${OUT}/archive-v6/epic-ghost/epic-ghost.md`]: fm({ type: 'epic', title: 'Ghost' }),
    })
    const project = await loadBmadProject(reader, WS)
    expect(project.detection).toMatchObject({ flows: ['v7'], migrating: true })
    expect(project.epics).toHaveLength(5)
    expect(bmadEmptyHint(project.detection)).toEqual({ kind: 'migrating' })
    expect([...reader.reads, ...reader.lists].filter(p => p.includes('archive-v6'))).toEqual([])
  })

  it('stops at the file limit and says so', async () => {
    const files: Files = { ...V7_INSTALL, [`${OUT}/epic-big/epic-big.md`]: fm({ type: 'epic', title: 'Big' }) }
    for (let i = 1; i <= V7_MAX_FILES + 50; i++) files[`${OUT}/epic-big/tickets/story-s${i}.md`] = fm({ type: 'story', id: i, title: `"S${i}"` })
    const reader = memReader(files)
    const project = await loadBmadProject(reader, WS)
    expect(project.detection.v7?.truncated).toContain('files')
    const treeReads = reader.reads.filter(p => p.startsWith(`${OUT}/`))
    expect(treeReads.length).toBe(V7_MAX_FILES)
    expect(summarizeEpics(project.epics).itemCount).toBe(project.workflow.phases.flatMap(p => p.artifacts).length)
  })

  it('stops at the folder limit and at the container depth', async () => {
    const many: Files = { ...V7_INSTALL }
    for (let i = 1; i <= V7_MAX_FOLDERS + 20; i++) {
      const name = `epic-e${String(i).padStart(4, '0')}`
      many[`${OUT}/${name}/${name}.md`] = fm({ type: 'epic', title: `E${i}` })
    }
    const reader = memReader(many)
    const wide = await loadBmadProject(reader, WS)
    expect(wide.detection.v7?.truncated).toContain('folders')
    expect(wide.epics).toHaveLength(V7_MAX_FOLDERS)
    expect(reader.lists.filter(p => /\/epic-e\d+$/.test(p))).toHaveLength(V7_MAX_FOLDERS)

    expect(V7_MAX_CONTAINER_DEPTH).toBe(3)
    const deep = await loadBmadProject(memReader({
      ...V7_INSTALL,
      [`${OUT}/program-p/program-p.md`]: fm({ type: 'program', title: 'P' }),
      [`${OUT}/program-p/tickets/initiative-a/initiative-a.md`]: fm({ type: 'initiative', title: 'A' }),
      // a legacy parent initiative under the program: a fourth level, not read
      [`${OUT}/program-p/tickets/initiative-a/tickets/initiative-b/initiative-b.md`]: fm({ type: 'initiative', title: 'B' }),
      [`${OUT}/program-p/tickets/initiative-a/tickets/initiative-b/tickets/epic-x/epic-x.md`]: fm({ type: 'epic', title: 'X' }),
    }), WS)
    expect(deep.detection.v7?.truncated).toContain('depth')
    expect(deep.epics).toEqual([])
  })
})

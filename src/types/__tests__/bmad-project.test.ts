/**
 * T1178: BMad project detection and loading for the Control Tower Epics / Workflow tabs.
 * Rules: BMad-Guide T0699 「### B. 產出檔結構對照表」. Fixtures are made up (no real project text);
 * the default spec fixture follows upstream (SPEC.md and stories.yaml without `status`).
 */
import { describe, expect, it } from 'vitest'
import {
  type BmadReader,
  bmadEmptyHint,
  isSpecCapableVersion,
  loadBmadProject,
  parseBmadToml,
  parseManifestVersion,
  relativeToWorkspace,
  resolveBmadPaths,
} from '../../lib/bmad-project'
import { buildSprintStoryMap, parseEpicsFile, summarizeEpics } from '../bmad-epic'
import { buildBmadWorkflow, isWorkflowEmpty, PHASE_DEFINITIONS, summarizeWorkflow } from '../bmad-workflow'
import { getSprintYamlPaths } from '../sprint-status'

const WS = 'C:/work/demo-app'

type FileSpec = string | { error: string; size?: number }

/** In-memory reader: directories are implied by the file paths. */
function memReader(files: Record<string, FileSpec>): BmadReader & { reads: string[] } {
  const reads: string[] = []
  return {
    reads,
    async readText(path) {
      reads.push(path)
      const f = files[path]
      if (f === undefined) return { kind: 'missing' }
      return typeof f === 'string' ? { kind: 'loaded', content: f } : { kind: 'error', error: f.error, ...(f.size !== undefined ? { size: f.size } : {}) }
    },
    async listDir(path) {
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

const EPICS_MD = [
  '# Demo — Epic Breakdown',
  '## Epic List',
  '- Epic 1: Accounts',
  '## Epic 1: Accounts',
  'Sign-up and sign-in for the demo app.',
  '**FRs covered:** FR-01, FR-02',
  '### Story 1.1: Sign up',
  'As a visitor …',
  '### Story 1.2: Sign in',
  '## Epic 2: Reports',
  'Monthly report pages.',
  '### Story 2.1: Report list',
].join('\n')

const fm = (fields: Record<string, string>, body = '') =>
  `---\n${Object.entries(fields).map(([k, v]) => `${k}: ${v}`).join('\n')}\n---\n${body}`

/** v6.12 spec flow fixture (made up) */
function specFlowFiles(out = `${WS}/_bmad-output`): Record<string, FileSpec> {
  const cart = `${out}/specs/spec-shop-cart`
  const search = `${out}/specs/spec-shop-search`
  return {
    [`${WS}/_bmad/_config/manifest.yaml`]: 'installation:\n  version: 6.12.4\nmodules:\n  - name: core\n    version: 6.12.4\n',
    [`${cart}/SPEC.md`]: fm({ id: 'SPEC-shop-cart', companions: '[]', sources: '[]' }, '\n# Shop cart\n\n## Why\n…\n'),
    [`${cart}/interfaces.md`]: '# Interfaces\n',
    [`${cart}/.memlog.md`]: '- note\n',
    [`${cart}/stories.yaml`]: [
      '- id: "1"', '  title: Add items', '  description: d',
      '- id: "2"', '  title: Checkout', '  description: d',
      '- id: "3"', '  title: Coupons', '  description: d',
    ].join('\n'),
    [`${cart}/stories/2-checkout.md`]: fm({ title: "'Checkout'", status: "'done'" }),
    [`${search}/SPEC.md`]: fm({ id: 'SPEC-shop-search', companions: '[]' }, '\n# Shop search\n'),
    [`${out}/implementation-artifacts/spec-cart-api.md`]: fm({ title: "'Cart API'", type: "'feature'", status: "'done'", route: "'dispatch'" }, '')
      .replace('---\n', `---\ncontext:\n  - '{project-root}/_bmad-output/specs/spec-shop-cart/SPEC.md'\n`),
    [`${out}/implementation-artifacts/spec-hotfix-login.md`]: fm({ title: "'Hotfix login'", type: "'bugfix'", status: "'in-progress'", route: "'oneshot'" }),
    // context points only at a companion of the folder → not filed under that epic (T0699 B-1)
    [`${out}/implementation-artifacts/spec-cart-ui.md`]: fm({ title: "'Cart UI'", status: "'in-review'" })
      .replace('---\n', `---\ncontext:\n  - '{project-root}/_bmad-output/specs/spec-shop-cart/interfaces.md'\n`),
    [`${out}/implementation-artifacts/deferred-work.md`]: '# Deferred\n',
  }
}

describe('resolveBmadPaths / parseBmadToml', () => {
  it('reads the four TOML layers in order (later wins) and expands {project-root}', () => {
    const paths = resolveBmadPaths(WS, {
      tomlLayers: [
        '[core]\noutput_folder = "_bmad-output"\n[modules.bmm]\nplanning_artifacts = "{project-root}/_bmad-output/planning-artifacts"\n',
        null,
        '# team override\n[core]\noutput_folder = "docs/bmad"   # moved\n',
        "[modules.bmm]\nimplementation_artifacts = '{project-root}/build/impl'\n",
      ],
      bmmYaml: 'output_folder: ignored-when-toml\n',
      coreYaml: null,
      specSkillLayers: [],
    })
    expect(paths.outputFolder).toBe(`${WS}/docs/bmad`)
    expect(paths.planningArtifacts).toBe(`${WS}/_bmad-output/planning-artifacts`)
    expect(paths.implementationArtifacts).toBe(`${WS}/build/impl`)
    expect(paths.specsRoot).toBe(`${WS}/docs/bmad/specs`)
    expect(paths.source).toBe('config.toml')
    expect(paths.keys).toEqual(['core.output_folder', 'modules.bmm.planning_artifacts', 'modules.bmm.implementation_artifacts'])
  })

  it('does not read the module config.yaml when a TOML layer exists (skills ignore it)', () => {
    const paths = resolveBmadPaths(WS, {
      tomlLayers: ['[modules.bmm]\nplanning_artifacts = "{project-root}/plan"\n'],
      bmmYaml: 'output_folder: legacy\nimplementation_artifacts: "{project-root}/legacy/impl"\n',
      coreYaml: 'output_folder: legacy\n',
      specSkillLayers: [],
    })
    expect(paths.outputFolder).toBe(`${WS}/_bmad-output`)
    expect(paths.planningArtifacts).toBe(`${WS}/plan`)
    expect(paths.implementationArtifacts).toBe(`${WS}/_bmad-output/implementation-artifacts`)
    expect(paths.source).toBe('default')
  })

  it('falls back to the v6 module config.yaml (no TOML at all), then to _bmad-output', () => {
    const yamlPaths = resolveBmadPaths(WS, {
      tomlLayers: [],
      bmmYaml: 'output_folder: out\nplanning_artifacts: "{project-root}/out/plan"\n',
      coreYaml: 'output_folder: other\n',
      specSkillLayers: ['[workflow]\nspec_output_path = "{output_folder}/kernels"\n'],
    })
    expect(yamlPaths).toMatchObject({
      outputFolder: `${WS}/out`,
      planningArtifacts: `${WS}/out/plan`,
      implementationArtifacts: `${WS}/out/implementation-artifacts`,
      specsRoot: `${WS}/out/kernels`,
      source: 'config.yaml',
    })
    const def = resolveBmadPaths(WS, { tomlLayers: [], bmmYaml: null, coreYaml: null, specSkillLayers: [] })
    expect(def).toEqual({
      outputFolder: `${WS}/_bmad-output`,
      planningArtifacts: `${WS}/_bmad-output/planning-artifacts`,
      implementationArtifacts: `${WS}/_bmad-output/implementation-artifacts`,
      specsRoot: `${WS}/_bmad-output/specs`,
      source: 'default',
      keys: [],
    })
  })

  it('parses only string keys and skips arrays of tables', () => {
    expect(parseBmadToml('[core]\na = "x"\nb = 3\n[[agents]]\nc = "y"\n[modules.bmm]\nd = \'z\'\n'))
      .toEqual({ core: { a: 'x' }, 'modules.bmm': { d: 'z' } })
  })

  it('reads the manifest version and the spec-capable threshold', () => {
    expect(parseManifestVersion('installation:\n  version: 6.12.4\n')).toBe('6.12.4')
    expect(parseManifestVersion('not: [yaml')).toBeNull()
    expect(parseManifestVersion(null)).toBeNull()
    expect(isSpecCapableVersion('6.10.2')).toBe(false)
    expect(isSpecCapableVersion('6.11.0')).toBe(true)
    expect(isSpecCapableVersion('7.3.0')).toBe(true)
    expect(isSpecCapableVersion(null)).toBe(false)
  })

  it('labels paths relative to the workspace', () => {
    expect(relativeToWorkspace(`${WS}/_bmad-output/specs`, WS)).toBe('_bmad-output/specs')
    expect(relativeToWorkspace('D:/elsewhere/x', WS)).toBe('D:/elsewhere/x')
  })
})

describe('loadBmadProject — classic flow (unchanged)', () => {
  it('gives the same epics and phases as before T1178', async () => {
    const sprintMap = buildSprintStoryMap([{ id: '1.1', status: 'done' }, { id: '2.1', status: 'in-progress', workOrderId: 'T0007' }])
    const files: Record<string, FileSpec> = {
      [`${WS}/_bmad-output/planning-artifacts/epics.md`]: EPICS_MD,
      [`${WS}/_bmad-output/planning-artifacts/PRD.md`]: '# PRD\n',
      [`${WS}/_bmad-output/implementation-artifacts/sprint-status.yaml`]: 'stories: []\n',
    }
    const project = await loadBmadProject(memReader(files), WS, { sprintStoryMap: sprintMap })

    expect(project.epics).toEqual(parseEpicsFile(EPICS_MD, sprintMap))
    expect(project.epics.map(e => [e.key, e.badge, e.source])).toEqual([['classic:1', 'E1', 'classic'], ['classic:2', 'E2', 'classic']])

    const before = buildBmadWorkflow({
      'planning-artifacts/product-brief.md': false,
      'planning-artifacts/PRD.md': true,
      'planning-artifacts/ux-design.md': false,
      'planning-artifacts/architecture.md': false,
      'planning-artifacts/epics.md': true,
      'planning-artifacts/implementation-readiness.md': false,
      'implementation-artifacts/sprint-status.yaml': true,
    })
    const strip = (w: typeof before) => w.phases.map(p => ({ ...p, artifacts: p.artifacts.map(({ path: _p, ...a }) => a) }))
    expect(strip(project.workflow)).toEqual(strip(before))
    expect(project.workflow.completedPhases).toBe(before.completedPhases)
    expect(project.workflow.totalPhases).toBe(PHASE_DEFINITIONS.length)
    expect(project.workflow.phases[1].artifacts[0].path).toBe(`${WS}/_bmad-output/planning-artifacts/PRD.md`)
    expect(project.detection.flows).toEqual(['classic'])
    expect(project.readErrors).toEqual([])
  })

  it('reports an unreadable epics.md and keeps the list empty', async () => {
    const project = await loadBmadProject(memReader({
      [`${WS}/_bmad-output/planning-artifacts/epics.md`]: { error: 'File too large', size: 700_000 },
    }), WS)
    expect(project.epics).toEqual([])
    expect(project.readErrors).toEqual([{ file: '_bmad-output/planning-artifacts/epics.md', error: 'File too large', size: 700_000 }])
  })
})

describe('loadBmadProject — v6.12 spec flow', () => {
  it('lists spec folders as epics, stories.yaml entries as stories, and implementation specs by context', async () => {
    const project = await loadBmadProject(memReader(specFlowFiles()), WS)
    expect(project.detection.version).toBe('6.12.4')
    expect(project.detection.flows).toEqual(['spec'])
    expect(project.detection.migrating).toBe(false)

    expect(project.epics.map(e => [e.key, e.badge, e.title, e.status, e.hasStoriesFile])).toEqual([
      ['spec:spec-shop-cart', 'S1', 'Shop cart', 'IN_PROGRESS', true],
      ['spec:spec-shop-search', 'S2', 'Shop search', 'NOT_STARTED', false],
      ['spec:standalone', '—', '', 'IN_PROGRESS', undefined],
    ])
    const cart = project.epics[0]
    // stories without a stories/<id>-*.md: no status (noFile), not inferred
    expect(cart.stories.map(s => [s.id, s.title, s.status, s.rawStatus, s.noFile])).toEqual([
      ['1', 'Add items', 'TODO', undefined, true],
      ['2', 'Checkout', 'DONE', 'done', false],
      ['3', 'Coupons', 'TODO', undefined, true],
    ])
    expect(cart.stories[1].path).toBe(`${WS}/_bmad-output/specs/spec-shop-cart/stories/2-checkout.md`)
    // only the spec whose context points at SPEC.md is filed under the epic
    expect(cart.specs?.map(s => [s.name, s.title, s.status, s.type, s.route])).toEqual([['spec-cart-api.md', 'Cart API', 'DONE', 'feature', 'dispatch']])
    expect(cart.path).toBe(`${WS}/_bmad-output/specs/spec-shop-cart/SPEC.md`)
    expect(cart.specNote).toBeUndefined()
    expect(project.epics[2].standalone).toBe(true)
    expect(project.epics[2].specs?.map(s => [s.name, s.status, s.rawStatus])).toEqual([
      ['spec-cart-ui.md', 'REVIEW', 'in-review'],
      ['spec-hotfix-login.md', 'IN_PROGRESS', 'in-progress'],
    ])

    expect(summarizeEpics(project.epics)).toEqual({ epicCount: 3, storyCount: 3, specCount: 3, doneCount: 2, itemCount: 6 })

    const phases = project.workflow.phases
    expect(phases.map(p => [p.id, p.name, p.status, p.isRequired])).toEqual([
      [1, 'Planning', 'NOT_STARTED', false],
      [2, 'Spec', 'DONE', true],
      [3, 'Story Breakdown', 'PARTIAL', false],
      [4, 'Implementation', 'PARTIAL', true],
    ])
    // grouped by status (in-progress → in-review → done), with type / route
    expect(phases[3].artifacts.map(a => [a.name, a.itemStatus])).toEqual([
      ['spec-hotfix-login.md · bugfix · oneshot', 'IN_PROGRESS'],
      ['spec-cart-ui.md', 'REVIEW'],
      ['spec-shop-cart/stories/2-checkout.md', 'DONE'],
      ['spec-cart-api.md · feature · dispatch', 'DONE'],
      ['deferred-work.md', undefined],
    ])
    expect(summarizeWorkflow(project.workflow)).toEqual({ completedPhases: 1, totalPhases: 4, itemCount: 8, doneCount: 2 })
    expect(project.readErrors).toEqual([])
  })

  it('an extra SPEC.md status (project field) is a note only and does not change the upstream rules', async () => {
    const cart = `${WS}/_bmad-output/specs/spec-shop-cart`
    const search = `${WS}/_bmad-output/specs/spec-shop-search`
    const files = {
      ...specFlowFiles(),
      [`${cart}/SPEC.md`]: fm({ id: 'SPEC-shop-cart', status: 'done', workorder: 'T0001' }, '\n# Shop cart\n'),
      [`${search}/SPEC.md`]: fm({ id: 'SPEC-shop-search', status: 'ready-for-dev' }, '\n# Shop search\n'),
    }
    const withNote = await loadBmadProject(memReader(files), WS)
    const plain = await loadBmadProject(memReader(specFlowFiles()), WS)
    expect(withNote.epics.map(e => e.specNote)).toEqual(['done', 'ready-for-dev', undefined])
    const strip = (epics: typeof plain.epics) => epics.map(({ specNote: _n, ...e }) => e)
    expect(strip(withNote.epics)).toEqual(strip(plain.epics))
    expect(withNote.workflow).toEqual(plain.workflow)
  })

  it('takes the output folder from _bmad/config.toml', async () => {
    const out = `${WS}/docs/bmad`
    const files = {
      ...specFlowFiles(out),
      [`${WS}/_bmad/config.toml`]: '[core]\noutput_folder = "docs/bmad"\n[modules.bmm]\nplanning_artifacts = "{project-root}/docs/bmad/planning-artifacts"\nimplementation_artifacts = "{project-root}/docs/bmad/implementation-artifacts"\n',
      // a leftover default folder must not be read
      [`${WS}/_bmad-output/planning-artifacts/epics.md`]: EPICS_MD,
    }
    const project = await loadBmadProject(memReader(files), WS)
    expect(project.detection.paths.outputFolder).toBe(out)
    expect(project.detection.paths.source).toBe('config.toml')
    expect(project.detection.flows).toEqual(['spec'])
    expect(project.epics.filter(e => e.source === 'classic')).toEqual([])
    expect(project.epics.map(e => e.key)).toEqual(['spec:spec-shop-cart', 'spec:spec-shop-search', 'spec:standalone'])
  })

  it('falls back to _bmad-output when the config cannot be read', async () => {
    const files = {
      ...specFlowFiles(),
      [`${WS}/_bmad/config.toml`]: { error: 'Failed to read file' },
    }
    const project = await loadBmadProject(memReader(files), WS)
    expect(project.detection.paths.source).toBe('default')
    expect(project.detection.paths.outputFolder).toBe(`${WS}/_bmad-output`)
    expect(project.epics).toHaveLength(3)
  })

  it('shows classic and spec phases together when both flows are present', async () => {
    const files = { ...specFlowFiles(), [`${WS}/_bmad-output/planning-artifacts/epics.md`]: EPICS_MD }
    const project = await loadBmadProject(memReader(files), WS)
    expect(project.detection.flows).toEqual(['classic', 'spec'])
    expect(project.epics.map(e => e.key)).toEqual(['classic:1', 'classic:2', 'spec:spec-shop-cart', 'spec:spec-shop-search', 'spec:standalone'])
    expect(project.workflow.phases.map(p => p.name)).toEqual(['Analysis', 'Planning', 'Solutioning', 'Implementation', 'Spec', 'Story Breakdown', 'Implementation'])
    expect(project.workflow.phases.map(p => p.id)).toEqual([1, 2, 3, 4, 5, 6, 7])
  })
})

describe('loadBmadProject — v7 and nothing', () => {
  it('detects v7 by the manifest and lists nothing (detection only)', async () => {
    const project = await loadBmadProject(memReader({
      ...specFlowFiles(),
      [`${WS}/_bmad/_config/manifest.yaml`]: 'installation:\n  version: 7.3.0\n',
    }), WS)
    expect(project.detection.flows).toEqual(['v7'])
    expect(project.epics).toEqual([])
    expect(isWorkflowEmpty(project.workflow)).toBe(true)
    expect(bmadEmptyHint(project.detection)).toEqual({ kind: 'v7', version: '7.3.0' })
  })

  it('detects v7 by bmod.toml / tickets.py without a v6 manifest, with the [bmod] version', async () => {
    const byBmod = await loadBmadProject(memReader({
      [`${WS}/.claude/skills/bmod-method/bmod.toml`]: '[bmod]\nversion = "7.3.0"\n',
      [`${WS}/_bmad/config.toml`]: '[core]\noutput_folder = "{project-root}/_bmad-output"\n',
    }), WS)
    expect(byBmod.detection).toMatchObject({ flows: ['v7'], version: '7.3.0', migrating: false, specCapable: false })
    expect(bmadEmptyHint(byBmod.detection)).toEqual({ kind: 'v7', version: '7.3.0' })

    const byTickets = await loadBmadProject(memReader({ [`${WS}/_bmad/method/scripts/tickets.py`]: '# x\n' }), WS)
    expect(byTickets.detection.flows).toEqual(['v7'])
  })

  it('v6 manifest and a v7 marker together = migrating (shown as v7, nothing listed)', async () => {
    const project = await loadBmadProject(memReader({
      ...specFlowFiles(),
      [`${WS}/.agents/skills/bmod-method/bmod.toml`]: '[bmod]\nversion = "7.3.0"\n',
    }), WS)
    expect(project.detection).toMatchObject({ flows: ['v7'], migrating: true })
    expect(project.epics).toEqual([])
    expect(bmadEmptyHint(project.detection)).toEqual({ kind: 'migrating' })
  })

  it('detects v7 by a ticket-tree container when there is no manifest', async () => {
    const project = await loadBmadProject(memReader({
      [`${WS}/_bmad-output/initiative-shop/initiative-shop.md`]: '# x\n',
      [`${WS}/_bmad-output/initiative-shop/tickets/tickets.toml`]: '[[epic]]\n',
    }), WS)
    expect(project.detection.flows).toEqual(['v7'])
    expect(bmadEmptyHint(project.detection)).toEqual({ kind: 'v7', version: null })
  })

  it('without any BMad output keeps the classic empty state (no version) or names the spec commands (6.11+)', async () => {
    const none = await loadBmadProject(memReader({}), WS)
    expect(none.detection.flows).toEqual([])
    expect(none.epics).toEqual([])
    expect(isWorkflowEmpty(none.workflow)).toBe(true)
    expect(none.workflow.phases.map(p => p.name)).toEqual(PHASE_DEFINITIONS.map(d => d.name))
    expect(bmadEmptyHint(none.detection)).toEqual({ kind: 'classic' })
    expect(bmadEmptyHint(null)).toEqual({ kind: 'classic' })

    const installed = await loadBmadProject(memReader({ [`${WS}/_bmad/_config/manifest.yaml`]: 'installation:\n  version: 6.12.4\n' }), WS)
    expect(bmadEmptyHint(installed.detection)).toEqual({ kind: 'spec-capable', version: '6.12.4' })
  })

  it('reads no _bmad config file when there is no _bmad folder', async () => {
    const reader = memReader({ [`${WS}/_bmad-output/planning-artifacts/epics.md`]: EPICS_MD })
    await loadBmadProject(reader, WS)
    expect(reader.reads).toEqual([`${WS}/_bmad-output/planning-artifacts/epics.md`])
  })
})

describe('counts and list come from one result', () => {
  const fixtures: Record<string, Record<string, FileSpec>> = {
    none: {},
    classic: { [`${WS}/_bmad-output/planning-artifacts/epics.md`]: EPICS_MD },
    spec: specFlowFiles(),
    v7: { ...specFlowFiles(), [`${WS}/_bmad/_config/manifest.yaml`]: 'installation:\n  version: 7.3.0\n' },
  }
  for (const [name, files] of Object.entries(fixtures)) {
    it(`${name}: epic count = list length, workflow items = 0 exactly when the list is empty`, async () => {
      const project = await loadBmadProject(memReader(files), WS)
      const epics = summarizeEpics(project.epics)
      expect(epics.epicCount).toBe(project.epics.length)
      expect(epics.itemCount).toBe(project.epics.reduce((n, e) => n + e.stories.length + (e.specs?.length ?? 0), 0))
      const wf = summarizeWorkflow(project.workflow)
      expect(wf.itemCount === 0).toBe(isWorkflowEmpty(project.workflow))
    })
  }
})

describe('getSprintYamlPaths (T1178 extra candidates)', () => {
  it('keeps the default order and appends configured paths once', () => {
    const base = getSprintYamlPaths(WS)
    expect(base).toEqual([
      `${WS}/_ct-workorders/sprint-status.yaml`,
      `${WS}/sprint-status.yaml`,
      `${WS}/_bmad-output/implementation-artifacts/sprint-status.yaml`,
      `${WS}/docs/sprint-status.yaml`,
      `${WS}/_bmad-output/sprint-status.yaml`,
    ])
    expect(getSprintYamlPaths(WS, [`${WS}/_bmad-output/implementation-artifacts/sprint-status.yaml`, `${WS}/out/impl/sprint-status.yaml`]))
      .toEqual([...base, `${WS}/out/impl/sprint-status.yaml`])
  })
})

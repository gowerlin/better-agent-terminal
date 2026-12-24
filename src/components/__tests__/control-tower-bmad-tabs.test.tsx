/**
 * T1178: the Epics (「史詩」) and Workflow (「工作流程」) tabs. Before T1178 the summary bar above them
 * showed the `_ct-workorders/` counts while the lists only knew the classic `epics.md` flow, so a
 * v6.12 spec-flow project showed counts above an empty list. Now the bar counts the same BMad result
 * the list shows. Fixtures are made up.
 */
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import i18n from '../../i18n'
import en from '../../locales/en.json'
import { ControlTowerPanel } from '../ControlTowerPanel'

const WS = '/ws'
const CT = `${WS}/_ct-workorders`
const OUT = `${WS}/_bmad-output`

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
  for (let i = 0; i < 12; i++) {
    await act(async () => { await new Promise(resolve => setTimeout(resolve, 0)) })
  }
}

const counts = () =>
  Object.fromEntries(Array.from(document.querySelectorAll('.ct-summary [data-bmad-count]')).map(el => [el.getAttribute('data-bmad-count'), el.textContent]))

const specProject: Record<string, string> = {
  [`${CT}/T0001-a.md`]: workOrder('T0001', 'DONE'),
  [`${CT}/T0002-b.md`]: workOrder('T0002', 'IN_PROGRESS'),
  [`${WS}/_bmad/_config/manifest.yaml`]: 'installation:\n  version: 6.12.4\n',
  [`${WS}/_bmad/config.toml`]: '[core]\noutput_folder = "_bmad-output"\n',
  [`${OUT}/specs/spec-alpha/SPEC.md`]: '---\nid: SPEC-alpha\n---\n\n# Alpha feature\n',
  [`${OUT}/specs/spec-alpha/stories.yaml`]: '- id: "1"\n  title: First slice\n  description: d\n- id: "2"\n  title: Second slice\n  description: d\n',
  [`${OUT}/specs/spec-alpha/stories/1-first-slice.md`]: "---\nstatus: 'done'\n---\n",
  [`${OUT}/implementation-artifacts/spec-alpha-api.md`]: "---\ntitle: 'Alpha API'\nstatus: 'done'\ncontext:\n  - '{project-root}/_bmad-output/specs/spec-alpha/SPEC.md'\n---\n",
  [`${OUT}/implementation-artifacts/spec-tidy-up.md`]: "---\ntitle: 'Tidy up'\nstatus: 'in-progress'\n---\n",
}

beforeAll(async () => {
  await i18n.changeLanguage('en')
})

afterEach(() => {
  cleanup()
  delete (window as unknown as { electronAPI?: unknown }).electronAPI
})

describe('Control Tower Epics / Workflow tabs (T1178)', () => {
  it('spec flow: the list shows the spec folders and the summary bar counts the same list', async () => {
    setup(specProject)
    await flush()
    // Orders tab: work order counts as before
    expect(document.querySelector('.ct-summary .ct-total')?.textContent).toBe('2 total')

    fireEvent.click(screen.getByText(en.controlTower.tab.epics))
    await flush()
    const cards = document.querySelectorAll('[data-bmad-epic]')
    expect(Array.from(cards).map(c => c.getAttribute('data-bmad-epic'))).toEqual(['spec:spec-alpha', 'spec:standalone'])
    expect(screen.getByText('Alpha feature')).toBeTruthy()
    expect(screen.getByText(en.controlTower.epics.standaloneTitle)).toBeTruthy()
    expect(screen.queryByText(en.controlTower.epics.empty)).toBeNull()
    expect(counts()).toEqual({
      epics: `${cards.length} ${en.controlTower.epics.epicCount}`,
      stories: `2 ${en.controlTower.epics.storyCount}`,
      specs: `2 ${en.controlTower.epics.specCount}`,
      done: `2 ${en.controlTower.epics.doneCount}`,
    })
    expect(document.querySelector('.ct-summary [data-bmad-detection]')?.textContent).toBe('BMad 6.12.4 · spec flow')
    // work order counts are not shown above the BMad list
    expect(document.querySelector('.ct-summary')?.textContent).not.toContain('total')

    // T0699 B-4: where the epics come from (spec flow only)
    expect(screen.getByText(i18n.t('controlTower.epics.specFlowNote', { path: '_bmad-output/specs' }))).toBeTruthy()

    fireEvent.click(screen.getByText('Alpha feature'))
    expect(screen.getByText('First slice')).toBeTruthy()
    expect(screen.getByText('Alpha API')).toBeTruthy()
    // story 2 has no stories/2-*.md: shown as「no story file」, not as a status
    const noFile = document.querySelectorAll('[data-bmad-no-file]')
    expect(noFile).toHaveLength(1)
    expect(noFile[0].textContent).toContain('Second slice')
    expect(noFile[0].textContent).toContain(en.controlTower.epics.storyNoFile)

    fireEvent.click(screen.getByText(en.controlTower.tab.workflow))
    await flush()
    expect(screen.queryByText(en.controlTower.workflow.empty)).toBeNull()
    const phases = Array.from(document.querySelectorAll('[data-bmad-phase]')).map(p => p.getAttribute('data-bmad-phase'))
    expect(phases).toEqual(['Planning', 'Spec', 'Story Breakdown', 'Implementation'])
    // 1 SPEC.md + 1 stories.yaml + 1 story file + 2 implementation specs
    expect(counts()).toEqual({
      phases: `2/4 ${en.controlTower.workflow.phasesComplete}`,
      items: `5 ${en.controlTower.workflow.itemCount}`,
      done: `2 ${en.controlTower.epics.doneCount}`,
    })
  })

  it('no BMad output: empty states as before and zero counts above them', async () => {
    setup({ [`${CT}/T0001-a.md`]: workOrder('T0001', 'DONE') })
    await flush()
    fireEvent.click(screen.getByText(en.controlTower.tab.epics))
    await flush()
    expect(screen.getByText(en.controlTower.epics.empty)).toBeTruthy()
    expect(screen.getByText('_bmad-output/planning-artifacts/epics.md')).toBeTruthy()
    expect(counts()).toEqual({ epics: `0 ${en.controlTower.epics.epicCount}` })

    fireEvent.click(screen.getByText(en.controlTower.tab.workflow))
    await flush()
    expect(screen.getByText(en.controlTower.workflow.empty)).toBeTruthy()
    expect(counts()).toEqual({ phases: `0/0 ${en.controlTower.workflow.phasesComplete}`, items: `0 ${en.controlTower.workflow.itemCount}` })
  })

  it('v6.12 installed without output: names the spec-flow commands', async () => {
    setup({
      [`${CT}/T0001-a.md`]: workOrder('T0001', 'DONE'),
      [`${WS}/_bmad/_config/manifest.yaml`]: 'installation:\n  version: 6.12.4\n',
    })
    await flush()
    fireEvent.click(screen.getByText(en.controlTower.tab.epics))
    await flush()
    expect(screen.getByText(en.controlTower.epics.emptySpec)).toBeTruthy()
    expect(screen.getByText('_bmad-output/specs/')).toBeTruthy()
    fireEvent.click(screen.getByText(en.controlTower.tab.workflow))
    await flush()
    expect(screen.getByText(en.controlTower.workflow.emptySpec)).toBeTruthy()
    // the paths that were read
    expect(screen.getByText('_bmad-output/specs/*/SPEC.md')).toBeTruthy()
    expect(screen.getByText('_bmad-output/implementation-artifacts/spec-*.md')).toBeTruthy()
  })

  it('v6 and v7 side by side: asks to finish bmad migrate', async () => {
    setup({
      ...specProject,
      [`${WS}/.claude/skills/bmod-method/bmod.toml`]: '[bmod]\nversion = "7.3.0"\n',
    })
    await flush()
    fireEvent.click(screen.getByText(en.controlTower.tab.epics))
    await flush()
    expect(document.querySelector('.ct-epics-empty[data-bmad-empty="migrating"]')?.textContent).toContain(en.controlTower.epics.emptyMigrating)
    expect(document.querySelectorAll('[data-bmad-epic]')).toHaveLength(0)
    fireEvent.click(screen.getByText(en.controlTower.tab.workflow))
    await flush()
    expect(document.querySelector('.ct-workflow-empty[data-bmad-empty="migrating"]')?.textContent).toContain(en.controlTower.workflow.emptyMigrating)
  })

  it('v7: shows the detected-v7 notice on both tabs', async () => {
    setup({
      [`${CT}/T0001-a.md`]: workOrder('T0001', 'DONE'),
      [`${WS}/_bmad/_config/manifest.yaml`]: 'installation:\n  version: 7.3.0\n',
      [`${OUT}/initiative-shop/tickets/tickets.toml`]: '[[epic]]\n',
    })
    await flush()
    fireEvent.click(screen.getByText(en.controlTower.tab.epics))
    await flush()
    const v7Text = i18n.t('controlTower.epics.emptyV7', { version: '7.3.0' })
    expect(screen.getByText(v7Text)).toBeTruthy()
    // T0699 B-4: retired v6 commands are not suggested on v7
    for (const retired of ['bmad-create-epics-and-stories', 'bmad-sprint-planning', 'bmad-spec']) expect(v7Text).not.toContain(retired)
    expect(document.querySelector('.ct-summary [data-bmad-detection]')?.textContent).toBe('BMad 7.3.0 · v7 ticket tree')
    fireEvent.click(screen.getByText(en.controlTower.tab.workflow))
    await flush()
    expect(screen.getByText(i18n.t('controlTower.workflow.emptyV7', { version: '7.3.0' }))).toBeTruthy()
  })
})

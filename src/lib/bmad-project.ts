/**
 * T1178: BMad project detection and loading for the Control Tower「史詩」(Epics) and「工作流程」(Workflow) tabs.
 *
 * One load produces one `BmadProject`; the tabs' lists, empty states and summary counts all read it,
 * so a count can never come from a different source than the list it sits above.
 *
 * Rules: BMad-Guide T0699 「### B. 產出檔結構對照表」 (upstream BMAD-METHOD v6.12.4 / v7.3.0, with file:line).
 *
 * - Paths come from the project's `_bmad` config, `_bmad-output/` only as the fallback (`resolveBmadPaths`):
 *   `_bmad/config.toml` → `config.user.toml` → `custom/config.toml` → `custom/config.user.toml`
 *   (later wins; `_bmad/scripts/config_utils.py` `load_central_config`), keys `[core] output_folder`,
 *   `[modules.bmm] planning_artifacts` / `implementation_artifacts`. Only when no TOML layer exists at all
 *   (an install from before the central TOML config, whose skills read the module files): `_bmad/bmm/config.yaml`
 *   / `_bmad/core/config.yaml`. With a TOML layer present the skills ignore those, so BAT does too.
 *   Spec folders: `bmad-spec` `[workflow] spec_output_path` (default `{output_folder}/specs`), overridable in
 *   `_bmad/custom/bmad-spec.toml` / `bmad-spec.user.toml`.
 * - Flows: classic (`epics.md` / `sprint-status.yaml` / classic phase files) and spec (spec folders with SPEC.md,
 *   `{implementation_artifacts}/spec-*.md`) can coexist and are both read. v7: `bmod.toml`
 *   (`.claude/skills/bmod-method/` or `.agents/skills/bmod-method/`), `_bmad/method/scripts/tickets.py`, a manifest
 *   major ≥ 7, or a `program-*` / `initiative-*` / `epic-*` folder with `tickets/` under the output folder; with a v6
 *   manifest as well = migrating (still v7, `archive-v6/` never read). v7 is detected only: its lists wait for a
 *   later work order (`BmadFlow` is the extension point).
 *
 * Read-only: only `readText` / `listDir` of the given reader (the panel passes the proxied `fs:*` calls).
 * No electron / DOM import.
 */
import yaml from 'js-yaml'
import {
  type BmadEpic,
  type BmadSpecItem,
  type BmadStory,
  type StoryStatus,
  deriveEpicStatus,
  parseEpicsFile,
  specStatusToStoryStatus,
} from '../types/bmad-epic'
import {
  type BmadWorkflow,
  PHASE_DEFINITIONS,
  buildBmadWorkflow,
  buildSpecWorkflowPhases,
  combineWorkflow,
} from '../types/bmad-workflow'

// ─── Reader ──────────────────────────────────────────────────────────────────

export type BmadFileRead =
  | { kind: 'loaded'; content: string }
  | { kind: 'missing' }
  | { kind: 'error'; error: string; size?: number; limit?: number }

export interface BmadDirEntry {
  name: string
  isDirectory: boolean
}

export interface BmadReader {
  /** `label` is the workspace-relative path used in read-error messages */
  readText(path: string, label: string): Promise<BmadFileRead>
  /** Missing / unreadable directory → empty list */
  listDir(path: string): Promise<BmadDirEntry[]>
}

export interface BmadReadError {
  file: string
  error: string
  size?: number
  limit?: number
}

// ─── Paths ───────────────────────────────────────────────────────────────────

export const DEFAULT_BMAD_OUTPUT_FOLDER = '_bmad-output'

export type BmadPathSource = 'config.toml' | 'config.yaml' | 'default'

export interface BmadPaths {
  /** absolute, forward slashes */
  outputFolder: string
  planningArtifacts: string
  implementationArtifacts: string
  specsRoot: string
  /** where `output_folder` came from */
  source: BmadPathSource
  /** config keys that were found (e.g. `core.output_folder`) */
  keys: string[]
}

export function normalizeSlashes(p: string): string {
  return p.replace(/\\/g, '/').replace(/\/+$/, '')
}

function isAbsolutePath(p: string): boolean {
  return /^[A-Za-z]:\//.test(p) || p.startsWith('/')
}

/** `{project-root}` / `{output_folder}` expanded; relative values are taken from the project root. */
export function expandBmadPath(raw: string, workspace: string, outputFolder?: string): string {
  const ws = normalizeSlashes(workspace)
  let v = normalizeSlashes(raw.trim())
  v = v.replace(/\{project-root\}/g, ws)
  if (outputFolder !== undefined) v = v.replace(/\{output_folder\}/g, normalizeSlashes(outputFolder))
  if (!isAbsolutePath(v)) v = `${ws}/${v.replace(/^\.\//, '')}`
  return normalizeSlashes(v)
}

/** Workspace-relative label (for messages); the path itself when it is outside the workspace. */
export function relativeToWorkspace(path: string, workspace: string): string {
  const ws = normalizeSlashes(workspace)
  const p = normalizeSlashes(path)
  return p.toLowerCase().startsWith(`${ws.toLowerCase()}/`) ? p.slice(ws.length + 1) : p
}

type TomlTables = Record<string, Record<string, string>>

/**
 * Minimal TOML reader for the BMad config keys we need: `[table]` headers and `key = "string"` /
 * `key = 'string'` lines. Arrays, inline tables and non-string values are skipped.
 */
export function parseBmadToml(text: string): TomlTables {
  const out: TomlTables = {}
  let table = ''
  for (const rawLine of text.split(/\r?\n/)) {
    const line = rawLine.trim()
    if (!line || line.startsWith('#')) continue
    const header = line.match(/^\[([^[\]]+)\]\s*(#.*)?$/)
    if (header) {
      table = header[1].trim().replace(/\s*\.\s*/g, '.').replace(/"/g, '')
      continue
    }
    if (line.startsWith('[[')) { table = '\u0000'; continue } // array of tables: not read
    const kv = line.match(/^([A-Za-z0-9_-]+)\s*=\s*(?:"((?:[^"\\]|\\.)*)"|'([^']*)')\s*(#.*)?$/)
    if (!kv || table === '\u0000') continue
    const value = kv[2] !== undefined ? kv[2].replace(/\\(["\\])/g, '$1') : kv[3]
    ;(out[table] ??= {})[kv[1]] = value
  }
  return out
}

function mergeToml(layers: ReadonlyArray<TomlTables | null>): TomlTables {
  const merged: TomlTables = {}
  for (const layer of layers) {
    if (!layer) continue
    for (const [table, values] of Object.entries(layer)) merged[table] = { ...(merged[table] ?? {}), ...values }
  }
  return merged
}

function yamlStringMap(text: string | null): Record<string, string> | null {
  if (!text) return null
  try {
    const data = yaml.load(text)
    if (!data || typeof data !== 'object' || Array.isArray(data)) return null
    const out: Record<string, string> = {}
    for (const [k, v] of Object.entries(data as Record<string, unknown>)) if (typeof v === 'string') out[k] = v
    return out
  } catch {
    return null
  }
}

export interface BmadConfigTexts {
  /** `_bmad/config.toml`, `config.user.toml`, `custom/config.toml`, `custom/config.user.toml` (null = missing) */
  tomlLayers: ReadonlyArray<string | null>
  /** `_bmad/bmm/config.yaml` */
  bmmYaml: string | null
  /** `_bmad/core/config.yaml` */
  coreYaml: string | null
  /** `_bmad/custom/bmad-spec.toml`, `bmad-spec.user.toml` */
  specSkillLayers: ReadonlyArray<string | null>
}

/** Resolve the BMad output directories; anything not configured falls back to `_bmad-output/…`. */
export function resolveBmadPaths(workspace: string, texts: BmadConfigTexts): BmadPaths {
  const keys: string[] = []
  const hasToml = texts.tomlLayers.some(t => t !== null)
  const toml = hasToml ? mergeToml(texts.tomlLayers.map(t => (t === null ? null : parseBmadToml(t)))) : {}
  const bmm = yamlStringMap(texts.bmmYaml)
  const core = yamlStringMap(texts.coreYaml)

  const pick = (candidates: Array<[string, string | undefined]>): string | undefined => {
    for (const [key, value] of candidates) {
      if (typeof value === 'string' && value.trim()) { keys.push(key); return value }
    }
    return undefined
  }

  let source: BmadPathSource = 'default'
  const outputRaw = hasToml
    ? pick([
      ['core.output_folder', toml.core?.output_folder],
      ['modules.bmm.output_folder', toml['modules.bmm']?.output_folder],
    ])
    : pick([
      ['bmm/config.yaml output_folder', bmm?.output_folder],
      ['core/config.yaml output_folder', core?.output_folder],
    ])
  if (outputRaw !== undefined) source = keys[keys.length - 1].includes('config.yaml') ? 'config.yaml' : 'config.toml'
  const outputFolder = expandBmadPath(outputRaw ?? DEFAULT_BMAD_OUTPUT_FOLDER, workspace)

  const planningRaw = hasToml
    ? pick([['modules.bmm.planning_artifacts', toml['modules.bmm']?.planning_artifacts]])
    : pick([['bmm/config.yaml planning_artifacts', bmm?.planning_artifacts]])
  const implRaw = hasToml
    ? pick([['modules.bmm.implementation_artifacts', toml['modules.bmm']?.implementation_artifacts]])
    : pick([['bmm/config.yaml implementation_artifacts', bmm?.implementation_artifacts]])
  const specSkill = mergeToml(texts.specSkillLayers.map(t => (t === null ? null : parseBmadToml(t))))
  const specRaw = pick([['bmad-spec workflow.spec_output_path', specSkill.workflow?.spec_output_path]])

  return {
    outputFolder,
    planningArtifacts: expandBmadPath(planningRaw ?? '{output_folder}/planning-artifacts', workspace, outputFolder),
    implementationArtifacts: expandBmadPath(implRaw ?? '{output_folder}/implementation-artifacts', workspace, outputFolder),
    specsRoot: expandBmadPath(specRaw ?? '{output_folder}/specs', workspace, outputFolder),
    source,
    keys,
  }
}

// ─── Version / flow ──────────────────────────────────────────────────────────

export function parseManifestVersion(text: string | null): string | null {
  if (!text) return null
  try {
    const data = yaml.load(text) as { installation?: { version?: unknown } } | null
    const v = data?.installation?.version
    if (typeof v === 'string' || typeof v === 'number') return String(v).trim() || null
  } catch {
    // fall through to the line match
  }
  const m = text.match(/^\s+version:\s*['"]?([0-9][^'"\s]*)/m)
  return m ? m[1] : null
}

export function versionParts(version: string | null): { major: number; minor: number } | null {
  const m = version?.match(/^v?(\d+)\.(\d+)/)
  return m ? { major: Number(m[1]), minor: Number(m[2]) } : null
}

/**
 * The spec flow (`bmad-spec` Story Breakdown) exists from 6.11.0 (CT bmad adapter `retired_names`:
 * `bmad-create-story` → `bmad-spec Story Breakdown`, since 6.11.0).
 */
export function isSpecCapableVersion(version: string | null): boolean {
  const p = versionParts(version)
  return !!p && (p.major > 6 || (p.major === 6 && p.minor >= 11))
}

/** Extension point: a later work order adds v7 lists without changing classic / spec. */
export type BmadFlow = 'classic' | 'spec' | 'v7'

export interface BmadDetection {
  version: string | null
  flows: BmadFlow[]
  paths: BmadPaths
  /** version ≥ 6.11: the empty state names the spec-flow commands too */
  specCapable: boolean
  /** v6 manifest and a v7 marker both present (T0699 B-2): shown as v7, the empty state asks to finish `bmad migrate` */
  migrating: boolean
}

export interface BmadProject {
  detection: BmadDetection
  epics: BmadEpic[]
  workflow: BmadWorkflow
  /** files that exist but could not be read (shown instead of an empty list) */
  readErrors: BmadReadError[]
}

const V7_CONTAINER = /^(program|initiative|epic)-/

// ─── Frontmatter / small parsers ─────────────────────────────────────────────

export function readFrontmatter(text: string): Record<string, unknown> | null {
  const m = text.match(/^\uFEFF?---\r?\n([\s\S]*?)\r?\n---\s*(\r?\n|$)/)
  if (!m) return null
  try {
    const data = yaml.load(m[1])
    return data && typeof data === 'object' && !Array.isArray(data) ? (data as Record<string, unknown>) : null
  } catch {
    // Tolerant fallback for the two keys we read
    const out: Record<string, unknown> = {}
    for (const key of ['status', 'title']) {
      const line = m[1].match(new RegExp(`^${key}:\\s*['"]?(.*?)['"]?\\s*$`, 'm'))
      if (line) out[key] = line[1]
    }
    return out
  }
}

function frontmatterString(fm: Record<string, unknown> | null, key: string): string | undefined {
  const v = fm?.[key]
  return typeof v === 'string' && v.trim() ? v.trim() : undefined
}

function frontmatterList(fm: Record<string, unknown> | null, key: string): string[] {
  const v = fm?.[key]
  if (typeof v === 'string') return [v]
  return Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : []
}

/** First `# ` heading after the frontmatter */
export function firstHeading(text: string): string | undefined {
  const body = text.replace(/^\uFEFF?---\r?\n[\s\S]*?\r?\n---\s*(\r?\n|$)/, '')
  const m = body.match(/^#\s+(.+?)\s*#*\s*$/m)
  return m ? m[1].trim() : undefined
}

/** `stories.yaml`: a top-level list of `{ id, title, … }` (bmad-spec `assets/stories-schema.md`) */
export function parseStoriesYaml(text: string): Array<{ id: string; title: string }> | null {
  let data: unknown
  try {
    data = yaml.load(text)
  } catch {
    return null
  }
  if (!Array.isArray(data)) return null
  const out: Array<{ id: string; title: string }> = []
  for (const entry of data) {
    if (!entry || typeof entry !== 'object') continue
    const e = entry as Record<string, unknown>
    if (typeof e.id !== 'string' && typeof e.id !== 'number') continue
    const id = String(e.id)
    out.push({ id, title: typeof e.title === 'string' && e.title.trim() ? e.title.trim() : id })
  }
  return out
}

// ─── Loader ──────────────────────────────────────────────────────────────────

export interface LoadBmadOptions {
  /** classic flow: story status from sprint-status.yaml (built by `buildSprintStoryMap`) */
  sprintStoryMap?: Map<string, { status: StoryStatus; workOrderId?: string }>
}

async function readOptional(reader: BmadReader, path: string, workspace: string): Promise<string | null> {
  const read = await reader.readText(path, relativeToWorkspace(path, workspace))
  return read.kind === 'loaded' ? read.content : null
}

export interface BmadConfigLoad {
  paths: BmadPaths
  /** v6 manifest `installation.version` */
  version: string | null
  hasV6Manifest: boolean
  /** v7 tool markers found (`bmod.toml`, `tickets.py`) and the `[bmod] version` when read */
  v7Markers: string[]
  v7Version: string | null
}

/** `[bmod] version` of a v7 `bmod.toml` */
export function parseBmodVersion(text: string | null): string | null {
  if (!text) return null
  const v = parseBmadToml(text).bmod?.version
  if (v) return v
  const m = text.match(/^\s*version\s*=\s*(\d[\w.-]*)/m)
  return m ? m[1] : null
}

async function findV7Markers(reader: BmadReader, ws: string, bmadNames: Set<string>): Promise<{ markers: string[]; version: string | null }> {
  const markers: string[] = []
  let version: string | null = null
  for (const dir of [`${ws}/.claude/skills/bmod-method`, `${ws}/.agents/skills/bmod-method`]) {
    if (!(await reader.listDir(dir)).some(e => !e.isDirectory && e.name === 'bmod.toml')) continue
    markers.push(relativeToWorkspace(`${dir}/bmod.toml`, ws))
    version ??= parseBmodVersion(await readOptional(reader, `${dir}/bmod.toml`, ws))
  }
  if (bmadNames.has('method') && (await reader.listDir(`${ws}/_bmad/method/scripts`)).some(e => e.name === 'tickets.py')) {
    markers.push('_bmad/method/scripts/tickets.py')
  }
  return { markers, version }
}

export async function loadBmadConfig(reader: BmadReader, workspace: string): Promise<BmadConfigLoad> {
  const ws = normalizeSlashes(workspace)
  const bmadDir = `${ws}/_bmad`
  const top = await reader.listDir(bmadDir)
  const names = new Set(top.map(e => e.name))
  const v7 = await findV7Markers(reader, ws, names)
  if (top.length === 0) {
    return {
      paths: resolveBmadPaths(ws, { tomlLayers: [], bmmYaml: null, coreYaml: null, specSkillLayers: [] }),
      version: null, hasV6Manifest: false, v7Markers: v7.markers, v7Version: v7.version,
    }
  }
  const customNames = names.has('custom') ? new Set((await reader.listDir(`${bmadDir}/custom`)).map(e => e.name)) : new Set<string>()
  const maybe = (present: boolean, path: string) => (present ? readOptional(reader, path, ws) : Promise.resolve(null))
  const [t1, t2, t3, t4, bmmYaml, coreYaml, s1, s2, manifest] = await Promise.all([
    maybe(names.has('config.toml'), `${bmadDir}/config.toml`),
    maybe(names.has('config.user.toml'), `${bmadDir}/config.user.toml`),
    maybe(customNames.has('config.toml'), `${bmadDir}/custom/config.toml`),
    maybe(customNames.has('config.user.toml'), `${bmadDir}/custom/config.user.toml`),
    maybe(names.has('bmm'), `${bmadDir}/bmm/config.yaml`),
    maybe(names.has('core'), `${bmadDir}/core/config.yaml`),
    maybe(customNames.has('bmad-spec.toml'), `${bmadDir}/custom/bmad-spec.toml`),
    maybe(customNames.has('bmad-spec.user.toml'), `${bmadDir}/custom/bmad-spec.user.toml`),
    maybe(names.has('_config'), `${bmadDir}/_config/manifest.yaml`),
  ])
  return {
    paths: resolveBmadPaths(ws, { tomlLayers: [t1, t2, t3, t4], bmmYaml, coreYaml, specSkillLayers: [s1, s2] }),
    version: parseManifestVersion(manifest),
    hasV6Manifest: manifest !== null,
    v7Markers: v7.markers,
    v7Version: v7.version,
  }
}

/** Load everything the Epics and Workflow tabs show. Never throws for missing files. */
export async function loadBmadProject(reader: BmadReader, workspace: string, options: LoadBmadOptions = {}): Promise<BmadProject> {
  const ws = normalizeSlashes(workspace)
  const config = await loadBmadConfig(reader, ws)
  const { paths } = config
  const readErrors: BmadReadError[] = []
  const label = (p: string) => relativeToWorkspace(p, ws)
  const read = async (p: string): Promise<string | null> => {
    const r = await reader.readText(p, label(p))
    if (r.kind === 'error') readErrors.push({ file: label(p), error: r.error, ...(r.size !== undefined ? { size: r.size } : {}), ...(r.limit !== undefined ? { limit: r.limit } : {}) })
    return r.kind === 'loaded' ? r.content : null
  }

  const [outputEntries, planningEntries, implEntries, specEntries] = await Promise.all([
    reader.listDir(paths.outputFolder),
    reader.listDir(paths.planningArtifacts),
    reader.listDir(paths.implementationArtifacts),
    reader.listDir(paths.specsRoot),
  ])
  const planningFiles = new Set(planningEntries.filter(e => !e.isDirectory).map(e => e.name))
  const implFiles = new Set(implEntries.filter(e => !e.isDirectory).map(e => e.name))

  // v7 (T0699 B-1 判斷標記 / B-2): tool markers, a manifest major ≥ 7, or a ticket-tree container (data marker)
  const parts = versionParts(config.version)
  let v7 = config.v7Markers.length > 0 || (!!parts && parts.major >= 7)
  if (!v7) {
    for (const e of outputEntries.filter(x => x.isDirectory && V7_CONTAINER.test(x.name)).slice(0, 8)) {
      const inner = await reader.listDir(`${paths.outputFolder}/${e.name}`)
      if (inner.some(x => x.isDirectory && x.name === 'tickets') || inner.some(x => x.name === 'tickets.toml')) { v7 = true; break }
    }
  }
  const v6ManifestMajor = parts?.major ?? null
  const migrating = v7 && config.hasV6Manifest && v6ManifestMajor !== null && v6ManifestMajor < 7
  const version = v7 ? (config.v7Version ?? (v6ManifestMajor !== null && v6ManifestMajor >= 7 ? config.version : null)) : config.version

  // Classic phase files (unchanged definition), looked up in the configured directories
  const fileExistsMap: Record<string, boolean> = {}
  for (const def of PHASE_DEFINITIONS) {
    for (const a of def.artifacts) {
      const files = a.dir === 'planning-artifacts' ? planningFiles : implFiles
      fileExistsMap[`${a.dir}/${a.name}`] = files.has(a.name)
    }
  }
  const classicWorkflow = buildBmadWorkflow(fileExistsMap)
  const dirPath = (dir: string) => (dir === 'planning-artifacts' ? paths.planningArtifacts : paths.implementationArtifacts)
  for (const phase of classicWorkflow.phases) {
    for (const a of phase.artifacts) a.path = `${dirPath(a.dir)}/${a.name}`
  }
  const classic = classicWorkflow.phases.some(p => p.status !== 'NOT_STARTED')

  // Spec flow: spec folders with SPEC.md, and implementation specs
  const specFolderNames = specEntries.filter(e => e.isDirectory).map(e => e.name).sort((a, b) => a.localeCompare(b))
  const folderListings = await Promise.all(specFolderNames.map(async f => ({ folder: f, entries: await reader.listDir(`${paths.specsRoot}/${f}`) })))
  const specFolders = folderListings.filter(f => f.entries.some(e => !e.isDirectory && e.name === 'SPEC.md'))
  const implSpecNames = [...implFiles].filter(n => /^spec-.+\.md$/i.test(n)).sort((a, b) => a.localeCompare(b))
  const spec = specFolders.length > 0 || implSpecNames.length > 0

  const flows: BmadFlow[] = v7 ? ['v7'] : [...(classic ? ['classic' as const] : []), ...(spec ? ['spec' as const] : [])]
  const detection: BmadDetection = { version, flows, paths, specCapable: !v7 && isSpecCapableVersion(version), migrating }

  if (v7) {
    // Detection only (T1178): the ticket-tree lists come with a later work order.
    return { detection, epics: [], workflow: { phases: [], completedPhases: 0, totalPhases: 0 }, readErrors }
  }

  const epics: BmadEpic[] = []

  // Classic epics.md (as before, from the configured planning directory)
  if (planningFiles.has('epics.md')) {
    const content = await read(`${paths.planningArtifacts}/epics.md`)
    if (content) epics.push(...parseEpicsFile(content, options.sprintStoryMap))
  }

  // Spec flow epics
  const specBase = paths.specsRoot.split('/').pop() ?? 'specs'
  const implSpecs: Array<BmadSpecItem & { context: string[] }> = []
  for (const name of implSpecNames) {
    const path = `${paths.implementationArtifacts}/${name}`
    const content = await read(path)
    const fm = content ? readFrontmatter(content) : null
    const rawStatus = frontmatterString(fm, 'status')
    implSpecs.push({
      name,
      title: frontmatterString(fm, 'title') ?? name.replace(/\.md$/i, ''),
      status: specStatusToStoryStatus(rawStatus),
      ...(rawStatus ? { rawStatus } : {}),
      ...(frontmatterString(fm, 'type') ? { type: frontmatterString(fm, 'type') } : {}),
      ...(frontmatterString(fm, 'route') ? { route: frontmatterString(fm, 'route') } : {}),
      path,
      context: frontmatterList(fm, 'context').map(normalizeSlashes),
    })
  }
  const linked = new Set<string>()
  const buildsForWorkflow: Array<{ name: string; title: string; path: string; status: StoryStatus; rawStatus?: string; note?: string }> = []
  const workflowFolders: Array<{ folder: string; specPath: string; storiesPath: string | null }> = []

  for (const [index, f] of specFolders.entries()) {
    const folderPath = `${paths.specsRoot}/${f.folder}`
    const specPath = `${folderPath}/SPEC.md`
    const specText = await read(specPath)
    const specFm = specText ? readFrontmatter(specText) : null
    const hasStoriesYaml = f.entries.some(e => !e.isDirectory && e.name === 'stories.yaml')
    workflowFolders.push({ folder: f.folder, specPath, storiesPath: hasStoriesYaml ? `${folderPath}/stories.yaml` : null })

    const storyFiles = f.entries.some(e => e.isDirectory && e.name === 'stories')
      ? (await reader.listDir(`${folderPath}/stories`)).filter(e => !e.isDirectory && /\.md$/i.test(e.name)).map(e => e.name)
      : []
    const stories: BmadStory[] = []
    if (hasStoriesYaml) {
      const text = await read(`${folderPath}/stories.yaml`)
      for (const entry of (text ? parseStoriesYaml(text) : null) ?? []) {
        // bmad-build step-01: the story spec file is `<spec-folder>/stories/<id>-*.md`; more than one match → none used
        const matches = storyFiles.filter(n => n.startsWith(`${entry.id}-`))
        // T0699 B-4: no story file → no status (not inferred from anything else)
        const story: BmadStory = { id: entry.id, title: entry.title, status: 'TODO', noFile: true }
        if (matches.length === 1) {
          const path = `${folderPath}/stories/${matches[0]}`
          const content = await read(path)
          const rawStatus = frontmatterString(content ? readFrontmatter(content) : null, 'status')
          story.path = path
          story.noFile = false
          story.status = specStatusToStoryStatus(rawStatus)
          if (rawStatus) story.rawStatus = rawStatus
          buildsForWorkflow.push({ name: `${f.folder}/stories/${matches[0]}`, title: `${entry.id} · ${entry.title}`, path, status: story.status, ...(rawStatus ? { rawStatus } : {}) })
        }
        stories.push(story)
      }
    }

    // T0699 B-1: `context` is a list of documents to load, not a back link; only an entry that points at this
    // folder's SPEC.md files the spec under this epic (companions in the folder do not)
    const marker = `/${specBase}/${f.folder}/SPEC.md`
    const specs = implSpecs.filter(s => s.context.some(c => `/${c}`.endsWith(marker)))
    for (const s of specs) linked.add(s.name)

    // T0699 B-4: SPEC.md has no upstream `status`; a project-added one is only a note, never the epic status
    const specNote = frontmatterString(specFm, 'status')
    const status = deriveEpicStatus([...stories, ...specs])
    epics.push({
      id: index + 1,
      title: (specText ? firstHeading(specText) : undefined) ?? f.folder,
      description: '',
      stories,
      status,
      key: `spec:${f.folder}`,
      badge: `S${index + 1}`,
      source: 'spec',
      specs: specs.map(stripContext),
      folder: f.folder,
      path: specPath,
      hasStoriesFile: hasStoriesYaml,
      ...(specNote ? { specNote } : {}),
    })
  }

  const standalone = implSpecs.filter(s => !linked.has(s.name))
  if (standalone.length > 0) {
    epics.push({
      id: specFolders.length + 1,
      title: '',
      description: '',
      stories: [],
      status: deriveEpicStatus(standalone),
      key: 'spec:standalone',
      badge: '—',
      source: 'spec',
      specs: standalone.map(stripContext),
      standalone: true,
    })
  }
  for (const s of implSpecs) {
    const note = [s.type, s.route].filter(Boolean).join(' · ')
    buildsForWorkflow.push({ name: s.name, title: s.title, path: s.path, status: s.status, ...(s.rawStatus ? { rawStatus: s.rawStatus } : {}), ...(note ? { note } : {}) })
  }
  // T0699 B-4: grouped by status (draft / ready-for-dev → in-progress → in-review → done → blocked)
  const order: Record<StoryStatus, number> = { TODO: 0, IN_PROGRESS: 1, REVIEW: 2, DONE: 3, BLOCKED: 4 }
  buildsForWorkflow.sort((a, b) => order[a.status] - order[b.status])

  // Workflow: classic phases when classic is detected or no spec flow (empty state as before);
  // spec phases when the spec flow is detected (Planning only when the classic phases are not shown).
  const showClassic = classic || !spec
  const specPhases = spec
    ? buildSpecWorkflowPhases({
      planning: showClassic ? null : planningEntries.map(e => ({ name: e.isDirectory ? `${e.name}/` : e.name, path: `${paths.planningArtifacts}/${e.name}` })),
      specFolders: workflowFolders,
      builds: buildsForWorkflow,
      extras: implFiles.has('deferred-work.md') ? [{ name: 'deferred-work.md', path: `${paths.implementationArtifacts}/deferred-work.md` }] : [],
    })
    : []
  const workflow = combineWorkflow(showClassic ? classicWorkflow : null, specPhases)

  return { detection, epics, workflow, readErrors }
}

function stripContext(s: BmadSpecItem & { context: string[] }): BmadSpecItem {
  const { context: _context, ...rest } = s
  return rest
}

// ─── Empty state ─────────────────────────────────────────────────────────────

export type BmadEmptyHint =
  | { kind: 'migrating' }
  | { kind: 'v7'; version: string | null }
  | { kind: 'spec-capable'; version: string | null }
  | { kind: 'classic' }

/** Which empty-state text applies (only used when the list is empty; T0699 B-4). */
export function bmadEmptyHint(detection: BmadDetection | null): BmadEmptyHint {
  if (!detection) return { kind: 'classic' }
  if (detection.migrating) return { kind: 'migrating' }
  if (detection.flows.includes('v7')) return { kind: 'v7', version: detection.version }
  if (detection.specCapable) return { kind: 'spec-capable', version: detection.version }
  return { kind: 'classic' }
}

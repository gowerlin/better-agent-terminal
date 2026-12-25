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
 *   manifest as well = migrating (still v7, `archive-v6/` never read).
 * - T1181: v7.3.0 ticket tree lists (`loadV7TicketTree`): epic containers = epics, `[[entry]]` + leaf files = tickets,
 *   status from the joined result file (upstream `tickets.py` `load_folder` / `join_plans`); bounded by
 *   `V7_MAX_CONTAINER_DEPTH` / `V7_MAX_FOLDERS` / `V7_MAX_FILES`. Rules and upstream file:line in
 *   docs/agent-guide/bmad-epics-workflow.md.
 *
 * Read-only: only `readText` / `listDir` of the given reader (the panel passes the proxied `fs:*` calls).
 * No electron / DOM import, no child process (`tickets.py` is never run).
 */
import yaml from 'js-yaml'
import {
  type BmadEpic,
  type BmadEpicGroup,
  type BmadSpecItem,
  type BmadStory,
  type BmadV7State,
  type EpicStatus,
  type StoryStatus,
  deriveEpicStatus,
  parseEpicsFile,
  specStatusToStoryStatus,
} from '../types/bmad-epic'
import {
  type BmadWorkflow,
  type V7WorkflowItem,
  PHASE_DEFINITIONS,
  buildBmadWorkflow,
  buildSpecWorkflowPhases,
  buildV7WorkflowPhases,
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

export type TomlScalar = string | number | boolean

function parseTomlScalar(value: string): TomlScalar | undefined {
  let m = value.match(/^"((?:[^"\\]|\\.)*)"\s*(#.*)?$/)
  if (m) return m[1].replace(/\\(["\\])/g, '$1')
  m = value.match(/^'([^']*)'\s*(#.*)?$/)
  if (m) return m[1]
  m = value.match(/^([+-]?\d[\d_]*)\s*(#.*)?$/)
  if (m) return Number(m[1].replace(/_/g, ''))
  m = value.match(/^(true|false)\s*(#.*)?$/)
  if (m) return m[1] === 'true'
  return undefined
}

/**
 * T1181: the arrays of tables of a v7 `tickets.toml` (`[[initiative]]` / `[[epic]]` / `[[entry]]`), in file order.
 * Same subset idea as `parseBmadToml`: only string / integer / boolean values on one line are kept
 * (`id`, `slug`, `type`, `title`, …); arrays, inline tables and multi-line strings are skipped
 * (multi-line string bodies are never read as keys). Keys before the first `[[…]]` (`next_id`) and
 * in plain `[table]`s are ignored.
 */
export function parseBmadTomlTables(text: string): Record<string, Array<Record<string, TomlScalar>>> {
  const out: Record<string, Array<Record<string, TomlScalar>>> = {}
  let current: Record<string, TomlScalar> | null = null
  let multiline: string | null = null
  for (const rawLine of text.replace(/^\uFEFF/, '').split(/\r?\n/)) {
    if (multiline) {
      if (rawLine.includes(multiline)) multiline = null
      continue
    }
    const line = rawLine.trim()
    if (!line || line.startsWith('#')) continue
    const arrayHeader = line.match(/^\[\[\s*([A-Za-z0-9_.-]+)\s*\]\]\s*(#.*)?$/)
    if (arrayHeader) {
      current = {}
      ;(out[arrayHeader[1]] ??= []).push(current)
      continue
    }
    if (/^\[[^[]/.test(line)) { current = null; continue }
    const kv = line.match(/^([A-Za-z0-9_-]+)\s*=\s*(.*)$/)
    if (!kv) continue
    const value = kv[2].trim()
    const quote = value.match(/^("""|''')/)
    if (quote) {
      if (!value.slice(3).includes(quote[1])) multiline = quote[1]
      continue
    }
    if (!current) continue
    const v = parseTomlScalar(value)
    if (v !== undefined) current[kv[1]] = v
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
  /** T1181: v7 only — what the ticket-tree load found (notes shown above the lists) */
  v7?: BmadV7Info
}

/** T1181: notes of a v7 ticket-tree load */
export interface BmadV7Info {
  /** `core.active_initiative` (relative to the output folder), null = not set */
  activeInitiative: string | null
  /** a container exists at `activeInitiative` (false when it is not set) */
  activeFound: boolean
  /** read limits that were reached (the lists show only what was read before) */
  truncated: Array<'depth' | 'folders' | 'files'>
  /** result / leaf files that could not be joined to a ticket, or carry a status upstream does not know */
  problems: number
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
  /** T1181: `[core] active_initiative` of the merged TOML layers (v7; relative to the output folder) */
  activeInitiative: string | null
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
      version: null, hasV6Manifest: false, v7Markers: v7.markers, v7Version: v7.version, activeInitiative: null,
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
  // T1181: upstream reads `active_initiative` from the merged central config (`tickets.py`
  // `resolve_active_initiative`); it is usually written to `custom/config.user.toml` (`initiative.md:3`)
  const merged = mergeToml([t1, t2, t3, t4].map(t => (t === null ? null : parseBmadToml(t))))
  const active = merged.core?.active_initiative?.trim()
  return {
    paths: resolveBmadPaths(ws, { tomlLayers: [t1, t2, t3, t4], bmmYaml, coreYaml, specSkillLayers: [s1, s2] }),
    version: parseManifestVersion(manifest),
    hasV6Manifest: manifest !== null,
    v7Markers: v7.markers,
    v7Version: v7.version,
    activeInitiative: active ? active : null,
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
    // T1181: the ticket tree (T0699 B-4 v7). Migrating: v7 wins, `archive-v6/` is never read.
    const tree = await loadV7TicketTree(reader, read, paths.outputFolder, outputEntries, config.activeInitiative)
    detection.v7 = tree.info
    return { detection, epics: tree.epics, workflow: tree.workflow, readErrors }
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
  // (BUILT / DROPPED are v7 only and never occur here)
  const order: Record<StoryStatus, number> = { TODO: 0, IN_PROGRESS: 1, REVIEW: 2, DONE: 3, BLOCKED: 4, BUILT: 2, DROPPED: 5 }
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

// ─── T1181: v7.3.0 ticket tree ───────────────────────────────────────────────

/**
 * Read limits of one ticket-tree load. Every list / read is a proxied `fs:*` call (remote workspaces go
 * over the network), and the load runs on each refresh, so a large tree must not hold up the panel.
 * When a limit is reached the load stops reading that kind and the tabs say so in one line.
 *
 * - depth 3: program → initiative → epic is the deepest upstream layout (`docs/reference/ticket-tree.md:14-43`);
 *   a container folder deeper than that is not part of any layout.
 * - 300 folders: container folders and their `tickets/` folders (2 lists per container), i.e. about
 *   150 containers — far above a real initiative (a handful of epics).
 * - 1,000 files: every `.md` in a `tickets/` folder is read for its frontmatter (a result file is
 *   joined by its `ticket` key, not by its name), about 500 tickets with a result file each.
 */
export const V7_MAX_CONTAINER_DEPTH = 3
export const V7_MAX_FOLDERS = 300
export const V7_MAX_FILES = 1000

/** `tickets.py:61` `STATUSES` */
const V7_STATUSES = new Set(['draft', 'ready-for-dev', 'in-progress', 'in-review', 'built', 'done', 'blocked', 'dropped'])
/** `tickets.py:64-74` `STATE_OF` (board state of a status) */
const V7_STATE_OF: Record<string, BmadV7State> = {
  '': 'backlog', draft: 'backlog', 'ready-for-dev': 'backlog',
  'in-progress': 'in-progress', blocked: 'in-progress',
  'in-review': 'review', built: 'review',
  done: 'done', dropped: 'dropped',
}
/** `tickets.py:62` `STATES` (a leaf file's `tracker_status` replaces the state) */
const V7_BOARD = new Set<string>(['backlog', 'in-progress', 'review', 'done', 'dropped'])
const V7_LEAF_TYPES = new Set(['story', 'spike', 'bug'])
/** `tickets.py:78` `NAME_RE` */
const V7_LEAF_NAME = /^(story|spike|bug)-.+\.md$/

interface V7Ticket {
  id: string | null
  file: string | null
  type: string
  title: string
  status: string
  rawStatus: string
  state: BmadV7State
  trackerStatus: string
  blockedReason: string
  leafPath?: string
  resultPath?: string
}

/** An id as `tickets.py` `_id` compares it: a number, or letters and digits; `6` and `"6"` are one id. */
function v7Id(value: unknown): string | null {
  if (typeof value === 'number' && Number.isInteger(value)) return String(value)
  if (typeof value === 'string' && /^[0-9A-Za-z]+$/.test(value) && value !== 'true' && value !== 'false') {
    return /^\d+$/.test(value) ? String(Number(value)) : value
  }
  return null
}

function v7Str(v: unknown): string {
  return typeof v === 'string' ? v.trim() : typeof v === 'number' ? String(v) : ''
}

export function v7StoryStatus(state: BmadV7State, status: string): StoryStatus {
  switch (state) {
    case 'planned': case 'backlog': return 'TODO'
    case 'in-progress': return status === 'blocked' ? 'BLOCKED' : 'IN_PROGRESS'
    // `built` ≠ `done`: Amelia writes `built`, only Sofia / an orchestrator writes `done` (ticket-tree.md:180-181)
    case 'review': return status === 'built' ? 'BUILT' : 'REVIEW'
    case 'done': return 'DONE'
    case 'dropped': return 'DROPPED'
  }
}

/** container `status` (`tickets.py:63` `CONTAINER_STATUSES`; absent = not started) */
function v7EpicStatus(raw: string): EpicStatus {
  switch (raw) {
    case 'in-progress': return 'IN_PROGRESS'
    case 'done': return 'DONE'
    case 'dropped': return 'DROPPED'
    default: return 'NOT_STARTED'
  }
}

interface V7Ctx {
  list(path: string): Promise<BmadDirEntry[]>
  readFile(path: string): Promise<string | null>
  problems: number
  truncated: Set<'depth' | 'folders' | 'files'>
}

/**
 * One folder's tickets, as `tickets.py` `load_folder` / `join_plans` (`:315-466`) build them:
 * every `[[entry]]` in build order (a bare entry is `planned`), joined to its leaf file by the leaf's
 * frontmatter `id`, then leaf files the breakdown does not list; then every other `.md` with a `ticket`
 * key is a result file (legacy plan), joined by that key (an entry id, or a leaf file's stem) — its name
 * does not matter. A status upstream does not know reads as `blocked` (as `join_plans` does) and counts
 * as a problem; so does a result file that names no ticket (skipped) or a second one for a ticket.
 */
async function loadV7Folder(ctx: V7Ctx, dir: string, entries: readonly BmadDirEntry[], breakdown: ReadonlyArray<Record<string, TomlScalar>>): Promise<V7Ticket[]> {
  const rows: V7Ticket[] = []
  const byId = new Map<string, V7Ticket>()
  for (const e of breakdown) {
    const id = v7Id(e.id)
    if (id === null || byId.has(id)) { ctx.problems++; continue }
    const row: V7Ticket = { id, file: null, type: v7Str(e.type) || 'story', title: v7Str(e.title), status: '', rawStatus: '', state: 'planned', trackerStatus: '', blockedReason: '' }
    byId.set(id, row)
    rows.push(row)
  }
  const names = entries.filter(e => !e.isDirectory && /\.md$/i.test(e.name)).map(e => e.name).sort()
  const texts = await Promise.all(names.map(n => ctx.readFile(`${dir}/${n}`)))
  const unlisted: V7Ticket[] = []
  const stray: V7Ticket[] = []
  const plans: Array<{ name: string; fm: Record<string, unknown> }> = []
  const setStatus = (row: V7Ticket, raw: string) => {
    row.rawStatus = raw
    if (V7_STATUSES.has(raw) || raw === '') {
      row.status = raw
    } else {
      ctx.problems++
      row.status = 'blocked'
    }
    row.state = (V7_BOARD.has(row.trackerStatus) ? row.trackerStatus as BmadV7State : null) ?? V7_STATE_OF[row.status]
  }
  for (const [i, name] of names.entries()) {
    const text = texts[i]
    if (text === null) continue
    const fm = readFrontmatter(text)
    if (!fm) continue
    const type = v7Str(fm.type)
    if (!V7_LEAF_TYPES.has(type)) {
      if ('ticket' in fm) plans.push({ name, fm })
      continue
    }
    const id = v7Id(fm.id)
    let row = id !== null ? byId.get(id) : undefined
    if (row && row.file) { ctx.problems++; continue } // two leaf files with one id
    if (!row) {
      row = { id, file: null, type, title: '', status: '', rawStatus: '', state: 'backlog', trackerStatus: '', blockedReason: '' }
      if (id === null) stray.push(row)
      else { byId.set(id, row); unlisted.push(row) }
    }
    row.file = name
    row.type = type
    row.leafPath = `${dir}/${name}`
    row.title = v7Str(fm.title) || row.title
    row.trackerStatus = v7Str(fm.tracker_status)
    row.blockedReason = v7Str(fm.blocked_reason)
    setStatus(row, v7Str(fm.status))
  }
  unlisted.sort((a, b) => {
    const an = /^\d+$/.test(a.id ?? ''), bn = /^\d+$/.test(b.id ?? '')
    if (an !== bn) return an ? -1 : 1
    return an ? Number(a.id) - Number(b.id) : (a.id ?? '').localeCompare(b.id ?? '')
  })
  const all = [...rows, ...unlisted, ...stray]
  const joined = new Set<V7Ticket>()
  for (const { name, fm } of plans) {
    const ticket = fm.ticket
    const id = v7Id(ticket)
    let row = id !== null ? all.find(r => r.id === id) : undefined
    if (!row && typeof ticket === 'string' && ticket) row = all.find(r => r.file === `${ticket}.md`)
    if (!row || joined.has(row)) { ctx.problems++; continue }
    joined.add(row)
    row.resultPath = `${dir}/${name}`
    row.blockedReason = v7Str(fm.blocked_reason)
    setStatus(row, v7Str(fm.status))
  }
  for (const r of all) {
    if (!r.title) r.title = r.file ? r.file.replace(/\.md$/i, '') : r.id ?? ''
  }
  return all
}

function v7Story(t: V7Ticket, epicId: string | null): BmadStory {
  const ref = t.id === null ? (t.file ?? '').replace(/\.md$/i, '') : epicId ? `${epicId}.${t.id}` : t.id
  return {
    id: ref,
    title: t.title,
    status: v7StoryStatus(t.state, t.status),
    ...(t.rawStatus ? { rawStatus: t.rawStatus } : {}),
    ...(t.leafPath ?? t.resultPath ? { path: t.leafPath ?? t.resultPath } : {}),
    ...(!t.leafPath && !t.resultPath ? { noFile: true } : {}),
    ticketType: t.type,
    v7State: t.state,
    ...(t.resultPath ? { resultPath: t.resultPath } : {}),
    ...(t.blockedReason ? { blockedReason: t.blockedReason } : {}),
  }
}

/** A Workflow row opens the result file (where the status lives), else the leaf file (the Epics tab opens the leaf) */
function v7Item(t: V7Ticket, ref: string, dirLabel: string, fallbackPath: string): V7WorkflowItem {
  const file = t.resultPath ?? t.leafPath
  return {
    name: file ? `${dirLabel}/${file.split('/').pop()}` : `${dirLabel}/tickets.toml · ${ref}`,
    title: `${ref} · ${t.title}`,
    path: file ?? fallbackPath,
    status: v7StoryStatus(t.state, t.status),
    ...(t.rawStatus ? { rawStatus: t.rawStatus } : {}),
    state: t.state,
  }
}

/** Child container folders of a `tickets/` folder, in `[[…]]` build order (by `slug`), then the rest by name (`tickets.py:533-535`) */
function orderedChildren(entries: readonly BmadDirEntry[], prefix: 'epic' | 'initiative', listed: ReadonlyArray<Record<string, TomlScalar>>): string[] {
  const order = listed.map(e => v7Str(e.slug))
  return entries
    .filter(e => e.isDirectory && e.name.startsWith(`${prefix}-`) && e.name !== 'archive-v6')
    .map(e => e.name)
    .sort((a, b) => {
      const ia = order.indexOf(a), ib = order.indexOf(b)
      const ka = ia === -1 ? order.length : ia, kb = ib === -1 ? order.length : ib
      return ka - kb || a.localeCompare(b)
    })
}

interface V7Container {
  name: string
  path: string
  /** relative to the output folder */
  rel: string
  title: string
  status: string
  mdPath: string | null
  ticketsPath: string
  tickets: BmadDirEntry[]
  tables: Record<string, Array<Record<string, TomlScalar>>>
}

async function readV7Container(ctx: V7Ctx, path: string, rel: string): Promise<V7Container | null> {
  const name = path.split('/').pop() ?? path
  const entries = await ctx.list(path)
  const hasMd = entries.some(e => !e.isDirectory && e.name === `${name}.md`)
  const hasTickets = entries.some(e => e.isDirectory && e.name === 'tickets')
  // `tickets.py` `_child_container_target` / `top_level_containers`: a container has its own file or a breakdown
  if (!hasMd && !hasTickets) return null
  const mdPath = hasMd ? `${path}/${name}.md` : null
  const text = mdPath ? await ctx.readFile(mdPath) : null
  const fm = text ? readFrontmatter(text) : null
  const ticketsPath = `${path}/tickets`
  const tickets = hasTickets ? await ctx.list(ticketsPath) : []
  const toml = tickets.some(e => !e.isDirectory && e.name === 'tickets.toml') ? await ctx.readFile(`${ticketsPath}/tickets.toml`) : null
  return {
    name, path, rel, mdPath, ticketsPath, tickets,
    title: v7Str(fm?.title) || (text ? firstHeading(text) : undefined) || name,
    status: v7Str(fm?.status),
    tables: toml ? parseBmadTomlTables(toml) : {},
  }
}

export interface V7TicketTree {
  epics: BmadEpic[]
  workflow: BmadWorkflow
  info: BmadV7Info
}

/**
 * T1181: the v7.3.0 ticket tree under `{output_folder}` (T0699 B-1 v7 / B-4 v7; upstream rules in
 * docs/agent-guide/bmad-epics-workflow.md). Epics tab: one row per `epic-*` container (top-level, in an
 * initiative, in a program's initiative), grouped by its initiative, the `core.active_initiative` group
 * first; an initiative that holds its own `[[entry]]` tickets gets one row too. Workflow tab: the same
 * tickets by board state, then `backlog/` and the work outside the ticket tree.
 */
export async function loadV7TicketTree(
  reader: BmadReader,
  read: (path: string) => Promise<string | null>,
  outputFolder: string,
  outputEntries: readonly BmadDirEntry[],
  activeInitiativeRaw: string | null,
): Promise<V7TicketTree> {
  let folders = 0
  let files = 0
  const ctx: V7Ctx = {
    problems: 0,
    truncated: new Set(),
    async list(path) {
      if (folders >= V7_MAX_FOLDERS) { ctx.truncated.add('folders'); return [] }
      folders++
      return reader.listDir(path)
    },
    async readFile(path) {
      if (files >= V7_MAX_FILES) { ctx.truncated.add('files'); return null }
      files++
      return read(path)
    },
  }
  const active = activeInitiativeRaw
    ? normalizeSlashes(activeInitiativeRaw).replace(/^\.\//, '').replace(/\/tickets$/, '') || null
    : null
  const visited = new Set<string>()
  const epics: BmadEpic[] = []
  // Workflow rows of each epic row (by its key), from the same tickets as its stories
  const itemsByEpic = new Map<string, V7WorkflowItem[]>()
  const isCurrent = (rel: string) => !!active && (rel === active || rel.startsWith(`${active}/`) || active.startsWith(`${rel}/`))

  const addEpic = async (c: V7Container, group: BmadEpicGroup, epicId: string | null, direct: boolean) => {
    const tickets = await loadV7Folder(ctx, c.ticketsPath, c.tickets, c.tables.entry ?? [])
    const stories = tickets.map(t => v7Story(t, direct ? null : epicId))
    const key = direct ? `v7:${c.rel}#direct` : `v7:${c.rel}`
    itemsByEpic.set(key, tickets.map((t, i) => v7Item(t, stories[i].id, `${c.rel}/tickets`, `${c.ticketsPath}/tickets.toml`)))
    epics.push({
      id: epics.length + 1,
      title: c.title,
      description: '',
      stories,
      status: v7EpicStatus(c.status),
      key,
      badge: direct ? 'I' : epicId ? `E${epicId}` : 'E',
      source: 'v7',
      folder: c.rel,
      ...(c.mdPath ? { path: c.mdPath } : {}),
      group,
      ...(direct ? { direct: true } : {}),
      ...(c.status ? { rawStatus: c.status } : {}),
    })
  }

  const visit = async (path: string, rel: string, depth: number, labels: string[]) => {
    const c = await readV7Container(ctx, path, rel)
    if (!c) return
    visited.add(rel)
    if (c.name.startsWith('epic-')) {
      // a top-level standalone epic (epics inside a container are read below, with their parent's group)
      await addEpic(c, { key: '', label: '', path: '', current: false }, null, false)
      return
    }
    // program / initiative: child initiatives (program, legacy parent initiative) and epics
    const childLabels = [...labels, c.title]
    const children = [
      ...orderedChildren(c.tickets, 'initiative', c.tables.initiative ?? []),
      ...orderedChildren(c.tickets, 'epic', c.tables.epic ?? []),
    ]
    if (children.length > 0 && depth >= V7_MAX_CONTAINER_DEPTH) { ctx.truncated.add('depth'); return }
    const group: BmadEpicGroup = { key: rel, label: childLabels.join(' › '), path: rel, current: false }
    if ((c.tables.entry?.length ?? 0) > 0 || c.tickets.some(e => !e.isDirectory && V7_LEAF_NAME.test(e.name))) {
      await addEpic(c, group, null, true)
    }
    const epicIds = new Map((c.tables.epic ?? []).map(e => [v7Str(e.slug), v7Id(e.id)]))
    for (const child of children) {
      const childPath = `${c.ticketsPath}/${child}`
      const childRel = `${rel}/tickets/${child}`
      if (child.startsWith('epic-')) {
        const ec = await readV7Container(ctx, childPath, childRel)
        if (!ec) continue
        visited.add(childRel)
        await addEpic(ec, group, epicIds.get(child) ?? null, false)
      } else {
        await visit(childPath, childRel, depth + 1, childLabels)
      }
    }
  }

  // Top-level containers in name order (`tickets.py:1463-1471` `top_level_containers`); never `archive-v6/`
  const top = outputEntries.filter(e => e.isDirectory && V7_CONTAINER.test(e.name)).map(e => e.name).sort((a, b) => a.localeCompare(b))
  for (const name of top) await visit(`${outputFolder}/${name}`, name, 1, [])

  // Groups: the `active_initiative` one first, otherwise in tree order
  for (const e of epics) {
    if (!e.group) continue
    e.group.current = e.group.path === '' ? !!active && e.folder === active : isCurrent(e.group.path)
  }
  const ordered = [...epics.filter(e => e.group?.current), ...epics.filter(e => !e.group?.current)]
  ordered.forEach((e, i) => { e.id = i + 1 })

  // `{output_folder}/backlog/`: standalone tickets (leaf files and their result files directly in it)
  const backlogItems: V7WorkflowItem[] = []
  if (outputEntries.some(e => e.isDirectory && e.name === 'backlog')) {
    const backlogPath = `${outputFolder}/backlog`
    const entries = await ctx.list(backlogPath)
    const toml = entries.some(e => !e.isDirectory && e.name === 'tickets.toml') ? await ctx.readFile(`${backlogPath}/tickets.toml`) : null
    const tickets = await loadV7Folder(ctx, backlogPath, entries, toml ? parseBmadTomlTables(toml).entry ?? [] : [])
    for (const t of tickets) {
      const ref = t.file ? t.file.replace(/\.md$/i, '') : t.id ?? ''
      backlogItems.push(v7Item(t, ref, 'backlog', `${backlogPath}/tickets.toml`))
    }
  }

  // Outside the ticket tree: `{initiative_folder}/spec-<slug>.md` (Amelia `references/spec.md:30`) and result files
  // there (`finalize.md:6`: `<stem>-result.md` beside an input in the folder, `<slug>-result.md` for other inputs)
  const unticketed: V7WorkflowItem[] = []
  const initiativeFolder = active ? `${outputFolder}/${active}` : outputFolder
  const initiativeName = initiativeFolder.split('/').pop() ?? ''
  const own = initiativeFolder === outputFolder ? outputEntries : await ctx.list(initiativeFolder)
  const isResult = (n: string) => /-(result|plan)\.md$/i.test(n)
  const fileNames = own.filter(e => !e.isDirectory && /\.md$/i.test(e.name)).map(e => e.name).sort()
  const specs = fileNames.filter(n => /^spec-.+\.md$/i.test(n) && !isResult(n))
  // the container's own parent result file (`epic-<slug>-result.md`, ticket-tree.md:172) is not unticketed work
  const results = fileNames.filter(n => isResult(n) && n !== `${initiativeName}-result.md` && n !== `${initiativeName}-plan.md`)
  const resultTexts = new Map<string, Record<string, unknown> | null>()
  for (const n of results) {
    const text = await ctx.readFile(`${initiativeFolder}/${n}`)
    resultTexts.set(n, text ? readFrontmatter(text) : null)
  }
  const used = new Set<string>()
  const pushUnticketed = (name: string, title: string, path: string, rawStatus: string) => {
    const status = V7_STATUSES.has(rawStatus) || rawStatus === '' ? rawStatus : 'blocked'
    if (status !== rawStatus) ctx.problems++
    const state = V7_STATE_OF[status]
    unticketed.push({ name, title, path, status: v7StoryStatus(state, status), ...(rawStatus ? { rawStatus } : {}), state })
  }
  for (const spec of specs) {
    const stem = spec.replace(/\.md$/i, '')
    const slug = stem.replace(/^spec-/i, '')
    const pair = [`${stem}-result.md`, `${slug}-result.md`, `${stem}-plan.md`, `${slug}-plan.md`].find(n => resultTexts.has(n) && !used.has(n))
      ?? results.find(n => !used.has(n) && v7Str(resultTexts.get(n)?.source).replace(/\\/g, '/').endsWith(`/${spec}`))
    const specText = await ctx.readFile(`${initiativeFolder}/${spec}`)
    const specFm = specText ? readFrontmatter(specText) : null
    const title = v7Str(specFm?.title) || (specText ? firstHeading(specText) : undefined) || stem
    if (pair) used.add(pair)
    const resultFm = pair ? resultTexts.get(pair) ?? null : null
    pushUnticketed(pair ? `${spec} → ${pair}` : spec, title, `${initiativeFolder}/${pair ?? spec}`, v7Str(resultFm?.status))
  }
  for (const n of results) {
    if (used.has(n)) continue
    const fm = resultTexts.get(n) ?? null
    pushUnticketed(n, v7Str(fm?.title) || n.replace(/\.md$/i, ''), `${initiativeFolder}/${n}`, v7Str(fm?.status))
  }

  return {
    epics: ordered,
    workflow: buildV7WorkflowPhases({ tree: ordered.flatMap(e => itemsByEpic.get(e.key) ?? []), backlog: backlogItems, unticketed }),
    info: {
      activeInitiative: active,
      activeFound: !!active && visited.has(active),
      truncated: [...ctx.truncated],
      problems: ctx.problems,
    },
  }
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

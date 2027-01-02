// T1218 (PLAN-080, BAT side): acceptance on the INSTALLED build of the Decisions tab reading decision index archive
// files (T1195, `_archive/decisions/_decision-index-D<from>-D<to>.md` linked from the hot file's `## 封存` section) and of
// `ctDecisionIndexArchive: 1` in `terminal:whoami` / `bat_whoami` of a declared Tower. OPT-IN: skipped unless BAT_E2E_T1218=1.
//
//   $env:BAT_E2E_T1218='1'
//   $env:BAT_E2E_EXECUTABLE='C:/Program Files/BetterAgentTerminal/BetterAgentTerminal.exe'
//   $env:BAT_E2E_EXPECT_VERSION='0.8.5-pre.9'
//   npx playwright test e2e/t1218-acceptance-decision-index-archive.spec.ts
//
// Optional: BAT_E2E_T1218_CT_DIR = a real CT output (CT 6.17.0-pre.1 and later): a `_ct-workorders/` directory, or a
// project directory that has one. Its hot `_decision-log.md`, `_tower-state.md` and every file linked from `## 封存` that
// resolves inside `_ct-workorders/` are COPIED (read only) into the temp workspace; the expected values are then computed
// from those files (the repo's own parsers, src/types/decision-log.ts) instead of the constants of the made-up sample, and a
// case that the files cannot exercise (no duplicate id, no archived detail, ≤ 300 rows) is SKIP with the reason.
// Unset: a made-up sample (fake decisions only) written by this spec:
//   ws1 `_ct-workorders/`: hot index D451–D520 + D430 (also in the index archive, title HOT-D430), `## 封存` links to
//       `_archive/decisions/_decision-index-D001-D450.md` (two lines of text, one `| ID | 日期 | 決策 | 相關工單 |` table,
//       newest first, three-digit ids) and `_archive/decisions/_decision-log-D001-D450.md` (details of D200 and a merged
//       heading `### D300～D305`; none for D150); the hot file has the detail of D510.
//   ws2 `_ct-workorders/` (link edge cases, in both modes): hot index D101–D120, `## 封存` links to an index archive file
//       that does not exist and to `../x/_decision-index-D001-D010.md` (outside `_ct-workorders/`; the file exists with
//       rows D001–D010 titled T1218-ESCAPED-ROW, so reading it would show).
// Cases: ① badge = hot + archived rows (deduplicated by id), newest first; ② a decision only in the index archive is found
// by search; ③ an id in both → the hot row; ④ expanding archived decisions → the detail from the detail archive file, none
// → the "no detail" line; ⑤ a missing index archive file → the hot rows + one "cannot read" line; ⑥ a link leaving
// `_ct-workorders/` is not read; ⑦ more than 300 rows → "show more" until all rows, order unchanged; ⑧ in the isolated
// instance a shell tab that ran `bat-terminal.mjs --set-role tower --bat-contract 2` (installed helper) has
// `ctDecisionIndexArchive: 1` in `bat_whoami` (= `terminal:whoami` through the installed `bat-mcp.mjs`); the same tab before
// declaring and another tab never declared have no such key.
// Nothing outside the temp dir and the isolated runtime is read or written; the user's BAT is never touched.
// Evidence: `t1218-results.json` + screenshots in `%TEMP%/bat-t1218-shots/<version>-<YYYYMMDD-HHMMSS>/`. Windows host only.
import { test, expect, type Locator, type Page } from '@playwright/test'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { E2E_EXECUTABLE, REPO_ROOT, closeIsolated, launchIsolated, run, testLogger, type IsolatedInstance, type Log } from './fixtures/electron-isolation'
import { acceptanceShotsDir } from './fixtures/acceptance-shots'
import { expectedInstalledVersion } from './fixtures/installed-version'
import {
  DECISIONS_PAGE_SIZE,
  type DecisionEntry,
  decisionArchiveCandidates,
  extractDecisionDetail,
  mergeDecisionEntries,
  parseDecisionArchiveLinks,
  parseDecisionIndexArchive,
  parseDecisionIndexArchiveLinks,
  parseDecisionLog,
} from '../src/types/decision-log'

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type AnyApi = any

const ENABLED = process.env.BAT_E2E_T1218 === '1'
const RUN_TAG = 't1218'
const RUNTIME_MARK = `e2e-${RUN_TAG}`
const REAL_CT_DIR = process.env.BAT_E2E_T1218_CT_DIR ?? ''
const DROP_ENV = [/^(ANTHROPIC_|CLAUDE|OPENAI_|CODEX_)/i]
const WS1 = 'e2e-t1218-archive'
const WS2 = 'e2e-t1218-links'
const TOWER_TAB = 'e2e-t1218-tower'
const SHELL_TAB = 'e2e-t1218-shell'
const WS2_TAB = 'e2e-t1218-links-shell'
const MODERN = { _meta: { 'io.modelcontextprotocol/protocolVersion': '2026-07-28' } }

const shotsDir = () => acceptanceShotsDir(RUN_TAG)

// ── UI strings (the repo's locale files; unchanged for the Decisions tab since v0.8.5-pre.7) ──

const LOCALES = ['zh-TW', 'en', 'zh-CN'].map(l => JSON.parse(fs.readFileSync(path.join(REPO_ROOT, 'src', 'locales', `${l}.json`), 'utf8')) as Record<string, unknown>)
function texts(key: string, vars: Record<string, string | number> = {}): string[] {
  return LOCALES.map(root => key.split('.').reduce<unknown>((node, k) => (node && typeof node === 'object' ? (node as Record<string, unknown>)[k] : undefined), root))
    .filter((v): v is string => typeof v === 'string')
    .map(s => s.replace(/\{\{\s*(\w+)\s*\}\}/g, (_, k: string) => String(vars[k] ?? `{{${k}}}`)))
}
const isText = (key: string, value: string | null | undefined, vars: Record<string, string | number> = {}) => texts(key, vars).includes((value ?? '').trim())

// ── cases ──

type Verdict = 'PASS' | 'FAIL' | 'SKIP'
interface CaseResult { id: string; verdict: Verdict; ms: number; evidence: string[]; error?: string }
const allCases: CaseResult[] = []

function caseRecorder(log: Log, redact: (s: string) => string) {
  let current: string[] = []
  const ev = (line: string) => { const l = redact(line); current.push(l); log(`  ${l}`) }
  const runCase = async (id: string, fn: () => Promise<void | 'SKIP'>) => {
    const start = Date.now()
    const evidence: string[] = []
    const prev = current
    current = evidence
    log(`── ${id} ──`)
    let result: CaseResult
    try {
      const out = await fn()
      result = { id, verdict: out === 'SKIP' ? 'SKIP' : 'PASS', ms: Date.now() - start, evidence }
    } catch (e) {
      const error = redact((e instanceof Error ? e.message : String(e)).split('\n').slice(0, 6).join(' | ').slice(0, 600))
      log(`${id} FAIL: ${error}`)
      result = { id, verdict: 'FAIL', ms: Date.now() - start, evidence, error }
    } finally {
      current = prev
    }
    allCases.push(result!)
    log(`${id}: ${result!.verdict} (${result!.ms} ms)`)
  }
  return { ev, runCase }
}

async function shot(page: Page, name: string, target?: Locator): Promise<string> {
  const file = path.join(shotsDir(), name)
  if (target) await target.screenshot({ path: file }).catch(() => undefined)
  else await page.screenshot({ path: file }).catch(() => undefined)
  return fs.existsSync(file) ? name : `${name} (not written)`
}

// ── Windows processes ──

interface Proc { ProcessId: number; Name: string; CommandLine: string | null }

async function processTable(): Promise<Proc[]> {
  const out = await run('powershell.exe', [
    '-NoProfile', '-NonInteractive', '-Command',
    'Get-CimInstance Win32_Process | Select-Object ProcessId,Name,CommandLine | ConvertTo-Json -Compress',
  ], 60_000)
  return JSON.parse(out) as Proc[]
}

/** The user's own BAT processes: BetterAgentTerminal.exe not started by an e2e runtime. */
function userBatPids(table: Proc[]): number[] {
  return table.filter(p => p.Name.toLowerCase() === 'betteragentterminal.exe' && !(p.CommandLine ?? '').includes('--runtime=e2e-')).map(p => p.ProcessId).sort((a, b) => a - b)
}

// ── the sample (fake data) ──

const pad = (n: number) => String(n).padStart(3, '0')
const did = (n: number) => `D${pad(n)}`
const dateOf = (n: number) => new Date(Date.UTC(2025, 0, 1) + n * 86_400_000).toISOString().slice(0, 10)
const HOT_FROM = 451
const HOT_TO = 520
const ARCH_TO = 450
const DUP = 430
const SEARCH_ONLY_ARCHIVED = 123
const SEARCH_TOKEN = 'T1218-ONLY-IN-INDEX-ARCHIVE'
const DETAIL_ID = 200
const DETAIL_TOKEN = 'T1218-ARCHIVED-DETAIL-D200'
const MERGED_ID = 303
const MERGED_TOKEN = 'T1218-MERGED-DETAIL-D300-D305'
const NO_DETAIL_ID = 150
const HOT_DETAIL_ID = 510
const HOT_DETAIL_TOKEN = 'T1218-HOT-DETAIL-D510'
const INDEX_FILE = '_archive/decisions/_decision-index-D001-D450.md'
const DETAIL_FILE = '_archive/decisions/_decision-log-D001-D450.md'
const MISSING_INDEX = '_archive/decisions/_decision-index-D001-D100.md'
const ESCAPE_LINK = '../x/_decision-index-D001-D010.md'
const ESCAPED_TITLE = 'T1218-ESCAPED-ROW'

const TABLE_HEAD = '| ID | 日期 | 決策 | 相關工單 |\n|---|---|---|---|'
const row = (n: number, title: string) => `| ${did(n)} | ${dateOf(n)} | ${title} | T9${pad(n)} |`
const TOWER_STATE = '---\nschema_kind: tower-state\nsummary_version: 1\n---\n\n# 塔台狀態（T1218 樣本，假資料）\n'

function writeFile(file: string, text: string): void {
  fs.mkdirSync(path.dirname(file), { recursive: true })
  fs.writeFileSync(file, text, 'utf8')
}

function writeSample(ct: string): void {
  const hotRows: string[] = []
  for (let n = HOT_TO; n >= HOT_FROM; n--) hotRows.push(row(n, `T1218 樣本決策 ${did(n)}（熱檔）`))
  hotRows.push(row(DUP, `T1218 HOT-${did(DUP)} 熱檔版本`))
  writeFile(path.join(ct, '_tower-state.md'), TOWER_STATE)
  writeFile(path.join(ct, '_decision-log.md'), [
    '# 決策日誌（T1218 樣本，假資料）', '', TABLE_HEAD, ...hotRows, '',
    '## 封存', '',
    `- [D001～D450 索引](${INDEX_FILE})`,
    `- [D001～D450 詳細紀錄](${DETAIL_FILE})`, '',
    '## 詳細紀錄', '',
    `### ${did(HOT_DETAIL_ID)} ${dateOf(HOT_DETAIL_ID)} — T1218 樣本決策 ${did(HOT_DETAIL_ID)}（熱檔）`,
    `- **決策**：${HOT_DETAIL_TOKEN}（假資料）`, '',
  ].join('\n'))
  const archRows: string[] = []
  for (let n = ARCH_TO; n >= 1; n--) {
    const title = n === DUP ? `T1218 ARCHIVED-${did(n)} 索引封存版本`
      : n === SEARCH_ONLY_ARCHIVED ? `T1218 樣本決策 ${did(n)} ${SEARCH_TOKEN}`
        : `T1218 樣本決策 ${did(n)}（索引封存）`
    archRows.push(row(n, title))
  }
  writeFile(path.join(ct, INDEX_FILE), [
    '# 決策索引封存 D001～D450（T1218 樣本，假資料）',
    '> 已封存範圍的索引列；詳細紀錄見 `_decision-log-D001-D450.md`。', '',
    TABLE_HEAD, ...archRows, '',
  ].join('\n'))
  writeFile(path.join(ct, DETAIL_FILE), [
    '# 決策詳細紀錄封存 D001～D450（T1218 樣本，假資料）', '',
    `### ${did(DETAIL_ID)} ${dateOf(DETAIL_ID)} — T1218 樣本決策 ${did(DETAIL_ID)}`,
    `- **決策**：${DETAIL_TOKEN}（假資料）`, '', '---', '',
    `### D300～D305 ${dateOf(300)} — T1218 合併標題`,
    `- **決策**：${MERGED_TOKEN}（假資料）`, '',
  ].join('\n'))
}

function writeLinkSample(root: string): void {
  const ct = path.join(root, '_ct-workorders')
  const hotRows: string[] = []
  for (let n = 120; n >= 101; n--) hotRows.push(row(n, `T1218 連結樣本 ${did(n)}`))
  writeFile(path.join(ct, '_tower-state.md'), TOWER_STATE)
  writeFile(path.join(ct, '_decision-log.md'), [
    '# 決策日誌（T1218 連結樣本，假資料）', '', TABLE_HEAD, ...hotRows, '',
    '## 封存', '',
    `- [D001～D100 索引（檔案不存在）](${MISSING_INDEX})`,
    `- [D001～D010 索引（跑出 _ct-workorders）](${ESCAPE_LINK})`, '',
  ].join('\n'))
  const escaped: string[] = []
  for (let n = 10; n >= 1; n--) escaped.push(row(n, `${ESCAPED_TITLE} ${did(n)}`))
  writeFile(path.join(root, 'x', '_decision-index-D001-D010.md'), ['# 不該被讀到的索引（T1218）', '> 在 _ct-workorders 之外。', '', TABLE_HEAD, ...escaped, ''].join('\n'))
}

/** `BAT_E2E_T1218_CT_DIR`: the `_ct-workorders/` directory it names (itself, or `<dir>/_ct-workorders`). */
function realCtSource(dir: string): string {
  if (fs.existsSync(path.join(dir, '_decision-log.md'))) return dir
  const inner = path.join(dir, '_ct-workorders')
  if (fs.existsSync(path.join(inner, '_decision-log.md'))) return inner
  throw new Error('BAT_E2E_T1218_CT_DIR has no _decision-log.md (neither in it nor in its _ct-workorders/)')
}

/** Copies the hot file, `_tower-state.md` and the existing `## 封存` link targets (inside `_ct-workorders/` only). */
function copyRealCt(src: string, dst: string): string[] {
  const hot = fs.readFileSync(path.join(src, '_decision-log.md'), 'utf8')
  const copied = ['_decision-log.md']
  writeFile(path.join(dst, '_decision-log.md'), hot)
  if (fs.existsSync(path.join(src, '_tower-state.md'))) {
    fs.copyFileSync(path.join(src, '_tower-state.md'), path.join(dst, '_tower-state.md'))
    copied.push('_tower-state.md')
  } else writeFile(path.join(dst, '_tower-state.md'), TOWER_STATE)
  for (const link of parseDecisionArchiveLinks(hot)) {
    const from = path.join(src, ...link.path.split('/'))
    if (!fs.existsSync(from)) continue
    fs.mkdirSync(path.dirname(path.join(dst, ...link.path.split('/'))), { recursive: true })
    fs.copyFileSync(from, path.join(dst, ...link.path.split('/')))
    copied.push(link.path)
  }
  return copied
}

/** What the Decisions tab of ws1 should show: from the constants (sample) or computed from the copied files (real). */
interface Expected {
  mode: 'sample' | 'real'
  merged: DecisionEntry[]
  hotIds: Set<string>
  /** ② query and the ids it must list */
  searchQuery: string
  searchTarget: string
  searchCount: number
  /** ③ an id in the hot file and in an index archive file, with the hot title; null = none in the files */
  dup: { id: string; hotTitle: string; archivedTitle: string } | null
  /** ④ archived-only ids: with a detail (and a token in it), and without */
  detail: Array<{ id: string; token: string }>
  noDetail: string | null
  issues: number
}

function expectedFor(ct: string, mode: 'sample' | 'real'): Expected {
  const hotText = fs.readFileSync(path.join(ct, '_decision-log.md'), 'utf8')
  const hot = parseDecisionLog(hotText)
  const hotIds = new Set(hot.map(e => e.id))
  const archives: DecisionEntry[][] = []
  let issues = 0
  for (const link of parseDecisionIndexArchiveLinks(hotText)) {
    const file = path.join(ct, ...link.path.split('/'))
    if (fs.existsSync(file)) archives.push(parseDecisionIndexArchive(fs.readFileSync(file, 'utf8')))
    else issues++
  }
  const merged = mergeDecisionEntries(hot, archives)
  const countOf = (q: string) => merged.filter(d => d.title.toLowerCase().includes(q.toLowerCase()) || d.id.toLowerCase().includes(q.toLowerCase())).length
  if (mode === 'sample') {
    return {
      mode, merged, hotIds, searchQuery: SEARCH_TOKEN, searchTarget: did(SEARCH_ONLY_ARCHIVED), searchCount: 1,
      dup: { id: did(DUP), hotTitle: `T1218 HOT-${did(DUP)} 熱檔版本`, archivedTitle: `T1218 ARCHIVED-${did(DUP)} 索引封存版本` },
      detail: [{ id: did(DETAIL_ID), token: DETAIL_TOKEN }, { id: did(MERGED_ID), token: MERGED_TOKEN }],
      noDetail: did(NO_DETAIL_ID), issues,
    }
  }
  const archivedAll = archives.flat()
  const archivedOnly = merged.filter(d => !hotIds.has(d.id) && /^D\d+$/.test(d.id))
  const target = archivedOnly[0]
  const dupId = hot.find(h => archivedAll.some(a => a.id === h.id))
  const links = parseDecisionArchiveLinks(hotText)
  const fileText = new Map<string, string | null>()
  const textOf = (rel: string) => {
    if (!fileText.has(rel)) { const f = path.join(ct, ...rel.split('/')); fileText.set(rel, fs.existsSync(f) ? fs.readFileSync(f, 'utf8') : null) }
    return fileText.get(rel) ?? ''
  }
  const detail: Array<{ id: string; token: string }> = []
  let noDetail: string | null = null
  for (const d of archivedOnly.slice(0, 3000)) {
    if (detail.length >= 1 && noDetail) break
    if (extractDecisionDetail(hotText, d.id)) continue
    const found = decisionArchiveCandidates(links, d.id).map(c => extractDecisionDetail(textOf(c.path), d.id)).find(Boolean)
    if (found && detail.length < 1) detail.push({ id: d.id, token: found.split('\n')[0].trim() })
    if (!found && !noDetail) noDetail = d.id
  }
  return {
    mode, merged, hotIds,
    searchQuery: target?.id ?? '', searchTarget: target?.id ?? '', searchCount: target ? countOf(target.id) : 0,
    dup: dupId ? { id: dupId.id, hotTitle: dupId.title, archivedTitle: archivedAll.find(a => a.id === dupId.id)!.title } : null,
    detail, noDetail, issues,
  }
}

// ── UI ──

const activeView = (win: Page): Locator => win.locator('.workspace-container.active')
const decisionsView = (win: Page) => win.locator('.ct-decisions:visible')

async function openDecisions(win: Page): Promise<Locator> {
  const sidebarTab = win.locator('.right-sidebar-tab:visible', { hasText: /^(Tower|塔台)$/ })
  const collapsedBtn = win.locator('.right-sidebar-collapsed-btn:visible[title="Tower"], .right-sidebar-collapsed-btn:visible[title="塔台"]')
  const mainTab = activeView(win).locator('.workspace-tab-btn:visible', { hasText: /^(Tower|塔台)$/ })
  const opener = (await sidebarTab.count()) > 0 ? sidebarTab : (await collapsedBtn.count()) > 0 ? collapsedBtn : mainTab
  await opener.first().click()
  const ctPanel = win.locator('.ct-panel:visible')
  await expect(ctPanel).toHaveCount(1, { timeout: 30_000 })
  const names = texts('controlTower.tab.decisions')
  await ctPanel.locator('.ct-tabs .ct-tab').filter({ hasText: new RegExp(`^\\s*(${names.map(n => n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})\\s*$`) }).first().click()
  await expect(decisionsView(win)).toHaveCount(1, { timeout: 30_000 })
  return decisionsView(win)
}

const badgeCount = async (view: Locator) => Number(/(\d+)/.exec((await view.locator('.ct-decision-badge').textContent()) ?? '')?.[1] ?? -1)
const shownIds = (view: Locator) => view.locator('.ct-decision-item .ct-decision-id').allTextContents()
const countLine = async (view: Locator) => ((await view.locator('[data-testid="decision-count"]').count()) ? ((await view.locator('[data-testid="decision-count"]').textContent()) ?? '').trim() : '')
const readErrors = async (view: Locator) => (await view.locator('.ct-read-error').allTextContents()).map(s => s.trim())

async function setSearch(view: Locator, q: string): Promise<void> {
  await view.locator('.ct-decision-search').fill(q)
}

/** The row of `id` (search by id first so it is drawn), expanded; returns its detail text / no-detail line. */
async function expand(view: Locator, id: string): Promise<{ kind: 'detail' | 'none'; text: string; titles: string[] }> {
  await setSearch(view, id)
  const item = view.locator('.ct-decision-item').filter({ has: view.page().locator('.ct-decision-id', { hasText: new RegExp(`^${id}$`) }) }).first()
  await expect(item).toBeVisible({ timeout: 15_000 })
  await item.locator('.ct-decision-header').click()
  const detail = item.locator('.ct-decision-detail')
  await expect(detail).toBeVisible({ timeout: 15_000 })
  await expect(detail.locator('.ct-decision-loading-detail')).toHaveCount(0, { timeout: 15_000 })
  const md = detail.locator('.ct-decision-markdown')
  const titles = await view.locator('.ct-decision-item .ct-decision-title').allTextContents()
  if (await md.count()) return { kind: 'detail', text: ((await md.textContent()) ?? '').trim(), titles }
  return { kind: 'none', text: ((await detail.locator('.ct-decision-no-detail').textContent()) ?? '').trim(), titles }
}

// ── ⑧: helpers run inside a tab of the isolated instance (that tab's own BAT_* env, the installed helpers) ──

/** One-shot job runner: `node runner.mjs <jobs> <name>` runs `<jobs>/<name>.json` ({ steps }) and writes `<name>.res.json`. */
const RUNNER = `
import fs from 'node:fs'
import path from 'node:path'
import { spawn } from 'node:child_process'
const env = process.env
function helper(step) {
  return new Promise(resolve => {
    const child = spawn(process.execPath, [path.join(env.BAT_HELPER_DIR, step.script), ...step.args], { env, windowsHide: true })
    let stdout = '', stderr = ''
    child.stdout.on('data', d => { stdout += d })
    child.stderr.on('data', d => { stderr += d })
    child.on('close', code => resolve({ kind: 'helper', code, stdout, stderr }))
    child.stdin.end('')
  })
}
function mcp(step) {
  return new Promise(resolve => {
    const out = { kind: 'mcp', replies: [], stderr: '' }
    const child = spawn(process.execPath, [path.join(env.BAT_HELPER_DIR, 'bat-mcp.mjs')], { env, stdio: ['pipe', 'pipe', 'pipe'], windowsHide: true })
    const timer = setTimeout(() => { out.stderr += 'runner timeout'; child.kill() }, 60000)
    let buf = '', i = 0
    const next = () => { if (i >= step.requests.length) { child.stdin.end(); return } child.stdin.write(JSON.stringify({ jsonrpc: '2.0', id: i, ...step.requests[i] }) + '\\n'); i++ }
    child.stdout.on('data', d => { buf += d; let nl; while ((nl = buf.indexOf('\\n')) !== -1) { const line = buf.slice(0, nl); buf = buf.slice(nl + 1); try { out.replies.push(JSON.parse(line)) } catch {} next() } })
    child.stderr.on('data', d => { out.stderr += d })
    child.on('exit', code => { clearTimeout(timer); out.code = code; resolve(out) })
    next()
  })
}
const [jobs, name] = process.argv.slice(2)
const job = JSON.parse(fs.readFileSync(path.join(jobs, name + '.json'), 'utf8'))
const results = { terminalId: env.BAT_TERMINAL_ID || null, helperDir: env.BAT_HELPER_DIR || null, steps: [] }
for (const step of job.steps) results.steps.push(step.kind === 'mcp' ? await mcp(step) : await helper(step))
fs.writeFileSync(path.join(jobs, name + '.res.json.tmp'), JSON.stringify(results))
fs.renameSync(path.join(jobs, name + '.res.json.tmp'), path.join(jobs, name + '.res.json'))
process.stdout.write('t1218 job ' + name + ' done\\n')
`
const WHOAMI_STEP = { kind: 'mcp', requests: [
  { method: 'server/discover', params: MODERN },
  { method: 'tools/call', params: { name: 'bat_whoami', arguments: {}, ...MODERN } },
] }
const DECLARE_STEP = { kind: 'helper', script: 'bat-terminal.mjs', args: ['--set-role', 'tower', '--bat-contract', '2'] }
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const whoamiOf = (r: AnyApi): Record<string, unknown> | null => r?.replies?.[1]?.result?.structuredContent ?? null
const slash = (p: string) => p.split(path.sep).join('/')

interface JobResult { terminalId: string | null; helperDir: string | null; steps: AnyApi[] }

async function runJob(win: Page, tabId: string, jobs: string, name: string, steps: unknown[]): Promise<JobResult> {
  fs.writeFileSync(path.join(jobs, `${name}.json`), JSON.stringify({ steps }))
  const res = path.join(jobs, `${name}.res.json`)
  const line = `node "${slash(path.join(jobs, 'runner.mjs'))}" "${slash(jobs)}" ${name}\r`
  await win.evaluate(({ id, line }) => (window as AnyApi).electronAPI.pty.write(id, line), { id: tabId, line })
  await expect.poll(() => fs.existsSync(res), { timeout: 90_000 }).toBe(true)
  return JSON.parse(fs.readFileSync(res, 'utf8')) as JobResult
}

const whoamiSummary = (w: Record<string, unknown> | null) => w
  ? `role ${JSON.stringify(w.role)}, towerContract ${JSON.stringify(w.towerContract)}, ctDecisionIndexArchive ${'ctDecisionIndexArchive' in w ? JSON.stringify(w.ctDecisionIndexArchive) : '(no key)'}, ctReadLimitBytes ${'ctReadLimitBytes' in w ? JSON.stringify(w.ctReadLimitBytes) : '(no key)'}`
  : 'no whoami result'

// ── suite ──

test.skip(!ENABLED, 'opt-in: set BAT_E2E_T1218=1 (T1218)')
test.skip(process.platform !== 'win32', 'Windows host only')

let userBatBefore: number[] = []

test.beforeAll(async () => {
  fs.mkdirSync(shotsDir(), { recursive: true })
  userBatBefore = userBatPids(await processTable())
})

test.afterAll(async () => {
  const log = (m: string) => console.log(`[t1218] ${m}`)
  const table = await processTable()
  const userBatAfter = userBatPids(table)
  const stillRunning = userBatBefore.filter(p => userBatAfter.includes(p))
  log(`the user's BAT processes: ${userBatBefore.length} before, ${stillRunning.length} of them still running after${stillRunning.length === userBatBefore.length ? ' (untouched)' : ' — SOME ENDED'}`)
  const ours = table.filter(p => (p.CommandLine ?? '').includes(RUNTIME_MARK) || (p.CommandLine ?? '').includes(`bat-${RUN_TAG}-`))
  log(`processes with --runtime=${RUNTIME_MARK}* or a bat-${RUN_TAG}- work dir: ${ours.length}`)
  const appData = process.env.APPDATA || path.join(os.homedir(), 'AppData', 'Roaming')
  const dirs = fs.readdirSync(appData).filter(n => n.toLowerCase().includes(RUN_TAG))
  log(`*${RUN_TAG}* directories under <appData>: ${dirs.length}${dirs.length ? ` ${JSON.stringify(dirs)}` : ''}`)
  const temps = fs.readdirSync(os.tmpdir()).filter(n => n.toLowerCase().startsWith(`bat-${RUN_TAG}-`) && n.toLowerCase() !== `bat-${RUN_TAG}-shots`)
  log(`<temp>/bat-${RUN_TAG}-* work dirs left: ${temps.length}`)
  const file = path.join(shotsDir(), 't1218-results.json')
  const results = {
    underTest: E2E_EXECUTABLE ? 'installed' : 'source build',
    sample: REAL_CT_DIR ? 'BAT_E2E_T1218_CT_DIR (copied)' : 'made-up sample',
    userBat: { before: userBatBefore.length, stillRunning: stillRunning.length },
    leftovers: { processes: ours.length, appDataDirs: dirs, tempDirs: temps.length },
    cases: allCases,
  }
  try { fs.writeFileSync(file, JSON.stringify(results, null, 2)) } catch { /* evidence only */ }
  log(`results: ${file.split(os.homedir()).join('<home>')}`)
  for (const c of allCases) log(`${c.id}: ${c.verdict}${c.error ? ` — ${c.error}` : ''}`)
  expect(stillRunning.length, "the user's BAT processes are untouched").toBe(userBatBefore.length)
  expect(ours.length, `no ${RUNTIME_MARK} process left`).toBe(0)
  expect(dirs, `no *${RUN_TAG}* runtime directory left`).toEqual([])
  expect(temps, 'no work dir left').toEqual([])
})

test('T1218: Decisions tab reads decision index archive files; ctDecisionIndexArchive of a declared Tower', async () => {
  test.setTimeout(420_000)
  const log = testLogger(RUN_TAG)
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), `bat-${RUN_TAG}-`))
  const redact = (s: string) => s.split(tmp).join('<temp>').split(slash(tmp)).join('<temp>').split(os.homedir()).join('<home>')
  const { ev, runCase } = caseRecorder(log, redact)
  const expectedVersion = expectedInstalledVersion(E2E_EXECUTABLE)
  log(`under test: ${E2E_EXECUTABLE ? 'installed build' : 'source build'}; expected version ${expectedVersion.version ?? 'none'} (${expectedVersion.source})`)
  expect(expectedVersion.version, 'the version under test (BAT_E2E_EXPECT_VERSION or the installed resources/package.json)').not.toBeNull()

  const ws1 = path.join(tmp, 'ws-archive')
  const ws2 = path.join(tmp, 'ws-links')
  const ct1 = path.join(ws1, '_ct-workorders')
  const jobs = path.join(tmp, 'jobs')
  fs.mkdirSync(jobs, { recursive: true })
  fs.writeFileSync(path.join(jobs, 'runner.mjs'), RUNNER)
  let inst: IsolatedInstance | undefined
  try {
    if (REAL_CT_DIR) {
      const copied = copyRealCt(realCtSource(REAL_CT_DIR), ct1)
      log(`sample: BAT_E2E_T1218_CT_DIR, copied ${copied.length} files: ${JSON.stringify(copied)}`)
    } else {
      writeSample(ct1)
      log(`sample: made-up (hot D${HOT_FROM}–D${HOT_TO} + ${did(DUP)}, index archive ${INDEX_FILE} D001–D${ARCH_TO}, detail archive ${DETAIL_FILE})`)
    }
    writeLinkSample(ws2)
    const exp = expectedFor(ct1, REAL_CT_DIR ? 'real' : 'sample')
    log(`expected (${exp.mode}): ${exp.merged.length} rows (hot ${exp.hotIds.size}), newest ${exp.merged[0]?.id}, oldest ${exp.merged.at(-1)?.id}, index archive issues ${exp.issues}`)
    if (exp.mode === 'sample') {
      expect(exp.merged.length, 'the sample: 70 hot + 450 archived, D430 once').toBe(HOT_TO - HOT_FROM + 1 + ARCH_TO)
    }

    inst = await launchIsolated(RUN_TAG, log, { dropEnv: DROP_ENV })
    const { app, win } = inst
    const actualVersion = await app.evaluate(({ app: a }) => a.getVersion())
    log(`app.getVersion() = ${actualVersion}; expected ${expectedVersion.version}`)
    expect(actualVersion).toBe(expectedVersion.version)
    await expect.poll(async () => (await win.evaluate(async () => (window as AnyApi).electronAPI.workspace.load())) !== null, { timeout: 30_000 }).toBe(true)
    expect(await win.evaluate(async (data) => (window as AnyApi).electronAPI.workspace.save(data), JSON.stringify({
      workspaces: [
        { id: WS1, name: WS1, folderPath: ws1, createdAt: Date.now() },
        { id: WS2, name: WS2, folderPath: ws2, createdAt: Date.now() + 1 },
      ],
      activeWorkspaceId: WS1, activeGroup: null,
      terminals: [
        { id: TOWER_TAB, workspaceId: WS1, type: 'terminal', title: 'T1218 tower shell', cwd: ws1 },
        { id: SHELL_TAB, workspaceId: WS1, type: 'terminal', title: 'T1218 plain shell', cwd: ws1 },
        { id: WS2_TAB, workspaceId: WS2, type: 'terminal', title: 'T1218 links shell', cwd: ws2 },
      ],
      activeTerminalId: TOWER_TAB,
    }))).toBe(true)
    await win.reload()
    await win.waitForLoadState('domcontentloaded')
    await expect(win.locator('.workspace-item.active', { hasText: WS1 })).toHaveCount(1, { timeout: 30_000 })

    const view = await openDecisions(win)
    const N = exp.merged.length
    await expect.poll(() => badgeCount(view), { timeout: 30_000 }).toBe(N)

    await runCase('①', async () => {
      const badge = await badgeCount(view)
      const ids = await shownIds(view)
      const want = exp.merged.slice(0, DECISIONS_PAGE_SIZE).map(d => d.id)
      const uniqueShown = new Set(ids).size === ids.length
      const nums = ids.map(i => Number(/(\d+)(?!.*\d)/.exec(i)?.[1] ?? -1))
      const descending = nums.every((n, i) => i === 0 || nums[i - 1] >= n)
      const errs = await readErrors(view)
      ev(`badge 📌 ${badge} (expected ${N} = hot ${exp.hotIds.size} + archived, by id once); ${ids.length} rows drawn, first ${ids.slice(0, 3).join(',')} … last ${ids.slice(-2).join(',')}; newest first ${descending}; drawn = the expected first ${want.length} in order ${JSON.stringify(ids) === JSON.stringify(want)}; no duplicate id ${uniqueShown}; read-error lines ${errs.length}; screenshot ${await shot(win, 'c1-decisions-list.png', view)}`)
      expect(badge).toBe(N)
      expect(ids).toEqual(want)
      expect(descending).toBe(true)
      expect(uniqueShown).toBe(true)
      expect(errs.length, 'every index archive link of ws1 was read').toBe(exp.issues)
      if (exp.mode === 'sample') {
        expect(ids[0]).toBe(did(HOT_TO))
        expect(ids).toContain(did(ARCH_TO)) // the newest archived row is among the first 300
      }
    })

    await runCase('②', async () => {
      if (!exp.searchQuery) { ev('SKIP: the files have no decision that is only in an index archive file'); return 'SKIP' }
      await setSearch(view, exp.searchQuery)
      await expect.poll(async () => (await shownIds(view)).length, { timeout: 15_000 }).toBe(Math.min(exp.searchCount, DECISIONS_PAGE_SIZE))
      const ids = await shownIds(view)
      const line = await countLine(view)
      const inHot = exp.hotIds.has(exp.searchTarget)
      ev(`search ${JSON.stringify(exp.searchQuery)} → ${ids.length} rows ${JSON.stringify(ids.slice(0, 5))}; count line ${JSON.stringify(line)}; ${exp.searchTarget} listed ${ids.includes(exp.searchTarget)} (in the hot file: ${inHot}); screenshot ${await shot(win, 'c2-search-archived.png', view)}`)
      expect(inHot).toBe(false)
      expect(ids).toContain(exp.searchTarget)
      expect(isText('controlTower.decisions.matches', line, { count: exp.searchCount }) || isText('controlTower.decisions.matchesShowing', line, { count: exp.searchCount, shown: ids.length })).toBe(true)
      await setSearch(view, '')
    })

    await runCase('③', async () => {
      if (!exp.dup) { ev('SKIP: no id is in both the hot file and an index archive file'); return 'SKIP' }
      await setSearch(view, exp.dup.id)
      const rows = view.locator('.ct-decision-item').filter({ has: view.page().locator('.ct-decision-id', { hasText: new RegExp(`^${exp.dup.id}$`) }) })
      await expect(rows).toHaveCount(1, { timeout: 15_000 })
      const title = ((await rows.first().locator('.ct-decision-title').textContent()) ?? '').trim()
      ev(`${exp.dup.id} is in the hot file (${JSON.stringify(exp.dup.hotTitle)}) and in the index archive (${JSON.stringify(exp.dup.archivedTitle)}) → 1 row, title ${JSON.stringify(title)}`)
      expect(title).toBe(exp.dup.hotTitle)
      await setSearch(view, '')
    })

    await runCase('④', async () => {
      if (exp.detail.length === 0 && !exp.noDetail) { ev('SKIP: no archived-only decision to expand'); return 'SKIP' }
      for (const d of exp.detail) {
        const r = await expand(view, d.id)
        ev(`expand ${d.id} (not in the hot file) → ${r.kind}: ${JSON.stringify(r.text.split('\n').slice(0, 2).join(' / ').slice(0, 160))}; contains ${JSON.stringify(d.token.slice(0, 60))} ${r.text.includes(d.token)}`)
        expect(r.kind).toBe('detail')
        expect(r.text).toContain(d.token)
      }
      if (exp.detail[0]) ev(`screenshot ${await shot(win, 'c4-archived-detail.png', view)}`)
      if (exp.noDetail) {
        const r = await expand(view, exp.noDetail)
        ev(`expand ${exp.noDetail} (index archive only, no detail anywhere) → ${r.kind}: ${JSON.stringify(r.text)}`)
        expect(r.kind).toBe('none')
        expect(isText('controlTower.decisions.noDetail', r.text)).toBe(true)
      } else ev('no archived-only decision without a detail in the files (the no-detail half not exercised)')
      if (exp.mode === 'sample') {
        const r = await expand(view, did(HOT_DETAIL_ID))
        ev(`expand ${did(HOT_DETAIL_ID)} (detail in the hot file) → ${r.kind}, contains ${HOT_DETAIL_TOKEN} ${r.text.includes(HOT_DETAIL_TOKEN)}`)
        expect(r.kind).toBe('detail')
        expect(r.text).toContain(HOT_DETAIL_TOKEN)
      }
      await setSearch(view, '')
    })

    await runCase('⑦', async () => {
      if (N <= DECISIONS_PAGE_SIZE) { ev(`SKIP: ${N} rows (not more than ${DECISIONS_PAGE_SIZE})`); return 'SKIP' }
      await setSearch(view, '')
      // the expanded row of ④ stays expanded; collapse nothing, only count rows
      await expect.poll(async () => (await shownIds(view)).length, { timeout: 15_000 }).toBe(DECISIONS_PAGE_SIZE)
      const first = await countLine(view)
      const steps: string[] = [`${DECISIONS_PAGE_SIZE} rows, count line ${JSON.stringify(first)}`]
      expect(isText('controlTower.decisions.showing', first, { shown: DECISIONS_PAGE_SIZE, count: N })).toBe(true)
      const more = view.locator('.ct-decision-show-more')
      for (let shown = DECISIONS_PAGE_SIZE; shown < N;) {
        const label = ((await more.textContent()) ?? '').trim()
        const next = Math.min(N - shown, DECISIONS_PAGE_SIZE)
        expect(isText('controlTower.decisions.showMore', label, { count: next }), `button ${JSON.stringify(label)}`).toBe(true)
        await more.click()
        shown += next
        await expect.poll(async () => (await shownIds(view)).length, { timeout: 15_000 }).toBe(shown)
        steps.push(`${JSON.stringify(label)} → ${shown}`)
      }
      const ids = await shownIds(view)
      const inOrder = JSON.stringify(ids) === JSON.stringify(exp.merged.map(d => d.id))
      const hasButton = await more.count()
      const lineAfter = await countLine(view)
      ev(`${steps.join('; ')}; all ${ids.length} rows = the expected list in order ${inOrder}; "show more" left ${hasButton}; count line after ${JSON.stringify(lineAfter)}; last ${ids.slice(-3).join(',')}`)
      expect(inOrder).toBe(true)
      expect(hasButton).toBe(0)
      expect(lineAfter).toBe('')
    })

    // ── ⑧ before leaving ws1: the two shell tabs of ws1 ──
    await runCase('⑧', async () => {
      const shellReady = async (id: string) => {
        const thumb = activeView(win).locator('.thumbnail-title', { hasText: id === TOWER_TAB ? 'T1218 tower shell' : 'T1218 plain shell' })
        if (await thumb.count()) await thumb.first().click().catch(() => undefined)
        await win.waitForTimeout(2_000)
      }
      await shellReady(TOWER_TAB)
      const tower = await runJob(win, TOWER_TAB, jobs, 'tower', [WHOAMI_STEP, DECLARE_STEP, WHOAMI_STEP])
      const before = whoamiOf(tower.steps[0])
      const declare = tower.steps[1]
      const after = whoamiOf(tower.steps[2])
      const installedScripts = E2E_EXECUTABLE ? path.join(path.dirname(E2E_EXECUTABLE), 'resources', 'scripts') : ''
      const helperInstalled = !!installedScripts && !!tower.helperDir && path.resolve(tower.helperDir).toLowerCase() === path.resolve(installedScripts).toLowerCase()
      const declareLines = String(declare?.stdout ?? '').split(/\r?\n/).filter((l: string) => /bat-contract|hooks:|role|tower/i.test(l)).map((l: string) => l.trim())
      ev(`tower tab ${tower.terminalId}: helpers from the installed resources/scripts ${helperInstalled}`)
      ev(`bat_whoami before --set-role: ${whoamiSummary(before)}`)
      ev(`bat-terminal.mjs --set-role tower --bat-contract 2 → exit ${declare?.code}; ${JSON.stringify(declareLines)}${declare?.stderr ? `; stderr ${JSON.stringify(String(declare.stderr).trim().slice(0, 200))}` : ''}`)
      ev(`bat_whoami after --set-role: ${whoamiSummary(after)}`)
      await shellReady(SHELL_TAB)
      const shell = await runJob(win, SHELL_TAB, jobs, 'shell', [WHOAMI_STEP])
      const other = whoamiOf(shell.steps[0])
      ev(`other tab ${shell.terminalId} (never declared): bat_whoami ${whoamiSummary(other)}`)
      if (E2E_EXECUTABLE) expect(helperInstalled, 'the tab runs the installed helpers').toBe(true)
      expect(tower.terminalId).toBe(TOWER_TAB)
      expect(shell.terminalId).toBe(SHELL_TAB)
      expect(before, 'bat_whoami answered before declaring').not.toBeNull()
      expect(before && 'ctDecisionIndexArchive' in before).toBe(false)
      expect(declare?.code, String(declare?.stderr ?? '')).toBe(0)
      expect(String(declare?.stdout ?? '')).toContain('bat-contract: 2')
      expect(after?.role).toBe('tower')
      expect(after?.ctDecisionIndexArchive).toBe(1)
      expect(other, 'bat_whoami answered in the other tab').not.toBeNull()
      expect(other && 'ctDecisionIndexArchive' in other).toBe(false)
      expect(other?.role).not.toBe('tower')
    })

    // ── ⑤ ⑥: ws2 ──
    await win.locator('.workspace-item', { hasText: WS2 }).first().click()
    await expect(win.locator('.workspace-item.active', { hasText: WS2 })).toHaveCount(1, { timeout: 30_000 })
    const view2 = await openDecisions(win)
    await expect.poll(() => badgeCount(view2), { timeout: 30_000 }).toBe(20)

    await runCase('⑤', async () => {
      const file = `_ct-workorders/${MISSING_INDEX}`
      await expect.poll(async () => (await readErrors(view2)).length, { timeout: 15_000 }).toBeGreaterThan(0)
      const errs = await readErrors(view2)
      const ids = await shownIds(view2)
      const wantLine = texts('controlTower.decisions.indexArchiveIssue').map((_, i) => `⚠️ ${texts('controlTower.decisions.indexArchiveIssue', { reason: texts('controlTower.decisions.indexArchiveMissing', { file })[i] })[i]}`)
      ev(`ws2: badge 📌 ${await badgeCount(view2)}; rows ${ids.length} (${ids[0]} … ${ids.at(-1)}); read-error lines ${JSON.stringify(errs)}; screenshot ${await shot(win, 'c5-missing-index-archive.png', view2)}`)
      expect(ids.length).toBe(20)
      expect(ids[0]).toBe('D120')
      expect(ids.at(-1)).toBe('D101')
      expect(errs.length, 'one line: only the missing file (the escaping link is not read, so it has no line)').toBe(1)
      expect(wantLine).toContain(errs[0])
    })

    await runCase('⑥', async () => {
      const escapedFileExists = fs.existsSync(path.join(ws2, 'x', '_decision-index-D001-D010.md'))
      await setSearch(view2, ESCAPED_TITLE)
      await expect.poll(async () => countLine(view2), { timeout: 15_000 }).not.toBe('')
      const rowsEscaped = await shownIds(view2)
      const line = await countLine(view2)
      await setSearch(view2, '')
      const all = await shownIds(view2)
      const low = all.filter(i => Number(i.slice(1)) <= 10)
      const errs = await readErrors(view2)
      ev(`link ${JSON.stringify(ESCAPE_LINK)} (the file exists outside _ct-workorders/: ${escapedFileExists}) → search ${JSON.stringify(ESCAPED_TITLE)} rows ${rowsEscaped.length}, count line ${JSON.stringify(line)}; D001–D010 in the list ${low.length}; a read-error line naming it ${errs.some(e => e.includes('x/_decision-index') || e.includes('D001-D010'))}; badge ${await badgeCount(view2)}`)
      expect(escapedFileExists).toBe(true)
      expect(rowsEscaped).toEqual([])
      expect(isText('controlTower.decisions.matches', line, { count: 0 })).toBe(true)
      expect(low).toEqual([])
      expect(errs.some(e => e.includes('x/_decision-index') || e.includes('D001-D010'))).toBe(false)
      expect(await badgeCount(view2)).toBe(20)
    })
  } finally {
    if (inst) await closeIsolated(inst, log).catch(e => log(`closeIsolated: ${String(e)}`))
    fs.rmSync(tmp, { recursive: true, force: true, maxRetries: 20, retryDelay: 200 })
    log(`temp (sample workspaces, jobs) removed: ${!fs.existsSync(tmp)}`)
  }
  const order = ['①', '②', '③', '④', '⑤', '⑥', '⑦', '⑧']
  log(`summary: ${order.map(id => `${id} ${allCases.find(c => c.id === id)?.verdict ?? 'NOT RUN'}`).join(', ')}`)
  expect(allCases.filter(c => c.verdict === 'FAIL').map(c => c.id)).toEqual([])
  expect(order.filter(id => !allCases.some(c => c.id === id)), 'every case ran').toEqual([])
})

// T1175: automated acceptance of v0.8.5-pre.2 (A-61) on the INSTALLED build — the new models of T1172 / T1173 / T1174.
//
//   A  (test 1) the version under test: `app.getVersion()` equals `expectedInstalledVersion()` (T1122); nothing to
//      compare against → logged, SKIP.
//   T1176 (BUG-287, U-274 A): the Codex panel's new-conversation default is the account catalog's first model
//   (`models_cache.json` in the codex home, = getSupportedModels with `source: 'cache'`), `gpt-6.3-astra` only without one.
//   C1 (test 1) Codex panel, Settings "Codex default model" empty → a new conversation's model button is that default
//      (the account catalog's first model when the user's codex home has a cache; `gpt-6.3-astra` otherwise).
//   C2 (test 1) the model list: with a cache, its first entry is the default and the only selected one (active +
//      `✓` mark) and no "not in this account's list" hint; without one, the T1175 checks (GPT-6.3-Astra first,
//      `gpt-5.5` listed, active gpt-6.3-astra). Test 1 uses the user's real codex home: the result depends on that account.
//   D  (test 1, real model, before C3 so it still runs on the default) the default answers one short message at its
//      lowest effort. Uses the user's own codex login where it is (the real home directory; auth.json is never opened,
//      copied or printed). SKIP without BAT_E2E_REAL_MODEL=1.
//   C3 (test 1) effort correction on a model switch: with the built-in list, `persistent` on gpt-6.3-astra then a model
//      without it (T1175); with an account catalog, an effort of the default that another listed model lacks (or, when
//      every listed model has the same levels, the highest one kept) → `codexEffortForModel`'s effort.
//      The model change asks `dialog:confirm`; the isolated instance answers OK (`answerConfirmOk`).
//   C4 (test 1) a tab whose saved model is not in the account catalog → the panel shows the one-line hint (display only,
//      the model is not changed). SKIP without a cache. No message is sent.
//   C1b–C3b (test 2) C1–C3 again with CODEX_HOME = an empty temp folder: no models_cache.json → BAT's own list
//      (T1173 / T1174), default gpt-6.3-astra, no hint. Nothing is sent there (no login).
//   B1 (test 3) Claude panel model list: Opus 5.6 (1M) / Sonnet 5.6 (1M), and Opus 5.5 (1M) / Sonnet 5.5 (1M) still there.
//      Listing models sends no model request (T0729 `idleSdkPrompt`), so B1 runs without BAT_E2E_REAL_MODEL too.
//   B2 (test 3, real model) select Opus 5.6, send one short message → a reply, no `claude_code_version_too_old` or other
//      error; records the model ids of the result (`[Claude result]` log line) and the session cost.
//      SKIP without BAT_E2E_REAL_MODEL=1.
//
// 🔴 B2 / D spend subscription tokens: one turn each, the shortest prompt ("reply OK").
//   BAT_E2E_EXECUTABLE="C:/Program Files/BetterAgentTerminal/BetterAgentTerminal.exe" npx playwright test e2e/t1175-acceptance-pre2-models.spec.ts
//   BAT_E2E_REAL_MODEL=1 BAT_E2E_EXECUTABLE=… npx playwright test e2e/t1175-acceptance-pre2-models.spec.ts
//
// Isolation: each test launches its own runtime (`--runtime=e2e-t1175-*`, own userData, own remote port, inherited
// BAT_* / CT_* dropped; fixtures/electron-isolation.ts); the BAT the user is running is never touched. Inherited
// ANTHROPIC_* / CLAUDE* / CODEX_* / OPENAI_* variables (this spec may run inside Claude Code or Codex) are dropped,
// except CLAUDE_CONFIG_DIR / CODEX_HOME (where the user's logins live). The env is never dumped; no credential file
// is opened, copied or printed. The workspace is a fresh folder under %ProgramData% (an ancestor's CLAUDE.md /
// AGENTS.md would be read otherwise) and is removed afterwards, together with what this run left in the real home:
// `~/.claude/projects/*bat-e2e-t1175*` folders that did not exist before, and new codex rollout files of today
// that name this run's workspace folder. Nothing else there is touched.
//
// Evidence: `t1175-results.json` + screenshots in `%TEMP%/bat-t1175-shots/<version>-<YYYYMMDD-HHMMSS>/` (T1128).
// Each case PASS / FAIL / SKIP; a test fails at its end on a FAIL. Windows only (as the other installed-build specs).
import { test, expect, type ElectronApplication, type Page, type Locator } from '@playwright/test'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { E2E_EXECUTABLE, closeIsolated, launchIsolated, testLogger, type IsolatedInstance, type Log } from './fixtures/electron-isolation'
import { acceptanceShotsDir } from './fixtures/acceptance-shots'
import { expectedInstalledVersion } from './fixtures/installed-version'
import { codexEffortForModel } from '../src/lib/codex-model-args'

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type AnyApi = any

const REAL = process.env.BAT_E2E_REAL_MODEL === '1'
const RUN_TAG = 't1175'
const WS = 'e2e-t1175-ws'
const CODEX_TAB = 'e2e-t1175-codex'
const CODEX_HINT_TAB = 'e2e-t1176-codex-hint'
const CLAUDE_TAB = 'e2e-t1175-claude'
const CODEX_DEFAULT = 'gpt-6.3-astra'
const OPUS_56 = 'claude-opus-5-6'
const CLAUDE_LIST_MODEL = 'claude-haiku-5-5' // only so the model button shows; never sent to
const TURN_TIMEOUT_MS = 240_000
const REPLY = 'OK'
const PROMPT = 'Reply with exactly OK and nothing else. Do not use any tools.'
/** Inherited agent variables to leave out; the user's config-location variables stay. */
const DROP_AGENT_ENV = /^(?!CLAUDE_CONFIG_DIR$|CODEX_HOME$)(ANTHROPIC_|CLAUDE|CODEX_|OPENAI_)/i

const shotsDir = () => acceptanceShotsDir(RUN_TAG)

type Verdict = 'PASS' | 'FAIL' | 'SKIP'
interface CaseResult { id: string; verdict: Verdict; ms: number; evidence: string[]; error?: string }
const allCases: CaseResult[] = []

function caseRecorder(log: Log) {
  const cases: CaseResult[] = []
  let current: string[] = []
  const ev = (line: string) => { current.push(line); log(`  ${line}`) }
  const runCase = async (id: string, fn: () => Promise<void | 'SKIP'>) => {
    const start = Date.now()
    const evidence: string[] = []
    const prev = current
    current = evidence
    log(`── ${id} ──`)
    try {
      const out = await fn()
      cases.push({ id, verdict: out === 'SKIP' ? 'SKIP' : 'PASS', ms: Date.now() - start, evidence })
    } catch (e) {
      const error = (e instanceof Error ? e.message : String(e)).split('\n').slice(0, 6).join(' | ').slice(0, 600)
      log(`${id} FAIL: ${error}`)
      cases.push({ id, verdict: 'FAIL', ms: Date.now() - start, evidence, error })
    } finally {
      current = prev
    }
    allCases.push(cases.at(-1)!)
    log(`${id}: ${cases.at(-1)!.verdict} (${Date.now() - start} ms)`)
  }
  return { cases, ev, runCase }
}

const activePanel = (win: Page): Locator => win.locator('.workspace-container.active .terminal-wrapper.active .claude-agent-panel')
const modelButton = (panel: Locator): Locator => panel.locator('.claude-status-btn[title^="Model: "]')
const effortSelect = (panel: Locator): Locator => panel.locator('select.claude-effort-select:not([title^="Codex "])')
const catalogHint = (panel: Locator): Locator => panel.locator('[data-codex-model-catalog-hint]')
/** T1176: the new-conversation default for this list: the account catalog's first model, else BAT's own. */
const expectedDefault = (models: AnyApi[]): string => (models[0]?.source === 'cache' ? models[0].value : CODEX_DEFAULT)

async function shot(target: Page | Locator, name: string): Promise<string> {
  const file = path.join(shotsDir(), name)
  await target.screenshot({ path: file }).catch(() => undefined)
  return fs.existsSync(file) ? name : `${name} (not written)`
}

/** Renderer-side recorders on the panel IPC events of one tab (lost on reload: install after it). */
async function installRecorder(win: Page, sid: string): Promise<void> {
  await win.evaluate((id) => {
    const w = window as AnyApi
    const rec = { turnEnds: [] as AnyApi[], results: [] as AnyApi[], errors: [] as string[], status: null as AnyApi }
    w.__t1175 = rec
    const api = w.electronAPI.claude
    api.onResult((s: string, r: AnyApi) => { if (s === id) rec.results.push({ subtype: r?.subtype, totalCost: r?.totalCost ?? null }) })
    api.onTurnEnd((s: string, p: AnyApi) => { if (s === id) rec.turnEnds.push({ reason: p?.reason, error: p?.error ? String(p.error).slice(0, 300) : undefined }) })
    api.onError((s: string, e: string) => { if (s === id) rec.errors.push(String(e).slice(0, 300)) })
    api.onStatus((s: string, m: AnyApi) => { if (s === id) rec.status = { model: m?.model, totalCost: m?.totalCost ?? null, inputTokens: m?.inputTokens ?? null, outputTokens: m?.outputTokens ?? null } })
  }, sid)
}
const recorder = (win: Page): Promise<AnyApi> => win.evaluate(() => (window as AnyApi).__t1175)

/** Seeds one workspace with one tab, reloads, waits for its panel. */
async function seedTab(win: Page, folder: string, tab: Record<string, unknown>): Promise<Locator> {
  await expect.poll(async () => (await win.evaluate(async () => (window as AnyApi).electronAPI.workspace.load())) !== null, { timeout: 30_000 }).toBe(true)
  const seed = {
    workspaces: [{ id: WS, name: 'T1175', folderPath: folder, createdAt: Date.now() }],
    activeWorkspaceId: WS,
    activeGroup: null,
    terminals: [{ workspaceId: WS, type: 'terminal', cwd: folder, ...tab }],
    activeTerminalId: tab.id,
  }
  expect(await win.evaluate(async (data) => (window as AnyApi).electronAPI.workspace.save(data), JSON.stringify(seed))).toBe(true)
  await win.reload()
  await win.waitForLoadState('domcontentloaded')
  const panel = activePanel(win)
  await expect(panel).toBeVisible({ timeout: 45_000 })
  return panel
}

/** Opens the panel's model list and returns the display names in order. */
async function openModelList(win: Page, panel: Locator, title: string): Promise<{ card: Locator; names: string[]; active: string[] }> {
  await modelButton(panel).click()
  const card = panel.locator('.claude-resume-card', { hasText: title })
  await expect(card).toBeVisible({ timeout: 10_000 })
  await expect.poll(async () => card.locator('.claude-resume-item').count(), { timeout: 30_000 }).toBeGreaterThan(0)
  const names = (await card.locator('.claude-resume-item .claude-resume-item-id').allTextContents()).map(s => s.trim())
  const active = (await card.locator('.claude-resume-item.active .claude-resume-item-id').allTextContents()).map(s => s.trim())
  return { card, names, active }
}

async function sendAndWait(win: Page, panel: Locator): Promise<{ turnEnd: AnyApi; result: AnyApi; rec: AnyApi; ms: number }> {
  const before = await recorder(win)
  const t0 = Date.now()
  const input = panel.locator('textarea.claude-input')
  await input.click()
  await input.fill(PROMPT)
  await input.press('Enter')
  await expect.poll(async () => {
    const r = await recorder(win)
    return r.turnEnds.length + r.results.length + r.errors.length > before.turnEnds.length + before.results.length + before.errors.length
  }, { timeout: TURN_TIMEOUT_MS, intervals: [1_000] }).toBe(true)
  await win.waitForTimeout(2_000)
  const rec = await recorder(win)
  return { turnEnd: rec.turnEnds.at(-1) ?? null, result: rec.results.at(-1) ?? null, rec, ms: Date.now() - t0 }
}

/** `[Claude result]` lines of this runtime's debug logs (usage numbers only, no prompt text). */
function resultLogLines(userData: string): string[] {
  const dir = path.join(userData, 'Logs')
  if (!fs.existsSync(dir)) return []
  return fs.readdirSync(dir).filter(f => f.endsWith('.log')).sort()
    .flatMap(f => fs.readFileSync(path.join(dir, f), 'utf8').split(/\r?\n/))
    .filter(l => l.includes('[Claude result] usage='))
    .map(l => l.replace(/^.*?\[Claude result\] /, ''))
}

// ── what this run leaves in the real home directory ──

function claudeProjectDirs(): string[] {
  const dir = path.join(os.homedir(), '.claude', 'projects')
  return fs.existsSync(dir) ? fs.readdirSync(dir).filter(n => n.toLowerCase().includes(`bat-e2e-${RUN_TAG}`)) : []
}

function codexHome(): string {
  return process.env.CODEX_HOME || path.join(os.homedir(), '.codex')
}

function codexTodayDirs(): string[] {
  const pad = (n: number) => String(n).padStart(2, '0')
  const out: string[] = []
  for (const d of [new Date(), new Date(Date.now() - 86_400_000)]) {
    out.push(path.join(codexHome(), 'sessions', String(d.getFullYear()), pad(d.getMonth() + 1), pad(d.getDate())))
  }
  return out
}

function codexRollouts(): Set<string> {
  const files = new Set<string>()
  for (const dir of codexTodayDirs()) {
    if (!fs.existsSync(dir)) continue
    for (const f of fs.readdirSync(dir)) if (f.endsWith('.jsonl')) files.add(path.join(dir, f))
  }
  return files
}

/** Removes the run's own leftovers; logs counts and base names only. */
function cleanHome(log: Log, folder: string, claudeBefore: string[], rolloutsBefore: Set<string>): void {
  const marker = path.basename(path.dirname(folder)) // bat-e2e-t1175-<random>
  for (const name of claudeProjectDirs()) {
    if (claudeBefore.includes(name)) continue
    fs.rmSync(path.join(os.homedir(), '.claude', 'projects', name), { recursive: true, force: true })
    log(`removed claude project folder …/${name}`)
  }
  let removed = 0
  let kept = 0
  for (const file of codexRollouts()) {
    if (rolloutsBefore.has(file)) continue
    let ours = false
    try { ours = fs.readFileSync(file, 'utf8').includes(marker) } catch { /* unreadable → not ours */ }
    if (ours) { fs.rmSync(file, { force: true }); removed++ } else kept++
  }
  log(`codex rollout files of this run removed: ${removed}; new files of other sessions left alone: ${kept}`)
}

/**
 * The Codex panel asks `dialog:confirm` (a main-process message box: OK / Cancel) before a model change. Isolated instance
 * only: answer OK, remember the message so the evidence can show it. `closeIsolated` replaces it again at teardown.
 */
async function answerConfirmOk(app: ElectronApplication): Promise<void> {
  await app.evaluate(({ dialog }) => {
    const g = globalThis as AnyApi
    g.__t1175Dialogs = [] as AnyApi[]
    ;(dialog as AnyApi).showMessageBox = async (a: AnyApi, b?: AnyApi) => {
      const o = b ?? a
      g.__t1175Dialogs.push({ title: o.title, message: String(o.message ?? '').slice(0, 200), buttons: o.buttons })
      return { response: Array.isArray(o.buttons) && o.buttons[0] === 'OK' ? 0 : (typeof o.cancelId === 'number' ? o.cancelId : 0), checkboxChecked: false }
    }
  })
}
const confirmDialogs = (app: ElectronApplication): Promise<AnyApi[]> => app.evaluate(() => (globalThis as AnyApi).__t1175Dialogs ?? [])

type RunCase = (id: string, fn: () => Promise<void | 'SKIP'>) => Promise<void>

/** C1 + C2 on a new Codex panel conversation; returns the model list the panel got. `suffix` names the variant. */
async function codexPanelCases(suffix: string, win: Page, panel: Locator, settings: Record<string, unknown>, runCase: RunCase, ev: (l: string) => void): Promise<AnyApi[]> {
  // claude:get-supported-models reaches the Codex manager only once the session is started (routed by session kind):
  // wait for the session, then list (reads models_cache.json only, no model request)
  await expect.poll(async () => !!(await win.evaluate((sid) => (window as AnyApi).electronAPI.claude.getSessionMeta(sid), CODEX_TAB)), { timeout: 60_000 }).toBe(true)
  const models: AnyApi[] = await win.evaluate((sid) => (window as AnyApi).electronAPI.claude.getSupportedModels(sid), CODEX_TAB)
  const def = expectedDefault(models)
  await runCase(`C1${suffix}`, async () => {
    expect(settings.codexDefaultModel ?? '', 'Settings "Codex default model" is empty').toBe('')
    ev(`list source ${JSON.stringify([...new Set(models.map(m => m.source))])} → expected default ${def} (${models[0]?.source === 'cache' ? 'account catalog' : 'BAT default'})`)
    await expect(modelButton(panel)).toHaveAttribute('title', `Model: ${def} (click to select)`, { timeout: 30_000 })
    ev(`model button: ${JSON.stringify((await modelButton(panel).textContent())?.trim())} title ${JSON.stringify(await modelButton(panel).getAttribute('title'))}`)
    const saved = await win.evaluate(async () => JSON.parse(await (window as AnyApi).electronAPI.workspace.load()))
    ev(`saved tab model: ${JSON.stringify(saved?.terminals?.find((t: AnyApi) => t.id === 'e2e-t1175-codex')?.model ?? null)}; effort ${await effortSelect(panel).inputValue()}`)
    ev(`screenshot ${await shot(panel, `c1${suffix}-codex-panel.png`)}`)
  })
  await runCase(`C2${suffix}`, async () => {
    ev(`getSupportedModels: ${models.length} entries, source ${JSON.stringify([...new Set(models.map(m => m.source))])}, ids ${JSON.stringify(models.map(m => m.value))}`)
    ev(`hint shown: ${await catalogHint(panel).count() > 0}`)
    await expect(catalogHint(panel), 'no "not in this account\'s list" hint on the default').toHaveCount(0)
    const list = await openModelList(win, panel, 'Select a Codex model')
    try {
      const marked = (await list.card.locator('.claude-resume-item:has([data-codex-model-selected]) .claude-resume-item-id').allTextContents()).map(t => t.trim())
      const markText = (await list.card.locator('[data-codex-model-selected]').allTextContents()).map(t => t.trim())
      ev(`model list (UI, ${list.names.length}): ${JSON.stringify(list.names)}; active ${JSON.stringify(list.active)}; selected mark ${JSON.stringify(marked)} ${JSON.stringify(markText)}`)
      ev(`screenshot ${await shot(list.card, `c2${suffix}-codex-model-list.png`)}`)
      expect(models[0]?.value, 'first model id').toBe(def)
      if (models[0]?.source === 'cache') {
        expect(list.names[0], 'first entry in the list').toBe(String(models[0].displayName).trim())
        expect(list.active).toEqual([String(models[0].displayName).trim()])
      } else {
        expect(list.names[0], 'first entry in the list').toBe('GPT-6.3-Astra')
        expect(models.map(m => m.value), 'gpt-5.5 still listed').toContain('gpt-5.5')
        expect(list.names).toContain(models.find(m => m.value === 'gpt-5.5')?.displayName)
        expect(list.active).toEqual(['GPT-6.3-Astra'])
      }
      expect(marked, 'the selected mark sits on the default only').toEqual(list.active)
    } finally {
      await win.keyboard.press('Escape')
      await expect(list.card).toHaveCount(0)
    }
  })
  return models
}

/**
 * C3: an effort of the default model, then a switch to another listed model → `codexEffortForModel`'s effort.
 * Built-in list: `persistent` on gpt-6.3-astra, then a model without it (T1175). Account catalog (T1176): an effort of
 * the default that another listed model lacks; when every listed model has the default's levels, its highest one, kept.
 */
async function codexC3(suffix: string, app: ElectronApplication, win: Page, panel: Locator, models: AnyApi[], runCase: RunCase, ev: (l: string) => void): Promise<void> {
  await runCase(`C3${suffix}`, async () => {
    const def = expectedDefault(models)
    await expect(modelButton(panel)).toHaveAttribute('title', `Model: ${def} (click to select)`, { timeout: 10_000 })
    const current = models.find(m => m.value === def)
    ev(`${def} in the list: ${!!current}; efforts ${JSON.stringify(current?.efforts ?? null)} default ${JSON.stringify(current?.defaultEffort ?? null)}${current ? '' : ' (not listed → the menu shows every level, T0370)'}`)
    const options = async () => effortSelect(panel).locator('option').allTextContents()
    const before = await options()
    ev(`effort menu on ${def}: ${JSON.stringify(before)}; value ${await effortSelect(panel).inputValue()}`)
    const catalog = models[0]?.source === 'cache'
    const others = models.filter(m => m.value !== def && Array.isArray(m.efforts) && m.efforts.length > 0)
    let effort = 'persistent'
    let target: AnyApi
    if (!catalog) {
      expect(before).toContain('persistent')
      target = others.find(m => m.value === 'gpt-6.2-sol' && !m.efforts.includes('persistent'))
        ?? others.find(m => !m.efforts.includes('persistent'))
    } else {
      const levels: string[] = (current?.efforts ?? []).filter((e: string) => before.includes(e))
      expect(levels.length, `${def} lists effort levels`).toBeGreaterThan(0)
      const lacking = [...levels].reverse().find(e => others.some(m => !m.efforts.includes(e)))
      effort = lacking ?? levels[levels.length - 1]
      target = lacking ? others.find(m => !m.efforts.includes(lacking)) : others[0]
      ev(`account catalog: effort ${effort} (${lacking ? 'another model lacks it → corrected' : 'every listed model has it → kept'})`)
    }
    await effortSelect(panel).selectOption(effort)
    await expect(effortSelect(panel)).toHaveValue(effort)
    ev(`screenshot ${await shot(panel, `c3${suffix}-codex-effort-${effort}.png`)}`)

    expect(target, `another listed model with effort levels`).toBeTruthy()
    const want = codexEffortForModel(target, effort) ?? effort
    ev(`switch to ${target.value} (efforts ${JSON.stringify(target.efforts)}, default ${JSON.stringify(target.defaultEffort ?? null)}) → codexEffortForModel = ${JSON.stringify(want)}`)
    if (!catalog) expect(want).not.toBe('persistent')
    const list = await openModelList(win, panel, 'Select a Codex model')
    await list.card.locator('.claude-resume-item', { has: win.locator('.claude-resume-item-id', { hasText: new RegExp(`^${String(target.displayName).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`) }) }).click()
    await expect(modelButton(panel)).toHaveAttribute('title', `Model: ${target.value} (click to select)`, { timeout: 10_000 })
    await expect(effortSelect(panel)).toHaveValue(want!, { timeout: 10_000 })
    ev(`confirm dialogs answered OK: ${JSON.stringify(await confirmDialogs(app))}`)
    const after = await options()
    ev(`after the switch: effort ${await effortSelect(panel).inputValue()}; menu ${JSON.stringify(after)}`)
    if (!catalog) expect(after).not.toContain('persistent')
    ev(`screenshot ${await shot(panel, `c3${suffix}-codex-effort-corrected.png`)}`)
  })
}

/** C4 (T1176): a saved model that is not in the account catalog → the one-line hint; the model stays. No message sent. */
async function codexC4(win: Page, folder: string, models: AnyApi[], runCase: RunCase, ev: (l: string) => void): Promise<void> {
  await runCase('C4', async () => {
    if (models[0]?.source !== 'cache') { ev('no models_cache.json in the codex home (built-in list): no hint by design'); return 'SKIP' }
    const ids = models.map(m => m.value)
    const missing = [CODEX_DEFAULT, 'gpt-5.5'].find(id => !ids.includes(id))
    if (!missing) { ev(`the account catalog has both ${CODEX_DEFAULT} and gpt-5.5: no model id to test the hint with`); return 'SKIP' }
    const panel = await seedTab(win, folder, { id: CODEX_HINT_TAB, agentPreset: 'codex-agent', title: 'T1176 Codex hint', model: missing })
    await expect(modelButton(panel)).toHaveAttribute('title', `Model: ${missing} (click to select)`, { timeout: 30_000 })
    await expect(catalogHint(panel)).toBeVisible({ timeout: 30_000 })
    const text = ((await catalogHint(panel).textContent()) ?? '').trim()
    ev(`saved model ${missing} (not in ${JSON.stringify(ids)}) → hint ${JSON.stringify(text)}`)
    ev(`screenshot ${await shot(panel, 'c4-codex-catalog-hint.png')}`)
    expect(text).toContain(missing)
    await expect(modelButton(panel), 'the model is not changed').toHaveAttribute('title', `Model: ${missing} (click to select)`)
    await expect(panel.locator('textarea.claude-input')).toBeEnabled()
  })
}

test.skip(process.platform !== 'win32', 'Windows only, as the other installed-build acceptance specs')

let root = ''
let folder = ''
let claudeBefore: string[] = []
let rolloutsBefore = new Set<string>()

test.beforeAll(() => {
  fs.mkdirSync(shotsDir(), { recursive: true })
  claudeBefore = claudeProjectDirs()
  rolloutsBefore = codexRollouts()
  root = fs.mkdtempSync(path.join(process.env.ProgramData || 'C:/ProgramData', `bat-e2e-${RUN_TAG}-`))
  folder = path.join(root, 'ws')
  fs.mkdirSync(folder, { recursive: true })
  fs.writeFileSync(path.join(folder, 'README.md'), '# T1175 workspace\n\nA scratch folder for the BAT installed-build acceptance.\n')
})

test.afterAll(() => {
  const log = (m: string) => console.log(`[t1175] ${m}`)
  try { cleanHome(log, folder, claudeBefore, rolloutsBefore) } catch (e) { log(`home cleanup failed: ${e instanceof Error ? e.message : String(e)}`) }
  if (root) fs.rmSync(root, { recursive: true, force: true })
  log(`workspace removed: ${root ? !fs.existsSync(root) : 'n/a'}`)
  // A failed test restarts the worker (beforeAll / afterAll run again): merge with what an earlier worker wrote.
  const file = path.join(shotsDir(), 't1175-results.json')
  let earlier: CaseResult[] = []
  try { earlier = (JSON.parse(fs.readFileSync(file, 'utf8')) as { cases?: CaseResult[] }).cases ?? [] } catch { /* first worker */ }
  const results = { underTest: E2E_EXECUTABLE || 'source build', realModel: REAL, cases: [...earlier, ...allCases] }
  try { fs.writeFileSync(file, JSON.stringify(results, null, 2)) } catch { /* evidence only */ }
  for (const c of allCases) log(`${c.id}: ${c.verdict}${c.error ? ` — ${c.error}` : ''}`)
})

test('T1175 A + C + D: installed version, Codex panel default = account catalog (T1176), effort correction, hint (+ one real turn)', async () => {
  test.setTimeout(REAL ? 480_000 : 240_000)
  const log = testLogger('t1175')
  const { cases, ev, runCase } = caseRecorder(log)
  const expected = expectedInstalledVersion(E2E_EXECUTABLE)
  log(`under test: ${E2E_EXECUTABLE ? `installed ${E2E_EXECUTABLE}` : 'source build'}; expected version: ${expected.version ?? 'none'} (${expected.detail}); real model: ${REAL}`)

  let inst: IsolatedInstance | undefined
  try {
    inst = await launchIsolated('t1175-codex', log, { dropEnv: [DROP_AGENT_ENV] })
    const { app, win, userData } = inst
    await answerConfirmOk(app)

    await runCase('A', async () => {
      const actual = await app.evaluate(({ app: a }) => a.getVersion())
      ev(`app.getVersion() = ${actual}; expected ${expected.version ?? 'none'} (source ${expected.source})`)
      if (expected.version === null) { ev(`no expected version: ${expected.detail}`); return 'SKIP' }
      expect(actual).toBe(expected.version)
    })

    const settings = JSON.parse(fs.readFileSync(path.join(userData, 'settings.json'), 'utf8')) as Record<string, unknown>
    log(`settings.json codexDefaultModel: ${JSON.stringify(settings.codexDefaultModel ?? null)}`)
    const panel = await seedTab(win, folder, { id: CODEX_TAB, agentPreset: 'codex-agent', title: 'T1175 Codex' })
    const models = await codexPanelCases('', win, panel, settings, runCase, ev)

    await runCase('D', async () => {
      if (!REAL) { ev('BAT_E2E_REAL_MODEL is not 1: the real Codex turn is skipped'); return 'SKIP' }
      const auth = fs.existsSync(path.join(codexHome(), 'auth.json'))
      ev(`codex login file present in the user's codex home (not opened): ${auth}`)
      if (!auth) { ev('Codex 真對話未跑：no codex login in the codex home'); return 'SKIP' }
      const def = expectedDefault(models)
      await expect(modelButton(panel)).toHaveAttribute('title', `Model: ${def} (click to select)`, { timeout: 10_000 })
      // the shortest turn: `low` (the lowest level of the catalogs seen so far)
      if ((await effortSelect(panel).locator('option').allTextContents()).includes('low')) await effortSelect(panel).selectOption('low')
      ev(`sending on ${def} (${models[0]?.source === 'cache' ? 'account catalog' : 'BAT default'}), effort ${await effortSelect(panel).inputValue()}`)
      await installRecorder(win, CODEX_TAB)
      const r = await sendAndWait(win, panel)
      ev(`turn end ${JSON.stringify(r.turnEnd)}; result ${JSON.stringify(r.result)}; errors ${JSON.stringify(r.rec.errors)}; status ${JSON.stringify(r.rec.status)}; ${Math.round(r.ms / 1000)} s`)
      ev(`screenshot ${await shot(panel, 'd-codex-reply.png')}`)
      expect(r.rec.errors).toEqual([])
      expect(r.turnEnd?.reason).toBe('completed')
      const text = (await panel.textContent()) ?? ''
      ev(`reply contains "${REPLY}": ${text.includes(REPLY)}`)
      expect(text).toContain(REPLY)
    })

    await codexC3('', app, win, panel, models, runCase, ev)
    await codexC4(win, folder, models, runCase, ev)
  } finally {
    if (inst) await closeIsolated(inst, log)
  }
  expect(cases.filter(c => c.verdict === 'FAIL').map(c => c.id)).toEqual([])
})

test('T1175 C (builtin list): an empty CODEX_HOME (no models_cache.json) → BAT\'s own list, default gpt-6.3-astra, `persistent`, effort correction', async () => {
  test.setTimeout(180_000)
  const log = testLogger('t1175')
  const { cases, ev, runCase } = caseRecorder(log)
  // No cache and no login here: only the UI is checked, nothing is sent. The user's codex home is not used.
  const emptyHome = fs.mkdtempSync(path.join(os.tmpdir(), `bat-e2e-${RUN_TAG}-codex-home-`))
  log(`CODEX_HOME for this launch: an empty temp folder (${path.basename(emptyHome)})`)
  let inst: IsolatedInstance | undefined
  try {
    inst = await launchIsolated('t1175-codexb', log, { dropEnv: [DROP_AGENT_ENV], env: { CODEX_HOME: emptyHome } })
    const { win, userData } = inst
    await answerConfirmOk(inst.app)
    const settings = JSON.parse(fs.readFileSync(path.join(userData, 'settings.json'), 'utf8')) as Record<string, unknown>
    const panel = await seedTab(win, folder, { id: CODEX_TAB, agentPreset: 'codex-agent', title: 'T1175 Codex builtin' })
    const models = await codexPanelCases('b', win, panel, settings, runCase, ev)
    await codexC3('b', inst.app, win, panel, models, runCase, ev)
    log(`files codex wrote into the empty CODEX_HOME: ${JSON.stringify(fs.readdirSync(emptyHome))}`)
  } finally {
    if (inst) await closeIsolated(inst, log)
    fs.rmSync(emptyHome, { recursive: true, force: true })
    log(`empty CODEX_HOME removed: ${!fs.existsSync(emptyHome)}`)
  }
  expect(cases.filter(c => c.verdict === 'FAIL').map(c => c.id)).toEqual([])
})

test('T1175 B: Claude panel lists Opus / Sonnet 5.6 (+ Opus 5.6 answers one real message)', async () => {
  test.setTimeout(REAL ? 480_000 : 180_000)
  const log = testLogger('t1175')
  const { cases, ev, runCase } = caseRecorder(log)

  let inst: IsolatedInstance | undefined
  try {
    inst = await launchIsolated('t1175-claude', log, { dropEnv: [DROP_AGENT_ENV] })
    const { win, userData } = inst
    const panel = await seedTab(win, folder, { id: CLAUDE_TAB, agentPreset: 'claude-code', title: 'T1175 Claude', model: CLAUDE_LIST_MODEL })

    await runCase('B1', async () => {
      await expect(modelButton(panel)).toBeVisible({ timeout: 30_000 })
      const list = await openModelList(win, panel, 'Select a model')
      ev(`model list (UI, ${list.names.length}): ${JSON.stringify(list.names)}; active ${JSON.stringify(list.active)}`)
      ev(`screenshot ${await shot(list.card, 'b1-claude-model-list.png')}`)
      for (const name of ['Opus 5.6 (1M)', 'Sonnet 5.6 (1M)', 'Opus 5.5 (1M)', 'Sonnet 5.5 (1M)']) expect(list.names, name).toContain(name)
      await win.keyboard.press('Escape')
      await expect(list.card).toHaveCount(0)
    })

    await runCase('B2', async () => {
      if (!REAL) { ev('BAT_E2E_REAL_MODEL is not 1: the real Opus 5.6 turn is skipped'); return 'SKIP' }
      const list = await openModelList(win, panel, 'Select a model')
      await list.card.locator('.claude-resume-item', { has: win.locator('.claude-resume-item-id', { hasText: /^Opus 5\.6 \(1M\)$/ }) }).click()
      await expect(modelButton(panel)).toHaveAttribute('title', `Model: ${OPUS_56} (click to select)`, { timeout: 10_000 })
      ev(`model button after selecting Opus 5.6: ${JSON.stringify(await modelButton(panel).getAttribute('title'))}`)
      await installRecorder(win, CLAUDE_TAB)
      const r = await sendAndWait(win, panel)
      const lines = resultLogLines(userData)
      const modelUsage = /modelUsage=(.*)$/.exec(lines.at(-1) ?? '')?.[1] ?? ''
      let usedModels: string[] = []
      try { usedModels = Object.keys(JSON.parse(modelUsage)) } catch { /* recorded as is */ }
      const meta = await win.evaluate((sid) => (window as AnyApi).electronAPI.claude.getSessionMeta(sid), CLAUDE_TAB) as AnyApi
      ev(`result ${JSON.stringify(r.result)}; turn end ${JSON.stringify(r.turnEnd)}; errors ${JSON.stringify(r.rec.errors)}; status model ${JSON.stringify(r.rec.status?.model ?? null)}; ${Math.round(r.ms / 1000)} s`)
      ev(`[Claude result] lines: ${lines.length}; models in modelUsage: ${JSON.stringify(usedModels)}; session totalCost US$${meta?.totalCost ?? 'n/a'}`)
      ev(`[Claude result] last line: ${lines.at(-1) ?? 'none'}`)
      ev(`screenshot ${await shot(panel, 'b2-claude-opus56-reply.png')}`)
      const text = (await panel.textContent()) ?? ''
      expect(r.rec.errors, 'no claude:error').toEqual([])
      expect(text).not.toContain('claude_code_version_too_old')
      expect(r.result?.subtype).toBe('success')
      expect(text).toContain(REPLY)
      expect(usedModels.some(m => m.startsWith(OPUS_56)), `modelUsage has ${OPUS_56}`).toBe(true)
    })
  } finally {
    if (inst) await closeIsolated(inst, log)
  }
  expect(cases.filter(c => c.verdict === 'FAIL').map(c => c.id)).toEqual([])
})

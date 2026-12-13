// T1116 (U-198: A, D871): automated acceptance of v0.8.3-pre.2, part B — Inbox / Control Tower screens that no
// one had looked at on a real build, turned into measurable checks plus screenshots for the Tower:
//
//   ① the Tower turn cards' 📎 and「僅含檔案」(T1110): a contract-2 Tower (fake TUI + the real `bat-hook.mjs stop`
//      inside its PTY, as e2e/t0913) gets six cards — plain text, two existing files (one Chinese path), one
//      missing file, Markdown (heading / bold / list / code), a list first line, and the T1108 reference text.
//      A1: 📎 N and the file links / chips open the file in the「檔案」tab; a missing file gets no chip / link;
//      A2:「僅含檔案」keeps only the 📎 cards, off → all back;
//      A3: the collapsed preview drops `**` and heading marks but keeps inline code and a leading `- ` (T1110 design,
//      BUG-225; D873), the open body is as written;
//      A4: right sidebar at 280px and 500px: badge and chips do not overflow (`scrollWidth <= clientWidth`), shots.
//   ② 產出文件 (T1113, docs/agent-guide/deliverables.md〈給 CT P3 聯合驗收的 BAT 端步驟〉; the CT side is replaced
//      by temp work orders with `deliverables` in their frontmatter):
//      D1 Inbox section, D2 the Control Tower「📦 產出」tab (search, category filter, by time / by category,
//      ▸ details, 「以系統程式開啟」/「開啟所在資料夾」into a recorder that replaces the `shell:open-path` handler),
//      D3 overwrite → unread again (a `_ct-workorders/` change for the Inbox, ↻ for the Control Tower),
//      D4 a series → one group, 🕒2,「開啟此版」+ old-version banner +「切換到最新版」, D5 archived, D6 no
//      `deliverables` / malformed items, D7 seen marks survive a relaunch of the same runtime; shots at 280 / 500 /
//      a workspace tab.
//   ③ file references (T1108): `awaiting_user` summary and a turn card with a Chinese path segment, a path
//      followed by Chinese, `[說明](docs/a.md)`, `[說明](file:///…)` and a Markdown link to a missing file.
//      L1 links / labels / titles, L2 a click opens the file in the「檔案」tab.
//
// Isolated instances only (`--runtime=e2e-*`); `BAT_E2E_EXECUTABLE` runs the installed build. Workspace, state file
// and work orders live in temp. Screenshots and `results.json` go to `%TEMP%/bat-t1116-shots/<version>-<YYYYMMDD-HHMMSS>/` (kept for the
// Tower). Checks use `expect.soft`, so one case failing does not hide the others. Windows only (pwsh tabs, as
// e2e/t0913).
import { test, expect, type Locator, type Page } from '@playwright/test'
import { execFile } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { E2E_EXECUTABLE, REPO_ROOT, closeIsolated, launchIsolated, testLogger, type IsolatedInstance } from './fixtures/electron-isolation'
import { acceptanceShotsDir } from './fixtures/acceptance-shots'
import { expectedInstalledVersion } from './fixtures/installed-version'

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type AnyApi = any

const log = testLogger('t1116')
/** Screenshots and evidence of this run: `<tmp>/bat-t1116-shots/<version>-<YYYYMMDD-HHMMSS>/` (T1128). */
const shotsDir = () => acceptanceShotsDir('t1116')
const resultsFile = () => path.join(shotsDir(), 'results.json')
/** The helpers of the build under test (the installed ones for `BAT_E2E_EXECUTABLE`). */
const HELPER_DIR = E2E_EXECUTABLE ? path.join(path.dirname(E2E_EXECUTABLE), 'resources', 'scripts') : path.join(REPO_ROOT, 'scripts')
const slash = (p: string) => p.split(path.sep).join('/')
const WS = 'e2e-t1116'
const TOWER = 'e2e-t1116-tower'

function saveResults(all: Record<string, unknown>): void {
  fs.mkdirSync(shotsDir(), { recursive: true })
  fs.writeFileSync(resultsFile(), JSON.stringify({ ...all, executable: E2E_EXECUTABLE || '(source build)' }, null, 2))
}

async function shot(target: Page | Locator, name: string, shots: string[]): Promise<void> {
  fs.mkdirSync(shotsDir(), { recursive: true })
  const file = path.join(shotsDir(), `${name}.png`)
  try {
    await target.screenshot({ path: file })
    shots.push(file)
    log(`screenshot ${file}`)
  } catch (e) {
    log(`screenshot ${name} failed: ${e instanceof Error ? e.message : String(e)}`)
  }
}

interface HelperRun { code: number | null; stdout: string; stderr: string }
function runHelper(script: string, env: NodeJS.ProcessEnv, args: string[], cwd: string): Promise<HelperRun> {
  return new Promise((resolve) => {
    execFile(process.execPath, [script, ...args], { env, cwd, timeout: 30_000, windowsHide: true }, (err, stdout, stderr) => {
      const errCode = (err as { code?: unknown } | null)?.code
      resolve({ code: !err ? 0 : typeof errCode === 'number' ? errCode : -1, stdout: String(stdout), stderr: String(stderr) })
    })
  })
}

/** A fixed window size, so the layouts are comparable between runs (as e2e/t1105). */
async function sizeWindow(inst: IsolatedInstance): Promise<void> {
  await inst.app.evaluate(({ BrowserWindow }) => {
    const w = BrowserWindow.getAllWindows()[0]
    if (w.isMaximized()) w.unmaximize()
    w.setSize(1600, 1000)
    w.center()
  })
  await inst.win.waitForTimeout(500)
}

/** Drags a resize handle by `dx` pixels in small steps (as e2e/t1105). */
async function dragHandle(win: Page, handle: Locator, dx: number): Promise<void> {
  const box = await handle.boundingBox()
  if (!box) throw new Error('resize handle not visible')
  const x = box.x + box.width / 2
  const y = box.y + box.height / 2
  await win.mouse.move(x, y)
  await win.mouse.down()
  const steps = Math.max(5, Math.ceil(Math.abs(dx) / 20))
  for (let i = 1; i <= steps; i++) await win.mouse.move(x + (dx * i) / steps, y)
  await win.mouse.up()
  await win.waitForTimeout(300)
}

/** Sets the right sidebar's width by dragging its handle; returns the width reached (as e2e/t1105). */
async function setRightWidth(win: Page, target: number): Promise<number> {
  const wrapper = win.locator('.right-sidebar-wrapper').first()
  const handle = win.locator('main.main-content + .resize-handle').first()
  let width = (await wrapper.boundingBox())!.width
  for (let attempt = 0; attempt < 4 && Math.abs(target - width) > 1; attempt++) {
    await dragHandle(win, handle, width - target)
    const next = (await wrapper.boundingBox())!.width
    if (Math.abs(next - width) < 0.5) break
    width = next
  }
  return Math.round((await wrapper.boundingBox())!.width)
}

/**
 * In the page: horizontal overflow inside `root` — `root` itself and every element matching `selectors`
 * (`scrollWidth > clientWidth`, a line cut on purpose with an ellipsis excepted), elements of `inside` that stick
 * out of their closest `container` (by box), and the panel against its host.
 */
const OVERFLOW = (arg: { root: string; selectors: string; inside: string; container: string }) => {
  const root = document.querySelector(arg.root) as HTMLElement | null
  if (!root) return null
  const overflow: Array<{ el: string; scrollWidth: number; clientWidth: number }> = []
  const check = (el: Element) => {
    const h = el as HTMLElement
    const cs = getComputedStyle(h)
    if (cs.textOverflow === 'ellipsis' && cs.overflowX === 'hidden') return
    if (h.scrollWidth > h.clientWidth + 1) overflow.push({ el: String(h.className || h.tagName), scrollWidth: h.scrollWidth, clientWidth: h.clientWidth })
  }
  check(root)
  for (const el of Array.from(root.querySelectorAll(arg.selectors))) check(el)
  const outside: Array<{ el: string; right: number; containerRight: number }> = []
  for (const el of Array.from(root.querySelectorAll(arg.inside))) {
    const c = el.closest(arg.container)
    if (!c) continue
    const r = el.getBoundingClientRect()
    const cr = c.getBoundingClientRect()
    if (r.width > 0 && (r.right > cr.right + 1 || r.left < cr.left - 1)) outside.push({ el: String((el as HTMLElement).className), right: Math.round(r.right), containerRight: Math.round(cr.right) })
  }
  const panel = root.closest('.inbox-panel, .ct-panel') ?? root
  const pr = panel.getBoundingClientRect()
  const host = panel.closest('.right-sidebar-wrapper, .left-sidebar-wrapper, .workspace-tab-content')?.getBoundingClientRect()
  return {
    overflow,
    outside,
    panelWidth: Math.round(pr.width),
    hostWidth: host ? Math.round(host.width) : null,
    panelInsideHost: host ? pr.right <= host.right + 1 && pr.left >= host.left - 1 : null,
  }
}

/**
 * T1118 / BUG-274, in the page: the section title of `root` (the first span of the fold toggle) — its height
 * against the font size (one line = less than two font sizes), whether its text is shown whole, its width, and
 * whether every button beside it stays inside the section.
 */
const SECTION_TITLE = (root: string) => {
  const section = document.querySelector(root)
  const head = section?.querySelector('.inbox-section-head')
  const span = head?.querySelector('.inbox-section-title > span:first-child') as HTMLElement | null
  if (!section || !head || !span) return null
  const rect = span.getBoundingClientRect()
  const fontSize = parseFloat(getComputedStyle(span).fontSize)
  const sr = section.getBoundingClientRect()
  const tr = (head.querySelector('.inbox-section-title') as HTMLElement).getBoundingClientRect()
  const buttons = Array.from(head.querySelectorAll('.inbox-section-actions > *')).map(el => el.getBoundingClientRect())
  return {
    text: span.textContent,
    height: Math.round(rect.height),
    width: Math.round(rect.width),
    fontSize,
    oneLine: rect.height < fontSize * 2,
    whole: span.scrollWidth <= span.clientWidth + 1,
    buttons: buttons.length,
    buttonsInside: buttons.every(r => r.width > 0 && r.left >= sr.left - 1 && r.right <= sr.right + 1),
    /** every button on the title's row (a wide row looks as before T1118) */
    buttonsBeside: buttons.every(r => r.top < tr.bottom && r.bottom > tr.top),
  }
}

// ── fixtures written to the temp workspace ──

const CARD = {
  plain: 'T1116-PLAIN 純文字卡片：這一則回合訊息沒有任何檔案參考。',
  files: 'T1116-FILES 附件卡：請看 docs/a.md 與 docs/中文資料夾/說明.md 兩份文件。',
  missing: 'T1116-MISSING 缺檔卡：見 docs/missing-t1116.md 這個檔不存在。',
  md: ['## **T1116-MD 粗體標題** 與 `inline-code`', '', '- 清單項目一', '- **清單項目二**', '', '```ts', 'const t1116 = 1', '```'].join('\n'),
  list: ['- **T1116-LIST 清單開頭的卡** 第一項', '- 第二項'].join('\n'),
}

/** T1108's reference text (summary of U-1 and the LINKS card). */
function refText(fileUrl: string): string {
  return `句中 docs/中文資料夾/說明.md 路徑；見 docs/a.md的說明；[說明](docs/a.md)；[說明](${fileUrl})；[壞連結](docs/missing-t1116.md)`
}

function towerState(summary: string): string {
  return [
    '---',
    'schema_kind: tower-state',
    'summary_version: 1',
    'bat_contract: 2',
    'todo:',
    '  - "T1116 tower todo"',
    'next_ids:',
    '  user: "U-2"',
    '  action: "A-1"',
    'awaiting_user:',
    '  - id: "U-1"',
    '    workorder: "T1116"',
    '    kind: "decision"',
    `    summary: ${JSON.stringify(`T1116 參考：${summary}`)}`,
    '    options: ["A 是", "B 否"]',
    '    created_at: "2026-12-11T01:00:00+08:00"',
    '---',
    '# Tower (T1116 e2e)',
    '',
  ].join('\n')
}

interface DelivSpec { path: string; summary?: string; categories?: string[]; series?: string; version?: string }
function workOrder(id: string, completedAt: string, deliverables: DelivSpec[] | string[] | null, extra = ''): string {
  const lines = [
    '---',
    'schema_version: 1',
    'schema_kind: workorder',
    `id: ${id}`,
    `title: "T1116 e2e ${id}"`,
    'type: implementation',
    'status: DONE',
    `created_at: "${completedAt}"`,
    `completed_at: "${completedAt}"`,
  ]
  if (deliverables) {
    lines.push('deliverables:')
    for (const d of deliverables) {
      if (typeof d === 'string') { lines.push(`  - ${JSON.stringify(d)}`); continue }
      lines.push(`  - path: ${JSON.stringify(d.path)}`)
      if (d.summary) lines.push(`    summary: ${JSON.stringify(d.summary)}`)
      if (d.categories) { lines.push('    categories:'); for (const c of d.categories) lines.push(`      - ${JSON.stringify(c)}`) }
      if (d.series) lines.push(`    series: ${JSON.stringify(d.series)}`)
      if (d.version) lines.push(`    version: ${JSON.stringify(d.version)}`)
    }
  }
  lines.push('---', '', `# ${id}`, '', extra, '')
  return lines.join('\n')
}

const REPORT_V1 = 'docs/reports/T1116-報告.md'
const REPORT_V2 = 'docs/reports/T1116-報告-v2.md'
const RESEARCH = '_ct-workorders/research/T9101-研究.md'
const SHEET = 'docs/sheets/T1116-數據.xlsx'

test.skip(process.platform !== 'win32', 'pwsh tabs and the job runner: Windows only (as e2e/t0913)')

test('T1116: 📎 / 僅含檔案 (T1110), 產出文件 screens (T1113), Chinese path segments and Markdown links (T1108)', async () => {
  test.setTimeout(1_200_000)
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'bat-t1116-'))
  const folder = path.join(tmp, 'w')
  const ctDir = path.join(folder, '_ct-workorders')
  const jobsDir = path.join(tmp, 'jobs')
  const tuiDir = path.join(tmp, 'tui')
  for (const dir of [ctDir, path.join(ctDir, 'research'), jobsDir, tuiDir, path.join(folder, 'docs', '中文資料夾'), path.join(folder, 'docs', 'reports'), path.join(folder, 'docs', 'sheets')]) {
    fs.mkdirSync(dir, { recursive: true })
  }
  const put = (rel: string, body: string | Buffer) => fs.writeFileSync(path.join(folder, ...rel.split('/')), body)
  put('docs/a.md', '# T1116 a.md\n\nT1116 a 的內容。\n')
  put('docs/中文資料夾/說明.md', '# T1116 說明\n\n中文資料夾裡的說明文件。\n')
  put(REPORT_V1, '# T1116 報告 v1\n')
  put(RESEARCH, '# T1116 研究\n')
  put(SHEET, Buffer.from('PK\u0003\u0004 T1116 not a real workbook'))
  const fileUrl = `file:///${slash(folder)}/docs/a.md`
  fs.writeFileSync(path.join(ctDir, '_tower-state.md'), towerState(refText(fileUrl)))
  const cardLinks = `T1116-LINKS 連結卡：${refText(fileUrl)}`

  const runnerScript = slash(path.join(REPO_ROOT, 'e2e', 'fixtures', 'helper-job-runner.mjs'))
  const tuiScript = slash(path.join(REPO_ROOT, 'e2e', 'fixtures', 'fake-line-editor.mjs'))
  const results: Record<string, unknown> = { fileUrl }
  const shots: string[] = []
  results.shots = shots

  let inst: IsolatedInstance | undefined
  let relaunch: IsolatedInstance | undefined
  try {
    inst = await launchIsolated('t1116', log)
    const { app, win, userData, remotePort, runtimeId } = inst
    results.version = await app.evaluate(({ app: a }) => a.getVersion())
    log(`version under test: ${results.version}`)
    if (E2E_EXECUTABLE) {
      // T1122: expected value from BAT_E2E_EXPECT_VERSION or the installed resources/package.json.
      const expected = expectedInstalledVersion(E2E_EXECUTABLE)
      results.expectedVersion = expected
      log(`expected version: ${expected.version ?? '(none)'} — ${expected.detail}`)
      if (expected.version) {
        expect.soft(results.version, `installed build is ${expected.version} (${expected.source})`).toBe(expected.version)
      } else {
        test.info().annotations.push({ type: 'version-assertion-skipped', description: expected.detail })
      }
    }
    await sizeWindow(inst)

    // ── workspace with one Tower tab (pwsh) ──
    await expect.poll(async () => (await win.evaluate(async () => (window as AnyApi).electronAPI.workspace.load())) !== null, { timeout: 30_000 }).toBe(true)
    const seed = {
      workspaces: [{ id: WS, name: WS, folderPath: folder, createdAt: Date.now() }],
      activeWorkspaceId: WS, activeGroup: null,
      terminals: [{ id: TOWER, workspaceId: WS, type: 'terminal', title: 'T1116 tower', cwd: folder }],
      activeTerminalId: TOWER,
    }
    expect(await win.evaluate(async (data) => (window as AnyApi).electronAPI.workspace.save(data), JSON.stringify(seed))).toBe(true)
    await win.reload()
    await win.waitForLoadState('domcontentloaded')
    await expect.poll(async () => win.evaluate((tid) => (window as AnyApi).electronAPI.pty.getCwd(tid), TOWER), { timeout: 30_000 }).not.toBeNull()
    await win.waitForTimeout(2_000)

    // the fake Tower TUI in front, the job runner (hook reports with the Tower PTY's capability) beside it
    await win.evaluate(({ tid, d }) => (window as AnyApi).electronAPI.pty.write(tid, d), { tid: TOWER, d: `node "${runnerScript}" "${slash(jobsDir)}" -- node "${tuiScript}" "${slash(tuiDir)}"\r` })
    await expect.poll(() => fs.existsSync(path.join(tuiDir, 'ready')) && fs.existsSync(path.join(jobsDir, `${TOWER}.ready`)), { timeout: 30_000, message: 'fake TUI + job runner ready' }).toBe(true)
    let jobN = 0
    const hook = async (event: string, input: Record<string, unknown>) => {
      const n = jobN++
      fs.writeFileSync(path.join(jobsDir, `${TOWER}-${n}.json`), JSON.stringify({ script: 'bat-hook.mjs', args: [event], stdin: JSON.stringify(input) }))
      const res = path.join(jobsDir, `${TOWER}-${n}.res.json`)
      await expect.poll(() => fs.existsSync(res), { timeout: 60_000, message: `hook job ${n}` }).toBe(true)
      return JSON.parse(fs.readFileSync(res, 'utf8')) as { code: number; stdout: string; stderr: string }
    }

    // declare the Tower (contract 2) with the test's server token
    await expect.poll(() => fs.existsSync(path.join(userData, 'server-token.json')), { timeout: 30_000 }).toBe(true)
    const record = JSON.parse(fs.readFileSync(path.join(userData, 'server-token.json'), 'utf8'))
    const token: string = record.encrypted
      ? await app.evaluate(async ({ safeStorage }, data) => (await safeStorage.decryptStringAsync(Buffer.from(data, 'base64'))).result, record.data as string)
      : record.data
    const helperEnv: NodeJS.ProcessEnv = {}
    for (const [k, v] of Object.entries(process.env)) if (!k.startsWith('BAT_') && !k.startsWith('CT_')) helperEnv[k] = v
    Object.assign(helperEnv, {
      BAT_REMOTE_PORT: String(remotePort), BAT_REMOTE_TOKEN: token,
      BAT_SERVER_CERT_PATH: path.join(userData, 'server-cert.json'), BAT_HELPER_LOG_DIR: path.join(tmp, 'helper-logs'), BAT_USER_DATA: tmp,
    })
    const declared = await runHelper(path.join(HELPER_DIR, 'bat-terminal.mjs'), helperEnv, ['--set-role', 'tower', '--terminal-id', TOWER, '--bat-contract', '2'], folder)
    expect(declared.code, declared.stderr).toBe(0)
    expect(declared.stdout).toContain('bat-contract: 2')

    // the Inbox in the right sidebar (its default dock)
    const openPanel = (panel: string) => win.evaluate((p) => window.dispatchEvent(new CustomEvent('bat:open-dock-panel', { detail: { panel: p } })), panel)
    await openPanel('inbox')
    const inbox = win.locator('.inbox-panel').first()
    await expect(inbox).toBeVisible({ timeout: 15_000 })
    await inbox.locator('.inbox-refresh').click()
    await expect(inbox.locator('[data-inbox-verdict]')).toHaveAttribute('data-inbox-verdict', 'match', { timeout: 15_000 })

    const filesPanel = win.locator('.workspace-container.active .workspace-tab-panel.active')
    const toTerminalTab = async () => {
      await win.evaluate(() => window.dispatchEvent(new CustomEvent('workspace-switch-tab', { detail: { tab: 'terminal' } })))
      await win.waitForTimeout(300)
    }
    /** After a click: the「檔案」tab shows `name` in the preview and has a selected tree row. */
    const expectOpened = async (name: string, label: string) => {
      await expect.soft(filesPanel.locator('.file-preview-filename'), `${label}: opened ${name} in the Files tab`).toHaveText(name, { timeout: 15_000 })
      // the tree expands the folders asynchronously after the preview shows the file (run 1: read too early once)
      await expect.poll(() => filesPanel.locator('.file-tree-item.selected').count(), { timeout: 10_000, message: `${label}: a selected row in the file tree` }).toBeGreaterThan(0).catch(() => {})
      const selected = await filesPanel.locator('.file-tree-item.selected').count()
      expect.soft(selected, `${label}: a selected row in the file tree`).toBeGreaterThan(0)
      const shown = await filesPanel.locator('.file-preview-filename').textContent().catch(() => null)
      return { shown, selectedRows: selected }
    }
    const linksIn = (scope: Locator) => scope.locator('.inbox-file-link').evaluateAll(els => els.map(el => ({
      text: el.textContent ?? '', ref: el.getAttribute('data-inbox-file-ref'), title: el.getAttribute('title'),
    })))
    const expectedLinks = [
      { text: 'docs/中文資料夾/說明.md', ref: 'docs/中文資料夾/說明.md', title: 'docs/中文資料夾/說明.md' },
      { text: 'docs/a.md', ref: 'docs/a.md', title: 'docs/a.md' },
      { text: '說明', ref: 'docs/a.md', title: 'docs/a.md' },
      { text: '說明', ref: 'docs/a.md', title: 'docs/a.md' },
    ]

    // ═══ ① T1110: turn cards ═══
    const cards = inbox.locator('[data-tower-card]')
    const cardOf = (token: string) => cards.filter({ hasText: token }).first()
    const texts: Array<[string, string]> = [['T1116-PLAIN', CARD.plain], ['T1116-FILES', CARD.files], ['T1116-MISSING', CARD.missing], ['T1116-MD', CARD.md], ['T1116-LIST', CARD.list], ['T1116-LINKS', cardLinks]]
    for (let i = 0; i < texts.length; i++) {
      const h = await hook('stop', { hook_event_name: 'Stop', last_assistant_message: texts[i][1] })
      expect(h.code, h.stderr).toBe(0)
      await expect(cards, `card ${texts[i][0]} added`).toHaveCount(i + 1, { timeout: 15_000 })
    }
    const t1110: Record<string, unknown> = {}
    // A1: 📎 N on the cards with found files
    const badgeOf = async (token: string) => {
      const b = cardOf(token).locator('[data-tower-card-attachments]')
      return (await b.count()) ? { count: await b.getAttribute('data-tower-card-attachments'), text: (await b.textContent())?.trim(), title: await b.getAttribute('title') } : null
    }
    await expect.soft(cardOf('T1116-FILES').locator('[data-tower-card-attachments]'), 'A1: 📎 on the card with 2 existing files').toHaveAttribute('data-tower-card-attachments', '2', { timeout: 15_000 })
    const badges: Record<string, unknown> = {}
    for (const [token] of texts) badges[token] = await badgeOf(token)
    t1110.badges = badges
    expect.soft((badges['T1116-FILES'] as { text?: string } | null)?.text, 'A1: badge text「📎 2」').toBe('📎 2')
    expect.soft(badges['T1116-PLAIN'], 'A1: no 📎 on plain text').toBeNull()
    expect.soft(badges['T1116-MISSING'], 'A1: no 📎 for a missing file').toBeNull()
    expect.soft(badges['T1116-MD'], 'A1: no 📎 on the Markdown card').toBeNull()
    expect.soft(badges['T1116-LINKS'], 'A1: 📎 on the reference card').not.toBeNull()
    // A3: collapsed previews
    const previews: Record<string, string> = {}
    for (const [token] of texts) previews[token] = (await cardOf(token).locator('.tower-card-preview').textContent()) ?? ''
    t1110.previews = previews
    for (const token of ['T1116-MD', 'T1116-LIST']) {
      const p = previews[token]
      expect.soft(p.includes('**'), `A3: ${token} preview has no **`).toBe(false)
      // T1110 design (D873): the preview strips only links and **bold**; inline code and list / quote markers stay (BUG-225)
      if (token === 'T1116-MD') expect.soft(p.includes('`inline-code`'), `A3: ${token} preview keeps inline code`).toBe(true)
      if (token === 'T1116-LIST') expect.soft(/^\s*-\s/.test(p), `A3: ${token} preview keeps the list marker`).toBe(true)
      expect.soft(/^#/.test(p), `A3: ${token} preview has no heading marks`).toBe(false)
    }
    // A1 open card: file links inside the body; a missing file is plain text
    {
      const c = cardOf('T1116-FILES')
      await c.locator('.tower-card-toggle').click()
      await expect.soft(c.locator('.tower-card-body')).toBeVisible({ timeout: 5_000 })
      const bodyLinks = await linksIn(c.locator('.tower-card-body'))
      t1110.filesCardBodyLinks = bodyLinks
      expect.soft(bodyLinks.map(l => l.ref), 'A1: the open card links both files').toEqual(['docs/a.md', 'docs/中文資料夾/說明.md'])
      await toTerminalTab()
      await c.locator('.tower-card-body .inbox-file-link[data-inbox-file-ref="docs/中文資料夾/說明.md"]').click()
      t1110.openFromBody = await expectOpened('說明.md', 'A1 body link')
      await c.locator('.tower-card-toggle').click() // collapse again
      const m = cardOf('T1116-MISSING')
      await m.locator('.tower-card-toggle').click()
      const missingBody = (await m.locator('.tower-card-body').textContent()) ?? ''
      const missingLinks = await m.locator('.tower-card-body .inbox-file-link').count()
      expect.soft(missingLinks, 'A1: a missing file is not a link').toBe(0)
      expect.soft(missingBody, 'A1: the missing path stays as written').toContain('docs/missing-t1116.md')
      t1110.missingCard = { links: missingLinks }
      await m.locator('.tower-card-toggle').click()
      // A3: the open Markdown card shows the text as written
      const md = cardOf('T1116-MD')
      await md.locator('.tower-card-toggle').click()
      const mdBody = (await md.locator('.tower-card-body').innerText()) ?? ''
      for (const part of ['## **T1116-MD 粗體標題** 與 `inline-code`', '- 清單項目一', '- **清單項目二**', '```ts', 'const t1116 = 1']) {
        expect.soft(mdBody, `A3: the open body keeps「${part}」`).toContain(part)
      }
      expect.soft(await md.locator('.tower-card-body strong, .tower-card-body code, .tower-card-body li, .tower-card-body h2').count(), 'A3: the body is plain text, not rendered Markdown').toBe(0)
      t1110.mdBody = mdBody
      await md.locator('.tower-card-toggle').click()
    }
    // A2:「僅含檔案」
    {
      const filter = inbox.locator('[data-tower-cards-only-files]')
      await expect.soft(filter, 'A2: the filter is shown').toBeVisible()
      t1110.filterLabel = (await filter.textContent())?.trim()
      await filter.click()
      await expect.soft(filter).toHaveAttribute('aria-pressed', 'true')
      const visibleOn = await cards.evaluateAll(els => els.map(el => (el.textContent ?? '').match(/T1116-[A-Z]+/)?.[0] ?? '?'))
      t1110.filterOn = visibleOn
      expect.soft([...visibleOn].sort(), 'A2: only the 📎 cards').toEqual(['T1116-FILES', 'T1116-LINKS'])
      // chips under the collapsed card
      const chips = cardOf('T1116-FILES').locator('[data-tower-card-chips] .inbox-file-chip')
      const chipList = await chips.evaluateAll(els => els.map(el => ({ text: el.textContent, ref: el.getAttribute('data-inbox-file-ref') })))
      t1110.chips = chipList
      expect.soft(chipList.map(c => c.text), 'A1: chips = file names').toEqual(['a.md', '說明.md'])
      await toTerminalTab()
      await chips.filter({ hasText: 'a.md' }).first().click()
      t1110.openFromChip = await expectOpened('a.md', 'A1 chip')
      // A4: widths, filter on (chips shown) and off
      const layouts: Record<string, unknown> = {}
      for (const width of [280, 500]) {
        const reached = await setRightWidth(win, width)
        await win.waitForTimeout(400)
        const section = inbox.locator('[data-inbox-section="messages"]')
        await section.scrollIntoViewIfNeeded()
        const on = await win.evaluate(OVERFLOW, { root: '[data-inbox-section="messages"]', selectors: '.tower-card, .tower-card-head, .tower-card-attach-chips, .inbox-file-chip, .tower-card-attach-badge', inside: '.tower-card-attach-badge, .inbox-file-chip, .tower-card-attach-chips, .tower-card-pin', container: '.tower-card' })
        expect.soft(on?.overflow, `A4: no overflow at ${reached}px (filter on)`).toEqual([])
        expect.soft(on?.outside, `A4: badge / chips inside the card at ${reached}px`).toEqual([])
        // T1118 / BUG-274: the title is not squeezed into a vertical column by the buttons beside it
        const titleOn = await win.evaluate(SECTION_TITLE, '[data-inbox-section="messages"]')
        expect.soft(titleOn?.oneLine, `T1118: 💬 title on one line at ${reached}px (${JSON.stringify(titleOn)})`).toBe(true)
        expect.soft(titleOn?.whole, `T1118: 💬 title shown whole at ${reached}px`).toBe(true)
        expect.soft(titleOn?.buttonsInside, `T1118: 💬 buttons inside the section at ${reached}px`).toBe(true)
        if (reached >= 500) expect.soft(titleOn?.buttonsBeside, `T1118: 💬 buttons beside the title at ${reached}px`).toBe(true)
        await shot(section, `a4-cards-files-only-right-${reached}`, shots)
        await filter.click() // off
        await win.waitForTimeout(300)
        const off = await win.evaluate(OVERFLOW, { root: '[data-inbox-section="messages"]', selectors: '.tower-card, .tower-card-head, .tower-card-attach-badge', inside: '.tower-card-attach-badge, .tower-card-pin', container: '.tower-card' })
        expect.soft(off?.overflow, `A4: no overflow at ${reached}px (filter off)`).toEqual([])
        expect.soft(off?.outside, `A4: badge inside the card at ${reached}px (filter off)`).toEqual([])
        await shot(section, `a4-cards-all-right-${reached}`, shots)
        await filter.click() // on again
        await win.waitForTimeout(300)
        layouts[`right-${reached}`] = { filterOn: on, filterOff: off, title: titleOn }
      }
      t1110.layouts = layouts
      await filter.click() // off
      await expect.soft(filter).toHaveAttribute('aria-pressed', 'false')
      await expect.soft(cards, 'A2: all cards back').toHaveCount(texts.length)
      t1110.filterOffCount = await cards.count()
    }
    results.t1110 = t1110

    // ═══ ③ T1108: references in the U-1 summary and in the LINKS card ═══
    const t1108: Record<string, unknown> = {}
    {
      const row = inbox.locator('[data-inbox-awaiting="U-1"]')
      await expect(row).toBeVisible({ timeout: 15_000 })
      const summary = row.locator('[data-inbox-summary="U-1"]')
      await expect.soft(summary.locator('.inbox-file-link'), 'L1: summary links').toHaveCount(4, { timeout: 15_000 })
      const got = await linksIn(summary)
      t1108.summaryLinks = got
      expect.soft(got, 'L1: summary links, labels and titles').toEqual(expectedLinks)
      const text = (await summary.textContent()) ?? ''
      t1108.summaryText = text
      expect.soft(text, 'L1: the path followed by Chinese stops at the extension').toContain('docs/a.md的說明')
      expect.soft(text, 'L1: a Markdown link to a missing file stays as written').toContain('[壞連結](docs/missing-t1116.md)')
      expect.soft(text.includes('](docs/a.md)'), 'L1: a found Markdown link shows only its label').toBe(false)
      await summary.scrollIntoViewIfNeeded()
      await shot(row, 'l1-summary-u1', shots)
      await toTerminalTab()
      await summary.locator('.inbox-file-link').nth(0).click()
      t1108.l2Chinese = await expectOpened('說明.md', 'L2 Chinese path')
      await toTerminalTab()
      await summary.locator('.inbox-file-link').nth(3).click()
      t1108.l2FileUrl = await expectOpened('a.md', 'L2 file:/// Markdown link')
      // the LINKS card, open
      const c = cardOf('T1116-LINKS')
      await c.locator('.tower-card-toggle').click()
      const body = c.locator('.tower-card-body')
      await expect.soft(body.locator('.inbox-file-link'), 'L1: card links').toHaveCount(4, { timeout: 15_000 })
      const cardGot = await linksIn(body)
      t1108.cardLinks = cardGot
      expect.soft(cardGot, 'L1: card links, labels and titles').toEqual(expectedLinks)
      const cardText = (await body.textContent()) ?? ''
      expect.soft(cardText).toContain('docs/a.md的說明')
      expect.soft(cardText).toContain('[壞連結](docs/missing-t1116.md)')
      await shot(c, 'l1-card-links', shots)
      await toTerminalTab()
      await body.locator('.inbox-file-link').nth(2).click()
      t1108.l2CardMarkdown = await expectOpened('a.md', 'L2 card Markdown link')
      await c.locator('.tower-card-toggle').click()
    }
    results.t1108 = t1108

    // ═══ ② T1113: 產出文件 ═══
    const t1113: Record<string, unknown> = {}
    const order = async () => inbox.locator('[data-inbox-section]').evaluateAll(els => els.map(el => el.getAttribute('data-inbox-section')))
    const tabBadge = async () => win.locator('.inbox-tab-badge').first().getAttribute('data-inbox-badge').catch(() => null)
    const refreshInbox = async () => { await inbox.locator('.inbox-refresh').click(); await win.waitForTimeout(800) }
    const delivSection = inbox.locator('[data-inbox-section="deliverables"]')
    const delivCard = (name: string) => inbox.locator('[data-deliverable-card]').filter({ has: win.locator('.inbox-deliv-name', { hasText: name }) }).first()

    // D6 — no work order, then one without `deliverables`: no section, same order; then malformed items: one line
    {
      await refreshInbox()
      const base = await order()
      const badgeBase = await tabBadge()
      fs.writeFileSync(path.join(ctDir, 'T9100-old-no-deliverables.md'), workOrder('T9100', '2026-12-11T00:10:00+08:00', null))
      await refreshInbox()
      await win.waitForTimeout(1_000)
      const withOld = await order()
      expect.soft(withOld, 'D6: an order without `deliverables` → same section order').toEqual(base)
      expect.soft(withOld.some(s => (s ?? '').startsWith('deliverables')), 'D6: no 產出文件 section').toBe(false)
      fs.writeFileSync(path.join(ctDir, 'T9099-bad-deliverables.md'), workOrder('T9099', '2026-12-11T00:05:00+08:00', ['../x.md', '_ct-workorders/T9099-bad-deliverables.md']))
      await refreshInbox()
      const note = inbox.locator('[data-deliverables-skipped]')
      await expect.soft(note, 'D6: one muted line for malformed items').toHaveCount(1, { timeout: 15_000 })
      const noteText = (await note.first().textContent().catch(() => '')) ?? ''
      expect.soft(await note.first().getAttribute('data-deliverables-skipped').catch(() => null), 'D6: 2 skipped').toBe('2')
      expect.soft(noteText, 'D6: the line').toContain('格式不符或路徑不允許，已略過')
      await expect.soft(delivSection, 'D6: still no section, only the line').toHaveCount(0)
      t1113.d6 = { base, withOld, withBad: await order(), noteText, badgeBase }
    }

    // D1 — one hot work order with 2 existing documents (docs/… + _ct-workorders/research/…)
    const t9101 = (extra = '') => workOrder('T9101', '2026-12-11T00:20:00+08:00', [
      { path: REPORT_V1, summary: 'T1116 驗收報告第一版', categories: ['驗收報告'], series: 't1116-report', version: 'v1' },
      { path: RESEARCH, summary: 'T1116 方案比較', categories: ['研究'] },
    ], extra)
    {
      const badgeBefore = await tabBadge()
      fs.writeFileSync(path.join(ctDir, 'T9101-deliverables.md'), t9101())
      await refreshInbox()
      await expect.soft(delivSection, 'D1: 產出文件 section').toBeVisible({ timeout: 15_000 })
      await expect.soft(inbox.locator('[data-deliverable-card]'), 'D1: two cards').toHaveCount(2, { timeout: 15_000 })
      const count = delivSection.locator('[data-deliverables-unread]')
      await expect.soft(count, 'D1: 2 unread').toHaveAttribute('data-deliverables-unread', '2')
      const countText = (await count.textContent().catch(() => '')) ?? ''
      expect.soft(countText, 'D1: title「2 未閱」').toContain('2 未閱')
      const badgeAfter = await tabBadge()
      expect.soft(badgeAfter, 'D1: the Inbox tab number does not change').toBe(badgeBefore)
      const sectionsWith = await order()
      t1113.d1Order = sectionsWith
      const di = sectionsWith.indexOf('deliverables')
      expect.soft(di > sectionsWith.indexOf('workers') && di < sectionsWith.indexOf('messages'), 'D1: section between Worker 等你 and 塔台訊息').toBe(true)
      await toTerminalTab()
      await delivCard('T1116-報告.md').locator('[data-deliverable-open]').click()
      const opened = await expectOpened('T1116-報告.md', 'D1 open')
      await expect.soft(delivCard('T1116-報告.md'), 'D1: the opened card is seen').toHaveAttribute('data-deliverable-unread', 'false', { timeout: 10_000 })
      await expect.soft(count, 'D1: 1 unread left').toHaveAttribute('data-deliverables-unread', '1')
      t1113.d1 = { countText, badgeBefore, badgeAfter, opened, sectionsWith }
    }

    // D3 (Inbox) — overwrite the seen document, then a `_ct-workorders/` change → unread again
    const overwrite = (rel: string, body: string, ageSec: number) => {
      const file = path.join(folder, ...rel.split('/'))
      fs.writeFileSync(file, body)
      const t = new Date(Date.now() + ageSec * 1000)
      fs.utimesSync(file, t, t)
      return fs.statSync(file).mtimeMs
    }
    {
      const mtime = overwrite(REPORT_V1, '# T1116 報告 v1（覆寫）\n', 120)
      fs.writeFileSync(path.join(ctDir, 'T9100-old-no-deliverables.md'), workOrder('T9100', '2026-12-11T00:10:00+08:00', null, 'touched'))
      await expect.soft(delivCard('T1116-報告.md'), 'D3: overwritten + `_ct-workorders/` change → unread (Inbox)').toHaveAttribute('data-deliverable-unread', 'true', { timeout: 20_000 })
      t1113.d3Inbox = { mtime, unread: await delivCard('T1116-報告.md').getAttribute('data-deliverable-unread') }
    }

    // D2 — the Control Tower「📦 產出」tab; an .xlsx from a second work order; a recorder for shell:open-path
    await app.evaluate(({ ipcMain }) => {
      const g = globalThis as unknown as { __t1116Opened: string[] }
      g.__t1116Opened = []
      ipcMain.removeHandler('shell:open-path')
      ipcMain.handle('shell:open-path', async (_e, p: string) => { g.__t1116Opened.push(String(p)); return 'opened' })
    })
    const openedPaths = () => app.evaluate(() => (globalThis as unknown as { __t1116Opened: string[] }).__t1116Opened)
    fs.writeFileSync(path.join(ctDir, 'T9102-sheet.md'), workOrder('T9102', '2026-12-11T00:30:00+08:00', [
      { path: SHEET, summary: 'T1116 數據表', categories: ['試算表'] },
    ]))
    await refreshInbox()
    await expect.soft(inbox.locator('[data-deliverable-card]'), 'D2: three cards in the Inbox').toHaveCount(3, { timeout: 15_000 })
    await shot(delivSection, 'd-inbox-deliverables-default', shots)
    await openPanel('control-tower')
    const ct = win.locator('.ct-panel').first()
    await expect(ct).toBeVisible({ timeout: 15_000 })
    await ct.locator('[data-ct-tab="deliverables"]').click()
    const ctView = ct.locator('[data-ct-deliverables]')
    await expect(ctView).toBeVisible({ timeout: 15_000 })
    const ctCards = ctView.locator('[data-ct-deliverable]')
    const ctCard = (name: string) => ctCards.filter({ has: win.locator('.ct-deliv-name', { hasText: name }) }).first()
    const ctNames = () => ctCards.locator('.ct-deliv-name').allTextContents()
    {
      await expect.soft(ctCards, 'D2: three cards').toHaveCount(3, { timeout: 15_000 })
      const d2: Record<string, unknown> = { all: await ctNames() }
      await ctView.locator('[data-ct-deliv-search]').fill('研究')
      await expect.soft(ctCards, 'D2: search「研究」').toHaveCount(1, { timeout: 5_000 })
      d2.search = await ctNames()
      expect.soft(d2.search, 'D2: search finds the research report').toEqual(['T9101-研究.md'])
      await ctView.locator('[data-ct-deliv-search]').fill('')
      await expect.soft(ctCards).toHaveCount(3)
      await ctView.locator('[data-ct-deliv-cat="試算表"]').click()
      await expect.soft(ctCards, 'D2: category filter').toHaveCount(1, { timeout: 5_000 })
      d2.category = await ctNames()
      expect.soft(d2.category).toEqual(['T1116-數據.xlsx'])
      await ctView.locator('[data-ct-deliv-cat="*"]').click()
      await ctView.locator('[data-ct-deliv-mode="category"]').click()
      const sections = await ctView.locator('[data-ct-deliv-section]').evaluateAll(els => els.map(el => el.getAttribute('data-ct-deliv-section')))
      d2.byCategory = sections
      expect.soft([...sections].sort(), 'D2: by category → one 📁 group each').toEqual(['研究', '試算表', '驗收報告'].sort())
      await shot(ctView, 'd2-ct-by-category', shots)
      await ctView.locator('[data-ct-deliv-mode="time"]').click()
      d2.byTime = await ctNames()
      expect.soft(d2.byTime, 'D2: by time, newest first').toEqual(['T1116-數據.xlsx', 'T1116-報告.md', 'T9101-研究.md'])
      // ▸ details of the .xlsx
      const xl = ctCard('T1116-數據.xlsx')
      await xl.locator('[data-ct-deliv-expand]').click()
      const details = xl.locator('[data-ct-deliv-details]')
      await expect.soft(details, 'D2: ▸ details').toBeVisible()
      const detailText = (await details.innerText().catch(() => '')) ?? ''
      d2.details = detailText
      for (const part of [SHEET, 'T1116 數據表', 'T9102']) expect.soft(detailText, `D2: details show ${part}`).toContain(part)
      const size = (await details.locator('[data-ct-deliv-size]').textContent().catch(() => '')) ?? ''
      expect.soft(size.length, 'D2: details show the size').toBeGreaterThan(0)
      const timeShown = await details.locator('.deliv-muted').allTextContents()
      expect.soft(timeShown.length, 'D2: details show size and time').toBeGreaterThanOrEqual(2)
      d2.size = size
      d2.time = timeShown
      // local window: system open + open folder (recorded, nothing really opened)
      const ext = xl.locator('[data-ct-deliv-external]')
      const dir = xl.locator('[data-ct-deliv-folder]')
      await expect.soft(ext, 'D2:「以系統程式開啟」on a local window').toBeVisible()
      await expect.soft(dir, 'D2:「開啟所在資料夾」on a local window').toBeVisible()
      d2.externalLabel = (await ext.textContent().catch(() => null))
      d2.folderLabel = (await dir.textContent().catch(() => null))
      await ext.click().catch(() => {})
      await dir.click().catch(() => {})
      await expect.poll(async () => (await openedPaths()).length, { timeout: 10_000 }).toBe(2)
      const opened = await openedPaths()
      d2.recorded = opened
      const norm = (p: string) => path.resolve(p).toLowerCase()
      expect.soft(norm(opened[0] ?? ''), 'D2: system open = the .xlsx').toBe(norm(path.join(folder, ...SHEET.split('/'))))
      expect.soft(norm(opened[1] ?? ''), 'D2: open folder = its folder').toBe(norm(path.join(folder, 'docs', 'sheets')))
      // BUG-276 / T1120: each path sent to shell:open-path uses one separator (Windows: `\` only)
      d2.mixedSeparators = opened.filter(p => p.includes('/') && p.includes('\\'))
      expect.soft(d2.mixedSeparators, 'D2: no recorded path mixes `\\` and `/` (BUG-276)').toEqual([])
      if (process.platform === 'win32') expect.soft(opened.filter(p => p.includes('/')), 'D2: Windows paths use `\\` only (BUG-276)').toEqual([])
      const mdExt = await ctCard('T9101-研究.md').locator('[data-ct-deliv-external]').count()
      d2.markdownHasSystemOpen = mdExt > 0
      await xl.locator('[data-ct-deliv-expand]').click()
      t1113.d2 = d2
    }

    // D3 (Control Tower) — seen → overwrite again → ↻ → unread
    {
      const rep = ctCard('T1116-報告.md')
      if ((await rep.getAttribute('data-ct-deliverable-unread')) === 'true') await rep.locator('[data-ct-deliv-seen-toggle]').click()
      await expect.soft(rep).toHaveAttribute('data-ct-deliverable-unread', 'false', { timeout: 5_000 })
      const mtime = overwrite(REPORT_V1, '# T1116 報告 v1（再覆寫）\n', 240)
      await ct.locator('.ct-refresh-btn').click()
      await expect.soft(ctCard('T1116-報告.md'), 'D3: overwritten + ↻ → unread (Control Tower)').toHaveAttribute('data-ct-deliverable-unread', 'true', { timeout: 20_000 })
      t1113.d3Ct = { mtime }
    }

    // D4 — the same series from a newer work order with a new file name
    put(REPORT_V2, '# T1116 報告 v2\n')
    fs.writeFileSync(path.join(ctDir, 'T9103-report-v2.md'), workOrder('T9103', '2026-12-11T00:40:00+08:00', [
      { path: REPORT_V2, summary: 'T1116 驗收報告第二版', categories: ['驗收報告'], series: 't1116-report', version: 'v2' },
    ]))
    await openPanel('inbox')
    await refreshInbox()
    {
      const d4: Record<string, unknown> = {}
      const grp = delivCard('T1116-報告-v2.md')
      await expect.soft(inbox.locator('[data-deliverable-card]'), 'D4: still three groups (the series is one)').toHaveCount(3, { timeout: 15_000 })
      const hist = grp.locator('[data-deliverable-history-toggle]')
      await expect.soft(hist, 'D4: 🕒2').toHaveText('🕒2', { timeout: 15_000 })
      await hist.click()
      const old = grp.locator('[data-deliverable-open-old]')
      await expect.soft(old, 'D4: one older version').toHaveCount(1)
      d4.history = await grp.locator('[data-deliverable-version]').allInnerTexts()
      await toTerminalTab()
      await old.first().click()
      d4.openOld = await expectOpened('T1116-報告.md', 'D4 open old')
      const banner = filesPanel.locator('[data-old-version-banner]')
      await expect.soft(banner, 'D4: old-version banner').toBeVisible({ timeout: 10_000 })
      d4.banner = (await banner.textContent().catch(() => null))
      await shot(filesPanel, 'd4-old-version-banner', shots)
      await banner.locator('[data-switch-latest]').click()
      d4.switched = await expectOpened('T1116-報告-v2.md', 'D4 switch to latest')
      await expect.soft(filesPanel.locator('[data-old-version-banner]'), 'D4: banner gone').toHaveCount(0)
      await hist.click()
      t1113.d4 = d4
    }

    // D5 — archive the .xlsx work order
    {
      const archive = path.join(ctDir, '_archive', 'workorders')
      fs.mkdirSync(archive, { recursive: true })
      fs.renameSync(path.join(ctDir, 'T9102-sheet.md'), path.join(archive, 'T9102-sheet.md'))
      await refreshInbox()
      await expect.soft(delivCard('T1116-數據.xlsx'), 'D5: gone from the Inbox').toHaveCount(0, { timeout: 15_000 })
      await openPanel('control-tower')
      await ct.locator('[data-ct-tab="deliverables"]').click()
      await ct.locator('.ct-refresh-btn').click()
      await expect.soft(ctCard('T1116-數據.xlsx'), 'D5: gone from the tab without 含歸檔').toHaveCount(0, { timeout: 15_000 })
      await ctView.locator('[data-ct-deliv-archived]').check()
      const xl = ctCard('T1116-數據.xlsx')
      await expect.soft(xl, 'D5: back with 含歸檔').toBeVisible({ timeout: 15_000 })
      const cls = (await xl.getAttribute('class').catch(() => '')) ?? ''
      const opacity = await xl.evaluate(el => getComputedStyle(el).opacity).catch(() => null)
      expect.soft(cls, 'D5: archived style').toContain('ct-archived-item')
      expect.soft(Number(opacity), 'D5: dimmed').toBeLessThan(1)
      await shot(ctView, 'd5-ct-with-archived', shots)
      t1113.d5 = { cls, opacity }
      await ctView.locator('[data-ct-deliv-archived]').uncheck()
    }

    // screenshots: the Inbox section and the Control Tower tab at 280 / 500, then each in a workspace tab
    {
      const layouts: Record<string, unknown> = {}
      for (const width of [280, 500]) {
        await openPanel('inbox')
        const reached = await setRightWidth(win, width)
        await win.waitForTimeout(400)
        await delivSection.scrollIntoViewIfNeeded()
        layouts[`inbox-right-${reached}`] = await win.evaluate(OVERFLOW, { root: '[data-inbox-section="deliverables"]', selectors: '.inbox-deliv-card, .inbox-deliv-row', inside: '.inbox-deliv-name, .deliv-seen-btn, .deliv-hist-btn, .deliv-cat, .deliv-ver', container: '.inbox-deliv-card' })
        // T1118 / BUG-274: the 📦 title is not squeezed into a vertical column by the buttons beside it
        const delivTitle = await win.evaluate(SECTION_TITLE, '[data-inbox-section="deliverables"]')
        layouts[`inbox-right-${reached}-title`] = delivTitle
        expect.soft(delivTitle?.oneLine, `T1118: 📦 title on one line at ${reached}px (${JSON.stringify(delivTitle)})`).toBe(true)
        expect.soft(delivTitle?.whole, `T1118: 📦 title shown whole at ${reached}px`).toBe(true)
        expect.soft(delivTitle?.buttonsInside, `T1118: 📦 buttons inside the section at ${reached}px`).toBe(true)
        if (reached >= 500) expect.soft(delivTitle?.buttonsBeside, `T1118: 📦 buttons beside the title at ${reached}px`).toBe(true)
        await shot(delivSection, `d-inbox-deliverables-right-${reached}`, shots)
        await openPanel('control-tower')
        await ct.locator('[data-ct-tab="deliverables"]').click()
        await win.waitForTimeout(400)
        layouts[`ct-right-${reached}`] = await win.evaluate(OVERFLOW, { root: '[data-ct-deliverables]', selectors: '.ct-deliv-card, .ct-deliv-card-head, .ct-deliv-actions', inside: '.ct-deliv-name, .ct-view-file-btn, .ct-deliv-expand-btn, .deliv-seen-btn', container: '.ct-deliv-card' })
        await shot(ctView, `d-ct-deliverables-right-${reached}`, shots)
      }
      // ↗ move both to a workspace tab
      for (const panel of ['inbox', 'control-tower']) {
        await openPanel(panel)
        await win.waitForTimeout(300)
        await win.locator('.right-sidebar-tab.active').first().click({ button: 'right' })
        await win.locator('.context-menu .context-menu-item').nth(1).click()
        await win.waitForTimeout(800)
        await openPanel(panel)
        await win.waitForTimeout(800)
      }
      await openPanel('inbox')
      const mainInbox = win.locator('.workspace-container.active .inbox-panel').first()
      await expect.soft(mainInbox).toBeVisible({ timeout: 15_000 })
      const mainSection = mainInbox.locator('[data-inbox-section="deliverables"]')
      layouts['inbox-main'] = await win.evaluate(OVERFLOW, { root: '.workspace-container.active [data-inbox-section="deliverables"]', selectors: '.inbox-deliv-card, .inbox-deliv-row', inside: '.inbox-deliv-name, .deliv-seen-btn, .deliv-hist-btn, .deliv-cat, .deliv-ver', container: '.inbox-deliv-card' })
      layouts['inbox-main-title'] = await win.evaluate(SECTION_TITLE, '.workspace-container.active [data-inbox-section="deliverables"]')
      const mainTitle = layouts['inbox-main-title'] as { oneLine?: boolean; buttonsBeside?: boolean } | null
      expect.soft(mainTitle?.oneLine, 'T1118: 📦 title on one line in a workspace tab').toBe(true)
      expect.soft(mainTitle?.buttonsBeside, 'T1118: 📦 buttons beside the title in a workspace tab').toBe(true)
      await shot(mainSection, 'd-inbox-deliverables-main', shots)
      await openPanel('control-tower')
      const mainCt = win.locator('.workspace-container.active .ct-panel').first()
      await expect.soft(mainCt).toBeVisible({ timeout: 15_000 })
      await mainCt.locator('[data-ct-tab="deliverables"]').click()
      await win.waitForTimeout(500)
      layouts['ct-main'] = await win.evaluate(OVERFLOW, { root: '.workspace-container.active [data-ct-deliverables]', selectors: '.ct-deliv-card, .ct-deliv-card-head, .ct-deliv-actions', inside: '.ct-deliv-name, .ct-view-file-btn, .ct-deliv-expand-btn, .deliv-seen-btn', container: '.ct-deliv-card' })
      await shot(mainCt.locator('[data-ct-deliverables]'), 'd-ct-deliverables-main', shots)
      t1113.layouts = layouts
    }

    // D7 — seen marks across a relaunch of the same runtime
    {
      const mainCtView = win.locator('.workspace-container.active [data-ct-deliverables]').first()
      const research = mainCtView.locator('[data-ct-deliverable]').filter({ has: win.locator('.ct-deliv-name', { hasText: 'T9101-研究.md' }) }).first()
      if ((await research.getAttribute('data-ct-deliverable-unread')) === 'true') await research.locator('[data-ct-deliv-seen-toggle]').click()
      await expect.soft(research).toHaveAttribute('data-ct-deliverable-unread', 'false', { timeout: 5_000 })
      const snapshot = (view: Locator) => view.locator('[data-ct-deliverable]').evaluateAll(els => Object.fromEntries(els.map(el => [
        el.querySelector('.ct-deliv-name')?.textContent ?? '?', el.getAttribute('data-ct-deliverable-unread'),
      ])))
      const before = await snapshot(mainCtView)
      t1113.d7Before = before
      expect.soft(Object.values(before), 'D7: one seen and one unread before the relaunch').toEqual(expect.arrayContaining(['true', 'false']))
      await closeIsolated(inst, log, { keepUserData: true })
      inst = undefined
      relaunch = await launchIsolated('t1116', log, { runtimeId })
      const w2 = relaunch.win
      await sizeWindow(relaunch)
      await expect.poll(async () => (await w2.evaluate(async () => (window as AnyApi).electronAPI.workspace.load())) !== null, { timeout: 30_000 }).toBe(true)
      await w2.waitForTimeout(2_000)
      await w2.evaluate(() => window.dispatchEvent(new CustomEvent('bat:open-dock-panel', { detail: { panel: 'control-tower' } })))
      const ct2 = w2.locator('.ct-panel').first()
      await expect(ct2).toBeVisible({ timeout: 20_000 })
      await ct2.locator('[data-ct-tab="deliverables"]').click()
      const view2 = ct2.locator('[data-ct-deliverables]')
      await expect.soft(view2.locator('[data-ct-deliverable]'), 'D7: cards after the relaunch').toHaveCount(Object.keys(before).length, { timeout: 20_000 })
      await w2.waitForTimeout(1_000)
      const after = await snapshot(view2)
      t1113.d7After = after
      expect.soft(after, 'D7: seen / unread survive the relaunch (Control Tower)').toEqual(before)
      await shot(view2, 'd7-ct-after-relaunch', shots)
      // the Inbox (a workspace tab now): gated by the state file only (the Tower's PTY is new, nothing declared)
      await w2.evaluate(() => window.dispatchEvent(new CustomEvent('bat:open-dock-panel', { detail: { panel: 'inbox' } })))
      const inbox2 = w2.locator('.inbox-panel').first()
      await expect.soft(inbox2).toBeVisible({ timeout: 20_000 })
      const verdict = await inbox2.locator('[data-inbox-verdict]').getAttribute('data-inbox-verdict', { timeout: 10_000 }).catch(() => null)
      if (verdict === 'match') {
        await expect.soft(inbox2.locator('[data-deliverable-card]')).toHaveCount(2, { timeout: 20_000 })
        const inboxAfter = await inbox2.locator('[data-deliverable-card]').evaluateAll(els => Object.fromEntries(els.map(el => [
          el.querySelector('.inbox-deliv-name')?.textContent ?? '?', el.getAttribute('data-deliverable-unread'),
        ])))
        t1113.d7InboxAfter = inboxAfter
        for (const [name, unread] of Object.entries(inboxAfter)) expect.soft(unread, `D7: Inbox ${name} as before`).toBe(before[name])
        await shot(inbox2.locator('[data-inbox-section="deliverables"]'), 'd7-inbox-after-relaunch', shots)
      } else {
        t1113.d7InboxAfter = `SKIP: Inbox verdict after relaunch = ${verdict}`
      }
    }
    results.t1113 = t1113
    log(`results ${JSON.stringify(results)}`)
  } finally {
    saveResults(results)
    if (inst) await closeIsolated(inst, log)
    if (relaunch) await closeIsolated(relaunch, log)
    try { fs.rmSync(tmp, { recursive: true, force: true, maxRetries: 20, retryDelay: 200 }) } catch (e) { log(`could not remove ${tmp}: ${e instanceof Error ? e.message : String(e)}`) }
  }
})

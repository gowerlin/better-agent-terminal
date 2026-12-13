// T1105 (D845, A-42): automated acceptance of v0.8.3-pre.1, part B — two layout items that T1102 / T1095 left
// for a person ("AI 無法可靠判斷版面感受"), turned into measurable checks plus screenshots for the Tower:
//
//   ① the Inbox's sent cards (T1102, PR #34 option C): a contract-2 `_tower-state.md` with a single-choice, a
//      multiple-choice (`multi`) and a free-answer question, an unsent question and two user actions.
//      S1: sent rows fold into compact cards (pill「✓ … · HH:MM」,「回答：…」,「修改 / 重送 ▾」), unsent rows stay as
//          they were, expand / collapse toggles, a failed send (no Tower: `no-target`) does not fold;
//      S2: a screenshot of the Inbox with sent cards next to unsent rows, and WCAG contrast ratios of the pill
//          text, the「回答：」text and the colour bar (text < 4.5 or bar < 3 → noted as「對比偏低」, not a failure).
//          BAT has no light UI theme (only the dark CSS variables in `src/styles/base.css`; `settings.theme` has no
//          reader), so only the dark theme is measured — see the spec's results JSON (`lightTheme`);
//      S3: no horizontal overflow of the cards at a narrow (280px) and a wide sidebar (500px = the right sidebar's
//          maximum, `MAX_SNIPPET_WIDTH`) and docked in a workspace tab (wider); a long answer wraps / is cut and the
//          answer's `title` holds the whole line.
//   ② the snippet panel docked in a sidebar (PR #35 / T1095〈#35 實機驗收〉):
//      P1 / P2: right sidebar, then left sidebar (moved with the tab's context menu), each dragged wider than 280px
//          and narrower: panel width = the sidebar's content width (±2px), no horizontal overflow, the header
//          buttons and the list inside the sidebar. The left sidebar's maximum is 400px (`MAX_SIDEBAR_WIDTH`).
//      P3: docked in a sidebar only the wrapper draws a vertical border (the panel's left / right borders are 0);
//      P4: docked back in a workspace tab → it fills the tab.
//
// Widths are changed by dragging the sidebars' resize handles (as a user does). Isolated instances only
// (`--runtime=e2e-*`); `BAT_E2E_EXECUTABLE` runs the installed build. Screenshots and `results.json` go to
// `%TEMP%/bat-t1105-shots/<version>-<YYYYMMDD-HHMMSS>/` (kept for the Tower). Layout measurements use `expect.soft`, so one case failing does
// not hide the others. Windows only (a pwsh Tower tab, as e2e/t0913).
import { test, expect, type Locator, type Page } from '@playwright/test'
import { execFile } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { E2E_EXECUTABLE, REPO_ROOT, closeIsolated, launchIsolated, testLogger, type IsolatedInstance } from './fixtures/electron-isolation'
import { acceptanceShotsDir } from './fixtures/acceptance-shots'

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type AnyApi = any

const log = testLogger('t1105')
/** Screenshots and evidence of this run: `<tmp>/bat-t1105-shots/<version>-<YYYYMMDD-HHMMSS>/` (T1128). */
const shotsDir = () => acceptanceShotsDir('t1105')
const resultsFile = () => path.join(shotsDir(), 'results.json')
/** The helpers of the build under test (the installed ones for `BAT_E2E_EXECUTABLE`). */
const HELPER_DIR = E2E_EXECUTABLE ? path.join(path.dirname(E2E_EXECUTABLE), 'resources', 'scripts') : path.join(REPO_ROOT, 'scripts')
const slash = (p: string) => p.split(path.sep).join('/')

function saveResult(key: string, value: unknown): void {
  fs.mkdirSync(shotsDir(), { recursive: true })
  let all: Record<string, unknown> = {}
  try { all = JSON.parse(fs.readFileSync(resultsFile(), 'utf8')) } catch { /* first */ }
  all[key] = value
  all.executable = E2E_EXECUTABLE || '(source build)'
  fs.writeFileSync(resultsFile(), JSON.stringify(all, null, 2))
}

async function shot(target: Page | Locator, name: string): Promise<string> {
  fs.mkdirSync(shotsDir(), { recursive: true })
  const file = path.join(shotsDir(), `${name}.png`)
  await target.screenshot({ path: file })
  log(`screenshot ${file}`)
  return file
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

/** A fixed window size, so the layouts are comparable between runs. */
async function sizeWindow(inst: IsolatedInstance): Promise<void> {
  await inst.app.evaluate(({ BrowserWindow }) => {
    const w = BrowserWindow.getAllWindows()[0]
    if (w.isMaximized()) w.unmaximize()
    w.setSize(1600, 1000)
    w.center()
  })
  await inst.win.waitForTimeout(500)
}

/** One workspace (`folder`) with the given tabs, saved and reloaded (as e2e/t0913). */
async function seedWorkspace(win: Page, ws: string, folder: string, terminals: Array<{ id: string; title: string }>): Promise<void> {
  await expect.poll(async () => (await win.evaluate(async () => (window as AnyApi).electronAPI.workspace.load())) !== null, { timeout: 30_000 }).toBe(true)
  const seed = {
    workspaces: [{ id: ws, name: ws, folderPath: folder, createdAt: Date.now() }],
    activeWorkspaceId: ws, activeGroup: null,
    terminals: terminals.map(t => ({ id: t.id, workspaceId: ws, type: 'terminal', title: t.title, cwd: folder })),
    activeTerminalId: terminals[0]?.id ?? null,
  }
  expect(await win.evaluate(async (data) => (window as AnyApi).electronAPI.workspace.save(data), JSON.stringify(seed))).toBe(true)
  await win.reload()
  await win.waitForLoadState('domcontentloaded')
  if (terminals[0]) {
    await expect.poll(async () => win.evaluate((tid) => (window as AnyApi).electronAPI.pty.getCwd(tid), terminals[0].id), { timeout: 30_000 }).not.toBeNull()
  }
  await win.waitForTimeout(1_500)
}

/** Drags a resize handle by `dx` pixels in small steps (ResizeHandle batches the moves per animation frame). */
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

/** Sets a sidebar's width by dragging its handle; returns the width reached (clamped by the app). */
async function setSidebarWidth(win: Page, side: 'left' | 'right', target: number): Promise<number> {
  const wrapper = win.locator(side === 'left' ? '.left-sidebar-wrapper' : '.right-sidebar-wrapper').first()
  const handle = win.locator(side === 'left' ? '.left-sidebar-wrapper + .resize-handle' : 'main.main-content + .resize-handle').first()
  let width = (await wrapper.boundingBox())!.width
  for (let attempt = 0; attempt < 4 && Math.abs(target - width) > 1; attempt++) {
    // left: dragging right widens; right: dragging left widens
    await dragHandle(win, handle, side === 'left' ? target - width : width - target)
    const next = (await wrapper.boundingBox())!.width
    if (Math.abs(next - width) < 0.5) break // clamped
    width = next
  }
  return Math.round((await wrapper.boundingBox())!.width)
}

/**
 * In the page: WCAG 2 contrast of a card's pill text,「回答：」text and colour bar. Backgrounds are composited from
 * the element up to the root (background colours and 90deg linear gradients, as the card's background), sampled at
 * three x positions of the element (left / middle / right); the lowest ratio is kept.
 */
const CARD_CONTRAST = (id: string) => {
  type C = [number, number, number, number]
  const parse = (s: string): C | null => {
    const m = /rgba?\(([^)]+)\)/.exec(s)
    if (!m) return null
    const p = m[1].split(/[\s,/]+/).filter(Boolean).map(Number)
    return [p[0], p[1], p[2], p.length > 3 ? p[3] : 1]
  }
  const over = (top: C, bot: C): C => {
    const a = top[3] + bot[3] * (1 - top[3])
    if (a === 0) return [0, 0, 0, 0]
    const ch = (i: number) => (top[i] * top[3] + bot[i] * bot[3] * (1 - top[3])) / a
    return [ch(0), ch(1), ch(2), a]
  }
  const gradientAt = (img: string, frac: number): C | null => {
    const m = /^linear-gradient\((.*)\)$/.exec((img || '').trim())
    if (!m || !/^90deg\s*,/.test(m[1])) return null
    const stops: Array<{ c: C; p: number }> = []
    const re = /(rgba?\([^)]*\))\s*([\d.]+)%/g
    let s: RegExpExecArray | null
    while ((s = re.exec(m[1]))) { const c = parse(s[1]); if (c) stops.push({ c, p: Number(s[2]) / 100 }) }
    if (stops.length === 0) return null
    const f = Math.min(1, Math.max(0, frac))
    if (f <= stops[0].p) return stops[0].c
    for (let i = 1; i < stops.length; i++) {
      if (f <= stops[i].p) {
        // CSS gradients interpolate in premultiplied-alpha space
        const a = stops[i - 1]; const b = stops[i]; const t = (f - a.p) / ((b.p - a.p) || 1)
        const alpha = a.c[3] + (b.c[3] - a.c[3]) * t
        if (alpha === 0) return [0, 0, 0, 0]
        const ch = (k: number) => (a.c[k] * a.c[3] + (b.c[k] * b.c[3] - a.c[k] * a.c[3]) * t) / alpha
        return [ch(0), ch(1), ch(2), alpha]
      }
    }
    return stops[stops.length - 1].c
  }
  const bgAt = (el: Element, x: number): C => {
    const chain: Element[] = []
    for (let n: Element | null = el; n; n = n.parentElement) chain.unshift(n)
    let c: C = [255, 255, 255, 1]
    for (const n of chain) {
      const cs = getComputedStyle(n)
      const bc = parse(cs.backgroundColor)
      if (bc && bc[3] > 0) c = over(bc, c)
      const r = n.getBoundingClientRect()
      const g = gradientAt(cs.backgroundImage, r.width ? (x - r.left) / r.width : 0)
      if (g && g[3] > 0) c = over(g, c)
    }
    return c
  }
  const lum = (c: C) => {
    const f = (v: number) => { v /= 255; return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4) }
    return 0.2126 * f(c[0]) + 0.7152 * f(c[1]) + 0.0722 * f(c[2])
  }
  const ratio = (a: C, b: C) => { const l1 = lum(a); const l2 = lum(b); return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05) }
  const hex = (c: C) => '#' + c.slice(0, 3).map(v => Math.round(v).toString(16).padStart(2, '0')).join('')
  const round = (v: number) => Math.round(v * 100) / 100
  const text = (el: Element | null) => {
    if (!el) return null
    const r = el.getBoundingClientRect()
    const fg0 = parse(getComputedStyle(el).color)!
    let best: { ratio: number; fg: string; bg: string } | null = null
    for (const x of [r.left + 3, r.left + r.width / 2, r.right - 3]) {
      const bg = bgAt(el, x)
      const fg = over(fg0, bg)
      const v = ratio(fg, bg)
      if (!best || v < best.ratio) best = { ratio: round(v), fg: hex(fg), bg: hex(bg) }
    }
    return best
  }
  const row = document.querySelector(`[data-inbox-awaiting="${id}"], [data-inbox-action="${id}"]`)
  if (!row) return null
  const rr = row.getBoundingClientRect()
  const cs = getComputedStyle(row)
  const bar = parse(cs.borderLeftColor)!
  const outer = bgAt(row.parentElement!, rr.left - 1)
  const inner = bgAt(row, rr.left + parseFloat(cs.borderLeftWidth) + 2)
  // the painted layers under the answer (evidence for the composited background)
  const layers: string[] = []
  for (let n: Element | null = row.querySelector(`.inbox-sent-inline[data-inbox-sent="${id}"]`); n; n = n.parentElement) {
    const s = getComputedStyle(n)
    if ((parse(s.backgroundColor)?.[3] ?? 0) > 0 || (s.backgroundImage && s.backgroundImage !== 'none')) {
      layers.push(`${n.tagName.toLowerCase()}.${String((n as HTMLElement).className).split(' ').join('.')}: ${s.backgroundColor} ${s.backgroundImage !== 'none' ? s.backgroundImage : ''}`.trim())
    }
  }
  // points in the card's top padding (no text): the computed background there, checked against real pixels by the test
  const probes = [0.02, 0.15, 0.3, 0.6].map(frac => {
    const x = rr.left + parseFloat(cs.borderLeftWidth) + (rr.width - parseFloat(cs.borderLeftWidth)) * frac + 1
    const y = rr.top + 3
    return { frac, x, y, computed: hex(bgAt(row, x)) }
  })
  return {
    layers,
    probes,
    pill: text(row.querySelector(`[data-inbox-sent-pill="${id}"]`)),
    answer: text(row.querySelector(`.inbox-sent-inline[data-inbox-sent="${id}"]`)),
    bar: {
      width: cs.borderLeftWidth,
      color: hex(over(bar, outer)),
      vsOutside: round(ratio(over(bar, outer), outer)),
      outside: hex(outer),
      vsCard: round(ratio(over(bar, inner), inner)),
      card: hex(inner),
    },
  }
}

/** The real colour of the window at CSS point (x, y): a 1×1 screenshot, decoded on a canvas in the page. */
async function pixelAt(win: Page, x: number, y: number): Promise<string> {
  const png = await win.screenshot({ clip: { x: Math.floor(x), y: Math.floor(y), width: 1, height: 1 } })
  return win.evaluate(async (b64) => {
    const img = new Image()
    img.src = `data:image/png;base64,${b64}`
    await img.decode()
    const canvas = document.createElement('canvas')
    canvas.width = img.width
    canvas.height = img.height
    const g = canvas.getContext('2d')!
    g.drawImage(img, 0, 0)
    const d = g.getImageData(Math.floor(img.width / 2), Math.floor(img.height / 2), 1, 1).data
    return '#' + [d[0], d[1], d[2]].map(v => v.toString(16).padStart(2, '0')).join('')
  }, png.toString('base64'))
}

/** Largest channel difference of two `#rrggbb` colours. */
function colourDelta(a: string, b: string): number {
  const ch = (s: string, i: number) => parseInt(s.slice(1 + i * 2, 3 + i * 2), 16)
  return Math.max(...[0, 1, 2].map(i => Math.abs(ch(a, i) - ch(b, i))))
}

/** In the page: horizontal overflow of every card / row in the Inbox (`scrollWidth > clientWidth`). */
const INBOX_OVERFLOW = () => {
  const panel = document.querySelector('.inbox-panel') as HTMLElement | null
  const out: Array<{ el: string; scrollWidth: number; clientWidth: number }> = []
  const check = (el: Element | null, label: string) => {
    if (!el) return
    const h = el as HTMLElement
    const cs = getComputedStyle(h)
    // a line cut on purpose (`overflow: hidden` + `text-overflow: ellipsis`, e.g. the folded summary) is not an overflow
    if (cs.textOverflow === 'ellipsis' && cs.overflowX === 'hidden') return
    if (h.scrollWidth > h.clientWidth + 1) out.push({ el: label, scrollWidth: h.scrollWidth, clientWidth: h.clientWidth })
  }
  check(panel, '.inbox-panel')
  for (const row of Array.from(document.querySelectorAll('[data-inbox-awaiting], [data-inbox-action]'))) {
    const id = row.getAttribute('data-inbox-awaiting') ?? row.getAttribute('data-inbox-action')
    check(row, `row ${id}`)
    for (const child of Array.from(row.querySelectorAll('.inbox-entry-head, .inbox-entry-summary, .inbox-sent-collapsed-row, .inbox-sent-inline'))) {
      check(child, `row ${id} ${child.className}`)
    }
  }
  // the panel must not stick out of its sidebar either
  const pr = panel?.getBoundingClientRect()
  const host = panel?.closest('.right-sidebar-wrapper, .left-sidebar-wrapper, .workspace-tab-content')?.getBoundingClientRect()
  return { overflow: out, panelWidth: pr ? Math.round(pr.width) : null, hostWidth: host ? Math.round(host.width) : null, panelRight: pr?.right ?? null, hostRight: host?.right ?? null }
}

const LONG_ANSWER = 'T1105 長回答：' + Array.from({ length: 30 }, (_, i) => `第${i + 1}段說明文字`).join('，') + ' LONGTOKEN' + 'x'.repeat(120)

function towerState(): string {
  return [
    '---',
    'schema_kind: tower-state',
    'summary_version: 1',
    'bat_contract: 2',
    'inbox_features: ["recommended", "dismiss", "multi"]',
    'todo:',
    '  - "T1105 tower todo"',
    'next_ids:',
    '  user: "U-5"',
    '  action: "A-3"',
    'awaiting_user:',
    '  - id: "U-1"',
    '    workorder: "T1105"',
    '    kind: "decision"',
    '    source: "breakpoint-A"',
    '    summary: "T1105 單選題：已送出卡片版面驗收要先看哪一種側欄寬度？這一行刻意寫長，用來檢查收合卡片的摘要會截斷成一行並在 title 顯示全文，不會撐破側欄。"',
    '    options: ["A 先看窄側欄（推薦）", "B 先看寬側欄"]',
    '    recommended: "A"',
    '    created_at: "2026-12-10T22:40:00+08:00"',
    '  - id: "U-2"',
    '    summary: "T1105 多選題：要截圖哪些狀態？"',
    '    options: ["A 深色主題", "B 淺色主題", "C 窄側欄"]',
    '    multi: true',
    '    created_at: "2026-12-10T22:41:00+08:00"',
    '  - id: "U-3"',
    '    summary: "T1105 自由回答：請寫下觀察"',
    '    created_at: "2026-12-10T22:42:00+08:00"',
    '  - id: "U-4"',
    '    summary: "T1105 尚未作答的題目（應維持完整表單）"',
    '    options: ["A 是", "B 否"]',
    '    created_at: "2026-12-10T22:43:00+08:00"',
    'user_actions:',
    '  - id: "A-1"',
    '    title: "T1105 執行一次驗收腳本"',
    '    kind: "verify"',
    '    command: "pwsh -File e2e/manual/demo.ps1"',
    '  - id: "A-2"',
    '    title: "T1105 尚未完成的動作（應維持原樣）"',
    '    kind: "verify"',
    '---',
    '# Tower (T1105 e2e)',
    '',
  ].join('\n')
}

test.skip(process.platform !== 'win32', 'pwsh Tower tab: Windows only (as e2e/t0913)')

test('T1105 ①: Inbox sent cards — fold / expand, failed send, contrast, overflow at narrow / wide widths (T1102)', async () => {
  test.setTimeout(600_000)
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'bat-t1105-inbox-'))
  const folder = path.join(tmp, 'w')
  const ctDir = path.join(folder, '_ct-workorders')
  const tuiDir = path.join(tmp, 'tui')
  for (const dir of [ctDir, tuiDir]) fs.mkdirSync(dir, { recursive: true })
  fs.writeFileSync(path.join(ctDir, '_tower-state.md'), towerState())
  const tuiScript = slash(path.join(REPO_ROOT, 'e2e', 'fixtures', 'fake-line-editor.mjs'))
  const WS = 'e2e-t1105-inbox'
  const TOWER = 'e2e-t1105-tower'
  const results: Record<string, unknown> = { lightTheme: 'SKIP: BAT has no light UI theme (src/styles/base.css defines dark variables only; settings.theme has no reader)' }

  let inst: IsolatedInstance | undefined
  try {
    inst = await launchIsolated('t1105-inbox', log)
    const { app, win, userData, remotePort } = inst
    results.version = await app.evaluate(({ app: a }) => a.getVersion())
    log(`version under test: ${results.version}`)
    await sizeWindow(inst)
    await seedWorkspace(win, WS, folder, [{ id: TOWER, title: 'T1105 tower' }])

    // the fake Tower TUI (a raw-mode line editor) in the Tower tab: every answer arrives as one submitted line
    await win.evaluate(({ tid, d }) => (window as AnyApi).electronAPI.pty.write(tid, d), { tid: TOWER, d: `node "${tuiScript}" "${slash(tuiDir)}"\r` })
    await expect.poll(() => fs.existsSync(path.join(tuiDir, 'ready')), { timeout: 30_000, message: 'fake TUI ready' }).toBe(true)
    const lines = (): string[] => {
      const f = path.join(tuiDir, 'submitted.jsonl')
      return fs.existsSync(f) ? fs.readFileSync(f, 'utf8').trim().split('\n').filter(Boolean).map(l => JSON.parse(l)).filter(s => s.line !== undefined).map(s => s.line as string) : []
    }

    // the Inbox in the right sidebar (its default dock)
    await win.evaluate(() => window.dispatchEvent(new CustomEvent('bat:open-dock-panel', { detail: { panel: 'inbox' } })))
    const inbox = win.locator('.inbox-panel').first()
    await expect(inbox).toBeVisible({ timeout: 15_000 })
    await inbox.locator('.inbox-refresh').click()
    const row = (id: string) => inbox.locator(`[data-inbox-awaiting="${id}"], [data-inbox-action="${id}"]`).first()
    for (const id of ['U-1', 'U-2', 'U-3', 'U-4', 'A-1', 'A-2']) await expect(row(id), `${id} listed`).toBeVisible({ timeout: 15_000 })

    // ── S1 (failure): no declared Tower → no target → the row does not fold ──
    await row('U-3').locator('.inbox-free-input').first().fill('T1105 no tower yet')
    await row('U-3').locator('.inbox-free .inbox-btn.primary').first().click()
    await expect(row('U-3').locator('[data-inbox-answer-status="no-target"]'), 'S1: failed send shows its status').toBeVisible({ timeout: 10_000 })
    await win.waitForTimeout(500)
    const failedFolded = await row('U-3').getAttribute('data-inbox-collapsed')
    expect.soft(failedFolded, 'S1: a failed send does not fold').toBeNull()
    await expect.soft(row('U-3').locator('[data-inbox-sent-pill]'), 'S1: no pill on a failed send').toHaveCount(0)
    results.failedSend = { status: 'no-target', collapsedAttr: failedFolded }

    // ── declare the Tower (contract 2) → one answer target ──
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
    await expect(inbox.locator('[data-inbox-verdict]')).toHaveAttribute('data-inbox-verdict', 'match', { timeout: 15_000 })

    const unsentBefore = { 'U-4': await row('U-4').innerText(), 'A-2': await row('A-2').innerText() }

    // ── S1: send U-1 (single choice, recommended A preselected), U-2 (multiple choice A + C), A-1 (done), U-3 (long) ──
    const before = lines().length
    await row('U-1').locator('[data-inbox-option="A"] input').check()
    await row('U-1').locator('.inbox-options .inbox-btn.primary').first().click()
    await expect.poll(() => lines().slice(before), { timeout: 15_000, message: 'U-1 answered' }).toEqual(['U-1：A'])
    await row('U-2').locator('[data-inbox-option="A"] input').check()
    await row('U-2').locator('[data-inbox-option="C"] input').check()
    await row('U-2').locator('.inbox-options .inbox-btn.primary').first().click()
    await expect.poll(() => lines().slice(before + 1), { timeout: 15_000, message: 'U-2 answered' }).toEqual(['U-2：A、C'])
    await row('A-1').locator('[data-inbox-done="A-1"]').click()
    await expect.poll(() => lines().slice(before + 2), { timeout: 15_000, message: 'A-1 answered' }).toEqual(['A-1：完成'])
    await row('U-3').locator('.inbox-free-input').first().fill(LONG_ANSWER)
    await row('U-3').locator('.inbox-free .inbox-btn.primary').first().click()
    await expect.poll(() => lines().slice(before + 3), { timeout: 15_000, message: 'U-3 answered' }).toEqual([`U-3：${LONG_ANSWER}`])

    const cards: Record<string, unknown> = {}
    for (const id of ['U-1', 'U-2', 'A-1', 'U-3']) {
      const r = row(id)
      await expect.soft(r, `S1: ${id} folds`).toHaveAttribute('data-inbox-collapsed', 'true', { timeout: 10_000 })
      const pill = await r.locator(`[data-inbox-sent-pill="${id}"]`).innerText().catch(() => '')
      const answer = await r.locator(`.inbox-sent-inline[data-inbox-sent="${id}"]`).innerText().catch(() => '')
      const answerTitle = await r.locator(`.inbox-sent-inline[data-inbox-sent="${id}"]`).getAttribute('title').catch(() => null)
      const toggle = r.locator(`[data-inbox-sent-toggle="${id}"]`)
      const toggleText = await toggle.innerText().catch(() => '')
      expect.soft(pill, `S1: ${id} pill「✓ … · HH:MM」`).toMatch(/^✓ .+ · \d{2}:\d{2}$/)
      expect.soft(await r.locator(`[data-inbox-sent-pill="${id}"]`).getAttribute('class'), `S1: ${id} pill is the sent one`).toContain('inbox-sent-pill-sent')
      expect.soft(answer.length, `S1: ${id} answer line`).toBeGreaterThan(0)
      expect.soft(await toggle.getAttribute('aria-expanded'), `S1: ${id} toggle collapsed`).toBe('false')
      expect.soft(await r.locator('.inbox-options, .inbox-free').count(), `S1: ${id} form hidden while folded`).toBe(0)
      cards[id] = { pill, answer: answer.length > 80 ? `${answer.slice(0, 80)}…(${answer.length})` : answer, answerTitle: answerTitle && answerTitle.length > 80 ? `${answerTitle.slice(0, 80)}…(${answerTitle.length})` : answerTitle, toggleText }
    }
    expect.soft(String((cards['U-1'] as { answer: string }).answer), 'S1: U-1 shows the picked option text').toContain('A 先看窄側欄')
    expect.soft(String((cards['U-2'] as { answer: string }).answer), 'S1: U-2 multiple choice as sent').toContain('A、C')
    results.cards = cards

    // unsent rows unchanged
    for (const id of ['U-4', 'A-2'] as const) {
      expect.soft(await row(id).getAttribute('data-inbox-collapsed'), `S1: ${id} not folded`).toBeNull()
      expect.soft(await row(id).innerText(), `S1: ${id} unchanged`).toBe(unsentBefore[id])
    }
    await expect.soft(row('U-4').locator('[data-inbox-option="A"] input'), 'S1: U-4 form still there').toBeVisible()

    // expand / collapse
    const toggles: Record<string, unknown> = {}
    for (const id of ['U-1', 'A-1']) {
      const r = row(id)
      await r.locator(`[data-inbox-sent-toggle="${id}"]`).click()
      await expect.soft(r, `S1: ${id} expands`).not.toHaveAttribute('data-inbox-collapsed', 'true', { timeout: 5_000 })
      const marker = await r.locator(`.inbox-sent-marker[data-inbox-sent="${id}"]`).innerText().catch(() => '')
      expect.soft(marker, `S1: ${id} expanded shows the whole line`).toContain(id === 'U-1' ? 'U-1：A' : 'A-1：完成')
      await expect.soft(r.locator(`[data-inbox-sent-toggle="${id}"]`)).toHaveAttribute('aria-expanded', 'true')
      if (id === 'U-1') await shot(inbox, 's1-u1-expanded')
      await r.locator(`[data-inbox-sent-toggle="${id}"]`).click()
      await expect.soft(r, `S1: ${id} folds again`).toHaveAttribute('data-inbox-collapsed', 'true', { timeout: 5_000 })
      toggles[id] = { expandedMarker: marker }
    }
    results.toggles = toggles

    // ── S2 / S3 at the narrow and the wide right sidebar ──
    const layouts: Record<string, unknown> = {}
    for (const width of [280, 500]) {
      const reached = await setSidebarWidth(win, 'right', width)
      await win.waitForTimeout(500)
      const contrast: Record<string, unknown> = {}
      const probeCheck: Array<{ id: string; frac: number; computed: string; pixel: string; delta: number }> = []
      for (const id of ['U-1', 'U-2', 'A-1', 'U-3']) {
        await row(id).scrollIntoViewIfNeeded()
        const c = await win.evaluate(CARD_CONTRAST, id)
        contrast[id] = c
        // the composited background model against real pixels (≤ 3 per channel = the contrast numbers are trustworthy)
        for (const p of c?.probes ?? []) {
          const pixel = await pixelAt(win, p.x, p.y)
          probeCheck.push({ id, frac: p.frac, computed: p.computed, pixel, delta: colourDelta(p.computed, pixel) })
        }
      }
      const worst = Math.max(0, ...probeCheck.map(p => p.delta))
      expect.soft(worst, `S2: computed card background matches the pixels at ${width}px (max channel delta)`).toBeLessThanOrEqual(3)
      const overflow = await win.evaluate(INBOX_OVERFLOW)
      expect.soft(overflow.overflow, `S3: no overflow at ${reached}px`).toEqual([])
      const u3 = row('U-3').locator('.inbox-sent-inline[data-inbox-sent="U-3"]')
      const u3Box = await u3.evaluate((el) => {
        const cs = getComputedStyle(el)
        return { height: el.getBoundingClientRect().height, lineHeight: parseFloat(cs.lineHeight) || parseFloat(cs.fontSize) * 1.2, whiteSpace: cs.whiteSpace, textOverflow: cs.textOverflow, scrollWidth: el.scrollWidth, clientWidth: el.clientWidth }
      })
      const wrapsOrCut = u3Box.height > u3Box.lineHeight * 1.5 || u3Box.textOverflow === 'ellipsis'
      expect.soft(wrapsOrCut, `S3: the long answer wraps or is cut at ${reached}px`).toBe(true)
      const u3Title = await u3.getAttribute('title')
      expect.soft(u3Title ?? '', 'S3: title holds the whole line').toContain(`U-3：${LONG_ANSWER}`)
      const summary = await row('U-1').locator('[data-inbox-summary="U-1"]').evaluate((el) => ({ title: el.getAttribute('title'), scrollWidth: el.scrollWidth, clientWidth: el.clientWidth, textOverflow: getComputedStyle(el).textOverflow }))
      layouts[`right-${reached}`] = { contrast, probeCheck, overflow, u3Box, u3TitleHasWholeLine: (u3Title ?? '').includes(`U-3：${LONG_ANSWER}`), u1Summary: { ...summary, title: summary.title ? `${summary.title.slice(0, 30)}…` : null } }
      // back to the top: every scroll container in and around the panel
      await inbox.evaluate((el) => {
        for (let n: Element | null = el; n; n = n.parentElement) n.scrollTop = 0
        for (const c of Array.from(el.querySelectorAll('*'))) if (c.scrollHeight > c.clientHeight) c.scrollTop = 0
      })
      await win.waitForTimeout(300)
      await shot(inbox, `s2-dark-right-${reached}-top`)
      await row('A-2').scrollIntoViewIfNeeded()
      await shot(inbox, `s2-dark-right-${reached}-actions`)
    }

    // ── S3 docked in a workspace tab (wider than the right sidebar's 500px maximum) ──
    {
      await win.locator('.right-sidebar-tab.active').first().click({ button: 'right' }) // the Inbox tab (opened above)
      await win.locator('.context-menu .context-menu-item').nth(1).click() // ↗ move to main
      await win.waitForTimeout(800)
      await win.evaluate(() => window.dispatchEvent(new CustomEvent('bat:open-dock-panel', { detail: { panel: 'inbox' } })))
      const mainInbox = win.locator('.workspace-container.active .inbox-panel').first()
      await expect(mainInbox).toBeVisible({ timeout: 15_000 })
      await win.waitForTimeout(800)
      const overflow = await win.evaluate(INBOX_OVERFLOW)
      expect.soft(overflow.overflow, `S3: no overflow docked in a tab (${overflow.panelWidth}px)`).toEqual([])
      const folded = await Promise.all(['U-1', 'U-2', 'A-1', 'U-3'].map(id => mainInbox.locator(`[data-inbox-awaiting="${id}"], [data-inbox-action="${id}"]`).first().getAttribute('data-inbox-collapsed')))
      expect.soft(folded, 'S3: the cards stay folded after moving the panel').toEqual(['true', 'true', 'true', 'true'])
      layouts[`main-${overflow.panelWidth}`] = { overflow, folded }
      await shot(mainInbox, `s3-dark-main-${overflow.panelWidth}`)
    }
    results.layouts = layouts

    // contrast verdicts: text < 4.5 or bar < 3 →「對比偏低」(noted only)
    const low: string[] = []
    for (const [layout, value] of Object.entries(layouts)) {
      const contrast = (value as { contrast?: Record<string, { pill: { ratio: number } | null; answer: { ratio: number } | null; bar: { vsOutside: number; vsCard: number } } | null> }).contrast
      if (!contrast) continue
      for (const [id, c] of Object.entries(contrast)) {
        if (!c) continue
        if (c.pill && c.pill.ratio < 4.5) low.push(`${layout} ${id} pill ${c.pill.ratio}`)
        if (c.answer && c.answer.ratio < 4.5) low.push(`${layout} ${id} answer ${c.answer.ratio}`)
        if (c.bar.vsOutside < 3) low.push(`${layout} ${id} bar vs outside ${c.bar.vsOutside}`)
        if (c.bar.vsCard < 3) low.push(`${layout} ${id} bar vs card ${c.bar.vsCard}`)
      }
    }
    results.lowContrast = low
    log(`contrast low (noted, not a failure): ${JSON.stringify(low)}`)
    log(`results ${JSON.stringify(results)}`)
  } finally {
    saveResult('inbox', results)
    if (inst) await closeIsolated(inst, log)
    try { fs.rmSync(tmp, { recursive: true, force: true, maxRetries: 20, retryDelay: 200 }) } catch (e) { log(`could not remove ${tmp}: ${e instanceof Error ? e.message : String(e)}`) }
  }
})

/** In the page: the snippet panel against its host (sidebar wrapper or workspace tab content). */
const SNIPPET_LAYOUT = (hostSelector: string) => {
  const host = document.querySelector(hostSelector) as HTMLElement | null
  const panel = host?.querySelector('.snippet-sidebar') as HTMLElement | null
  if (!host || !panel) return null
  const hr = host.getBoundingClientRect()
  const pr = panel.getBoundingClientRect()
  const hcs = getComputedStyle(host)
  const pcs = getComputedStyle(panel)
  const contentWidth = host.clientWidth // inside the host's borders
  const inside = (el: Element | null) => {
    if (!el) return null
    const r = el.getBoundingClientRect()
    return { left: Math.round(r.left), right: Math.round(r.right), width: Math.round(r.width), top: Math.round(r.top), inside: r.width > 0 && r.left >= hr.left - 0.5 && r.right <= hr.right + 0.5 }
  }
  // the panel and every element between it and the host (the host itself is reported separately below)
  const overflow: Array<{ el: string; scrollWidth: number; clientWidth: number }> = []
  for (let n: HTMLElement | null = panel; n && n !== host; n = n.parentElement) {
    if (n.scrollWidth > n.clientWidth + 1) overflow.push({ el: n.className || n.tagName, scrollWidth: n.scrollWidth, clientWidth: n.clientWidth })
  }
  // the host (sidebar wrapper) overflowing: which of its elements outside the panel sticks out (observation only;
  // e.g. the sidebar's own tab bar, which PR #35 does not touch)
  const hostOverflow = host.scrollWidth > host.clientWidth + 1
    ? {
        scrollWidth: host.scrollWidth,
        clientWidth: host.clientWidth,
        sources: Array.from(host.querySelectorAll('*'))
          .filter(el => !panel.contains(el) && !el.contains(panel))
          .map(el => ({ el, r: el.getBoundingClientRect() }))
          .filter(({ r }) => r.width > 0 && r.right > hr.right - parseFloat(hcs.borderRightWidth) + 0.5)
          .slice(0, 8)
          .map(({ el, r }) => ({ el: `${el.tagName.toLowerCase()}.${(el as HTMLElement).className}`, text: (el.textContent ?? '').trim().slice(0, 30), right: Math.round(r.right), hostInnerRight: Math.round(hr.right - parseFloat(hcs.borderRightWidth)) })),
      }
    : null
  for (const el of Array.from(panel.querySelectorAll('*'))) {
    const h = el as HTMLElement
    const r = h.getBoundingClientRect()
    if (r.width > 0 && (r.right > pr.right + 1 || r.left < pr.left - 1)) overflow.push({ el: `outside panel: ${h.className || h.tagName}`, scrollWidth: Math.round(r.right), clientWidth: Math.round(pr.right) })
  }
  const borders = (cs: CSSStyleDeclaration) => ({ left: `${cs.borderLeftWidth} ${cs.borderLeftStyle} ${cs.borderLeftColor}`, right: `${cs.borderRightWidth} ${cs.borderRightStyle} ${cs.borderRightColor}` })
  const visible = (cs: CSSStyleDeclaration, side: 'Left' | 'Right') => parseFloat(cs.getPropertyValue(`border-${side.toLowerCase()}-width`)) > 0 && cs.getPropertyValue(`border-${side.toLowerCase()}-style`) !== 'none' && !/rgba\([^)]*,\s*0\)$/.test(cs.getPropertyValue(`border-${side.toLowerCase()}-color`))
  return {
    hostWidth: Math.round(hr.width),
    hostHeight: Math.round(hr.height),
    contentWidth,
    panelWidth: Math.round(pr.width * 100) / 100,
    panelHeight: Math.round(pr.height),
    gap: Math.round((contentWidth - pr.width) * 100) / 100,
    overflow,
    hostOverflow,
    header: inside(panel.querySelector('.snippet-sidebar-header')),
    addButton: inside(panel.querySelector('.snippet-add-btn')),
    collapseButton: inside(panel.querySelector('.snippet-collapse-btn')),
    list: inside(panel.querySelector('.snippet-sidebar-list')),
    firstItem: inside(panel.querySelector('.snippet-sidebar-item')),
    hostBorders: borders(hcs),
    panelBorders: borders(pcs),
    verticalBorderLines: (visible(hcs, 'Left') ? 1 : 0) + (visible(hcs, 'Right') ? 1 : 0) + (visible(pcs, 'Left') ? 1 : 0) + (visible(pcs, 'Right') ? 1 : 0),
    panelVerticalBorders: (visible(pcs, 'Left') ? 1 : 0) + (visible(pcs, 'Right') ? 1 : 0),
  }
}

test('T1105 ②: snippet panel docked in the right / left sidebar fills it at wide and narrow widths, one border, back in a tab (PR #35)', async () => {
  test.setTimeout(300_000)
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'bat-t1105-snip-'))
  const folder = path.join(tmp, 'w')
  fs.mkdirSync(folder, { recursive: true })
  const WS = 'e2e-t1105-snip'
  const results: Record<string, unknown> = {}

  let inst: IsolatedInstance | undefined
  try {
    inst = await launchIsolated('t1105-snip', log)
    const { app, win } = inst
    results.version = await app.evaluate(({ app: a }) => a.getVersion())
    await sizeWindow(inst)
    // two global snippets, one with a long title (the list must show them inside the sidebar); created before the
    // reload in seedWorkspace, because a mounted snippet panel loads its list once
    await expect.poll(async () => (await win.evaluate(async () => (window as AnyApi).electronAPI.workspace.load())) !== null, { timeout: 30_000 }).toBe(true)
    for (const s of [
      { title: 'T1105 short snippet', content: 'echo short' },
      { title: 'T1105 a very long snippet title that would not fit into a narrow sidebar without wrapping or cutting', content: 'echo ' + 'long '.repeat(40) },
    ]) await win.evaluate((input) => (window as AnyApi).electronAPI.snippet.create(input), s)
    await seedWorkspace(win, WS, folder, [{ id: 'e2e-t1105-snip-tab', title: 'T1105 snip' }])

    const states: Record<string, unknown> = {}
    const check = async (label: string, side: 'left' | 'right', width: number) => {
      const reached = await setSidebarWidth(win, side, width)
      await win.waitForTimeout(500)
      const host = side === 'left' ? '.left-sidebar-wrapper' : '.right-sidebar-wrapper'
      const m = await win.evaluate(SNIPPET_LAYOUT, host)
      expect.soft(m, `${label}: panel present`).not.toBeNull()
      if (!m) return
      const key = `${label}-${side}-${reached}`
      expect.soft(Math.abs(m.gap), `${key}: panel width = sidebar content width (±2px)`).toBeLessThanOrEqual(2)
      expect.soft(m.overflow, `${key}: no horizontal overflow`).toEqual([])
      for (const part of ['header', 'addButton', 'list', 'firstItem'] as const) {
        expect.soft(m[part]?.inside, `${key}: ${part} inside the sidebar`).toBe(true)
      }
      if (m.collapseButton) expect.soft(m.collapseButton.inside, `${key}: collapse button inside the sidebar`).toBe(true)
      expect.soft(m.panelVerticalBorders, `${key} (P3): the panel draws no left / right border`).toBe(0)
      expect.soft(m.verticalBorderLines, `${key} (P3): one vertical border line (the wrapper's)`).toBe(1)
      states[key] = m
      if (m.hostOverflow) log(`${key}: the sidebar wrapper overflows outside the snippet panel (observation): ${JSON.stringify(m.hostOverflow)}`)
      await shot(win.locator(host).first(), `snippet-${key}`)
    }

    // P1: the right sidebar (the snippet panel's default dock)
    await win.evaluate(() => window.dispatchEvent(new CustomEvent('bat:open-dock-panel', { detail: { panel: 'snippets' } })))
    await expect(win.locator('.right-sidebar-wrapper .snippet-sidebar').first()).toBeVisible({ timeout: 15_000 })
    await expect(win.locator('.right-sidebar-wrapper .snippet-sidebar-item').first()).toBeVisible({ timeout: 15_000 })
    await check('P1', 'right', 500)
    await check('P1', 'right', 220)

    // P2: move it to the left sidebar with the tab's context menu (←)
    await win.locator('.right-sidebar-tab.active').first().click({ button: 'right' })
    await win.locator('.context-menu .context-menu-item').first().click() // ← move to left
    await win.waitForTimeout(800)
    await win.evaluate(() => window.dispatchEvent(new CustomEvent('bat:open-dock-panel', { detail: { panel: 'snippets' } })))
    await expect(win.locator('.left-sidebar-wrapper .snippet-sidebar').first()).toBeVisible({ timeout: 15_000 })
    results.leftMax = 'the left sidebar is clamped to 400px (MAX_SIDEBAR_WIDTH): the wide case uses 400'
    await check('P2', 'left', 400)
    await check('P2', 'left', 220)

    // P4: back to a workspace tab (↗) → fills the tab
    await win.locator('.left-sidebar-tab.active').first().click({ button: 'right' })
    await win.locator('.context-menu .context-menu-item').first().click() // ↗ move to main
    await win.waitForTimeout(800)
    await win.evaluate(() => window.dispatchEvent(new CustomEvent('bat:open-dock-panel', { detail: { panel: 'snippets' } })))
    const tabHost = '.workspace-container.active .workspace-tab-content:has(.snippet-sidebar)'
    await expect(win.locator(`${tabHost} .snippet-sidebar`).first()).toBeVisible({ timeout: 15_000 })
    await win.waitForTimeout(500)
    const p4 = await win.evaluate(SNIPPET_LAYOUT, tabHost)
    expect.soft(p4, 'P4: panel in the tab').not.toBeNull()
    if (p4) {
      expect.soft(Math.abs(p4.gap), 'P4: fills the tab width (±2px)').toBeLessThanOrEqual(2)
      expect.soft(Math.abs(p4.hostHeight - p4.panelHeight), 'P4: fills the tab height (±2px)').toBeLessThanOrEqual(2)
      expect.soft(p4.overflow, 'P4: no horizontal overflow').toEqual([])
      states[`P4-main-${p4.hostWidth}`] = p4
    }
    await shot(win.locator(tabHost).first(), `snippet-P4-main-${p4?.hostWidth ?? 'x'}`)
    await shot(win, 'snippet-P4-window')
    results.states = states
    log(`results ${JSON.stringify(results)}`)
  } finally {
    saveResult('snippet', results)
    if (inst) await closeIsolated(inst, log)
    try { fs.rmSync(tmp, { recursive: true, force: true, maxRetries: 20, retryDelay: 200 }) } catch (e) { log(`could not remove ${tmp}: ${e instanceof Error ? e.message : String(e)}`) }
  }
})

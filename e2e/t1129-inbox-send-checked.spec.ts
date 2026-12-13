// T1129 / T1133: the Inbox「送出勾選」(send the checked rows) in a real isolated instance. Two contract-2 `awaiting_user`
// rows (U-1 recommended A, U-2 recommended B) are checked and sent as one batch from the Inbox to a Tower tab:
//
//   B (runs by default) — the Tower is e2e/fixtures/fake-line-editor.mjs, a raw-mode line editor that never turns
//     bracketed paste on (no DECSET 2004). The host refuses the two-line message (`[notify-hold] answer multiline
//     refused … lines=2`, `invalid` to the window), the window falls back to line by line: the TUI gets
//     `U-1：A` and `U-2：B` as two submitted lines, the result line says line by line (`data-inbox-send-result="lines"`).
//   A (real model, skipped by default) — the Tower is the embedded claude CLI, which turns bracketed paste on. The
//     batch goes as ONE two-line message with ONE Enter (`[notify-hold] answer … lines=2 … (sending)`, exactly one
//     `sent … lines=2 … part=enter`), `data-inbox-send-result="one"`, and claude answers one turn that saw 2 lines
//     (the workspace CLAUDE.md asks it to reply `LINES=<n> FIRST=… LAST=…` and nothing else).
//
// Run (build first: the spec drives the source build in dist-electron/ unless BAT_E2E_EXECUTABLE points at an
// installed build):
//   npx vite build
//   npx playwright test e2e/t1129-inbox-send-checked.spec.ts                          # B only, A skipped
//   BAT_E2E_REAL_MODEL=1 npx playwright test e2e/t1129-inbox-send-checked.spec.ts     # A and B
//   (PowerShell: $env:BAT_E2E_REAL_MODEL='1'; npx playwright test e2e/t1129-inbox-send-checked.spec.ts)
//
// 🔴 A SPENDS TOKENS and needs the user's existing claude login (the real HOME is kept; the spec never opens, copies
// or prints a credential file or token and never dumps the env). It is skipped unless BAT_E2E_REAL_MODEL=1 (the same
// switch as the other real-model specs), and only runs on Windows with the embedded claude.exe present (the tab is
// pwsh, `& "<claude.exe>"`). Model: claude-haiku-5-5 only (`--model`), `--strict-mcp-config` (none of the user's MCP
// servers), no tools asked for: one prompt, one short answer — a few cents at most. Inherited ANTHROPIC_* / CLAUDE*
// variables are dropped from the app's env (so the claude started in the tab is not a nested session). Its folder
// lives under %ProgramData%\bat-e2e-t1129-* (an ancestor's CLAUDE.md would be read under the user folder) and is
// removed afterwards, so is the CLI's session folder in ~/.claude/projects for that folder (only the one whose name
// contains this run's folder name; nothing else there is touched). claude's folder-trust screen is answered through
// the tab's PTY; claude records the trusted temp folder in its own config as it does for any folder.
//
// Isolation: each test starts its own instance (fixtures/electron-isolation.ts: `--runtime=e2e-t1129-*`, own userData
// and remote port, inherited BAT_* / CT_* dropped) and closes it in `finally`, which also removes the temp folders.
// The Tower is declared with the real helper (`bat-terminal.mjs --set-role tower --bat-contract 2`) using the
// instance's own server token, as e2e/t0913. Evidence (screenshots, the confirmation lines, the debug-log lines, A's
// screen text, B's submitted lines; `results-<a|b>.json`) goes to acceptanceShotsDir('t1129')
// (`<os.tmpdir()>/bat-t1129-shots/<version>-<stamp>`, path printed once per run).
import { test, expect, type Locator, type Page } from '@playwright/test'
import { execFile } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { acceptanceShotsDir } from './fixtures/acceptance-shots'
import { REPO_ROOT, closeIsolated, launchIsolated, testLogger, type IsolatedInstance } from './fixtures/electron-isolation'

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type AnyApi = any

const log = testLogger('t1129')
const REAL_MODEL = process.env.BAT_E2E_REAL_MODEL === '1'
const MODEL = 'claude-haiku-5-5'
const FORBIDDEN_MODEL = /opus|fable|sonnet/i
const EMBEDDED_CLAUDE = path.join(REPO_ROOT, 'node_modules', '@anthropic-ai', 'claude-code', 'bin', 'claude.exe')
const TUI_SCRIPT = path.join(REPO_ROOT, 'e2e', 'fixtures', 'fake-line-editor.mjs')
const HELPER = path.join(REPO_ROOT, 'scripts', 'bat-terminal.mjs')
const RUN_TAG = 'bat-e2e-t1129-'
const slash = (p: string) => p.split(path.sep).join('/')
const shotsDir = () => acceptanceShotsDir('t1129')

const STATE = `---
schema_kind: tower-state
summary_version: 1
bat_contract: 2
inbox_features: ["recommended", "dismiss"]
awaiting_user:
  - id: "U-1"
    summary: "T1129 first question"
    options: ["A alpha", "B beta"]
    recommended: "A"
  - id: "U-2"
    summary: "T1129 second question"
    options: ["A gamma", "B delta"]
    recommended: "B"
---
# 塔台
`

const CLAUDE_MD = 'This folder is a test. Whatever the user sends, reply with exactly one line: LINES=<number of lines in the user message> FIRST=<first line> LAST=<last line>. Do nothing else, use no tools.\n'

/** The tab's xterm buffer text and whether xterm has bracketed paste on (read through React's fiber, read only). */
const XTERM_TEXT = `(id) => {
  for (const el of document.querySelectorAll('.xterm')) {
    let node = el
    let key
    while (node && !(key = Object.keys(node).find(k => k.startsWith('__reactFiber$')))) node = node.parentElement
    if (!node) continue
    let fiber = node[key]
    while (fiber && !(typeof fiber.type === 'function' && fiber.memoizedProps && fiber.memoizedProps.terminalId !== undefined)) fiber = fiber.return
    if (!fiber || fiber.memoizedProps.terminalId !== id) continue
    for (let h = fiber.memoizedState; h; h = h.next) {
      const v = h.memoizedState
      if (v && v.current && v.current.buffer && v.current.buffer.active && typeof v.current.cols === 'number') {
        const t = v.current
        const b = t.buffer.active
        const lines = []
        for (let i = 0; i < b.length; i++) lines.push(b.getLine(i).translateToString(true))
        return { text: lines.join('\\n'), bracketed: !!(t.modes && t.modes.bracketedPasteMode) }
      }
    }
  }
  return null
}`

function runHelper(env: NodeJS.ProcessEnv, args: string[], cwd: string): Promise<{ code: number | null; stdout: string; stderr: string }> {
  return new Promise((resolve) => {
    execFile(process.execPath, [HELPER, ...args], { env, cwd, timeout: 30_000, windowsHide: true }, (err, stdout, stderr) => {
      const errCode = (err as { code?: unknown } | null)?.code
      resolve({ code: !err ? 0 : typeof errCode === 'number' ? errCode : -1, stdout: String(stdout), stderr: String(stderr) })
    })
  })
}

interface TowerSetup {
  win: Page
  inbox: Locator
  write: (data: string) => Promise<unknown>
  screen: () => Promise<{ text: string; bracketed: boolean } | null>
  debugLog: () => string
  /** Declares the tab a contract-2 Tower (the real helper, the instance's server token). */
  declareTower: () => Promise<void>
  /** Opens the Inbox and waits for U-1 / U-2. */
  openInbox: () => Promise<void>
}

/** One workspace (`folder`) with one restored terminal tab `tabId`; the tab's shell is up when this returns. */
async function seedTower(inst: IsolatedInstance, ws: string, tabId: string, title: string, folder: string, helperTmp: string): Promise<TowerSetup> {
  const { app, win, userData, remotePort } = inst
  await expect.poll(async () => (await win.evaluate(async () => (window as AnyApi).electronAPI.workspace.load())) !== null, { timeout: 30_000 }).toBe(true)
  const seed = {
    workspaces: [{ id: ws, name: ws, folderPath: folder, createdAt: Date.now() }],
    activeWorkspaceId: ws, activeGroup: null,
    terminals: [{ id: tabId, workspaceId: ws, type: 'terminal', title, cwd: folder }],
    activeTerminalId: tabId,
  }
  expect(await win.evaluate(async (data) => (window as AnyApi).electronAPI.workspace.save(data), JSON.stringify(seed))).toBe(true)
  await win.reload()
  await win.waitForLoadState('domcontentloaded')
  await expect.poll(async () => win.evaluate((tid) => (window as AnyApi).electronAPI.pty.getCwd(tid), tabId), { timeout: 30_000 }).not.toBeNull()
  await win.waitForTimeout(2_000)

  const inbox = win.locator('.inbox-panel').first()
  return {
    win,
    inbox,
    write: (data: string) => win.evaluate(({ tid, d }) => (window as AnyApi).electronAPI.pty.write(tid, d), { tid: tabId, d: data }),
    screen: () => win.evaluate(`(${XTERM_TEXT})(${JSON.stringify(tabId)})`) as Promise<{ text: string; bracketed: boolean } | null>,
    debugLog: () => {
      const dir = path.join(userData, 'Logs')
      return fs.readdirSync(dir).filter(f => f.startsWith('debug-')).map(f => fs.readFileSync(path.join(dir, f), 'utf8')).join('\n')
    },
    declareTower: async () => {
      await expect.poll(() => fs.existsSync(path.join(userData, 'server-token.json')), { timeout: 30_000 }).toBe(true)
      const record = JSON.parse(fs.readFileSync(path.join(userData, 'server-token.json'), 'utf8'))
      const token: string = record.encrypted
        ? await app.evaluate(async ({ safeStorage }, data) => (await safeStorage.decryptStringAsync(Buffer.from(data, 'base64'))).result, record.data as string)
        : record.data
      const helperEnv: NodeJS.ProcessEnv = {}
      for (const [k, v] of Object.entries(process.env)) if (!k.startsWith('BAT_') && !k.startsWith('CT_')) helperEnv[k] = v
      Object.assign(helperEnv, {
        BAT_REMOTE_PORT: String(remotePort), BAT_REMOTE_TOKEN: token,
        BAT_SERVER_CERT_PATH: path.join(userData, 'server-cert.json'), BAT_HELPER_LOG_DIR: path.join(helperTmp, 'helper-logs'), BAT_USER_DATA: helperTmp,
      })
      const r = await runHelper(helperEnv, ['--set-role', 'tower', '--terminal-id', tabId, '--bat-contract', '2'], folder)
      expect(r.code, r.stderr).toBe(0)
      await win.waitForTimeout(1_000)
    },
    openInbox: async () => {
      await win.evaluate(() => window.dispatchEvent(new CustomEvent('bat:open-dock-panel', { detail: { panel: 'inbox' } })))
      await expect(inbox).toBeVisible({ timeout: 15_000 })
      await expect(inbox.locator('[data-inbox-awaiting="U-1"]')).toBeVisible({ timeout: 20_000 })
      await expect(inbox.locator('[data-inbox-awaiting="U-2"]')).toBeVisible()
    },
  }
}

/** Checks U-1 and U-2, opens the「送出勾選」confirmation, records its lines, sends. One Tower → no Tower chooser. */
async function sendChecked(t: TowerSetup, phase: string, results: Record<string, unknown>): Promise<void> {
  const { inbox, win } = t
  await inbox.locator('[data-inbox-check="U-1"]').check()
  await inbox.locator('[data-inbox-check="U-2"]').check()
  await inbox.locator('[data-inbox-send-checked="awaiting"]').click()
  await expect(inbox.locator('[data-inbox-send-confirm]')).toHaveAttribute('data-inbox-send-confirm', 'U-1,U-2')
  results.confirmLines = await inbox.locator('[data-inbox-send-line] .inbox-send-line-text').allTextContents()
  await win.screenshot({ path: path.join(shotsDir(), `${phase}-confirm.png`) })
  await inbox.locator('[data-inbox-send-batch-send="awaiting"]').click()
  await expect(inbox.locator('[data-inbox-target-chooser]')).toHaveCount(0)
}

const writeResults = (name: string, results: Record<string, unknown>) => {
  try { fs.writeFileSync(path.join(shotsDir(), name), JSON.stringify(results, null, 2)) } catch (err) { log(`results not written: ${String(err)}`) }
}

test('T1129 B: 送出勾選 into a Tower TUI without bracketed paste → refused as one message, sent line by line', async () => {
  test.setTimeout(240_000)
  const WS = 'e2e-t1129-b'
  const TAB = 'e2e-t1129-fake'
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'bat-t1129b-'))
  const folder = path.join(tmp, 'w')
  const tuiDir = path.join(tmp, 'tui')
  for (const dir of [path.join(folder, '_ct-workorders'), tuiDir]) fs.mkdirSync(dir, { recursive: true })
  fs.writeFileSync(path.join(folder, '_ct-workorders', '_tower-state.md'), STATE)
  const results: Record<string, unknown> = {}
  let inst: IsolatedInstance | undefined
  try {
    inst = await launchIsolated('t1129-b', log)
    const t = await seedTower(inst, WS, TAB, 'T1129 fake tower', folder, tmp)
    await t.write(`node "${slash(TUI_SCRIPT)}" "${slash(tuiDir)}"\r`)
    await expect.poll(() => fs.existsSync(path.join(tuiDir, 'ready')), { timeout: 30_000 }).toBe(true)
    await t.declareTower()
    await t.openInbox()

    const before = t.debugLog().length
    await sendChecked(t, 'fake', results)
    await expect(t.inbox.locator('[data-inbox-send-result]')).toHaveAttribute('data-inbox-send-result', 'lines', { timeout: 30_000 })
    const submittedLines = () => {
      const f = path.join(tuiDir, 'submitted.jsonl')
      return fs.existsSync(f)
        ? fs.readFileSync(f, 'utf8').trim().split('\n').filter(Boolean).map(l => JSON.parse(l)).filter(s => s.line !== undefined).map(s => s.line as string)
        : []
    }
    await expect.poll(submittedLines, { timeout: 30_000 }).toEqual(['U-1：A', 'U-2：B'])
    results.submitted = submittedLines()
    await t.win.screenshot({ path: path.join(shotsDir(), 'fake-after.png') })
    const logB = t.debugLog().slice(before)
    results.log = logB.split('\n').filter(l => /\[notify-hold\] (answer|sent)|\[tower-inbox\] answer/.test(l) && l.includes(TAB))
    expect(logB).toContain(`[notify-hold] answer multiline refused terminal=${TAB} lines=2`)
    await expect(t.inbox.locator('[data-inbox-sent="U-1"]')).toBeVisible()
    await expect(t.inbox.locator('[data-inbox-sent="U-2"]')).toBeVisible()
    await t.write('\x04') // the fake TUI exits on Ctrl+D
  } finally {
    writeResults('results-b.json', results)
    if (inst) await closeIsolated(inst, log)
    fs.rmSync(tmp, { recursive: true, force: true })
  }
})

test.describe('real model', () => {
  test.skip(!REAL_MODEL, 'A spends tokens and needs a claude login: set BAT_E2E_REAL_MODEL=1 to run')
  test.skip(process.platform !== 'win32', 'A drives the embedded claude.exe from a pwsh tab: Windows only')
  test.skip(!fs.existsSync(EMBEDDED_CLAUDE), `embedded claude CLI not found at ${EMBEDDED_CLAUDE}`)

  test('T1129 A: 送出勾選 into a real claude Tower → one two-line message, one Enter, one turn', async () => {
    test.setTimeout(420_000)
    expect(FORBIDDEN_MODEL.test(MODEL)).toBe(false)
    const WS = 'e2e-t1129-a'
    const TAB = 'e2e-t1129-claude'
    const root = fs.mkdtempSync(path.join(process.env.ProgramData || 'C:\\ProgramData', RUN_TAG))
    const folder = path.join(root, 'w')
    fs.mkdirSync(path.join(folder, '_ct-workorders'), { recursive: true })
    fs.writeFileSync(path.join(folder, '_ct-workorders', '_tower-state.md'), STATE)
    fs.writeFileSync(path.join(folder, 'CLAUDE.md'), CLAUDE_MD)
    const projectsDir = path.join(os.homedir(), '.claude', 'projects')
    const runName = path.basename(root).toLowerCase()
    const sessionDirs = () => fs.existsSync(projectsDir) ? fs.readdirSync(projectsDir).filter(n => n.toLowerCase().includes(runName)) : []
    const results: Record<string, unknown> = {}
    let inst: IsolatedInstance | undefined
    try {
      inst = await launchIsolated('t1129-a', log, { dropEnv: [/^ANTHROPIC_/i, /^CLAUDE/i] })
      const t = await seedTower(inst, WS, TAB, 'T1129 claude tower', folder, root)
      await t.write(`& "${slash(EMBEDDED_CLAUDE)}" --model ${MODEL} --strict-mcp-config\r`)
      await expect.poll(async () => (await t.screen())?.text ?? '', { timeout: 60_000 }).toMatch(/trust this folder|Quick safety check|❯/)
      if (/Quick safety check|trust this folder/.test((await t.screen())?.text ?? '')) {
        // the folder-trust screen: ↓ to "Yes, I trust this folder", Enter
        await t.write('\x1b[B')
        await t.win.waitForTimeout(500)
        await t.write('\r')
      }
      await expect.poll(async () => (await t.screen())?.bracketed ?? false, { timeout: 60_000, message: 'claude turned bracketed paste on (xterm sees it)' }).toBe(true)
      await t.win.waitForTimeout(4_000)
      await t.declareTower()
      await t.openInbox()

      const before = t.debugLog().length
      await sendChecked(t, 'claude', results)
      await expect(t.inbox.locator('[data-inbox-send-result]')).toHaveAttribute('data-inbox-send-result', 'one', { timeout: 30_000 })
      await expect.poll(async () => (await t.screen())?.text ?? '', { timeout: 120_000, message: 'claude answered' }).toMatch(/LINES=\d+/)
      await t.win.waitForTimeout(3_000) // a second turn (the bug this guards against) would answer by now
      const screenText = (await t.screen())!.text
      fs.writeFileSync(path.join(shotsDir(), 'claude-screen.txt'), screenText)
      await t.win.screenshot({ path: path.join(shotsDir(), 'claude-after.png') })
      const answers = screenText.match(/LINES=\d+[^\n]*/g) ?? []
      results.answers = answers
      expect(answers).toHaveLength(1)
      expect(answers[0]).toMatch(/LINES=2/)
      const logA = t.debugLog().slice(before)
      results.log = logA.split('\n').filter(l => /\[notify-hold\] (answer|sent)|\[tower-inbox\] answer/.test(l) && l.includes(TAB))
      expect(logA).toMatch(new RegExp(`\\[notify-hold\\] answer terminal=${TAB} source=answer lines=2 len=\\d+ \\(sending\\)`))
      expect((logA.match(new RegExp(`\\[notify-hold\\] sent terminal=${TAB} source=answer lines=2[^\\n]*part=enter`, 'g')) ?? []).length).toBe(1)
      await expect(t.inbox.locator('[data-inbox-sent="U-1"]')).toBeVisible()
      await expect(t.inbox.locator('[data-inbox-sent="U-2"]')).toBeVisible()

      // quit claude (two Ctrl+C)
      await t.write('\x03')
      await t.win.waitForTimeout(500)
      await t.write('\x03')
      await t.win.waitForTimeout(1_000)
    } finally {
      writeResults('results-a.json', results)
      if (inst) await closeIsolated(inst, log)
      fs.rmSync(root, { recursive: true, force: true })
      for (const d of sessionDirs()) fs.rmSync(path.join(projectsDir, d), { recursive: true, force: true })
    }
  })
})

// LocalTuning: a terminal link click lost when the link's row is redrawn between press and release
// (src/lib/terminal-link-click.ts). Isolated source build (`npx vite build` first), see
// fixtures/electron-isolation.ts; BAT_E2E_EXECUTABLE=<installed exe> runs it against an install.
//
// Claude Code's fullscreen TUI tracks the mouse (?1000/?1002/?1003/?1006), prints file links as OSC 8
// with an `id=` parameter and redraws a link's row when the pointer enters it (its own underline).
// A node script in a plain shell tab does the same; the main-process `shell:open-external` handler is
// replaced by a recorder, so nothing is opened.
//
//   static — tracking on, nothing redrawn: every click opens the target once (unchanged behavior)
//   hover  — the row is redrawn when the pointer enters / leaves the link (claude):
//            "settled" (move, wait, click) and "quick" (move and press right away) both open it once;
//            before the fix every quick click opened nothing (0/3, also on the installed 0.7.5)
//   both   — pressing on the link and releasing off it opens nothing

import { test, expect } from '@playwright/test'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { closeIsolated, launchIsolated, testLogger, type IsolatedInstance } from './fixtures/electron-isolation'

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type AnyApi = any

const log = testLogger('local-osc8-click')
const WS = 'e2e-local-osc8-click-ws'
const TAB = 'e2e-local-osc8-click-tab'
// Example path only: the open handler is a recorder.
const TARGET = 'file:///C:/Users/demo/project/README.md'
const PREFIX = 'docs: '
const TEXT = 'README.md'
const ROW = 3

const SCRIPT = `
const fs = require('fs')
const [, , sizeFile, stopFile, mode, eventsFile] = process.argv
const ESC = '\\x1b', ST = ESC + '\\\\'
const PREFIX = ${JSON.stringify(PREFIX)}, TEXT = ${JSON.stringify(TEXT)}, TARGET = ${JSON.stringify(TARGET)}, ROW = ${ROW}
const link = (hovered) => ESC + '[94m' + ESC + ']8;id=local-probe;' + TARGET + ST + (hovered ? ESC + '[4m' : '') + TEXT + ESC + '[m' + ESC + ']8;;' + ST
const drawRow = (hovered) => ESC + '[' + ROW + ';1H' + PREFIX + link(hovered) + '  end' + ESC + '[K'
process.stdin.setRawMode(true)
process.stdin.resume()
let out = ESC + '[?1049h' + ESC + '[2J' + ESC + '[H' + 'osc8 click mode=' + mode
out += drawRow(false)
out += ESC + '[?1000h' + ESC + '[?1002h' + ESC + '[?1003h' + ESC + '[?1006h'
process.stdout.write(out, () => fs.writeFileSync(sizeFile, JSON.stringify({ cols: process.stdout.columns, rows: process.stdout.rows })))
let hovered = false
const first = PREFIX.length + 1, last = PREFIX.length + TEXT.length
process.stdin.on('data', (d) => {
  for (const m of d.toString('latin1').matchAll(/\\x1b\\[<(\\d+);(\\d+);(\\d+)([Mm])/g)) {
    fs.appendFileSync(eventsFile, m[0].slice(1) + '\\n')
    if (mode !== 'hover') continue
    const x = Number(m[2]), y = Number(m[3])
    const over = y === ROW && x >= first && x <= last
    if (over !== hovered) { hovered = over; process.stdout.write(drawRow(hovered)) }
  }
})
const timer = setInterval(() => {
  if (!fs.existsSync(stopFile)) return
  clearInterval(timer)
  process.stdout.write(ESC + '[?1006l' + ESC + '[?1003l' + ESC + '[?1002l' + ESC + '[?1000l' + ESC + '[?1049l', () => process.exit(0))
}, 200)
`

test.skip(process.platform !== 'win32', 'pwsh tab through ConPTY: Windows only')

test('OSC 8 link under mouse tracking: a click right after a hover redraw opens it once', async () => {
  test.setTimeout(300_000)
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'bat-local-osc8-click-'))
  const folder = path.join(tmp, 'ws')
  fs.mkdirSync(folder, { recursive: true })
  const slash = (p: string) => p.split(path.sep).join('/')
  const script = slash(path.join(tmp, 'probe.cjs'))
  fs.writeFileSync(script, SCRIPT)
  let inst: IsolatedInstance | undefined
  try {
    inst = await launchIsolated('local-osc8-click', log)
    const { app, win, userData } = inst
    const debugLog = () => {
      const dir = path.join(userData, 'Logs')
      return fs.readdirSync(dir).filter(f => f.startsWith('debug-')).map(f => fs.readFileSync(path.join(dir, f), 'utf8')).join('\n')
    }
    await app.evaluate(({ ipcMain, shell }) => {
      const g = globalThis as AnyApi
      g.__osc8Opened = []
      g.__osc8Shell = []
      ipcMain.removeHandler('shell:open-external')
      ipcMain.handle('shell:open-external', (_event, url: unknown) => { g.__osc8Opened.push(url); return 'opened' })
      ;(shell as AnyApi).openExternal = async (url: string) => { g.__osc8Shell.push(`openExternal ${url}`) }
      ;(shell as AnyApi).openPath = async (p: string) => { g.__osc8Shell.push(`openPath ${p}`); return '' }
    })
    const opened = async (): Promise<string[]> => app.evaluate(() => (globalThis as AnyApi).__osc8Opened.splice(0))

    await expect.poll(async () => (await win.evaluate(async () => (window as AnyApi).electronAPI.workspace.load())) !== null, { timeout: 30_000 }).toBe(true)
    const seed = {
      workspaces: [{ id: WS, name: 'osc8 click', folderPath: folder, createdAt: Date.now() }],
      activeWorkspaceId: WS,
      activeGroup: null,
      terminals: [{ id: TAB, workspaceId: WS, type: 'terminal', title: 'Links', cwd: folder }],
      activeTerminalId: TAB,
    }
    expect(await win.evaluate(async (data) => (window as AnyApi).electronAPI.workspace.save(data), JSON.stringify(seed))).toBe(true)
    await win.reload()
    await win.waitForLoadState('domcontentloaded')
    await expect.poll(async () => win.evaluate((tid) => (window as AnyApi).electronAPI.pty.getCwd(tid), TAB), { timeout: 30_000 }).not.toBeNull()
    await win.waitForTimeout(2_000)
    const screen = win.locator('.workspace-container.active .terminal-wrapper.active .xterm-screen').first()
    await expect(screen).toBeVisible()

    for (const mode of ['static', 'hover'] as const) {
      const sizeFile = slash(path.join(tmp, `size-${mode}.json`))
      const stopFile = slash(path.join(tmp, `stop-${mode}`))
      const eventsFile = slash(path.join(tmp, `events-${mode}.txt`))
      await win.evaluate(({ id, line }) => (window as AnyApi).electronAPI.pty.write(id, line), {
        id: TAB, line: `node "${script}" "${sizeFile}" "${stopFile}" ${mode} "${eventsFile}"\r`,
      })
      await expect.poll(() => fs.existsSync(sizeFile), { timeout: 30_000 }).toBe(true)
      const size = JSON.parse(fs.readFileSync(sizeFile, 'utf8')) as { cols: number; rows: number }
      await win.waitForTimeout(1_000)
      const box = (await screen.boundingBox())!
      const cellW = box.width / size.cols
      const cellH = box.height / size.rows
      const at = (row: number, col: number) => [box.x + (col - 0.5) * cellW, box.y + (row - 0.5) * cellH] as const
      const park = async () => { await win.mouse.move(box.x + box.width - cellW / 2, box.y + box.height - cellH / 2); await win.waitForTimeout(600) }
      const col = PREFIX.length + 3
      await opened()

      for (let i = 1; i <= 3; i++) {
        await park()
        await win.mouse.move(...at(ROW, col), { steps: 3 })
        await win.waitForTimeout(1_000)
        await win.mouse.down()
        await win.mouse.up()
        await win.waitForTimeout(500)
        const got = await opened()
        log(`${mode} settled #${i}: ${JSON.stringify(got)}`)
        expect(got, `${mode} settled #${i}`).toEqual([TARGET])
      }
      for (let i = 1; i <= 3; i++) {
        await park()
        await win.mouse.move(...at(ROW, col), { steps: 3 })
        await win.mouse.down()
        await win.waitForTimeout(80)
        await win.mouse.up()
        await win.waitForTimeout(500)
        const got = await opened()
        log(`${mode} quick #${i}: ${JSON.stringify(got)}`)
        expect(got, `${mode} quick #${i} (hover before the fix: [])`).toEqual([TARGET])
      }
      // pressed on the link, released off it: nothing
      await park()
      await win.mouse.move(...at(ROW, col), { steps: 3 })
      await win.waitForTimeout(500)
      await win.mouse.down()
      await win.mouse.move(...at(ROW + 4, col), { steps: 3 })
      await win.mouse.up()
      await win.waitForTimeout(500)
      expect(await opened(), `${mode} press on the link, release off it`).toEqual([])
      expect(fs.existsSync(eventsFile), `${mode}: the program got mouse reports`).toBe(true)
      fs.writeFileSync(stopFile, '')
      await win.waitForTimeout(1_000)
    }

    const rescued = debugLog().split('\n').filter(l => l.includes('click rescued'))
    log(`rescue log lines: ${rescued.length}`)
    expect(rescued.length, 'the hover quick clicks went through the rescue').toBeGreaterThanOrEqual(1)
    expect(debugLog()).not.toContain('README')
    expect(await app.evaluate(() => (globalThis as AnyApi).__osc8Shell), 'nothing reached the real shell').toEqual([])
  } finally {
    if (inst) await closeIsolated(inst, log)
    fs.rmSync(tmp, { recursive: true, force: true, maxRetries: 20, retryDelay: 200 })
  }
})

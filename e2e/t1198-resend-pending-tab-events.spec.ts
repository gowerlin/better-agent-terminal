// T1198 / BUG-290: a helper dispatch and a `--close-worker` that land while the renderer is stuck are not lost —
// after the window is reloaded (T1196's "reload the window"), the new Worker tab is there on the same PTY and the
// closed Worker's tab is gone.
//
// Isolated source build (`npx vite build` first), see fixtures/electron-isolation.ts. The Worker agent is a custom
// CLI running a node script that prints one line — nothing starts an LLM. The helper talks only to the isolated
// instance's RemoteServer (server token, as t0535); its log goes to a temp dir.
//   1. Tower tab seeded; Worker W1 dispatched while the renderer works (tab added + saved)
//   2. main runs a busy loop in the renderer (t1196); while it is stuck: dispatch W2, `--close-worker` W1
//      (both exit 0; W2 is not in the saved window entry — the renderer could not save it)
//   3. main emits `unresponsive` (Chromium ignores a hung renderer while Playwright's debugger is attached,
//      see t1196), the T1196 dialog answers "reload", the Recovery prompt "Restore session"
//   4. expect `[pending-tab-events] resend created=1 close=1`; W2's tab is shown and saved, on the same shell
//      (Terminal Server registry pid unchanged, answers a write); W1's tab and PTY are gone
// Reading state while the renderer is stuck goes through main and the files on disk, never the stuck page.

import { test, expect } from '@playwright/test'
import { execFile } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { REPO_ROOT, closeIsolated, launchIsolated, testLogger, type IsolatedInstance } from './fixtures/electron-isolation'

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type AnyApi = any

const log = testLogger('t1198')
const WS = 'e2e-t1198-ws'
const TOWER = 'e2e-t1198-tower'
const WORKER_AGENT = 'e2e-t1198-worker'
const WORKER_SCRIPT = "process.stdout.write('t1198 worker ran: ' + process.argv.slice(2).join(' ') + '\\n')\n"

interface HelperRun { code: number | null; stdout: string; stderr: string; terminalId?: string }

function runHelper(env: NodeJS.ProcessEnv, args: string[], cwd: string): Promise<HelperRun> {
  return new Promise((resolve) => {
    execFile(process.execPath, [path.join(REPO_ROOT, 'scripts', 'bat-terminal.mjs'), ...args], { env, cwd, timeout: 30_000, windowsHide: true }, (err, stdout, stderr) => {
      const errCode = (err as { code?: unknown } | null)?.code
      const code = !err ? 0 : typeof errCode === 'number' ? errCode : -1
      resolve({ code, stdout: String(stdout), stderr: String(stderr), terminalId: /Terminal created: (\S+)/.exec(String(stdout))?.[1] })
    })
  })
}

function readDebugLogs(userData: string): string {
  const dir = path.join(userData, 'Logs')
  if (!fs.existsSync(dir)) return ''
  return fs.readdirSync(dir).filter(f => f.startsWith('debug-')).sort().map(f => fs.readFileSync(path.join(dir, f), 'utf8')).join('\n')
}

function registryPid(userData: string, id: string): number | null {
  try {
    const reg = JSON.parse(fs.readFileSync(path.join(userData, 'bat-pty-registry.json'), 'utf8')) as { ptys: { id: string; pid: number }[] }
    return reg.ptys.find(p => p.id === id)?.pid ?? null
  } catch {
    return null
  }
}

/** The terminal ids of the saved window entries (`<userData>/windows.json`), read from disk. */
function savedTerminalIds(userData: string): string[] {
  try {
    const ids: string[] = []
    const walk = (value: unknown) => {
      if (Array.isArray(value)) { value.forEach(walk); return }
      if (!value || typeof value !== 'object') return
      for (const [key, inner] of Object.entries(value as Record<string, unknown>)) {
        if (key === 'terminals' && Array.isArray(inner)) {
          for (const t of inner) if (t && typeof (t as { id?: unknown }).id === 'string') ids.push((t as { id: string }).id)
        } else walk(inner)
      }
    }
    walk(JSON.parse(fs.readFileSync(path.join(userData, 'windows.json'), 'utf8')))
    return ids
  } catch {
    return []
  }
}

test('a dispatch and a --close-worker while the renderer is stuck are applied after the reload', async () => {
  test.setTimeout(300_000)
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'bat-t1198-'))
  const folder = path.join(tmp, 'ws')
  fs.mkdirSync(folder, { recursive: true })
  const workerScript = path.join(tmp, 'worker.mjs').split(path.sep).join('/')
  fs.writeFileSync(workerScript, WORKER_SCRIPT)
  let inst: IsolatedInstance | undefined
  try {
    inst = await launchIsolated('t1198', log)
    const { app, win, userData, remotePort } = inst
    await expect.poll(async () => (await win.evaluate(async () => (window as AnyApi).electronAPI.workspace.load())) !== null, { timeout: 30_000 }).toBe(true)
    expect(await win.evaluate((def) => (window as AnyApi).electronAPI.agent.registerCustomCli(def), {
      id: WORKER_AGENT, name: 'T1198 worker', icon: 'W', color: '#888888', command: 'node', args: [workerScript],
    })).toBeTruthy()
    const seed = {
      workspaces: [{ id: WS, name: 'T1198', folderPath: folder, createdAt: Date.now(), defaultAgent: WORKER_AGENT }],
      activeWorkspaceId: WS,
      activeGroup: null,
      terminals: [{ id: TOWER, workspaceId: WS, type: 'terminal', title: 'Tower', cwd: folder }],
      activeTerminalId: TOWER,
    }
    expect(await win.evaluate(async (data) => (window as AnyApi).electronAPI.workspace.save(data), JSON.stringify(seed))).toBe(true)
    await win.reload()
    await win.waitForLoadState('domcontentloaded')
    await expect(win.locator('.workspace-container.active .terminal-wrapper')).toHaveCount(1, { timeout: 30_000 })

    await expect.poll(() => fs.existsSync(path.join(userData, 'server-token.json')), { timeout: 30_000 }).toBe(true)
    const record = JSON.parse(fs.readFileSync(path.join(userData, 'server-token.json'), 'utf8'))
    const token: string = record.encrypted
      ? await app.evaluate(async ({ safeStorage }, data) => (await safeStorage.decryptStringAsync(Buffer.from(data, 'base64'))).result, record.data as string)
      : record.data
    const env: NodeJS.ProcessEnv = {}
    for (const [k, v] of Object.entries(process.env)) if (!k.startsWith('BAT_') && !k.startsWith('CT_')) env[k] = v
    Object.assign(env, {
      BAT_REMOTE_PORT: String(remotePort),
      BAT_REMOTE_TOKEN: token,
      BAT_SERVER_CERT_PATH: path.join(userData, 'server-cert.json'),
      BAT_HELPER_LOG_DIR: path.join(tmp, 'helper-logs'),
      BAT_USER_DATA: tmp,
    })
    const dispatch = async (workorder: string) => {
      const run = await runHelper(env, ['--notify-id', TOWER, '--workspace', WS, '--skill', 'ct-exec', '--workorder', workorder], folder)
      log(`dispatch ${workorder}: exit=${run.code}\n${run.stdout}${run.stderr}`)
      expect(run.code, run.stderr).toBe(0)
      expect(run.terminalId).toBeTruthy()
      return run.terminalId!
    }

    // 1. W1 while the renderer works: added and saved (the normal path settles it, nothing pending)
    const w1 = await dispatch('T1197')
    await expect.poll(() => savedTerminalIds(userData), { timeout: 20_000 }).toContain(w1)
    await expect(win.locator('.workspace-container.active .terminal-wrapper')).toHaveCount(2, { timeout: 20_000 })
    await expect(win.locator('.workspace-container.active')).toContainText('t1198 worker ran: /ct-exec T1197', { timeout: 30_000 })
    await expect.poll(() => readDebugLogs(userData), { timeout: 20_000 }).toContain(`[pending-tab-events] confirmed created id=${w1.slice(0, 8)} workorder=T1197 by=saved`)
    await expect.poll(() => registryPid(userData, w1), { timeout: 30_000 }).not.toBeNull()

    // the T1196 dialog answers "reload" (button 0); everything else goes to the original
    await app.evaluate(({ dialog }) => {
      const original = dialog.showMessageBox.bind(dialog)
      ;(dialog as AnyApi).showMessageBox = async (...args: AnyApi[]) => {
        const opts = (args.length > 1 ? args[1] : args[0]) ?? {}
        if (/重新載入視窗|重新加载窗口|Reload window/.test(String(opts.buttons?.[0] ?? ''))) return { response: 0, checkboxChecked: false }
        return original(...(args as [AnyApi]))
      }
    })

    // 2. stick the renderer, then dispatch W2 and close W1
    await app.evaluate(({ BrowserWindow }) => {
      void BrowserWindow.getAllWindows()[0].webContents.executeJavaScript('{ const end = Date.now() + 120000; while (Date.now() < end) {} }').catch(() => undefined)
    })
    const probe = await app.evaluate(async ({ BrowserWindow }) => Promise.race([
      BrowserWindow.getAllWindows()[0].webContents.executeJavaScript('1').then(() => 'answered', () => 'failed'),
      new Promise<string>(resolve => setTimeout(() => resolve('stuck'), 3_000)),
    ]))
    expect(probe).toBe('stuck')
    const w2 = await dispatch('T1198')
    await expect.poll(() => registryPid(userData, w2), { timeout: 30_000 }).not.toBeNull()
    const w2Shell = registryPid(userData, w2)!
    const closed = await runHelper(env, ['--close-worker', 'T1197', '--notify-id', TOWER], tmp)
    log(`close-worker T1197: exit=${closed.code}\n${closed.stdout}${closed.stderr}`)
    expect(closed.code, closed.stderr).toBe(0)
    await expect.poll(() => readDebugLogs(userData), { timeout: 30_000 }).toMatch(new RegExp(`\\[close-worker\\] tower=${TOWER} workorder=T1197 id=${w1} → close requested`))
    await new Promise(r => setTimeout(r, 1_500))
    expect(savedTerminalIds(userData)).not.toContain(w2) // the stuck renderer saved nothing
    expect(savedTerminalIds(userData)).toContain(w1) // nor closed W1
    expect(registryPid(userData, w1)).not.toBeNull()

    // 3. unresponsive → dialog → reload; then the Recovery prompt → "Restore session"
    await app.evaluate(({ BrowserWindow }) => { BrowserWindow.getAllWindows()[0].webContents.emit('unresponsive') })
    await expect.poll(() => readDebugLogs(userData), { timeout: 60_000 }).toMatch(/\[renderer-unresponsive\] reload window=main#\d+/)
    const inPage = (code: string) => app.evaluate(async ({ BrowserWindow }, js) => {
      const w = BrowserWindow.getAllWindows()[0]
      return Promise.race([
        w.webContents.executeJavaScript(js).then(v => JSON.stringify(v ?? null), e => `failed ${e}`),
        new Promise<string>(resolve => setTimeout(() => resolve('stuck'), 5_000)),
      ])
    }, code)
    await expect.poll(() => inPage("!!document.querySelector('.recovery-prompt-actions .btn-primary')"), { timeout: 60_000 }).toBe('true')
    expect(await inPage("(document.querySelector('.recovery-prompt-actions .btn-primary').click(), true)")).toBe('true')

    // 4. resent: W2 added (same shell), W1 closed
    await expect.poll(() => readDebugLogs(userData), { timeout: 30_000 }).toMatch(new RegExp(`\\[pending-tab-events\\] resend created=1 close=1 window=webContents#\\d+ \\(created:${w2.slice(0, 8)}/T1198,close:${w1.slice(0, 8)}/T1197\\)`))
    await expect.poll(() => savedTerminalIds(userData), { timeout: 30_000 }).toContain(w2)
    await expect.poll(() => savedTerminalIds(userData), { timeout: 30_000 }).not.toContain(w1)
    try {
      await expect.poll(() => registryPid(userData, w1), { timeout: 30_000 }).toBeNull()
    } catch (err) {
      for (const line of readDebugLogs(userData).split('\n').filter(l => l.includes(w1) || l.includes(w1.slice(0, 8)) || /recovery|Recovery|pty:kill/.test(l))) log(`debug: ${line}`)
      throw err
    }
    await expect.poll(() => inPage("document.querySelectorAll('.workspace-container.active .terminal-wrapper').length"), { timeout: 30_000 }).toBe('2')
    expect(registryPid(userData, w2)).toBe(w2Shell)
    expect(await inPage(`window.electronAPI.pty.write(${JSON.stringify(w2)}, 'echo T1198-after-reload\\r').then(r => r?.ok ?? r)`)).toBe('true')
    await expect.poll(async () => (await inPage(`window.electronAPI.pty.getBuffer(${JSON.stringify(w2)}).then(b => { const d = (b?.data ?? '').replace(/\\r?\\n/g, ''); return d.includes('t1198 worker ran: /ct-exec T1198') && d.includes('T1198-after-reload') })`)), { timeout: 30_000 }).toBe('true')
    expect(registryPid(userData, w2)).toBe(w2Shell)
    await expect.poll(() => readDebugLogs(userData), { timeout: 20_000 }).toContain(`[pending-tab-events] confirmed created id=${w2.slice(0, 8)} workorder=T1198 by=saved`)
    expect(readDebugLogs(userData)).toContain(`[pending-tab-events] confirmed close id=${w1.slice(0, 8)} workorder=T1197 by=pty-ended`)
    const lines = readDebugLogs(userData).split('\n').filter(l => l.includes('[pending-tab-events]'))
    for (const line of lines) log(`log: ${line.replace(/^.*?\[pending-tab-events\]/, '[pending-tab-events]')}`)
    log(`W2 ${w2} shell pid ${w2Shell} unchanged after the reload; W1 ${w1} closed`)
  } finally {
    await closeIsolated(inst, log)
    fs.rmSync(tmp, { recursive: true, force: true })
  }
})

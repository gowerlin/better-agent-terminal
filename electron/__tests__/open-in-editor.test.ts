// @vitest-environment node
/**
 * T1171 / BUG-286: "Open in VS Code" no longer kills VS Code after 10 s. The child is spawned
 * detached with stdio ignored, success comes from its 'spawn' event, nothing waits for it to end,
 * and on Windows a .cmd / .bat maps to the GUI executable of the same install (never via cmd.exe).
 */
import { afterEach, describe, expect, it, vi } from 'vitest'
import fs from 'fs'
import path from 'path'
import { EventEmitter } from 'events'
import {
  findOnWindowsPath,
  guiExecutableForBatch,
  openInEditor,
  resolveEditorExecutable,
  SPAWN_EVENT_WAIT_MS,
  type EditorChild,
  type EditorSpawnOptions,
  type OpenInEditorDeps,
} from '../open-in-editor'

class FakeChild extends EventEmitter implements EditorChild {
  unref = vi.fn()
  kill = vi.fn()
}

interface SpawnCall { command: string; args: string[]; options: EditorSpawnOptions }

function makeDeps(overrides: Partial<OpenInEditorDeps> & { files?: string[] } = {}) {
  const calls: SpawnCall[] = []
  const child = new FakeChild()
  const files = new Set((overrides.files ?? []).map(f => f.toLowerCase()))
  const logDebug = vi.fn()
  const logError = vi.fn()
  const deps: OpenInEditorDeps = {
    platform: 'win32',
    spawn: (command, args, options) => {
      calls.push({ command, args, options })
      return child
    },
    fileExists: (p) => files.has(p.toLowerCase()),
    pathEnv: '',
    logDebug,
    logError,
    ...overrides,
  }
  return { deps, calls, child, logDebug, logError }
}

const CODE_DIR = 'C:\\Program Files\\Microsoft VS Code'
const INSIDERS_DIR = 'C:\\Program Files\\Microsoft VS Code Insiders'
const USER_INSIDERS_DIR = 'C:\\Users\\demo\\AppData\\Local\\Programs\\Microsoft VS Code Insiders'

afterEach(() => {
  vi.useRealTimers()
})

describe('openInEditor: spawn options and success', () => {
  it('spawns detached, stdio ignored, no timeout, and unrefs on the spawn event', async () => {
    const { deps, calls, child, logDebug } = makeDeps({ files: [`${CODE_DIR}\\Code.exe`] })
    const pending = openInEditor('C:\\work\\demo', 'code', `${CODE_DIR}\\Code.exe`, deps)
    expect(calls).toHaveLength(1)
    expect(calls[0].command).toBe(`${CODE_DIR}\\Code.exe`)
    expect(calls[0].args).toEqual(['--new-window', 'C:\\work\\demo'])
    expect(calls[0].options).toEqual({ detached: true, stdio: 'ignore' })
    // windowsHide + detached starts VS Code with SW_HIDE: running, but no visible window (T1171 experiment).
    expect(calls[0].options).not.toHaveProperty('windowsHide')
    expect(calls[0].options).not.toHaveProperty('timeout')
    expect(calls[0].options).not.toHaveProperty('shell')
    child.emit('spawn')
    await expect(pending).resolves.toEqual({ success: true })
    expect(child.unref).toHaveBeenCalledTimes(1)
    expect(child.kill).not.toHaveBeenCalled()
    expect(logDebug).toHaveBeenCalledTimes(1)
  })

  it('macOS / Linux: the default command is spawned as is', async () => {
    const { deps, calls, child } = makeDeps({ platform: 'darwin' })
    const pending = openInEditor('/Users/tester/work', 'code', '', deps)
    expect(calls[0].command).toBe('code')
    child.emit('spawn')
    await expect(pending).resolves.toEqual({ success: true })
    const linux = makeDeps({ platform: 'linux' })
    const p2 = openInEditor('/home/tester/work', 'code-insiders', '  "/usr/local/bin/code-insiders"  ', linux.deps)
    expect(linux.calls[0].command).toBe('/usr/local/bin/code-insiders')
    linux.child.emit('spawn')
    await expect(p2).resolves.toEqual({ success: true })
  })
})

describe('openInEditor: failures', () => {
  it("'error' ENOENT → ENOENT result, logged with code", async () => {
    const { deps, child, logError } = makeDeps({ platform: 'linux' })
    const pending = openInEditor('/home/tester/work', 'code', '', deps)
    const err = Object.assign(new Error('spawn code ENOENT'), { code: 'ENOENT' })
    child.emit('error', err)
    await expect(pending).resolves.toEqual({
      success: false,
      error: { type: 'ENOENT', executable: 'code', message: 'Executable not found: code' },
    })
    expect(logError).toHaveBeenCalledTimes(1)
    expect(logError.mock.calls[0][0]).toContain('code=ENOENT')
    expect(logError.mock.calls[0][0]).toContain('/home/tester/work')
  })

  it("other 'error' → EXEC_ERROR", async () => {
    const { deps, child, logError } = makeDeps({ platform: 'linux' })
    const pending = openInEditor('/home/tester/work', 'code', '/opt/code', deps)
    child.emit('error', Object.assign(new Error('spawn EACCES'), { code: 'EACCES' }))
    await expect(pending).resolves.toEqual({
      success: false,
      error: { type: 'EXEC_ERROR', executable: '/opt/code', message: 'spawn EACCES' },
    })
    expect(logError.mock.calls[0][0]).toContain('code=EACCES')
  })

  it('a synchronous throw from spawn → EXEC_ERROR (never rejects)', async () => {
    const { deps, logError } = makeDeps({
      files: [`${CODE_DIR}\\Code.exe`],
      spawn: () => { throw Object.assign(new Error('spawn EINVAL'), { code: 'EINVAL' }) },
    })
    await expect(openInEditor('C:\\work\\demo', 'code', `${CODE_DIR}\\Code.exe`, deps)).resolves.toEqual({
      success: false,
      error: { type: 'EXEC_ERROR', executable: `${CODE_DIR}\\Code.exe`, message: 'spawn EINVAL' },
    })
    expect(logError.mock.calls[0][0]).toContain('code=EINVAL')
  })

  it('no spawn / error event within 5 s → EXEC_ERROR, the child is not killed', async () => {
    vi.useFakeTimers()
    const { deps, child, logError } = makeDeps({ platform: 'linux' })
    const pending = openInEditor('/home/tester/work', 'code', '', deps)
    let settled = false
    void pending.then(() => { settled = true })
    await vi.advanceTimersByTimeAsync(SPAWN_EVENT_WAIT_MS - 1)
    expect(settled).toBe(false)
    await vi.advanceTimersByTimeAsync(1)
    const result = await pending
    expect(result.success).toBe(false)
    expect(result.error?.type).toBe('EXEC_ERROR')
    expect(child.kill).not.toHaveBeenCalled()
    expect(logError).toHaveBeenCalledTimes(1)
    // A late spawn event still unrefs and does not change the result.
    child.emit('spawn')
    expect(child.unref).toHaveBeenCalledTimes(1)
    expect(child.kill).not.toHaveBeenCalled()
  })

  it('a late error after success is logged, not thrown', async () => {
    const { deps, child, logError } = makeDeps({ platform: 'linux' })
    const pending = openInEditor('/home/tester/work', 'code', '', deps)
    child.emit('spawn')
    await expect(pending).resolves.toEqual({ success: true })
    expect(() => child.emit('error', new Error('late'))).not.toThrow()
    expect(logError).toHaveBeenCalledTimes(1)
    expect(logError.mock.calls[0][0]).toContain('after the wait ended')
    expect(child.kill).not.toHaveBeenCalled()
  })
})

describe('Windows: .cmd / .bat → GUI executable, never through cmd.exe', () => {
  it.each([
    [`${CODE_DIR}\\bin\\code.cmd`, `${CODE_DIR}\\Code.exe`],
    [`${INSIDERS_DIR}\\bin\\code-insiders.cmd`, `${INSIDERS_DIR}\\Code - Insiders.exe`],
    [`${USER_INSIDERS_DIR}\\bin\\CODE-INSIDERS.CMD`, `${USER_INSIDERS_DIR}\\Code - Insiders.exe`],
    ['D:\\tools\\@demo\\編輯器 A\\bin\\code.bat', 'D:\\tools\\@demo\\編輯器 A\\Code.exe'],
  ])('%s → %s', async (batch, gui) => {
    const { deps, calls, child } = makeDeps({ files: [gui] })
    const pending = openInEditor('D:\\work\\@demo\\資料夾 A', 'code-insiders', `"${batch}"`, deps)
    expect(calls).toHaveLength(1)
    expect(calls[0].command).toBe(gui)
    expect(calls[0].command.toLowerCase()).not.toContain('cmd.exe')
    expect(calls[0].args).toEqual(['--new-window', 'D:\\work\\@demo\\資料夾 A'])
    child.emit('spawn')
    await expect(pending).resolves.toEqual({ success: true })
  })

  it('maps only known launcher names', () => {
    expect(guiExecutableForBatch(`${CODE_DIR}\\bin\\code.cmd`)).toBe(`${CODE_DIR}\\Code.exe`)
    expect(guiExecutableForBatch('C:\\tools\\other.cmd')).toBeNull()
  })

  it('an unknown .cmd → EXEC_ERROR without spawning', async () => {
    const { deps, calls } = makeDeps()
    const result = await openInEditor('C:\\work\\demo', 'code', 'C:\\tools\\launch.cmd', deps)
    expect(calls).toHaveLength(0)
    expect(result.success).toBe(false)
    expect(result.error?.type).toBe('EXEC_ERROR')
    expect(result.error?.executable).toBe('C:\\tools\\launch.cmd')
  })

  it('a .cmd whose GUI executable is missing → ENOENT without spawning', async () => {
    const { deps, calls, logError } = makeDeps()
    const result = await openInEditor('C:\\work\\demo', 'code', `${CODE_DIR}\\bin\\code.cmd`, deps)
    expect(calls).toHaveLength(0)
    expect(result).toEqual({
      success: false,
      error: expect.objectContaining({ type: 'ENOENT', executable: `${CODE_DIR}\\Code.exe` }),
    })
    expect(logError).toHaveBeenCalledTimes(1)
  })

  it('blank setting → the default command on PATH, its .cmd mapped to the GUI executable', async () => {
    const pathEnv = `C:\\Windows\\system32;"${INSIDERS_DIR}\\bin";;C:\\Users\\demo\\bin`
    const { deps, calls, child } = makeDeps({
      pathEnv,
      files: [`${INSIDERS_DIR}\\bin\\code-insiders.cmd`, `${INSIDERS_DIR}\\Code - Insiders.exe`],
    })
    const pending = openInEditor('C:\\work\\demo', 'code-insiders', '', deps)
    expect(calls[0].command).toBe(`${INSIDERS_DIR}\\Code - Insiders.exe`)
    child.emit('spawn')
    await expect(pending).resolves.toEqual({ success: true })
  })

  it('blank setting and nothing on PATH → ENOENT naming the default command', async () => {
    const { deps, calls } = makeDeps({ pathEnv: 'C:\\Windows\\system32' })
    const result = await openInEditor('C:\\work\\demo', 'code', undefined, deps)
    expect(calls).toHaveLength(0)
    expect(result.error).toEqual(expect.objectContaining({ type: 'ENOENT', executable: 'code' }))
  })

  it('PATH lookup prefers .exe over .cmd in the same directory, earlier directories first', () => {
    const exists = (p: string) => [
      'C:\\a\\code.cmd',
      'C:\\b\\code.exe',
      'C:\\b\\code.cmd',
    ].includes(p)
    expect(findOnWindowsPath('code', 'C:\\a;C:\\b', exists)).toBe('C:\\a\\code.cmd')
    expect(findOnWindowsPath('code', 'C:\\b;C:\\a', exists)).toBe('C:\\b\\code.exe')
    expect(findOnWindowsPath('code', undefined, exists)).toBeNull()
  })

  it('a GUI .exe path is used as is', () => {
    expect(resolveEditorExecutable('code', `${CODE_DIR}\\Code.exe`, { platform: 'win32', fileExists: () => false, pathEnv: '' }))
      .toEqual({ ok: true, executable: `${CODE_DIR}\\Code.exe` })
  })
})

describe('source guard: shell:open-in-editor wiring', () => {
  const mainSource = fs.readFileSync(path.resolve(__dirname, '../main.ts'), 'utf8')
  const start = mainSource.indexOf("ipcMain.handle('shell:open-in-editor'")
  const end = mainSource.indexOf('ipcMain.handle(', start + 1)
  const handler = mainSource.slice(start, end)

  it('delegates to openInEditor without execFile or a timeout', () => {
    expect(start).toBeGreaterThan(-1)
    expect(handler).toContain('openInEditor(')
    expect(handler).not.toContain('execFile')
    expect(handler).not.toMatch(/timeout\s*:/)
    expect(handler).not.toMatch(/shell\s*:\s*true/)
  })

  it('the module does not use execFile, exec or a kill', () => {
    const moduleSource = fs.readFileSync(path.resolve(__dirname, '../open-in-editor.ts'), 'utf8')
    expect(moduleSource).not.toMatch(/execFile|\bexec\(|\.kill\(|from 'electron'/)
    expect(moduleSource).not.toMatch(/windowsHide\s*:\s*true/)
  })
})

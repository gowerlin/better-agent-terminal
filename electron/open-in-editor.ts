/**
 * T1171 / BUG-286: "Open in VS Code" (sidebar workspace context menu → `shell:open-in-editor`).
 *
 * Before: the handler ran the executable with a 10 s timeout and waited for the process to
 * end. When the GUI executable (`Code.exe` / `Code - Insiders.exe`) starts with no VS Code of the
 * same build running, it becomes VS Code's main process and never ends, so the 10 s timeout killed
 * it and the window vanished. On Windows the default `code` / `code-insiders` gave ENOENT (they are
 * `.cmd` files) and a `.cmd` path made Node 24 throw EINVAL synchronously (no shell → no batch files).
 *
 * Now: `spawn` detached with `stdio: 'ignore'`, success on the child's `'spawn'` event (then
 * `unref()`), failure on `'error'`; never a `timeout`, never killing the child. On Windows a
 * `.cmd` / `.bat` (configured, or what the default command resolves to on PATH) maps to the GUI
 * executable of the same install (`bin\code.cmd` → `..\Code.exe`); never through `cmd.exe`.
 * Waiting for the `'spawn'` / `'error'` event is capped at 5 s (→ EXEC_ERROR, the child is left
 * alone). The IPC promise never rejects.
 *
 * Pure logic with injected deps: no electron import (main.ts wires it).
 */
import path from 'path'

export type EditorType = 'code' | 'code-insiders'

export interface OpenInEditorResult {
  success: boolean
  error?: { type: string; executable: string; message: string }
}

/** The subset of a ChildProcess this module uses. */
export interface EditorChild {
  once(event: 'spawn', listener: () => void): unknown
  once(event: 'error', listener: (err: NodeJS.ErrnoException) => void): unknown
  unref(): void
}

/**
 * No `windowsHide`: with `detached` it starts the GUI executable with SW_HIDE, so VS Code runs with
 * no visible window (T1171 experiment). The GUI executable has no console window to hide.
 */
export interface EditorSpawnOptions {
  detached: true
  stdio: 'ignore'
}

export interface OpenInEditorDeps {
  platform: NodeJS.Platform
  spawn: (command: string, args: string[], options: EditorSpawnOptions) => EditorChild
  /** Whether a regular file exists at this absolute path. Must not throw. */
  fileExists: (filePath: string) => boolean
  /** The PATH value used to find the default command on Windows. */
  pathEnv: string | undefined
  logDebug: (message: string) => void
  logError: (message: string) => void
  /** Max wait for the `'spawn'` / `'error'` event; defaults to {@link SPAWN_EVENT_WAIT_MS}. */
  spawnEventWaitMs?: number
}

/** How long to wait for the child's `'spawn'` / `'error'` event before reporting EXEC_ERROR. */
export const SPAWN_EVENT_WAIT_MS = 5000

/** Windows: batch launcher base name (lower case, no extension) → GUI executable one level above `bin`. */
export const WINDOWS_GUI_EXECUTABLES: Readonly<Record<string, string>> = {
  'code': 'Code.exe',
  'code-insiders': 'Code - Insiders.exe',
}

/** Windows: extensions tried, in order, for a bare command name on PATH (PATHEXT order). */
const WINDOWS_PATH_EXTENSIONS = ['.exe', '.cmd', '.bat']

export type ResolvedEditor =
  | { ok: true; executable: string }
  | { ok: false; type: 'ENOENT' | 'EXEC_ERROR'; executable: string; message: string }

/** Settings value → path: trims and drops surrounding quotes (same rule as the Settings input's onBlur). */
export function normalizeEditorPath(customPath: string | undefined): string {
  return (customPath ?? '').trim().replace(/^["']+|["']+$/g, '').trim()
}

function isBatchFile(p: string): boolean {
  const ext = path.win32.extname(p).toLowerCase()
  return ext === '.cmd' || ext === '.bat'
}

/** Windows: `<install>\bin\code.cmd` → `<install>\Code.exe` (or the Insiders name); null when unknown. */
export function guiExecutableForBatch(batchPath: string): string | null {
  const w = path.win32
  const base = w.basename(batchPath, w.extname(batchPath)).toLowerCase()
  const exeName = WINDOWS_GUI_EXECUTABLES[base]
  if (!exeName) return null
  const dir = w.dirname(batchPath)
  const installDir = w.basename(dir).toLowerCase() === 'bin' ? w.dirname(dir) : dir
  return w.join(installDir, exeName)
}

/** Windows: first match of a bare command on PATH (`.exe`, then `.cmd`, then `.bat` per directory). */
export function findOnWindowsPath(command: string, pathEnv: string | undefined, fileExists: (p: string) => boolean): string | null {
  const w = path.win32
  const hasExt = w.extname(command) !== ''
  const names = hasExt ? [command] : WINDOWS_PATH_EXTENSIONS.map(ext => command + ext)
  for (const rawDir of (pathEnv ?? '').split(';')) {
    const dir = rawDir.trim().replace(/^"+|"+$/g, '')
    if (!dir) continue
    for (const name of names) {
      const candidate = w.join(dir, name)
      if (fileExists(candidate)) return candidate
    }
  }
  return null
}

/** Decide what to spawn. Never throws. */
export function resolveEditorExecutable(
  editorType: EditorType,
  customPath: string | undefined,
  deps: Pick<OpenInEditorDeps, 'platform' | 'fileExists' | 'pathEnv'>,
): ResolvedEditor {
  const defaultCmd = editorType === 'code-insiders' ? 'code-insiders' : 'code'
  const configured = normalizeEditorPath(customPath) || defaultCmd
  if (deps.platform !== 'win32') return { ok: true, executable: configured }

  const isBareName = !configured.includes('\\') && !configured.includes('/')
  let target = configured
  if (isBareName) {
    const found = findOnWindowsPath(configured, deps.pathEnv, deps.fileExists)
    if (!found) {
      return { ok: false, type: 'ENOENT', executable: configured, message: `Executable not found on PATH: ${configured}` }
    }
    target = found
  }
  if (!isBatchFile(target)) return { ok: true, executable: target }

  const gui = guiExecutableForBatch(target)
  if (!gui) {
    return {
      ok: false,
      type: 'EXEC_ERROR',
      executable: target,
      message: `Cannot run a batch file without a shell: ${target}. Set the path to Code.exe or Code - Insiders.exe instead.`,
    }
  }
  if (!deps.fileExists(gui)) {
    return { ok: false, type: 'ENOENT', executable: gui, message: `Executable not found: ${gui} (resolved from ${target})` }
  }
  return { ok: true, executable: gui }
}

function errorDetails(err: unknown): string {
  const e = err as NodeJS.ErrnoException & { signal?: unknown }
  const parts = [`message=${e?.message ?? String(err)}`]
  if (e?.code !== undefined) parts.push(`code=${String(e.code)}`)
  if (e?.signal !== undefined && e.signal !== null) parts.push(`signal=${String(e.signal)}`)
  return parts.join(' ')
}

/** Open `folderPath` in VS Code. Resolves once the child has spawned or failed; never rejects. */
export function openInEditor(
  folderPath: string,
  editorType: EditorType,
  customPath: string | undefined,
  deps: OpenInEditorDeps,
): Promise<OpenInEditorResult> {
  let resolved: ResolvedEditor
  try {
    resolved = resolveEditorExecutable(editorType, customPath, deps)
  } catch (err) {
    resolved = { ok: false, type: 'EXEC_ERROR', executable: normalizeEditorPath(customPath) || editorType, message: (err as Error)?.message ?? String(err) }
  }
  if (!resolved.ok) {
    deps.logError(`[open-in-editor] Failed to open ${folderPath} in ${resolved.executable}: type=${resolved.type} ${resolved.message}`)
    return Promise.resolve({ success: false, error: { type: resolved.type, executable: resolved.executable, message: resolved.message } })
  }
  const executable = resolved.executable

  return new Promise<OpenInEditorResult>((resolve) => {
    let settled = false
    let timer: ReturnType<typeof setTimeout> | undefined
    const finish = (result: OpenInEditorResult): void => {
      if (settled) return
      settled = true
      if (timer !== undefined) clearTimeout(timer)
      resolve(result)
    }
    const fail = (type: 'ENOENT' | 'EXEC_ERROR', err: unknown): void => {
      deps.logError(`[open-in-editor] Failed to open ${folderPath} in ${executable}: type=${type} ${errorDetails(err)}`)
      const message = type === 'ENOENT'
        ? `Executable not found: ${executable}`
        : ((err as Error)?.message ?? String(err))
      finish({ success: false, error: { type, executable, message } })
    }

    let child: EditorChild
    try {
      child = deps.spawn(executable, ['--new-window', folderPath], { detached: true, stdio: 'ignore' })
    } catch (err) {
      fail((err as NodeJS.ErrnoException)?.code === 'ENOENT' ? 'ENOENT' : 'EXEC_ERROR', err)
      return
    }

    child.once('spawn', () => {
      try { child.unref() } catch { /* the child is running; nothing to undo */ }
      if (settled) {
        deps.logDebug(`[open-in-editor] ${executable} spawned after the wait ended`)
        return
      }
      deps.logDebug(`[open-in-editor] spawned ${executable}`)
      finish({ success: true })
    })
    child.once('error', (err) => {
      if (settled) {
        deps.logError(`[open-in-editor] ${executable} failed after the wait ended: ${errorDetails(err)}`)
        return
      }
      fail(err?.code === 'ENOENT' ? 'ENOENT' : 'EXEC_ERROR', err)
    })

    const waitMs = deps.spawnEventWaitMs ?? SPAWN_EVENT_WAIT_MS
    timer = setTimeout(() => {
      // No 'spawn' / 'error' yet: report it, leave the child alone (never kill it).
      fail('EXEC_ERROR', new Error(`No spawn event within ${waitMs} ms: ${executable}`))
    }, waitMs)
  })
}

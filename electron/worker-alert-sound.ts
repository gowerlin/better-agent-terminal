/**
 * Worker alerts (src/lib/worker-alerts.ts): main reads a custom alert sound for the renderer
 * (`worker-alert:read-sound`, local IPC only — never proxied to a remote host).
 *
 * The renderer names a path, but main reads only a path it already trusts: a `customSoundPath` in
 * this BAT's settings.json, or one the sound picker (`worker-alert:select-sound`) returned
 * (`PickedWorkerAlertSounds`: "preview" works before the settings save lands, and a remote window's
 * settings live on the remote host). Extension allowlist
 * `WORKER_ALERT_SOUND_EXTENSIONS`, at most `WORKER_ALERT_SOUND_MAX_BYTES`. Errors are answers, not
 * throws. 🔴 No `electron` import (testable with fake fs).
 */
import * as path from 'path'
import { normalizeWorkerAlertSettings, WORKER_ALERT_SOUND_EXTENSIONS } from '../src/lib/worker-alerts'

export const WORKER_ALERT_SOUND_MAX_BYTES = 5 * 1024 * 1024

const MIME_BY_EXT: Record<string, string> = {
  wav: 'audio/wav',
  mp3: 'audio/mpeg',
  ogg: 'audio/ogg',
  m4a: 'audio/mp4',
}

export type WorkerAlertSoundResult =
  | { ok: true; mime: string; data: Uint8Array; mtimeMs: number }
  | { ok: false; reason: 'not-allowed' | 'bad-extension' | 'not-found' | 'too-large' | 'read-failed' }

export interface WorkerAlertSoundDeps {
  /** settings.json of this BAT (null = unreadable). */
  readSettings(): Record<string, unknown> | null
  /** Paths the picker returned (`PickedWorkerAlertSounds.list()`). */
  pickedPaths: ReadonlySet<string>
  stat(p: string): Promise<{ size: number; mtimeMs: number; isFile(): boolean }>
  readFile(p: string): Promise<Uint8Array>
}

/** Most picked paths kept in `<userData>/worker-alert-sounds.json` (newest last). */
export const WORKER_ALERT_PICKED_MAX = 20

/**
 * Paths the sound picker returned, kept in a local file so a remote window (whose settings.json is
 * the remote host's) still plays its local sound after a restart. Paths only. Lazy: the file path
 * is a getter (no `app.getPath` at import time); an unreadable file = empty, a failed write is logged.
 */
export class PickedWorkerAlertSounds {
  private paths: string[] | null = null

  constructor(
    private readonly filePath: () => string,
    private readonly io: { read(p: string): string; write(p: string, data: string): void; log(msg: string): void },
  ) {}

  list(): ReadonlySet<string> {
    return new Set(this.load())
  }

  add(p: string): void {
    const paths = this.load().filter(x => x !== p)
    paths.push(p)
    this.paths = paths.slice(-WORKER_ALERT_PICKED_MAX)
    try {
      this.io.write(this.filePath(), JSON.stringify({ paths: this.paths }))
    } catch (e) {
      this.io.log(`[worker-alert] picked sounds not saved: ${e instanceof Error ? e.message : String(e)}`)
    }
  }

  private load(): string[] {
    if (this.paths) return this.paths
    try {
      const parsed = JSON.parse(this.io.read(this.filePath())) as { paths?: unknown }
      this.paths = Array.isArray(parsed.paths) ? parsed.paths.filter((x): x is string => typeof x === 'string').slice(-WORKER_ALERT_PICKED_MAX) : []
    } catch {
      this.paths = []
    }
    return this.paths
  }
}

export function workerAlertSoundExtension(p: string): string | null {
  const ext = path.extname(p).slice(1).toLowerCase()
  return WORKER_ALERT_SOUND_EXTENSIONS.includes(ext) ? ext : null
}

function samePath(a: string, b: string): boolean {
  const na = path.resolve(a)
  const nb = path.resolve(b)
  return process.platform === 'win32' ? na.toLowerCase() === nb.toLowerCase() : na === nb
}

export function isTrustedWorkerAlertSoundPath(p: string, deps: Pick<WorkerAlertSoundDeps, 'readSettings' | 'pickedPaths'>): boolean {
  if (!path.isAbsolute(p)) return false
  for (const picked of deps.pickedPaths) if (samePath(picked, p)) return true
  const alerts = normalizeWorkerAlertSettings(deps.readSettings()?.workerAlerts)
  return [alerts.question.customSoundPath, alerts.complete.customSoundPath, alerts.towerReply.customSoundPath].some(s => !!s && samePath(s, p))
}

export async function readWorkerAlertSound(p: unknown, deps: WorkerAlertSoundDeps): Promise<WorkerAlertSoundResult> {
  if (typeof p !== 'string' || !isTrustedWorkerAlertSoundPath(p, deps)) return { ok: false, reason: 'not-allowed' }
  const ext = workerAlertSoundExtension(p)
  if (!ext) return { ok: false, reason: 'bad-extension' }
  let stat: Awaited<ReturnType<WorkerAlertSoundDeps['stat']>>
  try {
    stat = await deps.stat(p)
  } catch {
    return { ok: false, reason: 'not-found' }
  }
  if (!stat.isFile()) return { ok: false, reason: 'not-found' }
  if (stat.size > WORKER_ALERT_SOUND_MAX_BYTES) return { ok: false, reason: 'too-large' }
  try {
    const data = await deps.readFile(p)
    if (data.byteLength > WORKER_ALERT_SOUND_MAX_BYTES) return { ok: false, reason: 'too-large' }
    return { ok: true, mime: MIME_BY_EXT[ext], data, mtimeMs: stat.mtimeMs }
  } catch {
    return { ok: false, reason: 'read-failed' }
  }
}

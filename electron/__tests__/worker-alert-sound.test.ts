// @vitest-environment node
/**
 * Worker alerts: electron/worker-alert-sound.ts — main reads a custom alert sound only from a path
 * it trusts (settings.json `workerAlerts.*.customSoundPath`, or picked in this session), with an
 * extension allowlist and a size cap; failures are answers, never throws.
 */
import * as path from 'path'
import { describe, expect, it } from 'vitest'
import { PickedWorkerAlertSounds, readWorkerAlertSound, WORKER_ALERT_PICKED_MAX, WORKER_ALERT_SOUND_MAX_BYTES, type WorkerAlertSoundDeps } from '../worker-alert-sound'

const DIR = path.resolve('/sounds')
const SAVED = path.join(DIR, 'done.mp3')
const PICKED = path.join(DIR, 'ask.WAV')

function deps(over: Partial<WorkerAlertSoundDeps> = {}, files: Record<string, number> = { [SAVED]: 10, [PICKED]: 20 }): WorkerAlertSoundDeps {
  return {
    readSettings: () => ({ workerAlerts: { complete: { sound: 'custom', customSoundPath: SAVED } } }),
    pickedPaths: new Set([PICKED]),
    stat: async p => {
      if (!(p in files)) throw new Error('ENOENT')
      return { size: files[p], mtimeMs: 5, isFile: () => true }
    },
    readFile: async p => new Uint8Array(files[p]),
    ...over,
  }
}

describe('PickedWorkerAlertSounds', () => {
  function store(initial?: string) {
    const files = new Map<string, string>(initial === undefined ? [] : [['f', initial]])
    const logs: string[] = []
    const s = new PickedWorkerAlertSounds(() => 'f', {
      read: p => { const d = files.get(p); if (d === undefined) throw new Error('ENOENT'); return d },
      write: (p, d) => { files.set(p, d) },
      log: m => { logs.push(m) },
    })
    return { s, files, logs }
  }

  it('starts empty without a file or with a broken one', () => {
    expect([...store().s.list()]).toEqual([])
    expect([...store('{oops').s.list()]).toEqual([])
    expect([...store(JSON.stringify({ paths: ['a', 3, 'b'] })).s.list()]).toEqual(['a', 'b'])
  })

  it('adds (moving a repeat to the end), keeps the newest, and saves', () => {
    const { s, files } = store(JSON.stringify({ paths: ['a', 'b'] }))
    s.add('a')
    expect([...s.list()]).toEqual(['b', 'a'])
    for (let i = 0; i < WORKER_ALERT_PICKED_MAX; i++) s.add(`p${i}`)
    expect(s.list().size).toBe(WORKER_ALERT_PICKED_MAX)
    expect(s.list().has('a')).toBe(false)
    expect(JSON.parse(files.get('f')!).paths.at(-1)).toBe(`p${WORKER_ALERT_PICKED_MAX - 1}`)
  })

  it('a failed save is logged, the path is still trusted in this session', () => {
    const logs: string[] = []
    const s = new PickedWorkerAlertSounds(() => 'f', { read: () => { throw new Error('x') }, write: () => { throw new Error('EPERM') }, log: m => { logs.push(m) } })
    s.add('a')
    expect(s.list().has('a')).toBe(true)
    expect(logs).toEqual(['[worker-alert] picked sounds not saved: EPERM'])
  })
})

describe('readWorkerAlertSound', () => {
  it('reads a path saved in settings or picked in this session, with its mime type', async () => {
    const saved = await readWorkerAlertSound(SAVED, deps())
    expect(saved).toMatchObject({ ok: true, mime: 'audio/mpeg', mtimeMs: 5 })
    expect(saved.ok && saved.data.byteLength).toBe(10)
    expect(await readWorkerAlertSound(PICKED, deps())).toMatchObject({ ok: true, mime: 'audio/wav' })
    // every kind's saved file is trusted, the Tower reply one included
    const reply = deps({ readSettings: () => ({ workerAlerts: { towerReply: { sound: 'custom', customSoundPath: SAVED } } }) })
    expect(await readWorkerAlertSound(SAVED, reply)).toMatchObject({ ok: true, mime: 'audio/mpeg' })
  })

  it('refuses any other path, a relative path, or a non-string', async () => {
    for (const p of [path.join(DIR, 'other.mp3'), 'done.mp3', 42, undefined]) {
      expect(await readWorkerAlertSound(p, deps())).toEqual({ ok: false, reason: 'not-allowed' })
    }
    expect(await readWorkerAlertSound(SAVED, deps({ readSettings: () => null }))).toEqual({ ok: false, reason: 'not-allowed' })
  })

  it('refuses a trusted path with another extension', async () => {
    const exe = path.join(DIR, 'x.exe')
    expect(await readWorkerAlertSound(exe, deps({ pickedPaths: new Set([exe]) }))).toEqual({ ok: false, reason: 'bad-extension' })
  })

  it('missing, too large, or unreadable → an answer, not a throw', async () => {
    expect(await readWorkerAlertSound(SAVED, deps({}, {}))).toEqual({ ok: false, reason: 'not-found' })
    expect(await readWorkerAlertSound(SAVED, deps({}, { [SAVED]: WORKER_ALERT_SOUND_MAX_BYTES + 1 }))).toEqual({ ok: false, reason: 'too-large' })
    expect(await readWorkerAlertSound(SAVED, deps({ readFile: async () => { throw new Error('EACCES') } }))).toEqual({ ok: false, reason: 'read-failed' })
  })
})

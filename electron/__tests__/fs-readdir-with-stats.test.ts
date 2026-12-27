// @vitest-environment node
/**
 * T1186 (refs PR #43, U-281: B, D1101): `fs:readdir(dir, { withStats: true })`.
 *
 * - without options the answer is exactly as before (no `mtimeMs` / `size` keys)
 * - with `{ withStats: true }`: files carry `mtimeMs` / `size`, directories do not
 * - a file whose stat fails keeps its entry without stats; the rest still get theirs
 * - a directory that cannot be read answers `[]` (as before); a path outside the guard answers `[]`
 * - at most `FS_READDIR_STAT_CONCURRENCY` stats at the same time
 * - other option values are ignored (`withStats` must be `true`)
 * - the proxied request keeps the options and the answer keeps the stats (path translation touches only paths)
 *
 * Temp directories only — never the user's files.
 */
import * as fs from 'fs'
import * as os from 'os'
import * as path from 'path'
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest'

const control = vi.hoisted(() => ({
  failing: new Set<string>(),
  active: 0,
  peak: 0,
}))

vi.mock('fs/promises', async (importOriginal) => {
  const actual = await importOriginal<typeof import('fs/promises')>()
  return {
    ...actual,
    stat: vi.fn(async (p: fs.PathLike, ...rest: unknown[]) => {
      control.active++
      control.peak = Math.max(control.peak, control.active)
      try {
        await new Promise(resolve => setTimeout(resolve, 1))
        if (control.failing.has(String(p))) throw Object.assign(new Error('ENOENT'), { code: 'ENOENT' })
        return await (actual.stat as (...a: unknown[]) => Promise<fs.Stats>)(p, ...rest)
      } finally {
        control.active--
      }
    }),
  }
})

import { FS_READDIR_STAT_CONCURRENCY, registerFsHandlers } from '../handlers/fs'
import type { HandlerContext, HandlerModuleDisposer, SharedHandler } from '../handlers/types'
import { createPathAllowlist } from '../path-guard'
import { normalizePathsInResult, translateInvokeArgs } from '../remote/path-aware-channels'
import { WslPathTranslator } from '../remote/path-translator'

let root: string
let outside: string
const disposers: HandlerModuleDisposer[] = []
const local: HandlerContext = { windowId: 'w1' }

function mount() {
  const guard = createPathAllowlist()
  guard.rebuild([root])
  const handlers = new Map<string, SharedHandler>()
  disposers.push(registerFsHandlers((channel, handler) => { handlers.set(channel, handler) }, { emit: () => {}, pathGuard: guard }))
  return (...args: unknown[]) => Promise.resolve(handlers.get('fs:readdir')!(local, ...args)) as Promise<Array<Record<string, unknown>>>
}

beforeAll(() => {
  root = fs.realpathSync.native(fs.mkdtempSync(path.join(os.tmpdir(), 'bat-t1186-root-')))
  outside = fs.realpathSync.native(fs.mkdtempSync(path.join(os.tmpdir(), 'bat-t1186-out-')))
  fs.writeFileSync(path.join(root, 'T0001-a.md'), 'hello world\n')
  fs.writeFileSync(path.join(root, 'T0002-b.md'), 'x'.repeat(40))
  fs.mkdirSync(path.join(root, '_archive'))
  fs.mkdirSync(path.join(root, 'many'))
  for (let i = 0; i < 60; i++) fs.writeFileSync(path.join(root, 'many', `T${String(i).padStart(4, '0')}.md`), 'y'.repeat(i))
  fs.writeFileSync(path.join(outside, 'secret.md'), 'no')
})

afterEach(() => {
  while (disposers.length) disposers.pop()!()
  control.failing.clear()
  control.peak = 0
})

afterAll(() => {
  fs.rmSync(root, { recursive: true, force: true })
  fs.rmSync(outside, { recursive: true, force: true })
})

describe('fs:readdir { withStats } (T1186)', () => {
  it('without options answers exactly as before (no stats keys)', async () => {
    const readdir = mount()
    const entries = await readdir(root)
    expect(entries.map(e => e.name)).toEqual(['_archive', 'many', 'T0001-a.md', 'T0002-b.md'])
    for (const e of entries) expect(Object.keys(e).sort()).toEqual(['isDirectory', 'name', 'path'])
    expect(entries.find(e => e.name === 'T0001-a.md')).toEqual({
      name: 'T0001-a.md', path: path.join(root, 'T0001-a.md'), isDirectory: false,
    })
  })

  it('ignores other option values (withStats must be true)', async () => {
    const readdir = mount()
    for (const options of [{}, { withStats: 1 }, { withStats: 'true' }, null, 'withStats', []]) {
      const entries = await readdir(root, options)
      for (const e of entries) expect('mtimeMs' in e || 'size' in e).toBe(false)
    }
  })

  it('adds mtimeMs / size to files, never to directories', async () => {
    const readdir = mount()
    const entries = await readdir(root, { withStats: true })
    const a = entries.find(e => e.name === 'T0001-a.md')!
    const b = entries.find(e => e.name === 'T0002-b.md')!
    expect(a.size).toBe(12)
    expect(b.size).toBe(40)
    expect(a.mtimeMs).toBe(fs.statSync(path.join(root, 'T0001-a.md')).mtimeMs)
    const dir = entries.find(e => e.name === '_archive')!
    expect(dir.isDirectory).toBe(true)
    expect('mtimeMs' in dir || 'size' in dir).toBe(false)
    // same names, paths and order as without the option
    expect(entries.map(e => [e.name, e.path, e.isDirectory])).toEqual((await readdir(root)).map(e => [e.name, e.path, e.isDirectory]))
  })

  it('a file whose stat fails keeps its entry without stats; the others still get theirs', async () => {
    const readdir = mount()
    control.failing.add(path.join(root, 'T0001-a.md'))
    const entries = await readdir(root, { withStats: true })
    const a = entries.find(e => e.name === 'T0001-a.md')!
    expect(a).toEqual({ name: 'T0001-a.md', path: path.join(root, 'T0001-a.md'), isDirectory: false })
    expect(entries.find(e => e.name === 'T0002-b.md')!.size).toBe(40)
  })

  it('a directory that cannot be read, or outside the guard, answers [] (as before)', async () => {
    const readdir = mount()
    expect(await readdir(path.join(root, 'missing'), { withStats: true })).toEqual([])
    expect(await readdir(outside, { withStats: true })).toEqual([])
    expect(await readdir(outside)).toEqual([])
  })

  it(`stats at most ${FS_READDIR_STAT_CONCURRENCY} files at the same time`, async () => {
    const readdir = mount()
    const entries = await readdir(path.join(root, 'many'), { withStats: true })
    expect(entries).toHaveLength(60)
    expect(entries.every(e => typeof e.mtimeMs === 'number' && typeof e.size === 'number')).toBe(true)
    expect(control.peak).toBeGreaterThan(1)
    expect(control.peak).toBeLessThanOrEqual(FS_READDIR_STAT_CONCURRENCY)
  })

  it('a proxied request keeps the options; the answer keeps the stats (only paths are translated)', () => {
    const translator = new WslPathTranslator('Ubuntu')
    expect(translateInvokeArgs('fs:readdir', ['C:\\ws\\_ct-workorders', { withStats: true }], translator))
      .toEqual(['/mnt/c/ws/_ct-workorders', { withStats: true }])
    expect(translateInvokeArgs('fs:readdir', ['C:\\ws\\_ct-workorders'], translator)).toEqual(['/mnt/c/ws/_ct-workorders'])
    expect(normalizePathsInResult(
      'fs:readdir',
      [{ name: 'T0001.md', path: '/mnt/c/ws/_ct-workorders/T0001.md', isDirectory: false, mtimeMs: 12345, size: 64 }],
      translator,
    )).toEqual([
      { name: 'T0001.md', path: 'C:\\ws\\_ct-workorders\\T0001.md', isDirectory: false, mtimeMs: 12345, size: 64 },
    ])
  })
})

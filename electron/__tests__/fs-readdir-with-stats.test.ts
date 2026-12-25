import * as fs from 'node:fs'
import * as os from 'node:os'
import * as path from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { registerFsHandlers } from '../handlers/fs'
import type { HandlerContext, HostPathGuard } from '../handlers/types'
import { normalizePathsInResult, translateInvokeArgs } from '../remote/path-aware-channels'
import { WslPathTranslator } from '../remote/path-translator'

const local: HandlerContext = { windowId: 'local' }

describe('fs:readdir with { withStats: true }', () => {
  let tmpDir: string
  let dispose: (() => void) | null = null
  const handlers = new Map<string, (ctx: HandlerContext, ...args: unknown[]) => unknown>()

  beforeEach(() => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'bat-readdir-stats-'))
    fs.writeFileSync(path.join(tmpDir, 'T0001-a.md'), 'hello world\n', 'utf8')
    fs.mkdirSync(path.join(tmpDir, '_archive'))
    handlers.clear()
    const pathGuard: HostPathGuard = {
      isPathAllowed: (p: string) => path.resolve(p).startsWith(path.resolve(tmpDir)),
    }
    dispose = registerFsHandlers(
      (channel, handler) => { handlers.set(channel, handler) },
      { emit: () => {}, pathGuard },
    )
  })

  afterEach(() => {
    dispose?.()
    dispose = null
    fs.rmSync(tmpDir, { recursive: true, force: true })
  })

  const call = (channel: string, ...args: unknown[]) =>
    Promise.resolve(handlers.get(channel)!(local, ...args))

  it('without options returns the exact original entry shape (no mtimeMs/size)', async () => {
    const entries = await call('fs:readdir', tmpDir) as Array<Record<string, unknown>>
    const file = entries.find(e => e.name === 'T0001-a.md')!
    expect(file).toEqual({
      name: 'T0001-a.md',
      path: path.join(tmpDir, 'T0001-a.md'),
      isDirectory: false,
    })
    expect('mtimeMs' in file).toBe(false)
    expect('size' in file).toBe(false)
  })

  it('with { withStats: true } populates mtimeMs and size for files (and omits them for directories)', async () => {
    const entries = await call('fs:readdir', tmpDir, { withStats: true }) as Array<Record<string, unknown>>
    const file = entries.find(e => e.name === 'T0001-a.md')!
    const dir = entries.find(e => e.name === '_archive')!
    expect(typeof file.mtimeMs).toBe('number')
    expect(file.size).toBe(12)
    expect(dir.isDirectory).toBe(true)
    expect('mtimeMs' in dir).toBe(false)
  })

  it('preserves options and mtimeMs/size across remote path translation', () => {
    const translator = new WslPathTranslator('Ubuntu')
    const args = translateInvokeArgs('fs:readdir', ['C:\\ws\\_ct-workorders', { withStats: true }], translator)
    expect(args).toEqual(['/mnt/c/ws/_ct-workorders', { withStats: true }])
    const translated = normalizePathsInResult(
      'fs:readdir',
      [{ name: 'T0001.md', path: '/mnt/c/ws/_ct-workorders/T0001.md', isDirectory: false, mtimeMs: 12345, size: 64 }],
      translator,
    )
    expect(translated).toEqual([
      { name: 'T0001.md', path: 'C:\\ws\\_ct-workorders\\T0001.md', isDirectory: false, mtimeMs: 12345, size: 64 },
    ])
  })
})

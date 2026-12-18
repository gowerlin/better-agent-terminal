// @vitest-environment node
/**
 * PLAN-077 W1 / T1139 (U-225: A, D943): `fs:readFile(path, { maxBytes })`.
 *
 * - `clampFileReadLimit`: 512 KiB … 8 MiB, never throws
 * - the handler without options answers exactly as before (512 KiB, `{ error, size }`, no `limit`)
 * - with options: the clamped limit, and `limit` on a too-large answer
 * - the proxied request keeps the options (path translation touches only the path)
 * - headless bat-server (wire level, T0388 harness): same answers through a real wss client
 *
 * Temp directories only — never the user's files.
 */
import * as fs from 'fs'
import * as os from 'os'
import * as path from 'path'
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest'
import {
  CT_FILE_READ_LIMIT_BYTES,
  DEFAULT_FILE_READ_LIMIT_BYTES,
  MAX_FILE_READ_LIMIT_BYTES,
  clampFileReadLimit,
} from '../../src/lib/file-read-limit'
import { registerFsHandlers } from '../handlers/fs'
import type { HandlerContext, HandlerModuleDisposer, SharedHandler } from '../handlers/types'
import { createPathAllowlist } from '../path-guard'
import { PATH_ARG_SCHEMA, translateInvokeArgs } from '../remote/path-aware-channels'
import { WslPathTranslator } from '../remote/path-translator'
import { startHeadlessHarness, type HeadlessHarness } from '../remote/__tests__/helpers/headless-harness'

const KIB = 1024
const MIB = 1024 * KIB

let root: string
let outside: string
const files = {
  small: '',
  /** over 512 KiB, under 4 MiB: a CT file the Files tab cannot open */
  mid: '',
  /** over 4 MiB, under 8 MiB */
  big: '',
}
const disposers: HandlerModuleDisposer[] = []
const local: HandlerContext = { windowId: 'w1' }

function mount() {
  const guard = createPathAllowlist()
  guard.rebuild([root])
  const handlers = new Map<string, SharedHandler>()
  disposers.push(registerFsHandlers((channel, handler) => { handlers.set(channel, handler) }, { emit: () => {}, pathGuard: guard }))
  return (...args: unknown[]) => Promise.resolve(handlers.get('fs:readFile')!(local, ...args))
}

beforeAll(() => {
  root = fs.realpathSync.native(fs.mkdtempSync(path.join(os.tmpdir(), 'bat-t1139-root-')))
  outside = fs.realpathSync.native(fs.mkdtempSync(path.join(os.tmpdir(), 'bat-t1139-out-')))
  files.small = path.join(root, 'small.md')
  files.mid = path.join(root, '_decision-log.md')
  files.big = path.join(root, 'big.md')
  fs.writeFileSync(files.small, '# small\n')
  fs.writeFileSync(files.mid, 'x'.repeat(600 * KIB))
  fs.writeFileSync(files.big, 'y'.repeat(5 * MIB))
  fs.writeFileSync(path.join(outside, 'secret.md'), 'nope\n')
})

afterEach(() => {
  for (const dispose of disposers.splice(0)) dispose()
})

afterAll(() => {
  fs.rmSync(root, { recursive: true, force: true, maxRetries: 3 })
  fs.rmSync(outside, { recursive: true, force: true, maxRetries: 3 })
})

describe('clampFileReadLimit', () => {
  it('constants: 512 KiB default, 8 MiB max, CT 4 MiB', () => {
    expect(DEFAULT_FILE_READ_LIMIT_BYTES).toBe(524288)
    expect(MAX_FILE_READ_LIMIT_BYTES).toBe(8388608)
    expect(CT_FILE_READ_LIMIT_BYTES).toBe(4194304)
  })

  it('clamps into 512 KiB … 8 MiB and never throws', () => {
    expect(clampFileReadLimit({ maxBytes: CT_FILE_READ_LIMIT_BYTES })).toBe(CT_FILE_READ_LIMIT_BYTES)
    expect(clampFileReadLimit({ maxBytes: 600 * KIB + 0.9 })).toBe(600 * KIB)
    expect(clampFileReadLimit({ maxBytes: 1 })).toBe(DEFAULT_FILE_READ_LIMIT_BYTES)
    expect(clampFileReadLimit({ maxBytes: -5 })).toBe(DEFAULT_FILE_READ_LIMIT_BYTES)
    expect(clampFileReadLimit({ maxBytes: -Infinity })).toBe(DEFAULT_FILE_READ_LIMIT_BYTES)
    expect(clampFileReadLimit({ maxBytes: 1e12 })).toBe(MAX_FILE_READ_LIMIT_BYTES)
    expect(clampFileReadLimit({ maxBytes: Infinity })).toBe(MAX_FILE_READ_LIMIT_BYTES)
    for (const odd of [undefined, null, 5, 'x', [], {}, { maxBytes: NaN }, { maxBytes: '4194304' }, { maxBytes: null }]) {
      expect(clampFileReadLimit(odd), JSON.stringify(odd)).toBe(DEFAULT_FILE_READ_LIMIT_BYTES)
    }
  })
})

describe('fs:readFile without options: exactly as before T1139', () => {
  it('512 KiB, `{ error: "File too large", size }` (no `limit`), content below it', async () => {
    const read = mount()
    expect(await read(files.small)).toEqual({ content: '# small\n' })
    expect(await read(files.mid)).toEqual({ error: 'File too large', size: 600 * KIB })
    expect(await read(files.big)).toEqual({ error: 'File too large', size: 5 * MIB })
    // null (e.g. a serialized undefined) is no options too
    expect(await read(files.mid, null)).toEqual({ error: 'File too large', size: 600 * KIB })
    expect(await read(path.join(outside, 'secret.md'))).toEqual({ error: 'Path access denied' })
    expect(await read(path.join(root, 'missing.md'))).toEqual({ error: 'Failed to read file' })
  })
})

describe('fs:readFile with { maxBytes }', () => {
  it('the CT limit reads a file over 512 KiB; the same file without options stays too large', async () => {
    const read = mount()
    const ct = await read(files.mid, { maxBytes: CT_FILE_READ_LIMIT_BYTES }) as { content?: string }
    expect(ct.content?.length).toBe(600 * KIB)
    expect(await read(files.mid)).toEqual({ error: 'File too large', size: 600 * KIB })
    expect(await read(files.big, { maxBytes: CT_FILE_READ_LIMIT_BYTES })).toEqual({ error: 'File too large', size: 5 * MIB, limit: CT_FILE_READ_LIMIT_BYTES })
  })

  it('clamps on the host; a too-large answer carries the applied limit', async () => {
    const read = mount()
    for (const odd of [{ maxBytes: 1 }, { maxBytes: -1 }, { maxBytes: 'big' }, {}, 'x', 7]) {
      expect(await read(files.mid, odd), JSON.stringify(odd)).toEqual({ error: 'File too large', size: 600 * KIB, limit: DEFAULT_FILE_READ_LIMIT_BYTES })
    }
    const max = await read(files.big, { maxBytes: 1e12 }) as { content?: string }
    expect(max.content?.length).toBe(5 * MIB)
  })

  it('denial and read failures are unchanged with options', async () => {
    const read = mount()
    expect(await read(path.join(outside, 'secret.md'), { maxBytes: CT_FILE_READ_LIMIT_BYTES })).toEqual({ error: 'Path access denied' })
    expect(await read(path.join(root, 'missing.md'), { maxBytes: CT_FILE_READ_LIMIT_BYTES })).toEqual({ error: 'Failed to read file' })
  })
})

describe('proxied fs:readFile keeps the options', () => {
  it('path translation rewrites only the path (first-string schema)', () => {
    expect(PATH_ARG_SCHEMA['fs:readFile']).toBe('first-string')
    const args = translateInvokeArgs('fs:readFile', ['C:\\ws\\_ct-workorders\\_decision-log.md', { maxBytes: CT_FILE_READ_LIMIT_BYTES }], new WslPathTranslator('Ubuntu'))
    expect(args).toEqual(['/mnt/c/ws/_ct-workorders/_decision-log.md', { maxBytes: CT_FILE_READ_LIMIT_BYTES }])
    expect(translateInvokeArgs('fs:readFile', ['C:\\ws\\a.md'], new WslPathTranslator('Ubuntu'))).toEqual(['/mnt/c/ws/a.md'])
  })
})

describe('headless bat-server (wire level)', () => {
  let harness: HeadlessHarness | undefined

  afterAll(async () => {
    await harness?.dispose()
  })

  it('the same answers through a real wss client', async () => {
    harness = await startHeadlessHarness({ timeoutMs: 15_000 })
    expect(await harness.invoke('workspace:sync-roots', [root])).toMatchObject({ ok: true, roots: [root] })
    expect(await harness.invoke('fs:readFile', files.mid)).toEqual({ error: 'File too large', size: 600 * KIB })
    const ct = await harness.invoke('fs:readFile', files.mid, { maxBytes: CT_FILE_READ_LIMIT_BYTES }) as { content?: string }
    expect(ct.content?.length).toBe(600 * KIB)
    expect(await harness.invoke('fs:readFile', files.big, { maxBytes: CT_FILE_READ_LIMIT_BYTES })).toEqual({ error: 'File too large', size: 5 * MIB, limit: CT_FILE_READ_LIMIT_BYTES })
  }, 60_000)
})

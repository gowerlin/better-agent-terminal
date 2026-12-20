// @vitest-environment node
/**
 * PLAN-078 W1 / T1148: electron/api-credit-key.ts — the API credit key, encrypted with safeStorage.
 *  - set / status / apiCreditEnv / clear round trip (fake safeStorage through secrets.ts' real strategy)
 *  - plaintext refused: secrets' PlaintextStrategy, Linux `basic_text`, a plaintext record on disk
 *  - decrypt failure → not configured, apiCreditEnv null, one log line
 *  - 🔴 no return value, log line or error carries the key or any 8-char fragment of it
 *  - testKey: ok / http <code> / network-error (mocked fetch; no real request), timeout
 *  - source guards: the api-credit:* channels are local ipcMain.handle only (not registered, proxied or a
 *    helper channel); no sync safeStorage API; no electron import; W2 (T1153): apiCreditEnv() has one caller,
 *    main.ts' PtyManager `creditEnv` dep (an API credit terminal tab's spawn env, electron/__tests__/api-credit-pty.test.ts);
 *    W5 (T1157): + main.ts' ClaudeAgentManager `creditEnv` dep (an API credit panel's query, electron/__tests__/api-credit-panel.test.ts)
 * 🔴 The fake key is built at run time; no file holds a complete key-shaped literal.
 */
import * as crypto from 'crypto'
import * as fs from 'fs'
import * as path from 'path'
import { beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('../logger', () => ({
  logger: { error: vi.fn(), warn: vi.fn(), info: vi.fn(), log: vi.fn(), debug: vi.fn() },
}))

import {
  API_CREDIT_ANTHROPIC_VERSION,
  API_CREDIT_TEST_URL,
  ApiCreditKeyStore,
  checkApiCreditKeyFormat,
  type ApiCreditFetchResponse,
  type ApiCreditKeyDeps,
} from '../api-credit-key'
import { createElectronSafeStorageStrategy, PlaintextStrategy, type SecretStrategy } from '../remote/secrets'
import { PROXIED_CHANNELS } from '../remote/protocol'
import { HELPER_CHANNEL_ROLES } from '../remote/helper-capability'

const ELECTRON_DIR = path.resolve(__dirname, '..')
const FILE = '/fake-user-data/api-credit-key.json'

/** A fresh fake key per test run: prefix + random url-safe text, joined at run time. */
function fakeKey(): string {
  return ['sk', 'ant', 'api03', crypto.randomBytes(36).toString('base64url')].join('-')
}

/** Every 8-char window of the key (prefix, middle, suffix). */
function fragments(key: string, n = 8): string[] {
  const out: string[] = []
  for (let i = 0; i + n <= key.length; i++) out.push(key.slice(i, i + n))
  return out
}
function leaks(haystack: string, key: string): string[] {
  return fragments(key).filter(f => haystack.includes(f))
}

const XOR = 0x5a
function fakeSafeStorage(opts: { available?: boolean; decryptThrows?: boolean } = {}) {
  return {
    isAsyncEncryptionAvailable: async () => opts.available ?? true,
    encryptStringAsync: async (plain: string) => Buffer.from(Buffer.from(plain, 'utf8').map(b => b ^ XOR)),
    decryptStringAsync: async (value: Buffer) => {
      if (opts.decryptThrows) throw new Error('Error while decrypting the ciphertext provided to safeStorage.decryptString.')
      return { result: Buffer.from(value.map(b => b ^ XOR)).toString('utf8'), shouldReEncrypt: false }
    },
    // the sync API must never be used (T0785)
    isEncryptionAvailable: () => { throw new Error('sync API') },
    encryptString: () => { throw new Error('sync API') },
    decryptString: () => { throw new Error('sync API') },
  }
}

interface Harness {
  store: ApiCreditKeyStore
  files: Map<string, string>
  logs: string[]
  deps: ApiCreditKeyDeps
}

function harness(over: Partial<ApiCreditKeyDeps> & { strategy?: SecretStrategy; files?: Map<string, string> } = {}): Harness {
  const files = over.files ?? new Map<string, string>()
  const logs: string[] = []
  const strategy = over.strategy ?? createElectronSafeStorageStrategy(fakeSafeStorage())
  const deps: ApiCreditKeyDeps = {
    filePath: () => FILE,
    readFile: p => {
      const v = files.get(p)
      if (v === undefined) throw Object.assign(new Error(`ENOENT: no such file ${p}`), { code: 'ENOENT' })
      return v
    },
    writeFile: (p, data) => { files.set(p, data) },
    unlink: p => {
      if (!files.delete(p)) throw Object.assign(new Error(`ENOENT: ${p}`), { code: 'ENOENT' })
    },
    log: msg => { logs.push(msg) },
    getStrategy: async () => strategy,
    storageBackend: () => null,
    ...over,
  }
  return { store: new ApiCreditKeyStore(deps), files, logs, deps }
}

describe('checkApiCreditKeyFormat', () => {
  it('trims; refuses empty / non-string / multi-line / bad length / spaces or non-ASCII', () => {
    const key = fakeKey()
    expect(checkApiCreditKeyFormat(`  ${key}\n`)).toEqual({ ok: true, key })
    expect(checkApiCreditKeyFormat('')).toEqual({ ok: false, error: 'empty' })
    expect(checkApiCreditKeyFormat('   ')).toEqual({ ok: false, error: 'empty' })
    expect(checkApiCreditKeyFormat(undefined)).toEqual({ ok: false, error: 'empty' })
    expect(checkApiCreditKeyFormat(42)).toEqual({ ok: false, error: 'empty' })
    expect(checkApiCreditKeyFormat(`${key}\n${key}`)).toEqual({ ok: false, error: 'multiline' })
    expect(checkApiCreditKeyFormat('short')).toEqual({ ok: false, error: 'bad-length' })
    expect(checkApiCreditKeyFormat('x'.repeat(513))).toEqual({ ok: false, error: 'bad-length' })
    expect(checkApiCreditKeyFormat(`${key} more`)).toEqual({ ok: false, error: 'bad-chars' })
    expect(checkApiCreditKeyFormat(`${key}é`)).toEqual({ ok: false, error: 'bad-chars' })
  })
})

describe('ApiCreditKeyStore', () => {
  let key: string
  beforeEach(() => { key = fakeKey() })

  it('set → encrypted file, configured; a fresh store decrypts it; clear → gone', async () => {
    const h = harness()
    expect(await h.store.status()).toEqual({ configured: false })
    expect(await h.store.apiCreditEnv()).toBeNull()

    expect(await h.store.setKey(`  ${key}  `)).toEqual({ ok: true })
    const record = JSON.parse(h.files.get(FILE)!)
    expect(record).toEqual({ v: 1, encrypted: true, data: expect.any(String) })
    expect(leaks(h.files.get(FILE)!, key)).toEqual([])
    expect(await h.store.status()).toEqual({ configured: true })

    const fresh = harness({ files: h.files })
    expect(await fresh.store.status()).toEqual({ configured: true })
    expect(await fresh.store.apiCreditEnv()).toEqual({ ANTHROPIC_API_KEY: key })

    expect(await fresh.store.clearKey()).toEqual({ ok: true })
    expect(h.files.has(FILE)).toBe(false)
    expect(await fresh.store.status()).toEqual({ configured: false })
    expect(await fresh.store.apiCreditEnv()).toBeNull()
    expect(h.logs).toEqual(['[api-credit] configured'])
    expect(fresh.logs).toEqual(['[api-credit] cleared'])
  })

  it('apiCreditEnv: exactly { ANTHROPIC_API_KEY } or null', async () => {
    const h = harness()
    expect(await h.store.apiCreditEnv()).toBeNull()
    await h.store.setKey(key)
    const env = await h.store.apiCreditEnv()
    expect(env).not.toBeNull()
    expect(Object.keys(env!)).toEqual(['ANTHROPIC_API_KEY'])
    expect(env!.ANTHROPIC_API_KEY).toBe(key)
  })

  it('clearing when nothing is stored is ok; a failing delete is reported by code', async () => {
    expect(await harness().store.clearKey()).toEqual({ ok: true })
    const h = harness({ unlink: () => { throw Object.assign(new Error('EPERM: operation not permitted'), { code: 'EPERM' }) } })
    expect(await h.store.clearKey()).toEqual({ ok: false, error: 'delete-failed' })
    expect(h.logs).toEqual(['[api-credit] clear failed: EPERM'])
  })

  it('refuses plaintext: secrets falls back to PlaintextStrategy → nothing written', async () => {
    const h = harness({ strategy: new PlaintextStrategy(false) })
    expect(await h.store.status()).toEqual({ configured: false, reason: 'plaintext-refused' })
    expect(await h.store.setKey(key)).toEqual({ ok: false, error: 'plaintext-refused' })
    expect(h.files.size).toBe(0)
    expect(h.logs).toEqual(['[api-credit] refused plaintext'])
    expect(await h.store.apiCreditEnv()).toBeNull()
  })

  it('refuses plaintext: Linux basic_text backend (no keyring) even though safeStorage "encrypts"', async () => {
    const h = harness({ storageBackend: () => 'basic_text' })
    expect(await h.store.status()).toEqual({ configured: false, reason: 'plaintext-refused' })
    expect(await h.store.setKey(key)).toEqual({ ok: false, error: 'plaintext-refused' })
    expect(h.files.size).toBe(0)
  })

  it('safeStorage not available → unavailable, nothing written', async () => {
    const h = harness({ strategy: createElectronSafeStorageStrategy(fakeSafeStorage({ available: false })) })
    expect(await h.store.status()).toEqual({ configured: false, reason: 'unavailable' })
    expect(await h.store.setKey(key)).toEqual({ ok: false, error: 'unavailable' })
    expect(h.files.size).toBe(0)
  })

  it('a plaintext record found on disk is never used', async () => {
    const files = new Map([[FILE, JSON.stringify({ v: 1, encrypted: false, data: key })]])
    const h = harness({ files })
    expect(await h.store.apiCreditEnv()).toBeNull()
    expect(await h.store.status()).toEqual({ configured: false, reason: 'plaintext-refused' })
    expect(h.logs).toEqual(['[api-credit] refused plaintext (stored record is not encrypted)'])
  })

  it('decrypt failure → not configured, apiCreditEnv null, one log line; clear still works', async () => {
    const writer = harness()
    await writer.store.setKey(key)
    const h = harness({ files: writer.files, strategy: createElectronSafeStorageStrategy(fakeSafeStorage({ decryptThrows: true })) })
    expect(await h.store.apiCreditEnv()).toBeNull()
    expect(await h.store.status()).toEqual({ configured: false, reason: 'decrypt-failed' })
    expect(h.logs).toEqual(['[api-credit] decrypt-failed'])
    expect(await h.store.clearKey()).toEqual({ ok: true })
    expect(await h.store.status()).toEqual({ configured: false })
  })

  it('an unreadable file → decrypt-failed', async () => {
    const h = harness({ files: new Map([[FILE, '{not json']]) })
    expect(await h.store.status()).toEqual({ configured: false, reason: 'decrypt-failed' })
    expect(await h.store.apiCreditEnv()).toBeNull()
  })

  it('format errors are refused before any encryption; a failing write → write-failed (code only)', async () => {
    const h = harness()
    expect(await h.store.setKey('')).toEqual({ ok: false, error: 'empty' })
    expect(await h.store.setKey(`${key}\r\n${key}`)).toEqual({ ok: false, error: 'multiline' })
    expect(h.files.size).toBe(0)
    const w = harness({ writeFile: () => { throw Object.assign(new Error(`EACCES: permission denied, open '${FILE}'`), { code: 'EACCES' }) } })
    expect(await w.store.setKey(key)).toEqual({ ok: false, error: 'write-failed' })
    expect(w.logs).toEqual(['[api-credit] set failed: write EACCES'])
    expect(await w.store.status()).toEqual({ configured: false })
  })

  it('🔴 no answer, log line or ciphertext carries the key or any 8-char fragment of it', async () => {
    const results: unknown[] = []
    const fetchCalls: string[] = []
    const fetchOk = async (url: string) => { fetchCalls.push(url); return { ok: false, status: 401, body: null } }
    const h = harness({ fetch: fetchOk })
    results.push(await h.store.setKey(`${key}\n${key}`))
    results.push(await h.store.setKey(`${key} x`))
    results.push(await h.store.setKey(key))
    results.push(await h.store.status())
    results.push(await h.store.testKey())
    results.push(await h.store.clearKey())
    results.push(await h.store.status())
    const plain = harness({ strategy: new PlaintextStrategy(false) })
    results.push(await plain.store.setKey(key))
    const broken = harness({ files: new Map([[FILE, h.files.get(FILE) ?? '']]), strategy: createElectronSafeStorageStrategy(fakeSafeStorage({ decryptThrows: true })) })
    results.push(await broken.store.status())
    const all = JSON.stringify(results) + '\n' + [...h.logs, ...plain.logs, ...broken.logs].join('\n') + '\n' + fetchCalls.join('\n')
    expect(leaks(all, key)).toEqual([])
    expect(all).not.toContain(String(key.length))
  })

  describe('testKey (mocked network)', () => {
    async function configured(fetchImpl: ApiCreditKeyDeps['fetch'], extra: Partial<ApiCreditKeyDeps> = {}) {
      const h = harness({ fetch: fetchImpl, ...extra })
      await h.store.setKey(key)
      h.logs.length = 0
      return h
    }

    it('ok: one GET /v1/models with x-api-key + anthropic-version; the body is cancelled, never read', async () => {
      const cancel = vi.fn()
      const fetchMock = vi.fn(async (): Promise<ApiCreditFetchResponse> => ({ ok: true, status: 200, body: { cancel } }))
      const h = await configured(fetchMock)
      expect(await h.store.testKey()).toEqual({ result: 'ok' })
      expect(fetchMock).toHaveBeenCalledTimes(1)
      const [url, init] = fetchMock.mock.calls[0] as unknown as [string, { method: string; headers: Record<string, string>; signal: AbortSignal }]
      expect(url).toBe(API_CREDIT_TEST_URL)
      expect(init.method).toBe('GET')
      expect(init.headers).toEqual({ 'x-api-key': key, 'anthropic-version': API_CREDIT_ANTHROPIC_VERSION })
      expect(init.signal).toBeInstanceOf(AbortSignal)
      expect(cancel).toHaveBeenCalledTimes(1)
      expect(h.logs).toEqual(['[api-credit] test ok'])
    })

    it('http <code>', async () => {
      const h = await configured(async () => ({ ok: false, status: 401, body: null }))
      expect(await h.store.testKey()).toEqual({ result: 'http', status: 401 })
      expect(h.logs).toEqual(['[api-credit] test http 401'])
    })

    it('network error (a throw, with the key in its message) → network-error, nothing echoed', async () => {
      const h = await configured(async () => { throw new Error(`fetch failed for ${key}`) })
      expect(await h.store.testKey()).toEqual({ result: 'network-error' })
      expect(h.logs).toEqual(['[api-credit] test network-error'])
    })

    it('timeout aborts the request → network-error', async () => {
      const h = await configured(
        (_url, init) => new Promise((_resolve, reject) => {
          init.signal.addEventListener('abort', () => reject(new Error('aborted')))
        }),
        { timeoutMs: 20 },
      )
      expect(await h.store.testKey()).toEqual({ result: 'network-error' })
    })

    it('no key → not-configured, no request', async () => {
      const fetchMock = vi.fn()
      const h = harness({ fetch: fetchMock })
      expect(await h.store.testKey()).toEqual({ result: 'not-configured' })
      expect(fetchMock).not.toHaveBeenCalled()
    })
  })
})

describe('source guards', () => {
  const read = (rel: string) => fs.readFileSync(path.join(ELECTRON_DIR, rel), 'utf8')
  const CHANNELS = ['api-credit:status', 'api-credit:set', 'api-credit:clear', 'api-credit:test']

  function sourceFiles(dir: string): string[] {
    const out: string[] = []
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name)
      if (entry.isDirectory()) {
        if (entry.name === '__tests__' || entry.name === 'node_modules') continue
        out.push(...sourceFiles(full))
      } else if (entry.name.endsWith('.ts') && !entry.name.endsWith('.d.ts')) {
        out.push(full)
      }
    }
    return out
  }

  it('the api-credit:* channels are local only: main.ts ipcMain.handle, not registered, proxied or a helper channel', () => {
    const main = read('main.ts')
    for (const channel of CHANNELS) {
      expect(main.match(new RegExp(`ipcMain\\.handle\\(\\s*'${channel}'`, 'g')), channel).toHaveLength(1)
      expect(PROXIED_CHANNELS.has(channel), channel).toBe(false)
      expect(Object.prototype.hasOwnProperty.call(HELPER_CHANNEL_ROLES, channel), channel).toBe(false)
    }
    expect([...PROXIED_CHANNELS].filter(c => c.startsWith('api-credit:'))).toEqual([])
    expect(Object.keys(HELPER_CHANNEL_ROLES).filter(c => c.startsWith('api-credit:'))).toEqual([])
    for (const file of sourceFiles(ELECTRON_DIR)) {
      const text = fs.readFileSync(file, 'utf8')
      expect(text, path.relative(ELECTRON_DIR, file)).not.toMatch(/registerHandler(<[^>]*>)?\(\s*['"`]api-credit:/)
      if (!file.endsWith('main.ts')) {
        expect(text, path.relative(ELECTRON_DIR, file)).not.toMatch(/ipcMain\.handle\(\s*['"`]api-credit:/)
      }
    }
    const preload = read('preload.ts')
    const invoked = [...preload.matchAll(/ipcRenderer\.invoke\(\s*'(api-credit:[^']+)'/g)].map(m => m[1]).sort()
    expect(invoked).toEqual([...CHANNELS].sort())
  })

  it('the module: no electron import, no sync safeStorage API, no userData at import time', () => {
    const src = read('api-credit-key.ts')
    expect(src).not.toMatch(/from 'electron'|require\('electron'\)/)
    expect(src).not.toMatch(/\b(isEncryptionAvailable|encryptString|decryptString)\(/)
    expect(src).not.toMatch(/getPath\(/)
  })

  it('W2 (T1153) / W5 (T1157): apiCreditEnv() has exactly two callers — the PtyManager and ClaudeAgentManager `creditEnv` deps in main.ts', () => {
    const users = sourceFiles(ELECTRON_DIR)
      .filter(f => !f.endsWith('api-credit-key.ts'))
      .filter(f => /apiCreditEnv/.test(fs.readFileSync(f, 'utf8')))
      .map(f => path.relative(ELECTRON_DIR, f))
    expect(users).toEqual(['main.ts'])
    const main = read('main.ts')
    expect(main.match(/apiCreditEnv\(/g)).toHaveLength(2)
    expect(main.match(/creditEnv: \(\) => apiCreditKeyStore\.apiCreditEnv\(\),/g)).toHaveLength(2)
    // W2: inside createElectronPtyDeps; W5: inside createElectronClaudeDeps
    const ptyDeps = main.slice(main.indexOf('function createElectronPtyDeps('), main.indexOf('function createElectronPtyDeps(') + 1500)
    expect(ptyDeps).toContain('creditEnv: () => apiCreditKeyStore.apiCreditEnv(),')
    const claudeDeps = main.slice(main.indexOf('function createElectronClaudeDeps('), main.indexOf('function createElectronClaudeDeps(') + 800)
    expect(claudeDeps).toContain('creditEnv: () => apiCreditKeyStore.apiCreditEnv(),')
    // the renderer side never reaches it (no preload method returns the key)
    expect(read('preload.ts')).not.toMatch(/apiCreditEnv/)
  })
})

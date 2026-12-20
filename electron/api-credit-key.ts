/**
 * PLAN-078 W1 / T1148: the API credit key (an Anthropic API key the user pastes in Settings), kept
 * encrypted with safeStorage in `<userData>/api-credit-key.json`. Only main ever holds the key:
 *   - the renderer sends it once (`api-credit:set`) and never gets it back; `status()` / `setKey()` /
 *     `clearKey()` / `testKey()` answer with codes only;
 *   - `apiCreditEnv()` is for main only (W2 injects it into one "API mode" tab / panel at spawn time).
 *
 * 🔴 Encryption only through `electron/remote/secrets.ts`'s async safeStorage strategy (T0785). When the
 * only storage would be plaintext (secrets' `PlaintextStrategy`, or Linux's `basic_text` backend: no
 * keyring) the key is refused, never written in clear. A plaintext record found on disk is never used.
 * 🔴 The key, or any part of it (length, prefix, suffix), never goes into a return value, an event, an
 * error, a log line or settings.json. Logs carry state codes only:
 * `configured` / `cleared` / `test ok|http <code>|network-error` / `refused plaintext` / reason codes.
 * 🔴 No `electron` import and no userData at import time: the file path is a getter (main wires it).
 * Errors are answers, never throws (an IPC throw would reach the renderer as text).
 */
import { getSecretStrategy, type SecretStrategy } from './remote/secrets'

export const API_CREDIT_KEY_FILE = 'api-credit-key.json'
/** `GET /v1/models`: free, needs only a valid key. */
export const API_CREDIT_TEST_URL = 'https://api.anthropic.com/v1/models'
export const API_CREDIT_TEST_TIMEOUT_MS = 10_000
export const API_CREDIT_ANTHROPIC_VERSION = '2023-06-01'
export const API_CREDIT_KEY_MIN_LENGTH = 20
export const API_CREDIT_KEY_MAX_LENGTH = 512

export type ApiCreditKeyReason = 'plaintext-refused' | 'unavailable' | 'decrypt-failed'

export interface ApiCreditKeyStatus {
  configured: boolean
  reason?: ApiCreditKeyReason
}

export type ApiCreditKeyFormatError = 'empty' | 'multiline' | 'bad-length' | 'bad-chars'

export type ApiCreditSetResult =
  | { ok: true }
  | { ok: false; error: ApiCreditKeyFormatError | 'plaintext-refused' | 'unavailable' | 'write-failed' }

export type ApiCreditClearResult = { ok: true } | { ok: false; error: 'delete-failed' }

export type ApiCreditTestResult =
  | { result: 'ok' }
  | { result: 'http'; status: number }
  | { result: 'network-error' }
  | { result: 'not-configured' }

interface EncryptedRecord {
  v: 1
  encrypted: true
  data: string
}

export interface ApiCreditFetchResponse {
  ok: boolean
  status: number
  body?: { cancel(): Promise<void> | void } | null
}

export interface ApiCreditKeyDeps {
  /** `<userData>/api-credit-key.json`, read lazily. */
  filePath(): string
  readFile(p: string): string
  /** Must create the file owner-only (0600 on POSIX). */
  writeFile(p: string, data: string): void
  unlink(p: string): void
  log(msg: string): void
  getStrategy?(): Promise<SecretStrategy>
  /** Linux `safeStorage.getSelectedStorageBackend()`; null elsewhere. `basic_text` = no keyring. */
  storageBackend?(): string | null
  fetch?(url: string, init: { method: string; headers: Record<string, string>; signal: AbortSignal }): Promise<ApiCreditFetchResponse>
  timeoutMs?: number
}

/** trim + basic shape: one line, printable ASCII without spaces, a sane length. No prefix check. */
export function checkApiCreditKeyFormat(input: unknown): { ok: true; key: string } | { ok: false; error: ApiCreditKeyFormatError } {
  if (typeof input !== 'string') return { ok: false, error: 'empty' }
  const key = input.trim()
  if (!key) return { ok: false, error: 'empty' }
  if (/[\r\n]/.test(key)) return { ok: false, error: 'multiline' }
  if (key.length < API_CREDIT_KEY_MIN_LENGTH || key.length > API_CREDIT_KEY_MAX_LENGTH) return { ok: false, error: 'bad-length' }
  if (!/^[\x21-\x7e]+$/.test(key)) return { ok: false, error: 'bad-chars' }
  return { ok: true, key }
}

function errorCode(err: unknown): string {
  const code = (err as { code?: unknown } | null)?.code
  return typeof code === 'string' && /^[A-Z0-9_]{1,32}$/.test(code) ? code : 'error'
}

function isEncryptedRecord(value: unknown): value is EncryptedRecord {
  if (!value || typeof value !== 'object') return false
  const r = value as Record<string, unknown>
  return r.v === 1 && r.encrypted === true && typeof r.data === 'string' && r.data.length > 0
}

export class ApiCreditKeyStore {
  /** The decrypted key, kept in main memory only after a successful set / decrypt. */
  private key: string | null = null
  /** Last load outcome; null = not loaded since the last change. */
  private loaded: ApiCreditKeyStatus | null = null
  private loading: Promise<ApiCreditKeyStatus> | null = null

  constructor(private readonly deps: ApiCreditKeyDeps) {}

  private strategy(): Promise<SecretStrategy> {
    return (this.deps.getStrategy ?? getSecretStrategy)()
  }

  /** The safeStorage strategy that really encrypts here, or why there is none. */
  private async encryptionRefusal(): Promise<{ strategy: SecretStrategy } | { strategy?: undefined; reason: 'plaintext-refused' | 'unavailable' }> {
    let strategy: SecretStrategy
    try {
      strategy = await this.strategy()
    } catch {
      return { reason: 'unavailable' }
    }
    if (strategy.name !== 'electron-safe-storage') return { reason: 'plaintext-refused' }
    let backend: string | null = null
    try {
      backend = this.deps.storageBackend?.() ?? null
    } catch {
      backend = null
    }
    if (backend === 'basic_text') return { reason: 'plaintext-refused' }
    let available = false
    try {
      available = await strategy.isAvailable()
    } catch {
      available = false
    }
    return available ? { strategy } : { reason: 'unavailable' }
  }

  private load(): Promise<ApiCreditKeyStatus> {
    if (this.loaded) return Promise.resolve(this.loaded)
    if (!this.loading) {
      this.loading = this.readAndDecrypt().then(status => {
        this.loaded = status
        this.loading = null
        return status
      })
    }
    return this.loading
  }

  private async readAndDecrypt(): Promise<ApiCreditKeyStatus> {
    let raw: string
    try {
      raw = this.deps.readFile(this.deps.filePath())
    } catch {
      this.key = null
      return { configured: false }
    }
    let record: unknown
    try {
      record = JSON.parse(raw)
    } catch {
      this.key = null
      this.deps.log('[api-credit] decrypt-failed (unreadable file)')
      return { configured: false, reason: 'decrypt-failed' }
    }
    if (record && typeof record === 'object' && (record as { encrypted?: unknown }).encrypted === false) {
      this.key = null
      this.deps.log('[api-credit] refused plaintext (stored record is not encrypted)')
      return { configured: false, reason: 'plaintext-refused' }
    }
    if (!isEncryptedRecord(record)) {
      this.key = null
      this.deps.log('[api-credit] decrypt-failed (unreadable file)')
      return { configured: false, reason: 'decrypt-failed' }
    }
    const { strategy } = await this.encryptionRefusal()
    if (!strategy) {
      this.key = null
      this.deps.log('[api-credit] decrypt-failed (safeStorage unavailable)')
      return { configured: false, reason: 'decrypt-failed' }
    }
    try {
      const plain = await strategy.decrypt(record)
      const checked = checkApiCreditKeyFormat(plain)
      if (!checked.ok) throw new Error('bad shape')
      this.key = checked.key
      return { configured: true }
    } catch {
      this.key = null
      this.deps.log('[api-credit] decrypt-failed')
      return { configured: false, reason: 'decrypt-failed' }
    }
  }

  /** No key information in the answer. Not configured + a reason = saving / using it would fail. */
  async status(): Promise<ApiCreditKeyStatus> {
    try {
      const status = await this.load()
      if (status.configured || status.reason) return { ...status }
      const refusal = await this.encryptionRefusal()
      return refusal.strategy ? { configured: false } : { configured: false, reason: refusal.reason }
    } catch {
      return { configured: false, reason: 'unavailable' }
    }
  }

  async setKey(input: unknown): Promise<ApiCreditSetResult> {
    const checked = checkApiCreditKeyFormat(input)
    if (!checked.ok) {
      this.deps.log(`[api-credit] set refused: ${checked.error}`)
      return { ok: false, error: checked.error }
    }
    try {
      const refusal = await this.encryptionRefusal()
      if (!refusal.strategy) {
        this.deps.log(refusal.reason === 'plaintext-refused' ? '[api-credit] refused plaintext' : '[api-credit] set refused: unavailable')
        return { ok: false, error: refusal.reason }
      }
      let record: { v: number; encrypted: boolean; data: string }
      try {
        record = await refusal.strategy.encrypt(checked.key)
      } catch {
        this.deps.log('[api-credit] set refused: unavailable')
        return { ok: false, error: 'unavailable' }
      }
      if (!isEncryptedRecord(record)) {
        this.deps.log('[api-credit] refused plaintext')
        return { ok: false, error: 'plaintext-refused' }
      }
      try {
        this.deps.writeFile(this.deps.filePath(), JSON.stringify({ v: 1, encrypted: true, data: record.data }, null, 2))
      } catch (err) {
        this.deps.log(`[api-credit] set failed: write ${errorCode(err)}`)
        return { ok: false, error: 'write-failed' }
      }
      this.key = checked.key
      this.loaded = { configured: true }
      this.loading = null
      this.deps.log('[api-credit] configured')
      return { ok: true }
    } catch {
      this.deps.log('[api-credit] set refused: unavailable')
      return { ok: false, error: 'unavailable' }
    }
  }

  async clearKey(): Promise<ApiCreditClearResult> {
    try {
      this.deps.unlink(this.deps.filePath())
    } catch (err) {
      if (errorCode(err) !== 'ENOENT') {
        this.deps.log(`[api-credit] clear failed: ${errorCode(err)}`)
        return { ok: false, error: 'delete-failed' }
      }
    }
    this.key = null
    this.loaded = { configured: false }
    this.loading = null
    this.deps.log('[api-credit] cleared')
    return { ok: true }
  }

  /** 🔴 Main only (W2 spawn env). `null` = no usable key (not set, or decrypt failed, which is logged). */
  async apiCreditEnv(): Promise<{ ANTHROPIC_API_KEY: string } | null> {
    try {
      const status = await this.load()
      return status.configured && this.key ? { ANTHROPIC_API_KEY: this.key } : null
    } catch {
      return null
    }
  }

  /** One `GET /v1/models` with the stored key; the body is never read or returned. */
  async testKey(): Promise<ApiCreditTestResult> {
    const env = await this.apiCreditEnv()
    if (!env) {
      this.deps.log('[api-credit] test not-configured')
      return { result: 'not-configured' }
    }
    const doFetch = this.deps.fetch ?? (globalThis.fetch as unknown as ApiCreditKeyDeps['fetch'])
    if (!doFetch) {
      this.deps.log('[api-credit] test network-error')
      return { result: 'network-error' }
    }
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), this.deps.timeoutMs ?? API_CREDIT_TEST_TIMEOUT_MS)
    try {
      const res = await doFetch(API_CREDIT_TEST_URL, {
        method: 'GET',
        headers: { 'x-api-key': env.ANTHROPIC_API_KEY, 'anthropic-version': API_CREDIT_ANTHROPIC_VERSION },
        signal: controller.signal,
      })
      try {
        await res.body?.cancel()
      } catch {
        // the body is not needed
      }
      if (res.ok) {
        this.deps.log('[api-credit] test ok')
        return { result: 'ok' }
      }
      const status = Number.isInteger(res.status) ? res.status : 0
      this.deps.log(`[api-credit] test http ${status}`)
      return { result: 'http', status }
    } catch {
      this.deps.log('[api-credit] test network-error')
      return { result: 'network-error' }
    } finally {
      clearTimeout(timer)
    }
  }
}

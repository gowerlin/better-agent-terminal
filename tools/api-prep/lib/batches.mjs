// T1159: Message Batches API client for use case D (half price, asynchronous).
// The key is read from ANTHROPIC_API_KEY and only ever put in the request header: never printed,
// logged, written, or put in an error message. `fetch` and `sleep` are injectable for tests.

import fs from 'node:fs'
import path from 'node:path'

import { EXIT, PrepError } from './common.mjs'
import { sanitize } from './redact.mjs'

export const BATCHES_URL = 'https://api.anthropic.com/v1/messages/batches'
export const ANTHROPIC_VERSION = '2023-06-01'
export const MIN_POLL_INTERVAL_S = 30
export const DEFAULT_POLL_INTERVAL_S = 60

const BATCH_ID = /^[A-Za-z0-9_-]{1,128}$/

export function isBatchId(id) {
  return typeof id === 'string' && BATCH_ID.test(id)
}

function headers(env) {
  const key = env.ANTHROPIC_API_KEY
  if (typeof key !== 'string' || key.trim() === '') {
    throw new PrepError(EXIT.NO_API_KEY, 'Message Batches API 需要 ANTHROPIC_API_KEY：請在 API 額度分頁執行。')
  }
  return { 'x-api-key': key.trim(), 'anthropic-version': ANTHROPIC_VERSION, 'content-type': 'application/json' }
}

async function call(fetchFn, url, init, what) {
  let res
  try {
    res = await fetchFn(url, init)
  } catch (err) {
    throw new PrepError(EXIT.ERROR, `${what}：連線失敗（${sanitize(String(err?.message ?? err)).text}）`)
  }
  if (!res.ok) {
    let detail = ''
    try {
      const body = await res.json()
      detail = [body?.error?.type, body?.error?.message].filter(Boolean).join(': ')
    } catch {
      // not JSON
    }
    throw new PrepError(EXIT.ERROR, `${what}：HTTP ${res.status}${detail ? `（${sanitize(detail).text.slice(0, 300)}）` : ''}`)
  }
  return res
}

/** `requests` = [{ custom_id, params }]. Returns the batch object. */
export async function createBatch({ requests, env, fetch: fetchFn = globalThis.fetch }) {
  const res = await call(fetchFn, BATCHES_URL, { method: 'POST', headers: headers(env), body: JSON.stringify({ requests }) }, '建立 batch')
  return res.json()
}

export async function getBatch({ id, env, fetch: fetchFn = globalThis.fetch }) {
  if (!isBatchId(id)) throw new PrepError(EXIT.USAGE, `batch id 不合法：${id}`)
  const res = await call(fetchFn, `${BATCHES_URL}/${id}`, { method: 'GET', headers: headers(env) }, '查詢 batch')
  return res.json()
}

/** Parsed result lines (JSONL) of an ended batch. */
export async function getResults({ batch, env, fetch: fetchFn = globalThis.fetch }) {
  const url = batch.results_url ?? `${BATCHES_URL}/${batch.id}/results`
  if (!/^https:\/\/api\.anthropic\.com\//.test(url)) throw new PrepError(EXIT.ERROR, '取結果：results_url 不是 api.anthropic.com，已拒絕')
  const res = await call(fetchFn, url, { method: 'GET', headers: headers(env) }, '取 batch 結果')
  const text = await res.text()
  return text
    .split(/\r?\n/)
    .filter((l) => l.trim())
    .map((l) => {
      try {
        return JSON.parse(l)
      } catch {
        return null
      }
    })
    .filter(Boolean)
}

export function abortableSleep(ms, signal) {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(new Error('aborted'))
      return
    }
    const t = setTimeout(() => {
      signal?.removeEventListener('abort', onAbort)
      resolve()
    }, ms)
    const onAbort = () => {
      clearTimeout(t)
      reject(new Error('aborted'))
    }
    signal?.addEventListener('abort', onAbort, { once: true })
  })
}

/**
 * Poll until `processing_status === 'ended'` (interval ≥ 30 s). Aborting `signal` (Ctrl+C) throws
 * PrepError INTERRUPTED; the batch keeps running and can be resumed by id.
 */
export async function pollBatch({ id, env, fetch: fetchFn, intervalS = DEFAULT_POLL_INTERVAL_S, sleep = abortableSleep, signal, onStatus = () => {} }) {
  const ms = Math.max(MIN_POLL_INTERVAL_S, intervalS) * 1000
  for (;;) {
    if (signal?.aborted) throw interrupted(id)
    const b = await getBatch({ id, env, fetch: fetchFn })
    onStatus(b)
    if (b.processing_status === 'ended') return b
    try {
      await sleep(ms, signal)
    } catch {
      throw interrupted(id)
    }
  }
}

function interrupted(id) {
  return new PrepError(EXIT.INTERRUPTED, `已中斷等待；batch ${id} 仍在 Anthropic 端處理。之後以 \`node tools/api-prep/run.mjs summarize --resume-batch ${id}\` 續取。`)
}

// Pending-batch state: <outDir>/.batches/<id>.json (docs, model, start time), deleted after the
// output is written. Holds no key and no document text.

export function stateDir(outDir) {
  return path.join(outDir, '.batches')
}

export function saveState(outDir, state) {
  const dir = stateDir(outDir)
  fs.mkdirSync(dir, { recursive: true })
  const file = path.join(dir, `${state.batch_id}.json`)
  fs.writeFileSync(file, `${JSON.stringify(state, null, 2)}\n`, 'utf8')
  return file
}

export function loadState(outDir, id) {
  if (!isBatchId(id)) throw new PrepError(EXIT.USAGE, `batch id 不合法：${id}`)
  const file = path.join(stateDir(outDir), `${id}.json`)
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8'))
  } catch {
    throw new PrepError(EXIT.ERROR, `找不到 batch ${id} 的紀錄（${path.join('.batches', `${id}.json`)}）：只能續取本工具建立的 batch`)
  }
}

export function removeState(outDir, id) {
  try {
    fs.rmSync(path.join(stateDir(outDir), `${id}.json`), { force: true })
  } catch {
    // best effort
  }
}

/** { custom_id → { text, usage, model, error } } from result lines. */
export function indexResults(lines) {
  const out = {}
  for (const r of lines) {
    const id = r.custom_id
    if (!id) continue
    if (r.result?.type === 'succeeded') {
      const msg = r.result.message ?? {}
      const text = (msg.content ?? []).filter((c) => c.type === 'text').map((c) => c.text).join('\n')
      out[id] = { text, usage: msg.usage ?? {}, model: msg.model ?? null, error: null }
    } else {
      out[id] = { text: '', usage: {}, model: null, error: r.result?.type ?? 'unknown' }
    }
  }
  return out
}

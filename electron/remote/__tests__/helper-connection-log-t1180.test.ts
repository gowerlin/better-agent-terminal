// @vitest-environment node
/**
 * T1180: `bat-hook.mjs` opens one helper connection per claude hook, only to invoke
 * `terminal:report-hook` (every report is already in bat-scripts.log). Such a connection writes
 * neither `[RemoteServer] Helper authenticated` nor `Helper disconnected`; every other helper
 * connection writes both lines, word for word as before. Failed auths are still logged.
 */
import { randomBytes } from 'crypto'
import WebSocket from 'ws'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { HELPER_QUIET_CHANNEL } from '../remote-server'
import { HELPER_CAPABILITY_TOKEN_PREFIX, HelperCapabilityRegistry } from '../helper-capability'
import type { RemoteFrame } from '../protocol'
import { startHeadlessHarness, type HeadlessHarness } from './helpers/headless-harness'

const logLines: string[] = []
const captureLogger = {
  log: (...args: unknown[]) => { logLines.push(args.map(String).join(' ')) },
  warn: (...args: unknown[]) => { logLines.push(args.map(String).join(' ')) },
  error: (...args: unknown[]) => { logLines.push(args.map(String).join(' ')) },
}

let harness: HeadlessHarness
let registry: HelperCapabilityRegistry

beforeEach(async () => {
  logLines.length = 0
  registry = new HelperCapabilityRegistry()
  harness = await startHeadlessHarness({ helperCapabilities: registry, logger: captureLogger })
})

afterEach(async () => {
  await harness.dispose()
})

interface HelperSocket {
  /** Resolves when the invoke is answered (result or error — either is fine here). */
  invoke(channel: string, args?: unknown[]): Promise<void>
  close(): Promise<void>
}

async function connectHelper(token: string): Promise<HelperSocket> {
  const ws = new WebSocket(`wss://127.0.0.1:${harness.port}`, { rejectUnauthorized: false })
  ws.on('error', () => {})
  const pending = new Map<string, () => void>()
  let authDone: ((error: string | undefined) => void) | null = null
  ws.on('message', raw => {
    let frame: RemoteFrame
    try { frame = JSON.parse(raw.toString()) } catch { return }
    if (frame.type === 'auth-result') { authDone?.(frame.error); return }
    pending.get(frame.id)?.()
    pending.delete(frame.id)
  })
  const error = await new Promise<string | undefined>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('auth timed out')), 5_000)
    authDone = e => { clearTimeout(timer); resolve(e) }
    ws.once('open', () => ws.send(JSON.stringify({ type: 'auth', id: 'auth-1', token })))
  })
  if (error) throw new Error(error)
  let seq = 0
  return {
    invoke: (channel, args = []) => new Promise<void>((resolve, reject) => {
      const id = `t1180-${++seq}`
      const timer = setTimeout(() => reject(new Error(`invoke ${channel} timed out`)), 5_000)
      pending.set(id, () => { clearTimeout(timer); resolve() })
      ws.send(JSON.stringify({ type: 'invoke', id, channel, args }))
    }),
    close: () => new Promise<void>(resolve => {
      if (ws.readyState === WebSocket.CLOSED) { resolve(); return }
      ws.once('close', () => resolve())
      ws.close()
    }),
  }
}

const authLine = (terminalId: string, role = 'tower') => `[RemoteServer] Helper authenticated: role=${role} terminal=${terminalId}`
const disconnectLine = (terminalId: string, role = 'tower') => `[RemoteServer] Helper disconnected: role=${role} terminal=${terminalId}`
const linesOf = (terminalId: string) => logLines.filter(line => line.includes('[RemoteServer] Helper') && line.endsWith(`terminal=${terminalId}`))

/** A marker connection after the one under test: its disconnect line proves the server handled the earlier close too. */
async function settle(): Promise<void> {
  const marker = `t1180-marker-${randomBytes(4).toString('hex')}`
  const helper = await connectHelper(registry.issue(marker))
  await helper.invoke('terminal:whoami')
  await helper.close()
  await vi.waitFor(() => expect(logLines).toContain(disconnectLine(marker)), { timeout: 5_000, interval: 20 })
}

describe('T1180 — helper connection lines', () => {
  it('the quiet channel is terminal:report-hook', () => {
    expect(HELPER_QUIET_CHANNEL).toBe('terminal:report-hook')
  })

  it('a connection that only invokes terminal:report-hook writes neither line', async () => {
    const id = 't1180-hook'
    const helper = await connectHelper(registry.issue(id))
    await helper.invoke('terminal:report-hook', [{ event: 'stop' }])
    await helper.close()
    await settle()
    expect(linesOf(id)).toEqual([])
  })

  it('a worker hook connection is quiet too', async () => {
    const id = 't1180-hook-worker'
    const helper = await connectHelper(registry.issue(id, { towerId: 't1180-tower' }))
    await helper.invoke('terminal:report-hook', [{ event: 'session-start' }])
    await helper.close()
    await settle()
    expect(linesOf(id)).toEqual([])
  })

  it('any other helper connection writes both lines, unchanged, in order', async () => {
    const id = 't1180-other'
    const helper = await connectHelper(registry.issue(id))
    await helper.invoke('terminal:whoami')
    expect(linesOf(id)).toEqual([authLine(id)])
    await helper.close()
    await vi.waitFor(() => expect(linesOf(id)).toEqual([authLine(id), disconnectLine(id)]), { timeout: 5_000, interval: 20 })
  })

  it('a denied invoke still writes authenticated before the denial', async () => {
    const id = 't1180-denied'
    const helper = await connectHelper(registry.issue(id))
    await helper.invoke('fs:readdir', ['.'])
    await helper.close()
    await vi.waitFor(() => expect(linesOf(id).at(-1)).toBe(disconnectLine(id)), { timeout: 5_000, interval: 20 })
    const all = logLines.filter(line => line.includes(`terminal=${id}`))
    expect(all[0]).toBe(authLine(id))
    expect(all.some(line => line.includes('Helper invoke denied: channel=fs:readdir'))).toBe(true)
  })

  it('a connection that closes without any invoke still writes both lines', async () => {
    const id = 't1180-idle'
    const helper = await connectHelper(registry.issue(id))
    await helper.close()
    await vi.waitFor(() => expect(linesOf(id)).toEqual([authLine(id), disconnectLine(id)]), { timeout: 5_000, interval: 20 })
  })

  it('a hook connection that then invokes another channel writes both lines', async () => {
    const id = 't1180-mixed'
    const helper = await connectHelper(registry.issue(id))
    await helper.invoke('terminal:report-hook', [{ event: 'stop' }])
    expect(linesOf(id)).toEqual([])
    await helper.invoke('terminal:whoami')
    expect(linesOf(id)).toEqual([authLine(id)])
    await helper.close()
    await vi.waitFor(() => expect(linesOf(id)).toEqual([authLine(id), disconnectLine(id)]), { timeout: 5_000, interval: 20 })
  })

  it('a failed capability auth is still answered and the hook path does not hide it', async () => {
    const wrong = HELPER_CAPABILITY_TOKEN_PREFIX + randomBytes(32).toString('base64url')
    await expect(connectHelper(wrong)).rejects.toThrow('Invalid token')
  })
})

// @vitest-environment node
/**
 * `bat-terminal.mjs --new-conversation [--now] [--countdown <seconds>]` CLI tests:
 *   - `--countdown <sec>` with and without `--now` sends `{ countdownSeconds }` / `{ now: true, countdownSeconds }`
 *   - boundary values 5 and 600 accepted
 *   - non-integer or out-of-range values rejected (exit 1, stderr prints allowed range 5..600, nothing sent, no clamping)
 *   - `--countdown` without `--new-conversation` rejected
 *   - `--help` documents `--countdown`
 */
import { createHash, X509Certificate } from 'node:crypto'
import { spawn } from 'node:child_process'
import { mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import tls from 'node:tls'
import selfsigned from 'selfsigned'
import { afterAll, describe, expect, it } from 'vitest'

const repoRoot = resolve(__dirname, '..', '..')
const helper = join(repoRoot, 'scripts', 'bat-terminal.mjs')
const tempDirs: string[] = []

afterAll(() => {
  for (const dir of tempDirs) rmSync(dir, { recursive: true, force: true })
})

function wsFrame(payload: unknown): Buffer {
  const body = Buffer.from(JSON.stringify(payload), 'utf8')
  if (body.length < 126) return Buffer.concat([Buffer.from([0x81, body.length]), body])
  const header = Buffer.alloc(4)
  header[0] = 0x81
  header[1] = 126
  header.writeUInt16BE(body.length, 2)
  return Buffer.concat([header, body])
}

function parseClientFrame(buffer: Buffer): { opcode: number; message: string; rest: Buffer } | null {
  if (buffer.length < 2) return null
  const opcode = buffer[0] & 0x0f
  let length = buffer[1] & 0x7f
  let offset = 2
  if (length === 126) {
    if (buffer.length < 4) return null
    length = buffer.readUInt16BE(2)
    offset = 4
  } else if (length === 127) {
    if (buffer.length < 10) return null
    length = Number(buffer.readBigUInt64BE(2))
    offset = 10
  }
  if (buffer.length < offset + 4 + length) return null
  const mask = buffer.subarray(offset, offset + 4)
  offset += 4
  const payload = Buffer.alloc(length)
  for (let i = 0; i < length; i++) payload[i] = buffer[offset + i] ^ mask[i & 3]
  return { opcode, message: payload.toString('utf8'), rest: buffer.subarray(offset + length) }
}

async function startMockRemote(reply: Record<string, unknown>) {
  const pems = await selfsigned.generate([{ name: 'commonName', value: '127.0.0.1' }], {
    keySize: 2048,
    algorithm: 'sha256',
    extensions: [{ name: 'subjectAltName', altNames: [{ type: 7, ip: '127.0.0.1' }] }],
  })
  const dir = join(tmpdir(), `bat-new-conv-cd-${process.pid}-${Date.now()}-${Math.random().toString(16).slice(2)}`)
  mkdirSync(dir, { recursive: true })
  tempDirs.push(dir)
  writeFileSync(join(dir, 'server-cert.json'), JSON.stringify({ fingerprint: new X509Certificate(pems.cert).fingerprint256 }), 'utf8')
  const invokes: Array<{ id: string; channel: string; args: unknown[] }> = []

  const server = tls.createServer({ key: pems.private, cert: pems.cert }, (socket) => {
    let buffer: Buffer = Buffer.alloc(0)
    let upgraded = false
    socket.on('data', (chunk) => {
      buffer = Buffer.concat([buffer, chunk])
      if (!upgraded) {
        const idx = buffer.indexOf('\r\n\r\n')
        if (idx === -1) return
        const head = buffer.subarray(0, idx).toString()
        buffer = buffer.subarray(idx + 4)
        const key = head.match(/Sec-WebSocket-Key:\s*(\S+)/i)?.[1] ?? ''
        const accept = createHash('sha1').update(`${key}258EAFA5-E914-47DA-95CA-C5AB0DC85B11`).digest('base64')
        socket.write(`HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ${accept}\r\n\r\n`)
        upgraded = true
      }
      while (upgraded) {
        const parsed = parseClientFrame(buffer)
        if (!parsed) break
        buffer = parsed.rest
        if (parsed.opcode === 0x8) { socket.end(); break }
        if (parsed.opcode !== 0x1) continue
        const frame = JSON.parse(parsed.message) as { type: string; id: string; channel?: string; args?: unknown[] }
        if (frame.type === 'auth') {
          socket.write(wsFrame({ type: 'auth-result', id: frame.id, result: true }))
        } else if (frame.type === 'invoke') {
          invokes.push({ id: frame.id, channel: frame.channel ?? '', args: frame.args ?? [] })
          socket.write(wsFrame({ type: reply.error ? 'invoke-error' : 'invoke-result', id: frame.id, ...reply }))
        }
      }
    })
  })

  await new Promise<void>(r => server.listen(0, '127.0.0.1', () => r()))
  const port = (server.address() as { port: number }).port
  const env: Record<string, string> = {
    BAT_REMOTE_PORT: String(port),
    BAT_REMOTE_TOKEN: 'batcap.test-token',
    BAT_TERMINAL_ID: 'tower-abc',
    BAT_USER_DATA: dir,
    BAT_HELPER_LOG_DIR: dir,
  }
  return {
    invokes,
    env,
    close: () => new Promise<void>(r => server.close(() => r())),
  }
}

function run(args: string[], extraEnv: Record<string, string> = {}) {
  return new Promise<{ code: number; stdout: string; stderr: string }>((resolveRun) => {
    const dir = extraEnv.BAT_HELPER_LOG_DIR || join(tmpdir(), `bat-new-conv-cd-log-${process.pid}-${Math.random().toString(16).slice(2)}`)
    if (!extraEnv.BAT_HELPER_LOG_DIR) { mkdirSync(dir, { recursive: true }); tempDirs.push(dir) }
    const child = spawn(process.execPath, [helper, ...args], {
      env: { ...process.env, BAT_HELPER_LOG_DIR: dir, BAT_USER_DATA: dir, ...extraEnv },
      stdio: ['ignore', 'pipe', 'pipe'],
    })
    let stdout = ''
    let stderr = ''
    child.stdout.on('data', d => { stdout += d.toString() })
    child.stderr.on('data', d => { stderr += d.toString() })
    child.on('close', code => resolveRun({ code: code ?? -1, stdout, stderr }))
  })
}

describe('bat-terminal --new-conversation --countdown', () => {
  it('--countdown without --now sends { countdownSeconds }', async () => {
    const remote = await startMockRemote({ result: { ok: true, terminalId: 'tower-abc', now: false, phase: 'waiting-idle' } })
    try {
      const r = await run(['--new-conversation', '--countdown', '15'], remote.env)
      expect(r.code).toBe(0)
      expect(remote.invokes).toEqual([
        { id: expect.any(String), channel: 'terminal:new-conversation', args: [{ countdownSeconds: 15 }] },
      ])
    } finally {
      await remote.close()
    }
  })

  it('--countdown with --now sends { now: true, countdownSeconds }', async () => {
    const remote = await startMockRemote({ result: { ok: true, terminalId: 'tower-abc', now: true, phase: 'countdown' } })
    try {
      const r = await run(['--new-conversation', '--now', '--countdown', '5'], remote.env)
      expect(r.code).toBe(0)
      expect(remote.invokes).toEqual([
        { id: expect.any(String), channel: 'terminal:new-conversation', args: [{ now: true, countdownSeconds: 5 }] },
      ])
    } finally {
      await remote.close()
    }
  })

  it('accepts max boundary 600', async () => {
    const remote = await startMockRemote({ result: { ok: true, terminalId: 'tower-abc', now: false, phase: 'waiting-turn' } })
    try {
      const r = await run(['--new-conversation', '--countdown', '600'], remote.env)
      expect(r.code).toBe(0)
      expect(remote.invokes[0]?.args).toEqual([{ countdownSeconds: 600 }])
    } finally {
      await remote.close()
    }
  })

  it.each([
    ['below min (4)', ['--new-conversation', '--countdown', '4']],
    ['above max (601)', ['--new-conversation', '--countdown', '601']],
    ['zero', ['--new-conversation', '--countdown', '0']],
    ['negative', ['--new-conversation', '--countdown', '-5']],
    ['decimal', ['--new-conversation', '--countdown', '15.5']],
    ['non-numeric', ['--new-conversation', '--countdown', 'abc']],
    ['missing value', ['--new-conversation', '--countdown']],
  ])('rejects invalid --countdown (%s) with non-zero exit & range in stderr (no clamping)', async (_label, args) => {
    const r = await run(args)
    expect(r.code).toBe(1)
    expect(r.stderr).toContain('new-conversation: USAGE')
    expect(r.stderr).toContain('5')
    expect(r.stderr).toContain('600')
  })

  it('rejects --countdown without --new-conversation', async () => {
    const r = await run(['--countdown', '30'])
    expect(r.code).toBe(1)
    expect(r.stderr).toContain('new-conversation: USAGE')
  })

  it('--help documents --countdown and its allowed range', async () => {
    const r = await run(['--help'])
    expect(r.code).toBe(0)
    expect(r.stdout).toContain('--countdown')
    expect(r.stdout).toContain('5-600')
  })
})

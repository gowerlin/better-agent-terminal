// @vitest-environment node
/**
 * D1287: `bat-terminal.mjs --new-conversation [--now]`.
 *
 * Against a mock TLS/WS RemoteServer:
 *   - ok → exit 0, sends `terminal:new-conversation` with `[{}]` or `[{ now: true }]`
 *   - error codes: NOT_FOUND 3 / DISABLED 10 / UNSUPPORTED 11 / COOLDOWN 12 / IN_PROGRESS 13 / NO_CLIENT 1 / UNSUPPORTED_BAT 1
 *   - usage errors (--now alone, combined with other modes or create options) → exit 1 + `new-conversation: USAGE`, nothing sent
 *   - --help documents --new-conversation and --now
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

interface Invoke { id: string; channel: string; args: unknown[] }

async function startMockRemote(reply: Record<string, unknown>) {
  const pems = await selfsigned.generate([{ name: 'commonName', value: '127.0.0.1' }], {
    keySize: 2048,
    algorithm: 'sha256',
    extensions: [{ name: 'subjectAltName', altNames: [{ type: 7, ip: '127.0.0.1' }] }],
  })
  const dir = join(tmpdir(), `bat-new-conv-${process.pid}-${Date.now()}-${Math.random().toString(16).slice(2)}`)
  mkdirSync(dir, { recursive: true })
  tempDirs.push(dir)
  writeFileSync(join(dir, 'server-cert.json'), JSON.stringify({ fingerprint: new X509Certificate(pems.cert).fingerprint256 }), 'utf8')
  const invokes: Invoke[] = []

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
    const dir = extraEnv.BAT_HELPER_LOG_DIR || join(tmpdir(), `bat-new-conv-log-${process.pid}-${Math.random().toString(16).slice(2)}`)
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

describe('bat-terminal --new-conversation (D1287)', () => {
  it('ok without --now → exit 0, sends {}', async () => {
    const remote = await startMockRemote({ result: { ok: true, terminalId: 'tower-abc', now: false, phase: 'waiting-turn' } })
    try {
      const r = await run(['--new-conversation'], remote.env)
      expect(r.code).toBe(0)
      expect(r.stdout).toContain('New conversation scheduled: tower-abc')
      expect(r.stdout).toContain('phase: waiting-turn')
      expect(remote.invokes).toEqual([{ id: expect.any(String), channel: 'terminal:new-conversation', args: [{}] }])
    } finally {
      await remote.close()
    }
  })

  it('ok with --now → exit 0, sends { now: true }', async () => {
    const remote = await startMockRemote({ result: { ok: true, terminalId: 'tower-abc', now: true, phase: 'countdown' } })
    try {
      const r = await run(['--new-conversation', '--now'], remote.env)
      expect(r.code).toBe(0)
      expect(r.stdout).toContain('now: true')
      expect(remote.invokes).toEqual([{ id: expect.any(String), channel: 'terminal:new-conversation', args: [{ now: true }] }])
    } finally {
      await remote.close()
    }
  })

  it.each([
    ['NOT_FOUND', 3],
    ['DISABLED', 10],
    ['UNSUPPORTED', 11],
    ['COOLDOWN', 12],
    ['IN_PROGRESS', 13],
    ['NO_CLIENT', 1],
  ] as const)('%s → exit %i and stderr prints new-conversation: %s', async (code, expectedExit) => {
    const remote = await startMockRemote({ result: { ok: false, code, detail: `reason for ${code}` } })
    try {
      const r = await run(['--new-conversation'], remote.env)
      expect(r.code).toBe(expectedExit)
      expect(r.stderr).toContain(`new-conversation: ${code}`)
      expect(r.stderr).toContain(`reason for ${code}`)
    } finally {
      await remote.close()
    }
  })

  it('old BAT without handler → exit 1, new-conversation: UNSUPPORTED_BAT', async () => {
    const remote = await startMockRemote({ error: 'No handler for channel: terminal:new-conversation' })
    try {
      const r = await run(['--new-conversation'], remote.env)
      expect(r.code).toBe(1)
      expect(r.stderr).toContain('new-conversation: UNSUPPORTED_BAT')
    } finally {
      await remote.close()
    }
  })

  it.each([
    ['--now alone', ['--now']],
    ['with --prompt', ['--new-conversation', '--prompt', '/clear']],
    ['with --set-role', ['--new-conversation', '--set-role', 'tower']],
    ['with --close-worker', ['--new-conversation', '--close-worker', 'T0001', '--notify-id', 'tower-abc']],
    ['with positional command', ['--new-conversation', 'echo', 'hi']],
  ])('usage error (%s) → exit 1, new-conversation: USAGE', async (_label, args) => {
    const r = await run(args)
    expect(r.code).toBe(1)
    expect(r.stderr).toContain('new-conversation: USAGE')
  })

  it('--help documents --new-conversation and --now', async () => {
    const r = await run(['--help'])
    expect(r.code).toBe(0)
    expect(r.stdout).toContain('--new-conversation')
    expect(r.stdout).toContain('--now')
  })
})

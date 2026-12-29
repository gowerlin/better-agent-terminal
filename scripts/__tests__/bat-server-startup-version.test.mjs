// @vitest-environment node
// T1192: scripts/bat-server.mjs prints its version at the end of the startup line
//   `[bat-server] listening on <addr>:<port> (fingerprint: <16>...) version=<v>`
// - <v> is the same value as `--version` (resolveVersion())
// - the part before ` version=` is unchanged, so readers of `listening on` keep working
// - a version that cannot be read falls back to '0.0.0' and the server keeps running
// A fake server-entry (BAT_SERVER_ENTRY) stands in for the real headless server.

import { spawn, spawnSync } from 'node:child_process'
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { afterAll, beforeAll, describe, expect, it } from 'vitest'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const BAT_SERVER = path.join(__dirname, '..', 'bat-server.mjs')
const PKG_VERSION = JSON.parse(readFileSync(path.join(__dirname, '..', '..', 'package.json'), 'utf8')).version

const FAKE_ENTRY = `
module.exports = {
  resolveDefaultDataDir: () => require('os').tmpdir(),
  createHeadlessServer: async () => ({
    async start() {
      return { bindAddress: '127.0.0.1', port: 51820, fingerprint: 'AA:BB:CC:DD:EE:FF:00:11:22:33' }
    },
    async stop() {},
  }),
}
`

const STARTUP_LINE = /^\[bat-server\] listening on 127\.0\.0\.1:51820 \(fingerprint: AA:BB:CC:DD:EE:F\.\.\.\) version=(\S+)$/m

let dir

beforeAll(() => {
  dir = mkdtempSync(path.join(os.tmpdir(), 'bat-server-t1192-'))
  writeFileSync(path.join(dir, 'server-entry.js'), FAKE_ENTRY)
})

afterAll(() => {
  if (dir) rmSync(dir, { recursive: true, force: true })
})

function runUntilListening(script) {
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, [script, '--data-dir', dir, '--port', '0'], {
      env: { ...process.env, BAT_SERVER_ENTRY: path.join(dir, 'server-entry.js') },
      stdio: ['ignore', 'pipe', 'pipe'],
    })
    let stdout = ''
    let stderr = ''
    const timer = setTimeout(() => {
      child.kill()
      reject(new Error(`bat-server timed out; stdout=${stdout} stderr=${stderr}`))
    }, 10_000)
    child.stdout.on('data', chunk => {
      stdout += chunk
      if (/listening on .*\n/.test(stdout)) {
        clearTimeout(timer)
        child.kill()
        resolve({ stdout, stderr })
      }
    })
    child.stderr.on('data', chunk => { stderr += chunk })
    child.on('exit', code => {
      clearTimeout(timer)
      if (!/listening on /.test(stdout)) reject(new Error(`bat-server exited ${code}; stdout=${stdout} stderr=${stderr}`))
    })
  })
}

describe('bat-server.mjs startup line carries the version (T1192)', () => {
  it('ends the listening line with version=<same value as --version>', async () => {
    const versionOut = spawnSync(process.execPath, [BAT_SERVER, '--version'], { encoding: 'utf8' })
    expect(versionOut.status).toBe(0)
    expect(versionOut.stdout.trim()).toBe(PKG_VERSION)

    const { stdout } = await runUntilListening(BAT_SERVER)
    const match = stdout.match(STARTUP_LINE)
    expect(match).not.toBeNull()
    expect(match[1]).toBe(versionOut.stdout.trim())
  })

  it('keeps the part readers of `listening on` look at unchanged', async () => {
    const { stdout } = await runUntilListening(BAT_SERVER)
    const line = stdout.split(/\r?\n/).find(l => l.includes('listening on'))
    // e2e/t1075-acceptance-ui.spec.ts and journal greps (e2e/pre5-ssh-alias.spec.ts).
    expect(/listening on 127\.0\.0\.1:/.test(line)).toBe(true)
    expect(line.startsWith('[bat-server] listening on 127.0.0.1:51820 (fingerprint: AA:BB:CC:DD:EE:F...)')).toBe(true)
    expect(line.endsWith(` version=${PKG_VERSION}`)).toBe(true)
  })

  // resolveVersion()'s own fallback. (A package.json that is not JSON never gets this far: Node
  // reads the nearest package.json to load the .mjs and exits before main() runs.)
  it('falls back to version=0.0.0 when package.json has no version, and still starts', async () => {
    const root = path.join(dir, 'no-version-pkg')
    mkdirSync(path.join(root, 'bin'), { recursive: true })
    copyFileSync(BAT_SERVER, path.join(root, 'bin', 'bat-server.mjs'))
    writeFileSync(path.join(root, 'package.json'), '{"name":"t1192-fixture"}')
    const versionOut = spawnSync(process.execPath, [path.join(root, 'bin', 'bat-server.mjs'), '--version'], { encoding: 'utf8' })
    expect(versionOut.stdout.trim()).toBe('0.0.0')
    const { stdout } = await runUntilListening(path.join(root, 'bin', 'bat-server.mjs'))
    const match = stdout.match(STARTUP_LINE)
    expect(match).not.toBeNull()
    expect(match[1]).toBe('0.0.0')
  })
})

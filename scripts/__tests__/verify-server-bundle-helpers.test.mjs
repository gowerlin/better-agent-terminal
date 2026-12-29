// @vitest-environment node
//
// T1191 (T1044 follow-up): verify-server-bundle.js spot-checks the helper scripts inside the
// tarball. The list used to be a hand-written copy of five names and fell behind
// `serverBundleHelperScripts` (bat-hook.mjs, _bat-connect-retry.mjs, … were never checked).
// Now it is read from scripts/build-server-bundle.mjs. Guards:
//   - the spot-check list ⊇ serverBundleHelperScripts (and keeps the original five)
//   - parse details: comments inside the array do not add names; a missing / empty list → null
//   - the loop in the script iterates the parsed list, not a literal array
//   - end to end on fixture tarballs: every helper present → passes; one helper missing →
//     exit 1 with the unchanged "Missing required path: scripts/<name>" message

import { spawnSync } from 'node:child_process'
import { chmodSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { join, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import { afterAll, describe, expect, it } from 'vitest'

const require = createRequire(import.meta.url)
const repoRoot = fileURLToPath(new URL('../..', import.meta.url))
const scriptsDir = join(repoRoot, 'scripts')
const buildScript = join(scriptsDir, 'build-server-bundle.mjs')
const verifyScript = join(scriptsDir, 'verify-server-bundle.js')
const { baselineHelperScripts, helperScriptsToSpotCheck, parseServerBundleHelperScripts } = require(verifyScript)

/** Independent parse of the build script (same shape as server-bundle-helpers.test.mjs). */
function listedInBuildScript() {
  const m = readFileSync(buildScript, 'utf8').match(/const\s+serverBundleHelperScripts\s*=\s*\[([\s\S]*?)\]/)
  if (!m) throw new Error('serverBundleHelperScripts not found in build-server-bundle.mjs')
  return [...m[1].replace(/\/\/.*$/gm, '').matchAll(/'([^']+)'/g)].map((x) => x[1])
}

const tmpRoots = []
afterAll(() => {
  for (const dir of tmpRoots) rmSync(dir, { recursive: true, force: true })
})

describe('verify-server-bundle.js helper spot-check list (T1191)', () => {
  const listed = listedInBuildScript()
  const spotChecked = helperScriptsToSpotCheck(parseServerBundleHelperScripts(readFileSync(buildScript, 'utf8')))

  it('covers every name in serverBundleHelperScripts', () => {
    expect(listed.length).toBeGreaterThan(0)
    for (const name of listed) expect(spotChecked).toContain(name)
    // the two helpers T1044 found unchecked
    expect(spotChecked).toContain('bat-hook.mjs')
    expect(spotChecked).toContain('_bat-connect-retry.mjs')
  })

  it('keeps the original five names and has no duplicates', () => {
    expect(baselineHelperScripts).toEqual(['bat-terminal.mjs', 'bat-notify.mjs', 'bat-mcp.mjs', '_bat-cert.mjs', '_bat-logger.mjs'])
    for (const name of baselineHelperScripts) expect(spotChecked).toContain(name)
    expect(new Set(spotChecked).size).toBe(spotChecked.length)
    expect(helperScriptsToSpotCheck(['x.mjs'])).toEqual(['x.mjs', ...baselineHelperScripts])
  })

  it('parses names only, ignoring comments; missing or empty list → null', () => {
    const src = [
      'const serverBundleHelperScripts = [',
      "  'a.mjs',",
      "  // the helper doesn't ship 'not-a-helper.mjs'",
      "  'b.mjs', // trailing 'c.mjs'",
      ']',
    ].join('\r\n')
    expect(parseServerBundleHelperScripts(src)).toEqual(['a.mjs', 'b.mjs'])
    expect(parseServerBundleHelperScripts('const serverBundleHelperScripts = [\n  // none\n]')).toBeNull()
    expect(parseServerBundleHelperScripts('const otherList = [\'a.mjs\']')).toBeNull()
  })

  it('iterates the parsed list instead of a literal array', () => {
    const source = readFileSync(verifyScript, 'utf8')
    expect(source).toMatch(/for \(const helper of helperScripts\)/)
    expect(source).not.toMatch(/for \(const helper of \[/)
    expect(source).toMatch(/const helperScripts = readHelperScriptsToSpotCheck\(\)/)
  })
})

describe('verify-server-bundle.js on fixture tarballs (T1191)', () => {
  const listed = listedInBuildScript()

  /** dist dir holding bat-server-linux-x64-v9.9.9.tar.gz built from a minimal staging tree. */
  function makeTarball(helpers) {
    const root = mkdtempSync(join(tmpdir(), 't1191-bundle-'))
    tmpRoots.push(root)
    const staging = join(root, 'staging')
    for (const dir of ['bin', 'scripts', join('node_modules', '@lydell', 'node-pty')]) {
      mkdirSync(join(staging, dir), { recursive: true })
    }
    writeFileSync(join(staging, 'bin', 'node'), '#!/bin/sh\n')
    chmodSync(join(staging, 'bin', 'node'), 0o755)
    writeFileSync(join(staging, 'bin', 'bat-server'), '#!/bin/sh\n')
    writeFileSync(join(staging, 'bin', 'bat-server.mjs'), '')
    writeFileSync(join(staging, 'node_modules', '@lydell', 'node-pty', 'package.json'), '{}')
    for (const name of helpers) writeFileSync(join(staging, 'scripts', name), '')
    const name = 'bat-server-linux-x64-v9.9.9.tar.gz'
    const tar = spawnSync('tar', ['-czf', name, 'staging'], { cwd: root, encoding: 'utf8', windowsHide: true })
    if (tar.status !== 0) throw new Error(`tar failed: ${tar.stderr}`)
    return join(root, name)
  }

  // A failing check exits inside try {} (pre-existing), so the script's extract dir is left
  // behind: point os.tmpdir() of the child at the fixture root, which afterAll removes.
  function runVerify(tarball) {
    const tmp = join(tarball, '..')
    const env = { ...process.env, TMPDIR: tmp, TEMP: tmp, TMP: tmp }
    return spawnSync(process.execPath, [verifyScript, tarball], { encoding: 'utf8', env, timeout: 30_000, windowsHide: true })
  }

  it('passes when every listed helper is in the tarball', () => {
    const r = runVerify(makeTarball(listed))
    expect(r.stderr).toBe('')
    expect(r.status).toBe(0)
    expect(r.stdout).toContain('[verify-server-bundle] ✅ bat-server-linux-x64-v9.9.9.tar.gz passed')
  })

  it.each(['bat-hook.mjs', '_bat-connect-retry.mjs'])('fails with the unchanged message when %s is missing', (missing) => {
    expect(listed).toContain(missing)
    const r = runVerify(makeTarball(listed.filter((name) => name !== missing)))
    expect(r.status).toBe(1)
    expect(r.stderr.trim()).toBe(`[verify-server-bundle] ❌ Missing required path: scripts${sep}${missing}`)
  })
})

// @vitest-environment node
/**
 * T1202 (PLAN-081 route C): `git:changes` / `git:stage` / `git:unstage` / `git:commit` on the headless
 * bat-server, wire-level through the T0388 harness (in-process headless + wss client), against a real
 * `mkdtemp` repo — the same module as Electron main (`registerGitHandlers`). Helper capabilities
 * (tower and worker) are refused by the RemoteServer before the handler (`channel-not-allowed`).
 */
import { execFileSync } from 'child_process'
import * as fs from 'fs'
import * as os from 'os'
import * as path from 'path'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { HEADLESS_UNSUPPORTED } from '../remote/headless-channel-status'
import { HelperCapabilityRegistry } from '../remote/helper-capability'
import { PATH_AWARE_CHANNELS } from '../remote/path-aware-channels'
import { PROXIED_CHANNELS } from '../remote/protocol'
import { connectHeadlessClient, startHeadlessHarness, type HeadlessHarness } from '../remote/__tests__/helpers/headless-harness'

const CHANNELS = ['git:changes', 'git:stage', 'git:unstage', 'git:commit'] as const

let repo: string
let harness: HeadlessHarness
let registry: HelperCapabilityRegistry

function gitIn(...args: string[]): string {
  return execFileSync('git', ['-C', repo, ...args], { encoding: 'utf-8', timeout: 10_000, windowsHide: true })
}

beforeAll(async () => {
  repo = fs.mkdtempSync(path.join(os.tmpdir(), 'bat-t1202-headless-'))
  execFileSync('git', ['-c', 'init.defaultBranch=main', 'init', '-q', repo], { timeout: 10_000, windowsHide: true })
  gitIn('config', 'user.name', 't1202')
  gitIn('config', 'user.email', 't1202@localhost')
  gitIn('config', 'commit.gpgsign', 'false')
  gitIn('config', 'core.autocrlf', 'false')
  fs.writeFileSync(path.join(repo, 'one.txt'), '1\n')
  fs.writeFileSync(path.join(repo, 'two.txt'), '2\n')
  registry = new HelperCapabilityRegistry()
  harness = await startHeadlessHarness({ helperCapabilities: registry, timeoutMs: 20_000 })
}, 60_000)

afterAll(async () => {
  await harness?.dispose()
  if (repo) fs.rmSync(repo, { recursive: true, force: true, maxRetries: 5 })
})

describe('git write channels on headless (T1202)', { timeout: 30_000 }, () => {
  it('are proxied, path-aware (cwd) and not listed unsupported', () => {
    for (const channel of CHANNELS) {
      expect(PROXIED_CHANNELS.has(channel), channel).toBe(true)
      expect(PATH_AWARE_CHANNELS.has(channel), channel).toBe(true)
      expect(HEADLESS_UNSUPPORTED[channel], channel).toBeUndefined()
    }
  })

  it('stage → unstage → commit over wss (root commit: unstage falls back to rm --cached)', async () => {
    expect(await harness.invoke('git:changes', repo)).toEqual({
      ok: true, didHitLimit: false,
      entries: [{ path: 'one.txt', x: '?', y: '?' }, { path: 'two.txt', x: '?', y: '?' }],
    })
    expect(await harness.invoke('git:stage', repo, ['one.txt', 'two.txt'])).toEqual({ ok: true })
    // No commit yet: VS Code's `revert` uses `git rm --cached` when there is no branch.
    expect(await harness.invoke('git:unstage', repo, ['two.txt'])).toEqual({ ok: true })
    const commit = await harness.invoke('git:commit', repo, 'T1202 headless first') as { ok: boolean; commit: string }
    expect(commit.ok).toBe(true)
    expect(gitIn('log', '--format=%s').trim()).toBe('T1202 headless first')
    expect(gitIn('show', '--name-only', '--format=', 'HEAD').trim()).toBe('one.txt')
    expect(await harness.invoke('git:changes', repo)).toEqual({ ok: true, didHitLimit: false, entries: [{ path: 'two.txt', x: '?', y: '?' }] })
    expect(await harness.invoke('git:stage', repo, ['../escape.txt'])).toEqual({ ok: false, code: 'PATH_OUTSIDE_REPO' })
  })

  it('tower and worker helper capabilities cannot invoke them', async () => {
    const towerId = `t1202-tower-${process.pid}`
    const workerId = `t1202-worker-${process.pid}`
    const tower = await connectHeadlessClient({ port: harness.port, token: registry.issue(towerId), fingerprint: harness.fingerprint })
    const worker = await connectHeadlessClient({ port: harness.port, token: registry.issue(workerId, { towerId }), fingerprint: harness.fingerprint })
    try {
      const args: Record<(typeof CHANNELS)[number], unknown[]> = {
        'git:changes': [repo],
        'git:stage': [repo, ['two.txt']],
        'git:unstage': [repo, ['two.txt']],
        'git:commit': [repo, 'helper commit'],
      }
      for (const channel of CHANNELS) {
        await expect(tower.invoke(channel, ...args[channel])).rejects.toThrow(/^Forbidden: channel-not-allowed$/)
        await expect(worker.invoke(channel, ...args[channel])).rejects.toThrow(/^Forbidden: channel-not-allowed$/)
      }
      expect(gitIn('diff', '--cached', '--name-only').trim()).toBe('')
      expect(gitIn('log', '--format=%s').trim()).toBe('T1202 headless first')
    } finally {
      await tower.close()
      await worker.close()
    }
  })
})

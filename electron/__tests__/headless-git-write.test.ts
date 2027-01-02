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

// T1212 (PLAN-081): fetch / pull / push on headless — the same module, over wss, against a file:// bare
// remote in a temp dir (no network). Helper capabilities are refused before the handler.
const REMOTE_CHANNELS = ['git:sync-state', 'git:fetch', 'git:pull', 'git:push', 'git:remote-progress', 'git:cancel', 'git:abort-operation'] as const

describe('git fetch / pull / push on headless (T1212)', { timeout: 60_000 }, () => {
  let base: string
  let clone: string

  beforeAll(() => {
    base = fs.mkdtempSync(path.join(os.tmpdir(), 'bat-t1212-headless-'))
    const bare = path.join(base, 'remote.git')
    execFileSync('git', ['init', '-q', '--bare', bare], { timeout: 10_000, windowsHide: true })
    // Git for Windows 2.56 reads `file:///C:/…` as `/C:/…`; `file://C:/…` works
    const url = process.platform === 'win32' ? `file://${bare.replace(/\\/g, '/')}` : `file://${bare}`
    clone = path.join(base, 'clone')
    execFileSync('git', ['clone', '-q', url, clone], { timeout: 10_000, windowsHide: true })
    const g = (...args: string[]) => execFileSync('git', ['-C', clone, ...args], { encoding: 'utf-8', timeout: 10_000, windowsHide: true })
    g('config', 'user.name', 't1212')
    g('config', 'user.email', 't1212@localhost')
    g('config', 'commit.gpgsign', 'false')
    g('switch', '-q', '-c', 'main')
    fs.writeFileSync(path.join(clone, 'h.txt'), 'h\n')
    g('add', 'h.txt')
    g('commit', '-q', '-m', 'headless base')
  })

  afterAll(() => {
    if (base) fs.rmSync(base, { recursive: true, force: true, maxRetries: 5 })
  })

  it('are proxied and not listed unsupported; cwd is path-aware, op id channels are not', () => {
    for (const channel of REMOTE_CHANNELS) {
      expect(PROXIED_CHANNELS.has(channel), channel).toBe(true)
      expect(HEADLESS_UNSUPPORTED[channel], channel).toBeUndefined()
      expect(PATH_AWARE_CHANNELS.has(channel), channel).toBe(!['git:remote-progress', 'git:cancel'].includes(channel))
    }
  })

  it('sync-state → publish (push -u) → fetch → sync-state over wss', async () => {
    expect(await harness.invoke('git:sync-state', clone)).toMatchObject({ ok: true, branch: 'main', upstream: null, remotes: ['origin'] })
    expect(await harness.invoke('git:push', clone, { opId: 't1212-headless-1' })).toMatchObject({ ok: false, reason: 'no-upstream' })
    expect(await harness.invoke('git:push', clone, { opId: 't1212-headless-2', publish: { remote: 'origin' } }))
      .toMatchObject({ ok: true, op: 'push', state: { upstream: 'origin/main', ahead: 0, behind: 0 } })
    expect(await harness.invoke('git:fetch', clone, { opId: 't1212-headless-3' })).toMatchObject({ ok: true, op: 'fetch' })
    expect(await harness.invoke('git:remote-progress', 't1212-headless-3')).toMatchObject({ ok: false, code: 'NOT_FOUND' })
    expect(await harness.invoke('git:cancel', 't1212-headless-3')).toMatchObject({ ok: false, code: 'NOT_FOUND' })
  })

  it('tower and worker helper capabilities cannot invoke them', async () => {
    const towerId = `t1212-tower-${process.pid}`
    const workerId = `t1212-worker-${process.pid}`
    const tower = await connectHeadlessClient({ port: harness.port, token: registry.issue(towerId), fingerprint: harness.fingerprint })
    const worker = await connectHeadlessClient({ port: harness.port, token: registry.issue(workerId, { towerId }), fingerprint: harness.fingerprint })
    try {
      for (const channel of REMOTE_CHANNELS) {
        const args = channel === 'git:remote-progress' || channel === 'git:cancel' ? ['t1212-helper-op'] : [clone, { opId: 't1212-helper-op' }]
        await expect(tower.invoke(channel, ...args)).rejects.toThrow(/^Forbidden: channel-not-allowed$/)
        await expect(worker.invoke(channel, ...args)).rejects.toThrow(/^Forbidden: channel-not-allowed$/)
      }
    } finally {
      await tower.close()
      await worker.close()
    }
  })
})

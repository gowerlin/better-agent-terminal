// @vitest-environment node
/**
 * T1220 / BUG-292: locale of the Git panel's git children.
 *
 * On Linux the child_process fd guard (T0807) runs every child through `/bin/bash`; with
 * `LC_ALL=en_US.UTF-8` on a host that lacks that locale (WSL Ubuntu 24.04) bash printed
 * `setlocale: LC_ALL: cannot change locale` into every git error. Linux now gets `C.UTF-8`;
 * win32 / darwin keep upstream's `en_US.UTF-8`, and no other env key changes.
 */
import { EventEmitter } from 'events'
import { afterEach, describe, expect, it, vi } from 'vitest'

const { spawnCalls } = vi.hoisted(() => ({ spawnCalls: [] as Array<{ file: string; args: string[]; options: { env?: NodeJS.ProcessEnv } }> }))

vi.mock('child_process', async importOriginal => {
  const real = await importOriginal<typeof import('child_process')>()
  const spawn = (file: string, args: string[], options: { env?: NodeJS.ProcessEnv }) => {
    spawnCalls.push({ file, args, options })
    const child = new EventEmitter() as EventEmitter & { stdin: null; stdout: null; stderr: null }
    child.stdin = null
    child.stdout = null
    child.stderr = null
    return child
  }
  return { ...real, spawn, default: { ...real, spawn } }
})

import { Git, gitChildLocale } from '../git/vscode-git/git'

afterEach(() => {
  spawnCalls.length = 0
})

describe('gitChildLocale (T1220)', () => {
  it('linux -> C.UTF-8', () => {
    expect(gitChildLocale('linux')).toBe('C.UTF-8')
  })

  it.each(['win32', 'darwin'] as const)('%s -> en_US.UTF-8 (unchanged)', platform => {
    expect(gitChildLocale(platform)).toBe('en_US.UTF-8')
  })

  it('defaults to the platform this process runs on', () => {
    expect(gitChildLocale()).toBe(gitChildLocale(process.platform))
  })
})

describe('Git.spawn env (T1220)', () => {
  function spawnEnv(options: { env?: Record<string, string>; baseEnv?: NodeJS.ProcessEnv; callEnv?: Record<string, string> }) {
    const git = new Git({
      gitPath: 'git',
      userAgent: 'test',
      version: '2.50.0',
      env: options.env,
      baseEnv: () => options.baseEnv ?? {},
    })
    git.spawn(['status'], options.callEnv ? { env: options.callEnv } : {})
    expect(spawnCalls).toHaveLength(1)
    return spawnCalls[0].options.env!
  }

  it('LC_ALL / LANG follow gitChildLocale(process.platform)', () => {
    const env = spawnEnv({})
    const locale = gitChildLocale(process.platform)
    expect(env.LC_ALL).toBe(locale)
    expect(env.LANG).toBe(locale)
  })

  it.each([
    ['linux', 'C.UTF-8'],
    ['win32', 'en_US.UTF-8'],
    ['darwin', 'en_US.UTF-8'],
  ] as const)('host %s -> LC_ALL / LANG %s', (platform, expected) => {
    const original = Object.getOwnPropertyDescriptor(process, 'platform')!
    Object.defineProperty(process, 'platform', { ...original, value: platform })
    try {
      const env = spawnEnv({ baseEnv: { LANG: 'en_US.UTF-8' } })
      expect([env.LC_ALL, env.LANG]).toEqual([expected, expected])
    } finally {
      Object.defineProperty(process, 'platform', original)
    }
  })

  it('overrides inherited / per-call locales, as upstream did', () => {
    const env = spawnEnv({
      baseEnv: { LANG: 'zh_TW.UTF-8', LC_ALL: 'zh_TW.UTF-8' },
      callEnv: { LANG: 'de_DE.UTF-8', LC_ALL: 'de_DE.UTF-8' },
    })
    expect(env.LC_ALL).toBe(gitChildLocale(process.platform))
    expect(env.LANG).toBe(gitChildLocale(process.platform))
  })

  it('leaves every other key as before', () => {
    const env = spawnEnv({
      baseEnv: { PATH: '/usr/bin', HOME: '/home/u', GIT_INDEX_FILE: '/tmp/index' },
      env: { GIT_SSH_COMMAND: 'ssh -o BatchMode=yes' },
      callEnv: { GIT_ASKPASS: '/askpass.sh' },
    })
    const { LC_ALL, LANG, ...rest } = env
    expect([LC_ALL, LANG]).toEqual([gitChildLocale(process.platform), gitChildLocale(process.platform)])
    expect(rest).toEqual({
      PATH: '/usr/bin',
      HOME: '/home/u',
      GIT_SSH_COMMAND: 'ssh -o BatchMode=yes',
      GIT_ASKPASS: '/askpass.sh',
      VSCODE_GIT_COMMAND: 'status',
      LANGUAGE: 'en',
      GIT_PAGER: 'cat',
      GIT_TERMINAL_PROMPT: '0',
    })
  })
})

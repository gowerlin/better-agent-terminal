// T1147 (PLAN-078 W0): the hint about an Anthropic API key inherited from BAT's environment.
import { readFileSync } from 'fs'
import { join } from 'path'
import { describe, expect, it } from 'vitest'
import {
  INHERITED_API_KEY_HINT_IPC,
  INHERITED_API_KEY_NAMES,
  createInheritedApiKeyHint,
  findInheritedApiKeyNames,
  inheritedApiKeyLogLine,
  registerInheritedApiKeyHintHandler,
} from '../inherited-api-key-hint'

// Built at run time (PLAN-078 principle 5): no key-looking string sits in the source.
const FAKE_KEY = [['sk', 'ant', 'api03'].join('-'), 'Zq8_'.repeat(20)].join('-')
const FAKE_TOKEN = 'Wv3-'.repeat(12)

describe('findInheritedApiKeyNames', () => {
  it('lists the names set to a non-blank value, in a fixed order', () => {
    expect(findInheritedApiKeyNames({})).toEqual([])
    expect(findInheritedApiKeyNames({ ANTHROPIC_API_KEY: FAKE_KEY })).toEqual(['ANTHROPIC_API_KEY'])
    expect(findInheritedApiKeyNames({ ANTHROPIC_AUTH_TOKEN: FAKE_TOKEN, ANTHROPIC_API_KEY: FAKE_KEY }))
      .toEqual(['ANTHROPIC_API_KEY', 'ANTHROPIC_AUTH_TOKEN'])
  })

  it('ignores empty / blank values and other variables', () => {
    expect(findInheritedApiKeyNames({ ANTHROPIC_API_KEY: '', ANTHROPIC_AUTH_TOKEN: '  ' })).toEqual([])
    expect(findInheritedApiKeyNames({ OPENAI_API_KEY: FAKE_KEY, ANTHROPIC_BASE_URL: 'https://example.invalid' })).toEqual([])
  })

  it('covers exactly the two credential variables', () => {
    expect([...INHERITED_API_KEY_NAMES]).toEqual(['ANTHROPIC_API_KEY', 'ANTHROPIC_AUTH_TOKEN'])
  })
})

describe('createInheritedApiKeyHint', () => {
  it('logs one line with the names only, never the value', () => {
    const lines: string[] = []
    const hint = createInheritedApiKeyHint({ ANTHROPIC_API_KEY: FAKE_KEY, ANTHROPIC_AUTH_TOKEN: FAKE_TOKEN }, l => lines.push(l))
    expect(lines).toEqual(['[api-key-hint] inherited: ANTHROPIC_API_KEY, ANTHROPIC_AUTH_TOKEN'])
    expect(hint.names).toEqual(['ANTHROPIC_API_KEY', 'ANTHROPIC_AUTH_TOKEN'])
    const all = lines.join('\n') + JSON.stringify(hint.claim(true))
    for (const secret of [FAKE_KEY, FAKE_TOKEN, FAKE_KEY.slice(-20), FAKE_TOKEN.slice(-8), String(FAKE_KEY.length)]) {
      expect(all).not.toContain(secret)
    }
  })

  it('logs nothing and never hands out a hint when no variable is set', () => {
    const lines: string[] = []
    const hint = createInheritedApiKeyHint({ PATH: '/usr/bin' }, l => lines.push(l))
    expect(lines).toEqual([])
    expect(inheritedApiKeyLogLine(hint.names)).toBeNull()
    expect(hint.claim(true)).toBeNull()
  })

  it('hands the names to the first local window only', () => {
    const lines: string[] = []
    const hint = createInheritedApiKeyHint({ ANTHROPIC_API_KEY: FAKE_KEY }, l => lines.push(l))
    expect(hint.claim(false)).toBeNull() // a remote-profile window does not use it up
    expect(hint.claim(true)).toEqual(['ANTHROPIC_API_KEY'])
    expect(hint.claim(true)).toBeNull()
    expect(lines).toEqual(['[api-key-hint] inherited: ANTHROPIC_API_KEY', '[api-key-hint] hint handed to a window'])
  })
})

describe('registerInheritedApiKeyHintHandler', () => {
  it('answers api-key-hint:claim with the sender check main passes in', async () => {
    const handlers = new Map<string, (event: { sender: unknown }) => unknown>()
    const hint = createInheritedApiKeyHint({ ANTHROPIC_AUTH_TOKEN: FAKE_TOKEN }, () => {})
    const local = { id: 'local' }
    registerInheritedApiKeyHintHandler({ handle: (ch, l) => { handlers.set(ch, l) } }, hint, async sender => sender === local)
    const claim = handlers.get(INHERITED_API_KEY_HINT_IPC.claim)!
    expect(await claim({ sender: { id: 'remote' } })).toBeNull()
    expect(await claim({ sender: local })).toEqual(['ANTHROPIC_AUTH_TOKEN'])
    expect(await claim({ sender: local })).toBeNull()
  })
})

describe('source guards', () => {
  const src = readFileSync(join(__dirname, '..', 'inherited-api-key-hint.ts'), 'utf8')

  it('does not import electron and reads no env at import time', () => {
    expect(src).not.toMatch(/from ['"]electron['"]/)
    expect(src).not.toMatch(/^(?:const|let|var)[^\n]*process\.env/m)
    expect(src).not.toContain('getPath(')
  })

  it('main.ts wires it after app ready with process.env and the local-window check', () => {
    const main = readFileSync(join(__dirname, '..', 'main.ts'), 'utf8')
    expect(main).toMatch(/registerInheritedApiKeyHintHandler\(ipcMain, createInheritedApiKeyHint\(process\.env,/)
    expect(main).toContain('senderIsLocalWindow(sender as Electron.WebContents)')
    // registered next to the other once-per-start hints, inside whenReady (after the font check)
    expect(main.indexOf('registerInheritedApiKeyHintHandler(ipcMain')).toBeGreaterThan(main.indexOf('startLinuxFontCheck()'))
  })
})

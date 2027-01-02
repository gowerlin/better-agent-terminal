// @vitest-environment node
/**
 * T1214 (PLAN-081): electron/git-commit-message.ts with a FAKE SDK — 🔴 no test calls the real Claude or sends an
 * API request. Prompt assembly (examples, cut diff, masking), SDK options (no tools, one turn, no settings, temp cwd,
 * no API key), timeout / cancel, error results, the log line, and source guards on main.ts wiring.
 */
import * as fs from 'fs'
import * as path from 'path'
import { describe, expect, it } from 'vitest'
import {
  GIT_AI_MODEL, GIT_AI_SYSTEM_PROMPT, buildCommitMessagePrompt, cleanCommitMessage, createCommitMessageGenerator,
  formatGitAiLog, sanitizeCommitContext, type CommitMessageDeps, type GitAiQueryFn,
} from '../git-commit-message'
import { redactTerminalSecrets } from '../../src/lib/terminal-output-redaction'

const ROOT = path.resolve(__dirname, '..', '..')
const read = (rel: string) => fs.readFileSync(path.join(ROOT, rel), 'utf8')
const redact = (t: string) => redactTerminalSecrets(t).text
// built at run time so no key-shaped literal sits in the source (PLAN-078 rule 5)
const FAKE_KEY = ['sk', 'ant', 'api03', 'Z'.repeat(40)].join('-')

const CONTEXT = {
  ok: true,
  files: [{ path: 'src/a.ts', added: 3, deleted: 1, binary: false }, { path: 'img.png', added: 0, deleted: 0, binary: true }],
  filesTruncated: false,
  diff: `diff --git a/src/a.ts b/src/a.ts\n+const token = "${FAKE_KEY}"\n`,
  truncated: true,
  recentSubjects: ['feat: add X (T1)', 'fix: Y'],
}

type Call = { prompt: string; options: Record<string, unknown> }

function fakeQuery(messages: unknown[] | ((opts: Record<string, unknown>) => AsyncIterable<unknown>), calls: Call[], closed: { n: number }): GitAiQueryFn {
  return (args) => {
    calls.push(args)
    const iterable = typeof messages === 'function'
      ? messages(args.options)
      : (async function* () { for (const m of messages) yield m })()
    return Object.assign(iterable, { close: () => { closed.n++ } })
  }
}

function makeDeps(query: GitAiQueryFn, over: Partial<CommitMessageDeps> = {}) {
  const lines: string[] = []
  const temp = { made: 0, removed: [] as string[] }
  const spawnCalls: Array<{ electronRunAsNode: boolean }> = []
  const deps: CommitMessageDeps = {
    loadQuery: async () => query,
    resolveRuntime: async () => ({ source: 'embedded', path: '/fake/claude' }),
    spawnEnv: (_r, opts) => { spawnCalls.push(opts); return { env: { PATH: '/bin', ELECTRON_RUN_AS_NODE: opts.electronRunAsNode ? '1' : undefined } } },
    nodeExecutable: () => 'node',
    electronFallback: () => true,
    makeTempDir: async () => { temp.made++; return '/tmp/bat-git-ai-test' },
    removeTempDir: async dir => { temp.removed.push(dir) },
    redact,
    now: (() => { let t = 0; return () => (t += 5) })(),
    log: l => lines.push(l),
    ...over,
  }
  return { deps, lines, temp, spawnCalls }
}

const success = (result: string) => [
  { type: 'system', subtype: 'init' },
  { type: 'assistant', message: { content: [{ type: 'text', text: result }] } },
  { type: 'result', subtype: 'success', is_error: false, result },
]

describe('git-commit-message prompt (T1214)', () => {
  it('uses the recent subjects as examples, lists files, masks the diff and says it was cut', () => {
    const ctx = sanitizeCommitContext(CONTEXT)!
    const prompt = buildCommitMessagePrompt(ctx, redact)
    expect(prompt).toContain('- feat: add X (T1)')
    expect(prompt).toContain('- fix: Y')
    expect(prompt).toContain('src/a.ts (+3 -1)')
    expect(prompt).toContain('img.png (binary)')
    expect(prompt).toContain('(cut: only the first part is shown)')
    expect(prompt).not.toContain(FAKE_KEY)
    expect(prompt).toContain('diff --git a/src/a.ts b/src/a.ts')
  })

  it('no examples / no text diff wording; subjects masked too', () => {
    const ctx = sanitizeCommitContext({ ...CONTEXT, diff: '', truncated: false, recentSubjects: [`leak ${FAKE_KEY}`] })!
    const prompt = buildCommitMessagePrompt(ctx, redact)
    expect(prompt).not.toContain(FAKE_KEY)
    expect(prompt).toContain('No text diff')
    const none = buildCommitMessagePrompt(sanitizeCommitContext({ ...CONTEXT, recentSubjects: [] })!, redact)
    expect(none).toContain('no earlier commits')
  })

  it('the system prompt asks for the repository style, message only', () => {
    expect(GIT_AI_SYSTEM_PROMPT).toMatch(/Match the language, tone and format of the recent commit subjects/)
    expect(GIT_AI_SYSTEM_PROMPT).toMatch(/Output only the commit message/)
  })

  it('sanitizeCommitContext refuses bad shapes', () => {
    expect(sanitizeCommitContext(null)).toBeNull()
    expect(sanitizeCommitContext({ ...CONTEXT, ok: false })).toBeNull()
    expect(sanitizeCommitContext({ ...CONTEXT, diff: 'x'.repeat(70_000) })).toBeNull()
    expect(sanitizeCommitContext({ ...CONTEXT, files: [{ path: '', added: 0, deleted: 0 }] })).toBeNull()
    expect(sanitizeCommitContext({ ...CONTEXT, files: [{ path: 'a', added: -1, deleted: 0 }] })).toBeNull()
    expect(sanitizeCommitContext({ ...CONTEXT, recentSubjects: new Array(21).fill('x') })).toBeNull()
  })

  it('cleanCommitMessage strips fences and quotes', () => {
    expect(cleanCommitMessage('```\nfeat: x\n\nbody\n```')).toBe('feat: x\n\nbody')
    expect(cleanCommitMessage('"fix: y"\r\n')).toBe('fix: y')
    expect(cleanCommitMessage('a\n\n\n\nb')).toBe('a\n\nb')
  })

  it('formatGitAiLog has only ms, result, bytes, truncated', () => {
    expect(formatGitAiLog(12.4, 'ok', 100, true)).toBe('[git-ai] commit-message 12ms ok bytes=100 truncated=true')
  })
})

describe('git-commit-message generator (T1214, fake SDK)', () => {
  it('one turn, no tools, no settings, temp cwd, Haiku, env from spawnEnv without an API key; fills the message', async () => {
    const calls: Call[] = []
    const closed = { n: 0 }
    const { deps, lines, temp, spawnCalls } = makeDeps(fakeQuery(success('feat: add token check'), calls, closed))
    const gen = createCommitMessageGenerator(deps)
    const result = await gen.generate('w1', 'req-00000001', CONTEXT)
    expect(result).toEqual({ ok: true, message: 'feat: add token check' })
    expect(calls).toHaveLength(1)
    const o = calls[0].options
    expect(o).toMatchObject({
      cwd: '/tmp/bat-git-ai-test', model: GIT_AI_MODEL, maxTurns: 1, tools: [], allowedTools: [], mcpServers: {},
      strictMcpConfig: true, plugins: [], skills: [], settingSources: [], persistSession: false,
      systemPrompt: GIT_AI_SYSTEM_PROMPT, pathToClaudeCodeExecutable: '/fake/claude', executable: 'node',
    })
    expect(GIT_AI_MODEL).toBe('claude-haiku-5-5')
    expect((o.env as Record<string, string | undefined>).ELECTRON_RUN_AS_NODE).toBe('1')
    expect(spawnCalls).toEqual([{ electronRunAsNode: true }])
    expect(Object.keys(spawnCalls[0])).not.toContain('apiKey')
    expect(JSON.stringify(o.env)).not.toMatch(/ANTHROPIC_API_KEY/)
    expect(await (o.canUseTool as () => Promise<{ behavior: string }>)()).toMatchObject({ behavior: 'deny' })
    expect(calls[0].prompt).not.toContain(FAKE_KEY)
    expect(temp).toEqual({ made: 1, removed: ['/tmp/bat-git-ai-test'] })
    expect(closed.n).toBe(1)
    expect(lines).toHaveLength(1)
    expect(lines[0]).toMatch(/^\[git-ai\] commit-message \d+ms ok bytes=\d+ truncated=true$/)
    expect(lines[0]).not.toContain('feat')
    expect(lines[0]).not.toContain('src/a.ts')
  })

  it('invalid request id / context → INVALID_ARGS; no staged file → NOTHING_STAGED; no SDK call', async () => {
    const calls: Call[] = []
    const { deps } = makeDeps(fakeQuery(success('x'), calls, { n: 0 }))
    const gen = createCommitMessageGenerator(deps)
    expect(await gen.generate('w1', 'bad id!', CONTEXT)).toEqual({ ok: false, code: 'INVALID_ARGS' })
    expect(await gen.generate('w1', 'req-00000001', { ok: true })).toEqual({ ok: false, code: 'INVALID_ARGS' })
    expect(await gen.generate('w1', 'req-00000001', { ...CONTEXT, files: [] })).toEqual({ ok: false, code: 'NOTHING_STAGED' })
    expect(calls).toHaveLength(0)
  })

  it('an error result → CLAUDE_ERROR with the masked, cut detail (for classifyClaudeError)', async () => {
    const calls: Call[] = []
    const msg = `API Error: 400 {"error_code":"claude_code_version_too_old"} ${FAKE_KEY}`
    const { deps } = makeDeps(fakeQuery([{ type: 'result', subtype: 'success', is_error: true, result: msg }], calls, { n: 0 }))
    const r = await createCommitMessageGenerator(deps).generate('w1', 'req-00000001', CONTEXT)
    expect(r.ok).toBe(false)
    if (r.ok) return
    expect(r.code).toBe('CLAUDE_ERROR')
    expect(r.detail).toContain('claude_code_version_too_old')
    expect(r.detail).not.toContain(FAKE_KEY)
  })

  it('a thrown SDK error → CLAUDE_ERROR; an empty answer → EMPTY_RESULT', async () => {
    const throwing: GitAiQueryFn = () => { throw new Error('spawn failed: Not logged in · Please run /login') }
    const r1 = await createCommitMessageGenerator(makeDeps(throwing).deps).generate('w1', 'req-00000001', CONTEXT)
    expect(r1).toMatchObject({ ok: false, code: 'CLAUDE_ERROR' })
    const r2 = await createCommitMessageGenerator(makeDeps(fakeQuery(success('   '), [], { n: 0 })).deps).generate('w1', 'req-00000001', CONTEXT)
    expect(r2).toEqual({ ok: false, code: 'EMPTY_RESULT' })
  })

  function hanging(): (opts: Record<string, unknown>) => AsyncIterable<unknown> {
    return (opts) => (async function* () {
      const ac = opts.abortController as AbortController
      await new Promise<void>((resolve) => ac.signal.addEventListener('abort', () => resolve()))
      throw new Error('aborted')
    })()
  }

  it('timeout → TIMEOUT (the SDK abort controller fires)', async () => {
    const { deps, temp } = makeDeps(fakeQuery(hanging(), [], { n: 0 }), { timeoutMs: 20 })
    const r = await createCommitMessageGenerator(deps).generate('w1', 'req-00000001', CONTEXT)
    expect(r).toEqual({ ok: false, code: 'TIMEOUT' })
    expect(temp.removed).toHaveLength(1)
  })

  it('cancel by the same window → CANCELLED; another window / id cannot cancel; one request per window (BUSY)', async () => {
    const { deps } = makeDeps(fakeQuery(hanging(), [], { n: 0 }))
    const gen = createCommitMessageGenerator(deps)
    const pending = gen.generate('w1', 'req-00000001', CONTEXT)
    await new Promise(r => setTimeout(r, 5))
    expect(await gen.generate('w1', 'req-00000002', CONTEXT)).toEqual({ ok: false, code: 'BUSY' })
    expect(gen.cancel('w2', 'req-00000001')).toBe(false)
    expect(gen.cancel('w1', 'req-other')).toBe(false)
    expect(gen.cancel('w1', 'req-00000001')).toBe(true)
    expect(await pending).toEqual({ ok: false, code: 'CANCELLED' })
    // the window is free again
    expect(gen.cancel('w1', 'req-00000001')).toBe(false)
  })

  it('disposeOwner ends the window request', async () => {
    const { deps } = makeDeps(fakeQuery(hanging(), [], { n: 0 }))
    const gen = createCommitMessageGenerator(deps)
    const pending = gen.generate('w9', 'req-00000009', CONTEXT)
    await new Promise(r => setTimeout(r, 5))
    gen.disposeOwner('w9')
    expect(await pending).toEqual({ ok: false, code: 'CANCELLED' })
  })
})

describe('git-commit-message source guards (T1214)', () => {
  const mod = read('electron/git-commit-message.ts')
  const main = read('electron/main.ts')

  it('the module never writes the global process.env, imports no electron, passes no API key', () => {
    expect(mod).not.toMatch(/process\.env\s*(\.[A-Za-z_]+|\[[^\]]+\])\s*=/)
    expect(mod).not.toMatch(/Object\.assign\(\s*process\.env/)
    expect(mod).not.toMatch(/from 'electron'/)
    expect(mod).not.toMatch(/apiKey\s*:/)
    expect(mod).not.toMatch(/creditEnv|apiCreditEnv|ANTHROPIC_API_KEY/)
    expect(mod).not.toMatch(/logger\.|console\./)
  })

  it('main.ts wires git-ai:* with ipcMain.handle only (local), sdkSpawnEnv without apiKey, not registerHandler', () => {
    expect(main).toMatch(/ipcMain\.handle\('git-ai:commit-message'/)
    expect(main).toMatch(/ipcMain\.handle\('git-ai:cancel'/)
    expect(main).not.toMatch(/register(?:Handler)?\(\s*'git-ai:/)
    const wiring = main.slice(main.indexOf('createCommitMessageGenerator({'), main.indexOf("ipcMain.handle('git-ai:commit-message'"))
    expect(wiring).toMatch(/sdkSpawnEnv\(runtime as Parameters<typeof sdkSpawnEnv>\[0\], opts\)/)
    expect(wiring).not.toMatch(/apiKey|creditEnv|apiCreditKeyStore/)
  })
})

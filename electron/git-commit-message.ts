/**
 * T1214 (PLAN-081): the Git panel's "AI commit message" — Claude writes a message from the staged changes.
 * docs/agent-guide/git-write-operations.md「AI 產生 commit 訊息」.
 *
 * Flow: the window reads `git:commit-context(cwd)` on its host (proxied, so a remote window reads the remote repo),
 * then calls the local IPC `git-ai:commit-message(requestId, context)`; this module runs one Claude Agent SDK
 * `query` in the LOCAL main process and returns the text. The window fills the commit box with it (never commits).
 *
 * 🔴 Account: the same subscription login as the Claude panel (embedded / system claude via `resolveClaudeRuntime`).
 *    No API credit key is read or passed (`spawnEnv` is called without `apiKey`, D1180 ①).
 * 🔴 One turn, no tools: `maxTurns: 1`, `tools: []`, `allowedTools: []`, every tool request denied, no MCP
 *    (`mcpServers: {}` + `strictMcpConfig`), no plugins / skills, `settingSources: []` (no user / project settings,
 *    hooks or CLAUDE.md), `persistSession: false`, `cwd` = a fresh temp directory (never the repository), model Haiku.
 * 🔴 `ELECTRON_RUN_AS_NODE` only through the SDK `options.env` (`spawnEnv` = `sdkSpawnEnv`), never the global `process.env`.
 * 🔴 The diff and the subjects go through `redact` (`redactTerminalSecrets`) before they are put in the prompt.
 * 🔴 Logging: only `[git-ai] commit-message <ms>ms <result> bytes=<n> truncated=<bool>` — never the diff, a subject,
 *    a path or the message; nothing is written to disk or settings.
 * No `electron` import: main.ts wires the real deps, tests pass a fake SDK.
 */
import type { GitAiCommitMessageCode, GitAiCommitMessageResult } from '../src/components/git-panel/git-write-types'

/** D1180 ③: Haiku (`BAT_BUILTIN_MODELS`). */
export const GIT_AI_MODEL = 'claude-haiku-5-5'
/** One request ends after this long (the CLI process is ended). */
export const GIT_AI_TIMEOUT_MS = 60_000
export const GIT_AI_REQUEST_ID_RE = /^[A-Za-z0-9_-]{8,64}$/
/** The context the window sends is refused past these (the host already cuts to 60,000 / 20 / 300). */
export const GIT_AI_CONTEXT_DIFF_MAX_CHARS = 64_000
export const GIT_AI_CONTEXT_SUBJECTS_MAX = 20
export const GIT_AI_CONTEXT_FILES_MAX = 300
export const GIT_AI_SUBJECT_MAX_CHARS = 200
export const GIT_AI_PATH_MAX_CHARS = 4_096
/** The message returned is cut to this many characters. */
export const GIT_AI_MESSAGE_MAX_CHARS = 8_000
/** `detail` of `CLAUDE_ERROR` is cut to this many characters. */
export const GIT_AI_DETAIL_MAX_CHARS = 600

export interface CommitContextInput {
  files: Array<{ path: string; added: number; deleted: number; binary: boolean }>
  filesTruncated: boolean
  diff: string
  truncated: boolean
  recentSubjects: string[]
}

/** A `git:commit-context` result from the window → the checked input, or null when the shape is wrong. */
export function sanitizeCommitContext(raw: unknown): CommitContextInput | null {
  if (!raw || typeof raw !== 'object') return null
  const r = raw as Record<string, unknown>
  if (r.ok !== true || typeof r.diff !== 'string' || r.diff.length > GIT_AI_CONTEXT_DIFF_MAX_CHARS) return null
  if (!Array.isArray(r.files) || r.files.length > GIT_AI_CONTEXT_FILES_MAX) return null
  if (!Array.isArray(r.recentSubjects) || r.recentSubjects.length > GIT_AI_CONTEXT_SUBJECTS_MAX) return null
  const files: CommitContextInput['files'] = []
  for (const f of r.files) {
    if (!f || typeof f !== 'object') return null
    const e = f as Record<string, unknown>
    if (typeof e.path !== 'string' || !e.path || e.path.length > GIT_AI_PATH_MAX_CHARS || e.path.includes('\0')) return null
    const count = (v: unknown) => (typeof v === 'number' && Number.isInteger(v) && v >= 0 ? v : null)
    const added = count(e.added)
    const deleted = count(e.deleted)
    if (added === null || deleted === null) return null
    files.push({ path: e.path, added, deleted, binary: e.binary === true })
  }
  const recentSubjects: string[] = []
  for (const s of r.recentSubjects) {
    if (typeof s !== 'string') return null
    const t = s.replace(/[\r\n]+/g, ' ').trim().slice(0, GIT_AI_SUBJECT_MAX_CHARS)
    if (t) recentSubjects.push(t)
  }
  return { files, filesTruncated: r.filesTruncated === true, diff: r.diff, truncated: r.truncated === true, recentSubjects }
}

/** The system prompt: what to write, and that the repository's own style wins (D1180 ②). */
export const GIT_AI_SYSTEM_PROMPT = [
  'You write one git commit message for the staged changes the user gives you.',
  'Output only the commit message: no preamble, no explanation, no quotes, no Markdown code fences.',
  'First line: a subject of at most about 72 characters. If the change needs it, add a blank line and a short body.',
  'Match the language, tone and format of the recent commit subjects of this repository (for example a prefix such as',
  '"feat:" or a ticket id only when the examples use one). When there are no examples, write a plain English subject',
  'in the imperative mood.',
  'Describe what changed and why, based only on the diff. Do not invent issue numbers, names or facts.',
  'The diff may be cut; describe what you can see.',
].join(' ')

/** The user prompt: examples, file summary, diff (diff and subjects already masked by `redact`). */
export function buildCommitMessagePrompt(ctx: CommitContextInput, redact: (text: string) => string): string {
  const parts: string[] = []
  if (ctx.recentSubjects.length > 0) {
    parts.push(`Recent commit subjects of this repository (newest first, style examples):\n${ctx.recentSubjects.map(s => `- ${redact(s)}`).join('\n')}`)
  } else {
    parts.push('This repository has no earlier commits to copy the style from.')
  }
  const summary = ctx.files.map(f => (f.binary ? `${f.path} (binary)` : `${f.path} (+${f.added} -${f.deleted})`))
  if (ctx.filesTruncated) summary.push('… more files not listed')
  parts.push(`Staged files:\n${summary.join('\n')}`)
  if (ctx.diff) {
    parts.push(`Staged diff${ctx.truncated ? ' (cut: only the first part is shown)' : ''}:\n<diff>\n${redact(ctx.diff)}\n</diff>`)
  } else {
    parts.push(ctx.truncated ? 'The staged diff is too large to show; use the file list.' : 'No text diff (binary or mode changes only).')
  }
  parts.push('Write the commit message now.')
  return parts.join('\n\n')
}

/** The model's text → the message: fences / surrounding quotes removed, trimmed, line endings `\n`, cut. */
export function cleanCommitMessage(text: string): string {
  let t = text.replace(/\r\n?/g, '\n').trim()
  const fence = /^```[^\n]*\n([\s\S]*?)\n?```$/.exec(t)
  if (fence) t = fence[1].trim()
  if (t.length >= 2 && ((t.startsWith('"') && t.endsWith('"')) || (t.startsWith("'") && t.endsWith("'"))) && !t.slice(1, -1).includes('\n')) {
    t = t.slice(1, -1).trim()
  }
  t = t.replace(/\n{3,}/g, '\n\n')
  return t.length > GIT_AI_MESSAGE_MAX_CHARS ? t.slice(0, GIT_AI_MESSAGE_MAX_CHARS) : t
}

/** The one log line. 🔴 Nothing else. */
export function formatGitAiLog(ms: number, result: 'ok' | GitAiCommitMessageCode, bytes: number, truncated: boolean): string {
  return `[git-ai] commit-message ${Math.round(ms)}ms ${result} bytes=${bytes} truncated=${truncated}`
}

/** The subset of the SDK `query` this module uses (tests pass a fake). */
export type GitAiQueryFn = (args: { prompt: string; options: Record<string, unknown> }) => AsyncIterable<unknown> & { close?: () => void }

export interface GitAiRuntime {
  source: string
  path?: string | null
}

export interface CommitMessageDeps {
  loadQuery: () => Promise<GitAiQueryFn>
  /** `resolveClaudeRuntime(getRuntimeSettingsSnapshot())` — the panel's runtime. */
  resolveRuntime: () => Promise<GitAiRuntime>
  /** `sdkSpawnEnv(runtime, { electronRunAsNode })` — 🔴 called without `apiKey`. */
  spawnEnv: (runtime: GitAiRuntime, opts: { electronRunAsNode: boolean }) => { env?: Record<string, string | undefined> }
  nodeExecutable: () => string
  electronFallback: () => boolean
  makeTempDir: () => Promise<string>
  removeTempDir: (dir: string) => Promise<void>
  /** `redactTerminalSecrets`. */
  redact: (text: string) => string
  now: () => number
  log: (line: string) => void
  timeoutMs?: number
}

interface Running {
  controller: AbortController
  cancelled: boolean
  timedOut: boolean
}

export interface CommitMessageGenerator {
  /** `owner` = the asking window; one request per window at a time. */
  generate(owner: string, requestId: unknown, context: unknown): Promise<GitAiCommitMessageResult>
  /** Ends `owner`'s request with that id; false when none is running. */
  cancel(owner: string, requestId: unknown): boolean
  /** The window went away: end its request. */
  disposeOwner(owner: string): void
}

function textOfAssistant(msg: Record<string, unknown>): string {
  const content = (msg.message as { content?: unknown } | undefined)?.content
  if (!Array.isArray(content)) return ''
  return content
    .filter((b): b is { type: 'text'; text: string } => !!b && typeof b === 'object' && (b as { type?: unknown }).type === 'text' && typeof (b as { text?: unknown }).text === 'string')
    .map(b => b.text)
    .join('')
}

export function createCommitMessageGenerator(deps: CommitMessageDeps): CommitMessageGenerator {
  const running = new Map<string, { requestId: string; state: Running }>()
  const timeoutMs = deps.timeoutMs ?? GIT_AI_TIMEOUT_MS

  function errorDetail(text: string): string {
    const masked = deps.redact(text).trim()
    return masked.length > GIT_AI_DETAIL_MAX_CHARS ? `${masked.slice(0, GIT_AI_DETAIL_MAX_CHARS)}…` : masked
  }

  async function run(ctx: CommitContextInput, state: Running): Promise<GitAiCommitMessageResult> {
    const prompt = buildCommitMessagePrompt(ctx, deps.redact)
    const query = await deps.loadQuery()
    const runtime = await deps.resolveRuntime()
    const electronFallback = deps.electronFallback()
    const nodeExecutable = deps.nodeExecutable()
    const tmp = await deps.makeTempDir()
    let instance: ReturnType<GitAiQueryFn> | undefined
    let stderr = ''
    try {
      if (state.cancelled) return { ok: false, code: 'CANCELLED' }
      instance = query({
        prompt,
        options: {
          abortController: state.controller,
          cwd: tmp,
          model: GIT_AI_MODEL,
          maxTurns: 1,
          tools: [],
          allowedTools: [],
          mcpServers: {},
          strictMcpConfig: true,
          plugins: [],
          skills: [],
          settingSources: [],
          persistSession: false,
          thinking: { type: 'disabled' },
          systemPrompt: GIT_AI_SYSTEM_PROMPT,
          canUseTool: async () => ({ behavior: 'deny', message: 'No tools are available.' }),
          ...(runtime.path ? { pathToClaudeCodeExecutable: runtime.path } : {}),
          // 🔴 no API key passed: the subscription login (D1180 ①)
          ...deps.spawnEnv(runtime, { electronRunAsNode: electronFallback }),
          ...(nodeExecutable !== 'node' || electronFallback ? { executable: nodeExecutable } : {}),
          // kept for the error detail only; never logged (it could echo the prompt)
          stderr: (data: string) => { if (stderr.length < 8_000) stderr += data },
        },
      })
      let resultText: string | null = null
      let assistantText = ''
      let error: string | null = null
      for await (const raw of instance) {
        const msg = raw as Record<string, unknown>
        if (msg.type === 'assistant') {
          assistantText += textOfAssistant(msg)
          if (typeof msg.error === 'string' && !error) error = msg.error
        } else if (msg.type === 'result') {
          if (msg.subtype === 'success' && msg.is_error !== true && typeof msg.result === 'string') {
            resultText = msg.result
          } else {
            const errors = Array.isArray(msg.errors) ? (msg.errors as unknown[]).filter(e => typeof e === 'string').join('\n') : ''
            error = (typeof msg.result === 'string' && msg.result) || errors || String(msg.subtype ?? 'error')
          }
          break
        }
      }
      if (state.timedOut) return { ok: false, code: 'TIMEOUT' }
      if (state.cancelled) return { ok: false, code: 'CANCELLED' }
      if (error !== null) return { ok: false, code: 'CLAUDE_ERROR', detail: errorDetail(`${error}${assistantText ? `\n${assistantText}` : ''}`) }
      const message = cleanCommitMessage(resultText ?? assistantText)
      return message ? { ok: true, message } : { ok: false, code: 'EMPTY_RESULT' }
    } catch (err) {
      if (state.timedOut) return { ok: false, code: 'TIMEOUT' }
      if (state.cancelled) return { ok: false, code: 'CANCELLED' }
      const text = err instanceof Error ? err.message : String(err)
      return { ok: false, code: 'CLAUDE_ERROR', detail: errorDetail(`${text}${stderr ? `\n${stderr}` : ''}`) }
    } finally {
      try { instance?.close?.() } catch { /* ignore */ }
      await deps.removeTempDir(tmp).catch(() => { /* ignore */ })
    }
  }

  return {
    async generate(owner, requestId, context) {
      const started = deps.now()
      const ctx = sanitizeCommitContext(context)
      let result: GitAiCommitMessageResult
      if (typeof requestId !== 'string' || !GIT_AI_REQUEST_ID_RE.test(requestId) || !ctx) {
        result = { ok: false, code: 'INVALID_ARGS' }
      } else if (ctx.files.length === 0) {
        result = { ok: false, code: 'NOTHING_STAGED' }
      } else if (running.has(owner)) {
        result = { ok: false, code: 'BUSY' }
      } else {
        const state: Running = { controller: new AbortController(), cancelled: false, timedOut: false }
        running.set(owner, { requestId, state })
        const timer = setTimeout(() => {
          state.timedOut = true
          state.controller.abort()
        }, timeoutMs)
        try {
          result = await run(ctx, state)
        } catch {
          result = { ok: false, code: 'CLAUDE_ERROR' }
        } finally {
          clearTimeout(timer)
          if (running.get(owner)?.state === state) running.delete(owner)
        }
      }
      try {
        deps.log(formatGitAiLog(deps.now() - started, result.ok ? 'ok' : result.code, ctx ? Buffer.byteLength(ctx.diff, 'utf8') : 0, ctx ? ctx.truncated : false))
      } catch { /* never affect the call */ }
      return result
    },
    cancel(owner, requestId) {
      const entry = running.get(owner)
      if (!entry || entry.requestId !== requestId) return false
      entry.state.cancelled = true
      entry.state.controller.abort()
      return true
    },
    disposeOwner(owner) {
      const entry = running.get(owner)
      if (!entry) return
      entry.state.cancelled = true
      entry.state.controller.abort()
    },
  }
}

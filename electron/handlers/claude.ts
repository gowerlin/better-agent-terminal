/**
 * PLAN-036 P1-F (T0401): `claude:*`, registered by both Electron main and the
 * headless bat-server (see ./types.ts). Moved verbatim from `electron/main.ts`
 * `registerProxiedHandlers()`; only the host couplings became deps:
 *   - `app.getPath('home')`          → `deps.homeDir`
 *   - `broadcastRuntimeEvent(...)`   → `deps.emit(...)` (Electron passes
 *     `createElectronClaudeEmit`, the same windows + broadcastHub fan-out)
 *   - module-level managers / map    → `getClaudeManager` / `getCodexManager` / `sessionKinds`
 *   - `MESSAGE_ARCHIVE_DIR`          → `messageArchiveDir`
 *
 * Host differences:
 *   - Codex: the server bundle has no codex (T0386 §1 C). Headless omits
 *     `getCodexManager` ⇒ `claude:set-codex-*` are not registered (they stay in
 *     HEADLESS_UNSUPPORTED) and a codex preset on start / resume / list throws
 *     `CODEX_UNSUPPORTED_MESSAGE` instead of silently returning undefined.
 *   - Message archive: renderer overflow cache on the user's own machine —
 *     ALWAYS_LOCAL_CHANNELS. Headless omits `messageArchiveDir` ⇒ not registered.
 *   - `claude:auth-login` / `account-*` / `rewind-to-prompt` are stubs on both hosts.
 *
 * 🔴 No `electron` import here (headless-electron-free guard).
 */
import * as fs from 'fs/promises'
import * as fsSync from 'fs'
import path from 'path'
import type { PermissionMode } from '@anthropic-ai/claude-agent-sdk'
import type { EffortLevel } from '../../src/types'
import type { ClaudeAgentManager } from '../claude-agent-manager'
import type { CodexAgentManager } from '../codex-agent-manager'
import { logger } from '../logger'
import { claudeCtPluginSkillDirs, type EnvLike } from '../ct-install-detect'
import { resolveClaudeConfigDir } from '../claude-config-dir'
import type { HandlerContext, HandlerRegistrar, HostDeps } from './types'
import { creditModeRefusalOf } from './pty'
import { CREDIT_MODE_LOG_TAG, PANEL_RESUME_CREDIT_ARG, normalizeCreditMode, type PanelCreditRefusal } from '../../src/lib/credit-mode'

/** Thrown when a codex preset reaches a host without codex (headless bat-server). */
export const CODEX_UNSUPPORTED_MESSAGE = 'Codex agent is not available on this host (remote bat-server has no codex)'

export interface ClaudeAuthStatus {
  loggedIn: boolean
  email?: string
  subscriptionType?: string
  authMethod?: string
}

/**
 * T0402: map one `claude auth status` run to the `claude:auth-status` answer.
 * The CLI exits 1 when logged out but still prints `{"loggedIn": false, ...}` on
 * stdout, so a non-zero exit is not by itself "unknown": stdout that parses to a
 * JSON object with a boolean `loggedIn` is returned as-is (exit 0 or not).
 * Anything else (empty / non-JSON / no `loggedIn`) → null = cannot tell.
 */
export function parseClaudeAuthStatus(stdout: string | undefined): ClaudeAuthStatus | null {
  let parsed: unknown
  try {
    parsed = JSON.parse(stdout ?? '')
  } catch {
    return null
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return null
  if (typeof (parsed as { loggedIn?: unknown }).loggedIn !== 'boolean') return null
  return parsed as ClaudeAuthStatus
}

/**
 * `description:` from a leading YAML frontmatter block (`lines` = file split on
 * '\n'), or '' when there is no frontmatter or no description in it. One pair
 * of surrounding double quotes is dropped. Used by `parseCommandDescription`,
 * which `claude:scan-skills` (commands + skills) and `claude:scan-star-commands`
 * share (BUG-125 / T0518, BUG-126 / T0519).
 */
export function frontmatterDescription(lines: string[]): string {
  if (lines[0]?.trim() !== '---') return ''
  for (let i = 1; i < lines.length; i++) {
    if (lines[i].trim() === '---') break
    const match = lines[i].match(/^description:\s*"?(.+?)"?\s*$/)
    if (match) return match[1]
  }
  return ''
}

/**
 * Description for a `.claude/commands/*.md` file (BUG-125 / T0518) or a skill's
 * `SKILL.md` (BUG-126 / T0519): frontmatter `description:` when present,
 * otherwise the first non-empty line after the frontmatter (or of the file when
 * there is none) without a leading `#`. Frontmatter that is never closed yields ''.
 */
export function parseCommandDescription(content: string): string {
  const lines = content.split('\n')
  const fromFrontmatter = frontmatterDescription(lines)
  if (fromFrontmatter) return fromFrontmatter
  let start = 0
  if (lines[0]?.trim() === '---') {
    const end = lines.findIndex((l, i) => i > 0 && l.trim() === '---')
    if (end === -1) return ''
    start = end + 1
  }
  const firstLine = lines.slice(start).find(l => l.trim()) || ''
  return firstLine.trim().replace(/^#\s*/, '').trim()
}

/** Which manager owns a session: decided at start / resume, read by every per-session channel. */
export type ClaudeSessionKinds = Map<string, 'claude' | 'codex'>

export interface ClaudeHandlerDeps extends Pick<HostDeps, 'emit' | 'homeDir'> {
  /** Null while the host has not built its manager yet (Electron: before the first window). */
  getClaudeManager(): ClaudeAgentManager | null
  /** Absent ⇒ the host has no codex (headless): codex channels are not registered. */
  getCodexManager?: () => CodexAgentManager | null
  /** Electron passes its own map so `cleanupAllProcesses()` can clear it. Default: a new map. */
  sessionKinds?: ClaudeSessionKinds
  /** `<userData>/message-archives`. Absent ⇒ archive channels are not registered (always-local). */
  messageArchiveDir?: string
  /** T0710: env for the `ct@*` plugin lookup (`CLAUDE_CONFIG_DIR` / `CLAUDE_CODE_PLUGIN_CACHE_DIR`). Default `process.env`. */
  env?: EnvLike
  /**
   * PLAN-038 U1 / T0832: files staged for this session (electron/upload-staging.ts) are removed
   * when `claude:dispose-session` closes it. Called once the dispose has been started (the
   * handler's return value is unchanged), never awaited; the staging never throws.
   */
  onSessionDisposed?: (sessionId: string) => void
  /**
   * PLAN-078 W5 / T1157: this host holds the API credit key (Electron main: true). An API credit panel
   * (`creditMode: 'api'`) starts / resumes only here and only for a local window (same rule as an API terminal tab,
   * `creditModeRefusalOf`); absent (headless) = never.
   */
  creditModeLocal?: boolean
}

export function registerClaudeHandlers(register: HandlerRegistrar, deps: ClaudeHandlerDeps): void {
  const sessionKinds: ClaudeSessionKinds = deps.sessionKinds ?? new Map()
  const codex = (): CodexAgentManager | null => {
    if (!deps.getCodexManager) throw new Error(CODEX_UNSUPPORTED_MESSAGE)
    return deps.getCodexManager()
  }

  // Get Claude CLI path for claude-cli preset.
  //
  // BUG-054 (T0235): previously hard-coded the embedded binary; now defers to
  // resolveClaudeRuntime() so system-mode / customPath / fallback all honour
  // the same routing as SDK spawns in claude-agent-manager.
  //
  // No sessionId is available in this handler (the terminal preset is created
  // before any session), so degraded / version-warning events use the fixed
  // dedup key '__terminal__'. The toast UI already accepts an optional sessionId.
  //
  // On SystemClaudeUnavailableError (fallbackToEmbedded=false + system unusable)
  // we log and return '' — the renderer treats empty string as "no CLI" and the
  // degraded event still fires so the UI can surface a toast with detail.
  register('claude:get-cli-path', async () => {
    const TERMINAL_EVENT_KEY = '__terminal__'
    try {
      const { resolveClaudeRuntime, getRuntimeSettingsSnapshot, shouldEmitRuntimeEvent, SystemClaudeUnavailableError } = await import('../claude-runtime-router')
      const settings = getRuntimeSettingsSnapshot()
      try {
        const resolved = await resolveClaudeRuntime(settings)
        if (resolved.source === 'system-fallback-to-embedded' && resolved.degraded) {
          if (shouldEmitRuntimeEvent(TERMINAL_EVENT_KEY, 'degraded')) {
            const payload = {
              sessionId: TERMINAL_EVENT_KEY,
              reason: resolved.degraded.reason,
              detail: resolved.degraded.detail,
            }
            logger.log(`[runtime-router] terminal degraded: ${payload.reason}${payload.detail ? ` (${payload.detail})` : ''}`)
            deps.emit('claude:runtime-degraded', payload)
          }
        } else if (resolved.source === 'system' && resolved.healthStatus === 'version-warning') {
          if (shouldEmitRuntimeEvent(TERMINAL_EVENT_KEY, 'warning')) {
            const version = resolved.systemVersion || 'unknown'
            const payload = {
              sessionId: TERMINAL_EVENT_KEY,
              version,
              message: `System claude ${version} is older than recommended (requires >= 2.1.280 for Claude 5 models such as Opus 5.5). SDK will still load, but newer models may be rejected by the server.`,
            }
            logger.log(`[runtime-router] terminal version warning: ${version}`)
            deps.emit('claude:runtime-warning', payload)
          }
        }
        return resolved.path
      } catch (err) {
        if (err instanceof SystemClaudeUnavailableError) {
          // fallbackToEmbedded=false + system claude unusable. Surface a degraded
          // toast so the user sees why the terminal has no CLI, then return ''.
          if (shouldEmitRuntimeEvent(TERMINAL_EVENT_KEY, 'degraded')) {
            const payload = {
              sessionId: TERMINAL_EVENT_KEY,
              reason: err.reason,
              detail: err.detail,
            }
            logger.log(`[runtime-router] terminal system-unavailable (fallback disabled): ${payload.reason}${payload.detail ? ` (${payload.detail})` : ''}`)
            deps.emit('claude:runtime-degraded', payload)
          }
          return ''
        }
        throw err
      }
    } catch (err) {
      logger.error('[claude:get-cli-path] runtime resolution failed', err)
      return ''
    }
  })

  // PLAN-027 #1 (T0230): runtime detection — embedded health probe + system claude scan.
  // Routing decision (mode embedded/system) is owned by T0231 / #2; this handler
  // only reports what's available so the UI (T0232 / #3) can make the choice.
  register('claude:detectRuntime', async (_ctx, customPath?: string) => {
    const { detectSystemClaude, probeClaudeHealth } = await import('../claude-resolver')

    // PLAN-036 T0389: single embedded resolver shared with the router / agent-manager.
    const { resolveEmbeddedClaudePath } = await import('../claude-runtime-router')
    const embeddedPath = resolveEmbeddedClaudePath()

    const embeddedProbe = embeddedPath ? await probeClaudeHealth(embeddedPath) : null
    const systemInfo = await detectSystemClaude(customPath)

    return {
      embedded: {
        path: embeddedPath,
        version: embeddedProbe?.version ?? 'unknown',
        versionRaw: embeddedProbe?.versionRaw ?? '',
        healthStatus: embeddedProbe ? 'healthy' as const : 'spawn-failed' as const,
      },
      system: systemInfo,
    }
  })

  const getSessionManager = (sessionId: string) =>
    sessionKinds.get(sessionId) === 'codex' ? codex() : deps.getClaudeManager()

  /**
   * PLAN-078 W5 / T1157: why an API credit panel request from `ctx` is refused (null = it may start / resume): a
   * local window of the host with the key, no inherited `ANTHROPIC_AUTH_TOKEN`, a usable key. Logs: id + code only.
   */
  const panelCreditRefusal = async (ctx: HandlerContext, channel: string, sessionId: unknown, manager: ClaudeAgentManager | null): Promise<PanelCreditRefusal | null> => {
    const id = typeof sessionId === 'string' ? sessionId : '?'
    const code = creditModeRefusalOf(ctx, deps) ?? (manager ? await manager.panelCreditRefusal(id) : null)
    if (!code) return null
    logger.warn(`[claude] ${channel} session=${id.slice(0, 8)} ${CREDIT_MODE_LOG_TAG} refused: ${code}`)
    return { ok: false, code }
  }

  // Integrated Agent SDKs. Codex intentionally shares the existing claude:* renderer
  // event surface so the chat panels can reuse the mature Claude UI plumbing.
  // PLAN-078 W5 / T1157: `options.creditMode: 'api'` = an API credit panel (Claude only; the flag, never a key) —
  // refused (`{ ok: false, code }`, no session made) unless it may run here. Options without the key reach the
  // managers exactly as before; a codex preset never gets the flag.
  register('claude:start-session', async (ctx, sessionId: string, options: { cwd: string; prompt?: string; permissionMode?: PermissionMode | 'bypassPlan'; model?: string; effort?: EffortLevel; useWorktree?: boolean; worktreePath?: string; worktreeBranch?: string; agentPreset?: string; codexSandboxMode?: 'read-only' | 'workspace-write' | 'danger-full-access'; codexApprovalPolicy?: 'untrusted' | 'on-request' | 'never'; creditMode?: unknown }) => {
    const { creditMode: rawCreditMode, ...opts } = options
    const creditMode = normalizeCreditMode(rawCreditMode)
    if (opts.agentPreset === 'codex-agent' || opts.agentPreset === 'codex-agent-worktree') {
      const codexManager = codex() // throws before recording the session on a host without codex
      sessionKinds.set(sessionId, 'codex')
      return codexManager?.startSession(sessionId, opts)
    }
    if (creditMode) {
      const manager = deps.getClaudeManager()
      const refusal = await panelCreditRefusal(ctx, 'claude:start-session', sessionId, manager)
      if (refusal) return refusal
      sessionKinds.set(sessionId, 'claude')
      return manager?.startSession(sessionId, { ...opts, creditMode })
    }
    sessionKinds.set(sessionId, 'claude')
    return deps.getClaudeManager()?.startSession(sessionId, opts)
  })
  register('claude:send-message', (_ctx, sessionId: string, prompt: string, images?: string[]) => getSessionManager(sessionId)?.sendMessage(sessionId, prompt, images))
  register('claude:stop-session', (_ctx, sessionId: string) => getSessionManager(sessionId)?.stopSession(sessionId))
  // T0814 (PLAN-058 W1): closing the tab — end the query, close() the CLI, drop the session.
  // The codex manager has no disposeSession: a codex tab closes as before (stopSession).
  register('claude:dispose-session', (_ctx, sessionId: string) => {
    try {
      if (sessionKinds.get(sessionId) === 'codex') return codex()?.stopSession(sessionId)
      return deps.getClaudeManager()?.disposeSession(sessionId)
    } finally {
      // T0832: the panel is gone for good — drop its staged uploads (Claude and Codex alike)
      if (typeof sessionId === 'string') deps.onSessionDisposed?.(sessionId)
    }
  })
  register('claude:abort-session', (_ctx, sessionId: string) => getSessionManager(sessionId)?.abortSession(sessionId))
  register('claude:set-permission-mode', (_ctx, sessionId: string, mode: string) => deps.getClaudeManager()?.setPermissionMode(sessionId, mode as PermissionMode))
  // Codex-only controls: not registered on a host without codex (stay HEADLESS_UNSUPPORTED).
  if (deps.getCodexManager) {
    register('claude:set-codex-sandbox-mode', (_ctx, sessionId: string, mode: 'read-only' | 'workspace-write' | 'danger-full-access') => codex()?.setSandboxMode(sessionId, mode))
    register('claude:set-codex-approval-policy', (_ctx, sessionId: string, policy: 'untrusted' | 'on-request' | 'never') => codex()?.setApprovalPolicy(sessionId, policy))
  }
  register('claude:set-model', (_ctx, sessionId: string, model: string) => getSessionManager(sessionId)?.setModel(sessionId, model))
  register('claude:set-effort', (_ctx, sessionId: string, effort: string) => getSessionManager(sessionId)?.setEffort(sessionId, effort as EffortLevel))
  register('claude:reset-session', (_ctx, sessionId: string) => getSessionManager(sessionId)?.resetSession(sessionId))
  register('claude:get-supported-models', (_ctx, sessionId: string) => getSessionManager(sessionId)?.getSupportedModels(sessionId))
  register('claude:get-account-info', (_ctx, sessionId: string) => getSessionManager(sessionId)?.getAccountInfo(sessionId))
  register('claude:get-supported-commands', (_ctx, sessionId: string) => getSessionManager(sessionId)?.getSupportedCommands(sessionId))
  register('claude:get-supported-agents', (_ctx, sessionId: string) => getSessionManager(sessionId)?.getSupportedAgents(sessionId))
  register('claude:get-worktree-status', (_ctx, sessionId: string) => getSessionManager(sessionId)?.getWorktreeStatus(sessionId))
  register('claude:cleanup-worktree', (_ctx, sessionId: string, deleteBranch: boolean) => getSessionManager(sessionId)?.cleanupWorktree(sessionId, deleteBranch))

  // claude auth status — query the auth state of the currently-selected runtime.
  //
  // BUG-054 (T0235): previously ran `execFile('claude', ...)` which resolved via
  // child-process PATH, so a system-mode user running with embedded fallback
  // could still see a stale "logged in" from whichever `claude` won the PATH
  // race. Now uses resolveClaudeRuntime() so the status always reflects the
  // binary BAT will actually spawn. Runtime resolution failure is treated as
  // "not logged in" (returning null) to preserve the existing API contract.
  //
  // T0402: a non-zero exit with a JSON `loggedIn` stdout (logged out) is answered
  // as-is so the panel can tell "not logged in" from "runtime broken" (null).
  register('claude:auth-status', async () => {
    const { execFile } = await import('child_process')
    let resolvedPath: string
    try {
      const { resolveClaudeRuntime, getRuntimeSettingsSnapshot } = await import('../claude-runtime-router')
      const resolved = await resolveClaudeRuntime(getRuntimeSettingsSnapshot())
      if (!resolved.path) return null
      resolvedPath = resolved.path
    } catch (err) {
      logger.error('[auth-status] runtime resolution failed', err)
      return null
    }
    return new Promise<ClaudeAuthStatus | null>((resolve) => {
      execFile(resolvedPath, ['auth', 'status'], { timeout: 10000, windowsHide: true }, (err, stdout) => {
        const status = parseClaudeAuthStatus(stdout)
        if (err) {
          const code = (err as NodeJS.ErrnoException).code ?? 'unknown'
          if (status) logger.log(`[auth-status] exit ${code}, stdout reports loggedIn=${status.loggedIn}`)
          else logger.error(`[auth-status] exit ${code}, stdout not a usable auth status`, err)
        }
        resolve(status)
      })
    })
  })

  // claude auth logout — BUG-054 (T0235): same runtime-router change as auth-status
  // so logout hits the binary the user actually logged in with.
  register('claude:auth-logout', async () => {
    const { execFile } = await import('child_process')
    let resolvedPath: string
    try {
      const { resolveClaudeRuntime, getRuntimeSettingsSnapshot } = await import('../claude-runtime-router')
      const resolved = await resolveClaudeRuntime(getRuntimeSettingsSnapshot())
      if (!resolved.path) {
        return { success: false, error: 'Claude runtime not available' }
      }
      resolvedPath = resolved.path
    } catch (err) {
      logger.error('[auth-logout] runtime resolution failed', err)
      return { success: false, error: err instanceof Error ? err.message : String(err) }
    }
    return new Promise<{ success: boolean; error?: string }>((resolve) => {
      execFile(resolvedPath, ['auth', 'logout'], { timeout: 10000, windowsHide: true }, (err) => {
        if (err) {
          logger.error('[auth-logout]', err)
          resolve({ success: false, error: err.message })
        } else {
          resolve({ success: true })
        }
      })
    })
  })
  register('claude:auth-login', async () => ({ success: false, error: 'Auth login is not available in this build' }))
  register('claude:account-list', async () => ({ accounts: [], activeAccountId: null, switchWarningShown: true }))
  register('claude:account-import-current', async () => null)
  register('claude:account-switch', async () => false)

  // Scan .claude/commands/ directories for skill files
  register('claude:scan-skills', async (_ctx, cwd: string) => {
    const fs = await import('fs')
    const pathMod = await import('path')
    const results: { name: string; description: string; scope: 'project' | 'global' }[] = []
    const homePath = deps.homeDir
    // BUG-178 / T0730: the user's commands / skills live in the Claude config dir (`CLAUDE_CONFIG_DIR` of this host)
    const claudeDir = resolveClaudeConfigDir(deps.env ?? process.env, homePath, (...parts) => pathMod.join(...parts))
    const seen = new Set<string>()

    // 1. Scan .claude/commands/ (flat .md files)
    const commandDirs: { dir: string; scope: 'project' | 'global' }[] = [
      { dir: pathMod.join(cwd, '.claude', 'commands'), scope: 'project' },
      { dir: pathMod.join(claudeDir, 'commands'), scope: 'global' },
    ]
    for (const { dir, scope } of commandDirs) {
      try {
        if (!fs.existsSync(dir)) continue
        const files = fs.readdirSync(dir).filter((f: string) => f.endsWith('.md'))
        for (const file of files) {
          const name = file.replace(/\.md$/, '')
          if (seen.has(name)) continue
          seen.add(name)
          try {
            const content = fs.readFileSync(pathMod.join(dir, file), 'utf-8')
            results.push({ name, description: parseCommandDescription(content), scope })
          } catch {
            results.push({ name, description: '', scope })
          }
        }
      } catch { /* directory doesn't exist or not readable */ }
    }

    // 2. Scan skill directories (subdirs with SKILL.md)
    const skillDirs: { dir: string; scope: 'project' | 'global' }[] = [
      { dir: pathMod.join(cwd, '.claude', 'skills'), scope: 'project' },
      { dir: pathMod.join(cwd, '.copilot', 'skills'), scope: 'project' },
      { dir: pathMod.join(cwd, '.agents', 'skills'), scope: 'project' },
      { dir: pathMod.join(claudeDir, 'skills'), scope: 'global' },
      { dir: pathMod.join(homePath, '.copilot', 'skills'), scope: 'global' },
      { dir: pathMod.join(homePath, '.agents', 'skills'), scope: 'global' },
      // T0710 (3-3): the Claude `ct@*` plugin's skills (no other plugin), last: a manual install
      // of the same name is the one listed, as Claude itself uses that one
      ...await claudeCtPluginSkillDirs({ homeDir: homePath, env: deps.env ?? process.env }, cwd),
    ]
    for (const { dir, scope } of skillDirs) {
      try {
        if (!fs.existsSync(dir)) continue
        const entries = fs.readdirSync(dir, { withFileTypes: true })
        for (const entry of entries) {
          if (!entry.isDirectory()) continue
          const name = entry.name
          if (seen.has(name)) continue
          const skillFile = pathMod.join(dir, name, 'SKILL.md')
          if (!fs.existsSync(skillFile)) continue
          seen.add(name)
          try {
            const content = fs.readFileSync(skillFile, 'utf-8')
            results.push({ name, description: parseCommandDescription(content), scope })
          } catch {
            results.push({ name, description: '', scope })
          }
        }
      } catch { /* directory doesn't exist or not readable */ }
    }

    return results
  })

  // Scan star commands (ct-*, gsd-*) from skill directories — used for * command autocomplete
  register('claude:scan-star-commands', async (_ctx) => {
    const fs = await import('fs')
    const pathMod = await import('path')
    const homePath = deps.homeDir
    const results: { name: string; description: string; prefix: 'ct' | 'gsd' }[] = []
    const seen = new Set<string>()

    const skillDirs = [
      pathMod.join(resolveClaudeConfigDir(deps.env ?? process.env, homePath, (...parts) => pathMod.join(...parts)), 'skills'), // BUG-178
      pathMod.join(homePath, '.copilot', 'skills'),
      pathMod.join(homePath, '.agents', 'skills'),
      // T0710 (3-3): the Claude `ct@*` plugin's skills, after the manual ones (same rule as scan-skills)
      ...(await claudeCtPluginSkillDirs({ homeDir: homePath, env: deps.env ?? process.env })).map(entry => entry.dir),
    ]

    for (const dir of skillDirs) {
      try {
        if (!fs.existsSync(dir)) continue
        const entries = fs.readdirSync(dir, { withFileTypes: true })
        for (const entry of entries) {
          if (!entry.isDirectory()) continue
          const dirName = entry.name
          // Only ct-* and gsd-* prefixed skills
          const ctMatch = dirName.match(/^(ct|gsd)-(.+)$/)
          if (!ctMatch) continue
          const prefix = ctMatch[1] as 'ct' | 'gsd'
          const shortName = ctMatch[2] // e.g. "exec", "do", "help"
          if (seen.has(dirName)) continue
          const skillFile = pathMod.join(dir, dirName, 'SKILL.md')
          if (!fs.existsSync(skillFile)) continue
          seen.add(dirName)
          try {
            const content = fs.readFileSync(skillFile, 'utf-8')
            results.push({ name: shortName, description: parseCommandDescription(content), prefix })
          } catch {
            results.push({ name: shortName, description: '', prefix })
          }
        }
      } catch { /* directory doesn't exist or not readable */ }
    }

    return results
  })

  // Read statusline extras: account label + plan, memsync status, cached rate limits
  register('claude:get-statusline-extras', async (_ctx) => {
    const homePath = deps.homeDir
    const claudeDir = resolveClaudeConfigDir(deps.env ?? process.env, homePath) // BUG-178 / T0730: shared rule
    const result: {
      accountLabel?: string
      planLabel?: string
      memsync?: { status: string; queueSize: number; age: string }
      rateLimits?: { five_hour?: { used_percentage: number; resets_at: number }; seven_day?: { used_percentage: number; resets_at: number } }
    } = {}

    // Account label + plan
    try {
      const labelFile = path.join(claudeDir, 'account-label.txt')
      if (fsSync.existsSync(labelFile)) {
        result.accountLabel = fsSync.readFileSync(labelFile, 'utf-8').trim()
      }
    } catch { /* silent */ }
    try {
      const cacheFile = path.join(claudeDir, 'cache', 'account-label.json')
      if (fsSync.existsSync(cacheFile)) {
        const cached = JSON.parse(fsSync.readFileSync(cacheFile, 'utf-8'))
        if (!result.accountLabel) result.accountLabel = cached.label || cached.email || ''
        result.planLabel = cached.planLabel || ''
      }
    } catch { /* silent */ }

    // Memsync status
    try {
      const statusFile = path.join(claudeDir, 'cache', 'memsync', 'status.json')
      if (fsSync.existsSync(statusFile)) {
        const ms = JSON.parse(fsSync.readFileSync(statusFile, 'utf-8'))
        const queueSize = Number(ms.queue_size || 0)
        const resultStr = String(ms.result || '')
        const updatedAt = ms.updated_at ? new Date(ms.updated_at).getTime() : 0
        const ageSec = updatedAt > 0 ? Math.max(0, Math.floor((Date.now() - updatedAt) / 1000)) : 0
        const ageLabel = ageSec > 0 ? (ageSec < 60 ? `${ageSec}s` : `${Math.floor(ageSec / 60)}m`) : ''
        result.memsync = { status: resultStr, queueSize, age: ageLabel }
      }
    } catch { /* silent */ }

    // Cached rate limits (written by gsd-statusline hook)
    try {
      const rlFile = path.join(claudeDir, 'cache', 'rate-limits.json')
      if (fsSync.existsSync(rlFile)) {
        const rl = JSON.parse(fsSync.readFileSync(rlFile, 'utf-8'))
        result.rateLimits = rl
      }
    } catch { /* silent */ }

    return result
  })
  register('claude:get-session-meta', (_ctx, sessionId: string) => getSessionManager(sessionId)?.getSessionMeta(sessionId))
  register('claude:get-context-usage', (_ctx, sessionId: string) => getSessionManager(sessionId)?.getContextUsage(sessionId))
  register('claude:resolve-permission', (_ctx, sessionId: string, toolUseId: string, result: { behavior: string; updatedInput?: Record<string, unknown>; updatedPermissions?: unknown[]; message?: string; dontAskAgain?: boolean }) => getSessionManager(sessionId)?.resolvePermission(sessionId, toolUseId, result))
  register('claude:resolve-ask-user', (_ctx, sessionId: string, toolUseId: string, answers: Record<string, string>) => getSessionManager(sessionId)?.resolveAskUser(sessionId, toolUseId, answers))
  register('claude:list-sessions', (_ctx, cwd: string, agentPreset?: string) =>
    (agentPreset === 'codex-agent' || agentPreset === 'codex-agent-worktree') ? codex()?.listSessions(cwd) : deps.getClaudeManager()?.listSessions(cwd))
  // T0718: argument 4 was `apiVersion` ('v1' | 'v2'); the V2 API is gone, the slot stays so the
  // later positions (and older peers over remote) still line up. Ignored.
  // PLAN-078 W5 / T1157: argument `PANEL_RESUME_CREDIT_ARG` (the 14th; preload sends it only for an API credit panel)
  // = `{ creditMode: 'api' }`, checked as for start-session. Arguments 12–13 (permissionMode / effort) stay unread.
  register('claude:resume-session', async (ctx, sessionId: string, sdkSessionId: string, cwd: string, model?: string, _retiredApiVersion?: unknown, useWorktree?: boolean, worktreePath?: string, worktreeBranch?: string, agentPreset?: string, codexSandboxMode?: 'read-only' | 'workspace-write' | 'danger-full-access', codexApprovalPolicy?: 'untrusted' | 'on-request' | 'never', ...later: unknown[]) => {
    if (agentPreset === 'codex-agent' || agentPreset === 'codex-agent-worktree') {
      const codexManager = codex() // throws before recording the session on a host without codex
      sessionKinds.set(sessionId, 'codex')
      return codexManager?.resumeSession(sessionId, sdkSessionId, cwd, model, codexSandboxMode, codexApprovalPolicy, useWorktree, worktreePath, worktreeBranch)
    }
    const creditArg = later[PANEL_RESUME_CREDIT_ARG - 11] as { creditMode?: unknown } | null | undefined
    const creditMode = creditArg && typeof creditArg === 'object' ? normalizeCreditMode(creditArg.creditMode) : undefined
    if (creditMode) {
      const manager = deps.getClaudeManager()
      const refusal = await panelCreditRefusal(ctx, 'claude:resume-session', sessionId, manager)
      if (refusal) return refusal
      sessionKinds.set(sessionId, 'claude')
      return manager?.resumeSession(sessionId, sdkSessionId, cwd, model, useWorktree, worktreePath, worktreeBranch, creditMode)
    }
    sessionKinds.set(sessionId, 'claude')
    return deps.getClaudeManager()?.resumeSession(sessionId, sdkSessionId, cwd, model, useWorktree, worktreePath, worktreeBranch)
  })
  register('claude:fork-session', (_ctx, sessionId: string) => getSessionManager(sessionId)?.forkSession(sessionId))
  register('claude:rewind-to-prompt', () => ({ error: 'Rewind is not available in this build' }))
  register('claude:stop-task', (_ctx, sessionId: string, taskId: string) => getSessionManager(sessionId)?.stopTask(sessionId, taskId))
  // T0769 / BUG-192: Claude sessions only (codex has no such queue)
  register('claude:cancel-queued-message', (_ctx, sessionId: string, queuedId: string) => deps.getClaudeManager()?.cancelQueuedMessage(sessionId, queuedId))
  register('claude:rest-session', (_ctx, sessionId: string) => getSessionManager(sessionId)?.restSession(sessionId))
  register('claude:wake-session', (_ctx, sessionId: string) => getSessionManager(sessionId)?.wakeSession(sessionId))
  register('claude:is-resting', (_ctx, sessionId: string) => getSessionManager(sessionId)?.isResting(sessionId) ?? false)
  register('claude:fetch-subagent-messages', (_ctx, sessionId: string, agentToolUseId: string) => getSessionManager(sessionId)?.fetchSubagentMessages(sessionId, agentToolUseId) ?? [])

  // Message archiving — renderer overflow cache on the user's machine: ALWAYS_LOCAL_CHANNELS, Electron only.
  const messageArchiveDir = deps.messageArchiveDir
  if (messageArchiveDir) {
    register('claude:archive-messages', async (_ctx, sessionId: string, messages: unknown[]) => {
      await fs.mkdir(messageArchiveDir, { recursive: true })
      const filePath = path.join(messageArchiveDir, `${sessionId}.jsonl`)
      const lines = messages.map(m => JSON.stringify(m)).join('\n') + '\n'
      await fs.appendFile(filePath, lines, 'utf-8')
      return true
    })
    register('claude:load-archived', async (_ctx, sessionId: string, offset: number, limit: number) => {
      const filePath = path.join(messageArchiveDir, `${sessionId}.jsonl`)
      try {
        const content = await fs.readFile(filePath, 'utf-8')
        const lines = content.trim().split('\n').filter(Boolean)
        const total = lines.length
        const end = total - offset
        const start = Math.max(0, end - limit)
        if (end <= 0) return { messages: [], total, hasMore: false }
        const slice = lines.slice(start, end)
        return { messages: slice.map(l => JSON.parse(l)), total, hasMore: start > 0 }
      } catch { return { messages: [], total: 0, hasMore: false } }
    })
    register('claude:clear-archive', async (_ctx, sessionId: string) => {
      const filePath = path.join(messageArchiveDir, `${sessionId}.jsonl`)
      try { await fs.unlink(filePath) } catch { /* ignore */ }
      return true
    })
  }
}

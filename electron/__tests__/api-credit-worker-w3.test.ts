// @vitest-environment node
/**
 * PLAN-079 W3 / T1167: source guards of the API credit Worker settings, ledger and whoami.
 *  - the Settings IPC `api-credit-worker:status|calibrate` is local only (ipcMain.handle in main.ts; not registered,
 *    proxied or a helper channel);
 *  - the settings are read only through `normalizeApiCreditWorkerSettings` (main, dispatch, headless);
 *  - whoami: main gives `apiCreditWorkerForWhoami`, headless `whoamiWithoutCreditKey` (no key source there);
 *  - the dispatch checks remote → disabled after the builder's not-claude, before the key (C-3);
 *  - the W1 / W2 / PLAN-078 guards still hold: `apiCreditEnv()` has the same two callers; nothing writes the key;
 *  - the shared module has no electron / DOM import; no full key pattern anywhere new.
 */
import * as fs from 'fs'
import * as path from 'path'
import { describe, expect, it } from 'vitest'
import { PROXIED_CHANNELS } from '../remote/protocol'
import { HELPER_CHANNEL_ROLES } from '../remote/helper-capability'
import { CREDIT_WORKER_REFUSAL_ORDER, CREDIT_WORKER_REFUSAL_REASONS } from '../../src/lib/credit-mode'

const ROOT = path.resolve(__dirname, '..', '..')
const read = (rel: string) => fs.readFileSync(path.join(ROOT, rel), 'utf-8')

describe('T1167 source guards', () => {
  it('api-credit-worker:* is local IPC only', () => {
    const main = read('electron/main.ts')
    for (const channel of ['api-credit-worker:status', 'api-credit-worker:calibrate']) {
      expect(main.match(new RegExp(`ipcMain\\.handle\\('${channel}'`, 'g')), channel).toHaveLength(1)
      expect(PROXIED_CHANNELS.has(channel), channel).toBe(false)
      expect(Object.prototype.hasOwnProperty.call(HELPER_CHANNEL_ROLES, channel), channel).toBe(false)
    }
    for (const f of ['electron/main.ts', 'electron/remote/headless-entry.ts', 'electron/handlers/terminal.ts', 'electron/terminal-command-handlers.ts']) {
      expect(read(f), f).not.toMatch(/registerHandler\(\s*['"]api-credit-worker:/)
    }
  })

  it('the settings are read through normalizeApiCreditWorkerSettings only (no raw settings key outside the module / store / UI)', () => {
    const raw = /apiCreditWorker(Enabled|BudgetUsd|BillingDay|SafetyMarginPct)/
    for (const f of ['electron/main.ts', 'electron/terminal-command-handlers.ts', 'electron/terminal-query-handlers.ts', 'electron/remote/headless-entry.ts', 'electron/api-credit-ledger.ts']) {
      expect(read(f), f).not.toMatch(raw)
    }
    const main = read('electron/main.ts')
    expect(main).toContain('return normalizeApiCreditWorkerSettings(readPersistedSettingsSync())')
    expect(main).toContain('getApiCreditWorker: apiCreditWorkerForWhoami')
    expect(read('electron/terminal-command-handlers.ts')).toContain("!normalizeApiCreditWorkerSettings(deps.readPersistedSettingsSync()).enabled) return creditWorkerRefused(opts.id, 'disabled')")
    expect(read('electron/remote/headless-entry.ts')).toContain('getApiCreditWorker: () => whoamiWithoutCreditKey(host.getSettings())')
  })

  it('C-3 order in create-agent-command: not-ct-exec, then the builder (not-claude), remote, disabled; the key after', () => {
    expect(CREDIT_WORKER_REFUSAL_ORDER).toEqual(['not-ct-exec', 'not-claude', 'remote', 'disabled', 'no-key', 'auth-token'])
    expect([...CREDIT_WORKER_REFUSAL_ORDER].sort()).toEqual([...CREDIT_WORKER_REFUSAL_REASONS].sort())
    const src = read('electron/terminal-command-handlers.ts')
    const at = (needle: string) => {
      const i = src.indexOf(needle)
      expect(i, needle).toBeGreaterThan(-1)
      return i
    }
    const notCtExec = at("return creditWorkerRefused(opts.id, 'not-ct-exec')")
    const notClaude = at('if (creditWorker && resolved.creditRefusal) return creditWorkerRefused(opts.id, resolved.creditRefusal)')
    const remote = at("if (creditWorker && deps.getPtyManager()?.holdsApiCreditKey?.() !== true) return creditWorkerRefused(opts.id, 'remote')")
    const disabled = at("return creditWorkerRefused(opts.id, 'disabled')")
    const key = at('credit = await ptyManager.resolveCreditEnv()')
    expect(notCtExec).toBeLessThan(notClaude)
    expect(notClaude).toBeLessThan(remote)
    expect(remote).toBeLessThan(disabled)
    // the key is asked for in createWithCommand, which create-agent-command calls after these checks
    expect(key).toBeGreaterThan(-1)
  })

  it('W1 / W2 / PLAN-078 still hold: apiCreditEnv() only in the two creditEnv lines of main.ts; the ledger never sees a key', () => {
    const main = read('electron/main.ts')
    expect(main.match(/apiCreditKeyStore\.apiCreditEnv\(\)/g)).toHaveLength(2)
    const ledger = read('electron/api-credit-ledger.ts')
    expect(ledger).not.toMatch(/ANTHROPIC_API_KEY|apiCreditEnv|api-credit-key/)
    // whoami asks the key store for status (configured or not) only
    const whoami = main.slice(main.indexOf('async function apiCreditWorkerForWhoami'), main.indexOf('// T0766: every change of the list'))
    expect(whoami).toContain('(await apiCreditKeyStore.status()).configured')
    expect(whoami).not.toMatch(/apiCreditEnv|ANTHROPIC_API_KEY/)
  })

  it('src/lib/api-credit-worker.ts imports neither electron nor the DOM; electron/api-credit-ledger.ts no electron', () => {
    const lib = read('src/lib/api-credit-worker.ts')
    expect(lib).not.toMatch(/^import /m)
    expect(lib).not.toMatch(/\bwindow\.|\bdocument\./)
    expect(read('electron/api-credit-ledger.ts')).not.toMatch(/from ['"]electron['"]/)
  })

  it('no full key pattern in the new and changed files', () => {
    const pattern = new RegExp(['sk', 'ant', '[A-Za-z0-9_-]{20,}'].join('-'))
    for (const f of [
      'src/lib/api-credit-worker.ts', 'electron/api-credit-ledger.ts', 'src/components/ApiCreditWorkerSection.tsx',
      'src/lib/__tests__/api-credit-worker.test.ts', 'electron/__tests__/api-credit-ledger.test.ts', 'electron/__tests__/api-credit-worker-w3.test.ts',
      'src/components/__tests__/api-credit-worker-section.test.tsx', 'scripts/bat-batch.mjs', 'scripts/bat-p-worker.mjs', 'docs/agent-guide/api-credit-mode.md',
    ]) {
      expect(pattern.test(read(f)), f).toBe(false)
    }
  })
})

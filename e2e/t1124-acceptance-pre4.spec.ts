// T1124: automated acceptance of v0.8.3-pre.4 — BUG-277 (T1123). A remote profile without a pinned server
// fingerprint (legacy pairing) is refused before BAT connects at all; the failure dialog must say so (`legacy`)
// instead of the `trust` text "is reachable, but … was rejected". e2e/t1121-acceptance-pre3.spec.ts E4 / E2-remote
// only assert the title, buttons and that the message names the profile; this spec asserts the whole `detail`.
//
//   V0: the version under test — `app.getVersion()` equals `expectedInstalledVersion()` (T1122,
//       e2e/fixtures/installed-version.ts); when there is nothing to compare against it is logged and SKIPs.
//   L0: the isolated runtime's settings.json has no `language` (→ zh-TW, BUG-275).
//   L1: remote profile without a fingerprint, pointing at a closed 127.0.0.1 port → one dialog, zh-TW `legacy` texts.
//   L2: settings.json saved with `language: "en"` → the same profile again → English `legacy` texts.
//
// The expected texts are written out here (not imported from electron/remote/remote-profile-error.ts), so the
// installed build is compared against the texts T1123 specified rather than against whatever the source says.
//
// Isolated instance only (`--runtime=e2e-*`); `BAT_E2E_EXECUTABLE` runs the installed build. Main-process
// `shell.openPath` / `openExternal` / `showItemInFolder` / `dialog.showMessageBox` are replaced with recorders in
// memory, so nothing is opened and no dialog is shown; nothing connects anywhere (the port is closed, and BAT refuses
// before connecting). The profile is deleted at the end. `t1124-dialogs.json` goes to `%TEMP%/bat-t1124-shots/<version>-<YYYYMMDD-HHMMSS>/`
// (kept for the Tower). Each case PASS / FAIL / SKIP; the test fails at the end on a FAIL. Windows only (as T1121).
import { test, expect } from '@playwright/test'
import fs from 'node:fs'
import net from 'node:net'
import path from 'node:path'
import { E2E_EXECUTABLE, closeIsolated, launchIsolated, testLogger, type IsolatedInstance } from './fixtures/electron-isolation'
import { acceptanceShotsDir } from './fixtures/acceptance-shots'
import { expectedInstalledVersion } from './fixtures/installed-version'

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type AnyApi = any

/** Screenshots and evidence of this run: `<tmp>/bat-t1124-shots/<version>-<YYYYMMDD-HHMMSS>/` (T1128). */
const shotsDir = () => acceptanceShotsDir('t1124')
const PROFILE_NAME = 't1124-legacy-remote'
const LEGACY_ERROR = 'Profile has no pinned server fingerprint (legacy setup)'

type Verdict = 'PASS' | 'FAIL' | 'SKIP'
interface CaseResult { id: string; verdict: Verdict; ms: number; evidence: string[]; error?: string }

function caseRecorder(log: (m: string) => void) {
  const cases: CaseResult[] = []
  let current: string[] = []
  const ev = (line: string) => { current.push(line); log(`  ${line}`) }
  const runCase = async (id: string, fn: () => Promise<void | 'SKIP'>) => {
    const start = Date.now()
    const evidence: string[] = []
    const prev = current
    current = evidence
    log(`── ${id} ──`)
    try {
      const out = await fn()
      cases.push({ id, verdict: out === 'SKIP' ? 'SKIP' : 'PASS', ms: Date.now() - start, evidence })
    } catch (e) {
      const error = (e instanceof Error ? e.message : String(e)).split('\n').slice(0, 6).join(' | ').slice(0, 600)
      log(`${id} FAIL: ${error}`)
      cases.push({ id, verdict: 'FAIL', ms: Date.now() - start, evidence, error })
    } finally {
      current = prev
    }
    log(`${id}: ${cases.at(-1)!.verdict} (${Date.now() - start} ms)`)
  }
  return { cases, ev, runCase }
}

/** Main-process recorders (isolated instance only), as e2e/t1121-acceptance-pre3.spec.ts; every dialog answers its cancel id. */
const INSTALL_MAIN_RECORDER = ({ shell, dialog }: typeof import('electron')) => {
  const g = globalThis as AnyApi
  const rec = { openPath: [] as string[], openExternal: [] as string[], showItemInFolder: [] as string[], dialogs: [] as AnyApi[] }
  ;(dialog as AnyApi).showMessageBox = async (a: AnyApi, b?: AnyApi) => {
    const options = b ?? a
    rec.dialogs.push({ type: options.type, title: options.title, message: options.message, detail: options.detail, buttons: options.buttons, hasParent: !!b })
    return { response: typeof options.cancelId === 'number' ? options.cancelId : 0, checkboxChecked: false }
  }
  ;(shell as AnyApi).openPath = async (p: string) => { rec.openPath.push(p); return '' }
  ;(shell as AnyApi).openExternal = async (u: string) => { rec.openExternal.push(u) }
  ;(shell as AnyApi).showItemInFolder = (p: string) => { rec.showItemInFolder.push(p) }
  g.__t1124 = rec
  return true
}

/** T1123 回報區〈舊式 profile 失敗對話框原文〉, with `{{label}}` / `{{host}}` / `{{port}}` filled in. */
function expectedLegacy(lang: 'zh-TW' | 'en', label: string, host: string, port: number) {
  if (lang === 'zh-TW') {
    return {
      title: '遠端配置未受信任',
      message: `沒有連線到遠端配置「${label}」`,
      detail: `此配置是舊版配對，沒有記錄位於 ${host}:${port} 的遠端伺服器的憑證指紋，為了安全，BAT 沒有連線到該伺服器。請刪除此配置後重新配對。\n\n錯誤：${LEGACY_ERROR}`,
      buttons: ['確定'],
    }
  }
  return {
    title: 'Remote profile not trusted',
    message: `Did not connect to remote profile "${label}"`,
    detail: `This profile was paired by an older version and has no pinned certificate fingerprint for the remote server at ${host}:${port}, so BAT did not connect to it, for security. Delete this profile and pair it again.\n\nError: ${LEGACY_ERROR}`,
    buttons: ['OK'],
  }
}

/** Fragments of the old `trust` detail ("reachable, but rejected") that must not appear any more. */
const OLD_TRUST_FRAGMENTS = {
  'zh-TW': ['可以連到', '遭拒', '重新配對此配置（釘選預期的指紋／更新權杖）'],
  en: ['is reachable', 'was rejected', 'pin the expected fingerprint / update the token'],
} as const

function closedPort(): Promise<number> {
  return new Promise((resolve, reject) => {
    const s = net.createServer()
    s.once('error', reject)
    s.listen(0, '127.0.0.1', () => {
      const port = (s.address() as net.AddressInfo).port
      s.close(() => resolve(port))
    })
  })
}

test.skip(process.platform !== 'win32', 'Windows only, as e2e/t1121-acceptance-pre3.spec.ts')

test('T1124: BUG-277 the legacy remote-profile failure dialog says BAT did not connect (zh-TW, en)', async () => {
  test.setTimeout(240_000)
  fs.mkdirSync(shotsDir(), { recursive: true })
  const log = testLogger('t1124')
  const { cases, ev, runCase } = caseRecorder(log)
  const dialogs: Record<string, unknown> = {}
  const expected = expectedInstalledVersion(E2E_EXECUTABLE)
  let actualVersion = 'unknown'
  log(`under test: ${E2E_EXECUTABLE ? `installed ${E2E_EXECUTABLE}` : 'source build'}; expected version: ${expected.version ?? 'none'} (${expected.detail})`)

  let inst: IsolatedInstance | undefined
  let profileId: string | null = null
  let port = 0
  try {
    inst = await launchIsolated('t1124', log)
    const { app, win, userData } = inst
    await expect.poll(async () => (await win.evaluate(async () => (window as AnyApi).electronAPI.workspace.load())) !== null, { timeout: 30_000 }).toBe(true)
    expect(await app.evaluate(INSTALL_MAIN_RECORDER)).toBe(true)
    const settingsFile = path.join(userData, 'settings.json')
    const rec = () => app.evaluate(() => {
      const r = (globalThis as AnyApi).__t1124
      return { openPath: r.openPath.length, openExternal: r.openExternal.length, showItemInFolder: r.showItemInFolder.length, dialogs: r.dialogs.map((d: AnyApi) => ({ ...d })) }
    })

    const legacyCase = async (lang: 'zh-TW' | 'en') => {
      if (!profileId) {
        port = await closedPort()
        const created = await win.evaluate(async (p) => (window as AnyApi).electronAPI.profile.create(p.name, { type: 'remote', remoteHost: '127.0.0.1', remotePort: p.port, remoteToken: 't1124-not-a-token' }), { name: PROFILE_NAME, port })
        profileId = created?.id ?? null
        ev(`remote profile created: id=${profileId} host 127.0.0.1 port ${port} (closed), no remoteFingerprint`)
        expect(profileId).toBeTruthy()
      }
      const before = await rec()
      const out = await win.evaluate(async (id) => (window as AnyApi).electronAPI.app.openNewInstance(id), profileId)
      await expect.poll(async () => (await rec()).dialogs.length - before.dialogs.length, { timeout: 60_000 }).toBeGreaterThanOrEqual(1)
      await win.waitForTimeout(800)
      const after = await rec()
      const shown = after.dialogs.slice(before.dialogs.length)
      ev(`app:open-new-instance → ${JSON.stringify(out)} dialogs ${JSON.stringify(shown)}`)
      dialogs[`legacy-${lang}`] = { result: out, dialogs: shown }
      expect(shown.length, 'one dialog').toBe(1)
      const want = expectedLegacy(lang, PROFILE_NAME, '127.0.0.1', port)
      const d = shown[0]
      expect(d.title).toBe(want.title)
      expect(d.message).toBe(want.message)
      expect(d.detail, 'detail = the T1123 `legacy` text + the error line').toBe(want.detail)
      expect(d.buttons).toEqual(want.buttons)
      for (const fragment of OLD_TRUST_FRAGMENTS[lang]) expect(d.detail, `no old trust text: ${fragment}`).not.toContain(fragment)
      ev(`detail matches the ${lang} legacy text; none of ${JSON.stringify(OLD_TRUST_FRAGMENTS[lang])} present`)
      expect(after.openPath + after.openExternal + after.showItemInFolder, 'nothing opened').toBe(0)
    }

    await runCase('V0', async () => {
      actualVersion = await app.evaluate(({ app: a }) => a.getVersion())
      ev(`app.getVersion() = ${actualVersion}; expected ${expected.version ?? 'none'} (source ${expected.source})`)
      if (expected.version === null) {
        ev(`no expected version: ${expected.detail}`)
        return 'SKIP'
      }
      expect(actualVersion).toBe(expected.version)
    })
    await runCase('L0', async () => {
      const parsed = JSON.parse(fs.readFileSync(settingsFile, 'utf8')) as Record<string, unknown>
      ev(`settings.json keys: ${JSON.stringify(Object.keys(parsed))}`)
      expect('language' in parsed, 'settings.json has no `language`').toBe(false)
    })
    await runCase('L1', () => legacyCase('zh-TW'))
    await runCase('L2', async () => {
      const parsed = JSON.parse(fs.readFileSync(settingsFile, 'utf8')) as Record<string, unknown>
      fs.writeFileSync(settingsFile, JSON.stringify({ ...parsed, language: 'en' }, null, 2))
      ev('settings.json: language = "en" written')
      await legacyCase('en')
    })
  } finally {
    if (inst && profileId) {
      try { log(`remote profile deleted: ${await inst.win.evaluate(async (id) => (window as AnyApi).electronAPI.profile.delete(id), profileId)}`) } catch (e) { log(`profile delete failed: ${e instanceof Error ? e.message : String(e)}`) }
    }
    const results = { underTest: E2E_EXECUTABLE || 'source build', expectedVersion: expected, actualVersion, cases, dialogs }
    fs.writeFileSync(test.info().outputPath('t1124-dialogs.json'), JSON.stringify(results, null, 2))
    try { fs.writeFileSync(path.join(shotsDir(), 't1124-dialogs.json'), JSON.stringify(results, null, 2)) } catch { /* evidence only */ }
    if (inst) await closeIsolated(inst, log)
  }
  for (const c of cases) log(`${c.id}: ${c.verdict}${c.error ? ` — ${c.error}` : ''}`)
  expect(cases.filter(c => c.verdict === 'FAIL').map(c => c.id)).toEqual([])
})

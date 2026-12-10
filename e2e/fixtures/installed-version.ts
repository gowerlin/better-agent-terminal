// T1122: the version an installed-build acceptance spec expects, instead of a hard-coded string.
//
// Order:
//   1. `BAT_E2E_EXPECT_VERSION` (trimmed, non-empty) — set it to pin the version on purpose;
//   2. `<dirname(BAT_E2E_EXECUTABLE)>/resources/package.json` `version` — the manifest `afterPack`
//      writes into every packaged build (T0691 / BUG-169, `scripts/version-manifest.cjs`);
//   3. neither → `version: null` with the reason in `detail`. The caller logs it and skips its
//      version assertion; it must not turn the assertion into one that always passes.
//
// The source build (`BAT_E2E_EXECUTABLE` unset) has no `resources/package.json`, so without
// `BAT_E2E_EXPECT_VERSION` it lands in 3.

import fs from 'node:fs'
import path from 'node:path'

export type ExpectedVersionSource = 'env' | 'installed-package-json' | 'unavailable'

export interface ExpectedVersion {
  /** The version to compare `app.getVersion()` / FileVersion with; null = nothing to compare against. */
  version: string | null
  source: ExpectedVersionSource
  /** One line for logs and evidence: where the value came from, or why there is none. */
  detail: string
}

export const EXPECT_VERSION_ENV = 'BAT_E2E_EXPECT_VERSION'

export function installedPackageJsonPath(executable: string): string {
  return path.join(path.dirname(executable), 'resources', 'package.json')
}

export function expectedInstalledVersion(
  executable: string = process.env.BAT_E2E_EXECUTABLE ?? '',
  env: NodeJS.ProcessEnv = process.env,
): ExpectedVersion {
  const pinned = (env[EXPECT_VERSION_ENV] ?? '').trim()
  if (pinned) return { version: pinned, source: 'env', detail: `${EXPECT_VERSION_ENV}=${pinned}` }

  if (!executable) {
    return { version: null, source: 'unavailable', detail: `${EXPECT_VERSION_ENV} unset and BAT_E2E_EXECUTABLE unset` }
  }
  const file = installedPackageJsonPath(executable)
  let text: string
  try {
    text = fs.readFileSync(file, 'utf8')
  } catch (e) {
    return { version: null, source: 'unavailable', detail: `${EXPECT_VERSION_ENV} unset; cannot read ${file}: ${(e as NodeJS.ErrnoException).code ?? String(e)}` }
  }
  let version: unknown
  try {
    version = (JSON.parse(text) as { version?: unknown }).version
  } catch (e) {
    return { version: null, source: 'unavailable', detail: `${EXPECT_VERSION_ENV} unset; ${file} is not JSON: ${(e as Error).message}` }
  }
  if (typeof version !== 'string' || !version.trim()) {
    return { version: null, source: 'unavailable', detail: `${EXPECT_VERSION_ENV} unset; ${file} has no string "version"` }
  }
  return { version: version.trim(), source: 'installed-package-json', detail: `${file} version ${version.trim()}` }
}

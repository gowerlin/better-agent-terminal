// T1128 (U-215: A, D916): where an installed-build acceptance spec keeps its screenshots and evidence files.
//
//   acceptanceShotsDir('t1124')
//     → <os.tmpdir()>/bat-t1124-shots/<version>-<YYYYMMDD-HHMMSS>
//
// One playwright run = one sub-directory, so running a spec again (another version, a re-run after a failure)
// never overwrites what an earlier run left. The old files directly under `bat-<id>-shots/` are not touched.
//
//   <version>  `expectedInstalledVersion()` (fixtures/installed-version.ts: `BAT_E2E_EXPECT_VERSION`, then the
//              installed build's `resources/package.json`); `unknown` when there is none (source build). Characters
//              that are not safe in a file name are replaced with `_`.
//   <stamp>    local time when the run started. It is taken once when this module is first loaded and put into
//              `BAT_E2E_SHOTS_STAMP`; a process that finds the variable already set uses its value. Playwright loads
//              the spec files in its runner process to list the tests and starts the worker afterwards with a copy
//              of that environment, and it starts a new worker after a failed test — both reuse the runner's stamp,
//              so every call in one run gets the same directory. Set `BAT_E2E_SHOTS_STAMP` yourself only to write
//              into a chosen sub-directory on purpose.
//
// The directory is created (`recursive: true`) on the first call for an id in a process, and that call prints the
// full path once. Nothing is created at import time, so `playwright test --list` leaves no empty directories.

import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { expectedInstalledVersion } from './installed-version'

export const SHOTS_STAMP_ENV = 'BAT_E2E_SHOTS_STAMP'

const pad = (n: number) => String(n).padStart(2, '0')

/** Local time as `YYYYMMDD-HHMMSS`. */
export function localStamp(date: Date = new Date()): string {
  return `${date.getFullYear()}${pad(date.getMonth() + 1)}${pad(date.getDate())}-${pad(date.getHours())}${pad(date.getMinutes())}${pad(date.getSeconds())}`
}

/** A version string made safe for a directory name; empty → `unknown`. */
export function safeVersionSegment(version: string | null | undefined): string {
  const cleaned = (version ?? '').trim().replace(/[^A-Za-z0-9._-]/g, '_').replace(/^\.+/, '')
  return cleaned || 'unknown'
}

if (!(process.env[SHOTS_STAMP_ENV] ?? '').trim()) process.env[SHOTS_STAMP_ENV] = localStamp()
const RUN_STAMP = (process.env[SHOTS_STAMP_ENV] ?? '').trim().replace(/[^A-Za-z0-9._-]/g, '_')

let runSegment: string | null = null
const announced = new Set<string>()

/** `<version>-<stamp>`, the same for every call in this run. */
export function acceptanceRunSegment(): string {
  if (runSegment === null) {
    let version: string | null = null
    try { version = expectedInstalledVersion().version } catch { /* no version → unknown */ }
    runSegment = `${safeVersionSegment(version)}-${RUN_STAMP}`
  }
  return runSegment
}

/** `<tmp>/bat-<id>-shots/<version>-<stamp>`, created on the first call for `id`; that call prints the path. */
export function acceptanceShotsDir(id: string): string {
  const dir = path.join(os.tmpdir(), `bat-${id}-shots`, acceptanceRunSegment())
  if (!announced.has(id)) {
    fs.mkdirSync(dir, { recursive: true })
    announced.add(id)
    console.log(`[acceptance-shots] ${id}: screenshots and evidence → ${dir}`)
  }
  return dir
}

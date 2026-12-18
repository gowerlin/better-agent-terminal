/**
 * PLAN-077 W1 / T1139 (U-225: A, D943): the size limit of `fs:readFile`.
 *
 * - No options (every non-CT read: Files tab, PathLinker, Git, Markdown preview, plan files):
 *   512 KiB, answer unchanged (`{ error: 'File too large', size }`, no `limit`).
 * - `fs:readFile(path, { maxBytes })`: the host clamps `maxBytes` into 512 KiB … 8 MiB
 *   (`clampFileReadLimit`; never throws) and a too-large answer also carries `limit` = the limit it
 *   applied. An older bat-server ignores the second argument (512 KiB, no `limit`).
 * - CT files (`readCtFile` / the overview's state + config reads in ControlTowerPanel, the Inbox
 *   tab's `readOptional`) ask for `CT_FILE_READ_LIMIT_BYTES`; `terminal:whoami` reports the same
 *   number to a declared Tower as `ctReadLimitBytes` (W2, U-226: A).
 *
 * Pure: imported by the renderer and by both hosts (Electron main, headless bat-server).
 */

/** The limit of a read without options (the value since the upstream file browser). */
export const DEFAULT_FILE_READ_LIMIT_BYTES = 512 * 1024

/** The highest limit a caller can ask for. */
export const MAX_FILE_READ_LIMIT_BYTES = 8 * 1024 * 1024

/** CT files (4 MiB, U-225: A). */
export const CT_FILE_READ_LIMIT_BYTES = 4 * 1024 * 1024

/** The optional second argument of `fs:readFile`. */
export interface FileReadOptions {
  maxBytes?: number
}

/**
 * The limit the host applies for `fs:readFile`'s second argument: `maxBytes` clamped into
 * `DEFAULT_FILE_READ_LIMIT_BYTES` … `MAX_FILE_READ_LIMIT_BYTES`. Not an object, no `maxBytes`, or
 * a `maxBytes` that is not a number (NaN included) → the default; fractions are rounded down.
 */
export function clampFileReadLimit(options: unknown): number {
  if (!options || typeof options !== 'object') return DEFAULT_FILE_READ_LIMIT_BYTES
  const raw = (options as { maxBytes?: unknown }).maxBytes
  if (typeof raw !== 'number' || Number.isNaN(raw)) return DEFAULT_FILE_READ_LIMIT_BYTES
  return Math.min(MAX_FILE_READ_LIMIT_BYTES, Math.max(DEFAULT_FILE_READ_LIMIT_BYTES, Math.floor(raw)))
}

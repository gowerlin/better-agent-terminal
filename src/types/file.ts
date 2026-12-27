// Shared FileEntry type for FS IPC responses (PLAN-023 階段 3).
// `pathKey` is the canonical lookup key derived from `path` — see utils/filePathKey.toPathKey.
// Always populated at the renderer/IPC boundary (preload.ts) so consumers can compare
// entries via `a.pathKey === b.pathKey` without re-normalizing.

export interface FileEntry {
  name: string
  path: string
  pathKey: string
  isDirectory: boolean
  /**
   * T1186: only on files, and only when `fs:readdir` was called with `{ withStats: true }` and the
   * host knows the option (an older bat-server ignores it) and could stat the file.
   */
  mtimeMs?: number
  size?: number
}

/** T1186: `fs:readdir(dir, { withStats: true })` adds `mtimeMs` / `size` to file entries (metadata only). */
export interface FsReaddirOptions {
  withStats?: boolean
}

export type RawFileEntry = Omit<FileEntry, 'pathKey'>

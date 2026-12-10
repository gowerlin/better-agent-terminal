// BUG-048 T0213 — shared helper for CT Panel views that open a file in the
// Workspace "Files" tab and reveal it in the FileTree.
// Centralizes the two-event dispatch so copies across views don't drift apart.
// Paired with fileTreeRevealBus.ts, which buffers the reveal event when
// FileTree has not yet mounted.

//
// PLAN-075 / T1113: `opts.oldVersion` — the file is an older version of a 產出文件 series; the
// preview shows a banner with「切換到最新版」(FileTree). Without it the event is unchanged.

import type { OldVersionNotice } from './fileTreeRevealBus'

export function openFileInFilesTab(filePath: string, opts: { oldVersion?: OldVersionNotice } = {}): void {
  window.dispatchEvent(new CustomEvent('workspace-switch-tab', { detail: { tab: 'files' } }))
  window.dispatchEvent(new CustomEvent('file-tree-reveal', {
    detail: opts.oldVersion ? { path: filePath, oldVersion: opts.oldVersion } : { path: filePath },
  }))
}

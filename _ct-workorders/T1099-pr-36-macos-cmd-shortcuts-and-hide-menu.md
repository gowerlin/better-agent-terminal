---
schema_version: 1
schema_kind: workorder
id: T1099
title: "參考外部 PR #36 自行實作：macOS App 選單加 Hide / Hide Others / Show All，BAT 快捷鍵在 macOS 只認 Command、其他平台只認 Ctrl"
type: improvement
status: IN_PROGRESS
repo: better-agent-terminal
priority: P2
sizing: S
isolation: worktree
created_at: "2026-12-10T20:10:48+08:00"
started_at: "2026-12-10T20:14:53+08:00"
updated_at: "2026-12-10T20:14:53+08:00"
depends_on: []
related:
  - "T1093 回報區 PR #36 一節（影響範圍比 PR 描述小：焦點在 xterm 時 xterm 自己處理並停止傳遞；實際受影響的是一般輸入框）——動工前先讀；U-181：A（D822）"
  - "外部 PR 慣例：`gh pr diff 36 -R gowerlin/better-agent-terminal` 只當參考；commit 內文寫 `Designed from the external PR #36 as a reference only.`，不加外部作者 `Co-authored-by`（D176）"
affects_files:
  - electron/main.ts
  - electron/app-menu-hide.ts
  - electron/__tests__/app-menu-hide.test.ts
  - src/App.tsx
  - src/lib/app-shortcut.ts
  - src/lib/__tests__/app-shortcut.test.ts
  - _ct-workorders/T1099-pr-36-macos-cmd-shortcuts-and-hide-menu.md
renew_count: 0
worker_question_timeout: 30
interaction:
  mode_hint: yolo
  interactive: false
  intervention_type: context-dependent
memory_overrides:
  - "🔴 不 checkout / merge PR 分支；不對 GitHub 做任何寫入。兩部分各一個 commit。"
  - "🔴 Hide 選單：`buildMenu()` 第一個 submenu 在 darwin 於 Quit 之前加 `hide` / `hideOthers` / `unhide` role（含分隔線），其他平台不變；新檔 `electron/app-menu-hide.ts` 放純函式＋測試。"
  - "🔴 修飾鍵：`src/App.tsx` 三個 window `keydown` handler（Ctrl/Cmd+B、Shift+M、N、`` ` `` 與上下鍵等）一律經 `appShortcutModifier`（`src/lib/app-shortcut.ts`）：macOS 只認 Command（同時按 Ctrl 不算）、其他平台只認 Ctrl。加 source guard：App.tsx 這些 handler 都經 `appShortcutModifier`。🔴 範圍只限這三個 handler；`ClaudeAgentPanel.tsx` / `CodexAgentPanel.tsx` / `PathLinker.tsx` 的 15 處 `metaKey || ctrlKey`（面板自己的快捷鍵）不改，回報區列出留待後續。"
  - "🔴 撞檔：同時派出的 T1098（BUG-269）也改 `electron/main.ts`（GPU switch 附近）；只改 `buildMenu()` 必要行，回報區列出。"
  - "🔴 改 `electron/**` → `npm run typecheck:electron` = 0；改 `src/**` → `npm run typecheck` = 0；`npm run test:unit` 全過（記數量）；`npx vite build` exit 0；worktree 內先 `npm ci`。沒有 macOS 實機：回報區列出 macOS 驗收步驟（Cmd+H、Cmd+B 收側欄、在 Claude 面板輸入框按 Ctrl+B / Ctrl+N 是游標移動不被攔），以及 Windows 上 Ctrl+B 等照舊。CHANGELOG 由塔台發版時寫，本單不改。"
  - "🔴 yolo：問題依 ct-exec § Questions For Tower 問塔台。commit 到 `ct/T1099`，不 push、不合併。"
---

# T1099 — 參考 PR #36：macOS Hide 選單與 Command 快捷鍵

## 背景

PR #36（T1093 評估）：macOS 沒有 App 選單的 Hide 項目，Cmd+H 沒作用；BAT 的 window 快捷鍵接受 `metaKey || ctrlKey`，在 macOS 的一般輸入框（Claude / Codex 面板等）裡 Ctrl+B / Ctrl+N（Cocoa 的游標移動鍵）會被 BAT 攔下。使用者決定（U-181：A）：macOS 只認 Command、其他平台只認 Ctrl，Hide 選單照採用。

## 任務

1. Hide 選單（`memory_overrides` 第 2 點）。
2. 修飾鍵（第 3 點）。
3. 測試：`appShortcutModifier`（darwin：只有 meta、meta＋ctrl 不算、只有 ctrl 不算；win32 / linux：只有 ctrl、meta 不算）、`appMenuHideItems`（darwin 有、其他沒有、在 Quit 之前）、App.tsx source guard。

## 驗收

- typecheck 0 / 0；`npm run test:unit` 全過（記數量）；`npx vite build` exit 0。
- 回報區：與 PR 的差異、macOS / Windows 驗收步驟、可能衝突的檔、留待後續的面板快捷鍵清單。

---

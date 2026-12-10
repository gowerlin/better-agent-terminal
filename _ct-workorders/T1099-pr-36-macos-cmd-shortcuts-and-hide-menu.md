---
schema_version: 1
schema_kind: workorder
id: T1099
title: "參考外部 PR #36 自行實作：macOS App 選單加 Hide / Hide Others / Show All，BAT 快捷鍵在 macOS 只認 Command、其他平台只認 Ctrl"
type: improvement
status: DONE
repo: better-agent-terminal
priority: P2
sizing: S
isolation: worktree
created_at: "2026-12-10T20:10:48+08:00"
started_at: "2026-12-10T20:14:53+08:00"
updated_at: "2026-12-10T20:19:04+08:00"
completed_at: "2026-12-10T20:19:04+08:00"
session_ids:
  - "33eb5af2-46b3-4a5f-ad21-fad4d160f844"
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

## 回報區

### 完成狀態

- **狀態**：DONE
- **完成時間**：2026-12-10T20:19:04+08:00
- **session_id**：33eb5af2-46b3-4a5f-ad21-fad4d160f844

### 落地檢查

- 結果：PASS
- C-0：`repo` = `better-agent-terminal`，`basename "$CT_HOME"` = `better-agent-terminal` → PASS
- C-1：工單在 `$CT_HOME/_ct-workorders/` 下 → PASS
- C-3：`electron/main.ts`、`src/App.tsx` 存在；新檔的上層目錄存在 → PASS
- C-2：工單沒有 `branch` 欄位，不比對
- 證據：`CT_HOME` = 主 checkout，`CT_WORKTREE_BRANCH` = `ct/T1099`，`BAT_WORKSPACE_ID` = `cc0afc4a-57e9-4f41-b2ed-a2d8bac9e36b`，`CT_MODE` = `yolo`，`CT_INTERACTIVE` = `0`

### 結果摘要

兩部分各一個 commit，都在 `ct/T1099`：

1. **Hide 選單**（`8a0ff1c2`）：新檔 `electron/app-menu-hide.ts` 的 `appMenuHideItems(platform)` 在 darwin 回 `[separator, hide, hideOthers, unhide]`，其他平台回 `[]`；`buildMenu()` 第一個 submenu 在既有的 `{ type: 'separator' }, { role: 'quit' }` 之前展開。`electron/main.ts` 只改 2 行（1 行 import、1 行展開）。
2. **修飾鍵**（`c94b9458`）：新檔 `src/lib/app-shortcut.ts` 的 `appShortcutModifier(event, platform)`：darwin 只認 Command（同時按 Ctrl 不算）、其他平台只認 Ctrl（同時按 Meta 不算）。`src/App.tsx` 三個 window `keydown` handler（B / Shift+M、N、`` ` `` 與方向鍵）都改經 `appShortcutModifier(e, window.electronAPI.platform)`；`platform` 是 preload 的本機 `process.platform`（遠端 / detached 視窗的鍵盤也在本機，正確）。

### 修改檔案

| 檔案 | 變更 |
|---|---|
| `electron/app-menu-hide.ts` | 新增，純函式 |
| `electron/__tests__/app-menu-hide.test.ts` | 新增，4 tests |
| `electron/main.ts` | +2 行（import 在 `update-checker` 之後；`buildMenu()` 第一個 submenu 的 Quit 分隔線之前） |
| `src/lib/app-shortcut.ts` | 新增，純函式 |
| `src/lib/__tests__/app-shortcut.test.ts` | 新增，6 tests |
| `src/App.tsx` | 1 行 import＋三個 handler 的判斷式＋第一個 handler 的註解 |

### 與 PR #36 的差異

- 行為與 PR 相同（兩個純函式的回傳值、選單位置、三個 handler）。
- 測試較嚴：
  - `app-shortcut.test.ts`：darwin / win32 / linux 分開列四種組合；另加 source guard：App.tsx 中註冊 window `keydown` 的 `useEffect` 恰好 3 個、每個都含 `appShortcutModifier(e, window.electronAPI.platform)`，且 App.tsx 不再直接讀 `.metaKey` / `.ctrlKey`（PR 沒有 App.tsx 的 guard）。
  - `app-menu-hide.test.ts`：除 PR 的位置檢查外，另檢查展開處與 `{ role: 'quit' }` 之間只有那一個 `{ type: 'separator' }`。
- 註解：兩個新檔與 App.tsx 註解寫明 T1099 / U-181、xterm 焦點時不受影響的原因。
- import 位置與 PR 相同（`update-checker` 之後），commit 內文寫 `Designed from the external PR #36 as a reference only.`，沒有外部作者 `Co-authored-by`（D176）。沒有 checkout / merge PR 分支，沒有對 GitHub 寫入（只讀 `gh pr diff 36 -R gowerlin/better-agent-terminal`）。

### 驗證

- `validated_sha` 時點：兩個 commit 之後（HEAD = `c94b9458`）
- `npm ci`：exit 0（worktree 先裝依賴）
- `npm run typecheck`：0
- `npm run typecheck:electron`：0
- `npx vite build`：exit 0
- `npm run test:unit`：exit 0，**616 files passed / 2 skipped；10997 tests passed / 44 skipped**
- 新測試＋同改 `main.ts` 的既有 guard（`electron/__tests__/skia-graphite-switch.test.ts`）：3 files / 18 tests PASS

### macOS 驗收步驟（沒有 macOS 實機，未跑）

1. App 選單（`BetterAgentTerminal` 選單）：三個開資料夾項目之下出現分隔線、Hide BetterAgentTerminal、Hide Others、Show All，再分隔線、Quit。
2. Cmd+H：BAT 視窗隱藏；從 Dock 點回來恢復。Cmd+Opt+H：其他 App 隱藏；選單 Show All 恢復。
3. Cmd+B：側欄收合 / 展開；Cmd+Shift+M：最大化切換；Cmd+N：開新視窗；Cmd+`` ` ``、Cmd+←/→、Cmd+↑/↓：照舊切換。
4. 在 Claude 面板（或 Codex 面板）輸入框打幾個字，按 Ctrl+B / Ctrl+F / Ctrl+N / Ctrl+P：游標左移 / 右移 / 下一行 / 上一行，側欄**不**收合、**不**開新視窗。
5. Ctrl+B（只按 Ctrl）在輸入框以外：不收側欄（macOS 改為只認 Command）。Cmd+Ctrl+B：不收側欄。
6. 終端分頁內 Ctrl+B：照舊送進 shell / tmux（xterm 處理，本單不影響）。

### Windows / Linux 驗收步驟

1. Ctrl+B 收側欄、Ctrl+Shift+M 最大化、Ctrl+N 開新視窗、Ctrl+`` ` ``、Ctrl+←/→、Ctrl+↑/↓：照舊。
2. Win+B / Win+N（Meta）：不再觸發 BAT 快捷鍵（多半本來就被系統拿走）。
3. File 選單：只有三個開資料夾項目、分隔線、Quit，沒有 Hide 類項目（與改動前相同）。

### 可能衝突的檔

- `electron/main.ts`：同時派出的 T1098（BUG-269，GPU switch 附近）也改此檔。本單只改兩處：第 94 行（import，在 `./update-checker` 那行之後）、`buildMenu()` 內第 1691 行（`...appMenuHideItems(process.platform),`）。與 GPU switch 區段不相鄰，預期 git 可自動合併；若 T1098 也在 `update-checker` import 附近加 import，可能是相鄰行衝突，保留兩邊即可。
- `src/App.tsx`：只改三個 handler 的判斷式與 1 行 import（`./lib/worker-alerts` 之後）。

### 留待後續：面板自己的 `metaKey || ctrlKey`（本單不改）

| 檔案:行 | 按鍵 |
|---|---|
| `src/components/ClaudeAgentPanel.tsx:2031` / `:2038` / `:2045` / `:2052` | PageUp / PageDown / Home / End |
| `src/components/ClaudeAgentPanel.tsx:2183` / `:2189` / `:2195` | 縮放 `=`/`+`、`-`、`0` |
| `src/components/ClaudeAgentPanel.tsx:2201` | `p` |
| `src/components/ClaudeAgentPanel.tsx:2309` | 修飾鍵＋滾輪縮放（`wheel` 事件） |
| `src/components/CodexAgentPanel.tsx:2125` / `:2132` / `:2139` / `:2146` | PageUp / PageDown / Home / End |
| `src/components/CodexAgentPanel.tsx:2302` | `p` |
| `src/components/PathLinker.tsx:314` | `f` |

共 15 處。其中 macOS 上 Ctrl+P / Ctrl+F 也是 Cocoa 游標移動鍵（上一行 / 右移），面板若要一致化可改用 `appShortcutModifier`；行號以 `57ffc0b6` 為準。

### Commit

- 產品：`8a0ff1c2`（Hide 選單）、`c94b9458`（修飾鍵），在 `ct/T1099`；未 push、未合併
- `branch`：`ct/T1099`
- `base_sha`：`57ffc0b68a2c543db0de53bfd4d47c967d195984`
- `validated_sha`：`c94b9458cc1129c6706e416ded644ae765d42c71`
- `head_sha`：`c94b9458cc1129c6706e416ded644ae765d42c71`
- CHANGELOG 未改（塔台發版時寫）

### 遭遇問題

- 無。

### 互動紀錄

- 無提問；`CT_MODE=yolo`，沒有需要問塔台的事項。

### 後續建議

- 面板快捷鍵一致化（上表 15 處），可另開小單。
- macOS 實機驗收（上列 6 步）可交外部測試者A 或 `macos-acceptance.yml`。

---

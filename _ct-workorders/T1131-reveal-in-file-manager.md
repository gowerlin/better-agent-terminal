---
schema_version: 1
schema_kind: workorder
id: T1131
title: "BUG-280：「在檔案管理員中開啟」改成在檔案總管中選取該檔（Markdown 預覽面板 ↗、檔案樹右鍵）"
type: implementation
status: DONE
started_at: "2026-12-13T14:58:15+0800"
updated_at: "2026-12-13T15:04:56+0800"
completed_at: "2026-12-13T15:04:56+0800"
session_ids:
  - "2af7a73e-c28a-4a45-b854-9abfd62a6881"
repo: better-agent-terminal
priority: P3
sizing: S
isolation: worktree
created_at: "2026-12-13T14:56:42+08:00"
depends_on: []
related:
  - "BUG-280"
  - "D924：使用者更正原意——「在檔案總管開啟」是用檔案總管瀏覽、focus 在該檔"
  - "T1130（預覽標題列「↗ 以應用程式開啟」，已進 main `33458ab6`）、T1109（`shell:open-path` 守門 `electron/open-external-guard.ts`）"
affects_files:
  - electron/main.ts
  - electron/preload.ts
  - electron/open-external-guard.ts
  - electron/__tests__/open-external-guard.test.ts
  - src/types/electron.d.ts
  - src/components/MarkdownPreviewPanel.tsx
  - src/components/FileTree.tsx
  - src/components/__tests__/**
  - src/locales/en.json
  - src/locales/zh-TW.json
  - src/locales/zh-CN.json
  - docs/agent-guide/terminal-links.md
  - _ct-workorders/T1131-reveal-in-file-manager.md
renew_count: 0
worker_question_timeout: 30
interaction:
  mode_hint: yolo
  interactive: false
  intervention_type: context-dependent
memory_overrides:
  - "🔴 新 IPC 只在本機主行程（`ipcMain.handle`），不加進 `registerHandler` / `PROXIED_CHANNELS` / `HELPER_CHANNEL_ROLES`；只收絕對路徑（沿用 `shell:open-path` 的絕對路徑判斷，不另寫一份）；日誌不記完整路徑。`shell.showItemInFolder` 不執行檔案，不需要執行檔確認。"
  - "🔴 `shell:open-path` / `handleOpenPath` 的行為與既有測試不變；T1130 的「↗ 以應用程式開啟」與 T1109 卡片照舊用 `shell.openPath`（那兩顆本來就是開檔）。"
  - "🔴 只改「在檔案管理員中開啟」這個語意的入口：Markdown 預覽面板 ↗、檔案樹對**檔案**的右鍵項目。檔案樹對**資料夾**的右鍵、工作區右鍵（`Sidebar.tsx`）照舊開資料夾本身。"
  - "🔴 遠端視窗（路徑在遠端主機）不顯示這個入口（Markdown 預覽面板 ↗、檔案樹右鍵項目）；判斷用 `useIsKnownLocalWindow` 或 FileTree 既有的遠端判斷，在回報區說明用哪個。"
  - "🔴 T1129 同時在改 `src/locales/*.json`：只加自己需要的鍵、不重排。"
  - "🔴 回報區與 commit 內的路徑：使用者家目錄一律寫 `<使用者資料夾>`（公開 repo，D176 / D918）。不 push、不發版。"
  - "🔴 yolo：問題依 ct-exec § Questions For Tower 問塔台，不問使用者。"
---

# T1131 — 「在檔案管理員中開啟」改成在檔案總管中選取該檔

## 背景

BUG-280：使用者說明「在檔案總管開啟」的原意是開啟系統檔案管理員、瀏覽到該檔所在資料夾並選取（focus）該檔。現在：

- `MarkdownPreviewPanel.tsx` 的 ↗（`title` = `sidebar.openInExplorer`）呼叫 `shell.openPath(filePath)` → 用預設程式開啟檔案本身。
- `FileTree.tsx` 右鍵「Open in Explorer」（`handleOpenInExplorer`，約 492 行）對檔案開上層資料夾，沒有選取該檔；這個項目的文字寫死英文。

BAT 沒有對應 Electron `shell.showItemInFolder` 的 IPC。

## 任務

1. 主行程新增本機 IPC（名稱自訂，例 `shell:show-item-in-folder`）：只收絕對路徑（重用 `open-external-guard.ts` 既有的絕對路徑判斷，必要時抽成共用函式）、呼叫 `shell.showItemInFolder(path)`；非絕對路徑拒絕並記一行（不記完整路徑）。preload 與型別宣告補上。
2. `MarkdownPreviewPanel.tsx` 的 ↗ 改呼叫新 IPC；遠端視窗不顯示。`title` 照舊 `sidebar.openInExplorer`（文字已是「在檔案管理員中開啟」）；圖示可改成更像資料夾的符號，由你決定。
3. `FileTree.tsx` 右鍵項目：對**檔案**改呼叫新 IPC（選取該檔）；對**資料夾**照舊 `shell.openPath(資料夾)`。項目文字改用 i18n（可直接用 `sidebar.openInExplorer`）。遠端視窗不顯示這個項目（若目前遠端視窗會顯示，順便收掉並在回報區說明原本的行為）。
4. 測試：新 IPC 的路徑判斷（絕對 / 相對 / 空字串）、Markdown 預覽面板 ↗ 呼叫新 IPC、檔案樹右鍵檔案走新 IPC、資料夾走 `openPath`、遠端不顯示。
5. docs：`docs/agent-guide/terminal-links.md`〈系統開檔與確認〉的呼叫者表補新 IPC 與兩個入口（說明它不開檔、不需確認）。
6. commit 到 `ct/T1131`。

## 驗證

- `npm run typecheck` = 0、`npm run typecheck:electron` = 0、`npx vite build` 成功；新測試＋ `open-external-guard.test.ts`、file-tree / markdown preview 相關測試全過。
- 實機（隔離實例 `--runtime=e2e-*` 或 dev，不碰使用者正在用的 BAT）：主行程攔 `shell.showItemInFolder` / `shell.openPath` 記錄呼叫（比照 T1130 的手法），確認 Markdown 預覽面板 ↗ 與檔案樹右鍵檔案 → `showItemInFolder(該檔絕對路徑)` 1 次、`openPath` 0 次；右鍵資料夾 → `openPath(資料夾)`。
- 回報區寫 `base_sha` / `validated_sha` / `head_sha`；結束後沒有殘留程序。

---

## 回報區

### 完成狀態

- **狀態**：FIXED（BUG-280 修正完成，等使用者驗收）
- **branch**：`ct/T1131`
- **base_sha**：`7891671927708459a6c028e282fb217a708e4da7`
- **validated_sha**：`ef8062ecd010357dad739d29c486f8bcc6e1f101`
- **head_sha**：`ef8062ecd010357dad739d29c486f8bcc6e1f101`
- **session_id**：2af7a73e-c28a-4a45-b854-9abfd62a6881

### 落地檢查

PASS。C-0：`repo` = `better-agent-terminal`，`basename "$CT_HOME"` = `better-agent-terminal`。C-1：工單在 `$CT_HOME/_ct-workorders/` 下。C-3：`affects_files` 抽查都存在。C-2：工單沒有 `branch` 欄位。`CT_HOME` 已設定，`CT_WORKTREE_BRANCH` = `ct/T1131`，`BAT_WORKSPACE_ID` 有設定（只記錄、不比對）。

### 結果摘要

1. **新 IPC `shell:show-item-in-folder`**（只在本機主行程 `ipcMain.handle`，`electron/main.ts`）→ `handleShowItemInFolder`（`electron/open-external-guard.ts`）：只收絕對本機路徑，呼叫 `shell.showItemInFolder(path)`，回 `'shown'`；非絕對路徑（相對、空字串、`scheme:`、非字串）回 `'invalid'`，記一行 `[shell:show-item-in-folder] refused a path that is not absolute`（不記路徑）。沒有執行檔確認（不開檔）。
   - 絕對路徑判斷抽成共用函式 `isAbsoluteLocalPath(targetPath, platform)`，`handleOpenPath` 改用它（行為不變：原本 `''` 在 win32 / posix 的 `isAbsolute` 也都是 false；`handleOpenPath` 既有測試全過）。
   - 沒有加進 `registerHandler` / `PROXIED_CHANNELS` / `HELPER_CHANNEL_ROLES`（測試守住）。preload `shell.showItemInFolder`、`src/types/electron.d.ts` 型別已補。
2. **`MarkdownPreviewPanel.tsx`**：原 ↗（`shell.openPath(filePath)`，用預設程式開檔）改呼叫 `shell.showItemInFolder(filePath)`；圖示改成資料夾 SVG（與檔案樹右鍵項目同一個圖），`title` / `aria-label` = `sidebar.openInExplorer`。
3. **`FileTree.tsx` 右鍵項目**：對**檔案** → `shell.showItemInFolder(檔案)`（原本是 `shell.openPath(上層資料夾)`，不選取檔案）；對**資料夾** → 照舊 `shell.openPath(資料夾)`。文字由寫死的 `Open in Explorer` 改成 `t('sidebar.openInExplorer')`（英文字面相同，zh-TW「在檔案管理員中開啟」）。沒有新增 locale 鍵，三個 `src/locales/*.json` 都沒改。
4. **遠端視窗不顯示**：兩個入口都用 `useIsKnownLocalWindow`（`isRemoteWindow()` 回答前與遠端視窗都是 false）。FileTree 原本就有 `isKnownLocalWindow`（T1130 加的），直接沿用；項目前的分隔線一起隱藏。
   - 原本的行為：T1131 前遠端視窗**也會顯示**右鍵「Open in Explorer」與預覽面板 ↗，點了會把遠端分頁的路徑（client 形式）交給本機 `shell:open-path`；已一併收掉。
5. 工作區右鍵（`Sidebar.tsx`）、T1130「以應用程式開啟」、T1109 卡片都沒動，照舊 `shell.openPath`。

### 修改檔案

| 檔案 | 內容 |
|---|---|
| `electron/open-external-guard.ts` | `isAbsoluteLocalPath`、`handleShowItemInFolder`（＋型別）；`handleOpenPath` 改用共用判斷 |
| `electron/main.ts` | `ipcMain.handle('shell:show-item-in-folder', …)` |
| `electron/preload.ts` / `src/types/electron.d.ts` | `shell.showItemInFolder` |
| `src/components/MarkdownPreviewPanel.tsx` | 按鈕改新 IPC、資料夾圖示、只在本機視窗顯示 |
| `src/components/FileTree.tsx` | 右鍵：檔案走新 IPC、資料夾走 `openPath`、i18n 文字、只在本機視窗顯示 |
| `electron/__tests__/open-external-guard.test.ts` | `isAbsoluteLocalPath`、`handleShowItemInFolder`（絕對 / 相對 / 空字串 / `scheme:` / 非字串 / 執行檔不確認）、main.ts 接線、channel 只在本機 |
| `src/components/__tests__/reveal-in-file-manager-t1131.test.tsx`（新） | 預覽面板按鈕與右鍵檔案呼叫 `showItemInFolder`、右鍵資料夾呼叫 `openPath`、zh-TW 文字、遠端視窗不顯示 |
| `docs/agent-guide/terminal-links.md` | 〈系統開檔與確認〉規則補新 IPC、呼叫者表改兩個入口（並刪掉舊的「Markdown 預覽 ↗ = `shell:open-path`」列）、新小節「「在檔案管理員中開啟」選取該檔（T1131）」、驗證補新測試 |

### 驗證

| 項目 | 結果 | 證據 |
|---|---|---|
| `npm run typecheck` | PASS | exit 0（commit 前與 `ef8062ec` 各一次） |
| `npm run typecheck:electron` | PASS | exit 0（同上） |
| `npx vite build` | PASS | exit 0（同上） |
| 新測試＋相關測試 | PASS | `ef8062ec` 上 8 檔 228 項全過：`open-external-guard.test.ts`、`proxied-channels-binding.test.ts`、`reveal-in-file-manager-t1131.test.tsx`（新，7 項）、`copy-remote-path.test.tsx`、`file-tree-open-with-app-t1130` / `file-tree-unsupported-card-t1109` / `file-tree-preview-scroll` / `file-tree-markdown-elk` |
| `npm run test:unit`（全部） | PASS | commit 前：647 檔通過、2 檔略過；11611 項通過、44 項略過；exit 0 |
| 實機（隔離實例） | PASS | Playwright 起來源 build，`--runtime=e2e-t1131-1797145432582`，臨時 spec 放在 `e2e/`、跑完刪掉（沒有 commit）。主行程攔 `shell.showItemInFolder` / `shell.openPath` / `dialog.showMessageBox`（照 T1115 / T1130 的手法）。結果：IPC 直接送 `relative/notes.md`、`''` → `invalid` / `invalid`；右鍵 `notes.md` → 項目文字「在檔案管理員中開啟」，`showItemInFolder(<使用者資料夾>\AppData\Local\Temp\bat-t1131-…\w\notes.md)` 1 次、`openPath` 0 次；右鍵 `setup.ps1` → `showItemInFolder(…\setup.ps1)` 1 次、`openPath` 0 次、對話框 0 次（不開檔所以不確認）；右鍵 `docs` 資料夾 → `openPath(…\w\docs)` 1 次、`showItemInFolder` 0 次；Markdown 預覽面板（`preview-markdown` 事件開 `notes.md`）的資料夾按鈕 `title` =「在檔案管理員中開啟」，點擊 → `showItemInFolder(…\notes.md)` 1 次、`openPath` 0 次。截圖在 scratchpad（不進 repo） |
| 殘留程序 | 無 | teardown：`Terminal Server pid … alive after teardown: false`、`runtime userData removed: true`；之後查不到命令列含 `e2e-t1131` 的程序 |

- 驗證第一輪跑在 commit 前的工作樹上；commit 後在 `ef8062ec` 重跑 typecheck ×2、vite build、相關測試，所以 `validated_sha` = `head_sha`。全部單元測試與實機跑的內容與 commit 相同（commit 前後檔案沒變）。

### Commit

- 產品：`ef8062ec` fix: Open in file manager selects the file (T1131, BUG-280)（`ct/T1131`）
- 工單：收尾時在主 checkout 另做一個 commit（只含本檔），hash 不回寫本檔
- 沒有 push、沒有發版。

### 偏離與說明

- 驗證關卡第一輪跑之前漏跑了 § Tower Addenda Check 節點 1；commit 前（節點 2）與寫回報前（節點 3）都有跑，兩次都沒有新的 `## 塔台補充（…）` 段落，所以結果不受影響。
- 曾在 `electron/remote/__tests__/proxied-channels-binding.test.ts` 加「channel 只在本機」的守門，發現該檔不在 `affects_files` 後立即撤回，改寫在 `electron/__tests__/open-external-guard.test.ts`（同樣檢查 `PROXIED_CHANNELS` / `HELPER_CHANNEL_ROLES` / 沒有 `registerHandler`）。最終 commit 不含該檔變更。
- `shell.showItemInFolder` 對不存在的路徑不檢查（Electron 自己處理），與 `shell:open-path` 一樣不做存在檢查。

### 遭遇問題

- worktree 沒有 `node_modules`，先跑 `npm ci`（exit 0，結尾的 install-scripts 警告屬預期，見 CLAUDE.md「npm 12 install scripts」）。

### 後續建議

- 無。

### 互動紀錄

- [14:58] 開工：yolo、`CT_HOME` 已設定；沒有需要問塔台的問題。

### 塔台收尾補記

- 2026-12-13T15:07:28+08:00（D926）：工單狀態由 `FIXED` 改為 `DONE`（工單狀態用 DONE；BUG-280 的 `FIXED` 記在 BUG 單）。收單核對全過（validated = head = `ef8062ec`、outOfScope 0、conflicts []、dirty []、main 只前進 `_ct-workorders/**`、去識別掃描 0 命中）。因整合 worktree 正被合併工單 T1132 使用，改由 T1132〈塔台補充（執行中 #1）〉在 T1129 之後一起合併、一起驗收。

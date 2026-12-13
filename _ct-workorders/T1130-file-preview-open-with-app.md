---
schema_version: 1
schema_kind: workorder
id: T1130
title: "檔案頁籤預覽標題列加「以應用程式開啟」：用副檔名註冊的程式開啟 / 編輯"
type: implementation
status: IN_PROGRESS
repo: better-agent-terminal
priority: P3
sizing: S
isolation: worktree
created_at: "2026-12-13T14:46:09+08:00"
started_at: "2026-12-13T14:47:20+08:00"
updated_at: "2026-12-13T14:47:20+08:00"
depends_on: []
related:
  - "使用者要求（第一百六十八 session 截圖）：md 檔 preview 在檔名與 ↻ 旁加「以應用程式開啟／編輯」，用副檔名註冊的程式開啟檢視或編輯"
  - "D922：塔台定範圍——預覽中的所有檔案（md 是例子），不限 md；安全邊界沿用主行程 `shell:open-path`"
  - "T1109：不能預覽的檔案卡片「以系統程式開啟」（`SYSTEM_OPEN_EXTENSIONS` 白名單只決定那張卡片顯不顯示按鈕）、主行程 `handleOpenPath`（`electron/open-external-guard.ts`）對執行檔與含巨集 Office 檔先確認"
affects_files:
  - src/components/FileTree.tsx
  - src/components/__tests__/file-tree-*.test.tsx
  - src/locales/en.json
  - src/locales/zh-TW.json
  - src/locales/zh-CN.json
  - src/styles/**
  - docs/agent-guide/terminal-links.md
  - _ct-workorders/T1130-file-preview-open-with-app.md
renew_count: 0
worker_question_timeout: 30
interaction:
  mode_hint: yolo
  interactive: false
  intervention_type: context-dependent
memory_overrides:
  - "🔴 只經既有的 `window.electronAPI.shell.openPath(filePath)`（主行程 `shell:open-path`）；不新增 IPC、不改 `electron/open-external-guard.ts`（執行檔 / 含巨集 Office 的確認對話框照舊由主行程決定）。"
  - "🔴 只在確定是本機視窗時顯示（沿用 FileTree 既有的 `useIsRemoteWindow`；遠端視窗的路徑在遠端主機，不顯示）。"
  - "🔴 T1109 不能預覽的檔案卡片、`SYSTEM_OPEN_EXTENSIONS`、↻、T1095 重新整理、舊版橫幅（`OldVersionBanner`）行為不變；既有測試不改斷言。"
  - "🔴 T1129 同時在改 `src/locales/*.json`（不同鍵）：只加自己的鍵、不重排檔案，減少合併衝突。"
  - "🔴 回報區與 commit 內的路徑：使用者家目錄一律寫 `<使用者資料夾>`（公開 repo，D176 / D918）。不 push、不發版。"
  - "🔴 yolo：問題依 ct-exec § Questions For Tower 問塔台，不問使用者。"
---

# T1130 — 檔案頁籤預覽標題列加「以應用程式開啟」

## 背景

使用者在「檔案」頁籤預覽 `CHANGELOG.md` 時，想在標題列（檔名與 ↻ 右邊）直接用副檔名註冊的程式（例如 Typora、VS Code）開啟檢視或編輯。目前只有 T1109 的「不能預覽的檔案卡片」有「以系統程式開啟」，能預覽的檔案（md、文字、圖片）沒有入口。

塔台定範圍（D922）：**預覽中的所有檔案**都顯示這顆按鈕，md 只是使用者的例子。安全邊界在主行程：`shell:open-path` 對執行檔（`.bat` / `.ps1` / `.js` / `.vbs`…）與含巨集 Office 檔本來就先跳確認，renderer 不另做白名單。

## 任務

1. `src/components/FileTree.tsx` 的 `.file-preview-header`（約 565 行）在 ↻ 之後加一顆按鈕「以應用程式開啟」（三語 i18n；`title` / `aria-label` 寫清楚是「用系統預設程式開啟」），點擊呼叫 `window.electronAPI.shell.openPath(selectedFile.path)`。
2. 只在本機視窗顯示（`useIsRemoteWindow` 為假）；遠端視窗不顯示。
3. 樣式沿用標題列既有按鈕（`file-tree-refresh-btn` 一類），圖示或文字由你決定，與 ↻ 視覺一致、不擠壓檔名（長檔名照舊截斷）。
4. 加測試（`src/components/__tests__/` 新檔或沿用 file-tree 測試）：本機視窗顯示且點擊以該檔路徑呼叫 `shell.openPath`；遠端視窗不顯示。
5. docs：在 `docs/agent-guide/` 找最接近的檔（T1109 寫在哪就補在哪，可能是 `terminal-links.md` 或其他；以 `grep -rn T1109 docs/agent-guide` 為準，若不是 `terminal-links.md` 就改那個檔並在回報區說明）補一小段。CLAUDE.md 不必動。
6. commit 到 `ct/T1130`。

## 驗證

- `npm run typecheck` = 0、`npx vite build` 成功、相關單元測試（新測試＋ `file-tree-*.test.tsx`）全過。
- 實機（隔離實例 `--runtime=e2e-*` 或 dev，不碰使用者正在用的 BAT）：預覽一個 `.md`，按鈕出現、點了以系統預設程式開啟（截圖或日誌證據即可；不要求真的開出某個編輯器，可用系統預設行為確認）；預覽 `.ps1` 或 `.bat` 點按鈕會跳主行程確認對話框，選取消。
- 回報區寫 `base_sha` / `validated_sha` / `head_sha`、改了哪個 docs 檔；結束後沒有殘留程序。

## 觀察（不在範圍，只記錄）

- `src/components/MarkdownPreviewPanel.tsx` 的 ↗ 按鈕也呼叫 `shell.openPath(filePath)`，但 `title` 是 `sidebar.openInExplorer`（字面是「在檔案總管開啟」）。看到可在回報區提一句，不改。

---

## 回報區

（Worker 填寫）

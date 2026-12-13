---
schema_version: 1
schema_kind: workorder
id: T1130
title: "檔案頁籤預覽標題列加「以應用程式開啟」：用副檔名註冊的程式開啟 / 編輯"
type: implementation
status: DONE
waiting_user: "U-220"
repo: better-agent-terminal
priority: P3
sizing: S
isolation: worktree
created_at: "2026-12-13T14:46:09+08:00"
started_at: "2026-12-13T14:47:20+08:00"
updated_at: "2026-12-13T14:53:54+08:00"
completed_at: "2026-12-13T14:53:54+08:00"
session_ids:
  - "159457df-64c5-40cc-a9cf-5509cec1688e"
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

### 完成狀態

- **狀態**：DONE
- **完成時間**：2026-12-13T14:53:54+08:00
- **session_id**：159457df-64c5-40cc-a9cf-5509cec1688e

### 結果摘要

「檔案」頁籤預覽標題列（`.file-preview-header`）在 ↻ 右邊加了「↗ 以應用程式開啟」，對所有選取的檔案都顯示（Markdown、文字、圖片，以及 T1109 不能預覽的卡片檔），點擊呼叫既有的 `window.electronAPI.shell.openPath(selectedFile.path)`。只在確定是本機視窗時顯示；執行檔 / 含巨集 Office 檔照舊由主行程 `handleOpenPath` 跳確認。沒有新增 IPC、沒有改 `electron/open-external-guard.ts`。

### 修改檔案

| 檔案 | 內容 |
|---|---|
| `src/components/FileTree.tsx` | 標題列新按鈕（`.file-preview-open-app-btn`、`data-preview-open-with-app`、`title` / `aria-label` = `filePreview.openWithAppTitle`）；顯示條件 `useIsKnownLocalWindow()` |
| `src/styles/file-browser.css` | `.file-preview-open-app-btn`：外觀照 `.file-tree-refresh-btn`，另加 `white-space: nowrap`、`flex-shrink: 0`（長檔名由檔名截斷） |
| `src/locales/{en,zh-TW,zh-CN}.json` | `filePreview.openWithApp`（Open with app／以應用程式開啟／以应用程序打开）、`filePreview.openWithAppTitle`（「用系統為這種檔案指定的預設程式開啟（檢視或編輯）」等）；只在 `filePreview` 內 `remoteHint` 後加兩鍵，未重排 |
| `src/components/__tests__/file-tree-open-with-app-t1130.test.tsx` | 新測試 5 項 |
| `docs/agent-guide/terminal-links.md` | 〈系統開檔與確認〉加小節「預覽標題列「以應用程式開啟」（T1130，D922）」、呼叫者表加一列、〈驗證〉加一行 |

docs 檔：`grep -rn T1109 docs/agent-guide` 顯示 T1109 的開檔卡片寫在 `terminal-links.md`〈系統開檔與確認〉，所以就補在這裡（`deliverables.md` 只引用 T1109）。CLAUDE.md 未動。

### 實作取捨

- **顯示條件用 `useIsKnownLocalWindow`，不是 `useIsRemoteWindow` 為假**：工單的 memory_overrides 寫「沿用 `useIsRemoteWindow`」，同時要求「只在確定是本機視窗時顯示」。`useIsRemoteWindow()` 在偵測完成前回 `false`，遠端視窗會短暫閃出按鈕；同一個模組的 `useIsKnownLocalWindow()`（T1113）偵測完成前與遠端視窗都回 `false`，符合「確定是本機」。屬範圍內的實作細節，所以自己決定、沒問塔台。
- **不用 `file-tree-refresh-btn` class**：`file-tree-preview-scroll.test.tsx` 斷言標題列內 `.file-tree-refresh-btn` 只有 1 顆，所以另開 class、樣式照抄。
- 圖示＋文字（「↗ 以應用程式開啟」），讓人一看就知道是什麼；↗ 和 `MarkdownPreviewPanel` / `PathLinker` 的開檔圖示一樣。

### 驗證

| 關卡 | 結果 | 證據 |
|---|---|---|
| `npm run typecheck` | PASS | `tsc --noEmit -p .` exit 0，0 個錯誤（在 `head_sha` 上重跑） |
| `npx vite build` | PASS | exit 0（在 `head_sha` 上重跑） |
| 新測試＋ `file-tree-*.test.tsx` | PASS | 4 檔 23 項全過（新測試 5 項：本機 md 按鈕在 ↻ 之後、文字 / title / aria-label、點擊 `openPath(DOC_A)` 一次；`.ps1` 直接交給 `openPath`；T1109 卡片檔的標題列也有按鈕、卡片內沒有；遠端視窗不顯示；視窗綁定未知時不顯示） |
| 反向驗證 | 有效 | 暫時把條件改成 `true` → 「遠端」「未知」兩項失敗；改回後全過 |
| 較大範圍回歸 | PASS | `npx vitest run src/components src/locales src/__tests__ src/i18n`：167 檔 2286 項全過；有讀 locales 的 `src/lib` / `electron` 測試 10 檔 386 項全過（含 `open-external-guard.test.ts`、`file-preview-open.test.ts`） |
| 實機（隔離實例） | PASS | Playwright 起來源 build，`--runtime=e2e-t1130-<ts>`（第 1 次 `e2e-t1130-1797144700415`、第 2 次 `e2e-t1130-1797144743653`），臨時 spec 放在 `e2e/`、跑完刪掉（沒有 commit）。主行程攔 `shell.openPath` / `dialog.showMessageBox`（照 T1115 的錄製手法，對話框一律回取消）。結果：`CHANGELOG.md` 標題列按鈕「↗ 以應用程式開啟」、title 與 locale 一致；點擊 → 主行程 `shell.openPath` 收到 `CHANGELOG.md` 的絕對路徑 1 次、沒有對話框。`setup.ps1` 點擊 → 主行程確認對話框 1 次（`type: warning`、「要開啟「setup.ps1」嗎？」、按鈕「取消 / 開啟」、`defaultId: 0`、`cancelId: 0`）、選取消 → `openPath` 0 次。長檔名：檔名截斷（`scrollWidth > clientWidth`）、按鈕在標題列內、按鈕文字沒有溢出。截圖在 scratchpad（不進 repo） |
| 殘留程序 | 無 | 兩次 teardown：`Terminal Server ... alive after teardown: false`、`runtime userData removed: true`；結束後查不到含 `e2e-t1130` 的程序 |

### 相關通過案例判定

工單沒有〈相關通過案例〉段，不適用。

### worktree / SHA

- **branch**：`ct/T1130`
- **base_sha**：`2ae6d55d62a82a3df7d195fc467d7a20cf7ac688`
- **validated_sha**：`8d886cf82b8f8cf4b6e8fa475fe7e27de23d7097`
- **head_sha**：`8d886cf82b8f8cf4b6e8fa475fe7e27de23d7097`
- 第一輪驗證在 commit 之前、還沒 commit 的變更上跑；commit 之後在 `8d886cf8` 重跑 typecheck、vite build、file-tree 測試，所以 `validated_sha` = `head_sha`。實機與較大範圍回歸跑的是同一份內容（commit 前後檔案沒變）。
- worktree 沒有 `node_modules`：照專案慣例跑 `npm ci`（exit 0；結尾 `install-scripts` 警告是 CLAUDE.md 寫明的預期）。
- 收尾時 `git -C "$CT_WORKTREE" status --porcelain` 是空的。

### Commit

- 產品：`8d886cf8` feat(files): preview header "Open with app" for any previewed file (T1130)（`ct/T1130`）
- 工單：本次收尾 commit 在主 checkout（`git -C "$CT_HOME" commit --only`）
- 沒有 push、沒有發版。

### 落點檢查

- **結果**：PASS
- C-0：`repo` = `better-agent-terminal`、`basename "$CT_HOME"` = `better-agent-terminal` → PASS
- C-1：工單在 `$CT_HOME/_ct-workorders/` 下 → PASS
- C-3：`affects_files` 抽查的檔都在 → PASS（資訊性）
- C-2：工單沒有 `branch` 欄位，不適用
- `CT_HOME` 已設定（主 checkout）、`CT_WORKTREE_BRANCH` = `ct/T1130`、`BAT_WORKSPACE_ID` = `cc0afc4a-57e9-4f41-b2ed-a2d8bac9e36b`（只記錄）
- 模式：`CT_MODE=yolo`、`CT_INTERACTIVE=0`

### 遭遇問題

無阻擋。check-frontmatter 第一次以 `/c/…` 路徑呼叫失敗（Git Bash 不轉換路徑），改用 `cygpath -m` 後 PASS。

### 觀察（不在範圍，只記錄）

1. `src/components/MarkdownPreviewPanel.tsx` 的 ↗ 也呼叫 `shell.openPath(filePath)`，`title` 卻是 `sidebar.openInExplorer`（「在檔案總管開啟」），和實際行為（用預設程式開檔）不符。沒改（工單已列為觀察）；docs 小節裡也記了一句。
2. 既有的 FilePreview 切檔瞬間會沿用前一個檔的狀態：實機從 `setup.ps1`（卡片）切到長檔名 `.md` 時，選取當下有一次畫面是 T1109 卡片，而且顯示 `setup.ps1` 的大小（21 B）；接著 effect 跑完就正常渲染出 Markdown（第 2 輪實測：選取當下卡片數 1，之後 `.file-preview-markdown` 有內容）。原因是 `FilePreview` 沒有以檔案路徑當 key，切檔後第一次 render 用的還是舊的 state。本單沒碰 `FilePreview`；要修的話可以另開單（例如 `<FilePreview key={selectedFile.pathKey} …>`，但要確認 T1095 背景重新整理時保留捲動位置的規則不受影響）。

### 互動紀錄

（無）

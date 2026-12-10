---
schema_version: 1
schema_kind: workorder
id: T1095
title: "參考外部 PR #35 / #38 / #40 自行實作：snippet 面板停靠側欄填滿寬度、縮圖預覽相同文字不通知、檔案預覽背景刷新保留捲動"
type: improvement
status: DONE
repo: better-agent-terminal
priority: P2
sizing: S
isolation: worktree
created_at: "2026-12-10T20:08:52+08:00"
started_at: "2026-12-10T20:10:30+08:00"
updated_at: "2026-12-10T20:17:35+08:00"
completed_at: "2026-12-10T20:17:35+08:00"
session_ids:
  - "f8f515a1-c1b1-427f-a03f-744412142353"
depends_on: []
related:
  - "T1093 回報區 PR #35、#38、#40 三節（問題、正確性、建議、要改的檔）——動工前先讀；U-176：A（D809），D817"
  - "外部 PR 慣例：D119 / D752（不 merge PR、參考自行實作）；commit 內文照 T1053 前例寫 `Designed from the external PR #NN as a reference only.`，🔴 不加外部作者的 `Co-authored-by`（公開 repo 去識別化 D176）"
  - "CLAUDE.md「終端縮圖預覽（T0667 / T0714，BUG-175）」節（三個上限與 150 ms flush 不改）；`docs/agent-guide/thumbnail-preview.md`"
affects_files:
  - src/styles/env-snippets.css
  - src/components/TerminalThumbnail.tsx
  - src/components/__tests__/thumbnail-preview-dedup.test.tsx
  - src/components/FileTree.tsx
  - src/components/FileTreeMarkdown.tsx
  - src/components/__tests__/file-tree-preview-scroll.test.tsx
  - docs/agent-guide/thumbnail-preview.md
  - _ct-workorders/T1095-pr-35-38-40-reference-fixes.md
renew_count: 0
worker_question_timeout: 30
interaction:
  mode_hint: yolo
  interactive: false
  intervention_type: context-dependent
memory_overrides:
  - "🔴 不 checkout / merge / cherry-pick PR 分支：以 `gh pr diff <n> -R gowerlin/better-agent-terminal` 讀內容當參考，在本 worktree 自己寫。不對 GitHub 做任何寫入（留言、review、close 由塔台交使用者）。每個 `gh` 都帶 `-R gowerlin/better-agent-terminal`。"
  - "🔴 三件各一個 commit（#35、#38、#40 各自），commit 內文寫 `Designed from the external PR #NN as a reference only.`，不加外部作者 `Co-authored-by`。"
  - "🔴 #38：T0667 三個上限（`PREVIEW_INPUT_TAIL_CHARS` / `PREVIEW_LINES` / `PREVIEW_LINE_MAX_CHARS`）與 150 ms flush 不改；`MAX_PREVIEW_CACHE` 淘汰行為不變。#40：照 PR，另加「同檔背景刷新讀檔失敗時保留舊內容（只有換檔或手動 ↻ 才顯示錯誤）」並補測試；不改 `FileTree.tsx` 節點 `key` 含 `refreshKey` 的行為（T1093 觀察，範圍外）。"
  - "🔴 改 `src/**` → `npm run typecheck` = 0；`npm run test:unit` 全過（記數量）；`npx vite build` exit 0；worktree 內先 `npm ci`。#35 是純 CSS，回報區寫明沒有自動化驗證、需實機看停靠左 / 右側欄並拖寬拖窄（列給塔台排驗收）。"
  - "🔴 yolo：問題依 ct-exec § Questions For Tower 問塔台。commit 到 `ct/T1095`，不 push、不合併。"
---

# T1095 — 參考 PR #35 / #38 / #40 自行實作

## 背景

T1093 評估外部 PR：#35（snippet 面板停靠左右側欄時固定 280px，側欄寬則留白、窄則截掉）、#38（縮圖預覽算出相同文字仍通知訂閱者）、#40（檔案樹預覽在工作區任何檔案變動時先清成 Loading，捲動位置歸零）三件問題都存在、PR 實作正確，建議照 PR 自行實作（#40 加一項小改）。

## 任務

1. #35：`src/styles/env-snippets.css` 讓停靠在 `.left-sidebar-wrapper` / `.right-sidebar-wrapper` 的 `.snippet-sidebar` 填滿寬度（`max-width: 100%`、`box-sizing: border-box`）。
2. #38：`updatePreviewCache`（`TerminalThumbnail.tsx`）文字相同時不通知；第一次、改變、清成 `''` 照常通知；測試照 PR。
3. #40：`FileTree.tsx` / `FileTreeMarkdown.tsx` 同檔刷新原地重讀、換檔才顯示 Loading、內容相同不重畫、`readFile` 補 `.catch`、換檔時 `scrollTop = 0`、`MarkdownPreview` 以 `useMemo` 快取渲染；另加同檔背景刷新失敗保留舊內容。測試：照 PR 三個情境＋背景重讀暫時失敗。
4. docs：`thumbnail-preview.md` 補一行（#38）。

## 驗收

- 三個 commit；`npm run typecheck` = 0、`npm run test:unit` 全過（記數量）、`npx vite build` exit 0。
- 回報區：每件與 PR 的差異（若有）、#35 的實機驗收步驟。

---

## 回報區

### 完成狀態

- **狀態**：DONE（三件 Worker 範圍全部完成；#35 的實機驗收列給塔台排）
- **開始**：2026-12-10T20:10:30+08:00；**完成**：2026-12-10T20:17:35+08:00
- **session_id**：f8f515a1-c1b1-427f-a03f-744412142353

### 落點檢查

- 結論：PASS
- C-0：`repo` = `better-agent-terminal`，`basename "$CT_HOME"` = `better-agent-terminal` → PASS
- C-1：工單在 `$CT_HOME/_ct-workorders/` 之下 → PASS
- C-3：`affects_files` 可測項目的上層目錄都存在 → PASS（新檔兩個測試的 `__tests__/` 已存在）
- C-2：工單沒有 `branch` 欄位，不比對
- `CT_HOME` = `D:\ForgejoGit\@Gower_Labs\BMad-Guide\better-agent-terminal\better-agent-terminal`；`CT_WORKTREE_BRANCH` = `ct/T1095`；`BAT_WORKSPACE_ID` = `cc0afc4a-57e9-4f41-b2ed-a2d8bac9e36b`（只記錄）
- `CT_MODE` = `yolo`、`CT_INTERACTIVE` = `0`

### 做了什麼

讀 T1093 回報區 #35 / #38 / #40 三節；以 `gh pr diff <n> -R gowerlin/better-agent-terminal` 讀三個 PR 的 diff 當參考（只讀，未 checkout / merge / cherry-pick，未對 GitHub 寫入），在本 worktree 自己寫。worktree 內先 `npm ci`（exit 0）。三件各一個 commit，內文 `Designed from the external PR #NN as a reference only.`，未加外部作者的 `Co-authored-by`。

| PR | commit | 檔案 |
|---|---|---|
| #35 snippet 面板停靠側欄填滿寬度 | `161a43d9` | `src/styles/env-snippets.css` |
| #38 縮圖預覽相同文字不通知 | `9387d793` | `src/components/TerminalThumbnail.tsx`、`src/components/__tests__/thumbnail-preview-dedup.test.tsx`、`docs/agent-guide/thumbnail-preview.md` |
| #40 檔案預覽背景刷新保留內容與捲動 | `05695c51` | `src/components/FileTree.tsx`、`src/components/FileTreeMarkdown.tsx`、`src/components/__tests__/file-tree-preview-scroll.test.tsx` |

### 與 PR 的差異

- **#35**：選擇器與四個宣告（`width` / `min-width` / `max-width: 100%` / `box-sizing: border-box`）與 PR 相同；只把註解改寫成一段（說明寬側欄留白、窄側欄截掉、wrapper 自己有框線）。
- **#38**：程式邏輯與 PR 相同（`previewCache.get(id) === value` 就 return；兩個函式 export 只為測試，加了 JSDoc 註明）。測試：PR 的案例原樣保留，另加「清掉快取後重新通知」「不同分頁互不影響」兩個案例（共 3 個）。docs 在〈唯一實作〉補一行規則、〈驗證清單〉補測試檔。
- **#40**：PR 的內容全部照做（同檔原地重讀、換檔才 Loading、`setContent(prev => prev === next ? prev : next)`、`readFile` 補 `.catch`、錯誤與內容互相清除、圖片同樣處理、換檔 `scrollTop = 0`、`MarkdownPreview` 以 `useMemo(renderMarkdown, [content])`）。另加：
  - **同檔背景刷新失敗保留舊內容**：`FileTree` 新增只由手動 ↻ 遞增的 `manualRefreshKey` 傳給 `FilePreview`；effect 判斷「同檔＋不是手動 ↻」= 背景刷新。背景刷新時讀檔失敗（`result.error` 或 IPC reject），而且這個檔目前有內容 / 圖片在畫面上（`shownRef`）→ 保留原內容、不顯示錯誤；換檔或手動 ↻ 照常顯示錯誤；畫面上本來沒有內容（例如第一次讀取就失敗）也照常顯示。
  - **Worker 判斷（範圍內，未問塔台）**：`File too large`（檔案長到超過 512 KB 上限）不是暫時性失敗，背景刷新也照常顯示，避免一直顯示過時內容；其餘錯誤（`Failed to read file`、IPC reject、圖片讀取失敗）視為暫時性。若塔台要「所有失敗都保留」，只要把 `showFailure` 的第三個參數一律傳 `true`。
  - 測試：PR 三個情境原樣保留，另加 3 個：背景重讀暫時失敗（`result.error` 與 reject 各一次，內容、DOM 節點、scrollTop 都不變，之後成功的重讀原地更新）、手動 ↻ 讀檔失敗顯示錯誤、背景刷新遇 `File too large` 顯示錯誤（共 6 個）。
  - 突變檢查：暫時拿掉「背景失敗保留」判斷，新案例「keeps the shown content when a background reload fails…」失敗（1 failed / 5 passed），還原後通過。
  - 未改：`FileTree.tsx` 樹節點 `key` 含 `refreshKey` 的行為（T1093 觀察，範圍外）。

### 驗證

在最終 HEAD `05695c51` 重跑（第一次在 #40 未 commit 的工作目錄跑過一次，結果相同：615 files、10982 passed / 49 skipped）：

| 關卡 | 結果 |
|---|---|
| `npm run typecheck` | exit 0（0 個錯誤） |
| `npm run test:unit` | exit 0；Test Files 615 passed / 2 skipped（617）；Tests 10987 passed / 44 skipped（11031） |
| `npx vite build` | exit 0 |
| 相關測試（個別跑） | 縮圖 4 檔 16 tests PASS（`thumbnail-preview-dedup`、`terminal-thumbnail-preview`、`terminal-thumbnail-screen-preview`、`thumbnail-middle-click-close`）；檔案樹 3 檔 16 tests PASS（`file-tree-preview-scroll`、`file-tree-markdown-elk`、`copy-remote-path`） |

skipped 數量兩次不同（49 → 44），是環境相依的 skip，不是本單造成。

### #35 實機驗收（給塔台排，沒有自動化驗證）

#35 是純 CSS，沒有自動化測試；`npx vite build` 只證明能編譯。請在 Windows 實機（與平台無關）：

1. 把 snippet 面板停靠到**右**側欄：側欄拖寬到 > 280px → 面板填滿整個側欄、右邊沒有空白；拖窄到 < 280px → 面板跟著變窄、內容不被截掉（標題列按鈕、清單都看得到，必要時換行 / 捲動）。
2. 同樣停靠到**左**側欄，重複拖寬、拖窄。
3. 停靠在側欄時外框只有一條（wrapper 的邊框），沒有雙線。
4. 停靠回工作區分頁 → 與修改前相同（填滿分頁）。

### 相關變更的不回歸

- #38：T0667 三個上限（`PREVIEW_INPUT_TAIL_CHARS` / `PREVIEW_LINES` / `PREVIEW_LINE_MAX_CHARS`）與 150 ms flush 未改；`MAX_PREVIEW_CACHE` 淘汰用的 `Map` 插入順序不變（`Map.set` 既有 key 不改順序，相同文字更是直接 return、不 set）。
- #40：`MarkdownPreview` 也用在 `MarkdownPreviewPanel.tsx`、`App.tsx`，`useMemo` 只依 `content`（`renderMarkdown` 只讀參數），行為不變；`file-tree-markdown-elk.test.tsx`（T0879）通過。

### Worktree 證據

- `branch`：`ct/T1095`
- `base_sha`：`5f7992989c2b6df30500f12eddde076230064318`
- `validated_sha`：`05695c5182b76f274af4a69f3f9a2472149c81d3`
- `head_sha`：`05695c5182b76f274af4a69f3f9a2472149c81d3`
- `git -C "$CT_WORKTREE" status --porcelain`：空

### 遭遇問題

無。

### 互動紀錄

- [20:12 前（當時未取系統時間；以之後 #40 測試的 vitest 開始時間 20:12:54 為上限）] #40 `File too large` 在背景刷新時是否也保留舊內容 → Worker 判斷：不保留（不是暫時性失敗），範圍內小決定、未問塔台，寫在〈與 PR 的差異〉供塔台複核。

### 後續建議

- GitHub 留言與關閉 PR #35 / #38 / #40 由塔台交使用者（合入 main 之後）。T1093 的留言草稿寫「在 commit 以 `Co-authored-by` 註明出處」，與本單實際做法（commit 內文寫 `Designed from the external PR #NN as a reference only.`、不加 `Co-authored-by`，D176）不同，留言前要改寫該句。
- #35 實機驗收見上節。

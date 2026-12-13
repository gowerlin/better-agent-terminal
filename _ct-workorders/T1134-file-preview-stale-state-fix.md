---
schema_version: 1
schema_kind: workorder
id: T1134
title: "BUG-281：檔案頁籤切換檔案時，預覽不再沿用前一個檔案的狀態"
type: implementation
status: DONE
waiting_user: "U-222"
repo: better-agent-terminal
priority: P3
sizing: S
isolation: worktree
created_at: "2026-12-13T15:13:12+08:00"
started_at: "2026-12-13T15:14:47+08:00"
updated_at: "2026-12-13T15:20:36+08:00"
completed_at: "2026-12-13T15:20:36+08:00"
session_ids:
  - "cfa5cda6-99c8-4164-aed6-753768ceee10"
depends_on: []
related:
  - "BUG-281"
  - "D929：使用者要求候選開單；D930：改發 `0.8.3` 正式版（取代 pre.7）"
  - "T1095（背景 fs-watch 重新整理保留畫面與捲動；`manualRefreshKey`）、T1109（不能預覽的卡片）、T1130（預覽標題列「↗ 以應用程式開啟」）"
affects_files:
  - src/components/FileTree.tsx
  - src/components/__tests__/file-tree-*.test.tsx
  - docs/agent-guide/terminal-links.md
  - _ct-workorders/T1134-file-preview-stale-state-fix.md
renew_count: 0
worker_question_timeout: 30
interaction:
  mode_hint: yolo
  interactive: false
  intervention_type: context-dependent
memory_overrides:
  - "🔴 T1095 不回歸：背景 fs-watch 重新整理**同一個檔**時照舊保留顯示內容與捲動位置、讀取失敗保留上次內容；手動 ↻（`manualRefreshKey`）照舊。`file-tree-preview-scroll.test.tsx` 等既有測試不改斷言。"
  - "🔴 T1109 卡片、T1130 標題列按鈕、舊版橫幅（`OldVersionBanner`）、Markdown / Source 切換行為不變。"
  - "🔴 回報區與 commit 內的路徑：使用者家目錄一律寫 `<使用者資料夾>`（公開 repo，D176 / D918）。不 push、不發版。"
  - "🔴 yolo：問題依 ct-exec § Questions For Tower 問塔台，不問使用者。"
---

# T1134 — 切換檔案時預覽不再沿用前一個檔案的狀態

## 背景

BUG-281：`FileTree.tsx` 的 `FilePreview` 沒有以檔案路徑當 `key`，切到另一個檔時第一次 render 仍用前一個檔的 state，例如從 T1109 卡片（`setup.ps1`，21 B）切到 md，先閃一下卡片與舊大小，effect 跑完才顯示 Markdown（T1130 實機觀察）。

## 任務

1. 讓切到**不同檔案**時，第一次 render 就不顯示前一個檔的內容 / 卡片 / 大小 / 錯誤（顯示載入中或空白皆可）。做法由你決定（例：`<FilePreview key={selectedFile.pathKey} …>`，或在 render 期依路徑重設 state）；選 `key` 時注意捲動容器 `previewBodyRef` 在 `FilePreview` 外面，確認捲動位置與 T1095 的保留規則的互動。
2. 同一個檔的背景重新整理、手動 ↻ 的行為不變（見 memory_overrides）。
3. 加測試：從卡片檔切到 md（或從 md A 切到 md B）時，切換後第一次 render 不含前一個檔的內容 / 卡片 / 大小；同檔背景重新整理照舊保留內容。
4. docs：若 `docs/agent-guide/` 有 T1095 預覽重新整理的說明（`grep -rn T1095 docs/agent-guide`），補一句切檔重設；沒有就不改 docs，回報區說明。
5. commit 到 `ct/T1134`。

## 驗證

- `npm run typecheck` = 0、`npx vite build` 成功；新測試＋ `file-tree-*.test.tsx` 全過。
- 實機（隔離實例 `--runtime=e2e-*` 或 dev，不碰使用者正在用的 BAT）：重現 T1130 的情境（卡片檔 → md），切換當下不再出現前一檔的卡片與大小；同檔被外部改寫時內容更新、捲動位置保留。
- 回報區寫 `base_sha` / `validated_sha` / `head_sha`；結束後沒有殘留程序。

---

## 回報區

### 完成狀態

- **狀態**：DONE
- **完成時間**：2026-12-13T15:19:47+08:00
- **session_id**：cfa5cda6-99c8-4164-aed6-753768ceee10

### 落點檢查

- 結果：PASS。C-0：`repo` = `better-agent-terminal`，`basename "$CT_HOME"` = `better-agent-terminal`（worktree，依 § Worktree Isolation 第 4 點比 `CT_HOME`）。C-1：工單在 `$CT_HOME/_ct-workorders/` 下。C-3：`src/components/FileTree.tsx`、`docs/agent-guide/terminal-links.md` 存在（萬用字元與 `_ct-workorders/` 項目略過）。C-2：工單沒有 `branch` 欄位。
- `CT_HOME` = 主 checkout（`better-agent-terminal`）、`CT_WORKTREE_BRANCH` = `ct/T1134`、`BAT_WORKSPACE_ID` = `cc0afc4a-57e9-4f41-b2ed-a2d8bac9e36b`（只記錄）。`CT_MODE` = `yolo`、`CT_INTERACTIVE` = `0`。

### 結果摘要

- 原因：`FilePreview`（`src/components/FileTree.tsx`）切到另一個檔時，state 要等 effect 才清，所以切換後第一次 render 仍用前一個檔的 state（卡片＋舊大小，或前一個 Markdown）。
- 修正：在 render 期依路徑重設。新增 `renderedPath` state，`renderedPath !== filePath` 時在 render 中清掉 `content` / `imageUrl` / `error` / `unsupported` / `fileSize`、設 `loading`，所以新檔第一次 render 就是 Loading...。effect 原本切檔時的重設保留（重複執行無害）。
- 🔴 沒有用 `<FilePreview key={selectedFile.pathKey}>`：key 會把 `viewMode`（Preview / Source）一起重設，這個選擇原本跨檔保留（「Markdown / Source 切換行為不變」）。`previewBodyRef` 在 `FilePreview` 外面、切檔捲到頂端的 effect（`selectedFilePath`）沒動；同一個檔的背景刷新與手動 ↻ 不會改變 `filePath`，不經過這段，T1095 規則不變。
- 任務 4：`docs/agent-guide/` 的 T1095 記載在 `terminal-links.md`〈檔案預覽的開檔卡片（T1109）〉（`thumbnail-preview.md` 的 T1095 是縮圖快取、不相關），在卡片那節補一句切檔重設、為什麼不用 key、測試檔名。

### 變更檔案

- `src/components/FileTree.tsx`：`FilePreview` 加 render 期重設（`renderedPath`）＋註解；T1095 說明註解補「從新檔第一次 render 起」。
- `src/components/__tests__/file-tree-switch-reset-t1134.test.tsx`（新增，4 個測試）：
  1. 卡片檔（`report.xlsx`，21 B）→ md：切換後沒有任何卡片 render（mock `formatFileSize` 記錄的呼叫為空）、立即 Loading...，讀完後顯示 Markdown。
  2. md A → md B：mock `MarkdownPreview` 記錄的 render 不含 A 的內容。
  3. 同檔背景刷新（讀取懸住）：沒有 Loading...、`.file-preview-markdown` 同一節點、render 只有 A 的內容；讀完後原地更新。
  4. A 切到 Source 後切到 B：B 仍是 Source（`active`），守住不用 key 的理由。
  - 只看 DOM 抓不到中間那次 render（點擊後 React 在同一個 act 內跑完 effect），所以用 mock 記錄每次 render。
- `docs/agent-guide/terminal-links.md`：補一行（見上）。

### 驗證

| 項目 | 結果 | 證據 |
|---|---|---|
| 依賴 | PASS | worktree 沒有 `node_modules`，照專案慣例 `npm ci`（exit 0；結尾 `electron-winstaller` 的 install-scripts 警告是 CLAUDE.md 寫明的預期） |
| `npm run typecheck` | PASS | exit 0（commit 後在 `adec3f9b` 重跑） |
| `npx vite build` | PASS | exit 0（commit 後重跑） |
| 新測試＋`file-tree-*.test.tsx` | PASS | `file-tree-*` 5 檔 27 個全過；所有 import `FileTree` 的測試 7 檔 51 個全過（含 `file-tree-preview-scroll`（T1095，斷言未改）、`file-tree-unsupported-card-t1109`、`file-tree-open-with-app-t1130`、`reveal-in-file-manager-t1131`、`deliverables-t1113`、`copy-remote-path`） |
| 新測試會抓到 bug | PASS | 暫時拿掉 `FileTree.tsx` 修正（具名 stash，用完以 SHA apply＋drop，已確認沒有殘留）：測試 1、2 失敗，3、4 通過；還原後 4 個全過 |
| 實機（隔離實例） | PASS | Playwright 起來源 build，`--runtime=e2e-t1134-1797146307434`；臨時 spec 放 `e2e/`，跑完刪除（沒有 commit）。在 `.file-preview-panel` 掛 MutationObserver 記錄切檔時被移除的卡片節點。結果：① `setup.ps1`（21 B，T1109 卡片）→ `long-doc.md`：`{"cardsWithNewName":0,"cardsRemoved":1,"sizeTextsSeen":["setup.ps1:21 B"],"loadingSeen":1}`，被移除的卡片仍是 `setup.ps1` 的名字、沒有出現「新檔名＋舊大小」，接著 Loading... 再顯示 Markdown。② 同一個 md 被外部改寫：`scrollTop` 前 600、後 600，`.file-preview-markdown` 是同一個節點，內容更新成新版。③ A 切到 Source 再切到另一個 md：Source 仍 `active`。截圖在 scratchpad（不進 repo）。 |
| 實機對照（沒有修正的 build） | 重現 | 同一個 spec 在拿掉修正並重建的 build 上（`--runtime=e2e-t1134-1797146328404`）：`{"cardsWithNewName":1,"cardsRemoved":1,"sizeTextsSeen":["long-doc.md:21 B"],"loadingSeen":0}` → 失敗，證實 T1130 看到的閃一下就是這個（卡片顯示新檔名＋舊大小），也證實量法有效。之後還原修正並重建。 |
| 殘留程序 | PASS | 兩次都 `Terminal Server pid … alive after teardown: false`、`runtime userData removed: true`；結束後以 `Win32_Process` 查 `e2e-t1134` / worktree 的 electron 程序 = 0，`%APPDATA%` 沒有 `runtime-e2e-t1134` 目錄；`e2e-results/` 已刪 |

### Commit

- `branch`：`ct/T1134`
- `base_sha`：`198d7f8084a76dcf6f31d0e71473305f38f72c1b`
- `validated_sha`：`adec3f9ba17a46ec4e408af87d21cbed1d7c6c3a`
- `head_sha`：`adec3f9ba17a46ec4e408af87d21cbed1d7c6c3a`
- 產品 commit：`adec3f9b fix(file-tree): reset the preview on a file switch from the first render (BUG-281, T1134)`
- 第一輪驗證在 commit 前的變更上跑；commit 後在 `adec3f9b` 重跑 typecheck、vite build、7 檔 51 個測試，所以 `validated_sha` = `head_sha`。實機跑的內容與 commit 相同（之後沒有再改產品檔）。
- 工單 commit 在主 checkout（`git -C "$CT_HOME" commit --only`）。沒有 push、沒有發版。

### 相關不回歸判定

- T1095：同檔背景刷新保留內容與捲動、失敗保留上次內容、手動 ↻ 顯示錯誤 —— 程式路徑沒改（不改 `filePath` 就不會進重設），`file-tree-preview-scroll.test.tsx` 斷言未改且全過，實機 ② 通過。
- T1109 卡片、T1130 標題列按鈕、`OldVersionBanner`：沒改，對應測試全過。
- Markdown / Source 切換：沒改，跨檔保留（新測試 4、實機 ③）。

### 遭遇問題

- 實機 spec 第一次跑時我寫的測試檔是 20 B、斷言寫 21 B 而失敗（測試資料的問題，不是產品問題）；把檔案內容改成 21 B 後重跑通過。

### 互動紀錄

- [15:14] 開工；`CT_MODE=yolo`，沒有需要問塔台的問題。

### 後續建議

- 無。

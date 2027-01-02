---
schema_version: 1
schema_kind: workorder
id: T1211
title: "Git 面板小修（PLAN-081）：衝突檔在變更清單加「衝突」標示與說明，提供「在 VS Code 開啟」處理；未追蹤檔標示與說明一併核對"
type: implementation
status: DONE
started_at: "2027-01-02T16:34:27+08:00"
updated_at: "2027-01-02T16:43:00+08:00"
completed_at: "2027-01-02T16:43:00+08:00"
session_ids:
  - "f236d6d7-a374-40ab-bc07-f998ad30290f"
repo: better-agent-terminal
project: PLAN-081
priority: P2
sizing: S
isolation: worktree
credit: api
api_max_budget_usd: 15.21
api_cost_usd: 3.47
created_at: "2027-01-02T16:32:35+08:00"
depends_on: []
related:
  - "U-308：C（D1167）"
  - "T1202（`src/components/git-panel/WorkingChangesPanel.tsx`、`git-changes-model.ts`、`git-write-types.ts`；`git:changes` 分開 index / worktree 狀態；已知限制：衝突檔可勾選但沒有特別提示）；T1208 觀察：未追蹤檔標成 `U`（VS Code 寫法）"
  - "「在 VS Code 開啟」既有實作：`window.electronAPI.shell.openInEditor(folderPath, editorType, customPath)`（`src/components/Sidebar.tsx`、`src/types/electron.d.ts`；BUG-286 / T1171 的啟動規則）"
  - "CLAUDE.md「Git 面板的寫入操作（PLAN-081 / T1202）」節、`docs/agent-guide/git-write-operations.md`；「Dialog 不因點擊外部關閉」規則（若有新增 Dialog）"
affects_files:
  - src/components/git-panel/**
  - src/components/GitPanel.tsx
  - src/styles/file-browser.css
  - src/locales/en.json
  - src/locales/zh-TW.json
  - src/locales/zh-CN.json
  - src/components/__tests__/git-panel-write-t1202.test.tsx
  - src/components/__tests__/git-panel-conflict-t1211.test.tsx
  - docs/agent-guide/git-write-operations.md
  - _ct-workorders/T1211-git-panel-conflict-marker.md
renew_count: 0
worker_question_timeout: 0
interaction:
  mode_hint: yolo
  interactive: false
  intervention_type: context-dependent
memory_overrides:
  - "🔴 範圍：只改 renderer 的 Git 面板顯示。衝突狀態（porcelain 的 `UU` / `AA` / `DD` / `AU` / `UA` / `DU` / `UD`）的檔：在變更清單獨立一組或明顯標示「衝突」、滑過說明「先在編輯器解決衝突，再勾選 stage」；上方一行提示合併 / rebase 進行中（有衝突檔時）與「在 VS Code 開啟」按鈕（呼叫既有 `shell.openInEditor` 開工作區資料夾，editorType 依 Settings 既有設定）。🔴 不新增 IPC / channel、不改主行程與 `electron/git/**`、不改既有 `git:*` 回傳；衝突檔勾選 stage 的行為不變（git 本來就允許，標示即可）。"
  - "🔴 遠端視窗（WSL / SSH / Docker）：先確認 `openInEditor` 在遠端視窗的行為（本機路徑才能開）；不能正確開啟時按鈕不顯示或停用並說明，不自行做路徑轉換。未追蹤檔的 `U` 標示：核對是否與衝突的 `U` 容易混淆，必要時改成與衝突不同的標示或說明文字（只改顯示）。"
  - "🔴 測試：新增 `src/components/__tests__/git-panel-conflict-t1211.test.tsx`（衝突檔分組 / 標示、提示列、按鈕呼叫 `openInEditor`、遠端時的按鈕狀態、未追蹤檔標示），既有 `git-panel-write-t1202.test.tsx` 必要時只調預期值並說明。不跑 e2e 與實機。"
  - "🔴 關卡：`npm run typecheck` = 0、`npm run typecheck:electron` = 0、`npm run test:unit` 綠（負載逾時的既知偶發單跑通過即可）、`npx vite build` exit 0。CLAUDE.md 不改；docs 只補 `git-write-operations.md` 的已知限制與畫面說明。worktree 沒有 `node_modules` 時以 junction 指到主 checkout，收尾移除。"
  - "🔴 公開 repo（D176）：不寫家目錄路徑、真名、權杖。yolo：不得問使用者；問題依 ct-exec § Questions For Tower 問塔台。Git：只 commit affects_files；不 push。"
---

# T1211 — Git 面板：衝突檔標示與「在 VS Code 開啟」

## 元資料
- **工單編號**：T1211
- **狀態**：DONE
- **建立時間**：2027-01-02 16:32 (UTC+8)
- **intervention_type**：context-dependent

## 工作量預估
- **預估規模**：小
- **Context Window 風險**：低

## 背景

T1202 的已知限制：衝突檔可以勾選，但沒有特別提示。使用者選了小修（U-308：C）：在變更清單標出衝突檔並提供「在 VS Code 開啟」去處理。衝突解決本身（三方合併 UI）不做。

## 任務指令

照 memory_overrides 第 1～4 點實作、測試、跑關卡，回報。

## 驗收條件

- 衝突檔有明顯標示與說明；有衝突時有提示列與「在 VS Code 開啟」；遠端視窗的按鈕行為正確（停用或隱藏並說明）。
- 未追蹤檔標示不會與衝突混淆。
- 沒有新 IPC、沒改主行程；關卡全綠；CLAUDE.md 未改。

---

## 回報區

> 以下由 sub-session 填寫，請勿在指揮塔 session 中編輯

### 完成狀態

- **狀態**：DONE
- **落點檢查**：PASS — C-0 `repo: better-agent-terminal` = `basename "$CT_HOME"` `better-agent-terminal`；C-1 工單在 `$CT_HOME/_ct-workorders/` 下；C-3 `affects_files` 前 5 筆（排除萬用字元與工單本身）都在（`src/components/GitPanel.tsx` 等），資訊性；C-2 工單無 `branch` 欄位。`BAT_WORKSPACE_ID` = `8f9f46c0-94d8-40b7-88b4-731e5fd88bbf`（只記錄）。`CT_HOME` 已設、`CT_WORKTREE_BRANCH` = `ct/T1211`。
- **執行模式**：`CT_MODE=yolo`、`CT_RUN_MODE=print`（沒有提問、沒有 Workflow、沒有子代理）。
- **關卡**（全部在產品 commit 的內容上跑，見〈隔離分支證據〉）：
  - `npm run typecheck` exit 0（0 個 `error TS`）
  - `npm run typecheck:electron` exit 0（0 個 `error TS`）
  - `npm run test:unit` exit 0：Test Files 724 passed / 2 skipped（726），Tests 12572 passed / 44 skipped（12616），沒有失敗、沒有重跑
  - `npx vite build` exit 0
  - e2e、實機：依工單不跑
- **CLAUDE.md**：未改。**主行程 / `electron/**` / IPC**：未改（`git diff --stat -- CLAUDE.md electron` 為空）。
- **session_id**：f236d6d7-a374-40ab-bc07-f998ad30290f

### 產出摘要

**產品 commit**：`b7d15622` `feat(git-panel): mark merge conflicts, add Open in VS Code (T1211)`（branch `ct/T1211`，未 push）

| 檔案 | 改動 |
|---|---|
| `src/components/git-panel/git-changes-model.ts` | `isConflictCode`（`UU` / `AA` / `DD` / `AU` / `UA` / `DU` / `UD`）；`groupChanges` 多回 `conflicts`，衝突檔只進這組（狀態 `!`、`conflict` 欄位帶兩字代碼），不再同時出現在「已暫存」「變更」 |
| `src/components/git-panel/WorkingChangesPanel.tsx` | 最上方「合併衝突」組；衝突列紅色 `!`＋「衝突」標籤、滑過狀態欄 `衝突（UU）：…`、滑過整列「先在編輯器解決衝突，再勾選 stage」；勾選照舊 `git:stage`；未追蹤 `U` 加滑過說明；舊 bat-server 的唯讀清單也標衝突；有衝突時顯示 `GitConflictBar` |
| `src/components/git-panel/GitConflictBar.tsx`（新） | 提示列「合併或 rebase 進行中：N 個檔案有衝突…」＋「在 VS Code 開啟」：既有 `shell.openInEditor(cwd, editorType, customPath)`，editor 取 Settings `vscodeEditorType` 與對應路徑（同側欄 T1171 寫法）；失敗在列下顯示原因（沿用 `sidebar.vscodeNotFound` / `vscodeOpenFailed` 文字） |
| `src/styles/file-browser.css` | 提示列、按鈕、衝突組標題、`!`、「衝突」標籤樣式 |
| `src/locales/en.json`、`zh-TW.json`、`zh-CN.json` | `git.write.conflicts` / `conflictBadge` / `conflictStatus` / `conflictHint` / `conflictBanner` / `untrackedStatus` / `openInVscode` / `openInVscodeHint` / `openInVscodeRemote`（三語同一組鍵） |
| `src/components/__tests__/git-panel-conflict-t1211.test.tsx`（新） | 9 個測試：衝突分組與標示、勾選衝突檔仍 stage、提示列與按鈕參數、開啟失敗、遠端停用且不呼叫、未追蹤 `U` 與說明／沒有衝突時沒有提示列、舊 server 唯讀清單、`isConflictCode`、`groupChanges` |
| `docs/agent-guide/git-write-operations.md` | 唯一實作表補 `GitConflictBar`；新增〈畫面：衝突檔與未追蹤檔的標示（T1211）〉；已知限制改寫；驗證補新測試 |

- 既有 `git-panel-write-t1202.test.tsx`：**沒有改**，照常通過（它讀 `groups.staged` / `groups.unstaged`，新增的 `conflicts` 不影響）。

**判斷與取捨（yolo、print 模式下自行決定，記錄供塔台覆核）**

1. **遠端視窗的按鈕**：`shell:open-in-editor` 是 `electron/main.ts` 的本機 `ipcMain.handle`（不在 proxied 路由），在遠端視窗會拿遠端主機的路徑在本機啟動 VS Code → 開不到正確資料夾。因此遠端視窗**停用並顯示原因**（「遠端視窗無法使用：資料夾在遠端主機上，請自行以 VS Code Remote 開啟。」），不做路徑轉換。啟用條件用 `useIsKnownLocalWindow`（視窗種類還不知道時也停用），說明文字用 `useIsRemoteWindow`。
2. **開哪個資料夾**：工單寫「開工作區資料夾」；實作開的是面板目前顯示的 `cwd`（`GitPanel` 的 `activePath`：平常就是工作區資料夾，使用者在面板選了 worktree 時是那個 worktree）。原因：衝突在 worktree 時，開工作區資料夾處理不到那些衝突。平常情況與工單字面相同。
3. **衝突檔獨立一組**（工單允許「獨立一組或明顯標示」）：T1202 時衝突檔同時出現在「已暫存」（勾選）與「變更」（未勾選），兩列都標 `U`，與未追蹤的 `U` 完全相同。改成只在「合併衝突」組一列、未勾選、勾選 = `git:stage`，與「變更」組原本那一列的勾選行為相同；原本「已暫存」組那列（取消勾選 = unstage 衝突檔）不再出現——衝突檔的 index 狀態不是真的已暫存，這列原本就容易誤導。
4. **衝突標示用 `!`**（VS Code Merge Changes 的字母）＋「衝突」文字標籤；**未追蹤維持 `U`**（VS Code 寫法，T1208 觀察）並加滑過說明「未追蹤：git 尚未追蹤的新檔案（不是衝突）」。衝突檔不再顯示 `U`，兩者不會混淆。
5. **提示列不分辨 merge / rebase**：不新增 IPC 就讀不到 `.git` 的 `MERGE_HEAD` / `rebase-merge`，所以文字寫「合併或 rebase 進行中」，只在清單裡有衝突檔時出現。
6. **開啟失敗的顯示**：側欄用 `alert()`；面板內改成提示列下方的 `role="alert"` 文字（不新增 Dialog，不受 Dialog 規則影響），文字沿用側欄的翻譯鍵。

**相關通過案例**：工單沒有〈相關通過案例〉節，不適用。

### 互動紀錄

- [16:34] 開工：落點檢查 PASS、工單改 IN_PROGRESS（main checkout commit `371ca3dc`）。
- [16:36] 查 `shell:open-in-editor`：本機 `ipcMain.handle`，不在 proxied 路由 → 遠端視窗停用按鈕（取捨 1）。
- [16:39] 新測試第一次跑 1 個失敗：是測試自己的預期順序寫錯（`groupChanges` 照輸入順序排），改測試預期後 18 / 18 通過；產品程式沒改。
- [16:41] 全部關卡通過後提交 `b7d15622`；移除 `node_modules` junction。

### Renew 歷程
無

### 遭遇問題

- worktree 沒有 `node_modules`：依工單以 junction 指到主 checkout 的 `node_modules`，關卡跑完後只刪除 junction（主 checkout 的 `node_modules` 確認仍在）。第一次用 Git Bash 的 `cmd //c mklink` 建 junction 時 `cmd` 停在互動提示（逾時後停止該背景工作，沒有建立任何東西），改用 PowerShell `New-Item -ItemType Junction` 建立。
- 沒有其他問題。

### 隔離分支證據

- **branch**：`ct/T1211`
- **base_sha**：`28af100b93908feac5210797d8117af4f3b4616c`
- **validated_sha**：`b7d15622cba1c42539811b7ab211b222782810d1`（關卡跑在 base 之上尚未提交的工作樹；跑完後只做 `git add`＋commit，內容沒有再改，所以這個 commit 就是驗證過的內容）
- **head_sha**：`b7d15622cba1c42539811b7ab211b222782810d1`
- **收尾 `git status --porcelain`**（worktree）：空

### 回報時間

2027-01-02T16:42:18+08:00

---
schema_version: 1
schema_kind: workorder
id: T1120
title: "BUG-276 修正：送給 `shell:open-path` 的路徑在 Windows 統一分隔符（指揮塔「📦 產出」開檔與其他 renderer 呼叫端）"
type: bugfix
status: DONE
repo: better-agent-terminal
priority: P3
sizing: S
isolation: worktree
created_at: "2026-12-11T01:25:18+08:00"
started_at: "2026-12-11T01:27:19+08:00"
updated_at: "2026-12-11T01:36:25+08:00"
completed_at: "2026-12-11T01:36:25+08:00"
session_ids:
  - "4542c4f7-8528-4996-bbad-7cf5ae110038"
depends_on: []
related:
  - "BUG-276（T1116 觀察 2）；U-202：A（D878）"
  - "呼叫端：`src/components/ControlTowerDeliverablesView.tsx`（`group.latest.absPath`、`pathParentDir(latest.absPath)`）、`absPath` 來自 `src/lib/ct-deliverables.ts` 的 `joinRoot(folder, relPath)`（`src/lib/inbox-file-refs.ts`）；另有 `FileTree.tsx`、`PathLinker.tsx`、`MarkdownPreviewPanel.tsx` 等 `shell.openPath` 呼叫端"
  - "驗收 spec：`e2e/t1116-acceptance-pre2-b.spec.ts` D2（記錄器收到的路徑）"
affects_files:
  - src/lib/inbox-file-refs.ts
  - src/lib/ct-deliverables.ts
  - src/components/ControlTowerDeliverablesView.tsx
  - src/lib/__tests__/
  - e2e/t1116-acceptance-pre2-b.spec.ts
  - docs/agent-guide/deliverables.md
  - _ct-workorders/T1120-fix-bug276-open-path-separators.md
  - _ct-workorders/BUG-276-open-path-mixed-slashes.md
renew_count: 0
worker_question_timeout: 30
interaction:
  mode_hint: yolo
  interactive: false
  intervention_type: context-dependent
memory_overrides:
  - "🔴 修正點優先放在送出前的唯一位置（例：開檔用的絕對路徑組合函式，Windows 根目錄是 `C:\\` 形式時把相對段的 `/` 換成 `\\`），不在每個按鈕內聯。`joinRoot` 被連結判斷、`fs:stat`、已閱 key 等多處使用：改它之前先盤點所有 consumer，已閱紀錄的路徑 key（`localStorage` `bat:deliverables-seen:v1:*`）不得因此失效；若有風險，改成只在開檔前正規化。"
  - "🔴 遠端視窗（POSIX 路徑）與 macOS / Linux 路徑不變；主行程 `shell:open-path` 的安全確認判斷不碰。"
  - "🔴 驗證：`npm run typecheck` = 0、相關單元測試、`npx vite build` 成功；以 source build 跑 `e2e/t1116-acceptance-pre2-b.spec.ts`，可相加斷言 D2 記錄器收到的路徑分隔符一致。"
  - "🔴 不 push、不觸發 workflow。yolo：問題依 ct-exec § Questions For Tower 問塔台。T1117（改 `docs/agent-guide/deliverables.md`、可能動 `src/lib/ct-deliverables.ts`）、T1118 / T1119 可能同時在其他 worktree：同檔只做最小改動；e2e 失敗先單獨重跑一次再判。"
---

# T1120 — BUG-276：開檔路徑分隔符混用

## 背景

T1116 驗收時，指揮塔「📦 產出」的「以系統程式開啟」「開啟所在資料夾」送出 `<工作區根目錄（反斜線）>/docs/sheets/T1116-數據.xlsx`：根目錄是反斜線、相對部分是正斜線。Windows 的 `shell.openPath` 一般接受，但日誌與確認對話框顯示的路徑不一致。

## 任務

1. 盤點 renderer 送 `shell:open-path` 的呼叫端與路徑來源，找出哪些會混用（至少產出文件；檢查 T1109 檔案預覽卡片、待辦分頁連結、PathLinker）。
2. 在唯一位置正規化（見 memory_overrides），單元測試涵蓋 Windows 根目錄＋正斜線相對路徑、POSIX 根目錄、UNC 不受影響。
3. 以 source build 跑 t1116 spec，相加 D2 分隔符一致的斷言；更新 BUG-276 處置欄；`docs/agent-guide/deliverables.md`〈開檔〉若需補一句就補（與 T1117 可能同檔，只做最小改動）；commit 到 `ct/T1120`。

## 驗收

- Windows 上送出的路徑分隔符一致（附記錄器值）；POSIX / 遠端不變；已閱紀錄不失效。
- `npm run typecheck` = 0、單元測試通過、`npx vite build` 成功、t1116 spec（source build）通過。
- 回報區列〈相關通過案例〉：T1116 D1～D7、T1115 F1 / F2 仍成立的判定。

---

## 回報區

### 完成狀態

- **狀態**：FIXED（BUG-276 修正完成，待塔台合併與部署驗證）
- **session_id**：4542c4f7-8528-4996-bbad-7cf5ae110038

### 落點檢查

- 結果：PASS
- C-0：`repo` = `better-agent-terminal`，`basename "$CT_HOME"` = `better-agent-terminal` → PASS
- C-1：工單在 `$CT_HOME/_ct-workorders/` 之下 → PASS
- C-3：`affects_files` 前 5 項（排除 `_ct-workorders/`、萬用字元）皆存在 → PASS
- C-2：工單無 `branch` 欄 → 不適用
- `CT_HOME` = 主 checkout（better-agent-terminal）；`CT_WORKTREE_BRANCH` = `ct/T1120`；`CT_MODE` = yolo

### 結果摘要

1. 盤點 renderer 送 `shell:open-path` 的呼叫端（`src/` 全部 `shell.openPath`）：
   | 呼叫端 | 路徑來源 | 會混用？ |
   |---|---|---|
   | `ControlTowerDeliverablesView.tsx`「以系統程式開啟」/「開啟所在資料夾」 | `latest.absPath` ← `collectDeliverables` ← `joinRoot(folder, relPath)` | **會**（BUG-276 本體） |
   | `FileTree.tsx` T1109 預覽不了的卡片（兩鈕） | `selectedFile.path`；經 `openFileInFilesTab` 開進來時就是事件裡的路徑（`expandToPath` 原樣保留） | **會**：待辦分頁連結（`useInboxFileRefs` / `refLookups`）、「📦 產出」開進檔案頁籤（`absPath`、`DeliverableVersions`）都經 `joinRoot` |
   | `FileTree.tsx` 右鍵「在檔案總管開啟」 | `fs:readdir` 回的原生路徑 | 否 |
   | `PathLinker.tsx` ↗ | 終端文字解析出的路徑（原樣） | 否（照使用者 / 程式輸出原樣，不在本單範圍） |
   | `MarkdownPreviewPanel.tsx`、`Sidebar.tsx`、`SettingsPanel.tsx`、`VoiceSettingsSection.tsx` | 工作區 / 主行程給的原生路徑 | 否 |
2. 唯一修正點：`joinRoot`（`src/lib/inbox-file-refs.ts`）。根目錄符合 `^[A-Za-z]:\\`（Windows 磁碟根目錄以 `\` 書寫）時，以 `\` 接相對段並把相對段的 `/` 換成 `\`；POSIX / 遠端、`D:/…`、UNC（`\\host\share`）根目錄照舊用 `/`。不在任何按鈕內聯。
3. consumer 盤點（改 `joinRoot` 前）：`refLookups` 的 `abs`（`fs:stat`、開檔）與 `dir`（`fs:readdir`）、`useInboxFileRefs` 找到的 `abs`、`DeliverableVersions` 開工單、`collectDeliverables` 的 `absPath`（`fs:stat`、開檔、`useDeliverables` 的 memo 簽章）。比對一律經 `toPathKey` 或相對路徑：已閱 key（`localStorage` `bat:deliverables-seen:v1:*`）存的是 `pathKey`（由 `relPath` 算），不受影響；FileTree `expandToPath` / 舊版橫幅以 `toPathKey` 比對。主行程 `shell:open-path` 確認判斷未動。
4. 單元測試：`inbox-file-refs.test.ts` 原本斷言混用結果 `D:\ws/a.md` 的一行改為 `D:\ws\a.md`，另加 BUG-276 案例（Windows 根＋正斜線相對路徑、`D:\` 根、`refLookups` 的 `abs` / `rel`、POSIX、`D:/ws`、UNC 不變）；`ct-deliverables.test.ts` 加 Windows 根的 `absPath`、`pathParentDir`、`pathKey` 與 POSIX 相同。
5. e2e：`t1116-acceptance-pre2-b.spec.ts` D2 相加斷言：記錄器收到的路徑不得同時含 `\` 與 `/`，Windows 上不得含 `/`。
6. `docs/agent-guide/deliverables.md`〈開檔〉補一行（只加一個 bullet，最小改動）。

### 修改檔案

- `src/lib/inbox-file-refs.ts`（`joinRoot`）
- `src/lib/__tests__/inbox-file-refs.test.ts`
- `src/lib/__tests__/ct-deliverables.test.ts`
- `e2e/t1116-acceptance-pre2-b.spec.ts`
- `docs/agent-guide/deliverables.md`
- `_ct-workorders/BUG-276-open-path-mixed-slashes.md`（主 checkout：狀態 FIXED、處置欄）
- `src/lib/ct-deliverables.ts`、`src/components/ControlTowerDeliverablesView.tsx`：不需改（修正在 `joinRoot`，兩者自動取得）

### 驗證

| 關卡 | 結果 | 證據 |
|---|---|---|
| `npm run typecheck` | PASS（exit 0，0 錯） | commit 前與 `848693b1` 上各跑一次 |
| 相關單元測試 | PASS 5 檔 94 項 | `inbox-file-refs`、`ct-deliverables`、`deliverables-seen-store`、`deliverables-t1113`、`file-tree-unsupported-card-t1109`；commit 前與 `848693b1` 上各跑一次 |
| 全部單元測試 `npm run test:unit` | PASS 636 檔通過 / 2 skipped；11373 項通過 / 44 skipped | commit 前（工作樹內容 = `848693b1`） |
| `npx vite build` | PASS（exit 0） | commit 前（工作樹內容 = `848693b1`） |
| t1116 spec（source build） | PASS（1 passed，36.1 s） | D2 記錄器：`["C:\\Users\\<user>\\AppData\\Local\\Temp\\bat-t1116-czu9jm\\w\\docs\\sheets\\T1116-數據.xlsx", "C:\\Users\\<user>\\AppData\\Local\\Temp\\bat-t1116-czu9jm\\w\\docs\\sheets"]`，`mixedSeparators: []` |
| t1115 spec（source build，判定 F1 / F2 用） | PASS（2 passed，2.7 m）；F1、F2-card、F2-open-path、F2-dialog-shot、F2-terminal-link 皆 PASS | — |

- 依賴：worktree 沒有 `node_modules`，依 CLAUDE.md 以 `npm ci` 安裝（`electron-winstaller` install script 被擋屬預期）。
- POSIX / 遠端：單元測試證明 POSIX 根、`D:/…`、UNC 根輸出不變；元件測試（`/tmp/…` 根）全數通過。遠端視窗的根目錄是 POSIX 路徑，不受影響。macOS / Linux 未實機跑（只有單元測試）。

### 相關通過案例判定

| 案例 | 判定 | 依據 |
|---|---|---|
| T1116 D1（待辦區產出文件、開檔標已閱） | 仍成立 | t1116 spec PASS；開檔路徑改用 `\`，FileTree 以 `toPathKey` 選取（`selectedRows: 1`） |
| T1116 D2（指揮塔搜尋 / 分類 / 詳細 / 系統開啟 / 開資料夾） | 仍成立，且分隔符一致 | 記錄器值見上；詳細顯示的是 `relPath`，不變 |
| T1116 D3（覆寫後復亮） | 仍成立 | spec PASS（`d3Inbox.unread: "true"`） |
| T1116 D4（舊版橫幅與切換） | 仍成立 | spec PASS（橫幅比對用 `toPathKey`） |
| T1116 D5（含歸檔樣式） | 仍成立 | spec PASS |
| T1116 D6（格式錯誤提示） | 仍成立 | spec PASS；與路徑組合無關 |
| T1116 D7（重開後已閱保留） | 仍成立 | spec PASS（`d7Before` = `d7After`）；已閱 key 是 `pathKey`（相對路徑），舊紀錄不失效 |
| T1115 F1 | 仍成立 | t1115 spec F1 PASS |
| T1115 F2（b.xlsm 卡片 / `shell:open-path` 確認 / 終端連結） | 仍成立 | t1115 spec F2-card / F2-open-path / F2-dialog-shot / F2-terminal-link PASS；主行程確認未動 |

### Commit

- 產品（worktree）：`848693b1` fix: one path separator for Windows roots in joinRoot (BUG-276, T1120)
- branch：`ct/T1120`
- base_sha：`81981e72c7b29b266be646528b9c365f4d5890c7`
- validated_sha：`848693b18db57df0b77396dfc7978c686753344f`（typecheck 與 5 檔相關單元測試在此 HEAD 重跑；全部單元測試、vite build、t1116 / t1115 spec 在 commit 前的工作樹跑，內容與此 commit 相同）
- head_sha：`848693b18db57df0b77396dfc7978c686753344f`
- 工單與 BUG-276：主 checkout 另一個 commit（見 git log）
- 未 push、未觸發 workflow。

### 觀察（給塔台）

1. 指揮塔其他頁（`BacklogView` / `BugTrackerView` / `DecisionsView` / `BmadWorkflowView` / `ControlTowerPanel`）以 `${ctDirPath}/${…}` 內聯組路徑後 `openFileInFilesTab`；Windows 上同樣是混用路徑，但開的是 `.md`（可預覽），不會走到 T1109 卡片的 `shell:open-path`。不在本單 `affects_files`，未改；要統一可另開單改用 `joinRoot`。
2. `_bug-tracker.md` 索引未重建（不在 `affects_files`），請塔台同批更新 BUG-276 狀態。

### 互動紀錄

- [01:27] 開工（yolo，無提問）。

### 遭遇問題

- 第一次以 `python -c` 改 BUG-276 時，雙引號內的反引號被 bash 展開，表格「狀態」欄少了 commit 片段；隨即以 Edit 補正並確認內容。
- 一次 `vite build` 的日誌誤寫到 worktree 上層目錄（`.bat-worktrees/better-agent-terminal/T1120-build.log`），已刪除。

### 塔台收尾補記

- 2026-12-11 01:37：Worker 回報 FIXED 是 BUG 狀態，工單本身完成 → 改 `DONE`（L177）。依 U-203：A 以 `--no-ff` 併入 `main` `eebb8665`（與 T1117 / T1118 同檔自動合併、無衝突）；合併結果在本單 worktree 驗證：`inbox-file-refs` / `ct-deliverables` / `deliverables-t1113` 81 / 81、typecheck 0（D882）。BUG-276 FIXED 待下一個預覽版驗收；〈觀察〉1（指揮塔其他頁內聯組路徑）列為低優先候選。

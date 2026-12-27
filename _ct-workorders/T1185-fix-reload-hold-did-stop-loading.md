---
schema_version: 1
schema_kind: workorder
id: T1185
title: "BUG-288 殘留缺口：reload hold 補 `did-stop-loading` 放行＋probe 期間保護、抽成純模組（參考 PR #44）；更正 `did-fail-provisional-load` 的註解與文件"
type: bugfix
status: DONE
created_at: "2026-12-27T18:49:56+08:00"
started_at: "2026-12-27T18:52:30+08:00"
updated_at: "2026-12-27T19:03:08+08:00"
completed_at: "2026-12-27T19:02:31+08:00"
session_ids:
  - "4a409507-d642-4091-ac2f-ded7ec7c4888"
repo: better-agent-terminal
priority: P2
sizing: S
isolation: worktree
credit: api
api_max_budget_usd: 11.27
api_cost_usd: 3.71
depends_on: []
related:
  - "U-281：B（D1101）；BUG-288〈殘留缺口〉；T1183〈#44 對照結論〉第 3 點（最小修改、7 個測試情境、Electron 45.2.1 原始碼與實測 S1～S7）"
  - "GitHub PR #44 head `16f9e7752dc5b6792b825e25d904db3efade5f9b`（`electron/reload-recovery-hold.ts`、`electron/__tests__/reload-recovery-hold.test.ts` 可參考，不合併：與 main 衝突）"
  - "T1182（main `0190df8c`：`isPageLoadNavigation`、`releaseFailedReload`、`recovery-reload-hold-iframe-t1182.test.ts`）；CLAUDE.md「Recovery 提示期間的 `pty:create`」節；`docs/agent-guide/recovery-create-hold.md`"
affects_files:
  - electron/main.ts
  - electron/reload-recovery-hold.ts
  - electron/handlers/pty.ts
  - electron/__tests__/reload-recovery-hold.test.ts
  - electron/__tests__/recovery-reload-hold-iframe-t1182.test.ts
  - CLAUDE.md
  - docs/agent-guide/recovery-create-hold.md
  - _ct-workorders/T1185-fix-reload-hold-did-stop-loading.md
  - _ct-workorders/BUG-288-recovery-pending-persists-after-answer.md
renew_count: 0
worker_question_timeout: 0
interaction:
  mode_hint: yolo
  interactive: false
  intervention_type: context-dependent
memory_overrides:
  - "🔴 缺口（T1183 實測，Electron 45.2.1）：主框架換頁在提交前被取消、或換頁途中 renderer 當掉時，`did-fail-load` / `did-fail-provisional-load` 都不送、只送 `did-stop-loading`，T1182 的 hold 不放。`did-fail-provisional-load` 只在已提交的錯誤頁送出。"
  - "🔴 修法（照 T1183〈#44 對照結論〉第 3 點）：① 抽純模組 `electron/reload-recovery-hold.ts`（不 import electron；可參考 PR #44 的 `createReloadRecoveryHold`，沿用既有 `isPageLoadNavigation`，可移入此模組並保留原匯出位置或更新 import）；② `did-finish-load` 在第一個 `await` 之前標記 probing，`finally` 清除（probe 丟例外也清）；③ 加 `did-stop-loading`：hold 中、不在 probing、沒有 `pendingRecovery`、`!isLoadingMainFrame()` → 放行（`releaseCreates('reload stopped before finish')`）；④ 保留 `did-fail-provisional-load` listener（錯誤頁時與 `did-fail-load` 同送，放行要冪等）；⑤ 更正 `main.ts` 註解。🔴 probing 保護缺一不可：一般 reload 在 `did-finish-load` 之後 1 ms 內就有 `did-stop-loading`，沒保護會在 `await probeServerPtyCount` 期間提前放行。"
  - "🔴 不變：T0578（提示回答前不 spawn direct shell）、T0580（2 s 後 `RECOVERY_PENDING`、之後不建立、exit 1）、T1006（真的 reload 從主框架換頁開始 hold、re-probe 決定保留或放行）、T1182（`did-start-loading` 不 hold、只在 `isPageLoadNavigation` 時 hold、主框架失敗才放行）、T0861。既有測試不改、照樣通過；T1182 的 source guard 若因抽模組需要調整，只能改成守同一件事（並在回報區說明）。"
  - "測試（單元，用純模組＋假 webContents）：① hold 後只收 `did-stop-loading`（`isLoadingMainFrame=false`）→ 放行；② `isLoadingMainFrame=true` → 不放行；③ probe 中收到 `did-stop-loading` → 不放行，probe 結束依 `pendingRecovery` 放行或保留；④ probe 丟例外 → 仍放行；⑤ 沒 hold 時 iframe 的 `did-stop-loading` → 不動作；⑥ 第二個換頁取代第一個 → 第二個 `did-finish-load` 才放行；⑦ T1182 情境（iframe 不 hold）照舊。修正前（stash 產品檔）新情境應失敗。不寫 Electron e2e（可選，不做也行）。"
  - "文件：CLAUDE.md 同節只改一句（`did-stop-loading` 放行＋probe 保護、唯一實作模組名），總長 ≤ 100,000 字元（以 UTF-8 字元數計，目前 99,977），要加就同時精簡同一節；`recovery-create-hold.md` 更正「`did-fail-provisional-load` = 取消」的說法並補缺口與原因。BUG-288 加〈修正紀錄（T1185）〉，狀態維持 FIXED。"
  - "驗證：`npm run typecheck` = 0、`npm run typecheck:electron` = 0、相關測試＋`npm run test:unit` 全套（負載逾時的已知檔可單跑重驗並註明）、`npx vite build`。commit 訊息註明參考 PR #44。公開 repo（D176）：貢獻者寫「PR 提出者」。Git：只 commit `affects_files` 列的檔；不 push、不對 GitHub 寫入。"
---

# T1185 — BUG-288 殘留缺口：reload hold 補 `did-stop-loading`

## 元資料

- **工單編號**：T1185
- **類型**：bugfix
- **狀態**：DONE（Worker 回報 FIXED；塔台收單改 DONE，BUG-288 維持 FIXED）
- **優先級**：P2
- **對應**：BUG-288（殘留缺口）
- **建立時間**：2026-12-27 18:49 (UTC+8)

## 背景

T1182 讓 reload hold 只在主框架換頁時開始，主框架失敗才放行。T1183 讀 Electron 45.2.1 原始碼並實測：換頁未提交就取消、換頁途中 renderer 當掉時只有 `did-stop-loading`，hold 仍會卡住（症狀同 BUG-288，再做一次 View→Reload 會放行）。外部 PR #44 已有 `did-stop-loading` 防呆與 probe 期間保護，本單參考它補上。

## 任務

1. 依 memory_overrides 第 2 點實作（純模組＋接線）。
2. 依第 4 點寫測試。
3. 依第 5 點更新文件與 BUG-288。
4. 驗證（第 6 點）。

## 驗收條件

- 7 個測試情境都有；新情境修正前失敗、修正後通過；既有 recovery 相關測試不改且通過。
- typecheck 0 / 0、`test:unit` 全套過、vite build 過；CLAUDE.md ≤ 100,000 字元。

## 回報區

### 完成狀態

- **狀態**：FIXED（實作與單元驗證完成；打包版驗收併入 BUG-288 既有的待驗收項）
- **branch**：`ct/T1185`
- **base_sha**：`27faa16484c637dcec6b9b4776670e4c3001ea96`
- **validated_sha**：`9332e18edd385433c3832383bdf1ecd14a9553ea`
- **head_sha**：`9332e18edd385433c3832383bdf1ecd14a9553ea`（與 validated_sha 相同：commit 後重跑全部驗證）
- **session_id**：4a409507-d642-4091-ac2f-ded7ec7c4888

### 落點檢查

- PASS。C-0：`repo` = `better-agent-terminal`，`basename "$CT_HOME"` = `better-agent-terminal`。C-1：工單在 `$CT_HOME/_ct-workorders/` 下。C-3：`electron/main.ts` 等存在（informational）。C-2：工單沒有 `branch` 欄位。
- `CT_HOME` = 主 checkout，`CT_WORKTREE_BRANCH` = `ct/T1185`，`CT_MODE` = `yolo`，`CT_INTERACTIVE` = `0`，`CT_RUN_MODE` = `print`，`BAT_WORKSPACE_ID` = `8f9f46c0-94d8-40b7-88b4-731e5fd88bbf`，`BAT_REMOTE_TOKEN` 已設定。
- 相依：worktree 沒有 `node_modules`，依 CLAUDE.md 跑 `npm ci`（exit 0；`electron-winstaller` 的 install script 被擋屬預期）。

### 結果摘要

- 新純模組 `electron/reload-recovery-hold.ts`（不 import electron）：`createReloadRecoveryHold({ hasPendingRecovery, isLoadingMainFrame })` 記 hold 與 re-probe 狀態並回答何時放行（`noteHeld` / `takeFailedRelease` / `takeStoppedRelease` / `beginProbe` → `end`）；`isPageLoadNavigation` 移入此模組，`electron/handlers/pty.ts` 以 `export { … } from` 轉出（T1182 測試的 import 不變）。
- `electron/main.ts`：
  - 加 `did-stop-loading` → `if (reloadHold.takeStoppedRelease()) ptyManager?.releaseCreates('reload stopped before finish')`（hold 中、不在 probe、沒有 `pendingRecovery`、`!isLoadingMainFrame()`）。
  - `did-finish-load` 的第一行 `const endProbe = reloadHold.beginProbe()`（在任何 `await` 之前），probe 包在 `try`，`finally` 中 `if (endProbe())` 才走原本的 `if (!pendingRecovery) ptyManager?.releaseCreates('reload: no Recovery prompt')`；probe 丟例外也放行（例外照舊往外丟，行為同修正前）。
  - `did-fail-load` / `did-fail-provisional-load` 都保留，經 `takeFailedRelease(isMainFrame)`（只主框架、`pendingRecovery` 時不放、同一個 hold 只放一次 → 冪等）。
  - 註解更正：`did-fail-provisional-load` 只在已提交的錯誤頁送出、與 `did-fail-load` 同送；被取消的換頁 / 換頁途中 renderer 當掉只送 `did-stop-loading`。
- 設計偏離 PR #44 的一點：PR #44 把 `holdCreates` / `releaseCreates` 與原因字串搬進模組，並改了 `recovery-create-hold.test.ts` 的 source guard。該檔與 `holder-reattach.test.ts` 不在 `affects_files`、工單要求既有測試不改，所以本單讓模組只做狀態與判斷，hold / 放行呼叫與原因字串留在 `main.ts`；兩個既有測試檔一字未改且通過。

### 變更檔案

- `electron/reload-recovery-hold.ts`（新）
- `electron/main.ts`
- `electron/handlers/pty.ts`
- `electron/__tests__/reload-recovery-hold.test.ts`（新）
- `electron/__tests__/recovery-reload-hold-iframe-t1182.test.ts`（source guard 調整，見下）
- `CLAUDE.md`
- `docs/agent-guide/recovery-create-hold.md`
- `_ct-workorders/BUG-288-recovery-pending-persists-after-answer.md`（〈修正紀錄（T1185）〉、狀態列補 commit，狀態維持 FIXED）

### T1182 source guard 的調整（只改成守同一件事）

- `src.match(/reloadHold = true/g)` 長度 1 → `reloadHold.noteHeld()` 長度 1，且在 `ptyManager.holdCreates('reload: probing` 之後（仍守「main.ts 只有一處開始 reload hold」）。
- `/if \(isMainFrame && reloadHold && !pendingRecovery\)/` → 守 `if (reloadHold.takeFailedRelease(isMainFrame)) ptyManager?.releaseCreates('reload failed to load')`，並新增一個直接測 `takeFailedRelease` 的案例：iframe 失敗不放、`pendingRecovery` 時不放、主框架失敗放一次（原 regex 守的三個條件）。
- 該 `it` 的標題把「a cancelled one (did-fail-provisional-load)」改成正確說法；兩個 fail listener 都呼叫 `releaseFailedReload(isMainFrame)` 的斷言不變。

### 驗證

- 7 個情境（`electron/__tests__/reload-recovery-hold.test.ts`，假 webContents＝`EventEmitter`＋`isLoadingMainFrame()`，harness 照 `main.ts` 接線，另有 source guard 守 `main.ts` 的實際接線）：① hold 後只收 `did-stop-loading` → 放行；② `isLoadingMainFrame=true` → 不放；③ probe 中收到 `did-stop-loading` → 不放，probe 結束 0 個 PTY 放行／3 個 PTY 保留給提示（兩案）；④ probe 丟例外 → 仍放行；⑤ 沒 hold 時 iframe 的 `did-stop-loading` → 不動作；⑥ 第二個換頁取代第一個 → 第二個 `did-finish-load` 才放行；⑦ T1182 iframe / 同文件導航不 hold、iframe 失敗不放。另有：錯誤頁兩個 fail 同送只放一次、`pendingRecovery` 時任何載入事件都不放、重疊 probe。15 / 15 通過。
- 修正前會失敗：
  - 把產品檔換回 base（`main.ts`、`handlers/pty.ts` 還原、移走新模組）跑新測試與 T1182 測試 → 2 個檔都失敗（`Failed to resolve import "../reload-recovery-hold"`）。這只證明模組不存在，所以另做了下面的突變測試（每次改完就還原，模組 sha1 前後一致）。
  - 突變 a：`takeStoppedRelease` 永遠 false（等於 T1182 的狀態）→ ① 失敗。
  - 突變 b：拿掉 probe 保護 → ③（兩案）、④ 失敗。
  - 突變 c：拿掉 `isLoadingMainFrame` 檢查 → ②、⑥ 失敗。
- 既有 recovery 測試（未改）：`recovery-create-hold.test.ts`、`holder-reattach.test.ts` 通過；`recovery-reload-hold-iframe-t1182.test.ts`（調整後）通過。
- 在 `9332e18e` 上（commit 後重跑）：`npm run typecheck` exit 0；`npm run typecheck:electron` exit 0；`npm run test:unit` exit 0（703 files passed / 2 skipped；12362 tests passed / 44 skipped。commit 前在工作樹跑的那次是 12357 passed / 49 skipped，總數 12406 相同，差在依環境跳過的測試）；`npx vite build` exit 0。沒有逾時的檔。
- CLAUDE.md：99,994 字元（UTF-8 字元數，上限 100,000；原 99,977）。同節 T1182 那行改成 `did-stop-loading` 放行、probe 期間不放、唯一實作 `electron/reload-recovery-hold.ts`；為了不超過上限，同節 T0861 那行刪掉「；其他情況照舊提示」（「條件全成立 → 不跳提示」已經表達；docs 的同節內容沒刪）。
- 沒寫 Electron e2e（工單說可選）；也沒做實機驗證（渲染程序換頁途中當掉不易重現）。

### 相關通過案例判定

- 工單沒有〈相關通過案例〉節：不適用。

### Commit

- 產品：`9332e18e`（`ct/T1185`，commit 訊息註明參考外部 PR #44，以「PR author」稱呼，不寫名字）。
- 工單與 BUG-288：在 `$CT_HOME` 以 `git commit --only` 提交（本工單收尾 commit）。
- 沒有 push、沒有對 GitHub 寫入。

### 遭遇問題

- `CT_RUN_MODE=print`：照規則沒有提問、沒有用 Workflow 或背景子代理。
- 既有 source guard（`recovery-create-hold.test.ts`、`holder-reattach.test.ts`）綁住 `main.ts` 的原文，所以沒照 PR #44 把原因字串搬進模組，改成上面說明的分工。
- 暫存檔（編輯用的 python 腳本、commit 訊息、日誌）放在 worktree 外的 `.bat-worktrees/` 下，收尾時已刪除。

### 後續建議

- 打包版驗收照 BUG-288 既有的「待驗收」走；本單不需要另外驗收步驟。
- 〔推論，未處理〕re-probe 期間使用者又按一次 View→Reload：第二次換頁不會再 hold（已 held），第一次的 probe 結束就放行，第二次頁面的 `pty:create` 可能先於它的 re-probe 到達。這是 T1006 原本就有的情況，不在本單範圍，要不要處理由塔台決定。

### 互動紀錄

- 無（`CT_RUN_MODE=print`，沒有提問、沒有塔台補充）。

## 塔台收單補記（2026-12-27 19:03 (UTC+8)，D1105）

- 核對：`ct/T1185` 一個 commit `9332e18e` = `validated_sha`；7 檔都在 `affects_files`；`bat_worktree_status` `outOfScopeFiles` []、`conflicts` []、`dirty` []；`main.ts` diff 已讀（純模組只判斷、hold／放行呼叫與原因字串留在 `main.ts`；`beginProbe` 在第一個 `await` 之前、`finally` 結束；probe 丟例外也放行＝比修正前好）。
- 接受：T1182 source guard 的調整（守同一件事、另加直接測 `takeFailedRelease` 的案例）；CLAUDE.md 99,994 字元；為守上限刪去 T0861 行「；其他情況照舊提示」（docs 原文保留）。
- 突變測試 a / b / c 證明三個新防線各自有測試守住。
- 〔Worker 推論，未處理〕re-probe 期間又按 View→Reload 的競態是 T1006 原有情況 → 記為低優先候選，不開單。
- API 額度：`apiCost` USD 3.71（上限 11.27，55 回合，`final: true`）。
- 合併：base `27faa164` 之後 main 已有 T1184 的產品檔，直接合併判準第 1 條不成立 → 派合併工單 T1188（模式 ② `conflict`；`merge-tree` 無衝突）。

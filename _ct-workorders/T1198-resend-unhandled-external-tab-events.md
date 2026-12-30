---
schema_version: 1
schema_kind: workorder
id: T1198
title: "主行程記住 renderer 還沒處理的外部建立分頁（`terminal:created-externally`）與關閉請求（`terminal:close-requested`），視窗載入完成時補送（BUG-290）"
type: bugfix
status: DONE
created_at: "2026-12-30T20:37:52+08:00"
started_at: "2026-12-30T20:46:17+08:00"
updated_at: "2026-12-30T21:02:56+08:00"
completed_at: "2026-12-30T21:02:56+08:00"
session_ids:
  - "28922b1a-7ff2-4e10-ba48-b2815d3c28ae"
repo: better-agent-terminal
priority: P2
sizing: M
isolation: worktree
depends_on:
  - T1197
related:
  - "BUG-290；T1196 回報區〈查證結論〉3、〈後續建議〉1；BUG-289；U-292：A（D1129）"
  - "CLAUDE.md「Worker 分頁回收（PLAN-041 / T0535，D144）」節（`WorkerCloseScheduler`、`ownsTerminalForCloseRequest` → `closeTerminalNow`）、「塔台派工落點」（`electron/dispatch-workspace.ts`）、「helper 唯讀查詢 channel」節接回的 Worker（`WorkerLaunchPersistence`，T1068）、「Detached workspace 視窗的持久化」、「Recovery 提示期間的 `pty:create`」；`docs/agent-guide/renderer-unresponsive.md`（T1196）"
affects_files:
  - electron/main.ts
  - electron/close-worker.ts
  - electron/terminal-command-handlers.ts
  - electron/pending-tab-events.ts
  - src/App.tsx
  - src/stores/workspace-store.ts
  - "electron/__tests__/** （只限本單新增或更新的測試）"
  - "src/stores/__tests__/** （只限本單新增或更新的測試）"
  - "src/__tests__/** （只限本單新增或更新的測試）"
  - "e2e/t1198-*.spec.ts"
  - docs/agent-guide/renderer-unresponsive.md
  - docs/agent-guide/worker-tab-recycle.md
  - CLAUDE.md
  - _ct-workorders/BUG-290-external-tab-events-lost-when-renderer-hangs.md
  - _ct-workorders/T1198-resend-unhandled-external-tab-events.md
renew_count: 0
worker_question_timeout: 30
interaction:
  mode_hint: yolo
  interactive: false
  intervention_type: context-dependent
memory_overrides:
  - "🔴 開工前確認 T1197 已合併進 main（main 有 `electron/renderer-unresponsive.ts`）；沒有就停下回報 BLOCKED。"
  - "🔴 目標：主行程記住「已送出 `terminal:created-externally`、但 renderer 還沒確認處理」的分頁，與「已送出 `terminal:close-requested`、但分頁還沒關」的請求；該視窗載入完成（重新載入、當掉後重載、`forceReloadRenderer`）時依原順序補送。確認方式由 Worker 依現況決定（建議：renderer 處理後回一個本機 IPC ack，或主行程看到該 id 出現在該視窗的 `workspace:save` / 分頁關閉時移除），回報區說明理由。唯一實作放新模組 `electron/pending-tab-events.ts`（純邏輯、不 import electron、可單元測試），`main.ts` 只接線。"
  - "🔴 範圍：只限 helper 派工（`createWithCommand` 等送 `terminal:created-externally` 的路徑）與 `--close-worker`（`WorkerCloseScheduler` 送 `terminal:close-requested`）。其他外部建立（若有）照舊、在回報區列出沒涵蓋的路徑。🔴 renderer 端必須冪等：補送的分頁已存在 → 不重複建立；補送的關閉對象已不在 → 不動作、不報錯。"
  - "🔴 不變：PTY 生命週期（不殺、不重建）、Recovery create hold 與 `RECOVERY_PENDING`（T0578 / T0580）、reload hold（T1006 / T1182 / T1185）、worktree 派工、歸屬判斷（`BAT_TOWER_TERMINAL_ID` / `withSavedWorkerOwnership`，不接受請求參數）、`--close-worker` 的 exit code 與等安靜規則（T0545）、detached 視窗持久化規則（T0453 / T0491：detach 期間終端清單歸 detached 視窗）、helper 派工的 stdout / exit code。正常（renderer 沒卡住）時行為與現在相同，只多記錄與 ack。"
  - "🔴 BAT 整個重開（主行程結束）：評估能否沿用 `worker-launches.json`（`WorkerLaunchPersistence`，T1068）讓「Terminal Server 存活、使用者選保留」時把沒進存檔的 Worker 分頁補回；修法小而安全才做，否則寫成後續建議。只在記憶體的部分不寫檔。"
  - "🔴 日誌：補送與確認各記一行（例 `[pending-tab-events] resend created=<n> close=<n> window=<id>`），只記 terminal id 前 8 碼、工單編號、數量，不記命令、env、權杖。"
  - "🔴 驗證：`npm run typecheck` = 0、`npm run typecheck:electron` = 0、`npm run test:unit`（全套；負載逾時的已知檔可單跑重驗並註明）、`npx vite build`。單元測試：記住 / 確認 / 補送順序 / 冪等 / 視窗關閉時清掉 / 正常路徑不補送。e2e `e2e/t1198-*.spec.ts`：沿用 T1196 的做法讓 renderer 卡住（主行程 emit `unresponsive` 替身、`forceReloadRenderer`），卡住期間 helper 派一個分頁與對另一個 Worker `--close-worker`，重載後新分頁出現且接著同一個 PTY、被關的分頁已關；本機無法穩定跑就在回報區說明。"
  - "🔴 CLAUDE.md 合併後約 99,994 字元（上限 100,000）：只在「Worker 分頁回收」節加一點（≤ 2 行：用途、🔴 冪等與不變式、唯一實作、連到 docs），同節精簡等量文字，改完 ≤ 100,000（回報區寫字元數）；細節寫進 `docs/agent-guide/worker-tab-recycle.md` 與 `renderer-unresponsive.md`。BUG-290：〈處理紀錄〉補一行修正內容與 commit，狀態 FIXED。"
  - "🔴 公開 repo（D176）：程式、測試、回報區、commit 不寫家目錄路徑、客戶名、key。Git：只 commit `affects_files` 列的檔，在 `ct/T1198` 分支 commit，不合併、不 push、不發版。"
---

# T1198 — 補送 renderer 沒處理的分頁事件

## 元資料

- **工單編號**：T1198
- **類型**：bugfix
- **狀態**：FIXED
- **優先級**：P2
- **對應**：BUG-290（U-292：A，D1129）
- **建立時間**：2026-12-30 20:37 (UTC+8)

## 背景

T1196 查證：helper 派工的新分頁（`terminal:created-externally`）與 `--close-worker`（`terminal:close-requested`）都要 renderer 處理。renderer 卡住、當掉或重新載入時這些訊息會遺失，Worker 的 PTY 仍在 Terminal Server 上跑，但畫面沒有分頁、存檔也沒有它；該關的分頁也沒關。T1196 新增的「重新載入視窗」讓這種情況更容易發生。詳見 BUG-290。

## 任務

1. 依 memory_overrides 實作記錄、確認、補送。
2. 評估 BAT 整個重開時的補回。
3. 單元測試＋e2e。
4. 文件；BUG-290 改 FIXED。
5. 驗證。

## 驗收條件

- [ ] renderer 卡住期間的 helper 派工，重新載入後分頁出現並接著同一個 PTY；`--close-worker` 重新載入後生效
- [ ] 補送冪等，正常路徑行為不變
- [ ] typecheck 0 / 0、`test:unit` 全套、vite build 通過；CLAUDE.md ≤ 100,000 字元
- [ ] `git diff --stat` 只有 `affects_files` 的檔
- [ ] 回報區列：確認方式與理由、沒涵蓋的路徑、BAT 重開的評估、e2e 結果、D176 檢查

---

## 回報區

### 完成狀態

- **狀態**：FIXED（BUG-290 修正完成，等發版後驗收；Worker 範圍的驗收條件全部通過）
- **session_id**：28922b1a-7ff2-4e10-ba48-b2815d3c28ae
- **branch**：`ct/T1198`
- **base_sha**：`1f76c68ca34263b256e26687cb197f646f594af2`
- **validated_sha**：`97a7ceb8ca4d70bdad75d4a55c88435f219a027c`
- **head_sha**：`97a7ceb8ca4d70bdad75d4a55c88435f219a027c`（= validated_sha；typecheck / vite build / 全套 unit 在 HEAD 重跑）

### 落點檢查

- 結果：PASS。C-0：frontmatter `repo` = `better-agent-terminal`，`basename "$CT_HOME"` = `better-agent-terminal` → PASS。C-1：工單在 `$CT_HOME/_ct-workorders/` 下 → PASS。C-3：`electron/main.ts` 等存在 → PASS。C-2：工單沒有 `branch` 欄位，不比對。
- `CT_HOME` 已設定；`CT_WORKTREE_BRANCH` = `ct/T1198`；`BAT_WORKSPACE_ID` = `8f9f46c0-94d8-40b7-88b4-731e5fd88bbf`（只記錄）；`CT_MODE` = `yolo`、`CT_INTERACTIVE` = `0`、`CT_RUN_MODE` 未設定。
- 開工前置：main 有 `electron/renderer-unresponsive.ts`（`git ls-tree main` 命中）→ 繼續。
- 依賴：worktree 沒有 `node_modules`，照專案慣例 `npm ci` 後執行驗證。

### 產出摘要

| 檔案 | 內容 |
|---|---|
| `electron/pending-tab-events.ts`（新） | 唯一實作 `PendingTabEvents`（記住 / 確認 / 補送 / 清除 / 上限 64）、`withPendingTabEventRecording`（包 emit，只記兩個 channel，回傳值不變）、`resendPendingTabEvents`（依原順序送給一個視窗、記一行）。純邏輯、不 import electron。 |
| `electron/main.ts` | 只接線：`createWithCommand`（`registerTerminalHandlers`）與 `WorkerCloseScheduler` 的 emit 改用 `tabEventEmit`；每次 `workspace:save`（含 detached 的 `saveDetachedWorkspace`）後 `confirmPendingTabsSaved()`；`onPtyExit` → `terminalEnded`；`window-all-closed` → `clear`；`terminal:resend-tower-roles` handler 在送完塔台宣告後 `resendPendingTabEventsTo(sender)`（回傳值仍是塔台數）。 |
| `electron/__tests__/pending-tab-events.test.ts`（新） | 16 項：正常路徑不補送、close 只由 PTY 結束確認、補送順序、同一分頁 created 先於 close、未確認前每個就緒視窗都補送、PTY 已不在不送、同事件取代舊的、所有視窗關閉清空、上限、無 id 忽略、send 失敗、日誌不含命令 / cwd / 完整 id、emit 包裝、main.ts 接線 source guard。 |
| `src/stores/__tests__/workspace-store.pendingTabResend.test.ts`（新） | renderer 冪等：重送已持有的分頁不建立、不存檔；別的視窗的工作區略過；不在的關閉對象不動作；App.tsx 兩個 listener 與就緒呼叫的 source guard。 |
| `e2e/t1198-resend-pending-tab-events.spec.ts`（新） | 見〈驗證〉。 |
| `docs/agent-guide/renderer-unresponsive.md` | 新節「補送 renderer 沒處理的分頁事件（T1198 / BUG-290）」（規則、確認方式、Recovery 期間先等、冪等、沒涵蓋、日誌格式、BAT 重開評估）；更新〈查證〉第 3 點、〈已知限制〉、〈驗證〉。 |
| `docs/agent-guide/worker-tab-recycle.md` | 加一點，連到上節。 |
| `CLAUDE.md` | 「Worker 分頁回收」節加一點（1 行），同節精簡等量文字（等待使用者提示的實作清單改指 docs、✕ 路徑一句、測試說明括號、docs 連結前的清單）。**99,994 → 99,991 字元**。 |
| `_ct-workorders/BUG-290-…md` | 狀態 FIXED，〈處理紀錄〉補一行（含 commit `97a7ceb8`）。 |

`electron/close-worker.ts`、`electron/terminal-command-handlers.ts`、`src/App.tsx`、`src/stores/workspace-store.ts` 列在 `affects_files`，但不需要改：記錄在 main 包 emit 做；renderer 既有的 listener 已經冪等。

### 確認方式與理由

- **補送時機 = renderer 既有的「視窗就緒」呼叫 `terminal:resend-tower-roles`（T1025）**，不是主行程的 `did-finish-load`：T1025 / BUG-254 實測 `did-finish-load` 早於 React 註冊 listener，在那時送會遺失。renderer 在工作區載入完（`profileReady`）才呼叫這個本機 IPC，所有 listener 都已註冊、存檔的分頁都已在 store。沿用它就不必新增 channel、改 preload（preload / `electron.d.ts` 不在 `affects_files`）。重新載入、當掉後重載、`forceReloadRenderer` 都會走到這一步。只送給 `senderIsLocalWindow` 的視窗。
- **`created` 的確認 = 分頁出現在視窗存檔**（`workspace:save` 後以 `savedTabsFromRegistry` 查），不採 renderer ack：renderer 加進 store 但還沒存檔就又卡住，重載後一樣會遺失；看存檔才是真的「不會再丟」。detached 視窗的存檔也會確認。
- **`close` 的確認 = PTY 結束**（`onPtyExit`；關分頁會殺 PTY）。不能看存檔：還沒補回的分頁本來就不在存檔裡，任何一次存檔都會誤判。
- **Recovery 提示期間先等 `pty:create` 放行**：第一版 e2e 實測，補送在 Recovery 提示回答前送出 → 關閉殺掉 W1 的 PTY → 該分頁被 hold 扣住的 `pty:create` 放行後替已關閉的 id 起了新 shell（pid 不同，孤兒）。改成 `isCreateHeld()` 時 `await whenCreatesReleased()`（不帶 id，不算進 held 清單），再等一輪 `setImmediate`，讓被放行的 create 先跑完（SKIP），才送關閉。hold、放行、`RECOVERY_PENDING` 都沒改。
- 冪等：`addExternalTerminal` 同 id 直接回 null（不存檔）；`workspaceResolved` 且本視窗沒有該工作區 → 略過（與第一次廣播相同）；關閉對象不在 → `ownsTerminalForCloseRequest` false。同一分頁 created + close 依原順序（created 先）。
- 正常路徑：事件照舊送出，第一次存檔就確認，只多一行 `confirmed … by=saved`；就緒時沒東西可補。

### 沒涵蓋的路徑

- 視窗自己呼叫的建立（`ctx.windowId` 有值：Claude 面板「▶ 執行」、視窗的 create-with-command）本來就不送 `terminal:created-externally`，分頁由該視窗自己加入，不需要。
- 遠端 profile 視窗（事件來自它的 bat-server）與 headless bat-server 送給 client 的事件：不在本機主行程，不記錄、不補送。
- detached 視窗關閉、父視窗 `workspace:adopt-detached` 之前 detached 沒存到的分頁：照舊。
- PTY 在重載前就自己結束的新分頁：補送時 PTY 已不在 → 不補。
- BAT 整個重開：見下。

### BAT 整個重開的評估（未做，後續建議）

`worker-launches.json`（`WorkerLaunchPersistence`）只存 terminal id、pid、preset、`CT_MODE` / `CT_INTERACTIVE`，沒有工作區、cwd、塔台 id、工單。要在「Terminal Server 存活、選保留」時把沒進存檔的 Worker 分頁補回，需要 ① 擴充存檔格式、② 接回後對照存檔找出孤兒 PTY、③ 新增一條 renderer 建立分頁的路徑（目前接回只從存檔還原），三處都碰到 T1068「值只放回同一個程序」與 Recovery 流程，不是小而安全的修改。**建議**另開單：存 `{ terminalId, pid, workspaceId, cwd, towerTerminalId, workorder }`，同 pid 接回且不在任何存檔 → 以 `terminal:created-externally` 形狀送給就緒視窗（可沿用本單的補送路徑）。

### 驗證

| 項目 | 結果 |
|---|---|
| `npm run typecheck` | 0（exit 0，HEAD 重跑） |
| `npm run typecheck:electron` | 0（exit 0，HEAD 重跑） |
| `npx vite build` | 通過（exit 0，HEAD 重跑） |
| `npm run test:unit`（全套） | 716 files passed / 2 skipped；12,480 tests passed / 44 skipped（HEAD 重跑，與 commit 前一次相同） |
| e2e `e2e/t1198-resend-pending-tab-events.spec.ts` | **通過**（Windows 本機，3 次：修正前 1 次失敗即上面的競態，修正後單跑 1 次、與 t1196 / t0535 一起 1 次）。流程：派 W1（正常存檔、`confirmed … by=saved`）→ renderer 120 s 忙迴圈（`executeJavaScript('1')` 3 s 不回）→ 卡住期間派 W2、`--close-worker` W1（都 exit 0；存檔沒有 W2、W1 未關、PTY 還在）→ 主行程 `emit('unresponsive')` → 提示替身回答「重新載入」→ Recovery「恢復 session」→ `resend created=1 close=1 window=webContents#1 (created:<W2>/T1198,close:<W1>/T1197)`、W2 進存檔且 Terminal Server registry 的 shell pid 不變、寫 `echo` 後 buffer 同時有派工輸出與新輸出、W1 不在存檔且 PTY 結束（`confirmed close … by=pty-ended`）。 |
| e2e 回歸 `e2e/t1196-renderer-unresponsive.spec.ts`、`e2e/t0535-close-worker.spec.ts` | 通過（與 t1198 同一輪，3 passed） |
| `git diff --stat base..HEAD` | 只有 `affects_files` 的 8 個檔（BUG-290 / 本工單在主 checkout 另 commit） |
| D176 | diff 以 `.private/` 對照表的檢查樣式與常見金鑰樣式掃過：0 命中。程式、測試、文件、commit 只用 `os.tmpdir()` / 範例路徑。 |

### 相關通過案例判定

工單沒有〈相關通過案例〉段，不適用。

### 遭遇問題

- e2e 第一版抓到補送與 Recovery create hold 的競態（見〈確認方式與理由〉），已修正並重驗。
- 第一次 Phase 3 的驗證在〈塔台補充〉檢查（節點 1）之前跑；之後節點 2、3 檢查都沒有新段落，驗證也在 HEAD 重跑，不影響結果。

### 後續建議

1. BAT 整個重開時補回沒進存檔的 Worker 分頁（見上方評估）。
2. （觀察）關閉剛掛上、`pty:create` 還在路上的分頁時，晚到的 create 可能替已關閉的 id 起新 shell——本單只在補送路徑避開（等 hold 放行），通用的 renderer 端防護（`createPtyWithReplay` 前確認分頁仍在）可另開單評估。

### Commit

- 產品：`97a7ceb8` `fix: resend tab events a stuck renderer never handled (T1198, BUG-290)`（`ct/T1198`，未合併、未 push）
- 工單＋BUG-290：主 checkout 收尾 commit（見 git log）

### 互動紀錄

- [20:46] 開工；`CT_MODE=yolo`，沒有向塔台提問。
- [20:54] e2e 第一版失敗（debug log 時間）（補送早於 Recovery 回答 → W1 被重建成孤兒 shell）→ 補送改為等 create hold 放行 → 重跑通過。

### 塔台收尾補記

- 2026-12-30 21:03 塔台收單：工單狀態 FIXED → DONE（工單的最終態用 DONE；BUG-290 維持 FIXED，等發版後驗收）。後續建議 1（BAT 整個重開時補回）、2（晚到的 `pty:create` 替已關閉 id 起 shell）列為低優先候選（D1132）。

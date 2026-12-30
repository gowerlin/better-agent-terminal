---
schema_version: 1
schema_kind: workorder
id: T1198
title: "主行程記住 renderer 還沒處理的外部建立分頁（`terminal:created-externally`）與關閉請求（`terminal:close-requested`），視窗載入完成時補送（BUG-290）"
type: bugfix
status: IN_PROGRESS
created_at: "2026-12-30T20:37:52+08:00"
started_at: "2026-12-30T20:46:17+08:00"
updated_at: "2026-12-30T20:46:17+08:00"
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
- **狀態**：IN_PROGRESS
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

（Worker 填寫）

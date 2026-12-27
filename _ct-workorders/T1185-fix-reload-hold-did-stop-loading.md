---
schema_version: 1
schema_kind: workorder
id: T1185
title: "BUG-288 殘留缺口：reload hold 補 `did-stop-loading` 放行＋probe 期間保護、抽成純模組（參考 PR #44）；更正 `did-fail-provisional-load` 的註解與文件"
type: bugfix
status: PENDING
created_at: "2026-12-27T18:49:56+08:00"
updated_at: "2026-12-27T18:49:56+08:00"
repo: better-agent-terminal
priority: P2
sizing: S
isolation: worktree
credit: api
api_max_budget_usd: 11.27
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
- **狀態**：PENDING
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

（Worker 填寫）

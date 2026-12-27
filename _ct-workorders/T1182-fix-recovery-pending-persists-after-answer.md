---
schema_version: 1
schema_kind: workorder
id: T1182
title: "BUG-288：查明回答 Recovery 提示後派工仍回 `RECOVERY_PENDING`、新終端主畫面空白的根因（讀 2026-12-27 兩份日誌）；根因明確且改動小就修＋測試，否則停下回報修法選項"
type: bugfix
status: IN_PROGRESS
created_at: "2026-12-27T17:35:06+0800"
started_at: "2026-12-27T17:37:07+0800"
updated_at: "2026-12-27T17:37:07+0800"
repo: better-agent-terminal
priority: P1
sizing: M
isolation: worktree
depends_on: []
related:
  - "BUG-288；專案B TextChat 塔台交辦（該 repo `_ct-workorders/_handover-2026-12-27-bat-recovery-pending-stuck.md`，截圖 `_ct-workorders/_attachments/2026-12-27-bat-new-terminal-blank.png`）"
  - "CLAUDE.md「Recovery 提示期間的 `pty:create`（T0578 / BUG-146）」節；`docs/agent-guide/recovery-create-hold.md`；`docs/agent-guide/terminal-server-recovery.md`（BUG-244 / T1006「Recovery「重新開始」不是當機」、PLAN-065 W5 / T0861 自動接回）"
affects_files:
  - electron/main.ts
  - electron/pty-manager.ts
  - electron/handlers/pty.ts
  - electron/terminal-command-handlers.ts
  - src/components/RecoveryPrompt.tsx
  - src/locales/en.json
  - src/locales/zh-TW.json
  - src/locales/zh-CN.json
  - electron/__tests__/
  - src/components/__tests__/
  - CLAUDE.md
  - docs/agent-guide/recovery-create-hold.md
  - _ct-workorders/T1182-fix-recovery-pending-persists-after-answer.md
  - _ct-workorders/BUG-288-recovery-pending-persists-after-answer.md
renew_count: 0
worker_question_timeout: 30
interaction:
  mode_hint: yolo
  interactive: false
  intervention_type: context-dependent
memory_overrides:
  - "🔴 先診斷、再動手：讀 `%APPDATA%/BetterAgentTerminal/Logs/debug-20261227-164807.log`（16:48～17:33 那次啟動）與 `debug-20261227-173303.log`（17:33 再啟動），以及同目錄或 `BAT_USER_DATA` 下 `bat-scripts.log` 2026-12-27 16:30～17:40 的行。找出：① hold（`holdCreates` / `whenCreatesReleased` / `RECOVERY_PENDING`）每次開始與放行的時間與來源；② 16:50 放行後為什麼又進入 hold（17:04:48 多出兩個 renderer：另開視窗、View→Reload、detached、profile 視窗？）；③ Recovery 提示在哪個視窗、有沒有真的顯示給使用者；④ 使用者 17:24 回答的那一次有沒有被主行程收到；⑤ 截圖中新開的 `New Terminal` 主畫面空白、縮圖 `$ _`，是不是同一個 hold 造成（`pty:create` 在等）；⑥ 17:33 的再啟動是使用者重開還是當機。時間線以日誌的時間為準，寫進回報區。"
  - "🔴 不碰使用者正在用的 BAT：不重開、不回答提示、不結束任何程序、不改 userData；需要重現時用隔離 runtime（既有 e2e 的做法）。日誌只引用必要的行，權杖、`batcap.` 值、env 值一律不抄；工作區名稱、路徑裡的客戶名依 `.private/` 的檢查樣式改成代稱（公開 repo，D176），家目錄寫 `<使用者資料夾>`。"
  - "🔴 停止條件：根因明確，而且修法只在 hold 的開始 / 放行判斷、錯誤訊息、Recovery 提示的視窗歸屬這幾處（不改 Terminal Server 協定、PTY holder、NSIS、`decideHolderReattach` 的條件）→ 照做、補單元測試（重現這次的順序：放行後再開視窗 / 重新載入 → 派工不得再回 `RECOVERY_PENDING`）。根因不明、要動上述不改的地方、或修法會改變 T0578 / T0580 / T1006 / T0861 的既有行為 → 不改程式，回 PARTIAL，附根因判斷與 2～3 個修法選項（各自的影響）給塔台。"
  - "🔴 不變的事（修的話）：Recovery 提示回答前不得 spawn direct shell（T0578）；helper 最多等 `HELPER_CREATE_HOLD_WAIT_MS` = 2 s、仍未放行就 `RECOVERY_PENDING` 且之後也不建立（T0580，不得改成無限等待）；exit code 不變（仍是 1）。錯誤訊息可以改得更準（例：主程式沒有重開時不說「BAT was reopened」、指出提示在哪個視窗），改了要同步 CLAUDE.md 與 `recovery-create-hold.md`。CLAUDE.md 目前約 99,996 字元，上限 100,000（以 UTF-8 字元數量），要加內容就同時精簡同一節。"
  - "驗證（有改程式時）：`npm run typecheck` = 0、`npm run typecheck:electron` = 0、相關單元測試＋`npm run test:unit` 全套（負載逾時的已知檔可單跑重驗並註明）、`npx vite build`。只診斷時，回報區寫清楚根因證據（日誌行，已去識別）即可。"
  - "yolo：問題依 ct-exec § Questions For Tower 問塔台。Git：只 commit `affects_files` 列的檔（`electron/__tests__/`、`src/components/__tests__/` 指新增或修改的測試檔；要動清單外的檔先問塔台）。不 push、不發版。"
---

# T1182 — BUG-288：回答 Recovery 提示後派工仍回 `RECOVERY_PENDING`

## 元資料

- **工單編號**：T1182
- **類型**：bugfix（先診斷）
- **狀態**：IN_PROGRESS
- **優先級**：P1
- **對應**：BUG-288
- **建立時間**：2026-12-27 17:35 (UTC+8)

## 背景

專案B TextChat 塔台 2026-12-27 派工 3 次都被 `RECOVERY_PENDING` 擋下（exit 1、不建分頁）。第 1 次使用者回答提示後放行；第 2、3 次使用者說已回答，重派仍被擋，而且 16:48:06 之後主程式沒有重開。另一個工作區新開的終端主畫面空白、縮圖卻有 `$ _`。現象、時序與原始 stderr 見 BUG-288。

## 任務

1. 依 memory_overrides 第 1 點讀日誌，寫出 hold 開始與放行的時間線與根因。
2. 依第 3 點的停止條件決定要修還是停下回報。
3. 要修：照第 4 點不變的事實作＋單元測試＋文件；更新 BUG-288「修正紀錄」並改 `FIXED`。
4. 不修：BUG-288 維持 `OPEN`，把根因判斷與修法選項寫進 BUG-288 與回報區。

## 驗收條件

- 回報區有以日誌為證據的時間線（已去識別），並回答第 1 點的 ①～⑥（查不到的寫「日誌沒有」）。
- 有改程式時：重現這次順序的單元測試修正前失敗、修正後通過；第 5 點的驗證全過；T0578 / T0580 / T1006 / T0861 的既有測試不改、照樣通過。

## 塔台補充（執行中 #1）

> 2026-12-27 17:38 (UTC+8)，專案B TextChat 塔台的新證據；範圍與驗收不變。

- 17:33:03 BAT 再啟動之後，**17:36:48** 本塔台派 T1182：exit 0、`started:` 已確認（當下沒有被擋）。
- 使用者 **17:37** 又回答了一次 Recovery 提示；17:37:20 專案B TextChat 塔台重派 TC-T0127：exit 0、`started:` 已確認（分頁 `b4e8965442821391fe6f8f2ca857623d`）；派工前確認 BAT 沒有自己補開分頁。
- 這兩筆放在一起看有矛盾：17:36:48 派工沒有被擋，17:37 卻還有提示可以回答。請一併查第二份日誌（`debug-20261227-173303.log`）：這次啟動有沒有 hold、何時放行；17:37 回答的是哪個視窗的哪個提示（新的、還是之前留下沒關的）；提示畫面和主行程 hold 狀態會不會不同步（例：提示還開著但 hold 已放行，或反過來）。結果寫進回報區時間線的 ⑦。

## 回報區

（Worker 填寫）

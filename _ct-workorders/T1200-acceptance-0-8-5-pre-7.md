---
schema_version: 1
schema_kind: workorder
id: T1200
title: "`v0.8.5-pre.7` 安裝版自動化驗收（A-68）：BUG-289（畫面沒回應的記錄與「重新載入視窗（終端保留）」）、BUG-290（卡住期間派工 / `--close-worker` 的分頁事件在重新載入後補送）"
type: verification
status: IN_PROGRESS
created_at: "2027-01-02T14:45:00+08:00"
started_at: "2027-01-02T14:46:31+08:00"
updated_at: "2027-01-02T14:46:31+08:00"
repo: better-agent-terminal
priority: P2
sizing: M
isolation: worktree
depends_on:
  - T1196
  - T1198
related:
  - "A-68（D1143）：使用者「A-68：完成」；塔台已核對安裝版 `BetterAgentTerminal.exe` 與 `bat-terminal.mjs --version` 都是 `0.8.5-pre.7`"
  - "BUG-289（FIXED：T1196，`electron/renderer-unresponsive.ts`）；BUG-290（FIXED：T1198，`electron/pending-tab-events.ts`）；兩者經 T1197 / `369c181b` 進 main，隨 `v0.8.5-pre.7` 發佈（D1141）"
  - "既有 spec：`e2e/t1196-renderer-unresponsive.spec.ts`、`e2e/t1198-resend-pending-tab-events.spec.ts`（開發版驗證用；替身做法見 T1196 回報區〈驗證〉：Playwright 接 CDP 時 Chromium 不發 `unresponsive`，先確認 renderer 真的卡住再由主行程 `emit('unresponsive')`）；安裝版寫法範本 `e2e/t1189-acceptance-pre6.spec.ts`、`e2e/fixtures/installed-version.ts`"
  - "CLAUDE.md「Logging」（畫面沒有回應 T1196）、「Worker 分頁回收」（沒處理的分頁事件 T1198）、「Recovery 提示期間的 `pty:create`」各節；`docs/agent-guide/renderer-unresponsive.md`"
affects_files:
  - e2e/t1200-acceptance-pre7.spec.ts
  - _ct-workorders/T1200-acceptance-0-8-5-pre-7.md
renew_count: 0
worker_question_timeout: 30
interaction:
  mode_hint: yolo
  interactive: false
  intervention_type: context-dependent
memory_overrides:
  - "🔴 只新增一個 spec `e2e/t1200-acceptance-pre7.spec.ts`（照 `t1189` 的安裝版寫法，情境做法可沿用 `t1196` / `t1198` 的替身與步驟），不改任何產品程式或其他測試檔。spec 本身有問題就修 spec；發現產品問題 → 不修，回報區寫證據、標 PARTIAL，由塔台開 BUG。"
  - "🔴 驗收的是**已安裝**的 `C:\\Program Files\\BetterAgentTerminal`（`0.8.5-pre.7`）：`BAT_E2E_EXECUTABLE` 指向安裝版 exe、`BAT_E2E_EXPECT_VERSION=0.8.5-pre.7`。spec 以隔離 runtime 起實例（自己的 userData / runtime 名稱 `e2e-t1200`），🔴 不碰使用者正在用的 BAT（不關、不重開、不改它的 settings / 工作區 / Terminal Server）、不重裝。結束後確認沒有 `*t1200*` runtime 目錄與 `--runtime=e2e-t1200` 程序殘留。"
  - "情境 A（BUG-289，T1196）：有存活 PTY 的分頁，讓 renderer 真的卡住（確認 `executeJavaScript('1')` 數秒內不回）→ 觸發 `unresponsive`（替身同 T1196）→ 日誌有 `[renderer-unresponsive] start`，約 5 s 後出現提示；選「重新載入視窗（終端保留）」→ renderer 換新程序、Recovery 選「恢復 session」後分頁接回**同一個** PTY（registry 的 shell pid 不變、寫入 `echo` 有輸出），日誌有 `end … choice=reload`。"
  - "情境 B（BUG-289，不回歸）：同樣卡住後選「繼續等待」→ 不重載、renderer 恢復後（結束忙迴圈）畫面照常、日誌 `end` 行的 choice 為等待；沒卡住的視窗不出現提示。"
  - "情境 C（BUG-290，T1198）：renderer 卡住期間由塔台分頁以隔離實例的 helper 派一個 Worker（可用 `--skill` 以外、不需真模型的方式，例如 T1198 spec 的做法），並對另一個既有 Worker 分頁送 `--close-worker`；之後重新載入視窗 → 派的分頁出現且接著同一個 shell、被關的分頁已關、兩者都進存檔（`workspace` 存檔可讀到）。"
  - "執行：無真模型（不需要 claude / codex 回合）；先跑一次全部，失敗的情境查清原因再跑一次；最後在 commit 後再跑一次確認 `validated_sha` = `head_sha`。結果逐情境寫 PASS / FAIL / PARTIAL 與證據（日誌行已去識別、截圖留在 temp 不 commit）。worktree 沒有 `node_modules` 時以 junction 指到主 checkout，收尾移除。"
  - "🔴 公開 repo（D176）：spec、回報區不寫家目錄路徑、客戶名、key、權杖；temp 路徑寫 `<temp>`。yolo：問題依 ct-exec § Questions For Tower 問塔台。Git：只 commit `affects_files` 列的檔；不 push。"
---

# T1200 — `v0.8.5-pre.7` 安裝版自動化驗收（A-68）

## 元資料

- **工單編號**：T1200
- **類型**：verification
- **狀態**：IN_PROGRESS
- **優先級**：P2
- **建立時間**：2027-01-02 14:45 (UTC+8)

## 背景

`v0.8.5-pre.7` 已發佈並由使用者安裝（A-68）。本版含 BUG-289（畫面沒回應時記錄並提示重新載入視窗、終端保留，T1196）與 BUG-290（renderer 沒處理的分頁事件在視窗就緒時補送，T1198）。兩張 BUG 都是 FIXED，需要安裝版驗收後才能 CLOSED。

## 任務

1. 寫 `e2e/t1200-acceptance-pre7.spec.ts`，涵蓋 memory_overrides 情境 A～C。
2. 對安裝版執行（memory_overrides 第 2、6 點）。
3. 回報區逐情境寫結果與證據；確認沒有殘留程序與 runtime 目錄。

## 驗收條件

- A～C 各有 PASS / FAIL / PARTIAL 與證據；A、B 全 PASS → BUG-289 驗收通過；C PASS → BUG-290 驗收通過。
- 沒有改產品程式；使用者正在用的 BAT 沒被動到；沒有殘留。

---

## 回報區

> 以下由 sub-session 填寫，請勿在指揮塔 session 中編輯

### 完成狀態

### 結果摘要

### 驗證證據

### 隔離與殘留

### 修改的檔案

### Commit

### 回報時間

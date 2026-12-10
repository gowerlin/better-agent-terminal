---
schema_version: 1
schema_kind: workorder
id: T1104
title: "v0.8.3-pre.1 自動驗收 A：BUG-270 點草稿提醒通知、BUG-272 claude 停在信任提示時顯示 ⚠️"
type: verification
status: IN_PROGRESS
repo: better-agent-terminal
priority: P2
sizing: M
isolation: worktree
created_at: "2026-12-10T22:35:25+08:00"
started_at: "2026-12-10T22:37:11+08:00"
updated_at: "2026-12-10T22:37:11+08:00"
depends_on: []
related:
  - "使用者指示（D845，2026-12-10）：v0.8.3-pre.1 已安裝，安排自動化實機驗收（A-42）"
  - "BUG-270（T1088 `e7dc3ffd`，草稿提醒 90 s、點通知帶出「📨 待送」）；BUG-272（T1097，`ClaudeTrustPromptWatcher` → `blockedReason: 'trust'`；研究 T1090）"
  - "可沿用的 e2e：`e2e/t0787-notify-into-blocked-tower.spec.ts`（契約 2 塔台、Worker 通知保留）、`e2e/t1066-tower-new-conversation.spec.ts`（隔離實例跑真 claude＋fake API＋封鎖 proxy）、`e2e/fixtures/electron-isolation.ts`（`BAT_E2E_EXECUTABLE` 跑安裝版）；設計文件 `docs/agent-guide/tower-inbox.md`「↑ / ↓ 瀏覽歷史回到原位（T1088）」、`docs/agent-guide/worker-tab-recycle.md`、`docs/agent-guide/worker-launch-confirmation.md`"
affects_files:
  - e2e/t1104-acceptance-pre1-a.spec.ts
  - e2e/fixtures/
  - _ct-workorders/T1104-verify-pre1-draft-reminder-trust-prompt.md
renew_count: 0
worker_question_timeout: 30
interaction:
  mode_hint: yolo
  interactive: false
  intervention_type: context-dependent
memory_overrides:
  - "🔴 只新增或相加式擴充測試（新 spec、`e2e/fixtures/` 相加）；既有案例與 fixture 行為不變。不改產品程式（`src/`、`electron/`、`scripts/`、`build/`）。發現產品問題 → 不修，回報區列證據，由塔台開 BUG。"
  - "🔴 受測對象是已安裝的 `v0.8.3-pre.1`：`BAT_E2E_EXECUTABLE=C:/Program Files/BetterAgentTerminal/BetterAgentTerminal.exe`，一律隔離實例（`--runtime=e2e-*`）。開工先確認 exe 版號是 `0.8.3-pre.1`；安裝版無法由 Playwright 啟動時改跑 worktree 的 source build（`main` 與 tag `v0.8.3-pre.1` 產品碼相同，只差文件），回報區註明。"
  - "🔴 不碰使用者正在用的 BAT（不 attach、不送鍵、不關它的 Terminal Server）、使用者真的 `~/.claude` / `~/.claude.json` / CT 設定；claude 一律用 temp `CLAUDE_CONFIG_DIR` / HOME、fake API（沿用 t1066），不用真的 API 金鑰。"
  - "🔴 不 push、不觸發 GitHub workflow。yolo：問題依 ct-exec § Questions For Tower 問塔台，不問使用者。做不出來的案例寫原因、標 SKIP，不卡整單；任一案例 FAIL 仍寫 `DONE`，在回報區標 FAIL。T1105 可能同時在另一個 worktree 跑隔離 e2e：失敗先單獨重跑一次再判 FAIL，回報區記重跑結果。"
---

# T1104 — v0.8.3-pre.1 自動驗收 A：草稿提醒通知、信任提示 ⚠️

## 背景

`v0.8.3-pre.1` 已發佈並安裝在本機（D844）。A-42 的四個實機項目中，本單處理需要跑 agent / 塔台流程的兩項；版面類兩項在 T1105。macOS 項目（PR #36、BUG-269）交 issue #39 回報者，不在本單。

## 任務

worktree 內 `npm ci`（安裝版受測時只需 Playwright 與測試相依；跑 source build 時另 `npx vite build`），然後新增 `e2e/t1104-acceptance-pre1-a.spec.ts`：

1. **BUG-270 草稿提醒與點通知**（T1088）
   - D1：契約 2 塔台分頁（同 t0787 的作法）有草稿、Worker 通知被保留（`draft`）→ 約 `NOTIFY_HOLD_DRAFT_REMIND_MS`（90 s）後出現提醒，內文帶草稿類別與多久前（對照 `notifyHoldReminderText`）。
   - D2：點提醒：先找出提醒是由 renderer 還是主行程送出，在測試端攔截那個通知物件後觸發它的 click（只在測試端包裝，不改產品）。分三種視窗狀態各一次：前景、在背景（另一個視窗在前）、最小化 → 記錄點擊後 BAT 視窗是否到前景 / 還原（`BrowserWindow.isFocused()` / `isMinimized()`）以及「📨 待送」是否被帶出。到不了前景屬作業系統限制時寫明，不算 FAIL，但要記實際結果。
   - D3：↑ / ↓ 瀏覽歷史回到原位 → 沒有草稿、通知不再保留（T1088 的第三項；回合確定未進行時）。
   - 真的 Windows 系統通知（toast）由作業系統點擊：無法自動 → SKIP，註明原因。
2. **BUG-272 claude 停在「信任這個資料夾？」**（T1097）
   - 在隔離實例開 claude-cli 分頁到 temp 新資料夾。temp `CLAUDE_CONFIG_DIR` 先寫好讓 claude 跳過首次設定（例如佈景主題選擇）但**沒有**該資料夾信任紀錄的設定，做法參考 T1090 回報區的實測；用 BAT 內嵌 claude。
   - T1：提示出現時，該分頁縮圖與工作區列表（含另一個工作區的列、收合窄列若容易做）出現 ⚠️「等待使用者」，tooltip 文字正確；debug log 有 `launch-suspect … pattern="claude folder trust"`。
   - T2：在**隔離實例的分頁**選 Yes（送 Enter）→ ⚠️ 消失、只剩淡化（未看過時），之後不再出現。
   - T3（可選）：以隔離實例的 helper 派一個 claude Worker 到另一個 temp 新資料夾 → 同樣出現 ⚠️，且 `--wait-started` 照舊回 `unconfirmed`（T1097 不改這個）。
3. commit 新增的 spec 到 `ct/T1104`。

## 驗收

- BUG-270、BUG-272 各一行結論：`PASS`（附案例與次數）、`FAIL`（附證據）、`SKIP — 無法自動驗收`（附原因）；D2 三種視窗狀態的實際結果逐列寫出。
- 回報區寫明受測的是安裝版還是 source build、版號。
- 不改產品程式；既有案例與 fixture 行為不變；沒有動到使用者的 BAT 與設定；結束後沒有殘留程序與 temp 目錄。

---

## 回報區

> 由 Worker 填寫。

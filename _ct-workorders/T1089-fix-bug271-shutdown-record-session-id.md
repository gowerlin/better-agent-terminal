---
schema_version: 1
schema_kind: workorder
id: T1089
title: "修 BUG-271：關機時 Terminal Server 先死，結束紀錄仍要帶 claude session id；關機造成的 recovery 不記成當機 ERROR"
type: bugfix
status: PENDING
repo: better-agent-terminal
priority: P2
sizing: S
isolation: worktree
created_at: "2026-12-10T19:53:54+08:00"
updated_at: "2026-12-10T19:53:54+08:00"
depends_on: []
related:
  - "BUG-271；T1087 回報區〈調查結論〉2「關機紀錄的 session id」與〈改善計畫〉1～3（程式位置與證據），動工前先讀；U-175：A（D808）"
  - "CLAUDE.md「升級結束終端的提示與說明」節的「Windows 關機（PLAN-072 #1 / T1046）」兩點、「Terminal Server 存活判定與 recovery」節的「被中斷的 agent 分頁」；docs `docs/agent-guide/upgrade-interruption.md`「Windows 關機：結束紀錄與開機時間判斷」、`docs/agent-guide/terminal-server-recovery.md`"
affects_files:
  - electron/main.ts
  - electron/session-end-record.ts
  - electron/claude-session-name-record.ts
  - electron/installer-quit-request.ts
  - electron/pty-manager.ts
  - electron/__tests__/
  - docs/agent-guide/upgrade-interruption.md
  - docs/agent-guide/terminal-server-recovery.md
  - CLAUDE.md
  - _ct-workorders/T1089-fix-bug271-shutdown-record-session-id.md
renew_count: 0
worker_question_timeout: 30
interaction:
  mode_hint: yolo
  interactive: false
  intervention_type: context-dependent
memory_overrides:
  - "🔴 先確認根因再改：T1087 的讀碼結論（`collect()` 讀到 recovery 已清空的 id；id 仍在 `InterruptedAgentsStore`）回報區寫明是否成立與證據。"
  - "🔴 不變式（CLAUDE.md T1046）：結束紀錄只在 `session-end` 寫（不在 `query-session-end`）、不 `preventDefault`、不 flush-save、例外一律吞掉；`takeSessionEndRecord` 讀一次即刪、只在孤兒清理路徑採用；升級判斷與 notice 逐字不變；不自動 resume、不通知塔台；日誌只記數量與 `reasons`、session id 只記前 8 碼。recovery 的步驟與順序（T0704：generation、結束舊 server、PTY 樹、clearRegistry、re-fork）與 `collectInterruptedAgentSources` 在 `blockedTracker.clearAll` 之前的順序不變。"
  - "🔴 修法方向：`sessionId` 為 null 的分頁補用 recovery 前記下的 id（`interruptedEntries()` 或等價來源）；installer-quit 的紀錄若共用同一段收集程式，一併受惠並加測試。關機時的 recovery 日誌：不改判死條件，只在 recovery 後短時間內收到 `session-end` 時補一行說明（或以等價方式讓清查看得出是關機造成），寫明你選的做法。是否在 `session-end` 後停用死亡偵測：只評估、不實作（T1087〈改善計畫〉2）。"
  - "🔴 改 `electron/**` → `npm run typecheck:electron` = 0；`npm run test:unit` 全過（記數量）；worktree 內先 `npm ci`。e2e 只用隔離實例，不碰使用者正在用的 BAT。"
  - "🔴 yolo：問題依 ct-exec § Questions For Tower 問塔台。commit 到 `ct/T1089`，不 push、不合併。"
---

# T1089 — 修 BUG-271：關機結束紀錄遺失 claude session id

## 背景

T1087：9 次 Windows 關機中 4 次 PTY holder 比主行程的 `session-end` 先被結束，主行程走 recovery 清掉 claude session id，`[session-end]` 寫出的紀錄只剩名稱，下次啟動 12 個被中斷的 agent 分頁都是 `session=unknown`，一鍵恢復退回 `--resume` 選單。詳見 BUG-271。

## 任務

1. 查證根因（`SessionEndRecorder` 的收集、`claudeSessionPersistence.entries()` / `interruptedEntries()`、recovery 的 `clearAll`）。
2. 修正：recovery 已發生時，結束紀錄的 claude 分頁仍帶 recovery 前的 session id；installer-quit 紀錄共用同一路徑時一併修。
3. 日誌：關機造成的 recovery 在日誌上看得出來（見 `memory_overrides` 第 3 點）。
4. 測試：模擬 recovery（`clearAll`）後再寫結束紀錄，斷言帶 session id；沒有 recovery 時結果不變；installer-quit 對應案例（若適用）。
5. docs 與 CLAUDE.md 對應句（只改必要文字）。

## 驗收

- 根因有證據；新測試通過、既有 session-end / upgrade-interruption / installer-quit / interrupted-agents 測試不回歸。
- `npm run typecheck:electron` = 0；`npm run test:unit` 全過（記數量）。
- 回報區逐條確認 `memory_overrides` 第 2 點的不變式。

---

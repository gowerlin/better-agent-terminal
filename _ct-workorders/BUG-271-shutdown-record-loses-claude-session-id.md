---
schema_version: 1
schema_kind: bug
id: BUG-271
title: "Windows 關機時 Terminal Server 先被結束，recovery 清掉 claude session id，結束紀錄只剩名稱，被中斷的分頁只能用 `--resume` 選單恢復"
status: FIXING
severity: medium
reproducibility: "常見：2026-12-03～12-10 共 9 次 Windows 關機中 4 次（T1087）"
created_at: "2026-12-10T19:53:54+08:00"
updated_at: "2026-12-10T19:53:54+08:00"
impact:
  - windows
  - shutdown
  - interrupted-agents
links:
  discovered_in: "T1087（PLAN-067 第 3 次週清查）〈改善計畫〉1～3；U-175：A（D808）"
  related: [T1087, T1089, T1046, PLAN-072, T0766, T0704, T1042]
---
# BUG-271 — 關機結束紀錄遺失 claude session id

| 欄位 | 內容 |
|------|------|
| 嚴重度 | 🟡 medium（關機後一鍵恢復退回 `--resume` 選單，使用者要自己找 session） |
| 可重現 | 9 次關機中 4 次（系統先結束 PTY holder 的那幾次） |
| **狀態** | 🔧 FIXING（T1089，D808） |
| 回報者 | 塔台（週清查 T1087） |

## 現象

- Windows 關機時若 PTY holder（Terminal Server）比 BAT 主行程的 `session-end` 先被系統結束，主行程記 `[ERROR] [PtyManager] Terminal Server died — attempting recovery`，20～40 ms 後才寫 `[session-end] … result=written`。
- 下次啟動「被中斷的 agent 分頁」列出的分頁全部 `session=unknown`（4 次共 12 個），一鍵恢復退回 `--resume` 選單；其他 5 次關機的 15 個分頁都有 session。

## 原因（T1087 讀碼）

- `SessionEndRecorder` 的 `collect()`（`electron/main.ts` 約 2775 行）以 `claudeSessionPersistence.entries()` 取 session，它即時讀 `ptyManager.getClaudeSessionId(id)`（`electron/claude-session-name-record.ts` 約 277～286 行）。
- recovery 已先 `blockedTracker.clearAll('Terminal Server recovery')`（`electron/pty-manager.ts` 約 2760 行，清 `sessionIds`），所以紀錄只剩名稱。此時 id 只在 `InterruptedAgentsStore`（`claudeSessionPersistence.interruptedEntries()`）。
- installer-quit 的 `collect` 用同一段程式，有同樣的潛在問題。
- 關機時的 recovery 記成 ERROR，週清查會誤判成當機。

## 處置

- 2026-12-10 19:53 開單（U-175：A，D808）→ FIXING（T1089）。

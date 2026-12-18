---
schema_version: 1
schema_kind: bug
id: BUG-271
title: "Windows 關機時 Terminal Server 先被結束，recovery 清掉 claude session id，結束紀錄只剩名稱，被中斷的分頁只能用 `--resume` 選單恢復"
status: CLOSED
severity: medium
reproducibility: "常見：2026-12-03～12-10 共 9 次 Windows 關機中 4 次（T1087）"
created_at: "2026-12-10T19:53:54+08:00"
updated_at: "2026-12-18T09:50:06+08:00"
closed_at: "2026-12-18T09:50:06+08:00"
closed_reason: "verified: v0.8.3 實機日誌，T1138 週清查（D942）"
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
| **狀態** | 🚫 CLOSED（T1089 `b42d0317` 隨 `v0.8.3` 發佈；T1138 週清查以實機日誌驗收通過，D942） |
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
- 2026-12-10 20:03 T1089 → FIXED（`b42d0317`，分支 `ct/T1089`，D813）：根因成立；結束紀錄（`session-end` 與安裝程式結束共用 `collectEndedTerminals`）對 `sessionId` 為 null 的執行中 claude 分頁改用 recovery 前存進 `InterruptedAgentsStore` 的 id（`endRecordEntries`），記 `from-interrupted=<n>`；recovery 在 `session-end` 前 5 s 內開始時 `[session-end]` 多一行說明是關機造成。recovery 步驟與 T1046 不變式不變。待：合併、Windows 關機實機驗收（A-41）。觀察：agy 分頁的 id 在結束紀錄裡也有類似問題（範圍外，列 todo）。
- 2026-12-10 22:05 隨 `v0.8.3-pre.1` 發佈（D844），維持 FIXED；依 D815 由下次週清查統計 `from-interrupted=` 與重開後 `session=unknown` 的次數驗收後 CLOSED。

## 塔台結案（2026-12-18 09:50，D942）

- 驗收依據：T1138（PLAN-067 第 4 次週清查）讀 `v0.8.3` 期間日誌：2 次「關機前 Terminal Server 先死」（12-11 07:18 `reasons=shutdown`、12-12 11:27 `reasons=critical`）都記 `from-interrupted=N` 與 `recoveryBeforeSessionEnd` 說明行；下次啟動被 recovery 中斷的 10 個分頁全部帶 session（T1087 期間同情況 12 / 12 是 `unknown`）。
- 剩餘缺口（另一種情況，不屬本單）：從「被中斷的 agent 分頁」一鍵恢復後沒有回報 SessionStart 的分頁，下次關機仍是 `session=unknown`（T1138〈改善計畫〉3），交 U-227 決定是否開單。

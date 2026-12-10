---
schema_version: 1
schema_kind: workorder
id: T1089
title: "修 BUG-271：關機時 Terminal Server 先死，結束紀錄仍要帶 claude session id；關機造成的 recovery 不記成當機 ERROR"
type: bugfix
status: FIXED
repo: better-agent-terminal
priority: P2
sizing: S
isolation: worktree
created_at: "2026-12-10T19:53:54+08:00"
started_at: "2026-12-10T19:56:33+08:00"
updated_at: "2026-12-10T20:03:16+08:00"
completed_at: "2026-12-10T20:03:16+08:00"
session_ids:
  - "63011615-fdd3-425c-8587-759e325f99ba"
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

## 回報區

### 完成狀態
- **狀態**：FIXED（程式修正完成，待真實 Windows 關機實機驗收）
- **session_id**：63011615-fdd3-425c-8587-759e325f99ba
- **branch**：`ct/T1089`
- **base_sha**：`b8931e40439b6e6452fa761dcc320bde3bcc3ea9`
- **validated_sha**：`b42d0317babbb23a51488f2824681b45b2fe7bc6`（驗證關卡跑在 base 上的工作樹，之後原封不動提交成這個 commit，兩者內容相同）
- **head_sha**：`b42d0317babbb23a51488f2824681b45b2fe7bc6`
- **產品 commit**：`b42d0317` fix(session-end): keep claude session ids when the recovery ran first (T1089, BUG-271)

### 落點檢查
- C-0：PASS（`repo` = `better-agent-terminal`，`basename "$CT_HOME"` = `better-agent-terminal`）
- C-1：PASS（工單在 `$CT_HOME/_ct-workorders/` 下）
- C-3：PASS（`affects_files` 前 5 項都存在於 worktree）
- C-2：不適用（工單無 `branch` 欄位）
- 證據：`CT_HOME` = 主 checkout，`CT_WORKTREE_BRANCH` = `ct/T1089`，`BAT_WORKSPACE_ID` = `cc0afc4a-57e9-4f41-b2ed-a2d8bac9e36b`，`CT_MODE` = `yolo`，`CT_INTERACTIVE` = `0`

### 根因查證（`memory_overrides` 第 1 點）
T1087 的讀碼結論**成立**：
1. `handleServerDeath`（`electron/pty-manager.ts`）依序 `cutOffServer` → `notifySurvivingPtys([])` → `onAgentsInterrupted(collectInterruptedAgentSources())`（此時 tracker 仍有 session id，main 的 handler 以 `buildInterruptedAgentSnapshot` 存進 `InterruptedAgentsStore`）→ `blockedTracker.clearAll('Terminal Server recovery')`（清掉 session id）→ … → `await this.endReplacedServer(...)` / `await this.onRequestNewServer()`。`this.instances` 要到 re-fork 成功後才重建，所以關機時（`session-end` 在這些 await 之間到達、之後行程結束、沒有 re-fork）`listTerminalIds()` 仍列出全部 PTY —— 這解釋了 T1087 看到的「`claude-sessions=N` 數目正確」。
2. 兩個 `collect`（`main.ts` 的 `SessionEndRecorder` 與 `InstallerQuitController`）都用 `claudeSessionPersistence.entries()`，它即時讀 `pm.getClaudeSessionId(id)`（已被清成 null）＋名稱紀錄（`claudeSessionNameRecords`，recovery 不清）→ 只剩 `{ name, sessionId: null }`。
3. 此時 id 只在 `InterruptedAgentsStore`（`claudeSessionPersistence.interruptedEntries()` → `interruptedAgents.interruptedSessions()`）。
4. 新測試以**真 PtyManager**重現：recovery 停在 re-fork 前時，`getClaudeSessionId('claude-tab')` = null、`entries()` 該列 `sessionId: null`（斷言），修正後的紀錄帶回 session id。
5. installer-quit 的 `collect` 是同一段程式（逐字相同），有同樣的潛在問題，一併改。

### 修改內容
- `electron/claude-session-name-record.ts`：新增 `ClaudeSessionPersistence.endRecordEntries(runningIds)` → `{ sessions, fromInterrupted }`：`entries()` 過濾成執行中 PTY，`sessionId` 為 null 且不是 agy（`kind`）的列以 `interruptedEntries()` 的 id 補上；被中斷清單有、但 `entries()` 沒有的執行中分頁（沒有名稱紀錄）也補一列。現值一律優先；沒有被中斷清單時結果與原本 `entries().filter(...)` 相同。
- `electron/main.ts`：兩個 `collect` 合併成 `collectEndedTerminals()`（`session-end` 與安裝程式結束共用）；`SessionEndRecorder` 多 `lastRecovery: () => ptyManager?.getLastServerDeath() ?? null`；安裝程式結束補 id 時記 `[installer-quit] <n> claude session id(s) taken from the interrupted-agents list`。
- `electron/session-end-record.ts`：`SessionEndRecorderDeps.collect` 可多回 `fromInterrupted`、新增選用 `lastRecovery` / `monotonicNow`；新增 `SESSION_END_RECOVERY_WINDOW_MS`（5 s）與純函式 `recoveryBeforeSessionEnd`。記錄行在補過 id 時多 `from-interrupted=<n>`（沒補時字串逐字不變）；recovery 在 `session-end` 前 5 s 內開始時多一行 `[session-end] the Terminal Server recovery <ms> ms earlier (reason=<r>) came from this session end — Windows ended the PTY holder first; not a crash`。
- `electron/pty-manager.ts`：新增欄位 `lastServerDeath` 與 `getLastServerDeath()`；`handleServerDeath` 在 guard 之後、ERROR 日誌之前記 `{ reason, at: performance.now() }`（只記錄）。
- 測試：新增 `electron/__tests__/session-end-recovery-bug271.test.ts`（9 項）；`electron/__tests__/session-end-record.test.ts` 的 main.ts source guard 改成檢查共用的 `collectEndedTerminals`。
- docs：`docs/agent-guide/upgrade-interruption.md`（(a) 多一點、日誌表 3 列、已知限制 1 點、驗證 1 點）、`docs/agent-guide/terminal-server-recovery.md`（被中斷分頁流程第 1 步後補一段）；`CLAUDE.md`「升級結束終端的提示與說明」節的「Windows 關機」點補一句。

### 日誌做法（`memory_overrides` 第 3 點）
選「recovery 後短時間內收到 `session-end` 時補一行說明」：不改判死條件、不改 `Terminal Server died — attempting recovery... (reason=…)` 的字串與層級（T0766 source guard 守著這行），由 `[session-end]` 多一行說明這次 recovery 來自關機。視窗取 5 s（T1087 實測 20–40 ms；留餘裕給較慢的關機），兩邊都用 `performance.now()`（單調時鐘，不拿牆鐘比）。週清查看到 ERROR 時，下一行（或 5 s 內）若有這行即是關機，不是當機。

### 評估：`session-end` 後停用死亡偵測（只評估、未實作）
不建議實作。T1087 的 4 次都是 holder 比主行程的 `session-end` **早** 20–40 ms 死，收到 `session-end` 才停偵測擋不到；改在 `query-session-end` 停會違反「結束紀錄只在 `session-end`」的精神（之後可能 `WM_ENDSESSION(FALSE)` 取消關機，停掉的偵測要再恢復），且 IPC `exit` / TCP `close` 本來就立即 recovery、沒有可延後的窗口；`wsl-keepalive` 的 `0x40010004` 與 holder 結束同一毫秒，也不保證在前。recovery 在關機中只多一段無害的清理（不會 re-fork 成功，行程隨即結束）；補 id（本單）才是可靠的修法。已寫進 docs 的已知限制。

### 不變式逐條確認（`memory_overrides` 第 2 點）
| 不變式 | 確認 |
|---|---|
| 結束紀錄只在 `session-end` 寫（不在 `query-session-end`） | ✅ `win.on('session-end', …)` 那行未動；既有 source guard（`main.ts` 無 `'query-session-end'`、handler 是單一呼叫）照過 |
| 不 `preventDefault`、不 flush-save | ✅ handler 未動；新增的讀取都是同步、無 await |
| 例外一律吞掉 | ✅ `lastRecovery` 讀取包在 try（測試：拋例外仍寫入）；`endRecordEntries` 經 `interruptedEntries()` 已吞例外（測試）；`collect` 例外照舊在 recorder 內吞掉 |
| `takeSessionEndRecord` 讀一次即刪、只在孤兒清理路徑採用 | ✅ 讀取端未改（`session-end-record.test.ts`、`shutdown-interruption.test.ts` 照過） |
| 升級判斷與 notice 逐字不變 | ✅ `upgrade-interruption.ts` 未改，`upgrade-interruption.test.ts` 照過 |
| 不自動 resume、不通知塔台 | ✅ 只改紀錄內容與日誌 |
| 日誌只記數量與 `reasons`、session id 只記前 8 碼 | ✅ 新增日誌只有數量、毫秒、reason；測試斷言日誌不含 session id 前 8 碼與 cwd |
| recovery 步驟與順序（T0704：generation、結束舊 server、PTY 樹、clearRegistry、re-fork） | ✅ 只在 guard 後多一個欄位賦值；新 source guard 斷言 `cutOffServer` → `notifySurvivingPtys` → `onAgentsInterrupted` → `clearAll` → `onServerRecovery` → `endReplacedServer` → `killOrphanPtyProcesses` → `clearRegistry` → `onRequestNewServer` 順序 |
| `collectInterruptedAgentSources` 在 `blockedTracker.clearAll` 之前 | ✅ 未動；既有 `pty-manager-interrupted-agents.test.ts` source guard 與新 guard 都斷言 |

### 驗證
- `npm ci`（worktree）：exit 0（`electron-winstaller` install script 被擋屬預期，CLAUDE.md「npm 12 install scripts」）。
- `npm run typecheck:electron`：0 錯誤。
- `npm run test:unit`：exit 0，**614 檔通過 / 2 skipped；10981 項通過 / 49 skipped**（新增 9 項）。
- 相關檔單跑：`session-end-recovery-bug271`、`session-end-record`、`interrupted-agents`、`pty-manager-interrupted-agents`、`installer-quit-request`、`installer-quit-holder`、`upgrade-interruption`、`claude-session-query` 全過。
- `npx vite build`：exit 0。
- e2e：未跑（無 UI 變更；真實 Windows 關機無法以隔離實例重現，列為待實機驗收）。

### 待驗收（塔台／使用者）
- 實機：開著 claude 分頁時 Windows 關機（holder 先被結束的那種），下次啟動「被中斷的 agent 分頁」的 claude 列應有 session（不是 `session=unknown`），日誌有 `from-interrupted=<n>` 與關機說明行。

### 遭遇問題
- 無阻礙。觀察（範圍外、未改）：`buildInstallerQuitRecord` 的 `cleanSessions` 不保留 `kind`，agy 分頁的 conversation id 進結束紀錄後會被當成 claude session id；`InterruptedAgentsStore.interruptedSessions()` 也只輸出 claude id，關機 recovery 後 agy 分頁的 id 同樣不會補回。建議塔台視需要另開單。

### 互動紀錄
- 無（yolo，沒有向塔台提問；沒有讀到塔台補充段落）。

### 回報時間
2026-12-10T20:02:33+08:00

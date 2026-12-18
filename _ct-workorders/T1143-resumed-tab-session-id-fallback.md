---
schema_version: 1
schema_kind: workorder
id: T1143
title: "BUG-282：一鍵恢復的 claude 分頁先記恢復用的 session id，沒回報 SessionStart 時關機紀錄也有 session"
type: implementation
status: DONE
repo: better-agent-terminal
priority: P3
sizing: S
isolation: worktree
created_at: "2026-12-18T10:07:19+08:00"
started_at: "2026-12-18T10:07:42+08:00"
updated_at: "2026-12-18T10:16:55+08:00"
completed_at: "2026-12-18T10:16:55+08:00"
session_ids:
  - "733077ce-fd87-4134-be4f-24c3948ef41e"
depends_on: []
related:
  - "BUG-282；T1138 回報區〈調查結論〉2「BUG-271 剩餘缺口」、〈改善計畫〉3；U-227：D（D945）"
  - "BUG-271 / T1089（`collectEndedTerminals`、`ClaudeSessionPersistence.endRecordEntries`）；T0766（被中斷的 agent 分頁、`claudeResumeArgs`）"
affects_files:
  - electron/claude-session-name-record.ts
  - electron/main.ts
  - electron/terminal-command-handlers.ts
  - electron/interrupted-agents.ts
  - electron/__tests__/**
  - docs/agent-guide/terminal-server-recovery.md
  - docs/agent-guide/upgrade-interruption.md
  - _ct-workorders/T1143-resumed-tab-session-id-fallback.md
renew_count: 0
worker_question_timeout: 30
interaction:
  mode_hint: yolo
  interactive: false
  intervention_type: context-dependent
memory_overrides:
  - "🔴 SessionStart 回報的 id 永遠優先：暫定值只在還沒收到 SessionStart 時用；收到就覆蓋。暫定值只來自主行程自己的資料（被中斷清單或恢復請求對應的那一筆），不接受 renderer / helper 傳來的 session id。"
  - "🔴 不改：恢復流程本身（不自動 resume、不附 prompt、`--resume=<id>` 形式）、recovery 步驟與判死條件、BUG-271 的補回邏輯；`agentStarted` / `--wait-started` 的判斷不因暫定值改變（暫定值不是「已啟動」）。"
  - "🔴 日誌只記 session id 前 8 碼。"
  - "🔴 公開 repo（D176）：回報區與 commit 不寫家目錄（寫 `<使用者資料夾>`）。不 push、不發版。"
  - "🔴 yolo：問題依 ct-exec § Questions For Tower 問塔台，不問使用者。"
---

# T1143 — 一鍵恢復的分頁先記 session id（BUG-282）

## 背景

BUG-282：從「被中斷的 agent 分頁」一鍵恢復的 claude 分頁，恢復當下 BAT 知道 session id，但 tracker 只在收到 SessionStart hook 時記 id。2026-12-11 有 2 個恢復的 Worker 到關機前都沒回報 SessionStart，結束紀錄（BUG-271 / T1089 的 `collectEndedTerminals`）補不回來，下次啟動列成 `session=unknown`。

## 任務

1. 先查兩條恢復路徑（使用者分頁經 renderer `startClaudeCliPty` 的 resume、其他分頁經 main `terminal:resume-interrupted-agent` → `createAgentPromptCommandBuilder` 的 `resume`）各自在哪裡知道 session id，回報區列 `檔案:行`。
2. 恢復時把該 session id 記成分頁的暫定值（`ClaudeSessionPersistence` 或同層的唯一位置），結束紀錄 / 被中斷清單在沒有 SessionStart id 時用它；收到 SessionStart 就覆蓋。
3. 可選：恢復後 N 秒（建議 60 s）內沒有 SessionStart，記一行 `launch-suspect … resumed without session-start`（只記前 8 碼），方便下次清查判斷 claude 有沒有真的啟動。
4. 測試：恢復後沒有 SessionStart → 結束紀錄帶暫定 id；有 SessionStart → 用回報的 id；非恢復的分頁行為不變。
5. docs：`terminal-server-recovery.md`「被中斷的 agent 分頁」或 `upgrade-interruption.md` 關機一節補一句。
6. commit 到 `ct/T1143`。

## 驗證

- `npm run typecheck` = 0、`npm run typecheck:electron` = 0、`npx vite build` 成功；新測試＋ interrupted-agents / session-end / claude-session 既有測試全過。
- 實機做不到（需要 Windows 關機）就以單元測試涵蓋並寫明；驗收交下一次週清查看日誌。
- 回報區寫 `base_sha` / `validated_sha` / `head_sha`；結束後沒有殘留程序。

---

## 回報區

> 以下由 sub-session 填寫，請勿在指揮塔 session 中編輯

### 完成狀態

- **狀態**：DONE
- **session_id**：733077ce-fd87-4134-be4f-24c3948ef41e
- **branch**：`ct/T1143`
- **base_sha**：`504de3bcb01930d4d8139af28ee12ab1389fb64f`
- **validated_sha**：`c063849d6516e277b487df1507a09eeaafd3db26`
- **head_sha**：`c063849d6516e277b487df1507a09eeaafd3db26`（與 validated_sha 相同）

### 落點檢查

- 結果：PASS。C-0：frontmatter `repo` = `better-agent-terminal`，`basename "$CT_HOME"` = `better-agent-terminal`。C-1：工單位於 `$CT_HOME/_ct-workorders/` 下。C-3：`affects_files` 抽查的路徑都存在（informational）。C-2：工單沒有 `branch` 欄位。
- `CT_HOME` = 主 checkout 根目錄（目錄名 `better-agent-terminal`）、`CT_WORKTREE_BRANCH` = `ct/T1143`、`BAT_WORKSPACE_ID` = `cc0afc4a-57e9-4f41-b2ed-a2d8bac9e36b`（只記錄）。`CT_MODE` = `yolo`。

### 1. 兩條恢復路徑在哪裡知道 session id（改動前）

| 路徑 | session id 的來源 | main 何時看得到 |
|---|---|---|
| 其他分頁（helper 派工的 Worker、shell 手打的 claude）：main `terminal:resume-interrupted-agent` | `InterruptedAgentsStore` 那一筆的 `claudeSessionId`：`electron/interrupted-agents.ts:321-323`（`resumeInterruptedDispatchAgent` 組 `resume.sessionId`）→ builder `electron/terminal-command-handlers.ts:1505`（`claudeResumeArgs(opts.resume.sessionId, extraArgs)`）→ `writeCommand`（`interrupted-agents.ts:332`）→ `remove(…, 'resumed')` | 寫入命令當下（main 自己的清單），之後項目即離開清單 |
| 使用者開的 claude-cli 分頁：renderer `registerTabResumeHandler` → `startClaudeCliPty(…, resume)` | renderer 的清單副本（main `terminal-server:query-interrupted-agents` / `agents-interrupted` 送出的同一筆）：`src/components/WorkspaceView.tsx:906`（`{ sessionId: agent.claudeSessionId }`）→ `:811`（`claudeResumeArgs`）；啟動前 `:901` `pty.kill`，啟動後 `:908` `dismissInterruptedAgent` | main 只在 `pty.kill` → `onPtyExit` → `interruptedAgents.remove(id, 'pty-ended')`（`electron/main.ts`，改動前 1506 行）那一刻還有這一筆；之後的啟動命令經 `pty:launch-command`（`electron/handlers/pty.ts`，不在 `affects_files`） |

### 2. 實作摘要

- **暫定值的唯一位置**：`ClaudeSessionPersistence`（`electron/claude-session-name-record.ts`）新增 `noteResumed` / `provisionalSessionId` / `dropProvisional` / `dropAllProvisional` / `fillResumedSessionIds` / `noteListedTabEnded` / `confirmTabResume`，常數 `RESUMED_SESSION_START_WAIT_MS` = 60 s、`TAB_RESUME_CONFIRM_MS` = 30 s。
- **Worker 路徑**：`resumeInterruptedDispatchAgent` 多一個選用 dep `onResumedSession`（`interrupted-agents.ts:335`），只在 claude-cli、`mode === 'session'`、有清單 id 時呼叫；main 接到 `noteResumed(id, sessionId, 'dispatch')`（`main.ts:5319`）。
- **使用者分頁路徑**（不改 renderer、不改 `handlers/pty.ts`）：`onPtyExit` 先丟掉舊暫定值，再把清單那一筆 claude 的 id 記成候選（`main.ts:1508-1510`，在 `remove('pty-ended')` 之前）；renderer 恢復後本來就會呼叫的 `terminal:dismiss-interrupted-agent` 在「項目已不在、PTY 在跑、30 s 內」時把候選轉成暫定值（`main.ts:5299`）。真的「略過」時項目還在、`remove` 回 true，不碰候選。id 一律來自 main 自己的清單，不收 renderer 傳來的值。
- **使用處**：結束紀錄 `endRecordEntries`：現值 → 被中斷清單（BUG-271，不變）→ 暫定值，`fromResumed` 只在 > 0 時出現（BUG-271 既有回傳形狀與測試不變），`collectEndedTerminals` 記一行數量（`main.ts:2807`）；recovery 快照 `onAgentsInterrupted` 先 `fillResumedSessionIds`（`main.ts:1521`，在 `clearAll` 前的同一個 callback，只補沒有 `SessionStart` id、也不是 agy 的來源），之後 `onServerRecovery` 全部丟掉（`main.ts:1539`）。
- **SessionStart 優先**：`onClaudeSessionChange` 丟掉暫定值（`main.ts:1561`）；就算還沒丟，`endRecordEntries` 也先用 tracker 的現值。
- **不變**：恢復流程（不自動 resume、不附 prompt、`--resume=<id>` 形式）、recovery 步驟與判死條件、BUG-271 補回邏輯、tracker / 查詢（`claudeSessionId`、`agentStarted`、`--wait-started`）、`claude-sessions.json` 格式與內容（暫定值不寫入）。
- **可選第 3 點（已做）**：恢復後 60 s 沒有 `SessionStart` → `[agent-command] launch-suspect terminal=<id> pattern="resumed without session-start" session=<前 8 碼> after=60000ms`（只記一次，計時器 `unref`）。日誌只記前 8 碼（測試斷言日誌不含完整 id）。
- 兩處 main.ts 的新行放在既有 `claudeSessionPersistence.persist()` 之後（`onServerRecovery`、`onClaudeSessionChange`），是因為 `claude-session-query.test.ts` 的 source guard 釘住相鄰行；暫定值不進持久檔，先後不影響行為。

### 變更檔案

- `electron/claude-session-name-record.ts`（暫定值、候選、`endRecordEntries` 補 `fromResumed`）
- `electron/interrupted-agents.ts`（`onResumedSession` dep）
- `electron/main.ts`（接線：`onPtyExit`、`onAgentsInterrupted`、`onServerRecovery`、`onClaudeSessionChange`、`collectEndedTerminals`、dismiss / resume IPC）
- `electron/__tests__/resumed-session-provisional-t1143.test.ts`（新，19 個測試）
- `docs/agent-guide/terminal-server-recovery.md`（「被中斷的 agent 分頁」流程 6、日誌）
- `docs/agent-guide/upgrade-interruption.md`（Windows 關機一節、日誌表、驗證清單）
- `electron/terminal-command-handlers.ts`：只查證（`:1505`），未修改。

### 驗證

| 關卡 | 結果 |
|---|---|
| `npm run typecheck` | exit 0（= 0） |
| `npm run typecheck:electron` | exit 0（= 0） |
| `npx vite build` | exit 0 |
| 新測試＋相關既有測試（resumed-session-provisional-t1143、session-end-recovery-bug271、interrupted-agents、interrupted-agents-codex、session-end-record、claude-session-query、pty-manager-interrupted-agents、shutdown-interruption、agy-tab-p2、reattach-agent-preset-t1067、upgrade-interruption、installer-quit-request、installer-quit-holder） | 13 檔 240 個測試全過 |
| `npm run test:unit`（全部） | 652 檔通過、2 檔 skipped；11680 個測試通過、44 skipped |

- 測試涵蓋工單第 4 點：恢復後沒有 `SessionStart` → 結束紀錄帶暫定 id（`fromResumed: 1`）；有 `SessionStart` → 用回報的 id；非恢復的分頁結果不變（沒有 `fromResumed` 鍵）。另含：暫定值不進 `entries()` / `claude-sessions.json`、不呼叫 `restoreClaudeSessionId`；60 s `launch-suspect`；使用者分頁確認條件（沒有候選、PTY 不在、逾時、`null` id）；recovery 快照補 id（agy 不補）後全部清掉；`onResumedSession` 只在 claude `mode=session`（picker / user-args / codex / agy 不記）；main 接線順序的 source guard。
- 實機：需要 Windows 關機才能重現，未做；以單元測試涵蓋，驗收交下一次週清查看日誌（`[claude-session] provisional: …`、`[claude-session] end record: … resumed tabs`、`launch-suspect … resumed without session-start`）。
- worktree 的 `node_modules` 依專案 CLAUDE.md 以 `npm ci` 安裝（BAT 不替 worktree 安裝）；`electron-winstaller` 的 install script 被擋屬預期。
- 結束後沒有殘留程序：命令列含 `T1143` 的程序只剩本 session 自己的 `claude.exe`。

### 遭遇問題

- `claude-session-query.test.ts:612/614` 的 source guard 以正則釘住 `onServerRecovery` / `onClaudeSessionChange` 開頭的相鄰行；第一版把新行放在最前面而失敗，改放在 `persist()` 之後即通過，既有測試未修改。
- 使用者分頁路徑的確認沒有直接看到啟動命令（`pty:launch-command` 在 `handlers/pty.ts`，不在 `affects_files`），改用 renderer 恢復後既有的 dismiss 呼叫當訊號。

### 已知限制

- 暫定值只在 main 記憶體：BAT 重開（Terminal Server 存活接回）後不還原；之後的結束紀錄回到 BUG-282 前的行為。
- 使用者分頁的自訂參數自己選 session（`claudeResumeArgs` 的 `none`）時，main 看不到 renderer 的決定，仍記清單的 id（多半就是 `--continue` 接回的同一個 session）；Worker 路徑以 builder 回傳的 `mode` 判斷，不記。
- 使用者分頁若 dismiss 在 PTY 結束 30 s 之後才到（工作區要先掛載等），不記暫定值（回到原行為）。

### 後續建議

- CLAUDE.md「Terminal Server 存活判定與 recovery」節的「被中斷的 agent 分頁」一點可補一句 T1143（不在本單 `affects_files`，未改）。
- 下一次週清查：看 `launch-suspect … resumed without session-start` 出現次數，判斷恢復的 claude 是否真的沒啟動。

### 互動紀錄

- [10:07] 開工（yolo），無提問。
- [10:13] `claude-session-query.test.ts` source guard 失敗 → 調整新行位置後通過。

### Commit

- 產品：`c063849d` fix(claude-session): resumed tab keeps its session id until SessionStart (T1143, BUG-282)（`ct/T1143`）
- 工單：主 checkout 另行 commit（開工 `99f09e13`；收工見下一個 commit）

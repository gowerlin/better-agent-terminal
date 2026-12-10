---
schema_version: 1
schema_kind: workorder
id: T1097
title: "修 BUG-272：claude 分頁停在「信任這個資料夾？」提示時，在縮圖與工作區列表醒目標示「等待使用者」，別的工作區也看得到；另記日誌、補文件"
type: bugfix
status: FIXED
repo: better-agent-terminal
priority: P2
sizing: M
isolation: worktree
created_at: "2026-12-10T20:10:48+08:00"
started_at: "2026-12-10T20:14:35+08:00"
updated_at: "2026-12-10T20:28:24+08:00"
completed_at: "2026-12-10T20:28:24+08:00"
session_ids:
  - "4f09e424-1c25-4f9b-9ee1-ce3f89f00677"
depends_on: []
related:
  - "BUG-272；研究 T1090 回報區〈claude 的信任機制〉〈可行方案與風險〉6（b1）（b3）——動工前先讀；U-178 自由回答（D819）：在 UI 上明顯提示，讓使用者在別的工作區也能知道有分頁待處理／待輸入"
  - "CLAUDE.md「Worker 分頁回收」節的「等待使用者提示（T0735 / D200 / D202 / D203）」（⚠️ 擴及所有分頁的縮圖與工作區列表、淡化、detached 視窗彙總 T0761、Claude 面板 T0762 的 `setPanelWaiting`）；「Worker 啟動確認（T0600，D154）」（`LaunchSuspectWatcher`）；「blocked 狀態偵測（PLAN-047 M1b / T0590）」（🔴 `blockedReason` 值域與查詢回傳是 CT 契約，不得單方更改）"
  - "唯一實作：`waitingForUser` / `waitingSummary` / `nextWaitMemory`（`src/lib/terminal-attention.ts`）、`src/stores/terminal-attention-store.ts`（`pickTerminalAttention`）、`TerminalAttentionNotifier`（`electron/terminal-attention.ts`）、`WorkspaceWaitingBadge.tsx`、`LaunchSuspectWatcher` / `LAUNCH_SUSPECT_PATTERNS`（`electron/terminal-blocked-state.ts`）"
affects_files:
  - electron/terminal-blocked-state.ts
  - electron/terminal-attention.ts
  - electron/pty-manager.ts
  - src/lib/terminal-attention.ts
  - src/stores/terminal-attention-store.ts
  - src/components/WorkspaceWaitingBadge.tsx
  - src/components/TerminalThumbnail.tsx
  - src/locales/
  - src/types/
  - electron/__tests__/
  - src/lib/__tests__/
  - src/components/__tests__/
  - docs/agent-guide/worker-launch-confirmation.md
  - docs/agent-guide/worker-tab-recycle.md
  - CLAUDE.md
  - _ct-workorders/T1097-fix-bug272-trust-prompt-waiting-indicator.md
renew_count: 0
worker_question_timeout: 30
interaction:
  mode_hint: yolo
  interactive: false
  intervention_type: context-dependent
memory_overrides:
  - "🔴 偵測：claude 分頁（所有 claude-cli 分頁，不只派工的 Worker）輸出出現 claude 信任提示（固定字串，例 `Yes, I trust this folder` / `Quick safety check`；跨 chunk、含 ANSI 都要認得）→ 標記「等待使用者：資料夾信任」；之後使用者有輸入、hook 開始回報（`session-start` 等）、PTY 結束 / 重啟 / recovery 任一發生即清除。偵測只讀 PTY 輸出、不改寫輸出、不寫 PTY、不替使用者按任何鍵。字串集中成常數並附 claude 版本（2.1.331 / 2.1.339 實測，T1090），比照 `usage-limit.ts` 寫明 CLI 改字串時要同步。"
  - "🔴 UI：接上既有的「等待使用者」提示（T0735：縮圖 ⚠️、工作區列表列右側、「工作區」頁籤標題、收合窄列、未看過留淡化；detached 視窗經 T0761 彙總）——在**其他工作區**也必須看得到。滑過 / 提示文字說明「claude 在問是否信任這個資料夾，到該分頁選擇」。三語系 locales 同步。不新增 Dialog / toast 也可以；若加系統通知，比照 Worker／塔台提示（T1057）預設關。"
  - "🔴 契約：`terminal:get-state` / `list` / `wait` 的 `blockedReason` 值域（T0590 / T0607 / T0621 / T0988）不得單方新增或改值。這個信任提示的狀態只走 BAT 自己的 attention 推送（`terminal:attention-changed`，T0609，只含狀態欄位、不含問題內容）與 renderer；若你判斷必須進查詢回傳，停下以 Questions For Tower 問塔台（需要 CT 協調），不要自行改契約。`--wait-started` 的輸出與 exit code 不變。"
  - "🔴 日誌：`[agent-command] launch-suspect … pattern=\"claude folder trust\"`（或等價的一行，只記分頁 id 前 8 碼、樣式名稱），不記輸出內容與路徑。文件：`worker-launch-confirmation.md` 已知限制寫明「派到 claude 沒信任過的資料夾（已信任 repo 的子目錄與 worktree 不會）會停在信任提示、`--wait-started` 回 `unconfirmed`；到該分頁選 Yes 一次即可」；`worker-tab-recycle.md`「等待使用者提示」補一行；CLAUDE.md 對應節各一句。"
  - "🔴 撞檔：進行中的 T1088 也改 `TerminalThumbnail.tsx`、`src/locales/`、CLAUDE.md（不同節）。只改必要行，回報區列出與 T1088 可能衝突的檔，合併由塔台安排順序。"
  - "🔴 改 `electron/**` → `npm run typecheck:electron` = 0；改 `src/**` → `npm run typecheck` = 0；`npm run test:unit` 全過（記數量）；`npx vite build` exit 0；worktree 內先 `npm ci`。實測（可選）：以隔離實例（`launchIsolated`）、暫存 `CLAUDE_CONFIG_DIR` 開 claude 分頁到新資料夾，確認縮圖與工作區列表出現提示、選 Yes 後消失；不得用使用者正在用的 BAT、不送 prompt。"
  - "🔴 yolo：問題依 ct-exec § Questions For Tower 問塔台。commit 到 `ct/T1097`，不 push、不合併。"
---

# T1097 — 修 BUG-272：信任提示在 UI 上醒目標示

## 背景

claude 在沒信任過的資料夾會停在「Quick safety check … Yes, I trust this folder」提示；提示期間 claude 擋住所有 hook，所以 BAT 的「等待使用者」⚠️ 不會亮，派工的 `--wait-started` 回 `unconfirmed`，使用者在別的工作區完全看不到（BUG-272、T1090）。claude 沒有只信任該次 cwd 的安全方式，不能自動跳過；使用者決定（U-178）：在 UI 上明顯提示，讓別的工作區也知道有分頁待處理。

## 任務

1. 偵測信任提示並標記 / 清除（`memory_overrides` 第 1 點）。
2. 接上既有「等待使用者」提示，其他工作區、detached 視窗都看得到；提示文字說明原因（第 2 點）。
3. 日誌與文件（第 4 點）。
4. 測試：偵測（跨 chunk、ANSI、只在 claude 分頁、replay 不重複觸發或觸發後被既有清除規則處理）、清除條件（輸入、hook、PTY 結束 / 重啟）、`waitingForUser` 與工作區彙總帶出新狀態、查詢回傳的 `blockedReason` 不變（契約守門）。

## 驗收

- 停在信任提示的 claude 分頁在所屬與其他工作區的列表、縮圖都看得到「等待使用者」提示，選 Yes 或輸入後消失。
- typecheck 0 / 0；`npm run test:unit` 全過（記數量）；`npx vite build` exit 0。
- 回報區：顯示方式截圖或描述、與 T1088 可能衝突的檔、逐條確認 `memory_overrides` 第 1～3 點。

---

## 回報區

### 完成狀態

- **狀態**：FIXED（BUG-272 的 UI 提示已實作；待實機驗收）
- **branch**：`ct/T1097`
- **base_sha**：`57ffc0b68a2c543db0de53bfd4d47c967d195984`
- **validated_sha**：`5f33d6a9f16e52295a707cfb4802fa827743c7e3`
- **head_sha**：`5f33d6a9f16e52295a707cfb4802fa827743c7e3`（= validated_sha）
- **產品 commit**：`15d0a86b`（主要修正）、`5f33d6a9`（recovery 清除順序配合既有 source guard）
- **session_id**：4f09e424-1c25-4f9b-9ee1-ce3f89f00677

### 落點檢查

- **結果**：PASS
- C-0：`repo` = `better-agent-terminal`，`basename "$CT_HOME"` = `better-agent-terminal` → PASS
- C-1：工單在 `$CT_HOME/_ct-workorders/` 下 → PASS
- C-3：`electron/terminal-blocked-state.ts` 等 5 項皆存在 → PASS
- C-2：工單無 `branch` 欄位，略過
- `CT_HOME` = 主 checkout；`CT_WORKTREE_BRANCH` = `ct/T1097`；`BAT_WORKSPACE_ID` = `cc0afc4a-57e9-4f41-b2ed-a2d8bac9e36b`（只記錄）

### 實作摘要

1. **偵測（主行程）**：`ClaudeTrustPromptWatcher`（`electron/terminal-blocked-state.ts`，接在 `LaunchSuspectWatcher` 之後）。
   - 開始觀察：claude 分頁（`agentKindOfPreset` = `claude`，使用者自己開的分頁、⏻、還原、helper 派工、面板「▶ 執行」都算）寫入啟動命令時（`PtyManager.writeLaunchCommand` / `writeDispatchCommand` → `armClaudeTrustWatch`）。觀察 5 分鐘（`CLAUDE_TRUST_PROMPT_WATCH_MS`），agent 回合中的輸出不讀。
   - 比對：保留最後 16 KiB 原始輸出，去掉 ANSI 與所有空白、不分大小寫後，**同時**含 `Quick safety check` 與 `Yes, I trust this folder`（`CLAUDE_TRUST_PROMPT_MARKERS`，附 `CLAUDE_TRUST_PROMPT_CLI_VERSIONS` = 2.1.331 / 2.1.339，註解寫明 claude 改字串時同步改常數與測試）。跨 chunk、ANSI 被切開、以游標移動代替空白都認得；只有其中一個字串不算。
   - 為什麼加 5 分鐘窗與「回合中不讀」：本 repo 的 Worker 會讀 BUG-272 / T1090 這類同時引用兩個字串的文件，claude 重畫畫面時可能再印出；提示只出現在 claude 啟動的第一個畫面，所以限制在啟動後、第一個 hook 之前。
   - 清除：使用者輸入 / 滑鼠按下（還在觀察，畫面仍是提示會再標示）；任何 hook 回報（claude 已過提示，停止觀察）；PTY 結束 / ⏻；Terminal Server recovery；同一 PTY 再寫啟動命令。
   - 狀態變化時呼叫既有的 `deps.onBlockedChange(id)`，main / headless 原本就把它接到 attention notifier 的 `refresh`。
2. **推送**：`computeTerminalAttention` 多一個 `trustSince` 參數 → `blockedReason: 'trust'`（優先序：hook / osc reason > trust > tower）。`TerminalAttentionDeps.getClaudeTrustPromptSince`，在 `electron/main.ts` 與 `electron/remote/headless-entry.ts` 各接一行 `PtyManager.getClaudeTrustPromptSince`。
3. **renderer**：`src/lib/terminal-attention.ts` 的 `AttentionHookReason` 多 `trust`；新增 `ATTENTION_WAITING_REASONS` / `isWaitingReason`，`waitingForUser` 與 detached 回報的 `sanitizeDetachedWaitingReport` 改用它。`ATTENTION_HOOK_REASONS` / `isHookReason` 不含 `trust`，所以 T1057 的 Worker／塔台提示（`isWorkerWaitingAttention`）不會為它響。`terminal-attention-store.ts`、`WorkspaceWaitingBadge.tsx`、`TerminalThumbnail.tsx` 都不用改：既有的 tooltip 是 `workerTabs.blockedTooltip.<reason>`，待辦分頁是 `inbox.worker.reason.<reason>`。
4. **locales**（en / zh-TW / zh-CN）：`workerTabs.blockedTooltip.trust`（zh-TW「等待使用者：claude 在問是否信任這個資料夾，到該分頁選擇（{{time}} 起）」）、`inbox.worker.reason.trust`（「資料夾信任」）。
5. **日誌**：命中記 `[agent-command] launch-suspect terminal=<id 前 8 碼> pattern="claude folder trust" after=<ms>ms`；清除記 `[claude-trust] terminal=<前 8 碼> cleared (<原因>)`。不記輸出內容與路徑。
6. **文件**：`worker-launch-confirmation.md`（方案 B 新增一條規則、日誌、已知限制寫明「派到 claude 沒信任過的資料夾（已信任 repo 的子目錄與 worktree 不會）會停在信任提示、`--wait-started` 回 `unconfirmed`；到該分頁選 Yes 一次即可」、驗證）；`worker-tab-recycle.md`「等待使用者提示」補一條；CLAUDE.md「Worker 分頁回收」與「Worker 啟動確認」各補一句。

### 顯示方式（描述）

- **縮圖**：非 Worker 分頁顯示 `⚠️`（`.attention-badge.blocked`，`data-blocked-reason="trust"`）；Worker 分頁的標籤變成 `⚠️`。滑過顯示「Waiting for you: claude asks whether to trust this folder — go to the tab and choose (since hh:mm)」，中文介面是上面的 zh-TW 文字。
- **工作區列表**：所屬工作區那一列右側顯示 `⚠️`（多個時 `⚠️ N`）。**其他工作區**是 active 時同樣顯示，因為 `waitingSummary` 會逐工作區計算。tooltip 列出「• <分頁標題>: <上面的說明>」，點擊會切到該工作區與該分頁。「工作區」頁籤標題、收合窄列計入總數；detached 視窗經 T0761 的回報顯示在父視窗。
- **選 Yes／輸入後**：⚠️ 消失。如果使用者當時沒在看那個分頁，照 D203 留淡化 ⚠️。
- 待辦分頁「👷 Worker 等你」顯示「⚠️ <標題>: waits for you (folder trust)」。
- 沒有截圖，原因是沒有做實機驗證（見〈驗證〉）。畫面由元件測試 `claude-trust-waiting.test.tsx` 驗證：縮圖 ⚠️ 與 tooltip、Worker 標籤、另一個工作區的列 ⚠️ 與 tooltip、清除後只剩淡化。

### memory_overrides 逐條確認

1. **偵測**：✅ 所有 claude 分頁（只看 agent preset，不限 Worker）；跨 chunk / ANSI 都認得（有測試）；清除條件包含輸入、hook（含 `session-start`）、PTY 結束 / ⏻、recovery，另外也包含滑鼠按下。只讀輸出：不改寫、不寫 PTY（測試確認 PTY 只收到啟動命令）、不替使用者按鍵。字串集中成常數並附 claude 版本，註解寫明 CLI 改字串時要同步改。
2. **UI**：✅ 接上 T0735 的既有提示（縮圖、工作區列表含其他工作區、「工作區」頁籤、收合窄列、淡化、detached T0761）。tooltip 說明原因並請使用者到該分頁選擇。三語系同步。沒有新增 Dialog、toast 或系統通知。
3. **契約**：✅ `blockedReason: 'trust'` 只在 `terminal:attention-changed`（與 T0749 的 snapshot，兩者共用 notifier）。`getBlockedState` / `TerminalBlockedTracker` 的 reason 值域、`agentStarted`、`terminal:get-state` / `list` / `wait`、`--wait-started` 都沒有改。測試確認 `getBlockedState` = null、`getAgentStartedAt` = null，source guard 確認 `terminal-query-handlers.ts` 不讀它、tracker 的 reason 型別不含 `trust`。不需要問塔台。
4. **日誌 / 文件**：✅ 見〈實作摘要〉5、6。
5. **撞檔**：見下節。
6. **驗證**：見〈驗證〉。
7. **yolo**：commit 到 `ct/T1097`，沒有 push、沒有合併，也沒有向塔台提問。

### 與 T1088 可能衝突的檔

- T1088（DONE，已在 main）與 `ct/T1088` 都改到 `src/locales/*.json` 與 `CLAUDE.md`。本單只在 locales 的 `workerTabs.blockedTooltip` 與 `inbox.worker.reason` 各加一行，在 CLAUDE.md「Worker 分頁回收」「Worker 啟動確認」各加一句。`TerminalThumbnail.tsx` 沒有改。
- 實測：`git merge-tree --write-tree main ct/T1097` 無衝突（main = `092d4059`）；`git merge-tree --write-tree ct/T1088 ct/T1097` 也無衝突。

### 驗證（在 `5f33d6a9` 上）

- `npm ci`（worktree）exit 0
- `npm run typecheck` = 0；`npm run typecheck:electron` = 0
- `npm run test:unit`：**617 files passed / 2 skipped；11017 tests passed / 44 skipped**，exit 0
- `npx vite build` exit 0
- 新增測試：
  - `electron/__tests__/claude-trust-prompt.test.ts`（20）：字串、watcher 行為、PtyManager＋notifier（只限 claude 分頁、helper 派工、replay 不讀、清除、D155）、接線與契約 source guard
  - `src/lib/__tests__/terminal-attention-trust.test.ts`（7）：waiting reason、工作區彙總、detached sanitize、淡化、T1057 不響、三語系 key
  - `src/components/__tests__/claude-trust-waiting.test.tsx`（3）
- 實機驗證（隔離實例＋真 claude 到新資料夾）：**沒有做**（工單列為可選）。偵測字串依 T1090 的實測擷取，Ink／ConPTY 的實際輸出（例如空白是否改成游標移動）只能用測試模擬。建議驗收時實機確認一次：開 claude 分頁到沒信任過的資料夾 → 縮圖與其他工作區的列出現 ⚠️ → 選 Yes 後消失。

### 偏離與遭遇問題

- **改到 `affects_files` 以外的檔**：`electron/main.ts` 與 `electron/remote/headless-entry.ts` 各多一行，把 `getClaudeTrustPromptSince` 接進 `TerminalAttentionNotifier`。推送需要這兩個建構點，比照 T0694 `isTurnActive` 的接法；有 source guard 守住。
- 第一次跑全套時，`codex-osc-state.test.ts` 的 recovery source guard 失敗：它要求 `blockedTracker.clearAll` 下一行緊接 `codexStates.dispose()`。我把新加的 `claudeTrust.clearAll()` 移到 `agyTurnMessages.dispose()` 之後（commit `5f33d6a9`），沒有改那個測試。
- 開工 commit 時主 checkout 的 `index.lock` 暫時被別的行程佔用，稍後重試成功。

### 已知限制與後續建議

- BAT 重開後接回的 PTY、recovery 重建的分頁沒有寫入啟動命令，所以不觀察（replay 也不讀）。如果它們在重開前就停在提示，重開後不會顯示 ⚠️。
- 同一個 claude 分頁裡結束 claude 後手動再打 `claude`，不會重新觀察（不是 BAT 寫入的啟動命令）。raw command 模式派工的 PTY 沒有 agent preset，所以也不觀察。
- hooks 關閉的 claude 分頁（`blockedDetection: none`）沒有 hook 可以結束觀察，只靠 5 分鐘窗；這段期間如果輸出同時含兩個字串，可能誤標，使用者輸入後清除。
- 後續可考慮（不在本單範圍）：契約 2 塔台本身停在信任提示時，Worker 的 `--submit` Enter 會替使用者回答（預設是「No, exit」）。notify-hold 目前只看 hook / osc 的 reason，可以評估是否也保留 `trust`。

### 互動紀錄

- 無（yolo，沒有向塔台提問）。

### 修改檔案

- `electron/terminal-blocked-state.ts`、`electron/pty-manager.ts`、`electron/terminal-attention.ts`、`electron/main.ts`、`electron/remote/headless-entry.ts`
- `src/lib/terminal-attention.ts`、`src/locales/en.json`、`src/locales/zh-TW.json`、`src/locales/zh-CN.json`
- `electron/__tests__/claude-trust-prompt.test.ts`（新）、`src/lib/__tests__/terminal-attention-trust.test.ts`（新）、`src/components/__tests__/claude-trust-waiting.test.tsx`（新）
- `docs/agent-guide/worker-launch-confirmation.md`、`docs/agent-guide/worker-tab-recycle.md`、`CLAUDE.md`

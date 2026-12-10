---
schema_version: 1
schema_kind: workorder
id: T1097
title: "修 BUG-272：claude 分頁停在「信任這個資料夾？」提示時，在縮圖與工作區列表醒目標示「等待使用者」，別的工作區也看得到；另記日誌、補文件"
type: bugfix
status: IN_PROGRESS
repo: better-agent-terminal
priority: P2
sizing: M
isolation: worktree
created_at: "2026-12-10T20:10:48+08:00"
started_at: "2026-12-10T20:14:35+08:00"
updated_at: "2026-12-10T20:14:35+08:00"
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

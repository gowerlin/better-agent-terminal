---
schema_version: 1
schema_kind: workorder
id: T1100
title: "診斷 BUG-273：只加日誌——主程序事件迴圈停頓、late pong 毫秒數、畫面程序長任務、git / gh 同步呼叫耗時（不改行為）"
type: improvement
status: DONE
repo: better-agent-terminal
priority: P2
sizing: S
isolation: worktree
created_at: "2026-12-10T20:10:48+08:00"
started_at: "2026-12-10T20:15:20+08:00"
updated_at: "2026-12-10T20:22:50+08:00"
completed_at: "2026-12-10T20:22:50+08:00"
session_ids:
  - "9c4e763c-ac72-4cde-b363-45afa928b23c"
depends_on: []
related:
  - "BUG-273；T1093 回報區〈issue #39〉6（候選原因、缺的資料、建議的日誌）——動工前先讀；U-183：A（D823）"
  - "CLAUDE.md「Logging」節（renderer 用 `window.electronAPI.debug.log`、main 用 `logger`，不用 `console.log`）；「Terminal Server 存活判定與 recovery（T0704）」節（🔴 heartbeat 只用單調時鐘、判死條件不改）；`electron/handlers/git.ts`、`electron/pty-manager.ts`（`[heartbeat] late pong`）"
affects_files:
  - electron/main-stall-monitor.ts
  - electron/main.ts
  - electron/pty-manager.ts
  - electron/handlers/git.ts
  - src/lib/long-task-log.ts
  - src/main.tsx
  - electron/__tests__/
  - src/lib/__tests__/
  - docs/agent-guide/logging.md
  - CLAUDE.md
  - _ct-workorders/T1100-diag-bug273-main-stall-logging.md
renew_count: 0
worker_question_timeout: 30
interaction:
  mode_hint: yolo
  interactive: false
  intervention_type: context-dependent
memory_overrides:
  - "🔴 只記錄、不改行為：不改 heartbeat 判死條件與 recovery、不改 git handler 的同步 / 非同步與 timeout、不改任何 IPC 回傳。所有計時一律單調時鐘（`performance.now()` / `process.hrtime`），不用牆鐘比較。"
  - "🔴 主程序停頓：每 1 s 的計時器量實際間隔，延遲超過門檻（約 2 s，常數集中）記一行 `[main-stall] ~<ms>ms`（BAT 恢復後才寫得出來）；計時器 `unref`、不在 import 期取 userData（BUG-119）；放在新檔（例 `electron/main-stall-monitor.ts`），`main.ts` 只接線，在 app ready 後啟動。全平台都跑（成本低）。"
  - "🔴 `[heartbeat] late pong arrived after N late tick(s)` 補毫秒數（字串只相加，原有文字保留；有 source guard 守這行的話同步更新）。"
  - "🔴 畫面程序：`PerformanceObserver` 觀察 `longtask`，超過約 1 s 經 `window.electronAPI.debug.log` 記 `[renderer-longtask] ~<ms>ms`（同一秒多筆合併或限流，避免灌爆）；不記內容。"
  - "🔴 git / gh：`electron/handlers/git.ts` 的同步呼叫耗時超過約 1 s 記 `[git] slow <子命令名> <ms>ms`——只記子命令名（例 `status` / `diff` / `gh pr`）與毫秒，🔴 不記路徑、參數、輸出。以包一層計時的方式做，不改呼叫本身。"
  - "🔴 改 `electron/**` → `npm run typecheck:electron` = 0；改 `src/**` → `npm run typecheck` = 0；`npm run test:unit` 全過（記數量）；`npx vite build` exit 0；worktree 內先 `npm ci`。測試：停頓偵測（假時鐘推進）、門檻以下不記、long task 限流、git 慢呼叫只記子命令名。文件：`logging.md` 加這三種日誌的判讀；CLAUDE.md「Logging」節一句。"
  - "🔴 撞檔：同時進行的 T1098 / T1099 也改 `electron/main.ts`（不同段）、T1088 / T1097 改 CLAUDE.md 其他節；只改必要行，回報區列出。"
  - "🔴 yolo：問題依 ct-exec § Questions For Tower 問塔台。commit 到 `ct/T1100`，不 push、不合併。"
---

# T1100 — 診斷 BUG-273：主程序停頓等日誌

## 背景

issue #39 回報者在 macOS 有數次 11～14 秒整個視窗無回應，卡住時 CPU 不高，像是主程序在等某件事；BAT 目前沒有可靠的停頓紀錄，無法判斷原因（BUG-273）。使用者決定（U-183：A）：先開 BUG，加只記錄的診斷日誌，有資料再修。

## 任務

1. 主程序事件迴圈停頓日誌（`memory_overrides` 第 2 點）。
2. `late pong` 帶毫秒數（第 3 點）。
3. 畫面程序長任務日誌（第 4 點）。
4. git / gh 同步呼叫慢日誌（第 5 點）。
5. 測試與文件（第 6 點）。

## 驗收

- 不改任何既有行為（回報區逐條確認第 1 點）；typecheck 0 / 0；`npm run test:unit` 全過（記數量）；`npx vite build` exit 0。
- 回報區附各日誌樣本（去識別）與門檻常數。

---

## 回報區

### 完成狀態

- **狀態**：DONE（四種日誌與測試、文件都完成；驗收各關卡全過）
- **session_id**：9c4e763c-ac72-4cde-b363-45afa928b23c
- **branch**：`ct/T1100`
- **base_sha**：`57ffc0b68a2c543db0de53bfd4d47c967d195984`
- **validated_sha**：`bb2d5820cedaab40793119b928a907266e906418`
- **head_sha**：`bb2d5820cedaab40793119b928a907266e906418`（與 validated_sha 相同；驗證是在這個 commit 上跑的）
- 未 push、未合併。

### 落點檢查

- 結論：**PASS**
- C-0：`repo` = `better-agent-terminal`，`basename "$CT_HOME"` = `better-agent-terminal` → PASS
- C-1：工單在 `$CT_HOME/_ct-workorders/` 底下 → PASS
- C-3：`electron/main.ts`、`electron/pty-manager.ts`、`electron/handlers/git.ts`、`src/main.tsx` 都存在；新檔 `electron/main-stall-monitor.ts`、`src/lib/long-task-log.ts` 的上層目錄存在 → PASS（C-0 已 PASS，只作紀錄）
- C-2：工單沒有 `branch` 欄位，不適用
- `CT_HOME` 已設；`CT_WORKTREE_BRANCH` = `ct/T1100`；`BAT_WORKSPACE_ID` 已設（只作證據，不比對）；`CT_MODE` = `yolo`、`CT_INTERACTIVE` = `0`
- 依賴：worktree 內 `npm ci` exit 0

### 做了什麼

| 任務 | 實作 | 門檻常數 |
|---|---|---|
| 1 主程序停頓 | 新檔 `electron/main-stall-monitor.ts`：`startMainStallMonitor`。計時器每 1 s 觸發，用 `performance.now()` 量實際間隔，晚到 ≥ 2 s 時以 `logger.warn` 記一行。計時器有 `unref`；檔案不 import electron，import 時不做任何事。`main.ts` 只加 import 一行，並在 `app.whenReady` 裡（GPU 日誌之後）加接線兩行。全平台都跑 | `MAIN_STALL_CHECK_INTERVAL_MS` = 1000、`MAIN_STALL_THRESHOLD_MS` = 2000 |
| 2 late pong 毫秒數 | `PtyManager.handlePong`：原字串不動，只在後面加上 `, <ms>ms since the previous pong`（單調時鐘 `watchdog.now()`，一樣只呼叫一次） | — |
| 3 畫面程序長任務 | 新檔 `src/lib/long-task-log.ts`：用 `createLongTaskLogger` 合併與限流，`installLongTaskLog` 以 `PerformanceObserver` 觀察 `longtask`；不支援時什麼都不做。在 `src/main.tsx` 經 `dlog`（`window.electronAPI.debug.log`）接線。只記毫秒 | `LONG_TASK_LOG_THRESHOLD_MS` = 1000、`LONG_TASK_LOG_WINDOW_MS` = 1000（第一筆起 1 s 內的合併成一行） |
| 4 git / gh 慢呼叫 | `electron/handlers/git.ts`：在 `registerGitHandlers` 原本就有的 `execFileSync` 包裝（唯一呼叫點）外面再包一層 `try/finally` 計時。名稱由 `gitSlowCallName` 只取「長得像子命令」的字（git 取第一個，gh 最多取兩個），用 `formatGitSlowCall` 組字串。失敗時只記種類（`timeout` / `error`）。新增選用 deps `now` / `logSlowCall`（測試用，預設 `performance.now()` / `logger.warn`） | `GIT_SLOW_CALL_LOG_MS` = 1000 |
| 5 測試與文件 | 測試：新檔 `electron/__tests__/main-stall-monitor.test.ts`、`src/lib/__tests__/long-task-log.test.ts`；在 `git-handlers.test.ts` 加一個 describe（7 個測試）；在 `pty-manager-heartbeat-recovery.test.ts` 加一個斷言。文件：`docs/agent-guide/logging.md` 新增「停頓診斷日誌」一點（三種日誌加 late pong 的判讀方式、怎麼看一次卡頓）；CLAUDE.md「Logging」節加一行 | — |

### 日誌樣本（取自單元測試的合成值，不含真實路徑）

```
[WARN] [main-stall] ~13600ms (timer gap 14600ms, expected 1000ms)
[LOG] [RENDERER] [renderer-longtask] ~1500ms
[LOG] [RENDERER] [renderer-longtask] ~1049ms (50 tasks, ~51225ms total within 1000ms)
[WARN] [git] slow status 1234ms
[WARN] [git] slow gh pr view 2000ms
[WARN] [git] slow status 5003ms (timeout)
[WARN] [git] slow log 1500ms (error)
[LOG] [heartbeat] late pong arrived after 2 late tick(s), 30000ms since the previous pong
```

（`[WARN]` / `[LOG]` 是 logger 寫檔時加的等級前綴；`[RENDERER]` 是 `debug:log` handler 加的。）

### 不改行為：逐條確認（memory_overrides 第 1 點）

- **heartbeat 判死與 recovery**：`startHeartbeat` 一行都沒改。`handlePong` 的 `lastPongAt` 值和 `missedPongs = 0` 跟原本一樣，`watchdog.now()` 也一樣只呼叫一次，只有 log 字串變長。既有 heartbeat 測試（`pty-manager-heartbeat-recovery`、`terminal-server-protocol-v1`）全部通過，這些測試以 `includes` 比對，原文字前綴不變。
- **git handler**：傳給 `baseExecFileSync` 的檔案、參數、options（含 `env` 的組法）、timeout 都沒變，回傳值原樣回傳，例外原樣丟出，所以各 handler 的 `catch` 與回傳不變。新測試「the call itself is unchanged」檢查了 options 逐欄相同；既有 env 測試（`toHaveLength(7 + 1 + 6 * 2)`、不帶 `env`）也都通過。仍是同步呼叫，timeout 沒改。只有在呼叫已經超過 1 s 時，才會在 `finally` 多呼叫一次 `git()`，用來分辨是 git 還是 gh，而且包在 try 裡。
- **IPC 回傳**：沒有新增或修改任何 IPC channel 與回傳值；renderer 只用既有的 `debug:log`。
- **計時**：全部用單調時鐘（`performance.now()` / `watchdog.now()`）。`main-stall-monitor` 有 source guard 確保不含 `Date.now`；另有測試確認牆鐘前跳 60 s 不會被記成停頓。
- **其他**：新的主程序計時器有 `unref`，不會讓程序因此不結束；log 寫入失敗一律吞掉，不影響計時器、觀察者或 git 呼叫（各有測試）。

### 驗證（在 `validated_sha` 上執行）

| 關卡 | 結果 |
|---|---|
| `npm ci`（worktree） | exit 0 |
| `npm run typecheck` | 0 errors（exit 0） |
| `npm run typecheck:electron` | 0 errors（exit 0） |
| `npm run test:unit` | exit 0：616 個測試檔通過、2 個略過（618 個）；11007 個測試通過、48 個略過（11055 個）；0 失敗 |
| `npx vite build` | exit 0 |
| 受影響測試另外單獨跑（main-stall、long-task、git-handlers、heartbeat-recovery、protocol-v1） | 5 個檔、100 個測試全過 |

沒做實機跑（BAT 啟動後看日誌）：工單沒要求。實機要等到回報者用預覽版在卡住時才會出現 `[main-stall]`。

### 撞檔（memory_overrides 第 7 點）

- `electron/main.ts`：只有 3 行 import 與接線（import 在 `gpu-status-log` import 之後；接線在 `whenReady` 裡 `app.on('render-process-gone'` 之前）。和 T1098 / T1099 若改的是不同段，合併衝突機率低。
- `CLAUDE.md`：只在「Logging」節加一行，位置在 `[gpu]` 那一點之後、「Helper scripts 的 userData」之前；沒碰其他節（T1088 / T1097）。
- `electron/pty-manager.ts`：只改 `handlePong`（約 7 行）。
- 註：CLAUDE.md 目前約 117k 字元（原本就超過 100k 的目標，還在 150k 上限內）；這次只多約 330 字元。

### 遭遇問題

- 無阻斷。
- `docs/agent-guide/terminal-server-recovery.md` 第 507 行的日誌表仍寫 `[heartbeat] late pong arrived after <n> late tick(s)`。這是新字串的前綴，內容沒錯，只是沒列出新增的毫秒數。這個檔不在 `affects_files`，所以沒改；新字串已寫在 `logging.md`。

### 後續建議

- 小幅文件同步：`terminal-server-recovery.md` 的日誌表補上 `, <ms>ms since the previous pong`（一行，可併進下一張會動這個檔的工單）。
- 有回報者的 `[main-stall]` / `[git] slow` 資料後，再決定是否把 `electron/handlers/git.ts` 的 `execFileSync` 改成非同步（T1093 的中期建議）。
- 慢呼叫日誌目前不涵蓋 `git-scaffold:*`（simple-git，非同步，不會擋主程序）與 `worktree:*`。

### 互動紀錄

- 無（沒有向塔台提問；執行期間沒有讀到塔台補充段落）。

### 產出與 Commit

- 產品 commit（`ct/T1100`，worktree）：`bb2d5820` feat(diag): T1100 stall logs for BUG-273 - [main-stall], [renderer-longtask], [git] slow, late pong ms (logging only)
- 工單 commit（main checkout）：開工 `365c69a2`；收單 commit 在這份回報之後
- 異動檔案：`electron/main-stall-monitor.ts`（新）、`electron/main.ts`、`electron/pty-manager.ts`、`electron/handlers/git.ts`、`src/lib/long-task-log.ts`（新）、`src/main.tsx`、`electron/__tests__/main-stall-monitor.test.ts`（新）、`electron/__tests__/git-handlers.test.ts`、`electron/__tests__/pty-manager-heartbeat-recovery.test.ts`、`src/lib/__tests__/long-task-log.test.ts`（新）、`docs/agent-guide/logging.md`、`CLAUDE.md`（共 12 檔，+565 / −4）

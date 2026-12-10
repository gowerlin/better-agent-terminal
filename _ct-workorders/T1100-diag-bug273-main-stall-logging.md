---
schema_version: 1
schema_kind: workorder
id: T1100
title: "診斷 BUG-273：只加日誌——主程序事件迴圈停頓、late pong 毫秒數、畫面程序長任務、git / gh 同步呼叫耗時（不改行為）"
type: improvement
status: IN_PROGRESS
repo: better-agent-terminal
priority: P2
sizing: S
isolation: worktree
created_at: "2026-12-10T20:10:48+08:00"
started_at: "2026-12-10T20:15:20+08:00"
updated_at: "2026-12-10T20:15:20+08:00"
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

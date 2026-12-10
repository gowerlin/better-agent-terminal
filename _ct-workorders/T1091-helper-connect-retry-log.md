---
schema_version: 1
schema_kind: workorder
id: T1091
title: "小修：helper 連線被拒的重試寫進 bat-scripts.log（次數、總等待、最後結果），輸出與 exit code 不變"
type: improvement
status: IN_PROGRESS
repo: better-agent-terminal
priority: P3
sizing: XS
isolation: worktree
created_at: "2026-12-10T19:53:54+08:00"
started_at: "2026-12-10T19:56:41+08:00"
updated_at: "2026-12-10T19:56:41+08:00"
depends_on: []
related:
  - "T1087〈改善計畫〉5（T1044 的重試沒有日誌，清查無法驗證）；U-175：C（D808）"
  - "CLAUDE.md「遠端 Tower 通知（PLAN-036 K）」節的「連線被拒時短暫重試（BUG-260 / T1044）」；docs `docs/agent-guide/remote-tower-notify.md`「連線被拒時短暫重試」；唯一實作 `connectWithRetry`（`scripts/_bat-connect-retry.mjs`）、helper 日誌 `scripts/_bat-logger.mjs`"
affects_files:
  - scripts/_bat-connect-retry.mjs
  - scripts/bat-notify.mjs
  - scripts/bat-terminal.mjs
  - scripts/__tests__/
  - tests/
  - docs/agent-guide/remote-tower-notify.md
  - CLAUDE.md
  - _ct-workorders/T1091-helper-connect-retry-log.md
renew_count: 0
worker_question_timeout: 30
interaction:
  mode_hint: yolo
  interactive: false
  intervention_type: context-dependent
memory_overrides:
  - "🔴 不變式（T1044）：只重試 `ECONNREFUSED`、退避與總時間不變；stdout / stderr / exit code 逐字不變；不新增 helper 檔（`build.extraResources` filter 與 `serverBundleHelperScripts` 不必改；若必須新增檔，兩處都加並跑 `npm run verify:helpers`）。"
  - "🔴 日誌：只在**有重試**時寫一筆（第一次就連上不寫，避免灌爆），欄位：script、重試次數、總等待毫秒、最後結果（connected / gave-up）、錯誤碼；不記權杖、埠以外的連線資訊、命令內容。寫法沿用 `_bat-logger.mjs` 既有 NDJSON 格式；寫日誌失敗不影響 helper。"
  - "🔴 helper 測試須設 `BAT_HELPER_LOG_DIR` / `BAT_USER_DATA` 到 temp；新測試放 vitest 收得到的位置（D177）。`npm run test:unit` 全過（記數量）；worktree 內先 `npm ci`。"
  - "🔴 yolo：問題依 ct-exec § Questions For Tower 問塔台。commit 到 `ct/T1091`，不 push、不合併。"
---

# T1091 — helper 連線重試寫日誌

## 背景

T1044（BUG-260）讓 `bat-notify.mjs` 全部模式與 `bat-terminal.mjs --close-worker` / `--answer` 遇 `ECONNREFUSED` 時退避重試約 90 s，但重試不寫日誌。T1087 清查時無法確認升級空檔內有沒有救回通知。

## 任務

1. `connectWithRetry` 有重試時，在 `bat-scripts.log` 寫一筆（欄位見 `memory_overrides` 第 2 點）。
2. 測試：對關閉的埠（沿用 `FAST_CONNECT_RETRY_NODE_ARGS`）重試後放棄 → 一筆 `gave-up`；先拒絕後接受 → 一筆 `connected`；第一次就連上 → 沒有這筆；三種情況的 stdout / exit code 與修改前相同。
3. docs 與 CLAUDE.md 對應句補一句日誌事件名稱。

## 驗收

- `npm run test:unit` 全過（記數量）；`npm run verify:helpers` 通過（若有動到 helper 清單）。
- 回報區附日誌樣本（去識別）並逐條確認 `memory_overrides` 第 1 點。

---

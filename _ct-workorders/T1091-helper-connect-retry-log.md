---
schema_version: 1
schema_kind: workorder
id: T1091
title: "小修：helper 連線被拒的重試寫進 bat-scripts.log（次數、總等待、最後結果），輸出與 exit code 不變"
type: improvement
status: DONE
waiting_user: "U-177"
repo: better-agent-terminal
priority: P3
sizing: XS
isolation: worktree
created_at: "2026-12-10T19:53:54+08:00"
started_at: "2026-12-10T19:56:41+08:00"
updated_at: "2026-12-10T20:01:10+08:00"
completed_at: "2026-12-10T20:01:10+08:00"
session_ids:
  - "64db3f89-8cff-4471-9b8d-cfa9f0a65fd6"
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

## 回報區

### 完成狀態

DONE —— 前提更正：**T1044 起重試就有日誌**（v0.8.2-pre.4 起、含 `v0.8.2`）。`connectWithRetry` 本身不做 I/O，但兩支 helper 經 `onRetry` / `onDone` 寫 `bat-scripts.log`：每次等待一行 `connect-retry`，有重試時結束一行 `connect-retry-end`；第一次就連上不寫。T1087〈改善計畫〉5 只看了 `scripts/_bat-connect-retry.mjs`（檔頭寫「no I/O of its own」）而判定「不寫日誌」。T1087 期間 `connect-retry*` 為 0 筆，代表**重試確實沒有被觸發**（與 T1087 的「沒有 Worker 在升級空檔送通知」一致），不是日誌缺漏。

本單補齊工單要求但原本缺的部分：結束那一筆多 `retries`（= `attempts` − 1）、`connected` 時也帶被拒的錯誤碼（原本只有 `gave-up` / `failed` 帶 `code`），讓清查只看一行就能判斷；補「第一次就連上 → 沒有重試事件」的端到端測試；docs 與 CLAUDE.md 補事件名稱與欄位。

- **session_id**：64db3f89-8cff-4471-9b8d-cfa9f0a65fd6

### 落點檢查

PASS。C-0 `repo` = `better-agent-terminal`，`basename "$CT_HOME"` = `better-agent-terminal`；C-1 工單在 `$CT_HOME/_ct-workorders/` 下；C-3 PASS（`scripts/_bat-connect-retry.mjs` 等皆存在）；C-2 工單沒有 `branch` 欄位。`CT_HOME` 已設（worktree），`CT_WORKTREE_BRANCH` = `ct/T1091`。`BAT_WORKSPACE_ID` = `cc0afc4a-57e9-4f41-b2ed-a2d8bac9e36b`（只記錄）。`CT_MODE=yolo`、`CT_INTERACTIVE=0`。

### 修改檔案

- `scripts/_bat-connect-retry.mjs`：`onDone` 多 `retries`、`connected` 時 `code` = 最後一次被拒的錯誤碼；檔頭說明日誌規則（有重試才寫結束一筆、只記埠、不記內容與權杖）。重試條件、退避、總時間、丟出的錯誤都沒動。
- `scripts/__tests__/bat-connect-retry.test.mjs`：`onDone` 三種結果的精確欄位；端到端 `expectRetryLog` 檢查結束那筆的 `script` / `retries` / `code` / `waitedMs` = 各次等待總和、欄位清單完全相符；新增「第一次就連上 → `bat-notify`、`bat-terminal --close-worker` / `--answer` 都沒有 `connect-retry` / `connect-retry-end`，exit 0、`--answer` stdout 與原本相同」。
- `docs/agent-guide/remote-tower-notify.md`「連線被拒時短暫重試」：日誌欄位與清查用法、測試清單。
- `CLAUDE.md`「遠端 Tower 通知（PLAN-036 K）」節：補一句事件名稱與欄位。

沒有新增 helper 檔、沒有動 `build.extraResources` / `serverBundleHelperScripts` → 不需 `npm run verify:helpers`。`bat-notify.mjs` / `bat-terminal.mjs` 不必改（呼叫端已把 `onDone` 的物件整個展開寫入）。

### 驗證

- 依賴：worktree 內 `npm ci`（exit 0）。
- `npx vitest run scripts/__tests__/bat-connect-retry.test.mjs electron/__tests__/bat-terminal-close-worker.test.ts`：2 檔 45 個全過。
- `npm run test:unit`：**613 檔通過、2 檔略過；10,973 個測試通過、49 個略過**，exit 0（`validated_sha` 上執行）。
- 沒有動 `src/**` / `electron/**`，typecheck 不適用。

### 日誌樣本（暫存目錄、測試用縮短等待 3 s；pid 去掉）

```
放棄（exit 1，stderr 與修改前相同）：
{"script":"bat-notify","event":"connect-retry","mode":"notify","attempt":1,"waitMs":50,"code":"ECONNREFUSED"}
…（attempt 2～10）
{"script":"bat-notify","event":"connect-retry-end","mode":"notify","attempts":11,"retries":10,"waitedMs":3000,"result":"gave-up","code":"ECONNREFUSED"}

先拒絕後接受（exit 0）：
{"script":"bat-notify","event":"connect-retry","mode":"notify","attempt":1,"waitMs":50,"code":"ECONNREFUSED"}
…（attempt 2～6）
{"script":"bat-notify","event":"connect-retry-end","mode":"notify","attempts":7,"retries":6,"waitedMs":1550,"result":"connected","code":"ECONNREFUSED"}
```

另有 `ts` 欄位（ISO UTC）。不含權杖、埠以外的連線資訊（埠也不在這兩種事件裡）、訊息內容。

### `memory_overrides` 逐條確認

1. 不變式：只重試 `ECONNREFUSED`（`isConnectRefused` 未動）、退避 1 → 8 s 與總 90 s 未動（`connectRetryDelays` 與常數未動，既有測試照過）；stdout / stderr / exit code 逐字不變（既有「一直拒絕」測試的 stderr 全文比對照過，新測試確認第一次就連上的 exit 0 與 stdout）；沒有新增 helper 檔。✅
2. 日誌：只在有重試時寫（第一次就連上不寫，新測試守住）；結束一筆含 script、重試次數 `retries`、總等待 `waitedMs`、最後結果 `connected` / `gave-up`（另有 `failed`：被拒後又遇到別的錯誤）、錯誤碼 `code`；沿用 `_bat-logger.mjs` NDJSON；寫日誌失敗不影響 helper（`safeCall` 吞例外，`logEvent` 本身也不丟）。✅ 偏差見〈與工單的差異〉。
3. 測試設 temp 目錄（沿用 `_question-mock-remote.mjs`）、放在 vitest 收得到的 `scripts/__tests__/`、`npm run test:unit` 全過。✅
4. commit 到 `ct/T1091`，不 push、不合併。✅

### 與工單的差異

- 工單寫「只在有重試時寫**一筆**」；T1044 起每次等待也各寫一行 `connect-retry`（最多 15 行，只在重試時），`e2e/t1074-reattach-worker-fields.spec.ts` 與 `bat-terminal-close-worker.test.ts` 依賴它。我保留它：工單的目的（正常連線不灌日誌）已成立，拿掉會破壞既有 e2e 且少掉逐次的時間點。清查只需看 `connect-retry-end` 一筆。若塔台要只留一筆，另開單並一起改 t1074 e2e。
- 「重試次數」以新欄位 `retries` 表示，保留既有的 `attempts`（含第一次），兩者並存、只增不改。

### 遭遇問題

- 以 heredoc 寫測試檔時 `\r?\n` 的反斜線被收掉（R-G005 已知），已以 bytes 修正並重跑測試。

### 互動紀錄

- 無提問（前提更正與保留逐次行的判斷都能由程式碼與既有測試決定，記在〈與工單的差異〉）。

### 後續建議

- T1087〈改善計畫〉5 的結論可更正為「已有日誌，本期未觸發」；下次 PLAN-067 清查以 `connect-retry-end` 的 `result` 統計。

### worktree 證據

- `branch`：`ct/T1091`
- `base_sha`：`b8931e40439b6e6452fa761dcc320bde3bcc3ea9`
- `validated_sha`：`ea38d382db238eb9596858107cc30b9f161de858`
- `head_sha`：`ea38d382db238eb9596858107cc30b9f161de858`
- 產品 commit：`ea38d382`（`feat(helpers): retry summary line carries retries and refused code (T1091)`）；`git status --porcelain` 為空

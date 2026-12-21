---
schema_version: 1
schema_kind: workorder
id: T1166
title: "PLAN-079 W2：API 額度 Worker 的包裝程式（易讀輸出、apiKeySource 檢查、結束後讀 $CT_HOME 工單並代送「需要協助」、apiCost、包裝程式結束前不回收分頁）＋CT Q-3 實測"
type: implementation
status: IN_PROGRESS
repo: better-agent-terminal
priority: P2
sizing: M
isolation: worktree
created_at: "2026-12-21T09:43:35+0800"
started_at: "2026-12-21T09:44:58+0800"
updated_at: "2026-12-21T09:44:58+0800"
depends_on:
  - T1165
related:
  - "PLAN-079（D1038～D1043）；W1 T1165（main `398dd626`）；研究 T1164（D1037）；CT 正式答覆 BMad-Guide `_ct-workorders/_reply-2026-12-21-api-credit-worker.md`（`fee7e45`，D1041）；HANDOVER `_handover-2026-12-21-api-credit-worker.md` 追記 #2"
affects_files:
  - scripts/bat-p-worker.mjs
  - scripts/bat-terminal.mjs
  - scripts/bat-notify.mjs
  - scripts/bat-mcp.mjs
  - scripts/build-server-bundle.mjs
  - scripts/verify-helper-bundle.js
  - scripts/__tests__/**
  - package.json
  - src/lib/credit-mode.ts
  - src/lib/__tests__/**
  - electron/terminal-command-handlers.ts
  - electron/terminal-query-handlers.ts
  - electron/close-worker.ts
  - electron/pty-manager.ts
  - electron/remote/helper-capability.ts
  - electron/remote/headless-entry.ts
  - electron/main.ts
  - electron/__tests__/**
  - docs/agent-guide/api-credit-mode.md
  - docs/agent-guide/worker-tab-recycle.md
  - docs/agent-guide/helper-query-channels.md
  - CLAUDE.md
  - _ct-workorders/T1166-api-credit-worker-wrapper.md
renew_count: 0
worker_question_timeout: 30
interaction:
  mode_hint: yolo
  interactive: false
  intervention_type: context-dependent
memory_overrides:
  - "🔴 預設零變化：沒帶 `--credit api` 的派工與所有既有分頁，命令、env、stdout / stderr / exit code、`--close-worker` 行為、`terminal:get-state` 回傳逐字不變（新欄位 `apiCost` 只在 API 額度 Worker 分頁出現）；T1165 與 PLAN-078 的 source guard 全部保留。"
  - "🔴 key 規則沿用 PLAN-078 原則 2：包裝程式不讀、不印、不記 key；只看 init 事件的 `apiKeySource` 名稱。日誌（bat-scripts.log、debug log）只記工單 ID、原因代號、數字（turns、USD、exit code），不記模型輸出、工具參數、檔案內容。"
  - "🔴 Worker 沒有真 key：不讀 `%LOCALAPPDATA%/bat-plan078/`、不以任何 key 呼叫 API。Q-3 實測只用訂閱登入＋Haiku 5.5＋暫存 repo（`%TEMP%/bat-t1166/`，不 commit、收單前刪），合計 ≤ 8 次 `claude -p`、每次 `--max-turns` / `--max-budget-usd` 設上限、子程序 env 去掉 `BAT_*` / `CT_*`（同 T1164 做法）。不碰使用者正在用的 BAT（不啟動、不結束、不讀寫它的 userData、不讀印 `BAT_REMOTE_TOKEN`）。"
  - "🔴 仍不宣告支援（K-7）：不在 `bat_whoami` / MCP / `--set-role` 加 `apiCreditWorker`（W3 才加）。"
  - "🔴 CLAUDE.md 約 99,975 字元（目標 ≤ 100k）：新增要等量精簡，回報字元數；細節進 docs。新增 helper 腳本兩處清單都要加（`build.extraResources` filter 與 `serverBundleHelperScripts`），跑 `npm run verify:helpers`。"
  - "🔴 yolo：問題依 ct-exec § Questions For Tower 問塔台，不問使用者。不 push、不發版。Git：`git add` 明確路徑；禁止 `git stash` / `git reset` / `git checkout -- <path>` / `git restore`。"
---

# T1166 — PLAN-079 W2：API 額度 Worker 的包裝程式

## 元資料

- **工單編號**：T1166
- **類型**：implementation
- **狀態**：IN_PROGRESS
- **優先級**：P2
- **對應**：PLAN-079 W2（D1043）
- **建立時間**：2026-12-21 09:43 (UTC+8)

## 背景

W1（T1165，已在 main `398dd626`）讓 `--credit api` 派工在 API 額度分頁直接跑 `claude -p … /ct-exec <ID>`。T1164 實測：權限被拒、要問人時 `-p` exit 0 但工單沒收尾、沒通知；`--max-turns` / `--max-budget-usd` 用完 exit 1 也沒收尾。本單把 W1 的直接命令換成 BAT 的包裝程式，讓這些情況一定會通知塔台，並回報花費。CT 已正式答覆（D1041），以下 C-5 / C-6 是定案契約。先讀：T1164 回報區 Q2 / Q3 / Q6、T1165 回報區、`docs/agent-guide/api-credit-mode.md`「API 額度 Worker 派工（PLAN-079 W1 / T1165）」、HANDOVER〈追記 #2〉、CT 回覆稿（BMad-Guide repo，唯讀）。

## 定案契約（不得單方更改）

| # | 內容 |
|---|---|
| C-5 ① | 結束後讀的工單：有 `CT_HOME`（隔離派工）→ `$CT_HOME/_ct-workorders/`；沒有 → Worker cwd 所在 repo 的 `_ct-workorders/`。🔴 不讀 worktree 裡那份（開工當下的複本）。依工單完整 ID 找 `<ID>-*.md`（熱區；找不到再找 `_archive/workorders/`），只讀 frontmatter `status` |
| C-5 ② | 只在 `status` 是 `PENDING` / `IN_PROGRESS`，或找不到、讀不到、解析不了工單時，才代送 `<工單 ID> 需要協助`；其他狀態（DONE / PARTIAL / BLOCKED / FAILED…）一律不送 |
| C-5 ③ | 代送經 `bat-notify.mjs`，`--source` 用工單完整 ID；`CT_MODE=yolo` 時帶 `--submit`（與 ct-exec 的 yolo 通知相同），否則照 ct-exec 非 yolo 的預填規則。通知字串維持 `<工單 ID> 需要協助`（不改既有 regex），原因代號不放進通知字串，放在分頁輸出最後一行與 `apiCost.reason` |
| 原因代號 | `credit-exhausted`（API 額度不足／spend limit）、`budget-reached`（`error_max_budget_usd`）、`max-turns`（`error_max_turns`）、`permission-denied`（result `permission_denials` 非空且工單未收尾）、`question-pending`（工單未收尾且最後訊息在問人，或 AskUserQuestion 被拒）、`key-source-mismatch`（init 的 `apiKeySource` 不是 `ANTHROPIC_API_KEY`，立即結束 claude、不跑工單）、`claude-error`（`is_error` 其他）、`incomplete`（以上皆非但工單未收尾）、`ok`（工單已終態）。分類以 T1164 r2～r5 的實測欄位為準，無法分類就 `incomplete` |
| C-6 ① | `terminal:get-state`（`bat_get_state`）對 API 額度 Worker 分頁多 `apiCost: { usd: number\|null, estimate: true, reason: <代號>\|null, final: boolean, turns: number\|null }`：包裝程式開始時 `final: false`；結束（不論成敗）時寫最後值 `final: true`。`usd` 取 result `total_cost_usd`。其他分頁沒有這個鍵。資料只在主行程記憶體（PTY 結束清掉） |
| C-6 ② | 包裝程式回報 `final: true` 之前，這個分頁的 `--close-worker` 視為忙碌：排程到期時不關，等到收到 `final: true` 後再走既有的安靜等待（5 s）；上限：自排程到期起 30 分鐘或 PTY 結束（包裝程式當掉、沒送 final）→ 照既有規則關，記一行日誌。`--close-worker` 的 exit code 與輸出不變（排程照樣回 0）。其他分頁不受影響 |
| 回報通道 | 包裝程式以分頁自己的 worker 權杖呼叫新 helper channel（建議 `terminal:report-api-cost`，worker 角色、目標只能是自己，比照 `terminal:report-hook`）；參數執行期驗證；不進 `PROXIED_CHANNELS` 以外的新路徑 |

## 任務

1. **包裝程式 `scripts/bat-p-worker.mjs`**（零依賴 helper）：接收 W1 組好的 claude 參數（credit 分支改成呼叫包裝程式，包裝程式再 spawn claude，`execFile` / `spawn` ＋陣列參數，不經 shell 字串拼接）；讀 stream-json：
   - init：檢查 `apiKeySource === 'ANTHROPIC_API_KEY'`，不符 → 結束 claude、原因 `key-source-mismatch`（沿用 `tools/api-prep/lib/common.mjs` 的做法）；回報 `final: false`。
   - 執行中：每個工具呼叫印一行易讀進度（工具名＋目標檔名或指令第一個字，截短），回合結束印 turns / 花費；不印 key、不重印大段輸出。
   - 結束：依 C-5 讀工單、分類原因、回報 `final: true`、需要時代送通知；最後一行印 `api-worker: <原因代號> (usd <n>, turns <n>, exit <n>)`。包裝程式自己的 exit code = claude 的 exit code（`key-source-mismatch` 時非 0）；不 `exit` shell。
   - node 解析沿用 BAT 在 PTY 裡跑 helper 的既有做法（看 hooks / BAT MCP 怎麼找 node，`BAT_HELPER_NODE` 等），Windows / pwsh / Git Bash 引號沿用 `resolveDispatchShell`。
2. **主行程**：`terminal:report-api-cost`（或同等）＋`PtyInstance` 存值＋`terminal:get-state` / `terminal:list`（若 list 回 state 物件則一致）帶 `apiCost`；`WorkerCloseScheduler` 依 C-6 ②；`authorizeHelperInvoke` 白名單；headless 與本機共用（headless 本來就拒絕 `--credit`，但 channel 註冊要一致、不報錯）。BAT MCP `bat_get_state` 原樣轉出新鍵（若 shim 有欄位白名單才要改）。
3. **CT Q-3 實測**（訂閱登入＋Haiku＋暫存 repo，≤ 8 次 `-p`）：
   - (a) `-p` 下 Worker 呼叫 AskUserQuestion 會怎樣（有 / 沒有 `--permission-prompts none`）；依結果決定 W1 的 `creditWorkerPrintArgs` 要不要加 `--permission-prompts none`（加了要更新 docs 與測試，並在回報區說明）。
   - (b) `CT_RUN_MODE=print` 是否傳到 `-p` 的 Bash 子程序（在暫存 repo 用一個 Bash 指令印出名稱是否存在，不印其他 env）。
   - (c) 隔離派工時包裝程式讀到 `$CT_HOME` 那份工單：以單元測試（假的 CT_HOME 與 worktree 兩份不同 status 的工單）證明。
4. **測試**（vitest 收得到的位置）：原因分類（以 T1164 r1～r5 形狀的假 stream-json）、C-5 ①② 讀哪份 / 哪些 status 才送（含 DONE 後最後一 turn 超預算 exit 1 → 不送）、`--source` 完整 ID、yolo `--submit`、`key-source-mismatch` 結束 claude、`apiCost` 生命週期（開始 false、結束 true、PTY 結束清掉、其他分頁沒有鍵）、C-6 ② close 延後與 30 分鐘上限／PTY 結束、權杖只能回報自己、沒帶 `--credit` 的派工逐字不變、日誌與回應不含假 key 任何 8 碼片段。
5. **文件**：`api-credit-mode.md` 新節「API 額度 Worker 包裝程式（PLAN-079 W2 / T1166）」（C-5 / C-6、原因代號表、apiCost、close 延後、Q-3 實測結果、已知限制）；`worker-tab-recycle.md` 補 C-6 ②；`helper-query-channels.md` 補 `apiCost` 與新 channel；CLAUDE.md 同節一行（等量精簡）。

## 驗證

- `npm run typecheck` = 0、`npm run typecheck:electron` = 0、`npx vite build`、`npm run test:unit` 全過（回報數字）、`npm run test:legacy`、`npm run verify:helpers`。
- `grep -rnE "sk-ant-[A-Za-z0-9_-]{20,}" src electron scripts docs` = 0。
- 實機不需要（W5 由使用者以真 key 驗收）。

## 不在本單

- W3：記帳本、Settings「自動判斷使用 API 額度」開關（預設停用）與預算設定、`bat_whoami.apiCreditWorker`、拒絕原因 `disabled`。
- CT 端任何修改、發版。

## 回報區

（Worker 填寫）

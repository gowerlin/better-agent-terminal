---
schema_version: 1
schema_kind: workorder
id: T1165
title: "PLAN-079 W1：helper 派工 --credit api（API 額度分頁跑 claude -p 的 ct-exec Worker）、拒絕 exit 14、CT_RUN_MODE=print；沒帶旗標的派工逐字不變"
type: implementation
status: DONE
repo: better-agent-terminal
priority: P2
sizing: M
isolation: worktree
created_at: "2026-12-21T09:15:04+0800"
started_at: "2026-12-21T09:17:14+0800"
updated_at: "2026-12-21T09:36:34+0800"
completed_at: "2026-12-21T09:36:34+0800"
session_ids:
  - "8924165d-c746-4eeb-8213-01afb2706137"
depends_on: []
related:
  - "PLAN-079（D1038）；研究 T1164（D1037）；PLAN-078 W1 / W2 / W4（T1148 / T1153 / T1155）；HANDOVER `_handover-2026-12-21-api-credit-worker.md`"
affects_files:
  - scripts/bat-terminal.mjs
  - scripts/__tests__/**
  - electron/terminal-command-handlers.ts
  - electron/remote/helper-capability.ts
  - electron/bat-mcp-launch.ts
  - electron/pty-manager.ts
  - electron/handlers/pty.ts
  - electron/main.ts
  - electron/remote/headless-entry.ts
  - electron/__tests__/**
  - src/lib/credit-mode.ts
  - src/lib/__tests__/**
  - src/stores/workspace-store.ts
  - src/App.tsx
  - docs/agent-guide/api-credit-mode.md
  - docs/agent-guide/worker-launch-confirmation.md
  - CLAUDE.md
  - _ct-workorders/T1165-api-credit-worker-dispatch.md
renew_count: 0
worker_question_timeout: 30
interaction:
  mode_hint: yolo
  interactive: false
  intervention_type: context-dependent
memory_overrides:
  - "🔴 預設零變化（PLAN-078 原則 1，本單只增補「明示 `--credit api` 的派工例外」）：沒帶 `--credit` 的派工，helper 請求、主行程命令、PTY env、stdout / stderr / exit code 逐字不變；既有 source guard（`bat-mcp-launch.test.ts`、`blocked-hooks-launch.test.ts`、`credit-mode-workspace-default.test.ts` 等）全部保留，只能增加不能放寬。工作區預設 API（W4）仍不影響任何派工。"
  - "🔴 key 規則沿用 PLAN-078（`docs/agent-guide/api-credit-mode.md` 原則 2）：key 只由主行程在 spawn 前經既有 `creditEnv` 取得、只進該分頁 env；不進命令列、日誌、IPC 回傳、helper 回應、存檔。拒絕一律不建分頁、不退回訂閱。"
  - "🔴 Worker 沒有真 key：不讀 `%LOCALAPPDATA%/bat-plan078/`、不以任何 key 呼叫 API、不在本機執行帶 key 的 claude；測試用假 key 在執行時組字串（`grep -E \"sk-ant-[A-Za-z0-9_-]{20,}\"` 原始碼與測試要是 0）。不碰使用者正在用的 BAT（不啟動、不結束、不讀寫它的 userData、不讀印 `BAT_REMOTE_TOKEN`）。"
  - "🔴 CLAUDE.md 上限：目前約 99,984 字元（目標 ≤ 100k，T1151），新增內容要在同一節或鄰近節等量精簡，收單時回報字元數；細節寫進 `docs/agent-guide/api-credit-mode.md`。"
  - "🔴 不在本單：W2 包裝程式（結束後檢查工單、代為通知）、W3 記帳 / Settings / `bat_whoami.apiCreditWorker`、任何 CT 檔。本單的 `--credit api` 分頁直接跑 `claude -p …`（W2 再換成包裝程式），所以本單**不**在 `bat_whoami` 或任何地方宣告支援。"
  - "🔴 yolo：問題依 ct-exec § Questions For Tower 問塔台，不問使用者。不 push、不發版。Git：`git add` 明確路徑，不用 `-A` / `.`；禁止 `git stash` / `git reset` / `git checkout -- <path>` / `git restore`。"
---

# T1165 — PLAN-079 W1：helper 派工 `--credit api`

## 元資料

- **工單編號**：T1165
- **類型**：implementation
- **狀態**：DONE
- **優先級**：P2
- **對應**：PLAN-079 W1（D1038）
- **建立時間**：2026-12-21 09:15 (UTC+8)

## 背景

T1164（D1037）：BAT 派的 Worker 是互動式 claude，不在訂閱附送 API 額度範圍；`claude -p "/ct-exec T####"` 能跑完工單，而 helper 派工本來就是先 spawn shell 再打命令（`electron/terminal-command-handlers.ts:795-821`），`--mcp-config=` / `--settings=` / `--name=` 在 `-p` 都有效、SessionStart hook 會觸發（`--wait-started` 照常）。helper 派工目前完全不能帶 `creditMode`（`:795-808`）。本單讓 CT 塔台能明示派一個「API 額度 Worker」。請先讀 T1164 回報區 Q2 / Q3 / Q6。

## 介面契約（草案；已以 HANDOVER 送 CT 確認，CT 要改時塔台會以執行中補充通知）

| # | 項目 | 內容 |
|---|---|---|
| K-1 | helper 參數 | `bat-terminal.mjs … --skill ct-exec --workorder <ID> --credit api [--max-budget-usd <n>] [--model <id>]`。`--credit` 只接受 `api`（其他值 → exit 1 用法錯誤）；`--max-budget-usd` / `--model` 只在有 `--credit api` 時可用（否則 exit 1）。`--max-budget-usd`：數字 0.01～100，省略 = 5；`--model`：沿用 `codexModelLaunchArg` 同樣的 id 檢查規則（`/^[A-Za-z0-9][A-Za-z0-9._:-]*$/`、≤ 128），省略 = 沿用工作區 claude 設定。可與 `--isolation worktree`、`--wait-started`、`--mode`、`--no-interactive` 並用 |
| K-2 | 拒絕 | exit **14**，stderr 一行 `credit: CREDIT_UNAVAILABLE <reason>`，reason ∈ `no-key`（沒有可用 key）、`auth-token`（會傳下非空 `ANTHROPIC_AUTH_TOKEN`）、`remote`（非本機：遠端 profile、headless bat-server）、`not-claude`（`--agent` 解析成 claude-cli 以外）、`not-ct-exec`（`--skill` 不是 `ct-exec`、或 raw command 模式）。拒絕時**不建分頁、不建 worktree**（或建了就照既有失敗路徑清掉——以不留東西為準）、不退回訂閱 |
| K-3 | 權限 | 只有已宣告的塔台（tower 權杖）可帶 `--credit`；worker 權杖、`terminal:create-with-command` 一律拒絕。`authorizeHelperInvoke` 的參數白名單加上這三個欄位，只給 tower |
| K-4 | 分頁 | `creditMode: 'api'` 的 Worker 分頁（沿用 PLAN-078 W2 的 env 注入、`creditSpawnRefusal`、「API」徽章與 ` · API` 標題後綴；Worker 標題規則照舊，只多後綴）；`customEnv` 多 `CT_RUN_MODE=print`（主行程加，呼叫者送來的 `CT_RUN_MODE` 丟掉）；`CT_MODE` / `CT_INTERACTIVE` / `BAT_TOWER_TERMINAL_ID` 照舊 |
| K-5 | 命令 | 既有 claude 派工命令（`createAgentPromptCommandBuilder`：`--mcp-config=` / `--settings=` / `--name=` / 工作區 claude-cli 自訂參數）＋ `-p --output-format stream-json --verbose --max-budget-usd <n> [--model <id>]`，prompt 照舊 `/ct-exec <ID>` 放最後。🔴 `-p` 等旗標不得放進 `agentCustomArgs` 或任何共用設定；只在 K-1 旗標存在時由 builder 加。分頁裡 `-p` 結束後回到 shell 提示字元（命令不接 `; exit`），PTY 不結束 |
| K-6 | stdout | 成功時既有輸出不變，`agent:` 行之後多一行 `  credit: api (max-budget-usd <n>[, model <id>])`；沒帶旗標時沒有這行 |
| K-7 | 不宣告 | 本單不在 `bat_whoami` / MCP / `--set-role` 輸出任何支援訊號（W3 才加 `apiCreditWorker`）|

## 任務

1. `scripts/bat-terminal.mjs`：K-1 參數解析與檢查、usage / help 文字、K-2 exit 14 與 stderr、K-6 stdout 行；`bat-scripts.log` 只記 `credit=api`、預算數字、model id、拒絕原因（不記 key）。
2. 主行程：`terminal:create-agent-command`（helper）帶 `creditMode: 'api'` 時走 K-2 / K-3 / K-4 / K-5；拒絕判斷沿用 `creditModeRefusalOf` / `creditSpawnRefusal` 與 W2 的原因代碼，對應到 K-2 的 reason；headless（沒有 `creditModeLocal`）一律 `remote`。
3. 命令組裝：在 `createAgentPromptCommandBuilder`（或它的唯一呼叫點）加只在 `creditMode === 'api'` 時生效的 `-p` 參數；Windows / pwsh / Git Bash 引號沿用 `resolveDispatchShell` 的結果。
4. 測試（vitest 收得到的位置）：沒帶旗標時 helper 請求與命令 / env 逐字不變（以既有 fixture 比對）；帶旗標時命令有 K-5 的參數且 key 只在 env；K-2 五種拒絕都不建分頁、exit 14、stderr 文字；K-3 worker 權杖與 create-with-command 拒絕；K-1 參數檢查；K-6 輸出；worktree 並用；`--wait-started` 並用時照常（以 fake SessionStart）；source guard：`-p` 只在 credit 分支出現、`agentCustomArgs` 不含它、工作區預設 API 不影響派工（W4 guard 保留）；🔴 所有日誌、helper 回應、`PtyInstance` 不含假 key 任何 8 碼片段。
5. 文件：`docs/agent-guide/api-credit-mode.md` 新節「API 額度 Worker 派工（PLAN-079 W1）」：契約 K-1～K-7、原則 1 例外的範圍、拒絕表、已知限制（W2 前 `-p` 結束碼不代表完成、沒有代為通知）；`worker-launch-confirmation.md` 補一句 `-p` Worker 的 SessionStart 照常；CLAUDE.md「API 額度模式（PLAN-078）」節加一行（並等量精簡）。

## 驗證

- `npm run typecheck` = 0、`npm run typecheck:electron` = 0、`npx vite build` 成功、`npm run test:unit` 全過（回報通過數）、`npm run test:legacy` 照常。
- `grep -rnE "sk-ant-[A-Za-z0-9_-]{20,}" src electron scripts docs` = 0。
- 不需要實機；若想實機看 `-p` 分頁畫面，只能用**隔離 BAT 實例**（自己的 userData、`BAT_E2E` 慣例）且不帶真 key（預期拒絕 `no-key`），不得動使用者正在用的 BAT。

## 不在本單

- W2 包裝程式、W3 記帳與 `bat_whoami`、CT 端任何修改、發版。

## 回報區

### 結果摘要

DONE。塔台可以用 `bat-terminal.mjs … --skill ct-exec --workorder <ID> --credit api [--max-budget-usd <n>] [--model <id>]` 派 API 額度 Worker：BAT 開 `creditMode: 'api'` 的 Worker 分頁（沿用 W2 的 env 注入），claude 命令多 `-p --output-format stream-json --verbose --max-budget-usd <n> [--model <id>]`，`customEnv` 多 `CT_RUN_MODE=print`。拒絕時 exit 14、stderr `credit: CREDIT_UNAVAILABLE <reason>`（`no-key` / `auth-token` / `remote` / `not-claude` / `not-ct-exec`），不建分頁也不建 worktree、不退回訂閱。🔴 沒帶 `--credit` 的派工：helper 請求、主行程命令、`PtyManager.create` 的參數（仍只有一個）、PTY env、stdout / stderr / exit code 都不變（測試比對）。K-7：沒有在 `bat_whoami` / MCP / `--set-role` 宣告支援（source guard）。

### 契約 K-1～K-7 的實作對照

| # | 實作 |
|---|---|
| K-1 | helper `--credit`（去空白、不分大小寫，只收 `api`）、`--max-budget-usd`（0.01～100）、`--model`（`/^[A-Za-z0-9][A-Za-z0-9._:-]*$/`、≤ 128）；後兩者沒有 `--credit` → exit 1。helper 沒給預算時不送，主行程補 5。主行程再以 `parseCreditWorkerRequest`（`src/lib/credit-mode.ts`）檢查一次，不合法回 `INVALID_ARGS`（helper exit 1）|
| K-2 | exit 14＋stderr 一行。`not-ct-exec` 由 helper 先擋（不連線；含 raw `<command>`、`--prompt`、`ct-done`），主行程也擋；`remote` 在組命令前；`not-claude` 在 builder 組 BAT MCP / hooks 參數之前；`no-key` / `auth-token` 在 Recovery hold 之後、worktree 之前取 key 時判斷（W2 的 `resolveCreditEnv` / `creditSpawnRefusal`），`PtyManager.create` 的 W2 守門丟出時也對應成這兩個 reason |
| K-3 | `authorizeHelperInvoke`：三個欄位只在 tower 的 `terminal:create-agent-command` 放行（值不合 → `invalid-credit`；raw command 或非 tower → `credit-not-allowed`）；handler 另拒 `ctx.helper.role !== 'tower'`（`FORBIDDEN`）；`terminal:create-with-command` 帶任一欄位或 `creditMode` → `CREDIT_UNAVAILABLE not-ct-exec` |
| K-4 | `ptyManager.create({ …, creditMode: 'api' }, credit)`；`creditWorkerCustomEnv` 丟掉呼叫者的 `CT_RUN_MODE`、加 `print`；`terminal:created-externally` 帶 `creditMode: 'api'`，renderer `addExternalTerminal` 存旗標、標題＝Worker 標題＋` · API`（auto title），「API」徽章沿用 W2（看旗標）|
| K-5 | builder 只在 `opts.creditWorker` 存在時加 `creditWorkerPrintArgs`（自訂參數之後、prompt 之前）；不接 `; exit` |
| K-6 | `agent:` 行之後印 `  credit: api (max-budget-usd <n>[, model <id>])`，值取自 BAT 回報的 `credit` |
| K-7 | 無宣告（source guard 檢查 `terminal-query-handlers.ts`、`bat-mcp.mjs`、`terminal-role.ts`、`bat-terminal.mjs` 不含 `apiCreditWorker`）|

### 修改的檔案

- `src/lib/credit-mode.ts`：K-1～K-6 的常數與純函式（`CREDIT_UNAVAILABLE`、`CREDIT_UNAVAILABLE_EXIT`、`parseCreditWorkerRequest`、`creditWorkerRefusal`、`creditWorkerReasonOf`、`creditWorkerPrintArgs`、`creditWorkerStdoutLine`、`creditWorkerCustomEnv`）
- `electron/terminal-command-handlers.ts`：create-agent-command 的 credit 分支、`createWithCommand` 取 key / `CT_RUN_MODE` / `creditMode` / 回報 / 事件、create-with-command 拒絕、builder 的 `creditWorker` / `creditRefusal`
- `electron/pty-manager.ts`：`holdsApiCreditKey()`（有沒有 `deps.creditEnv`）
- `electron/remote/helper-capability.ts`：`authorizeHelperInvoke` 的三個欄位
- `scripts/bat-terminal.mjs`：參數、help、exit 14、K-6 行、bat-scripts.log 欄位、credit 派工的 invoke 逾時 10 s
- `src/stores/workspace-store.ts`：`addExternalTerminal` 的旗標與標題後綴
- 測試：`electron/__tests__/api-credit-worker-dispatch.test.ts`（27 項）、`scripts/__tests__/bat-terminal-credit.test.mjs`（8 項）、`src/lib/__tests__/credit-worker-tab.test.ts`（3 項）
- 文件：`docs/agent-guide/api-credit-mode.md` 新節「API 額度 Worker 派工（PLAN-079 W1 / T1165）」（契約、原則 1 例外範圍、拒絕表、必守規則、唯一實作、日誌、已知限制、驗證）＋原則 1 補一句＋〈T1165 改寫前的原文〉；`docs/agent-guide/worker-launch-confirmation.md` 補一句；`CLAUDE.md`「API 額度模式（PLAN-078）」節加一行

### 驗證結果

在 `validated_sha` 上執行（PASS）：

- `npm run typecheck` = 0、`npm run typecheck:electron` = 0
- `npx vite build`：成功（exit 0）
- `npm run test:unit`：687 檔通過、2 檔略過；12,111 項通過、44 項略過（實作前的基線：686 檔、12,103 項通過，全過）
- `npm run test:legacy`：33 檔、472 項全過
- `grep -rnE "sk-ant-[A-Za-z0-9_-]{20,}" src electron scripts docs` = 0
- 測試涵蓋工單第 4 點每一項：沒旗標時 helper 請求與 stdout、主行程 `create` 參數 / env / 回報 / 事件逐字不變；帶旗標時命令有 K-5 參數、key 只在 `create` 第二參數（真 PtyManager＋mock node-pty：只在 spawn env）；K-2 五種拒絕不建分頁、不建 worktree、exit 14 與 stderr；K-3；K-1 參數檢查；K-6；與 worktree、`--wait-started`（fake SessionStart）並用；source guard（`-p` 只在 credit 分支、`agentCustomArgs` / 設定不含、W4 guard 保留、K-7）；日誌、helper 回應、事件、bat-scripts、`PtyInstance`、輸入的命令不含假 key 任何 8 碼片段
- 沒有實機驗證（工單說不需要；沒有啟動任何 BAT 實例，也沒有碰使用者的 BAT）

### worktree 與 SHA

- `branch`：`ct/T1165`
- `base_sha`：`1d5fe3312fa53e93e51856b6ea0fcfd708a44049`
- `validated_sha`：`defe2bba38cae3e8daa7a5fc449fabb24c86a83a`
- `head_sha`：`defe2bba38cae3e8daa7a5fc449fabb24c86a83a`
- 先在未 commit 的工作樹上跑過一次全部驗證，commit 後在 HEAD 上重跑全部驗證（上列數字是 HEAD 的結果），兩者相同。`git status --porcelain` 為空。
- 依賴：worktree 沒有 `node_modules`，照 CLAUDE.md 以 `npm ci` 安裝（exit 0，npm 12 只列出預期的 install scripts 警告）。

### Commit

- 產品：`defe2bba` feat(api-credit): helper dispatch --credit api runs a claude -p API credit Worker (PLAN-079 W1, T1165)（`ct/T1165`）
- 工單：開工 `218e2582`（主 checkout）；收尾 commit 見本檔歷史
- 未 push

### 偏離與判斷（請塔台確認）

1. **「已宣告的塔台」的判準**：依 K-3 括號「（tower 權杖）」實作成 tower 權杖（`ctx.helper.role === 'tower'`），**沒有**另外要求這個分頁做過 `--set-role tower`。要更嚴（必須已宣告）時改一行。
2. **`remote` 的判斷不經新的 handler dep**：`electron/handlers/terminal.ts` 不在 `affects_files`，所以改成 `PtyManager.holdsApiCreditKey()`（有沒有 `deps.creditEnv`；只有 Electron main 的 PtyManager 有，headless 沒有）。因此 `electron/main.ts`、`electron/remote/headless-entry.ts`、`electron/handlers/pty.ts`、`electron/bat-mcp-launch.ts`、`src/App.tsx` 都不用改（`App.tsx` 原樣把事件交給 `addExternalTerminal`，preload 也原樣轉送整個物件）。
3. **`claude-cli-worktree` 視為 `not-claude`**（K-2 寫「claude-cli 以外」）。
4. **`--credit` 的值**：helper 去空白、不分大小寫（比照 `--isolation`）；送給 BAT 的一律是 `api`，主行程只收完全等於 `api`。
5. **不合法值與非 tower 的主行程回應**：K-2 只定義 CREDIT_UNAVAILABLE；不合法值回 `INVALID_ARGS`、非 tower 回 `FORBIDDEN`，helper 都走既有的結構化拒絕路徑 exit 1（K-1「exit 1 用法錯誤」）。實際上 helper 先擋掉，tower 權杖也由 `authorizeHelperInvoke` 先擋。
6. **`terminal:create-with-command` 的新拒絕**：payload 帶 `credit` / `maxBudgetUsd` / `model` / `creditMode` 時回 `not-ct-exec`。目前沒有任何呼叫者送這些欄位（面板派工的型別是 `creditMode?: never`），沒帶的呼叫行為不變。
7. **credit 派工的 helper invoke 逾時 10 s**（原本 3 s；isolation 仍 40 s）：取 key（safeStorage 解密）可能接在 2 s 的 Recovery hold 之後。沒帶 `--credit` 的逾時不變。
8. **CLAUDE.md**：99,984 → 99,975 字元。為了放進新的一行，精簡同節的非 🔴 文字（用途、W2 / W3 / W4 / W5 開頭、唯一實作行的「userData lazy」），🔴 句不變；改寫前原文逐字記在 `api-credit-mode.md`〈T1165 改寫前的原文〉。

### 已知限制（也寫進 docs）

- W2 包裝程式之前：`-p` 的結束碼不代表工單完成；BAT 不代為通知（T1164 r2～r5）。
- 分頁輸出與縮圖是 stream-json 原文。
- `--max-budget-usd` 會超出約一個 turn；`total_cost_usd` 是本機估算。
- `-p` 不停下等人：⚠️ blocked 幾乎不出現；不能在同一分頁 Renew。

### 後續（給塔台）

- W2：包裝程式（結束檢查、代為通知、易讀輸出、`apiKeySource` 檢查）。換成包裝程式時，`creditWorkerPrintArgs` 與 builder 的 credit 分支是唯一要改的地方。
- W3：記帳、Settings、`bat_whoami.apiCreditWorker`；在那之前 CT 不應派 `--credit api`（K-7）。
- 若塔台要把第 1 點改成「必須已 `--set-role tower`」，可在 W2 一起做。

### 互動紀錄

（無：yolo，未向塔台提問；執行期間沒有塔台補充。）

### 遭遇問題

- 無阻塞。自己寫的測試期望文字有一處和既有 helper 輸出不一致（`--agent default` 的說明文字），已改測試。

### 完成狀態

- **狀態**：DONE
- **落地檢查**：PASS（C-0：`repo` = `better-agent-terminal`，`basename "$CT_HOME"` = `better-agent-terminal`；C-1：工單在 `$CT_HOME/_ct-workorders/` 下；C-3：`affects_files` 都存在；C-2：工單無 `branch` 欄位）。`CT_HOME` = 主 checkout，`CT_WORKTREE_BRANCH` = `ct/T1165`；`BAT_WORKSPACE_ID` = `cc0afc4a-57e9-4f41-b2ed-a2d8bac9e36b`（只記錄）
- **session_id**：8924165d-c746-4eeb-8213-01afb2706137

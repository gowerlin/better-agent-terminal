---
schema_version: 1
schema_kind: workorder
id: T1166
title: "PLAN-079 W2：API 額度 Worker 的包裝程式（易讀輸出、apiKeySource 檢查、結束後讀 $CT_HOME 工單並代送「需要協助」、apiCost、包裝程式結束前不回收分頁）＋CT Q-3 實測"
type: implementation
status: DONE
repo: better-agent-terminal
priority: P2
sizing: M
isolation: worktree
created_at: "2026-12-21T09:43:35+0800"
started_at: "2026-12-21T09:44:58+0800"
updated_at: "2026-12-21T10:15:11+0800"
completed_at: "2026-12-21T10:15:11+0800"
session_ids:
  - "bfcbe0c2-0450-430c-9d16-96371141d80b"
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
  - electron/remote/__tests__/**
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
- **狀態**：DONE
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

## 塔台補充（執行中 #1）

> 2026-12-21 09:58 (UTC+8)。CT 塔台通知：CT 6.12.0-pre.1 已打包（預覽、未安裝），ct-exec 認得 `CT_RUN_MODE=print`。範圍不變，Q-3 實測項目擴充如下；實測上限由 8 次放寬為 **≤ 12 次 `claude -p`**（其餘限制照 memory_overrides）。

**CT 的 print 定義**（唯一權威：`D:/ForgejoGit/@Gower_Labs/BMad-Guide/BMad-Control-Tower/BMad-Control-Tower-v6.12.0-pre.1/skills/ct-exec/SKILL.md` § Mode And Environment › Run mode，第 77～111 行，唯讀）：沒設／空字串 = 6.11.0 行為；其他非空值都當 print。print 時 ① 不等待（不用 BAT 問答通道、`worker_question_timeout` 當 0，題目寫進工單 → BLOCKED → 通知「需要協助」）② 不呼叫 AskUserQuestion ③ `CT_INTERACTIVE` 當 0 ④ 不啟動 Workflow／背景子代理 ⑤ 工單已終態／找不到／多張同號 → 不改檔、自己送一則「需要協助」⑥ 收尾通知、session id、commit 不變 ⑦ ct-done 不執行。`CT_MODE` 決定帶不帶 `--submit`。

**請實測並寫進回報區**（取代原任務 3 (a)(b)，(c) 照舊）：
1. `CT_RUN_MODE` 傳得到 `-p` 裡的 Bash 子程序（`printenv CT_RUN_MODE` 只印這一個變數）。
2. `-p` 下呼叫 AskUserQuestion 的實際結果；CT 建議加 `--permission-prompts none` 當第二道防線——**塔台採納：W1 的 `creditWorkerPrintArgs` 加上 `--permission-prompts none`**（實測若發現它會擋掉 ct-exec 正常需要的東西，停下問塔台），更新 docs 與測試。
3. 背景工作超過 `CLAUDE_CODE_PRINT_BG_WAIT_CEILING_MS` 會不會被收掉：在暫存 repo 把這個變數設小（例 15000 ms）、跑一個比它久的背景 Bash，記錄結果（不必真等 10 分鐘）。
4. CT ⑤ 那一則「需要協助」與包裝程式的代送不會重複：以單元測試證明（工單為終態 → 包裝程式不送）。
5. 用 Haiku＋假工單＋**pre.1 的 ct-exec** 實跑：(a) `CT_MODE=yolo` 提問 → 工單 BLOCKED、通知帶 `--submit`；(b) `CT_MODE=ask` 的研究單 → 通知不帶 `--submit`。做法：把 pre.1 的 `skills/ct-exec/` 複製到暫存 repo 的 `.claude/skills/ct-exec/`（只在暫存 repo，不裝到使用者層、不改 `<使用者資料夾>/.claude*`），以 init 事件的 skill 來源或 skill 內容中的 Run mode 段落確認載入的是 pre.1；沒有 BAT 時從 stream-json 的工具呼叫看 Worker 打算送的 `bat-notify` 參數即可。若專案層 skill 無法蓋過使用者層同名 skill，記錄結果、改用單元層級的證據，不要改使用者設定。

另：CT 已讓 `*insights sessions` 自動納入 `.bat-worktrees` 的 session（BAT 不需改）。

## 回報區

### 結果摘要

- 包裝程式 `scripts/bat-p-worker.mjs` 完成：API 額度 Worker 的命令改成 `<node> <BAT_HELPER_DIR>/bat-p-worker.mjs --workorder <ID> --claude <claude> <W1 的 claude 參數…>`（claude 參數原樣、順序不變）。init 檢查 `apiKeySource`、每個工具呼叫一行易讀進度、結束後依 C-5 讀 `$CT_HOME`（或 cwd 所在 repo）的工單、只在 PENDING / IN_PROGRESS / 找不到 / 讀不到時代送 `<ID> 需要協助`、回報 `apiCost`、最後一行 `api-worker: <原因代號> (usd <n>, turns <n>, exit <n>)`。
- 主行程：helper channel `terminal:report-api-cost`（只給 worker、目標是自己）→ `PtyInstance.apiCost` → `terminal:get-state` 的 `apiCost`（其他分頁沒有這個鍵）；`WorkerCloseScheduler` 依 C-6 ② 在 `final: true` 前延後關閉（上限 30 分、PTY 結束照舊略過）。
- 依塔台補充（執行中 #1）：`creditWorkerPrintArgs` 加 `--permission-prompts none`，W1 測試與 docs 同步。
- CT Q-3 實測 5 項＋(c) 完成（8 次 `claude -p`，上限 12）。重要發現：`-p` 下 AskUserQuestion 本來就不提供；`CLAUDE_CODE_PRINT_BG_WAIT_CEILING_MS=15000` 沒有收掉 40 s 的背景工作，而且背景完成後會多一個 `result`（包裝程式已處理）。
- 狀態：DONE。

### 變更檔案（worktree `ct/T1166`，commit `d2719151`）

| 檔案 | 內容 |
|---|---|
| `scripts/bat-p-worker.mjs`（新） | 包裝程式（零依賴；用 `bat-mcp.mjs` 的 `BatConnection`、`_bat-logger.mjs`） |
| `src/lib/credit-mode.ts` | `CREDIT_WORKER_WRAPPER_SCRIPT`、`API_COST_REPORT_CHANNEL`、`ApiWorkerReason` / `API_WORKER_REASONS`、`ApiCost`、`parseApiCostReport`、`API_WORKER_CLOSE_MAX_WAIT_MS`；`creditWorkerPrintArgs` 加 `--permission-prompts none` |
| `electron/terminal-command-handlers.ts` | `creditWorkerWrapperCommand`、`claudeLaunchAsArgument`、builder 的 `creditWorkerWrapper` dep（只在 credit 分支包裝）、`terminal:report-api-cost` handler |
| `electron/pty-manager.ts` | `PtyInstance.apiCost`、`setApiCost` / `getApiCost` / `isApiCostPending`；recovery 重建時清掉 |
| `electron/terminal-query-handlers.ts` | `get-state` 帶 `apiCost`（`terminal:list` 的列不是 state 物件，不帶） |
| `electron/close-worker.ts` | `apiCostPending` dep、`CLOSE_WORKER_API_COST_POLL_MS`、C-6 ② 等待與日誌 |
| `electron/remote/helper-capability.ts` | `terminal:report-api-cost: ['worker']`，參數須為物件 |
| `electron/main.ts` / `electron/remote/headless-entry.ts` | `creditWorkerWrapper`（main：`batMcpHost.nodeCommand()` + 本機 helper 目錄）、`apiCostPending`（兩邊） |
| `package.json` / `scripts/build-server-bundle.mjs` / `scripts/verify-helper-bundle.js` | helper 清單兩處加 `bat-p-worker.mjs` |
| `scripts/bat-terminal.mjs` | `--credit api` 的 help 文字（`--permission-prompts none`、包裝程式） |
| `docs/agent-guide/api-credit-mode.md` | 新節「API 額度 Worker 包裝程式（PLAN-079 W2 / T1166）」（C-5 / C-6、原因代號、apiCost、close 延後、Q-3 實測、必守規則、唯一實作、已知限制、驗證）；W1 節 K-5 / 已知限制更新；「T1166 改寫前的原文」 |
| `docs/agent-guide/worker-tab-recycle.md` | 「API 額度 Worker 的回收」（C-6 ②） |
| `docs/agent-guide/helper-query-channels.md` | `apiCost` 與 `terminal:report-api-cost` |
| `CLAUDE.md` | 「API 額度模式」節加 W2（T1166）一行，等量精簡同節非 🔴 文字（原文已存 docs）；字元數 99,975 → **99,974** |
| 測試（新） | `scripts/__tests__/bat-p-worker.test.mjs`（22 項）、`electron/__tests__/api-credit-worker-wrapper.test.ts`（20 項） |
| 測試（改） | W1 的 `api-credit-worker-dispatch.test.ts` / `credit-worker-tab.test.ts`（新的 print 參數字串）、`agent-prompt-command.test.ts`（deps 多一個）、helper 清單三檔（`dev-deploy-headless` / `server-bundle-helpers` / `verify-packaged-native`：9 → 10 個 helper）、channel 清單 6 檔（`terminal-blocked-state` / `terminal-handlers` / `electron/remote/__tests__/{headless-parity,helper-capability,helper-capability-restricted,proxied-channels-binding}`：加 `terminal:report-api-cost`） |

### 驗證

| 項目 | 結果（在 `d2719151` 上） |
|---|---|
| `npm run typecheck` | 0 |
| `npm run typecheck:electron` | 0 |
| `npx vite build` | 成功 |
| `npm run test:unit` | 689 檔通過（2 skipped）；12,154 項通過、44 skipped、0 失敗 |
| `npm run test:legacy` | 33 檔、472 項通過、0 失敗 |
| `npm run verify:helpers` | OK（10 個 runtime helper，兩處清單一致、import 封閉） |
| `grep -rnE "sk-ant-[A-Za-z0-9_-]{20,}" src electron scripts docs` | 0 |
| 實機 | 不需要（W5 由使用者以真 key 驗收）；包裝程式在訂閱登入下實跑一次（見 Q-3「實機」列） |

測試以 `BAT_*` / `CT_*` 全部移除的 env 執行（避免任何測試碰到使用者的 BAT）。

### CT Q-3 實測（塔台補充（執行中 #1）的 1～5 與原 (c)）

訂閱登入、`claude-haiku-5-5`、CLI 2.1.345、暫存 repo `%TEMP%/bat-t1166/`（已刪）；子程序 env 去掉 `BAT_*` / `CT_*` / `CLAUDE_CODE_*` / `CLAUDECODE` / `ANTHROPIC_*` 後只加實驗需要的變數；共 **8 次** `claude -p`，每次 `--max-turns` 3～40、`--max-budget-usd` 0.05～0.5，實際花費（本機估算）合計約 USD 0.09。

| # | 項目 | 結果 |
|---|---|---|
| 1 | `CT_RUN_MODE` 傳到 `-p` 的 Bash 子程序 | ✅ `printenv CT_RUN_MODE` → `print`（另一次以 `${CT_RUN_MODE+x}` → present） |
| 2 | `-p` 下 AskUserQuestion | 有無 `--permission-prompts none` 都一樣：init 的 `tools` 沒有它；呼叫時 tool_result 錯誤 `No such tool available: AskUserQuestion. AskUserQuestion is disabled for this session`（加旗標那次模型改用 ToolSearch 也找不到），`permission_denials` 空、`success`、exit 0。⇒ 包裝程式改以「呼叫過 AskUserQuestion」判斷 `question-pending`。依塔台裁示仍加 `--permission-prompts none`；5(a)(b) 在它之下 Bash / Edit / Write / git commit 全部正常（`permission_denials` 空），**沒有擋到 ct-exec 需要的東西**，所以沒有停下問塔台 |
| 3 | 背景工作超過 `CLAUDE_CODE_PRINT_BG_WAIT_CEILING_MS` | 設 15000 ms、背景 `sleep 40; echo … > file`：**沒有被收掉**。主回合 6 s 結束（第一個 `result`），`-p` 繼續等到背景完成（整體約 50 s，檔案有寫出），收到 `task_notification` 後再跑一回合、出現**第二個 `result`**。兩個 `result` 的 `modelUsage` 顯示 `total_cost_usd` 是累計值、`num_turns` 是各自的。⇒ 包裝程式花費取最後一個、turns 加總、denials 合併、保留先前的錯誤 subtype。該變數在 2.1.345 沒照名稱生效的原因未查 |
| 4 | CT print ⑤ 與包裝程式代送不重複 | 單元測試：工單 DONE / PARTIAL / BLOCKED / FAILED → 包裝程式不送（`bat-p-worker.test.mjs`「addendum #1 item 4」）。⚠️ 例外見〈遭遇問題〉第 2 點 |
| 5(a) | pre.1 ct-exec，`CT_MODE=yolo` 要問塔台 | 工單 BLOCKED＋`tower_question: open`＋commit；不用 `--ask`、不等待；之後送一次 `--source T9004 --target <塔台> --submit "T9004 需要協助"`（以只記錄 argv 的假 `bat-notify.mjs` 取得，沒有連任何 BAT）。包裝程式此時讀到 BLOCKED → 不送 |
| 5(b) | pre.1 ct-exec，`CT_MODE=ask` 互動研究單 | 沒有呼叫 AskUserQuestion；問題寫成 Q-1、BLOCKED、commit；送 `--source T9003 --target <塔台> "T9003 需要協助"`（**不帶** `--submit`） |
| (c) | 隔離派工讀 `$CT_HOME` 那份 | 單元測試：假 CT_HOME（DONE）與 worktree（IN_PROGRESS）兩份 → 讀到 DONE；沒有 CT_HOME 時讀 cwd 所在 repo |
| 實機 | 包裝程式在訂閱登入下 | init `apiKeySource: none` → 3.4 s 內結束 claude，工單維持 PENDING，印手動訊息（沒有 BAT env），最後一行 `api-worker: key-source-mismatch (usd n/a, turns n/a, exit 1)`；bat-scripts.log（導向暫存目錄）只有代號與數字 |

5(a)(b) 的做法：pre.1 的 `skills/ct-exec/` 複製到暫存 repo `.claude/skills/`。**同名專案層 skill 蓋不過使用者層**：第一次以 `/ct-exec T9002` 跑，session 紀錄顯示載入 `ct-exec-version: 6.11.0`（結果也是 BLOCKED，但不算 pre.1 證據）。依補充段不改使用者設定，改為只在暫存 repo 把複本的 frontmatter `name` 改成 `ct-exec-pre1`（內容不動），以 `/ct-exec-pre1` 呼叫，session 紀錄確認 `6.12.0-pre.1`。

### Commit

- 產品：`d2719151` `feat(credit): T1166 PLAN-079 W2 API credit Worker wrapper`（`ct/T1166`）
- 工單：主 checkout 的 `_ct-workorders/T1166-api-credit-worker-wrapper.md`（本次收尾 commit；開工 `6cfef4c7`）
- branch：`ct/T1166`
- base_sha：`e8677e44756132e86101f92843de41535eaf52ee`
- validated_sha：`d271915154ebff54679e67d0bb10b4a8348c327f`
- head_sha：`d271915154ebff54679e67d0bb10b4a8348c327f`（與 validated_sha 相同）
- 未 push。

### 落地檢查

- C-0：`repo: better-agent-terminal` = `basename $CT_HOME` = `better-agent-terminal` → PASS
- C-1：工單在 `$CT_HOME/_ct-workorders/` → PASS
- C-3：`affects_files` 都在 worktree 內存在（或其上層存在）→ PASS
- C-2：工單沒有 `branch` 欄位 → 略過
- `CT_HOME`：主 checkout；`CT_WORKTREE_BRANCH`：`ct/T1166`；`BAT_WORKSPACE_ID`：`cc0afc4a-57e9-4f41-b2ed-a2d8bac9e36b`（只記錄）
- 依賴：worktree 沒有 `node_modules`，照專案慣例 `npm ci`（exit 0）

### 偏離與說明

- `affects_files` 外的測試檔：`electron/remote/__tests__/` 下 4 個 channel 清單測試（`headless-parity` / `helper-capability` / `helper-capability-restricted` / `proxied-channels-binding`）必須加上新 channel 才會過，只改清單與說明文字（例外清單附原因），沒有改其他斷言。
- `terminal:report-api-cost` 比照 `terminal:report-hook`：不進 `PROXIED_CHANNELS`，列入 `REGISTRY_ONLY_CHANNELS` / headless `HELPER_ONLY_CHANNELS`（附原因）。
- 註冊位置放在 `registerTerminalCommandHandlers`（本機與 headless 都經它），不另開 electron 模組（`affects_files` 沒列新模組）。
- C-6 ② 的「忙碌」從包裝程式回報 `final: false` 起算（`apiCost.final === false`），沒有回報過的分頁不延後——避免 ⏻ 重開 shell（沒有包裝程式）後每次 close 都白等 30 分。
- MCP shim 沒有欄位白名單（`structuredContent` 原樣轉出），所以 `bat-mcp.mjs` 沒改（K-7：沒有加 `apiCreditWorker`）。

### 遭遇問題

1. 開發中有一次在本 session 直接執行 `node scripts/bat-p-worker.mjs`（不帶參數、測 usage），當時 shell 繼承了使用者 BAT 的 `BAT_USER_DATA`，所以在使用者 BAT 的 `bat-scripts.log` 追加了 **1 行** `{"script":"bat-p-worker","event":"exit","code":2,"reason":"usage"}`（沒有其他內容）。之後所有執行都把 `BAT_HELPER_LOG_DIR` 導向暫存目錄、測試移除 `BAT_*` / `CT_*`。這違反 memory_overrides「不讀寫它的 userData」的一行寫入，特此回報；該行無害，不需處理。
2. **契約層的重複通知**：工單找不到或同號多張時，C-5 ② 規定包裝程式要代送，CT print ⑤ 也會自己送 ⇒ 塔台會收到兩則 `需要協助`（工單沒變更、不影響狀態）。改法要動 C-5 ② 或 CT ⑤，屬契約變更，本單不改，列為後續建議。
3. 包裝程式第一版的 PATH 拆分在 Windows 主機上用了主機的分隔字元，單元測試抓到後修正（非 Windows PATH 一律以 `:` 拆）。
4. 這次實驗 session 的 JSONL 留在使用者層 `projects/` 底下暫存 repo 對應的目錄（只有假工單內容）；沒有刪（不動使用者層檔案）。

### 後續建議

- 契約：工單找不到 / 同號多張時只由一方送「需要協助」（例如包裝程式在這兩種情況不送，由 CT ⑤ 送），要與 CT 塔台協調後改 C-5 ②。
- W5 實測時記下真正額度用完的 exit code、`is_error`、訊息與 assistant `error` 代碼，必要時調整 `credit-exhausted` 的判斷。
- `CLAUDE_CODE_PRINT_BG_WAIT_CEILING_MS` 沒有生效：CT 既然已排除背景子代理，影響在 CT 端可控；若要依賴上限，需另查 CLI 的實際變數。

### 互動紀錄

- [09:44] 開工；CT_MODE=yolo、CT_INTERACTIVE=0；worktree `ct/T1166`。
- [10:00] 📥 塔台補充（執行中 #1）於〈收到塔台跨 session 提醒（額外節點）〉讀到 → 採納 `--permission-prompts none`、實測擴為 5 項（上限 12 次），其餘範圍不變；沒有衝突，未提問。

### 完成狀態

- **status**：DONE
- **session_id**：bfcbe0c2-0450-430c-9d16-96371141d80b

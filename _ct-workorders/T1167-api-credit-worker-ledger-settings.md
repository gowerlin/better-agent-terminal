---
schema_version: 1
schema_kind: workorder
id: T1167
title: "PLAN-079 W3：API 額度記帳、Settings「自動判斷使用 API 額度」開關（預設停用）與預算設定、bat_whoami.apiCreditWorker 宣告、拒絕原因 disabled、C-5 ② 通知分工修正"
type: implementation
status: DONE
repo: better-agent-terminal
priority: P2
sizing: M
isolation: worktree
created_at: "2026-12-21T10:31:24+0800"
started_at: "2026-12-21T10:33:00+0800"
updated_at: "2026-12-21T10:55:55+0800"
completed_at: "2026-12-21T10:55:55+0800"
depends_on:
  - T1166
related:
  - "PLAN-079（D1038～D1045）；W1 T1165、W2 T1166（main `c6d3208f`）；研究 T1164；HANDOVER `_handover-2026-12-21-api-credit-worker.md` 追記 #1～#3；CT 6.12.0-pre.2 條文（BMad-Guide D1247）"
affects_files:
  - electron/api-credit-ledger.ts
  - electron/api-credit-key.ts
  - electron/main.ts
  - electron/terminal-query-handlers.ts
  - electron/terminal-command-handlers.ts
  - electron/handlers/terminal.ts
  - electron/claude-agent-manager.ts
  - electron/remote/helper-capability.ts
  - electron/remote/headless-entry.ts
  - electron/preload.ts
  - electron/__tests__/**
  - electron/remote/__tests__/**
  - scripts/bat-p-worker.mjs
  - scripts/bat-mcp.mjs
  - scripts/bat-terminal.mjs
  - scripts/bat-batch.mjs
  - scripts/_bat-batches.mjs
  - scripts/__tests__/**
  - src/lib/credit-mode.ts
  - src/lib/api-credit-worker.ts
  - src/lib/__tests__/**
  - src/types/index.ts
  - src/types/electron.d.ts
  - src/stores/settings-store.ts
  - src/components/ApiCreditKeySection.tsx
  - src/components/ApiCreditWorkerSection.tsx
  - src/components/SettingsPanel.tsx
  - src/components/__tests__/**
  - src/locales/en.json
  - src/locales/zh-TW.json
  - src/locales/zh-CN.json
  - docs/agent-guide/api-credit-mode.md
  - docs/agent-guide/helper-query-channels.md
  - docs/agent-guide/bat-mcp-shim.md
  - CLAUDE.md
  - README.md
  - _ct-workorders/T1167-api-credit-worker-ledger-settings.md
renew_count: 0
session_ids:
  - "dcb18487-c1fe-4900-b1c4-ff6c80786828"
worker_question_timeout: 30
interaction:
  mode_hint: yolo
  interactive: false
  intervention_type: context-dependent
memory_overrides:
  - "🔴 預設零變化：開關預設**停用**；停用時除了 `bat_whoami` 多出 `enabled: false` 的物件、Settings 多一區之外，所有分頁、派工、面板、批次的命令 / env / 輸出不變（帶 `--credit api` 的派工改為拒絕 `disabled`）。W1 / W2 / PLAN-078 的 source guard 全部保留。"
  - "🔴 key 規則沿用 PLAN-078 原則 2：帳本、設定、whoami、日誌、IPC 只有數字與布林（`keyStored` 只是有沒有），不含 key 或任何片段；帳本與設定不存模型輸出、工單內容、檔名。帳本路徑在 userData 之下，import 期不取 userData（lazy）。"
  - "🔴 Worker 沒有真 key：不讀 `%LOCALAPPDATA%/bat-plan078/`、不以任何 key 呼叫 API；不碰使用者正在用的 BAT（不啟動、不結束、不讀寫它的 userData、不讀印 `BAT_REMOTE_TOKEN`）。helper / 腳本測試一律設 `BAT_HELPER_LOG_DIR` / `BAT_USER_DATA` 到暫存目錄、移除 `BAT_*` / `CT_*`（T1166 有一次漏設寫進使用者 bat-scripts.log）。"
  - "🔴 CLAUDE.md 約 99,974 字元（目標 ≤ 100k）：新增要等量精簡，回報字元數；細節進 docs。"
  - "🔴 Dialog / 確認一律照 CLAUDE.md「Dialog 不因點擊外部關閉」（`ModalOverlay`、`onEscape`），頁內確認不用 `window.confirm`；三語字串齊全。"
  - "🔴 yolo：問題依 ct-exec § Questions For Tower 問塔台，不問使用者。不 push、不發版。Git：`git add` 明確路徑；禁止 `git stash` / `git reset` / `git checkout -- <path>` / `git restore`。"
---

# T1167 — PLAN-079 W3：記帳、Settings 開關與預算、`bat_whoami.apiCreditWorker`

## 元資料

- **工單編號**：T1167
- **類型**：implementation
- **狀態**：DONE
- **優先級**：P2
- **對應**：PLAN-079 W3（D1045）
- **建立時間**：2026-12-21 10:31 (UTC+8)

## 背景

W1（`--credit api` 派工）、W2（包裝程式、`apiCost`、close 延後）已在 main `c6d3208f`，但 BAT 還沒宣告支援（K-7），CT 不會派。本單完成最後一塊：使用者在 Settings 決定要不要讓 CT 自動判斷（開關，預設停用）、設定每期附送額度預算；BAT 記帳並在 `bat_whoami` 回報剩餘估計，CT 6.12.0 依此判斷。先讀：T1164 回報區 Q6、T1165 / T1166 回報區、`docs/agent-guide/api-credit-mode.md` W1 / W2 兩節、HANDOVER（含追記 #1～#3）。CT 端條文（唯讀，對照用）：`D:/ForgejoGit/@Gower_Labs/BMad-Guide/BMad-Control-Tower/BMad-Control-Tower-v6.12.0-pre.2/skills/control-tower/references/` auto-session.md 1727～1741（whoami 條件）、1806～1828（exit 14 處置）、work-order-system.md 430～472（代送分辨）、495～507（收單讀 `apiCost`）。

## 定案契約（與 CT 6.12.0 對齊，不得單方更改）

| # | 內容 |
|---|---|
| C-1 | `terminal:whoami`（`bat_whoami`）**只對已宣告的塔台分頁**（同 `towerAutoNewConversation` 的條件）多 `apiCreditWorker: { supported: boolean, version: 1, enabled: boolean, keyStored: boolean, remainingUsdEstimate: number\|null, budgetUsd: number\|null, periodEndsAt: string\|null, estimate: true }`。`supported`：本機主行程且有 key store（`PtyManager.holdsApiCreditKey()` 同判準）為 `true`；headless / 遠端為 `false`（其他欄位照填能填的，填不了給 `null` / `false`）。`enabled` = Settings 開關。`budgetUsd` 未設為 `null`。`remainingUsdEstimate` = `budgetUsd × (1 − 安全邊際) − 本期已用`（下限 0，`budgetUsd` 為 `null` 時 `null`）；`periodEndsAt` = 下一個帳單日 00:00 本機時間的 ISO（未設帳單日為 `null`）。CT 以 `supported`、`enabled`、`keyStored` 皆 `true`、`version == 1`、`remainingUsdEstimate` 是數字、`budgetUsd` 非 `null` 才派 |
| C-3 | 開關停用時帶 `--credit api` → exit 14 `credit: CREDIT_UNAVAILABLE disabled`（不建分頁、不建 worktree）。檢查順序：`not-ct-exec` → `not-claude` → `remote` → `disabled` → `no-key` / `auth-token`（寫進 docs 拒絕表） |
| C-5 ② 修正（追記 #3） | 工單**找不到或同號多張**時：claude **正常結束**（原因 `ok` 或 `incomplete`、`permission-denied`、`question-pending` 這類 claude 自己跑完的情況）→ 包裝程式**不代送**（由 CT print ⑤ 的 Worker 單方送）；claude **中途出錯**（`key-source-mismatch`、`claude-error`、`credit-exhausted`、`budget-reached`、`max-turns`）→ 照樣代送。工單讀得到時的規則不變（PENDING / IN_PROGRESS 才送） |
| 記帳 | 帳本只記 BAT 經手的 API 額度花費，每筆 `{ at, usd, source: 'worker'\|'panel'\|'batch', estimate: true }`（`worker` 可帶工單 ID；不記其他內容）。來源：① W2 包裝程式回報 `apiCost.final: true` 的 `usd`（主行程收到時入帳，同一分頁只入一次）② W5 Claude Agent（API 額度）面板每次 query 結果的花費（主行程，`ClaudeAgentManager`）③ `bat-batch` 的 `meta.json` `total_cost_usd`（若能以既有權杖安全回報就做；做不到就不做，列為已知漏記）。開關停用時記帳照常 |
| 期間 | 每期起算 = 使用者設的帳單日（1～31，該月沒有那天就取月底）00:00 本機時間；本期已用 = 本期起算後的帳本合計 + 手動校正值 |

## 任務

1. **帳本** `electron/api-credit-ledger.ts`（不 import electron、userData lazy；檔案 `<userData>/api-credit-ledger.json`，只存數字；寫入序列化；壞檔 → 備份後重建、記一行日誌；保留最近 400 天）；期間計算與剩餘估計的純函式放 `src/lib/api-credit-worker.ts`（main / renderer 共用）。
2. **Settings**（進階 → 「API 額度 key」區塊之後，新區「API 額度 Worker」）：開關「自動判斷使用 API 額度」（預設停用，說明一句：開啟後 Control Tower 會在適合的工單改派 API 額度 Worker）、每期附送額度預算（USD，空 = 未設）、帳單日（1～31）、安全邊際（%，預設 20）、本期已用（估計，唯讀顯示）、「以 Console 為準校正本期已用」（輸入金額 → 存成本期校正值，頁內確認）。遠端 profile 視窗停用並說明（同 W1 key 區塊的本機判斷）。設定存哪裡：照 BAT 既有 settings 機制，主行程讀取經單一入口函式。
3. **whoami** C-1；BAT MCP 的 `bat_whoami` 說明文字補上新鍵（shim 若有欄位白名單才改邏輯）。
4. **派工** C-3 `disabled`；**包裝程式** C-5 ② 修正。
5. **測試**：期間 / 帳單日（月底、2 月、閏年、時區）、剩餘估計與邊界（未設預算、超支下限 0、校正值）、帳本壞檔 / 序列化 / 400 天 / 重複入帳、whoami 只給已宣告塔台、headless `supported: false`、停用時 `disabled` 不建分頁且檢查順序、C-5 ② 修正的分流（每個原因代號）、Settings 區塊（預設停用、遠端停用、校正確認、三語鍵）、停用時其他行為不變（source guard）；🔴 日誌、帳本、whoami、IPC 不含假 key 任何 8 碼片段。
6. **文件**：`api-credit-mode.md` 新節「API 額度 Worker 記帳與設定（PLAN-079 W3 / T1167）」（契約 C-1 / C-3、帳本格式、期間、已知漏記：使用者在 API 分頁手動跑的、`tools/api-prep`、別台電腦或別的程式用同一把 key、`total_cost_usd` 本機估算約低 10%）；`helper-query-channels.md`、`bat-mcp-shim.md` 補 `apiCreditWorker`；CLAUDE.md 同節一行（等量精簡）；README「與 BMad Control Tower 協作」章節的整合點表加「API 額度 Worker」一列（BAT 最低版號寫「下一個預覽版」、CT 6.12.0）。

## 驗證

- `npm run typecheck` = 0、`npm run typecheck:electron` = 0、`npx vite build`、`npm run test:unit` 全過（回報數字）、`npm run test:legacy`、`npm run verify:helpers`。
- `grep -rnE "sk-ant-[A-Za-z0-9_-]{20,}" src electron scripts docs` = 0。
- 實機不需要（W5 由使用者以真 key 驗收）。

## 不在本單

- CT 端任何修改、發版、W5 驗收。

## 回報區

### 待塔台決策

#### Q-1：`electron/handlers/terminal.ts` 不在 `affects_files`，可否加 3 行轉接 `recordApiCreditSpend`？
- **提問時間**：2026-12-21 10:53 (UTC+8)
- **問題**：帳本入帳（`terminal:report-api-cost` 的 worker 花費、bat-batch 的 `terminal:report-api-credit-spend`）在 `registerTerminalCommandHandlers`（`electron/terminal-command-handlers.ts`，在範圍內）；main.ts 只能經 `registerTerminalHandlers`（`electron/handlers/terminal.ts`）把 dep 傳進去。需要在 `TerminalHandlerDeps` 加一個選用欄位、呼叫處多一行 spread（共 3 行，headless 不傳 → 行為不變）。
- **選項**：A 接受這 3 行轉接（把該檔加進範圍）／B 不改該檔，main.ts 改用自己註冊 spend channel＋包一層 PtyManager 的 `setApiCost` 來入帳（較繞、headless 不註冊這個 channel）／其他
- **Worker 建議**：A。改動只是轉接、沒有邏輯；B 會讓同一個 channel 在本機與 headless 由不同模組註冊，違反「本機與 headless 共用」慣例。
- **影響範圍**：只影響 Electron 主行程的入帳接線；不影響派工、whoami、Settings。
- **阻塞**：不阻塞其他步驟（已照 A 實作並在驗證中；選 B 時改寫 main.ts 接線）
- **塔台答覆 Q-1**（BAT 通道 `q-eaad6a00-8c96a8e272ca4053`，10:54）：A：接受。`electron/handlers/terminal.ts` 加這 3 行轉接（`TerminalHandlerDeps` 選用欄位＋一行 spread，不加邏輯），塔台已把該檔補進 `affects_files`。headless 不傳該 dep 時行為不變，請在回報區列出。

### 完成狀態

- **狀態**：DONE
- **session_id**：dcb18487-c1fe-4900-b1c4-ff6c80786828
- **摘要**：BAT 端 PLAN-079 W3 完成：Settings「API 額度 Worker」區（開關預設停用、預算、帳單日、安全邊際、本期已用、以 Console 校正）、主行程 API 額度帳本、`bat_whoami.apiCreditWorker`（C-1，只給已宣告塔台）、派工拒絕 `disabled` 與新的檢查順序（C-3）、包裝程式 C-5 ② 修正、bat-batch 花費回報（③ 有做）、文件與 README。

### 落點檢查

- **結論**：PASS
- C-0：`repo` = `better-agent-terminal`，`basename "$CT_HOME"` = `better-agent-terminal` → PASS（worktree：`REPO_ROOT` = `.bat-worktrees/better-agent-terminal/T1167`）
- C-1：工單在 `$CT_HOME/_ct-workorders/` 之下 → PASS；C-3：`affects_files` 前 5 筆皆有既有上層 → present；C-2：工單無 `branch` 欄位
- `CT_HOME` = `D:\ForgejoGit\@Gower_Labs\BMad-Guide\better-agent-terminal\better-agent-terminal`、`CT_WORKTREE_BRANCH` = `ct/T1167`、`BAT_WORKSPACE_ID` = `cc0afc4a-57e9-4f41-b2ed-a2d8bac9e36b`（只記錄）
- 環境：`CT_MODE=yolo`、`CT_INTERACTIVE=0`；BAT 通知變數齊全（`BAT_REMOTE_TOKEN` 已設定）

### 契約實作對照

| # | 實作 |
|---|---|
| C-1 | `terminal:whoami` 對 `info.role === 'tower'` 且有 `deps.getApiCreditWorker` 時回 Promise，多 `apiCreditWorker`（8 個鍵，形狀見 docs）；其他分頁同步回答、無此鍵；list / get-state / wait 不帶；取值失敗 → 不帶、whoami 照常。本機 `apiCreditWorkerForWhoami`（`supported` = `ptyManager.holdsApiCreditKey()`、`keyStored` = key store `status().configured`、剩餘來自帳本）；headless `whoamiWithoutCreditKey`（`supported: false`、`keyStored: false`、`remainingUsdEstimate: null`，`enabled` / `budgetUsd` / `periodEndsAt` 取 bat-server 自己的 settings） |
| C-3 | `disabled`：開關不是 `true` 一律拒絕（exit 14 `credit: CREDIT_UNAVAILABLE disabled`，helper 原本就原樣轉出原因，只更新 usage 文字），不取 key、不建分頁、不建 worktree。順序 `not-ct-exec` → `not-claude` → `remote` → `disabled` → `no-key` / `auth-token`（`CREDIT_WORKER_REFUSAL_ORDER`；`remote` 從 builder 前移到 builder 後，`createWithCommand` 的 `remote` 第二道檢查保留）；docs 拒絕表已依此順序重排 |
| C-5 ② 修正 | `shouldSendHelp(read, reason)`：工單 `not-found` / `ambiguous` 時只有 `CLAUDE_FAILURE_REASONS`（`key-source-mismatch`、`claude-error`、`credit-exhausted`、`budget-reached`、`max-turns`）才代送；`ok` / `incomplete` / `permission-denied` / `question-pending` 不送。讀不到 / 解析不了 / PENDING / IN_PROGRESS 照舊送，終態照舊不送 |
| 記帳 | ① `terminal:report-api-cost` 一次執行的第一個 `final: true`（上一筆不是 `final: true`）且 `usd` > 0 → `source: worker`＋工單 ID；② API 額度面板每個 query 記 `total_cost_usd` 差額（同一 query 程序內累計，新 query 歸零；fork 也記）；③ bat-batch 寫完 `meta.json` 後經新 helper channel `terminal:report-api-credit-spend`（tower / worker 權杖、目標是自己、只收 API 額度分頁）回報 `total_cost_usd`——判斷可以用既有權杖安全回報，所以有做 |
| 期間 | `billingPeriod`：帳單日 00:00 本機時間、該月沒有那天取月底；未設帳單日以日曆月計「本期已用」、`periodEndsAt: null`；本期已用 = 本期帳本合計 + 本期校正值（下限 0） |

### 檔案變更

- 新增：`src/lib/api-credit-worker.ts`（純函式，main / renderer 共用）、`electron/api-credit-ledger.ts`、`src/components/ApiCreditWorkerSection.tsx`；測試 `src/lib/__tests__/api-credit-worker.test.ts`、`electron/__tests__/api-credit-ledger.test.ts`、`electron/__tests__/api-credit-worker-w3.test.ts`、`src/components/__tests__/api-credit-worker-section.test.tsx`。
- 修改：`electron/main.ts`（帳本、設定讀取入口、whoami、本機 IPC `api-credit-worker:status|calibrate`、三個入帳接線）、`electron/terminal-command-handlers.ts`、`electron/terminal-query-handlers.ts`、`electron/claude-agent-manager.ts`、`electron/remote/helper-capability.ts`、`electron/remote/headless-entry.ts`、`electron/preload.ts`、**`electron/handlers/terminal.ts`（Q-1 塔台核准：`TerminalHandlerDeps.recordApiCreditSpend` 選用欄位＋一行 spread，沒有邏輯；headless 不傳這個 dep，`registerTerminalCommandHandlers` 收不到時不入帳，行為不變）**、`scripts/bat-p-worker.mjs`、`scripts/bat-batch.mjs`、`scripts/bat-mcp.mjs`、`scripts/bat-terminal.mjs`（usage 文字）、`src/lib/credit-mode.ts`、`src/types/index.ts`、`src/types/electron.d.ts`、`src/stores/settings-store.ts`、`src/components/SettingsPanel.tsx`、三語 locale、docs 三份、`CLAUDE.md`、`README.md`。
- 既有測試調整（都是反映本單契約，不是放寬守門）：W1 / W2 dispatch 測試改成「開關開啟」才派得出 API Worker；W1 `remote` 測試改為「builder 已跑、仍不取 key 不建分頁」（C-3 新順序）；W1 K-7 測試改為「只有 whoami 與 MCP 宣告 `apiCreditWorker`、`--set-role` / helper 不宣告」；helper channel 數 21 → 22（`helper-capability.test.ts`、`terminal-blocked-state.test.ts`、restricted 表）、terminal handler 註冊數 8 → 9、headless parity 清單加新 channel、包裝程式一個「找不到工單＋incomplete」案例改為 IN_PROGRESS（找不到的情況移到新的 W3 測試）、bat-batch 事件多 `spend-report`。T1157「headless 沒有 key 來源」的 source guard 原樣保留（headless 用不含 `apiCredit` 的 `whoamiWithoutCreditKey`）；`apiCreditEnv()` 仍只有兩個呼叫者。
- 不在本單：沒有改 CT 端、沒有發版、沒有 push。

### 驗證

| 關卡 | 結果 |
|---|---|
| `npm run typecheck` | 0 錯誤 |
| `npm run typecheck:electron` | 0 錯誤 |
| `npx vite build` | exit 0 |
| `npm run test:unit` | **693 files passed / 2 skipped；12,217 tests passed / 48 skipped，0 failed** |
| `npm run test:legacy` | 33 files / 472 tests passed，0 failed |
| `npm run verify:helpers` | OK（10 個 helper，與 server bundle 同一組） |
| `grep -rnE "sk-ant-[A-Za-z0-9_-]{20,}" src electron scripts docs` | 0 筆 |
| 實機 | 不需要（工單註明；W5 由使用者以真 key 驗收） |

- 所有測試都在去掉 `BAT_*` / `CT_*` / `ANTHROPIC_*` 的環境執行，`BAT_HELPER_LOG_DIR` / `BAT_USER_DATA` 指向 `%TEMP%/bat-t1167-test`；沒有啟動、結束或讀寫使用者正在用的 BAT，沒有讀 `%LOCALAPPDATA%/bat-plan078/`、沒有以任何 key 呼叫 API。
- 🔴 假 key 測試：帳本檔與日誌（`api-credit-ledger.test.ts`）、入帳事件與 bat-scripts 事件（`api-credit-worker-wrapper.test.ts`）、面板入帳（`api-credit-panel.test.ts`）、既有 W1 / W2 logger 守門都斷言沒有假 key 的任何 8 碼片段。
- 預設零變化：開關停用時沒帶 `--credit` 的派工，create 參數、命令、回報、事件與開關開啟時逐字相同（新測試）；面板沒有旗標時不呼叫入帳；whoami 只有塔台分頁多一個鍵。

### CLAUDE.md

- 99,974 → **99,945 字元**（≤ 100k）。API 額度節加「W3（T1167）」一行；等量精簡同節非 🔴 文字（用途行、PLAN-079 W1 / W2 開頭）與兩節最後一行的連結說明（helper 唯讀查詢、Claude session 名稱 → 「完整說明：」）。改寫前原文逐字留在 `docs/agent-guide/api-credit-mode.md`「T1167 改寫前的原文」。🔴 句都沒改。

### 偏差與說明

- **`remote` 的位置改變**（C-3 要求）：以前 headless 上帶非 claude agent 的 `--credit api` 回 `remote`，現在回 `not-claude`；CT 端對 `not-claude` 的處置是「提示＋照常」，對 `remote` 是「停止派 API」——差別只在 headless 上 CT 送錯 agent 的情況。
- **同一分頁的入帳「只入一次」**：解讀為「每一次執行（`final: false` → `final: true`）只入一次」；重複的 `final: true` 不再記。使用者在同一分頁重跑包裝程式時，第二次的花費算新的一筆（那是真的花費）。
- **未設帳單日**：C-1 規定 `periodEndsAt: null`；「本期已用」需要一個起點，所以以每月 1 日（日曆月）起算，寫在 docs 與 Settings 說明。
- **校正值存在帳本檔**（`calibration`，只對當期有效），不放 settings.json：settings.json 由各視窗整份覆寫，主行程寫入會被蓋掉。開關 / 預算 / 帳單日 / 安全邊際照 BAT 既有 settings 機制存 settings.json，主行程經 `normalizeApiCreditWorkerSettings` 單一入口讀。
- **`terminal:report-api-credit-spend` 不給 restricted 權杖**：受限的面板 Worker 不會是 API 額度分頁，少開一個角色。
- **API 額度分頁的 workorder 格式**：帳本只存符合 `^(?:[A-Z]{2,4}-)?T\d{1,8}$` 的工單 ID（`--close-worker` 的正規化規則），其他字串不存。
- **產品 commit 訊息**寫「WIP before validation」：commit 之後所有關卡（unit / legacy / typecheck / build / helpers）都在同一個 commit 上跑完、全過，沒有再改產品檔，所以它就是最終的產品 commit（`validated_sha` = `head_sha`）。
- 工單檔由塔台在 Q-1 答覆時把 `electron/handlers/terminal.ts` 補進 `affects_files`（尚未 commit），隨本次收尾 commit 一起提交。

### 已知漏記（也寫在 docs）

使用者在 API 額度分頁手動跑的 `claude -p` 等；`tools/api-prep`；別台電腦 / 別的程式 / Console 直接用同一把 key；遠端主機（沒有帳本）；`total_cost_usd` 是本機估算（約低 10%）、bat-batch 為用量估算；寫入失敗留在記憶體的項目在 BAT 結束後遺失。

### 後續建議

- W5 實機驗收時順便確認：開關開啟＋預算設定後塔台 `bat_whoami` 的 `apiCreditWorker`、跑一張 API Worker 後 Settings 的「本期已用」增加、bat-batch 在 API 分頁跑完後入帳、`--credit api` 在開關關閉時 exit 14 `disabled`。
- README 整合點表的 BAT 版號寫「BAT 下一個預覽版」，發版時換成實際版號。

### Commit

- **branch**：`ct/T1167`
- **base_sha**：`6ac54b47ba73f9dc19751399f3b9e742bbb3921f`
- **validated_sha**：`606c6ef969e5e3f34e83078f7f9bc87e877b56ae`
- **head_sha**：`606c6ef969e5e3f34e83078f7f9bc87e877b56ae`
- 產品 commit：`606c6ef9`（worktree，未 push）；工單 commit：`b4a2142d`（開工）、`c7b470c8`（Q-1）、收尾一筆（main checkout，`git commit --only`）。
- 收尾時 `git -C "$CT_WORKTREE" status --porcelain` 為空。

### 互動紀錄

- [10:53] Q-1：`electron/handlers/terminal.ts` 不在 `affects_files`，可否加 3 行轉接 → A（塔台，BAT 通道，10:54）：接受、已補進範圍、回報區列出 headless 行為 → Action: 維持已實作的轉接，於〈檔案變更〉註明 headless 不傳 dep 時行為不變。


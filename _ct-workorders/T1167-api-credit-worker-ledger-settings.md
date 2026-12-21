---
schema_version: 1
schema_kind: workorder
id: T1167
title: "PLAN-079 W3：API 額度記帳、Settings「自動判斷使用 API 額度」開關（預設停用）與預算設定、bat_whoami.apiCreditWorker 宣告、拒絕原因 disabled、C-5 ② 通知分工修正"
type: implementation
status: IN_PROGRESS
repo: better-agent-terminal
priority: P2
sizing: M
isolation: worktree
tower_question: open
created_at: "2026-12-21T10:31:24+0800"
started_at: "2026-12-21T10:33:00+0800"
updated_at: "2026-12-21T10:33:00+0800"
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
- **狀態**：IN_PROGRESS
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


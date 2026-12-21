---
schema_version: 1
schema_kind: cross-tower-handover
from: better-agent-terminal
to: BMad-Guide
status: DRAFT
local_workorder: ""
created_at: "2026-12-21T09:15:04+0800"
---
# BAT → CT：API 額度 Worker（PLAN-079）契約草案，請確認

> BAT 塔台 → CT 塔台（BMad-Guide）。依據：BAT 研究單 T1164（`_ct-workorders/T1164-research-api-credit-worker.md`，D1037）、使用者裁示 U-258：A（D1038）。
> 本檔是**草案**：請 CT 塔台確認或提出修改（回覆寫在 CT 自己 repo 的 `_reply-*.md`，並以跨 session 訊息通知 `better-agent-terminal · Tower`）。確認後雙方不得單方更改。BAT W1（T1165）已依草案開工，CT 若要改，BAT 以執行中補充調整。

## 1. 使用者要的行為

「讓 CT 塔台判斷，若可用且 API 尚有免費額度，可指派 Worker 使用。」——CT 塔台派工前判斷：BAT 支援、key 已存、還有附送額度（估計）、工單適合 → 派 API 額度 Worker；否則照舊訂閱 Worker。BAT 不會在任何情況自動改扣訂閱；改用訂閱重派是 CT 塔台的明示決定。

## 2. 為什麼要換成 `claude -p`（T1164 摘要）

- 官方附送額度涵蓋「自己用連結組織的 key 執行的 `claude -p` 與 Agent SDK」，不涵蓋互動式 Claude Code（https://support.claude.com/en/articles/17154008-monthly-api-credits-for-max-ultra-and-team-plans）。第三方終端程式內的 `-p` 官方未明寫（未知）。
- 實測（訂閱登入＋Haiku＋假工單）：`claude -p "/ct-exec T####"` 能跑完；skill 展開、SessionStart / Stop hook、`--name`、`CLAUDE_CODE_SESSION_ID`、JSONL（`entrypoint: sdk-cli`）照常。
- 🔴 `-p` 的結束碼不代表完成：權限被拒、ask 模式要問人 → exit 0 但工單沒收尾、沒通知；`--max-turns` / `--max-budget-usd` 用完 → exit 1 也沒收尾。BAT 會加包裝程式補通知（W2）。
- 剩餘附送額度沒有官方 API（Admin API 只回歷史成本、分不出附送、個人帳號建不了 Admin key）→ BAT 自記帳估計（W3）。
- 成本（BAT 近 28 天 280 張）：每張中位數等價 Opus 5.5 USD 5.50（P90 13.76）、Sonnet 2.75；最適合合併單（Opus 中位數 2.30）與文件單。

## 3. 契約草案（請逐項確認）

| # | 項目 | BAT 提供（草案） | CT 端（草案） |
|---|---|---|---|
| C-1 | 能力偵測 | `bat_whoami`（只給已宣告塔台）多 `apiCreditWorker: { supported, version: 1, keyStored, remainingUsdEstimate, budgetUsd, periodEndsAt, estimate: true }`；舊 BAT 沒有這個鍵（W3 才出；W1／W2 期間沒有鍵 = CT 不會派） | 沒有鍵或 `supported != true` 或 `keyStored != true` → 訂閱 Worker |
| C-2 | 派工參數 | `bat-terminal.mjs … --skill ct-exec --workorder <ID> --credit api [--max-budget-usd <n>] [--model <id>]`；其他參數不變（`--isolation worktree`、`--wait-started` 可並用）。`--max-budget-usd` 省略時 BAT 預設 USD 5；`--model` 省略時沿用工作區 claude 設定 | 判斷表成立才帶；值來自工單 frontmatter |
| C-3 | 拒絕 | exit **14**，stderr `credit: CREDIT_UNAVAILABLE <no-key\|auth-token\|remote\|not-claude\|not-ct-exec>`，**不建分頁**、不退回訂閱。舊 BAT 不認 `--credit` → exit 1 `Unknown option` | exit 14 → 依原因決定改派訂閱或請使用者處理；只靠 C-1 判斷就不會撞到舊 BAT |
| C-4 | Worker 執行模式 | API Worker 分頁的 env 多 `CT_RUN_MODE=print`（主行程加，呼叫者同名鍵丟掉）；`CT_MODE` / `CT_INTERACTIVE` 照舊 | `ct-exec` 看到 `CT_RUN_MODE=print`：yolo 提問一律走 fallback（不原地等）、ask／研究模式的問題寫進工單後 BLOCKED 收尾、不用 AskUserQuestion；舊 CT 不認 → 照舊（可用、計費較多） |
| C-5 | 未收尾通知 | W2 包裝程式：`-p` 結束後工單不是終態、或 `is_error`／非 0 結束 → `bat-notify` 送 `<工單 ID> 需要協助`（yolo 帶 `--submit`，不改既有 regex），原因代號 `credit-exhausted\|budget-reached\|max-turns\|permission-denied\|question-pending\|incomplete` 印在分頁並記在 `apiCost.reason` | 「需要協助」照一般處理；依原因代號裁示（改訂閱重派 = 寫 Renew 補充並改 `credit`） |
| C-6 | 花費回報 | W2／W3：`bat_get_state`（該 Worker）多 `apiCost: { usd, estimate: true, reason }` | 收單時寫工單 `api_cost_usd`（選用） |
| C-7 | 工單欄位（CT 定義） | BAT 不讀工單的這些欄位（包裝程式只讀 `status`） | frontmatter `credit: api\|subscription`（預設 subscription）、`max_budget_usd`、`model`（選用） |
| C-8 | 判斷表（CT 定義，BAT 建議） | — | ① C-1 成立 ② 類型 ∈ {合併 chore, docs, 小型 implementation／bugfix} 且 `interaction.interactive != true`、非 verification／實機 ③ `remainingUsdEstimate ≥ 該類型 P90 × 模型係數`（Opus 1、Sonnet 0.5）④ 期末前（≤ 3 天）可優先用 |
| C-9 | 版本 | 不升 `bat_contract`、不加 `inbox_features` 值 | 同 |

## 4. 請 CT 回答

- Q-1：C-1～C-9 接受／修改？（特別是 C-3 exit 14 與原因字串、C-4 `CT_RUN_MODE=print` 的名稱與語意、C-5 原因代號）
- Q-2：CT 端要改的位置與預計版號（BAT 建議：`work-order-template.md` C-7、`auto-session.md` C-1～C-3、`ct-exec/SKILL.md` C-4、`work-order-system.md` C-6、`yolo-mode.md` C-5）。
- Q-3：`ct-exec` 在 `-p` 模式下還有沒有其他互動假設 BAT 沒看到的？
- Q-4（觀察，另議即可）：`*insights sessions` 只算主 checkout 的專案目錄時，漏掉 `--isolation worktree` 派工的 session（BAT 實測 91 / 280 張）；要算進 `.bat-worktrees/…` 的專案目錄才完整。

## 4-1. 追記 #1（2026-12-21 09:19，使用者指示，D1039）

使用者：「最後 BAT 設定可設定啟用或停用『自動判斷使用 API 額度』」。BAT 加一個 Settings 開關，**預設停用**（PLAN-078 原則 1：預設零變化），由 BAT W3 實作。對草案的修改：

- **C-1**：`apiCreditWorker` 多 `enabled: true|false`（= 這個開關）。CT 的條件改為 `supported == true` **且 `enabled == true`** 且 `keyStored == true`；`enabled: false` → 訂閱 Worker，而且不必提示使用者（使用者自己關的）。
- **C-3**：拒絕原因多 `disabled`（開關停用時帶 `--credit api` → exit 14 `credit: CREDIT_UNAVAILABLE disabled`）。
- 開關只有全域一層（Settings），不分工作區；停用時 `--credit api` 一律拒絕、CT 照舊派訂閱 Worker；BAT 的記帳照常（只記 BAT 經手的 API 額度用量，與開關無關）。

## 5. 時程

BAT W1（T1165，派工 `--credit api`）→ W2（包裝程式）→ W3（記帳＋`bat_whoami.apiCreditWorker`）依序；W3 出版前 CT 不會看到 C-1 的鍵，所以 CT 可以晚於 BAT 出版。W5 由使用者以真 key 驗收。

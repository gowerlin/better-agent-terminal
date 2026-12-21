---
schema_version: 1
schema_kind: workorder
id: T1168
title: "PLAN-079 W5：API 額度 Worker 真 key 驗收（BAT 端）——對照 CT P4 情境，以 BAT 日誌、帳本、狀態唯讀查證每一項"
type: verification
status: PENDING
repo: better-agent-terminal
priority: P2
sizing: S
created_at: "2026-12-21T11:38:42+0800"
depends_on:
  - T1167
related:
  - "PLAN-079（D1038～D1051）；BAT `v0.8.4-pre.6`；CT PLAN-034 P4（BMad-Guide `_ct-workorders/PLAN-034-ct6120-api-credit-worker.md`〈P4 驗收清單〉、CT D1256）"
affects_files:
  - _ct-workorders/T1168-api-credit-worker-acceptance.md
renew_count: 0
worker_question_timeout: 30
interaction:
  mode_hint: yolo
  interactive: false
  intervention_type: context-dependent
memory_overrides:
  - "🔴 唯讀驗收：不改產品程式、設定、BAT 的任何檔案；只寫本工單檔。不啟動、不結束、不重裝 BAT，不改 Settings、不按任何按鈕、不寫 PTY、不派工、不 `--close-worker`。"
  - "🔴 可讀（唯讀）：使用者 BAT userData（`%APPDATA%/BetterAgentTerminal/`）的 `Logs/debug-*.log`、`bat-scripts.log`、`api-credit-ledger.json`、`settings.json` 的 `apiCreditWorker*` 鍵；BAT MCP 唯讀 tool（`bat_whoami`、`bat_list_terminals`、`bat_get_state`）；BMad-Guide repo 的 CT 工單與 PLAN-034（唯讀）。🔴 不讀、不印、不寫任何 key 與 `BAT_REMOTE_TOKEN`；讀日誌時只擷取本單需要的行，回報區只貼代號、數字、時間、工單 ID，不貼模型輸出或檔案內容。"
  - "🔴 不花 API 額度：本單不執行任何 `claude -p`、`bat-batch` 或帶 key 的指令。API 額度的實際使用全部由 CT P4 的派工產生。"
  - "公開 repo（D176）：回報區不寫真名、家目錄路徑（寫 `<使用者資料夾>`），不寫 key 任何片段。yolo：問題依 ct-exec § Questions For Tower 問塔台。Git：只 commit 本工單檔，`git add` 明確路徑。"
---

# T1168 — PLAN-079 W5：API 額度 Worker 真 key 驗收（BAT 端）

## 元資料

- **工單編號**：T1168
- **類型**：verification
- **狀態**：PENDING
- **優先級**：P2
- **對應**：PLAN-079 W5（D1051）
- **建立時間**：2026-12-21 11:38 (UTC+8)

## 背景

BAT `v0.8.4-pre.6` 已有 API 額度 Worker（W1 派工 `--credit api`、W2 包裝程式 `bat-p-worker.mjs` 與 `apiCost`、W3 帳本 / Settings / `bat_whoami.apiCreditWorker`）。CT 塔台（BMad-Guide，CT 6.12.0-pre.2）於 11:37 開始 PLAN-034 P4 真 key 驗收：使用者已開開關，CT 依序跑 P4-1（docs 小單 API 派工，`--max-budget-usd 3.92`）、P4-2（收單 `apiCost.final` 與 `--close-worker` 時機）、P4-3（開關關掉 → exit 14 `disabled`）、P4-4（`api_max_budget_usd 0.05` → `budget-reached` 代送）、P4-7（worktree＋credit），P4-5 / 6 / 8 選做。本單在 CT 跑完後，從 BAT 端唯讀查證每一項 BAT 行為是否照契約（`docs/agent-guide/api-credit-mode.md` 的 W1 / W2 / W3 節、HANDOVER `_handover-2026-12-21-api-credit-worker.md` 追記 #1～#3）。

驗收前基準（塔台 11:37 查）：`bat_whoami.apiCreditWorker` = `supported: true`、`enabled: true`、`keyStored: true`、`budgetUsd: 200`、`remainingUsdEstimate: 159.32`（本期校正 USD 0.68）、`periodEndsAt: 2027-01-05T00:00:00+08:00`。

## 查證項目（每項 PASS / FAIL / 未跑，附證據：日誌時間＋事件名＋數字）

時間範圍：2026-12-21 11:37 (UTC+8) 起到 CT 通知 P4 結束。先讀 CT PLAN-034〈P4 驗收清單〉與各情境的 CT 工單回報區，取得每個情境的工單 ID 與時間。

| # | 對應 CT | BAT 端要查的 |
|---|---|---|
| B-1 | P4-1 | 派工：`bat-scripts.log` 有 `credit=api`、預算 3.92、exit 0；debug log 該 Worker 分頁 `creditMode=api`；分頁標題有 ` · API`；包裝程式 init 的 `apiKeySource` = `ANTHROPIC_API_KEY`（看包裝程式的結束行 / 日誌，不是 `key-source-mismatch`）；結束行 `api-worker: ok (usd …, turns …, exit 0)`；沒有代送「需要協助」 |
| B-2 | P4-2 | `apiCost` 生命週期：`final: false` → `final: true`；`--close-worker` 在 `final: true` 之前沒有關分頁（close-worker 日誌的延後 / 等待行與時間），之後照既有安靜等待關閉 |
| B-3 | P4-1／P4-2 | 帳本：`api-credit-ledger.json` 多一筆 `source: worker`＋該工單 ID、`usd` = `apiCost.usd`、同一次執行只一筆；`bat_whoami.remainingUsdEstimate` 減少相同金額（159.32 − usd，四捨五入誤差內）；Settings「本期已用」對應增加（不按按鈕，只比對帳本與 whoami） |
| B-4 | P4-3 | 開關關掉後的 `--credit api` 派工：exit 14、stderr `credit: CREDIT_UNAVAILABLE disabled`、沒有建立分頁與 worktree（debug log / `bat_list_terminals` / `.bat-worktrees` 無新項） |
| B-5 | P4-4 | 小預算：包裝程式結束行原因 `budget-reached`、claude exit 1；工單仍 PENDING / IN_PROGRESS → 包裝程式代送 `<ID> 需要協助`（`--source` 完整 ID；yolo 有 `--submit`）；`apiCost.reason = budget-reached`、`final: true`；帳本入帳一筆；實際花費 ≤ 預算＋約一個 turn（記錄實際數字） |
| B-6 | P4-7 | worktree＋credit：worktree 建立、分頁 `creditMode=api`、包裝程式讀 `$CT_HOME` 那份工單（結束後的判斷與 CT 主 checkout 的工單狀態一致）；`--close-worker --worktree keep` 照常 |
| B-7 | 全部 | 🔴 安全：所有讀到的日誌、帳本、whoami、`bat_get_state` 不含 key 任何 8 碼片段（以 `sk-ant-` 開頭樣式與 key 長度樣式搜尋，只回報命中數）；沒帶 `--credit` 的派工（CT 同期的一般工單，若有）分頁沒有 `creditMode=api` |
| B-8 | P4-5 / 8（若有跑） | 依 CT 情境記錄 BAT 端對應行為（`credit-exhausted`／舊 helper 等）；沒跑就寫「未跑」 |
| B-9 | P4-5b（CT T0688，12:40） | 派工後預算從 200 調到 3.3、剩餘不足仍照常建 API 分頁＝**設計如此**（契約 C-3 沒有剩餘不足的原因，塔台 12:41 已回 CT，CT D1271 / D1272）。查：`bat-scripts.log` 該次 `credit=api`、預算 3.92、exit 0；帳本 T0688 一筆 0.7653（塔台 12:4x 已對帳）；調回 200 後 whoami 剩餘 = 160 − 本期已用（塔台算 156.8072，若之後又有 API 派工照實際重算） |
| B-10 | P4-6（auth-token，CT D1274 改做法） | CT 只用替身 helper 驗了 CT 端處置（T0689 / T0690，不連 BAT、不花額度）；**BAT 端改以 `v0.8.4-pre.6` 的單元測試為準**，回報區寫一句確認：① 跑 `npx vitest run` 該組測試（`api-credit-worker-dispatch.test.ts` 的 auth-token 案例、W2 包裝程式 guard、拒絕原因的檢查順序），貼通過數；② **唯讀讀程式碼**回答：`PtyManager.creditSpawnRefusal`（及派工路徑）判斷 `ANTHROPIC_AUTH_TOKEN` 時看的 env 來源是哪些——呼叫者 `customEnv`、**工作區環境變數**、**全域（Settings）環境變數**、host `process.env` 各算不算；也就是「只在工作區（或全域）環境變數設 `ANTHROPIC_AUTH_TOKEN`」能不能觸發 exit 14 `auth-token`。附檔名:行號。若有漏判（某來源會傳進分頁但沒被檢查）＝FAIL，建議 BUG 標題，不自己修 |

## 驗收條件

- [ ] B-1～B-7、B-9、B-10 各有結論與證據；B-8 有跑才填
- [ ] B-10 只跑單元測試與唯讀讀程式碼（允許 `npx vitest run <檔>`；仍不改任何檔、不花 API 額度）
- [ ] 任一 FAIL：寫明預期 vs 實際、可能原因（程式碼位置），建議開 BUG 的標題（不自己開）
- [ ] 回報區通過 D176 與金鑰檢查

## 回報區

（Worker 填寫）

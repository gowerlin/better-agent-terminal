---
schema_version: 1
schema_kind: workorder
id: T1168
title: "PLAN-079 W5：API 額度 Worker 真 key 驗收（BAT 端）——對照 CT P4 情境，以 BAT 日誌、帳本、狀態唯讀查證每一項"
type: verification
status: DONE
repo: better-agent-terminal
priority: P2
sizing: S
created_at: "2026-12-21T11:38:42+0800"
started_at: "2026-12-21T13:01:31+0800"
updated_at: "2026-12-21T13:05:52+0800"
completed_at: "2026-12-21T13:05:52+0800"
session_ids:
  - "e5759b19-babf-44ac-b980-dc40f609dc4d"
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
- **狀態**：DONE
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

- [x] B-1～B-7、B-9、B-10 各有結論與證據；B-8 有跑才填
- [x] B-10 只跑單元測試與唯讀讀程式碼（允許 `npx vitest run <檔>`；仍不改任何檔、不花 API 額度）
- [x] 任一 FAIL：寫明預期 vs 實際、可能原因（程式碼位置），建議開 BUG 的標題（不自己開）——本單沒有 FAIL
- [x] 回報區通過 D176 與金鑰檢查

## 回報區

### 結果摘要

**DONE**：B-1～B-10 全部 **PASS**（B-8 只有 P4-8、P4-5a 有跑；P4-5 `credit-exhausted` 與 P4-6 真 BAT 端對端沒跑，見 B-8／B-10）。沒有 FAIL、不建議開 BUG。
時間範圍 2026-12-21 11:37～13:01（UTC+8；日誌是 UTC，下表已換成 UTC+8）。證據來源：`<使用者資料夾>/AppData/Roaming/BetterAgentTerminal/` 的 `Logs/bat-scripts.log`（下稱 S）、`Logs/debug-20261221-112906.log`（下稱 D）、`api-credit-ledger.json`、`settings.json` 的 `apiCreditWorker*` 鍵；CT `_ct-workorders/PLAN-034-…md`〈P4 結果〉與 `_decision-log.md`（唯讀）；BAT MCP `bat_whoami`／`bat_get_state`／`bat_list_terminals`（本分頁是 Worker，whoami 不含 `apiCreditWorker`，剩餘改以帳本＋公式重算，並對照 CT 記錄的 whoami 值）。

| CT 情境 | 工單 | API 分頁 id（前 8 碼） | 派工（UTC+8） | 預算 | apiCost final | 帳本 |
|---|---|---|---|---|---|---|
| P4-1／P4-2 | T0681 | `c858753e` | 11:39:12 | 3.92 | ok 0.6536828／15 輪（11:40:11） | 0.6537 |
| P4-3a | T0682 | （拒絕，`5517fb89` 未建立） | 11:42:25 | 3.92 | — | — |
| P4-4 | T0684 | `604aa589` | 11:44:04 | 0.05 | budget-reached 0.2794228／1 輪（11:44:17） | 0.2794 |
| P4-7 | T0685 | `bc5a600d` | 12:12:00～12:12:13 | 3.92 | ok 0.814376／25 輪（12:13:41） | 0.8144 |
| P4-5b | T0688 | `6bb9c388` | 12:40:20 | 3.92 | ok 0.765272／20 輪（12:41:34） | 0.7653 |

### 查證結果

| # | 結論 | 證據 |
|---|---|---|
| B-1 | PASS | S 11:39:12 `bat-terminal invoke` 參數 `--agent claude-cli --workorder T0681 --credit api --max-budget-usd 3.92 --wait-started 30000`、無 `--model`；`remote-server credit-worker` `credit: api`、`created: true`、`maxBudgetUsd: 3.92`、`model: null`；`bat-terminal exit code 0`（11:39:13）。D `[PtyManager] pty:create c858753e… → Terminal Server creditMode=api`＋`[agent-command] credit worker … creditMode=api created=true maxBudgetUsd=3.92`。包裝程式 S `bat-p-worker start`（v1.0.0、`ctHome: false`）→ `key-source ok: true`（11:39:22；即 init 的 `apiKeySource` 與 BAT 給的 key 一致，不是 `key-source-mismatch`）→ `end reason ok、usd 0.6536828、turns 15、exit 0、status DONE、notified not-needed`（沒有代送「需要協助」；Worker 自己送 `T0681 完成`，11:40:06）。分頁標題：BAT 不記日誌、分頁已關，採 CT D1257 記錄 `Claude CLI · Worker · T0681 · API`（標題規則 `API_CREDIT_TITLE_SUFFIX`，`src/lib/credit-mode.ts:47`）。`api-worker: ok (…)` 結束行是印在 PTY 的文字，分頁已關無法回讀，以 S 的 `end` 事件（同欄位）代替。 |
| B-2 | PASS（延後路徑本輪未觸發） | 每個 API 分頁都是 `report final:false`（start 後 0.01 s）→ `final:true` → 之後才 `--close-worker`：T0681 final 11:40:11、close 11:40:48 排程、11:40:58 關閉；T0684 final 11:44:17、close 11:45:22（delay 0）；T0685 final 12:13:41、close 12:14:05 排程、12:14:15 關閉；T0688 final 12:41:34、close 12:42:11 排程、12:42:21 關閉。沒有任何分頁在 `final:true` 之前被關。塔台都在包裝程式結束後才 close，所以「等 final」的延後行沒有出現；該路徑以單元測試 `WorkerCloseScheduler: an API credit Worker closes after its final report (C-6 ②)` 4 案 PASS 為準（`api-credit-worker-wrapper.test.ts`）。另：12:42:06 一次 `--close-worker T0688` 沒帶 `--notify-id` → exit 1 `close-worker-without-notify-id`，5 s 後補帶重送 exit 0（塔台操作，非 BAT 問題）。 |
| B-3 | PASS | 帳本 4 筆，全是 `source: worker`、`estimate: true`、各一筆對一次執行：T0681 0.6537／T0684 0.2794／T0685 0.8144／T0688 0.7653（= `apiCost.usd` 四捨五入到 4 位），每筆 `at` 與 D `[api-credit-ledger] recorded source=worker usd=… workorder=…` 同一毫秒、與 final 報告同時。校正 `offsetUsd 0.68`（11:34:07）。剩餘估計 = 預算 200 ×（1 − 安全邊際預設 20%，`src/lib/api-credit-worker.ts:36`；settings 沒有自訂邊際）− 本期已用：160 − 0.68 = 159.32（驗收前基準）；T0681 後 159.32 − 0.6537 = 158.6663（= CT A-27 11:43 讀到的 whoami）；四筆後 160 − (0.68 + 2.5128) = **156.8072**（= CT 12:57 讀到的 whoami）。之後到 13:01 沒有新的 API 派工。settings 目前 `apiCreditWorkerEnabled: true`、`apiCreditWorkerBudgetUsd: 200`、`apiCreditWorkerBillingDay: 5`。 |
| B-4 | PASS | S 11:42:25 T0682 `--credit api --max-budget-usd 3.92` → `remote-server ipc-result result:false reason CREDIT_UNAVAILABLE creditReason disabled` → `bat-terminal exit code 14 reason credit-unavailable creditReason disabled`（stderr 原文由 CT D1258 記錄 `credit: CREDIT_UNAVAILABLE disabled`）；D `[WARN] [agent-command] credit worker id=5517fb89… creditMode=api refused: disabled`；id `5517fb89` 沒有任何 `pty:create`、沒有 `[ct-worktree]` 行。8 s 後 `--agent default` 改派訂閱一次 → `0e3a230c` 一般分頁、exit 0。 |
| B-5 | PASS（花費超過名目上限，屬軟上限，CT U-92：A 已裁示不算 BUG） | T0684：S `credit-worker maxBudgetUsd 0.05 created true`；包裝程式 `report final:true reason budget-reached usd 0.2794228 turns 1` → `bat-notify --source T0684 --submit "T0684 需要協助"`（完整 ID、yolo 有 `--submit`）→ `end reason budget-reached exit 1 status PENDING notified sent`；帳本一筆 0.2794。實際花費 0.2794 > 預算 0.05，但只有 1 輪＝「預算＋約一個 turn」之內（第一輪含 skill 與工單載入）。 |
| B-6 | PASS | S 12:12:00 `--isolation worktree --credit api --max-budget-usd 3.92 --wait-started 30000`；D `[ct-worktree] id=bc5a600d… workorder=T0685 → created …/.bat-worktrees/BMad-Guide/T0685 branch=ct/T0685`（12:12:13）、同 id `pty:create … creditMode=api`；包裝程式 `start ctHome: true` → `end status DONE notified not-needed`（讀 `$CT_HOME` 那份工單，判斷 DONE = CT 主 checkout T0685 `status: DONE`；沒有誤送「需要協助」）；`--close-worker T0685 --delay-ms 10000 --worktree keep` → `close-worker result OK worktree keep`、12:14:15 關閉。worktree 之後由 CT 自己 `git worktree remove`（現在 `git worktree list` 無 T0685、分支 `ct/T0685` 保留），與 CT D1265 一致。 |
| B-7 | PASS | 金鑰樣式掃描（只計數）：D、S、`api-credit-ledger.json`、settings 的 `apiCreditWorker*` 鍵、本單擷取結果：`sk-ant-` 開頭樣式命中 **0**、長度 ≥ 90 的連續 key 字元樣式命中 **0**；S 裡沒有 `ANTHROPIC_API_KEY` 值、沒有 `BAT_REMOTE_TOKEN` 值（命中 0）。`bat_whoami`／`bat_get_state`／`bat_list_terminals` 回傳無 key 欄位。D 的 `creditMode=api` 共 9 行＝4 個 API 分頁 × 2（pty:create、credit worker created）＋T0682 拒絕 1 行；同期其他派工（T0682／T0683 改派、T0684 Renew、T0686、T0687、T0689、T0690、其他工作區 T0091～T0096、本單）的 `pty:create` 都沒有 `creditMode=api`。 |
| B-8 | P4-8、P4-5a PASS；P4-5（`credit-exhausted`）未跑 | P4-8（T0687）：S 12:27:34 舊 helper 帶 `--credit api` 只有 `invoke` 一行，沒有 `credit-worker`／`terminal-created`／`pty:create`（舊 helper 在本機參數檢查就結束，CT 記 exit 1 `Unknown option '--credit'`）；12:27:43 同一舊 helper `--agent default` → `f57c75ea` 一般分頁 exit 0。12:06:11 另有一次只帶 `--credit api` 的 invoke（CT 事前確認舊 helper 行為），同樣沒有建立。P4-5a（T0686）：12:16:40 `--agent default`、無 `--credit*`、`704f24ea` 一般分頁。P4-5 `credit-exhausted` 真 key 做不出來，CT 以紙上核對為準。 |
| B-9 | PASS（設計如此） | S 12:40:20 T0688 `--credit api --max-budget-usd 3.92`；`credit-worker created true maxBudgetUsd 3.92`；exit 0（12:40:22）；派工路徑不看剩餘（拒絕原因只有 not-ct-exec → not-claude → remote → disabled → no-key／auth-token，單元測試 `T1167 check order` PASS）。帳本 T0688 一筆 0.7653（= apiCost 0.765272）。調回 200 後剩餘 = 160 − 本期已用 3.1928 = 156.8072（同 B-3），與塔台算的值相同；之後沒有新的 API 派工，不需重算。 |
| B-10 | PASS（沒有漏判） | 見下方〈B-10 詳細〉。 |

### B-10 詳細

**① 單元測試**（`npx vitest run`，13:04）：
- `electron/__tests__/api-credit-worker-dispatch.test.ts` 30／30、`api-credit-worker-wrapper.test.ts` 24／24、`api-credit-pty.test.ts` 25／25、`api-credit-worker-w3.test.ts` 6／6、`src/lib/__tests__/credit-mode.test.ts` 15／15 → **100／100 PASS**。其中 auth-token 案例：`auth-token: an ANTHROPIC_AUTH_TOKEN would be inherited (W2 AUTH_TOKEN_INHERITED); the caller env is checked`、`auth-token / no-key thrown by PtyManager.create (the W2 guard) → refused, not thrown`、`no-key / auth-token through the real W2 checks → nothing spawned`、`buildPtyEnv … Q-1: an inherited non-empty ANTHROPIC_AUTH_TOKEN → AUTH_TOKEN_INHERITED, nothing spawned`；順序 `T1167 check order: not-ct-exec → not-claude → remote → disabled → no-key / auth-token`。
- 包裝程式與 helper：`scripts/__tests__/bat-p-worker.test.mjs`、`bat-terminal-credit.test.mjs` **35／35 PASS**。

**② env 來源（唯讀讀程式碼）**：分頁 env 只由 `buildPtyEnv` 組（`electron/pty-manager.ts:741-805`）＝ `inheritedEnv()`（host `process.env` 去掉 claude session 身分類，`:683-699`）＋ `agyOscEnv` ＋ **`customEnv`** ＋ locale ＋固定 BAT 值＋ `helperEnv`（只有 `BAT_*`）。`creditSpawnRefusal`（`:2170-2175`）同時檢查 `inheritedEnv()` 與**這個分頁實際拿到的 `customEnv`**，所以「會傳進分頁的來源」都被檢查到：
- **host `process.env`**：算（`:2173` 第一個條件；Terminal Server 的 env 由主行程 fork 繼承同一份）。
- **呼叫者 `customEnv`**：算。helper 派工在 `terminal-command-handlers.ts:819` 以 `opts.customEnv` 檢查，PTY 用的 `customEnvForPty` 只在其上加 `CT_WORKTREE*`（`:838`）與 `CT_RUN_MODE`（`:882`），不會多出別的來源；建立時 `createWithResult` 再以同一 customEnv 檢查一次（`pty-manager.ts:2280-2281`）。
- **工作區環境變數／全域（Settings）環境變數**：由 renderer 以 `mergeEnvVars(settings.globalEnvVars, workspace.envVars)`（`src/components/WorkspaceView.tsx:169`）併進 `customEnv`，用在「+」開的 API 終端（`:723`）與 ⏻ 重建已結束的分頁（`:1192`，帶 `creditModeCreateFields`）→ 經 `pty:create` 的 customEnv 被檢查，**會**觸發拒絕（分頁端是 `AUTH_TOKEN_INHERITED`）。主行程從不讀這兩組設定（`electron/` 中 `globalEnvVars|.envVars` 命中 0），所以 helper 派的 `--credit api` Worker **根本拿不到**工作區／全域環境變數 → 只在那裡設 `ANTHROPIC_AUTH_TOKEN` **不會**讓 `--credit api` 派工 exit 14 `auth-token`，但它也不會進那個 Worker 分頁，因此不是漏判（檢查的範圍＝實際傳進分頁的範圍）。
- ⏻ 重啟執行中的分頁（`:2775-2781`）與 Terminal Server recovery 重建（`:3037`）用的都是 `respawnCustomEnv(instance)`＝當初存的 customEnv，與新 shell 拿到的一致。
- 限制：本輪沒有以真 BAT 端對端驗 `auth-token`（CT U-93：A 改用替身 helper）。

### 遭遇問題

- 無產品問題。觀察（非 BAT 缺陷）：B-2 的「等 final 才關」延後路徑本輪沒被觸發（塔台都在包裝程式結束後才 `--close-worker`），只能以單元測試佐證；B-1 的分頁標題與 PTY 結束行無法從 BAT 日誌回讀（分頁已關、標題不記日誌），分別採 CT D1257 記錄與 S 的 `end` 事件。

### 互動紀錄

- [13:01] 開工；落點 C-0 PASS、無塔台補充段落。全程未提問。

### 落點檢查

- **結果**：PASS。C-0 `repo` = `better-agent-terminal`，`basename(REPO_ROOT)` = `better-agent-terminal`；C-1 工單在 REPO_ROOT 之下；C-3 `affects_files` 只有本工單（`_ct-workorders/` 排除）→ not applicable；C-2 工單無 `branch` 欄位（目前 `main`）。
- `BAT_WORKSPACE_ID`：`cc0afc4a-57e9-4f41-b2ed-a2d8bac9e36b`；`CT_MODE=yolo`、`CT_INTERACTIVE=0`、`CT_RUN_MODE` 未設定、`CT_HOME` 未設定。

### 修改檔案

- `_ct-workorders/T1168-api-credit-worker-acceptance.md`（只有本工單）。沒有改產品程式、設定或 BAT 檔案；沒有執行 `claude -p`／帶 key 的指令（API 額度 0）；只讀日誌、帳本、settings 的 `apiCreditWorker*` 鍵。暫存擷取腳本放在 session scratchpad，不在 repo。

### Commit

- 只 commit 本工單檔（`git commit --only`），hash 見 git log；沒有產品 commit、未 push。

### 完成狀態

- **status**：DONE
- **session_id**：e5759b19-babf-44ac-b980-dc40f609dc4d

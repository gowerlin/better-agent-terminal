---
schema_version: 1
schema_kind: workorder
id: T1177
title: "`v0.8.5-pre.3` 自動化實機驗收（A-62）：已安裝的 BAT 上跑 T1175 spec，驗 BUG-287（Codex 面板預設模型依帳號目錄）"
type: verification
status: DONE
created_at: "2026-12-22T15:08:31+0800"
started_at: "2026-12-22T15:09:09+0800"
updated_at: "2026-12-22T15:10:37+0800"
completed_at: "2026-12-22T15:10:37+0800"
session_ids:
  - "43b5b9f5-42b5-4c14-86c9-2e536df1f30a"
repo: better-agent-terminal
priority: P2
sizing: S
depends_on:
  - T1176
related:
  - "A-62（D1080 / D1081）：使用者「A-62：完成」= 已安裝 `0.8.5-pre.3`；塔台已核對安裝目錄 `resources/package.json` 與 helper 版號都是 `0.8.5-pre.3`"
  - "BUG-287（FIXED，T1176 `b9955010` → main `5c4cac39`）；spec `e2e/t1175-acceptance-pre2-models.spec.ts`（T1176 已改成依帳號目錄判斷，見檔頭註解）"
affects_files:
  - _ct-workorders/T1177-acceptance-0-8-5-pre-3-bug287.md
renew_count: 0
worker_question_timeout: 30
interaction:
  mode_hint: yolo
  interactive: false
  intervention_type: context-dependent
memory_overrides:
  - "🔴 只執行既有 spec，不改任何產品程式或測試檔；`git diff` 必須只有本工單。spec 本身若有問題（不是產品問題）→ 回報區寫明、標 PARTIAL，不在本單改 spec。"
  - "🔴 驗收的是**已安裝**的 `C:\\Program Files\\BetterAgentTerminal`（`0.8.5-pre.3`）：`BAT_E2E_EXECUTABLE` 指向安裝版 exe、`BAT_E2E_EXPECT_VERSION=0.8.5-pre.3`。spec 自己以隔離 runtime 起實例，🔴 不碰使用者正在用的 BAT（不關、不重開、不改它的 settings / 工作區）、不重裝。結束後確認沒有 `*t1175*` runtime 目錄與 `--runtime=e2e-t1175` 程序殘留。"
  - "🔴 真模型（花訂閱額度）只跑一次 `BAT_E2E_REAL_MODEL=1`；不複製、不印出、不記錄任何憑證檔或權杖，不 dump env。"
  - "🔴 公開 repo（D176）：回報區不寫家目錄路徑、客戶名、key；截圖留在 temp、不 commit。"
  - "🔴 yolo：問題依 ct-exec § Questions For Tower 問塔台，不問使用者。Git：只 commit 本工單。"
---

# T1177 — `v0.8.5-pre.3` 自動化實機驗收（A-62）

## 元資料

- **工單編號**：T1177
- **類型**：verification
- **狀態**：DONE
- **優先級**：P2
- **建立時間**：2026-12-22 15:08 (UTC+8)

## 背景

T1175 在 `0.8.5-pre.2` 上找到 BUG-287：設定「Codex 預設模型」留空時，Codex 面板新對話固定用 `gpt-6.3-astra`，ChatGPT 帳號不支援，第一則訊息就失敗。T1176 改成「分頁 `model` → Settings → 帳號目錄（codex home 的 `models_cache.json` 第一個可見模型）→ 內建 `gpt-6.3-astra`」，並更新了 T1175 spec 的斷言；T1176 用 worktree 打包版跑過，還沒對安裝版跑。`v0.8.5-pre.3` 已發佈，使用者已安裝（A-62）。

## 任務

在 main checkout 對安裝版跑 `e2e/t1175-acceptance-pre2-models.spec.ts` 兩次：

1. 無真模型：
   `BAT_E2E_EXECUTABLE="C:/Program Files/BetterAgentTerminal/BetterAgentTerminal.exe" BAT_E2E_EXPECT_VERSION=0.8.5-pre.3 npx playwright test e2e/t1175-acceptance-pre2-models.spec.ts`
2. 真模型：同上加 `BAT_E2E_REAL_MODEL=1`。

（main checkout 缺 `node_modules` 或 playwright 時，依專案慣例 `npm ci`，並在回報區記一行。）

## 驗收條件

- [x] A（安裝版號 = `0.8.5-pre.3`）PASS
- [x] C1 / C2：使用者 codex home 有帳號目錄時，新對話的預設模型是目錄第一個、清單中唯一選中、沒有「不在帳號清單」提示 —— BUG-287 的主要證據
- [x] D（真模型）：預設模型送一則最短訊息收到回覆、沒有 `not supported when using Codex with a ChatGPT account` —— BUG-287 的主要證據
- [x] C3 / C4、C1b～C3b、B1 / B2 逐項 PASS / FAIL / SKIP＋證據行
- [x] 回報區列兩次執行的 `N passed / failed / skipped`、耗時、真模型花費（看得到的話）、`t1175-results.json` 所在的 temp 資料夾描述
- [x] 沒有殘留程序 / 暫存 userData；`git status` 只有本工單
- [x] 回報區通過 D176 與金鑰檢查

---

## 回報區

### 完成狀態

- **狀態**：DONE
- **結論**：安裝版 `0.8.5-pre.3` 上 T1175 spec 兩次執行都 `3 passed`；BUG-287 的主要證據 C1 / C2 / D 全部 PASS（新對話預設 = 帳號目錄第一個 `gpt-6-luna`，真模型一回合收到 `OK`、沒有 ChatGPT 帳號不支援的錯誤）。
- **session_id**：43b5b9f5-42b5-4c14-86c9-2e536df1f30a

### 落點檢查

- 結果：PASS。C-0 `repo` = `better-agent-terminal`，`basename(REPO_ROOT)` = `better-agent-terminal` → PASS；C-1 工單在 REPO_ROOT 之下 → PASS；C-3 `affects_files` 只有 `_ct-workorders/` 下的本工單 → 不適用；C-2 無 `branch` 欄位。
- `BAT_WORKSPACE_ID`：`cc0afc4a-57e9-4f41-b2ed-a2d8bac9e36b`（只記錄）。`CT_MODE=yolo`、`CT_INTERACTIVE=0`、`CT_RUN_MODE` 未設、`CT_HOME` 未設（非 worktree）。
- main checkout 已有 `node_modules`（含 playwright），未跑 `npm ci`。安裝目錄 `resources/package.json` 版號 `0.8.5-pre.3`。

### 兩次執行摘要

| 執行 | 指令差異 | 結果 | 耗時（playwright / 指令總計） | 證據資料夾（`t1175-results.json` ＋截圖） |
|---|---|---|---|---|
| 1 無真模型 | `BAT_E2E_EXECUTABLE=…安裝版 exe` `BAT_E2E_EXPECT_VERSION=0.8.5-pre.3` | 3 passed / 0 failed / 0 skipped（D、B2 為 case 層 SKIP） | 8.0 s / 9 s | `%TEMP%\bat-t1175-shots\0.8.5-pre.3-20261222-150917\` |
| 2 真模型 | 同上加 `BAT_E2E_REAL_MODEL=1` | 3 passed / 0 failed / 0 skipped（11 個 case 全 PASS） | 18.3 s / 20 s | `%TEMP%\bat-t1175-shots\0.8.5-pre.3-20261222-150933\` |

真模型花費（只跑一次）：D（Codex `gpt-6-luna`）`totalCost` 0（訂閱，input 15,386 / output 5 tokens）；B2（Claude `claude-opus-5-6`）session `totalCost` US$0.336（`costBasis: list`，cache creation 42,016 tokens）。

### 逐項結果（證據行取自執行 2；執行 1 除 D / B2 為 SKIP 外結果相同）

| Case | 執行 1 | 執行 2 | 證據 |
|---|---|---|---|
| A | PASS | PASS | `app.getVersion() = 0.8.5-pre.3; expected 0.8.5-pre.3 (source env)` |
| C1 | PASS | PASS | settings `codexDefaultModel: null`；list source `["cache"]` → expected default `gpt-6-luna`（account catalog）；model button `</> gpt-6-luna`；saved tab model `gpt-6-luna` |
| C2 | PASS | PASS | `getSupportedModels` 2 筆 `["gpt-6-luna","gpt-5.6-luna"]` source cache；UI 清單 active 與 `✓ 已選` 都只有 `GPT-6-Luna`；hint shown: false |
| D | SKIP（未設 REAL） | PASS | turn end `completed`；status model `gpt-6-luna`；errors `[]`；reply contains "OK": true；6 s；截圖 `d-codex-reply.png` |
| C3 | PASS | PASS | account catalog：兩個模型 effort 都有 `max` → 保留；切到 `gpt-5.6-luna` 後 effort `max` = `codexEffortForModel` |
| C4 | PASS | PASS | 分頁存的 `gpt-6.3-astra` 不在目錄 → 顯示一行提示「此帳號的模型清單沒有 gpt-6.3-astra，送出可能失敗；請從清單選一個模型或到 Settings 改。」（只顯示、不改模型） |
| C1b | PASS | PASS | 空 CODEX_HOME：list source `["builtin"]` → default `gpt-6.3-astra` |
| C2b | PASS | PASS | builtin 18 筆，active / `✓ 已選` 只有 `GPT-6.3-Astra`；hint shown: false |
| C3b | PASS | PASS | `gpt-6.3-astra` 有 `persistent`；切到 `gpt-6.2-sol` → effort `low` = `codexEffortForModel`；codex 沒有寫入空 CODEX_HOME |
| B1 | PASS | PASS | Claude 清單 19 筆，含 `Opus 5.6 (1M)` / `Sonnet 5.6 (1M)` / `Opus 5.5 (1M)` / `Sonnet 5.5 (1M)` |
| B2 | SKIP（未設 REAL） | PASS | result `success`、errors `[]`、status model `claude-opus-5-6`、modelUsage 只有 `claude-opus-5-6`；5 s |

### 清理與殘留

- 每個 test teardown：Terminal Server pid alive after teardown: false、runtime userData removed: true（兩次執行共 6 個 runtime）；空 CODEX_HOME removed: true；workspace removed: true；執行 2 移除本次的 claude project 資料夾 1 個、codex rollout 檔 1 個（其他 session 的新檔 0 個，未動）。
- 事後另查：`%APPDATA%`、`%ProgramData%` 沒有 `*t1175*` 目錄，`%TEMP%` 沒有 `bat-e2e-t1175*`；命令列含 `e2e-t1175` 的程序 0 個。使用者正在用的 BAT 沒有被關閉、重開或改設定。
- `git status`：只有本工單。

### 變更檔案

- `_ct-workorders/T1177-acceptance-0-8-5-pre-3-bug287.md`（只有本工單；未改產品程式或測試檔）

### 遭遇問題

- 無。spec 沒有問題，不需修改。

### D176 與金鑰檢查

- 回報區路徑以 `%TEMP%` / `%APPDATA%` 表示，不含家目錄實際路徑、客戶名；未讀取、複製或印出任何憑證檔與權杖，未 dump env；截圖留在 temp、未 commit。提交前以 `sk-ant-`、`ghp_`、`github_pat_`、`AKIA`、`AIza`、`PRIVATE KEY`、`batcap.` 與家目錄樣式掃描本工單，0 命中。

### 互動紀錄

- [15:09] 開工：CT_MODE=yolo，無提問塔台。

### Commit

- 本工單一個 commit（見 `git log`，訊息含 T1177）；無產品 commit。

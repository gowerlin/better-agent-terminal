---
schema_version: 1
schema_kind: workorder
id: T1159
title: "PLAN-078：API 預整理工具組（tools/api-prep，五個用例）＋給使用者的學習指南（每個用例一個「在新的 API 額度分頁執行」片段的設定方法）"
type: implementation
status: DONE
repo: better-agent-terminal
priority: P2
sizing: M
isolation: worktree
created_at: "2026-12-20T16:41:57+08:00"
started_at: "2026-12-20T16:43:30+08:00"
updated_at: "2026-12-20T17:02:57+08:00"
completed_at: "2026-12-20T17:02:57+08:00"
depends_on: []
related:
  - "PLAN-078；D1003 / D1005（U-246：A、U-247：A、B、C、D、E）；D1001（A-51：未指定模型在 repo 根目錄一次「OK」USD 0.56）；T1146 實測（Haiku 空目錄約 USD 0.003～0.004、Batches 半價）"
affects_files:
  - tools/api-prep/**
  - tools/api-prep/__tests__/**
  - vite.config.ts
  - .gitignore
  - docs/api-prep-guide.md
  - docs/agent-guide/api-credit-mode.md
  - docs/agent-guide/README.md
  - _ct-workorders/T1159-api-prep-toolkit-and-guide.md
renew_count: 0
session_ids:
  - "f9fc68f9-60c2-4941-842c-3fe7ff6b037c"
deliverables:
  - path: "docs/api-prep-guide.md"
    summary: "API 預整理學習指南：五個用例的用途、片段設定步驟、輸出與花費估計、常見錯誤"
worker_question_timeout: 30
interaction:
  mode_hint: yolo
  interactive: false
  intervention_type: context-dependent
memory_overrides:
  - "🔴 這是開發者工具，不進安裝檔：放 `tools/api-prep/`（`package.json` `build.files` 不含 `tools/`，確認並在回報寫明）；不改 `src/`、`electron/`、`scripts/`（helper 白名單）、CLAUDE.md。測試要讓 vitest 收得到：若 `vite.config.ts` `test.include` 沒有涵蓋，只加一行 `tools/**/__tests__/**/*.test.mjs`（或等效）並說明；不得改其他測試設定。"
  - "🔴 產出位置（U-246：A）：一律寫到 repo 根目錄 `.api-prep/<YYYYMMDD-HHMMSS>-<用例>.md`（時間取系統時間）＋同名 `.meta.json`（模型、輸入 / 輸出 token、`total_cost_usd`、`apiKeySource`、耗時、輸入來源清單）；`.gitignore` 加 `.api-prep/`。🔴 不得把產出寫進追蹤檔。"
  - "🔴 只花 API 額度、不誤用訂閱：執行前檢查 `ANTHROPIC_API_KEY` 存在（= 在 BAT API 額度分頁裡）；不存在就停止並印出「請在 API 額度分頁執行（或加 --allow-subscription）」，exit 非 0。以 `claude -p --output-format stream-json --verbose` 讀 init 的 `apiKeySource`（不是 key 來源時停止、不寫結果）與 result 的花費。🔴 key 值絕不印出、不寫檔、不放命令列。"
  - "🔴 控制成本：材料由腳本收集後經 **stdin** 交給 `claude -p`，在**暫存空目錄**執行（不載入 repo 的 CLAUDE.md），預設 `--model claude-haiku-5-5`（用例 C、E 預設 `claude-sonnet-5-5`，可 `--model` 覆寫）；不給 claude 工具（以 CLI 支援的方式關閉工具，查 `claude --help` 確認旗標，查不到就在提示詞要求只依 stdin 回答並在回報說明）；送出前估算輸入 token，超過 `--max-input-tokens`（預設 150,000）就停止；每個用例支援 `--dry-run`（只印將送出的提示詞摘要、材料大小、估計 token 與估計花費，不呼叫 claude）。"
  - "🔴 Worker 沒有真 key：不得讀 `%LOCALAPPDATA%/bat-plan078/`、不得以任何 key 呼叫 API；驗證只做 `--dry-run` 與 mock（假的 `claude` 可執行檔或注入 spawn）；真跑交使用者（回報列步驟，塔台轉 A-n）。"
  - "🔴 公開 repo（D176）：提示詞、範例、指南不寫真名、家目錄（寫 `<使用者資料夾>`）、客戶 / 外部專案名；用例 B 的日誌送出前以 `src/lib/terminal-output-redaction.ts` 的 `redactTerminalSecrets`（或同等規則）遮罩，並把使用者家目錄路徑替換成 `<使用者資料夾>`。不 push、不發版。"
  - "🔴 yolo：問題依 ct-exec § Questions For Tower 問塔台，不問使用者。"
---

# T1159 — API 預整理工具組與學習指南（PLAN-078）

## 背景

使用者希望把 BAT 開發中「讀資料、篩日誌、整理背景」這類耗 token、不需要主力模型的前置工作，改在 BAT 的「API 額度分頁」以便宜模型先做成摘要檔（扣訂閱附送的 API 額度），塔台與 Worker 之後只讀摘要（省訂閱額度），並透過 BAT 片段「在新的 API 額度分頁執行」一鍵啟動；也要一份指南讓使用者學會自己設片段。A-51 實測：未指定模型、在 repo 根目錄執行，一次「OK」就花 USD 0.56（載入 CLAUDE.md 等約 11 萬 token）；T1146：Haiku 在空目錄約 USD 0.003～0.004。

## 任務

1. **共用執行器** `tools/api-prep/run.mjs`（純 Node、零新依賴）：依 memory_overrides 第 2～4 點組好「收集材料 → stdin 給 `claude -p` → 寫 `.api-prep/` → 印花費」的流程；共用參數 `--model`、`--dry-run`、`--max-input-tokens`、`--allow-subscription`、`--out-dir`。
2. **五個用例**（各一個入口，例 `node tools/api-prep/run.mjs workorder T1160`，命名自訂、指南寫清楚）：
   - **A 工單開工前程式盤點**（`workorder <T####>`）：讀工單（frontmatter `affects_files`、任務、memory_overrides）、展開 `affects_files` 列出存在的檔與大小、`git grep` 工單提到的函式 / 檔名的位置（只取命中行附近幾行）、相關 `docs/agent-guide/*.md` 節標題；請模型產出「給 Worker 的開工摘要」：相關檔案與函式、既有規則（🔴）、可能的衝突點、建議先讀的順序。輸出檔名含工單 ID。
   - **B PLAN-067 週清查日誌預篩**（`logs [--since <日期>]`）：讀 `%APPDATA%/BetterAgentTerminal/Logs/` 的 `debug-*.log`、`bat-scripts*.log`（預設上次清查 `PLAN-067` frontmatter `last_review_at` 之後）；本機先以 regex 統計 ERROR / WARN / `[main-stall]` / `[renderer-longtask]` / `launch-suspect` / `ask-invalid-input` 等樣式（次數＋首末時間），只把統計表與每類少量樣本行（遮罩後）送模型；產出「清查預篩報告」：異常類別、趨勢、建議深查項目。
   - **C 更版重點初稿**（`release-notes [--from <tag>]`）：`git log <上一個 v0.x tag>..HEAD`，排除標題結尾 `(ct)` 的塔台記帳與 `merge(ct)`（`fix(ct): …` 保留），附上相關工單回報區〈結果摘要〉；依 `_ct-workorders/_local-rules.md`〈更版重點（Release notes）必寫〉的格式產出繁中草稿（新增 / 修正 / 更新 / 已知事項）。
   - **D 決策 / 歸檔批次摘要**（`summarize <glob 或決策範圍>`）：多份文件各自獨立摘要；筆數多時用 **Message Batches API**（Node `fetch`，key 從 env 讀、不印；輪詢間隔 ≥ 30 s、可中斷後以 batch id 續取）以半價處理，少量時逐筆 `claude -p`；產出一份彙整 md。範例情境：「決策日誌 D110～D118 有索引無詳細紀錄」可從當時的工單 / commit 補摘要（只產草稿，不改決策日誌）。
   - **E 收單前 diff 預審**（`review <branch> [--base main]`）：`git diff <merge-base>..<branch>`（排除 `_ct-workorders/**`、lock 檔），請模型列「可能的問題清單」（正確性、回歸風險、與工單範圍不符、缺測試），每條附檔案:行；明確標示這只是第一輪、塔台仍需複核。
3. **測試**（`tools/api-prep/__tests__/`）：材料收集（假 git / 假檔案樹）、`(ct)` 排除規則、日誌 regex 統計與遮罩（家目錄、金鑰樣式）、token 估算與上限停止、沒有 `ANTHROPIC_API_KEY` 時停止、`apiKeySource` 不符時不寫結果、`--dry-run` 不呼叫 claude、`.meta.json` 形狀、Batches 流程（mock fetch：建立 → 輪詢 → 取結果、中斷續取）。
4. **學習指南** `docs/api-prep-guide.md`（繁中、給人看）：
   - 一句話原理（預整理＝便宜模型先讀、主力只讀摘要；為什麼扣 API 額度；為什麼要空目錄＋指定模型，附 A-51 的 USD 0.56 例子）。
   - 前置：Settings 存 key、確認 Console 有月上限（A-50）。
   - **每個用例一節「建立片段」逐步教學**：在 BAT 片段面板按「＋」→ 標題（建議名稱）→ 格式「純文字」→ 雙擊「在新的 API 額度分頁執行」→ 是否勾「限定此工作區」（建議勾，因為指令依 repo 路徑）→ 內容（可直接複製的一行指令，含 `cd` 到 repo 與預設參數）；要改參數時怎麼改；`--dry-run` 先試。
   - 每個用例：何時用、輸入、輸出檔在哪、怎麼交給塔台 / Worker（例：開工單時在工單寫「預整理摘要：`$CT_HOME/.api-prep/…`」）、一次大約花多少（依 Haiku / Sonnet 單價與典型輸入量估算，標明是估計）。
   - 確認扣的是 API 額度（`.meta.json` 的 `apiKeySource`、Console）、常見錯誤（不在 API 分頁、超過上限、Batches 等很久）。
   - 指南放進 frontmatter `deliverables`（依 CT 規則 `docs/api-prep-guide.md` 可列）。
5. **docs**：`api-credit-mode.md` 加一節「API 預整理（T1159）」指向指南與工具位置；`docs/agent-guide/README.md` 索引補一行。
6. commit 到 `ct/T1159`。

## 驗證

- `npm run test:unit` 全過（含新測試）；`npm run typecheck` = 0、`npm run typecheck:electron` = 0（確認未受影響）。
- 五個用例在本 repo 各跑一次 `--dry-run`（日誌用例在 Worker 機器上能讀到就跑，讀不到就以測試樣本），回報附每個的「材料大小、估計 token、估計花費」。
- 確認 `.api-prep/` 被 gitignore、`tools/` 不在安裝檔（`build.files`）。
- 回報區寫 `base_sha` / `validated_sha` / `head_sha`；列出給使用者的真跑步驟（建片段 → 在 API 分頁真跑一個用例 → 看 `.meta.json` 的 `apiKeySource` 與花費 → Console 對帳），塔台轉 A-n。

---

## 回報區

### 完成狀態

- **狀態**：DONE
- **完成時間**：2026-12-20T17:02:57+08:00
- **session_id**：f9fc68f9-60c2-4941-842c-3fe7ff6b037c

### 結果摘要

新增開發者工具 `tools/api-prep/`（純 Node、零新依賴）與學習指南 `docs/api-prep-guide.md`。`node tools/api-prep/run.mjs <用例>` 有五個用例：`workorder <T####>`（A 開工前盤點）、`logs`（B PLAN-067 日誌預篩）、`release-notes`（C 更版重點初稿）、`summarize <glob>… | D###-D###`（D 批次摘要；≥ 4 份且有 key 時走 Message Batches API 半價，Ctrl+C 保留 batch、`--resume-batch <id>` 續取）、`review <branch>`（E 收單前 diff 預審）。共用 `--dry-run`、`--model`、`--max-input-tokens`（預設 150,000）、`--max-budget-usd`（預設 1）、`--allow-subscription`、`--out-dir`、`--repo`、`--claude`。

- 只花 API 額度：真跑前沒有 `ANTHROPIC_API_KEY` → 印「請在 API 額度分頁執行（或加 --allow-subscription）」、exit 4；讀 `claude -p --output-format stream-json --verbose` 的 `system/init` `apiKeySource`，不是 `ANTHROPIC_API_KEY` 就立刻結束 claude、不寫結果（exit 5）。key 不印、不寫檔、不放命令列（claude 從 env 繼承；Batches 只放請求標頭）。
- 控制成本：材料經 stdin、在暫存空目錄執行，加 `--bare`（只認 API key、不載 CLAUDE.md / hooks / 外掛 / 自動記憶）與 `--tools ""`（旗標以 `claude --help`〈2.1.345〉確認）、`--system-prompt-file`（短系統提示）、`--no-session-persistence`、`--strict-mcp-config`、`--disable-slash-commands`、`--max-budget-usd`。預設 `claude-haiku-5-5`，C、E 預設 `claude-sonnet-5-5`。`--allow-subscription` 時不加 `--bare`（要能用登入）。
- 產出：`<repo>/.api-prep/<YYYYMMDD-HHMMSS>-<用例>.md`＋同名 `.meta.json`（`model`、`input_tokens` / `output_tokens`、`total_cost_usd`、`apiKeySource`、`duration_ms`、`sources`、`redactions` 等）；`.gitignore` 加 `.api-prep/`。
- 去識別化：送出的材料一律經 `redactSecrets`（`src/lib/terminal-output-redaction.ts` `redactTerminalSecrets` 的 JS 複本，測試以同樣本比對兩者）並把家目錄換成 `<使用者資料夾>`；`logs` 只送本機統計表與每類最多 3 行遮罩後的樣本。
- docs：`api-credit-mode.md` 新增「API 預整理（T1159）」節（用途、必守規則、唯一實作、已知限制、驗證）；`docs/agent-guide/README.md` 索引加一行指向指南。

### 修改檔案

- 新增：`tools/api-prep/run.mjs`、`tools/api-prep/lib/{common,pipeline,batches,redact,glob}.mjs`、`tools/api-prep/usecases/{workorder,logs,release-notes,summarize,review}.mjs`、`tools/api-prep/__tests__/{common,redact,run,logs,summarize}.test.mjs`＋`_helpers.mjs`、`_fake-claude.mjs`（測試輔助，不是測試檔）、`docs/api-prep-guide.md`
- 修改：`vite.config.ts`（`test.include` 只加一行 `'tools/**/__tests__/**/*.test.mjs'`，原本沒有涵蓋 `tools/`；其他測試設定未動）、`.gitignore`（`.api-prep/`）、`docs/agent-guide/api-credit-mode.md`、`docs/agent-guide/README.md`
- 未動：`src/`、`electron/`、`scripts/`、CLAUDE.md、`package.json`

### 驗證

| 項目 | 結果 |
|---|---|
| `npm run test:unit` | PASS：678 files passed / 2 skipped，11,987 tests passed / 49 skipped（含新增 5 檔 65 tests） |
| `npm run typecheck` | 0 |
| `npm run typecheck:electron` | 0 |
| `npx vite build` | PASS（exit 0） |
| `.api-prep/` 被 gitignore | `git check-ignore -v .api-prep/x.md` → `.gitignore:59:.api-prep/` |
| `tools/` 不在安裝檔 | `package.json` `build.files` 只有 `dist/**`、`dist-electron/**`、`node_modules/**` 白名單與 `assets/icon*`，沒有 `tools/`；`extraResources` 也沒有 |
| 金鑰樣式掃描 | `grep -E "sk-ant-[A-Za-z0-9_-]{20,}"` 於 `tools/`、指南、api-credit-mode.md = 0（測試的假 key 在執行時組字串） |
| claude 旗標實測（無 key、零花費） | 以工具的參數清單啟動 `claude -p`（env 去掉 `ANTHROPIC_*`，`--bare` 不讀 OAuth）：旗標全部被接受；`system/init` `tools=[]`、`apiKeySource=none`、result `is_error=true`「Not logged in」、`total_cost_usd=0`。真跑時工具會在 `apiKeySource=none` 這行就停止 |

測試涵蓋：材料收集（假 git repo、假檔案樹）、`(ct)` 排除規則（`fix(ct)` 保留、`merge(ct)` 排除）、日誌樣式統計 / 時間範圍 / 遮罩（家目錄、金鑰樣式）、token 估算與上限停止、沒有 key 停止且不呼叫 claude、`apiKeySource` 不符時結束 claude 且不寫結果、claude 錯誤不寫結果、`--dry-run` 不呼叫 claude、`.meta.json` 形狀、Batches 流程（mock fetch：建立 → 輪詢 → 取結果、中斷續取、API 錯誤、預算上限）、遮罩複本與 TypeScript 版一致。假 claude 是 `tools/api-prep/__tests__/_fake-claude.mjs`（`API_PREP_CLAUDE` 指向 `.mjs` 時以 node 執行）。

### 五個用例的 `--dry-run`（本 repo、Worker 機器）

| 用例 | 指令 | 材料大小 | 估計輸入 token | 估計花費 |
|---|---|---|---|---|
| A | `workorder T1159` | 78.2 KiB（工單、affects_files、19 個識別字 git grep、12 份 docs 節標題） | ≈ 24,918 | ≈ USD 0.0037（Haiku，假設輸出 2,500） |
| B | `logs`（讀到 Worker 機器的 14 個日誌檔、211,182 行，範圍內 38,820 行；起點 PLAN-067 `last_review_at`） | 4.2 KiB（只有統計表＋樣本） | ≈ 1,888 | ≈ USD 0.0012（Haiku，假設輸出 2,000） |
| C | `release-notes`（`v0.8.4-pre.1..HEAD`，83 個 commit 排除塔台記帳後 61 個、14 張工單〈結果摘要〉） | 26.8 KiB | ≈ 9,156 | ≈ USD 0.048（Sonnet，假設輸出 3,000） |
| D | `summarize D110-D118`（9 份，無 key 所以顯示 claude -p 逐份；有 key 時走 Batches） | 9 份各 3.8～7.6 KiB | ≈ 19,338（合計） | ≈ USD 0.0055（Haiku 逐份；Batches 約一半） |
| E | `review main --base main~5` | 11.6 KiB | ≈ 4,027 | ≈ USD 0.038（Sonnet，假設輸出 3,000） |

估計值：token 為離線粗估，花費依 `src/lib/model-pricing.ts` 單價；實際以 `.meta.json` 的 `total_cost_usd` 為準。

### 給使用者的真跑步驟（塔台轉 A-n）

1. 照 `docs/api-prep-guide.md`〈建立片段〉建一個片段，例如標題「預整理：日誌清查」、格式「純文字」、雙擊「在新的 API 額度分頁執行」、勾「限定此工作區」、內容 `cd "<repo 路徑>"; node tools/api-prep/run.mjs logs`（建議先用便宜的 `logs` 或 `workorder T####`）。
2. 雙擊片段：BAT 開一個帶「API」徽章的新分頁並執行；終端最後印出輸出路徑與「花費：USD …（apiKeySource=ANTHROPIC_API_KEY；…）」。
3. 打開 `.api-prep/<時間>-logs.meta.json`：確認 `apiKeySource` 是 `ANTHROPIC_API_KEY`、`model` 是 `claude-haiku-5-5`、`total_cost_usd` 在指南估計的量級（`logs` 約 USD 0.001～0.003）。
4. 到 Anthropic Console 的 Usage 對帳：同時段同模型的用量與 `.meta.json` 一致，且訂閱用量沒有增加。
5. （選）在一般分頁執行同一指令，確認會停止並印「請在 API 額度分頁執行（或加 --allow-subscription）」、exit 4、沒有寫檔。
6. （選）`summarize` 有 ≥ 4 份文件時會走 Message Batches API：確認可等候完成，或 Ctrl+C 後以 `--resume-batch <id>` 續取。

### Commit

- 產品：`d4585719` `feat: API prep toolkit tools/api-prep and learning guide (T1159, PLAN-078)`（`ct/T1159`）
- `branch`：`ct/T1159`
- `base_sha`：`2eb7f3a50a5d5c4da9009822aedf408e8a1d2bba`
- `validated_sha`：`d4585719ad601c55463f1f6b4f6c8b4208a51589`（全套驗證在提交前的工作目錄執行，內容與此 commit 相同；提交後在此 SHA 重跑 `vitest run tools/api-prep` 65 passed）
- `head_sha`：`d4585719ad601c55463f1f6b4f6c8b4208a51589`
- worktree `git status --porcelain` 為空；未 push

### 著陸檢查

- PASS。C-0：`repo` = `better-agent-terminal`，`basename "$CT_HOME"` = `better-agent-terminal`。C-1：工單在 `$CT_HOME/_ct-workorders/` 下。C-3：`tools/api-prep/**` 等為新建（祖先 repo 根目錄存在），`vite.config.ts`、`.gitignore`、docs 存在。C-2：工單沒有 `branch` 欄位。
- `CT_HOME` 已設定（worktree），`CT_WORKTREE_BRANCH` = `ct/T1159`；`BAT_WORKSPACE_ID` = `cc0afc4a-57e9-4f41-b2ed-a2d8bac9e36b`（只記錄）。
- 依賴：worktree 沒有 `node_modules`，依 CLAUDE.md 跑 `npm ci` 後執行驗證。

### 偏離與決定

- 工具關閉：用 `--tools ""`（`claude --help` 有此旗標，「"" for none」），另加 `--bare`；系統提示也要求只依 stdin 回答。
- 遮罩：工具用 plain `node` 執行、不載 TypeScript，所以 `redact.mjs` 是 `redactTerminalSecrets` 的複本（工單允許「或同等規則」）；`redact.test.mjs` 以 12 組樣本比對兩者一致，避免漂移。
- 片段指令用 `cd "<repo 路徑>"; node …`（`;` 在 PowerShell 7 / bash / zsh 都可用；cmd.exe 不行，指南已註明）。repo 根目錄預設取目前目錄的 git 根目錄，取不到時用腳本所在的 repo。
- `logs` 樣式依 Worker 機器實際日誌調整：`bat-scripts` 的 `result` 多為 `unchanged` / `ok` / `started` / `held` / `pending …`，只把非 null 的 `error`、`failed` / 大寫錯誤碼（`NOT_FOUND` 等）、失敗事件名與非 0 的 exit 算失敗；排除 `crashDumps path` 與「not a crash」。測試過程中發現熱門訊息先把數字換成 `#` 會拆斷金鑰樣式而漏遮，已改成先遮罩再分組（有測試）。
- 額外加的保護：`--max-budget-usd`（交給 claude -p；Batches 以最壞情況估算比較）、`--timeout-min`、Windows 只有 npm `claude.cmd` 時提示以 `--claude` 指定 `claude.exe`（不經 shell 執行 `.cmd`）。
- 輸出檔名：同一秒重複執行加 `-2`、`-3`，不覆寫。

### 遭遇問題

- 無阻塞問題。Worker 沒有 key，所有驗證只用 `--dry-run`、假 claude 與 mock fetch；沒有讀 `%LOCALAPPDATA%/bat-plan078/`，沒有以任何 key 呼叫 API。

### 後續建議

- 使用者真跑一個用例後（上方步驟），可依實際 `total_cost_usd` 更新指南的花費估計。
- `logs` 的 `LOG_CATEGORIES` 在新增診斷字串時要同步（已寫進 api-credit-mode.md〈已知限制〉）。

### 互動紀錄

- [16:43] 開工；無提問（yolo，範圍內決定自行處理，見〈偏離與決定〉）。

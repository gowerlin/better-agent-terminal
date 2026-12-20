---
schema_version: 1
schema_kind: workorder
id: T1162
title: "PLAN-078 W6：Message Batches 批次執行器做成安裝檔內附的 helper（bat-batch.mjs），在 API 額度分頁對一組檔案或 jsonl 批次送 Batches，結果寫到工作目錄"
type: implementation
status: DONE
repo: better-agent-terminal
priority: P2
sizing: M
isolation: worktree
created_at: "2026-12-20T17:49:01+08:00"
started_at: "2026-12-20T17:52:07+08:00"
updated_at: "2026-12-20T18:08:11+08:00"
completed_at: "2026-12-20T18:08:11+08:00"
session_ids:
  - "28ff57be-effa-4ab4-a722-621cf98ecfc8"
depends_on: []
related:
  - "PLAN-078；T1146 回報區〈二、C. 重複／批次工作的快捷〉Batches 形態；T1159 `tools/api-prep/lib/batches.mjs`（開發者工具版 Batches 流程）；U-245（W5、W6 依序，D1002）；D1020"
affects_files:
  - scripts/bat-batch.mjs
  - scripts/_bat-batches.mjs
  - scripts/__tests__/**
  - scripts/build-server-bundle.mjs
  - scripts/verify-helper-bundle.js
  - package.json
  - tools/api-prep/lib/batches.mjs
  - tools/api-prep/**
  - docs/api-prep-guide.md
  - docs/agent-guide/api-credit-mode.md
  - docs/agent-guide/README.md
  - CLAUDE.md
  - _ct-workorders/T1162-batch-runner-helper.md
renew_count: 0
worker_question_timeout: 30
interaction:
  mode_hint: yolo
  interactive: false
  intervention_type: context-dependent
memory_overrides:
  - "🔴 開工前先讀塔台補充的「API 預整理摘要」（`$CT_HOME/.api-prep/` 下 `workorder` 用例對本單的輸出，路徑見〈塔台補充〉），當作程式盤點起點；摘要只是參考，以實際程式為準。"
  - "🔴 唯一實作：Batches 流程（建立 → 輪詢 → 取結果、中斷續取、預算上限、錯誤處理）只能有一份。放在 `scripts/_bat-batches.mjs`（零依賴、可被 helper 與 `tools/api-prep` 共用），`tools/api-prep/lib/batches.mjs` 改為使用它（或薄轉接），`tools/api-prep` 既有測試照舊全過。"
  - "🔴 新 helper 要進安裝檔：照 CLAUDE.md「Packaging / Release 前置檢查」——`package.json` `build.extraResources` 的 scripts `filter` 與 `scripts/build-server-bundle.mjs` `serverBundleHelperScripts` **兩處都加**（逐一列檔名，不用萬用字元），跑 `npm run verify:helpers`。"
  - "🔴 只花 API 額度、key 不外洩：沿用 T1159 規則——沒有 `ANTHROPIC_API_KEY` 就停止（exit 非 0，印「請在 API 額度分頁執行」）；key 只放 HTTP 標頭，不印、不寫檔、不放命令列、不寫日誌；helper 的 bat-scripts.log 只記 batch id、筆數、結果與花費，不記內容與 key。"
  - "🔴 不改 BAT 主程式（`src/` / `electron/`）：這張只做 helper＋文件；BAT 畫面入口（例如面板按鈕）不在本單。CLAUDE.md 目前 99,984 字元，若要加一行，總數仍須 ≤ 100,000，不夠就精簡 PLAN-078 小節非 🔴 文字（原文留 docs）；沒必要就不改 CLAUDE.md。"
  - "🔴 Worker 沒有真 key：不得讀 `%LOCALAPPDATA%/bat-plan078/`、不得以任何 key 呼叫 API；驗證只用 mock fetch 與 `--dry-run`；真跑轉使用者 A-n。公開 repo（D176）：回報區與 commit 不寫家目錄。不 push、不發版。"
  - "🔴 yolo：問題依 ct-exec § Questions For Tower 問塔台，不問使用者。"
---

# T1162 — Message Batches 批次執行器 helper（PLAN-078 W6）

## 背景

PLAN-078 W0～W5 與 API 預整理工具（T1159，`tools/api-prep/`，只在 repo 內）已發佈（`v0.8.4-pre.3`）並經使用者真 key 確認（A-51～A-53）。T1159 的 `summarize` 用例已有 Message Batches 流程，但那是 repo 內的開發者工具；W6 要讓**安裝版 BAT 的使用者**也能在 API 額度分頁對一批檔案送 Batches（半價、可等候、可續取），並能做成片段「在新的 API 額度分頁執行」一鍵啟動。

## 任務

1. **共用流程** `scripts/_bat-batches.mjs`：把 `tools/api-prep/lib/batches.mjs` 的流程搬過來成為唯一實作（API 版本標頭、輪詢間隔 ≥ 30 s、`--resume <batch id>` 續取、Ctrl+C 保留 batch 並印續取指令、預算上限以最壞情況估算、HTTP 錯誤碼對應訊息）；`tools/api-prep` 改用它。
2. **helper** `scripts/bat-batch.mjs`（`"${BAT_HELPER_NODE:-node}" "$BAT_HELPER_DIR/bat-batch.mjs" …`）：
   - 輸入：`--files <glob…>`（每檔一筆）或 `--jsonl <檔>`（每行 `{ id?, prompt | content }`）；`--prompt-file <檔>` 共同指示；`--model`（預設 `claude-haiku-5-5`）、`--max-tokens`、`--max-budget-usd`（預設 1）、`--dry-run`、`--resume <id>`、`--out-dir`（預設 `<cwd>/.bat-batches/<YYYYMMDD-HHMMSS>/`，時間取系統）。
   - 輸出：`results.jsonl`（每筆 id、狀態、文字、token）、`summary.md`（彙整，給人看）、`meta.json`（batch id、筆數、成功 / 失敗、模型、token、估計花費）。
   - 輸入送出前經遮罩（沿用 T1159 的 `redact`，同一份規則）並把家目錄換成 `<使用者資料夾>`；`--dry-run` 只印筆數、估計 token 與花費。
3. **打包**：兩處 helper 清單＋`verify:helpers`；`verify-helper-bundle.js` 若需要逐檔列出也加。
4. **測試**：`scripts/__tests__/`（vitest 收得到的位置）：參數解析、沒有 key 停止、dry-run 不呼叫網路、mock fetch 的建立 → 輪詢 → 取結果、續取、預算上限、HTTP 錯誤、輸出三個檔的形狀、遮罩、日誌不含 key / 內容；`tools/api-prep` 測試照舊全過。
5. **文件**：`docs/api-prep-guide.md` 加一節「安裝版也能用：bat-batch」與一個片段設定範例（例：把某資料夾的 md 逐份摘要）；`api-credit-mode.md` 加「Batches 批次執行器（W6 / T1162）」；README 索引補一行（如需要）。
6. commit 到 `ct/T1162`。

## 驗證

- `npm run typecheck` = 0、`npm run typecheck:electron` = 0、`npx vite build` 成功、`npm run test:unit` 全過、`npm run verify:helpers` 通過。
- 本 repo 以 `--dry-run` 對一組實際檔案（例：`_ct-workorders/_archive/workorders/` 的 10 份）跑一次，回報筆數 / 估計 token / 估計花費。
- 回報區寫 `base_sha` / `validated_sha` / `head_sha`；列出給使用者的真跑步驟（建片段 → API 分頁真跑一小批 → 看 `meta.json` 與 Console），塔台轉 A-n。

## 塔台補充（派工前：API 預整理摘要）

- 使用者 2026-12-20 17:51 在 API 額度分頁跑 `node tools/api-prep/run.mjs workorder T1162`（A-55）：`claude-haiku-5-5`、`apiKeySource: ANTHROPIC_API_KEY`、USD 0.012。
- 摘要：`$CT_HOME/.api-prep/20261220-175123-workorder-T1162.md`（主 checkout，gitignore；worktree 內沒有這個檔，請用 `$CT_HOME` 讀）。六節：一句話、相關檔案與函式、既有規則（🔴）、可能的衝突點、建議先讀的順序、材料不足之處。
- 先讀摘要當盤點起點，再以實際程式核對；回報區加一節〈預整理摘要的幫助〉：摘要哪些內容正確可用、哪些有誤或缺漏、大約省了多少讀檔（給 PLAN-078 評估這個流程用）。

---

## 回報區

### 完成狀態

- **狀態**：DONE
- **branch**：`ct/T1162`
- **base_sha**：`25293973a4669e90a2b5a75eb365b7d4d0a1cb8e`
- **validated_sha**：`f4376e924d7c851d089fd5d4c6fbd164ce9c035e`（全部關卡在這個 HEAD 重跑一次；第一次是在 commit 前的工作樹跑，內容相同）
- **head_sha**：`f4376e924d7c851d089fd5d4c6fbd164ce9c035e`
- **session_id**：28ff57be-effa-4ab4-a722-621cf98ecfc8

### 落點檢查

- 結果：PASS。C-0 `repo`=`better-agent-terminal`、`basename "$CT_HOME"`=`better-agent-terminal`；C-1 工單在 `$CT_HOME/_ct-workorders/` 下；C-3 `affects_files` 的既有路徑都在 worktree；C-2 不適用（工單沒有 `branch`）。
- `CT_HOME` 已設定、`CT_WORKTREE_BRANCH`=`ct/T1162`、`BAT_WORKSPACE_ID`=`cc0afc4a-57e9-4f41-b2ed-a2d8bac9e36b`、`CT_MODE`=yolo、`CT_INTERACTIVE`=0、`BAT_REMOTE_TOKEN` 已設定。
- worktree 沒有 `node_modules`：依專案慣例 `npm ci` 後再跑關卡（CLAUDE.md「Packaging / Release 前置檢查」）。

### 結果摘要

1. **共用流程** `scripts/_bat-batches.mjs`（零依賴）：Batches 唯一實作——API 版本標頭、`createBatch` / `getBatch` / `getResults` / `pollBatch`（≥ 30 s，`resumeCommand` 由呼叫者給）、續取紀錄 `<out-dir>/.batches/<id>.json`、`indexResults`（多記 `errorType`，不存錯誤訊息）、`httpErrorHint`（400 / 401 / 403 / 404 / 413 / 429 / 5xx / 529）、最壞情況預算 `batchCost` 與結果統計 `tallyResults`（每筆分別計價 × 0.5）。為了「同一份規則」，T1159 的遮罩（`redactSecrets` / `replaceHomePaths` / `sanitize`）、glob、token / 花費估算（`model-pricing.ts` 的複本）與時間戳也一起搬進來。
2. **tools/api-prep 改用它**：`lib/batches.mjs` 變成轉接（`BatchError` → `PrepError`、本工具的續取指令）；`lib/redact.mjs`、`lib/glob.mjs`、`common.mjs` 的估算與時間戳只轉出；`usecases/summarize.mjs` 改用 `tallyResults`。`tools/api-prep` 既有測試全部未改、全過。
3. **helper** `scripts/bat-batch.mjs`：`--files <glob…>`（取到下一個 `--` 選項，可重複）／`--jsonl`（`{ id?, prompt | content }`）、`--prompt-file`、`--model`（預設 `claude-haiku-5-5`）、`--max-tokens`（2048）、`--max-budget-usd`（1）、`--max-input-tokens`、`--max-items`、`--poll-interval`、`--out-dir`（預設 `<cwd>/.bat-batches/<YYYYMMDD-HHMMSS>/`，系統時間）、`--dry-run`、`--resume <id>`（不帶 `--out-dir` 時在 `<cwd>/.bat-batches/*/` 找）。輸出 `results.jsonl` / `summary.md` / `meta.json`；沒有 key → exit 4（「請在 API 額度分頁執行…」）；Ctrl+C 保留 batch 並印續取指令；部分失敗 exit 6。日誌（`_bat-logger.mjs`，script `bat-batch`）只記事件、模式、batch id、筆數、成功 / 失敗、花費估計、結束碼、HTTP 狀態。
4. **打包**：`package.json` `build.extraResources` scripts filter 與 `serverBundleHelperScripts` 都加 `bat-batch.mjs`、`_bat-batches.mjs`；`verify-helper-bundle.js` 的必要清單加 `bat-batch.mjs`；`npm run verify:helpers` → 9 個 helper、閉包完整。
5. **文件**：`docs/api-prep-guide.md` 新增「安裝版也能用：bat-batch」（片段範例：資料夾 md 逐份摘要，bash 與 PowerShell 兩種內容）；`docs/agent-guide/api-credit-mode.md` 新增「Batches 批次執行器（W6 / T1162）」並更新 T1159 節的唯一實作表與遮罩規則句；`docs/agent-guide/README.md` 索引補一句。CLAUDE.md 未改（沒必要）。

### 設計決定（範圍內，依 yolo 自行裁定）

- **遮罩 / glob / 估算一起搬進 `_bat-batches.mjs`**：helper 要進安裝檔，不能 import `tools/`；新開 `_bat-redact.mjs` 不在 `affects_files`。放在同一個共用檔、`tools/api-prep` 轉出，遮罩規則仍只有一份 JS 複本（`redact.test.mjs` 照舊與 TypeScript 版比對）。
- **單價不明的模型**：helper 停止（exit 3），因為無法以 `--max-budget-usd` 檢查；`tools/api-prep` 維持原行為（不檢查、照送），判斷留在呼叫端。
- **檔名標籤**：dry-run 實測 `T0284-impl-plan007-ssh-tunnel-and-reconnect.md`（43 字、含大小寫與數字）被 `server-token` 規則遮成 `[REDACTED:server-token].md`。送出的 `<material label>` 照規則遮罩；本機輸出與畫面上的標籤只換家目錄，讓使用者對得上檔名（有測試）。
- **輸出不進版控**：預設位置第一次建立時寫 `.bat-batches/.gitignore`（`*`），不改任何專案的 `.gitignore`。

### 變更檔案

- 新增：`scripts/_bat-batches.mjs`、`scripts/bat-batch.mjs`、`scripts/__tests__/bat-batch.test.mjs`
- 修改：`package.json`、`scripts/build-server-bundle.mjs`、`scripts/verify-helper-bundle.js`、`scripts/__tests__/server-bundle-helpers.test.mjs`（清單 7 → 9、staging 目錄 `bat-batch.mjs --help` 能解析 import）、`scripts/__tests__/dev-deploy-headless.test.mjs` / `verify-packaged-native.test.mjs`（同步清單與「9 runtime helper(s)」）、`tools/api-prep/lib/{batches,common,glob,redact}.mjs`、`tools/api-prep/usecases/summarize.mjs`、`docs/api-prep-guide.md`、`docs/agent-guide/api-credit-mode.md`、`docs/agent-guide/README.md`

### 驗證

| 關卡 | 結果（HEAD `f4376e92`） |
|---|---|
| `npm run typecheck` | 0 |
| `npm run typecheck:electron` | 0 |
| `npx vite build` | 成功 |
| `npm run test:unit` | 683 檔通過、2 skipped；12,068 tests 通過、44 skipped |
| `npm run verify:helpers` | OK（9 個 helper、與 server bundle 同一組、閉包完整） |
| `tools/api-prep/__tests__` | 照舊全過（測試檔未改） |
| 原則 5：`git grep -E "sk-ant-[A-Za-z0-9_-]{20,}" -- scripts tools docs` | 0 筆 |

- 新測試 `scripts/__tests__/bat-batch.test.mjs`（20 項）：參數、沒有 key 停止且不連網路、dry-run 不連網路不寫檔、mock fetch 建立 → 輪詢（60 s）→ 取結果與三個輸出檔形狀、部分失敗 exit 6、`--jsonl`、中斷後 `--resume`、預算 / 單價不明 / 輸入上限 / 筆數上限、HTTP 401 提示且不含 key、連線失敗、遮罩（內容、`--prompt-file`、家目錄、token 形狀檔名）、日誌欄位白名單、以子程序執行時 `bat-scripts.log`（`helperLogEnv` 暫存目錄）不含 key 與內容。
- **dry-run 實測**（本 repo，`_ct-workorders/_archive/workorders/T028?-*.md`，T0280～T0289 共 10 份）：筆數 10；估計輸入 ≈ 39,074 token（每份 3,253～5,589）；估計花費 ≈ USD 0.0040（每份假設輸出 800 token，Haiku Batches 半價）；最壞情況 ≈ USD 0.0071（每份 2,048 token）；遮罩 1 處（即上述檔名標籤）、家目錄 0 處；沒有寫任何檔。
- 沒有以任何 key 呼叫 API，也沒有讀 `%LOCALAPPDATA%/bat-plan078/`。

### 給使用者的真跑步驟（塔台轉 A-n）

1. 安裝含本單的版本後，開「終端（API 額度）」分頁（或片段），先確認：`node "$env:BAT_HELPER_DIR/bat-batch.mjs" --help`（PowerShell；bash 用 `"${BAT_HELPER_NODE:-node}" "$BAT_HELPER_DIR/bat-batch.mjs" --help`）。在 repo 內也可直接 `node scripts/bat-batch.mjs`。
2. 建片段：標題「批次摘要：歸檔工單 T0280～T0289」、純文字、雙擊「在新的 API 額度分頁執行」，內容：`cd "<repo 路徑>"; node "$env:BAT_HELPER_DIR/bat-batch.mjs" --files "_ct-workorders/_archive/workorders/T028?-*.md"`（先加 ` --dry-run` 跑一次，應與上方數字相同）。
3. 拿掉 `--dry-run` 真跑一小批：畫面會印「已建立 batch msgbatch_…」、每 60 秒一行狀態，結束後印三個輸出路徑與花費估計。
4. 看 `.bat-batches/<時間>/meta.json`：`apiKeySource`、`batch_id`、`items_succeeded`、token、`total_cost_usd`（估計，預期約 USD 0.004 上下）；`summary.md` 每份一節。
5. 到 Console 的 Batches / Usage 頁以 `batch_id` 對帳；`bat-scripts.log` 的 `bat-batch` 事件只應有 id、筆數、結果、花費。
6. （選做）跑的途中按一次 Ctrl+C，確認印出 `--resume <id> --out-dir "…"`，再以 `--resume <id>` 續取成功。

### 預整理摘要的幫助

- **正確可用**：要新建的兩個檔、要改的兩處清單與 `verify:helpers`、「清單須對 import 封閉，`_bat-batches.mjs` 也要登記」（衝突點 2）、`.bat-batches/` 未被 `.gitignore` 擋（衝突點 7）、`tools/api-prep` 跨目錄 import 與既有測試相依（衝突點 3、4）、建議讀的順序——都對，可直接當起點。
- **有誤或缺漏**：① 沒發現 helper 不能 import `tools/api-prep/lib/redact.mjs`、因此遮罩 / glob / 計價表也必須進共用檔（只提到「需要確認是否會隨安裝檔出貨」）；② 沒提到另外三個寫死 helper 清單的測試（`server-bundle-helpers`、`dev-deploy-headless`、`verify-packaged-native`），是跑測試才發現；③ CLAUDE.md 字數只給 KiB，無法判斷（實際不需改）；④ 第 6 節多數「材料不足」是摘要工具沒附檔案內容，不是事實錯誤。
- **省下的讀檔**：大約省了「先決定要讀哪些檔」這一輪（約 10 個檔的定位與 docs 行號：`api-credit-mode.md:399-418`、`packaging-release-checks.md:44-45`）；實際程式（`batches.mjs`、`common.mjs`、`summarize.mjs`、測試、`verify-helper-bundle.js`）仍要全讀，摘要沒有附內容。粗估省下 15～20% 的盤點時間。

### 遭遇問題

- 第一次 dry-run 用了不存在的檔名樣式（`T110?-*.md`），helper 正確回 exit 2「沒有命中任何檔案」；改用 `T028?-*.md`。
- `npm ci` 結尾列出 `electron-winstaller` install script 被擋，屬 CLAUDE.md 記載的預期。
- 執行驗證關卡前少做一次〈塔台補充檢查〉的節點 1；在 commit 前（節點 2）補做，沒有新段落，關卡結果不受影響。

### 後續建議（給塔台）

- `tools/api-prep` 的 `buildPrompt` 也把檔名標籤整個遮罩，`summarize` 輸出會出現 `[REDACTED:server-token].md`；可比照 helper 改成本機輸出只換家目錄（另開小單）。
- BAT 畫面入口（面板「批次」按鈕、片段範本）不在本單。

### 互動紀錄

- 無（yolo，未向塔台提問）。

### Commit

- 產品：`f4376e92` feat: bat-batch Message Batches runner helper (PLAN-078 W6, T1162)（`ct/T1162`，未 push）
- 工單：本次回報以 `git -C "$CT_HOME" commit --only` 提交

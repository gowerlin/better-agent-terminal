---
schema_version: 1
schema_kind: workorder
id: T1162
title: "PLAN-078 W6：Message Batches 批次執行器做成安裝檔內附的 helper（bat-batch.mjs），在 API 額度分頁對一組檔案或 jsonl 批次送 Batches，結果寫到工作目錄"
type: implementation
status: IN_PROGRESS
repo: better-agent-terminal
priority: P2
sizing: M
isolation: worktree
created_at: "2026-12-20T17:49:01+08:00"
started_at: "2026-12-20T17:52:07+08:00"
updated_at: "2026-12-20T17:52:07+08:00"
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

（Worker 填寫）

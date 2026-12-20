---
schema_version: 1
schema_kind: workorder
id: T1163
title: "BUG-285：bat-batch 估計 token 低估（最壞情況不再是上限）修正；api-prep 指南補「用錯 shell 寫法」的排錯提示"
type: implementation
status: TODO
repo: better-agent-terminal
priority: P3
sizing: S
isolation: worktree
created_at: "2026-12-20T18:48:10+08:00"
depends_on: []
related:
  - "BUG-285；PLAN-078 W6 T1162（`bat-batch`）；A-56 / A-57 真跑（D1026～D1028）"
affects_files:
  - scripts/_bat-batches.mjs
  - scripts/bat-batch.mjs
  - scripts/__tests__/**
  - tools/api-prep/lib/common.mjs
  - tools/api-prep/**
  - docs/api-prep-guide.md
  - docs/agent-guide/api-credit-mode.md
  - _ct-workorders/T1163-bat-batch-estimate-and-shell-hint.md
renew_count: 0
worker_question_timeout: 30
interaction:
  mode_hint: yolo
  interactive: false
  intervention_type: context-dependent
memory_overrides:
  - "🔴 估計只有一份：`estimateTokens` / `batchCost` 在 `scripts/_bat-batches.mjs`，`tools/api-prep` 經 `lib/common.mjs` 共用；只改這裡，不在 consumer 另寫一份。`tools/api-prep` 既有測試照舊全過（期望值隨新估計調整時，在回報區列出改了哪些）。"
  - "🔴 最壞情況必須是上限：修正後對本單〈實測資料〉那 10 份檔，估計輸入 ≥ 實際 61,981、最壞情況 ≥ 實際 USD 0.0076448；寧可高估，不得再低估。每筆送出內容（共同指示、檔名標頭、包裝文字等）都要算進去。"
  - "🔴 Worker 沒有真 key：不讀 `%LOCALAPPDATA%/bat-plan078/`、不以任何 key 呼叫 API；驗證只用既有實測資料、mock 與 `--dry-run`。公開 repo（D176）：回報區與 commit 不寫家目錄。不 push、不發版。"
  - "🔴 不改 BAT 主程式（`src/` / `electron/`）、不改 helper 清單與打包設定；CLAUDE.md 不改（99,984 字元，本單不需要）。"
  - "🔴 yolo：問題依 ct-exec § Questions For Tower 問塔台，不問使用者。"
---

# T1163 — bat-batch 估計修正＋指南排錯提示（BUG-285）

## 背景

PLAN-078 W6 的 `bat-batch`（T1162）已隨 `v0.8.4-pre.4` 發佈，使用者實際送出一批（A-57，D1028）時發現兩件事：

1. **估計低估（BUG-285）**：對 `_ct-workorders/_archive/workorders/T028?-*.md` 10 份檔，`--dry-run` 估計輸入 39,074 tokens（USD 0.00395、最壞 USD 0.00707）；實際輸入 61,981 / 輸出 18,183 tokens、USD 0.0076448。實際花費高於「最壞情況」，代表 `--max-budget-usd` 的檢查在這種內容上擋不住超支（目前預設上限 USD 1 遠高於實際，影響小，但規則要成立）。
2. **用錯 shell 寫法**：使用者在 Git Bash（UCRT64）的 API 額度分頁貼上 PowerShell 寫法 `node "$env:BAT_HELPER_DIR/bat-batch.mjs" …`，`$env:` 不展開，得到 `Error: Cannot find module '…\:BAT_HELPER_DIR\bat-batch.mjs'`（`MODULE_NOT_FOUND`）。`docs/api-prep-guide.md` 第 163 / 169 行本來就分別給了 bash 與 PowerShell 寫法（不是文件錯），但沒有教人怎麼分辨自己的 shell、看到這個錯誤怎麼辦。

## 實測資料（主 checkout，gitignore）

- `$CT_HOME/.bat-batches/20261220-184149/`：`meta.json`（總數）、`results.jsonl`（每筆結果；usage 的欄位位置請自行確認）、`summary.md`。worktree 內沒有這個資料夾，請用 `$CT_HOME` 讀。
- 輸入檔：`_ct-workorders/_archive/workorders/T0280-*.md`～`T0289-*.md`（worktree 內也有）；送出時未帶 `--prompt-file`（預設指示）、`--max-tokens` 預設 2048、`redactions` 1。

## 任務

1. **找出低估原因**：比對每筆實際 input tokens 與 `estimateTokens` 的結果，確認落差來自哪裡（字元比例、每筆另外送出的共同指示 / 包裝文字沒算、Markdown 符號密度等）。回報區列出每筆估計 vs 實際。
2. **修正估計**（`scripts/_bat-batches.mjs`）：讓估計對這組資料 ≥ 實際（仍是離線估算，不需要 tokenizer 依賴）；`--dry-run` 與預算檢查用的是同一份。必要時把說明（`--help`、dry-run 印出的文字）中「估計」的用語調成不誤導。
3. **測試**（`scripts/__tests__/`，vitest 收得到的位置）：以實測資料的代表性內容（或其統計）建測資料，斷言估計 ≥ 實際值；既有 `bat-batch` / `tools/api-prep` 測試照舊全過。
4. **文件**：
   - `docs/api-prep-guide.md`〈安裝版也能用：bat-batch〉片段步驟旁補一段短的排錯提示：怎麼分辨分頁是 Git Bash（提示列有 `UCRT64` / `MINGW64`、`$` 結尾）或 PowerShell（`PS C:\…>`）；看到 `Cannot find module …\:BAT_HELPER_DIR\…` 表示在 Git Bash 用了 PowerShell 寫法，改用 bash 那行。
   - 估計規則有改時，`docs/agent-guide/api-credit-mode.md`「Batches 批次執行器（W6 / T1162）」同步一句。
5. commit 到 `ct/T1163`。

## 驗證

- `npm run typecheck` = 0、`npm run typecheck:electron` = 0、`npx vite build` 成功、`npm run test:unit` 全過、`npm run verify:helpers` 通過（helper 內容有改）。
- 在 worktree 以 `--dry-run` 對同一組 10 份檔跑一次：回報估計輸入 token、估計花費、最壞情況，三者與實測對照（輸入估計 ≥ 61,981、最壞 ≥ USD 0.0076448）。
- 回報區寫 `base_sha` / `validated_sha` / `head_sha`。

## 不在本單

- 改用真 tokenizer 或呼叫 count_tokens API；BAT 畫面入口；`tools/api-prep` 的其他候選（`input_tokens` 只記非快取、`summarize` 檔名）。

---

## 回報區

（Worker 填寫）

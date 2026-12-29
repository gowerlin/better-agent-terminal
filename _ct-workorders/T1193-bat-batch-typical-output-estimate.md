---
schema_version: 1
schema_kind: workorder
id: T1193
title: "bat-batch dry-run 的一般估計：每筆假設輸出從 800 調到 1,800 token（兩次實測平均 1,818 / 1,674，D1030 / D1035 候選）"
type: implementation
status: DONE
created_at: "2026-12-29T13:11:41+08:00"
started_at: "2026-12-29T13:25:13+08:00"
updated_at: "2026-12-29T13:27:21+08:00"
completed_at: "2026-12-29T13:27:21+08:00"
session_ids:
  - "3b6662c4-dee3-41e2-a005-228c1629bd71"
repo: better-agent-terminal
priority: P3
sizing: S
credit: api
api_max_budget_usd: 15.21
api_cost_usd: 1.56
depends_on: []
related:
  - "T1163 回報區第 187 行：一般估計假設每筆輸出 800（`ASSUMED_OUTPUT_PER_ITEM`），實測平均 1,818 token（10 筆中 4 筆寫滿 2048），建議調到約 1,500～2,000；A-58 真送 12 筆平均 1,674（D1035）"
  - "CLAUDE.md「API 額度模式（PLAN-078）」節；`docs/agent-guide/api-credit-mode.md`"
affects_files:
  - scripts/bat-batch.mjs
  - "scripts/__tests__/** （只限本單新增或更新的測試）"
  - docs/agent-guide/api-credit-mode.md
  - _ct-workorders/T1193-bat-batch-typical-output-estimate.md
renew_count: 0
worker_question_timeout: 0
interaction:
  mode_hint: yolo
  interactive: false
  intervention_type: context-dependent
memory_overrides:
  - "🔴 目標：`scripts/bat-batch.mjs` 的 `ASSUMED_OUTPUT_PER_ITEM` 由 800 改成 1,800；一般估計照舊取 `Math.min(--max-tokens, ASSUMED_OUTPUT_PER_ITEM)`，dry-run 那行的說明文字跟著顯示新值。註解寫明依據（T1163 實測平均 1,818、A-58 平均 1,674，預設 `--max-tokens` 2048）。"
  - "🔴 不變：最壞情況估計（每筆寫滿 `--max-tokens`）、`--max-budget-usd` 檢查與 exit code、輸入 token 估計（T1163 的 ÷1.8 / ×2）、送出的 request 內容、其他輸出文字。PLAN-078 原則（key 不外洩、日誌只有數字）不受影響。"
  - "🔴 測試：`scripts/__tests__/bat-batch-estimate.test.mjs`（或 `bat-batch.test.mjs`）裡以 800 算出的期待值改成新值，回報區逐一列出改了哪些斷言（原值 → 新值）；`--max-tokens` 小於 1,800 時仍取 `--max-tokens` 的情況要有測試。"
  - "🔴 CLAUDE.md 不改（99,999 字元）；`docs/agent-guide/api-credit-mode.md` 有寫 800 的地方改成 1,800 並附依據。"
  - "🔴 驗證：`npm run test:unit`（全套；負載逾時的已知檔可單跑重驗並註明）、`npm run test:legacy`（若這些測試歸它跑）。不真送 batch、不需要 API key。"
  - "🔴 公開 repo（D176）：程式、測試、回報區、commit 不寫家目錄路徑、客戶名、key。API 額度 Worker（`CT_RUN_MODE=print`）：不問使用者、不開背景子代理；問題依 ct-exec 規則處理。Git：不隔離，直接在 `main` commit，只 commit `affects_files` 列的檔；同時有其他 Worker 在別的 worktree 工作，不要碰主 checkout 以外的目錄。不 push、不發版。"
---

# T1193 — bat-batch 一般估計的假設輸出調高

## 元資料

- **工單編號**：T1193
- **類型**：implementation
- **狀態**：DONE
- **優先級**：P3
- **對應**：D1030 / D1035 低優先候選（第一百八十三 session 由塔台安排）
- **建立時間**：2026-12-29 13:11 (UTC+8)

## 背景

`bat-batch` dry-run 會顯示兩個金額：一般估計（每筆假設輸出 800 token）和最壞情況（每筆都寫滿 `--max-tokens`）。預算檢查用的是最壞情況，所以上限一直守得住；但兩次實測的平均輸出都在 1,700～1,800 左右，一般估計因此明顯偏低，使用者看了會低估花費。

## 任務

1. 依 memory_overrides 改常數與說明文字。
2. 更新測試。
3. 文件。
4. 驗證。

## 驗收條件

- [ ] 一般估計改用 1,800（`--max-tokens` 較小時取 `--max-tokens`），其他輸出與行為照舊
- [ ] `test:unit` 全套通過
- [ ] `git diff --stat` 只有 `affects_files` 的檔
- [ ] 回報區列：改了哪些斷言、文件改動、D176 檢查

---

## 回報區

### 完成狀態

- **狀態**：DONE
- **完成時間**：2026-12-29 13:27 (UTC+8)
- **session_id**：3b6662c4-dee3-41e2-a005-228c1629bd71

### 落點檢查

- 結果：PASS
- C-0：frontmatter `repo` = `better-agent-terminal`，`basename(REPO_ROOT)` = `better-agent-terminal` → PASS
- C-1：工單在 repo 內 → PASS；C-3：`affects_files` 都存在 → PASS；C-2：工單沒有 `branch` 欄位（在 `main`）
- `CT_HOME` 未設定（不隔離）；`CT_MODE=yolo`、`CT_RUN_MODE=print`、`CT_INTERACTIVE=0`；`BAT_WORKSPACE_ID` = `8f9f46c0-94d8-40b7-88b4-731e5fd88bbf`（只記錄）

### 結果摘要

- `scripts/bat-batch.mjs`：`ASSUMED_OUTPUT_PER_ITEM` 800 → `1_800`，註解寫明依據（T1163 實測平均 1,818、10 筆中 4 筆寫滿 2048；D1035 12 筆平均 1,674；預設 `--max-tokens` 2048）。一般估計照舊是 `Math.min(o.maxTokens, ASSUMED_OUTPUT_PER_ITEM)`，dry-run 那行原本就以同一個式子顯示數字，所以現在顯示 `每筆假設輸出 1800 token`（`--max-tokens` 較小時顯示該值）；文字本身沒改。
- 不變：最壞情況（`batchCost(model, tokens, o.maxTokens)`）、`--max-budget-usd` 檢查與 exit code、`estimateTokens`、送出的 request、其他輸出文字、日誌欄位。

### 改動檔案

| 檔案 | 改動 |
|---|---|
| `scripts/bat-batch.mjs` | 常數 800 → 1,800＋依據註解（+7 / −2） |
| `scripts/__tests__/bat-batch.test.mjs` | import `ASSUMED_OUTPUT_PER_ITEM`；`--dry-run` 區塊新增 1 個測試 |
| `docs/agent-guide/api-credit-mode.md` | 「bat-batch」節預算那點之後新增一行：一般估計的算法、1,800 與依據、預算只看最壞情況 |

### 測試斷言

- **原值 → 新值**：沒有。既有測試沒有任何以 800 算出的期待值（`bat-batch.test.mjs` 只斷言 `估計花費：≈ USD` 的格式；`bat-batch-estimate.test.mjs` 只用最壞情況與實際用量），所以沒有要改的舊斷言。
- **新增**（`typical estimate assumes min(--max-tokens, 1800) output tokens per item (T1193)`）：
  - `ASSUMED_OUTPUT_PER_ITEM === 1800`
  - 預設 `--max-tokens`（2048）：輸出含 `每筆假設輸出 1800 token`、`每筆都寫滿 --max-tokens 2048`；一般估計金額 = 同輸入 `--max-tokens 1800` 時的最壞情況金額
  - `--max-tokens 1800`：一般估計 = 最壞情況
  - `--max-tokens 500`（小於 1,800）：顯示 `每筆假設輸出 500 token`、不含 1800，一般估計 = 最壞情況

### 驗證

- `npx vitest run scripts/__tests__/bat-batch.test.mjs scripts/__tests__/bat-batch-estimate.test.mjs`：2 檔 30 tests 全過
- `npm run test:unit`（全套）：710 檔通過、2 檔 skipped；12,411 tests 通過、43 skipped；0 失敗（65.96 s）
- `npm run test:legacy`：未跑。`scripts/__tests__/**/*.test.mjs` 由 vitest `test.include` 收（`vite.config.ts`），不歸 legacy 跑
- 沒有真送 batch、沒有用 API key
- `validated_sha` 對應：驗證時 HEAD = `d2575bb0`＋工作區改動，即之後的產品 commit `a6ddccce` 的內容（驗證後沒有再改產品檔）

### D176 檢查

- `git diff` 掃描家目錄路徑（`Users/`、`/home/`）與 key 形狀（`sk-ant-…` ≥ 20 字）：0 筆；程式、測試、文件、commit 訊息沒有客戶名或 key
- `git diff --stat`：只有 `affects_files` 的 4 個檔

### Commit

- 產品：`a6ddccce` feat(T1193): bat-batch typical estimate assumes 1,800 output tokens per item（直接在 `main`，`git commit --only` 三個產品檔）
- 工單：本檔另一個 commit；不 push

### 遭遇問題

- 無。

### 後續建議（不在本單範圍，未改）

- `release-note.md` 第 285 行（與 `.api-prep/release-notes-0.8.4-pre.5.md`）寫「dry-run 的『估計花費』仍假設每筆輸出約 800 token」：是舊版的已知限制紀錄，下次發版的 release note 可寫「一般估計改為 1,800」。
- `tools/api-prep/usecases/summarize.mjs` 的 `ASSUMED_OUTPUT_PER_DOC = 800`（開發工具 api-prep 的摘要用例）同樣可能偏低；要不要比照調整由塔台決定。

### 互動紀錄

- `CT_RUN_MODE=print`：沒有問使用者、沒有向塔台提問、沒有開子代理或 Workflow。

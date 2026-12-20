---
schema_version: 1
schema_kind: bug
id: BUG-285
title: "bat-batch `--dry-run` 與預算檢查低估輸入 token（實測估 39,074、實際 61,981），「最壞情況」花費比實際還低"
status: CLOSED
closed_reason: verified
severity: low
reproducibility: "每次：對 `_ct-workorders/_archive/workorders/T028?-*.md` 10 份跑 `bat-batch --dry-run` 再真送（A-57，D1028）"
created_at: "2026-12-20T18:48:10+08:00"
updated_at: "2026-12-20T21:22:32+08:00"
closed_at: "2026-12-20T21:22:32+08:00"

impact:
  - api-credit
  - bat-batch
links:
  discovered_in: "A-57 真送 bat-batch（D1028）；使用者要求開單修（第一百七十二 session）"
  related: [T1163, T1162, PLAN-078]
---
# BUG-285 — bat-batch 估計低估輸入 token

| 欄位 | 內容 |
|------|------|
| 嚴重度 | 🟢 low（預設花費上限 USD 1 仍遠高於實際；但「最壞情況」不再是上限） |
| 可重現 | 每次 |
| **狀態** | 🚫 CLOSED（T1163 `bd8add0f` → main `880f5053`，隨 `v0.8.4-pre.5` 發佈；`v0.8.4-pre.5` 真送 `T029?` 12 筆（`msgbatch_01U4MsXfMkXRABvP2q59Yt47`）：實際輸入 77,249 ≤ 估計 96,919、花費 USD 0.00888 ≤ 最壞 0.011（A-58，D1035）） |
| 回報者 | 塔台（A-57 核對 `meta.json` 時發現） |

## 現象

- 預期：`--dry-run` 的估計輸入 token 接近實際；「最壞情況」（每筆寫滿 `--max-tokens`）≥ 實際花費，預算檢查（`--max-budget-usd`）以它擋下超支。
- 實際（`msgbatch_01WWMv5Wr3Db2vzRRDV3mhFp`，`claude-haiku-5-5`，10 筆）：dry-run 估計輸入 39,074 tokens、估計 USD 0.00395、最壞 USD 0.00707；實際輸入 61,981 / 輸出 18,183 tokens、USD 0.0076448。輸入少估約 37%，實際花費高於「最壞情況」。
- 位置：`estimateTokens`（`scripts/_bat-batches.mjs`，ASCII 3.5 字元 / token、其他字元 1 token），`tools/api-prep` 經 `lib/common.mjs` 共用同一函式。

## 處理

- T1163 DONE（`bd8add0f`）：原因是字元比例（每筆實際 ÷ 估計 1.52～1.64；共同指示、標頭、system prompt 原本就有算）。擬合 ASCII ≈ 2.12 字元 / token、非 ASCII ≈ 1.49 token / 字；`estimateTokens` 改為 ASCII 每 1.8 字元 1 token、非 ASCII 每字 2 token（常數 `ASCII_CHARS_PER_TOKEN` / `NON_ASCII_TOKENS_PER_CHAR`），每筆偏高 19～29%。同組 dry-run：估計輸入 76,499（≥ 61,981）、最壞 USD 0.0089（≥ 0.0076448）。新測試 `scripts/__tests__/bat-batch-estimate.test.mjs`；`tools/api-prep` 自動套用（`common.test.mjs` 期望值調整）。
- 已知：dry-run 的「估計花費」仍假設每筆輸出 800 token（實測平均 1,818），一般估計 USD 0.0058 低於實際；預算檢查用最壞情況，不受影響（候選，未開單）。

## 驗收

- 2026-12-20 21:22：`v0.8.4-pre.5` 真送 `T029?` 12 筆（`msgbatch_01U4MsXfMkXRABvP2q59Yt47`）：實際輸入 77,249 ≤ 估計 96,919、花費 USD 0.00888 ≤ 最壞 0.011（A-58，D1035）。估計比實際高 25%，與擬合時的 19～29% 相符。
- 同次「估計花費」USD 0.0072 仍低於實際 0.00888（每筆輸出實測平均 1,674，假設 800）；預算檢查用最壞情況，不受影響，維持候選、未開單。

---
schema_version: 1
schema_kind: bug
id: BUG-285
title: "bat-batch `--dry-run` 與預算檢查低估輸入 token（實測估 39,074、實際 61,981），「最壞情況」花費比實際還低"
status: FIXING
severity: low
reproducibility: "每次：對 `_ct-workorders/_archive/workorders/T028?-*.md` 10 份跑 `bat-batch --dry-run` 再真送（A-57，D1028）"
created_at: "2026-12-20T18:48:10+08:00"
updated_at: "2026-12-20T18:48:10+08:00"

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
| **狀態** | 🔧 FIXING（T1163） |
| 回報者 | 塔台（A-57 核對 `meta.json` 時發現） |

## 現象

- 預期：`--dry-run` 的估計輸入 token 接近實際；「最壞情況」（每筆寫滿 `--max-tokens`）≥ 實際花費，預算檢查（`--max-budget-usd`）以它擋下超支。
- 實際（`msgbatch_01WWMv5Wr3Db2vzRRDV3mhFp`，`claude-haiku-5-5`，10 筆）：dry-run 估計輸入 39,074 tokens、估計 USD 0.00395、最壞 USD 0.00707；實際輸入 61,981 / 輸出 18,183 tokens、USD 0.0076448。輸入少估約 37%，實際花費高於「最壞情況」。
- 位置：`estimateTokens`（`scripts/_bat-batches.mjs`，ASCII 3.5 字元 / token、其他字元 1 token），`tools/api-prep` 經 `lib/common.mjs` 共用同一函式。

## 處理

- T1163（待完成）。

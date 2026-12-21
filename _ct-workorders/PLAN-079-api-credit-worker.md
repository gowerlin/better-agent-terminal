---
schema_version: 1
schema_kind: plan
id: PLAN-079
title: "API 額度 Worker：CT 塔台判斷可用且尚有附送額度時，派 Worker 以 claude -p 扣 API 額度（BAT 派工 --credit api、包裝程式、記帳；CT 判斷規則）"
status: DONE
completed_at: "2026-12-21T13:52:46+0800"
priority: medium
created_at: "2026-12-21T09:15:04+0800"
plan_type:
  - feature
links:
  source: "使用者 2026-12-21「Worker 接收 ct-exec Txxxx 工單參數，之後不需對話，也不能用 API 額度嗎」「若須 CT 配合比較好控制也可通知 CT 塔台」「例如讓 CT 塔台判斷，若可用且 API 尚有免費額度，可指派 Worker 使用」；U-257：A（D1036）、U-258：A（D1038）"
  related: [PLAN-078, T1164, T1165]
---

# PLAN-079 — API 額度 Worker

## 元資料

- **標題**：API 額度 Worker（CT 塔台判斷後派 `claude -p` Worker 扣 API 額度）
- **狀態**：✅ DONE（2026-12-21 13:52，D1055：BAT `v0.8.4` 正式版＋CT 6.12.0 正式版，P4＋T1168 驗收 PASS）
- **優先級**：🟡 Medium
- **類型**：功能
- **建立時間**：2026-12-21 09:15 (UTC+8)
- **前置**：PLAN-078（DONE，D1028）；研究 T1164（DONE，D1037）

## 動機

訂閱附送的 API 額度每期作廢。Worker 派工後不需要對話，但 BAT 派的 Worker 是互動式 claude，不在附送額度範圍，PLAN-078 也刻意讓所有派工扣訂閱。使用者希望由 CT 塔台判斷：BAT 支援、key 已存、還有附送額度、工單適合 → 派 API 額度 Worker；否則照舊訂閱。

## 方向（T1164 推薦 (a′)，U-258：A）

- BAT 派工多 `--credit api`：在 API 額度分頁跑 `claude -p "/ct-exec T####"`（沿用 BAT 的 `--mcp-config` / `--settings` / `--name`），不是互動式 claude。
- BAT 包裝程式：`-p` 結束碼不代表工單完成（T1164 r2～r5），結束後檢查工單狀態，沒收尾就代為通知塔台「需要協助」＋原因代號。
- 剩餘附送額度沒有官方 API → BAT 自己記帳（估計值）＋使用者設的本期預算；`bat_whoami` 回報能力與剩餘估計。
- CT 塔台依判斷表決定；額度不足或中途用完時 BAT 不退回訂閱，由 CT 塔台明示裁示。
- 🔴 沒帶 `--credit api` 的派工、所有既有分頁：命令、env 逐字不變（PLAN-078 原則 1 增補「明示 `--credit api` 的派工例外」）。

## 拆單

| W | 範圍 | 工單 | 狀態 |
|---|---|---|---|
| W1（BAT） | helper 派工 `--credit api [--max-budget-usd n] [--model id]`、拒絕 exit 14、API 額度分頁跑 `claude -p`、`CT_RUN_MODE=print` | T1165 | DONE，main `398dd626`（D1040 / D1042） |
| W2（BAT） | 包裝程式（進度易讀、`apiKeySource` 檢查、結束後檢查工單並通知、原因代號）；CT 回覆 C-5 ①②③、C-6 ①②（讀 `$CT_HOME` 工單、只在 PENDING／IN_PROGRESS／讀不到時代送、`--source` 完整 ID、`apiCost.final`、包裝程式結束前 `--close-worker` 視為忙碌）與 Q-3 三項實測（D1041） | T1166 | DONE，main `c6d3208f`（D1044 / D1045） |
| W3（BAT） | 記帳、Settings「自動判斷使用 API 額度」開關（預設停用，D1039）＋每期預算／帳單日／安全邊際／手動校正、`bat_whoami.apiCreditWorker`（含 `enabled`）、停用時 `--credit api` 拒絕 `disabled`；C-5 ② 修正（找不到／同號多張時 claude 正常結束不代送、中途出錯照送，HANDOVER 追記 #3） | T1167 | DONE，main `b896da41`（D1046 / D1047） |
| W4（CT） | CT 6.12.0（CT PLAN-034）：工單 `credit` / `api_max_budget_usd` / `api_model` / `api_cost_usd`、派工判斷表、設定鍵 `api_credit_worker`（預設 auto）、`CT_RUN_MODE=print`、中途用完自動改派訂閱一次 | CT 塔台（HANDOVER ACKNOWLEDGED，回覆 `fee7e45`） | ✅ DONE：CT 6.12.0 正式版 2026-12-21 13:46（CT D1284，PLAN-034 DONE） |
| W5（驗收） | 使用者以真 key 跑 A-n（Console 看額度與帳單日、假工單 ≤ USD 0.10、上限用完的結束碼） | CT P4（CT T0681～T0690，全 PASS，CT D1277）＋ BAT 端 T1168 | ✅ DONE（D1052，B-1～B-10 全 PASS） |

## 介面契約（草案，送 CT 確認中；確認前可改，確認後雙方不得單方更改）

見 T1165〈介面契約〉與 HANDOVER〈追記 #1〉〈追記 #2〉（2026-12-21 定稿，CT 回覆 `fee7e45`）。

## 歷程

- 2026-12-21 09:15 開 PLAN（U-258：A，D1038）；HANDOVER 送 CT；W1 T1165 派工。
- 2026-12-21 09:19 使用者：BAT 設定可啟用／停用「自動判斷使用 API 額度」→ W3 加開關（預設停用）、whoami `enabled`、拒絕原因 `disabled`；HANDOVER 追記 #1（D1039）。W1 不變。
- 2026-12-21 W1 T1165 DONE（D1040）、合併進 main `398dd626`（U-259：B，D1042）；CT 正式答覆 ACKNOWLEDGED、BAT 接受 C-5／C-6（D1041）；W2 T1166 派工（U-260：A，D1043）。
- 2026-12-21 W2 T1166 DONE（D1044）：包裝程式、apiCost、close 延後、`--permission-prompts none`；Q-3 實測結果轉 CT。
- 2026-12-21 W2 T1166 合併進 main `c6d3208f`（U-261：A，D1045）；CT 6.12.0-pre.1 / pre.2 已打包（CT D1245 / D1247）；W3 T1167 派工。
- 2026-12-21 W3 T1167 DONE（D1046）：BAT 端 W1～W3 齊，等合併與發版（U-262）。
- 2026-12-21 `v0.8.4-pre.6` 發佈（W1～W3，D1048）；W5 與 CT P4 一起，等 CT 6.12.0 裝到使用者層；A-59 安裝與設定。
- 2026-12-21 CT P4 全 PASS（CT D1277）；W5 BAT 端 T1168 DONE（D1052）。候選：`docs/agent-guide/api-credit-mode.md` 已知限制補 P4 實測（軟上限、第一輪約 USD 0.28～0.81、預算建議 ≥ 1、whoami 到派工的空窗）。
- 2026-12-21 BAT `v0.8.4` 正式版（D1054）、CT 6.12.0 正式版（CT D1284）→ README 對照表 CT 欄拿掉「預覽中」→ PLAN-079 DONE（D1055）。

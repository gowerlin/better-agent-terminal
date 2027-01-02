---
schema_version: 1
schema_kind: plan
id: PLAN-080
title: "決策日誌索引封存（CT 6.17.0）：BAT 決策頁合併讀索引封存檔，`bat_whoami` 回報能力鍵 `ctDecisionIndexArchive`"
status: IN_PROGRESS
priority: medium
created_at: "2026-12-30T20:12:22+08:00"
plan_type:
  - feature
  - ct-contract
links:
  source: "BMad-Guide 塔台 HANDOVER（2026-12-30 20:05，該 repo `_ct-workorders/_handover-2026-12-30-decision-log-index-archive.md`；BMad-Guide D1522 / D1523、PLAN-040）；U-289：A（D1124）"
  related: [T1195, PLAN-077, T1140]
---

# PLAN-080 — 決策日誌索引封存讀取端

## 元資料

- **標題**：決策日誌索引封存（CT 6.17.0）BAT 讀取端
- **狀態**：🔄 IN_PROGRESS（T1195 DONE、經 T1197 進 main `56806322`，D1131；等發版與 CT 6.17.0-pre.1 聯合驗收）
- **優先級**：🟡 Medium
- **類型**：功能、BAT ↔ CT 契約
- **建立時間**：2026-12-30 20:12 (UTC+8)

## 動機

CT 規定 `_decision-log.md` 的索引表保留全部決策，熱檔會一直變大（BMad-Guide 約 2027-01 中旬單獨超過塔台讀取預算 400 KB）。CT 6.17.0 打算在收斂時把已封存範圍的索引列搬到 `_archive/decisions/_decision-index-D<起>-D<迄>.md`。BAT 決策頁要能把這些列併回清單，CT 才能安全地搬。

## 方向（U-289：A）

- 決策頁另讀熱檔 `## 封存` 段連到的索引封存檔，與熱檔索引合成一份清單（倒序、以 ID 去重、熱檔優先、筆數徽章與搜尋涵蓋全部、沿用 CT 讀檔上限與 stamp 快取）。
- `bat_whoami` 在已宣告的塔台分頁回報 `ctDecisionIndexArchive: 1`（比照 `ctReadLimitBytes`：值由回答分頁的主機給，舊 bat-server 沒有）。CT 有這個鍵才搬。
- 選做：`extractDecisionDetail` 認得合併標題 `### D<起>～D<迄>`。
- 隨 `0.8.5-pre.7` 發佈；流程：BAT pre → CT 6.17.0-pre.1 → 聯合驗收 → CT 定稿（比照 PLAN-077 / CT 6.11.0）。

## 拆單

| 工單 | 內容 | 狀態 |
|---|---|---|
| T1195 | 讀取端＋能力鍵＋選做合併標題 | DONE（D1126；T1197 合併進 main，D1131） |
| T1218 | BAT 端安裝版自動化驗收（自造樣本；spec 可用 `BAT_E2E_T1218_CT_DIR` 指向真實 CT 產出） | DONE（D1191）：安裝版 0.8.5-pre.9 ①～⑧ 三次全 PASS；spec `e2e/t1218-acceptance-decision-index-archive.spec.ts`（`ct-merge/T1218` 待 ff，U-322） |
| （之後） | 與 CT 6.17.0-pre.1 聯合驗收：`BAT_E2E_T1218=1`、`BAT_E2E_EXECUTABLE`、`BAT_E2E_EXPECT_VERSION`，加 `BAT_E2E_T1218_CT_DIR=<CT pre.1 產出>` 重跑 T1218 spec | 等 CT |

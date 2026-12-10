---
schema_version: 1
schema_kind: plan
id: PLAN-075
title: "產出文件（deliverables）讀取端：讀 CT 6.10.0 工單 frontmatter `deliverables[]`，在 BAT 顯示給人審閱的產出文件（參考 PR #41 ④～⑥）"
status: DONE
priority: medium
created_at: "2026-12-10T23:29:12+08:00"
updated_at: "2026-12-11T01:05:02+08:00"
links:
  source: "GitHub PR #41（外部貢獻）；T1106 評估（D851）；CT 回覆 `BMad-Guide/_ct-workorders/_reply-2026-12-10-pr41-deliverables-contract.md`（ACCEPTED，CT D1184 / U-72：A）"
  related: [T1106, T1108, T1109, T1110, PLAN-068, PLAN-073]
---

# PLAN-075 — 產出文件讀取端

## 元資料

- **狀態**：DONE（2026-12-11 01:05 (UTC+8)，D870：讀取端 T1113 隨 `v0.8.3-pre.2` 發佈（D866），CT P3 聯合驗收 T0662 PASS（CT D1190，D867），CT 6.10.0 正式版已發佈；PR #41 已留言關閉）。歷程：PLANNED（CT 6.10.0-pre.1 已出，CT D1185；U-193：C → T1113）
- **CT 條文與範例**（2026-12-10 23:47 通知）：`BMad-Guide/BMad-Control-Tower/BMad-Control-Tower-v6.10.0-pre.1/skills/control-tower/references/work-order-template.md` § `deliverables`（約 1291～1384 行）；範例 `…/skills/control-tower/scripts/tests/fixtures/frontmatter/good/workorder-deliverables.md`（mapping 兩筆，含 `series` 與 `_ct-workorders/research/` 一筆）與 `workorder-deliverables-shorthand.md`（同兩份的純字串簡寫，路徑須讀出相同）、`workorder-deliverables-empty-list.md`。CT 自檢代碼 `deliverables` / `deliverables-empty-list`；CT 寫入端另擋反斜線與任何 `..` / `~`（BAT 讀取端照擋路徑段即可）；單行 `deliverables: ["a.md"]` CT 自檢報錯但 BAT 照讀；時間用工單 `completed_at`，沒有則 `created_at`。讀取端完成後通知 CT 開 P3 聯合驗收（新 / 舊 CT 工單 × 新 / 舊 BAT、Claude / Codex / agy Worker 實寫，BAT 端 B1 / B2 可能要協作）。
- **優先級**：🟡 Medium
- **類型**：功能（BAT ↔ CT 契約 v2 延伸；不升 `bat_contract`、不加 `inbox_features` 旗標）
- **建立時間**：2026-12-10 23:29 (UTC+8)

## 動機

PR #41 希望把 Worker 產出、要給人審閱的文件（WBS、規格、報告等）集中顯示，避免被 30 則塔台訊息上限洗掉、重開 BAT 遺失、跨工單版本混雜。CT 決定第一期只納入工單 frontmatter 的選用 `deliverables[]`（CT 6.10.0），BAT 依此做讀取端。

## 契約（第一期，CT 回覆 § 3；正式條文以 CT 6.10.0-pre.1 `work-order-template.md` § `deliverables` 為準）

- 工單頂層選用鍵 `deliverables`（block list，每單 ≤ 20 筆，沒有項目不寫鍵）；**不受** `inbox_features` 控制，看到欄位就讀。
- 單筆：mapping（讀者另接受純字串 = `{ path }`）。`path` 必填 ≤ 500 字、repo 相對、`/` 分隔、不以 `/` 開頭、無磁碟代號 / `~` / `..`；不得在 `_ct-workorders/` 下，**`_ct-workorders/research/` 除外**。`summary` ≤ 300、`categories` 字串清單（每項 ≤ 60；也接受單一字串）、`series` `^[a-z0-9][a-z0-9-]{0,79}$`、`version` ≤ 40。沒有 `ref` / `created_at`（時間用工單 `completed_at`）；不收 `category` 別名。
- 歸檔原樣保留；舊 CT 沒有這個鍵、舊 BAT 忽略。
- 延後 / 不採納：狀態檔 `deliverables[]`＋`inbox_features: deliverables`（值保留給日後）、`deliverable_categories`、`user_actions` / `reminders` 的 `deliverable` / `file`。

## 範圍（P2，BAT）

- 資料層：參考 PR #41 `ct-deliverables.ts`，但只讀工單（含歸檔）；修 T1106 第 14（版本判定前就 `fs:stat`）、17（超過上限不做存在檢查、原地覆寫不復亮）、21（方案 B 讀狀態檔用錯函式，第一期不讀狀態檔）點；T0660 另列 3 處（連結欄位不看旗標、`summary` 超長被丟掉 → 改截斷、未文件化的 `category` 別名 → 移除）；`resolveDeliverableRelPath` 允許 `_ct-workorders/research/**`。
- 視圖：方案 A（待辦分頁）/ B（指揮塔頁籤）擇一先做（T1106 建議），開單前問使用者。
- 已閱紀錄：本機 `localStorage`（docs 寫明與「已送出」不持久化的差別）。

## 後續

- P3 聯合驗收：CT 開單（新 / 舊 CT 工單 × 新 / 舊 BAT），需要時 BAT 協作；P4 CT 6.10.0 正式版。
- PR #41 留言：T1108～T1110 合併後與本 PLAN 的方向一併說明（CT 回覆 § 1 可轉述）。

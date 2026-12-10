---
schema_version: 1
schema_kind: bug
id: BUG-270
title: "Worker 回報有時卡在塔台「📨 待送」（判定塔台輸入框有未送出草稿），要到塔台按 Enter 才收到"
status: OPEN
severity: medium
reproducibility: "偶發；使用者表示「有時」會發生。已知一次：2026-12-10 約 19:32 起保留，19:37 系統通知「塔台有 1 則通知等了 5 分鐘」"
created_at: "2026-12-10T19:41:39+08:00"
updated_at: "2026-12-10T19:41:39+08:00"
impact:
  - tower
  - notify-hold
  - workflow
links:
  discovered_in: "使用者回報（第一百五十八 session，2026-12-10 19:39，附 Windows 通知截圖；D803）"
  related: [T1086, T0904, T0788, BUG-196, BUG-227, BUG-235, BUG-236, T0940, T0964, T0972, T0978]
---
# BUG-270 — Worker 回報卡在塔台待送，要按 Enter 才放行

| 欄位 | 內容 |
|------|------|
| 嚴重度 | 🟡 medium（yolo 流程卡住，塔台收不到 Worker 完成通知，直到使用者發現並手動處理） |
| 可重現 | 偶發，條件未知 |
| **狀態** | 📂 OPEN（待查：研究工單 T1086，D803） |
| 回報者 | 使用者 |

## 現象

- Worker 回報（`bat-notify --submit`）有時沒有送進塔台分頁；過了幾分鐘 BAT 發系統通知「塔台有 1 則通知等了 5 分鐘 — Claude CLI · Tower：塔台輸入框有你還沒送出的…」。
- 使用者到塔台分頁按一下 Enter，Worker 的回報才送到。
- 預期：使用者沒有在塔台輸入框打字時，Worker 回報應該直接送出。

## 已知機制（CLAUDE.md「塔台等使用者回答時保留 Worker 通知」節）

- 契約 2 塔台（T0904）：`NotifyHoldController` 依 `draft`（`trackDraft`，`src/lib/tower-input-draft.ts`）保留 helper 寫入；草稿由無變有記 `[notify-hold] draft set cause=<類別>`。
- 過去修過的誤判：BUG-227（hook / osc 提示期間的單鍵）、BUG-235（claude 取走輸入框，`user-prompt-submit` 清草稿；T0972 所有分頁都清；T0978 啟動 prompt 回合例外）。

## 推論（未查證）

- 可能是新的「不進輸入框的輸入」被算成草稿（例如貼上、IME、方向鍵、快捷鍵、滑鼠、焦點切換時的終端自動回應），或某種情況下 `user-prompt-submit` 沒清到草稿。
- 也可能確實有草稿（使用者打字後沒送），那就是預期行為，只需改善提示讓使用者知道原因。

## 處置

- 2026-12-10 19:41 開單（OPEN，medium，U-172：A，D803）；研究工單 T1086 從 debug 日誌找當次的草稿原因與時間線。

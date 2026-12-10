---
schema_version: 1
schema_kind: bug
id: BUG-270
title: "Worker 回報有時卡在塔台「📨 待送」（判定塔台輸入框有未送出草稿），要到塔台按 Enter 才收到"
status: CLOSED
severity: medium
reproducibility: "偶發；使用者表示「有時」會發生。已知一次：2026-12-10 約 19:32 起保留，19:37 系統通知「塔台有 1 則通知等了 5 分鐘」"
created_at: "2026-12-10T19:41:39+08:00"
updated_at: "2026-12-10T22:55:45+08:00"
closed_at: "2026-12-10T22:55:45+08:00"
closed_reason: "修正 T1088 `e7dc3ffd` 隨 `v0.8.3-pre.1` 發佈；驗證：安裝版 `0.8.3-pre.1` 隔離實例自動驗收 T1104（D1 90 s 草稿提醒、D2 點提醒切到塔台並帶出「📨 待送」、D3 ↑↓ 回原位放行，各 2 輪 PASS，D847）。點真的系統通知時視窗是否還原到前景未驗（測試端無法產生通知點擊的 user activation），另由 U-189 決定"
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
| **狀態** | 🚫 CLOSED（T1088 `e7dc3ffd`，`v0.8.3-pre.1` 自動驗收 T1104 PASS，D847） |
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
- 2026-12-10 19:48 T1086 DONE（`7e7dd8e5`，D805）：**原因找到——BAT 的草稿狀態過時**。19:30 一個 ↑ 鍵（`cause=csi:A`）設起草稿，之後輸入框被清空（↓ 回到空白、Esc Esc、Backspace、Ctrl+U 等），BAT 只認 Enter / Ctrl+C / `user-prompt-submit` 為清除，所以一直判有草稿；使用者按 Enter 時框是空的（之後沒有 submit hook 可證）。12-03 起 6 次 `draft` 保留：4 次真草稿（1 分鐘內自然放行），2 次（12-09、12-10）同型過時草稿、都拖到 5 分鐘提醒。與換新對話、啟動 prompt 回合、提示期間單鍵無關。修正方向見 T1086 回報區（↑↓ 回原位恢復無草稿、Esc Esc、事後偵測日誌、提醒提前且說明來源）；🔴 不做逾時自動放行。維持 OPEN，等使用者決定修正範圍（U-174）。
- 2026-12-10 19:50 U-174：A → FIXING，修正單 T1088（日誌＋事後偵測、提醒 90 s 並說明來源、↑↓ 回原位先實測再做；D806）。
- 2026-12-10 20:23 T1088 DONE → FIXED（`e7dc3ffd`，分支 `ct/T1088`，D828）：草稿清除 / 放行原因與按鍵類別日誌、`draft stale? … enter-without-submit` 事後偵測、↑↓ 回原位恢復無草稿（claude 2.1.331 實測成立，只在塔台回合未進行時套用）、草稿提醒 90 s 並說明來源、點通知帶出「📨 待送」。Esc Esc / Ctrl+U 清空仍會留下過時草稿（未做，可用日誌量發生率）。待：批次合併、發版後實機點一次提醒通知。
- 2026-12-10 22:05 隨 `v0.8.3-pre.1` 發佈（D844），維持 FIXED，待實機驗收（A-42）後 CLOSED。
- 2026-12-10 22:55 CLOSED（D847）：安裝版 `0.8.3-pre.1` 隔離實例自動驗收 T1104 PASS——90 s 草稿提醒（內文與 `notifyHoldReminderText` 逐字相同）、點提醒切到塔台工作區並打開「📨 待送」（前景 / 背景 / 最小化三種狀態）、↑ 保留 / ↓ 回原位放行、↑↓ 後的通知不保留，各 2 輪。殘留：點真的 Windows 通知時，背景或最小化的視窗會不會到前景未驗（點擊處理只呼叫 `window.focus()`），由 U-189 決定。Esc Esc / Ctrl+U 清空的過時草稿照舊未做（延後，看 `draft stale?` 日誌發生率）。

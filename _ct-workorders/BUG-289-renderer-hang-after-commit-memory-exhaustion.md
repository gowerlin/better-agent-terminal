---
schema_version: 1
schema_kind: bug
id: BUG-289
title: "系統認可記憶體用完約 1 分鐘後，BAT 畫面（renderer）卡住、記憶體恢復後也沒自己恢復（打不了字、不能切分頁），只能結束整個 BAT（Windows，`v0.8.5-pre.6`）"
status: CLOSED
severity: medium
reproducibility: "未重現：2026-12-30 一次；推論條件見下方〈重現條件〉"
created_at: "2026-12-30T20:07:11+08:00"
updated_at: "2027-01-02T14:56:34+08:00"
closed_reason: "verified: v0.8.5-pre.7 installed-build acceptance T1200 A / B PASS (D1147)"
impact:
  - renderer
  - gpu-process
  - quit-flush
links:
  discovered_in: "BMad-Guide 塔台 ADVISORY（2026-12-30 20:05，跨 session 訊息＋該 repo `_ct-workorders/_handover-2026-12-30-bat-renderer-hang-after-oom-advisory.md`；調查報告 BMad-Guide T0744 `_ct-workorders/research/T0744-bat-restart-2026-12-30-1950.md`）"
  related: [BUG-273, T1100, T0669, BUG-136]
---
# BUG-289 — 記憶體耗盡後 renderer 卡住不恢復

| 欄位 | 內容 |
|------|------|
| 嚴重度 | 🟡 medium（少見的外部條件才觸發；但觸發後唯一出口是結束整個 BAT，使用者勾了「一併停止 Terminal Server」，4 個 Claude session 被結束、1 個 Worker 分頁沒被還原） |
| 可重現 | 未重現（2026-12-30 一次） |
| **狀態** | 🚫 CLOSED（T1196 隨 `0.8.5-pre.7` 發佈；安裝版自動化驗收 T1200 A / B PASS，D1147） |
| 回報者 | BMad-Guide 塔台（ADVISORY，D1524） |

## 現象

- 預期：外部行程把記憶體用完、之後釋放，BAT 畫面恢復可用；或至少讓使用者只重新載入視窗（保留 PTY），不必結束整個 BAT。
- 實際（2026-12-30，UTC+8，Windows，BAT `0.8.5-pre.6`）：
  - 19:46～19:47 另一專案的自寫工具洩漏記憶體約 103 GB，系統認可記憶體用完（System `Resource-Exhaustion-Detector` 2004，19:46:41）；19:47:36 該行程被結束，19:47:41 記憶體恢復。
  - BAT GPU 子行程 `11:47:03Z`～`11:47:21Z` 當掉 3 次（`[CRASH] child-process-gone type=GPU`，`exitCode=34`），第三次後改軟體繪圖；renderer 同一秒停止記錄（最後一筆 `[RENDERER]` `11:47:21.712Z`）。
  - 記憶體恢復 2 分 40 秒後畫面仍沒回應：打不了字、不能切分頁。主行程、RemoteServer、Terminal Server 正常（沒有 `[main-stall]`，19:50:14 仍派出 Worker）。
  - `11:48:28Z` `close requested (windows=1)` 沒有執行；`11:50:20.364Z` `[quit] user confirmed quit (stopTerminalServer=true)`；`11:50:22Z` `flushed 1 renderer(s) (1 timed out / gone)`。
  - 沒有 `Application Hang` 1002、`AppHangB1`、renderer 傾印。
- 證據：`%APPDATA%\BetterAgentTerminal\Logs\debug-20261230-193215.log`（使用者本機）。

## 重現條件（推論，未重現）

Windows，BAT 開著數個分頁，讓另一個行程把認可記憶體用完約 1 分鐘再釋放（當時分頁檔固定 16 MB，認可上限約等於實體記憶體）。

## 已知 / 推測

- 推測：GPU 程序連續當掉、改軟體繪圖之後，renderer 在記憶體不足時卡住，記憶體恢復後也沒有離開。BAT 目前沒有記錄 `BrowserWindow` `unresponsive`／`responsive`，也沒有「renderer 沒回應時重新載入視窗」的出口。
- 推測：離開時 renderer 沒回應，flush-save 逾時（`1 timed out / gone`），最後的分頁清單沒存到 → Worker 分頁沒被還原。
- 待查：GPU `exitCode=34` 的意思；View → Reload 在這種情況是否有效（本次沒驗證）。

## 回報者的建議（BMad-Guide，只是建議）

1. 記錄 `BrowserWindow` 的 `unresponsive`／`responsive` 事件與離開對話框開啟的時間。
2. renderer 長時間沒回應時提示重新載入視窗（保留 PTY）。
3. 查 GPU `exitCode=34`；軟體繪圖切換後 renderer 為何停住。
4. 使用者端說明：畫面卡住先試 View → Reload；離開時不勾停止 Terminal Server，重開選「保留」接回 PTY 與 Worker。

## 處理紀錄

- 2026-12-30 20:07 開單（OPEN），處理方式待使用者裁示（U-290）。
- 2026-12-30 20:12 U-290：A（D1125）→ 修正單 T1196（記錄、提示重新載入視窗保留終端、查證 `exitCode=34` 與 flush 逾時）。
- 2026-12-30 20:34 T1196 修正（`ct/T1196` `ff2e4b7f`）：每個視窗記 `[renderer-unresponsive] start` / `end`（單調毫秒），Chromium `unresponsive` 後 5 s 提示「重新載入視窗（終端保留）／繼續等待」，重載 = `forcefullyCrashRenderer()` 後等 `render-process-gone` 再 `reload()`（View→Reload 路徑，e2e 實測分頁接回同一個 PTY）；離開對話框開啟時記沒回應的視窗。查證：`exitCode=34` = Chromium `RESULT_CODE_GPU_EXIT_ON_CONTEXT_LOST`；flush 逾時是 T0504 設計行為；Worker 分頁沒還原 = 卡住的 renderer 沒處理 `terminal:created-externally`、沒存檔（後續建議見 T1196 回報區）。狀態 FIXED，等發版後驗收。
- 2027-01-02 14:56 安裝版 `0.8.5-pre.7` 自動化驗收 T1200 PASS（3 次執行，最後一次在 `13f6046c`）：renderer 真的卡住後 5.0 s 出現「畫面沒有回應」對話框；「重新載入視窗（終端保留）」→ 新 renderer 程序、Recovery「恢復 session」接回同一個 PTY（shell pid 不變）；「繼續等待」→ 不重載、renderer 恢復後照常；沒卡住或不到 5 s 的 hang 不提示。→ CLOSED（D1147）。實際記憶體耗盡的情境未重現（本來就是外部條件），以 `unresponsive` 替身驗證提示與重載路徑。

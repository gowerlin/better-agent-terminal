---
schema_version: 1
schema_kind: bug
id: BUG-279
title: "待辦分頁的回答早於塔台選單出現（menu_open 還沒寫、或回合已結束）時 BAT 直接送出，之後選單才打開，BAT 不送 Esc，選單卡住"
status: CLOSED
severity: medium
reproducibility: "時機相關：CT 寫入 awaiting_user 到打開原生選單之間的幾秒內，從待辦分頁回答"
created_at: "2026-12-12T03:04:43+08:00"
updated_at: "2026-12-12T04:27:00+08:00"
closed_reason: "修正 T1126 經 T1127 進 `main` `30ddcddb`，隨 `v0.8.3-pre.6` 發佈；驗證：使用者安裝版實機驗收 A-46（① 題目一出現就回答、② 回合結束後回答且下一回合又開同一題）PASS，D915"
impact:
  - notify-hold
  - tower-inbox
links:
  discovered_in: "使用者回報（2026-12-12）：CT 寫入問題、BAT 已顯示，但終端還沒出現選單時 BAT 就送出回答，之後選單出現並卡住；U-212：A（D904）"
  related: [T1126, BUG-250, T1021, T0965, T0968, BUG-278]
---
# BUG-279 — 回答早於選單出現，選單卡住

| 欄位 | 內容 |
|------|------|
| 嚴重度 | 🟡 medium（回答有送進塔台，但選單擋住終端，要使用者手動點掉） |
| 可重現 | 時機相關 |
| **狀態** | 🚫 CLOSED（`v0.8.3-pre.6` 使用者實機驗收 A-46 PASS，D915） |
| 回報者 | 使用者（專案E 塔台；本塔台也發生過一次） |

## 現象

- 預期：使用者在待辦分頁回答 `U-n` 後，若塔台接著打開同一題的原生選單，BAT 先送 Esc 關掉選單，再送回答，或回答已送出時直接把選單關掉（T0965 / T0968 / T1021 的設計）。
- 實際：BAT 判定可以直接送出（`[notify-hold] answer … (sending)`、`reason=none`）。2～9 秒後選單才打開（`blocked reason=question`），BAT 沒有待送的回答，也就不送 Esc，選單一直停著，直到使用者用滑鼠點掉（`cleared (mouse press)`）。

## 日誌判讀（BAT `0.8.3-pre.3` / `0.8.3-pre.4`，時間為 UTC）

| 回答 | 塔台 | `menu_open`（BAT 讀到的） | 回合 | 選單打開 | 結束方式 |
|---|---|---|---|---|---|
| U-10（12-11 11:18:49） | 專案E | `U-10` | **已結束**（11:17:56 stop） | +5.2 s | +30 s 滑鼠 |
| U-59（12-11 18:41:59） | 專案E | **none** | 進行中 | +2.7 s | +16 s 滑鼠 |
| U-61（12-11 18:54:00） | 專案E | **none** | — | +9.3 s | +39 s 滑鼠（其間 U-62 的回答因 `no-menu-open` 不送 Esc） |
| U-209（12-10 19:25:22） | 本塔台 | **none** | 進行中 | +4.8 s | +11 s 滑鼠 |

同期其他回答（U-5～U-9、U-14～U-17、U-22 等）在 `menu_open` 已寫、回合進行中，走 T1021 `menu-pending`：選單打開後 BAT 送 Esc，再送回答，全部正常。

兩個原因：

1. **`menu_open` 還沒寫**：CT 6.5.1 的建議順序是先寫 `awaiting_user`，檢查後再 commit（`auto_commit: on`），然後另一個 Edit 加 `menu_open`，接著開選單。待辦分頁在第一筆寫入時就顯示題目，到 `menu_open` 寫入前有數秒空檔。
2. **回合已結束**：T1021 的 `menu-pending` 只在塔台回合進行中成立；回合結束時 `menu_open` 仍在，回答被直接送出並開新回合，新回合裡又打開選單。

## 處置

- 2026-12-12 03:04 開單並 → FIXING：修正單 T1126（U-212：A，D904）。另以 `_handover-2026-12-12-menu-open-same-write.md` 建議 CT 在同一筆寫入加 `menu_open`。
- 2026-12-12 03:13 CT 採納兩項，出 CT 6.10.1（同一筆寫入、AskUserQuestion header 只放題號，D906）。
- 2026-12-12 03:40 → FIXED：T1126 `23fdcc70` / `00639c18`（`ct/T1126`，D909）。
  - (a) 視窗首見 < 60 s 的新題、回合中 → 先扣住，選單打開時送 Esc 再送回答。
  - (b) hook 回報選單 header 題號；每題都已回答並送出 → BAT 送 Esc 關選單。
  - 待辦分頁顯示「選單即將打開」提示。
- **驗收**（實機，CLOSED 依據）：
  - ① 題目一出現就在待辦分頁回答（`menu_open` 還沒寫、回合中）→ 出現新提示，選單打開後自動關掉再送出。
  - ② 回合結束後才回答、CT 新回合又開同一題選單 → 選單自動關閉。
  - 日誌看 `menu pending … fresh question` 與 `menu esc (already answered: …)`。
- 2026-12-12 03:53 經合併工單 T1127（模式 ②，驗收全綠）進 `main` `30ddcddb`（D912）；已觸發 `v0.8.3-pre.6`（run `48862924224`）。建議搭配 CT >= 6.10.1（header = 題號；舊 CT 時 (b) 不動作，(a) 照常）。
- 2026-12-12 04:24 `v0.8.3-pre.6` 發佈完成（04:16 建立 release，文件與網站同步，D914）；實機驗收 A-46（上列 ①②）。
- 2026-12-12 04:27 使用者回答「A-46：完成」：`v0.8.3-pre.6` 實機驗收 ①② 通過 → CLOSED（D915）。

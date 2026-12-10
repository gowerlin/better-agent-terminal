---
schema_version: 1
schema_kind: bug
id: BUG-273
title: "macOS 偶發 11～14 秒無回應（spindump `slow hid response`），卡住時各程序 CPU 不高，原因未明"
status: OPEN
severity: medium
reproducibility: "低：issue #39 回報者一天內數次（12:59 約 14 s、14:38 約 12 s；17:03、16:09 較可能是整機變慢）；其他平台未見"
created_at: "2026-12-10T20:10:48+08:00"
updated_at: "2026-12-10T22:05:15+08:00"
impact:
  - macos
  - responsiveness
links:
  discovered_in: "GitHub issue #39（日誌分析）；T1093 評估；U-183：A（D823）"
  related: [T1093, T1100, BUG-269, T0704]
---
# BUG-273 — macOS 偶發 11～14 秒無回應

| 欄位 | 內容 |
|------|------|
| 嚴重度 | 🟡 medium（整個視窗停住十幾秒，原因未明） |
| 可重現 | 低，條件未知 |
| **狀態** | 📂 OPEN（診斷日誌 T1100 `bb2d5820` 已完成，待合併發版後收集卡頓當下的資料，D829） |
| 回報者 | issue #39 提出者 |

## 現象（回報者整理）

- 12:59（約 14 s）、14:38（約 12 s）兩次 BAT 主程序與畫面程序的日誌同時空白，macOS spindump 同時記錄 BAT `slow hid response`（13.6 s / 11.8 s），其他 App 正常。
- 卡住期間各程序 CPU 不高；沒有 ERROR / WARN / 崩潰；空白期間沒有 helper 呼叫。兩次都在 Skia Graphite 開啟時發生（與 BUG-269 無直接關聯）。
- 關閉行內組字後 17:03、16:09 仍有卡頓，輸入法不能單獨解釋。

## 候選原因（T1093，皆未證實）

1. 主程序同步子程序呼叫：`electron/handlers/git.ts` 的 git / gh handler 用 `execFileSync`（timeout 5～15 s），磁碟忙時（當時有建置、防毒、Spotlight）可能讓主程序停住。
2. macOS 輸入法查詢游標位置時主程序等畫面程序（`fixImePosition`）。
3. 系統資源被搶占。

## 缺的資料

主程序事件迴圈停頓沒有可靠紀錄（`[heartbeat] late pong` 不一定記到、沒有毫秒數），畫面程序沒有長任務紀錄，git 同步呼叫沒有耗時紀錄。

## 處置

- 2026-12-10 20:10 開單（U-183：A，D823）→ FIXING：診斷工單 T1100（只記錄、不改行為）；有資料後再決定修法（例：git handler 改非同步）。請回報者下次卡住時執行 `sample <主程序 PID> 10`（issue 回覆時一併說明）。
- 2026-12-10 20:24 T1100 DONE（`bb2d5820`，分支 `ct/T1100`，D829）：只加日誌、不改行為——`[main-stall] ~<ms>ms`（每 1 s 計時器、≥ 2 s 記）、`late pong … <ms>ms since the previous pong`、`[renderer-longtask] ~<ms>ms`（≥ 1 s、1 s 內合併）、`[git] slow <子命令> <ms>ms`（≥ 1 s，只記子命令名）。狀態改回 OPEN：等合併發版後，回報者卡住時的日誌＋ `sample` 再找根因。
- 2026-12-10 22:05 診斷日誌隨 `v0.8.3-pre.1` 發佈（D844）；issue #39 已請回報者下次卡住時附日誌與 `sample`。

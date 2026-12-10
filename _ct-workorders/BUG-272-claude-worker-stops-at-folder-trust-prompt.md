---
schema_version: 1
schema_kind: bug
id: BUG-272
title: "claude Worker 派到從沒開過的資料夾時停在 claude 的「信任這個資料夾？」提示，`--wait-started` 回 `LAUNCH_UNCONFIRMED`，要使用者手動確認"
status: OPEN
severity: low
reproducibility: "派工到 claude 從沒信任過的資料夾時（例 CT 驗收的暫存 repo）；T1087 期間 1 次（12-08 02:55Z）"
created_at: "2026-12-10T19:53:54+08:00"
updated_at: "2026-12-10T19:53:54+08:00"
impact:
  - dispatch
  - claude-cli
links:
  discovered_in: "T1087（PLAN-067 第 3 次週清查）〈改善計畫〉4；U-175：B（D808）"
  related: [T1087, T1090, T1038, BUG-257, T1037, BUG-256, T0600]
---
# BUG-272 — claude Worker 停在資料夾信任提示

| 欄位 | 內容 |
|------|------|
| 嚴重度 | 🟢 low（只影響派到新資料夾的第一次；yolo 流程會卡住直到使用者發現） |
| 可重現 | 派到 claude 沒信任過的資料夾 |
| **狀態** | 📂 OPEN（研究 T1090：claude 有沒有只對該次 cwd 生效的信任方式，D808） |
| 回報者 | 塔台（週清查 T1087） |

## 現象

- 12-08 02:55:45Z CT 驗收派 claude Worker 到系統暫存目錄下的測試 repo，30 s 內沒有 `SessionStart`，`--wait-started` exit 8（`LAUNCH_UNCONFIRMED`）。
- 分頁一直 `idle`；使用者 02:56:21 在該分頁按方向鍵與 Enter 確認信任後，02:56:23 才 `session-start`。
- codex（T1038 / BUG-257）與 agy（T1037 / BUG-256）派工已只對 spawn cwd 自動信任，claude 派工沒有對應處理。

## 處置

- 2026-12-10 19:53 開單（OPEN，low，U-175：B，D808）；先研究 claude CLI 的信任機制（T1090），有安全的單次信任方式再開修正單。

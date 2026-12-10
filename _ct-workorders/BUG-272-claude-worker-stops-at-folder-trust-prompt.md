---
schema_version: 1
schema_kind: bug
id: BUG-272
title: "claude Worker 派到從沒開過的資料夾時停在 claude 的「信任這個資料夾？」提示，`--wait-started` 回 `LAUNCH_UNCONFIRMED`，要使用者手動確認"
status: CLOSED
severity: low
reproducibility: "派工到 claude 從沒信任過的資料夾時（例 CT 驗收的暫存 repo）；T1087 期間 1 次（12-08 02:55Z）"
created_at: "2026-12-10T19:53:54+08:00"
updated_at: "2026-12-10T22:55:45+08:00"
closed_at: "2026-12-10T22:55:45+08:00"
closed_reason: "修正 T1097 `5f33d6a9` 隨 `v0.8.3-pre.1` 發佈；驗證：安裝版 `0.8.3-pre.1` 隔離實例自動驗收 T1104（T1 信任提示 ⚠️、T2 選 Yes 後清除、T3 helper 派工 Worker ⚠️，各 2 輪 PASS，D847）"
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
| **狀態** | 🚫 CLOSED（T1097 `5f33d6a9`，`v0.8.3-pre.1` 自動驗收 T1104 PASS，D847） |
| 回報者 | 塔台（週清查 T1087） |

## 現象

- 12-08 02:55:45Z CT 驗收派 claude Worker 到系統暫存目錄下的測試 repo，30 s 內沒有 `SessionStart`，`--wait-started` exit 8（`LAUNCH_UNCONFIRMED`）。
- 分頁一直 `idle`；使用者 02:56:21 在該分頁按方向鍵與 Enter 確認信任後，02:56:23 才 `session-start`。
- codex（T1038 / BUG-257）與 agy（T1037 / BUG-256）派工已只對 spawn cwd 自動信任，claude 派工沒有對應處理。

## 處置

- 2026-12-10 19:53 開單（OPEN，low，U-175：B，D808）；先研究 claude CLI 的信任機制（T1090），有安全的單次信任方式再開修正單。
- 2026-12-10 20:07 T1090 DONE（`131e9c41`，D816）：claude 2.1.331 / 2.1.339 **沒有**只對該次 cwd、不寫使用者設定的信任方式（`--settings`、`--dangerously-skip-permissions` 都無效；只有未記載的內部 env，範圍過大）。提示期間 hooks 被擋，故 `--wait-started` 回 `unconfirmed`。已信任 repo 的子目錄與 worktree 不受影響。建議：日誌辨識＋文件已知限制；`--wait-started` 帶提示需 CT 協調；代按 Yes 需使用者決定。修法待 U-178。
- 2026-12-10 20:10 U-178（自由回答）：在 UI 醒目提示，讓別的工作區也看得到 → FIXING，T1097（偵測信任提示、接上「等待使用者」⚠️、日誌與文件；不改 `blockedReason` 契約、不代按 Yes，D819）。
- 2026-12-10 20:28 T1097 DONE → FIXED（`15d0a86b`、`5f33d6a9`，分支 `ct/T1097`，D831）：`ClaudeTrustPromptWatcher` 在 BAT 寫入 claude 啟動命令後 5 分鐘內、第一個 hook 之前，從輸出同時認出 `Quick safety check` 與 `Yes, I trust this folder`（去 ANSI 與空白、跨 chunk）→ attention 推送 `blockedReason: trust`，接上「等待使用者」⚠️（縮圖、各工作區列、頁籤標題、收合窄列、detached 彙總）；輸入 / 滑鼠 / hook / PTY 結束 / recovery 清除。只在 BAT 內部 attention，`terminal:get-state` 等 CT 契約不變。限制：BAT 重開接回、手動再打 `claude`、raw command 派工的分頁不觀察。待：批次合併、發版後實機開 claude 到沒信任過的資料夾確認 ⚠️ 出現與消失。
- 2026-12-10 22:05 隨 `v0.8.3-pre.1` 發佈（D844），維持 FIXED，待實機驗收（A-42）後 CLOSED。
- 2026-12-10 22:55 CLOSED（D847）：安裝版 `0.8.3-pre.1` 隔離實例自動驗收 T1104 PASS——內嵌 claude 到 temp 新資料夾停在信任提示時 `launch-suspect … pattern="claude folder trust"`、縮圖與另一個工作區的列 ⚠️（tooltip 正確）、選 Yes 後清除並淡化、看過後消失且不再出現；helper 派 Worker 到新資料夾 `--wait-started` 照舊 exit 8 `unconfirmed`、Worker 標籤 ⚠️ `trust`，各 2 輪。

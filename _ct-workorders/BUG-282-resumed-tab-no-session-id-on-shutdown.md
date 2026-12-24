---
schema_version: 1
schema_kind: bug
id: BUG-282
title: "從「被中斷的 agent 分頁」一鍵恢復的 claude 分頁若沒回報 SessionStart，下次關機的結束紀錄仍沒有 session id"
status: FIXED
severity: low
reproducibility: "2026-12-11 一次：一鍵恢復 8 個分頁後，其中 2 個 Worker 到關機前都沒有 hook 回報（T1138）"
created_at: "2026-12-18T10:07:19+08:00"
updated_at: "2026-12-18T10:17:40+08:00"
impact:
  - windows
  - shutdown
  - interrupted-agents
links:
  discovered_in: "T1138（PLAN-067 第 4 次週清查）〈改善計畫〉3；U-227：D（D945）"
  related: [BUG-271, T1089, T1138, T1143, T0766]
---
# BUG-282 — 一鍵恢復後沒回報 SessionStart 的分頁，關機紀錄沒有 session id

| 欄位 | 內容 |
|------|------|
| 嚴重度 | 🟢 low（下次關機後一鍵恢復退回 `--resume` 選單） |
| 可重現 | 偶發：恢復後 claude 沒回報 SessionStart 的分頁 |
| **狀態** | ✅ FIXED（T1143 `c063849d`，待合併、發版後以週清查日誌驗收，D950） |
| 回報者 | 塔台（週清查 T1138） |

## 現象

- 2026-12-11 06:16 使用者從「被中斷的 agent 分頁」一次恢復 8 個分頁，renderer 都回 `resume … → ok mode=session`；其中 2 個 helper Worker 由主行程 `resumed dispatch … mode=session`（恢復當下 BAT 知道 session id）。
- 這 2 個分頁到 07:18 Windows 關機前都沒有任何 hook 回報（沒有 `session-start`），tracker 沒有 session id，結束紀錄補不回來，下次啟動列成 `session=unknown`。
- BUG-271（關機前 Terminal Server 先死）已修好並驗收（D942）；本單是另一種情況。

## 修正方向（T1138 建議，交 T1143 查證）

- 恢復時把恢復用的 session id 先記成該分頁的暫定值，收到 SessionStart 再覆蓋；
- 對恢復的分頁套用 launch-suspect：N 秒內沒有 SessionStart 記一行，下次遇到就知道 claude 有沒有真的啟動。

## 狀態

- 2026-12-18 10:07（D945）開單 FIXING：U-227：D → 修正單 T1143。
- 2026-12-18 10:17（D950）FIXED：T1143 `c063849d`（分支 `ct/T1143`），待同批合併；發版後下次週清查看 `[claude-session] provisional` / `resumed tabs` / `launch-suspect … resumed without session-start`。
- 2026-12-18 10:29（D954）T1143 經 T1145 ff 進 main `dda1c453`，待發版後週清查驗收。
- 2026-12-25 04:18 T1179 週清查：本期沒有一鍵恢復（`resumed dispatch … mode=session` 0），驗收無資料；被中斷清單 16 筆全部帶 session。維持 FIXED，留到下次週清查。
- 2026-12-18 11:17（D960）隨 `v0.8.4-pre.1` 發佈，待週清查日誌驗收。

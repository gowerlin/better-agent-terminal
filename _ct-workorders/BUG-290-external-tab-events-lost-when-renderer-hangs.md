---
schema_version: 1
schema_kind: bug
id: BUG-290
title: "renderer 卡住、當掉或重新載入時，主行程送出的 `terminal:created-externally`（helper 派工的新分頁）與 `terminal:close-requested`（`--close-worker`）沒被處理就遺失：Worker 的 PTY 還在跑但畫面沒有分頁、存檔沒有它，該關的分頁也沒關"
status: CLOSED
severity: medium
reproducibility: "推論可穩定重現：renderer 卡住期間 helper 派工或 `--close-worker`，之後重新載入或結束 BAT（T1196 查證）"
created_at: "2026-12-30T20:37:52+08:00"
updated_at: "2027-01-02T14:56:34+08:00"
closed_reason: "verified: v0.8.5-pre.7 installed-build acceptance T1200 C PASS (D1147)"
impact:
  - helper-dispatch
  - close-worker
  - workspace-persistence
links:
  discovered_in: "T1196 回報區〈查證結論〉第 3 點與〈後續建議〉第 1 點（BUG-289 調查）"
  related: [BUG-289, T1196, T0535, T0523, T1068]
---
# BUG-290 — renderer 沒處理的分頁事件會遺失

| 欄位 | 內容 |
|------|------|
| 嚴重度 | 🟡 medium（Worker 的 PTY 在 Terminal Server 上繼續跑卻沒有分頁，塔台看得到通知、使用者看不到；BUG-289 那次就因此少還原一個 Worker 分頁。T1196 新增的「重新載入視窗」讓這條路更容易遇到） |
| 可重現 | 推論可重現（見 frontmatter） |
| **狀態** | 🚫 CLOSED（T1198 隨 `0.8.5-pre.7` 發佈；安裝版自動化驗收 T1200 C PASS，D1147） |
| 回報者 | T1196 Worker（查證） |

## 現象

- 預期：helper 派工建立的分頁、`--close-worker` 的關閉請求，在 renderer 恢復或重新載入後仍會生效；分頁與存檔一致。
- 實際（T1196 查證，BUG-289 的 2026-12-30 19:50 實例）：helper 派工由主行程送 `terminal:created-externally`、`--close-worker` 送 `terminal:close-requested`，都要 renderer 處理（加進 store 並存檔／關分頁）。renderer 卡住時訊息留在佇列；renderer 被結束或重新載入時訊息消失。主行程沒有重送機制 → 重開或重載後只從存檔還原，存檔裡沒有那個 Worker 分頁；`close requested (windows=1)` 的分頁也沒關。

## 處理紀錄

- 2026-12-30 20:37 開單（OPEN），U-292：A（D1129）→ 修正單 T1198（等 T1197 合併進 main 後派）。
- 2026-12-30 21:00 T1198 修正（`ct/T1198` `97a7ceb8`）：主行程記住 helper 派工的 `terminal:created-externally`（到分頁進存檔）與 `--close-worker` 的 `terminal:close-requested`（到 PTY 結束），視窗就緒時（T1025 的 `terminal:resend-tower-roles`）依原順序補送給該本機視窗；Recovery 提示期間等 `pty:create` 放行後才送。唯一實作 `electron/pending-tab-events.ts`。e2e `e2e/t1198-resend-pending-tab-events.spec.ts`：卡住期間派的分頁重載後出現並接著同一個 shell、被關的分頁已關。BAT 整個重開不補回（評估見 T1198 回報區）。狀態 FIXED，等發版後驗收。
- 2027-01-02 14:56 安裝版 `0.8.5-pre.7` 自動化驗收 T1200 情境 C PASS：renderer 卡住期間安裝版 helper 派 W2、對 W1 送 `--close-worker`（都 exit 0、存檔不變）→ 重新載入 → `[pending-tab-events] resend created=1 close=1`；W2 分頁出現、進存檔、接著同一個 shell；W1 從存檔消失、PTY 結束。→ CLOSED（D1147）。BAT 整個重開時補回仍是低優先候選（不在本 BUG 範圍）。

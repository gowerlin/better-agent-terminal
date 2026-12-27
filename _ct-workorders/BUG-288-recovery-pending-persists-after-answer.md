---
schema_version: 1
schema_kind: bug
id: BUG-288
title: "回答 Terminal Server Recovery 提示後，helper 派工仍持續回 `RECOVERY_PENDING`（exit 1、不建分頁），主程式沒有重開；同時新開的終端主畫面空白（`v0.8.5-pre.4`）"
status: OPEN
severity: high
reproducibility: "未知：2026-12-27 一天內 3 次（16:40、17:23、17:25），第 1 次回答後放行，第 2、3 次在使用者說已回答後仍被擋"
created_at: "2026-12-27T17:35:06+08:00"
updated_at: "2026-12-27T17:35:06+08:00"
impact:
  - helper-dispatch
  - recovery-create-hold
  - terminal-create
links:
  discovered_in: "專案B TextChat 塔台交辦（2026-12-27 17:29，使用者轉交＋跨 session 訊息）"
  related: [T0578, T0580, T1006, BUG-146, BUG-244, T0861]
---
# BUG-288 — 回答 Recovery 提示後派工仍回 `RECOVERY_PENDING`

| 欄位 | 內容 |
|------|------|
| 嚴重度 | 🔴 high（塔台派工被擋、看不到要回答的提示；照 CT 規則塔台不重試，只能請使用者手動開分頁） |
| 可重現 | 未知（2026-12-27 一天 3 次） |
| **狀態** | 📂 OPEN（T1182 診斷中） |
| 回報者 | 專案B TextChat 塔台（交辦檔在該 repo `_ct-workorders/_handover-2026-12-27-bat-recovery-pending-stuck.md`，截圖 `_ct-workorders/_attachments/2026-12-27-bat-new-terminal-blank.png`） |

## 現象

- 預期：BAT 重開、Terminal Server 存活時跳出 Recovery 提示；使用者回答後放行（`releaseCreatesOnReplayList` / `releaseCreates`），之後 helper 派工都建得出分頁，直到 BAT 下次重開。
- 實際（2026-12-27，UTC+8，BAT `0.8.5-pre.4`、CT 6.14.0）：
  - 16:40 派工 → exit `1`、`RECOVERY_PENDING`，沒有分頁。
  - 16:46:05 開機；16:48:06 BAT 主程式啟動（日誌 `debug-20261227-164807.log`）。
  - 16:50 使用者回答提示後派工 exit `0`、`started:` 已確認。
  - 17:04:48 同一個主程式底下多了兩個 renderer 程序，主程式沒有重開。
  - 17:23 `--close-worker` exit `0`；同一分鐘派工 → exit `1`、`RECOVERY_PENDING`。
  - 17:24 使用者說已回答提示；17:25 重派仍 exit `1`、`RECOVERY_PENDING`。
  - 這段期間 `--set-role`、`--close-worker` 都 exit `0`，只有建立分頁被擋。
  - stderr 三次一字不差：`Error: Failed to create terminal (RECOVERY_PENDING): BAT is waiting for the answer to its Terminal Server recovery prompt (BAT was reopened while its Terminal Server kept the terminals running). Not created: answer the prompt in the BAT window, then dispatch again.`
  - 17:25 之後使用者截圖：視窗標題 `Better Agent Terminal - Default:1`，另一個工作區新開的 `New Terminal` 主畫面只有空心游標、沒有提示字元，縮圖卻顯示 `$ _`；右側待辦分頁「沒有已宣告的塔台分頁」。
  - 17:33:03 BAT 再次啟動（日誌 `debug-20261227-173303.log`），之後本塔台分頁正常。
  - 17:36:48 本塔台派 T1182 exit 0（沒被擋）；使用者 17:37 又回答一次提示；17:37:20 專案B TextChat 重派 TC-T0127 exit 0，BAT 沒有自己補開分頁。提示畫面和 hold 狀態可能不同步（T1182 補充 #1）。

## 已知 / 推測

- 〔推論〕主畫面空白而縮圖有 `$ _`，與「`pty:create` 卡在 `whenCreatesReleased`」相符：主行程在 16:50 放行後又進入 hold。
- 〔推論〕17:04:48 的兩個 renderer（另開視窗、View→Reload、detached 視窗？）在成功與被擋之間，可能讓 hold 重新開始，或提示出現在使用者沒在看的視窗。
- 錯誤訊息固定寫「BAT was reopened…」，這次主程式沒有重開，訊息會誤導；也沒指出提示在哪個視窗。

## 修正方向

T1182 先由日誌找出根因，再決定修法。

## 驗收

- 回答 Recovery 提示後，同一個主程式的生命期內（含另開視窗 / 重新載入）helper 派工不再回 `RECOVERY_PENDING`；真的還在等回答時，錯誤訊息說得出提示在哪裡。

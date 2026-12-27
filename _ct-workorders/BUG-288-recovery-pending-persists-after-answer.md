---
schema_version: 1
schema_kind: bug
id: BUG-288
title: "回答 Terminal Server Recovery 提示後，helper 派工仍持續回 `RECOVERY_PENDING`（exit 1、不建分頁），主程式沒有重開；同時新開的終端主畫面空白（`v0.8.5-pre.4`）"
status: CLOSED
severity: high
reproducibility: "未知：2026-12-27 一天內 3 次（16:40、17:23、17:25），第 1 次回答後放行，第 2、3 次在使用者說已回答後仍被擋"
created_at: "2026-12-27T17:35:06+08:00"
updated_at: "2026-12-27T21:11:19+08:00"
impact:
  - helper-dispatch
  - recovery-create-hold
  - terminal-create
closed_reason: "verified: v0.8.5-pre.6 installed-build acceptance T1189 PASS (D1115)"
links:
  discovered_in: "專案B TextChat 塔台交辦（2026-12-27 17:29，使用者轉交＋跨 session 訊息）"
  related: [T0578, T0580, T1006, BUG-146, BUG-244, T0861]
---
# BUG-288 — 回答 Recovery 提示後派工仍回 `RECOVERY_PENDING`

| 欄位 | 內容 |
|------|------|
| 嚴重度 | 🔴 high（塔台派工被擋、看不到要回答的提示；照 CT 規則塔台不重試，只能請使用者手動開分頁） |
| 可重現 | 未知（2026-12-27 一天 3 次） |
| **狀態** | 🚫 CLOSED（T1182＋T1185 隨 `0.8.5-pre.6` 發佈；安裝版自動化驗收 T1189 PASS，D1115） |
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

## 根因（T1182，日誌為證）

- 〔事實〕這兩次 BAT 執行期都**沒有** Recovery 提示：16:48 的啟動清掉的是孤兒 server（`orphan PID … detected`、`no surviving Terminal Server`）後開新 server；整份日誌沒有 `reload detected … offering recovery`，也沒有 `terminal-server:recover` 的回答。
- 〔事實〕卡住的 hold 是 T1006 的 reload hold：17:04:48 主視窗記了兩行 `did-start-loading`（相隔約 0.1 s）＋ `pty:create held (reload: probing the Terminal Server for live PTYs)`，之後**沒有** `did-finish-load` / `did-fail-load`，所以 hold 一直到 17:33 結束 BAT 都沒放行。前一個執行期（`debug-20261226-155842.log`）16:14:51 一模一樣，16:40 的 `RECOVERY_PENDING` 就是它，到 16:45 Windows 關機才結束。
- 〔事實〕那不是頁面重新載入：之後 renderer 的 render 計數（`TerminalPanel render #46 → #48`）與讀檔快取（`122 unchanged`）照常延續。〔推論〕是 iframe 的載入：Electron 的 `did-start-loading` 對子框架也觸發、`did-finish-load` 只對主框架送；renderer 裡會載入的 iframe 是 Files 分頁的 PDF 預覽（`<iframe src="file://…">`，Chromium PDF 檢視器多開兩個 renderer 程序 = 17:04:48 多出的兩個程序）。
- 〔事實〕使用者 16:50 / 17:24 / 17:37 的「回答」都是待辦分頁的 `A-15`、`A-16`、`A-17`、`A-18`（`[tower-inbox] answer … id=A-n`），不是 Recovery 提示；16:50 放行其實是 16:45 關機重開。
- 〔事實〕新分頁主畫面空白＝同一個 hold：17:26～17:31 每個新分頁 / ⏻ 都記 `pty:create id=… held until the Recovery prompt is answered`，沒有 `released`。

## 修正紀錄（T1182）

- `electron/main.ts`：reload hold 改在 `did-start-navigation` 開始，條件加 `isPageLoadNavigation(details)`（`electron/handlers/pty.ts`：主框架且非同文件導航）；`did-start-loading` 只記日誌。`did-fail-load` 只在主框架失敗時放行，另加 `did-fail-provisional-load`（主框架換頁被取消時 Electron 只送這個）。
- `electron/terminal-command-handlers.ts`：`RECOVERY_PENDING` 訊息改成「BAT was reopened, or its first window reloaded」並指出提示在第一個 BAT 視窗；code 與 exit 1 不變。
- 不變：T0578（提示回答前不 spawn direct shell）、T0580（2 s 後 `RECOVERY_PENDING`、之後不建立）、T1006（真的 reload 從開始載入就 hold、re-probe 決定保留或放行）、T0861 的 hold 與放行。
- 測試：`electron/__tests__/recovery-reload-hold-iframe-t1182.test.ts`（修正前 7 / 7 失敗、修正後通過）；文件：CLAUDE.md 同節、`docs/agent-guide/recovery-create-hold.md`。
- 待驗收：打包版開 Files 分頁的 PDF 預覽後派工，應立即建立（不再 `RECOVERY_PENDING`）；View→Reload 仍跳提示（有存活 PTY 時）。

## 殘留缺口（T1183，D1100）

- T1182 沒涵蓋：主框架換頁在提交前被取消，或換頁途中 renderer 當掉時，Electron 45.2.1 兩個 fail 事件都不送、只送 `did-stop-loading`，reload hold 一樣不放（T1183 實測 S1 / S5～S7）。`main.ts` 註解「a cancelled one (ERR_ABORTED: `did-fail-provisional-load` only)」在 Electron 45 不成立（`did-fail-provisional-load` 只在已提交的錯誤頁送出）。
- BAT 主視窗目前沒有呼叫 `webContents.stop()`，所以會遇到的只有「View→Reload 途中 renderer 當掉」；卡住後再做一次 View→Reload 就會放行。嚴重度低於原 BUG-288（iframe 每次都會觸發）。
- 修法（參考 PR #44）：加 `did-stop-loading` 放行，並在 probe 期間加保護（否則一般 reload 會在 `await probe` 時被提前放行），同時更正註解與 docs。→ U-281。

## 修正紀錄（T1185）

- `electron/reload-recovery-hold.ts`（新、不 import electron）：`createReloadRecoveryHold` 記 reload hold 與 re-probe 狀態、回答何時放行；`isPageLoadNavigation` 移到這裡（`electron/handlers/pty.ts` 轉出）。
- `electron/main.ts`：加 `did-stop-loading` → hold 中、不在 re-probe、沒有 `pendingRecovery`、`!isLoadingMainFrame()` 才 `releaseCreates('reload stopped before finish')`；`did-finish-load` 在第一個 `await` 之前 `beginProbe()`、`finally` 結束（probe 丟例外也放行）；`did-fail-provisional-load` 保留（錯誤頁時與 `did-fail-load` 同送，放行冪等），註解更正。`holdCreates` / `releaseCreates` 與原因字串仍在 `main.ts`。
- 不變：T0578 / T0580 / T1006 / T1182 / T0861。`recovery-create-hold.test.ts`、`holder-reattach.test.ts` 不改且通過；T1182 的 source guard 改成在新寫法下守同一件事。
- 測試：`electron/__tests__/reload-recovery-hold.test.ts`（假 webContents 走 7 個情境＋接線 source guard；拿掉 `did-stop-loading` 放行、probe 保護、`isLoadingMainFrame` 檢查各會讓對應情境失敗）；文件：CLAUDE.md 同節、`docs/agent-guide/recovery-create-hold.md`。commit `ct/T1185` `9332e18e`。
- 待驗收（併入上面 T1182 的打包版驗收）：View→Reload 有存活 PTY 時仍跳提示、沒有時立即放行；PDF 預覽後派工不被擋。換頁途中 renderer 當掉的情境不易重現，以單元測試為準。

## 驗收

- 回答 Recovery 提示後，同一個主程式的生命期內（含另開視窗 / 重新載入）helper 派工不再回 `RECOVERY_PENDING`；真的還在等回答時，錯誤訊息說得出提示在哪裡。

## 驗收紀錄（T1189，D1115）

- 2026-12-27 21:01～21:10：已安裝的 `0.8.5-pre.6` 上跑新 spec `e2e/t1189-acceptance-pre6.spec.ts`（隔離 runtime `e2e-t1189-*`）三次，三次 10 / 10 case PASS。
- A（T1182）：有存活 PTY 時 Files 分頁預覽 PDF，iframe 的 `did-start-loading` ×2 都是 `isMainFrame=false`，沒有 `pty:create held (reload: probing`；新終端約 90 ms 有 shell。
- B（T1006 不回歸）：主視窗 `reload()` → hold → 「reload detected 2 live PTYs — offering recovery」→ Recovery 提示；選「恢復 session」→ 2 個 held create 放行、分頁照常。
- C（T1185）：`reload()` 後立刻 `stop()`、以及不回應的本機 http `loadURL` 後 `stop()`，兩種都只有 `did-stop-loading`，日誌「released (reload stopped before finish)」，新終端 73～114 ms 有 shell。
- 使用者正在用的 BAT 前後都沒被動到；沒有殘留程序與 runtime 目錄。→ CLOSED。

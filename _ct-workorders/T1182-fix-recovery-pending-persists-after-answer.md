---
schema_version: 1
schema_kind: workorder
id: T1182
title: "BUG-288：查明回答 Recovery 提示後派工仍回 `RECOVERY_PENDING`、新終端主畫面空白的根因（讀 2026-12-27 兩份日誌）；根因明確且改動小就修＋測試，否則停下回報修法選項"
type: bugfix
status: DONE
created_at: "2026-12-27T17:35:06+0800"
started_at: "2026-12-27T17:37:07+0800"
updated_at: "2026-12-27T17:46:57+0800"
completed_at: "2026-12-27T17:46:11+0800"
session_ids:
  - "48409861-bdb9-4181-8389-507484f58814"
repo: better-agent-terminal
priority: P1
sizing: M
isolation: worktree
depends_on: []
related:
  - "BUG-288；專案B TextChat 塔台交辦（該 repo `_ct-workorders/_handover-2026-12-27-bat-recovery-pending-stuck.md`，截圖 `_ct-workorders/_attachments/2026-12-27-bat-new-terminal-blank.png`）"
  - "CLAUDE.md「Recovery 提示期間的 `pty:create`（T0578 / BUG-146）」節；`docs/agent-guide/recovery-create-hold.md`；`docs/agent-guide/terminal-server-recovery.md`（BUG-244 / T1006「Recovery「重新開始」不是當機」、PLAN-065 W5 / T0861 自動接回）"
affects_files:
  - electron/main.ts
  - electron/pty-manager.ts
  - electron/handlers/pty.ts
  - electron/terminal-command-handlers.ts
  - src/components/RecoveryPrompt.tsx
  - src/locales/en.json
  - src/locales/zh-TW.json
  - src/locales/zh-CN.json
  - electron/__tests__/
  - src/components/__tests__/
  - CLAUDE.md
  - docs/agent-guide/recovery-create-hold.md
  - _ct-workorders/T1182-fix-recovery-pending-persists-after-answer.md
  - _ct-workorders/BUG-288-recovery-pending-persists-after-answer.md
renew_count: 0
worker_question_timeout: 30
interaction:
  mode_hint: yolo
  interactive: false
  intervention_type: context-dependent
memory_overrides:
  - "🔴 先診斷、再動手：讀 `%APPDATA%/BetterAgentTerminal/Logs/debug-20261227-164807.log`（16:48～17:33 那次啟動）與 `debug-20261227-173303.log`（17:33 再啟動），以及同目錄或 `BAT_USER_DATA` 下 `bat-scripts.log` 2026-12-27 16:30～17:40 的行。找出：① hold（`holdCreates` / `whenCreatesReleased` / `RECOVERY_PENDING`）每次開始與放行的時間與來源；② 16:50 放行後為什麼又進入 hold（17:04:48 多出兩個 renderer：另開視窗、View→Reload、detached、profile 視窗？）；③ Recovery 提示在哪個視窗、有沒有真的顯示給使用者；④ 使用者 17:24 回答的那一次有沒有被主行程收到；⑤ 截圖中新開的 `New Terminal` 主畫面空白、縮圖 `$ _`，是不是同一個 hold 造成（`pty:create` 在等）；⑥ 17:33 的再啟動是使用者重開還是當機。時間線以日誌的時間為準，寫進回報區。"
  - "🔴 不碰使用者正在用的 BAT：不重開、不回答提示、不結束任何程序、不改 userData；需要重現時用隔離 runtime（既有 e2e 的做法）。日誌只引用必要的行，權杖、`batcap.` 值、env 值一律不抄；工作區名稱、路徑裡的客戶名依 `.private/` 的檢查樣式改成代稱（公開 repo，D176），家目錄寫 `<使用者資料夾>`。"
  - "🔴 停止條件：根因明確，而且修法只在 hold 的開始 / 放行判斷、錯誤訊息、Recovery 提示的視窗歸屬這幾處（不改 Terminal Server 協定、PTY holder、NSIS、`decideHolderReattach` 的條件）→ 照做、補單元測試（重現這次的順序：放行後再開視窗 / 重新載入 → 派工不得再回 `RECOVERY_PENDING`）。根因不明、要動上述不改的地方、或修法會改變 T0578 / T0580 / T1006 / T0861 的既有行為 → 不改程式，回 PARTIAL，附根因判斷與 2～3 個修法選項（各自的影響）給塔台。"
  - "🔴 不變的事（修的話）：Recovery 提示回答前不得 spawn direct shell（T0578）；helper 最多等 `HELPER_CREATE_HOLD_WAIT_MS` = 2 s、仍未放行就 `RECOVERY_PENDING` 且之後也不建立（T0580，不得改成無限等待）；exit code 不變（仍是 1）。錯誤訊息可以改得更準（例：主程式沒有重開時不說「BAT was reopened」、指出提示在哪個視窗），改了要同步 CLAUDE.md 與 `recovery-create-hold.md`。CLAUDE.md 目前約 99,996 字元，上限 100,000（以 UTF-8 字元數量），要加內容就同時精簡同一節。"
  - "驗證（有改程式時）：`npm run typecheck` = 0、`npm run typecheck:electron` = 0、相關單元測試＋`npm run test:unit` 全套（負載逾時的已知檔可單跑重驗並註明）、`npx vite build`。只診斷時，回報區寫清楚根因證據（日誌行，已去識別）即可。"
  - "yolo：問題依 ct-exec § Questions For Tower 問塔台。Git：只 commit `affects_files` 列的檔（`electron/__tests__/`、`src/components/__tests__/` 指新增或修改的測試檔；要動清單外的檔先問塔台）。不 push、不發版。"
---

# T1182 — BUG-288：回答 Recovery 提示後派工仍回 `RECOVERY_PENDING`

## 元資料

- **工單編號**：T1182
- **類型**：bugfix（先診斷）
- **狀態**：DONE（Worker 回報 FIXED；工單狀態由塔台收單改 DONE，BUG-288 維持 FIXED 等打包版驗收）
- **優先級**：P1
- **對應**：BUG-288
- **建立時間**：2026-12-27 17:35 (UTC+8)

## 背景

專案B TextChat 塔台 2026-12-27 派工 3 次都被 `RECOVERY_PENDING` 擋下（exit 1、不建分頁）。第 1 次使用者回答提示後放行；第 2、3 次使用者說已回答，重派仍被擋，而且 16:48:06 之後主程式沒有重開。另一個工作區新開的終端主畫面空白、縮圖卻有 `$ _`。現象、時序與原始 stderr 見 BUG-288。

## 任務

1. 依 memory_overrides 第 1 點讀日誌，寫出 hold 開始與放行的時間線與根因。
2. 依第 3 點的停止條件決定要修還是停下回報。
3. 要修：照第 4 點不變的事實作＋單元測試＋文件；更新 BUG-288「修正紀錄」並改 `FIXED`。
4. 不修：BUG-288 維持 `OPEN`，把根因判斷與修法選項寫進 BUG-288 與回報區。

## 驗收條件

- 回報區有以日誌為證據的時間線（已去識別），並回答第 1 點的 ①～⑥（查不到的寫「日誌沒有」）。
- 有改程式時：重現這次順序的單元測試修正前失敗、修正後通過；第 5 點的驗證全過；T0578 / T0580 / T1006 / T0861 的既有測試不改、照樣通過。

## 塔台補充（執行中 #1）

> 2026-12-27 17:38 (UTC+8)，專案B TextChat 塔台的新證據；範圍與驗收不變。

- 17:33:03 BAT 再啟動之後，**17:36:48** 本塔台派 T1182：exit 0、`started:` 已確認（當下沒有被擋）。
- 使用者 **17:37** 又回答了一次 Recovery 提示；17:37:20 專案B TextChat 塔台重派 TC-T0127：exit 0、`started:` 已確認（分頁 `b4e8965442821391fe6f8f2ca857623d`）；派工前確認 BAT 沒有自己補開分頁。
- 這兩筆放在一起看有矛盾：17:36:48 派工沒有被擋，17:37 卻還有提示可以回答。請一併查第二份日誌（`debug-20261227-173303.log`）：這次啟動有沒有 hold、何時放行；17:37 回答的是哪個視窗的哪個提示（新的、還是之前留下沒關的）；提示畫面和主行程 hold 狀態會不會不同步（例：提示還開著但 hold 已放行，或反過來）。結果寫進回報區時間線的 ⑦。

## 回報區

### 完成狀態

- **狀態**：FIXED（根因明確，修法只動 reload hold 的開始／放行判斷與錯誤訊息，屬停止條件允許的範圍；待打包版驗收）
- **session_id**：48409861-bdb9-4181-8389-507484f58814
- **branch**：`ct/T1182`
- **base_sha**：`44ccd72a2cef6882fe0b9938111f9aa6c222e487`
- **validated_sha**：`4934b9f33f7d6122f1713e43a8e7eb593d9a727c`
- **head_sha**：`4934b9f33f7d6122f1713e43a8e7eb593d9a727c`

### 結論（根因）

- **〔事實〕卡住的不是 Recovery 提示，是 T1006 的 reload hold。** 這兩個 BAT 執行期都沒有 Recovery 提示：沒有 `reload detected … offering recovery`，沒有 `terminal-server:recover` 的回答，也沒有任何 `pty:create released`。
- **〔事實〕觸發 hold 的是 `did-start-loading`，但頁面沒有重新載入。** 主視窗在第一次載入後很久記了兩行 `did-start-loading`（相隔約 0.1 s）和 `pty:create held (reload: probing the Terminal Server for live PTYs)`，之後一直沒有 `did-finish-load` 或 `did-fail-load`。renderer 的 render 計數與讀檔快取照常延續，所以頁面本身沒有重新載入。
- **〔事實〕放不開的原因：** T1006 的放行只寫在 `did-finish-load`（re-probe）和 `did-fail-load` 兩處。Electron 的 `did-start-loading` 連 iframe 的載入也會觸發，`did-finish-load` 卻只對主框架送。所以 hold 一直開著，到結束 BAT 都沒放行，也沒有提示可以回答。
- **〔推論〕那個 iframe 是 Files 分頁的 PDF 預覽**（`FileTree.tsx` 的 `<iframe src="file://…">`，這是 renderer 裡唯一會載入網址的 iframe）。Chromium 的 PDF 檢視器會多開兩個 renderer 程序，正好對上 BUG-288 記的「17:04:48 多了兩個 renderer」。日誌沒有記使用者開了哪個檔，所以列為推論。
- **〔事實〕使用者的「回答」都不是在回答 Recovery 提示。** 16:50、17:24、17:37 三次都是在待辦分頁回答 `A-15`／`A-16`、`A-17`、`A-18`（`[tower-inbox] answer … id=A-n → sent`）。16:50 能派工成功，是因為 16:45 Windows 關機、BAT 重開；那次沒有放行過任何 hold。

### 時間線（UTC+8，日誌時間；分頁 ID 取前 8 碼）

| 時間 | 來源 | 事件 |
|---|---|---|
| 16:14:51.662／.810 | `debug-20261226-155842.log` | 兩行 `did-start-loading` ＋ `pty:create held (reload: probing the Terminal Server for live PTYs)`；之後沒有 `did-finish-load`／`did-fail-load`；14:57 起 `ct-read-cache … 122 unchanged`（快取還在 → 同一個頁面） |
| 16:39:51→16:39:53 | 同上＋`bat-scripts.log` | `create-with-command id=a1f16133 held … (at most 2000 ms)` → `not created`；`bat-terminal` `exit code 1 refusal RECOVERY_PENDING` |
| 16:41:58～16:45:03 | 同上 | 三個 `pty:create … held until the Recovery prompt is answered`（新分頁，沒有 shell） |
| 16:45:24 | 同上 | `session-end … Windows ended the PTY holder first`（Windows 關機） |
| 16:48:07 | `debug-20261227-164807.log` | BAT 啟動；`orphan PID … detected`、`no surviving Terminal Server` → 開新 server，**沒有** Recovery 提示、沒有 hold |
| 16:49:57／16:49:59 | 同上 | 待辦分頁回答 `A-15`、`A-16` |
| 16:50:52 | 同上 | 派工 `04a1e019` → 建立（沒有 hold） |
| 17:04:48.563／.657 | 同上 | 兩行 `did-start-loading`（`+1000949ms from whenReady`）＋ `pty:create held (reload: probing …)`；之後沒有 `did-finish-load`／`did-fail-load`；renderer `TerminalPanel render #46 → #48` 延續 |
| 17:23:23 | 同上 | `--close-worker TC-T0125` → scheduled（不經 create hold） |
| 17:23:29→17:23:31 | 同上＋`bat-scripts.log` | `create-with-command id=f49bc3ca held …` → `not created` → exit 1 `RECOVERY_PENDING` |
| 17:24:56 | 同上 | 待辦分頁回答 `A-17`（不是 Recovery 提示） |
| 17:25:03→17:25:05 | 同上 | `create-with-command id=c4d136fe` → `not created` → `RECOVERY_PENDING` |
| 17:26:23～17:31:38 | 同上 | `pty:create` `3d8f67be`（三次）、`c36995fe`、`69ee2b1b`、`47083627`、`c3c751df`，以及 `pty:restart 69ee2b1b`：都 `held until the Recovery prompt is answered`，沒有 `released` |
| 17:33:01 | 同上 | `[quit] user confirmed quit (stopTerminalServer=true)` → 正常結束 |
| 17:33:03 | `debug-20261227-173303.log` | BAT 啟動：從 holder 開新 server、`did-finish-load` 一次；整份日誌沒有 hold、沒有 Recovery 提示 |
| 17:36:46 | 同上 | 派工 `3689dfb9`（本工單）→ 建立 |
| 17:37:00 | 同上 | 待辦分頁回答 `A-18`（`menu_open=none`） |
| 17:37:20 | 同上 | 派工 `b4e89654`（TC-T0127）→ 建立 |

### 第 1 點 ①～⑥與補充 ⑦

1. **hold 的開始與放行**
   - 開始只有兩次，都是 `reload: probing the Terminal Server for live PTYs`，來源都是 `did-start-loading`：16:14:51（前一個執行期）、17:04:48。
   - 兩次都沒有放行：兩份日誌的 `pty:create released` 都是 0 行。前一次在 16:45 Windows 關機時結束，後一次在 17:33 結束 BAT 時結束。
   - `RECOVERY_PENDING` 共 3 次：16:39:53、17:23:31、17:25:05（主行程 warn 與 `bat-scripts.log` 一致）。
   - 三次啟動（16:48、17:33，以及前一個執行期 2026-12-26 15:58）都沒有因為存活的 PTY 而 hold。
2. **16:50 放行後為什麼又進入 hold**
   - 16:50 並不是「放行」：16:48 的啟動本來就沒有 hold。
   - 17:04:48 的 hold 是 iframe 載入觸發的 `did-start-loading`，不是另開視窗、View→Reload、detached 或 profile 視窗。這段時間沒有 `createWindow`，只有一個 renderer（`windows=1`），而且頁面延續、沒有重新載入。
   - 多出的兩個 renderer 程序〔推論〕是 PDF 檢視器的程序。
3. **Recovery 提示在哪個視窗、有沒有顯示**：日誌沒有任何 Recovery 提示。主行程沒有送 `terminal-server:recovery-available`（`pendingRecovery` 一直是 null），所以使用者也沒有提示可以回答。
4. **17:24 的回答有沒有被主行程收到**：有收到，但那是待辦分頁的 `A-17`（`[tower-inbox] answer … id=A-17 len=7 → sent`），不是 Recovery 提示；主行程沒有收到任何 Recovery 回答。
5. **新分頁主畫面空白是不是同一個 hold**：是。17:26～17:31 每個新分頁的 `pty:create`（還有一次 `pty:restart`）都記了 `held until the Recovery prompt is answered`，沒有 `released`、沒有 `server spawned PTY`，所以分頁沒有 shell。
   - 縮圖的 `$ _`：日誌沒有記縮圖內容，無法從日誌確認。
6. **17:33 的再啟動是使用者重開還是當機**：使用者重開。17:33:01 記了 `[quit] user confirmed quit` → `terminal server stopped (via IPC server:shutdown)`，17:33:03 新的程序啟動；沒有 `[CRASH]`。
7. **補充：17:36:48 沒被擋、17:37 卻還有提示可回答，這個矛盾怎麼解釋**
   - 17:33 這次啟動沒有任何 hold，也沒有 Recovery 提示，所以 17:36:46 與 17:37:20 的派工都直接建立。
   - 17:37:00 使用者回答的是待辦分頁的 `A-18`，不是 Recovery 提示。
   - 結論：提示畫面與 hold 狀態沒有不同步，因為這兩個執行期根本沒有 Recovery 提示。「已回答提示」的說法很可能是把待辦分頁的動作項目當成了 Recovery 提示（推論）。

### 修改內容

- `electron/main.ts`
  - `did-start-loading` 改成只記日誌。
  - reload hold 移到新加的 `did-start-navigation` 開始，條件在原本的 `loadedOnce && !pendingRecovery …` 之外多加 `isPageLoadNavigation(details)`。
  - 放行改由 `releaseFailedReload(isMainFrame)` 處理，只在主框架失敗時放行；`did-fail-load` 與新加的 `did-fail-provisional-load` 都呼叫它（主框架換頁被取消 `ERR_ABORTED` 時，Electron 只送 `did-fail-provisional-load`）。
  - `did-finish-load` 的 re-probe 與放行沒有改。
- `electron/handlers/pty.ts`：新增純函式 `isPageLoadNavigation`：`isMainFrame === true` 且 `isSameDocument === false` 才算換頁，其他形狀一律不 hold。
- `electron/terminal-command-handlers.ts`：`RECOVERY_PENDING` 的錯誤訊息改成 `…(BAT was reopened, or its first window reloaded, while …). Not created: answer the prompt in the first BAT window, then dispatch again.`。提示只送給第一個視窗（`terminal-server:recovery-available`）。code 與 exit 1 不變。
- `electron/__tests__/recovery-reload-hold-iframe-t1182.test.ts`（新增）
  - 判斷式涵蓋 2026-12-27 的順序（兩次 iframe 載入）、同文件導航、不認得的形狀。
  - source guard 守住三件事：`did-start-loading` 不 hold；hold 只在 `did-start-navigation`，而且由 `isPageLoadNavigation` 把關；主框架失敗才放行。
- `CLAUDE.md`「Recovery 提示期間的 `pty:create`」節
  - 加一條 🔴：不得改回 `did-start-loading`，唯一實作是 `isPageLoadNavigation`。
  - 同節精簡三處，讓總字元數 = 99,977：T0578 的實測括號、T0580 理由的寫法、「沒有 hold 時行為不變」一行。這三處的內容在 docs 檔都有原文。
- `docs/agent-guide/recovery-create-hold.md`：T1006 那一點改成 `did-start-navigation`；新增「reload 的 hold 只從主框架換頁開始（BUG-288 / T1182）」一點，寫原因、現行規則、不變的事、測試檔。
- `_ct-workorders/BUG-288-…md`：新增〈根因〉〈修正紀錄〉兩段，狀態改 `FIXED`。

### 不變的事（逐條核對）

- **T0578**：Recovery 提示回答前不 spawn direct shell。`holdCreates`／`whenCreatesReleased`／`releaseCreates` 沒有改。
- **T0580**：helper 照舊最多等 `HELPER_CREATE_HOLD_WAIT_MS` = 2 s，仍未放行就回 `RECOVERY_PENDING`，之後也不建立；exit 1 不變，只改了訊息文字。
- **T1006**：真的 View→Reload 是主框架換頁，`did-start-navigation` 在新頁面的 JS 執行之前就到，所以仍從載入一開始就 hold；re-probe 決定保留或放行的邏輯沒動。T1006 的 source guard 不改、照樣通過。
- **T0861**：`decideHolderReattach`、`terminalServerReattachedAtStartup` 沒有改。
- Terminal Server 協定、PTY holder、NSIS 都沒有動。

### 驗證

- 新測試在修正前的程式碼上跑：用 `git stash push -u -m t1182-prefix-check` 暫時移開三個產品檔，**7 / 7 失敗**；套回修正後通過。暫存項目已用 SHA apply 回來並 drop。
- 相關測試：新測試＋`recovery-create-hold`（T0578／T1006）、`recovery-dispatch-hold`（T0580）、`pty-manager-fresh-start-release`（T1006）、`holder-reattach`（T0861）、`ct-worktree-dispatch`，共 6 檔 100 tests 通過。既有測試都沒改。
- `npm run typecheck` = 0、`npm run typecheck:electron` = 0。
- `npm run test:unit`：702 files 通過、2 skipped；12,346 tests 通過、44 skipped；exit 0。
- `npx vite build`：exit 0。
- 以上第一輪在未 commit 的工作樹上跑，內容與 `4934b9f3` 相同。commit 後在 HEAD `4934b9f3` 重跑四道關卡，結果見下一行。
- HEAD `4934b9f3` 重跑：`npm run test:unit` exit 0（702 files 通過、2 skipped；12,346 tests 通過、44 skipped）、`typecheck` = 0、`typecheck:electron` = 0、`npx vite build` exit 0 → validated_sha = head_sha。
- 依賴：worktree 沒有 `node_modules`，我建了 junction 指向主 checkout 的 `node_modules`（已列在 gitignore、沒有 commit），收尾時已移除（目標的 `node_modules` 仍在）；`git -C "$CT_WORKTREE" status --porcelain` 為空。

### 遭遇問題

- 日誌沒有記 iframe 載入的是哪個檔，所以「PDF 預覽」是推論；修法不依賴這個推論，任何子框架的載入都不會再觸發 hold。
- 縮圖 `$ _` 的內容日誌沒有記，無法確認。

### 建議後續（給塔台）

- 打包版驗收：開 Files 分頁的 PDF 預覽後派工，應該立即建立；有存活 PTY 時按 View→Reload，仍會跳出 Recovery 提示，而且照常 hold 與放行。
- 專案B 塔台的「已回答提示」其實是待辦分頁的 `A-n`。建議在交辦回覆裡說明這兩個執行期沒有 Recovery 提示；若要讓 hold 卡住時更容易看出來，可以另開單評估在 hold 超過一段時間時記一行日誌或顯示提示（本單沒做）。

### Commit

- 產品（worktree `ct/T1182`）：`4934b9f3` fix: reload create hold only on a main-frame page load (T1182, BUG-288)
- 工單／BUG（主 checkout）：開工 `5debc599`；收尾 commit 見 git log（本段寫完後才 commit）

### 互動紀錄

- [17:39] 📥 塔台補充（執行中 #1）由跨 session 訊息提示，讀到之後：一併查第二份日誌，回報為上面第 7 點。
- [17:44] 依停止條件判定根因明確、改動只在 hold 開始／放行與錯誤訊息 → 照做（沒有向塔台提問）。

## 塔台收單補記（2026-12-27 17:46 (UTC+8)，D1096）

- 核對：`ct/T1182` 只有 `4934b9f3` 一個 commit，6 檔都在 `affects_files`；worktree 乾淨；CLAUDE.md 99,977 字元；產品 diff 已讀（hold 只在主框架換頁開始、主框架失敗才放行、訊息改字，T0578 / T0580 / T1006 / T0861 不變）。
- 狀態：Worker 回報 FIXED → 工單 DONE；BUG-288 維持 FIXED，等打包版驗收（PDF 預覽後派工立即建立；有存活 PTY 時 View→Reload 仍跳提示）。
- 合併回 main 與發版 → U-279。

---
schema_version: 1
schema_kind: workorder
id: T1104
title: "v0.8.3-pre.1 自動驗收 A：BUG-270 點草稿提醒通知、BUG-272 claude 停在信任提示時顯示 ⚠️"
type: verification
status: DONE
repo: better-agent-terminal
priority: P2
sizing: M
isolation: worktree
created_at: "2026-12-10T22:35:25+08:00"
started_at: "2026-12-10T22:37:11+08:00"
updated_at: "2026-12-10T22:54:49+08:00"
completed_at: "2026-12-10T22:54:49+08:00"
session_ids:
  - "b55a0a44-1ac3-4835-8277-67be924b796a"
depends_on: []
related:
  - "使用者指示（D845，2026-12-10）：v0.8.3-pre.1 已安裝，安排自動化實機驗收（A-42）"
  - "BUG-270（T1088 `e7dc3ffd`，草稿提醒 90 s、點通知帶出「📨 待送」）；BUG-272（T1097，`ClaudeTrustPromptWatcher` → `blockedReason: 'trust'`；研究 T1090）"
  - "可沿用的 e2e：`e2e/t0787-notify-into-blocked-tower.spec.ts`（契約 2 塔台、Worker 通知保留）、`e2e/t1066-tower-new-conversation.spec.ts`（隔離實例跑真 claude＋fake API＋封鎖 proxy）、`e2e/fixtures/electron-isolation.ts`（`BAT_E2E_EXECUTABLE` 跑安裝版）；設計文件 `docs/agent-guide/tower-inbox.md`「↑ / ↓ 瀏覽歷史回到原位（T1088）」、`docs/agent-guide/worker-tab-recycle.md`、`docs/agent-guide/worker-launch-confirmation.md`"
affects_files:
  - e2e/t1104-acceptance-pre1-a.spec.ts
  - e2e/fixtures/
  - _ct-workorders/T1104-verify-pre1-draft-reminder-trust-prompt.md
renew_count: 0
worker_question_timeout: 30
interaction:
  mode_hint: yolo
  interactive: false
  intervention_type: context-dependent
memory_overrides:
  - "🔴 只新增或相加式擴充測試（新 spec、`e2e/fixtures/` 相加）；既有案例與 fixture 行為不變。不改產品程式（`src/`、`electron/`、`scripts/`、`build/`）。發現產品問題 → 不修，回報區列證據，由塔台開 BUG。"
  - "🔴 受測對象是已安裝的 `v0.8.3-pre.1`：`BAT_E2E_EXECUTABLE=C:/Program Files/BetterAgentTerminal/BetterAgentTerminal.exe`，一律隔離實例（`--runtime=e2e-*`）。開工先確認 exe 版號是 `0.8.3-pre.1`；安裝版無法由 Playwright 啟動時改跑 worktree 的 source build（`main` 與 tag `v0.8.3-pre.1` 產品碼相同，只差文件），回報區註明。"
  - "🔴 不碰使用者正在用的 BAT（不 attach、不送鍵、不關它的 Terminal Server）、使用者真的 `~/.claude` / `~/.claude.json` / CT 設定；claude 一律用 temp `CLAUDE_CONFIG_DIR` / HOME、fake API（沿用 t1066），不用真的 API 金鑰。"
  - "🔴 不 push、不觸發 GitHub workflow。yolo：問題依 ct-exec § Questions For Tower 問塔台，不問使用者。做不出來的案例寫原因、標 SKIP，不卡整單；任一案例 FAIL 仍寫 `DONE`，在回報區標 FAIL。T1105 可能同時在另一個 worktree 跑隔離 e2e：失敗先單獨重跑一次再判 FAIL，回報區記重跑結果。"
---

# T1104 — v0.8.3-pre.1 自動驗收 A：草稿提醒通知、信任提示 ⚠️

## 背景

`v0.8.3-pre.1` 已發佈並安裝在本機（D844）。A-42 的四個實機項目中，本單處理需要跑 agent / 塔台流程的兩項；版面類兩項在 T1105。macOS 項目（PR #36、BUG-269）交 issue #39 回報者，不在本單。

## 任務

worktree 內 `npm ci`（安裝版受測時只需 Playwright 與測試相依；跑 source build 時另 `npx vite build`），然後新增 `e2e/t1104-acceptance-pre1-a.spec.ts`：

1. **BUG-270 草稿提醒與點通知**（T1088）
   - D1：契約 2 塔台分頁（同 t0787 的作法）有草稿、Worker 通知被保留（`draft`）→ 約 `NOTIFY_HOLD_DRAFT_REMIND_MS`（90 s）後出現提醒，內文帶草稿類別與多久前（對照 `notifyHoldReminderText`）。
   - D2：點提醒：先找出提醒是由 renderer 還是主行程送出，在測試端攔截那個通知物件後觸發它的 click（只在測試端包裝，不改產品）。分三種視窗狀態各一次：前景、在背景（另一個視窗在前）、最小化 → 記錄點擊後 BAT 視窗是否到前景 / 還原（`BrowserWindow.isFocused()` / `isMinimized()`）以及「📨 待送」是否被帶出。到不了前景屬作業系統限制時寫明，不算 FAIL，但要記實際結果。
   - D3：↑ / ↓ 瀏覽歷史回到原位 → 沒有草稿、通知不再保留（T1088 的第三項；回合確定未進行時）。
   - 真的 Windows 系統通知（toast）由作業系統點擊：無法自動 → SKIP，註明原因。
2. **BUG-272 claude 停在「信任這個資料夾？」**（T1097）
   - 在隔離實例開 claude-cli 分頁到 temp 新資料夾。temp `CLAUDE_CONFIG_DIR` 先寫好讓 claude 跳過首次設定（例如佈景主題選擇）但**沒有**該資料夾信任紀錄的設定，做法參考 T1090 回報區的實測；用 BAT 內嵌 claude。
   - T1：提示出現時，該分頁縮圖與工作區列表（含另一個工作區的列、收合窄列若容易做）出現 ⚠️「等待使用者」，tooltip 文字正確；debug log 有 `launch-suspect … pattern="claude folder trust"`。
   - T2：在**隔離實例的分頁**選 Yes（送 Enter）→ ⚠️ 消失、只剩淡化（未看過時），之後不再出現。
   - T3（可選）：以隔離實例的 helper 派一個 claude Worker 到另一個 temp 新資料夾 → 同樣出現 ⚠️，且 `--wait-started` 照舊回 `unconfirmed`（T1097 不改這個）。
3. commit 新增的 spec 到 `ct/T1104`。

## 驗收

- BUG-270、BUG-272 各一行結論：`PASS`（附案例與次數）、`FAIL`（附證據）、`SKIP — 無法自動驗收`（附原因）；D2 三種視窗狀態的實際結果逐列寫出。
- 回報區寫明受測的是安裝版還是 source build、版號。
- 不改產品程式；既有案例與 fixture 行為不變；沒有動到使用者的 BAT 與設定；結束後沒有殘留程序與 temp 目錄。

---

## 回報區

### 結論

- **BUG-270：PASS**（D1、D2 六列、D3 三案，安裝版連跑 2 輪皆 PASS；D2-real-toast 為 `SKIP — 無法自動驗收`，原因見下）。
- **BUG-272：PASS**（T1、T2、T3，安裝版連跑 2 輪皆 PASS）。
- 受測對象：**安裝版** `C:/Program Files/BetterAgentTerminal/BetterAgentTerminal.exe`，`resources/package.json` 版號 `0.8.3-pre.1`（檔案版本 `0.8.3-pre.1`），隔離實例 `--runtime=e2e-t1104a-*` / `e2e-t1104b-*`。Playwright 可直接啟動安裝版，沒有改跑 source build。測試端執行的 helper（派工）也用安裝版的 `resources/scripts`。
- 沒有發現產品問題；不需要開 BUG。D2 的視窗前景結果是測試方式的限制（見 D2 說明），列為殘留風險。

### BUG-270（T1088）案例

| 案例 | 結果 | 證據 |
|---|---|---|
| D1 草稿＋保留→90 s 提醒 | PASS ×2 | `draft set … cause=printable` → Worker `--submit` exit 0、`held … reason=draft`；90 s 後 host `reminder … waited=90s draftCause=printable draftAge=90s`、renderer `reminder shown`；事件 `waitedMs` 90015、`draftAgeMs` 90100。通知內容與 `notifyHoldReminderText` 依事件算出的結果逐字相同：標題「塔台有 1 則通知等了 1 分 30 秒」，內文「Claude CLI · Tower：BAT 依 1 分 30 秒前的輸入文字判斷塔台輸入框有字…點這則通知會帶出「📨 待送」。」；renderer 只建立 1 則通知；提醒期間模型沒收到通知文字 |
| D2 點提醒（三種狀態 × 兩種觸發） | PASS ×2（每列） | 見下表 |
| D2-real-toast | SKIP — 無法自動驗收 | Windows 的 toast 由作業系統（Action Center）點擊，Playwright 點不到；改成在測試端把 `window.Notification` 換成記錄器，直接呼叫 BAT 掛上的 `onclick` |
| D3-release-d1 | PASS ×2 | Ctrl+C → `draft cleared … cause=ctrl-c` → `sent … part=text` / `part=enter`，模型收到「T1104 完成」 |
| D3a ↑ 時保留、↓ 回原位放行 | PASS ×2 | ↑ → `draft set … cause=csi:A`（畫面叫出上一則「T1104 完成」）→ Worker 通知 `held … reason=draft`、3 s 內模型沒收到；↓ → `draft cleared … cause=history` → `release … release=draft-cleared(history)` → `sent` text＋enter，模型收到 |
| D3b ↑↓ 之後的通知不保留 | PASS ×2 | ↑ ↓ → `draft cleared … cause=history`；之後的 Worker 通知 `passed … (atomic)`，沒有任何 `held`，模型收到 |

D2 逐列（點擊前已切到另一個工作區、「📨 待送」關著；兩輪結果相同）：

| 視窗狀態 | 觸發 | 點擊前 `isFocused` / `isMinimized` | 點擊後 `isFocused` / `isMinimized` | 點擊後的工作區 / 分頁 | 「📨 待送」 |
|---|---|---|---|---|---|
| 前景 | 直接呼叫 `onclick` | true / false | true / false | 切到塔台工作區、選中 `Claude CLI · Tower` | 打開，1 筆 |
| 前景 | `executeJavaScript(…, true)`（使用者手勢） | true / false | true / false | 同上 | 打開，1 筆 |
| 背景（同一實例的第二個視窗在前） | 直接呼叫 | false / false | **false** / false（第二個視窗仍在前） | 同上 | 打開，1 筆 |
| 背景 | 使用者手勢 | false / false | **false** / false | 同上 | 打開，1 筆 |
| 最小化 | 直接呼叫 | true / true | true / **true**（沒有還原） | 同上 | 打開，1 筆 |
| 最小化 | 使用者手勢 | false / true | false / **true**（沒有還原） | 同上 | 打開，1 筆 |

- 斷言的是分頁切換與「📨 待送」打開（6/6 成立）；視窗是否到前景只記錄。模擬點擊時視窗都沒有到前景、最小化也沒有還原。原因是 Blink 的 `window.focus()` 只在真正的通知點擊事件中（window interaction token）才會把視窗帶到前面，測試端無法產生這個 token，所以這不是作業系統限制，也不能證明真正點 toast 時的結果。
- 程式碼觀察（只讀）：點擊處理（`src/components/TerminalPanel.tsx` 的 `onNotifyHoldReminder`）只呼叫 `window.focus()`，沒有呼叫主行程的 `restore()` / `show()`。真正點 toast 時，最小化的視窗會不會還原，要靠 Electron / Chromium 的 `window.focus()` 行為，本單無法自動驗證。建議人工點一次真的 toast 確認（最小化、被其他視窗蓋住各一次）。

### BUG-272（T1097）案例

| 案例 | 結果 | 證據 |
|---|---|---|
| T1 信任提示 → ⚠️ | PASS ×2 | temp `.claude.json` 有 onboarding / theme / API key 核准，但沒有該資料夾的信任紀錄。內嵌 claude 顯示「Quick safety check … ❯ No, exit / Yes, I trust this folder」；`[agent-command] launch-suspect terminal=<id 前 8 碼> pattern="claude folder trust" after=260ms`（第一輪 581 ms）；提示期間沒有 `[agent-start]`。縮圖 `.attention-badge.blocked[data-blocked-reason=trust]` ⚠️，tooltip「等待使用者：claude 在問是否信任這個資料夾，到該分頁選擇（下午10:46 起）」符合 `workerTabs.blockedTooltip.trust`。從另一個工作區看，該工作區列 ⚠️ `data-waiting=waiting`、target 是該分頁，tooltip 列出分頁與同一句；另一列沒有 ⚠️。收合窄列 ⚠️ tooltip「等待使用者：1 個工作區共 1 個分頁…」，點擊後展開 |
| T2 選 Yes → 淡化 → 不再出現 | PASS ×2 | 顯示另一個工作區時，在隔離實例的分頁送 ↓（游標移到 Yes）＋ Enter → `[claude-trust] … cleared (user input)` → `[agent-start] … started (hook session-start)`。工作區列變成淡化 ⚠️（`data-waiting=missed`，tooltip「曾有分頁等待你回應，已結束 • Claude CLI: 下午10:46 曾等待你回應，已結束」）。回到該工作區（分頁是作用中的分頁，等於看過）後，淡化與縮圖標記都消失；之後 10 s 沒有再出現，`launch-suspect` 只有 1 行。temp 設定記錄了該資料夾的信任 |
| T3（可選）helper 派 claude Worker 到另一個新資料夾 | PASS ×2 | `bat-terminal.mjs --agent claude-cli … --cwd <新資料夾> --wait-started 30000`：exit **8**，最後一行 `  started: unconfirmed`，stderr 含 `create: LAUNCH_UNCONFIRMED`（另有 cwd 不在工作區資料夾下的既有警告，因為資料夾刻意放在工作區外）；`launch-suspect … pattern="claude folder trust" after=251ms`；工作區列 ⚠️ target 是 Worker；Worker 標籤 ⚠️ `data-blocked-reason=trust`，tooltip「T1104 的 Worker，由 T1104 shell 派出 / 等待使用者：claude 在問是否信任這個資料夾…」 |

### 變更檔案

- 新增 `e2e/t1104-acceptance-pre1-a.spec.ts`（兩個 test：BUG-270、BUG-272；Windows only）。執行方式：`BAT_E2E_EXECUTABLE=<安裝版 exe> npx playwright test e2e/t1104-acceptance-pre1-a.spec.ts`（不設時跑 source build，需先 `npx vite build`），可加 `T1104_RESULTS_DIR` 輸出 JSON。
- 沒有改 `e2e/fixtures/` 與其他既有 spec / fixture；沿用 `fixtures/electron-isolation.ts`、`fixtures/fake-anthropic-api.ts`、`helpers/real-focus.ts`（只呼叫既有匯出）。沒有改產品程式（`src/`、`electron/`、`scripts/`、`build/`）。
- 測試端的 `window.Notification` 記錄器、`webContents.executeJavaScript(…, true)` 都只存在隔離實例的 renderer / 主行程記憶體。

### 驗證

- 安裝版 `0.8.3-pre.1`：`-g "BUG-272"` 單獨 1 次 PASS（第一次寫法有 3 個測試端錯誤：收合鈕只在左側有停靠面板時才有、工作區 ⚠️ 會帶數字「⚠️ 2」、T3 的 Worker 讓同一列維持實心。修正 spec 後重跑）；`-g "BUG-270"` 單獨 1 次 PASS（2.5 min）；整檔 1 次 2 passed（3.2 min）。合計每個案例 PASS 2 次，沒有 FAIL，所以不需要依規定單獨重跑。
- `tsc --noEmit --strict`（只檢查新 spec）= 0。
- 隔離：每次啟動都是新的 `--runtime=e2e-t1104*-<ts>`、temp HOME / USERPROFILE（claude 設定在其中）、假 API key、假 Anthropic API＋封鎖 proxy（`proxy.attempts` 中沒有 api.anthropic.com）；debug log 中沒有 `batcap.` 權杖。沒有 attach、送鍵或關閉使用者正在用的 BAT 與其 Terminal Server，也沒有讀寫使用者的 `~/.claude` / `~/.claude.json` / CT 設定。
- 結束後：每次 teardown 記錄 Terminal Server `alive after teardown: false`、runtime userData 已刪、temp 與 `%ProgramData%\bat-e2e-t1104*` 已刪；最後以 `Win32_Process` 查命令列含 `e2e-t1104|bat-t1104|bat-e2e-t1104` 的程序 = 0，`%TEMP%` / `%ProgramData%` / `%APPDATA%` 沒有殘留目錄。

### 遭遇問題

- 開工確認版號時先執行了一次 `BetterAgentTerminal.exe --version`（安裝版沒有這個參數）。程序隨即結束（第二實例拿不到 single-instance lock，在 whenReady 開頭 return），但它可能對使用者正在用的 BAT 送出一次 `second-instance` 事件（通常只會把既有視窗帶到前面）。之後改讀檔案版本與 `resources/package.json`。這次沒有送任何鍵，也沒有改設定。
- 用 heredoc 寫 Python 修補腳本時反斜線被收掉，斷言失敗、沒有寫入；改用 Edit 工具與 Write 寫的拼接腳本（R-G005）。

### 後續建議（交塔台）

- D2 真實 toast：人工點一次真的系統通知，最小化、被其他視窗蓋住各一次，確認視窗會還原、到前景。若不會，可考慮在點擊時由主行程 `restore()` / `focus()`（需另開單）。

### 互動紀錄

- 無（yolo；沒有向塔台提問）。

### worktree / commit

- `branch`：`ct/T1104`
- `base_sha`：`b0a9924103e76b9ae570adf2ee4a583c986c42ed`
- `validated_sha`：`b0a9924103e76b9ae570adf2ee4a583c986c42ed`（驗證時 spec 還沒 commit；跑的檔案 sha256 `a761e1a9…7302a`，與 commit 內容相同，驗證後沒有再改）
- `head_sha`：`319123ca48933ccdbfc178f076fcde0c42040e10`（`test(e2e): T1104 v0.8.3-pre.1 acceptance A …`，只新增上述 spec）
- 依授權沒有 push；`git -C "$CT_WORKTREE" status --porcelain` 為空。

### 完成狀態

- **狀態**：DONE
- **完成時間**：2026-12-10T22:54:49+08:00
- **session_id**：b55a0a44-1ac3-4835-8277-67be924b796a
- **落點檢查**：PASS。C-0：`repo` = `better-agent-terminal`，`basename "$CT_HOME"` = `better-agent-terminal`。C-1：工單在 `$CT_HOME` 下。C-3：`e2e/` 與 `e2e/fixtures/` 都已存在。C-2：沒有 `branch` 欄位。`CT_HOME` = 主 checkout，`CT_WORKTREE_BRANCH` = `ct/T1104`，`BAT_WORKSPACE_ID` = `cc0afc4a-57e9-4f41-b2ed-a2d8bac9e36b`（只作紀錄）。`CT_MODE` = yolo，`CT_INTERACTIVE` = 0。

---
schema_version: 1
schema_kind: workorder
id: T1115
title: "v0.8.3-pre.2 自動驗收 A：點草稿提醒把視窗拉到前面與設定開關（T1107 / T1112）、檔案預覽以系統程式開啟與含巨集 Office 確認（T1109）"
type: verification
status: IN_PROGRESS
repo: better-agent-terminal
priority: P2
sizing: M
isolation: worktree
created_at: "2026-12-11T01:07:11+08:00"
started_at: "2026-12-11T01:09:09+08:00"
updated_at: "2026-12-11T01:09:09+08:00"
depends_on: []
related:
  - "使用者指示（U-198：A，D871，2026-12-11）：v0.8.3-pre.2 新畫面比照 T1104 / T1105 安排安裝版自動驗收"
  - "T1107（點提醒 → 主行程 `window:bring-self-to-front`，`requestOwnWindowFront` / `bringSenderWindowToFront`，日誌 `front=`）；T1112（Settings → 通知 `notifyHoldReminderBringToFront`，關閉時 `front=disabled`）；T1109（檔案預覽非文字檔「以系統程式開啟」「開啟所在資料夾」、主行程開檔確認加入含巨集 Office 檔）"
  - "可沿用的 e2e：`e2e/t1104-acceptance-pre1-a.spec.ts`（D1 / D2：契約 2 塔台草稿＋Worker 通知保留、90 s 提醒、測試端換掉 `window.Notification` 後呼叫 `onclick`）、`e2e/t0787-notify-into-blocked-tower.spec.ts`、`e2e/fixtures/electron-isolation.ts`（`BAT_E2E_EXECUTABLE` 跑安裝版）；設計文件 `docs/agent-guide/tower-inbox.md`「↑ / ↓ 瀏覽歷史回到原位（T1088）」"
affects_files:
  - e2e/t1115-acceptance-pre2-a.spec.ts
  - e2e/fixtures/
  - _ct-workorders/T1115-verify-pre2-reminder-front-file-preview-open.md
renew_count: 0
worker_question_timeout: 30
interaction:
  mode_hint: yolo
  interactive: false
  intervention_type: context-dependent
memory_overrides:
  - "🔴 只新增或相加式擴充測試（新 spec、`e2e/fixtures/` 相加）；既有案例與 fixture 行為不變。不改產品程式（`src/`、`electron/`、`scripts/`、`build/`）。發現產品問題 → 不修，回報區列證據，由塔台開 BUG。"
  - "🔴 受測對象是已安裝的 `v0.8.3-pre.2`：`BAT_E2E_EXECUTABLE=C:/Program Files/BetterAgentTerminal/BetterAgentTerminal.exe`，一律隔離實例（`--runtime=e2e-*`）。開工先確認 exe 版號是 `0.8.3-pre.2`；不是或 Playwright 無法啟動安裝版時改跑 worktree 的 source build（`main` 與 tag `v0.8.3-pre.2` 產品碼相同，只差文件），回報區註明。"
  - "🔴 不真的開外部程式：`shell.openPath` / `shell.openExternal` / `shell.showItemInFolder` 一律在測試端（隔離實例主行程記憶體）換成記錄器再斷言呼叫參數；不改產品。測試用的 Office 檔用空白或最小內容、不含真的巨集。"
  - "🔴 截圖不 commit：存到 `%TEMP%/bat-t1115-shots/`（結束後保留給塔台看，回報區列完整絕對路徑）；其他 temp 目錄結束後刪除。不碰使用者正在用的 BAT 與設定；不用真的 API 金鑰。"
  - "🔴 不 push、不觸發 GitHub workflow。yolo：問題依 ct-exec § Questions For Tower 問塔台，不問使用者。做不出來的案例寫原因、標 SKIP，不卡整單；任一案例 FAIL 仍寫 `DONE`，在回報區標 FAIL。T1116 可能同時在另一個 worktree 跑隔離 e2e：失敗先單獨重跑一次再判 FAIL，回報區記重跑結果。"
---

# T1115 — v0.8.3-pre.2 自動驗收 A：點提醒拉到前面與設定、檔案預覽開檔

## 背景

`v0.8.3-pre.2` 已發佈並安裝在本機（D866）。這版有幾個畫面沒有實機看過（U-198：A）。本單處理會呼叫主行程、需要驗證視窗與開檔行為的兩項；待辦分頁與指揮塔的版面類項目在 T1116。

T1104 的 D2 已知：模擬點擊（呼叫 `onclick`）時 Blink 的 `window.focus()` 不會把視窗帶到前景。T1107 改成點擊時由主行程 `restore()` / `focus()`，所以這次模擬點擊應該也能觀察到效果。

## 任務

worktree 內 `npm ci`（跑 source build 時另 `npx vite build`），然後新增 `e2e/t1115-acceptance-pre2-a.spec.ts`：

1. **點草稿提醒把視窗拉到前面**（T1107）
   - R1：照 T1104 D1 的作法讓契約 2 塔台分頁有草稿、Worker 通知被保留，等提醒出現（約 90 s）。
   - R2：在測試端攔截提醒通知物件並觸發它的 click，分三種視窗狀態各一次：前景、在背景（另一個視窗在前）、最小化。每次記錄：點擊後 `BrowserWindow.isMinimized()`、`isVisible()`、`isFocused()`，debug log 的 `front=` 值，以及「📨 待送」是否帶出、是否切到塔台分頁。
   - 斷言：最小化時點擊後已還原（`isMinimized() === false`）；日誌有 `front=` 且不是 `disabled`；「📨 待送」帶出。視窗沒有拿到焦點時，判斷是否屬作業系統的前景限制（Windows 對背景程序呼叫 `SetForegroundWindow` 的限制），寫明實際結果，不算 FAIL。
2. **設定開關**（T1112）
   - S1：Settings → 通知 有「點草稿提醒時把 BAT 視窗拉到前面」，預設勾選。
   - S2：取消勾選（經 UI 操作，不直接改 settings 檔）→ 再做一次 R2 最小化情境：日誌 `front=disabled`、視窗維持最小化（或只有 `window.focus()` 的效果，照實記錄），「📨 待送」照樣帶出。
   - S3：重新勾選 → 再點一次 → 行為回到 R2。
3. **檔案預覽以系統程式開啟**（T1109）
   - 在隔離實例的工作區放測試檔：`a.xlsx`、`b.xlsm`、`c.pdf`、`d.png`、`e.txt`（內容最小即可）。
   - F1：「檔案」頁籤預覽 `a.xlsx`、`c.pdf`（非文字檔）→ 卡片有「以系統程式開啟」與「開啟所在資料夾」；按下後記錄器收到 `shell.openPath`（或產品實際使用的 API）與 `showItemInFolder` 的正確絕對路徑；`e.txt`、`d.png` 照原本的預覽方式（照實記錄有沒有按鈕）。
   - F2：含巨集 Office 檔 `b.xlsm`：從預覽卡片按「以系統程式開啟」與從終端 / 待辦分頁的檔案連結（PathLinker ↗，若容易做）各一次 → 出現開檔確認對話框；按取消 → 記錄器沒有收到開檔呼叫；按確認 → 收到一次。`a.xlsx` 不出現確認。
   - F3（可選）：遠端視窗的卡片不顯示這兩個按鈕。需要遠端 profile，做不到就 SKIP 並寫原因。
   - 每個狀態截一張圖（卡片、確認對話框）。
4. commit 新增的 spec 到 `ct/T1115`。

## 驗收

- T1107、T1112、T1109 各一行結論：`PASS`（附案例與次數）、`FAIL`（附證據）、`SKIP — 無法自動驗收`（附原因）；R2 三種視窗狀態與 S2 的實際結果逐列寫出（含 `front=` 原文）。
- 回報區寫明受測的是安裝版還是 source build、版號；截圖清單（完整絕對路徑）。
- 不改產品程式；既有案例與 fixture 行為不變；沒有動到使用者的 BAT 與設定；沒有真的開啟外部程式；結束後沒有殘留程序與 temp 目錄。

---

## 回報區

（Worker 填寫）

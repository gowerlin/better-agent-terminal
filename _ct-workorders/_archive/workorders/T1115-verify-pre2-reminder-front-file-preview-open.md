---
schema_version: 1
schema_kind: workorder
id: T1115
title: "v0.8.3-pre.2 自動驗收 A：點草稿提醒把視窗拉到前面與設定開關（T1107 / T1112）、檔案預覽以系統程式開啟與含巨集 Office 確認（T1109）"
type: verification
status: DONE
repo: better-agent-terminal
priority: P2
sizing: M
isolation: worktree
created_at: "2026-12-11T01:07:11+08:00"
started_at: "2026-12-11T01:09:09+08:00"
updated_at: "2026-12-11T01:18:36+08:00"
completed_at: "2026-12-11T01:18:36+08:00"
session_ids:
  - "f5702a57-b6d5-4d77-bc87-457b7e93e65f"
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

### 完成狀態

- **狀態**：DONE
- **完成時間**：2026-12-11T01:18:36+08:00
- **session_id**：f5702a57-b6d5-4d77-bc87-457b7e93e65f
- **branch**：`ct/T1115`
- **base_sha**：`856a8d5c5ab9d91551d14bc8c01970ed0ec33887`
- **validated_sha**：`3a47b87535d1d5672ab8a9b81c93675e208c4242`（e2e 以工作樹內的 spec 執行，內容與此 commit 相同；執行後只做了 `git add` / `git commit`）
- **head_sha**：`3a47b87535d1d5672ab8a9b81c93675e208c4242`

### 結論（一單一行）

| 工單 | 結論 |
|---|---|
| T1107（點草稿提醒把視窗拉到前面） | **PASS** — R1 提醒 1 次（90 s）＋R2 三種視窗狀態各點 1 次，共 3 次：都切到塔台分頁、「📨 待送」帶出 1 項、`front=` 不是 `disabled`；最小化 → 已還原；三種狀態點擊後都拿到焦點。真的 Windows toast 點擊 SKIP（OS 點擊，Playwright 點不到，改呼叫通知物件的 `onclick`） |
| T1112（設定開關） | **PASS** — S1 預設勾選（settings.json 無此鍵）、S2 經 UI 取消後點擊 `front=disabled`、視窗維持最小化、待送照樣帶出；S3 經 UI 重新勾選後點擊 `front=restored`、已還原 |
| T1109（檔案預覽以系統程式開啟、含巨集 Office 確認） | **PASS**（F3 SKIP）— F1 卡片 3 種（xlsx / docx / zip）＋一般預覽 3 種（pdf / txt / png）、按鈕點擊 4 次路徑正確；F2 含巨集確認 5 次（`shell:open-path` 取消 / 開啟、真實對話框截圖、終端 `file:///` 連結取消 / 開啟），取消 0 次開檔、開啟各 1 次；`a.xlsx` 兩條路徑都不問。F3 遠端視窗 SKIP — 需要遠端 profile（WSL / SSH / Docker bat-server），本次隔離實例沒有建立 |

### 受測對象

- **安裝版** `C:/Program Files/BetterAgentTerminal/BetterAgentTerminal.exe`，`resources/package.json` 版號 **`0.8.3-pre.2`**（開工時確認）；helper 也用安裝版的 `resources/scripts`。
- 一律隔離實例（`--runtime=e2e-t1115a-*` / `e2e-t1115b-*`），結束後 runtime userData 已刪除；沒有碰使用者正在用的 BAT 與設定；Claude 是 BAT 內嵌 CLI 接本機假 API（`fake-anthropic-api.ts`）＋擋外連 proxy，沒有真的 API 金鑰（`api.anthropic.com` 連線 0 次）。
- 指令：`BAT_E2E_EXECUTABLE="C:/Program Files/BetterAgentTerminal/BetterAgentTerminal.exe" npx playwright test e2e/t1115-acceptance-pre2-a.spec.ts -g "<T1107|T1109>"`，兩個 test 各跑 1 次：T1109 `1 passed (28.7s)`、T1107 / T1112 `1 passed (2.0m)`。都一次通過，不需要重跑。

### T1107 R2 與 T1112 S2 / S3 逐列結果

點擊方式：測試端把 `window.Notification` 換成記錄器，呼叫提醒通知物件的 `onclick`（同 T1104 D2 的 call）。每次點擊前先切到另一個工作區、關掉待送清單。

| 案例 | 點擊前 | 點擊後（`isMinimized` / `isVisible` / `isFocused`） | 日誌 `front=` 原文 | 塔台分頁 | 「📨 待送」 |
|---|---|---|---|---|---|
| R2 前景 | 聚焦、未最小化 | false / true / true | `[notify-hold] reminder clicked terminal=7b80e5c1-… front=focused` | 切到 `Claude CLI · Tower` | 帶出 1 項 |
| R2 背景（另一個視窗在前） | `isFocused` false、焦點在 focus-sink | false / true / **true**（焦點回到主視窗） | `front=focused` | 切到 | 帶出 1 項 |
| R2 最小化 | `isMinimized` true、`isVisible` false | **false** / true / true | `front=restored` | 切到 | 帶出 1 項 |
| S2 關閉設定＋最小化 | `isMinimized` true、`isVisible` false | **true** / false / true（`document.hasFocus()` false） | `front=disabled` | 切到 | 帶出 1 項 |
| S3 重新開啟設定＋最小化 | `isMinimized` true、`isVisible` false | **false** / true / true | `front=restored` | 切到 | 帶出 1 項 |

- R2 三種狀態都拿到焦點，沒有遇到 Windows 前景限制（`SetForegroundWindow`）的情況。
- S2：`window.focus()` 沒有把最小化的視窗還原（視窗維持最小化，照實記錄）。Electron 回報的 `isFocused()` 是 true，但 renderer `document.hasFocus()` 是 false：最小化的視窗被 Electron 視為仍持有焦點。只是記錄，不是 FAIL。
- S1：Settings → 一般 → 通知區有勾選框「點草稿提醒通知時，把 BAT 視窗還原並拉到前面」，預設勾選；settings.json 原本沒有 `notifyHoldReminderBringToFront`（未設定 = 開）。S2 / S3 經 UI 勾選後，settings.json 分別變成 `false` / `true`（測試只讀不寫）。

### T1109 結果

主行程記錄器：在隔離實例主行程的記憶體中把 `shell.openPath` / `shell.openExternal` / `shell.showItemInFolder` / `dialog.showMessageBox` 換成記錄器（不改產品碼，也沒有真的開啟外部程式）。測試檔都是最小內容（xlsx / xlsm / docx / zip 只有一個空的 zip 結尾記錄、沒有巨集）。

| 檔案 | 預覽 | 「以系統程式開啟」 | 「開啟所在資料夾」 | 點擊結果 |
|---|---|---|---|---|
| `a.xlsx` | 卡片（檔名、22 B、「這種檔案無法在這裡預覽。」） | 有 | 有 | 開啟 → `shell.openPath("<tmp>\w\a.xlsx")`，沒有確認；資料夾 → `shell.openPath("<tmp>\w")` |
| `c.pdf` | **不是卡片**：pdf iframe 預覽（`canPreview` = `pdf`） | — | — | 卡片只給 `canPreview` 回 null 的檔案（T1109 回報區已寫明 pdf 會預覽），所以不算 FAIL |
| `g.docx`（另加） | 卡片 | 有 | 有 | 開啟 → `openPath("<tmp>\w\g.docx")`，沒有確認 |
| `f.zip`（另加） | 卡片 | **沒有**（不在白名單） | 有 | — |
| `e.txt` | 文字預覽，沒有卡片 | 沒有 | 沒有 | — |
| `d.png` | 圖片預覽，沒有卡片 | 沒有 | 沒有 | — |
| `b.xlsm` | 卡片 | **沒有**（T1109 白名單刻意排除含巨集 Office） | 有 | 資料夾 → `openPath("<tmp>\w")`，沒有確認 |

- 「開啟所在資料夾」實際用的是 `shell.openPath(<上層資料夾>)`，不是 `showItemInFolder`（記錄器收到 0 次 `showItemInFolder`）。
- F2：因為卡片上沒有 `b.xlsm` 的「以系統程式開啟」，含巨集確認改由兩條實際會開到它的路徑驗：
  - **`shell:open-path`**（卡片、PathLinker ↗、檔案樹共用的 IPC，由 renderer 呼叫 `electronAPI.shell.openPath`）：取消 → 確認 1 次、`openPath` 0 次、回 `"cancelled"`；開啟 → 確認 1 次、`openPath` 1 次（正確絕對路徑）、回 `"opened"`；`a.xlsx` → 確認 0 次、`openPath` 1 次。
  - **終端 `file:///` 連結**（滑鼠實際點擊 xterm 連結，`shell:open-external`）：`b.xlsm` 取消 → 確認 1 次、開檔 0 次；開啟 → 確認 1 次、`openPath` 1 次；`a.xlsx` → 確認 0 次、`openPath` 1 次。
  - PathLinker ↗ 本身沒有另外點：它在 Claude / Codex 面板的訊息內，要開面板對話才會出現；它與卡片用同一條 `shell:open-path`，上面已經驗過。
- 確認對話框內容（主行程 options）：`type: warning`，標題 `Open macro-enabled Office file`，訊息 `Open "b.xlsm"?`，說明 `This Office file can contain macros, which may run when it opens (depending on your Office macro settings). Only open files you trust.` ＋完整路徑，按鈕 `["Cancel","Open"]`，`defaultId` / `cancelId` = 0（取消），掛在主視窗下（有 parent）。另外顯示了一次真的原生對話框並截圖（以 AbortSignal 關閉，等同取消，開檔 0 次）。
- **觀察（不是 FAIL）**：介面是繁體中文，確認對話框卻是英文。主行程用 `readPersistedSettingsSync()?.language` 選文字，隔離實例的 settings.json 沒有 `language`（renderer 自己依系統語系顯示繁中），所以主行程用了英文預設。實際使用者存過語言設定就會是對應語言；沒存過語言的新安裝會出現這種不一致。執行檔確認（T0460）也用同一套做法，是既有行為。由塔台決定要不要開單。

### 截圖清單（未 commit，保留給塔台）

目錄 `%TEMP%\bat-t1115-shots\`（本機 = `<使用者資料夾>\AppData\Local\Temp\bat-t1115-shots\`）：

- T1107 / T1112：`r2-foreground.png`、`r2-background.png`、`r2-minimized.png`、`s1-settings-default.png`、`s2-settings-unchecked.png`、`s2-minimized.png`（最小化時的頁面內容）、`s3-settings-checked.png`、`s3-minimized.png`
- T1109：`f-a-xlsx.png`、`f-b-xlsm.png`、`f-c-pdf.png`、`f-d-png.png`、`f-e-txt.png`、`f-f-zip.png`、`f-g-docx.png`、`f2-macro-confirm-dialog.png`（真實原生對話框，擷取主視窗範圍的螢幕畫面）、`f2-terminal-links.png`
- 結果 JSON：`t1115-front.json`、`t1115-files.json`（也寫在 Playwright 的 test output）

### 修改檔案

- 新增 `e2e/t1115-acceptance-pre2-a.spec.ts`（兩個 test：`T1115 T1107 / T1112 …`、`T1115 T1109 …`）。`e2e/fixtures/` 沒改，只 import 既有的 `electron-isolation.ts`、`fake-anthropic-api.ts`、`helpers/real-focus.ts`；T1104 的輔助函式是複製進新 spec，因為從 spec 檔 import 會連帶註冊它的 test。
- 沒有改產品程式（`src/`、`electron/`、`scripts/`、`build/`），既有案例與 fixture 行為不變。

### 驗證與清理

| 項目 | 結果 |
|---|---|
| `npm ci`（worktree） | exit 0 |
| spec 型別檢查（`tsc --noEmit` 單檔） | 0 錯誤 |
| e2e T1109 | 1 passed（28.7 s）：F1 / F2-card / F2-open-path / F2-dialog-shot / F2-terminal-link PASS，F3 SKIP |
| e2e T1107 / T1112 | 1 passed（2.0 m）：R1 / R2 ×3 / S1 / S2 / S3 PASS，R2-real-toast SKIP |
| 殘留程序 | 命令列含 `e2e-t1115` 的程序 0 個；Terminal Server pid 結束 |
| temp 目錄 | `bat-t1115a-*`、`bat-t1115b-*`、`%ProgramData%\bat-e2e-t1115a-*`、兩個 runtime userData 都已刪除；只保留截圖目錄 |
| 外部程式 | 沒有真的開啟（四個 API 在主行程換成記錄器）；debug log 沒有 `batcap.` 權杖 |

### Commit

- 產品（worktree `ct/T1115`）：`3a47b875` `test(e2e): T1115 v0.8.3-pre.2 acceptance A — …`
- 工單（`$CT_HOME`）：開工 `5c38ebcf`；收尾見下一個 commit。
- 未 push、未觸發 GitHub workflow。

### 落點檢查

- 結果：PASS。C-0：`repo` = `better-agent-terminal`，`basename "$CT_HOME"` = `better-agent-terminal` → PASS；C-1：工單在 `$CT_HOME/_ct-workorders/` 下 → PASS；C-3：`e2e/` 存在 → PASS（`e2e/t1115-…` 是本單新增）；C-2：工單沒有 `branch` 欄位。
- `CT_HOME` = `<repo 主 checkout>/better-agent-terminal`、`CT_WORKTREE_BRANCH` = `ct/T1115`、`BAT_WORKSPACE_ID` = `cc0afc4a-57e9-4f41-b2ed-a2d8bac9e36b`（僅記錄）。
- 模式：`CT_MODE=yolo`、`CT_INTERACTIVE=0`；`BAT_REMOTE_TOKEN` 已設定。

### 偏差與備註

- 工單寫「`a.xlsx`、`c.pdf`（非文字檔）→ 卡片」：實際上 pdf 會在預覽裡顯示（iframe），不出現卡片。這符合 T1109 的設計，所以另加 `g.docx`、`f.zip` 來驗證卡片與白名單。
- 工單寫「`b.xlsm` 從預覽卡片按『以系統程式開啟』」：卡片刻意不顯示這個按鈕（白名單排除），所以改用同一條 `shell:open-path` 與終端連結驗證確認；卡片上只驗了按鈕不存在與資料夾按鈕。
- 確認對話框是原生視窗，平常由記錄器自動回答（取消 / 開啟）；另以 AbortSignal 顯示並關閉一次真的對話框來截圖。

### 遭遇問題

- 無。

### 後續建議

- 確認對話框的語言（見 T1109「觀察」）：沒存過語言設定時，主行程用英文、介面用系統語系，可考慮讓主行程也用同一個預設語系。
- 安裝版人工確認：點一次真的 Windows toast（背景、最小化各一次）看日誌 `front=`；關掉設定後再點一次應為 `front=disabled`（T1107 / T1112 回報區已列）。
- F3（遠端視窗卡片不顯示按鈕）需要遠端 profile，可併入下次的遠端驗收。

### 互動紀錄

- 無（未向塔台提問）。

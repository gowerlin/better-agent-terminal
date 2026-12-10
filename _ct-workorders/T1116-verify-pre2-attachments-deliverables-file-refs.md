---
schema_version: 1
schema_kind: workorder
id: T1116
title: "v0.8.3-pre.2 自動驗收 B：塔台訊息 📎 與「僅含檔案」（T1110）、產出文件兩個畫面（T1113）、檔案參考中文路徑與 Markdown 連結（T1108）"
type: verification
status: DONE
repo: better-agent-terminal
priority: P2
sizing: M
isolation: worktree
created_at: "2026-12-11T01:07:11+08:00"
started_at: "2026-12-11T01:09:05+08:00"
updated_at: "2026-12-11T01:19:02+08:00"
completed_at: "2026-12-11T01:19:02+08:00"
session_ids:
  - "02868698-48b8-4f1a-91c2-15046b79d994"
depends_on: []
related:
  - "使用者指示（U-198：A，D871，2026-12-11）：v0.8.3-pre.2 新畫面比照 T1104 / T1105 安排安裝版自動驗收"
  - "T1110（`towerCardRefsToCheck` / `towerCardAttachments`，📎 徽章與 chip、「僅含檔案」篩選、收合預覽去 Markdown）；T1113（PLAN-075，待辦分頁「📦 產出文件」＋指揮塔「📦 產出」頁籤，`docs/agent-guide/deliverables.md`〈畫面〉〈已閱〉〈給 CT P3 聯合驗收的 BAT 端步驟〉）；T1108（`docs/agent-guide/tower-inbox.md`「Markdown 連結與中文路徑段（T1108）」）"
  - "可沿用的 e2e：`e2e/t1105-acceptance-pre1-b.spec.ts`（契約 2 狀態檔、待辦分頁、側欄寬度拖曳、對比與溢出量測）、`e2e/t0913-tower-inbox-integration.spec.ts`、`e2e/fixtures/electron-isolation.ts`（`BAT_E2E_EXECUTABLE` 跑安裝版）、`e2e/fixtures/fake-line-editor.mjs`；CT 範例工單 fixture `src/types/__tests__/fixtures/ct-deliverables-v6100/`"
affects_files:
  - e2e/t1116-acceptance-pre2-b.spec.ts
  - e2e/fixtures/
  - _ct-workorders/T1116-verify-pre2-attachments-deliverables-file-refs.md
renew_count: 0
worker_question_timeout: 30
interaction:
  mode_hint: yolo
  interactive: false
  intervention_type: context-dependent
memory_overrides:
  - "🔴 只新增或相加式擴充測試（新 spec、`e2e/fixtures/` 相加）；既有案例與 fixture 行為不變。不改產品程式（`src/`、`electron/`、`scripts/`、`build/`）。發現產品問題 → 不修，回報區列證據，由塔台開 BUG。"
  - "🔴 受測對象是已安裝的 `v0.8.3-pre.2`：`BAT_E2E_EXECUTABLE=C:/Program Files/BetterAgentTerminal/BetterAgentTerminal.exe`，一律隔離實例（`--runtime=e2e-*`）。開工先確認 exe 版號是 `0.8.3-pre.2`；不是或 Playwright 無法啟動安裝版時改跑 worktree 的 source build（`main` 與 tag `v0.8.3-pre.2` 產品碼相同，只差文件），回報區註明。"
  - "🔴 測試工作區、狀態檔、工單檔都建在 temp，不寫本 repo 的 `_ct-workorders/`。`shell.openPath` / `showItemInFolder` 若會被觸發，在測試端換成記錄器，不真的開外部程式。"
  - "🔴 截圖不 commit：存到 `%TEMP%/bat-t1116-shots/`（結束後保留給塔台看，回報區列完整絕對路徑）；其他 temp 目錄結束後刪除。不碰使用者正在用的 BAT 與設定；不用真的 API 金鑰。"
  - "🔴 不 push、不觸發 GitHub workflow。yolo：問題依 ct-exec § Questions For Tower 問塔台，不問使用者。做不出來的案例寫原因、標 SKIP，不卡整單；任一案例 FAIL 仍寫 `DONE`，在回報區標 FAIL。T1115 可能同時在另一個 worktree 跑隔離 e2e：失敗先單獨重跑一次再判 FAIL，回報區記重跑結果。"
---

# T1116 — v0.8.3-pre.2 自動驗收 B：📎、產出文件、檔案參考

## 背景

`v0.8.3-pre.2` 已發佈並安裝在本機（D866）。這版有幾個畫面沒有實機看過（U-198：A）。本單處理待辦分頁與指揮塔的畫面類項目：可量測的部分寫成斷言，觀感交塔台看截圖。點提醒拉到前面、檔案預覽開檔在 T1115。

## 任務

worktree 內 `npm ci`（跑 source build 時另 `npx vite build`），然後新增 `e2e/t1116-acceptance-pre2-b.spec.ts`。隔離實例的工作區放契約 2 `_tower-state.md`（同 t1105），並放下列各項需要的檔案。

1. **塔台訊息 📎 與「僅含檔案」**（T1110）
   - 讓契約 2 塔台產生幾張回合訊息卡（作法同既有 tower-cards e2e，例如以 `terminal:report-hook` 的 `stop` 帶 `last_assistant_message`；或照 t0913 用 fake-line-editor 的塔台）：一張只有純文字、一張內文提到 2 個存在的檔（其中一個中文路徑）、一張提到 1 個不存在的檔、一張含 Markdown 格式（粗體、清單、程式碼）。
   - A1：有檔的卡片顯示 📎 徽章與檔案數，展開後 chip 可點，點了切到「檔案」頁籤並選取該檔（`openFileInFilesTab`）；不存在的檔沒有 chip。
   - A2：「僅含檔案」篩選只留有 📎 的卡；取消後全部回來。
   - A3：收合預覽沒有 Markdown 符號（`**`、`` ` ``、`- `），展開內文照舊。
   - A4：右側欄 280px 與 500px 各截一張；徽章與 chip 不溢出（`scrollWidth <= clientWidth`）。
2. **產出文件兩個畫面**（T1113；照 `docs/agent-guide/deliverables.md`〈給 CT P3 聯合驗收的 BAT 端步驟〉，CT 端寫入改成直接在 temp 工單 frontmatter 放 `deliverables`）
   - D1 待辦分頁：一張熱區工單有 2 份存在的產出（一份 `docs/…`、一份 `_ct-workorders/research/…`）→「📦 產出文件」區兩張卡、標題「2 未閱」、待辦分頁標題數字不變；點檔名開到「檔案」頁籤，該卡變已閱。
   - D2 指揮塔「📦 產出」頁籤：搜尋、分類篩選、依時間 / 依分類、▸ 詳細（路徑、摘要、工單、大小、時間）；本機視窗有「以系統程式開啟」（放一份 `.xlsx`）與「開啟所在資料夾」（點了只斷言記錄器收到的路徑）。
   - D3 覆寫：覆寫其中一份（`mtimeMs` 變大），再讓 `_ct-workorders/` 有變更或按 ↻ → 該卡回到未閱。
   - D4 系列：同 `series` 另一張工單產出新檔名 → 收成一組、🕒2；「開啟此版」開舊檔，預覽上方有舊版橫幅，「切換到最新版」開新檔。
   - D5 歸檔：工單搬到 `_archive/workorders/` → 待辦區消失；指揮塔勾「含歸檔」後仍在（灰階）。
   - D6 舊工單與格式錯誤：沒有 `deliverables` 的工單 → 待辦分頁沒有本區、區塊順序不變；`../x.md`、`_ct-workorders/T….md` → 一行「格式不符或路徑不允許，已略過」。
   - D7 已閱跨重開：關閉隔離實例後以同一個 runtime 重開（若 fixture 會刪 userData 就跳過並寫原因）→ 已閱仍在。
   - 待辦區與指揮塔頁籤各截一張（280px / 500px 與工作區分頁）。
3. **檔案參考中文路徑與 Markdown 連結**（T1108）
   - 狀態檔 `awaiting_user` 的 `summary` 與塔台訊息卡內文放：句中中文路徑段（例 `docs/中文資料夾/說明.md`）、路徑後直接接中文（例 `見 docs/a.md的說明`）、Markdown `[說明](docs/a.md)`、`[說明](file:///<temp 工作區>/docs/a.md)`、指向不存在檔的 Markdown 連結。
   - L1：存在的都成連結；Markdown 連結只顯示「說明」、`title` 是相對路徑；不存在的保留原文、不是連結；路徑後接中文時連結停在副檔名。
   - L2：點連結切到「檔案」頁籤並選取該檔。
4. commit 新增的 spec 到 `ct/T1116`。

## 驗收

- T1110、T1113、T1108 各一行結論：`PASS`（附案例與次數）、`FAIL`（附證據）、`SKIP — 無法自動驗收`（附原因）；D1～D7 逐列寫出。
- 回報區寫明受測的是安裝版還是 source build、版號；截圖清單（完整絕對路徑）；版面上看到但不屬驗收範圍的問題列在〈觀察〉。
- 不改產品程式；既有案例與 fixture 行為不變；沒有動到使用者的 BAT 與設定；結束後沒有殘留程序與 temp 目錄（截圖目錄除外）。

---

## 回報區

### 完成狀態

- **狀態**：DONE（驗收單；A3 兩項依工單字面為 FAIL，見下方〈結論〉，其餘全部 PASS）
- **受測對象**：已安裝的 **`v0.8.3-pre.2`**（`BAT_E2E_EXECUTABLE=C:/Program Files/BetterAgentTerminal/BetterAgentTerminal.exe`，`resources/package.json` 版號 `0.8.3-pre.2`，執行期 `app.getVersion()` = `0.8.3-pre.2`），隔離實例 `--runtime=e2e-t1116-<ts>`；沒有改跑 source build
- **session_id**：02868698-48b8-4f1a-91c2-15046b79d994

### 結論

- **T1110**：**PARTIAL**。A1、A2、A4 PASS，2 次執行結果相同；A3 依工單字面 FAIL（2 項），但符合 T1110 文件設計。
- **T1113**：**PASS**。D1～D7 全部通過，2 次執行結果相同。
- **T1108**：**PASS**。L1、L2 在待辦摘要與塔台訊息卡兩處都通過，2 次執行結果相同。

| 案例 | 結果 | 證據（`results.json`） |
|---|---|---|
| A1 📎 與開檔 | PASS ×2 | 2 個存在檔的卡顯示「📎 2」（tooltip 列兩個相對路徑）；純文字卡、缺檔卡、Markdown 卡沒有 📎。展開後內文兩個連結 `docs/a.md`、`docs/中文資料夾/說明.md`，點中文路徑 → 「檔案」頁籤預覽 `說明.md`，樹有選取列。「僅含檔案」開啟時 chip `a.md` / `說明.md`，點 `a.md` → 「檔案」頁籤選取 `a.md`。缺檔卡展開後 `docs/missing-t1116.md` 是純文字，連結數 0 |
| A2 僅含檔案 | PASS ×2 | 按鈕「📎 僅含檔案 (2)」；開啟後只剩 `T1116-LINKS`、`T1116-FILES` 兩張（都有 📎）；關閉後 6 張全部回來 |
| A3 收合預覽 | **FAIL（工單字面）×2** | `**` 已去掉（PASS），`#` 也已去掉（PASS）。但 Markdown 卡預覽是 `T1116-MD 粗體標題 與 \`inline-code\``，**反引號保留**；清單開頭的卡預覽是 `- T1116-LIST 清單開頭的卡 第一項`，**`- ` 保留**。這與 T1110 文件一致：`docs/agent-guide/tower-inbox.md` 寫明預覽只去掉 Markdown 連結與 `**粗體**`（`stripPreviewInline`），清單／引用記號依 BUG-225 保留。展開內文逐字照原文（`## **…**`、`` `inline-code` ``、`- 清單項目一`、```` ```ts ````），沒有 `strong` / `code` / `li` / `h2` 元素（PASS）。**請塔台裁示**：要改 BAT（去掉行內反引號與清單記號），還是工單驗收寫法過嚴 |
| A4 版面 | PASS ×2 | 右側欄 280px 與 500px，「僅含檔案」開與關各量一次：區塊、卡片、卡頭、徽章、chip 都沒有 `scrollWidth > clientWidth`；徽章、chip、📌 都在卡片框內；面板寬 = 側欄寬 −1px，沒有超出側欄 |
| D1 待辦分頁 | PASS ×2 | 2 張卡、標題「2 未閱」，位置在 `workers` 與 `messages` 之間。待辦分頁標題數字前後都是 `1`。點 `T1116-報告.md` → 「檔案」頁籤預覽該檔，卡變已閱，標題剩 1 未閱。第 1 次執行時選取列讀得太早（`selectedRows: 0`），改成輪詢後第 2 次 = 1，見〈遭遇問題〉 |
| D2 指揮塔「📦 產出」 | PASS ×2 | 3 張卡；搜尋「研究」→ 只剩 `T9101-研究.md`；分類「試算表」→ 只剩 `.xlsx`。依分類 → 📁 研究 / 試算表 / 驗收報告；依時間由新到舊。▸ 詳細顯示路徑 `docs/sheets/T1116-數據.xlsx`、摘要、`T9102`、分類、`30 B`、`2026-12-11 00:30`。本機視窗有「以系統程式開啟」與「開啟所在資料夾」，點了以後記錄器依序收到 `.xlsx` 路徑與 `docs/sheets` 資料夾。`.md` 沒有「以系統程式開啟」 |
| D3 覆寫復亮 | PASS ×2 | 待辦區：覆寫（`mtimeMs` +120 s）→ 改寫一張 `_ct-workorders/` 工單 → 該卡 `unread=true`。指揮塔：先 ✓ 標已閱 → 再覆寫（+240 s）→ ↻ → `unread=true` |
| D4 系列 | PASS ×2 | 同 `series` 的新工單 `T9103` 產出 `T1116-報告-v2.md` → 仍是 3 組，報告組「🕒2」。抽屜列出 v2（最新）與 v1（開啟此版）。開舊版 → 預覽 `T1116-報告.md`，橫幅「目前檢視的是 v1，最新版：T1116-報告-v2.md」；按「切換到最新版」→ 預覽 `T1116-報告-v2.md`，橫幅消失 |
| D5 歸檔 | PASS ×2 | `T9102` 搬到 `_archive/workorders/` → 待辦區沒有 `.xlsx` 卡；指揮塔不勾「含歸檔」時也沒有。勾選後卡片回來，class 帶 `ct-archived-item`，`opacity: 0.55` |
| D6 舊工單與格式錯誤 | PASS ×2 | 沒有 `deliverables` 的 `T9100` → 區塊順序與加入前完全相同（`decide, act, remind, workers, messages, todo, counts`），也沒有本區。格式錯誤的 `../x.md` 與 `_ct-workorders/T9099-…md` → 只有一行「工單的產出文件有 2 筆格式不符或路徑不允許，已略過。」（`data-deliverables-skipped=2`），沒有區塊標題 |
| D7 已閱跨重開 | PASS ×2 | 關閉後以同一個 runtime 重開（`keepUserData`，fixture 不刪 userData）。指揮塔前後都是 `{T1116-報告-v2.md: 未閱, T9101-研究.md: 已閱}`；待辦區在重開後只靠狀態檔判定為相符，已閱與未閱也相同 |
| L1 連結 | PASS ×2 | 待辦摘要與展開的卡片，連結依序是：`docs/中文資料夾/說明.md`（文字＝路徑）、`docs/a.md`（後面的「的說明」是純文字，連結停在副檔名）、`說明`（`title=docs/a.md`，來自 `[說明](docs/a.md)`）、`說明`（`title=docs/a.md`，來自 `[說明](file:///…/w/docs/a.md)`）。`[壞連結](docs/missing-t1116.md)` 保留原文，不是連結 |
| L2 點擊開檔 | PASS ×2 | 摘要的中文路徑 → `說明.md`；摘要的 `file:///` Markdown 連結 → `a.md`；卡片的 Markdown 連結 → `a.md`。三次都切到「檔案」頁籤，樹有選取列 |

### 執行紀錄

- 安裝依賴：worktree 內 `npm ci`，exit 0。沒有跑 `npx vite build`，因為受測的是安裝版。
- 新 spec 型別檢查（`tsc --noEmit --strict`，只檢查這個檔）：0 錯誤。
- **第 1 次執行**（`npx playwright test e2e/t1116-acceptance-pre2-b.spec.ts`，36.4 s）：3 項 soft expect 失敗，分別是 A3 兩項與 D1「樹有選取列」。D1 是時機問題，見〈遭遇問題〉。
- **第 2 次執行**（修正 D1 的讀取時機後，36.2 s）：只剩 A3 兩項失敗（工單字面），其餘全部通過。上表「×2」= 兩次結果相同；D1 的選取列只有第 2 次通過。
- T1115 可能同時在跑隔離 e2e：本單兩次執行都沒有出現與它相關的失敗，所以沒有另外單獨重跑。

### 截圖（保留給塔台，`C:\Users\Gower\AppData\Local\Temp\bat-t1116-shots\`）

- `C:\Users\Gower\AppData\Local\Temp\bat-t1116-shots\a4-cards-files-only-right-280.png`
- `C:\Users\Gower\AppData\Local\Temp\bat-t1116-shots\a4-cards-all-right-280.png`
- `C:\Users\Gower\AppData\Local\Temp\bat-t1116-shots\a4-cards-files-only-right-500.png`
- `C:\Users\Gower\AppData\Local\Temp\bat-t1116-shots\a4-cards-all-right-500.png`
- `C:\Users\Gower\AppData\Local\Temp\bat-t1116-shots\l1-summary-u1.png`
- `C:\Users\Gower\AppData\Local\Temp\bat-t1116-shots\l1-card-links.png`
- `C:\Users\Gower\AppData\Local\Temp\bat-t1116-shots\d-inbox-deliverables-default.png`
- `C:\Users\Gower\AppData\Local\Temp\bat-t1116-shots\d-inbox-deliverables-right-280.png`
- `C:\Users\Gower\AppData\Local\Temp\bat-t1116-shots\d-inbox-deliverables-right-500.png`
- `C:\Users\Gower\AppData\Local\Temp\bat-t1116-shots\d-inbox-deliverables-main.png`
- `C:\Users\Gower\AppData\Local\Temp\bat-t1116-shots\d-ct-deliverables-right-280.png`
- `C:\Users\Gower\AppData\Local\Temp\bat-t1116-shots\d-ct-deliverables-right-500.png`
- `C:\Users\Gower\AppData\Local\Temp\bat-t1116-shots\d-ct-deliverables-main.png`
- `C:\Users\Gower\AppData\Local\Temp\bat-t1116-shots\d2-ct-by-category.png`
- `C:\Users\Gower\AppData\Local\Temp\bat-t1116-shots\d4-old-version-banner.png`
- `C:\Users\Gower\AppData\Local\Temp\bat-t1116-shots\d5-ct-with-archived.png`
- `C:\Users\Gower\AppData\Local\Temp\bat-t1116-shots\d7-ct-after-relaunch.png`
- `C:\Users\Gower\AppData\Local\Temp\bat-t1116-shots\d7-inbox-after-relaunch.png`
- 量測結果：`C:\Users\Gower\AppData\Local\Temp\bat-t1116-shots\results.json`

### 觀察（版面上看到、不屬驗收範圍）

1. **280px 時區塊標題被擠成一字一行**：右側欄 280px 時，「💬 塔台訊息 3 未讀」與「📦 產出文件 2 未閱」的標題被右邊的按鈕擠到很窄，中文逐字換行，排成直的（見 `a4-cards-files-only-right-280.png`、`d-inbox-deliverables-right-280.png`）。這種情況量不到溢出（`scrollWidth` 沒有超過），所以不算 A4 失敗；500px 時正常。是否開 BUG 請塔台判斷。
2. **送給 `shell:open-path` 的路徑斜線混用**：指揮塔「以系統程式開啟」與「開啟所在資料夾」送出的路徑是 `C:\Users\…\w/docs/sheets/T1116-數據.xlsx`（工作區根目錄用反斜線，相對路徑用正斜線）。Windows 的 `shell.openPath` 一般接受這種路徑，本單換成記錄器，沒有真的開啟。
3. **收合預覽中，指向不存在檔案的 Markdown 連結也只剩說明文字**：`[壞連結](docs/missing-t1116.md)` 在收合預覽顯示成「壞連結」。T1110 文件寫明任何目標都這樣處理，屬設計如此；展開內文仍保留原文、不是連結。

### 遭遇問題

- D1 第 1 次執行：預覽已顯示檔名，但檔案樹的選取列還沒出現（樹在預覽之後才非同步展開 `docs/reports/`），`selectedRows: 0`。同一個檔在 D4 開啟時選取正常。spec 已改成輪詢 10 s 再判定，第 2 次 = 1。屬測試讀取時機，不是產品問題。

### 變更檔案

- 新增 `e2e/t1116-acceptance-pre2-b.spec.ts`（不改既有 spec / fixture，不改產品程式）
- `e2e/fixtures/`：沒有改。沿用 `electron-isolation.ts`、`helper-job-runner.mjs`、`fake-line-editor.mjs`

### Commit

- `ct/T1116`：`445a7b3c` test(e2e): T1116 v0.8.3-pre.2 acceptance B — 📎 / 僅含檔案, 產出文件 screens, file refs
- **branch**：`ct/T1116`
- **base_sha**：`856a8d5c5ab9d91551d14bc8c01970ed0ec33887`
- **validated_sha**：`445a7b3cf78a5c13bb2677620cc9bf23164b7503`。第 2 次執行跑的是提交前的工作樹，內容與這個 commit 逐字相同：執行後沒有再改 spec，只 `git add` 後 commit。
- **head_sha**：`445a7b3cf78a5c13bb2677620cc9bf23164b7503`
- 沒有 push，也沒有觸發任何 workflow。

### 清理

- 兩次執行的隔離實例都已關閉：Terminal Server `alive after teardown: false`，runtime userData 已刪除（`runtime userData removed: true`）。執行後沒有 `runtime=e2e-t1116` 的程序（Win32_Process 查詢 0 筆）。
- temp 工作區 `bat-t1116-*` 已由 spec 刪除，npm 記錄檔也已刪除；只留截圖目錄，兩次執行的 log 也移進去了：`C:\Users\Gower\AppData\Local\Temp\bat-t1116-shots\t1116-run1.log`、`C:\Users\Gower\AppData\Local\Temp\bat-t1116-shots\t1116-run2.log`。
- 沒有用到使用者的 BAT 與設定（`BAT_*` / `CT_*` 不傳給受測實例，RemoteServer 用空閒埠），沒有用 API 金鑰。
- worktree `git status --porcelain` 為空。

### 落點檢查

- **結果**：PASS
- **C-0**：工單 `repo` = `better-agent-terminal`，`basename "$CT_HOME"` = `better-agent-terminal`。
- **C-1**：工單位於 `$CT_HOME/_ct-workorders/` 之下。
- **C-3**：`e2e/` 存在。
- **環境變數**：`CT_HOME` = `D:\ForgejoGit\@Gower_Labs\BMad-Guide\better-agent-terminal\better-agent-terminal`，`CT_WORKTREE_BRANCH` = `ct/T1116`，`BAT_WORKSPACE_ID` = `cc0afc4a-57e9-4f41-b2ed-a2d8bac9e36b`。

### 互動紀錄

- [01:09] 開工：`CT_MODE=yolo`、`CT_INTERACTIVE=0`，沒有向塔台提問。A3 的字面與設計差異不影響後續步驟，所以寫在回報區，請塔台裁示。

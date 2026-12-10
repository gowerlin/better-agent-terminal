---
schema_version: 1
schema_kind: workorder
id: T1121
title: "v0.8.3-pre.3 安裝版自動驗收：BUG-274（待辦分頁窄側欄區塊標題）、BUG-275（開檔確認對話框語言）、BUG-276（開檔路徑分隔符）"
type: verification
status: DONE
repo: better-agent-terminal
priority: P2
sizing: M
isolation: worktree
created_at: "2026-12-11T02:16:44+08:00"
started_at: "2026-12-11T02:17:39+08:00"
updated_at: "2026-12-11T02:27:33+08:00"
completed_at: "2026-12-11T02:27:33+08:00"
session_ids:
  - "e9b32301-2117-4023-afdc-660c3ce8579d"
depends_on: []
related:
  - "使用者指示（第一百六十一 session，2026-12-11）：選建議 1，比照 T1115 / T1116 以安裝版跑 spec 驗收 BUG-274～276"
  - "BUG-274 → T1118（`src/styles/inbox.css` `.inbox-section-head`，`e2e/t1116-acceptance-pre2-b.spec.ts` 已相加標題一行斷言）；BUG-275 → T1119（`readUiLanguageSync()` → `resolveUiLanguage`，`e2e/t1115-acceptance-pre2-a.spec.ts` F2 已相加語言斷言）；BUG-276 → T1120（`joinRoot`，`src/lib/inbox-file-refs.ts`，`e2e/t1116-acceptance-pre2-b.spec.ts` D2 已相加分隔符斷言）"
  - "上一輪：T1115 / T1116（`v0.8.3-pre.2` 安裝版，全 PASS）；回歸參考 `e2e/t1105-acceptance-pre1-b.spec.ts`（右側欄 220 / 280 / 500px）"
affects_files:
  - e2e/t1121-acceptance-pre3.spec.ts
  - _ct-workorders/T1121-verify-pre3-bug274-276.md
renew_count: 0
worker_question_timeout: 30
interaction:
  mode_hint: yolo
  interactive: false
  intervention_type: context-dependent
memory_overrides:
  - "🔴 受測對象是已安裝的 `v0.8.3-pre.3`：`BAT_E2E_EXECUTABLE=C:/Program Files/BetterAgentTerminal/BetterAgentTerminal.exe`，一律隔離實例（`--runtime=e2e-*`）。塔台已確認 exe FileVersion 與 `resources/package.json` 都是 `0.8.3-pre.3`；開工再確認一次，不是或 Playwright 無法啟動安裝版時改跑 worktree 的 source build（`main` 與 tag `v0.8.3-pre.3` 產品碼相同），回報區註明。"
  - "🔴 不改產品程式（`src/`、`electron/`、`scripts/`、`build/`），不改既有 spec 與 `e2e/fixtures/` 的既有行為。發現產品問題 → 不修，回報區列證據，由塔台開 BUG。只有任務 4 的可選案例可以新增 `e2e/t1121-acceptance-pre3.spec.ts`。"
  - "🔴 不真的開外部程式：沿用 T1115 / T1116 的作法，在隔離實例主行程記憶體把 `shell.openPath` / `shell.openExternal` / `shell.showItemInFolder` / `dialog.showMessageBox` 換成記錄器。不碰使用者正在用的 BAT 與設定；不用真的 API 金鑰。"
  - "🔴 截圖不 commit：存到 `%TEMP%/bat-t1121-shots/`（保留給塔台，回報區列完整絕對路徑）；其他 temp 目錄結束後刪除。不 push、不觸發 GitHub workflow。"
  - "🔴 yolo：問題依 ct-exec § Questions For Tower 問塔台，不問使用者。做不出來的案例寫原因、標 SKIP；任一案例 FAIL 仍寫 `DONE`，在回報區標 FAIL。失敗先單獨重跑一次再判 FAIL，回報區記重跑結果。"
---

# T1121 — v0.8.3-pre.3 安裝版自動驗收：BUG-274 / 275 / 276

## 背景

`v0.8.3-pre.3` 已發佈並安裝在本機（D886）。這版修了 T1115 / T1116 在 `pre.2` 驗收時發現的三張 BUG：

- **BUG-274**（T1118）：右側欄 280px 時，待辦分頁「💬 塔台訊息」「📦 產出文件」區塊標題被右側按鈕擠成一字一行。修正後標題保持一行，按鈕不夠放時換到下一行靠右，整行放不下才 `…` 截斷（有 `title` 全文）。
- **BUG-275**（T1119）：settings.json 沒有 `language` 時，含巨集 Office／執行檔的開檔確認對話框是英文，介面卻是繁中。修正後主行程對話框語言與介面相同（沒存語言 → zh-TW，不看系統語系）；離開確認、遠端 profile 失敗對話框也改用同一套規則。
- **BUG-276**（T1120）：指揮塔「📦 產出」的「以系統程式開啟」「開啟所在資料夾」送給 `shell:open-path` 的路徑混用 `\` 與 `/`。修正後 Windows 磁碟根目錄以 `\` 書寫時，相對段也換成 `\`；同一修正也涵蓋待辦分頁連結。

修正單都以 source build 跑過 spec，還沒有用安裝版跑過。三張修正單在 spec 已經相加了對應斷言（見 frontmatter `related`），本單用安裝版再跑一次。

## 任務

worktree 內 `npm ci`（只有改跑 source build 時才另外跑 `npx vite build`），然後以安裝版跑：

1. **BUG-274**：`e2e/t1116-acceptance-pre2-b.spec.ts`（含 T1118 相加的標題一行斷言），以及回歸 `e2e/t1105-acceptance-pre1-b.spec.ts` 兩個 test（220 / 280 / 500px）。截 280px 與 500px 的「💬 塔台訊息」「📦 產出文件」區塊，和 pre.2 的截圖 `%TEMP%\bat-t1116-shots\a4-cards-files-only-right-280.png`、`d-inbox-deliverables-right-280.png` 對照（若還在）。
2. **BUG-276**：同一支 `t1116` spec 的 D2（記錄器收到的路徑）。回報區逐列寫出記錄器收到的原文路徑（工作區根目錄可寫成 `<tmp>`），確認分隔符一致。
3. **BUG-275**：`e2e/t1115-acceptance-pre2-a.spec.ts` 的 T1109 test（含 T1119 相加的語言斷言）。隔離實例的 settings.json 沒有 `language`；回報區寫出確認對話框的 `title` / `message` / `buttons` 原文，並截一張真實原生對話框（比照 T1115 以 AbortSignal 關閉）。另外完整跑一次同檔的 T1107 / T1112 test（約 2 分鐘）當回歸。
4. **BUG-275 其他呼叫點（可選）**：若容易做，新增 `e2e/t1121-acceptance-pre3.spec.ts`，在沒有 `language` 的隔離實例：
   - E1：以 `shell:open-path` 開一個測試用的 `.bat` 或 `.exe`（最小內容、不會真的執行，記錄器自動回「取消」）→ 執行檔確認對話框的文字是繁中，取消後開檔 0 次。
   - E2：settings.json 存 `language: "en"` 再開一次 → 對話框是英文（確認存過的語言照用）。
   - 離開確認、遠端 profile 失敗對話框做不到就 SKIP 並寫原因。
   - 有新增 spec 才 commit 到 `ct/T1121`；沒有就不需要產品 commit。

## 驗收

- BUG-274、BUG-275、BUG-276 各一行結論：`PASS`（附案例與次數）、`FAIL`（附證據）、`SKIP — 無法自動驗收`（附原因）。
- T1105 / T1115 T1107 回歸結果各一行。
- 回報區寫明受測的是安裝版還是 source build、版號，並附截圖清單（完整絕對路徑）。
- 不改產品程式；既有 spec 與 fixture 沒改；沒有動到使用者的 BAT 與設定；沒有真的開啟外部程式；結束後沒有殘留程序與 temp 目錄。

---

## 回報區

### 完成狀態

- **狀態**：DONE（全部案例 PASS；唯一紅字是 t1116 spec 寫死的版號斷言，見〈遭遇問題〉1，不是產品問題）
- **受測對象**：安裝版 `C:/Program Files/BetterAgentTerminal/BetterAgentTerminal.exe`，開工時再確認 exe FileVersion = `0.8.3-pre.3`、`resources/package.json` version = `0.8.3-pre.3`；每支 spec 的 log 也記錄 `version 0.8.3-pre.3`。全部以隔離實例（`--runtime=e2e-*`）執行，沒有改跑 source build。
- **session_id**：e9b32301-2117-4023-afdc-660c3ce8579d

### 結論（一行一張）

- **BUG-274**：`PASS` — t1116 spec 以安裝版跑 2 次（第 1 次＋依規則單獨重跑 1 次），兩次的 T1118 標題斷言全過：右側欄 280px 與 500px（另含主區 859px）下「💬 塔台訊息」「📦 產出文件」標題都是一行（`oneLine: true`、`whole: true`、高 17px、寬 68px，沒有截斷）；3 顆按鈕都在區塊內（`buttonsInside: true`），280px 時換到下一行（`buttonsBeside: false`），500px 時與標題同一行（`buttonsBeside: true`）；卡片區 `overflow: []`。截圖對照修正前（一字一行）與安裝版（一行＋按鈕換行靠右）見截圖清單。
- **BUG-276**：`PASS` — t1116 D2 兩次都 `mixedSeparators: []`。記錄器（取代 `shell:open-path` 的 `shell.openPath`）收到的原文路徑，兩次相同（工作區根目錄寫成 `<tmp>`）：
  - 「以系統程式開啟」：`<tmp>\docs\sheets\T1116-數據.xlsx`
  - 「開啟所在資料夾」：`<tmp>\docs\sheets`
  - 全部是 `\`，沒有 `/`。
- **BUG-275**：`PASS` — t1115 T1109 test 1 次 5 PASS / 1 SKIP（F3 遠端視窗，原 spec 即 SKIP）；新增 t1121 spec 2 次各 9 PASS（執行檔確認、離開確認、遠端 profile 失敗，沒存語言 → 繁中、存 `en` → 英文）。隔離實例的 settings.json 只有 `checkForUpdates`、`checkForUpdatesMigrated` 兩個鍵（t1121 E0 斷言沒有 `language`）。
- **T1105 回歸**：`PASS` — 2 passed（① 已送出卡片 220 / 280 / 500px，② 片段面板），1 次。
- **T1115 T1107 / T1112 回歸**：`PASS` — 1 passed（R1、R2 三態、S1–S3 PASS；R2-real-toast SKIP，原 spec 即 SKIP：Windows toast 由 OS 點擊），1 次、約 2 分鐘。

### BUG-275 對話框原文

**含巨集 Office 確認（t1115 F2-open-path，記錄器回「取消」）**

- title：`開啟含巨集的 Office 檔`
- message：`要開啟「b.xlsm」嗎？`
- buttons：`["取消","開啟"]`（`cancelId: 0`、`defaultId: 0`）；取消後 openPath 0 次，結果 `"cancelled"`
- 真實原生對話框（F2-dialog-shot，AbortSignal 關閉、開檔 0 次）：`type: warning`、title / message / buttons 同上，detail `這是可以含有巨集的 Office 檔，開啟後巨集可能會執行（依 Office 的巨集設定）。只開啟你信任的檔案。` ＋ 檔案路徑，有父視窗。截圖 `f2-macro-confirm-dialog.png`。

**任務 4（新增 `e2e/t1121-acceptance-pre3.spec.ts`）**

| 案例 | 條件 | title | message | buttons | 其他 |
|---|---|---|---|---|---|
| E1 執行檔確認 | 沒有 `language` | `開啟可執行檔` | `要開啟「t1121.bat」嗎？` | `["取消","開啟"]` | detail `這個檔案可能會被當成程式執行。只開啟你信任的檔案。`；結果 `"cancelled"`，開檔 0 次；真實原生對話框另截圖、AbortSignal 關閉、開檔 0 次 |
| E3 離開確認 | 沒有 `language` | `Better Agent Terminal` | `離開 Better Agent Terminal？` | `["取消","離開"]` | checkbox `結束 Terminal Server`；取消後程式仍在執行 |
| E4 遠端 profile 失敗 | 沒有 `language` | `遠端配置未受信任` | `無法通過遠端配置「t1121-remote」的驗證` | `["確定"]` | 見〈遭遇問題〉2 |
| E2 執行檔確認 | `language: "en"` | `Open executable file` | `Open "t1121.bat"?` | `["Cancel","Open"]` | 結果 `"cancelled"`，開檔 0 次 |
| E2-quit 離開確認 | `language: "en"` | `Better Agent Terminal` | `Quit Better Agent Terminal?` | `["Cancel","Quit"]` | checkbox `Also stop Terminal Server (recommended before version upgrade)` |
| E2-remote 遠端 profile 失敗 | `language: "en"` | `Remote profile not trusted` | `Cannot authenticate to remote profile "t1121-remote"` | `["OK"]` | |

E3 以 `app.quit()` 觸發 `before-quit`，記錄器回「取消」→ 中止離開；E4 / E2-remote 建一個指向 127.0.0.1 已關閉埠的遠端 profile、以 `app:open-new-instance` 開啟，結束時刪除該 profile。三個呼叫點都已驗證，沒有 SKIP。

### 截圖與證據（保留給塔台，`<使用者資料夾>\AppData\Local\Temp\bat-t1121-shots\`）

- BUG-274 對照
  - 修正前（T1118 `before` 的 source build，pre.2 原始截圖已被修正單覆蓋，改用這份）：
    - `<使用者資料夾>\AppData\Local\Temp\bat-t1121-shots\reference-before-fix\a4-cards-files-only-right-280.png`
    - `<使用者資料夾>\AppData\Local\Temp\bat-t1121-shots\reference-before-fix\d-inbox-deliverables-right-280.png`
  - 安裝版 pre.3（第 1 次）：
    - `<使用者資料夾>\AppData\Local\Temp\bat-t1121-shots\t1116-run1\a4-cards-files-only-right-280.png`
    - `<使用者資料夾>\AppData\Local\Temp\bat-t1121-shots\t1116-run1\a4-cards-all-right-280.png`
    - `<使用者資料夾>\AppData\Local\Temp\bat-t1121-shots\t1116-run1\a4-cards-files-only-right-500.png`
    - `<使用者資料夾>\AppData\Local\Temp\bat-t1121-shots\t1116-run1\a4-cards-all-right-500.png`
    - `<使用者資料夾>\AppData\Local\Temp\bat-t1121-shots\t1116-run1\d-inbox-deliverables-right-280.png`
    - `<使用者資料夾>\AppData\Local\Temp\bat-t1121-shots\t1116-run1\d-inbox-deliverables-right-500.png`
  - t1116 其餘截圖與 `results.json`：`<使用者資料夾>\AppData\Local\Temp\bat-t1121-shots\t1116-run1\`、`…\t1116-run2\`（各 18 張）
- BUG-275
  - `<使用者資料夾>\AppData\Local\Temp\bat-t1121-shots\t1115-t1109\f2-macro-confirm-dialog.png`（真實原生對話框，繁中）
  - `<使用者資料夾>\AppData\Local\Temp\bat-t1121-shots\e1-executable-confirm-dialog-zh-TW.png`（真實原生對話框，繁中）
  - `<使用者資料夾>\AppData\Local\Temp\bat-t1121-shots\t1121-dialogs.json`（E0–E2 全部對話框原文）
  - `<使用者資料夾>\AppData\Local\Temp\bat-t1121-shots\t1115-t1109\`（F1 預覽截圖 7 張、`f2-terminal-links.png`、`t1115-files.json`）
- 回歸：`<使用者資料夾>\AppData\Local\Temp\bat-t1121-shots\t1105\`（12 張＋`results.json`）、`…\t1115-t1107\`（8 張＋`t1115-front.json`）
- 執行 log：`<使用者資料夾>\AppData\Local\Temp\bat-t1121-shots\logs\`（7 份）
- 附註：既有 spec 會把截圖寫到自己的 `bat-t1105-shots` / `bat-t1115-shots` / `bat-t1116-shots`（原本是 T1118–T1120 source build 的截圖），本單執行後已被安裝版的截圖覆蓋；上面列的是複製到 `bat-t1121-shots` 的副本。

### 產品程式異動

- 無。`src/`、`electron/`、`scripts/`、`build/`、既有 spec、`e2e/fixtures/` 都沒改。
- 新增 `e2e/t1121-acceptance-pre3.spec.ts`（任務 4），commit 在 `ct/T1121`。

### 驗證證據

| 項目 | 指令（`BAT_E2E_EXECUTABLE` = 安裝版） | 結果 |
|---|---|---|
| t1116 第 1 次 | `npx playwright test e2e/t1116-acceptance-pre2-b.spec.ts` | exit 1：唯一失敗 `installed build is 0.8.3-pre.2`（Expected `0.8.3-pre.2`、Received `0.8.3-pre.3`），其餘斷言全過 |
| t1116 重跑 | 同上 | 結果相同（37 s） |
| t1105 | `npx playwright test e2e/t1105-acceptance-pre1-b.spec.ts` | 2 passed（26 s） |
| t1115 T1109 | `… e2e/t1115-acceptance-pre2-a.spec.ts -g "T1109"` | 1 passed（28 s） |
| t1115 T1107 / T1112 | `… e2e/t1115-acceptance-pre2-a.spec.ts -g "T1107"` | 1 passed（2.0 m） |
| t1121（新增） | `npx playwright test e2e/t1121-acceptance-pre3.spec.ts` | 1 passed，2 次（未 commit 時 1 次、commit 後在 `head_sha` 1 次） |

- 前置：worktree `npm ci`（沒有跑 `npx vite build`，因為受測的是安裝版）。
- 清理：每次 teardown Terminal Server `alive after teardown: false`、`runtime userData removed: true`、各 spec 的 temp 目錄刪除為 true；結束後 `%APPDATA%` 沒有 `BetterAgentTerminal-runtime-e2e-*`，沒有帶 `runtime=e2e` 的程序；使用者正在用的 BAT（5 個非 e2e 程序）沒有碰。本單自己的 log 暫存目錄已併入 `bat-t1121-shots\logs\`。
- 外部程式：`shell.openPath` / `openExternal` / `showItemInFolder` / `dialog.showMessageBox` 一律在隔離實例主行程換成記錄器；真實原生對話框只顯示後以 AbortSignal 關閉（回「取消」）；沒有開啟任何外部程式，`.bat` 沒有執行。沒有用 API 金鑰、沒有 push、沒有觸發 workflow。

### Worktree SHA

- `branch`：ct/T1121
- `base_sha`：718fc5d8a589244f3d716fb4c8f06b0d7cb7d5ac
- `validated_sha`：4d248c1f2f0956af5cf80e6b06c436277f4dfa66（t1121 spec 在此 HEAD 重跑 PASS；t1105 / t1115 / t1116 在 `base_sha` 加上尚未 commit 的新 spec 時執行，之後的 commit 只新增該 spec 檔、內容未改，所以不需重跑）
- `head_sha`：4d248c1f2f0956af5cf80e6b06c436277f4dfa66

### Commit

- 產品（worktree `ct/T1121`）：`4d248c1f` test: T1121 acceptance spec for BUG-275 main-process dialogs
- 工單（`$CT_HOME`）：`f5a0464b`（IN_PROGRESS）；收尾 commit 見 git log

### 遭遇問題

1. **t1116 spec 寫死版號**：`e2e/t1116-acceptance-pre2-b.spec.ts:286` 以 `expect.soft(results.version).toBe('0.8.3-pre.2')` 檢查安裝版版號，對 pre.3 一定紅字。這是 spec 為 pre.2 驗收寫的版號閘門，不是產品問題；工單不准改既有 spec，所以沒改。建議塔台日後讓它讀期望版號（例如環境變數或 `resources/package.json`），或接受此紅字。
2. **（觀察，不屬 BUG-275）遠端 profile 失敗的 detail 文字**：E4 的 profile 沒有釘選指紋，主行程在連線前就以 `trust` 拒絕（錯誤 `Profile has no pinned server fingerprint (legacy setup)`），但 detail 寫「可以連到位於 127.0.0.1:64382 的遠端伺服器，但其憑證指紋或存取權杖遭拒」（英文同義），而該埠其實是關閉的、根本沒有連線。只在沒有釘選指紋的舊式 profile 出現；語言規則本身正確。是否開 BUG 由塔台判斷。
3. pre.2 的原始截圖（`bat-t1116-shots`）已被 T1118 的 source build 覆蓋，改用 `bat-t1118-shots\before\`（修正前的 source build）當對照。

### 互動紀錄

- [02:17] 開工；`CT_MODE=yolo`、`CT_INTERACTIVE=0`，無提問。
- [02:19] t1116 第 1 次只有寫死版號斷言失敗 → 依 memory_overrides 單獨重跑 1 次，結果相同，判定為 spec 版號閘門、非 FAIL。

### 落點檢查

- **結果**：PASS
- C-0：frontmatter `repo` = `better-agent-terminal`，`basename "$CT_HOME"` = `better-agent-terminal` → PASS
- C-1：工單位於 `$CT_HOME/_ct-workorders/` → PASS
- C-3：`e2e/t1121-acceptance-pre3.spec.ts` 尚不存在，最近的祖先 `e2e/` 存在 → present（C-0 已 PASS，僅供參考）
- C-2：工單沒有 `branch` 欄位，略過；目前分支 `ct/T1121`
- `CT_HOME`：`D:\ForgejoGit\@Gower_Labs\BMad-Guide\better-agent-terminal\better-agent-terminal`；`CT_WORKTREE_BRANCH`：`ct/T1121`
- `BAT_WORKSPACE_ID`：`cc0afc4a-57e9-4f41-b2ed-a2d8bac9e36b`（只記錄）

### 後續建議

- 塔台可依結論把 BUG-274 / 275 / 276 推進到驗收通過。
- 〈遭遇問題〉1：t1116 的版號斷言參數化（另開單）。
- 〈遭遇問題〉2：遠端 profile 未釘選指紋時的 detail 用詞（由塔台判斷是否開 BUG）。

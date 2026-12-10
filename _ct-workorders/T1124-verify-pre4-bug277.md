---
schema_version: 1
schema_kind: workorder
id: T1124
title: "v0.8.3-pre.4 安裝版自動驗收：BUG-277（舊式遠端 profile 失敗說明）＋驗收 spec 讀安裝版版號（T1122）"
type: verification
status: DONE
repo: better-agent-terminal
priority: P3
sizing: S
isolation: worktree
created_at: "2026-12-11T03:19:46+08:00"
started_at: "2026-12-11T03:20:25+08:00"
updated_at: "2026-12-11T03:24:15+08:00"
completed_at: "2026-12-11T03:24:15+08:00"
depends_on: []
related:
  - "使用者已安裝 `v0.8.3-pre.4`（第一百六十一 session）；比照 T1121 以安裝版驗收"
  - "BUG-277 → T1123（`legacy: true` → 三語 `legacy` 說明；`e2e/t1121-acceptance-pre3.spec.ts` E4 / E2-remote 會記錄對話框原文，但 E4 只斷言標題、按鈕與 message 含 label）"
  - "T1122：`e2e/fixtures/installed-version.ts`（`BAT_E2E_EXPECT_VERSION` → 安裝版 `resources/package.json`），`t1116` 的版號斷言改讀安裝版"
affects_files:
  - e2e/t1124-acceptance-pre4.spec.ts
  - _ct-workorders/T1124-verify-pre4-bug277.md
renew_count: 0
session_ids:
  - "6814995c-d963-455c-9336-7310f89654d6"
worker_question_timeout: 30
interaction:
  mode_hint: yolo
  interactive: false
  intervention_type: context-dependent
memory_overrides:
  - "🔴 受測對象是已安裝的 `v0.8.3-pre.4`：`BAT_E2E_EXECUTABLE=C:/Program Files/BetterAgentTerminal/BetterAgentTerminal.exe`，一律隔離實例（`--runtime=e2e-*`）。塔台已確認 exe FileVersion 與 `resources/package.json` 都是 `0.8.3-pre.4`；開工再確認一次，不是就停下回報，不改跑 source build。"
  - "🔴 不改產品程式（`src/`、`electron/`、`scripts/`、`build/`），不改既有 spec 與 `e2e/fixtures/` 的既有行為。發現產品問題 → 不修，回報區列證據，由塔台開 BUG。只有任務 2 可以新增 `e2e/t1124-acceptance-pre4.spec.ts`。"
  - "🔴 不真的開外部程式、不真的連遠端：沿用 T1121 的記錄器作法（`shell.*` / `dialog.showMessageBox` 在隔離實例主行程換成記錄器）；遠端 profile 指向 127.0.0.1 已關閉的埠，結束時刪除。不碰使用者正在用的 BAT 與設定；不用真的 API 金鑰。"
  - "🔴 截圖不 commit：存到 `%TEMP%/bat-t1124-shots/`（保留給塔台，回報區列完整絕對路徑）；其他 temp 目錄結束後刪除。不 push、不觸發 GitHub workflow。"
  - "🔴 yolo：問題依 ct-exec § Questions For Tower 問塔台，不問使用者。做不出來的案例寫原因、標 SKIP；任一案例 FAIL 仍寫 `DONE`，在回報區標 FAIL。失敗先單獨重跑一次再判 FAIL，回報區記重跑結果。"
---

# T1124 — v0.8.3-pre.4 安裝版自動驗收：BUG-277

## 背景

`v0.8.3-pre.4` 已發佈並安裝在本機（D895）。這版只修了 BUG-277：遠端 profile 是舊版配對、沒有記錄伺服器指紋時，BAT 會為了安全拒絕連線，但對話框原本沿用「可以連到遠端伺服器，但其憑證指紋或存取權杖遭拒」的說明，與實際不符。T1123 改成專屬的三語說明，用 source build 跑過 `t1121` spec，還沒有用安裝版跑過。

## 任務

worktree 內 `npm ci`（不需要 `npx vite build`，受測的是安裝版），然後以安裝版：

1. **BUG-277**：跑 `e2e/t1121-acceptance-pre3.spec.ts`。回報區逐條寫出 E4（沒存語言 → zh-TW）與 E2-remote（`language: "en"`）的對話框 `title` / `message` / `detail` / `buttons` 原文，對照 T1123 回報區〈舊式 profile 失敗對話框原文〉；確認 detail 不再出現「可以連到…遭拒」／“is reachable … was rejected”。其他案例（E0～E3、E2、E2-quit）當回歸，各寫結果。
2. **把 detail 斷言補成自動化**：`t1121` 的 E4 刻意沒有斷言 detail（那時要對 pre.3 跑）。新增 `e2e/t1124-acceptance-pre4.spec.ts`：沒有釘選指紋的遠端 profile、沒存語言與存 `en` 各一次，斷言 detail 等於新的 `legacy` 說明（可 import 產品的字串函式或直接寫期望字串，擇一並在回報區說明），且不含舊的 trust 說明。照 T1122 的 `e2e/fixtures/installed-version.ts` 檢查受測版號。commit 到 `ct/T1124`。
3. **T1122 回歸**：以安裝版跑 `e2e/t1116-acceptance-pre2-b.spec.ts` 一次，版號斷言應讀到 `0.8.3-pre.4` 並通過（T1121 時這行是唯一紅字）；其他結果照實寫。

## 驗收

- BUG-277 一行結論：`PASS`（附案例與次數）、`FAIL`（附證據）、`SKIP`（附原因）；E4 / E2-remote 三欄原文。
- T1122 回歸一行結論；`t1121` 其他案例與 `t1124` 新 spec 的結果。
- 回報區寫明受測版號、截圖清單（完整絕對路徑）、`base_sha` / `validated_sha` / `head_sha`。
- 不改產品程式；既有 spec 與 fixture 沒改；沒有動到使用者的 BAT 與設定；沒有真的開啟外部程式或連到遠端；結束後沒有殘留程序與 temp 目錄。

---

## 回報區

### 結論

- **BUG-277：PASS**（安裝版 `0.8.3-pre.4`）。`t1121` E4 / E2-remote 各 1 次 PASS；新 spec `t1124` L1（zh-TW）/ L2（en）各 2 次 PASS（共 4 次對話框，detail 全等於 T1123 的 `legacy` 說明，且不含舊 trust 說明）。
- **T1122 回歸：PASS**。`t1116` 以安裝版跑 1 次 `1 passed`；版號斷言讀到 `0.8.3-pre.4`（來源 `installed-package-json`），T1121 時唯一的紅字已消失。
- `t1121` 其他案例（回歸）：E0 / E1 / E1-dialog-shot / E3 / E2-save-en / E2 / E2-quit 全 PASS。
- 沒有 FAIL，沒有重跑判定的需要（`t1124` 在 commit 後的 HEAD 另跑一次，是為了讓 `validated_sha` = `head_sha`，結果相同）。

### 受測對象

- `C:/Program Files/BetterAgentTerminal/BetterAgentTerminal.exe`：開工時 FileVersion `0.8.3-pre.4`、`resources/package.json` `version` `0.8.3-pre.4`；三支 spec 執行中 `app.getVersion()` / `versionUnderTest()` 皆回 `0.8.3-pre.4`。
- 一律隔離實例（`--runtime=e2e-t1121-*` / `e2e-t1124-*` / `e2e-t1116-*`），`BAT_E2E_EXECUTABLE` 指向上列安裝版；未跑 source build（只 `npm ci`，未 `npx vite build`）。

### 任務 1：`e2e/t1121-acceptance-pre3.spec.ts`（安裝版，1 次，`1 passed` 10.6 s）

| 案例 | 結果 | 備註 |
|---|---|---|
| E0 | PASS | settings.json 沒有 `language` |
| E1 | PASS | 執行檔確認為繁中，開啟 0 次 |
| E1-dialog-shot | PASS | 真對話框截圖（見截圖清單），AbortSignal 關閉 = 取消 |
| E3 | PASS | 離開確認繁中，取消後仍在執行 |
| **E4** | PASS | 見下方原文 |
| E2-save-en | PASS | |
| E2 | PASS | 執行檔確認為英文 |
| E2-quit | PASS | 離開確認為英文 |
| **E2-remote** | PASS | 見下方原文 |

E4（沒存語言 → zh-TW；profile `t1121-remote`，127.0.0.1:56997 已關閉，沒有指紋）：

- `title`：遠端配置未受信任
- `message`：沒有連線到遠端配置「t1121-remote」
- `detail`：此配置是舊版配對，沒有記錄位於 127.0.0.1:56997 的遠端伺服器的憑證指紋，為了安全，BAT 沒有連線到該伺服器。請刪除此配置後重新配對。`\n\n`錯誤：Profile has no pinned server fingerprint (legacy setup)
- `buttons`：`["確定"]`

E2-remote（`language: "en"`，同一個 profile）：

- `title`：Remote profile not trusted
- `message`：Did not connect to remote profile "t1121-remote"
- `detail`：This profile was paired by an older version and has no pinned certificate fingerprint for the remote server at 127.0.0.1:56997, so BAT did not connect to it, for security. Delete this profile and pair it again.`\n\n`Error: Profile has no pinned server fingerprint (legacy setup)
- `buttons`：`["OK"]`

對照 T1123 回報區〈舊式 profile 失敗對話框原文〉：zh-TW / en 的標題、訊息、說明（含 `\n\n` + 錯誤前綴）、按鈕逐字相符。detail 不再出現「可以連到…遭拒」／“is reachable … was rejected”。

### 任務 2：新增 `e2e/t1124-acceptance-pre4.spec.ts`

- 案例：V0（`app.getVersion()` 等於 `expectedInstalledVersion(E2E_EXECUTABLE)`，T1122 fixture；沒有可比對的版號時記錄原因並 SKIP，不改成恆真）→ L0（settings.json 沒有 `language`）→ L1（沒有指紋的遠端 profile，指向已關閉的 127.0.0.1 埠，zh-TW）→ L2（寫入 `language: "en"` 後同一 profile，en）。
- 斷言：只有 1 個對話框；`title` / `message` / `buttons` 全等；**`detail` 全等於 `legacy` 說明＋`\n\n`＋錯誤行**；detail 不含舊 trust 說明片段（zh-TW：「可以連到」「遭拒」「重新配對此配置（釘選預期的指紋／更新權杖）」；en：“is reachable”“was rejected”“pin the expected fingerprint / update the token”）；`shell.*` 記錄器 0 次。
- 期望字串的取法：**直接寫在 spec 裡**（取自 T1123 回報區原文），不 import `electron/remote/remote-profile-error.ts`。理由：受測的是安裝版，期望值應是 T1123 定下的文字，而不是「source 目前寫什麼就對什麼」；source 字串日後若改，這支 spec 會紅，提醒同步確認。
- 記錄器作法沿用 `t1121`（主行程 `dialog.showMessageBox` / `shell.*` 換成記憶體記錄器，對話框不真的顯示、回 cancelId）；結束時刪除 profile；結果寫 `%TEMP%/bat-t1124-shots/t1124-dialogs.json`。
- 結果（安裝版）：第 1 次（commit 前）`1 passed` 3.2 s；第 2 次（HEAD `aef32ec3`）`1 passed` 3.1 s；兩次 V0 / L0 / L1 / L2 全 PASS。L1 / L2 實際對話框與上方 E4 / E2-remote 同文字（埠 63528）。
- 靜態檢查：`npx tsc --noEmit --strict … e2e/t1124-acceptance-pre4.spec.ts e2e/t1121-acceptance-pre3.spec.ts` exit 0（e2e 不在專案 tsconfig 內，用臨時旗標檢查）；repo 沒有 `eslint.config.*`，eslint 無法執行（非本單造成）。

### 任務 3：`e2e/t1116-acceptance-pre2-b.spec.ts`（安裝版，1 次）

- `1 passed` 36.9 s。log：`version under test: 0.8.3-pre.4`、`expected version: 0.8.3-pre.4 — C:\Program Files\BetterAgentTerminal\resources\package.json version 0.8.3-pre.4` → 版號斷言通過。
- 其他：T1110（📎 / 僅含檔案、280 / 500 寬版面無溢出）、T1108（中文路徑段、Markdown 連結、`file:///`）、T1113（產出文件區塊順序、未閱、分類、舊版橫幅、歸檔、重開後已閱保留）在同一個 test 內全部通過（spec 為單一 test，以整體 `1 passed` 判定）。

### 截圖與證據清單（保留給塔台，未 commit）

- `<使用者資料夾>\AppData\Local\Temp\bat-t1124-shots\t1124-dialogs.json`（t1124 第 2 次執行結果）
- `<使用者資料夾>\AppData\Local\Temp\bat-t1124-shots\t1121-pre4\t1121-dialogs.json`
- `<使用者資料夾>\AppData\Local\Temp\bat-t1124-shots\t1121-pre4\e1-executable-confirm-dialog-zh-TW.png`
- `<使用者資料夾>\AppData\Local\Temp\bat-t1124-shots\t1116-pre4\` 下 18 張：`a4-cards-all-right-280.png`、`a4-cards-all-right-500.png`、`a4-cards-files-only-right-280.png`、`a4-cards-files-only-right-500.png`、`d2-ct-by-category.png`、`d4-old-version-banner.png`、`d5-ct-with-archived.png`、`d7-ct-after-relaunch.png`、`d7-inbox-after-relaunch.png`、`d-ct-deliverables-main.png`、`d-ct-deliverables-right-280.png`、`d-ct-deliverables-right-500.png`、`d-inbox-deliverables-default.png`、`d-inbox-deliverables-main.png`、`d-inbox-deliverables-right-280.png`、`d-inbox-deliverables-right-500.png`、`l1-card-links.png`、`l1-summary-u1.png`
  （同一批 PNG 的原始位置是 `<使用者資料夾>\AppData\Local\Temp\bat-t1116-shots\`，見遭遇問題 1）

### 約束核對

- 產品程式（`src/`、`electron/`、`scripts/`、`build/`）未改；既有 spec 與 `e2e/fixtures/` 未改：`git diff --stat <base_sha> HEAD` 只有 `e2e/t1124-acceptance-pre4.spec.ts`（+200）。
- 沒有動到使用者的 BAT 與設定：三支 spec 都只用隔離 runtime，結束後 `runtime userData removed: true`（`%APPDATA%` 下沒有 `runtime-e2e-t1116/t1121/t1124*` 殘留）。
- 沒有真的開外部程式、沒有連到遠端：`shell.*` / `dialog.showMessageBox` 為記錄器；遠端 profile 指向已關閉的 127.0.0.1 埠，且 BAT 因沒有指紋在連線前就拒絕；兩個 profile（`t1121-remote`、`t1124-legacy-remote`）結束時皆刪除（`deleted: true`）。未使用 API 金鑰。
- 殘留：每次結束 `Terminal Server pid … alive after teardown: false`；結束後查無 `--runtime=e2e-t11(16|21|24)` 程序；`%TEMP%` 下沒有 `bat-t1121-<隨機>` / `bat-t1116-<隨機>` 執行用 temp 目錄（spec 自行刪除）。
- 未 push、未觸發 GitHub workflow。

### 相關通過案例判定

- 本單不改產品程式，不影響任何通過案例。

### 遭遇問題

1. `t1121` 與 `t1116` 的截圖目錄是寫死的（`%TEMP%\bat-t1121-shots\`、`%TEMP%\bat-t1116-shots\`），重跑會覆寫先前驗收留下的同名檔。
   - `bat-t1121-shots`：跑之前先備份；跑完把新的 `t1121-dialogs.json` / `e1-…png` 複製到 `bat-t1124-shots\t1121-pre4\`，再把 T1121（pre.3）的兩個檔案還原回原位，以 `diff -rq` 確認與備份相同後刪除備份。T1121 的證據未受影響。
   - `bat-t1116-shots`：沒有預先備份，根目錄 18 張 PNG 已被本次（pre.4）結果覆寫（先前的 T1116 兩次結果另存在 `<使用者資料夾>\AppData\Local\Temp\bat-t1121-shots\t1116-run1\`、`t1116-run2\`，不受影響）。本次結果已另複製到 `bat-t1124-shots\t1116-pre4\`。
   - 建議（給塔台）：日後驗收 spec 的截圖目錄可考慮帶版號或執行編號，避免重跑覆寫；本單未改既有 spec。
2. 沒有發現產品問題。

### 互動紀錄

- [03:20] 開工；`CT_MODE=yolo`、`CT_INTERACTIVE=0`；沒有提問。
- [03:23] 📥 塔台補充檢查（驗證前 / commit 前 / 填回報前）：沒有新段落。

### 落點檢查

- **PASS**。C-0：`repo` = `better-agent-terminal`，`basename "$CT_HOME"` = `better-agent-terminal` → 相符。C-1：工單在 `$CT_HOME/_ct-workorders/` 下。C-3：`e2e/` 存在（`e2e/t1124-acceptance-pre4.spec.ts` 由本單新增）。C-2：工單無 `branch` 欄位。
- `CT_HOME`：`D:\ForgejoGit\@Gower_Labs\BMad-Guide\better-agent-terminal\better-agent-terminal`；`CT_WORKTREE_BRANCH`：`ct/T1124`；`BAT_WORKSPACE_ID`：`cc0afc4a-57e9-4f41-b2ed-a2d8bac9e36b`（只記錄）。

### Commit

- `branch`：`ct/T1124`
- `base_sha`：`d26cf8fd47dbb62b1ad88a97b7fd8bcec1323a33`
- `validated_sha`：`aef32ec3ea1cdfb97a7afd90ffcb4128396051a8`（`t1124` 第 2 次、`t1116` 在此 SHA 執行；`t1121` 在 `base_sha` 執行，當時工作樹只多了未追蹤的新 spec，與 `t1121` 無關）
- `head_sha`：`aef32ec3ea1cdfb97a7afd90ffcb4128396051a8`
- 產品 commit：`aef32ec3`（`test(e2e): T1124 assert legacy remote-profile failure detail on installed build (BUG-277)`）
- worktree 已乾淨（`git status --porcelain` 為空）；未 push。

### 完成狀態

- **DONE**
- **session_id**：6814995c-d963-455c-9336-7310f89654d6

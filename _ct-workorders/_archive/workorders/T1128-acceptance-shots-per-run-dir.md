---
schema_version: 1
schema_kind: workorder
id: T1128
title: "驗收 spec 截圖目錄改成每次執行一個子目錄（版號＋時間），6 個 spec 共用 fixture"
type: implementation
status: DONE
repo: better-agent-terminal
priority: P4
sizing: S
isolation: worktree
created_at: "2026-12-13T12:16:07+08:00"
started_at: "2026-12-13T12:17:39+08:00"
updated_at: "2026-12-13T12:22:26+08:00"
completed_at: "2026-12-13T12:22:26+08:00"
session_ids:
  - "c7e60a91-f4f0-4b20-83f0-b312e7695804"
depends_on: []
related:
  - "U-215：A（D916）"
  - "T1124 回報區〈觀察〉第 1 點：`t1121` / `t1116` 截圖目錄寫死，重跑覆寫先前驗收的同名檔（`bat-t1116-shots` 已被覆寫）"
  - "T1122：`e2e/fixtures/installed-version.ts`（`expectedInstalledVersion`，`BAT_E2E_EXPECT_VERSION` → 安裝版 `resources/package.json`）"
affects_files:
  - e2e/fixtures/acceptance-shots.ts
  - e2e/t1104-acceptance-pre1-a.spec.ts
  - e2e/t1105-acceptance-pre1-b.spec.ts
  - e2e/t1115-acceptance-pre2-a.spec.ts
  - e2e/t1116-acceptance-pre2-b.spec.ts
  - e2e/t1121-acceptance-pre3.spec.ts
  - e2e/t1124-acceptance-pre4.spec.ts
  - _ct-workorders/T1128-acceptance-shots-per-run-dir.md
renew_count: 0
worker_question_timeout: 30
interaction:
  mode_hint: yolo
  interactive: false
  intervention_type: context-dependent
memory_overrides:
  - "🔴 只改 `e2e/`：不改產品程式（`src/`、`electron/`、`scripts/`、`build/`）、不改 `e2e/fixtures/installed-version.ts` 的既有行為。6 個 spec 除了截圖 / 證據目錄的取法與對應註解，案例邏輯與斷言一律不動。"
  - "🔴 驗證跑安裝版時一律隔離實例（`--runtime=e2e-*`），`BAT_E2E_EXECUTABLE=C:/Program Files/BetterAgentTerminal/BetterAgentTerminal.exe`（目前安裝 `0.8.3-pre.6`）；不碰使用者正在用的 BAT 與設定、不真的開外部程式或連遠端（沿用各 spec 既有作法）。"
  - "🔴 截圖不 commit；驗證產生的新子目錄保留給塔台，回報區列完整絕對路徑。既有的 `%TEMP%/bat-*-shots/` 根目錄舊檔不刪不搬。不 push、不觸發 GitHub workflow。"
  - "🔴 yolo：問題依 ct-exec § Questions For Tower 問塔台，不問使用者。"
---

# T1128 — 驗收 spec 截圖目錄改成每次執行一個子目錄

## 背景

`e2e/t1104`、`t1105`、`t1115`、`t1116`、`t1121`、`t1124` 六個安裝版驗收 spec 各自把截圖與證據目錄寫死成 `path.join(os.tmpdir(), 'bat-<id>-shots')`。同一支 spec 重跑（例如換版本驗收、或失敗重跑）會覆寫上次留下的同名檔；T1124 時 `bat-t1116-shots` 的 pre.2 證據就被 pre.4 的結果蓋掉。使用者裁示（U-215：A，D916）：每次執行一個子目錄，6 個 spec 共用一個 fixture。

## 任務

1. 新增 `e2e/fixtures/acceptance-shots.ts`，提供一個函式（名稱由你定，例 `acceptanceShotsDir('t1124')`）回傳
   `path.join(os.tmpdir(), 'bat-<id>-shots', '<版號>-<YYYYMMDD-HHMMSS>')`：
   - 版號：受測安裝版的版號，沿用 `e2e/fixtures/installed-version.ts` 的 `expectedInstalledVersion`（`BAT_E2E_EXPECT_VERSION` 優先，再讀安裝版 `resources/package.json`）；取不到（例如跑 source build、沒有 `BAT_E2E_EXECUTABLE`）時用固定字樣（例 `unknown`），不要丟例外。版號中檔名不合法的字元要換掉。
   - 時間：本機時間 `YYYYMMDD-HHMMSS`。同一次 playwright 執行裡多次呼叫要拿到**同一個**目錄（一次執行 = 一個子目錄；module 層算一次即可，或以 `process.env` 帶給 worker，擇一並在回報區說明理由）。
   - 建立目錄（`recursive: true`），並在第一次取用時以 `console.log` 印一行完整路徑，讓跑的人知道證據在哪。
2. 6 個 spec 的 `SHOTS` / `SHOTS_DIR` 改用這個函式；檔頭註解中寫死的 `%TEMP%/bat-<id>-shots/` 改成新的路徑寫法。`t1116` 的 `results.json`、`t1121` 的 `t1121-dialogs.json`、`t1124` 的 `t1124-dialogs.json` 等證據檔跟著截圖進同一個子目錄。若有 spec 在開頭清空 / 刪除該目錄，改成只動自己的子目錄（不得刪到根目錄的舊檔或其他執行的子目錄）。
3. commit 到 `ct/T1128`。

## 驗證

- `npx playwright test --list` 列得出這 6 支 spec（不需要真跑全部）。
- 以安裝版（`0.8.3-pre.6`）把 `e2e/t1124-acceptance-pre4.spec.ts` **連跑兩次**：兩次各產生一個不同的子目錄、第一次的檔案仍在、`t1124-dialogs.json` 在子目錄內；目錄名稱的版號是 `0.8.3-pre.6`。再跑一次 `e2e/t1121-acceptance-pre3.spec.ts` 確認截圖進子目錄。案例結果照實寫（這些 spec 原本是對舊版寫的，若有與目錄無關的失敗，記下即可，不要修）。
- 回報區寫明：fixture 的函式介面與「同一次執行同一目錄」的作法、三次執行產生的子目錄完整絕對路徑、`base_sha` / `validated_sha` / `head_sha`。
- 沒有改產品程式；6 支 spec 的案例邏輯與斷言未變（`git diff` 只有目錄取法與註解）；結束後沒有殘留程序。

---

## 回報區

### 完成狀態

- **狀態**：DONE
- **完成時間**：2026-12-13T12:22:26+08:00
- **session_id**：c7e60a91-f4f0-4b20-83f0-b312e7695804

### 落點檢查

- **結果**：PASS
- C-0：`repo` = `better-agent-terminal`；`basename "$CT_HOME"` = `better-agent-terminal` → PASS（worktree 模式，依 § Worktree Isolation 第 4 點比 `CT_HOME`）
- C-1：工單在 `$CT_HOME/_ct-workorders/` 下 → PASS
- C-3：`affects_files` 的 6 支 spec 都存在；`e2e/fixtures/acceptance-shots.ts` 是新檔，上層 `e2e/fixtures/` 存在 → present
- C-2：工單沒有 `branch` 欄位，不適用
- `CT_HOME` = `D:\ForgejoGit\@Gower_Labs\BMad-Guide\better-agent-terminal\better-agent-terminal`；`CT_WORKTREE_BRANCH` = `ct/T1128`；`BAT_WORKSPACE_ID` = `cc0afc4a-57e9-4f41-b2ed-a2d8bac9e36b`（只是證據）；`BAT_REMOTE_TOKEN`：已設定

### SHA

- **branch**：`ct/T1128`
- **base_sha**：`fd39a0897664d2b5317b382f028db35b732595f4`
- **validated_sha**：`440de1c23e742e3b9be60c7a29eee34a81a0ca0b`
- **head_sha**：`440de1c23e742e3b9be60c7a29eee34a81a0ca0b`（= validated_sha；先 commit 產品變更、再跑驗證）

### 結果摘要

新增 `e2e/fixtures/acceptance-shots.ts`，6 支安裝版驗收 spec 改成每次執行把截圖與證據寫進 `%TEMP%/bat-<id>-shots/<版號>-<YYYYMMDD-HHMMSS>/`。重跑不再覆寫上一次的結果，根目錄的舊檔不動。

### fixture 介面

- `acceptanceShotsDir(id: string): string` → `path.join(os.tmpdir(), 'bat-<id>-shots', '<版號>-<YYYYMMDD-HHMMSS>')`。同一個 process 裡第一次以某個 `id` 呼叫時會 `mkdirSync(..., { recursive: true })`，並 `console.log` 一行 `[acceptance-shots] <id>: screenshots and evidence → <完整路徑>`。
- 版號：`expectedInstalledVersion().version`（`BAT_E2E_EXPECT_VERSION` → 安裝版 `resources/package.json`）。取不到，或呼叫時丟出例外，都用 `unknown`。`[^A-Za-z0-9._-]` 換成 `_`，開頭的 `.` 拿掉（`safeVersionSegment`）。`installed-version.ts` 沒有改。
- 另外匯出 `localStamp(date?)`、`safeVersionSegment(v)`、`acceptanceRunSegment()`、常數 `SHOTS_STAMP_ENV = 'BAT_E2E_SHOTS_STAMP'`。
- **同一次執行同一目錄的作法：module 層算一次，再經 `process.env` 帶給 worker（兩者合用）。** fixture 第一次被載入時，`BAT_E2E_SHOTS_STAMP` 如果沒設，就寫入當下的本機時間；已經有值就沿用。
  - 理由：playwright 在 runner 行程載入 spec 來收集測試，之後才以那份環境啟動 worker。`workers: 1` 時，只要有 test 失敗，playwright 會換一個新的 worker 行程，只靠 module 層的話新 worker 會算出另一個時間；經 env 傳下去就不會分裂。
  - 實測：暫存 probe（放在 gitignore 的 `test-results/` 下，跑完已刪）讓第一個 test 故意失敗。兩個 test 在不同 pid（9560 / 25880）拿到同一個目錄 `…\bat-t1128probe-shots\unknown-20261213-122037`。
  - 使用者要刻意寫進指定的子目錄時，可以自己設這個變數（已寫在 fixture 檔頭）。
- spec 一律以 `const shotsDir = () => acceptanceShotsDir('<id>')` 在用到時才取（t1105 / t1116 的 `RESULTS_FILE` 改成 `resultsFile()`）。這樣 import 時不建任何目錄，`playwright test --list` 不會留下空目錄（實測 list 前後子目錄數都是 13）。

### 修改的檔案

- `e2e/fixtures/acceptance-shots.ts`（新增）
- `e2e/t1105` / `t1115` / `t1116` / `t1121` / `t1124`：
  - `SHOTS` / `SHOTS_DIR` 的宣告改成 `shotsDir()`，所有引用（`mkdirSync`、`path.join`）跟著改；
  - 檔頭註解的 `%TEMP%/bat-<id>-shots/` 改成 `%TEMP%/bat-<id>-shots/<version>-<YYYYMMDD-HHMMSS>/`；
  - `t1116` / `t1105` 的 `results.json`、`t1121` 的 `t1121-dialogs.json`、`t1124` 的 `t1124-dialogs.json` 跟著進子目錄；
  - `t1124` 的 `os` import 不再用到，已移除。
- `e2e/t1104`：它沒有寫死的 `bat-t1104-shots` 目錄。原本截圖寫進 playwright 的 `test.info().outputPath()`（`e2e-results/`，每次執行開頭會被清掉），JSON 寫進 `outputPath`，`$T1104_RESULTS_DIR` 有設時也寫一份。
  - 為了符合「6 支共用 fixture、每次執行的證據保留」：5 張截圖改寫到 `shotsDir()`；`writeResults` 多寫一份到 `shotsDir()`（`try` 包住，只是證據），`outputPath` 與 `T1104_RESULTS_DIR` 照舊。
  - 這是 Worker 自己的判斷，沒有問塔台（改動 6 行、要退回也很小）。塔台若要 t1104 不動，revert 該檔即可。
- 6 支 spec 都沒有清空或刪除截圖目錄的程式（`rmSync` 只用在 `mkdtemp` 的暫存目錄），不需要改。

### 驗證

- `npx playwright test --list`（6 支）：`Total: 9 tests in 6 files`，6 支都列出 → PASS
- `t1124` × 2（安裝版 `BAT_E2E_EXECUTABLE=C:/Program Files/BetterAgentTerminal/BetterAgentTerminal.exe`，`0.8.3-pre.6`，隔離實例）：兩次都 `1 passed`（V0 / L0 / L1 / L2 PASS）
  - 第 1 次：`<使用者資料夾>\AppData\Local\Temp\bat-t1124-shots\0.8.3-pre.6-20261213-122106\t1124-dialogs.json`
  - 第 2 次：`<使用者資料夾>\AppData\Local\Temp\bat-t1124-shots\0.8.3-pre.6-20261213-122114\t1124-dialogs.json`
  - 兩個子目錄不同，第 2 次跑完後第 1 次的檔案仍在。目錄名稱的版號是 `0.8.3-pre.6`。根目錄 12/11 的舊 `t1124-dialogs.json`、`t1116-pre4/`、`t1121-pre4/` 未動。
- `t1121` × 1（安裝版）：`1 passed`（E0 / E1 / E1-dialog-shot / E3 / E4 / E2-save-en / E2 / E2-quit / E2-remote 都 PASS）
  - `<使用者資料夾>\AppData\Local\Temp\bat-t1121-shots\0.8.3-pre.6-20261213-122123\`：`e1-executable-confirm-dialog-zh-TW.png`、`t1121-dialogs.json`
- 沒有改產品程式：`git diff --stat fd39a089 HEAD` 只有 `e2e/` 7 個檔。spec 的 diff 只有目錄取法、import 與註解，案例邏輯與斷言沒有變。
- 沒有殘留程序：執行前的 BAT pid（18600 / 19016 / 19024 / 19040 / 19180，使用者自己的）執行後相同、沒有新增；`%APPDATA%` 沒有 `BetterAgentTerminal-runtime-e2e*` 殘留。
- typecheck：`tsconfig.json` / `tsconfig.node.json` 都不涵蓋 `e2e/`，沒有對應的 typecheck 可跑；playwright 轉譯與執行都正常。

### 環境與相依

- worktree 沒有 `node_modules`，專案文件沒有寫 worktree 的安裝方式。驗證時建了一個 junction `node_modules` → `$CT_HOME\node_modules`（gitignore 擋住），跑完以 `rmdir` 只移除連結本身。主 checkout 的 `node_modules` 完好。

### Commit

- 產品：`440de1c2` `test(e2e): acceptance specs keep screenshots in a per-run sub-directory (T1128)`（`ct/T1128`）
- 工單：本次回報的 commit（主 checkout，`--only` 本檔）
- 截圖沒有 commit。沒有 push，也沒有觸發 workflow。

### 遭遇問題

- 無

### 後續建議

- 無

### 互動紀錄

- [12:18] 判斷：t1104 沒有 `SHOTS` 常數。依工單「6 支共用 fixture」的目的，把它的截圖與 JSON 也接到 `shotsDir()`，不問塔台（理由見〈修改的檔案〉）。

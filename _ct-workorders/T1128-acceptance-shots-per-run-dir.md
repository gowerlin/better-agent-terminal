---
schema_version: 1
schema_kind: workorder
id: T1128
title: "驗收 spec 截圖目錄改成每次執行一個子目錄（版號＋時間），6 個 spec 共用 fixture"
type: implementation
status: PENDING
repo: better-agent-terminal
priority: P4
sizing: S
isolation: worktree
created_at: "2026-12-13T12:16:07+08:00"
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

（Worker 填寫）

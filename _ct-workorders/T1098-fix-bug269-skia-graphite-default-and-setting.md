---
schema_version: 1
schema_kind: workorder
id: T1098
title: "修 BUG-269：macOS 預設不再停用 Skia Graphite，保留 `BAT_SKIA_GRAPHITE=0` 反向逃生口，並在設定頁加開關（重開 BAT 生效）"
type: bugfix
status: DONE
repo: better-agent-terminal
priority: P1
sizing: M
isolation: worktree
created_at: "2026-12-10T20:10:48+08:00"
started_at: "2026-12-10T20:14:31+08:00"
updated_at: "2026-12-10T20:23:19+08:00"
completed_at: "2026-12-10T20:23:19+08:00"
session_ids:
  - "511f3b80-2855-4bae-8ce0-77d48c8cc119"
depends_on: []
related:
  - "BUG-269；issue #39（回報者同機開 / 關對照）；T1093 回報區〈issue #39〉5（處置建議、要改的檔、風險與緩解）——動工前先讀；U-180：C（D821）：改預設＋設定頁開關都做"
  - "CLAUDE.md「Logging」節 T0669（BUG-164）：macOS 預設 `--disable-skia-graphite`（`decideSkiaGraphite`），🔴 不得改成第二個 `disable-features`；「單一 userData 目錄（BUG-119）」：🔴 `app-paths-bootstrap` 必須是 `main.ts` 第一個 import 且只 import 白名單模組，任何模組不得在 import 期呼叫 `app.getPath('userData')`；`electron/gpu-status-log.ts`、`electron/__tests__/skia-graphite-switch.test.ts`、`electron/__tests__/app-paths-bootstrap-order.test.ts`"
affects_files:
  - electron/gpu-status-log.ts
  - electron/main.ts
  - electron/app-paths-bootstrap.ts
  - electron/__tests__/
  - src/types/
  - src/stores/settings-store.ts
  - src/components/
  - src/locales/
  - docs/agent-guide/logging.md
  - CLAUDE.md
  - _ct-workorders/T1098-fix-bug269-skia-graphite-default-and-setting.md
renew_count: 0
worker_question_timeout: 30
interaction:
  mode_hint: yolo
  interactive: false
  intervention_type: context-dependent
memory_overrides:
  - "🔴 決定順序（只有 macOS；Windows / Linux 永不加 switch，行為與日誌不變）：① 環境變數 `BAT_SKIA_GRAPHITE`：`0` → 停用、`1` → 不停用（env 優先，方便除錯）；② 設定值（預設 = 不停用）；③ 讀不到設定 → 不停用。停用時仍只 `app.commandLine.appendSwitch('disable-skia-graphite')`，🔴 不得改成第二個 `disable-features`。`[gpu] skia graphite: …` 日誌寫明來源（env / setting / default）。"
  - "🔴 設定開關：Settings 的進階（或外觀 / GPU 相關處）加「停用 Skia Graphite（macOS，重開 BAT 生效）」，只在 macOS 顯示，預設關；說明文字寫明何時要開（GPU 程序當機時）。switch 必須在 app ready 之前 append，所以啟動時要**同步**讀到這個值——🔴 不得違反 BUG-119 規則（`app-paths-bootstrap` import 白名單、不在 import 期取 userData）：做法自選並在回報區說明理由（例：在 `app-paths-bootstrap` 設好 userData 之後、以白名單內允許的方式同步讀 `settings.json` 的單一鍵；或 Settings 存檔時另寫一個只含這個鍵的小檔）。若找不到合規做法，停下以 Questions For Tower 問塔台，不要放寬白名單測試。`settings.json` 由 renderer 整份 `save()`（Detached workspace 節），新鍵要走既有 settings 型別與預設值。"
  - "🔴 測試：`skia-graphite-switch.test.ts` 改成新行為（darwin 預設不停用、env `0` / `1`、設定開 / 關、env 優先、讀不到設定、win32 / linux 永不加），既有 `main.ts` source guard 與「只有一個 `disable-features`」guard 維持；`app-paths-bootstrap-order.test.ts` 照過不放寬（若加檔進白名單須有充分理由並問塔台）。"
  - "🔴 文件：`logging.md` 的 `[gpu]` 判讀與 T0669 段、CLAUDE.md「Logging」節 T0669 那句改成新預設、env、設定開關（保留「不得改成第二個 `disable-features`」）；`main.ts` 的 T0669 註解同步。BUG-164 的背景保留為歷史。"
  - "🔴 改 `electron/**` → `npm run typecheck:electron` = 0；改 `src/**` → `npm run typecheck` = 0；`npm run test:unit` 全過（記數量）；`npx vite build` exit 0；worktree 內先 `npm ci`。沒有 macOS 實機：回報區列出給回報者的驗收步驟（`[gpu]` 行、`gpu_compositing=enabled`、GPU 程序閒置 CPU、開關切換後重開的結果）。"
  - "🔴 撞檔：同時派出的 T1099（PR #36）也改 `electron/main.ts`（選單）；T1088 / T1097 改 locales 與 CLAUDE.md 其他節。只改必要行，回報區列出可能衝突的檔。"
  - "🔴 yolo：問題依 ct-exec § Questions For Tower 問塔台。commit 到 `ct/T1098`，不 push、不合併。"
---

# T1098 — 修 BUG-269：Skia Graphite 改預設＋設定頁開關

## 背景

T0669（BUG-164）為避開 Electron 41 的 Graphite CHECK 當機，macOS 預設加 `--disable-skia-graphite`。issue #39 回報者在 Electron 45（Chromium 156）同機對照：預設時 GPU 合成整個退回軟體繪圖、GPU 程序閒置 76～100% CPU；`BAT_SKIA_GRAPHITE=1` 時 GPU 合成正常、平均約 7.5%，約 7 小時內沒有 GPU 崩潰。使用者決定（U-180：C）：改預設，且設定頁也加開關。

## 任務

1. `decideSkiaGraphite` 依 `memory_overrides` 第 1 點的順序決定；日誌寫明來源。
2. 設定頁開關（macOS 才顯示、預設關、重開生效），啟動時合規地同步讀到（第 2 點）。
3. 測試、文件（第 3、4 點）。

## 驗收

- typecheck 0 / 0；`npm run test:unit` 全過（記數量）；`npx vite build` exit 0。
- 回報區：讀設定的做法與理由、給回報者的 macOS 驗收步驟、可能衝突的檔。

---

## 回報區

### 完成狀態

- **狀態**：DONE（Worker 範圍的驗收全數通過；macOS 實機驗收交回報者，見下）
- **完成時間**：2026-12-10T20:23:19+08:00
- **session_id**：511f3b80-2855-4bae-8ce0-77d48c8cc119

### 落點檢查

- **結果**：PASS
- C-0：`repo` = `better-agent-terminal`，`basename "$CT_HOME"` = `better-agent-terminal` → PASS
- C-1：工單位於 `$CT_HOME/_ct-workorders/` → PASS
- C-3：`affects_files` 抽查的檔案在 worktree 內都存在 → PASS
- C-2：工單沒有 `branch` 欄位 → 不適用
- `CT_HOME` = `D:\ForgejoGit\@Gower_Labs\BMad-Guide\better-agent-terminal\better-agent-terminal`；`CT_WORKTREE_BRANCH` = `ct/T1098`；`BAT_WORKSPACE_ID` = `cc0afc4a-57e9-4f41-b2ed-a2d8bac9e36b`（僅記錄）
- 模式：`CT_MODE=yolo`、`CT_INTERACTIVE=0`

### worktree SHA

- **branch**：`ct/T1098`
- **base_sha**：`57ffc0b68a2c543db0de53bfd4d47c967d195984`
- **validated_sha**：`f23a9a3277a889261174ff4206f048db50537658`
- **head_sha**：`f23a9a3277a889261174ff4206f048db50537658`
- 說明：第一輪閘門是在 base 加上未提交變更上跑的（全過）；commit 後在 `f23a9a32` 上整套重跑一次（worktree 乾淨、前後 SHA 相同），所以 `validated_sha` = `head_sha`。

### 結果摘要

1. **決定順序**（`decideSkiaGraphite`，`electron/gpu-status-log.ts`）：只有 darwin 才判斷。① env `BAT_SKIA_GRAPHITE`：`0` → 停用、`1` → 不停用（trim 後比對；其他值當作沒設）；② 設定 `disableSkiaGraphite`（只有布林 `true` / `false` 算數）；③ 沒設、讀不到、讀取函式丟例外 → 不停用。env 已決定時不讀設定；Windows / Linux 回 `not-darwin`，不讀設定、不加 switch，日誌與 T0669 相同（`[gpu] skia graphite: not disabled (platform=<p>)`）。
2. **停用時仍只** `app.commandLine.appendSwitch('disable-skia-graphite')`；`disable-features` 仍只有一個（ServiceWorker），source guard 照舊。
3. **日誌寫明來源**：`[gpu] skia graphite: disabled (source=env, BAT_SKIA_GRAPHITE=0, --disable-skia-graphite)` / `not disabled (source=env, BAT_SKIA_GRAPHITE=1)` / `disabled (source=setting, disableSkiaGraphite=true, --disable-skia-graphite)` / `not disabled (source=setting, disableSkiaGraphite=false)` / `not disabled (source=default; Settings or BAT_SKIA_GRAPHITE=0 disables it)`。
4. **設定頁開關**：Settings → 進階，「Skia Graphite（macOS）」區塊、勾選框「停用 Skia Graphite（macOS，重開 BAT 生效）」，預設不勾；說明寫明「只有在 GPU 程序反覆當機（`[CRASH] child-process-gone type=GPU`、終端空白或閃爍）時才開啟」，以及 env 優先。只在 `platform === 'darwin'` 且**本機視窗**（`targetOS` 為空）顯示：遠端 profile 視窗的 `settings:save` 寫的是遠端主機的 `settings.json`，本機 main.ts 讀不到，顯示了也沒作用，所以不顯示。三種語系都有字串。新鍵走既有 `AppSettings`（`disableSkiaGraphite?: boolean`，沒有 = 關）與 `settingsStore.setDisableSkiaGraphite`（整份 `save()`，同其他鍵）。
5. 測試、文件（`logging.md`、CLAUDE.md「Logging」節、`main.ts` 註解）都已改成新行為，BUG-164 背景保留為歷史。

### 讀設定的做法與理由

- 做法：**main.ts 本體**（所有 import 之後）呼叫 `decideSkiaGraphite(process.platform, process.env, () => readSkiaGraphiteSetting(resolvedUserData))`。`readSkiaGraphiteSetting`（`electron/gpu-status-log.ts`）以 `fs.readFileSync` 同步讀 `<userData>/settings.json`、只取 `disableSkiaGraphite` 一個鍵，任何錯誤回 `undefined`。
- 理由：
  - switch 要在 app ready 前加 → 同步讀。main.ts 本體在 rollup 打包後排在所有 import 模組本體之後，此時 `app-paths-bootstrap` 已 `setPath('userData')`；使用它 export 的 `resolvedUserData`，**不呼叫** `app.getPath('userData')`，也不是任何模組的 import 期。
  - `app-paths-bootstrap.ts` **沒有改**，import 白名單不變，`app-paths-bootstrap-order.test.ts` 照過（不放寬）。
  - `gpu-status-log.ts` 新增 `fs` / `path` import 只在函式內使用，模組載入時不做任何事；它只被 `main.ts` import。
  - 同樣做法已有先例：`app-paths-bootstrap` 內 `logger.readSettings(resolvedUserData)` 也是同步讀同一個 `settings.json`。
  - 沒選「另寫一個只含這個鍵的小檔」：要在 `settings:save` 多一條寫入路徑，且遠端 / detached 視窗的寫入情況要另外處理；直接讀 `settings.json` 與既有 logger 讀法一致、改動最少。
- 生效時機：只在啟動時讀一次（重開 BAT 生效，與畫面文字一致）。

### 變更檔案（`ct/T1098`，commit `f23a9a32`）

- `electron/gpu-status-log.ts`：`decideSkiaGraphite`（新參數 `readSetting`、`source` 取代 `reason`）、`readSkiaGraphiteSetting`、`SKIA_GRAPHITE_SETTING`、`formatSkiaGraphiteDecision`、檔頭註解
- `electron/main.ts`：import 加 `readSkiaGraphiteSetting`；T0669 註解與決定呼叫（共 2 處，其他不動）
- `electron/__tests__/skia-graphite-switch.test.ts`：改成新行為（darwin 預設不停用、env `0` / `1`、其他 env 值忽略、設定開 / 關、env 優先且不讀設定、讀取丟例外、win32 / linux 永不加且不讀設定、日誌字串、`readSkiaGraphiteSetting` 解析與真實檔案、main.ts source guard 更新呼叫字串、`resolvedUserData` 來自 bootstrap；「只有一個 `disable-features`」與 GPU crash 廣播 guard 維持）
- `src/components/__tests__/settings-skia-graphite.test.tsx`（新）：本機 macOS 顯示且預設不勾、win32 / linux 不顯示、macOS 上的遠端視窗不顯示、勾選 / 取消存檔、三語系字串
- `src/types/index.ts`、`src/stores/settings-store.ts`、`src/components/SettingsPanel.tsx`、`src/locales/{en,zh-TW,zh-CN}.json`
- `docs/agent-guide/logging.md`、`CLAUDE.md`（「Logging」節 `[gpu]` 那一行）

### 驗證

| 閘門 | 結果 |
|---|---|
| `npm ci`（worktree） | exit 0 |
| `npm run typecheck` | exit 0（0 錯誤） |
| `npm run typecheck:electron` | exit 0（0 錯誤） |
| `npx vite build` | exit 0 |
| `npm run test:unit`（第一輪，未提交變更） | 615 files passed / 2 skipped；11004 tests passed / 44 skipped，exit 0 |
| `npm run test:unit`（重跑於 `f23a9a32`） | 11003 passed / 1 failed / 44 skipped：失敗的是 `electron/remote/__tests__/headless-terminal.test.ts` 「create-agent-command → PTY runs the agent command …」`Test timed out in 5000ms`，與本單無關（沒有碰 headless / PTY 程式），第一輪同一檔通過；在同一 SHA 單獨重跑該檔兩次皆 5/5 通過 → 判為偶發逾時 |

- 沒有 macOS 實機：Worker 端只驗證了決定邏輯與 UI，macOS 上的實際繪圖行為交給回報者驗收（下節）。

### 給回報者的 macOS 驗收步驟（issue #39）

1. 安裝含本修正的版本，**不設** env，從 Dock / Finder 開啟 BAT。
   - 日誌（`~/Library/Application Support/BetterAgentTerminal/Logs/debug-<stamp>.log`）有 `[gpu] skia graphite: not disabled (source=default; Settings or BAT_SKIA_GRAPHITE=0 disables it)`。
   - `[gpu] feature status` 有 `gpu_compositing=enabled`（不是 `disabled_software`），`skia_graphite=enabled_on`。
   - 活動監視器中 `BetterAgentTerminal Helper (GPU)` 閒置時 CPU 回到個位數（對照 issue #39 的約 7.5%）。
2. Settings → 進階，確認看得到「停用 Skia Graphite（macOS，重開 BAT 生效）」且預設未勾；勾選後結束 BAT 再開：
   - 日誌 `[gpu] skia graphite: disabled (source=setting, disableSkiaGraphite=true, --disable-skia-graphite)`，`skia_graphite=` 不再是 `enabled_on`。
3. 取消勾選、重開 → `not disabled (source=setting, disableSkiaGraphite=false)`，GPU 合成恢復 `enabled`。
4. env 優先：保持勾選，在終端機執行 `BAT_SKIA_GRAPHITE=1 /Applications/BetterAgentTerminal.app/Contents/MacOS/BetterAgentTerminal` → `not disabled (source=env, BAT_SKIA_GRAPHITE=1)`；改 `BAT_SKIA_GRAPHITE=0` → `disabled (source=env, BAT_SKIA_GRAPHITE=0, --disable-skia-graphite)`。
5. 長時間觀察：預設（不停用）下若出現 `[CRASH] child-process-gone type=GPU` / `[gpu] crash #N`，記錄頻率並改用設定開關停用。

### 可能衝突的檔

- `electron/main.ts`：只改 import 那一行（`./gpu-status-log`）與 Skia 那段（約 196–203 行）；T1099（PR #36，選單）也改此檔，位置不同，預期不會文字衝突。
- `src/locales/{en,zh-TW,zh-CN}.json`：在 `settings.headlessLoginShellPathHint` 之後插入 3 個鍵；T1088 / T1097 若也在同一位置附近加鍵，可能有相鄰行衝突。
- `CLAUDE.md`：只改「Logging」節 `[gpu]` 那一行；T1088 / T1097 改其他節。
- `src/types/index.ts`、`src/stores/settings-store.ts`、`src/components/SettingsPanel.tsx`：在 `linuxFontHintDismissed` / `setLinuxFontHintDismissed` 前、`debugLogging` 區塊前插入；若他單也在同處加設定可能相鄰衝突。

### 遭遇問題

- 第二輪全套測試有一個無關的偶發逾時（見〈驗證〉），單獨重跑通過。

### 後續建議

- `docs/log-self-check.md`（不在本單 `affects_files`）第 103–104 行仍寫「macOS 預設是 `disabled (darwin default, …)`」與 `BAT_SKIA_GRAPHITE=1` 舊說法，183–196 行的示範報告也引用舊日誌字串與舊建議；建議另開小單（或補充本單 `affects_files`）同步成新的 `source=…` 字串與 `BAT_SKIA_GRAPHITE=0` / 設定開關。
- `release-note.md` 2382 行是舊版本的歷史說明，不需改；本次發版的更版重點應寫「macOS 預設不再停用 Skia Graphite；GPU 程序反覆當機時可在設定頁停用」。

### 互動紀錄

- [20:14] 開工；`CT_MODE=yolo`，沒有需要問塔台的問題。
- [20:22] 第二輪全套測試一個無關逾時 → 單獨重跑該檔兩次通過，記為偶發。
- 三個塔台補充檢查節點（驗證前、product commit 前、填回報前）都沒有新的 `## 塔台補充（…）` 段落。

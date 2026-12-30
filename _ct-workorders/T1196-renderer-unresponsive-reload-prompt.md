---
schema_version: 1
schema_kind: workorder
id: T1196
title: "renderer 沒回應時記錄 `unresponsive`／`responsive`，持續一段時間後由主行程提示「重新載入視窗（終端保留）／繼續等待」；查 GPU `exitCode=34` 與離開時 flush 逾時造成 Worker 分頁沒還原（BUG-289）"
type: implementation
status: DONE
created_at: "2026-12-30T20:12:22+08:00"
started_at: "2026-12-30T20:14:58+08:00"
updated_at: "2026-12-30T20:35:36+08:00"
completed_at: "2026-12-30T20:35:36+08:00"
session_ids:
  - "dd97f018-ac19-4e46-8467-2ff185abf0a2"
repo: better-agent-terminal
priority: P2
sizing: M
isolation: worktree
depends_on: []
related:
  - "BUG-289；BMad-Guide ADVISORY `_ct-workorders/_handover-2026-12-30-bat-renderer-hang-after-oom-advisory.md`、調查報告 BMad-Guide T0744 `_ct-workorders/research/T0744-bat-restart-2026-12-30-1950.md`（BMad-Guide repo，D1524）；U-290：A（D1125）"
  - "T1100 / BUG-273（停頓診斷日誌 `[main-stall]` / `[renderer-longtask]`）；T0533 / BUG-136、T1098 / BUG-269（GPU 日誌與 skia-graphite，🔴 不改）；T0504（關窗前 flush，`electron/renderer-flush.ts`）；T1006 / BUG-244、T1182 / T1185（View→Reload 與 reload hold、Recovery）；BUG-275 / T1119（主行程對話框語言）"
affects_files:
  - electron/main.ts
  - electron/renderer-unresponsive.ts
  - electron/renderer-flush.ts
  - "electron/__tests__/** （只限本單新增或更新的測試）"
  - "e2e/t1196-*.spec.ts"
  - docs/agent-guide/renderer-unresponsive.md
  - docs/agent-guide/README.md
  - docs/agent-guide/logging.md
  - CLAUDE.md
  - _ct-workorders/BUG-289-renderer-hang-after-commit-memory-exhaustion.md
  - _ct-workorders/T1196-renderer-unresponsive-reload-prompt.md
renew_count: 0
worker_question_timeout: 30
interaction:
  mode_hint: yolo
  interactive: false
  intervention_type: context-dependent
memory_overrides:
  - "🔴 記錄：每個 BAT 視窗（主視窗、detached、remote profile 視窗）的 `webContents`／`BrowserWindow` `unresponsive` 與 `responsive` 事件各記一行（例 `[renderer-unresponsive] start window=<種類>#<id>`／`end … durationMs=<n>`），持續時間只用單調時鐘（`performance.now()`，比照 T1100）；另記離開對話框開啟時那個視窗是否在沒回應狀態。🔴 只記錄種類、id、毫秒，不記頁面內容、標題、路徑。`render-process-gone` 既有日誌不改。"
  - "🔴 提示：同一視窗連續沒回應達門檻（常數集中在新模組，建議 20 s；Worker 依 Electron 事件實際的觸發時機決定並在回報區說明）→ 主行程對該視窗顯示一次對話框：「畫面沒有回應」＋「重新載入視窗（終端保留）」／「繼續等待」；選繼續等待後，同一次沒回應期間不再跳；`responsive` 到達時若對話框還開著，關掉或讓它失效（Worker 依 Electron 能力決定，回報說明）。文字語言一律經 `readUiLanguageSync()` → `resolveUiLanguage`（BUG-275 / T1119 規則，主行程沒有 i18next）。🔴 判斷邏輯寫成純函式（狀態機：start / end / 門檻 / 已提示 / 已選等待），主行程只接線，以單元測試覆蓋。"
  - "🔴 重新載入必須保留終端：走 View→Reload 的同一條路（`webContents.reload()` 與 T1006 / T1182 / T1185 的 reload hold、Recovery 規則），不結束 Terminal Server、不殺 PTY、不改 recovery 行為。沒回應的 renderer 一般 `reload()` 可能不生效：Worker 查 Electron 45 文件與行為（例 `webContents.forcefullyCrashRenderer()` 後再 `reload()`），採用能讓卡住的 renderer 真的重載的做法，並確認重載後分頁重新接回既有 PTY（`created: false`，replay）。"
  - "🔴 查證（寫進回報區與 docs，不一定要改程式）：① GPU `child-process-gone` `exitCode=34` 在 Chromium 的意思（附出處）；② 為什麼 renderer 卡住時 `close requested (windows=1)` 沒有執行、`flushed 1 renderer(s) (1 timed out / gone)`，以及 renderer 卡住期間 helper 派出的 Worker 分頁（renderer 沒收到）重開後沒被還原的原因。修法小而安全（不改 detached / quit 對話框規則、T0504 flush 順序）才在本單做，否則只寫成後續建議。"
  - "🔴 不改：GPU 旗標與 `decideSkiaGraphite`（T1098）、`[gpu]` 日誌（T0533）、`[main-stall]` / `[renderer-longtask]`（T1100）、quit 對話框與「一併停止 Terminal Server」選項的行為、helper 派工（renderer 沒回應時派工照舊建立）。所有平台都加記錄與提示（不限 Windows）。"
  - "🔴 驗收：單元測試（狀態機、門檻、已提示、選等待、responsive 收尾、語言、接線 source guard）。另寫 e2e `e2e/t1196-renderer-unresponsive.spec.ts`：以測試掛勾讓 renderer 忙迴圈卡住（例 `webContents.executeJavaScript` 執行長時間迴圈），確認日誌出現 `start`、提示被觸發（對話框可用測試替身或掛勾觀察）、選「重新載入」後 renderer 恢復且分頁仍接著原本的 PTY；e2e 若在本機無法穩定跑，在回報區說明並保留 spec 供之後跑。不需要真的把系統記憶體用光。"
  - "🔴 文件：新增 `docs/agent-guide/renderer-unresponsive.md`（規則、常數、日誌格式、重新載入路徑、`exitCode=34` 查證、已知限制、驗證），在 `docs/agent-guide/README.md` 索引與 `logging.md` 各補一行。使用者說明（畫面卡住先等提示或用 View → Reload；離開時不要勾停止 Terminal Server，重開選「保留」）寫在 docs 的使用者段，發版時塔台寫進更版重點。CLAUDE.md 目前 99,999 字元（上限 100,000）：在「Logging」節加一點（3 行內：用途、🔴 不變式、唯一實作、連到 docs），同節精簡等量文字，改完 ≤ 100,000（回報區寫字元數）；平行的 T1195 也會改 CLAUDE.md 別節，合併時處理。"
  - "🔴 驗證：`npm run typecheck` = 0、`npm run typecheck:electron` = 0、`npm run test:unit`（全套；負載逾時的已知檔可單跑重驗並註明）、`npx vite build`。BUG-289 單：在〈處理紀錄〉補一行修正內容與 commit，狀態改 FIXED（等發版後驗收）。"
  - "🔴 公開 repo（D176）：程式、測試、回報區、commit 不寫家目錄路徑、客戶名、key。Git：只 commit `affects_files` 列的檔，在 `ct/T1196` 分支 commit，不合併、不 push、不發版。"
---

# T1196 — renderer 沒回應時記錄並提示重新載入

## 元資料

- **工單編號**：T1196
- **類型**：implementation
- **狀態**：DONE
- **優先級**：P2
- **對應**：BUG-289（BMad-Guide ADVISORY，U-290：A，D1125）
- **建立時間**：2026-12-30 20:12 (UTC+8)

## 背景

2026-12-30 19:46～19:47 另一個行程用光系統認可記憶體。BAT GPU 程序當掉 3 次（`exitCode=34`）改軟體繪圖，renderer 同一秒停止；記憶體恢復 2 分 40 秒後畫面仍沒回應（打不了字、不能切分頁），主行程、RemoteServer、Terminal Server 正常。使用者只能結束整個 BAT 並勾了停止 Terminal Server，4 個 Claude session 被結束、1 個 Worker 分頁沒被還原。BAT 目前沒有記錄 renderer 沒回應，也沒有「只重新載入視窗」的出口。詳見 BUG-289。

## 任務

1. 依 memory_overrides 實作記錄、提示、重新載入。
2. 查證 `exitCode=34`、離開時 flush 逾時與 Worker 分頁沒還原的原因。
3. 單元測試＋e2e。
4. 文件。
5. 驗證；BUG-289 改 FIXED。

## 驗收條件

- [x] 沒回應 / 恢復各記一行（單調時鐘毫秒），不記內容
- [x] 沒回應達門檻時主行程提示一次，「重新載入視窗」後卡住的 renderer 真的重載、分頁接回原本的 PTY；「繼續等待」後同一次不再跳
- [x] GPU、quit、派工、recovery 既有行為不變
- [x] `exitCode=34` 與 flush 逾時、Worker 分頁沒還原的查證寫進回報區與 docs
- [x] typecheck 0 / 0、`test:unit` 全套、vite build 通過；CLAUDE.md ≤ 100,000 字元
- [x] `git diff --stat` 只有 `affects_files` 的檔
- [x] 回報區列：門檻與理由、重新載入做法、e2e 結果、查證結論、後續建議、D176 檢查

---

## 回報區

### 完成狀態

- **狀態**：DONE（驗收條件全部達成；e2e 本機 Windows 通過，見〈驗證〉）
- **session_id**：dd97f018-ac19-4e46-8467-2ff185abf0a2
- **branch**：`ct/T1196`
- **base_sha**：`ad8408a61d36420fe9f8c048ae862b6574b99131`
- **validated_sha**：`ff2e4b7f0d635c37293aab9e6ba9d2bdf886c06a`（驗證跑在尚未 commit 的工作樹上；最後一次驗證之後沒有再改任何產品檔，commit 內容就是驗證過的內容，commit 後 `git status --porcelain` 為空）
- **head_sha**：`ff2e4b7f0d635c37293aab9e6ba9d2bdf886c06a`

### 落點檢查

- PASS。C-0：`repo` = `better-agent-terminal`，`basename "$CT_HOME"` = `better-agent-terminal`。C-1：工單在 `$CT_HOME/_ct-workorders/` 之下。C-3：`electron/main.ts` 存在（PASS，C-0 已通過僅供參考）。C-2：工單沒有 `branch` 欄位。
- `CT_HOME` 已設定（worktree 隔離），`CT_WORKTREE_BRANCH` = `ct/T1196`；`BAT_WORKSPACE_ID` 已設定（只記存在）；`CT_MODE` = `yolo`、`CT_INTERACTIVE` = `0`；`CT_RUN_MODE` 未設定。
- 相依：worktree 沒有 `node_modules`，依 CLAUDE.md 跑 `npm ci`（exit 0）；Electron binary 由 vitest globalSetup（T0898）第一次下載。

### 產出摘要

| 檔案 | 內容 |
|---|---|
| `electron/renderer-unresponsive.ts`（新） | 純邏輯，不 import electron：`RendererHangTracker`（start / end / 門檻 / 已提示 / 選擇）、`createRendererUnresponsiveWatch`（計時、提示、`signal` 關閉、重載、離開對話框紀錄）、`rendererUnresponsiveDialogStrings`（三語）、`forceReloadRenderer` |
| `electron/main.ts` | `app.on('browser-window-created')` 對每個視窗接 `unresponsive` / `responsive` / `render-process-gone` / `destroyed`；watch 的 deps（`performance.now()`、`dialog.showMessageBox(win, { signal })`、`readUiLanguageSync`、重載）；`before-quit` 顯示確認對話框前多一行紀錄。既有 `[CRASH]` 兩行、GPU、quit、派工、recovery 程式未改 |
| `electron/__tests__/renderer-unresponsive.test.ts`（新） | 22 項：狀態機、門檻、只提示一次、選等待、`responsive` 收尾、視窗關閉、失敗、離開對話框紀錄、語言（含對照 locale 的 Recovery 按鈕字）、`forceReloadRenderer`、main.ts 接線 source guard |
| `e2e/t1196-renderer-unresponsive.spec.ts`（新） | renderer 真的卡住 → 提示 → 重載 → 分頁接回同一個 PTY |
| `docs/agent-guide/renderer-unresponsive.md`（新） | 規則、門檻與出處、日誌格式、重新載入路徑、`exitCode=34` 與 flush / Worker 分頁查證、已知限制、驗證、使用者說明 |
| `docs/agent-guide/README.md`、`docs/agent-guide/logging.md` | 各補一行 |
| `CLAUDE.md` | 「Logging」節加一點；同節精簡：三行英文 console.log 規則併成一行、log 檔保留常數改指 `electron/logger.ts`、`--agent` 簡寫改「見 docs」（細節都已在 `logging.md`）。**99,993 字元**（改前 99,999） |
| `_ct-workorders/BUG-289-…md` | 〈處理紀錄〉補一行，狀態 FIXED（等發版後驗收） |

- 連帶修改：無。`electron/renderer-flush.ts` 在 affects_files 內但**沒有改**（flush 逾時是設計行為，見〈查證〉②）。

### 門檻與理由

- Chromium 桌面版 `kHungRendererDelay` = 15 s（`components/input/input_constants.h`，Android 5 s）：renderer 沒回應輸入事件 15 s 後才發 `unresponsive`。
- `RENDERER_UNRESPONSIVE_PROMPT_AFTER_MS` = **5 s**（從 `unresponsive` 起算）→ 使用者約在第一個沒反應的按鍵後 20 s 看到提示（工單建議值）；多等的 5 s 讓剛好在 15 s 附近自己恢復的情況不跳對話框。e2e 實測 `unresponsive` → 對話框 5,001～5,017 ms（4 次）。
- `responsive` 到達時以 `dialog.showMessageBox` 的 `signal`（Electron 45 有此選項）關掉還開著的對話框，回傳值不採用；選「繼續等待」/ 關閉 / Esc 後同一次不再跳，下一次沒回應重新計時。

### 重新載入做法

- `forcefullyCrashRenderer()` → 等該 webContents 的 `render-process-gone` → `reload()`（後備 3 s 計時器）；同一個 renderer 程序（`getOSProcessId()`）的其他視窗一起重載（`shared=<n>`）。
- 🔴 實測發現：Electron 文件（`forcefullyCrashRenderer` 說明與範例）寫「crash 後立刻 `reload()`」會在新程序重載，但 Electron 45.2.1 上**不會**：立刻 `reload()` 後 `isCrashed() === true`、`isLoading() === false`，頁面停在當掉狀態（第 3 次 e2e 記錄）。改成等 `render-process-gone` 後再 `reload()` 才在新程序載入（新 pid，`electronAPI` 可用）。
- 這就是 View→Reload 那條路：第一個視窗的 reload hold / Recovery 重新探測與提示（T1006 / T1182 / T1185）照舊，不結束 Terminal Server、不殺 PTY。e2e：Recovery 選「恢復 session」後 `pty:create SKIP (idempotent) id=<tab>`、registry 的 shell pid 不變、寫入 `echo` 後輸出回來。

### 驗證

| 項目 | 結果 |
|---|---|
| `npm run typecheck` | 0 錯誤 |
| `npm run typecheck:electron` | 0 錯誤 |
| `npm run test:unit`（全套） | exit 0：712 檔通過、2 skipped；12,439 項通過、44 skipped |
| `npx vite build` | exit 0 |
| `npx vitest run electron/__tests__/renderer-unresponsive.test.ts` | 22 / 22 |
| e2e `e2e/t1196-renderer-unresponsive.spec.ts` | 通過（10.2 s、10.9 s，Windows 本機；log 序列 `start` → `prompt afterMs=5003` → `choice=reload` → `reload shared=0` → `end … reason=gone prompted=yes choice=reload` → `reloaded webContents#1 via=gone`） |
| CLAUDE.md 字元數 | 99,993（≤ 100,000） |
| `git diff --stat`（base..head） | 只有 affects_files 列的檔 |

- **e2e 的一處替身**：Chromium 在 renderer 掛著除錯器（DevTools / CDP）時不發 `unresponsive`；Playwright 對每個頁面都接 CDP。實測：renderer 120 s 忙迴圈＋60 s 內 30 次 `sendInputEvent`（滑鼠與按鍵）都沒有觸發。所以 e2e 先確認 renderer 真的卡住（`executeJavaScript('1')` 3 s 內不回），再由主行程對該 webContents `emit('unresponsive')`；計時、對話框、強制重載、接回 PTY 都是真的。對話框用替身（只攔 T1196 對話框，其他對話框走原本的）。另外 Playwright 的 Page 在 renderer 當掉後不會接到新程序，重載後的檢查改由主行程 `executeJavaScript` 執行。
- **相關通過案例**：本工單沒有〈相關通過案例〉段落，不適用。

### 查證結論

1. **GPU `child-process-gone` `exitCode=34`**：Chromium `components/viz/service/gl/exit_code.h` 的 `RESULT_CODE_GPU_EXIT_ON_CONTEXT_LOST = 34`（與 `chrome/common/chrome_result_codes.h` 的 `CHROME_RESULT_CODE_GPU_EXIT_ON_CONTEXT_LOST` 同值）：GPU 程序的繪圖 context 遺失（裝置被移除、驅動 / 記憶體配置失敗）時自己結束以重建，不產生 crash report。BUG-289 當時系統認可記憶體用光，連續 3 次後 Chromium 改軟體繪圖。出處：<https://sources.debian.org/src/chromium/139.0.7258.127-2/components/viz/service/gl/exit_code.h>。不需改 GPU 旗標（T1098 不動）。
2. **`flushed 1 renderer(s) (1 timed out / gone)`**：離開時主行程送 `workspace:flush-save`、每個 renderer 最多等 `QUIT_FLUSH_TIMEOUT_MS` = 2 s（T0504）；卡住的 renderer 跑不到 handler，2 s 後算 timeout、照常離開，用最後一次成功的存檔。設計行為，未改。
3. **`close requested (windows=1)` 沒執行、Worker 分頁沒還原**：`--close-worker` 由主行程送 `terminal:close-requested`、helper 派工送 `terminal:created-externally`，兩者都要 renderer 處理（關分頁 / 把分頁加進 store 並存檔）。renderer 卡住 → 訊息留在佇列；結束 BAT 時 renderer 被結束、訊息消失；存檔裡沒有那個 Worker 分頁，重開只從存檔還原，所以沒有它；又勾了「結束 Terminal Server」，PTY 也被結束。主行程沒有重送機制，修法不小，本單不做（後續建議 1）。

### 後續建議

1. **（建議開單）renderer 沒收到的分頁事件**：「重新載入視窗」同樣會遺失佇列中的 `terminal:created-externally` / `terminal:close-requested`：重載後那個 Worker 的 PTY 仍在 Terminal Server 上執行，但畫面上沒有分頁，`--close-worker` 也要重送。建議主行程記住「已送 `created-externally`、還沒出現在任何視窗存檔裡」的分頁（與 `worker-launches.json` 同一類資料），在視窗載入完成時補送；`close-requested` 同理。需要塔台決定範圍（只補 helper 派工、或所有外部建立）。
2. `src/lib/__tests__/ui-language.test.ts` 數 `readUiLanguageSync()` 呼叫次數（= 4）。本單以函式參照 `language: readUiLanguageSync` 傳入（語言規則相同），計數不變；該檔不在 affects_files，沒有改。之後若想讓那個 source guard 也涵蓋 T1196 對話框，可把它改成同時數函式參照。
3. 開發模式（`npm run dev`）第一個視窗自動開 DevTools，Chromium 因此不發 `unresponsive`，開發模式通常看不到提示（docs 已列）。
4. 發版更版重點的使用者說明：見 `docs/agent-guide/renderer-unresponsive.md`〈使用者說明〉。
5. macOS 只看程式碼（有父視窗的 message box 是 sheet，`signal` 可關閉），未實機驗證。

### D176 檢查

- 對本單新增 / 修改的行掃家目錄路徑、使用者名稱、常見金鑰樣式（`sk-ant-`、`ghp_`、`github_pat_`、`AKIA`、`AIza`、`PRIVATE KEY`、`batcap.`）：0 筆。程式、測試、docs 沒有客戶名或家目錄路徑。未 push、未合併、未發版。

### 遭遇問題

- e2e 前兩版：① Playwright 的 CDP 讓 Chromium 不發 `unresponsive`（改由主行程 emit）；② crash 後立刻 `reload()` 在 Electron 45 不生效（改成等 `render-process-gone`，程式與單元測試同步修改）；③ Playwright Page 不跟到重載後的新程序（改由主行程驅動）。三者都已解決並寫進 docs。
- 查證引用的 `WebContentsImpl::ShouldIgnoreUnresponsiveRenderer` 函式名稱是依 Chromium 原始碼的印象，沒有附連結逐行查證；行為本身由 e2e 實測支持（docs 已註明）。

### 互動紀錄

- 無（`CT_MODE=yolo`，未向塔台提問）。

### Commit

- 產品：`ff2e4b7f`（`ct/T1196`）—— `feat: log unresponsive renderers and offer a window reload that keeps the terminals (T1196, BUG-289)`
- 工單與 BUG-289：主 checkout，見本單收尾 commit

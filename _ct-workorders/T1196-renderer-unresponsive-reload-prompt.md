---
schema_version: 1
schema_kind: workorder
id: T1196
title: "renderer 沒回應時記錄 `unresponsive`／`responsive`，持續一段時間後由主行程提示「重新載入視窗（終端保留）／繼續等待」；查 GPU `exitCode=34` 與離開時 flush 逾時造成 Worker 分頁沒還原（BUG-289）"
type: implementation
status: IN_PROGRESS
created_at: "2026-12-30T20:12:22+08:00"
started_at: "2026-12-30T20:14:58+08:00"
updated_at: "2026-12-30T20:14:58+08:00"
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
- **狀態**：IN_PROGRESS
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

- [ ] 沒回應 / 恢復各記一行（單調時鐘毫秒），不記內容
- [ ] 沒回應達門檻時主行程提示一次，「重新載入視窗」後卡住的 renderer 真的重載、分頁接回原本的 PTY；「繼續等待」後同一次不再跳
- [ ] GPU、quit、派工、recovery 既有行為不變
- [ ] `exitCode=34` 與 flush 逾時、Worker 分頁沒還原的查證寫進回報區與 docs
- [ ] typecheck 0 / 0、`test:unit` 全套、vite build 通過；CLAUDE.md ≤ 100,000 字元
- [ ] `git diff --stat` 只有 `affects_files` 的檔
- [ ] 回報區列：門檻與理由、重新載入做法、e2e 結果、查證結論、後續建議、D176 檢查

---

## 回報區

（Worker 填寫）

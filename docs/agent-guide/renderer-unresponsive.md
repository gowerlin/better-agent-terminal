# 畫面沒有回應：記錄與「重新載入視窗」提示（T1196 / BUG-289）

> 對應 CLAUDE.md「Logging」節的「畫面沒有回應（T1196）」一點。唯一實作 `electron/renderer-unresponsive.ts`（純邏輯，不 import electron），
> `electron/main.ts` 只接線。改這個功能時本檔與 CLAUDE.md 一起改。

## 用途

BUG-289：系統記憶體用光時 GPU 程序連續當掉、改軟體繪圖，renderer 同時停住；記憶體恢復後畫面仍沒回應（打不了字、不能切分頁），
主行程、RemoteServer、Terminal Server 都正常。BAT 當時沒有記錄 renderer 沒回應，唯一的出口是結束整個 BAT。
T1196 補上：① 每個視窗的沒回應 / 恢復各記一行；② 持續一段時間後由主行程問一次要不要「只重新載入視窗」；③ 重新載入走 View→Reload 的同一條路，終端保留。

## 使用者說明（發版時寫進更版重點）

- 畫面卡住時先等一下：約 20 秒後 BAT 會跳出「畫面沒有回應」，選「重新載入視窗（終端保留）」。重新載入後若出現「偵測到上次的終端 session」，選「恢復 session」，分頁會接回原本的終端（裡面的 Claude / Codex 不會被結束）。
- 選「繼續等待」：這次不再提示；之後還是卡住可用選單 View → Reload（同樣保留終端）。
- 不得已要結束 BAT 時，離開對話框**不要勾**「結束 Terminal Server」，重開後選「恢復 session」：終端與裡面的 agent 都還在。勾了就會結束所有終端。
- 畫面卡住期間塔台派出的 Worker 分頁不會出現在畫面上（見「已知限制」）；重新載入或重開後請確認 Worker 分頁，必要時請塔台重派。

## 規則（🔴 不得單方更改）

- **記錄**：主行程對每個 `BrowserWindow`（`app.on('browser-window-created')`：主視窗、detached、遠端 profile 視窗）的 webContents 聽
  `unresponsive` / `responsive` / `render-process-gone` / `destroyed`。持續時間只用單調時鐘（`performance.now()`，比照 T1100）。
  🔴 只記視窗種類、webContents id、毫秒，不記頁面內容、標題、路徑。app 層既有的 `[CRASH] render-process-gone …` / `[CRASH] child-process-gone …`
  兩行與 `[gpu]` 日誌（T0533）不變。
- **提示**：同一視窗一次沒回應（`start` 之後）持續 `RENDERER_UNRESPONSIVE_PROMPT_AFTER_MS` = 5 s → 主行程以 `dialog.showMessageBox(該視窗, …)`
  顯示一次「畫面沒有回應」＋「重新載入視窗（終端保留）」（`PROMPT_RELOAD_BUTTON` = 0，預設鈕）／「繼續等待」（`PROMPT_WAIT_BUTTON` = 1，`cancelId`）。
  - 同一次沒回應期間只提示一次：選繼續等待、關掉對話框、Esc 都算等待；Chromium 重送的 `unresponsive` 不重算、不重新排程。
  - `responsive`、renderer 消失或視窗關閉時，還開著的對話框以 `signal`（`AbortController`）關掉；被關掉的對話框回傳值不採用（不重載）。
    使用者按了「重新載入」但同一刻已恢復 → 不重載，記 `ignored (responsive again)`。
  - 下一次沒回應（`responsive` 之後再 `unresponsive`）重新計時、可以再提示。
  - 文字語言經 `readUiLanguageSync` → `resolveUiLanguage`（BUG-275 / T1119；以函式參照傳入，`src/lib/__tests__/ui-language.test.ts` 數的
    `readUiLanguageSync()` 呼叫次數因此不變）；語言判斷與離開對話框相同（zh-TW / zh / zh-Hant、zh-CN / zh-Hans、其他英文）。
- **重新載入**：`forceReloadRenderer`：先記下同一個 renderer 程序（`getOSProcessId()`）的其他視窗 → `forcefullyCrashRenderer()` →
  每個受影響的 webContents 在自己的 `render-process-gone` 之後 `reload()`（後備 `FORCE_RELOAD_FALLBACK_MS` = 3 s）。
  - 為什麼不是一般 `reload()`：沒回應的 renderer 要先處理導覽，一般 `reload()` 不會生效。
  - 為什麼不是「crash 後立刻 `reload()`」：Electron 文件與 `forcefullyCrashRenderer` 說明的範例這樣寫，但 T1196 在 Electron 45.2.1 實測：
    立刻 `reload()` 後 `isCrashed() === true`、`isLoading() === false`，頁面停在當掉狀態；等 `render-process-gone` 後再 `reload()` 才會在新程序載入。
  - 🔴 重新載入就是 View→Reload 那條路：第一個視窗的 reload hold、Recovery 重新探測與提示（T1006 / T1182 / T1185）照舊；
    不結束 Terminal Server、不殺 PTY、不改 recovery。分頁重新送 `pty:create`，得到 `created: false` 並 replay，接回原本的 PTY。
- **離開對話框**：`before-quit` 顯示確認對話框之前記一行 `quit dialog: unresponsive=<n>/<視窗數>[ window=<種類>#<id> forMs=<ms>…]`；
  🔴 只記錄，對話框、「結束 Terminal Server」選項、flush 順序（T0504）不變。安裝程式的離開請求（沒有對話框）不記。
- 🔴 不改：GPU 旗標與 `decideSkiaGraphite`（T1098）、`[gpu]` 日誌（T0533）、`[main-stall]` / `[renderer-longtask]`（T1100）、helper 派工
  （renderer 沒回應時派工照舊建立）。所有平台都記錄、都提示。

## 門檻與理由

- Chromium 判定沒回應的條件：renderer 主執行緒在 `kHungRendererDelay` 內沒回應送給它的輸入事件；桌面版是 15 s（Android 5 s）。
  出處：Chromium `components/input/input_constants.h`
  （<https://chromium.googlesource.com/chromium/src.git/+/main/components/input/input_constants.h>）。
- 所以 `unresponsive` 本身就是「卡住 ≥ 15 s」：BAT 在事件後再等 5 s，使用者大約在第一個沒反應的按鍵後 20 s 看到提示（工單建議值）。
  多等 5 s 是讓剛好在 15 s 附近恢復的情況（大量 GC、一次性的重排）不跳對話框。
- 只有「有輸入事件卡住」才會觸發：使用者沒有操作的視窗卡住，Chromium 不會發 `unresponsive`，BAT 也不提示（反正沒人在等它）。

## 日誌格式

```
[renderer-unresponsive] start window=main#1
[renderer-unresponsive] prompt window=main#1 afterMs=5003
[renderer-unresponsive] choice=reload window=main#1          (或 choice=wait)
[renderer-unresponsive] reload window=main#1 shared=0        (shared = 同一 renderer 程序、一起重載的其他視窗數)
[renderer-unresponsive] end window=main#1 durationMs=5080 reason=gone prompted=yes choice=reload
[renderer-unresponsive] reloaded webContents#1 via=gone      (via=timer = 3 s 內沒收到 render-process-gone)
[renderer-unresponsive] end window=detached#4 durationMs=18234   (自己恢復；reason 省略 = responsive)
[renderer-unresponsive] prompt closed window=main#1 (no longer unresponsive)
[renderer-unresponsive] quit dialog: unresponsive=1/2 window=main#1 forMs=162000
```

- `window=` 的種類：`detached`（detached workspace 視窗）、`remote`（遠端 profile 視窗，載入完成後判定）、`main`（其他）。id 是 webContents id。
- `end` 的 `reason`：省略 = `responsive`；`gone` = renderer 程序結束（含 BAT 自己強制重載）；`destroyed` = 視窗關閉。
  `prompted=yes choice=none (dialog closed)` = 提示開著時恢復、對話框被關掉。
- 判讀：`start` 到 `end` 的毫秒數是 Chromium 判定之後的時間，實際卡住 ≈ 再加 15 s。同一段有 `[CRASH] child-process-gone type=GPU` /
  `[gpu] crash #N` → 卡住前後 GPU 程序當掉；有 `[main-stall]` → 主程序也停了；有 `[renderer-longtask]`（要等 renderer 恢復才寫得進來）→ 畫面程序在算。

## 查證：BUG-289 的三個現象

1. **GPU `child-process-gone` `exitCode=34`**：Chromium `components/viz/service/gl/exit_code.h` 的 `RESULT_CODE_GPU_EXIT_ON_CONTEXT_LOST = 34`
   （與 `chrome/common/chrome_result_codes.h` 的 `CHROME_RESULT_CODE_GPU_EXIT_ON_CONTEXT_LOST` 同值）：GPU 程序的繪圖 context 遺失
   （例：D3D 裝置被移除、驅動 / 視訊記憶體配置失敗）時 GPU 程序**自己結束**以便重建，不產生 crash report。出處：
   <https://sources.debian.org/src/chromium/139.0.7258.127-2/components/viz/service/gl/exit_code.h>。BUG-289 當時系統認可記憶體用光，
   連續 3 次後 Chromium 改用軟體繪圖（T0533 實測的行為）。這是 Chromium 的自我保護，BAT 不改 GPU 旗標（T1098）。
2. **離開時 `flushed 1 renderer(s) (1 timed out / gone)`**：離開時主行程送 `workspace:flush-save` 給每個 renderer、最多等
   `QUIT_FLUSH_TIMEOUT_MS` = 2 s（T0504，`electron/renderer-flush.ts`）。卡住的 renderer 執行不到這個 handler，2 s 後算 `timeout`，離開照常繼續，
   用的是它最後一次成功存下的狀態。這是設計行為，不需要改；`renderer-flush.ts` 本單未改。
3. **`[close-worker] … close requested (windows=1)` 沒有執行、卡住期間派出的 Worker 分頁重開後沒還原**：
   - 塔台 `--close-worker` 由主行程送 `terminal:close-requested` 給視窗，由持有分頁的 renderer 關閉（PLAN-041）；helper 派工建立 PTY 後送
     `terminal:created-externally`，由 renderer 把分頁加進 store 並存檔（`App.tsx` `onCreatedExternally`）。
   - renderer 卡住時這兩則訊息都留在它的佇列裡沒處理：分頁沒關、新分頁也沒進 store；工作區存檔（視窗 registry / profile 快照）裡沒有那個 Worker 分頁。
   - 結束 BAT 時 renderer 被結束，佇列裡的訊息一起消失。重開後分頁只從存檔還原，所以那個 Worker 分頁不在；當時勾了「結束 Terminal Server」，它的 PTY 也被結束。
   - 主行程沒有重送這兩則訊息的機制，修法不小（要在主行程記住「已送出、還沒被任何 renderer 存檔」的分頁，重載或重開後補送），本單不做，列為後續建議。
   - **T1198 / BUG-290 起**：主行程記住這兩則訊息，視窗重新載入（含「重新載入視窗」）後補送，見下節。BAT 整個重開仍不補回（見〈已知限制〉）。

## 補送 renderer 沒處理的分頁事件（T1198 / BUG-290）

- 唯一實作 `PendingTabEvents`（`electron/pending-tab-events.ts`，純邏輯、不 import electron），`main.ts` 只接線。
- **記住**：`createWithCommand` 送出的 `terminal:created-externally` 與 `WorkerCloseScheduler` 送出的 `terminal:close-requested`
  （main 給兩者的 emit 包一層 `withPendingTabEventRecording`；照常送出，回傳值（close-worker 日誌的 `windows=`）不變）。只在記憶體，不寫檔。
- **確認（移除）**：
  - `created`：分頁出現在任何視窗的存檔（每次 `workspace:save` 後，含 detached 視窗的 `saveDetachedWorkspace`，以 `savedTabsFromRegistry` 查）。
    用「存檔」而不是「renderer 回報已加入」：加進 store 但還沒存檔就又卡住的 renderer，重載後一樣會遺失。
  - `close`：該 PTY 結束（關分頁會殺 PTY）。存檔不算（還沒補回的分頁本來就不在存檔裡）。
  - 兩者：PTY 結束（`onPtyExit`）、補送時 PTY 已不在、所有視窗關閉（`window-all-closed`）、上限 `PENDING_TAB_EVENTS_MAX` = 64（最舊的先丟、記一行）。
- **補送時機**：視窗就緒時 renderer 已經會呼叫 `terminal:resend-tower-roles`（T1025：工作區載入完、listener 都已註冊）；主行程在同一個 handler 內
  也把未確認的事件依原順序送給這個視窗（`webContents.send`，不經 broadcastHub），由既有的 `onCreatedExternally` / `onCloseRequested` 處理。
  不新增 IPC channel、不改 preload；handler 的回傳值仍是塔台宣告數。只送給本機視窗（`senderIsLocalWindow`：遠端 profile 視窗的分頁不在這台主機）。
- 🔴 **Recovery 提示期間先等**：`pty:create` 被 Recovery hold 扣住時（T0578 / T1182），補送等 hold 放行、再讓一輪事件迴圈跑完被放行的 create 才送。
  e2e 實測：在 hold 期間先送關閉 → PTY 被殺 → 該分頁被扣住的 create 放行後替已關閉的 id 起了新 shell（孤兒）。只等待 hold，不改 hold 與 `RECOVERY_PENDING`。
- **冪等**（renderer 不改）：`addExternalTerminal` 已持有同 id → 不建立、不存檔；`workspaceResolved` 且本視窗沒有該工作區 → 略過（與第一次送出相同）；
  關閉對象不在本視窗 → `ownsTerminalForCloseRequest` 為 false、不動作。同一分頁同時有 created 與 close → 先 created 再 close。
- **正常路徑**：分頁照舊加入並存檔 → 第一次存檔就確認 → 視窗就緒時沒有可補送的（只多一行 `confirmed … by=saved`）。
- **沒涵蓋**：
  - 由視窗自己呼叫的建立（`ctx.windowId` 有值：Claude 面板「▶ 執行」、視窗的 create-with-command）本來就不送 `terminal:created-externally`，分頁由那個視窗自己加入。
  - 遠端 profile 視窗（事件來自它的 bat-server）、headless bat-server 送給 client 的事件。
  - detached 視窗關閉、父視窗 `workspace:adopt-detached` 之前 detached 沒存到的分頁（照舊遺失）。
  - BAT 整個重開（下節）。

### 日誌

```
[pending-tab-events] resend created=<n> close=<n> window=webContents#<id> (<kind>:<id 前 8 碼>[/<工單>],…)
[pending-tab-events] confirmed <created|close> id=<前 8 碼>[ workorder=<工單>] by=<saved|pty-ended>
[pending-tab-events] dropped <kind> id=<前 8 碼> … reason=limit
[pending-tab-events] cleared <n> entries reason=all-windows-closed
```

只記 terminal id 前 8 碼、工單編號、數量；payload（含命令、cwd）只留在記憶體供補送，不記日誌。

### BAT 整個重開（評估，未做）

`worker-launches.json`（`WorkerLaunchPersistence`，T1068）只存 terminal id、pid、preset 與 `CT_MODE` / `CT_INTERACTIVE`，沒有工作區、cwd、塔台 id、工單。
要在「Terminal Server 存活、選保留」時把沒進存檔的 Worker 分頁補回，需要：擴充存檔格式（多存工作區 / cwd / 塔台 / 工單）、在接回後對照存檔找出孤兒 PTY、
再新增一條 renderer 建立分頁的路徑（目前接回只從存檔還原）。三處都會碰到 T1068 的「值只放回同一個程序」規則與 Recovery 流程，不是小而安全的修改，列為後續建議。

## 已知限制

- **卡住期間派出 / 關閉的 Worker 分頁**（上面第 3 點）：T1198 起重新載入視窗後補送（上節）。仍會遺失的：BAT 整個重開（主行程結束，記憶體裡的紀錄跟著消失）、
  遠端 profile 視窗、PTY 在重載前就自己結束的新分頁（補送時 PTY 已不在 → 不補）。
- **掛著除錯器的視窗不會觸發**：Chromium 在 renderer 掛著 DevTools / CDP 時忽略沒回應（`WebContentsImpl::ShouldIgnoreUnresponsiveRenderer`；
  函式名稱依 Chromium 原始碼的印象，本單未附連結逐行查證，下面的 e2e 實測支持這個行為）。
  開發模式（`npm run dev`）第一個視窗自動開 DevTools，所以開發模式通常看不到提示；打包版只在使用者自己開 DevTools 時受影響。
  e2e（Playwright 對每個頁面接 CDP）因此無法產生真的 `unresponsive`：實測 renderer 忙迴圈＋60 s 內 30 次輸入事件都沒有觸發。
- **同一 renderer 程序的其他視窗**：`forcefullyCrashRenderer` 會一起結束共用程序的 webContents；BAT 一併重載它們（`shared=<n>`）。BAT 的視窗通常各自一個程序（`shared=0`）。
- **Recovery 提示**：第一個視窗的重載會照 View→Reload 規則出現「偵測到上次的終端 session」（Terminal Server 上有 PTY 時）；選「恢復 session」才接回，
  選「重新開始」會照 T1006 開新的 shell。detached / 其他主視窗沒有這個提示（與 View→Reload 相同），分頁直接接回。
- macOS：有父視窗的 message box 是 sheet，`signal` 可以關掉它；本單只在 Windows 實測。

## 驗證

- 單元測試 `electron/__tests__/renderer-unresponsive.test.ts`：狀態機（start / end / 門檻 / 只提示一次 / 選等待 / 新的一次再提示）、
  `responsive` 關掉對話框且不採用回傳值、視窗關閉、對話框失敗、離開對話框紀錄、語言、`forceReloadRenderer`（等 gone 才 reload、後備計時器、共用程序、已關閉的視窗）、
  `main.ts` 接線 source guard（四個事件、單調時鐘、語言規則、重載不碰 Terminal Server / PTY、`[CRASH]` 行不變、離開對話框只多一行紀錄）。
- e2e `e2e/t1196-renderer-unresponsive.spec.ts`（`npx vite build` 之後；Windows 實測通過）：種一個分頁 → renderer 跑 120 s 忙迴圈並確認
  `executeJavaScript('1')` 3 s 內不回 → 主行程對該 webContents `emit('unresponsive')`（理由見已知限制）→ 5 s 後提示（替身回答「重新載入」，確認帶 `signal`）→
  `reload … shared=0`、`end … reason=gone`、`reloaded … via=gone` → 新程序載入、Recovery 選「恢復 session」→ `pty:create SKIP (idempotent)`、
  Terminal Server registry 的 shell pid 不變、寫入 `echo` 後 buffer 看得到輸出。
- T1198：單元測試 `electron/__tests__/pending-tab-events.test.ts`（記住 / 確認 / 補送順序 / 重複補送 / PTY 結束 / 所有視窗關閉 / 上限 / 日誌不含命令 / main.ts 接線）、
  `src/stores/__tests__/workspace-store.pendingTabResend.test.ts`（renderer 冪等）；e2e `e2e/t1198-resend-pending-tab-events.spec.ts`：
  派 W1（正常存檔）→ renderer 忙迴圈 → 卡住期間派 W2、`--close-worker` W1（都 exit 0，存檔沒有 W2、W1 未關）→ `unresponsive` → 重新載入 → Recovery「恢復 session」
  → `resend created=1 close=1`、W2 存檔且接著同一個 shell pid（寫入 `echo` 看得到輸出）、W1 的分頁與 PTY 都結束。

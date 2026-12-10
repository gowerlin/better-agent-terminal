---
schema_version: 1
schema_kind: workorder
id: T1107
title: "點草稿提醒通知時由主行程把持有分頁的視窗還原並帶到前面（U-189：A，BUG-270 殘留）"
type: implementation
status: DONE
repo: better-agent-terminal
priority: P2
sizing: S
isolation: worktree
created_at: "2026-12-10T23:00:35+08:00"
started_at: "2026-12-10T23:01:22+0800"
updated_at: "2026-12-10T23:13:11+0800"
completed_at: "2026-12-10T23:13:11+0800"
session_ids:
  - "94e08e1f-cd80-473e-bb48-fd2c9ce2ca64"
depends_on: []
related:
  - "U-189：A（D850）；BUG-270 CLOSED（D847）的殘留：T1104 D2 模擬點擊時背景視窗沒到前景、最小化沒還原"
  - "點擊處理 `src/components/TerminalPanel.tsx` `onNotifyHoldReminder`（目前只 `window.focus()`）；既有 helper `bringWindowToFront`（`src/lib/profile-window-front.ts`，BUG-183；`electron/main.ts` `workspace:focus-detached-terminal` 用法）"
  - "驗收 spec：`e2e/t1104-acceptance-pre1-a.spec.ts`（D2 三種視窗狀態，已在 main `71bea9c2`）"
affects_files:
  - src/components/TerminalPanel.tsx
  - electron/main.ts
  - electron/preload.ts
  - src/types/electron.d.ts
  - src/lib/profile-window-front.ts
  - src/lib/__tests__/
  - src/components/__tests__/
  - e2e/t1104-acceptance-pre1-a.spec.ts
  - docs/agent-guide/tower-inbox.md
  - CLAUDE.md
  - _ct-workorders/T1107-notify-reminder-click-brings-window-front.md
renew_count: 0
worker_question_timeout: 30
interaction:
  mode_hint: yolo
  interactive: false
  intervention_type: context-dependent
memory_overrides:
  - "🔴 新 IPC 只在本機：`ipcMain.handle`，只作用於**呼叫者自己的視窗**（`BrowserWindow.fromWebContents(event.sender)`），不接受視窗 / 分頁 id 參數；不進 `registerHandler` / `PROXIED_CHANNELS` / `HELPER_CHANNEL_ROLES`（helper / PTY 權杖呼叫不到）。日誌只記結果（`restored` / `focused` / `not-shown`），不記標題或內容。"
  - "🔴 不改其他行為：提醒時機（90 s）、內文、切分頁、打開「📨 待送」與 `[notify-hold] reminder clicked` 日誌不變；IPC 失敗或舊 preload 沒有該函式時照舊 `window.focus()`、其餘步驟照常。T1104 D2 的既有斷言（切分頁、打開待送）必須仍成立（R-G003 不回歸）。"
  - "🔴 改 `src/**` → `npm run typecheck` = 0；改 `electron/**` → `npm run typecheck:electron` = 0；`npm run test:unit` 全過（記數量）；`npx vite build` exit 0；worktree 內先 `npm ci`。e2e 以 source build 跑 t1104 的 BUG-270 test。"
  - "🔴 不 push、不發版。yolo：問題依 ct-exec § Questions For Tower 問塔台。"
---

# T1107 — 點草稿提醒通知時把視窗帶到前面

## 背景

BUG-270 的修正（T1088）在點「塔台有 N 則通知等了…」提醒時呼叫 renderer 的 `window.focus()`，再切到塔台分頁、打開「📨 待送」。T1104 安裝版驗收：切分頁與打開待送正確，但模擬點擊時背景視窗沒到前景、最小化沒還原（`window.focus()` 是否生效取決於 Chromium 的通知點擊 user activation，測試端無法驗證真的 toast）。使用者決定改由主行程明確還原並聚焦（U-189：A）。

## 任務

1. 新增本機 IPC（建議名稱 `window:bring-self-to-front`，可依專案慣例調整），主行程以 `bringWindowToFront(BrowserWindow.fromWebContents(event.sender))` 處理，回傳結果字串；preload 與 `src/types/electron.d.ts` 加對應函式。
2. `TerminalPanel.tsx` 提醒的 `onclick`：先呼叫新 IPC（失敗或不存在 → `window.focus()`），其餘步驟不變；日誌行加結果（例 `front=restored`）。
3. 盤點 renderer 其他 `new Notification(...)` 的點擊處理（目前另有 `src/App.tsx` 約第 923 行 Worker／塔台提示的 `show`）：若它的點擊也是要把視窗帶到前面，改用同一個 IPC；若沒有點擊處理就不動。回報區列盤點結果。
4. 測試：
   - 單元：IPC handler 只作用於 sender 的視窗、不收參數；`onclick` 呼叫 IPC、失敗時退回 `window.focus()`；source guard 確認新 channel 不在 `PROXIED_CHANNELS` / `HELPER_CHANNEL_ROLES`（比照既有 `proxied-channels-binding.test.ts` 寫法）。
   - e2e：`e2e/t1104-acceptance-pre1-a.spec.ts` 的 D2 相加斷言：背景 → 點擊後 `isFocused` true；最小化 → `isMinimized` false 且 `isFocused` true（直接呼叫 `onclick` 也應成立，因為改由主行程處理）；既有斷言不變。以 source build 跑 2 次。
5. 文件：`docs/agent-guide/tower-inbox.md`「↑ / ↓ 瀏覽歷史回到原位（T1088）」或通知相關段落補一句；CLAUDE.md「塔台等使用者回答時保留 Worker 通知」節 T1088 那一行補「點通知由主行程還原並聚焦（T1107）」，不新增小節。

## 驗收

- 背景 / 最小化的視窗點提醒後到前面（e2e 斷言）；前景情況與切分頁、打開待送不變。
- typecheck 兩個 = 0、`test:unit` 全過、`vite build` OK；新 IPC 只在本機、只作用於自己的視窗。
- 回報區列〈相關通過案例〉：T1104 D1～D3 是否仍成立。

---

## 回報區

### 完成狀態

- **狀態**：DONE
- **session_id**：94e08e1f-cd80-473e-bb48-fd2c9ce2ca64
- **落點檢查**：PASS。C-0 `repo` = `better-agent-terminal`，`basename "$CT_HOME"` = `better-agent-terminal`；C-1 工單在 `$CT_HOME/_ct-workorders/` 之下；C-3 僅參考（affects_files 皆存在）；C-2 無 `branch` 欄位。`CT_HOME` = 主 checkout，`CT_WORKTREE_BRANCH` = `ct/T1107`，`BAT_WORKSPACE_ID` = `cc0afc4a-57e9-4f41-b2ed-a2d8bac9e36b`（只記錄）。
- **worktree SHA**：
  - `branch`：`ct/T1107`
  - `base_sha`：`017c44a8da26aefb9d1d657f8edabf7b1425ee12`
  - `validated_sha`：`061908f07750ccc05d44ad5d91c849b796699f98`
  - `head_sha`：`061908f07750ccc05d44ad5d91c849b796699f98`
  - 說明：全量 `test:unit`、`vite build`、e2e ×2 在提交前的工作樹（內容與 `061908f0` 相同，提交後沒有再改任何檔）上跑；提交後在 `061908f0` 重跑兩個 typecheck 與三個相關測試檔（綠），所以 `validated_sha` = `head_sha`。

### 變更摘要

1. **本機 IPC `window:bring-self-to-front`**（`electron/main.ts`，放在 `app:get-window-id` 旁）：`ipcMain.handle('window:bring-self-to-front', (event) => …)`，只用 `BrowserWindow.fromWebContents(event.sender)`、不收任何參數；主體 `bringSenderWindowToFront`（`src/lib/profile-window-front.ts`，沿用 BUG-183 的 `bringWindowToFront`：隱藏 → `show()`、最小化 → `restore()`、再 `focus()`；沒有視窗 → `no-window`）。日誌只記結果：`[window-front] bring self to front → focused|restored|not-shown|no-window`。不進 `registerHandler` / `PROXIED_CHANNELS` / `HELPER_CHANNEL_ROLES`。
2. **preload / 型別**：`app.bringSelfToFront()`（`ipcRenderer.invoke('window:bring-self-to-front')`，無參數）；`src/types/electron.d.ts` 宣告為選用（`bringSelfToFront?`，舊 preload 沒有）。
3. **renderer**：`requestOwnWindowFront(bring, focus)`（`src/lib/profile-window-front.ts`）：回 `focused` / `restored` / `not-shown`；沒有函式 → `fallback-no-ipc`、IPC 失敗或 2 s 沒回 → `fallback-error`、`no-window` → `fallback-no-window`，三種都呼叫 `window.focus()`，永不丟例外。`TerminalPanel.tsx` 提醒的 `onclick` 先呼叫它，之後照舊切工作區 / 分頁、送 `workspace-switch-tab`、100 ms 後送 `OPEN_NOTIFY_HOLD_LIST_EVENT`；日誌改成 `[notify-hold] reminder clicked terminal=<id> front=<結果>`。提醒時機（90 s）、內文、`reminder shown` 日誌不變。
4. **盤點 renderer 其他 `new Notification(...)`**：
   - `src/App.tsx:923`（T1064 塔台自動換新對話的提示，`deliverTowerNewConversationAlert` 的 `show`）：沒有點擊處理 → 不動。
   - renderer 沒有其他 `new Notification(` 或 `.onclick`（`src/**` 搜尋，排除測試）。
   - 參考（範圍外、未改）：主行程 `createElectronNotifier`（`worker-alert:notify`、Claude 面板完成通知）在主行程自己 `show()` + `focus()`，不是 renderer Web Notification；沒有明確 `restore()`，列在後續建議。
5. **文件**：`docs/agent-guide/tower-inbox.md`「診斷日誌與草稿提醒（T1088）」補一點（原因、IPC、fallback、日誌、source guard、盤點結果），「點通知」那句加註 T1107；CLAUDE.md「塔台等使用者回答時保留 Worker 通知」節 T1088 那一行補「點通知由主行程還原並聚焦（T1107 …）」，沒有新增小節。

### 修改檔案

- `electron/main.ts`、`electron/preload.ts`、`src/types/electron.d.ts`
- `src/lib/profile-window-front.ts`、`src/components/TerminalPanel.tsx`
- 新增 `src/lib/__tests__/window-bring-self-to-front.test.ts`（17 tests）
- `e2e/t1104-acceptance-pre1-a.spec.ts`（D2 相加斷言＋檔頭說明）
- `docs/agent-guide/tower-inbox.md`、`CLAUDE.md`
- 產品 commit：`061908f0`（`ct/T1107`）

### 驗證

| 關卡 | 結果 |
|---|---|
| `npm ci`（worktree） | exit 0 |
| `npm run typecheck` | 0 錯誤（exit 0；提交後在 `061908f0` 再跑一次 exit 0） |
| `npm run typecheck:electron` | 0 錯誤（同上） |
| `npm run test:unit` | exit 0；Test Files 627 passed / 2 skipped（629），Tests 11174 passed / 44 skipped（11218） |
| `npx vite build` | exit 0 |
| e2e `t1104-acceptance-pre1-a.spec.ts -g "BUG-270"`（source build）第 1 次 | 1 passed（2.4m）：D1、D2 六格、D3-release-d1、D3a、D3b 全 PASS，D2-real-toast SKIP（原本就 SKIP） |
| 同上第 2 次 | 1 passed（2.4m），結果同上 |

單元測試內容（`window-bring-self-to-front.test.ts`）：
- `bringSenderWindowToFront`：`null` / `undefined` → `no-window`；最小化 → `restore`+`focus`、`restored`；隱藏 → `show`+`focus`；背景 → 只 `focus`、`focused`；已銷毀 → `not-shown`。
- `requestOwnWindowFront`：三種主行程回答原樣回傳且不呼叫 `window.focus()`、`bring` 以零參數呼叫；沒有函式 / reject / 同步丟例外 / `no-window` / 未知值 / 逾時 → 退回 `focus()`；`focus()` 丟例外也不中斷。
- source guard：`main.ts` 恰好一個 `ipcMain.handle('window:bring-self-to-front', (event) => {`，主體用 `BrowserWindow.fromWebContents(event.sender)`、日誌只有結果；channel 字串在 `electron/**`（不含測試）只出現在 `main.ts` / `preload.ts`（因此不在 `remote/protocol.ts` 的 `PROXIED_CHANNELS`、`remote/helper-capability.ts` 的 `HELPER_CHANNEL_ROLES`，也沒經 `registerHandler`）；兩檔都沒有任何 `window:*` channel；preload 的 invoke 不帶參數；`TerminalPanel` 提醒區塊呼叫 `requestOwnWindowFront(window.electronAPI.app?.bringSelfToFront, () => window.focus())`，切分頁 / 打開待送步驟仍在、日誌含 `front=`。
- 偏離說明：工單建議「比照 `proxied-channels-binding.test.ts` 寫法」直接 import 兩張 channel 表；但 `src/**` 的 `npm run typecheck` 不含 electron 專案（import 會 TS6305），所以改成讀原始碼文字掃描（同樣涵蓋三個條件）。`proxied-channels-binding.test.ts` 本身不在 affects_files，沒改。

e2e D2 證據（第 1 次；第 2 次相同）：

| 情況 | before | after | click log |
|---|---|---|---|
| foreground（call / gesture） | `isFocused: true` | `isFocused: true`，Tower 工作區、Tower 分頁、待送開 1 項 | `front=focused` |
| background（call / gesture） | `isFocused: false`、`focusedWindow: focus-sink` | `isFocused: true`、`focusedWindow: main`，同上 | `front=focused` |
| minimized（call / gesture） | `isMinimized: true`、`isVisible: false` | `isMinimized: false`、`isFocused: true`，同上 | `front=restored` |

新增斷言：background → `isFocused` true；minimized → `isMinimized` false 且 `isFocused` true；兩種呼叫方式（純呼叫 `onclick`、user gesture）都成立。

### 相關通過案例判定

| 案例 | 判定 | 依據 |
|---|---|---|
| T1104 D1（90 s 草稿提醒、文字＝`notifyHoldReminderText`、`reminder shown` 日誌、草稿在時不送出） | 成立 | 提醒時機 / 內文 / shown 日誌沒改；e2e ×2 D1 PASS |
| T1104 D2（三種視窗狀態 × 兩種點擊：切到塔台工作區與分頁、打開「📨 待送」1 項） | 成立（並新增 focus / restore 斷言） | 切分頁 / 打開待送步驟原樣；`reminder clicked` 日誌仍在（多 `front=`，e2e 以 regex `/\[notify-hold\] reminder clicked/` 比對）；e2e ×2 六格 PASS |
| T1104 D3（↑ / ↓ 回原位＝沒有草稿：D3-release-d1、D3a、D3b） | 成立 | 未改草稿判斷；e2e ×2 PASS |
| BUG-183 / T0750 `bringWindowToFront`、T0761 detached 視窗帶到前面 | 成立 | `bringWindowToFront` 本體未改（只在旁邊加函式）；`profile-window-front.test.ts`、`detached-workspace-waiting.test.tsx` 在全量 unit 內綠 |

### 互動紀錄

- [23:01] 啟動：`CT_MODE=yolo`、`CT_INTERACTIVE=0`、worktree（`CT_HOME` 已設）。沒有向塔台提問。
- [23:05] `src/**` typecheck 不能 import electron 模組（TS6305）→ source guard 改成讀檔文字掃描（見〈驗證〉偏離說明），屬實作細節、未改範圍。

### 遭遇問題

- 無阻斷。上述 TS6305 已以文字掃描解決。

### 後續建議（給塔台）

- 真的 Windows toast 點擊仍無法自動驗證（D2-real-toast SKIP）；這次改由主行程 `restore()` / `focus()`，不再依賴 Blink 的通知 user activation，建議安裝版人工點一次真的 toast（背景、最小化各一次）確認，看日誌 `front=` 值。
- 主行程 `createElectronNotifier`（`electron/claude-agent-manager.ts`；`worker-alert:notify` 系統通知、Claude 面板完成通知）點擊時只 `show()` + `focus()`，沒有明確 `restore()`（最小化視窗會不會還原未驗證）；若要一致可另開單改用 `bringWindowToFront`（本單範圍外、未改）。

---
schema_version: 1
schema_kind: workorder
id: T1107
title: "點草稿提醒通知時由主行程把持有分頁的視窗還原並帶到前面（U-189：A，BUG-270 殘留）"
type: implementation
status: PENDING
repo: better-agent-terminal
priority: P2
sizing: S
isolation: worktree
created_at: "2026-12-10T23:00:35+08:00"
updated_at: "2026-12-10T23:00:35+08:00"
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

> 由 Worker 填寫。

---
schema_version: 1
schema_kind: workorder
id: T1112
title: "T1107 可設定：Settings → 通知加開關「點草稿提醒時把 BAT 視窗拉到前面」（預設開）"
type: implementation
status: IN_PROGRESS
repo: better-agent-terminal
priority: P2
sizing: S
isolation: worktree
created_at: "2026-12-10T23:43:59+08:00"
started_at: "2026-12-10T23:44:43+08:00"
updated_at: "2026-12-10T23:44:43+08:00"
depends_on: []
related:
  - "使用者指示（D858，2026-12-10）：「T1107 功能建議可設定」"
  - "T1107（D853 / D854，已在 main）：提醒 `onclick` 經 `requestOwnWindowFront` → 本機 IPC `window:bring-self-to-front`（`src/lib/profile-window-front.ts`、`src/components/TerminalPanel.tsx`）"
  - "Settings 通知區：`src/components/SettingsPanel.tsx`（約 817 行 `WorkerAlertsSection` 附近）、`src/stores/settings-store.ts`、`src/types/index.ts`（例 `notifyOnComplete`）"
affects_files:
  - src/types/index.ts
  - src/stores/settings-store.ts
  - src/components/SettingsPanel.tsx
  - src/components/TerminalPanel.tsx
  - src/lib/profile-window-front.ts
  - src/locales/en.json
  - src/locales/zh-TW.json
  - src/locales/zh-CN.json
  - src/lib/__tests__/
  - src/components/__tests__/
  - docs/agent-guide/tower-inbox.md
  - CLAUDE.md
  - _ct-workorders/T1112-setting-notify-reminder-bring-front.md
renew_count: 0
worker_question_timeout: 30
interaction:
  mode_hint: yolo
  interactive: false
  intervention_type: context-dependent
memory_overrides:
  - "🔴 預設開（未設定 = 開，即 T1107 現行行為）；關閉時點提醒只呼叫 `window.focus()`（T1107 之前的行為），切到塔台工作區 / 分頁、打開「📨 待送」、`reminder clicked` 日誌照舊。設定在點擊當下讀取（改設定立即生效、不需重開）；日誌 `front=` 多一個值表示已關閉（例 `front=disabled`）。"
  - "🔴 不改 `window:bring-self-to-front` IPC 與其安全規則（只作用於 sender 視窗、本機、非 proxied / helper）；不改提醒時機與內文。T1104 D1～D3 與 T1107 的 e2e 斷言在預設值下必須仍成立（R-G003）。"
  - "🔴 改 `src/**` → `npm run typecheck` = 0；`npm run test:unit` 全過（記數量）；`npx vite build` exit 0；worktree 內先 `npm ci`。T1110 可能同時改三語檔，合併時由塔台處理。不 push。yolo：問題依 ct-exec § Questions For Tower 問塔台。"
---

# T1112 — 點草稿提醒時把視窗拉到前面：可設定

## 背景

T1107 讓點「塔台有 N 則通知等了…」提醒時，由主行程把持有分頁的 BAT 視窗還原（最小化時）並聚焦。使用者希望這個行為可以設定。

## 任務

1. 設定欄位（建議 `notifyHoldReminderBringToFront?: boolean`，可依專案命名慣例調整）：型別、settings-store 讀寫（未設定視為 `true`）、Settings → 通知區一個勾選框，三語字串（例「點草稿提醒通知時，把 BAT 視窗還原並拉到前面」）。
2. `TerminalPanel.tsx` 提醒 `onclick`：設定為開 → 照 T1107（`requestOwnWindowFront`）；關 → 只 `window.focus()`，日誌 `front=disabled`；其餘步驟不變。
3. 測試：設定預設值與讀寫；`onclick` 兩種設定的行為（開：呼叫 IPC；關：不呼叫 IPC、呼叫 `window.focus()`、仍切分頁與打開待送）；Settings 勾選框切換寫入設定。
4. 文件：`docs/agent-guide/tower-inbox.md` T1107 那段補設定說明；CLAUDE.md T1107 那一行補「可在 Settings → 通知關閉（T1112）」。

## 驗收

- typecheck = 0、`test:unit` 全過、`vite build` OK；回報區〈相關通過案例〉T1104 D1～D3、T1107 D2 斷言（預設開）仍成立（可跑 `e2e/t1104-acceptance-pre1-a.spec.ts -g "BUG-270"` 1 次）。

---

## 回報區

> 由 Worker 填寫。

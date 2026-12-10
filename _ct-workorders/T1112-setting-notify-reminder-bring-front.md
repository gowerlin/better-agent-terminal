---
schema_version: 1
schema_kind: workorder
id: T1112
title: "T1107 可設定：Settings → 通知加開關「點草稿提醒時把 BAT 視窗拉到前面」（預設開）"
type: implementation
status: DONE
repo: better-agent-terminal
priority: P2
sizing: S
isolation: worktree
created_at: "2026-12-10T23:43:59+08:00"
started_at: "2026-12-10T23:44:43+08:00"
updated_at: "2026-12-10T23:52:07+08:00"
completed_at: "2026-12-10T23:52:07+08:00"
session_ids:
  - "2e5bc64b-dc8a-417c-bea1-cbeeddd1ace5"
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

### 完成狀態

- **狀態**：DONE
- **摘要**：Settings → 通知新增勾選框「點草稿提醒通知時，把 BAT 視窗還原並拉到前面」（`notifyHoldReminderBringToFront`，未設定 = 開 = T1107）。點提醒當下讀設定：開 → 照 T1107（`requestOwnWindowFront`）；關 → 只 `window.focus()`、不呼叫 IPC，日誌 `front=disabled`；切工作區／分頁、打開「📨 待送」、提醒時機與內文、`window:bring-self-to-front` IPC 都不變。
- **session_id**：2e5bc64b-dc8a-417c-bea1-cbeeddd1ace5

### 落點檢查

- 結果：PASS
- C-0：frontmatter `repo` = `better-agent-terminal`；`basename "$CT_HOME"` = `better-agent-terminal` → PASS
- C-1：工單在 `$CT_HOME/_ct-workorders/` 之下 → PASS
- C-3：`affects_files` 前 5 項皆存在 → PASS（資訊性）
- C-2：工單沒有 `branch` 欄位，不適用
- `CT_HOME` = `D:\ForgejoGit\@Gower_Labs\BMad-Guide\better-agent-terminal\better-agent-terminal`；`CT_WORKTREE_BRANCH` = `ct/T1112`；`BAT_WORKSPACE_ID`：已設定（僅記錄）
- `CT_MODE` = `yolo`、`CT_INTERACTIVE` = `0`

### 變更檔案

| 檔案 | 內容 |
|---|---|
| `src/lib/profile-window-front.ts` | 新增 `isNotifyHoldReminderBringToFront`（只有 `false` 才關）、`ReminderWindowFrontResult`（多 `disabled`）、`reminderWindowFront(enabled, bring, focus)`（開 → `requestOwnWindowFront`；關 → 只 `focus()`、回 `disabled`、不丟例外） |
| `src/components/TerminalPanel.tsx` | 提醒 `onclick` 在點擊當下讀 `settingsStore.getSettings()`，改呼叫 `reminderWindowFront`；`onReminderClick` 其餘步驟不變 |
| `src/types/index.ts` | `AppSettings.notifyHoldReminderBringToFront?: boolean` |
| `src/stores/settings-store.ts` | `setNotifyHoldReminderBringToFront`（寫入、notify、save） |
| `src/components/SettingsPanel.tsx` | 匯出 `NotifyHoldReminderBringToFrontField`，放在通知區「僅在背景時通知」之後、`WorkerAlertsSection` 之前 |
| `src/locales/{en,zh-TW,zh-CN}.json` | `settings.notifyHoldReminderBringToFront` / `notifyHoldReminderBringToFrontHint` |
| `src/lib/__tests__/window-bring-self-to-front.test.ts` | T1107 source guard 改對新呼叫（`isNotifyHoldReminderBringToFront(settingsStore.getSettings())`、`reminderWindowFront(bringToFront, window.electronAPI.app?.bringSelfToFront, () => window.focus())`；`window.focus()` 出現次數 2 → 3：呼叫＋兩行註解） |
| `src/components/__tests__/notify-hold-reminder-bring-front.test.tsx` | 新測試 10 個（見下） |
| `docs/agent-guide/tower-inbox.md` | T1107 那段之後補「可設定（T1112，D858）」 |
| `CLAUDE.md` | T1107 那一句補「可在 Settings → 通知關閉（T1112 …）」 |

命名：沿用工單建議 `notifyHoldReminderBringToFront`。

### 新測試內容

- 設定：`isNotifyHoldReminderBringToFront` 對 `undefined` / `null` / `{}` / `true` 為開、`false` 為關；settings-store 預設未設定（= 開），setter 寫入且 save 兩次。
- `reminderWindowFront`：開 → 呼叫 IPC、回主行程答案、不呼叫 `focus()`；開＋沒有 IPC → T1107 fallback 不變；關 → IPC 不呼叫、`focus()` 一次、回 `disabled`；關＋`focus()` 丟例外 → 仍回 `disabled`。
- 實際 render `TerminalPanel`（xterm mock 沿用 `terminal-pty-size-sync.test.tsx`）並觸發 `onNotifyHoldReminder`、呼叫通知 `onclick`：
  - 預設（未設定）：`bringSelfToFront` 呼叫 1 次、`window.focus` 不呼叫、日誌 `front=restored`、切到塔台工作區與分頁、送出 `OPEN_NOTIFY_HOLD_LIST_EVENT`。
  - 通知顯示**之後**才關閉設定再點：`bringSelfToFront` 不呼叫、`window.focus` 1 次、日誌 `front=disabled`、仍切工作區／分頁並打開待送（證明點擊當下讀設定）。
- Settings 勾選框：未設定 → 勾選；取消勾選寫 `false`、再勾寫 `true`；三語兩個 key 存在；`SettingsPanel` 中位置在「僅在背景時通知」之後、`WorkerAlertsSection` 之前（source check）。

### 驗證

| 項目 | 結果 |
|---|---|
| `npm ci`（worktree） | exit 0 |
| `npm run typecheck` | 0 |
| `npx vite build` | exit 0 |
| `npm run test:unit` | 633 檔（631 passed / 2 skipped），11358 測試（**11314 passed** / 44 skipped），0 failed |
| 新／改測試單獨跑 | 2 檔 27 passed |
| e2e `npx playwright test e2e/t1104-acceptance-pre1-a.spec.ts -g "BUG-270"` ×1 | 1 passed（2.4 m）：D1 PASS、D2 六格（foreground / background / minimized × call / gesture）PASS、D2-real-toast SKIP（同 T1107，真 toast 無法自動點）、D3-release-d1 / D3a / D3b PASS；日誌 `front=focused` ×4、`front=restored` ×2 |

未跑 `typecheck:electron`：本單沒有改 `electron/**`。

### 相關通過案例判定

| 案例 | 判定 | 依據 |
|---|---|---|
| T1104 D1（過時草稿判定） | 成立 | 未改判定路徑；e2e D1 PASS |
| T1104 D2（三種視窗狀態 × 兩種點擊：切到塔台工作區與分頁、打開「📨 待送」1 項） | 成立 | 預設（未設定 = 開）走 T1107 同一個 `requestOwnWindowFront`，`onReminderClick` 不變；e2e 六格 PASS |
| T1104 D3（放行 / 歷史順序） | 成立 | 未改；e2e D3-release-d1 / D3a / D3b PASS |
| T1107 D2 斷言（背景 → `isFocused: true`；最小化 → `isMinimized: false`＋`isFocused: true`；`front=focused` / `restored`） | 成立 | e2e 背景兩格 `front=focused`、最小化兩格 `front=restored`，before / after 狀態與 T1107 回報一致 |

### commit

- worktree `ct/T1112`：`80a88e71` feat(settings): T1112 make the draft reminder's bring-to-front configurable
- branch：`ct/T1112`
- base_sha：`23acf1613c52e58342a1a7d6ac0abeb39c3bcff4`
- validated_sha：`80a88e7137bf42c2ac655647b91c35ba55cbcea4`（驗證在未提交的工作樹上執行，內容即此 commit；驗證後未再改任何產品檔，提交後 `git status` 乾淨）
- head_sha：`80a88e7137bf42c2ac655647b91c35ba55cbcea4`
- 未 push。

### 遭遇問題

- 無。T1110 可能同時改三語檔（工單已註明，合併時由塔台處理）；本單只在三語檔 `notifyOnlyBackgroundHint` 之後各加 2 行。

### 後續建議

- 安裝版人工確認（可與 T1107 的真 toast 確認一起）：Settings → 通知取消勾選後點一次真的提醒，日誌應為 `front=disabled`。

### 互動紀錄

- [23:44] 開工；`CT_MODE=yolo`，無需向塔台提問。

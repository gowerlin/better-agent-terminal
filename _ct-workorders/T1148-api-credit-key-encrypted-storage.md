---
schema_version: 1
schema_kind: workorder
id: T1148
title: "PLAN-078 W1：API 額度 key 以 safeStorage 加密保存（主行程模組、本機 IPC、Settings 貼上 / 清除 / 測試），提供只給主行程用的 apiCreditEnv()"
type: implementation
status: IN_PROGRESS
started_at: "2026-12-20T14:00:53+08:00"
updated_at: "2026-12-20T14:00:53+08:00"
repo: better-agent-terminal
priority: P2
sizing: M
isolation: worktree
created_at: "2026-12-20T13:59:13+08:00"
depends_on: []
related:
  - "PLAN-078；T1146 回報區〈E. key 存放比較〉推薦 ①、〈A〉注入、〈建議的實作工單拆法〉W1；U-236：A（D969）、U-237：A（D973）；W2（API 模式終端分頁）依賴本單"
affects_files:
  - electron/api-credit-key.ts
  - electron/__tests__/api-credit-key*.test.ts
  - electron/main.ts
  - electron/preload.ts
  - src/types/electron*.d.ts
  - src/components/Settings*.tsx
  - src/components/settings/**
  - src/components/ApiCreditKeySection.tsx
  - src/components/__tests__/**
  - src/locales/**
  - docs/agent-guide/api-credit-mode.md
  - CLAUDE.md
  - _ct-workorders/T1148-api-credit-key-encrypted-storage.md
renew_count: 0
worker_question_timeout: 30
interaction:
  mode_hint: yolo
  interactive: false
  intervention_type: context-dependent
memory_overrides:
  - "🔴 不讀、不用真實 API key：不得讀 `%LOCALAPPDATA%/bat-plan078/` 底下任何檔，不得以真實 key 發請求；「測試 key」功能的單元測試一律 mock 網路。假 key 在執行時組字串，原始碼與測試檔不得寫出完整的金鑰樣式（PLAN-078 原則 5）。"
  - "🔴 key 不外洩（PLAN-078 原則 2）：key 只在主行程記憶體與加密檔中；IPC 回傳、事件、日誌、settings.json、工作區存檔、錯誤訊息都不得含 key 或其任何片段（含長度與前後碼）。renderer 只在使用者貼上時單向送出一次，之後永遠拿不回來。日誌只記狀態（`configured` / `cleared` / `test ok|http <code>|network-error` / `refused plaintext`）。"
  - "🔴 加密：一律經 `electron/remote/secrets.ts` 的 safeStorage async API（T0785，不得呼叫同步 API）；safeStorage 不可用或會退回明文（Linux 沒有 keyring 的 `PlaintextStrategy`）時**拒絕存檔**並在 UI 說明，不得以明文保存。檔案在 `<userData>` 下，lazy 取 userData（不得在 import 期呼叫 `app.getPath('userData')`）。"
  - "🔴 IPC 只在本機：新 channel 用 `ipcMain.handle`，不進 `registerHandler` / `PROXIED_CHANNELS` / `HELPER_CHANNEL_ROLES`（helper / PTY 權杖、遠端視窗都碰不到）；加 source guard 測試（比照 `proxied-channels-binding.test.ts` / T1057 的寫法）。遠端 profile 視窗的 Settings 顯示「只適用本機」並停用。"
  - "🔴 本單不注入：不改 `PtyManager.buildPtyEnv`、`sdkSpawnEnv`、任何啟動命令；只提供主行程用的 `apiCreditEnv()`（回 `{ ANTHROPIC_API_KEY }` 或 null）並以測試釘住，給 W2 使用。所有現有分頁、派工、面板行為逐字不變。"
  - "🔴 公開 repo（D176）：回報區與 commit 不寫家目錄（寫 `<使用者資料夾>`）、其他專案真名。不 push、不發版。"
  - "🔴 yolo：問題依 ct-exec § Questions For Tower 問塔台，不問使用者。"
---

# T1148 — API 額度 key 加密保存（PLAN-078 W1）

## 背景

PLAN-078 要讓 BAT 只在需要時對單一分頁 / 面板注入 API key（扣訂閱附送的 API 額度），其他分頁照舊扣訂閱。T1146 比較三種存放方式後推薦 safeStorage 加密保存、主行程 spawn 時才注入；不推薦只存外部環境變數名稱（會被所有程式繼承）；`apiKeyHelper` 列為第二階段進階選項。本單只做「存放」與「主行程取用介面」，注入在 W2。

## 任務

1. **主行程模組** `electron/api-credit-key.ts`（唯一實作）：`setKey(key)`（trim、基本格式檢查：非空、單行、長度合理；不合格回錯誤代碼）、`clearKey()`、`status()`（`{ configured: boolean, reason?: 'plaintext-refused' | 'unavailable' | 'decrypt-failed' }`，不含任何 key 資訊）、`apiCreditEnv()`（主行程專用，回 `{ ANTHROPIC_API_KEY: <key> }` 或 null；解密失敗回 null 並記一行）、`testKey()`（用存的 key 呼叫 `GET https://api.anthropic.com/v1/models`，免費端點，`execFile` 不適用時用主行程 fetch＋timeout 10 s；回 `ok` / `http <code>` / `network-error`，不回 body）。
2. **IPC（本機）**：`api-credit:status` / `api-credit:set` / `api-credit:clear` / `api-credit:test`；preload 與型別。
3. **Settings 介面**：新區塊「API 額度 key（PLAN-078）」：說明一句（只有之後開的「API 模式」分頁會用這把 key；其他分頁照舊扣訂閱）、密碼型輸入框＋儲存、清除（頁內確認，不用 `window.confirm`）、測試、目前狀態；提醒一行建議在 Console 另開 workspace 設月上限並用該 workspace 的 key（A-50）。新增 Dialog 照 CLAUDE.md「Dialog 不因點擊外部關閉」規則（`ModalOverlay`、`onEscape`）。語系檔照現有語系補齊。
4. **測試**：存 / 讀 / 清除往返（mock safeStorage）、明文退回時拒存、解密失敗、IPC 回傳與日誌不含 key（用假 key 斷言整個回傳 / 日誌字串不含它的任何 8 碼以上片段）、channel 不在 proxied / helper 清單（source guard）、`apiCreditEnv()` 形狀、`testKey` mock 三種結果、Settings 區塊的互動。
5. **docs**：`docs/agent-guide/api-credit-mode.md` 加「key 存放（W1）」一節（若 T1147 尚未合併、檔案不存在就新建，合併時再整併）；CLAUDE.md 加或補 PLAN-078 小節（3～6 行）。
6. commit 到 `ct/T1148`。

## 驗證

- `npm run typecheck` = 0、`npm run typecheck:electron` = 0、`npx vite build` 成功；新測試＋Settings / secrets / proxied channel 相關既有測試全過。
- 原始碼與測試檔 `grep -E "sk-ant-[A-Za-z0-9_-]{20,}"` 為 0。
- 實機（隔離實例＋隔離 userData，不碰使用者正在用的 BAT）：Settings 區塊顯示、用假 key 儲存後狀態為已設定、清除後回未設定；userData 內 settings.json 與 log 檔不含假 key（grep）。「測試」以假 key 執行應得 `http 401`（會對官方端點發一次未授權請求，不花額度）。
- 回報區寫 `base_sha` / `validated_sha` / `head_sha`；結束後沒有殘留程序。

---

## 回報區

（Worker 填寫）

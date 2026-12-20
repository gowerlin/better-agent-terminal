---
schema_version: 1
schema_kind: workorder
id: T1148
title: "PLAN-078 W1：API 額度 key 以 safeStorage 加密保存（主行程模組、本機 IPC、Settings 貼上 / 清除 / 測試），提供只給主行程用的 apiCreditEnv()"
type: implementation
status: DONE
started_at: "2026-12-20T14:00:53+08:00"
updated_at: "2026-12-20T14:12:28+08:00"
completed_at: "2026-12-20T14:12:28+08:00"
session_ids:
  - "8620a5fe-dac1-43a9-92ac-cbb9efc911d3"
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

### 完成狀態

- **狀態**：DONE
- **branch**：`ct/T1148`
- **base_sha**：`d13235f8b5d9326274670f8e564d236090bbc3a2`
- **validated_sha**：`b058ef3d3468f742ad2672b626fb6d2dec538071`
- **head_sha**：`b058ef3d3468f742ad2672b626fb6d2dec538071`（= validated_sha：commit 後在 HEAD 上重跑 typecheck ×2、vite build、完整 `test:unit`）
- **session_id**：8620a5fe-dac1-43a9-92ac-cbb9efc911d3

### 結果摘要

1. **主行程模組** `electron/api-credit-key.ts`（唯一實作，不 import electron、userData 由 getter lazy 取）：`ApiCreditKeyStore`
   - `setKey(key)`：trim 後檢查 `empty` / `multiline` / `bad-length`（20～512）/ `bad-chars`（可列印 ASCII、無空白；不檢查前綴）→ 經 `secrets.ts` 的 async safeStorage strategy 加密 → 寫 `<userData>/api-credit-key.json`（`{ v: 1, encrypted: true, data }`，`mode: 0o600`）。
   - 🔴 拒絕明文：secrets 退回 `PlaintextStrategy`、或 Linux `safeStorage.getSelectedStorageBackend()` = `basic_text`（沒有 keyring 時 Electron 用固定密碼，等同明文）→ `plaintext-refused`、不寫檔；磁碟上 `encrypted: false` 的紀錄一律不用。safeStorage 不可用 → `unavailable`。
   - `status()` → `{ configured, reason? }`（`plaintext-refused` / `unavailable` / `decrypt-failed`），不含 key 資訊。
   - `clearKey()`（檔案不存在也算成功；刪除失敗回 `delete-failed`，只記 errno code）。
   - `apiCreditEnv()` → `{ ANTHROPIC_API_KEY }` 或 null（**async**：解密要 await；解密失敗回 null 並記一行）。
   - `testKey()` → `GET https://api.anthropic.com/v1/models`（`x-api-key` + `anthropic-version: 2023-06-01`），主行程 `fetch` + AbortController 10 s；回 `ok` / `http <code>` / `network-error` / `not-configured`，body 只 cancel、不讀不回。
   - 所有方法不丟例外（IPC 的例外會把文字帶到 renderer），回傳只有代碼。
2. **IPC（本機）**：`main.ts` 四個 `ipcMain.handle`（`api-credit:status|set|clear|test`）；preload `window.electronAPI.apiCredit`（沒有讀取方法）；`src/types/electron.d.ts` 型別。
3. **Settings → 進階**：`src/components/ApiCreditKeySection.tsx`（`SettingsPanel.tsx` 只掛載，在 Claude Runtime 之後）：說明、A-50 建議（Console 另開 workspace 設月上限）、狀態、密碼型輸入框＋儲存（Enter 也送）、測試（已設定才可按）、清除（頁內確認列，不用 `window.confirm`、沒有新 Dialog，所以不涉及 ModalOverlay 規則）；儲存成功後輸入框清空。遠端 profile 視窗（`targetOS` 有值或 `isLocalBatWindow()` 為 false）顯示「只適用本機」並全部停用、不呼叫主行程。`decrypt-failed` 時可清除或直接貼新 key 覆蓋。三語系 `settings.apiCredit.*` 補齊。
4. **測試**：`electron/__tests__/api-credit-key.test.ts`（20 項）、`src/components/__tests__/api-credit-key-section.test.tsx`（12 項）。
5. **docs**：新建 `docs/agent-guide/api-credit-mode.md`（「key 存放（W1 / T1148）」一節；T1147 合併時再整併）；CLAUDE.md 新增「API 額度 key 加密保存（PLAN-078 W1 / T1148）」小節（5 行，放在「Codex 預設模型」之後）。
6. 🔴 不注入：`buildPtyEnv` / `sdkSpawnEnv` / 啟動命令未動；source guard 釘住 `apiCreditEnv` 在 electron 內沒有其他呼叫者（W2 接線時要更新該 guard）。

### 變更檔案（product commit `b058ef3d`，13 檔，+1246 / −1）

- 新增：`electron/api-credit-key.ts`、`electron/__tests__/api-credit-key.test.ts`、`src/components/ApiCreditKeySection.tsx`、`src/components/__tests__/api-credit-key-section.test.tsx`、`docs/agent-guide/api-credit-mode.md`
- 修改：`electron/main.ts`（import `safeStorage`、store 實例、四個 handler）、`electron/preload.ts`、`src/types/electron.d.ts`、`src/components/SettingsPanel.tsx`、`src/locales/{en,zh-TW,zh-CN}.json`、`CLAUDE.md`

### 驗證

| 項目 | 結果 |
|---|---|
| `npm run typecheck` | 0（PASS） |
| `npm run typecheck:electron` | 0（PASS） |
| `npx vite build` | 成功 |
| 新測試 | `api-credit-key.test.ts` 20/20、`api-credit-key-section.test.tsx` 12/12 |
| 相關既有測試 | `proxied-channels-binding` / `secrets` / `src/components/__tests__/**` 等 92 檔 1008 項全過 |
| 完整 `npm run test:unit`（HEAD `b058ef3d`） | 661 檔通過、2 檔 skipped；11803 項通過、44 skipped |
| `grep -E "sk-ant-[A-Za-z0-9_-]{20,}"` | 本單新增 / 修改的檔 = 0。全 repo 另有 2 行在既有的 `electron/__tests__/tower-cards.test.ts:111,114`（T0905 遮罩測試的假字串，不在本單 `affects_files`，未動） |
| 實機（隔離實例） | PASS，見下 |

測試涵蓋：往返（fake safeStorage 經 secrets 真 strategy、第二個 store 實例從檔案解密）、明文拒存（`PlaintextStrategy` / `basic_text` / 磁碟明文紀錄）、`unavailable`、解密失敗與壞檔、格式錯誤、寫檔失敗只記 errno、🔴 所有回傳 / 日誌 / 密文 / fetch URL 與錯誤訊息中都沒有假 key 的任何 8 碼片段（也不含 key 長度）、`apiCreditEnv()` 形狀（只有 `ANTHROPIC_API_KEY` 一個鍵）、`testKey` mock ok / 401 / 網路錯誤（錯誤訊息帶 key 也不外洩）/ 逾時 / 未設定不發請求、source guard（四個 channel 只在 `main.ts` 的 `ipcMain.handle`，不在 `registerHandler` / `PROXIED_CHANNELS` / `HELPER_CHANNEL_ROLES`，preload 只 invoke 這四個；模組無 electron import、無同步 safeStorage API、無 `getPath(`；W1 沒有 `apiCreditEnv` 呼叫者）；元件：密碼欄、儲存後欄位清空且 DOM 不含 key、頁內確認（`window.confirm` 未被呼叫）、測試三種結果、原因說明、遠端視窗停用且不呼叫 `status`、三語系鍵一致、掛在進階頁。假 key 一律執行期組字串。

**實機**（`launchIsolated`：`--runtime=e2e-t1148-api-credit-*`、獨立 userData 與 remote port、去掉繼承的 `BAT_*` / `CT_*`；暫時 spec `e2e/t1148-tmp-api-credit.spec.ts` 跑完即刪，未 commit）：
- Settings → 進階顯示區塊，初始 `not-configured`；輸入框 `type=password`。
- 執行期產生的假 key 儲存 → `configured`、輸入框清空；`api-credit-key.json` 為 `v=1 encrypted=true`。
- 「測試」→ 畫面「API 回 HTTP 401（401 = key 無效）。」（對官方端點一次未授權請求，不花額度）。
- 清除 → 頁內確認列 → 刪除 → `not-configured`、key 檔已刪。
- userData 全部 40 個檔（含 settings.json、Logs）掃描假 key 的 8 碼片段：0 檔命中。
- 日誌中 `[api-credit]` 行恰為 `configured`、`test http 401`、`cleared`。
- 結束：Terminal Server 已結束、runtime userData 已刪；另查本 worktree 相關的 electron / node 程序：無殘留。
- 截圖（暫存）：`<使用者資料夾>` 底下本 session 的 scratchpad `t1148-shots/`（1～5 張，暫存）。

### 落點檢查

- **結果**：PASS
- C-0：`repo` = `better-agent-terminal`，`basename "$CT_HOME"` = `better-agent-terminal` → PASS
- C-1：工單在 `$CT_HOME/_ct-workorders/` 下 → PASS
- C-3：`affects_files` 前 5 筆可測項的最近存在祖先都在 → PASS
- C-2：工單無 `branch` 欄位；worktree 分支 `ct/T1148`
- `CT_HOME` 已設定；`CT_WORKTREE_BRANCH` = `ct/T1148`；`BAT_WORKSPACE_ID` = `cc0afc4a-57e9-4f41-b2ed-a2d8bac9e36b`（只記錄）

### 環境

- `CT_MODE=yolo`、`CT_INTERACTIVE=0`；`BAT_REMOTE_TOKEN`：已設定
- 相依：worktree 原本沒有 `node_modules`，依專案慣例 `npm ci` 安裝（exit 0）

### 偏差與說明

- `apiCreditEnv()` 是 async（回 `Promise<{ ANTHROPIC_API_KEY } | null>`）：safeStorage 只能 async 解密（T0785）。第一次解密後 key 留在主行程記憶體，之後不再解密。W2 在 spawn 前 await 即可。
- 除了 secrets 的 `PlaintextStrategy`，另把 Linux `basic_text` backend 也當成明文拒存（工單寫「會退回明文」；`basic_text` 是 Electron 在沒有 keyring 時用固定密碼加密，實質等同明文）。
- 清除確認用頁內確認列，沒有新增 Dialog。
- 工單 Phase 3 的「驗證前」補充檢查是在第一次跑驗證之後才補做（commit 前與填報告前都有做）；三次都沒有新段落。
- source guard 放在本單自己的測試檔（`electron/__tests__/api-credit-key.test.ts`），沒有改 `electron/remote/__tests__/proxied-channels-binding.test.ts`（不在 `affects_files`），檢查方式比照它的 T1057 那一段。

### 遭遇問題

- 第一次實機跑時 Settings 按鈕選錯（`.settings-btn` 第一個不是設定），改成 `.sidebar-footer-buttons .settings-btn` 第 2 個（比照 `e2e/t0563`）後通過。

### 後續建議

- `docs/agent-guide/README.md` 索引未加 `api-credit-mode.md`（README 不在本單 `affects_files`）；T1147 合併整併時一起補。
- W2 接線 `apiCreditEnv()` 時，要更新 `api-credit-key.test.ts` 的「W1 injects nothing」source guard（改成只允許 W2 的唯一呼叫點）。

### 互動紀錄

- [14:00] 開工，`CT_MODE=yolo`，無提問。
- 無塔台補充段落（驗證後、commit 前、填報告前各檢查一次）。

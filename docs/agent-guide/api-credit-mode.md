# API 額度模式（PLAN-078）

PLAN-078 讓 BAT 只在需要時對單一分頁 / 面板注入 API key（扣訂閱附送的 API 額度），其他分頁照舊扣訂閱。
本檔目前只有 W1（key 存放）；W0（T1147）與 W2（API 模式分頁）合併時再整併到同一份。

## key 存放（W1 / T1148）

### 用途

使用者在 Settings → 進階 →「API 額度 key（PLAN-078）」貼上一把 Anthropic API key，主行程以 safeStorage 加密存在
`<userData>/api-credit-key.json`。之後由 W2 的「API 模式」分頁在 spawn 時取用；W1 本身**不注入**任何地方。

### 必守規則（與 CLAUDE.md「API 額度 key 加密保存」節相同）

- 🔴 key 只在主行程記憶體與加密檔中。IPC 回傳、事件、日誌、settings.json、工作區存檔、錯誤訊息都不含 key 或其任何片段（含長度與前後碼）。renderer 只在使用者按「儲存」時單向送出一次，之後永遠拿不回來（preload 沒有讀取的方法）；儲存成功後輸入框清空。
- 🔴 加密一律經 `electron/remote/secrets.ts` 的 async safeStorage strategy（T0785，不呼叫同步 API）。只能以明文保存時（secrets 退回 `PlaintextStrategy`，或 Linux `safeStorage.getSelectedStorageBackend()` = `basic_text`，即沒有 keyring）**拒絕存檔**、UI 說明原因；磁碟上若出現 `encrypted: false` 的紀錄，一律不使用。
- 🔴 IPC 只在本機：`api-credit:status` / `api-credit:set` / `api-credit:clear` / `api-credit:test` 都是 `main.ts` 的 `ipcMain.handle`，不進 `registerHandler` / `PROXIED_CHANNELS` / `HELPER_CHANNEL_ROLES`（helper / PTY 權杖、遠端視窗都碰不到）。遠端 profile 視窗的 Settings 區塊顯示「只適用本機」並全部停用。
- 🔴 W1 不注入：不改 `PtyManager.buildPtyEnv`、`sdkSpawnEnv`、任何啟動命令。主行程取用介面 `apiCreditEnv()` 目前沒有任何呼叫者（source guard 釘住），由 W2 接線。
- userData 一律 lazy（檔案路徑是 getter），模組不 import electron、不在 import 期取 userData。

### 唯一實作

| 位置 | 內容 |
|---|---|
| `electron/api-credit-key.ts` | `ApiCreditKeyStore`（`status` / `setKey` / `clearKey` / `apiCreditEnv` / `testKey`）、`checkApiCreditKeyFormat`、常數 |
| `electron/main.ts` | 建立 `apiCreditKeyStore`（檔案路徑 getter、寫檔 `mode: 0o600`、Linux `storageBackend`）、四個 `ipcMain.handle` |
| `electron/preload.ts` / `src/types/electron.d.ts` | `window.electronAPI.apiCredit`（`status` / `set` / `clear` / `test`） |
| `src/components/ApiCreditKeySection.tsx` | Settings → 進階的區塊（`SettingsPanel.tsx` 只掛載） |

### 介面

| 方法 | 回傳 | 說明 |
|---|---|---|
| `status()` | `{ configured: boolean, reason?: 'plaintext-refused' \| 'unavailable' \| 'decrypt-failed' }` | 沒有 key 資訊。未設定且帶 reason = 存檔或使用會失敗 |
| `setKey(key)` | `{ ok: true }` / `{ ok: false, error }` | trim 後檢查：非空（`empty`）、單行（`multiline`）、長度 20～512（`bad-length`）、可列印 ASCII 且無空白（`bad-chars`）；不檢查前綴。再來 `plaintext-refused` / `unavailable` / `write-failed` |
| `clearKey()` | `{ ok: true }` / `{ ok: false, error: 'delete-failed' }` | 檔案不存在也算成功 |
| `apiCreditEnv()` | `{ ANTHROPIC_API_KEY }` 或 `null` | 🔴 主行程專用（async：解密要 await）。解密失敗回 null 並記一行 |
| `testKey()` | `ok` / `http <code>` / `network-error` / `not-configured` | 以存的 key 呼叫 `GET https://api.anthropic.com/v1/models`（免費端點，headers `x-api-key` + `anthropic-version: 2023-06-01`），主行程 `fetch` + 10 s 逾時（AbortController），body 只 cancel、不讀不回 |

檔案格式（與 `server-token.json` 同一個 secrets 紀錄形狀，但只接受加密）：`{ "v": 1, "encrypted": true, "data": "<base64 密文>" }`。解密成功的 key 留在主行程記憶體，之後不再解密；清除或重設時一起清掉。

### 日誌

只記狀態代碼，前綴 `[api-credit]`：`configured`、`cleared`、`refused plaintext`、`refused plaintext (stored record is not encrypted)`、`set refused: <format 錯誤 | unavailable>`、`set failed: write <errno>`、`clear failed: <errno>`、`decrypt-failed`、`decrypt-failed (unreadable file | safeStorage unavailable)`、`test ok | http <code> | network-error | not-configured`。errno 只記 `code`（不記錯誤訊息與路徑）。

### Settings 區塊

說明一句（只有之後開的「API 模式」分頁會用這把 key；其他分頁照舊扣訂閱）、建議在 Claude Console 另開 workspace 設月上限並用該 workspace 的 key（A-50）、目前狀態、密碼型輸入框＋儲存（Enter 也送出）、測試（已設定才可按）、清除（頁內確認列「確定刪除已存的 key？刪除 / 取消」，不用 `window.confirm`、沒有新 Dialog）。`decrypt-failed` 時可清除或直接貼新的 key 覆蓋。是否本機視窗：`targetOS` 為空且 `isLocalBatWindow()`（`src/lib/agy-plugin-install.ts`）為 true。

### 已知限制

- Linux：`basic_text` 以外的 backend 才可存；沒有 keyring 的機器不能用這個功能（設計如此）。
- macOS：第一次 safeStorage 存取可能跳 Keychain 存取提示（與遠端 server token 相同）。
- 寫檔用 `mode: 0o600`，只在建立時生效；Windows 的權限依 userData 目錄。
- key 留在主行程記憶體直到清除或 BAT 結束。

### 驗證

- `electron/__tests__/api-credit-key.test.ts`：往返（fake safeStorage 經 secrets 真 strategy）、明文拒存（`PlaintextStrategy` / `basic_text` / 磁碟明文紀錄）、解密失敗、格式、🔴 所有回傳 / 日誌 / 密文 / fetch URL 不含 key 的任何 8 碼片段、`apiCreditEnv()` 形狀、`testKey` mock 三種結果＋逾時、source guard（channel 只在本機、無同步 API、無 electron import、W1 沒有呼叫者）。
- `src/components/__tests__/api-credit-key-section.test.tsx`：儲存 / 清除（頁內確認）/ 測試 / 原因說明 / 遠端視窗停用 / 三語系鍵一致 / 掛在進階頁。
- 測試的假 key 在執行時組字串，原始碼與測試檔不得出現完整的金鑰樣式（`grep -E "sk-ant-[A-Za-z0-9_-]{20,}"` = 0）。

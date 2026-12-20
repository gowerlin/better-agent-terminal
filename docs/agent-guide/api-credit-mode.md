# API 額度模式（PLAN-078）：必守原則、輸出遮罩、繼承 key 提示、key 存放

> CLAUDE.md「API 額度模式（PLAN-078）」節的完整說明。改這個功能時兩邊一起更新。
> PLAN-078 的總文件：W0（T1147）寫「必守原則」「輸出遮罩」「繼承 key 提示」三節，W1（T1148）寫「key 存放」；之後的工單（API 模式分頁、片段、工作區預設、面板、Batches）各自補節。

PLAN-078 讓 BAT 只在需要時對單一分頁 / 面板注入 API key（扣訂閱附送的 API 額度），其他分頁照舊扣訂閱。

## 背景

使用者想把附送的 API 額度用在 BAT 裡固定的工作，又不影響訂閱額度。研究單 T1146（D972）的結論：

- 會扣 API 額度的用法：`claude -p` 帶 key、Agent SDK 帶 key、Messages / Batches API。
- 互動式 claude 遇到 env 裡的 key 會先詢問要不要使用；詢問畫面顯示「金鑰前綴`...`最後 20 碼」，不論核准或拒用都把最後 20 碼寫進 `.claude.json`（實測 M5 / M6）。官方文件說互動式不在附送額度範圍內，但實測選「Yes」後照常回答、沒被擋。
- BAT 的 API 模式因此以 **shell 分頁**（`claude -p` / 腳本）與面板為主，**不提供帶 key 的互動式 Claude CLI**。

## 必守原則（PLAN-078，含 T1146 的修正）

1. **預設零變化**：沒有開啟 API 模式的分頁、派工、面板，env 與命令逐字不變，一律扣訂閱。繼承來的 `ANTHROPIC_API_KEY` / `ANTHROPIC_AUTH_TOKEN` 是既有的漏口，不在這條能防的範圍：BAT 只提示一次（見「繼承 key 提示」），**不**自動去掉，否則會改變現有使用者的行為。
2. **key 不外洩**：key 值不寫日誌、不寫存檔明文、不進命令列（只走 env 或 `apiKeyHelper`）、不進其他分頁的 env、不傳給遠端 profile（除非另行設計），與 `BAT_REMOTE_TOKEN` 同級對待。T1146 補充：
   - BAT 不啟動帶 key 的互動式 claude；分頁內的詢問畫面要遮罩（見「輸出遮罩」）。
   - key 在該分頁的 process env 裡，同一個使用者的其他程式讀得到，這是 env 注入方式本來就有的限制。
3. **看得出來**：API 模式的分頁要有明顯標示（縮圖 / 標題），使用者一眼分得出哪個分頁在扣 API。
4. **用完就停**：BAT 不替使用者儲值或改帳單設定。T1146 補充：互動式帶 key 實測沒被擋，所以「用完就停」要靠使用者自己的設定才成立——組織不儲值、不開 auto-reload、另開專用 workspace 設月上限，BAT 用的 key 只發給這個 workspace（A-50）。
5. **公開 repo**：工單、測試、文件不放任何真實 key 或帳號資訊。測試用的假 key 在執行時組字串，原始碼與測試檔不寫出完整的金鑰樣式（`grep -E "sk-ant-[A-Za-z0-9_-]{20,}"` 要是 0）。

## 輸出遮罩（T1147）

### 規則

- 唯一實作 `redactTerminalSecrets`（`src/lib/terminal-output-redaction.ts`），T1147 多一條 `sk` 規則：`sk-` 起頭的金鑰前綴、接 `...` 或 `…`、再接末碼（4 碼以上，不寫死 20 碼）→ `[REDACTED:sk]`。這條排在原本的 `sk` 規則之前；原本那條要求 `sk-` 之後連續 20 個以上的字元，遇到中間的 `...` 就斷掉，所以遮不到詢問畫面的寫法。
- 被文字結尾截斷的也遮（與其他前綴型 token 相同）：`sk-ant-...` 後面的末碼還沒印完、或文字停在 `sk-ant-.` / `..`。
- 🔴 不含這種寫法的輸出，遮罩結果逐字不變（既有測試的期望值不改）。含這種寫法、而且前面剛好是 `ANTHROPIC_API_KEY:` 的一行，以前是被 `secret-env` 規則遮成 `[REDACTED:secret-env]`，現在先由 `sk` 規則遮成 `[REDACTED:sk]`（同樣遮掉，只是種類名稱不同）。

### 套用的地方

| 地方 | 說明 |
|---|---|
| `terminal:read-output`（BAT MCP `bat_read_output`、helper） | 原本就經 `redactTerminalSecrets`（T0582），本單只補樣式 |
| 縮圖預覽（`outputPreview` / `textPreview`，`src/lib/thumbnail-preview.ts`） | T1147 新增，規則見下 |
| agy 分頁的畫面預覽（`screenPreview`，`src/lib/terminal-screen-preview.ts`） | T1150 新增，規則見下 |

### 縮圖預覽

- 🔴 T0667 / T0714 的不變式不動：`PREVIEW_INPUT_TAIL_CHARS` / `PREVIEW_LINES` / `PREVIEW_LINE_MAX_CHARS` 與 150 ms flush 都不改。遮罩只套在**已截短的預覽**上（≤ `PREVIEW_MAX_CHARS` = 2,055 字），所以一次 flush 的處理對輸入長度仍是線性。替換字串可能比原值長（例 `A_TOKEN=bc` → `A_TOKEN=[REDACTED:secret-env]`），遮完再以同樣的上限截一次。沒有東西要遮時原樣回傳。
- 🔴 **最後一行等到完整了才遮**（後面已經有 `\n`）。`TerminalThumbnail` 每次 flush 會把上一次的預覽接上新輸出再算一次，而只有最後一行還會變長：如果把 `GH_TOKEN=ab` 或剛印到一半的 key 先遮成 `[REDACTED:…]`，下一次 flush 接上的剩餘部分就跟在替換字串後面，沒有規則會再對到它（各規則都略過已遮的值）。保留原樣的話，這一行在完整的那次 flush 會整段被遮掉。
- 唯一實作 `redactPreview`（同檔，不匯出），`outputPreview` / `textPreview` 的最後一步呼叫它。
- agy 分頁的畫面預覽（T1150）：讀 xterm 可見畫面的預覽（T1013 / T1017）在選出最後 8 個非空白列後（選法不變），以 `redactTerminalSecrets` 整段遮罩、再逐列截斷，替換字串變長時再截一次。最後一列也遮：畫面每次 flush 都重讀，不會接上一次的預覽，所以沒有上面「遮一半」的問題。沒有東西要遮時輸出逐字不變（既有測試期望值不改）。唯一實作 `redactScreenRows`（同檔，不匯出）；不用 `redactPreview`（它留著最後一行，是給接續式預覽用的）。

### 已知限制

- 縮圖預覽的最後一行在完整之前不遮：例如 `printf "$KEY"` 後面沒有換行、提示列接在同一行，該行在下一個 `\n` 出現前照原樣顯示。
- agy 畫面預覽逐列比對（T1150）：被 xterm 換到下一列的 key，第一列有前綴＋足夠字元（`sk-` 之後 20 字，或縮寫寫法）就遮；接續的列沒有前綴，除非本身符合某條規則，否則照原樣顯示 key 的後段。畫面預覽是在截斷前遮，所以沒有下一條的 256 字問題。
- 縮圖預覽每行只留前 256 字（T0667）：key 剛好跨過第 256 字時，留下的前段如果不足 20 字（`sk-` 之後）就不會被當成 key，原樣顯示這一小段。
- 只看文字樣式：`.claude.json` 內容裡單獨的 20 碼（沒有前綴與 `...`）、別家格式不同的縮寫寫法，都不在規則內。
- 遮罩不是終端模擬：xterm 分頁本身照常顯示完整輸出，遮罩只作用於縮圖與 `read-output`。

### 驗證

- `src/lib/__tests__/terminal-output-redaction-key-tail.test.ts`：詢問畫面的版面（框線、變數名稱、Yes / No）、`…`、末碼 4～40 碼、被結尾截斷、不該遮的字（3 碼末碼在文字中間、`task-...`、`disk-…`）、遮過的文字再遮不變。
- `src/lib/__tests__/thumbnail-preview-redaction.test.ts`：完整行的 key、帶顏色與框線的詢問畫面、分兩次 flush 的 `NAME=value`、分四次 flush 的縮寫 key、Claude 面板文字、上限、沒有東西要遮時逐字相同。
- 既有 `terminal-output-redaction.test.ts` / `thumbnail-preview.test.ts` / `terminal-screen-preview.test.ts` 不改、全過。
- T1150：`src/lib/__tests__/terminal-screen-preview-redaction.test.ts`（agy 畫面預覽的遮罩，見 [thumbnail-preview.md](thumbnail-preview.md)「驗證清單」）；`electron/__tests__/tower-cards.test.ts` 的假 key 改成執行時組字串（斷言不變），整個 repo `grep -E "sk-ant-[A-Za-z0-9_-]{20,}"` = 0。

## 繼承 key 提示（T1147）

### 用途

`PtyManager.buildPtyEnv`（`inheritedEnv()`）與面板的 `sdkSpawnEnv` 都會把主行程的 `process.env` 傳下去。使用者把 `ANTHROPIC_API_KEY` / `ANTHROPIC_AUTH_TOKEN` 設成系統或使用者環境變數時，BAT 開的所有分頁、塔台、Worker、面板都會改用 key 計費，互動式 claude 還會跳出詢問。BAT 啟動時偵測到就提示一次。

### 規則

- 🔴 只提示、不改行為：`buildPtyEnv` / `sdkSpawnEnv` 不改，繼承來的變數照舊傳下去（原則 1）。
- 🔴 只出現名稱：日誌、IPC 回傳、toast 只有變數名稱（`ANTHROPIC_API_KEY` / `ANTHROPIC_AUTH_TOKEN`），不出現值、長度、前後碼。
- 判斷：變數值去掉前後空白後非空才算（`findInheritedApiKeyNames`）；主行程把 `process.env` 本身傳進去（Windows 上查名稱不分大小寫）。
- 時機：`app.whenReady` 裡、Linux 字型檢查之後建立（`createInheritedApiKeyHint(process.env, …)`），🔴 不在 import 期讀 env、不碰 userData。有變數時記一行 `[api-key-hint] inherited: <名稱清單>`；沒有就什麼都不記。
- 🔴 每次啟動最多提示一次、只在本機主視窗：renderer 只在本機主視窗（不是 detached、不是 remote profile 視窗）問主行程；主行程 `claim` 只把名稱給第一個問的視窗，而且再以 `senderIsLocalWindow` 確認送出者是本機視窗（遠端視窗問了也不會用掉這一次）。給出時記一行 `[api-key-hint] hint handed to a window`。
- IPC `api-key-hint:claim`：本機 `ipcMain.handle`，🔴 不是 helper channel、不 proxied。
- 畫面：沿用 `CtToast`（`warning`，30 秒，可按 × 關閉），文字 `app.inheritedApiKeyHint`（三個語系）。

### 唯一實作

| 位置 | 內容 |
|---|---|
| `electron/inherited-api-key-hint.ts` | `INHERITED_API_KEY_NAMES`、`findInheritedApiKeyNames`、`inheritedApiKeyLogLine`、`createInheritedApiKeyHint`、`registerInheritedApiKeyHintHandler`（不 import electron） |
| `electron/main.ts` | `app.whenReady` 裡註冊 |
| `src/App.tsx` | 本機主視窗問一次、顯示 toast |
| `electron/preload.ts` / `src/types/electron.d.ts` | `window.electronAPI.apiKeyHint.claim()`（獨立一段，只新增） |

### 驗證

- `electron/__tests__/inherited-api-key-hint.test.ts`：名稱判斷（空值、空白、其他變數）、日誌只有名稱（不含值、末碼、長度）、只給第一個本機視窗、IPC handler、source guard（不 import electron、import 期不讀 env、main.ts 接線位置）。

## key 存放（W1 / T1148）

### 用途

使用者在 Settings → 進階 →「API 額度 key（PLAN-078）」貼上一把 Anthropic API key，主行程以 safeStorage 加密存在
`<userData>/api-credit-key.json`。之後由 W2 的「API 模式」分頁在 spawn 時取用；W1 本身**不注入**任何地方。

### 必守規則（與 CLAUDE.md「API 額度模式（PLAN-078）」節相同）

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


## CLAUDE.md 原文（T1151 移出）

T1151（2026-12-20）把 CLAUDE.md 對應小節瘦身到摘要。下列是瘦身前 CLAUDE.md 該節被改寫或移出的行，逐字保留（含 🔴 必守規則的完整原文）；CLAUDE.md 仍留每條 🔴 規則句、唯一實作位置與本檔連結。本檔上文與下列原文不一致時，以較新的上文為準，並在改功能時一起更新。

### API 額度模式（PLAN-078）

- 用途：PLAN-078（訂閱與 API 額度分流）。W0（T1147）：輸出遮罩補上互動式 claude 詢問畫面的「`sk-` 金鑰前綴 `...`（或 `…`）＋末碼」寫法（`redactTerminalSecrets` 的 `sk` 規則，末碼 4 碼以上），縮圖預覽（`outputPreview` / `textPreview`）也經遮罩；主行程偵測到繼承來的 `ANTHROPIC_API_KEY` / `ANTHROPIC_AUTH_TOKEN` 時記一行 `[api-key-hint] inherited: <名稱>`，並在第一個本機主視窗提示一次。W1（T1148）：Settings → 進階「API 額度 key」貼上 Anthropic API key，主行程以 safeStorage 加密存在 `<userData>/api-credit-key.json`；之後只有 W2 的「API 模式」分頁 / 面板在 spawn 時用它（扣 API 額度），其他分頁照舊扣訂閱，W1 只做存放與取用介面。
- 🔴 不帶 key 的輸出遮罩結果逐字不變；縮圖預覽只遮已截短的結果（T0667 上限與 150 ms flush 不改），**最後一行完整了才遮**（上一次預覽會接上新輸出再算，先遮半個值會讓剩下的漏出來）。
- 🔴 繼承 key 只提示、不去掉（`buildPtyEnv` / `sdkSpawnEnv` 不改）；日誌、IPC、畫面只有變數名稱；IPC `api-key-hint:claim` 是本機 `ipcMain.handle`（非 helper channel、不 proxied），只給第一個 `senderIsLocalWindow` 的視窗；whenReady 裡才讀 `process.env`。
- 🔴 key 只在主行程記憶體與加密檔：IPC 回傳、事件、日誌、settings.json、錯誤訊息不含 key 或任何片段（含長度、前後碼）；renderer 只在儲存時單向送一次、拿不回來；日誌只記狀態代碼。加密一律經 `electron/remote/secrets.ts` 的 async strategy，只能明文（`PlaintextStrategy`、Linux `basic_text`）時拒存，磁碟上的明文紀錄不使用。

# API 額度模式（PLAN-078）：必守原則、輸出遮罩、繼承 key 提示、key 存放

> CLAUDE.md「API 額度模式（PLAN-078）」節的完整說明。改這個功能時兩邊一起更新。
> PLAN-078 的總文件：W0（T1147）寫「必守原則」「輸出遮罩」「繼承 key 提示」三節，W1（T1148）寫「key 存放」，W2（T1153）寫「API 額度模式終端分頁」，W3（T1154）「片段 api-tab」，W4（T1155）「工作區預設」，W5（T1157）「Claude Agent 面板」；之後的工單（Batches、PLAN-079 W1 / T1165「API 額度 Worker 派工」、W2 / T1166「API 額度 Worker 包裝程式」）各自補節。

PLAN-078 讓 BAT 只在需要時對單一分頁 / 面板注入 API key（扣訂閱附送的 API 額度），其他分頁照舊扣訂閱。

## 背景

使用者想把附送的 API 額度用在 BAT 裡固定的工作，又不影響訂閱額度。研究單 T1146（D972）的結論：

- 會扣 API 額度的用法：`claude -p` 帶 key、Agent SDK 帶 key、Messages / Batches API。
- 互動式 claude 遇到 env 裡的 key 會先詢問要不要使用；詢問畫面顯示「金鑰前綴`...`最後 20 碼」，不論核准或拒用都把最後 20 碼寫進 `.claude.json`（實測 M5 / M6）。官方文件說互動式不在附送額度範圍內，但實測選「Yes」後照常回答、沒被擋。
- BAT 的 API 模式因此以 **shell 分頁**（`claude -p` / 腳本）與面板為主，**不提供帶 key 的互動式 Claude CLI**。

## 必守原則（PLAN-078，含 T1146 的修正）

1. **預設零變化**：沒有開啟 API 模式的分頁、派工、面板，env 與命令逐字不變，一律扣訂閱。唯一的派工例外（PLAN-079 W1 / T1165）：塔台明示 `--credit api` 的 `--skill ct-exec` 派工（見「API 額度 Worker 派工」）。繼承來的 `ANTHROPIC_API_KEY` / `ANTHROPIC_AUTH_TOKEN` 是既有的漏口，不在這條能防的範圍：BAT 只提示一次（見「繼承 key 提示」），**不**自動去掉，否則會改變現有使用者的行為。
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
  - W2（T1153）起：唯一呼叫者是 `main.ts` 的 PtyManager `creditEnv`，只用於 API 額度模式終端分頁（見下節「API 額度模式終端分頁」；source guard 改釘這個呼叫點）。
  - W5（T1157）起：呼叫者只有 `main.ts` 的兩個 `creditEnv`——PtyManager（API 分頁）與 ClaudeAgentManager（API 額度 Claude Agent 面板，見「Claude Agent 面板（W5 / T1157）」）；source guard 釘這兩個呼叫點。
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

## API 額度模式終端分頁（W2 / T1153）

### 用途

縮圖列「+」→「終端 ▸」子選單最後一項「終端（API 額度）」開一個 **shell 分頁**（預設 shell）。主行程只把 W1 存的 key 放進這個分頁的 shell env（`ANTHROPIC_API_KEY`），使用者在裡面跑 `claude -p`、腳本、Batches，用量扣 API 額度；其他分頁照舊扣訂閱。第一版不提供帶 key 的互動式 Claude CLI 分頁（T1146：互動式不扣附送額度，且會把 key 末 20 碼寫進 `.claude.json`）。

### 必守規則（與 CLAUDE.md「API 額度模式（PLAN-078）」節相同）

- 🔴 原則 1：沒有 `creditMode` 的分頁、所有 agent 分頁、塔台、helper / 面板派工、Claude Agent 面板，env 與啟動命令逐字不變。`applyApiCreditEnv` 只在 `spec.creditMode === 'api'` 時呼叫；沒有旗標的 `pty:create` / `pty:restart` 不會向 key store 要 key（handler 維持同步回傳）。
- 🔴 原則 2：只有旗標（`creditMode: 'api'`）會被存檔或送出——分頁、工作區存檔、`pty:create` / `pty:restart` 的參數。key 由主行程在 spawn 前經 `PtyManagerDeps.creditEnv`（main.ts 接 `apiCreditKeyStore.apiCreditEnv()`，全 electron 唯一呼叫者，source guard）取得，交給 `buildPtyEnv` 後丟掉：不存進 `PtyInstance`、不進日誌（只記 `creditMode=api` 與代碼）、不進 IPC 回傳 / 事件、不進命令列。Terminal Server 模式下 key 在送給 server 的 `pty:create` env 裡（IPC，只在記憶體），server 的 registry 不存 env。
- 🔴 原則 3：分頁標題後綴 ` · API` 經 `workspaceStore.setAutoTitle`（使用者改名後不動）；縮圖與主面板標題列有固定顏色的「API」徽章（`ApiCreditBadge`，`API_CREDIT_BADGE_COLOR`，各主題相同）。
- 🔴 不建立、不退回一般分頁的情況（`pty:create` 回 `{ ok: false, created: false, code }`，renderer 移除剛加的分頁並 toast）：
  - `API_KEY_UNAVAILABLE`：沒有可用的 key（未設定、解密失敗、明文拒存）。
  - `AUTH_TOKEN_INHERITED`（Q-1 / D990）：新 shell 會繼承到非空的 `ANTHROPIC_AUTH_TOKEN`（主行程 `process.env`，Terminal Server 同源；或工作區 / 全域環境變數），它的優先順序高於 key。畫面請使用者移除該變數並重開 BAT。日誌只記變數名稱。
  - `API_MODE_LOCAL_ONLY`：不是本機視窗——遠端 profile 視窗的 proxied `pty:create` / `pty:restart` 在 main.ts 轉送前就拒絕（`creditModeProxyRefusal`），key 不送到遠端主機；RemoteServer 連線、helper 權杖、headless bat-server（沒有 `creditModeLocal`）也拒絕。`buildHeadlessHelperEnv` 不動。
- 🔴 ⏻ 重啟與 Terminal Server recovery 保留 API 模式（同一個 key 來源）：`restart` 沿用 `PtyInstance.creditMode`（或 renderer 帶來的旗標）並重新取 key；取不到 / 有 AUTH_TOKEN → 拒絕且**不殺掉正在跑的 shell**，`pty:restart` 回 `{ ok: false, created: false, code }`（而不是 `false`，renderer 不會改建一般分頁）。recovery 重建時取一次 key；取不到 → 該分頁不重建（`pty:exit`），一般分頁照舊重建。
- 新 PTY 一律經 `createPtyWithReplay` / `restartOrCreatePty`；env 只在 `PtyManager.buildPtyEnv()` 組裝（key 在 customEnv / locale / 繼承 env 之上；`helperEnv` 只有 `BAT_*`）；Linux fd guard、BUG-239 env 清除、`claudeUpdateGuardEnv` 不變。

### BAT 重開、Terminal Server 存活

shell 本身的 env 還在。主行程的 `creditMode` 由 renderer 在接回時的冪等 `pty:create`（分頁存檔的旗標，`creditModeCreateFields`）補回 `PtyInstance`，之後的 ⏻ / recovery 照上面的規則。選這個做法而不是比照 `WorkerLaunchPersistence` 以「旗標＋pid」另存一檔：旗標本來就是分頁的屬性、已隨工作區存檔，接回時 renderer 本來就會送這次冪等 create（T0111 / T0525 同樣這樣補 `customEnv` / `agentPreset`），不需要新的檔案與 pid 比對；冪等 create 不 spawn，所以不需要 key。

### 互動式 claude 的詢問畫面

API 分頁裡出現 claude 的「Detected a custom API key … Do you want to use this API key?」時，該視窗顯示一次 toast：互動式 claude 不扣附送額度、建議選 No、選 Yes 會把 key 末 20 碼寫進 `.claude.json`、要扣 API 額度請用 `claude -p`。🔴 只讀 `pty:output`（與 xterm 收到的相同），不寫 PTY、不回答、不攔截；每個分頁每個視窗一次。標記字串 `CLAUDE_CUSTOM_API_KEY_PROMPT_MARKERS`（兩個都要出現），claude 改字串時同步改此常數與測試。

### 唯一實作

| 位置 | 內容 |
|---|---|
| `src/lib/credit-mode.ts` | 旗標判斷（`normalizeCreditMode` / `isApiCreditTerminal` / `creditModeCreateFields`）、拒絕代碼、`applyApiCreditEnv`、`hasAuthToken`、`creditModeProxyRefusal`、標題後綴與徽章常數、claude 詢問畫面比對（`ClaudeApiKeyPromptWatcher`）。main 與 renderer 共用，不 import electron / DOM |
| `src/types/index.ts` | `TerminalInstance.creditMode` / `CreatePtyOptions.creditMode`、代碼 `API_MODE_LOCAL_ONLY` / `API_KEY_UNAVAILABLE` / `AUTH_TOKEN_INHERITED` |
| `electron/pty-manager.ts` | `PtyManagerDeps.creditEnv`、`resolveCreditEnv`、`creditSpawnRefusal` / `creditRestartRefusal`、`CreditModeRefusedError`、`buildPtyEnv` 的注入、`create` / `restart` / recovery |
| `electron/handlers/pty.ts` | `creditModeRefusalOf`、`pty:create` / `pty:restart` 的本機檢查與取 key、`PtyHandlerDeps.creditModeLocal` |
| `electron/main.ts` | `creditEnv` 接線、`creditModeLocal: true`、proxied 路由的拒絕 |
| `src/lib/pty-replay.ts` | `restartOrCreatePty` 帶旗標、拒絕不改建一般分頁；拒絕代碼通知 `onPtyCreateRefused` |
| `src/stores/workspace-store.ts` | `addTerminal(..., { creditMode })`、存檔 / 載入 |
| `src/components/useApiCreditTerminal.ts` | 選單可用性、拒絕提示、詢問畫面提示 |
| `src/components/WorkspaceView.tsx` / `ThumbnailBar.tsx` / `TerminalThumbnail.tsx` / `MainPanel.tsx` / `ApiCreditBadge.tsx` | 接線與畫面；字串 `apiCreditTab.*`（三語） |

### 日誌

- 主行程：`[PtyManager] pty:create <id> → Terminal Server creditMode=api`、`Created terminal using node-pty creditMode=api`、`pty:create REFUSED id=<id> creditMode=api — API credit key unavailable | ANTHROPIC_AUTH_TOKEN is set (it would win over the key)`、`pty:restart REFUSED …（the running shell is kept）`、`recovery: PTY <id> creditMode=api — …, not rebuilt`、`[pty] pty:create|pty:restart id=<id> creditMode=api refused: API_MODE_LOCAL_ONLY`。
- renderer：`[credit-mode] add terminal=<8> ok=… code=…`、`[credit-mode] pty refused terminal=<8> code=…`、`[credit-mode] claude custom API key prompt seen terminal=<8> (hint shown)`。
- 🔴 不記 key、長度、前後碼，也不記 `ANTHROPIC_AUTH_TOKEN` 的值。

### 已知限制

- `ANTHROPIC_AUTH_TOKEN`：不從分頁 env 拿掉而是拒絕建立（Q-1）。Terminal Server 的 `buildServerPtyEnv` 先放 server 自己繼承的 env 再疊主行程送來的 env，主行程刪掉的鍵會被補回；改 server 協定需要 W6 真實升級驗收，不值得為這個少見情況做。
- key 在 API 分頁的 process env 裡，同一個使用者的其他程式讀得到（原則 2 補充）；分頁裡的子程式（含使用者手動開的互動式 claude）都會看到 key。
- 接回（BAT 重開、server 存活）的 API 分頁在 Settings 清除 key 後仍帶著舊 key 執行，直到它結束或 ⏻（⏻ 會被拒絕並保留它）。
- 詢問畫面提示只看文字樣式，claude 改字串就偵測不到（不影響任何行為，只是少一次提示）；每個視窗各提示一次。
- 遠端 profile 視窗與 headless 沒有 API 分頁（設計如此）。

### 使用提示（A-51 實機，2026-12-20）

- **確認用的是 key**：`--output-format json` 只回最終結果，沒有 `apiKeySource`；要看它用 `claude -p --output-format stream-json --verbose "OK"`（開頭 `system/init` 訊息）。claude 啟動時印出「claude.ai connectors are disabled because ANTHROPIC_API_KEY … takes precedence over your claude.ai login」也代表正在用 key。
- **成本**：沒指定模型時用預設模型（實測 Opus 5.5），而且在 repo 根目錄執行會一併載入 CLAUDE.md、git 狀態等脈絡：實測一個「OK」快取寫入 111,771 tokens、`total_cost_usd` 約 0.56。批次與重複工作建議加 `--model claude-haiku-5-5`（或 `claude-sonnet-5-5`），並在沒有大型 CLAUDE.md 的目錄執行（T1146 以 Haiku 在空目錄實測約 USD 0.003～0.004 一次）。片段 api-tab 的內容可以直接寫進這些參數。

### 驗證

- `electron/__tests__/api-credit-pty.test.ts`：沒有旗標時 env 與沒有 key 來源的 manager 完全相同；有旗標才有 key（node-pty、Terminal Server）；Windows 大小寫；沒有 key / 繼承或自訂 AUTH_TOKEN（Windows 大小寫、空白值）拒絕且不 spawn、不發權杖；⏻ 保留與拒絕時不殺 shell；接回後冪等 create 補旗標；recovery 重建帶 key、沒有 key 不重建；handler 的本機檢查（RemoteServer 連線、helper、headless）、取 key 時機、未知旗標值；main.ts proxied 路由的拒絕位置（source guard）；🔴 所有日誌、handler 回傳、`PtyInstance` 不含假 key 任何 8 碼片段。
- `electron/__tests__/api-credit-key.test.ts`：source guard 改為「`apiCreditEnv()` 只有 main.ts 的 `creditEnv` 一個呼叫者」。
- `src/lib/__tests__/credit-mode.test.ts`、`credit-mode-store.test.ts`：旗標、標題、env、`hasAuthToken`、請求判斷、詢問畫面比對、`restartOrCreatePty` 帶旗標與拒絕、存檔 / 載入只有旗標。
- `src/components/__tests__/api-credit-terminal-tab.test.tsx`：選單項目（位置、停用原因、點擊）、徽章、`useApiCreditTerminal`（原因、遠端視窗、拒絕 toast＋分頁提示、詢問畫面只提示一次且不寫 PTY）、三語鍵一致。

## 片段 api-tab（W3 / T1154）

### 用途

片段（`electron/snippet-db.ts`）多一種雙擊動作 `api-tab`「在新的 API 額度分頁執行」：雙擊時在片段面板所在的工作區開一個**新的** API 額度分頁（W2 的路徑），shell 建好後把片段內容＋Enter 打進這個新分頁。給經常重複的 `claude -p` / 腳本工作一鍵執行。

### 必守規則

- 🔴 一律開新的 API 分頁（`creditMode: 'api'`，經 `createPtyWithReplay`），**絕不**寫進目前分頁或任何其他分頁；片段內容經 `sendLaunchCommand`（`holdInputUntilLaunch: true`，T0951 launch 保留）寫入＋`\r`，PTY 建好前使用者的按鍵排在命令之後。`autoExecute` 對 `api-tab` 不適用（一定執行）。
- 🔴 W2 的拒絕照樣適用：`checkBeforeAdd` 不過（沒有 key、遠端視窗）→ toast、不建分頁、不呼叫 `pty:create`；主行程拒絕（`API_KEY_UNAVAILABLE` / `AUTH_TOKEN_INHERITED` / `API_MODE_LOCAL_ONLY`）→ 移除剛加的分頁、toast（沿用 W2 文字），不退回一般分頁、內容不送到任何分頁。`pty:create` 回 `created: false`（不會發生在新 id 上）→ `releaseLaunchHold`、不送。
- 🔴 既有動作（`terminal` / `agent` / `clipboard` / `edit`、沒有 `action` 的舊片段 = `terminal`）行為與徽章逐字不變；不認得的動作仍開編輯視窗（`snippetDoubleClickAction`）。舊版 BAT 讀到 `api-tab` 走的就是這個 fallback（開編輯視窗、不送出），測試以 T1154 前的分派邏輯釘住。`snippet:*` channel 仍只在本機（`ALWAYS_LOCAL`），沒有新增 IPC：面板 → 工作區畫面只用同一視窗的 window 事件。
- 🔴 編輯視窗：動作選 `api-tab` 時多一行說明；內容第一個字是 `claude`（含 `.exe` / `.cmd`）且沒有 `-p` / `--print` / `--print=` → 多一行提示「互動式 claude 不扣附送額度」（`isInteractiveClaudeSnippet`），**只提示、不擋存檔**。
- 🔴 遠端 profile 視窗：`api-tab` 片段在清單中淡化並以 tooltip 顯示「僅限本機視窗」，編輯視窗在動作下方顯示同一句；雙擊仍交給工作區畫面，由 `checkBeforeAdd` toast 原因並不建分頁（同 W2）。
- 🔴 日誌只記分頁 id 前 8 碼、代碼與 `snippet=api-tab`，不記片段內容。不讀、不用真實 key（測試沒有用到 key）。

### 流程

1. `SnippetSidebar` 雙擊 → `snippetDoubleClickAction(snippet.action) === 'api-tab'` 且有 `workspaceId` → `requestSnippetApiTab(workspaceId, content)` 發 window 事件 `bat:snippet-api-tab`（`SNIPPET_API_TAB_EVENT`，`detail` = `{ workspaceId, content }`）；沒有 `workspaceId` → 開編輯視窗。面板本身對 `api-tab` 不呼叫 `pty.write` / `onPasteToTerminal` / `onSendToAgent`。
2. 同視窗內 `workspace.id` 相符的 `WorkspaceView` 收事件（`parseSnippetApiTabRequest` 檢查形狀、內容非空白）→ 切到「終端」分頁 → `handleAddApiCreditTerminal(content)`。兩個片段面板入口（WorkspaceView 自己的片段分頁、App.tsx 的 docked 面板）都走這條，所以 App.tsx 不需要改。
3. `openApiCreditTab`（`src/components/apiCreditTab.ts`）：`checkBeforeAdd` → `addTerminal(..., { creditMode: 'api' })`＋` · API` 標題（`setAutoTitle`）＋聚焦 → `createPtyWithReplay({ ..., creditMode: 'api', holdInputUntilLaunch: true })` → 成功且 `created` → `sendLaunchCommand(id, snippetApiTabLaunchCommand(content))`（去掉結尾換行後加一個 `\r`）。W2「+」選單也呼叫同一個函式（不帶 `launch`：不加 `holdInputUntilLaunch`、不送任何東西，與 T1153 相同）。

### 唯一實作

| 位置 | 內容 |
|---|---|
| `src/lib/credit-mode.ts`「snippet action api-tab」段 | `SNIPPET_API_TAB_ACTION`、`SNIPPET_API_TAB_EVENT`、`parseSnippetApiTabRequest`、`snippetApiTabLaunchCommand`、`isInteractiveClaudeSnippet` |
| `src/components/apiCreditTab.ts` | `openApiCreditTab`：開 API 分頁（W2 的步驟自 WorkspaceView 移出，行為不變）＋片段的 launch |
| `src/components/SnippetPanel.tsx` | `snippetDoubleClickAction`、`requestSnippetApiTab`、編輯視窗選項與提示、遠端停用顯示 |
| `src/components/WorkspaceView.tsx` | 事件接收（只收自己的 `workspace.id`）、`handleAddApiCreditTerminal(launch?)` |
| `electron/snippet-db.ts` | `SnippetAction` 加 `'api-tab'`（存取不檢查值，與既有動作相同） |

字串：`snippets.runInApiTab` / `runInApiTabHint` / `apiTabInteractiveClaudeHint`（三語）；遠端原因沿用 `apiCreditTab.disabledRemote`。

### 已知限制

- 片段內容原樣送出（多行內容由 shell 逐行執行，與既有「貼到終端」相同）；BAT 不解析、不改寫命令。
- 互動式 claude 提示只看第一個字與 `-p` / `--print` 參數，`npx claude`、經別名或腳本啟動的 claude 不提示。
- 事件只在同一個視窗內傳遞：detached 視窗的片段面板開在該 detached 視窗自己的工作區畫面。
- 舊版 BAT 打開 `api-tab` 片段的編輯視窗時，動作下拉選單沒有這個選項（畫面顯示第一項），但不改動作就存檔會保留 `api-tab`。

### 驗證

- `src/components/__tests__/snippet-api-tab.test.tsx`：輔助函式（launch 命令、事件 detail、互動式 claude 判斷）；`snippetDoubleClickAction` 與 T1154 前分派邏輯的 fallback；`SnippetSidebar` 雙擊 `api-tab` 只發事件（不寫 PTY、不貼上、不送 agent）、舊動作與徽章不變、未知動作開編輯視窗、遠端視窗淡化與原因、編輯視窗選項 / 說明 / 互動式 claude 提示的顯示條件、存檔帶 `action: 'api-tab'`；`openApiCreditTab` 建新 API 分頁＋launch hold＋只送新分頁、三種拒絕都移除分頁且不送、`checkBeforeAdd` 不過不建立、「+」選單路徑與 W2 相同、`created: false` 釋放 hold；source guard（WorkspaceView 接收事件、`snippet:*` 仍 `ALWAYS_LOCAL`、三語鍵）。
- `electron/__tests__/snippet-db-api-tab.test.ts`：建立 / 更新 / 重新載入保留 `api-tab`，舊片段補 `terminal` 不變。
- 實機（隔離實例＋隔離 userData、假 key）：見 T1154 回報區。

## 工作區預設（W4 / T1155）

### 用途

專門跑批次 / `claude -p` 的工作區可在「工作區設定 → API 額度」勾選「「+」→「終端」預設開 API 額度分頁」（`Workspace.defaultCreditMode: 'api'`）。之後該工作區從縮圖列「+」選單手動開的一般終端，預設就是 W2 的 API 額度分頁。其他入口一律不變。

### 必守規則（與 CLAUDE.md「API 額度模式（PLAN-078）」節相同）

- 🔴 塔台、agent 分頁、所有派工、還原、片段不讀它（source guard），開不了不退回一般分頁。
- 只影響一個入口：該工作區「+」選單（含縮圖列空白處右鍵開的同一個選單）裡的「終端」。以下一律不受影響：
  - 「以塔台開啟 Claude / Antigravity」（`launchRole: 'tower'`）；
  - 所有 agent 分頁（Claude CLI、Codex、Claude Agent 面板…）；
  - helper 派工：主行程不讀這個欄位，`electron/**` 裡沒有它；
  - 面板「▶ 執行」派工：`ControlTowerDispatchInput.creditMode?: never`（`src/utils/control-tower-launch.ts`），兩種 payload 都不帶 credit mode；
  - 還原已存分頁（BAT 重開、⏻）：以分頁自己的 `creditMode` 為準（`creditModeCreateFields(terminal)`）；
  - 片段（W3）：用自己的 action，不看工作區預設；
  - 工作區沒有分頁時的「新增終端」按鈕、新工作區自動建立的預設終端：照舊開一般終端（不是「+」選單）。
- 只存旗標（`'api'`），不存 key；`setWorkspaceDefaultCreditMode` 每次變更立即 `save()`（比照 `setWorkspaceDefaultAgent`）。detached 視窗唯讀：勾選框停用、不寫入（`workspace:save` 從 detached 視窗只合併分頁清單）。
- 讀取一律經 `workspaceDefaultCreditMode`（`'api'` 以外的值一律當成沒有設定），不在 consumer 內聯。

### 「+」選單

| 工作區設定 | 「終端 ▸」本身 | 子選單 |
|---|---|---|
| 沒設定（預設） | 開一般終端（與 W2 相同） | 各 shell …、最後「終端（API 額度）」（與 W2 相同） |
| 預設 API | 開 API 額度分頁；名稱旁有「API」徽章 | 第一項「終端（API 額度）」標「預設」，第二項「終端（一般 / 訂閱）」，之後各 shell |

不會無聲退回：預設 API、但 API 分頁開不了（沒有 key、key 無法解密、遠端視窗、繼承 `ANTHROPIC_AUTH_TOKEN`）時：
- 子選單的「終端（API 額度）」停用並顯示原因（仍標「預設」）；
- 點「終端 ▸」本身走同一個 `handleAddApiCreditTerminal`：先 `checkBeforeAdd` 以 toast 說明原因、不建立分頁；主行程拒絕（`AUTH_TOKEN_INHERITED` 等）時移除剛加的分頁並 toast（W2 規則）。
- 要一般終端請明確選「終端（一般 / 訂閱）」或任一 shell。

### 唯一實作

| 位置 | 內容 |
|---|---|
| `src/types/index.ts` | `Workspace.defaultCreditMode?: 'api'` |
| `src/lib/credit-mode.ts` | `workspaceDefaultCreditMode`（獨立一段，W2 段落不動） |
| `src/stores/workspace-store.ts` | `setWorkspaceDefaultCreditMode` |
| `src/components/WorkspaceEnvDialog.tsx` | 勾選框（`data-testid="workspace-default-credit-mode"`）；沒傳 callback 時直接呼叫 store（`App.tsx` 不必改），`readOnly` 時不寫 |
| `src/components/WorkspaceView.tsx` | 唯一讀取點：傳給 `ThumbnailBar` 的 `apiCreditTerminal.isDefault` |
| `src/components/ThumbnailBar.tsx` | 依 `isDefault` 決定「終端 ▸」本身開哪一種、子選單順序與「終端（一般 / 訂閱）」項目（`data-add-menu="terminal" / "api-credit-terminal" / "plain-terminal"`）；字串 `workspaceCreditDefault.*`（三語） |

### 已知限制

- 設定是工作區層級、不分視窗；遠端 profile 視窗的工作區勾了也只會看到停用的 API 項目（API 分頁只適用本機視窗）。
- 目前手動開一般終端只有「+」選單與空工作區的「新增終端」按鈕（後者不套用，T1155 範圍只到「+」選單）；日後新增入口（例如快捷鍵）時，要決定是否套用並更新本節與 source guard。

### 驗證

- `src/lib/__tests__/credit-mode-workspace-default.test.ts`：查找函式只認 `'api'`；store 只改目標工作區、立即存檔、存檔 / 載入保留、另一個工作區不受影響、新分頁（含塔台、agent）不因工作區預設帶旗標；source guard：`defaultCreditMode` 只出現在型別、查找函式、store setter，`workspaceDefaultCreditMode(` 只在 `WorkspaceView` 的 `apiCreditTerminal` prop 與設定對話框，塔台 / 派工 / 還原路徑不要求 API 分頁，面板派工 `creditMode?: never`，`electron/**` 不讀。
- `src/components/__tests__/workspace-credit-default.test.tsx`：預設 API 時「終端 ▸」本身開 API、子選單順序與「預設」標記、「終端（一般 / 訂閱）」開一般終端；不可用時停用並顯示原因、點本身不改開一般終端；沒設定時與 W2 相同；設定對話框的勾選、預設經 store、detached 唯讀；三語鍵一致。

## Claude Agent 面板（W5 / T1157）

### 用途

縮圖列「+」選單在「Claude Agent」後面多一項「Claude Agent（API 額度）」：開一個 Claude Agent 面板（`claude-code`，Agent SDK），只有這個面板的 SDK 程序帶 W1 存的 key（`ANTHROPIC_API_KEY`），用量扣 API 額度；其他分頁與面板照舊扣訂閱。官方說明附送 API 額度涵蓋 Agent SDK（用連結組織的 key 時），互動式 Claude Code 不在範圍內（T1146〈A2〉），所以「想對話又要扣附送額度」用這個面板。

### 階段一實測（假 key，2026-12-20）

在 repo 外的暫存目錄以 repo 內的 `@anthropic-ai/claude-agent-sdk` `0.3.331`＋內嵌 `@anthropic-ai/claude-code` `2.1.331`（`bin/claude.exe`）跑最小腳本：`query()` 的 `options.env` 放執行期組字串的**假 key**，`CLAUDE_CONFIG_DIR` / `HOME` / `USERPROFILE` 指向暫存目錄（不讀寫使用者資料夾的 `.claude` / `.claude.json`），去掉繼承的 `CLAUDE*` / `ANTHROPIC_*`，模型 `claude-haiku-5-5`、`maxTurns: 1`。

| 項目 | 結果 |
|---|---|
| ① `apiKeySource` | `system/init` 訊息與 `accountInfo()` 都是 `ANTHROPIC_API_KEY`；`accountInfo()` = `{ tokenSource: 'none', apiKeySource: 'ANTHROPIC_API_KEY', apiProvider: 'firstParty' }`（沒有 email / organization） |
| ② 互動式詢問 | 沒有：2.5 秒內以 401 結束，沒有停在「要不要用這把 key」 |
| ③ key 片段寫入 | 沒有：暫存 config 下所有檔案（`.claude.json`、其備份、session `projects/…/*.jsonl`、模型目錄快取、plugin store）都不含假 key 的任何 8 碼片段、也不含末 20 碼；`.claude.json` 沒有 `customApiKeyResponses` |
| ④ 失敗形狀 | assistant 訊息 `error: 'authentication_failed'`、文字 `Invalid API key · Fix external API key`；`result` 為 `subtype: 'success'`、`is_error: true`、`api_error_status: 401`、`total_cost_usd: 0`；`query()` 之後丟出 `Claude Code returned an error result: Invalid API key · Fix external API key`。stderr 是空的。面板照既有路徑顯示（assistant 文字＋`claude:error`），不另外處理 |

與互動式 claude（T1146 M5 / M6：會詢問、把末 20 碼寫進 `.claude.json`）不同，SDK 路徑兩者都沒有，所以 W5 直接以 env 注入。

### 必守規則（與 CLAUDE.md「API 額度模式（PLAN-078）」節相同）

- 🔴 原則 1：沒有旗標的 Claude Agent 面板、所有終端分頁、塔台、派工的 spawn env 與命令逐字不變。`sdkSpawnEnv(runtime, { electronRunAsNode, apiKey })` 不帶 `apiKey` 時結果與 T1157 前完全相同（`ELECTRON_RUN_AS_NODE`、`CLAUDE_CODE_ENABLE_TODO_TOOLS`、`DISABLE_UPDATES`、BUG-239 的清除都不變）；`apiKey` 只在 API 額度面板的 `runQuery` / `forkSession` 傳入，`getSupportedModels`（只讀模型清單、不發模型請求）永遠不帶。沒有旗標的面板不會向 key store 要 key。
- 🔴 key 只放進該次 query 的 SDK spawn `options.env`，**絕不**寫全域 `process.env`（T0814 規則）；繼承來的 `ANTHROPIC_API_KEY`（Windows 任何大小寫）先拿掉再放這把（`applyApiCreditEnv`）。
- 🔴 原則 2：key 只由主行程經 `ClaudeAgentManagerDeps.creditEnv`（main.ts 接 key store，`creditEnv` 的第二個呼叫者）在**每次 query 前**取得，用完即丟：不存進 session、不進日誌（只記 `creditMode=api` 與代碼）、不進 IPC 參數 / 回傳 / 事件、不進存檔與 session 歷史。API 面板的 stderr、錯誤訊息、錯誤堆疊在記錄或送出前先把 key 換成 `[REDACTED:api-credit-key]`（實測 CLI 不會印出 key，這只是保險）。
- 🔴 原則 3：分頁標題後綴 ` · API`（`setAutoTitle`）、縮圖與標題列的「API」徽章（沿用 W2 的 `isApiCreditTerminal`）；面板模型列另有「API」徽章、`apiKeySource`（`accountInfo()` 的值，`panelApiKeySourceLabel` 只接受短標籤；取不到或形狀不對就不顯示，不猜）與一行成本提示「API 額度模式依用量計費，批次建議 Haiku / Sonnet」（不改預設模型）。
- 🔴 拒絕與不退回（代碼沿用 W2）：
  - 開始 / 續接時（`claude:start-session` / `claude:resume-session` 帶旗標）：遠端連線（RemoteServer client）、helper、沒有 key 來源的主機（headless：`creditModeLocal` 沒設）→ `API_MODE_LOCAL_ONLY`；繼承到非空 `ANTHROPIC_AUTH_TOKEN` → `AUTH_TOKEN_INHERITED`；沒有可用 key → `API_KEY_UNAVAILABLE`。回 `{ ok: false, code }`，**不建立 session**。遠端 profile 視窗的請求在 main.ts proxied 路由轉送前就拒絕（`panelCreditModeProxyRefusal`），key 不送到遠端主機。
  - renderer：從未對話過的面板（沒有 `sdkSessionId`，例如剛從「+」開的）直接移除；有對話紀錄的面板（BAT 重開後還原）保留、不啟動、面板內顯示原因。兩者都 toast。**不會**改用一般面板。
  - 每次 query 前再檢查一次（key 中途被清除、`ANTHROPIC_AUTH_TOKEN` 出現）：不送出、清掉該面板排隊的訊息、`claude:error` 送 `panelCreditErrorText(code)`，面板顯示翻譯後的「訊息未送出（不會改扣訂閱）」；fork 同樣不執行（回 null）。
- 🔴 續接、`/resume`、⏻ / 休眠、BAT 重開後的同一面板維持 API 模式：renderer 只存旗標（`TerminalInstance.creditMode`），每次 start / resume 都帶；主行程另以 session id 記住 API 面板（`apiCreditSessions`，resume / reset 重建 session 物件時不會掉，只有 `disposeSession` 移除）。fork 出來的新面板也是 API 面板（旗標＋標題）。

### IPC 形狀（只多旗標，不多 channel）

| channel | 旗標位置 | 沒有旗標時 |
|---|---|---|
| `claude:start-session` | 第 2 個參數 options 的 `creditMode: 'api'` | options 原樣（renderer 不加這個鍵） |
| `claude:resume-session` | 第 14 個參數（index `PANEL_RESUME_CREDIT_ARG` = 13）`{ creditMode: 'api' }` | preload 不送這個參數，參數個數與 T1157 前相同 |

handler 對其他值（例 `'API'`）一律當成沒有旗標；codex preset 不看旗標。拒絕的回答 `{ ok: false, code }`（`isPanelCreditRefusal`）。

### 唯一實作

| 位置 | 內容 |
|---|---|
| `src/lib/credit-mode.ts`「Claude Agent panel」段 | `API_CREDIT_PANEL_PRESET`、`PANEL_RESUME_CREDIT_ARG`、`panelCreditStartFields` / `panelCreditResumeArgs`、`requestsPanelCreditMode` / `panelCreditModeProxyRefusal`、`isPanelCreditRefusal`、`panelCreditErrorText` / `panelCreditRefusalCodeOf`、`panelApiKeySourceLabel`（W2 段落不動） |
| `electron/claude-agent-manager.ts` | `sdkSpawnEnv` 的 `apiKey`、`ClaudeAgentManagerDeps.creditEnv`、`apiCreditSessions`、`resolvePanelCredit` / `panelCreditRefusal`、`runQuery` / `forkSession` 的取 key 與拒絕 |
| `electron/handlers/claude.ts` | `claude:start-session` / `claude:resume-session` 的旗標與檢查（`creditModeRefusalOf` 沿用 W2）、`ClaudeHandlerDeps.creditModeLocal` |
| `electron/main.ts` | Claude deps 的 `creditEnv`、`creditModeLocal: true`、proxied 路由的拒絕 |
| `electron/preload.ts` / `src/types/electron.d.ts` | `startSession` options 的 `creditMode`、`resumeSession` 第 14 個參數、`getAccountInfo` 的 `apiKeySource` |
| `src/components/apiCreditPanel.ts` | `openApiCreditPanel`（「+」選單）、`reportPanelCreditRefused` / `onPanelCreditRefused` |
| `src/components/ClaudeAgentPanel.tsx` | start / resume / `/resume` / fork 帶旗標、拒絕處理、模型列的徽章 / `apiKeySource` / 成本提示、「未送出」訊息 |
| `src/components/ThumbnailBar.tsx` / `WorkspaceView.tsx` / `useApiCreditTerminal.ts` | 選單項目（`data-add-menu="api-credit-agent-panel"`，可用性同 W2）、接線、拒絕 toast；字串 `apiCreditPanel.*`（三語） |

### 日誌

- 主行程：`[Claude] session=<8> creditMode=api`（標記）、`[Claude] runQuery: … creditMode=api`、`[Claude] session=<8> creditMode=api refused: <代碼> — <原因>`、`[claude] claude:start-session|claude:resume-session session=<8> creditMode=api refused: <代碼>`、`[claude] <channel> creditMode=api refused for a remote profile window: API_MODE_LOCAL_ONLY`、`[forkSession] … creditMode=api` / `refused: <代碼>`。
- renderer：`[credit-mode] add panel=<8>`、`[credit-mode] panel refused panel=<8> code=<代碼> removed=<true|false>`。
- 🔴 不記 key、長度、前後碼，也不記 `ANTHROPIC_AUTH_TOKEN` 的值。

### 已知限制

- key 在 API 面板的 CLI 程序 env 裡，CLI 起的子程序（Bash 工具執行的命令等）都看得到（與 W2 相同，env 注入本來的限制）。
- 模型清單（`getSupportedModels`）以訂閱登入的 CLI 讀取（不發模型請求、不花額度），清單可能與 API key 能用的模型不同；選到 key 不能用的模型時 API 會回錯誤。
- 階段一以暫存 config 實測；使用者真實 config（已有 OAuth 登入）下 key 優先、`apiKeySource` 顯示 `ANTHROPIC_API_KEY` 由真 key 實機步驟確認（T1157 回報區）。
- 面板模型列的 `apiKeySource` 在第一次 query 收到 `system/init` 後才有（之前不顯示）。
- 遠端 profile 視窗與 headless 沒有 API 額度面板（設計如此）。

### 驗證

- `electron/__tests__/api-credit-panel.test.ts`：`sdkSpawnEnv` 不帶 `apiKey` 時與 T1157 前的公式逐字相同（三種 runtime × fallback）、帶 `apiKey` 時只有 spawn env 有 key 且蓋過繼承值、`process.env` 不變；manager：一般面板不要 key、env 不變（含 fork），API 面板每次 query 前取 key、只進該 query；沒有 key / key 來源丟例外 / 繼承 AUTH_TOKEN / headless → 不呼叫 SDK、`claude:error` 帶代碼；resume（不帶旗標）/ reset 後仍帶 key、dispose 移除；fork 帶 key、沒有 key 不 fork；handler：一般請求參數原樣、API 請求檢查後帶旗標、五種拒絕都不建立 session、未知旗標值走一般路徑；source guard（`apiKey` 只在條件式傳入、`getSupportedModels` 不帶、不寫 `process.env.ANTHROPIC_API_KEY`、proxied 路由的拒絕位置、headless 沒有 key 來源、preload 的參數位置）；🔴 日誌、事件、session 狀態不含假 key 任何 8 碼片段。
- `electron/__tests__/api-credit-key.test.ts`：source guard 改為「`apiCreditEnv()` 只有 main.ts 的兩個 `creditEnv`（PtyManager、ClaudeAgentManager）」。
- `src/components/__tests__/api-credit-panel.test.tsx`：純函式（旗標、proxied 拒絕、錯誤文字往返、`apiKeySource` 標籤）、選單位置（Claude Agent 之後；沒列 Claude Agent 時在最後；舊式選單）、停用原因、沒有 prop 時選單不變；`openApiCreditPanel`（檢查不過不建立、旗標＋標題＋聚焦、存檔只有旗標）；`reportPanelCreditRefused`（從未對話的移除、有對話的保留、listener）；hook 只 toast 自己工作區；三語鍵一致；`ClaudeAgentPanel` source guard（start / resume / `/resume` / fork 帶旗標、標頭項目只給 API 面板、「未送出」訊息翻譯）。
- 實機（隔離實例＋隔離 userData、假 key）：見 T1157 回報區。

## API 預整理（T1159）

### 用途

開發者工具 `tools/api-prep/`（不進安裝檔：`package.json` `build.files` 只收 `dist/`、`dist-electron/`、`node_modules/` 白名單與圖示）：把「讀資料、篩日誌、整理背景」這類前置工作交給便宜模型，在 API 額度分頁以 `claude -p` 做成摘要檔，塔台與 Worker 之後只讀摘要。五個用例：`workorder`（工單開工前盤點）、`logs`（PLAN-067 日誌預篩）、`release-notes`（更版重點初稿）、`summarize`（多份文件 / 決策範圍批次摘要，多份時走 Message Batches API 半價）、`review`（收單前 diff 預審）。給使用者的學習指南（含每個用例的片段設定步驟、花費估計、常見錯誤）：[docs/api-prep-guide.md](../api-prep-guide.md)。

### 必守規則

- 🔴 只花 API 額度：真跑前檢查 `ANTHROPIC_API_KEY`（沒有 → 印「請在 API 額度分頁執行（或加 --allow-subscription）」、exit 4）；以 `claude -p --output-format stream-json --verbose` 讀 `system/init` 的 `apiKeySource`，不是 `ANTHROPIC_API_KEY` 就立即結束 claude、不寫結果（exit 5）。
- 🔴 key 不印、不寫檔、不放命令列：`claude -p` 從 env 繼承；Batches 只放在請求標頭；錯誤訊息與 `.meta.json` 不含 key。
- 🔴 控制成本：材料經 stdin 交給 `claude -p`，在暫存空目錄執行，加 `--bare`（只認 API key、不載 CLAUDE.md / hooks / 外掛）、`--tools ""`（沒有工具）、`--system-prompt-file`、`--no-session-persistence`、`--strict-mcp-config`、`--max-budget-usd`；預設 `claude-haiku-5-5`（`release-notes`、`review` 預設 `claude-sonnet-5-6`，T1172 前為 `claude-sonnet-5-5`）；送出前估算輸入 token，超過 `--max-input-tokens`（預設 150,000）就停（exit 3）；每個用例都有 `--dry-run`。`--allow-subscription` 時不加 `--bare`（要能用登入）。
- 🔴 產出只寫 `<repo>/.api-prep/<YYYYMMDD-HHMMSS>-<用例>.md`＋同名 `.meta.json`（`.gitignore` 擋住），不寫追蹤檔；`summarize` 的決策範圍只產草稿，不改決策日誌。
- 🔴 送出的材料一律經遮罩（`redactSecrets` 是 `redactTerminalSecrets` 的 JS 複本，T1162 起在 `scripts/_bat-batches.mjs`、`tools/api-prep/lib/redact.mjs` 只轉出；`redact.test.mjs` 以相同樣本比對兩者；改遮罩規則時先改 `src/lib/terminal-output-redaction.ts` 再同步複本），家目錄換成 `<使用者資料夾>`。`logs` 只送本機統計與每類最多 3 行遮罩後的樣本。

### 唯一實作

| 位置 | 內容 |
|---|---|
| `tools/api-prep/run.mjs` | 入口、說明、用例分派、結束碼 |
| `tools/api-prep/lib/common.mjs` | 參數、token / 花費估算、工單 frontmatter、`buildPrompt`、`claudeArgs`、`runClaude`、`.api-prep/` 輸出 |
| `tools/api-prep/lib/pipeline.mjs` | 單一提示的流程（dry-run、上限、執行、寫檔） |
| `tools/api-prep/lib/batches.mjs` | 轉接 `scripts/_bat-batches.mjs`（T1162 起的 Batches 唯一實作：建立、輪詢 ≥ 30 s、取結果、續取紀錄 `.api-prep/.batches/<id>.json`）：`BatchError` → `PrepError`、本工具的續取指令 |
| `tools/api-prep/lib/redact.mjs` / `glob.mjs` | 轉出 `scripts/_bat-batches.mjs` 的遮罩複本與家目錄替換、零依賴 glob（`common.mjs` 的 token / 花費估算與時間戳也是轉出） |
| `tools/api-prep/usecases/*.mjs` | 五個用例的材料收集與提示詞 |

### 已知限制

- token 是離線估計、刻意偏高（英數約 1.8 字一個、其他字元一字兩個；T1163 / BUG-285 依實測調整，規則見「Batches 批次執行器」節）；花費估計取自 `src/lib/model-pricing.ts` 的複本（只有預設會用到的模型）。實際以 `.meta.json` 的 `total_cost_usd` 為準；Batches 不回報花費，`.meta.json` 以用量 × 單價 × 0.5 估算並標 `cost_is_estimate: true`。
- Windows 上只找 PATH 的 `claude.exe`；只有 npm 的 `claude.cmd` 時要以 `--claude` 指定執行檔。
- `logs` 的樣式清單（`LOG_CATEGORIES`）依 2026-12 的日誌寫成；日誌格式或新增診斷字串時要同步。

### 驗證

- `tools/api-prep/__tests__/`（`vite.config.ts` `test.include` 的 `tools/**/__tests__/**/*.test.mjs`）：遮罩與 TypeScript 版一致、家目錄替換；參數、估算、frontmatter、glob、輸出檔名；沒有 key 停止且不呼叫 claude、`--dry-run` 不呼叫、超過上限停止、`apiKeySource` 不符時結束 claude 且不寫檔、claude 錯誤不寫檔；各用例的材料（假 git repo、假 claude）；`(ct)` 排除；日誌樣式、時間範圍、遮罩；Batches（mock fetch：建立 → 輪詢 → 取結果、中斷續取、API 錯誤、預算上限）。
- 真跑（有 key 的 API 額度分頁）由使用者執行：見 T1159 回報區。

## Batches 批次執行器（W6 / T1162）

### 用途

安裝版 BAT 附的 helper `bat-batch.mjs`（`"${BAT_HELPER_NODE:-node}" "$BAT_HELPER_DIR/bat-batch.mjs" …`）：在 API 額度分頁把一組檔案（`--files <glob…>`，每檔一筆）或 JSONL（`--jsonl <檔>`，每行 `{ id?, prompt | content }`）送成一個 Message Batches（半價、非同步），輪詢到結束後把結果寫到工作目錄。可做成片段「在新的 API 額度分頁執行」一鍵啟動。給使用者的說明與片段範例：[docs/api-prep-guide.md](../api-prep-guide.md)「安裝版也能用：bat-batch」。BAT 畫面入口（面板按鈕等）不在 W6。

### 必守規則

- 🔴 只花 API 額度：真跑（含 `--resume`）前檢查 `ANTHROPIC_API_KEY`，沒有 → 印「請在 API 額度分頁執行…」、exit 4，不連網路、不寫檔。`--dry-run` 不需要 key、不連網路、不寫檔。
- 🔴 key 只放在 HTTP 標頭（`x-api-key`）：不印、不寫檔、不放命令列、不寫日誌；錯誤訊息只有 HTTP 狀態、API 錯誤類型 / 訊息（經遮罩）與提示。
- 🔴 唯一實作：Batches 流程（API 版本標頭 `2023-06-01`、建立 → 輪詢 ≥ 30 s → 取結果、續取紀錄、最壞情況預算、HTTP 錯誤碼對應提示）、遮罩規則（`redactTerminalSecrets` 的 JS 複本）、glob、token / 花費估算都在 `scripts/_bat-batches.mjs`（零依賴）；`tools/api-prep/lib/batches.mjs` / `redact.mjs` / `glob.mjs` 與 `common.mjs` 的估算只轉出或包一層（`BatchError` → `PrepError`、續取指令）。🔴 不得在 helper 或 `tools/api-prep` 另寫一份。
- 🔴 送出前遮罩所有輸入（檔案內容、`--prompt-file`、JSONL 的 prompt / content、檔名標籤）並把家目錄換成 `<使用者資料夾>`；本機輸出與畫面上的標籤只換家目錄（遮罩規則會把 43 字、含大小寫與數字的檔名當成 `server-token`，T1162 dry-run 實測 `T0284-impl-plan007-ssh-tunnel-and-reconnect.md`）。
- 🔴 預算：任一筆估計輸入超過 `--max-input-tokens`（預設 150,000）、筆數超過 `--max-items`（預設 1,000）、最壞情況（每筆都寫滿 `--max-tokens`，依每筆輸入分別計價 × 0.5）超過 `--max-budget-usd`（預設 1）、或模型單價不明 → exit 3，不建立 batch。
- dry-run 的「估計花費」（一般估計，只供參考、不做預算檢查）每筆假設輸出 `min(--max-tokens, ASSUMED_OUTPUT_PER_ITEM)` token；`ASSUMED_OUTPUT_PER_ITEM`（`scripts/bat-batch.mjs`）T1193 起是 1,800（原 800）：預設 `--max-tokens` 2048 的兩次實測平均每筆輸出 1,818（T1163，10 筆中 4 筆寫滿 2048）與 1,674（12 筆，D1035），800 會讓使用者低估花費。預算檢查一律用上一點的最壞情況。
- 🔴 估計只能偏高（T1163 / BUG-285）：`estimateTokens`（`scripts/_bat-batches.mjs`）是 `--max-input-tokens` 與最壞情況的依據，英數每 1.8 字算 1 token、其他字元每字算 2 token；每筆把共同指示、`<material label>` 標頭、system prompt 與固定 20 token 都算進去。舊規則（英數 3.5 字一個、其他一個）對 10 份歸檔工單估 39,074、Haiku 實際 61,981，最壞情況 USD 0.0071 < 實際 0.0076；改後估約 76.5k、每筆高 19～29%。改規則時必跑 `scripts/__tests__/bat-batch-estimate.test.mjs`（那次實測的字元統計，斷言每筆估計 ≥ 實際、最壞情況 ≥ 實際花費）。
- 🔴 `bat-scripts.log`（`_bat-logger.mjs`，script `bat-batch`）只記事件名、模式、batch id、筆數、成功 / 失敗數、花費估計、結束碼與 HTTP 狀態；不記內容、檔名、路徑、key。
- 🔴 打包：`bat-batch.mjs` 與 `_bat-batches.mjs` 列在 `package.json` `build.extraResources`（scripts filter）與 `serverBundleHelperScripts` 兩處；`verify-helper-bundle.js` 的必要清單含 `bat-batch.mjs`。

### 輸入、輸出、續取

| 項目 | 內容 |
|---|---|
| 指示 | `--prompt-file <檔>` 的內容；沒給時檔案 / `content` 用預設指示（逐份摘要成繁體中文 Markdown）。`prompt` 那筆照原文送（有 `--prompt-file` 時接在指示後面）。system prompt 固定（只依材料、不臆測、保留識別字） |
| custom_id | 檔案 `file-001`…；JSONL 的 `id`（英數 `_` `-`，1～64 字，不可重複），沒給為 `item-001`… |
| 預設 | `--model claude-haiku-5-5`、`--max-tokens 2048`（上限 128,000）、`--poll-interval 60`（≥ 30） |
| 輸出目錄 | `--out-dir`，預設 `<cwd>/.bat-batches/<YYYYMMDD-HHMMSS>/`（系統時間）；預設位置第一次建立時寫 `.bat-batches/.gitignore`（`*`），不改專案的 `.gitignore`。目錄已有 `results.jsonl` → exit 2（不覆寫） |
| `results.jsonl` | 每筆一行：`id`、`label`、`status`（`succeeded` / `errored` / `canceled` / `expired` / `missing`）、`text`、`input_tokens`、`output_tokens`、`error_type`（不存 API 錯誤訊息） |
| `summary.md` | 給人看的彙整：成功 / 失敗數、token、花費估計，每筆一節 |
| `meta.json` | `tool: bat-batch`、`batch_id`、`model`、`max_tokens`、`apiKeySource`（`ANTHROPIC_API_KEY（Message Batches API 直接呼叫）`）、`created_at` / `completed_at`、`items_total` / `items_succeeded` / `items_failed`、`status_counts`、token、`total_cost_usd`（估計，`cost_is_estimate: true`）、`redactions`、`home_paths_replaced`、`items`（id 與標籤） |
| 續取 | 建立後立即寫 `<out-dir>/.batches/<id>.json`（只有 id、標籤、模型、時間、估計，沒有內容）；Ctrl+C 只停止等待、印 `--resume <id> --out-dir "<目錄>"`；`--resume <id>` 不帶 `--out-dir` 時在 `<cwd>/.bat-batches/*/` 找。寫完輸出才刪紀錄 |
| 結束碼 | 0 全部成功、1 錯誤、2 參數錯誤、3 超過上限、4 沒有 key、6 有筆數失敗（輸出已寫）、130 中斷（batch 保留） |

### 唯一實作

| 位置 | 內容 |
|---|---|
| `scripts/_bat-batches.mjs` | Batches API（`createBatch` / `getBatch` / `getResults` / `pollBatch` / 續取紀錄 / `indexResults`）、`httpErrorHint`、`batchCost` / `tallyResults` / `estimateTokens` / `priceFor`（`src/lib/model-pricing.ts` 的複本，只有預設會用到的模型）、`sanitize`（遮罩＋家目錄）、`globFiles` |
| `scripts/bat-batch.mjs` | 參數、輸入收集、請求組裝（`buildRequests`）、dry-run、輸出三個檔、Ctrl+C 與續取 |
| `scripts/__tests__/bat-batch.test.mjs` | 驗證（見下） |

### 已知限制

- token 是離線粗估；花費只是估計（Batches 不回報花費），實際以 Console 為準。
- 單價表只有 `haiku-5-5` / `sonnet-5-6` / `sonnet-5-5` / `opus-5-6` / `opus-5-5` / `fable-5-2`（5.6 為 T1172 加入）；其他模型無法檢查預算，所以不送（exit 3）。
- 遠端 PTY（WSL / SSH / Docker）的 `BAT_HELPER_DIR` 也有這個 helper，但 API 額度分頁只在本機（W2 `API_MODE_LOCAL_ONLY`），遠端分頁通常沒有 key。
- 輪詢在前景：關掉分頁等於中斷，之後以 `--resume` 續取（batch 最長 24 小時內結束，結果保留 29 天，依 Anthropic 規定）。

### 驗證

- `scripts/__tests__/bat-batch.test.mjs`：參數解析與錯誤、沒有 key 停止且不連網路、dry-run 不連網路不寫檔、mock fetch 的建立 → 輪詢（≥ 30 s）→ 取結果與三個輸出檔的形狀、部分失敗 exit 6、`--jsonl`（prompt / content / id）、中斷後續取、預算 / 單價不明 / 輸入上限 / 筆數上限停止、HTTP 錯誤提示且不含 key、連線失敗、遮罩（內容、`--prompt-file`、家目錄、token 形狀檔名）、日誌欄位白名單、以子程序執行時 `bat-scripts.log` 不含 key 與內容。
- `scripts/__tests__/server-bundle-helpers.test.mjs`：清單 9 個、從 staging 目錄 `bat-batch.mjs --help` 能解析所有 import；`dev-deploy-headless.test.mjs` / `verify-packaged-native.test.mjs` 同步清單；`npm run verify:helpers`。
- `tools/api-prep/__tests__/` 照舊全過（遮罩與 TypeScript 版一致的比對現在比對的是 `scripts/_bat-batches.mjs`）。
- 真跑（有 key 的 API 額度分頁）由使用者執行：見 T1162 回報區。

## API 額度 Worker 派工（PLAN-079 W1 / T1165）

### 用途

CT 塔台可以明示派一個「API 額度 Worker」：helper 派工帶 `--credit api`，BAT 開 `creditMode: 'api'` 的 Worker 分頁（沿用 W2 的 env 注入），分頁裡的 claude 以 `-p` 跑 `/ct-exec <ID>`，用量扣 API 額度。研究 T1164（D1037）實測：`--mcp-config=` / `--settings=` / `--name=` 在 `-p` 都有效、SessionStart hook 照常觸發（`--wait-started` 照常）、跑完回到 shell 提示字元。W2（T1166）起 claude 由包裝程式執行（見「API 額度 Worker 包裝程式」）；W3（記帳、Settings、`bat_whoami.apiCreditWorker`）是後續工單。

### 原則 1 的例外範圍

原則 1（預設零變化）只多一個例外：**塔台明示 `--credit api` 的 `--skill ct-exec` 派工**。🔴 沒帶 `--credit` 的派工，helper 請求、主行程命令、PTY env、stdout / stderr / exit code 逐字不變（`resolveCreditEnv` 不被呼叫、`PtyManager.create` 只收一個參數）；工作區預設 API（W4）、面板「▶ 執行」、`terminal:create-with-command`（raw command）都不會產生 API 額度 Worker。

### 介面契約（K-1～K-7，已送 CT 確認；CT 要改時由塔台補充通知）

| # | 項目 | 內容 |
|---|---|---|
| K-1 | helper 參數 | `bat-terminal.mjs … --skill ct-exec --workorder <ID> --credit api [--max-budget-usd <n>] [--model <id>]`。`--credit` 只接受 `api`（去空白、不分大小寫；其他值 → exit 1）；`--max-budget-usd` / `--model` 只在有 `--credit api` 時可用（否則 exit 1）。`--max-budget-usd`：數字 0.01～100，省略 = 5（helper 不送，主行程補）；`--model`：`/^[A-Za-z0-9][A-Za-z0-9._:-]*$/`、≤ 128（同 `codexModelLaunchArg`），省略 = 沿用工作區 claude 設定。可與 `--isolation worktree`、`--wait-started`、`--mode`、`--no-interactive` 並用 |
| K-2 | 拒絕 | exit **14**，stderr 一行 `credit: CREDIT_UNAVAILABLE <reason>`；不建分頁、不建 worktree、不退回訂閱。reason 見下表 |
| K-3 | 權限 | 只有 tower 權杖可帶；`authorizeHelperInvoke` 只在 tower 的 `terminal:create-agent-command` 放行這三個欄位（值不合 → `invalid-credit`；raw command 或非 tower → `credit-not-allowed`）；handler 另拒非 tower 的呼叫者（`FORBIDDEN`）；`terminal:create-with-command` 帶任一欄位或 `creditMode` 一律回 `not-ct-exec` |
| K-4 | 分頁 | `creditMode: 'api'` 的 Worker 分頁：W2 的 env 注入與 `creditSpawnRefusal`、「API」徽章、Worker 標題＋` · API`（renderer `addExternalTerminal`，auto title）；`customEnv` 多 `CT_RUN_MODE=print`（主行程加，呼叫者送來的丟掉）；`CT_MODE` / `CT_INTERACTIVE` / `BAT_TOWER_TERMINAL_ID` 照舊；旗標隨分頁存檔，⏻ 與 BAT 重開保留 API 模式（W2 規則） |
| K-5 | 命令 | 既有 claude 派工命令（`--mcp-config=` / `--settings=` / `--name=` / 工作區 claude-cli 自訂參數）＋ `-p --permission-prompts none --output-format stream-json --verbose --max-budget-usd <n> [--model <id>]`（`--permission-prompts none` 由 T1166 加上，塔台補充（執行中 #1）採納 CT 建議），prompt `/ct-exec <ID>` 照舊放最後；W2 起整條 claude 命令由包裝程式 `bat-p-worker.mjs` 執行。命令不接 `; exit`：`-p` 結束後回到 shell，PTY 不結束（`--close-worker` 照常） |
| K-6 | stdout | 成功時既有輸出不變，`agent:` 行之後多一行 `  credit: api (max-budget-usd <n>[, model <id>])`（值取自 BAT 的回報 `credit`）；沒帶旗標時沒有這行 |
| K-7 | 不宣告 | 不在 `bat_whoami` / MCP / `--set-role` 輸出任何支援訊號（W3 才加 `apiCreditWorker`）。CT 在 W3 之前不得自行判斷支援：舊 helper 對 `--credit` 回 exit 1 `Unknown option '--credit'` |

### 拒絕原因（K-2）

| reason | 條件 | 判斷位置 |
|---|---|---|
| `not-ct-exec` | `--skill` 不是 `ct-exec`（含 `ct-done`）、`--prompt`、raw `<command>` | helper 先擋（不連線）；主行程 `terminal:create-agent-command` / `terminal:create-with-command` 再擋 |
| `not-claude` | `--agent`（或工作區 / Settings 預設）解析成 `claude-cli` 以外（含 `claude-cli-worktree`） | builder，在組 BAT MCP / hooks 參數之前 |
| `remote` | 不是持有 key 的主機：headless bat-server（遠端 profile 的分頁連的是它）。判斷 = `PtyManager.holdsApiCreditKey()`（有沒有 `deps.creditEnv`，只有 Electron main 有） | builder 之後（T1167 前在 builder 之前）；`createWithCommand` 取 key 前再擋一次 |
| `disabled`（T1167，C-3） | Settings「自動判斷使用 API 額度」關著（預設）。讀 settings.json（`normalizeApiCreditWorkerSettings`，每次派工讀一次） | `remote` 之後、取 key 之前 |
| `no-key` | 沒有可用 key（W2 `API_KEY_UNAVAILABLE`） | Recovery hold 之後、worktree 之前取 key |
| `auth-token` | 會傳下非空 `ANTHROPIC_AUTH_TOKEN`（W2 `AUTH_TOKEN_INHERITED`；主行程 env 或呼叫者 `customEnv`） | 同上；`PtyManager.create` 的 W2 守門丟出時也對應到這裡 |

不合法的值（`--credit` 其他值、預算超出範圍、model 不合規則、沒有 `credit` 卻帶預算 / model）→ `INVALID_ARGS`（helper 先擋為 exit 1）。

🔴 檢查順序（T1167，契約 C-3，`CREDIT_WORKER_REFUSAL_ORDER`）：`not-ct-exec` → `not-claude` → `remote` → `disabled` → `no-key` / `auth-token`。表的順序就是這個順序。

### 必守規則

- 🔴 key 規則沿用原則 2：key 只由主行程在 spawn 前經 `ptyManager.resolveCreditEnv()`（W2 `creditEnv`）取得、只當 `PtyManager.create` 的第二個參數傳入、之後丟掉；不進命令列、日誌、IPC 回傳、helper 回應、`terminal:created-externally`、bat-scripts.log、`PtyInstance`、存檔。
- 🔴 `-p` 等旗標只由 `createAgentPromptCommandBuilder` 在 `creditWorker` 存在時加（`creditWorkerPrintArgs`，`src/lib/credit-mode.ts`）；不得放進 `agentCustomArgs` 或任何共用設定。
- 🔴 拒絕一律不建分頁、不建 worktree、不退回訂閱；`credit` 取到後 worktree 準備失敗也一樣丟掉 key。
- 不經 `invokeHandler` 的 create-with-command 轉跳（它會拒絕 credit 欄位）。

### 唯一實作

| 位置 | 內容 |
|---|---|
| `src/lib/credit-mode.ts` | `CREDIT_UNAVAILABLE`、`CREDIT_UNAVAILABLE_EXIT`、`parseCreditWorkerRequest`、`creditWorkerRefusal`、`creditWorkerReasonOf`、`creditWorkerPrintArgs`、`creditWorkerStdoutLine`、`creditWorkerCustomEnv`、範圍與 model 規則常數 |
| `electron/terminal-command-handlers.ts` | `terminal:create-agent-command` 的 credit 分支（K-1～K-4）、`createWithCommand` 的取 key / `CT_RUN_MODE` / `creditMode`、`terminal:create-with-command` 的拒絕、builder 的 `creditWorker` / `creditRefusal` |
| `electron/pty-manager.ts` | `holdsApiCreditKey()`（W2 的 `resolveCreditEnv` / `creditSpawnRefusal` / `create(options, credit)` 不變） |
| `electron/remote/helper-capability.ts` | `authorizeHelperInvoke` 的三個欄位 |
| `scripts/bat-terminal.mjs` | 參數、usage、exit 14、K-6 行（常數是 `credit-mode.ts` 的複本，測試比對兩邊一致） |
| `src/stores/workspace-store.ts` | `addExternalTerminal` 的旗標與標題後綴 |

### 日誌

- 主行程：`[agent-command] credit worker id=<id> creditMode=api created=<bool> maxBudgetUsd=<n> model=<id|workspace>`、`… refused: <reason>`、`… invalid: <原因>`、`… refused: not a tower capability (<role>)`；bat-scripts 事件 `credit-worker`、`ipc-result`（`reason: CREDIT_UNAVAILABLE`、`creditReason`）。
- helper bat-scripts.log：`parsed` / `invoke-create-with-command` / `terminal-created` 多 `credit: 'api'`、`maxBudgetUsd`、`model`；拒絕的 `exit` 帶 `creditReason`。
- 🔴 不記 key、長度、前後碼。

### 已知限制

- （W2 / T1166 已由包裝程式處理，下一條保留為 W1 當時的狀況）W2（包裝程式）之前：`-p` 的結束碼不代表工單完成（T1164 r2～r5：權限被拒、要問人、預算或 turn 用完都可能 exit 0 或停在 IN_PROGRESS）；BAT 不代為通知，塔台只能靠 Worker 自己 `bat-notify` 或逾時發現。
- 分頁輸出是 stream-json 原文，執行中不好讀；縮圖預覽也是 JSON（W2 / T1166 起換成包裝程式的易讀行）。
- `--max-budget-usd` 由 claude 每個 turn 後檢查，會超出約一個 turn（T1164 r3）；`total_cost_usd` 是本機估算。
- `-p` 不會停下等人：⚠️ blocked 偵測幾乎不出現；同一分頁不能 Renew（要重派）。
- 沒有宣告支援（K-7）：CT 在 W3 出版前不會派 API 額度 Worker。W3（T1167）起由 `bat_whoami.apiCreditWorker` 宣告（見「API 額度 Worker 記帳與設定」）。
- P4 實測（真 key，T1168，2026-12-21）：`--max-budget-usd` 是軟上限，第一輪（ct-exec 載入 skill 與 CLAUDE.md）就可能超過——預算 0.05 的那張第 1 輪結束時已花 USD 0.28（`budget-reached`），其他幾張一次執行 USD 0.65～0.81；實測一輪約 USD 0.28～0.81，建議每張預算 ≥ USD 1。
- P4 實測（T1168 B-9）：BAT 派工時不檢查剩餘額度（契約 C-3 的拒絕原因沒有「剩餘不足」）；CT 讀 `bat_whoami` 之後、派工之前調低預算時，該張照原 `--max-budget-usd` 跑完，下一張才依新的剩餘判斷。
- P4 查證（T1168 B-10）：工作區 / 全域（Settings）環境變數只由 renderer 併進「+」開的終端與 ⏻ 重建的 `customEnv`，不會進 helper 派的 API Worker；所以只在那裡設 `ANTHROPIC_AUTH_TOKEN` 不會讓 `--credit api` exit 14 `auth-token`（host `process.env` 與派工的 `customEnv` 才算）。

### 驗證

- `electron/__tests__/api-credit-worker-dispatch.test.ts`：builder 沒帶 `creditWorker` 時命令逐字不變、帶時 `-p …` 位置正確、非 claude-cli 回 `not-claude` 且不組 BAT 參數；handler 沒帶旗標時一個參數的 `create`、不取 key、env / 回報 / 事件照舊；帶旗標時 `creditMode`、key 只在 `create` 的第二參數、`CT_RUN_MODE`、回報與事件；五種拒絕都不建分頁也不建 worktree；K-3；真 PtyManager（node-pty mock）下 key 只在 spawn env；`authorizeHelperInvoke`；source guard（`-p` 只在 credit 分支、`agentCustomArgs` 與設定不含、W4 guard、K-7、沒有完整金鑰樣式）；🔴 日誌、回報、事件、bat-scripts、`PtyInstance`、命令不含假 key 任何 8 碼片段。
- `scripts/__tests__/bat-terminal-credit.test.mjs`：沒帶旗標時 payload 與 stdout 逐字不變；帶旗標的 payload、K-6 行（與 `--isolation`、`--wait-started` 並用）；exit 14 五種原因；用法錯誤；log 內容；helper 常數與 `credit-mode.ts` 一致。
- `src/lib/__tests__/credit-worker-tab.test.ts`：外部建立的 API Worker 分頁旗標、標題、存檔；沒旗標時不變；遠端事件不採用。
- 不需要實機；實機看 `-p` 分頁畫面只能用隔離 BAT 實例且不帶真 key（預期 `no-key`）。

## API 額度 Worker 包裝程式（PLAN-079 W2 / T1166）

### 用途

W1 的 API 額度 Worker 直接在分頁跑 `claude -p`；T1164 實測權限被拒、要問人、預算或 turn 用完時，`-p` 可能 exit 0 或 1 但工單沒收尾、塔台沒收到通知。W2 讓分頁的 claude 改由 BAT 的包裝程式 `scripts/bat-p-worker.mjs` 執行：檢查用的是 key、把 stream-json 轉成易讀行、claude 結束後讀工單狀態，工單沒收尾才代送 `<工單 ID> 需要協助`，並把花費回報給 BAT（`terminal:get-state` 的 `apiCost`）。契約 C-5 / C-6 是 CT 正式答覆後定案的（D1041，BMad-Guide `_reply-2026-12-21-api-credit-worker.md`），🔴 不得單方更改。

### 命令

```
<node> <BAT_HELPER_DIR>/bat-p-worker.mjs --workorder <ID> --claude <claude> <W1 的 claude 參數…>
```

- `--claude` 之後全部原樣交給 claude（W1 的 `--mcp-config=` / `--settings=` / `--name=` / 工作區自訂參數 / `-p --permission-prompts none --output-format stream-json --verbose --max-budget-usd <n> [--model <id>]` / `/ct-exec <ID>`），順序不變。不用 `--` 分隔：pwsh 呼叫原生程式時對 `--` 的處理在各版不一致。
- 組裝唯一實作 `creditWorkerWrapperCommand`（`electron/terminal-command-handlers.ts`），只在 builder 的 credit 分支、主行程給了 `creditWorkerWrapper` 時套用：`node` 是 `batMcpHost.nodeCommand()`（與 hooks / BAT MCP 相同，本機 = PATH 上的 `node`）、腳本在本機 helper 目錄。claude 的路徑從 `resolveClaudeBaseCommand` 的結果轉成單一參數（`claudeLaunchAsArgument`：pwsh 去掉 `& `，引號照留）；引號一律經 `quoteCommandPath` / `quoteArgForShell`（與 `resolveDispatchShell` 決定的 shell family 相同）。
- 包裝程式以 `spawn(file, args)`（陣列參數、不經 shell）啟動 claude：stdin 關閉、stdout 由包裝程式讀、stderr 直接接到分頁。`--claude` 是裸名稱 `claude`（解析器退回時）→ 在 PATH 找；Windows 只找 `.exe` / `.com`，npm 的 `claude.cmd` 改找同層 `node_modules/@anthropic-ai/claude-code/bin/claude.exe`（`.cmd` 不經 shell 無法執行）。
- 分頁裡按 Ctrl+C：claude 也會收到；包裝程式忽略 SIGINT，等 claude 結束後照常收尾（回報、通知）。
- 🔴 不 `exit` shell：包裝程式結束後回到 shell 提示字元（`--close-worker` 照常）。

### 執行流程

1. 回報 `final: false`（從這刻起分頁的 `--close-worker` 視為忙碌，C-6 ②）。
2. 啟動 claude、逐行讀 stream-json：
   - init：`apiKeySource` 必須是 `ANTHROPIC_API_KEY`，否則立即結束 claude（`child.kill()`），原因 `key-source-mismatch`，印一行（只有來源名稱）。做法同 `tools/api-prep/lib/common.mjs`。
   - assistant：每個 `tool_use` 印一行 `  - <工具> <目標>`（檔名 / 指令第一個字 / pattern / host / skill，截 60 字）；文字訊息印一行 `  · <第一段>`（截 160 字）；🔴 控制字元一律換成空白，不重印工具輸出。
   - result：印 `api-worker: claude ended — turns <n>, usd <n> (<subtype>)`。
3. claude 結束後依 C-5 讀工單、分類原因、回報 `final: true`、需要時代送通知。
4. 最後一行 `api-worker: <原因代號> (usd <n>, turns <n>, exit <n>)`；包裝程式的 exit code = claude 的（`key-source-mismatch` 時為 1；用法錯誤 2）。

### 契約 C-5：結束後讀工單、代送通知

| # | 內容 |
|---|---|
| ① | 有 `CT_HOME`（隔離派工）→ `$CT_HOME/_ct-workorders/`；沒有 → cwd 往上找到有 `.git` 的目錄（cwd 所在 repo）的 `_ct-workorders/`。🔴 不讀 worktree 裡那份（開工當下的複本，之後不會更新）。依完整 ID 找 `<ID>-*.md`（熱區，找不到再找 `_archive/workorders/`），只讀 frontmatter 的頂層 `status` |
| ② | 只在 `status` 是 `PENDING` / `IN_PROGRESS`，或找不到、同號多張、讀不到、解析不了時，才代送 `<工單 ID> 需要協助`；其他狀態（DONE / FIXED / PARTIAL / BLOCKED / FAILED…）一律不送。所以 Worker 先送「完成」、最後一個 turn 超預算 exit 1 的情況不會多一則。**T1167 修正（HANDOVER 追記 #3，CT D1246）**：找不到或同號多張時，claude 正常結束（`incomplete` / `permission-denied` / `question-pending`）→ 不送（由 CT print ⑤ 的 Worker 單方送）；claude 中途出錯（`key-source-mismatch` / `claude-error` / `credit-exhausted` / `budget-reached` / `max-turns`，`CLAUDE_FAILURE_REASONS`）→ 照樣送；讀不到、解析不了照舊送。唯一實作 `shouldSendHelp`（`scripts/bat-p-worker.mjs`） |
| ③ | 經 `bat-notify.mjs`（與包裝程式同目錄、以同一個 node 執行），`--source` = 完整工單 ID（含前綴），`--target` = `BAT_TOWER_TERMINAL_ID`；`CT_MODE=yolo` 帶 `--submit`，`on` / `ask` / 沒設 / 不認得的值 → 不帶（預填，同 ct-exec）；`off` 或沒有 `BAT_TOWER_TERMINAL_ID` / `BAT_REMOTE_PORT` / `BAT_REMOTE_TOKEN` → 不呼叫，印出手動訊息；bat-notify 失敗也印手動訊息。通知字串固定 `<工單 ID> 需要協助`，原因代號只在最後一行與 `apiCost.reason` |

### 原因代號

| 代號 | 條件（依序判斷，先符合者為準） |
|---|---|
| `key-source-mismatch` | init 的 `apiKeySource` 不是 `ANTHROPIC_API_KEY`（claude 已被結束、工單沒跑） |
| `ok` | 工單已是終態（C-5 ② 不送的那些） |
| `credit-exhausted` | assistant 訊息的 `error` 是 `billing_error`，或有錯誤時文字含「Credit balance is too low」/「reached your specified (workspace) API usage limits」/ spend limit 等 |
| `budget-reached` | result `subtype: error_max_budget_usd` 或 `terminal_reason: budget_exhausted` |
| `max-turns` | result `subtype: error_max_turns` |
| `question-pending` | 呼叫過 AskUserQuestion（`-p` 下不提供，見 Q-3）或它出現在 `permission_denials` |
| `permission-denied` | result `permission_denials` 非空 |
| `question-pending` | 最後一則訊息在問人（最後 400 字有 `?`／`？`、「請選擇／請確認…」、`which option` 等） |
| `claude-error` | 找不到 / 無法啟動 claude、沒有 result、`is_error`、exit ≠ 0 |
| `incomplete` | 以上皆非但工單未收尾 |

- `-p` 可能有多個 `result`（背景工作完成後會再跑一個回合，Q-3 實測 3）：`total_cost_usd` 取最後一個（實測 `modelUsage` 是整個 session 的累計），`num_turns` 加總、`permission_denials` 合併，前面出現過的錯誤 subtype 保留。

### 契約 C-6：`apiCost` 與 `--close-worker`

- ① `terminal:get-state`（`bat_get_state`）對 API 額度 Worker 分頁多 `apiCost: { usd: number|null, estimate: true, reason: <代號>|null, final: boolean, turns: number|null }`：包裝程式開始時 `final: false`，結束（不論成敗）時寫最後值 `final: true`。`usd` 取 result 的 `total_cost_usd`（本機估算，所以 `estimate` 恆為 true）。🔴 其他分頁沒有這個鍵；資料只在主行程記憶體（`PtyInstance.apiCost`），PTY 結束、⏻ 重開、Terminal Server recovery 重建都清掉，不存檔。`terminal:list` 的列不是 state 物件，不帶 `apiCost`。
- ② 回報 `final: true` 之前（= 回報過 `final: false`、還沒回報 `final: true`），這個分頁的 `--close-worker` 排程到期時不關：每秒檢查一次，收到 `final: true` 後再走既有的安靜等待（5 s，最多 60 s，從收到的那一刻起算）；上限是排程到期後 30 分鐘（`API_WORKER_CLOSE_MAX_WAIT_MS`），到了就照既有規則關並記一行；等待中 PTY 結束 → 照既有規則略過（日誌多註明）。使用者輸入照舊取消。`--close-worker` 的回應、exit code、輸出不變（排程照樣回 0）；其他分頁不受影響。唯一實作 `WorkerCloseScheduler` 的 `apiCostPending` dep（`electron/close-worker.ts`），判斷 `PtyManager.isApiCostPending`。

### 回報通道 `terminal:report-api-cost`

- 參數 `{ final: boolean, usd?: number|null, turns?: number|null, reason?: <代號>|null }`，執行期驗證（`parseApiCostReport`，`src/lib/credit-mode.ts`）：`usd` 0～100,000、`turns` 0～1,000,000 的整數、`reason` 只收代號表的值；其他鍵忽略。回應 `{ ok: true, terminalId, apiCost }` 或 `{ ok: false, code: INVALID_ARGS | NOT_FOUND, message }`。
- 🔴 只有 worker 權杖能呼叫（`HELPER_CHANNEL_ROLES`，`authorizeHelperInvoke` 另檢查參數是物件），目標一律是呼叫者自己（`ctx.helper.terminalId`，比照 `terminal:report-hook`）；不是執行中的 API 額度 Worker（`creditMode: 'api'` 且有工單）→ `NOT_FOUND`、不存。不進 `PROXIED_CHANNELS`。
- 註冊在 `registerTerminalCommandHandlers`（本機與 headless 共用；headless 沒有 API 額度 Worker，一律 `NOT_FOUND`）。

### Q-3 實測（T1166，CT 回覆 Q-3 與塔台補充（執行中 #1））

訂閱登入、`claude-haiku-5-5`、CLI 2.1.345、暫存 repo（`%TEMP%/bat-t1166/`，收單前刪除）；子程序 env 去掉 `BAT_*` / `CT_*` / `CLAUDE_CODE_*` / `CLAUDECODE` / `ANTHROPIC_*` 後再加實驗需要的變數；合計 8 次 `claude -p`，每次 `--max-turns` / `--max-budget-usd` 有上限。

| # | 項目 | 結果 |
|---|---|---|
| 1 | `CT_RUN_MODE` 是否傳到 `-p` 的 Bash 子程序 | ✅ 傳得到：`printenv CT_RUN_MODE` → `print`（另一次以 `${CT_RUN_MODE+x}` 只印有無 → present） |
| 2 | `-p` 下呼叫 AskUserQuestion | 有無 `--permission-prompts none` 都一樣：init 的 `tools` 沒有 AskUserQuestion，呼叫時 tool_result 錯誤「No such tool available: AskUserQuestion. AskUserQuestion is disabled for this session」（或模型以 ToolSearch 找不到），`permission_denials` 是空的，`success`、exit 0。⇒ 包裝程式以「呼叫過 AskUserQuestion」判斷 `question-pending`。塔台採納 CT 建議，W1 的 `creditWorkerPrintArgs` 仍加上 `--permission-prompts none` 當第二道防線；5(a)(b) 兩次 ct-exec 實跑在它之下 Bash / Edit / Write / git commit 都正常（`permission_denials` 空），沒有擋到 ct-exec 需要的東西 |
| 3 | 背景工作超過 `CLAUDE_CODE_PRINT_BG_WAIT_CEILING_MS` | 設 15000 ms、背景 `sleep 40`：**沒有被收掉**。主回合 6 s 結束（第一個 `result`），`-p` 繼續等到背景工作完成（整體約 50 s）、檔案有寫出，之後因 `task_notification` 再跑一個回合、出現第二個 `result`（`total_cost_usd` 為累計值）。這個變數在 2.1.345 沒有照名稱生效，原因未查；包裝程式已處理多個 `result` |
| 4 | CT print ⑤（工單已終態時 ct-exec 自己送「需要協助」）與包裝程式代送不重複 | 單元測試證明：工單為 DONE / PARTIAL / BLOCKED / FAILED → 包裝程式不送（`scripts/__tests__/bat-p-worker.test.mjs`）。⚠️ 工單找不到或同號多張時，C-5 ② 規定包裝程式要送，CT ⑤ 也會送 ⇒ 這兩種情況會收到兩則（見已知限制） |
| 5(a) | pre.1 ct-exec，`CT_MODE=yolo` 要問塔台 | 工單 BLOCKED＋`tower_question: open`＋commit，不用 `--ask`、不等待；之後送一次 `--source T9004 --target <塔台> --submit "T9004 需要協助"`（以只記錄參數的假 `bat-notify.mjs` 取得）。包裝程式此時讀到 BLOCKED → 不再送 |
| 5(b) | pre.1 ct-exec，`CT_MODE=ask` 的互動研究單 | 不呼叫 AskUserQuestion，問題寫成 Q-1、BLOCKED、commit，送 `--source T9003 --target <塔台> "T9003 需要協助"`（不帶 `--submit`） |
| (c) | 隔離派工讀 `$CT_HOME` 那份 | 單元測試：假的 CT_HOME（DONE）與 worktree（IN_PROGRESS）兩份不同 status → 讀到 DONE |
| 實機 | 包裝程式在訂閱登入下 | init `apiKeySource: none` → 3.4 s 內結束 claude，工單維持 PENDING，最後一行 `api-worker: key-source-mismatch (usd n/a, turns n/a, exit 1)` |

- 5(a)(b) 的做法：pre.1 的 `skills/ct-exec/` 複製到暫存 repo 的 `.claude/skills/`。**同名的專案層 skill 蓋不過使用者層**（第一次以 `/ct-exec` 呼叫，session 紀錄顯示載入 6.11.0），所以複本只把 frontmatter `name` 改成 `ct-exec-pre1`（內容不動），以 `/ct-exec-pre1` 呼叫，session 紀錄確認載入 `6.12.0-pre.1`。使用者層設定沒有改。

### 必守規則

- 🔴 key（原則 2）：包裝程式不讀、不印、不記 key，只看 init 的 `apiKeySource` 名稱。bat-scripts.log（`script: bat-p-worker`）只記工單 ID、原因代號、數字（usd、turns、exit、工具呼叫數）、工單 status / 讀取問題代碼、通知結果；不記模型輸出、工具參數、檔案內容。
- 🔴 預設零變化：沒帶 `--credit api` 的派工命令逐字不變（builder 只在 `creditWorker` 存在時包裝）；其他分頁沒有 `apiCost`、`--close-worker` 不變。
- 🔴 BAT 不自動改用訂閱重跑（原則 4）；中途用完由 CT 塔台決定。
- 包裝程式常數（`API_COST_REPORT_CHANNEL`、`API_WORKER_REASONS`、`--claude`）是 `src/lib/credit-mode.ts` 的複本，測試比對兩邊一致。

### 唯一實作

| 位置 | 內容 |
|---|---|
| `scripts/bat-p-worker.mjs` | 包裝程式（`runWorker`、`classifyReason`、`readWorkorderStatus`、`notifyPlan`、`applyStreamEvent`、`resolveClaudeExecutable`）；零依賴，用 `bat-mcp.mjs` 的 `BatConnection` 與 `_bat-logger.mjs` |
| `src/lib/credit-mode.ts` | `CREDIT_WORKER_WRAPPER_SCRIPT`、`API_COST_REPORT_CHANNEL`、`ApiWorkerReason` / `API_WORKER_REASONS`、`ApiCost`、`parseApiCostReport`、`API_WORKER_CLOSE_MAX_WAIT_MS`；`creditWorkerPrintArgs` 多 `--permission-prompts none` |
| `electron/terminal-command-handlers.ts` | `creditWorkerWrapperCommand`、`claudeLaunchAsArgument`、builder 的 `creditWorkerWrapper` dep、`terminal:report-api-cost` handler |
| `electron/pty-manager.ts` | `PtyInstance.apiCost`、`setApiCost` / `getApiCost` / `isApiCostPending` |
| `electron/terminal-query-handlers.ts` | `terminal:get-state` 的 `apiCost`（`getApiCost`） |
| `electron/close-worker.ts` | `apiCostPending` dep、`CLOSE_WORKER_API_COST_POLL_MS` |
| `electron/remote/helper-capability.ts` | `terminal:report-api-cost` = `['worker']` |
| `electron/main.ts` / `electron/remote/headless-entry.ts` | `creditWorkerWrapper`（main）、`apiCostPending`（兩邊） |
| `package.json` `build.extraResources` / `scripts/build-server-bundle.mjs` | helper 清單兩處都有 `bat-p-worker.mjs` |

### 已知限制

- 工單找不到或同號多張：（T1166 時）C-5 ② 規定包裝程式代送，CT print ⑤ 也會自己送 ⇒ 塔台收到兩則「需要協助」。T1167 依追記 #3 改契約：claude 正常結束時只由 CT ⑤ 送；claude 中途出錯時兩邊都可能送（重複無害，CT 只處理一次）。
- `credit-exhausted` 的判斷依文字與 `billing_error`；真正額度用完時的 exit code、`is_error` 與訊息尚未實測（W5 以真 key 驗收）。
- `question-pending` 的「最後一則訊息在問人」是文字啟發式，可能誤判成 `incomplete` 或反之；不影響是否通知（是否通知只看工單 status）。
- key-source 檢查結束的是 claude 本身（`child.kill()`）；claude 已啟動的子程序（MCP server 等）由 claude 自己收。
- 執行中 `apiCost.usd` 是 `null`，只在結束時有值（`-p` 的 stream-json 沒有逐回合的花費）。
- `CLAUDE_CODE_PRINT_BG_WAIT_CEILING_MS` 在 CLI 2.1.345 沒有照名稱生效（Q-3 實測 3），背景工作會讓 `-p` 一直等。
- 包裝程式依賴分頁 PATH 上的 `node`（與 hooks / BAT MCP 相同）；沒有 node 時命令直接失敗，claude 不會啟動、也不會代送通知。
- P4 實測（T1168 B-2）：「`--close-worker` 等 `apiCost` `final: true` 才關分頁」的延後路徑只有單元測試佐證，實機沒觸發過（P4 每張都是包裝程式結束、`final: true` 之後塔台才 `--close-worker`）。

### 驗證

- `scripts/__tests__/bat-p-worker.test.mjs`：參數、frontmatter status、C-5 ①（CT_HOME vs worktree 兩份不同 status、熱區 / 歸檔、找不到 / 同號 / 解析不了）、C-5 ②、原因代號（T1164 r1～r6 與 Q-3 的形狀）、多個 `result`、進度行、通知方式（yolo / on / ask / off / 沒 env、完整 ID）、claude 路徑解析、`runWorker`（假 claude：回報順序、exit code、key-source-mismatch 結束 claude、已終態不送）、🔴 假 key 任何 8 碼片段不出現在輸出 / 日誌 / 回報、與 `credit-mode.ts` 常數一致、真的子程序（node 當假 claude）。
- `electron/__tests__/api-credit-worker-wrapper.test.ts`：builder（pwsh / posix / cmd、前綴 ID、沒有 `creditWorker` 時命令不變、沒有 dep 時是 W1 命令）、`terminal:report-api-cost`（只寫自己、參數驗證、非 API Worker `NOT_FOUND`、日誌）、`authorizeHelperInvoke`、真 PtyManager 的 `apiCost` 生命週期與 `get-state`、`WorkerCloseScheduler`（延後、30 分上限、PTY 結束、其他分頁不變）、source guard。
- 既有 W1 測試改成新的 print 參數（`--permission-prompts none`），其他斷言不變。

## API 額度 Worker 記帳與設定（PLAN-079 W3 / T1167）

### 用途

W1（派工 `--credit api`）、W2（包裝程式、`apiCost`）之後，BAT 在 `bat_whoami` 宣告支援（K-7 解除），CT 6.12.0 依此自己判斷要不要把工單改派 API 額度 Worker。使用者在 Settings 決定要不要讓 CT 自動判斷（開關，**預設停用**）、設定每期附送額度預算；BAT 記下自己經手的 API 額度花費，回報剩餘估計。「尚有免費額度」沒有官方 API 可查（T1164 Q6），所以只能靠 BAT 自己記帳＋使用者設的預算，最後防線仍是 Console workspace 的月上限與每張工單的 `--max-budget-usd`。契約 C-1 / C-3 / C-5 ② 修正與 CT 6.12.0 對齊（D1045，HANDOVER 追記 #1～#3），🔴 不得單方更改。

### 契約 C-1：`bat_whoami.apiCreditWorker`

`terminal:whoami` **只對已宣告的塔台分頁**（同 `towerAutoNewConversation` 的條件）多一個鍵：

```
apiCreditWorker: { supported: boolean, version: 1, enabled: boolean, keyStored: boolean,
                   remainingUsdEstimate: number|null, budgetUsd: number|null, periodEndsAt: string|null, estimate: true }
```

| 欄位 | 值 |
|---|---|
| `supported` | 本機主行程（`PtyManager.holdsApiCreditKey()`）`true`；headless bat-server / 遠端 profile `false` |
| `version` | `1` |
| `enabled` | Settings「自動判斷使用 API 額度」（預設 `false`） |
| `keyStored` | key store 有可用的 key（`ApiCreditKeyStore.status().configured`；只是有沒有）；headless `false` |
| `remainingUsdEstimate` | `budgetUsd × (1 − 安全邊際) − 本期已用`，下限 0，四捨五入到 0.0001；`budgetUsd` 為 `null` 或 headless 時 `null` |
| `budgetUsd` | 每期附送額度預算（USD 0.01～100,000）；未設 `null` |
| `periodEndsAt` | 下一個帳單日 00:00 本機時間的 ISO（帶時差，例 `2027-01-15T00:00:00+08:00`）；未設帳單日 `null` |
| `estimate` | 恆為 `true` |

CT 以 `supported`、`enabled`、`keyStored` 皆 `true`、`version == 1`、`remainingUsdEstimate` 是數字、`budgetUsd` 非 `null` 才派（CT 端條文 auto-session.md § API 額度 Worker 第 2 點）。鍵不存在（舊 BAT、非塔台分頁）＝ CT 一律派訂閱 Worker。

- 塔台分頁的 whoami 回答是 Promise（要讀 key store）；其他分頁照舊同步回答、沒有這個鍵；`list` / `get-state` / `wait` 不帶。取值失敗 → 不帶這個鍵、whoami 照常回答，記一行。
- 唯一實作：組裝 `apiCreditWorkerWhoami`（`src/lib/api-credit-worker.ts`）；本機 `apiCreditWorkerForWhoami`（`electron/main.ts`），headless `whoamiWithoutCreditKey`（名稱不含 `apiCredit`，T1157「headless 沒有 key 來源」的 source guard 不變）；接線 `TerminalQueryDeps.getApiCreditWorker`（`electron/terminal-query-handlers.ts`）。

### 契約 C-3：拒絕原因 `disabled`

開關停用時帶 `--credit api` 的派工 → exit 14、stderr `credit: CREDIT_UNAVAILABLE disabled`，不建分頁、不建 worktree、不取 key。檢查順序 `not-ct-exec` → `not-claude` → `remote` → `disabled` → `no-key` / `auth-token`（見「API 額度 Worker 派工」節的拒絕原因表）。T1167 把 `remote` 從 builder 之前移到 builder 之後（原本 headless 上帶非 claude agent 會回 `remote`，現在回 `not-claude`）。開關每次派工讀一次 settings.json。

### 設定（Settings → 進階 →「API 額度 Worker」）

在「API 額度 key」區塊之後。遠端 profile 視窗停用並說明「只適用本機」（同 key 區塊的本機判斷）。

| 項目 | settings.json 鍵 | 規則 |
|---|---|---|
| 自動判斷使用 API 額度 | `apiCreditWorkerEnabled` | 只有 `true` 算開啟；預設停用 |
| 每期附送額度預算（USD） | `apiCreditWorkerBudgetUsd` | 0.01～100,000；空白 = 未設（刪掉這個鍵） |
| 帳單日 | `apiCreditWorkerBillingDay` | 整數 1～31；空白 = 未設 |
| 安全邊際（%） | `apiCreditWorkerSafetyMarginPct` | 整數 0～90；空白 = 預設 20 |
| 本期已用（估計） | — | 唯讀，主行程帳本算出；有校正時加註「含校正」 |
| 以 Console 為準校正本期已用 | 帳本的 `calibration` | 輸入金額 → 頁內確認列「把本期已用改成 USD n？」（不用 `window.confirm`、沒有新 Dialog）→ 寫入 |

- 不在範圍的值不存、不夾到範圍內，欄位下方說明。設定經 renderer settings store 寫 settings.json；🔴 主行程讀取一律經 `normalizeApiCreditWorkerSettings`（單一入口；`main.ts` `readApiCreditWorkerSettings`、派工的 `disabled` 檢查、headless 的 whoami）。
- 本機 IPC（🔴 `main.ts` 的 `ipcMain.handle`，不進 `registerHandler` / `PROXIED_CHANNELS` / `HELPER_CHANNEL_ROLES`）：`api-credit-worker:status` → `{ periodStart, periodEndsAt, ledgerUsd, calibrationOffsetUsd, usedUsd, remainingUsdEstimate, settings }`；`api-credit-worker:calibrate(usd)` → `{ ok: true, status }` / `{ ok: false, error: 'invalid-amount' | 'write-failed' }`。只有數字。

### 期間

- 每期從帳單日 00:00（本機時間）起算；該月沒有那天就取月底（例：帳單日 31 → 4 月 30 日、2 月 28 日，閏年 29 日）。下一期從下個月的帳單日起算。
- 未設帳單日：「本期已用」以每月 1 日 00:00 起算（日曆月），`periodEndsAt` 為 `null`（C-1）。
- 本期已用 = 本期起算後的帳本合計 + 本期的校正值（下限 0）。唯一實作 `billingPeriod` / `currentPeriod` / `apiCreditUsage`（`src/lib/api-credit-worker.ts`）。

### 帳本

`<userData>/api-credit-ledger.json`（`ApiCreditLedger`，`electron/api-credit-ledger.ts`；不 import electron、userData lazy、只有 Electron 主行程有）：

```
{ "v": 1,
  "entries": [ { "at": "<ISO UTC>", "usd": 0.42, "source": "worker", "estimate": true, "workorder": "T1167" }, … ],
  "calibration": { "periodStart": "<本期起算的本機 ISO>", "offsetUsd": 6.5, "at": "<ISO UTC>" } | null }
```

| 來源 | `source` | 入帳時機 |
|---|---|---|
| ① W2 包裝程式 | `worker`（帶工單 ID） | `terminal:report-api-cost` 收到一次執行的第一個 `final: true`（上一筆不是 `final: true`）且 `usd` > 0；重複的 `final: true` 不再記，同一分頁重跑（先 `final: false` 再 `final: true`）算新的一筆 |
| ② API 額度 Claude Agent 面板 | `panel` | 每個 query 的 result：`total_cost_usd` 在同一個 query 程序內是累計值（T1166 Q-3），記差額；新 query 從 0 算。fork 的那一回合也記。`ClaudeAgentManagerDeps.recordApiCreditSpend` |
| ③ bat-batch | `batch` | 寫完 `meta.json` 後以分頁自己的權杖呼叫 `terminal:report-api-credit-spend`（`{ usd: total_cost_usd, source: 'batch' }`）；只有執行中的 API 額度分頁（`creditMode: 'api'`）才記，其他分頁 / headless → `NOT_FOUND`；回報結果不影響 bat-batch 的輸出與結束碼；不在 BAT 裡（沒有 `BAT_REMOTE_PORT` / `BAT_REMOTE_TOKEN`）不送 |

- 🔴 只存數字與代碼（worker 另有工單 ID，格式 `^(?:[A-Z]{2,4}-)?T\d{1,8}$`，不合就不存）：不含 key 或任何片段、模型輸出、工單內容、檔名。金額 0～100,000；0 不記。
- 寫入序列化（一個佇列）、原子寫入（暫存檔＋改名）、`mode: 0o600`；寫入時丟掉 400 天前的項目。寫入失敗 → 該筆留在記憶體、記一行 errno。
- 壞檔（不是 JSON、`v` 不是 1、沒有 `entries` 陣列）→ 改名成 `api-credit-ledger.corrupt-<ms>.json`、從空帳本重建、記一行；檔內個別不合規的項目丟掉並記數量。
- 校正：`offsetUsd` = 使用者輸入的 Console 金額 − 當下本期帳本合計，只在 `periodStart` 是目前這一期時算進去（下一期自動失效）；之後的花費接在校正後的金額上。
- 開關停用時照樣記帳。

### 日誌

- `[api-credit-ledger] recorded source=<來源> usd=<n>[ workorder=<ID>]`、`calibrated used=<n>`、`corrupt file backed up; starting a new ledger`、`dropped <n> invalid entries`、`write failed: <errno> (kept in memory)`、`read failed: <errno>`。
- `[api-credit-spend] id=<分頁> source=batch usd=<n>` / `caller=… → <代碼> (<原因>)`；bat-scripts 事件 `api-credit-spend`；bat-batch 自己的 bat-scripts 事件 `spend-report`（`batchId`、`result`）。
- `[agent-command] credit worker id=<id> creditMode=api refused: disabled`。
- 🔴 不記 key、長度、前後碼。

### 已知漏記（帳本只有 BAT 經手的花費）

- 使用者在 API 額度分頁手動跑的 `claude -p` / 其他工具（不經包裝程式、不是 bat-batch）。
- `tools/api-prep`（開發者工具，不回報）。
- 別台電腦、別的程式或 Console 直接用同一把 key 的花費。
- 遠端主機（headless）沒有帳本。
- `total_cost_usd` 是 claude 本機估算，約低 10%（T1164）；bat-batch 的花費也是以用量 × 單價 × 0.5 估算。
- 寫入失敗留在記憶體的項目，BAT 結束就不見。
- ⇒ 以 Console 為準的校正是修正這些落差的方法；安全邊際（預設 20%）留給估計誤差。

### 唯一實作

| 位置 | 內容 |
|---|---|
| `src/lib/api-credit-worker.ts` | 設定鍵與範圍、`normalizeApiCreditWorkerSettings`、`billingPeriod` / `currentPeriod` / `localIsoString`、帳本形狀與解析、`apiCreditUsage`、`remainingUsdEstimate`、`apiCreditWorkerWhoami` / `whoamiWithoutCreditKey`、本機 IPC 與 helper channel 名稱、`parseApiCreditSpendReport` |
| `electron/api-credit-ledger.ts` | `ApiCreditLedger`（`record` / `usage` / `calibrate` / `snapshot`） |
| `electron/main.ts` | 帳本實例、`readApiCreditWorkerSettings`、`apiCreditWorkerForWhoami`、兩個本機 IPC、三個入帳接線 |
| `electron/terminal-command-handlers.ts` | `disabled` 與新順序、`terminal:report-api-cost` 的入帳、`terminal:report-api-credit-spend` |
| `electron/terminal-query-handlers.ts` | whoami 的 `apiCreditWorker` |
| `electron/claude-agent-manager.ts` | `recordPanelApiCreditCost`、`apiCreditCostSeen` |
| `electron/remote/helper-capability.ts` | `terminal:report-api-credit-spend` = `['tower', 'worker']` |
| `electron/remote/headless-entry.ts` | `getApiCreditWorker: whoamiWithoutCreditKey` |
| `scripts/bat-batch.mjs` | `reportBatchSpend`（channel 名稱是複本，測試比對） |
| `scripts/bat-p-worker.mjs` | `shouldSendHelp`、`CLAUDE_FAILURE_REASONS`（C-5 ② 修正） |
| `scripts/bat-mcp.mjs` | `bat_whoami` 說明與摘要 |
| `src/components/ApiCreditWorkerSection.tsx` / `src/stores/settings-store.ts` | Settings 區塊、`setApiCreditWorkerEnabled` / `setApiCreditWorkerNumber`；字串 `settings.apiCreditWorker.*`（三語） |

### 驗證

- `src/lib/__tests__/api-credit-worker.test.ts`：設定正規化、帳單日（月底、2 月、閏年、跨年、時區與 DST）、剩餘估計（未設預算、超支下限 0、浮點）、校正只算本期、C-1 形狀與 headless、帳本項目與批次回報的解析。
- `electron/__tests__/api-credit-ledger.test.ts`：lazy userData、往返、0 / 負數 / 過大不記、並行寫入序列化、400 天、壞檔備份重建、個別壞項目、寫入失敗、校正與下一期失效、🔴 檔案與日誌沒有假 key 的任何 8 碼片段、不 import electron。
- `electron/__tests__/terminal-query-handlers.test.ts`：whoami 只給已宣告塔台、Promise、list / get-state 沒有、失敗時不帶。
- `electron/__tests__/api-credit-worker-dispatch.test.ts`：`disabled`（預設 / false / 非 true）不取 key 不建分頁、檢查順序、🔴 開關不影響沒帶 `--credit` 的派工；既有 W1 測試改成開關開啟（`remote` 測試改為「builder 已跑、仍不取 key 不建分頁」，反映 C-3 新順序），K-7 測試改為「只有 whoami 與 MCP 宣告」。
- `electron/__tests__/api-credit-worker-wrapper.test.ts`：入帳一次、重複不記、重跑算新的、被拒不記；`terminal:report-api-credit-spend`（只記自己的 API 分頁、數字、headless `NOT_FOUND`、授權）。
- `electron/__tests__/api-credit-panel.test.ts`：面板每個 query 記差額、新 query 歸零、0 不記、一般面板不記。
- `electron/__tests__/api-credit-worker-w3.test.ts`：source guard（本機 IPC、設定單一入口、順序、`apiCreditEnv()` 仍只有兩個呼叫者、帳本不碰 key、共用模組沒有 electron / DOM import、沒有完整金鑰樣式）。
- `scripts/__tests__/bat-p-worker.test.mjs`：C-5 ② 修正（每個原因代號 × 找不到 / 同號 / 讀不到 / 未收尾 / 終態）；`scripts/__tests__/bat-batch.test.mjs`：回報一次、失敗不影響結束碼、dry-run 不送、channel 名稱一致；`scripts/__tests__/bat-mcp.test.mjs`：說明與摘要。
- `src/components/__tests__/api-credit-worker-section.test.tsx`：預設停用、數值存 / 清 / 拒、校正頁內確認、遠端停用、三語鍵一致、掛在 key 區塊之後、settings store。
- 實機不需要（W5 由使用者以真 key 驗收）。

## CLAUDE.md 原文（T1151 移出）

T1151（2026-12-20）把 CLAUDE.md 對應小節瘦身到摘要。下列是瘦身前 CLAUDE.md 該節被改寫或移出的行，逐字保留（含 🔴 必守規則的完整原文）；CLAUDE.md 仍留每條 🔴 規則句、唯一實作位置與本檔連結。本檔上文與下列原文不一致時，以較新的上文為準，並在改功能時一起更新。

### API 額度模式（PLAN-078）

- 用途：PLAN-078（訂閱與 API 額度分流）。W0（T1147）：輸出遮罩補上互動式 claude 詢問畫面的「`sk-` 金鑰前綴 `...`（或 `…`）＋末碼」寫法（`redactTerminalSecrets` 的 `sk` 規則，末碼 4 碼以上），縮圖預覽（`outputPreview` / `textPreview`）也經遮罩；主行程偵測到繼承來的 `ANTHROPIC_API_KEY` / `ANTHROPIC_AUTH_TOKEN` 時記一行 `[api-key-hint] inherited: <名稱>`，並在第一個本機主視窗提示一次。W1（T1148）：Settings → 進階「API 額度 key」貼上 Anthropic API key，主行程以 safeStorage 加密存在 `<userData>/api-credit-key.json`；之後只有 W2 的「API 模式」分頁 / 面板在 spawn 時用它（扣 API 額度），其他分頁照舊扣訂閱，W1 只做存放與取用介面。
- 🔴 不帶 key 的輸出遮罩結果逐字不變；縮圖預覽只遮已截短的結果（T0667 上限與 150 ms flush 不改），**最後一行完整了才遮**（上一次預覽會接上新輸出再算，先遮半個值會讓剩下的漏出來）。
- 🔴 繼承 key 只提示、不去掉（`buildPtyEnv` / `sdkSpawnEnv` 不改）；日誌、IPC、畫面只有變數名稱；IPC `api-key-hint:claim` 是本機 `ipcMain.handle`（非 helper channel、不 proxied），只給第一個 `senderIsLocalWindow` 的視窗；whenReady 裡才讀 `process.env`。
- 🔴 key 只在主行程記憶體與加密檔：IPC 回傳、事件、日誌、settings.json、錯誤訊息不含 key 或任何片段（含長度、前後碼）；renderer 只在儲存時單向送一次、拿不回來；日誌只記狀態代碼。加密一律經 `electron/remote/secrets.ts` 的 async strategy，只能明文（`PlaintextStrategy`、Linux `basic_text`）時拒存，磁碟上的明文紀錄不使用。

### T1153 改寫前的原文

T1153（W2）把 CLAUDE.md 該節下列一行的結尾「目前沒有呼叫者」改成「唯一呼叫者是 W2 的 PtyManager `creditEnv`」（source guard 同步改），改寫前原文：

- 🔴 `api-credit:status|set|clear|test` 只是 `main.ts` 的 `ipcMain.handle`（不進 `registerHandler` / `PROXIED_CHANNELS` / `HELPER_CHANNEL_ROLES`），遠端 profile 視窗的區塊停用；🔴 W1 不注入（`buildPtyEnv` / `sdkSpawnEnv` / 啟動命令不變），`apiCreditEnv()` 只給主行程、目前沒有呼叫者（source guard）。

### T1155 改寫前的原文

T1155（W4）為了放進 W3、W4 各一行，把 CLAUDE.md 該節下列兩行精簡（非 🔴 文字），改寫前原文：

- 用途：PLAN-078（訂閱與 API 額度分流）。W0（T1147）：輸出遮罩與縮圖預覽補上 `sk-` 金鑰「前綴 `...`（或 `…`）＋末碼」寫法；繼承的 `ANTHROPIC_API_KEY` / `ANTHROPIC_AUTH_TOKEN` 記一行 `[api-key-hint] inherited: <名稱>` 並在第一個本機主視窗提示一次。W1（T1148）：Settings → 進階「API 額度 key」以 safeStorage 加密存在 `<userData>/api-credit-key.json`，只供 W2 的「API 模式」分頁 / 面板使用。
- 原則全文、遮罩規則與已知限制、提示規則、key 存放的介面 / 檔案格式 / 日誌、API 分頁、驗證：[docs/agent-guide/api-credit-mode.md](docs/agent-guide/api-credit-mode.md)

### T1157 改寫前的原文

T1157（W5）為了放進 W5 一行，精簡 CLAUDE.md 該節下列非 🔴 文字；並因 W5 多了一個 `apiCreditEnv()` 呼叫者，改寫 W1 那行 🔴 規則結尾的事實描述（source guard 同步改）。改寫前原文：

- 用途：PLAN-078（訂閱與 API 額度分流）。W0（T1147）：遮罩補 `sk-` 截短寫法、繼承 key 提示一次；W1（T1148）：Settings → 進階「API 額度 key」加密存 `<userData>/api-credit-key.json`。
- 🔴 `api-credit:status|set|clear|test` 只是 `main.ts` 的 `ipcMain.handle`（不進 `registerHandler` / `PROXIED_CHANNELS` / `HELPER_CHANNEL_ROLES`），遠端 profile 視窗的區塊停用；🔴 W1 不注入（`buildPtyEnv` / `sdkSpawnEnv` / 啟動命令不變），`apiCreditEnv()` 只給主行程，唯一呼叫者是 W2 的 PtyManager `creditEnv`（source guard）。
- W2 那行開頭（🔴 之前）：W2（T1153）：「+」→「終端 ▸」→「終端（API 額度）」開 shell 分頁（`creditMode: 'api'`，只存旗標），只有該 PTY 的 env 有 `ANTHROPIC_API_KEY`；縮圖 / 標題列固定「API」徽章，標題後綴經 `setAutoTitle`。
- W3（T1154）：片段 api-tab 一律開新 API 分頁、經 sendLaunchCommand 送出，🔴 不寫目前分頁，被拒不建不送；見 docs。
- W4 那行的「唯一實作 `workspaceDefaultCreditMode`（`src/lib/credit-mode.ts`）；」（改為不寫檔名，W2 那行已列 `src/lib/credit-mode.ts`）。
- 唯一實作那行的「（不 import electron），`main.ts` / `preload.ts` / `App.tsx` 只接線；W1」（刪去「`main.ts` / `preload.ts` / `App.tsx` 只接線」）。
- 原則全文、遮罩、提示、key 存放、API 分頁、片段、工作區預設、驗證：[docs/agent-guide/api-credit-mode.md](docs/agent-guide/api-credit-mode.md)

### T1165 改寫前的原文

T1165（PLAN-079 W1）為了放進「PLAN-079 W1」一行並維持字元數，精簡 CLAUDE.md 該節下列非 🔴 文字（🔴 句不變），改寫前原文：

- 用途：PLAN-078（訂閱與 API 額度分流）。W0（T1147）遮罩與繼承 key 提示；W1（T1148）Settings → 進階存 key（safeStorage 加密）。
- W2 那行開頭（🔴 之前）：W2（T1153）：「+」→「終端（API 額度）」shell 分頁只有自己的 env 有 key（只存旗標 `creditMode: 'api'`，「API」徽章，標題經 `setAutoTitle`）。
- W2 那行 🔴 之後、「唯一實作」之前：不提供帶 key 的互動式 Claude CLI 分頁。
- W3（T1154）：片段 api-tab 一律開新 API 分頁、經 sendLaunchCommand 送出，🔴 不寫目前分頁，被拒不建不送。
- W4 那行開頭：W4（T1155）：工作區設定只讓「+」→「終端」預設開 API 分頁，
- W5 那行開頭（🔴 之前）：W5（T1157）：「Claude Agent（API 額度）」面板的 key 每次 query 前由主行程取得、只經 `sdkSpawnEnv(…, { apiKey })` 進其 `options.env`。
- 唯一實作那行的 W1：`ApiCreditKeyStore`（`electron/api-credit-key.ts`，不 import electron、userData lazy）（「userData lazy」是 CLAUDE.md「Logging」節 BUG-119 規則 ② 對所有模組的要求）。

### T1166 改寫前的原文

T1166（PLAN-079 W2）為了放進「W2（T1166）」一行並維持字元數，精簡 CLAUDE.md 該節下列非 🔴 文字（🔴 句不變），改寫前原文：

- 用途：PLAN-078（訂閱與 API 額度分流）。W0（T1147）遮罩、key 提示；W1（T1148）存 key。
- W2 那行開頭（🔴 之前）：W2（T1153）：「+」→「終端（API 額度）」shell 分頁（旗標 `creditMode: 'api'`，「API」徽章）。
- W3 那行開頭：W3（T1154）：片段 api-tab 開新 API 分頁送出，
- W4 那行開頭：W4（T1155）：工作區預設只用於「+」→「終端」，唯一實作 `workspaceDefaultCreditMode`；
- W5 那行開頭（🔴 之前）：W5（T1157）：API 額度面板的 key 每次 query 前取得、只經 `sdkSpawnEnv(…, { apiKey })` 進 `options.env`。
- PLAN-079 W1 那行開頭（🔴 之前）：PLAN-079 W1（T1165）：塔台 `--credit api` 派 API 額度 Worker（`claude -p`），拒絕 exit 14。
- 唯一實作那行：唯一實作：W0 `src/lib/terminal-output-redaction.ts`、`redactPreview`（`src/lib/thumbnail-preview.ts`）、`electron/inherited-api-key-hint.ts`（不 import electron）；W1 `ApiCreditKeyStore`（`electron/api-credit-key.ts`，不 import electron）、`src/components/ApiCreditKeySection.tsx`。

### T1167 改寫前的原文

T1167（PLAN-079 W3）為了放進「W3（T1167）」一行並維持字元數（99,974 → 99,945），精簡 CLAUDE.md 下列非 🔴 文字（🔴 句不變），改寫前原文：

- 用途：PLAN-078 訂閱與 API 額度分流（W0 遮罩、key 提示；W1 存 key）。
- PLAN-079 W1 那行開頭（🔴 之前）：PLAN-079 W1（T1165）：`--credit api` 派 API Worker（`-p`），拒絕 exit 14。
- W2（T1166）那行（🔴 之前）：W2（T1166）：包裝程式 `scripts/bat-p-worker.mjs`；工單未收尾才代送「需要協助」，`apiCost`（`terminal:report-api-cost`）`final` 前 close 延後 ≤ 30 分。（「工單未收尾才代送」在 T1167 的 C-5 ② 修正後已不完整，見「API 額度 Worker 包裝程式」節的契約 C-5。）
- 「helper 唯讀查詢 channel」節最後一行的連結說明：完整契約表、state / cursor 規則、遮罩樣式、shim 須知、已知限制、驗證清單：（連結不變）
- 「Claude 分頁的 session 名稱」節最後一行的連結說明：完整格式、降級表、headless 行為、日誌、pwsh / cmd(950) / Git Bash 編碼實測、已知限制、T0644 入口、`scope: 'towers'` 契約、驗證清單：（連結不變）

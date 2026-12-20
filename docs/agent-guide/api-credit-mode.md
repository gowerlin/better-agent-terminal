# API 額度模式（PLAN-078）：必守原則、輸出遮罩、繼承 key 提示

> CLAUDE.md「API 額度模式：遮罩與繼承 key 提示（PLAN-078 W0 / T1147）」節的完整說明。改這個功能時兩邊一起更新。
> PLAN-078 的總文件：W0（T1147）先寫「必守原則」「輸出遮罩」「繼承 key 提示」三節；之後的工單（key 加密存放、API 模式分頁、片段、工作區預設、面板、Batches）各自補節。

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

### 縮圖預覽

- 🔴 T0667 / T0714 的不變式不動：`PREVIEW_INPUT_TAIL_CHARS` / `PREVIEW_LINES` / `PREVIEW_LINE_MAX_CHARS` 與 150 ms flush 都不改。遮罩只套在**已截短的預覽**上（≤ `PREVIEW_MAX_CHARS` = 2,055 字），所以一次 flush 的處理對輸入長度仍是線性。替換字串可能比原值長（例 `A_TOKEN=bc` → `A_TOKEN=[REDACTED:secret-env]`），遮完再以同樣的上限截一次。沒有東西要遮時原樣回傳。
- 🔴 **最後一行等到完整了才遮**（後面已經有 `\n`）。`TerminalThumbnail` 每次 flush 會把上一次的預覽接上新輸出再算一次，而只有最後一行還會變長：如果把 `GH_TOKEN=ab` 或剛印到一半的 key 先遮成 `[REDACTED:…]`，下一次 flush 接上的剩餘部分就跟在替換字串後面，沒有規則會再對到它（各規則都略過已遮的值）。保留原樣的話，這一行在完整的那次 flush 會整段被遮掉。
- 唯一實作 `redactPreview`（同檔，不匯出），`outputPreview` / `textPreview` 的最後一步呼叫它。
- 不套用：agy 分頁的畫面預覽（`src/lib/terminal-screen-preview.ts`，T1013，讀 xterm 可見畫面）本單未改。

### 已知限制

- 縮圖預覽的最後一行在完整之前不遮：例如 `printf "$KEY"` 後面沒有換行、提示列接在同一行，該行在下一個 `\n` 出現前照原樣顯示。
- 縮圖預覽每行只留前 256 字（T0667）：key 剛好跨過第 256 字時，留下的前段如果不足 20 字（`sk-` 之後）就不會被當成 key，原樣顯示這一小段。
- 只看文字樣式：`.claude.json` 內容裡單獨的 20 碼（沒有前綴與 `...`）、別家格式不同的縮寫寫法，都不在規則內。
- 遮罩不是終端模擬：xterm 分頁本身照常顯示完整輸出，遮罩只作用於縮圖與 `read-output`。

### 驗證

- `src/lib/__tests__/terminal-output-redaction-key-tail.test.ts`：詢問畫面的版面（框線、變數名稱、Yes / No）、`…`、末碼 4～40 碼、被結尾截斷、不該遮的字（3 碼末碼在文字中間、`task-...`、`disk-…`）、遮過的文字再遮不變。
- `src/lib/__tests__/thumbnail-preview-redaction.test.ts`：完整行的 key、帶顏色與框線的詢問畫面、分兩次 flush 的 `NAME=value`、分四次 flush 的縮寫 key、Claude 面板文字、上限、沒有東西要遮時逐字相同。
- 既有 `terminal-output-redaction.test.ts` / `thumbnail-preview.test.ts` / `terminal-screen-preview.test.ts` 不改、全過。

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

# 遠端附件上傳暫存（PLAN-038）

> CLAUDE.md「遠端附件上傳暫存（PLAN-038 / T0832）」節的完整說明。設計 SoT：T0828 回報區〈調查結論〉2–5、7；使用者裁決 D272；介面契約：T0832 回報區〈介面契約〉（T0833–T0835 依此實作，不得單方更改）。

## 用途

遠端視窗（SSH、Docker 掛載外、WSL 其他 distro）附加 / 拖放的本機檔案，遠端 agent 讀不到（T0437 拒絕並提示）。PLAN-038 讓 client 把檔案內容經既有 WSS invoke 分塊傳到視窗所連的 host，暫存在 host 的 `<dataDir>/uploads/` 下，再把 host 路徑放進 prompt。

| 工單 | 範圍 | 狀態 |
|---|---|---|
| T0832（U1） | host 端暫存模組、4 個 `upload:*` channel、`claude:dispose-session` 清理、契約 | 本文件 |
| T0833（U2） | client 端上傳驅動（三種來源、依視窗 profile 轉送、stop-and-wait、重試、取消、進度） | 本文件「client 端（T0833）」 |
| T0834（U3） | Claude / Codex 面板接線（送出時上傳、chip 進度、取消、失敗退回） | 本文件「面板接線（T0834）」 |
| T0835（U4） | 終端分頁接線（拖放、SSH / Docker 的 Ctrl+V 貼圖）、分頁關閉刪暫存 | 本文件「終端接線（T0835）」 |

T0832 完成後使用者看不到任何變化：沒有 caller。失敗一律退回 T0437 的拒絕（D272），不加 Settings 開關。

## 必守規則

- 🔴 `upload:*` 不得加進 `HELPER_CHANNEL_ROLES`（`electron/remote/helper-capability.ts`）：helper / PTY 權杖呼叫不到（RemoteServer 回 `Forbidden: channel-not-allowed`）；handler 另外以 `ctx.helper` 回 `FORBIDDEN`（縱深防禦）。只有 server token 的 client 連線與本機 IPC 呼叫得到；持 server token 的 client 本來就能 `pty:write`，上傳不增加權限。
- 🔴 `upload:finish` 的 `serverPath` 不得被 `toClient` 正規化：列在 `SERVER_PATH_RESULT_CHANNELS`，不在 `PATH_RETURNING_CHANNELS`（它要原樣進給 host 上 agent 的 prompt）。
- 🔴 日誌只記 uploadId、session key 前 8 碼、大小、副檔名、結果、errno；不記檔名、內容、完整 session key。
- 🔴 外部輸入：session key 必須符合 `/^[a-zA-Z0-9._-]+$/`（≤ 128 字、不是 `.` / `..`）；所有路徑 `path.resolve` 後確認在 `<dataDir>/uploads/` 之下。
- 🔴 `electron/upload-staging.ts` 與 `electron/handlers/uploads.ts` 不 import electron（headless-electron-free 守門）；`UploadStaging` 只在第一次使用時呼叫 `getDataDir()`，不在 import 期取 userData（CLAUDE.md Logging 節規則 ②）。
- 暫存目錄**不加進** `workspace:sync-roots`（T0406 sandbox 只管 BAT 自己的 `fs:*`；加進去會讓檔案樹 / 預覽讀得到所有 session 的上傳）。

## 唯一實作

| 位置 | 內容 |
|---|---|
| `electron/upload-staging.ts` | `UploadStaging`（`begin` / `chunk` / `finish` / `abort` / `disposeSession` / `sweep` / `startSweeper`）、`UPLOAD_LIMITS` / `UPLOAD_TTL`、`sanitizeUploadName`、`isValidSessionKey`、錯誤碼 `UploadErrorCode` |
| `electron/handlers/uploads.ts` | `registerUploadHandlers`（4 個 channel，`UPLOAD_CHANNELS`） |
| `electron/handlers/claude.ts` | `ClaudeHandlerDeps.onSessionDisposed`（`claude:dispose-session` 之後呼叫，回傳值不變） |
| `electron/main.ts` | 模組層 `uploadStaging`（`getDataDir: () => app.getPath('userData')`）、`registerUploadHandlers`、`app.whenReady` 內 `uploadStaging.startSweeper()` |
| `electron/remote/headless-entry.ts` | `createHeadlessUploadModule`（每個 server 一個 `UploadStaging`，註冊時掃一次＋每小時，disposer 停計時器）；`createHeadlessHandlerModules({ upload: { onStaging } })` 交出實例 |
| `electron/remote/protocol.ts` / `path-aware-channels.ts` | `PROXIED_CHANNELS`、`PATH_FREE_CHANNELS`、`SERVER_PATH_RESULT_CHANNELS`（`upload:finish`） |

## 暫存目錄

- 位置：`<dataDir>/uploads/<sessionKey>/<uploadId>/<檔名>`。dataDir：本機 BAT = userData（`%APPDATA%\BetterAgentTerminal[-runtime-N]` 等）；headless = bat-server dataDir（Linux `~/.local/share/bat-server`，`XDG_DATA_HOME` 優先）。
- `uploadId`：host 產生，`crypto.randomBytes(8)` hex（16 字）；每次上傳一個新目錄（`mkdir` 不帶 recursive，目錄已存在就失敗），同名檔不會互相覆蓋。
- 寫入中是 `<檔名>.part`（`open(…, 'wx', 0o600)` 建立，之後 append），`finish` 比對 sha256 後 rename。
- 權限（POSIX）：`uploads/`、session、upload 目錄 0700（`mkdir({ mode })` 後再 `chmod`，已存在的較寬目錄也收緊）；檔案 0600。Windows host 沿用 `%APPDATA%` 的 ACL。

### 檔名清理（`sanitizeUploadName`，各平台同一結果）

1. 只取 basename（`/` 與 `\` 都當分隔）。
2. 去掉控制字元（U+0000–U+001F、U+007F–U+009F）；`< > : " | ? *` 改成 `_`。
3. 去掉開頭空白、結尾的點與空白；結果是空的（含 `.` / `..`）→ `file`。開頭的點保留（`.bashrc`）。
4. Windows 保留裝置名（`CON` / `PRN` / `AUX` / `NUL` / `COM0–9` / `LPT0–9`，不分大小寫、含副檔名）前面加 `_`。
5. 長度：≤ 120 個 code point 且 ≤ 200 UTF-8 位元組（ext4 / APFS 單一名稱上限 255 位元組，含 `.part` 仍有餘裕），保留副檔名（副檔名 > 20 字時視為檔名的一部分）；不切開代理對。

空白會保留（`截圖 2026-11-04.png`），放進 prompt 時的引號 / 跳脫由 T0834 / T0835 處理。

## 上限（D272）

| 上限 | 值 | 誰檢查 | 錯誤碼 |
|---|---|---|---|
| 單檔 | 50 MiB | host `begin` | `TOO_LARGE` |
| 單次送出合計 | 100 MiB | client（T0833） | — |
| 單次送出檔數 | 10 | client（T0833） | — |
| 每個 session key 暫存合計（已完成＋進行中宣告大小） | 500 MiB | host `begin` | `QUOTA` |
| 每個 session key 同時進行中 | 10 | host `begin` | `TOO_MANY` |
| 單一 chunk（原始位元組） | 256 KiB（base64 約 342 KiB） | host `chunk` | `BAD_CHUNK` |
| 磁碟可用空間 | ≥ 檔案大小 + 64 MiB | host `begin`（`fs.statfs`；拿不到就略過並記一行） | `NO_SPACE` |

常數：`UPLOAD_LIMITS`（`electron/upload-staging.ts`），client 端共用同一份。配額超過時不自動刪舊檔（避免刪掉 agent 還要讀的檔）。

## 清理

| 時機 | 動作 |
|---|---|
| `claude:dispose-session(sessionId)`（面板關閉，Claude 與 Codex 都會） | 刪 `<uploads>/<sessionId>/`，中止該 session 進行中的上傳 |
| 終端分頁關閉（T0835） | host 的 PTY 真正結束（`pty:kill` / 程序結束，不含 ⏻ 重啟）後 10 s，該 PTY id 沒有再執行 → `disposeSession(ptyId)`（`createPtyUploadDisposer`，見「終端接線（T0835）」） |
| 啟動時＋每小時（`startSweeper`） | 刪最後寫入超過 24 h 的上傳；刪還有 `.part`、超過 10 分鐘、且不屬於進行中上傳的目錄（前一個行程留下的）；刪空的 session 目錄 |
| 進行中上傳 10 分鐘沒有新 chunk | `begin` 與 sweep 時中止並刪除 |

不採「回合結束即刪」：agent 之後的回合可能再讀同一檔（T0828〈調查結論〉3）。連線中斷不續傳：該次上傳由 10 分鐘閒置規則清掉。

## 傳輸

- 沿用 invoke frame，不加 binary frame；stop-and-wait（一次一個 chunk 在途，等回應再送下一塊），多檔依序上傳（T0828〈調查結論〉2）。
- `chunk` 的 offset 必須等於已收位元組；**重送上一塊**（同 offset、同長度、同 sha256）回 `{ ok: true, received }` 而不重寫，讓 invoke 逾時後重試 1 次是冪等的。其他不連續 → `BAD_OFFSET`。
- 同一個 upload 的 chunk / finish / abort 在 host 端排隊執行；sha256 邊收邊算，`finish` 不重讀檔。
- 舊 bat-server 沒有 handler → invoke 失敗 `No handler for channel: upload:begin`，client 退回 T0437 拒絕。

## client 端（T0833）

T0833 完成後使用者仍看不到變化：caller 是 T0834（面板）與 T0835（終端）。

### 必守規則

- 🔴 main 不讀 renderer 自己給的路徑（T0436）。三種來源：`file` = renderer 手上的 `File` / `Blob`，由 renderer `slice()` 成 256 KiB 交給 main；`path` = main 自己從 `dialog:select-attachments` 回給**同一個視窗**的路徑（`UploadClient.noteSelectedPaths`，其他路徑一律 `NOT_SELECTED`、不 stat、不讀）；`clipboard-image` = main 自己讀剪貼簿 PNG（`readClipboardPng`）。
- 🔴 `upload-client:*` 是本機 `ipcMain.handle`，**不在** `PROXIED_CHANNELS`、不在 `HELPER_CHANNEL_ROLES`。main 依呼叫視窗綁定的 profile 轉送到**該 profile 自己的** live `RemoteClient`（路由規則與 `bindProxiedHandlersToIpc` 相同：`resolveUploadRoute`，detached 視窗用父視窗的 profile）；本機視窗 → `NOT_REMOTE`（不上傳，照舊附加路徑），遠端視窗沒有 live 連線 → `NOT_CONNECTED`。🔴 絕不 fallback 本機、不借用別的 profile 的連線。
- 🔴 stop-and-wait：每個 transfer 一次只有一個 call 在途（第二個 → `BUSY`），一次送出的多檔依序上傳（renderer driver）。只有 chunk 的 invoke **逾時**（`Remote invoke timeout:`）重送同一塊 1 次（同 offset、同 base64）；其他錯誤、第二次逾時、host 拒絕 → 該檔失敗並 `upload:abort`（best effort）。`begin` / `finish` 不重試（重送 `begin` 會在 host 多開一個上傳）。
- 🔴 sha256 由 main 對**實際送出且 host 已確認**的位元組邊送邊算（重送不重算）。
- 🔴 日誌 `[upload-client] …` 只記 transfer / upload id、session key 前 8 碼、大小、副檔名、結果；不記檔名、路徑、內容（契約 C-10）。

### 唯一實作

| 位置 | 內容 |
|---|---|
| `electron/upload-client.ts` | `UploadClient`（`prepare` / `begin` / `chunk` / `finish` / `run` / `abort` / `disposeSender` / `expireIdle` / `noteSelectedPaths`）、`classifyInvokeError`、`UPLOAD_CLIENT_TIMEOUTS`；不 import electron（main 經 `UploadClientDeps` 注入路由、invoke、剪貼簿、進度推送） |
| `electron/main.ts` | 模組層 `uploadClient`、`resolveUploadRoute`、`trackUploadSender`（視窗 `destroyed` → `disposeSender`）；`registerLocalHandlers` 的 6 個 `ipcMain.handle('upload-client:…')`；`dialog:select-attachments` 記下回傳的 `files` |
| `electron/preload.ts` / `src/types/electron.d.ts` | `window.electronAPI.upload`（`RemoteUploadApi`） |
| `src/lib/remote-upload.ts` | renderer driver `uploadToRemoteHost(sessionKey, sources, { onProgress, signal })`、型別、`REMOTE_UPLOAD_LIMITS`（`UPLOAD_LIMITS` 的鏡像，parity 測試守住）、`stopsRemainingUploads` |

### IPC（本機）

| channel | 參數 | 回傳 | 用於 |
|---|---|---|---|
| `upload-client:prepare` | `(sessionKey, sources: RemoteUploadSourceDescriptor[])` | `{ ok, batchId, items: [{ ok, transferId, kind, name, size } \| failure] }` 或 failure | 全部來源；不連網 |
| `upload-client:begin` | `(transferId)` | `{ ok, chunkBytes }` | `file` |
| `upload-client:chunk` | `(transferId, offset, data: Uint8Array)` | `{ ok, received }` | `file` |
| `upload-client:finish` | `(transferId)` | `{ ok, serverPath, size }` | `file` |
| `upload-client:run` | `(transferId)` | `{ ok, serverPath, size }` | `path` / `clipboard-image`（main 讀檔並跑完 begin → chunks → finish） |
| `upload-client:abort` | `(transferId \| batchId)` | `{ ok: true, aborted: n }`（冪等） | 取消 |
| `upload-client:progress`（main → renderer 事件） | `{ batchId, transferId, received, size }` | — | host 每確認一塊推一次 |

失敗一律 `{ ok: false, code, message }`，不丟例外（`message` 只供日誌）。transfer 綁呼叫的視窗：別的視窗的 id → `NOT_FOUND`。

### renderer driver（給 T0834 / T0835）

```ts
import { uploadToRemoteHost } from '../lib/remote-upload'

const outcome = await uploadToRemoteHost(sessionId /* 面板 sessionId 或終端 PTY id */, [
  { kind: 'file', file },              // 拖放的 File
  { kind: 'path', path },              // dialog:select-attachments 回傳的 files[i]
  { kind: 'clipboard-image' },         // 終端 Ctrl+V 的圖片
], { onProgress, signal })
// outcome.items[i]: { ok: true, name, serverPath, size } | { ok: false, code, message, name? }
```

- 不丟例外；IPC 失敗 → `TRANSPORT`。結果順序與 `sources` 相同；`name` 是原檔名（面板顯示用），`serverPath` 原樣放進 prompt（契約 C-7，自己加引號）。
- 一檔失敗不影響下一檔；`stopsRemainingUploads(code)` 為真（`NOT_REMOTE` / `NOT_CONNECTED` / `SERVER_TOO_OLD` / `TRANSPORT` / `CANCELLED` / `FORBIDDEN`）時其餘的檔不再嘗試、回同一個 code。
- `signal` abort → 送 `upload-client:abort(batchId)`，在途的那一塊回來後結束，未完成的項目 `CANCELLED`、`outcome.cancelled = true`。
- 任何 `ok: false` → 該附件退回 T0437 拒絕＋toast（D272）。`NOT_REMOTE` 表示本機視窗，照舊直接附加路徑。

### 上限（client 端，D272 / 契約 C-9）

| 上限 | 檢查 | 結果 |
|---|---|---|
| 一次送出 > 10 檔 | `prepare` | 整批 `TOO_MANY_FILES`，不上傳 |
| 一次送出合計 > 100 MiB（只算可上傳的項目） | `prepare` | 整批 `SEND_TOO_LARGE`，不上傳 |
| 單檔 > 50 MiB | `prepare` | 該項 `TOO_LARGE`，其他照傳 |
| 一個視窗同時持有 > 20 個 transfer | `prepare` | 整批 `TOO_MANY` |
| transfer 10 分鐘沒有 call（renderer 中途消失） | 下一次 `prepare` | 取消並 `upload:abort` |

`clipboard-image` 來源（T0895，BUG-216 後續）：main 以 `readClipboardPng(clipboard, { refuseAboveBytes: CLIPBOARD_UPLOAD_EARLY_REFUSE_BYTES })` 讀剪貼簿；原始 PNG 大於 65,536,000 bytes（50 MiB × 1.25）時不把資料讀進 main、不解碼，回 `TOO_LARGE`（訊息與讀完後超過 50 MiB 相同：`image is larger than 52428800 bytes`）。50 MiB～門檻之間照舊讀完、以讀回的位元組數比 50 MiB（T0893 實測原始與讀回差距 ≤ 4.6%，25% 餘裕讓邊界附近結果不變）。只有 `ClipboardImageTooLargeError` 對應 `TOO_LARGE`，其他讀取錯誤仍 `SOURCE_ERROR`。

### client 端錯誤碼（host 的碼見上方「上限」與 T0832 契約 C-3，原樣轉回）

| code | 何時 |
|---|---|
| `NOT_REMOTE` | 本機視窗 |
| `NOT_CONNECTED` | 遠端視窗沒有自己 profile 的 live 連線（prepare 時或途中斷線） |
| `SERVER_TOO_OLD` | host 回 `No handler for channel: upload:…`（T0832 前的 bat-server） |
| `TRANSPORT` | 其他 invoke 失敗 / 逾時（chunk 已重送 1 次）、host 回傳形狀不對 |
| `CANCELLED` | 取消 |
| `BUSY` | 同一 transfer 已有 call 在途 |
| `NOT_SELECTED` | `path` 不是 main 從附件對話框回給這個視窗的 |
| `SOURCE_ERROR` | 檔案不存在 / 不是一般檔 / 上傳中變短、剪貼簿沒有圖片 |
| `SEND_TOO_LARGE` / `TOO_MANY_FILES` | 見上表 |

### 已知限制

- `path` 來源只認 `dialog:select-attachments` 的 `files`（非圖片）；面板的圖片仍走 data URL（T0436），拖放的非圖片檔由面板保留 `File` 物件走 `file` 來源（T0834）。
- 剪貼簿圖片在 `prepare` 時讀取並暫存在 main 記憶體（≤ 50 MiB），`run` 結束即釋放；只 prepare 不 run 的由 10 分鐘閒置規則或 `abort(batchId)` 釋放（driver 結束時一定送）。
- 不續傳：連線中斷 = 該次失敗（host 由 10 分鐘閒置規則清掉部分檔）。

## 面板接線（T0834）

Claude / Codex 面板的檔案附件在**送出時**上傳（不是附加時：附加後又移除的檔不會上傳，也不用追蹤清理）。

### 必守規則

- 🔴 只在 `remote:resolve-client-paths` 的答覆不可達且有 `reason`（`invalid-path` 除外）時上傳；可達的（本機視窗、WSL 同 distro、`/mnt/c`、Docker 掛載內）照舊送 `@<host 路徑>`，不呼叫任何 `upload` API。沒有答覆 / 答覆對不上 / `invalid-path` 照舊拒絕（fail-closed）。
- 🔴 上傳失敗、超過上限（D272）、舊 bat-server（`SERVER_TOO_OLD`）、斷線 → 該附件不附加＋toast（句型見下方〈提示文字〉，T0843），其餘照送；沒有其他可送的內容時只移除被拒的 chip、不送出（同 T0437）。不加 Settings 開關（D272）。
- 🔴 上傳完成後才進入既有送出路徑（T0815 排進同一個 query、`queuedNoteKey`、權限卡 / 提問卡、T0842 的失敗復原都不變）；上傳期間主回合可能開始或結束，所以**有上傳時**改讀 `isStreamingRef` / `isInterruptedRef`，沒有上傳時仍用送出當下的 state（行為與 T0834 前相同）。
- 🔴 圖片不走上傳：照舊 data URL ＋ T0842 的遠端圖片預算 `checkRemoteImageBudget`（在上傳之前檢查）；非圖片附件走上傳，不計入圖片預算。
- 上傳期間：送出鍵停用（Enter 也不送，`uploadAbortRef` 守門）、輸入框 `readOnly`、不能加附件（拖放 / 貼上 / 對話框都被忽略）、「+」隱藏、圖片的 × 停用；檔案 chip 顯示「上傳中 N%」，chip 的 × 變成「取消上傳」。
- 取消：chip 的 × 或在輸入框按 Esc（上傳期間 Esc 不清除草稿）→ 整批取消（`AbortController` → driver 送 `upload-client:abort(batchId)`），不送出、輸入與附件保留，toast「已取消上傳」。面板卸載時也取消。
- 來源：拖放 / macOS Finder 貼上的檔保留 `File`（`AttachedFile.file`）走 `file` 來源（renderer 分塊）；對話框選的檔沒有 `File`，走 `path` 來源（main 已記白名單）。session key = 面板的 `sessionId`（契約 C-5）。
- 顯示：上傳的檔在本機訊息的附件註記用原檔名；其他檔照舊取 host 路徑最後一段。

### 唯一實作

| 位置 | 內容 |
|---|---|
| `src/lib/client-paths.ts` | `resolveAttachmentsForSend`（解析 → 分類 `classifyResolvedPaths` → 一次 `uploadToRemoteHost` → `serverPaths` / `displayNames` / `rejected` / `uploadFailed` / `cancelled`，不丟例外）、`isUploadableReason`、`uploadFailureReason`（code → `claude.uploadError.*`）、`attachmentRefusalText`（toast 文字） |
| `src/components/ClaudeAgentPanel.tsx` / `CodexAgentPanel.tsx` | `handleSend` 的附件段（`uploadProgress`、`uploadAbortRef`、`cancelUpload`）、`addFileByPath(path, file?)`、chip 進度 / 取消、送出鍵 `disabled`、輸入框 `readOnly` |
| `src/locales/{en,zh-TW,zh-CN}.json` | `claude.attachmentUploadFailed` / `attachmentListSeparator` / `attachmentSentenceSeparator`（T0843）/ `attachmentUploadCancelled` / `attachmentUploading` / `cancelAttachmentUpload` / `sendDisabledWhileUploading` / `uploadError.*` |

### 原因對照（toast）

| code | 文字（en） |
|---|---|
| `TOO_LARGE` | over the 50 MiB per-file limit |
| `SEND_TOO_LARGE` | over the 100 MiB per-message limit |
| `TOO_MANY_FILES` | more than 10 files in one message |
| `QUOTA` / `TOO_MANY` | the upload space for this session on the remote host is full |
| `NO_SPACE` | the remote host is out of disk space |
| `SERVER_TOO_OLD` | the BAT server on the remote host is too old to accept uploads; update it |
| `NOT_CONNECTED` / `TRANSPORT` | the connection to the remote host failed |
| `SOURCE_ERROR` / `NOT_SELECTED` | the file could not be read |
| 其他 | error `<code>` |

### 提示文字（T0843）

`attachmentRefusalText`（唯一實作，面板與終端拖放共用）依附件的結果組句，每個檔名只出現一次：

| 情況 | 文字（zh-TW / en） |
|---|---|
| 沒有嘗試上傳、只是 T0437 拒絕（本機視窗、`invalid-path`、沒有 `reason`、答覆對不上） | 與 T0437 完全相同：「此檔案不在遠端主機上，未附加：a.txt, b.md」/ "Not on the remote host, not attached: a.txt, b.md" |
| 有嘗試上傳但失敗 | 每種原因一句、原因在前、同原因的檔合併：「未附加（超過單檔 50 MiB 上限）：a.zip、b.iso」/ "Not attached (over the 50 MiB per-file limit): a.zip, b.iso" |
| 混合 | T0437 句（只列沒嘗試上傳的檔）在前，再接各原因的句子，以 `claude.attachmentSentenceSeparator`（中文「。」、en ". "）連接：「此檔案不在遠端主機上，未附加：x.txt。未附加（與遠端主機的連線失敗）：a.zip」 |

- 🔴 只改文字組成：哪些檔上傳 / 拒絕、何時顯示、toast 種類（`warning`）與時間（面板：有上傳失敗 10 s、否則 8 s；終端 8 s）、送出與復原行為都不變；取消上傳的 info toast 不變。
- 原因內的檔名以 `claude.attachmentListSeparator` 分隔（中文「、」、en ", "）；T0437 句維持原本的 ", "（逐字不變）。最後一句不加句號（與 T0437 句一致）。
- 終端 Ctrl+V 貼圖失敗用 `terminal.imageUploadFailed`（原因已在括號內、沒有檔名），不經這個函式，T0843 未改。

### 日誌

renderer 經 `debug.log` 記一行 `[attachments] upload: files=<n> ok=<n> failed=<n>[ cancelled][ codes=<code,…>]`，只有數量與錯誤碼，不記檔名 / 路徑（main 端 `[upload-client]` 日誌見上節）。

### 已知限制

- 送出失敗（T0842 復原）後再送一次會重新上傳（新的 `serverPath`）；host 端舊的暫存由 TTL 清除。
- 同一個面板一次只有一個上傳；上傳在送出鍵按下後、`resolve-client-paths` 回來之前不鎖定（與 T0437 前相同的短暫空窗）。

## 終端接線（T0835）

終端分頁的兩個入口在 host 讀不到時改成「上傳 → 以引號路徑貼上」，路徑引號規則與 T0439 拖放相同（`buildTerminalDropText` / `quoteArgForShell`），只貼文字、不送 Enter。session key = 分頁的 PTY id（契約 C-5）。

### 必守規則

- 🔴 只改 host 讀不到的情況。**拖放**：`resolve-client-paths` 不可達且有 `reason`（`invalid-path` 除外）的檔才上傳（與面板同一個 `resolveAttachmentsForSend`）；可達的（本機視窗、WSL 同 distro、`/mnt/c`、Docker 掛載內）照舊貼 host 路徑，不呼叫任何 `upload` API；多檔時依拖放順序貼上。**Ctrl+V 圖片**：只有視窗 profile 是 `remote` 且 `targetOS` 為 `ssh-linux` / `ssh-darwin` / `docker-linux` 時上傳；本機、WSL（CLI 經 interop 讀 Windows 剪貼簿，T0828 §6，Alt+V 照舊、待實機確認）、沒有 `targetOS` 的舊遠端 profile 照舊送 CLI 的貼圖鍵（`imagePasteKey`，T0524）。文字貼上、Ctrl+Shift+V、macOS Finder 複製的檔案路徑都不變。
- 🔴 上傳的那條路（SSH / Docker 的圖片）不再送貼圖鍵，成功或失敗都不送（在那裡 CLI 讀的是遠端主機的剪貼簿，必定失敗）。
- 🔴 失敗一律退回提示、不貼任何東西：拖放沿用面板的 `attachmentRefusalText`（句型見〈提示文字（T0843）〉）；圖片是 `terminal.imageUploadFailed`（原因沿用 `claude.uploadError.*`）。不加 Settings 開關（D272）。
- 上傳中：分頁右上角顯示「正在上傳到遠端主機… N%」與「取消」（`.terminal-upload-status`，`role="status"`）。取消 → 整批取消、不貼、提示「已取消上傳」。分頁卸載也取消。同一分頁一次一個上傳：上傳中再拖放 / 貼圖 → 提示 `terminal.uploadBusy`、不處理（文字貼上不受影響）。Esc 不攔截（照舊送進 PTY）。
- macOS Finder 複製的檔案（`clipboard:read-file-paths`）不上傳：main 只給路徑，而上傳不讀 renderer 拿著的路徑（T0436）；照舊 T0437 拒絕。
- 🔴 host 端清理（契約 C-8 ②）：`PtyManager` 的 `onPtyExit`（`pty:kill`、程序結束；⏻ 重啟的 kill 也會觸發）→ 等 `PTY_UPLOAD_DISPOSE_GRACE_MS` = 10 s，該 id 仍不在 `PtyManager.isAlive` → `UploadStaging.disposeSession(ptyId)`。重啟（`pty:restart` 同步 kill + create，或 renderer 經 IPC 先 kill 再 create）在 10 s 內會回來，所以保留。不改 PTY 生命週期、`pty-manager.ts` 不知道上傳；Terminal Server recovery 不觸發 `onPtyExit`，不清。BAT / server 在 10 s 內結束 → 由 24 h TTL 清。

### 唯一實作

| 位置 | 內容 |
|---|---|
| `src/lib/terminal-drop.ts` | `droppedFiles`（路徑＋`File`）、`buildTerminalUploadInsertion`（`resolveAttachmentsForSend` → 引號文字＋`resolution`；取消時文字為空） |
| `src/lib/terminal-paste.ts` | `imagePasteModeFor`（profile → `key` / `upload`）、`terminalImagePasteMode`（`app:get-window-profile` ＋ `profile:list-local`，成功時快取、失敗回 `key` 不快取）、`uploadClipboardImage`（`clipboard-image` 來源） |
| `src/components/TerminalPanel.tsx` | `insertDroppedFiles`、`pasteClipboardImageAsPath`、`typeIntoTerminal`、上傳狀態列 / `cancelUpload`（`uploadAbortRef`）；`insertFilePaths`（Finder 貼上）不變 |
| `electron/remote/headless-entry.ts` | `createPtyUploadDisposer` / `PTY_UPLOAD_DISPOSE_GRACE_MS`；`createHeadlessHandlerModules` 的 `onPtyExit` 接上，server 停止時停計時器 |
| `electron/main.ts` | 模組層 `ptyUploadDisposer`（`uploadStaging` + `ptyManager.isAlive`），`createElectronPtyDeps` 的 `onPtyExit` 呼叫 |
| `src/lib/remote-upload.ts` | `uploadToRemoteHost`：main 的回答不是結果物件（`undefined` 等）→ `TRANSPORT`，不丟例外（T0834 遭遇問題 4） |
| `src/locales/{en,zh-TW,zh-CN}.json` | `terminal.uploading` / `cancelUpload` / `cancelUploadShort` / `uploadCancelled` / `uploadBusy` / `imageUploadFailed` |

### 日誌

- renderer：拖放沿用 `[attachments] upload: files=<n> ok=<n> failed=<n>…`；貼圖 `[terminal-paste] image upload terminal=<id>: ok size=<n> | failed code=<code> | cancelled`。不記檔名 / 路徑。
- host：`disposeSession` 自己的 `[upload] dispose session=<前 8 碼> result=ok`（沒有暫存時不記）。

### 已知限制

- 貼上的是 host 路徑文字；claude CLI 是否把它轉成圖片附件（2.1.316 有 `/\.(png|jpe?g|gif|webp)$/i` 的判斷）未實機確認（T0828 §6 推論）；codex 收到的是路徑文字。
- 剪貼簿圖片的檔名由 main 產生（`clipboardImageName`）；同一分頁多次貼圖各自一個目錄。
- 分頁的 PTY 自己結束（shell `exit`）後再 ⏻ 重啟：結束時已清掉，重啟後的分頁沒有舊暫存。
- WSL 的 Alt+V 與 SSH 的 Ctrl+V 貼圖未在實機驗證（PLAN-038 U5）。

## 日誌

`[upload] begin|finish|abort|expire|dispose|sweep|chunk|remove …`，例：

```
[upload] begin id=0f3a9c1e5b7d2468 session=0f8e6a1c size=183402 ext=.png result=ok
[upload] finish id=0f3a9c1e5b7d2468 session=0f8e6a1c size=183402 ext=.png result=ok
[upload] begin session=0f8e6a1c size=73400320 ext=.zip result=TOO_LARGE
[upload] dispose session=0f8e6a1c result=ok
```

本機寫進 BAT 的 debug log；headless 經 `logger`（bat-server stdout / journal）。

## 已知限制

- 兩個並發的 `begin` 同一個 session key 可能同時通過配額檢查（client 是逐檔依序上傳，實際不會發生）。
- 持 server token 的 client 可以 chunk / abort 別人的 uploadId（同等權限，不另外綁連線）。
- 本機 BAT 的上傳目錄在 userData 下，與 headless 一樣不跨 runtime（`-runtime-N`）共用。
- 磁碟空間檢查只在 `begin`；寫入途中滿了以 `ENOSPC` → `NO_SPACE` 並刪除部分檔。

## 驗證

| 項目 | 位置 |
|---|---|
| 單元：檔名表、session key 白名單、路徑穿越、offset、重送、並發、BAD_CHUNK、SIZE / HASH_MISMATCH、配額、TOO_MANY、statfs、ENOSPC、TTL、dispose、0700 / 0600（POSIX）、日誌不含檔名、handler 拒絕 helper、channel 分類、dispose-session 掛勾 | `electron/__tests__/upload-staging.test.ts` |
| 真 headless server（in-process、WSS）：上傳、權限、dispose、未認證與 tower / worker 權杖被拒 | `electron/remote/__tests__/headless-upload-e2e.test.ts` |
| channel 守門 | `headless-parity.test.ts`、`path-aware-channels-coverage.test.ts`、`proxied-channels-binding.test.ts`、`headless-electron-free.test.ts` |
| 已部署 server 的協定層 smoke | `scripts/smoke-remote-headless.mjs` S14（見 T0832 回報區） |
| client 端（T0833）：main driver 對真 `UploadStaging`（假 invoke）：stop-and-wait / `BUSY`、chunk 逾時重送 1 次（host 已寫入仍冪等）、第二次逾時 / 非逾時錯誤不重試、取消、舊 server、路由（本機 / 斷線 / 途中斷線）、上限、dialog 路徑白名單、剪貼簿、閒置、日誌不含檔名、main / preload 接線 source guard | `electron/__tests__/upload-client.test.ts` |
| client 端（T0833）：renderer driver（依序、批次 / 單項失敗、致命碼停止、取消、進度、預設 API） | `src/lib/__tests__/remote-upload.test.ts` |
| 面板（T0834）：分類（可達 / 上傳 / 拒絕、`invalid-path`、fail-closed）、`file` / `path` 來源與順序、進度對應、失敗 / 取消 / 例外、日誌只有數量、原因對照與 toast 文字 | `src/lib/__tests__/client-paths-upload.test.ts`；T0843 三語提示文字表格（只上傳失敗各原因、只純拒絕與 T0437 逐字相同、混合、多檔同原因、檔名只出現一次）`src/lib/__tests__/attachment-refusal-text.test.ts` |
| 面板（T0834）RTL：兩面板 × {全部上傳、單檔超過上限、舊 server 退回、上傳失敗且無其他內容、進度＋送出停用＋取消保留草稿、WSL 可達不上傳}、本機視窗不變（不呼叫 upload、附件註記同 T0834 前） | `src/__tests__/remote-upload-panels.test.tsx`；T0437 的 `attachment-remote-paths.test.tsx` 照舊通過（T0843 起其 mock 的不可達答覆是 `invalid-path`，測的是沒有嘗試上傳的純 T0437 拒絕，斷言逐字不變） |
| 終端（T0835）RTL：拖放 SSH 上傳後貼引號路徑、WSL 可達＋其他 distro 混合（順序）、WSL / 本機不上傳、失敗 / main 回 `undefined` 退回提示、進度＋取消、上傳中再拖放；Ctrl+V 圖片 SSH / Docker 上傳不送鍵、本機 / WSL / 舊遠端 profile 照舊送鍵（Windows 與 Linux client）、失敗提示、文字貼上不變；`imagePasteModeFor` 表與快取 | `src/__tests__/terminal-remote-upload.test.tsx`；T0439 / T0522 / T0524 的 `terminal-drop-file-path.test.tsx`（T0843 起不可達答覆是 `invalid-path`，同上）、`terminal-paste-shortcuts.test.tsx` 照舊通過 |
| 終端（T0835）：`uploadToRemoteHost` 對非物件回答（prepare / begin / chunk / finish / run / abort / onProgress）不丟例外 | `src/lib/__tests__/remote-upload-non-object.test.ts` |
| 終端（T0835）host 清理：寬限期、重複 exit、⏻ 重啟保留、stop、真 `UploadStaging`、main / headless 接線 source guard | `electron/__tests__/pty-upload-dispose.test.ts`；真 headless server 的 `pty:kill` 清 / `pty:restart` 留：`headless-upload-e2e.test.ts` |


## CLAUDE.md 原文（T1151 移出）

T1151（2026-12-20）把 CLAUDE.md 對應小節瘦身到摘要。下列是瘦身前 CLAUDE.md 該節被改寫或移出的行，逐字保留（含 🔴 必守規則的完整原文）；CLAUDE.md 仍留每條 🔴 規則句、唯一實作位置與本檔連結。本檔上文與下列原文不一致時，以較新的上文為準，並在改功能時一起更新。

### 遠端附件上傳暫存（PLAN-038 / T0832）

- 用途：遠端視窗（SSH、Docker 掛載外、WSL 其他 distro）的本機附件經 WSS invoke 分塊傳到視窗所連的 host，暫存在 `<dataDir>/uploads/<sessionKey>/<uploadId>/<檔名>`，再把 host 路徑放進 prompt（T0828 設計、D272 上限：單檔 50 MiB、單次 100 MiB / 10 檔、每 session 500 MiB）。host 端 T0832、client 驅動 T0833、面板 T0834、終端 T0835，契約在 T0832 回報區〈介面契約〉（不得單方更改）。失敗一律退回 T0437 拒絕，不加 Settings 開關。
- 唯一實作 `UploadStaging`（`electron/upload-staging.ts`，不 import electron，`getDataDir` 第一次使用才讀）、channel `registerUploadHandlers`（`electron/handlers/uploads.ts`，本機 `main.ts` 與 headless `createHeadlessUploadModule` 共用）；清理：`claude:dispose-session` 經 `onSessionDisposed` 刪該 session、啟動時＋每小時 TTL（完成 24 h、未完成 `.part` 10 分鐘），終端分頁的 PTY id 由 T0835 呼叫 `disposeSession`。
- client 端（T0833）：唯一實作 `UploadClient`（`electron/upload-client.ts`，main 依視窗 profile 轉送、stop-and-wait、chunk 逾時重送 1 次；路由 `resolveUploadRoute` 與 `bindProxiedHandlersToIpc` 同規則，改一處要同步另一處）與 renderer `uploadToRemoteHost`（`src/lib/remote-upload.ts`）；`path` 來源只認 `dialog:select-attachments` 回給該視窗的檔。
- 面板（T0834）：送出時上傳，唯一實作 `resolveAttachmentsForSend`（`src/lib/client-paths.ts`），由 Claude / Codex `handleSend` 呼叫；🔴 只有 `resolve-client-paths` 不可達且有 `reason`（`invalid-path` 除外）才上傳，可達的照舊送；上傳完成後才進入既有送出路徑（T0815 / T0842 不變），圖片照舊 data URL ＋ `checkRemoteImageBudget`。拖放的檔保留 `File` 走 `file` 來源、對話框的走 `path`；上傳中送出鍵停用、chip × / Esc 取消（不送出、草稿保留）。
- 終端（T0835）：拖放不可達的檔上傳後以引號路徑貼上（`buildTerminalUploadInsertion`，`src/lib/terminal-drop.ts`）；🔴 Ctrl+V 圖片只有 SSH / Docker profile（`imagePasteModeFor`，`src/lib/terminal-paste.ts`）改上傳 PNG 後貼路徑、不送貼圖鍵，本機 / WSL / 舊遠端照舊送鍵；剪貼簿原始 PNG 大於 `CLIPBOARD_UPLOAD_EARLY_REFUSE_BYTES`（50 MiB × 1.25，`electron/upload-client.ts`）時不讀資料、直接 `TOO_LARGE`（T0895；經 `readClipboardPng(…, { refuseAboveBytes })`，早退例外 `ClipboardImageTooLargeError`）；終端貼上的錯誤日誌經 `describePasteError`（只記 name / message），讀不到剪貼簿時顯示 `terminal.clipboardReadFailed`（T0893）；host 清理 `createPtyUploadDisposer`（`electron/remote/headless-entry.ts`，main 與 headless 共用）：`onPtyExit` 後 10 s 該 id 仍不在才 `disposeSession(ptyId)`（⏻ 重啟保留），🔴 不改 PTY 生命週期。

# Git 面板的寫入操作（PLAN-081 / T1202）

> CLAUDE.md 對應小節：「Git 面板的寫入操作（PLAN-081 / T1202）」。改這個功能時兩邊一起更新。

## 用途

Git 面板（`src/components/GitPanel.tsx`）選「未提交的變更」時，第二欄改成「已暫存 / 變更」兩組清單，每個檔案一個勾選框（勾 = 暫存，取消勾 = 取消暫存），下方是提交框（訊息＋「修改上一次提交」＋提交鈕，Ctrl+Enter 也會提交）。成功後重新整理清單與提交紀錄；失敗顯示錯誤說明與 git 自己的訊息（stderr 前 600 字）。

後端不是自己寫的解析器，而是移植 VS Code 內建 git 延伸模組的 CLI 包裝與解析層（T1199 路線 C），本機 Electron 主行程與遠端 headless bat-server 共用同一份程式（`registerGitHandlers`）。

## 必守規則

- 🔴 四個 channel `git:changes` / `git:stage` / `git:unstage` / `git:commit` **不**加進 `HELPER_CHANNEL_ROLES`（helper / Worker 權杖在 RemoteServer 就被 `channel-not-allowed` 擋下），handler 另以 `ctx.helper` 回 `{ ok: false, code: 'FORBIDDEN' }`。
- 🔴 每個 git 子程序：非同步 `spawn`＋陣列參數（不經 shell）＋timeout（`GIT_WRITE_TIMEOUTS_MS`）、`GIT_TERMINAL_PROMPT=0`、Windows 一律 `-c core.longpaths=true`、`windowsHide: true`。逾時的子程序在 Windows 以 `killProcessTree`（taskkill /T /F）結束整棵樹，其他平台 `child.kill()`。
- 🔴 路徑參數放在 `--` 之後並帶 `--literal-pathspecs`；每個路徑 resolve 後必須嚴格位於 repo 根目錄之下（`resolveRepoPaths`），任何一個不符就整個請求拒絕（`PATH_OUTSIDE_REPO`），不做部分處理。
- 🔴 commit 訊息只經 stdin（`git commit --file -`），不放 argv、不經 shell。
- 🔴 日誌 `[git-write] <op> files=<n> <ms>ms <result>` 只記操作名、檔案數、毫秒與結果碼；不記路徑、commit 訊息、git 輸出（`formatGitWriteLog`）。移植碼本身的日誌（上游會把整行命令與路徑寫進 output channel）一律丟掉（`silentLog`，沒有人聽 `Git.onOutput`）。
- 🔴 模組不 import electron、import 期不做事（不呼叫 `app.getPath`）；headless 要能載入。
- 🔴 既有 `git:*` channel（`git:status` / `git:log` / `git:diff` …，同步 `execFileSync`）的行為與回傳**不變**。
- 🔴 不新增執行期相依（上游的 `which` / `byline` / `file-type` 沒有移植）。

## 唯一實作位置

| 檔案 | 內容 |
|---|---|
| `electron/git/vscode-git/git.ts` | 移植：`Git`（exec / spawn / stream）、`GitError`、`getGitErrorCode`、`GitStatusParser`、`Repository`（`getStatus`、`add`、`revert`、`reset`、`commit`、`handleCommitError`、`sanitizeRelativePath`）；BAT 加的 `BatGitErrorCodes`、`killGitChild` |
| `electron/git/vscode-git/util.ts` | 移植：`assign`、`dispose` / `toDisposable`、`isDescendant`、`pathEquals`、`relativePathWithNoFallback`、`splitInChunks` |
| `electron/git/vscode-git/constants.ts` | 移植：`GitErrorCodes`（`api/git.constants.ts`）、`CommitOptions`（`api/git.d.ts`） |
| `electron/git/vscode-git/vscode-shim.ts` | BAT：上游用到的 `vscode` 符號的替代品 |
| `electron/git/vscode-git/bat-git-service.ts` | BAT：`createGitWriteService`（參數收窄、找 repo 根、路徑檢查、同一 repo 序列化、timeout、日誌、錯誤對應） |
| `electron/git/vscode-git/LICENSE.txt` | 上游 `LICENSE.txt` 原文（MIT） |
| `electron/handlers/git.ts` | `registerGitHandlers` 內註冊四個 channel（本機與 headless 共用） |
| `src/components/git-panel/git-write-types.ts` | channel 參數與回傳的唯一型別定義（host、preload、畫面都 type-only import） |
| `src/components/git-panel/git-changes-model.ts` | 畫面的純函式：分組（含衝突組，`isConflictCode`，T1211）、錯誤文字、是否可提交、是否為舊 server |
| `src/components/git-panel/WorkingChangesPanel.tsx` | 畫面：衝突 / 已暫存 / 變更三組勾選清單＋提交框 |
| `src/components/git-panel/GitConflictBar.tsx` | 畫面（T1211）：有衝突檔時清單上方的提示列與「在 VS Code 開啟」 |

## 畫面：衝突檔與未追蹤檔的標示（T1211）

- 衝突檔：`git status` 的 `XY` 是 `UU` / `AA` / `DD` / `AU` / `UA` / `DU` / `UD`（`isConflictCode`）的檔，只列在最上方的「合併衝突」組（不再同時出現在「已暫存」與「變更」）；狀態欄顯示紅色 `!`（VS Code Merge Changes 的寫法）＋「衝突」標籤，滑過狀態欄顯示 `衝突（UU）：…`、滑過整列顯示「先在編輯器解決衝突，再勾選 stage」。
- 勾選衝突檔照舊呼叫 `git:stage`（`git add` = 標成已解決，git 本來就允許）；沒有新 channel、`git:*` 回傳不變。
- 有衝突檔時清單上方一行提示「合併或 rebase 進行中：N 個檔案有衝突…」與「在 VS Code 開啟」：呼叫既有 `shell.openInEditor(cwd, editorType, customPath)`（側欄「在 VS Code 中開啟」同一個 channel，T1171 / BUG-286），editor 依 Settings 的 `vscodeEditorType` 與對應路徑；開的是面板目前顯示的資料夾（工作區資料夾，或面板選的 worktree）。開啟失敗在提示列下方顯示原因（與側欄相同文字）。
- 遠端視窗（WSL / SSH / Docker）：`shell:open-in-editor` 是本機 `ipcMain.handle`，拿遠端主機的路徑在本機啟動 VS Code 開不到正確的資料夾，所以按鈕停用並顯示「遠端視窗無法使用…請自行以 VS Code Remote 開啟」；BAT 不做路徑轉換。判斷用 `useIsRemoteWindow` / `useIsKnownLocalWindow`，視窗種類還不知道時按鈕也停用。
- 提示列不分辨 merge / rebase / cherry-pick（沒有新 IPC 讀 `.git` 狀態），只在清單裡有衝突檔時出現。
- 舊 bat-server 的唯讀清單（`git:status`，兩字狀態）：衝突狀態同樣標「衝突」並顯示提示列。
- 未追蹤檔沿用 VS Code 的 `U`，滑過顯示「未追蹤：git 尚未追蹤的新檔案（不是衝突）」；衝突檔不再顯示 `U`，兩者不會混淆。

## 移植來源與授權

- 來源：[`microsoft/vscode`](https://github.com/microsoft/vscode) @ `3d82c900b387d9694f7bdc6ebda7218fb334b910`（T1199 量測基準）。
  - `extensions/git/src/git.ts` → `git.ts`
  - `extensions/git/src/util.ts` → `util.ts`
  - `extensions/git/src/api/git.constants.ts`、`extensions/git/src/api/git.d.ts` → `constants.ts`
  - `extensions/git/src/test/git.test.ts` 的 `GitStatusParser`、`splitInChunks`、`path helpers` 三組 → `electron/__tests__/vscode-git-parser.test.ts`
- 授權：Code - OSS 是 MIT（Copyright (c) 2015 - present Microsoft Corporation）。每個移植檔保留上游檔頭的版權聲明，並在其下寫來源路徑與 commit；目錄放 `LICENSE.txt` 原文。BAT 本身也是 MIT，相容。
- 不帶遙測：`@vscode/extension-telemetry`、`aiKey` 都在 `package.json` / 其他檔，沒有移植。
- 取得方式：只從 GitHub sparse / shallow clone 到系統暫存目錄，沒有執行其中任何 script，用完刪除。
- 移植檔維持上游排版（tab、分號），方便之後對上游 diff。

### `vscode` 符號的替代（`vscode-shim.ts`）

| 上游 | BAT |
|---|---|
| `workspace.getConfiguration('git').get(key, default)` | 一律回 default（BAT 目前沒有 git 設定；唯一用到的是 `commandsToLog`，預設 `[]`） |
| `workspace.onDidChangeConfiguration` / `ConfigurationChangeEvent` | 不會觸發 |
| `LogOutputChannel` | 介面相同；實際只給 `silentLog`（全部丟掉） |
| `CancellationToken` / `CancellationError` | 標準 `AbortSignal`（`SpawnOptions.signal`、`getStatus({ signal })`）／同名錯誤類別 |
| `Uri` | 路徑字串（只有 `Git.getCwd` 接受 `file:` URL，BAT 只傳字串） |
| `Progress` | 不需要（只有 `clone` 用，沒有移植） |

### BAT 對移植碼的改動（檔內以 `BAT (T1202)` 標示）

1. `vscode` 符號改從 `vscode-shim.ts` 取。
2. 每個子程序都有 timeout：`SpawnOptions.timeoutMs`、`getStatus({ timeoutMs })`、`add` / `commit` 的 `opts.timeoutMs`、`revert` / `reset` 的 `options`；逾時以 `killGitChild` 結束並拋 `GitError`（`gitErrorCode: 'Timeout'`）。
3. 被 signal 結束的子程序（exit code `null`）當成失敗（`-1`、`KilledBySignal`）；上游把 `null` 當成成功。
4. `Git.spawn`：基底 env 由 `IGitOptions.baseEnv()` 提供（headless 是去掉 `BAT_*` 的 server env，`isHeadlessScrubbedEnvKey`），不再固定 `process.env`；加 `GIT_TERMINAL_PROMPT=0`；Windows 在參數最前面加 `-c core.longpaths=true`；`windowsHide: true`；`signal` / `timeoutMs` 等自訂欄位不傳給 `cp.spawn`。
5. `getStatus` 拿掉 `similarityThreshold`（需要 `Versions`，沒有移植）。
6. `handleCommitError` 遇到逾時 / signal 直接拋出，不再去讀 `user.name` / `user.email`。
7. `catch (err)` 需要改欄位的三處加 `: any`（BAT 的 `strict` 開著 `useUnknownInCatchVariables`）。

## Channel

參數在 handler（service）內收窄；IPC 參數在執行期不驗證。所有回傳都不含絕對路徑（檔案路徑是 repo 相對、`/` 分隔）。

| channel | 參數 | 成功回傳 | git 命令 |
|---|---|---|---|
| `git:changes` | `(cwd)` | `{ ok: true, entries: [{ path, rename?, x, y }], didHitLimit }`（最多 `GIT_CHANGES_LIMIT` = 5,000 筆） | `status -z -uall`（`GIT_OPTIONAL_LOCKS=0`） |
| `git:stage` | `(cwd, paths[])` | `{ ok: true }` | `--literal-pathspecs add -A -- <paths>` |
| `git:unstage` | `(cwd, paths[])` | `{ ok: true }` | `branch` 後 `--literal-pathspecs reset -q HEAD -- <paths>`；還沒有任何 commit 時 `rm --cached -r`（上游 `revert`，VS Code 的「取消暫存」就是它） |
| `git:commit` | `(cwd, message, { amend? })` | `{ ok: true, commit: <short hash> \| null }` | `-c user.useConfigOnly=true commit --quiet --allow-empty-message --file -`（訊息走 stdin）；amend 加 `--amend`，amend 且訊息空白 → `--no-edit` |

- `cwd` 可以是 repo 裡的子目錄：先 `rev-parse --show-toplevel` 找根目錄，之後所有命令都在根目錄執行。
- `paths`：1～`GIT_WRITE_MAX_PATHS`（2,000）個非空字串、無 NUL、每個 ≤ 4,096 字；相對路徑以 repo 根為基準（git status 就是這樣印的），絕對路徑必須在 repo 內；重複的去掉。rename 由畫面把新舊兩個路徑都送出（舊路徑的刪除一起處理）。
- commit 訊息：字串、≤ 64 KiB、無 NUL；一般 commit 不可空白（`EMPTY_MESSAGE`）。
- 同一個 repo 根目錄的寫入（stage / unstage / commit）依序執行（`RepoQueue`），避免兩個操作搶 `index.lock`。

失敗回傳 `{ ok: false, code, gitErrorCode?, detail? }`：

| code | 情況 |
|---|---|
| `INVALID_ARGS` | 參數型別 / 數量 / 長度不符 |
| `FORBIDDEN` | helper 權杖呼叫（`ctx.helper`） |
| `NOT_A_REPO` | `cwd` 不在 git repo 裡（或不存在） |
| `PATH_OUTSIDE_REPO` | 任何一個路徑不在 repo 根目錄之下（`..`、其他絕對路徑、根目錄本身、非字串、NUL） |
| `EMPTY_MESSAGE` | 一般 commit 沒有訊息 |
| `TIMEOUT` | 子程序超過 timeout，已結束（`gitErrorCode: 'Timeout'`） |
| `GIT_ERROR` | git 失敗；`gitErrorCode` 是上游 `GitErrorCodes` 的值（例 `NoUserNameConfigured`、`UnmergedChanges`、`RepositoryIsLocked`），`detail` 是 stderr（沒有就 stdout）前 600 字 |

### timeout（`GIT_WRITE_TIMEOUTS_MS`）

| 子程序 | 毫秒 | 理由 |
|---|---|---|
| `status` | 5,000 | 與既有 `git:status` 相同 |
| `rev-parse`（找根目錄、commit 後取 hash） | 5,000 | 只讀 `.git` |
| `add` | 30,000 | 大檔要寫進物件庫 |
| `reset` / `rm --cached`（unstage） | 30,000 | 同上等級的 index 操作 |
| `commit` | 60,000 | pre-commit / commit-msg hook（lint、測試）在它裡面跑 |

測試以 `GitHandlerDeps.gitWriteTimeouts` 縮短（產品常數不改）。

### 遠端（headless）

- 四個 channel 都在 `PROXIED_CHANNELS`，`path-aware-channels.ts` 以 `first-string` 只轉 `cwd`；`paths` 是 repo 相對路徑、訊息是文字，兩端相同，不轉換。
- 舊的 bat-server（T1202 之前）沒有這些 handler：`git:changes` 回 `No handler for channel: git:changes`，畫面（`isWriteUnsupported`）改顯示原本的唯讀清單，提交框與勾選停用並說明原因，不顯示錯誤。
- headless 的 git 執行檔沿用 `getGitBinary`（`resolveGitBinary`），子程序 env 與既有 `git:*` 相同（去掉 `BAT_*`）。

## 已知限制

- 沒有 askpass：需要帳密的操作不在範圍內；commit 若設定了要輸入密碼的 GPG 簽章，會等到 timeout（60 s）後失敗。
- 只做整檔 stage / unstage；沒有逐段 / 逐行、diff 檢視內的操作、衝突處理、stash、分支、fetch / pull / push。
- 衝突中的檔案可以勾選，結果照 git 的行為（`add` 會標成已解決）；T1211 起有標示、提示列與「在 VS Code 開啟」，但沒有三方合併畫面，衝突要在編輯器解決。勾選前 BAT 不檢查檔內是否還有衝突標記。
- 「在 VS Code 開啟」只開資料夾、不定位到衝突檔；遠端視窗停用。
- `kind`（repository / worktree / submodule）沒有計算：service 傳給 `Repository` 的 `dotGit` 是 `{ path: <root>/.git, isBare: false }`，目前沒有任何程式讀它。
- Windows 上 `child.kill()` 只結束 `cmd\git.exe` 啟動器，所以逾時一律走 `killProcessTree`；若 taskkill 失敗才退回 `child.kill()`，這時 hook 可能在背景跑完。
- 清單最多 5,000 筆（超過時顯示提示）；子模組與巢狀 repo 照上游 `GitStatusParser`：路徑以 `/` 結尾的巢狀 repo 不列出。
- `Repository.reset`（soft / hard）照工單範圍移植，但沒有 channel 呼叫它。

## 之後怎麼跟上游

1. 每季（或遇到 git 行為問題時）看上游 `extensions/git/src/git.ts` 自 `3d82c900` 以來的變更：`git log 3d82c900..main -- extensions/git/src/git.ts extensions/git/src/util.ts`（sparse / shallow clone 到系統暫存目錄，不執行任何 script）。
2. 只挑 BAT 有移植的函式（上表）相關的修正，手動套進移植檔；`BAT (T1202)` 標示的段落保留 BAT 版本。
3. 更新每個移植檔檔頭的 commit 與本檔「移植來源」；同步把上游對應測試搬進 `vscode-git-parser.test.ts`。
4. 要多移植函式（例如 branch、stash）時，同樣只搬 `git.ts` 層，`vscode` 符號走 shim；新 channel 照本檔規則（不進 `HELPER_CHANNEL_ROLES`、handler 拒 `ctx.helper`、timeout、路徑檢查）。新增執行期相依要塔台決策並加進安裝檔白名單（T0546）。

## 驗證

- `electron/__tests__/vscode-git-parser.test.ts`：上游 `GitStatusParser`（12）、`splitInChunks`、`path helpers` 測試。
- `electron/__tests__/git-write-handlers.test.ts`：暫存目錄真 git repo — stage 兩檔 → unstage 一檔 → 子目錄 cwd stage → commit，`git log` / `git status` 與 `git:changes` 一致；路徑逃出 repo 被拒且沒有東西被暫存；參數收窄；沒有東西可提交；amend 保留訊息；非 repo；helper（tower / worker）被拒且不在 `HELPER_CHANNEL_ROLES`；hook 內看到 `GIT_TERMINAL_PROMPT=0`（Windows `core.longpaths=true`），含特殊字元的訊息原樣寫入；pre-commit hook 超時 → `TIMEOUT` 且之後沒有 commit 補上；`[git-write]` 行不含路徑與訊息；既有 `git:status` 不變。
- `electron/__tests__/headless-git-write.test.ts`：headless harness（wss）stage → unstage（無 commit 時 `rm --cached`）→ commit；tower / worker 權杖 `Forbidden: channel-not-allowed`。
- `src/components/__tests__/git-panel-write-t1202.test.tsx`：勾選 / 取消勾選呼叫的參數（rename 兩個路徑）、提交鈕啟用條件、amend、錯誤顯示、舊 server（`No handler`）、選提交紀錄的既有行為不變、非 repo。
- `src/components/__tests__/git-panel-conflict-t1211.test.tsx`：衝突檔分組與標示、勾選衝突檔仍 stage、提示列與「在 VS Code 開啟」的參數（Settings 的 editor）、開啟失敗、遠端視窗停用且不呼叫、未追蹤檔的 `U` 與說明、沒有衝突時沒有提示列、舊 server 的唯讀清單。
- `electron/remote/__tests__/path-aware-channels-coverage.test.ts`：四個 channel 的 fixture（只轉 cwd）。

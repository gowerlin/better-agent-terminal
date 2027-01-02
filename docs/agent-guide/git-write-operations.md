# Git 面板的寫入操作（PLAN-081 / T1202）

> CLAUDE.md 對應小節：「Git 面板的寫入操作（PLAN-081 / T1202）」。改這個功能時兩邊一起更新。

## 用途

Git 面板（`src/components/GitPanel.tsx`）選「未提交的變更」時，第二欄改成「已暫存 / 變更」兩組清單，每個檔案一個勾選框（勾 = 暫存，取消勾 = 取消暫存），下方是提交框（訊息＋「修改上一次提交」＋提交鈕，Ctrl+Enter 也會提交）。成功後重新整理清單與提交紀錄；失敗顯示錯誤說明與 git 自己的訊息（stderr 前 600 字）。

後端不是自己寫的解析器，而是移植 VS Code 內建 git 延伸模組的 CLI 包裝與解析層（T1199 路線 C），本機 Electron 主行程與遠端 headless bat-server 共用同一份程式（`registerGitHandlers`）。

T1212 起面板上方多一列「擷取 / 拉取 / 推送」（fetch / pull / push），見下方〈fetch / pull / push（T1212）〉；commit 也套同一組「拒絕回答」askpass 與 GPG 逾時規則。

T1213 起點「已暫存」/「變更」的檔案各看自己那一份 diff，每個 hunk 標頭有「暫存此段」/「取消暫存此段」，見下方〈逐段 stage / unstage（T1213）〉。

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
| `electron/git/vscode-git/askpass-env.ts` | BAT（T1212）：「拒絕回答」askpass 的 env 規則（`refusingAskpassEnv`）、找腳本（`findAskpassScript`）、讀 `refused` 行（`askpassRefusals`） |
| `electron/git/vscode-git/git-remote-model.ts` | BAT（T1212）：失敗分類（`classifyGitFailure`）、push porcelain（`parsePushPorcelain`）、進度（`ProgressReader`）、URL 帳密遮罩（`maskUrlCredentials`）、去掉進度行（`stripProgressLines`）、名稱檢查（`isSafeRefName`） |
| `scripts/bat-git-askpass.sh` | BAT（T1212）：「拒絕回答」askpass 腳本（安裝檔與 server bundle 都帶） |
| `src/components/git-panel/GitRemoteBar.tsx` | 畫面（T1212）：fetch / pull / push 那一列 |
| `src/components/git-panel/git-remote-model.ts` | 畫面的純函式（T1212）：按鈕狀態、說明文字 key、預填命令、按鈕動作、op id |
| `src/components/git-panel/openGitTerminal.ts` | 畫面（T1212）：「在終端機開啟」（開分頁＋預填、不執行） |
| `electron/git/vscode-git/hunk-stage.ts` | BAT（T1213）：純函式 `parseGitDiff`（一個檔案的 diff → hunk，保留原始 bytes）、`rebuildBlob`（方案 C 重建）、`takeHunks`、`looksBinary` |
| `src/components/git-panel/HunkDiffView.tsx` | 畫面（T1213）：一側的 diff＋每個 hunk 的「暫存此段」/「取消暫存此段」 |

## 畫面：衝突檔與未追蹤檔的標示（T1211）

- 衝突檔：`git status` 的 `XY` 是 `UU` / `AA` / `DD` / `AU` / `UA` / `DU` / `UD`（`isConflictCode`）的檔，只列在最上方的「合併衝突」組（不再同時出現在「已暫存」與「變更」）；狀態欄顯示紅色 `!`（VS Code Merge Changes 的寫法）＋「衝突」標籤，滑過狀態欄顯示 `衝突（UU）：…`、滑過整列顯示「先在編輯器解決衝突，再勾選 stage」。
- 勾選衝突檔照舊呼叫 `git:stage`（`git add` = 標成已解決，git 本來就允許）；沒有新 channel、`git:*` 回傳不變。
- 有衝突檔時清單上方一行提示「合併或 rebase 進行中：N 個檔案有衝突…」與「在 VS Code 開啟」：呼叫既有 `shell.openInEditor(cwd, editorType, customPath)`（側欄「在 VS Code 中開啟」同一個 channel，T1171 / BUG-286），editor 依 Settings 的 `vscodeEditorType` 與對應路徑；開的是面板目前顯示的資料夾（工作區資料夾，或面板選的 worktree）。開啟失敗在提示列下方顯示原因（與側欄相同文字）。
- 遠端視窗（WSL / SSH / Docker）：`shell:open-in-editor` 是本機 `ipcMain.handle`，拿遠端主機的路徑在本機啟動 VS Code 開不到正確的資料夾，所以按鈕停用並顯示「遠端視窗無法使用…請自行以 VS Code Remote 開啟」；BAT 不做路徑轉換。判斷用 `useIsRemoteWindow` / `useIsKnownLocalWindow`，視窗種類還不知道時按鈕也停用。
- 提示列不分辨 merge / rebase / cherry-pick（沒有新 IPC 讀 `.git` 狀態），只在清單裡有衝突檔時出現。
- 舊 bat-server 的唯讀清單（`git:status`，兩字狀態）：衝突狀態同樣標「衝突」並顯示提示列。
- 未追蹤檔沿用 VS Code 的 `U`，滑過顯示「未追蹤：git 尚未追蹤的新檔案（不是衝突）」；衝突檔不再顯示 `U`，兩者不會混淆。

## fetch / pull / push（T1212）

Git 面板上方一列（`GitRemoteBar`，不論選哪個提交紀錄都在）：目前分支 → 上游與 ↑待推送 ↓待拉取，三個按鈕「擷取 / 拉取 / 推送」（沒有上游時「推送」換成「發佈分支」）。執行中顯示進度（階段名＋百分比）與「取消」；失敗時顯示原因、處理方法、git 原始訊息（stderr 前 600 字，URL 帳密遮掉、進度行去掉）與「在終端機開啟」。依據 T1209 研究報告（`_ct-workorders/research/T1209-git-remote-ops-auth.md`）§5.2、§6.2、§7.2、§7.3、§8。

🔴 秘密完全不經 BAT：沒有密碼框。使用者既有的 credential helper（Windows 的 Git Credential Manager、store、cache、libsecret、osxkeychain）與 SSH agent 照常能用；需要輸入帳密、passphrase 或確認主機金鑰時，git / ssh 在 1 s 內失敗（「拒絕回答」askpass，見下節），面板說明原因，使用者到終端機處理一次。BAT 內輸入密碼是 PLAN-081 的第二階段選項，不在 T1212。

### 必守規則（T1212）

- 🔴 七個 channel `git:sync-state` / `git:fetch` / `git:pull` / `git:push` / `git:remote-progress` / `git:cancel` / `git:abort-operation` 同 T1202 規則：不進 `HELPER_CHANNEL_ROLES`、handler 另拒 `ctx.helper`（回 `FORBIDDEN`），本機與 headless 共用 `registerGitHandlers`。
- 🔴 「拒絕回答」askpass 只加在 fetch / pull / push / commit 這幾個 git 子程序的 env；不改 `buildPtyEnv`、PTY env、Terminal Server、全域 `process.env`（`git-remote-ops.test.ts` source guard）。
- 🔴 不蓋使用者的設定：env 已有 `GIT_ASKPASS`（空字串也算）或 repo 的 `git config --get core.askPass` 有值 → 不設 `GIT_ASKPASS`；env 已有 `SSH_ASKPASS` → 不設 `SSH_ASKPASS` / `SSH_ASKPASS_REQUIRE`；一律不設 `GCM_INTERACTIVE`（Windows https 使用者靠 GCM 的登入視窗）。Windows 的 env 名稱不分大小寫。
- 🔴 不做 force push（上游 `forcePushMode` / `--force-with-lease` 沒有移植）、不做自動 fetch、不預設 `--autostash`、不寫全域 git 設定（pull「記住」只寫 `git config --local pull.rebase`）。
- 🔴 日誌 `[git-remote] <op> <ms>ms <result>[/<reason>]`（`formatGitRemoteLog`）只記操作名、毫秒、結果碼、原因列舉；不記遠端 URL（含帳號 / 密碼）、remote / 分支名稱、git 輸出。`detail` 只回給發起的視窗顯示，不進日誌，且以 `maskUrlCredentials` 把 `scheme://user:password@` 換成 `scheme://***@`。
- 🔴 remote / 分支名稱放上命令列前必須過 `isSafeRefName`（不以 `-` 開頭、只允許 `A-Za-z0-9._/@+-`、不含 `..`）；發佈分支的 remote 必須在 `git remote` 清單內。
- 🔴 「在終端機開啟」只沿用既有的開分頁與預填路徑（`addTerminal` + `createPtyWithReplay` + `sendLaunchCommand`，launch hold），命令**不加 Enter、不自動執行**；不新增寫 PTY 的方式。

### Channel（T1212）

| channel | 參數 | 成功回傳 | git 命令 |
|---|---|---|---|
| `git:sync-state` | `(cwd)` | `{ ok: true, branch, detached, upstream, remotes[], ahead, behind, inProgress }` | `symbolic-ref --short -q HEAD`、`rev-parse --abbrev-ref --symbolic-full-name @{u}`、`remote`、`rev-list --left-right --count @{u}...HEAD`、`rev-parse --git-dir`（再看 `rebase-merge` / `rebase-apply` / `MERGE_HEAD` / `CHERRY_PICK_HEAD`） |
| `git:fetch` | `(cwd, { opId })` | `{ ok: true, op, state }` | `fetch --progress` |
| `git:pull` | `(cwd, { opId, mode?, remember? })` | `{ ok: true, op, state }` | `pull --progress [--no-rebase \| --rebase \| --ff-only]`；沒有 `mode` 照使用者的 `pull.rebase` / `pull.ff` |
| `git:push` | `(cwd, { opId, publish?: { remote } })` | `{ ok: true, op, state, refs[] }` | `push --progress --porcelain`；發佈分支 `push --progress --porcelain -u <remote> <目前分支>` |
| `git:remote-progress` | `(opId)` | `{ ok: true, running, op, phase, percent, elapsedMs }` | —（發起者才看得到，否則 `NOT_FOUND`） |
| `git:cancel` | `(opId)` | `{ ok: true }` | —（中止；Windows 以 `killProcessTree` 收整棵樹） |
| `git:abort-operation` | `(cwd, 'merge' \| 'rebase' \| 'cherry-pick')` | 同 `git:sync-state` | `merge --abort` / `rebase --abort` / `cherry-pick --abort` |

- `opId` 由視窗產生（`/^[A-Za-z0-9_-]{8,64}$/`，`newGitOpId`）；`git:remote-progress` / `git:cancel` 只回應同一個發起者（`gitRemoteOwner`：`connectionId` + `windowId`），其他視窗與 helper 看不到。
- 同一個 repo 同時只有一個 fetch / pull / push（第二個回 `BUSY`）；pull 另外排進 T1202 的 `RepoQueue`（與 stage / commit 不搶 `index.lock`）。
- 失敗回傳 `{ ok: false, code, gitErrorCode?, detail?, reason?, state? }`：`state` 是操作結束（含失敗、取消）後重查的 repo 狀態。新增的 code：`CANCELLED`、`BUSY`、`DETACHED`（detached HEAD，push 不執行）、`NO_REMOTE`（沒有 remote / 發佈的 remote 不存在）、`NOT_FOUND`（progress / cancel 找不到 opId）。
- 遠端（headless）：七個 channel 都在 `PROXIED_CHANNELS`；`path-aware-channels.ts` 以 `first-string` 只轉 `cwd`，`git:remote-progress` / `git:cancel` 只帶 opId（`PATH_FREE_CHANNELS`）。舊的 bat-server 沒有 handler → 面板那一列只顯示「這台主機的 bat-server 不支援擷取 / 拉取 / 推送」。

### 「拒絕回答」askpass（T1212）

- 腳本：`scripts/bat-git-askpass.sh`（POSIX `sh`）。stdout 不輸出、stderr 印一行 `bat-askpass: refused <username|password|passphrase|host-key|unknown>`、exit 1；提示文字只用 `case` 比對，不執行、不輸出、不寫檔（`unknown` 是 T1212 另加的：2FA 驗證碼之類認不出的提示）。
- 設給 `GIT_ASKPASS`（git 要帳密時）與 `SSH_ASKPASS` + `SSH_ASKPASS_REQUIRE=force`（ssh 要 passphrase / 主機金鑰確認時）；規則唯一實作 `refusingAskpassEnv`（`electron/git/vscode-git/askpass-env.ts`），每次操作先讀 `core.askPass`。
- 🔴 只出 `.sh`，不出 `.cmd`：Windows 上 `.cmd` 會經 `cmd.exe` 解析提示文字，而 keyboard-interactive 的提示由伺服器送來（指令注入風險）。實測 Windows 內建 OpenSSH（`OpenSSH_for_Windows_9.5p2`）無法啟動 `.sh`（stderr `CreateProcessW failed error:193`、`ssh_askpass: posix_spawnp: Unknown error`），一樣立即失敗；Git for Windows 的 git 與它內附的 ssh 依 `#!` 執行 `.sh`，stderr 有 `refused <種類>` 行。
- 找腳本：`defaultAskpassScript`（`electron/handlers/git.ts`）依模組位置找 `scripts/bat-git-askpass.sh`：`process.resourcesPath/scripts`（安裝版）、`<模組目錄>/../scripts`（開發 `dist-electron/..`）、`<模組目錄>/../../scripts`（server bundle `<installRoot>/electron/remote/../..`、vitest）。Linux / macOS 還要可執行（`X_OK`）。找不到 → 不設任何 askpass（行為同 T1212 前）。
- 打包：`build.extraResources` 的 scripts `filter` 與 `serverBundleHelperScripts` 都列 `bat-git-askpass.sh`（`npm run verify:helpers`）；repo 內以 git mode `100755` 提交；`build-server-bundle.mjs` 複製 `.sh` helper 後 `chmod 0o755`（在 Windows 打包時 checkout 沒有執行位元）；`.gitattributes` 的 `* text=auto eol=lf` 讓工作目錄一律 LF。
- commit 也套同一組 env（SSH 格式簽章的 passphrase 立即失敗，T1209 §6.1 G3）。

### 錯誤說明與「在終端機開啟」（T1212）

`classifyGitFailure`（`git-remote-model.ts`，host 端）依序看 askpass 的 `refused` 行、git 的錯誤碼與 stderr，回 `reason`；畫面（`src/components/git-panel/git-remote-model.ts`）依 `reason` 顯示 `git.remote.reason.*` 與 `git.remote.howTo.*`，並決定預填的命令（`terminalCommandFor`）與按鈕（`failureAction`）。

| reason | 判斷（stderr / 碼） | 面板 | 「在終端機開啟」預填 |
|---|---|---|---|
| `auth-required` | `refused username` / `refused password`、`could not read Username`、`terminal prompts disabled` | 這個遠端需要帳號密碼 | `git fetch` / `git pull` / `git push`（發佈時 `git push -u <remote> <branch>`） |
| `auth-failed` | `Authentication failed` | 帳密錯誤 | 同上 |
| `ssh-key` | `refused passphrase`、`Permission denied (publickey)` | 金鑰要 passphrase 或不被接受 | `ssh-add` |
| `host-key` | `refused host-key`、`Host key verification failed` | 第一次連線要確認主機金鑰 | 同 `auth-required`（終端機裡 ssh 會問 yes / no） |
| `remote-unreachable` | `Could not read from remote repository`、`does not appear to be a git repository`、`Could not resolve host` … | 連不到遠端 | 同 `auth-required` |
| `push-rejected` | `failed to push some refs`、porcelain 有 `!` + `rejected` | 先拉取再推送 | —（「拉取」按鈕） |
| `no-upstream` | `has no upstream branch`、`There is no tracking information` | 這個分支還沒有上游 | —（「發佈分支」按鈕） |
| `detached` | push 前 `symbolic-ref` 失敗、`You are not currently on a branch` | 未在任何分支上 | — |
| `divergent` | `Need to specify how to reconcile divergent branches` | 詢問這一次的合併方式 | `git status` |
| `not-fast-forward` | `Not possible to fast-forward, aborting` | 無法只快轉 | `git status` |
| `conflict` | stdout `CONFLICT (…)` | 有衝突（T1211 的衝突清單與提示列照常出現）＋「中止合併 / rebase」 | `git status` |
| `dirty` | `would be overwritten`、`cannot pull with rebase: You have unstaged changes` | 先提交或 stash | `git status` |
| `signing`（commit） | `gpg failed to sign the data`、`failed to write commit object`、`incorrect passphrase supplied` … | 簽章需要密碼 | `git commit` |
| `timeout` / `idle-timeout` / `cancelled` | BAT 自己的碼 | 執行太久 / 沒有回應（可能在等輸入）/ 已取消 | 失敗的那個 git 命令（取消沒有） |

- 「在終端機開啟」：`openGitTerminal`（`src/components/git-panel/openGitTerminal.ts`）在面板所屬工作區（以資料夾比對，找不到用目前工作區）開新終端分頁，`cwd` = 面板顯示的資料夾（工作區或面板選的 worktree），env 與「+ → 終端」相同（Settings 全域 env + 工作區 env、`BAT_WORKSPACE_ID`），`holdInputUntilLaunch` 後 `sendLaunchCommand(id, command)`（沒有 `\r`）。命令裡的換行一律換成空白。遠端視窗的分頁照常開在該主機。
- 命令只有固定字串與通過 `isSafeRefName` 的 remote / 分支名稱，不含 URL、帳號、密碼。

### 進度、逾時、取消（T1212）

- 進度：fetch / pull / push 一律加 `--progress`（不是 tty 時 git 只在有這個旗標才印）。host 以 `ProgressReader` 讀 stderr（`\r` 分段），只留最後的「階段名（白名單）＋百分比」；發起的視窗每 `GIT_PROGRESS_POLL_MS` = 400 ms 以 `git:remote-progress` 取一次（輪詢即節流）。
- 逾時（`GIT_REMOTE_TIMEOUTS_MS`）：`idle` 60 s（stdout / stderr 都沒有輸出就結束；每個 chunk 重新計時，`SpawnOptions.idleTimeoutMs`）＋ `total` 30 min；設定 / 狀態讀取各 `query` 5 s；`abort`（merge / rebase --abort）30 s。逾時與取消都以 `killGitChild` 結束（Windows 整棵樹）。
- 取消：面板「取消」→ `git:cancel(opId)` → `AbortController`；結果 `CANCELLED` 並附重查後的 `state`（fetch 中斷沒有副作用；pull 若停在合併中，`inProgress` 會出現，面板提供「中止」）。
- 測試以 `GitHandlerDeps.gitRemoteTimeouts` 縮短（產品常數不改）。

### pull 策略、push 被拒、上游、detached、衝突（T1212）

- pull 照使用者的 `pull.rebase` / `pull.ff` / `branch.<名>.rebase`；git 回「Need to specify how to reconcile divergent branches」→ 面板在那一列詢問這一次用「合併 / rebase / 只快轉」（`--no-rebase` / `--rebase` / `--ff-only` 重跑），「記住（寫進這個儲存庫的 pull.rebase）」預設不勾，只快轉不能記住；記住在 pull 成功或停在衝突時寫入 `git config --local pull.rebase true|false`。
- push 用 `--porcelain` 解析每個 ref（`parsePushPorcelain`），stderr regex 當備援；被拒顯示「先拉取再推送」＋「拉取」按鈕。
- 沒有上游：「推送」換成「發佈分支」：只有一個 remote 直接 `push -u <remote> <branch>`；多個 remote 先選（預設 `origin`）。拉取在沒有上游時停用並說明。
- detached HEAD：推送與拉取停用並說明（host 端 push 也先擋 `DETACHED`，不執行 git）。
- repo 在 merge / rebase / cherry-pick 中：那一列顯示進行中的說明與「中止合併 / 中止 rebase / 中止 cherry-pick」，拉取與推送停用；衝突檔沿用 T1211 的衝突清單與提示列（衝突解決仍在編輯器）。
- 操作結束（成功、失敗、取消、中止）→ 面板重新讀提交紀錄、`git:status` 與「未提交的變更」清單（`WorkingChangesPanel` 的 `refreshSignal`）；提交後那一列重讀狀態（↑↓）。

### GPG 簽章（T1212，T1209 §6.2 選項 A＋B）

- A：commit 也套「拒絕回答」askpass；簽章失敗（`reason: 'signing'`）顯示「先解鎖 gpg-agent（OpenPGP）或執行 ssh-add（SSH 簽章），或設定 GUI pinentry」＋「在終端機開啟」預填 `git commit`。
- B：commit 前讀 `git config --type=bool --get commit.gpgsign`，為 true 時該次 commit 的 timeout 從 60 s 拉長為 `commitSigned` = 180 s，讓 GUI pinentry 有時間。不替使用者關簽章（沒有 `--no-gpg-sign` 選項）。

### 自動化驗收（T1212，2027-01-02）

暫存目錄的裸 repo（`file://`）、只聽 `127.0.0.1` 的暫存 SSH 伺服器（paramiko，暫存主機金鑰與兩把暫存使用者金鑰：無密碼 / 有密碼）、`git http-backend`＋Basic auth（假帳密）；自建 `HOME` / `GIT_CONFIG_GLOBAL`＋`GIT_CONFIG_NOSYSTEM=1`，不碰使用者的 credential store、認證管理員、`~/.ssh`、agent。產品的 `registerGitHandlers` 以 esbuild 打包後執行：Windows 在 `electron.exe` 45.2.1 主行程（沒有 console，等同 BAT 主行程），WSL（Ubuntu 24.04）以 bat-server 內附的 node 在 `setsid -w env -i`（沒有 tty、只有 `HOME LANG PATH USER`）下執行。毫秒是整個 channel 呼叫（含前後讀狀態）。

| 情境 | Windows：Git for Windows ssh | Windows：內建 OpenSSH | WSL：OpenSSH 9.6 |
|---|---|---|---|
| S0 ssh fetch / pull（rebase）/ push | ✅ 705 / 786 / 802 ms | ✅ 675 / 765 / 790 ms | ✅ 120 / 120 / 117 ms |
| S1 未知主機金鑰（沒有 askpass，對照） | ❌ 544 ms `Host key verification failed.` | ⏳ 卡到閒置上限（驗收設 8 s：8,498 ms；產品 60 s） | ❌ 21 ms |
| S1 未知主機金鑰（拒絕 askpass） | ❌ 614 ms `host-key`（`refused host-key`） | ❌ 598 ms `host-key`（`CreateProcessW failed error:193`） | ❌ 26 ms `host-key` |
| S2 有密碼金鑰、沒有 agent（沒有 askpass，對照） | ❌ 580 ms | ⏳ 卡到閒置上限（8,468 ms） | ❌ 25 ms |
| S2 有密碼金鑰（拒絕 askpass）fetch / push | ❌ 624 / 608 ms `ssh-key`（`refused passphrase`） | ❌ 587 / 656 ms `ssh-key` | ❌ 30 / 28 ms `ssh-key` |

| 情境 | Windows（Electron 主行程） | WSL（無 tty） |
|---|---|---|
| file:// fetch / pull（快轉）/ push | ✅ 731 / 748 / 756 ms | ✅ 28 / 22 / 27 ms |
| file:// push 被拒 → `push-rejected` | ✅ 607 ms | ✅ 20 ms |
| file:// pull 分歧 → `divergent`；再以 rebase 拉取、推送 | ✅ 732 / 791 / 763 ms | ✅ 23 / 26 / 23 ms |
| file:// 遠端 repo 不存在 → `remote-unreachable` | ✅ 596 ms | ✅ 20 ms |
| http 沒有帳密（H1）→ `auth-required`（`refused username`） | ✅ 614 ms | ✅ 46 ms |
| http `credential.helper store` 帳密正確（H2）fetch / push | ✅ 810 / 1,004 ms | ✅ 30 / 38 ms |
| http 帳密錯誤（H3）→ `auth-failed` | ✅ 701 ms | ✅ 26 ms |

版本：Git for Windows 2.56.1.windows.2（內附 OpenSSH 10.6p2）、`OpenSSH_for_Windows_9.5p2`；WSL git 2.43.0、OpenSSH 9.6p1、node 24.22.2。Windows 的一般 fetch 約 0.6～0.8 s 主要是前後讀狀態的多個 git 子程序（Windows 啟動 git 較慢）。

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

T1212 另外的改動（檔內以 `BAT (T1212)` 標示）：

8. `SpawnOptions.onOutput`（每個 stdout / stderr chunk，給 `--progress`）與 `idleTimeoutMs`（多久沒有輸出就結束，`BatGitErrorCodes.IdleTimeout`）。
9. 取消（`signal`）改用 `killGitChild` 結束（Windows 整棵樹），與逾時相同；上游只 `child.kill()`。
10. 移植 `Repository.fetch` / `pull` / `push` 與其錯誤判斷：加 `--progress`；pull 以 `mode`（`--no-rebase` / `--rebase` / `--ff-only`）取代上游的 `rebase` 布林；push 加 `--porcelain` 並回傳 stdout；拿掉 force push（`forcePushMode`）、`followTags` / `tags` / `autoStash` / `unshallow` / `depth` / `silent`；pull 另外辨識 divergent、`--ff-only` 失敗、沒有 tracking，push 另外辨識 detached（`BatGitErrorCodes` 新增的碼）。
11. `commit` 的 `opts.env`（askpass env）傳給子程序。

T1220（BUG-292）的改動（檔內以 `BAT (T1220)` 標示）：

- `Git.spawn` 的 `LC_ALL` / `LANG` 由 `gitChildLocale(process.platform)` 決定：git 實際執行的主機是 Linux（本機 Linux 版主行程、Linux headless bat-server）→ `C.UTF-8`；Windows / macOS 維持上游的 `en_US.UTF-8`，其他 env 不變。原因：Linux 的 child_process fd guard（T0807）以 `/bin/bash` 包裝子程序，主機沒有 `en_US.UTF-8`（例：WSL Ubuntu 24.04）時 bash 先印 `/bin/bash: warning: setlocale: LC_ALL: cannot change locale (en_US.UTF-8)`，每個 git 失敗的原文都多這一行。`C.UTF-8` 一樣是英文訊息，stderr 的錯誤分類不受影響。🔴 不改 fd guard、不濾錯誤原文。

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

- 沒有 BAT 內輸入密碼（T1212 只有「拒絕回答」askpass）：需要帳密、passphrase、主機金鑰確認的操作在面板失敗，請使用者到終端機做一次。
- GPG（T1209 §8 更正）：OpenPGP 簽章在沒有 tty 的環境（WSL / 遠端的 pinentry-curses）約 1 s 就失敗，SSH 格式簽章在沒有 agent 時立即失敗；只有跳出 GUI pinentry（Windows `pinentry-w32`、桌面 Linux / macOS）而沒人回應時才會等到 timeout——T1212 起 `commit.gpgsign` 為 true 時是 180 s，否則 60 s。
- Windows 上 GCM 的登入視窗（或瀏覽器 OAuth）開著時 git 沒有輸出：超過閒置上限 60 s 沒完成登入，BAT 會結束 git（之後再按一次，GCM 已記住的話就會成功；或到終端機登入）。沒有設 `GCM_INTERACTIVE`，所以視窗仍會出現。
- Windows 內建 OpenSSH 無法執行 `.sh` askpass：stderr 沒有 `bat-askpass: refused <種類>` 行，原因改由 ssh 自己的訊息判斷（`Host key verification failed` / `Permission denied (publickey)`）。
- `SSH_ASKPASS_REQUIRE` 需要 OpenSSH ≥ 8.4；更舊的 ssh 會忽略它，Windows 內建 OpenSSH 這時回到 T1209 §3 S1 / S2 的卡住行為，只剩閒置 60 s 這道保護。
- askpass 腳本在 Linux / macOS 要可執行：沒有執行位元（例：`scripts/dev-deploy-headless.mjs` 部署的開發環境）就不設 askpass，行為同 T1212 前（Linux 的 ssh 本來就不會卡）。
- 進度以視窗輪詢（400 ms）取得，不是主行程推送的事件（T1212 範圍不改 `main.ts` / `headless-entry.ts` 的註冊，git 模組沒有 emit）。
- SSH / Docker 遠端只做到 headless 路徑的單元測試（`headless-git-write.test.ts`）；實機留給發版後的安裝版自動化驗收。
- T1213 只做整個 hunk；沒有逐行選取（P2）、語法上色 / 並排 / 虛擬捲動（P3）、「捨棄選取的變更」、衝突解決畫面、stash、分支切換、force push、自動 fetch、tag 推送。
- 衝突中的檔案可以勾選，結果照 git 的行為（`add` 會標成已解決）；T1211 起有標示、提示列與「在 VS Code 開啟」，但沒有三方合併畫面，衝突要在編輯器解決。勾選前 BAT 不檢查檔內是否還有衝突標記。
- 「在 VS Code 開啟」只開資料夾、不定位到衝突檔；遠端視窗停用。
- `kind`（repository / worktree / submodule）沒有計算：service 傳給 `Repository` 的 `dotGit` 是 `{ path: <root>/.git, isBare: false }`，目前沒有任何程式讀它。
- Windows 上 `child.kill()` 只結束 `cmd\git.exe` 啟動器，所以逾時一律走 `killProcessTree`；若 taskkill 失敗才退回 `child.kill()`，這時 hook 可能在背景跑完。
- 清單最多 5,000 筆（超過時顯示提示）；子模組與巢狀 repo 照上游 `GitStatusParser`：路徑以 `/` 結尾的巢狀 repo 不列出。
- `Repository.reset`（soft / hard）照工單範圍移植，但沒有 channel 呼叫它。

## 逐段 stage / unstage（T1213）

依據 T1210 研究（§4.2 方案 C、§4.3 案例、§4.4 邊界、§5 channel 形狀、§6 P1）。點「變更」的檔案看 `git diff`（index 對工作目錄），hunk 標頭按「暫存此段」；點「已暫存」的檔案看 `git diff --cached`（HEAD 對 index），按「取消暫存此段」。衝突檔不帶側別，維持舊 diff 與 T1211 的提示。

### 必守規則（T1213）

- 🔴 `git:file-diff` / `git:stage-hunks` 與 T1202 同規則：在 `PROXIED_CHANNELS`、`path-aware-channels.ts` `first-string`（只轉 cwd）、headless 上線；**不**進 `HELPER_CHANNEL_ROLES`，handler 另拒 `ctx.helper`；本機與 headless 共用 `createGitWriteService`。既有 `git:*`（含 `git:diff`）參數與回傳不變。
- 🔴 方案 C：stage = index blob（`ls-files --stage` 的 hash → `cat-file blob`）＋`git diff` 中選的 hunk；unstage = HEAD blob（`ls-tree HEAD`）＋`git diff --cached` 中**沒選**的 hunk。逐行重建（`rebuildBlob`）：context / `-` 一律和基底比對（bytes 與「無結尾換行」旗標），不符回 `STALE`，絕不寫出猜測的內容。
- 🔴 寫入：`hash-object -w --stdin`（**不帶 `--path`**：diff 兩側與 index blob 都是 clean 形式，不能再跑一次 filter / eol 轉換）→ `update-index --cacheinfo <index 的 mode>,<hash>,<path>`（保留 `100755` 等 mode）。
- 🔴 視窗只送 hunk 索引與 host 算的 `diffId`（`sha256(side \0 原始 diff bytes)`），不送內容；host 在同一 repo 佇列（`RepoQueue`）內重跑 diff 比對 `diffId`，不符或索引超出 → `STALE`，畫面顯示「檔案已變更，已重新讀取」並重讀。
- 🔴 host 全程處理原始 bytes：`git.ts` 加 `Git.execBuffer` / `Repository.execBuffer`（標 `BAT (T1213)`：Buffer stdin / stdout、`maxStdoutBytes` 超過即結束子程序 `OutputTooLarge`），`_exec` 不變；給畫面的文字另外 UTF-8 解碼（解不開的 byte 顯示 U+FFFD，去掉行尾 `\r`，不影響寫入結果）。
- 🔴 取 diff 固定 `--no-color --no-ext-diff --no-textconv --src-prefix=a/ --dst-prefix=b/`（`GIT_FILE_DIFF_ARGS`），pathspec 以 `GIT_LITERAL_PATHSPECS=1` 當字面；路徑在 `--` 後並經 `resolveRepoPaths`（只收一個）。`diff.suppressBlankEmpty` 的空白 context 行照 context 處理。
- 🔴 日誌只記 `[git-write] file-diff|stage-hunks|unstage-hunks files=1 <ms>ms <result>`，不記路徑與內容。
- 🔴 未追蹤檔不得先 `git add -N`（使用者取消時 index 會留空項目）；P1 一律只能整檔（T1219 起以空內容為基底，見下節）。

### Channel（T1213）

| channel | 參數 | 成功回傳 |
|---|---|---|
| `git:file-diff` | `(cwd, path, side: 'unstaged' \| 'staged')` | `{ ok: true, side, diffId, headerLines: string[], hunks: [{ header, oldStart, oldCount, newStart, newCount, lines: [{ kind: 'context' \| 'add' \| 'del', oldNo, newNo, text, noEol? }] }], wholeFileOnly: <原因> \| null }` |
| `git:stage-hunks` | `(cwd, path, side, diffId, hunks: number[])` | `{ ok: true }`；`side` = `unstaged` 是暫存、`staged` 是取消暫存 |

- `hunks`：1～`GIT_STAGE_HUNKS_MAX`（10,000）個不重複的非負整數；`diffId` 必須是 64 位小寫十六進位。
- 失敗碼多兩個：`STALE`（diff 變了、基底不符、索引超出）、`WHOLE_FILE_ONLY`（見下表）；其餘同 T1202（`INVALID_ARGS` / `FORBIDDEN` / `NOT_A_REPO` / `PATH_OUTSIDE_REPO` / `TIMEOUT` / `GIT_ERROR`）。
- timeout：`diff` 10 s（同 `git:diff`）、`ls-files` / `ls-tree` / `cat-file` / `check-attr` 10 s（`read`）、`hash-object` / `update-index` 30 s（`add`）。
- 舊 bat-server 沒有這兩個 handler（`No handler for channel: git:file-diff`）或 preload 沒有函式 → 畫面改用舊 diff（`git:diff`），不顯示逐段按鈕。

### 「只能整檔」判斷表（`GitWholeFileReason`）

畫面顯示「只能整檔（原因）：請用清單的勾選框」，不顯示逐段按鈕；`git:stage-hunks` 回 `WHOLE_FILE_ONLY`。依序判斷：

| 原因 | 條件 |
|---|---|
| `conflict` | index 有 stage 1–3 的項目 |
| `untracked` | `unstaged` 側且不在 index，而且被忽略、不是一般檔案（符號連結等）或是空檔；或 diff 是 intent-to-add 的 `new file`（T1219 起一般的未追蹤文字檔可逐段 / 逐行） |
| `too-large` | diff 超過 5 MB（`GIT_FILE_DIFF_MAX_BYTES`，同 `git:diff`）；也不送 hunk |
| `unparsable` | diff 不是單一檔案、hunk 行數對不上 |
| `binary` | `Binary files … differ` / `GIT binary patch`，或基底 blob 前 8,000 bytes 有 NUL（UTF-16 等）；不送 hunk |
| `submodule` | index mode `160000` 或 `Subproject commit` |
| `rename` | diff 出現 `rename from` / `copy from`，但不是 T1219 偵測到的 `staged` 側 rename；或偵測到的 rename 沒有 hunk（100 % 相似） |
| `new-file` | `staged` 側、HEAD 沒有這個路徑，也找不到 rename 的舊路徑（T1219 起 `git mv` 後的新路徑以 `HEAD:<舊路徑>` 為基底） |
| `deleted` | 這一側刪除了檔案 |
| `mode-only` | 沒有 hunk、只有 `old mode` / `new mode` |
| `filter` / `encoding` | `git check-attr filter working-tree-encoding` 有值（Git LFS、UTF-16 等） |
| `skip-worktree` | `ls-files -v` 是 `S` 或小寫（assume-unchanged），或 `index.sparse` 為 true |

### 測試案例對照（T1210 §4.3）

| 案例 | 單元（`git-hunk-stage.test.ts`） | 真 git（`git-hunk-stage-handlers.test.ts`） |
|---|---|---|
| LF 兩個 hunk 只 stage 第一個 | ✅ | ✅（並檢查兩側 diff） |
| 一段新增兩行只取第一行 | ✅（行層級，給 P2） | —（P1 channel 只收整個 hunk） |
| 工作檔 CRLF、`autocrlf=true`、index LF | ✅（CRLF 行保留 `\r`） | ✅ |
| index 與工作檔都 CRLF、`autocrlf=false` | — | ✅ |
| index 存 CRLF、之後才開 `autocrlf=true` | — | ✅（index 維持 CRLF） |
| 末行無換行、改最後一行 | ✅ | ✅ |
| 末行無換行、補換行並新增一行（整段） | ✅ | ✅ |
| 同上只選標記後的行 / 只選標記前的行 | ✅（不會出現方案 B 的 `jk`） | —（行層級） |
| 補換行時跟基底的 CRLF | ✅ | — |
| Big5 | ✅ | ✅（bytes 相同、顯示 U+FFFD） |
| 二進位拒絕 | ✅（`looksBinary`） | ✅（`WHOLE_FILE_ONLY`） |
| `git mv` 後改內容 | — | ✅（新路徑 stage；staged 側 T1219 起可逐段） |
| `100755` 保留 | — | ✅ |
| 部分 unstage | ✅（反向選取） | ✅（工作檔不變） |
| 過期 STALE | ✅（context / 刪除行 / 換行 / 位置不符） | ✅（diffId 不符、索引超出） |
| 空的未追蹤檔 / 新檔 / 刪除 / 只改 mode / LFS filter / 超過 5 MB / 衝突 | — | ✅ |

### 已知限制（T1213）

- 只能整個 hunk（T1219 補逐行）；語法上色 / 並排 / 虛擬捲動（P3）不在本單。長 diff 一次 render 全部行。
- rename 的部分 unstage、未追蹤檔的部分 stage 只能整檔（T1219 已補，見下節）。
- `diffId` 在 host 算，兩次讀取之間工作檔被改、但 diff bytes 剛好相同時視為沒變（內容也相同，不影響結果）。
- 讀 diff 與寫 index 之間另一個程式改了 index：寫入照 BAT 算出的 blob 覆蓋（與 VS Code 相同的競態窗口，只有毫秒級）。
- `update-index --cacheinfo` 寫的項目沒有 stat 資訊，下一次 `git status` 會重新比對內容（結果正確、稍慢一次）。
- 沒有實機與 e2e 驗證（工單範圍）；遠端只靠 channel 配置與 path-aware 的測試。

## 逐行 stage / unstage（T1219）

依據 T1210 研究 §4.4、§5、§6 P2。在逐段的 diff 裡選 `+` / `-` 行，按「暫存選取的行」（`unstaged` 側）或「取消暫存選取的行」（`staged` 側）；hunk 標頭的「暫存此段」/「取消暫存此段」照舊。同時打開 P1 只能整檔的兩種情況：未追蹤檔的部分 stage、rename 的部分 unstage。

### 必守規則（T1219）

- 🔴 新 channel `git:stage-lines`，`git:stage-hunks` / `git:file-diff` 的參數與回傳不變（舊呼叫逐字照舊）。配置同 T1213：`PROXIED_CHANNELS`、`path-aware-channels.ts` `first-string`、headless 上線，**不**進 `HELPER_CHANNEL_ROLES`，handler 另拒 `ctx.helper`。
- 🔴 只送索引與 `diffId`，不送內容；host 在 `RepoQueue` 內重跑 diff 比對 `diffId`，不符 / hunk 或行索引超出 → `STALE`；指到 context 行 → `INVALID_ARGS`。
- 🔴 重建沿用 `rebuildBlob`（方案 C）：`take(hunk, line)` 改成「這一行有沒有被選」（unstage 反向）；context / `-` 行一律和基底比對，不符 `STALE`；`hash-object -w --stdin` 不帶 `--path`。
- 🔴 未追蹤檔：不得 `git add -N`。基底是空內容；工作檔內容取 clean 形式（先 `hash-object -- <path>`（不寫入）和工作檔 bytes 的 blob id 比對，相同就用工作檔 bytes；不同（clean filter / eol 轉換）才 `hash-object -w -- <path>` 再 `cat-file` 讀回——只多一個 loose object，與 `git add` 相同、不進 index、不動 ref）；寫入 `update-index --add --cacheinfo <mode>,<hash>,<path>`，mode：Windows 或 `core.filemode=false` → `100644`，其他平台依執行位元 `100755` / `100644`。
- 🔴 rename：`staged` 側、HEAD 沒有這個路徑時，以 `git diff --cached -M --diff-filter=R --name-status -z`（整個 repo、不帶 pathspec）找出舊路徑，diff 改用 `git diff --cached -M -- <舊> <新>`，基底 = `HEAD:<舊路徑>`，結果寫回新路徑（mode 取 index 的）；舊路徑在 index 的刪除不動。
- 🔴 日誌只記 `[git-write] stage-lines|unstage-lines files=1 <ms>ms <result>`。子程序規則同 T1202 / T1213。

### Channel（T1219）

| channel | 參數 | 成功回傳 |
|---|---|---|
| `git:stage-lines` | `(cwd, path, side, diffId, selection: [{ hunk, lines: number[] }])` | `{ ok: true }`；`side` = `unstaged` 是暫存、`staged` 是取消暫存 |

- `selection`：1～`GIT_STAGE_HUNKS_MAX` 筆，`hunk` 不重複的非負整數；`lines` 是該 hunk `lines` 陣列的索引，非空、不重複的非負整數，全部合計 ≤ `GIT_STAGE_LINES_MAX`（200,000）。
- 做法選「新 channel」而不是擴充 `git:stage-hunks`：舊 bat-server 沒有 `git:stage-lines` 時只有它回 `No handler`，畫面只停用「暫存選取的行」（沿用 `unsupportedRemoteChannel`），逐段照舊；擴充舊 channel 的話舊 server 會把行選取當成錯誤參數，畫面分不出「不支援」與「參數錯」。
- `git:stage-hunks` 走同一個 `readDiffInfo` / `writeRebuilt`，所以未追蹤檔與 rename 也能逐段。

### 畫面（T1219）

- `HunkDiffView`：只有 `+` / `-` 行可選；點選切換、Shift＋點選選範圍、拖曳（放開前經過的行照第一行的新狀態）；鍵盤 ↑ / ↓ 在可選的行間移動、空白鍵切換（Shift＋↑ / ↓ 延伸）。有選取時上方工具列顯示「已選取 N 行」「暫存選取的行」/「取消暫存選取的行」「清除選取」。每次重讀 diff（成功、`STALE`、失敗後）清除選取。
- preload 沒有 `stageLines` 或 host 回 `No handler` → 只停用行按鈕並顯示一行說明，逐段不受影響。
- 選取模型純函式 `src/components/git-panel/line-selection.ts`（`selectableLines` / `linesBetween` / `setLines` / `toSelection` / `moveCursor`）。

### 測試案例對照（T1219）

| 案例 | 單元（`git-line-stage.test.ts` 上半） | 真 git（同檔下半） |
|---|---|---|
| 只選 `-` / 只選 `+` / 混選 | ✅ | ✅（工作檔不變、日誌不含路徑） |
| 同一 hunk 跨兩段選取 | ✅ | ✅ |
| 末行無換行：只選標記前 / 只選標記後 | ✅ | ✅ |
| CRLF | ✅ | ✅（`autocrlf=false`） |
| Big5 | ✅ | ✅（bytes 相同） |
| 部分 unstage（反向） | ✅ | ✅ |
| 未追蹤檔部分 stage | ✅（空基底） | ✅（`AM`、剩下的行仍在 unstaged 側、mode `100644`） |
| 未追蹤檔全選 = 整檔 | ✅ | ✅（blob 與 `git hash-object` 相同） |
| 未追蹤檔執行位元 / Windows | — | ✅（POSIX＋filemode → `100755`；Windows 或 `core.filemode=false` → `100644`） |
| 未追蹤檔 `autocrlf=true`＋CRLF | — | ✅（存 LF） |
| 未追蹤但仍只能整檔（被忽略、空檔、二進位） | — | ✅ |
| rename 部分 unstage | — | ✅（新路徑保留、內容正確、`git diff --cached -M` 仍是 `R`；全部 unstage 後 `R100`、只能整檔 `rename`） |
| 過期 STALE、索引超出、context 行、參數形狀 | — | ✅（index 不變） |
| 畫面：點選 / Shift / 拖曳 / 鍵盤 / 送出參數 / `STALE` / 舊 server / 只能整檔 | `src/components/__tests__/git-panel-lines-t1219.test.tsx` | — |

### 已知限制（T1219）

- 長 diff 一次 render 全部行（虛擬捲動是 P3）；沒有語法上色、並排、行內差異、「捨棄選取的變更」。
- 未追蹤檔的 diff 由 BAT 組出（一個 `@@ -0,0 +1,N @@`），不是 git 的輸出；符號連結（`120000`）、被忽略、空檔、二進位、設了 filter / working-tree-encoding、超過 5 MB 仍只能整檔。
- rename 靠 git 的 rename 偵測（`-M` 預設 50 % 相似度、`diff.renameLimit`）；偵測不到時維持 `new-file`。copy 不處理。
- `update-index --add` 寫的項目沒有 stat 資訊（同 T1213）。
- 沒有實機與 e2e 驗證（工單範圍）。

## AI 產生 commit 訊息（T1214）

提交按鈕左邊的「✨ AI 訊息」：依已暫存（staged）的內容，用 Claude 產生一則跟這個 repo 最近 commit 風格一致的訊息，**填進提交框、不送出**，使用者修改後自己按提交。本機與遠端視窗（WSL / SSH / Docker）都能用（D1180）。

> 🔴 **隱私**：按下後，已暫存的 diff（截斷、遮罩後）、檔名與最近 20 則 commit 標題會送給 Claude（你的訂閱帳號，跟 Claude 面板同一個登入）。只用在這一次請求，不存檔、不寫日誌、不進 settings。

### 必守規則（T1214）

- 🔴 帳號：跟 Claude 面板相同的訂閱登入（`resolveClaudeRuntime(getRuntimeSettingsSnapshot())` → 內嵌 / 系統 claude）；**不讀、不注入 API 額度 key**（`sdkSpawnEnv` 不帶 `apiKey`、不走 `creditEnv`，source guard）。模型固定 `claude-haiku-5-5`（`GIT_AI_MODEL`）。
- 🔴 一次性、無工具：`maxTurns: 1`、`tools: []`、`allowedTools: []`、`canUseTool` 一律 deny、`mcpServers: {}`＋`strictMcpConfig: true`（不載入 BAT MCP 與使用者 MCP）、`plugins: []`、`skills: []`、`settingSources: []`（不載入使用者 / 專案設定、hooks、CLAUDE.md）、`persistSession: false`、`thinking: disabled`、自訂 `systemPrompt`、`cwd` = 每次新建的暫存目錄（`bat-git-ai-*`，結束即刪，不是 repo）。不建立 Claude 面板 session、不出現在分頁 / 待辦、不算 Worker。
- 🔴 `ELECTRON_RUN_AS_NODE` 只經 SDK `options.env`（`sdkSpawnEnv(runtime, { electronRunAsNode })`），不寫全域 `process.env`。
- 🔴 diff 與 commit 標題送出前經 `redactTerminalSecrets` 遮罩；錯誤的 `detail` 也遮罩並截到 600 字。
- 🔴 日誌只有一行 `[git-ai] commit-message <ms>ms <result> bytes=<送出的 diff UTF-8 位元組數> truncated=<bool>`（host 另有 `[git-write] commit-context files=<n> <ms>ms <result>`）；不記 diff、標題、路徑、產生的訊息；Claude CLI 的 stderr 只留給錯誤 detail，不寫日誌。
- 🔴 畫面：只填入提交框，不呼叫 `git:commit`、不勾 amend；提交框已有文字時先**頁內**確認（「取代」/「保留原文」，不用 `window.confirm`、不開 Dialog），保留就不送任何請求。產生中提交框與提交鈕停用，可按「取消」。

### Channel 與 IPC（T1214）

| 名稱 | 在哪裡跑 | 形狀 |
|---|---|---|
| `git:commit-context(cwd)` | **host**（proxied、`path-aware` `first-string`、headless 上線；不進 `HELPER_CHANNEL_ROLES`，handler 拒 `ctx.helper`） | `{ ok: true, files: { path, added, deleted, binary }[], filesTruncated, diff, truncated, recentSubjects: string[] }` 或 `GitWriteFailure` |
| `git-ai:commit-message(requestId, context)` | **本機主行程**（`ipcMain.handle`，不進 `registerHandler` / `PROXIED_CHANNELS` / `HELPER_CHANNEL_ROLES`） | `{ ok: true, message }` 或 `{ ok: false, code, detail? }`；`code` = `INVALID_ARGS` / `FORBIDDEN` / `NOTHING_STAGED` / `BUSY` / `CANCELLED` / `TIMEOUT` / `EMPTY_RESULT` / `CLAUDE_ERROR` |
| `git-ai:cancel(requestId)` | 本機主行程 | `true` = 結束了該視窗這個 id 的請求 |

- 流程：視窗先在自己的 host 讀 `git:commit-context`（遠端視窗讀遠端 repo），再把結果交給本機 `git-ai:commit-message`；Claude 一律在本機主行程跑。
- `requestId` 須符合 `/^[A-Za-z0-9_-]{8,64}$/`；每個視窗（`webContents.id`）同時只有一個請求（第二個回 `BUSY`）；取消只認發起的視窗；視窗關閉時結束它的請求。sender 不是 BAT 視窗 → `FORBIDDEN`。
- 逾時 `GIT_AI_TIMEOUT_MS` = 60 s（abort SDK，CLI 子程序結束）。
- 主行程再檢查一次 context 的形狀（diff ≤ 64,000 字、標題 ≤ 20 則各 ≤ 200 字、檔案 ≤ 300 個、路徑無 NUL），不符 `INVALID_ARGS`。

### prompt 組裝（T1214）

- host 讀法：`git --no-optional-locks diff --cached --no-color --no-ext-diff --no-textconv --src-prefix=a/ --dst-prefix=b/`，先 `--numstat -z` 取摘要（二進位 `-\t-` → `binary: true`、rename 取新路徑，最多 `GIT_COMMIT_CONTEXT_MAX_FILES` = 300 個），再讀 diff（超過 `GIT_COMMIT_CONTEXT_READ_MAX_BYTES` = 4 MiB 就不讀，只送摘要、`truncated: true`），截到 `GIT_COMMIT_CONTEXT_DIFF_MAX_CHARS` = 60,000 字（在最後一個換行處切，`truncated: true`）。二進位檔 git 只印一行 `Binary files … differ`。
- 最近標題：`git log -n 20 --format=%s`（`GIT_COMMIT_CONTEXT_SUBJECTS`），沒有 commit 的 repo 回 `[]`。
- prompt（`buildCommitMessagePrompt`，`electron/git-commit-message.ts`）：最近標題（當風格範例，沒有時註明）→ staged 檔案清單（`path (+a -d)` / `(binary)`）→ `<diff>…</diff>`（截斷時註明）。system prompt（`GIT_AI_SYSTEM_PROMPT`）要求只輸出訊息、第一行標題約 72 字內、需要時空行加內文、語言 / 語氣 / 格式跟範例一致（不固定 Conventional Commits），不得編造 issue 編號。
- 回傳文字經 `cleanCommitMessage`：去掉 Markdown code fence 與整段引號、換行統一 `\n`、連續空行收成一個、截到 8,000 字。

### 錯誤顯示（T1214）

- `CLAUDE_ERROR` 的 `detail` 在視窗以 `classifyClaudeError` 判斷 CLI 太舊（顯示需要的版本），再以文字判斷未登入（提示到 Claude 分頁 `/login`）與用量限制；其他顯示第一行（`claudeFailureKind`，`src/components/git-panel/ai-commit-message-model.ts`）。
- `git:commit-context` 失敗用既有的 `git.write.error.<code>`；`No handler`（舊 bat-server）→ 按鈕停用並說明。preload 沒有 AI API（舊版）也停用。

### 唯一實作（T1214）

- host：`commitContext`、`truncateDiff`、`parseNumstatZ`（`electron/git/vscode-git/bat-git-service.ts`），`registerGitHandlers` 的 `git:commit-context`（`electron/handlers/git.ts`）。
- 本機：`createCommitMessageGenerator` / `buildCommitMessagePrompt` / `sanitizeCommitContext` / `cleanCommitMessage` / `formatGitAiLog`（`electron/git-commit-message.ts`，不 import electron），`main.ts` 只接線（`git-ai:*`）。
- 畫面：`AiCommitMessageButton.tsx`、`ai-commit-message-model.ts`（`src/components/git-panel/`），`WorkingChangesPanel.tsx` 放在提交按鈕左邊；字串 `git.write.ai.*`（三語系）。

### 已知限制（T1214）

- 沒有實測真的 Claude 呼叫（測試一律用假 SDK）與遠端實機；產生品質、Haiku 對中文 repo 風格的模仿程度未驗證。
- 大於 60,000 字的 diff 只送前段，訊息可能只描述前面的檔案（檔案清單仍完整到 300 個）。
- 遮罩只涵蓋 `redactTerminalSecrets` 認得的形狀；其他機密字串會照原樣送出（使用者按下前應知道 diff 會送出，見上方隱私說明）。
- 每次請求都新啟動一個 claude CLI 子程序（數秒啟動時間）。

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
- `electron/remote/__tests__/path-aware-channels-coverage.test.ts`：四個 channel 的 fixture（只轉 cwd）；T1212 再加五個（`git:remote-progress` / `git:cancel` 列在 `PATH_FREE_CHANNELS`）。
- `electron/__tests__/git-remote-ops.test.ts`（T1212）：askpass env 規則（使用者已有 `GIT_ASKPASS`（含空字串）/ `core.askPass` / `SSH_ASKPASS` 時不蓋、Windows 名稱不分大小寫、不設 `GCM_INTERACTIVE`）、找腳本、腳本本身（各種提示 → 一行 `refused`、stdout 空、exit 1、提示不被執行）、`git credential fill` 真的呼叫它、失敗分類（T1209 §5.1 各 stderr）、porcelain / 進度 / 遮罩 / 名稱檢查；`file://` 裸 repo 的 fetch → pull → push、push 被拒、沒有上游與發佈分支、detached、分歧與 rebase＋記住（全域設定不變）、ff-only、merge / rebase 衝突與中止、`NO_REMOTE` / `NOT_A_REPO`；假 `core.sshCommand` 讀到的 env（預設、使用者已有、找不到腳本）；閒置逾時、取消（其他視窗 / helper 看不到也取消不了、`BUSY`）；commit 的 `commit.gpgsign` 逾時與簽章失敗；七個 channel 拒 helper、不在 `HELPER_CHANNEL_ROLES`；source guard（PTY env 不碰 askpass）。
- `electron/__tests__/git-child-locale.test.ts`（T1220）：`gitChildLocale`（linux → `C.UTF-8`、win32 / darwin → `en_US.UTF-8`）、`Git.spawn` 在三種主機的 `LC_ALL` / `LANG`、蓋掉繼承與呼叫端的 locale（同上游）、其他 env 不變。
- `electron/__tests__/headless-git-write.test.ts`（T1212 段）：headless（wss）sync-state → 發佈分支 → fetch，tower / worker 權杖 `channel-not-allowed`。
- `src/components/__tests__/git-panel-remote-t1212.test.tsx`：三個按鈕與 op id、進度輪詢與取消、錯誤說明與「在終端機開啟」（新分頁、`holdInputUntilLaunch`、命令不加 Enter）、push 被拒 →「拉取」、沒有上游 →「發佈分支」（多個 remote 要選）、分歧 → 三選一＋記住預設不勾、detached 停用、merge 中 →「中止合併」、舊 server、三個語系都有字串、面板其他功能不回歸。
- 自動化驗收（暫存 ssh / http 伺服器、Electron 主行程與 WSL 無 tty）：見〈自動化驗收（T1212，2027-01-02）〉。
- `electron/__tests__/git-hunk-stage.test.ts`（T1213）：`parseGitDiff` / `rebuildBlob` 的手寫 diff 案例（見〈逐段 stage / unstage（T1213）〉的測試對照）。
- `electron/__tests__/git-hunk-stage-handlers.test.ts`（T1213）：暫存目錄真 git repo 跑 T1210 §4.3 全部案例與「只能整檔」的判斷；channel 配置（proxied、path-aware、headless 上線、不進 `HELPER_CHANNEL_ROLES`）、helper 被拒、`[git-write]` 行不含路徑。
- `src/components/__tests__/git-panel-hunk-t1213.test.tsx`：兩側各自的 diff、按鈕參數、成功後重讀、`STALE`、只能整檔、舊 server、衝突檔維持舊 diff。
- `electron/__tests__/git-line-stage.test.ts`（T1219）：行層級的 `rebuildBlob` 與真 git 的 `git:stage-lines`（案例見「逐行 stage / unstage」節的對照表）；`src/components/__tests__/git-panel-lines-t1219.test.tsx`：行選取畫面與 `line-selection.ts`。
- `electron/__tests__/git-commit-context-handlers.test.ts`（T1214）：暫存目錄真 git repo — channel 配置（proxied、path-aware、headless 上線、不進 `HELPER_CHANNEL_ROLES`，`git-ai:*` 不 proxied）、helper 被拒、非 repo、沒有 staged、文字＋二進位＋rename 的摘要、只含 staged（未暫存的不送）、無色碼、沒有 commit 的 repo、超過上限截斷在換行處、`[git-write] commit-context` 行；`truncateDiff` / `parseNumstatZ`。
- `electron/__tests__/git-commit-message.test.ts`（T1214，假 SDK，🔴 不呼叫真的 Claude）：prompt（範例標題、檔案清單、截斷註明、diff 與標題遮罩）、SDK 選項（無工具、`maxTurns: 1`、`settingSources: []`、暫存 cwd、Haiku、env 只經 `spawnEnv` 且不帶 API key、`canUseTool` deny）、錯誤結果（遮罩的 detail）、空回覆、逾時、取消（只認發起的視窗與 id）、`BUSY`、`disposeOwner`、日誌行不含訊息與路徑；source guard（不寫全域 `process.env`、不 import electron、main.ts 只用 `ipcMain.handle`）。
- `src/components/__tests__/git-panel-ai-commit-t1214.test.tsx`：填入不送出、amend 不動、沒有 staged / 舊 server / 舊 preload 停用、已有文字時頁內確認（保留 / 取代，不用 `window.confirm`）、產生中停用提交框與提交鈕、取消、錯誤顯示（未登入、CLI 太舊、context 失敗）、既有 Ctrl+Enter 提交不變。

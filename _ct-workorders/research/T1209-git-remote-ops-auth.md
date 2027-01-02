# T1209 研究報告：Git 面板 fetch / pull / push 與認證

> PLAN-081。唯讀研究：沒有改產品程式。PoC 全部在系統暫存目錄（`%TEMP%\ct-T1209`），用自建的 `HOME` / `GIT_CONFIG_GLOBAL`（`GIT_CONFIG_NOSYSTEM=1`）、自產的假金鑰與假帳密，伺服器只聽 `127.0.0.1`；沒有碰使用者的 credential store、Windows 認證管理員、`~/.ssh`、ssh-agent 內的金鑰，也沒有連任何真實遠端做認證。
>
> 標記：【事實】= 實測或原始碼可查（附位置）；【推論】= 依事實推得、未實測；【估】= 工作量估計。

## 1. 結論摘要

1. **不做 askpass 也能推出 fetch / pull / push，而且多數情境可以用。**【事實】BAT 的 git 子程序是 `stdin: 'ignore'`＋`GIT_TERMINAL_PROMPT=0`＋沒有 askpass。需要輸入時，絕大多數情況會在 1 秒內失敗，錯誤訊息也分得出原因。使用者已經設定好的 credential helper（Windows 預設的 GCM、`store`、`cache`、WSL 借用 Windows 的 GCM）或 SSH agent 照常能用。其中 Windows 上的 GCM 在 `GIT_TERMINAL_PROMPT=0` 下**仍會跳它自己的登入視窗**（GCM 原始碼只用這個變數關掉終端提示）。
2. **唯一會卡住的情境**：【事實】Windows 上使用者把 `core.sshCommand` 指向 Windows 內建 OpenSSH（`System32\OpenSSH\ssh.exe`），又遇到**未知主機金鑰**或**有密碼、但 agent 沒有的金鑰**時，在 Electron 主行程（沒有 console）底下會一直等到被 timeout 砍掉（實測 15 s 上限，兩種都卡）。Git for Windows 內附的 ssh、Linux（WSL）上的 OpenSSH 同樣情境都在 0.1～0.5 s 內失敗。
3. **解法很便宜**：【事實】給 git 子程序一個「**拒絕回答**」的 askpass（`GIT_ASKPASS` 與 `SSH_ASKPASS`＋`SSH_ASKPASS_REQUIRE=force`，腳本什麼都不回、只在 stderr 印一行 `bat-askpass: refused <種類>`）。四種 ssh／平台組合實測都在 0.12～0.14 s 內失敗，stderr 也能看出要的是 `username` / `password` / `passphrase` / `host-key`，BAT 可據此顯示精確的處理說明。VS Code 自己在 IPC 不可用時也是這樣做（`askpass-empty.sh` / `ssh-askpass-empty.sh`）。
4. **推薦分兩階段**：
   - **第一階段（現在做）**：fetch / pull / push＋「拒絕回答」askpass＋清楚的錯誤說明與「在終端機處理」按鈕。秘密完全不經過 BAT。【估】1.5～2.5 人週。
   - **第二階段（先不做，等有人要再開）**：BAT 內輸入密碼 / passphrase 的 askpass。秘密會經過 renderer → 主行程 →（遠端）WSS → headless → askpass 程序。做法可以做到不落地、不進日誌、helper 拿不到，但有同使用者程序釣魚提示、Windows OpenSSH 主機金鑰提示被截斷等殘餘風險；主機金鑰確認一律不經 BAT。【估】1.5～3 人週，含資安審查。
5. **GPG 簽章**：【事實】現有文件「會等到 60 s 逾時」只對「有 GUI pinentry 而使用者沒回應」成立。WSL（pinentry-curses、沒有 tty）實測 1.1 s 就失敗；SSH 格式簽章（`gpg.format=ssh`）沒有 agent 時 7 ms 失敗。建議：commit 也套「拒絕回答」askpass、辨識簽章失敗給說明、偵測到 `commit.gpgsign=true` 時把 commit timeout 拉長讓 GUI pinentry 有時間。不替使用者關簽章。
6. **pull 策略**：【事實】git 2.56.1 在分歧、又沒有 `pull.rebase` / `pull.ff` 設定時直接失敗（`fatal: Need to specify how to reconcile divergent branches.`）。建議照使用者的 git 設定走；沒設定時由面板詢問這一次要 merge / rebase / 只快轉，不自動寫入設定。push 被拒、沒有 upstream、detached HEAD、衝突、工作區不乾淨都有固定的 stderr 可辨識（§5），VS Code 的判斷式可直接移植。

## 2. 現況：BAT 的 git 子程序怎麼啟動

- 【事實】`electron/git/vscode-git/git.ts`（T1202 移植 VS Code `extensions/git/src/git.ts` @ `3d82c900`）：
  - `spawn` 預設 `stdio: ['ignore', null, null]`。
  - env 加 `GIT_TERMINAL_PROMPT: '0'`（455–456 行，註解 “BAT has no askpass”），另有 `LANG` / `LC_ALL=en_US.UTF-8`、`GIT_PAGER=cat`。
  - Windows 在參數最前面加 `-c core.longpaths=true`，`windowsHide: true`。
  - 基底 env：本機是 `process.env`；headless 是去掉 `BAT_*` 的 server env（`isHeadlessScrubbedEnvKey`）。
- 【事實】timeout：`GIT_WRITE_TIMEOUTS_MS`（`bat-git-service.ts:32`），commit 60 s；逾時的子程序在 Windows 以 `killProcessTree` 結束整棵樹。fetch / pull / push 目前沒有移植（`git.ts` 檔頭 “Left out: … fetch / pull / push”）。
- 【事實】遠端 server 的啟動方式決定了 git 看得到什麼 env：
  - WSL：systemd user unit（`electron/wsl-systemd.ts`）。
  - SSH：systemd user unit 或 launchd（`electron/remote/ssh-start-server.ts`）。
  - Docker：容器以 `--user 0:0` 執行、只帶 `NODE_ENV`（`buildBatContainerRunArgs`，`electron/docker-bundle-volume.ts:877` 起）。
  - T0755 的登入 shell 只合併 `PATH`。
  - BAT 自己的 ssh 一律 `BatchMode=yes`、不轉送 agent（`electron/remote/ssh-args.ts:111`，沒有 `ForwardAgent`）。
- 【事實】本機 WSL（Ubuntu 24.04）執行中的 bat-server 程序 env **名稱**（只列名稱）：`HOME LANG PATH SSH_AUTH_SOCK USER XDG_RUNTIME_DIR`；沒有 `DISPLAY` / `SSH_ASKPASS` / `GIT_*`。
  - `SSH_AUTH_SOCK` 指向 `$XDG_RUNTIME_DIR/gnupg/S.gpg-agent.ssh`：systemd user 環境來自已啟用的 `gpg-agent-ssh.socket`。
  - 【推論】這是 Ubuntu 的 gnupg 套件預設；其他發行版／使用者可能沒有。

## 3. ① 現在各環境 fetch / pull / push 會怎樣

### 3.1 PoC 做法

- 仿 BAT 的 spawn（`%TEMP%\ct-T1209\poc\bat-like-git.mjs`：`stdin` ignore、`GIT_TERMINAL_PROMPT=0`、`windowsHide`、`core.longpaths`、逾時殺樹）。
- 伺服器：
  - HTTP：`git http-backend`＋Basic auth（`http-server.mjs`，假帳密）。
  - SSH：paramiko 5.1.0 寫的極簡 server，只接受一把暫存公鑰、執行 `git upload-pack`（`ssh-server.py`；以 `uv run --with paramiko` 下載到 uv 快取，沒有進 repo）。
- 宿主：
  - Windows：Git Bash 內的 node（有 console）與 **`electron.exe` 45.2.1 主行程**（GUI 子系統、沒有 console，等同 BAT 主行程）各跑一次。
  - WSL：`setsid -w env -i …`（沒有 controlling tty、只有 systemd 式的幾個變數，等同 headless server 的子程序）。
- 版本：
  - Windows：Git for Windows 2.56.1.windows.2、內附 OpenSSH 10.6p2、`OpenSSH_for_Windows_9.5p2`、GCM 3.1.0。
  - WSL：git 2.43.0、OpenSSH 9.6p1。
- 每個 ssh 案例以 `-F <暫存 ssh_config>` 指定暫存的 `UserKnownHostsFile`、`IdentityFile`、`IdentityAgent none`（agent 案例改指暫存 agent），不讀使用者的 `~/.ssh`。

### 3.2 實測結果

| # | 情境（沒有 askpass、`GIT_TERMINAL_PROMPT=0`） | Windows：Git for Windows ssh（Electron 宿主） | Windows：內建 OpenSSH（Electron 宿主） | WSL（無 tty） |
|---|---|---|---|---|
| S0 | ssh：已知主機＋無密碼金鑰 | ✅ 0.47 s | ✅ 0.31 s | ✅ |
| S1 | ssh：**未知主機金鑰**（預設 `StrictHostKeyChecking ask`） | ❌ 0.55 s `Host key verification failed.` | ⏳ **卡到 timeout（15.2 s）** | ❌ < 0.1 s 同左 |
| S2 | ssh：**金鑰有密碼、沒有 agent** | ❌ 0.20 s `Permission denied (publickey).` | ⏳ **卡到 timeout（15.1 s）** | ❌ < 0.1 s 同左 |
| S7 / W6 | ssh：金鑰檔有密碼，但 agent 持有該金鑰（`SSH_AUTH_SOCK`） | ✅ 0.17 s（暫存的 Git for Windows agent） | 未測（會用到使用者的 Windows ssh-agent 服務） | ✅（暫存 agent） |
| S5 / S6 | 同 S1 / S2，但 `-o BatchMode=yes` | ❌ 0.16 / 0.19 s | ❌ 0.07 s | — |
| S8a | 未知主機＋**拒絕回答的 `SSH_ASKPASS`**（`SSH_ASKPASS_REQUIRE=force`） | ❌ 0.14 s，stderr 第一行 `bat-askpass: refused host-key` | ❌ 0.12 s，同左 | ❌ < 0.1 s，同左 |
| S8b | 有密碼金鑰＋拒絕回答的 `SSH_ASKPASS` | ❌ 0.14 s，`bat-askpass: refused passphrase` | ❌ 0.12 s，同左 | ❌ < 0.1 s，同左 |

HTTP（Windows node 宿主；WSL 的 W7 / W8 結果相同）：

| # | 情境 | 結果 |
|---|---|---|
| H1 | 401、沒有 helper、沒有 askpass | ❌ 0.17 s `fatal: could not read Username for 'http://127.0.0.1:<port>': terminal prompts disabled` |
| H2 | `credential.helper store`（暫存檔）帳密正確 | ✅ fetch 0.59 s、push 0.48 s |
| H3 | store 內帳密錯誤 | ❌ 0.17 s `fatal: Authentication failed for '…'`；之後 store 檔被清空（git 對 helper 送 `erase`） |
| H4 | 只設 `GIT_ASKPASS`（仍是 `GIT_TERMINAL_PROMPT=0`） | ✅ askpass 被呼叫兩次：`Username for 'http://127.0.0.1:<port>': `、`Password for 'http://demo@127.0.0.1:<port>': ` |
| H5 / W8 | askpass 回空字串（＝使用者取消 / 拒絕回答） | ❌ 0.19 s `Authentication failed`；拒絕腳本的 stderr 依序出現 `refused username`、`refused password` |

補充事實：

- 【事實】Windows 內建 OpenSSH 在 Git Bash（有 console）宿主下，S1 也卡到 timeout：它會直接開 console 提問。Electron 主行程沒有 console，子程序拿到的是隱藏的新 console，使用者看不到提問，只會等到逾時。
- 【事實】Windows 內建 OpenSSH 會呼叫 `.cmd` 形式的 `SSH_ASKPASS`，但多行的主機金鑰提示經 `cmd` 的 `%*` 只剩第一行（fingerprint 行不見了，S4 紀錄）。Git for Windows 的 ssh 呼叫 `.sh` askpass 時，完整的 4 行提示（含 `SHA256:` fingerprint）都收得到。
- 【事實】暫存 agent 的路線兩平台都成功：金鑰只要在 agent 裡，金鑰檔本身有沒有密碼都不影響。
- 【事實】GCM 3.1.0 原始碼（`git-ecosystem/git-credential-manager` @ `bfddd825`）：
  - `GIT_TERMINAL_PROMPT` 只決定 `IsTerminalPromptsEnabled`（`src/Core/Settings.cs:505`）。
  - Basic 驗證：`IsGuiPromptsEnabled && SessionManager.IsDesktopSession` 時走 GUI 視窗，否則才檢查終端提示並在關閉時丟 `Cannot prompt because terminal prompts have been disabled.`（`src/Core/Authentication/BasicAuthentication.cs:40–53`、`AuthenticationBase.cs:108–115`）。OAuth 流程同樣以 `IsDesktopSession` 判斷（`OAuthAuthentication.cs:47、65`）。
  - 要完全禁止互動要 `GCM_INTERACTIVE=false`（`credential.interactive`）。文件原文：“where it would be preferable to fail than to hang indefinitely”（`docs/environment.md`〈GCM_INTERACTIVE〉）。
- 【事實】Git for Windows 的系統設定 `credential.helper = manager`（`<git 安裝目錄>/etc/gitconfig`），也就是 Windows 使用者預設走 GCM。
- 【事實】WSL 從 systemd user 服務呼叫 Windows 程式（interop）可行：`systemd-run --user --wait --pipe cmd.exe /c echo` 成功。【推論】在 WSL 把 `credential.helper` 設成 Windows GCM 的使用者，headless 的 git 一樣叫得起 GCM，登入視窗出現在 Windows 桌面。
- 【事實】WSL 的 OpenSSH 9.6 在沒有 tty、有 `DISPLAY` 與 `SSH_ASKPASS`（沒設 `SSH_ASKPASS_REQUIRE`）時會呼叫 `SSH_ASKPASS`（W5）；`man ssh` 的 `SSH_ASKPASS` 段落寫同樣的規則。

### 3.3 各環境結論

| 環境 | https（私有 repo） | ssh | 會卡住嗎 |
|---|---|---|---|
| **本機 Windows**（Git for Windows＋GCM 預設） | 【事實／推論】GCM 有快取 → 成功；沒有 → GCM 跳 GUI 登入視窗（或開瀏覽器 OAuth），使用者完成就成功，不理會就等到 BAT timeout | 預設用 Git for Windows 的 ssh：agent 有金鑰才成功，否則 < 1 s 失敗。`core.sshCommand` 改指 Windows OpenSSH 的人：金鑰在 Windows ssh-agent 服務裡就成功【推論：沒有實測使用者的 agent】；**未知主機 / 金鑰需要密碼 → 卡到 timeout**【事實】 | 只有 Windows OpenSSH 那兩種（加「拒絕回答」askpass 後不會卡）；GCM 視窗開著沒人回答時等到 timeout |
| **WSL 遠端**（systemd user 服務） | 有 helper（store / cache / libsecret / Windows GCM）→ 成功；沒有 → 0.01 s 失敗 | systemd env 有 `SSH_AUTH_SOCK` 時（本機是 gpg-agent 的 ssh socket），金鑰在那個 agent 就成功；否則 < 0.1 s 失敗。【推論】gpg-agent 持有、但需要解鎖的 ssh 金鑰會叫 pinentry-curses，沒有 tty → 失敗（同 §6 G1 的機制） | 不會 |
| **SSH 遠端**（Linux：systemd user；macOS：launchd） | 同 WSL：有 helper 才成功，否則立即失敗 | BAT 沒有轉送 agent；服務 env 通常沒有 `SSH_AUTH_SOCK`【推論】→ 只有無密碼金鑰（或使用者替服務設定好的 agent）能用，其他立即失敗。【推論】macOS launchd 的使用者服務通常有系統 agent 的 `SSH_AUTH_SOCK`，配合 Keychain 可用（未實測） | 不會（git 與 OpenSSH 的行為與 WSL 實測相同） |
| **Docker 遠端**（容器內 root） | 公開 repo 的 fetch 成功；私有 repo 沒有 helper → 立即失敗 | 容器裡沒有金鑰、沒有 agent（除非使用者自己掛進去）→ `Host key verification failed` 或 `Permission denied (publickey)`，立即失敗 | 不會 |
| 本機 Linux / macOS 桌面（Electron） | 【推論】GCM / libsecret / osxkeychain 照常 | 【推論】有 `DISPLAY`＋系統 `SSH_ASKPASS`（部分發行版有設）時，OpenSSH 會跳系統的 askpass 視窗（W5 的機制）；macOS 走 agent＋Keychain | 【推論】系統視窗開著沒人回答時等到 timeout |

**「只靠既有 credential helper / SSH agent 就能用」的情境**：Windows＋GCM 的 https（含 GitHub / Azure DevOps OAuth）；任何環境下金鑰已在 agent 內的 ssh；WSL 借用 Windows GCM；store / cache / libsecret / osxkeychain 已存帳密的 https；公開 repo 的 fetch / pull。

**只靠它們不夠的情境**：有密碼、又沒放進 agent 的 ssh 金鑰；第一次連線的未知主機金鑰；完全沒有 helper 的私有 https；Docker / SSH 遠端上沒替服務設定 agent 或 helper 的人。這些在終端機裡是「git 問、使用者答」，在面板裡只能失敗，再請使用者到終端機做一次（§7.2）。

## 4. ② 在 BAT 內輸入密碼：VS Code 的 askpass 流程與移植

### 4.1 VS Code 的做法（@ `3d82c900`）

1. 【事實】`git.useIntegratedAskPass` 預設 `true`（`extensions/git/package.json` 3957 行）時，`Askpass.getEnv()` 給每個 git 子程序：
   - `GIT_ASKPASS=<askpass.sh>`、`VSCODE_GIT_ASKPASS_NODE=<VS Code 執行檔>`、`VSCODE_GIT_ASKPASS_MAIN=<askpass-main.js>`。
   - `SSH_ASKPASS=<ssh-askpass.sh>`、`SSH_ASKPASS_REQUIRE=force`（`src/askpass.ts:36–49、161–164`）。
   - `VSCODE_GIT_IPC_HANDLE=<socket>`（`ipc/ipcServer.ts:110–112`）。
2. 【事實】git / ssh 要問時執行 `askpass.sh "<提示>"`。
   - 腳本先 `mktemp` 一個暫存檔，以 `ELECTRON_RUN_AS_NODE=1` 執行 `askpass-main.js`，最後 `cat` 該檔到 stdout、`rm`（`src/askpass.sh`、`src/ssh-askpass.sh`）。
   - `askpass-main.ts`：對 IPC socket 發 `POST /askpass {askpassType, argv}`，把回答 `fs.writeFileSync(output, res + '\n')` 寫進那個暫存檔（32–40 行）。
3. 【事實】IPC 是 HTTP over named pipe / unix socket：Windows `\\.\pipe\vscode-git-<10 hex>-sock`，其他平台在 `XDG_RUNTIME_DIR` 或 tmpdir（`ipc/ipcServer.ts:15–25`）。**沒有任何權杖驗證**，知道路徑的同使用者程序都能呼叫（`onRequest`，83–108 行）。
4. 【事實】extension host 的 `Askpass.handle`：
   - https：依 argv 分辨帳號 / 密碼。先問已註冊的 credentials provider（例：GitHub 驗證延伸模組），帳號答出後把密碼快取 60 s；否則 `window.showInputBox({ password, ignoreFocusOut: true })`。
   - ssh：passphrase 用密碼輸入框（含「Commit signing - Enter passphrase」，也就是 SSH 簽章）；主機金鑰用 yes / no 選單，標題顯示 host 與 `argv[15]` 的 fingerprint（`src/askpass.ts:68–159`）。
5. 【事實】IPC 不可用時改指 `askpass-empty.sh` / `ssh-askpass-empty.sh`（只 `echo ''`，即 §3 的「拒絕回答」）（`src/askpass.ts:33–34`）。
6. 【事實】`git.terminalAuthentication`（預設 `true`）會把同一組 env 注入 VS Code 的整合終端（`getTerminalEnv`），讓終端裡的 git 也跳 VS Code 輸入框。
7. 【事實】Windows 的使用者 / 系統安裝版把腳本複製到使用者儲存區的內容定址目錄，並以 `icacls /inheritance:r /grant:r <user>:F` 限制權限（`src/askpassManager.ts`）：安裝路徑每次更新都會變，而且要避開 TEMP 的 TOCTOU。

**VS Code 做法裡 BAT 不該照抄的地方**：回答先寫進 `mktemp` 暫存檔再 `cat`（秘密短暫落地）；IPC 沒有權杖；注入整合終端（BAT 的 PTY 裡跑著 agent，正是要避開的對象）；主機金鑰確認也走 GUI。

### 4.2 移植到 BAT 要改的地方（第二階段才做）

| 位置 | 改動 |
|---|---|
| `electron/git/vscode-git/git.ts` `Git.spawn` | 由呼叫端傳入 askpass env（`GIT_ASKPASS`、`SSH_ASKPASS`、`SSH_ASKPASS_REQUIRE=force`、`BAT_GIT_ASKPASS_HANDLE`、一次性 `BAT_GIT_ASKPASS_NONCE`）；只給 BAT 發起的 git 子程序，🔴 不進 `buildPtyEnv` / `helperEnv` / PTY |
| 新 `electron/git/askpass-broker.ts`（不 import electron，本機與 headless 共用） | 每個 fetch / pull / push 操作一個 broker：開 named pipe（Windows，隨機名）或 unix socket（放在 0700 的私有目錄），只在該操作執行期間存在；請求必須帶 nonce；每個操作最多 3 次提示；回答 120 s 逾時＝拒絕；操作結束即關閉並清空 |
| 新 helper `scripts/bat-git-askpass.mjs`＋`.sh`（給 `GIT_ASKPASS` / Git for Windows 與 Linux 的 ssh）＋`.cmd`（Windows OpenSSH） | 連 broker、把回答**直接寫 stdout**（不寫暫存檔）；連不上 / 被拒 → 印 `bat-askpass: refused <種類>`、回空字串。執行方式：本機 `process.execPath`＋`ELECTRON_RUN_AS_NODE=1`，headless `BAT_HELPER_NODE`。要加進 `build.extraResources` 的 scripts `filter` 與 `serverBundleHelperScripts`（CLAUDE.md「Helper bundle fail-fast」） |
| `electron/handlers/git.ts`、`bat-git-service.ts` | 新 channel `git:fetch` / `git:pull` / `git:push` / `git:remote-op-cancel`，以及 `git:askpass-answer`（proxied）。🔴 全部不進 `HELPER_CHANNEL_ROLES`、handler 另拒 `ctx.helper`（同 T1202 規則）。事件 `git:askpass-request` 只送給發起操作的視窗（`ctx.windowId`；遠端以 `ctx.connectionId` 綁定），回答時比對同一個 window / connection |
| renderer：新 Dialog（`ModalOverlay`＋[X]＋`onEscape`＝拒絕，CLAUDE.md「Dialog 不因點擊外部關閉」） | 顯示「Git：<操作> <遠端主機>」與「帳號 / 密碼 / 金鑰 passphrase」；`type=password`；送出後清空 state；不進任何持久化 store；不提供「記住」（記住交給 credential helper，見下） |
| headless（`electron/remote/headless-entry.ts` 一帶） | helper 路徑與 `BAT_HELPER_NODE` 解析；broker 在 bat-server 行程內 |
| `PROXIED_CHANNELS`、`path-aware-channels.ts` fixture、preload、docs | 照既有規則補 |

### 4.3 秘密經過哪些行程與通道

- **本機**：renderer（使用者輸入）→ IPC → Electron 主行程（broker，記憶體）→ named pipe / unix socket → `bat-git-askpass` 程序 → stdout → git（https）或 ssh（passphrase）→ 遠端伺服器。
- **遠端（WSL / SSH / Docker）**：renderer（本機視窗）→ IPC → 本機主行程 → WSS（TLS，自簽憑證＋fingerprint 釘選，CLAUDE.md「Remote 資安」）→ 遠端 bat-server（broker）→ socket → askpass 程序 → git / ssh。

### 4.4 怎麼做到不落地、不進日誌、helper 拿不到

- **不落地**：回答只存在記憶體；askpass 程序直接寫 stdout，不用 VS Code 的 `mktemp` 檔；broker 不快取（VS Code 60 s 的帳號 → 密碼快取只留在同一個操作內）。
  - 【事實，git 文件的既有行為】成功後 git 會對使用者設定的 helper 送 `credential approve`：設了 GCM / `store` 的人，帳密會被那個 helper 存起來。這是使用者自己的 git 設定，BAT 不另外存。
- **不進日誌**：日誌只記操作名、提示種類（username / password / passphrase）、結果碼、毫秒，不記提示全文（含帳號與 host）與回答。
  - 【事實】`grep` 本機 `remote-server.ts` / `remote-client.ts`，沒有把 invoke 參數寫進日誌的程式；第二階段仍要加 source guard 守住。
  - 做法比照 API 額度模式（CLAUDE.md「API 額度模式（PLAN-078）」：key 只在主行程記憶體、IPC 回傳與錯誤訊息不含）。
- **helper 拿不到**：
  - channel 不進 `HELPER_CHANNEL_ROLES`，Worker / 塔台的範圍權杖呼叫不到。
  - broker 的 socket 路徑與 nonce 只在 git 子程序的 env，不在 PTY env。
  - 提示只在使用者從面板按下的操作期間出現。

### 4.5 殘餘風險（第二階段要接受或處理的）

| 風險 | 說明 | 緩解 |
|---|---|---|
| 同使用者程序讀到 nonce | 【推論】Linux 上同 uid 的程序讀得到 `/proc/<pid>/environ`，PTY 裡的 agent 可以在操作期間取得 nonce，呼叫 broker 讓 BAT 跳出一個看起來正常的密碼框（釣魚） | 提示上的 host 由 broker 依操作的 remote URL 決定，不採信 askpass argv；argv 的 host 與操作不符就拒絕；每操作 ≤ 3 次；只在操作期間開放。同使用者程序本來就能讀 `~/.git-credentials`、用 agent socket，askpass 沒有降低這條線，但多了「騙使用者打密碼」的面 |
| 主機金鑰確認 | 【事實】Windows OpenSSH 經 `.cmd` 只收到第一行，沒有 fingerprint；使用者在 GUI 按「是」等於盲目信任 | 🔴 主機金鑰提示一律拒絕（回空＝`no`），請使用者在終端機確認一次；不做 VS Code 的 yes / no 選單 |
| JS 字串無法清零 | 【推論】V8 字串不可變，只能丟掉參照等 GC | 接受；不轉存、不序列化到其他地方 |
| 遠端主機被入侵 | 遠端 root 看得到 bat-server 記憶體與 git 程序 | 接受：與使用者在那台主機的終端機打密碼相同 |
| renderer 被攻破 | 密碼本來就在 renderer 輸入 | 沿用既有 renderer 安全設定；Dialog 不用 `innerHTML` |

## 5. ④ pull 策略、push 被拒、upstream、進度與取消

### 5.1 實測的 stderr（Windows git 2.56.1，file:// 與 http）

| 情況 | exit | 關鍵訊息 | VS Code 對應（`git.ts` 2574–2790 行） |
|---|---|---|---|
| push 被拒（沒 fetch 過） | 1 | ` ! [rejected]        main -> main (fetch first)`＋`error: failed to push some refs to` | `PushRejected`（`/^error: failed to push some refs to\b/m`） |
| push 被拒（非快轉） | 1 | `--porcelain`：stdout `!\trefs/heads/main:refs/heads/main\t[rejected] (non-fast-forward)` | 同上 |
| push 沒有 upstream | 128 | `fatal: The current branch feature has no upstream branch.` | `NoUpstreamBranch` → VS Code 詢問「發佈分支？」再 `push -u`（`commands.ts:4155` 起） |
| push 於 detached HEAD | 128 | `fatal: You are not currently on a branch.` | VS Code 事先擋下：「Please check out a branch…」 |
| pull 分歧、沒設定策略 | 128 | `fatal: Need to specify how to reconcile divergent branches.`（另有 11 行 hint 列出三種 `git config`） | 無對應（VS Code 的 `git.pull` 只跑 `git pull`，照使用者設定） |
| `pull --ff-only` 分歧 | 128 | `fatal: Not possible to fast-forward, aborting.` | — |
| `pull --no-rebase` 衝突 | 1 | stdout `CONFLICT (content): Merge conflict in a.txt` | `Conflict`（`/^CONFLICT \([^)]+\): \b/m`，看 stdout） |
| `pull --rebase` 衝突 | 1 | stdout 同上；stderr `error: could not apply …` | 同上 |
| `pull --rebase` 有未暫存變更 | 128 | `error: cannot pull with rebase: You have unstaged changes.` | `DirtyWorkTree` |
| pull 沒有 upstream | 1 | `There is no tracking information for the current branch.` | — |
| 遠端 repo 不存在 | 128 | `fatal: Could not read from remote repository.` | `RemoteConnectionError` |
| https 缺帳密 | 128 | `could not read Username … terminal prompts disabled` | 上游沒有專門的碼（`getGitErrorCode` 只認 `Authentication failed`） |

### 5.2 建議

- **pull 策略**：
  - 照使用者的 `pull.rebase` / `pull.ff` / `branch.<名>.rebase`。
  - git 回「Need to specify how to reconcile divergent branches」時，面板問這一次要用「合併 / rebase / 只快轉」，以 `--no-rebase` / `--rebase` / `--ff-only` 重跑。附一個「記住（寫進這個 repo 的 `pull.rebase`）」勾選，預設不勾。
  - 🔴 不寫全域設定、不預設 `--autostash`（VS Code 的 `git.autoStash` 也預設關）。
- **push 被拒**：
  - 用 `push --porcelain` 解析每個 ref 的結果（stdout 格式穩定），stderr 的 regex 當備援。
  - 訊息：「遠端有你沒有的提交，先拉取（pull）再推送」＋「拉取」按鈕。
  - 🔴 第一階段不做 force push；之後要做時只做 `--force-with-lease`＋頁內確認。
- **沒有 upstream**：失敗後提供「發佈分支」（`push -u <remote> <branch>`；多個 remote 時讓使用者選），與 VS Code 相同。detached HEAD 時 push 按鈕停用並說明。
- **衝突 / rebase 中**：pull 之後若 repo 進入 merge / rebase 狀態，顯示「有衝突，請在終端機或 VS Code 處理」，提供「中止合併 / 中止 rebase」（`merge --abort` / `rebase --abort`）；衝突解決維持 T1199 的結論（不在面板做）。
- **進度**：【事實】不是 tty 時 git 只在加 `--progress` 才輸出進度（F2：`remote: Counting objects:  20% (1/5)` 以 `\r` 分段）。fetch / pull / push 都加 `--progress`，以 `stream` 讀 stderr、解析 `(\d+)% \((\d+)/(\d+)\)` 與階段名，節流後推給發起的視窗。
- **逾時與取消**：
  - 長操作不適合固定的短 timeout。建議「閒置 timeout」（例：60 s 沒有任何 stderr / stdout 輸出）＋「總上限」（例：30 min）＋面板「取消」按鈕（移植碼已有 `AbortSignal`，Windows 走 `killProcessTree`）。
  - 第二階段有提示開著時，閒置計時暫停、以提示自己的 120 s 為準。
  - 取消後的狀態：fetch 中斷無副作用；pull 的合併階段被中斷可能留下 `MERGE_HEAD` / rebase 目錄 → 取消後重查 repo 狀態並提示「中止」。
- **自動 fetch**：不在第一階段；之後若做，要像 VS Code 一樣對背景 fetch 不跳任何提示（`VSCODE_GIT_FETCH_SILENT`，`askpass-main.ts:28`）。

## 6. ③ GPG 簽章要密碼的處理

### 6.1 實測（WSL、無 tty、暫存 `GNUPGHOME`、暫存金鑰）

| # | 情境 | 結果 |
|---|---|---|
| G1 | OpenPGP 簽章、passphrase 沒快取、pinentry-curses | ❌ 1.08 s `error: gpg failed to sign the data:`（stderr 有 `[GNUPG:] … PINENTRY_LAUNCHED … curses`） |
| G2 | SSH 格式簽章（`gpg.format=ssh`）、金鑰有密碼、沒有 agent | ❌ 7 ms `Load key …: incorrect passphrase supplied…`、`fatal: failed to write commit object` |
| G3 | 同 G2＋拒絕回答的 `SSH_ASKPASS`（force） | ❌ 6 ms，stderr 多一行 `bat-askpass: refused passphrase` |
| G4 | `commit --no-gpg-sign` | ✅ |

- 【事實】Git for Windows 附 `pinentry-w32.exe`（`usr/bin/`）。【推論】Windows 本機的 OpenPGP 簽章會跳 pinentry 的 GUI 視窗：使用者 60 s 內輸入就成功，否則 BAT 逾時（這就是 T1202 文件寫的 60 s）。為了不在使用者桌面跳視窗，這一項沒有實測。
- 【事實】VS Code 的 askpass 也處理 SSH 簽章的 passphrase（`askpass.ts:123` 註解 “Commit signing - Enter passphrase”）。OpenPGP 的 pinentry 不經 askpass。

### 6.2 選項

| 選項 | 內容 | 評估 |
|---|---|---|
| A | commit 也套「拒絕回答」askpass；辨識 `gpg failed to sign the data` / `failed to write commit object`＋`refused passphrase`，顯示「簽章需要密碼：請先在終端機解鎖（OpenPGP：`gpg-agent`；SSH 簽章：`ssh-add`）或設定 GUI pinentry」 | **推薦**，小改動，秘密不經 BAT |
| B | commit 前讀 `commit.gpgsign`（或 `-S` 設定）為 true 時，把 commit timeout 從 60 s 拉長（例：180 s），讓 GUI pinentry 有時間 | **推薦**，與 A 一起做 |
| C | 第二階段的 askpass 順便接 SSH 簽章的 passphrase | 第二階段做時一起做，幾乎沒有額外成本 |
| D | OpenPGP loopback pinentry（BAT 把 passphrase 經 fd 交給 gpg） | 不推薦：要改使用者的 `gpg-agent.conf`（`allow-loopback-pinentry`），秘密直接進 gpg 參數管道 |
| E | 「這次不簽章」勾選（`--no-gpg-sign`） | 不推薦預設提供：繞過使用者 / 組織的簽章政策；真的要做也只能是使用者每次手動勾 |

## 7. ⑤ 推薦方案與分階段

### 7.1 推薦

**先做第一階段；第二階段（BAT 內 askpass）等使用者明確需要再開，預設不做。**

理由：

- 【事實】第一階段之後，需要輸入的情境都在 1 s 內失敗，並告訴使用者原因。
- 【事實＋推論】最常見的 https（Windows＋GCM）本來就會跳 GCM 視窗；ssh 的標準做法就是 agent。
- 第二階段要把密碼經過主行程與 WSS，還多了同使用者程序釣魚的面，換到的只是「不用切到終端機打一次」。

### 7.2 不做 askpass 時，使用者看到什麼、怎麼自己處理

| 面板看到的訊息（依 stderr 判斷） | 使用者怎麼處理 |
|---|---|
| 「這個遠端需要帳號密碼」（`could not read Username` / `refused username`） | 在 BAT 終端機分頁執行一次 `git fetch`，讓 credential helper（GCM / store / cache / libsecret / osxkeychain）記住；或改用 Personal Access Token；之後面板就能用 |
| 「帳號密碼錯誤」（`Authentication failed`） | 同上；git 已經叫 helper 清掉舊的帳密 |
| 「SSH 金鑰需要 passphrase」（`refused passphrase` / `Permission denied (publickey)`） | 終端機 `ssh-add <金鑰>`（遠端視窗要在那台主機、而且 agent 要是 bat-server 看得到的那一個；WSL 的 Ubuntu 預設就是 gpg-agent 的 ssh socket） |
| 「第一次連到這台主機，需要確認主機金鑰」（`refused host-key` / `Host key verification failed`） | 終端機執行 `ssh -T git@<host>`（或一次 `git fetch`），核對 fingerprint 後回答 yes |
| 「推送被拒：遠端有你沒有的提交」 | 按「拉取」後再推送 |
| 「這個分支還沒有上游」 | 按「發佈分支」 |
| 「需要選擇合併方式」 | 在面板選合併 / rebase / 只快轉 |
| 「有衝突」 | 在終端機或 VS Code 解決，或按「中止」 |
| 「簽章需要密碼」 | 解鎖 gpg-agent / `ssh-add`，或設定 GUI pinentry |

每個訊息附一個「在終端機開啟」按鈕：在該 repo 開新終端分頁並**預填**對應指令（不自動執行）。git 的原始 stderr 照 T1202 的做法附在下面（前 600 字）。

### 7.3 階段、工作量與資安風險

| 階段 | 內容 | 工作量【估】 | 資安風險 |
|---|---|---|---|
| **1 無輸入的 fetch / pull / push** | 移植 VS Code `fetch` / `pull` / `push`（含錯誤判斷）；新 channel（不進 `HELPER_CHANNEL_ROLES`、拒 `ctx.helper`）；「拒絕回答」askpass（`GIT_ASKPASS`＋`SSH_ASKPASS`＋`SSH_ASKPASS_REQUIRE=force`，見下方規則）；`--progress` 進度事件；閒置 timeout＋總上限＋取消；pull 策略詢問、發佈分支、push `--porcelain`；§7.2 的錯誤說明與「在終端機開啟」；commit 套同一組 env＋GPG 選項 A、B；WSL / SSH / Docker 各驗一次 | 核心＋channel＋測試 3～5 人天；畫面 4～6 人天；遠端驗收 1～2 人天；**合計約 1.5～2.5 人週** | **低**：秘密不經 BAT。新增的只有唯讀資訊（提示種類）與一個不回答的 helper 腳本。要守住：腳本路徑在安裝目錄 / server bundle 內、日誌不記遠端 URL 的帳號部分 |
| 2 BAT 內 askpass（密碼 / passphrase，選用） | §4.2 全部；主機金鑰一律拒絕；資安審查；source guard（日誌、IPC 回傳不含秘密）；遠端 WSS 路由測試 | **1.5～3 人週**（含審查） | **中**：秘密經 renderer → 主行程 →（WSS → headless）→ askpass 程序；同使用者程序釣魚（§4.5）；要處理多視窗 / 遠端路由與逾時 |
| 3 SSH 簽章 passphrase 接到 askpass | 第二階段的延伸 | 1～2 人天 | 同第二階段 |

**第一階段「拒絕回答」askpass 的設定規則**（建議，避免改變使用者原本可用的流程）：

- `GIT_ASKPASS`：使用者的 env 沒有 `GIT_ASKPASS`、repo 也沒有設 `core.askPass`（`git config --get core.askPass`）時才設。git 的順序是 `GIT_ASKPASS` > `core.askPass` > `SSH_ASKPASS`，設了會蓋過使用者的 `core.askPass`。
- `SSH_ASKPASS`＋`SSH_ASKPASS_REQUIRE=force`：使用者 env 已經有 `SSH_ASKPASS`（例：Linux 桌面的系統 askpass）時不動，讓他們的 GUI 照舊出現。
- 不設 `GCM_INTERACTIVE`：Windows 上 GCM 的 GUI 登入是「只靠既有 helper 就能用」的主要來源。

**風險備註**：

- 【推論】`SSH_ASKPASS_REQUIRE` 需要 OpenSSH ≥ 8.4。更舊的 Windows OpenSSH 會忽略它而回到 §3 S1 / S2 的卡住行為，這時只剩 timeout 這道保護。
- 【事實】本機實測的 `OpenSSH_for_Windows_9.5p2` 支援。

## 8. 對現有文件的更正建議（不在本單範圍，供塔台參考）

- `docs/agent-guide/git-write-operations.md`〈已知限制〉「commit 若設定了要輸入密碼的 GPG 簽章，會等到 timeout（60 s）後失敗」：【事實】WSL 的 pinentry-curses 在 1.1 s 失敗，SSH 格式簽章 7 ms 失敗。【推論】60 s 只發生在跳出 GUI pinentry 而沒人回應時（Windows `pinentry-w32`、桌面 Linux / macOS）。建議第一階段工單一併改寫。
- T1199 報告 §2 把「askpass 會讓密碼經過 BAT 行程」與 D133 連在一起；查 `_decision-log.md`，D133 是 PLAN-037 拆單決策，與權杖無關。秘密處理的既有範本應是 PLAN-078（API 額度模式）。

## 9. 參考

- BAT：
  - `electron/git/vscode-git/git.ts`（`spawn`、455–456 行）、`bat-git-service.ts:32`、`docs/agent-guide/git-write-operations.md`。
  - `electron/remote/ssh-args.ts:111`、`electron/wsl-systemd.ts`、`electron/remote/ssh-start-server.ts`、`electron/docker-bundle-volume.ts:877`、`electron/remote/handler-registry.ts`（`HandlerContext.windowId` / `connectionId` / `helper`）。
  - T1199 報告 `_ct-workorders/research/T1199-vscode-git-extension-reuse.md` §5、§7。
- VS Code（Code - OSS，MIT）@ `3d82c900b387d9694f7bdc6ebda7218fb334b910`：`extensions/git/src/askpass.ts`、`askpass-main.ts`、`askpass.sh`、`ssh-askpass.sh`、`askpass-empty.sh`、`ssh-askpass-empty.sh`、`askpassManager.ts`、`ipc/ipcServer.ts`、`ipc/ipcClient.ts`、`git.ts`（`fetch` 2574、`pull` 2637、`push` 2716、`getGitErrorCode` 354）、`commands.ts`（4058、4135–4175、5655–5700）、`package.json`（`git.useIntegratedAskPass` 3957、`git.terminalAuthentication` 3941）。<https://github.com/microsoft/vscode/tree/3d82c900b387d9694f7bdc6ebda7218fb334b910/extensions/git/src>
- Git Credential Manager @ `bfddd8255306701382e1e232471073aff997d10b`（2026-12-16）：`src/Core/Constants.cs:138`、`src/Core/Settings.cs:505–535`、`src/Core/Authentication/BasicAuthentication.cs:36–53`、`AuthenticationBase.cs:85–115`、`OAuthAuthentication.cs:47、65`；`docs/environment.md`〈GCM_INTERACTIVE〉〈GCM_GUI_PROMPT〉。<https://github.com/git-ecosystem/git-credential-manager>
- OpenSSH：`man ssh`〈ENVIRONMENT〉`SSH_ASKPASS` / `SSH_ASKPASS_REQUIRE`（Ubuntu 24.04，OpenSSH 9.6p1）。
- git：`git help credential`（helper 的 `approve` / `erase`）、`git help pull`（`pull.rebase`、`pull.ff`）、`git help push`（`--porcelain`）。
- PoC 腳本（暫存目錄，收工時刪除）：`bat-like-git.mjs`、`http-server.mjs`、`test-http-file.mjs`、`ssh-server.py`、`test-ssh.mjs`、`electron-main.mjs`、`refuse.cjs`、`wsl-test.sh`、`wsl-sign-test.sh`。

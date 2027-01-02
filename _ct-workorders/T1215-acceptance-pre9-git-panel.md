---
schema_version: 1
schema_kind: workorder
id: T1215
title: "安裝版自動化驗收（A-71）：0.8.5-pre.9 Git 面板 fetch / pull / push、拒絕回答 askpass、逐段 stage、衝突標示——本機視窗＋WSL 遠端視窗（＋SSH 遠端，能架才做）；隔離實例"
type: verification
status: DONE
started_at: "2027-01-02T18:38:59+08:00"
updated_at: "2027-01-02T19:03:25+08:00"
completed_at: "2027-01-02T19:03:25+08:00"
session_ids:
  - "a9cbfc9a-477d-4294-9efc-c2f99f66156b"
repo: better-agent-terminal
project: PLAN-081
priority: P2
sizing: M
isolation: worktree
created_at: "2027-01-02T18:37:32+08:00"
depends_on: []
related:
  - "A-71：完成（D1181，安裝版 exe ProductVersion 0.8.5.0、`bat-terminal.mjs --version` = v0.8.5-pre.9、`resources/scripts/bat-git-askpass.sh` 存在）"
  - "被驗收：T1211（衝突標示）、T1212（fetch / pull / push＋拒絕回答 askpass，報告的自動化驗收做法可沿用）、T1213（逐段 stage / unstage）；未實測清單見三張工單回報區〈未實測項目〉"
  - "範本：T1208（`e2e/t1208-acceptance-wsl-git-write.spec.ts`：隔離 runtime、WSL 測試 bat-server、測試 repo）、T1200 / T1189（安裝版 spec 與 `e2e/fixtures/installed-version.ts`）"
affects_files:
  - e2e/t1215-acceptance-pre9-git-panel.spec.ts
  - _ct-workorders/T1215-acceptance-pre9-git-panel.md
renew_count: 0
worker_question_timeout: 30
interaction:
  mode_hint: yolo
  interactive: false
  intervention_type: context-dependent
memory_overrides:
  - "🔴 只新增一個 spec `e2e/t1215-acceptance-pre9-git-panel.spec.ts`（opt-in 環境變數，照 t1208 / t1200 的寫法），不改產品程式或其他測試檔。spec 問題就修 spec；發現產品問題 → 不修，回報區寫證據（步驟、預期、實際、截圖路徑寫 `<temp>`）、標 PARTIAL，由塔台開 BUG。"
  - "🔴 驗收的是**已安裝**的 `C:\\Program Files\\BetterAgentTerminal`（0.8.5-pre.9）：`BAT_E2E_EXECUTABLE` 指向安裝版 exe、`BAT_E2E_EXPECT_VERSION` = `0.8.5-pre.9`；隔離 runtime（`--runtime=e2e-t1215-<ts>`，自己的 userData）。🔴 不碰使用者正在用的 BAT（不關、不重開、不改 settings / 工作區 / Terminal Server）、不重裝。"
  - "🔴 測試環境全部自建、用完刪除：系統暫存目錄的本機裸 repo（`file://`，注意 T1212 發現 Git for Windows 要寫 `file://C:/…`）＋只聽 `127.0.0.1` 的暫存 SSH 伺服器（沿用 T1212 PoC：暫存主機金鑰、無密碼 / 有密碼兩把暫存金鑰）；自建 `HOME` / `GIT_CONFIG_GLOBAL`＋`GIT_CONFIG_NOSYSTEM=1`、假帳密。🔴 不碰使用者的 credential store、Windows 認證管理員、`~/.ssh`、ssh-agent、全域 git 設定；不連真實遠端；不在使用者桌面跳 GCM / pinentry 視窗。"
  - "🔴 A 段（本機視窗）：Git 面板 ① fetch / pull / push 成功；② push 被拒 → 提示先拉取＋「拉取」；③ pull 分歧 → 三選一（選 rebase）後成功；④ 沒有上游 → 「發佈分支」；⑤ 未知主機（ssh）→ 1 s 內失敗並顯示主機金鑰說明＋「在終端機開啟」（按下後新分頁有預填指令、🔴 沒有執行）；⑥ 有密碼的金鑰 → 1 s 內失敗並顯示金鑰說明；⑦ 逐段：兩個 hunk 的檔只暫存第一段、再取消暫存，`git show :<path>` 符合預期；CRLF 檔一次；⑧ 衝突檔獨立一組、標示「衝突」、「在 VS Code 開啟」可按（🔴 不真的開 VS Code：只驗證按鈕狀態，或攔截呼叫）；⑨ 截圖 Git 面板上方列、錯誤說明、逐段 diff 各一張（存 `<temp>`），回報區描述版面是否正常。"
  - "🔴 B 段（WSL 遠端視窗，Ubuntu-24.04 或 `BAT_E2E_T1215_DISTRO`）：照 T1208 用與安裝版**同版號**的 server bundle（GitHub Release `server-bundle-v0.8.5-pre.9` 或精靈 cache 的同版 bundle）解到 `/tmp/bat-e2e-t1215` 以測試專用 port / data dir 起 headless bat-server，🔴 不動使用者的 `~/.local/bat-server`、systemd unit、keep-alive 與既有 profile；測試 repo 在 `/tmp/bat-e2e-t1215-repo`。跑 A 段的 ①～⑦，另確認 ⑩ server bundle 內的 `bat-git-askpass.sh` 可執行（mode 755）且 ⑤ 的 stderr 分類是 `host-key`；⑪ 衝突時「在 VS Code 開啟」在遠端視窗停用並顯示原因。結束後停掉測試 server、刪掉兩個 `/tmp` 目錄。"
  - "🔴 C 段（SSH 遠端，選做）：能在 WSL 內以只聽 `127.0.0.1` 的暫存 sshd（暫存主機金鑰、暫存使用者金鑰）讓隔離實例建立 SSH profile 連到測試 bat-server 就跑 ① 與 ⑦；架不起來（需要 sudo、精靈流程無法自動化等）就略過並寫原因，🔴 不為此改系統設定或裝套件。Docker：本機沒有 Docker（塔台已查），寫「不適用」。"
  - "🔴 判定：A、B 全部 PASS → DONE；任一產品問題 → PARTIAL。跑兩次確認穩定。公開 repo（D176）：spec、回報不寫家目錄路徑、客戶名、key、權杖；路徑寫 `<temp>`。yolo：問題依 ct-exec § Questions For Tower 問塔台。Git：只 commit `affects_files`；不 push。"
---

# T1215 — 安裝版自動化驗收：0.8.5-pre.9 Git 面板

## 元資料
- **工單編號**：T1215
- **狀態**：DONE
- **建立時間**：2027-01-02 18:37 (UTC+8)
- **intervention_type**：context-dependent

## 目標

以已安裝的 0.8.5-pre.9 自動化驗收 T1211～T1213 的 Git 面板新功能，補上三張工單沒有實測的部分：實機視窗與版面、遠端視窗（WSL，能架的話 SSH）、askpass 腳本在安裝目錄與 server bundle 可執行。

## 範圍

見 memory_overrides。

## 驗收

- A 段（本機）、B 段（WSL）全部 PASS，跑兩次穩定
- C 段有做就 PASS，沒做寫原因；Docker 不適用
- 測試環境全部清掉，沒有碰使用者的 BAT、憑證與設定

## 預期產出

- `e2e/t1215-acceptance-pre9-git-panel.spec.ts`
- 回報區：每段每項的結果表（含毫秒）、截圖描述、未測項目與原因

---

## 回報區

> 以下由 sub-session 填寫，請勿在指揮塔 session 中編輯

### 完成狀態

- **狀態**：DONE（A 段 ①～⑨、B 段 ①～⑦＋⑩⑪ 全部 PASS，完整跑兩次結果相同；C 段依規則略過並寫原因；Docker 不適用）
- **完成時間**：2027-01-02T19:03:25+08:00
- **session_id**：a9cbfc9a-477d-4294-9efc-c2f99f66156b
- **執行模式**：`CT_MODE=yolo`、`CT_INTERACTIVE=0`、`CT_RUN_MODE` 未設定；沒有問塔台、沒有子代理、沒有 Workflow
- **提問**：無

### 落地檢查

- PASS。C-0：`repo: better-agent-terminal` = `basename $CT_HOME` = `better-agent-terminal`；C-1：工單在 `$CT_HOME/_ct-workorders/` 下；C-3：`affects_files` 的 spec 是新檔，上層 `e2e/` 存在（資訊性）；C-2：frontmatter 沒有 `branch`。
- `CT_HOME` 已設定，`CT_WORKTREE_BRANCH` = `ct/T1215`；`BAT_WORKSPACE_ID` = `8f9f46c0-94d8-40b7-88b4-731e5fd88bbf`（只記錄）。
- worktree 沒有 `node_modules`：在 worktree 內跑 `npm ci`（exit 0），收尾已刪除（`git status --porcelain --ignored` 為空）。

### SHA

- **branch**：`ct/T1215`
- **base_sha**：`c869c611f47157e1ccbcb4dbf3a28d811dcc1737`
- **validated_sha**：`8094bb58b693bbe8565af179d245536480d6c1fe`（兩次完整執行跑在提交前的工作目錄上；之後只做 `git add`＋commit，內容沒有再改）
- **head_sha**：`8094bb58b693bbe8565af179d245536480d6c1fe`

### 產出摘要

- 新增 `e2e/t1215-acceptance-pre9-git-panel.spec.ts`（opt-in：`BAT_E2E_T1215=1`；`BAT_E2E_EXECUTABLE` 指安裝版 exe、`BAT_E2E_EXPECT_VERSION=0.8.5-pre.9`；可選 `BAT_E2E_T1215_BUNDLE`、`BAT_E2E_T1215_DISTRO`）。兩個 test：A（本機視窗）、B（WSL 遠端視窗），案例流程共用（同一組步驟分別對 Windows 與 WSL 的「跑 git 的主機」執行）。
- 沒有改產品程式或其他測試檔。
- 測試環境（全部由 spec 建立、結束時刪除）：
  - 隔離實例 `--runtime=e2e-t1215-<a|b>-<ts>`；`HOME`／`GIT_CONFIG_GLOBAL` 指暫存目錄、`GIT_CONFIG_NOSYSTEM=1`、不繼承 `GIT_*`／`SSH_*`／`GCM_*`（沒有 credential helper、不會跳 GCM、不用 ssh-agent）。
  - repo：暫存目錄的裸 repo `origin.git`（`file://C:/…`，WSL 為 `file:///tmp/…`）、面板顯示的 repo、扮演「別人推送」的第二個 clone。
  - 暫存 SSH 伺服器：paramiko（`uv run --with paramiko`）、只聽 Windows `127.0.0.1`、暫存主機金鑰＋兩把暫存使用者金鑰（一把有 passphrase）；不執行任何指令，只讓 ssh 走到主機金鑰確認（⑤）與公鑰詢問（⑥）。repo 自己的 `core.sshCommand` 指向暫存檔（`-F <空檔>`、`UserKnownHostsFile`、`IdentityAgent=none`、`-i <暫存金鑰>`）。WSL 經 mirrored 網路連同一台伺服器。
  - 「在 VS Code 開啟」：隔離實例主行程的 `shell:open-in-editor` 換成只記錄參數的假 handler，VS Code 沒有被啟動。
  - B：GitHub Release `server-bundle-v0.8.5-pre.9`（sha256 與 sidecar 一致）解到 `/tmp/bat-e2e-t1215`，以測試專用 port／data dir、`env -i`、標記 env 起 headless bat-server；repo 在 `/tmp/bat-e2e-t1215-repo`；profile `wslKeepAlive: false`。

### 驗證結果（每段每項）

毫秒：「視窗」= 視窗內從按下按鈕到結果出現（`performance.now()`）；「主機」= 跑 git 的主機自己的 `[git-remote] <op> <ms>ms <result>` 日誌。兩次完整執行（run 1 / run 2）。

**A 段（本機視窗，Git for Windows 2.56.1）**

| 項目 | 結果 | run 1 視窗／主機 | run 2 視窗／主機 | 證據 |
|---|---|---|---|---|
| ① fetch / pull / push 成功 | PASS | 443/441、456/454、474/472 ms | 442/440、458/456、468/466 ms | fetch 後上方列 `↓1`、`origin/main` = 別人推的提交；pull 後 HEAD 相同；push 後 origin main = 本地提交；顯示「已擷取／已拉取／已推送。」 |
| ② push 被拒 | PASS | 813/808 ms | 363/361 ms | `GIT_ERROR/push-rejected`，說明「推送被拒：…請先拉取再推送。」，失敗列只有一個「拉取」按鈕；origin 沒變 |
| ③ pull 分歧 → 三選一 → rebase | PASS | 分歧 606/603、rebase 518/511 ms | 458/456、493/491 ms | 按失敗列的「拉取」→ `divergent` 說明＋三選一（預設 merge、「記住」未勾）；選 rebase 後成功：HEAD~1 = 遠端提交、沒有 merge commit、repo 沒有寫 `pull.rebase`；再推送成功 |
| ④ 沒有上游 → 「發佈分支」 | PASS | 475/473 ms | 437/435 ms | 新分支上方列「· 沒有上游」、第三個按鈕「發佈分支」、拉取停用；按下後上游 `origin/t1215-feature`、按鈕變回「推送」 |
| ⑤ 未知主機（ssh） | PASS | 377/376 ms | 387/384 ms | `host-key` 說明＋處理方法＋`git fetch`＋「在終端機開啟」；git 原文有 `bat-askpass: refused host-key`；SSH 伺服器有收到連線。按「在終端機開啟」→ 新分頁提示列上是 `git fetch`，4 s 後畫面沒有 ssh 提問、伺服器沒有新連線、暫存 known_hosts 仍 0 bytes（有預填、沒有執行） |
| ⑥ 有密碼的金鑰 | PASS | 384/382 ms | 384/382 ms | `ssh-key` 說明＋「ssh-add」；git 原文有 `bat-askpass: refused passphrase`；伺服器記到該金鑰的公鑰詢問（所以 ssh 確實要 passphrase） |
| ⑦ 逐段 stage / unstage | PASS | stage 第一段 505 ms | 508 ms | LF 檔 2 個 hunk，只暫存第一段 → `git show :hunk.txt` = 只改第 2 行的基底；檔案同時在「已暫存」「變更」；「已暫存」側 1 個 hunk 按「取消暫存此段」→ index 回到基底，工作檔兩處修改都在。CRLF 檔（`core.autocrlf=false`）暫存第一段 → index 逐位元組 = 只改第 2 列、20 個 CRLF、沒有單獨 LF；diff 行沒有顯示 CR |
| ⑧ 衝突標示 | PASS | — | — | `UU conflict.txt` 只出現在「合併衝突」組，狀態 `!`＋「衝突」標籤，已暫存／變更都是 0；上方列「合併進行中」＋「中止合併」；「在 VS Code 開啟」可按，按下後記到一次呼叫（資料夾 = repo、editor `code`），沒有錯誤列 |
| ⑨ 截圖 | PASS | — | — | 見〈截圖描述〉 |
| 日誌 | PASS | — | — | 隔離實例 30 行 `[git-remote]`，只有操作、毫秒、結果，沒有路徑、URL、金鑰 |

**B 段（WSL Ubuntu-24.04 遠端視窗，git 2.43、OpenSSH 9.6，server bundle v0.8.5-pre.9）**

| 項目 | 結果 | run 1 視窗／主機 | run 2 視窗／主機 | 證據 |
|---|---|---|---|---|
| ① fetch / pull / push | PASS | 38/36、36/35、41/39 ms | 40/38、38/37、37/36 ms | 同 A |
| ② push 被拒 | PASS | 33/31 ms | 32/29 ms | 同 A |
| ③ 分歧 → rebase | PASS | 42/40、40/39 ms | 38/36、39/38 ms | 同 A（`pull.rebase` 沒寫入） |
| ④ 發佈分支 | PASS | 36/35 ms | 38/37 ms | 同 A |
| ⑤ 未知主機 | PASS | 45/44 ms | 41/40 ms | 同 A；「在終端機開啟」在遠端主機開分頁，bash 提示列上是 `git fetch`、沒有執行 |
| ⑥ 有密碼的金鑰 | PASS | 39/38 ms | 43/42 ms | 同 A |
| ⑦ 逐段 | PASS | 138 ms | 161 ms | 同 A（LF＋CRLF） |
| ⑩ askpass 可執行＋分類 | PASS | — | — | bundle 內 `scripts/bat-git-askpass.sh` mode `755`；⑤ 的 stderr 分類 `host-key` |
| ⑪ 遠端停用「在 VS Code 開啟」 | PASS | — | — | 按鈕 disabled，下方顯示「遠端視窗無法使用：資料夾在遠端主機上，請自行以 VS Code Remote 開啟。」（title 相同）；強制點擊後假 handler 0 次呼叫 |
| 日誌 | PASS | — | — | 測試 server 24 行 `[git-remote]`，沒有路徑或 URL |

**C 段（SSH 遠端，選做）**：略過。原因：① distro 沒有 `sshd`（openssh-server 未安裝，裝要 sudo／apt，工單禁止）；② SSH profile 的 tunnel 用系統 `ssh` 並固定 `StrictHostKeyChecking=accept-new`（`electron/remote/ssh-args.ts:113`），會把主機金鑰寫進使用者 `~/.ssh/known_hosts`，違反「不碰 `~/.ssh`」。**Docker**：不適用（本機沒有 Docker）。

**環境沒有被碰（兩次都檢查）**：使用者的 BAT 6 個程序前後都在（沒關、沒重開）；沒有殘留 `e2e-t1215` 程序、`<appData>` 下的 runtime 目錄、`<temp>/bat-t1215-[ab]-*` 工作目錄；Windows `~/.ssh` 與 `~/.gitconfig`（名稱＋大小＋mtime 雜湊）不變；WSL 的 home、`~/.ssh`、`~/.gitconfig`、`~/.local/bat-server`、systemd unit、`bat-server.service`（同一 MainPID、active）、標記程序數、`/tmp/bat-e2e-t1215*`（0 個）都與執行前相同，測試 port 已關閉。

### 截圖描述（存 `<temp>/bat-t1215-shots/0.8.5-pre.9-<時間>/`）

- **Git 面板上方列**（`a9-remote-bar.png`、`b9-remote-bar.png`）：單列，左側 `main → origin/main ↑0 ↓0`（等寬字），右側「擷取／拉取／推送」三個按鈕靠右對齊，位於「提交紀錄／檔案／差異」三欄之上；合併進行中時多一列紅色左框的「合併進行中：…」＋右側「中止合併」，拉取／推送變灰。版面正常，沒有重疊或截斷。
- **錯誤說明**（`a9-error-host-key.png`、`b9-error-host-key.png`、`a6`/`b6-error-passphrase.png`）：紅字說明一行、灰字處理方法一行、「在終端機開啟」按鈕＋等寬字 `git fetch`、其下是 git 原文（等寬、灰）。分歧時三選一的框在說明上方（`a3-pull-choice.png`），單選鈕與「記住」勾選框、「拉取／取消」排列整齊。版面正常。
- **逐段 diff**（`a9-hunk-diff.png`、`b9-hunk-diff.png`）：上方「差異／檔案」切換、灰字標題「未暫存的變更（工作目錄對 index）」、diff 標頭四行，每個 `@@` 標頭右側一個「暫存此段」按鈕，刪除行紅底、新增行綠底。版面正常。
- **衝突**（`a8-conflict.png`、`b11-conflict-remote.png`）：檔案欄最上方紅框提示「合併或 rebase 進行中：1 個檔案有衝突。先在編輯器解決衝突，再勾選 stage。」＋「在 VS Code 開啟」；遠端視窗該按鈕灰、下方多一行停用原因；「合併衝突」組紅字標題、列上紅色 `!`＋紅框「衝突」標籤。版面正常。

### 觀察（不是驗收項目失敗，請塔台判斷要不要開單）

- WSL 遠端視窗 ⑤ 的 git 原文第一行多了 `/bin/bash: warning: setlocale: LC_ALL: cannot change locale (en_US.UTF-8)`。來源（已查證）：移植自 VS Code 的 `electron/git/vscode-git/git.ts:568-569` 給 git 子程序固定 `LC_ALL`／`LANG=en_US.UTF-8`，而 bat-server 在 Linux 安裝了 child_process fd guard（`scripts/bat-server.mjs:106` → `electron/child-process-fd-guard.ts`，T0807），每個子程序先經 `/bin/bash` 包裝再 exec；這台 distro 只有 `C`／`C.utf8`／`POSIX`，bash 因此印出警告。askpass 腳本是 `#!/bin/sh`（dash），git 的 shell 也是 dash，兩者都不會印（WSL 內實測：`env -i LC_ALL=en_US.UTF-8 /bin/sh -c true` 無輸出、`/bin/bash -c true` 有這行）。分類（`host-key`）、說明、耗時都正確，只是原文多一行雜訊；推論：沒有 `en_US.UTF-8` 的 Linux 主機上，所有 git 失敗的原文都會多這一行。Windows 本機沒有這行。

### 未實測項目與原因

- C 段 SSH 遠端實機：見上（沒有 sshd、SSH tunnel 會寫使用者 known_hosts）。
- Docker 遠端：本機沒有 Docker。
- Windows 內建 OpenSSH（`C:\Windows\System32\OpenSSH\ssh.exe`）：本單 ⑤⑥ 用 Git for Windows 內附的 ssh（Git for Windows 預設使用的那支）；內建 OpenSSH 無法執行 `.sh` askpass 的情況 T1212 已以單元／PoC 驗證，本單沒有在實機面板重跑。
- http(s) 帳密（`auth-required`／`auth-failed`）：工單 A 段沒有列，沒有跑（T1212 PoC 有）。
- 真的開 VS Code：依工單只驗證按鈕狀態與呼叫參數。

### 遭遇問題

- B 段第一次執行時 ⑤⑥ 被略過：spec 的 WSL 連線探測把 port 放在內層 `bash -c` 拿不到的 `$1`，探測永遠失敗。修正為以 `$0` 傳入後重跑，⑤⑥ 通過；非產品問題。
- 〈塔台補充〉檢查的節點 1（驗證前）沒有在第一次執行前跑，在產品 commit 前（節點 2）與填報告前（節點 3）各跑一次，都沒有 `## 塔台補充（…）` 段落，不影響結果。

### 互動紀錄

- [18:38] 開工；全程沒有使用者互動、沒有塔台提問。

### Commit

- 產品：`8094bb58`（worktree `ct/T1215`，只有 `e2e/t1215-acceptance-pre9-git-panel.spec.ts`，未 push）
- 工單：本次收尾 commit（主 checkout，`--only` 本檔）

### 後續建議

- 可選：去掉 Linux 主機 git 原文多出的 setlocale 警告（見〈觀察〉），例如 Linux 上改用一定存在的 `C.UTF-8`，或讓 fd guard 的 bash 包裝不印這個警告；要動哪一處由塔台決定（兩處都是既有行為的共用程式）。
- 若要補 C 段：需要一台已有 sshd、且能讓 SSH profile 使用暫存 known_hosts 的測試主機（例如 CI runner），不在使用者機器上做。

---
schema_version: 1
schema_kind: workorder
id: T1209
title: "研究（PLAN-081）：Git 面板 fetch / pull / push 與認證——只靠 credential helper / SSH agent 夠不夠、要不要在 BAT 內輸入密碼（askpass），含資安評估與遠端（WSL / SSH / Docker）行為（唯讀）"
type: research
status: DONE
repo: better-agent-terminal
project: PLAN-081
priority: P2
sizing: M
created_at: "2027-01-02T16:32:35+08:00"
started_at: "2027-01-02T16:34:21+08:00"
updated_at: "2027-01-02T16:53:09+08:00"
completed_at: "2027-01-02T16:53:09+08:00"
session_ids:
  - "5b7aba12-3e48-4d6c-876f-187297ab9ffc"
deliverables:
  - path: "_ct-workorders/research/T1209-git-remote-ops-auth.md"
    summary: "Git 面板 fetch / pull / push 與認證研究：各環境實測、VS Code askpass 移植與資安評估、GPG 選項、分階段推薦"
depends_on: []
related:
  - "U-308：A（D1167）"
  - "T1202（PoC：`electron/git/vscode-git/`、`bat-git-service.ts`，`GIT_TERMINAL_PROMPT=0`、沒有 askpass）、T1208（WSL 遠端驗收）；T1199 報告 `_ct-workorders/research/T1199-vscode-git-extension-reuse.md` §5（fetch / pull / push 列）、§7 下一步 1；`docs/agent-guide/git-write-operations.md`"
  - "VS Code `extensions/git` 的 askpass 設計（`askpass.ts`、`askpass-main.ts`、`ipc/`、`GIT_ASKPASS` / `SSH_ASKPASS` / `VSCODE_GIT_ASKPASS_*`；@ `3d82c900`）"
  - "BAT 相關規則：CLAUDE.md「Child Process Spawning」「Remote 資安（PLAN-018 T0182）」「遠端 Tower 通知（PLAN-036 K）」（權杖、`HELPER_CHANNEL_ROLES`）「API 額度模式（PLAN-078）」（秘密只在主行程記憶體、日誌與 IPC 不含秘密的寫法可參考）「PTY env 唯一組裝點」"
affects_files:
  - _ct-workorders/T1209-research-git-remote-ops-auth.md
  - _ct-workorders/research/T1209-git-remote-ops-auth.md
renew_count: 0
worker_question_timeout: 30
interaction:
  mode_hint: yolo
  interactive: false
  intervention_type: context-dependent
memory_overrides:
  - "🔴 唯讀研究：repo 只能寫本工單檔與報告 `_ct-workorders/research/T1209-git-remote-ops-auth.md`（給人看），commit 只列這兩個路徑（`git commit --only …`）。不改產品程式、不加相依、不開 BUG / PLAN、不改 `_ct-workorders/_*`。可在系統暫存目錄寫 PoC（例：本機裸 repo＋`file://` 或本機 sshd 的 fetch / push 試驗），不進 repo，用完刪除。不切分支、不 push 任何東西到真的遠端。"
  - "🔴 不碰使用者的憑證：不讀、不寫、不列出使用者的 git credential store、Windows 認證管理員、`~/.ssh`、`~/.gitconfig` 的 credential 設定、ssh-agent 內的金鑰；要看行為就用暫存目錄內自建的 `HOME` / `GIT_CONFIG_GLOBAL` / 假帳密。不連 GitHub 等真實遠端做認證測試。不干擾使用者正在用的 BAT。"
  - "🔴 至少回答：① 現在（`GIT_TERMINAL_PROMPT=0`、無 askpass）在本機 Windows（Git for Windows＋GCM）、WSL、SSH 遠端、Docker 遠端各自 fetch / pull / push 會怎樣（成功 / 卡住 / 立即失敗與錯誤訊息），哪些情境只靠既有 credential helper / SSH agent 就能用；② 若要在 BAT 內輸入密碼 / passphrase：VS Code 的 askpass 流程、移植到 BAT 要改哪些地方（主行程、headless、WSS 把提示送到 client 視窗）、秘密經過哪些行程與通道、怎麼做到不落地 / 不進日誌 / helper 拿不到；③ GPG 簽章要密碼（目前 60 s 逾時）的處理選項；④ pull 的合併 / rebase 策略、push 被拒（non-fast-forward）、upstream 未設定、長時間操作的進度與取消；⑤ 推薦方案與分階段（例：先只做「不需輸入」的 fetch / pull / push＋清楚的錯誤提示，再決定 askpass），每階段工作量估計與資安風險。"
  - "🔴 事實與推論分開；引用附檔案路徑 / 行號或連結＋版本。報告結論摘要放最前面。收工時把報告列進 frontmatter `deliverables`。"
  - "🔴 公開 repo（D176）：回報不寫家目錄路徑、真名、帳號、權杖、任何密碼片段。yolo：不得問使用者；問題依 ct-exec § Questions For Tower 問塔台。不送 API 請求。"
---

# T1209 — 研究：Git 面板 fetch / pull / push 與認證

## 研究目標

PLAN-081 PoC（T1202）讓 Git 面板能 stage / commit，但 fetch / pull / push 與需要輸入密碼的情境都還沒做。要決定：只靠使用者既有的 credential helper / SSH agent 是否足夠，還是要在 BAT 內提供輸入密碼（askpass），以及這件事的資安代價；並給出可分階段實作的推薦方案。

## 研究指引

見 memory_overrides 第 3、4 點。推薦要明確，並寫出「不做 askpass」時使用者會看到什麼、怎麼自己處理。

---

## 回報區

> 以下由 sub-session 填寫，請勿在指揮塔 session 中編輯

### 完成狀態

- **狀態**：DONE（研究型；memory_overrides 第 3 點 ①～⑤ 都有回答，報告結論摘要在最前面）
- **報告（給人看）**：`_ct-workorders/research/T1209-git-remote-ops-auth.md`
- **落點檢查**：PASS。C-0：`repo` = `better-agent-terminal`，`basename(REPO_ROOT)` = `better-agent-terminal`。C-1 PASS。C-3：`affects_files` 兩個路徑的上層都存在 → present。C-2：工單沒有 `branch` 欄位（目前 `main`）。`BAT_WORKSPACE_ID` = `8f9f46c0-94d8-40b7-88b4-731e5fd88bbf`（只記錄）。`CT_MODE=yolo`、`CT_INTERACTIVE=0`、`CT_RUN_MODE` 未設、`CT_HOME` 未設（非 worktree）
- **唯讀**：沒有改產品程式、沒有加相依、沒有開 BUG / PLAN、沒有改 `_ct-workorders/_*`；commit 只含本工單與報告兩個路徑
- **PoC**：
  - 全部在系統暫存目錄（Windows `%TEMP%\ct-T1209`、WSL `/tmp/ct-T1209-*`），收工前已刪除；暫存的 ssh-agent、gpg-agent、測試伺服器都已結束（程序清單已核對）
  - 用自建 `HOME` / `GIT_CONFIG_GLOBAL`＋`GIT_CONFIG_NOSYSTEM=1`、假帳密、暫存金鑰，伺服器只聽 `127.0.0.1`；沒有讀寫使用者的 credential store、Windows 認證管理員、`~/.ssh`、ssh-agent 金鑰；沒有連真實遠端做認證；沒有 push 任何東西到真的遠端
  - 外部下載：VS Code 與 GCM 原始碼以 sparse clone 取到暫存目錄（不執行其中的 script）；paramiko 5.1.0 以 `uv run --with paramiko` 進 uv 快取（只給暫存的 SSH 測試伺服器用，不進 repo）
- **提問**：沒有（沒有需要塔台裁示的範圍內選擇）
- **session_id**：5b7aba12-3e48-4d6c-876f-187297ab9ffc

### 互動紀錄

- [16:34] 開工（yolo、無提問）。依 memory_overrides 第 2 點，使用者的 WSL bat-server 程序只讀 env **名稱**與 `SSH_AUTH_SOCK` 的種類（socket 檔名），沒有讀 agent 內容
- （研究期間，未記時間）為了不在使用者桌面跳視窗，Windows 的 GCM GUI 與 `pinentry-w32` 沒有實機觸發，改以原始碼 / 檔案存在與否查證，並在報告標為【推論】

### 調查結論

詳見報告 §1（結論摘要）、§3（各環境實測表）。重點：

1. **① 現在的行為**：
   - Windows（Electron 主行程、沒有 console）、WSL（`setsid`＋`env -i`，沒有 tty）實測：https 沒有 helper → 0.17 s / 0.01 s 立即失敗（`terminal prompts disabled`）。
   - ssh 用 Git for Windows 內附 ssh 或 Linux OpenSSH 時，未知主機 / 有密碼金鑰都在 1 s 內失敗。
   - **唯一會卡住的是 Windows 內建 OpenSSH（`core.sshCommand` 指向它時）**：未知主機、有密碼又不在 agent 的金鑰 → 卡到 timeout（15 s 上限，兩種都卡）。
   - GCM 原始碼（@ `bfddd825`）：`GIT_TERMINAL_PROMPT` 只關終端提示，Windows 桌面上 GCM 仍會跳 GUI 登入。
   - 只靠既有 helper / agent 就能用的情境：Windows＋GCM 的 https、金鑰在 agent 的 ssh、WSL 借用 Windows GCM（interop 從 systemd user 服務可用，實測）、store / cache / libsecret / osxkeychain。
   - WSL 的 bat-server env 有 `SSH_AUTH_SOCK`（gpg-agent ssh socket），沒有 `DISPLAY` / `SSH_ASKPASS`。Docker（root 容器）、SSH 遠端（BAT 不轉送 agent）預設沒有 agent / helper → 立即失敗。
2. **「拒絕回答」askpass**（`GIT_ASKPASS`＋`SSH_ASKPASS`＋`SSH_ASKPASS_REQUIRE=force`，不回答、只在 stderr 印 `bat-askpass: refused <種類>`）：四種 ssh／平台組合都在 0.12～0.14 s 內失敗，stderr 分得出 username / password / passphrase / host-key。VS Code 在 IPC 不可用時也這樣做（`askpass-empty.sh`）。
3. **② VS Code askpass 流程**（@ `3d82c900`）：`GIT_ASKPASS` / `SSH_ASKPASS` 腳本 → `ELECTRON_RUN_AS_NODE` 的 `askpass-main` → HTTP over named pipe / unix socket → `showInputBox`。BAT 不該照抄的地方：
   - 回答先寫進 `mktemp` 暫存檔再 `cat`（短暫落地）；
   - IPC 沒有權杖；
   - 注入整合終端；
   - 主機金鑰確認走 GUI（Windows OpenSSH 經 `.cmd` 只收到提示第一行，沒有 fingerprint，實測）。

   移植要改的位置、秘密經過的行程 / 通道、不落地 / 不進日誌 / helper 拿不到的做法與殘餘風險：報告 §4.2～§4.5。
4. **③ GPG**：
   - WSL 的 OpenPGP（pinentry-curses、無 tty）1.08 s 失敗；SSH 格式簽章 7 ms 失敗。60 s 逾時只在 GUI pinentry 沒人回應時發生（Windows 有 `pinentry-w32.exe`，推論）。
   - 選項 A～E 見報告 §6.2；推薦 A（拒絕回答 askpass＋辨識簽章失敗給說明）＋B（`commit.gpgsign=true` 時拉長 commit timeout）。
5. **④**：實測各情況的 exit code 與 stderr（push 被拒 `(fetch first)` / `(non-fast-forward)`、`--porcelain` 格式、沒有 upstream、detached HEAD、分歧未設策略 `fatal: Need to specify how to reconcile divergent branches.`、衝突在 stdout、dirty tree、repo 不存在），對照 VS Code 的判斷式（報告 §5.1）。pull 策略、進度（`--progress` 才有）、閒置 timeout＋總上限＋取消的建議在 §5.2。

### 建議方向

- **推薦**：先做第一階段「無輸入的 fetch / pull / push」：
  - 移植 VS Code `fetch` / `pull` / `push` 與錯誤判斷；
  - 「拒絕回答」askpass（只在使用者沒有自己的 `GIT_ASKPASS` / `core.askPass` / `SSH_ASKPASS` 時設，不設 `GCM_INTERACTIVE`）；
  - `--progress` 進度、閒置 timeout＋總上限＋取消；
  - pull 分歧時問這一次的策略、發佈分支、push `--porcelain`；
  - 報告 §7.2 的錯誤說明＋「在終端機開啟」（預填指令、不執行）；
  - commit 也套同一組 env，並做 GPG 選項 A、B。

  秘密完全不經 BAT，資安風險低。【估】1.5～2.5 人週。
- **第二階段**（BAT 內輸入密碼 / passphrase 的 askpass）**預設不做**，等使用者明確需要再開單並做資安審查。【估】1.5～3 人週。
  - 要做時：秘密只在記憶體、askpass 程序直接寫 stdout、broker 要 nonce 且只在操作期間開放、提示只送發起的視窗、channel 不進 `HELPER_CHANNEL_ROLES`、日誌只記種類與結果。
  - 🔴 主機金鑰確認一律不經 BAT。
- 「不做 askpass」時使用者看到什麼、怎麼自己處理：報告 §7.2 表。

### 建議下一步

1. 開第一階段實作工單（PLAN-081）：範圍如「建議方向」第一點。
   - 驗收：本機 Windows（Git for Windows ssh 與 Windows OpenSSH 兩種 `core.sshCommand`）＋ WSL ＋ SSH ＋ Docker 各跑一次 fetch / pull / push。用暫存 `127.0.0.1` 伺服器的自動化驗收即可（本單 PoC 的做法可沿用）。
   - 附帶：確認 Windows OpenSSH 的兩個卡住情境加上拒絕 askpass 後不再卡；`npm run typecheck` / `typecheck:electron` = 0、`test:unit` 綠。
2. 同一張工單改寫 `docs/agent-guide/git-write-operations.md`〈已知限制〉的「GPG 會等到 60 s」（報告 §8）。
3. 第二階段 askpass：不開單，記在 PLAN-081 的後續選項；有使用者提出「不想切到終端機輸入密碼」時再決定。

### Renew 歷程
無

### 遭遇問題

- Windows 內建 OpenSSH 拒絕讀取權限過寬的暫存私鑰（暫存目錄繼承了其他群組的 ACL）：改以 PowerShell `Set-Acl` 把暫存金鑰限制為目前使用者後重測。原始錯誤輸出含本機電腦名稱與群組 SID，報告沒有收錄
- 我寫的第一版拒絕腳本有語法錯誤。它在那次的 Electron 執行仍證明了「askpass 失敗 → ssh 快速失敗」，但標記行沒出來；修正後重跑，§3 表中的 S8a / S8b 是修正後的結果
- 沒有實測的項目（報告中標為【推論】）：
  - Windows GCM GUI 與 `pinentry-w32` 的實際視窗（避免在使用者桌面跳視窗）；
  - 使用者的 Windows ssh-agent 服務（不碰使用者 agent）；
  - 真的 SSH / Docker 遠端主機（改以 WSL 無 tty 環境與容器參數推論）；
  - macOS / Linux 桌面的 Electron。

### 回報時間

2027-01-02T16:53:09+08:00

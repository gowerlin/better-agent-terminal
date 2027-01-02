---
schema_version: 1
schema_kind: workorder
id: T1208
title: "安裝版自動化驗收（A-69 改自動）：WSL 遠端視窗 Git 面板 stage → unstage → commit（T1202）＋ BUG-291 信任提示偵測（T1205）；隔離實例、不動使用者的 WSL bat-server"
type: verification
status: DONE
started_at: "2027-01-02T16:17:54+08:00"
updated_at: "2027-01-02T16:29:23+08:00"
completed_at: "2027-01-02T16:29:23+08:00"
session_ids:
  - "512d08ff-b70a-489c-be13-719c17f2e388"
repo: better-agent-terminal
priority: P2
sizing: M
isolation: worktree
created_at: "2027-01-02T15:34:56+08:00"
depends_on:
  - T1207
related:
  - "A-69：略過、安排自動驗收（D1160）"
  - "派工版號（D1165）：`0.8.5-pre.8`：`BAT_E2E_EXPECT_VERSION=0.8.5-pre.8`，server bundle 用 `server-bundle-v0.8.5-pre.8`（GitHub Release，16:13 發佈）；使用者 A-70：完成，塔台已核對安裝版 helper / exe / `resources/package.json` 都是 0.8.5-pre.8；T1207 已進 main（`dea0d8d1`）"
  - "🔴 派工時機：T1207 合併進 main、`0.8.5-pre.8`（或之後的版本）發佈並由使用者安裝之後；塔台派工前確認安裝版 exe 與 `bat-terminal.mjs --version`，並把下方的版號改成實際版號"
  - "T1202（PLAN-081 PoC：`git:changes` / `git:stage` / `git:unstage` / `git:commit`，`electron/git/vscode-git/`、`WorkingChangesPanel.tsx`；本機隔離實測已 PASS，WSL 遠端只在 headless harness 驗過）；T1205（BUG-291：信任提示標記組；開發建置隔離實測已 PASS）"
  - "範本：遠端 `e2e/t0836-remote-upload-acceptance.spec.ts` / `e2e/t0763-remote-waiting-acceptance.spec.ts`（已安裝的 WSL bundle 以唯讀複製到 `/tmp/bat-e2e-<id>`、疊上要測的 headless JS、測試專用 server，不碰使用者的 `~/.local/bat-server`）、`e2e/t0550-wsl-acceptance.spec.ts`；安裝版寫法 `e2e/t1200-acceptance-pre7.spec.ts`、`e2e/fixtures/installed-version.ts`"
affects_files:
  - e2e/t1208-acceptance-wsl-git-write.spec.ts
  - _ct-workorders/T1208-acceptance-wsl-git-write-and-trust.md
renew_count: 0
worker_question_timeout: 30
interaction:
  mode_hint: yolo
  interactive: false
  intervention_type: context-dependent
memory_overrides:
  - "🔴 只新增一個 spec `e2e/t1208-acceptance-wsl-git-write.spec.ts`（opt-in 環境變數，照 t0836 / t1200 的寫法），不改產品程式或其他測試檔。spec 問題就修 spec；發現產品問題 → 不修，回報區寫證據、標 PARTIAL，由塔台開 BUG。"
  - "🔴 驗收的是**已安裝**的 `C:\\Program Files\\BetterAgentTerminal`（版號以派工時塔台寫入的為準）：`BAT_E2E_EXECUTABLE` 指向安裝版 exe、`BAT_E2E_EXPECT_VERSION` = 該版號；隔離 runtime（`--runtime=e2e-t1208-<ts>`，自己的 userData）。🔴 不碰使用者正在用的 BAT（不關、不重開、不改 settings / 工作區 / Terminal Server）、不重裝。"
  - "🔴 WSL：用 Ubuntu-24.04（或 `BAT_E2E_T1208_DISTRO`）。伺服器用與安裝版**同版號**的 server bundle（優先用 GitHub Release `server-bundle-v<版號>` 的 tarball，或安裝版精靈 cache 裡的同版 bundle），解到 `/tmp/bat-e2e-t1208` 以測試專用 port / data dir 起 headless bat-server；🔴 不動使用者的 `~/.local/bat-server`、systemd unit、WSL keep-alive 與既有 profile。測試 repo 在 WSL 的 `/tmp/bat-e2e-t1208-repo`（`git init`、設區域 user.name / email，不改全域 git 設定）。結束後停掉測試 server、刪掉 `/tmp/bat-e2e-t1208*`。"
  - "情境 A（T1202，WSL 遠端）：隔離實例以遠端 profile 連到測試 server、開 WSL 工作區（測試 repo），Git 面板「未提交的變更」：勾兩個檔 stage → 取消一個 → 輸入訊息 commit；在 WSL 以 `git` 確認 `git diff --cached`、`git log -1`、`git status` 與畫面一致；amend 一次（勾「修改上一次提交」）確認 `git log` 只多改寫一筆。另確認：路徑經遠端轉換後正確（只轉 cwd）、commit 訊息含中文與特殊字元原樣、隔離實例日誌 `[git-write]` 行不含路徑與訊息。"
  - "情境 B（T1205，BUG-291，本機）：同一個隔離安裝版實例宣告塔台，helper 派一張工單到**全新**的本機暫存資料夾（claude 從沒信任過）→ 日誌 `[agent-command] launch-suspect … pattern=\"claude folder trust\"`、縮圖 ⚠️（`blockedReason: 'trust'`）；🔴 不選 Yes、不讓 claude 進模型回合，記完就關；不動 `~/.claude.json`。"
  - "執行：無模型回合；先跑一次全部，失敗的情境查清原因再跑一次；commit 後再跑一次確認 `validated_sha` = `head_sha`。結果逐情境寫 PASS / FAIL / PARTIAL 與證據（日誌去識別、截圖留 temp 不 commit）。結束後確認沒有 `*t1208*` runtime 目錄、程序、本機暫存資料夾與 WSL `/tmp` 殘留，使用者的 BAT 程序數前後相同。worktree 沒有 `node_modules` 時以 junction 指到主 checkout，收尾移除。"
  - "🔴 公開 repo（D176）：spec、回報不寫家目錄路徑、客戶名、key、權杖；路徑寫 `<temp>`。yolo：問題依 ct-exec § Questions For Tower 問塔台。Git：只 commit `affects_files`；不 push。"
---

# T1208 — 安裝版自動化驗收：WSL 遠端 Git 寫入＋ BUG-291

## 元資料

- **工單編號**：T1208
- **類型**：verification
- **狀態**：DONE（2027-01-02 16:17 派工，版號 0.8.5-pre.8；16:17 開工，16:29 完成）
- **建立時間**：2027-01-02 15:34 (UTC+8)

## 背景

T1202 的 Git 面板寫入操作本機實測通過，WSL 遠端只在 headless harness 驗過（A-69）；使用者選擇略過手動實測、改安排自動驗收。順便以安裝版驗 BUG-291（T1205 只在開發建置實測），兩項都通過就 BUG-291 CLOSED、PLAN-081 PoC 驗收完成。

## 任務

1. 寫 `e2e/t1208-acceptance-wsl-git-write.spec.ts`（情境 A、B）。
2. 對安裝版執行（memory_overrides 第 2、3、6 點）。
3. 回報區逐情境寫結果與證據；確認沒有殘留。

## 驗收條件

- A PASS → T1202 的 WSL 遠端實測完成；B PASS → BUG-291 可 CLOSED。
- 沒有改產品程式；使用者的 BAT 與 WSL bat-server 沒被動到；沒有殘留。

---

## 回報區

> 以下由 sub-session 填寫，請勿在指揮塔 session 中編輯

### 完成狀態

- **狀態**：DONE。情境 A（T1202，WSL 遠端）PASS、情境 B（T1205 / BUG-291）PASS；沒有改產品程式；使用者的 BAT 與 WSL bat-server 沒被動到；沒有殘留。
- **落點檢查**：PASS。C-0 `repo: better-agent-terminal` = `basename $CT_HOME` `better-agent-terminal`；C-1 工單在 `$CT_HOME/_ct-workorders/` 下；C-3 `e2e/t1208-…spec.ts` 的上層 `e2e/` 存在（新檔）；C-2 沒有 `branch` 欄位。`CT_HOME` 已設定、`CT_WORKTREE_BRANCH` = `ct/T1208`。`BAT_WORKSPACE_ID` = `8f9f46c0-94d8-40b7-88b4-731e5fd88bbf`（只記錄）。`CT_MODE=yolo`、`CT_INTERACTIVE=0`、`CT_RUN_MODE` 未設定。
- **受測對象**：安裝版 `C:\Program Files\BetterAgentTerminal\BetterAgentTerminal.exe`，`app.getVersion()` = `0.8.5-pre.8`（`BAT_E2E_EXPECT_VERSION=0.8.5-pre.8`）；helper 用安裝版 `resources/scripts`（`bat-terminal.mjs v0.8.5-pre.8`）；WSL 測試 server 用 GitHub Release `server-bundle-v0.8.5-pre.8` 的 `bat-server-linux-x64-v0.8.5-pre.8.tar.gz`（sha256 與 `.sha256` sidecar 相符，bundle `package.json` 版號 0.8.5-pre.8）。
- **session_id**：512d08ff-b70a-489c-be13-719c17f2e388

### 結果摘要

| 情境 | 結果 | 一句話 |
|---|---|---|
| A1 stage → unstage → commit（WSL 遠端） | PASS | 勾兩檔 → `git diff --cached` 兩檔；取消一檔 → 一檔；commit 只含該檔，訊息（中文＋`' " \` $ \ \| & ; < > * ? ~`＋emoji＋空行，125 bytes）與 `git log -1 --format=%B` 逐位元相同；`git status` 與畫面一致 |
| A2 amend | PASS | 勾「修改上一次提交」：commit 數 2 → 2、HEAD 換掉、原 commit 不再是 HEAD 祖先、父 commit 仍是 base、訊息換新、檔案 a.txt＋b.txt |
| A3 路徑轉換（只轉 cwd） | PASS | `git:changes` 用視窗形式 `\\wsl.localhost\<distro>\…` 與伺服器形式結果相同；檔案路徑給視窗形式 → host 不轉換、回 `GIT_ERROR`、沒有東西被暫存 |
| A4 日誌 | PASS | 測試 server 16 行 `[git-write]`，全部只有 `<op> files=<n> <ms>ms <result>`；隔離實例本身 0 行（git 在 host 上跑）；兩邊日誌都沒有 commit 訊息、中文檔名、repo 路徑；權杖不在實例日誌 |
| A-env | PASS | WSL 使用者環境前後相同（home、`~/.local/bat-server`、systemd units、`bat-server` MainPID=311 active、tagged 程序 0、`/tmp/bat-e2e-t1208*` 0）；測試 port 已關 |
| B BUG-291 信任提示 | PASS | 宣告塔台 → helper 派 claude Worker 到全新資料夾 → `launch-suspect … pattern="claude folder trust"`、`[attention] … blocked reason=trust`、縮圖 ⚠️ `data-blocked-reason="trust"`；畫面是 2.1.354+ 新版字串（沒有 `Quick safety check`）；`--wait-started` 回 `unconfirmed`（exit 8）；沒有模型回合 |

- ⇒ 依驗收條件：A PASS → T1202 的 WSL 遠端實測完成；B PASS → BUG-291 可 CLOSED（由塔台處理，本工單不改 BUG 單）。
- 沒有發現產品問題。

### 驗證證據

執行三次（照 memory_overrides 第 6 點）：

| 次 | 範圍 | HEAD | 結果 |
|---|---|---|---|
| 1 | A＋B | spec 未 commit | A1～A3 PASS、**A4 FAIL**、A-env PASS、B PASS |
| 2 | 只 A（`-g "T1208 A"`） | spec 未 commit（修正後） | A1～A4、A-env 全 PASS |
| 3 | A＋B | `bea1556d`（commit 後） | A1～A4、A-env、B 全 PASS（`2 passed (44.5s)`） |

- **第 1 次 A4 FAIL 的原因（spec 問題，已修）**：spec 以 `cat server.log data/Logs/*.log` 讀日誌，`data/Logs` 不存在使 `cat` 非 0 結束，fixture `run()` 走例外路徑，沒拿到內容，所以算成 0 行。確認安裝版 bundle 的 `headless-entry.js` 裡 `logGitWrite ?? ((line) => logger.log(line))`、`logger.log` = `console.log`，會寫進 server 的 stdout（`server.log`）。改成在 WSL 內 `grep` 取 `[git-write]` 行並加記檔案清單與行數後，第 2、3 次都是 server.log 29 行中 16 行 `[git-write]`。第 1 次同時修兩處小問題：afterAll 把證據截圖目錄 `bat-t1208-shots` 誤算成殘留的工作目錄；情境 B 的新資料夾原本不在工作區下，helper 印出「cwd 不在工作區下」警告（不影響結果），改放在工作區資料夾內（仍是 claude 沒信任過的新資料夾）。
- **情境 A 關鍵證據（第 3 次）**：
  - 遠端視窗：wsl-linux profile（Ubuntu-24.04、`wslKeepAlive: false`），`remote.clientStatus().connected = true`；Git 分頁「未提交的變更」顯示 `a.txt`、`b.txt`、`sub/新 檔.txt`（沒有出現唯讀 fallback 說明）。
  - 勾 `a.txt`＋`sub/新 檔.txt` → 畫面已暫存 = WSL `git diff --cached --name-only` = `["a.txt","sub/新 檔.txt"]`；取消 `sub/新 檔.txt` → `["a.txt"]`。
  - commit：提示「已提交 <hash>」，7 碼 = HEAD 前綴；commit 數 2；commit 內檔案 `["a.txt"]`；訊息逐位元相同；`git status` = `?? b.txt`、`?? sub/新 檔.txt`，畫面相同；提交紀錄最上面是訊息第一行；訊息框清空。
  - amend（先勾 `b.txt`）：見結果摘要 A2；「修改上一次提交」勾選框在提交後清除。
  - `[git-write]` 行（節錄）：`changes files=3 6ms ok`、`stage files=1 6ms ok`、`unstage files=1 12ms ok`、`commit files=0 9ms ok`。
- **情境 B 關鍵證據（第 3 次）**：
  - `--set-role tower --terminal-id <shell> --mode yolo` → exit 0。
  - `--notify-id <shell> --workspace … --agent claude-cli --skill ct-exec --workorder T9208 --cwd <新資料夾> --wait-started 30000` → exit 8，最後一行 `  started: unconfirmed`，stderr `create: LAUNCH_UNCONFIRMED`。
  - 隔離實例日誌：`[agent-command] launch-suspect terminal=334a550b pattern="claude folder trust" after=265ms`；`[attention] terminal=334a550b… → blocked reason=trust pendingQuestions=0 windows=1`。
  - Worker 縮圖：`⚠️`、`data-blocked-reason="trust"`、tooltip「T9208 的 Worker，由 T1208 Tower 派出／等待使用者：claude 在問是否信任這個資料夾，到該分頁選擇（…起）」。
  - Worker 畫面（只記布林值）：`Files here can run code without asking` 有、`Yes, I trust this` 有、`Quick safety check` 沒有。`[agent-start] started` 0 次（claude 停在提示）。
  - 沒有模型回合：假 API 收到 `/v1/messages` 0 次，擋外連 proxy 對 `api.anthropic.com` 0 次。
  - 🔴 提示沒有作答；claude 用暫存 HOME（`HOME` / `USERPROFILE` 指到暫存資料夾，其 `.claude.json` 沒有信任紀錄、結束時仍 0 個信任資料夾），所以使用者的 `~/.claude.json` 完全沒被讀寫。內嵌 runtime 不印 `[claude-version]`，版本沒有另外取。
- **沒有跑的關卡**：本工單只新增一個 e2e spec，沒有改產品程式；`typecheck` / `test:unit` / `vite build` 不在工單驗收範圍，沒有跑。spec 以 playwright 實際載入與執行三次驗證。
- **證據檔**（留在 temp、不 commit）：`<temp>/bat-t1208-shots/0.8.5-pre.8-20270102-162808/`（第 3 次：`a0-working-changes.png`、`a1-staged-one.png`、`a2-committed.png`、`a3-amended.png`、`b1-worker-trust.png`、`t1208-results.json`）；第 1、2 次的目錄 `…-162533`、`…-162737` 也在同一層。⚠️ 截圖下方的終端縮圖顯示 WSL 使用者名稱與主機名，不要公開貼出。

### 隔離與殘留

- 隔離實例：`--runtime=e2e-t1208-a-<ts>` / `e2e-t1208-b-<ts>`，各有自己的 userData 與 RemoteServer port，不繼承 `BAT_*` / `CT_*`（B 另外不繼承 `ANTHROPIC_*` / `CLAUDE*` / `OPENAI_*` / `CODEX_*`）；helper 只連該實例，日誌寫到暫存資料夾。每次結束 Terminal Server 已結束、runtime userData 已刪。
- 使用者的 BAT：每次前後都是 6 個程序、6 個仍在（沒有關、重開、改設定）。
- WSL：測試 server 在 `/tmp/bat-e2e-t1208`（自己的 port / data dir，`env -i`、HOME 在 /tmp，程序帶 tag），repo 在 `/tmp/bat-e2e-t1208-repo`（只設區域 user.name / email / `core.quotepath`）；每次結束 server 已停、tagged 程序 0、兩個目錄已刪。收尾另查：`/tmp/bat-e2e-t1208*` 0、tagged 程序 0、使用者 `bat-server` MainPID=311 active（與開始前相同）。沒有動 `~/.local/bat-server`、systemd unit、keep-alive 與既有 profile。
- Windows 收尾檢查：`*e2e-t1208*` 程序 0、`<appData>` 下 `*t1208*` 目錄 0、`<temp>` 下工作目錄 0（只剩證據目錄 `bat-t1208-shots`）。下載的 bundle tarball（Worker scratchpad）已刪。
- worktree 的 `node_modules` junction（指向主 checkout）已移除，主 checkout 的 `node_modules` 仍在；`e2e-results/` 已刪；`git status --porcelain` 空。

### 修改的檔案

- `e2e/t1208-acceptance-wsl-git-write.spec.ts`（新增，opt-in `BAT_E2E_T1208=1`；bundle 來源依序 `BAT_E2E_T1208_BUNDLE` → 精靈 cache → `gh release download server-bundle-v<版號>`，都驗 sha256；distro 可用 `BAT_E2E_T1208_DISTRO` 指定）
- `_ct-workorders/T1208-acceptance-wsl-git-write-and-trust.md`（本工單）
- 連帶修改：無。沒有改產品程式或其他測試檔。spec 與回報不含家目錄路徑、客戶名、key、權杖（commit 前已掃描）。

### Commit

- 產品（spec）：`bea1556d` — `test(e2e): T1208 installed-build acceptance — WSL Git panel write ops (T1202) + BUG-291 trust prompt (T1205)`（在 `ct/T1208`）
- 工單：`b7ebff44`（IN_PROGRESS）與本次收尾 commit，都在 `$CT_HOME`。沒有 push。

### 隔離分支證據

- **branch**：`ct/T1208`
- **base_sha**：`4db4d9d4d023174c25349a83cc9f4fbfb3e0045b`
- **validated_sha**：`bea1556d40be0db1f2d8e86cb2837cf2256a891c`（第 3 次全部情境在此 HEAD 執行）
- **head_sha**：`bea1556d40be0db1f2d8e86cb2837cf2256a891c`
- `git -C "$CT_WORKTREE" status --porcelain`：空

### 互動紀錄

- [16:17] 開工。yolo，沒有需要問塔台的問題，沒有問使用者。本機精靈 cache 沒有 0.8.5-pre.8 的 bundle，從 GitHub Release 下載（sha256 OK）。
- [16:25] 第 1 次：A4 FAIL（spec 讀日誌的方式錯），其餘 PASS；查 bundle 確認 `[git-write]` 走 stdout，修 spec。
- [16:27] 第 2 次（只 A）全 PASS；commit spec `bea1556d`。
- [16:28] 第 3 次（HEAD）全 PASS；收尾清理。

### 遭遇問題

- 第 1 次 A4 是 spec 的問題（見〈驗證證據〉），不是產品問題。
- Git 面板把未追蹤檔標成 `U`（VS Code 的寫法，`statusColor` 以 `??` 的顏色顯示），不是缺陷，只記錄。
- `[git-write]` 行在遠端視窗時只出現在執行 git 的 host（測試 server 的 stdout），隔離實例自己的日誌沒有這類行；工單寫的「隔離實例日誌 `[git-write]` 行不含路徑與訊息」在兩邊都檢查了（實例 0 行、server 16 行，都合格）。

### 回報時間

2027-01-02T16:29:23+08:00

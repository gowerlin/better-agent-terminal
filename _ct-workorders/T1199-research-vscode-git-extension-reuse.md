---
schema_version: 1
schema_kind: workorder
id: T1199
title: "研究：能不能直接使用或移植 VS Code 內建 git 延伸模組（`microsoft/vscode` `extensions/git`）到 BAT：路線、授權、API 依賴、功能差距、工作量、維護成本與推薦（唯讀）"
type: research
status: DONE
repo: better-agent-terminal
project: PLAN-081
priority: P2
sizing: M
created_at: "2027-01-02T14:42:53+08:00"
started_at: "2027-01-02T14:44:41+08:00"
updated_at: "2027-01-02T14:54:44+08:00"
completed_at: "2027-01-02T14:54:44+08:00"
session_ids:
  - "ec2d12c7-64a4-4c7a-a4d4-872bb3267a56"
deliverables:
  - path: "_ct-workorders/research/T1199-vscode-git-extension-reuse.md"
    summary: "VS Code 內建 git 延伸模組用到 BAT 的五條路線比較、授權查證、API 依賴實測與推薦（維持現狀，要補寫入功能時選擇性移植 git.ts）"
depends_on: []
related:
  - "PLAN-081（本單的 PLAN）"
  - "PLAN-014（DROPPED）/ T0152 研究報告 `_ct-workorders/_report-bat-extensibility-evaluation.md`：否決「BAT 載入任意 VS Code 延伸模組」；T0153 Git GUI POC（ABANDONED，`src/components/git-poc/`）"
  - "BAT 現有 Git：`electron/handlers/git.ts`（`git:status` / `git:log` / `git:diff` / `git:diff-files` / `git:branch` / `git:get-github-url`）、`src/components/GitPanel.tsx`、`src/components/git-panel/`（提交圖）、`src/components/GitHubPanel.tsx`；`simple-git` 在 git-scaffold 使用（T0429）"
  - "CLAUDE.md「Child Process Spawning」「Remote 資安（PLAN-018 T0182）」「多 remote profile 同時連線（PLAN-039）」「Build Toolchain」「Packaging / Release 前置檢查」（安裝檔瘦身白名單）各節"
affects_files:
  - _ct-workorders/T1199-research-vscode-git-extension-reuse.md
  - _ct-workorders/research/T1199-vscode-git-extension-reuse.md
renew_count: 0
worker_question_timeout: 30
interaction:
  mode_hint: yolo
  interactive: false
  intervention_type: context-dependent
memory_overrides:
  - "🔴 唯讀：repo 只能寫本工單檔與 `_ct-workorders/research/T1199-vscode-git-extension-reuse.md`（目錄不存在就建立），commit 只列這兩個路徑（`git commit --only …`）。不改產品程式、不加相依、不跑 `npm install`、不開 BUG / PLAN 檔、不改任何 `_ct-workorders/_*` 檔與 PLAN-081。不切分支、不 push。"
  - "✅ 允許：讀公開網頁與 GitHub 原始碼（`microsoft/vscode`、相容層 / 網頁版 VS Code 類專案、授權檔）；要實際量 API 依賴時，可把 `microsoft/vscode` 以 sparse / shallow 方式 clone 到系統暫存目錄（`%TEMP%` 下新建一個空目錄），只讀、不執行其中的 build script 或 install script，用完刪掉。不在 BAT repo 內放任何外部程式碼。"
  - "🔴 不干擾使用者正在用的 BAT：不結束、不重啟 BAT / Terminal Server；不改 Settings；helper 只允許 `bat-terminal.mjs --version` 與 BAT MCP 唯讀 tool。"
  - "🔴 隱私（公開 repo，D176）：回報與報告不寫使用者家目錄（寫 `<使用者資料夾>`）、客戶 / 專案真名、權杖。"
  - "🔴 yolo：不得問使用者；判讀問題依 ct-exec § Questions For Tower 問塔台。不送 API 請求。"
---

# T1199 — 研究：VS Code git 延伸模組能不能用到 BAT

## 元資料
- **工單編號**：T1199
- **任務名稱**：研究：直接使用或移植 VS Code 內建 git 延伸模組到 BAT
- **狀態**：DONE
- **類型**：research
- **互動模式**：enabled（yolo、non-interactive：問題問塔台）
- **Renew 次數**：0
- **建立時間**：2027-01-02 14:42 (UTC+8)
- **開始時間**：2027-01-02 14:44 (UTC+8)
- **完成時間**：2027-01-02 14:54 (UTC+8)

## 研究目標

使用者問：「有沒有辦法直接使用或移植 vscode 的 git 延伸模組到 BAT」。要回答到可決策的程度：

1. **能不能「直接用」**：在 BAT（Electron 45、React renderer、主行程 Node 24）裡執行原本的 `extensions/git`，需要什麼？
2. **能不能「移植」**：搬哪些部分最划算？搬完還剩多少要自己寫？
3. 每條路線的**授權、工作量、維護成本、與 BAT 架構（本機＋遠端 headless bat-server）相不相容**，以及推薦哪一條。

## 已知資訊

- PLAN-014 / T0152（2026-04-17）否決的是「BAT 載入任意 VS Code 延伸模組」，理由之一是 Marketplace 使用條款。`extensions/git` 是 `microsoft/vscode` repo 內建的模組，原始碼 MIT、不經 Marketplace，**這個理由可能不適用，要查證**（repo 原始碼的授權 vs 發行版 VS Code 產品授權、模組內的第三方相依與 `ThirdPartyNotices`）。
- BAT 現有 Git 功能見 frontmatter `related`。主要是唯讀：狀態、log、diff、分支、提交圖。T0153 POC 與提交圖的效能結論在 PLAN-014 / T0153。
- BAT 的遠端視窗（WSL / SSH / Docker）經 WSS 呼叫 headless bat-server 上的 handler（`registerHandler`、`PROXIED_CHANNELS`），git 在 host 端執行；任何路線都要能在 headless server（不 import electron）跑，或說明只支援本機。
- 子程序規則：`execFile` / `spawn` 陣列參數、必設 timeout、不用 shell 字串（CLAUDE.md「Child Process Spawning」）。

## 調查範圍

- `microsoft/vscode` `extensions/git/`：`package.json`（contributes、activationEvents、相依）、`src/git.ts`（CLI 包裝與解析）、`src/repository.ts`、`src/model.ts`、`src/commands.ts`、askpass / credential 相關、`src/api/git.d.ts`（對外 API）、它依賴的其他內建模組（例 `git-base`）。
- 它使用的 `vscode` API：數量與種類（SCM、QuickDiff、TextDocumentContentProvider `git:` URI、FileSystemWatcher、workspace、window、commands、configuration、Timeline、l10n …），哪些是 workbench 才有的 UI（SCM 檢視、diff editor、merge editor 本身在 workbench，不在延伸模組裡）。
- 現成的相容層 / 網頁版 VS Code：例如 `@codingame/monaco-vscode-api`、Eclipse Theia 的 VS Code 延伸模組相容、openvscode-server / code-server、其他把內建延伸模組跑在非 VS Code 環境的案例。看它們能不能跑 `extensions/git`、體積、授權、對 Electron / 遠端的要求。
- BAT 端：`electron/handlers/git.ts`、`GitPanel.tsx`、`git-panel/`、安裝檔瘦身白名單（新增執行期相依的代價）。

## 研究指引

- 每條路線（PLAN-081 的 A～E，可以增刪）都要寫：怎麼做、要搬或要寫的量（檔案數 / 行數 / API 數量的實測或估計，寫明哪個是量的、哪個是估的）、授權結論、對安裝檔大小的影響、遠端支援、上游更新時怎麼跟、主要風險。
- 功能差距表：VS Code git 模組有、BAT 沒有的功能（stage / unstage、逐段 stage、commit / amend、分支建立切換、stash、fetch / pull / push 與認證、衝突處理、blame、timeline、自動 fetch …），標出哪些**只靠延伸模組就有**、哪些**要 workbench UI 才有**（移植時 UI 全要重做）。
- 上游變動：`extensions/git` 近 12 個月的 commit 數，估計跟版的維護量。
- 事實與推論分開寫；引用附連結或檔案路徑（帶 commit / tag）。
- 推薦要明確：選哪條、先做哪個最小 PoC、預估工作量；若結論是「不值得」，也寫清楚在什麼條件下值得重新評估。

## 預期產出

- 研究報告（給人看）：`_ct-workorders/research/T1199-vscode-git-extension-reuse.md`：結論摘要在最前面，接著路線比較表、授權查證、API 依賴量測、功能差距表、維護成本、推薦與 PoC 建議、參考連結。收工時列進 frontmatter `deliverables`。
- 本單回報區：完成狀態、調查結論摘要、建議方向（含推薦）、建議下一步。

## 驗收條件

- 報告回答了「能不能直接用」「能不能移植」兩件事，且每條路線都有授權、工作量、遠端支援、維護成本四項。
- 授權結論有原始授權檔的引用（連結＋版本）。
- API 依賴數字是實際量出來的（寫量法），不是只憑印象。
- repo 只有上述兩個檔案變動。

## 互動規則
- Worker 不問使用者（yolo、non-interactive）；判讀問題依 ct-exec § Questions For Tower 問塔台
- 互動紀錄寫入回報區

---

## 回報區

> 以下由 sub-session 填寫，請勿在指揮塔 session 中編輯

### 完成狀態
DONE

- **驗收條件**：
  - 「能不能直接用」「能不能移植」都有答案（報告 §1、§2）；路線 A～E 每條都有授權、工作量、遠端支援、維護成本欄 → PASS
  - 授權結論引用原始授權檔，附連結與 commit（`LICENSE.txt` @ `3d82c900`，最後變更 `60869c76` 2026-01-09；`extensions/git/package.json`、`git-base/cgmanifest.json`、`README.md` 同 commit）→ PASS
  - API 依賴數字為實測，量法寫在報告 §4（sparse clone＋Python 腳本掃 `import … from 'vscode'` 與命名空間成員）→ PASS
  - repo 只有本工單檔與 `_ct-workorders/research/T1199-vscode-git-extension-reuse.md` 變動（`git status --porcelain` 確認）→ PASS
- **落點檢查**：PASS。C-0：frontmatter `repo` = `better-agent-terminal`，`basename(REPO_ROOT)` = `better-agent-terminal` → PASS；C-1 PASS；C-3：`affects_files` 都在 `_ct-workorders/` 下 → 不適用；C-2：沒有 `branch` 欄位（目前 `main`）。`BAT_WORKSPACE_ID` = `8f9f46c0-94d8-40b7-88b4-731e5fd88bbf`（只記錄）。`CT_MODE` = `yolo`、`CT_INTERACTIVE` = `0`、`CT_RUN_MODE` 未設定、`CT_HOME` 未設定（非 worktree）。
- **session_id**：ec2d12c7-64a4-4c7a-a4d4-872bb3267a56
- **產出**：研究報告（給人看）`_ct-workorders/research/T1199-vscode-git-extension-reuse.md`
- **Commit**：工單開工 `ac403808`；本次收工 commit 見 git log（只含上述兩個路徑）。沒有產品程式變更、沒有 push。

### 互動紀錄
- [14:44] 開工；yolo、non-interactive，無需提問。全程沒有向塔台提問。
- [14:44–14:52] 在系統暫存目錄以 `--filter=blob:none --shallow-since=2026-01-01 --sparse` clone `microsoft/vscode`（只取 `extensions/git`、`git-base`、授權與 README），沒有執行任何 build / install script；量測 API 依賴、檔案分類、近 12 個月 commit 與行數變動；以 `npm view` 查相依授權與 codingame / code-server / Theia 套件；以 Open VSX 公開 API 查 `vscode.git` 版本與授權。沒有送任何 Anthropic API 請求；沒有動 BAT / Terminal Server / Settings。
- [14:52] 開始寫報告；寫完後刪除整個暫存目錄。

### 調查結論
（完整內容見報告；以下為摘要，【事實】= 實測，【推論】= 判斷，【估】= 估計）

1. **直接用：不划算。**【事實】`extensions/git` 只有 Node 進入點（無 `browser`）、`activationEvents` 含 `*`，用到 121 個 `vscode` 頂層符號、80 個命名空間成員、34 個 proposed API、30 個選單貢獻點、183 命令、105 設定、22 種 workbench 命令；變更清單、提交框、diff / merge 編輯器、Quick Pick、timeline、blame 裝飾都由 workbench 畫。現成相容層 `@codingame/monaco-vscode-git-default-extension` 停在 1.85.2 並已 deprecated（codingame 的 extension host 是 webworker，Node 模組要接 VS Code Server）。
2. **移植：只搬 CLI 包裝層划算。**【事實】`git.ts` 3,670 行只用 7 個 `vscode` 符號、沒有 UI 符號，`Repository` 有 111 個方法涵蓋 stage / commit / branch / stash / fetch / pull / push / rebase / blame；近 12 個月 33 次 commit、+442 / −102 行。全模組 25,484 行中 67%（17,087 行）綁 UI 符號，要重寫。
3. **授權：無阻礙。**【事實】Code - OSS 與 `extensions/git` 皆 MIT，相依 MIT / ISC。【推論】T0152 的 Marketplace 條款不適用於從 repo 複製原始碼。注意：保留 MIT 聲明、拿掉遙測（`aiKey`、`@vscode/extension-telemetry`）、不使用 Microsoft 產品授權的 VS Code / VS Code Server 執行檔；Theia 路線是 EPL-2.0 OR GPL-2.0（依 D299 前例不採用）。
4. **上游變動**：【事實】`extensions/git` 近 12 個月 228 個 commit、`src/` +11,315 / −2,929 行；`git-base` 16 個。
5. **BAT 端**：【事實】現有 `electron/handlers/git.ts` 459 行全為同步 `execFileSync`；BAT 沒有編輯器 / diff 函式庫；「在 VS Code 開啟」已存在（`Sidebar.tsx`）。

### 建議方向
- **推薦**：短期維持現狀（路線 E）；要在 BAT 面板補寫入型 git 功能時走 **路線 C**（選擇性移植 `git.ts` 的 CLI 包裝與解析，畫面用 React 自做），**不走 A（相容層）與 B（嵌入 code-server / openvscode-server）**。
- 理由：C 的核心幾乎不碰 VS Code API、MIT、跟版成本低（【估】每季 0.5～1 人天），可在 headless bat-server 跑，並能順便把同步 `execFileSync` 換成非同步；A 等於重做 workbench 或引入第二套 UI 框架（【估】A1 6～12 人月、A2 2～4 人月＋60 MB 以上相依＋每台 host 的 VS Code server）；B 會讓安裝檔多約 100～180 MB（`code-server` npm unpacked 178.8 MB 實測）並帶來常駐 server 與 UI 規則衝突。
- 工作量（【估】）：C 核心移植 1～2 人週；UI MVP 4～8 人週；逐段 stage＋diff 檢視 3～6 人週；askpass 1～2 人週。
- 重新評估 A / B 的條件：BAT 決定內嵌 Monaco / workbench 元件；相容層恢復支援 git 模組；使用者明確要完整 VS Code SCM 體驗並接受大幅安裝檔增量。

### 建議下一步
1. 交使用者決定 PLAN-081 要不要進入實作（或維持 E、PLAN 改 DROPPED / 延後）。
2. 若實作：開一張 PoC 工單（【估】1～2 人週）——移植 `git.ts` 的 `getStatus` / `add` / `reset` / `commit` 與 `GitStatusParser`（保留 MIT 聲明、註明來源 commit `3d82c900`）、搬對應的 `git.test.ts` 測試、新增 `git:stage` / `git:unstage` / `git:commit`（`registerHandler`、本機與 headless 共用、`path-aware-channels.ts`、execFile / spawn＋timeout）、`GitPanel.tsx` 加勾選與提交框；不做 askpass、逐段 stage、衝突。細節見報告 §7。
3. PoC 之後再分別決定 askpass（是否只靠 credential helper / SSH agent）與 diff 檢視元件（新增執行期相依需塔台決策）。

### Renew 歷程
無

### 遭遇問題
- 第一次算 `src/` 行數變動時，shallow clone 的邊界 commit 被當成整檔新增（`git.ts` 一度顯示 +3,771）；改為排除 `.git/shallow` 列出的邊界 commit 後重算，報告用的是修正後的數字。
- `git log --numstat` 需要逐一下載 blob，耗時數分鐘（改在背景執行）。
- 無其他阻礙。

### 方法論狀態回寫
不適用（本單沒有 `methodology`）。

### 回報時間
2027-01-02T14:54:02+08:00

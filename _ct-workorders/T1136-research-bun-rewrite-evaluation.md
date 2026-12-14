---
schema_version: 1
schema_kind: workorder
id: T1136
title: "研究：BAT 哪些功能模組適合改用 Bun（執行環境 / 單一執行檔 / 工具鏈）：優缺點、風險，含 repo 外小型 PoC 實測"
type: research
status: IN_PROGRESS
repo: better-agent-terminal
project: maintenance
priority: P1
sizing: L
created_at: "2026-12-14T15:56:25+08:00"
started_at: "2026-12-14T15:58:19+08:00"
updated_at: "2026-12-14T15:58:19+08:00"
depends_on: []
related:
  - "PLAN-076；D935～D937；PLAN-066（Rust 改寫評估，T0885 / T0886，D306～D308）"
affects_files:
  - _ct-workorders/T1136-research-bun-rewrite-evaluation.md
  - experiments/bun-eval/**
renew_count: 0
isolation: worktree
workdir: worktree ct/T1136
interaction:
  mode_hint: on
  interactive: true
  intervention_type: context-dependent
memory_overrides:
  - "🔴 worktree 隔離（比照 T0885 / D305）：所有實驗在 BAT 建立的 worktree（分支 `ct/T1136`）進行，依 ct-exec § Worktree Isolation。主 checkout 只能寫本工單檔（`git -C \"$CT_HOME\" commit --only _ct-workorders/<本檔>`）；主 checkout 的其他檔一律不改，不切分支、不 merge / rebase、不 push。"
  - "🔴 研究工單：不改產品程式（`src/`、`electron/`、`scripts/`、`native/`、`build/`、`package.json`、lock、設定檔等，worktree 內也不改）。可讀程式、跑唯讀指令；需要 `npm ci`、`npx vite build`、既有測試時都在 worktree 內跑（BAT 不幫 worktree 裝依賴）。"
  - "🔴 Bun：用官方發佈的免安裝執行檔，下載到 worktree 的 `experiments/bun-eval/.tools/`（列進該目錄的 `.gitignore`），以絕對路徑執行；不全域安裝、不改 PATH 或任何使用者層設定、不用 `npm i -g bun`。記下版本與下載來源；下載的 binary 與建置產物一律不 commit。"
  - "🔴 PoC 放在 worktree 的 `experiments/bun-eval/`（量測腳本、helper 試跑腳本、node-pty 探針），commit 到分支 `ct/T1136`；該目錄放自己的 `.gitignore` 擋 `node_modules/`、`.tools/`、`dist/`、編譯出的執行檔、`*.csv` 等。收單前 `git -C \"$CT_WORKTREE\" status --porcelain` 必須為空。分支是否合回主線由使用者另行決定，本單不合併。"
  - "🔴 不碰本機 BAT 安裝版與使用者正在用的 BAT：`C:\\Program Files\\BetterAgentTerminal` 只能列檔、讀大小與版本；不得啟動、結束、重裝它或它的 Terminal Server。helper 在 Bun 下連 RemoteServer 的試跑只能用 repo 建置＋隔離 userData 的 BAT（既有 e2e fixture `launchIsolated` 等）或測試自己起的 server，不得連使用者正在用的 BAT；不得讀、印、寫任何 `BAT_REMOTE_TOKEN` 值。"
  - "🔴 防毒誤判只觀察、不關掉防毒、不加排除清單、不上傳檔案到外部掃描服務；Windows Defender 有反應就記下現象。"
  - "🔴 互動：研究型工單可問使用者（`CT_INTERACTIVE=1`，每次最多 3 題，依 ct-exec 研究模式規則）。Git：主 checkout 只 commit 本工單檔；worktree 只 commit `experiments/bun-eval/` 下的檔（`git add <明確路徑>`，不用 `-A` / `.`）。禁止 `git stash`（含 `git stash list`）/ `git reset` / `git checkout -- <path>` / `git restore`（L138）。"
  - "公開 repo（D176）：回報區與報告頁不寫真名、客戶名、家目錄路徑（寫 `<使用者資料夾>`）。"
  - "外部資料（Bun 相容性、Node API 支援、N-API、Windows 支援、授權、防毒誤判案例）只引用官方或可查證來源並附連結與查閱日期；實測、外部資料、推論三者分開標示。"
---

# T1136 — 研究：BAT 哪些功能模組適合改用 Bun（PLAN-076）

## 元資料

- **工單編號**：T1136
- **任務名稱**：研究：BAT 哪些功能模組適合改用 Bun，優缺點與風險（含 repo 外 PoC）
- **狀態**：IN_PROGRESS
- **類型**：research
- **互動模式**：enabled（`on`，可問使用者，每次 ≤ 3 題）
- **intervention_type**：context-dependent
- **Renew 次數**：0
- **建立時間**：2026-12-14 15:56 (UTC+8)

## 研究目標

使用者想知道 BAT 的哪些功能模組適合改用 Bun（當執行環境、做成單一執行檔，或當開發工具鏈），有什麼優缺點與風險，並據此決定要不要做、做哪一部分。結論要能直接拿來做決定。使用者裁決（D936 / D937）：派研究單、唯讀盤點＋repo 外小型 PoC，PLAN-076 優先級 🔴 High；產出比照 PLAN-066（回報區＋長文報告頁）。

## 已知資訊

- 塔台初評（未實測）寫在 `_ct-workorders/PLAN-076-bun-rewrite-evaluation.md`〈塔台初評〉，標 ❓ 的是要你查證的事。初評只是起點，查證結果與它不同時照實寫。
- PLAN-066 / T0885 的結論（`_ct-workorders/T0885-research-rust-rewrite-evaluation.md` 回報區、PLAN-066）：記憶體大頭是 shell 與 Chromium，換語言動不到；PTY 持有的開銷已由 Node 端共用 conout Worker（T0886 / T0887）解決。本單不重做那些量測，引用即可。
- 架構與各功能的不變式在 `CLAUDE.md` 與 `docs/agent-guide/`（索引 `docs/agent-guide/README.md`）。和本題最相關的節：「Terminal Server 存活判定與 recovery」（共用 conout Worker）、「Windows PTY holder」、「Linux PTY 子程序只保留 fd 0–2」「Linux child_process 子程序只保留 stdio」、「遠端 Tower 通知」「BAT MCP shim」「blocked 狀態偵測」（helper 腳本）、「headless server 的登入 shell PATH」、「本機開發：npm 12 install scripts」、「Packaging / Release 前置檢查」「Server bundle baseline」、「Frontend unit tests」。
- helper 的呼叫方式 `"${BAT_HELPER_NODE:-node}" "$BAT_HELPER_DIR/bat-terminal.mjs" …` 是 CT 契約；`BAT_HELPER_NODE` 只在遠端由 bundle 注入（`electron/remote/headless-entry.ts:330`）。hook 命令的 `<node>` 怎麼決定見 `electron/bat-mcp-launch.ts`（約第 18 行的說明）。
- 本機 node `v26.15.0`（以實際查詢為準）；Electron 45 內建 Node 24.22.1。

## 調查範圍與要回答的問題

1. **Node 專屬依賴盤點**：逐模組（Electron 主行程、renderer、Terminal Server／PTY holder、Linux fd 防護、helper 四支腳本、headless bat-server／server bundle、建置與測試腳本）列出用到、而 Bun 可能不支援或行為不同的地方：`process.binding`、V8 旗標（`--max-semi-space-size`）、`ELECTRON_RUN_AS_NODE`、node-pty（含 T0887 替換的內部類別）、N-API addon（`win-stdio-inherit`、whisper）、`worker_threads`、`child_process` 細節、`node:tls` 自簽憑證指紋驗證、`fs.watch`、Agent SDK。每項附 `檔案:行` 與 Bun 官方相容性資料（附連結）。
2. **helper 腳本**（重點）：
   - 量測四支 helper 在 Node（本機 node 與 Electron 內建 node，`ELECTRON_RUN_AS_NODE=1`）與 Bun 下的冷啟動時間（Windows；Linux 用 WSL 補量，做不到就寫明）；`bat-hook.mjs` 的總時限是 1.8 s，現在實際用掉多少？Node 啟動時間是不是問題？
   - 在 Bun 下試跑：wss 連線＋自簽憑證指紋（TOFU）、權杖驗證、frame id 比對（BUG-114）、`connectWithRetry`、stdin 讀取、exit code 是否與 Node 完全一致（用 repo 既有的 helper 測試或你寫的對照腳本）。
   - `bun build --compile` 單一執行檔：大小、啟動時間、Windows Defender 反應；若改成執行檔，CT 契約要怎麼改、舊 CT 能否相容。
3. **node-pty 與 Terminal Server**：`@lydell/node-pty` 能否在 Bun 下載入、開 PTY、讀寫、resize、結束（Windows ConPTY；Linux 用 WSL）；Bun 自己的 PTY 能力（若有）現況與平台支援。結論只需判斷「可不可行、要改多少」，不必做出可用的 Terminal Server。
4. **headless bat-server**：改用 Bun 或單一執行檔對 server bundle（大小、SSH / Docker / WSL 安裝流程）的影響；阻礙清單（fd 防護、node-pty、Agent SDK、`bat-server.mjs` 的啟動流程）。只盤點與推論，不必實跑整個 server。
5. **工具鏈**：`bun install` / `bun run` / `bun test` 對本 repo 的影響：npm 12 `allowScripts` 政策、`package-lock.json` 與 electron-builder 收集 production 依賴（`scripts/__tests__/asar-runtime-deps.test.mjs`）、CI（`npm ci`）、vitest＋jsdom 設定。可在 worktree 試跑 `bun install` 與幾支腳本，但不得改 `package.json` / lock（試完還原為未修改）。
6. **發佈、授權與安全**：多出的執行檔的簽章（macOS 公證、Windows）、Bun 與其內含元件（JavaScriptCore 等）的授權與散布聲明（比照 D299 elkjs 的處理）、防毒誤判的已知案例。
7. **推薦**：各模組一列的總表（現況、改用 Bun 的收益、成本、風險、建議），以「維持現狀」為基準；若結論是「不值得」或「只有某一項值得」，直接寫明。列出需要使用者裁決的事項。

## PoC 規格

- 位置：worktree 的 `experiments/bun-eval/`，commit 到分支 `ct/T1136`（`.gitignore` 擋產物，不合回主線）。平台：本機 Windows；Linux 用 WSL（有的話）補量，macOS 以外部資料與推論補充並標示。
- 量測：每項至少 5 次取中位數，附原始數字；同一台機器、同一時段做完。
- 量測腳本與重現步驟一起放在 PoC 目錄；PoC 的限制要寫明，不得把 PoC 數字當成「改寫後的 BAT」。

## 研究指引

- 先讀 `CLAUDE.md`、`docs/agent-guide/README.md`、PLAN-076、T0885 回報區，再依需要讀各主題 docs；盤點用 `git ls-files`＋Grep 即可，不必逐檔閱讀。
- 可視需要用子代理平行處理（例：Node 專屬 API 盤點與外部資料查找），但量測要在同一台機器、同一時段做完。

## 預期產出

- 回報區：
  - 〈調查結論〉逐題回答（附 `檔案:行` 或來源連結）。
  - 〈建議方向〉：各模組總表＋推薦。
  - 〈PoC 量測〉：原始數字表、方法、限制、重現步驟。
  - 〈建議下一步〉：若建議做，拆成 PLAN / 工單（範圍、規模、依賴、驗收方式）；另列需要使用者裁決的問題。
- 長文報告頁（給人看）：依 `longform-report` skill 做成私人 Artifact（結論摘要在前、各模組比較表、PoC 數字、風險、待裁決事項、參考連結），URL 寫在回報區。報告頁同樣遵守去識別化。

## 驗收條件

- 七題都有判斷與理由；實測、外部資料、推論分開標示。
- PoC 數字可依回報區的步驟重現；`git -C "$CT_WORKTREE" status --porcelain` 為空；主 checkout 只改了本工單檔。
- 沒有全域安裝 Bun、沒有改 PATH、沒有碰使用者的 BAT 安裝版與 userData、沒有任何權杖值出現在檔案或輸出中。

---

## 回報區

> 以下由 sub-session 填寫，請勿在指揮塔 session 中編輯

### 完成狀態

### 互動紀錄

### 調查結論

### 建議方向

### PoC 量測

### 建議下一步

### Renew 歷程

### 遭遇問題

### 回報時間

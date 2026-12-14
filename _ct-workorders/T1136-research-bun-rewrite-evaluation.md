---
schema_version: 1
schema_kind: workorder
id: T1136
title: "研究：BAT 哪些功能模組適合改用 Bun（執行環境 / 單一執行檔 / 工具鏈）：優缺點、風險，含 repo 外小型 PoC 實測"
type: research
status: DONE
repo: better-agent-terminal
project: maintenance
priority: P1
sizing: L
created_at: "2026-12-14T15:56:25+08:00"
started_at: "2026-12-14T15:58:19+08:00"
updated_at: "2026-12-14T16:50:45+08:00"
completed_at: "2026-12-14T16:29:16+08:00"
session_ids:
  - "c1c063d1-d371-4e8d-b0ac-68c9150b5ba0"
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
- **狀態**：DONE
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

- **狀態**：DONE（七題都有判斷與理由；PoC 量測在同一台 Windows 機器與其 WSL2 上、2026-12-14 16:03–16:28 同一時段完成，每項 ≥ 5 次取中位數）
- **一句話結論**：不建議任何模組改用 Bun，全部維持 Node，建議 PLAN-076 結案。唯一說得通的候選是 helper 腳本，但每次呼叫只快 12–13 ms，而且有 3 個會讓保護靜默失效的行為差異要先改程式，安裝檔還會超過 384 MiB 上限。
- **報告頁**（私人 Artifact，需擁有者分享）：https://claude.ai/artifact/9NT2xPPmfFfXqbVdVXE489
- **worktree 證據**：
  - `branch`：`ct/T1136`
  - `base_sha`：`1522c141b7559ad73da22a656e093a7876023b76`
  - `validated_sha`：`c036b549bec368ea31f7a5e825bd630bdc930833`
  - `head_sha`：`c036b549bec368ea31f7a5e825bd630bdc930833`
  - 量測時用的就是 commit 進去的同一份檔案；研究單沒有產品程式的驗證關卡，`validated_sha` 指最後一次重跑結果時的 HEAD（= 唯一的 PoC commit）。
  - `git -C "$CT_WORKTREE" status --porcelain` 為空（收單前確認）。
- **產品 commit**：`c036b549 chore(T1136): Bun evaluation PoC, measurements and results`（36 個檔），只含 `experiments/bun-eval/` 下的原始檔與彙總結果（JSON / NDJSON），沒有下載的 Bun、編譯檔、`node_modules`、log；`src/`、`electron/`、`scripts/`、`package.json`、lock 都沒改。
- **主 checkout**：只改了本工單檔。
- **session_id**：c1c063d1-d371-4e8d-b0ac-68c9150b5ba0

### 互動紀錄

- [15:58] 開工（worktree 隔離）。落點檢查：C-0 `repo` = `better-agent-terminal`，`basename "$CT_HOME"` = `better-agent-terminal` → PASS；C-1 工單在 `$CT_HOME/_ct-workorders/` 下 → PASS；C-3 `experiments/bun-eval/**` 含萬用字元、另一項是工單本身 → 不適用；C-2 frontmatter 無 `branch` 欄位。`CT_HOME` 已設定、`CT_WORKTREE_BRANCH` = `ct/T1136`、`CT_WORKTREE_BASE` = `1522c141b7559ad73da22a656e093a7876023b76`、`BAT_WORKSPACE_ID` = `cc0afc4a-57e9-4f41-b2ed-a2d8bac9e36b`、`CT_MODE` = `on`、`CT_INTERACTIVE` = `1`、`BAT_REMOTE_TOKEN` 已設定（值未讀）。
- [15:59–16:02] Q-1（使用者；提問當下沒有取系統時間，區間由前一步 `npm ci` 開始時間與下一步編譯檔 `bat-hook.exe` 的 mtime 16:02:03 夾出）：工單禁止碰使用者的 BAT userData，但「hook 1.8 s 時限現在實際用掉多少」最好有真實數據。要不要允許唯讀統計使用中 BAT 的 `bat-scripts.log` 裡 bat-hook 的 `durationMs`（不讀其他欄位、不寫、不輸出內容）？ → A（使用者）：允許唯讀統計。 → Action：`hook-log-stats.mjs` 只讀 `script`/`event`/`ts` 日期/`hook`/`result`/`durationMs`，只輸出彙總（`results/hook-log-stats.json`，沒有路徑與紀錄內容）。
- [16:50] 收單後使用者在 Worker 分頁裁決 Q-A：接受「維持現狀」、PLAN-076 結案。 → Action：只補記於此；PLAN-076 結案與決策日誌由塔台處理。Q-B 因決定維持 Node 而不需回答。
- [16:50] 使用者裁決 Q-C：PoC 分支 `ct/T1136` 只保留分支、不合併回主線。 → Action：只補記於此；回收 Worker 時 worktree 的處置（保留分支）由塔台決定。

### 調查結論

> 標示：〔實測〕本次跑過、可依〈PoC 量測〉重現；〔外部〕官方或可查證來源（查閱日 2026-12-14，連結見各項）；〔推論〕作者判斷。

**1. Node 專屬依賴盤點**

| 依賴 | BAT 用在哪 | Bun 1.4.5 |
|---|---|---|
| `process.binding('process_wrap')` / `('spawn_sync')` | Linux 子程序 fd 防護 `electron/child-process-fd-guard.ts:304-311`；安裝點 `electron/main.ts:187`、`scripts/bat-server.mjs:106` | 丟例外「is not implemented in Bun」，防護走 fail-open 分支（只記一行、不防護）〔實測〕；官方只實作 buffer / config / constants / crypto/x509 / fs / http_parser / natives / tty_wrap / util / uv，其餘丟例外〔外部〕[nodejs-compat](https://bun.com/docs/runtime/nodejs-compat) |
| V8 旗標 `--max-semi-space-size=1` | `electron/pty-holder.ts:331`、`:344-348`（T0890） | `bun --max-semi-space-size=1` exit 0、沒作用；`v8.setFlagsFromString` 不報錯但忽略〔實測〕〔外部〕同上 |
| `ELECTRON_RUN_AS_NODE` | `electron/node-resolver.ts:133-135`、`electron/claude-agent-manager.ts:185`、`electron/voice-availability.ts` | Electron 專屬。改用 Bun 就得另外附一個執行檔〔推論〕 |
| node-pty `@lydell/node-pty` 1.1.0 | `electron/pty-manager.ts:43-46`、`electron/terminal-server/server.ts:27` | Windows 可用、Linux 不可用（見第 3 題）〔實測〕；node-pty 官方：「We don't explicitly support bun」〔外部〕[node-pty#748](https://github.com/microsoft/node-pty/issues/748) |
| T0887 替換 node-pty 內部類別 | `electron/terminal-server/shared-conout.ts:137-165` | Windows 上 `installed`、1 個 Worker、4 個 PTY 都有輸出，5/5〔實測〕 |
| `worker_threads` | `shared-conout.ts:21`、`shared-conout-worker.cjs:23` | 可用〔實測〕；`resourceLimits` 被忽略〔外部〕nodejs-compat |
| N-API addon | `win-stdio-inherit`（`electron/win-stdio-inherit.ts:66`，`process.dlopen`）、whisper（`electron/whisper-addon-loader.ts:189`） | `process.dlopen` 存在〔實測〕；Bun 只匯出部分 libuv，addon 呼叫其他 libuv 函式會當掉〔外部〕[node-api](https://bun.com/docs/runtime/node-api)；這兩個 addon 本次沒載入（未確認） |
| `node:tls` 自簽憑證指紋（TOFU） | `scripts/bat-notify.mjs:476`、`scripts/bat-mcp.mjs:655`、`electron/tls-fingerprint.ts:135`、`electron/remote/remote-client.ts:425-429` | 指紋不符時與 Node 相同：拒絕連線、exit 1、0 次 invoke、stderr 逐字相同〔實測〕 |
| `process.hrtime` 跨程序比較 | `scripts/bat-hook.mjs:199-206` `hookStartedAt()`（T0790 / BUG-197、T0791 / BUG-198） | Bun 的 hrtime 從**程序啟動**起算（Windows 16.5 ms、Linux 19.4 ms），`hookStartedAt()` 回 null → `at` 不送〔實測〕 |
| `console.error` | `bat-terminal.mjs` 104 處、`bat-notify.mjs` 35 處（CT 以 stderr 判讀錯誤代碼） | 有 `FORCE_COLOR` 時字串前加 `ESC[0m ESC[31m`，Node 不加；Windows、Linux 相同〔實測〕 |
| `fs.watch` recursive | `electron/handlers/fs.ts:139`、`:244`（只在 Electron 主行程） | 官方頁沒逐項說明（未確認）；在 Electron 內，不受 Bun 影響 |
| Claude Agent SDK 0.3.331 | `electron/claude-agent-manager.ts:1549` | Bun 下 import 成功、37 個匯出〔實測〕；沒有起 query（未確認） |
| `child_process` `detached` + `kill(-pid)` | `electron/remote/headless-login-path.ts:170` | 官方頁沒寫 `detached`（未確認）；child_process 標 🟡 部分支援〔外部〕 |

塔台初評的 ❓ 查證結果：
- 本機 hook 的 `<node>` = PATH 上的 `node`（`electron/main.ts:1303` `nodeCommand: () => 'node'`），遠端 = bundle 的 `bin/node`（`electron/remote/headless-entry.ts:698`、`:330`）〔事實〕。
- 「Bun 沒有 `process_wrap` / `spawn_sync`」成立〔實測〕。
- 「node-pty 在 Bun 能不能用」：**和初評預期不同**，Windows ConPTY 可以（含共用 conout），Linux 不行〔實測〕。
- 「每個編譯檔數十 MB」：實際每支 110 MiB（Windows）/ 104 MiB（Linux），壓縮後 44–53 MiB〔實測〕。
- 「TLS 指紋驗證是否一樣」：一樣〔實測〕。
- 「Bun Windows 支援起步較晚」：Windows 自 Bun 1.1（2024-04-01）支援、需 Windows 10 1809+、ARM64 自 1.3.10（2026-02-26）〔外部〕[bun-v1.1](https://bun.com/blog/bun-v1.1)、[installation](https://bun.com/docs/installation)。
- 「`bun test` 與 vitest＋jsdom 不相容」：部分不相容（見第 5 題）〔實測〕。

**2. helper 腳本**

- 啟動時間（Windows，11 次中位數，ms）〔實測〕：空白腳本 node 38.1 / Electron 內建 node 35.7 / bun 25.1 / 單一執行檔 19.8；`bat-hook stop`（無 BAT 環境變數）44.4 / 41.4 / 32.7 / 29.7；`bat-hook stop` 全流程（mock server，每個回覆延遲 20 ms）79.4 / 78.9 / 75.7 / 修補後單一執行檔 77.0。Linux（WSL2）：空白 14.1 / bun 3.0；hook 全流程 66.3 / 55.4 / 修補後 52.9。完整表見〈PoC 量測〉。
- Bun 省的是啟動與載入（Windows 約 12 ms、Linux 約 13 ms）；連線＋回報那段沒變快，Windows 上 hook 自記的 `durationMs` 中位數 node 32 / bun 35 / 修補後執行檔 41 ms〔實測〕。
- **1.8 s 時限現在用掉多少**（使用者同意後唯讀統計真實環境，2026-11-20～2026-12-14）：92,502 次 hook 回報，連線＋回報 p50 7 ms、p90 9 ms、p99 13 ms、最大 1,015 ms；> 500 ms 7 次、> 1,000 ms 5 次、≥ 1,800 ms 0 次；result 有 75 次 `failed`〔實測〕。加上 Windows Node 啟動約 45 ms，一次 hook 約 52 ms，約為時限的 3%〔推論，由兩項實測相加〕。**Node 啟動時間不是問題。**
- **在 Bun 下試跑**（repo 既有 22 個 helper 測試檔、395 項，只把測試啟動 helper 的 `process.execPath` 換成 bun）〔實測〕：node 395/395；bun 356/395；拿掉 `FORCE_COLOR` 後 376/395。剩下 19 項：18 項是測試用的預載（`_fast-connect-retry-preload.mjs`，Node 的 `module.registerHooks`）Bun 不支援，屬測試工具；1 項是程序間時鐘差異（真的行為差異）。
  - 預載跑不了的部分改用自寫的 `connect-retry-compare.mjs`（真實 1–8 s 退避）：先關埠、2.5 s 後開 mock → node 與 bun 都重試 2 次後 `connected`、exit 0、送出 `terminal:notify` / `pty:write` / `terminal:keypress`；權杖被拒 → 都 exit 1、1 次連線、stderr `Error: Authentication failed: Invalid token`；憑證指紋不符 → 都 exit 1、0 次 invoke、stderr 相同〔實測〕。
  - frame id 比對（BUG-114，mock 持續廣播與 decoy 回覆）、stdin 讀取（`--ask` / `--answer`）、各模式 exit code 都在通過的 376 項內〔實測〕。
  - **三個行為差異**（改用 Bun 前必須先改程式）：
    1. stderr 色碼：`FORCE_COLOR` 有設時 Bun 的 `console.error` 加紅色 ANSI 碼。Claude Code 的 shell 本身就是 `FORCE_COLOR=3`，塔台判讀 `create: LAUNCH_UNCONFIRMED`、`new-conversation: <CODE>` 等 stderr 行會受影響〔實測〕。
    2. 程序間時鐘：`hookStartedAt()` 回 null → hook 不送 `at` → BAT 依規則當作沒有 `at`，BUG-197 / BUG-198 的晚到保護靜默失效〔實測〕。
    3. 單一執行檔的 main 判斷（見下一點）。
- **`bun build --compile`**〔實測〕：每支 110.1 MiB（Windows）/ 約 104 MiB（Linux），gzip -9 52.7 MiB、brotli 43.9 MiB；編譯每支約 0.26 s。執行檔內 `import.meta.url` = `file:///B:/%7EBUN/root/<名稱>`，`realpathSync` 丟 ENOENT → `isMainModule()`（`scripts/bat-hook.mjs:404`、`scripts/bat-mcp.mjs:805`）回 false → `bat-hook.exe` / `bat-mcp.exe` **什麼都沒做就 exit 0**（11 次全流程 0 筆回報）；`--version` 印 `v0.0.0`（讀 `<腳本目錄>/../package.json`，`scripts/bat-mcp.mjs:83`、`bat-notify.mjs:86`）。產物 Authenticode `NotSigned`；官方 `bun.exe` `Valid`。Windows Defender 即時保護開啟，下載、編譯 6 支、反覆執行後 3 小時內 0 筆偵測（只讀偵測紀錄，沒有主動掃描、沒有上傳）。
- **CT 契約**〔推論〕：契約是 `"${BAT_HELPER_NODE:-node}" "$BAT_HELPER_DIR/bat-terminal.mjs" …`。改成執行檔要 CT 改版，且舊 CT 仍呼叫 `.mjs`，所以 `.mjs` 必須一直保留。不改契約的做法：本機也注入 `BAT_HELPER_NODE` 指向 BAT 附帶的 bun（今天只有遠端注入），舊 CT 相容；但差異 1、2 仍要修，hook 命令的 `nodeCommand`（`electron/main.ts:1303`）也要跟著改。

**3. node-pty 與 Terminal Server**

- Windows（ConPTY）〔實測〕：`@lydell/node-pty` 1.1.0 在 bun、node、Electron 內建 node 下，載入→開 `cmd.exe`→寫入→讀回→resize（子程序 `mode con` 回報 100 欄）→結束，各 5/5 成功；bun 的 require 10–11 ms、node 3–4 ms。T0887 共用 conout：bun 與 node 都 `installed`、1 個 Worker、4 個 PTY 都有輸出、5/5。
- Linux（WSL2）〔實測〕：node 5/5 成功；bun 5/5 失敗：spawn 後 3 ms 收到結束事件（exitCode 0、signal 1 = SIGHUP），shell 1 秒後已不存在。原因推測是 node-pty 在 Unix 以 `tty.ReadStream` 讀 master fd，而 Bun 官方寫明 `new net.Socket({fd})` 只能寫不能讀〔推論〕〔外部〕nodejs-compat。
- Bun 自己的 PTY：`Bun.spawn({ terminal })` / `Bun.Terminal`，v1.3.5 起 POSIX、v1.3.14 起 Windows ConPTY〔外部〕[bun-v1.3.14](https://bun.com/blog/bun-v1.3.14.md)；本機兩平台都能開、讀到輸出、子程序看到 90 欄〔實測〕。
- 判斷：**不可行（Linux）／要改很多（Windows）。**Windows 上照搬可跑，但 V8 新生代上限（T0890）在 Bun 沒有對應、holder 的升級行為發佈後改不了要重跑 W6；Linux 要整個改成 `Bun.Terminal`，等於重寫 PtyManager 與 Terminal Server 的 PTY 層（共用 conout、`releaseExitedPty` 等 Windows 修正都要重做）〔推論〕。收益已由 T0887 拿走。

**4. headless bat-server**

- 大小：0.8.3 `bat-server-linux-x64` tarball 233,622,243 bytes（222.8 MiB），大頭是內嵌的 claude / codex（Windows 的 `claude.exe` 一支 387 MiB）。Node 24.22.1 linux-x64 tar.gz 55.6 MiB、Bun 1.4.5 linux zip 49.0 MiB → 換成 Bun 大小幾乎不變〔事實〕（GitHub Release 與 nodejs.org 的 Content-Length）。
- 阻礙：Linux node-pty 不能用（硬阻礙）〔實測〕；fd 防護 binding 不存在〔實測〕；`bat-server.mjs` 以 `createRequire` 載入 CJS entry（`scripts/bat-server.mjs:36-45`），未在 Bun 下試（未確認）；Agent SDK 只驗了載入〔實測〕；登入 shell PATH 的程序群組 kill（未確認）。
- SSH / Docker / WSL 安裝流程：claude、codex 本來就是獨立執行檔，換成單一執行檔只少解一份 node_modules，步驟數不會變少〔推論〕。
- 另一面：Linux 探針裡 Bun 起的子程序沒有繼承 pty master（node 會繼承 `/dev/ptmx`），也就是 BUG-205～207 那類洩漏在這個情境下沒出現〔實測，只測 1 種情境〕；但防護本身會失效，要換成另一套驗證。

**5. 工具鏈**（在 `.tools/` 的複本目錄裡試，repo 的 `package.json` / lock / `node_modules` 沒動）

- 安裝時間（Windows，5 次中位數）：`npm ci` 11,133 ms（原始 13,156 / 11,092 / 11,165 / 11,068 / 11,133），`bun install` 50,014 ms（52,281 / 51,109 / 49,308 / 50,014 / 49,684），兩者都是熱快取、每次先刪 node_modules；第一次（Bun 冷快取）51,156 ms〔實測〕。
- node_modules 排列：Bun 從 `package-lock.json`（lockfileVersion 3）轉出 `bun.lock`、裝了 724 個套件；和 lock 比，686 個路徑版本相同、12 個頂層套件提升成別的版本（例 `commander` lock 5.1.0 / Bun 15.1.0、`lru-cache` 5.1.1 / 11.3.5）、51 個巢狀路徑不在原位置、101 個是別平台的 optional 套件〔實測〕。electron-builder 依 node_modules 收集 production 依賴，`build.files` 白名單與 `asar-runtime-deps.test.mjs` 都以 lock 為準 → 換了要整套重新驗證〔推論〕。
- install script 政策：Bun 不讀 npm 的 `allowScripts`，用自己 367 個套件的預設信任清單（`bun pm default-trusted`），其中有 `electron-winstaller`；BAT 的 npm 政策刻意不放行它（CLAUDE.md「本機開發：npm 12 install scripts」）〔實測〕〔外部〕[bun install](https://bun.com/docs/pm/cli/install)。
- `bun test`〔實測〕：純函式（`src/lib/__tests__/thumbnail-preview.test.ts` 34/34）與 `vi.mock`（`electron/__tests__/agent-turn-attention.test.ts` 32/32）可以跑；jsdom 元件測試（`src/components/__tests__/add-menu-tower-first-t0989.test.tsx`）失敗：`vi.stubGlobal is not a function`，9 項只跑到 2 項。680 個測試檔預設 jsdom（`vite.config.ts:45`），53 檔用 `vi.stubGlobal`、52 檔 `vi.waitFor`、77 檔 fake timers、59 檔 `vi.hoisted`。
- CI（`npm ci`）：換 Bun 要改 `tests.yml` 與三個發版 workflow 的安裝步驟〔推論〕。

**6. 發佈、授權與安全**

- BAT 已經在散布 Bun 執行環境：內嵌的 `node_modules/@anthropic-ai/claude-code/bin/claude.exe` 是 Bun 編譯的單一執行檔（含 `B:/~BUN/root` 與 `Bun v1.4.6`），Anthropic 簽章 `Valid`〔實測〕。
- 授權：Bun 本身 MIT，靜態連結 JavaScriptCore／WebKit（LGPL-2），LICENSE 引 LGPL 靜態連結條款（要讓使用者能重新連結），另列 boringssl、simdutf、tinycc（LGPL-2.1）、uSockets 等元件〔外部〕[LICENSE.md](https://github.com/oven-sh/bun/blob/main/LICENSE.md)。官方沒寫 `--compile` 產物的義務；BAT 散布自編執行檔就要處理（比照 D299 elkjs）〔推論〕，法律判斷未確認。
- 簽章：BAT Windows 安裝檔沒有簽章設定（`package.json` `build.win` 只有 target / icon / compression）；macOS `hardenedRuntime` + 公證，`build/entitlements.mac.plist` 有 `allow-jit`、`allow-unsigned-executable-memory`、`allow-dyld-environment-variables`、`disable-library-validation`，缺 Bun 指南要的 `disable-executable-page-protection`〔事實〕〔外部〕[codesign-macos](https://bun.com/docs/guides/runtime/codesign-macos-executable)。
- 防毒：本機 0 筆偵測〔實測〕；官方 `bun.exe` 2025 年曾被 Defender 標成木馬，2026-02 開始簽章後關閉〔外部〕[bun#16981](https://github.com/oven-sh/bun/issues/16981)；沒找到使用者自編執行檔被誤判的案例（未確認）。
- 安裝檔上限：v0.8.3 Windows 369.4 MiB、AppImage 365.4 MiB、dmg 394.3 MiB；D196 上限 384 MiB → 多帶一份 Bun（壓縮後 44–53 MiB）Windows 與 AppImage 都會超過〔事實〕〔推論〕。

**7. 推薦**：見〈建議方向〉。結論：**不值得，七個模組都維持現狀。**

### 建議方向

| 模組 | 現況 | 改用 Bun 的收益 | 成本 | 風險 | 建議 |
|---|---|---|---|---|---|
| Electron 主行程、畫面 | Electron 45 內建 Node 24 | 無（換不掉） | 換掉整個框架 | — | 維持 |
| Terminal Server／PTY holder | Node＋node-pty＋共用 conout | 無（T0887 已拿走） | Linux 要重寫 PTY 層；V8 上限沒有對應；W6 | Linux 終端不能用；升級相容 | 維持 |
| Linux fd 防護 | `process.binding` 攔截 | Bun 子程序在探針裡不洩漏 pty master（1 種情境） | binding 不存在，要另一套驗證 | 防護靜默失效 | 維持 |
| helper 腳本 | 零依賴 `.mjs`，PATH 的 node | 每次快 12–13 ms | 修 3 個行為差異；附帶 Bun +44–53 MiB；兩套測試 | 靜默失效、CT 判讀錯、超過安裝檔上限 | 維持 |
| headless bat-server | bundle 自帶 Node 24 | 大小幾乎不變 | 同上＋Linux node-pty | Linux 終端不能用 | 維持 |
| 開發工具鏈 | npm 12＋lock＋vitest | 本機沒有比較快 | lock、白名單、政策、680 個測試檔 | 依賴政策改變 | 維持 |
| 前端打包（Vite 7） | vite-plugin-electron | 不明 | 沒有對應外掛 | — | 維持 |

**推薦**：維持 Node，PLAN-076 結案，不開實作工單。判斷理由：收益只剩 helper 的十幾毫秒，hook 只用掉時限約 3%；而 Bun 在 BAT 最依賴的 Node 內部行為（`process.binding`、V8 旗標、Unix tty 讀取、`hrtime`、`console.error` 輸出）上都不一樣，其中三處會讓保護靜默失效。

### PoC 量測

**方法**：同一台 Windows 11 機器（24 執行緒）、同一時段（2026-12-14 16:03–16:28）；Linux 是同機的 WSL2 Ubuntu 24.04（kernel 6.18.58.1、glibc 2.39）。執行環境：node v26.15.0（Windows）/ v26.13.0（WSL）、Electron 45.2.1 內建 node v24.22.1（`ELECTRON_RUN_AS_NODE=1`）、Bun 1.4.5（`bun-v1.4.5` 官方 zip，SHA256 與 `SHASUMS256.txt` 相符：windows-x64 `815ab45e…6eb`、linux-x64 `94559b3b…6eb`）。每次都是新程序，從 spawn 到結束在 node 父程序以 `performance.now()` 量；每個情境先跑 1 次暖機不計，再 11 次（node-pty 5 次），各執行環境輪流跑。

**helper 啟動時間（Windows，ms，11 次中位數）**

| 情境 | node 26.15 | Electron node 24.22 | bun 1.4.5 | 單一執行檔 | 單一執行檔（修補後） |
|---|---|---|---|---|---|
| 空白腳本 | 38.1 | 35.7 | 25.1 | 19.8 | 19.6 |
| `bat-terminal --version` | 47.1 | 41.2 | 32.8 | 31.2 | 31.2 |
| `bat-notify --version` | 43.8 | 41.8 | 32.1 | 30.7 | 30.0 |
| `bat-mcp --version` | 44.9 | 40.3 | 34.2 | 30.1（main 沒執行） | 31.7 |
| `bat-hook stop`（無 BAT 環境變數） | 44.4 | 41.4 | 32.7 | 29.7 | 29.8 |
| `bat-hook stop` 全流程（mock） | 79.4 | 78.9 | 75.7 | 30.3（0 筆回報） | 77.0 |
| 其中 hook 自記 `durationMs` | 32 | 35 | 35 | — | 41 |

同一組在 16:03:28 先跑過一次（不含 `durationMs` 拆解），結果差 ≤ 2 ms（例：hook 全流程 79.8 / 79.0 / 75.4 / 30.4 / 75.4）。

**helper 啟動時間（Linux / WSL2，ms，11 次中位數）**：空白 14.1 / bun 3.0 / 執行檔 2.7 / 修補 2.5；`bat-terminal --version` 23.7 / 11.7 / 11.0 / 11.1；`bat-notify --version` 25.1 / 11.3 / 10.6 / 11.0；`bat-mcp --version` 24.7 / 12.7 / 10.4 / 11.9；`bat-hook`（無環境變數）24.1 / 11.2 / 10.6 / 11.3；hook 全流程 66.3 / 55.4 / 10.8（0 筆）/ 52.9；`durationMs` 39 / 39 / — / 38。Linux 編譯檔每支 109.2–109.3 MB。

**其他量測**：helper 測試 node 395/395、bun 356/395、bun 去 `FORCE_COLOR` 376/395；node-pty Windows 三種執行環境各 5/5、Linux node 5/5 / bun 0/5；共用 conout Windows bun / node 各 5/5；安裝時間見第 5 題；真實 hook 時間見第 2 題。原始數字：`experiments/bun-eval/results/` 下 `startup-windows.json`、`startup-linux-wsl.json`、`hook-log-stats.json`、`helper-tests-windows.json`、`connect-retry-windows.json`、`hrtime-windows.ndjson`、`internals-windows.ndjson`、`node-pty-windows.ndjson`、`node-pty-linux-wsl.ndjson`、`shared-conout-windows.ndjson`、`bun-install-compare-windows.json`、`install-time-windows.json`（分支 `ct/T1136`）。

**重現步驟**：見 `experiments/bun-eval/README.md`（分支 `ct/T1136`）：準備（`npm ci`、`node node_modules/electron/install.js`、下載並驗證 Bun zip 到 `.tools/`）→ 各項量測的指令與輸出檔對照表。

**限制**：
- 「冷啟動」= 新程序、磁碟快取是熱的，不是重開機後第一次；量測時機器上有其他程式在跑（含使用者正在用的 BAT）。
- mock server 每個回覆延遲 20 ms，hook 全流程的絕對值比真實 BAT 多約 20 ms；看的是同條件下的差。
- Linux 是 WSL2 不是實體機；WSL 沒有 Electron Linux 版，Linux 沒量 Electron 內建 node；macOS 沒實測（只有外部資料與推論）。
- node-pty 只驗單一 PTY（共用 conout 4 個），不是可用的 Terminal Server；holder、recovery、升級沒驗。fd 繼承只測 1 種情境。
- 修補版單一執行檔只為量測「能用的編譯版 hook」，不是建議的改法。PoC 數字不代表「改寫後的 BAT」。

### 建議下一步

- **建議不開任何實作 PLAN / 工單。**塔台把 PLAN-076 結案，結論寫入決策日誌（七個模組都維持現狀，附報告頁與本回報區）。
- 條件改變時再評估（觸發條件 → 動作）：
  - hook 時限吃緊（`durationMs` p99 到數百 ms，或要縮短 1.8 s）→ 先試 Node 自己的手段（例如模組編譯快取），比換執行環境便宜；本次沒量（推論）。
  - Bun 修好 Unix tty 讀取、node-pty 能在 Linux 跑 → 用 `run-wsl-pty.sh` 重跑探針，再談 headless bat-server。
  - 真的要 helper 不依賴使用者的 node → 先開小單修差異 1、2（`process.stderr.write` 或 `NO_COLOR`、改用全機時鐘）並加 Bun 下的測試，再裁決安裝檔上限（D196）與授權（Q-B）；規模 M、依賴 CT 同步（`BAT_HELPER_NODE` 本機注入的說明）、驗收 = 本 PoC 的 helper 測試在 Bun 下 395/395＋hook 全流程。
- **需要使用者裁決**：
  - Q-A：接受「維持現狀」、PLAN-076 結案？還是使用上有感覺到 helper／hook 慢（若有，要先量是哪一段慢）？
  - Q-B（只在決定要附帶 Bun 時）：LGPL 重新連結義務怎麼處理（比照 D299）？
  - Q-C：PoC 分支 `ct/T1136` 合回主線，還是只保留分支？建議只保留分支、不合併（工單規定本單不合併）。

### Renew 歷程

（無）

### 遭遇問題

- 測試用預載 `scripts/__tests__/_fast-connect-retry-preload.mjs` 依賴 Node 的 `module.registerHooks`，Bun 不能跑 → repo 的 connect-retry 測試無法以 Bun 跑 helper；改用自寫的 `connect-retry-compare.mjs` 以真實退避驗證。
- PoC 的 sh 腳本一度被 Python 文字模式寫回成 CRLF，WSL 執行失敗；已全部改回 LF。
- 探針第一版 resize 判讀寫錯（中文語系的 `mode con` 印「欄:」），node 也失敗；修正比對字串後重跑，只採用修正後的 5 次。
- `bun install` 在 Windows 上冷、熱快取都約 51 s，比 `npm ci` 慢；可能與防毒掃描快取目錄有關（外部 [bun#45086](https://github.com/oven-sh/bun/issues/45086)），未查證（推論）。
- 真實 hook 紀錄有 75 次 `failed`、5 次 > 1 s：與 Bun 無關，本單沒有追查。

### 子代理與 Workflow 使用

| 種類 | 數量 | 用途 | 唯讀（怎麼保證） | tokens | 備註 |
|---|---|---|---|---|---|
| 子代理（Agent 工具，general-purpose） | 1 | 查 Bun 官方相容性、N-API、node-pty、`--compile`、防毒、授權、`bun install` / `bun test`、Linux 需求 | 是（prompt 禁止寫檔、git、安裝；只做網路查詢） | 176,194（工具回報） | 主 agent 以實測抽查：`process.binding` 清單、`Bun.Terminal`、`net.Socket({fd})` 只能寫（與 Linux node-pty 失敗一致）、`vi.stubGlobal` |

### 回報時間

2026-12-14T16:28:57+08:00

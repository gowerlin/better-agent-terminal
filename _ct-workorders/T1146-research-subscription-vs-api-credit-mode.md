---
schema_version: 1
schema_kind: workorder
id: T1146
title: "研究：訂閱額度與 API 額度怎麼確實區分（含小量實測），並設計 BAT「API 額度模式」（API 分頁、片段開新分頁、批次快捷、工作區預設、key 存放比較）"
type: research
status: DONE
repo: better-agent-terminal
project: maintenance
priority: P2
sizing: M
created_at: "2026-12-20T13:40:29+0800"
started_at: "2026-12-20T13:42:12+0800"
updated_at: "2026-12-20T13:56:21+0800"
completed_at: "2026-12-20T13:56:21+0800"
session_ids:
  - "f6d33f72-855d-4efc-92ba-1a150e9d82ef"
depends_on: []
related:
  - "PLAN-078；D966～D969（U-234：B、U-235：A、B、C、D、U-236：A）；A-48（API key 檔）"
affects_files:
  - _ct-workorders/T1146-research-subscription-vs-api-credit-mode.md
renew_count: 0
interaction:
  mode_hint: yolo
  interactive: true
  intervention_type: context-dependent
memory_overrides:
  - "🔴 研究工單：不改產品程式與設定（`src/`、`electron/`、`scripts/`、`native/`、`build/`、`docs/`、`package.json`、lock、CLAUDE.md 等一律不改）。只寫本工單檔；實測腳本放 repo 外的暫存目錄（`%TEMP%/bat-t1146/`），不 commit，收單前刪掉。"
  - "🔴 API key 只從使用者準備的檔讀（A-48：`%LOCALAPPDATA%/bat-plan078/anthropic-api-key.txt`，只有一行 key）。key 只能在**單一實測指令的子程序 env** 裡出現（腳本執行時才讀檔；腳本檔本身不含 key）；不得放進本分頁的 env、命令列參數、任何檔案、日誌、工單、commit、剪貼簿；不得印出、不得 `echo`、不得以 `Get-ChildItem Env:` / `env` / `set` 列出含值的變數。實測輸出貼進回報區前先過濾 `sk-ant-` 等金鑰樣式。key 檔不存在 → 先做文件與程式研究，實測段以 `--ask` 問塔台（或研究模式直接問使用者），不得自己找別的 key。"
  - "🔴 不改使用者的 Claude 設定：所有帶 key 的實測一律以暫存 `CLAUDE_CONFIG_DIR`（`%TEMP%/bat-t1146/claude-config-*`）執行，不讀寫 `<使用者資料夾>/.claude`、`<使用者資料夾>/.claude.json`（互動模式會記住「要不要用這把 key」的選擇）。需要用到真實訂閱登入的對照實測（例：同時有訂閱與 key 時誰優先）若必須碰真實設定，不做，改寫成 A-n 步驟交使用者。"
  - "🔴 額度上限：全部實測合計估計花費 ≤ USD 1；一律用 Haiku 5.5（`claude-haiku-5-5`）、最短提示、不開長對話；API 請求總數 ≤ 15 次。超過或花費不明 → 停下問。"
  - "🔴 不碰使用者正在用的 BAT：不得啟動、結束、重裝安裝版或它的 Terminal Server，不讀寫它的 userData；不得讀、印、寫任何 `BAT_REMOTE_TOKEN` 值。"
  - "🔴 互動：研究型工單可問使用者（`CT_INTERACTIVE=1`，每次最多 3 題，依 ct-exec 研究模式規則）。Git：只 commit 本工單檔（`git add <明確路徑>`，不用 `-A` / `.`）。禁止 `git stash`（含 `git stash list`）/ `git reset` / `git checkout -- <path>` / `git restore`（L138）。"
  - "公開 repo（D176）：回報區不寫真名、帳號、Console 組織名稱、家目錄路徑（寫 `<使用者資料夾>`），不寫任何 key 片段（連前幾碼也不寫）。"
  - "實測、外部資料（附官方 URL）、推論三者分開標示。"
---

# T1146 — 研究：訂閱額度與 API 額度分流（PLAN-078）

## 元資料

- **工單編號**：T1146
- **類型**：research
- **狀態**：DONE
- **優先級**：P2
- **對應**：PLAN-078（D966～D969）
- **建立時間**：2026-12-20 13:40 (UTC+8)

## 研究目標

1. 弄清楚怎樣**確實**判斷一次 Claude 執行扣的是訂閱還是 API 額度，以及怎樣避免在不知情時改扣另一邊。
2. 設計 BAT 的「API 額度模式」，讓使用者在需要時才對單一分頁 / 單一指令注入 API key，其他分頁完全不受影響；並能把重複 / 批次工作做成快捷。
3. 產出可拆成實作工單的設計建議。

## 已知資訊（塔台 2026-12-20 查證，外部資料）

- 驗證順序：`ANTHROPIC_AUTH_TOKEN` / `ANTHROPIC_API_KEY` / `apiKeyHelper` 優先於 `/login` 的訂閱登入；互動模式第一次遇到 `ANTHROPIC_API_KEY` 會詢問並記住，`-p` 模式有就直接用（https://code.claude.com/docs/en/authentication.md）。
- 訂閱附送額度（Max USD 100 / Ultra USD 200，每期作廢）涵蓋 Claude API（Messages、Message Batches）、Managed Agents、Agent SDK、以及**自己用連結組織 key 執行的 `claude -p`**；用訂閱登入的 `-p` / SDK 扣訂閱；GitHub Action、IDE 擴充、桌面 app 啟動的 Claude Code 即使 `-p` 也不算（https://support.claude.com/en/articles/17154008-monthly-api-credits-for-max-ultra-and-team-plans、https://platform.claude.com/docs/en/about-claude/api-credits-for-subscribers）。
- 額度用完、組織沒有另外儲值 → API 請求停止，不改扣訂閱（同上 platform 文件）。
- 未確定：用連結組織 key 開**互動式** claude 是否扣額度（官方未明寫）。
- `--settings` 放進 claude 啟動參數會讓 BAT hooks 不注入（CT 規則，`auto-session.md` § Claude 啟動參數不得放 `--settings`）；`-p` 放進 Claude CLI 自訂參數會讓手動分頁 / 塔台 / ⏻ / 一鍵恢復都壞（同一列參數，`electron/terminal-command-handlers.ts:1396`、`src/lib/agent-launch-settings.ts:79`）。

## 使用者已決定

- U-234：B —— Worker 也做實測（會花少量 API 額度）；塔台補充：key 只在實測子程序 env，見 memory_overrides。
- U-235：A、B、C、D —— 四項都要設計：A API 額度模式的新分頁（只有該分頁注入 key、縮圖 / 標題有標示）、B 片段可標記 API 模式並開新分頁執行、C 重複 / 批次工作快捷（`claude -p` 腳本或 Message Batches）、D 工作區設定可預設 API 模式。
- U-236：A —— key 存放方式研究比較後再決定（safeStorage 加密保存 vs 只引用 `apiKeyHelper` 指令 / 外部環境變數名稱）。

## 調查範圍與要回答的問題

### 一、怎麼確實區分（文件＋實測）

1. 每種執行方式扣哪邊：互動 claude、`claude -p`、Agent SDK（BAT Claude Agent 面板）、Codex 不在範圍。各附官方依據或實測。
2. 執行中怎麼判斷目前用哪種驗證：`/status`、`claude -p --output-format json` / `stream-json` 的 init 訊息（是否有 `apiKeySource` 之類欄位，實測確認，不要假設）、`apiKeyHelper` 的行為與快取。
3. 實測（暫存 `CLAUDE_CONFIG_DIR`、Haiku 5.5、≤ 15 次請求）：
   - `claude -p` + `ANTHROPIC_API_KEY`（子程序 env）→ 成功、回報的驗證來源。
   - `claude -p` + `apiKeyHelper`（暫存 config 的 settings；不要用 `--settings` 參數，或若用則註明與 BAT hooks 的衝突）→ 成功、驗證來源。
   - 直接呼叫 Messages API 一次、Message Batches 一次（最小請求，`curl` 或 node 腳本，key 從子程序 env 讀）。
   - 互動模式 + key：若能在不碰真實設定的前提下驗證（例如以暫存 config 啟動並觀察首次詢問），就做；不行就寫成 A-n 步驟。
   - 每次實測記下時間（系統時間）與請求數，供使用者到 Console Usage / Credits 對帳（寫成 A-n）。
4. 有沒有官方方式讓「額度用完就停」以外，再加花費上限（Console 的 spend limit / workspace limit 等），附官方依據。

### 二、BAT 設計（讀程式，不改）

讀這些位置，說明每項功能要改哪裡、要守哪些既有不變式：

- PTY env 唯一組裝點 `PtyManager.buildPtyEnv()`（`electron/pty-manager.ts`）、Terminal Server `buildServerPtyEnv`、繼承 claude 身分清除 `electron/claude-session-env.ts`（BUG-239）、`claudeUpdateGuardEnv`（`electron/claude-resolver.ts`）
- 派工命令組裝 `createAgentPromptCommandBuilder`（`electron/terminal-command-handlers.ts`）、renderer `withBatMcpLaunchArgs`、`startClaudeCliPty`
- 片段：`electron/snippet-db.ts` 與片段 UI
- 工作區設定：`src/lib/agent-launch-settings.ts`、`WorkspaceEnvDialog.tsx`、`Workspace` 型別
- 加密保存範例：`electron/remote/secrets.ts`（safeStorage async，T0785）
- 遠端 profile（WSL / SSH / Docker）與 headless bat-server 的 env 路徑

要回答：

1. **A API 額度模式分頁**：入口（「+」選單 / 分頁右鍵 / ⏻）、只對該 PTY 注入的方式、標示、⏻ 重啟 / 還原 / BAT 重開 / Terminal Server recovery 時是否保留、互動模式的首次 key 詢問怎麼處理、與 BAT MCP / hooks / session 名稱的互動。
2. **B 片段指定 API 模式開新分頁**：片段資料結構要加什麼、執行流程、與現有「片段貼進目前分頁」的差異。
3. **C 批次快捷**：`claude -p` 腳本與 Message Batches 兩種形態的入口與結果呈現；適合本專案的工作清單（例：PLAN-067 週清查日誌預篩、更版重點初稿、批次摘要），各建議哪一種與估計花費。
4. **D 工作區預設 API 模式**：與 A 的關係、塔台 / Worker 派工是否受影響（預設應不受影響，說明理由或風險）。
5. **key 存放比較（U-236）**：safeStorage 加密保存 vs `apiKeyHelper` 指令 vs 外部環境變數名稱；比較安全性、遠端 profile 可用性、使用者操作、與 `apiKeyHelper` 的 `--settings` 衝突；給推薦。
6. **必守原則檢查**：PLAN-078〈必守原則〉五條逐條說明設計如何滿足，有衝突就提出修正。

## 研究指引

- 先做「一」的文件部分與「二」的程式閱讀，再做實測（key 檔不在就先問）。
- 實測腳本放 `%TEMP%/bat-t1146/`，每個腳本自己讀 key 檔放進子程序 env 後執行一次；結束刪除整個目錄（含暫存 `CLAUDE_CONFIG_DIR`）。
- 不確定的事寫「未確認」，不要推測成事實。

## 預期產出

- 本工單回報區：區分方式結論表（執行方式 × 扣哪邊 × 依據）、實測紀錄（不含 key）、BAT 設計建議（A～D、key 存放推薦）、建議的實作工單拆法與順序、要使用者做的事（A-n：Console 對帳等）。（給人看）

## 驗收條件

- [ ] 「一」的 1～4 都有答案，每項標明實測 / 外部資料 / 推論
- [ ] 實測請求數 ≤ 15、估計花費 ≤ USD 1，並列出時間點供對帳
- [ ] 「二」的 1～6 都有設計建議，指到具體檔案 / 函式
- [ ] 回報區、commit、任何檔案都沒有 key（收單前 `grep -r "sk-ant-"` 本工單檔為 0）
- [ ] `%TEMP%/bat-t1146/` 已刪除；`git status` 只有本工單檔變更且已 commit
- [ ] 沒有改任何產品檔與使用者的 Claude 設定

## 塔台補充（執行中 #1）

- 2026-12-20 塔台已替使用者建好**空的** key 檔 `%LOCALAPPDATA%/bat-plan078/anthropic-api-key.txt`（目錄 ACL 只給目前使用者），使用者稍後自己貼入 key。
- 判斷「key 已備妥」改為：檔案存在**且**去掉空白後非空。空檔視同不存在 —— 照 memory_overrides 先做文件與程式研究，到實測時檢查；仍是空的就問（研究模式直接問使用者，或 `--ask` 塔台），不要以空 key 發請求。
- 檢查是否為空時只看長度，不印內容。

## 回報區

### 待塔台決策

#### Q-1：key 檔仍是空的（長度 0），帶 key 的實測要等使用者貼 key，還是改成 A-n？

- **提問時間**：2026-12-20T13:48:25+0800
- **現況**：文件研究、程式閱讀、無 key 實測（0 個計費請求）已完成；帶 key 的實測腳本已備妥（`%TEMP%/bat-t1146/`，腳本不含 key）。剩下的帶 key 實測：`-p`＋env、`-p`＋`apiKeyHelper`、Messages 1 次、Batches 1 次＋查詢、互動模式＋key（暫存 config），共約 10 次請求。
- **選項**：
  - A：等使用者把 key 貼進 `%LOCALAPPDATA%/bat-plan078/anthropic-api-key.txt` 後回覆，Worker 再檢查長度並跑實測。
  - B：不做帶 key 的實測，改寫成 A-n 步驟交使用者，其餘照常收單。
  - 其他
- **Worker 建議**：A。互動模式＋key 會不會被擋（「Credit balance too low」）只能實測確認，而它直接決定設計 A 的方向。
- **影響範圍**：實測紀錄、設計 A 的結論強度。
- **阻塞**：是，實測段。
- **答覆**：經 BAT 問答通道答覆 A（使用者已貼 key，A-48 完成，D971），見〈互動紀錄〉。

### 完成狀態

- **狀態**：DONE
- **session_id**：f6d33f72-855d-4efc-92ba-1a150e9d82ef

### 結論摘要

1. **最重要的發現（實測，與塔台原先假設不同）**：官方文件說「互動式 Claude Code 不在附送 API 額度涵蓋範圍」，而且「組織只有附送額度時，Claude Code 會顯示 Credit balance too low」。但實測時，互動式 claude 帶 key 並選「Yes」之後**照常回答，沒有被擋**。這次請求最後扣的是附送額度、儲值額度，還是有沒有扣，CLI 端看不出來，要請使用者到 Console 對帳（A-n1）。⇒ 在對帳結果出來前，設計一律把「API 模式分頁裡的互動式 claude」當成**不扣附送額度**，並避開它。
2. **能確實判斷驗證來源的信號（實測）**：`claude -p --output-format stream-json`（或 json）的 `system/init` 訊息有 `apiKeySource` 欄位，值可能是 `none`、`ANTHROPIC_API_KEY`、`apiKeyHelper` 等，官方文件沒寫。互動模式則看 `/status` 的「API key: …」或「Unused API key: …」。開場橫幅的「API Usage Billing」只代表 env 裡有 key，不能拿來判斷（拒用 key 時也會顯示）。
3. **會扣附送 API 額度的用法**：`claude -p` 帶 key、Agent SDK 帶 key、Messages API、Message Batches API。BAT 的「API 額度模式」以這幾種為主：shell 分頁（跑 `claude -p` 或腳本）、Claude Agent 面板、片段、批次。
4. **key 存放（U-236）推薦**：safeStorage 加密保存在主行程，只在建立 API 模式的 PTY 或面板 spawn 時注入 env。`apiKeyHelper` 指令列為進階選項。不建議只存外部環境變數名稱。遠端 profile 第一版不支援。
5. **花費控制**：組織不要儲值、不開 auto-reload；另開一個專用 workspace 設 spend limit，再發一把只屬於這個 workspace 的 key（外部資料）。

### 一、怎麼確實區分（1～4）

#### 1. 每種執行方式扣哪邊

| 執行方式 | 扣哪邊 | 依據 | 類別 |
|---|---|---|---|
| 互動式 claude，訂閱登入（BAT 現在所有 Claude CLI 分頁、塔台、Worker） | 訂閱 | authentication 文件的驗證順序：沒有 key / helper 時用 `/login` 的訂閱 | 外部資料 |
| 互動式 claude，env 有 `ANTHROPIC_API_KEY`，第一次詢問選 No（預設選項）或之前拒用過 | 訂閱（key 不用） | M5：`/status` 顯示「Unused API key: ANTHROPIC_API_KEY · claude -p uses it」 | 實測 |
| 互動式 claude，env 有 key 而且核准使用 | **不在附送額度涵蓋範圍**；實際扣哪個帳戶**未確認** | 文件：Help Center「The credits don't apply to: Interactive Claude Code in the terminal, IDE, desktop, or web」，平台頁表格「Claude Code \| No」。M6：請求成功、沒被擋 | 外部資料＋實測；帳戶歸屬待 A-n1 |
| `claude -p`，env 有 `ANTHROPIC_API_KEY` | 附送 API 額度（key 屬於連結的組織時） | Help Center：自己用連結組織的 key 執行 `claude -p` 算在內。M1：`apiKeySource: "ANTHROPIC_API_KEY"`；`-p` 有 key 就用，不詢問 | 外部資料＋實測 |
| `claude -p`，`apiKeyHelper` 提供 key | 同上（推論：一樣是用 key 驗證的 `-p`） | M2：`apiKeySource: "apiKeyHelper"` | 實測＋推論 |
| `claude -p`，訂閱登入 | 訂閱的方案用量 | Help Center：用訂閱登入的 `-p` 扣方案用量 | 外部資料 |
| Agent SDK（BAT Claude Agent 面板），訂閱登入 | 訂閱 | 同上 | 外部資料 |
| Agent SDK 帶 key（BAT 面板未來的 API 模式） | 附送 API 額度 | Help Center 列出 Agent SDK。文件把 GitHub Action、IDE 擴充、桌面 app 列為例外；BAT 是第三方程式、自己執行 SDK，所以不屬於例外（推論） | 外部資料＋推論，待 A-n1 對帳 |
| Messages API、Message Batches API | 附送 API 額度（先扣附送，再扣儲值） | Help Center、平台頁：「Included credits are spent first, then any credits you've purchased」。M3、M4 都成功 | 外部資料＋實測 |
| 附送額度用完、組織沒有儲值 | API 請求停止，絕不改扣訂閱 | 平台頁：「API requests stop until your next monthly API credits arrive」「Usage is never charged to your Claude plan」 | 外部資料 |

官方網址：
- https://code.claude.com/docs/en/authentication.md
- https://support.claude.com/en/articles/17154008-monthly-api-credits-for-max-ultra-and-team-plans
- https://platform.claude.com/docs/en/about-claude/api-credits-for-subscribers
- https://code.claude.com/docs/en/headless.md

額度數字（外部資料）：Max USD 100／月、Ultra USD 200／月，當期作廢；要連結一個 Console 組織，不需要付款方式。

#### 2. 執行中怎麼判斷目前用哪種驗證

- **`-p` 的 `system/init`（實測，claude 2.1.345）**：有 `apiKeySource` 欄位，M0 是 `"none"`、M1 是 `"ANTHROPIC_API_KEY"`、M2 是 `"apiKeyHelper"`。內嵌 claude 2.1.316 的執行檔裡，這個欄位的列舉是 `ANTHROPIC_API_KEY`／`apiKeyHelper`／`/login managed key`／`none`／`user`／`project`／`org`／`temporary`／`oauth`（靜態分析）。官方 headless 文件**沒有**記載這個欄位（外部資料），所以 BAT 只把它當成「盡量顯示」的資訊，不拿來做安全判斷。
- **`result` 訊息（實測）**：`total_cost_usd` 和 `modelUsage.<model>.costBasis: "list"` 是**照牌價算的估計值**，訂閱登入時也會有，不能拿來分辨扣哪邊。
- **互動模式（實測）**：`/status` 會顯示 `API key: ANTHROPIC_API_KEY`（正在用 key）、`Unused API key: …`（有 key 但沒用）或 `Auth token: …`。開場橫幅只要 env 有 key 就會顯示「API Usage Billing」，M5 拒用 key 時也一樣，所以**不能**拿來判斷。
- **Agent SDK**：`query.accountInfo()` 的回傳型別有 `tokenSource`、`apiKeySource`、`subscriptionType`（內嵌 CLI 的 schema，靜態分析）。BAT 已經在呼叫 `accountInfo`（`electron/claude-agent-manager.ts` `readQueryInit`、`ClaudeAgentPanel.tsx` 的 `accountInfo` state），只是還沒顯示 `apiKeySource`。
- **`apiKeyHelper`（外部資料）**：只能放在 settings（任何一層，含 `--settings`）。重新取 key 的間隔是 `CLAUDE_CODE_API_KEY_HELPER_TTL_MS`；helper 出錯、逾時或輸出空白，3 次內會顯示「Your apiKeyHelper script is failing」；超過 10 秒會警告。helper 失敗時會不會退回訂閱，文件沒寫（未確認）。M2 實測 `-p` 用 helper 不會詢問。互動模式用 helper 時會不會詢問：執行檔的判斷順序看起來不會詢問（推論），沒有實測。
- **互動模式核准 key 會留下 key 片段（實測＋靜態分析）**：選 Yes 或 No 都會把 **key 的最後 20 碼**寫進 `<CLAUDE_CONFIG_DIR>/.claude.json` 的 `customApiKeyResponses.approved`／`rejected`（M5、M6：存了 1 筆、長度 20；執行檔裡是 `e.trim().slice(-20)`）。詢問畫面本身也會顯示「金鑰前綴...＋最後 20 碼」。⇒ 在真實設定下開互動式 API 分頁，會把 key 片段寫進 `<使用者資料夾>/.claude.json`，也會印在終端機畫面上。

#### 3. 實測紀錄（不含 key；時間取自系統；Console 用 UTC，括號裡是換算後的時間）

| # | 時間（UTC+8） | 內容 | API 請求（估） | 結果 | 花費 |
|---|---|---|---|---|---|
| M0 | 13:48:16 | `claude -p`，暫存 config，沒有任何憑證 | 0 | `apiKeySource: "none"`，「Not logged in」，exit 1 | 0 |
| M1 | 13:49:03–13:49:06（05:49Z） | `claude -p`＋子程序 env `ANTHROPIC_API_KEY`，Haiku 5.5 | 1（CLI 可能另有輔助呼叫，沒量） | `apiKeySource: "ANTHROPIC_API_KEY"`，回「OK」，cache write 30,029 tokens | USD 0.003756（CLI 回報） |
| M2 | 13:49:09–13:49:11（05:49Z） | `claude -p`＋暫存 config 的 `settings.json` `apiKeyHelper`（node 腳本讀 key 檔；沒用 `--settings`） | 1 | `apiKeySource: "apiKeyHelper"`，回「OK」 | USD 0.003222（CLI 回報） |
| M3 | 13:49:14–13:49:15（05:49Z） | Messages API（node fetch，`max_tokens` 8） | 1 | 200，輸入 14、輸出 4 tokens，`service_tier: standard` | 約 USD 0.000003 |
| M4 | 13:49:15（05:49Z） | Message Batches 建立 1 筆 | 1 | 200，`in_progress`；05:50:18Z 結束（約 65 秒） | — |
| M5 | 13:50:06–13:51:16（05:50–05:51Z） | 互動式 claude（node-pty，暫存 config、env 有 key），詢問選 **No**（預設選項） | 0（沒登入，沒送出請求） | 「Not logged in」；`/status`「Unused API key」；`rejected` 存了 1 筆 | 0 |
| M6 | 13:51:33–13:52:02（05:51–05:52Z） | 同上，選 **Yes**，送「Reply with exactly: OK」 | 約 2（回答＋自動產生 session 名稱） | **回「OK」，沒被擋**；`/status`「API key: ANTHROPIC_API_KEY」；`approved` 存了 1 筆（長度 20） | 估計約 USD 0.004（畫面沒顯示） |
| M7 | 13:52:14（05:52Z） | 查 Batch 狀態 | 1 | `ended`，succeeded 1 | 0 |
| M8 | 13:52:16（05:52Z） | 取 Batch 結果 | 1 | `succeeded`，輸入 14、輸出 4，`service_tier: batch` | 約 USD 0.0000015 |

- **合計**：約 9 次 API 請求（≤ 15），估計約 USD 0.012（≤ 1）。全部用 Haiku 5.5（`claude-haiku-5-5`，USD 0.10／0.50 每百萬 token，`src/lib/model-pricing.ts`）。
- **實測環境**：系統 claude 2.1.345（`<使用者資料夾>/.local/bin/claude.exe`）。每個實測都用 `%TEMP%/bat-t1146/claude-config-*` 當 `CLAUDE_CONFIG_DIR`、工作目錄是 `%TEMP%/bat-t1146/cwd`（不會載入 repo 的 CLAUDE.md），子程序 env 去掉了繼承來的 `CLAUDE*`、`ANTHROPIC_*`、`BAT_*`、`CT_*`。key 只在單一子程序的 env 裡，或由 helper 的 stdout 交給 claude。輸出在印出前已遮掉 key 本身、最後 20 碼與金鑰樣式。13:52:24 已刪除整個 `%TEMP%/bat-t1146/`。沒有讀寫 `<使用者資料夾>/.claude`、`<使用者資料夾>/.claude.json`。
- **成本觀察（實測）**：`claude -p` 每跑一次，固定約有 2.6～3 萬 token 的系統提示 cache write。用 Haiku 5.5 約 USD 0.003～0.004；用 Sonnet 5.5 約 USD 0.06～0.08（推論：照單價換算，cache write 是 1.25 倍）。

#### 4. 「用完就停」之外能不能再加花費上限（外部資料）

- **組織月上限**：Console → Spend limits（`platform.claude.com/spending/spend-limits`）可以設比 tier 上限低的自訂上限。碰到自訂上限回 HTTP 400 `invalid_request_error`；碰到 tier 上限回 429 `enforced_spend_limit_reached`。每月 1 日 00:00 UTC 重置。https://platform.claude.com/docs/en/api/rate-limits
- **Workspace 上限**：同一頁的 Workspace limits 可以替單一 workspace 設月上限，不能高過組織上限。key 可以只屬於一個 workspace（「Developer API keys are scoped to one workspace or to the organization」）。https://platform.claude.com/docs/en/manage-claude/workspaces
- **和附送額度的關係**：「Usage paid with credits counts toward your organization's monthly spend cap」。上限在每月 1 日重置，附送額度則跟著帳單週期，兩者的週期不同。
- **建議（推論）**：組織不儲值、不開 auto-reload；另開 workspace「BAT credits」並設月上限（例如等於附送額度），BAT 用的 key 只發給這個 workspace。這樣即使互動式 claude 誤用了 key，也只會在這個 workspace 的上限內被擋下。

### 二、BAT 設計建議（讀程式，未改）

#### 現況（與設計有關的既有行為）

- `PtyManager.buildPtyEnv`（`electron/pty-manager.ts:704`）的組裝順序：`inheritedEnv()` → `agyOscEnv` → `customEnv` → locale → BAT 固定值 → `helperEnv`。`inheritedEnv` 只去掉 BUG-239 的 12 個名稱（`electron/claude-session-env.ts`），**`ANTHROPIC_API_KEY`／`ANTHROPIC_AUTH_TOKEN` 會原樣繼承**。⇒ 如果使用者把 key 設成系統或使用者環境變數，所有分頁、塔台、Worker、面板（`sdkSpawnEnv` 也是繼承 `process.env`）都會改用 key，互動式分頁還會跳出詢問。既有風險，在此記錄。
- `customEnv` 是 renderer 每次建立分頁時，由 `mergeEnvVars(settings.globalEnvVars, workspace.envVars)` 算出來的（`src/components/WorkspaceView.tsx`，多處）。工作區／全域環境變數**明文**存在 settings 與工作區存檔，而且會套用到該工作區**每個** renderer 建立的分頁（手動、塔台）。helper 派工的 Worker 不會套用：主行程完全不讀 `envVars`（`electron/` 底下 grep 為 0）。⇒ **不能**拿工作區環境變數放 key：明文、範圍太大、而且只有部分分頁拿得到。
- Terminal Server：主行程把 env 經 IPC 送給 server（`buildServerPtyEnv`，`electron/terminal-server/server.ts:80`），只在記憶體。registry（`pty-registry.ts`）只存 pid／cwd 等，不存 env。recovery 重建同樣走 `buildPtyEnv`。
- 片段：`Snippet`（`electron/snippet-db.ts`）的 `action` 是 `clipboard`／`terminal`／`agent`／`edit`，存在 `<userData>/snippets.json`。所有 `snippet:*` channel 一律在本機（`path-aware-channels.ts`：ALWAYS_LOCAL）。雙擊的分派在 `SnippetPanel.tsx` 的 `handleDoubleClick`；不認得的 action 會開編輯視窗（舊版讀到新 action 時是安全的）。
- 分頁上已經有可以持久化的角色欄位範例：`launchRole: 'tower'`（`WorkspaceView.tsx` `startClaudeCliPty`、`handleAddAgent`）。
- 加密保存：`electron/remote/secrets.ts` 的 `writeSecretFile`／`readSecretFile`（safeStorage async，T0785）。**Linux 沒有 keyring 時會退回 `PlaintextStrategy`**。
- 遮罩：`redactTerminalSecrets`（`src/lib/terminal-output-redaction.ts:72`）的 `sk` 樣式要求前綴後面接 20 個以上的字元。claude 詢問畫面的「金鑰前綴...＋最後 20 碼」因為中間有 `...`，**不會被遮**（缺口）。縮圖預覽（`thumbnail-preview.ts`）不經遮罩。

#### A. API 額度模式分頁

- **定位（依實測修正）**：API 模式分頁是**shell 分頁**，用來跑 `claude -p`、腳本、Batches。它不是互動式 claude 分頁：互動式帶 key 不扣附送額度，又會把 key 片段寫進設定、印在畫面上。
  - 「+」選單「終端 ▸」裡加一項「終端（API 額度）」。
  - 第一版**不提供**「Claude CLI（API 額度）」。
  - 「以 API 額度模式開啟 Claude Agent 面板」另列為 A2（見下）。
- **資料**：`TerminalInstance.creditMode?: 'api'`（`src/types/index.ts`；只存旗標，絕不存 key），跟著工作區一起存。判斷與標示的唯一實作放在新檔 `src/lib/credit-mode.ts`。
- **注入**：
  - renderer 在 `pty:create`／`pty:restart` 的選項帶 `creditMode: 'api'`，**不帶 key**。
  - 主行程 `electron/handlers/pty.ts` 驗證旗標後交給 `PtyManager.create`。`PtyEnvSpec`（`pty-manager.ts`）多一個 `creditMode`，`PtyInstance` 跟著記錄。
  - `buildPtyEnv` 在 `customEnv`／locale 之後、`helperEnv` 之前展開 `deps.apiCreditEnv?.()`，內容是 `{ ANTHROPIC_API_KEY }`，key 由主行程從加密存檔讀出。同時刪掉繼承來的 `ANTHROPIC_AUTH_TOKEN`，因為它的優先順序比 key 高，會讓 key 失效。
  - 沒有 `creditMode` 的 PTY：spread 的是 `{}`，env 逐字不變。
  - ⏻ 重啟走 `restart`，會沿用 instance 的 spec。recovery 重建同樣走 `buildPtyEnv`，也會保留。
  - BAT 重開、Terminal Server 還活著：shell 本身的 env 還在。主行程這邊由 renderer 在 `pty:restart` 時再帶一次旗標（照 T0951 `holdInputUntilLaunch` 的做法加進 opts），或比照 `WorkerLaunchPersistence`，以「旗標＋pid」存檔、同 pid 才還原。
- **key 不存在或無法解密時**：不建立分頁（回錯誤），不退回成一般分頁，免得使用者以為在扣 API 額度。
- **遠端 profile 第一版不支援**：在遠端視窗裡，入口停用並說明原因。主行程收到 proxied 的 `pty:create` 帶 `creditMode` 時一律拒絕（`API_MODE_LOCAL_ONLY`），不把 key 送到遠端主機。headless 的 `buildHeadlessHelperEnv` 不動。
- **標示**：縮圖與分頁標題加「API」徽章（固定顏色），標題後綴用 `setAutoTitle`（使用者改過名就不動）。工作區列表可另外加數量。
- **分頁裡打 `claude`（互動式）時**：BAT 不攔截，但第一次在 API 分頁啟動時顯示一次說明：「互動式 claude 不扣附送額度；詢問時請選 No（繼續扣訂閱）。選 Yes 會把 key 最後 20 碼寫進 `.claude.json`」。可以用 T1097 `ClaudeTrustPromptWatcher` 的唯讀比對方式偵測「Detected a custom API key」，只顯示提示、不寫 PTY。
- **BAT MCP、hooks、session 名稱**：只改 env，不改啟動參數，所以 `buildBatMcpLaunchArgs`（`--mcp-config=`、`--settings=`、`--name=`）都不受影響。
- **相關修正（建議另開小單 W0）**：`redactTerminalSecrets` 補上「金鑰前綴...＋末碼」的樣式；API 分頁的縮圖預覽也經過遮罩，或在偵測到詢問畫面時暫停更新預覽。
- **A2：Claude Agent 面板的 API 模式**：`sdkSpawnEnv`（`electron/claude-agent-manager.ts:178`）多一個選項 `apiKey`，只放進 SDK spawn 的 `options.env`，比照 T0814 的 `ELECTRON_RUN_AS_NODE`，絕不寫全域 `process.env`。面板標頭顯示 `accountInfo().apiKeySource`。SDK 帶 key 屬於額度涵蓋範圍（外部資料＋推論），而且面板是可對話的介面，是「想互動又要扣附送額度」最合適的形式。上線前先用 A-n1 對帳確認。

#### B. 片段指定 API 模式並開新分頁

- **資料**：`SnippetAction` 加 `'api-tab'`（`electron/snippet-db.ts` 的型別、`CreateSnippetInput`，以及編輯視窗的選項）。舊版 BAT 讀到不認得的 action 會開編輯視窗，不會誤送。
- **流程**：雙擊 → 在目前工作區 `workspaceStore.addTerminal(ws, undefined, { creditMode: 'api' })` → `createPtyWithReplay(...)` 帶 `creditMode` 與 `holdInputUntilLaunch` → 經 `sendLaunchCommand`（`src/lib/launch-command.ts`，T0951）寫入片段內容＋Enter。
- **和現有「貼到目前分頁」的差異**：絕不寫進目前分頁；一定開新的 API 分頁；走 launch command 的保留路徑，PTY 建好前使用者打的字不會插進命令中間；忽略 `autoExecute` 設定，一定執行（或另設一個勾選）。
- 片段內容如果是 `claude` 但沒有 `-p`，在編輯視窗提示「互動式 claude 不扣附送額度」。
- 遠端視窗：同 A，停用並說明原因。

#### C. 重複／批次工作的快捷

| 工作 | 建議形態 | 原因 | 估計花費（推論，照單價） |
|---|---|---|---|
| PLAN-067 週清查：日誌預篩（找錯誤樣式、分類） | Message Batches＋Haiku 5.5 | 純文字、不需要工具、可以等；Batches 半價；每段切在 100k token 以內，避免 Haiku 5.5 的長提示單價 | 每週 50 萬 token 輸入約 USD 0.03 |
| 更版重點初稿（讀 git log、CHANGELOG、工單） | `claude -p`＋Sonnet 5.5，`--output-format json` | 需要讀檔與 git，要用工具 | 每次約 8 萬輸入／3 千輸出，約 USD 0.2 |
| 批次摘要（歸檔工單、決策日誌、研究文件） | Message Batches＋Sonnet 5.5（重要的）或 Haiku 5.5 | 筆數多、彼此獨立 | 50 份 × 8k token：Sonnet 約 USD 0.4、Haiku 約 USD 0.02 |

- **`claude -p` 形態**：就是 B 的片段（分類「API 批次」）。結果直接看分頁輸出；`--output-format json` 時，BAT 可以顯示 `total_cost_usd` 與 `apiKeySource`（`apiKeySource` 不是 `ANTHROPIC_API_KEY`／`apiKeyHelper` 時以紅字警告）。不需要新 IPC。
- **Batches 形態**：新增 helper 腳本（例如 `scripts/bat-batch.mjs`，要加進 `serverBundleHelperScripts` 與 `build.extraResources` 的 scripts 清單），在 API 分頁裡執行。
  - 輸入：一個 jsonl 或一個資料夾，每檔一筆。
  - 輸出：工作區內的 `_api-batches/<時間>/results.jsonl`＋摘要 md。
  - 輪詢的間隔放寬（M4 實測 1 筆約 65 秒；官方說多數在 1 小時內）。
  - key 只從 env 讀。BAT 主行程不必直接呼叫 API。
- **第一版只做「片段＋`claude -p`」**，Batches runner 放在第二階段。

#### D. 工作區預設 API 模式

- **資料**：`Workspace.defaultCreditMode?: 'api'`（`src/types/index.ts`），入口在 `WorkspaceEnvDialog.tsx`，查找邏輯放在 `src/lib/credit-mode.ts`（不要寫進 consumer）。
- **只影響這個工作區裡「+」選單手動開的一般終端**，以及片段的預設 action：預設會勾選「API 額度」，使用者仍可取消。
- **一律不受影響**：
  - 「以塔台開啟 Claude／Antigravity」（`launchRole: 'tower'`）
  - helper 派工（主行程不讀工作區，天生不受影響）
  - 面板「▶ 執行」派工（`src/utils/control-tower-launch.ts`，要在程式裡明確排除）
  - Claude CLI 等 agent 分頁
  - 還原已存的分頁（以分頁自己的 `creditMode` 為準）
- **理由**：塔台與 Worker 是互動式 claude，帶 key 不扣附送額度，還會在每個 Worker 跳出詢問，卡住 yolo 派工。
- **風險**：如果之後把 D 擴大到 agent 分頁，就會違反原則 1。建議加 source guard 測試，鎖住派工路徑不讀 `defaultCreditMode`。

#### E. key 存放比較（U-236）

| 方式 | 安全性 | 遠端 profile | 使用者操作 | 和 `--settings` 的衝突 | 適用範圍 |
|---|---|---|---|---|---|
| ① safeStorage 加密保存（`secrets.ts`），主行程 spawn 時注入 env | 磁碟上是 DPAPI／Keychain 密文。key 會出現在該分頁的 process env：分頁裡的所有程式（含 claude 的 Bash 工具、MCP、hook）都讀得到。Linux 沒有 keyring 時會退成明文，**要拒絕存檔** | 第一版不送（要另外設計加密傳送＋只存在記憶體） | 在 Settings 貼一次；可清除、可更換；可用免費的 `GET /v1/models` 測試 | 沒有（只改 env） | `claude -p`、SDK 面板、腳本、Batches 都能用 |
| ② 只存 `apiKeyHelper` 指令（例如密碼管理器的 CLI） | BAT 不碰 key；key 不在 env 裡。指令字串明文存檔，但它不是機密 | helper 在 claude 所在的主機執行，遠端只要有同一個指令就能用 | 使用者要自己準備指令（例如 `op read …`） | **有**：一定要經 settings。使用者在自訂參數放 `--settings` 會讓 BAT hooks 不注入（`userSettingsArgReason`，`bat-mcp-launch.ts:136`）；BAT 要自己合併成另一份 `claude-settings-api.json`（hooks＋`apiKeyHelper`），而且使用者 settings 裡的 helper 會影響**所有**分頁 | 只有 claude（`-p`、面板）；`curl`／Batches 腳本用不到 |
| ③ 只存外部環境變數名稱 | key 在使用者或系統 env 裡，**所有**程式、所有 BAT 分頁都會繼承（就是上面記錄的既有風險）；換成非標準名稱可以避免 claude 誤用，但仍然人人讀得到 | 遠端主機要自己設 | 使用者要自己設環境變數 | 沒有 | 全部 |

- **推薦 ①**：作為預設實作，並且**拒絕在明文退回模式下存檔**。②「進階：用指令取得 key」放第二階段，只用在 SDK 面板與 `-p`，由 BAT 合併成自己的 settings 檔。
- **不推薦 ③**。
- 目前的 A-48 key 檔（明文、目錄 ACL）只給這次研究用。BAT 做好 ① 之後，建議使用者刪掉這個檔（A-n3）。

#### F. 必守原則逐條檢查

1. **預設零變化**：做得到。沒有 `creditMode` 時 `buildPtyEnv` 只 spread `{}`，命令與 `sdkSpawnEnv` 都不變。要加 source guard 測試：沒有旗標時 env 逐字相同，派工路徑不讀 `defaultCreditMode`。**補充**：繼承來的 `ANTHROPIC_API_KEY` 是既有的漏口，不在「零變化」能防的範圍。建議只在主行程偵測到時提示一次，不要改成自動去掉，否則會改變現有使用者的行為。
2. **key 不外洩**：主行程讀 key、只放進該 PTY 或 SDK 的 env，renderer、IPC 參數、日誌（只記 `creditMode=api`）、命令列都看不到 key；遠端不送。**實測發現有衝突**：互動式 claude 會把 key 最後 20 碼寫進 `.claude.json`、印在畫面上；遮罩規則也有缺口。**修正建議**：原則 2 補一句「BAT 不啟動帶 key 的互動式 claude；分頁內的詢問畫面要遮罩」，並開 W0 修遮罩。另外要寫明：key 會在該分頁的 process env 裡，同一個使用者的其他程式讀得到，這是 env 注入方式本來就有的限制。
3. **看得出來**：縮圖／標題的「API」徽章；面板標頭顯示 `apiKeySource`；`-p` json 輸出的 `apiKeySource` 警告。
4. **用完就停**：BAT 不碰帳單設定。**修正建議**：實測 M6 互動式帶 key 沒被擋，所以「用完就停」要靠「組織不儲值、不開 auto-reload、專用 workspace 設上限」才成立，原則 4 要把這一點寫成使用者要做的設定（A-n2）。
5. **公開 repo**：測試的假 key 在執行時組字串，不在原始碼裡寫出完整的金鑰樣式；本工單不含 key、組織名稱、家目錄。

### 建議的實作工單拆法與順序

1. **W0（小）**：`redactTerminalSecrets` 補「金鑰前綴...＋末碼」的樣式，並加測試；主行程偵測到繼承的 `ANTHROPIC_API_KEY`／`ANTHROPIC_AUTH_TOKEN` 時，提示一次（只記名稱）。
2. **W1**：key 存放 ①。主行程 `api-credit-key` 模組（safeStorage、拒絕明文退回）、Settings 介面（貼上、清除、`GET /v1/models` 測試）、只給主行程用的 `apiCreditEnv()`，key 不經 renderer。
3. **W2**：A 的 API 模式終端分頁（`creditMode`、`pty:create`／`restart`、`buildPtyEnv`、徽章、遠端拒絕、互動式詢問提示）。
4. **W3**：B 的片段 `api-tab`。
5. **W4**：D 的工作區預設（含派工路徑的 source guard）。
6. **W5**：A2 的 Claude Agent 面板 API 模式（`sdkSpawnEnv` 的 `apiKey`、`apiKeySource` 顯示）。上線前要先完成 A-n1 對帳。
7. **W6**：C 的 Batches runner（helper 腳本＋結果檔），等 W2、W3 用過一段時間再做。

另外，W2 起每張單都要把細節寫進 `docs/agent-guide/<主題>.md`，CLAUDE.md 只寫摘要（T0595）。

### 要使用者做的事（A-n）

- **A-n1（對帳，重要）**：到 Console → Usage／Credits 查 2026-12-20 05:49～05:53 UTC（13:49～13:53 UTC+8），應該有約 9 次 Haiku 5.5 請求。請確認：
  - (a) M1、M2、M3、M4 是否從附送額度扣；
  - (b) **M6 互動式那一次（05:51:33～05:52:02 UTC）扣了哪裡**：附送額度、儲值額度，或沒出現；
  - (c) 組織有沒有儲值餘額或開 auto-reload。
  (b) 的結果決定 A2 能不能做，也決定原則 4 怎麼修。
- **A-n2（建議）**：組織不儲值、關閉 auto-reload；另開一個 workspace 設月上限，改發一把只屬於這個 workspace 的 key。
- **A-n3（之後）**：W1 完成、把 key 存進 BAT 後，刪除 `%LOCALAPPDATA%/bat-plan078/anthropic-api-key.txt`；如果擔心外洩，可以在 Console 換一把 key。

### 修改的檔案

- 只有本工單檔。產品檔、使用者的 Claude 設定都沒動。

### 驗證

- **「一」的 1～4**：都有答案，每項標了實測、外部資料或推論。
- **實測**：約 9 次請求、估計約 USD 0.012，時間點列在實測紀錄表。
- **「二」的 1～6**：都有設計建議，並指到具體檔案和函式。
- **金鑰樣式 grep**：本工單檔命中 2 處，都是塔台寫的規則文字（frontmatter memory_overrides 第 28 行、驗收條件第 117 行），不是 key；Worker 寫的內容命中 0 處。另外確認過工單沒有出現 key 的任何片段。
- **暫存目錄**：13:52:24 已刪除 `%TEMP%/bat-t1146/`。
- **git status**：收單前只有本工單檔變更。

### 遭遇問題

- 第一次互動實測的比對字串沒中（畫面文字去掉 ANSI 後空白也沒了），結果選到預設的 No。這一次沒有送出請求，反而多量到「拒用」的行為；修正比對字串後重跑。
- web-fetch 子代理沒找到 settings-reference 頁裡的 `apiKeyHelper` 條目（頁面太長）。helper 失敗時會不會退回訂閱，仍然是**未確認**。
- 預期產出標成「給人看」的是本工單回報區，檔案在 `_ct-workorders/` 底下（不是 `research/`），不符合 `deliverables` 的路徑規則，所以 frontmatter 沒寫 `deliverables`。

### 子代理與 Workflow 使用

| 種類 | 數量 | 用途 | 唯讀（怎麼保證） | tokens | 備註 |
|---|---|---|---|---|---|
| 子代理（Agent 工具，web-fetch） | 1（續問 1 次） | 讀官方文件（驗證、額度、settings、headless、rate limits、batches、workspaces） | 是（web-fetch 型別只有 WebFetch 工具） | 152,573（第一次，工具回報）；續問的部分工具沒顯示 | 主 agent 以 CLI 執行檔的靜態分析與實測抽查了 `apiKeySource`、互動詢問兩項 |

### 互動紀錄

- [13:4x，讀到時沒取系統時間；早於 13:48:16 的 M0] 📥 塔台補充（執行中 #1）於〈實測前檢查 key 檔〉讀到 → key 檔是塔台先建好的空檔；照規定只檢查長度（0），視同還沒備妥，先完成文件、程式與無 key 實測。
- [13:48:25 提問／13:48:57 答覆] Q-1：key 檔是空的，帶 key 的實測要等還是改 A-n → A（塔台）：使用者已在 13:47 貼好 key（A-48 完成，D971），再檢查長度後照限制實測；互動模式做不到就寫 A-n → Action：13:49 檢查長度 > 0、單行、前綴正確（沒印內容），跑 M1～M8；互動模式用暫存 config 做到了，不用寫成 A-n。

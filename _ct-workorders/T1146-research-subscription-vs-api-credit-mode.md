---
schema_version: 1
schema_kind: workorder
id: T1146
title: "研究：訂閱額度與 API 額度怎麼確實區分（含小量實測），並設計 BAT「API 額度模式」（API 分頁、片段開新分頁、批次快捷、工作區預設、key 存放比較）"
type: research
status: IN_PROGRESS
repo: better-agent-terminal
project: maintenance
priority: P2
sizing: M
created_at: "2026-12-20T13:40:29+0800"
started_at: "2026-12-20T13:42:12+0800"
updated_at: "2026-12-20T13:48:25+0800"
tower_question: open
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
- **狀態**：IN_PROGRESS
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

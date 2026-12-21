---
schema_version: 1
schema_kind: workorder
id: T1164
title: "研究：Worker 改用 API 額度（派工後不需對話）——claude -p／Agent SDK 跑 ct-exec 的可行性、BAT／CT 機制影響、每張工單成本估算"
type: research
status: IN_PROGRESS
repo: better-agent-terminal
project: maintenance
priority: P2
sizing: M
created_at: "2026-12-21T08:59:31+0800"
started_at: "2026-12-21T09:00:51+0800"
updated_at: "2026-12-21T09:00:51+0800"
depends_on: []
related:
  - "PLAN-078（DONE，D1028）；T1146（D972：互動式 claude 不在附送額度範圍）；D1036（U-257：A）"
affects_files:
  - _ct-workorders/T1164-research-api-credit-worker.md
renew_count: 0
interaction:
  mode_hint: yolo
  interactive: false
  intervention_type: context-dependent
memory_overrides:
  - "🔴 研究工單：不改產品程式與設定（`src/`、`electron/`、`scripts/`、`native/`、`build/`、`docs/`、`tools/`、`package.json`、lock、CLAUDE.md 等一律不改）。只寫本工單檔；實測用的暫存 repo、腳本、輸出放 repo 外（`%TEMP%/bat-t1164/`），不 commit，收單前刪掉。"
  - "🔴 不用 API key：本機沒有 A-48 的 key 檔，BAT 存的 key 是加密的，不得設法取出、不得找別的 key。需要真的扣 API 額度才能確認的事，寫成 A-n 步驟草稿（在 BAT「終端（API 額度）」分頁由使用者自己跑，Git Bash 寫法 `\"${BAT_HELPER_NODE:-node}\" …`，附預估花費上限）交塔台。"
  - "🔴 實測只用訂閱登入、Haiku 5.5（`claude-haiku-5-5`）、`claude -p`，在暫存 git repo（`%TEMP%/bat-t1164/repo`，內放假工單 `_ct-workorders/T9001-*.md`）執行，合計 ≤ 10 次 `claude -p`、每次 `--max-turns` 自己設上限。不得在本 repo 跑 `/ct-exec`、不得改真的工單。不改使用者的 Claude 設定（`<使用者資料夾>/.claude*`）；需要改設定才能測的，寫成 A-n 草稿。"
  - "🔴 不碰使用者正在用的 BAT：不得啟動、結束、重裝安裝版或它的 Terminal Server，不讀寫它的 userData；不得讀、印、寫任何 `BAT_REMOTE_TOKEN` 值；不得用本分頁的 BAT 權杖對其他分頁送 hook 回報或 notify（只讀程式碼判斷 hook 在 `-p` 模式下會不會觸發；要實測 hook 就在暫存 repo 用一支只寫本機檔的測試 hook，不接 BAT）。"
  - "🔴 Git：只 commit 本工單檔（`git add <明確路徑>`，不用 `-A` / `.`）。禁止 `git stash`（含 `git stash list`）/ `git reset` / `git checkout -- <path>` / `git restore`（L138）。"
  - "公開 repo（D176）：回報區不寫真名、帳號、組織名稱、家目錄路徑（寫 `<使用者資料夾>`），不寫任何 key 片段、session JSONL 的對話內容。"
  - "實測、外部資料（附官方 URL）、程式碼查證（附 `檔案:行`）、推論四者分開標示。"
---

# T1164 — 研究：Worker 改用 API 額度

## 元資料

- **工單編號**：T1164
- **類型**：research
- **狀態**：IN_PROGRESS
- **優先級**：P2
- **對應**：PLAN-078 後續（D1036，U-257：A）
- **建立時間**：2026-12-21 08:59 (UTC+8)

## 背景

使用者問：Worker 接到 `ct-exec T####` 之後不需要對話，能不能改扣 API 額度？

塔台目前的理解（待本單查證）：
- BAT 派工開的是**互動式** claude 分頁（`claude … "/ct-exec T####"`，全螢幕 TUI），不是 `claude -p`。
- T1146（D972）：官方說訂閱附送的 API 額度涵蓋 `claude -p`（用連結組織的 key）與 Agent SDK，不涵蓋互動式 Claude Code；互動式遇到 env 的 key 會詢問並把末 20 碼寫進 `.claude.json`。
- PLAN-078 原則 1：塔台、agent 分頁、所有派工一律扣訂閱（`docs/agent-guide/api-credit-mode.md`「必守原則」，W4 source guard）。
- 所以「API 額度 Worker」要換執行形式（`claude -p` 或 Agent SDK），而現有的 Worker 機制（啟動確認、blocked 偵測、問塔台、通知、回收、hooks、session id）都建立在互動式分頁上。

## 研究目標

判斷「Worker 改用 API 額度」值不值得做、怎麼做最安全，產出可拆成實作工單的建議與成本估算。**本單不改產品。**

## 研究問題

### Q1 計費範圍（外部資料，附官方 URL）
- 再確認：BAT 分頁裡由使用者 key 執行的 `claude -p`、Agent SDK（BAT Claude Agent 面板）算不算附送額度；官方「IDE 擴充、桌面 app 啟動的 Claude Code 即使 `-p` 也不算」這條對 BAT 這種終端程式有沒有影響。查不到明確說法就寫「未知」，不要推論成結論。
- 額度用完時的行為（停 / 改扣）與使用者要怎麼設上限（A-50 已做的 workspace 月上限是否足夠）。

### Q2 `claude -p` 能不能跑完一張 ct-exec 工單
- `claude -p "/ct-exec T####"`：skill / slash command 在 `-p` 能不能被叫到（實測：暫存 repo＋假工單＋Haiku）。
- 權限：目前 yolo Worker 用什麼權限模式（查 BAT 派工命令組裝與 agent 自訂參數的程式碼，附 `檔案:行`）；`-p` 下要用哪個 `--permission-mode` / 允許清單，遇到沒允許的工具會怎樣（停下？略過？結束？）。
- 長時間執行：`--max-turns`、逾時、輸出格式（`text` / `stream-json`）、執行中能不能在分頁看到進度；有沒有每次執行的花費上限參數（例如 `--max-budget-usd`，查 `claude --help` 與官方文件，沒有就寫沒有）。
- 中途要問人時（ct-exec 研究模式提問、yolo `--ask` 問塔台、需要使用者決定）`-p` 怎麼辦。

### Q3 BAT／CT 機制逐項影響（程式碼查證＋必要時小實測）

逐項填表：現行互動式 Worker 怎麼運作（`檔案:行`）→ 改成 `claude -p`（或 SDK）後還成不成立 → 要改什麼。至少涵蓋：
- 派工命令組裝（`createAgentPromptCommandBuilder`、`buildBatMcpLaunchArgs`、`withBatMcpLaunchArgs` 的 source guard）、session 名稱 `--name`
- BAT hooks 注入（`--settings=<…>/claude-settings.json`）在 `-p` 會不會觸發：`SessionStart`（`--wait-started`、`agentStarted`、`claudeSessionId`）、`Stop`、權限類 hook（blocked 偵測）
- `bat-notify.mjs --submit`、`--ask` / `--wait-answer`（Worker 經 bash 呼叫，理論上不受影響，確認權杖與 `BAT_TOWER_TERMINAL_ID` 綁定）
- `--close-worker` 歸屬（`customEnv.BAT_TOWER_TERMINAL_ID`）、`worker_auto_close`
- `--isolation worktree`、BAT MCP 注入、notify-hold、Worker 分頁 ⚠️ / ✓ 標記、縮圖預覽
- CT 端：`ct-exec` 有沒有假設互動式（例如結尾等待、`/exit`、session id 讀法）、塔台收單補記 session id、`*insights sessions` 能不能統計 `-p` 的 session
- PLAN-078 原則 1～5 與既有 source guard：哪些要放寬、怎麼放寬才不讓沒指定的派工改扣 API

### Q4 方案比較
至少比較：
- (a) BAT 派工多一個選項，在 API 額度分頁以 `claude -p` 跑 Worker
- (b) 以 Agent SDK 跑（沿用 W5 Claude Agent 面板 API 模式，或面板「▶ 執行」派工）
- (c) 不改 BAT，只寫使用說明：使用者自己在 API 分頁跑 `claude -p`（列出會失去哪些機制）
- (d) 其他你查到更好的做法

每個方案：要改哪裡、會失去或要補的機制、BAT ↔ CT 契約要不要改（要改就列出要跟 CT 塔台協調的點）、風險、工作量。

### Q5 成本估算
- 用 `ct-insights` 的 session 用量腳本（`<使用者資料夾>/.claude/skills/ct-insights/scripts/ct-session-stats.py`，用法見 `ct-insights/references/analysis-rules.md` § Session 用量統計；只讀、只取數字）統計本專案近期 Worker 每張工單的 token（輸入 / 快取讀寫 / 輸出），分工單類型（研究、實作、合併、文件）列中位數與 P90。
- 以 `src/lib/model-pricing.ts` 的價格換算成 USD（Opus 5.5 / Sonnet 5.5 / Haiku 5.5 三種），與附送額度（Max USD 100 / Ultra USD 200）比較：一期大約能跑幾張。
- 哪些工單類型適合 API 額度（建議清單），哪些不適合。

### Q6 建議
- 推薦方案與理由；要不要做（也可以結論「不值得做」）。
- 若要做：拆成 W 工單（範圍、相依、驗收要點）；工單 frontmatter／派工參數的契約草案（要 CT 配合的部分標明）；安全護欄（沒指定的派工逐字不變、沒有 key 不退回訂閱、每張工單花費上限）。
- 需要使用者真的用 API key 跑才能確認的事 → A-n 步驟草稿（含預估花費上限）。

## 驗收條件

- [ ] Q1～Q6 都有回答；每個結論標明是實測 / 外部資料（URL）/ 程式碼（`檔案:行`）/ 推論
- [ ] Q3 有逐項表格
- [ ] Q5 有數字（中位數、P90、三種模型 USD）與資料來源範圍（工單區間、session 數）
- [ ] 實測 ≤ 10 次 `claude -p`，回報區列出每次的目的與結果；暫存目錄已刪
- [ ] 只 commit 本工單檔；回報區通過 D176 檢查（無真名、家目錄、key 片段）

## 回報區

（Worker 填寫）

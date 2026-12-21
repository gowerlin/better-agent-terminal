---
schema_version: 1
schema_kind: workorder
id: T1164
title: "研究：Worker 改用 API 額度（派工後不需對話）——claude -p／Agent SDK 跑 ct-exec 的可行性、BAT／CT 機制影響、每張工單成本估算"
type: research
status: DONE
repo: better-agent-terminal
project: maintenance
priority: P2
sizing: M
created_at: "2026-12-21T08:59:31+0800"
started_at: "2026-12-21T09:00:51+0800"
updated_at: "2026-12-21T09:12:54+0800"
completed_at: "2026-12-21T09:12:54+0800"
session_ids:
  - "31a94259-76a4-416d-9248-bcfa9cf1294a"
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
- **狀態**：DONE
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

## 塔台補充（執行中 #1）

> 2026-12-21 09:03 (UTC+8)，使用者指示：「若須 CT 配合比較好控制也可通知 CT 塔台」。範圍與驗收不變，只擴大 Q4 / Q6 可考慮的設計空間。

- Q4 / Q6 不必限於 BAT 單邊的方案。若由 CT 配合更好控制（例：工單 frontmatter 標記要用 API 額度、塔台派工時才帶對應參數、每張工單花費上限由工單決定、`ct-exec` 在 `-p` 模式下的行為調整、收單時記錄花費），可以列為推薦方案的一部分。
- Q6 請另列一節〈要 CT 配合的事〉：每點寫出 CT 要改的位置（skill／reference 名稱即可，不必查 CT 原始碼行號）、BAT 對應的契約欄位或參數草案、兩邊的先後順序與相容規則（舊 CT／舊 BAT 時的行為）。
- 🔴 Worker 不直接聯絡 CT 塔台（不跨 session 傳訊、不寫 `_reply-*.md`）；由本塔台收單後依結論決定是否通知 CT 塔台。

## 塔台補充（執行中 #2）

> 2026-12-21 09:05 (UTC+8)，使用者補充想要的方向：「讓 CT 塔台判斷，若可用且 API 尚有免費額度，可指派 Worker 使用」。範圍與驗收不變；Q4 / Q6 的推薦方案請以這個方向為主要候選來評估（評估後認為不可行或不划算也可以這樣結論，寫明理由）。

請在 Q4 / Q6（必要時 Q1）多回答：

1. **「可用」怎麼判斷**：CT 塔台派工前能從哪裡得知 ① BAT 支援 API 額度 Worker（版本／能力旗標，例 `bat_whoami` 多一個欄位）② 使用者已存 key ③ 這張工單適合（類型、預估大小、是否需要互動）。列出每一項的資料來源與缺少時的處置。
2. **「尚有免費額度」怎麼判斷**（這是關鍵，請優先查）：
   - Anthropic 有沒有可程式查詢「訂閱附送額度剩餘量」的方式（API、Admin API 的 usage／cost 報表需要什麼 key、能不能分辨附送額度與儲值）——外部資料附官方 URL；查不到就寫「沒有」。
   - 查不到時的替代：BAT 自己累計 API 模式的花費（`claude -p` `total_cost_usd`、`bat-batch` `meta.json`、面板 query 用量）對照使用者設的每期預算與週期起算日；估計誤差與已知漏記（使用者在 API 分頁手動跑的、別台電腦用同一把 key 的）。
   - 免費額度每期作廢：是否值得「期末前優先用掉」的策略，以及怎麼避免超用到付費儲值（A-50 的 workspace 月上限是否就是最後防線）。
3. **額度中途用完**：Worker 跑到一半 API 回額度不足時會怎樣（`-p` 結束碼、錯誤訊息）、工單停在什麼狀態、CT 塔台怎麼接手（例：判定改用訂閱重派——這是 CT 塔台**明示**的決定，不是 BAT 靜默退回訂閱；PLAN-078 原則「用完就停、不退回」對 BAT 仍成立）。
4. **CT 判斷規則草案**：寫成 CT 塔台可以照做的條件表（可用＋有額度＋工單適合 → 派 API Worker；否則 → 照舊訂閱 Worker），並標明哪些要 CT 改（放進〈要 CT 配合的事〉）、哪些是 BAT 要提供的資訊。

## 回報區

### 結論摘要

- **可行，建議做，但只當「塔台明示選用」的選項，不是預設。** `claude -p "/ct-exec T####"` 在 `-p` 能跑完整張工單（實測 r1：skill 展開、landing、改檔、commit、`session_ids`、DONE 全部照常），BAT 的派工（先開 shell 再打命令）、hooks、notify、`--close-worker`、worktree、session id、JSONL 統計大多不用改。
- **最大的坑：`-p` 的結束碼不代表工單完成。** 權限被拒（r2）、要問使用者（r5）時 `claude` 都是 exit 0、`subtype: success`，但工單停在 PENDING／IN_PROGRESS 且沒有通知塔台；`--max-turns`、`--max-budget-usd` 用完（r3、r4）是 exit 1，工單也沒收尾。⇒ 一定要有 BAT 的包裝程式在 `-p` 結束後檢查工單狀態並代為通知。
- **「尚有免費額度」沒有官方 API 可查**（外部資料，見 Q1-e／Q6-2）：Admin API 只回歷史成本、分不出附送與儲值，個人帳號也建不了 Admin key。⇒ 只能靠 BAT 自己記帳（估計值）＋使用者設定的本期預算，最後防線是 Console workspace 月上限＋每張工單 `--max-budget-usd`。
- **推薦方案 (a′)**：BAT 派工多 `--credit api`，在 API 額度分頁以 BAT 包裝程式跑 `claude -p`；CT 塔台依 `bat_whoami` 回報的能力與剩餘預算、工單類型決定要不要用。拆成 BAT 3 張＋CT 1 張＋驗收 1 張（Q6）。
- **成本**（Q5，近 28 天 280 張工單）：Worker 每張工單中位數等價 Opus 5.5 USD 5.50（P90 13.76）、Sonnet 5.5 USD 2.75、Haiku 5.5 USD 0.20～1.00。Max 一期 USD 100 ≈ Opus 18 張／Sonnet 36 張；本專案一天約 10 張，所以附送額度只能吃掉一小部分，最適合合併單（中位數 Opus USD 2.30，60 張裡 59 張是合併）與文件單。

### Q1 計費範圍（外部資料）

| 問題 | 結論 | 來源 |
|---|---|---|
| a. 使用者 key 跑的 `claude -p` | **算**附送額度，條件是「自己執行、用連結組織發的 API key」（"API credits cover `claude -p` and the Claude Agent SDK when you run them yourself with an API key"）。用訂閱登入跑 `-p` 則扣方案用量，不扣額度 | 外部：https://support.claude.com/en/articles/17154008-monthly-api-credits-for-max-ultra-and-team-plans |
| b. Agent SDK 帶 key | **算**，條件同上 | 同上 |
| c. 「IDE 擴充／桌面 app 啟動的即使 `-p` 也不算」 | 官方原文："Runs started by the Claude Code GitHub Action, an IDE extension or the Claude desktop app count as Claude Code usage"。**第三方終端程式（BAT）裡的 `claude -p` 官方沒寫、也沒說怎麼判定由誰啟動 → 未知**。〔推論〕照字面 "run them yourself" 較可能算，但沒有依據；實測 r1 init 的 `entrypoint` 是 `sdk-cli`（JSONL 102 筆都是），不是 IDE／desktop 的值 | 同上；實測 r1 |
| d. 互動式遇到 env key | 互動式「詢問一次並記住選擇」；`-p` 是 "the key is always used when present"，不詢問。優先序 `ANTHROPIC_AUTH_TOKEN` > `ANTHROPIC_API_KEY` > apiKeyHelper > … > 訂閱登入。末碼寫進 `.claude.json` 官方文件查不到（T1146 是實測） | 外部：https://code.claude.com/docs/en/authentication |
| e. 額度用完 | 有已購額度或 auto-reload → 接著扣那些；都沒有 → "API requests stop until your next monthly credits arrive"；"never charged to your Claude plan"。額度不累積、先扣月度再扣已購；每期跟著方案帳單日撥入（"New credits arrive shortly after your plan payment goes through"），不是每月 1 日 | 外部：同 Q1-a 的 URL |
| e. 上限 | Console 可設組織／workspace spend limit（`platform.claude.com/spending/spend-limits`）；達到自設上限回 HTTP 400 `invalid_request_error`，訊息開頭 "You have reached your specified (workspace) API usage limits"（Claude Code workspace 的上限可能回 429＋`retry-after`）；tier 月上限回 429 `enforced_spend_limit_reached`，到下月 1 日 00:00 UTC 恢復。設定後是否即時生效：**未知** | 外部：https://platform.claude.com/docs/en/api/rate-limits 、https://platform.claude.com/docs/en/api/errors |
| A-50 月上限夠不夠 | 〔推論〕是必要的最後防線，但不夠精準：① spend limit 以日曆月計（tier 上限明寫下月 1 日 UTC 重置；自設上限的週期官方沒寫），附送額度以帳單日起算，兩個週期錯開時可能在額度到期後、spend limit 還沒用完時扣到已購額度；② 組織沒有儲值、沒開 auto-reload 時，用完自然停，這才是真正不會付費的條件。建議同時：不儲值、不開 auto-reload、workspace 上限 ≤ 每期附送額度 | 推論 |

### Q2 `claude -p` 能不能跑完一張 ct-exec 工單

**實測紀錄**（訂閱登入、`claude-haiku-5-5`、CLI 2.1.345、暫存 repo `%TEMP%/bat-t1164/repo`＋假工單；子程序的 env 去掉了 `BAT_*`、`CT_*`、繼承的 `CLAUDE_CODE_*` 與 `ANTHROPIC_*`，所以不會碰到使用者的 BAT；合計 6 次 `claude -p`）：

| # | 目的 | 參數重點 | 結果 |
|---|---|---|---|
| r1 | `/ct-exec` 能否在 `-p` 跑完；hooks、JSONL、`--name`、session id | 不指定權限模式（init 顯示 `permissionMode: auto`，來自使用者自己的 Claude 預設）、`--max-turns 40`、`--max-budget-usd 1`、`stream-json --verbose --include-hook-events`、`--settings` 測試 hook、`--name` | ✅ exit 0、19 turns、47 s、`total_cost_usd` 0.028（訂閱下為估算）、`apiKeySource: none`。init 的 `slash_commands`／`skills` 都有 `ct-exec`，第一則使用者訊息就是展開後的 skill（沒經 Skill 工具）。工單 DONE、2 個 commit、frontmatter `session_ids` = init 的 `session_id`（Bash 子程序有 `CLAUDE_CODE_SESSION_ID`）。測試 hook：SessionStart、UserPromptSubmit、PreToolUse／PostToolUse（每個工具）、Stop、SessionEnd 都觸發，PermissionRequest、Notification 沒觸發（auto 全放行）。JSONL 有寫（`entrypoint: sdk-cli`）、`custom-title`／`agent-name` = `--name` 的值；`ct-session-stats.py` 以 ⓪ frontmatter 歸到 T9001（`conflict: true` 是因為測試用的名稱含 T1164，與 `-p` 無關） |
| r2 | 沒允許的工具會怎樣 | `--permission-mode dontAsk` | ⚠️ Bash／PowerShell／Write 被拒（result 的 `permission_denials` 列出），模型 7 turns 後自行結束：**exit 0、`subtype: success`、工單仍 PENDING、無 commit、無通知**。不中止、不停下等人 |
| r3 | 每次花費上限 | `--max-budget-usd 0.005` | exit 1、`subtype: error_max_budget_usd`、`terminal_reason: budget_exhausted`；實際 0.010（每 turn 後才檢查，會超出約一個 turn）。**訂閱登入下也生效**（以本機估算計）。工單 PENDING |
| r4 | turn 上限 | `--max-turns 3` | exit 1、`error_max_turns`；工單停在 IN_PROGRESS（未 commit），無通知 |
| r5 | 研究／ask 模式要問使用者 | `CT_MODE` 未設、工單要求使用者選 A／B、`--permission-prompts none`（移除 AskUserQuestion） | exit 0、`success`；最後一則訊息把問題寫給使用者後結束；工單 IN_PROGRESS、未 commit。要接續只能 `--resume <id> -p "<答案>"` 或重派 |
| r6 | yolo 要問塔台，但沒有 BAT | `CT_MODE=yolo CT_INTERACTIVE=0`、`worker_question_timeout: 1` | exit 0、43 s；照 ct-exec 寫 `Q-1`、`tower_question: open`、因通知不可用直接走 fallback → **BLOCKED 並 commit**。沒有原地等待 |

**問題逐項：**

- **skill 能否被叫到**：能（實測 r1）。官方："User-invoked skills and custom commands work. To run one, start the prompt with `/skill-name`"；MCP 提供的 skill 與只在終端介面跑的內建命令不行（外部：https://code.claude.com/docs/en/headless）。
- **目前 yolo Worker 的權限模式**：BAT 程式不寫死，來自工作區／全域 `agentCustomArgs['claude-cli']`（程式碼：`src/components/WorkspaceView.tsx:846` 註解、`:1396` `resolveEffectiveAgentArgs`；helper 派工 `electron/terminal-command-handlers.ts:1375` `createAgentPromptCommandBuilder`，命令在 `:1559` 組成 `<claude> '--mcp-config=…' '--settings=…' '--name=…' <自訂參數> '/ct-exec T####'`）。`--mode yolo` 只注入 `CT_MODE`（`scripts/bat-terminal.mjs:1422-1425`）。本工單不讀使用者 userData，所以使用者實際用的旗標未知；r1 看到使用者自己的 Claude 預設是 `auto`。
- **`-p` 要用的權限**：`--permission-mode` 可選 `acceptEdits`／`auto`／`bypassPermissions`／`manual`(=default)／`dontAsk`／`plan`（實測 `claude --help`）。`-p` 預設 "a call that needs approval is denied unless something approves it"，被拒時**不中止、模型繼續**（外部：https://code.claude.com/docs/en/headless；實測 r2）。`--permission-prompts none` 讓沒人能答的請求一律拒絕並移除 AskUserQuestion（實測 help、r5）。〔推論〕沿用工作區的 claude 自訂參數即可（與互動式 Worker 一致），但包裝程式必須看 result 的 `permission_denials` 與工單狀態，不能只看 exit code。
- **長時間執行**：`--max-turns`（`claude --help` 2.1.345 沒列出，但 r4 實測有效，官方 cli-reference 有寫）、`--max-budget-usd`（只限 `-p`，本機估算、會超出約一個 turn）、`--output-format text|json|stream-json`；**沒有整體逾時參數**，只有背景工作等待上限 `CLAUDE_CODE_PRINT_BG_WAIT_CEILING_MS`（預設 10 分鐘）與 `BASH_DEFAULT_TIMEOUT_MS`（外部：https://code.claude.com/docs/en/cli-reference）。json／stream-json 的 result 有 `total_cost_usd`、`session_id`、`num_turns`、`is_error`、`terminal_reason`、`permission_denials`、`modelUsage`（實測 r1～r4）。進度：`text` 要結束才印；`stream-json` 是一行一個 JSON 事件，在分頁裡可看但不好讀 ⇒ 要一支把事件轉成易讀行的包裝程式。
- **中途要問人**：ask 模式（r5）＝寫出問題後結束（exit 0），接續要 `--resume`；yolo 經 BAT `--ask`＋`bat_wait_question`〔推論〕在 `-p` 內仍可用（MCP 與 helper 都在），但每 ≤ 45 s 一次的等待讓行程一直活著、每次都重讀整段 context 計費；沒 BAT 時走 fallback BLOCKED（r6）。建議 `-p` Worker 一律不原地等（見 Q6〈要 CT 配合的事〉第 3 點）。

### Q3 BAT／CT 機制逐項影響

程式碼查證由唯讀子代理完成（見〈子代理與 Workflow 使用〉），主 Worker 抽查了 `api-credit-mode.md:16-24`、`tools/api-prep/lib/common.mjs:46,442`。「-p 後」欄除標「實測」者外皆為推論。前提（程式碼）：helper 派工先 spawn shell、再把命令打進 PTY（`electron/terminal-command-handlers.ts:795-821`），所以 `-p` 結束後回到 shell 提示字元，分頁不會變 exited。

| 機制 | 現行互動式（`檔案:行`） | 改成 `claude -p` 後 | 要改什麼 |
|---|---|---|---|
| 派工命令組裝 | `createAgentPromptCommandBuilder`（`electron/terminal-command-handlers.ts:1375`，命令 `:1559`）；`buildBatMcpLaunchArgs`（`electron/bat-mcp-launch.ts:444`，`--mcp-config` `:477`、`--settings` `:499`、`--name` `:450`）；renderer `withBatMcpLaunchArgs`（`src/lib/bat-mcp-launch.ts:35`） | 參數全部照用（`--mcp-config=`、`--settings=`、`--name=` 在 `-p` 都有效，`--name` 實測 r1） | builder 加只給派工的 `-p` 選項（prompt 前插 `-p`＋`--output-format stream-json --verbose`＋`--max-budget-usd`），或改由包裝程式組命令。🔴 不得放進 `agentCustomArgs`（塔台與一般分頁共用）。source guard：`electron/__tests__/bat-mcp-launch.test.ts:324`（`batMcpLaunchArgs?.(` 恰 1 次）、`:345-347`（WorkspaceView 的 `buildLaunchCommand(` 次數）不受影響；沒選 `-p` 時命令逐字不變的守門 `blocked-hooks-launch.test.ts:261`、`bat-mcp-launch.test.ts:293` 要保留 |
| session 名稱 `--name` | `:1444-1448` 算 Worker 名稱 | ✅ 實測 r1：JSONL `custom-title`／`agent-name` 正確 | 不用改 |
| hooks：SessionStart | `BAT_CLAUDE_HOOKS`（`electron/bat-mcp-launch.ts:153-173`）→ `scripts/bat-hook.mjs`（帶 `session_id` `:237`）→ `agentStarted`／sessionId（`electron/terminal-blocked-state.ts:586-602`，`electron/main.ts:1587-1592`） | ✅ 實測 r1：`--settings` 的 SessionStart 在 `-p` 觸發 ⇒ `--wait-started`、`agentStarted`、`claudeSessionId` 照常 | 不用改 |
| hooks：Stop | `terminal-blocked-state.ts:606` 結束回合；回合卡只收契約 2 塔台（`electron/tower-cards.ts:16-20`） | ✅ 實測 r1 觸發；Worker 本來就不產卡 | 不用改 |
| hooks：權限類（blocked 偵測） | PermissionRequest／PreToolUse(AskUserQuestion)／Notification(elicitation) | ⚠️ `-p` 不會停下等人，PermissionRequest 只在「會自動拒絕」時觸發（外部：https://code.claude.com/docs/en/hooks），實測 r1、r2 都沒觸發 ⇒ ⚠️ 幾乎不出現；Worker 卡住（權限被拒後空轉結束）BAT 看不到 | 包裝程式在結束時把「被拒的工具」「工單未收尾」轉成通知（Q6 W2） |
| `bat-notify.mjs --submit`／`--ask`／`--wait-answer` | `--notify-id` → `customEnv.BAT_TOWER_TERMINAL_ID`（`scripts/bat-terminal.mjs:1413-1414`）→ worker 權杖（`electron/main.ts:1602-1609`、`electron/remote/helper-capability.ts:192-205`）→ `buildPtyEnv`（`electron/pty-manager.ts:785`）；PTY 結束才撤銷（`helper-capability.ts:39`） | ✅ 與 PTY 內跑什麼程式無關，`claude -p` 的 Bash 子程序繼承 env；shell 不結束權杖就有效。`--ask` 原地等會一直計費 | 不用改 BAT；CT 端 `-p` 時不原地等（Q6） |
| `--close-worker` 歸屬、`worker_auto_close` | `pty-manager.ts:1318-1327`、`electron/close-worker.ts:252-262`；`CLOSE_WORKER_IDLE_MS` 5 s（`:43`），到期時分頁不在就略過（`:319-321`） | ✅ `-p` 結束回到 shell、輸出安靜 ⇒ 關分頁照常。若命令接 `; exit` 讓 PTY 結束，close 會被略過、worktree 不清 | 包裝程式結束後不要 `exit` shell |
| `--isolation worktree` | 建 PTY 前處理（`terminal-command-handlers.ts:746-777`），`CT_HOME` 等由主行程注入 | ✅ 不受影響 | 不用改 |
| BAT MCP 注入 | `--mcp-config=` | ✅ `-p` 載入 `--mcp-config`（r1 init 有列出 MCP server） | 不用改 |
| notify-hold | 擋的是寫進「blocked 的塔台分頁」（`electron/notify-hold.ts:1-15`） | ✅ 不受影響（是塔台那端） | 不用改 |
| Worker 標記 ⚠️／`?`／✓ | `workerAttention`（`src/lib/terminal-attention.ts:151-160`）、`findReportingWorkers`（`src/stores/workspace-store.ts:46-55`） | ✓ 與 `?` 照常；⚠️ 幾乎不出現（見上） | 可選：API Worker 分頁加「API」徽章（W2 已有 API 分頁徽章，沿用） |
| 縮圖預覽／xterm | `outputPreview`（`src/lib/thumbnail-preview.ts`） | ⚠️ `text` 輸出執行中是空白；`stream-json` 是 JSON 原文 | 包裝程式把事件轉成「工具名＋檔名」一行一筆的易讀輸出 |
| 同分頁 Renew | 互動式可在原分頁繼續 | ❌ `-p` 結束即無法在原 session 對話；可 `--resume <id> -p` 或重派 | CT Renew 一律重派（`session_ids` 追加） |
| PLAN-078 API 分頁 | 旗標 `src/lib/credit-mode.ts:23`；建分頁 `src/components/apiCreditTab.ts:51`；本機限定 `creditModeRefusalOf`（`electron/handlers/pty.ts:68-71`，用於 `:158`）；spawn 前 `creditSpawnRefusal`（`pty-manager.ts:2129-2134`，呼叫 `:2239-2245`）；注入 key `pty-manager.ts:744,796` | helper 派工目前**完全不能**帶 `creditMode`（`terminal-command-handlers.ts:795-808` 的 `ptyManager.create` 沒有 credit 參數） | 開放 helper 派工帶 `creditMode: 'api'`（僅本機、僅塔台、僅明示旗標），拒絕時不退回訂閱 |
| PLAN-078 W4 source guard | `src/lib/__tests__/credit-mode-workspace-default.test.ts:144-162`（塔台、agent、還原不讀 `creditMode`）、`:164-168`（面板派工型別 `creditMode?: never`，`src/utils/control-tower-launch.ts:228`）、`:170-174`（electron 不讀工作區預設） | — | 保留全部；新增「helper 派工只在明示 `--credit api` 時帶旗標」的 guard，工作區預設仍不影響派工 |
| 繼承的 `ANTHROPIC_API_KEY` | `buildPtyEnv` 原樣繼承（`pty-manager.ts:746`）、`claude-session-env.ts:25-38` 不含 `ANTHROPIC_*`、`inherited-api-key-hint.ts:2-17` 只提示 | 〔推論〕BAT 若在帶 key 的環境啟動，現在的 `-p`（甚至互動式）Worker 已在扣那把 key | 不改（原則 1 的既有漏口）；包裝程式在**非 API 模式**也檢查 `apiKeySource`，與預期不符就提示 |
| 既有 `-p` 用法 | `electron/`、`src/`、`scripts/` 沒有任何程式組 `claude -p`；`tools/api-prep/lib/common.mjs:360-379` 有（開發者工具），且在 init 行檢查 `apiKeySource === 'ANTHROPIC_API_KEY'`、不符就結束 claude（`:46`、`:442`） | — | 包裝程式沿用這個檢查（W2） |
| Agent SDK 面板當 Worker | `sdkSpawnEnv` 沒有 `BAT_TERMINAL_ID`／`BAT_REMOTE_*`／`BAT_TOWER_TERMINAL_ID`，面板也不注入 BAT MCP 與 hooks（`electron/claude-agent-manager.ts:185-202`、`:1582`）；「▶ 執行」開的是 PTY 分頁的 claude CLI，不是 SDK 面板（`electron/panel-worker-role.ts:50`） | ❌ notify、`--ask`、close-worker、Worker 標記、worktree 全不成立 | 要整套重做，不建議 |
| CT：ct-exec 的互動假設 | session id 讀 `CLAUDE_CODE_SESSION_ID`（`ct-exec/SKILL.md` § Session id）；yolo 提問「原地等」（§ Questions For Tower 3-A／3-B）；沒有要求 `/exit` 或結尾等待 | ✅ session id 實測 r1 正確；提問原地等在 `-p` 可行但持續計費；ask 模式會在問題處結束（r5） | CT：`-p` Worker 不原地等（Q6） |
| CT：塔台收單補記 session id | `control-tower/references/work-order-system.md` § 收單補記 session id（`--close-worker` 前讀 `agentSessionId`／`claudeSessionId`） | ✅ SessionStart 照常 ⇒ BAT 有 sessionId | 不用改 |
| CT：`*insights sessions` | 讀 `<使用者資料夾>/.claude/projects/<編碼路徑>/<id>.jsonl`，歸屬 ⓪ `session_ids`／① 第一則 `/ct-exec`／② 標題（`ct-insights/references/analysis-rules.md` § Session 用量統計） | ✅ 實測 r1：`-p` 寫 JSONL（`--no-session-persistence` 才不寫），⓪ 歸屬成功；第一則訊息是展開後的 `<command-name>/ct-exec`，① 也成立 | 可選：腳本依 `entrypoint: sdk-cli`＋`apiKeySource` 標出「API 額度 Worker」，其 `est_usd` 是真實花費的近似 |

### Q4 方案比較

| 方案 | 要改哪裡 | 失去／要補的機制 | BAT ↔ CT 契約 | 風險 | 工作量 |
|---|---|---|---|---|---|
| **(a′) 推薦**：派工 `--credit api`，在 API 分頁由 BAT 包裝程式跑 `claude -p`；CT 塔台依能力＋預算＋工單類型決定 | BAT：helper 派工開放 `creditMode`、包裝程式（進度顯示、`apiKeySource` 檢查、結束後檢查工單狀態並代為通知、記帳）、`bat_whoami` 能力與預算欄位；CT：frontmatter、判斷表、ct-exec `-p` 不原地等 | 失去：同分頁 Renew、⚠️ blocked 偵測、即時互動。補：包裝程式的結束檢查＋通知 | 要改（見〈要 CT 配合的事〉） | 結束碼誤判（已由包裝程式處理）、記帳低估、額度用完（`--max-budget-usd`＋workspace 上限） | BAT M×3、CT M |
| (a) 同上但不做包裝程式，直接把 `-p` 參數拼進命令 | 只改 builder | 權限被拒／要問人／上限用完時工單卡住、**沒有通知**（r2～r5 實測），塔台只能靠逾時發現；縮圖看不懂；沒有記帳 | 小 | 高：無聲失敗 | S |
| (b) Agent SDK（W5 面板 API 模式或新 SDK runner） | 面板要補 BAT env、權杖、MCP、hooks、歸屬、worktree | 幾乎整套 Worker 機制（Q3 最後幾列） | 大改 | 高 | L |
| (c) 不改 BAT，只寫使用說明（使用者在 API 分頁自己跑 `claude -p "/ct-exec T####"`） | 文件 | 沒有 `BAT_TOWER_TERMINAL_ID` ⇒ 不能通知、不能 `--ask`、塔台不能 `--close-worker`、沒有歸屬與 worktree；塔台要自己看工單檔 | 無 | 中：使用者忘了看；不能由塔台判斷派工 | XS |
| (d) 「塔台把 Worker 的前置閱讀交給 `tools/api-prep`／`bat-batch`」（已存在，PLAN-078 W6） | 無 | 不跑工單本身，只省閱讀類 token | 無 | 低 | 已有 |

〔推論〕(a′) 是唯一能「塔台決定、Worker 照常回報」的做法；(c) 可以當 (a′) 完成前的過渡說明；(d) 與 (a′) 互補。

### Q5 成本估算

**資料來源**：`ct-session-stats.py`（只讀）`--workorders-dir _ct-workorders --days 30`，專案目錄 = 主 checkout＋近 31 天有變動的 190 個 `.bat-worktrees` 目錄（只算主 checkout 時漏掉所有隔離派工的工單，只有 91 張）。範圍：session 開始時間 2026-11-23 07:14Z ～ 2026-12-21 01:00Z，工單 T0885～T1164，**280 張、285 個 Worker session**（5 張有 Renew）。token = 主 session＋子代理合計；價格取 `src/lib/model-pricing.ts:15-30`（Opus 5.5 input 4／output 20／cache read 0.20；Sonnet 5.5 2／10／0.10；Haiku 5.5 0.10／0.50，prompt > 100K 時 0.50／2.50，`:40-47`；cache write 5m = 1.25×、1h = 2× input）。包含本工單自己（進行中，1/280，影響可忽略）。

每張工單的 token（中位數／P90）：

| 類型 | 張數 | input | cache read | cache write | output |
|---|---|---|---|---|---|
| 全部 | 280 | 118／260 | 12.8M／38.2M | 242K／412K | 45K／113K |
| implementation | 87 | 160／281 | 19.2M／46.4M | 293K／426K | 66K／133K |
| chore（59/60 是合併單） | 60 | 48／87 | 4.1M／7.5M | 155K／188K | 11K／21K |
| bugfix | 41 | 130／216 | 14.0M／33.7M | 257K／353K | 51K／93K |
| research | 31 | 136／334 | 14.6M／41.2M | 302K／566K | 60K／141K |
| verification | 29 | 160／312 | 19.9M／46.7M | 306K／409K | 68K／107K |
| feature | 20 | 113／352 | 12.4M／67.4M | 231K／505K | 44K／157K |
| docs＋documentation | 4 | 約 80 | 8.4M～18.5M | 約 220K～284K | 24K～64K |

每張工單等價 API 成本 USD（中位數／P90）與「一期附送額度約能跑幾張」（以中位數計，Max USD 100 ／ Ultra USD 200）：

| 類型 | Opus 5.5 | Sonnet 5.5 | Haiku 5.5（≤100K 價～全以長 prompt 價） | Max 期／Ultra 期可跑（Opus · Sonnet） |
|---|---|---|---|---|
| 全部 | 5.50／13.76 | 2.75／6.88 | 0.20～1.00／0.53～2.67 | 18 · 36 ／ 36 · 72 |
| implementation | 7.64／14.97 | 3.82／7.49 | 0.28～1.42 | 13 · 26 ／ 26 · 52 |
| chore（合併） | 2.30／3.27 | 1.15／1.63 | 0.08～0.39 | 43 · 86 ／ 86 · 173 |
| bugfix | 5.94／11.39 | 2.97／5.70 | 0.22～1.09 | 16 · 33 ／ 33 · 67 |
| research | 6.38／15.58 | 3.19／7.79 | 0.24～1.19 | 15 · 31 ／ 31 · 62 |
| verification | 7.46／14.55 | 3.73／7.28 | 0.29～1.47 | 13 · 26 ／ 26 · 53 |
| feature | 5.26／21.09 | 2.63／10.54 | 0.19～0.97 | 19 · 38 ／ 38 · 76 |
| docs | 3.92 | 1.96 | 0.14～0.70 | 25 · 51 ／ 51 · 102 |

說明與限制：
- 腳本自己的 `est_usd`（依實際模型）中位數 5.50、P90 13.58，與 Opus 欄幾乎相同 ⇒ 目前 Worker 幾乎全用 Opus 5.5。
- 〔推論〕Haiku 實際值介於兩欄之間：ct-exec Worker 的 context 常超過 100K，長 prompt 那段要用高價。Haiku 能否勝任一般實作單沒有驗證（實測只跑了極小的假工單）。
- 〔推論〕API key 的 prompt cache 預設 5 分鐘（訂閱 session 的紀錄是 1 小時寫入），長時間等待後快取失效會多付 cache write；上表沒有計入。`total_cost_usd` 是本機估算，ct-insights 記錄它比 Console 低約 10%（`analysis-rules.md` § 輸出解讀 E9）。
- 本專案 28 天 280 張（約一天 10 張），Max 一期的附送額度約等於 2 天的 Opus Worker 或 4 天的 Sonnet Worker。

**適合 API 額度**（建議清單）：合併單（chore，便宜、機械化、少提問）；文件單；不需要使用者互動、`affects_files` 清楚的小型實作／bugfix（可用 Sonnet）；固定格式的研究彙整（可先用 `bat-batch`／api-prep）。**不適合**：需要使用者決定或實機操作的 verification、`interaction.interactive: true` 的研究、可能長時間等待塔台答覆的工單、預估 P90 超過剩餘預算的大型 feature、需要 UI／瀏覽器實測的工單。

### Q6 建議

**要不要做**：建議做 (a′)，以「選用、塔台明示、預設零變化」為前提。理由：① 附送額度每期作廢，用掉就是省下訂閱用量；② `-p` 與 BAT 現有 Worker 機制相容度高（Q3）；③ 主要風險（無聲失敗、超支）都有可實作的護欄。不划算的部分：額度只夠吃掉一小部分工單量，所以不值得為它改變預設或犧牲互動式 Worker 的能力。

#### 1.「可用」怎麼判斷（CT 派工前）

| 條件 | 資料來源（草案） | 缺少時 |
|---|---|---|
| ① BAT 支援 API 額度 Worker | `bat_whoami`（已宣告塔台才回）多 `apiCreditWorker: { supported: true, version: 1 }`；舊 BAT 沒有這個鍵 | 視為不支援 → 照舊訂閱 Worker |
| ② 使用者已存 key | 同一物件的 `keyStored: true\|false`（只回布林，不回任何 key 片段；資料來自 W1 `ApiCreditKeyStore` 的有無） | `false` → 不派 API Worker，可在 ⏸ 提示使用者 |
| ②′ 本機 | 塔台分頁是本機視窗（遠端一律 `API_MODE_LOCAL_ONLY`，W2 規則） | 遠端 → `supported: false` |
| ③ 工單適合 | CT 端：工單 frontmatter `credit: api`（塔台寫單時決定）＋類型／`sizing`／`interaction.interactive` 規則（見下方判斷表） | 不符 → 訂閱 |

#### 2.「尚有免費額度」怎麼判斷

- **官方查詢：沒有。** 官方文件沒有 credit balance API；附送額度只在 Console Billing 頁顯示（每筆金額與到期日）。Usage & Cost API（`/v1/organizations/usage_report/messages`、`/v1/organizations/cost_report`、beta `/v1/organizations/analytics/cost`）只回歷史用量與成本、以天為單位、分不出附送與已購（beta 的 `amount` 是 "before any credits are applied"），且要 Admin key（`sk-ant-admin01-` 前綴），"an individual Console account can't create an Admin API key"（外部：https://support.claude.com/en/articles/17154008-monthly-api-credits-for-max-ultra-and-team-plans 、https://platform.claude.com/docs/en/manage-claude/usage-cost-analytics-api 、https://platform.claude.com/docs/en/manage-claude/admin-api-keys）。`/usage` 只顯示本 session 本機估算；`/usage-credits` 在 API key 登入時不能用（外部：https://code.claude.com/docs/en/costs）。
- **替代：BAT 自己記帳**（W3）。來源：包裝程式每次 `-p` 的 result `total_cost_usd`（實測 r1～r4 都有）、`bat-batch` 的 `meta.json` `total_cost_usd`（估計，`cost_is_estimate: true`，`docs/agent-guide/api-credit-mode.md:454`）、W5 面板 query 的用量；只記數字、時間、來源類別、工單編號，不記內容與 key。使用者在 Settings 設「每期附送額度預算」與「週期起算日（帳單日）」，BAT 回 `remainingUsdEstimate = 預算 − 本期記帳 − 安全邊際`。
- **已知誤差與漏記**：`total_cost_usd` 是本機估算（約低 10%）；`--max-budget-usd` 會超出約一個 turn（r3：上限 0.005、實際 0.010）；漏記使用者在 API 分頁手動跑的 `claude -p`／腳本（沒經包裝程式）、`tools/api-prep`、別台電腦或其他程式用同一把 key、Console 的其他用量。⇒ `bat_whoami` 一律帶 `estimate: true`，安全邊際建議 ≥ 20%；使用者可在 Settings 手動「以 Console 為準校正已用金額」。
- **期末前優先用掉**：值得，成本低。〔推論〕規則：距週期結束 ≤ 3 天且剩餘估計 ≥ 2 張該類型 P90 → CT 優先把適合的工單派成 API Worker；反之月初保守。
- **避免超用到付費儲值**：真正的保證是「組織不儲值、不開 auto-reload」（Q1-e：沒有其他額度時 API 直接停）；workspace 月上限（A-50）是第二道，但週期可能與帳單日錯開（Q1 推論）；第三道是每張工單 `--max-budget-usd`；第四道是 BAT 記帳的剩餘估計。四道都在，CT 才派。

#### 3. 額度中途用完

- 錯誤：Claude Code 顯示 "Credit balance is too low"（外部：https://code.claude.com/docs/en/errors#credit-balance-is-too-low）；HTTP 狀態碼與 error type 官方未列（未知）；自設 spend limit 是 400 `invalid_request_error`（外部：https://platform.claude.com/docs/en/api/errors）。`-p` 遇到 API 錯誤時 `is_error: true` 但 "The `subtype` field is still `"success"`"（外部：https://code.claude.com/docs/en/headless）。**結束碼未知 → A-2 實測。**
- 工單狀態：〔推論，依 r3／r4〕停在 IN_PROGRESS（可能已有部分 commit），ct-exec 沒機會收尾、沒有通知。
- 處置：包裝程式看到 `is_error`／非 0 結束／工單未到終態 → 以 `bat-notify` 送 `<工單 ID> 需要協助`（yolo 帶 `--submit`），並在分頁印出原因代號（`credit-exhausted`／`budget-reached`／`max-turns`／`permission-denied`／`question-pending`／`incomplete`）。🔴 BAT 不自動改用訂閱重跑（PLAN-078 原則 4 照舊）。CT 塔台收到後**明示**決定：在工單補〈塔台補充（Renew #N）〉並把 `credit` 改成 `subscription` 後重派（新 session，`session_ids` 追加），或等下期。

#### 4. CT 判斷規則草案

| # | 條件 | 由誰提供 | 不成立時 |
|---|---|---|---|
| 1 | `bat_whoami.apiCreditWorker.supported == true` 且 `keyStored == true` | BAT | 訂閱 Worker |
| 2 | 工單類型 ∈ {chore（合併）, docs, 小型 implementation／bugfix}，且 `interaction.interactive != true`，且不是 verification／需實機的工單 | CT（判斷）| 訂閱 Worker |
| 3 | `remainingUsdEstimate ≥ 該類型 P90 × 模型係數`（Opus 1、Sonnet 0.5） | BAT（剩餘）＋ CT（P90 表，可由 `*insights sessions` 更新） | 訂閱 Worker |
| 4 | 寫入工單 `credit: api`、`max_budget_usd: <P90 × 1.5，上限不超過剩餘估計>`、`model`（可選，建議合併單 Sonnet） | CT | — |
| 5 | 派工帶 `--credit api --max-budget-usd <值>` | CT → BAT | BAT 拒絕（沒 key、遠端、AUTH_TOKEN）→ exit 非 0，**不建分頁、不退回訂閱**；CT 決定是否改派訂閱 |
| 6 | 收到 `需要協助`＋原因代號 | BAT 包裝程式 | CT 明示裁示（重派訂閱／等下期／Renew） |

#### 拆單（W 工單草案）

| W | 範圍 | 相依 | 驗收要點 |
|---|---|---|---|
| W1（BAT） | helper 派工 `--credit api [--max-budget-usd n] [--model id]`：只限本機、已宣告塔台、明示旗標；開 `creditMode: 'api'` 分頁（沿用 `creditSpawnRefusal`／`creditModeRefusalOf` 的拒絕規則，拒絕 = 新 exit code、不建分頁）；PLAN-078 原則 1 增補「明示 `--credit api` 的派工例外」 | — | 不帶旗標的派工命令／env 逐字不變（既有 guard＋新 guard）；遠端拒絕；沒 key 拒絕；工作區預設不影響派工（W4 guard 保留） |
| W2（BAT） | 包裝程式 `bat-p-worker.mjs`（helper，打包兩處清單）：組 `claude -p "/ct-exec T####" --output-format stream-json --verbose --max-budget-usd …`＋既有 BAT 參數；init 檢查 `apiKeySource === 'ANTHROPIC_API_KEY'`（沿用 `tools/api-prep/lib/common.mjs:442` 做法）不符即結束；事件轉易讀行；結束後讀工單 frontmatter `status`，未到終態或有錯誤 → `bat-notify` 送「需要協助」＋原因代號；不 `exit` shell | W1 | r2～r5 四種情境都會通知；正常完成不重複通知；日誌只記代號與數字 |
| W3（BAT） | 記帳與預算：`<userData>` 只存數字的帳本、Settings「每期附送額度預算／帳單日／安全邊際／手動校正」、`bat_whoami` 多 `apiCreditWorker`（見上，含 `remainingUsdEstimate`、`periodEndsAt`、`estimate: true`） | W2 | 帳本不含內容與 key；舊 BAT 沒有鍵 |
| W4（CT，經 CT 塔台） | 見〈要 CT 配合的事〉 | W1～W3 出版後 | 舊 BAT 時行為不變 |
| W5（驗收） | 使用者在 API 分頁跑 A-1～A-3 | W1～W4 | 見 A-n |

#### 要 CT 配合的事

| # | CT 要改的位置 | BAT 對應契約草案 | 先後與相容 |
|---|---|---|---|
| 1 | `control-tower/references/work-order-template.md`：frontmatter `credit: api\|subscription`（預設 subscription）、`max_budget_usd`、`model`（選用） | 無（CT 端欄位） | 舊 BAT 不讀工單；只影響 CT 派工參數 |
| 2 | `control-tower/references/auto-session.md`：派工前讀 `bat_whoami.apiCreditWorker`，依上方判斷表加 `--credit api --max-budget-usd n`；沒有該鍵 → 不帶旗標 | `bat-terminal.mjs … --credit api --max-budget-usd n`；拒絕 exit code（新值，例 `14 CREDIT_UNAVAILABLE <no-key\|remote\|auth-token>`） | BAT 先出（旗標閒置）→ CT 後出；舊 BAT 不認旗標會 exit 1 用法錯誤，所以 CT **必須**先看 whoami |
| 3 | `ct-exec/SKILL.md`：BAT 為 `-p` Worker 注入 `CT_RUN_MODE=print`（草案名）時：yolo 提問一律走 fallback（等同 `worker_question_timeout = 0` → BLOCKED，不原地等）、ask 模式的提問也寫進工單後 BLOCKED 收尾（不在最後訊息問人）、不使用 AskUserQuestion | BAT 在 API Worker 分頁的 `customEnv` 加 `CT_RUN_MODE=print`（由主行程加，與 `CT_MODE` 同處理） | 舊 CT 不認此變數 → 照舊原地等（可用但計費較多）；包裝程式仍會在結束時通知 |
| 4 | `control-tower/references/work-order-system.md` § 收單：API Worker 收單時把 BAT 回的花費寫進工單（`api_cost_usd`，數字） | `bat_get_state`／whoami 對該 Worker 回 `apiCost: { usd, estimate: true, reason }`（W2/W3） | 舊 BAT 沒有 → 不寫 |
| 5 | `control-tower/references/yolo-mode.md` § 斷點：收到「需要協助」＋原因代號時的裁示規則（改訂閱重派要寫 Renew 補充並改 `credit`，不得由 BAT 自動） | 通知文字 `<工單 ID> 需要協助`（不改既有 regex），原因代號放在分頁輸出與 `apiCost.reason` | 舊 CT 照一般「需要協助」處理 |
| 6 | `ct-insights/scripts/ct-session-stats.py`（選用）：依 JSONL `entrypoint: sdk-cli` 與 `apiKeySource` 標出 API 額度 Worker | 無 | 舊腳本照算，只是不分類 |

順序：BAT W1 → W2 → W3 出版（全部閒置、預設零變化）→ 本塔台收單後通知 CT 塔台開 W4 → W5 驗收。

#### 安全護欄（總表）

- 沒指定 `--credit api` 的派工：命令、env、分頁逐字不變（既有 guard 全保留＋新 guard）。
- 沒有 key／遠端／有 `ANTHROPIC_AUTH_TOKEN`：拒絕、不建分頁、**不退回訂閱**；中途額度用完也不退回。
- 每張工單 `--max-budget-usd` 必帶（CT 不給就用 BAT 預設，例 USD 5）；包裝程式檢查 `apiKeySource`。
- key 只在該分頁 env（W2 既有規則），包裝程式不印、不記 key，帳本只有數字。

#### A-n 步驟草稿（需要使用者用 key 才能確認）

> 都在 BAT「終端（API 額度）」分頁（Git Bash）執行，暫存 repo 用完即刪；`T9001` 假工單內容同本單實測（建立 `hello.txt` 並 commit）。

- **A-1 API key 跑 `-p` Worker 的計費與 `apiKeySource`**（預估花費上限 USD 0.10）：建暫存 git repo 放假工單 → `claude -p "/ct-exec T9001" --model claude-haiku-5-5 --max-turns 30 --max-budget-usd 0.10 --output-format json > out.json` → 確認 `out.json` 的 `total_cost_usd`、工單 DONE；另跑一次 `--output-format stream-json --verbose | head -1` 看 init 的 `apiKeySource` 是 `ANTHROPIC_API_KEY`；隔天對照 Console Usage 的實際金額（驗證「低約 10%」）。
- **A-2 額度／上限用完時的結束碼與錯誤**（預估花費上限 USD 0.02）：在 Console 為一個**測試用 workspace** 設極低月上限（例 USD 0.01），用該 workspace 的 key 跑 `claude -p "say hi" --model claude-haiku-5-5 --output-format json; echo "exit=$?"` 兩三次直到被擋 → 記下 exit code、`is_error`、`subtype`、錯誤訊息開頭（不貼 key）。真正「附送額度用完」無法安全製造，以上限代替。
- **A-3 Console 能看到什麼**（不花費）：在 Console Billing 頁確認附送額度的金額、到期日、本期已用；記下帳單日，作為 W3「週期起算日」的設定依據。

### 互動紀錄

- [09:04] 📥 塔台補充（執行中 #1）於〈收到塔台跨 session 提醒〉讀到 → Q6 另列〈要 CT 配合的事〉；依該節不直接聯絡 CT 塔台
- [09:05] 📥 塔台補充（執行中 #2）於〈收到塔台跨 session 提醒〉讀到 → Q4／Q6 以「CT 判斷可用＋有額度才派」為主要候選，補「可用／尚有額度／中途用完／判斷表」四小節；額度查詢另請子代理查官方文件

### 子代理與 Workflow 使用

| 種類 | 數量 | 用途 | 唯讀（怎麼保證） | tokens | 備註 |
|---|---|---|---|---|---|
| 子代理（Agent 工具，Explore） | 1 | Q3 程式碼查證（`檔案:行`）與 CT skill 文件 | 是（Explore＋prompt 禁止寫入、禁止啟動 BAT／讀權杖） | 約 169k（工具回報） | 主 Worker 抽查 `api-credit-mode.md:16-24`、`tools/api-prep/lib/common.mjs:46,442` 相符 |
| 子代理（Agent 工具，general-purpose） | 1（續問 1 次） | Q1／Q2 與額度查詢的官方文件查證 | 是（prompt 禁止寫檔與執行 claude；只用網路查詢工具） | 約 190k＋250k（工具回報，含續問） | 結論均附官方 URL；主 Worker 以 `claude --help` 實測交叉確認旗標 |

### 遭遇問題

- 只用主 checkout 的專案目錄跑 `ct-session-stats.py` 只得 91 張（漏掉隔離派工的 worktree session），改加 `.bat-worktrees` 專案目錄後為 280 張；`*insights sessions` 的預設用法在本專案會低估，建議塔台另議。
- `claude --help`（2.1.345）沒列 `--max-turns`，但實測有效。
- 實測 r1 的 `--name` 我用了含 `T1164` 的名稱，造成 ct-insights `conflict: true`；與 `-p` 無關。

### 驗收條件對照

- [x] Q1～Q6 都有回答，結論標明實測／外部資料（URL）／程式碼（`檔案:行`）／推論
- [x] Q3 有逐項表格
- [x] Q5 有數字（中位數、P90、三種模型 USD）與資料範圍（T0885～T1164、280 張、285 session）
- [x] 實測 6 次 `claude -p`（≤ 10），上表列出目的與結果；暫存目錄已刪（見〈完成狀態〉）
- [x] 只 commit 本工單檔；D176 檢查見〈完成狀態〉

### 完成狀態

- **狀態**：DONE
- **session_id**：31a94259-76a4-416d-9248-bcfa9cf1294a
- **Landing**：PASS（C-0 `repo` = `better-agent-terminal`，`basename(REPO_ROOT)` = `better-agent-terminal`；C-1 PASS；C-3 不適用（`affects_files` 只有本工單）；C-2 無 `branch` 欄位）；`BAT_WORKSPACE_ID` = `cc0afc4a-57e9-4f41-b2ed-a2d8bac9e36b`
- **Commit**：開工 `94c91732`；收尾 commit 見 git log（`chore: T1164 …`）
- **清理**：`%TEMP%/bat-t1164/`（暫存 repo、腳本、輸出）已刪；實測 r1 在 `<使用者資料夾>/.claude/projects/` 產生的暫存 repo 專案目錄（1 個 session 紀錄）已刪；r2～r6 用 `--no-session-persistence` 未留紀錄

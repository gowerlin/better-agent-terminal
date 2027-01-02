# Worker 啟動確認（T0600，D154）

> CLAUDE.md「Worker 啟動確認（T0600，D154）」節的完整內容。CLAUDE.md 該節保留用途、必守規則、唯一實作位置與本檔連結；改功能時兩邊一起更新。

- **用途**：helper 派工在建立 PTY 後就回 exit 0，啟動指令 500 ms 後才寫入，塔台無從得知 Worker 是否真的啟動（BUG-151：exit 0 但 claude 沒起來）。T0600 讓 claude 的 `SessionStart` hook 經既有的 `terminal:report-hook` 回報「已啟動」，`terminal:get-state` / `terminal:list` / `terminal:wait` 揭露，helper 加 opt-in 的 `--wait-started <ms>`。T0621（D158）：codex `>= 0.163.0` 的 Worker 以 codex 自己送的第一個 OSC 7501 當啟動信號（見下方「codex（OSC 7501，T0621）」）。

## 介面契約（T0600「介面契約」，CT 依此撰寫，不得單方更改）

### helper：`bat-terminal.mjs … --wait-started <ms>`

```
"${BAT_HELPER_NODE:-node}" "$BAT_HELPER_DIR/bat-terminal.mjs" --notify-id "$BAT_TERMINAL_ID" --workspace "$BAT_WORKSPACE_ID" \
  --skill ct-exec --workorder T#### [--mode yolo] [--isolation worktree] --wait-started 30000
```

- 只用於建立分頁的模式（agent 模式 `--skill` / `--prompt`，或 raw `<command>`）；與 `--close-worker` / `--set-role` / `--worktree-status` 併用 → 用法錯誤 exit 1。**必須帶 `--notify-id`**（= 呼叫者自己的 `BAT_TERMINAL_ID`；塔台只能查詢自己派出的 Worker）→ 沒帶 = 用法錯誤 exit 1，不建立分頁。
- `<ms>`：非負整數；超過 `WAIT_STARTED_MAX_MS` = 120000 → 以 120000 計（stderr 提示）；`0` = 建立後只查一次。非整數 → 用法錯誤 exit 1。
- 行為：分頁建立成功（`✓ Terminal created: <id>` 與既有資訊行照舊）之後，以 `terminal:wait { terminalId: <新分頁>, until: 'agent-started', timeoutMs }` 等待（每次至多 45 s，總共不超過 `<ms>`），stdout **最後**多一行：

  | stdout 最後一行 | exit | stderr 診斷行 | 意義 |
  |---|---|---|---|
  | `  started: <ISO 8601 UTC，例 2026-10-18T03:30:00.250Z>` | `0` | — | claude 已執行 `SessionStart`，或 codex 已送第一個 OSC 7501（時間 = BAT 收到的時間） |
  | `  started: unknown` | `0` | `wait-started: <CODE>` | 無法判定，**不是啟動失敗**（見下表） |
  | `  started: unconfirmed` | **`8`** | `create: LAUNCH_UNCONFIRMED` | `<ms>` 內未確認啟動，或分頁先結束；**分頁不關閉** |

  `unknown` 的 `<CODE>`：`NO_SIGNAL`（`agentStarted: null`：codex 低於 0.163.0 或版本確認不到（T0621）、raw command、自訂 CLI、hooks 未注入、claude 自己的設定關閉 hooks）、`UNSUPPORTED`（BAT 太舊：不認得 `until: 'agent-started'`、沒有 `terminal:wait`、回傳沒有 `agentStarted`）、`NOT_OWNER`（`--notify-id` 不是呼叫者自己）、`NOT_FOUND`、`TOO_MANY_WAITS`、`FORBIDDEN`、`ERROR`、`TIMEOUT`（BAT 沒有回應 invoke）。分頁已建立，所以這些情況一律 exit 0、不回 1（避免塔台以為派工失敗而重派，造成同一工單兩個 Worker，同 T0580 的理由）。
- 不帶 `--wait-started`：輸出與 exit code **完全不變**（不等待、沒有 `started:` 行）。既有 exit code `0` / `1` / `3` / `4` / `5` / `6` / `7` 語意不變；`8` 只在帶 `--wait-started` 時出現。
- **CT 判斷**：exit `0` + `started: <時間>` → 已啟動；exit `0` + `started: unknown` → 照舊處理（以 Worker 回報 / 其他信號判斷）；exit `8` → 分頁在、但沒有確認啟動，看分頁輸出（`bat_read_output`）或提醒使用者，**不要重派**；exit `1` → 依既有規則（派工失敗、用法錯誤）。
- **版本判定**：helper 不認得 `--wait-started`（T0600 前的 BAT）→ 既有的未知選項規則：exit `1`、stderr `Error: Unknown option '--wait-started'`、**不建立分頁** → CT 去掉該參數重派即可（等同「BAT 太舊」）。新 helper 對上不支援的 BAT（理論上只會在 helper 與 server 版本不一致時發生）→ `started: unknown` + `wait-started: UNSUPPORTED`、exit 0。`--help` 列有 `--wait-started` 即支援。
- 日誌（`bat-scripts.log`）：`bat-terminal` 的 `parsed` 多 `waitStartedMs`；`wait-started` 事件 `{ terminalId, waitStartedMs, result: 'started' | 'timeout' | 'exited' | <unknown CODE>, waitedMs, agentStartedAt?, state? }`；未確認時 `exit` 為 `{ code: 8, reason: 'launch-unconfirmed' }`。

### 狀態欄位：`terminal:get-state` / `terminal:list` / `terminal:wait`

- 每個 state 回傳（get-state、wait、list 的每一列）多 **`agentStarted: true | false | null`**；get-state / wait 在 `true` 時另回 **`agentStartedAt`**（ms epoch）。list 只有 `agentStarted`。
  - `true`：這個 PTY 的 claude 執行過 `SessionStart` hook，或（T0621）codex 送過第一個 OSC 7501；或（T0811）非 Windows 主機上 hooks 關閉的 claude 分頁送過第一個 OSC 7501（BAT 回覆探詢後約 7 ms 的 `state=idle`；這類分頁啟動時記 `none`，所以 `--wait-started` 多半在第一個序列之前就回 `started: unknown`（規則與 helper 都沒改），之後的 get-state / list / wait 才看得到 `true`，見 [blocked-state.md](blocked-state.md)「claude（OSC 7501）」）。
  - `false`：`blockedDetection: hook`（BAT 注入了 hooks），還沒收到 `SessionStart`；或（T0621）`blockedDetection: osc`，還沒收到 OSC 7501（例如卡在「Trust this folder?」）。
  - `null`：`blockedDetection: none`，這個分頁無法判定（codex 低於 0.163.0 或版本確認不到、自訂 CLI、raw command、Settings「BAT MCP」關閉、自訂參數已含 `--settings`、找不到 `bat-hook.mjs`、claude 設定關閉 hooks…）。**不得**當成啟動失敗。
- `terminal:wait` 的 `until` 多 **`'agent-started'`**：`agentStarted` 不是 `false`（`true` 或 `null`）或 `state: 'exited'` 時成立；條件已成立即回、逾時 `changed: false`（既有規則）。範圍沿用 `authorizeHelperQueryTarget`（wait = `output` 存取：自己，或 tower 權杖查自己的 Worker）。
- 既有欄位不改名、不移除；舊值不變。T0600 前的 BAT 對 `until: 'agent-started'` 回 `INVALID_ARGS`（`until`）。
- MCP shim：`bat_get_state` / `bat_wait` 說明加 `agentStarted`；`bat_wait` 的 `until` enum 加 `agent-started`；摘要文字附 `, agent started` / `, agent not started yet`（`null` 不附）。

## hook

- `BAT_CLAUDE_HOOKS`（`electron/bat-mcp-launch.ts`）多 `{ hookEvent: 'SessionStart', event: 'session-start', async: true }`，**沒有 matcher**（所有 `source`：`startup` / `resume` / `clear` / `compact` / `fork`）。注入條件與既有 hooks 相同（只對 claude-cli / claude-cli-worktree，`--settings=<dataDir>/bat-mcp/claude-settings.json`）。
- `async: true`：claude 不等它（不延遲啟動）。🔴 `SessionStart` 的 stdout 會被 claude 加進對話上下文，`scripts/bat-hook.mjs` 一律不輸出任何東西（T0590 規則）。
- `bat-hook.mjs session-start`：`hook_event_name` 不是 `SessionStart` → 不送；只送 `{ event: 'session-start' }`，**不送** `source`、`model`、`transcript_path` 或任何 payload 內容。**T0642（D167 改本契約）**：`session_id` 是 UUID 時另送 `sessionId`（`{ event: 'session-start', sessionId }`，不合格就不帶），供查詢欄位 `claudeSessionId`；handler 對不合格值忽略、不回錯誤，`agentStarted` 的判斷與回應不變（見 [claude-session-name.md](claude-session-name.md)「查詢欄位 R3」）。
- `terminal:report-hook` 對 `session-start` 回 `result: 'started'`（該 PTY 第一次）/ `'unchanged'`（之後）；它**不影響 `blocked`**（`isStartReportEvent`，`HOOK_EVENT_REASON` 不含它）。被接受的回報照舊把 `blockedDetection` 設為 `hook`。
- API 額度 Worker（PLAN-079 W1 / T1165，`--credit api`，claude 以 `-p` 執行）：同一份 `--settings=` 照常注入，`SessionStart` 在 `-p` 照常觸發（T1164 實測 r1），所以 `agentStarted`、`--wait-started`、`claudeSessionId` 與互動式 Worker 相同；`-p` 結束後回到 shell，分頁不會變 `exited`（見 [api-credit-mode.md](api-credit-mode.md)「API 額度 Worker 派工」）。

## codex（OSC 7501，T0621，D158）

- **信號**：codex `>= 0.163.0` 在 TUI 就緒後約 0.5 s 送第一個 `ESC ] 7501 ; state=…`（任何值都算）→ `agentStarted: true`、`agentStartedAt` = BAT 收到的時間；卡在啟動前畫面（未信任的 git repo「Trust this folder?」、設成 `untrusted` 的資料夾「Open restricted」、「Hooks need review」、可能的更新提示）或 codex 起不來時完全不送 → `false`，`--wait-started` 到期 exit 8 `started: unconfirmed`（分頁不關閉）。BUG-257 / T1038 起派工的 codex 信任 spawn cwd（見下方「信任派工落點」），不再停在「Trust this folder?」；手動開的 codex 分頁、自訂參數已含 `projects` 的派工照舊會停。生命週期與 claude 相同（PTY 結束 / restart / recovery 清除，結束紀錄保留 `agentStartedAt`，只記每個 PTY 第一次）；BAT 重開時由 replay 補掃恢復（`true`，時間 = 掃描時間）。偵測與轉換見 [blocked-state.md](blocked-state.md)「codex（OSC 7501）」。helper 的輸出格式與 exit code 語意不變（`runWaitStarted` 未改）。
- **版本判定（C-5）**：唯一實作 `createCodexOscVersionCheck`（`electron/codex-osc-version.ts`，本機與 headless 共用、不 import electron），接在 `createAgentPromptCommandBuilder` 的 `codexWritesOsc` dep；只在 helper 派工（`terminal:create-agent-command`）且請求帶新分頁 id 時執行，使用者手動開的分頁不跑（觀察式即可）。
  - 解析的執行檔：啟動指令的第一個字。`codex` → 本程序 PATH 上第一個含 codex 的目錄（假設分頁 shell 的 PATH 與主行程相同）；Windows 上該目錄有 `codex.exe` 就用它；只有 npm shim（`codex.cmd` / `.ps1` / `.bat`）時讀 shim（不執行）追到它最後啟動的原生 `codex.exe` 再探測（T0758 / BUG-189，`resolveNpmCodexShim`，規則見 [bat-mcp-shim.md](bat-mcp-shim.md)「版本檢查」），追不到 → 判定不到。絕對路徑（自訂 CLI）照原樣（Windows 須為 `.exe`，或照同一規則追的 npm shim）；其他字 → 判定不到。
  - `execFile(<path>, ['--version'], { timeout: 5000, windowsHide: true })`（array args、不經 shell），解析 `codex-cli X.Y.Z`（stdout 或 stderr）；`>= 0.163.0`（0.163.0 的 pre-release 不算）→ 記 `osc`（在 BAT MCP 的啟動決策記 `none` **之後**），否則不記（維持 `none` → `started: unknown`，絕不回 `unconfirmed`）。
  - 快取：以「路徑 + 檔案 mtime」為鍵，只快取成功解析的版本（失敗 / 逾時下次再試；就地升級 mtime 變了會重新探測）。
  - 日誌：`[codex-version] path=<…> version=<x.y.z|unknown> (cached|probed)`；判定不到路徑時 `[codex-version] path=- version=unknown (<原因>)`。
- **agy（PLAN-071 P2 / T0988，BAT ↔ CT 契約 H-5）**：Antigravity CLI 分頁比照 codex：`agy --version` `>= 1.4.0` → 啟動即 `blockedDetection: osc`，第一個 `app=antigravity` OSC 7501 之前 `agentStarted: false`、之後 `true`；確認不到 → 維持 `none`（`agentStarted: null`，`--wait-started` 回 `unknown`，🔴 絕不 `unconfirmed`）。與 codex 不同：**使用者開的 agy 分頁也判定**（`PtyManager.create` 經 `PtyManagerDeps.agyWritesOsc`），helper 派工由 `createAgentPromptCommandBuilder` 的 `agyWritesOsc` dep（P3 才會組出能跑的派工命令）。唯一實作 `createAgyOscVersionCheck`（`electron/agy-osc-version.ts`：PATH 上的 `agy` / Windows `agy.exe` 或絕對路徑 `.exe`，`execFile` + 5 s、路徑 + mtime 快取、探測時加 `AGY_CLI_DISABLE_AUTO_UPDATE=true`；日誌 `[agy-version] …`）。Windows 主機上 agy 分頁另由 `buildPtyEnv` 加 `AGY_CLI_OSC7501=on`，否則 ConPTY 下 agy 不送序列。注意：信任對話框（`kind=permission`）與全新家目錄的主題選單（`kind=question`）本身就是第一個序列，所以 `started:` 會成立、之後立刻 `blocked`。helper 字串與 exit code 不變。細節見 [antigravity-cli.md](antigravity-cli.md)「P2」。
- **`-c check_for_update_on_startup=false`（C-6）**：helper 派工的 codex 命令一律加在 BAT MCP 的 `-c` 之後、自訂參數之前（同一組裝點 `createAgentPromptCommandBuilder`；自訂參數可能含 `resume` 子命令），避免更新提示擋住 Worker；自訂參數已含 `check_for_update_on_startup` 時不加；使用者手動開的分頁（`agent:bat-mcp-launch-args`）不加。只在該次啟動覆寫、不寫入使用者的 `config.toml`。
- **信任派工落點（BUG-257 / T1038，U-124：A，D666）**：codex 第一次進沒信任過的 git repo 先顯示「Trust this folder?」，這個畫面在 codex 0.172.0 **不送任何 OSC**（T1038 以 codex 0.172.0＋ConPTY 實測 15 s：沒有 OSC 7501、也沒有其他 OSC，只有 ConPTY 自己的標題 OSC 0；T1035 X-3 的原始輸出也一樣）；codex 0.179.0（T1173）在啟動對話框（Trust / Hooks / Update）會送帶 `:id=startup/…` 的 OSC 7501 子紀錄（`blocked` 與 `state=clear:id=…`），但 `parseProgramStatusPayload` 依 T0811 對帶 `id=` 的紀錄回 `null`（分頁狀態不變、不算啟動）。兩個版本 BAT 都只能看成「未啟動」。所以派工（helper `terminal:create-agent-command` 與面板「▶ 執行」`terminal:panel-dispatch`，同一個 `createAgentPromptCommandBuilder`）的 codex 命令在 C-6 的 `-c` 之後、自訂參數之前加 `-c 'projects={'<spawn cwd>'={trust_level='trusted'}}'`（比照 agy H-6：只信任該次 cwd、只放命令列，不寫使用者的 `config.toml`）。
  - 🔴 用 inline table，不用點號寫法 `-c projects.<路徑>.trust_level=…`：codex 以 `.` 切 override 的 key，路徑含 `.`（BAT worktree 的 `.bat-worktrees`）時點號寫法失效（T1038 實測）。inline table 取代該次 session 的整個 `projects` 表（啟動時只查 spawn cwd）。
  - 🔴 TOML literal string（`'…'`，同 BAT MCP 的 `tomlString`）：參數裡沒有 `"`，PowerShell 5.1 不會剝掉；路徑含 `'` 或控制字元時改 basic string（`"…"`，5.1 下可能被拆壞，同 agy 的已知限制）。Windows 磁碟 / UNC 路徑一律以 `\` 傳（codex 0.172.0 不把 `C:/…` 當成 `C:\…`，大小寫不拘）。引號經 `quoteArgForShell`，bash / pwsh 7 / PowerShell 5.1 / cmd 實跑傳參皆完整（`codex-dispatch-trust.test.ts`）。
  - worktree 隔離派工：`ctWorktree.prepare` 之後以最終 cwd 重組（`codexCommandForCwd`，同 agy H-7）。git worktree 本身、其子資料夾、路徑含 `.` 都實測可略過信任畫面。
  - 不加：自訂參數已含 `projects`（`userArgsSetCodexProjects`：`-c projects.…`、`-c 'projects={…}'`、`--config=projects…`；codex 取最後一個 `projects`，兩者不能並存）→ `skipped(user-projects-arg)`；沒有 cwd → `skipped(no-cwd)`；resume（`codex resume`）、手動 codex 分頁、Claude / agy 都不加。不加 yolo / 沙箱 / 核准旗標。
  - 取捨：codex 畫面原文「Folder settings can run code automatically, even without a model request」——派工等於替使用者信任該資料夾的 codex 專案設定（使用者裁示 U-124）；使用者把該資料夾設成 `untrusted` 的話，這次 session 也會被蓋掉（要保留就在自訂參數自己寫 `projects`）。
  - 日誌：`[agent-command] codex trust id=<id> trusted=<cwd|skipped(user-projects-arg)|skipped(no-cwd)>[ cwd=<路徑>]`、`bat-scripts.log` 事件 `codex-trust`（只有決定，不記路徑以外的內容）。
  - 唯一實作 `src/lib/codex-dispatch-trust.ts`（`codexTrustArg` / `buildCodexPromptCommand`），`createAgentPromptCommandBuilder` 只接線。舊 bat-server 的面板 fallback（`resolveControlTowerWorkOrderCommand`）不加。

## 狀態的生命週期（唯一實作 `TerminalBlockedTracker`，`electron/terminal-blocked-state.ts`）

- 以 PTY 為單位、只記第一次 `SessionStart` 的時間（`getStartedAt`）；之後的 `resume` / `clear` / `compact` 不改時間（T0642：但會以新的 sessionId 取代 `claudeSessionId`）。
- 比照 `blocked`：PTY 結束（exit / kill，所以 `pty:restart` 也清 → 新 shell 回 `false`）、Terminal Server recovery（`clearAll`，重建的 shell 沒有 claude）清除。**使用者輸入不清除**（與 `blocked` 不同：輸入不代表 claude 結束）。
- PTY 結束時時間寫進結束紀錄 `ExitedPtyRecord.agentStartedAt`（`PtyManager.recordExit`），所以 `exited` 的回傳仍有 `agentStarted` / `agentStartedAt`（結束前沒收到 → `false`；`none` → `null`）。
- PtyManager 接點：`getAgentStartedAt`（執行中才有值）、`recordExit` 一行、`clearActivity` 一行；recovery 沿用 T0590 的 `clearAll`。本機與 headless 共用（headless 也用 PtyManager）。

## claude 自己的設定關閉 hooks（`claudeHooksDisabledBy`）

- 啟動決策（`buildBatMcpLaunchArgs`）注入 hooks 後，讀 claude 的 managed 設定檔（claude 2.1.300：Windows `C:\Program Files\ClaudeCode\managed-settings.json`、macOS `/Library/Application Support/ClaudeCode/managed-settings.json`、Linux `/etc/claude-code/managed-settings.json`）與使用者設定檔（`$CLAUDE_CONFIG_DIR/settings.json`，否則 `~/.claude/settings.json`；headless 用 server 使用者的 home），依優先序（managed 先）：managed 有 `allowManagedHooksOnly: true`，或第一個設了 `disableAllHooks` 的檔案為 `true` → 結果帶 `hooksDisabled`，該分頁記為 **`blockedDetection: none`**（所以 `agentStarted: null`、helper `started: unknown`）。參數照樣注入（無害；若 hooks 其實會執行，第一個回報就把它改回 `hook`）。
- 日誌：`[bat-mcp] … hooks=yes (turned off: disableAllHooks in <file>)`。BAT 寫的 `claude-settings.json` 仍不含 `disableAllHooks`（🔴 T0590 規則：不得寫 `disableAllHooks: false` 反制）。
- 這改變了 T0590 的已知限制「`disableAllHooks` 時 `blockedDetection` 仍是 `hook`」：讀得到的兩層設定檔現在回 `none`。讀不到的層級見已知限制。
- host 可覆寫 `BatMcpHost.claudeSettingsFiles()`（測試一律給 `[]`，不讀本機真實設定）。

## 方案 B：`[agent-command] launch-suspect`（只記日誌）

- `PtyManager.writeDispatchCommand` 寫入派工指令後 `LAUNCH_SUSPECT_WINDOW_MS` = 10 s 內，該 PTY 的輸出（去掉 ANSI、保留最後 `LAUNCH_SUSPECT_MAX_CHARS` = 8 KiB 以處理跨 chunk）比對 `command not found` / `is not recognized as` / `CommandNotFoundException`（`LAUNCH_SUSPECT_PATTERNS`）；第一次命中記 `[agent-command] launch-suspect terminal=<id> pattern="<label>" after=<ms>ms` 後停止。唯一實作 `LaunchSuspectWatcher`（`electron/terminal-blocked-state.ts`）。
- 不改 exit code、不進 state、不記輸出內容。只有 helper 派工（`writeDispatchCommand`）會被觀察；誤判（例如 `--prompt` 文字本身含這些字）只影響日誌。
- claude 的資料夾信任提示（BUG-272 / T1097，U-178 / D819）：另一個 watcher `ClaudeTrustPromptWatcher`（同檔）在 claude 分頁（`agentKindOfPreset` = `claude`，含使用者自己開的分頁）寫入啟動命令（`writeLaunchCommand` / `writeDispatchCommand`）後 `CLAUDE_TRUST_PROMPT_WATCH_MS` = 5 分鐘內、不在 agent 回合中時，比對輸出（去掉 ANSI 與空白、不分大小寫、保留最後 16 KiB 以處理跨 chunk）含任一組標記的全部字串（`CLAUDE_TRUST_PROMPT_MARKERS`，BUG-291 / T1205 起是標記組，只出現一組中的一個字串不算）：舊版畫面 `Quick safety check` ＋ `Yes, I trust this folder`（claude 2.1.331～2.1.345，T1090 / T1203 實測）、新版畫面「Trust this folder? … Files here can run code without asking … ❯ No, exit / Yes, I trust this folder」的 `Files here can run code without asking` ＋ `Yes, I trust this`（claude 2.1.354 / 2.1.358，T1203 實測；依執行檔字串也涵蓋 `Trust this repository?` / 家目錄變體，未實測），版本記在 `CLAUDE_TRUST_PROMPT_CLI_VERSIONS`。🔴 claude 升版時的檢查：在 ConPTY（repo 的 `@lydell/node-pty`，120x30）於全新暫存資料夾啟動 claude、不作答，十幾秒後結束程序，把錄到的輸出交給 `hasClaudeTrustPrompt` 判定；判定不到就加一組標記並同步改此常數與 `electron/__tests__/claude-trust-prompt.test.ts`。不可只看執行檔含不含字串：2.1.358 的執行檔仍有 `Quick safety check`，畫面卻已不顯示（BUG-291）。命中記 `[agent-command] launch-suspect terminal=<id 前 8 碼> pattern="claude folder trust" after=<ms>ms`，並讓 attention 推送 `blockedReason: 'trust'`（縮圖與工作區列表的「等待使用者」⚠️，見 [worker-tab-recycle.md](worker-tab-recycle.md)「等待使用者提示」）。使用者輸入 / 滑鼠按下清除（畫面仍是提示時會再標示）；任何 hook 回報（claude 已過提示）、PTY 結束 / ⏻、recovery 清除並停止觀察，清除記 `[claude-trust] terminal=<id 前 8 碼> cleared (<原因>)`。🔴 只讀輸出：不改寫輸出、不寫 PTY、不替使用者選；🔴 不進 `blocked` / `blockedReason` / `agentStarted`（查詢回傳是 CT 契約），`--wait-started` 的輸出與 exit code 不變。BAT 重開後接回的 PTY（沒有啟動命令）與 replay 不觀察。

## 日誌

- `[agent-start] terminal=<id> → started (hook session-start)`（第一次；T0642 起帶 sessionId 時尾端多 ` session=<前 8 碼>`）；`report-hook` 的 `bat-scripts.log` 鏡像 `result: 'started'`。
- `[helper-query] channel=terminal:wait … → ok until=agent-started changed=<b> state=<s> agentStarted=<v>`。
- `[agent-command] launch-suspect …`（方案 B；T1097 起 claude 信任提示也記一行 `pattern="claude folder trust"`，分頁 id 只記前 8 碼）、`[claude-trust] terminal=<前 8 碼> cleared (<原因>)`。

## 實機查證（T0600，2026-10-18）

- 內嵌 claude 2.1.300（Windows，`@lydell/node-pty` 互動模式啟動，`--settings=<暫存檔>` 只含 async `SessionStart` hook、`--model claude-haiku-5-5`，**不送任何 prompt**）：啟動後 1.25 s hook 執行，stdin `hook_event_name: SessionStart`、`source: startup`；不耗 token。
- 系統 claude 2.1.302：二進位含同一個 `SessionStart` input 建構（`hook_event_name:"SessionStart",source:n`）與 `Fixed an async SessionStart hook's unchanged context …` 字串（async SessionStart 受支援）；2.1.300 二進位另有 `source` 列舉 `startup` / `resume` / `clear` / `compact` / `fork`。

## 已知限制

- 有信號的只有 claude-cli（hooks）與 codex `>= 0.163.0`（OSC 7501，T0621）；較舊或版本判定不到的 codex（例如 Windows 上 PATH 第一個是追不到原生 `codex.exe` 的 shim；npm 安裝的 `codex.cmd` 自 T0758 起可判定）、自訂 CLI、raw command、Claude Agent SDK 面板一律 `null` / `unknown`（之後觀察到 OSC 7501 時才變 `true`）。
- codex：版本判定以主行程的 PATH 找執行檔，分頁 shell 的 profile 若改了 PATH 而跑到另一個 codex，判定可能與實際不符（較新的 PATH 版本判為舊 → 只是 `unknown`；舊的被判為新 → 可能 exit 8，CT 依契約不重派）；OSC 7501 未公開，codex 升版時必跑 `e2e/t0621-codex-osc-state.spec.ts`；遠端 Linux / macOS codex 未實測。
- 偵測不到的 hooks 關閉：專案設定（`<cwd>/.claude/settings[.local].json`；啟動決策時沒有 cwd）、MDM / registry / server-managed policy、`--setting-sources` 等。這些情況分頁記為 `hook`、`agentStarted` 永遠 `false`，`--wait-started` 會在期限到時 exit 8（分頁在，CT 依契約不重派）。
- 時間是 BAT 收到回報的時間，不是 claude 程序啟動時間（hook 約 60 ms）；`SessionStart` 在 claude 顯示介面、MCP 連線前後執行，不代表第一個 prompt 已送出或已開始處理。
- BAT 重開、Terminal Server 存活（T0108 replay）：重開前的 `agentStarted` 只在記憶體、已遺失，存活中的 claude 不會再執行 `startup` → 回 `false`（`blockedDetection` 由分頁還原時重新記錄）。headless server 重啟同理。`--wait-started` 只在派工當下使用，不受影響。
- 派到 claude 沒信任過的資料夾（BUG-272；已信任 repo 的子目錄與 worktree 不會，T1090 實測）會停在 claude 的信任提示：提示期間 claude 不跑任何 hook，`agentStarted` 維持 `false`，`--wait-started` 回 `unconfirmed`（exit 8）。到該分頁選 Yes 一次即可（之後該資料夾永久信任）；BAT 不自動回答（claude 沒有只信任該次 cwd 的方式，T1090），只在縮圖與工作區列表顯示「等待使用者」⚠️（T1097）。
- 第一次 `SessionStart` 之後的 `/clear` 等不更新時間；結束再啟動 claude 但 PTY 未重開（同一 shell 內再打 `claude`）也不更新（以 PTY 為單位）。

## 驗證

- `electron/__tests__/terminal-blocked-state.test.ts`（T0600 段：tracker 第一次 `started` / 之後 `unchanged`、不動 `blocked`、日誌；PtyManager 需執行中、輸入不清、kill / exit / restart 清、結束紀錄保留時間、recovery 原始碼守護；query get-state / list / wait 的 `true` / `false` / `null`、`until: 'agent-started'` 回報即返回 / 已成立 / `none` 立即 / 結束 / 逾時、worker 對塔台 `NOT_OWNER`；真 RemoteServer + 範圍權杖 + 真 `bat-hook.mjs`：SessionStart → started、exit 0 無 stdout、不送 `source` 等內容、塔台 wait 返回、舊 BAT `INVALID_ARGS` 仍 exit 0；方案 B watcher 與 PtyManager）、`electron/__tests__/blocked-hooks-launch.test.ts`（`SessionStart` async 無 matcher、`claudeHooksDisabledBy` 優先序、`defaultClaudeSettingsFiles` 各平台、關閉時注入但記 `none` 與日誌、headless 用 `homeDir`）、`electron/__tests__/bat-terminal-wait-started.test.ts`（mock RemoteServer：不帶參數不變、started / unknown（`NO_SIGNAL` / `UNSUPPORTED` ×3 / `NOT_OWNER` / `FORBIDDEN`）/ 逾時 exit 8 / 分頁先結束 exit 8、分段等待不超過 `<ms>`、上限 120000、raw command、建立失敗不等待、用法錯誤不連線、`--help`）、`scripts/__tests__/bat-hook.test.mjs`、`scripts/__tests__/bat-mcp.test.mjs`、`electron/__tests__/terminal-query-handlers.test.ts`（list 列多 `agentStarted`）、`electron/remote/__tests__/headless-blocked-state-e2e.test.ts`（真 headless + 真 node-pty：PTY 內 SessionStart → `true`、client wait 返回、codex `null`、restart → `false`、kill 後結束紀錄保留）；e2e `e2e/t0600-launch-confirmation.spec.ts`（隔離實例，自訂 CLI 模擬 claude，不耗 token：`--wait-started` → `started: unknown` exit 0 立即返回、不帶參數輸出不變、Worker 的 SessionStart hook exit 0 無 stdout → 塔台 MCP `bat_get_state` / `bat_wait until=agent-started` / `bat_list_terminals` 的 `agentStarted`、`claude-settings.json` 的 `SessionStart`、debug log 與 `bat-scripts.log`；需先 `npx vite build`）、`e2e/t0590-blocked-state.spec.ts`（hooks 鍵多 `SessionStart`）。
- T1097（claude 信任提示）：`electron/__tests__/claude-trust-prompt.test.ts`（兩組標記：舊版 2.1.339 形狀與 BUG-291 / T1205 的 2.1.354 形狀（OSC 8 連結以 `ESC \` 結尾）、ANSI / 游標移動代替空白 / 跨 chunk、一組中只有一個字串或兩組各一個字串都不算；啟動命令才觀察、5 分鐘窗、回合中不讀、輸入 / 滑鼠 / hook / 結束 / recovery 清除與日誌；PtyManager＋notifier：只限 claude 分頁、helper 派工也觀察、replay 不讀、只寫啟動命令、`getBlockedState` / `agentStarted` 不變；main / headless 接線與查詢 handler 不讀的 source guard）、`src/lib/__tests__/terminal-attention-trust.test.ts`、`src/components/__tests__/claude-trust-waiting.test.tsx`。
- T0621（codex）：`electron/__tests__/codex-osc-state.test.ts`（版本判定：PATH 解析、Windows 的 shim 讀不到時判定不到、自訂 CLI、`execFile` 參數與 5 s timeout、`>= 0.163.0`、路徑 + mtime 快取、失敗不快取、`[codex-version]` 日誌、只用 `execFile` 的 source guard；派工：`osc` 在 MCP 決策之後記錄、舊版 / 無分頁 id / claude 不探測、`-c check_for_update_on_startup=false` 只給派工的 codex、自訂參數已有時不加、手動分頁的 `agent:bat-mcp-launch-args` 不加；query `agentStarted` false → true、`until: 'agent-started'`）、`electron/__tests__/codex-npm-shim-version.test.ts`（T0758：npm shim 追到原生 `codex.exe`，派工的 OSC 判定與手動分頁的 `--no-daemon` 共用）、`src/lib/__tests__/codex-terminal-state.test.ts`（版本門檻）、既有派工命令測試的期望值（`agent-prompt-command` / `dispatch-shell-family` / `bat-mcp-launch` / `workspace-agent-launch-dispatch`）；e2e `e2e/t0621-codex-osc-state.spec.ts`（真 codex TUI + 本機假 Responses API，不呼叫模型：信任資料夾 → `started: <ISO>`、未信任 git repo → exit 8 `unconfirmed`、`[codex-version] … (probed)` / `(cached)`；T1038 起未信任 git repo 的派工 → BAT 信任 → `started`，工作區自訂參數自帶 `projects` → exit 8 `unconfirmed`）。T1038（信任派工落點）：`electron/__tests__/codex-dispatch-trust.test.ts`（inline table / literal string / 路徑分隔、`userArgsSetCodexProjects`、三種 shell 引號、命令順序、resume / claude / agy 不加、worktree 以最終 cwd 重組與日誌、bash / pwsh 7 / PowerShell 5.1 / cmd 實跑傳參）。


## CLAUDE.md 原文（T1151 移出）

T1151（2026-12-20）把 CLAUDE.md 對應小節瘦身到摘要。下列是瘦身前 CLAUDE.md 該節被改寫或移出的行，逐字保留（含 🔴 必守規則的完整原文）；CLAUDE.md 仍留每條 🔴 規則句、唯一實作位置與本檔連結。本檔上文與下列原文不一致時，以較新的上文為準，並在改功能時一起更新。

### Worker 啟動確認（T0600，D154）

- 用途：helper 派工 exit 0 後塔台仍不知 Worker 是否真的啟動（BUG-151）。claude 的 `SessionStart` hook（async、無 matcher）經 `terminal:report-hook` 回報 `session-start`，狀態查詢揭露，helper 加 opt-in 等待。
- **契約**（T0600「介面契約」，CT 依此撰寫，不得單方更改）：`terminal:get-state` / `terminal:list` / `terminal:wait` 每個 state 回傳多 `agentStarted: true | false | null`（`true` 時 get-state / wait 另回 `agentStartedAt` ms；`null` = `blockedDetection: none`，無法判定，**不得**當成啟動失敗；T0621：`osc` 分頁以第一個 OSC 7501 為準，之前 `false`）；`terminal:wait` 多 `until: 'agent-started'`。helper `bat-terminal.mjs … --notify-id "$BAT_TERMINAL_ID" --wait-started <ms>`（上限 120000，必須帶 `--notify-id`）：stdout 最後一行 `  started: <ISO>` exit 0 / `  started: unknown` exit 0（stderr `wait-started: <CODE>`）/ `  started: unconfirmed` exit **8**（stderr `create: LAUNCH_UNCONFIRMED`，分頁不關閉）。不帶參數時輸出與 exit code 完全不變；舊 helper → `Unknown option '--wait-started'` exit 1、不建立分頁。
- 生命週期比照 `blocked`：PTY 結束 / restart / Terminal Server recovery 清除（結束紀錄保留 `agentStartedAt`），使用者輸入不清除，只記每個 PTY 第一次 `SessionStart`。
- claude 自己的設定關閉 hooks（managed / 使用者設定檔的 `disableAllHooks`、managed 的 `allowManagedHooksOnly`；`claudeHooksDisabledBy`，`electron/bat-mcp-launch.ts`）→ 參數照注入、分頁記 `blockedDetection: none`。🔴 hook 腳本規則沿用 T0590（exit 0、stdout 不輸出：`SessionStart` 的 stdout 會進對話上下文；不送 `source` 等 payload）。
- 方案 B（只記日誌）：派工指令寫入後 10 s 內輸出含 `command not found` 等 → `[agent-command] launch-suspect`（`LaunchSuspectWatcher`）。claude 信任提示（BUG-272 / T1097）：claude 分頁啟動命令後 5 分鐘內輸出含 `CLAUDE_TRUST_PROMPT_MARKERS`（claude 改字串時同步改）→ 記 `launch-suspect … pattern="claude folder trust"` 並顯示「等待使用者」⚠️（`ClaudeTrustPromptWatcher`，只讀輸出、不寫 PTY）；🔴 `agentStarted` / `--wait-started` 不變，派到沒信任過的資料夾仍回 `unconfirmed`，到分頁選 Yes 一次即可。
- codex（T0621 / D158）：helper 派工的 codex 先 `codex --version`（`createCodexOscVersionCheck`，`electron/codex-osc-version.ts`：`execFile` + 5 s timeout，路徑 + mtime 快取）；`>= 0.163.0` → 啟動即 `blockedDetection: osc`（`--wait-started` 可回 `started` / `unconfirmed`），確認不到 → `none`（🔴 回 `unknown`、絕不回 `unconfirmed`）。派工的 codex 命令另加 `-c check_for_update_on_startup=false`（`createAgentPromptCommandBuilder`，自訂參數已設時不加，手動分頁不加）。BUG-257 / T1038（D666）：codex 的「Trust this folder?」不送能讓 BAT 判定啟動的 OSC（0.172.0 完全不送；0.179.0 只送帶 `id=` 的子紀錄，BAT 不採用），派工（helper 與面板「▶ 執行」）的 codex 再加 `-c 'projects={'<spawn cwd>'={trust_level='trusted'}}'`（只信任該次 cwd、worktree 派工以最終 cwd 重組；🔴 inline table＋TOML literal string，不用點號寫法；自訂參數已含 `projects`、resume、手動分頁不加；唯一實作 `src/lib/codex-dispatch-trust.ts`）。codex 升版時必跑 `e2e/t0621-codex-osc-state.spec.ts`。

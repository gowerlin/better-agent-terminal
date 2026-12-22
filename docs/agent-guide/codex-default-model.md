# Codex 預設模型（T1060 / T1061，T1059 W1 / W2，D708；BAT fallback 改值 T1174；帳號目錄 T1176 / BUG-287）

Settings › 預設模型 之後的「Codex 預設模型」（`AppSettings.codexDefaultModel`）。填值後，codex-cli 分頁與 codex 派工以 `codex -m <model>` 啟動（T1060），Codex 面板（Codex Agent SDK）的新對話以它開始（T1061，見〈Codex 面板（T1061）〉）；留空時一切照舊。設計依據：T1059 回報區〈2〉〈3〉〈4〉；決策 D708（T1059 決策 1～5 全採 A）。

## 必守規則

- 🔴 **留空 = 現況逐字不變**：設定為空（或沒有這個鍵、或值無效）時，所有 codex 命令字串與 T1060 前完全相同；codex-cli 分頁與派工跟 Codex 自己的 `config.toml`（🔴 不帶 `-m`，BAT fallback 不進命令），Codex 面板的新對話用帳號目錄（codex home 的 `models_cache.json`）第一個可見模型，沒有目錄時才用 BAT fallback `BAT_DEFAULT_CODEX_MODEL`（T1174 起 `gpt-6.3-astra`，之前 `gpt-5.5`，見〈帳號目錄（T1176 / BUG-287）〉〈BAT fallback 改值紀錄〉）。
- 🔴 **自訂參數優先**：Agent 啟動參數（全域或工作區，PLAN-040）已指定模型時不加 `-m`。
- 🔴 **resume 不帶**：codex `resume`（被中斷分頁的恢復 `resumeCodexCliTab`、main `terminal:resume-interrupted-agent`）不加 `-m`，續接的 session 保留自己的模型（使用者中途 `/model` 換過的也不會被拉回）。
- 🔴 唯一實作 `codexModelLaunchArg`（`src/lib/codex-model-args.ts`，不 import electron / DOM）；只有兩個呼叫點：renderer `withBatMcpLaunchArgs`（`src/lib/bat-mcp-launch.ts`）內部與 `createAgentPromptCommandBuilder`（`electron/terminal-command-handlers.ts`）內部。不在 consumer 內聯、不改 `buildBatMcpLaunchArgs` / proxied channel `agent:bat-mcp-launch-args`。
- 只做全域一層（決策 2 A），不進 `src/lib/agent-launch-settings.ts`；工作區要不同的模型，用工作區「Agent 啟動參數」寫 `-m`（自訂參數優先，所以會蓋過全域設定）。

## 設定與驗證

| 項目 | 規則 |
|---|---|
| 鍵 | `AppSettings.codexDefaultModel?: string`（`src/types/index.ts`）；Claude 的 `defaultModel` 不動、不共用 |
| store | `settingsStore.setCodexDefaultModel(model): boolean`：trim；空 → `undefined`；無效 → 回 `false`、不存 |
| 檢查 | `normalizeCodexModelSetting`：trim 後 `/^[A-Za-z0-9][A-Za-z0-9._:-]*$/` 且 ≤ 128 字；🔴 不小寫化、不做 allow-list（決策 4 A）。`:` 收（本機 provider 的 tag，例 `gpt-oss:20b`），`/` 不收（Git Bash 可能當成路徑） |
| UI | `CodexDefaultModelField`（`src/components/SettingsPanel.tsx`，「預設 effort」之後）；無效時輸入框保留文字、顯示 `settings.codexDefaultModelInvalid`（`role="alert"`）、不存；提示文字寫留空 / 填寫（面板新對話、CLI 分頁、派工；續接與恢復沿用原模型）/ 自訂參數優先（只對 CLI 分頁與派工）三件事（T1061 補上面板）。字串 `settings.codexDefaultModel*` 三語 |
| 遠端 | 遠端視窗的 `settings:load` 是 proxied，分頁讀到的是遠端主機的設定；headless 派工讀 `<dataDir>/settings.json`，`readHeadlessTerminalSettings`（`electron/remote/headless-entry.ts`）把 `codexDefaultModel` 原樣帶過，值由 `codexModelLaunchArg` 檢查（T1060 Q-1：A） |

## 命令位置

```
分頁：codex [elevated -c] <BAT MCP -c 或 --no-daemon> -m <model> <自訂參數>
派工：codex <BAT MCP -c> -m <model> -c check_for_update_on_startup=false [-c projects 信任] <自訂參數> <prompt>
```

- renderer：`withBatMcpLaunchArgs(baseCommand, agentId, shell, extraArgs, terminalId?, sessionName?, opts?)` 在 `agentId === 'codex-cli'` 時於 BAT MCP 參數之後接 `-m`；MCP 參數取得失敗（舊 bat-server、例外）或 host 決定不注入時**仍**接（模型是這個視窗的設定，與 host 無關）。新開 / 還原 / 新增預設分頁 / ⏻ 重啟都經它；只有 `resumeCodexCliTab` 傳 `opts = { resume: true }`。送給 host 的 MCP 請求不變。
- 主行程：`createAgentPromptCommandBuilder` 在 `withBatMcpArgs` 之後、`check_for_update_on_startup` 之前接一次（helper 派工、面板「▶ 執行」`terminal:panel-dispatch`、worktree 派工以最終 cwd 重組的 `codexCommandForCwd` 都包含它）；resume build 傳 `{ resume: true }` → 不接。`codexWritesOsc(launchBase)` 照舊拿沒有 BAT 參數的命令判斷版本。
- 用 `-m <model>`，不用 `-c model=…`：沒有 TOML 引號，Windows PowerShell 5.1 剝雙引號的問題（BUG-256 / T1037）不存在。值經 `quoteArgForShell`；通過檢查的 id 在 posix / pwsh（含 5.1）/ cmd 都不需要引號。
- 不加的路徑：raw command 模式（`terminal:create-with-command`，本來就不加任何 BAT 參數）、`agentAutoCommand` 的 `preset.command` fallback（IPC 失敗時的錯誤路徑）。Claude / agy / gemini 不受影響。

## Codex 面板（T1061）

| 情況 | 面板的模型 |
|---|---|
| 新 session（分頁沒有 `sdkSessionId`，走 `startSession`） | 分頁存的 `model` → 設定（`normalizeCodexModelSetting` 為 `valid`）→ 帳號目錄第一個模型（T1176）→ `BAT_DEFAULT_CODEX_MODEL`（T1174 起 `gpt-6.3-astra`） |
| 續接（分頁有 `sdkSessionId`，走 `resumeSession`） | 照舊：`resumeSession` 收分頁存的 `model`（沒有就不帶，主行程沿用 session 的模型）；UI 初值是存的 `model` 或 `BAT_DEFAULT_CODEX_MODEL`，🔴 不套設定、也不套帳號目錄（D708 決策 3） |

- 🔴 唯一實作 `codexPanelModel(savedModel, setting, { resume, catalog })` / `codexPanelModelChoice`（同上，多回傳來源 `saved` / `setting` / `catalog` / `builtin`；`src/lib/codex-model-args.ts`）；`CodexAgentPanel.tsx` 的 `currentModel` 初值用 `codexPanelModel`、mount effect 用 `codexPanelModelChoice`（T1176 起各一次；T1061 時是 `codexPanelModel` 兩次）：`currentModel` 的初值與 mount effect 送給 `startSession` 的 `model`（同一個函式，畫面與實際 session 不會分岔）。設定留空時新 session 是 `BAT_DEFAULT_CODEX_MODEL`（T1061 前面板送空字串、由主行程補 `DEFAULT_CODEX_MODEL`；T1061 起面板直接送這個常數，主行程結果相同）。
- 🔴 預設值的字面值（T1174 起 `'gpt-6.3-astra'`，T1061 時是 `'gpt-5.5'`）只有一個常數 `BAT_DEFAULT_CODEX_MODEL`（`src/lib/codex-model-args.ts`）；主行程 `DEFAULT_CODEX_MODEL`（`electron/codex-agent-manager.ts`）= 這個常數，`options.model || DEFAULT_CODEX_MODEL` 的 fallback 保留。內建模型清單 `CODEX_MODELS` 裡 `gpt-6.3-astra`、`gpt-5.5` 那兩筆是清單項目、不是預設值，維持字面值；清單上的 BAT 註記（`· BAT default`）跟著 fallback 在 `gpt-6.3-astra` 那一筆。
- 設定只在面板 mount 時讀一次：已開著的面板不換模型；面板內換模型照舊走 `handleModelSelect`。
- effort：新 session 的 effort 照舊（分頁 `agentParams.effortLevel` → 全域 `defaultEffort` → `high`）送給 `startSession`；模型清單預取（`getSupportedModels`）完成後，`codexPanelStartEffort` 以 `codexEffortForModel`（T0373，T1061 從面板移到 `codex-model-args.ts`）判斷一次：模型不支援目前 effort → 改成模型的 `defaultEffort`（或最接近 `medium` 的支援值）、存進分頁 `agentParams`、等 `startSession` 的 IPC 完成後 `setEffort`（主行程會加一則「Codex reasoning effort updated to …」系統訊息）。支援、模型沒列 effort、使用者在清單到之前已換模型（`autoCorrectCodexEffort` 已處理）、續接 → 不動。設定留空（`gpt-6.3-astra`，effort 列 `low`～`persistent`、`defaultEffort` `low`）＋ `high` → 零變化；分頁存的 effort 是它沒列的 `minimal` → 校正一次成 `low`。
- 內建模型清單與 effort（T1173）：沒有 `models_cache.json` 時的內建清單 `CODEX_MODELS` 鏡像內嵌 codex 0.179.0 內建目錄（`codex debug models --bundled`）的 12 個可見模型（含顯示名稱、說明、effort、`defaultEffort`，第一個是 0.178.0 新增的 `gpt-6.3-astra`），之後保留較舊的項目。`CODEX_EFFORT_LEVELS` 最後多 `persistent`（只有 `gpt-6.3-astra` 列出）；其他模型選到 `persistent` 時照上面的規則校正成該模型的 `defaultEffort`。
- 🔴 校正**不看**分頁有沒有存 effort（T1061 Q-1，塔台裁示 A）：T1059〈2-6〉「新 session 且沒有分頁存的 effort」的前提不成立——`workspaceStore.addTerminal` 一律寫入 `normalizeAgentParams(agentPreset)`，codex-agent 的 `effortLevel` 定義預設是 `high`（`src/types/agent-profiles.ts`），新分頁一開始就「存了」`high`，與使用者自選無法區分（面板初值因此幾乎不會走到全域 `defaultEffort`）。只在模型不支援時才改，與換模型時的 `autoCorrectCodexEffort` 一致。
- 不做 Codex 獨立的 effort 設定（決策 5 A）。

## 帳號目錄（T1176 / BUG-287）

T1175 實測 `v0.8.5-pre.2`：設定留空時面板新對話用 `gpt-6.3-astra`，但 ChatGPT 登入帳號的目錄（`models_cache.json`）只列 `gpt-6-luna`、`gpt-5.6-luna`，送出被拒（`not supported when using Codex with a ChatGPT account`）；舊預設 `gpt-5.5` 也不在這個目錄。U-274：A（D1078）改成先看帳號目錄。

- **順序**（只影響 Codex 面板**新對話**）：分頁存的 `model` → 設定 → **帳號目錄**的第一個模型 → `BAT_DEFAULT_CODEX_MODEL`。帳號目錄 = `getSupportedModels` 回 `source: 'cache'` 的清單（`electron/codex-models.ts` `loadCodexModels` / `parseCodexModelsCache`：codex home = `CODEX_HOME` 或 `~/.codex`；只留 `visibility` 為 `list`（或沒有這個欄位）的項目、依 `priority` 排序）。沒有 cache、JSON 壞掉、形狀不對、沒有可見項目 → 清單是內建的（`source: 'builtin'`）→ 用 `BAT_DEFAULT_CODEX_MODEL`。
- 🔴 不另寫解析：`codexAccountCatalog(models)`（`src/lib/codex-model-args.ts`）只取 `getSupportedModels` 結果中 `source === 'cache'` 的 id（主行程選模型與面板的提示都用它）；不讀 `auth.json`、不送模型請求。
- 面板（`CodexAgentPanel.tsx` mount effect）：`codexPanelModelChoice` 回 `builtin`（新 session、沒有存的 `model`、設定留空或無效）時，`startSession` **不帶 `model`**，由主行程決定；start 完成後以 `getSessionMeta` 讀回主行程選的模型，更新模型按鈕並做那一次 effort 校正（`codexPanelStartEffort`）。有存的 `model` 或有效設定時照 T1061 直接送該模型。
  - 為什麼不在面板先讀清單：`claude:get-supported-models` 依 `sessionKinds` 路由（`electron/handlers/claude.ts`），session 開始前會落到 Claude manager、拿到 Claude 的模型清單（T1176 第一版 e2e 實測）。所以由主行程在 `doStartSession` 內直接呼叫 Codex manager 的 `getSupportedModels`。
- 主行程：`startSession` 沒收到 `model` 時由 `defaultModelForNewSession`（`electron/codex-agent-manager.ts`）以同一個 `getSupportedModels` 清單決定：`codexPanelModelChoice(undefined, undefined, { catalog: codexAccountCatalog(list) })`，沒有目錄 → `DEFAULT_CODEX_MODEL`；日誌 `[codex:<id>] no model given: <model> (<catalog|builtin>)`。session 開始後 `claude:status` 帶回這個模型，面板照舊存進分頁的 `model`（與 T1061 起面板自己送的模型相同處理）。
- **提示**：目前模型（不論來源：存的、設定、手動換的）不在帳號目錄時，輸入框上方顯示一行（`claude.codexModelNotInCatalog` 三語：「此帳號的模型清單沒有 <model>，送出可能失敗；請從清單選一個模型或到 Settings 改」，`data-codex-model-catalog-hint`）。🔴 只顯示：不自動換模型、不擋送出、不改設定與分頁存的 `model`；沒有 cache（內建清單）或清單還沒到時不顯示；面板等目錄決定模型的那段時間也不顯示（避免先閃一次 BAT fallback）。判斷唯一實作 `codexModelMissingFromCatalog`。
- **選中標記**：Codex 模型清單中目前模型那一項多一個 `✓ 已選`（`claude.codexModelSelected`，`data-codex-model-selected`、`aria-current="true"`；原本的 `active` class 不變）。Claude 面板的清單不變。
- Settings 提示 `settings.codexDefaultModelHint` 的「留空」改成「使用此帳號 Codex 模型清單（models_cache.json）的第一個模型（沒有清單時用 gpt-6.3-astra）」。
- 🔴 不變：codex-cli 分頁與派工命令（設定留空照舊不帶 `-m`；`codexModelLaunchArg` 只在既有兩處、只收設定）；`resumeSession` 不套用；`'gpt-6.3-astra'` 字面值仍只在 `BAT_DEFAULT_CODEX_MODEL`；effort 照 `codexPanelStartEffort` 以選定模型校正一次。

## BAT fallback 改值紀錄

| 工單 | 值 | 理由 |
|---|---|---|
| T1061 | `gpt-5.5` | 當時 Codex 面板的主行程預設 |
| T1174（U-272：A，D1071） | `gpt-6.3-astra` | 內嵌 codex 0.179.0（T1173）的內建目錄把 `gpt-5.5` 標成 Legacy；`gpt-6.3-astra` 是 codex 自己的預設（`priority` 1）。目錄兩者都標 `supported_in_api: true`，所以拿掉舊註解「`gpt-5.5` 只能 ChatGPT 登入」（只看目錄標示，沒有以 API key 實測） |

- 影響範圍只有 Codex 面板的新對話（以及主行程 `startSession` 沒收到 `model` 時）。🔴 codex-cli 分頁與所有派工在設定留空時命令逐字不變、不帶 `-m`（`electron/__tests__/codex-default-model.test.ts`、`src/lib/__tests__/bat-mcp-launch-codex-model.test.ts`、`codex-model-args.test.ts` 守住）。
- 已有對話的面板分頁不變：分頁存的 `model` 優先；續接不套 fallback。
- 新對話的 effort 照上面的 `codexPanelStartEffort` 規則：`gpt-6.3-astra` 不支援時校正一次成它的 `defaultEffort`（`low`）；不新增設定。

## 自訂參數已指定模型（`userArgsSetCodexModel`）

| 自訂參數 | 決定 |
|---|---|
| `-m` / `--model`（含 `--model=x`、`-mx` 黏寫） | `skipped(user-model-arg)` |
| `-c` / `--config` 設 `model=`（`-c model=x`、`-c 'model="x"'`、`--config=model=x`） | `skipped(user-model-arg)`；🔴 不誤中 `model_reasoning_effort=`、`model_provider=` 等（`model` 後面緊接 `\s*=` 才算） |
| `-p` / `--profile`（profile 可以自帶 model，`-m` 會蓋掉它） | `skipped(user-profile-arg)` |
| `--oss`（本機 provider 的預設模型不同） | `skipped(user-oss-arg)` |

判斷只看 BAT 拿到的那一串自訂參數（比照 `userArgsSetCodexUpdateCheck` / `userArgsSetCodexProjects`）。

## 日誌

一行 `[agent-command] codex model <tab|dispatch> decision=<decision>[ model=<id>]`：`tab` 由 renderer `window.electronAPI.debug.log` 寫，`dispatch` 由 builder 的 `deps.logger.log` 寫（測試 deps 沒有 `log` 時不寫）。`decision` = `setting` / `none` / `skipped(invalid)` / `skipped(resume)` / `skipped(user-model-arg)` / `skipped(user-profile-arg)` / `skipped(user-oss-arg)`。模型 id 不是機密，照原樣記；不記自訂參數。

## codex 共用 daemon 與 `-m`

- BAT 這邊的 `--no-daemon` 決策（`codexNoDaemonDecision` / `codexArgsRuleOutNoDaemon`）不看 `-m`，不用改。
- 查證（T1060，唯讀）：openai/codex `codex-rs/tui/src/daemon_startup.rs`（main，最後修改 commit `c3bef1e9ccd418f58ffd60064f67b0c378784818`，2026-12-03）的 `exclusion` 依序看 `--no-daemon`、`--oss`＋OSS endpoint env、workload identity、`CODEX_EXEC_SERVER_URL`、`--profile`，再交給 `config_exclusion`；`config_exclusion` 只看 `-c` 的 override（`cli_kv_overrides`：除了 `features.*`、`tui.fullscreen_transcript`、`suppress_unstable_features_warning` 的布林值以外都排除 daemon）、自訂 loader、`--strict-config`、`--dangerously-bypass-hook-trust`。**`-m` 不在 `cli_kv_overrides` 裡，也不在 `exclusion` 的判斷中 ⇒ `-m` 不會讓 codex 改走 embedded。**
- 實際影響：BAT MCP 有注入的分頁與派工本來就因 `-c mcp_servers.bat.*` 走 embedded；沒有注入的手動分頁在 codex `>= 0.156.0` 由 BAT 加 `--no-daemon`。剩下的情況（codex 太舊或版本探測失敗、而且沒有 MCP 參數）會連到共用 daemon，此時 `-m` 對該分頁的 thread 是否生效**未實測**（列在已知限制）。

## 已知限制

- Codex 面板只有新對話採用設定（T1061）；續接的面板對話維持原模型，已開著的面板不因改設定而換模型。面板不讀 Agent 啟動參數（自訂參數優先只適用 CLI 分頁與派工）。
- 面板 effort 校正那次 `setEffort` 會在新對話開頭留一則系統訊息「Codex reasoning effort updated to …」（與面板手動換 effort 相同）。
- 續接且分頁沒存 `model` 時，模型按鈕的初值是 BAT fallback（T1174 起 `gpt-6.3-astra`），主行程沿用 session 原本的模型；收到 session 回報的模型後按鈕更新並存進分頁。有帳號目錄時，收到回報前這段時間可能短暫出現「此帳號的模型清單沒有 gpt-6.3-astra」提示（T1176）。
- 帳號目錄只在面板 mount 時讀一次（T1176）：codex 之後更新了 `models_cache.json`，已開著的面板不重讀；新開面板才會用新的目錄。目錄是 codex CLI 自己寫的快取，BAT 只讀；帳號換了但 cache 沒更新時，BAT 看到的仍是舊目錄。
- `agentAutoCommand` 的 `preset.command` fallback（IPC 失敗）與 raw command 模式不加 `-m`。
- 連到共用 daemon 的 codex 分頁（見上節）上 `-m` 是否生效未實測。
- 設定不會改變已經在跑的分頁；⏻ 重啟或新開才套用。

## 驗證

- 單元：`src/lib/__tests__/codex-model-args.test.ts`（檢查、自訂參數判斷、三種 shell 引號）、`src/lib/__tests__/bat-mcp-launch-codex-model.test.ts`（renderer 包裝：空設定逐字不變、MCP 取得失敗仍接、resume 不接、其他 agent 不接）、`electron/__tests__/codex-default-model.test.ts`（派工：空 / 無效設定 × 8 種 build × 有無 MCP 逐字不變、參數順序、worktree 重組、resume、自訂參數、headless 讀設定、source guard）、`src/components/__tests__/settings-codex-default-model.test.tsx`（Settings 欄位存檔 / 無效不存 / 三語）。
- 單元（T1061）：`src/lib/__tests__/codex-panel-model.test.ts`（`codexPanelModel` 空 / 無效 / 有值 / 存的優先 / 續接；`codexPanelStartEffort`；`codexEffortForModel`；三語提示提到面板；source guard：主行程 `DEFAULT_CODEX_MODEL = BAT_DEFAULT_CODEX_MODEL`、面板沒有 `'gpt-5.5'` 字面值、`codexPanelModel(` 恰 2 次；T1174 起另守 `codex-model-args.ts` 的引號字面值 `'gpt-6.3-astra'` 恰 1 次（`BAT_DEFAULT_CODEX_MODEL`）、主行程只剩清單那 1 次、面板沒有）、`src/components/__tests__/codex-panel-default-model.test.tsx`（真面板：`startSession` 的 `model`、模型按鈕、續接的 `resumeSession` 參數、effort 校正一次且在 start IPC 之後、存的 effort 不支援也校正、空設定＋`high` 零變化、續接不校正）。
- Source guard：`codexModelLaunchArg(` 在 `src/lib/bat-mcp-launch.ts` 恰 1 次、在 `electron/terminal-command-handlers.ts` 恰 1 次且在 `createAgentPromptCommandBuilder` 內、在 `check_for_update_on_startup` 之前；`WorkspaceView.tsx` 只有 `resumeCodexCliTab` 帶 `{ resume: true }`。`bat-mcp-launch.test.ts` 既有的 5 / 4 / 1 計數不變。
- 實機（待驗收）：設非預設模型 → 開 codex-cli 分頁（狀態列看模型）、⏻ 重啟、派一張 codex Worker（`--wait-started` 仍 `started`）；清空設定後再開一次，確認回到 config 的模型。
- 單元（T1174）：`electron/__tests__/codex-models.test.ts`（內建清單只有 `gpt-6.3-astra` 帶 `BAT default` 註記且等於 `BAT_DEFAULT_CODEX_MODEL`、`gpt-5.5` 回到目錄說明）；`codex-panel-model.test.ts` 的 `gpt-6.3-astra` effort 校正（`minimal` → `low`）。
- 單元（T1176）：`codex-panel-model.test.ts`（`codexAccountCatalog`、`codexPanelModelChoice` 四層順序、無 cache / 無可見項目 / 讀失敗 → 內建、續接不套目錄、`codexModelMissingFromCatalog`、三語字串、source guard：設定留空時面板不帶 `model` 開始、mount effect 在 `startSession` 前不呼叫 `getSupportedModels(`、之後讀 `getSessionMeta`、不自己解析 cache、主行程只在沒收到 `model` 時用目錄）、`electron/__tests__/codex-models.test.ts`（暫存 `CODEX_HOME` 的 cache → `getSupportedModels` → 新對話模型 `gpt-6-luna`；壞 cache / 沒有 cache → `gpt-6.3-astra`；主行程 `defaultModelForNewSession`）、`electron/__tests__/codex-default-model.test.ts`（目錄不進 CLI 分頁與派工命令）、`codex-panel-default-model.test.tsx`（真面板：設定留空時 `startSession` 不帶 `model`、start 完成後以 `getSessionMeta` 顯示主行程選的模型並校正 effort 一次、沒有 meta 照舊顯示 fallback、內建清單不提示、設定 / 存的模型不在目錄 → 提示且不改、選中標記）。
- e2e（T1176）：`e2e/t1175-acceptance-pre2-models.spec.ts` 的 C1 / C2 / D 依帳號目錄判斷預設（有 cache → 目錄第一個模型；沒有 → `gpt-6.3-astra`），C4 看提示，C1b～C3b（空的 `CODEX_HOME`）照舊 `gpt-6.3-astra`。
- 實機（待驗收，T1061）：Codex 面板新開兩次（設定空 → `gpt-5.5`，T1174 起 → `gpt-6.3-astra`；有值 → 該模型，送一則訊息確認回覆正常）；還原一個已有對話的舊面板分頁（重開 BAT），確認模型不變；設定填只支援較低 effort 的模型時，新面板的 effort 選單變成模型支援的值。

## CLAUDE.md 原文（T1151 移出）

T1151（2026-12-20）把 CLAUDE.md 對應小節瘦身到摘要。下列是瘦身前 CLAUDE.md 該節被改寫或移出的行，逐字保留（含 🔴 必守規則的完整原文）；CLAUDE.md 仍留每條 🔴 規則句、唯一實作位置與本檔連結。本檔上文與下列原文不一致時，以較新的上文為準，並在改功能時一起更新。

### Codex 預設模型（T1060，D708）

- 用途：Settings「Codex 預設模型」（`codexDefaultModel`，只有全域一層）填值後，codex-cli 分頁（新開 / 還原 / ⏻）與 codex 派工（helper、面板「▶ 執行」）以 `-m <model>` 啟動；分頁在 BAT MCP 參數之後，派工在 MCP 參數之後、`check_for_update_on_startup` 之前。Codex 面板（T1061）的**新對話**也用它（UI 初值與 `startSession` 同一個 `codexPanelModel`：分頁存的 `model` → 設定 → `BAT_DEFAULT_CODEX_MODEL` = `gpt-5.5`，主行程 `DEFAULT_CODEX_MODEL` 引用同一個常數）；🔴 續接（`resumeSession`）不套設定；新 session 在模型清單到時，模型不支援目前 effort 就以 `codexEffortForModel` 校正一次（不看分頁存的 effort：新分頁一律存了 `high`）。

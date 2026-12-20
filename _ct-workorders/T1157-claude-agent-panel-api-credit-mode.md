---
schema_version: 1
schema_kind: workorder
id: T1157
title: "PLAN-078 W5：Claude Agent 面板的 API 額度模式（key 只進該面板 SDK spawn 的 options.env，面板標頭顯示 apiKeySource；先以假 key 實測 SDK 帶 key 的行為）"
type: implementation
status: DONE
repo: better-agent-terminal
priority: P2
sizing: M
isolation: worktree
created_at: "2026-12-20T16:29:08+08:00"
started_at: "2026-12-20T16:30:20+08:00"
updated_at: "2026-12-20T16:58:40+08:00"
completed_at: "2026-12-20T16:58:40+08:00"
session_ids:
  - "dacf1bc2-e157-40cb-864b-ed7cc33fab34"
depends_on: [T1156]
related:
  - "PLAN-078；T1146 回報區〈二、A2〉（`sdkSpawnEnv` 加 `apiKey`、比照 T0814 `ELECTRON_RUN_AS_NODE` 只進 `options.env`、面板標頭顯示 `accountInfo().apiKeySource`）；W1 T1148 `apiCreditEnv()`；W2 T1153 `creditMode` / 拒絕代碼；U-245（使用者：W5、W6 依序安排，D1002）"
affects_files:
  - electron/claude-agent-manager.ts
  - electron/__tests__/*claude*.test.ts
  - electron/__tests__/*credit*.test.ts
  - electron/main.ts
  - electron/preload.ts
  - electron/handlers/**
  - src/lib/credit-mode.ts
  - src/lib/__tests__/**
  - src/types/**
  - src/components/**
  - src/stores/**
  - src/locales/**
  - src/styles/**
  - docs/agent-guide/api-credit-mode.md
  - docs/agent-guide/claude-agent-sdk-cli.md
  - CLAUDE.md
  - _ct-workorders/T1157-claude-agent-panel-api-credit-mode.md
renew_count: 0
worker_question_timeout: 30
interaction:
  mode_hint: yolo
  interactive: false
  intervention_type: context-dependent
memory_overrides:
  - "🔴 階段一先實測（不寫產品碼）：在 repo 外暫存目錄（`%TEMP%/bat-t1157/`，收單前刪）用 repo 內的 `@anthropic-ai/claude-agent-sdk` 寫最小腳本，以**假 key**（執行期組字串）放進 `query()` 的 `options.env.ANTHROPIC_API_KEY`、暫存 `CLAUDE_CONFIG_DIR`（不讀寫 `<使用者資料夾>/.claude`、`.claude.json`），確認並回報：① init / `accountInfo()` 的 `apiKeySource`（或對應欄位）；② 不會停在互動式「要不要用這把 key」詢問；③ 暫存 config 的 `.claude.json` 有沒有寫入 key 片段（`customApiKeyResponses` 等）；④ 假 key 的失敗訊息形狀（之後面板要怎麼顯示）。只用假 key，不得以真實 key 發請求、不得讀 `%LOCALAPPDATA%/bat-plan078/`。若 ② 會卡住或 ③ 會寫入 key 片段 → 停下以 `T1157 提問` 問塔台，不進階段二。"
  - "🔴 PLAN-078 原則 1（預設零變化）：沒有 API 模式的 Claude Agent 面板、所有終端分頁、塔台、派工的 spawn env 與命令逐字不變；`ELECTRON_RUN_AS_NODE` / `CLAUDE_CODE_ENABLE_TODO_TOOLS` 等既有 `sdkSpawnEnv` 行為不變。key 只放進該面板 SDK spawn 的 `options.env`，🔴 絕不寫全域 `process.env`（CLAUDE.md「Claude Agent SDK / CLI」T0814 規則）。"
  - "🔴 原則 2（key 不外洩）：key 只由主行程經 W1 `apiCreditEnv()` 取得；renderer、IPC 參數 / 回傳、事件、日誌（只記 `creditMode=api`）、存檔、session 歷史檔都不得有 key 或其片段。原則 3：面板有固定「API」標示，標頭顯示 `apiKeySource`（取不到就不顯示，不猜）。"
  - "🔴 拒絕與不退回：沿用 W2 的 `API_KEY_UNAVAILABLE` / `AUTH_TOKEN_INHERITED` / `API_MODE_LOCAL_ONLY`；遠端 profile 視窗（面板 SDK 跑在遠端主機）一律拒絕、不送 key；被拒時不建立 / 不啟動 API 模式面板、不退回一般面板。續接（resume）、⏻、BAT 重開後的同一面板維持 API 模式（只存旗標）。"
  - "🔴 CLAUDE.md 目前 99,888 字元，改後必須 ≤ 100,000（Python `len`，LF）：W5 一行（必守規則＋唯一實作）；空間不夠時精簡 PLAN-078 小節非 🔴 文字，🔴 規則句原文不得刪改，被改寫原文逐字留在 `api-credit-mode.md`「CLAUDE.md 原文」節。"
  - "🔴 整個 repo 金鑰樣式 grep 維持 0；公開 repo（D176）：回報區與 commit 不寫家目錄。不 push、不發版。"
  - "🔴 yolo：問題依 ct-exec § Questions For Tower 問塔台，不問使用者。"
---

# T1157 — Claude Agent 面板的 API 額度模式（PLAN-078 W5）

## 背景

PLAN-078 W0～W4 已在 `v0.8.4-pre.2` 發佈並以真 key 實機確認（D1001）。官方說明附送 API 額度涵蓋 Agent SDK（用連結組織的 key 時），而互動式 Claude Code 不在範圍內；BAT 的 Claude Agent 面板就是經 Agent SDK 執行，是「想對話又要扣附送額度」最合適的形式（T1146〈A2〉）。T1146 實測互動式 CLI 帶 key 會詢問、並把 key 末 20 碼寫進 `.claude.json`；SDK 路徑是否也這樣要先確認（階段一）。

## 任務

**階段一：實測（見 memory_overrides 第 1 點）**，結果寫進回報區〈實測〉。

**階段二：實作**（階段一通過才做）：

1. 入口：比照 W2，「+」選單加「Claude Agent（API 額度）」（或你評估更合適、且同樣明確的入口，回報說明）；key 未設定 / 遠端時停用並說明。資料只存旗標（沿用 `creditMode: 'api'` 與 `src/lib/credit-mode.ts`，新增內容放獨立段落）。
2. 注入：主行程在建立該面板的 SDK query 時以 `apiCreditEnv()` 取 key，經 `sdkSpawnEnv` 的新選項只放進 `options.env`；拿到繼承的非空 `ANTHROPIC_AUTH_TOKEN` 時拒絕（同 W2）。唯一實作寫清楚（例：`sdkSpawnEnv(runtime, { electronRunAsNode, apiKey })`）。
3. 標示：面板與縮圖「API」徽章、標題後綴經 `setAutoTitle`；標頭顯示 `apiKeySource`（`readQueryInit` / `accountInfo` 已有，見 `electron/claude-agent-manager.ts`）。
4. 成本提示：API 模式面板在模型選擇旁顯示一行提示（例：「API 額度模式依用量計費，批次建議 Haiku / Sonnet」），不改預設模型。
5. 測試：沒有旗標時 `sdkSpawnEnv` 結果逐字不變（含 source guard）、有旗標才有 key、全域 `process.env` 不被寫入、拒絕三種、遠端拒絕、resume / ⏻ 保留旗標、日誌 / IPC / 存檔 / session 歷史不含假 key 任何 8 碼片段。
6. docs：`api-credit-mode.md` 新節「Claude Agent 面板（W5 / T1157）」（含階段一實測結果）；`claude-agent-sdk-cli.md` 補一句；CLAUDE.md W5 一行（字數限制）。
7. commit 到 `ct/T1157`。

## 驗證

- `npm run typecheck` = 0、`npm run typecheck:electron` = 0、`npx vite build` 成功、`npm run test:unit` 全過。
- 實機（隔離實例＋隔離 userData、**假 key**）：開 API 模式面板 → 送一則訊息，畫面顯示認證失敗類錯誤（假 key 預期）且標頭 `apiKeySource` 為 key 來源；一般面板同時不受影響（不送訊息也可，檢查 spawn env 記錄 / 測試鉤子）；清除 key 後入口停用、建立被拒；userData 與 session 歷史無假 key 片段。
- 回報區寫 `base_sha` / `validated_sha` / `head_sha`；列出給使用者的真 key 實機確認步驟（塔台轉 A-n）。

---

## 回報區

### 完成狀態

- **狀態**：DONE（階段一實測通過 → 階段二實作完成；驗證關卡全過、實機以假 key 確認）
- **session_id**：dacf1bc2-e157-40cb-864b-ed7cc33fab34

### 落地檢查

- 結果：PASS。C-0：frontmatter `repo` = `better-agent-terminal`，`basename "$CT_HOME"` = `better-agent-terminal`。C-1：工單在 `$CT_HOME/_ct-workorders/` 下。C-3：`affects_files` 抽查的路徑都在。C-2：工單沒有 `branch` 欄位。
- `CT_HOME` 有設定（worktree 隔離）、`CT_WORKTREE_BRANCH` = `ct/T1157`、`BAT_WORKSPACE_ID` = `cc0afc4a-57e9-4f41-b2ed-a2d8bac9e36b`（只是紀錄）。
- worktree 原本沒有 `node_modules`：依 CLAUDE.md 以 `npm ci` 安裝後再跑關卡。

### 實測（階段一，假 key）

暫存目錄（repo 外，`%TEMP%/bat-t1157/`，已刪）以 repo 內 `@anthropic-ai/claude-agent-sdk` `0.3.331`＋內嵌 `@anthropic-ai/claude-code` `2.1.331` 跑最小腳本：`query()` 的 `options.env` 放執行期組字串的**假 key**；`CLAUDE_CONFIG_DIR` / `HOME` / `USERPROFILE` 指向暫存目錄；去掉繼承的 `CLAUDE*` / `ANTHROPIC_*`；`claude-haiku-5-5`、`maxTurns: 1`。沒有用真實 key、沒有讀 `%LOCALAPPDATA%/bat-plan078/`。

| 項目 | 結果 |
|---|---|
| ① `apiKeySource` | `system/init` 與 `accountInfo()` 都是 `ANTHROPIC_API_KEY`；`accountInfo()` = `{ tokenSource: 'none', apiKeySource: 'ANTHROPIC_API_KEY', apiProvider: 'firstParty' }` |
| ② 互動式詢問 | 沒有。2.5 秒內以 401 結束 |
| ③ key 片段寫入 | 沒有。暫存 config 下 6 個檔（`.claude.json`、其備份、session jsonl、模型目錄快取、plugin store）都沒有假 key 的任何 8 碼片段或末 20 碼；`.claude.json` 沒有 `customApiKeyResponses` |
| ④ 失敗形狀 | assistant 訊息 `error: 'authentication_failed'`、文字 `Invalid API key · Fix external API key`；`result` `is_error: true`、`api_error_status: 401`、`total_cost_usd: 0`；`query()` 之後丟出 `Claude Code returned an error result: Invalid API key · Fix external API key`；stderr 空。面板沿用既有顯示路徑 |

②、③ 都沒有問題，依工單進入階段二（沒有提問）。

### 實作摘要

1. **入口**：縮圖列「+」選單在「Claude Agent」後面加「Claude Agent（API 額度）」（有「API」徽章；Claude Agent 沒列出時放在 agent 清單最後）。選這個位置是因為它就是「帶 key 的 Claude Agent」，緊鄰一般版最容易對照。可用性與 W2 的終端項目相同（`useApiCreditTerminal` 的 `disabledReason`：沒有 key、遠端視窗 → 停用並顯示原因）。資料只存旗標（`creditMode: 'api'`，沿用 `TerminalInstance.creditMode`）；`src/lib/credit-mode.ts` 新增獨立段落「Claude Agent panel」，W2 段落不動。
2. **注入**：唯一實作 `sdkSpawnEnv(runtime, { electronRunAsNode, apiKey })`（`electron/claude-agent-manager.ts`）。沒有 `apiKey` 時結果與 T1157 前逐字相同；有時才把 key 放進該次 spawn 的 `options.env`（先移除繼承的同名變數，Windows 不分大小寫）。主行程以 `ClaudeAgentManagerDeps.creditEnv`（main.ts 接 key store）在**每次 query 前**取 key（`resolvePanelCredit`），只用在 `runQuery` / `forkSession`；`getSupportedModels`（不發模型請求）永遠不帶。繼承到非空 `ANTHROPIC_AUTH_TOKEN` → 拒絕（同 W2）。全域 `process.env` 從不寫入。
3. **拒絕與不退回**：`claude:start-session`（options 的 `creditMode`）/ `claude:resume-session`（第 14 個參數，`PANEL_RESUME_CREDIT_ARG`）帶旗標時，沿用 W2 的 `creditModeRefusalOf`（RemoteServer 連線、helper、headless → `API_MODE_LOCAL_ONLY`）＋ `AUTH_TOKEN_INHERITED` / `API_KEY_UNAVAILABLE`，回 `{ ok: false, code }` 且不建立 session。遠端 profile 視窗在 main.ts proxied 路由轉送前就拒絕（`panelCreditModeProxyRefusal`），key 不送遠端。renderer：從未對話的面板移除＋toast；有對話紀錄的面板保留、不啟動、面板內顯示原因。query 前 key 不見了 → 不送、`claude:error` 帶代碼，面板顯示「訊息未送出（不會改扣訂閱）」。
4. **保留模式**：renderer 每次 start / resume / `/resume` 都帶旗標；主行程另以 session id 記住（`apiCreditSessions`），resume / reset / 休眠重建 session 物件也不會掉，`disposeSession` 才移除。fork 出的新面板也是 API 面板（旗標＋標題）。
5. **標示**：標題後綴 ` · API`（`setAutoTitle`）、縮圖與主面板標題列「API」徽章（沿用 W2 的 `isApiCreditTerminal`）；面板模型列另有「API」徽章、`key 來源：<apiKeySource>`（`accountInfo()` 的值，`panelApiKeySourceLabel` 只接受短標籤，取不到不顯示）、成本提示「API 額度模式依用量計費，批次建議 Haiku / Sonnet」（不改預設模型）。
6. **日誌**：只有 `creditMode=api`、id 前 8 碼與代碼；API 面板的 stderr / 錯誤文字 / 堆疊在記錄或送出前把 key 換成 `[REDACTED:api-credit-key]`（實測 CLI 不印 key，只是保險）。

### 變更檔案

- `electron/claude-agent-manager.ts`：`sdkSpawnEnv` 的 `apiKey`、`creditEnv` dep、`apiCreditSessions`、`resolvePanelCredit` / `panelCreditRefusal` / `isApiCreditSession`、`runQuery` / `forkSession` 取 key 與拒絕、`startSession` / `resumeSession` 的 `creditMode`、`disposeSession` 清除。
- `electron/handlers/claude.ts`：start / resume 的旗標與檢查、`ClaudeHandlerDeps.creditModeLocal`。
- `electron/main.ts`：Claude deps 的 `creditEnv`、`creditModeLocal: true`、proxied 路由拒絕。
- `electron/preload.ts`、`src/types/electron.d.ts`：start options `creditMode`、resume 第 14 個參數（只在有旗標時送）、`getAccountInfo` 的 `apiKeySource`。
- `src/lib/credit-mode.ts`：新段落（見上）。
- `src/components/apiCreditPanel.ts`（新）、`ClaudeAgentPanel.tsx`、`ThumbnailBar.tsx`、`WorkspaceView.tsx`、`useApiCreditTerminal.ts`；`src/locales/{en,zh-TW,zh-CN}.json` 新增 `apiCreditPanel.*`；`src/styles/panels.css`。
- 測試：`electron/__tests__/api-credit-panel.test.ts`（新，24 項）、`src/components/__tests__/api-credit-panel.test.tsx`（新，19 項）、`electron/__tests__/api-credit-key.test.ts`（source guard 改為兩個呼叫者）。
- 文件：`docs/agent-guide/api-credit-mode.md` 新節「Claude Agent 面板（W5 / T1157）」（含階段一實測）＋「T1157 改寫前的原文」；`docs/agent-guide/claude-agent-sdk-cli.md` 補一條；`CLAUDE.md` W5 一行。

### CLAUDE.md

- 改前 99,888 → 改後 **99,984** 字元（Python `len`，LF）。
- 新增 W5 一行（必守規則＋唯一實作）。空間不夠，精簡 PLAN-078 小節的非 🔴 文字：用途行、W2 行開頭的描述、W3 行結尾「；見 docs」、W4 行的檔名括號、唯一實作行的「`main.ts` / `preload.ts` / `App.tsx` 只接線」、連結行的說明文字。
- W1 那行 🔴 規則結尾的事實描述「唯一呼叫者是 W2 的 PtyManager `creditEnv`」改為「呼叫者只有 W2 PtyManager 與 W5 ClaudeAgentManager 的 `creditEnv`」：W5 多了一個呼叫者，不改就與程式不符（T1153 也這樣改過同一句；source guard 同步改）。規則本身（只給主行程、source guard 釘呼叫者）不變。
- 所有被改寫的原文逐字留在 `api-credit-mode.md`「T1157 改寫前的原文」。

### 驗證

在 `head_sha` 上執行：

- `npm run typecheck` = 0、`npm run typecheck:electron` = 0。
- `npm run test:unit`：675 files passed / 2 skipped；11,970 tests passed / 44 skipped。
- `npx vite build` 成功。
- `grep -E "sk-ant-[A-Za-z0-9_-]{20,}"` 對 `git ls-files` 全部 = 0 檔。
- 新測試涵蓋：沒有旗標時 `sdkSpawnEnv` 與 T1157 前公式逐字相同（三種 runtime × fallback）＋ source guard；有旗標才有 key；全域 `process.env` 不寫入；三種拒絕＋headless；遠端（proxied 拒絕位置的 source guard、RemoteServer 連線、helper）；resume（含不帶旗標的舊呼叫）/ reset / fork 保留；日誌 / 事件 / session 狀態 / 存檔不含假 key 任何 8 碼片段；選單位置與停用；三語鍵一致。

**實機**：隔離實例＋隔離 userData（Playwright `launchIsolated`，Windows）。用臨時 spec 跑，跑完即刪、沒有 commit。instance env 去掉繼承的 `ANTHROPIC_*` / `CLAUDECODE` / `CLAUDE_CODE_*`，`CLAUDE_CONFIG_DIR` 指向空的暫存目錄（未登入）。假 key 在執行時才組出來。

1. 沒有 key：「+」選單的「Claude Agent（API 額度）」`aria-disabled=true`，顯示「未設定 API 額度 key：請到 Settings → 進階設定」。
2. 存假 key 後：選單順序「… Claude Agent | Claude Agent（API 額度）API | Claude CLI …」。點它 → 存檔 `agentPreset=claude-code`、`creditMode=api`、標題 `Claude Agent · API`；面板與縮圖各有「API」徽章，模型列有成本提示。
3. 送「Reply with OK only.」：
   - 面板顯示 `Invalid API key · Fix external API key`（假 key 預期）；
   - 模型列顯示「key 來源：ANTHROPIC_API_KEY」；
   - 不再出現「Claude 尚未登入」引導卡（見〈偏離〉）。
   - 主行程日誌：`[Claude] session=<8> creditMode=api`，以及以 ` creditMode=api` 結尾的 `runQuery`。
4. 同時開一般「Claude Agent」並送訊息：
   - 沒有徽章、沒有 key 來源、沒有成本提示；
   - 它的 `runQuery` 日誌行**沒有** `creditMode=api`；
   - 因為隔離 config 未登入，顯示既有的未登入引導（與 T1157 前相同）。
5. 清除 key：
   - 選單項目變回停用；
   - 直接呼叫 `claude.startSession(…, { creditMode: 'api' })` → `{ ok: false, code: 'API_KEY_UNAVAILABLE' }`；
   - 點停用項目，分頁數 4 → 4；
   - 回到既有 API 面板再送訊息 → 面板顯示「沒有可用的 API 額度 key（未設定或無法解密）：訊息未送出（不會改扣訂閱）。…」；
   - 日誌 `refused: API_KEY_UNAVAILABLE`。
6. 以位元組掃描隔離 userData（48 檔）與隔離 Claude 設定目錄（7 檔，含 session 歷史 jsonl）：假 key 任何 8 碼片段都是 **0 筆命中**。
7. 結束後 Terminal Server 已不在；隔離 userData、暫存目錄、`e2e-results` 都已刪。

### SHA

- `branch`：`ct/T1157`
- `base_sha`：`2b198d23dc335b92901cbc22797e19771b3603a7`
- `validated_sha`：`ab835b0a8759632ec27424f9e2226c9e4b05dc34`
- `head_sha`：`ab835b0a8759632ec27424f9e2226c9e4b05dc34`
- 第一輪關卡在 base 加上未 commit 的變更時跑過；commit 後在 `head_sha` 重跑全部關卡（typecheck ×2、test:unit、vite build、金鑰 grep），所以 `validated_sha` = `head_sha`。

### 給使用者的真 key 實機確認步驟（塔台轉 A-n）

1. 安裝含 T1157 的版本，確認 Settings → 進階「API 額度 key」已存 key。建議用 A-50 那個設了月上限的專用 workspace key。
2. 縮圖列「+」→「Claude Agent（API 額度）」，確認：
   - 標題是「Claude Agent · API」，縮圖與標題列有「API」徽章；
   - 模型列有成本提示。
3. 模型選 `claude-haiku-5-5`，在沒有大型 CLAUDE.md 的工作區送一則短訊息（例「OK」）。確認：
   - 正常回覆；
   - 模型列出現「key 來源：ANTHROPIC_API_KEY」；
   - 沒有跳出「要不要用這把 key」之類的詢問。
4. 到 Claude Console 的 Usage 看，該 workspace / key 有這次用量，而且 claude.ai 訂閱的用量沒有增加。
5. 同時開一般「Claude Agent」送一則訊息，確認：
   - 沒有徽章與 key 來源；
   - 用量算在訂閱（Console 沒有新增）。
6. 選用：在 API 面板按 fork 或 `/resume`，新面板或續接後仍有「API」徽章、仍扣 API 額度。
7. 選用：Settings 清除 key 後在 API 面板送訊息，應顯示「訊息未送出（不會改扣訂閱）」，Console 沒有新用量。
8. 確認後把 `<使用者資料夾>/.claude.json` 的 `customApiKeyResponses` 與 BAT 日誌各看一次，應沒有 key 片段（階段一以暫存 config 實測沒有，這步是確認真實 config 也一樣）。

### 偏離

- **API 面板不顯示「Claude 尚未登入」引導卡**：工單沒有列這項，在實機發現後加入，仍在 `affects_files` 範圍內。引導卡依 `claude auth status`（claude.ai 登入）判斷；API 面板用 key 認證，key 失敗時跳出這張卡會誤導使用者去登入。一般面板的行為不變。有 source guard。
- CLAUDE.md W1 那行 🔴 規則結尾的事實描述改寫（見〈CLAUDE.md〉）。
- `claude:start-session` handler 改成解構後把 options 傳下去（`{ creditMode, ...opts }`）。沒有旗標時傳給 manager 的內容與 T1157 前相同，但物件換成新的副本，測試以內容與鍵比對。

### 遭遇問題

- 無阻斷。臨時 spec 前幾輪失敗都是 selector 問題，產品程式不受影響：
  - Escape 關不掉「+」選單；
  - 空工作區本來就會建一個預設 Claude Agent；
  - 縮圖沒有 `data-terminal-id`。

### 後續（給塔台）

- `docs/agent-guide/README.md` 的 `api-credit-mode.md` 索引說明只寫到 W1（W2～W5 都沒列）。它不在本單 `affects_files`，所以沒改，建議下一張文件單一起補。
- 模型清單（`getSupportedModels`）以訂閱登入的 CLI 讀取（不發模型請求），可能與 key 能用的模型不同。已寫進 docs〈已知限制〉。

### 互動紀錄

- [16:30] 開工：讀工單、`_local-rules.md`、CLAUDE.md；CT_MODE=yolo。之後完成階段一實測（見〈實測〉），②③ 都沒有問題，不觸發停止條件，沒有向塔台提問，進入階段二。
- [16:48] 實機（截圖時間戳）發現 API 面板在 key 認證失敗後顯示「Claude 尚未登入」引導卡 → 決定 API 面板略過引導（範圍內，見〈偏離〉）。
- [16:57] 在 `head_sha` 重跑全部關卡通過，寫回報。

### Commit

- 產品：`ab835b0a` feat: API credit mode for the Claude Agent panel (PLAN-078 W5, T1157)（`ct/T1157`）
- 工單：見本檔收尾 commit（`$CT_HOME`，`git commit --only`）
- 不 push、不發版。

---
schema_version: 1
schema_kind: workorder
id: T1214
title: "Git 面板 AI 產生 commit 訊息（PLAN-081）：提交按鈕左邊加按鈕，依 staged 內容以 Claude（訂閱、Haiku）產生訊息、跟 repo 最近的風格，填入提交框不送出；遠端視窗也支援"
type: implementation
status: DONE
repo: better-agent-terminal
project: PLAN-081
priority: P2
sizing: M
isolation: worktree
credit: api
api_max_budget_usd: 15.21
api_cost_usd: 6.44
created_at: "2027-01-02T18:36:19+08:00"
started_at: "2027-01-02T18:37:31+08:00"
updated_at: "2027-01-02T18:51:55+08:00"
completed_at: "2027-01-02T18:51:55+08:00"
session_ids:
  - "38eb408b-a4fa-4e0b-bba5-c1d220f361b3"
depends_on: []
related:
  - "使用者需求（2027-01-02 18:33）＋U-315：A、U-316：A、U-317：A、U-318：A（D1180）"
  - "Git 面板：`src/components/git-panel/WorkingChangesPanel.tsx`（提交框與提交按鈕）、`git-write-types.ts`、`electron/git/vscode-git/bat-git-service.ts`、`electron/handlers/git.ts`（T1202 / T1212 / T1213 的 channel 寫法：proxied、path-aware `first-string`、拒 `ctx.helper`）"
  - "Claude 呼叫：`electron/claude-agent-manager.ts`（`sdkSpawnEnv`、`BAT_BUILTIN_MODELS` 的 `claude-haiku-5-5`）、`electron/claude-runtime-router.ts` `resolveClaudeRuntime`、`src/lib/claude-error-classify.ts` `classifyClaudeError`、`src/lib/terminal-output-redaction.ts` `redactTerminalSecrets`"
  - "CLAUDE.md「Git 面板的寫入操作」「Claude Agent SDK / CLI」（`ELECTRON_RUN_AS_NODE` 只經 `options.env`、不寫全域 `process.env`）「Claude Runtime Selection」「API 額度模式（PLAN-078）」（不帶 key 時 env 逐字不變）「Dialog 不因點擊外部關閉」「Logging」"
affects_files:
  - electron/git/vscode-git/**
  - electron/handlers/git.ts
  - electron/git-commit-message.ts
  - electron/main.ts
  - electron/preload.ts
  - electron/remote/headless-channel-status.ts
  - electron/remote/path-aware-channels.ts
  - electron/remote/protocol.ts
  - electron/remote/__tests__/path-aware-channels-coverage.test.ts
  - electron/__tests__/**
  - src/components/git-panel/**
  - src/components/GitPanel.tsx
  - src/types/electron.d.ts
  - src/styles/file-browser.css
  - src/locales/en.json
  - src/locales/zh-TW.json
  - src/locales/zh-CN.json
  - src/components/__tests__/**
  - docs/agent-guide/git-write-operations.md
  - CLAUDE.md
  - _ct-workorders/T1214-git-panel-ai-commit-message.md
renew_count: 0
worker_question_timeout: 0
interaction:
  mode_hint: yolo
  interactive: false
  intervention_type: context-dependent
memory_overrides:
  - "🔴 使用者決定（D1180，不得改）：① 帳號＝跟 Claude 面板相同的訂閱登入（內嵌 claude，經 `resolveClaudeRuntime`；🔴 不讀 / 不注入 API 額度 key，不走 `creditEnv`）；② 語言與格式＝跟這個 repo 最近的 commit 風格（以最近約 20 則 commit 標題當範例，不固定 Conventional Commits）；③ 模型＝Haiku（`claude-haiku-5-5`，`BAT_BUILTIN_MODELS` 已有）；④ 遠端視窗（WSL / SSH / Docker）也支援：staged diff 與最近 commit 在 host 取，Claude 在**本機主行程**呼叫。"
  - "🔴 架構：host channel（名稱自訂，例 `git:commit-context(cwd)`）回 staged 的 `--numstat` 摘要、截斷後的 staged diff（固定 `--no-color --no-ext-diff --no-textconv`，二進位只列檔名，總量上限例 60 KB，超過只送摘要＋前段並標明已截斷）與最近約 20 則 commit 標題；🔴 進 `PROXIED_CHANNELS`、`path-aware-channels`（`first-string`）、headless channel 狀態表，不進 `HELPER_CHANNEL_ROLES`、handler 另拒 `ctx.helper`，本機與 headless 共用，既有 `git:*` 不變。產生訊息是**本機** IPC（例 `git-ai:commit-message` / `git-ai:cancel`，`ipcMain.handle`），🔴 不進 `registerHandler` / `PROXIED_CHANNELS` / `HELPER_CHANNEL_ROLES`，只給發起的視窗（`senderIsLocalWindow` 之類既有寫法）。唯一實作放 `electron/git-commit-message.ts`（或同類新檔）。"
  - "🔴 Claude 呼叫（一次性、無工具）：用 Claude Agent SDK `query`（沿用面板的 runtime 解析與 `sdkSpawnEnv`：`ELECTRON_RUN_AS_NODE` 只經 `options.env`，🔴 不寫全域 `process.env`），`maxTurns: 1`、不給任何工具（不開 Bash / Read / MCP / BAT MCP / hooks）、不載入使用者 / 專案設定與 CLAUDE.md（`settingSources` 空或等效做法）、`cwd` 用暫存目錄而不是 repo；只回訊息文字（第一行標題，必要時空行加內文）。不建立 Claude 面板 session、不出現在任何分頁或待辦、不算 Worker。逾時例 60 s、可取消（結束子程序）。錯誤以 `classifyClaudeError` 顯示（未登入、CLI 太舊、額度限制等）。送出前 diff 經 `redactTerminalSecrets` 遮罩。"
  - "🔴 畫面：`WorkingChangesPanel` 提交按鈕左邊加「AI 產生訊息」按鈕（圖示＋文字或 tooltip，三語系）；沒有 staged 檔、提交中、舊 bat-server（沒有 host channel）時停用並說明；產生中顯示進度與「取消」；結果**填入提交框、不送出、不自動勾 amend**；提交框已有文字時先頁內確認是否取代（🔴 不得用 `window.confirm`；若做成 Dialog 要照 `ModalOverlay`＋[X]＋`onEscape` 規則），使用者取消就保留原文。既有提交框、Ctrl+Enter、stage / unstage / 逐段 / fetch / pull / push / 衝突標示的行為不變。"
  - "🔴 隱私與日誌：diff、commit 標題、產生的訊息都不寫日誌、不存檔、不進 settings；日誌只記 `[git-ai] commit-message <ms>ms <result> bytes=<n> truncated=<bool>`。commit 標題與 diff 只用在這一次請求。文件（docs）寫明「staged diff 會送給 Claude（你的訂閱帳號）」。"
  - "🔴 測試與關卡：單元測試用假 SDK（🔴 測試不得呼叫真的 Claude / 不送 API 請求）：prompt 組裝（含範例標題、截斷、遮罩）、無工具 / maxTurns / settingSources / env 的 source guard（不寫全域 `process.env`、不帶 API key）、逾時與取消、錯誤分類、channel 拒 helper 與配置、畫面（停用條件、填入不送出、已有文字時確認、取消保留原文、舊 server）。關卡：`npm run typecheck` = 0、`npm run typecheck:electron` = 0、`npm run test:unit` 綠（負載逾時偶發單跑通過即可）、`npm run test:legacy` 綠、`npx vite build` exit 0。docs：`git-write-operations.md` 補一節；CLAUDE.md 只在「Git 面板的寫入操作」節加，全檔不得超過目前字元數（上限 100,000，要同時精簡）。worktree 沒有 `node_modules` 時 junction，收尾移除。"
  - "🔴 API 額度 Worker（`CT_RUN_MODE=print`）：不啟動背景子代理、不用 Workflow；範圍太大時先完成 host channel＋本機產生＋按鈕基本流程並過關卡，其餘列 PARTIAL。公開 repo（D176）：不寫家目錄路徑、真名、權杖。yolo：不得問使用者。Git：只 commit affects_files；不 push。"
---

# T1214 — Git 面板 AI 產生 commit 訊息

## 元資料
- **工單編號**：T1214
- **狀態**：DONE
- **建立時間**：2027-01-02 18:36 (UTC+8)
- **intervention_type**：context-dependent

## 目標

Git 面板提交按鈕左邊加「AI 產生訊息」：依已暫存（staged）的內容，用 Claude（使用者的訂閱登入、Haiku）產生一則跟這個 repo 最近 commit 風格一致的訊息，填進提交框，不送出，讓使用者修改後自己按提交。本機與遠端視窗都能用。

## 範圍

見 memory_overrides。

## 驗收

- 關卡全綠（memory_overrides 第 6 點）
- 按鈕只在有 staged 檔時可用；結果填入不送出；提交框已有文字時先確認
- 測試不呼叫真的 Claude；日誌不含 diff 與訊息
- 既有 Git 面板功能不回歸

## 預期產出

- 產品程式與測試、`docs/agent-guide/git-write-operations.md` 更新
- 回報區列：channel 與 IPC 形狀、prompt 組裝規則（截斷上限、範例數）、SDK 選項、未實測項目（真的 Claude 呼叫、遠端實機）

---

## 回報區

> 以下由 sub-session 填寫，請勿在指揮塔 session 中編輯

### 完成狀態
- **狀態**：DONE（範圍內全部完成，關卡全綠）
- **session_id**：38eb408b-a4fa-4e0b-bba5-c1d220f361b3
- **CT_RUN_MODE**：print；**CT_MODE**：yolo；沒有提問

### 落地檢查
- **結果**：PASS
- C-0：`repo` = `better-agent-terminal`，`basename "$CT_HOME"` = `better-agent-terminal` → PASS
- C-1：工單在 `$CT_HOME/_ct-workorders/` 下 → PASS
- C-3：`electron/handlers/git.ts` 等皆存在 → PASS
- `CT_HOME` 已設定；`CT_WORKTREE_BRANCH` = `ct/T1214`

### Worktree SHA
- **branch**：ct/T1214
- **base_sha**：33e33de272e6a682ffcd6e4b88872e6b9f0126f5
- **validated_sha**：43c8f1af1a0a296b7c11e25434986468f0b0417e
- **head_sha**：43c8f1af1a0a296b7c11e25434986468f0b0417e
- 說明：關卡是在工作樹（未提交）上跑的，跑完後沒有再改任何產品檔，提交內容與驗證內容相同，所以兩者相等。

### 產出摘要

**Channel 與 IPC 形狀**

| 名稱 | 在哪裡跑 | 形狀 |
|---|---|---|
| `git:commit-context(cwd)` | host；`PROXIED_CHANNELS`、`path-aware` `first-string`、headless 上線；不進 `HELPER_CHANNEL_ROLES`，handler 另拒 `ctx.helper` | `{ ok: true, files: {path, added, deleted, binary}[], filesTruncated, diff, truncated, recentSubjects }` 或 `GitWriteFailure` |
| `git-ai:commit-message(requestId, context)` | 本機主行程 `ipcMain.handle`（不進 `registerHandler` / `PROXIED_CHANNELS` / `HELPER_CHANNEL_ROLES`） | `{ ok: true, message }` 或 `{ ok: false, code, detail? }`，code = `INVALID_ARGS`/`FORBIDDEN`/`NOTHING_STAGED`/`BUSY`/`CANCELLED`/`TIMEOUT`/`EMPTY_RESULT`/`CLAUDE_ERROR` |
| `git-ai:cancel(requestId)` | 本機主行程 | `boolean` |

- 流程：視窗在自己的 host 讀 `git:commit-context`（遠端視窗讀遠端 repo），把結果交本機 `git-ai:commit-message`，Claude 一律在本機主行程跑。
- 發起者＝`webContents.id`（必須是 BAT `BrowserWindow`，否則 `FORBIDDEN`）；每個視窗同時一個請求（`BUSY`）；取消只認同一視窗同一 id；視窗 `destroyed` 時結束它的請求。
- 🔴 沒有用 `senderIsLocalWindow`：它會擋遠端 profile 視窗，和 D1180 ④（遠端也支援）衝突；改用「只給發起的視窗」的 sender 綁定。

**prompt 組裝**
- host：`git --no-optional-locks diff --cached --no-color --no-ext-diff --no-textconv --src-prefix=a/ --dst-prefix=b/`；`--numstat -z` 摘要（二進位 → `binary: true`，rename 取新路徑，最多 300 檔）；diff 先以 4 MiB 上限讀（超過只送摘要、`truncated: true`），再截到 **60,000 字**（最後一個換行處）。
- 範例：`git log -n 20 --format=%s`（**20 則**，各截 200 字；沒有 commit 的 repo → `[]`）。
- prompt：範例標題 → 檔案清單（`path (+a -d)` / `(binary)`）→ `<diff>…</diff>`（截斷時註明）；system prompt 要求只輸出訊息、標題約 72 字內、語言 / 格式跟範例一致（不固定 Conventional Commits）、不編造。diff 與標題都先經 `redactTerminalSecrets`。
- 主行程再驗一次 context 形狀（diff ≤ 64,000、標題 ≤ 20、檔案 ≤ 300）；回傳經 `cleanCommitMessage`（去 code fence / 引號、截 8,000 字）。

**SDK 選項**（`electron/git-commit-message.ts`）
`model: 'claude-haiku-5-5'`、`maxTurns: 1`、`tools: []`、`allowedTools: []`、`canUseTool` 一律 deny、`mcpServers: {}`＋`strictMcpConfig: true`、`plugins: []`、`skills: []`、`settingSources: []`、`persistSession: false`、`thinking: { type: 'disabled' }`、自訂 `systemPrompt`、`cwd` = `os.tmpdir()/bat-git-ai-*`（結束即刪）、`abortController`（逾時 60 s／取消）、`pathToClaudeCodeExecutable` 與 `executable` 照面板、env 只經 `sdkSpawnEnv(runtime, { electronRunAsNode })`（🔴 不帶 `apiKey`、不寫全域 `process.env`）；runtime 經 `resolveClaudeRuntime(getRuntimeSettingsSnapshot())`。Claude CLI 的 stderr 只放進錯誤 detail（遮罩、截 600 字），不寫日誌。

**日誌**：`[git-ai] commit-message <ms>ms <result> bytes=<送出 diff 的 UTF-8 位元組> truncated=<bool>`；host `[git-write] commit-context files=<n> <ms>ms <result>`。不含 diff、標題、路徑、訊息。

**畫面**：`AiCommitMessageButton`（提交按鈕左邊，「✨ AI 訊息」＋tooltip，三語系 `git.write.ai.*`）；沒有 staged、面板忙碌、舊 bat-server（`No handler`）、舊 preload 時停用並說明；產生中顯示進度＋「取消」，提交框與提交鈕停用；結果填入不送出、不動 amend；提交框已有文字 → 頁內確認「取代 / 保留原文」（不用 `window.confirm`、沒開 Dialog）；錯誤以 `classifyClaudeError`（CLI 太舊）＋文字判斷（未登入、用量限制）顯示。

**檔案**
- 新增：`electron/git-commit-message.ts`、`src/components/git-panel/AiCommitMessageButton.tsx`、`src/components/git-panel/ai-commit-message-model.ts`、3 個測試檔
- 修改：`electron/git/vscode-git/bat-git-service.ts`（`commitContext` / `truncateDiff` / `parseNumstatZ`）、`electron/handlers/git.ts`、`electron/main.ts`、`electron/preload.ts`、`electron/remote/{protocol,path-aware-channels,headless-channel-status}.ts`、`src/components/git-panel/{WorkingChangesPanel.tsx,git-write-types.ts}`、`src/types/electron.d.ts`、`src/styles/file-browser.css`（`.git-commit-actions` 加 `flex-wrap: wrap` 讓確認列換行）、三個 locale、`docs/agent-guide/git-write-operations.md`（新增〈AI 產生 commit 訊息（T1214）〉一節與驗證條目，寫明 staged diff 會送給 Claude）、`CLAUDE.md`
- 既有測試更新：`electron/__tests__/git-handlers.test.ts`（登記 channel 數 34 → 35）、`electron/remote/__tests__/path-aware-channels-coverage.test.ts`（fixture）
- CLAUDE.md：只在「Git 面板的寫入操作」節加一行；為了不增加字數，精簡了「Child Process Spawning」「Sub-agent / Active Tasks Tracking」「React Rendering」「Status Line」幾行的措辭（規則不變）。99,987 → **99,963** 字。

### 驗證
| 關卡 | 結果 |
|---|---|
| `npm run typecheck` | 0 錯誤 |
| `npm run typecheck:electron` | 0 錯誤 |
| `npm run test:unit` | PASS：732 個檔案通過、2 個略過；12,756 個測試通過、44 個略過（第一次跑時 `git-handlers.test.ts` 的 channel 清單沒更新而失敗，修正後全綠） |
| `npm run test:legacy` | PASS：33 個檔案、472 個測試 |
| `npx vite build` | exit 0 |
| 新測試 | `git-commit-context-handlers.test.ts` 8、`git-commit-message.test.ts` 15、`git-panel-ai-commit-t1214.test.tsx` 12，全部通過；🔴 都用假 SDK，沒有呼叫真的 Claude |
| 機密字串掃描 | `sk-ant-…` 形狀 0 筆（測試的假 key 在執行時組字串）；沒有家目錄路徑或真名 |

### 未實測項目
- 真的 Claude 呼叫（訂閱登入、Haiku 回傳、產生品質、模仿中文 repo 風格的程度）——依工單規定測試不送 API 請求。
- 遠端實機（WSL / SSH / Docker 的 `git:commit-context` 經 headless）：只有 channel 配置、path-aware 與 handler 測試，沒有跑過 headless harness 與實機。
- 真的 CLI 子程序在取消／逾時時是否馬上結束：只驗證到會 abort SDK 的 `abortController`，並在 finally 呼叫 `close()`。

### 遭遇問題
- `senderIsLocalWindow` 與 D1180 ④ 衝突，已改用發起視窗綁定（見上）。
- worktree 沒有 `node_modules`：先建 junction 指向主 checkout，收尾已移除（`git status` 乾淨）。

### 後續建議
- 之後可以排一張自動化驗收單（使用者已登入的機器上），實際跑一次產生，並在 WSL profile 走一次遠端流程。

### Commit
- 產品：`43c8f1af` feat(git-panel): AI commit message from staged changes (T1214)（ct/T1214）
- 工單：在 `$CT_HOME` 提交（IN_PROGRESS `d0c73618`、結案見本單最後一個 commit）
- 沒有 push

### 互動紀錄
- [18:37] 開工；`CT_RUN_MODE=print`、`CT_MODE=yolo`、`worker_question_timeout: 0`，不提問、不用背景子代理與 Workflow。

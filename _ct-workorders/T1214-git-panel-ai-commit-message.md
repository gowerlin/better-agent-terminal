---
schema_version: 1
schema_kind: workorder
id: T1214
title: "Git 面板 AI 產生 commit 訊息（PLAN-081）：提交按鈕左邊加按鈕，依 staged 內容以 Claude（訂閱、Haiku）產生訊息、跟 repo 最近的風格，填入提交框不送出；遠端視窗也支援"
type: implementation
status: IN_PROGRESS
repo: better-agent-terminal
project: PLAN-081
priority: P2
sizing: M
isolation: worktree
credit: api
api_max_budget_usd: 15.21
created_at: "2027-01-02T18:36:19+08:00"
started_at: "2027-01-02T18:37:31+08:00"
updated_at: "2027-01-02T18:37:31+08:00"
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
- **狀態**：IN_PROGRESS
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

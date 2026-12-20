---
schema_version: 1
schema_kind: workorder
id: T1157
title: "PLAN-078 W5：Claude Agent 面板的 API 額度模式（key 只進該面板 SDK spawn 的 options.env，面板標頭顯示 apiKeySource；先以假 key 實測 SDK 帶 key 的行為）"
type: implementation
status: IN_PROGRESS
repo: better-agent-terminal
priority: P2
sizing: M
isolation: worktree
created_at: "2026-12-20T16:29:08+08:00"
started_at: "2026-12-20T16:30:20+08:00"
updated_at: "2026-12-20T16:30:20+08:00"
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

（Worker 填寫）

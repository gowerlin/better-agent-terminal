---
schema_version: 1
schema_kind: workorder
id: T1154
title: "PLAN-078 W3：片段可設為「在新的 API 額度分頁執行」（action api-tab），雙擊開新 API 分頁並送出片段內容"
type: implementation
status: IN_PROGRESS
started_at: "2026-12-20T15:16:53+08:00"
updated_at: "2026-12-20T15:16:53+08:00"
repo: better-agent-terminal
priority: P2
sizing: S
isolation: worktree
created_at: "2026-12-20T15:15:29+08:00"
depends_on: [T1153]
related:
  - "PLAN-078；T1146 回報區〈二、B. 片段指定 API 模式並開新分頁〉；W2 T1153（`src/lib/credit-mode.ts`、`creditMode: 'api'`、拒絕代碼）；U-237：A（D973）；D992 / D993"
affects_files:
  - electron/snippet-db.ts
  - electron/__tests__/*snippet*.test.ts
  - src/components/SnippetPanel.tsx
  - src/components/**
  - src/lib/credit-mode.ts
  - src/lib/__tests__/**
  - src/stores/workspace-store.ts
  - src/types/**
  - src/locales/**
  - src/styles/**
  - docs/agent-guide/api-credit-mode.md
  - _ct-workorders/T1154-snippet-api-tab.md
renew_count: 0
worker_question_timeout: 30
interaction:
  mode_hint: yolo
  interactive: false
  intervention_type: context-dependent
memory_overrides:
  - "🔴 不改 CLAUDE.md（只剩約 170 字元空間；W4 T1155 會一併補 W3 的一行規則）；規則與細節寫進 `docs/agent-guide/api-credit-mode.md`「片段 api-tab（W3 / T1154）」一節，並在回報區給一行建議放進 CLAUDE.md 的必守規則原文（≤ 100 字元）。"
  - "🔴 片段 `api-tab`：一律開**新的** API 額度分頁（沿用 W2 的 `creditMode: 'api'` 建立路徑，經 `createPtyWithReplay`），**絕不**寫進目前分頁；片段內容經 `sendLaunchCommand`（`src/lib/launch-command.ts`，T0951 launch 保留）寫入＋Enter，PTY 建好前使用者的按鍵不插進命令中間。W2 的拒絕（`API_KEY_UNAVAILABLE` / `AUTH_TOKEN_INHERITED` / `API_MODE_LOCAL_ONLY`）照樣適用，被拒時不建分頁、不退回一般分頁、不把內容送到任何分頁。"
  - "🔴 既有片段 action（clipboard / terminal / agent / edit）行為逐字不變；舊版 BAT 讀到 `api-tab` 時照現行「不認得的 action 開編輯視窗」不會誤送（測試釘住現行 fallback）。`snippet:*` channel 仍只在本機（ALWAYS_LOCAL）。"
  - "🔴 片段內容是 `claude` 而沒有 `-p` 時，編輯視窗提示「互動式 claude 不扣附送額度」（只提示，不擋存檔）。遠端視窗：`api-tab` 片段停用並說明（同 W2）。"
  - "🔴 不讀、不用真實 API key；假 key 執行期組字串，整個 repo 金鑰樣式 grep 維持 0。公開 repo（D176）：回報區與 commit 不寫家目錄。不 push、不發版。"
  - "🔴 W4（T1155）同時在改 `src/lib/credit-mode.ts`、型別與語系：新增內容放成獨立一段，不重排既有段落。"
  - "🔴 yolo：問題依 ct-exec § Questions For Tower 問塔台，不問使用者。"
---

# T1154 — 片段 api-tab（PLAN-078 W3）

## 背景

W2（T1153，已在 `main`）做了「終端（API 額度）」分頁。PLAN-078 要讓經常重複的 `claude -p` / 腳本工作能一鍵執行：片段（`electron/snippet-db.ts`，`action` 現有 `clipboard` / `terminal` / `agent` / `edit`，雙擊分派在 `SnippetPanel.tsx` `handleDoubleClick`）加一種 action「在新的 API 額度分頁執行」。

## 任務

1. `SnippetAction` 加 `'api-tab'`（型別、`CreateSnippetInput`、編輯視窗選項與說明）。
2. 雙擊 `api-tab` 片段：在目前工作區開新 API 分頁（W2 路徑）→ 建好後以 `sendLaunchCommand` 送出片段內容＋Enter；忽略 `autoExecute`（一定執行）。被拒時 toast 原因（沿用 W2 文字）。
3. 編輯視窗：`api-tab` + 內容以 `claude` 開頭但沒有 `-p` / `--print` → 顯示一行提示。
4. 測試：新 action 存取往返、雙擊流程（建立 API 分頁＋launch command、不寫目前分頁）、被拒時不建立也不送、舊 action 不變、遠端停用、提示顯示條件。
5. docs：`api-credit-mode.md` 新節；回報區附建議的 CLAUDE.md 一行。
6. commit 到 `ct/T1154`。

## 驗證

- `npm run typecheck` = 0、`npm run typecheck:electron` = 0、`npx vite build` 成功、`npm run test:unit` 全過。
- 實機（隔離實例＋隔離 userData、假 key）：建立 `api-tab` 片段（內容例 `node -e "console.log('KEYCHECK:'+(process.env.ANTHROPIC_API_KEY?'set':'unset'))"`）→ 雙擊 → 新 API 分頁出現並印 `KEYCHECK:set`；目前分頁沒有被寫入；清除 key 後雙擊被拒、沒有新分頁。
- 整個 repo 金鑰樣式 grep = 0；CLAUDE.md 未改。
- 回報區寫 `base_sha` / `validated_sha` / `head_sha`。

---

## 回報區

（Worker 填寫）

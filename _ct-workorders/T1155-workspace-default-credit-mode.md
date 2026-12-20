---
schema_version: 1
schema_kind: workorder
id: T1155
title: "PLAN-078 W4：工作區設定可預設 API 額度模式（只影響該工作區手動開的一般終端；塔台、agent 分頁、所有派工、還原一律不受影響）"
type: implementation
status: IN_PROGRESS
started_at: "2026-12-20T15:16:55+0800"
updated_at: "2026-12-20T15:16:55+0800"
repo: better-agent-terminal
priority: P2
sizing: S
isolation: worktree
created_at: "2026-12-20T15:15:29+08:00"
depends_on: [T1153]
related:
  - "PLAN-078；T1146 回報區〈二、D. 工作區預設 API 模式〉〈F〉原則 1；W2 T1153；W3 T1154（同時進行）；U-237：A（D973）；D992 / D993"
affects_files:
  - src/types/index.ts
  - src/lib/credit-mode.ts
  - src/lib/__tests__/**
  - src/components/WorkspaceEnvDialog.tsx
  - src/components/ThumbnailBar.tsx
  - src/components/WorkspaceView.tsx
  - src/components/__tests__/**
  - src/stores/workspace-store.ts
  - src/stores/__tests__/**
  - src/utils/control-tower-launch.ts
  - src/locales/**
  - docs/agent-guide/api-credit-mode.md
  - CLAUDE.md
  - _ct-workorders/T1155-workspace-default-credit-mode.md
renew_count: 0
worker_question_timeout: 30
interaction:
  mode_hint: yolo
  interactive: false
  intervention_type: context-dependent
memory_overrides:
  - "🔴 只影響一個入口：該工作區「+」選單手動開的一般終端。一律不受影響：「以塔台開啟 Claude / Antigravity」（`launchRole: 'tower'`）、所有 agent 分頁（Claude CLI、Codex…）、helper 派工（主行程不讀工作區）、面板「▶ 執行」派工（`src/utils/control-tower-launch.ts`，要在程式裡明確排除）、還原已存分頁（以分頁自己的 `creditMode` 為準）、片段（W3 自己的 action，不看工作區預設）。加 source guard 測試鎖住派工 / 塔台 / 還原路徑不讀 `defaultCreditMode`。"
  - "🔴 不得無聲退回：工作區預設 API、但 key 不可用 / 繼承 AUTH_TOKEN / 遠端時，「終端」不得偷偷改開一般分頁；做法由你設計（例：選單同時保留明確的「終端（一般 / 訂閱）」與「終端（API 額度）」，預設的那一項放第一並標示；不可用時 API 項停用顯示原因），回報區說明。"
  - "🔴 資料：`Workspace.defaultCreditMode?: 'api'`（只存旗標，不存 key），入口在 `WorkspaceEnvDialog.tsx`，查找邏輯放 `src/lib/credit-mode.ts`（不要寫進 consumer）；每次變更立即 `save()`（比照 `setWorkspaceDefaultAgent`）。detached 視窗唯讀（比照工作區 agent 設定）。"
  - "🔴 CLAUDE.md 目前 99,826 字元，改後必須 ≤ 100,000（Python `len`，LF）：PLAN-078 小節要同時補 W3（T1154）與 W4 各一行必守規則＋唯一實作位置（W3 的建議原文由塔台以執行中補充提供，或你依 W3 工單 memory_overrides 第 2 點自擬 ≤ 100 字元）；空間不夠時精簡同一小節非 🔴 文字，🔴 規則句原文不得刪改，被改寫的原文逐字留在 `api-credit-mode.md` 的「CLAUDE.md 原文」節。"
  - "🔴 不讀、不用真實 API key；整個 repo 金鑰樣式 grep 維持 0。公開 repo（D176）：回報區與 commit 不寫家目錄。不 push、不發版。"
  - "🔴 W3（T1154）同時在改 `src/lib/credit-mode.ts`、型別與語系：新增內容放成獨立一段，不重排既有段落。"
  - "🔴 yolo：問題依 ct-exec § Questions For Tower 問塔台，不問使用者。"
---

# T1155 — 工作區預設 API 額度模式（PLAN-078 W4）

## 背景

W2（T1153，已在 `main`）的「終端（API 額度）」要每次從「+」→「終端 ▸」選。專門跑批次 / `claude -p` 的工作區希望預設就開 API 分頁。T1146 設計：工作區層級的預設只影響手動開的一般終端，塔台與 Worker（互動式 claude）絕不能帶 key（帶 key 不扣附送額度、還會在每個 Worker 跳出詢問卡住 yolo 派工）。

## 任務

1. `Workspace.defaultCreditMode?: 'api'`、`WorkspaceEnvDialog` 開關（說明一句：只影響這個工作區手動開的一般終端）、store 方法、`credit-mode.ts` 查找函式。
2. 「+」選單依工作區預設調整一般終端的預設項（設計見 memory_overrides 第 2 點）。
3. source guard＋單元測試：塔台 / agent / helper 派工 / 面板派工 / 還原 / 片段 都不讀 `defaultCreditMode`；預設 API 的工作區手動開終端得到 API 分頁；key 不可用時不無聲退回；其他工作區不受影響。
4. docs：`api-credit-mode.md` 新節「工作區預設（W4 / T1155）」；CLAUDE.md PLAN-078 小節補 W3、W4 各一行（字數限制見 memory_overrides）。
5. commit 到 `ct/T1155`。

## 驗證

- `npm run typecheck` = 0、`npm run typecheck:electron` = 0、`npx vite build` 成功、`npm run test:unit` 全過。
- 實機（隔離實例＋隔離 userData、假 key）：工作區設定開啟預設 API → 「+」手動開終端得到 API 分頁（`KEYCHECK:set`、有「API」徽章）；「以塔台開啟 Claude」不受影響（不需真的跑 claude，可檢查分頁 `creditMode` 未設定 / env 無 key）；另一個工作區不受影響；清除 key 後不無聲退回。
- 整個 repo 金鑰樣式 grep = 0；CLAUDE.md ≤ 100,000 字元。
- 回報區寫 `base_sha` / `validated_sha` / `head_sha`。

---

## 回報區

（Worker 填寫）

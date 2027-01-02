---
schema_version: 1
schema_kind: workorder
id: T1211
title: "Git 面板小修（PLAN-081）：衝突檔在變更清單加「衝突」標示與說明，提供「在 VS Code 開啟」處理；未追蹤檔標示與說明一併核對"
type: implementation
status: IN_PROGRESS
started_at: "2027-01-02T16:34:27+08:00"
updated_at: "2027-01-02T16:34:27+08:00"
repo: better-agent-terminal
project: PLAN-081
priority: P2
sizing: S
isolation: worktree
credit: api
api_max_budget_usd: 15.21
created_at: "2027-01-02T16:32:35+08:00"
depends_on: []
related:
  - "U-308：C（D1167）"
  - "T1202（`src/components/git-panel/WorkingChangesPanel.tsx`、`git-changes-model.ts`、`git-write-types.ts`；`git:changes` 分開 index / worktree 狀態；已知限制：衝突檔可勾選但沒有特別提示）；T1208 觀察：未追蹤檔標成 `U`（VS Code 寫法）"
  - "「在 VS Code 開啟」既有實作：`window.electronAPI.shell.openInEditor(folderPath, editorType, customPath)`（`src/components/Sidebar.tsx`、`src/types/electron.d.ts`；BUG-286 / T1171 的啟動規則）"
  - "CLAUDE.md「Git 面板的寫入操作（PLAN-081 / T1202）」節、`docs/agent-guide/git-write-operations.md`；「Dialog 不因點擊外部關閉」規則（若有新增 Dialog）"
affects_files:
  - src/components/git-panel/**
  - src/components/GitPanel.tsx
  - src/styles/file-browser.css
  - src/locales/en.json
  - src/locales/zh-TW.json
  - src/locales/zh-CN.json
  - src/components/__tests__/git-panel-write-t1202.test.tsx
  - src/components/__tests__/git-panel-conflict-t1211.test.tsx
  - docs/agent-guide/git-write-operations.md
  - _ct-workorders/T1211-git-panel-conflict-marker.md
renew_count: 0
worker_question_timeout: 0
interaction:
  mode_hint: yolo
  interactive: false
  intervention_type: context-dependent
memory_overrides:
  - "🔴 範圍：只改 renderer 的 Git 面板顯示。衝突狀態（porcelain 的 `UU` / `AA` / `DD` / `AU` / `UA` / `DU` / `UD`）的檔：在變更清單獨立一組或明顯標示「衝突」、滑過說明「先在編輯器解決衝突，再勾選 stage」；上方一行提示合併 / rebase 進行中（有衝突檔時）與「在 VS Code 開啟」按鈕（呼叫既有 `shell.openInEditor` 開工作區資料夾，editorType 依 Settings 既有設定）。🔴 不新增 IPC / channel、不改主行程與 `electron/git/**`、不改既有 `git:*` 回傳；衝突檔勾選 stage 的行為不變（git 本來就允許，標示即可）。"
  - "🔴 遠端視窗（WSL / SSH / Docker）：先確認 `openInEditor` 在遠端視窗的行為（本機路徑才能開）；不能正確開啟時按鈕不顯示或停用並說明，不自行做路徑轉換。未追蹤檔的 `U` 標示：核對是否與衝突的 `U` 容易混淆，必要時改成與衝突不同的標示或說明文字（只改顯示）。"
  - "🔴 測試：新增 `src/components/__tests__/git-panel-conflict-t1211.test.tsx`（衝突檔分組 / 標示、提示列、按鈕呼叫 `openInEditor`、遠端時的按鈕狀態、未追蹤檔標示），既有 `git-panel-write-t1202.test.tsx` 必要時只調預期值並說明。不跑 e2e 與實機。"
  - "🔴 關卡：`npm run typecheck` = 0、`npm run typecheck:electron` = 0、`npm run test:unit` 綠（負載逾時的既知偶發單跑通過即可）、`npx vite build` exit 0。CLAUDE.md 不改；docs 只補 `git-write-operations.md` 的已知限制與畫面說明。worktree 沒有 `node_modules` 時以 junction 指到主 checkout，收尾移除。"
  - "🔴 公開 repo（D176）：不寫家目錄路徑、真名、權杖。yolo：不得問使用者；問題依 ct-exec § Questions For Tower 問塔台。Git：只 commit affects_files；不 push。"
---

# T1211 — Git 面板：衝突檔標示與「在 VS Code 開啟」

## 元資料
- **工單編號**：T1211
- **狀態**：IN_PROGRESS
- **建立時間**：2027-01-02 16:32 (UTC+8)
- **intervention_type**：context-dependent

## 工作量預估
- **預估規模**：小
- **Context Window 風險**：低

## 背景

T1202 的已知限制：衝突檔可以勾選，但沒有特別提示。使用者選了小修（U-308：C）：在變更清單標出衝突檔並提供「在 VS Code 開啟」去處理。衝突解決本身（三方合併 UI）不做。

## 任務指令

照 memory_overrides 第 1～4 點實作、測試、跑關卡，回報。

## 驗收條件

- 衝突檔有明顯標示與說明；有衝突時有提示列與「在 VS Code 開啟」；遠端視窗的按鈕行為正確（停用或隱藏並說明）。
- 未追蹤檔標示不會與衝突混淆。
- 沒有新 IPC、沒改主行程；關卡全綠；CLAUDE.md 未改。

---

## 回報區

> 以下由 sub-session 填寫，請勿在指揮塔 session 中編輯

### 完成狀態

### 產出摘要

### 互動紀錄

### Renew 歷程
無

### 遭遇問題

### 隔離分支證據

### 回報時間

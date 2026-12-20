---
schema_version: 1
schema_kind: workorder
id: T1160
title: "修正 BUG-284：工作區設定的下拉 / 啟動參數輸入框改用與其他對話框一致的深色欄位樣式；API 額度預設勾選列間距對齊其他列"
type: implementation
status: IN_PROGRESS
repo: better-agent-terminal
priority: P3
sizing: S
isolation: worktree
created_at: "2026-12-20T16:45:57+08:00"
started_at: "2026-12-20T16:46:50+08:00"
updated_at: "2026-12-20T16:46:50+08:00"
depends_on: []
related:
  - "BUG-284；T1158 回報〈同類檢查〉觀察 1、2；U-249：A（D1009）"
affects_files:
  - src/styles/env-snippets.css
  - src/styles/**
  - src/components/WorkspaceEnvDialog.tsx
  - src/components/__tests__/**
  - _ct-workorders/T1160-fix-workspace-settings-field-styles.md
renew_count: 0
worker_question_timeout: 30
interaction:
  mode_hint: yolo
  interactive: false
  intervention_type: context-dependent
memory_overrides:
  - "🔴 只改外觀：下拉選單與輸入框沿用專案既有的深色欄位樣式（參考 Settings / 片段視窗的變數與規則，例 `--bg-*` / `--border-*` / `--text-*`，不自創顏色），focus 與 disabled（detached 視窗唯讀）狀態也要一致；API 額度勾選列的間距對齊覆寫列。不改任何行為（`setWorkspaceDefaultAgent` / `setWorkspaceAgentCustomArg` / `setWorkspaceDefaultCreditMode` 與 detached 唯讀邏輯不變）。"
  - "🔴 範圍限定在工作區設定對話框（以 `.workspace-settings-section` 或對話框專屬 class 限定），不改全域 `select` / `input` 規則；新增樣式放成獨立一段。BUG-283 剛修的片段編輯視窗規則不得動到（`snippet-scope-checkbox-layout.test.tsx` 必須照舊通過）。"
  - "🔴 W5（T1157）、T1159 同時進行：只動上列檔案；`WorkspaceEnvDialog.tsx` 若只需加 class 才改，否則只改 CSS。"
  - "🔴 實機不碰使用者正在用的 BAT：隔離實例＋隔離 userData 截修前 / 修後（中文、英文）與 detached 唯讀狀態。公開 repo（D176）：回報區與 commit 不寫家目錄。不 push、不發版。"
  - "🔴 yolo：問題依 ct-exec § Questions For Tower 問塔台，不問使用者。"
---

# T1160 — 修正 BUG-284 工作區設定欄位外觀

## 背景

T1158 修 BUG-283 時順帶發現：工作區設定（`WorkspaceEnvDialog.tsx`）的「預設 Agent」下拉與 8 個啟動參數輸入框是瀏覽器原生白底外觀；T1155 的 API 額度預設勾選列間距約 3px，其他覆寫列 `gap: 4px`。樣式在 `src/styles/env-snippets.css`（`.workspace-settings-section select` 約第 662 行只設寬度與字級）。

## 任務

1. 下拉與輸入框改為與其他對話框一致的深色欄位（含 focus / disabled）。
2. API 額度勾選列間距對齊其他列。
3. 測試：元件測試確認對應 class 存在；CSS 守門（新規則限定在工作區設定、沒有改全域 `select` / `input`）；BUG-283 的守門測試照舊通過。
4. commit 到 `ct/T1160`。

## 驗證

- `npm run typecheck` = 0、`npx vite build` 成功、`npm run test:unit` 全過。
- 實機（隔離實例）：工作區設定修前 / 修後截圖（中文、英文）、detached 視窗唯讀狀態截圖；量測下拉 / 輸入框背景色與 Settings 欄位相同、API 額度列間距與覆寫列相同。
- 回報區寫 `base_sha` / `validated_sha` / `head_sha` 與截圖路徑（暫存）。

---

## 回報區

（Worker 填寫）

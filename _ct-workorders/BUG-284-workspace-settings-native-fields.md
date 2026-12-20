---
schema_version: 1
schema_kind: bug
id: BUG-284
title: "工作區設定：「預設 Agent」下拉與啟動參數輸入框是瀏覽器原生白底外觀；API 額度預設勾選列間距過窄"
status: CLOSED
severity: low
reproducibility: "每次：工作區右鍵 → 工作區設定（T1158 隔離實例截圖 `4-workspace-settings-zh-TW.png`）"
created_at: "2026-12-20T16:45:57+08:00"
updated_at: "2026-12-20T17:50:15+08:00"

impact:
  - ui
  - workspace-settings
links:
  discovered_in: "T1158〈同類檢查〉順帶觀察 1、2；U-249：A（D1009）"
  related: [T1160, T1158, T1155, BUG-283]
---
# BUG-284 — 工作區設定欄位外觀不一致

| 欄位 | 內容 |
|------|------|
| 嚴重度 | 🟢 low（只影響外觀） |
| 可重現 | 每次 |
| **狀態** | 🚫 CLOSED（使用者 `0.8.4-pre.3` 實機確認，A-54，D1019；原：T1160 `41ff5be0`，已進 main `b048e7dd`（D1011）；下一個預覽版請使用者確認後 CLOSED，D1010） |
| 回報者 | 塔台（T1158 Worker 同類檢查時發現） |

## 現象

1. 工作區設定（`WorkspaceEnvDialog.tsx`）的「預設 Agent」下拉選單與 8 個 Agent 啟動參數輸入框是瀏覽器原生外觀（白底下拉、淺灰輸入框），與 Settings、片段視窗的深色欄位不一致；`env-snippets.css` 的 `.workspace-settings-section select` 只設了寬度與字級。
2. T1155 加的「「+」→「終端」預設開 API 額度分頁」那一列，勾選框與文字只有瀏覽器預設約 3px 間距，其他覆寫列是 `gap: 4px`，看起來較擠。

## 處理

- T1160 修正（worktree）：只改 CSS（`env-snippets.css` 新增一段，全部以 `.workspace-settings-dialog` 限定）：下拉與啟動參數輸入框沿用 Settings 欄位的 `--bg-tertiary` / `--border-color` / `--text-primary`、focus 框線 accent、detached 唯讀半透明；API 額度列 `gap: 4px`。隔離實例量測修後與 Settings 欄位同色（`rgb(45,45,45)` / `rgb(64,64,64)` / `rgb(204,204,204)`），間距 0px → 4px。

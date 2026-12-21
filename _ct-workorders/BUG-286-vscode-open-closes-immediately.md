---
schema_version: 1
schema_kind: bug
id: BUG-286
title: "從 BAT 工作區以 VS Code 開啟專案C 的資料夾，VS Code 開啟後馬上關閉（閃退）；其他資料夾是否也會尚未確認"
status: OPEN
severity: medium
reproducibility: "使用者回報（專案C 資料夾，路徑含 `@` 與中文）；其他資料夾沒試過（U-263：C）"
created_at: "2026-12-21T14:30:36+08:00"
updated_at: "2026-12-21T14:30:36+08:00"
impact:
  - open-in-vscode
links:
  discovered_in: "使用者 2026-12-21 14:29 回報（第一百七十四 session）；U-263：C、U-264：A（D1056 / D1057）"
  related: [T1170, BUG-021, BUG-022, BUG-038]
---
# BUG-286 — 從 BAT 以 VS Code 開啟資料夾，VS Code 開了就關

| 欄位 | 內容 |
|------|------|
| 嚴重度 | 🟡 medium（無法從 BAT 開 VS Code；手動開 VS Code 可繞過） |
| 可重現 | 使用者回報專案C 資料夾每次；其他資料夾未試 |
| **狀態** | 🔴 OPEN（調查工單 T1170） |
| 回報者 | 使用者 |

## 現象

- 預期：在 BAT 工作區以 VS Code 開啟專案C 的資料夾（`D:\ForgejoGit\@<專案C 中文名>\<專案C 資料夾>`，路徑含 `@` 與中文；真名對照只在 `.private/`），VS Code 開啟該資料夾並維持開著。
- 實際：VS Code 開啟後馬上關閉或閃退。
- 其他資料夾是否也會：使用者沒試過（U-263：C）。

## 初步方向（未驗證，塔台推論）

1. 路徑含 `@` 與非 ASCII 字元，BAT 傳給 VS Code 的參數（編碼、引號、URL 形式）可能被弄壞。
2. BAT 啟動 VS Code 時帶進不該有的 env（例：`ELECTRON_RUN_AS_NODE=1`，BUG-038 歷史；VS Code 是 Electron，帶這個變數會以 Node 模式執行而立即結束），這種情況所有資料夾都會。

## 處理

- 調查工單 T1170（research，只讀日誌與程式、重現，不改程式）。

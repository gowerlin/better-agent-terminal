---
schema_version: 1
schema_kind: bug
id: BUG-286
title: "從 BAT 工作區以 VS Code 開啟資料夾，約 10 秒後 VS Code 被關閉（`execFile` 10 秒逾時；當下沒開著 VS Code 時任何資料夾都會，使用者在專案C 遇到）"
status: CLOSED
closed_reason: verified
severity: medium
reproducibility: "每次：Windows 上點擊當下沒有同一版 VS Code 開著時，任何資料夾都會（T1170 實驗 A／B）"
created_at: "2026-12-21T14:30:36+08:00"
updated_at: "2026-12-21T15:22:14+08:00"
closed_at: "2026-12-21T15:22:14+08:00"
impact:
  - open-in-vscode
links:
  discovered_in: "使用者 2026-12-21 14:29 回報（第一百七十四 session）；U-263：C、U-264：A（D1056 / D1057）"
  related: [T1170, T1171, BUG-021, BUG-022, BUG-038]
---
# BUG-286 — 從 BAT 以 VS Code 開啟資料夾，VS Code 開了就關

| 欄位 | 內容 |
|------|------|
| 嚴重度 | 🟡 medium（無法從 BAT 開 VS Code；手動開 VS Code 可繞過） |
| 可重現 | 每次：Windows、點擊當下沒有同一版 VS Code 開著（任何資料夾；T1170 實驗 A／B） |
| **狀態** | 🚫 CLOSED（T1171 進 main `167b51e5`，隨 `v0.8.5-pre.1` 發佈；使用者實機驗收通過，A-60，D1065） |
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
- T1170 DONE（D1058，`5401ef9c`）：**原因**＝`shell:open-in-editor`（`electron/main.ts:4071`）以 `execFile(<VS Code 執行檔>, ['--new-window', folder], { timeout: 10000 })` 啟動並等程序結束；設定填 GUI `Code - Insiders.exe` 且當下沒有 VS Code Insiders 在跑時，它成為主程序不會結束，10 秒一到被 `SIGTERM` 殺掉 → 視窗約 10 秒後消失。日誌兩次都是 10.0 s；實驗 A（ASCII 路徑）、B（專案C）都重現，D（已有執行個體）成功。
- 排除：`@`／中文路徑（A 用 ASCII 也失敗）、`ELECTRON_RUN_AS_NODE`（日誌是 GUI 模式；實驗 E 帶變數是 0.03 s exit 9、無視窗）。
- 連帶發現：Windows 上設定留空（預設 `code`）→ `ENOENT`；依 placeholder 填 `bin\code.cmd` → Node 24 不經 shell 禁止執行 `.cmd`，同步 `EINVAL`、沒有提示也沒有日誌（推論，未在 BAT 內實測）。
- 暫時繞過：先手動開著 VS Code Insiders，再從 BAT 開（新程序轉交給既有執行個體後自己結束，不會被殺）。
- 修法建議見 T1170 回報區 Q5：改 `spawn` `detached`＋`unref`、不設逾時；處理 `.cmd`；`EXEC_ERROR` 也提示；補測試。
- U-265：A、U-266：A（D1059 / D1060）→ 修正工單 T1171（worktree）。
- T1171 FIXED（D1061，`8fea7ce9`）：spawn `detached`＋`unref`、不殺程序；Windows 留空／`.cmd` 換 GUI 主程式；失敗都提示；實機 6 組 30 秒視窗都在。驗收：發版後在 BAT 側欄右鍵「以 VS Code 開啟」，沒開著 VS Code 時開專案C 與其他資料夾，30 秒後仍在。
- 2026-12-21 14:55 合併進 main `167b51e5`（D1062）；發 `0.8.5-pre.1`（D1063）。
- 2026-12-21 15:22 A-60：完成（D1065）：塔台查證本機 BAT `0.8.5-pre.1`，debug log `debug-20261221-152034.log` 兩次 `[open-in-editor] spawned …Code - Insiders.exe`（15:20:47 / 15:20:55），無 `Failed to open` → CLOSED。

---
schema_version: 1
schema_kind: bug
id: BUG-280
title: "「在檔案管理員中開啟」實際是用預設程式開檔（Markdown 預覽面板 ↗）或只開上層資料夾（檔案樹右鍵），沒有在檔案總管中選取該檔"
status: CLOSED
severity: low
reproducibility: "100%：Markdown 預覽面板按 ↗；檔案樹對檔案右鍵 Open in Explorer"
created_at: "2026-12-13T14:56:42+08:00"
updated_at: "2026-12-13T16:44:00+08:00"
closed_reason: "T1131 經 T1132 進 `main` `0646d569`，隨 `v0.8.3` 正式版發佈；驗證：使用者安裝 `v0.8.3` 實機驗收通過（2026-12-13，D934）"
impact:
  - file-tree
  - markdown-preview
links:
  discovered_in: "T1130 Worker 觀察（`MarkdownPreviewPanel` ↗ 的 title 與行為不符）；使用者更正原意（2026-12-13）：「在檔案總管開啟」是用檔案總管瀏覽、focus 在該檔"
  related: [T1131, T1130, T1109]
---
# BUG-280 — 「在檔案管理員中開啟」沒有在檔案總管中選取該檔

| 欄位 | 內容 |
|------|------|
| 嚴重度 | 🟢 low（功能可用但行為與名稱不符；Markdown 預覽面板那顆還會直接用預設程式開檔） |
| 可重現 | 100% |
| **狀態** | 🚫 CLOSED（`v0.8.3` 使用者實機驗收通過，D934） |
| 回報者 | T1130 Worker 觀察；使用者確認原意 |

## 現象

- 預期（使用者原意）：「在檔案總管開啟」= 開啟系統檔案管理員（Windows 檔案總管、macOS Finder、Linux 檔案管理員），瀏覽到該檔所在資料夾並**選取（focus）該檔**。
- 實際：
  - `src/components/MarkdownPreviewPanel.tsx` 的 ↗（`title` = `sidebar.openInExplorer`「在檔案管理員中開啟」）呼叫 `shell.openPath(filePath)`：用預設程式**開啟檔案本身**。
  - `src/components/FileTree.tsx` 右鍵「Open in Explorer」（`handleOpenInExplorer`）對檔案開的是**上層資料夾**（`openPath(parentDir)`），沒有選取該檔。

## 原因

BAT 沒有「在資料夾中顯示」的 IPC（Electron `shell.showItemInFolder`），兩處都用 `shell:open-path` 代替。

## 修正方向

T1131：主行程新增本機 IPC 呼叫 `shell.showItemInFolder`，兩處改用它；資料夾項目與工作區右鍵照舊開資料夾。

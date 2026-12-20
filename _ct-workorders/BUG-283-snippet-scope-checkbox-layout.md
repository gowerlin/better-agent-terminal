---
schema_version: 1
schema_kind: bug
id: BUG-283
title: "片段編輯視窗「限定此工作區」的勾選框與文字分得太遠（勾選框在左、文字被擠到右側換行）"
status: FIXING
severity: low
reproducibility: "每次：片段面板「＋」新增片段（有目前工作區時才顯示此列），使用者 2026-12-20 截圖"
created_at: "2026-12-20T16:34:24+08:00"
updated_at: "2026-12-20T16:34:24+08:00"
impact:
  - ui
  - snippets
links:
  discovered_in: "使用者 2026-12-20 回報（截圖，BAT 0.8.4-pre.2）；D1004"
  related: [T1158, T1154]
---
# BUG-283 — 片段編輯視窗「限定此工作區」勾選框與文字分離

| 欄位 | 內容 |
|------|------|
| 嚴重度 | 🟢 low（只影響版面，功能正常） |
| 可重現 | 每次（有目前工作區時的「新增片段」/「編輯片段」視窗） |
| **狀態** | 🔧 FIXING（T1158） |
| 回報者 | 使用者（2026-12-20，`0.8.4-pre.2`） |

## 現象

- 預期：勾選框緊貼著「限定此工作區」文字，與上方欄位左對齊，同一行。
- 實際：這一列靠右縮排，勾選框在左側、文字被推到最右邊並折成兩行（「限定此工作 / 區」），兩者之間留一大段空白。

## 已知

- 標記在 `src/components/SnippetPanel.tsx`（`form-group form-group-inline`，`#scope-workspace`），樣式 `src/styles/env-snippets.css` `.form-group-inline`（2026-03 `cafee8f8` 起就有）。
- T1154（W3）沒有改這一列的標記與 `.form-group-inline` 樣式（`94040b52` 只在 CSS 檔尾新增片段 api-tab 相關樣式）→ 判定為既有問題，不是 W3 回歸；確切原因（例如通用的 `.form-group input` / `label` 規則覆蓋）由 T1158 查明。

## 處理

- T1158 修正（worktree）。

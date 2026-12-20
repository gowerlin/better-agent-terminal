---
schema_version: 1
schema_kind: bug
id: BUG-283
title: "片段編輯視窗「限定此工作區」的勾選框與文字分得太遠（勾選框在左、文字被擠到右側換行）"
status: CLOSED
severity: low
reproducibility: "每次：片段面板「＋」新增片段（有目前工作區時才顯示此列），使用者 2026-12-20 截圖"
created_at: "2026-12-20T16:34:24+08:00"
updated_at: "2026-12-20T17:50:15+08:00"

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
| **狀態** | 🚫 CLOSED（使用者 `0.8.4-pre.3` 實機確認，A-54，D1019；原：T1158 `ff633b76`，已進 main `09bfb8f3`（D1008）；下一個預覽版請使用者確認後 CLOSED，D1007） |
| 回報者 | 使用者（2026-12-20，`0.8.4-pre.2`） |

## 現象

- 預期：勾選框緊貼著「限定此工作區」文字，與上方欄位左對齊，同一行。
- 實際：這一列靠右縮排，勾選框在左側、文字被推到最右邊並折成兩行（「限定此工作 / 區」），兩者之間留一大段空白。

## 已知

- 標記在 `src/components/SnippetPanel.tsx`（`form-group form-group-inline`，`#scope-workspace`），樣式 `src/styles/env-snippets.css` `.form-group-inline`（2026-03 `cafee8f8` 起就有）。
- T1154（W3）沒有改這一列的標記與 `.form-group-inline` 樣式（`94040b52` 只在 CSS 檔尾新增片段 api-tab 相關樣式）→ 判定為既有問題，不是 W3 回歸；確切原因（例如通用的 `.form-group input` / `label` 規則覆蓋）由 T1158 查明。

## 處理

- T1158 修正（worktree）：原因是 `.snippet-edit-body .form-group input`（文字欄位 `width: 100%`、padding）與 `.form-group-inline input[type="checkbox"]` 同權重、後寫者勝 → 勾選框被撐到 478px；label 另被 `display: block` 覆蓋。修法：在文字欄位規則之後加只針對這一列的高權重規則（0,4,1），不改通用規則、不改元件。隔離實例修前 / 修後截圖確認（勾選框 13px、文字一行、左對齊、點文字可切換）。同類檢查：工作區設定 9 個、Settings 44 個勾選框都正常。

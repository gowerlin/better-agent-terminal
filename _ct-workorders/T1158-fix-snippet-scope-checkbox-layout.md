---
schema_version: 1
schema_kind: workorder
id: T1158
title: "修正 BUG-283：片段編輯視窗「限定此工作區」勾選框與文字分離；順帶檢查其他對話框的勾選框＋文字列"
type: implementation
status: IN_PROGRESS
repo: better-agent-terminal
priority: P3
sizing: S
isolation: worktree
created_at: "2026-12-20T16:34:24+08:00"
started_at: "2026-12-20T16:34:43+08:00"
updated_at: "2026-12-20T16:34:43+08:00"
depends_on: []
related:
  - "BUG-283；使用者 2026-12-20 截圖；D1004"
affects_files:
  - src/styles/env-snippets.css
  - src/styles/**
  - src/components/SnippetPanel.tsx
  - src/components/__tests__/**
  - _ct-workorders/T1158-fix-snippet-scope-checkbox-layout.md
renew_count: 0
worker_question_timeout: 30
interaction:
  mode_hint: yolo
  interactive: false
  intervention_type: context-dependent
memory_overrides:
  - "🔴 只修版面：勾選框緊貼文字、與上方欄位左對齊、同一行、不折行；不改任何行為（`scopeToWorkspace` 存檔邏輯、片段動作、api-tab 提示）。修法優先限定在這一列（提高 `.form-group-inline` 的權重或改用專屬 class），不要改全域 `.form-group input` / `label` 規則以免影響其他對話框；若必須改通用規則，先列出所有受影響的對話框並逐一截圖確認。"
  - "🔴 同類檢查：搜尋其他對話框中「勾選框＋文字」同一列的寫法（例：`WorkspaceEnvDialog.tsx` T1155 的 API 額度預設勾選框、Settings 各勾選框），在隔離實例截圖確認是否有相同問題；有的話在本單一併修（同一個 CSS 原因時）或回報區列出交塔台開單（不同原因時）。"
  - "🔴 W5（T1157）正在改 `src/components/**`：本單只動上列檔案，新增樣式放成獨立一段，避免與 W5 衝突。"
  - "🔴 實機不碰使用者正在用的 BAT：用隔離實例＋隔離 userData 截圖（修前 / 修後）。公開 repo（D176）：回報區與 commit 不寫家目錄。不 push、不發版。"
  - "🔴 yolo：問題依 ct-exec § Questions For Tower 問塔台，不問使用者。"
---

# T1158 — 修正 BUG-283 片段「限定此工作區」版面

## 背景

使用者回報（`0.8.4-pre.2` 截圖）：片段面板「新增片段」視窗中，「限定此工作區」那一列靠右縮排，勾選框在左、文字被擠到最右並折成兩行。標記 `src/components/SnippetPanel.tsx` `form-group form-group-inline`（`#scope-workspace`），樣式 `src/styles/env-snippets.css` `.form-group-inline`（2026-03 起）。T1154 沒改這一列，判定既有問題。

## 任務

1. 查明原因（哪條 CSS 規則讓勾選框 / label 被拉開或撐寬），回報區寫明。
2. 修正（見 memory_overrides 第 1 點），加一個可行的測試（例：元件測試確認這一列的 class / 結構；若版面只能以截圖驗證，回報說明）。
3. 同類檢查（memory_overrides 第 2 點）。
4. commit 到 `ct/T1158`。

## 驗證

- `npm run typecheck` = 0、`npx vite build` 成功、`npm run test:unit` 全過。
- 實機（隔離實例）：新增 / 編輯片段視窗修前 / 修後截圖（中文與英文介面各一張修後），勾選框與文字同一行緊貼、左對齊；點文字也能切換勾選；同類檢查的對話框截圖。
- 回報區寫 `base_sha` / `validated_sha` / `head_sha`、原因與截圖路徑（暫存）。

---

## 回報區

（Worker 填寫）

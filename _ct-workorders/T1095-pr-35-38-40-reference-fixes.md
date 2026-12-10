---
schema_version: 1
schema_kind: workorder
id: T1095
title: "參考外部 PR #35 / #38 / #40 自行實作：snippet 面板停靠側欄填滿寬度、縮圖預覽相同文字不通知、檔案預覽背景刷新保留捲動"
type: improvement
status: IN_PROGRESS
repo: better-agent-terminal
priority: P2
sizing: S
isolation: worktree
created_at: "2026-12-10T20:08:52+08:00"
started_at: "2026-12-10T20:10:30+08:00"
updated_at: "2026-12-10T20:10:30+08:00"
depends_on: []
related:
  - "T1093 回報區 PR #35、#38、#40 三節（問題、正確性、建議、要改的檔）——動工前先讀；U-176：A（D809），D817"
  - "外部 PR 慣例：D119 / D752（不 merge PR、參考自行實作）；commit 內文照 T1053 前例寫 `Designed from the external PR #NN as a reference only.`，🔴 不加外部作者的 `Co-authored-by`（公開 repo 去識別化 D176）"
  - "CLAUDE.md「終端縮圖預覽（T0667 / T0714，BUG-175）」節（三個上限與 150 ms flush 不改）；`docs/agent-guide/thumbnail-preview.md`"
affects_files:
  - src/styles/env-snippets.css
  - src/components/TerminalThumbnail.tsx
  - src/components/__tests__/thumbnail-preview-dedup.test.tsx
  - src/components/FileTree.tsx
  - src/components/FileTreeMarkdown.tsx
  - src/components/__tests__/file-tree-preview-scroll.test.tsx
  - docs/agent-guide/thumbnail-preview.md
  - _ct-workorders/T1095-pr-35-38-40-reference-fixes.md
renew_count: 0
worker_question_timeout: 30
interaction:
  mode_hint: yolo
  interactive: false
  intervention_type: context-dependent
memory_overrides:
  - "🔴 不 checkout / merge / cherry-pick PR 分支：以 `gh pr diff <n> -R gowerlin/better-agent-terminal` 讀內容當參考，在本 worktree 自己寫。不對 GitHub 做任何寫入（留言、review、close 由塔台交使用者）。每個 `gh` 都帶 `-R gowerlin/better-agent-terminal`。"
  - "🔴 三件各一個 commit（#35、#38、#40 各自），commit 內文寫 `Designed from the external PR #NN as a reference only.`，不加外部作者 `Co-authored-by`。"
  - "🔴 #38：T0667 三個上限（`PREVIEW_INPUT_TAIL_CHARS` / `PREVIEW_LINES` / `PREVIEW_LINE_MAX_CHARS`）與 150 ms flush 不改；`MAX_PREVIEW_CACHE` 淘汰行為不變。#40：照 PR，另加「同檔背景刷新讀檔失敗時保留舊內容（只有換檔或手動 ↻ 才顯示錯誤）」並補測試；不改 `FileTree.tsx` 節點 `key` 含 `refreshKey` 的行為（T1093 觀察，範圍外）。"
  - "🔴 改 `src/**` → `npm run typecheck` = 0；`npm run test:unit` 全過（記數量）；`npx vite build` exit 0；worktree 內先 `npm ci`。#35 是純 CSS，回報區寫明沒有自動化驗證、需實機看停靠左 / 右側欄並拖寬拖窄（列給塔台排驗收）。"
  - "🔴 yolo：問題依 ct-exec § Questions For Tower 問塔台。commit 到 `ct/T1095`，不 push、不合併。"
---

# T1095 — 參考 PR #35 / #38 / #40 自行實作

## 背景

T1093 評估外部 PR：#35（snippet 面板停靠左右側欄時固定 280px，側欄寬則留白、窄則截掉）、#38（縮圖預覽算出相同文字仍通知訂閱者）、#40（檔案樹預覽在工作區任何檔案變動時先清成 Loading，捲動位置歸零）三件問題都存在、PR 實作正確，建議照 PR 自行實作（#40 加一項小改）。

## 任務

1. #35：`src/styles/env-snippets.css` 讓停靠在 `.left-sidebar-wrapper` / `.right-sidebar-wrapper` 的 `.snippet-sidebar` 填滿寬度（`max-width: 100%`、`box-sizing: border-box`）。
2. #38：`updatePreviewCache`（`TerminalThumbnail.tsx`）文字相同時不通知；第一次、改變、清成 `''` 照常通知；測試照 PR。
3. #40：`FileTree.tsx` / `FileTreeMarkdown.tsx` 同檔刷新原地重讀、換檔才顯示 Loading、內容相同不重畫、`readFile` 補 `.catch`、換檔時 `scrollTop = 0`、`MarkdownPreview` 以 `useMemo` 快取渲染；另加同檔背景刷新失敗保留舊內容。測試：照 PR 三個情境＋背景重讀暫時失敗。
4. docs：`thumbnail-preview.md` 補一行（#38）。

## 驗收

- 三個 commit；`npm run typecheck` = 0、`npm run test:unit` 全過（記數量）、`npx vite build` exit 0。
- 回報區：每件與 PR 的差異（若有）、#35 的實機驗收步驟。

---

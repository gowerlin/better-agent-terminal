---
schema_version: 1
schema_kind: workorder
id: T1131
title: "BUG-280：「在檔案管理員中開啟」改成在檔案總管中選取該檔（Markdown 預覽面板 ↗、檔案樹右鍵）"
type: implementation
status: PENDING
repo: better-agent-terminal
priority: P3
sizing: S
isolation: worktree
created_at: "2026-12-13T14:56:42+08:00"
depends_on: []
related:
  - "BUG-280"
  - "D924：使用者更正原意——「在檔案總管開啟」是用檔案總管瀏覽、focus 在該檔"
  - "T1130（預覽標題列「↗ 以應用程式開啟」，已進 main `33458ab6`）、T1109（`shell:open-path` 守門 `electron/open-external-guard.ts`）"
affects_files:
  - electron/main.ts
  - electron/preload.ts
  - electron/open-external-guard.ts
  - electron/__tests__/open-external-guard.test.ts
  - src/types/electron.d.ts
  - src/components/MarkdownPreviewPanel.tsx
  - src/components/FileTree.tsx
  - src/components/__tests__/**
  - src/locales/en.json
  - src/locales/zh-TW.json
  - src/locales/zh-CN.json
  - docs/agent-guide/terminal-links.md
  - _ct-workorders/T1131-reveal-in-file-manager.md
renew_count: 0
worker_question_timeout: 30
interaction:
  mode_hint: yolo
  interactive: false
  intervention_type: context-dependent
memory_overrides:
  - "🔴 新 IPC 只在本機主行程（`ipcMain.handle`），不加進 `registerHandler` / `PROXIED_CHANNELS` / `HELPER_CHANNEL_ROLES`；只收絕對路徑（沿用 `shell:open-path` 的絕對路徑判斷，不另寫一份）；日誌不記完整路徑。`shell.showItemInFolder` 不執行檔案，不需要執行檔確認。"
  - "🔴 `shell:open-path` / `handleOpenPath` 的行為與既有測試不變；T1130 的「↗ 以應用程式開啟」與 T1109 卡片照舊用 `shell.openPath`（那兩顆本來就是開檔）。"
  - "🔴 只改「在檔案管理員中開啟」這個語意的入口：Markdown 預覽面板 ↗、檔案樹對**檔案**的右鍵項目。檔案樹對**資料夾**的右鍵、工作區右鍵（`Sidebar.tsx`）照舊開資料夾本身。"
  - "🔴 遠端視窗（路徑在遠端主機）不顯示這個入口（Markdown 預覽面板 ↗、檔案樹右鍵項目）；判斷用 `useIsKnownLocalWindow` 或 FileTree 既有的遠端判斷，在回報區說明用哪個。"
  - "🔴 T1129 同時在改 `src/locales/*.json`：只加自己需要的鍵、不重排。"
  - "🔴 回報區與 commit 內的路徑：使用者家目錄一律寫 `<使用者資料夾>`（公開 repo，D176 / D918）。不 push、不發版。"
  - "🔴 yolo：問題依 ct-exec § Questions For Tower 問塔台，不問使用者。"
---

# T1131 — 「在檔案管理員中開啟」改成在檔案總管中選取該檔

## 背景

BUG-280：使用者說明「在檔案總管開啟」的原意是開啟系統檔案管理員、瀏覽到該檔所在資料夾並選取（focus）該檔。現在：

- `MarkdownPreviewPanel.tsx` 的 ↗（`title` = `sidebar.openInExplorer`）呼叫 `shell.openPath(filePath)` → 用預設程式開啟檔案本身。
- `FileTree.tsx` 右鍵「Open in Explorer」（`handleOpenInExplorer`，約 492 行）對檔案開上層資料夾，沒有選取該檔；這個項目的文字寫死英文。

BAT 沒有對應 Electron `shell.showItemInFolder` 的 IPC。

## 任務

1. 主行程新增本機 IPC（名稱自訂，例 `shell:show-item-in-folder`）：只收絕對路徑（重用 `open-external-guard.ts` 既有的絕對路徑判斷，必要時抽成共用函式）、呼叫 `shell.showItemInFolder(path)`；非絕對路徑拒絕並記一行（不記完整路徑）。preload 與型別宣告補上。
2. `MarkdownPreviewPanel.tsx` 的 ↗ 改呼叫新 IPC；遠端視窗不顯示。`title` 照舊 `sidebar.openInExplorer`（文字已是「在檔案管理員中開啟」）；圖示可改成更像資料夾的符號，由你決定。
3. `FileTree.tsx` 右鍵項目：對**檔案**改呼叫新 IPC（選取該檔）；對**資料夾**照舊 `shell.openPath(資料夾)`。項目文字改用 i18n（可直接用 `sidebar.openInExplorer`）。遠端視窗不顯示這個項目（若目前遠端視窗會顯示，順便收掉並在回報區說明原本的行為）。
4. 測試：新 IPC 的路徑判斷（絕對 / 相對 / 空字串）、Markdown 預覽面板 ↗ 呼叫新 IPC、檔案樹右鍵檔案走新 IPC、資料夾走 `openPath`、遠端不顯示。
5. docs：`docs/agent-guide/terminal-links.md`〈系統開檔與確認〉的呼叫者表補新 IPC 與兩個入口（說明它不開檔、不需確認）。
6. commit 到 `ct/T1131`。

## 驗證

- `npm run typecheck` = 0、`npm run typecheck:electron` = 0、`npx vite build` 成功；新測試＋ `open-external-guard.test.ts`、file-tree / markdown preview 相關測試全過。
- 實機（隔離實例 `--runtime=e2e-*` 或 dev，不碰使用者正在用的 BAT）：主行程攔 `shell.showItemInFolder` / `shell.openPath` 記錄呼叫（比照 T1130 的手法），確認 Markdown 預覽面板 ↗ 與檔案樹右鍵檔案 → `showItemInFolder(該檔絕對路徑)` 1 次、`openPath` 0 次；右鍵資料夾 → `openPath(資料夾)`。
- 回報區寫 `base_sha` / `validated_sha` / `head_sha`；結束後沒有殘留程序。

---

## 回報區

（Worker 填寫）

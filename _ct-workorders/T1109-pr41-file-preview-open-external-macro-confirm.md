---
schema_version: 1
schema_kind: workorder
id: T1109
title: "參考 PR #41 自行實作 ②：檔案預覽非文字檔「以系統程式開啟」＋「開啟所在資料夾」；主行程開檔確認加入含巨集 Office 檔（U-191：A）"
type: implementation
status: IN_PROGRESS
repo: better-agent-terminal
priority: P2
sizing: M
isolation: worktree
created_at: "2026-12-10T23:08:01+08:00"
started_at: "2026-12-10T23:09:33+08:00"
updated_at: "2026-12-10T23:09:33+08:00"
depends_on: []
related:
  - "T1106 評估（D851）功能塊 ②、〈不變式與安全檢查〉第 8～13 點；U-191：A（D852）"
  - "參考：PR #41 head `69c7b1cf` 的 `src/lib/deliverable-open.ts`、`src/components/FileTree.tsx`、`src/state/fileTreeRevealBus.ts`、`src/state/openFileInFilesTab.ts`、`src/styles/file-browser.css`"
  - "既有：`shell:open-path` → `handleOpenPath` / `EXECUTABLE_EXTENSIONS` / 確認對話框（`electron/open-external-guard.ts`）；`useIsRemoteWindow`；T1095 檔案預覽背景刷新保留捲動"
affects_files:
  - src/lib/
  - src/components/FileTree.tsx
  - src/styles/file-browser.css
  - src/locales/en.json
  - src/locales/zh-TW.json
  - src/locales/zh-CN.json
  - electron/open-external-guard.ts
  - electron/__tests__/
  - src/components/__tests__/
  - docs/agent-guide/
  - CLAUDE.md
  - _ct-workorders/T1109-pr41-file-preview-open-external-macro-confirm.md
renew_count: 0
worker_question_timeout: 30
interaction:
  mode_hint: yolo
  interactive: false
  intervention_type: context-dependent
memory_overrides:
  - "🔴 commit 訊息註明參考 PR #41（例 `Refs #41`；不寫 `Co-authored-by` 貢獻者）。只讀 PR 檔案當參考。"
  - "🔴 安全界線在主行程：不新增 IPC，沿用 `shell:open-path`；renderer 白名單只決定按鈕顯不顯示。U-191：A → 主行程確認清單加入含巨集 Office 副檔名（至少 `.xlsm .xltm .xlam .docm .dotm .pptm .potm .ppsm .ppam .sldm`），與執行檔同一個確認對話框（文字可分開說明「含巨集的 Office 檔」）；影響所有 `shell:open-path` / `shell:open-external` 呼叫者，回報區列呼叫者清單。舊格式 `.doc` / `.xls` / `.ppt` 不加（文件寫明它們也可能帶巨集、交給 Office 的巨集設定）。"
  - "🔴 遠端視窗不顯示兩個按鈕（`useIsRemoteWindow`）；舊版預覽橫幅不做（隨產出文件延後）；T1095 背景刷新不重設捲動的行為不變；Dialog 規則（ModalOverlay / Esc）若有新 Dialog 照 CLAUDE.md。"
  - "🔴 改 `src/**` → `npm run typecheck` = 0；改 `electron/**` → `npm run typecheck:electron` = 0；`npm run test:unit` 全過（記數量）；`npx vite build` exit 0；worktree 內先 `npm ci`。不 push、不留言 PR。yolo：問題依 ct-exec § Questions For Tower 問塔台。"
---

# T1109 — 檔案預覽：以系統程式開啟、開啟所在資料夾；巨集 Office 先確認

## 背景

檔案頁籤預覽 xlsx / docx / pdf 等非文字檔時只顯示 "Preview not available"，要自己到檔案總管找。PR #41 把這區改成卡片，提供「以系統程式開啟」（安全文件白名單、只限本機視窗）與「開啟所在資料夾」。T1106 評估：沿用既有 `shell:open-path`，真正的安全界線是主行程的確認；PR 說的「嚴禁含巨集 Office」只在 renderer，8.3 短檔名等方式可繞過。使用者決定主行程也對含巨集 Office 檔先確認（U-191：A）。

## 任務

1. 檔案預覽非文字檔區改成卡片：檔名、大小、「以系統程式開啟」（renderer 白名單：試算表 / 文件 / 簡報 / pdf / 常見圖片，排除執行檔、腳本、含巨集 Office；只在本機視窗）、「開啟所在資料夾」（本機視窗）。參考 PR 的版面與三語字串，自行整理。
2. 主行程：`open-external-guard.ts` 加含巨集 Office 副檔名的確認（同一條路徑判斷 `effectiveExtension`，ADS / 大小寫照既有處理）；確認文字三語；單元測試含 `a.xlsm`、`A.DOCM`、`a.xlsm:stream`、一般 `a.xlsx` 不問。
3. 盤點所有 `shell:open-path` / `shell:open-external` 呼叫者（PathLinker、MarkdownPreviewPanel、FileTree 右鍵、Settings 開日誌資料夾等），回報區列出並確認只多了巨集檔的確認、其他不變。
4. 測試：元件測試（本機 / 遠端視窗按鈕顯示、白名單、點擊呼叫 `shell:open-path` 的參數）；T1095 背景刷新保留捲動的既有測試照過。
5. 文件：`docs/agent-guide/` 找開檔確認的現有說明補一段（沒有就在最相關的檔加〈系統開檔與確認〉），CLAUDE.md 只在有對應小節時補一句。

## 驗收

- typecheck 兩個 = 0、`test:unit` 全過、`vite build` OK；回報區列呼叫者清單與〈相關通過案例〉。

---

## 回報區

> 由 Worker 填寫。

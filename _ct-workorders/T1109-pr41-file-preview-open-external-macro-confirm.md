---
schema_version: 1
schema_kind: workorder
id: T1109
title: "參考 PR #41 自行實作 ②：檔案預覽非文字檔「以系統程式開啟」＋「開啟所在資料夾」；主行程開檔確認加入含巨集 Office 檔（U-191：A）"
type: implementation
status: DONE
repo: better-agent-terminal
priority: P2
sizing: M
isolation: worktree
created_at: "2026-12-10T23:08:01+08:00"
started_at: "2026-12-10T23:09:33+08:00"
updated_at: "2026-12-10T23:18:30+08:00"
completed_at: "2026-12-10T23:18:30+08:00"
session_ids:
  - "03e455fe-45f0-466e-aab4-b9ccd7a64a94"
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

### 完成狀態

- **狀態**：DONE
- **完成時間**：2026-12-10T23:18:30+08:00
- **session_id**：03e455fe-45f0-466e-aab4-b9ccd7a64a94
- **branch**：`ct/T1109`
- **base_sha**：`15f843a9835421b423b6abadad0b1104b2919b4f`
- **validated_sha**：`c62e60848a44ae20498e16f89c08ab1bbac70511`（驗收關卡在工作樹執行，內容與此 commit 完全相同；關卡之後只做了 `git add` / `git commit`）
- **head_sha**：`c62e60848a44ae20498e16f89c08ab1bbac70511`

### 落點檢查

- 結果：PASS。C-0：`repo` = `better-agent-terminal`，`basename "$CT_HOME"` = `better-agent-terminal` → PASS；C-1：工單在 `$CT_HOME/_ct-workorders/` 下 → PASS；C-3：`src/components/FileTree.tsx`、`electron/open-external-guard.ts`、`src/styles/file-browser.css` 皆存在 → PASS；C-2：工單無 `branch` 欄位。
- `CT_HOME` = `D:\ForgejoGit\@Gower_Labs\BMad-Guide\better-agent-terminal\better-agent-terminal`、`CT_WORKTREE_BRANCH` = `ct/T1109`、`BAT_WORKSPACE_ID` = `cc0afc4a-57e9-4f41-b2ed-a2d8bac9e36b`（僅記錄）。
- 模式：`CT_MODE=yolo`、`CT_INTERACTIVE=0`；`BAT_REMOTE_TOKEN` 已設定。

### 結果摘要

1. **檔案預覽卡片**（任務 1）：`canPreview` 回 null 的檔案不再顯示 "Preview not available…"，改為卡片：圖示、檔名、大小（`fs:stat`，讀不到不顯示）、「這種檔案無法在這裡預覽」。按鈕：
   - 「以系統程式開啟」：只給白名單 `SYSTEM_OPEN_EXTENSIONS`（xlsx xls csv ods / docx doc odt rtf / pptx ppt odp / pdf / png jpg jpeg gif webp bmp svg tif tiff）；名稱含 `:`（ADS）或結尾是點 / 空白不給；執行檔、腳本、含巨集 Office 不在清單。
   - 「開啟所在資料夾」：一律給（`pathParentDir`，處理 `C:\x` → `C:\`、`/x` → `/`、UNC）。
   - 兩者都呼叫既有 `window.electronAPI.shell.openPath`，**沒有新增 IPC**。
   - 只有確定是本機視窗才顯示按鈕：卡片自己以 `isRemoteWindow()` 取三態（`null` 未知 → 兩個都不顯示；遠端 → 顯示「遠端視窗：請在遠端主機上開啟」）。沒用 `useIsRemoteWindow()`，因為它在偵測完成前回 `false`，遠端視窗會先閃出按鈕。
   - 背景 fs 刷新同一檔時卡片不卸載、只重讀大小（T1095 不變）。舊版預覽橫幅（PR 的 `oldVersion`）未做（照 memory_overrides）。
2. **主行程含巨集 Office 確認**（任務 2，U-191：A）：`electron/open-external-guard.ts`
   - `MACRO_OFFICE_EXTENSIONS` = `.xlsm .xltm .xlam .docm .dotm .pptm .potm .ppsm .ppam .sldm`；`isMacroOfficePath` 走同一個 `effectiveExtension`（大小寫、Windows ADS、尾端點 / 空白）。
   - `requiresOpenConfirm` = 巨集檔 ∨ `isExecutablePath`（後者不變），`handleOpenExternal` 與 `handleOpenPath`（經 `openPathMayExecute`）改用它。名稱像巨集檔的**資料夾**照舊直接開；stat 不到時依副檔名問。
   - 同一個對話框：`buildExecutableConfirmDialog` 遇巨集檔改用 `getMacroOfficeConfirmStrings`（三語，與 `src/locales/*.json` 的 `openMacroOfficeConfirm` 逐字相同，單元測試比對），按鈕、預設值 / Esc = 取消、`type: 'warning'` 不變。
   - **`electron/main.ts` 沒改**：`confirmExecutableFor` 已經呼叫 `buildExecutableConfirmDialog(filePath, …)`，由它依路徑選文字。
   - 舊格式 `.doc` / `.xls` / `.ppt`（與 `.xlsb`）不加，文件與程式註解寫明交給 Office 巨集設定。
3. **呼叫者盤點**（任務 3）：見下方〈呼叫者清單〉。
4. **測試**（任務 4）：新增元件測試 8 個、lib 測試、主行程測試 +（巨集一節）；T1095 `file-tree-preview-scroll.test.tsx` 照過。
5. **文件**（任務 5）：`docs/agent-guide/` 原本只有 `terminal-links.md` 一行提到 `open-external-guard`，所以在該檔加〈系統開檔與確認（T0460 / T0461 / T1109）〉節（規則、巨集清單與不列舊格式的理由、呼叫者表、預覽卡片、驗證），並更新第 21 行與 `README.md` 索引列。CLAUDE.md 沒有開檔確認的對應小節 → 未改。

### 呼叫者清單（`shell:open-path` / `shell:open-external`）

T1109 只對這些呼叫者多了「含巨集 Office 檔先確認」；其他檔案、資料夾、網址行為不變（既有 160 個 guard 測試中的原有案例全數照過）。

| IPC | 呼叫者 | 開什麼 | T1109 影響 |
|---|---|---|---|
| `shell:open-path` | `FileTree.tsx:398-405` 右鍵「Open in Explorer」 | 資料夾 | 無（資料夾不問） |
| `shell:open-path` | `FileTree.tsx` `UnsupportedFileCard`（新） | 白名單檔 / 上層資料夾 | 新功能；白名單不含巨集檔 |
| `shell:open-path` | `PathLinker.tsx:359` 路徑預覽 ↗ | 任意檔 | 巨集檔會問 |
| `shell:open-path` | `MarkdownPreviewPanel.tsx:89` ↗ | Markdown 檔 | 無（.md） |
| `shell:open-path` | `SettingsPanel.tsx:369` 日誌資料夾、`VoiceSettingsSection.tsx:229` 模型資料夾、`Sidebar.tsx:562` 工作區資料夾 | 資料夾 | 無 |
| `shell:open-external` | `TerminalPanel.tsx:503 / 549 / 580`（OSC 8、WebLinksAddon、`file:///`）、`PathLinker.tsx:427`、`FileTreeMarkdown.tsx:162`、`utils/chat-markdown.ts:82` | 網址；`file:` 走 `openPath` | `file:` 指到巨集檔會問；網址不變 |
| `shell:open-external` | `AboutPanel.tsx:11`、`GitHubPanel.tsx:281 / 323`、`UpdateNotification.tsx:121`、`LinuxFontHint.tsx:124`、`SetupWizardShell.tsx:802`、`InboxHooksHint.tsx:120`、`Sidebar.tsx:629` | 固定或 GitHub https | 無 |

主行程 `navigation-guard.ts`（`window.open` / 導覽攔截）直接呼叫 `shell.openExternal`、只放 http(s)，不經這兩條 IPC，不受影響。

### 相關通過案例判定

工單沒有〈相關通過案例〉表；依驗收要求列出與改動範圍相關、既有通過的案例與判定：

| 案例 | 判定 |
|---|---|
| T1095 檔案預覽背景刷新保留捲動（`file-tree-preview-scroll.test.tsx`） | 不變：只動 `canPreview` 回 null 的分支，文字 / 圖片 / PDF 路徑與 refresh 邏輯不變；測試照過 |
| T0460 / T0461 可執行檔確認、scheme 白名單、`shell:open-path` 只收絕對路徑（`open-external-guard.test.ts` 原有案例） | 不變：`isExecutablePath` 未改，確認改為「巨集檔 ∨ 執行檔」；原有案例全數照過 |
| 確認對話框三語字串與 locale 一致（T0460） | 不變：`openExecutableConfirm` 未改；新增 `openMacroOfficeConfirm` 同樣比對 |
| 檔案樹右鍵、PathLinker / MarkdownPreviewPanel ↗、Settings 開資料夾 | 只有開巨集檔時多一個確認；其他不變 |

### 修改檔案

- `electron/open-external-guard.ts`：`MACRO_OFFICE_EXTENSIONS`、`isMacroOfficePath`、`requiresOpenConfirm`、`getMacroOfficeConfirmStrings`；兩個 handler 與對話框改用它們。
- `electron/__tests__/open-external-guard.test.ts`：巨集一節（`a.xlsm`、`A.DOCM`、`a.xlsm:stream`、`a.xlsx` 不問、資料夾、stat 不到、`file:` URL、文字與 locale）。
- `src/lib/file-preview-open.ts`（新）、`src/lib/__tests__/file-preview-open.test.ts`（新）。
- `src/components/FileTree.tsx`：`UnsupportedFileCard`、`FilePreview` 的 `unsupported` / `fileSize`。
- `src/components/__tests__/file-tree-unsupported-card-t1109.test.tsx`（新）：本機 / 遠端按鈕、白名單（xlsx 有、xlsm / zip 沒有）、點擊參數（檔案本身、`D:/sample-repo`）、背景刷新卡片不卸載、stat 失敗、文字檔照舊。
- `src/styles/file-browser.css`：`.file-preview-unsupported*`。
- `src/locales/{en,zh-TW,zh-CN}.json`：`openMacroOfficeConfirm.*`、`filePreview.*`。
- `docs/agent-guide/terminal-links.md`、`docs/agent-guide/README.md`。

### 驗證

| 關卡 | 結果 |
|---|---|
| `npm ci`（worktree） | exit 0 |
| `npm run typecheck` | 0 錯誤 |
| `npm run typecheck:electron` | 0 錯誤 |
| `npx vitest run electron/__tests__/open-external-guard.test.ts` | 160 / 160 |
| 新 lib + 元件測試 + T1095 捲動測試 | 3 檔 83 / 83 |
| `npx vite build` | exit 0 |
| `npm run test:unit`（第 1 次，與 vite build 前） | 3 failed：`shared-conout.test.ts`（真 node-pty，watchdog 多出 handle）、`headless-blocked-state-e2e.test.ts` ×2（`terminal:wait timed out after 5000ms`）；皆與本單無關，單獨重跑 2 檔 31 / 31 通過 |
| `npm run test:unit`（第 2 次，vite build 後） | **exit 0：628 files passed / 2 skipped；11272 tests passed / 44 skipped** |
| 實機 | 未做（Worker 不開 BAT 實機）；待驗：Windows 本機視窗點 xlsx「以系統程式開啟」、xlsm 經 PathLinker ↗ 跳巨集確認、遠端視窗卡片無按鈕 |

### Commit

- 產品（worktree `ct/T1109`）：`c62e6084` `feat(file-preview): open with system app / containing folder; confirm macro-enabled Office files (T1109)`，訊息含 `Refs #41`、無 `Co-authored-by` 貢獻者。
- 工單（`$CT_HOME`）：開工 `e3c7a277`；收尾 commit 見下一個 commit。
- 未 push、未在 PR 留言。

### 偏差與備註

- 卡片的遠端判斷沒用 `useIsRemoteWindow()`，改直接用同檔的 `isRemoteWindow()` 取三態（理由見結果摘要 1）；`src/hooks/` 不在 `affects_files`，所以沒改 hook。
- 加了一行遠端提示字串 `filePreview.remoteHint`（PR 沒有）；PR 的 `deliverables.*` 字串沒有沿用，改成新的 `filePreview.*` 命名空間。
- 白名單比 PR 多 `rtf`、`bmp`、`tif`、`tiff`；PR 白名單的 `svg` / `png` 等可預覽圖片實際上不會出現卡片（`canPreview` 已能預覽）。
- `electron/main.ts` 未改（不在 `affects_files`，也不需要）。

### 遭遇問題

- 第一次完整 `test:unit` 有 3 個與本單無關的負載逾時（見驗證表），重跑通過。

### 後續建議

- 檔案樹右鍵「Open in Explorer」在遠端視窗也會顯示（既有行為，本單未改）；遠端路徑在本機開不起來，可另開單比照卡片只在本機視窗顯示。

### 互動紀錄

- 無（未向塔台提問）。

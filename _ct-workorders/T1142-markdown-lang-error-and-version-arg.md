---
schema_version: 1
schema_kind: workorder
id: T1142
title: "小修兩項：Markdown 預覽遇到沒註冊的程式語言不再記成 ERROR；第二實例帶 `--version` 等資訊參數時不在執行中的 BAT 開新視窗"
type: implementation
status: DONE
repo: better-agent-terminal
priority: P3
sizing: S
isolation: worktree
created_at: "2026-12-18T10:07:19+08:00"
started_at: "2026-12-18T10:07:39+08:00"
updated_at: "2026-12-18T10:14:07+08:00"
completed_at: "2026-12-18T10:14:07+08:00"
depends_on: []
related:
  - "T1138 回報區〈改善計畫〉1、2；U-227：C（D945）"
  - "T0825 / BUG-210（第二個實例在 whenReady 開頭 return）、T0823（`--installer-quit-request` 經 `second-instance`）"
affects_files:
  - src/components/FileTreeMarkdown.tsx
  - src/components/PathLinker.tsx
  - electron/main.ts
  - electron/__tests__/**
  - src/components/__tests__/**
  - docs/agent-guide/logging.md
  - _ct-workorders/T1142-markdown-lang-error-and-version-arg.md
renew_count: 0
session_ids:
  - "cd2d820c-6642-4557-a087-be31e7a4382f"
worker_question_timeout: 30
interaction:
  mode_hint: yolo
  interactive: false
  intervention_type: context-dependent
memory_overrides:
  - "🔴 (1) 畫面不變：已註冊語言照舊上色；沒註冊的語言照舊顯示純文字（逸出後）。只是不再呼叫會 `console.error` 的路徑。可補註冊 `powershell`、`dos`（別名 `batch` / `bat` / `cmd`）、`nginx`，`text` / `plaintext` 直接當純文字；新增語言不得造成 bundle 明顯變大（回報區寫增加的大小）。"
  - "🔴 (2) `second-instance`：`--installer-quit-request` / `--uninstall-quit-request` 的行為逐字不變（T0823 / T0860）；第二實例在 whenReady 開頭 return 的規則不變（`second-instance-startup.test.ts`）。只在 argv 含 `--version` / `-v` / `--help` / `-h` 這類資訊參數時不開視窗、不聚焦，記一行（只記旗標名，不記其他 argv）。其他參數照舊開 / 聚焦視窗。"
  - "🔴 公開 repo（D176）：回報區與 commit 不寫家目錄（寫 `<使用者資料夾>`）。不 push、不發版。"
  - "🔴 yolo：問題依 ct-exec § Questions For Tower 問塔台，不問使用者。"
---

# T1142 — Markdown 未註冊語言與 `--version` 第二實例（小修）

## 背景

T1138 週清查發現兩個不影響功能的小問題：

1. `src/components/FileTreeMarkdown.tsx`（約第 33～40 行）對 Markdown 預覽的程式碼區塊呼叫 `hljs.highlight(text, { language })`，語言沒在 `PathLinker.tsx` 註冊時 highlight.js 先 `console.error` 再丟例外，程式 catch 後顯示純文字——畫面正常，但 preload 把 renderer 的 `console.error` 轉成 `[ERROR]` 寫進日誌，一週 53 行（`powershell` 27、`batch` 15、`nginx` 10、`text` 1），讓清查誤判。
2. 執行 `BetterAgentTerminal.exe --version` 會因 single-instance lock 把參數交給執行中的 BAT，BAT 在 `second-instance`（`electron/main.ts` 約第 2690 行）開了新視窗；一週 2 次。

## 任務

1. (1) 先 `hljs.getLanguage(lang)`，沒有就直接當純文字（不呼叫 `highlight`）；照 memory_overrides 補註冊常見語言。測試：未註冊語言不呼叫 `console.error`、輸出是逸出後的純文字；已註冊語言照舊上色。
2. (2) 照 memory_overrides 處理資訊參數。測試：`--version` 不開視窗、installer-quit 請求照舊、一般第二實例照舊開 / 聚焦。
3. docs：`docs/agent-guide/logging.md` 若有第二實例日誌的說明，補一句資訊參數；沒有就不改，回報區說明。
4. commit 到 `ct/T1142`。

## 驗證

- `npm run typecheck` = 0、`npm run typecheck:electron` = 0、`npx vite build` 成功；新測試＋ `second-instance-startup.test.ts`、installer-quit 相關測試、Markdown 預覽既有測試全過。
- 實機（隔離實例 `--runtime=e2e-*`，不碰使用者正在用的 BAT）：預覽含 ` ```powershell ` / ` ```nginx ` / ` ```foo ` 區塊的 Markdown，debug 日誌沒有 `Could not find the language`；對隔離實例執行 `--version` 不開新視窗。
- 回報區寫 `base_sha` / `validated_sha` / `head_sha`；結束後沒有殘留程序。

---

## 回報區

> 以下由 sub-session 填寫，請勿在指揮塔 session 中編輯

### 完成狀態

- **狀態**：DONE
- **session_id**：cd2d820c-6642-4557-a087-be31e7a4382f
- **branch**：`ct/T1142`
- **base_sha**：`504de3bcb01930d4d8139af28ee12ab1389fb64f`
- **validated_sha**：`c3aaa5dd00189b35b972cd005b134b773020b92a`
- **head_sha**：`c3aaa5dd00189b35b972cd005b134b773020b92a`
- 全部驗證先在未 commit 的工作樹跑（內容 = `c3aaa5dd`），commit 後在 HEAD 再跑兩個 typecheck 與 7 個相關測試檔（115 項）全過，所以 `validated_sha` = `head_sha`。

### 落地檢查

- **結果**：PASS
- C-0：`repo` = `better-agent-terminal`，`basename "$CT_HOME"` = `better-agent-terminal` → PASS
- C-1：工單在 `$CT_HOME/_ct-workorders/` 下 → PASS
- C-3：`affects_files` 抽查的檔都存在 → PASS
- `CT_HOME` 已設定、`CT_WORKTREE_BRANCH` = `ct/T1142`、`BAT_WORKSPACE_ID` = `cc0afc4a-57e9-4f41-b2ed-a2d8bac9e36b`（只記錄）、`BAT_REMOTE_TOKEN` 已設定
- `CT_MODE` = `yolo`、`CT_INTERACTIVE` = `0`
- 相依：worktree 沒有 `node_modules`，依 CLAUDE.md 跑 `npm ci`（exit 0；結尾 `electron-winstaller` / `fsevents` 的 install-scripts 警告屬預期）

### 變更摘要

**(1) Markdown 預覽遇到沒註冊的語言**

- `src/components/FileTreeMarkdown.tsx`：程式碼區塊的上色抽成 `highlightCodeBlock(text, lang)`（export 給測試）。有 `lang` 但 `hljs.getLanguage(lang)` 找不到 → 直接回逸出後的純文字，不呼叫 `hljs.highlight`（它會先 `console.error`「Could not find the language」再丟例外）。`text` / `plaintext` 沒註冊，所以同樣走純文字。已註冊語言、沒有 `lang`（`highlightAuto`）與輸出的 HTML 結構都不變；catch 路徑保留。
- `src/components/PathLinker.tsx`：補註冊 `powershell`（自帶別名 `pwsh` / `ps` / `ps1`）、`dos`（自帶別名 `bat` / `cmd`，另 `registerAliases(['batch'])`）、`nginx`（自帶別名 `nginxconf`）。
- bundle 增加：`hljs-*.js` 153.39 kB → 160.59 kB（+7.2 kB，gzip 41.65 → 44.47 kB，+2.8 kB）；`index-*.js` 1,042,678 → 1,042,946 bytes（+268）；`dist/assets` 合計 6,317,197 → 6,324,656 bytes（+7,459）。

**(2) 第二實例帶資訊參數**

- `electron/main.ts`：新增模組層函式 `secondInstanceInfoFlag(argv)`：argv 有元素**完全等於** `--version` / `-v` / `--help` / `-h` 時回傳該旗標，否則 null。whenReady 的 `second-instance` handler 在兩個結束請求的 `return` 之後、`--profile=` 處理之前呼叫它；命中 → 記一行 `[startup] second-instance: informational flag <旗標>, no window opened`（只記旗標名）並 return，不開視窗、不聚焦。
- 不變：載入期的 installer-quit `second-instance` listener、whenReady handler 的兩個 quit 請求 `return`、第二實例在 whenReady 開頭 return 的規則（`second-instance-startup.test.ts` 全過、未修改）；其他 argv（含 `--profile=--version`、`--version=1`、`--v=1`、`-V`）照舊開 / 聚焦視窗。
- 函式寫在 `main.ts`（沒另開模組，因為 `affects_files` 只列 `main.ts`）；main.ts import electron 無法直接載入，測試以 esbuild 轉譯函式原文後實測，並以 source guard 釘住 handler 順序。

**(3) docs**

- `docs/agent-guide/logging.md` 已有輔助實例（第二實例）日誌的說明，在該項後補一條「資訊參數（T1142）」：條件、日誌行、只記旗標名、唯一實作位置、quit 請求與其他第二實例照舊。

### 修改檔案

- `src/components/FileTreeMarkdown.tsx`
- `src/components/PathLinker.tsx`
- `electron/main.ts`
- `docs/agent-guide/logging.md`
- 新增 `src/components/__tests__/file-tree-markdown-lang-t1142.test.tsx`（21 項：`foo` / `text` / `plaintext` / `TEXT` 不呼叫 `console.error` 與 `hljs.highlight`、輸出逸出後純文字；預覽渲染的 class 與文字；powershell / batch / nginx / typescript 上色結果與 `hljs.highlight` 相同；無語言仍用 `highlightAuto`）
- 新增 `electron/__tests__/second-instance-info-flags.test.ts`（18 項：4 個資訊旗標、10 種不算資訊參數的 argv、handler 前 8 行順序、日誌不含 argv、載入期 installer-quit listener 逐字不變、沒有資訊參數時仍有 `bringWindowToFront` 與 3 處 `createWindow`）

### 驗證

| 項目 | 結果 |
|---|---|
| `npm run typecheck` | 0（工作樹與 HEAD 各跑一次） |
| `npm run typecheck:electron` | 0（工作樹與 HEAD 各跑一次） |
| `npx vite build` | 成功 |
| 新測試＋ `second-instance-startup`、`installer-quit-request`、`installer-quit-holder`、Markdown 預覽既有測試（`file-tree-markdown-elk`、`file-tree-switch-reset-t1134`） | 7 檔 115 項全過（HEAD） |
| `npm run test:unit`（全部） | 653 檔通過、2 檔略過；11,700 項通過、44 項略過 |
| 實機（隔離實例 `--runtime=e2e-t1142-1797559897420`，臨時 Playwright spec，跑完已刪、未 commit） | PASS：預覽含 `powershell` / `nginx` / `foo` / `batch` / `text` 五個區塊，powershell 7 個、nginx 3 個、batch 2 個上色 span，`foo` / `text` 0 個 span 且文字原樣；debug 日誌 `Could not find the language` 0 行。對執行中的隔離實例啟動第二實例 `--version`：exit 0、視窗數 1 → 1、執行中 BAT 的日誌恰好一行 `[startup] second-instance: informational flag --version, no window opened`；接著不帶參數的第二實例：exit 0、視窗數變 2（照舊開新視窗） |
| 殘留程序 | 無（Terminal Server 於 teardown 後已結束、runtime userData 已刪；之後查 `e2e-t1142` 程序 0 個） |

### 遭遇問題

- 無。

### 相關通過案例判定

- 工單沒有〈相關通過案例〉段落，不適用。

### Commit

- `c3aaa5dd` fix: Markdown preview skips unknown code languages; --version second instance opens no window (T1142)（`ct/T1142`）
- 未 push、未發版。

### 後續建議

- 無必要後續。若之後日誌又出現別的未註冊語言，它們已不會記成 `[ERROR]`（只顯示純文字）；要上色再比照本單補註冊。

### 互動紀錄

- [10:07] 開工（yolo，無提問）；沒有塔台補充段落。

---
schema_version: 1
schema_kind: workorder
id: T1154
title: "PLAN-078 W3：片段可設為「在新的 API 額度分頁執行」（action api-tab），雙擊開新 API 分頁並送出片段內容"
type: implementation
status: DONE
started_at: "2026-12-20T15:16:53+08:00"
updated_at: "2026-12-20T15:28:23+08:00"
completed_at: "2026-12-20T15:28:23+08:00"
session_ids:
  - "cbeb908a-e36b-453e-b16a-e3752c9a9c8c"
repo: better-agent-terminal
priority: P2
sizing: S
isolation: worktree
created_at: "2026-12-20T15:15:29+08:00"
depends_on: [T1153]
related:
  - "PLAN-078；T1146 回報區〈二、B. 片段指定 API 模式並開新分頁〉；W2 T1153（`src/lib/credit-mode.ts`、`creditMode: 'api'`、拒絕代碼）；U-237：A（D973）；D992 / D993"
affects_files:
  - electron/snippet-db.ts
  - electron/__tests__/*snippet*.test.ts
  - src/components/SnippetPanel.tsx
  - src/components/**
  - src/lib/credit-mode.ts
  - src/lib/__tests__/**
  - src/stores/workspace-store.ts
  - src/types/**
  - src/locales/**
  - src/styles/**
  - docs/agent-guide/api-credit-mode.md
  - _ct-workorders/T1154-snippet-api-tab.md
renew_count: 0
worker_question_timeout: 30
interaction:
  mode_hint: yolo
  interactive: false
  intervention_type: context-dependent
memory_overrides:
  - "🔴 不改 CLAUDE.md（只剩約 170 字元空間；W4 T1155 會一併補 W3 的一行規則）；規則與細節寫進 `docs/agent-guide/api-credit-mode.md`「片段 api-tab（W3 / T1154）」一節，並在回報區給一行建議放進 CLAUDE.md 的必守規則原文（≤ 100 字元）。"
  - "🔴 片段 `api-tab`：一律開**新的** API 額度分頁（沿用 W2 的 `creditMode: 'api'` 建立路徑，經 `createPtyWithReplay`），**絕不**寫進目前分頁；片段內容經 `sendLaunchCommand`（`src/lib/launch-command.ts`，T0951 launch 保留）寫入＋Enter，PTY 建好前使用者的按鍵不插進命令中間。W2 的拒絕（`API_KEY_UNAVAILABLE` / `AUTH_TOKEN_INHERITED` / `API_MODE_LOCAL_ONLY`）照樣適用，被拒時不建分頁、不退回一般分頁、不把內容送到任何分頁。"
  - "🔴 既有片段 action（clipboard / terminal / agent / edit）行為逐字不變；舊版 BAT 讀到 `api-tab` 時照現行「不認得的 action 開編輯視窗」不會誤送（測試釘住現行 fallback）。`snippet:*` channel 仍只在本機（ALWAYS_LOCAL）。"
  - "🔴 片段內容是 `claude` 而沒有 `-p` 時，編輯視窗提示「互動式 claude 不扣附送額度」（只提示，不擋存檔）。遠端視窗：`api-tab` 片段停用並說明（同 W2）。"
  - "🔴 不讀、不用真實 API key；假 key 執行期組字串，整個 repo 金鑰樣式 grep 維持 0。公開 repo（D176）：回報區與 commit 不寫家目錄。不 push、不發版。"
  - "🔴 W4（T1155）同時在改 `src/lib/credit-mode.ts`、型別與語系：新增內容放成獨立一段，不重排既有段落。"
  - "🔴 yolo：問題依 ct-exec § Questions For Tower 問塔台，不問使用者。"
---

# T1154 — 片段 api-tab（PLAN-078 W3）

## 背景

W2（T1153，已在 `main`）做了「終端（API 額度）」分頁。PLAN-078 要讓經常重複的 `claude -p` / 腳本工作能一鍵執行：片段（`electron/snippet-db.ts`，`action` 現有 `clipboard` / `terminal` / `agent` / `edit`，雙擊分派在 `SnippetPanel.tsx` `handleDoubleClick`）加一種 action「在新的 API 額度分頁執行」。

## 任務

1. `SnippetAction` 加 `'api-tab'`（型別、`CreateSnippetInput`、編輯視窗選項與說明）。
2. 雙擊 `api-tab` 片段：在目前工作區開新 API 分頁（W2 路徑）→ 建好後以 `sendLaunchCommand` 送出片段內容＋Enter；忽略 `autoExecute`（一定執行）。被拒時 toast 原因（沿用 W2 文字）。
3. 編輯視窗：`api-tab` + 內容以 `claude` 開頭但沒有 `-p` / `--print` → 顯示一行提示。
4. 測試：新 action 存取往返、雙擊流程（建立 API 分頁＋launch command、不寫目前分頁）、被拒時不建立也不送、舊 action 不變、遠端停用、提示顯示條件。
5. docs：`api-credit-mode.md` 新節；回報區附建議的 CLAUDE.md 一行。
6. commit 到 `ct/T1154`。

## 驗證

- `npm run typecheck` = 0、`npm run typecheck:electron` = 0、`npx vite build` 成功、`npm run test:unit` 全過。
- 實機（隔離實例＋隔離 userData、假 key）：建立 `api-tab` 片段（內容例 `node -e "console.log('KEYCHECK:'+(process.env.ANTHROPIC_API_KEY?'set':'unset'))"`）→ 雙擊 → 新 API 分頁出現並印 `KEYCHECK:set`；目前分頁沒有被寫入；清除 key 後雙擊被拒、沒有新分頁。
- 整個 repo 金鑰樣式 grep = 0；CLAUDE.md 未改。
- 回報區寫 `base_sha` / `validated_sha` / `head_sha`。

---

## 回報區

### 完成狀態

- **狀態**：DONE
- **branch**：`ct/T1154`
- **base_sha**：`216a8d0d5931cfc51f072a8770433904397cb5fd`
- **validated_sha**：`94040b5223ad04115ed70a995a6b0387b2017a97`
- **head_sha**：`94040b5223ad04115ed70a995a6b0387b2017a97`
- validated_sha = head_sha：驗證閘門跑在提交前的工作樹上，提交的就是那份內容（提交前 `git status` 只有本單檔案，之後沒有再改產品檔）。
- **session_id**：cbeb908a-e36b-453e-b16a-e3752c9a9c8c

### 結果摘要

- 片段動作新增 `api-tab`「在新的 API 額度分頁執行」：`SnippetAction`（`electron/snippet-db.ts`、`SnippetPanel.tsx`）、preload 型別 `snippet.create` / `update` 補 `action?`、編輯視窗多一個選項＋一行說明。
- 雙擊 `api-tab`：`SnippetSidebar` 只發同視窗的 window 事件 `bat:snippet-api-tab`（`{ workspaceId, content }`），**不**呼叫 `pty.write` / 貼上 / 送 agent；`workspace.id` 相符的 `WorkspaceView` 收到後切到「終端」分頁並開新 API 分頁。兩個片段面板入口（WorkspaceView 內的片段分頁、App.tsx 的 docked 面板）都走這條，所以 App.tsx（不在 affects_files）不用改。
- 開分頁：W2 的 `handleAddApiCreditTerminal` 步驟原樣移到 `src/components/apiCreditTab.ts` `openApiCreditTab`（為了能測試），多一個選用的 `launch`：有片段時 `createPtyWithReplay` 帶 `holdInputUntilLaunch: true`，成功且 `created` 才 `sendLaunchCommand(新分頁 id, 內容去尾換行＋\r)`（`autoExecute` 不適用，一定執行）；`checkBeforeAdd` 不過或主行程拒絕（3 種代碼）→ 不建分頁 / 移除剛加的分頁、toast（沿用 W2 文字）、不送任何內容。「+」選單呼叫同一函式、不帶 `launch`，行為與 T1153 相同（不加 hold、不送）。
- 編輯視窗：`api-tab` + 內容第一個字是 `claude`（含 `.exe` / `.cmd`）且沒有 `-p` / `--print` / `--print=` → 一行提示「互動式 claude 不扣附送的 API 額度」（`isInteractiveClaudeSnippet`），只提示、不擋存檔。
- 遠端 profile 視窗：`api-tab` 片段淡化、tooltip 與編輯視窗顯示「僅限本機視窗」（`apiCreditTab.disabledRemote`）；雙擊仍交給工作區畫面，由 `checkBeforeAdd` toast 原因、不建分頁。
- 既有動作（含沒有 `action` 的舊片段）的分派與徽章逐字不變；不認得的動作仍開編輯視窗（`snippetDoubleClickAction`），測試以 T1154 前的分派邏輯釘住「舊版 BAT 讀到 `api-tab` → 開編輯視窗、不送出」。`snippet:*` 仍 `ALWAYS_LOCAL`，沒有新增 IPC。
- `src/lib/credit-mode.ts` 只在檔尾加獨立一段「snippet action api-tab (PLAN-078 W3 / T1154)」，既有段落未動（W4 同時改此檔）。
- docs：`docs/agent-guide/api-credit-mode.md` 新節「片段 api-tab（W3 / T1154）」（用途、必守規則、流程、唯一實作、已知限制、驗證），放在「CLAUDE.md 原文」節之前，既有段落未重排。

### 建議放進 CLAUDE.md 的一行（W4 T1155 一併補）

`- W3（T1154）：片段 api-tab 一律開新 API 分頁、經 sendLaunchCommand 送出，🔴 不寫目前分頁，被拒不建不送；見 docs。`（81 字元）

### 變更檔案

- `electron/snippet-db.ts`、`src/types/electron.d.ts`
- `src/lib/credit-mode.ts`（檔尾新增一段）
- `src/components/SnippetPanel.tsx`、`src/components/WorkspaceView.tsx`、`src/components/apiCreditTab.ts`（新）
- `src/locales/en.json` / `zh-TW.json` / `zh-CN.json`（`snippets.runInApiTab` / `runInApiTabHint` / `apiTabInteractiveClaudeHint`）
- `src/styles/env-snippets.css`
- `docs/agent-guide/api-credit-mode.md`
- 測試（新）：`src/components/__tests__/snippet-api-tab.test.tsx`（22 項）、`electron/__tests__/snippet-db-api-tab.test.ts`（3 項）

### 驗證

| 閘門 | 結果 |
|---|---|
| `npm run typecheck` | PASS（exit 0） |
| `npm run typecheck:electron` | PASS（exit 0） |
| `npx vite build` | PASS（exit 0） |
| `npm run test:unit` | PASS：671 files passed / 2 skipped；11909 tests passed / 44 skipped |
| 金鑰樣式 grep `sk-ant-[A-Za-z0-9_-]{20,}` | 0（`git grep` 追蹤檔 0、工作樹含新檔 0） |
| CLAUDE.md | 未改（`git diff --quiet -- CLAUDE.md`） |

新測試涵蓋：`api-tab` 存取往返（建立 / 更新 / 重新載入）；雙擊只發事件、不寫 PTY / 不貼上 / 不送 agent；舊動作與徽章不變；未知動作與舊版 fallback 開編輯視窗；沒有工作區時開編輯視窗；遠端視窗淡化與原因（清單、編輯視窗）；編輯視窗選項、說明、互動式 claude 提示的顯示條件、存檔帶 `action: 'api-tab'`；`openApiCreditTab` 建新 API 分頁＋launch hold＋只送新分頁、三種拒絕都移除分頁不送、`checkBeforeAdd` 不過不呼叫 `pty:create`、「+」選單路徑與 W2 相同、`created: false` 釋放 hold；source guard（WorkspaceView 接事件、`snippet:*` 仍 `ALWAYS_LOCAL`、三語鍵）。

**實機（隔離實例＋隔離 userData，Playwright `launchIsolated`，Terminal Server 模式，Windows；instance env 去掉繼承的 `ANTHROPIC_*`；臨時 spec 跑完即刪、未 commit；假 key 在執行時組字串）**：

1. 種一個工作區＋一個一般終端（目前分頁），經 `apiCredit.set` 存假 key（`status` = configured），以 `snippet.create` 建 `api-tab` 片段，內容 `node -e "console.log('KEYCHECK:'+(process.env.ANTHROPIC_API_KEY?'set':'unset'))"`。
2. 片段面板（預設停靠右側，即 App.tsx 的 docked 路徑）顯示該片段，動作徽章是「API」。
3. 真的滑鼠雙擊 → 新分頁 `title="New Terminal · API"`、`creditMode=api`，輸出 `KEYCHECK:set`；目前分頁輸出增加 0 字元、它的 buffer 沒有 `KEYCHECK`（截圖確認縮圖與標題列有 API 徽章）。
4. `apiCredit.clear()` 後再雙擊 → 存檔分頁數 2 → 2、沒有新分頁，toast「未設定 API 額度 key：請到 Settings → 進階設定」（截圖確認），目前分頁仍沒有 `KEYCHECK`。
5. 掃描隔離 userData（可讀 42 檔，以位元組讀）：假 key 任何 8 碼片段 0 筆命中。結束後 Terminal Server 已停、隔離 userData 已刪。

### 相關通過案例判定

本單沒有〈相關通過案例〉節（BAT 無客戶驗收案例表），不適用。

### 偏離 / 已知限制

- W2 的「開 API 分頁」步驟從 `WorkspaceView.tsx` 移到 `src/components/apiCreditTab.ts`（為了讓雙擊流程可測試）；步驟、日誌格式、拒絕處理不變，「+」選單不帶 `launch` 時傳給 `pty:create` 的參數與 T1153 相同（測試釘住沒有 `holdInputUntilLaunch`）。日誌多一個只在片段路徑出現的 ` snippet=api-tab`，不記內容。docs W2 節的唯一實作表未改，W3 節寫明移動。
- 遠端視窗的「停用」做法：清單淡化＋原因，雙擊仍交給工作區畫面由 W2 的 `checkBeforeAdd` toast 原因（不建、不送）；沒有做成「完全不能雙擊」，好讓使用者看得到原因。
- 互動式 claude 提示只看第一個字與 `-p` / `--print`；`npx claude`、別名或腳本啟動的 claude 不提示（docs 已知限制）。
- 舊版 BAT 的編輯視窗下拉選單沒有 `api-tab`（畫面顯示第一項），但不改動作就存檔會保留 `api-tab`（docs 已知限制）。

### 要使用者用真 key 實機確認的步驟（建議轉 A-n）

1. Settings → 進階「API 額度 key」存真 key。
2. 片段面板「＋」建一個片段，雙擊動作選「在新的 API 額度分頁執行」，內容 `claude -p --output-format json "OK"`，存檔（內容改成 `claude` 時應出現「互動式 claude 不扣附送的 API 額度」提示，改回 `-p` 後消失）。
3. 雙擊該片段：應開新分頁「New Terminal · API」（有 API 徽章），輸出 JSON 的 `apiKeySource` 是 `ANTHROPIC_API_KEY`；原本聚焦的分頁沒有被打字。
4. 到 Claude Console 確認用量有一筆（扣 API 額度）。

### 遭遇問題

- 臨時實機 spec 第一版在畫面載入後才建立片段，片段面板（只在變成可見時讀清單）沒看到它；改成建立後再 reload 即通過，產品程式未因此改動。
- 第一次 `npm run typecheck` 失敗在新測試檔（拒絕代碼寫成字串字面值，型別是 `PtyCreateFailureCode`）；改用常數後 0。

### 互動紀錄

- [15:16] 開工（CT_MODE=yolo、CT_INTERACTIVE=0）；沒有需要問塔台的問題。

### 落點檢查

- **結果**：PASS
- C-0：工單 `repo` = `better-agent-terminal`，`basename "$CT_HOME"` = `better-agent-terminal` → PASS（`REPO_ROOT` = worktree `.../.bat-worktrees/better-agent-terminal/T1154`）。
- C-1：工單在 `$CT_HOME/_ct-workorders/` 下 → PASS。
- C-3：`electron/snippet-db.ts`、`src/components/SnippetPanel.tsx`、`src/lib/credit-mode.ts`、`src/stores/workspace-store.ts`、`docs/agent-guide/api-credit-mode.md` 皆存在 → PASS。
- C-2：工單無 `branch` 欄位；目前分支 `ct/T1154`（= `CT_WORKTREE_BRANCH`）。
- 證據：`CT_HOME` 已設定、`CT_WORKTREE_BRANCH` = `ct/T1154`、`BAT_WORKSPACE_ID` = `cc0afc4a-57e9-4f41-b2ed-a2d8bac9e36b`、`BAT_REMOTE_TOKEN` 已設定。
- 相依：worktree 沒有 `node_modules`，依專案慣例 `npm ci`（exit 0；npm 12 結尾列出 `electron-winstaller` 的 install script 屬預期）。

### Commit

- 產品：`94040b52` feat: snippet action api-tab runs in a new API credit tab (T1154, PLAN-078 W3)（`ct/T1154`，未 push）
- 工單：開工 commit 與本回報 commit 在主 checkout（只含本工單檔）。

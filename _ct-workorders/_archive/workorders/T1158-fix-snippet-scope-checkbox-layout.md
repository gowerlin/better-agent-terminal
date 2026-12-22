---
schema_version: 1
schema_kind: workorder
id: T1158
title: "修正 BUG-283：片段編輯視窗「限定此工作區」勾選框與文字分離；順帶檢查其他對話框的勾選框＋文字列"
type: implementation
status: DONE
repo: better-agent-terminal
priority: P3
sizing: S
isolation: worktree
created_at: "2026-12-20T16:34:24+08:00"
started_at: "2026-12-20T16:34:43+08:00"
updated_at: "2026-12-20T16:44:16+08:00"
completed_at: "2026-12-20T16:44:16+08:00"
session_ids:
  - "5805fea1-621a-4493-8b76-e4499a32a383"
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

### 完成狀態

- **狀態**：DONE
- **session_id**：5805fea1-621a-4493-8b76-e4499a32a383
- **落點檢查**：PASS。C-0：`repo` = `better-agent-terminal`，`basename "$CT_HOME"` = `better-agent-terminal`；C-1：工單在 `$CT_HOME/_ct-workorders/` 下；C-3：`src/styles/env-snippets.css`、`src/components/SnippetPanel.tsx` 都存在。`CT_HOME` 已設、`CT_WORKTREE_BRANCH` = `ct/T1158`、`BAT_WORKSPACE_ID` = `cc0afc4a-57e9-4f41-b2ed-a2d8bac9e36b`（只記錄）。`CT_MODE` = `yolo`、`CT_INTERACTIVE` = `0`。

### SHA

- `branch`：`ct/T1158`
- `base_sha`：`c2b22d89209e52e940657651aacab3256f28baf9`
- `validated_sha`：`ff633b7638a23986b533e9e0611d4681fb8fba3c`
- `head_sha`：`ff633b7638a23986b533e9e0611d4681fb8fba3c`（與 `validated_sha` 相同）

### 原因

`src/styles/env-snippets.css` 有兩組規則同時命中這個勾選框，權重相同（0,2,1），後寫的勝出：

- 第 365 行 `.form-group-inline input[type="checkbox"] { width: auto; }`
- 第 503 行 `.snippet-edit-body .form-group input { width: 100%; padding: 10px 12px; … }`（給標題輸入框用的文字欄位樣式）

第 503 行在後面，所以勾選框拿到 `width: 100%` 和文字欄位的 padding。這一列是 flex 橫排，勾選框把整列撐滿（實測寬 478px），勾選框本身畫在這個寬盒子的中間，文字被擠到最右邊、只剩一點寬度而折成 2 行。`label` 另外也拿到 `.snippet-edit-body .form-group label { display: block; margin-bottom: 6px }`（0,2,1，比 `.form-group-inline label` 的 0,1,1 高）。全專案只有片段編輯視窗用 `.form-group` / `.form-group-inline`（`grep` 確認），其他對話框沒有這兩個 class。

### 修正

`src/styles/env-snippets.css`：在文字欄位規則（含 `:focus`）之後加一段獨立的區塊，只針對這一列，權重 0,4,1，比文字欄位規則（0,2,1；`:focus` 0,3,1）高：

- `.snippet-edit-body .form-group.form-group-inline input[type="checkbox"]`：`flex: none; width: auto; margin: 0; padding: 0`
- `.snippet-edit-body .form-group.form-group-inline label`：`display: inline; margin: 0; white-space: nowrap; cursor: pointer`

沒有改 `.snippet-edit-body .form-group input` / `label` 等通用規則，也沒有改 `SnippetPanel.tsx`（行為：`scopeToWorkspace` 存檔、片段動作、api-tab 提示都不變）。`margin: 0` 讓勾選框和上面的欄位左緣對齊（原本有瀏覽器預設的左右 margin）；文字字級與顏色沿用原本 label 的樣式（12px、`--text-secondary`）。

### 測試

新增 `src/components/__tests__/snippet-scope-checkbox-layout.test.tsx`（6 個測試）。jsdom 不排版，版面本身靠截圖驗證；測試守的是：

- 結構：開「新增片段」視窗後，這一列依序是勾選框（`#scope-workspace`）和 `label[for=scope-workspace]`；點文字會切換勾選；沒有工作區時沒有這一列（不變）。
- CSS 守門：兩條新規則存在、值正確、權重高於文字欄位規則（含 `:focus`）；文字欄位規則本身（`width: 100%`、`padding: 10px 12px`、label `display: block`）沒有被改。

### 驗證

| 項目 | 結果 |
|---|---|
| `npm run typecheck` | 0 |
| `npx vite build` | 成功 |
| `npm run test:unit` | 674 個檔通過、2 個略過；11,933 個測試通過、44 個略過 |
| 新測試與既有 `snippet-api-tab.test.tsx` | 28 / 28 通過 |

依賴：worktree 沒有 `node_modules`，先跑 `npm ci`（CLAUDE.md / `docs/agent-guide/npm12-install-scripts.md` 的方式；結尾列出 `electron-winstaller` 的 install script 被擋，屬預期）。

**實機（隔離實例）**：以 `e2e/fixtures/electron-isolation.ts` 的 `launchIsolated` 跑原始碼 build（`--runtime=e2e-t1158-<時間>`，自己的 userData 與 remote port，繼承的 `BAT_*` / `CT_*` 已去掉），沒碰使用者正在用的 BAT。暫時的 spec 只在本機跑、跑完已刪，沒有 commit。「修前」是在同一個實例的頁面裡把兩條新規則從 stylesheet 刪掉後截圖（等於修正前的 CSS），之後重新載入回到修後的 CSS。實例關閉時 Terminal Server 已結束、runtime userData 已刪除。

| 截圖（`%TEMP%\bat-t1158-shots\`） | 內容 | 量測 |
|---|---|---|
| `1-before-zh-TW.png` | 修前（中文） | 勾選框寬 478px、文字 2 行，重現使用者截圖 |
| `2-after-zh-TW.png` | 修後（中文） | 勾選框寬 13px、文字 1 行、間距 8px、與上方欄位左對齊 |
| `2b-after-zh-TW-checked.png` | 修後，點文字後 | 點 `label` 文字 → 勾選框由未勾變已勾 |
| `3-after-en.png` | 修後（英文） | 「Scope to this workspace」1 行、勾選框寬 13px |
| `4-workspace-settings-zh-TW.png` | 同類檢查：工作區設定 | 見下 |
| `5-settings-0.png` ～ `5-settings-3.png` | 同類檢查：Settings 四個分頁 | 見下 |

### 同類檢查

在同一個隔離實例逐一量測每個看得到的勾選框（寬度、文字行數、與文字的距離）：

- **工作區設定**（`WorkspaceEnvDialog.tsx`）：9 個勾選框（8 個「覆寫」與 T1155 的「「+」→「終端」預設開 API 額度分頁」），寬都是 13px、文字 1 行、和文字同一行。沒有 BUG-283 的問題（這個對話框不用 `.form-group`，也沒有通用的 input 寬度規則）。
- **Settings**（`SettingsPanel.tsx`）：一般 18 個、外觀 18 個、語音 1 個、進階 7 個，全部寬 ≤ 24px、文字 ≤ 2 行、距離正常。`settings.css` 的寬度規則只針對 `input[type="text"]`，勾選框有自己的 `.checkbox-group` 規則，沒有同樣的原因。

所以本單沒有其他要一起修的地方。以下是截圖時順便看到、原因不同、不在本單範圍的觀察，交塔台判斷要不要開單：

1. 工作區設定的「預設 Agent」下拉選單與 8 個啟動參數輸入框是瀏覽器原生外觀（白底下拉、淺灰輸入框），和 Settings / 片段視窗的深色欄位不一致（`env-snippets.css` 的 `.workspace-settings-section select` 只設了寬度和字級）。
2. 工作區設定 API 額度那一列，勾選框與文字之間只有瀏覽器預設的約 3px 間距（覆寫那幾列是 `gap: 4px`），看起來比其他列擠一點。不影響使用。

### 相關通過案例判定

本單沒有〈相關通過案例〉段。改動只在片段編輯視窗這一列的 CSS，行為不變。

### 檔案

- `src/styles/env-snippets.css`（新增一段，不改既有規則）
- `src/components/__tests__/snippet-scope-checkbox-layout.test.tsx`（新增）

### Commit

- 產品：`ff633b76` `fix(snippets): keep the scope checkbox next to its label (BUG-283, T1158)`（在 `ct/T1158`）
- 工單：開工 `f800cbaf`（main）；收尾 commit 在 main（本回報）
- 沒有 push、沒有發版。

### 遭遇問題

- 暫時截圖 spec 第一次跑時片段面板沒展開、第二次在重新載入後被 Recovery 提示擋住（預期行為：重新載入時 Terminal Server 還有 PTY）；改成先展開右側欄的片段分頁、遇到提示按「保留」後就正常。第三次的資料全部拿到，最後一步刪暫存工作區資料夾時被佔用而失敗，實例關閉後已手動刪除。
- 沒有使用子代理或 Workflow，沒有向塔台提問。

### 互動紀錄

（無）

### 後續建議

- 上面「同類檢查」的兩點觀察（工作區設定的原生外觀欄位、API 額度列的間距），塔台判斷是否開單。
- BUG-283 狀態可改 `FIXED`，待使用者在下一個預覽版確認後 `CLOSED`。

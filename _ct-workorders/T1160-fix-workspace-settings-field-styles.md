---
schema_version: 1
schema_kind: workorder
id: T1160
title: "修正 BUG-284：工作區設定的下拉 / 啟動參數輸入框改用與其他對話框一致的深色欄位樣式；API 額度預設勾選列間距對齊其他列"
type: implementation
status: DONE
repo: better-agent-terminal
priority: P3
sizing: S
isolation: worktree
created_at: "2026-12-20T16:45:57+08:00"
started_at: "2026-12-20T16:46:50+08:00"
updated_at: "2026-12-20T16:56:27+08:00"
completed_at: "2026-12-20T16:56:27+08:00"
session_ids:
  - "9515ad72-e9b0-4ec3-b9ca-5d1c4301b960"
depends_on: []
related:
  - "BUG-284；T1158 回報〈同類檢查〉觀察 1、2；U-249：A（D1009）"
affects_files:
  - src/styles/env-snippets.css
  - src/styles/**
  - src/components/WorkspaceEnvDialog.tsx
  - src/components/__tests__/**
  - _ct-workorders/T1160-fix-workspace-settings-field-styles.md
renew_count: 0
worker_question_timeout: 30
interaction:
  mode_hint: yolo
  interactive: false
  intervention_type: context-dependent
memory_overrides:
  - "🔴 只改外觀：下拉選單與輸入框沿用專案既有的深色欄位樣式（參考 Settings / 片段視窗的變數與規則，例 `--bg-*` / `--border-*` / `--text-*`，不自創顏色），focus 與 disabled（detached 視窗唯讀）狀態也要一致；API 額度勾選列的間距對齊覆寫列。不改任何行為（`setWorkspaceDefaultAgent` / `setWorkspaceAgentCustomArg` / `setWorkspaceDefaultCreditMode` 與 detached 唯讀邏輯不變）。"
  - "🔴 範圍限定在工作區設定對話框（以 `.workspace-settings-section` 或對話框專屬 class 限定），不改全域 `select` / `input` 規則；新增樣式放成獨立一段。BUG-283 剛修的片段編輯視窗規則不得動到（`snippet-scope-checkbox-layout.test.tsx` 必須照舊通過）。"
  - "🔴 W5（T1157）、T1159 同時進行：只動上列檔案；`WorkspaceEnvDialog.tsx` 若只需加 class 才改，否則只改 CSS。"
  - "🔴 實機不碰使用者正在用的 BAT：隔離實例＋隔離 userData 截修前 / 修後（中文、英文）與 detached 唯讀狀態。公開 repo（D176）：回報區與 commit 不寫家目錄。不 push、不發版。"
  - "🔴 yolo：問題依 ct-exec § Questions For Tower 問塔台，不問使用者。"
---

# T1160 — 修正 BUG-284 工作區設定欄位外觀

## 背景

T1158 修 BUG-283 時順帶發現：工作區設定（`WorkspaceEnvDialog.tsx`）的「預設 Agent」下拉與 8 個啟動參數輸入框是瀏覽器原生白底外觀；T1155 的 API 額度預設勾選列間距約 3px，其他覆寫列 `gap: 4px`。樣式在 `src/styles/env-snippets.css`（`.workspace-settings-section select` 約第 662 行只設寬度與字級）。

## 任務

1. 下拉與輸入框改為與其他對話框一致的深色欄位（含 focus / disabled）。
2. API 額度勾選列間距對齊其他列。
3. 測試：元件測試確認對應 class 存在；CSS 守門（新規則限定在工作區設定、沒有改全域 `select` / `input`）；BUG-283 的守門測試照舊通過。
4. commit 到 `ct/T1160`。

## 驗證

- `npm run typecheck` = 0、`npx vite build` 成功、`npm run test:unit` 全過。
- 實機（隔離實例）：工作區設定修前 / 修後截圖（中文、英文）、detached 視窗唯讀狀態截圖；量測下拉 / 輸入框背景色與 Settings 欄位相同、API 額度列間距與覆寫列相同。
- 回報區寫 `base_sha` / `validated_sha` / `head_sha` 與截圖路徑（暫存）。

---

## 回報區

### 完成狀態

- **狀態**：DONE
- **session_id**：9515ad72-e9b0-4ec3-b9ca-5d1c4301b960
- **落點檢查**：PASS。C-0：`repo` = `better-agent-terminal`，`basename "$CT_HOME"` = `better-agent-terminal`；C-1：工單在 `$CT_HOME/_ct-workorders/` 下；C-3：`src/styles/env-snippets.css`、`src/components/WorkspaceEnvDialog.tsx` 都存在。`CT_HOME` 已設、`CT_WORKTREE_BRANCH` = `ct/T1160`、`BAT_WORKSPACE_ID` = `cc0afc4a-57e9-4f41-b2ed-a2d8bac9e36b`（只記錄）。`CT_MODE` = `yolo`、`CT_INTERACTIVE` = `0`。

### SHA

- `branch`：`ct/T1160`
- `base_sha`：`71d5341dd9bfa8c3bff405665b3745ee826b1ddf`
- `validated_sha`：`41ff5be07cb814b77e41399e6a959ce2eae884de`
- `head_sha`：`41ff5be07cb814b77e41399e6a959ce2eae884de`（與 `validated_sha` 相同）

### 修改內容

只改 CSS，`WorkspaceEnvDialog.tsx` 不用改（既有的 class 已足夠）。`src/styles/env-snippets.css` 在工作區設定規則後面新增獨立一段，全部以 `.workspace-settings-dialog` 開頭限定：

- 下拉（`.workspace-settings-section select`）與啟動參數輸入框（`.workspace-args-input`）：`background: var(--bg-tertiary)`、`border: 1px solid var(--border-color)`、`border-radius: 4px`、`color: var(--text-primary)`，與 Settings 的 `.settings-group select` / `input[type="text"]` 同一組值；`padding: 6px 10px`（字級沿用既有 12px，8 列維持精簡）。
- 「跟隨全域」的輸入框（`.inherited`）保留 T0529 的淡色文字（`var(--text-secondary)`、透明度 0.7 不變）。
- `:focus`：`outline: none`、框線改 `var(--accent-color)`（同 Settings）。
- `:disabled`（detached 視窗唯讀）：`opacity: 0.5`、`cursor: not-allowed`。Settings 本身沒有 disabled 樣式，這裡沿用專案常見的半透明寫法。
- API 額度勾選列（`.workspace-credit-default`）：`display: flex; align-items: center; gap: 4px`，與覆寫列 `.workspace-args-override` 相同。

沒有改全域 `select` / `input` 規則；BUG-283 的片段編輯視窗規則沒動（`snippet-scope-checkbox-layout.test.tsx` 照舊通過）。行為（`setWorkspaceDefaultAgent` / `setWorkspaceAgentCustomArg` / `setWorkspaceDefaultCreditMode`、detached 唯讀邏輯）沒有改。

### 測試

新增 `src/components/__tests__/workspace-settings-field-styles.test.tsx`（7 個測試）：

- 結構：一般與唯讀兩種狀態下，下拉、啟動參數輸入框、API 額度列都帶新規則要的 class，唯讀時 `disabled`；API 額度列第一個子元素是勾選框。
- CSS 守門：兩種欄位的 `background` / `border` / `border-radius` / `color` 與 settings.css `.settings-group select` 逐字相同；focus 與 Settings 相同；disabled 有 `opacity < 1` 與 `not-allowed`；`.inherited` 規則在欄位規則之後且是 `--text-secondary`；API 額度列的 `align-items` / `gap` 與 `.workspace-args-override` 相同；8 條 BUG-284 規則都以 `.workspace-settings-dialog ` 開頭；env-snippets.css 與 settings.css 沒有以裸 `select` / `input` 開頭的規則。

### 驗證

| 項目 | 結果 |
|---|---|
| `npm run typecheck` | 0 |
| `npx vite build` | 成功 |
| `npm run test:unit` | 675 個檔通過、2 個略過；11,940 個測試通過、44 個略過 |
| 新測試＋ `snippet-scope-checkbox-layout.test.tsx` ＋ `workspace-settings-dialog.test.tsx` | 21 / 21 通過 |

依賴：worktree 沒有 `node_modules`，先跑 `npm ci`（結尾列出 `electron-winstaller` 的 install script 被擋，屬預期）。

`npm run test:unit` 在 `validated_sha` 第一次跑時有 1 個無關測試逾時（`electron/remote/__tests__/headless-helper-capability.test.ts` 〈a PTY that exits on its own revokes its capability too〉，5 s）；單獨重跑 30 / 30 通過，再跑一次全部單元測試全過（上表數字）。前一個 commit `7d12a70b` 的全部單元測試也全過。判定為負載下的偶發逾時，與本單無關。

**實機（隔離實例）**：以 `e2e/fixtures/electron-isolation.ts` 的 `launchIsolated` 跑原始碼 build（`--runtime=e2e-t1160-<時間>`，自己的 userData 與 remote port，繼承的 `BAT_*` / `CT_*` 已去掉），沒碰使用者正在用的 BAT。暫時的 spec 只在本機跑、跑完已刪，沒有 commit。「修前」是在同一個實例的頁面裡把 BUG-284 的規則從 stylesheet 刪掉後截圖（等於修正前的 CSS），之後重新載入回到修後。工作區預先設了 Codex CLI 的覆寫（`--model demo`），覆寫與跟隨全域兩種輸入框都看得到。實例關閉時 Terminal Server 已結束、runtime userData 已刪除。截圖拍的 CSS 與 `validated_sha` 相同（之後的 commit 只拿掉測試檔一個沒用到的 import）。

截圖（`%TEMP%\bat-t1160-shots\`，量測原始資料 `measure.json`）：

| 截圖 | 內容 |
|---|---|
| `1-before-zh-TW.png` / `1-before-en.png` | 修前：白底下拉、淺灰輸入框 |
| `2-after-zh-TW.png` / `2-after-en.png` | 修後：深色欄位 |
| `2b-after-zh-TW-select-focus.png` / `2b-after-en-select-focus.png` | 修後，下拉取得焦點（框線變 accent 色） |
| `3-before-detached-en.png` / `3-after-detached-en.png` | detached 視窗唯讀：修前 / 修後 |

量測（`getComputedStyle`；「Settings 欄位」是在同一頁放一個 `.settings-group` 的 select / input 量出來的值）：

| 項目 | 修前 | 修後 | Settings 欄位 |
|---|---|---|---|
| 下拉背景 / 框線 / 文字 | `rgb(255,255,255)` / `rgb(118,118,118)` / `rgb(0,0,0)` | `rgb(45,45,45)` / `rgb(64,64,64)` / `rgb(204,204,204)` | `rgb(45,45,45)` / `rgb(64,64,64)` / `rgb(204,204,204)` |
| 輸入框背景 / 框線 | `rgb(255,255,255)` / `rgb(118,118,118)` | `rgb(45,45,45)` / `rgb(64,64,64)` | `rgb(45,45,45)` / `rgb(64,64,64)` |
| 跟隨全域輸入框文字 / 透明度 | `rgb(136,136,136)` / 0.7 | `rgb(136,136,136)` / 0.7（不變） | — |
| detached 唯讀：下拉、輸入框 | 瀏覽器原生 disabled（半透明白底） | 深色欄位、`opacity 0.5`、`cursor: not-allowed` | — |
| 勾選框到文字的距離：API 額度列 / 覆寫列 | 0px / 4px | 4px / 4px | — |

中文與英文兩種介面的修前 / 修後量測值相同。

### 相關通過案例判定

本單沒有〈相關通過案例〉段。改動只在工作區設定對話框的 CSS，行為不變。

### 檔案

- `src/styles/env-snippets.css`（新增一段，不改既有規則）
- `src/components/__tests__/workspace-settings-field-styles.test.tsx`（新增）

### Commit

- 產品（`ct/T1160`）：`7d12a70b` `fix(workspace-settings): dark field look for the agent select and launch-args inputs (BUG-284, T1160)`、`41ff5be0` `test: drop unused import in BUG-284 field style test (T1160)`
- 工單：開工 `9ae1e27f`（main）；收尾 commit 在 main（本回報）
- 沒有 push、沒有發版。

### 遭遇問題

- 第一次跑 `npm run typecheck` 失敗（新測試檔有一個沒用到的 `Workspace` import，TS6133），另開 commit 拿掉後重跑全部關卡。
- 暫時截圖 spec 第一次在主視窗找不到工作區設定按鈕（那顆按鈕只在 detached 視窗），改用工作區清單右鍵選單「工作區設定」後正常。
- 沒有使用子代理或 Workflow，沒有向塔台提問。

### 互動紀錄

（無）

### 後續建議

- BUG-284 狀態可改 `FIXED`，待使用者在下一個預覽版確認後 `CLOSED`。

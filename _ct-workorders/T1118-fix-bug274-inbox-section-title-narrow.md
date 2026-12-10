---
schema_version: 1
schema_kind: workorder
id: T1118
title: "BUG-274 修正：待辦分頁窄側欄（約 280px）時區塊標題維持一行，右側按鈕不再把標題擠成直排"
type: bugfix
status: DONE
repo: better-agent-terminal
priority: P3
sizing: S
isolation: worktree
created_at: "2026-12-11T01:25:18+08:00"
started_at: "2026-12-11T01:27:05+08:00"
updated_at: "2026-12-11T01:35:05+08:00"
completed_at: "2026-12-11T01:34:42+08:00"
session_ids:
  - "b1296794-7291-4e52-ba70-5497c92934ba"
depends_on: []
related:
  - "BUG-274（T1116 觀察 1）；U-202：A（D878）"
  - "相關元件：`src/components/inbox/InboxSection.tsx`（`.inbox-section-head` / `.inbox-section-title`）、`src/components/inbox/InboxDeliverablesSection.tsx`、`src/components/inbox/TowerCardsSection.tsx` 與其樣式檔"
  - "驗收 spec：`e2e/t1116-acceptance-pre2-b.spec.ts`（A4 / D 版面量測與 280px 截圖）、`e2e/t1105-acceptance-pre1-b.spec.ts`（右側欄 220 / 280 / 500px）"
affects_files:
  - src/components/inbox/
  - src/styles/
  - src/components/__tests__/
  - e2e/t1116-acceptance-pre2-b.spec.ts
  - _ct-workorders/T1118-fix-bug274-inbox-section-title-narrow.md
  - _ct-workorders/BUG-274-inbox-section-title-wraps-vertically-at-280px.md
renew_count: 0
worker_question_timeout: 30
interaction:
  mode_hint: yolo
  interactive: false
  intervention_type: context-dependent
memory_overrides:
  - "🔴 只改版面（CSS 與必要的 class / 結構）；區塊順序、按鈕功能、文字、`data-*` 屬性、折疊狀態不變。500px 與工作區分頁寬度的外觀不變。"
  - "🔴 不回歸：T1105 / T1116 的版面斷言（`scrollWidth <= clientWidth`、元件在側欄內）仍成立；T1105 記的右側欄 220px 分頁列 `»` 凸出 3px（D846）若同一處樣式順手可修就修，否則不動並在回報區說明。"
  - "🔴 驗證：`npm run typecheck` = 0、相關元件測試、`npx vite build` 成功；以 source build 跑 `e2e/t1116-acceptance-pre2-b.spec.ts`，可在 spec 相加一個斷言（280px 時標題高度不超過一行，或寬度 ≥ 一個合理值）。截圖不 commit，存 `%TEMP%/bat-t1118-shots/`。"
  - "🔴 不 push、不觸發 workflow。yolo：問題依 ct-exec § Questions For Tower 問塔台。T1119 / T1120 可能同時在其他 worktree 跑：e2e 失敗先單獨重跑一次再判。"
---

# T1118 — BUG-274：待辦分頁窄側欄時區塊標題直排

## 背景

T1116（`v0.8.3-pre.2` 安裝版自動驗收）看到：右側欄 280px 時「💬 塔台訊息 3 未讀」「📦 產出文件 2 未閱」的標題被右側按鈕（「僅含檔案」、「僅未閱」等）擠得很窄，中文逐字換行排成直的。量不到溢出，所以驗收沒有判失敗。截圖：`%TEMP%\bat-t1116-shots\a4-cards-files-only-right-280.png`、`d-inbox-deliverables-right-280.png`。

## 任務

1. 找出區塊標題列的版面規則（flex 收縮），改成：標題保持一行（必要時 `…` 截斷並有 `title` 全文），右側按鈕在空間不足時換到下一行或縮小，不擠壓標題到一字寬。所有用同一標題列結構的區塊一起適用。
2. 在 `e2e/t1116-acceptance-pre2-b.spec.ts` 相加斷言（不改既有斷言），280px 時這兩個區塊標題不再直排；以 source build 跑過並截圖 280 / 500px。
3. 更新 BUG-274 處置欄（FIXED、commit）；commit 到 `ct/T1118`。

## 驗收

- 280px 截圖標題一行、按鈕可見可按；500px 與工作區分頁外觀與修改前一致（附前後截圖路徑）。
- `npm run typecheck` = 0、相關單元 / 元件測試通過、`npx vite build` 成功、t1116 spec（source build）通過。
- 回報區列〈相關通過案例〉：T1105 / T1116 的版面案例逐一判定仍成立。

---

## 回報區

### 完成狀態

- **狀態**：FIXED（產品修正已 commit 在 `ct/T1118`，等塔台合併；BUG-274 改 FIXED）
- **session_id**：b1296794-7291-4e52-ba70-5497c92934ba

### 落點檢查

- **結果**：PASS
- C-0：工單 `repo` = `better-agent-terminal`，`basename "$CT_HOME"` = `better-agent-terminal` → PASS
- C-1：工單在 `$CT_HOME/_ct-workorders/` 之下 → PASS
- C-3：`src/components/inbox/`、`src/styles/`、`src/components/__tests__/`、`e2e/t1116-acceptance-pre2-b.spec.ts` 都存在 → PASS
- C-2：工單沒有 `branch` 欄位，不適用
- `CT_HOME` = `D:\ForgejoGit\@Gower_Labs\BMad-Guide\better-agent-terminal\better-agent-terminal`，`CT_WORKTREE_BRANCH` = `ct/T1118`，`BAT_WORKSPACE_ID` = `cc0afc4a-57e9-4f41-b2ed-a2d8bac9e36b`（只記錄）
- `CT_MODE` = `yolo`、`CT_INTERACTIVE` = `0`

### 原因

`.inbox-section-head`（`src/styles/inbox.css`）把摺疊按鈕（標題）設成 `flex: 1; min-width: 0`（basis 0、可縮到 0），右側 `.inbox-section-actions` 則 `flex-shrink: 0`。280px 時按鈕群組先拿走需要的寬度，標題只剩二十幾 px，中文逐字換行成直排。元素本身沒有超出，所以 `scrollWidth <= clientWidth` 量不到。

### 修改內容

- `src/styles/inbox.css`（只改區塊標題列；所有用 `.inbox-section-head` 的區塊一起適用：`InboxSection`（💬 塔台訊息與其他有內容的區塊）、`InboxDeliverablesSection`（📦 產出文件））：
  - `.inbox-section-head` 加 `flex-wrap: wrap`。
  - 標題按鈕改 `flex: 1 1 auto; width: auto; min-width: 0; white-space: nowrap`：寬度依內容、維持一行；放不下時按鈕群組換到下一行。`width: auto` 是必要的：`.inbox-section-title` 原本的 `width: 100%` 會被 `flex-basis: auto` 採用，500px 也會把按鈕擠到下一行（第一次修改時的截圖看到，已改正）。
  - 標題文字（第一個 `span`）`overflow: hidden; text-overflow: ellipsis`：只有整行都放不下時才 `…` 截斷。
  - `.inbox-section-actions` 改 `flex: 0 1 auto; flex-wrap: wrap; justify-content: flex-end; margin-left: auto; max-width: 100%; min-width: 0`，每個按鈕 `white-space: nowrap`（整顆換行，不逐字換行）。換到下一行時靠右，寬的時候在標題同一行右側（與修改前相同）。
- `src/components/inbox/InboxSection.tsx`、`src/components/inbox/InboxDeliverablesSection.tsx`：摺疊按鈕加 `title`（標題＋數字文字，例「💬 塔台訊息 3 未讀」），截斷時看得到全文。區塊順序、按鈕功能、文字、`data-*` 屬性、折疊狀態都沒改。
- `e2e/t1116-acceptance-pre2-b.spec.ts`（只相加，既有斷言不改）：新增 `SECTION_TITLE` 量測（標題 `span` 高度 < 2 × 字級 = 一行、文字完整顯示、按鈕都在區塊內、按鈕是否在標題同一行），A4（💬，280 / 500px）與 D（📦，280 / 500px 與工作區分頁）各加斷言；500px 與工作區分頁另斷言按鈕在標題同一行（外觀不變的守門），量測值寫進 `results.json` 的 `layouts`。

### 驗證

| 項目 | 結果 |
|---|---|
| `npm ci`（worktree） | exit 0 |
| `npm run typecheck` | exit 0（0 個錯誤） |
| `npx vite build` | exit 0 |
| `npx vitest run src/components/__tests__/inbox src/components/__tests__/deliverables src/components/__tests__/tower` | 24 檔、318 個測試全過 |
| `e2e/t1116-acceptance-pre2-b.spec.ts`（source build，未設 `BAT_E2E_EXECUTABLE`） | `1 passed`（含新斷言） |
| `e2e/t1105-acceptance-pre1-b.spec.ts`（source build） | `2 passed` |

新斷言的量測（修改後）：

| 位置 | 標題高 / 字級 | 一行 | 完整 | 按鈕在區塊內 | 按鈕在同一行 |
|---|---|---|---|---|---|
| 💬 280px | 17 / 12 | ✓ | ✓ | ✓（3 顆） | 否（換到下一行，預期） |
| 💬 500px | 17 / 12 | ✓ | ✓ | ✓ | ✓ |
| 📦 280px | 17 / 12 | ✓ | ✓ | ✓（3 顆） | 否（換到下一行，預期） |
| 📦 500px | 17 / 12 | ✓ | ✓ | ✓ | ✓ |
| 📦 工作區分頁（859px） | 17 / 12 | ✓ | ✓ | ✓ | ✓ |

截圖（未 commit）：

- 修改前：`%TEMP%\bat-t1118-shots\before\`（`a4-cards-files-only-right-280.png`、`d-inbox-deliverables-right-280.png` 可見直排）
- 修改後：`%TEMP%\bat-t1118-shots\after\`（同名檔：標題一行，按鈕在下一行靠右、可見可按；另含 `results.json`）
- 外觀不變的比對：`d-inbox-deliverables-right-500`、`d-inbox-deliverables-main`、`d-inbox-deliverables-default`、`d-ct-deliverables-right-280` / `-500` / `-main` 前後 SHA-256 相同（位元相同）；`d-inbox-deliverables-right-280` 不同（就是修正處）。💬 的 `a4-*` 截圖含時間戳無法逐位元比，目視 500px 前後版面相同（標題、數字、▾、三顆按鈕同一行）。

### 相關通過案例判定

| 案例 | 判定 |
|---|---|
| T1105 ① 已送出卡片 280 / 500px 不溢出、工作區分頁（main-859）不溢出 | 仍成立：t1105 spec `2 passed`，`overflow: []`、面板在 host 內 |
| T1105 ① 深色對比（膠囊 4.78 等） | 仍成立：同一次執行 `lowContrast: []`，數值與 D846 記錄相同 |
| T1105 ② snippet 停靠左右側欄寬窄四種寬度 | 仍成立：同一 spec 第 2 個測試通過（本單未碰 snippet 樣式） |
| T1116 A4 💬 280 / 500px 卡片、徽章、chips 不溢出且在卡片內（篩選開 / 關） | 仍成立：`overflow: []`、`outside: []` |
| T1116 D 📦 待辦區與指揮塔頁籤 280 / 500px、工作區分頁不溢出 | 仍成立：六組 `overflow: []`、`panelInsideHost: true`；500px 與工作區分頁截圖位元相同 |
| T1116 D1 區塊順序、D7 重開後已閱保留等功能案例 | 仍成立：spec 全部斷言通過（區塊順序 `decide, act, remind, workers, deliverables, messages, todo, counts` 不變） |

### D846 右側欄 220px `»` 凸出 3px

不動。那是右側欄分頁列的 `.right-sidebar-collapse`（不同元件、不同樣式檔），與區塊標題列不是同一處樣式，不在本單範圍。

### 遭遇問題

- 第一次修改漏了 `.inbox-section-title` 的 `width: 100%`，500px 也把按鈕換到下一行；看截圖發現後在標題列內加 `width: auto`，並在 spec 加「500px 按鈕在標題同一行」斷言防止再發生。
- `_bug-tracker.md` 是 `*sync` 自動重建的索引，不在本單 `affects_files`，未改；請塔台同步。

### Commit

- `branch`：`ct/T1118`
- `base_sha`：`81981e72c7b29b266be646528b9c365f4d5890c7`
- `validated_sha`：`74dd1e53df9e139db35900a8636444c3b974600a`（驗證在 commit 前的工作目錄上執行，內容與此 commit 完全相同；commit 後沒有再改產品檔）
- `head_sha`：`74dd1e53df9e139db35900a8636444c3b974600a`
- 產品 commit：`74dd1e53` fix(inbox): T1118 BUG-274 keep section titles on one line in a narrow sidebar（4 檔）
- 工單與 BUG-274 的 commit 在 `$CT_HOME`（main checkout）。未 push、未觸發 workflow。

### 互動紀錄

- 無（yolo，沒有提問；執行中沒有塔台補充段落）。

### 塔台收尾補記

- 2026-12-11 01:35：Worker 回報 FIXED 是 BUG 狀態，工單本身完成 → 改 `DONE`（L177）。塔台依 U-203：A 以 `--no-ff` 併入 `main` `9f885f0b`（D881），BUG-274 FIXED 待下一個預覽版驗收；`_bug-tracker.md` 已同步。

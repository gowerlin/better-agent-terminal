---
schema_version: 1
schema_kind: workorder
id: T1140
title: "PLAN-077 W3＋W4：決策頁分批顯示（萬列不卡）；展開已封存的決策時，到封存檔讀它的詳細紀錄"
type: implementation
status: DONE
repo: better-agent-terminal
priority: P2
sizing: M
isolation: worktree
created_at: "2026-12-18T10:07:19+08:00"
started_at: "2026-12-18T10:07:36+08:00"
updated_at: "2026-12-18T10:21:23+08:00"
completed_at: "2026-12-18T10:21:23+08:00"
session_ids:
  - "58227815-569f-48ae-8fc6-958532d7a460"
depends_on: []
related:
  - "PLAN-077；T1137 回報區〈調查結論〉3、4、〈PoC 量測〉C、〈建議下一步〉W3 / W4；U-225：A、U-227：A（D943 / D945）"
  - "PoC：分支 `ct/T1137` 的 `experiments/read-limit-eval/harness/`（量測決策頁切頁 / 清空搜尋，可在 worktree 內 `git show ct/T1137:<路徑>` 取用）"
affects_files:
  - src/components/DecisionsView.tsx
  - src/types/decision-log.ts
  - src/components/ControlTowerPanel.tsx
  - src/styles/control-tower.css
  - src/locales/**
  - src/components/__tests__/**
  - src/types/__tests__/**
  - docs/agent-guide/ct-tower-overview.md
  - CLAUDE.md
  - _ct-workorders/T1140-decisions-view-batched-and-archive-detail.md
renew_count: 0
worker_question_timeout: 30
interaction:
  mode_hint: yolo
  interactive: false
  intervention_type: context-dependent
memory_overrides:
  - "🔴 不改解析結果：`parseDecisionLog` 的輸出與排序不變；分批只影響畫出幾列。搜尋仍搜全部決策，只是畫出符合的前 N 列並顯示總數。"
  - "🔴 W4 只讀、點了才讀：展開一筆熱檔裡沒有 `### D###` 詳情的決策時，依 `_decision-log.md` 的 `## 封存` 區連結（`_archive/decisions/*.md`）找到含該 ID 的封存檔再讀；路徑必須解析後仍在工作區 `_ct-workorders/` 之下，讀取一律經 `fs:readFile`（與 T1139 無依賴：CT 讀取若已有上限參數常數就沿用，沒有就照現行呼叫），每個封存檔讀過就快取在記憶體（`fs:changed` 時清掉）；找不到照現行顯示（不報錯）。不寫任何 CT 檔。"
  - "🔴 與 T1139 平行：T1139 也改 `ControlTowerPanel.tsx` 與語系檔，本單盡量把改動放在 `DecisionsView.tsx` 與 `decision-log.ts`，合併衝突由塔台的合併工單處理。"
  - "🔴 公開 repo（D176）：回報區與 commit 不寫家目錄（寫 `<使用者資料夾>`）、其他專案真名。不 push、不發版。"
  - "🔴 yolo：問題依 ct-exec § Questions For Tower 問塔台，不問使用者。"
---

# T1140 — 決策頁分批顯示與封存決策詳情（PLAN-077 W3＋W4）

## 背景

T1137 實測：決策頁 `DecisionsView.tsx` 每一列都畫，1 萬列切到決策頁 263 ms、清空搜尋框 429 ms；約 2,000～3,000 列以上就會卡。T1139 放寬 CT 檔上限到 4 MiB 後，決策日誌可以長到數萬列，所以決策頁要分批顯示（W3，PLAN-077 選項 B 的必要條件）。另外，已封存的決策在 BAT 展開時沒有詳情，因為只在熱檔內容裡找 `### D###`（W4，使用者 U-227 一併要求）。

## 任務

1. **W3**：決策頁先畫最新 N 列（建議 300，常數放一處）＋「顯示更多」（每次再加 N）；搜尋時畫符合的前 N 列並顯示「符合 X 筆，顯示前 N 筆」；切到決策頁、清空搜尋、資料重新載入都不得一次畫出全部列。保留現有的展開 / 收合、排序、篩選行為。
2. **W4**：照 memory_overrides 讀封存檔詳情；展開時顯示載入中，讀不到或找不到顯示現行的「沒有詳情」文字。
3. 測試：1 萬列時 DOM 列數 ≤ N、「顯示更多」與搜尋計數正確；封存決策展開會讀對應封存檔且只讀一次、路徑跑出 `_ct-workorders/` 不讀。
4. 量測：用 T1137 的 harness（或等效方式）重跑 1 萬列的「切到決策頁」與「清空搜尋框」，目標 < 50 ms，原始數字寫進回報區。
5. docs：`docs/agent-guide/ct-tower-overview.md` 補決策頁分批與封存詳情；CLAUDE.md「指揮塔總覽」節加一句（唯一實作位置與常數）。
6. commit 到 `ct/T1140`。

## 驗證

- `npm run typecheck` = 0、`npx vite build` 成功；新測試＋決策頁 / 指揮塔既有測試全過。
- 實機（隔離實例，不碰使用者正在用的 BAT）：本 repo 的決策日誌展開 D001～D860 範圍內任一筆（已封存）看得到詳情；合成 1 萬列決策日誌（≤ 512 KiB 時可直接用，否則等 T1139 合併後再驗，做不到就寫明）切頁不卡。
- 回報區寫 `base_sha` / `validated_sha` / `head_sha`；結束後沒有殘留程序。

---

## 回報區

> 以下由 sub-session 填寫，請勿在指揮塔 session 中編輯

### 完成狀態

- **狀態**：DONE（W3＋W4 全部完成，驗證全過）
- **完成時間**：2026-12-18T10:21:23+08:00
- **session_id**：58227815-569f-48ae-8fc6-958532d7a460

### 結果摘要

- **W3 分批顯示**：決策頁只畫（篩選後）清單的前 `DECISIONS_PAGE_SIZE` = 300 列；超過時上方一行「顯示前 N 筆，共 X 筆」、最後「顯示更多（再 N 筆）」（最後一批只寫剩下的筆數）。搜尋仍搜全部決策（編號或標題），畫符合的前 300 列，顯示「符合 X 筆，顯示前 N 筆」（畫得下時只寫「符合 X 筆」）；改搜尋字串回到前 300 列。重新載入不重設已顯示列數（只畫到使用者按過的數量）。`parseDecisionLog` 輸出與順序不變；展開 / 收合、搜尋、📄 瀏覽檔案、讀取錯誤列照舊。
- **W4 封存詳情**：展開熱檔沒有詳情的 `D###` 時，讀熱檔 `## 封存`（也認 `## 歸檔` / `## Archive`）區的連結，連結文字或檔名有範圍（`D001～D185` / `D001-D185`）的先讀涵蓋該編號的檔，再依序讀沒寫範圍的；讀中顯示「讀取封存的詳細紀錄中…」，讀不到或都找不到顯示原本的「（無詳細紀錄區塊）」，不報錯。路徑：`resolveDecisionArchivePath` 只收相對 `_ct-workorders/` 的 `.md` 路徑，解析 `.` / `..` 後仍在目錄內才讀（絕對路徑、磁碟代號、`~`、URL、UNC、跑出目錄、熱檔自己一律不讀）。一律經 `fs:readFile`（T1139 尚未合併，沒有 CT 讀取上限參數，照現行呼叫）。每檔讀一次快取在元件記憶體，面板重新載入決策日誌（`fs:changed` → `reloadAll` → 新的 `decisions` 陣列）、熱檔內容改變、換 CT 資料夾時清掉。不寫任何 CT 檔、不新增 IPC。
- **唯一實作**：`src/types/decision-log.ts`（`DECISIONS_PAGE_SIZE`、`resolveDecisionArchivePath`、`parseDecisionArchiveLinks`、`decisionArchiveCandidates`、`extractDecisionDetail`（從 `DecisionsView.tsx` 搬來並匯出，邏輯不變））、`src/components/DecisionsView.tsx`（`useArchivedDecisionDetail`）。
- **`ControlTowerPanel.tsx` 沒有改**（memory_overrides 第 3 點：與 T1139 平行，盡量不動）。

### 變更檔案

| 檔案 | 內容 |
|---|---|
| `src/types/decision-log.ts` | 常數與封存連結 / 路徑 / 候選 / 區塊擷取函式 |
| `src/components/DecisionsView.tsx` | 分批、計數行、顯示更多、封存詳情 hook |
| `src/styles/control-tower.css` | `.ct-decision-count` / `.ct-decision-show-more` |
| `src/locales/{zh-TW,zh-CN,en}.json` | `controlTower.decisions.showing` / `matches` / `matchesShowing` / `showMore` / `loadingDetail` |
| `src/types/__tests__/decision-log-archive.test.ts` | 新測試（9 個） |
| `src/components/__tests__/decisions-view-batched-t1140.test.tsx` | 新測試（13 個） |
| `docs/agent-guide/ct-tower-overview.md` | 新節「決策頁：分批顯示與封存決策的詳情」、已知限制、驗證清單 |
| `CLAUDE.md` | 「指揮塔總覽」節加一行 |

### 驗證

| 項目 | 結果 |
|---|---|
| `npm run typecheck`（`tsc --noEmit -p .`） | 0（`8da520cd`） |
| `npx vite build` | 成功（`8da520cd`） |
| `npm run test:unit` | 653 files passed / 2 skipped；11683 tests passed / 44 skipped（`8da520cd`） |
| 新測試 | 1 萬列 DOM 列數 = 300、顯示更多 300→600、最後一批只顯示剩餘並消失、搜尋 `needle` 符合 1000 筆畫 300、清空後回到 300、重新載入不畫全部；熱檔詳情不讀檔、封存檔只讀一次並先顯示讀取中、找不到 / 讀不到顯示無詳情、跑出 `_ct-workorders/` 的連結不讀、重新載入後重讀（同資料重繪不重讀）、不自己訂閱 `fs.onChanged`、沒有 `ctDirPath` 不讀；路徑拒絕清單（`../x.md`、`/etc/x.md`、`C:/x.md`、`c:x.md`、`~/x.md`、`https://`、`file:///`、`//server/…`、`%2e%2e/x.md`、非 `.md`、熱檔自己） |
| 實機（隔離 BAT 實例，`launchIsolated`，在 `8da520cd` 的 build 上；暫時 spec 跑完即刪、不 commit） | 本 repo 熱檔＋4 個封存檔的**複本**（放暫存資料夾，不碰使用者的 BAT 與 repo）：決策頁畫 300 列（「Showing the first 300 of 906」）；展開 D150 / D300 / D500 / D700（各在一個封存檔）都看得到 `### D###` 詳情；D700 展開中改它的封存檔複本並在 `_ct-workorders/` 新增一檔 → 詳情重讀（看到改過的標記）。合成 1 萬列（368 KiB，≤ 512 KiB 可直接讀）：畫 300 列（「Showing the first 300 of 10000」）；切到決策頁 7 次 [5.7, 10.6, 9.3, 11, 11.2, 9.1, 11.1] 中位數 10.6 ms（含一次 `setTimeout(0)`）；清空搜尋框 [6.9, 6.5, 6.6, 5.9, 5.8, 6.5, 6.2] 中位數 6.5 ms。Terminal Server 結束、runtime userData 已刪 |
| 殘留 | electron 程序 0、`BetterAgentTerminal-runtime-e2e-t1140*` 0、暫存 `bat-t1140-*` 0；worktree `git status` 乾淨 |

### 量測（T1137 harness，原始數字）

方式：`git archive ct/T1137 experiments/read-limit-eval` 取出到 worktree（不 commit，量完刪除），`gen.mjs` 產生同一批合成資料，renderer 改成只跑 T1137〈PoC 量測〉C 段，並在**同一次執行**量新版 `DecisionsView` 與 base（`504de3bc`）版的複本。Electron 45.2.1 / Chromium 156.0.8078.75，本機 Windows 11，暖身 1 次＋7 次取中位數。「切到決策頁」= 把 `display:none` 容器改成顯示並強制 layout（同 T1137）。

`dlog-10000x100`（1,333,525 字元、1 萬列）：

| 版本 | 畫出列數 | DOM 節點 | 切到決策頁（ms） | 原始 | 清空搜尋框（ms） | 原始 | 首次掛載 | 隱藏掛載 | 重繪 |
|---|---|---|---|---|---|---|---|---|---|
| 新 | 300 | 1,811 | **7.7** | 7.4 7.7 8.3 7.9 7.7 7.7 9.1 | **10.0** | 9.7 9.9 9.9 10.5 10 10.9 11.3 | 9.6 | 1.8 | 2.1 |
| base | 10,000 | 60,009 | 255.2 | 400.1 254.9 251.8 272 255.2 252.8 283.2 | 448.7 | 522.5 448.7 467.9 568 421.3 439.9 419.1 | 305.2 | 34.5 | 14.6 |

其他情境（中位數，新 / base）：1k×100 切頁 8.1 / 26.9、清空 12.7 / 38.4；3k×100 8.0 / 77.7、10.0 / 113.7；5k×100 7.9 / 126.4、10.5 / 195.5；1k×1k 8.5 / 24.7、10.4 / 34.2；3k×3k 7.6 / 78.9、10.6 / 107.4。目標 < 50 ms：達成。harness 是在 `e53b7e9e` 量的；`8da520cd` 只改快取清除路徑，不影響分批與畫面。

### 偏離與說明

- 第一版（`e53b7e9e`）讓 `DecisionsView` 自己訂閱 `fs.onChanged` 來清快取，完整測試有 5 個既有測試失敗（`control-tower-panel-toasts.test.tsx` 3 個、`tower-overview.test.tsx` 2 個）：這些測試的 `onChanged` mock 只保留最後一個訂閱者，決策頁後訂閱就擠掉了面板的監聽。正式程式（preload 每次加一個 listener）不受影響，但為了不改既有測試，`8da520cd` 改成不自己訂閱，以面板 `reloadAll` 給的新 `decisions` 陣列清快取（面板本來就在 `_ct-workorders/` 與 `.git` 的 `fs:changed` 重新載入），語意與工單「`fs:changed` 時清掉」相同。docs 有寫這條不變式。
- 收尾清理時 `rm -rf experiments` 一度把追蹤中的 `experiments/node-pty-worker/` 也刪了，當下以 `git checkout -- experiments` 從 git 還原（都是追蹤檔，沒有遺失），之後 `git status` 乾淨。
- 「最新 N 列」實作成「現行順序的前 N 列」：解析順序不改，本 repo 索引是降序所以就是最新的；索引是升序的專案會是最舊的 N 列（與改前的頂端一致）。
- 「顯示更多」按到全部時仍會畫出全部列（使用者自己要的）；重新載入不重設列數。

### 已知限制

- 封存檔本身超過 `fs:readFile` 上限（T1139 合併前 512 KiB）時讀不到，顯示無詳情。本 repo 4 個封存檔都讀得到。
- `_ct-workorders/` 的監看不保證回報子目錄變更；只改 `_archive/decisions/` 下的檔、熱檔與 `_ct-workorders/` 本身都沒變時，已快取的詳情要等下一次重新載入（實機在 `_ct-workorders/` 新增一檔就會重讀）。
- 合成 1 萬列放得進 512 KiB 是因為標題很短（368 KiB）；真實大小的 1 萬列（T1137 的 1.33 MB）要等 T1139 合併後才能在 BAT 內讀到，該情境的畫面成本已由 harness 量到。

### 塔台步驟

無（本單步驟全為 Worker 步驟）。

### Commit

- 產品（worktree `ct/T1140`）：`e53b7e9e`、`8da520cd`
- branch：`ct/T1140`
- base_sha：`504de3bcb01930d4d8139af28ee12ab1389fb64f`
- validated_sha：`8da520cdcf4df30506bffdad67b2250513df7878`
- head_sha：`8da520cdcf4df30506bffdad67b2250513df7878`
- 未 push、未發版。

### 落點檢查

- C-0：`repo` = `better-agent-terminal`，`basename "$CT_HOME"` = `better-agent-terminal` → PASS
- C-1：工單在 `$CT_HOME/_ct-workorders/` → PASS
- C-3：`affects_files` 都在 → PASS；C-2：工單沒有 `branch` 欄位，不比對
- 證據：`CT_HOME` 已設定（主 checkout）、`CT_WORKTREE_BRANCH` = `ct/T1140`、`BAT_WORKSPACE_ID` = `cc0afc4a-57e9-4f41-b2ed-a2d8bac9e36b`（只記錄）；`CT_MODE` = `yolo`、`CT_INTERACTIVE` = `0`
- 依賴：worktree 沒有 `node_modules`，依 CLAUDE.md 跑 `npm ci --ignore-scripts`（成功）；Electron binary 已在。

### 遭遇問題

- 見〈偏離與說明〉第 1、2 點（皆已處理）。

### 互動紀錄

- [10:07] 開工，落點 PASS；yolo、無提問。
- [10:18] 完整測試 5 個既有測試失敗 → 判定是新的 `fs.onChanged` 訂閱與單一訂閱者 mock 衝突 → 改以面板重新載入清快取（`8da520cd`），重跑全過。

### 後續建議

- T1139 合併後，在 BAT 內以真實大小的 1 萬列決策日誌（> 512 KiB）再看一次切頁（預期同 harness 的數字）；若 T1139 新增了 CT 讀取上限參數常數，封存檔讀取可改用它（本單照現行呼叫）。
- 合併衝突提示：本單改了三個語系檔的 `controlTower.decisions` 區塊（T1139 也改語系檔）；`ControlTowerPanel.tsx` 沒改。

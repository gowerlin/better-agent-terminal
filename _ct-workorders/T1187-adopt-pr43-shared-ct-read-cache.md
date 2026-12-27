---
schema_version: 1
schema_kind: workorder
id: T1187
title: "參考 PR #43：指揮塔／待辦跨工作區共用讀檔快取（LRU 8 個工作區）＋in-flight 去重＋切換快照；修 T1183 指出的四個缺陷，T1141 規則改為跨工作區保留"
type: implementation
status: DONE
created_at: "2026-12-27T18:49:56+08:00"
updated_at: "2026-12-27T20:12:19+08:00"
started_at: "2026-12-27T19:54:10+08:00"
completed_at: "2026-12-27T20:12:19+08:00"
session_ids:
  - "5e9705fd-3b2a-4120-afcf-944f6647cc02"
repo: better-agent-terminal
priority: P3
sizing: M
isolation: worktree
depends_on:
  - T1186
related:
  - "U-281：B（D1101：採用 ② 並改 T1141 規則）；T1183〈#43 功能塊與不變式檢查〉②（四個缺陷）、① 的快照、〈建議與拆單〉第 5 點"
  - "GitHub PR #43 head `0b862cf5212ebd73a36c4538d50b7970dc3c0de1`（參考 `ct-read-cache.ts` 的 LRU 池、`getSharedCtReadCache` / `clearSharedCtReadCache`、in-flight 去重、`getWorkspacePanelSnapshot` / `setWorkspacePanelSnapshot`；`ct-workspace-switch-perf.test.tsx` 測試 2、3）"
  - "T1186（`withStats`、切換清空最小版，本單之前）；CLAUDE.md「指揮塔總覽」節（T1141）；`docs/agent-guide/ct-tower-overview.md`「重讀時跳過沒變的檔（T1141）」"
affects_files:
  - src/lib/ct-read-cache.ts
  - src/components/ControlTowerPanel.tsx
  - src/components/inbox/InboxDataSource.tsx
  - src/components/InboxPanel.tsx
  - src/utils/filePathKey.ts
  - src/lib/__tests__/
  - src/components/__tests__/
  - CLAUDE.md
  - docs/agent-guide/ct-tower-overview.md
  - _ct-workorders/T1187-adopt-pr43-shared-ct-read-cache.md
renew_count: 0
worker_question_timeout: 30
interaction:
  mode_hint: yolo
  interactive: false
  intervention_type: context-dependent
memory_overrides:
  - "🔴 T1141 規則改變（使用者 U-281：B 已同意）：快取由「換工作區 / 面板隱藏 / 待辦資料來源卸載就清掉」改成「同一個 renderer 內跨工作區保留最近 8 個工作區（LRU），指揮塔與待辦共用」。其餘 T1141 規則不變：stamp 在讀取前取得；stat / stamp 失敗、形狀不符、檔案不見、上次是錯誤 → 重讀；↻ 一律全部重讀；只在記憶體（不持久化）。CLAUDE.md 與 docs 的規則文字要同步改。"
  - "🔴 必修四個缺陷（T1183）：① 指揮塔與待辦用同一個 kind 讀同一路徑，但錯誤結果形狀不同（指揮塔 `{ kind: 'error', error: CtReadError }`，待辦字串或無），去重會把對方的錯誤交過來 → 改成兩邊共用同一個讀檔＋解析函式、錯誤形狀統一，或 kind 分開（說明取捨）；先寫一個重現測試（修正前失敗）；② 指揮塔的 drift 遙測（`ctDrift.log`）寫在自己的 load 裡，待辦先讀時會漏送 → 以「解析結果第一次產生」為準送一次；③ ↻ 不刪整個快取槽（`clearSharedCtReadCache` 刪槽會讓待辦拿著的快取脫離共用池）→ 就地 `clear()` 並丟掉快照；④ 共用池的鍵不要一律轉小寫（`toPathKey` 小寫會讓大小寫敏感主機上的兩個工作區共用快照）→ 只在 Windows 路徑（磁碟代號 / UNC）轉小寫，或改用不轉小寫的鍵；改 `filePathKey.ts` 時不得影響其他呼叫者（新增函式而非改舊函式的行為）。"
  - "🔴 快照：切回看過的工作區時先顯示上次離開時的快照，重讀完成後更正；`orderBaselineRef` 重設讓這次重讀不跳 toast（BUG-127）。render 期間不得寫入（讀快照不改 LRU 順序，或改在 effect 中更新），StrictMode 雙 render 無副作用。T1186 的同步清空在沒有快照時照舊。docs 寫明「有快照時先顯示快照」。"
  - "🔴 不變：T1139 讀檔上限、`acquireDirWatch`、待辦版本判定 `inboxVerdict`、「唯讀、不新增 channel」、T1186 的 `withStats` fallback。不同視窗（detached、遠端 profile）各自一份模組狀態，不得跨視窗共用。"
  - "測試：四個缺陷各一個重現測試（修正前失敗）；LRU 第 9 個工作區擠掉最舊的；同工作區同時冷讀時每檔只讀一次；↻ 後指揮塔與待辦仍共用同一池；大小寫不同的 POSIX 路徑各自一槽；快照切換不殘留另一工作區、重讀後更正。效能：用合成工作區（T1137 / T1141）量「切回看過的工作區」第一輪讀取量與耗時（修改前後）；量不到就寫未量測。"
  - "文件：CLAUDE.md「指揮塔總覽」節改 T1141 那一點（保留 8 個、共用、唯一實作），總長 ≤ 100,000 字元（以 UTF-8 字元數計）。🔴 T1186 合併後 CLAUDE.md **已是 100,000 字元（= 上限）**：任何增加都要先在同一節精簡等量文字（細節移到 docs，原文保留在 docs）；`ct-tower-overview.md` 改規則並補缺陷與修法。"
  - "選做（T1186 Worker 建議）：指揮塔根目錄檔（`_bug-tracker.md`、`_backlog.md`、`_decision-log.md`、`_tower-state.md`）沿用熱區 `readdir { withStats: true }` 列表的 stamp，省掉每輪 4～6 次 `fs:stat`；loader 結構改動太大就不做，回報區寫原因。"
  - "驗證：`npm run typecheck` = 0、`npm run typecheck:electron` = 0、`npm run test:unit` 全套、`npx vite build`。yolo：問題依 ct-exec § Questions For Tower 問塔台。公開 repo（D176）：貢獻者寫「PR 提出者」。commit 訊息註明參考 PR #43。Git：只 commit `affects_files` 列的檔（`__tests__/` 指新增或修改的測試檔）；不 push、不對 GitHub 寫入。"
---

# T1187 — 參考 PR #43：跨工作區共用讀檔快取

## 元資料

- **工單編號**：T1187
- **類型**：implementation
- **狀態**：DONE
- **優先級**：P3
- **建立時間**：2026-12-27 18:49 (UTC+8)

## 背景

外部 PR #43 的 ② 讓指揮塔與待辦跨工作區共用讀檔快取，回到看過的工作區時不重讀沒變的工單，並以快照避免切換殘影。T1183 認同方向，但找到四個缺陷，且要改 T1141「換工作區就清掉」的規則；使用者選 U-281：B，採用並改規則。

## 任務

1. 依 memory_overrides 第 1 點改規則；第 2 點修四個缺陷（先寫重現測試）；第 3 點加快照。
2. 測試與量測（第 5 點）、文件（第 6 點）、驗證（第 7 點）。

## 驗收條件

- 四個缺陷各有修正前失敗、修正後通過的測試；T1141 / T1139 / T1186 既有測試通過（T1141 規則改變而必須調整的測試，在回報區逐一說明）。
- typecheck 0 / 0、`test:unit` 全套過、vite build 過；CLAUDE.md ≤ 100,000 字元。

## 回報區

### 完成狀態

- **狀態**：DONE
- **完成時間**：2026-12-27 20:11 (UTC+8)
- **session_id**：5e9705fd-3b2a-4120-afcf-944f6647cc02
- **branch**：`ct/T1187`
- **base_sha**：`ae9af781a5654b7fb75d3e9d505684e60f7ad7ce`
- **validated_sha**：`6e109fa3a6f66d0a8622e53b05f79ca245a002fe`
- **head_sha**：`6e109fa3a6f66d0a8622e53b05f79ca245a002fe`（與 validated_sha 相同）

### 落點檢查

- 結果：**PASS**
- C-0：frontmatter `repo` = `better-agent-terminal`；`basename "$CT_HOME"` = `better-agent-terminal` → PASS
- C-1：工單在 `$CT_HOME/_ct-workorders/` 之下 → PASS
- C-3：`affects_files` 前 5 筆都在（worktree 內）→ PASS
- C-2：工單沒有 `branch` 欄位，略過
- 證據：`CT_HOME` = 主 checkout；`CT_WORKTREE_BRANCH` = `ct/T1187`；`BAT_WORKSPACE_ID` = `8f9f46c0-94d8-40b7-88b4-731e5fd88bbf`；`CT_MODE` = `yolo`、`CT_INTERACTIVE` = `0`、`CT_RUN_MODE` 未設定
- 相依套件：worktree 沒有 `node_modules`，依 CLAUDE.md 慣例跑 `npm ci`（exit 0，結尾的 install-scripts 警告屬預期）

### 結果摘要

採用 PR #43 的 ②：指揮塔與待辦共用讀檔快取、跨工作區保留、同時冷讀去重、切換快照，並修好 T1183 指出的四個缺陷。

- **規則改變（U-281：B）**：同一個 renderer 內，指揮塔與待辦對同一個工作區用同一份 `CtReadCache`（`getSharedCtReadCache(folder)`），保留最近 8 個工作區（LRU，`CT_SHARED_CACHE_MAX_WORKSPACES`）。換工作區、面板隱藏、待辦資料來源卸載都不再清快取；↻ 就地清掉該工作區的快取＝全部重讀。其餘 T1141 規則不變（stamp 在讀取前取得、失敗或形狀不符就重讀、只在記憶體）。每次載入時才向池子要快取、不持有。不同視窗各有自己的 renderer 與模組狀態，不跨視窗共用。`InboxStateSource`（其他工作區的 `⏸N`）仍是自己掛載期間的一份，不進共用池，避免把正在看的工作區擠出 LRU。
- **in-flight 去重**：同一 (kind, 路徑, stamp) 正在讀時，後到的呼叫者拿同一個 promise；`clear()` 之前的讀取不分給之後的讀取（以 generation 區分）。每次載入的 `[ct-read-cache]` 計數改用自己的 `statsOut`，兩個呼叫者不互相吃掉；`takeStats` 保留。
- **快照**：指揮塔每個載入在套用結果後寫入該工作區的快照（工單、讀取錯誤、sprint、BUG、Backlog、決策、BMad、狀態檔 / project 設定）。換到看過的工作區時，在同一次 render 以 `peekWorkspacePanelSnapshot` 顯示快照：純讀取，不改 LRU 順序、不寫入。`orderBaselineRef` 照舊重設，重讀後更正且不跳 toast（BUG-127）。沒有快照時照 T1186 同步清空。

**四個缺陷與修法**

| # | 缺陷（T1183） | 修法 |
|---|---|---|
| ① | 同一 kind 兩種結果形狀，去重把待辦的錯誤交給指揮塔 | **兩邊共用同一個讀檔＋解析函式**：`ct-file` 走 `readCtFile` / `readCtFileCached`，`order` 走 `loadCtWorkOrder` / `readCtWorkOrdersCached`（都在 `src/lib/ct-read-cache.ts`），一個 kind 只有一種形狀。待辦要字串時取 `error.error`，錯誤標籤一律 `_ct-workorders/<檔名>`。`readCtFile` / `CtReadError` / `CtFileRead` 從 `ControlTowerPanel.tsx` 移到 lib，面板照舊 re-export（既有測試的 import 不變）。**取捨**：kind 分開較簡單，但同時冷讀時兩邊各讀一次，也不能沿用對方的結果，等於沒有共用 |
| ② | drift 遙測只在指揮塔的 load 裡送，待辦先讀就漏送 | 移到共用的 `loadCtWorkOrder`，解析結果第一次產生時送一次（不論誰先解析） |
| ③ | ↻ 刪掉整個槽，待辦拿著的快取脫離共用池 | `clearSharedCtReadCache(folder)` 改成就地 `clear()` 並丟掉快照，槽留在池子；沒帶 folder 才整池清掉（只給測試用） |
| ④ | 池子的鍵一律小寫，大小寫敏感主機上兩個工作區共用一槽 | 新增 `toFolderIdentityKey`（`src/utils/filePathKey.ts`）：只在 Windows 路徑（磁碟代號、UNC）轉小寫。`toPathKey` 與它的其他呼叫者不變 |

**選做（沿用列目錄 stamp 給指揮塔根目錄檔）：未做**。指揮塔的 `loadBugs` / `loadBacklog` / `loadDecisions` / `loadTowerOverview` 與 `loadWorkOrders` 在 `reloadAll` 裡並行，各自讀檔，拿不到同一輪列目錄的結果。要做得先列目錄再把 stamp 傳給各 loader，等於改掉每個 loader 的呼叫順序與時機，連帶既有以 stat / readdir 次數斷言的測試，超出本單「結構改動不大」的前提。待辦分頁這幾個檔本來就用列表 stamp（T1186）；共用之後，兩邊同時讀時也只讀一次。

### 修改的檔案

- `src/lib/ct-read-cache.ts`：in-flight 去重、`statsOut`、共用讀檔函式（`readCtFile`、`readCtFileCached`、`loadCtWorkOrder`、`readCtWorkOrdersCached`、`CtReadError`、`CtFileRead`、`CT_READ_OPTIONS`）、共用池（`getSharedCtReadCache`、`peekWorkspacePanelSnapshot`、`setWorkspacePanelSnapshot`、`clearSharedCtReadCache`、`sharedCtReadCacheFolders`）
- `src/components/ControlTowerPanel.tsx`：改用共用池與共用讀檔函式；切換時讀快照；各載入寫快照；拿掉隱藏時清快取的 effect；↻ 就地清
- `src/components/inbox/InboxDataSource.tsx`：改用共用池（每次載入時取）與共用讀檔函式；卸載時不再清快取
- `src/components/InboxPanel.tsx`：↻ 就地清共用快取，再讀進同一份
- `src/utils/filePathKey.ts`：新增 `toFolderIdentityKey`（不改 `toPathKey`）
- `src/components/__tests__/ct-shared-read-cache-defects-t1187.test.tsx`（新增，四個缺陷的重現測試）
- `src/components/__tests__/ct-shared-read-cache-t1187.test.tsx`（新增，共用池、去重、快照）
- `CLAUDE.md`「指揮塔總覽」節、`docs/agent-guide/ct-tower-overview.md`（T1141 規則改文、新增「跨工作區共用快取與切換快照（T1187）」節）

### 驗證

| 項目 | 結果 |
|---|---|
| `npm run typecheck` | 0（exit 0） |
| `npm run typecheck:electron` | 0（exit 0） |
| `npm run test:unit` 全套（在 `6e109fa3`） | 708 個測試檔通過、2 個略過；12,399 項通過、44 項略過（exit 0） |
| `npx vite build` | exit 0 |
| CLAUDE.md 長度 | 99,999 字元（UTF-8 字元數，≤ 100,000） |

**缺陷重現測試在修正前失敗**：用暫存 worktree 檢出 PR #43 head `0b862cf5212ebd73a36c4538d50b7970dc3c0de1`，node_modules 以 junction 指到本 worktree。放入 `ct-shared-read-cache-defects-t1187.test.tsx` 跑，**5 / 5 失敗**，失敗原因都對應到該缺陷：

- ① 面板沒有 `.ct-read-error`（expected length 1, got 0）
- ② `ctDrift.log` 呼叫 `[]`（應為 `['T0005-legacy.md']`）
- ③ ↻ 後 fs:changed，待辦重讀 `T0001-a.md`、`T0002-b.md`（應為 `[]`）
- ④-1 `/home/u/Proj` 與 `/home/u/proj` 拿到同一份快取
- ④-2 切到小寫資料夾的同一次 render 顯示了另一個資料夾的工單

修正後 5 / 5 通過。測試只用行為與 PR 也有匯出的函式（`getSharedCtReadCache`、`clearSharedCtReadCache`），所以兩邊都能跑。暫存 worktree 已移除（先拆 junction）。

**工單要求的其他測試**（`ct-shared-read-cache-t1187.test.tsx`，12 項通過）：

- LRU：第 9 個工作區擠掉最久沒用的並清空，用過的移到最後
- ↻ 後仍是同一份快取物件、槽與 LRU 順序不變（另見缺陷 ③：↻ 後指揮塔與待辦仍共用）
- 讀快照不改 LRU 順序
- 換一個 electronAPI 時池子重來
- `toFolderIdentityKey` / `toPathKey` 對照
- 同工作區同時冷讀時每檔只讀一次
- 待辦資料來源卸載再掛載不重讀
- 切回看過的工作區：同一次 render 顯示快照，沒變的工單不讀也不 stat
- 重讀更正快照且不跳 toast
- 沒看過的工作區照 T1186 清空
- StrictMode 下 A → B → A → B 不殘留另一工作區
- 面板隱藏後再顯示不重讀

大小寫不同的 POSIX 路徑各自一槽見缺陷 ④。

**T1141 / T1186 / T1139 既有測試**：`ct-reload-skip-unchanged-t1141`、`ct-readdir-withstats-t1186`、`ct-read-limit-t1139`、`control-tower-panel-read-errors`、`tower-overview`、`tower-config-edit-dialog`、`decisions-view-batched-t1140` 共 94 項，**一項都不用改就通過**。原因：

- `cache.read` / `cachedRead` / `cachedReadMany` 的第 5、6 個參數（knownStamp(s)）照舊，`statsOut` 加在最後，`takeStats` 保留。
- 共用池綁在 `window.electronAPI.fs.readFile` 上，每個測試換一個 electronAPI 時池子就重來，測試彼此隔離。
- T1186 的「切回不報離開期間的變化」在有快照時依然成立（baseline 照舊重設）。

規則改變而必須調整的既有測試：**無**。

**效能量測**（工單第 5 點）：

- 方法：合成工作區（533 張工單各約 18 KB＋狀態檔 35 KB＋決策日誌 91 KB），指揮塔＋待辦資料來源同時掛載，量 A → B → 切回 A 的第一輪；jsdom＋零延遲的 mock fs，暖身 1 次後 7 次中位數。
- 前後比較：同一份量測測試在修改前（base `ae9af781` 的暫存 worktree）與修改後各跑一次。量測檔不提交，已刪除。

| 情境 | `fs:readFile` | 讀到的內容 | `fs:stat` | A 的工單第一次出現 | 到不再 loading |
|---|---|---|---|---|---|
| 修改前 | 1,080 次 | 19.9 MB | 24 | 36 ms | 108.5 ms |
| 修改後 | 11 次（都是不存在、每輪照規則會問的檔，0 位元組） | 0 | 24 | 28.1 ms（同一次 render 的快照） | 123.5 ms |

- 時間只反映 jsdom 裡 render 533 張卡片的成本：mock 沒有延遲，兩版的總時間差在雜訊內（7 次分布：修改前 108–125 ms，修改後 51–125 ms）。
- 本機 Electron IPC 與遠端工作區**未量測**。〔推論〕遠端切回時省下約 1,080 次讀檔往返與約 20 MB 傳輸。數字也寫進 docs。

### 偏離與注意事項

- **行為變化**：drift 遙測改由共用函式送，待辦分頁先解析時也會送；不帶快取的讀取（例如測試直接呼叫 `loadInboxFiles(folder)`）每次解析都送。同一 renderer 內換工作區再回來，沒變的檔不再送。
- **記憶體**：最多 8 個工作區的解析結果與 `ct-file` 原文（含決策日誌）留在 renderer，被擠掉或關窗才釋放（已寫進 docs 已知限制）。
- 共用池以 `fs.readFile` 的身分偵測「換了一個 electronAPI」（沿用 PR #43 的做法），讓測試隔離；app 內同一 renderer 不會換。
- CLAUDE.md 原本就是 100,000 字元。為了在 T1141 那點加上「共用、保留 8 個、快照、不跨視窗、唯一實作 `getSharedCtReadCache`」，在同一節精簡等量文字：
  - 拿掉 `electron/handlers/fs.ts` 路徑（docs 有）
  - 「見 docs「決策頁：分批顯示與封存決策的詳情」」→「見 docs「決策頁」節」
  - 「見 docs「讀檔上限（T1139）」」→「見 docs」
  - 結果 99,999 字元。

### 遭遇問題

- 第一次以 heredoc 腳本改 `InboxDataSource.tsx` 時指令超過長度上限被 hook 擋下（沒有執行），改用 Edit 工具逐段修改。
- 在暫存 worktree 第一次用 `cmd mklink /J` 建 junction 沒成功，改用 PowerShell `New-Item -ItemType Junction`。

### 互動紀錄

- 無（yolo；本單沒有需要問塔台的問題）。

### 相關通過案例判定

- 工單沒有〈相關通過案例〉段落，不適用。

### Commit

- 產品：`6e109fa3`（`ct/T1187`）feat(control-tower): share the CT read cache across workspaces, with switch snapshots (T1187)，commit 訊息註明參考 PR #43
- 工單：本次在主 checkout 以 `git commit --only` 提交
- 未 push、未對 GitHub 寫入

### 後續建議

- 選做項（指揮塔根目錄檔沿用列目錄 stamp）可另開小單：在 `reloadAll` 先列一次目錄，再把 stamp 傳給 `loadBugs` / `loadBacklog` / `loadDecisions` / `loadTowerOverview`，每輪省 4～6 次 `fs:stat`，需要調整以 stat 次數斷言的測試。
- 本機 Electron 與遠端工作區的實機量測（切回工作區的第一輪）尚未做。

## 塔台收單補記（2026-12-27 20:12 (UTC+8)，D1110）

- 核對：`ct/T1187` 一個 commit `6e109fa3` = `validated_sha`；9 檔都在 `affects_files`（+1,024 / −186）；`bat_worktree_status` `outOfScopeFiles` []、`conflicts` []、`dirty` []；main 自 base `ae9af781` 只動 `_ct-workorders/**` → 直接合併判準五條成立（模式 ①）。
- 四個缺陷：重現測試在 PR #43 head 上 5 / 5 失敗、修正後 5 / 5 通過；其他 12 項（LRU、去重、快照、StrictMode、隱藏不重讀）通過；T1141 / T1186 / T1139 等既有 94 項一項未改通過。typecheck 0 / 0、`test:unit` 708 檔、vite build 過；CLAUDE.md 99,999。
- 規則改變（U-281：B）已同步 CLAUDE.md 與 docs：同一 renderer 跨工作區保留 8 個、指揮塔與待辦共用、↻ 就地清；`InboxStateSource` 不進共用池（不擠掉正在看的工作區）。
- 效能（jsdom、零延遲 mock）：切回看過的工作區第一輪讀檔 1,080 → 11 次、19.9 MB → 0；本機 Electron 與遠端未量測。
- 接受：選做（指揮塔根目錄檔沿用列目錄 stamp）未做，理由成立（要改 `reloadAll` 的 loader 順序與 stat 次數斷言）→ 低優先候選，不開單。行為變化：drift 遙測改由共用函式送（待辦先解析也送）。記憶體：最多 8 個工作區的解析結果留在 renderer（docs 已知限制）。
- 合併：非 yolo → 斷點 E（U-285）；發版另問（U-286）。

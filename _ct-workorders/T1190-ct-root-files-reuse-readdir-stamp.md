---
schema_version: 1
schema_kind: workorder
id: T1190
title: "指揮塔根目錄檔（`_bug-tracker.md`、`_backlog.md`、`_decision-log.md`、`_tower-state.md`）沿用同一輪 `readdir { withStats: true }` 的 stamp，省掉每輪 `fs:stat`（T1187 選做）"
type: implementation
status: DONE
created_at: "2026-12-29T13:11:41+08:00"
started_at: "2026-12-29T13:14:23+08:00"
updated_at: "2026-12-29T13:21:14+08:00"
completed_at: "2026-12-29T13:21:14+08:00"
session_ids:
  - "fd9e4cda-edbe-4073-b5cd-e98cd51c1112"
repo: better-agent-terminal
priority: P3
sizing: M
isolation: worktree
depends_on: []
related:
  - "T1187 選做（回報區〈選做〉與〈後續建議〉：在 `reloadAll` 先列一次目錄，再把 stamp 傳給各 loader）；T1186（待辦分頁已用列表 stamp）；T1141（`CtReadCache` 規則）"
  - "CLAUDE.md「指揮塔總覽（T0701，D184）」節「重讀時跳過沒變的檔」；`docs/agent-guide/ct-tower-overview.md` 同名節"
affects_files:
  - src/components/ControlTowerPanel.tsx
  - src/lib/ct-read-cache.ts
  - "src/components/__tests__/** （只限本單新增或更新的測試）"
  - "src/lib/__tests__/** （只限本單新增或更新的測試）"
  - docs/agent-guide/ct-tower-overview.md
  - _ct-workorders/T1190-ct-root-files-reuse-readdir-stamp.md
renew_count: 0
worker_question_timeout: 30
interaction:
  mode_hint: yolo
  interactive: false
  intervention_type: context-dependent
memory_overrides:
  - "🔴 目標：指揮塔 `reloadAll` 每一輪，`loadBugs` / `loadBacklog` / `loadDecisions` / `loadTowerOverview` 讀 `_ct-workorders/` 根目錄的這幾個檔時，stamp 改取同一輪 `fs:readdir(ctDirPath, { withStats: true })` 的結果（`loadWorkOrders` 已經在列這個目錄），不再各自 `fs:stat`。做法由 Worker 依現況決定（例：`reloadAll` 先列一次目錄、把 stamp 對照表傳給各 loader；或共用一個本輪的列目錄 promise）。"
  - "🔴 T1141 / T1186 / T1187 規則不變：stamp 在讀取前取得；`withStats` 不支援（舊 bat-server 回純字串陣列）、形狀不符、該檔不在列表裡、stamp 欄位缺少 → 退回原本的 `fs:stat`（照舊）；stat / stamp 失敗、檔案不見、上次是錯誤 → 重讀；↻ 一律全部重讀；共用快取（`getSharedCtReadCache`，跨工作區保留 8 個、指揮塔與待辦共用）與 in-flight 去重不變；只在記憶體。"
  - "🔴 不在 `_ct-workorders/` 根目錄的來源（`sprint-status.yaml`、`_bmad` 下的檔、global / 預設 config 兩層、歸檔子目錄、決策封存檔）照舊，不改。各 loader 單獨被呼叫（不經 `reloadAll`，例如 `fs:changed` 只觸發某一個、或總覽可見時重讀）時照舊用 `fs:stat`，行為不變。"
  - "🔴 畫面與資料不變：解析結果、順序、錯誤顯示、`[ct-read-cache]` 日誌條件（T1180：`read > 0` 才記）都不變。既有以 `fs:stat` / `readdir` 次數斷言的測試，改成斷言新次數時要在回報區逐一列出（檔名、原斷言、新斷言、為什麼）；不得為了通過而刪除斷言。"
  - "🔴 CLAUDE.md 不改（目前 99,999 字元，上限 100,000）：該節現有文字「stamp 取自 `fs:readdir(…, { withStats: true })`（T1186），否則 `fs:stat`」仍成立；細節只寫進 `docs/agent-guide/ct-tower-overview.md`「重讀時跳過沒變的檔」節。"
  - "🔴 驗證：`npm run typecheck` = 0、`npm run test:unit`（全套；負載逾時的已知檔可單跑重驗並註明）、`npx vite build`。新增測試：一輪 `reloadAll` 這四個根目錄檔 0 次 `fs:stat`（列表有 stamp 時）；`withStats` 不支援 / 列表缺該檔時退回 `fs:stat`；檔案改了（stamp 變）會重讀、沒改不重讀；單獨呼叫 loader 時照舊 stat。不需要實機或 UI 實測。"
  - "🔴 公開 repo（D176）：程式、測試、回報區、commit 不寫家目錄路徑、客戶名、key。Git：只 commit `affects_files` 列的檔，在 `ct/T1190` 分支 commit，不合併、不 push、不發版。"
---

# T1190 — 指揮塔根目錄檔沿用列目錄 stamp

## 元資料

- **工單編號**：T1190
- **類型**：implementation
- **狀態**：DONE
- **優先級**：P3
- **對應**：T1187 選做（低優先候選，第一百八十三 session 由塔台安排）
- **建立時間**：2026-12-29 13:11 (UTC+8)

## 背景

T1186 讓待辦分頁的根目錄檔用 `readdir { withStats: true }` 列表裡的 stamp。指揮塔這邊，`loadBugs`、`loadBacklog`、`loadDecisions`、`loadTowerOverview` 在 `reloadAll` 裡和 `loadWorkOrders` 並行，各自讀檔，拿不到同一輪的列目錄結果，所以每一輪多出 4～6 次 `fs:stat`。遠端工作區每次 stat 都是一個來回。T1187 認為這要改 loader 的呼叫順序，超出該單「結構改動不大」的前提，所以沒有做。

## 任務

1. 依 memory_overrides 實作。
2. 單元測試（見驗證那一點）。
3. 文件：`docs/agent-guide/ct-tower-overview.md`「重讀時跳過沒變的檔」節寫明哪些檔沿用列表 stamp、什麼時候退回 `fs:stat`。
4. 驗證。

## 驗收條件

- [ ] 一輪 `reloadAll` 這四個根目錄檔不再 `fs:stat`（列表有 stamp 時）；退回路徑與單獨呼叫的行為照舊
- [ ] typecheck 0、`test:unit` 全套、vite build 通過
- [ ] `git diff --stat` 只有 `affects_files` 的檔
- [ ] 回報區列：實作方式、改了哪些次數斷言、每輪省下的 `fs:stat` 次數、D176 檢查

---

## 回報區

### 完成狀態

- **狀態**：DONE
- **session_id**：fd9e4cda-edbe-4073-b5cd-e98cd51c1112
- **落地檢查**：PASS（C-0 `repo: better-agent-terminal` = `basename "$CT_HOME"` `better-agent-terminal`；C-1 工單在 `$CT_HOME/_ct-workorders/` 下；C-3 測得的 5 個路徑都存在（test 路徑排除萬用字元）；C-2 工單沒有 `branch` 欄位）。`CT_HOME` 已設定、`CT_WORKTREE_BRANCH` = `ct/T1190`、`BAT_WORKSPACE_ID` = `8f9f46c0-94d8-40b7-88b4-731e5fd88bbf`（僅記錄）、`CT_MODE` = `yolo`、`CT_RUN_MODE` 未設定。
- **相依**：worktree 原本沒有 `node_modules`，依專案慣例跑 `npm ci`（exit 0；結尾 `electron-winstaller` install script 被擋屬 CLAUDE.md 記載的預期）。

### SHA

- `branch`：`ct/T1190`
- `base_sha`：`b9d7addc0cfdfe11979e0ab9658227627544697e`
- `validated_sha`：`da344186acd19ef8eba6b3cf9c93f2c2fbb9258b`
- `head_sha`：`da344186acd19ef8eba6b3cf9c93f2c2fbb9258b`（與 `validated_sha` 相同：先 commit 產品改動，再於該 commit 跑全部驗證）

### 實作方式

- `src/lib/ct-read-cache.ts`：新增 `CtDirListing`（一輪的 `_ct-workorders/` 列表：`dir`、`entries` = `fs:readdir` 原樣的 promise、`stampOf(name)`）、`createCtDirListing(dir, promise)`、`ctDirListingFor(value, dir)`。`stampOf` 以檔名從列表取 stamp（沿用 `fileStampOf`），列目錄失敗 / 回傳不是陣列 / 該檔不在列表 / 列成目錄 / 沒有可用 `mtimeMs`、`size` → `undefined`，不丟例外；`entries` 先掛一個空的 `catch` 只為避免 unhandled rejection，等它的 loader 照樣看得到 rejection。`ctDirListingFor` 只認同一個目錄的 `CtDirListing`，`undefined`、事件物件、別的目錄的列表都回 `null`。`CtReadCache` 本身與 T1141 / T1186 / T1187 規則沒改。
- `src/components/ControlTowerPanel.tsx`：`reloadAll` 每一輪先建一個 `createCtDirListing(ctDirPath, fs:readdir(ctDirPath, { withStats: true }))`，交給 `loadWorkOrders`（改用列表的 `entries`，不再自己列目錄）、`loadBugs`、`loadBacklog`、`loadDecisions`、`loadTowerOverview`（選填參數 `listing?: unknown`）。這些 loader 先 `await ctDirListingFor(listing, ctDirPath)?.stampOf('<檔名>')`，把結果當 `knownStamp` 傳給既有的 `readCtFileCached` / `cachedRead`；沒有列表（單獨呼叫，例如設定編輯 `onConflict` 的 `loadTowerOverview()`）→ `knownStamp` 是 `undefined` → 照舊 `fs:stat`。`loadWorkOrders` 單獨被呼叫時自己列目錄（目前只有 `reloadAll` 呼叫它）。
- 範圍：工單列的四個檔之外，`_tower-config.yaml` 也一併沿用。它和 `_tower-state.md` 在同一個 loader（`loadTowerOverview`），也在 `_ct-workorders/` 根目錄；待辦分頁（T1186）也是這樣處理，背景段落估的「4～6 次」也包含它。沒有改的：`_backlog.md` 補優先級讀的 PLAN 檔、`readCtFile` 讀取失敗時分辨「不存在 / 讀不到」的 `fs:stat`、總覽「沒有摘要、沒有最後更新」時取修改時間的 `fs:stat`、`sprint-status.yaml`、`_bmad`、global / 預設兩層、封存子目錄、決策封存檔。
- 畫面、資料、日誌：解析結果、順序、錯誤顯示、`[ct-read-cache]` 日誌條件（只有工單有日誌行，`read > 0` 才記）都沒改；共用快取與 in-flight 去重沒動。
- 順序的取捨：這 4 個 loader 現在先等列目錄回來才讀檔。原本是先 `fs:stat` 再讀，都是一次往返；列目錄的主機端工作 T1186 起本來每輪就做一次，所以主機端也沒有多做事。

### 每輪省下的 `fs:stat` 次數

- 列表有 stamp 時（BAT ≥ T1186 的主機）：每一輪 `reloadAll` 這 5 個根目錄檔（`_bug-tracker.md`、`_backlog.md`、`_decision-log.md`、`_tower-state.md`、`_tower-config.yaml`）的 `fs:stat` **5 次 → 0 次**；列 `_ct-workorders/` 的次數維持每輪 1 次（新測試斷言）。檔案不存在的不在列表裡，照舊 stat（這種情況和改之前一樣）。
- 舊 bat-server（列表沒有 stamp）：照舊每檔 1 次，共 5 次（新測試斷言）。

### 次數斷言的變更

- **沒有改任何既有斷言。** 跑全套前先 grep 測試中與這幾個檔、`fs:stat` 有關的斷言：`ct-reload-skip-unchanged-t1141.test.tsx:234`（斷言一輪內這幾個檔沒有被**讀**）、`ct-readdir-withstats-t1186.test.tsx:248`（待辦分頁 `loadInboxFiles`，不是指揮塔）、`inbox-tower-card-*`（斷言 `_decision-log.md` 沒有被 stat）。這些斷言在新行為下都還成立，全部原樣通過。

### 新增測試

`src/components/__tests__/ct-root-files-listing-stamp-t1190.test.tsx`（7 項）：
- 列表有 stamp：每輪只列 1 次 `_ct-workorders/`（`{ withStats: true }`），根目錄 5 檔 0 次 `fs:stat`；沒變的不再讀。
- 改了 `_decision-log.md` 與 `_tower-state.md`（stamp 變了）→ 只重讀這兩檔，仍 0 次 stat。
- 舊 bat-server（列表沒有 stamp）：每輪 5 檔各 stat 1 次，工單列與有 stamp 時相同，沒變的不讀。
- 列表缺 `_backlog.md`：只 stat 這一檔，其他照用列表的 stamp。
- `createCtDirListing`：照檔名取 stamp；沒有 stamp / 型別不對 / 目錄 / `null` 筆 / 不在列表 → `undefined`；列目錄失敗與回傳不是陣列 → `undefined`，`entries` 照樣 reject。
- `ctDirListingFor`：單獨呼叫（`undefined`）、事件物件、別的目錄、`dir` 為 `null`、`entries` 不是 promise → `null`（照舊 stat）。

### 驗證

| 項目 | 結果 |
|---|---|
| `npm run typecheck` | PASS（exit 0） |
| `npm run test:unit`（全套） | PASS：709 檔通過、2 檔 skipped；12,401 項通過、49 項 skipped；exit 0（沒有負載逾時要單跑的檔） |
| `npx vite build` | PASS（exit 0） |
| `git diff --stat b9d7addc..HEAD` | 只有 `docs/agent-guide/ct-tower-overview.md`、`src/components/ControlTowerPanel.tsx`、`src/components/__tests__/ct-root-files-listing-stamp-t1190.test.tsx`、`src/lib/ct-read-cache.ts`（都在 `affects_files`） |
| 實機 / UI | 工單寫明不需要，沒有做 |

`npm run typecheck:electron` 沒有跑：本單沒有改 `electron/**`。

### 文件

- `docs/agent-guide/ct-tower-overview.md`「重讀時跳過沒變的檔（PLAN-077 W5 / T1141）」節：T1186 原本寫「指揮塔的這幾個檔各自讀取，照舊 `fs:stat`」，這句以刪除線保留，後面新增一點「指揮塔的根目錄檔沿用同一輪的列表 stamp（T1190）」，寫明哪些檔沿用、什麼時候退回 `fs:stat`、單獨呼叫的情況、哪些沒變、順序的取捨、測試檔。同時改了「唯一實作位置」表的 `ct-read-cache.ts` 那一列，T1187 節實測說明的「選做未做」也補註 T1190 已做。
- CLAUDE.md 沒改：該節原文「stamp 取自 `fs:readdir(…, { withStats: true })`（T1186），否則 `fs:stat`」仍然成立。

### D176 檢查

- `git diff b9d7addc..HEAD` 以 `C:/Users|/home/|Gower|sk-ant` 掃描：0 筆。程式、測試只用 `/ws` 這類假路徑。回報區沒有寫家目錄路徑、客戶名或 key。

### Commit

- 產品（worktree，`ct/T1190`）：`da344186` perf(ct): reuse the round's readdir stamps for root CT files (T1190)
- 工單（主 checkout）：開工 `e78cf293`；收尾 commit 在本回報填完後。
- 沒有合併、push 或發版。

### 遭遇問題

- 新測試第一次跑時有 1 項失敗，原因是測試本身漏了清掉第一輪的讀檔紀錄，程式沒有問題；補上 `takeRootReads()` 後通過。

### 後續建議

- （低優先，選做）`_backlog.md` 補優先級時讀的 PLAN 檔，如果 `linkPath` 沒有子目錄（就在根目錄），也可以從同一份列表取 stamp，每輪再少「優先級是 Unknown 的 PLAN 數」次 stat。本單沒有做，因為不在工單列的四個檔裡。

### 互動紀錄

- [13:14] 開工；`CT_MODE=yolo`，執行期間沒有向塔台提問。

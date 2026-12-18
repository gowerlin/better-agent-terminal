---
schema_version: 1
schema_kind: workorder
id: T1141
title: "PLAN-077 W5：指揮塔與待辦分頁重讀時，以 `fs:stat` 的 mtime / size 跳過沒變的 CT 檔（遠端省流量）"
type: implementation
status: DONE
repo: better-agent-terminal
priority: P3
sizing: M
isolation: worktree
created_at: "2026-12-18T10:07:19+08:00"
started_at: "2026-12-18T10:29:43+08:00"
updated_at: "2026-12-18T10:44:05+08:00"
completed_at: "2026-12-18T10:44:05+08:00"
session_ids:
  - "6deb1b26-335f-4362-aec1-86f40032e112"
depends_on: [T1139]
related:
  - "PLAN-077；T1137 回報區〈調查結論〉3（`reloadAll` 成本由熱區工單張數決定）、〈PoC 量測〉D / E、〈建議下一步〉W5；U-227：B（D945）"
affects_files:
  - src/components/ControlTowerPanel.tsx
  - src/components/inbox/InboxDataSource.tsx
  - src/components/DecisionsView.tsx
  - src/types/decision-log.ts
  - src/components/__tests__/**
  - docs/agent-guide/ct-tower-overview.md
  - docs/agent-guide/tower-inbox.md
  - CLAUDE.md
  - _ct-workorders/T1141-ct-reload-skip-unchanged.md
renew_count: 0
worker_question_timeout: 30
interaction:
  mode_hint: yolo
  interactive: false
  intervention_type: context-dependent
memory_overrides:
  - "🔴 依賴 T1139：本單在合併工單 T1145（T1139 / T1140 / T1142 / T1143）合進 `main` 之後才派；base 必須含 T1139 的讀檔上限參數與 T1140 的封存詳情讀取。"
  - "🔴 結果不得改變：跳過與不跳過時，畫面顯示的資料必須相同。mtime 與 size 都相同才跳過；`fs:stat` 失敗、檔案不見、上一次讀取是錯誤時一律重讀。手動 ↻ 一律全部重讀。快取只在記憶體，換工作區 / 關面板清掉。"
  - "🔴 不新增 IPC：只用既有 `fs:stat` / `fs:readFile` / `fs:readdir`（proxied）。舊 bat-server 的 `fs:stat` 回傳形狀若不同，回退成照舊重讀。"
  - "🔴 公開 repo（D176）：回報區與 commit 不寫家目錄（寫 `<使用者資料夾>`）、其他專案真名。不 push、不發版。"
  - "🔴 yolo：問題依 ct-exec § Questions For Tower 問塔台，不問使用者。"
---

# T1141 — CT 檔重讀時跳過沒變的檔（PLAN-077 W5）

## 背景

T1137 量到：`fs.watch` 觸發的整輪重讀（`ControlTowerPanel.tsx` `reloadAll`，待辦分頁 `InboxDataSource.tsx` 也逐張讀工單）成本主要由熱區工單張數決定（533 張 148 ms、1,000 張 295 ms）；遠端工作區每次重讀都把全部熱區工單（本 repo 約 9.4 MB）重新傳一次。塔台每回合都寫檔，大部分工單其實沒變。

## 任務

1. 在指揮塔與待辦分頁的重讀路徑，先 `fs:stat` 比對上一次讀取時的 mtime / size，沒變就沿用上一次的解析結果，有變才 `fs:readFile` 重新解析。兩邊共用同一個小工具（唯一實作），不要各寫一份。
2. 測試：沒變的檔不呼叫 `fs:readFile`、變了的檔會重讀、stat 失敗 / 上次錯誤會重讀、手動 ↻ 全部重讀、畫面資料與全讀一致。
3. 量測：用 T1137 的 harness 方式（分支 `ct/T1137` 的 `experiments/read-limit-eval/`）比較 533 張工單時一輪重讀的耗時與讀取位元組數（本機；遠端做不到就以 localhost WSS 近似並寫明）。
4. 一併處理兩個收尾（D952）：
   - T1140 的封存決策詳情讀取（`DecisionsView.tsx` `useArchivedDecisionDetail`）改帶 T1139 的 CT 讀取上限（`src/lib/file-read-limit.ts` 的常數，與 `readCtFile` 同一個 options），測試補一項；
   - `docs/agent-guide/ct-tower-overview.md` 合併後過時的兩句（T1145 回報〈後續〉）：「讀檔上限」節最後一行「分批顯示是 PLAN-077 W3，不在本單」、「決策頁」節「T1139 前沒有 CT 讀取上限參數，照現行呼叫」，改成合併後的現況；
   - CLAUDE.md「Terminal Server 存活判定與 recovery」節「被中斷的 agent 分頁」一點補一句 T1143（BUG-282：一鍵恢復的分頁在 SessionStart 前先記暫定 session id，只在 main 記憶體，唯一實作 `ClaudeSessionPersistence`）。
5. docs：`ct-tower-overview.md` / `tower-inbox.md` 補一句；CLAUDE.md「指揮塔總覽」節加一句唯一實作位置。
6. commit 到 `ct/T1141`。

## 驗證

- `npm run typecheck` = 0、`npx vite build` 成功；新測試＋指揮塔 / 待辦分頁既有測試全過。
- 實機（隔離實例，不碰使用者正在用的 BAT）：改一張工單後指揮塔與待辦分頁都更新；沒改的檔不重讀（以 debug 日誌或測試鉤子確認）。
- 回報區寫 `base_sha` / `validated_sha` / `head_sha` 與量測數字；結束後沒有殘留程序。

---

## 回報區

> 以下由 sub-session 填寫，請勿在指揮塔 session 中編輯

### 完成狀態

- **狀態**：DONE
- **完成時間**：2026-12-18 10:43 (UTC+8)
- **session_id**：6deb1b26-335f-4362-aec1-86f40032e112

### 一句話結論

指揮塔與待辦分頁重讀時，先 `fs:stat` 比對 mtime / size，沒變的檔沿用上一次的結果，兩邊共用唯一實作 `src/lib/ct-read-cache.ts`。533 張工單一輪重讀，Electron IPC 從 151.6 ms／9.57 MB 降到 12.8 ms／0 B（沒變），改 1 張工單加狀態檔時是 12.2 ms／52.7 KB。

### 落地檢查

- PASS。C-0：`repo` = `better-agent-terminal`，`basename "$CT_HOME"` = `better-agent-terminal`。C-1：工單在 `$CT_HOME/_ct-workorders/` 下。
  C-3：前 5 項（`ControlTowerPanel.tsx`、`InboxDataSource.tsx`、`DecisionsView.tsx`、`decision-log.ts`、`ct-tower-overview.md`）都存在。C-2：工單沒有 `branch` 欄位。
- `CT_HOME` 已設；`CT_WORKTREE_BRANCH` = `ct/T1141`；`BAT_WORKSPACE_ID` = `cc0afc4a-57e9-4f41-b2ed-a2d8bac9e36b`（只記錄）。`CT_MODE` = `yolo`、`CT_INTERACTIVE` = `0`。

### SHA

- `branch`：`ct/T1141`
- `base_sha`：`f95831a6c17b0d50c92aca4e93f90ca7fe2ae050`（含 T1145 合併的 T1139 / T1140 / T1142 / T1143）
- `validated_sha`：`ff540deafc0e45061f72c9e8c93befc4bab8eb7a`
- `head_sha`：`ff540deafc0e45061f72c9e8c93befc4bab8eb7a`（先 commit，之後在同一個 commit 上跑全部驗證關卡）

### 做了什麼

1. **共用小工具**：`src/lib/ct-read-cache.ts`（`CtReadCache`、`cachedRead`、`cachedReadMany`、`fileStampOf`）。
   - 讀檔前先 `fs:stat`，stamp 在讀取**之前**取。`mtimeMs` 與 `size` 都等於上次的值才沿用上次結果；工單沿用的是 `parseWorkOrder` 的解析結果，其他檔沿用讀到的內容。
   - `fs:stat` 丟例外、回 `null`、或回傳形狀不是 `{ mtimeMs: number, size: number }`（舊 bat-server 回退）→ 照舊讀，且不留結果。
   - 上次讀取是錯誤或檔案不見 → 下一輪照舊讀。
   - `clear()` 會丟掉全部結果；`clear()` 之前就開始的讀取，不會把結果放回快取。
   - 檔案離開目錄 → 丟掉該檔的結果（`retain`）。
   - 工單一次最多 8 個並行 stat／讀（原本逐張依序）；結果依檔名順序處理，去重與排序不變。
   - 每輪記一行 `[ct-read-cache] panel|inbox orders: N unchanged, M read`，只有數字。
2. **指揮塔接線**（`ControlTowerPanel.tsx`）：
   - 熱區工單、`_bug-tracker.md`、`_backlog.md`（含補優先級讀的 PLAN 檔）、`_decision-log.md`、`_tower-state.md`、`_tower-config.yaml`、epics、sprint-status 都經快取。
   - `readCacheFor(folder)` 只把快取給目前顯示的工作區；舊工作區的讀取拿不到快取，切換工作區時丟掉舊的。
   - 面板隱藏時 `clear()`；↻（`forceRefresh`）先 `clear()` 再 `reloadAll`。
   - 封存區（含封存才讀）不經快取。
3. **待辦分頁接線**（`InboxDataSource.tsx`）：
   - `loadInboxFiles(folder, { cache })` 的四個狀態檔與每張工單都經快取。
   - `InboxDataSource` 與 `InboxStateSource` 在各自的 effect 裡建快取，換資料夾或卸載就沒有。
   - 分頁的 ↻（`InboxPanel.refresh`，不在本單範圍、沒改）呼叫 `loadInboxFiles` 時不帶快取，所以會全部重讀。
4. **D952 收尾**：
   - `DecisionsView.tsx` 的 `useArchivedDecisionDetail` 讀封存檔時改帶 `{ maxBytes: CT_FILE_READ_LIMIT_BYTES }`，與 `readCtFile` 同一個 options；`decisions-view-batched-t1140.test.tsx` 補上這項斷言。
   - `ct-tower-overview.md` 合併後過時的兩句已改成現況，並一併改了「已知限制」裡同類的「T1139 前 512 KiB」。
   - CLAUDE.md「被中斷的 agent 分頁」補 T1143 一句。
5. **docs**：
   - `ct-tower-overview.md` 新增「重讀時跳過沒變的檔（PLAN-077 W5 / T1141）」節，內容含規則、日誌、行為變化、實測表、已知限制；必守規則、唯一實作表、R5、驗證清單也一起補上。
   - `tower-inbox.md` 補一句，並更新唯一實作表。
   - CLAUDE.md「指揮塔總覽」節加一點唯一實作位置與必守規則。

### 修改的檔案

- `src/lib/ct-read-cache.ts`（新）
- `src/components/ControlTowerPanel.tsx`、`src/components/inbox/InboxDataSource.tsx`、`src/components/DecisionsView.tsx`
- `src/components/__tests__/ct-reload-skip-unchanged-t1141.test.tsx`（新，11 個測試）
- `src/components/__tests__/decisions-view-batched-t1140.test.tsx`、`tower-overview.test.tsx`、`tower-config-edit-dialog.test.tsx`
- `docs/agent-guide/ct-tower-overview.md`、`docs/agent-guide/tower-inbox.md`、`CLAUDE.md`

### 驗證

| 關卡 | 結果 |
|---|---|
| `npm run typecheck` | 0（在 `ff540dea` 上） |
| `npm run typecheck:electron` | 0（沒改 electron/，順手確認） |
| `npx vite build` | 成功（exit 0） |
| 新測試＋指揮塔 / 待辦分頁既有測試（`ct-reload-skip-unchanged-t1141`、`control-tower-panel-*`、`ct-card-tooltip-frontmatter-t0998`、`ct-read-limit-t1139`、`decisions-view-batched-t1140`、`tower-overview`、`tower-config-edit-dialog`、`inbox-*`、`deliverables-t1113`） | 28 檔 306 個測試全過 |
| `npm run test:unit`（全部） | 659 檔通過、2 檔跳過；11,771 個測試通過、44 個跳過，exit 0 |
| 實機（隔離實例，`launchIsolated`，在 `ff540dea` 同內容的 build 上；暫時 spec 跑完即刪、不 commit） | 暫存資料夾工作區有 30 張工單和契約 2 的狀態檔，指揮塔與待辦分頁同時開著。<br>• 只寫入一個非工單檔：日誌為 `panel orders: 30 unchanged, 0 read`、`inbox orders: 30 unchanged, 0 read`。<br>• 改 1 張工單（標題＋DONE→PENDING）：指揮塔顯示新標題，日誌為 `panel orders: 29 unchanged, 1 read`、`inbox orders: 29 unchanged, 1 read`，待辦分頁數量列為「工單 1」。<br>• 按 ↻：`panel orders: 0 unchanged, 30 read`。<br>• 收尾：Terminal Server 已結束（`alive after teardown: false`），runtime userData 已刪 |

新測試涵蓋工單第 2 點：
- 沒變的檔不呼叫 `fs:readFile`；mtime 或 size 任一不同就重讀。
- stat 失敗、回 `null`、形狀不符時一律讀且不留結果；上次是錯誤的下一輪重讀。
- `clear()` 期間仍在進行的讀取，不會把結果放回快取；不同 kind 的結果分開存，離開目錄的檔會被丟掉。
- 面板收到 `fs:changed` 時只讀變更的檔；↻ 會全讀；刪除的工單會離開清單；仍讀不到的檔每輪都重讀。
- 「畫面資料與全讀一致」：同一個情境分別在 stat 真實、stat 回 `null`（全讀）、舊 server 形狀、沒有 stat handler 四種情況下跑，四者的工單列完全相同。
- 待辦分頁的 `loadInboxFiles` 帶快取時，結果與不帶快取全讀的結果 `toEqual`；`InboxDataSource` 在連續的 `fs:changed` 之間保留快取。

### 量測（T1137 的 harness 方式）

- **方法**：用分支 `ct/T1137` 的 `experiments/read-limit-eval/gen.mjs` 產生合成工作區 `ws-533wo-1300x70-state0.035`（533 張工單、決策日誌 1,300 列、狀態檔 35 KB）。
  - **Electron 45.2.1**：比照 T1137 `harness/` 的小 app（不是 BAT），註冊 BAT `fs:readdir` / `fs:readFile` / `fs:stat` 的複本，在 main 計算讀到的位元組；renderer 打包 BAT 真的 `CtReadCache` 與解析器。
  - **遠端近似**：比照 `bench-wss.mjs`，用 localhost `wss://`（自簽憑證）以 invoke / invoke-result frame 跑同樣幾輪，並計算回應 frame 的位元組。
  - **一輪的內容**：readdir＋每張工單＋決策日誌＋狀態檔（同 T1137 的 D）；暖身 1 次，再跑 7 次取中位數。
  - 量測腳本放在 Worker 的 scratchpad，沒有進 repo（不在 `affects_files`）。平台：本機 Windows 11、Node v26.15.0，2026-12-18 10:3x 同一時段。

| 情境 | Electron IPC | `fs:readFile` 讀到 | localhost WSS | WSS 回應 frame 合計 |
|---|---|---|---|---|
| 修改前（每張依序讀） | 151.6 ms（149.3～157.4） | 535 檔／9,570,240 B | 144.8 ms | 9,772,770 B |
| 修改後，第一輪（空快取：stat＋讀全部，8 個並行） | 58.7 ms | 535 檔／9,570,240 B，另 535 次 stat | 119.0 ms | 9,821,294 B |
| 修改後，沒有檔案變更 | 12.8 ms | 0 | 14.8 ms | 161,981 B（535 次 stat） |
| 修改後，1 張工單＋狀態檔變更 | 12.2 ms | 2 檔／52,731 B | 14.1 ms | 215,566 B |

- 〔實測〕修改前的數字（151.6 ms）與 T1137 的 147.5 ms 同一個量級，表示方法一致。
- 〔推論〕真實網路還要再加每次呼叫的延遲，以及「位元組 ÷ 頻寬」：
  - 修改前：535 次依序往返，加上約 9.8 MB 傳輸。
  - 修改後：stat 以 8 個並行，約 67 批往返，加上數十 KB 傳輸。

### 偏差與決定

- **新增檔 `src/lib/ct-read-cache.ts` 不在 `affects_files`**：任務第 1 點要求兩邊共用同一個小工具（唯一實作），而原本列出的檔都不適合放共用工具（放進 `ControlTowerPanel.tsx` 會讓待辦分頁依賴整個面板模組），所以新增一個 lib 檔；沒有問塔台（範圍內、猜錯不會造成重工）。測試放在 `affects_files` 內的 `src/components/__tests__/`。
- **改了兩個既有測試的 `fs:stat` mock**：`tower-overview.test.tsx`、`tower-config-edit-dialog.test.tsx` 原本用固定的 `{ mtimeMs, size: 1 }`，內容改了 stamp 也不變，與真實磁碟不符，加快取後 3 個測試失敗。改成內容一改 mtime 就變、size 等於內容長度（`diskStat`）之後，斷言一行都沒改就全過。
- **並行讀取**：熱區工單從逐張依序改成 8 個並行，讓「只 stat」的那一輪在遠端也快。結果依檔名順序處理，去重與排序結果不變（有測試比對）。
- **行為變化**：drift 遙測（`ctDrift.log`，T0348）只在工單重新解析時送，也就是檔案每變更一次送一次，不再每輪重送。
- **不存在的檔**（sprint-status 候選、epics、`_backlog.md` 不存在時）每輪仍會問一次（依規則「檔案不見一律重讀」）；這些都是錯誤回應，沒有內容。
- CLAUDE.md 為 124,346 字（< 150k；本單只加兩句必要內容）。

### 遭遇問題

- 無阻塞。worktree 沒有 `node_modules`，以 `npm ci --ignore-scripts` 安裝；Electron binary 以 `node node_modules/electron/install.js` 下載（量測與隔離實例需要）。

### 結束後的程序

- 量測用的 Electron app、隔離 BAT 實例、Terminal Server 都已結束；`tasklist` 只看到使用者自己的 `BetterAgentTerminal.exe`（沒有碰）。暫時 spec 已刪除；`git -C "$CT_WORKTREE" status --porcelain` 為空。

### 後續

- 指揮塔與待辦分頁各有一份快取，各自 stat、不共用結果。要再省可以共用，但兩邊生命週期不同，不建議為此改架構。
- 已知限制：mtime 與 size 都沒變的改寫不會被看到（同一毫秒寫入同長度的不同內容，或工具刻意還原 mtime），需要按 ↻；已寫進 docs。

### 互動紀錄

- 無（yolo；沒有向塔台提問，執行中沒有讀到塔台補充）。

### Commit

- 產品：`ff540dea`（`ct/T1141`）— feat: skip unchanged CT files on re-read (T1141, PLAN-077 W5)
- 工單：主 checkout，`git commit --only` 只含本工單檔。未 push。

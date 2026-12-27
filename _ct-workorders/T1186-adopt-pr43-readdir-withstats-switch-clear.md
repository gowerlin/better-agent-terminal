---
schema_version: 1
schema_kind: workorder
id: T1186
title: "參考 PR #43：`fs:readdir` 選用 `{ withStats }` 一次帶回 `mtimeMs` / `size`（`CtReadCache` 少打 `fs:stat`）＋切換工作區時同步清空指揮塔畫面（防殘影最小版）"
type: implementation
status: DONE
created_at: "2026-12-27T18:49:56+08:00"
started_at: "2026-12-27T19:36:16+08:00"
updated_at: "2026-12-27T19:47:19+08:00"
completed_at: "2026-12-27T19:47:19+08:00"
session_ids:
  - "a63575b0-a861-46ac-a066-fcd6dd6c68c7"
repo: better-agent-terminal
priority: P3
sizing: M
isolation: worktree
depends_on:
  - T1185
related:
  - "U-281：B（D1101）；T1183〈#43 功能塊與不變式檢查〉③ / ①、〈建議與拆單〉第 3、4 點"
  - "GitHub PR #43 head `0b862cf5212ebd73a36c4538d50b7970dc3c0de1`（參考：`electron/handlers/fs.ts`、`preload.ts`、`types/file.ts`、`electron.d.ts`、`ct-read-cache.ts` 的 `knownStamp(s)` / `stampsFromReaddirEntries`、`electron/__tests__/fs-readdir-with-stats.test.ts`、`ct-workspace-switch-perf.test.tsx` 測試 1）"
  - "CLAUDE.md「指揮塔總覽」節（T1141 `CtReadCache`、T1139 讀檔上限）、「右側欄「待辦」分頁」節；`docs/agent-guide/ct-tower-overview.md`「重讀時跳過沒變的檔（T1141）」"
  - "依序：T1185 先（同改 CLAUDE.md，D1067）；T1187（共用快取）在本單之後"
affects_files:
  - electron/handlers/fs.ts
  - electron/preload.ts
  - src/types/file.ts
  - src/types/electron.d.ts
  - src/lib/ct-read-cache.ts
  - src/components/ControlTowerPanel.tsx
  - src/components/inbox/InboxDataSource.tsx
  - electron/__tests__/fs-readdir-with-stats.test.ts
  - src/lib/__tests__/
  - src/components/__tests__/
  - CLAUDE.md
  - docs/agent-guide/ct-tower-overview.md
  - _ct-workorders/T1186-adopt-pr43-readdir-withstats-switch-clear.md
renew_count: 0
worker_question_timeout: 30
interaction:
  mode_hint: yolo
  interactive: false
  intervention_type: context-dependent
memory_overrides:
  - "🔴 範圍只有 PR #43 的 ③ 與 ① 的最小版；② 跨工作區共用快取、快照、in-flight 去重、④ 分頁、⑤ archive 橫幅**都不做**（② 是 T1187）。可 `git fetch origin pull/43/head` 參考，不 cherry-pick 整個 commit；新寫或改寫的 commit 訊息註明參考 PR #43。"
  - "🔴 ③ `withStats`：`fs:readdir(dirPath, { withStats?: boolean })`，主機端以固定併發上限並行 stat，每個子項目各自 catch（消失的檔不帶 stats），整體例外照舊回 `[]`；只多回 `mtimeMs` / `size`、不回內容；沿用 `isPathAllowed`。preload 只有傳 options 時才多送參數（其他呼叫者送出的內容逐字不變）。舊 bat-server 忽略參數 → 回傳沒有 stats → `CtReadCache` 照舊逐檔 `fs:stat`（要有測試）。不新增 channel、不改 `PROXIED_CHANNELS` / `HELPER_CHANNEL_ROLES`；path-aware 只轉第一個字串參數（`first-string`），結果的 `path` 轉換照舊。指揮塔與待辦的熱區 readdir 帶 `{ withStats: true }`。"
  - "🔴 T1141 規則不變：stamp 在讀取前取得；stat（或 readdir 帶回的 stamp）失敗 / 形狀不符 / 檔案不見 / 上次是錯誤 → 重讀；↻ 一律全部重讀；只在記憶體；換工作區 / 面板隱藏 / 待辦資料來源卸載時清掉（本單不改這條，T1187 才改）。T1139 讀檔上限不變。"
  - "🔴 ① 最小版：工作區切換時，在同一次 render（不等非同步讀取）就把指揮塔的工單 / dashboard / 總覽等顯示狀態清空並顯示載入中，不再短暫顯示上一個工作區的資料；`orderBaselineRef` 重設（延續 BUG-127，回切時不誤報完成通知）。不做快照（T1187）。"
  - "測試：`withStats` 預設相容、帶回欄位、子項目 stat 失敗、整體失敗、舊 server（無 stats）fallback；`CtReadCache` 用 readdir stamp 時跳過 `fs:stat`、stamp 形狀不符時仍 stat；切換工作區時舊資料不出現（可參考 PR 測試 1）。效能：在合成工作區（T1137 / T1141 的做法）量一次本機「沒有檔案變更」一輪的耗時與 IPC 次數，修改前後對照；量不到就寫未量測。"
  - "文件：CLAUDE.md「指揮塔總覽」節只加一句（`withStats`、唯一實作），總長 ≤ 100,000 字元（以 UTF-8 字元數計），要加就同時精簡同一節；`ct-tower-overview.md`「重讀時跳過沒變的檔」補 `withStats` 與 fallback、切換清空。"
  - "驗證：`npm run typecheck` = 0、`npm run typecheck:electron` = 0、`npm run test:unit` 全套、`npx vite build`。yolo：問題依 ct-exec § Questions For Tower 問塔台。公開 repo（D176）：貢獻者寫「PR 提出者」。Git：只 commit `affects_files` 列的檔（`__tests__/` 指新增或修改的測試檔）；不 push、不對 GitHub 寫入。"
---

# T1186 — 參考 PR #43：`fs:readdir` `withStats`＋切換工作區清空

## 元資料

- **工單編號**：T1186
- **類型**：implementation
- **狀態**：DONE
- **優先級**：P3
- **建立時間**：2026-12-27 18:49 (UTC+8)

## 背景

外部 PR #43 改善指揮塔在大量工單時切換工作區的效能。T1183 評估後拆開處理：③ `fs:readdir` `withStats`（向後相容、遠端收益最大）直接採用；① 切換防殘影先做同步清空的最小版；② 共用快取另開 T1187。

## 任務

1. ③ `withStats`（memory_overrides 第 2、3 點）。
2. ① 切換清空最小版（第 4 點）。
3. 測試與量測（第 5 點）、文件（第 6 點）、驗證（第 7 點）。

## 驗收條件

- 舊 bat-server fallback 有測試；T1141 / T1139 既有測試不改且通過。
- 切換工作區時不出現上一個工作區的工單（測試）。
- typecheck 0 / 0、`test:unit` 全套過、vite build 過；CLAUDE.md ≤ 100,000 字元。

## 回報區

### 完成狀態

- **狀態**：DONE
- **完成時間**：2026-12-27T19:47:19+08:00
- **session_id**：a63575b0-a861-46ac-a066-fcd6dd6c68c7
- **branch**：`ct/T1186`
- **base_sha**：`9a1a803f06d90917f9457a59041b759397eccf68`
- **validated_sha**：`0e89d0aba80b1c88c25e19fa52caf62b495032b5`
- **head_sha**：`0e89d0aba80b1c88c25e19fa52caf62b495032b5`（= validated_sha；驗證在 commit 後於 HEAD 重跑）

### 落點檢查

- 結果：PASS
- C-0：工單 `repo` = `better-agent-terminal`，`basename "$CT_HOME"` = `better-agent-terminal` → PASS
- C-1：工單在 `$CT_HOME/_ct-workorders/` 之下 → PASS
- C-3：抽查 `electron/handlers/fs.ts`、`electron/preload.ts`、`src/types/file.ts`、`src/types/electron.d.ts`、`src/lib/ct-read-cache.ts` 皆存在 → PASS
- C-2：工單無 `branch` 欄位，不適用
- 證據：`CT_HOME` = `D:\ForgejoGit\@Gower_Labs\BMad-Guide\better-agent-terminal\better-agent-terminal`、`CT_WORKTREE_BRANCH` = `ct/T1186`、`CT_MODE` = `yolo`、`CT_INTERACTIVE` = `0`、`CT_RUN_MODE` 未設、`BAT_WORKSPACE_ID` = `8f9f46c0-94d8-40b7-88b4-731e5fd88bbf`
- 依賴：worktree 沒有 `node_modules`，依專案慣例跑 `npm ci`（exit 0）後才驗證。

### 結果摘要

1. **③ `withStats`**：`fs:readdir(dirPath, options?)` 認得 `{ withStats: true }`（只有 `=== true` 才算），主機端 `addReaddirStats` 以 `FS_READDIR_STAT_CONCURRENCY` = 16 並行 stat，替**檔案**加 `mtimeMs` / `size`（目錄不加；單檔 stat 失敗 = 該筆沒有 stats；整體例外照舊回 `[]`；沿用 `isPathAllowed`；只有中繼資料）。不帶參數的回傳逐字不變（測試釘住鍵集合）。preload 只有傳 options 才送第二個參數。沒有新增 channel、沒改 `PROXIED_CHANNELS` / `HELPER_CHANNEL_ROLES` / path-aware 規則（`first-string`；結果的 `path` 照舊轉換、`mtimeMs` / `size` 原樣保留，有測試）。
2. **`CtReadCache`**：新增 `stampsFromReaddirEntries`；`read(…, knownStamp)` / `cachedRead(…, knownStamp)` / `cachedReadMany(…, knownStamps)`——可用的 stamp 取代 `fs:stat`，沒有或形狀不符 → 照舊 `fs:stat`。T1141 規則（讀前取 stamp、失敗 / 形狀不符 / 不見 / 上次錯誤 → 重讀、↻ 全讀、只在記憶體、切換 / 隱藏 / 卸載清掉）都沒改。
3. **呼叫端**：指揮塔 `loadWorkOrders` 與待辦 `loadInboxFiles` 的熱區 readdir 帶 `{ withStats: true }`；待辦另以檔名從同一列表取 `_tower-state.md` / `_bug-tracker.md` / `_backlog.md` / `_tower-config.yaml` 的 stamp（路徑分隔字元與列表不同，所以以檔名對）。指揮塔的這幾個根目錄檔各自讀取，照舊 `fs:stat`；封存區 readdir 不帶參數。
4. **① 切換清空最小版**：`ControlTowerPanel` 以 `shownFolder` state 在工作區改變的**同一次 render** 清空工單 / 讀取錯誤 / sprint / BUG / Backlog / 決策 / BMad / 封存資料 / 總覽輸入，`loading` 設真（下次載入結束它，面板隱藏時也一樣），`orderBaselineRef` 重設。原本清總覽輸入的 `useEffect` 併進這段（行為只是提早到同一次 render）。封存勾選、目前頁籤等使用者選擇不動。沒做快照（T1187）。
5. **文件**：CLAUDE.md「指揮塔總覽」節的 T1141 句改寫為含 `withStats` 與唯一實作位置，並精簡同節兩句（「自動更新」一詞、最後一行改「完整說明：」）；總長 **100,000** 字元（UTF-8 字元數，= 上限）。`docs/agent-guide/ct-tower-overview.md`「重讀時跳過沒變的檔」補 `withStats`、fallback、切換清空與實測表，已知限制補一句。

### 修改檔案

- `electron/handlers/fs.ts`、`electron/preload.ts`、`src/types/file.ts`、`src/types/electron.d.ts`
- `src/lib/ct-read-cache.ts`、`src/components/ControlTowerPanel.tsx`、`src/components/inbox/InboxDataSource.tsx`
- 新增測試：`electron/__tests__/fs-readdir-with-stats.test.ts`（7）、`src/components/__tests__/ct-readdir-withstats-t1186.test.tsx`（9）
- `CLAUDE.md`、`docs/agent-guide/ct-tower-overview.md`

### 驗證

- 原始碼 / 文件：CLAUDE.md 100,000 字元（≤ 100,000）；讀 CLAUDE.md 的 11 個測試檔 438 項通過。
- `npm run typecheck` = 0、`npm run typecheck:electron` = 0（於 `0e89d0ab`）。
- `npm run test:unit`：706 檔通過、2 檔略過；12,382 項通過、44 項略過（於 `0e89d0ab`）。T1141（`ct-reload-skip-unchanged-t1141.test.tsx`）、T1139（`ct-read-limit-t1139.test.tsx`、`fs-read-limit-t1139.test.ts`）既有測試未改且通過。
- `npx vite build`：exit 0（於 `0e89d0ab`）。
- 新測試涵蓋：`withStats` 預設相容（無 stats 鍵）、其他選項值被忽略、帶回欄位且目錄沒有、子項目 stat 失敗、整體失敗 / 路徑不允許回 `[]`、並行上限、遠端路徑轉換保留參數與欄位；`CtReadCache` 用 readdir stamp 跳過 `fs:stat`、stamp 形狀不符 / 沒有時仍 stat；指揮塔與待辦在舊 server（無 stats）逐檔 `fs:stat`、畫面 / 資料相同；切換工作區同一次 render 不出現上一個工作區的工單（反向檢查：暫時停用清空區塊，此測試失敗；還原後通過）、回切不報離開期間的狀態變化。
- 執行期 smoke（實際 Electron 視窗）：未做；測試環境沒有 Electron renderer。

### 效能量測

本機 Windows 11，合成工作區（533 張工單各約 18 KB＋狀態檔 35 KB＋決策日誌 91 KB，暫時目錄）；「沒有檔案變更」一輪 = 列目錄＋每檔 stamp（T1141 快取在讀檔前要做的事）；暖身 1 次後 7 次中位數；同一次執行量新舊兩種呼叫方式。量測檔是暫時檔，已刪除、未 commit。

| 情境 | 主機 handler 直接呼叫 | localhost WSS（headless bat-server harness） | 呼叫次數 |
|---|---|---|---|
| 修改前：`fs:readdir` ＋ 535 次 `fs:stat`（8 並行） | 4.3 ms | 13.0 ms | 536 |
| 修改後：`fs:readdir(dir, { withStats: true })` | 2.8 ms | 3.5 ms | 1 |

回應總量相近（約 103 KiB）。本機 Electron IPC 未量測（沒有 Electron renderer 環境）。〔推論〕遠端每輪省約 67 批 stat 往返，指揮塔與待辦各一份。

### 相關通過案例判定

- 工單沒有〈相關通過案例〉段落，不適用。

### Commit

- 產品：`0e89d0ab`（`ct/T1186`，worktree），訊息註明參考 PR #43。
- 工單：本次收尾 commit 於 `$CT_HOME`（只含本工單檔）。
- 未 push、未對 GitHub 寫入（只 `git fetch origin pull/43/head` 到本機 ref `refs/ct-ref/pr43` 參考，未 cherry-pick）。

### 偏離與注意

- CLAUDE.md 開工時已是 99,994 字元，加一句必須同時精簡同節；結果剛好 100,000，之後任何增加都要先精簡。
- 指揮塔的 `_bug-tracker.md` / `_backlog.md` / `_decision-log.md` / `_tower-state.md` 各由自己的 loader 讀，不經熱區列表，所以這幾檔仍各 `fs:stat` 一次（每輪 4～6 次）；要省掉需要改 loader 結構，留給 T1187 一起考慮。
- 切換清空在面板隱藏時也會把 `loading` 設真；面板顯示後第一次載入結束它（沒有工作區時設假）。

### 遭遇問題

- 無。

### 互動紀錄

- [19:36] 開工；yolo、無提問。

### 後續建議

- T1187（共用快取）可一併讓指揮塔根目錄檔（`_bug-tracker.md` 等）沿用熱區列表的 stamp。
- 本機 Electron IPC 的耗時可在 T1187 實機時一起量。

## 塔台收單補記（2026-12-27 19:51 (UTC+8)，D1108）

- 核對：`ct/T1186` 一個 commit `0e89d0ab` = `validated_sha`；11 檔都在 `affects_files`；`bat_worktree_status` `outOfScopeFiles` []、`conflicts` []、`dirty` []；main 自 base `9a1a803f` 只動 `_ct-workorders/**` → 直接合併判準五條成立（模式 ①）。
- 驗證：typecheck 0 / 0、`test:unit` 706 檔過、vite build 過；T1141 / T1139 既有測試未改且通過；切換清空的測試有反向檢查（停用清空區塊時失敗）。不帶參數的 `fs:readdir` 回傳鍵集合有測試釘住。
- 效能（合成 533 張，「沒有檔案變更」一輪）：主機直接 4.3 → 2.8 ms；localhost WSS 13.0 → 3.5 ms；呼叫 536 → 1 次。本機 Electron IPC 未量測。
- 🔴 CLAUDE.md 合併後 100,000 字元（= 上限）：T1187 改 CLAUDE.md 時必須先精簡，已寫進 T1187。
- 交給 T1187：指揮塔根目錄檔（`_bug-tracker.md` 等）沿用熱區列表的 stamp（Worker 建議）。
- 合併：非 yolo → 斷點 E，ff 交使用者確認（U-284）。

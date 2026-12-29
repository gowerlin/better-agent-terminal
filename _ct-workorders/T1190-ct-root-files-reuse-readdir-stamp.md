---
schema_version: 1
schema_kind: workorder
id: T1190
title: "指揮塔根目錄檔（`_bug-tracker.md`、`_backlog.md`、`_decision-log.md`、`_tower-state.md`）沿用同一輪 `readdir { withStats: true }` 的 stamp，省掉每輪 `fs:stat`（T1187 選做）"
type: implementation
status: IN_PROGRESS
created_at: "2026-12-29T13:11:41+08:00"
started_at: "2026-12-29T13:14:23+08:00"
updated_at: "2026-12-29T13:14:23+08:00"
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
- **狀態**：IN_PROGRESS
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

（Worker 填寫）

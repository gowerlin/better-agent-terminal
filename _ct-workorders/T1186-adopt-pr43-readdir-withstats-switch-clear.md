---
schema_version: 1
schema_kind: workorder
id: T1186
title: "參考 PR #43：`fs:readdir` 選用 `{ withStats }` 一次帶回 `mtimeMs` / `size`（`CtReadCache` 少打 `fs:stat`）＋切換工作區時同步清空指揮塔畫面（防殘影最小版）"
type: implementation
status: IN_PROGRESS
created_at: "2026-12-27T18:49:56+08:00"
started_at: "2026-12-27T19:36:16+08:00"
updated_at: "2026-12-27T19:36:16+08:00"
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
- **狀態**：IN_PROGRESS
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

（Worker 填寫）

---
schema_version: 1
schema_kind: workorder
id: T1187
title: "參考 PR #43：指揮塔／待辦跨工作區共用讀檔快取（LRU 8 個工作區）＋in-flight 去重＋切換快照；修 T1183 指出的四個缺陷，T1141 規則改為跨工作區保留"
type: implementation
status: PENDING
created_at: "2026-12-27T18:49:56+08:00"
updated_at: "2026-12-27T19:51:22+08:00"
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
- **狀態**：PENDING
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

（Worker 填寫）

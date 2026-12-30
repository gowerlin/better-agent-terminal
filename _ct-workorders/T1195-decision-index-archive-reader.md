---
schema_version: 1
schema_kind: workorder
id: T1195
title: "決策頁合併讀索引封存檔（`_archive/decisions/_decision-index-D<起>-D<迄>.md`），`bat_whoami` 回報 `ctDecisionIndexArchive: 1`；選做：合併標題 `### D<起>～D<迄>` 的詳情（PLAN-080，CT 6.17.0）"
type: implementation
status: IN_PROGRESS
created_at: "2026-12-30T20:12:22+08:00"
started_at: "2026-12-30T20:14:50+08:00"
updated_at: "2026-12-30T20:14:50+08:00"
repo: better-agent-terminal
priority: P2
sizing: M
isolation: worktree
depends_on: []
related:
  - "PLAN-080；BMad-Guide HANDOVER `_ct-workorders/_handover-2026-12-30-decision-log-index-archive.md`（BMad-Guide repo，D1522）；U-289：A（D1124）"
  - "PLAN-077 W2 / T1139（`ctReadLimitBytes` 只給已宣告塔台，本單能力鍵比照）；W3 / W4 T1140（決策頁分頁與封存詳情）；W5 / T1141、T1186、T1187、T1190（stamp 快取與列目錄 stamp）"
  - "CLAUDE.md「指揮塔總覽（T0701，D184）」節「決策頁」「重讀時跳過沒變的檔」、「helper 唯讀查詢 channel（PLAN-047 M1 / T0582）」節 `ctReadLimitBytes`；docs `ct-tower-overview.md`、`helper-query-channels.md`、`bat-mcp-shim.md`"
affects_files:
  - src/types/decision-log.ts
  - src/components/DecisionsView.tsx
  - src/components/ControlTowerPanel.tsx
  - src/lib/ct-read-cache.ts
  - electron/terminal-query-handlers.ts
  - scripts/bat-mcp.mjs
  - src/locales/en.json
  - src/locales/zh-TW.json
  - src/locales/zh-CN.json
  - "src/types/__tests__/** （只限本單新增或更新的測試與 fixture）"
  - "src/components/__tests__/** （只限本單新增或更新的測試）"
  - "src/lib/__tests__/** （只限本單新增或更新的測試）"
  - "electron/__tests__/terminal-query-handlers*.test.ts"
  - scripts/__tests__/bat-mcp.test.mjs
  - docs/agent-guide/ct-tower-overview.md
  - docs/agent-guide/helper-query-channels.md
  - docs/agent-guide/bat-mcp-shim.md
  - CLAUDE.md
  - _ct-workorders/T1195-decision-index-archive-reader.md
renew_count: 0
worker_question_timeout: 30
interaction:
  mode_hint: yolo
  interactive: false
  intervention_type: context-dependent
memory_overrides:
  - "🔴 CT 會寫的格式（BMad-Guide HANDOVER，草案）：索引封存檔 `_ct-workorders/_archive/decisions/_decision-index-D<起>-D<迄>.md`（三位數補零、範圍不重疊）；開頭兩行說明，接著一張 `| ID | 日期 | 決策 | 相關工單 |` 表，倒序，格式規則與熱檔索引表相同（每列 `|` 開頭與結尾、格子內沒有 `|`），沒有詳細紀錄。熱檔 `## 封存` 段多一條連結（例 `- 索引 D001～D1496：[…](_archive/decisions/_decision-index-D001-D1496.md)`）。詳細紀錄封存檔 `_decision-log-D<起>-D<迄>.md` 不變；危害規則的索引列留在熱檔。注意本 repo 熱檔索引表的第三欄標題是「標題」，CT 新檔寫「決策」：兩種欄名都要認。"
  - "🔴 決策頁（唯一實作 `src/types/decision-log.ts` 與 `DecisionsView.tsx`，讀檔在 `ControlTowerPanel.tsx` `loadDecisions`）：載入時從熱檔 `## 封存` 段取出連到索引封存檔的連結（判斷方式由 Worker 定，建議：連結目標檔名以 `_decision-index-` 開頭；路徑解析後必須仍在 `_ct-workorders/` 之下，照 T1140 封存詳情的規則），逐一讀取並解析索引列，與熱檔索引列合成一份清單：依 ID 數字倒序、以 ID 去重（熱檔優先）、筆數徽章與搜尋涵蓋全部。`parseDecisionLog` 對沒有索引封存連結的熱檔，輸出與順序逐字不變（既有測試不改）。"
  - "🔴 讀檔：沿用 CT 讀檔上限（`CT_FILE_READ_LIMIT_BYTES`，`fs:readFile(path, { maxBytes })`）與 `CtReadCache` stamp 規則（T1141 / T1186 / T1187 / T1190）；索引封存檔不在 `_ct-workorders/` 根目錄，stamp 照舊 `fs:stat`。某個索引封存檔讀不到（不存在、太大、讀取錯誤）→ 熱檔的列照常顯示，另顯示一行提示（哪個檔、原因），🔴 不得靜默少列。舊 bat-server（沒有 `maxBytes`）照既有降級。不新增 IPC channel、不寫任何 CT 檔。"
  - "🔴 能力鍵：`terminal:whoami`（`bat_whoami`）在**已宣告的塔台分頁**回 `ctDecisionIndexArchive: 1`（整數，版本 1；其他分頁不回這個鍵），位置與條件比照 `ctReadLimitBytes`（PLAN-077 W2 / T1139）；本機與 headless 共用同一個 handler，所以遠端 bat-server 同版才有。`scripts/bat-mcp.mjs` 的 `bat_whoami` 描述補一句這個鍵的意思（CT 有這個鍵才把索引列搬到索引封存檔；沒有＝舊 BAT）。🔴 其他欄位與不帶這個鍵的舊行為逐字不變。"
  - "選做（做）：`extractDecisionDetail` 認得合併標題 `### D<起>～D<迄> <日期> — <標題>`（全形 `～`，也接受 `-` / `~`），範圍內每個編號展開都看得到該段詳情；單一編號標題的行為不變。"
  - "🔴 效能（要回覆 CT）：以合成的約 265 KB 索引封存檔（約 1,500 列）＋現有熱檔量測決策頁解析與合併時間（vitest 內的計時即可，記錄機器與次數），寫進回報區；若超過 100 ms 在回報區說明原因與建議。DECISIONS_PAGE_SIZE（300）分頁、「顯示更多」與封存詳情規則不變。"
  - "🔴 CLAUDE.md 目前 99,999 字元（上限 100,000）：只在「指揮塔總覽」節的「決策頁」那一點與「helper 唯讀查詢 channel」節 `ctReadLimitBytes` 那一點各補半句（索引封存檔、`ctDecisionIndexArchive`），同一節內精簡等量文字，改完字元數 ≤ 100,000（回報區寫改後字元數）；細節寫進 `docs/agent-guide/ct-tower-overview.md`「決策頁」節、`helper-query-channels.md`、`bat-mcp-shim.md`。平行的 T1196 也會改 CLAUDE.md 別節，合併時處理。"
  - "🔴 驗證：`npm run typecheck` = 0、`npm run typecheck:electron` = 0、`npm run test:unit`（全套；負載逾時的已知檔可單跑重驗並註明）、`npx vite build`。新增測試：有 / 沒有索引封存連結、去重（熱檔優先）、倒序、徽章與搜尋涵蓋封存列、欄名「標題」與「決策」、封存檔讀不到時的提示、路徑在 `_ct-workorders/` 外不讀、stamp 沒變不重讀、whoami 只對已宣告塔台回 `ctDecisionIndexArchive: 1`、合併標題詳情。不需要實機或 UI 實測（聯合驗收另開）。"
  - "🔴 公開 repo（D176）：程式、測試、fixture、回報區、commit 不寫家目錄路徑、客戶名、key；fixture 的決策內容用假文字。Git：只 commit `affects_files` 列的檔，在 `ct/T1195` 分支 commit，不合併、不 push、不發版。"
---

# T1195 — 決策頁合併讀索引封存檔＋`ctDecisionIndexArchive`

## 元資料

- **工單編號**：T1195
- **類型**：implementation
- **狀態**：IN_PROGRESS
- **優先級**：P2
- **對應**：PLAN-080（BMad-Guide HANDOVER，U-289：A，D1124）
- **建立時間**：2026-12-30 20:12 (UTC+8)

## 背景

CT 6.17.0 打算在決策日誌收斂時，把已封存範圍的索引列從熱檔搬到 `_archive/decisions/_decision-index-*.md`，讓熱檔不再隨決策總數一直變大。舊 BAT 的決策頁只讀熱檔索引，CT 一搬清單就靜默變短，所以 CT 要等 BAT 在 `bat_whoami` 回報能力鍵才搬。CT 端計畫是 BMad-Guide PLAN-040；之後 BAT pre 版 → CT 6.17.0-pre.1 → 聯合驗收。

## 任務

1. 依 memory_overrides 實作決策頁合併讀取、能力鍵、選做合併標題。
2. 單元測試與效能量測。
3. 文件（CLAUDE.md 半句＋docs 細節）。
4. 驗證。

## 驗收條件

- [ ] 有索引封存連結時，決策頁清單＝熱檔列＋封存列（倒序、去重熱檔優先），徽章與搜尋涵蓋全部；沒有連結時輸出逐字不變
- [ ] 封存檔讀不到時熱檔列照常顯示並有提示，不靜默少列
- [ ] `bat_whoami` 只在已宣告塔台分頁回 `ctDecisionIndexArchive: 1`，其他欄位不變
- [ ] 合併標題 `### D<起>～D<迄>` 範圍內每個編號看得到詳情
- [ ] typecheck 0 / 0、`test:unit` 全套、vite build 通過；CLAUDE.md ≤ 100,000 字元
- [ ] `git diff --stat` 只有 `affects_files` 的檔
- [ ] 回報區列：實作方式、連結判斷方式、效能數字（265 KB 檔）、給 CT 的回覆三點（鍵名與值、從哪一版、遠端 bat-server）、D176 檢查

---

## 回報區

（Worker 填寫）

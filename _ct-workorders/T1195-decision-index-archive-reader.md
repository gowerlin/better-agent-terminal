---
schema_version: 1
schema_kind: workorder
id: T1195
title: "決策頁合併讀索引封存檔（`_archive/decisions/_decision-index-D<起>-D<迄>.md`），`bat_whoami` 回報 `ctDecisionIndexArchive: 1`；選做：合併標題 `### D<起>～D<迄>` 的詳情（PLAN-080，CT 6.17.0）"
type: implementation
status: DONE
created_at: "2026-12-30T20:12:22+08:00"
started_at: "2026-12-30T20:14:50+08:00"
updated_at: "2026-12-30T20:26:56+08:00"
completed_at: "2026-12-30T20:26:56+08:00"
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
session_ids:
  - "57451021-8193-4086-870c-cfbdd07fa679"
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
- **狀態**：DONE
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

### 完成狀態

- **狀態**：DONE
- **session_id**：57451021-8193-4086-870c-cfbdd07fa679
- **落點檢查**：PASS（C-0 `repo` = `better-agent-terminal`，`basename "$CT_HOME"` = `better-agent-terminal`；C-1 工單在 `$CT_HOME/_ct-workorders/` 下；C-3 `affects_files` 前 5 筆都存在；C-2 無 `branch` 欄位）。`CT_HOME` 已設定、`CT_WORKTREE_BRANCH` = `ct/T1195`、`BAT_WORKSPACE_ID` = `8f9f46c0-94d8-40b7-88b4-731e5fd88bbf`、`CT_MODE` = `yolo`、`CT_INTERACTIVE` = `0`、`CT_RUN_MODE` 未設定
- **branch**：`ct/T1195`
- **base_sha**：`ad8408a61d36420fe9f8c048ae862b6574b99131`
- **validated_sha**：`98be0a5ee0e4b3a69cf99b416b7f14ee14c8b20e`（驗證跑在 base 上未提交的工作樹；驗證後沒有再改任何檔，兩個 commit 的內容與受驗工作樹逐位元相同，`git status --porcelain` 在提交後為空）
- **head_sha**：`98be0a5ee0e4b3a69cf99b416b7f14ee14c8b20e`
- **相依安裝**：worktree 沒有 `node_modules`，先 `npm ci`（exit 0）

### 實作方式

- `src/types/decision-log.ts`
  - `isDecisionIndexArchivePath` / `parseDecisionIndexArchiveLinks`：從熱檔 `## 封存` 段取連結（沿用 T1140 的 `parseDecisionArchiveLinks`：略過 fenced code、`resolveDecisionArchivePath` 解析後必須仍在 `_ct-workorders/` 下），**檔名**以 `_decision-index-` 開頭的才算索引封存檔（資料夾名不算）。
  - `parseDecisionIndexArchive`：只讀表格（第三欄 `決策` 或 `標題` 都認，原本 `parseFromTable` 就兩者都收），沒有標題 fallback。
  - `mergeDecisionEntries(熱檔列, [各檔的列])`：以 ID 字串去重（熱檔優先，其次連結順序在前的檔），依 ID 最後一段數字倒序（`D001-D012` 算 12，沒數字排最後），同數字保持原順序。
  - `decisionArchiveCandidates` 排除索引封存檔（它沒有詳情，不必讀）。
  - 選做（做了）：`extractDecisionDetail` 先找該編號自己的標題，找不到再找涵蓋它的合併標題 `### D<起>～D<迄>`（`～` / `~` / `〜` / `-` / `--` / `–` / `—`；兩端都要 `D`，避免 `### D030 - 2026-…` 被當範圍；起 > 迄不算）。單一編號標題行為不變。
  - `parseDecisionLog` 本身沒改：沒有索引封存連結時清單就是它的輸出、順序不變。
- `src/lib/ct-read-cache.ts`：`readDecisionIndexArchiveCached`（kind `decision-index`，`readCtFile` 帶 `CT_FILE_READ_LIMIT_BYTES`，結果是解析後的列；只保留成功的讀取，讀不到下一輪再讀；不在根目錄，stamp 走 `fs:stat`）。
- `src/components/ControlTowerPanel.tsx` `loadDecisions`：讀熱檔後若有索引封存連結，`Promise.all` 讀各檔、合併；讀不到的（不存在 / 太大 / 讀取錯誤）記成 `DecisionIndexIssue`，傳給 `DecisionsView` 既有的 `readErrors` 顯示「清單少了一個索引封存檔的決策：<原因>」（一檔一行），熱檔列照常顯示。工作區切換快照（T1187）一併保留。`DecisionsView.tsx` 不需改（徽章、總數、搜尋、分頁本來就作用在傳入的 `decisions`）。
- 語系 `controlTower.decisions.indexArchiveIssue` / `indexArchiveMissing`（en / zh-TW / zh-CN）。
- `electron/terminal-query-handlers.ts`：`CT_DECISION_INDEX_ARCHIVE_VERSION = 1`；`terminal:whoami` 在 `info.role === 'tower'` 時多 `ctDecisionIndexArchive: 1`，位置緊接 `ctReadLimitBytes`、條件相同。其他欄位不變（既有 `toEqual` 測試只多這一鍵）。
- `scripts/bat-mcp.mjs`：`bat_whoami` 描述補一句（有 = 決策頁也讀索引封存檔、CT 可搬索引列；沒有 = 舊 BAT / 舊 bat-server），文字摘要多 `ct-decision-index-archive=<n>`。
- 不新增 IPC channel、不寫 CT 檔。

### 給 CT 的回覆（三點）

1. **鍵名與值**：`bat_whoami`（`terminal:whoami`）的 `ctDecisionIndexArchive`，整數 `1`；只有**已宣告的塔台分頁**（`--set-role tower`）回這個鍵，Worker / 一般分頁 / 未宣告塔台不回，`list` / `get-state` / `wait` 也不帶。沒有這個鍵 = 舊 BAT（或不在 BAT）→ 索引列留在熱檔。
2. **從哪一版**：從含 T1195 的 BAT 版本起（D1124 規劃隨 `0.8.5-pre.7`）；本單只在 `ct/T1195`，合併與發版由塔台處理。
3. **遠端 bat-server**：本機主行程與 headless bat-server 共用同一個 handler，鍵由「回答那個分頁的主機」決定；遠端工作區（WSL / SSH / Docker）要 bat-server 也升到同版才有。同一個塔台在本機有、遠端舊 bat-server 沒有屬預期，CT 照「沒有鍵」處理即可。決策頁的讀檔走既有 `fs:readFile` proxied 路徑，舊 bat-server 沒有 `maxBytes` 時照既有降級（512 KiB）。

### 效能（265 KB 索引封存檔）

- 機器：Intel Core Ultra 7 270K Plus、Windows 11、Node 26.15.1；vitest 內 `performance.now()`，每次執行 20 輪，跑 3 次。
- 合成索引封存檔 268,222 bytes / 1,500 列＋**本 repo 實際熱檔**（474,424 bytes）：解析熱檔＋取連結＋解析索引＋合併，中位數 1.5～1.6 ms，最小 1.2～1.3 ms，最大 3.4～3.6 ms（合併後 1,501 列）。
- 同上換成合成熱檔 311,125 bytes：中位數 1.6～1.7 ms、最大 3.5 ms（2,600 列）。
- 遠低於 100 ms。測試 `src/types/__tests__/decision-index-archive-t1195.test.ts`「performance」（CI 只斷言中位數 < 1000 ms；`T1195_PERF=1` 印數字、`T1195_HOT_FILE=<熱檔>` 改用實際熱檔，實際熱檔不進測試）。

### 驗證

| 項目 | 結果 |
|---|---|
| `npm run typecheck` | 0 |
| `npm run typecheck:electron` | 0 |
| `npm run test:unit`（全套） | PASS：713 檔通過、2 略過；12,432 項通過、48 略過（68 s） |
| `npx vite build` | PASS |
| 新增 / 更新測試 | `src/types/__tests__/decision-index-archive-t1195.test.ts`（11 項：連結判斷、熱檔沒有連結、詳情候選排除索引檔、欄名「決策」與「標題」、去重熱檔優先、倒序、合併標題、效能）；`src/components/__tests__/decisions-index-archive-t1195.test.tsx`（6 項：合併＋徽章＋搜尋、stamp 沒變不重讀 / 變了重讀、缺檔提示、太大與讀取錯誤提示後修好、`_ct-workorders/` 外不讀、沒有連結不多讀且順序不變）；`electron/__tests__/terminal-query-handlers.test.ts`（塔台 `toEqual` 多一鍵＋新測試：只塔台有、server token 查 Worker 沒有、list / get-state 沒有）；`scripts/__tests__/bat-mcp.test.mjs`「T1195」 |
| CLAUDE.md 字元數 | 改前 99,999 → 改後 **100,000**（≤ 100,000；已無餘裕，T1196 合併時須再精簡等量） |
| `git diff --stat ad8408a6 HEAD` | 16 檔，全在 `affects_files` 內（`DecisionsView.tsx` 不需改） |

### 產出摘要

- Commit（worktree `ct/T1195`）：`3c4a67a6`（兩個新測試檔）、`98be0a5e`（其餘 14 檔）。第一個 commit 用了不帶路徑的 `git commit`，只收到已 staged 的兩個新檔，所以補第二個 commit；兩個合起來才是完整變更。
- CLAUDE.md：「指揮塔總覽」節「決策頁」一點與「helper 唯讀查詢 channel」節 `ctReadLimitBytes` 一點各補半句；同節另幾句改短、意思不變（自動更新、編輯設定開頭、sprint 區塊、同編號優先、非 CT 讀取、mtime/size、最後更新行、家目錄、8 個工作區、主機夾值）。改寫前的原句保存在 `docs/agent-guide/ct-tower-overview.md`〈T1195 改寫前的「指揮塔總覽」節原句〉與 `helper-query-channels.md`。
- docs：`ct-tower-overview.md` 新小節「索引封存檔（PLAN-080 / T1195，CT 6.17.0）」、合併標題、已知限制、驗證清單；`helper-query-channels.md` `ctDecisionIndexArchive` 定義；`bat-mcp-shim.md` T1195 一段。

### D176 檢查

- 新增行與兩個新測試檔掃描家目錄路徑、磁碟代號路徑、使用者名稱、email、`sk-ant-` key：0 筆。fixture 決策內容都是假文字；實際熱檔只在本機量測時以環境變數傳入，不進 repo。

### 遭遇問題

- `scripts/bat-mcp.mjs` 描述是單引號字串，第一次加的英文含 `BAT's` 撇號讓檔案無法解析；改成 `the Decisions tab of BAT`，`node --check` 與測試通過。
- 已知限制（寫進 docs）：去重以 ID 字串比對，同一決策寫成不同補零（`D001` / `D1`）會出現兩列；CT 6.17.0 一律三位數補零。

### 互動紀錄

- 無（yolo，沒有提問）。

### 後續建議

- 聯合驗收（另開）：CT 6.17.0-pre.1 實際搬出索引列後，以安裝版確認決策頁筆數＝搬移前、`bat_whoami` 在本機與遠端 bat-server 的鍵。

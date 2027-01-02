---
schema_version: 1
schema_kind: workorder
id: T1218
title: "PLAN-080 BAT 端驗收：安裝版 `0.8.5-pre.9` 決策頁讀索引封存檔＋`bat_whoami` `ctDecisionIndexArchive`（自造樣本；CT 6.17.0-pre.1 出來後同一份 spec 改指真實產出再跑）"
type: verification
status: DONE
repo: better-agent-terminal
project: PLAN-080
priority: P2
sizing: M
isolation: worktree
created_at: "2027-01-02T19:20:31+08:00"
started_at: "2027-01-02T19:25:20+08:00"
updated_at: "2027-01-02T19:35:10+08:00"
completed_at: "2027-01-02T19:35:10+08:00"
session_ids:
  - "63c4bf25-33b5-4176-b9dd-db030da4683b"
depends_on: []
related:
  - "D1188（開單）；PLAN-080（T1195 讀取端 DONE、隨 `v0.8.5-pre.7` 發佈；聯合驗收等 CT 6.17.0-pre.1）"
  - "規格：`docs/agent-guide/ct-tower-overview.md`「決策頁：分批顯示與封存決策的詳情」（T1195 段，索引封存檔格式與連結判斷）、`docs/agent-guide/helper-query-channels.md`（`ctDecisionIndexArchive`）；實作 `src/types/decision-log.ts`、`src/components/DecisionsView.tsx`"
  - "範本：T1215 `e2e/t1215-acceptance-pre9-git-panel.spec.ts`、T1189 `e2e/t1189-acceptance-pre6.spec.ts`（安裝版 exe、隔離 runtime、`e2e/fixtures/installed-version.ts`）"
affects_files:
  - e2e/t1218-acceptance-decision-index-archive.spec.ts
  - _ct-workorders/T1218-acceptance-decision-index-archive.md
renew_count: 0
worker_question_timeout: 30
merged_by: T1221
merged_into_main: "ead19f2c8f9eda7afdbb3462c0bdb93616d49aec"
interaction:
  mode_hint: yolo
  interactive: false
  intervention_type: fire-and-forget
memory_overrides:
  - "🔴 驗收的是**已安裝**的 `C:\\Program Files\\BetterAgentTerminal`（0.8.5-pre.9）：`BAT_E2E_EXECUTABLE` 指安裝版 exe、`BAT_E2E_EXPECT_VERSION=0.8.5-pre.9`；隔離 runtime（`--runtime=e2e-t1218-<ts>`，自己的 userData）。🔴 不碰使用者正在用的 BAT（不關、不重開、不改 settings / 工作區 / Terminal Server）、不重裝；收尾確認使用者的 BAT 程序前後都在、沒有殘留 `e2e-t1218` 程序與 runtime 目錄。"
  - "🔴 樣本：在系統暫存目錄建一個假的 CT 工作區（`_ct-workorders/_tower-state.md`＋`_decision-log.md`＋`_archive/decisions/`），🔴 不讀、不改本 repo 與任何真實專案的 `_ct-workorders/`。熱檔索引只留較新的一段，較舊的索引列放 `_archive/decisions/_decision-index-D001-D<n>.md`（格式照 docs：開頭兩行說明＋`| ID | 日期 | 決策 | 相關工單 |` 表、倒序、三位數補零），熱檔 `## 封存` 段以相對連結指過去；另有一個詳細紀錄封存檔 `_decision-log-D<起>-D<迄>.md`。spec 另收選用 env `BAT_E2E_T1218_CT_DIR`：有設時改用該目錄（CT 6.17.0-pre.1 的真實產出，唯讀複製到暫存目錄再開），期望值改由檔案計算，不寫死筆數。"
  - "🔴 案例（每項照實記 PASS / FAIL 與證據）：① 決策頁筆數徽章 = 熱檔索引＋索引封存檔的列數（以 ID 去重）、清單倒序；② 搜尋得到只在索引封存檔的決策；③ 同一 ID 同時在熱檔與索引封存檔 → 顯示熱檔那一列；④ 展開只在封存範圍的決策 → 從詳細紀錄封存檔讀出詳情，沒有詳情的顯示既有的「（無詳細紀錄區塊）」類訊息；⑤ `## 封存` 段連到不存在的索引封存檔 → 清單照常、有讀不到的提示（照 T1195 的行為，不自創期望）；⑥ 連結跑出 `_ct-workorders/`（例 `../x/_decision-index-D001-D010.md`）→ 不讀；⑦ 超過 300 列時「顯示更多」仍正常；⑧ 隔離實例中宣告為塔台的分頁（`bat-terminal.mjs --set-role tower --bat-contract 2`）`bat_whoami` / `terminal:whoami` 有 `ctDecisionIndexArchive: 1`，未宣告的分頁沒有這個鍵。"
  - "🔴 spec 為 opt-in（`BAT_E2E_T1218=1`，沒設就 skip），放 `e2e/`（playwright，`npm run test:e2e` 體系；不是 vitest）。跑兩次都要全 PASS 才算 DONE。worktree 沒有 `node_modules` 時以 junction 指到主 checkout，收尾移除。不改產品程式；若發現產品缺陷，不修，寫進回報區〈觀察〉（塔台開 BUG）。"
  - "🔴 yolo：不得問使用者。公開 repo（D176）：不寫家目錄路徑、真名、權杖；樣本內容用假資料。Git：只 commit affects_files；不 push。"
---

# T1218 — PLAN-080 BAT 端驗收（決策頁索引封存檔）

## 元資料
- **工單編號**：T1218
- **任務名稱**：安裝版 0.8.5-pre.9 決策頁讀索引封存檔的自動化驗收
- **狀態**：DONE
- **建立時間**：2027-01-02 19:20 (UTC+8)
- **開始時間**：2027-01-02 19:25 (UTC+8)
- **完成時間**：2027-01-02 19:35 (UTC+8)
- **intervention_type**：fire-and-forget
- **affects_files**：見 frontmatter

## 工作量預估
- **預估規模**：中
- **Context Window 風險**：低
- **降級策略**：⑧ 接不上（例：隔離實例無法宣告塔台）→ 先完成 ①～⑦，回報 PARTIAL 並寫原因

## 輸入上下文

CT 6.17.0 會在收斂時把已封存範圍的**索引列**搬到 `_archive/decisions/_decision-index-D<起>-D<迄>.md`，但只在 `bat_whoami` 有 `ctDecisionIndexArchive` 時才搬。BAT 端（T1195）已隨 `v0.8.5-pre.7` 發佈，還沒在安裝版上以自動化驗收過。CT 6.17.0-pre.1 還沒出，所以本單先用自造樣本驗 BAT 端；CT pre.1 出來後，塔台以 `BAT_E2E_T1218_CT_DIR` 指向真實產出再跑同一份 spec，那一次才算 PLAN-080 聯合驗收。

## 預期產出
- `e2e/t1218-acceptance-decision-index-archive.spec.ts`
- 回報區：案例 ①～⑧ 結果表（兩次）、樣本說明、環境未被碰的證據、〈觀察〉

## 驗收條件
- [x] ①～⑧ 兩次全 PASS（或照降級策略 PARTIAL）
- [x] 使用者的 BAT 前後都在、無殘留
- [x] `git diff --stat` 只有 affects_files

## Sub-session 執行指示

> 開始前把「開始時間」填入系統時間；完成後填回報區並更新狀態與完成時間。

---

## 回報區

> 以下由 sub-session 填寫，請勿在指揮塔 session 中編輯（唯一例外：`### 待塔台決策` 的 `塔台答覆 Q-n` 行由塔台新增）

### 完成狀態
- **狀態**：DONE（①～⑧ 兩次全 PASS；實際跑了 3 次正式＋1 次自我檢查，全 PASS）
- **session_id**：63c4bf25-33b5-4176-b9dd-db030da4683b
- **落點檢查**：PASS — C-0 `repo` = `better-agent-terminal`、`basename "$CT_HOME"` = `better-agent-terminal`；C-1 工單在 `$CT_HOME/_ct-workorders/` 下；C-3 `e2e/` 存在（新檔）；`CT_WORKTREE_BRANCH` = `ct/T1218`、`CT_MODE=yolo`、`CT_INTERACTIVE=0`、`CT_RUN_MODE` 未設、`BAT_WORKSPACE_ID` = `8f9f46c0-94d8-40b7-88b4-731e5fd88bbf`（僅記錄）
- **提問**：無

### 產出摘要
- 新增 `e2e/t1218-acceptance-decision-index-archive.spec.ts`（playwright，`npm run test:e2e` 體系；opt-in `BAT_E2E_T1218=1`，沒設 → skip，已實測 `1 skipped`）。
  - 安裝版：`BAT_E2E_EXECUTABLE` 指 `C:/Program Files/BetterAgentTerminal/BetterAgentTerminal.exe`、`BAT_E2E_EXPECT_VERSION=0.8.5-pre.9`，spec 先比對 `app.getVersion()`（= `0.8.5-pre.9`）。隔離 runtime `--runtime=e2e-t1218-<ts>`（`e2e/fixtures/electron-isolation.ts`，自己的 userData、RemoteServer 用空閒埠、不帶任何繼承的 `BAT_*` / `CT_*`，另去掉 `ANTHROPIC_*` / `CLAUDE*` / `OPENAI_*` / `CODEX_*`）。
  - 樣本（系統暫存目錄 `bat-t1218-<rand>/`，假資料，跑完刪除）：
    - ws1 `_ct-workorders/`：`_tower-state.md`、熱檔 `_decision-log.md`（索引 D451–D520 ＋ D430 `HOT-D430`；`## 封存` 兩條相對連結；D510 的詳情在熱檔）、`_archive/decisions/_decision-index-D001-D450.md`（開頭兩行說明＋`| ID | 日期 | 決策 | 相關工單 |` 表、倒序、三位數補零；D430 標題 `ARCHIVED-D430`、D123 帶唯一搜尋字）、`_archive/decisions/_decision-log-D001-D450.md`（D200 詳情、合併標題 `### D300～D305`；D150 沒有詳情）。
    - ws2 `_ct-workorders/`：熱檔 D101–D120，`## 封存` 連到不存在的 `_archive/decisions/_decision-index-D001-D100.md` 與 `../x/_decision-index-D001-D010.md`（檔案真的放在 `_ct-workorders/` 外，內容 D001–D010 `T1218-ESCAPED-ROW`，讀了就會出現）。
  - `BAT_E2E_T1218_CT_DIR`（選用）：可給 `_ct-workorders/` 或含它的專案目錄；只**複製**熱檔、`_tower-state.md` 與 `## 封存` 連到且在 `_ct-workorders/` 內的檔到暫存工作區（唯讀來源）；期望值改由複製的檔以 repo 的解析函式（`src/types/decision-log.ts`：`parseDecisionLog` / `parseDecisionIndexArchive(Links)` / `mergeDecisionEntries` / `decisionArchiveCandidates` / `extractDecisionDetail`）計算，不寫死筆數；檔案做不到的案例（沒有重複 ID、沒有封存詳情、≤ 300 列）記 SKIP 與原因。⑤⑥ 兩種模式都用 ws2 自造樣本。
  - ⑧：在隔離實例 ws1 的兩個 shell 分頁裡，以 `pty.write` 打一行 `node <暫存>/runner.mjs <jobs> <name>`；runner 以**該分頁自己的** env 執行 `$BAT_HELPER_DIR`（= 安裝版 `resources/scripts`，spec 有比對）下的 `bat-terminal.mjs --set-role tower --bat-contract 2` 與 `bat-mcp.mjs`（`server/discover` → `tools/call bat_whoami`，即 `terminal:whoami` 的回傳），結果寫成 JSON 檔由 spec 讀。
  - 證據：`%TEMP%\bat-t1218-shots\<version>-<時間>\t1218-results.json`＋截圖（c1 清單、c2 搜尋、c4 封存詳情、c5 缺檔提示）。
- 型別：`npx tsc --noEmit --skipLibCheck --strict … e2e/t1218-acceptance-decision-index-archive.spec.ts` exit 0（e2e 不在兩個 typecheck 的 include 內，單檔檢查）。
- 不改產品程式；worktree 的 `node_modules` 以 junction 指主 checkout，收尾已移除（主 checkout 的 `node_modules` 完好）。

### 案例結果

證據目錄（`%TEMP%\bat-t1218-shots\`）：第 1 次 `0.8.5-pre.9-20270102-193222`、第 2 次 `0.8.5-pre.9-20270102-193244`、第 3 次（提交後 HEAD `0228f87f`）`0.8.5-pre.9-20270102-193354`。

| 案例 | 第 1 次 | 第 2 次 | 第 3 次（HEAD） | 證據（三次相同） |
|---|---|---|---|---|
| ① 筆數＝熱檔＋索引封存（ID 去重）、倒序 | PASS | PASS | PASS | 徽章 📌 520（熱檔 71 列＋封存 450 列，D430 只算一次）；畫出 300 列 D520 … D221，與期望清單前 300 筆逐一相同、倒序、沒有重複 ID、讀取錯誤列 0 |
| ② 搜尋到只在索引封存檔的決策 | PASS | PASS | PASS | 搜 `T1218-ONLY-IN-INDEX-ARCHIVE` → 1 列 `D123`（不在熱檔），計數列「符合 1 筆」 |
| ③ 同 ID 熱檔與封存都有 → 熱檔那列 | PASS | PASS | PASS | D430 → 1 列，標題 `T1218 HOT-D430 熱檔版本`（封存檔是 `ARCHIVED-D430`） |
| ④ 展開封存範圍的決策 | PASS | PASS | PASS | D200 → 詳細紀錄封存檔的 `### D200 …` 區塊；D303 → 合併標題 `### D300～D305 …` 區塊；D150（只有索引列）→「（無詳細紀錄區塊）」；另 D510 → 熱檔詳情 |
| ⑤ `## 封存` 連到不存在的索引封存檔 | PASS | PASS | PASS | ws2 徽章 20、列 D120 … D101；一行「⚠️ 清單少了一個索引封存檔的決策：找不到 _ct-workorders/_archive/decisions/_decision-index-D001-D100.md」 |
| ⑥ 連結跑出 `_ct-workorders/` → 不讀 | PASS | PASS | PASS | `../x/_decision-index-D001-D010.md`（檔案存在）：搜 `T1218-ESCAPED-ROW` 0 列「符合 0 筆」、清單無 D001–D010、沒有任何提示行提到它、徽章仍 20 |
| ⑦ 超過 300 列「顯示更多」 | PASS | PASS | PASS | 「顯示前 300 筆，共 520 筆」→「顯示更多（再 220 筆）」→ 520 列，與期望清單逐一相同，按鈕與計數列消失 |
| ⑧ `ctDecisionIndexArchive` | PASS | PASS | PASS | 同一分頁宣告前 `role "shell"`、無此鍵；`--set-role tower --bat-contract 2` exit 0（`bat-contract: 2`、`hooks: none (not-launched-by-bat)`）；宣告後 `role "tower"`、`towerContract 2`、`ctDecisionIndexArchive 1`（`ctReadLimitBytes 4194304`）；另一個未宣告分頁 `role "shell"`、無此鍵 |

- 第 0 次（spec 初版，未計入）：③④ FAIL，原因是 spec 的 `filter({ has: view.locator(…) })` 把父層選擇器帶進子查詢、找不到列；改成 `view.page().locator(…)` 後全部 PASS。不是產品問題。
- 自我檢查（`BAT_E2E_T1218_CT_DIR` 分支，不算兩次之一）：以仿真 CT 產出（暫存目錄、假資料；熱檔 D1001–D1188、`_decision-index-D001-D1000.md`、`_decision-log-D001-D500.md`、`_decision-log-D501-D1000.md`）跑一次：複製 5 檔；① 1188 列、② 搜 `D1000` 1 列、③ SKIP（檔案沒有重複 ID，照設計）、④ D620 → 合併標題 `D600～D620` 詳情、D1000 →「（無詳細紀錄區塊）」、⑦ 300 → 600 → 900 → 1188 順序相同、⑤⑥⑧ PASS。仿真目錄跑完已刪。

### 環境未被碰的證據
- 使用者的 BAT：每次執行前後 `BetterAgentTerminal.exe`（不含 `--runtime=e2e-`）程序 6 個，6 個都還在（untouched）；收尾時系統 `BetterAgentTerminal` 程序仍 6 個。沒有關閉、重開、重裝，沒有改 settings / 工作區 / Terminal Server。
- 殘留：每次結束 `--runtime=e2e-t1218*` 或 `bat-t1218-` 工作目錄的程序 0；`<appData>` 下 `*t1218*` 目錄 0（runtime userData 已刪）；`<temp>/bat-t1218-*` 工作目錄 0（只留證據目錄 `bat-t1218-shots`）；隔離實例的 Terminal Server 結束（`alive after teardown: false`）。
- 樣本只在系統暫存目錄；沒有讀或改本 repo 與任何真實專案的 `_ct-workorders/`（⑧ 的分頁 cwd 也是暫存工作區）。
- Git：`git diff --stat <base>..HEAD` 只有 `e2e/t1218-acceptance-decision-index-archive.spec.ts`（698 行新增）；`git status --porcelain --ignored` 空；沒有 push。

### 觀察
- 沒有發現產品缺陷。
- `--set-role tower` 在一般 shell 分頁回 `hooks: none (not-launched-by-bat)`，符合 shell 分頁沒有 claude hooks 的預期；`ctDecisionIndexArchive` 不依 hooks 狀態。
- ⑧ 的 `terminal:whoami` 是經安裝版 `bat-mcp.mjs` 的 `bat_whoami` 取得（shim 原樣轉回 channel 結果的 `structuredContent`）；沒有另外直接開 WebSocket 呼叫 channel。
- 塔台日後跑聯合驗收：`$env:BAT_E2E_T1218_CT_DIR='<CT 6.17.0-pre.1 產出的 _ct-workorders 或專案目錄>'` 再加上面三個 env 執行同一份 spec；若真實產出沒有同時出現在熱檔與索引封存檔的 ID，③ 會 SKIP（熱檔優先的規則由自造樣本這次驗過）。

### 隔離分支證據
- branch：`ct/T1218`
- base_sha：`a0560fc9394fcb5579cf13f084f747d5d3ae12f1`
- validated_sha：`0228f87fd031a1d0ce3b8cfaff747261f878a8bc`（第 3 次在此 HEAD 執行；第 1、2 次在 base 上、spec 尚未提交，內容與提交的檔相同）
- head_sha：`0228f87fd031a1d0ce3b8cfaff747261f878a8bc`
- validated_sha ≠ head_sha 的說明：相同

### Commit
- 產品（worktree `ct/T1218`）：`0228f87f` test(e2e): T1218 PLAN-080 acceptance — Decisions tab index archive files + ctDecisionIndexArchive
- 工單（主 checkout）：開工 `bf2e0795`；收尾 commit 見本檔歷程

### 互動紀錄
- [19:25] 開工（yolo、fire-and-forget），無提問。

### 回報時間
- 2027-01-02T19:34:17+08:00

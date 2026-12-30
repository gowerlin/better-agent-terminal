# 指揮塔「總覽」：塔台狀態與 `*config`（T0701，D184）

> CLAUDE.md「指揮塔總覽（T0701，D184）」節的完整說明。CLAUDE.md 該節保留用途、必守規則、唯一實作位置與本檔連結。來源：BMad-Guide 塔台協作請求 `_request-2026-10-25-bat-overview-tower-state-config`（CT D338 / D340）。

## 用途

側欄「塔台 › 指揮塔 › 總覽」原本只認 `sprint-status.yaml`，沒有就只顯示「未找到 sprint-status.yaml」。CT v6 起只有 bmad 方法論的專案有這個檔。總覽改為依序顯示：

1. **塔台狀態**（R1）：最後更新、session、下一個編號、待辦（前 5 則）、進行中工單
2. **`*config` 參數**（R2）：每個鍵的生效值與來源層（`project` / `global` / `預設`）
3. **Sprint**（R3）：只有讀到 `sprint-status.yaml` 才顯示（內容沿用 `SprintDashboard`）；沒有時不顯示任何空狀態

## 必守規則

- 🔴 **唯讀**，例外只有一個：`*config` 表的 ✎ /「＋ 新增設定」經 `ct:update-config` 寫 project `_ct-workorders/_tower-config.yaml` 與 global config 的**單一鍵**（PLAN-073，見「編輯設定（PLAN-073）」）。`_tower-state.md`、其他 CT 檔、已安裝的 CT（預設層）一律不寫；不替 `_tower-state.md` 加摘要（由 CT 塔台寫）。
- 🔴 **編輯設定的必守規則**（PLAN-073）：
  - 一次只寫一個鍵（改值或移除）；不搬移鍵、不改檔案結構、不加註解。
  - 逐行改寫，寫回前以 js-yaml `CORE_SCHEMA` 重新解析，只有目標鍵改變才寫（否則 `UNSAFE_EDIT`）；js-yaml 只用來讀、不用來輸出（會刪掉所有註解）。
  - 雜湊比對：視窗送出它**顯示時所讀內容**的 SHA-256，主機寫入前重讀比對，不符回 `CONFLICT`，不自動合併。
  - `ct:update-config` 不進 `HELPER_CHANNEL_ROLES`（handler 另拒 `ctx.helper`），BAT MCP 不加 tool。
  - 日誌只記層、鍵、操作、結果碼，不記值、檔案內容與完整路徑。
  - BAT 只寫檔，不通知執行中的塔台（CT 在下次開工或 `*rescan` 才套用；`auto-session` 要等塔台下次 `--set-role`）。
  - 畫面用語是「移除此層設定（改用下層的值）」，不寫 reset（CT `*config reset` 只改 session，D746）。
- 🔴 **不切 Markdown 章節**（D184）：待辦與下一個編號只讀 frontmatter 摘要；沒有摘要就顯示提示，不用標題比對猜。「最後更新」是唯一的文字比對（見下）。
- 🔴 **遠端工作區不讀本機檔案冒充**：global / 預設兩層一律由視窗綁定的主機回答（`ct:read-config-sources` 是 proxied channel）；遠端 bat-server 沒有這個 handler 時顯示「遠端工作區無法讀取 global／預設」。
- 🔴 沒有 `status` 的工單檔不算 pending（R4，見下）。
- 🔴 **CT 檔的讀檔上限**（PLAN-077 W1 / T1139，U-225：A）：CT 讀取一律帶 `fs:readFile(path, { maxBytes: CT_FILE_READ_LIMIT_BYTES })`（4 MiB）；不帶參數的讀取（檔案頁籤、PathLinker、Git、Markdown 預覽、plan 檔）逐字不變（512 KiB）。見「讀檔上限（T1139）」。
- 🔴 **重讀時跳過沒變的檔**（PLAN-077 W5 / T1141）：mtime 與 size 都相同才沿用上一次的結果；`fs:stat` 失敗、回傳形狀不符、檔案不見、上一次讀取是錯誤 → 重讀；手動 ↻ 一律全部重讀；快取只在記憶體（換工作區 / 面板隱藏 / 待辦資料來源卸載就清掉）；不新增 IPC。見「重讀時跳過沒變的檔（T1141）」。

## 唯一實作位置

| 項目 | 位置 |
|---|---|
| 解析（摘要、最後更新、預設表、config YAML、三層合併、工單分類） | `src/lib/ct-tower-overview.ts`（純函式，不讀檔） |
| 畫面 | `src/components/TowerOverview.tsx`（只在總覽分頁顯示時掛載） |
| 讀檔、監看、重新整理 | `src/components/ControlTowerPanel.tsx`（`loadTowerOverview`、`loadConfigSources`） |
| global / 預設兩層的讀檔 | `electron/handlers/ct-config.ts`（`ct:read-config-sources`，本機 main 與 headless 共用） |
| IPC 回傳型別 | `src/types/ct-config-sources.ts` |
| 設定編輯的純函式（有效值規則、值的檢查、逐行改寫、可編輯的鍵、雜湊） | `src/lib/ct-config-edit.ts`（`parseConfigValueRules`、`checkConfigValue`、`editTowerConfigText`、`inspectTowerConfigText`、`configContentSha256`；主機與 renderer 共用） |
| 設定寫入（主機端，權威檢查） | `electron/handlers/ct-config.ts`（`ct:update-config`，`updateCtConfig`；本機 main 與 headless 共用） |
| 編輯 Dialog | `src/components/TowerConfigEditDialog.tsx`；各層可否寫入 `configEditLayers`（`src/components/TowerOverview.tsx`）；寫入後的 toast 與重讀 `ControlTowerPanel.tsx`（`configEdit`） |
| 讀檔上限（常數、主機端夾值） | `src/lib/file-read-limit.ts`（`CT_FILE_READ_LIMIT_BYTES`、`clampFileReadLimit`）；handler `electron/handlers/fs.ts`（`fs:readFile`，本機 main 與 headless 共用） |
| 重讀時跳過沒變的檔（指揮塔與待辦分頁共用） | `src/lib/ct-read-cache.ts`（`CtReadCache`、`cachedRead`、`cachedReadMany`、`fileStampOf`；T1190 一輪的列表 `createCtDirListing` / `ctDirListingFor`）；接線 `ControlTowerPanel.tsx`（`readCacheFor`、`readCtFileCached`）、`inbox/InboxDataSource.tsx`（`loadInboxFiles` 的 `cache`） |
| 無狀態工單、`PAUSED`、`TODO` 別名、引用區塊狀態 | `src/types/control-tower.ts`（`WorkOrderStatus` 的 `UNKNOWN` / `PAUSED`、`FRONTMATTER_STATUS_ALIASES`、`extractQuotedField`） |

## R1 塔台狀態

### 摘要格式（契約 v1，CT 依此寫入）

`_ct-workorders/_tower-state.md` 開頭的 YAML frontmatter（檔案第一行是 `---`）：

```yaml
---
schema_kind: tower-state
summary_version: 1
updated_at: "2026-10-25T19:17:48+0800"   # ISO 8601，含時區
session: "第九十二 session"               # 選填，自由文字
next_ids:                                 # 選填，開放 map：鍵與值都照原樣顯示
  workorder: T0701
  decision: D184
  bug: BUG-171
todo:                                     # 選填，字串陣列，顯示前 5 則
  - "外部測試者A 驗收 BUG-165"
---
```

- 只在 `schema_kind == tower-state` 且 `summary_version` 是整數 ≥ 1 時採用。`summary_version` > 1 照樣讀認得的欄位（向前相容）。
- 未知鍵忽略；欄位缺少就不顯示那一項；`next_ids` 只收純量值（物件略過），`todo` 只收純量項目（空字串與物件略過）。
- YAML 以 `CORE_SCHEMA` 解析：不把未加引號的時間轉成 Date，`updated_at` 照原文顯示。
- 允許 UTF-8 BOM 與 CRLF。
- YAML 解析失敗或不符條件 → 當作沒有摘要，不丟例外。renderer 日誌記一行 `[ct-overview] _tower-state.md summary ignored: <原因>`：YAML 錯誤只寫 js-yaml 的 reason 與檔案行列（`YAML parse error: <reason> at line L, column C`，`describeYamlError`），🔴 不寫 js-yaml 的原文片段、檔案內容與路徑；`schema_kind` / `summary_version` 的值只在是短純量（字串 ≤ 40 字）時寫出，其他只寫型別。同一工作區的同一錯誤＋同一內容（FNV-1a 雜湊）只記一次，`_ct-workorders/` watcher 再觸發也不重記；內容或錯誤改變才再記，記過錯誤後恢復時記一行 `… summary error cleared`。去重狀態只在記憶體（`towerStateSummaryLog`，`src/lib/ct-tower-overview.ts`；T0894 / BUG-217）。
- CT 慣例：`next_ids` 是「下一個可用編號」，`todo` 一律字串。
- `bat_contract`（PLAN-068 W4 / T0906，BAT ↔ CT 契約 v2）：整數 ≥ 1 才採用（`TowerStateSummary.batContract`），缺少 / 非整數 / 小於 1 = 契約 v1；`towerStateBatContract` 取值。不升 `summary_version`、總覽不顯示這個欄位；用途是右側欄「待辦」分頁的版本判定，見 [tower-inbox.md](tower-inbox.md)。
- 專案前綴（PLAN-074 / T1073，CT 6.8.0）：`inbox_features` 含 `prefix` 且頂層 `id_prefix` 符合 `^[A-Z]{2,4}$` 時（`TowerStateSummary.idPrefix`，`inboxIdPrefix`），「下一個編號」的 `user` / `action` 顯示成 `XX-U-50` / `XX-A-4`（`displayNextIdValue`，只在值是 `U-n` / `A-n` 時）；其他鍵照原樣（`workorder` 的前綴是 CT 自己寫的），沒有前綴時全部照原樣。規則與各顯示點見 [tower-inbox.md](tower-inbox.md)「專案前綴（PLAN-074 / T1073）」。
- `todo` 的顯示（R6，T0906）：待辦分頁對這個工作區啟用（§6′ 相符）時，總覽的 `todo` 只顯示「N 則 → 在待辦分頁查看」，完整清單在待辦分頁；不相符、沒有傳 `workspaceId`、或狀態檔沒讀到時，照舊顯示前 5 則。判斷在 `ControlTowerPanel`（`useInboxVerdict`），`TowerOverview` 的 `todoInInbox` prop 只決定畫法。

### 沒有摘要時

- 「最後更新」：檔案內第一個符合 `最後更新\s*[:：]\s*(.+)` 的行，取出原文（含 markdown 符號）；取不到 → 顯示檔案修改時間並加註「（檔案修改時間）」。
- 不顯示待辦與編號，改顯示「塔台狀態檔沒有機器可讀摘要，待辦與編號請開檔查看。」與「📄 瀏覽檔案」（`openFileInFilesTab`，同工單卡片的開檔行為）。
- 沒有 `_tower-state.md` → 「沒有塔台狀態檔」。讀不到（例如超過 CT 讀檔上限 4 MiB；舊 bat-server 512 KiB）→ 顯示讀取錯誤（T1139 起太大時帶大小與上限）。

### 進行中工單

沿用面板已載入的 `workOrders`（與上方計數同一份資料，不另外掃描）。分類唯一實作 `workOrderPhase`：

| 狀態 | 分類 | 總覽列出 |
|---|---|---|
| `PENDING` `URGENT` `IN_PROGRESS` `BLOCKED` `PARTIAL` `INTERRUPTED` `PAUSED` `FAILED` | open | ✅ |
| `DONE` `FIXED` `ABANDONED` | closed（= 面板既有「完成」toast 的三種） | — |
| `INVALID`（frontmatter 狀態不認得，例 `CLOSED`） | unknown | ✅（不默默藏起來） |
| `UNKNOWN`（完全沒有狀態，報告檔） | unknown | —（只在上方計數顯示 `N no status`） |

`FAILED` / `PARTIAL` / `BLOCKED` 列為 open：CT 的封存最終態雖含 `FAILED` / `PARTIAL`，但它們仍需塔台覆核（重派或補正為 `DONE`），總覽的用途是提醒，所以列出。

### 狀態的讀法（T0702，D185）

唯一實作 `parseWorkOrder`（`src/types/control-tower.ts`）。

- **`PAUSED`**：CT `*pause` 把進行中的工單改成 `⏸ PAUSED`（`interrupt-protocol.md`），`*resume` 改回 `IN_PROGRESS`。BAT 列舉有這個狀態：徽章 `⏸ Paused`（`ct-status-paused`，與 `INTERRUPTED` 同色）、open、總覽列出；工單卡片有「🔧 補救結案」、沒有「▶ 執行」（同 `INTERRUPTED`）；看板歸 `BLOCKED` 欄；排序同 `INTERRUPTED`。上方計數**不算** `active` / `pending`（`active` 只算 `IN_PROGRESS` / `URGENT`，`pending` 只算 `PENDING`）：暫停的工單在等緊急工單做完，不是待派、也不是正在跑，與 `INTERRUPTED` / `BLOCKED` 一樣只出現在總覽與 `N total`。
- **`TODO` = `PENDING`**：frontmatter `status: TODO`（不分大小寫）讀成 `PENDING`，顯示、計數、「▶ 執行」都與 `PENDING` 相同，沒有 `unknown_status` 警告；body 寫 `PENDING` 不算 drift。別名表 `FRONTMATTER_STATUS_ALIASES`，只為相容已經寫成 `TODO` 的舊單，CT 範本與塔台開單一律寫 `PENDING`。legacy（無 frontmatter）檔不套用別名。
- **引用區塊形式的狀態**（legacy parser）：`> 狀態:✅ DONE`、`> 狀態：DONE`（行首一個或多個 `>`、半形 / 全形冒號、值前的 emoji 照舊由 `extractStatusKeyword` 略過）。實作 `extractQuotedField`，**只用於狀態**（工單編號、標題、時間欄位不讀引用區塊）。順序：列表 / 表格 / 粗體三種讀到的值有狀態關鍵字就用它；沒有（含被 `| AC | 狀態 | 落地位置 |` 這類表頭搶先匹配）才試引用區塊，再來才是 `status:` 行。`> 本報告的狀態:…`（`狀態` 不在引號後第一個字）、`> 狀態:草稿`（沒有關鍵字）、沒有 `>` 的 `狀態:DONE` 都不採用，所以報告檔維持 `UNKNOWN`。
- 盤點（2026-10-25，唯讀）：BAT `_ct-workorders/` 223 檔全部有 frontmatter；BMad-Guide `_ct-workorders/` 188 檔中 12 檔沒有 frontmatter，狀態寫法只有 `- **狀態**：✅ DONE`（既有支援）與 `> 狀態:✅ DONE`（`T0098`）；兩邊 frontmatter 都沒有 `TODO` / `PAUSED`。BMad-Guide 封存區另有 11 檔：10 檔 `> 狀態:✅ DONE`、1 檔 `> 狀態：DONE`（全形冒號）。

## R2 `*config` 三層

| 層 | 來源（依序找第一個存在的檔） | 讀取方式 |
|---|---|---|
| 預設（Layer 1） | `${CLAUDE_CONFIG_DIR:-~/.claude}/skills/control-tower/references/tower-config.md` → `~/.codex/skills/…` → `$CODEX_HOME/skills/…`（與前一個不同時）→ agy 的 `~/.gemini/config/skills/control-tower/…`（T0992）→ 沒有手動安裝時 CT plugin 的複本（Claude，再 Codex，T0710）；讀 § 可用選項 表 | `ct:read-config-sources` |
| global（Layer 2） | `${CLAUDE_CONFIG_DIR:-~/.claude}/control-tower-data/config.yaml` → 舊路徑 `${CLAUDE_CONFIG_DIR:-~/.claude}/control-tower-config.yaml`（新路徑優先；BUG-264 / T1070 起跟著回答主機的 `CLAUDE_CONFIG_DIR`，同 CT ≥ 6.0.0-beta.1） | `ct:read-config-sources` |
| project（Layer 3） | `<工作區>/_ct-workorders/_tower-config.yaml` | `fs:readFile`（既有沙盒與遠端路徑） |

- 疊加順序 預設 → global → project（後者覆蓋前者）；列出三層讀到的**所有鍵的聯集**（不寫死清單）。排序：預設表的順序，再接只在檔案出現的鍵（字母序）。每列：鍵、生效值、來源；勾「顯示被覆蓋的值」另列下層的值。滑鼠移到列上顯示預設表的說明與有效值。
- 預設表：只讀 `可用選項` 標題之後的第一張表，到下一個標題為止；鍵與值去掉反引號（`` `"chore: …"` `` → `"chore: …"`，`空` 照原文）。
- config YAML：CT 格式把鍵放在 `control-tower:` map 底下（`tower-config.md` § 持久化檔案格式），本 repo 的舊檔是平的。兩種都讀：先頂層鍵，再 `control-tower` map 的鍵（同名時 map 優先）。值的顯示：字串照原文、空字串 `""`、布林 / 數字照字面、map / list 以 JSON。
- 某層的檔案 YAML 錯誤 → 該層略過並在層狀態列顯示錯誤。
- 畫面註明「不含塔台本次對話裡的臨時設定（session 層）」：session 層只在塔台對話裡，磁碟上看不到。
- `ct:read-config-sources` 回傳 `{ homeDir, global, defaults }`，每層 `found`（`path` + `content`）/ `missing`（`tried`）/ `error`（`path` + `error`）。檔案不存在 → 試下一個；存在但讀不了（> 512 KiB、權限）→ 回 `error`，不退到下一個候選。不帶參數，路徑固定在 `homeDir` 底下，無法被指到別處。

## 編輯設定（PLAN-073）

PLAN-073：W1 主機端（T1070）、W2 畫面與文件（T1071）；設計來源 T1069 回報區〈調查結論〉。使用者決定：project 與 global 兩層都能改值、也能「移除此層設定」（U-145：A、U-146：A、U-149：A）；BAT 只寫檔、不通知塔台；CT 確認扁平與 `control-tower:` map 兩種檔案都正式支援（CT D1106，D751）。

### 寫入格式（`editTowerConfigText`）

- 只改目標鍵那一行：保留 BOM、每行原本的 CRLF / LF、檔尾有無換行、縮排、行尾 `# 註解`（盡量維持註解欄位）。
- 鍵的位置：頂層 `key: value`（扁平檔，本 repo 即是）與 `control-tower:` map 的第一層。兩處都有同一個鍵 → 改值兩處都改、移除兩處都刪（否則刪了 map 的會露出扁平的值）。
- 新增：有 `control-tower:` map → 放在 map 最後一個條目之後（同縮排）；扁平檔 → 檔尾空一行加頂層一行；空檔或只有註解 → 寫成 `control-tower:` map。不加註解、不把扁平鍵搬進 map（也不反向）。
- 移除：只刪鍵那一行，上方註解保留（常是變更歷史）。例外：移除讓 `control-tower:` map 變成沒有條目時，標頭一起刪（否則讀成 `control-tower: null`）。
- 值的寫法（`scalarForConfig`）：空字串 `""`；以 `CORE_SCHEMA` 讀回字串相同就不加引號（`on`、`true`、`14`、`D:\adapters\x`）；否則含 `\` 用單引號（`'` 寫成 `''`），其餘雙引號（JSON 跳脫）。
- 安全網：寫回前以 `CORE_SCHEMA` 重新解析，與「原解析只改目標鍵」的預期結果比對，不同就拒絕（`UNSAFE_EDIT`）。值不是單行純量（block `|` / `>`、flow `{}` / `[]`、續行、anchor / alias / tag）的鍵 → 這個鍵在該層唯讀（`inspectTowerConfigText` 的 `editable: false`，畫面寫「這個值不是單行值，請直接編輯檔案」）；YAML 錯誤或重複鍵 → 整層唯讀。

### 值的檢查（`parseConfigValueRules` / `checkConfigValue`）

- 規則一律從回答請求的主機讀到的 `tower-config.md` § 可用選項 第一張表的**原始儲存格**解析，不在 BAT 寫死清單。renderer 用同一個純函式先檢查（即時提示、停用儲存），主機再檢查一次（權威）。
- 分類（`kind`）與控制項：

  | `kind` | 例 | 控制項 |
  |---|---|---|
  | `toggle` | `` `on` / `off` ``、`` `true` / `false` `` | 開關；寫回原本那對字面值（`on`/`off` 不會變成 `true`/`false`） |
  | `enum` | `auto-session` | 下拉（字面值，區分大小寫）；檔案裡的未知值照樣列出、標為不合法 |
  | `range` | `` `0` - `365` `` | 數字輸入（min / max）；只收正規整數（`05`、`3.0` 不收） |
  | `literal-range` | `` `0`，或 `5` - `95` `` | 下拉選字面值或「數字…」→ 數字輸入 |
  | `enum-placeholder` | `` `auto` / `none` / `<adapter id>` `` | 下拉加「其他（adapter id）…」→ 文字欄；格式取 § 方法論設定鍵 › 值的驗證（CT 6.6.0 `[a-z0-9-]+`），保留字（`auto` / `none` / `inherit`）不是 id；另寫「adapter 是否存在由塔台在派工時判斷」 |
  | `free` | `project-prefix`、`auto_commit_format`、`methodology_adapters_path` | 文字欄；寫「BAT 無法檢查這個值，以塔台判斷為準」 |

- 所有值的基本檢查：單行、≤ 200 字、不含控制字元（含 U+2028 / U+2029）。
- 退路：

  | 情況 | 行為 |
  |---|---|
  | 鍵的有效值解析不出來 | 自由輸入＋「BAT 無法檢查」 |
  | CT 沒裝（預設層 missing）或 § 可用選項找不到 | 檔案裡已有的鍵仍可改值、移除（自由輸入）；沒有「＋ 新增設定」 |
  | 只在設定檔出現、預設表沒有的鍵（含舊版 CT 沒有的鍵、刻意不在表內的 `gp-prefix`） | 標「預設表沒有這個鍵」；有這個鍵的層可改值 / 移除，其他層停用（「預設表沒有這個鍵，不能新增到這一層」） |
  | 某層 YAML 錯誤 | 該層整層停用（層狀態列原本就顯示錯誤），請手動修檔 |

### channel `ct:update-config`

- 參數 `{ layer: 'project' | 'global', workspaceFolder?, key, op: 'set' | 'remove', value?, expectedHash: string | null }`；回傳 `{ ok: true, layer, created }` 或 `{ ok: false, code, message? }`，`code` = `CONFLICT` / `INVALID_VALUE` / `UNSAFE_EDIT` / `NOT_ALLOWED` / `PARSE_ERROR` / `IO_ERROR`。🔴 參數、回傳、錯誤碼是 T1070 的契約，不得單方更改。
- project：`workspaceFolder` 是工作區根目錄（path-aware 分類，遠端做 `toServer` 轉換）；主機以 `pathGuard`（Electron：視窗 registry；headless：`SyncedWorkspaceRoots`）檢查，自己組 `<workspaceFolder>/_ct-workorders/_tower-config.yaml`，`_ct-workorders/` 不存在就拒絕、不建目錄。
- global：不吃路徑。新路徑存在 → 寫新路徑；只有舊路徑 → 寫**舊路徑**（CT 整檔降級，新檔存在就完全不讀舊檔；BAT 不遷移，畫面提示可請塔台遷移）；都沒有 → `mkdir -p control-tower-data` 建新檔（`control-tower:` map）。
- 新增鍵只限表內的鍵；key 須符合 `^[A-Za-z0-9_-]+$` 且不是 `control-tower`。
- 原子寫入：同目錄暫存檔 `<file>.bat-tmp-<12 hex>` → POSIX 套用原檔權限 → `rename`；Windows `EPERM` / `EBUSY` 退避重試最多 3 次，仍失敗回 `IO_ERROR`，不退成就地覆寫。
- 權限與日誌：不進 `HELPER_CHANNEL_ROLES`、`ctx.helper` → `NOT_ALLOWED`；日誌一行 `[ct-config] update layer=<project|global> key=<鍵> op=<set|remove> result=<ok|代碼>`（global 另加 `target=<new|legacy|created>`），不記值、內容、路徑。
- 分類：`PROXIED_CHANNELS`、`PATH_ARG_SCHEMA`（`workspaceFolder`）；回傳不含路徑。

### 衝突

- 視窗送 `expectedHash` = 顯示時所讀內容的 SHA-256（UTF-8，BOM 算進去；檔案不存在送 `null`，`configContentSha256`）。主機重讀算同一個雜湊，不符（含「原本不存在、現在存在」與反向）→ `CONFLICT`。
- 畫面：顯示「檔案已被其他程式修改，已重新讀取，請再確認一次」，重讀該層（project `loadTowerOverview`、global `loadConfigSources`），Dialog 保持開著、使用者輸入的值保留，再按儲存時用新內容的雜湊。不自動合併。

### 畫面

- 入口：每列右側「✎」（`.ct-overview-config-edit`，`aria-label` =「編輯 <鍵>」）；層狀態列下方「＋ 新增設定」（`.ct-overview-config-add`），只在讀得到預設表時出現，從表內、所選層還沒有的鍵挑。`TowerOverview` 沒有收到 `configEdit`（例如待辦分頁測試直接掛 `TowerOverview`）時兩者都不出現，表格與 T0701 相同。
- Dialog（`TowerConfigEditDialog`）：
  - 標頭：鍵名（新增時是下拉）、說明與有效值原文（預設表）、「預設表沒有這個鍵」。
  - 三層現值：project / global / 預設各一列，沒有的寫「—」，標出生效中的層。
  - 寫到哪一層：單選 project / global，預設 project（project 整層不可寫而 global 可寫時預設 global）。不可寫的層停用並寫原因：讀取中、無法讀取、YAML 錯誤、主機 BAT 較舊（`No handler for channel`）、找不到 global 位置（`ct:read-config-sources` 失敗）；鍵層級的原因（單行以外的值、預設表沒有的鍵）只停用儲存 / 移除，單選仍可切換查看。global 是舊路徑時提示 BAT 寫在舊檔、可請塔台遷移。
  - 值的控制項依 `kind`（上表）；不合法時在下方顯示原因並停用「儲存」；值與該層現值相同也停用。
  - 即時提示：寫 global 但 project 有這個鍵 →「project 層有設定，這個值不會生效」；所選層有這個鍵且值與下層相同 →「與下層相同，可改用『移除此層設定』」。
  - 按鈕：「移除此層設定（改用下層的值）」只在所選層有這個鍵時出現（`op: 'remove'`，不送值）；「取消」；「儲存」。
  - 🔴 T0563 / T0567：`ModalOverlay`、[X] 與取消、`onEscape` = 取消；遮罩不掛點擊；不自己加 `keydown` listener。
- 錯誤：以回傳的 `code` 對應 i18n（`controlTower.overview.edit.error.<code>`），🔴 不顯示主機的 `message`。呼叫被拒（`No handler for channel`，舊 bat-server）→ 記在 `ControlTowerPanel`（每個工作區，切換工作區重設），兩層都停用，🔴 project 層也不退回本機寫；`ct:read-config-sources` 也沒有的主機一開始就兩層停用。
- 儲存後：Dialog 關閉，toast「已把 <鍵> 寫入 <層>。執行中的塔台要到下次開工或 *rescan 才會套用。」（移除另一句）；鍵是 `auto-session` 另加「auto-session 要等塔台下次 --set-role 才會改變分頁模式」（BAT 的 yolo 判斷看塔台宣告，不看檔案）。project 層靠既有 `_ct-workorders/` watcher 重讀；global 層儲存後主動 `loadConfigSources`。
- 既有顯示不變：「不含 session 層」說明、「顯示被覆蓋的值」、來源徽章、tooltip。可編輯時列的格線多一欄（`.ct-overview-config-row-editable`）。
- i18n：`controlTower.overview.edit.*`（en / zh-TW / zh-CN）。

## R3 sprint-status.yaml

`loadSprintStatus` 照舊（`getSprintYamlPaths` 的五個位置）。讀到 → 總覽最後一區顯示 `📊 Sprint` + `SprintDashboard`；讀不到 → 不顯示。Kanban / Epics / Workflow 分頁不變。

## R4 pending 計數

- 原因（查證屬實）：legacy parser（沒有 frontmatter 的檔）找不到任何狀態欄位時預設回 `PENDING`，報告檔（`T0022-research-report.md` 等）因此被算成 pending。
- 修正：找不到狀態 → `UNKNOWN`（`❔ No status`），上方計數另列 `N no status`，`pending` 只算 `PENDING`。工單卡片沒有「▶ 執行」按鈕（只給 `PENDING` / `URGENT`）。
- 同編號去重：`T0177-report-….md` 與 `T0177-….md` 同時存在時，既有去重保留檔名排序在前的檔，報告可能把真正的工單藏起來。修正：同 ID 時有狀態的檔優先於 `UNKNOWN`。
- BMad-Guide 實測（2026-10-25，唯讀）：修正前 `9 pending`（報告檔；另有 5 張工單被同編號報告藏起來）；修正後 `0 pending`、`9 no status` → 去重修正後 `4 no status`，`done` 多 5。
- T0702 實測（2026-10-25，唯讀，以面板同一套 parser + 去重計數）：BMad-Guide `_ct-workorders/` `done 171 / no status 4` → `done 172 / no status 3`（`T0098` `UNKNOWN` → `DONE`，其餘 `active 3`、`pending 0` 不變）；BAT `_ct-workorders/` 前後相同（`active 1`、`done 215`、`inactive 2`）。封存區（勾「含封存」時）BMad-Guide `done 129 / no status 11` → `done 140 / no status 0`；BAT 封存區不變。改變的只有寫成引用區塊狀態的 12 檔，報告檔全部維持 `UNKNOWN`。

## R5 自動更新

| 來源 | 什麼時候重讀 |
|---|---|
| `_tower-state.md`、`_tower-config.yaml`、`T*.md`、`sprint-status.yaml`（`_ct-workorders/` 內） | 既有 `fs.watch(ctDirPath)`（recursive，500 ms debounce）觸發的 `reloadAll`；`.git` 監看觸發的 `reloadAll`；↻ 重新整理 |
| global config、已安裝 CT 的 `tower-config.md`（`_ct-workorders/` 外） | 總覽變成可見時（切到總覽分頁、面板顯示、切換工作區）與 ↻ 重新整理。不另外監看、不輪詢、不監看整個 `~/.claude/` |

切換工作區時清空上一個工作區的總覽資料；非同步讀取結果屬於已離開的工作區時丟棄（`isStale`，同 BUG-127）。

T1141 起，這些重讀先以 `fs:stat` 比對上一次讀取時的 mtime / size，沒變的檔沿用上一次的結果（見「重讀時跳過沒變的檔（T1141）」）；↻ 一律全部重讀。

`_ct-workorders/` 的監看自 T0906 起經 `acquireDirWatch`（`src/stores/ct-dir-watch.ts`）：同一視窗內指揮塔與待辦分頁的資料來源共用一個 `fs:watch`，最後一個使用者離開才 `fs:unwatch`（主行程的 watcher 沒有計數，兩邊各自 unwatch 會互相關掉自動更新）。`_bmad-output/` 與 `.git` 的監看不變。

## 遠端工作區（WSL / SSH / Docker）

- project 層：既有 `fs:readFile` proxied 路徑（遠端主機的檔案）。
- global / 預設：`ct:read-config-sources` proxied 到視窗綁定的 bat-server，讀**遠端使用者**的家目錄（headless `createHeadlessCtConfigModule`，`host.homeDir` = `os.homedir()`）。遠端沒有安裝 CT → 「找不到已安裝的 Control Tower，預設值未知」。
- 遠端 bat-server 早於 T0701（沒有 handler，`No handler for channel: ct:read-config-sources`）→ 兩層都顯示「遠端工作區無法讀取 global／預設（遠端主機的 BAT 版本較舊）」，不 fallback 本機。沒有 live 連線 → proxied IPC 照既有規則拒絕，顯示讀取錯誤。
- 編輯設定（PLAN-073）：`ct:update-config` 也是 proxied，兩層都由視窗綁定的主機寫入（project 經 `toServer` 轉換、headless 以 `SyncedWorkspaceRoots` 檢查；global 是遠端使用者的 `${CLAUDE_CONFIG_DIR:-~/.claude}`）。遠端 bat-server 早於 T1070 → `No handler for channel` → 兩層停用，不 fallback 本機；沒有 live 連線 → proxied IPC 拒絕，顯示「儲存失敗」。實機 WSL 寫入列為塔台驗收步驟。
- T0711：回傳另有選填的 `installs`（`{ claude, codex }`，每個 agent `manual: { version } | null`、`plugin: { version, marketplace } | null`，偵測規則見 [ct-plugin-install.md](ct-plugin-install.md)「3-4」）。既有三個欄位的名稱、型別、語意不變。

### 兩種安裝並存的提示（T0711）

- 同一個 agent（Claude 或 Codex）**同時有**手動與 plugin 安裝時，在層狀態列「預設」那一行底下加一行（`.ct-overview-dual-install`，Claude 在前）；只裝一種、都沒裝、`installs` 不存在（早於 T0711 的 bat-server）或格式不對 → 不顯示任何東西、不報錯。
- 兩邊版號都讀得到且不同 → 警示（`⚠️`，`data-level="warn"`）；相同或任一讀不到 → 資訊（`ℹ️`，`data-level="info"`）。讀不到的版號從文字省略。
- 文字（i18n `controlTower.overview.dualInstall` / `dualInstallVersion`，三個 locale）：「Claude：CT 同時以 zip（v5.13.2）與 plugin（v5.14.0）安裝；/ct-exec 使用的是 zip 那份。要改用 plugin，請移除手動安裝的 ct-* skill 目錄。」Codex 那行寫 `$ct-exec`。
- 🔴 只提示：不改、不刪任何安裝檔或設定檔，不加移除按鈕。整理唯一實作 `dualInstallNotices`（`src/lib/ct-tower-overview.ts`，純函式，對遠端回傳做防禦）、畫面 `DualInstallRow`（`src/components/TowerOverview.tsx`）。
- 樣式沿用既有 class（`.ct-overview-hint` 底色框；警示文字用 `.ct-validation-warn` 的橘色），沒有新增 CSS。

- channel 分類：`PROXIED_CHANNELS`、`PATH_FREE_CHANNELS`（無參數）、`SERVER_PATH_RESULT_CHANNELS`（回傳的檔案路徑只供顯示，維持 server 形式）。

## 卡片標題 tooltip 與 YAML 表格（T0998，D568 / D569 / D570）

- 標題 tooltip：「工單」「臭蟲」「待辦池」「決策」四個頁籤的卡片標頭（`.ct-order-header` / `.ct-bug-header` / `.ct-backlog-header` / `.ct-decision-header`）以原生 `title` 屬性顯示「編號＋完整標題」，標題文字照舊以 CSS 截斷；讀不到的工單顯示完整的讀取錯誤。文字唯一實作 `ctItemTooltip`（`src/lib/ct-frontmatter-summary.ts`）。
- YAML 表格：「工單」「臭蟲」「待辦池」展開後以兩欄表格（欄位 / 值，元件 `CtFrontmatterTable`）只列重點欄位；🔴 欄位清單只在 `CT_FRONTMATTER_SUMMARY_KEYS`（同檔）改。工單：`id`、`status`、`type`、`priority`、`sizing`、`created_at`、`started_at`、`completed_at`、`target_version`、`depends_on`、`isolation`、`renew_count`；臭蟲：`id`、`status`、`severity`、`created_at`、`updated_at`、`impact`、`links.discovered_in`；待辦池：`id`、`status`、`priority`、`created_at`、`updated_at`。frontmatter 沒有的欄位不列；卡片自己已有的列（工單的 建立 / 開始 / 規模，臭蟲 / 待辦池的 建立）不重複。完整內容由既有〔瀏覽檔案〕查看（工單表格下方一行提示）。決策沒有 frontmatter，只有 tooltip。
- 值：空值（null、空字串、`[]`、`{}`）顯示 `—`；陣列一行以 `, ` 連接；物件 `k: v; k2: v2`；換行折成空白；超過 `CT_FRONTMATTER_VALUE_MAX_CHARS` = 120 字截斷加 `…`，滑過儲存格顯示全文；欄寬不足時 CSS 再以 `…` 截斷。🔴 一律 React 文字節點（不解譯 HTML / Markdown）。
- 資料來源（🔴 不新增 IPC / 讀檔 channel）：工單沿用既有讀檔，`parseWorkOrder` 的 frontmatter 路徑把解析後的物件放在 `WorkOrder.frontmatter`；臭蟲 / 待辦池用展開時既有的 `fs.readFile`（`detailCache`）內容，以 `parseCtFrontmatterObject` 解析（`parseFrontmatterYaml`，`schema_kind` 不符或解析失敗 → 不顯示表格）。legacy 檔（沒有 frontmatter）不顯示表格，其他照舊。
- 表格內的點擊不收合卡片（可選取文字）；按鈕、篩選、計數、臭蟲 / 待辦池展開後的 Markdown 內容不變。

## 讀檔上限（PLAN-077 W1 / T1139）

- `fs:readFile(path, options?)`（`electron/handlers/fs.ts`，本機 main 與 headless bat-server 共用 `registerFsHandlers`）：
  - 不帶 `options`（含 `null`）：上限 512 KiB（`DEFAULT_FILE_READ_LIMIT_BYTES`），回傳逐字不變（`{ error: 'File too large', size }`，沒有 `limit`）。preload 只在呼叫者給了 `options` 才送第二個參數。
  - 帶 `{ maxBytes }`：主機端以 `clampFileReadLimit` 夾在 512 KiB～8 MiB（`MAX_FILE_READ_LIMIT_BYTES`）；不是物件、沒有 `maxBytes`、不是數字（含 NaN）→ 512 KiB，負數 / 太小 → 512 KiB，太大 → 8 MiB，小數無條件捨去，不丟例外。太大時回 `{ error: 'File too large', size, limit }`，`limit` = 實際套用的上限。
- CT 讀取帶 `CT_FILE_READ_LIMIT_BYTES` = 4 MiB（4,194,304；U-225：A）：`readCtFile`（`ControlTowerPanel.tsx`：epics、sprint-status、臭蟲、待辦池、決策日誌、熱區與封存單據）、總覽的 `_tower-state.md` / `_tower-config.yaml`（`readOverviewFile`）、待辦分頁的 `readOptional`（`InboxDataSource.tsx`）。常數只在 `src/lib/file-read-limit.ts`，各處不寫數字。`MAX_CT_CONFIG_FILE_BYTES`（`ct:read-config-sources` / 設定編輯，512 KiB）不變。PLAN 檔補優先級（`ControlTowerPanel.tsx` 的 `planResult`）沿用不帶參數的讀取。決策頁展開封存決策時讀的封存檔（`DecisionsView.tsx` `useArchivedDecisionDetail`）也帶同一個 options（T1141）。
- 顯示：「上限 N KB」由錯誤回傳的 `limit` 換算（`ctReadLimitKb`），沒有 `limit`（舊 bat-server 忽略第二個參數）→ 512 KB；總覽的狀態檔 / 設定檔太大時改顯示 `controlTower.readError.tooLargeShort`（大小＋上限；T1137 時不帶大小）。
- 相容：`fs:readFile` 是 proxied channel，路徑轉換只改第一個字串參數（`first-string`），`options` 原樣轉送。新 BAT 連舊 bat-server：超過 512 KiB 的 CT 檔照舊「無法讀取」（不是空清單）；舊 BAT 連新 bat-server：不帶參數 → 512 KiB。
- 回報給塔台：`terminal:whoami` 對已宣告塔台多 `ctReadLimitBytes`（同一個常數，由回答的主機給；見 [helper-query-channels.md](helper-query-channels.md)），CT 依它決定大小預算（沒有欄位 = 舊主機 → 400 KB）。
- 決策頁原本每列都畫，3,000 列以上切頁會卡（T1137 量測）；T1140 起分批顯示，見「決策頁：分批顯示與封存決策的詳情」。

## 決策頁：分批顯示與封存決策的詳情（PLAN-077 W3 / W4，T1140；索引封存檔 T1195）

### 分批顯示（W3）

- 用途：決策頁原本每一列都畫（元件在別的頁籤時以 `display: none` 掛著），T1137 實測 1 萬列切到決策頁 263 ms、清空搜尋框 429 ms；T1139 放寬 CT 檔上限後決策日誌可以長到數萬列。
- 規則：只畫（篩選後）清單的前 `DECISIONS_PAGE_SIZE` = 300 列；超過時清單上方一行「顯示前 N 筆，共 X 筆」、清單最後「顯示更多（再 N 筆）」，每按一次多畫 300 列（最後一次只寫剩下的筆數）。搜尋（編號或標題，不分大小寫）仍搜全部決策，畫出符合的前 300 列，上方「符合 X 筆，顯示前 N 筆」（全部畫得下時只寫「符合 X 筆」）；改搜尋字串時回到前 300 列。資料重新載入（`fs:changed` → `reloadAll`）不重設已顯示的列數，只畫到使用者按過的數量。
- 🔴 不改解析：`parseDecisionLog` 的輸出與順序不變，分批只影響畫出幾列；「前 N 列」就是現行順序的前 N 列（本 repo 的索引是降序，所以是最新的）。展開 / 收合、搜尋、📄 瀏覽檔案、讀取錯誤列照舊。
- 唯一實作：常數 `DECISIONS_PAGE_SIZE`（`src/types/decision-log.ts`）、畫面 `DecisionsView`（`src/components/DecisionsView.tsx`）；字串 `controlTower.decisions.showing` / `matches` / `matchesShowing` / `showMore`。

### 封存決策的詳情（W4）

- 用途：CT 把舊決策的詳細紀錄搬到 `_ct-workorders/_archive/decisions/*.md`、索引仍在熱檔，BAT 原本只在熱檔內容找 `### D###`，展開已封存的決策只顯示「（無詳細紀錄區塊）」。
- 規則：展開一筆熱檔裡沒有詳情的 `D###` 時，讀熱檔 `## 封存`（或 `## 歸檔` / `## Archive`）區的連結（`parseDecisionArchiveLinks`，略過 fenced code），連結文字或檔名寫了範圍（`D001～D185`、`D001-D185`）的，先讀範圍涵蓋該編號的檔，再依序讀沒寫範圍的（`decisionArchiveCandidates`）；找到就顯示該檔的區塊（`extractDecisionDetail`，與熱檔同一個函式），讀的時候顯示「讀取封存的詳細紀錄中…」，讀不到或都沒有就顯示原本的「（無詳細紀錄區塊）」，不報錯。範圍 id（`D001-D012`）不查封存。
- 🔴 只讀、點了才讀：沒展開時不讀任何封存檔；一律經 `fs:readFile`（`${ctDirPath}/<相對路徑>`，與熱檔同一條 channel，遠端視窗由主機讀；T1141 起帶 CT 讀取上限 `{ maxBytes: CT_FILE_READ_LIMIT_BYTES }`，與 `readCtFile` 同一個 options）。不寫任何 CT 檔、不新增 IPC。
- 🔴 路徑：`resolveDecisionArchivePath` 只收相對於 `_ct-workorders/` 的 `.md` 路徑，解析 `.` / `..` 後仍在 `_ct-workorders/` 之下才讀；絕對路徑、磁碟代號、`~`、URL / `file:`、UNC、`..` 跑出目錄、熱檔自己一律略過（不讀）。
- 快取：每個封存檔讀過（含讀不到）就記在元件記憶體，同一檔不再讀；面板重新載入決策日誌（`_ct-workorders/` 或工作區 `.git` 的 `fs:changed` → `reloadAll` → 新的 `decisions` 陣列）、熱檔內容改變、換 CT 資料夾時清掉。🔴 `DecisionsView` 不自己訂閱 `fs.onChanged`（面板已經訂閱；既有測試的 mock 只保留最後一個訂閱者，多訂一次會把面板的擠掉）。
- 唯一實作：`resolveDecisionArchivePath` / `parseDecisionArchiveLinks` / `decisionArchiveCandidates` / `extractDecisionDetail`（`src/types/decision-log.ts`）、`useArchivedDecisionDetail`（`DecisionsView.tsx`）；字串 `controlTower.decisions.loadingDetail`。
- 合併標題（T1195，CT 6.17.0）：`### D<起>～D<迄> <日期> — <標題>`（也接受 `~` / `〜` / `-` / `--` / `–` / `—`；🔴 兩端都要有 `D`，所以 `### D030 - 2026-12-30 …` 不是範圍）是範圍內每個編號的詳情；先找該編號自己的標題，找不到才找涵蓋它的合併標題（起 > 迄的不算）。單一編號標題的行為不變。唯一實作 `extractDecisionDetail` 內的 `mergedHeadingCovering`。

### 索引封存檔（PLAN-080 / T1195，CT 6.17.0）

- 用途：CT 6.17.0 收斂決策日誌時，把已封存範圍的**索引列**也從熱檔搬到 `_ct-workorders/_archive/decisions/_decision-index-D<起>-D<迄>.md`（三位數補零、範圍不重疊；開頭兩行說明，接著一張 `| ID | 日期 | 決策 | 相關工單 |` 表，倒序，沒有詳細紀錄），並在熱檔 `## 封存` 段加一條連結。舊 BAT 的決策頁只讀熱檔索引，CT 一搬清單就靜默變短；所以 CT 只在 `bat_whoami` 有 `ctDecisionIndexArchive`（見 [helper-query-channels.md](helper-query-channels.md)）時才搬。
- 連結判斷：`## 封存` 段的連結（`parseDecisionArchiveLinks`，與 W4 同一套路徑規則：解析 `.` / `..` 後仍在 `_ct-workorders/` 之下）中，**檔名**以 `_decision-index-` 開頭的就是索引封存檔（`isDecisionIndexArchivePath` / `parseDecisionIndexArchiveLinks`）；資料夾名稱不算。索引封存檔不當詳情候選（`decisionArchiveCandidates` 排除），詳細紀錄封存檔 `_decision-log-D<起>-D<迄>.md` 照 W4。
- 讀法：面板 `loadDecisions`（`ControlTowerPanel.tsx`）讀完熱檔後，對每個索引封存檔呼叫 `readDecisionIndexArchiveCached`（`src/lib/ct-read-cache.ts`，kind `decision-index`）：`readCtFile`（帶 `CT_FILE_READ_LIMIT_BYTES`，舊 bat-server 照既有降級）＋`parseDecisionIndexArchive`（只讀表格，第三欄 `決策` 或 `標題` 都認；沒有標題 fallback）。索引封存檔不在 `_ct-workorders/` 根目錄，stamp 照舊 `fs:stat`（T1141 規則：mtime 與 size 都沒變就用上次解析結果；讀不到的不保留、下一輪再讀）。
- 合併：`mergeDecisionEntries(熱檔列, [各檔的列])`：以 ID 去重（熱檔優先，其次連結順序在前的檔），依 ID 的數字（最後一段數字，`D001-D012` 算 12，沒有數字排最後）倒序，同數字保持原順序。筆數徽章、總數、搜尋、「顯示更多」都作用在合併後的清單；`DECISIONS_PAGE_SIZE` 分頁與封存詳情規則不變。
- 🔴 沒有索引封存連結的熱檔：不讀任何其他檔，清單 = `parseDecisionLog` 的輸出，順序逐字不變（既有測試不改）。
- 🔴 讀不到（不存在、太大、讀取錯誤）：熱檔的列照常顯示，另在清單上方列一行「清單少了一個索引封存檔的決策：<原因>」（原因 = `formatCtReadError` 的文字，或「找不到 <檔>」），一檔一行；不得靜默少列。字串 `controlTower.decisions.indexArchiveIssue` / `indexArchiveMissing`，型別 `DecisionIndexIssue`／`formatDecisionIndexIssue`（`ControlTowerPanel.tsx`）。切換工作區的快照（T1187）一起保留這些提示。
- 🔴 不新增 IPC channel、不寫任何 CT 檔；日誌不記內容。
- 實測（T1195，vitest 內計時，Intel Core Ultra 7 270K Plus、Node 26.15.1，每輪 20 次）：合成 268 KB / 1,500 列索引封存檔＋本 repo 熱檔（474 KB），`parseDecisionLog`＋連結解析＋索引解析＋合併中位數 1.5～1.6 ms、最大 3.6 ms；合成 311 KB 熱檔時中位數 1.6～1.7 ms。測試 `src/types/__tests__/decision-index-archive-t1195.test.ts`「performance」（`T1195_PERF=1` 印數字、`T1195_HOT_FILE=<熱檔>` 改用實際熱檔）。
- 驗證：`src/types/__tests__/decision-index-archive-t1195.test.ts`（連結判斷、兩種欄名、去重與倒序、合併標題）、`src/components/__tests__/decisions-index-archive-t1195.test.tsx`（面板：合併、徽章與搜尋、缺檔 / 太大 / 讀取錯誤的提示、`_ct-workorders/` 外不讀、沒有連結不多讀、stamp 沒變不重讀）。

### 實測（T1140）

| 情境 | 修改前 | 修改後 |
|---|---|---|
| T1137 harness（Electron 45.2.1，1 萬列 `dlog-10000x100`，同一次執行量新舊兩版，7 次中位數）切到決策頁 | 255.2 ms | 7.7 ms |
| 同上，清空搜尋框 | 448.7 ms | 10.0 ms |
| 隔離 BAT 實例，合成 1 萬列（368 KiB）切到決策頁（含一次 `setTimeout(0)`） | — | 15.8 ms |
| 同上，清空搜尋框 | — | 8.8 ms |

隔離實例另以本 repo 的熱檔＋4 個封存檔複本展開 D150 / D300 / D500 / D700（各在一個封存檔），都看得到詳情。原始數字見 T1140 回報區。

## 重讀時跳過沒變的檔（PLAN-077 W5 / T1141）

- 用途：`_ct-workorders/` 的 `fs:changed`（塔台每回合都寫檔）讓指揮塔 `reloadAll` 與待辦分頁 `loadInboxFiles` 各自把全部熱區工單重讀、重新解析；T1137 量到成本由熱區工單張數決定（533 張 148 ms），遠端工作區每輪把全部熱區工單（本 repo 約 9.4 MB）再傳一次。
- 規則（唯一實作 `CtReadCache`，`src/lib/ct-read-cache.ts`）：
  - 讀之前先 `fs:stat`；`mtimeMs` 與 `size` 都等於上一次讀取前取得的值 → 沿用上一次的結果（工單沿用 `parseWorkOrder` 的結果，其他檔沿用讀到的內容），不呼叫 `fs:readFile`。
  - stamp 在讀取**之前**取：兩者之間檔案被寫，下一輪 stamp 不同，會再讀。
  - `fs:stat` 丟例外、回 `null`（檔案不見）、回傳不是 `{ mtimeMs: number, size: number }`（舊 bat-server 的形狀若不同）→ 照舊讀、不留結果。上一次讀取是錯誤 / 檔案不見（`keep` 為假）→ 下一輪照舊讀（所以不存在的 sprint-status 候選、epics 等每輪仍會問一次）。
  - ~~`clear()`：指揮塔 ↻（`forceRefresh`）、換工作區（`readCacheFor` 只給目前顯示的工作區，切換時丟掉舊的）、面板隱藏（隱藏時沒有監看）；待辦分頁的快取跟著 `InboxDataSource` / `InboxStateSource` 的 effect（換資料夾、卸載就沒有）；待辦分頁的 ↻ 呼叫 `loadInboxFiles` 時不帶快取 = 全部重讀。~~（T1141 原文；T1187 起改為下一點「跨工作區共用」，U-281：B）`clear()` 之前開始的讀取不會把結果放回快取，也不會分給 `clear()` 之後的讀取。
  - 跨工作區共用（T1187，參考 PR #43，U-281：B / D1101）：見下方「跨工作區共用快取與切換快照（T1187）」。換工作區、面板隱藏、待辦資料來源卸載都**不再**清快取；↻（指揮塔與待辦分頁）就地清掉該工作區的快取＝全部重讀。`InboxStateSource`（其他工作區的 `⏸N`）仍是自己掛載期間的一份，不進共用池。
  - 檔案離開目錄 → 該檔的結果被丟掉（`cachedReadMany` 後 `retain`）。
  - 工單一次最多 `CT_READ_CONCURRENCY` = 8 個同時 stat / 讀（原本逐張依序）；結果依檔名順序處理，去重與排序不變。
  - 套用範圍：指揮塔的熱區工單、`_bug-tracker.md`、`_backlog.md`（含補優先級讀的 PLAN 檔）、`_decision-log.md`、`_tower-state.md` / `_tower-config.yaml`、epics、sprint-status；待辦分頁的 `_tower-state.md`、`_bug-tracker.md`、`_backlog.md`、`_tower-config.yaml` 與每張熱區工單、其他工作區的 `InboxStateSource`。封存區（含封存才讀）不經快取（只在切換與 ↻ 時讀）。
  - 🔴 不新增 IPC（`fs:stat` / `fs:readFile` / `fs:readdir` 原有 proxied channel）、不寫任何 CT 檔、快取只在記憶體。
  - 列目錄一併取 stamp（T1186，參考 PR #43）：指揮塔 `loadWorkOrders` 與待辦分頁 `loadInboxFiles` 列 `_ct-workorders/` 時帶 `fs:readdir(dir, { withStats: true })`；主機端（`electron/handlers/fs.ts` `addReaddirStats`）以 `FS_READDIR_STAT_CONCURRENCY` = 16 個並行 stat，替每個**檔案**加上 `mtimeMs` / `size`（目錄不加；單一檔 stat 失敗 = 那一筆沒有 stats，其他照常；整個目錄讀不到照舊回 `[]`；只有中繼資料、不含內容；沿用 `isPathAllowed`）。不帶參數的呼叫回傳逐字不變；preload 只有傳了 options 才多送第二個參數（其他呼叫者送出的內容不變）。遠端：path-aware 只轉第一個字串參數（`first-string`），回傳的 `path` 照舊轉換、其他欄位原樣保留；不新增 channel、不改 `PROXIED_CHANNELS` / `HELPER_CHANNEL_ROLES`。
  - 快取怎麼用：`stampsFromReaddirEntries`（`src/lib/ct-read-cache.ts`）把列目錄的結果轉成 `path → stamp`，`cachedReadMany(…, knownStamps)` / `cachedRead(…, knownStamp)` 拿到**可用**的 stamp 就不呼叫 `fs:stat`；沒有 stamp 或形狀不符 → 照舊 `fs:stat`。舊 bat-server 不認得這個參數、回傳沒有 stats → 每檔 `fs:stat`，結果與 T1141 相同（`src/components/__tests__/ct-readdir-withstats-t1186.test.tsx`）。列目錄也發生在讀檔之前，「stamp 在讀取之前取」的規則不變。待辦分頁的 `_tower-state.md` / `_bug-tracker.md` / `_backlog.md` / `_tower-config.yaml` 以檔名從同一份列表取 stamp；~~指揮塔的這幾個檔各自讀取（不經列表），照舊 `fs:stat`。~~（T1186 原文；T1190 起見下一點）封存區列目錄不帶參數。
  - 指揮塔的根目錄檔沿用同一輪的列表 stamp（T1190，T1187 選做）：`reloadAll` 每一輪先發**一次** `fs:readdir(<folder>/_ct-workorders, { withStats: true })`，包成 `CtDirListing`（`createCtDirListing`，`src/lib/ct-read-cache.ts`）交給 `loadWorkOrders`（用 `entries`，不再自己列目錄）與讀固定路徑的根目錄檔的 loader：`loadBugs`（`_bug-tracker.md`）、`loadBacklog`（`_backlog.md`）、`loadDecisions`（`_decision-log.md`）、`loadTowerOverview`（`_tower-state.md`、`_tower-config.yaml`）。這幾個 loader 以檔名 `stampOf(name)` 取 stamp 交給 `readCtFileCached` / `cachedRead`，列表有可用 stamp 時不呼叫 `fs:stat`。所以每一輪列 `_ct-workorders/` 的次數不變（1 次），這 5 個檔的 `fs:stat` 從 5 次變 0 次（列表有 stamp 時）。
    - 🔴 退回 `fs:stat`（照舊）：列目錄失敗、回傳不是陣列、該檔不在列表裡（或列成目錄）、該筆沒有可用的 `mtimeMs` / `size`（舊 bat-server 不認得 `withStats`）→ `stampOf` 回 `undefined`，`CtReadCache` 照舊 `fs:stat`。`stampOf` 不丟例外；列目錄失敗時 `loadWorkOrders` 照舊進「沒有 `_ct-workorders/`」的分支。
    - 🔴 loader 單獨被呼叫（沒有列表：例如總覽設定編輯的 `CONFLICT` 重讀 `loadTowerOverview()`）→ `ctDirListingFor` 回 `null`（不是本輪 `CtDirListing`、或是別的目錄的列表、或是事件物件都一樣），照舊 `fs:stat`；`loadWorkOrders` 自己列目錄。
    - 不變：stamp 在讀取前取得（列目錄先於讀檔）；stat / stamp 失敗、檔案不見、上次是錯誤 → 重讀；↻ 全部重讀；共用快取與 in-flight 去重；只在記憶體；`[ct-read-cache]` 日誌條件；解析結果與錯誤顯示。不經列表的來源照舊：`sprint-status.yaml`、`_bmad` 下的檔、global / 預設兩層、封存子目錄、決策封存檔、`_backlog.md` 補優先級讀的 PLAN 檔；`readCtFile` 分辨「不存在 / 讀不到」的 `fs:stat`（只在讀取失敗時）與總覽「沒有摘要、沒有最後更新」時取修改時間的 `fs:stat` 也照舊。
    - 取捨：這 4 個 loader 現在要等列目錄回來才讀檔（原本是先 `fs:stat` 再讀，同樣是一次往返）；列目錄的主機端會 stat 整個目錄（T1186 已經在做，指揮塔本來每輪就列一次），所以不多花主機端工作。
    - 測試：`src/components/__tests__/ct-root-files-listing-stamp-t1190.test.tsx`（一輪列一次、根目錄檔 0 次 stat、沒變不讀、變了只讀變的、舊 server 每檔 stat 且畫面相同、列表缺檔時只 stat 那一檔、`createCtDirListing` 的失敗 / 形狀 / 目錄 / 缺 stamp、`ctDirListingFor` 的單獨呼叫與事件）。
  - 換工作區清空畫面（T1186，PR #43 的最小版）：`ControlTowerPanel` 在工作區改變的**同一次 render** 清空工單、讀取錯誤、sprint、BUG、Backlog、決策、BMad、封存資料與總覽輸入，`loading` 設為真（下一次載入結束它），工單 baseline 重設（BUG-127：回切時不報離開期間的狀態變化）；新工作區的資料讀到才顯示，不會短暫出現上一個工作區的工單。原本清總覽輸入的 effect 併進這一段。T1187 起：切回看過的工作區（共用池裡還有它的快照）時改為先顯示快照，沒有快照時照這裡清空。
  - 實測（T1186，本機 Windows 11，合成工作區：533 張工單各約 18 KB＋狀態檔 35 KB＋決策日誌 91 KB；「沒有檔案變更」一輪 = 列目錄＋每檔 stamp，即 T1141 快取在讀檔前要做的事；暖身 1 次後 7 次中位數；同一份程式在同一次執行裡量新舊兩種呼叫方式）：

| 情境 | 主機 handler 直接呼叫 | localhost WSS（headless bat-server） | 呼叫次數 |
|---|---|---|---|
| 修改前：`fs:readdir` ＋ 535 次 `fs:stat`（8 個並行） | 4.3 ms | 13.0 ms | 536 |
| 修改後：`fs:readdir(dir, { withStats: true })` | 2.8 ms | 3.5 ms | 1 |

    回應總量相近（約 103 KiB）。本機 Electron IPC 沒有量（測試環境沒有 Electron renderer）。〔推論〕真實網路的遠端工作區每輪省下約 535 ÷ 8 ≈ 67 批 stat 往返，指揮塔與待辦分頁各一份。
- 日誌：每輪工單一行 `[ct-read-cache] panel orders: <N> unchanged, <M> read` / `inbox orders: …`（只有數字，不記路徑與內容）。
- 行為變化：drift 遙測（`ctDrift.log`，T0348）只在工單被重新解析時送（每次檔案變更一次），不再每輪重送。T1187 起改在共用的 `loadCtWorkOrder` 裡送：誰先解析（指揮塔或待辦分頁）都送一次；同一 renderer 內換工作區再回來、沒有變更的檔不再送。
- 實測（T1141，本機 Windows 11，T1137 的合成工作區 `ws-533wo-1300x70-state0.035`：533 張工單＋決策日誌 1,300 列＋狀態檔 35 KB；一輪 = readdir＋每張工單＋決策日誌＋狀態檔；暖身 1 次後 7 次中位數）：

| 情境 | Electron 45.2.1 IPC | 讀到的內容 | localhost WSS | WSS 回應 frame |
|---|---|---|---|---|
| 修改前（每張依序讀） | 151.6 ms | 535 檔 / 9.57 MB | 144.8 ms | 9.77 MB |
| 修改後，第一輪（空快取：stat＋讀全部，8 個並行） | 58.7 ms | 535 檔 / 9.57 MB（另 535 次 stat） | 119.0 ms | 9.82 MB |
| 修改後，沒有檔案變更 | 12.8 ms | 0 | 14.8 ms | 162 KB（535 次 stat） |
| 修改後，1 張工單＋狀態檔變更（塔台一回合的典型） | 12.2 ms | 2 檔 / 52.7 KB | 14.1 ms | 216 KB |

  localhost WSS 只含序列化＋TLS＋ws 分框；真實網路要另加每次呼叫的延遲與「位元組 ÷ 頻寬」（〔推論〕修改前 535 次依序往返＋9.8 MB；修改後約 535 ÷ 8 ≈ 67 批 stat 往返＋數十 KB）。
- 已知限制：
  - mtime 與 size 都不變的改寫（同一毫秒內寫入同樣長度的不同內容、或工具刻意還原 mtime）不會被看到，要按 ↻ 或等下一次變更。
  - 第一輪多了每檔一次 `fs:stat`（遠端多 535 次小往返；以 8 個並行抵消）。T1186 起列目錄帶回 stamp 的主機不再 stat 列表裡的檔；舊 bat-server 照舊。
  - ~~指揮塔與待辦分頁各有一份快取（各自 stat），不共用結果。~~ T1187 起共用（見下一節）。

## 跨工作區共用快取與切換快照（T1187）

- 用途：回到看過的工作區時不重讀沒變的檔、畫面先顯示上次的內容（參考外部 PR #43 的 ②；T1183 認同方向並找到四個缺陷；U-281：B 採用並改 T1141 規則，D1101）。
- 🔴 規則（T1141 規則改變，其餘不變）：
  - 同一個 renderer 內，指揮塔與待辦分頁對同一個工作區用**同一份** `CtReadCache`（`getSharedCtReadCache(folder)`），保留最近 `CT_SHARED_CACHE_MAX_WORKSPACES` = 8 個工作區（LRU；第 9 個擠掉最久沒用的，被擠掉的那份就地 `clear()`）。每次載入時才向池子要快取、不持有，所以被擠掉後拿到的是新的一份、不會拿著脫離池子的那份。
  - 不同視窗（detached、遠端 profile）各自一個 renderer、各自一份模組狀態，不跨視窗共用。
  - 其餘 T1141 規則不變：stamp 在讀取前取得；stat / stamp 失敗、形狀不符、檔案不見、上次是錯誤 → 重讀；↻ 一律全部重讀；只在記憶體（不持久化）。T1139 讀檔上限、`acquireDirWatch`、`inboxVerdict`、「唯讀、不新增 channel」、T1186 的 `withStats` fallback 不變。
  - 同時冷讀：同一個 (kind, 路徑, stamp) 已在讀時，後到的呼叫者拿同一個 promise（每檔只讀、只解析一次）；`clear()` 之後的讀取不會拿到 `clear()` 之前的那個。每次載入的 `[ct-read-cache] … unchanged, … read` 用自己的計數（`statsOut`），兩個呼叫者不互相吃掉。
- 快照：指揮塔每個載入在套用結果後把結果存進該工作區的快照（工單、讀取錯誤、sprint、BUG、Backlog、決策、BMad、總覽的狀態檔 / project 設定）；換到看過的工作區時，在同一次 render 先顯示快照，`loading` 照舊為真，重讀完成後更正。工單 baseline 重設，這次重讀不跳 toast（BUG-127）。沒有快照（沒看過、被 LRU 擠掉、↻ 後）→ T1186 的同步清空。不存：封存清單（跟著「含封存」開關讀）、global / 預設設定層（總覽顯示時重讀）、展開的卡片。🔴 讀快照（`peekWorkspacePanelSnapshot`）是純讀取、不改 LRU 順序，在 render 期間呼叫；寫快照只在載入完成後（不在 render 期間），StrictMode 雙 render 沒有副作用。
- PR #43 的四個缺陷與修法（T1183 指出；重現測試 `src/components/__tests__/ct-shared-read-cache-defects-t1187.test.tsx`，在 PR #43 head `0b862cf5` 上 5 項全部失敗，修正後通過）：
  1. **同一個 kind 兩種結果形狀**：指揮塔與待辦分頁都用 `ct-file` / `order` 讀同一路徑，但錯誤形狀不同（指揮塔 `{ kind: 'error', error: CtReadError }`，待辦分頁字串或沒有）；共用（in-flight）時對方的錯誤交過來，指揮塔失去「檔案太大」的訊息。修法：**兩邊共用同一個讀檔＋解析函式**（`readCtFile` / `readCtFileCached` 給 `ct-file`，`loadCtWorkOrder` / `readCtWorkOrdersCached` 給 `order`，都在 `src/lib/ct-read-cache.ts`），一個 kind 只有一種形狀；待辦分頁需要字串時取 `error.error`。取捨：kind 分開比較簡單，但同時冷讀時兩邊各讀一次、也不能沿用對方的結果，失去共用的意義。錯誤標籤一律 `_ct-workorders/<檔名>`。`readCtFile` 自 `ControlTowerPanel.tsx` 移到這裡，原名照舊從面板 re-export。
  2. **drift 遙測漏送**：`ctDrift.log` 原本寫在指揮塔自己的載入裡，待辦分頁先解析、指揮塔沿用時就不送。修法：移到共用的 `loadCtWorkOrder`，以「解析結果第一次產生」為準送一次。
  3. **↻ 刪掉整個槽**：PR 的 `clearSharedCtReadCache(folder)` 把槽從池子刪掉，待辦資料來源拿著的那份脫離共用池，下一次變更時全部重讀、也不再與指揮塔共用。修法：↻ 就地 `clear()` 並丟掉快照，槽留在池子裡；呼叫者每次載入才向池子要快取。
  4. **池子的鍵一律小寫**：`toPathKey` 轉小寫讓大小寫敏感主機上的 `/home/u/Proj` 與 `/home/u/proj` 共用一槽（也共用快照，切換時會短暫顯示另一個資料夾的工單）。修法：新增 `toFolderIdentityKey`（`src/utils/filePathKey.ts`）：分隔字元與尾端斜線的處理同 `toPathKey`，只在 Windows 路徑（磁碟代號 `C:/…`、UNC `//server/…`）轉小寫；`toPathKey` 本身與其他呼叫者不變。
- 測試：上述缺陷檔；`src/components/__tests__/ct-shared-read-cache-t1187.test.tsx`（LRU 第 9 個擠掉最舊的、↻ 就地清、讀快照不改 LRU、同時冷讀每檔一次、待辦資料來源卸載後再掛載不重讀、切回顯示快照且不讀不 stat 沒變的工單、重讀更正快照且不跳 toast、沒看過的工作區照 T1186 清空、StrictMode 下 A → B → A → B、面板隱藏後再顯示不重讀）。T1141 / T1186 / T1139 既有測試不改照過。
- 實測（T1187，jsdom＋零延遲的 mock fs，合成工作區 533 張工單各約 18 KB＋狀態檔 35 KB＋決策日誌 91 KB；指揮塔＋待辦資料來源同時掛載，A → B → 切回 A 的第一輪；暖身 1 次後 7 次中位數；同一份量測測試在修改前 `ae9af781` 與修改後各跑一次）：

| 情境 | `fs:readFile` 次數 | 讀到的內容 | `fs:stat` 次數 | A 的工單第一次出現 | 到不再 loading |
|---|---|---|---|---|---|
| 修改前（T1186：切換即清、兩邊各一份） | 1,080 | 19.9 MB | 24 | 36 ms | 108.5 ms |
| 修改後（共用、保留、快照） | 11（都是不存在、每輪照規則會問的檔） | 0 | 24 | 28.1 ms（同一次 render 的快照） | 123.5 ms |

  時間只反映 jsdom 裡 render 533 張卡片的成本（mock fs 沒有延遲，兩版的總時間在雜訊內）；本機 Electron IPC 與遠端工作區沒有量。〔推論〕遠端工作區切回時省下約 1,080 次讀檔往返與約 20 MB 傳輸（指揮塔與待辦分頁各一份），畫面在送出任何 IPC 之前就有內容。24 次 `fs:stat` 是指揮塔各自讀取的根目錄檔與不存在的候選檔（選做「沿用列目錄的 stamp」未做，見 T1187 回報區；T1190 已做，見上一節「指揮塔的根目錄檔沿用同一輪的列表 stamp」）。
- 已知限制：
  - 記憶體：最多 8 個工作區的解析結果與 `ct-file` 原文（含決策日誌）留在 renderer，換工作區不釋放；被擠掉或關窗才釋放。
  - 快照是上次離開時的內容：離開期間的變更在重讀完成前看不到（`loading` 為真期間）。
  - 測試換一個 `window.electronAPI`（不同的 `fs.readFile`）時池子重來（`syncBinding`），讓測試彼此隔離；app 內同一 renderer 不會換。

## 已知限制

- global / 預設兩層不監看：在 BAT 外改 global config 或升級 CT 後，要切回總覽或按 ↻ 才會更新。
- 編輯設定（PLAN-073）：
  - 雜湊比對到 `rename` 之間仍有極短的競爭窗。反方向有保護：塔台的 `*config --save` 是 LLM 以 Edit / Write 改檔，Claude Code 的 Edit 會發現檔案被改過、要求重讀。
  - 塔台分頁以 `customEnv` 另設 `CLAUDE_CONFIG_DIR` 時，BAT 主機的 env 與該分頁不同，總覽讀 / 寫的 global 檔可能不是該塔台用的那個，BAT 無從得知。
  - global 只有舊路徑時寫舊檔，不替使用者遷移。
  - 不偵測 adapter 是否存在（不做 CT `*config methodology` 的「解析結果」欄）。
  - 舊 bat-server（有 `ct:read-config-sources`、沒有 `ct:update-config`）要等第一次儲存被拒才知道，之後兩層停用。
  - 寫入後不通知塔台；畫面上的生效值是磁碟上的值，執行中的塔台可能還在用舊值（session 層也不顯示）。
- 引用區塊狀態（T0702）只支援盤點到的格式：引號後直接是 `狀態`（不含粗體，粗體 `> **狀態**：` 原本就由粗體規則讀到）；legacy 檔的其他欄位（工單編號、時間）寫在引用區塊時仍讀不到。
- 不在 BAT frontmatter 列舉內、也不是別名的狀態（例 BAT 封存區 3 檔的 `CLOSED`）仍顯示為 `⚠️ Invalid`（列在進行中工單，勾「含封存」才會看到封存的）。
- BAT 介面目前只有深色主題（`settings.theme` 沒有 UI 效果），沒有淺色畫面可驗。
- 決策頁（T1140）：封存檔本身超過 CT 讀取上限（4 MiB；舊 bat-server 512 KiB）時讀不到，顯示「（無詳細紀錄區塊）」。`_ct-workorders/` 的監看不保證回報子目錄的變更，只改 `_archive/decisions/` 下的檔（熱檔不變）時，已快取的詳情要等下一次 `_ct-workorders/` 變更或切換工作區才重讀。「顯示更多」按到全部時仍會畫出全部列（使用者自己要的）。
- 索引封存檔（T1195）：去重以 ID 字串比對，同一個決策在熱檔與封存檔寫成不同補零（`D001` / `D1`）時會出現兩列；CT 6.17.0 一律三位數補零，沒有實例。索引封存檔超過 CT 讀取上限時整檔的列不顯示（有提示）。

## 驗證清單

- 讀檔上限（T1139）：`electron/__tests__/fs-read-limit-t1139.test.ts`（`clampFileReadLimit`、不帶參數逐字不變、帶參數的夾值與 `limit`、拒絕與讀取失敗不變、proxied 路徑轉換保留 `options`、headless bat-server wire level）；`src/components/__tests__/ct-read-limit-t1139.test.tsx`（面板與待辦分頁每個讀取都帶 4 MiB、600 KiB 決策日誌讀得到、`limit` 與舊 server 的 512 KB、總覽錯誤帶大小、非 CT 讀取的 source guard）；`control-tower-panel-read-errors.test.tsx`（舊 server 的回應形狀）。
- 重讀時跳過沒變的檔（T1141）：`src/components/__tests__/ct-reload-skip-unchanged-t1141.test.tsx`（mtime / size 任一不同才讀、stat 失敗 / null / 形狀不符一律讀且不留、錯誤下一輪重讀、`clear()` 與進行中的讀取、kind 分開與離開目錄的檔、面板 `fs:changed` 只讀變更的檔、↻ 全讀、刪除的工單離開清單、與 stat 為 null（全讀）時畫面相同、舊 server / 沒有 stat handler、待辦 `loadInboxFiles` 帶快取與全讀結果相同、`InboxDataSource` 跨 `fs:changed`）；`tower-overview.test.tsx` / `tower-config-edit-dialog.test.tsx` 的 `fs:stat` mock 改成內容改了 mtime 就變（`diskStat`）；`decisions-view-batched-t1140.test.tsx`（封存檔讀取帶 CT 上限）。
- 單元測試：`src/lib/__tests__/ct-tower-overview.test.ts`（摘要有 / 無 / 壞掉、`summary_version` 2、各種不合格的版本與 kind、最後更新 fallback、預設表、config 平 / 巢狀 / 壞掉、三層缺任一層、只在上層出現的鍵、工單分類、無 `status` 的工單檔；T0702：BMad-Guide `T0098` / `T0099-audit-report` 檔頭原文、引用區塊各寫法、報告檔仍 `UNKNOWN`、表頭搶先匹配、`PAUSED`、`TODO` 別名與 drift）；`src/components/__tests__/tower-overview.test.tsx`（畫面各狀態、R4 計數與同編號去重、T0702 計數 / 徽章 / 按鈕 / 總覽列出、R2 來源與被覆蓋值、遠端不支援、R3 sprint 區塊、R5 監看觸發更新與可見 / 重新整理重讀）；`electron/__tests__/ct-config-sources.test.ts`（候選順序、新路徑優先、過大檔案、註冊；T0711 `installs`）；T0711 兩種安裝並存的提示：`ct-tower-overview.test.ts` 的 `dualInstallNotices`、`tower-overview.test.tsx` 的「CT installed both as a zip and as a plugin」；`electron/remote/__tests__/path-aware-channels-coverage.test.ts`、`headless-parity.test.ts`（channel 分類與 headless 註冊）。
- T0998：`src/lib/__tests__/ct-frontmatter-summary.test.ts`（欄位清單與順序、空值 / 陣列 / 物件 / 數字、截斷與全文、點號欄位、`skipKeys`、Date、非物件、`parseCtFrontmatterObject` 失敗與 kind 不符、tooltip 文字）；`src/components/__tests__/ct-card-tooltip-frontmatter-t0998.test.tsx`（四個頁籤的 tooltip、三個頁籤的表格、HTML 不解譯、解析失敗不顯示表格、表格內點擊不收合、既有按鈕仍在、決策沒有表格）。
- 編輯設定（PLAN-073）：`src/lib/__tests__/ct-config-edit.test.ts`（規則分類、值的檢查、逐行改寫的各種格式與拒絕、CT 6.6.0 原文與本 repo `_tower-config.yaml` 逐鍵改值 / 移除 / 新增）；`electron/__tests__/ct-config-update.test.ts`（global 新 / 舊 / 建立、`CLAUDE_CONFIG_DIR`、`CONFLICT`、`NOT_ALLOWED`、原子寫入重試、日誌）；`electron/remote/__tests__/headless-ct-config-update.test.ts`（headless 經 `SyncedWorkspaceRoots`）；`src/components/__tests__/tower-config-edit-dialog.test.tsx`（每種控制項、層的選擇與停用原因、移除按鈕、覆蓋 / 與下層相同 / 舊路徑提示、`expectedHash`、`CONFLICT` 重讀、錯誤碼文字、舊 server 停用、新增設定、Esc = 取消、點遮罩不關閉、儲存後 toast 與 global 重讀）；`dialog-escape.test.tsx` / `dialog-no-outside-close.test.tsx` 的 source guard；e2e `e2e/t1071-ct-config-edit.spec.ts`（隔離實例：scratchpad 工作區改 project 值，檔案只改一行、註解保留、畫面更新；改 global 只寫到隔離 home 的 `CLAUDE_CONFIG_DIR`）。
- 索引封存檔與合併標題（T1195）：`src/types/__tests__/decision-index-archive-t1195.test.ts`、`src/components/__tests__/decisions-index-archive-t1195.test.tsx`；能力鍵 `electron/__tests__/terminal-query-handlers.test.ts`、`scripts/__tests__/bat-mcp.test.mjs`「T1195」。
- 決策頁（T1140）：`src/types/__tests__/decision-log-archive.test.ts`（路徑留在 `_ct-workorders/` 之下與各種拒絕、`## 封存` 區連結與範圍、fenced code、候選順序、範圍 id、封存檔的區塊、`parseDecisionLog` 不變）；`src/components/__tests__/decisions-view-batched-t1140.test.tsx`（1 萬列只畫 300、顯示更多、最後一批、全部畫得下不顯示、搜尋計數與清空、重新載入；熱檔詳情不讀檔、封存檔只讀一次並先顯示讀取中、找不到 / 讀不到、跑出目錄的連結不讀、重新載入後重讀（同一份資料的重繪不重讀）、不訂閱 `fs.onChanged`、沒有 `ctDirPath` 不讀）。
- 實機（T0701 以隔離實例執行，見工單回報區）：BAT 工作區（沒有摘要）、BMad-Guide（有摘要、沒有 sprint-status.yaml）、scratchpad 工作區（摘要 + 巢狀 config）；外部改 `_tower-config.yaml` / 摘要 `todo` → 不按按鈕約 0.6 s 內更新 → 改回原值，`git diff` 乾淨。


## CLAUDE.md 原文（T1151 移出）

T1151（2026-12-20）把 CLAUDE.md 對應小節瘦身到摘要。下列是瘦身前 CLAUDE.md 該節被改寫或移出的行，逐字保留（含 🔴 必守規則的完整原文）；CLAUDE.md 仍留每條 🔴 規則句、唯一實作位置與本檔連結。本檔上文與下列原文不一致時，以較新的上文為準，並在改功能時一起更新。

### 指揮塔總覽（T0701，D184）

- 唯一實作：解析 `src/lib/ct-tower-overview.ts`（純函式）、畫面 `src/components/TowerOverview.tsx`、讀檔與監看 `ControlTowerPanel.tsx`（`loadTowerOverview` / `loadConfigSources`）；global / 預設兩層經 proxied `ct:read-config-sources`（`electron/handlers/ct-config.ts`，本機與 headless 共用，路徑固定在回答主機的家目錄）。🔴 遠端工作區不得讀本機檔案冒充；舊 bat-server 沒有 handler → 顯示無法讀取。
- 編輯設定（PLAN-073，T1070 / T1071）：每列「✎」與「＋ 新增設定」開 Dialog，可改值或「移除此層設定（改用下層的值）」（不寫 reset）。🔴 必守：一次只寫一個鍵；逐行改寫＋寫回前以 `CORE_SCHEMA` 重新解析，只有目標鍵改變才寫（js-yaml 不輸出）；雜湊比對顯示時所讀內容（不符 `CONFLICT`、重讀）；`ct:update-config` 不進 `HELPER_CHANNEL_ROLES`、handler 另拒 `ctx.helper`；日誌不記值；只寫檔、不通知塔台（下次開工或 `*rescan` 才套用）；舊 bat-server 沒有 handler → 兩層都停用、不退回本機寫。唯一實作：純函式 `src/lib/ct-config-edit.ts`、主機 `updateCtConfig`（`electron/handlers/ct-config.ts`）、畫面 `src/components/TowerConfigEditDialog.tsx`。
- CT 讀檔上限（PLAN-077 W1 / T1139）：`fs:readFile(path, { maxBytes })` 主機端夾在 512 KiB～8 MiB（`clampFileReadLimit`），太大時多回 `limit`；CT 讀取（`readCtFile`、總覽狀態檔 / 設定檔、待辦分頁 `readOptional`）帶 `CT_FILE_READ_LIMIT_BYTES` = 4 MiB，常數唯一在 `src/lib/file-read-limit.ts`。🔴 不帶參數的讀取逐字不變（512 KiB、`{ error, size }`、不回 `limit`），非 CT 讀取不帶參數；「上限 N KB」用 `limit`，舊 bat-server 沒有 → 512 KB。見 docs「讀檔上限（T1139）」。
- 決策頁（PLAN-077 W3 / W4，T1140）：只畫（篩選後）前 `DECISIONS_PAGE_SIZE` = 300 列＋「顯示更多」，搜尋仍搜全部、顯示符合筆數；展開熱檔沒有詳情的 `D###` 時才經 `fs:readFile` 讀熱檔 `## 封存` 區連結的封存檔（路徑解析後須仍在 `_ct-workorders/` 之下，每檔讀一次、面板因 `fs:changed` 重新載入時清快取，元件不自己訂閱 `fs.onChanged`）。🔴 `parseDecisionLog` 輸出與順序不變、不寫 CT 檔；唯一實作 `src/types/decision-log.ts`（常數、`resolveDecisionArchivePath` / `parseDecisionArchiveLinks` / `decisionArchiveCandidates` / `extractDecisionDetail`）與 `DecisionsView.tsx`，見 docs「決策頁：分批顯示與封存決策的詳情」。
- 重讀時跳過沒變的檔（PLAN-077 W5 / T1141）：指揮塔 `reloadAll` 與待辦分頁 `loadInboxFiles` 先 `fs:stat`，mtime 與 size 都沒變就沿用上一次的結果；唯一實作 `CtReadCache`（`src/lib/ct-read-cache.ts`），兩邊只接線。🔴 stat 失敗 / 形狀不符 / 檔案不見 / 上次是錯誤 → 重讀；↻ 一律全部重讀；只在記憶體（換工作區 / 面板隱藏 / 資料來源卸載就清掉）；不新增 IPC。見 docs「重讀時跳過沒變的檔（T1141）」。

### T1195（2026-12-30）改寫前的「指揮塔總覽」節原句

T1195 在「決策頁」一點補索引封存檔時，為了維持 CLAUDE.md ≤ 100,000 字元，同節幾句改短（意思不變）。改寫前原句：

- 決策頁（PLAN-077 W3 / W4，T1140）：只畫前 `DECISIONS_PAGE_SIZE` = 300 列＋「顯示更多」；封存決策的詳情才讀熱檔 `## 封存` 區連結的封存檔（路徑須仍在 `_ct-workorders/` 之下）。🔴 `parseDecisionLog` 輸出與順序不變、不寫 CT 檔；唯一實作 `src/types/decision-log.ts` 與 `DecisionsView.tsx`，見 docs「決策頁」節。
- 自動更新：`_ct-workorders/` 內的來源跟既有 `fs.watch` 的 `reloadAll`；`_ct-workorders/` 外的兩層在總覽變成可見與按 ↻ 時重讀，不另監看、不輪詢。
- 編輯設定一點的開頭：「每列「✎」與「＋ 新增設定」開 Dialog，可改值或移除該層設定。🔴 必守：一次只寫一個鍵；」

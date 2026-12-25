# 指揮塔「史詩」「工作流程」頁的 BMad 偵測（T1178 / T1181）

> CLAUDE.md「指揮塔「史詩」「工作流程」頁的 BMad 偵測（T1178）」節的細節。改這兩頁前先讀本檔。
> 規格依據：BMad-Guide 研究單 T0699「### B. 產出檔結構對照表」（上游 BMAD-METHOD tag v6.12.4 / v7.3.0，附 檔案:行），下稱「T0699 B」。
> v7.3.0 票證樹列表（T1181）另以上游 tag v7.3.0 原始碼核對，見下方「v7.3.0 票證樹（T1181）」。

## 用途與必守規則

指揮塔的「史詩」（`CtTab` `kanban`）與「工作流程」（`workflow`）兩頁顯示專案的 BMad 產出。T1178 前兩頁只認 v6.11 以前的經典流程，
v6.12 spec 流程的專案一律顯示空狀態，而上方標籤列顯示的是 `_ct-workorders/` 的**工單**計數，看起來像「計數有值、列表卻空」。

- 🔴 **計數與列表用同一份結果**：`ControlTowerPanel` 每次重讀只呼叫一次 `loadBmadProject`（`src/lib/bmad-project.ts`），把 `epics` / `workflow` / `detection` / `readErrors`
  存進 state；兩頁的列表、空狀態、標籤列計數全部讀這份結果。標籤列在這兩頁改顯示 `summarizeEpics(epics)` / `summarizeWorkflow(workflow)`
  （`src/types/bmad-epic.ts` / `src/types/bmad-workflow.ts`）與偵測徽章，不再顯示工單計數；其他頁的工單計數不變。
- 🔴 **路徑依 `_bmad` 設定**，讀不到才用 `_bmad-output/`；不得在 consumer 寫死路徑。
- 🔴 **唯讀**：只用 proxied `fs:readdir` / `fs:readFile` / `fs:stat`（經 `readCtFileCached`，T1141 快取照用），不新增 IPC channel、不寫任何 BMad 檔、不新增依賴（TOML 只解析用到的鍵）。遠端工作區照現行讀檔路徑。
- 🔴 **經典流程結果不變**：`parseEpicsFile`、`buildBmadWorkflow`、`PHASE_DEFINITIONS` 的輸出不變（只多 `key` / `badge` / `source` 與 `path` 欄位）；
  只有經典流程時，兩頁的列表與 T1178 前相同。測試：`src/types/__tests__/bmad-project.test.ts`「classic flow (unchanged)」。
- 🔴 **不推測狀態**：沒有 `stories/<id>-*.md` 的故事顯示「未建檔」；SPEC.md 的 `status`（上游沒有這個鍵）只當附註；不以 slug 猜實作 spec 對到哪個故事。
- 🔴 **v7（T1181）**：不執行 `tickets.py`、`uv` 或任何子程序，只用 reader 的 `readText` / `listDir`；`built` 顯示「待驗收」、不算 done；`dropped` 不算完成也不算未完成；
  `blocked_reason` 只照原文放在徽章的 tooltip；讀檔上限 `V7_MAX_CONTAINER_DEPTH` / `V7_MAX_FOLDERS` / `V7_MAX_FILES`（`src/lib/bmad-project.ts` 頂端），超過就停並顯示一行；
  `archive-v6/` 一律不讀。v6 經典與 spec 流程的結果不變（`summarizeEpics` / `summarizeWorkflow` 新增的欄位只在 v7 出現）。

## 原因（T1178 前）

| 位置 | 讀什麼 | 判斷 |
|---|---|---|
| `ControlTowerPanel.tsx` 標籤列（T1178 前 `:1072-1078`，計數 `:958-963`） | `workOrders`（`_ct-workorders/` 工單） | 所有子頁共用；`active` / `done` / `inactive` / `no status` / `total` 全是工單數 |
| `loadEpics`（T1178 前 `:344-371`） | 寫死 `${workspace}/_bmad-output/planning-artifacts/epics.md` | 檔案不存在 → `setBmadEpics([])` |
| `BmadEpicsView.tsx`（T1178 前 `:32-40`） | `epics` | `epics.length === 0` → 「執行 create-epics-and-stories」＋寫死的路徑 |
| `loadBmadWorkflow`（T1178 前 `:310-340`）＋ `PHASE_DEFINITIONS`（`bmad-workflow.ts:35-71`） | 寫死 `_bmad-output/{planning,implementation}-artifacts` 下的固定檔名 | 沒有一個存在 → 全部 `NOT_STARTED` |
| `BmadWorkflowView.tsx`（T1178 前 `:21-31`） | `workflow` | 全部 `NOT_STARTED` → 「尚未啟動 BMad 流程」 |

spec 流程專案沒有 `epics.md`、沒有經典階段檔名，所以列表一定空；標籤列計數來自另一個資料來源（工單），兩者從來不是同一份結果。

## 路徑設定（`resolveBmadPaths`）

| 優先 | 來源 | 鍵 |
|---|---|---|
| 1 | `_bmad/config.toml` → `config.user.toml` → `custom/config.toml` → `custom/config.user.toml`（後者覆蓋前者；上游 `src/scripts/config_utils.py:97-106`） | `[core] output_folder`、`[modules.bmm] planning_artifacts` / `implementation_artifacts`（也接受 `[modules.bmm] output_folder`） |
| 2 | 只在四層 TOML 一個都沒有時：`_bmad/bmm/config.yaml`，再 `_bmad/core/config.yaml` | `output_folder`、`planning_artifacts`、`implementation_artifacts` |
| 3 | 預設 | `_bmad-output`、`{output_folder}/planning-artifacts`、`{output_folder}/implementation-artifacts` |

- 為什麼第 2 層只在沒有 TOML 時用：T0699 B-1 指出有 `config.toml` 時上游 skill 不讀模組的 `config.yaml`，BAT 要顯示 skill 實際寫入的位置，所以跟著不讀；
  沒有任何 TOML 的是中央 TOML 設定出現前的安裝，當時的 skill 讀模組 `config.yaml`，拿它當最後的退路比直接用預設值準確。
- spec 資料夾根目錄：`bmad-spec` 的 `[workflow] spec_output_path`（上游預設 `{output_folder}/specs`，`bmad-spec/customize.toml:45`），可由 `_bmad/custom/bmad-spec.toml` / `bmad-spec.user.toml` 覆蓋。
  `run_folder_pattern`（預設 `spec-{slug}`）不讀：根目錄下每個有 `SPEC.md` 的子資料夾都算。
- 值裡的 `{project-root}`、`{output_folder}` 展開；相對路徑以專案根目錄為準；反斜線改成 `/`。
- TOML 只讀上述字串鍵（`parseBmadToml`：`[table]` 與 `key = "…"` / `key = '…'`；陣列、inline table、`[[…]]` 略過）。
- 沒有 `_bmad/` 目錄時不讀任何設定檔。
- 版本：v6 `_bmad/_config/manifest.yaml` 的 `installation.version`（`parseManifestVersion`）；v7 `bmod.toml` 的 `[bmod] version`（`parseBmodVersion`）。
- sprint-status：`getSprintYamlPaths(workspace, extra)` 在既有 5 個候選之後加上 `{implementation_artifacts}/sprint-status.yaml` 與 `{output_folder}/sprint-status.yaml`（重複的不列）；不帶 `extra` 時結果與 T1178 前相同。

## 流程偵測（`loadBmadProject`，T0699 B-1 判斷標記、B-2）

| 流程 | 標記 |
|---|---|
| `classic` | `{planning_artifacts}` / `{implementation_artifacts}` 有任何 `PHASE_DEFINITIONS` 的檔（含 `epics.md`、`sprint-status.yaml`） |
| `spec` | `{spec root}/<folder>/SPEC.md` 存在，或 `{implementation_artifacts}/spec-*.md` 存在 |
| `v7` | `.claude/skills/bmod-method/bmod.toml`、`.agents/skills/bmod-method/bmod.toml`、`_bmad/method/scripts/tickets.py` 任一存在；或 manifest 主版號 ≥ 7；或 `{output_folder}` 下 `program-*` / `initiative-*` / `epic-*` 資料夾內有 `tickets/`（或 `tickets.toml`，資料面標記） |
| 遷移中 | v7 標記＋ 6.x 的 v6 manifest 同時存在：判定為 v7（`detection.migrating = true`），不讀 `archive-v6/` |

- `classic` 與 `spec` 可同時成立（同一個 v6 專案）：兩個都掃。史詩頁先列經典史詩、再列 spec 史詩；工作流程頁先列經典 4 階段、再列 spec 階段（編號接續）。
- 偵測到 `v7` 時只讀票證樹（`loadV7TicketTree`，見下節），不讀 v6 的結構；遷移中也一樣（v7 為準）。T1178 時這裡只回偵測結果，T1181 補上列表。

## spec 流程的對應規則與出處

| BAT | BMad 檔案 | 出處（T0699 B-1／上游） |
|---|---|---|
| 史詩 | `{spec root}/<spec-folder>/`（有 `SPEC.md` 的資料夾，依名稱排序，徽章 `S1`…） | `bmad-spec/customize.toml:45`、`:52`；`bmad-spec/SKILL.md`「The spec is always a folder」 |
| 史詩標題 | `SPEC.md` 正文第一個 `# ` 標題，沒有則資料夾名 | `bmad-spec/assets/spec-template.md:1-5` |
| SPEC.md `status` | 上游沒有這個鍵；專案自己加的只當附註（卡片展開後一行「SPEC.md status：…（專案自訂欄位）」），不影響史詩狀態 | `bmad-spec/SKILL.md:63`；T0699 B-3 AC-2 第 1 點 |
| 故事 | `stories.yaml` 頂層 list 的每一筆（`id`、`title`，依清單順序）；沒有 `stories.yaml` → 卡片寫「規格文件（未拆 story）」 | `bmad-spec/assets/stories-schema.md:3-21` |
| 故事狀態 | `<spec-folder>/stories/<id>-*.md` frontmatter `status`；恰好一個檔符合才用；沒有檔 → 「未建檔」（`noFile`，不推測） | `stories-schema.md`「No `status` field, ever」；`bmad-build/step-01-clarify-and-route.md:22` |
| 實作 spec | `{implementation_artifacts}/spec-*.md`；frontmatter `context` 有一筆指到 `<spec root 名>/<spec-folder>/SPEC.md` → 掛在該史詩下（只指到資料夾內 companion 的不算）；其他 → 最後一張「獨立 spec（未連到 spec 資料夾）」 | `bmad-build/spec-template.md:1-9`（`context` 是要載入的文件，不是回連鍵） |
| 狀態值 | `draft` / `ready-for-dev` → 未開始、`in-progress` → 進行中、`in-review`／`review` → 審查、`done` → 完成、`blocked` → 卡住（`specStatusToStoryStatus`） | `bmad-build/spec-template.md`；`bmad-build-auto/spec-template.md:1-11`（`blocked`）；sprint-status 用 `review` |
| 史詩狀態 | 故事（「未建檔」算未開始）＋掛在該史詩的實作 spec，用 `deriveEpicStatus`（全完成 → Done、有任何開始 → In Progress，否則 Not Started） | — |
| 進度彙總檔 | 沒有（上游：「No sprint-status file is involved」） | `docs/plan/break-work-into-stories-and-track-it.md:20-23` |

工作流程頁的 spec 階段（`buildSpecWorkflowPhases`）：

| 階段 | 項目 | 狀態 |
|---|---|---|
| Planning（可選） | `{planning_artifacts}` 的檔與資料夾；同時顯示經典階段時不列 | 有任何項目 → Done |
| Spec | 每個 spec 資料夾的 `SPEC.md` | 有 → Done |
| Story Breakdown（可選） | 每個 spec 資料夾的 `stories.yaml`（沒有的顯示 ⬜） | 全有 → Done、部分 → In Progress |
| Implementation | 故事 spec 檔＋實作 spec（依狀態排序：未開始 → 進行中 → 審查 → 完成 → 卡住；實作 spec 附 `type` · `route`）＋ `deferred-work.md` | 全部完成 → Done、有 → In Progress |

T0699 B-4 寫「依 `status` 分欄」：目前以同一張階段卡內依狀態排序、每列附狀態徽章呈現，沒有另做欄位版面。

標籤列：史詩頁 `N Epics` / `N Stories` / `N Specs` / `N Done`＋偵測徽章（`BMad <版本> · <流程>`）；工作流程頁 `完成/總 phases complete`、`N items`（✅ 的列數）、`N Done`。
只有 spec 流程時，史詩列表上方另有一行「這個專案用 spec 流程（bmad-spec）；史詩取自 `<spec root>/*/SPEC.md`」。

## 空狀態（`bmadEmptyHint`，T0699 B-4）

| 偵測 | 史詩頁 | 工作流程頁 |
|---|---|---|
| 沒有版本，或 v6 < 6.11 | 原文（create-epics-and-stories）＋ `<planning>/epics.md` | 原文（bmad-guide）＋ `<output>/` |
| v6 ≥ 6.11（spec 流程從 6.11.0 起：CT adapter `retired_names` `bmad-create-story` → `bmad-spec Story Breakdown`） | 「尚未建立規格：v6 可執行 `bmad-spec`（spec 流程）或 `bmad-create-epics-and-stories`（經典流程）」＋ `<planning>/epics.md`、`<spec root>/` | `bmad-spec` → `bmad-build`；經典用 bmad-guide；列出讀取的路徑 `<spec root>/*/SPEC.md`、`<implementation_artifacts>/spec-*.md` |
| v7、沒有任何票（T1181 改文字） | 「尚未建立票證（BMad v7 版本）：建立或查看票證請叫 Sofia（`bmad-agent-po`）」＋ `<output>/`。🔴 不出現 v7 已退役的 `bmad-create-epics-and-stories`、`bmad-sprint-planning`、`bmad-spec` | 同左，再加「讀取的路徑：」 |
| 遷移中、沒有任何票 | 「偵測到 BMad v6 與 v7 並存，請先完成 `bmad migrate`」 | 同左 |
| 遷移中、有票（T1181） | 照常列出票證樹，列表上方保留同一行遷移提示 | 同左 |
| v7、讀檔上限先到、什麼都沒列出（T1181） | 只顯示「票證樹太大」那一行（不顯示「尚未建立票證」） | 同左 |

路徑都以設定解析後的實際位置、相對工作區顯示。

## 自動更新

- `_bmad-output/`（或設定的 output folder）以既有 `fs.watch`（遞迴）監看；`_ct-workorders/` 與 `.git` 變動照舊觸發全部重讀。
- 設定在 output folder 以外的 planning / implementation 目錄、`_bmad/` 設定檔、`bmod.toml` 不另外監看：按 ↻ 或其他重讀時生效。

## 已知限制

- 經典流程的史詩狀態沿用 T1178 前的做法（由故事狀態推導；故事狀態來自 sprint-status 的故事列）。T0699 B-4 建議改讀 sprint-status 的 `epic-N` 並在沒有進度檔時顯示「未建立進度檔」；本單範圍是「經典流程不回歸」，沒有改，列為後續。
- 實作 spec 與故事不互相對應：上游沒有欄位把 `spec-*.md` 對到 `stories.yaml` 的 id（只有 `context` 指回 SPEC.md），所以實作 spec 列在史詩的「實作 spec」區，不改故事狀態，也不以 slug 猜。
- TOML 只支援字串值；用陣列或多行字串寫路徑的設定讀不到，退回下一層。
- `fs:readFile` 超過上限（CT 讀取 4 MiB）的檔列進讀取錯誤；只有列表空時才顯示（沿用 T0708）。
- `-g`／plugin 安裝、還沒跑 setup 的 v7（兩種標記都沒有、output folder 也沒有票證樹）會被當成沒有 BMad。
- v7 的已知限制見下節「已知限制（v7）」。

## v7.3.0 票證樹（T1181）

唯一實作：`loadV7TicketTree`、`loadV7Folder`、`parseBmadTomlTables`（`src/lib/bmad-project.ts`），`buildV7WorkflowPhases`（`src/types/bmad-workflow.ts`）；
畫面 `BmadV7Notes`、`storyStatusText`（`src/components/BmadEpicsView.tsx`）。上游出處都是 BMAD-METHOD tag `v7.3.0`（commit `8ab4695`），
`tickets.py` 在原始碼樹的位置是 `skills/method/bmod-method/scripts/tickets.py`（安裝後在 `_bmad/method/scripts/tickets.py`）。

### 讀法

| BAT | 讀什麼 | 上游出處 |
|---|---|---|
| container | `{output_folder}` 下的 `program-*` / `initiative-*` / `epic-*` 資料夾（依名稱排序），要有 `<name>.md` 或 `tickets/`；子 container 在 `<container>/tickets/` 內（program → `initiative-*`；initiative → `epic-*`；舊式 parent initiative → `initiative-*`） | `docs/reference/ticket-tree.md:12-43`、`:47-49`；`tickets.py:1463-1471` `top_level_containers`、`:480-499`、`:502-535` `load_tree` |
| container 標題 / 狀態 | `<name>.md` frontmatter `title`（沒有則第一個 `# ` 標題、再沒有則資料夾名）、`status` ∈ `in-progress` / `done` / `dropped`，沒寫 = 未開始 | `ticket-tree.md:62-76`；`tickets.py:63`、`:286-306` `load_container` |
| 史詩順序 | 父層 `tickets/tickets.toml` 的 `[[epic]]` 依 `slug` 排，沒列到的照名稱排在後面；卡片徽章 `E<[[epic]] id>`（沒列到 = `E`） | `ticket-tree.md:135-158`；`tickets.py:533-535` |
| 票 | epic 的 `tickets/tickets.toml` `[[entry]]`（`id`、`type`、`title`，依建置順序）；葉檔（`story-` / `bug-` / `spike-*.md`）以 frontmatter `id` 對到 entry，對不到的葉檔排在後面（有 id 依 id、沒有 id 最後） | `ticket-tree.md:112-133`；`tickets.py:315-433` `load_folder` |
| 票的狀態 | 先看葉檔 frontmatter `status`（與 `tracker_status`）；再看 result 檔：`tickets/` 內**任何**有 `ticket` 鍵、`type` 不是 story / spike / bug 的 `.md`，以 `ticket` 的值（entry id，或 backlog 葉檔的檔名主幹）對到票 —— 🔴 對法看 `ticket`，不看檔名，所以 `*-result.md`、舊名 `*-plan.md`、同名衝突的 `<type>-<slug>-<id>-result.md` 都一樣讀 | `tickets.py:23-25`（docstring）、`:369-372`、`:436-466` `join_plans`；`ticket-tree.md:170-195` |
| 看板 state | `""` / `draft` / `ready-for-dev` → backlog；`in-progress` / `blocked` → in-progress；`in-review` / `built` → review；`done` → done；`dropped` → dropped；沒有葉檔也沒有 result 的 bare entry → `planned`；葉檔的 `tracker_status` 有值時取代 state | `tickets.py:61-74` `STATE_OF`、`:337`（bare entry `planned`）、`:411`、`:465`；`ticket-tree.md:174-182` |
| 未知狀態 | result 檔的 `status` 不在 8 個狀態內 → 當成 `blocked`（與 `join_plans` 相同），算一個 problem；葉檔的未知狀態上游直接報錯，BAT 同樣當成 `blocked` | `tickets.py:459-464` |
| result 檔對不到票 | 略過、算一個 problem（上游列進 `problems`）；同一張票第二個 result 檔也略過（上游報錯） | `tickets.py:448-455` |
| initiative 直屬票 | initiative 沒有 epic、`tickets.toml` 直接放 `[[entry]]`（或 `tickets/` 有葉檔）→ 史詩頁多一列（徽章 `I`、標題加「initiative 直屬票」） | `ticket-tree.md:137`；`tickets.py:3972` |
| `active_initiative` | 四層 TOML 合併後的 `[core] active_initiative`（相對於 output folder；通常寫在 `_bmad/custom/config.user.toml`），結尾的 `/tickets` 去掉 | `skills/core-tools/bmad/references/initiative.md:3`、`:9`；`tickets.py:1474-1492`、`:219-226` `container_of` |
| `backlog/` | `{output_folder}/backlog/` 的葉檔與 result 檔（同一套對法；result 的 `ticket` = 葉檔檔名主幹） | `ticket-tree.md:42-45`；`tickets.py:195-198`、`:1513-1514` |
| 不在票證樹的工作 | `{initiative_folder}/spec-<slug>.md`（`initiative_folder` = output folder，有 `active_initiative` 時再接上它）配 result 檔（`spec-<slug>-result.md`、`<slug>-result.md`，或舊名 `-plan.md`，或 `source` 指到該 spec 的 result）；配不到的 result 檔各自一列；container 自己的 `<name>-result.md` 不算 | `skills/method/bmad-agent-dev/references/spec.md:30`、`references/finalize.md:5-6`；`skills/core-tools/bmad/scripts/render_skill.py:546-554` |
| 遷移中 | v6 manifest＋v7 標記：照讀票證樹；`archive-v6/` 不在任何 container 的 `tickets/` 子資料夾篩選內，也不會被列出 | `skills/method/bmod-method/migration-1.toml:25-41`、`:154` |

TOML：`parseBmadTomlTables` 只讀 `[[…]]` 陣列表內單行的字串、整數、布林值；陣列、inline table 略過，多行字串（`"""` / `'''`）的內容不會被當成鍵；`next_id` 與一般 `[table]` 忽略。
`parseBmadToml`（設定檔用）不變，照舊略過陣列表。

### 畫面

- **史詩頁**：依 program / initiative 分組，組名是 container 標題以 ` › ` 串接（頂層獨立 epic 一組「獨立 epic（不在 initiative 內）」）；`active_initiative`
  指到的那組（或指到它上層的 program、或它裡面的 epic）排第一並標「目前」；沒設或指到不存在的資料夾 → 照樹的順序全部列出，指到不存在時上方一行說明。
  卡片的狀態是 container `status`（不由票推導）；`dropped` 的 epic 顯示「已放棄」。展開後列出票：編號 `<epic id>.<entry id>`、非 story 加 `[bug]` / `[spike]`、
  狀態徽章（`built` = 「待驗收」，原始值在 tooltip；`blocked` 徽章 tooltip 為「blocked — <blocked_reason 原文>」），開檔鈕開葉檔（沒有葉檔時開 result 檔）；bare entry 顯示「未建檔」。卡片的「完成/總數」與進度條都不含 `dropped`。
- **工作流程頁**：看板分組 Planned（只在有 bare entry 時）→ Backlog → In progress → Review／待驗收 → Done → Dropped（後五組一律顯示，空的算未開始），
  再加「backlog/」與「不在票證樹的工作」兩組（有資料才顯示）。看板組只顯示列數、沒有階段狀態徽章；上方總覽改成「N 個項目 · N 已完成」。每列開 result 檔（狀態所在；沒有 result 時開葉檔，bare entry 開 `tickets.toml`）——史詩頁開葉檔、這頁開 result，窄側欄每列只放一個按鈕，標題才不會被擠掉（T1181 實測）。
- **標籤列**：史詩頁 `N Epics` / `N 張票` / `N Done` / `N 待驗收` / `N 已放棄`；工作流程頁 `N items` / `N Done` / `N 待驗收` / `N 卡住` / `N 已放棄`（看板不顯示 phases）。
  偵測徽章 `BMad 7.3.0 · v7 票證樹`。進度條的分母不含 `dropped`（`progressPercent`）。
- 一行說明（`BmadV7Notes`，兩頁都有）：遷移中、讀檔上限已到、`active_initiative` 指到不存在的資料夾、N 個檔對不到票或狀態不明。
- 🔴 計數與列表同一份：史詩頁的票數 = 工作流程頁看板組（不含 backlog/ 與不在票證樹的兩組）的列數；兩邊都出自 `loadV7TicketTree` 同一次讀到的票（測試守住）。

### 讀檔上限

| 常數 | 值 | 理由 |
|---|---|---|
| `V7_MAX_CONTAINER_DEPTH` | 3 | program → initiative → epic 是上游最深的版面（`ticket-tree.md:14-43`）；更深的 container 不屬於任何版面 |
| `V7_MAX_FOLDERS` | 300 | 每個 container 列兩次目錄（自己與 `tickets/`），約 150 個 container，遠多於實際 initiative 的 epic 數 |
| `V7_MAX_FILES` | 1,000 | `tickets/` 內每個 `.md` 都要讀 frontmatter（result 檔靠 `ticket` 對票，不能只看檔名），約 500 張帶 result 檔的票 |

- 每次 list / read 都是一次 proxied `fs:*`（遠端工作區走網路），而且每次重讀都跑一次，所以設上限。超過就不再讀那一類，已讀到的照常顯示，兩頁上方顯示
  「票證樹太大：只讀了 3 層、前 300 個資料夾、前 1,000 個檔案，其餘未列出」。什麼都沒讀到就上限先到時，只顯示這一行。
- 上限只算票證樹（v6 的讀取與設定檔不算）。

### 與 T0699 B 的差異（上游核對）

1. B-1「狀態值」欄的看板對照少了 **`planned`**：沒有葉檔也沒有 result 的 bare entry，上游 state 是 `planned`（`tickets.py:337`；`ticket-tree.md:176`），
   不是 backlog；`""` → backlog 只適用於「有葉檔、還沒有 result」。BAT 多一組 Planned。
2. B-1「進度檔」欄寫 result 檔是 `<type>-<slug>-result.md` 的 frontmatter `status`：命名規則沒錯，但上游**以 frontmatter `ticket` 對票、不看檔名**
   （`tickets.py:23-25`、`:369-372`、`:441-447`）；葉檔自己的 `status` / `tracker_status` 也算（`:373-411`）。BAT 照上游對法。
3. B-1「工作流程」欄寫不在票證樹的工作是 `spec-<slug>.md`＋`<slug>-result.md`：`finalize.md:6` 是「輸入在 initiative folder 內 → 旁邊寫 `<stem>-result.md`」，
   `spec-<slug>.md` 的 stem 是 `spec-<slug>`，所以實際檔名是 `spec-<slug>-result.md`；`<slug>-result.md` 是輸入在 initiative folder 外（repo 檔或 URL）時的名字。BAT 兩種都讀。
4. 其他（`[[epic]]` / `[[entry]]` 欄位、`STATE_OF` 其餘對照、`built` ≠ `done`、`active_initiative` 位置、`backlog/`、遷移搬到 `archive-v6/`）與上游一致。

### 已知限制（v7）

- tracker store（`tickets.py mirror`）只讀葉檔的 `tracker_status`；`tracker_id` / `remote` 不顯示。
- epic 的選用 parent result（`epic-<slug>-result.md`）、`refined`、`after` / 依賴旗標、`ready` 清單（`tickets.py next`）都不顯示；BAT 只顯示看板 state，不判斷「可以開始」。
- 舊版面（`tickets.toml` 與子資料夾放在 `<folder>.md` 旁邊，上游拒讀、要 `bmad migrate`）不讀，也不提示。
- 同一張票兩個 result 檔、兩個葉檔同 id：上游報錯，BAT 用排序第一個、其他算 problem。
- container 的未知 `status` 顯示為未開始；葉檔 frontmatter 是無效 YAML 時只能讀到 `status` / `title`（`readFrontmatter` 的退路），對不到票。
- 舊式 parent initiative 的 sibling `../initiative-*`（`ticket-tree.md:49`）本來就在 output folder 頂層，照頂層 container 讀，不掛在 parent 底下。

## 驗證

- 單元：`src/types/__tests__/bmad-project.test.ts`（路徑四層、有 TOML 時不讀 yaml、沒有 TOML 才退回 yaml、manifest / `[bmod] version`、經典流程與 T1178 前逐項相同、上游規則的 spec 流程（SPEC.md 與 stories.yaml 都沒有 status）的史詩 / 故事 / 「未建檔」/ `context` 只認 SPEC.md / 階段、SPEC.md 有額外 `status` 只是附註、設定改了產出路徑、設定讀不到退回預設、經典＋spec 並存、v7 四種偵測與遷移中、沒有產出、計數與列表一致、sprint 候選）。T1181 未改此檔。
- 單元（T1181）：`src/types/__tests__/bmad-v7-ticket-tree.test.ts`（`[[…]]` 子集解析、`[[epic]]` 順序與沒列到的 epic、各種 result `status`（`built` / `blocked` / `dropped` / 沒有 result / 舊名 `-plan.md` / 同名衝突帶 id / 只有 result 沒有葉檔 / 對不到票 / 未知狀態）、`tracker_status`、program › initiative › epic 巢狀、獨立 epic、initiative 直屬票、`backlog/`、不在票證樹的 spec＋result、`active_initiative` 有／沒有／指到 program／指到 epic／指到不存在、遷移中不讀 `archive-v6/`、檔案上限、資料夾上限、深度上限、計數與列表一致、沒有票的空狀態）。
- 元件：`src/components/__tests__/control-tower-bmad-tabs.test.tsx`（標籤列計數 = 列表、兩頁不顯示工單數、spec 流程說明行、「未建檔」、四種空狀態、v7 提示不含退役指令）；既有 `control-tower-panel-read-errors.test.tsx`（epics.md 讀取錯誤）不改。
- 元件（T1181）：`src/components/__tests__/control-tower-bmad-v7.test.tsx`（分組與「目前」、標籤列計數 = 列表、`built` 顯示待驗收不是 Done、`blocked` tooltip、看板分組與 backlog/、遷移中有票時保留提示、`active_initiative` 不存在的說明、沒有票時的 Sofia 空狀態不含退役指令）。

## CLAUDE.md 原文（T1181 改寫前）

T1181 改寫本節時為維持 ≤ 100,000 字元而縮短的原行（逐字）：

- 用途：兩頁讀經典流程（`epics.md` / `sprint-status.yaml`）與 v6.12 spec 流程（spec 資料夾＝史詩、`stories.yaml`＝故事）；v7 只偵測並提示。
- 🔴 列表、空狀態與標籤列計數出自同一次 `loadBmadProject`（`summarizeEpics` / `summarizeWorkflow`），兩頁標籤列不顯示工單計數；路徑依 `_bmad` 設定（不寫死）；唯讀、不新增 IPC；經典流程結果不變。
- 唯一實作 `src/lib/bmad-project.ts`、`src/types/bmad-epic.ts` / `bmad-workflow.ts`；細節：[docs/agent-guide/bmad-epics-workflow.md](docs/agent-guide/bmad-epics-workflow.md)

## CLAUDE.md 原文（T1178 移出）

T1178 新增本節時為維持 CLAUDE.md ≤ 100,000 字元而改寫的原行（逐字；內容在各自的 docs 檔仍有完整說明）：

- 被中斷的 agent 分頁（PLAN-055 B1 / T0766，D211）：recovery 前的快照（`collectInterruptedAgentSources` → `onAgentsInterrupted`，🔴 在 `blockedTracker.clearAll` 之前）列進 `InterruptedAgentsStore`（`electron/interrupted-agents.ts`），renderer 以 `InterruptedAgentsDialog`、縮圖 ⏸、toast 列出。claude 一鍵 `--resume=<id>`（`claudeResumeArgs`，`src/lib/claude-resume-args.ts`）；codex（B2 / T0767）一鍵 `codex resume`：🔴 不用 `--last`、不猜 session id；判斷唯一實作 `codexResumeArgs`（`src/lib/codex-resume-args.ts`）。🔴 不自動 resume、Worker 不附 prompt、不通知塔台；resume 一律經 `startClaudeCliPty` 或 main `terminal:resume-interrupted-agent`（renderer IPC only）。一鍵恢復的暫定 session id（BUG-282 / T1143）唯一實作 `ClaudeSessionPersistence`（`electron/claude-session-name-record.ts`）。
- 安裝程式先請 BAT 正常結束（T0823）：`build/installer.nsh` 的 `customCheckAppRunning` 啟動 `<安裝目錄>\BetterAgentTerminal.exe --installer-quit-request`、等程序結束（15 s）、再跑範本原本的 `_CHECK_APP_RUNNING`（🔴 原樣插入、不複製；沒有標記 `resources\installer-quit-request.supported` 的舊安裝不送請求）。`InstallerQuitController` 先寫 `<userData>/installer-quit-record.json` 再走完整 quit（🔴 不跳確認、不保留 server、Windows 不用 SIGTERM）。🔴 請求行程（有沒有 lock）與所有拿不到 lock 的實例一律在 whenReady 開頭 return（T0823 實測：第二個實例 `app.quit()` 後仍會跑 whenReady；T0825 / BUG-210 擴及一般第二個實例，判斷是 callback 第一個敘述，`second-instance-startup.test.ts` source guard）。唯一實作 `electron/installer-quit-request.ts`；升級 electron-builder 時見 [packaging docs](docs/agent-guide/packaging-release-checks.md)「NSIS：安裝前請 BAT 正常結束」。
- 19 configurable items (`STATUSLINE_ITEMS` in `src/types/index.ts`) with custom colors, zone alignment, and template-based config.
- Usage polling: Chrome session key (primary, lenient rate limits) → OAuth fallback (strict rate limits).
- 用途：Ubuntu 24.04 預設（`apparmor_restrict_unprivileged_userns = 1`）直接執行 AppImage 會因 `chrome-sandbox` 不是 root 4755 而 FATAL；啟動器偵測到時自動加 `--no-sandbox`，stderr 印 `[sandbox] userns restricted and chrome-sandbox not setuid root: starting with --no-sandbox (BUG-202)`、debug log 記 `[sandbox] …`。
- 🔴 **`-f version=` 不可留空**：留空會走自動遞增 —— `git tag -l 'v*' --sort=-v:refname | head -n1` → patch +1 → 找未使用的 `-pre.N`（`pre-release.yml:34-55`）。本 repo 的 `v*` tag 橫跨 `v0.x`（本 fork 主線）/ `v2.2.x` / `v4.0.x`，排序第一名不是主線；判版方式：取**本 fork 主線（`v0.x`）**最新 tag 遞增，不要信排序第一名。

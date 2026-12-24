# 指揮塔「史詩」「工作流程」頁的 BMad 偵測（T1178）

> CLAUDE.md「指揮塔「史詩」「工作流程」頁的 BMad 偵測（T1178）」節的細節。改這兩頁前先讀本檔。
> 規格依據：BMad-Guide 研究單 T0699「### B. 產出檔結構對照表」（上游 BMAD-METHOD tag v6.12.4 / v7.3.0，附 檔案:行），下稱「T0699 B」。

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
- 偵測到 `v7` 時只回偵測結果（`epics: []`、`workflow.phases: []`），不讀 v7 的結構；兩頁顯示 v7 提示。
  擴充點：`BmadFlow` 型別與 `loadBmadProject` 的 `if (v7)` 分支；v7 列表（T0699 B-4「v7」）另開單。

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
| v7 | 偵測到 BMad v7（版本）：列表待後續版本；建立或查看票證請叫 Sofia（`bmad-agent-po`）＋ `<output>/`。🔴 不出現 v7 已退役的 `bmad-create-epics-and-stories`、`bmad-sprint-planning`、`bmad-spec` | 同左 |
| 遷移中 | 「偵測到 BMad v6 與 v7 並存，請先完成 `bmad migrate`」 | 同左 |

路徑都以設定解析後的實際位置、相對工作區顯示。

## 自動更新

- `_bmad-output/`（或設定的 output folder）以既有 `fs.watch`（遞迴）監看；`_ct-workorders/` 與 `.git` 變動照舊觸發全部重讀。
- 設定在 output folder 以外的 planning / implementation 目錄、`_bmad/` 設定檔、`bmod.toml` 不另外監看：按 ↻ 或其他重讀時生效。

## 已知限制

- 經典流程的史詩狀態沿用 T1178 前的做法（由故事狀態推導；故事狀態來自 sprint-status 的故事列）。T0699 B-4 建議改讀 sprint-status 的 `epic-N` 並在沒有進度檔時顯示「未建立進度檔」；本單範圍是「經典流程不回歸」，沒有改，列為後續。
- 實作 spec 與故事不互相對應：上游沒有欄位把 `spec-*.md` 對到 `stories.yaml` 的 id（只有 `context` 指回 SPEC.md），所以實作 spec 列在史詩的「實作 spec」區，不改故事狀態，也不以 slug 猜。
- TOML 只支援字串值；用陣列或多行字串寫路徑的設定讀不到，退回下一層。
- `fs:readFile` 超過上限（CT 讀取 4 MiB）的檔列進讀取錯誤；只有列表空時才顯示（沿用 T0708）。
- v7 只偵測；`-g`／plugin 安裝、還沒跑 setup 的 v7（兩種標記都沒有）會被當成沒有 BMad。

## 驗證

- 單元：`src/types/__tests__/bmad-project.test.ts`（路徑四層、有 TOML 時不讀 yaml、沒有 TOML 才退回 yaml、manifest / `[bmod] version`、經典流程與 T1178 前逐項相同、上游規則的 spec 流程（SPEC.md 與 stories.yaml 都沒有 status）的史詩 / 故事 / 「未建檔」/ `context` 只認 SPEC.md / 階段、SPEC.md 有額外 `status` 只是附註、設定改了產出路徑、設定讀不到退回預設、經典＋spec 並存、v7 四種偵測與遷移中、沒有產出、計數與列表一致、sprint 候選）。
- 元件：`src/components/__tests__/control-tower-bmad-tabs.test.tsx`（標籤列計數 = 列表、兩頁不顯示工單數、spec 流程說明行、「未建檔」、四種空狀態、v7 提示不含退役指令）；既有 `control-tower-panel-read-errors.test.tsx`（epics.md 讀取錯誤）不改。

## CLAUDE.md 原文（T1178 移出）

T1178 新增本節時為維持 CLAUDE.md ≤ 100,000 字元而改寫的原行（逐字；內容在各自的 docs 檔仍有完整說明）：

- 被中斷的 agent 分頁（PLAN-055 B1 / T0766，D211）：recovery 前的快照（`collectInterruptedAgentSources` → `onAgentsInterrupted`，🔴 在 `blockedTracker.clearAll` 之前）列進 `InterruptedAgentsStore`（`electron/interrupted-agents.ts`），renderer 以 `InterruptedAgentsDialog`、縮圖 ⏸、toast 列出。claude 一鍵 `--resume=<id>`（`claudeResumeArgs`，`src/lib/claude-resume-args.ts`）；codex（B2 / T0767）一鍵 `codex resume`：🔴 不用 `--last`、不猜 session id；判斷唯一實作 `codexResumeArgs`（`src/lib/codex-resume-args.ts`）。🔴 不自動 resume、Worker 不附 prompt、不通知塔台；resume 一律經 `startClaudeCliPty` 或 main `terminal:resume-interrupted-agent`（renderer IPC only）。一鍵恢復的暫定 session id（BUG-282 / T1143）唯一實作 `ClaudeSessionPersistence`（`electron/claude-session-name-record.ts`）。
- 安裝程式先請 BAT 正常結束（T0823）：`build/installer.nsh` 的 `customCheckAppRunning` 啟動 `<安裝目錄>\BetterAgentTerminal.exe --installer-quit-request`、等程序結束（15 s）、再跑範本原本的 `_CHECK_APP_RUNNING`（🔴 原樣插入、不複製；沒有標記 `resources\installer-quit-request.supported` 的舊安裝不送請求）。`InstallerQuitController` 先寫 `<userData>/installer-quit-record.json` 再走完整 quit（🔴 不跳確認、不保留 server、Windows 不用 SIGTERM）。🔴 請求行程（有沒有 lock）與所有拿不到 lock 的實例一律在 whenReady 開頭 return（T0823 實測：第二個實例 `app.quit()` 後仍會跑 whenReady；T0825 / BUG-210 擴及一般第二個實例，判斷是 callback 第一個敘述，`second-instance-startup.test.ts` source guard）。唯一實作 `electron/installer-quit-request.ts`；升級 electron-builder 時見 [packaging docs](docs/agent-guide/packaging-release-checks.md)「NSIS：安裝前請 BAT 正常結束」。
- 19 configurable items (`STATUSLINE_ITEMS` in `src/types/index.ts`) with custom colors, zone alignment, and template-based config.
- Usage polling: Chrome session key (primary, lenient rate limits) → OAuth fallback (strict rate limits).
- 用途：Ubuntu 24.04 預設（`apparmor_restrict_unprivileged_userns = 1`）直接執行 AppImage 會因 `chrome-sandbox` 不是 root 4755 而 FATAL；啟動器偵測到時自動加 `--no-sandbox`，stderr 印 `[sandbox] userns restricted and chrome-sandbox not setuid root: starting with --no-sandbox (BUG-202)`、debug log 記 `[sandbox] …`。
- 🔴 **`-f version=` 不可留空**：留空會走自動遞增 —— `git tag -l 'v*' --sort=-v:refname | head -n1` → patch +1 → 找未使用的 `-pre.N`（`pre-release.yml:34-55`）。本 repo 的 `v*` tag 橫跨 `v0.x`（本 fork 主線）/ `v2.2.x` / `v4.0.x`，排序第一名不是主線；判版方式：取**本 fork 主線（`v0.x`）**最新 tag 遞增，不要信排序第一名。

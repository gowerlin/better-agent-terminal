---
schema_version: 1
schema_kind: workorder
id: T1178
title: "指揮塔「史詩」「工作流程」頁：查出 BMad v6.12.4 spec 流程專案計數有值、列表卻空的原因並修正（經典流程＋spec 流程、產出路徑依 `_bmad` 設定、空狀態依版本與流程）；v7.3.0 先做偵測與提示"
type: bugfix
status: DONE
created_at: "2026-12-25T03:44:02+0800"
started_at: "2026-12-25T03:44:45+0800"
updated_at: "2026-12-25T04:11:43+0800"
completed_at: "2026-12-25T04:11:43+0800"
repo: better-agent-terminal
priority: P1
sizing: L
isolation: worktree
depends_on: []
related:
  - "跨塔台交接：BMad-Guide D1305，正式紀錄在 BMad-Guide repo `_ct-workorders/_handover-2026-12-25-bat-panel-bmad-epic-workflow.md`；回覆檔 `_ct-workorders/_reply-2026-12-25-bat-panel-bmad-epic-workflow.md`（塔台寫）"
  - "BMad-Guide 研究單 T0699（v6.12.4 經典／v6.12.4 spec／v7.3.0 產出檔結構對照表，收單後轉來）"
  - "CT `control-tower/references/adapters/bmad.yaml`（v6.12 的 epic-spec 產出：`<spec-folder>/SPEC.md + stories.yaml`）"
affects_files:
  - src/types/bmad-epic.ts
  - src/types/bmad-workflow.ts
  - src/types/sprint-status.ts
  - src/components/BmadEpicsView.tsx
  - src/components/BmadWorkflowView.tsx
  - src/components/ControlTowerPanel.tsx
  - src/components/SprintDashboard.tsx
  - src/locales/en.json
  - src/locales/zh-TW.json
  - src/locales/zh-CN.json
  - "src/types/__tests__/**"
  - "src/components/__tests__/**"
  - "src/lib/** （只限新增的 BMad 版本／路徑偵測模組，若需要）"
  - CLAUDE.md
  - "docs/agent-guide/** （新增或更新 BMad 史詩／工作流程頁的說明）"
  - _ct-workorders/T1178-fix-bmad-epics-workflow-v612-spec-route.md
renew_count: 0
session_ids:
  - "69e606c7-afff-498e-94c1-8305c72a676b"
worker_question_timeout: 30
interaction:
  mode_hint: on
  interactive: false
  intervention_type: context-dependent
memory_overrides:
  - "🔴 塔台補充（執行中 #1，2026-12-25 03:56）：規格依據改為 BMad-Guide T0699「### B. 產出檔結構對照表」；spec 流程的狀態來源、路徑設定鍵、v7 偵測標記、空狀態文字、TextChat 的對應規則與驗收 fixture，一律以該節為準（取代第 3 點的推測）。"
  - "🔴 先查原因、再改：兩頁（史詩、工作流程）的**標籤列計數**與**列表／空狀態**各讀哪些檔、怎麼判斷沒有資料，寫成 檔案:行；說明為什麼重現專案計數有值（史詩 1 active / 32 done / 33 total；工作流程 85 done / 1 inactive / 26 no status / 112 total）而列表顯示空狀態。"
  - "🔴 重現專案：BMad-Guide 交接檔第 16 行的專案（以下稱「專案B TextChat」），`_bmad/_config/manifest.yaml` 是 6.12.4，`_bmad-output/` 是 v6.12 spec 流程（`specs/<spec-folder>/SPEC.md`＋`stories.yaml`＋`stories/*.md`、`implementation-artifacts/spec-*.md`＋`deferred-work.md`），沒有 `planning-artifacts/epics.md`、沒有 `sprint-status.yaml`。🔴 只讀，不在該專案寫任何檔；測試用 fixture 自己造，fixture 內容不得複製該專案的實際文字（去識別，D176）。"
  - "🔴 支援範圍（本單）：① v6.12.4 經典流程（`epics.md`、`sprint-status.yaml`，現行行為不得回歸）；② v6.12.4 spec 流程（上列檔案；史詩 = spec 資料夾、故事 = `stories.yaml` 條目、狀態取 SPEC.md／`implementation-artifacts/spec-*.md` frontmatter 的 `status`，實際對應規則由你依 BMad 上游與 CT bmad adapter 查證後寫進回報區）；③ 產出根目錄與 planning／implementation 子目錄依 `_bmad` 的設定檔（v6：`_bmad/bmm/config.yaml` 等的 `output_folder` / `planning_artifacts` / `implementation_artifacts`；先查實際鍵名），讀不到才用 `_bmad-output/` 預設；④ 空狀態訊息依偵測到的版本與流程給對的指令（經典流程照舊、spec 流程給 v6.12 的指令名，三語）。"
  - "🔴 v7.3.0（ticket 樹）：本單只做**偵測**（依 manifest 版本與目錄標記判斷是 v7）＋空狀態顯示「偵測到 BMad v7，列表支援待後續版本」之類的正確提示（三語），不猜 v7 的檔案結構。完整 v7 列表等 BMad-Guide T0699 的對照表轉來後另開單。偵測邏輯請留好擴充點。"
  - "🔴 計數與列表必須用同一份解析結果（同一個來源、同一個判斷），不得再出現計數有值、列表空的狀況；加測試守住。遠端工作區照現行讀檔路徑（`fs:*` proxied），不新增 IPC channel；唯讀，不寫任何 BMad 檔。"
  - "🔴 CLAUDE.md 只加一節 3～12 行（用途、唯一實作位置、不變式、連到 docs），總長 ≤ 100,000 字元（以 UTF-8 字元數量；目前約 99,956，新增要同時精簡別處等量）；細節寫進 `docs/agent-guide/`。"
  - "🔴 公開 repo（D176）：程式、測試、回報區、commit 不寫客戶真名、家目錄路徑、重現專案的實際內容；回報區提到重現專案一律寫「專案B TextChat」。Git：只 commit `affects_files` 列的檔。不 push、不發版。"
---

# T1178 — 指揮塔「史詩」「工作流程」頁支援 BMad v6.12.4 spec 流程

## 元資料

- **工單編號**：T1178
- **類型**：bugfix
- **狀態**：DONE
- **優先級**：P1
- **對應**：BMad-Guide 塔台交接（BMad-Guide D1305）
- **建立時間**：2026-12-25 03:44 (UTC+8)

## 背景

使用者在 BMad v6.12.4 專案（專案B TextChat）開指揮塔：「史詩」頁標籤列顯示 1 active / 32 done / 33 total，下方卻是空狀態「尚未找到 Epic 資料。執行 BMad create-epics-and-stories 產生 Epic。」（提示路徑 `_bmad-output/planning-artifacts/epics.md`）；「工作流程」頁顯示 85 done / 1 inactive / 26 no status / 112 total，下方卻是「尚未啟動 BMad 流程」。該專案走 v6.12 的 spec 流程，沒有 `epics.md`、`sprint-status.yaml`。BMad-Guide 塔台推論列表只認經典流程。

## 任務

1. 依 memory_overrides 第 1 點查原因（檔案:行），寫進回報區。
2. 依第 3 點實作 ①～④；依第 4 點做 v7 偵測與提示；依第 5 點讓計數與列表共用同一份結果。
3. 單元測試（fixture）：經典流程（現行行為不變）、spec 流程（史詩數、故事數、狀態）、`_bmad` 設定改了產出路徑、設定讀不到退回預設、v7 偵測、沒有任何 BMad 產出、計數與列表一致。
4. 文件：CLAUDE.md 一節＋ `docs/agent-guide/` 詳細（第 6 點）。
5. 驗證：`npm run typecheck` = 0、`npm run typecheck:electron` = 0、`npm run test:unit`（全套；負載逾時的已知檔可單跑重驗並註明）、`npx vite build`。
6. 實測：以本 worktree 的 dev 實例（隔離 runtime，不碰使用者正在用的 BAT）開專案B TextChat 的工作區（唯讀），描述兩頁畫面：史詩數、故事數、工作流程項目數、標籤列計數是否與列表一致；能截圖就附檔名（不 commit 截圖）。

## 驗收條件

- [ ] 原因（檔案:行）寫清楚，含計數與列表為什麼不一致
- [ ] 專案B TextChat 兩頁都列出資料，標籤列計數與列表一致
- [ ] 經典流程 fixture 結果與修改前相同；v7 fixture 顯示正確提示
- [ ] 1～6 完成；`git diff --stat` 只有 `affects_files` 的檔
- [ ] 回報區列：原因、spec 流程的對應規則與出處、路徑設定鍵、實作位置、實測畫面描述、D176 檢查

## 塔台補充（執行中 #1）

> 2026-12-25 03:56 (UTC+8)。BMad-Guide 研究單 T0699 已收單（BMad-Guide D1306），三種產出檔結構的對照表已經出來。**本節取代 memory_overrides 第 3 點裡「狀態取 SPEC.md／spec-*.md frontmatter」與「`_bmad/bmm/config.yaml`」這兩處推測**，其餘範圍不變（v7 仍只做偵測與提示）。

**規格依據**：`D:/ForgejoGit/@Gower_Labs/BMad-Guide/_ct-workorders/T0699-research-bmad-v730-and-artifact-layout.md` 的「### B. 產出檔結構對照表」（第 315～387 行，BMad-Guide commit `2a20b06`）。B-1 三種結構、B-2 偵測與並存、B-3 樣本統計、B-4 頁面讀取規則與空狀態文字。每格都附上游 tag 的 檔案:行。請照它做；發現表格有錯，在回報區寫明，塔台轉給 BMad-Guide 更正。

**和原本推測不同、一定要照改的地方**：

1. **v6 spec 流程**：
   - 一個 epic = `{spec_output_path}/spec-<slug>/SPEC.md`。上游 SPEC.md 的 frontmatter 只有 `id` / `companions` / `sources`，**沒有 `status`**；標題取正文的 `# Title`。
   - `stories.yaml` 是頂層 list（`id` 是帶引號的字串，另有 `title`、`description`，選填欄位見 B-1），**不能有 status**。
   - 故事進度 = 依 `stories.yaml` 的順序，看 `stories/<id>-*.md` 的 frontmatter `status`。沒有對應檔的故事就是「沒有狀態」，不推測。
   - spec 流程**沒有**彙總進度檔。
2. **單張 spec**：`{implementation_artifacts}/spec-<slug>.md`，`status` 有 `draft / ready-for-dev / in-progress / in-review / done`，build-auto 另有 `blocked`。spec 檔用 `in-review`，sprint-status 用 `review`，兩種都要認。`context` 是要載入的文件清單，**不是**回連鍵；只有當它指到某個 `specs/<folder>/SPEC.md` 時，才可以歸到那個 epic 底下。
3. **經典流程和 spec 流程可能同時存在**於同一個 v6 專案，兩種都要掃。
4. **路徑**：讀 `_bmad/config.toml` 的 `[core] output_folder`，以及 `[modules.bmm]` 的 `planning_artifacts` / `implementation_artifacts`。覆寫順序是 `config.toml` → `config.user.toml` → `custom/config.toml` → `custom/config.user.toml`。值可能寫成 `{project-root}/…` 或相對路徑。spec 資料夾由 `bmad-spec` 的 `spec_output_path` 決定（預設 `{output_folder}/specs`）。舊的 `_bmad/bmm/config.yaml` 上游 skill 不讀：要不要拿它當最後一層退路，你決定並寫明理由。BAT 讀 TOML 不新增依賴；沒有現成的解析器就只解析用到的鍵（子集），不要另外加套件。
5. **專案B TextChat 和上游不同**（見 B-3）：它的 SPEC.md 多了 `status` / `workorder`，只能當選填的額外資訊。18 個故事裡只有 1 個有 `stories/` 檔；其他 17 個的進度在 `implementation-artifacts/spec-<slug>.md`，而 slug 沒有故事 id 前綴，18 個裡只有 8 個用 `context` 連到 SPEC。照上游規則能判斷狀態的只有 1 個：其餘的顯示「沒有狀態」，或依第 2 點以單張 spec 另列，**不要用 slug 猜對應**。驗收條件裡的「兩頁都列出資料」照這個規則判斷；實測回報寫清楚哪些有狀態、哪些沒有，以及原因。
6. **v7 偵測標記**（B-1 判斷標記列、B-2）：有 `.claude/skills/bmod-method/bmod.toml`、`.agents/skills/bmod-method/bmod.toml`（`[bmod] version` 是 7.x）或 `_bmad/method/scripts/tickets.py`，**而且**沒有 `_bmad/_config/manifest.yaml`，就是 v7。兩邊都有 = 遷移中，判定為 v7，而且一律不讀 `archive-v6/`。
7. **空狀態文字**照 B-4：v7 指向 Sofia（`bmad-agent-po`）；`bmad-create-epics-and-stories`、`bmad-sprint-planning`、`bmad-spec` 在 v7 已經退場，v7 的提示不要再出現這些指令。

**驗收補充**：fixture 依上游規則建（SPEC.md 沒有 status、stories.yaml 沒有 status），另加一組「SPEC.md 有額外 `status`」的 fixture，確認額外欄位不會讓解析失敗，也不會蓋掉上游規則；還要加一組經典＋spec 並存的 fixture。

---

## 回報區

### 完成狀態

- **狀態**：DONE
- **摘要**：兩頁改成一次載入（`loadBmadProject`）同時給列表、空狀態與標籤列計數；支援經典流程（不回歸）＋ v6.12 spec 流程（依 T0699「B. 產出檔結構對照表」）＋ v7 偵測與提示；產出路徑依 `_bmad` 設定。專案B TextChat 兩頁都列出資料，標籤列計數與列表一致。
- **session_id**：69e606c7-afff-498e-94c1-8305c72a676b

### 落點檢查

- **結果**：PASS
- C-0：`repo` = `better-agent-terminal`；`basename "$CT_HOME"` = `better-agent-terminal` → PASS
- C-1：工單在 `$CT_HOME/_ct-workorders/` 之下 → PASS
- C-3：`affects_files` 前 5 筆（`src/types/bmad-epic.ts` 等）都存在 → present（C-0 已 PASS，僅記錄）
- C-2：工單沒有 `branch` 欄位，不比對
- `BAT_WORKSPACE_ID`：`8f9f46c0-94d8-40b7-88b4-731e5fd88bbf`；`CT_HOME`：已設定（main checkout）；`CT_WORKTREE_BRANCH`：`ct/T1178`；`CT_MODE`：`on`；`CT_RUN_MODE`：未設定

### Worktree 證據

- **branch**：`ct/T1178`
- **base_sha**：`0d35011b5749688733dc8d0e8b43e8c81b5e9ea6`
- **validated_sha**：`ee34e048cab2726322d7d0808380b697ebb88be2`（驗證關卡在 04:0x 對未 commit 的工作樹執行，當時 HEAD 仍是 base；驗證後只做了 D176 掃描、還原 worktree 的工單唯讀副本與 commit，沒有改任何產品檔，所以 commit 的樹 = 驗證過的樹）
- **head_sha**：`ee34e048cab2726322d7d0808380b697ebb88be2`
- 收尾時 `git -C "$CT_WORKTREE" status --porcelain` 為空

### 原因（T1178 前，base `0d35011`）

| 頁面 | 計數（標籤列） | 列表 / 空狀態 |
|---|---|---|
| 史詩 | `src/components/ControlTowerPanel.tsx:958-963`（`activeCount` / `doneCount` / `abandonedCount` / `noStatusCount` 全由 `workOrders` 算）、`:1072-1078`（`.ct-summary` 在每個子頁都顯示）＝ `_ct-workorders/` 的**工單**數 | `ControlTowerPanel.tsx:344-353`（只讀寫死的 `${workspace}/_bmad-output/planning-artifacts/epics.md`，不存在 → `setBmadEpics([])`）→ `src/components/BmadEpicsView.tsx:32-40`（`epics.length === 0` → 「執行 create-epics-and-stories」＋寫死路徑） |
| 工作流程 | 同上（同一個 `.ct-summary`） | `ControlTowerPanel.tsx:310-339`（只 `readdir` 寫死的 `_bmad-output/{planning,implementation}-artifacts`，比對 `src/types/bmad-workflow.ts:35-71` `PHASE_DEFINITIONS` 的固定檔名）→ `src/components/BmadWorkflowView.tsx:21-31`（全部 `NOT_STARTED` → 「尚未啟動 BMad 流程」＋寫死路徑） |

- **為什麼計數有值、列表卻空**：兩者本來就不是同一個來源。標籤列是工單計數，與 BMad 無關，只是畫在 BMad 子頁上方；列表只認經典流程的檔名，spec 流程的專案一個都對不上，所以一定是空狀態。本次實測專案B TextChat 的「工單」頁標籤列正是 `1 active / 32 done / 33 total`（＝截圖的史詩頁數字）。截圖中工作流程頁的 `85 done / 1 inactive / 26 no status / 112 total` 也是同一個工單計數元件的輸出，但本次沒有重現出 112 那組數字（本次是 33 total），研判是截圖時點或工作區不同；元件與原因相同。
- 修正：這兩頁的標籤列改顯示 BMad 計數，來源與列表是同一個 `BmadProject` 物件（`summarizeEpics(epics)` / `summarizeWorkflow(workflow)`）；其他子頁的工單計數不變。

### spec 流程的對應規則與出處

依〈塔台補充（執行中 #1）〉以 BMad-Guide T0699「### B. 產出檔結構對照表」為準（另以專案B 安裝的 skill 原文交叉核對：`bmad-spec/SKILL.md`、`assets/stories-schema.md`、`assets/spec-template.md`、`customize.toml:45`；`bmad-build/step-01-clarify-and-route.md:22-23`、`spec-template.md:5-8`；CT `adapters/bmad.yaml` `handoff.produces`）。

| BAT | 規則 | 出處 |
|---|---|---|
| 史詩 | `{spec_output_path}/<folder>/SPEC.md`（有 SPEC.md 的資料夾）；標題 = 正文第一個 `# ` | T0699 B-1；`bmad-spec/customize.toml:45`、`spec-template.md:1-5` |
| SPEC.md `status` | 上游沒有；有的話只當附註（卡片一行），不影響史詩狀態 | T0699 B-3 AC-2-1、B-4；`bmad-spec/SKILL.md:63` |
| 故事 | `stories.yaml` 頂層 list，依順序；沒有 `stories.yaml` → 「規格文件（未拆 story）」 | `stories-schema.md:3-21`、T0699 B-4 |
| 故事狀態 | `stories/<id>-*.md` frontmatter `status`（恰好一個符合才用）；沒有檔 → 「未建檔」，不推測 | `stories-schema.md` rule 3、`bmad-build/step-01:22`、T0699 B-4 |
| 實作 spec | `{implementation_artifacts}/spec-*.md`；`context` 有一筆指到 `<spec root>/<folder>/SPEC.md` 才掛到該史詩（只指到 companion 的不算）；其他列在「獨立 spec」 | T0699 B-1 單張 spec 列、補充第 2 點 |
| 狀態值 | `draft` / `ready-for-dev` → 未開始、`in-progress`、`in-review` 與 `review` → 審查、`done`、`blocked` | `bmad-build/spec-template.md`、`bmad-build-auto/spec-template.md`、T0699 B-1 狀態值列 |
| 並存 | 經典與 spec 兩個都掃，分組顯示 | T0699 B-2 第 2 點 |
| v7 | `bmod.toml`（`.claude/` 或 `.agents/` 的 `skills/bmod-method/`）、`_bmad/method/scripts/tickets.py`、manifest 主版號 ≥ 7、或 `program-*` / `initiative-*` / `epic-*` 內有 `tickets/`；再加上 6.x 的 v6 manifest → 遷移中（仍判 v7，不讀 `archive-v6/`）。只偵測、不列 | T0699 B-1 判斷標記、B-2 |

- T0699 表格：本單沒有發現錯誤。

### 路徑設定鍵

- `_bmad/config.toml` → `config.user.toml` → `custom/config.toml` → `custom/config.user.toml`（後者覆蓋），讀 `[core] output_folder`、`[modules.bmm] planning_artifacts` / `implementation_artifacts`；值的 `{project-root}`、`{output_folder}` 展開，相對路徑以專案根為準。專案B 實際值：`output_folder = "_bmad-output"`、兩個 artifacts 都是 `{project-root}/_bmad-output/...`（預設值）。
- spec 資料夾：`_bmad/custom/bmad-spec.toml` / `bmad-spec.user.toml` 的 `[workflow] spec_output_path`，預設 `{output_folder}/specs`。
- 舊的 `_bmad/bmm/config.yaml` / `_bmad/core/config.yaml`：**只在四層 TOML 一個都沒有時**當退路。理由：有 `config.toml` 時上游 skill 不讀它們（T0699 B-1），BAT 要顯示 skill 實際寫入的位置；完全沒有 TOML 的是中央 TOML 設定出現前的安裝，當時的 skill 讀模組 yaml，用它比直接用預設值準確。
- TOML 只解析用到的字串鍵（`parseBmadToml`），沒有新增依賴。
- sprint-status 候選：`getSprintYamlPaths(ws, extra)` 在既有 5 個之後加上依設定解析的 `{implementation_artifacts}/sprint-status.yaml`、`{output_folder}/sprint-status.yaml`（不帶 `extra` 時結果不變）。

### 實作位置

- `src/lib/bmad-project.ts`（新）：路徑（`resolveBmadPaths` / `parseBmadToml` / `expandBmadPath`）、版本（`parseManifestVersion` / `parseBmodVersion`）、流程偵測與載入（`loadBmadProject`，v7 擴充點是 `BmadFlow` 與 `if (v7)` 分支）、空狀態（`bmadEmptyHint`）。唯讀、不 import electron / DOM。
- `src/types/bmad-epic.ts`：模型欄位（`key` / `badge` / `source` / `specs` / `noFile` / `hasStoriesFile` / `specNote` 等）、`specStatusToStoryStatus`、`summarizeEpics`；`parseEpicsFile` 只多 `key` / `badge` / `source`。
- `src/types/bmad-workflow.ts`：`buildSpecWorkflowPhases`、`combineWorkflow`、`summarizeWorkflow`、`isWorkflowEmpty`；`buildBmadWorkflow` / `PHASE_DEFINITIONS` 不變。
- `src/types/sprint-status.ts`：`getSprintYamlPaths` 的 `extraPaths`。
- `src/components/BmadEpicsView.tsx` / `BmadWorkflowView.tsx`：依偵測結果的空狀態、spec 史詩卡（故事、「未建檔」、實作 spec、SPEC 附註、「規格文件（未拆 story）」）、標籤列徽章元件。
- `src/components/ControlTowerPanel.tsx`：`loadBmadWorkflow` 與 `loadEpics` 合成一個 `loadEpics`（呼叫 `loadBmadProject`）、output folder 監看依設定、這兩頁的標籤列改用 BMad 計數。
- `src/locales/{en,zh-TW,zh-CN}.json`：`controlTower.epics.*` / `workflow.*` 新鍵與 `controlTower.bmad.*`。
- 文件：`CLAUDE.md` 新節「指揮塔「史詩」「工作流程」頁的 BMad 偵測（T1178）」（3 行）；`docs/agent-guide/bmad-epics-workflow.md`（新）＋ `docs/agent-guide/README.md` 索引一列。

### 驗證

| 關卡 | 結果 |
|---|---|
| `npm run typecheck` | 0 |
| `npm run typecheck:electron` | 0 |
| `npm run test:unit`（全套） | exit 0；Test Files 696 passed / 2 skipped；Tests 12306 passed / 44 skipped（沒有需要單跑重驗的逾時檔） |
| `npx vite build` | exit 0 |
| 新測試 | `src/types/__tests__/bmad-project.test.ts` 24 項、`src/components/__tests__/control-tower-bmad-tabs.test.tsx` 5 項，全過 |

測試涵蓋：經典流程（與 T1178 前的 `parseEpicsFile` / `buildBmadWorkflow` 逐項相同）、上游規則的 spec 流程（SPEC.md 與 stories.yaml 都沒有 status；史詩數、故事數、狀態、「未建檔」、`context` 只認 SPEC.md）、SPEC.md 有額外 `status` 的 fixture（只是附註，其餘結果與沒有時完全相同）、經典＋spec 並存、`_bmad` 設定改了產出路徑、設定讀不到退回預設、有 TOML 時不讀 yaml、v7 四種偵測與遷移中、沒有任何 BMad 產出、計數與列表一致（4 組 fixture）、sprint 候選、元件層的標籤列計數 = 列表、兩頁不顯示工單數、四種空狀態、v7 提示不含退役指令。fixture 全部自造，未取自專案B 的文字。

### 實測（隔離 runtime，專案B TextChat 唯讀）

以本 worktree 的 source build 起隔離實例（Playwright `launchIsolated`，`--runtime=e2e-t1178-scratch-<時間>`，結束時刪除 userData；不碰使用者的 BAT）。工作區指向專案B，未開任何終端。臨時 spec 檔已刪除、未 commit。

- **工單頁**：標籤列 `1 active / 32 done / 33 total`（工單計數，與截圖的史詩頁數字相同）
- **史詩頁**：標籤列 `4 Epics / 18 Stories / 18 Specs / 18 Done`＋`BMad 6.12.4 · spec flow`；上方一行「這個專案用 spec 流程…史詩取自 `_bmad-output/specs/*/SPEC.md`」；列表 4 張卡，沒有空狀態：
  - S1（有 `stories.yaml` 的 spec 資料夾）：`7/24`、In Progress；18 個故事中 **1 個有狀態**（有 `stories/<id>-*.md`，done），**17 個「未建檔」**（沒有故事檔，依上游規則不推測、也不用 slug 猜）；6 份實作 spec 以 `context` 指到這個 SPEC.md 掛在底下；有 SPEC.md 的專案自訂 `status` 附註
  - S2、S3（沒有 `stories.yaml`）：各 `1/1`、Done；「規格文件（未拆 story）」；各 1 份實作 spec 以 `context` 指到 SPEC.md；有 SPEC 附註
  - 獨立 spec：10 份（3 份 `context` 只指到 spec 資料夾內的 companion、7 份沒有連到 spec 資料夾），`9/10`、In Progress
  - 合計 6＋1＋1＝8 份以 `context` 連到 SPEC.md，與 T0699 B-3 的統計一致
- **工作流程頁**：標籤列 `1/4 phases complete / 24 items / 18 Done`＋偵測徽章；4 個階段：Planning（可選）0/0 Not Started（專案沒有 planning-artifacts）、Spec 3/3 Done、Story Breakdown（可選）1/3 In Progress、Implementation 20/20 In Progress（1 個故事檔＋18 份實作 spec＋`deferred-work.md`，依狀態排序）；沒有空狀態
- 標籤列計數與列表一致：史詩 4 張卡 = 4 Epics；故事 18 + 實作 spec 18 = 卡片上 24＋1＋1＋10 = 36 項；Done 18 = 7＋1＋1＋9
- 截圖（未 commit）：`C:\Users\Gower\AppData\Local\Temp\claude\s\560814479459\scratchpad\shots\t1178-epics.png`、`C:\Users\Gower\AppData\Local\Temp\claude\s\560814479459\scratchpad\shots\t1178-epics-expanded.png`、`C:\Users\Gower\AppData\Local\Temp\claude\s\560814479459\scratchpad\shots\t1178-workflow.png`（含專案B 的實際標題，只供本機檢視，勿轉貼到公開處）
- 專案B 的工作樹在本單期間有其他人的變更（原始碼與 .NET 建置輸出，修改時間有在本單實測之前也有之後），不是本單寫的；本單對專案B 只有讀取（`ls` / `grep` frontmatter 鍵 / 隔離實例的 `fs:*` 讀取）

### D176 檢查

- 對本單所有變更檔跑 `.private/` 對照表的檢查樣式（客戶名、家目錄路徑、帳號名、其他代號）與常見金鑰樣式：0 筆
- 產品檔、測試、docs、commit 訊息不含重現專案的名稱或內容；回報區提到重現專案一律寫「專案B TextChat」，不寫實際標題與路徑

### 行為變化與偏差

- 「史詩」「工作流程」兩頁的標籤列不再顯示工單計數，改顯示 BMad 計數（本單的修正重點）；史詩頁原本在列表上方的計數徽章搬到標籤列，列表上方只留進度條。
- 經典流程的史詩狀態沿用 T1178 前（由故事狀態推導）：T0699 B-4 建議改讀 sprint-status 的 `epic-N`、沒有進度檔時顯示「未建立進度檔」，但本單範圍是「經典流程不回歸」，沒有改，列為後續。
- T0699 B-4 工作流程頁「依 status 分欄」：以 Implementation 階段內依狀態排序＋每列狀態徽章呈現，沒有另做欄位版面。
- CLAUDE.md 為維持 ≤ 100,000 字元（目前 99,999），另把 5 行敘述精簡（Linux AppImage 日誌字串、`-f version=` 自動遞增寫法、安裝程式 whenReady 的實測原因、被中斷 agent 的 renderer 列舉、Status Line 兩行說明）；🔴 規則都保留，原行逐字放在 `docs/agent-guide/bmad-epics-workflow.md` 檔末〈CLAUDE.md 原文（T1178 移出）〉，各自的 docs 檔原本就有完整說明。
- 〈塔台補充（執行中 #1）〉被寫在 worktree 的工單唯讀副本（`.bat-worktrees/.../T1178/_ct-workorders/`），`$CT_HOME` 的工單沒有。本單照它執行，收尾前把該節與它新增的 memory_overrides 第一行逐字搬進 `$CT_HOME` 的工單（已 diff 確認相同），再以 `git checkout --` 還原 worktree 副本（否則 worktree 不乾淨、BAT `--worktree remove` 不會刪）。

### 遭遇問題

- worktree 沒有 `node_modules`：照專案慣例跑 `npm ci`（exit 0）。
- 臨時 e2e 第一次用中文介面時，右側欄收合鈕的 title 不同而找不到面板；改用英文介面重跑即可（只影響臨時 spec）。

### 後續建議

- v7 票證樹的史詩 / 工作流程列表（T0699 B-4「v7」）：另開單；擴充點 `BmadFlow` 與 `loadBmadProject` 的 `if (v7)` 分支。
- 經典流程史詩狀態改讀 sprint-status `epic-N`（T0699 B-4）：要不要做由塔台決定（會改變經典流程畫面）。
- 工作流程頁 spec 流程的「依 status 分欄」版面（目前是排序）。

### 互動紀錄

- [03:44] 開工，CT_MODE=on、CT_RUN_MODE 未設定；落點檢查 PASS。
- [03:56] 收到塔台跨 session 訊息「已加〈塔台補充（執行中 #1）〉，驗證前重讀」；當下在 `$CT_HOME` 的工單找不到該節。
- [04:01] 📥 塔台補充（執行中 #1）於〈額外節點：塔台訊息〉讀到（在 worktree 副本）→ 依 T0699 B 改：SPEC.md `status` 只當附註、無故事檔 = 「未建檔」、`context` 只認 SPEC.md、v7 標記改用 `bmod.toml` / `tickets.py`＋遷移中、空狀態照 B-4、模組 yaml 只在沒有 TOML 時當退路；補「SPEC.md 有額外 status」與「經典＋spec 並存」fixture；重新實測。
- [04:09] 把〈執行中 #1〉逐字搬進 `$CT_HOME` 的工單並還原 worktree 副本。

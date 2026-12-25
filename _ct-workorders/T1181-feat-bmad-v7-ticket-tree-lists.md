---
schema_version: 1
schema_kind: workorder
id: T1181
title: "指揮塔「史詩」「工作流程」頁：BMad v7.3.0 票證樹列表（史詩＝`epic-*`、故事＝`tickets.toml` `[[entry]]`、狀態取 result 檔；`built` 顯示為待驗收）"
type: feature
status: DONE
created_at: "2026-12-25T12:56:33+0800"
started_at: "2026-12-25T12:58:01+0800"
updated_at: "2026-12-25T13:27:01+0800"
completed_at: "2026-12-25T13:27:01+0800"
session_ids:
  - "3ed15bd1-50c3-4e37-888d-ab19cc4fe5b5"
repo: better-agent-terminal
priority: P2
sizing: L
isolation: worktree
depends_on:
  - T1178
related:
  - "T1178（v6 經典＋spec 流程、v7 只偵測；擴充點 `BmadFlow` 與 `loadBmadProject` 的 `if (v7)` 分支）"
  - "BMad-Guide 研究單 T0699「### B. 產出檔結構對照表」（v7.3.0 欄；BMad-Guide D1338 確認 CT 6.14.0 後仍成立）"
  - "CT 6.14.0 bmad7 adapter 0.2.1（v7 執行改 Amelia `bmad-agent-dev`、結果檔 `*-result.md`、需 BMAD-METHOD 7.3.0＋`active_initiative`；BMad-Guide D1338）"
affects_files:
  - src/lib/bmad-project.ts
  - src/types/bmad-epic.ts
  - src/types/bmad-workflow.ts
  - src/components/BmadEpicsView.tsx
  - src/components/BmadWorkflowView.tsx
  - src/components/ControlTowerPanel.tsx
  - src/locales/en.json
  - src/locales/zh-TW.json
  - src/locales/zh-CN.json
  - "src/types/__tests__/**"
  - "src/components/__tests__/**"
  - "src/lib/__tests__/**"
  - CLAUDE.md
  - docs/agent-guide/bmad-epics-workflow.md
  - _ct-workorders/T1181-feat-bmad-v7-ticket-tree-lists.md
renew_count: 0
worker_question_timeout: 30
interaction:
  mode_hint: on
  interactive: false
  intervention_type: context-dependent
memory_overrides:
  - "🔴 規格依據：`D:/ForgejoGit/@Gower_Labs/BMad-Guide/_ct-workorders/T0699-research-bmad-v730-and-artifact-layout.md` 第 315～387 行（B-1 v7.3.0 欄、B-2 判斷與並存、B-4 v7 讀法與空狀態）。上游來源可自行 `git clone --depth 1 --branch v7.3.0 https://github.com/bmad-code-org/BMAD-METHOD` 到 scratchpad 查證（`docs/reference/ticket-tree.md`、`_bmad/method/scripts/tickets.py` 的看板對照 `:61-74`、`skills/method/bmad-agent-dev/references/finalize.md`）；對照表有錯就照上游做，並在回報區寫明哪格錯，塔台轉 BMad-Guide。"
  - "🔴 史詩頁 v7：每個 `epic-<slug>/epic-<slug>.md`（frontmatter `type: epic`）一列，可在 `program-*/`、`initiative-*/` 之下；順序依父層 `tickets/tickets.toml` 的 `[[epic]]`，沒列到的排後面；狀態取 container `status`（`in-progress / done / dropped`，沒寫＝未開始）；故事數與完成數取該 epic 的 `tickets/tickets.toml` `[[entry]]`（story／spike／bug）與各票 result 檔 `tickets/<type>-<slug>-result.md`（舊名 `*-plan.md` 也讀；同名衝突 `<type>-<slug>-<id>-result.md`）的 frontmatter `status`；🔴 `built` 顯示成「待驗收」，不算 done；`dropped` 不算進完成也不算未完成，另外標示。依 program／initiative 分組，`_bmad/custom/config.user.toml` `[core] active_initiative`（相對於 output_folder）指到的那組排第一並標「目前」；讀不到 `active_initiative` 照樣全部列出。"
  - "🔴 工作流程頁 v7：result 檔與葉檔（`tickets/story-*.md`／`bug-*`／`spike-*`）依 `tickets.py` 的看板 state 分組（`\"\"`／draft／ready-for-dev → backlog；in-progress／blocked → in-progress；in-review／built → review；done → done；dropped → dropped，先以上游原始碼核對）；`{output_folder}/backlog/` 的獨立票單獨一組；不在票證樹的工作（`{initiative_folder}/spec-<slug>.md`＋`<slug>-result.md`）另一組。`blocked` 要看得出來（徽章），`blocked_reason` 不顯示原文以外的推測。"
  - "🔴 不執行 `tickets.py`、`uv` 或任何子程序；只用現行 `fs:*` 讀檔（遠端工作區照舊 proxied），不新增 IPC channel、不新增套件；TOML 沿用 `parseBmadToml` 的子集解析，需要 `[[epic]]` / `[[entry]]` 陣列表就擴充子集並加測試。唯讀，不寫任何 BMad 檔。"
  - "🔴 讀檔要有上限：掃描深度、目錄數、檔案數各設常數（放模組頂端並寫理由），超過就停並在畫面顯示「只顯示前 N 個」之類的一行；不得因為大型票證樹讓指揮塔卡住。遷移中（v6 manifest＋v7 標記）以 v7 為準，`archive-v6/` 一律不讀，原本的遷移提示保留。"
  - "🔴 不回歸：v6 經典流程與 spec 流程的結果與 T1178 完全相同（既有測試不改，必要時只加）；計數與列表仍出自同一次 `loadBmadProject`（`summarizeEpics` / `summarizeWorkflow`），v7 也一樣，加測試守住；v7 沒有任何票時的空狀態照 T1178（指向 Sofia `bmad-agent-po`，不出現已退役指令）。標籤列徽章顯示 `BMad 7.x · ticket tree`（或同等文字，三語）。"
  - "🔴 CLAUDE.md：只改既有「指揮塔「史詩」「工作流程」頁的 BMad 偵測（T1178）」節（標題不改名），總長 ≤ 100,000 字元（目前 99,993，以 UTF-8 字元數計），細節寫進 `docs/agent-guide/bmad-epics-workflow.md`。"
  - "🔴 公開 repo（D176）：fixture 自造（依上游範本的鍵與結構，內容寫假資料），不得複製任何客戶專案的文字；回報區、commit 不寫客戶名與家目錄路徑。Git：只 commit `affects_files` 列的檔。不 push、不發版。"
---

# T1181 — 指揮塔「史詩」「工作流程」頁：BMad v7.3.0 票證樹列表

## 元資料

- **工單編號**：T1181
- **類型**：feature
- **狀態**：DONE
- **優先級**：P2
- **對應**：T1178 後續建議第 1 項；CT 6.14.0 已定案（BMad-Guide D1338）
- **建立時間**：2026-12-25 12:56 (UTC+8)

## 背景

T1178 讓兩頁支援 v6.12.4 經典流程與 spec 流程，v7 只偵測並提示「列表支援待後續版本」。CT 6.14.0（bmad7 adapter 0.2.1）已正式支援 BMAD-METHOD 7.3.0 的票證樹：Amelia 執行、結果寫在 `*-result.md`。BMad-Guide 確認 T0699 段 B 的 v7 版面表仍成立。本單把 v7 的列表做出來。

## 任務

1. 先以上游 v7.3.0 原始碼核對 T0699 B-1 v7 欄與 B-4 v7 讀法（看板對照、result 檔命名、`[[epic]]` / `[[entry]]` 欄位、`active_initiative`、`backlog/`、不在票證樹的工作），把核對結果與出處（檔案:行）寫進回報區。
2. 依 memory_overrides 第 2～5 點實作：`loadBmadProject` 的 v7 分支、模型、兩頁畫面、空狀態、讀檔上限、三語字串。
3. 單元測試（fixture 自造）：
   - 單一 initiative、多個 epic，`[[epic]]` 順序與沒列到的 epic
   - 各種 result `status`（含 `built`、`blocked`、`dropped`、沒有 result 檔、舊名 `*-plan.md`、同名衝突帶 id）
   - `program-*/initiative-*/epic-*` 巢狀、`backlog/` 獨立票、不在票證樹的 `spec-<slug>.md`＋`<slug>-result.md`
   - `active_initiative` 有／沒有／指到不存在的資料夾
   - 遷移中（不讀 `archive-v6/`）
   - 超過讀檔上限
   - 計數與列表一致
   - v6 經典與 spec 的既有測試照舊全過
4. 文件：CLAUDE.md 既有一節＋ `docs/agent-guide/bmad-epics-workflow.md`（v7 讀法、上限常數、已知限制）。
5. 驗證：`npm run typecheck` = 0、`npm run typecheck:electron` = 0、`npm run test:unit`（全套；負載逾時的已知檔可單跑重驗並註明）、`npx vite build`。
6. 實測：在 scratchpad 依上游範本造一個 v7.3.0 樣本專案（假資料），以本 worktree 的 dev 實例（隔離 runtime，不碰使用者正在用的 BAT）開它，描述兩頁畫面（史詩數、故事數、各看板組數、標籤列計數是否與列表一致）；另開一個 v6 spec 流程樣本確認沒有回歸。能截圖就附檔名（不 commit 截圖）。

## 驗收條件

- [x] 上游核對結果與出處寫進回報區（含 T0699 表若有錯的格）
- [x] v7 樣本專案兩頁都列出資料，標籤列計數與列表一致；`built` 顯示待驗收、不算 done
- [x] v6 經典與 spec 流程結果與 T1178 相同（既有測試全過）
- [x] 不執行子程序、不新增 IPC、不新增套件；讀檔有上限
- [x] 1～6 完成；`git diff --stat` 只有 `affects_files` 的檔
- [x] 回報區列：上游核對、實作位置、上限常數與理由、驗證、實測畫面描述、D176 檢查、後續建議

## 回報區

### 完成狀態

- **狀態**：DONE
- **session_id**：3ed15bd1-50c3-4e37-888d-ab19cc4fe5b5
- **落點檢查**：PASS
  - C-0：`repo` = `better-agent-terminal`，`basename "$CT_HOME"` = `better-agent-terminal` → PASS
  - C-1：工單在 `$CT_HOME/_ct-workorders/` 下 → PASS
  - C-3：前 5 個 `affects_files`（`src/lib/bmad-project.ts`、`src/types/bmad-epic.ts`、`src/types/bmad-workflow.ts`、`src/components/BmadEpicsView.tsx`、`src/components/BmadWorkflowView.tsx`）都存在 → PASS
  - C-2：沒有 `branch` 欄位，不適用
- **環境**：`CT_MODE=on`、`CT_INTERACTIVE=0`、`CT_RUN_MODE` 未設定；`CT_HOME` = 主 checkout（`better-agent-terminal`）；`CT_WORKTREE_BRANCH` = `ct/T1181`；`BAT_WORKSPACE_ID` = `8f9f46c0-94d8-40b7-88b4-731e5fd88bbf`（只記錄）
- **branch**：`ct/T1181`
- **base_sha**：`41c3b13ace2c66e03ddf144dafb462daacc94164`
- **validated_sha**：`0593f62f15aff4f1b3179a1f13a42b799824e056`（commit 後在這個 HEAD 上重跑全部 gates，worktree 乾淨）
- **head_sha**：`0593f62f15aff4f1b3179a1f13a42b799824e056`
- **相依套件**：worktree 原本沒有 `node_modules`；依專案慣例在 worktree 跑 `npm ci`（exit 0）

### 一、上游核對（任務 1）

來源：`git clone --depth 1 --branch v7.3.0 https://github.com/bmad-code-org/BMAD-METHOD`（commit `8ab4695`，`chore(release): v7.3.0`），放在 Worker scratchpad。
`tickets.py` 在原始碼樹的位置是 `skills/method/bmod-method/scripts/tickets.py`（安裝後在 `_bmad/method/scripts/tickets.py`，`docs/reference/ticket-tree.md:227`）。

| 項目 | 上游（檔案:行） | 與 T0699 B 比對 |
|---|---|---|
| 看板對照 | `tickets.py:61` `STATUSES`、`:62` `STATES`、`:63` `CONTAINER_STATUSES`、`:64-74` `STATE_OF`（`""`／draft／ready-for-dev → backlog；in-progress／blocked → in-progress；in-review／built → review；done → done；dropped → dropped） | 一致 |
| bare entry 的 state | `tickets.py:337`（`[[entry]]` 列預設 `"state": "planned"`）；`ticket-tree.md:176`（沒有 result 也沒有葉檔 → `planned`） | **T0699 缺這格**（見下方第 1 點） |
| result 檔怎麼對到票 | `tickets.py:23-25`（docstring：plan 以 `ticket` 對票）、`:369-372`（`type` 不是葉檔類型、有 `ticket` 鍵的 `.md` 都是 plan）、`:436-466` `join_plans` | **T0699 寫的是檔名**（見下方第 2 點） |
| 葉檔自己的狀態 | `tickets.py:373-411`（葉檔 frontmatter `status`、`tracker_status`，`state = tracker_status or STATE_OF[status]`） | T0699 沒寫 |
| result 檔命名 | `ticket-tree.md:41`、`:172`（`<type>-<slug>-result.md`，舊名 `*-plan.md` 照讀，同名衝突 `<type>-<slug>-<id>-result.md`） | 一致 |
| `[[epic]]` / `[[entry]]` 欄位 | `ticket-tree.md:112-133`（entry：`id`、`type`、`title`…）、`:135-158`（epic：`id`、`slug`、`title`…）；排序 `tickets.py:533-535`（依 `slug` 在 `[[epic]]` 的順序，沒列到的照名稱排後面） | 一致 |
| container 版面 | `ticket-tree.md:12-43`、`:47-49`；`tickets.py:286-306` `load_container`、`:480-499`、`:1463-1471` `top_level_containers` | 一致 |
| `built` ≠ `done` | `ticket-tree.md:180-181`；`skills/method/bmad-agent-dev/references/finalize.md:28`（Amelia `mark … built`，只有使用者或編排者寫 `done`） | 一致 |
| `active_initiative` | `skills/core-tools/bmad/references/initiative.md:3`、`:9`（`_bmad/custom/config.user.toml` `[core]`，相對於 output_folder）；`tickets.py:1474-1492`（從合併後的設定讀） | 一致（上游讀合併設定，BAT 同樣讀四層 TOML 合併結果） |
| `backlog/` | `ticket-tree.md:42-45`；`tickets.py:195-198`（backlog 沒有自己的檔，葉檔與 plan 直接放在裡面）、`:1513-1514` | 一致 |
| 不在票證樹的工作 | `skills/method/bmad-agent-dev/references/spec.md:30`（`{initiative_folder}/spec-<slug>.md`）、`references/finalize.md:5-6`（result 檔路徑）；`initiative_folder` 定義 `skills/core-tools/bmad/scripts/render_skill.py:546-554` | **T0699 檔名少了 `spec-` 前綴**（見下方第 3 點） |
| 遷移 | `skills/method/bmod-method/migration-1.toml:25-41`（`initiative-<slug>/archive-v6/`）、`:154` | 一致 |

**T0699 B-1 有誤或缺漏的格**（塔台轉 BMad-Guide）：
1. 「狀態值」欄的看板對照缺 `planned`：沒有葉檔也沒有 result 檔的 bare entry，上游 state 是 `planned`（`tickets.py:337`、`ticket-tree.md:176`），不是 backlog。`""` → backlog 只適用於「有葉檔、還沒有 result」的票。BAT 照上游多一組 Planned。
2. 「進度檔」欄寫狀態在 `tickets/<type>-<slug>-result.md` 的 frontmatter `status`：命名沒錯，但上游以 frontmatter `ticket` 對票、不看檔名（`tickets.py:23-25`、`:441-447`）；葉檔自己的 `status`／`tracker_status` 也算數（`:373-411`）。BAT 照上游的對法。
3. 「工作流程」欄寫不在票證樹的工作是 `spec-<slug>.md`＋`<slug>-result.md`：`finalize.md:6` 規定「輸入在 initiative folder 內 → 旁邊寫 `<stem>-result.md`」，`spec-<slug>.md` 的 stem 是 `spec-<slug>`，所以實際檔名是 `spec-<slug>-result.md`；`<slug>-result.md` 是輸入在 initiative folder 外時的名字。BAT 兩種都讀。
4. 其他（memory_overrides 第 2～5 點引用的欄位、`STATE_OF` 其餘對照、`active_initiative`、`backlog/`、`archive-v6/`）與上游一致。

### 二、實作位置

| 檔案 | 內容 |
|---|---|
| `src/lib/bmad-project.ts` | `loadBmadProject` 的 `if (v7)` 分支改呼叫 `loadV7TicketTree`；新增 `parseBmadTomlTables`（`[[…]]` 子集解析，`parseBmadToml` 不變）、`loadV7Folder`（對應 `tickets.py` `load_folder` / `join_plans`）、`readV7Container`、`v7StoryStatus`、讀檔上限常數；`loadBmadConfig` 多回傳 `activeInitiative`；`BmadDetection.v7`（`activeInitiative` / `activeFound` / `truncated` / `problems`） |
| `src/types/bmad-epic.ts` | `StoryStatus` 加 `BUILT` / `DROPPED`、`EpicStatus` 加 `DROPPED`（只有 v7 會出現）；`BmadStory` 的 v7 欄位、`BmadEpicGroup`、`BmadEpic.group` / `direct` / `rawStatus`、`source: 'v7'`；`summarizeEpics` 只在 v7 多出 `builtCount` / `droppedCount` / `ticketTree`；`progressPercent`（分母不含 dropped） |
| `src/types/bmad-workflow.ts` | `buildV7WorkflowPhases`（看板分組＋`backlog/`＋不在票證樹兩組）、`BmadPhase.flow: 'v7'` / `labelKey`、`BmadWorkflow.board`；`summarizeWorkflow` 只在看板多出 `builtCount` / `blockedCount` / `droppedCount` / `board` |
| `src/components/BmadEpicsView.tsx` | program / initiative 分組標題與「目前」、`BmadV7Notes`（遷移中／上限已到／`active_initiative` 不存在／對不到的檔）、`storyStatusText`（`built` → 待驗收）、票的 `[bug]` / `[spike]` 前綴與 `blocked_reason` tooltip、標籤列待驗收／已放棄徽章 |
| `src/components/BmadWorkflowView.tsx` | 看板組顯示列數（不顯示階段狀態）、總覽「N 個項目 · N 已完成」、標籤列 items / Done / 待驗收 / 卡住 / 已放棄 |
| `src/locales/{en,zh-TW,zh-CN}.json` | v7 字串；`emptyV7` 兩則改成「尚未建立票證……請叫 Sofia（bmad-agent-po）」 |
| `CLAUDE.md` | 只改「指揮塔「史詩」「工作流程」頁的 BMad 偵測（T1178）」節（標題不變），99,996 字元（UTF-8 字元數） |
| `docs/agent-guide/bmad-epics-workflow.md` | 新增「v7.3.0 票證樹（T1181）」節（讀法與上游出處、畫面、讀檔上限、與 T0699 的差異、已知限制）、驗證清單、CLAUDE.md 改寫前原文 |

`src/components/ControlTowerPanel.tsx` 不需要改：它本來就只呼叫一次 `loadBmadProject`，計數與列表都讀同一份結果，output folder 也已遞迴監看。

### 三、上限常數與理由（`src/lib/bmad-project.ts` 頂端的 v7 區塊）

| 常數 | 值 | 理由 |
|---|---|---|
| `V7_MAX_CONTAINER_DEPTH` | 3 | program → initiative → epic 是上游最深的版面（`ticket-tree.md:14-43`）；更深的 container 不屬於任何版面 |
| `V7_MAX_FOLDERS` | 300 | 每個 container 列兩次目錄（自己與 `tickets/`），約 150 個 container，遠多於實際 initiative 的 epic 數 |
| `V7_MAX_FILES` | 1,000 | `tickets/` 內每個 `.md` 都要讀 frontmatter（result 檔靠 `ticket` 對票，不能只看檔名），約 500 張帶 result 檔的票 |

每次 list／read 都是一次 proxied `fs:*`（遠端工作區走網路），而且每次重讀都會跑。超過上限就停止讀那一類，已讀到的照常顯示，兩頁上方顯示一行「票證樹太大：只讀了 3 層、前 300 個資料夾、前 1,000 個檔案，其餘未列出」。

### 四、驗證

| 項目 | 結果（在 `0593f62f` 上） |
|---|---|
| `npm run typecheck` | 0 |
| `npm run typecheck:electron` | 0 |
| `npm run test:unit`（全套） | exit 0：Test Files 701 passed / 2 skipped（703）、Tests 12,339 passed / 44 skipped（12,383）。commit 前在工作樹跑的兩次也都 exit 0（第一次 12,334 passed / 49 skipped，總數相同；skipped 的數量隨環境變動，沒有失敗）。沒有需要單跑重驗的逾時檔 |
| `npx vite build` | exit 0 |
| 新增測試 | `src/types/__tests__/bmad-v7-ticket-tree.test.ts` 13 項、`src/components/__tests__/control-tower-bmad-v7.test.tsx` 4 項，全過 |
| 既有測試 | `src/types/__tests__/bmad-project.test.ts`、`src/components/__tests__/control-tower-bmad-tabs.test.tsx` **未修改**、全過；`src/locales/__tests__/i18n-completeness.test.ts` 全過 |

任務 3 的測試項目對照：單一 initiative 多 epic 與 `[[epic]]` 順序、沒列到的 epic；`built` / `blocked` / `dropped` / 沒有 result / 舊名 `-plan.md` / 同名衝突帶 id（另加只有 result、沒有葉檔、對不到票、未知狀態、`tracker_status`）；`program › initiative › epic` 巢狀、`backlog/` 獨立票、不在票證樹的 `spec-<slug>.md`＋result；`active_initiative` 有／沒有／指到不存在（另加指到 program、指到 epic）；遷移中不讀 `archive-v6/`（讀取與列目錄都沒有碰到）；檔案、資料夾、深度上限；計數與列表一致；沒有票的空狀態。

### 五、實測畫面描述（任務 6）

- **做法**：在 Worker scratchpad 依上游範本造兩個假資料樣本（`v7-shop`：一個 initiative（`active_initiative` 指到它）＋兩個列在 `[[epic]]` 的 epic、一個頂層獨立 epic、`backlog/` 一張票、initiative folder 一份 `spec-quick-fix.md`＋result、`archive-v6/epics.md`；`v6-spec`：manifest 6.12.4 的 spec 流程）。以臨時 Playwright spec 呼叫 `e2e/fixtures/electron-isolation.ts` 的 `launchIsolated`，啟動本 worktree 的 build（隔離 runtime `--runtime=e2e-t1181-<時間>`，結束後 userData 已刪除、Terminal Server 已結束），兩個樣本各開一個工作區、指揮塔停在右側。臨時 spec 已刪除、沒有 commit。介面語言用 en（沿用 T0738 的面板開啟方式）。
- **v7 樣本・史詩頁**：標籤列 `3 Epics`、`8 Tickets`、`1 Done`、`1 Awaiting acceptance`、`1 Dropped`、`BMad 7.3.0 · v7 ticket tree`；列表 3 張卡片：「DEMO SHOP · CURRENT」組的 E1 Cart（6 張票，卡片 `1/5`，dropped 不算）、E2 Search（`0/1`），「Standalone epics」組的 Onboarding（`0/1`）。Cart 展開後 6 列：1.1 `To accept`（built）、1.2 Done、1.3 `[bug]` Blocked、1.4 `[spike]` Todo、1.5 Dropped、1.6 No story file。列表的 epic 數 = 3、票數 = 6＋1＋1 = 8，與標籤列一致；built 沒有算進 Done。
- **v7 樣本・工作流程頁**：標籤列 `10 items`、`2 Done`、`2 Awaiting acceptance`、`1 Blocked`、`1 Dropped`（不顯示 phases）；總覽 `10 items · 2 done`；分組 Planned 2、Backlog 1、In progress 2、Review／awaiting acceptance 1、Done 1、Dropped 1、backlog/ 1、Outside the ticket tree 1（合計 10，= 票證樹 8＋backlog/ 1＋不在票證樹 1）。
- **v6 spec 樣本（回歸）**：史詩頁 `2 Epics`、`2 Stories`、`2 Specs`、`2 Done`、`BMad 6.12.4 · spec flow`，卡片 S1 Alpha feature `2/3`、Standalone specs `0/1`；工作流程頁 `2/4 phases complete`、`5 items`、`2 Done`，階段 Planning／Spec／Story Breakdown／Implementation。與 T1178 元件測試的同一份樣本結果相同。
- **實測後修正**（已在 `0593f62f` 內，並加測試守住）：第一輪截圖中，窄側欄同一列有「View File」＋「Result file」兩顆按鈕，加上英文徽章「Awaiting acceptance (built)」太長，1.1～1.3 的標題被擠到看不見。改成每列只有一顆按鈕（史詩頁開葉檔，工作流程頁開 result 檔），徽章縮成 en「To accept」／中文「待驗收」（原始值 `built` 在 tooltip 裡）；卡片「完成/總數」的分母扣掉 dropped。改完重跑，標題都看得到。
- **截圖**（Worker scratchpad 的 `shots/`，不 commit）：`t1181-v7-epics.png`、`t1181-v7-workflow.png`、`t1181-v6-epics.png`、`t1181-v6-workflow.png`，另有擷取紀錄 `t1181-capture.json`。

### 六、D176 檢查

- 用 `.private/` 對照表的檢查樣式（兩段，共 9 組），加上金鑰樣式（`sk-ant-`、`ghp_`、`github_pat_`、`AKIA`、`AIza`、`PRIVATE KEY`、`batcap.`），掃本單 12 個檔的新增行與新檔：**0 筆**。
- fixture 都是自造的假資料（`demo-shop`、`Demo shop`、`/ws`、`C:/work/demo-shop`、`https://example.invalid/…`），沒有複製任何客戶專案的文字；回報區與 commit 訊息不含客戶名與家目錄路徑。
- 只 commit `affects_files` 的檔（`git diff --stat base..HEAD` 共 12 檔，全在清單內）；沒有 push、沒有發版。

### 七、偏離與說明

- `StoryStatus` / `EpicStatus` 擴充了 union（`BUILT`、`DROPPED`）。只有 v7 分支會產生這兩個值；v6 的狀態排序表多兩個項目，但不會出現。`summarizeEpics` / `summarizeWorkflow` 新增的欄位只在 v7 回傳，所以既有測試的 `toEqual` 不受影響。
- memory_overrides 第 3 點的看板對照沒有 `planned`；照上游另外加一組 Planned（只在有 bare entry 時顯示）。
- result 檔的對法照上游用 frontmatter `ticket`，不靠檔名（memory_overrides 列的三種檔名都自然涵蓋）。
- 不在票證樹的 result 檔同時讀 `spec-<slug>-result.md` 與 `<slug>-result.md`（見上游核對第 3 點）。
- 每列只放一顆開檔按鈕：史詩頁開葉檔，工作流程頁開 result 檔（原因見實測後修正）。

### 遭遇問題

- 一次以 heredoc 跑 Python 改檔超過 Bash 長度上限被 hook 擋下；改用 Edit 工具逐段修改，沒有影響結果。
- CLAUDE.md 原本 99,993 字元，加入 v7 後一度超過 100,000；精簡該節措辭（拿掉 `sprint-status.yaml` 的舉例、連結文字縮短）後為 99,996。改寫前的原文逐字保留在 docs 檔「CLAUDE.md 原文（T1181 改寫前）」。

### 後續建議

1. 塔台把「上游核對」的三點（`planned`、以 `ticket` 對票、`spec-<slug>-result.md` 檔名）轉給 BMad-Guide，修正 T0699 B-1。
2. 取得實際由 Amelia（CT 6.14.0 bmad7 adapter）產出的 v7 專案後，再實機驗收一次兩頁（本單的樣本是依範本自造）。
3. 選用功能，沒有需求就不必做：顯示 epic 的 parent result（`epic-<slug>-result.md`）、`refined: false` 與依賴旗標、`tickets.py next` 的「可以開始」清單（純讀檔重做 `next` 的判斷，成本較高）。
4. 沿用 T1178 的已知限制：經典流程的史詩狀態仍由故事推導，沒有改讀 sprint-status 的 `epic-N`。

### 互動紀錄

- [12:58] 開工；`CT_INTERACTIVE=0`，整張工單沒有向使用者或塔台提問。
- [13:19] 實測發現窄側欄標題被按鈕擠掉，在範圍內直接修正（見「實測後修正」），沒有擴大範圍；修正後重跑相關測試（vitest 輸出 `Start at 13:19:56`）。

### Commit

- 產品：`0593f62f` `feat(ct): BMad v7.3.0 ticket-tree lists on the Epics / Workflow tabs (T1181)`（worktree 分支 `ct/T1181`，12 檔）
- 工單：主 checkout 單獨 commit 本檔（`git commit --only`）

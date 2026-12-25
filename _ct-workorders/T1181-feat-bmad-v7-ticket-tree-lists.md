---
schema_version: 1
schema_kind: workorder
id: T1181
title: "指揮塔「史詩」「工作流程」頁：BMad v7.3.0 票證樹列表（史詩＝`epic-*`、故事＝`tickets.toml` `[[entry]]`、狀態取 result 檔；`built` 顯示為待驗收）"
type: feature
status: IN_PROGRESS
created_at: "2026-12-25T12:56:33+0800"
started_at: "2026-12-25T12:58:01+0800"
updated_at: "2026-12-25T12:58:01+0800"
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
- **狀態**：IN_PROGRESS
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

- [ ] 上游核對結果與出處寫進回報區（含 T0699 表若有錯的格）
- [ ] v7 樣本專案兩頁都列出資料，標籤列計數與列表一致；`built` 顯示待驗收、不算 done
- [ ] v6 經典與 spec 流程結果與 T1178 相同（既有測試全過）
- [ ] 不執行子程序、不新增 IPC、不新增套件；讀檔有上限
- [ ] 1～6 完成；`git diff --stat` 只有 `affects_files` 的檔
- [ ] 回報區列：上游核對、實作位置、上限常數與理由、驗證、實測畫面描述、D176 檢查、後續建議

## 回報區

（Worker 填寫）

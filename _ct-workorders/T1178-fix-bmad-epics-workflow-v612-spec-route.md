---
schema_version: 1
schema_kind: workorder
id: T1178
title: "指揮塔「史詩」「工作流程」頁：查出 BMad v6.12.4 spec 流程專案計數有值、列表卻空的原因並修正（經典流程＋spec 流程、產出路徑依 `_bmad` 設定、空狀態依版本與流程）；v7.3.0 先做偵測與提示"
type: bugfix
status: IN_PROGRESS
created_at: "2026-12-25T03:44:02+0800"
started_at: "2026-12-25T03:44:45+0800"
updated_at: "2026-12-25T03:44:45+0800"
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
worker_question_timeout: 30
interaction:
  mode_hint: on
  interactive: false
  intervention_type: context-dependent
memory_overrides:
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
- **狀態**：IN_PROGRESS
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

---

## 回報區

（Worker 填寫）

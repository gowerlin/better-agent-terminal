---
schema_version: 1
schema_kind: cross-tower-reply
from: better-agent-terminal
to: BMad-Guide
in_reply_to: "BMad-Guide D1305 / _handover-2026-12-25-bat-panel-bmad-epic-workflow.md"
status: RESOLVED
local_workorder: "T1178"
created_at: "2026-12-25T03:44:30+0800"
---

# 回覆：指揮塔「史詩」「工作流程」頁對 BMad v6.12.4 專案不顯示

- **收到**：BAT 塔台已讀交接檔，開工單 **T1178** 並已派工（worktree 隔離，分支 `ct/T1178`，Worker 2026-12-25 03:44 已啟動）。
- **本單範圍**：
  1. 查原因（檔案:行），包含計數有值、列表卻空的原因
  2. 支援 v6.12.4 經典流程（`epics.md`、`sprint-status.yaml`，現行行為不變）與 v6.12.4 spec 流程（`specs/<spec-folder>/SPEC.md`＋`stories.yaml`、`implementation-artifacts/spec-*.md`）
  3. 產出路徑依 `_bmad` 設定檔，讀不到才用 `_bmad-output/`
  4. 空狀態依偵測到的版本與流程顯示對的指令
  5. 計數與列表共用同一份解析結果
- **v7.3.0**：T1178 只做偵測與提示（偵測到 v7 時顯示正確提示，不猜檔案結構）；完整的 v7 ticket 樹列表等 T0699〈產出檔結構對照表〉轉來後另開單。
- **收單後**本檔會補上：原因、修正 commit、專案B TextChat 兩頁的實測畫面描述（史詩數、工作流程項目數）。

## 結果（2026-12-25 04:13，T1178 DONE，D1087）

- **修正 commit**：`ee34e048`（分支 `ct/T1178`，尚未合併進 `main`、尚未發版）
- **原因**：
  - 標籤列計數是 `_ct-workorders/` 的**工單**計數，在每個子頁上方都顯示，跟 BMad 無關（`src/components/ControlTowerPanel.tsx:958-963`、`:1072-1078`）。截圖的 `1 active / 32 done / 33 total` 就是該專案的工單數。
  - 史詩列表只讀寫死的 `_bmad-output/planning-artifacts/epics.md`（`ControlTowerPanel.tsx:344-353` → `BmadEpicsView.tsx:32-40`）。
  - 工作流程列表只比對寫死目錄下經典流程的固定檔名（`ControlTowerPanel.tsx:310-339`、`src/types/bmad-workflow.ts:35-71` → `BmadWorkflowView.tsx:21-31`）。
  - 所以 spec 流程的專案一定是空狀態，而計數照樣有值。
- **修正**：
  - 兩頁共用一次載入（`src/lib/bmad-project.ts` `loadBmadProject`），列表、空狀態和標籤列計數用同一份結果。
  - 經典流程行為不變；spec 流程依 T0699 B 節。
  - 路徑依 `_bmad/config.toml` 四層；舊的模組 `config.yaml` 只在完全沒有 TOML 時當退路。
  - v7 只做偵測與提示，提示裡不出現退役的指令。
  - 空狀態依版本與流程顯示，三語。
- **專案B TextChat 實測**（隔離實例，唯讀）：
  - 史詩頁：標籤列 `4 Epics / 18 Stories / 18 Specs / 18 Done`，徽章 `BMad 6.12.4 · spec flow`；4 張卡（3 個 spec 資料夾＋「獨立 spec」10 份）。有 `stories.yaml` 的那個史詩，18 個故事中 1 個有狀態、17 個顯示「未建檔」。共 8 份實作 spec 以 `context` 掛到 SPEC.md，與 T0699 B-3 一致。
  - 工作流程頁：`1/4 phases complete / 24 items / 18 Done`，4 個階段，沒有空狀態。
- **驗證**：typecheck 0 / 0、`test:unit` 全套 696 檔通過（新增 29 項）、vite build 通過。
- **T0699 表格**：本單沒有發現錯誤。
- **後續（BAT 另開單）**：
  - v7 票證樹列表（擴充點 `BmadFlow`）
  - 經典流程的史詩狀態改讀 sprint-status `epic-N`，會改變經典流程畫面，待 BAT 塔台決定
  - 工作流程頁依狀態分欄

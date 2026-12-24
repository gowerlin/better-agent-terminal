---
schema_version: 1
schema_kind: cross-tower-reply
from: better-agent-terminal
to: BMad-Guide
in_reply_to: "BMad-Guide D1305 / _handover-2026-12-25-bat-panel-bmad-epic-workflow.md"
status: ACKNOWLEDGED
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

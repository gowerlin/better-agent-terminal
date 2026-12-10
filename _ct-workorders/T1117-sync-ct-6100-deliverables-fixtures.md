---
schema_version: 1
schema_kind: workorder
id: T1117
title: "同步 CT 6.10.0 正式版產出文件範例 fixture（shorthand 改版、新增 dotname）與 docs/agent-guide/deliverables.md 的 CT 版號、已定稿差異"
type: maintenance
status: PENDING
repo: better-agent-terminal
priority: P3
sizing: S
isolation: worktree
created_at: "2026-12-11T01:23:56+08:00"
depends_on: []
related:
  - "CT 塔台跨 session 通知（2026-12-11 01:2x，CT D1192）：CT 6.10.0 正式版已發布；請 BAT 同步 fixture；PLAN-075（DONE，D870）；D877"
  - "BAT 讀取端 T1113（`src/lib/ct-deliverables.ts`）；fixture 副本 `src/types/__tests__/fixtures/ct-deliverables-v6100/`（README 說明為 CT 原檔逐位元複製）"
affects_files:
  - src/types/__tests__/fixtures/ct-deliverables-v6100/
  - src/lib/__tests__/ct-deliverables.test.ts
  - docs/agent-guide/deliverables.md
  - src/lib/ct-deliverables.ts
  - _ct-workorders/T1117-sync-ct-6100-deliverables-fixtures.md
renew_count: 0
worker_question_timeout: 30
interaction:
  mode_hint: yolo
  interactive: false
  intervention_type: context-dependent
memory_overrides:
  - "🔴 CT 原檔來源（唯讀）：`D:/ForgejoGit/@Gower_Labs/BMad-Guide/BMad-Control-Tower/BMad-Control-Tower-v6.10.0/skills/control-tower/scripts/tests/fixtures/frontmatter/good/` 的 `workorder-deliverables*.md`。副本一律逐位元複製（複製後以 bytes 比對），不手改內容。不寫 CT repo。"
  - "🔴 讀取規則不改：BAT 已依 CT 定稿的讀法（超長 `summary` / `version` / `categories` 截斷、`path` 超長整筆略過、`..` / `~` 只擋路徑段、`series` 不符只丟該欄）。只有在新 fixture 證明 BAT 讀法與 CT 6.10.0 條文不符時才改 `src/lib/ct-deliverables.ts`，並在回報區寫明；不符且不確定時問塔台。"
  - "🔴 不改其他產品程式；`npm run test:unit` 中 `ct-deliverables` 相關測試、`npm run typecheck` = 0。不 push、不觸發 workflow。yolo：問題問塔台。"
---

# T1117 — 同步 CT 6.10.0 正式版產出文件範例

## 背景

CT 6.10.0 正式版已發布（CT D1192）。和 6.10.0-pre.1 相比，CT 的條文改成 BAT 實際的讀法，範例也有變：

- `workorder-deliverables-shorthand.md`：試算表那筆從純字串改成 `path` 加 `series: "wbs-inventory"`（研究報告仍是純字串），讓同一個 xlsx 不會分成兩張卡。兩份範例讀出的路徑仍然相同。
- 新的 good 範例 `workorder-deliverables-dotname.md`（`a..b.md` 這類檔名可以，`..` 只擋路徑段）。
- 條文：同一路徑在不同工單要用同一個 `series`；Worker 不自己加 `series`、分類或版次，每筆寫一句 `summary`。

BAT 副本 `src/types/__tests__/fixtures/ct-deliverables-v6100/` 目前 `workorder-deliverables.md`、`-empty-list.md` 與 CT 正式版相同，`-shorthand.md` 不同，沒有 `-dotname.md`。

## 任務

1. 從 CT 正式版逐位元複製 `workorder-deliverables-shorthand.md`、`workorder-deliverables-dotname.md` 到副本目錄；四個檔都以 bytes 比對與 CT 原檔相同。更新副本目錄 README 的來源版號（6.10.0 正式版）與檔案清單。
2. `src/lib/__tests__/ct-deliverables.test.ts`：shorthand 範例的斷言依新內容調整（仍與 mapping 範例讀出相同路徑；試算表那筆帶 `series: "wbs-inventory"`）；新增 dotname 範例的測試（讀得到、不算格式錯誤）。
3. `docs/agent-guide/deliverables.md`：契約摘要的權威改成 CT 6.10.0；〈與 CT 條文的差異〉中 CT 已改條文的項目（超長截斷那一點）改寫成「CT 6.10.0 已採 BAT 讀法」或移除；補「同一路徑跨工單用同一個 `series`」「`..` 只擋路徑段」兩點若文件沒寫。CLAUDE.md 對應節只在內容不符時改（只改一兩句）。
4. `npm run test:unit -- ct-deliverables`（或等效過濾）全過、`npm run typecheck` = 0；commit 到 `ct/T1117`。

## 驗收

- 副本四檔與 CT 正式版 bytes 相同（回報區附比對結果）。
- 測試與 typecheck 結果；若改了 `src/lib/ct-deliverables.ts`，寫明原因與差異。
- 不改其他產品程式。

---

## 回報區

（Worker 填寫）

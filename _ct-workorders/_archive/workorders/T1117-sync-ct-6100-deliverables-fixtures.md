---
schema_version: 1
schema_kind: workorder
id: T1117
title: "同步 CT 6.10.0 正式版產出文件範例 fixture（shorthand 改版、新增 dotname）與 docs/agent-guide/deliverables.md 的 CT 版號、已定稿差異"
type: maintenance
status: DONE
repo: better-agent-terminal
priority: P3
sizing: S
isolation: worktree
created_at: "2026-12-11T01:23:56+08:00"
started_at: "2026-12-11T01:24:52+08:00"
updated_at: "2026-12-11T01:28:20+08:00"
completed_at: "2026-12-11T01:28:20+08:00"
session_ids:
  - "b024c566-00f2-41c4-a2a2-decd223f54b1"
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

### 完成狀態

- **狀態**：DONE
- **session_id**：b024c566-00f2-41c4-a2a2-decd223f54b1
- **branch**：`ct/T1117`
- **base_sha**：`967a348acb251b3f9c276c64f29e410973d7140e`
- **validated_sha**：`63ac852d7a7081d07adad2a669382006f7148197`
- **head_sha**：`63ac852d7a7081d07adad2a669382006f7148197`

### 降落檢查

- PASS。C-0：`repo` = `better-agent-terminal`、`basename "$CT_HOME"` = `better-agent-terminal`；C-1：工單在 `$CT_HOME/_ct-workorders/` 下；C-3：`affects_files` 皆存在（informational）；C-2：工單無 `branch` 欄。
- `CT_HOME` = 主 checkout、`CT_WORKTREE_BRANCH` = `ct/T1117`；`BAT_WORKSPACE_ID` = `cc0afc4a-57e9-4f41-b2ed-a2d8bac9e36b`（只記錄）。`CT_MODE=yolo`、`CT_INTERACTIVE=0`。

### 結果摘要

1. **fixture**：從 CT 6.10.0 正式版逐位元複製 `workorder-deliverables-shorthand.md`（覆蓋舊版）、`workorder-deliverables-dotname.md`（新增）；README 改為 6.10.0 正式版來源、四檔清單與 SHA-256。四檔 `cmp` 與 CT 原檔相同：

   | 檔案 | cmp | SHA-256 |
   |---|---|---|
   | `workorder-deliverables.md` | identical | `aa2763c5…d85f39` |
   | `workorder-deliverables-shorthand.md` | identical | `f7e0c78b…540f14`（舊 `c83e40e8…`） |
   | `workorder-deliverables-empty-list.md` | identical | `f44dbc82…14737e` |
   | `workorder-deliverables-dotname.md` | identical | `ba4aa32e…67cb2` |

   （在 head_sha 上重跑 `cmp`，結果同上；完整雜湊見 fixture README。）
2. **測試** `src/lib/__tests__/ct-deliverables.test.ts`：shorthand 測試改為斷言 `[{ path: xlsx, series: 'wbs-inventory' }, { path: research }]`、路徑仍與 mapping 範例相同、無略過；新增「兩份範例的試算表經同一 `series` 收成一組」與「dotname 範例兩筆都讀得到、不計略過、`deliverableRelPath` 通過」；檔頭註解更新為四個範例。
3. **docs** `docs/agent-guide/deliverables.md`：契約摘要權威改 CT 6.10.0；`path` 列改為 CT 6.10.0 條文（`..` 只擋整段、`~` 只擋第一段開頭，`a..b.md` 可以）；`series` 列補「同一路徑在不同工單要一致」與 BAT 分組後果；補「誰寫」一行（Worker 不自己加 `series` / 分類 / 版次、每筆一句 `summary`）；〈與 CT 條文的差異〉改寫為「CT 6.10.0 已採 BAT 讀法，目前沒有未定差異」三點；驗證段與 P3 驗收步驟版號改 6.10.0。
4. **CLAUDE.md**：「產出文件讀取端」節內容與 CT 6.10.0 不衝突（`..` 寫法為摘要層級、未誤導），依工單「只在不符時改」→ 未改。
5. **`src/lib/ct-deliverables.ts`**：未改。核對 CT 6.10.0 `work-order-template.md` § `deliverables`：`..` 只擋路徑段（BAT `path.split('/').some(s => s === '..')`）、超長截斷 / `path` 超長整筆略過、`series` 不分大小寫只丟該欄，BAT 現行讀法全部一致。

### 驗證

- `npx vitest run deliverables`：3 個檔（`ct-deliverables.test.ts`、`deliverables-seen-store.test.ts`、`deliverables-t1113.test.tsx`）38 / 38 passed（在 head_sha 重跑）；`ct-deliverables.test.ts` 單檔 19 / 19。
- `npm run typecheck`：exit 0（0 個錯誤）。
- 依賴：worktree 原本沒有 `node_modules`，依專案慣例 `npm ci` 安裝（未 commit 任何安裝產物；`electron-winstaller` install script 被擋為專案已知預期）。

### 變更檔案

- `src/types/__tests__/fixtures/ct-deliverables-v6100/workorder-deliverables-shorthand.md`（CT 原檔複製）
- `src/types/__tests__/fixtures/ct-deliverables-v6100/workorder-deliverables-dotname.md`（新增，CT 原檔複製）
- `src/types/__tests__/fixtures/ct-deliverables-v6100/README.md`
- `src/lib/__tests__/ct-deliverables.test.ts`
- `docs/agent-guide/deliverables.md`

### Commit

- 產品：`63ac852d7a7081d07adad2a669382006f7148197`（`ct/T1117`，worktree 收尾時 `git status --porcelain` 為空）。
- 工單：本檔另以 `git -C "$CT_HOME" commit --only` commit。未 push、未觸發 workflow。

### 遭遇問題

- 無阻塞。docs 改寫時一次 python heredoc 取代因字串比對失敗而中止（中止前未寫檔），改用 Edit 與 scratchpad 腳本完成，內容以 `git diff` 確認。

### 互動紀錄

- 無（yolo，未向塔台提問）。

### 後續建議

- 無。

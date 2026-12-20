---
schema_version: 1
schema_kind: workorder
id: T1150
title: "PLAN-078 遮罩收尾：agy 分頁畫面預覽經遮罩；tower-cards 測試的寫死假 key 改執行期組字串"
type: implementation
status: DONE
repo: better-agent-terminal
priority: P3
sizing: S
isolation: worktree
created_at: "2026-12-20T14:20:14+08:00"
started_at: "2026-12-20T14:22:29+08:00"
updated_at: "2026-12-20T14:28:04+08:00"
completed_at: "2026-12-20T14:28:04+08:00"
depends_on: [T1149]
related:
  - "PLAN-078；T1147 回報〈後續建議〉1、2；D978；使用者 2026-12-20「後續候選，可開單」（D982）"
affects_files:
  - src/lib/terminal-screen-preview.ts
  - src/lib/__tests__/terminal-screen-preview*.test.ts
  - electron/__tests__/tower-cards.test.ts
  - docs/agent-guide/thumbnail-preview.md
  - docs/agent-guide/api-credit-mode.md
  - _ct-workorders/T1150-redaction-followups-agy-preview-test-keys.md
renew_count: 0
session_ids:
  - "075e818d-b932-465f-99f3-17d850feef8b"
worker_question_timeout: 30
interaction:
  mode_hint: yolo
  interactive: false
  intervention_type: context-dependent
memory_overrides:
  - "🔴 依賴 T1149：本單在 `ct-merge/T1147` ff 進 `main` 之後才派；base 必須含 T1147 的 `redactTerminalSecrets` 新規則與縮圖 `redactPreview`。"
  - "🔴 不改 CLAUDE.md（T1151 正在瘦身，避免衝突）；需要記錄的寫進 `docs/agent-guide/thumbnail-preview.md`、`api-credit-mode.md`。"
  - "🔴 agy 畫面預覽（T1013 / T1017）行為不變：仍唯讀取該分頁 xterm 可見畫面最後 8 個非空白列，不寫 PTY、不改擷取時機；只在產出的預覽文字上套 `redactTerminalSecrets`（或沿用 T1147 的 `redactPreview`，選一個唯一實作，不另寫一份規則）。沒有東西要遮時輸出逐字不變（既有測試期望值不改）。"
  - "🔴 `tower-cards.test.ts` 只改假 key 的寫法（執行期組字串），斷言的意義不變；改完整個 repo（`src electron scripts tests e2e docs CLAUDE.md`）`grep -E \"sk-ant-[A-Za-z0-9_-]{20,}\"` 為 0。"
  - "🔴 不讀、不用真實 API key（不得讀 `%LOCALAPPDATA%/bat-plan078/`）。公開 repo（D176）：回報區與 commit 不寫家目錄。不 push、不發版。"
  - "🔴 yolo：問題依 ct-exec § Questions For Tower 問塔台，不問使用者。"
---

# T1150 — 遮罩收尾（PLAN-078）

## 背景

T1147 讓一般分頁的縮圖預覽經遮罩，但 agy 分頁的預覽改讀 xterm 可見畫面（`src/lib/terminal-screen-preview.ts`，T1013），沒有經過遮罩；另外 `electron/__tests__/tower-cards.test.ts:111,114` 有兩行寫死的假 key 字串，讓整個 repo 的金鑰樣式 grep 不為 0（PLAN-078 原則 5）。

## 任務

1. agy 畫面預覽套用遮罩（唯一實作沿用 T1147 的規則），加測試：含 key 前綴...末碼與完整假 key 的畫面列被遮；沒有 key 時輸出不變。跨列換行的 key 若無法完整判斷，寫進已知限制。
2. `tower-cards.test.ts` 兩行假 key 改執行期組字串。
3. docs：`thumbnail-preview.md` 補一句 agy 畫面預覽也經遮罩；`api-credit-mode.md` 已知限制更新。
4. commit 到 `ct/T1150`。

## 驗證

- `npm run typecheck` = 0、`npm run typecheck:electron` = 0、`npx vite build` 成功；新測試＋`terminal-screen-preview` / `t1017-helper-agy-worker-preview` / `tower-cards` 既有測試全過。
- 整個 repo 金鑰樣式 grep = 0（見 memory_overrides）。
- 回報區寫 `base_sha` / `validated_sha` / `head_sha`；結束後沒有殘留程序。

---

## 回報區

### 完成狀態

- **狀態**：DONE
- **session_id**：075e818d-b932-465f-99f3-17d850feef8b
- **branch**：`ct/T1150`
- **base_sha**：`38fdb075c4a215752361edf67581c606bf971bc1`
- **validated_sha**：`239ed0d9575887b8a7e440e12956ed2aa49582e3`
- **head_sha**：`239ed0d9575887b8a7e440e12956ed2aa49582e3`（= validated_sha；驗證之後沒有產品 commit）

### 結果摘要

1. **agy 畫面預覽經遮罩**（`src/lib/terminal-screen-preview.ts`）：`screenPreview` 選出最後 `PREVIEW_LINES` 個非空白列的方式不變，最後一步改交給新的 `redactScreenRows`（不匯出）：把選出的列（未截斷）以 `\n` 接起來跑 `redactTerminalSecrets`，再逐列 `capPreviewLine`。
   - 規則只有 `redactTerminalSecrets` 一份（含 T1147 的縮寫 `sk-…...<末碼>` 規則），沒有另寫 regex。
   - 沒用 `redactPreview`：它刻意不遮最後一行（接續式預覽怕遮一半），畫面預覽每次 flush 都重讀整個畫面、不接上次的預覽，所以最後一列也要遮。
   - 截斷**之前**遮：key 跨過第 256 字時前段也會被遮（`outputPreview` 的已知限制在這裡不存在）；替換字串變長時再截一次。
   - 🔴 沒有東西要遮時回傳原本的 `rows.map(capPreviewLine).join('\n')`，與 T1013 逐字相同；既有 `terminal-screen-preview` / `t1017` 測試期望值沒改、全過。唯讀、擷取時機、`onWriteParsed` 重讀都沒動。
   - 已知限制（寫進兩份 docs 並以測試釘住）：被 xterm 換到下一列的 key 逐列比對；第一列有前綴＋足夠字元就遮，接續的列沒有前綴，除非本身符合某條規則，否則照原樣顯示 key 的後段。若要遮完整，需要讀 `isWrapped` 把換列接回來，再把遮罩結果對回各列，超出「只在產出的預覽文字上套」的範圍，沒有做。
2. **tower-cards 測試假 key**（`electron/__tests__/tower-cards.test.ts`）：新增常數 `FAKE_SK_KEY = ['sk', 'ant', 'api03', '<36 字>'].join('-')`，值與原本字面值相同；第 111、114 行改用它，斷言意義不變。
3. **docs**：`thumbnail-preview.md`（規則總述一句、agy 節的遮罩規則、已知限制、驗證清單）、`api-credit-mode.md`（套用表多一列、原「不套用」改成規則說明、已知限制、驗證）。CLAUDE.md 沒動。

### 修改的檔案

- `src/lib/terminal-screen-preview.ts`
- `src/lib/__tests__/terminal-screen-preview-redaction.test.ts`（新增，8 項，真 xterm＋最小假 buffer；假 key 都在執行期組字串）
- `electron/__tests__/tower-cards.test.ts`
- `docs/agent-guide/thumbnail-preview.md`
- `docs/agent-guide/api-credit-mode.md`

### 驗證

| 項目 | 結果 |
|---|---|
| `npm run typecheck` | 0 |
| `npm run typecheck:electron` | 0 |
| `npx vite build` | 成功 |
| 新測試＋`terminal-screen-preview` / `t1017-helper-agy-worker-preview` / `tower-cards` / `thumbnail-preview` / `thumbnail-preview-redaction` | 6 檔 87 項全過 |
| 完整 `npm run test:unit` | 665 檔通過、2 skipped；11,834 項通過、44 skipped |
| `grep -rnE "sk-ant-[A-Za-z0-9_-]{20,}" src electron scripts tests e2e docs CLAUDE.md` | **0** |
| worktree `git status --porcelain` | 空 |
| 殘留程序（命令列含 `T1150` 的 node / electron / esbuild） | 0 |
| 執行期實測 | 沒做（工單只要求單元層級；新測試用真 xterm 實例） |

- **相依套件**：worktree 原本沒有 `node_modules`，依 CLAUDE.md 跑 `npm ci --ignore-scripts` ＋ `node node_modules/electron/install.js`。
- **落點檢查**：PASS。C-0 `repo` = `better-agent-terminal`，`basename "$CT_HOME"` = `better-agent-terminal`；C-1 工單在 `$CT_HOME/_ct-workorders/` 下；C-3 `affects_files` 的檔案都存在（新測試檔的上層目錄存在）；C-2 工單沒有 branch 欄位，目前分支 `ct/T1150`。`CT_HOME` = 主 checkout，`CT_WORKTREE_BRANCH` = `ct/T1150`，`BAT_WORKSPACE_ID` = `cc0afc4a-57e9-4f41-b2ed-a2d8bac9e36b`（只記錄）。

### Commit

- 產品（`ct/T1150`）：`239ed0d9`
- 工單（主 checkout）：`7227d8eb`（開工）、本次結案 commit
- 沒有 push、沒有發版。

### 遭遇問題

- 無。

### 後續建議

1. 換列 key 的完整遮罩（讀 `isWrapped` 接回邏輯行後遮、再對回各列）若要做，可開小單；目前縮圖寬度窄、agy 畫面很少印出完整 key，列為已知限制即可。

### 互動紀錄

- [14:22] 開工；env：`CT_MODE` = yolo、`CT_INTERACTIVE` = 0、`CT_HOME` 已設、`BAT_REMOTE_TOKEN` 已設定。沒有向塔台提問。

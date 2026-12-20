---
schema_version: 1
schema_kind: workorder
id: T1163
title: "BUG-285：bat-batch 估計 token 低估（最壞情況不再是上限）修正；api-prep 指南補「用錯 shell 寫法」的排錯提示"
type: implementation
status: DONE
repo: better-agent-terminal
priority: P3
sizing: S
isolation: worktree
created_at: "2026-12-20T18:48:10+08:00"
started_at: "2026-12-20T18:49:35+08:00"
updated_at: "2026-12-20T18:57:28+08:00"
completed_at: "2026-12-20T18:57:28+08:00"
session_ids:
  - "bac83ea7-6727-4fb5-b677-2d1fc7bf33f4"
depends_on: []
related:
  - "BUG-285；PLAN-078 W6 T1162（`bat-batch`）；A-56 / A-57 真跑（D1026～D1028）"
affects_files:
  - scripts/_bat-batches.mjs
  - scripts/bat-batch.mjs
  - scripts/__tests__/**
  - tools/api-prep/lib/common.mjs
  - tools/api-prep/**
  - docs/api-prep-guide.md
  - docs/agent-guide/api-credit-mode.md
  - _ct-workorders/T1163-bat-batch-estimate-and-shell-hint.md
renew_count: 0
worker_question_timeout: 30
interaction:
  mode_hint: yolo
  interactive: false
  intervention_type: context-dependent
memory_overrides:
  - "🔴 估計只有一份：`estimateTokens` / `batchCost` 在 `scripts/_bat-batches.mjs`，`tools/api-prep` 經 `lib/common.mjs` 共用；只改這裡，不在 consumer 另寫一份。`tools/api-prep` 既有測試照舊全過（期望值隨新估計調整時，在回報區列出改了哪些）。"
  - "🔴 最壞情況必須是上限：修正後對本單〈實測資料〉那 10 份檔，估計輸入 ≥ 實際 61,981、最壞情況 ≥ 實際 USD 0.0076448；寧可高估，不得再低估。每筆送出內容（共同指示、檔名標頭、包裝文字等）都要算進去。"
  - "🔴 Worker 沒有真 key：不讀 `%LOCALAPPDATA%/bat-plan078/`、不以任何 key 呼叫 API；驗證只用既有實測資料、mock 與 `--dry-run`。公開 repo（D176）：回報區與 commit 不寫家目錄。不 push、不發版。"
  - "🔴 不改 BAT 主程式（`src/` / `electron/`）、不改 helper 清單與打包設定；CLAUDE.md 不改（99,984 字元，本單不需要）。"
  - "🔴 yolo：問題依 ct-exec § Questions For Tower 問塔台，不問使用者。"
---

# T1163 — bat-batch 估計修正＋指南排錯提示（BUG-285）

## 背景

PLAN-078 W6 的 `bat-batch`（T1162）已隨 `v0.8.4-pre.4` 發佈，使用者實際送出一批（A-57，D1028）時發現兩件事：

1. **估計低估（BUG-285）**：對 `_ct-workorders/_archive/workorders/T028?-*.md` 10 份檔，`--dry-run` 估計輸入 39,074 tokens（USD 0.00395、最壞 USD 0.00707）；實際輸入 61,981 / 輸出 18,183 tokens、USD 0.0076448。實際花費高於「最壞情況」，代表 `--max-budget-usd` 的檢查在這種內容上擋不住超支（目前預設上限 USD 1 遠高於實際，影響小，但規則要成立）。
2. **用錯 shell 寫法**：使用者在 Git Bash（UCRT64）的 API 額度分頁貼上 PowerShell 寫法 `node "$env:BAT_HELPER_DIR/bat-batch.mjs" …`，`$env:` 不展開，得到 `Error: Cannot find module '…\:BAT_HELPER_DIR\bat-batch.mjs'`（`MODULE_NOT_FOUND`）。`docs/api-prep-guide.md` 第 163 / 169 行本來就分別給了 bash 與 PowerShell 寫法（不是文件錯），但沒有教人怎麼分辨自己的 shell、看到這個錯誤怎麼辦。

## 實測資料（主 checkout，gitignore）

- `$CT_HOME/.bat-batches/20261220-184149/`：`meta.json`（總數）、`results.jsonl`（每筆結果；usage 的欄位位置請自行確認）、`summary.md`。worktree 內沒有這個資料夾，請用 `$CT_HOME` 讀。
- 輸入檔：`_ct-workorders/_archive/workorders/T0280-*.md`～`T0289-*.md`（worktree 內也有）；送出時未帶 `--prompt-file`（預設指示）、`--max-tokens` 預設 2048、`redactions` 1。

## 任務

1. **找出低估原因**：比對每筆實際 input tokens 與 `estimateTokens` 的結果，確認落差來自哪裡（字元比例、每筆另外送出的共同指示 / 包裝文字沒算、Markdown 符號密度等）。回報區列出每筆估計 vs 實際。
2. **修正估計**（`scripts/_bat-batches.mjs`）：讓估計對這組資料 ≥ 實際（仍是離線估算，不需要 tokenizer 依賴）；`--dry-run` 與預算檢查用的是同一份。必要時把說明（`--help`、dry-run 印出的文字）中「估計」的用語調成不誤導。
3. **測試**（`scripts/__tests__/`，vitest 收得到的位置）：以實測資料的代表性內容（或其統計）建測資料，斷言估計 ≥ 實際值；既有 `bat-batch` / `tools/api-prep` 測試照舊全過。
4. **文件**：
   - `docs/api-prep-guide.md`〈安裝版也能用：bat-batch〉片段步驟旁補一段短的排錯提示：怎麼分辨分頁是 Git Bash（提示列有 `UCRT64` / `MINGW64`、`$` 結尾）或 PowerShell（`PS C:\…>`）；看到 `Cannot find module …\:BAT_HELPER_DIR\…` 表示在 Git Bash 用了 PowerShell 寫法，改用 bash 那行。
   - 估計規則有改時，`docs/agent-guide/api-credit-mode.md`「Batches 批次執行器（W6 / T1162）」同步一句。
5. commit 到 `ct/T1163`。

## 驗證

- `npm run typecheck` = 0、`npm run typecheck:electron` = 0、`npx vite build` 成功、`npm run test:unit` 全過、`npm run verify:helpers` 通過（helper 內容有改）。
- 在 worktree 以 `--dry-run` 對同一組 10 份檔跑一次：回報估計輸入 token、估計花費、最壞情況，三者與實測對照（輸入估計 ≥ 61,981、最壞 ≥ USD 0.0076448）。
- 回報區寫 `base_sha` / `validated_sha` / `head_sha`。

## 不在本單

- 改用真 tokenizer 或呼叫 count_tokens API；BAT 畫面入口；`tools/api-prep` 的其他候選（`input_tokens` 只記非快取、`summarize` 檔名）。

---

## 回報區

### 完成狀態

- **狀態**：DONE（產品修正已在 worktree 驗證；BUG-285 的實機確認——下一次真跑的 dry-run 估計 ≥ 實際——留給塔台／使用者）
- **session_id**：bac83ea7-6727-4fb5-b677-2d1fc7bf33f4
- **branch**：`ct/T1163`
- **base_sha**：`e199e6e797eeba3bb191da734b5655c642be86df`
- **validated_sha**：`bd8add0f2fa34bdfc83a4b90b6c680da7b29b463`
- **head_sha**：`bd8add0f2fa34bdfc83a4b90b6c680da7b29b463`（= validated_sha；第一次在未 commit 的工作樹上跑過驗證，commit 後在這個 SHA 上全部重跑一次）

### 落地檢查

- **結果**：PASS
- C-0：`repo` = `better-agent-terminal`，`basename "$CT_HOME"` = `better-agent-terminal` → PASS
- C-1：工單在 `$CT_HOME/_ct-workorders/` 之下 → PASS
- C-3：`scripts/_bat-batches.mjs` 等皆存在 → PASS（C-0 已通過，僅供參考）
- C-2：工單沒有 `branch` 欄位 → 不適用；worktree 分支 `ct/T1163`
- `CT_HOME` 已設定、`CT_WORKTREE_BRANCH` = `ct/T1163`、`BAT_WORKSPACE_ID` = `cc0afc4a-57e9-4f41-b2ed-a2d8bac9e36b`、`CT_MODE` = `yolo`、`CT_INTERACTIVE` = `0`、`BAT_REMOTE_TOKEN` 已設定

### 任務 1：低估原因

以 worktree 的 `buildRequests` 重建同一組 10 份檔的請求，估計值重算為 39,074（與實測 `meta.json` 的 `estimated_input_tokens` 相同），可見共同指示、`<material label>` 標頭、system prompt 與每筆固定的 20 token 原本就都有算進去。**落差全部來自字元比例**：每筆的「實際 ÷ 估計」都落在 1.52～1.64，分布很平均；如果是漏算了某段固定的包裝文字，應該會是固定的加法差距，而不是這種比例差距。

用最小平方擬合（每筆送出內容的 ASCII／非 ASCII 字元數 → 實際 input tokens，不含截距）：**ASCII 約 2.12 字元 1 token（0.471 token/字元），非 ASCII（幾乎都是中文）約 1.49 token/字元**。舊規則是 ASCII 3.5 字元、非 ASCII 1 token，兩類都算少了。

每筆估計與實際（舊＝修正前，新＝修正後，實際＝`results.jsonl` 的 `input_tokens`）：

| 檔案 | 舊估計 | 新估計 | 實際 | 實際／舊 | 新／實際 |
|---|---:|---:|---:|---:|---:|
| T0280 | 3,698 | 7,234 | 6,057 | 1.638 | 1.194 |
| T0281 | 3,726 | 7,321 | 5,826 | 1.564 | 1.257 |
| T0282 | 3,490 | 6,828 | 5,562 | 1.594 | 1.228 |
| T0283 | 3,614 | 7,072 | 5,733 | 1.586 | 1.234 |
| T0284 | 3,753 | 7,348 | 5,974 | 1.592 | 1.230 |
| T0285 | 4,356 | 8,525 | 7,133 | 1.638 | 1.195 |
| T0286 | 4,022 | 7,868 | 6,279 | 1.561 | 1.253 |
| T0287 | 5,589 | 10,951 | 9,043 | 1.618 | 1.211 |
| T0288 | 3,573 | 6,994 | 5,423 | 1.518 | 1.290 |
| T0289 | 3,253 | 6,358 | 4,951 | 1.522 | 1.284 |
| **合計** | **39,074** | **76,499** | **61,981** | 1.586 | 1.234 |

### 任務 2：修正（`scripts/_bat-batches.mjs`）

- `estimateTokens` 改為「ASCII 每 1.8 字元算 1 token、其他字元每字算 2 token」，常數另外匯出成 `ASCII_CHARS_PER_TOKEN` / `NON_ASCII_TOKENS_PER_CHAR`。仍是離線估算，沒有加入 tokenizer 依賴。兩個值都比擬合結果高（ASCII 約高 18%，非 ASCII 約高 34%），在這組資料上每筆偏高 19～29%。比較過的候選：ASCII ÷2、非 ASCII ×1.5 時，最低的一筆只高 1.6%，餘裕太薄；ASCII ÷2、×2 時最低的一筆高 11%，但 ASCII 那部分只比擬合值高 6%，純英文內容的餘裕不足；所以採 ÷1.8、×2。
- 唯一實作不變：`tools/api-prep/lib/common.mjs` 本來就只是轉出這個函式，沒有改動，api-prep 會自動套用新規則。`--dry-run`、`--max-input-tokens` 與 `--max-budget-usd` 的檢查都用同一個 `buildRequests` 的 `tokens`。
- 用語：`--help` 的 `--max-budget-usd` 改成「最壞情況（每筆都寫滿 --max-tokens、輸入用偏高的估計）」，`--dry-run` 多一行說明 token 是離線估計、刻意偏高；dry-run 的「估計輸入」那行加上「離線估計、刻意偏高」。`tools/api-prep` 的 dry-run 文字沒改（`run.test.mjs` 的正規表示式仍然相符）。

### 任務 3：測試

- 新增 `scripts/__tests__/bat-batch-estimate.test.mjs`（vitest 收得到的位置，5 個測試）。測資是那次實測每份檔 `<material>` 內文的字元統計（英數、標點、空白、換行、中文、其他非 ASCII 的字數）、檔名，以及 API 回報的 input／output tokens；不複製原文，因為 `estimateTokens` 只看字元類別，字數相同的文字會得到相同的估計。測試內容：
  1. 測試文字的字數與統計值相符；
  2. 經過真正的 `buildRequests` 後，每筆估計 ≥ 該筆實際值，合計 ≥ 61,981；
  3. 最壞情況（`batchCost`，`--max-tokens` 2048）≥ USD 0.0076448，並以每筆分別計價重算出實際花費 0.0076448；
  4. 共同指示、標頭與 system prompt 都有算進去；
  5. 估計值高於擬合出的比例。
- 改了期望值的既有測試：`tools/api-prep/__tests__/common.test.mjs` 的「estimates」：`'a'×35` 從 10 改成 20（另加 `'a'×36` = 20），`'中文字'` 從 3 改成 6。其他既有測試都沒有改。

### 任務 4：文件

- `docs/api-prep-guide.md`〈安裝版也能用：bat-batch〉：
  - 在片段步驟 2 的 PowerShell 寫法下面加一段排錯提示：怎麼看提示列分辨 Git Bash（`UCRT64`／`MINGW64`、`$` 結尾）和 PowerShell（`PS C:\…>`）；看到 `Cannot find module '…\:BAT_HELPER_DIR\bat-batch.mjs'`（`MODULE_NOT_FOUND`）表示在 Git Bash 用了 PowerShell 寫法，改用 bash 那行；反過來在 PowerShell 用 bash 那行也會出錯（已在本機 pwsh 確認 `${BAT_HELPER_NODE:-node}` 會得到空值而失敗）。
  - 「花費上限」補一句估計刻意偏高。
  - 「大約花費」改用實測數字（實際 61,981／18,183 token、約 USD 0.0076；dry-run 約 76,000、最壞情況約 USD 0.009）。
  - 〈共用選項〉下方 token 估計的說明改成新比例。
- `docs/agent-guide/api-credit-mode.md`：
  - 「Batches 批次執行器（W6 / T1162）」的必守規則加一條：估計只能偏高，寫明規則、BUG-285 的數字，以及改規則時必跑的測試。
  - 前面 api-prep 段落「token 是離線粗估」那一句同步改成新比例。

### 驗證（在 `bd8add0f` 上執行）

| 檢查 | 結果 |
|---|---|
| `npm run typecheck` | 0 |
| `npm run typecheck:electron` | 0 |
| `npx vite build` | 成功（exit 0） |
| `npm run test:unit` | exit 0：684 個測試檔通過、2 個略過；12,073 個測試通過、44 個略過 |
| `npm run verify:helpers` | 通過（`OK — the installer ships 9 runtime helper(s) …`） |
| 只跑本單相關的測試（`bat-batch-estimate`、`bat-batch`、`tools/api-prep/__tests__`） | 7 個檔、90 個測試全部通過 |

worktree 原本沒有 `node_modules`，依專案慣例先執行了 `npm ci`（exit 0）。

**dry-run 對照**（worktree 內，`env -u ANTHROPIC_API_KEY node scripts/bat-batch.mjs --files "_ct-workorders/_archive/workorders/T028?-*.md" --dry-run`，exit 0）：

| 項目 | 修正前 | 修正後 | 實測 | 判定 |
|---|---:|---:|---:|---|
| 估計輸入 token | 39,074 | **76,499** | 61,981 | ≥ 實際 ✅ |
| 估計花費（每筆假設輸出 800） | USD 0.00395 | USD 0.0058 | USD 0.0076448 | 一般估計，不是上限（見後續建議） |
| 最壞情況（每筆 2048） | USD 0.00707 | **USD 0.0089** | USD 0.0076448 | ≥ 實際 ✅ |

### 修改的檔案（commit `bd8add0f`，`ct/T1163`）

- `scripts/_bat-batches.mjs`：`estimateTokens` 改成新規則，並新增兩個常數
- `scripts/bat-batch.mjs`：`--help` 與 dry-run 的用語
- `scripts/__tests__/bat-batch-estimate.test.mjs`：新增
- `tools/api-prep/__tests__/common.test.mjs`：期望值
- `docs/api-prep-guide.md`、`docs/agent-guide/api-credit-mode.md`

沒有改 `src/`、`electron/`、helper 清單、打包設定，也沒有改 CLAUDE.md。沒有讀 key、沒有呼叫 API、沒有 push。

### 遭遇問題

- 無阻塞問題。
- 第一次驗證跑在未 commit 的工作樹上，當時的 HEAD 是 base。為了讓 `validated_sha` 與 `head_sha` 相同，commit 後在 `bd8add0f` 上把全部驗證重跑了一次，結果相同。

### 後續建議（不在本單範圍）

- dry-run 的「估計花費」假設每筆輸出 800 token（`ASSUMED_OUTPUT_PER_ITEM`），但這次實測的平均輸出是 1,818 token（10 筆中有 4 筆寫滿 2048），所以一般估計（USD 0.0058）仍然低於實際。它在畫面上標明是「估計值」，預算檢查用的是最壞情況，所以不影響上限；不過若要讓一般估計比較準，可以考慮把預設摘要的假設輸出調到約 1,500～2,000，或直接改用 `--max-tokens`。由塔台決定要不要開單。
- 新的比例只是用一次 Haiku 5.5 處理中英混合 Markdown 的結果擬合出來的。如果之後真跑的內容大多是純英文、程式碼、hash 或 base64 這類 ASCII 很密的材料，建議各跑一次 dry-run 和實測來對照，確認 1.8 這個比例還有餘裕。

### 互動紀錄

- [18:49] 開工：Landing PASS，工單 `TODO` → `IN_PROGRESS`（工單初始狀態為 `TODO` 而非 `PENDING`，照常接手）
- 重算出舊估計 39,074，與實測相同，確認不是漏算包裝文字，而是字元比例；選定 ASCII ÷1.8、非 ASCII ×2
- [18:52] 目標測試（vitest 回報的開始時間 18:52:50）90 個通過；之後 dry-run 76,499／USD 0.0089
- [18:56] commit `bd8add0f` 後在該 SHA 上重跑所有驗證，全部通過；三個節點的塔台補充檢查都沒有新段落

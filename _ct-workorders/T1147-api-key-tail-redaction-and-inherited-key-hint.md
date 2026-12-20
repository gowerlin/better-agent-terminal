---
schema_version: 1
schema_kind: workorder
id: T1147
title: "PLAN-078 W0：輸出遮罩補上 claude 詢問畫面的「金鑰前綴...＋末 20 碼」樣式；偵測到繼承來的 ANTHROPIC_API_KEY / ANTHROPIC_AUTH_TOKEN 時提示一次"
type: implementation
status: DONE
repo: better-agent-terminal
priority: P2
sizing: S
isolation: worktree
created_at: "2026-12-20T13:59:13+08:00"
started_at: "2026-12-20T14:01:05+08:00"
updated_at: "2026-12-20T14:13:33+08:00"
completed_at: "2026-12-20T14:13:33+08:00"
depends_on: []
related:
  - "PLAN-078；T1146 回報區〈二、現況〉遮罩缺口、〈A〉相關修正、〈F〉原則 1 / 2、〈建議的實作工單拆法〉W0；U-237：A（D973）"
affects_files:
  - src/lib/terminal-output-redaction.ts
  - src/lib/__tests__/terminal-output-redaction*.test.ts
  - src/lib/thumbnail-preview.ts
  - src/lib/__tests__/thumbnail-preview*.test.ts
  - electron/main.ts
  - electron/inherited-api-key-hint.ts
  - electron/__tests__/inherited-api-key-hint*.test.ts
  - src/App.tsx
  - src/locales/**
  - docs/agent-guide/api-credit-mode.md
  - docs/agent-guide/README.md
  - docs/agent-guide/thumbnail-preview.md
  - electron/preload.ts
  - src/types/electron.d.ts
  - CLAUDE.md
  - _ct-workorders/T1147-api-key-tail-redaction-and-inherited-key-hint.md
renew_count: 0
session_ids:
  - "ab04125b-4f88-4f97-9c9d-dfd617e11de5"
worker_question_timeout: 30
interaction:
  mode_hint: yolo
  interactive: false
  intervention_type: context-dependent
memory_overrides:
  - "🔴 不讀、不用真實 API key：不得讀 `%LOCALAPPDATA%/bat-plan078/` 底下任何檔，不得以真實 key 發任何請求。測試用的假 key 在執行時組字串（例如 `['sk', 'ant', 'api03', 'x'.repeat(80)].join('-')` 之類），原始碼與測試檔不得寫出完整的金鑰樣式（PLAN-078 原則 5）。"
  - "🔴 行為不變：不帶 key 的輸出遮罩結果逐字不變（既有測試不改期望值）；不自動去掉繼承來的 `ANTHROPIC_API_KEY` / `ANTHROPIC_AUTH_TOKEN`（只提示，現有使用者的行為不能變）；`buildPtyEnv` / `sdkSpawnEnv` 不改。"
  - "🔴 縮圖預覽（T0667 / T0714 不變式）：`PREVIEW_INPUT_TAIL_CHARS` / `PREVIEW_LINES` / `PREVIEW_LINE_MAX_CHARS` 與 150 ms flush 不改，處理對輸入長度維持線性。若要在預覽套用遮罩，只能套在已截短的結果上；做不到線性或會改變既有預覽測試結果，就不做，回報區寫明原因。"
  - "🔴 提示只記名稱：日誌與畫面只出現變數名稱（`ANTHROPIC_API_KEY` / `ANTHROPIC_AUTH_TOKEN`），不出現值、長度、前後碼。每次啟動最多提示一次，只在本機主視窗。"
  - "🔴 公開 repo（D176）：回報區與 commit 不寫家目錄（寫 `<使用者資料夾>`）、其他專案真名。不 push、不發版。"
  - "🔴 yolo：問題依 ct-exec § Questions For Tower 問塔台，不問使用者。"
---

# T1147 — 遮罩補強＋繼承 key 提示（PLAN-078 W0）

## 背景

T1146 實測：互動式 claude 遇到 env 裡的 API key 時，詢問畫面顯示「金鑰前綴...＋最後 20 碼」，核准 / 拒用都把最後 20 碼寫進 `.claude.json`。現行 `redactTerminalSecrets`（`src/lib/terminal-output-redaction.ts:72`）的 `sk` 樣式要求前綴後接 20 個以上連續字元，中間有 `...` 時遮不到；縮圖預覽（`thumbnail-preview.ts`）不經遮罩。另外 `PtyManager.buildPtyEnv` 會原樣繼承 `ANTHROPIC_API_KEY` / `ANTHROPIC_AUTH_TOKEN`：使用者若把 key 設成系統 / 使用者環境變數，所有分頁、塔台、Worker、面板都會改用 key（既有風險，PLAN-078 原則 1 管不到）。

## 任務

1. **遮罩樣式**：`redactTerminalSecrets` 加一個樣式，遮住 Anthropic 金鑰前綴後接 `...`（或 `…`）再接末碼的寫法；末碼長度依 claude 實際顯示（T1146：20 碼）但不要寫死成只有 20，合理範圍即可。用 claude 詢問畫面的真實版面組測試字串（前綴、`...`、末碼都在執行時組）。既有樣式與測試期望值不變。
2. **縮圖預覽**：評估在 `outputPreview` / `textPreview` 的輸出（已截短的結果）套用 `redactTerminalSecrets`；符合 memory_overrides 的不變式才做，並加測試。
3. **繼承 key 提示**：新模組 `electron/inherited-api-key-hint.ts`（純函式判斷＋不 import electron 的部分可單元測試）：主行程啟動時檢查 `process.env` 是否有非空的 `ANTHROPIC_API_KEY` / `ANTHROPIC_AUTH_TOKEN`，有就記一行 `[api-key-hint] inherited: <名稱清單>`，並讓本機主視窗顯示一次說明（沿用既有 toast / 通知機制，`App.tsx` 接線；文字：環境變數裡有 API key，BAT 開的 claude 分頁與面板會改用 key 計費，互動式 claude 會詢問；如不需要請移除該環境變數）。不在 import 期讀 userData（CLAUDE.md「單一 userData 目錄」規則）。
4. **docs**：新增 `docs/agent-guide/api-credit-mode.md`（PLAN-078 的總文件，本單先寫「遮罩」「繼承 key 提示」兩節，並列出 PLAN-078 必守原則 1～5 含 T1146 的修正），CLAUDE.md 加一個新小節（3～6 行：用途、必守規則、唯一實作位置、連到 docs）。
5. commit 到 `ct/T1147`。

## 驗證

- `npm run typecheck` = 0、`npm run typecheck:electron` = 0、`npx vite build` 成功。
- 新測試＋`terminal-output-redaction` / `thumbnail-preview` / BAT MCP `read-output` 相關既有測試全過（既有期望值不改）。
- 原始碼與測試檔 `grep -E "sk-ant-[A-Za-z0-9_-]{20,}"` 為 0。
- 回報區寫 `base_sha` / `validated_sha` / `head_sha`；結束後沒有殘留程序。

---

## 回報區

### 待塔台決策

#### Q-1：繼承 key 提示的 App.tsx 接線需要改 `electron/preload.ts` 與 `src/types/electron.d.ts`（不在 affects_files），可以擴大範圍嗎？

- **提問時間**：2026-12-20T14:07:30+08:00
- **問題**：任務 3 要 App.tsx 在本機主視窗呼叫主行程的 `api-key-hint:claim` 再顯示 toast。renderer 只能透過 preload 暴露的 `window.electronAPI` 呼叫 IPC，現在沒有通用的 invoke 可用，所以一定要在 `electron/preload.ts` 加一個 `apiKeyHint.claim()`、在 `src/types/electron.d.ts` 補型別（各 3～5 行，比照 `fontCheck`）。另外建議順手在 `docs/agent-guide/README.md` 索引加一行 `api-credit-mode.md`、在 `docs/agent-guide/thumbnail-preview.md` 加一句「T1147 起預覽經遮罩」（CLAUDE.md 規定改功能時 docs 一起更新）。
- **選項**：
  - A：加入 `electron/preload.ts`、`src/types/electron.d.ts`、`docs/agent-guide/README.md`、`docs/agent-guide/thumbnail-preview.md`（四個都改）
  - B：只加 `electron/preload.ts`、`src/types/electron.d.ts`（兩個 docs 留給塔台另開單）
  - C：不改 preload；提示只做到主行程日誌，App.tsx 不接線，回報 PARTIAL
  - 其他
- **Worker 建議**：A。preload / 型別是任務 3 的必要部分，沒有它 App.tsx 無法接線；兩個 docs 只各加一行，不加就違反 CLAUDE.md「docs 索引與功能說明一起更新」。
- **影響範圍**：只新增，不改既有 API；IPC 是本機 `ipcMain.handle`，非 helper channel。
- **阻塞**：是（任務 3 的 App.tsx 接線；任務 1、2、4 與主行程部分已完成並 commit `c6125b9a`）。
- **通道**：BAT（`q-f4110b54-…`），14:08 答覆 A（見〈互動紀錄〉）。

### 完成狀態

- **狀態**：DONE
- **session_id**：ab04125b-4f88-4f97-9c9d-dfd617e11de5
- **branch**：`ct/T1147`
- **base_sha**：`d13235f8b5d9326274670f8e564d236090bbc3a2`
- **validated_sha**：`d15464e6c3617fa06e1b509d05c50400fe69cc1f`
- **head_sha**：`d15464e6c3617fa06e1b509d05c50400fe69cc1f`（= validated_sha；關卡先在未 commit 的工作樹跑過一次，commit 後在這個 HEAD 上全部重跑）

### 結論摘要

1. **遮罩樣式**：`redactTerminalSecrets` 多一條 `sk` 規則：`sk-` 前綴、`...` 或 `…`、末碼 4 碼以上（不寫死 20），以及被文字結尾截斷的寫法 → `[REDACTED:sk]`，排在原本的 `sk` 規則之前。沒有這種寫法的輸出結果逐字不變（既有測試期望值未改）。附帶一點：前面剛好是 `ANTHROPIC_API_KEY:` 的那一行，以前會被 `secret-env` 規則遮成 `[REDACTED:secret-env]`，現在先由新規則遮成 `[REDACTED:sk]`（一樣遮住，只是種類名稱不同）。所以 T1146 說的缺口，實際上出現在沒有變數名稱標籤、或標籤被顏色碼隔開的版面。
2. **縮圖預覽**：做了。`outputPreview` / `textPreview` 最後多一步 `redactPreview`，只遮已截短的預覽（≤ 2,055 字），T0667 的上限與 150 ms flush 都不改，一次 flush 仍是線性；替換字串比原值長時，遮完再用同樣的上限截一次；沒有東西要遮時原樣回傳。**設計重點**：`TerminalThumbnail` 會把上一次的預覽接上新輸出再算一次，所以**未結束的最後一行不遮**，等它完整了（後面出現 `\n`）才遮。否則像 `GH_TOKEN=ab` 這種被 flush 切在中間的值，會先被遮掉前半，剩下的半段接在替換字串後面就漏出來了（測試已涵蓋）。
3. **繼承 key 提示**：新增 `electron/inherited-api-key-hint.ts`（不 import electron）。在 `app.whenReady` 裡、Linux 字型檢查之後讀 `process.env`；有非空白的 `ANTHROPIC_API_KEY` / `ANTHROPIC_AUTH_TOKEN` 時記一行 `[api-key-hint] inherited: <名稱>`。IPC `api-key-hint:claim`（本機 `ipcMain.handle`，非 helper channel、不 proxied）只把名稱給第一個 `senderIsLocalWindow` 的視窗。App.tsx 只在本機主視窗（與 LinuxFontHint 相同條件）問一次，以 `CtToast` warning 顯示 30 秒（三個語系）。日誌、IPC、畫面都只有名稱。`buildPtyEnv` / `sdkSpawnEnv` 沒改。
4. **docs**：新增 `docs/agent-guide/api-credit-mode.md`（背景、PLAN-078 必守原則 1～5 含 T1146 修正、輸出遮罩、繼承 key 提示、已知限制、驗證）；CLAUDE.md 加一個小節；docs 索引與 `thumbnail-preview.md` 各補一行（Q-1 答 A）。

### 修改的檔案

| 檔案 | 內容 |
|---|---|
| `src/lib/terminal-output-redaction.ts` | 縮寫 key 規則＋註解 |
| `src/lib/__tests__/terminal-output-redaction-key-tail.test.ts` | 新增 7 個測試 |
| `src/lib/thumbnail-preview.ts` | `redactPreview`（最後一行完整才遮、重新截上限） |
| `src/lib/__tests__/thumbnail-preview-redaction.test.ts` | 新增 7 個測試 |
| `electron/inherited-api-key-hint.ts` | 新模組 |
| `electron/__tests__/inherited-api-key-hint.test.ts` | 新增 9 個測試（含 source guard） |
| `electron/main.ts` | whenReady 裡註冊（4 行＋import） |
| `electron/preload.ts`、`src/types/electron.d.ts` | `apiKeyHint.claim()`，獨立一段、只新增（Q-1 A；方便與 T1148 合併） |
| `src/App.tsx` | 本機主視窗問一次、顯示 toast |
| `src/locales/{en,zh-TW,zh-CN}.json` | `app.inheritedApiKeyHint` |
| `docs/agent-guide/api-credit-mode.md` | 新增 |
| `docs/agent-guide/README.md`、`docs/agent-guide/thumbnail-preview.md` | 索引一行、遮罩一句 |
| `CLAUDE.md` | 新小節「API 額度模式：遮罩與繼承 key 提示（PLAN-078 W0 / T1147）」 |

### 驗證

| 關卡 | 結果 |
|---|---|
| `npm run typecheck` | 0（在 `d15464e6` 上） |
| `npm run typecheck:electron` | 0（在 `d15464e6` 上） |
| `npx vite build` | 成功（在 `d15464e6` 上） |
| `npm run test:unit` | 662 檔通過、2 檔 skip；11,794 個測試通過、44 個 skip（在 `d15464e6` 上）。內含新增的 23 個測試，以及既有的 `terminal-output-redaction.test.ts`、`thumbnail-preview.test.ts`、`terminal-screen-preview.test.ts`、`t1017-helper-agy-worker-preview.test.ts` 與 read-output / BAT MCP 相關測試，既有測試的期望值都沒改 |
| `grep -E "sk-ant-[A-Za-z0-9_-]{20,}"` | 本單新增或修改的檔案：**0**。整個 repo（`src electron scripts tests e2e docs CLAUDE.md`）有 2 行命中，都在既有的 `electron/__tests__/tower-cards.test.ts:111,114`（T0909，2026-11-25，不在本單範圍）：寫死的假 key 字串。見〈後續建議〉 |
| 殘留程序 | 0（含 `T1147` 路徑的 node / electron / esbuild 程序） |
| 執行期實測 | 沒做（沒有在真的 BAT 視窗裡設 env 開機看 toast）。依工單只驗證到單元層級；主行程接線位置與 IPC 有 source guard 和 handler 測試 |

- **相依套件**：worktree 原本沒有 `node_modules`，依 CLAUDE.md 跑了 `npm ci --ignore-scripts` ＋ `node node_modules/electron/install.js`。
- **落點檢查**：PASS。C-0 `repo` = `better-agent-terminal`，`basename "$CT_HOME"` = `better-agent-terminal`。C-1：工單在 `$CT_HOME/_ct-workorders/` 下。C-3：`src/lib/terminal-output-redaction.ts` 等都存在。C-2：工單沒有 branch 欄位，目前分支 `ct/T1147`。`CT_HOME` = 主 checkout，`CT_WORKTREE_BRANCH` = `ct/T1147`，`BAT_WORKSPACE_ID` = `cc0afc4a-57e9-4f41-b2ed-a2d8bac9e36b`（只記錄）。

### Commit

- 產品（`ct/T1147`）：`c6125b9a`（遮罩、縮圖、主行程模組、語系、docs）、`d15464e6`（preload / 型別 / App.tsx、docs 索引）
- 工單（主 checkout）：`90b70edc`（開工）、`2c601f0c`（Q-1）、本次結案 commit
- 沒有 push、沒有發版。

### 遭遇問題

- `electron/preload.ts`、`src/types/electron.d.ts` 原本不在 affects_files；renderer 沒有通用 invoke 可用，所以以 Q-1 問塔台，塔台答 A（四個檔都加，preload／型別要放成獨立一段）。
- CLAUDE.md 加了新小節後約 125k 字元，超過 T0595 的目標 100k（上限 150k，不會警告）。本小節只有 6 行，但整檔已經超過目標，建議塔台另外安排瘦身。
- 驗證關卡「原始碼與測試檔 grep = 0」：本單的檔案是 0；既有的 `tower-cards.test.ts` 有 2 行命中（不在範圍內，沒有改）。

### 已知限制（詳見 docs）

- 縮圖預覽的最後一行在完整之前不遮（例如 `printf "$KEY"` 沒有換行，提示列又接在同一行）。
- 縮圖每行只留前 256 字：key 剛好跨過第 256 字時，留下的前段如果不足 20 字就不會被認成 key。
- 單獨的 20 碼末碼（例如 `cat .claude.json` 的輸出），因為沒有前綴與 `...`，不在規則內。
- agy 分頁的畫面預覽（`terminal-screen-preview.ts`）本單未改。

### 後續建議

1. `electron/__tests__/tower-cards.test.ts:111,114` 的假 key 改成執行時組字串，讓整個 repo 的 grep 也是 0（PLAN-078 原則 5）。小單，或併進下一張 PLAN-078 工單。
2. agy 分頁的畫面預覽也要不要經遮罩，留給塔台決定。
3. 合併：T1148 也會改 `preload.ts` / `electron.d.ts`。本單新增的都是獨立段落（preload 在 `fontCheck` 之後、型別在 `fontCheck?` 之後），依塔台說的順序 T1147 → T1148 合併。

### 互動紀錄

- [14:01] 開工；env：`CT_MODE` = yolo、`CT_INTERACTIVE` = 0、`CT_HOME` 已設、`BAT_REMOTE_TOKEN` 已設定。
- [14:07] Q-1：preload / 型別不在 affects_files → 經 BAT `--ask --submit` 問塔台（`q-f4110b54-…`）。
- [14:08] Q-1: 是否擴大範圍改 preload.ts / electron.d.ts / docs 索引 / thumbnail-preview.md → A（塔台）: 同意四個都改；塔台同步更新 affects_files；新增內容放成獨立一段（合併順序 T1147 → T1148）；IPC 維持本機 `ipcMain.handle` → Action: 照做，獨立段落放在 `fontCheck` 之後。

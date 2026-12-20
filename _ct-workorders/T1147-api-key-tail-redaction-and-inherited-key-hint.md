---
schema_version: 1
schema_kind: workorder
id: T1147
title: "PLAN-078 W0：輸出遮罩補上 claude 詢問畫面的「金鑰前綴...＋末 20 碼」樣式；偵測到繼承來的 ANTHROPIC_API_KEY / ANTHROPIC_AUTH_TOKEN 時提示一次"
type: implementation
status: IN_PROGRESS
repo: better-agent-terminal
priority: P2
sizing: S
isolation: worktree
created_at: "2026-12-20T13:59:13+08:00"
started_at: "2026-12-20T14:01:05+08:00"
updated_at: "2026-12-20T14:07:30+08:00"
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
  - CLAUDE.md
  - _ct-workorders/T1147-api-key-tail-redaction-and-inherited-key-hint.md
renew_count: 0
worker_question_timeout: 30
tower_question: open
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

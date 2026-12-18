---
schema_version: 1
schema_kind: workorder
id: T1139
title: "PLAN-077 W1＋W2：`fs:readFile` 加呼叫者上限參數、CT 檔放寬到 4 MiB；`bat_whoami` 回報 `ctReadLimitBytes`（只給已宣告塔台）"
type: implementation
status: DONE
repo: better-agent-terminal
priority: P2
sizing: M
isolation: worktree
created_at: "2026-12-18T10:07:19+08:00"
started_at: "2026-12-18T10:07:45+08:00"
updated_at: "2026-12-18T10:18:16+08:00"
completed_at: "2026-12-18T10:18:16+08:00"
depends_on: []
related:
  - "PLAN-077；T1137 回報區〈調查結論〉1～3、5、〈建議方向〉、〈建議下一步〉W1 / W2；U-225：A、U-226：A（D943 / D944）"
  - "T0708 / BUG-172（CT 檔讀不到時顯示錯誤）"
affects_files:
  - electron/handlers/fs.ts
  - electron/preload.ts
  - src/types/electron.d.ts
  - src/components/ControlTowerPanel.tsx
  - src/components/inbox/InboxDataSource.tsx
  - src/locales/**
  - electron/terminal-query-handlers.ts
  - scripts/bat-mcp.mjs
  - electron/__tests__/**
  - src/components/__tests__/**
  - scripts/__tests__/**
  - docs/agent-guide/ct-tower-overview.md
  - docs/agent-guide/helper-query-channels.md
  - docs/agent-guide/bat-mcp-shim.md
  - CLAUDE.md
  - _ct-workorders/T1139-ct-file-read-limit-param.md
renew_count: 0
session_ids:
  - "15bbb0ae-0a32-4359-a8cc-0918fa8b8b3a"
worker_question_timeout: 30
interaction:
  mode_hint: yolo
  interactive: false
  intervention_type: context-dependent
memory_overrides:
  - "🔴 不帶參數的 `fs:readFile` 逐字不變：上限 512 KiB、回傳形狀與錯誤字串 `File too large`＋`size` 不變。檔案頁籤、PathLinker、Git、Markdown 預覽、plan 檔等非 CT 讀取一律不帶參數。"
  - "🔴 上限只能由呼叫者在**主機端被夾住**：參數 `{ maxBytes }` 夾在 512 KiB～8 MiB；非數字 / 負數 / 超出範圍一律夾值，不丟例外。CT 讀取（`readCtFile`、`InboxDataSource.readOptional`、總覽的 `_tower-state.md` / `_tower-config.yaml` 讀取）帶 4 MiB（4,194,304）。`MAX_CT_CONFIG_FILE_BYTES` 不改。"
  - "🔴 相容：`fs:readFile` 是 proxied channel，舊 bat-server 會忽略第二個參數、照舊 512 KiB——renderer 必須照常顯示「無法讀取」。錯誤多回 `limit`（實際套用的上限），renderer 的「上限 N KB」改用 `limit`，沒有 `limit`（舊 server）時顯示 512 KB。"
  - "🔴 `ctReadLimitBytes`（欄位名定案，CT 依此寫規則，不得改名）：`terminal:whoami`（`bat_whoami`）只對**已宣告的塔台**回傳，值 = 回答這個分頁的主機（本機主行程或 bat-server）對 CT 檔的上限位元組數（4194304）；其他分頁不帶這個鍵。舊欄位逐字不變。BAT MCP 維持全唯讀。"
  - "🔴 公開 repo（D176）：回報區與 commit 不寫家目錄（寫 `<使用者資料夾>`）、其他專案真名。不 push、不發版。"
  - "🔴 yolo：問題依 ct-exec § Questions For Tower 問塔台，不問使用者。"
---

# T1139 — CT 檔讀取上限參數與回報上限（PLAN-077 W1＋W2）

## 背景

CT 的決策日誌索引會一直變大，遲早超過 BAT 讀檔上限 512 KiB。T1137 實測讀 4 MiB 只要十幾毫秒、解析 ≤ 7 ms，建議只對 CT 檔放寬到 4 MiB，並讓塔台知道實際上限，CT 才能安全放寬預算（舊 BAT / 舊 bat-server 沒有欄位 → CT 維持 400 KB）。使用者裁決 U-225：A（4 MiB／CT 預算 3 MiB）、U-226：A（只給已宣告塔台）。細節與呼叫點清單在 `_ct-workorders/T1137-research-file-read-limit.md` 回報區。

## 任務

1. **W1**：`fs:readFile(path, options?)`（`electron/handlers/fs.ts`，本機與 headless 共用 `registerFsHandlers`）加 `{ maxBytes }`，照 memory_overrides 夾值；錯誤多回 `limit`。preload 與型別同步。
2. CT 讀取帶 4 MiB：`ControlTowerPanel.tsx` 的 `readCtFile` 與總覽的狀態檔 / 設定檔讀取、`InboxDataSource.tsx` 的 `readOptional`；常數放一處（例：`CT_FILE_READ_LIMIT_BYTES`），不要各處寫數字。總覽的狀態檔錯誤補上大小（T1137 發現它不帶大小）。
3. 三個語系的「上限 512 KB」改用錯誤回傳的 `limit`。
4. **W2**：`terminal:whoami` 對已宣告塔台多回 `ctReadLimitBytes`（同一個常數，由回答的主機給），`scripts/bat-mcp.mjs` 的 `bat_whoami` 照樣帶出。
5. 測試：handler 夾值與舊呼叫逐字不變、proxied 參數轉送、renderer 顯示 `limit`（含沒有 `limit` 的舊 server）、超過 512 KiB 的 CT 檔讀得到而檔案頁籤開同一檔仍是 too large、`whoami` 只有塔台有 `ctReadLimitBytes`。
6. docs：`docs/agent-guide/ct-tower-overview.md`（讀檔上限）、`helper-query-channels.md` / `bat-mcp-shim.md`（新欄位）；CLAUDE.md「指揮塔總覽」節加一句上限參數與唯一實作位置、「helper 唯讀查詢 channel」節加一句欄位。
7. commit 到 `ct/T1139`。

## 驗證

- `npm run typecheck` = 0、`npm run typecheck:electron` = 0、`npx vite build` 成功；新測試＋相關既有測試全過（`control-tower-panel-read-errors.test.tsx`、fs handler、whoami、bat-mcp 測試）。
- 實機（隔離實例，不碰使用者正在用的 BAT）：放一個 > 512 KiB 的合成 `_decision-log.md`，指揮塔決策頁讀得到；檔案頁籤開同一檔顯示 too large；塔台分頁 `bat_whoami` 有 `ctReadLimitBytes: 4194304`、一般分頁沒有。headless（bat-server）路徑以既有 headless 測試涵蓋即可，做不到實機就寫明。
- 回報區寫 `base_sha` / `validated_sha` / `head_sha`；結束後沒有殘留程序。

---

## 回報區

> 以下由 sub-session 填寫，請勿在指揮塔 session 中編輯

### 完成狀態

- **狀態**：DONE
- **完成時間**：2026-12-18 10:17 (UTC+8)
- **session_id**：15bbb0ae-0a32-4359-a8cc-0918fa8b8b3a

### 落地檢查

- PASS。C-0：`repo` = `better-agent-terminal`，`basename "$CT_HOME"` = `better-agent-terminal`。C-1：工單在 `$CT_HOME/_ct-workorders/` 下。
  C-3：前 5 個可測項目（`electron/handlers/fs.ts`、`electron/preload.ts`、`src/types/electron.d.ts`、`src/components/ControlTowerPanel.tsx`、`src/components/inbox/InboxDataSource.tsx`）都存在。C-2：工單沒有 `branch` 欄位。
- `CT_HOME` 已設；`CT_WORKTREE_BRANCH` = `ct/T1139`；`BAT_WORKSPACE_ID` = `cc0afc4a-57e9-4f41-b2ed-a2d8bac9e36b`（只記錄）。`CT_MODE` = `yolo`、`CT_INTERACTIVE` = `0`。
- 依賴：worktree 沒有 `node_modules`，依專案慣例 `npm ci` 後再跑驗證。

### 結果摘要

- **W1**：`fs:readFile(path, options?)`（`electron/handlers/fs.ts`，本機與 headless 共用 `registerFsHandlers`）：
  - 沒帶 `options`（`undefined` 或 `null`）→ 512 KiB，回傳逐字不變（`{ error: 'File too large', size }`，不回 `limit`）。preload 只在呼叫者給了 `options` 才送第二個參數，舊呼叫送出的 IPC 參數也不變。
  - 帶 `options` → `clampFileReadLimit` 夾在 512 KiB～8 MiB（不是物件 / 沒有 `maxBytes` / 不是數字或 NaN → 512 KiB；負數、太小 → 512 KiB；太大、Infinity → 8 MiB；小數捨去；不丟例外），太大時回 `{ error, size, limit }`。
  - 常數唯一位置 `src/lib/file-read-limit.ts`：`DEFAULT_FILE_READ_LIMIT_BYTES`（512 KiB）、`MAX_FILE_READ_LIMIT_BYTES`（8 MiB）、`CT_FILE_READ_LIMIT_BYTES`（4,194,304）、`clampFileReadLimit`、`FileReadOptions`。`MAX_CT_CONFIG_FILE_BYTES` 沒改。
- CT 讀取帶 4 MiB：`readCtFile`（`CT_READ_OPTIONS`，epics、sprint-status、臭蟲、待辦池、決策日誌、熱區與封存單據）、總覽的 `_tower-state.md` / `_tower-config.yaml`（新 `readOverviewFile`）、待辦分頁 `readOptional`。
- 顯示：`controlTower.readError.tooLarge` 的「上限 512 KB」改成 `{{limitKb}}`，由 `ctReadLimitKb(limit)` 換算，沒有 `limit`（舊 bat-server）→ 512。總覽的狀態檔 / 設定檔太大時改用新 key `controlTower.readError.tooLargeShort`（「檔案太大，N KB，上限 M KB」，三語系），原本只有 `File too large`、沒有大小。
- **W2**：`terminal:whoami` 在目標分頁 `role === 'tower'`（已宣告）時多 `ctReadLimitBytes: CT_FILE_READ_LIMIT_BYTES`，由回答的主機（本機主行程 / bat-server 共用同一個 handler 模組）給；其他分頁、`list` / `get-state` 不帶，舊欄位不變。`bat_whoami` 的 `structuredContent` 原樣帶出，說明補一句，文字摘要多 `ct-read-limit=<bytes>`；仍全唯讀。
- docs：`ct-tower-overview.md` 新增「讀檔上限（PLAN-077 W1 / T1139）」一節、必守規則、唯一實作位置、驗證清單，並更新 R1 的 512 KiB 敘述；`helper-query-channels.md`（whoami 欄位＋說明段）；`bat-mcp-shim.md`（T1139 段）；CLAUDE.md「指揮塔總覽」「helper 唯讀查詢 channel」各加一行。

### 變更檔案

- 新增：`src/lib/file-read-limit.ts`、`electron/__tests__/fs-read-limit-t1139.test.ts`、`src/components/__tests__/ct-read-limit-t1139.test.tsx`
- 修改：`electron/handlers/fs.ts`、`electron/preload.ts`、`src/types/electron.d.ts`、`src/components/ControlTowerPanel.tsx`、`src/components/inbox/InboxDataSource.tsx`、`src/locales/{en,zh-TW,zh-CN}.json`、`electron/terminal-query-handlers.ts`、`scripts/bat-mcp.mjs`、`electron/__tests__/terminal-query-handlers.test.ts`、`src/components/__tests__/control-tower-panel-read-errors.test.tsx`、`scripts/__tests__/bat-mcp.test.mjs`、`docs/agent-guide/{ct-tower-overview,helper-query-channels,bat-mcp-shim}.md`、`CLAUDE.md`

### 驗證

| 項目 | 結果 |
|---|---|
| `npm run typecheck` | 0 |
| `npm run typecheck:electron` | 0 |
| `npx vite build` | 成功（exit 0） |
| `npm run test:unit`（完整） | 653 檔通過、2 skipped；11,680 tests 通過、44 skipped；exit 0 |
| 新測試 `fs-read-limit-t1139.test.ts` | `clampFileReadLimit` 邊界、不帶參數逐字不變（含 `null`）、帶參數夾值與 `limit`、拒絕 / 讀取失敗不變、proxied 路徑轉換保留 `options`（WSL translator）、**headless bat-server wire level**（T0388 harness：不帶參數 too large、帶 4 MiB 讀到 600 KiB、5 MiB 回 `limit`） |
| 新測試 `ct-read-limit-t1139.test.tsx` | 面板與待辦分頁每次 `fs.readFile` 都帶 `{ maxBytes: 4194304 }`、600 KiB 決策日誌在決策頁顯示、`limit` → 4096 KB、舊 server → 512 KB、總覽錯誤帶大小與上限（新 / 舊 server）、FileTree / PathLinker / GitPanel / MarkdownPreviewPanel 不帶參數（source guard） |
| 既有測試 | `control-tower-panel-read-errors.test.tsx`（期望字串補 `limitKb: 512`，即舊 server 形狀）、`fs-handlers.test.ts`、`terminal-query-handlers.test.ts`（塔台 whoami 的 `toEqual` 補 `ctReadLimitBytes`；新測試：塔台有、Worker / 一般分頁 / server token 查 Worker 沒有、list / get-state 沒有）、`bat-mcp.test.mjs`（T1139：說明、structuredContent、摘要、沒有鍵時不加） |
| 實機（隔離實例） | PASS，見下 |

**實機**（`launchIsolated`，自己的 `--runtime` 與 userData，不碰使用者正在用的 BAT；dist 由 `0ec8667b` 建置）：

- 合成 `_decision-log.md` 635,020 bytes（> 524,288）。
- L1 指揮塔「決策」頁列出 `D999 T1139 big log decision`，沒有任何 `.ct-read-error`（截圖確認）。
- L2 「檔案」頁籤開同一檔（送與 `openFileInFilesTab` 相同的兩個事件）→ 預覽顯示 `File too large (620KB)`（截圖確認）。
- L3 塔台分頁內以分頁自己的範圍權杖呼叫 `terminal:whoami`（`bat_whoami` 轉送的同一個 channel）：`--set-role tower` exit 0 後 `role=tower`、`ctReadLimitBytes=4194304`；一般分頁 `role=shell`、沒有 `ctReadLimitBytes`。MCP shim 本身的轉送以 `bat-mcp.test.mjs` 涵蓋，實機沒有另啟 shim。
- headless（bat-server）路徑：以上表的 wire level 測試涵蓋（真 headless server＋真 wss client），沒有另外起遠端實機。
- 結束：Terminal Server 已結束、runtime userData 已刪；`Win32_Process` 查不到 worktree 的 electron 或該實例的程序，沒有殘留。實機用的臨時 spec 沒有 commit（`e2e` 不在 `affects_files`），測完移出 worktree。

### 與工單的偏差

- 新增 `src/lib/file-read-limit.ts`（不在 `affects_files`）：工單要求「常數放一處」且 renderer（`ControlTowerPanel` / `InboxDataSource`）與主機（`fs.ts` / `terminal-query-handlers.ts`）用同一個常數；`affects_files` 裡沒有兩邊都能 import 的檔（`fs.ts` import 了 logger 與 node `fs`，renderer 不能 import），所以只能另開一個純模組。行為範圍沒有擴大。
- 總覽的 `_tower-config.yaml` 太大時也帶大小（工單只要求狀態檔），兩者共用同一個 `overviewReadError`。
- `ControlTowerPanel.tsx` 的 PLAN 檔補優先級讀取（`planResult`）不在工單列的 CT 讀取清單內，維持不帶參數（512 KiB，讀不到照舊靜默）。
- `{ maxBytes }` 以外，`null` 第二參數也當成「沒帶」，確保任何序列化成 `null` 的舊呼叫逐字不變。

### 相容

- 新 BAT ＋ 舊 bat-server：舊 server 忽略第二個參數 → 512 KiB、回 `{ error, size }` → 面板照舊「無法讀取」，上限顯示 512 KB（測試覆蓋）；`whoami` 沒有 `ctReadLimitBytes` → CT 維持 400 KB。
- 舊 BAT ＋ 新 bat-server：舊 renderer 不帶參數 → 512 KiB、回傳逐字不變。

### 互動紀錄

- [10:07] 開工：CT_MODE=yolo、CT_INTERACTIVE=0；沒有向塔台或使用者提問。新增共用常數檔的決定記在〈與工單的偏差〉。

### 遭遇問題

- 無阻擋。worktree 需先 `npm ci`；第一次跑 vitest 時 T0898 global setup 下載 Electron binary 到 worktree 的 `node_modules/`。

### 後續建議

- PLAN-077 W3（決策頁分批顯示）仍需要：放寬到 4 MiB 後，3,000 列以上切到決策頁會卡（T1137 量測）。
- CT 端規則（`memory-protocol.md` § 大小預算：有 `ctReadLimitBytes` 才用 × 0.75 的預算）由 CT 塔台處理。

### Commit

- worktree（分支 `ct/T1139`）：`0ec8667b` feat: CT file read limit parameter and ctReadLimitBytes (T1139)
- `branch`：`ct/T1139`
- `base_sha`：`504de3bcb01930d4d8139af28ee12ab1389fb64f`
- `validated_sha`：`0ec8667bfdb43eee9b8d4798012f650ba7d1ab54`（typecheck / vite build 在 commit 前跑、內容與 commit 相同；完整單元測試與實機在這個 commit 上跑）
- `head_sha`：`0ec8667bfdb43eee9b8d4798012f650ba7d1ab54`
- 主 checkout：本工單檔（開工 commit `38a8b0f6`＋收單 commit）。不 push、不合併。

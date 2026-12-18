---
schema_version: 1
schema_kind: workorder
id: T1139
title: "PLAN-077 W1＋W2：`fs:readFile` 加呼叫者上限參數、CT 檔放寬到 4 MiB；`bat_whoami` 回報 `ctReadLimitBytes`（只給已宣告塔台）"
type: implementation
status: IN_PROGRESS
repo: better-agent-terminal
priority: P2
sizing: M
isolation: worktree
created_at: "2026-12-18T10:07:19+08:00"
started_at: "2026-12-18T10:07:45+08:00"
updated_at: "2026-12-18T10:07:45+08:00"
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

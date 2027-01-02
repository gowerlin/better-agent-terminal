---
schema_version: 1
schema_kind: workorder
id: T1204
title: "日誌小修三項（T1201 改善計畫 2～4）：`[renderer-longtask]` 附當下可見面板、主行程每 6 小時記 `[mem]`、`[render] MutationObserver` 只記 #1 與里程碑"
type: implementation
status: DONE
started_at: "2027-01-02T15:06:35+08:00"
updated_at: "2027-01-02T15:16:47+08:00"
completed_at: "2027-01-02T15:16:47+08:00"
session_ids:
  - "64423e49-5371-4858-9daf-74ff7e672971"
repo: better-agent-terminal
project: PLAN-067
priority: P2
sizing: M
isolation: worktree
created_at: "2027-01-02T15:04:51+08:00"
depends_on: []
related:
  - "U-301：B、C、D（D1151）；來源 T1201〈改善計畫〉2、3、4"
  - "B：`src/lib/long-task-log.ts`（T1100 / BUG-273，`[renderer-longtask] ~<ms>ms`，≥ 1 s、1 s 內合併）；BUG-273 目前的資料：Windows renderer 1.2 s / 2.8 s（T1179）、4.05 s（T1201），主行程沒卡"
  - "C：主行程停頓監看 `electron/main-stall-monitor.ts`（`startMainStallMonitor`，`electron/main.ts`）可當範本；T1201 記憶體基準：剛啟動 3–4 分頁 handle 約 1,095、T1179 18.5 h 14 分頁 1,840"
  - "D：`src/components/TerminalPanel.tsx`（`[render] MutationObserver #<n> terminal=<id>`，每分頁 #1～#20 加里程碑，T1201 佔降噪後日誌 12.4%）；T1180 縮圖 render 改每 1,000 次一行的做法可參考"
  - "CLAUDE.md「Logging」節（停頓診斷日誌 T1100、日誌降噪 T1180：🔴 只改記不記、只記錄不改行為）；`docs/agent-guide/logging.md`"
affects_files:
  - src/lib/long-task-log.ts
  - src/main.tsx
  - src/components/TerminalPanel.tsx
  - electron/main.ts
  - electron/mem-usage-log.ts
  - electron/__tests__/**
  - src/lib/__tests__/**
  - src/components/__tests__/**
  - docs/agent-guide/logging.md
  - _ct-workorders/T1204-log-tweaks-longtask-mem-mutation.md
renew_count: 0
worker_question_timeout: 30
interaction:
  mode_hint: yolo
  interactive: false
  intervention_type: context-dependent
memory_overrides:
  - "🔴 三項都只改日誌、不改任何行為（同 T1100 / T1180 規則）：不改計時器以外的流程、不寫 PTY、不改 IPC 形狀。"
  - "B `[renderer-longtask]`：同一行尾加當下狀態的**數字與列舉值**：右側欄目前顯示的分頁（例 `inbox` / `control-tower` / 其他 / 收起）、本視窗終端分頁數、目前工作區的 CT 工單數（讀不到就不寫）。🔴 只記類別與數字，不記路徑、工作區名稱、分頁標題、檔名、內容。讀狀態要便宜（從既有 store 取快照），不得在 long task 當下觸發讀檔或 IPC。"
  - "C `[mem]`：主行程每 6 小時記一行（啟動後第一次也在 6 小時後，不在啟動時記），內容只有數字：主行程 working set / private（MB）、Windows handle 數（其他平台用可取得的等價值或省略並寫在 docs）、renderer 程序 WS / private（`app.getAppMetrics()`）、本機視窗數、終端分頁數、執行時數。計時器 `unref`，不得影響結束；取值失敗只記一行原因、不丟例外。🔴 headless bat-server 不加（只有本機主行程）。新模組放 `electron/mem-usage-log.ts`（不在 import 期取 `app.getPath`），`main.ts` 只接線；🔴 不改 `app-paths-bootstrap` 的 import 白名單、不在 `main.ts` handler 之前註冊 `uncaughtException` listener。"
  - "D `[render] MutationObserver`：每個分頁只記 `#1` 與里程碑（沿用現有 `#100` / `#200` / `#500` … 的規則），`#2`～`#20` 不再逐筆記；計數照常累加（只改記不記）。"
  - "🔴 CLAUDE.md 不改（T1202 同時在改、檔案已在 100,000 字元上限附近）：規則與格式只寫 `docs/agent-guide/logging.md`（停頓診斷與降噪兩節補上新欄位與 `[mem]` 行）。若判斷一定要改 CLAUDE.md，先問塔台。"
  - "🔴 測試：B、C 各補單元測試（B：行尾欄位格式、不含路徑 / 名稱；C：6 小時計時、輸出只有數字欄位、取值失敗不丟例外、`unref`，用 fake timers 時照 CLAUDE.md「Frontend unit tests」規則不用 `vi.waitFor` 等 IPC）；D：計數與記錄條件的測試（可抽出純函式）。放 vitest 收得到的位置。"
  - "🔴 驗收關卡：`npm run typecheck` = 0、`npm run typecheck:electron` = 0、`npm run test:unit` 綠（負載逾時的既知偶發單跑通過即可，回報寫明）、`npx vite build` exit 0。worktree 沒有 `node_modules` 時以 junction 指到主 checkout，收尾移除。"
  - "🔴 公開 repo（D176）：程式、測試、docs、回報不寫家目錄路徑、真名、權杖。yolo：不得問使用者；問題依 ct-exec § Questions For Tower 問塔台。Git：只 commit affects_files；不 push。"
---

# T1204 — 日誌小修三項

## 元資料
- **工單編號**：T1204
- **任務名稱**：`[renderer-longtask]` 附面板資訊、主行程 `[mem]`、MutationObserver 降噪
- **狀態**：DONE
- **建立時間**：2027-01-02 15:04 (UTC+8)
- **intervention_type**：context-dependent

## 工作量預估
- **預估規模**：中（三項各小，加測試與 docs）
- **Context Window 風險**：低
- **降級策略**：三項互相獨立；做不完時依 C → B → D 的順序保留已完成的，回報 PARTIAL 並列出剩餘項。

## 背景

T1201 週清查：T1180 降噪後日誌約 1.1 MB / 天，已達標。剩下三個改善點：BUG-273 的 renderer 停頓看不出是哪個畫面在算（B）；主行程 handle 趨勢只能靠清查剛好取樣（C）；`[render] MutationObserver` 佔降噪後日誌 12%（D）。使用者選三項都做（U-301）。

## 任務指令

照 memory_overrides 第 2～4 點實作，第 5 點寫 docs，第 6 點補測試，第 7 點跑關卡，回報。

## 驗收條件

- B：`[renderer-longtask]` 行尾有右側欄分頁、分頁數（與工單數，讀得到時），沒有路徑或名稱。
- C：本機主行程每 6 小時一行 `[mem]`，只有數字；headless 沒有；結束不被計時器擋住。
- D：每分頁 `MutationObserver` 只有 `#1` 與里程碑行。
- 行為不變；CLAUDE.md 沒有改；關卡全綠。

## Sub-session 執行指示

### 執行步驟
照〈任務指令〉。

---

## 回報區

> 以下由 sub-session 填寫，請勿在指揮塔 session 中編輯

### 完成狀態
- **狀態**：DONE（B、C、D 三項全部完成；四道關卡全綠）
- **落點檢查**：PASS。C-0 `repo`=`better-agent-terminal` vs `basename "$CT_HOME"`=`better-agent-terminal`；C-1 工單在 `$CT_HOME` 下；C-3 `affects_files` 皆存在或父層存在（新檔 `electron/mem-usage-log.ts` 父層 `electron/` 存在）；frontmatter 無 `branch`，C-2 不適用。`BAT_WORKSPACE_ID`=`8f9f46c0-94d8-40b7-88b4-731e5fd88bbf`；`CT_HOME` 已設定、`CT_WORKTREE_BRANCH`=`ct/T1204`；`CT_MODE`=yolo、`CT_INTERACTIVE`=0、`CT_RUN_MODE` 未設定。
- **CLAUDE.md**：沒有改（規則與格式只寫在 `docs/agent-guide/logging.md`）。
- **session_id**：64423e49-5371-4858-9daf-74ff7e672971

### 產出摘要

**B `[renderer-longtask]` 行尾狀態**（`src/lib/long-task-log.ts`、`src/main.tsx`）
- 行尾加 ` right=<分頁> terminals=<n> orders=<n>`，例 `[renderer-longtask] ~4050ms right=inbox terminals=14 orders=87`；該行第一筆長任務回報時取一次（`createLongTaskLogger` 新增選用 `context` dep）。
- `right=`：`DOCKABLE_PANELS` 成員 / `collapsed`（含最大化）/ `none`（右側沒有面板）/ `other`（存的值不認得，不寫原值）。讀 App.tsx 維護的 localStorage（`bat-right-panel-tab`、`better-terminal-panel-settings`、`better-terminal-docking-config`），規則同 App `effectiveTab`（`readRightPanelState`）。
- `terminals=`：`workspaceStore` 分頁數；`orders=`：`inbox-store` 快照的目前工作區 `orderStatuses` 數（`InboxDataSource` 一直掛在目前工作區），未載入 / 沒有 CT 目錄 / 0 筆不寫。
- `formatLongTaskContext` 只放行列舉值與非負整數；不讀檔、不 IPC（source guard）。讀取丟例外 → 該欄位不寫，原本毫秒部分不變。
- 已知限制（寫進 docs）：Markdown 預覽蓋住右側欄時仍記原分頁；localStorage 各視窗共用，detached / 遠端視窗的 `right=` 是主視窗存的值。

**C `[mem]`**（新模組 `electron/mem-usage-log.ts`，`electron/main.ts` 在 `app.whenReady` 內、`startMainStallMonitor` 之後接線）
- 每 6 小時一行（第一次也在 6 小時後）：`[mem] main ws=<MB> private=<MB> handles=<n> renderer ws=<MB> private=<MB> procs=<n> windows=<n> terminals=<n> uptime=<h>h`。
- main / renderer 取自 `app.getAppMetrics()`（Browser 程序；`Tab` 程序加總＋數量）；Windows `handles=` 以 `execFile` 跑 `powershell.exe … (Get-Process -Id <pid>).HandleCount`（陣列參數、30 s timeout、`windowsHide`，pid 驗整數）；Linux 改 `fds=`（`/proc/self/fd`）；macOS 省略（docs 已寫）；private bytes 只有 Windows 有。`windows=` `getAllWindows().length`、`terminals=` `ptyManager.listTerminalIds().length`。
- 取值失敗：handle/fd 另記一行 `[mem] handles unavailable: <code>`，整行失敗記 `[mem] unavailable: <code>`；原因只用錯誤 code / 類名，不用 message（可能帶路徑）；不丟例外；慢的 PowerShell 不重疊。
- 計時器 `unref`；模組不 import electron、不呼叫 `getPath`、不註冊 `uncaughtException`；`app-paths-bootstrap` 白名單不動；headless（`headless-entry.ts` / `bat-server.mjs`）不接線（source guard）。

**D `[render] MutationObserver`**（`src/components/TerminalPanel.tsx`）
- 抽出 `shouldLogMutationObserver(count)`：只記 `#1` 與每 100 次（沿用原本 `% 100` 里程碑規則）；`#2`～`#20` 不再記；計數與 `fixImePosition` RAF 每次照跑。

**docs**：`docs/agent-guide/logging.md`「停頓診斷日誌」節加 `[renderer-longtask]` 行尾欄位與 `[mem]` 兩項、驗證清單補兩個測試檔；「日誌降噪」節加 MutationObserver 一項。

**測試**（新增 3 檔、修改 1 檔）
- `src/lib/__tests__/long-task-log-context.test.ts`（新）：欄位格式、只放行列舉 / 數字（路徑、標題字串被丟掉）、`readRightPanelState` 收起 / 停靠 / `none` / `other` / 壞 JSON、context 每行只讀一次、丟例外不影響、main.tsx 不讀檔不 IPC。
- `electron/__tests__/mem-usage-log.test.ts`（新）：6 小時 unref 計時且啟動不記、Windows / Linux / macOS 欄位、只有數字（regex）、取值失敗只記 code、不丟例外、不重疊、stop、main.ts 只在 whenReady 接線、headless 與 bootstrap 不含。
- `src/components/__tests__/terminal-mutation-observer-log.test.ts`（新）：1～1,000 只記 1 與百位、計數在條件前、IME 修正不在 if 內。
- `src/lib/__tests__/long-task-log.test.ts`（改）：既有 main.tsx source guard 字串改成新的接線形式（`installLongTaskLog(message => dlog(message), () => {`）。

**驗收關卡**（兩次都在 worktree 跑：第一次在未 commit 的工作樹、第二次在產品 commit `b026d6a` 上）
- `npm run typecheck` = 0；`npm run typecheck:electron` = 0。
- `npm run test:unit`：Test Files 719 passed / 2 skipped，Tests 12,505 passed / 44 skipped，exit 0（第一次 12,500 passed / 49 skipped；skipped 數隨環境條件變動，沒有失敗；本次沒有遇到負載逾時）。
- `npx vite build` exit 0。
- node_modules：worktree 沒有，以 junction 指到主 checkout，收尾已移除（主 checkout 的 node_modules 完好）。

**Commit**
- 產品：`b026d6a22c8b2732a407135cded4b7d38f065dfa`（`ct/T1204`，只含 affects_files 內 10 個檔）。
- 工單：開工 `167bc78c`（主 checkout）；收尾 commit 見下一個 commit（主 checkout，`--only` 本檔）。未 push。

### 互動紀錄
- [15:06] 開工；yolo、`CT_INTERACTIVE=0`，全程無提問。
- [15:16] 三個塔台補充檢查節點（驗證前、產品 commit 前、填報告前）皆無新段落。

### Renew 歷程
無

### 遭遇問題
- 無阻塞。工作樹檔案為 CRLF（`core.autocrlf=true`，`.gitattributes` `eol=lf` 於 commit 時正規化），新增的 source guard 測試讀檔後先把 `\r\n` 轉成 `\n` 再比對，避免依換行格式誤判。
- 公開 repo 掃描：新增 / 修改內容沒有家目錄、真名、權杖；測試範例路徑只用 `C:\Users\demo`、`/home/tester/...`。

### 隔離分支證據
- **branch**：`ct/T1204`
- **base_sha**：`6f612a0d926551961464b1098c53e140fd6d28fa`
- **validated_sha**：`b026d6a22c8b2732a407135cded4b7d38f065dfa`（關卡在此 commit 上重跑全綠）
- **head_sha**：`b026d6a22c8b2732a407135cded4b7d38f065dfa`
- `git -C "$CT_WORKTREE" status --porcelain`：空

### 回報時間
2027-01-02T15:16:07+08:00

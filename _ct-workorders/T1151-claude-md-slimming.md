---
schema_version: 1
schema_kind: workorder
id: T1151
title: "CLAUDE.md 瘦身到 ≤ 100k 字元（T0595 目標）：細節移到 docs/agent-guide，保留所有必守規則與唯一實作位置"
type: implementation
status: DONE
repo: better-agent-terminal
priority: P3
sizing: M
isolation: worktree
created_at: "2026-12-20T14:20:14+08:00"
started_at: "2026-12-20T14:22:32+08:00"
updated_at: "2026-12-20T14:43:59+08:00"
completed_at: "2026-12-20T14:43:59+08:00"
session_ids:
  - "f9b42102-f452-419d-8abf-2fb81ab4686f"
depends_on: [T1149]
related:
  - "T0595（CLAUDE.md 撰寫規則）；T1147 回報〈遭遇問題〉：合併後約 125k 字元；D978；使用者 2026-12-20「後續候選，可開單」（D982）"
affects_files:
  - CLAUDE.md
  - docs/agent-guide/**
  - _ct-workorders/T1151-claude-md-slimming.md
renew_count: 0
worker_question_timeout: 30
interaction:
  mode_hint: yolo
  interactive: false
  intervention_type: context-dependent
memory_overrides:
  - "🔴 依賴 T1149：本單在 `ct-merge/T1147` ff 進 `main` 之後才派（base 含合併後的 PLAN-078 小節）。"
  - "🔴 只改文件：`CLAUDE.md` 與 `docs/agent-guide/**`；不改程式、測試、設定。"
  - "🔴 不得遺失規則：每一條 🔴 必守規則在 CLAUDE.md 保留原文（T0595：必守規則在本檔與 docs 檔各留一份；搬細節時 docs 檔也要有該規則原文）；每節的「唯一實作位置（檔案 / 函式名）」與 docs 連結保留。`##` 標題一律不改名、不刪、不調順序（工單與 `_ct-workorders/_local-rules.md` 以標題引用）。"
  - "🔴 可搬走的只有：背景、歷史原因、實測數據、日誌格式、參數表、已知限制、驗證清單、工單 / BUG / 決策編號的沿革說明等細節；搬到該節既有的 `docs/agent-guide/<主題>.md`（沒有就新建並加進 `docs/agent-guide/README.md` 索引）。docs 檔已有相同內容就只刪 CLAUDE.md 那份。"
  - "🔴 有測試讀 CLAUDE.md 內容（例：`electron/__tests__/bat-mcp-launch.test.ts`、`notify-hold-*`、`pty-manager-heartbeat-recovery.test.ts`、`terminal-server-protocol-v1.test.ts`、`src/lib/__tests__/ct-config-edit.test.ts`、`inbox-file-refs.test.ts` 等，以 `grep -rl CLAUDE.md` 全部找出）：改前先列出它們斷言的字串，改後這些測試必須全過；不得為了通過而改測試。"
  - "🔴 公開 repo（D176）：回報區與 commit 不寫家目錄。不 push、不發版。"
  - "🔴 yolo：問題依 ct-exec § Questions For Tower 問塔台，不問使用者。"
---

# T1151 — CLAUDE.md 瘦身（T0595 目標 ≤ 100k 字元）

## 背景

CLAUDE.md 每個 session 都會載入。T0595 規定上限 150k 字元、目標 ≤ 100k；PLAN-078 合併後約 125k 字元（UTF-8 約 186 KB）。各節多處把契約細節、實測、沿革寫在 CLAUDE.md，違反「每節 3～12 行、細節寫進 docs」的撰寫規則。

## 任務

1. 量測現況：總字元數（JS `length` 或 Python `len`，說明用哪個）、每個 `##` 節的字元數與行數，列出最大的 15 節。
2. 從最大的節開始，依 memory_overrides 把細節搬到對應 docs 檔，直到總字元數 ≤ 100,000；每節以 3～12 行為原則，必守規則原文全部保留。
3. 對照表：每個動到的節，原字元數 → 新字元數、搬到哪個 docs 檔哪一節。
4. 自我檢查：
   - 改前改後 `##` 標題清單完全相同（逐行 diff）；
   - （Q-1 答 B 後修訂）改前每段 🔴 規則句（從 🔴 到該句結束）改後在 CLAUDE.md 逐字找得到；改前每個含 🔴 的整行原文，改後在 CLAUDE.md 或對應 `docs/agent-guide/*.md` 逐字找得到（列出比對方法、數量、例外清單，應為 0）；
   - 改前 CLAUDE.md 出現的 `docs/agent-guide/*.md` 連結改後都還在、且檔案存在；
   - 讀 CLAUDE.md 的測試全過。
5. commit 到 `ct/T1151`。

## 驗證

- `npm run test:unit` 全過（至少讀 CLAUDE.md 的測試全過，跑全套更好）；文件改動不需 typecheck / build，但若跑了請一併列出。
- 回報區寫 `base_sha` / `validated_sha` / `head_sha`、改前改後字元數、上列自我檢查結果。

---

## 回報區

### 待塔台決策

#### Q-1：含 🔴 的行要「整行逐字保留」，還是只保留 🔴 規則那一句？

- **提問時間**：2026-12-20T14:23:16+08:00
- **量測**（Python `len`，code points）：CLAUDE.md 共 126,231 字元；含 🔴 的行 203 行、合計 75,644 字元；不含 🔴 的行合計約 50,587 字元（其中標題、空行、docs 連結行、唯一實作位置都要保留）。
- **問題**：任務第 4 點寫「改前所有含 🔴 的行，改後在 CLAUDE.md 都還在（逐字比對）」。若照字面整行不動，只能從不含 🔴 的 5 萬字裡砍掉 2.6 萬字，幾乎每節的非 🔴 行都要砍到只剩唯一實作與連結，估計勉強落在 100k 上下、可能達不到；而且很多 🔴 行本身就是一長串細節（例：Antigravity P2、升級結束終端 holder 版、待辦分頁 T1021 等），整行留著違背「每節 3～12 行」。
- **選項**：
  - A：嚴格整行逐字保留所有 🔴 行，只改不含 🔴 的行；達不到 100k 就停在可達的最小值、回報 PARTIAL 與差距。
  - B：🔴 行可以改寫，但每一段 🔴 規則原文（從 🔴 到該句結束：`；`、`。`、閉括號或行尾）在 CLAUDE.md 逐字保留；同一行裡不屬於 🔴 句的細節可搬到 docs。自我檢查改成「改前每段 🔴 句在改後 CLAUDE.md 都能逐字找到」，並另列改前 🔴 行的整行原文是否都在 docs 檔裡（確保沒遺失）。
  - C：先照 A 做；A 達不到 100k 時，才對最長的幾條 🔴 行套用 B，回報裡列出套用 B 的行。
  - 其他
- **Worker 建議**：C。理由：優先守住工單寫明的整行比對；只有在數字上做不到時才放寬，且放寬的行逐條列出、整行原文搬進 docs，規則不會遺失。
- **影響**：決定可刪的範圍與第 4 點自我檢查的比對方法。
- **阻塞**：是（第 2 步開始動 CLAUDE.md 前需要知道）。
- **通道**：BAT（`q-f4110b54-188e2ffcb605c42a`），塔台答 B（附兩個條件），見〈互動紀錄〉。

### 完成狀態

- **狀態**：DONE
- **結果**：CLAUDE.md 126,231 → **99,199** 字元（Python `len`，code points，LF；≤ 100,000）。46 節改寫成摘要；`##` / `###` 標題、每段 🔴 規則句、唯一實作位置、docs 連結全數保留；被改寫或移出的 202 行逐字移到對應 docs 檔最後的〈CLAUDE.md 原文（T1151 移出）〉。
- **session_id**：f9b42102-f452-419d-8abf-2fb81ab4686f

### 落點檢查（Landing Zone）

- 結果：**PASS**
- C-0：工單 `repo` = `better-agent-terminal`，`basename "$CT_HOME"` = `better-agent-terminal` → PASS
- C-1：工單位於 `$CT_HOME/_ct-workorders/` → PASS
- C-3：`CLAUDE.md`、`docs/agent-guide/**`（萬用字元略過）存在 → PASS
- C-2：工單無 `branch` 欄位，略過
- 證據：`CT_HOME` 已設定、`CT_WORKTREE_BRANCH` = `ct/T1151`；`BAT_WORKSPACE_ID` = `cc0afc4a-57e9-4f41-b2ed-a2d8bac9e36b`；`CT_MODE` = `yolo`、`CT_INTERACTIVE` = `0`；`BAT_REMOTE_TOKEN` 已設定

### SHA

- `branch`：`ct/T1151`
- `base_sha`：`38fdb075c4a215752361edf67581c606bf971bc1`
- `validated_sha`：`9f676b70d03c92d6dd25deea87beda2c1348ba5a`
- `head_sha`：`9f676b70d03c92d6dd25deea87beda2c1348ba5a`（與 `validated_sha` 相同）

### 量測（任務 1）

- 計數方法：Python `len(str)`（Unicode code points），檔案以 UTF-8 讀、換行為 LF（repo `.gitattributes` `eol=lf`，工作目錄實測沒有 `\r`）。節的字元數 = 該節各行 `len(行) + 1`（含換行），從 `## ` 行到下一個 `## ` 之前（含其 `###` 子節）。
- 改前：126,231 字元（UTF-16 code units 126,520；UTF-8 185,634 bytes）；689 行。
- 改後：99,199 字元；`##` 節 66 個、`###` 子節不變。

#### 改前最大的 15 節（字元數含換行、行數含標題與空行）

| # | 節 | 字元 | 行 |
|---|---|---|---|
| 1 | 塔台等使用者回答時保留 Worker 通知（T0788 / BUG-196，D227） | 6,067 | 15 |
| 2 | 升級結束終端的提示與說明（PLAN-063 / T0821） | 5,247 | 13 |
| 3 | Logging | 4,384 | 17 |
| 4 | Claude Agent SDK / CLI | 4,242 | 23 |
| 5 | 待辦分頁的契約 v2 清單與回答（PLAN-068 W5 / T0908） | 4,237 | 15 |
| 6 | blocked 狀態偵測（PLAN-047 M1b / T0590） | 3,958 | 14 |
| 7 | Terminal Server 存活判定與 recovery（T0704 / BUG-171） | 3,910 | 17 |
| 8 | Packaging / Release 前置檢查 | 3,700 | 20 |
| 9 | Electron Runtime | 3,387 | 9 |
| 10 | Worker 分頁回收（PLAN-041 / T0535，D144；等安靜 T0545，D145） | 3,272 | 14 |
| 11 | Antigravity CLI（agy）分頁（PLAN-071 P1 / T0986） | 3,035 | 12 |
| 12 | Claude 分頁的 session 名稱（PLAN-050 / T0641，D167） | 2,881 | 11 |
| 13 | Worker 啟動確認（T0600，D154） | 2,845 | 11 |
| 14 | 塔台自動換新對話（T1053） | 2,754 | 12 |
| 15 | Sub-agent / Active Tasks Tracking | 2,736 | 11 |

### 對照表（任務 3）

「搬到」一欄：每個 docs 檔最後新增 `## CLAUDE.md 原文（T1151 移出）`，其下以 `### <CLAUDE.md 節名>` 分節，逐字放該節被改寫或移出的原行。

| 節 | 改前 | 改後 | 移出行數 | 搬到（docs 檔 › 〈CLAUDE.md 原文（T1151 移出）〉 › 節） |
|---|---|---|---|---|
| Frontend unit tests | 1,943 | 1,217 | 10 | `docs/agent-guide/testing-and-typecheck.md`（新檔） |
| Type check | 1,285 | 892 | 5 | `docs/agent-guide/testing-and-typecheck.md`（新檔） |
| Logging | 4,384 | 3,278 | 9 | `docs/agent-guide/logging.md` |
| Antigravity CLI（agy）分頁（PLAN-071 P1 / T0986） | 3,035 | 2,022 | 6 | `docs/agent-guide/antigravity-cli.md` |
| Worker 分頁回收（PLAN-041 / T0535，D144；等安靜 T0545，D145） | 3,272 | 2,352 | 7 | `docs/agent-guide/worker-tab-recycle.md` |
| worktree 隔離派工（PLAN-047 W1 / T0583，D150 / D152） | 1,484 | 1,363 | 2 | `docs/agent-guide/worktree-isolated-dispatch.md` |
| worktree 狀態查詢（PLAN-047 W1 / T0585） | 1,161 | 1,055 | 2 | `docs/agent-guide/worktree-status.md` |
| 塔台分頁標題（T0562，D147） | 1,932 | 1,458 | 3 | `docs/agent-guide/tower-tab-title.md` |
| 終端分頁右鍵選單與滑鼠追蹤（T0568 / BUG-142） | 1,569 | 1,145 | 1 | `docs/agent-guide/terminal-context-menu.md` |
| 終端連結：`file:///` 範圍與 OSC 8（T0713 / BUG-174） | 2,063 | 1,800 | 6 | `docs/agent-guide/terminal-links.md` |
| 新 PTY 的初始尺寸（T0572 / BUG-145） | 1,527 | 753 | 5 | `docs/agent-guide/new-pty-initial-size.md` |
| Linux PTY 子程序只保留 fd 0–2（T0806 / BUG-205，D252） | 1,199 | 1,072 | 3 | `docs/agent-guide/linux-pty-fd-inheritance.md` |
| Linux child_process 子程序只保留 stdio（T0807 / BUG-206 / BUG-207，D253） | 2,238 | 1,732 | 7 | `docs/agent-guide/linux-pty-fd-inheritance.md` |
| Recovery 提示期間的 `pty:create`（T0578 / BUG-146） | 1,668 | 1,380 | 4 | `docs/agent-guide/recovery-create-hold.md` |
| Terminal Server 存活判定與 recovery（T0704 / BUG-171） | 3,910 | 2,834 | 4 | `docs/agent-guide/terminal-server-recovery.md` |
| 升級結束終端的提示與說明（PLAN-063 / T0821） | 5,247 | 3,431 | 9 | `docs/agent-guide/upgrade-interruption.md` |
| Windows PTY holder（PLAN-065 / T0862，D286） | 2,224 | 1,890 | 4 | `docs/agent-guide/pty-holder.md` |
| Sub-agent / Active Tasks Tracking | 2,736 | 1,781 | 4 | `docs/agent-guide/claude-agent-sdk-cli.md` |
| Claude Agent SDK / CLI | 4,242 | 2,836 | 7 | `docs/agent-guide/claude-agent-sdk-cli.md` |
| API 額度模式（PLAN-078） | 1,885 | 1,609 | 4 | `docs/agent-guide/api-credit-mode.md` |
| Electron Runtime | 3,387 | 1,423 | 6 | `docs/agent-guide/electron-runtime.md`（新檔） |
| 語音輸入可用性事先檢查（T0802，D247） | 1,356 | 1,209 | 4 | `docs/agent-guide/voice-availability.md` |
| Linux 缺中文字型的啟動提示（PLAN-064 / T0827） | 1,250 | 1,062 | 1 | `docs/agent-guide/linux-cjk-font-hint.md` |
| Remote 資安（PLAN-018 T0182） | 1,082 | 938 | 2 | `docs/agent-guide/remote-security.md` |
| 遠端 Tower 通知（PLAN-036 K） | 2,396 | 1,789 | 2 | `docs/agent-guide/remote-tower-notify.md` |
| helper 唯讀查詢 channel（PLAN-047 M1 / T0582） | 1,718 | 1,389 | 3 | `docs/agent-guide/helper-query-channels.md` |
| BAT MCP shim（PLAN-047 M1 / T0584） | 2,442 | 2,059 | 3 | `docs/agent-guide/bat-mcp-shim.md` |
| Codex 預設模型（T1060，D708） | 1,145 | 964 | 1 | `docs/agent-guide/codex-default-model.md` |
| blocked 狀態偵測（PLAN-047 M1b / T0590） | 3,958 | 3,109 | 7 | `docs/agent-guide/blocked-state.md` |
| Worker 啟動確認（T0600，D154） | 2,845 | 2,048 | 6 | `docs/agent-guide/worker-launch-confirmation.md` |
| Worker 問塔台（PLAN-048 / T0607） | 2,433 | 2,032 | 2 | `docs/agent-guide/tower-questions.md` |
| Worker／塔台提示（T1057） | 1,147 | 1,017 | 2 | `docs/agent-guide/worker-alerts.md` |
| 塔台等使用者回答時保留 Worker 通知（T0788 / BUG-196，D227） | 6,067 | 3,819 | 8 | `docs/agent-guide/notify-hold.md` |
| 塔台自動換新對話（T1053） | 2,754 | 2,239 | 6 | `docs/agent-guide/tower-new-conversation.md` |
| 塔台回合訊息卡（PLAN-068 W3 / T0905） | 1,722 | 1,567 | 3 | `docs/agent-guide/tower-inbox.md` |
| BAT hooks 狀態與 `bat-hooks` plugin（PLAN-068 W9 / T0910） | 1,536 | 1,434 | 1 | `docs/agent-guide/tower-inbox.md` |
| Claude 分頁的 session 名稱（PLAN-050 / T0641，D167） | 2,881 | 2,222 | 6 | `docs/agent-guide/claude-session-name.md` |
| 遠端附件上傳暫存（PLAN-038 / T0832） | 2,517 | 1,709 | 5 | `docs/agent-guide/remote-file-upload.md` |
| Docker 遠端：基底映像＋bundle volume（PLAN-052 / D283） | 1,532 | 1,328 | 2 | `docs/agent-guide/docker-remote.md` |
| headless server 的登入 shell PATH（PLAN-057 / T0755，D206 / D207） | 1,465 | 1,287 | 3 | `docs/agent-guide/headless-login-shell-path.md` |
| 指揮塔總覽（T0701，D184） | 2,661 | 2,124 | 5 | `docs/agent-guide/ct-tower-overview.md` |
| 待辦分頁的契約 v2 清單與回答（PLAN-068 W5 / T0908） | 4,237 | 2,911 | 9 | `docs/agent-guide/tower-inbox.md` |
| 產出文件讀取端（PLAN-075 / T1113） | 1,391 | 1,210 | 3 | `docs/agent-guide/deliverables.md` |
| CT plugin 安裝（T0710） | 1,453 | 1,307 | 2 | `docs/agent-guide/ct-plugin-install.md` |
| Packaging / Release 前置檢查 | 3,700 | 3,153 | 4 | `docs/agent-guide/packaging-release-checks.md` |
| Release | 1,903 | 1,701 | 4 | `docs/agent-guide/release.md` |
| **合計（46 節）** | **109,982** | **82,950** | **202** | |

沒動的 20 節（No Regressions Policy、Child Process Spawning、React Rendering、Status Line、Control Tower 本專案規則、Detached workspace、Dialog、終端縮圖預覽等）逐字不變。

### 自我檢查（任務 4）

全部由一支比對腳本（Python，讀改前快照與改後檔案）執行，結果 PASS：

| 檢查 | 方法 | 數量 | 例外 |
|---|---|---|---|
| `##` 標題清單 | 改前 / 改後所有以 `## ` 開頭的行，依序比對（list 相等） | 66 / 66，相同；`###` 子節也相同 | 0 |
| 🔴 規則句在 CLAUDE.md | 改前每個 🔴 起算，到括號深度 0 的 `；` / `。`（含）、未配對的閉括號、或行尾為止，切出一段；檢查該段是改後 CLAUDE.md 的逐字子字串 | 267 段 | 0 |
| 🔴 整行原文 | 改前每個含 🔴 的整行，檢查是改後 CLAUDE.md 或任一 `docs/agent-guide/*.md` 的逐字子字串 | 203 行：80 行仍在 CLAUDE.md、123 行在 docs | 0 |
| 移出的行沒有遺失 | 改前每個非空行若不再整行出現在 CLAUDE.md，必須逐字出現在 docs | 202 行，全部在 docs | 0 |
| docs 連結 | 改前出現的 `docs/agent-guide/*.md` 路徑，改後都還在 CLAUDE.md，且檔案存在；其他 `docs/*.md` 參照也都還在 | 54 個 | 0 |
| 讀 CLAUDE.md 的測試 | `grep -rl CLAUDE.md` 找出的測試（`bat-mcp-launch`、`blocked-mouse-press`、`claude-background-agent`、`claude-sdk03-task-tools`、`notify-hold-draft-diagnostics-t1088`、`notify-hold-false-draft-t1125`、`pty-manager-heartbeat-recovery`、`terminal-server-protocol-v1`、`helper-test-log-dir`、`ct-config-edit`、`inbox-file-refs`）逐一查看：都只在註解或測試字串中提到「CLAUDE.md」，沒有任何測試讀取 CLAUDE.md 檔案內容，因此沒有斷言 CLAUDE.md 文字的字串；全套 `npm run test:unit` 通過 | 11 檔 | 0 |

補充：「每節 3～12 行」是原則；改後最多的 5 節為 14 個條列行（Logging、Claude Agent SDK / CLI 含兩個 `###` 子節、Packaging 含 `###` 子節、Terminal Server 含 recovery 的 5 個編號步驟、塔台等使用者回答），其餘 ≤ 12。

### 驗證

- `npm run test:unit`（`validated_sha` 上）：**PASS** — Test Files 664 passed / 2 skipped（666）；Tests 11,821 passed / 49 skipped（11,870）；exit 0。
- 未跑 typecheck / build（只改文件，工單寫明不需要）。
- 其他：`git diff --check` 無輸出；CLAUDE.md 與所有 docs 檔的程式碼圍欄成對；全部檔案 LF。

### 變更檔案

- `CLAUDE.md`
- `docs/agent-guide/README.md`（索引加 2 個新檔、更新「仍完整保留」那一行與兩列對應小節）
- 新檔：`docs/agent-guide/electron-runtime.md`、`docs/agent-guide/testing-and-typecheck.md`
- 其餘 38 個既有 `docs/agent-guide/*.md`：只在檔尾新增〈CLAUDE.md 原文（T1151 移出）〉，原內容未改

### Commit

- 產品（worktree，`ct/T1151`）：`9f676b70` docs: T1151 slim CLAUDE.md to <= 100k chars (126,231 -> 99,199)
- 工單（main checkout）：開工 `c6153eed`、Q-1 `eb11d91c`、本次回報（收尾 commit）
- 未 push。

### 互動紀錄

- [14:23] Q-1: 含 🔴 的行要整行逐字保留，還是只保留 🔴 規則句？ → A（塔台，14:23 經 BAT 通道答覆）: B，附兩個條件：① 每段 🔴 規則句逐字留在 CLAUDE.md，斷句不確定時多留、不切掉條件或例外；② 改前每條 🔴 整行原文改後要在 CLAUDE.md 或對應 docs 逐字找得到，回報列方法、數量、例外清單（應為 0）；其餘照工單，達不到 100k 回 PARTIAL 並列差距 → Action: 依 B 改寫；被改寫或移出的原行一律逐字搬到對應 docs 檔（因此條件 ② 自動成立），並以腳本同時檢查兩項。塔台另同步修訂了工單任務 4。

### 遭遇問題

- 工作目錄的 CLAUDE.md 第一次以 `grep -c $'\r'` 檢查時顯示有 CR，實際以 Python 讀 bytes 為 0（Git Bash 下該 grep 寫法不可靠）；換行一致為 LF，字元數以 LF 計。
- 搬到 docs 的內容採「逐字原文附在檔尾」而不是逐句併入 docs 既有段落：這樣才能機械式保證沒有遺失（Q-1 條件 ②），但 docs 檔會有部分與上文重複。日後若要把原文併入上文、刪掉重複，需逐節人工整理（見後續建議）。

### 後續建議

- 可另開單把各 docs 檔〈CLAUDE.md 原文（T1151 移出）〉逐節併入上文、刪除重複（純 docs，不影響 CLAUDE.md）。
- 目前 99,199 字元，餘裕約 800 字元；後續新增 CLAUDE.md 小節時建議同時精簡一節，或在 T0595 規則加上「新增小節時檢查總字元數」。

---
schema_version: 1
schema_kind: workorder
id: T1203
title: "研究：派工到第一次使用的資料夾時 claude 疑似停在「信任此資料夾」，但 T1097 的偵測（`launch-suspect` / ⚠️ `trust`）沒有記錄——重現並找出原因（不改產品程式）"
type: research
status: DONE
repo: better-agent-terminal
project: PLAN-067
priority: P2
sizing: M
created_at: "2027-01-02T15:04:51+08:00"
started_at: "2027-01-02T15:06:21+08:00"
updated_at: "2027-01-02T15:14:57+08:00"
completed_at: "2027-01-02T15:14:57+08:00"
session_ids:
  - "ebf84146-8beb-42b3-8f35-c675c8c193c2"
depends_on: []
related:
  - "U-301：A（D1151）；來源 T1201〈調查結論〉5（T1097 信任提示列）與〈改善計畫〉1"
  - "現象（T1201）：2026-12-25 03:17:18 / 03:23:19Z（`0.8.5-pre.4`，claude `2.1.354`）派到第一次使用的兩個 CT 驗收暫存 repo，`--wait-started` 逾時 exit 8（`launch-unconfirmed`）；同一資料夾第二次派工 1.4 s 就 `started`；第一張：逾時 → 塔台 `read-output` → 03:18:22 `draft set cause=csi:B`（↓）→ 1 s 後 SessionStart。日誌沒有 `launch-suspect … pattern=\"claude folder trust\"`、`blockedReason … trust` 也 0。claude `2.1.354` / `2.1.358` 執行檔仍含兩個比對字串"
  - "BUG-272 / T1097（`ClaudeTrustPromptWatcher`、`CLAUDE_TRUST_PROMPT_MARKERS`、`armClaudeTrustWatch`，在 `electron/pty-manager.ts` / `electron/terminal-blocked-state.ts` / `src/lib/terminal-attention.ts`）；`writeDispatchCommand`；T1090（BUG-272 研究）"
  - "CLAUDE.md「Worker 啟動確認（T0600，D154）」「Worker 分頁回收」（信任提示 `blockedReason: 'trust'`）各節；`docs/agent-guide/worker-launch-confirmation.md`"
affects_files:
  - _ct-workorders/T1203-research-claude-trust-prompt-not-detected.md
renew_count: 0
worker_question_timeout: 30
interaction:
  mode_hint: yolo
  interactive: false
  intervention_type: context-dependent
memory_overrides:
  - "🔴 唯讀研究：repo 只能寫本工單檔（`git commit --only _ct-workorders/T1203-research-claude-trust-prompt-not-detected.md`）。不改產品程式與測試、不開 BUG / PLAN、不改 `_ct-workorders/_*`。可在系統暫存目錄寫 PoC 腳本或暫時的 Playwright spec（不進 repo），用完刪除。不切分支、不 push。"
  - "✅ 允許重現：以**隔離 runtime** 起 BAT（開發版 `npm run dev` 或建置，或已安裝的 `C:\\Program Files\\BetterAgentTerminal\\BetterAgentTerminal.exe` 加 `--runtime=e2e-t1203-<ts>`，照 `e2e/t1189-acceptance-pre6.spec.ts` / `e2e/t1200-acceptance-pre7.spec.ts` 的隔離寫法），在隔離實例內宣告塔台，派一張工單到**全新的暫存資料夾**（claude 從沒信任過），觀察 `ClaudeTrustPromptWatcher` 有沒有 arm、輸出比對有沒有命中、有沒有 `launch-suspect` 與 ⚠️。信任提示出現在模型呼叫之前，不會用到模型回合；🔴 不要在提示上選 Yes 之後再讓 claude 跑 `/ct-exec`（出現提示、記完證據就結束分頁）。可讀**隔離實例自己**的分頁輸出與日誌。"
  - "🔴 不碰使用者正在用的 BAT：不關、不重開、不改它的 settings / 工作區 / Terminal Server、不重裝；結束後確認沒有 `*t1203*` runtime 目錄、`--runtime=e2e-t1203` 程序與暫存資料夾殘留。🔴 不要動使用者的 Claude 設定檔（`~/.claude.json` 的資料夾信任紀錄）；要看 claude 怎麼記信任，只讀、不寫。"
  - "🔴 查核方向（至少回答）：① 12-25 那兩次派工走的路徑（helper agent 模式 `createWithCommand` → `writeDispatchCommand`）會不會 arm watcher（`getAgentKind(id) === 'claude'` 在派工當下是否成立、時序）；② watcher 比對的輸出來源與 ANSI 處理，能不能看到 claude 2.1.35x 的信任畫面文字（畫面可能以游標移動重繪、字串被切開）；③ 逾時、視窗、只在第一段輸出比對等限制；④ 現在（`0.8.5-pre.7`，claude `2.1.358`）重現的結果。能證明「當時畫面不是信任提示」也算結論。"
  - "🔴 隱私（公開 repo，D176）：回報不寫使用者家目錄（`<使用者資料夾>`）、真名、權杖；使用者 BAT 的日誌只引用類別與時間（不讀分頁輸出內容）；隔離實例的輸出可摘錄信任提示那幾行。yolo：不得問使用者；問題依 ct-exec § Questions For Tower 問塔台。"
---

# T1203 — 研究：claude 信任提示沒被 T1097 偵測到

## 研究目標

T1201 週清查發現：12-25 兩次派工到第一次使用的資料夾，Worker 沒在 30 秒內確認啟動，事件順序像 claude 停在「信任此資料夾」，但 T1097 應該記的 `launch-suspect` 與分頁 ⚠️ 都沒有出現。要查清楚是偵測沒接上、比對不到畫面，還是當時畫面根本不是信任提示，並給出修法建議（或「不用修」的依據）。

## 已知資訊

見 frontmatter `related`。T1097 只讀輸出、不寫 PTY，`agentStarted` / `--wait-started` 行為不變（派到沒信任過的資料夾仍回 `unconfirmed`，到分頁選 Yes 一次即可）。

## 調查範圍

- `electron/pty-manager.ts`（`writeDispatchCommand`、`armClaudeTrustWatch`、`getAgentKind`）、`electron/terminal-blocked-state.ts`、`ClaudeTrustPromptWatcher` 與 `CLAUDE_TRUST_PROMPT_MARKERS` 所在檔、`src/lib/terminal-attention.ts`；T1097 的測試與 docs。
- 使用者 BAT 日誌：12-25 03:17～03:25Z 那兩次派工前後的行（只看類別與時間）。
- 隔離實例重現（memory_overrides 第 2 點）。

## 研究指引

- 先讀程式推論，再用重現驗證；結論分【事實】（重現 / 日誌 / 程式碼行號）與【推論】。
- 如果是 bug，寫出最小修法（改哪裡、為什麼、要補什麼測試、會不會影響 T1097 的不變式），交塔台開修正單。

## 互動規則
- Worker 不問使用者（yolo、non-interactive）；判讀問題依 ct-exec § Questions For Tower 問塔台

---

## 回報區

> 以下由 sub-session 填寫，請勿在指揮塔 session 中編輯

### 完成狀態

- **狀態**：DONE（研究完成，找到根因並給出最小修法；未改產品程式）
- **一句話結論**：是 bug，原因是 claude 的信任畫面改版了。claude 從 2.1.354 起（2.1.358 也是）信任畫面改成「Trust this folder? … Files here can run code without asking … ❯ No, exit / Yes, I trust this folder」，畫面上已經沒有 `Quick safety check`。T1097 要求兩個標記都出現才算，所以永遠判定不到。watcher 有 arm，輸出來源與 ANSI 處理都正常。
- **落點檢查**：PASS。C-0 `repo: better-agent-terminal` = `basename(REPO_ROOT)` `better-agent-terminal`；C-1 PASS；C-3 not applicable（`affects_files` 只有本工單）；C-2 無 `branch` 欄位（目前在 `main`）。`BAT_WORKSPACE_ID` = `8f9f46c0-94d8-40b7-88b4-731e5fd88bbf`（只記錄）。`CT_MODE=yolo`、`CT_INTERACTIVE=0`、`CT_RUN_MODE` 未設、`CT_HOME` 未設。
- **Commit**：只 commit 本工單檔（`git commit --only`），hash 見 git log。沒有產品 commit，沒有 push。
- **session_id**：ebf84146-8beb-42b3-8f35-c675c8c193c2

### 互動紀錄

- [15:06] 開工。Worker 不問使用者（yolo），也沒有需要問塔台的判讀問題。
- [15:13] 重現只做到「claude＋ConPTY＋產品 watcher 原始碼」這一層（方式見〈遭遇問題〉），沒有另外起隔離的 BAT 實例。
- [15:13] 清理：暫存資料夾 `ct-T1203-fresh-*` 0 個、`*t1203*` runtime 目錄 0 個。符合 `t1203` 的程序只有本 Worker session 自己（命令列是 `/ct-exec T1203`）。scratchpad 的 PoC 腳本與擷取檔已刪除。

### 調查結論

#### 【事實】重現（現在：claude 2.1.358；另跑 2.1.345 / 2.1.354 / BAT 內嵌 2.1.354）

做法：用 repo 的 `@lydell/node-pty`（ConPTY，與 BAT spawn 一樣是 120x30），在 `%TEMP%` 下新建、從沒信任過的資料夾裡啟動 claude，錄下原始輸出 15–18 s，不按任何鍵就結束。接著把錄到的輸出切成小段，餵給**產品原始碼本身**的 `ClaudeTrustPromptWatcher` / `hasClaudeTrustPrompt`（以 tsx 直接 import `electron/terminal-blocked-state.ts`；這個檔自 `v0.8.5-pre.7` 起沒有變更，等同 pre.7 的行為）。

| claude | 情境 | 畫面標題 | `Quick safety check` | `Yes, I trust this folder` | watcher 判定 |
|---|---|---|---|---|---|
| 2.1.345 | 直接起，120x30 | Quick safety check: Is this a project you created or one you trust? | 有 | 有 | ✅ 命中（55 ms，記 `launch-suspect … pattern="claude folder trust"`） |
| 2.1.354（12-25 當時的版本） | 直接起，120x30 | Trust this folder? | **無** | 有 | ❌ 不命中 |
| 2.1.354 | 資料夾先 `git init`（12-25 的暫存資料夾是 repo） | Trust this folder? | **無** | 有 | ❌ |
| BAT 內嵌 2.1.354 | 直接起 | Trust this folder? | **無** | 有 | ❌ |
| 2.1.358 | 直接起 120x30／窄終端 40x20 | Trust this folder? | **無** | 有 | ❌ |
| 2.1.358 | 經 Git Bash 打命令（同 BAT 派工：shell → 寫入命令）＋ `git init` | Trust this folder? | **無** | 有 | ❌ |

2.1.354 / 2.1.358 的畫面（隔離擷取，ANSI 已去掉，路徑改寫）：

```
 Trust this folder? <暫存資料夾> Files here can run code without asking. Learn more: https://code.claude.com/docs/en/permissions ❯ No, exit
   Yes, I trust this folder enter to confirm · esc to cancel
```

2.1.345 的畫面（舊版，T1090 / T1097 依據的形狀）：`Accessing workspace: <暫存資料夾> Quick safety check: Is this a project you created or one you trust? … ❯ No, exit / Yes, I trust this folder enter to confirm · esc to cancel`

T1201 查過「執行檔仍含兩個比對字串」，這是真的：2.1.358 執行檔裡確實有 `Quick safety check: is this a project you created or one you trust?`（小寫 `is`，旁邊是 `terminal_too_small` 等字串），只是新版畫面用的是另一組字串。所以 🔴「執行檔含字串」不能證明畫面會顯示它（見〈建議方向〉4）。新版對話框在執行檔裡還有幾個變體：`Trust this repository?`、`Trust this repository and your home folder?`、`Yes, I trust this folder and its repository`、`Yes, I trust this repository and my home folder`、`Yes, trust every listed worktree`。這些是從字串看到的，沒有實際跑出來。

#### 【事實】12-25 日誌（使用者 BAT，只看類別與時間）

- 系統 claude 在 12-22 從 2.1.345 升到 2.1.354（`[claude-version]`，`debug-20261222-104505.log` 起），12-27 再升到 2.1.358。12-19 以後的每一份日誌，`pattern="claude folder trust"` 都是 0 次。
- 第一張 `46d4047d`：03:17:18.056 `resolved agent=default to claude-cli` → 18.058 `pty:create … → Terminal Server` → 分頁 `active=false 0x0`（背景分頁，PTY 維持 120x30）→ 19.192 `program-status probe seen` → 48.067 `terminal:wait until=agent-started … agentStarted=false` → 53.854 塔台 `read-output` → 03:18:18 使用者點開分頁（`pty.resize 126x36`）→ 22.746 `draft set cause=csi:B`（↓）→ 23.764 `buffer changed: alt` → 23.971 `session-start`。從頭到尾沒有 `launch-suspect`，也沒有 `[attention] … trust`。
- 第二張首次使用的是 `5256c9e0`（related 寫的 03:23:19 是它的建立時間；同一分鐘的 `8c8ed7ae` 派到已信任過的資料夾，1.4 s 就 `started`）：03:23:19.730 建立 → 03:23:49 `agentStarted=false` → 03:23:52 `read-output` → 03:47:21 使用者點開 → 03:47:26 ↓ → 03:47:27 `session-start`。模式和第一張一樣，也沒有 `launch-suspect`。
- 兩張的「↓ → 約 1 s 後 SessionStart」都對得上新版畫面：預設選在 `No, exit`，要按 ↓ 到 `Yes` 再按 Enter（Enter 不是草稿，所以不記日誌）。→ 當時的畫面**就是**信任提示。

#### 【事實】逐項回答查核方向

1. **派工路徑有沒有 arm watcher：有。**
   - 本機 Electron 註冊 handler 時沒有傳 `invokeHandler`（`electron/handlers/terminal.ts:124-140`），所以 helper 派工走 `createWithCommand(…, resolved.agentId)`（`electron/terminal-command-handlers.ts:1183-1187`），PTY 會記 `agentPreset`（同檔 `:894`；12-25 解析成 `claude-cli`）。
   - 500 ms 後 `writeDispatchCommand`（同檔 `:919-927`）→ `armClaudeTrustWatch`（`electron/pty-manager.ts:2508`、`:2564-2566`）。`getAgentKind` 看 `agentPreset`（`pty-manager.ts:1987-1989`），`claude-cli` 對應 `claude`（`src/lib/agent-kind.ts:29-33`），所以會 arm。arm 發生在 claude 畫出第一個畫面之前，時序沒有問題。
   - 既有單元測試 `electron/__tests__/claude-trust-prompt.test.ts:316-323`（a helper dispatch command arms it as well）也涵蓋這條路徑。
2. **輸出來源與 ANSI 處理：正常。**
   - 來源是 `enqueuePtyOutput`（`pty-manager.ts:1190`；Terminal Server 模式經 `handlePtyData` `:1041-1044`，與 direct 模式同一條路）。
   - `compactTrustText` 去掉 ANSI 與所有空白再轉小寫（`terminal-blocked-state.ts:1373-1383`），處理得了 2.1.345 以游標移動代替空白的輸出，也處理得了 2.1.354 的 OSC 8 連結（`ESC \` 結尾）。新版畫面去掉 ANSI 後文字完整，沒有被切開。
   - 問題只在比對字串：`CLAUDE_TRUST_PROMPT_MARKERS = ['Quick safety check', 'Yes, I trust this folder']`（`terminal-blocked-state.ts:1358`），新版畫面上只剩後一個。
3. **逾時、視窗、只在第一段輸出比對等限制：這次都不是原因。**
   - 觀察視窗 5 分鐘（`:1368`）、tail 16 KiB（`:1370`）：畫面在啟動後 0.5 s 內就出現，整個畫面約 0.7–1 KB。
   - 不是只比對第一段：每段輸出都接在 tail 後面比對。
   - `turnActive` 在 hook 之前是 false；使用者輸入只清 tail、不結束觀察（`:1449-1456`）。
   - 背景分頁（0x0）不影響：PTY 是 120x30，新版畫面在 40x20 也一樣完整。
4. **現在（0.8.5-pre.7 的 watcher 程式，claude 2.1.358）重現：仍然判定不到**（見上表），所以 BUG-272 從 claude 2.1.354 起實際上失效。

#### 【推論】

- 新舊畫面的切換點在 2.1.345 到 2.1.354 之間（本機只有這兩版可以比，無法再縮小範圍）。T1097（12-10）依 2.1.331 / 2.1.339 的畫面撰寫，在 12-22 升到 2.1.354 前都有效。
- 新版 `Trust this repository?` 等變體在其他情境才會出現（例如 worktree、家目錄、或資料夾本身帶有會執行的設定）。依字串判斷它們都有 `Files here can run code without asking` 與 `Yes, I trust this`，但沒有實測。

### 建議方向

1. **最小修法**（交塔台開修正單，只改 `electron/terminal-blocked-state.ts` 與它的測試、docs）：
   - 把單一標記清單改成「標記組」，任一組的字串全部出現才算提示，保留「兩個字串都要出現」這個防誤判的不變式。例如：
     - 舊版（2.1.331–2.1.345）：`['Quick safety check', 'Yes, I trust this folder']`
     - 新版（2.1.354 / 2.1.358）：`['Files here can run code without asking', 'Yes, I trust this']`
     新版這組以本次擷取的畫面驗證過：2.1.354、2.1.358、git repo、40x20、經 bash 全部命中。依字串判斷也涵蓋 repository / 家目錄變體（【推論】）。要更保守，可以改用只實測過的 `['Trust this folder?', 'Yes, I trust this folder']`，代價是 repository 變體不涵蓋。
   - `hasClaudeTrustPrompt` 改成任一組全中；`CLAUDE_TRUST_PROMPT_CLI_VERSIONS` 補 `2.1.354`、`2.1.358`。
   - `CLAUDE_TRUST_PROMPT_LABEL`、日誌格式、arm / clear 規則都不變。
2. **要補的測試**（`electron/__tests__/claude-trust-prompt.test.ts`）：
   - 新增 2.1.354 形狀的 fixture（標題＋路徑＋OSC 8 連結以 `ESC \` 結尾＋`❯ No, exit`＋`Yes, I trust this folder`），`hasClaudeTrustPrompt` 與 watcher（含 helper 派工路徑）都要判定到。
   - 保留舊 fixture。
   - 反例：新舊各組只出現一個字串時 false。
   - `:53` 對 `CLAUDE_TRUST_PROMPT_MARKERS` 的精確斷言要跟著新常數改。
3. **T1097 的不變式不受影響**：仍然只讀、不寫 PTY、不進 `blocked` / `agentStarted` / 查詢回傳、不影響 `--wait-started`（派到沒信任過的資料夾仍回 `unconfirmed`）。改的只有比對字串。docs `docs/agent-guide/worker-launch-confirmation.md`（`:87` / `:127`）、`docs/agent-guide/worker-tab-recycle.md`（`:37` / `:83`）、CLAUDE.md 兩處（如果常數改名）要一起更新。
4. **升版檢查要改方法**：「執行檔含字串」不能證明畫面會顯示（2.1.358 仍含舊字串，畫面卻已改版）。claude 升版時改成實際擷取一次信任畫面：在 ConPTY 中於全新暫存資料夾啟動、不作答就結束，再用 `hasClaudeTrustPrompt` 判定。建議寫進 docs 的「claude 改字串時同步改」那一段。
5. 修正單的實機驗收：用隔離 runtime 的 BAT 宣告塔台，派一張工單到全新暫存資料夾，確認出現 `[agent-command] launch-suspect … pattern="claude folder trust"` 與縮圖 ⚠️（本次沒有做這一層，見〈遭遇問題〉）。

### 建議下一步

- 塔台開 BUG（BUG-272 的回歸；claude 2.1.354 起 T1097 失效），接著開修正單：範圍是上面〈建議方向〉1–3，驗收加上第 5 點的隔離實機派工。
- 把「claude 升版時擷取信任畫面」（〈建議方向〉4）寫進修正單的 docs 範圍，或另開一張小單。

### Renew 歷程
無

### 遭遇問題

- 沒有另外起隔離的 BAT 實例做完整派工重現。原因：
  - 根因在 BAT 之下的那一層就能確定：同一個 ConPTY 輸出，直接餵給產品 watcher 原始碼就判定不到。
  - 查核方向 ① 的 arm 路徑已由程式碼行號、既有單元測試、12-25 日誌的 `resolved agent=… claude-cli` 三方面確認。
  - 起一個隔離 BAT、宣告塔台、派工的成本與風險，高於它在這裡能多給的證據。
  建議在修正單的實機驗收時做這一層（〈建議方向〉5）。
- 重現時 claude 是以使用者本機的 Claude 設定啟動的（不作答、15–18 s 後就結束程序）。沒有讀寫 `~/.claude.json`，也沒有選 Yes，所以不會新增資料夾信任紀錄。claude 啟動時自己會不會更新啟動計數一類的欄位，本次沒有檢查。

### 回報時間

2027-01-02T15:13:46+08:00

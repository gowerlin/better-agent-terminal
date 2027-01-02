---
schema_version: 1
schema_kind: workorder
id: T1205
title: "修 BUG-291：claude 信任提示比對改成新舊兩組標記（任一組全中才算），補 2.1.354+ 畫面測試、docs 升版檢查改為實際擷取；隔離實例實機派工驗收"
type: bugfix
status: DONE
started_at: "2027-01-02T15:18:24+08:00"
updated_at: "2027-01-02T15:24:35+08:00"
completed_at: "2027-01-02T15:24:35+08:00"
session_ids:
  - "dbb0eb20-d027-4b9c-9b86-a8425b2a4f4f"
repo: better-agent-terminal
project: BUG-291
priority: P2
sizing: S
isolation: worktree
created_at: "2027-01-02T15:17:01+08:00"
depends_on:
  - T1203
related:
  - "U-302：A（D1153）；BUG-291；根因與修法照 T1203 回報區〈調查結論〉〈建議方向〉1～5（ConPTY 擷取的新版畫面與行號都在那裡）"
  - "BUG-272 / T1097（`ClaudeTrustPromptWatcher`、`hasClaudeTrustPrompt`、`CLAUDE_TRUST_PROMPT_MARKERS`、`CLAUDE_TRUST_PROMPT_CLI_VERSIONS`、`CLAUDE_TRUST_PROMPT_LABEL`，`electron/terminal-blocked-state.ts`）；測試 `electron/__tests__/claude-trust-prompt.test.ts`"
  - "CLAUDE.md「Worker 啟動確認（T0600，D154）」節（信任提示那一句：claude 改字串時同步改）；`docs/agent-guide/worker-launch-confirmation.md`、`docs/agent-guide/worker-tab-recycle.md`；隔離 BAT 寫法範本 `e2e/t1200-acceptance-pre7.spec.ts`"
affects_files:
  - electron/terminal-blocked-state.ts
  - electron/__tests__/claude-trust-prompt.test.ts
  - docs/agent-guide/worker-launch-confirmation.md
  - docs/agent-guide/worker-tab-recycle.md
  - CLAUDE.md
  - _ct-workorders/T1205-fix-claude-trust-prompt-marker-sets.md
renew_count: 0
worker_question_timeout: 30
interaction:
  mode_hint: yolo
  interactive: false
  intervention_type: context-dependent
memory_overrides:
  - "🔴 修法（T1203〈建議方向〉1）：單一標記清單改成標記組，任一組的字串全部出現才算提示，保留「兩個字串都要出現」的防誤判不變式。舊組 `['Quick safety check', 'Yes, I trust this folder']`（2.1.331～2.1.345）、新組 `['Files here can run code without asking', 'Yes, I trust this']`（2.1.354 / 2.1.358 實測；依字串也涵蓋 repository / 家目錄變體，未實測——回報區寫明）。`CLAUDE_TRUST_PROMPT_CLI_VERSIONS` 補 `2.1.354`、`2.1.358`。`CLAUDE_TRUST_PROMPT_LABEL`、日誌格式、arm / clear 規則、比對前的 `compactTrustText` 處理都不變。"
  - "🔴 T1097 不變式不變：只讀輸出、不寫 PTY、不進 `blocked` / `agentStarted` / 查詢回傳、`--wait-started` 照舊（派到沒信任過的資料夾仍回 `unconfirmed`）。"
  - "🔴 測試（T1203〈建議方向〉2）：新增 2.1.354 形狀 fixture（標題＋路徑＋OSC 8 連結以 `ESC \\` 結尾＋`❯ No, exit`＋`Yes, I trust this folder`），`hasClaudeTrustPrompt` 與 watcher（含 helper 派工路徑）都判定到；保留舊 fixture；新舊各組只出現一個字串時 false；原本對 `CLAUDE_TRUST_PROMPT_MARKERS` 的精確斷言跟著新常數改。fixture 路徑用 `<暫存資料夾>` 類的假路徑，不放家目錄。"
  - "🔴 docs（〈建議方向〉3、4）：兩份 docs 的比對字串與版本改寫；「claude 改字串時同步改」那段改成升版檢查方法＝在 ConPTY 於全新暫存資料夾啟動 claude、不作答就結束，擷取輸出後用 `hasClaudeTrustPrompt` 判定（不可只看執行檔含字串，2.1.358 仍含舊字串但畫面不顯示）。CLAUDE.md 只在常數改名時改「Worker 啟動確認」那一句，字數不得增加（目前約 99,99x，上限 100,000；同時有 T1202 在改 CLAUDE.md，能不改就不改）。"
  - "🔴 實機驗收（〈建議方向〉5）：以隔離 runtime（照 `e2e/t1200-acceptance-pre7.spec.ts` 的隔離寫法；開發建置或安裝版 exe 皆可，寫明用哪個）在隔離實例內宣告塔台，用 helper 派一張工單到**全新**暫存資料夾（claude 從沒信任過），確認隔離實例日誌出現 `[agent-command] launch-suspect … pattern=\"claude folder trust\"`、分頁縮圖 ⚠️（`blockedReason: 'trust'` 推送）；🔴 不在提示上選 Yes、不讓 claude 進入模型回合，記完證據就結束。可寫成暫時 spec 放 temp，不 commit；要 commit 成 e2e spec 則需加進 affects_files 前先問塔台。不碰使用者正在用的 BAT 與 `~/.claude.json`；結束後確認沒有 `*t1205*` runtime 目錄、程序、暫存資料夾殘留。"
  - "🔴 關卡：`npm run typecheck:electron` = 0、`npm run typecheck` = 0、`npx vitest run electron/__tests__/claude-trust-prompt.test.ts` 全過、`npm run test:unit` 綠（負載逾時的既知偶發單跑通過即可）、`npx vite build` exit 0。worktree 沒有 `node_modules` 時以 junction 指到主 checkout，收尾移除。"
  - "🔴 公開 repo（D176）：程式、測試、docs、回報不寫家目錄路徑、真名、權杖。yolo：不得問使用者；問題依 ct-exec § Questions For Tower 問塔台。Git：只 commit affects_files；不 push。"
---

# T1205 — 修 BUG-291：信任提示比對改成標記組

## 元資料
- **工單編號**：T1205
- **任務名稱**：claude 2.1.354+ 信任畫面的偵測
- **狀態**：DONE（塔台收單改正：工單用 DONE，BUG-291 用 FIXED，L177）
- **建立時間**：2027-01-02 15:17 (UTC+8)
- **intervention_type**：context-dependent

## 工作量預估
- **預估規模**：小
- **Context Window 風險**：低
- **降級策略**：程式與測試先完成；實機驗收做不到時回報 PARTIAL 並寫原因。

## 背景

T1203 查證：claude 2.1.354 起信任畫面改成「Trust this folder? … Files here can run code without asking … Yes, I trust this folder」，沒有 `Quick safety check`；T1097 要兩個標記都出現，所以永遠判定不到（BUG-291）。watcher 的 arm、輸出來源、ANSI 處理都正常，只需改比對字串。

## 任務指令

照 memory_overrides 第 1～5 點實作、測試、寫 docs、實機驗收，第 6 點跑關卡，回報。

## 驗收條件

- 新舊兩種畫面都判定到；只出現一個字串時不判定。
- 隔離實例實機派工到新資料夾：有 `launch-suspect … pattern="claude folder trust"` 與 ⚠️。
- T1097 不變式不變；關卡全綠；CLAUDE.md 字數不增加。

## Sub-session 執行指示

### 執行步驟
照〈任務指令〉。

---

## 回報區

> 以下由 sub-session 填寫，請勿在指揮塔 session 中編輯

### 完成狀態

- **狀態**：FIXED。程式、測試、docs 完成，關卡全綠，隔離實例實機派工驗收 PASS。BUG-291 等塔台／使用者在正式版驗證後結案。
- **落點檢查**：PASS。C-0 `repo: better-agent-terminal` = `basename $CT_HOME` `better-agent-terminal`；C-1 工單在 `$CT_HOME/_ct-workorders/` 下，PASS；C-3 testable 5 項都存在，PASS；C-2 沒有 `branch` 欄位。`CT_HOME` 已設定、`CT_WORKTREE_BRANCH` = `ct/T1205`。`BAT_WORKSPACE_ID` = `8f9f46c0-94d8-40b7-88b4-731e5fd88bbf`（只記錄）。`CT_MODE=yolo`、`CT_INTERACTIVE=0`、`CT_RUN_MODE` 未設定。
- **Commit**：產品 `c40b8bf0`（在 `ct/T1205`，只有 affects_files 的 4 個產品檔）；工單檔 commit 在 `$CT_HOME`。沒有 push。
- **session_id**：dbb0eb20-d027-4b9c-9b86-a8425b2a4f4f

### 產出摘要

- `electron/terminal-blocked-state.ts`：`CLAUDE_TRUST_PROMPT_MARKERS` 從單一清單改成**標記組**（`readonly (readonly string[])[]`，常數名不變），`hasClaudeTrustPrompt` 改成「任一組的字串全部出現」（`some(set => set.every(…))`）。
  - 舊組 `['Quick safety check', 'Yes, I trust this folder']`（2.1.331～2.1.345）。
  - 新組 `['Files here can run code without asking', 'Yes, I trust this']`（2.1.354 / 2.1.358 實測）。
  - `CLAUDE_TRUST_PROMPT_CLI_VERSIONS` = `2.1.331`、`2.1.339`、`2.1.354`、`2.1.358`。
  - 註解改寫：升版時要擷取畫面再檢查，執行檔含字串不算數。
  - `CLAUDE_TRUST_PROMPT_LABEL`、日誌格式、arm / clear 規則、`compactTrustText` 都沒改。
- `electron/__tests__/claude-trust-prompt.test.ts`（23 項，原本 19 項）：
  - 新增 2.1.354 形狀的 fixture `PROMPT_2354`：標題、`<temp-folder>` 假路徑、以 `ESC \` 結尾的 OSC 8 連結、`❯ No, exit`、`Yes, I trust this folder`；斷言 fixture 裡沒有 `Quick safety check`。
  - `hasClaudeTrustPrompt` 判定到新畫面、T1203 擷取的純文字形狀，以及 repository / 家目錄變體（變體取自執行檔字串，沒有實際跑出來）。
  - 反例：新組只出現一個字串、舊組只出現一個字串、兩組各出現一個字串，都是 false。
  - watcher：新畫面切在 `ESC` 與 `\` 之間、切在標記字串中間都判定到；日誌只有 id 前 8 碼與 pattern。
  - PtyManager＋notifier：啟動命令與 helper 派工（`holdInputForDispatch` / `writeDispatchCommand`）兩條路徑都推送 `trust`；`getBlockedState` / `agentStartedAt` 不變；只寫入啟動命令；日誌不含輸出。
  - 精確斷言改成新的常數；舊 fixture 與舊測試全部保留。
- `docs/agent-guide/worker-launch-confirmation.md`：
  - 「方案 B」改寫比對規則：標記組、兩組字串與版本、變體沒有實測。
  - 「claude 改字串時同步改」改成升版檢查方法：在 ConPTY（repo 的 `@lydell/node-pty`，120x30）於全新暫存資料夾啟動 claude、不作答、結束程序，用 `hasClaudeTrustPrompt` 判定；不能只看執行檔（2.1.358 仍含舊字串）。
  - 〈驗證〉段的測試說明也一起更新。
- `docs/agent-guide/worker-tab-recycle.md`：信任提示那句補上新舊兩種畫面。
- `CLAUDE.md`：**沒有改**。常數名沒變，工單規定只有改名時才改，字數沒增加。
- 連帶修改：無。

#### 驗證（validated_sha = head_sha = `c40b8bf0`）

| 關卡 | 結果 |
|---|---|
| `npm run typecheck:electron` | 0（改動後、commit 前跑一次；commit 後在 HEAD 再跑一次） |
| `npm run typecheck` | 0（同上，兩次） |
| `npx vitest run electron/__tests__/claude-trust-prompt.test.ts` | 23 / 23 通過（同上，兩次） |
| `npm run test:unit` | exit 0：716 個測試檔通過、2 個略過（718）；12,483 項通過、44 項略過，沒有失敗 |
| `npx vite build` | exit 0 |

`test:unit` 與 `vite build` 跑的是 commit 前的工作樹，內容與 `c40b8bf0` 相同：commit 後 `git status` 是空的，`git diff` base..HEAD 只有這 4 個檔。所以沒有在 HEAD 重跑這兩項。

#### 實機驗收（〈建議方向〉5）：PASS

- **受測對象**：開發建置（worktree 的 `npx vite build` 產物），內嵌 claude `2.1.354 (Claude Code)`。
- **隔離方式**：照 `e2e/t1200-acceptance-pre7.spec.ts` 的隔離寫法。隔離 runtime 是 `--runtime=e2e-t1205-<ts>`，有自己的 userData 與 RemoteServer port；不繼承 `BAT_*` / `CT_*` / `CLAUDECODE` / `CLAUDE_CODE_*` / `ANTHROPIC*`；helper 只連這個實例，日誌寫到暫存資料夾。
- **腳本**：暫時 spec `e2e/t1205-tmp-trust-acceptance.spec.ts`，跑完已刪除，沒有 commit。
- **步驟與證據**：
  1. Tower 分頁 `--set-role tower --terminal-id <Tower> --mode yolo` → exit 0。
  2. 工作區資料夾是 `%TEMP%` 下新建的 `fresh-<ts>`，claude 從沒信任過；工作區預設 agent 是 `claude-cli`。
  3. helper 派工 `--notify-id <Tower> --workspace … --skill ct-exec --workorder T9305` → exit 0。日誌 `resolved agent=default to claude-cli source=workspace … workspaceSource=tower-terminal`。
  4. 隔離實例日誌：`[agent-command] launch-suspect terminal=d0b1b1e9 pattern="claude folder trust" after=921ms`。
  5. `[attention] terminal=d0b1b1e9… → blocked reason=trust pendingQuestions=0 windows=1`。
  6. Worker 縮圖 ⚠️：`.worker-badge.blocked`，`data-blocked-reason="trust"`，tooltip「等待使用者：claude 在問是否信任這個資料夾，到該分頁選擇」。截圖已拍。
  7. Worker 畫面（只記布林值）：`Trust this folder?` 有、`Files here can run code without asking` 有、`Yes, I trust this folder` 有、`Quick safety check` **沒有**。確認是新版畫面。
  8. T1097 不變式：Worker 的 `session-start` 0 次，也就是 claude 停在提示、hook 沒有跑、沒有開始回合。
- **沒有在提示上選 Yes，也沒有輸入任何東西**。記完證據就關閉實例，PTY 樹一起結束。
- **清理**：
  - 使用者的 BAT 程序關閉前 6 個、關閉後 6 個都還在。
  - `e2e-t1205` 程序 0；`<appData>` 下 `*t1205*` 目錄 0（runtime userData 已刪）；`%TEMP%` 下 `*t1205*` 0（暫存工作區、截圖與證據檔都已刪）；Terminal Server 已結束。
  - worktree 的 `node_modules` junction 已移除，主 checkout 的 `node_modules` 仍在。

### 互動紀錄

- [15:18] 開工。yolo 模式，沒有需要問塔台的問題，沒有問使用者。
- [15:20] 照工單改用標記組，常數名維持 `CLAUDE_TRUST_PROMPT_MARKERS`，所以 CLAUDE.md 不用改。
- docs（15:20 與 15:22 之間，沒有另外取時間）：`worker-launch-confirmation.md` 第 127 行在〈CLAUDE.md 原文（T1151 移出）〉段，那段標明「逐字保留」，所以不改（改過一次，已還原）；改成更新上文「方案 B」與〈驗證〉段，上文以較新的為準。`worker-tab-recycle.md` 第 83 行沒有寫比對字串，不用改。
- [15:22] 隔離實例實機派工 PASS（見〈產出摘要〉〈實機驗收〉）。
- [15:23] 清理完成，產品 commit `c40b8bf0`，在 HEAD 重跑 typecheck ×2 與信任提示測試。

### Renew 歷程
無

### 遭遇問題

- T1203〈建議方向〉3 列了 `worker-launch-confirmation.md:127`，但那一行在「逐字保留」的 CLAUDE.md 原文段裡，所以沒有改，理由見〈互動紀錄〉15:21。
- 新組 `Yes, I trust this` 依執行檔字串也涵蓋 `Trust this repository?`、家目錄、worktree 等變體，這點沒有實測：本次只實際跑出 2.1.354 的 `Trust this folder?` 畫面。測試用的是字串形狀的 fixture。
- 實機驗收時，claude 用使用者本機的 Claude 設定啟動（同 T1203）。本 Worker 沒有讀寫 `~/.claude.json`，也沒有選 Yes，所以不會新增資料夾信任紀錄；claude 啟動時自己會不會更新啟動計數一類的欄位，沒有檢查。
- 隔離實例日誌沒有 `[claude-version]` 行，因為內嵌 runtime 不檢查版本；版本 `2.1.354` 是直接執行內嵌的 `claude.exe --version` 得到的。

### 隔離分支證據

- **branch**：`ct/T1205`
- **base_sha**：`eeb0349a15bb9d464fa64d1105461183db24bf1e`
- **validated_sha**：`c40b8bf05a5c0040b39e9ad5d7f019078f3b3f82`（在 HEAD 重跑 typecheck ×2 與信任提示測試；`test:unit` / `vite build` 跑的是相同內容的工作樹，見〈驗證〉）
- **head_sha**：`c40b8bf05a5c0040b39e9ad5d7f019078f3b3f82`
- `git -C "$CT_WORKTREE" status --porcelain`：空

### 回報時間

2027-01-02T15:23:45+08:00

## 塔台收尾補記

- 2027-01-02 15:26：工單狀態 FIXED → DONE（工單終態用 DONE，FIXED 是 BUG 狀態，L177）；BUG-291 → FIXED。合併因 main 在 base 之後多了 T1204 產品檔，改派合併工單 T1206（模式 ②，D1156）。

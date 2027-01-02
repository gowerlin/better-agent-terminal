---
schema_version: 1
schema_kind: workorder
id: T1205
title: "修 BUG-291：claude 信任提示比對改成新舊兩組標記（任一組全中才算），補 2.1.354+ 畫面測試、docs 升版檢查改為實際擷取；隔離實例實機派工驗收"
type: bugfix
status: IN_PROGRESS
started_at: "2027-01-02T15:18:24+08:00"
updated_at: "2027-01-02T15:18:24+08:00"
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
- **狀態**：IN_PROGRESS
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

### 產出摘要

### 互動紀錄

### Renew 歷程
無

### 遭遇問題

### 隔離分支證據

### 回報時間

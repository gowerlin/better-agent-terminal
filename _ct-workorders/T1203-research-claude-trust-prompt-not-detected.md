---
schema_version: 1
schema_kind: workorder
id: T1203
title: "研究：派工到第一次使用的資料夾時 claude 疑似停在「信任此資料夾」，但 T1097 的偵測（`launch-suspect` / ⚠️ `trust`）沒有記錄——重現並找出原因（不改產品程式）"
type: research
status: PENDING
repo: better-agent-terminal
project: PLAN-067
priority: P2
sizing: M
created_at: "2027-01-02T15:04:51+08:00"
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

### 互動紀錄

### 調查結論

### 建議方向

### 建議下一步

### Renew 歷程
無

### 遭遇問題

### 回報時間

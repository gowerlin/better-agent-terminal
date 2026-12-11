---
schema_version: 1
schema_kind: workorder
id: T1126
title: "修 BUG-279：待辦分頁回答早於塔台選單出現時選單卡住——新問題的回答在回合中先扣住、選單題號都已回答就自動 Esc"
type: bugfix
status: DONE
repo: better-agent-terminal
priority: P1
sizing: M
isolation: worktree
created_at: "2026-12-12T03:04:43+08:00"
started_at: "2026-12-12T03:06:48+08:00"
updated_at: "2026-12-12T03:40:13+08:00"
completed_at: "2026-12-12T03:39:45+08:00"
session_ids:
  - "eba798ec-9e42-427f-9ede-0a13304614c3"
depends_on: []
related:
  - "BUG-279（FIXING，medium）：〈日誌判讀〉是本單的依據，動工前先讀；U-212：A（D904）"
  - "前例：T0965 / BUG-236（選單開著時的回答、BAT Esc）、T0968（讀 CT `menu_open`）、T1021 / BUG-250（選單將開 `menu-pending`）、T0971（`menuEscPreview` 提示行）、T1125（同檔大改，已在 `main`）"
  - "CLAUDE.md「塔台等使用者回答時保留 Worker 通知（T0788 / BUG-196，D227）」節的 T0965 / T0968 / T1021 段；docs `docs/agent-guide/tower-inbox.md`「選單開著時的回答（T0965）」「選單交接：讀 CT 6.4.0 的 `menu_open`（T0968）」「選單將開」"
  - "唯一實作：`electron/notify-hold.ts`（`menuEscDecision` / `menuPendingFor` / `considerMenuEsc` / `enqueueAnswer`）、`electron/terminal-blocked-state.ts`（選單紀錄）、`scripts/bat-hook.mjs`（`ask-user-question`）、`electron/bat-mcp-launch.ts`（`BAT_CLAUDE_HOOKS` / `BAT_HOOK_SET`）、`src/lib/tower-inbox.ts`（`parseMenuOpen`、待辦解析）"
affects_files:
  - electron/notify-hold.ts
  - electron/terminal-blocked-state.ts
  - electron/pty-manager.ts
  - electron/handlers/pty.ts
  - electron/__tests__/
  - scripts/bat-hook.mjs
  - scripts/__tests__/
  - tests/
  - electron/bat-mcp-launch.ts
  - plugins/bat-hooks/
  - src/lib/tower-inbox.ts
  - src/lib/__tests__/
  - src/lib/hooks-status.ts
  - src/types/notify-hold.ts
  - src/components/inbox/
  - src/locales/
  - docs/agent-guide/tower-inbox.md
  - docs/agent-guide/notify-hold.md
  - docs/agent-guide/blocked-state.md
  - CLAUDE.md
  - _ct-workorders/T1126-fix-bug279-answer-before-menu-opens.md
  - electron/preload.ts
  - src/types/electron.d.ts
  - src/lib/inbox-answer.ts
renew_count: 0
worker_question_timeout: 30
interaction:
  mode_hint: yolo
  interactive: false
  intervention_type: context-dependent
memory_overrides:
  - "🔴 不變式：只影響契約 2 塔台的待辦分頁回答（`source=answer`）；Worker 通知、`permission` / `elicitation` / `input` 不送 Esc（T0965 原則）。T0965 / T0968 / T1021 / T0971 既有路徑與測試行為不變；`electron/__tests__/notify-hold.test.ts` 不改，新測試放新檔。不做逾時自動放行之外的新自動送出：(a) 的扣住到回合結束或 5 分鐘（沿用 T1021 上限）就照常送。"
  - "🔴 hook 規則（T0590）不變：`bat-hook.mjs` 一律 exit 0、stdout 不輸出、總時限不變。新增回報的選單標題**只收符合 `^(?:[A-Z]{2,4}-)?U-\\d+$` 的 header**（CT 專案前綴形式也收），其他 header、問題文字、選項一律不讀不送、不記日誌。改 `BAT_CLAUDE_HOOKS` 或 hook 回報欄位時依 CLAUDE.md「BAT hooks 狀態與 `bat-hooks` plugin」節判斷 `BAT_HOOK_SET`、`hooks.json`、`PLUGIN_HOOK_LIST` 是否要一起升；舊 hook（不帶 header）時 (b) 不動作、其他照舊。"
  - "🔴 日誌只記題號、數量、毫秒、分頁 id 前 8 碼，不記回答內容與選單內容（D155）。"
  - "🔴 實測：hook 的 PreToolUse `tool_input.questions[].header` 欄位形狀要以 claude 2.1.x 實際 payload 為準（照 T1125 / T1088 的隔離方式，或以 claude 二進位字串推斷並在回報區註明）；不得用使用者正在用的 BAT 或其中的分頁實測。"
  - "🔴 e2e 只用隔離實例；改 `electron/**` → `npm run typecheck:electron` = 0；改 `src/**` → `npm run typecheck` = 0；`npm run test:unit` 全過（記數量）；`npm run test:legacy` 若動到 `tests/` 下的 hook 測試也要過。worktree 內先 `npm ci`。"
  - "🔴 yolo：問題依 ct-exec § Questions For Tower 問塔台，不問使用者。commit 到 `ct/T1126`，不 push、不合併。"
---

# T1126 — 修 BUG-279：回答早於選單出現時選單卡住

## 背景

使用者在待辦分頁回答塔台題目，CT 還沒打開原生選單（`menu_open` 還沒寫，或回合已結束），BAT 判定可以直接送出；幾秒後選單才打開，BAT 手上沒有待送的回答，不送 Esc，選單卡住要手動點掉。日誌 4 次，見 BUG-279〈日誌判讀〉。

## 任務

1. **(a) 新問題的回答先扣住（`menu_open` 還沒寫的情況）**：
   - 條件：契約 2 塔台、`inbox_features` 含 `menu`、回答的 `U-n` 在 `awaiting_user` 裡但不在 `menu_open.ids`（或沒有 `menu_open`）、BAT 第一次在狀態檔看到這個 `U-n` 不到 `NOTIFY_HOLD_FRESH_QUESTION_MS`（建議 60 s，常數集中在 `electron/notify-hold.ts`；「第一次看到」以 BAT 自己的單調時鐘記，不比 `created_at`）、塔台回合進行中。
   - 條件成立 → 照 T1021 `menu-pending` 扣住：選單打開就走 T0965 的 Esc 再送；回合結束、5 分鐘上限或「立即送出」照常送出。
   - 條件不成立 → 行為不變。
   - 日誌例 `menu pending … (fresh question, no menu_open yet)`。
   - 題目只有 `options: []`（自由回答，CT 不開選單）時，一律不扣住。
2. **(b) 已回答的選單自動關閉（含回合已結束的情況）**：
   - hook `ask-user-question`（PreToolUse AskUserQuestion）多回報選單的題號：每題 `header` 符合 `^(?:[A-Z]{2,4}-)?U-\d+$` 的才收，轉成短形 `U-n`。
   - 選單打開時，若**每一題**的題號都是「最近 `NOTIFY_HOLD_ANSWERED_MENU_MS`（建議 10 分鐘）內已從待辦分頁送出、而且已實際寫入 PTY（不是還在待送）的回答」→ 照 T0965 的時機與條件（使用者沒在操作、輸出安靜）送一個 Esc 關掉選單，不重送回答。
   - 有任何一題不符（沒題號、沒回答過、回答還在待送）→ 不動作，照現有規則（待送中的回答由 T0965 / T0968 處理）。
   - 日誌例 `menu esc (already answered: U-10) …`；Esc 後沒關掉 → 3 s 後不重試、記一行（同 T0965）。
   - 使用者在這段期間有輸入或點擊 → 不送。
3. **提示行**：T0971 的 `tower-inbox:menu-hint`（`menuEscPreview`）對 (a) 的扣住顯示合適的說明（例「選單即將打開，回答先保留」），三語系同步。
4. **測試**：
   - (a)：`menu_open` 未寫＋回合中＋新題 → 扣住，選單打開 → Esc → 送；回合結束 → 送；舊題（超過 60 s）→ 直接送；`options: []` → 直接送；非契約 2 → 不變。
   - (b)：BUG-279 四個案例的時序重現；部分題號已回答 → 不送 Esc；回答還在待送 → 走既有路徑；使用者輸入中 → 不送；hook 沒帶題號（舊 hook）→ 不動作。
   - hook：header 過濾（只收題號形式、前綴形式轉短形）、不記其他內容、exit 0 / 無 stdout。
   - 既有 T0965 / T0968 / T1021 / T0971 / T1125 相關測試全過；e2e `e2e/t0787-notify-into-blocked-tower.spec.ts`（隔離實例，需先 `npx vite build`）不回歸。
5. **文件**：
   - `docs/agent-guide/tower-inbox.md` 新增一節（(a)(b) 規則、常數、日誌、殘留限制）。
   - `docs/agent-guide/blocked-state.md` 的 hook 欄位說明同步。
   - CLAUDE.md「塔台等使用者回答時保留 Worker 通知」節只加一兩句（T0595）。

## 驗收

- 任務 1～5 完成；hook payload 形狀的實測與推斷分開寫。
- `npm run typecheck` / `typecheck:electron` = 0 / 0；`npm run test:unit` 全過（記數量）；t0787 e2e 通過。
- 回報區附日誌樣本（去識別），並逐條確認 `memory_overrides` 第 1～3 點。

---

## 回報區

### 待塔台決策

#### Q-1：任務 1 (a) 與任務 3 的提示行需要視窗把「題目首見多久、有沒有選項」傳給主機，要改 3 個不在 `affects_files` 的檔，可以擴大範圍嗎？
- 提問時間：2026-12-12T03:09:57+0800
- 選項：[A] 擴大：加入 `electron/preload.ts`（`towerInbox.answer` / `menuHint` 多傳一個選用的 `questions`）、`src/types/electron.d.ts`（型別）、`src/lib/inbox-answer.ts`（`sendInboxAnswer` 轉傳）；舊主機忽略新欄位 / [B] 不擴大：(a) 只在主機判斷（不知道首見時間與 `options: []`，回合中所有不在 `menu_open` 的回答都扣住），偏離任務 1 的條件 / [C] 其他：________
- Worker 建議：[A]。首見時間只有讀 `_tower-state.md` 的視窗知道（主機不讀狀態檔），`options: []` 也只有視窗知道；preload 現在只轉傳 `{ terminalId, text, menu }`，不改就傳不過去。三處都是加一個選用欄位，舊主機 / 舊視窗行為不變。
- 影響範圍：任務 1 (a)、任務 3（提示行）、相關測試；(b)、hook、文件不受影響
- 阻塞：否（先做 (b)、hook、tracker、主機端 (a) 的判斷；視窗接線等答覆）

### 完成狀態

- **狀態**：FIXED（實作與自動驗證完成，待實機驗收：BUG-279 四種時序在真塔台上是否不再卡選單）
- **session_id**：eba798ec-9e42-427f-9ede-0a13304614c3
- **落點檢查**：PASS — C-0 `repo` = `better-agent-terminal`，`basename "$CT_HOME"` = `better-agent-terminal`；C-1 工單在 `$CT_HOME/_ct-workorders/` 下；C-3 抽查的 `affects_files` 皆存在；C-2 工單沒有 `branch` 欄位。`CT_HOME` = 主 checkout、`CT_WORKTREE_BRANCH` = `ct/T1126`、`BAT_WORKSPACE_ID` = `cc0afc4a-57e9-4f41-b2ed-a2d8bac9e36b`（只記錄）。
- **branch**：`ct/T1126`
- **base_sha**：`36510d39fc34e15785d07614c756e01f88fa7831`
- **validated_sha**：`00639c183140ff9e20ff679554235211670bd910`
- **head_sha**：`00639c183140ff9e20ff679554235211670bd910`
- **Commit**（worktree，未 push、未合併）：`23fdcc70` fix(T1126): BUG-279 inbox answer before the Tower's menu opens；`00639c18` fix(T1126): new log lines name the tab by its first 8 characters

### 實作摘要

- **(a) 新問題的回答先扣住**（`electron/notify-hold.ts`）：新常數 `NOTIFY_HOLD_FRESH_QUESTION_MS` = 60 s；`freshQuestionIds`（有選項、首見 < 60 s、不在 `menu_open.ids`，只在 CT 宣告 `menu` 且視窗送了 `questions` 時）、`freshPendingFor`（`menuPendingFor` 的條件去掉 `menu_open`，上限沿用 `NOTIFY_HOLD_MENU_OPENED_BEFORE_MS` 5 分鐘，從保留起算）、`menuPending` 併入；選單打開時 `freshMenuEscDecision` 決定能不能送 T0965 的 Esc（紀錄的題號有這題；hook 沒帶題號 → 照 T0965；紀錄早於這題被看到 / 晚於保留起 5 分鐘 → 不送）。T1021 的判斷、日誌原文與計時不動（只有「不是因 `menu_open` 而扣住」時改走新日誌與以保留時間起算的計時器）。
- **(b) 已回答的選單自動關閉**：新常數 `NOTIFY_HOLD_ANSWERED_MENU_MS` = 10 分鐘；回答的 Enter 發出後記下題號（`noteAnswered`）；`onBlockedChange` → `considerAnsweredMenu`：每題有題號、都回答過、沒有待送的回答、沒有草稿、使用者沒動 → 照 T0965 的輸入 / 輸出安靜條件送一個 Esc；PTY 回應 → `closeQuestionMenu('BAT Esc (already answered)')`；3 s 沒回應記一行、不重試；使用者輸入 / 點擊 → 放棄。PTY 結束、recovery、dispose 清掉。
- **hook**（`scripts/bat-hook.mjs`）：`askMenuIds` 只讀 `tool_input.questions[].header`，符合 `MENU_HEADER_PATTERN` = `^(?:[A-Z]{2,4}-)?(U-\d{1,9})$` 的轉短形、去重，連同題數 `menuQuestions` 送出；**至少一題是題號才送**（其他選單的回報與修正前逐字相同）；`bat-scripts.log` 多 `menuIds` / `menuQuestions`。
- **tracker / handler / PtyManager**（`electron/terminal-blocked-state.ts`、`electron/pty-manager.ts`）：`parseHookMenuIds` 檢查（不合 → 忽略、不報錯）；選單紀錄存 `menuIds`（`questionMenuIds`、`getQuestionMenuIds`）；下一個 `ask-user-question` 取代、沒帶就清掉；沒帶時 `reportHookEvent` / `report` 呼叫仍是 6 個參數（既有 `toHaveBeenCalledWith` 不變）。
- **視窗**（Q-1：A）：`src/lib/tower-inbox.ts` 新增 `InboxQuestionInfo`、`checkInboxQuestionInfos`（非負整數、≤ 24 h、`U-n`、≤ 20 筆、不重複；不合 → 整個當作沒帶）、`AwaitingFirstSeen` / `awaitingFirstSeen`（本視窗單調時鐘、只在記憶體）、`inboxQuestionInfos`、`freshQuestionCandidates`；`useInboxModel` 渲染時記首見；`AwaitingList` 只在目標塔台分頁 attention `busy` 且題目是候選時附 `questions`；preload 新增 `answerWithQuestions` / `menuHintWithQuestions`（`answer` / `menuHint` 原簽名與傳送物件逐字不變，既有原始碼守門照過）；`sendInboxAnswer` 第 4 參數；`src/types/electron.d.ts`、`src/types/notify-hold.ts`（`fresh?`）。
- **提示行**：`menuEscPreview(id, menu | null, questions?)` 回 `fresh`（有 `questions` 時才有這個鍵）；`tower-inbox:menu-hint` 在有 `questions` 時接受 `menu: null`；新 hook `src/components/inbox/useInboxFreshHint.ts` 顯示「塔台剛提出此題、選單即將打開：在這裡回答會先保留，選單打開後先關掉選單再送出」（`inbox.answer.menuPendingHint`，三語系）。T0971 的 `useInboxMenuHint` 未改。
- **文件**：`docs/agent-guide/tower-inbox.md` 新節「回答早於選單出現（T1126 / BUG-279…）」（規則、常數、日誌、已知限制、測試）；`docs/agent-guide/blocked-state.md` 的 hook 欄位與選單紀錄兩處；CLAUDE.md「塔台等使用者回答時保留 Worker 通知」節加一點（兩句）。
- **`BAT_HOOK_SET` 不升**：事件清單不變（`BAT_CLAUDE_HOOKS`、`hooks.json`、`PLUGIN_HOOK_LIST` 都不用改）；plugin 的 launcher 執行同一支 `bat-hook.mjs`，新欄位自動帶上；升版會讓已裝 plugin 的使用者被誤標 `plugin-outdated`。

### 變更檔案

`electron/notify-hold.ts`、`electron/terminal-blocked-state.ts`、`electron/pty-manager.ts`、`electron/preload.ts`、`scripts/bat-hook.mjs`、`src/lib/tower-inbox.ts`、`src/lib/inbox-answer.ts`、`src/types/notify-hold.ts`、`src/types/electron.d.ts`、`src/components/inbox/InboxLists.tsx`、`src/components/inbox/useInboxModel.ts`、`src/components/inbox/useInboxFreshHint.ts`（新）、`src/locales/{en,zh-TW,zh-CN}.json`、`docs/agent-guide/tower-inbox.md`、`docs/agent-guide/blocked-state.md`、`CLAUDE.md`；新測試 `electron/__tests__/notify-hold-answer-before-menu-t1126.test.ts`、`electron/__tests__/terminal-blocked-menu-ids-t1126.test.ts`、`scripts/__tests__/bat-hook-menu-ids-t1126.test.mjs`、`src/lib/__tests__/tower-inbox-question-age-t1126.test.ts`、`src/components/inbox/__tests__/inbox-answer-before-menu-t1126.test.tsx`。未動 `electron/handlers/pty.ts`、`electron/bat-mcp-launch.ts`、`plugins/bat-hooks/`、`src/lib/hooks-status.ts`、`docs/agent-guide/notify-hold.md`、`tests/`。

### 驗證

| 閘門 | 結果 |
|---|---|
| `npm ci`（worktree） | exit 0 |
| `npm run typecheck`（`00639c18`） | 0 |
| `npm run typecheck:electron`（`00639c18`） | 0 |
| `npm run test:unit`（`00639c18`，清掉 `BAT_*` / `CT_*` / session 變數） | 645 檔 passed / 2 skipped；11574 passed / 44 skipped / 0 failed |
| 新測試 | 5 檔 44 項全過（notify-hold 23、tracker 4、hook 4、tower-inbox 4、元件 9；tracker 在第二個 commit 多一個斷言） |
| 既有 T0965 / T0968 / T1021 / T1022 / T0971 / T1125 / T0908 / T1073 測試 | 未修改，全過（`notify-hold.test.ts` 未改） |
| e2e `e2e/t0787-notify-into-blocked-tower.spec.ts`（隔離 runtime `e2e-t0788c-…`，`npx vite build` 後、清掉 `BAT_*` / `CT_*`） | 2 passed（6.8 min）；Terminal Server 已結束、runtime userData 已移除 |
| `npm run test:legacy` | 未跑：本單沒動 `tests/` |

- e2e 跑在 `23fdcc70` 的內容（當時未 commit 的工作樹）上；之後的 `00639c18` 只改 3 行日誌的分頁 id 寫法、一個測試斷言與文件一個字樣，產品行為沒變，未重跑 e2e（單元與型別閘門已在 `00639c18` 重跑）。
- 開發中曾有 11 個既有測試失敗（視窗在 T0968 的情境多送參數、preload 原始碼守門逐字比對、hook 對非題號選單多送欄位）。處置都是改實作、不改舊測試：只在塔台回合中且題目是候選時才帶 `questions`、新增 preload 方法而不改舊方法、hook 只在有題號時才多送。

### hook payload 形狀：實測與推斷分開

- **推斷**（內嵌 `@anthropic-ai/claude-code` 2.1.331 `claude.exe` 二進位字串）：AskUserQuestion 的輸入 schema 為 `questions: I(e).min(1).max(4)`，每題 `question: string`、`header: r().describe("Very short label displayed as a chip/tag (max ${cxl} chars)…")`、`cxl=12`、`options` 2–4 項；PreToolUse hook 的 `tool_input` 即工具輸入。`header` 只有描述寫 12 字、schema 未見長度限制，`askMenuIds` 另以 ≤ 32 字防禦。`XXXX-U-12345` 等長形題號剛好 12 字。
- **實測**：未以真模型觸發 AskUserQuestion（照 T1125 / T1088 的隔離方式用假 API key 無法產生工具呼叫）；`scripts/__tests__/bat-hook-menu-ids-t1126.test.mjs` 以 claude 的 payload 形狀餵整支腳本：exit 0、stdout 空、`bat-scripts.log` 只有 `menuIds` / `menuQuestions`，不含問題、選項與非題號 header。真塔台的 `header` 是否寫題號取決於 CT（CT 端慣例），未在本單驗證。

### 日誌樣本（以假分頁 id 執行 `NotifyHoldController` 產生，tsx）

```
[tower-inbox] answer menu terminal=0123abcd-ffff-4444-8888-000000000000 menu_open=none
[notify-hold] held terminal=0123abcd-ffff-4444-8888-000000000000 source=answer reason=menu-pending part=text len=6 queued=1
[notify-hold] menu pending terminal=0123abcd holdId=h-1 (fresh question, no menu_open yet: U-59 age=2140ms; held until the menu opens or the turn ends)
[notify-hold] menu pending ended terminal=0123abcd-ffff-4444-8888-000000000000 holdId=h-1 (the menu opened)
[notify-hold] menu esc terminal=0123abcd-ffff-4444-8888-000000000000 holdId=h-1 (question; fresh question U-59)
[notify-hold] menu esc answered terminal=0123abcd-ffff-4444-8888-000000000000 holdId=h-1 (the menu closed)
[notify-hold] sent terminal=0123abcd-ffff-4444-8888-000000000000 source=answer reason=menu-pending part=text len=6
[notify-hold] menu esc (already answered: U-10) terminal=0123abcd
[notify-hold] menu esc answered terminal=0123abcd ids=U-10 (already answered; the menu closed)
[blocked] terminal=0123abcd question menu ids=U-9 questions=1
```

（`held` / `menu pending ended` / `menu esc … (question…)` / `menu esc answered … holdId` / `sent` 是 T0788 / T0965 / T1021 既有的日誌行，格式未改；本單只在 `menu esc` 行尾加 `; fresh question U-n`。）

### memory_overrides 逐條確認

1. ✅ 只影響契約 2 塔台的待辦分頁回答：(a) 只在 `enqueueAnswer` 與 answer 項目上判斷，(b) 只在契約 2、PtyManager 有 `closeQuestionMenu` / `getQuestionMenuIds` 時動作；Worker 通知、`permission` / `elicitation` / `input` 不送 Esc（(b) 只在 `question` 或選單紀錄時看）。T0965 / T0968 / T1021 / T0971 路徑未改、測試未改且全過；`notify-hold.test.ts` 未改，新測試都是新檔。(a) 的扣住到回合結束 / 5 分鐘 / 立即送出就照常送，沒有其他自動送出；(b) 只送 Esc、不送回答。
2. ✅ hook：一律 exit 0、stdout 不輸出、總時限不變（整支腳本測試）；只收符合 `^(?:[A-Z]{2,4}-)?U-\d+$` 的 header（前綴形式轉短形），其他 header、問題文字、選項不送不記；`BAT_HOOK_SET`、`hooks.json`、`PLUGIN_HOOK_LIST` 判斷後不升（理由見實作摘要）；舊 hook（不帶題號）時 (b) 記 `no menu ids` 不動作，其他照舊。
3. ✅ 新日誌行只記題號、數量、毫秒、分頁 id 前 8 碼（`00639c18` 把 (a) 的新日誌、`answer questions ignored`、tracker 的 `question menu ids` 改成前 8 碼），不記回答內容與選單內容。沿用的既有日誌行維持原格式（完整 id）。

### 相關通過案例判定

工單沒有〈相關通過案例〉段落；BAT 沒有客戶驗收案例表，不適用。

### 遭遇問題

- 子元件的 effect 先於父元件執行：首見時間原本在 `useInboxModel` 的 effect 記，提示行第一次查詢時還沒記到 → 改在渲染時記（同一清單重複記結果不變）。
- `affects_files` 原本缺 preload／型別／`inbox-answer.ts`：以 Q-1 問塔台，答 A（附三個條件，已照做：只傳時間長度、主行程範圍檢查、channel 照舊拒絕 helper 且沒帶新欄位逐字不變）。

### 已知限制與後續

- 「首見」以本視窗為準：視窗重新載入 / 待辦分頁首次載入後 60 s 內，回合進行中回答舊題也會被扣住到選單打開 / 回合結束 / 5 分鐘。
- 視窗的 `busy` 晚到時不帶 `questions`，(a) 不成立，改由 (b) 在選單打開後關掉。
- (b) 依 CT 把題號寫在 AskUserQuestion 的 `header`；CT 若以同一題號重開選單要使用者重答，也會被關掉。建議 CT 端照 `_handover-2026-12-12-menu-open-same-write.md` 讓 `menu_open` 與 `awaiting_user` 同一筆寫入，並把題號寫進 header（本單未改 CT）。
- 實機驗收建議（塔台步驟）：真塔台上 ① 題目出現就立刻回答（`menu_open` 未寫、回合中）→ 待辦分頁顯示新提示、選單打開後自動 Esc 再送；② 回合結束後回答、CT 新回合開同一題 → 選單自動關閉；看日誌 `menu pending … fresh question` 與 `menu esc (already answered: …)`。

### 子代理與 Workflow 使用

未使用。

### 互動紀錄

- [03:06] 開工：落點檢查 PASS，工單改 IN_PROGRESS（`c9cc7eb7`）。
- [03:10] Q-1（範圍：preload／型別／inbox-answer）以 BAT 通道 `--ask --submit` 送出 → 等待 16 s → 塔台答 A（同意擴大，條件：只傳時間長度、主行程範圍檢查、照舊拒絕 helper 且沒帶新欄位逐字不變並有測試）→ Action：照條件實作，`tower_question` 移除，塔台已把三個檔加進 `affects_files`。

### 塔台收單補記

- **時間**：2026-12-12T03:40:13+08:00（D909）
- 工單狀態 Worker 寫 `FIXED` → 塔台改 `DONE`（L177：`FIXED` 是 BUG 的狀態；工單範圍已完成）。BUG-279 → FIXED，待合併、發版與實機驗收。
- 核對：`--worktree-status` `ct/T1126` ahead 2（`00639c18` = validated_sha）、乾淨、`outOfScopeFiles` 空、無衝突。
- `BAT_HOOK_SET` 不升的判斷接受（事件清單不變，升版會讓已裝 plugin 的使用者被誤標 `plugin-outdated`）。(b) 依賴的 header 題號約定已由 CT 6.10.1 定為契約（D906）。
- 回收：`--close-worker T1126 --delay-ms 10000 --worktree keep` exit 0。
- 合併與發版由 U-213 決定。

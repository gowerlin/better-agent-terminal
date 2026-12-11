---
schema_version: 1
schema_kind: workorder
id: T1126
title: "修 BUG-279：待辦分頁回答早於塔台選單出現時選單卡住——新問題的回答在回合中先扣住、選單題號都已回答就自動 Esc"
type: bugfix
status: IN_PROGRESS
repo: better-agent-terminal
priority: P1
sizing: M
isolation: worktree
created_at: "2026-12-12T03:04:43+08:00"
started_at: "2026-12-12T03:06:48+08:00"
updated_at: "2026-12-12T03:06:48+08:00"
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
tower_question: open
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

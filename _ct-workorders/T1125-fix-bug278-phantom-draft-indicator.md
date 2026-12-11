---
schema_version: 1
schema_kind: workorder
id: T1125
title: "修 BUG-278：空的塔台輸入框被判定有草稿而扣住 Worker 通知——修兩種誤判、卡住時明顯標示、「我沒在輸入」回報寫日誌檢查點"
type: bugfix
status: IN_PROGRESS
repo: better-agent-terminal
priority: P1
sizing: M
isolation: worktree
created_at: "2026-12-12T02:12:51+08:00"
started_at: "2026-12-12T02:14:47+08:00"
updated_at: "2026-12-12T02:14:47+08:00"
depends_on: []
related:
  - "BUG-278（FIXING，medium）：〈日誌判讀〉是本單的依據，動工前先讀；U-210：A（D898）"
  - "前例：T1088（BUG-270 過時草稿，`DraftState.history`、草稿診斷日誌、90 s 提醒）、T0940 / BUG-227（提示期間單鍵、`SingleKeyPromptScanner` 案 B）、T0964 / T0972（`user-prompt-submit` 清草稿）"
  - "CLAUDE.md「塔台等使用者回答時保留 Worker 通知（T0788 / BUG-196，D227）」節；docs `docs/agent-guide/notify-hold.md`、`docs/agent-guide/tower-inbox.md`「通知保護」「不進輸入框的按鍵」「↑ / ↓ 瀏覽歷史回到原位（T1088）」"
  - "唯一實作：`src/lib/tower-input-draft.ts`（`trackDraft` / `trackDraftDuringPrompt` / `SingleKeyPromptScanner` / `answersSingleKeyPrompt`）、`electron/notify-hold.ts`（`NotifyHoldController`）、`src/stores/notify-hold-store.ts`、`src/components/TerminalThumbnail.tsx`（📨 待送）、`src/lib/notify-hold-reminder.ts`"
affects_files:
  - src/lib/tower-input-draft.ts
  - src/lib/__tests__/tower-input-draft.test.ts
  - electron/notify-hold.ts
  - electron/handlers/pty.ts
  - electron/__tests__/
  - src/types/notify-hold.ts
  - src/stores/notify-hold-store.ts
  - src/components/TerminalThumbnail.tsx
  - src/components/TerminalPanel.tsx
  - src/components/
  - src/lib/notify-hold-reminder.ts
  - src/locales/
  - docs/agent-guide/notify-hold.md
  - docs/agent-guide/tower-inbox.md
  - CLAUDE.md
  - _ct-workorders/T1125-fix-bug278-phantom-draft-indicator.md
renew_count: 0
worker_question_timeout: 30
interaction:
  mode_hint: yolo
  interactive: false
  intervention_type: context-dependent
memory_overrides:
  - "🔴 不變式：只影響契約 2 塔台（`towerContractStatus` `match`）；其他分頁、T0566、T0788 的 hold 規則逐字不變。🔴 不做逾時自動放行（D228）；放行只能來自使用者的動作或已確定輸入框為空的事件。T0940、T0964 / T0972、T0978、T0965 / T0968 / T1021、T1088 行為不變。`electron/__tests__/notify-hold.test.ts` 不改（CLAUDE.md），新測試放新檔。"
  - "🔴 日誌、通知、畫面都不記草稿內容、按鍵內容、選單答案，只記類別、次數、秒數、分頁 id 前 8 碼（D155 / T0964）。"
  - "🔴 公開 repo（D176）：回報區、commit、測試、文件不寫外部專案名與客戶名，一律寫「專案E」；日誌樣本去掉分頁 id 以外的路徑（使用者家目錄寫 `<使用者資料夾>`）。BAT 日誌在 `%APPDATA%/BetterAgentTerminal/Logs/`，只讀、不改、不刪。"
  - "🔴 claude 行為（任務 1 的選單自由回答、任務 2 的調查單鍵）要以實測為準：照 T1088 任務 3 的隔離方式（暫存 cwd、暫存 `CLAUDE_CONFIG_DIR`、假 API key、清掉 `BAT_*` / `CT_*` / session 變數、不送 prompt 或只觸發不呼叫 API 的畫面、Ctrl+C 結束、跑完刪除）。觸發不了的畫面就以 BUG-278 日誌與 claude 二進位字串推斷，回報區寫明哪些是實測、哪些是推斷。不得用使用者正在用的 BAT 或其中的分頁實測。"
  - "🔴 e2e 只用隔離實例；改 `electron/**` → `npm run typecheck:electron` = 0；改 `src/**` → `npm run typecheck` = 0；`npm run test:unit` 全過（記數量）。worktree 內先 `npm ci`。"
  - "🔴 yolo：問題依 ct-exec § Questions For Tower 問塔台，不問使用者。commit 到 `ct/T1125`，不 push、不合併。"
  - "（塔台補充 #1，D899）切換分頁 / 工作區 / 視窗、點擊或聚焦輸入區而沒有打字，不得設起草稿、不得消耗調查紀錄；詳見〈塔台補充（執行中 #1）〉任務 7。"
  - "（塔台補充 #2，D900）打字後又清空輸入框，要回到沒有草稿（先實測、判斷不出照舊算草稿）；詳見〈塔台補充（執行中 #2）〉任務 8。"
  - "（塔台補充 #3，D901）清空後等連續 5 秒沒有輸入才放行，不是一空即送；詳見〈塔台補充（執行中 #3）〉。"
---

# T1125 — 修 BUG-278：空的塔台輸入框被判定有草稿而扣住 Worker 通知

## 背景

使用者回報專案E 塔台「Worker 幾乎每次都卡住，要到塔台按一下 Enter」，而且當時沒在輸入。塔台讀 BAT 日誌確認：Worker 的 Enter 與提問通道都正常；卡住的是契約 2 塔台的 `draft` 保留，BAT 誤判輸入框有字。兩種情境見 BUG-278〈日誌判讀〉：

1. AskUserQuestion 選單開著時（含滑鼠點擊後 `blocked` 已清、選單仍開著）在選單的自由回答欄打字（`draft set … (during prompt)`），送出選單答案後草稿留著。
2. claude 評分調查列（`legend=rating`）出現後按數字鍵回答，`answersSingleKeyPrompt` 沒有成立，被算成草稿。

使用者另要求：卡住時畫面要能明顯看出來、讓使用者判斷；實際沒在輸入卻出現卡住標示時，可以一鍵回報並寫日誌檢查點。

## 任務

1. **修情境 1（選單內輸入）**：
   - 先實測 claude 2.1.x 的 AskUserQuestion 選單：游標停在選項上直接打字、選「Other / Type something」後打字（含 IME 一次寫入多個字元）、按 Enter 送出後，文字有沒有進主輸入框。
   - 依實測修正：選單開著時打進選單的文字不算主輸入框的草稿；或選單關閉（hook `question` 結束、`hasOpenQuestionMenu` 關閉、BAT Esc）時，清掉「只在選單開著期間設起、之後沒有再按會進輸入框的鍵」的草稿。採哪一種寫進回報區。
   - 保守方向不變：判斷不出、或選單關閉後使用者又在主輸入框打字，照舊算草稿。
2. **修情境 2（調查單鍵）**：
   - 查出 BUG-278 那次為何沒判成回答調查。候選：按鍵前的點擊 / 焦點回報（`ESC [ I` / `ESC [ O`）、滑鼠回報、終端自動回應被當成使用者寫入而 `take()` / `drop()` 掉紀錄；全形數字或 IME；紀錄過期。
   - 修正：不改輸入框的寫入（焦點回報、滑鼠回報、`isTerminalAutoReply` 類）不消耗調查紀錄。
   - 補一行診斷日誌：調查紀錄存在、但這次寫入沒被判為回答時，記原因類別（例 `single-key not answer terminal=… reason=<not-a-key|too-early|too-old|draft-before|in-paste|consumed-by=<類別>>`），不記按鍵內容。
3. **卡住時明顯標示**（契約 2 塔台，只在有 Worker 通知因 `draft` 被保留時）：
   - 塔台分頁畫面（終端區上方或下方的橫條，不搶焦點、不攔 xterm 鍵盤）與縮圖都要醒目。
   - 文字例：「⏸ Worker 通知暫停中（N 則）：BAT 依 <類別>（<多久前>）判斷輸入框有字」。
   - 按鈕：「立即送出」（同既有 📨 待送）、「我沒在輸入（回報誤判）」。
   - `reading` / `question` 等其他原因的保留，在同一橫條顯示原因即可，不加回報按鈕。
   - 既有 📨 待送、90 s 提醒保留；三語系 `src/locales/*.json` 同步。
4. **「我沒在輸入」回報與日誌檢查點**：
   - 按下後主行程寫一行固定前綴、方便週清查搜尋的檢查點：`[notify-hold] CHECKPOINT false-draft terminal=<前8碼> draftCause=<類別> draftAgeMs=<n> heldCount=<n> heldForMs=<n> keysSinceDraft=<類別×次數> duringPrompt=<yes|no> lastPrompt=<question|single-key:<legend>|none>@<距今 ms> lastMenuClose=<原因|none>@<距今 ms>`。
   - 只記類別與數字，不記內容。
   - 然後清掉該分頁的草稿狀態並放行保留的通知（使用者確認輸入框是空的，屬使用者動作，不違反 D228）。
   - IPC 沿用 notify-hold 的 proxied channel 慣例：🔴 不進 `HELPER_CHANNEL_ROLES`，handler 另拒 `ctx.helper`。
   - 如果按下時其實有草稿（使用者誤按），行為同「立即送出」；不另擋。
5. **測試**：
   - `src/lib/__tests__/tower-input-draft.test.ts`：情境 1、2 的重現與修正；保守方向的反例（選單關閉後在主輸入框打字、調查出現前就有草稿、paste 中）。
   - `electron/__tests__/` 新檔：選單關閉清草稿（或選單內輸入不設草稿）、焦點 / 滑鼠回報不消耗調查紀錄、診斷日誌、CHECKPOINT 行格式與放行、`ctx.helper` 被拒。
   - renderer 元件測試：橫條只在保留時出現、文字帶類別與時間、兩個按鈕呼叫對的 IPC、非契約 2 分頁不顯示。
   - 既有 `notify-hold.test.ts`、`tower-input-draft` 相關、T1088 診斷測試全過；e2e `e2e/t0787-notify-into-blocked-tower.spec.ts`（隔離實例，需先 `npx vite build`）不回歸。
6. **文件**：
   - `docs/agent-guide/notify-hold.md`、`docs/agent-guide/tower-inbox.md` 對應段落（含 CHECKPOINT 行格式與判讀方式）。
   - CLAUDE.md「塔台等使用者回答時保留 Worker 通知」節只加必要的一兩句（T0595）。

## 驗收

- 任務 1～6 完成；實測結果與推斷分開寫。
- `npm run typecheck` / `typecheck:electron` = 0 / 0；`npm run test:unit` 全過（記數量）；t0787 e2e 通過。
- 回報區附：橫條的截圖或文字描述（隔離實例）、CHECKPOINT 與診斷日誌樣本（去識別），並逐條確認 `memory_overrides` 第 1～3 點。
- （補充 #1）任務 7 完成：切換分頁 / 工作區 / 視窗、點擊或聚焦輸入區而沒有打字，都不會設起草稿、也不會消耗調查紀錄；回報區列出實測或測試涵蓋的每一種寫入。
- （補充 #2）任務 8 完成：打字後清空輸入框（Backspace 刪到空、Ctrl+U、Esc Esc 等實測成立的方式）回到沒有草稿；回報區寫明實測結果、採用的判斷方式 (a) / (b) 與理由，以及保守方向的反例測試。
- （補充 #3）清空後的放行要先等連續 5 秒沒有輸入（`NOTIFY_HOLD_DRAFT_EMPTIED_QUIET_MS`），期間打字就回到有草稿；Enter、Ctrl+C、hook 與兩個按鈕的放行時機不變；橫條顯示倒數。

## 塔台補充（執行中 #1）

- **時間**：2026-12-12T02:17:34+08:00
- **來源**：使用者追加需求（D899）：「切換頁籤或工作區或 focus 到輸入區但未輸入，不應被當有輸入」。
- **任務 7（新增，範圍內）**：以下動作只要使用者沒有打字，都**不得**設起草稿、清掉草稿判斷依據，也**不得**消耗評分調查的紀錄（`SingleKeyPromptScanner.take()`）：
  - 切換 BAT 分頁、切換工作區、切換或還原視窗（含 `focus regain`）。
  - 點擊塔台分頁或輸入區、讓 xterm 取得焦點。
- 盤點這些動作會不會經 `onData` → `pty:write` 寫進 PTY：焦點回報 `ESC [ I` / `ESC [ O`（DECSET 1004）、滑鼠回報、終端自動回應（`isTerminalAutoReply`）、切換分頁時的重繪或 resize 回覆，以及其他實際會出現的寫入。
- 確保每一種寫入在 `trackDraft` / `trackDraftDuringPrompt` 都是中性：不設草稿、不結束 T1088 的 ↑↓ 瀏覽、不算進 `keys:` 計數裡的可列印鍵。
- 「不算使用者輸入」的既有語意（`lastUserInputAt`、`--close-worker` 取消、用量限制等待取消、blocked 清除）**不在本任務範圍**，維持原樣；只改草稿判斷與調查紀錄。若發現兩者共用同一個判斷、改一邊會動到另一邊，先問塔台。
- **測試**：每一種寫入各一個案例（無草稿時不設、調查紀錄存在時不消耗、↑↓ 瀏覽中不結束）。
- **CHECKPOINT**：`keysSinceDraft` 要分得出這些中性寫入（例 `focus×2`），方便日後判讀。

## 塔台補充（執行中 #2）

- **時間**：2026-12-12T02:22:29+08:00
- **來源**：使用者追加需求（D900）：「曾經輸入又清空輸入區後應該也算沒有輸入」。這也是 BUG-270 收單時延後的項目（Esc Esc / Ctrl+U 清空的過時草稿，D847）。
- **任務 8（新增，範圍內）**：使用者打了字、又把主輸入框清空後，回到「沒有草稿」，已扣住的 Worker 通知照常放行（走既有的放行路徑與 1 s 安靜等待，記 `release … release=draft-cleared(<類別>)`）。
- **要涵蓋的清空方式**：
  - 逐字 Backspace / Delete 刪到空。
  - Ctrl+U（或 claude 實際的清行鍵）。
  - Esc Esc（claude 清空輸入框）。
  - Ctrl+C 已有，不變。
  - 其他經實測確定會清空 claude 輸入框的鍵。
- **先實測再實作**：照 `memory_overrides` 第 4 點的隔離方式，以 claude 2.1.x 一般模式與全螢幕模式，實測每一種清空方式是否真的讓輸入框變空。
- **判斷方式由 Worker 評估後擇一或併用**，寫進回報區：
  - **(a) 按鍵推算**：從沒有草稿開始，只有可列印字元與 Backspace，字數推算回到 0 → 沒有草稿。IME 一次寫入多字元時以實際字元數計；中間出現游標移動、貼上、歷史瀏覽、Tab 補全等推算不準的鍵，就放棄推算、照舊算草稿。
  - **(b) 讀畫面確認**：唯讀讀取該分頁 xterm 可見畫面，判斷 claude 輸入框是否為空（顯示佔位提示），比照 T1013 `src/lib/terminal-screen-preview.ts` 的唯讀方式；🔴 不寫 PTY、不改 xterm 狀態。版面要升 claude 版號時必跑的測試要寫明。
- **🔴 保守方向不變**：判斷不出就照舊算草稿；不做逾時自動放行（D228）；真的有字時，不得因為誤判成空而把 Worker 通知接進使用者打了一半的文字。
- **測試**：
  - 每一種清空方式各一個案例 → 沒有草稿。
  - 反例：刪到剩 1 字、清空後又打字、中途有游標移動或貼上 → 仍有草稿。
  - T1088 的 ↑↓ 瀏覽、T0940 提示期間單鍵行為不變。
- **日誌**：清空時記 `draft cleared … cause=<backspace|kill-line|esc-esc|screen-empty|…>`，沿用 T1088 的 `keys:` 類別計數，不記內容。
- **文件**：BUG-270 延後項由本單完成，在 `docs/agent-guide/tower-inbox.md` 對應段落寫明。

## 塔台補充（執行中 #3）

- **時間**：2026-12-12T02:28:36+08:00
- **來源**：使用者追加需求（D901）：「偵測到清空輸入後 5 秒送出，而不是一空即送，避免馬上又輸入」。
- **任務 8 的放行時機改為（範圍內）**：任務 8 判定輸入框被清空時，被扣住的 Worker 通知要等**連續 5 秒沒有使用者輸入**才放行，不是一清空就送。
  - 新常數 `NOTIFY_HOLD_DRAFT_EMPTIED_QUIET_MS` = 5000，集中在 `electron/notify-hold.ts`。
  - 等待期間使用者任何按鍵（含任務 7 的中性寫入以外的所有輸入）都把 5 秒重新計算。
  - 等待期間又打了可列印字元 → 回到有草稿、繼續扣住，記 `draft set … (after emptied <n>ms)`。
  - 5 秒到期後照既有路徑放行（之後的 `NOTIFY_HOLD_QUIET_MS` 1 s 輸出安靜等待不變），記 `release … release=draft-emptied(<類別>) waited=<ms>`。
- **不受影響、維持原樣**：
  - Enter 送出、Ctrl+C、`user-prompt-submit` hook 清草稿：維持原本的放行時機。
  - 「立即送出」與「我沒在輸入（回報誤判）」按鈕：使用者明確動作，立即放行。
  - 其他保留原因（`question`、`reading`、`menu-pending` 等）的時機不變。
- **畫面**：等待期間，任務 3 的橫條顯示倒數（例「輸入框已清空，5 秒後送出 Worker 通知」），倒數只用本視窗的單調時鐘，不比主行程時間（T1064 慣例）。
- **測試**：
  - 清空後 5 秒內無輸入 → 放行。
  - 第 3 秒按鍵 → 重新計時。
  - 第 3 秒打字 → 回到有草稿、不放行。
  - Enter、Ctrl+C、hook、兩個按鈕的放行時機不變。
  - 以 fake timers 推進；不用 `vi.waitFor` 等事件（CLAUDE.md「Frontend unit tests」）。

---

## 回報區

（Worker 填寫）

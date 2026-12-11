---
schema_version: 1
schema_kind: workorder
id: T1125
title: "修 BUG-278：空的塔台輸入框被判定有草稿而扣住 Worker 通知——修兩種誤判、卡住時明顯標示、「我沒在輸入」回報寫日誌檢查點"
type: bugfix
status: DONE
repo: better-agent-terminal
priority: P1
sizing: M
isolation: worktree
created_at: "2026-12-12T02:12:51+08:00"
started_at: "2026-12-12T02:14:47+08:00"
updated_at: "2026-12-12T02:49:23+08:00"
completed_at: "2026-12-12T02:48:49+08:00"
session_ids:
  - "13966237-b680-4c11-817c-2764606e1e71"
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
  - electron/preload.ts
  - src/types/electron.d.ts
  - electron/remote/protocol.ts
  - electron/remote/path-aware-channels.ts
  - electron/terminal-blocked-state.ts
  - electron/pty-manager.ts
  - src/styles/panels.css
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

### 完成狀態

- **狀態**：FIXED（任務 1～8 與三則補充完成；驗證關卡全過；修正待使用者實機驗收 BUG-278 → CLOSED）
- **branch**：`ct/T1125`
- **base_sha**：`13faf4bc06c06f9a5b066bcd06bd5ae4e4a329c3`
- **validated_sha**：`382ea098cedb60e5d49a09bb78d5adc8fa159b5d`
- **head_sha**：`382ea098cedb60e5d49a09bb78d5adc8fa159b5d`（= validated_sha；驗證後沒有產品 commit）
- **session_id**：13966237-b680-4c11-817c-2764606e1e71

### 落地檢查

PASS。C-0：`repo` = `better-agent-terminal`、`basename "$CT_HOME"` = `better-agent-terminal`；C-1：工單在 `$CT_HOME/_ct-workorders/` 下；C-3：`affects_files` 都在；C-2：工單沒有 `branch`。`CT_HOME` = 主 checkout、`CT_WORKTREE_BRANCH` = `ct/T1125`；`BAT_WORKSPACE_ID` 有設定（只作紀錄）。

### claude 行為：實測與推斷（claude 2.1.331，BAT 內嵌）

實測方式（照 `memory_overrides` 第 4 點）：暫存 cwd、暫存 `CLAUDE_CONFIG_DIR`（`.claude.json` 只設 onboarding 完成、信任、核可假金鑰）、假 API key、`CLAUDE_CODE_SANDBOXED=1`、清掉 `BAT_*` / `CT_*` / `CLAUDE*` / `ANTHROPIC*` / session 變數；`@lydell/node-pty` 起內嵌 claude、jsdom＋真 `@xterm/xterm` 讀畫面；不送 prompt、Ctrl+C 結束、暫存目錄已刪、跑完確認沒有殘留 claude 程序。一般模式（`CLAUDE_CODE_NO_FLICKER=0`＋`CLAUDE_CODE_DISABLE_ALTERNATE_SCREEN=1`）與全螢幕（`CLAUDE_CODE_NO_FLICKER=1`）結果相同。沒有用使用者的 BAT 或分頁。

| 項目 | 結果 | 來源 |
|---|---|---|
| 打字後 Backspace 刪到空、Ctrl+H 刪到空 | 回到空白輸入框（佔位提示） | 實測 |
| Ctrl+U（短行、游標在行尾） | 清空 | 實測 |
| ← 移到最前、Delete×3 | 清空 | 實測 |
| `你好`（一次寫入）→ Backspace×2 | 清空（一個 CJK 字一次 Backspace） | 實測 |
| `ab cd` → Ctrl+W×2 | 清空（BAT 不推算，保守） | 實測 |
| Esc Esc（相隔 100 ms） | 清空 | 實測 |
| Esc、約 800 ms 後再 Esc | **不**清空 | 實測 |
| 雙擊時間窗 800 ms（`hpe` 預設 `Qtr=800`） | — | 推斷（二進位） |
| AskUserQuestion 的「Type something…」是選單自己的文字欄（`focus: true`），選單開著時主輸入框不接收按鍵 | 選單內打的字不進主輸入框 | 推斷（二進位；選單要模型呼叫工具，假金鑰觸發不了） |
| 調查列的數字 hook 先把輸入框那一字做 NFKC（全形 `１` = `1`），不是有效鍵再查 AZERTY 對照表（`&` = `1` …） | 全形 / AZERTY 數字也會答調查 | 推斷（二進位 `zS` / `J6e`；調查列隨機出現，觸發不了） |
| 調查列選項可滑鼠點選（`onAction … "click"`） | 點選項也會答調查 | 推斷（二進位） |

BUG-278 情境 2 的原因（推斷，日誌沒有記這類寫入）：① 按數字前點了塔台分頁（claude 開著滑鼠追蹤 → 左鍵按下回報 → T0940 的 `onMousePress` 忘掉調查紀錄）；② 輸入法全形模式送出 `１`（`bytes=1`；claude 正規化後接受，所以之後的 Enter 沒有 submit；BAT 原本只認 ASCII）。兩者都修，並加診斷日誌讓下次能分辨。焦點回報本來就被 `isTerminalAutoReply` 濾掉、不會消耗紀錄。

### 處理方式（實作摘要）

1. **情境 1（任務 1）**：採「選單關閉時清掉」。選單開著（提示中且有 `hasOpenQuestionMenu` 紀錄）時由「沒有草稿」設起的草稿記為選單草稿；之後在選單裡的最後一下若是 Enter / 單獨 Esc / 滑鼠按下 → 選單關閉（沒有提示、選單紀錄也關）時清掉，`draft cleared … cause=menu-closed … menuClose=<原因>`；最後一下是文字 → 保留（`draft kept … (menu closed: …; text was the last write in the menu)`）。檢查點：下一次使用者輸入、PTY 輸出、`blocked` 變化、保留判斷（`settleMenuDraft`）。沒採「選單內輸入不設草稿」：選單紀錄可能過時，一律不設會漏掉真的草稿。
2. **情境 2（任務 2）**：滑鼠按下不再忘掉調查紀錄；有效鍵以 `surveyKeyOf`（NFKC＋AZERTY，對照表抄自 claude，只有這一份）比對；`singleKeyAnswerVerdict` 給原因，日誌 `single-key not answer … reason=<not-a-key|too-early|too-old|draft-before|in-paste>`，紀錄被非使用者寫入丟掉後的下一個單鍵 `reason=consumed-by=<helper|submit|system-line|held-item|menu-esc>`。
3. **橫條與縮圖（任務 3）**：`src/components/NotifyHoldBanner.tsx`（終端區下方，`TerminalPanel.tsx` 接線）；縮圖 `draft` 保留時 ⏸＋警示底色。三語系同步。
4. **「我沒在輸入」（任務 4）**：proxied `terminal:notify-hold-report-false-draft` → `NotifyHoldController.reportFalseDraft`：寫 CHECKPOINT、清草稿狀態、同「立即送出」放行；不進 `HELPER_CHANNEL_ROLES`，handler 拒 `ctx.helper`。
5. **任務 7（D899）**：終端自己的寫入（焦點、滑鼠、游標位置 / 狀態 / 屬性 / 視窗 / 模式回報、kitty 旗標、OSC / DCS 回覆）整筆時由 `pty.ts` 交給 `onTerminalReply`，只計入 CHECKPOINT 的 `keysSinceDraft`（`focus` / `mouse` / `report`）；跟按鍵黏在同一筆時 `scanDraft` 也當中性（不設、不清、不結束 ↑↓ 瀏覽）。`lastUserInputAt` / `--close-worker` / 用量限制 / `blocked` 清除的判斷沒動（`noteUserInput` / `noteMousePress` 照舊，兩者沒有共用判斷，所以不需問塔台）。切分頁時的 resize 是 `pty:resize`、不寫 PTY；renderer 其他 `pty.write` 呼叫點都是使用者動作（貼上、語音、PromptBox）或 `{ auto }`。
6. **任務 8（D900）**：採 **(a) 按鍵推算**。`trackDraft(..., { edit: true })`（只有控制器傳；不傳時與 T1125 前相同）從「沒有草稿、沒在瀏覽」開始追蹤一行的字數與游標：BMP 可列印字元、Backspace / Ctrl+H、← / →、Delete、Ctrl+U（游標在行尾且 ≤ 30 字）。Esc Esc 由控制器判斷（兩次單獨 Esc ≤ 500 ms、回合確定閒置、這行沒打過 `/` `@`）。其他鍵放棄推算。沒採 (b)：要讀 xterm 畫面並和 claude 版面綁定，(a) 已涵蓋實測成立的方式（Ctrl+W 未納入）。日誌 `draft cleared … cause=backspace|delete|kill-line|esc-esc`。BUG-270 延後項（D847）由本單完成，寫在 `tower-inbox.md`。
7. **補充 #3（D901）**：清空後等連續 `NOTIFY_HOLD_DRAFT_EMPTIED_QUIET_MS` = 5,000 ms 沒有使用者輸入（任何按鍵重算；中性寫入不算）才放行，`release … release=draft-emptied(<鍵>) waited=<ms>`；期間打字 → `draft set … (after emptied <n>ms)`。橫條倒數用事件的 `emptiedRemainingMs`＋本視窗 `performance.now()`。

### 修改檔案

範圍內：`src/lib/tower-input-draft.ts`、`src/lib/__tests__/tower-input-draft.test.ts`、`electron/notify-hold.ts`、`electron/handlers/pty.ts`、`electron/__tests__/notify-hold-false-draft-t1125.test.ts`（新）、`electron/__tests__/notify-hold-single-key.test.ts`、`src/types/notify-hold.ts`、`src/stores/notify-hold-store.ts`、`src/components/TerminalThumbnail.tsx`、`src/components/TerminalPanel.tsx`、`src/components/NotifyHoldBanner.tsx`（新）、`src/components/__tests__/notify-hold-banner-t1125.test.tsx`（新）、`src/components/__tests__/notify-hold-reason-menu.test.tsx`、`src/locales/{zh-TW,zh-CN,en}.json`、`docs/agent-guide/notify-hold.md`、`docs/agent-guide/tower-inbox.md`、`CLAUDE.md`（一條）。

超出 `affects_files`（任務 4 的 IPC 與 CHECKPOINT 欄位必需，記在這裡供塔台確認）：

| 檔案 | 理由 |
|---|---|
| `electron/preload.ts`、`src/types/electron.d.ts` | 新 IPC 的 preload 函式與型別（任務 4） |
| `electron/remote/protocol.ts`、`electron/remote/path-aware-channels.ts` | 「沿用 notify-hold 的 proxied channel 慣例」：加進 `PROXIED_CHANNELS` 與其說明表（既有守門測試要求每個 proxied channel 有說明） |
| `electron/terminal-blocked-state.ts`、`electron/pty-manager.ts` | CHECKPOINT 的 `lastMenuClose`：tracker 記選單紀錄最後一次關閉的原因 / 時間（只記錄，`blocked` 與選單判斷不變），PtyManager 轉出 |
| `src/styles/panels.css` | 橫條與縮圖標記的樣式 |

### 驗證（@ `382ea098`）

| 項目 | 結果 |
|---|---|
| `npm run typecheck` | 0（exit 0） |
| `npm run typecheck:electron` | 0（exit 0） |
| `npm run test:unit` | 640 檔通過、2 skipped；11525 通過、49 skipped，exit 0 |
| `npx vite build` | 成功 |
| e2e `e2e/t0787-notify-into-blocked-tower.spec.ts`（隔離實例 runtime `e2e-t0788c-…`，清掉 `BAT_*` / `CT_*` 執行） | 2 passed（6.8 min）；Terminal Server 已結束、runtime userData 已移除，事後確認沒有 worktree 路徑下的殘留程序 |
| 新測試 | `tower-input-draft.test.ts` T1125 三段（152 個中新增約 48）；`notify-hold-false-draft-t1125.test.ts` 31 個；`notify-hold-banner-t1125.test.tsx` 7 個；`notify-hold-reason-menu.test.tsx` +1 |
| 既有相關 | `notify-hold*.test.ts`（17 檔）、`tower-input-draft*`、`tower-inbox-answer`、`terminal-blocked*` 全過；`notify-hold.test.ts` 未改 |

既有測試的改動：`notify-hold-single-key.test.ts` 兩個案例原本斷言「滑鼠按下忘掉調查紀錄 → `0` 是草稿」，正是補充 #1（D899）要改的行為；改成「滑鼠按下（直接或經 `pty:write`）保留紀錄 → `0` 答調查」。

測試涵蓋的中性寫入（任務 7，每種：無草稿不設、有草稿不清、↑↓ 瀏覽不結束、推算中的行不中斷）：焦點 in / out、SGR 滑鼠按下 / 放開 / 滾輪、X10 滑鼠、游標位置回報、DSR、DA、XTWINOPS、DECRQM、kitty 旗標回覆、OSC（BEL / ST）、DCS；另測「跟按鍵黏在一起」與看起來像但其實是按鍵的 kitty 鍵、Alt+]、Alt+P；調查紀錄在焦點回報、滑鼠按下 / 放開之後不被消耗。

任務 8 反例（仍是草稿）：剩 1 字、清空後又打字、Home、行尾 →、貼上、Tab、換行、↑、Alt＋鍵、emoji（代理對）、組合字元、Ctrl+U 不在行尾、Ctrl+U 長行、Ctrl+W、T1125 前就有的草稿、瀏覽歷史後打字；Esc Esc 在回合中 / 打過 `/` 不清；800 ms 間隔不清。T1088 ↑↓、T0940 案 A 的既有測試不變並通過。

### 橫條（文字描述，隔離的元件測試 render；英文語系）

- `draft`：`⏸ Worker notifications paused (1): BAT judged the input box has text from typed text 5 s ago`＋按鈕〔Send now〕〔I'm not typing (report a false draft)〕；中文：「⏸ Worker 通知暫停中（1 則）：BAT 依 5 秒前的輸入文字判斷輸入框有字」。60 s 後同一行變成「1 min 5 s ago」（本視窗時鐘遞增）。
- 清空後：`⏸ Input box cleared: Worker notifications (1) go in 5 s; any key restarts the wait`，2.1 s 後顯示 3 s；只有〔Send now〕。
- `reading`：原因＋〔Send now〕；`permission`：只有原因、沒有按鈕；`queued` / `new-conversation` / 非契約 2 分頁：不顯示。
- 縮圖：`draft` 時「⏸ 待送 1」警示底色，其他原因照舊「📨 待送 1」。
- 按鈕 `tabIndex=-1`、`mouseDown` 被 preventDefault（焦點留在 xterm）。沒有在隔離 BAT 視窗截圖：e2e 隔離實例的流程不經過草稿保留，畫面以元件測試的 DOM 驗證；建議實機驗收時看一次。

### 日誌樣本（測試輸出，去識別；分頁 id 為測試用的 `tower`）

```
[notify-hold] draft set terminal=tower cause=printable bytes=3 (during prompt)
[notify-hold] draft cleared terminal=tower cause=menu-closed draftAge=0s setBy=printable menuClose=hook-ask-user-question-done keys: enter×1
[notify-hold] draft kept terminal=tower (menu closed: hook-stop; text was the last write in the menu)
[notify-hold] single-key not answer terminal=tower legend=rating reason=too-early
[notify-hold] single-key not answer terminal=tower legend=rating reason=consumed-by=helper
[notify-hold] draft cleared terminal=tower cause=backspace draftAge=0s setBy=printable keys: bs×2
[notify-hold] draft set terminal=tower cause=printable bytes=1 (after emptied 3000ms)
[notify-hold] release terminal=tower held=draft release=draft-emptied(backspace) waited=5000 heldFor=5s count=1
[notify-hold] CHECKPOINT false-draft terminal=tower draftCause=printable draftAgeMs=3000 heldCount=1 heldForMs=1000 keysSinceDraft=focus×2 duringPrompt=yes lastPrompt=question@3000 lastMenuClose=hook-ask-user-question-done@1000
[notify-hold] CHECKPOINT false-draft terminal=tower draftCause=none draftAgeMs=-1 heldCount=0 heldForMs=0 keysSinceDraft=- duringPrompt=no lastPrompt=none lastMenuClose=none
[notify-hold] terminal:notify-hold-report-false-draft refused: helper capability terminal=tower
```

CHECKPOINT 判讀方式寫在 `docs/agent-guide/notify-hold.md`「卡住時的標示與「我沒在輸入」（T1125）」。

### `memory_overrides` 逐條確認

1. 只影響契約 2 塔台：草稿只在 `isContractTower` 後讀（`holdReason` / `headHold`），橫條與事件 `draft` 只在 host 送 `reason` 時（契約 2）出現，測試「非契約 2 分頁不顯示 / 事件沒有 `draft`」。T0566、T0788 的 hold 規則未改（`notify-hold.test.ts` 未改、全過）。不做逾時自動放行：清空後 5 s 是「使用者清空＋停手」的放行（D901 指定），選單關閉清除是「已確定輸入框為空」的事件，「我沒在輸入」是使用者動作。T0940（案 A、案 B 除滑鼠按下外）、T0964 / T0972、T0978、T0965 / T0968 / T1021、T1088 的測試全過；新測試放新檔。
2. 日誌、通知、畫面只有類別、次數、毫秒 / 秒、分頁 id（新日誌用前 8 碼）；測試斷言 CHECKPOINT 行不含打進去的中文字、調查日誌不含按鍵。
3. 公開 repo：回報區、commit、測試、文件只寫「專案E」；日誌樣本只有測試分頁 id，沒有路徑。BAT 使用者日誌沒有讀取或修改（本單依 BUG-278 已整理的判讀）。

### 遭遇問題

- 補充 #1 要求「點擊塔台分頁或輸入區不得消耗調查紀錄」，但 claude 的調查選項可以用滑鼠點選作答（推斷）；照補充實作後的殘留：點選項作答後 30 min 內，若使用者在空輸入框的第一個鍵剛好是有效數字、而且只打這一鍵，那一鍵會被當成答調查，之後到下一鍵之前送達的通知會接在它後面。寫在 `tower-inbox.md` 殘留。
- claude vim 模式下 Esc 不清空；選單紀錄過時（hook 晚到）時在主輸入框打字、最後一下是 Enter / Esc / 點擊，會在選單紀錄關閉時誤清。都寫在文件殘留。
- 第一次加測試時有兩個預期寫錯（T1088 瀏覽回到 0 時狀態仍帶 `history: 0`；← 後 Delete 會刪到字），改測試預期，不是產品行為問題。

### 互動紀錄

- [02:17] 📥 塔台補充（執行中 #1）於〈跨 session 通知〉讀到 → 加任務 7：終端自己的寫入中性化、滑鼠按下不消耗調查紀錄、CHECKPOINT 分得出 `focus` 等。
- [02:22] 📥 塔台補充（執行中 #2）於〈跨 session 通知〉讀到 → 先隔離實測清空方式，採 (a) 按鍵推算，加 Esc Esc。
- [02:28] 📥 塔台補充（執行中 #3）於〈跨 session 通知〉讀到 → 清空後 5 s 無輸入才放行、橫條倒數。

### 後續建議

- 實機驗收（BUG-278 → CLOSED 依據）：① 選單用中文自由回答並送出後，Worker 回報不再被扣；② 評分調查用（全形）數字回答、或先點分頁再按數字，不再被扣；③ 打字後 Backspace 刪光，5 秒後 Worker 回報送出；④ 故意讓它卡住按「我沒在輸入」，日誌有 `CHECKPOINT false-draft`。
- 週清查搜尋 `CHECKPOINT false-draft` 與 `single-key not answer`，看是否還有其他誤判來源（例 Ctrl+W、`/` 選單）。
- claude 升版時重跑上表的清空實測（本單腳本未提交；方式寫在 `tower-inbox.md`）。

### 塔台收單補記

- **時間**：2026-12-12T02:49:23+08:00（D902）
- 工單狀態 Worker 寫 `FIXED` → 塔台改 `DONE`（L177：`FIXED` 是 BUG 的狀態；工單範圍已完成）。BUG-278 → FIXED，待實機驗收。
- 核對：`--worktree-status` `ct/T1125` ahead 1（`382ea098`）、乾淨、無衝突。超出 `affects_files` 的 7 檔（preload / 型別 / proxied channel 表 / tracker 記錄 / 樣式）是任務 4 必需，接受。
- 回收：`--close-worker T1125 --delay-ms 10000 --worktree keep` exit 0。
- 合併與發版由 U-211 決定。U-211：A（D903）；超出範圍的 7 檔經塔台核對後補進 `affects_files`（收單時接受的範圍）。

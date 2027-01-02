# 塔台等使用者回答時保留 Worker 通知（T0788 / BUG-196，D227）

> CLAUDE.md 對應小節：「塔台等使用者回答時保留 Worker 通知（T0788 / BUG-196，D227）」。改這個功能時兩邊一起更新。

## 為什麼

T0787 實測（隔離實例＋假模型，30 / 30）：塔台（claude-cli 分頁）停在權限對話框或 AskUserQuestion 時，Worker 的
`bat-notify --submit "T#### 完成"`（含 CT 批次提問最後一題的 `--ask --submit`）送出的 Enter 會替使用者選中預設選項：
權限對話框 →「1. Yes」→ 工具真的執行；AskUserQuestion → 第一個選項。只預填（不帶 `--submit`）不會作答，但文字被對話框吞掉。

根因：`pty:write`（`electron/handlers/pty.ts`）與 `terminal:keypress`（`electron/handlers/terminal.ts`）不看目標分頁是否在等使用者；
submit 的 Enter 由塔台分頁的 xterm 產生（`dispatchEnter` → xterm `onData` → renderer `pty.write`），主行程把它記成使用者輸入。

防護放在主行程，不靠 helper 先查再送：先查再送有競態窗口，而且舊 helper、手動腳本、遠端 headless 也要一起受保護。

## 契約（T0787 契約草案 v0，D227）

| # | 項目 | 內容 |
|---|---|---|
| 1 | 觸發 | helper 經 RemoteServer 呼叫（`ctx.helper`）的 `pty:write` / `terminal:keypress`，目標分頁 `TerminalBlockedTracker` 的 reason 是 `permission` / `question` / `elicitation` / codex `input`。`tower`（Worker 等塔台答覆）**不**觸發。`blockedDetection: none` 照現行行為送出，記 `[notify-hold] skipped (detection none)`。本機視窗 / headless client 的輸入、`{ auto: true }` 永遠不保留。目標已有保留項目時，之後的 helper 寫入一律排在後面（不插隊，`reason=queued`）。 |
| 2 | 保留單位 | 同一 helper 連線、同一目標，`pty:write` 後 `NOTIFY_HOLD_PAIR_WINDOW_MS` 內的 `terminal:keypress` 併成一筆；單獨的 `pty:write`（預填）或單獨的 keypress 各自一筆。 |
| 3 | 回應 | 保留時兩個 channel 都回 `{ ok: true, held: true }`。bat-notify 只看 `ok === false`，所以 **exit code 與 stdout 完全不變**。 |
| 4 | 送出 | 離開 hook / osc `blocked` 後連續安靜 `NOTIFY_HOLD_QUIET_MS`（期間的使用者輸入重新計時，新的 `blocked` 停止計時），依保留順序：文字 → `NOTIFY_HOLD_ENTER_DELAY_MS` → Enter（`terminal:keypress` 事件，照舊由視窗的 xterm 產生）；兩筆之間也等 `NOTIFY_HOLD_ENTER_DELAY_MS`。每一步前再檢查一次 `blocked`：文字送出後又 blocked，Enter 留著等下一次答完。 |
| 5 | 上限（CT 同意，D228） | 每個目標最多 `NOTIFY_HOLD_MAX_PER_TARGET` 筆，再多回 `{ ok: false, reason: 'held-full' }`（bat-notify exit 1，現行錯誤路徑）。配對的 keypress 併入已保留的那筆，不另佔名額，不會回 `held-full`。`--ask --submit` 的 `pty:write` 遇 `held-full`：bat-notify 既有的 `--ask` 失敗路徑先 `question:cancel` 已登記的題目，再 exit 1（stderr `ask: NOTIFY_STEP pty-write`、`ask: NOTIFY_FAILED`），CT 不會答到一題已改走工單的題目。🔴 **不設逾時**（Renew #1，D228）：逾時丟棄會讓通知無聲遺失（helper 拿到 ok，Worker 不走備援），逾時照送會重現 BUG-196。 |
| 6 | 提示與取消（同 T0769） | 塔台分頁縮圖顯示「📨 待送 N」，按下列出來源工單、時間、內容種類（文字＋Enter / 只有文字 / 只有 Enter），可逐筆或全部取消。取消只丟 PTY 寫入；toast、Worker ✓ 照舊。 |
| 7 | 生命週期 | 只在以下情況離開佇列：送出（第 4 點）、使用者取消（第 6 點）、PTY 結束（exit / kill，所以 ⏻ 重啟也算）、Terminal Server recovery 全部丟棄（記數量）；不持久化，BAT 重開即消失。 |
| 8 | 日誌 | 見下節；🔴 不記文字內容。 |
| 9 | submit Enter 不算使用者輸入（CT 同意，D228） | renderer 收到 `terminal:keypress` 後的 `dispatchEnter` 帶 `{ auto: true }`（`src/components/TerminalPanel.tsx`）：不清 `blocked`、不更新 `lastUserInputAt`、不取消該分頁的用量限制等待。焦點行為不變（`restoreFocus` 只給 T0566 的用量限制續行）。 |
| 10 | `--report-hold`（CT 同意不加，D228） | 不加。本單不改 `scripts/bat-notify.mjs` 的參數與輸出。 |

### 常數（`electron/notify-hold.ts`）

| 常數 | 值 | 說明 |
|---|---|---|
| `NOTIFY_HOLD_MAX_PER_TARGET` | 8 | 每個目標分頁最多保留幾筆 |
| `NOTIFY_HOLD_QUIET_MS` | 1 s | 離開 blocked 後要安靜多久才送 |
| `NOTIFY_HOLD_PAIR_WINDOW_MS` | 2 s | keypress 併入前一筆 write 的時間窗（bat-notify 間隔 250 ms） |
| `NOTIFY_HOLD_ENTER_DELAY_MS` | 250 ms | 文字與 Enter 之間、兩筆之間（同 bat-notify `SUBMIT_KEYPRESS_DELAY_MS`） |

CT 已回覆（BMad-Guide `_reply-2026-11-02-bat-notify-hold-contract.md`，CT D543 / BAT D228）：同意預設保留、上限 8 筆、第 9 / 10 點；兩種逾時方案都不採用（見第 5 點）。日後改值只改常數（與本檔、CLAUDE.md 對應小節）。

## 契約 2 的塔台（PLAN-068 W1＋W2 / T0904）

宣告 BAT ↔ CT 契約 2 的塔台分頁（`towerContractStatus` `match`）另有三種保留：`draft`（輸入框有使用者還沒送出的文字，不設上限、90 s 提醒一次（T1088 前 5 分鐘）、「立即送出」）、`reading`（使用者在閱讀，最長 60 s，不擋回答）、原子送出（helper 文字到它的 Enter 之間，使用者輸入由 host 暫存後補寫），且 submit Enter 改走 `terminal.input('\r', false)`（B0）。上表 10 點對所有分頁照舊；版本不符或非塔台的分頁行為與 T0904 前相同。完整規則見 [tower-inbox.md](tower-inbox.md)。

T0940（BUG-227，D406）：`draft` 不再把「不進輸入框的按鍵」記成草稿——hook / osc 提示期間的單一按鍵不改變草稿狀態（不設、不清；貼上與多字元照舊），以及契約 2 塔台輸出中出現 claude 單鍵調查列（圖例比對，經 `onPtyOutput` 只讀）後剛好按一個有效鍵；判不出來照舊保留。規則、條件、殘留誤判見 [tower-inbox.md](tower-inbox.md)「不進輸入框的按鍵」。T0788 的保留（上表 10 點）不受影響。

常數（同檔）：`NOTIFY_HOLD_READING_MAX_MS` 60 s、`NOTIFY_HOLD_DRAFT_REMIND_MS` 90 s（T1088；只有 `draft` 有提醒）、`NOTIFY_HOLD_ATOMIC_MAX_MS` 1 s、`NOTIFY_HOLD_ANSWER_MAX_CHARS` 1,000、`NOTIFY_HOLD_SUBMIT_QUIET_MS` 300 ms、`NOTIFY_HOLD_SUBMIT_ENTER_GUARD_MS` 2 s（T0964）。

T0965（BUG-236，U-59：A）：契約 2 塔台的 AskUserQuestion 選單開著時（`question`，或使用者輸入 / 滑鼠按下清掉 `question` 後選單仍開著），待辦分頁的回答不再打進選單：保留，等使用者沒在操作、輸出安靜後由 BAT 送一個 Esc（不算使用者輸入）關掉選單，PTY 有回應後才照既有路徑送文字；3 s 沒回應就留在待送、不送第二個 Esc。常數 `NOTIFY_HOLD_MENU_ESC_MAX_MS` 3 s、`NOTIFY_HOLD_MENU_INPUT_QUIET_MS` 2 s、`NOTIFY_HOLD_MENU_OUTPUT_QUIET_MS` 1 s（同檔）。🔴 只限回答：Worker 通知、`permission` / `elicitation` / `input`、其他分頁與上表 10 點不變。見 [tower-inbox.md](tower-inbox.md)「選單開著時的回答（T0965）」。

T0968（CT 6.4.0-pre.1 `menu_open`，D492）：
- 回答帶了 CT 的 `menu_open`（`tower-inbox:answer` 的選用參數 `menu`，只在 `inbox_features` 有 `menu` 時）→ 只有回答的 `U-n` 在選單裡、`opened_at` 對得上選單紀錄的開始時間（`menuEscDecision`；常數 `NOTIFY_HOLD_MENU_OPENED_BEFORE_MS` 5 分鐘、`NOTIFY_HOLD_MENU_OPENED_AFTER_MS` 5 s）才走上一段的 Esc；其他（`A-n`、不在選單的 `U-n`、沒有 `menu_open`、殘留的 `menu_open`）不送 Esc、保留到選單關閉，日誌 `[notify-hold] menu esc skipped … (<原因>; held until the menu closes)`。沒帶 = T0965。
- 契約 2 塔台的 **Worker 通知**也看選單紀錄：`question` 已被清掉、選單紀錄還開著時保留（原因 `question`，🔴 不送 Esc），紀錄關閉後依第 4 點送出；「立即送出」可放行。不論 CT 版本；非契約 2 不變。
- T0971 / BUG-237：待辦分頁的提示行「塔台正以選單詢問此題」問 host 的唯讀 `tower-inbox:menu-hint`（`NotifyHoldController.menuEscPreview`：上兩點的 Esc 條件去掉等待，同一個 `menuEscDecision`），只在回答會代按 Esc 時顯示；不改任何保留 / 送出 / Esc 規則與常數。
- 細節、原因表、已知限制：[tower-inbox.md](tower-inbox.md)「選單交接：讀 CT 6.4.0 的 `menu_open`（T0968）」。
- T1021 / BUG-250（T1021 Q-1：A）：**選單將開**——CT 已寫 `menu_open`、回合還在跑、選單紀錄還沒開始時，回答（只限回答）的 `U-n` 在 `menu.ids`、`opened_at` 對得上「現在開始的選單紀錄」（`menuEscDecision` 以現在時間判斷 = `esc`）→ 保留（對視窗顯示原因 `question`、畫面「已排入待送」，日誌 `[notify-hold] menu pending …`）。選單開了 → 上面的 Esc 流程；回合結束沒開選單、`opened_at` 超過 5 分鐘、「立即送出」→ 照一般條件送出（`menu pending ended … (<原因>)`）。🔴 Worker 通知、`permission` / `elicitation` / `input`、沒有 `menu` 資訊（CT ≤ 6.3.x）、`menuEscDecision`、`checkInboxAnswer`、常數都不變。見 [tower-inbox.md](tower-inbox.md)「選單將開：`menu_open` 已寫、選單還沒開（T1021）」。T1022：契約 2 的 agy 塔台同樣適用（回合 = agy 的 OSC `working` → `idle`，選單 = OSC `kind=question`），沒有 agy 專屬程式。

T1088（BUG-270，U-174：A）：過時草稿讓 Worker 回報卡在待送（使用者 ↑ 看歷史後 ↓ 回來、或以 BAT 看不到的鍵清空輸入框）。
- ↑ / ↓ 回原位恢復無草稿：從「沒有草稿」開始、只按 ↑ / ↓ 與中性鍵（游標、焦點 / 滑鼠回報、PageUp / PageDown）、↑ 次數 = ↓ 次數 → 沒有草稿（只在塔台回合確定沒在進行時；回合中 ↑ 會叫出排隊訊息）；回到原位後多按的 ↓ 也維持；其他鍵（打字、貼上、Backspace、Delete、Esc、C0、修飾鍵組合）照舊算草稿。實測依據與規則見 [tower-inbox.md](tower-inbox.md)「↑ / ↓ 瀏覽歷史回到原位（T1088）」。
- 草稿提醒改 90 s，內文說明草稿怎麼判定（類別＋多久前）與「輸入框是空的就按 Enter 或立即送出」，點通知聚焦塔台分頁並打開縮圖的「📨 待送」。
- 只加日誌的診斷：清除原因與草稿期間的按鍵類別統計、放行原因、Enter 後沒有 `user-prompt-submit` 的 `draft stale?`（下方「日誌」）。
- 🔴 不做逾時自動放行（D228）；只影響契約 2 塔台，上表 10 點、T0940 / T0964 / T0972 / T0978 / T0965 / T0968 / T1021 不變。

T0964（BUG-235）：閒置塔台的回答被 `draft` 擋住、要等使用者下一次送出才送達。原因查證、修正（claude `user-prompt-submit` 時清掉送出前的草稿，送出後打的字不清）、診斷日誌與相同回答去重，見 [tower-inbox.md](tower-inbox.md)「claude 取走輸入框時清掉草稿」。T0972（D503 ①）：啟動參數回合（`/control-tower`）的 `user-prompt-submit` 早於塔台宣告契約 2，清除改為所有分頁都做（條件不變；只有契約 2 塔台讀草稿、重新排程佇列），同一節「宣告契約前送出的回合」。T0978（D516）：啟動命令以 `/control-tower` 結尾的 PTY，第一個 `user-prompt-submit`（啟動參數回合）不套 2 s Enter 保護窗（`PtyManager.isLaunchPromptTurn`；300 ms 輸入窗、括號貼上與其他回合不變），同一節「啟動參數回合不套 2 s Enter 保護窗」。

## 卡住時的標示與「我沒在輸入」（T1125 / BUG-278）

使用者回報「Worker 幾乎每次都卡住、要到塔台按一下 Enter」，當時沒在輸入（草稿誤判的修正見 [tower-inbox.md](tower-inbox.md)「選單內輸入、調查單鍵、焦點與清空」）。另要求卡住時畫面明顯、可一鍵回報並寫日誌檢查點。只影響契約 2 塔台（host 只對它送 `reason`）。

**畫面**

- 塔台分頁終端區下方的橫條 `NotifyHoldBanner`（`src/components/NotifyHoldBanner.tsx`，`TerminalPanel.tsx` 只接線）：有項目被保留、而且原因是 `draft` / `reading` / 提示（`permission` / `question` / `elicitation` / `input`）時出現；`queued`、`new-conversation`（`TowerNewConversationBanner` 已顯示）不出現。
  - `draft`：「⏸ Worker 通知暫停中（N 則）：BAT 依 <多久前>前的<類別>判斷輸入框有字」＋「立即送出」＋「我沒在輸入（回報誤判）」。類別沿用 T1088 的 `draftCauseLabel`。
  - 清空後等待（D901）：「輸入框已清空，N 秒後送出 Worker 通知（N 則）；這段期間按鍵會重新計時」＋「立即送出」（沒有回報鈕）。
  - `reading`：原因＋「立即送出」；提示：只有原因。
  - 🔴 不搶焦點、不攔 xterm 鍵盤：沒有按鍵監聽，按鈕 `tabIndex={-1}`、`onMouseDown` preventDefault；只有文字節點。🔴 「多久前」與倒數 = host 量的毫秒（事件 `draft.ageMs` / `draft.emptiedRemainingMs`）＋本視窗 `performance.now()` 自收到事件起經過的時間；不拿 host 時鐘比。
- 縮圖：`draft` 保留時「📨 待送」標記改成 ⏸、警示底色（`.notify-hold-badge.draft`）；其他原因照舊 📨。「📨 待送」清單與 90 s 提醒不變。
- 事件 `terminal:notify-hold-changed` 多選用欄位 `draft: { cause, ageMs, emptiedRemainingMs? }`（只在 `reason: 'draft'` 時；舊 host 沒有 → 橫條顯示不含類別的句子）。內容只有類別與毫秒。

**「我沒在輸入（回報誤判）」**

- IPC `terminal:notify-hold-report-false-draft`（參數只有分頁 id；proxied，遠端視窗打到 bat-server；`registerNotifyHoldHandlers`）。🔴 不進 `HELPER_CHANNEL_ROLES`，handler 另拒 `ctx.helper`（記 `… refused: helper capability terminal=<id>`）。preload `pty.notifyHoldReportFalseDraft`，store `reportFalseDraftNotifyHold`。
- `NotifyHoldController.reportFalseDraft(id)`：先寫一行檢查點，再清掉該分頁的草稿狀態（草稿、選單草稿、Esc 紀錄、清空等待），然後同「立即送出」放行（提示原因仍擋，BUG-196）。使用者明確動作，不違反 D228。按下時其實有草稿（誤按）→ 行為同「立即送出」，通知接在使用者的字後面，不另擋。

**CHECKPOINT 行**（固定前綴，週清查以 `CHECKPOINT false-draft` 搜尋）：

```
[notify-hold] CHECKPOINT false-draft terminal=<id 前 8 碼> draftCause=<類別|emptied:<鍵>|unknown|none> draftAgeMs=<n|-1> heldCount=<n> heldForMs=<n> keysSinceDraft=<類別×次數,…|-> duringPrompt=<yes|no> lastPrompt=<question|permission|…|single-key:<legend>|none>@<距今 ms> lastMenuClose=<原因|none>@<距今 ms>
```

- `draftCause` / `draftAgeMs`：設起草稿的輸入類別與多久前（`-1` = 不知道）；`keysSinceDraft`：之後的按鍵類別（T1088 的 `keys:`）＋終端自己的寫入（`focus` / `mouse` / `report`，D899），以 `,` 連接；`duringPrompt`：草稿是不是在提示期間設起；`lastPrompt`：最後看到的提示（選單 `question`、hook 原因、調查列 `single-key:<legend>`）；`lastMenuClose`：AskUserQuestion 選單紀錄最後一次關閉的原因（`hook-ask-user-question-done`、`hook-stop`、`user-esc`、`user-ctrl-c`、`bat-esc`、`osc-<state>`；`TerminalBlockedTracker.lastQuestionMenuClose`）。值裡的空白換成 `-`。
- 判讀：`duringPrompt=yes` ＋ `lastMenuClose` 在草稿之後 → 選單內輸入的殘留（情境 1 沒清到，看 `draft kept … (menu closed …)`）；`lastPrompt=single-key:*` 且 `draftCause=printable` → 調查單鍵沒判成回答（往前找 `single-key not answer … reason=`）；`keysSinceDraft` 只有 `focus` / `mouse` → 使用者只切換或點擊過；有 `bs` / `c0` / `csi:*` 而沒有清除 → 推算放棄的清空方式（例 Home、Ctrl+W），可再加進推算。
- 🔴 只記類別、次數、毫秒、分頁 id 前 8 碼；不記草稿內容、按鍵內容、選單答案（D155 / T0964）。

**新增日誌**（都只記契約 2 塔台相關的類別與數字）：

```
[notify-hold] draft cleared terminal=<id 前 8 碼> cause=backspace|delete|kill-line|esc-esc|menu-closed|user-report draftAge=<s>s setBy=<類別>[ menuClose=<原因>] keys: …   ← T1125
[notify-hold] draft kept terminal=<id 前 8 碼> (menu closed: <原因>; text was the last write in the menu)                       ← T1125
[notify-hold] draft set terminal=<分頁> cause=<類別> bytes=<n>[ (during prompt)][ (after emptied <n>ms)]                        ← T1125 加後綴
[notify-hold] release terminal=<id 前 8 碼> held=draft release=draft-emptied(<鍵>) waited=<ms> heldFor=<s>s count=<N>           ← T1125
[notify-hold] single-key not answer terminal=<id 前 8 碼> legend=<…> reason=<not-a-key|too-early|too-old|draft-before|in-paste|consumed-by=<類別>>   ← T1125
[notify-hold] CHECKPOINT false-draft …                                                                                       ← T1125（上面）
[notify-hold] false-draft reported terminal=<分頁> released=<N>                                                              ← T1125 renderer
```

常數：`NOTIFY_HOLD_ESC_ESC_MS` = 500、`NOTIFY_HOLD_DRAFT_EMPTIED_QUIET_MS` = 5,000（`electron/notify-hold.ts`）；`KILL_LINE_MAX_CHARS` = 30（`src/lib/tower-input-draft.ts`）。

測試：`electron/__tests__/notify-hold-false-draft-t1125.test.ts`、`src/components/__tests__/notify-hold-banner-t1125.test.tsx`、`src/components/__tests__/notify-hold-reason-menu.test.tsx`（縮圖標記）。`notify-hold.test.ts` 未改。

## 多行回答（T1129）

待辦分頁的「送出勾選」把勾選的題合成一則多行訊息（各行以 `\n` 連接，`checkInboxAnswerMessage`：2～20 行、總長 ≤ 8,000、每行通過單行檢查）。主機端（`enqueueAnswer`）把它當**一筆**待送項目（同一個 Enter）：送出時寫成 bracketed paste（`BRACKETED_PASTE_START` ＋ 各行以 `\r` 連接 ＋ `BRACKETED_PASTE_END`），再送一次 Enter。只在 PtyManager 看到塔台程式已開 bracketed paste（`isBracketedPasteOn(id) === true`）時收下；否則回 `multiline-unsupported`（`tower-inbox:answer` 對外回 `invalid`），由視窗逐行送。🔴 絕不把含 `\r` / `\n` 的原始文字直接寫進 PTY（換行會被當成 Enter 提前送出）。單行回答逐字不變。

判斷表（「行」= 訊息裡的一行，各自照單行規則判斷；規則從嚴）：

| 項目 | 單行（不變） | 多行 |
|---|---|---|
| 收不收 | 照舊 | 另需 bracketed paste 已開；不是 → 拒絕（視窗逐行送） |
| 上限（每分頁 8 筆） | 一行一筆 | 整則一筆 |
| 重複（T0964） | 同一行已在待送（文字未送出）→ 回該筆 | 逐行比對（含別的多行項目裡的行）：全部都在 → 回第一行所在的那筆；部分在 → 只排沒在的行（剩一行就當單行回答）；單行回答若已在某個多行項目裡也算重複 |
| prompt / `draft` / swap / atomic / 選單紀錄（`holdReason` / `headHold`） | 照舊 | 與文字無關，照舊（整則） |
| 選單將開（T1021 `menuPendingFor`） | 該行 | **任一行**成立 → 整則保留 |
| 新題尚未有選單（T1126 (a) `freshQuestionIds`） | 該行的 `U-n` | 訊息內**所有** `U-n` 一起算：任一題成立 → 整則保留 |
| 送不送 Esc（T0965 / T0968 / T1126 (a)，`menuEscDecisionForLines`） | `menuEscDecision`，不是 `esc` 再看 fresh | **每一行**都要得到 `esc`（`menu_open` 或該行的 fresh 題被選單紀錄點名）才送一個 Esc；有任何一行不是（例如 `A-n`、不在選單的 `U-n`、過期的 `menu_open`）→ 不送 Esc，整則等選單關閉，日誌 `menu esc skipped … (<第一個不成立的原因>)` |
| 已回答紀錄（T1126 (b)） | 該行的 `U-n` | 訊息內所有 `U-n` |
| 判不出 | — | 保留（同單行：不送 Esc、等下一次變化） |
| 送出前 bracketed paste 已關（或不知道） | — | 在原位置拆成逐行的單行回答（第一行沿用原 `holdId`，每行各一個 Enter，各自照單行規則），日誌 `answer split … lines=<n> (bracketed paste off|unknown; one Enter per line)`；拆出的行不再檢查上限 |

草稿：多行貼上是 BAT 自己的寫入（`writeWithResult`，不經 `onUserInput`），不設草稿；Enter 照舊由視窗以 `{ submit: true }` 寫入（使用者輸入，`\r` 不產生草稿），`user-prompt-submit` 清草稿的規則不變（`notify-hold-multiline-t1129.test.ts` 釘住）。

偵測：`BracketedPasteTracker`（同檔，純函式）由 PtyManager 在 `enqueuePtyOutput` 與 replay 唯讀掃描（`ESC[?…2004…h|l`、RIS），PTY 結束清掉；細節與實測見 [tower-inbox.md](tower-inbox.md)「送出勾選」。

日誌（不記文字）：

```
[notify-hold] answer terminal=<id> source=answer lines=<n> len=<n> (sending)
[notify-hold] held terminal=<id> source=answer lines=<n> reason=<r> part=text len=<n> queued=<N>
[notify-hold] answer multiline refused terminal=<id> lines=<n> len=<n> (bracketed paste off|unknown)
[notify-hold] answer duplicate lines terminal=<id> dropped=<k> kept=<m> (already held)
[notify-hold] answer split terminal=<id> holdId=<h> lines=<n> (bracketed paste off|unknown; one Enter per line)
[tower-inbox] answer terminal=<id> id=U-1 ids=<k> lines=<n> len=<n> → held|sending|multiline-unsupported      ← host
[tower-inbox] answer terminal=<id> lines=<n> → one by one (the host took no multi-line message)              ← renderer
```

測試：`electron/__tests__/notify-hold-multiline-t1129.test.ts`。既有 notify-hold 測試未改。

## 實作位置

- 唯一實作：`NotifyHoldController`（`electron/notify-hold.ts`）—— 保留佇列、合併、上限、送出排程（不設逾時，D228）。不 import electron，Electron main 與 headless 共用，deps 注入比照 `close-worker.ts` / `usage-limit-continue.ts`。只讀 `TerminalBlockedTracker`（經 PtyManager 的 `getBlockedState` / `getBlockedDetection`），不改它的判斷規則（T0590 / T0757 / T0621）。
- 接線：`pty:write`（`interceptWrite`；使用者輸入 → `onUserInput`）、`terminal:keypress`（`interceptKeypress`）只接線。
- Electron main（`electron/main.ts`）：`registerProxiedHandlers` 建立；PtyManager deps 的 `onBlockedChange` / `onPtyExit` / `onServerRecovery` 轉給它；保留的 Enter 經 `terminalEmit('terminal:keypress', …)`（所有視窗 + broadcastHub，同原路徑）；「待送 N」的事件 `terminal:notify-hold-changed` 送所有視窗＋broadcastHub；`terminal:notify-hold-list` / `-cancel` / `-send-now` 由共用的 `registerNotifyHoldHandlers` 註冊（T0908 起 proxied，headless 也註冊；🔴 不是 helper channel，handler 另拒 `ctx.helper`）。
- headless（`electron/remote/headless-entry.ts`）：`createHeadlessPtyModule` 建立，`onNotifyHold` 交給 terminal module 的 `terminal:keypress`；保留的 Enter 經 `host.emit`，沒有 client（`countRemoteReceivers` = 0）→ 丟棄並記 `dropped … (no-receiver)`。
- renderer：`src/stores/notify-hold-store.ts`（`useNotifyHold` / `cancelNotifyHold`，第一次使用時訂閱並拉一次清單）、`src/components/TerminalThumbnail.tsx`（`.notify-hold-badge` 與 `.notify-hold-menu` popover，點外部關閉）、i18n `notifyHold.*`（三語系）。共用型別 `src/types/notify-hold.ts`（不含文字）。

## 日誌

主行程 debug log（bat-scripts.log 另有 `notify-hold` 事件，欄位相同、無文字）：

```
[notify-hold] held terminal=<塔台> source=<Worker 分頁> [workorder=T####] reason=permission|question|elicitation|input|queued part=text|enter len=<n> queued=<N>
[notify-hold] sent terminal=<塔台> source=<…> reason=<r> part=text|enter len=<n>
[notify-hold] cancelled|dropped terminal=<塔台> source=<…> reason=<r> part=<…> len=<n> (<原因>)
[notify-hold] dropped terminal=<塔台> count=<N> (pty-ended|server-recovery)
[notify-hold] dropped terminal=<塔台> source=<…> reason=held-full (<r>) len=<n> max=8
[notify-hold] skipped (detection none) terminal=<塔台> source=<…> channel=pty:write|terminal:keypress
[remote][terminal] ipc-result channel=terminal:keypress result=held target=<塔台> trace=<id>
[notify-hold] draft set terminal=<分頁> cause=<類別> bytes=<n>[ (during prompt)]      ← T0964，不記內容
[notify-hold] draft cleared terminal=<塔台> (user-prompt-submit)                     ← T0964
[notify-hold] draft cleared terminal=<分頁> (user-prompt-submit; not a contract-2 Tower yet)   ← T0972
[notify-hold] draft kept terminal=<分頁> (user-prompt-submit[; launch-prompt turn]; input <ms> ms / Enter <ms|none> ms before)
[notify-hold] draft cleared terminal=<分頁> (user-prompt-submit[; not a contract-2 Tower yet]; launch-prompt turn, Enter <ms> ms before not guarded)   ← T0978
[agent-command] id=<分頁> launch command ends with the launch prompt (launch-prompt turn pending)   ← T0978
[notify-hold] answer duplicate terminal=<塔台> source=answer holdId=<id> len=<n> (already held)
[notify-hold] draft cleared terminal=<id 前 8 碼> cause=enter|ctrl-c|history draftAge=<s>s setBy=<設起草稿的類別> keys: <類別>×<次數> …   ← T1088
[notify-hold] draft keys terminal=<id 前 8 碼> cause=hook draftAge=<s>s setBy=<類別> keys: …                                     ← T1088（hook 清除時另記；T0964 那行不變）
[notify-hold] release terminal=<id 前 8 碼> held=<原因> release=draft-cleared(enter|ctrl-c|history|hook|other)|send-now|reading-ended|reading-limit|swap-ended|prompt-ended(<原因>) heldFor=<s>s count=<N>   ← T1088
[notify-hold] draft stale? terminal=<id 前 8 碼> enter-without-submit draftAge=<s>s cause=<類別>[ turn=active|idle]                 ← T1088
[notify-hold] reminder terminal=<塔台> reason=draft count=<N> waited=<s>s draftCause=<類別> draftAge=<s>s                          ← T0904，T1088 加欄位
```

T1088 的四種行只記契約 2 塔台、只有類別 / 次數 / 秒數 / 分頁 id 前 8 碼，不記草稿與按鍵內容；`keys:` 的類別：`printable` / `tab` / `newline` / `enter` / `ctrl-c` / `esc` / `bs` / `c0` / `paste`（一次貼上算 1）/ `alt-key` / `mouse` / `ss3:<f>` / `csi:<final>` / `csi~:<n>` / `csi-cut`，最多列 16 種。`draft stale?` 只看 BAT hooks 為 `hook` 的塔台（codex / agy 沒有 submit hook），Enter 後 `NOTIFY_HOLD_SUBMIT_ENTER_GUARD_MS`（2 s）內沒有 `user-prompt-submit` 才記；`turn=active` 時 claude 可能是把訊息排隊（之後才 submit），該行不一定代表草稿過時。只記錄、不改行為。

`dropped` 的原因：`pty-ended`、`server-recovery`、`write-failed:<reason>`、`no-receiver`（headless 沒有 client）、`held-full`。

## 已知限制

- `blockedDetection: none`（使用者關掉 hooks、非 claude / codex 分頁）照舊直接送出，Enter 仍可能作答對話框：BAT 無法判斷。
- 保留以 `TerminalBlockedTracker` 的狀態為準。T0788 e2e 量到一次（60 次裡 1 次，假模型回得極快）：claude 的 hook 回報亂序，`permission-request` 先到、`user-prompt-submit` 後到，把 `blocked` 清掉，對話框其實還在 → 那次通知不會被保留（`--submit` 時 Enter 仍會作答）。這是 hook 回報的既有競態（BUG-197）。**T0790 已修**：hook 回報帶程序啟動時間 `at`，晚到、發生得比 `blocked` 早的清除事件不再清除（[blocked-state.md](blocked-state.md)「晚到的清除回報」）；e2e 拿掉 T0788 的「偵測到 `RACE` 就重跑」，改成直接斷言通知前 `blocked` 仍在，另記被保留的晚到回報（`lateReports`）。殘留：`at` 是 hook 的 node 程序啟動時間，兩個事件間隔小於 shell + node 啟動時間的差異時仍可能判斷錯（量不到發生率）。
- ~~遠端 profile 視窗看不到待送清單~~：T0908（PLAN-068 W5）起 `terminal:notify-hold-*` 已加進 `PROXIED_CHANNELS` / `PROXIED_EVENTS`，遠端視窗看得到 bat-server 的「待送 N」、原因、取消、「立即送出」與草稿提醒（T1088 起 90 s）。舊 bat-server 沒有 handler → 遠端視窗照舊看不到（不報錯）。
- 送出時塔台若正在工作中（使用者答完後 claude 繼續原回合），文字會打進 claude 的輸入框、Enter 讓 claude 排隊 —— 與修正前塔台忙碌時收到通知相同。T1021 起例外：契約 2 塔台的待辦分頁回答，若 CT 已為該題寫了 `menu_open`、選單還沒開，會保留到選單開啟（代按 Esc）或回合結束（見 T1021 那一點）；其他回答與 Worker 通知照舊。
- 文字送出後、Enter 送出前（250 ms）塔台若又進入 blocked：Enter 留著等下次答完，但已送出的文字可能被新對話框吞掉（與修正前同一個競態，窗口縮到 250 ms）。
- CT 看不到「通知被保留、塔台還沒看到」（第 10 點未加 `--report-hold`）。
- `--close-worker`：取消條件是**被關閉的 Worker 分頁**自己的使用者輸入（`close-worker.ts` `fire`），塔台分頁的 submit Enter 本來就不影響它（BUG-196「附帶發現」中這一項的推論不成立）；只有塔台分頁本身也是被排程關閉的 Worker 時才相關。第 9 點實際修到的是塔台分頁自己的 ⚠️ 與用量限制等待。

## 驗證清單

- 單元：`electron/__tests__/notify-hold.test.ts`（保留條件、`tower` 不觸發、`none` 跳過、合併窗口、上限 `held-full`（配對的 Enter 不佔名額）、不逾時、PTY 結束 / recovery 丟棄、送出順序、安靜重新計時、送出前再檢查、取消一筆 / 全部、日誌不含文字；接上真 PtyManager 的 handler 測試與突變對照；第 9 點：`{ auto: true }` 不清 blocked、不呼叫 `onUserInput`）。
- `--ask --submit` 遇 `held-full`：`electron/__tests__/notify-hold-ask-held-full.test.ts`（真的 handler 回的 `held-full` 交給 bat-notify → `question:cancel` 先於 exit 1、stderr `ask: NOTIFY_STEP pty-write`；真的問題 store 取消後狀態 `cancelled`）。
- 突變檢查：拿掉 `pty.ts` 的 `if (held) return held` 或 `terminal.ts` 的 `if (held) {…}` → 上述測試失敗。
- e2e：`e2e/t0787-notify-into-blocked-tower.spec.ts`（預設跑斷言版；`T0787_PROBE=1` 跑 T0787 探針）。Windows、內嵌 claude、先 `npx vite build`。10 情境 × 2 輪＋「待送 N」顯示與取消；第二個 test 是 codex 塔台的審批提示（OSC 7501 `input`，codex >= 0.163.0，找法同 `e2e/t0621-codex-osc-state.spec.ts`，找不到就 skip）：保留 → `y` 核准 → 模型收到通知。
- `npm run typecheck` = 0、`npm run typecheck:electron` = 0、`npm run test:unit`、`npm run test:legacy`、`npx vite build`。


## CLAUDE.md 原文（T1151 移出）

T1151（2026-12-20）把 CLAUDE.md 對應小節瘦身到摘要。下列是瘦身前 CLAUDE.md 該節被改寫或移出的行，逐字保留（含 🔴 必守規則的完整原文）；CLAUDE.md 仍留每條 🔴 規則句、唯一實作位置與本檔連結。本檔上文與下列原文不一致時，以較新的上文為準，並在改功能時一起更新。

### 塔台等使用者回答時保留 Worker 通知（T0788 / BUG-196，D227）

- 🔴 保留時回 `{ ok: true, held: true }`：bat-notify / bat-terminal 的 exit code 與 stdout 不變（不加 `--report-hold`）；第 9 筆回 `held-full`（exit 1；`--ask` 先取消題目），配對的 Enter 併入不佔名額；🔴 不設逾時（D228：丟棄會無聲遺失、照送會重現 BUG-196），只在送出、使用者取消、PTY 結束 / ⏻ / recovery 時離開佇列；不持久化。常數 `NOTIFY_HOLD_*` 集中在同檔（CT 確認中，改值只改常數）。
- 🔴 helper 的 submit Enter（renderer `dispatchEnter`，`terminal:keypress`）寫 `{ auto: true }`：不算使用者輸入（不清 ⚠️、不更新 `lastUserInputAt`、不取消用量限制等待）；焦點行為不變（`restoreFocus` 只給 T0566）。
- 唯一實作 `NotifyHoldController`（`electron/notify-hold.ts`，不 import electron，本機與 headless 共用）；`pty.ts` / `terminal.ts` 只接線，不改 `TerminalBlockedTracker` 的判斷。縮圖「📨 待送 N」與取消：`src/stores/notify-hold-store.ts`、`TerminalThumbnail.tsx`，IPC `terminal:notify-hold-list` / `-cancel` / `-send-now` 與事件 `-changed` / `-reminder`（T0908 起 proxied：共用 handler `registerNotifyHoldHandlers`，遠端視窗看得到 bat-server 的清單；🔴 不是 helper channel，handler 另拒 `ctx.helper`）。
- 契約 2 塔台（PLAN-068 W1＋W2 / T0904）：同一個 controller 另以 `draft`（`trackDraft`，`src/lib/tower-input-draft.ts`）、`reading`（`TowerReadingTracker`，最長 60 s、不擋回答；alt buffer 往上捲後維持到按鍵 / 點擊 / 分頁切走 / 捲回，T0917 / BUG-221，normal buffer 不變）保留、原子送出，submit Enter 走 `terminal.input('\r', false)`（B0，`src/lib/tower-submit-enter.ts`）。🔴 只在 `towerContractStatus` `match` 時；其他分頁、T0566 與上列規則逐字不變（`notify-hold.test.ts` 不改）；「立即送出」不越過 prompt reason。見 [docs](docs/agent-guide/tower-inbox.md)「通知保護」。不進輸入框的按鍵（T0940 / BUG-227）：hook / osc 提示期間的單一按鍵不改變草稿（`trackDraftDuringPrompt`，提示狀態由 `pty.ts` 在 `noteUserInput` 前取）；claude 單鍵調查列的有效鍵不算草稿（`SingleKeyPromptScanner` 經 `onPtyOutput` 只讀比對圖例，圖例字串只在 `src/lib/tower-input-draft.ts`）；🔴 判不出照舊保留，見 docs「不進輸入框的按鍵」。claude 取走輸入框（T0964 / BUG-235）：`user-prompt-submit` hook 清掉送出前的草稿（T0972：所有分頁都清，因為啟動參數回合早於塔台宣告契約 2；只有契約 2 塔台讀草稿；PtyManager deps `onUserPromptSubmit` → `onPromptSubmitted`；🔴 hook 前 `NOTIFY_HOLD_SUBMIT_QUIET_MS` 內有輸入或 `NOTIFY_HOLD_SUBMIT_ENTER_GUARD_MS` 內有 Enter 就保留，不拿主行程時間與 `at` 比；T0978：啟動命令以 `/control-tower` 結尾的 PTY 的第一個 submit 不套 Enter 窗，唯一判斷 `PtyManager.isLaunchPromptTurn`）；待送佇列已有相同回答行不再排入；草稿由無變有記 `draft set cause=<類別>`（不記內容），見 docs「claude 取走輸入框時清掉草稿」。選單開著時的回答（T0965 / BUG-236）：契約 2 塔台的 AskUserQuestion 選單開著（`question`，或 tracker 的 `hasOpenQuestionMenu`：輸入 / 滑鼠清掉 `question` 後選單仍開著）時，待辦分頁的回答保留，使用者沒在操作、輸出安靜後 BAT 送一個 Esc（不算使用者輸入），PTY 有回應才送文字，3 s 沒回應就留在待送、不送第二個 Esc；🔴 只限回答，Worker 通知與 `permission` / `elicitation` / `input` 不送 Esc；唯一實作 `considerMenuEsc`（`electron/notify-hold.ts`）、選單紀錄 `TerminalBlockedTracker`，見 [docs](docs/agent-guide/tower-inbox.md)「選單開著時的回答（T0965）」。T0968（CT ≥ 6.4.0-pre.1 的 `inbox_features: menu` + `menu_open`）：回答帶選用參數 `menu`，只有回答的 `U-n` 在 `menu_open.ids` 且 `opened_at` 對得上選單紀錄時才送 Esc，否則保留到選單關閉；沒帶 = T0965；契約 2 塔台的 Worker 通知在只剩選單紀錄時也保留（不送 Esc）；唯一實作 `menuEscDecision`（同檔）、解析 `parseMenuOpen`（`src/lib/tower-inbox.ts`），見 [docs](docs/agent-guide/tower-inbox.md)「選單交接：讀 CT 6.4.0 的 `menu_open`（T0968）」。T0971：提示行經唯讀 proxied `tower-inbox:menu-hint`（`menuEscPreview`，🔴 非 helper channel、renderer 不比時間）；`menu_open.ids` 部分無效 → 整個無效（🔴 保留），見同節。T1021 / BUG-250：選單將開（回答的 `U-n` 在 `menu_open.ids`、`menuEscDecision` 以現在時間 = `esc`、還沒有選單紀錄、塔台回合進行中）時回答也保留，選單開了走 Esc、回合結束 / 5 分鐘 /「立即送出」照常送出（唯一實作 `menuPendingFor`，同檔；🔴 只限回答），見 [docs](docs/agent-guide/tower-inbox.md)「選單將開」。
- 過時草稿（T1088 / BUG-270）：從沒有草稿開始只按 ↑ / ↓（與中性鍵）、深度回到 0 → 沒有草稿（`DraftState.history`，`scanDraft`；claude 2.1.331 實測；只在回合確定未進行時，回合中 ↑ 會叫出排隊訊息）；草稿提醒 `NOTIFY_HOLD_DRAFT_REMIND_MS` = 90 s，內文帶草稿類別與多久前（`notifyHoldReminderText`，`src/lib/notify-hold-reminder.ts`），點通知帶出「📨 待送」，點通知由主行程還原並聚焦（T1107：本機 IPC `window:bring-self-to-front` 只作用於呼叫者自己的視窗，失敗退回 `window.focus()`；`requestOwnWindowFront` / `bringSenderWindowToFront`，`src/lib/profile-window-front.ts`；可在 Settings → 通知關閉（T1112，`notifyHoldReminderBringToFront`，未設定 = 開；關閉時只 `window.focus()`、日誌 `front=disabled`，點擊當下讀設定，`reminderWindowFront`））；清除 / 放行 / `draft stale?` 只加日誌（只記類別、次數、秒數、id 前 8 碼）。🔴 不做逾時自動放行（D228），見 [docs](docs/agent-guide/tower-inbox.md)「↑ / ↓ 瀏覽歷史回到原位（T1088）」。
- 草稿誤判（T1125 / BUG-278，D898–D901）：選單內輸入在選單關閉（最後一下 Enter / Esc / 點擊）時清掉（`settleMenuDraft`）；滑鼠按下、焦點等終端自己的寫入不設 / 不清草稿、不消耗調查紀錄（`onTerminalReply`）；調查鍵以 `surveyKeyOf` 比對；Backspace / Delete / Ctrl+U / Esc Esc 推算刪到空 → 沒有草稿（`trackDraft(..., { edit: true })`），之後連續 `NOTIFY_HOLD_DRAFT_EMPTIED_QUIET_MS` = 5 s 無輸入才放行；塔台分頁橫條 `NotifyHoldBanner` 與「我沒在輸入」（`terminal:notify-hold-report-false-draft` → `reportFalseDraft`，寫 `[notify-hold] CHECKPOINT false-draft …`；🔴 不是 helper channel，只記類別與數字）。見 docs「卡住時的標示與「我沒在輸入」（T1125）」。
- 回答早於選單出現（T1126 / BUG-279，D904）：(a) 視窗對回合中的塔台附上題目首見至今的毫秒數與有無選項（`questions`，preload `answerWithQuestions` / `menuHintWithQuestions`），有選項、首見 < `NOTIFY_HOLD_FRESH_QUESTION_MS`、不在 `menu_open` 的回答照 T1021 扣住（`freshPendingFor`）；(b) hook `ask-user-question` 多回報 header 的題號（`menuIds`），選單每題都在 `NOTIFY_HOLD_ANSWERED_MENU_MS` 內從待辦分頁送出過、沒有待送 / 草稿 / 使用者操作 → 送一個 Esc、不重送（`considerAnsweredMenu`）。🔴 只用時間長度、不比兩邊時鐘；沒帶新欄位逐字照舊；只限回答。見 [docs](docs/agent-guide/tower-inbox.md)「回答早於選單出現」。
- 多行回答（T1129）：`enqueueAnswer` 收 `\n` 連接的多行回答為**一筆**（一個 Enter），送出時寫成 bracketed paste（`ESC[200~` ＋ 各行以 `\r` 連接 ＋ `ESC[201~`）；只在 `PtyManager.isBracketedPasteOn` 為 true（`BracketedPasteTracker` 唯讀掃輸出的 DECSET 2004）時收，否則 `multiline-unsupported`（對外 `invalid`），送出前已關 → 原位拆成逐行（`splitIntoLines`）。🔴 絕不把含換行的原始文字寫進 PTY；保留 / Esc 從嚴（任一行要保留 → 整則保留；Esc 要每一行都 `esc`，`menuEscDecisionForLines`）、重複逐行判斷；單行逐字不變。判斷表見 [docs](docs/agent-guide/notify-hold.md)「多行回答（T1129）」。

## CLAUDE.md 原文（T1202 移出）

> T1202（CLAUDE.md 新增「Git 面板的寫入操作」一節時，為維持 ≤ 100,000 字元）把下列一行改寫成較短的版本（🔴 規則都留在 CLAUDE.md），原文逐字保留於此。

### 塔台等使用者回答時保留 Worker 通知（T0788 / BUG-196，D227）

- 選單開著時的回答（T0965 / BUG-236）：契約 2 塔台的 AskUserQuestion 選單開著時，待辦分頁的回答保留，安靜後送一個 Esc、PTY 有回應才送文字；🔴 只限回答，Worker 通知與 `permission` / `elicitation` / `input` 不送 Esc；唯一實作 `considerMenuEsc`（`electron/notify-hold.ts`）。T0968：回答帶 `menu`、與 `menu_open` 對得上才送 Esc（`menuEscDecision`、`parseMenuOpen`）；T0971：提示行經唯讀 proxied `tower-inbox:menu-hint`（`menuEscPreview`，🔴 非 helper channel、renderer 不比時間），`menu_open.ids` 部分無效 → 整個無效（🔴 保留）；T1021 / BUG-250：選單將開時回答也保留（`menuPendingFor`；🔴 只限回答）。見 [docs](docs/agent-guide/tower-inbox.md)「選單交接：讀 CT 6.4.0 的 `menu_open`（T0968）」。

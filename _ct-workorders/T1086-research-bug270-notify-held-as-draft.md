---
schema_version: 1
schema_kind: workorder
id: T1086
title: "研究：BUG-270 Worker 回報卡在塔台待送（判定有草稿）——從日誌找原因與修正方向（唯讀）"
type: research
status: DONE
repo: better-agent-terminal
project: maintenance
priority: P1
sizing: S
created_at: "2026-12-10T19:41:39+08:00"
started_at: "2026-12-10T19:44:05+08:00"
updated_at: "2026-12-10T19:47:04+08:00"
completed_at: "2026-12-10T19:47:04+08:00"
session_ids:
  - "5f5527cf-0b4c-442e-aee4-760da58c123a"
depends_on: []
related:
  - "BUG-270（OPEN，medium，D803）"
  - "CLAUDE.md「塔台等使用者回答時保留 Worker 通知（T0788 / BUG-196，D227）」節（契約 2 塔台的 `draft` / `reading` 保留、不進輸入框的按鍵 T0940 / BUG-227、claude 取走輸入框 T0964 / T0972 / T0978 / BUG-235）；`docs/agent-guide/notify-hold.md`、`docs/agent-guide/tower-inbox.md`「通知保護」「不進輸入框的按鍵」「claude 取走輸入框時清掉草稿」"
  - "唯一實作：`electron/notify-hold.ts`（`NotifyHoldController`）、`src/lib/tower-input-draft.ts`（`trackDraft` / `trackDraftDuringPrompt` / `SingleKeyPromptScanner`）、`electron/handlers/pty.ts`、`PtyManager.isLaunchPromptTurn`"
affects_files:
  - _ct-workorders/T1086-research-bug270-notify-held-as-draft.md
renew_count: 0
互動模式: disabled
worker_question_timeout: 30
interaction:
  mode_hint: yolo
  interactive: false
  intervention_type: context-dependent
memory_overrides:
  - "🔴 唯讀：只能寫本工單檔（`git commit --only _ct-workorders/T1086-research-bug270-notify-held-as-draft.md`）。不改產品程式、不改 BUG-270 與任何 `_ct-workorders/_*` 檔（BUG 由塔台依本單結論更新）。不切分支、不 push。"
  - "🔴 不干擾使用者正在用的 BAT：不結束 / 重啟 / 附加 debugger 到任何 BAT 程序；不改 Settings（含 Debug Logging 等級）；不呼叫會改變狀態的 helper（只允許 `bat-terminal.mjs --version` 與 BAT MCP 唯讀 tool）；不在任何塔台分頁打字或送鍵。"
  - "🔴 讀日誌：`%APPDATA%\\BetterAgentTerminal\\Logs\\`（日誌內時間是 UTC）。主要事件：2026-12-10 約 19:32～19:39（+08:00，= 11:32～11:39Z）保留、19:37 系統通知「塔台有 1 則通知等了 5 分鐘」，在 `debug-20261210-161351.log`（目前這次啟動，仍在寫入）。另查 2026-12-03 之後其他 debug 日誌（`debug-20261203-*.log` 起）有沒有同類保留（`[notify-hold] held` 且原因是草稿、之後很久才 `sent`），列出次數與時間，看是否有共同模式。對照 `bat-scripts.log` / `bat-scripts-20261210-161351.log` 同時段的 `bat-notify` 紀錄。大檔用 `Select-String` / 分段讀，不整檔載入。"
  - "🔴 隱私（公開 repo，D176）：回報區不貼權杖、env 值、PTY 輸出內容、對話內容、完整 session id（只寫前 8 碼）、家目錄（寫 `<使用者資料夾>`）、真名（工作區一律寫「工作區A / B …」）。日誌只摘類別與必要欄位（時間、模組 tag、原因、id 前 8 碼），每類最多 3 行樣本。"
  - "🔴 yolo：不得問使用者；判讀問題依 ct-exec § Questions For Tower 問塔台。不開會耗 token 的 claude / codex / agy turn。"
---

# T1086 — 研究：BUG-270 Worker 回報卡在塔台待送

## 研究目標

使用者回報：Worker 回報有時卡住，要到塔台分頁按 Enter 才收到。2026-12-10 19:37 Windows 通知「塔台有 1 則通知等了 5 分鐘 — Claude CLI · Tower：塔台輸入框有你還沒送出的…」，即契約 2 塔台的 `draft` 保留。

要回答：

1. **當次時間線**（19:32～19:39 前後）：哪個塔台分頁（id 前 8 碼、工作區代稱）、哪個 Worker / 工單的通知被保留、保留原因（`held … reason=` 之類）、草稿什麼時候、因為什麼被設起（`draft set cause=<類別>`）、之前最後一次清草稿是什麼時候與原因、塔台當時的回合狀態（`user-prompt-submit` / `stop` hook、blocked）、最後怎麼放行（使用者 Enter、`sent`、立即送出）。
2. **判定**：這次是 ① 誤判（使用者沒有在輸入框留字，BAT 卻判有草稿 → BUG，找出是哪種輸入或哪條路徑），還是 ② 真的有草稿（例：使用者打了字沒送、或 claude 已取走輸入框但草稿沒清）。② 時區分「預期行為」與「該清沒清」。
3. **其他次數**：2026-12-03 之後同類保留出現幾次、間隔多久才放行、`cause` 分布；與塔台換新對話（T1053，`/clear` → `/control-tower`，`sendSystemLine` 與 `{ auto: true }`）、啟動 prompt 回合（T0978 `isLaunchPromptTurn`）、焦點切換、貼上、IME、方向鍵 / 快捷鍵、滑鼠有沒有關聯。
4. **修正方向**：若是 BUG，指出程式位置（檔案:函式）與建議修法（不實作），以及要補的測試；若是預期行為，建議怎麼讓使用者更快知道原因（例：通知或縮圖文字、提示可按「立即送出」）。也評估要不要補日誌（目前資訊不足以判斷時）。

## 已知資訊

- 草稿判斷唯一實作 `src/lib/tower-input-draft.ts`；保留 / 送出 `electron/notify-hold.ts`；提示期間單鍵（T0940）、claude 單鍵調查列（`SingleKeyPromptScanner`）、`user-prompt-submit` 清草稿（T0964 / T0972，hook 前 `NOTIFY_HOLD_SUBMIT_QUIET_MS` 內有輸入或 `NOTIFY_HOLD_SUBMIT_ENTER_GUARD_MS` 內有 Enter 就保留）、啟動 prompt 回合例外（T0978）。
- 日誌 `draft set cause=<類別>` 只記類別不記內容（T0964）。
- 這個工作區的塔台在 19:38 由使用者重新以 `/control-tower` 開工（第一百五十八 session），通知的塔台分頁不一定是這個工作區的。

## 研究指引

- 先 `Select-String` 抓 `\[notify-hold\]`、`draft`、`tower-new-conv`、`report-hook`（`user-prompt-submit` / `stop`）在事件前後 10 分鐘的紀錄，排成時間線。
- 必要時讀 main 的原始碼確認每條日誌的意思（`git grep` / 讀檔，不改檔）。
- 回報區：〈時間線〉〈判定〉〈其他次數〉〈修正方向〉〈要補的測試或日誌〉。

---

## 回報區

### 完成狀態

- **狀態**：DONE（研究；唯讀，只改本工單檔）
- **完成時間**：2026-12-10T19:47:04+08:00
- **session_id**：5f5527cf-0b4c-442e-aee4-760da58c123a
- **落點檢查**：PASS。C-0 `repo` = `better-agent-terminal`、`basename(REPO_ROOT)` = `better-agent-terminal`；C-1 工單在 repo 內；C-3 只有工單本身 → 不適用；C-2 無 `branch` 欄位。`BAT_WORKSPACE_ID` = `cc0afc4a…`（只記錄）。`CT_HOME` 未設（不在 worktree）。
- **模式**：`CT_MODE=yolo`、`CT_INTERACTIVE=0`；沒有向使用者或塔台提問。

### 結論摘要

1. 19:32 那次（塔台分頁 `2b922198`，工作區A 的 Claude 塔台；**不是**本 repo 的塔台 `f32bfa46`）保留的是 **T2781 完成**，原因 `draft`。草稿是 19:30:09（+08:00）一個 **↑ 鍵**（`cause=csi:A`）設起的，之後 7 分鐘 BAT 沒有任何清除信號；19:37:07 發 5 分鐘提醒，19:37:37 使用者按鍵（Enter 或 Ctrl+C）後 1 秒才送出。
2. **判定：① 誤判的可能性高（BAT 的草稿狀態過時）**。使用者放行的那一鍵之後，claude **沒有**觸發 `user-prompt-submit`；第一個 submit 是 BAT 自己的 Enter 之後 103 ms。對照組（同一塔台、同類保留，使用者打完字按 Enter）submit hook 都在使用者 Enter 後約 0.1 s、早於 BAT 送出。⇒ 使用者按 Enter 時輸入框其實是空的。BAT 只認 `\r` / Ctrl+C / `user-prompt-submit` 為「清掉」，使用者用 ↓ 回到空白、Esc Esc、Backspace、Ctrl+U 等把框清空時，BAT 的 `draft` 會一直留著。
3. **12-03 起共 6 次 `draft` 保留**：4 次是真的草稿（38～51 s，使用者送出自己的文字後 1 s 送出，符合設計）；2 次（12-09 T2759 313 s、12-10 T2781 330 s）是同一型的過時草稿，兩次都撐到 5 分鐘提醒、都是使用者按一鍵且**沒有** submit 才放行。跟換新對話（T1053）、啟動 prompt 回合（T0978）、提示期間單鍵（T0940）都無關。
4. **修正方向**（不實作）：(a) ↑／↓ 歷史瀏覽回到原位時恢復「沒有草稿」；(b) 把「使用者 Enter 之後沒有 `user-prompt-submit`」當成草稿過時的事後信號，記日誌並計數；(c) 補日誌：清除原因、草稿期間的按鍵類別統計、放行原因；(d) 提醒提前、說明草稿怎麼來的（類別＋幾分鐘前）、提醒裡直接給「立即送出」。🔴 不建議自動逾時放行（通知會接進使用者真的打了一半的文字）。

### 時間線

塔台分頁 `2b922198`（工作區A 的 Claude 塔台，契約 2，hooks `injected`；BAT `bat_whoami` 確認本工單的塔台是 `f32bfa46`，不同分頁）。時間：UTC（括號內 +08:00）。來源：`debug-20261210-161351.log`，只摘類別與必要欄位。

| 時間 UTC（+08:00） | 事件 | 日誌 tag |
|---|---|---|
| 11:27:39（19:27:39） | 草稿設起 `cause=printable bytes=1` | `[notify-hold] draft set` |
| 11:28:13（19:28:13） | 使用者送出（Enter 已在 `trackDraft` 清掉草稿，所以 hook 時沒有 `draft cleared` 紀錄） | `[turn] … started (hook user-prompt-submit)` |
| 11:28:58（19:28:58） | 塔台回合結束，沒有 blocked／選單 | `[turn] … ended (hook stop)`、`[attention] → none` |
| **11:30:09（19:30:09）** | **草稿設起 `cause=csi:A bytes=3`（↑ 鍵）**；之前最後一次清草稿是 11:28:13 前的 Enter | `[notify-hold] draft set` |
| 11:32:07.211（19:32:07） | `bat-notify --submit` T2781：`terminal:notify` result=true；文字與 Enter 都 `held … reason=draft`（keypress result=held）；bat-scripts.log 同時段吻合 | `[notify-hold] held`、`[remote][terminal]` |
| 11:35:51（19:35:51） | 使用者回到塔台分頁（focus regain → looked at），沒有按鍵紀錄 | `[workspace-waiting]` |
| 11:37:07（19:37:07） | 5 分鐘提醒，系統通知「塔台有 1 則通知等了 5 分鐘」 | `[notify-hold] reminder … reason=draft`、`reminder shown` |
| 11:37:23～30 | 使用者切到 Worker 分頁（T2781）再切回塔台 | `[resize] isActive` |
| 約 11:37:36.6 | 使用者一次輸入讓草稿變成「沒有」（只可能是 `\r` 或 Ctrl+C；BAT 不記這個轉換）→ 安靜 1 s | （無紀錄，由 sent 時間回推） |
| 11:37:37.640（19:37:37） | 送出文字＋ Enter（`reason=draft`）；**沒有** `send-now` | `[notify-hold] sent` |
| 11:37:38.009 | 第一個 `user-prompt-submit`：BAT 的 Enter（11:37:37.906）後 103 ms，**使用者那一鍵之後沒有 submit** | `[turn] … started` |
| 11:37:56 | 塔台處理 T2781，排 `--close-worker` | `[close-worker]` |

- 塔台回合狀態：11:28:58 起到 11:37:38 都是閒置（沒有 turn、沒有 blocked、沒有 `reading`）。
- 這段期間沒有 `tower-new-conv`、`draft kept`、`draft cleared`、`single-key prompt answered`、`(during prompt)`。

### 判定

**① 誤判（BAT 的草稿狀態過時）的可能性高；BAT 的程式照設計執行，沒有走錯路徑。**

依據：

1. 能把 `draft` 變成「沒有」的只有三條：`trackDraft` 看到 `\r` / `\x03`（不記日誌）、`onPromptSubmitted`（記 `draft cleared`）、「立即送出」（記 `send-now`）。後兩者都沒有紀錄 ⇒ 是使用者按了 Enter 或 Ctrl+C（使用者說是按 Enter）。
2. claude 在輸入框有字時按 Enter 會送出並觸發 `user-prompt-submit`。同一塔台的對照組量到的延遲：
   - 12-10 09:26 T2774：hook 09:26:27.757，BAT 送出 09:26:28.679（使用者 Enter 後約 0.1 s 就有 hook，BAT 1 s 後才送）。
   - 12-09 03:56 回答 A-21：hook 03:56:32.334，送出 03:56:33.266。
   - 12-08 兩次（另一工作區的塔台 `49ab87ff`、本 repo 塔台 `f32bfa46`）同樣是 hook 早於 BAT 送出約 0.9 s。

   這次與 12-09 T2759 兩次都**沒有**這個 hook，第一個 hook 在 BAT 自己的 Enter 之後 103 ms / 81 ms ⇒ 使用者按 Enter 時輸入框是空的（claude 對空白 Enter 不送出）。若使用者按的是 Ctrl+C，則無法用這個方法判斷。
3. 所以在保留期間，輸入框是在某個時點被清空，但 BAT 看不到。`trackDraft` 只要不是 `\r` / Ctrl+C 就不會清草稿（`src/lib/tower-input-draft.ts` 檔頭與 `scanDraft`）：
   - ↓（`csi:B`）算草稿：使用者 ↑ 叫出上一則、再 ↓ 回到空白時，BAT 仍判有草稿。
   - Backspace（0x7f）、Ctrl+U / Ctrl+W（C0）、單獨 Esc 都「不改變」：刪光文字或 claude 的 Esc Esc 清空輸入框時，BAT 仍判有草稿。
   - ↑ 在 claude 輸入框空白時叫出歷史，是**真的**有字（12-10 08:49 與 09:25 兩次 ↑ 之後使用者都在 9～80 s 內送出了東西，符合這個解讀）。

   這次 ↑ 之後實際是哪一鍵把框清空，日誌無法分辨：草稿已經是 true 之後，BAT 不記任何按鍵。
4. 分類：屬「該清沒清」，原因是 BAT 只從使用者送進 PTY 的位元組猜，看不到畫面（設計上已知的取捨：「猜錯只是多保留」）。這不是 T0964 / T0972 / T0978 路徑的缺陷：那三條都只在 hook 時清，這次根本沒有 hook。
5. 未驗證：claude 2.1.x 全螢幕模式（本分頁是 alt buffer＋滑鼠追蹤 `any`）下 ↑ / ↓ / Esc Esc 對輸入框的實際效果，本單唯讀、不開 claude turn，沒有實測。

### 其他次數（12-03 起，19 個 debug 日誌）

`draft set` 原因分布（共 211 次）：`printable` 105、`tab` 60、`paste` 18、`alt-key` 15、`csi:A` 9、`csi:B` 3、`csi:Z` 1。`draft set` 只是設起，不代表保留；被保留的只有下列 6 次：

| 日期 UTC | 塔台分頁 | 被保留的 | 草稿原因（距保留） | 放行 | 保留多久 | 判讀 |
|---|---|---|---|---|---|---|
| 12-08 00:40 | `49ab87ff`（工作區B） | T0634 | `printable`（17 s） | 使用者送出（hook 早於送出 0.9 s） | 51 s | 真的草稿，預期 |
| 12-08 03:14 | `f32bfa46`（本 repo 塔台） | T1069 | `printable`（3 s） | 使用者送出（同上） | 38 s | 真的草稿，預期 |
| 12-09 03:55 | `2b922198`（工作區A） | 待辦回答 A-21 | `printable (during prompt)`（110 s） | 使用者送出（同上） | 49 s | 真的草稿，預期 |
| 12-09 07:35 | `2b922198` | T2759 | `printable bytes=2`，2 s 後 Ctrl+V 貼圖（537 s） | 使用者一鍵、**沒有 submit** | **313 s**（觸發提醒） | **過時草稿**（同本次） |
| 12-10 09:25 | `2b922198` | T2774 | `csi:A`（40 s） | 使用者送出（同上） | 40 s | 真的草稿（↑ 叫出歷史後送出） |
| 12-10 11:32 | `2b922198` | T2781 | `csi:A`（118 s） | 使用者一鍵、**沒有 submit** | **330 s**（觸發提醒） | **過時草稿**（本次） |

共同模式：

- 會拖到 5 分鐘的兩次，都是「設起草稿之後使用者離開、回來時框是空的」，放行時都沒有 submit。觸發的輸入一次是 ↑、一次是兩個字加貼圖，都不是單一固定按鍵。
- 真的草稿 4 次都在 1 分鐘內由使用者自己送出而放行，沒有問題。
- 相關性：
  - 換新對話（T1053）：12-08 的 `tower-new-conv` 紀錄在 02:51 與 05:31，6 次保留前後 10 分鐘內都沒有。
  - 啟動 prompt 回合（T0978）：6 次都沒有 `launch-prompt` / `draft kept`。
  - 提示期間：只有 12-09 03:55 那次是 `(during prompt)`，而且是真的草稿。
  - 貼上：T2759 有 Ctrl+V 貼圖。
  - IME：日誌沒有可分辨的紀錄。
  - 焦點切換、滑鼠：保留期間有 focus regain，但與設起 / 清除草稿無關。
- `send-now`（「立即送出」）在 6 次中都沒有被用過。
- `bat-scripts.log` 與 `bat-scripts-20261210-161351.log` 同時段的 bat-notify：`--submit`、`terminal:notify` result=true、keypress result=`held`，helper 端正常（依 T0788 契約，`held` 時 exit 0）。

### 修正方向（不實作；依建議順序）

1. **↑／↓ 歷史瀏覽回到原位時恢復「沒有草稿」**（`src/lib/tower-input-draft.ts` `scanDraft` / `DraftState`）
   - `DraftState` 多兩個欄位：`historyDepth`（從「沒有草稿」開始的 ↑ 次數減 ↓ 次數）與 `editedInHistory`（期間有沒有其他會改輸入框的鍵）。
   - 只有「從沒有草稿開始、只按了 ↑ / ↓ / 中性鍵、深度回到 0」時才回到「沒有草稿」。其他情況照舊算草稿（保守方向不變）。
   - 涵蓋本次最可能的「↑ 看一下再 ↓ 回來」。
   - 須先在 claude 2.1.x（一般與全螢幕模式各一次）實測 ↓ 回到最底是否真的還原成原本空白的輸入框，才實作。
2. **Esc Esc 清空**（同檔）
   - claude 在輸入框有字時連按兩次 Esc 會清空輸入框（需實測目前版本與全螢幕模式）。
   - 可考慮「閒置（非回合中）時，`ESC_DOUBLE_MS` 內兩個單獨 Esc → clear」。
   - 回合中的 Esc 是中斷，不能套用；需要 PtyManager 的回合狀態，所以判斷要放在 `electron/notify-hold.ts` `onUserInput`，不能放在純函式。
   - 風險比第 1 項高，列為第二順位。
3. **事後偵測（只記錄，不改行為）**（`electron/notify-hold.ts` `onUserInput` / `onPromptSubmitted`）
   - 使用者在草稿中按 Enter 之後 `NOTIFY_HOLD_SUBMIT_ENTER_GUARD_MS`（2 s）內沒有 `user-prompt-submit`，記一行 `[notify-hold] draft stale? terminal=… enter-without-submit draftAge=<s>`。
   - 這行可以量出誤判率，作為要不要做第 1、2 項的依據。
4. **提醒更快、更清楚**（`electron/notify-hold.ts` `NOTIFY_HOLD_DRAFT_REMIND_MS`、`src/components/TerminalPanel.tsx` 提醒通知、`src/locales/*.json` `notifyHold.reminderTitle` / `reminderBody`）
   - 提醒改早（例 60～90 s）。目前標題寫死「等了 5 分鐘」，要改成帶變數。
   - 內文帶草稿來源類別與時間（例「BAT 依 7 分鐘前的 ↑ 鍵判斷輸入框有字；輸入框若是空的，按 Enter 或「立即送出」即可」）。
   - 系統通知點擊後聚焦該分頁並帶出「📨 待送」。
   - 不記內容，只用 `draftCause` 類別。
5. 🔴 **不建議**：
   - 逾時自動放行：草稿是真的時，通知文字會接進使用者打了一半的文字並被 Enter 送出，比延遲更糟。
   - 讀畫面判斷輸入框是否空白：headless 沒有畫面；claude 輸入框的樣式隨版本變動；T0667 也限定縮圖以外不讀 xterm buffer。

### 要補的測試或日誌

- **日誌**（建議先做，零行為變化）：
  - `draft cleared terminal=… cause=enter|ctrl-c`：補上 `trackDraft` 清草稿這條目前沒有記錄的路徑。
  - 草稿期間的按鍵類別計數，在清除時一起記，例 `keys: csi:B×1 esc×2 bs×5`。只記類別與次數，不記內容。
  - 保留佇列放行時記放行原因：`release=draft-cleared(enter|ctrl-c|hook)|send-now|quiet`。
  - 上面第 3 項的 `enter-without-submit`。
- **單元測試**（實作第 1、2 項時）：`src/lib/__tests__/tower-input-draft.test.ts`
  - ↑↓ 回到原位 → 沒有草稿。
  - ↑ 後打字再 ↓↓ → 仍有草稿。
  - 原本就有草稿時 ↑↓ → 仍有草稿。
  - paste 中的 ↑ → 仍有草稿。
- **單元測試**（同上）：`electron/__tests__/notify-hold.test.ts` 另開新檔，不改舊檔（CLAUDE.md：`notify-hold.test.ts` 不改）
  - 閒置時 Esc Esc 清草稿、回合中不清。
  - Enter 後 2 s 沒有 hook → 記 `draft stale?`。
  - 提醒時間與文字帶入草稿類別。
- **實測**：claude 2.1.x 一般模式與全螢幕模式下 ↑ / ↓ / Esc Esc / Ctrl+U 對輸入框的實際效果（第 1、2 項的前提）。

### 遭遇問題

- 日誌無法分辨 ↑ 之後是哪一鍵把框清空：草稿為 true 之後 BAT 不再記錄按鍵。也無法分辨使用者放行時按的是 Enter 還是 Ctrl+C。判定以使用者「按 Enter」的描述，加上「沒有 submit hook」推得。
- 工作樹另有他人未提交的 `_ct-workorders/T1087-research-weekly-log-review-20261210.md` 變更，未動、未提交。

### 互動紀錄

- [19:44] 開工（yolo，`CT_INTERACTIVE=0`）；全程未提問。

### 修改檔案

- `_ct-workorders/T1086-research-bug270-notify-held-as-draft.md`（本工單，只改這個檔）

### Commit

- 只提交本工單檔（`git commit --only`）；不 push。

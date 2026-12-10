---
schema_version: 1
schema_kind: workorder
id: T1086
title: "研究：BUG-270 Worker 回報卡在塔台待送（判定有草稿）——從日誌找原因與修正方向（唯讀）"
type: research
status: PENDING
repo: better-agent-terminal
project: maintenance
priority: P1
sizing: S
created_at: "2026-12-10T19:41:39+08:00"
updated_at: "2026-12-10T19:41:39+08:00"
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

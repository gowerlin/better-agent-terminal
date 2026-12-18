---
schema_version: 1
schema_kind: workorder
id: T1138
title: "研究：每週日誌清查（PLAN-067 第 4 次）：2026-12-10 之後的 BAT 日誌、一週記憶體取樣 CSV、CI 失敗紀錄（唯讀）"
type: research
status: DONE
started_at: "2026-12-18T09:39:09+08:00"
updated_at: "2026-12-18T09:48:42+08:00"
completed_at: "2026-12-18T09:48:42+08:00"
session_ids:
  - "d80062c0-c2b0-492b-a8a8-11c793ccef90"
repo: better-agent-terminal
project: maintenance
priority: P2
sizing: S
created_at: "2026-12-18T09:38:59+08:00"
depends_on: []
related:
  - "PLAN-067（每週日誌清查；D323）；上一次清查 T1087（範本與比對基準，2026-12-10），再上一次 T1042"
  - "T1092（每小時記憶體取樣到 2026-12-17，CSV 交本單判讀；移除指令在 T1092 回報區〈移除指令〉）"
  - "已知、不算新問題：BUG-214（延後）、BUG-269（FIXED，等 macOS 回報者驗收）、BUG-273（OPEN，等卡頓資料）；BUG-271 FIXED（T1089，要靠日誌驗收）；BUG-278 殘留候選（D908）"
  - "CLAUDE.md「Logging」（含停頓診斷日誌 T1100）「Terminal Server 存活判定與 recovery」「升級結束終端的提示與說明」「塔台等使用者回答時保留 Worker 通知」各節；`docs/agent-guide/logging.md`"
affects_files:
  - _ct-workorders/T1138-research-weekly-log-review-20261218.md
renew_count: 0
互動模式: disabled
worker_question_timeout: 30
interaction:
  mode_hint: yolo
  interactive: false
  intervention_type: context-dependent
memory_overrides:
  - "🔴 唯讀：repo 只能寫本工單檔（`git commit --only _ct-workorders/T1138-research-weekly-log-review-20261218.md`）。不改產品程式、不開 BUG / PLAN 檔、不改任何 `_ct-workorders/_*` 檔與 PLAN-067（BUG / PLAN 與清查紀錄由塔台依本單結論處理）。不切分支、不 push。"
  - "🔴 不干擾使用者正在用的 BAT：不結束、不重啟、不附加 debugger 到任何 BAT / Terminal Server / `bat-pty-holder` / shell 程序；不安裝 / 解除安裝；不改 Settings；不呼叫會改變狀態的 helper（只允許 `bat-terminal.mjs --version` 與 BAT MCP 唯讀 tool）。程序資訊只用唯讀查詢（PowerShell `Get-Process` / `Get-CimInstance Win32_Process`）。"
  - "🔴 讀日誌：`%APPDATA%\\BetterAgentTerminal\\Logs\\` 下 2026-12-10 19:51:28（+08:00，= 11:51:28Z；日誌內時間是 UTC）之後的紀錄：`debug-20261210-161351.log`（只看截止之後）起到目前仍在寫入的 `debug-20261214-110742.log`（約 11.6 MB，12-14 起同一次執行），以及期間的 `.second-instance.log`、`.installer-quit.log`；`bat-scripts.log` 與輪替檔；`Crashes\\reports\\` 確認 12-10 之後有沒有新 dump。大檔用 `Select-String` / 分段讀，不整檔載入。比對基準：T1087 回報區〈調查結論〉。"
  - "🔴 記憶體 CSV：讀 `%LOCALAPPDATA%\\BAT-mem-sampling\\samples.csv`（判讀建議見 T1092 回報區〈給 2026-12-17 清查的判讀建議〉）。報告寫完、commit 後才移除：照 T1092〈移除指令〉執行 `Unregister-ScheduledTask -TaskName 'BAT-mem-sampling' -Confirm:$false` 與刪除 `%LOCALAPPDATA%\\BAT-mem-sampling`；刪除前先確認目錄內只有 `sample.ps1`、`samples.csv`（有其他檔就不刪、回報區寫明）；移除結果補記在回報區。不動其他排程工作。"
  - "🔴 CI（唯讀）：`gh run list -R gowerlin/better-agent-terminal --status failure --created '>=2026-12-10'`，失敗的 run 用 `gh run view <id> -R gowerlin/better-agent-terminal --log-failed` 看原因；🔴 每個 `gh` 都帶 `-R gowerlin/better-agent-terminal`，不得 rerun / cancel / dispatch 任何 workflow。"
  - "🔴 隱私（公開 repo，D176）：回報區不得貼權杖（`batcap.`、server token）、env 值、PTY 輸出內容、claude / codex / agy 對話內容、完整 session id（只寫前 8 碼）、使用者家目錄（寫 `<使用者資料夾>`）、客戶 / 專案真名（工作區名稱一律寫「工作區A / B …」）、網址中的客戶網域。引用日誌只摘訊息類別與必要欄位（時間、模組 tag、錯誤碼、數量），每類最多 3 行樣本並去識別。"
  - "🔴 yolo：不得問使用者；判讀問題依 ct-exec § Questions For Tower 問塔台。不開會耗 token 的 claude / codex / agy turn。"
---

# T1138 — 研究：每週日誌清查（PLAN-067 第 4 次）

## 研究目標

PLAN-067 每週清查一次 BAT 日誌，找出平常沒人看到的問題並提出改善計畫。上一次是 T1087（2026-12-10 19:51）。這段期間發了 `v0.8.3-pre.1`～`pre.6` 與 `v0.8.3` 正式版（2026-12-13，D933），內容含：關機時 session id 補回（T1089 / BUG-271）、helper 連線重試結束紀錄（T1091）、claude 資料夾信任提示（T1097 / BUG-272）、macOS Skia Graphite 設定（T1098 / BUG-269）、停頓診斷日誌（T1100 / BUG-273）、點通知帶回視窗（T1107 / T1112）、草稿誤判與「我沒在輸入」（T1125 / BUG-278）、回答早於選單（T1126 / BUG-279）、多行回答與送出勾選（T1129）、BUG-280 / 281。

要回答：

1. 日誌中有沒有 **錯誤 / 例外 / 非預期警告**（依類別彙總：次數、第一次與最後一次時間、模組 tag、版本），哪些是 T1087 之前就有的、哪些是新出現的。
2. **期間新功能相關**的紀錄是否正常：
   - BUG-271 驗收：關機（`[session-end]`）前 Terminal Server 先死、走了 recovery 的情況，下次啟動 `[interrupted-agents]` 的 session 還是不是 `unknown`；`recoveryBeforeSessionEnd` 說明行。
   - 停頓診斷（T1100）：`[main-stall]`、`[renderer-longtask]`、`[git] slow`、`late pong … since the previous pong` 的次數、分布與最大值，集中在什麼時段或操作（只記類別與毫秒）。
   - `connect-retry` / `connect-retry-end`（T1091）、`launch-suspect … claude folder trust`（T1097）、`front=` / `window:bring-self-to-front`（T1107 / T1112）。
   - `[notify-hold]`：`CHECKPOINT false-draft`、`draft stale?`、`single-key not answer`（BUG-278 殘留候選）、`multiline-unsupported`、`menu esc`、`held` 的原因分布；有沒有通知被長時間保留（> 5 分鐘）。
   - recovery、孤兒清理、hello 協商失敗、升級接回、塔台宣告還原、Worker 回收失敗。
3. **版本與啟動**：每次啟動的版本號、啟動 / 結束方式（正常、升級、第二實例、關機、當機），升級是否都接回成功。
4. **日誌量**：`debug-20261214-110742.log` 一次執行約 11.6 MB，哪些模組 tag 佔最多（行數與位元組前 10 名），是否需要降噪或調等級。
5. **記憶體**：
   - 讀 T1092 的每小時 CSV：依主行程啟動時間分段，算各程序類型 Private / WS 的斜率（MB / 小時），有沒有持續成長；分頁數與 conhost 數是否一致。
   - 目前 BAT 各程序的 WorkingSet / Private（唯讀，兩次取樣相隔幾分鐘），與 T1087 比較。
   - 判讀完後照 `memory_overrides` 移除取樣排程與目錄。
6. `bat-scripts.log`（含輪替檔）：helper 派工 / notify / close-worker / answer / new-conversation 的失敗，依 helper 與錯誤碼分組。
7. **CI**：2026-12-10 之後 GitHub Actions 的失敗 run：哪個 workflow、原因類別、是否已由後續 run 修好、是否像偶發測試。特別看 `test:unit` 在負載下逾時的測試（本機觀察：`shared-conout`、`headless-terminal`、`headless-blocked-state-e2e`，T1136 期間 4 次、單跑都過）在 CI 有沒有出現。

## 已知資訊

- 已知問題不要當成新問題（見 `related`）；但幅度或頻率明顯變大要寫出來。
- T0892 / T1042 / T1087 判定為預期的：`[program-status] … probe seen, no reply (win32 ConPTY drops OSC replies)`、`[BUG-129] dispatch cwd outside the landing workspace` WARN（在暫存目錄派工）、共用 conout Worker 的日誌在 Windows 看不到、`[close-worker] NOT_FOUND`（重送）。
- T1087〈改善計畫〉的再觀察項：主行程 Private 比 T1042 高約 20 MB；`[workspace-store] … has no valid workspace, skipping`。

## 研究指引

- 先用 `Select-String` 抓 `error|exception|fail|warn|uncaught|unhandled|crash|ENOENT|EPIPE|ECONNRESET|timeout|recovery|restart|exit code` 等關鍵字，依模組 tag 分組計數，再逐類判讀。
- 每一類給判定：**預期**（附依據）／**既有問題**（T1087 之前就有，或已有 BUG 單）／**新問題**（需塔台決定是否開 BUG）。
- 回報區照 T1087 的結構：〈調查結論〉（各問題一節）＋〈改善計畫〉（依影響排序，每項一個建議）。

---

## 回報區

> 以下由 sub-session 填寫，請勿在指揮塔 session 中編輯

### 完成狀態
DONE —— 七個研究問題都有答案。期間 7 次升級（`0.8.2` → `0.8.3-pre.1` … `pre.6` → `0.8.3`）全部自動接回 holder，4 次 Windows 關機全部寫出結束紀錄並在下次啟動列出 agent 分頁；**BUG-271 的修正在實機生效**（2 次「關機前 Terminal Server 先死」都記了 `from-interrupted=N` 與說明行，下次啟動被 recovery 中斷的 10 個分頁全部帶 session）。停頓診斷（T1100）在 0.8.3 的 94 小時執行裡 **0 筆**；CI 本期 18 個 run **0 失敗**；`bat-scripts.log` 的失敗全是預期或呼叫端用法錯誤。記憶體：主行程斜率 0.38 MB/小時、handle +19/天，**未達 T1092 的開單門檻**；renderer 隨分頁數成長，列再觀察。**找到 2 個新的小問題**（markdown 預覽遇到沒註冊的程式碼語言記成 ERROR；第二實例帶 `--version` 也會在執行中的 BAT 開新視窗）與 1 個 BUG-271 剩餘缺口（從「被中斷的 agent 分頁」恢復後沒回報 SessionStart 的分頁，下次關機仍是 `session=unknown`），都不影響功能。
- **session_id**：d80062c0-c2b0-492b-a8a8-11c793ccef90

**落點檢查**：PASS。C-0 `repo` = `better-agent-terminal`，`basename(REPO_ROOT)` = `better-agent-terminal`；C-1 PASS；C-3 不適用（`affects_files` 只有本工單）；C-2 工單沒有 `branch` 欄位（目前 `main`）。`CT_HOME` 未設（非 worktree）。`BAT_WORKSPACE_ID` 已設定（只記錄存在）。`CT_MODE=yolo`、`CT_INTERACTIVE=0`。

### 互動紀錄
- 無提問（判讀都能由日誌、原始碼、已存的工單決定）。
- 唯讀遵守：日誌以 Python 逐行串流讀取（只輸出去識別後的類別與計數）；程序只用 `Get-Process` / `Get-CimInstance Win32_Process`；`git log` / `git grep` / 讀原始碼；`gh run list` / `gh run view`（都帶 `-R gowerlin/better-agent-terminal`）。沒有結束 / 重啟 / 附加任何程序，沒改 Settings，沒呼叫任何 helper，沒 rerun / cancel / dispatch workflow。
- 暫存腳本放在 session scratchpad（不在 repo）。

### 調查結論

**範圍**：截止時間 2026-12-10 11:51:28Z 之後，`debug-*.log` 共 27 個有內容的檔（一般 14 個、`.installer-quit.log` ×7、`.second-instance.log` ×3、另含截止前開始的 `debug-20261210-161351.log` 截止後部分），合計 160,935 行 / 19.3 MB；`bat-scripts.log` 截止後 68,051 筆 JSON（全部可解析，`batcap.` 0 筆；輪替檔 `bat-scripts-20261210-161351.log` 最後寫入在截止前，不在範圍內）。日誌時間為 UTC。
- **覆蓋**：12-10 以來的 debug 檔全部還在，沒有覆蓋缺口。
- `Crashes\reports\`：最新 dump 仍是 11-04，**12-10 之後沒有新 dump**（`settings.dat` 12-14 寫入）。

#### 1. 錯誤 / 例外 / 警告（`[ERROR]` / `[WARN]` 全部，加關鍵字掃描）

| 類別（模組 tag） | 次數 | 時間（UTC） | 判定 |
|---|---|---|---|
| `[ERROR] [PtyManager] Terminal Server died — attempting recovery... (reason=ipc-exit)` | 2 | 12-11 07:18:37、12-12 11:27:57 | **預期（關機）**：都在 Windows 結束工作階段時（`reasons=shutdown` / `critical`），各 53 ms / 35 ms 後有 T1089 的說明行 `the Terminal Server recovery … came from this session end — Windows ended the PTY holder first; not a crash`。T1087〈改善計畫〉3 的「說明行」已生效；ERROR 層級本身沒改（見〈改善計畫〉4）。 |
| `[ERROR] [RENDERER] Could not find the language '<lang>', did you forget to load/include a language module?` | 53（`powershell` 27、`batch` 15、`nginx` 10、`text` 1） | 12-11 11:43 → 12-17 02:49（0.8.3-pre.4 起，3 個檔） | **新出現（小問題）**：`src/components/FileTreeMarkdown.tsx:33–40` 對 markdown 預覽的程式碼區塊呼叫 `hljs.highlight(text, { language: lang })`，語言沒在 `PathLinker.tsx` 註冊時 highlight.js 先 `console.error` 再丟例外，程式 `catch` 後改顯示純文字 —— **畫面正常**，但 preload 把 renderer 的 `console.error` 轉成 `[ERROR]` 寫進日誌。程式路徑早就存在，本期才出現是因為開始預覽含 ` ```powershell ` 等區塊的文件（12-13 06:42 一次開檔就 25 行）。見〈改善計畫〉1。 |
| `[WARN]` | 0 | | 本期沒有任何 WARN（含 T1100 的 `[main-stall]`，它以 WARN 記錄）。 |

- 沒有：`uncaught` / `unhandled` / `[CRASH]` / `render-process-gone` / `child-process-gone` / `EPIPE` / `ECONNRESET` / GPU 掉線 / `[BUG-129]` WARN / 剪貼簿錯誤。
- 仍在、判定預期：`[ct-overview] _tower-state.md summary ignored: YAML parse error` 2 次（12-11 16:53、12-15 02:48），各 50 秒 / 11 秒後 `summary error cleared`（CT 寫入中途被讀到，BUG-217 修正後的行為）；`[notify-hold] atomic closed … cause=timeout kept=0` 7 次（T1087 3 次，同類）。
- T1087 再觀察項 `[workspace-store] … has no valid workspace, skipping`：**本期 0 次**（14 次啟動都沒出現），維持 T1087 的推測（一次性），可結案。

#### 2. 期間新功能相關紀錄

| 項目 | 觀察 | 判定 |
|---|---|---|
| **BUG-271 驗收**（T1089） | 本期 2 次「關機前 Terminal Server 先死」：12-11 07:18 `[session-end] reasons=shutdown ptys=10 claude-sessions=9 from-interrupted=7`、12-12 11:27 `reasons=critical ptys=3 claude-sessions=3 from-interrupted=3`，兩次都有 `recoveryBeforeSessionEnd` 說明行（53 / 35 ms）。下次啟動：12-13 02:11 列出 3 個分頁 **全部帶 session**；12-11 07:20 列出 9 個，**被 recovery 中斷的 7 個全部帶 session**（T1087 期間同情況 12 / 12 是 `unknown`） | **生效**。剩 2 個 `session=unknown` 是另一種情況，見下一列 |
| BUG-271 剩餘缺口 | 那 2 個分頁（12-11 07:20 列出）是同日 06:16:42 使用者從「被中斷的 agent 分頁」一鍵恢復的 Worker（`saved helper Worker → restricted (tower-gone)`、`resumed dispatch … mode=session`，恢復時 BAT 知道 session id）。恢復後到 07:18 關機的 1 小時內，這 2 個分頁**沒有任何 hook 回報**（`bat-scripts.log` 與 debug 日誌都沒有 `session-start`、helper 連線，recovery 的 agent 快照也沒列它們），所以 tracker 沒有 session id，結束紀錄也補不回來 | **小問題（新觀察）**：恢復的 claude 為什麼沒回報 SessionStart，日誌看不出來（不讀 PTY 輸出）。影響：下次關機只能用 `--resume` 選單（本次使用者兩個都按了略過）。見〈改善計畫〉3 |
| Windows 關機結束紀錄（T1046） | `[session-end] … result=written` 4 次（12-10 19:31、12-11 07:18、12-12 01:20、11:27 `critical`）；下次啟動都 `record found` → 孤兒清理 → `[shutdown-interruption] detected: evidence=session-end` → `notice shown`（12-12 01:20 那次下次啟動是 08:48，同樣正常） | 正常。`reasons=critical`（強制關機）也正確處理 |
| 被中斷的 agent 分頁的處理 | 12-11 06:16 使用者一次恢復 8 個，renderer 都回 `resume … → ok mode=session`（2 個 Worker 由主行程 `resumed dispatch`，另 6 個塔台分頁走分頁自己的重啟，清單項目以 `dismissed` / `pty-ended` 移除），其餘場次都是 `dismissed` | 一鍵恢復路徑本期首次在日誌出現，renderer 都回 `ok` |
| 停頓診斷（T1100，`0.8.3-pre.1` 起） | `[main-stall]` 0、`[renderer-longtask]` 0、`[git] slow` 0、`late pong … since the previous pong` 0（0.8.3 這次執行 94 小時、pre.1～pre.6 共約 2 天）；本期也沒有 `System resumed from sleep` | **無停頓紀錄**。BUG-273 仍缺資料（使用者若再遇到卡頓，看當時有沒有這幾類行） |
| `connect-retry` / `connect-retry-end`（T1091） | 0 筆。升級空檔內只有 2 筆 `bat-hook report-hook failed CONNECT_FAILED`（`post-tool-batch`，12-10 19:18:38、12-11 20:18:02，hook 設計上不重試），沒有 notify / close-worker / answer 碰到空檔 | 重試本期仍**沒被觸發**，無法驗證救回效果；日誌功能已在，等下次自然發生 |
| `launch-suspect … claude folder trust`（T1097） | 0 筆；`wait-started` 245 次全部 `started`（`LAUNCH_UNCONFIRMED` 0，T1087 有 1 次） | 本期沒有派到未信任的資料夾，無法驗證 |
| `front=` / `window:bring-self-to-front`（T1107 / T1112） | `reminder clicked … front=` 0 筆；草稿提醒 `reminder shown` 6 次都沒被點 | 無法驗證（沒有點擊） |
| `[notify-hold]` | `held` 199：Worker 通知 `reading` 54、`draft` 37、`queued` 16、`question` 12；待辦回答 `question` 39、`menu-pending` 26、`queued` 13、`draft` 2。`menu esc` 162 行、`menu pending` 64、`swap-hold` on/off 各 6。`dropped` / `held-full` 0。`CHECKPOINT false-draft` 0、`multiline-unsupported` 0（多行回答 `lines≥2` 已送 18 次）、`draft stale?` 2、`reminder` 6 | 正常；T1129 的多行回答實際在用、沒有退回逐行 |
| 長時間保留（> 5 分鐘） | 5 次，最後都送出、沒有遺失：`reason=question` 3 次（8 分 11 秒、36 分 34 秒、7 分 56 秒 —— 塔台停在 AskUserQuestion 等使用者，設計如此），`reason=draft` 2 次（8 分 59 秒、9 分 42 秒，中間都有草稿提醒） | 預期（D228 不自動放行）；`draft` 兩次交 BUG-270 / T1086 一起看次數 |
| BUG-278 殘留候選（D908） | `single-key prompt shown` 9、`single-key not answer` 4：`reason=not-a-key` 2（12-13 02:36、12-15 08:56）、`reason=consumed-by=helper` 2（12-15 00:58、12-16 19:56） | 次數小，只記錄；`consumed-by=helper` 是 helper 寫入先用掉提示，交塔台併入 D908 觀察 |
| 升級接回 PTY holder | 7 次升級全部 `[installer-quit] … PTY holder kept` → `N live PTYs on the PTY holder the installer kept — reconnecting without the Recovery prompt` → `[upgrade-interruption] reattached: … reattached-ptys=7 / 9 / 9 / 9 / 7 / 4 / 7`；`ended-ptys=0 agent-tabs=0` | 正常。主行程停頓 24–29 秒（installer-quit → 新版第一行） |
| hello 協商 | 7 次 `TCP connected to Terminal Server … (protocol 1, BAT 0.8.2 / 0.8.3-pre.4 / pre.6, holder 24.22.2-…)`，失敗 0 | 正常（holder 沿用到下一次關機才換新，設計如此） |
| 塔台宣告還原（T0949 / T1025） | `restored … (Terminal Server PTY list)` 21（`yolo` 13、`on` 4、`ask` 4）；關機後 `not restored (not-running; no surviving Terminal Server)` 12；每次接回都 `window loaded / ready: sent N` → renderer `resync` | 正常 |
| 接回的 Worker preset（T1068） | `restored … preset=claude-cli` 12；`not restored (not-running …)` 2 | 正常 |
| 重建 Worker 決策（`[panel-dispatch]`） | `restricted (tower-gone)` 3（真的建立）、`created=false (unchanged: PTY still running …)` 4 | 正常 |
| heartbeat / recovery（非關機） | `late pong` / re-fork 0；recovery 只有上述 2 次關機；使用者結束時 `TCP close during shutdown — skip re-fork` 2 | 正常 |
| 塔台自動換新對話（T1053） | 走完 6 次（`scheduled now=true … source=settings` → `countdown` → `/clear` → `clear confirmed` → `launch command taken` → `tower declared` → `ended … reason=completed`）、`ended phase=countdown reason=user-input` 2；`waiting-quiet` / `output-active` / `stalled` / `failed` 0 | 正常 |
| `[tower-question]` | `ask` 89、`answer` 89；`expired` / `lost` / `not-polled` 0 | 正常 |
| `[close-worker]` | `scheduled` 236、`close requested` 235（等安靜 4、等完才關 3）、`cancelled (user input while waiting for quiet)` 1、`NOT_FOUND` 1、`ownership from the saved tab` 4 | 預期 |
| `[helper-query]` | `NOT_OWNER` 1（12-11 18:04:43，一個塔台對另一個塔台 `bat_get_state`） | 預期（權限設計） |
| worktree 隔離派工 | `[ct-worktree] … → created` 38，`worktree-status` 13 次全部 OK | 正常 |
| hooks 狀態 | `ok:injected` 46、`none:not-launched-by-bat` 35、`none:no-report` 9（都在關機 recovery 那幾行） | 預期 |

#### 3. 版本與啟動

| debug 檔 | 啟動（UTC） | 版本 | 啟動方式 | 結束方式 |
|---|---|---|---|---|
| `20261210-161351` | 12-10 08:13 | `0.8.2` | （T1087 已列） | 安裝程式（holder 保留，14:32） |
| `20261210-223252` | 14:32 | `0.8.3-pre.1` | 接回 7 PTY | 安裝程式（16:57） |
| `20261211-005758` | 16:57 | `pre.2` | 接回 9 | 安裝程式（18:14） |
| `20261211-021434` | 18:14 | `pre.3` | 接回 9 | 安裝程式（19:18） |
| `20261211-031900` | 19:19 | `pre.4` | 接回 9 | **Windows 關機**（19:31） |
| `20261211-123625` | 12-11 04:36 | `pre.4` | 關機紀錄＋孤兒清理（9 PTY / 8 agent） | **Windows 關機**（07:18，recovery 先發生，`from-interrupted=7`） |
| `20261211-152051` | 07:20 | `pre.4` | 關機紀錄（10 / 9，2 個 unknown 見 2.） | 安裝程式（19:22） |
| `20261212-032248` | 19:22 | `pre.5` | 接回 7 | 安裝程式（20:17） |
| `20261212-041823` | 20:18 | `pre.6` | 接回 4 | **使用者結束**（20:30，`stopTerminalServer=true`） |
| `20261212-091555` | 12-12 01:15 | `pre.6` | 全新啟動（無孤兒） | **Windows 關機**（01:20） |
| `20261212-164821` | 08:48 | `pre.6` | 關機紀錄（1 / 1） | **Windows 強制關機**（11:27 `critical`，recovery 先發生，`from-interrupted=3`） |
| `20261213-101113` | 12-13 02:11 | `pre.6` | 關機紀錄（3 / 3，全部帶 session） | 安裝程式（08:41） |
| `20261213-164140` | 08:41 | `0.8.3` | 接回 7 | **使用者結束**（08:53） |
| `20261214-110742` | 12-14 03:07 | `0.8.3` | 全新啟動 | 執行中（約 94 小時） |

- 合計：安裝程式 7 次（全部是升級）、Windows 關機 4 次（含 1 次 `critical`）、使用者結束 2 次、當機 0 次。7 個 `.installer-quit.log` 都是 4 行 `second instance: handed off to the running BAT, skipping startup`。
- 3 個 `.second-instance.log`：12-15 02:08（使用者再點一次 BAT，命令列沒有參數）＋**12-10 14:37、17:09 兩次命令列是 `BetterAgentTerminal.exe --version`**。三次執行中的 BAT 都緊接著出現第二組 renderer 啟動紀錄（`main.tsx top-level`、`window loaded: sent N Tower declaration(s)`），也就是**開了一個新視窗**：`electron/main.ts:2690` 的 `second-instance` 處理在沒有 `--profile=` 時一律「open new window inheriting first active profile」（`:2736–2742`），不看其他參數。沒參數那次是設計如此；`--version` 那兩次是有人（推測是當時的 Worker / 塔台想查已安裝版本）執行 exe，結果多開了視窗、沒有印出版本。見〈改善計畫〉2。

#### 4. 日誌量

`debug-20261214-110742.log`（12-14 03:07 → 12-18 01:40，約 94.5 小時）99,477 行 / 11.66 MB，約 3 MB / 天。

| 模組 tag | 行數 | 行數占比 | 位元組 | 位元組占比 |
|---|---|---|---|---|
| `RENDERER/[render]`（其中 `Thumbnail render` 約 4.4 萬行） | 48,726 | 49.0% | 5,094,674 | 43.7% |
| `[RemoteServer]`（`Helper authenticated` / `disconnected` 成對） | 40,167 | 40.4% | 4,981,476 | 42.7% |
| `[attention]` | 1,117 | 1.1% | 135,551 | 1.2% |
| `[remote]` | 1,075 | 1.1% | 210,053 | 1.8% |
| `[notify-hold]` | 1,033 | 1.0% | 149,106 | 1.3% |
| `[turn]` | 929 | 0.9% | 106,324 | 0.9% |
| `RENDERER/[terminal-submit]` | 582 | 0.6% | 109,994 | 0.9% |
| `RENDERER/[resize]` | 451 | 0.5% | 56,665 | 0.5% |
| `RENDERER/[workspace-waiting]` | 413 | 0.4% | 78,021 | 0.7% |
| `[tower-cards]` | 409 | 0.4% | 59,835 | 0.5% |

- 前兩名合計 **89%**（T1087 期間 79%：helper 49% + render 30%）。`Thumbnail render` 是每 50 次 render 記 1 行（`src/components/TerminalThumbnail.tsx:229–232`），本期每天 1–1.6 萬行 = 每天 50–80 萬次縮圖 render（約每秒 6–9 次，所有縮圖平均分攤，不是單一分頁）；T1087 期間約每天 2,500 行，**多了 4–6 倍**，與分頁數（現在 10–11 個、T1087 6–7 個）及 Worker 數變多一致，但成長幅度大於分頁數。
- `Helper authenticated` 的來源主要是 `bat-hook`（`bat-scripts.log` 同期 33,330 次 hook，`post-tool-batch` 占 90%；hook 耗時 p50 7 ms、p99 12 ms、最大 152 ms、≥ 1 s 0 次），每次 hook 一組 auth / disconnect 兩行；角色 worker 26,144、tower 8,377。
- 見〈改善計畫〉5。

#### 5. 記憶體

**T1092 每小時 CSV**（`samples.csv` 126 列：`ok` 118、`not-running` 8 —— 12-12 20:00–22:00、12-13 01:00–03:00、12-14 10:00–11:00 BAT 沒開；`error` 0）。依 `main_start` 分 10 段，只有 2 段 ≥ 6 列可算斜率：

| 段落 | 版本 | 列數 / 時長 | 分頁（shell）數 | 主行程 Private | renderer Private | GPU Private | holder Private | 主行程 handles |
|---|---|---|---|---|---|---|---|---|
| 12-11 15:20 起 | `pre.4` | 12 / 11 h | 1 → 4 | 86 → 122 MB（**+2.3 MB/h**，含開分頁；3 分頁不變的 6 列 **+0.9 MB/h**） | 99 → 400 | 178 → 586 | 43 → 68 | 976 → 1,068 |
| 12-13 10:11 起 | `pre.6` | 6 / 5 h | 2 → 9 | 102 → 114（含開分頁） | 110 → 290 | 256 → 447 | 47 → 63 | 1,234 → 1,261 |
| **12-14 11:07 起** | **`0.8.3`** | **84 / 83 h** | 2 → 15 → 8 | 93 → 130 MB，**斜率 0.38 MB/h（9 MB/天）**；分頁數不變的 3 段：−0.09 / +0.02 / +0.95 MB/h | 152 → 520 MB，3.8 MB/h；不變段 +7.3 / **−0.3** / +11 MB/h | 194 → 826（大起大落，最高 948） | 42 → 103 MB，0.37 MB/h；不變段 0.2 / 0.0 / 0.2 | 985 → 1,088（+19/天）；執行緒 41–45 |

- **判定（T1092 門檻）**：主行程最長段 83 小時、斜率 0.38 MB/h < 1 MB/h，handle +19/天 < +500/天 → **不開 BUG**。holder 每分頁約 10–13 MB，與 T1087 同級。
- **renderer**：沒有門檻，但值得記錄：0.8.3 這次執行從 152 MB 漲到 520 MB（12-17 21:00），本次唯讀取樣時已 615–677 MB。成長大致跟著分頁數（每 shell 約 55–76 MB，12-14 76 → 12-17 65）與 Worker 開關（本期關了 235 個 Worker 分頁），12-16 06:00–13:00 分頁數不變的 8 小時是平的（−0.3 MB/h），renderer handles 439 → 456 幾乎不動。**看不出洩漏，但也還不能排除「關掉的分頁沒有全部釋放」**，列再觀察（〈改善計畫〉6）。
- 分頁數與 conhost 數：所有 118 列 `holder_shells == holder_conhost`，一致。
- GPU Private 大起大落（T1092 建議看長期基線）：基線也隨分頁數上升（12-14 約 200–300 → 12-17 約 700）。

**目前 BAT 各程序（唯讀，2026-12-18 09:43:13 → 09:46:13 本地，5 次取樣、相隔 3 分鐘；本次執行已 94.5 小時）**：

| 程序 | 取樣範圍（WS / Private MB） | Peak WS | 執行緒 / handle | T1087（3.5 h、7 分頁） |
|---|---|---|---|---|
| 主行程 | 199–216 / **136–154** | 242.4 | 41–42 / 1,089 | 181–210 / 110–139，Peak 219 |
| renderer | 671–734 / **615–677** | 758.8 | 33 / 456–459 | 322–377 / 263–317，Peak 404 |
| GPU | 188–191 / 935–1,018 | 202.4 | 42 / 680–683 | 140–142 / 403–439 |
| network utility | 51.0 / 11.8 | 51.2 | 17 / 329 | 50.8 / 11.6 |
| crashpad | 41.9 / 8.9–9.0 | 42.1 | 6–7 / 169–190 | 42.1 / 9.0 |
| holder（命令列含 `--max-semi-space-size=1`） | 133.0–133.3 / **103.6–103.7** | 141.5 | 18–20 / 573–591 | 92–94 / 61–63 |
| holder 子程序 | `bash.exe` ×11 → ×10、`conhost.exe` ×11 → ×10，WS 合計 151–166 MB | | | 6–7 ＋ 6–7，88–102 MB |

- 與 T1087 比：主行程 Private 高約 15–25 MB（但跑了 94 小時、分頁多 3–4 個，CSV 斜率顯示是平的）；holder 每分頁約 10 MB（同級）；renderer / GPU 約 2 倍，跟分頁數與執行時長一起看（見上）。

#### 6. `bat-scripts.log`（截止後 68,051 筆）

| 類別 | 次數 | 時間（UTC） | 判定 |
|---|---|---|---|
| 派工 | `terminal-created` 245；`wait-started` 245 全部 `started` | | 正常（`LAUNCH_UNCONFIRMED` 0） |
| `bat-notify` exit 1 `ask-invalid-input`（stdin 不是 JSON） | **14** | 12-10 11:59 → 12-17 16:07 | 預期（Worker 用法錯誤，之後問答 89 / 89 都 `answered`），但比 T1087（2 次）**多了 7 倍**，見〈改善計畫〉的 CT 提醒 |
| `bat-notify` exit 1 `no-message` | 4 | 12-11 14:34 → 12-17 09:37 | 預期：呼叫端漏帶訊息 |
| `bat-hook report-hook failed CONNECT_FAILED`（`post-tool-batch`） | 2 | 12-10 19:18:38、12-11 20:18:02 | 預期：升級空檔，hook 不重試（T1087 6 次） |
| `bat-terminal` exit 3 `close-worker-NOT_FOUND` | 1 | 12-13 06:41:43 | 預期：對已回收的 Worker 重送 |
| `bat-terminal` exit 1 `answer-without-notify-id` / `close-worker-without-notify-id` | 各 1 | 12-14 19:01:59、12-17 21:12:06 | 預期：呼叫端漏帶參數 |
| `bat-mcp tool-call NOT_OWNER` | 1 | 12-11 18:04:43 | 預期（見 2.） |
| `connect-retry` / `RECOVERY_PENDING` / `WORKTREE_FAILED` / `held-full` / `ALREADY_SCHEDULED` / `NOT_ELIGIBLE` / `DISABLED` | 0 | | — |
| 其他成功 | `bat-terminal` exit 0 635、`bat-notify` exit 0 337；`--answer` 89、`--set-role` 45、`new-conversation` 8、`worktree-status` 13、`close-worker` 235 | | 正常 |

#### 7. GitHub Actions（2026-12-10 之後）

- **失敗 run：0**。期間共 18 個 run 全部 `success`：Pre-Release ×6、Release ×1（49085357350，`v0.8.3`）、Pages ×8、Desktop build ×2、Windows upgrade acceptance ×1。
- 本機負載下逾時的 3 個測試在 CI：Release run 的 `tests / unit-tests`（`ubuntu-24.04`，651 檔通過、2 跳過，285.9 s）中 `headless-blocked-state-e2e.test.ts` 17.0 s、`headless-terminal-query-e2e.test.ts` 5.1 s、`headless-terminal.test.ts` 0.7 s、`shared-conout.test.ts` 1.1 s（1 skipped，Windows 專用的部分在 Linux 跳過），`timed out` 0 行。**CI 沒出現**；CI 只在 Linux 跑，Windows 本機負載下的逾時在 CI 看不到（`vite.config.ts` 沒有 `retry` 設定）。

### 改善計畫
（依影響排序，每項一個建議；本期沒有中以上影響的新問題）

1. **markdown 預覽未註冊語言記成 ERROR（小修，低）**：53 行 `[ERROR] Could not find the language …`，畫面正常但會讓清查誤判。建議 `FileTreeMarkdown.tsx` 先 `hljs.getLanguage(lang)`，沒有就走 `highlightAuto` 或純文字（不呼叫 `highlight`）；另可在 `PathLinker.tsx` 補註冊常見的 `powershell`、`dos`（別名 `batch` / `bat` / `cmd`）、`nginx`，`text` / `plaintext` 直接當純文字。測試：未註冊語言的區塊不呼叫 `console.error`、輸出逸出後的純文字。
2. **`BetterAgentTerminal.exe --version` 會在執行中的 BAT 開新視窗（小修，低）**：本期 2 次。建議 `second-instance` 處理（`electron/main.ts:2690`）遇到 `--version` / `-v` / `--help` 這類資訊參數時不開視窗（只記一行），或至少記一行 `second-instance argv=<只記旗標名>` 方便追查；文件註明查版本請讀 `resources/package.json` 或 `bat-terminal.mjs --version`。也可一併提醒 CT：查已安裝版本不要執行 exe。
3. **一鍵恢復後沒回報 SessionStart 的分頁，關機紀錄仍沒有 session id（BUG-271 剩餘缺口，低）**：本期 2 個分頁。建議 `resumed dispatch … mode=session` 時把恢復用的 session id 先記成該分頁的暫定值（`ClaudeSessionPersistence`），收到 SessionStart 再覆蓋；另可對恢復的分頁套用 launch-suspect（N 秒內沒有 SessionStart 記一行），下次遇到就知道 claude 有沒有真的啟動。交塔台決定是否併入 BUG-271 或開新 BUG。
4. **關機時的 recovery 仍記 ERROR（小修，低；T1087〈改善計畫〉3 的剩餘部分）**：說明行已補上，但 `Terminal Server died — attempting recovery` 仍是 ERROR（本期 2 次）。若要讓 ERROR 清單只剩真問題，可在說明行出現時把這兩行降級，或清查時以說明行排除；屬取捨，不急。
5. **日誌降噪（低）**：helper auth / disconnect（40%）與 `Thumbnail render`（49%）合計 89%。建議 (a) `[RemoteServer] Helper authenticated / disconnected` 對 `report-hook` 的連線不記（`bat-scripts.log` 已有每筆 hook），或改成每分鐘彙總一行；(b) `Thumbnail render` 改成每 1,000 次記一行或只在 debug UI 開啟時記。可讓日誌約小 8 成。另：縮圖 render 頻率比 T1087 多 4–6 倍，若要查 renderer 記憶體，可順便看是否有全體縮圖跟著一起重畫（只觀察，不判定）。
6. **再觀察（不開單）**：renderer Private 在 0.8.3 這次執行從 152 MB 漲到 615–677 MB（94 小時），主要跟著分頁數與 Worker 開關；分頁數不變時是平的。下次清查若同一次執行超過 4 天，先看分頁數相同時的 renderer 值是否比本期高（本期 7 分頁約 340–440、8 分頁約 485–563 MB）。BUG-273 仍等卡頓資料（本期停頓日誌 0 筆）。T1091 重試、T1097 信任提示、T1107 / T1112 帶回視窗本期都沒被觸發，下次清查再看。
- 給 CT 的提醒（非 BAT 問題）：`bat-notify --ask` 的 stdin 不是 JSON 14 次（T1087 2 次）、`--answer` / `--close-worker` 漏帶 `--notify-id` 各 1 次、`bat-notify` 沒帶訊息 4 次，之後都有重送成功；`--ask` 的錯誤次數變多，建議 CT 檢查 Worker 產生題目 JSON 的寫法（例如先 Write 成檔再 `<` 送入）。

### 記憶體取樣移除
報告 commit（`cbc9fb84`）之後於 2026-12-18 09:48 執行：
- 刪除前檢查 `%LOCALAPPDATA%\BAT-mem-sampling`：除了 `sample.ps1`、`samples.csv`，還有一個**隱藏的空目錄 `.sonar`**（建立時間 12-10 19:58，與 `sample.ps1` 同一分鐘，內容 0 個檔；推測是編輯器的分析外掛建立的）。依 `memory_overrides`「有其他檔就不刪」，**目錄沒有刪除**，3 個項目都還在。要刪時在一般 PowerShell 執行 `Remove-Item -Recurse -Force "$env:LOCALAPPDATA\BAT-mem-sampling"`（CSV 若要留存請先複製）。
- 排程：`Unregister-ScheduledTask -TaskName 'BAT-mem-sampling' -Confirm:$false` 已執行，讀回 `Get-ScheduledTask` 不存在（False）。執行前最後一次觸發是 12-17 23:00（`LastTaskResult = 0`），`EndBoundary` 已過，之後不會再寫入。沒有動其他排程工作。

### 遭遇問題
- 記憶體取樣：CSV 10 段中只有 3 段 ≥ 6 列（升級頻繁，每段很短），斜率主要靠 0.8.3 的 83 小時段。
- T1091 重試、T1097 信任提示、T1107 / T1112 點通知本期都沒有發生，只能判定「無法驗證」。
- 本單是唯讀研究，沒有建置 / 測試關卡；沒有產品 commit。

### 回報時間
2026-12-18T09:48:42+08:00

---
schema_version: 1
schema_kind: workorder
id: T1087
title: "研究：每週日誌清查（PLAN-067 第 3 次）：2026-12-03 之後的 BAT 日誌、程序記憶體與 CI 失敗紀錄（唯讀）"
type: research
status: DONE
waiting_user: "U-175"
repo: better-agent-terminal
project: maintenance
priority: P2
sizing: S
created_at: "2026-12-10T19:41:39+08:00"
started_at: "2026-12-10T19:44:19+08:00"
updated_at: "2026-12-10T19:51:28+08:00"
completed_at: "2026-12-10T19:51:28+08:00"
session_ids:
  - "88bc624e-9719-4748-9d61-cc72c0a5bcba"
depends_on: []
related:
  - "PLAN-067（每週日誌清查；D323）；上一次清查 T1042（範本與比對基準，2026-12-03），再上一次 T0892"
  - "已知、不算新問題：BUG-214（延後）、BUG-269（OPEN，macOS `--disable-skia-graphite`，Windows 日誌看不到）、BUG-270（OPEN，Worker 通知卡在塔台待送，由 T1086 專查——本單只記次數，不重複深挖）；T1042 列的既有行為（Windows 關機後 agent 分頁無法一鍵恢復、升級空檔 helper 連線失敗、debug 日誌保留不到一週）在 T1044 / T1045 / T1046 後的狀況要確認"
  - "CLAUDE.md「Logging」「Terminal Server 存活判定與 recovery」「Windows PTY holder」「升級結束終端的提示與說明」「塔台自動換新對話（T1053）」各節；`docs/agent-guide/logging.md`"
affects_files:
  - _ct-workorders/T1087-research-weekly-log-review-20261210.md
renew_count: 0
互動模式: disabled
worker_question_timeout: 30
interaction:
  mode_hint: yolo
  interactive: false
  intervention_type: context-dependent
memory_overrides:
  - "🔴 唯讀：只能寫本工單檔（`git commit --only _ct-workorders/T1087-research-weekly-log-review-20261210.md`）。不改產品程式、不開 BUG / PLAN 檔、不改任何 `_ct-workorders/_*` 檔與 PLAN-067（BUG / PLAN 與清查紀錄由塔台依本單結論處理）。不切分支、不 push。"
  - "🔴 不干擾使用者正在用的 BAT：不結束、不重啟、不附加 debugger 到任何 BAT / Terminal Server / `bat-pty-holder` / shell 程序；不安裝 / 解除安裝；不改 Settings（含 Debug Logging 等級）；不呼叫會改變狀態的 helper（只允許 `bat-terminal.mjs --version` 與 BAT MCP 唯讀 tool）。程序資訊只用唯讀查詢（PowerShell `Get-Process` / `Get-CimInstance Win32_Process` 讀 WorkingSet / PrivateMemorySize / 執行緒 / handle / 執行檔路徑 / 命令列中的旗標）。"
  - "🔴 讀日誌：`%APPDATA%\\BetterAgentTerminal\\Logs\\` 下 2026-12-03 16:56:07（+08:00，= 08:56:07Z；日誌內時間是 UTC）之後的紀錄。塔台開單時（2026-12-10 19:41）列出的檔：`debug-20261202-164924.log`（只看截止之後）、`debug-20261203-171750.log`、`debug-20261203-185433.log`、`debug-20261203-191546.log`、`debug-20261204-150152.log`、`debug-20261205-232748.log`、`debug-20261206-175141.log`、`debug-20261206-235759.log`、`debug-20261207-042427.log`、`debug-20261207-050501.log`、`debug-20261207-182425.log`、`debug-20261208-061218.log`、`debug-20261208-133226.log`、`debug-20261209-064258.log`、`debug-20261209-064552.log`、`debug-20261209-110527.log`、`debug-20261209-113220.log`、`debug-20261210-091214.log`、`debug-20261210-161351.log`（目前這次啟動，仍在寫入），以及 `.second-instance.log` ×3、`.installer-quit.log` ×5；`bat-scripts-20261210-161351.log`（10.5 MB）、`bat-scripts.log`（仍在寫入）。`Crashes\\` 有 `reports\\` / `attachments\\` 目錄，確認 2026-12-03 之後有沒有新 dump。大檔用 `Select-String` / 分段讀，不整檔載入。比對基準：T1042 回報區〈調查結論〉。"
  - "🔴 CI（可選，唯讀）：`gh run list -R gowerlin/better-agent-terminal --status failure --created '>=2026-12-03'`，失敗的 run 用 `gh run view <id> -R gowerlin/better-agent-terminal --log-failed` 看原因；🔴 每個 `gh` 都帶 `-R gowerlin/better-agent-terminal`，不得 rerun / cancel / dispatch 任何 workflow。"
  - "🔴 隱私（公開 repo，D176）：回報區不得貼權杖（`batcap.`、server token）、env 值、PTY 輸出內容、claude / codex / agy 對話內容、完整 session id（只寫前 8 碼）、使用者家目錄（寫 `<使用者資料夾>`）、客戶 / 專案真名（工作區名稱一律寫「工作區A / B …」）、網址中的客戶網域。引用日誌只摘訊息類別與必要欄位（時間、模組 tag、錯誤碼、數量），每類最多 3 行樣本並去識別。"
  - "🔴 yolo：不得問使用者；判讀問題依 ct-exec § Questions For Tower 問塔台。不開會耗 token 的 claude / codex / agy turn。"
---

# T1087 — 研究：每週日誌清查（PLAN-067 第 3 次）

## 研究目標

PLAN-067 每週清查一次 BAT 日誌，找出平常沒人看到的問題並提出改善計畫。上一次是 T1042（2026-12-03 16:56）。這段期間發了 `v0.8.2-pre.4`～`pre.9` 與 `v0.8.2` 正式版（D793），內容含：升級空檔 helper 連線重試（T1044 / BUG-260）、日誌保留（T1045 / BUG-261 / 262）、Windows 關機結束紀錄（T1046，PLAN-072）、塔台自動換新對話（T1053 / T1064 / T1072）、連結點擊（T1055 / T1056）、Codex 預設模型與面板（T1060 / T1061）、總覽直接改 CT 設定（T1070 / T1071）、接回 PTY 的 agent / Worker 資訊（T1067 / T1068 / T1078）。

要回答：

1. 日誌中有沒有 **錯誤 / 例外 / 非預期警告**（依類別彙總：次數、第一次與最後一次時間、模組 tag、版本），哪些是 T1042 之前就有的、哪些是新出現的。
2. **期間新功能相關**的紀錄是否正常：`[tower-new-conv]`（排程、等安靜、取消原因、`/clear` 失敗、停滯）、`[notify-hold] swap-hold`、`[session-end]` / `[shutdown-interruption]`、`[upgrade-interruption]` 接回、helper 連線重試、`[helper-query]`、`[tower-question]`、塔台宣告還原。有沒有 recovery、孤兒清理、hello 協商失敗、Worker 回收失敗。
3. **版本與啟動**：每次啟動的版本號、啟動 / 結束方式（正常、升級（5 個 `installer-quit`）、第二實例、關機、當機），升級是否都接回成功。
4. **記憶體**：目前 BAT 各程序的 WorkingSet / Private（唯讀，兩次取樣相隔幾分鐘）、holder 下的分頁數與 conhost 數；與 T1042 比較。
5. `bat-scripts.log`（含輪替檔）：helper 派工 / notify / close-worker / answer / new-conversation 的失敗（exit 非 0、`RECOVERY_PENDING`、`WORKTREE_FAILED`、`LAUNCH_UNCONFIRMED`、`held-full`、`ALREADY_SCHEDULED`、`NOT_ELIGIBLE`、逾時、`NOT_OWNER`），依 helper 與錯誤碼分組。
6. 確認 T1042 的後續是否生效：debug 日誌保留（現在保留了 12-02 起的檔）、升級空檔 helper 連線是否還失敗、關機後 agent 分頁能否恢復。
7. （可選）2026-12-03 之後 GitHub Actions 的失敗 run：哪個 workflow、原因類別、是否已由後續 run 修好、是否像偶發測試。

## 已知資訊

- 已知問題不要當成新問題（見 `related`）；但幅度或頻率明顯變大要寫出來。BUG-270（`[notify-hold]` 草稿保留）只記次數與時間，交 T1086。
- T0892 / T1042 判定為預期的：`[program-status] … probe seen, no reply (win32 ConPTY drops OSC replies)`、`[BUG-129] dispatch cwd outside the landing workspace` WARN、共用 conout Worker 的日誌在 Windows 看不到。

## 調查範圍

- 日誌檔（見 `memory_overrides` 第 3 條）、程序唯讀查詢、必要時讀 main 原始碼（`git grep` / 讀檔，不改檔）、CI 失敗紀錄（可選）。

## 研究指引

- 先用 `Select-String` 抓 `error|exception|fail|warn|uncaught|unhandled|crash|ENOENT|EPIPE|ECONNRESET|timeout|recovery|restart|exit code` 等關鍵字，依模組 tag 分組計數，再逐類判讀。
- 每一類給判定：**預期**（附依據）／**既有問題**（T1042 之前就有，或已有 BUG 單）／**新問題**（需塔台決定是否開 BUG）。
- 回報區照 T1042 的結構：〈調查結論〉（各問題一節）＋〈改善計畫〉（依影響排序，每項一個建議）。

---

## 回報區

> 以下由 sub-session 填寫，請勿在指揮塔 session 中編輯（唯一例外：`### 待塔台決策` 的 `塔台答覆 Q-n` 行由塔台新增）

### 完成狀態
DONE —— 七個研究問題都有答案。期間新功能（塔台自動換新對話、Windows 關機結束紀錄、升級接回、helper 查詢與問答、待送保留）的紀錄都正常；6 次升級全部自動接回 holder，9 次 Windows 關機全部寫出結束紀錄並在下次啟動列出 agent 分頁。**找到 1 個新問題（建議開 BUG）**：關機時若 Terminal Server 先被系統結束（9 次中 4 次），主行程走 recovery 清掉 claude session id，結束紀錄只剩名稱，下次啟動列出的 12 個 agent 分頁全是 `session=unknown`，一鍵恢復退回 `--resume` 選單。另有 4 項小問題與 2 項觀察。T1042 的 5 項改善中 4 項已確認生效。
- **session_id**：88bc624e-9719-4748-9d61-cc72c0a5bcba

**落點檢查**：PASS。C-0 `repo` = `better-agent-terminal`，`basename(REPO_ROOT)` = `better-agent-terminal`；C-1 PASS；C-3 不適用（`affects_files` 只有本工單）；C-2 工單沒有 `branch` 欄位（目前 `main`）。`CT_HOME` 未設（非 worktree）。`BAT_WORKSPACE_ID` = `cc0afc4a-57e9-4f41-b2ed-a2d8bac9e36b`（只記錄）。`CT_MODE=yolo`、`CT_INTERACTIVE=0`。

### 互動紀錄
- 無提問（判讀都能由日誌、原始碼、已存的 BUG / 工單決定）。
- 唯讀遵守：日誌以 Python 逐行串流讀取；程序只用 `Get-Process` / `Get-CimInstance Win32_Process`（WorkingSet / Private / Peak / 執行緒 / handle / 執行檔目錄 / 命令列旗標）；`windows.json` 只以腳本搜尋 6 個分頁 id 是否存在（只輸出筆數）；`git grep` / 讀檔；`gh run list` / `gh run view --log-failed` / `gh api …/runs/<id>`（都帶 `-R gowerlin/better-agent-terminal` 或該 repo 路徑）。沒有結束 / 重啟 / 附加任何程序，沒改 Settings，沒呼叫任何 helper，沒 rerun / cancel / dispatch workflow。
- 暫存腳本放在 session scratchpad（不在 repo）。

### 調查結論

**範圍**：截止時間 2026-12-03 08:56:07Z 之後，`debug-*.log` 共 31 個有內容的檔（含 1 個沒有後綴的 4 行第二實例檔 `debug-20261203-185407.log`，是 T1045 前的 `pre.3` 留下的；`.second-instance.log` ×3、`.installer-quit.log` ×6；塔台開單時列 ×5，實際 6 個），合計 74,207 行；`bat-scripts-20261210-161351.log`（截止後部分）＋`bat-scripts.log` 合計 35,587 筆 JSON（全部可解析）。日誌時間為 UTC。
- **覆蓋**：12-01 起的 debug 檔全部還在，本期**沒有覆蓋缺口**（T1042 缺 5 天）。
- `Crashes\reports\`：最新 dump 是 11-04，**12-03 之後沒有新 dump**（`settings.dat` 12-10 寫入）。

#### 1. 錯誤 / 例外 / 警告（`[ERROR]` / `[WARN]` 全部，加關鍵字掃描）

| 類別（模組 tag） | 次數 | 時間（UTC） | 判定 |
|---|---|---|---|
| `[ERROR] [PtyManager] Terminal Server died — attempting recovery... (reason=ipc-exit / tcp-close)` | 4（ipc-exit 2、tcp-close 2） | 12-04 11:57:47、12-05 16:38:08、12-08 12:35:40、12-09 03:06:08 | **新出現（T1042 為 0），起因是 Windows 關機**：4 次都是該檔最後約 15 行，緊接著 20–40 ms 後 `[session-end] reasons=shutdown … result=written`；其中 3 次同一毫秒有 `[wsl-keepalive] … ended by session end (0x40010004)`。即系統先結束了 holder，主行程把它當成 Terminal Server 當掉走 recovery（`recovery: old Terminal Server process already gone`），之後自己也被結束，沒有 re-fork。recovery 本身無害，但**清掉了 session id**，見 2.「關機紀錄」與〈改善計畫〉1；ERROR 層級在關機時也誤導，見〈改善計畫〉3。 |
| `[ERROR] [wsl-keepalive] holder for <distro> ended unexpectedly (exit code=0x40010004 …)` | 1 | 12-03 09:15:04 | **既有、已修**：是 `pre.3`（T1042 修正前）最後一次關機；之後 7 次都記成 LOG `ended by session end (0x40010004)`。T1042〈改善計畫〉4 生效。 |
| `[WARN] [BUG-129] dispatch cwd outside the landing workspace` | 6 | 12-08 02:55:15 → 03:54:00 | **預期**（T1042 已判定）：同一次 CT 驗收在系統暫存目錄的測試 repo 派工。 |

- 沒有：`uncaught` / `unhandled` / `crash` / `render-process-gone` / `unresponsive` / `did-fail-load` / `EPIPE` / `ECONNRESET` / GPU 掉線 / `[window-open] blocked`（T1042 的再觀察項，本期 0）/ 剪貼簿錯誤（`[clipboard]` 68 行都是 `has-image` / 一次 `read-image`，0 錯誤）。
- 仍在、判定預期：`[program-status] … probe seen, no reply (win32 ConPTY drops OSC replies)` 183 行（T0811）。`[ct-overview] … YAML parse error` 1 次（12-07 13:34:53），19 秒後 `summary error cleared`（BUG-217 修正後的行為）。
- **觀察（來源未定）**：12-10 08:13:52 啟動時 renderer 記 6 行 `[workspace-store] Warning: terminal <id> has no valid workspace, skipping`（`src/stores/workspace-store.ts:160`，分頁的工作區不存在或沒有 `folderPath` 就丟掉）。這 6 個 id 在 12-01 以來的日誌都沒出現過（從沒建立 PTY），現在的 `windows.json` 也已不含（丟掉後重存了），前 17 次啟動都沒有這個警告。推測是前一次執行（12-10 01:12–03:54）移除了一個從沒開過分頁的工作區，分頁留在存檔裡到下次啟動才丟；日誌看不到移除工作區的動作，無法確認。只出現一次，列再觀察。

#### 2. 期間新功能相關紀錄

| 項目 | 觀察 | 判定 |
|---|---|---|
| 塔台自動換新對話（T1053 / T1064 / T1072） | `[tower-new-conv]` 25 行：12-08 02:51–05:31 完整走完 3 次（`scheduled now=true … source=settings` → `countdown` → `sending /clear` → `clear confirmed` → `sending launch command` → `launch command taken` → `tower declared … phase=waiting-declare` → `ended … reason=completed`）；12-06 16:00:48 1 次 `refused … code=DISABLED`（helper exit 11，當時設定關閉）。`waiting-quiet` / `output-active` / `stalled` / `clear-timeout` / `failed` 0 次 | 正常 |
| `[notify-hold] swap-hold` | `on` 3、`off` 3（`queued=0` 2、`queued=1` 1）；期間 1 個 Worker 通知以 `reason=new-conversation` 保留，塔台重新宣告後送出 | 正常 |
| Windows 關機結束紀錄（T1046） | `[session-end] … result=written` 9 次（12-03 11:00、11:58、12-04 11:57、12-05 16:38、12-07 20:11、12-08 12:35、12-09 03:06、12:03、12-10 03:54）；下次啟動 9 次都 `record found` → 孤兒清理 → `[shutdown-interruption] detected: evidence=session-end` → `notice shown`；`[interrupted-agents] shutdown interrupted N agent tab(s); listed N` 9 次共 27 個分頁 | 正常（T1042〈改善計畫〉1 生效）—— **但 4 次的 session id 遺失**，見下一列 |
| 關機紀錄的 session id | 27 個列出的分頁中 **12 個 `session=unknown`**，全部出現在「上一次關機時 Terminal Server 先死、走了 recovery」的那 4 次之後（12-05 15:27 的 2 個、12-06 09:51 的 1 個、12-08 22:43 的 4 個、12-09 03:32 的 5 個）；另外 5 次關機後的 15 個都有 session。recovery 那一刻 `[interrupted-agents] interrupted: … session=<前 8 碼>` 都有值，`[session-end]` 也記 `claude-sessions=N`（數目正確），但下次只剩名稱 | **新問題（建議開 BUG）**。原因（讀碼確認）：`SessionEndRecorder` 的 `collect()`（`electron/main.ts:2775`）用 `claudeSessionPersistence.entries()`，它即時讀 `ptyManager.getClaudeSessionId(id)`（`electron/claude-session-name-record.ts:277–286`）；recovery 已先執行 `blockedTracker.clearAll('Terminal Server recovery')`（`electron/pty-manager.ts:2760`，清 `sessionIds`，`electron/terminal-blocked-state.ts:1050`），所以只剩 `name`、`sessionId: null`。此時 session id 只在 `InterruptedAgentsStore`（`claudeSessionPersistence.interruptedEntries()`）。影響：一鍵恢復退回 `--resume` 選單，使用者要自己找 session；9 次關機有 4 次（44%）中。見〈改善計畫〉1 |
| 被中斷的 agent 分頁的處理 | `[interrupted-agents] removed: … (dismissed)` 23 次，沒有任何一鍵恢復（`resume`）紀錄 | 資料只能看出使用者都按了「略過」；看不出是否改用其他方式恢復，不判定 |
| 升級接回 PTY holder | 6 次升級（12-03 `pre.3→pre.4`、12-06 `pre.4→pre.5`、`pre.5→pre.6`、12-08 `pre.6→pre.7`、`pre.7→pre.9`、12-09 `pre.9→0.8.2`）＋1 次同版重裝（12-06 21:05 `pre.6→pre.6 same-version`）全部 `[installer-quit] … PTY holder kept` → `N live PTYs on the PTY holder the installer kept — reconnecting without the Recovery prompt` → `[upgrade-interruption] reattached: … reattached-ptys=3 / 3 / 3 / 3 / 4 / 2 / 6`；`ended-ptys=0 agent-tabs=0` | 正常。holder 版本依序 `pre.3`、`pre.4`、`pre.6`、`pre.7`（每次關機後換新 holder，升級時沿用，設計如此） |
| 塔台宣告還原（T0949 / T1025） | 每次接回：`[tower-role] restored: … (Terminal Server PTY list)` 共 20 個（`mode=yolo` 14、`mode=on` 6）→ `window loaded / ready: sent N` → renderer `resync: main sent N`，各 8 次；關機後 `not restored: … (not-running; no surviving Terminal Server)` 32 個 | 正常（關機後不還原是設計） |
| 接回的 Worker preset（T1068） | `[worker-launch] restored: … preset=claude-cli mode=yolo (Terminal Server PTY list)` 1 次 | 正常 |
| 重建 Worker 的決策日誌（T1042〈改善計畫〉5） | `[panel-dispatch] … → restricted (tower-gone)` 4 次（真的建立）、`→ created=false (unchanged: PTY still running; not applied: …)` 2 次 | 已修：活著的 Worker 不再被記成降級 |
| heartbeat / recovery（非關機） | `late pong` / `handleServerDeath` / `re-fork` 0；recovery 只有上述 4 次關機 | 正常 |
| hello 協商 | 7 次 `TCP connected to Terminal Server on port … (protocol …, holder …)`，失敗 0 | 正常 |
| `[notify-hold]`（BUG-270 只記次數，交 T1086） | 999 行：`passed` 158、`sent` 164、`held` 43（Worker 通知：`draft` 5、`reading` 4、`new-conversation` 1；待辦回答：`menu-pending` 9、`queued` 7、`question` 6、`draft` 1）、`menu esc` 30、`menu pending` 22、`atomic closed` 15（`cause=timeout kept=0` 3，都在 12-10 同一分頁）、`reading limit` 2、`dropped` / `held-full` 0。**BUG-270 相關（Worker 通知被 `draft` 保留）5 次**：12-08 00:40:24（51 s 後送出）、12-08 03:14:12（38 s）、12-09 07:35:47（5 分 13 秒，中間 5 分鐘時 `reminder … reason=draft`）、12-10 09:25:49（39 s）、12-10 11:32:07（5 分 30 秒，同樣有 reminder）；5 次最後都送出 | 次數與時間交 T1086；沒有遺失 |
| `[tower-question]` / `[helper-query]` | 134 / 232 行：問答 25 題都 `answered`；`helper-query` `NOT_OWNER` 3（12-03 09:18:27–28，同一個呼叫者對 3 個不屬於它的分頁 `bat_get_state`，`bat-mcp` 同時記 3 筆） | 正常 / 預期（權限設計） |
| `[close-worker]` | `close requested` 131、`scheduled` 135（其中等安靜 20）、`cancelled (user input during the delay)` 1、`NOT_FOUND` 4 | 預期（`NOT_FOUND` 是塔台對已回收的 Worker 重送） |
| hooks 狀態 | `ok:injected` 49、`none:not-launched-by-bat` 20、`none:no-report` 8（都在關機 recovery 那幾行）、agy plugin 1 | 預期 |
| 塔台回合訊息卡 | `card added source=hook` 482、`dropped: not a contract-2 Tower` 139（每分頁記一次） | 預期 |

#### 3. 版本與啟動

| debug 檔 | 啟動（UTC） | 版本 | 啟動方式 | 結束方式 |
|---|---|---|---|---|
| `20261202-164924` | 12-02 08:49 | `0.8.2-pre.3` | （T1042 已列） | **Windows 關機**（12-03 09:15） |
| `20261203-171750` | 12-03 09:17 | `pre.3` | 孤兒清理（8 PTY）＋新 holder（關機紀錄功能尚未發佈） | 安裝程式（holder 保留） |
| `20261203-185433` | 10:54 | `pre.4` | 接回 3 PTY | **Windows 關機**（11:00） |
| `20261203-191546` | 11:15 | `pre.4` | 關機紀錄＋孤兒清理（3）＋新 holder | **Windows 關機**（11:58） |
| `20261204-150152` | 12-04 07:01 | `pre.4` | 關機紀錄（4） | **Windows 關機**（11:57，recovery 先發生） |
| `20261205-232748` | 12-05 15:27 | `pre.4` | 關機紀錄（2，session unknown） | **Windows 關機**（16:38，recovery 先發生） |
| `20261206-175141` | 12-06 09:51 | `pre.4` | 關機紀錄（1，session unknown） | 安裝程式（holder 保留） |
| `20261206-235759` | 15:57 | `pre.5` | 接回 3 PTY | 安裝程式（holder 保留） |
| `20261207-042427` | 20:24 | `pre.6` | 接回 3 PTY | 安裝程式（同版重裝，holder 保留） |
| `20261207-050501` | 21:05 | `pre.6` | 接回 3 PTY（same-version） | **使用者結束**（22:47，`user confirmed quit (stopTerminalServer=true)`） |
| `20261207-182425` | 12-07 10:24 | `pre.6` | 全新啟動（無孤兒） | **Windows 關機**（20:11） |
| `20261208-061218` | 22:12 | `pre.6` | 關機紀錄（3） | 安裝程式（holder 保留） |
| `20261208-133226` | 12-08 05:32 | `pre.7` | 接回 4 PTY | **Windows 關機**（12:35，recovery 先發生） |
| `20261209-064258` | 22:42 | `pre.7`（`update-check … latest=v0.8.2-pre.9`） | 關機紀錄（4，session unknown） | 安裝程式（holder 保留，2.5 分鐘後） |
| `20261209-064552` | 22:45 | `pre.9` | 接回 2 PTY | 安裝程式（holder 保留） |
| `20261209-110527` | 12-09 03:05 | `0.8.2` | 接回 6 PTY | **Windows 關機**（03:06，啟動 41 秒後；recovery 先發生） |
| `20261209-113220` | 03:32 | `0.8.2` | 關機紀錄（6 PTY / 5 agent，session unknown） | **Windows 關機**（12:03） |
| `20261210-091214` | 12-10 01:12 | `0.8.2` | 關機紀錄（5 / 4） | **Windows 關機**（03:54） |
| `20261210-161351` | 08:13 | `0.8.2` | 關機紀錄（1） | 執行中 |

- 合計：Windows 關機 10 次（含 `pre.3` 那次）、安裝程式 7 次（升級 6、同版重裝 1）、使用者結束 1 次、當機 0 次。安裝程式那 7 次的第二實例檔（6 個 `.installer-quit.log` ＋ 12-03 那個沒有後綴的）都是 4 行 `second instance: handed off to the running BAT, skipping startup`；另 3 個 `.second-instance.log`（12-04 09:40、12-08 23:56、12-09 06:45 本地）是使用者再次點開 BAT，同樣 4 行就結束，預期。
- 升級時主行程停止 24–45 秒（`installer-quit` → 新版第一行），接回全部成功。

#### 4. 記憶體（唯讀查詢，2026-12-10 本地；本次啟動 16:13 起約 3.5 小時）

| 程序 | 取樣 1（19:47:14） | 取樣 3（19:48:30） | 取樣 4（19:50:42） | Peak WS | 執行緒 / handle | T1042（24 h） |
|---|---|---|---|---|---|---|
| 主行程 | WS 183.8 / Private 112.8 MB | 187.3 / 116.1 | 208.3 / **137.6** | 214.2 → 219.0 MB | 41–42 / 1266 | 188–192 / 114–117 MB，Peak 222 MB |
| renderer | 333.8 / 275.1 MB | 361.4 / 301.8 | 371.3 / 312.6 | 390.3 MB | 33 / 448 | 296–375 / 239–316 MB，Peak 431 MB |
| GPU | 140.5 / 429.6 MB | 141.3 / 438.5 | 142.0 / 403.4 | 147.1 MB | 43 / 686–688 | 147–153 / 522–532 MB |
| network utility | 50.8 / 11.6 MB | 同 | 同 | 51.1 MB | 17 / 329 | 50.8 / 11.7 MB |
| crashpad | 42.1 / 9.0 MB | 同 | 同 | 42.3 MB | 6 / 169 | 41.9 / 9.1 MB |
| **holder**（`bat-pty-holder.exe`，目錄 `24.22.2-64051e19a13b`，命令列含 `--max-semi-space-size=1`） | 91.6 / **60.8 MB** | 92.2 / 61.6 | 93.6 / 62.9 | 100.8 MB | 15–17 / 380–398 | 98.6–99.5 / 67.6–68.2 MB（6–7 分頁） |
| holder 子程序 | 7 × `bash.exe` ＋ 7 × `conhost.exe`，WS 合計 101.5 MB | 同 | 6 ＋ 6，87.5 MB（期間關了 1 個分頁） | | | 6–7 ＋ 6–7，90–105 MB |

取樣 2（19:47:49）：主行程 181.4 / 110.3 MB、renderer 322.3 / 263.2 MB、GPU 140.1 / 405.1 MB、holder 91.9 / 61.3 MB。主行程在取樣 4（距取樣 1 約 3.5 分鐘）Private 多了約 25 MB、Peak WS 也升到 219 MB，同時段有 Worker 回收與本工單的日誌讀取等活動；取樣 5（19:51:06，距取樣 4 只有 24 秒）：主行程 209.6 / 139.1 MB（Peak 219.0）、renderer 376.8 / 317.1 MB（Peak WS 升到 404.2 MB）、GPU 141.8 / 412.9 MB、holder 93.9 / 63.1 MB。主行程這兩點都比 T1042（114–117 MB）高約 20 MB，但取樣時間太短，無法判斷是暫時的配置還是成長，列進〈改善計畫〉的再觀察項。

- 本次啟動建立 21 個 PTY（`pty:create … → Terminal Server` = `server spawned PTY` = 21），其中 17 個 Worker；存活 7 個 shell，conhost 數 = shell 數，結束的 PTY 都有釋放（T0889 / T0983 照常）。
- **與 T1042 比較**：holder 7 分頁 60.8–61.6 MB Private（約 8.7 MB／分頁），T1042 6–7 分頁 67.6–68.2 MB（約 10 MB／分頁），同量級略低；GPU、utility 在同一範圍或更低；renderer 的 Private 在 263–317 MB 間擺動，與 T1042（239–316 MB）同範圍；主行程前 3 點（110–116 MB）與 T1042 相同，最後 2 點升到 138–139 MB。**holder / renderer / GPU 沒有持續成長的跡象，主行程最後的上升無法判讀**；本次執行只有 3.5 小時，且仍只有幾個取樣點，算不出斜率（T0892 建議 3 / T1042 再觀察項仍未做）。

#### 5. `bat-scripts.log`（截止後 35,587 筆）

| 類別 | 次數 | 時間（UTC） | 判定 |
|---|---|---|---|
| 派工 | `terminal-created` 145；`wait-started` 145：`started` 144、`timeout` 1 | | 見下一列 |
| `bat-terminal` exit 8 `launch-unconfirmed`（`LAUNCH_UNCONFIRMED`） | 1 | 12-08 02:55:45 | **小問題（新觀察）**：同一次 CT 驗收派 claude Worker 到系統暫存目錄下從沒開過的測試 repo（`BUG-129` WARN 同一筆），30 s 內沒有 `SessionStart`。debug 日誌：分頁一直 `idle`，使用者 02:56:21 在該分頁按了方向鍵（`draft set … cause=csi:B`）與 Enter，02:56:23 才 `session-start`／`user-prompt-submit` —— 也就是 claude 停在自己的「信任這個資料夾？」提示，使用者手動確認後才啟動。codex（T1038）與 agy（T1037）派工已自動信任 spawn cwd，claude 派工沒有對應處理。只影響派到新資料夾的第一次。見〈改善計畫〉4。 |
| `bat-hook report-hook` `failed` `CONNECT_FAILED`（`post-tool-batch` 5、`stop` 1） | 6 | 12-06 15:57:29–58（5）、12-08 05:32:24（1） | **預期（設計如此）**：都在升級時主行程停止的空檔（hook 不重試，T1044 範圍外）。比 T1042（約 52 筆）少很多。 |
| `bat-notify` / `bat-terminal --close-worker` / `--answer` 的連線失敗 | 0 | | 本期升級空檔內沒有任何 Worker 送通知或塔台回收，**T1044 的重試沒有被實際觸發**；`scripts/_bat-connect-retry.mjs` 不寫日誌，即使觸發也看不到。見〈改善計畫〉5。 |
| `bat-terminal` exit 3 `NOT_FOUND`（`--close-worker`） | 4 | 12-03 09:20 → 12-09 11:04 | 預期：對已回收的 Worker 重送 |
| `bat-terminal` exit 1 `set-role-without-terminal-id` | 3 | 12-09 07:57:44（2）、08:06:56 | 預期：呼叫端用法錯誤（沒帶 `--terminal-id` 也沒有 `BAT_TERMINAL_ID`） |
| `bat-terminal` exit 1 `close-worker-without-notify-id` | 1 | 12-03 09:35:26 | 預期：呼叫端漏帶參數 |
| `bat-notify` exit 1 `ask-invalid-input`（stdin 不是 JSON） | 2 | 12-07 11:00:17、12-09 08:05:52 | 預期：Worker 用法錯誤，之後問答都 `answered` |
| `bat-terminal` exit 11 `new-conversation-DISABLED` | 1 | 12-06 16:00:48 | 預期：設定關閉 |
| `bat-mcp exit` `stdin closed` | 4 | 12-09 03:06:08 | 預期：Windows 關機時 claude 結束 |
| `bat-mcp tool-call` `NOT_OWNER`（`bat_get_state`） | 3 | 12-03 09:18:27–28 | 預期（見 2.） |
| `RECOVERY_PENDING` / `WORKTREE_FAILED` / `held-full` / `ALREADY_SCHEDULED` / `NOT_ELIGIBLE` / helper 逾時 | 0 | | — |
| 其他 | `worktree-status` 12 全部 OK；`--answer` 25、`--set-role` 44、`new-conversation` 3 成功 | | 正常 |

- `bat-scripts.log` 沒有權杖（`batcap.` 0 筆）。
- 日誌量：debug 日誌最大宗仍是 `[RemoteServer] Helper authenticated / disconnected`（36,482 行，**49%**；T1042 44%、T0892 42%），其次 `[render]` 22,085 行（30%，其中 `Thumbnail render #N` 17,947 行，T1042 期間的檔也有同樣比例，不是新出現）。兩者合計約八成，清查時要先濾掉。

#### 6. T1042 後續是否生效

| T1042 改善項 | 本期狀況 | 結論 |
|---|---|---|
| 1 關機後 agent 分頁無法一鍵恢復（T1046） | 9 次關機全部寫出結束紀錄、下次啟動全部列出；但 4 次 session id 遺失（見 2.） | **部分生效**，剩下的缺口建議開 BUG |
| 2 升級空檔 helper 連線失敗（T1044 / BUG-260） | 本期空檔內沒有 notify / close-worker / answer 呼叫；hook 失敗 6 筆（設計如此不重試） | **無法驗證**（沒有觸發，且重試不寫日誌） |
| 3 debug 日誌保留不到一週（T1045 / BUG-261 / 262） | 12-01 起的 31 個一般檔全部保留（9 天以上）；第二實例檔已改名 `.second-instance.log` / `.installer-quit.log` | **生效** |
| 4 `[wsl-keepalive]` 關機記 ERROR | 改版後 7 次都是 LOG `ended by session end (0x40010004)` | **生效**（但同一時刻的 Terminal Server recovery 仍記 ERROR，見〈改善計畫〉3） |
| 5 重建 Worker 的決策日誌 | 有 `created=false (unchanged …)` 2 次 | **生效** |

#### 7. GitHub Actions（2026-12-03 之後失敗的 run，共 1 個）

| run | workflow | 原因 | 判定 |
|---|---|---|---|
| 48186184181（12-08 23:23Z，`version=0.8.2-pre.9`） | Linux acceptance (manual) | ubuntu-22.04 / 24.04 都是 `e2e/linux/t0806-pty-fd-inheritance.spec.ts:112` `timed out waiting for shell of e2e-t0806-b`（其他 4 個 spec PASS；L2 的 `GPU process isn't usable` 是 spec 刻意測的情境） | **既有、已修**：BUG-268（T1076 記錄、T1080 修正）；下一次 run 48196157351（12-09 00:27Z）成功。不是偶發測試 |

- 其他 workflow（含發版 Test gate `tests.yml`、Pages、desktop build）本期沒有失敗紀錄。

### 改善計畫
（依影響排序，每項一個建議）

1. **關機時 Terminal Server 先死 → 結束紀錄沒有 session id（建議開 BUG，中）**：本期 9 次關機有 4 次中，共 12 個 agent 分頁只能用 `--resume` 選單恢復。建議 `SessionEndRecorder` 的 `collect()`（`electron/main.ts:2775`）對 `sessionId` 為 null 的執行中分頁，補上 `claudeSessionPersistence.interruptedEntries()`（= `InterruptedAgentsStore` 在 recovery 前記下的 id）；installer-quit 的 `collect` 同一段程式也有同樣的潛在問題，可一併改。測試：模擬 recovery（`clearAll`）後再 `record()`，斷言紀錄帶 session id。
2. **（併入 1）關機時的 recovery 不必要**：同一事件也可從源頭處理 —— 收到 `query-session-end` / `session-end` 後（或 `wsl-keepalive` 已判定 `0x40010004` 時）停用 Terminal Server 死亡偵測，避免在關機中走 recovery。但 CLAUDE.md 規定結束紀錄只在 `session-end` 寫，且 4 次中 holder 比主行程的 `session-end` 早死，所以 1 的「補 id」才是可靠的修法；2 只是減少雜訊，交塔台取捨。
3. **關機時的 recovery 記成 ERROR（小修，低）**：`Terminal Server died — attempting recovery` 在關機時出現會讓清查誤判為當機（本期 4 次）。建議在 recovery 發生後 1 秒內收到 `session-end` 時補一行 `recovery was caused by session end`，或比照 `wsl-keepalive` 依結束原因降級。可併入 1。
4. **claude Worker 派到新資料夾時停在信任提示（建議開 BUG 或併入既有派工信任議題，低）**：本期 1 次，`--wait-started` 回 `LAUNCH_UNCONFIRMED`，要使用者手動按 Enter。codex（T1038）、agy（T1037）派工已自動信任 spawn cwd；建議查 claude CLI 是否有只對該次 cwd 生效的信任方式（例如啟動參數或設定），沒有的話至少讓塔台在 `LAUNCH_UNCONFIRMED` 時知道原因（read-output 已能看到提示）。主要影響 CT 驗收這類派到暫存 repo 的情境。
5. **helper 連線重試沒有日誌（小修，低）**：`scripts/_bat-connect-retry.mjs` 重試時不寫 `bat-scripts.log`，下次清查仍無法確認 T1044 有沒有救回通知。建議重試時記一筆（次數、總等待毫秒、最後結果），不改輸出與 exit code。
- 再觀察（不開單）：`[workspace-store] … has no valid workspace, skipping`（12-10 一次 6 行，來源未定，再出現時查前一次執行有沒有移除工作區）；記憶體趨勢仍缺定時取樣（同 T1042；本期主行程最後兩點 Private 138–139 MB，比 T1042 高約 20 MB，下次清查先比這個值；若要回答「會不會隨時間成長」，可開小型觀察單每小時唯讀取樣主行程 / renderer / holder 的 Private）。
- 給 CT 的提醒（非 BAT 問題）：`--set-role` 漏帶 `--terminal-id`（3 次）、`bat-notify --ask` 的 stdin 不是 JSON（2 次）仍會出現，Worker / 塔台用法錯誤，之後都有重送成功。

### 遭遇問題
- 記憶體取樣：本次 BAT 啟動只有約 3.5 小時（12-10 08:13Z 因前一晚關機重開），無法和 T1042 的 24 小時取樣直接比較；BAT 日誌沒有記憶體紀錄。
- T1044 的重試本期沒有觸發，且不寫日誌，只能判定「無法驗證」。
- 嘗試用 heredoc 寫含家目錄路徑正則的 Python 腳本時反斜線被吃掉、腳本報錯，改用 Write 寫檔（R-G005 第 1 點），沒有影響結果。
- 本單是唯讀研究，沒有建置 / 測試關卡；沒有產品 commit。

### 回報時間
2026-12-10T19:51:28+08:00

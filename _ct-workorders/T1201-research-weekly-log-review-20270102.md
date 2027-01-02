---
schema_version: 1
schema_kind: workorder
id: T1201
title: "研究：每週日誌清查（PLAN-067 第 6 次）：2026-12-24 20:14Z 之後的 BAT 日誌、記憶體、CI 失敗紀錄（唯讀）；T1180 降噪後日誌量、BUG-282 驗收、pre.4～pre.7 新功能紀錄"
type: research
status: DONE
repo: better-agent-terminal
project: maintenance
priority: P2
sizing: S
created_at: "2027-01-02T14:47:18+08:00"
started_at: "2027-01-02T14:48:34+08:00"
updated_at: "2027-01-02T15:02:44+08:00"
completed_at: "2027-01-02T15:02:44+08:00"
session_ids:
  - "30cee346-8dee-4cee-be9b-8ca33170597a"
depends_on: []
related:
  - "PLAN-067（每週日誌清查；D323）；上一次清查 T1179（範本與比對基準，截止 2026-12-24 20:14Z = 2026-12-25 04:14 +08:00），再上一次 T1138"
  - "本期發版：`v0.8.5-pre.4`（2026-12-25 05:03，T1178 史詩／工作流程頁、T1180 日誌降噪＋啟動記版本）、`pre.5`（12-27 18:37，T1181 v7 票證樹、T1182 BUG-288）、`pre.6`（12-27 20:38，T1184～T1187 設定分頁列、reload hold `did-stop-loading`、`withStats`、指揮塔共用快取）、`pre.7`（12-30 23:07，T1190～T1198：指揮塔根目錄 stamp、verify-server-bundle、bat-server `version=`、bat-batch 估計、決策頁讀索引封存、BUG-289 畫面沒回應提示、BUG-290 補送分頁事件）"
  - "BUG-282 FIXED（T1143，`v0.8.4-pre.1` 起；要靠日誌驗收，T1179 無資料）；BUG-273 OPEN（macOS 停頓，T1179 第一次有 Windows renderer 停頓資料）；BUG-289 / BUG-290 FIXED（T1200 另做安裝版自動化驗收，本單只看實際使用中的日誌）"
  - "已知、不算新問題：BUG-214（延後）、BUG-269（FIXED，等 macOS 回報者驗收）、BUG-273（OPEN）；T1179〈改善計畫〉2 的再觀察項（主行程 handle 1,840、renderer 長時間執行）；BUG-278 殘留候選（D908）"
  - "CLAUDE.md「Logging」（含「日誌降噪與啟動版本（T1180）」「停頓診斷日誌（T1100）」「畫面沒有回應（T1196）」）、「Recovery 提示期間的 `pty:create`」、「Worker 分頁回收」（沒處理的分頁事件 T1198）、「指揮塔總覽」（決策頁 T1195、stamp T1186 / T1190）各節；`docs/agent-guide/logging.md`；可選 API 預整理 `node tools/api-prep/run.mjs logs`（本機預篩，不送 API）"
affects_files:
  - _ct-workorders/T1201-research-weekly-log-review-20270102.md
renew_count: 0
worker_question_timeout: 30
interaction:
  mode_hint: yolo
  interactive: false
  intervention_type: context-dependent
memory_overrides:
  - "🔴 唯讀：repo 只能寫本工單檔（`git commit --only _ct-workorders/T1201-research-weekly-log-review-20270102.md`）。不改產品程式、不開 BUG / PLAN 檔、不改任何 `_ct-workorders/_*` 檔與 PLAN-067（BUG / PLAN 與清查紀錄由塔台依本單結論處理）。不切分支、不 push。"
  - "🔴 不干擾使用者正在用的 BAT：不結束、不重啟、不附加 debugger 到任何 BAT / Terminal Server / `bat-pty-holder` / shell 程序；不安裝 / 解除安裝；不改 Settings；不呼叫會改變狀態的 helper（只允許 `bat-terminal.mjs --version` 與 BAT MCP 唯讀 tool）；🔴 不執行 `BetterAgentTerminal.exe --version`，版本讀 `resources/package.json`。程序資訊只用唯讀查詢（PowerShell `Get-Process` / `Get-CimInstance Win32_Process`）。"
  - "🔴 同時進行中的 T1200 會以隔離 runtime（`--runtime=e2e-t1200*`，userData `BetterAgentTerminal-runtime-e2e-t1200*`）起安裝版實例：它的程序、日誌目錄都**不算**使用者的 BAT，取樣與讀日誌時排除（只讀 `%APPDATA%\\BetterAgentTerminal\\Logs\\`，程序排除命令列含 `--runtime=e2e-` 的）；不要碰它的程序。"
  - "🔴 讀日誌：`%APPDATA%\\BetterAgentTerminal\\Logs\\` 下 2026-12-24 20:14Z（= 2026-12-25 04:14 +08:00；日誌內時間是 UTC）之後的紀錄：截止時仍在寫入的那個 `debug-*.log`（只看截止之後）起到目前仍在寫入的檔，以及期間的 `.second-instance.log`、`.installer-quit.log`；`bat-scripts.log` 與輪替檔；`Crashes\\reports\\` 確認 12-25 之後有沒有新 dump。大檔用串流 / 分段讀，不整檔載入。比對基準：T1179 回報區〈調查結論〉。"
  - "🔴 記憶體：只做目前 BAT 各程序的唯讀取樣（兩次，相隔幾分鐘），記錄分頁數與本次執行時間，與 T1179（13–14 分頁 renderer 495–522 MB、主行程 handle 1,838–1,842、執行 18.5 小時）比較。"
  - "🔴 CI（唯讀）：`gh run list -R gowerlin/better-agent-terminal --status failure --created '>=2026-12-25'`（另列 `cancelled`），失敗的 run 用 `gh run view <id> -R gowerlin/better-agent-terminal --log-failed` 看原因；🔴 每個 `gh` 都帶 `-R gowerlin/better-agent-terminal`，不得 rerun / cancel / dispatch 任何 workflow。已知：pre.4 / pre.5 / pre.7 的 macOS job 因 GitHub runner 排不到而取消（D1092 / D1099 / D1136～D1141），確認是同一類即可。"
  - "🔴 隱私（公開 repo，D176）：回報區不得貼權杖（`batcap.`、server token）、API key 或任何片段、env 值、PTY 輸出內容、claude / codex / agy 對話內容、完整 session id（只寫前 8 碼）、使用者家目錄（寫 `<使用者資料夾>`）、客戶 / 專案真名（工作區名稱一律寫「工作區A / B …」，依 `.private/` 的檢查樣式自查）、網址中的客戶網域。引用日誌只摘訊息類別與必要欄位（時間、模組 tag、錯誤碼、數量），每類最多 3 行樣本並去識別。"
  - "🔴 yolo：不得問使用者；判讀問題依 ct-exec § Questions For Tower 問塔台。不開會耗 token 的 claude / codex / agy turn，不送 API 請求（`tools/api-prep` 只用本機預篩）。"
---

# T1201 — 研究：每週日誌清查（PLAN-067 第 6 次）

## 研究目標

PLAN-067 每週清查一次 BAT 日誌，找出平常沒人看到的問題並提出改善計畫。上一次是 T1179（截止 2026-12-24 20:14Z）。本期發了 `v0.8.5-pre.4`～`pre.7`（內容見 frontmatter `related`）。

要回答：

1. 日誌中有沒有 **錯誤 / 例外 / 非預期警告**：依類別彙總次數、第一次與最後一次時間、模組 tag、版本。哪些是 T1179 之前就有的，哪些是新出現的。
2. **T1180 降噪效果**（`pre.4` 起）：依版本分段算日誌量（MB / 天、行 / 天）與模組 tag 前 10 名（行數與位元組），和 T1179 的 6.9 MB / 天、helper 連線 43%、縮圖 render 33%、`[ct-read-cache]` 5.8% 比較；確認 (a) 只呼叫 `report-hook` 的 helper 連線不再記兩行、(b) 縮圖 render 每 1,000 次一行、(c) `[ct-read-cache]` 只在 `read > 0` 記。T1179 預估約少 7～8 成，寫出實際比例。
3. **啟動記版本**（T1180）：每次全新啟動的 `[startup]` 行有沒有 `version=`；列出每次啟動的版本與啟動 / 結束方式（正常、升級、第二實例、關機、當機），以及每次升級是否都接回 holder。
4. **BUG-282 驗收**：期間有沒有從「被中斷的 agent 分頁」一鍵恢復的 claude 分頁（`resumed dispatch … mode=session`）；有的話，這些分頁在之後的關機 / 升級結束紀錄與下次啟動 `[interrupted-agents]` 時，session 是不是還是 `unknown`。沒有就寫「無資料」。
5. **本期新功能相關紀錄**是否正常：
   - **reload hold**（BUG-288，T1182 / T1185）：`pty:create held (reload: …)`、`released (…)`、`reload stopped before finish`；有沒有 hold 沒放行、或派工回 `RECOVERY_PENDING`。
   - **畫面沒有回應**（BUG-289，T1196，`pre.7` 起）：`[renderer-unresponsive] start` / `prompt` / `end` 的次數、持續時間、使用者選擇；同時段的 GPU `child-process-gone`。
   - **補送分頁事件**（BUG-290，T1198，`pre.7` 起）：`electron/pending-tab-events.ts` 的紀錄，有沒有補送、有沒有留到下一次。
   - **指揮塔讀檔**（T1186 / T1187 / T1190 / T1195）：`[ct-read-cache]` 內容、`fs:readFile` 超過上限、決策頁讀索引封存檔失敗。
   - **`[notify-hold]`**：原因分布；有沒有通知被長時間保留（> 5 分鐘）。
   - **PLAN-067〈下次清查加查〉**：`[notify-hold] reminder clicked … front=` 每筆的值與次數；沒有就寫「無資料」。
   - **停頓診斷**（T1100）：`[main-stall]`、`[renderer-longtask]`、`[git] slow`、`late pong` 的次數與最長值，附當時版本（BUG-273 用）。
   - **其他**：recovery、孤兒清理、hello 協商失敗、塔台宣告還原、Worker 回收失敗；T1091 重試、T1097 信任提示、T1107 / T1112 帶回視窗；API 額度 Worker（`--credit api`、`bat-p-worker`、帳本寫入）。🔴 確認日誌裡沒有任何 key 片段（`sk-ant-` grep 應為 0），有就立刻問塔台，不要貼出內容。
6. **記憶體**：照 `memory_overrides` 第 5 點取樣並比較（T1179〈改善計畫〉2 的 handle 與 renderer 再觀察項）。
7. **`bat-scripts.log`**（含輪替檔）：helper 派工 / notify / close-worker / answer / new-conversation / credit 的失敗，依 helper 與錯誤碼分組；`--close-worker` / `--answer` 漏帶 `--notify-id` 的次數（CT 6.14.0 已修文件，應減少）。
8. **CI**：2026-12-25 之後 GitHub Actions 的失敗與取消 run：哪個 workflow、原因類別、是否已由後續 run 修好、是否像偶發測試。

## 已知資訊

- 已知問題不要當成新問題（見 `related`），但幅度或頻率明顯變大要寫出來。
- 下列 T0892～T1179 判定為預期，不必再判：
  - `[program-status] … probe seen, no reply (win32 ConPTY drops OSC replies)`
  - `[BUG-129] dispatch cwd outside the landing workspace` WARN（在暫存目錄派工時）
  - 共用 conout Worker 的日誌在 Windows 看不到
  - `[close-worker] NOT_FOUND`（重送）
  - 關機時 `Terminal Server died — attempting recovery`，只要後面跟著 T1089 的說明行
  - markdown 預覽未註冊語言的 `[ERROR] Could not find the language`
- 本 session（2027-01-02 14:4x 起）塔台派了 T1199（研究）與 T1200（安裝版驗收，隔離 runtime）：這兩張的派工、回收紀錄屬正常，T1200 的隔離實例不在使用者的日誌目錄。

## 研究指引

- 可先跑 `node tools/api-prep/run.mjs logs` 做本機預篩，再以串流讀取判讀。
- 用關鍵字 `error|exception|fail|warn|uncaught|unhandled|crash|ENOENT|EPIPE|ECONNRESET|timeout|recovery|restart|exit code|unresponsive` 抓出相關行，依模組 tag 分組計數，再逐類判讀。
- 每一類給判定，三選一：**預期**（附依據）、**既有問題**（T1179 之前就有，或已有 BUG 單）、**新問題**（需塔台決定是否開 BUG）。
- 回報區照 T1179 的結構寫：〈調查結論〉每個問題一節，〈改善計畫〉依影響排序、每項一個建議。BUG-282 給 PASS / FAIL / 無資料，附依據；T1180 三項降噪各給生效 / 未生效。

---

## 回報區

> 以下由 sub-session 填寫，請勿在指揮塔 session 中編輯

### 完成狀態
DONE —— 八個研究問題都有答案。**T1180 三項降噪全部生效**：日誌從 T1179 的 6.9 MB / 天降到約 **1.1 MB / 天（−84%）**；以工作量換算（每次 hook 的日誌位元組）**−70～77%**，與 T1179 預估「約少 7～8 成」相符。**每次全新啟動的 `[startup]` 都有 `version=`**（14 / 14）。期間 3 次升級（`pre.3` → `pre.4` → `pre.6` → `pre.7`，跳過 `pre.5`）**全部自動接回 holder**。**BUG-282：無資料**（有 2 次一鍵恢復、T1143 的暫定 session 都正確記錄與清除，但恢復後沒有遇到關機 / 升級，失敗條件沒被觸發）。本期的 ERROR / WARN 幾乎都是**已知 BUG 的原始事件**：12-27 的 `RECOVERY_PENDING` ×3 = BUG-288（`pre.4`，已結案）、12-30 GPU 崩潰 ×3 = BUG-289（`pre.6`，`pre.7` 已修）。另有 1 次**系統未正常關機就重開**（另一程式把虛擬記憶體用光，Kernel-Power 41），BAT 下次啟動以開機時間正確列出 6 個 agent 分頁。**新問題 1 個（低）**：2 次疑似 claude 資料夾信任提示，T1097 的偵測沒有記錄（〈調查結論〉5、〈改善計畫〉1）。`sk-ant-` 0 筆、`batcap.` 0 筆。CI 本期 8 個 run 最終全部成功，被取消的 6 次嘗試都是 macOS job 沒分到 runner（已知同類）。`--close-worker` / `--answer` 漏帶 `--notify-id` **0 次**（T1179 5 + 1 次）。
- **session_id**：30cee346-…（只寫前 8 碼）

**落點檢查**：PASS。C-0 `repo` = `better-agent-terminal`，`basename(REPO_ROOT)` = `better-agent-terminal`；C-1 PASS；C-3 不適用（`affects_files` 只有本工單）；C-2 工單沒有 `branch` 欄位（目前 `main`）。`CT_HOME` 未設（非 worktree）。`BAT_WORKSPACE_ID` 已設定（只記錄存在）。`CT_MODE=yolo`、`CT_RUN_MODE` 未設。

### 互動紀錄
- 無提問（判讀都能由日誌、原始碼、docs、已存的工單與 BUG 單決定）。
- 唯讀遵守：日誌以 Python 逐行串流讀取，只輸出去識別後的類別與計數；程序只用 `Get-Process` / `Get-CimInstance Win32_Process`（2 次取樣）；版本讀 `resources/package.json`（`0.8.5-pre.7`），沒有執行 exe；Windows 事件紀錄以 `Get-WinEvent` 唯讀查詢（只看事件 ID 與時間）；crash dump 與 claude 執行檔只以唯讀方式抽 ASCII 字串（程序類型、版本、提示文字是否存在）；BAT MCP `bat_list_terminals`；`gh run list` / `gh run view` / `gh api …/attempts`（都帶 `-R gowerlin/better-agent-terminal` 或完整 repo 路徑，都是 GET）。沒有結束 / 重啟 / 附加任何程序，沒改 Settings，沒呼叫任何 helper，沒 rerun / cancel / dispatch workflow，沒用 `tools/api-prep`。T1200 的隔離實例：取樣時 `--runtime=e2e-` 的程序 0 個，使用者日誌目錄沒有它的檔。
- 暫存腳本放在 session scratchpad（不在 repo）。

### 調查結論

**範圍**：截止時間 2026-12-24 20:14Z 起到 2027-01-02 06:52Z（本次清查時），`debug-*.log` 共 18 個有內容的檔（一般 15 個，含截止前開始的 `debug-20261224-094303.log` 截止後部分；`.installer-quit.log` ×3；`.second-instance.log` **0**），合計約 4.8 萬行 / 6.5 MB；`bat-scripts.log` 與輪替檔 `bat-scripts-20261226-155842.log`、`bat-scripts-20261230-195030.log` 截止後 85,465 筆 JSON（全部可解析）。日誌時間為 UTC。
- **覆蓋**：截止以來的 debug 檔全部還在，檔與檔之間的空檔都是 BAT 沒開（12-30 11:27Z → 11:32Z 是系統重開，見 1.）。
- `Crashes\reports\`：12-27 10:37:19Z / 10:37:21Z 各多 1 個 dump（2 個），其餘仍是 11-04 以前。兩個 dump 的 crashpad 註記都是 `ptype=renderer`、`_version=0.8.5-pre.4`、`ver=45.2.1`，**執行檔是 `electron.exe`**（repo 的開發 Electron），不是安裝版 `BetterAgentTerminal.exe`；同時段安裝版日誌沒有任何 `gone` / `[CRASH]`。時間對得上 T1183 用本機 `node_modules/electron/dist/electron.exe` 故意讓 renderer 當掉的實測（S5 / S6，`T1183` 回報區）。**預期**。
- **金鑰與權杖**：所有範圍內 debug 日誌（含非時間戳開頭的延續行）與三個 `bat-scripts` 檔 `sk-ant-` **0** 筆、`batcap.` 權杖 **0** 筆。

#### 1. 錯誤 / 例外 / 警告（`[ERROR]` / `[WARN]` 全部，加關鍵字掃描）

| 類別（模組 tag） | 次數 | 時間（UTC） | 判定 |
|---|---|---|---|
| `[WARN] [BUG-146] terminal:create-with-command … not created: the Recovery prompt is still unanswered after 2000 ms`（helper exit 1 `terminal-create-refused` / `RECOVERY_PENDING`） | 3 | 12-27 08:39:53、09:23:31、09:25:05（`pre.4`） | **既有問題，已結案**：BUG-288 的原始事件。同檔 08:14:51 / 09:04:48 各一行 `pty:create held (reload: probing the Terminal Server for live PTYs)` 之後一直沒有 `released`，其間手開的分頁 `pty:create` / `pty:restart … held` 共 11 次；第一次直到 08:45 Windows 關機才結束，第二次使用者在 09:33 結束 BAT 脫困。T1182 / T1185 修正隨 `pre.6` 發佈、T1189 自動化驗收 PASS。`pre.6` / `pre.7` 期間**沒有任何 reload**（`reload:` 行 0），現場仍無資料（見 4.）。 |
| `[ERROR] [CRASH] child-process-gone type=GPU reason=crashed exitCode=34` ×3（後接 `[gpu] crash #n`、`terminal redraw …`，第 3 次改軟體繪圖） | 3 | 12-30 11:47:03、11:47:04、11:47:21（`pre.6`） | **既有問題，已修**：BUG-289 的原始事件（Windows 事件紀錄：同時段 `Resource-Exhaustion-Detector` 2004，另一專案的工具占用約 100 GB 虛擬記憶體）。之後 11:48:28 `close requested` 沒執行、11:48:51 `close-worker … cancelled (still printing 60 s after the delay; tab kept)`、11:50:20 使用者結束、`flushed 1 renderer(s) (1 timed out / gone)`。`pre.7` 起 GPU 崩潰 0 次、`[renderer-unresponsive] start` 0 次。 |
| `[ERROR] [PtyManager] Terminal Server died — attempting recovery... (reason=ipc-exit)` | 1 | 12-27 08:45:24（`pre.4`） | **預期（關機）**：18 ms 後 `[session-end] reasons=shutdown ptys=1 … from-interrupted=1 result=written` 與 T1089 說明行。 |
| `[WARN] [BUG-132] dispatch cwd outside the landing workspace` | 9 | 12-25 03:17～03:54（`pre.4`） | **預期**：派到 `%LOCALAPPDATA%` 下的 CT 驗收暫存 repo（T0892 起判定預期；工單寫 `[BUG-129]`，實際 tag 是 `[BUG-132]`，同一行）。 |

- **系統未正常關機就重開（非 BAT 問題）**：`debug-20261230-143503.log` 在 12-30 11:27:42Z 一般輸出中間中止，沒有 `[quit]` / `[session-end]`。Windows 事件紀錄：19:27:28 / 19:29:09（本地）`Resource-Exhaustion-Detector` 2004（同一個外部程式占用約 96～100 GB），19:31:50 `Kernel-Power` 41（未先正常關機就重開）。BAT 下次啟動（11:32:15Z）`orphan PID … detected`、`Cleaned 6 orphan PTY process(es)`、`[shutdown-interruption] detected: evidence=boot-time ended-ptys=6 agent-tabs=6`，notice 顯示，6 個 agent 分頁列入被中斷清單：**T1046 的開機時間判斷在硬重開時也正確**。
- 沒有：`uncaught` / `unhandled` / `render-process-gone` / `EPIPE` / `ECONNRESET` / `ENOENT` / `EPERM` / safeStorage 錯誤 / `claude_code_version_too_old` / `Could not find the language` / `[open-in-editor]` 失敗。
- 仍在、判定預期：`[ct-overview] _tower-state.md summary ignored: YAML parse error` 2 段（12-27 13:44:01～13:44:18，6 行 `unknown escape sequence`；12-29 09:22:33～09:23:43，2 行 `bad indentation of a sequence entry`），都在 17 s / 70 s 內 `summary error cleared`（CT 寫入中途被讀到，同 T1138 / T1179）；`[notify-hold] atomic closed … cause=timeout` 2 次（T1179 4 次）；`[program-status] … no reply (win32 …)`。
- `[wsl-keepalive] restarting holder … (attempt 1/5)` 1 次：12-27 08:45 Windows 關機當下，預期。
- `[helper-query] … NOT_OWNER` 3（12-30 11:33～11:51，系統重開後塔台查上一輪的 Worker 分頁 / 重建成 restricted 的分頁）、`INVALID_ARGS (until)` 1（呼叫端參數錯）：預期。

#### 2. T1180 降噪效果 —— **三項都生效**

| 版本 | 執行時數 | 行數 | MB | MB / 天 | 行 / 天 | hook 次數（`bat-scripts`） | 位元組 / hook |
|---|---|---|---|---|---|---|---|
| T1179 基準（`pre.3` 前一次長執行，18.4 h） | 18.4 | 44,597 | 5.29 | **6.9** | 58,000 | 9,652 | 548 |
| `pre.3`（截止後 6.5 h，降噪前） | 6.5 | 4,324 | 0.51 | 1.89 | 16,018 | 891 | 574 |
| `pre.4`（降噪後） | 54.9 | 19,375 | 2.60 | **1.14** | 8,464 | 20,673 | **126** |
| `pre.6` | 70.4 | 23,994 | 3.26 | **1.11** | 8,179 | 19,847 | **164** |
| `pre.7`（本期只用 1.0 h，多是啟動行） | 1.0 | 786 | 0.10 | 2.44 | — | 317 | — |

- 實際比例：每天日誌量 **−84%**（6.9 → 1.1 MB）；但本期每天 hook 約 6,800～9,000 次（T1179 約 12,600），工作量較少，**以每次 hook 的位元組換算是 −70～77%**，與 T1179 預估「約少 7～8 成」相符。
- (a) **生效**：`pre.4` / `pre.6` 共 40,520 次 hook，`[RemoteServer] Helper authenticated` 只有 1,565 行（與 `disconnected` 成對），T1179 是每次 hook 都記兩行（47,641 行 / 42.7%）→ 現在 7.3%。
- (b) **生效**：`pre.4` 起 `Thumbnail render #N` 2,974 行**全部**是 `#1` 或 1,000 的倍數（不符 0；降噪前的 `pre.3` 1,252 行中 1,190 行不符）；占比 27% → 6.9%。
- (c) **生效**：`pre.4` 起 `[ct-read-cache] … , 0 read` **0** 行（`pre.3` 截止後 404 行中 232 行是 0 read）；現在每行都是 `N unchanged, ≥1 read`。

降噪後前 10 名（`pre.4`＋`pre.6`，43,369 行 / 5.86 MB）：

| 模組 tag | 行數 | 行數占比 | 位元組 | 位元組占比 |
|---|---|---|---|---|
| `RENDERER/[render]`（`MutationObserver` 5,365、`Thumbnail render` 2,974、`ResizeObserver` 1,354、`TerminalPanel render` 564、`… debounce → doResize` 547） | 10,804 | 24.9% | 1,266,724 | 21.6% |
| `[RemoteServer]`（helper 連線，成對） | 3,150 | 7.3% | 394,668 | 6.7% |
| `[attention]` | 2,959 | 6.8% | 357,715 | 6.1% |
| `[turn]` | 2,549 | 5.9% | 291,899 | 5.0% |
| `RENDERER/[ct-read-cache]` | 2,331 | 5.4% | 222,865 | 3.8% |
| `[remote]` | 2,180 | 5.0% | 426,848 | 7.3% |
| `[notify-hold]` | 2,051 | 4.7% | 291,011 | 5.0% |
| `RENDERER/[resize]` | 1,547 | 3.6% | 195,557 | 3.3% |
| `RENDERER/[terminal-submit]` | 1,413 | 3.3% | 268,403 | 4.6% |
| `RENDERER/[worker-alert]` | 1,096 | 2.5% | 201,933 | 3.4% |

- 現在最大的單一來源是 `[render] MutationObserver`（12.4%）：每個新分頁記 `#1～#20` 再加 `#100` / `#200` / `#500` 等里程碑，派工越多越多。量已經小，只列〈改善計畫〉4 供參考。

#### 3. 啟動記版本（T1180）—— **生效**

`pre.4` 起 14 次啟動（含 3 個 `.installer-quit.log`）的 `[startup] Debug logging started` 行**全部**有 `version=`。

| debug 檔 | 啟動（UTC） | 版本 | 啟動方式 | 結束方式 |
|---|---|---|---|---|
| `20261224-094303` | 12-24 01:43 | `0.8.5-pre.3` | （T1179 已列） | 安裝程式（12-25 02:42，holder 保留 12） |
| `20261225-104307` | 12-25 02:43 | `pre.4` | 接回 12 | 使用者結束（12-26 04:42） |
| `20261226-155842` | 12-26 07:58 | `pre.4` | 全新啟動 | **Windows 關機**（12-27 08:45，recovery 先發生＋T1089 說明行） |
| `20261227-164807` | 12-27 08:48 | `pre.4` | 關機紀錄＋孤兒清理（1 PTY / 1 agent） | 使用者結束（09:33，BUG-288 hold 卡住後） |
| `20261227-173303` | 09:33 | `pre.4` | 全新啟動 | 安裝程式（12:58，holder 保留 4） |
| `20261227-205904` | 12:59 | `pre.6` | 接回 4 | 使用者結束（15:21） |
| `20261227-232903` | 15:29 | `pre.6` | 全新啟動 | 使用者結束（12-29 20:11，52.7 小時） |
| `20261230-143503` | 12-30 06:35 | `pre.6` | 全新啟動 | **系統未正常關機就重開**（11:27，見 1.） |
| `20261230-193215` | 11:32 | `pre.6` | 孤兒清理（6 PTY / 6 agent，`evidence=boot-time`） | 使用者結束（11:50，BUG-289 GPU 崩潰後） |
| `20261230-195029` | 11:50 | `pre.6` | 全新啟動 | 使用者結束（14:50） |
| `20261230-230211` | 15:02 | `pre.6` | 全新啟動 | 使用者結束（22:10） |
| `20261231-155646` | 12-31 07:56 | `pre.6` | 全新啟動 | 安裝程式（07:57，holder 保留 1） |
| `20261231-155741` | 07:57 | `pre.7` | 接回 1 | 使用者結束（08:26） |
| `20261231-183821` | 10:38 | `pre.7` | 全新啟動 | 使用者結束（10:55） |
| `20270102-143945` | 01-02 06:39 | `pre.7` | 全新啟動 | 執行中 |

- 合計：安裝程式 **3 次**（全部升級、**全部接回 holder**：`[upgrade-interruption] reattached … reattached-ptys=12 / 4 / 1`、`ended-ptys=0 agent-tabs=0`，installer-quit → 新版第一行 24～26 秒；hello 3 次都是 `protocol 1`，失敗 / 不相容 / 換新 0）、Windows 關機 1 次、系統未正常關機 1 次、使用者結束 9 次（全部 `stopTerminalServer=true`）、BAT 當機 0 次。`pre.5` 沒有安裝（`pre.4` 直接升 `pre.6`）。
- 3 個 `.installer-quit.log` 都是 4 行 `second instance: handed off to the running BAT, skipping startup`。`.second-instance.log` 0 個：本期**沒有人執行 `BetterAgentTerminal.exe --version`**（T1179〈改善計畫〉3 的後半已改善）。

#### 4. BUG-282 驗收 —— **無資料**（修正路徑有部分佐證）

- 一鍵恢復 2 次，都在 12-30 11:32（系統重開後的被中斷清單，6 筆全部帶 session、`session=unknown` **0**）：
  - 分頁 `2d56a91e`：`resume … → ok mode=session`，`[claude-session] provisional: … session=0b441e22 (resumed, tab)`，2.3 秒後 SessionStart 回報**同一個 session** → `provisional dropped … (session-start)`。
  - 分頁 `67f2b02f`：`resumed dispatch … session=ed462a38 mode=session`，`provisional … (resumed, dispatch)`；19 秒內沒有 SessionStart，分頁被關（`helper-cap revoked`、沒有 `close-worker` 行，應是使用者 ✕）→ `provisional dropped … (pty-ended)`。
- 兩個分頁恢復後都**沒有遇到關機或升級**（之後是 11:50 使用者結束、`stopTerminalServer=true`，不寫結束紀錄、下次不列被中斷清單），BUG-282 的失敗條件（恢復後、SessionStart 前就關機 / 升級）沒有發生。
- 結論：**無資料**。附帶確認 T1143 的暫定 session 會記錄、SessionStart / 分頁結束時都會正確清掉；其餘被中斷清單 7 筆（12-27 1 筆、12-30 6 筆）都帶 session，`session=unknown` 0。

#### 5. 本期新功能相關紀錄

| 項目 | 觀察 | 判定 |
|---|---|---|
| **reload hold**（BUG-288，T1182 / T1185） | `held (reload: …)` 2 次都在 `pre.4`（修正前，見 1.）；`pre.6` / `pre.7` 的 `reload` / `released (…)` / `reload stopped before finish` **0**；`held (PTY holder reattach)` → `released (Terminal Server PTY list): 0 held create(s)` 3 次（升級） | 修正後**無資料**（沒人 reload）；修正前的事件與 BUG-288 一致 |
| **畫面沒有回應**（BUG-289，T1196，`pre.7`） | `[renderer-unresponsive] start` / `prompt` / `end` / `reloaded` **0**；只有 `quit dialog: unresponsive=0/1` 2 行（12-31 08:26、10:55，使用者結束時的檢查）；`pre.7` GPU `child-process-gone` 0 | **無資料**（`pre.7` 只用約 1 小時，沒有卡住）；結束時的檢查正常 |
| **補送分頁事件**（BUG-290，T1198，`pre.7`） | `[pending-tab-events] confirmed created … by=saved` 4（= 同期派工 `terminal-created` 4）、`confirmed close … by=pty-ended` 1；`resend` **0**，沒有留到下一次 | 正常（沒有需要補送的情況） |
| **指揮塔讀檔**（T1186 / T1187 / T1190 / T1195） | `[ct-read-cache]` 2,347 行全部 `N unchanged, ≥1 read`；`fs:readFile` 超過上限 / `TOO_LARGE` **0**；決策頁讀封存失敗的日誌 0（該功能失敗只在畫面提示，主行程 / renderer 沒有對應日誌行） | 正常 |
| **`[notify-hold]` 原因分布** | `held`：Worker 通知 12 則（`draft` 7、`reading` 3、`question` 1、`queued` 1）；待辦回答 44（`question` 28、`menu-pending` 13、`queued` 2、`draft` 1）。Worker 通知直接原子送出 `passed … (atomic)` 336 次 | 正常 |
| 長時間保留（> 5 分鐘） | **1**：12-25 22:18:31Z 起塔台停在 AskUserQuestion 選單（06:18 本地，使用者不在），2 則 Worker 通知 `reason=question` / `queued` 保留；12-26 00:15 使用者回答（滑鼠點選單）後 `release … heldFor=7062s`，1 秒內依序送出。其餘最長 108 s | **預期**：D228 不設逾時，塔台等使用者時保留通知就是設計 |
| `[notify-hold] reminder clicked … front=`（PLAN-067 加查） | `reminder` 1 次（12-30 11:00:15，`reason=draft`，`waited=90s`），`reminder shown` 1、`reminder clicked` **0**、`front=` **0** | **無資料**（有提醒但沒人點） |
| `draft stale?` / `single-key not answer` | 2 / 3（`not-a-key` 2、`consumed-by=helper` 1） | 次數小，同 T1179，交 D908 一起看 |
| `false-draft` / `multiline-unsupported` / `dropped` / `held-full` | 全部 0 | 正常 |
| **停頓診斷**（T1100） | `[renderer-longtask] ~4050ms` 1 次（12-30 12:32:44Z，`pre.6`；前後 1 分鐘只有 `[ct-read-cache]` 與 `focus regain`，同時段 Windows 沒有記憶體不足事件）；`[main-stall]` 0、`[git] slow` 0、`late pong` 0 | BUG-273 再 +1 筆 renderer 停頓（主行程沒卡）。比 T1179 的 2.8 s 長，原因仍看不出來，交塔台併入 BUG-273 |
| recovery（非關機） | 0；使用者結束時 `IPC exit during shutdown — skip re-fork` 9 | 正常 |
| 孤兒清理與關機判斷 | 2 次：`evidence=session-end`（12-27 08:48，1 PTY）、`evidence=boot-time`（12-30 11:32，6 PTY，系統硬重開）；都 `notice shown` | 正常 |
| 塔台宣告還原（T0949 / T1025） | `restored … (Terminal Server PTY list)` 13（`yolo` 11、`on` 2，2 次升級）；關機 / 重開後 `not restored (not-running …)` 5 | 正常 |
| 接回的 Worker（T1068）／重建 Worker | `[worker-launch] restored … preset=claude-cli mode=yolo` 2；`[panel-dispatch] … created=false (unchanged …)` 2、`→ restricted (tower-gone)` 4（系統重開與結束重開後） | 預期 |
| `[close-worker]` | `scheduled` 263（bat-scripts 全部 exit 0）→ `close requested` 261（其中先等安靜 8）；`cancelled (still printing 60 s …)` 1（12-30 11:48，BUG-289 當下）；`NOT_FOUND` 3（12-30 11:34～11:51，系統重開後塔台收已不在的 Worker）；`ownership from the saved tab` 1 | 預期 |
| T1091 重試 | `connect-retry` / `ECONNREFUSED` **0**；`bat-hook report-hook failed CONNECT_FAILED` 2（12-25 02:43:05、12-31 07:57:20）與 `bat-mcp tool-call CONNECT_FAILED` 1（12-31 07:57:36），都在 installer-quit 到新版接回之間 | 重試仍沒被觸發；失敗都在升級空檔（hook 設計上不重試），預期 |
| **T1097 信任提示** | `launch-suspect` **0**、`blockedReason … trust` 0；但 `--wait-started` 逾時（exit 8 `launch-unconfirmed`）2 次：12-25 03:17:18 / 03:23:19Z，派到**第一次使用**的兩個 CT 驗收暫存 repo（同一資料夾第二次派工 1.4 秒就 `started`）。第一張的順序：30 s 等待逾時 → 塔台 `read-output` → 03:18:22 `draft set cause=csi:B`（↓ 鍵）→ 1 秒後 SessionStart —— 與信任選單選 Yes 一致。當時 claude `2.1.354`；以唯讀方式檢查該版與現在 `2.1.358` 的執行檔，兩個比對字串都還在 | **新問題候選（低）**：推論是信任提示但 T1097 沒有記錄；依隱私規則沒讀分頁輸出，無法 100% 確認畫面是信任提示。見〈改善計畫〉1 |
| `front=` / 帶回視窗（T1107 / T1112） | 0 | 無資料 |
| **API 額度 Worker**（`--credit api`） | `credit-worker … created=true` 33（12-24 20:28 → 12-30 19:38Z），拒絕 0；`bat-p-worker` `start` 33 / `key-source ok` 33 / `end` 33（全部 exit 0：`DONE` 30、`PARTIAL` 2、`FIXED` 1）；`api-cost` 66 全部 `ok`；合計約 USD 89.5；`[api-credit-ledger] recorded source=worker` 33、寫入失敗 0 | 正常；**`sk-ant-` 0 筆** |
| hooks 狀態 | `ok:injected` 49、`none:not-launched-by-bat` 13（接回時）、`none:no-report` 1（12-27 關機 recovery） | 預期 |
| 塔台自動換新對話（T1053） | 走完 9 次（`reason=completed`），`stalled` / `failed` 0 | 正常 |
| worktree 隔離派工 | `[ct-worktree] … created` 33，`WORKTREE_FAILED` 0 | 正常 |
| Tower 問答 | `question-ask ok` 116、`--answer OK` 115、Worker 自行取消 1；`expired` / `lost` / `not-polled` 0 | 正常 |

#### 6. 記憶體

**目前 BAT 各程序（唯讀，2027-01-02 14:56:29 → 14:58:54 本地，2 次取樣；本次執行才約 17～20 分鐘，holder 子程序 shell 4 → 3（T1199 Worker 期間被回收）；`--runtime=e2e-` 程序 0 個）**：

| 程序 | 取樣範圍（WS / Private MB） | Peak WS | 執行緒 / handle | T1179（18.5 h、13–14 分頁） |
|---|---|---|---|---|
| 主行程 | 150.2–150.9 / **96.6–97.6** | 165.4 | 46 / **1,095–1,098** | 215–224 / 134–143，handle 1,838–1,842 |
| renderer | 249.9–252.5 / **176.3–178.3** | 257.8 | 35 / 458 | 547–575 / 495–522 |
| GPU | 137.2–139.1 / 302.7–347.4 | 146.0 | 49–50 / 705–707 | 271–273 / 950–1,013 |
| network utility | 50.5–50.6 / 11.5–11.6 | 50.6 | 17–19 / 325–327 | 51.1 / 11.8 |
| audio utility | 92.6 / 10.1–10.2 | 92.6 | 11–13 / 297–301 | 99.9 / 10.3 |
| crashpad | 42.0 / 8.9–9.0 | 42.2 | 6–7 / 176 | 42.1 / 9.1 |
| holder | 79.2–81.3 / 49.6–50.7 | 81.8 | 13–14 / 310–328 | 101–103 / 70–72 |
| holder 子程序 | `bash.exe` ×4 → ×3、`conhost.exe` ×4 → ×3，WS 合計 58 → 44 MB | | | ×14 → ×13，195–210 MB |

- **無法做同條件比較**：本次 BAT 在 14:39 剛重開（這是本期最後一次全新啟動），只有 3–4 個 PTY。T1179〈改善計畫〉2 的 (a)(b) 要「差不多的執行時間與分頁數」，本次不符合。
- **新增的基準點**：剛啟動、3–4 分頁時主行程 handle 約 **1,095**。T1138（94 小時、10 分頁）是 1,089、T1179（18.5 小時、14 分頁）是 1,840。所以 1,840 不是啟動就有的；要嘛隨執行時間上升、要嘛跟分頁數 / 工作區有關，仍列再觀察（〈改善計畫〉3）。renderer 每分頁約 45–55 MB（含啟動固定成本），與前兩期同級。
- 本期最長的一次執行是 12-27 15:29 → 12-29 20:11（52.7 小時），但當時沒有取樣，日誌也沒有記憶體資料。

#### 7. `bat-scripts.log`（含輪替檔，截止後 85,465 筆）

| 類別 | 次數 | 時間（UTC） | 判定 |
|---|---|---|---|
| 派工 | `terminal-created` 267；`wait-started` 264：`started` 262、`timeout` 2 | | 見下兩列 |
| `bat-terminal` exit 8 `launch-unconfirmed` | 2 | 12-25 03:17:48、03:23:49 | 見 5.（T1097 候選） |
| `bat-terminal` exit 1 `terminal-create-refused`（`RECOVERY_PENDING`） | 3 | 12-27 08:39:53、09:23:31、09:25:05 | 既有問題，已結案（BUG-288） |
| `bat-terminal` exit 3 `close-worker-NOT_FOUND` | 3 | 12-30 11:34:21 → 11:51:35 | 預期：系統重開後 Worker 已不在 |
| `bat-terminal` exit 1 `close-worker-without-notify-id` / `answer-without-notify-id` / `invalid-choice` | **0 / 0 / 0** | | **CT 6.14.0 修文件後已改善**（T1179：5 / 1 / 1） |
| `bat-notify` 非 0 exit | **0**（380 次全部 exit 0，`question-ask` 116） | | 正常 |
| `bat-mcp tool-call` 錯誤 | `NOT_OWNER` 3、`INVALID_ARGS` 1、`CONNECT_FAILED` 1 | 12-30 11:33～11:51、12-31 07:57:36 | 預期（見 1.、5.） |
| `bat-hook report-hook failed CONNECT_FAILED` | 2 | 12-25 02:43:05、12-31 07:57:20 | 預期：升級空檔 |
| `connect-retry` / `held-full` / `ALREADY_SCHEDULED` / `NOT_ELIGIBLE` / `DISABLED` / exit 14 | 0 | | — |
| 其他成功 | `close-worker` 263、`--answer` 115、`--set-role` 49、`new-conversation` 9、`worktree-status` 2；`bat-mcp tool-call` 653；hook 41,753 次（耗時 p50 6 ms、p99 10 ms、最大 83 ms、≥ 1 s 0） | | 正常 |

- `bat-scripts.log` 輪替 2 次（12-26 07:58、12-30 11:50，> 10 MiB），每次保留 3 份、刪最舊，`[bat-scripts-log]` 各一行，正常（T0732）。

#### 8. GitHub Actions（2026-12-24 之後）

- **最終失敗 run：0**。期間 8 個 run 全部 `success`：Pre-Release ×4（`pre.4` 51662002273、`pre.5` 52090566458、`pre.6` 52106912497、`pre.7` 52756351783）、Pages ×4。`--status failure` / `--status cancelled`（`>=2026-12-25`）都是空的。
- **被取消的嘗試 6 次**（都在 run 的舊 attempt，之後 rerun 成功）：`pre.4` attempt 1 `build (macos-latest, mac)`；`pre.5` attempt 1 `server-bundle (darwin-arm64, macos-15)` ＋ `build (macos-latest, mac)`、attempt 2 `server-bundle (darwin-arm64)`；`pre.7` attempt 1～3 `server-bundle (darwin-arm64, macos-15)`。全部 **0 個 step、沒有 runner**、剛好 15 分鐘後取消 → **同一類：GitHub macOS runner 排不到**（D1092 / D1099 / D1136～D1141），不是測試或程式問題。`pre.6` 一次就成功。
- 測試（`pre.7` 的 `tests / unit-tests`）：716 檔通過、2 跳過，12,495 測試通過、29 跳過，304 s，`timed out` 0（T1179：693 檔、12,236 測試、271 s）。**CI 沒出現偶發**。

### 改善計畫
（依影響排序，每項一個建議；本期沒有中以上影響的新問題）

1. **T1097 信任提示沒記錄（低，新）**：12-25 兩次派到第一次使用的資料夾，`--wait-started` 逾時（exit 8），行為與信任選單一致（↓ 後立即 SessionStart），但 `launch-suspect … pattern="claude folder trust"` 與 ⚠️ `trust` 都沒出現。claude `2.1.354` / `2.1.358` 執行檔仍含兩個比對字串，所以不像是 CLI 改字。建議開一張小的研究單：用隔離 runtime 派一張工單到全新的暫存資料夾（claude `2.1.358`），看 `ClaudeTrustPromptWatcher` 有沒有 arm（`writeDispatchCommand` → `armClaudeTrustWatch` 要 `getAgentKind(id) === 'claude'`）、輸出比對有沒有命中；確認是偵測沒接上還是當時畫面根本不是信任提示。
2. **BUG-273 再 +1（低，既有）**：`[renderer-longtask] ~4050ms`（`pre.6`，12-30 12:32:44Z），主行程沒卡、前後沒有可疑事件。建議照 T1179〈改善計畫〉2(c)：`[renderer-longtask]` 附上當下可見的右側面板（待辦 / 指揮塔是否開著、工單數、分頁數），累積幾筆再判斷。
3. **記憶體再觀察（不開單）**：本期新增「剛啟動、3–4 分頁 → 主行程 handle 約 1,095」的基準。下次清查請在 BAT 已連續執行 ≥ 18 小時、分頁 ≥ 10 時取樣，與 T1179（1,840）比；若同條件下明顯更高或隨時間上升，再查監看 / socket。若想不靠清查時機，可考慮讓主行程每 6 小時記一行 `[mem] handles=… ws=… tabs=…`（只記數字）。
4. **日誌量（參考，不急）**：T1180 後約 1.1 MB / 天，已達目標。剩下最大的是 `[render] MutationObserver`（12%，每個新分頁約 20 行），要再降可改成只記 `#1` 與里程碑；目前不建議為此開單。
5. **無資料、下次再看**：BUG-282（恢復後沒遇到關機 / 升級）、reload hold 修正後的現場紀錄（沒人 reload）、`[renderer-unresponsive]` 提示（`pre.7` 沒卡住）、BUG-290 補送（沒有需要補送的情況）、T1091 重試、T1107 / T1112 與 `reminder clicked … front=`（有 1 次提醒但沒人點）。

### 遭遇問題
- 記憶體只能在剛重開 20 分鐘的 BAT 上取樣（本期最後一次全新啟動在 14:39），無法與 T1179 同條件比較，見〈改善計畫〉3。
- T1097 候選無法完全確認：依本單隱私規則沒讀分頁輸出，只能從事件順序推論是信任提示。
- 工單寫的 `[BUG-129] dispatch cwd outside …` 在目前日誌的 tag 是 `[BUG-132]`（同一行，已照預期判讀）。
- 本單是唯讀研究，沒有建置 / 測試關卡；沒有產品 commit。

### 回報時間
2027-01-02T15:00:13+08:00

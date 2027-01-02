---
schema_version: 1
schema_kind: workorder
id: T1201
title: "研究：每週日誌清查（PLAN-067 第 6 次）：2026-12-24 20:14Z 之後的 BAT 日誌、記憶體、CI 失敗紀錄（唯讀）；T1180 降噪後日誌量、BUG-282 驗收、pre.4～pre.7 新功能紀錄"
type: research
status: IN_PROGRESS
repo: better-agent-terminal
project: maintenance
priority: P2
sizing: S
created_at: "2027-01-02T14:47:18+08:00"
started_at: "2027-01-02T14:48:34+08:00"
updated_at: "2027-01-02T14:48:34+08:00"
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

### 互動紀錄

### 調查結論

### 改善計畫

### 遭遇問題

### 回報時間

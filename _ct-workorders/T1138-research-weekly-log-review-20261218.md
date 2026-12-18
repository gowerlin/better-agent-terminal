---
schema_version: 1
schema_kind: workorder
id: T1138
title: "研究：每週日誌清查（PLAN-067 第 4 次）：2026-12-10 之後的 BAT 日誌、一週記憶體取樣 CSV、CI 失敗紀錄（唯讀）"
type: research
status: IN_PROGRESS
started_at: "2026-12-18T09:39:09+08:00"
updated_at: "2026-12-18T09:39:09+08:00"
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

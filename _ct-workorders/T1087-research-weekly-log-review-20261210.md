---
schema_version: 1
schema_kind: workorder
id: T1087
title: "研究：每週日誌清查（PLAN-067 第 3 次）：2026-12-03 之後的 BAT 日誌、程序記憶體與 CI 失敗紀錄（唯讀）"
type: research
status: PENDING
repo: better-agent-terminal
project: maintenance
priority: P2
sizing: S
created_at: "2026-12-10T19:41:39+08:00"
updated_at: "2026-12-10T19:41:39+08:00"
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

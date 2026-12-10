---
schema_version: 1
schema_kind: workorder
id: T1092
title: "觀察：BAT 程序記憶體每小時唯讀取樣一週（到 2026-12-17），結果交下次週清查判讀"
type: research
status: PENDING
repo: better-agent-terminal
project: maintenance
priority: P3
sizing: XS
created_at: "2026-12-10T19:53:54+08:00"
updated_at: "2026-12-10T19:53:54+08:00"
depends_on: []
related:
  - "T1087〈改善計畫〉再觀察：主行程最後兩點 Private 138～139 MB（T1042 為 114～117 MB），取樣時間太短算不出斜率；T0892 / T1042 也建議定時取樣；U-175：D（D808）"
  - "PLAN-067（下次清查 2026-12-17 讀本單產出的 CSV）"
affects_files:
  - _ct-workorders/T1092-observe-bat-memory-hourly-sampling.md
renew_count: 0
互動模式: disabled
worker_question_timeout: 30
interaction:
  mode_hint: yolo
  interactive: false
  intervention_type: context-dependent
memory_overrides:
  - "🔴 repo 只寫本工單檔（`git commit --only _ct-workorders/T1092-observe-bat-memory-hourly-sampling.md`）。取樣腳本與 CSV 放 `%LOCALAPPDATA%\\BAT-mem-sampling\\`（不在 repo、不在 BAT 的 userData）。不切分支、不 push。"
  - "🔴 唯讀取樣：只用 `Get-Process` / `Get-CimInstance Win32_Process` 讀程序名、pid、父 pid、啟動時間、WorkingSet、PrivateMemorySize、執行緒數、handle 數，以及程序類型（主行程 / renderer / GPU / utility / crashpad / holder / holder 子程序 bash・pwsh・conhost 計數），**不記命令列全文、不記 env、不記視窗標題**；不結束、不附加任何程序。"
  - "🔴 排程：以**目前使用者**的 Windows 工作排程器建立一個工作 `BAT-mem-sampling`（不需系統管理員、不以 SYSTEM 執行），每小時一次、登入後才跑、錯過就略過、結束時間 2026-12-17 23:59（+08:00）後自動停用；用 `powershell.exe -NoProfile -WindowStyle Hidden -File <腳本>` 執行（不跳視窗）。建好後手動觸發一次確認 CSV 有寫入。回報區寫明完整的移除指令（`Unregister-ScheduledTask` 與刪除目錄），由塔台在 12-17 清查後轉給使用者或在清查單內移除。"
  - "🔴 隱私（公開 repo，D176）：回報區不貼家目錄（寫 `<使用者資料夾>`）、不貼命令列與 env。"
  - "🔴 yolo：不得問使用者；問題依 ct-exec § Questions For Tower 問塔台。"
---

# T1092 — 觀察：BAT 程序記憶體每小時取樣

## 目標

週清查只能在 Worker 執行的幾分鐘內取樣，算不出記憶體是否隨時間成長。本單建立一個每小時的唯讀取樣，跑到 2026-12-17，下次週清查（PLAN-067）讀 CSV 判讀。

## 任務

1. 寫取樣腳本（PowerShell，放 `%LOCALAPPDATA%\BAT-mem-sampling\sample.ps1`）：每次追加一列到 `samples.csv`（時間 +08:00、BAT 版本可由 `BetterAgentTerminal.exe` 檔案版本取得、各程序類型的 WS / Private / 執行緒 / handle、holder 下的 shell 與 conhost 數、主行程啟動時間）；BAT 沒在跑時寫一列「not-running」。腳本出錯只寫一列錯誤代碼，不跳視窗。
2. 依 `memory_overrides` 第 3 點建立排程工作並手動觸發一次，確認 CSV 第一列內容合理。
3. 回報區：腳本內容（去識別）、CSV 欄位說明、第一列樣本、排程設定、移除指令、給 12-17 清查的判讀建議（例：以主行程啟動時間分段、算每段 Private 的斜率）。

---

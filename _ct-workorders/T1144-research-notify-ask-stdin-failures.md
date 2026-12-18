---
schema_version: 1
schema_kind: workorder
id: T1144
title: "研究（唯讀）：`bat-notify --ask` stdin 不是 JSON 的 14 次失敗分布（專案、agent、shell、錯誤前幾字），交 CT 判斷修措辭還是開 BUG"
type: research
status: PENDING
repo: better-agent-terminal
priority: P3
sizing: S
created_at: "2026-12-18T10:07:19+08:00"
depends_on: []
related:
  - "T1138 回報區〈改善計畫〉給 CT 的提醒；CT 塔台請求（BMad-Guide · Tower 2026-12-18，ct-exec SKILL.md § Long Content Via Files）"
affects_files:
  - _ct-workorders/T1144-research-notify-ask-stdin-failures.md
renew_count: 0
互動模式: disabled
worker_question_timeout: 30
interaction:
  mode_hint: yolo
  interactive: false
  intervention_type: context-dependent
memory_overrides:
  - "🔴 唯讀：repo 只能寫本工單檔（`git commit --only _ct-workorders/T1144-research-notify-ask-stdin-failures.md`）。不改產品程式、不開 BUG / PLAN。不切分支、不 push。不結束 / 重啟任何 BAT 程序、不呼叫會改變狀態的 helper。"
  - "🔴 讀 `%APPDATA%\\BetterAgentTerminal\\Logs\\bat-scripts.log`（與輪替檔）中 2026-12-10 11:51:28Z 之後 `bat-notify` `--ask` 的失敗紀錄；需要時對照 debug 日誌的分頁資訊。大檔用串流讀取。"
  - "🔴 隱私（公開 repo，D176；結果要轉給 CT）：絕不輸出題目內容、權杖、env 值、完整 session id；專案 / 工作區一律寫代稱（「工作區A / B …」，BAT 本 repo 可寫 BAT）；錯誤訊息只取前 40 個字元且確認不含題目內容（含題目就只寫錯誤類別）。"
  - "🔴 yolo：不得問使用者；判讀問題依 ct-exec § Questions For Tower 問塔台。"
---

# T1144 — `bat-notify --ask` stdin 非 JSON 的失敗分布（唯讀）

## 研究目標

T1138 週清查看到 `bat-notify --ask` 的 stdin 不是 JSON 有 14 次（上一週 2 次），之後都重送成功。CT 規定題目先用 Write 寫成檔、再用 `<` 送入（ct-exec § Long Content Via Files），所以要判斷是 Worker 沒照做，還是某個 runtime / shell 的轉送有問題。CT 塔台請 BAT 提供分布。

## 要回答

1. 14 次逐筆（時間 UTC、工作區代稱、Worker 工單編號、agent：claude / codex / agy、Worker 分頁的 shell：bash / pwsh 7 / Windows PowerShell 5.1 / cmd、錯誤碼與錯誤訊息前 40 字、之後多久重送成功）。agent 與 shell 從 bat-scripts.log 的欄位、debug 日誌的分頁建立紀錄（`agentPreset`、shell）推得；推不出就寫「未知」與原因。
2. 依 agent × shell 彙總；有沒有集中在某個組合。
3. 對照 `scripts/bat-notify.mjs` 的 stdin 讀取與 JSON 解析（`檔案:行`）：錯誤訊息代表收到什麼（空 stdin、非 UTF-8、被截斷、BOM、多了前綴…），只描述形狀、不貼內容。
4. 判斷：較像 Worker 沒照規定（例如用 heredoc / echo）、shell 轉送問題（例如 PowerShell 5.1 管線改編碼或加 BOM），還是 BAT helper 的解析問題；給 CT 與 BAT 各一個建議。

## 預期產出

- 回報區：逐筆表、彙總表、判斷與建議。塔台會把彙總與判斷轉給 CT 塔台。

---

## 回報區

> 以下由 sub-session 填寫，請勿在指揮塔 session 中編輯

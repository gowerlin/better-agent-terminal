---
schema_version: 1
schema_kind: workorder
id: T1144
title: "研究（唯讀）：`bat-notify --ask` stdin 不是 JSON 的 14 次失敗分布（專案、agent、shell、錯誤前幾字），交 CT 判斷修措辭還是開 BUG"
type: research
status: DONE
repo: better-agent-terminal
priority: P3
sizing: S
created_at: "2026-12-18T10:07:19+08:00"
started_at: "2026-12-18T10:07:43+0800"
updated_at: "2026-12-18T10:11:46+0800"
completed_at: "2026-12-18T10:11:46+0800"
session_ids:
  - "448acdae-e480-49eb-bf74-59fafa7549c0"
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

### 結論摘要

- **不是 shell 轉送、不是 BAT 解析的問題，是 Worker 把題目寫成純文字送進去。** 15 次（T1138 數到的 14 次＋今天 01:48Z 1 次）每一次都是：Worker 用 **Write 工具**把題目寫成 **`.txt` 純文字**（第一個字元是英數字，不是 `{`），再照規定 `< 檔案` 送入 —— 也就是「先寫檔再 `<`」這條**有照做**，錯在檔案內容不是 JSON。
- 失敗後 Worker 全部去讀 `control-tower/references/yolo-mode.md`（15 / 15 在失敗後 20 s 內讀到它，失敗前 15 s 內 0 次），照裡面的 JSON 範例改寫（Write `.json` 或 python `json.dumps`）後重送成功，間隔 5.7～17.9 s。
- 根因在 CT 的措辭：`ct-exec/SKILL.md:370`（6.10.1）寫的是 **「question text on stdin only (… write it to a file first and send it with `<` …)」**，只說「question text」，沒說要 JSON、也沒指到格式；JSON 格式只寫在權威 `yolo-mode.md` § Worker 端 3-A（`{"question":…,"options":…,"detail":…,"blocking":true}`）。Worker 只照 SKILL.md 摘要做就會寫成純文字。
- 不集中在某個 agent × shell 組合：窗口內**所有**用過 `--ask` 的 Worker 分頁（56 個）都是 claude-cli＋Git Bash 分頁，15 個（27%）踩到；分布在 4 個工作區、比例相近。

### 1. 逐筆表

資料來源：`bat-scripts.log`（2026-12-10T11:51:28Z 之後；輪替檔 `bat-scripts-20261210-161351.log` 的 7 筆都在窗口之前）的 `bat-notify` `exit` `reason=ask-invalid-input`；agent / 分頁 shell 取自 `debug-*.log` 的 `[bat-mcp] dispatch agent=` 與 `shell-resolution … basename=`（另有 claude hooks 回報佐證是 claude）；「送入方式」取自該 Worker 的 Claude Code 對話紀錄（以 `SessionStart` hook 回報的 session 前 8 碼找到，只讀工具名稱、指令關鍵字、檔案副檔名與 JSON 能否解析，不讀不錄內容）。

| # | 時間（UTC） | 工作區 | 工單 | agent | 分頁 shell | 送入方式（Worker 工具） | 檔案 | stdin bytes | 錯誤碼／訊息前 40 字 | 多久後重送成功 |
|---|---|---|---|---|---|---|---|---|---|---|
| 1 | 2026-12-10 11:59:52 | 工作區A | T2783 | claude | Git Bash | Bash：`< 檔` | Write `.txt` 純文字 | 1010 | exit 1 `ask: INVALID_INPUT`／`Error: stdin is not valid JSON` | 11.3 s（改 Write `.json`） |
| 2 | 2026-12-10 12:31:45 | BAT | T1101 | claude | Git Bash | Bash：`< 檔` | Write `.txt` 純文字 | 525 | 同上 | 9.7 s（Write `.json`） |
| 3 | 2026-12-11 09:32:34 | 工作區A | T2806 | claude | Git Bash | Bash：`< 檔` | Write `.txt` 純文字 | 761 | 同上 | 10.9 s（Write `.json`） |
| 4 | 2026-12-11 14:34:37 | 工作區B | T0026 | claude | Git Bash | Bash：`< 檔` | Write `.txt` 純文字 | 690 | 同上（2.4 s 前另有一次 `no-message`） | 6.1 s（python `json.dumps`） |
| 5 | 2026-12-11 16:10:39 | 工作區B | T0030 | claude | Git Bash | Bash：`< 檔` | Write `.txt` 純文字 | 390 | 同上（2.7 s 前另有一次 `no-message`） | 5.7 s（python 轉 JSON） |
| 6 | 2026-12-11 16:52:48 | 工作區B | T0034 | claude | Git Bash | PowerShell 工具：`Get-Content -Raw 檔 \|` | Write `.txt` 純文字 | 481 | 同上（3.4 s 前另有一次 `no-message`） | 9.3 s（python `json.dumps` 寫 `.json`，`Get-Content -Raw -Encoding`） |
| 7 | 2026-12-11 19:39:16 | 工作區B | T0041 | claude | Git Bash | Bash：`< 檔` | Write `.txt` 純文字 | 499 | 同上 | 11.4 s（Write `.json`） |
| 8 | 2026-12-14 08:04:54 | 工作區C | T0481 | claude | Git Bash | Bash：`< 檔` | Write `.txt` 純文字 | 456 | 同上 | 17.2 s（Write `.json`） |
| 9 | 2026-12-15 09:31:11 | 工作區A | T2825 | claude | Git Bash | Bash：`< 檔` | Write `.txt` 純文字 | 873 | 同上 | 6.5 s（python `json.dumps`） |
| 10 | 2026-12-16 20:09:38 | 工作區A | T2861 | claude | Git Bash | Bash：`< 檔` | Write `.txt` 純文字 | 580 | 同上 | 6.5 s（python 轉 JSON） |
| 11 | 2026-12-17 01:13:18 | 工作區A | T2870 | claude | Git Bash | Bash：`< 檔` | Write `.txt` 純文字 | 1188 | 同上 | 14.2 s（Write `.json`） |
| 12 | 2026-12-17 01:53:15 | 工作區B | T0045 | claude | Git Bash | PowerShell 工具：`Get-Content -Raw 檔 \|` | Write `.txt` 純文字 | 1378 | 同上 | 14.4 s（Write `.py` 轉 JSON，`Get-Content -Raw -Encoding`） |
| 13 | 2026-12-17 09:37:35 | 工作區B | T0050 | claude | Git Bash | Bash：`< 檔` | Write `.txt` 純文字 | 649 | 同上（2.8 s 前另有一次 `no-message`） | 6.5 s（python `json.dumps`） |
| 14 | 2026-12-17 16:07:33 | 工作區A | T2894 | claude | Git Bash | Bash：`< 檔` | Write `.txt` 純文字 | 1029 | 同上 | 17.9 s（Write `.py` 轉 JSON） |
| 15 | 2026-12-18 01:48:21 | 工作區A | T2907 | claude | Git Bash | Bash：`< 檔` | Write `.txt` 純文字 | 880 | 同上 | 10.8 s（Write `.py` 轉 JSON） |

- 第 15 筆在 T1138 清查之後發生，一併列出；T1138 的 14 次 = 第 1～14 筆。
- 「分頁 shell」是 PTY 的 shell（BAT 派工 `persistedShell=git-bash`）。Claude Code 實際執行指令用的是它自己的工具：13 筆用 Bash 工具（Git Bash），2 筆（#6、#12，都在工作區B）用 PowerShell 工具（pwsh／5.1 版本日誌沒有記錄，未確認）。失敗原因都是 `not-json` 而不是 `not-utf8`，所以版本不影響這 15 筆的判斷。
- 錯誤訊息是 helper 的固定文字（stderr 兩行：`Error: stdin is not valid JSON`、`ask: INVALID_INPUT`），不含題目內容。
- 附帶發現：同窗口另有 4 次 `exit 1 reason=no-message`（#4、#5、#6、#13 前 2.4～3.4 s，都在工作區B），Worker 第一次漏了位置參數 `"<工單 ID> 提問"`，補上後才遇到 `not-json`。同樣是只照摘要、沒看完整指令範例。

### 2. 依 agent × shell 彙總

| agent | 分頁 shell | Worker 執行工具 | 用過 `--ask` 的分頁 | 有 `not-json` 失敗 | 比例 |
|---|---|---|---|---|---|
| claude | Git Bash | Bash（Git Bash） | — | 13 | — |
| claude | Git Bash | PowerShell 工具 | — | 2 | — |
| **claude 合計** | **Git Bash** | | **56** | **15** | **27%** |
| codex | 任何 | | 0 | 0 | — |
| agy | 任何 | | 0 | 0 | — |

依工作區：工作區A 26 個分頁中 7 個、工作區B 18 中 6、工作區C 7 中 1、BAT 4 中 1、工作區D 1 中 0。

- 沒有集中在某個組合：窗口內只有 claude＋Git Bash 用過 `--ask`，組合只有這一個；兩種工具（Bash／PowerShell）都踩到，各工作區比例相近（27%、33%、14%、25%）。集中的是「檔案內容的寫法」：15 / 15 都是純文字 `.txt`。
- 用過 `--ask` 的 114 次呼叫中 90 次 exit 0，非 0 的 19 次 = 15 次 `ask-invalid-input`（全部 `stdin=not-json`）＋ 4 次 `no-message`。沒有 `not-utf8`、`empty`、`tty`、`timeout`、`too-large`、`not-object`、`no-question`。

### 3. 對照 `scripts/bat-notify.mjs`：helper 收到的是什麼

- `readStdin`（`scripts/bat-notify.mjs:654`–`687`）：讀完整個 stdin（上限 64 KiB，`:671`），以 `TextDecoder('utf-8', { fatal: true })` 解碼（`:678`）—— 不是 UTF-8 會回 `not-utf8`；BOM 由 `TextDecoder` 預設去掉（`:651` 註解）。
- `readAskRequest`（`:733`–`756`）依序檢查：讀取失敗（`:742`）→ 空白（`:743`，`tty` / `empty`）→ `JSON.parse`（`:745`–`749`，失敗 = `not-json`）→ 不是物件（`:750`）→ 沒有 `question` 字串（`:751`）。
- 15 筆全部停在 `:748`（`not-json`），而且通過了前面的檢查，所以形狀是：**有內容（390～1378 bytes）、是合法 UTF-8、檔案完整送達（大小與 Write 的內容一致、沒有截斷）、不是空的；只是不是 JSON**。對話紀錄裡 Worker 寫的檔案第一個字元是英數字（不是 `{`，不是 BOM），`JSON.parse` 在第 0 個字元就失敗 —— 是一段純文字題目，不是編碼或轉送弄壞的 JSON。
- 排除項：空 stdin（會是 `empty`）、非 UTF-8 / PowerShell 5.1 改編碼（會是 `not-utf8`）、被截斷（JSON 開頭仍是 `{`，且大小對得上）、BOM（已去除且不是開頭字元）、多了前綴（開頭是題目文字本身）。

### 4. 判斷與建議

**判斷**：較像 **Worker 沒照規定的格式寫（內容不是 JSON），而且是 CT 摘要措辭造成的**；不是 shell 轉送，也不是 BAT helper 解析。

- 「先用 Write 寫檔、再 `<` 送入」這條 15 / 15 都有照做（沒有 heredoc、echo 管線、here-string）。
- 出錯的是內容格式：`ct-exec/SKILL.md:370` 的摘要只寫「question text on stdin only」，Worker 照字面寫成純文字；JSON 格式只在 `yolo-mode.md` § Worker 端 3-A，Worker 失敗後才去讀（15 / 15），讀了就一次改對。
- BAT 這端：helper 拒絕非 JSON 是契約（T0606 C-5）的正常行為，訊息正確且不洩內容；只是訊息沒說「應該是什麼形狀」，Worker 要另外去翻文件。

**給 CT 的建議**：把 `ct-exec/SKILL.md` § Questions For Tower 的摘要（現 `:370`）從「question text on stdin only」改成直接寫格式，例如「the question as one JSON object on stdin only — `{"question":"Q-n：…","options":[…],"detail":"…","blocking":true}`, written with Write to `q-n.json`, sent with `<` (format: `yolo-mode.md` § Worker 端 3-A)」，並附一行完整指令（含 `--source`、`--target`、位置參數 `"<工單 ID> 提問"`），同時消掉 4 次 `no-message`。這是改措辭，不需要改 BAT。

**給 BAT 的建議**：（選用、低優先）`not-json` 時多印一行固定提示，說明期望的形狀，例如 `Error: stdin is not valid JSON (expected one object such as {"question":"…"}; see bat-notify --help)`；仍然不印輸入內容、不改 exit code 與 `ask: INVALID_INPUT` 行（`scripts/bat-notify.mjs:748`）。不建議改成接受純文字題目：會改動 T0606 C-5 契約，且 CT 端改措辭就能根治。是否開單由塔台決定，本工單不開 BUG / PLAN。

### 互動紀錄

- [10:07] 開工，yolo（`CT_MODE=yolo`、`CT_INTERACTIVE=0`），本工單沒有需要問塔台的判讀問題。
- [10:08] 讀 `bat-scripts.log` 找 `ask-invalid-input`：窗口內 15 筆（T1138 的 14 筆＋今天 1 筆）。
- [10:09] 為判斷「Worker 有沒有照規定」，另以唯讀方式讀了這 15 個 Worker 的 Claude Code 對話紀錄（只取工具名稱、指令關鍵字、副檔名、JSON 可否解析，不輸出內容）。工單沒有明列此來源；它不在 repo、不寫入任何東西，並遵守工單的隱私限制。

### 遭遇問題

- Worker 用 PowerShell 工具的 2 筆，日誌沒有 PowerShell 版本資訊，表內記「未確認」；不影響判斷（失敗原因是 `not-json`）。

### 互動與產出邊界

- 只寫了本工單檔；沒有改產品程式、沒有開 BUG / PLAN、沒有呼叫會改變狀態的 helper、沒有動任何 BAT 程序。
- 分析腳本放在 session scratchpad（不在 repo），輸出只含統計與形狀。
- 去識別化：工作區用代稱（工作區A＝第一筆所在的專案，B、C、D 依出現順序），工單編號是各專案自己的編號，未寫路徑、權杖、env 值、完整 session id、題目內容。

### 完成狀態

- **狀態**：DONE（四個問題都已回答）
- **驗證**：研究型工單，無建置 / 測試關卡；數字以 `bat-scripts.log` 與 `debug-*.log` 重算兩次（逐筆掃描＋全量計數）一致。
- **Commit**：沒有產品 commit（唯讀）；收尾只以 `git commit --only` 提交本工單檔（訊息含 T1144）
- **session_id**：448acdae-e480-49eb-bf74-59fafa7549c0
- **Landing**：PASS（C-0：`repo: better-agent-terminal` = `basename(REPO_ROOT)`；C-1 PASS；C-3 只有本工單檔 → not applicable）；`BAT_WORKSPACE_ID` 已設定（值依本工單「不輸出 env 值」的限制不寫）。上面的 `session_id` 是本 Worker 自己的 session，依 ct-exec § Session id 記錄（與 T1138 相同做法），不是分析對象的 session。

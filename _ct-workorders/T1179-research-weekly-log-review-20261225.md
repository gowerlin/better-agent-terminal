---
schema_version: 1
schema_kind: workorder
id: T1179
title: "研究：每週日誌清查（PLAN-067 第 5 次）：2026-12-18 之後的 BAT 日誌、記憶體、CI 失敗紀錄（唯讀）；BUG-282 驗收、CT BUG-011 比對"
type: research
status: DONE
repo: better-agent-terminal
project: maintenance
priority: P2
sizing: S
created_at: "2026-12-25T04:06:14+08:00"
started_at: "2026-12-25T04:07:24+08:00"
updated_at: "2026-12-25T04:17:29+08:00"
completed_at: "2026-12-25T04:17:29+08:00"
session_ids:
  - "4425f739-019e-43fe-aecb-2af97eeb17d1"
depends_on: []
related:
  - "PLAN-067（每週日誌清查；D323）；上一次清查 T1138（範本與比對基準，2026-12-18 09:48），再上一次 T1087"
  - "BUG-282 FIXED（T1143，`v0.8.4-pre.1` 起；要靠日誌驗收）；CT BUG-011（`bat-notify --ask` stdin 不是 JSON，CT 6.11.0 修正，本機三端裝好的時間 2026-12-18 14:32 +08:00）"
  - "已知、不算新問題：BUG-214（延後）、BUG-269（FIXED，等 macOS 回報者驗收）、BUG-273（OPEN，等卡頓資料）；T1138〈改善計畫〉1～6 的低優先候選（未開單）；BUG-278 殘留候選（D908）"
  - "CLAUDE.md「Logging」「Terminal Server 存活判定與 recovery」「升級結束終端的提示與說明」「塔台等使用者回答時保留 Worker 通知」「API 額度模式（PLAN-078）」各節；`docs/agent-guide/logging.md`；可選 API 預整理 `node tools/api-prep/run.mjs logs`（本機預篩，不送 API）"
affects_files:
  - _ct-workorders/T1179-research-weekly-log-review-20261225.md
renew_count: 0
worker_question_timeout: 30
interaction:
  mode_hint: yolo
  interactive: false
  intervention_type: context-dependent
memory_overrides:
  - "🔴 唯讀：repo 只能寫本工單檔（`git commit --only _ct-workorders/T1179-research-weekly-log-review-20261225.md`）。不改產品程式、不開 BUG / PLAN 檔、不改任何 `_ct-workorders/_*` 檔與 PLAN-067（BUG / PLAN 與清查紀錄由塔台依本單結論處理）。不切分支、不 push。"
  - "🔴 不干擾使用者正在用的 BAT：不結束、不重啟、不附加 debugger 到任何 BAT / Terminal Server / `bat-pty-holder` / shell 程序；不安裝 / 解除安裝；不改 Settings；不呼叫會改變狀態的 helper（只允許 `bat-terminal.mjs --version` 與 BAT MCP 唯讀 tool）；🔴 不執行 `BetterAgentTerminal.exe --version`（T1138〈改善計畫〉2：會開新視窗），版本讀 `resources/package.json`。程序資訊只用唯讀查詢（PowerShell `Get-Process` / `Get-CimInstance Win32_Process`）。"
  - "🔴 讀日誌：`%APPDATA%\\BetterAgentTerminal\\Logs\\` 下 2026-12-18 09:48:42（+08:00，= 01:48:42Z；日誌內時間是 UTC）之後的紀錄：截止時仍在寫入的那個 `debug-*.log`（只看截止之後）起到目前仍在寫入的檔，以及期間的 `.second-instance.log`、`.installer-quit.log`；`bat-scripts.log` 與輪替檔；`Crashes\\reports\\` 確認 12-18 之後有沒有新 dump。大檔用串流 / 分段讀，不整檔載入。比對基準：T1138 回報區〈調查結論〉。"
  - "🔴 記憶體：T1092 的取樣排程已移除，本次沒有 CSV。只做目前 BAT 各程序的唯讀取樣（兩次，相隔幾分鐘），記錄分頁數，與 T1138 的 renderer 分頁數對照（7 分頁約 340–440、8 分頁約 485–563 MB）比較。"
  - "🔴 CI（唯讀）：`gh run list -R gowerlin/better-agent-terminal --status failure --created '>=2026-12-18'`，失敗的 run 用 `gh run view <id> -R gowerlin/better-agent-terminal --log-failed` 看原因；🔴 每個 `gh` 都帶 `-R gowerlin/better-agent-terminal`，不得 rerun / cancel / dispatch 任何 workflow。"
  - "🔴 隱私（公開 repo，D176）：回報區不得貼權杖（`batcap.`、server token）、API key 或任何片段、env 值、PTY 輸出內容、claude / codex / agy 對話內容、完整 session id（只寫前 8 碼）、使用者家目錄（寫 `<使用者資料夾>`）、客戶 / 專案真名（工作區名稱一律寫「工作區A / B …」，依 `.private/` 的檢查樣式自查）、網址中的客戶網域。引用日誌只摘訊息類別與必要欄位（時間、模組 tag、錯誤碼、數量），每類最多 3 行樣本並去識別。"
  - "🔴 yolo：不得問使用者；判讀問題依 ct-exec § Questions For Tower 問塔台。不開會耗 token 的 claude / codex / agy turn，不送 API 請求（`tools/api-prep` 只用本機預篩）。"
---

# T1179 — 研究：每週日誌清查（PLAN-067 第 5 次）

## 研究目標

PLAN-067 每週清查一次 BAT 日誌，找出平常沒人看到的問題並提出改善計畫。上一次是 T1138（2026-12-18 09:48）。

這段期間發了：
- `v0.8.4-pre.1`～`pre.6` 與 `v0.8.4` 正式版（2026-12-21）
- `v0.8.5-pre.1`～`pre.3`（2026-12-22）

內容含：
- CT 讀檔上限與決策頁分批（PLAN-077）
- 一鍵恢復的暫定 session id（T1143 / BUG-282）
- 訂閱與 API 額度分流（PLAN-078）：API 額度分頁、片段、工作區預設、面板 API 模式、`bat-batch`
- API 額度 Worker（PLAN-079）：`--credit api`、`bat-p-worker.mjs`、帳本
- BUG-283～287
- Claude 5.6、codex 0.179.0、Codex 預設模型依帳號目錄

要回答：

1. 日誌中有沒有 **錯誤 / 例外 / 非預期警告**：依類別彙總次數、第一次與最後一次時間、模組 tag、版本。哪些是 T1138 之前就有的，哪些是新出現的。
2. **BUG-282 驗收**：
   - 期間有沒有從「被中斷的 agent 分頁」一鍵恢復的 claude 分頁（`resumed dispatch … mode=session`）。
   - 這些分頁在之後的關機 / 升級結束紀錄、下次啟動 `[interrupted-agents]` 時，session 是不是還是 `unknown`。
   - 沒有一鍵恢復過就寫「無資料」，留到下一次。
3. **CT BUG-011 比對**：`bat-scripts.log` 中 `bat-notify` 的 `ask-invalid-input`（`INVALID_INPUT`）與 `no-message` 次數，以 2026-12-18 14:32（+08:00，= 06:32Z）為分界，列出分界前（本期內）與分界後的次數。分界後應該是 0；不是 0 的話，列出每筆的時間與呼叫端類型（工作區用代稱）。
4. **期間新功能相關**的紀錄是否正常：
   - **API 額度**（PLAN-078 / 079）：`creditMode=api`、API 額度分頁 / 面板的拒絕原因（`API_KEY_UNAVAILABLE` / `AUTH_TOKEN_INHERITED` / `API_MODE_LOCAL_ONLY`）、`--credit api` 派工與 exit 14、`bat-p-worker` 的代送 / 收尾、帳本寫入失敗。🔴 確認日誌裡沒有任何 key 片段（`sk-ant-` grep 應為 0），有就立刻問塔台，不要貼出內容。
   - **CT 讀檔**（PLAN-077）：`fs:readFile` 超過上限、`CtReadCache`。
   - **Codex 面板模型**（BUG-287）：模型不在帳號目錄的提示。
   - **`[notify-hold]`**：`CHECKPOINT false-draft`、`draft stale?`、`single-key not answer`、`multiline-unsupported`、`menu esc`、`held` 的原因分布；有沒有通知被長時間保留（> 5 分鐘）。
   - **PLAN-067〈下次清查加查〉**：`[notify-hold] reminder clicked … front=` 每筆的值與次數；沒有就寫「無資料」。
   - **其他**：recovery、孤兒清理、hello 協商失敗、升級接回、塔台宣告還原、Worker 回收失敗；T1091 重試、T1097 信任提示、T1107 / T1112 帶回視窗、停頓診斷（T1100）。
5. **版本與啟動**：每次啟動的版本號、啟動與結束方式（正常、升級、第二實例、關機、當機），以及每次升級是否都接回成功。本期 installer-quit 約 10 次。
6. **日誌量**：哪些模組 tag 佔最多（行數與位元組前 10 名），與 T1138 的 89%（helper auth＋Thumbnail render）比較。
7. **記憶體**：照 `memory_overrides` 第 4 點取樣並比較。
8. **`bat-scripts.log`**（含輪替檔）：helper 派工 / notify / close-worker / answer / new-conversation / credit 的失敗，依 helper 與錯誤碼分組。
9. **CI**：2026-12-18 之後 GitHub Actions 的失敗 run：哪個 workflow、原因類別、是否已由後續 run 修好、是否像偶發測試（本機觀察過負載逾時：`shared-conout`、`headless-terminal`、`headless-blocked-state-e2e`、`docker-bundle-volume`）。

## 已知資訊

- 已知問題不要當成新問題（見 `related`），但幅度或頻率明顯變大要寫出來。
- 下列 T0892 / T1042 / T1087 / T1138 判定為預期，不必再判：
  - `[program-status] … probe seen, no reply (win32 ConPTY drops OSC replies)`
  - `[BUG-129] dispatch cwd outside the landing workspace` WARN（在暫存目錄派工時）
  - 共用 conout Worker 的日誌在 Windows 看不到
  - `[close-worker] NOT_FOUND`（重送）
  - 關機時 `Terminal Server died — attempting recovery`，只要後面跟著 T1089 的說明行
  - markdown 預覽未註冊語言的 `[ERROR] Could not find the language`（T1138〈改善計畫〉1，未開單）

## 研究指引

- 可先跑 `node tools/api-prep/run.mjs logs` 做本機預篩，再以串流讀取判讀。
- 用關鍵字 `error|exception|fail|warn|uncaught|unhandled|crash|ENOENT|EPIPE|ECONNRESET|timeout|recovery|restart|exit code` 抓出相關行，依模組 tag 分組計數，再逐類判讀。
- 每一類給判定，三選一：**預期**（附依據）、**既有問題**（T1138 之前就有，或已有 BUG 單）、**新問題**（需塔台決定是否開 BUG）。
- 回報區照 T1138 的結構寫：〈調查結論〉每個問題一節，〈改善計畫〉依影響排序、每項一個建議。BUG-282 與 CT BUG-011 各給 PASS / FAIL / 無資料，附依據。

---

## 回報區

> 以下由 sub-session 填寫，請勿在指揮塔 session 中編輯

### 完成狀態
DONE —— 九個研究問題都有答案。期間 11 次安裝（10 次升級 `0.8.3` → `0.8.4-pre.1` … `pre.6` → `0.8.4` → `0.8.5-pre.1` … `pre.3`，加 1 次同版重裝 `pre.3`）**全部自動接回 holder**；3 次 Windows 關機全部寫出結束紀錄、下次啟動列出 agent 分頁，另 1 次是 BAT 關著（保留 server 結束）時重開機，以開機時間判斷正確列出。**新問題 0 個**（中以上影響 0）。BUG-282：本期**沒有一鍵恢復**，判定**無資料**（被中斷清單 16 筆全部帶 session、全部被略過）。CT BUG-011：`ask-invalid-input` / `no-message` **分界前 0、分界後 0**，判定 **PASS**。T1138〈改善計畫〉1、2（T1142）在日誌中確認生效。CI 本期 24 個 run **0 失敗**。`sk-ant-` 0 筆、`batcap.` 0 筆。BUG-273 **第一次有停頓資料**（renderer long task 2 筆，1.2 s / 2.8 s）。記憶體：renderer 在 13–14 分頁時 495–522 MB，比上期 8 分頁還低；主行程 handle 1,838–1,842（上期 1,089）6 分鐘內不動，列再觀察。
- **session_id**：4425f739-…（只寫前 8 碼）

**落點檢查**：PASS。C-0 `repo` = `better-agent-terminal`，`basename(REPO_ROOT)` = `better-agent-terminal`；C-1 PASS；C-3 不適用（`affects_files` 只有本工單）；C-2 工單沒有 `branch` 欄位（目前 `main`）。`CT_HOME` 未設（非 worktree）。`BAT_WORKSPACE_ID` 已設定（只記錄存在）。`CT_MODE=yolo`、`CT_INTERACTIVE=0`、`CT_RUN_MODE` 未設。

### 互動紀錄
- 無提問（判讀都能由日誌、原始碼、docs、已存的工單決定）。
- 唯讀遵守：日誌以 Python 逐行串流讀取，只輸出去識別後的類別與計數；程序只用 `Get-Process` / `Get-CimInstance Win32_Process`（3 次取樣）；版本讀 `resources/package.json`（`0.8.5-pre.3`），沒有執行 exe；`git log` / 讀原始碼與 docs；`gh run list` / `gh run view`（都帶 `-R gowerlin/better-agent-terminal`）。沒有結束 / 重啟 / 附加任何程序，沒改 Settings，沒呼叫任何 helper，沒 rerun / cancel / dispatch workflow，沒用 `tools/api-prep`。
- 暫存腳本放在 session scratchpad（不在 repo）。

### 調查結論

**範圍**：截止時間 2026-12-18 01:48:42Z 起到 2026-12-24 20:14Z（本次清查時），`debug-*.log` 共 35 個有內容的檔（一般 22 個，含截止前開始的 `debug-20261214-110742.log` 截止後部分；`.installer-quit.log` ×11、`.second-instance.log` ×2），合計約 11.2 萬行 / 13.4 MB；`bat-scripts.log` 與輪替檔 `bat-scripts-20261218-133559.log`（12-18 05:35 啟動時輪替）截止後 46,079 筆 JSON（全部可解析）。日誌時間為 UTC。
- **覆蓋**：12-18 以來的 debug 檔全部還在，沒有覆蓋缺口（檔與檔之間的空檔都是 BAT 沒開）。
- `Crashes\reports\`：最新 dump 仍是 11-04，**12-18 之後沒有新 dump**（`settings.dat` 12-24 寫入）。
- **金鑰與權杖**：所有範圍內日誌 `sk-ant-` **0** 筆、`batcap.` **0** 筆。

#### 1. 錯誤 / 例外 / 警告（`[ERROR]` / `[WARN]` 全部，加關鍵字掃描）

| 類別（模組 tag） | 次數 | 時間（UTC） | 判定 |
|---|---|---|---|
| `[ERROR] Failed to open <工作區A 路徑> in …\Code - Insiders.exe: Command failed …`（後接 VS Code 自己的 `DeprecationWarning` 與 stack） | 2 | 12-21 06:26:30、06:26:51（`0.8.4`） | **既有問題，已修**：BUG-286（T1171，`v0.8.5-pre.1` 起）。訊息沒有 `[open-in-editor]` tag = 修正前的版本；`0.8.5-pre.1` 起 `[open-in-editor] spawned …` 2 次（12-21 07:20）、失敗 0。 |
| `[ERROR] [PtyManager] Terminal Server died — attempting recovery... (reason=ipc-exit)` | 1 | 12-19 08:39:59 | **預期（關機）**：16 ms 後 `[session-end] reasons=shutdown ptys=1 … from-interrupted=1 result=written`，再 1 ms 後 T1089 說明行（`… came from this session end — … not a crash`）。 |
| `[ERROR] [Claude Code stderr] ⚠ claude.ai connectors are disabled because ANTHROPIC_API_KEY … takes precedence …` | 1 | 12-20 09:41:36 | **預期**：Claude 面板第一次用 API 模式（`[Claude] session=… creditMode=api`）時 claude CLI 的提示；`docs/agent-guide/api-credit-mode.md:208` 已寫明這行「代表正在用 key」。只因 stderr 一律記 ERROR。 |
| `[WARN] [agent-command] credit worker … creditMode=api refused: disabled` | 1 | 12-21 03:42:25 | **預期**：T1167 驗收期間（03:39 與 03:44 前後兩張都成功建立），Settings「自動判斷使用 API 額度」關閉時的拒絕；helper 同時 exit 14 `credit-unavailable`（見 8.）。 |

- 沒有：`uncaught` / `unhandled` / `[CRASH]` / `render-process-gone` / `child-process-gone` / `EPIPE` / `ECONNRESET` / `ENOENT` / `EPERM` / GPU 掉線 / `[BUG-129]` WARN / safeStorage 錯誤 / `claude_code_version_too_old`。
- **T1138〈改善計畫〉1、2 已生效**（T1142，`7a81339b`，12-18）：`Could not find the language` **0** 筆（T1138 53 筆）；`.second-instance.log` 2 個都是 `BetterAgentTerminal.exe --version`（12-18 07:08:00、07:08:06），執行中的 BAT 記 `second-instance: informational flag --version, no window opened`，**沒有開新視窗**。但仍有人執行 exe 查版本（2 次，可能是當時的塔台 / Worker），見〈改善計畫〉3。
- 仍在、判定預期：`[ct-overview] _tower-state.md summary ignored: YAML parse error: unknown escape sequence` 1 次（12-24 03:04:55），8 秒後 `summary error cleared`（CT 寫入中途被讀到，同 T1138）；`[notify-hold] atomic closed … cause=timeout` 4 次（T1138 7 次）；`[program-status] … no reply (win32 …)` 189 次（T0892 判定預期）。
- `[wsl-keepalive] restarting holder … (attempt 1/5)` 3 次：都在 Windows 關機當下（session end 結束了 WSL holder），預期。

#### 2. BUG-282 驗收 —— **無資料**

- 期間 `resumed dispatch … mode=session` **0** 筆、renderer `resume … → ok` **0** 筆：沒有從「被中斷的 agent 分頁」一鍵恢復過。
- 被中斷清單本期共 16 筆（12-19 08:39 recovery 1、12-19 23:58 關機 1、12-21 00:55 開機時間判斷 3、12-21 09:33 關機 4、12-22 13:22 關機 7），**16 / 16 都帶 session、`session=unknown` 0**，**16 筆全部 `removed … (dismissed)`**（使用者都按略過）。
- 結論：BUG-282 的情境（一鍵恢復後沒回報 SessionStart 就關機）本期沒有發生，留到下一次。附帶確認：一般分頁的 session 在升級接回（`[claude-session] kept restored` 每次 2–7 筆）與關機結束紀錄都正常保留。

#### 3. CT BUG-011 比對 —— **PASS**

| `bat-notify` exit 1 | 分界前（12-18 01:48:42Z → 06:32Z） | 分界後（06:32Z →） | T1138（8 天） |
|---|---|---|---|
| `ask-invalid-input`（stdin 不是 JSON） | 0 | **0** | 14 |
| `no-message` | 0 | **0** | 4 |

- 同期 `bat-notify question-ask ok` 46 次、`[tower-question] ask` 46 / `answer` 47（含截止前開的 1 題）、`expired` / `lost` / `not-polled` 0。CT 6.11.0 之後 Worker 問題全部一次送成功。

#### 4. 期間新功能相關紀錄

| 項目 | 觀察 | 判定 |
|---|---|---|
| **API 額度：金鑰外洩檢查** | 所有範圍內日誌 `sk-ant-` 0 筆；日誌只有 `[api-credit] configured` / `test ok`（12-20 08:24）與變數名稱 | **正常**（PLAN-078 原則 2） |
| API 額度分頁 / 面板（PLAN-078 W2～W5） | `[PtyManager] pty:create … creditMode=api` 10（分頁）＋ Worker 19；renderer `[credit-mode] add terminal=… ok=true` 8（其中 `snippet=api-tab` 2）、`add panel` 1；拒絕原因 `API_KEY_UNAVAILABLE` / `AUTH_TOKEN_INHERITED` / `API_MODE_LOCAL_ONLY` **0** | 正常，沒有被拒 |
| `--credit api` Worker（PLAN-079） | `credit worker … created=true` 19（12-21 03:39 → 12-24 17:32），exit 14 `credit-unavailable`（`disabled`）1；`bat-p-worker` `start` 19 / `key-source ok` 19 / `end` 19（exit 0 ×18、exit 1 ×1），工單結果 `DONE` 17、`BLOCKED` 1、`PENDING` 1；`api-cost` 回報 37 全部 `ok`；合計約 USD 39.9 | 正常。`PENDING` 那張是 12-21 03:44 預算 0.05 的測試：第 1 輪就花 0.28 → `budget-reached`（docs `api-credit-mode.md:545,548` 已寫明是軟上限） |
| 帳本（`[api-credit-ledger]`） | `recorded source=worker` 19、`calibrated` 1；寫入失敗 0 | 正常 |
| `bat-batch` | 12-20 dry-run 7、run 2（10 / 12 筆全部成功）、exit 2 一次（第一次 dry-run，8 秒後重下成功） | 預期（用法錯誤） |
| CT 讀檔（PLAN-077） | 超過上限（`TOO_LARGE` / limit）0；`[ct-read-cache]` 6,524 行（panel 3,901、inbox 2,623），最近一次執行裡 73% 是 `N unchanged, 0 read` | 功能正常；**這行是新的日誌量來源**，見 6. 與〈改善計畫〉1 |
| Codex 面板模型（BUG-287） | 本期沒有開 codex 分頁 / 面板（`codex` 只出現在啟動的 elevation 行） | **無資料** |
| `[notify-hold]` 原因分布 | `held` 28：Worker 通知 5（`draft` 3、`reading` 1、`question` 1）；待辦回答 23（`question` 14、`draft` 4、`menu-pending` 4、`queued` 1）。另 Worker 通知直接原子送出 `passed … (atomic)` 193 次。`menu esc` 44 行、`menu pending` 10、`swap-hold` on/off 各 8、多行回答 `lines≥2` 17 次 | 正常。`held` 比 T1138（199）少很多，主要是本期 Worker 通知多半碰到塔台空閒、直接原子送出 |
| `CHECKPOINT false-draft` / `multiline-unsupported` / `dropped` / `held-full` | 全部 0 | 正常 |
| `draft stale?` | 4（12-19 06:44、06:45、12-20 05:51、12-22 08:17） | 次數小，同 T1138（2），只記錄 |
| `single-key not answer` | 5：`reason=not-a-key` 4、`consumed-by=menu-esc` 1（12-18 16:08） | 同 T1138 量級，交 D908 一起看 |
| 長時間保留（> 5 分鐘） | **0**：28 筆 `held` 全部配對到送出，最長 38 秒（`question`），`release … heldFor` 最長 37 秒 | 正常 |
| `[notify-hold] reminder clicked … front=`（PLAN-067 加查） | `reminder shown` 0、`reminder clicked` 0、`front=` 0 | **無資料**（本期沒有草稿提醒） |
| 停頓診斷（T1100） | `[renderer-longtask] ~2781ms`（12-20 06:07:54，`0.8.4-pre.1`）、`~1190ms`（12-20 11:04:06，`0.8.4-pre.4`）；`[main-stall]` 0、`[git] slow` 0、`late pong` 0、睡眠喚醒 0 | **BUG-273 第一次有資料**（renderer 卡住、主行程沒卡）。兩筆前後的主行程日誌只有 helper 連線、縮圖 render、`[ct-read-cache] inbox orders: 557 / 573 unchanged`；第一筆前 0.3 s 有一個 Worker 通知因 `draft` 保留，第二筆前 0.9 s 是 `focus regain`。看不出原因，交塔台併入 BUG-273 |
| `connect-retry`（T1091） | 0；升級空檔內 `bat-hook report-hook failed CONNECT_FAILED` 5（12-20 13:14:51、12-21 03:28:42、03:29:03、06:06:38、12-22 06:25:44，都在 installer-quit 到新版接回之間，hook 設計上不重試） | 重試本期仍沒被觸發。12-22 那筆是 `session-start`，但同一分頁接回時 session 已由存檔還原成同一個值，沒有遺失 |
| `launch-suspect` / claude 資料夾信任提示（T1097） | 0；`wait-started` 164 全部 `started` | 本期沒有派到未信任的資料夾，無法驗證 |
| `front=` / 帶回視窗（T1107 / T1112） | 0 | 無資料 |
| 升級接回 PTY holder | 11 次全部 `[installer-quit] … PTY holder kept` → `N live PTYs on the PTY holder the installer kept — reconnecting without the Recovery prompt` → `[upgrade-interruption] reattached … reattached-ptys=7 / 2 / 2 / 2 / 5 / 6 / 5 / 4 / 5 / 5 / 5`、`ended-ptys=0 agent-tabs=0`；12-22 07:07 那次是 `same-version` | 正常。installer-quit → 新版第一行約 24–26 秒 |
| hello 協商 | 11 次 `TCP connected to Terminal Server … (protocol 1, …)`，失敗 / 不相容 / 換新 0 | 正常 |
| 孤兒清理與關機判斷 | 4 次：`evidence=session-end` 3（12-19 23:58 1 PTY、12-21 09:33 4、12-22 13:22 7）、`evidence=boot-time` 1（12-21 00:55，4 PTY —— 12-20 18:27 使用者選「保留 server」結束 BAT，之後重開機）；都 `notice shown` | 正常（T1046 兩條路都走到） |
| 塔台宣告還原（T0949 / T1025） | `restored … (Terminal Server PTY list)` 43（`yolo` 32、`on` 11）；關機後 `not restored (not-running …)` 15；每次接回 `window loaded … Tower declaration(s)` 11 | 正常 |
| 接回的 Worker preset（T1068）／重建 Worker（`[panel-dispatch]`） | `[worker-launch] restored … preset=claude-cli mode=yolo` 5；`created=false (unchanged: PTY still running …)` 5 | 正常 |
| heartbeat / recovery（非關機） | `late pong` / re-fork 0；使用者結束時 `IPC exit during shutdown — skip re-fork` 5、`TCP close during shutdown` 1 | 正常 |
| 塔台自動換新對話（T1053） | 走完 8 次（`reason=completed`），`stalled` / `failed` / `user-input` 0 | 正常 |
| `[close-worker]` | `→ scheduled` 157、`→ close requested` 157（等安靜 14）、取消 0、失敗 0、`NOT_FOUND` 1（12-24 02:25，重送）、`ownership from the saved tab` 5 | 預期 |
| `[helper-query]` | `NOT_OWNER` 0；worktree 狀態 13 次全部 OK | 正常 |
| worktree 隔離派工 | `[ct-worktree] … created` 28，`WORKTREE_FAILED` 0 | 正常 |
| hooks 狀態 | `ok:injected` 68、`none:not-launched-by-bat` 43（接回時）、`none:no-report` 1（12-19 關機 recovery） | 預期 |
| Worker／塔台提示（T1057） | `[worker-alert]` 211 行（12-24 03:25 起：`towerReply` 107、`complete` 43、`question` 2、`armed yolo` 45），全部 `notify=true` | 使用者在 12-24 開啟的功能，正常；見 6. |

#### 5. 版本與啟動

| debug 檔 | 啟動（UTC） | 版本 | 啟動方式 | 結束方式 |
|---|---|---|---|---|
| `20261214-110742` | 12-14 03:07 | `0.8.3` | （T1138 已列） | 安裝程式（holder 保留 7，12-18 05:35） |
| `20261218-133559` | 12-18 05:35 | `0.8.4-pre.1` | 接回 7 | 使用者結束（06:58，`stopTerminalServer=true`） |
| `20261218-150125` | 07:01 | `pre.1` | 全新啟動 | 使用者結束（19:13） |
| `20261219-102657` | 12-19 02:26 | `pre.1` | 全新啟動 | 使用者結束（04:27） |
| `20261219-143652` | 06:36 | `pre.1` | 全新啟動 | **Windows 關機**（08:39，recovery 先發生，`from-interrupted=1`，有說明行） |
| `20261220-075835` | 12-19 23:58 | `pre.1` | 關機紀錄＋孤兒清理（1 PTY / 1 agent） | 使用者結束（12-20 00:38） |
| `20261220-131632` | 12-20 05:16 | `pre.1` | 全新啟動 | 安裝程式（08:15） |
| `20261220-162143` | 08:21 | `pre.2` | 接回 2 | 安裝程式（09:39） |
| `20261220-174004` | 09:40 | `pre.3` | 接回 2 | 安裝程式（10:36） |
| `20261220-183659` | 10:36 | `pre.4` | 接回 2 | 安裝程式（13:14） |
| `20261220-211452` | 13:14 | `pre.5` | 接回 5 | 使用者結束（18:27，**`stopTerminalServer=false`**，holder 留著） |
| `20261221-085555` | 12-21 00:55 | `pre.5` | 孤兒清理（4 PTY / 3 agent，`evidence=boot-time`） | 安裝程式（03:28） |
| `20261221-112906` | 03:29 | `pre.6` | 接回 6 | 安裝程式（06:06） |
| `20261221-140640` | 06:06 | `0.8.4` | 接回 5 | 安裝程式（07:20） |
| `20261221-152034` | 07:20 | `0.8.5-pre.1` | 接回 4 | **Windows 關機**（07:33，`ptys=4 claude-sessions=4`） |
| `20261221-173315` | 09:33 | `pre.1` | 關機紀錄（4 / 4） | 使用者結束（12:20） |
| `20261222-104505` | 12-22 02:45 | `pre.1` | 全新啟動 | 安裝程式（04:32） |
| `20261222-123228` | 04:32 | `pre.2` | 接回 5 | 安裝程式（06:25） |
| `20261222-142607` | 06:26 | `pre.3` | 接回 5 | 安裝程式（07:06，**同版重裝**） |
| `20261222-150710` | 07:07 | `pre.3` | 接回 5（`same-version`） | **Windows 關機**（08:27，`ptys=7 claude-sessions=7`） |
| `20261222-212246` | 13:22 | `pre.3` | 關機紀錄（7 / 7） | 使用者結束（14:23） |
| `20261224-094303` | 12-24 01:43 | `pre.3` | 全新啟動 | 執行中（約 18.5 小時） |

- 合計：安裝程式 **11 次**（10 次升級＋1 次同版重裝，全部接回成功；工單估計約 10 次）、Windows 關機 3 次＋關著時重開機 1 次、使用者結束 7 次（其中 1 次保留 server）、當機 0 次。11 個 `.installer-quit.log` 都是 4 行 `second instance: handed off to the running BAT, skipping startup`。
- 全新啟動的版本以下一次的 `record found: version=` 推回（日誌啟動時不印版本，見〈改善計畫〉4）。

#### 6. 日誌量

整期約 11.2 萬行 / 13.4 MB；本期最長的一次執行 `debug-20261224-094303.log`（18.4 小時、13–14 分頁）44,597 行 / 5.29 MB，**約 6.9 MB / 天**（T1138 約 3 MB / 天）。

| 模組 tag（整期） | 行數 | 行數占比 | 位元組 | 位元組占比 |
|---|---|---|---|---|
| `[RemoteServer]`（`Helper authenticated` / `disconnected` 成對） | 47,641 | 42.7% | 5,928,226 | 44.3% |
| `RENDERER/[render]`（其中 `Thumbnail render` 30,308 行） | 36,562 | 32.7% | 3,867,822 | 28.9% |
| `RENDERER/[ct-read-cache]`（**新**，T1141） | 6,524 | 5.8% | 622,378 | 4.7% |
| `[attention]` | 1,976 | 1.8% | 238,442 | 1.8% |
| `[turn]` | 1,756 | 1.6% | 201,748 | 1.5% |
| `[notify-hold]` | 1,372 | 1.2% | 192,061 | 1.4% |
| `RENDERER/[resize]` | 1,330 | 1.2% | 167,939 | 1.3% |
| `[remote]` | 1,300 | 1.2% | 255,515 | 1.9% |
| `RENDERER/[terminal-submit]` | 924 | 0.8% | 175,710 | 1.3% |
| `RENDERER/[statusline-render]` | 849 | 0.8% | 94,239 | 0.7% |

- 前兩名合計 **75%**（T1138 89%）：占比下降是因為多了 `[ct-read-cache]`，但**絕對量變大**。最近一次執行每天約 2.6 萬行 helper 連線（T1138 約 1 萬行 / 天）：同期 `bat-hook` 9,652 次（`post-tool-batch` 90%），約每天 1.26 萬次 hook（T1138 約 4,200 次 / 天），也就是 Worker 工作量約 3 倍；hook 耗時 p50 6 ms、p99 11 ms、最大 94 ms、≥ 1 s 0。`Thumbnail render` 每天約 1.65 萬行，與 T1138 同級。
- `[ct-read-cache]` 最近一次執行 3,944 行中 2,876 行（73%）是 `… unchanged, 0 read`（`src/components/ControlTowerPanel.tsx:702`、`src/components/inbox/InboxDataSource.tsx:118` 每次重讀都記一行）。
- T1138〈改善計畫〉5（helper auth＋縮圖降噪）尚未處理，見〈改善計畫〉1。

#### 7. 記憶體

**目前 BAT 各程序（唯讀，2026-12-25 04:08:00 → 04:12:14 → 04:14:13 本地，3 次取樣；本次執行約 18.5 小時，holder 子程序 shell 14 → 13）**：

| 程序 | 取樣範圍（WS / Private MB） | Peak WS | 執行緒 / handle | T1138（94.5 h、10–11 分頁） |
|---|---|---|---|---|
| 主行程 | 215–224 / **134–143** | 235.6 | 44–46 / **1,838–1,842** | 199–216 / 136–154，handle 1,089 |
| renderer | 547–575 / **495–522** | 600.9 | 35 / 483 | 671–734 / 615–677 |
| GPU | 271–273 / 950–1,013 | 486.9 | 39–40 / 676–680 | 188–191 / 935–1,018 |
| network utility | 51.1 / 11.8 | 51.2 | 17 / 325 | 51.0 / 11.8 |
| audio utility（語音，12-24 11:28 起） | 99.9 / 10.3 | 99.9 | 12–13 / 297–301 | （上期沒有） |
| crashpad | 42.1 / 9.1 | 42.1 | 6–7 / 176 | 41.9 / 8.9–9.0 |
| holder | 101–103 / **70–72** | 107.8 | 23–24 / 565–583 | 133 / 104 |
| holder 子程序 | `bash.exe` ×14 → ×13、`conhost.exe` ×14 → ×13，WS 合計 195–210 MB | | | ×11 → ×10，151–166 MB |

- **renderer**（T1138〈改善計畫〉6 的對照）：13–14 分頁 495–522 MB，**低於** T1138 的 7 分頁 340–440 / 8 分頁 485–563 MB 換算的每分頁值（本次約 37 MB / 分頁，上期 55–76）。不過本次只跑 18.5 小時，T1138 是 94 小時，同一次執行超過 4 天的比較要等下次。
- **主行程 handle 1,838–1,842**，比 T1138（94 小時後 1,089）多約 750；6 分鐘內（期間約 100 次 helper 連線）沒有變動，不像每次連線漏一個。可能跟分頁數（14 vs 10）、工作區與監看數有關，但目前沒有啟動時的基準值，**列再觀察**（〈改善計畫〉2）。Private 134–143 MB 與上期同級。
- holder 每分頁約 5 MB（上期約 10 MB；本次 holder 才跑 18 小時）。
- T1092 的每小時 CSV 已移除，本期沒有長期斜率。

#### 8. `bat-scripts.log`（含輪替檔，截止後 46,079 筆）

| 類別 | 次數 | 時間（UTC） | 判定 |
|---|---|---|---|
| 派工 | `terminal-created` 164；`wait-started` 164 全部 `started` | | 正常（`LAUNCH_UNCONFIRMED` / `RECOVERY_PENDING` / `WORKTREE_FAILED` 0） |
| `bat-notify` exit 1（`ask-invalid-input` / `no-message`） | 0 / 0 | | 見 3.（CT BUG-011 PASS） |
| `bat-terminal` exit 1 `close-worker-without-notify-id` | **5** | 12-18 02:27、12-19 02:57、07:01、12-20 13:51、12-21 04:42 | 預期（呼叫端漏帶 `--notify-id`，之後都重送成功），但比 T1138（1 次）多，見〈改善計畫〉3 |
| `bat-terminal` exit 1 `answer-without-notify-id` / `invalid-choice` | 各 1 | 12-18 01:48:58、08:42:59 | 預期：呼叫端用法錯誤 |
| `bat-terminal` exit 3 `close-worker-NOT_FOUND` | 1 | 12-24 02:25:25 | 預期：重送 |
| `bat-terminal` exit 14 `credit-unavailable`（`disabled`） | 1 | 12-21 03:42:25 | 預期（見 1.） |
| `bat-p-worker` exit 2 `usage` | 1 | 12-21 01:54:13 | 預期：PLAN-079 W2 開發期間手動執行的用法錯誤（第一張 API Worker 在 03:39） |
| `bat-batch` `error` code 2 | 1 | 12-20 10:00:48 | 預期：8 秒後重下成功 |
| `bat-hook report-hook failed CONNECT_FAILED` | 5 | 見 4. | 預期：升級空檔（T1138 2 次） |
| `connect-retry` / `held-full` / `ALREADY_SCHEDULED` / `NOT_ELIGIBLE` / `DISABLED` / `NOT_OWNER` | 0 | | — |
| 其他成功 | `bat-notify` exit 0 207（`question-ask` 46）；`--answer` 47、`--set-role` 53、`new-conversation` 8、`worktree-status` 13、`close-worker` 157；`bat-mcp tool-call` 362 | | 正常 |

#### 9. GitHub Actions（2026-12-18 之後）

- **失敗 run：0**。期間共 24 個 run 全部 `success`：Pages ×13、Pre-Release ×9、Release ×1（50734730636，`v0.8.4`）、Tests ×1（`workflow_dispatch`）。
- 本機負載下逾時的 4 個測試在 CI（Release run 的 `tests / unit-tests`，693 檔通過、2 跳過，12,236 測試，271 s）：`headless-blocked-state-e2e.test.ts` 17.0 s、`headless-terminal-query-e2e.test.ts` 5.1 s、`headless-terminal.test.ts` 0.7 s、`shared-conout.test.ts` 1.0 s（1 skipped）、`docker-bundle-volume.test.ts` 0.26 s，`timed out` 0 行，與 T1138 同級。**CI 沒出現偶發**；CI 只在 Linux 跑，Windows 本機負載下的逾時在 CI 看不到（同 T1138）。

### 改善計畫
（依影響排序，每項一個建議；本期沒有中以上影響的新問題）

1. **日誌降噪（低；T1138〈改善計畫〉5 延續＋1 個新來源）**：日誌量變成約 6.9 MB / 天（上期 3 MB），主要是 helper 連線兩行（43%，量跟 hook 數成正比，本期 hook 約 3 倍）與縮圖 render（33%）。建議一張小單一起處理：(a) `[RemoteServer] Helper authenticated / disconnected` 對 `report-hook` 的連線不記（`bat-scripts.log` 已有每筆 hook）；(b) `Thumbnail render` 改每 1,000 次記一行；(c) **新**：`[ct-read-cache] … unchanged, 0 read` 不記，只在 `read > 0` 時記（`ControlTowerPanel.tsx:702`、`InboxDataSource.tsx:118`），可去掉這類 73%。三項合計約可讓日誌小 8 成。
2. **再觀察（不開單）**：(a) 主行程 handle 1,840（18.5 小時、14 分頁）比上期 1,089（94 小時、10 分頁）高，短時間內不動；下次清查在差不多的執行時間與分頁數時再取一次，若同條件下明顯更高或隨時間上升，再查監看 / socket。(b) renderer 每分頁值比上期低，但本次執行只有 18.5 小時；同一次執行超過 4 天時再和本期（13–14 分頁 495–522 MB）比。(c) BUG-273：本期第一次有停頓資料（renderer 1.2 s / 2.8 s，主行程沒卡），交塔台併入 BUG-273；之後若再出現，可考慮讓 `[renderer-longtask]` 附上當下可見的面板（例如待辦 / 指揮塔是否開著、工單數），方便判斷是哪個畫面在算。
3. **給 CT 的提醒（非 BAT 問題）**：`--close-worker` 漏帶 `--notify-id` 5 次（T1138 1 次），`--answer` 漏帶 1 次、`--answer` 不合法 choice 1 次，之後都重送成功；`BetterAgentTerminal.exe --version` 仍被執行 2 次（現在不開視窗了，但查不到版本）。建議 CT 在 `--close-worker` / `--answer` 的範本命令一律帶 `--notify-id "$BAT_TERMINAL_ID"`，並註明查已安裝版本讀 `resources/package.json` 或 `bat-terminal.mjs --version`。
4. **啟動時記一行版本（小修，低）**：日誌在全新啟動（非升級、非關機後）時不會印出 app 版本，本次 6 個全新啟動的檔都要從下一個檔的 `record found: version=` 推回。建議 `[startup] Debug logging started` 那行或其後加 `version=<app.getVersion()>`。
5. **無資料、下次再看**：BUG-282（沒有一鍵恢復）、Codex 面板模型提示（BUG-287，沒開 codex）、T1091 重試、T1097 信任提示、T1107 / T1112 帶回視窗與 `reminder clicked … front=`（沒有草稿提醒）。

### 遭遇問題
- 記憶體只有本次 3 筆取樣，沒有長期 CSV（T1092 已移除），handle 與 renderer 的趨勢無法判斷，只能列再觀察。
- 全新啟動的版本號要由下一個檔推回（見〈改善計畫〉4）。
- 本單是唯讀研究，沒有建置 / 測試關卡；沒有產品 commit。

### 回報時間
2026-12-25T04:14:59+08:00

---
schema_version: 1
schema_kind: workorder
id: T1179
title: "研究：每週日誌清查（PLAN-067 第 5 次）：2026-12-18 之後的 BAT 日誌、記憶體、CI 失敗紀錄（唯讀）；BUG-282 驗收、CT BUG-011 比對"
type: research
status: IN_PROGRESS
repo: better-agent-terminal
project: maintenance
priority: P2
sizing: S
created_at: "2026-12-25T04:06:14+08:00"
started_at: "2026-12-25T04:07:24+08:00"
updated_at: "2026-12-25T04:07:24+08:00"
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

（Worker 填寫）

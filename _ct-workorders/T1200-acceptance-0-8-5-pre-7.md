---
schema_version: 1
schema_kind: workorder
id: T1200
title: "`v0.8.5-pre.7` 安裝版自動化驗收（A-68）：BUG-289（畫面沒回應的記錄與「重新載入視窗（終端保留）」）、BUG-290（卡住期間派工 / `--close-worker` 的分頁事件在重新載入後補送）"
type: verification
status: DONE
created_at: "2027-01-02T14:45:00+08:00"
started_at: "2027-01-02T14:46:31+08:00"
updated_at: "2027-01-02T14:56:11+08:00"
completed_at: "2027-01-02T14:56:11+08:00"
session_ids:
  - "d6f9af79-ef47-40fb-b77f-7a45827db6ca"
repo: better-agent-terminal
priority: P2
sizing: M
isolation: worktree
depends_on:
  - T1196
  - T1198
related:
  - "A-68（D1143）：使用者「A-68：完成」；塔台已核對安裝版 `BetterAgentTerminal.exe` 與 `bat-terminal.mjs --version` 都是 `0.8.5-pre.7`"
  - "BUG-289（FIXED：T1196，`electron/renderer-unresponsive.ts`）；BUG-290（FIXED：T1198，`electron/pending-tab-events.ts`）；兩者經 T1197 / `369c181b` 進 main，隨 `v0.8.5-pre.7` 發佈（D1141）"
  - "既有 spec：`e2e/t1196-renderer-unresponsive.spec.ts`、`e2e/t1198-resend-pending-tab-events.spec.ts`（開發版驗證用；替身做法見 T1196 回報區〈驗證〉：Playwright 接 CDP 時 Chromium 不發 `unresponsive`，先確認 renderer 真的卡住再由主行程 `emit('unresponsive')`）；安裝版寫法範本 `e2e/t1189-acceptance-pre6.spec.ts`、`e2e/fixtures/installed-version.ts`"
  - "CLAUDE.md「Logging」（畫面沒有回應 T1196）、「Worker 分頁回收」（沒處理的分頁事件 T1198）、「Recovery 提示期間的 `pty:create`」各節；`docs/agent-guide/renderer-unresponsive.md`"
affects_files:
  - e2e/t1200-acceptance-pre7.spec.ts
  - _ct-workorders/T1200-acceptance-0-8-5-pre-7.md
renew_count: 0
worker_question_timeout: 30
interaction:
  mode_hint: yolo
  interactive: false
  intervention_type: context-dependent
memory_overrides:
  - "🔴 只新增一個 spec `e2e/t1200-acceptance-pre7.spec.ts`（照 `t1189` 的安裝版寫法，情境做法可沿用 `t1196` / `t1198` 的替身與步驟），不改任何產品程式或其他測試檔。spec 本身有問題就修 spec；發現產品問題 → 不修，回報區寫證據、標 PARTIAL，由塔台開 BUG。"
  - "🔴 驗收的是**已安裝**的 `C:\\Program Files\\BetterAgentTerminal`（`0.8.5-pre.7`）：`BAT_E2E_EXECUTABLE` 指向安裝版 exe、`BAT_E2E_EXPECT_VERSION=0.8.5-pre.7`。spec 以隔離 runtime 起實例（自己的 userData / runtime 名稱 `e2e-t1200`），🔴 不碰使用者正在用的 BAT（不關、不重開、不改它的 settings / 工作區 / Terminal Server）、不重裝。結束後確認沒有 `*t1200*` runtime 目錄與 `--runtime=e2e-t1200` 程序殘留。"
  - "情境 A（BUG-289，T1196）：有存活 PTY 的分頁，讓 renderer 真的卡住（確認 `executeJavaScript('1')` 數秒內不回）→ 觸發 `unresponsive`（替身同 T1196）→ 日誌有 `[renderer-unresponsive] start`，約 5 s 後出現提示；選「重新載入視窗（終端保留）」→ renderer 換新程序、Recovery 選「恢復 session」後分頁接回**同一個** PTY（registry 的 shell pid 不變、寫入 `echo` 有輸出），日誌有 `end … choice=reload`。"
  - "情境 B（BUG-289，不回歸）：同樣卡住後選「繼續等待」→ 不重載、renderer 恢復後（結束忙迴圈）畫面照常、日誌 `end` 行的 choice 為等待；沒卡住的視窗不出現提示。"
  - "情境 C（BUG-290，T1198）：renderer 卡住期間由塔台分頁以隔離實例的 helper 派一個 Worker（可用 `--skill` 以外、不需真模型的方式，例如 T1198 spec 的做法），並對另一個既有 Worker 分頁送 `--close-worker`；之後重新載入視窗 → 派的分頁出現且接著同一個 shell、被關的分頁已關、兩者都進存檔（`workspace` 存檔可讀到）。"
  - "執行：無真模型（不需要 claude / codex 回合）；先跑一次全部，失敗的情境查清原因再跑一次；最後在 commit 後再跑一次確認 `validated_sha` = `head_sha`。結果逐情境寫 PASS / FAIL / PARTIAL 與證據（日誌行已去識別、截圖留在 temp 不 commit）。worktree 沒有 `node_modules` 時以 junction 指到主 checkout，收尾移除。"
  - "🔴 公開 repo（D176）：spec、回報區不寫家目錄路徑、客戶名、key、權杖；temp 路徑寫 `<temp>`。yolo：問題依 ct-exec § Questions For Tower 問塔台。Git：只 commit `affects_files` 列的檔；不 push。"
---

# T1200 — `v0.8.5-pre.7` 安裝版自動化驗收（A-68）

## 元資料

- **工單編號**：T1200
- **類型**：verification
- **狀態**：DONE
- **優先級**：P2
- **建立時間**：2027-01-02 14:45 (UTC+8)

## 背景

`v0.8.5-pre.7` 已發佈並由使用者安裝（A-68）。本版含 BUG-289（畫面沒回應時記錄並提示重新載入視窗、終端保留，T1196）與 BUG-290（renderer 沒處理的分頁事件在視窗就緒時補送，T1198）。兩張 BUG 都是 FIXED，需要安裝版驗收後才能 CLOSED。

## 任務

1. 寫 `e2e/t1200-acceptance-pre7.spec.ts`，涵蓋 memory_overrides 情境 A～C。
2. 對安裝版執行（memory_overrides 第 2、6 點）。
3. 回報區逐情境寫結果與證據；確認沒有殘留程序與 runtime 目錄。

## 驗收條件

- A～C 各有 PASS / FAIL / PARTIAL 與證據；A、B 全 PASS → BUG-289 驗收通過；C PASS → BUG-290 驗收通過。
- 沒有改產品程式；使用者正在用的 BAT 沒被動到；沒有殘留。

---

## 回報區

> 以下由 sub-session 填寫，請勿在指揮塔 session 中編輯

### 完成狀態

- **狀態**：DONE
- **結論**：A、B 全 PASS → BUG-289 驗收通過；C PASS → BUG-290 驗收通過（安裝版 `0.8.5-pre.7`）
- **session_id**：d6f9af79-ef47-40fb-b77f-7a45827db6ca

### 結果摘要

| 情境 | 結果 | 一句話 |
|---|---|---|
| V 版號 | PASS | `app.getVersion()` = `0.8.5-pre.7`（`BAT_E2E_EXPECT_VERSION`）；安裝版 helper `bat-terminal.mjs --version` = `v0.8.5-pre.7` |
| B0 沒卡住不提示 | PASS | 閒置 8 s 沒有任何 `[renderer-unresponsive]` 行、沒有對話框；不到 5 s 的 hang（`unresponsive` 1 s 後 `responsive`）只有 `start` / `end`，沒有 `prompt`、沒有對話框 |
| B 繼續等待 | PASS | 真的卡住 → 5.0 s 後出現對話框 →「繼續等待」→ `choice=wait`、沒有 reload；忙迴圈結束後 `end … prompted=yes choice=wait`；同一個 renderer 程序、分頁回應 `echo`、沒有 Recovery 提示、沒有第二次提示 |
| A 重新載入視窗 | PASS | 真的卡住 → 5.0 s 後對話框 →「重新載入視窗（終端保留）」→ `reload … shared=0`、`end … reason=gone prompted=yes choice=reload`；新 renderer 程序；Recovery「恢復 session」→ 同一個 PTY（registry shell pid 不變、`pty:create SKIP (idempotent)`、`echo` 有輸出） |
| C 卡住期間派工 / `--close-worker` | PASS | 卡住期間安裝版 helper 派 W2、對 W1 送 `--close-worker`（都 exit 0、存檔不變）→ 重新載入 → `[pending-tab-events] resend created=1 close=1`；W2 分頁出現、進存檔、同一個 shell；W1 從存檔消失、PTY 結束 |

執行三次：第 1 次 C PASS、B0／B／A 因 **spec 的問題** FAIL（見〈遭遇問題〉），修 spec 後第 2 次全 PASS；commit 後第 3 次全 PASS（`validated_sha` = `head_sha`）。沒有發現產品問題。

### 驗證證據

執行方式：`BAT_E2E_EXECUTABLE="C:/Program Files/BetterAgentTerminal/BetterAgentTerminal.exe" BAT_E2E_EXPECT_VERSION=0.8.5-pre.7 npx playwright test e2e/t1200-acceptance-pre7.spec.ts`（worktree 的 `node_modules` 以 junction 指到主 checkout，收尾已移除）。

| 次 | 時間 | HEAD | 結果 |
|---|---|---|---|
| 1 | 14:49:52 → 14:51:22 | 修前（未 commit） | 1 failed（test 1：B0／B／A FAIL，spec 問題）、1 passed（C） |
| 2 | 14:51:53 → 14:53:26 | 修後（未 commit） | 2 passed |
| 3 | 14:53:38 → 14:55:11 | `13f6046c` | 2 passed（V、B0、B、A、C 全 PASS） |

替身（與 T1196 / T1198 相同，spec 檔頭有說明）：Playwright 接 CDP 時 Chromium 不發 `unresponsive` / `responsive`，所以先確認 renderer 真的卡住（`executeJavaScript('1')` 3 s 內不回：三次都是 `stuck`）再由主行程 `emit('unresponsive')`；B 在忙迴圈結束、renderer 回應後等 3 s，Chromium 沒發 `responsive`（日誌記為「emitted by main (stand-in)」）才由主行程補發。原生對話框點不到：只替換 T1196 對話框（第一鈕符合「重新載入視窗」），其他對話框照原本。對話框文字（第 3 次實測）：message「畫面沒有回應」、buttons `["重新載入視窗（終端保留）","繼續等待"]`、帶 `AbortSignal`。

第 3 次的日誌（時間與等級已去掉；這些行只有種類、id、毫秒）：

- B0：閒置 8 s `[]`；短 hang `["[renderer-unresponsive] start window=main#1","[renderer-unresponsive] end window=main#1 durationMs=<約 1010>"]`，之後 7 s 對話框 0 個
- B（第 2 次原文，第 3 次同形）：`start window=main#1` → `prompt window=main#1 afterMs=5012` → `choice=wait window=main#1` → `end window=main#1 durationMs=25011 prompted=yes choice=wait`；對話框距 `unresponsive` 5013 ms（第 3 次 5000 ms）；renderer 程序前後相同；之後 7 s 對話框仍只有 1 個
- A：`start` → `prompt afterMs=5015` → `choice=reload` → `reload window=main#1 shared=0` → `end durationMs=5098 reason=gone prompted=yes choice=reload` → `reloaded webContents#1 via=gone`；對話框距 `unresponsive` 5011 ms（第 3 次）；hold 行 `[BUG-146] pty:create held (reload: probing the Terminal Server for live PTYs)` → `pty:create id=e2e-t1200-shell held until the Recovery prompt is answered` → `pty:create released (Terminal Server PTY list): 1 held create(s) [e2e-t1200-shell]`；Recovery 提示「偵測到上次的終端 session … 有 1 個終端存活」、主鈕「恢復 session」；接回後 1 個分頁、registry shell pid 不變、`echo T1200ARELOAD` 出現在 buffer
- C：`--close-worker T9301 --notify-id <Tower>` exit 0（`✓ Worker close scheduled … (in 0 ms)`）；卡住期間 W2 在 registry、未存檔，W1 仍存檔、PTY 活著；重載後 `[pending-tab-events] resend created=1 close=1 window=webContents#1 (created:<W2 前 8 碼>/T9302,close:<W1 前 8 碼>/T9301)` → `confirmed created id=<W2> workorder=T9302 by=saved` → `confirmed close id=<W1> workorder=T9301 by=pty-ended`；存檔 = `["Tower","W2"]`；畫面 2 個分頁；W2 shell pid 不變、buffer 有 `t1200 worker ran: /ct-exec T9302` 與 `echo` 輸出；W1 registry 已無

截圖與 `t1200-results.json` 在 `<temp>/bat-t1200-shots/0.8.5-pre.7-20270102-145339/`（第 3 次；不 commit）：`b1-after-wait.png`、`a0-before.png`、`a1-recovery-prompt.png`、`a2-after-restore.png`、`c0-w1.png`、`c1-recovery-prompt.png`、`c2-after-reload.png`（A／C 重載後的截圖由主行程 `capturePage` 取得）。

### 隔離與殘留

- 每個 test 各自的 runtime（`--runtime=e2e-t1200-<ts>` / `e2e-t1200-c-<ts>`）、自己的 userData、自己的 remote port，繼承的 `BAT_*` / `CT_*` 已去掉；helper 只連隔離實例的 RemoteServer，helper 日誌寫在 temp。
- 使用者的 BAT：三次執行都是「6 個程序，之後 6 個仍在執行（untouched）」；沒有關、重開、改設定 / 工作區 / Terminal Server，沒有重裝。
- 結束後（spec 與收尾獨立再查一次，14:55:18）：`*e2e-t1200*` 程序 0、`<appData>` 下 `*t1200*` 目錄 0、`<temp>/bat-e2e-t1200-*` 0；每個實例 main、Terminal Server、shell 都已結束（`shells alive 0/1`、`0/2`）。
- worktree：`node_modules` junction 已移除（主 checkout 的 `node_modules` 仍在）、playwright 的 `e2e-results/` 已刪，`git status --porcelain --ignored` 為空。

### 修改的檔案

- `e2e/t1200-acceptance-pre7.spec.ts`（新增）：V、B0、B、A（test 1）與 C（test 2）；沿用 `t1189` 的安裝版寫法（版號、使用者 BAT 程序前後比對、殘留檢查、`t1200-results.json`）與 `t1196` / `t1198` 的替身；C 使用安裝版 `resources/scripts/bat-terminal.mjs`（原始碼版則用 repo 的）。
- 沒有改產品程式或其他測試檔。

### 遭遇問題

- 第 1 次 B0／B／A FAIL 是 spec 的問題：`debugLog()` 切行後最後一個元素是空字串，`slice(<先前長度>)` 會漏掉之後寫入的第一行（這三個情境的第一行剛好都是 `start`）。改成丟掉空行後 PASS。`t1189` 的同名函式有同樣寫法（該 spec 的判斷沒有依賴第一行，所以沒出事）；依工單範圍不改它，列為後續可選。

### 互動紀錄

- [14:46] 開工（`CT_MODE=yolo`、`CT_INTERACTIVE=0`、`CT_RUN_MODE` 未設）；沒有提問。

### 落點檢查

- PASS。C-0：`repo` = `better-agent-terminal`，`basename "$CT_HOME"` = `better-agent-terminal`；C-1：工單在 `$CT_HOME/_ct-workorders/` 下；C-3：`e2e/` 存在；C-2：工單沒有 `branch` 欄位。
- `CT_HOME` 已設定（worktree），`CT_WORKTREE_BRANCH` = `ct/T1200`；`BAT_WORKSPACE_ID` = `8f9f46c0-94d8-40b7-88b4-731e5fd88bbf`（只記錄）。

### 後續建議

- 塔台：BUG-289、BUG-290 可依本單改 CLOSED（驗證依據：安裝版 `0.8.5-pre.7` ＋ T1200）。
- 可選：`e2e/t1189-acceptance-pre6.spec.ts` 的 `debugLog()` 同樣保留尾端空字串，之後改它時一併去掉空行。

### Commit

- `branch`：`ct/T1200`
- `base_sha`：`259e514b29b2bf14ec32cd7ba90621a69bc427e1`
- `validated_sha`：`13f6046c73a26704b2e31ff9074f803592745168`（第 3 次執行時的 HEAD）
- `head_sha`：`13f6046c73a26704b2e31ff9074f803592745168`
- 產品 commit：`13f6046c` test(e2e): T1200 installed-build acceptance for v0.8.5-pre.7 (BUG-289 / BUG-290)（只含 spec）
- 工單 commit：在主 checkout（`chore: T1200 start (ct)` `cb3b662b`＋收尾 commit）；沒有 push。

### 回報時間

- 2027-01-02T14:55:25+08:00

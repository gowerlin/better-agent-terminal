---
schema_version: 1
schema_kind: workorder
id: T1189
title: "`v0.8.5-pre.6` 安裝版自動化驗收（A-65）：BUG-288（iframe 不觸發 hold、View→Reload 仍提示、換頁中止後放行）、指揮塔切換工作區（不殘留、快照、↻）、設定分頁列固定"
type: verification
status: DONE
created_at: "2026-12-27T21:00:00+08:00"
started_at: "2026-12-27T21:01:18+08:00"
updated_at: "2026-12-27T21:11:02+08:00"
completed_at: "2026-12-27T21:11:02+08:00"
repo: better-agent-terminal
priority: P2
sizing: M
isolation: worktree
depends_on:
  - T1185
  - T1187
related:
  - "A-65（D1114）：使用者「A-65：完成」；塔台已核對安裝版 `BetterAgentTerminal.exe` FileVersion 與 `bat-terminal.mjs --version` 都是 `0.8.5-pre.6`"
  - "BUG-288（FIXED：T1182 `0190df8c`、T1185 經 T1188 `ad867ce7`）；T1186（`a7cb2536`）、T1187（`28bd9c6e`）；T1184（`3ea3c637`）"
  - "既有 spec 範本：`e2e/t1175-acceptance-pre2-models.spec.ts`（`BAT_E2E_EXECUTABLE` / `BAT_E2E_EXPECT_VERSION` 用法、隔離 runtime、`e2e/fixtures/installed-version.ts`）；`e2e/t0572-new-pty-initial-size.spec.ts`"
  - "CLAUDE.md「Recovery 提示期間的 `pty:create`」「指揮塔總覽」節；`docs/agent-guide/recovery-create-hold.md`、`docs/agent-guide/ct-tower-overview.md`"
affects_files:
  - e2e/t1189-acceptance-pre6.spec.ts
  - _ct-workorders/T1189-acceptance-0-8-5-pre-6.md
session_ids:
  - "1068149b-7bba-4b9c-a0e4-e43e91cdc7fb"
renew_count: 0
worker_question_timeout: 30
interaction:
  mode_hint: yolo
  interactive: false
  intervention_type: context-dependent
memory_overrides:
  - "🔴 只新增一個 spec `e2e/t1189-acceptance-pre6.spec.ts`（照 `t1175` 的寫法與 fixture），不改任何產品程式或其他測試檔。spec 本身有問題就修 spec；發現產品問題 → 不修，回報區寫證據、標 PARTIAL，由塔台開 BUG。"
  - "🔴 驗收的是**已安裝**的 `C:\\Program Files\\BetterAgentTerminal`（`0.8.5-pre.6`）：`BAT_E2E_EXECUTABLE` 指向安裝版 exe、`BAT_E2E_EXPECT_VERSION=0.8.5-pre.6`。spec 以隔離 runtime 起實例（自己的 userData / runtime 名稱 `e2e-t1189`），🔴 不碰使用者正在用的 BAT（不關、不重開、不改它的 settings / 工作區 / Terminal Server）、不重裝。結束後確認沒有 `*t1189*` runtime 目錄與 `--runtime=e2e-t1189` 程序殘留。"
  - "情境 A（BUG-288 主因，T1182）：開一個終端分頁（讓 Terminal Server 有存活 PTY），在 Files 分頁預覽一個 PDF（spec 自己產生最小 PDF 到 temp 工作區），等預覽載入後再開一個新終端 → 新分頁在數秒內有 shell 輸出；日誌（隔離 runtime 的 `debug-*.log`）沒有 `pty:create held (reload: probing`。"
  - "情境 B（T1006 不回歸）：有存活 PTY 時對主視窗 View→Reload（Playwright 由 main process 呼叫 `webContents.reload()` 或選單）→ 出現 Recovery 提示；選「保留」後分頁照常、日誌有 `pty:create released`。"
  - "情境 C（T1185 換頁中止）：有存活 PTY 時，由 main process 觸發主框架換頁並在提交前中止（例：`reload()` 後立刻 `stop()`，或 `loadURL` 一個延遲回應的本機 http 位址後 `stop()`）→ 日誌有 `reload stopped before finish` 或沒有殘留 hold；之後開新終端數秒內有 shell。做不出「提交前中止」的時序時，回報區寫實際觀察到的事件順序，不硬湊。"
  - "情境 D（T1186 / T1187 指揮塔）：建立兩個 temp 工作區各有不同的 `_ct-workorders/T*.md`（假資料），在指揮塔間切換：① 切到另一個工作區的同一次畫面不出現前一個工作區的工單；② 切回看過的工作區時先看到上次的工單（快照），之後內容一致；③ 在工作區外改一個工單檔的狀態後按 ↻ → 畫面更新。"
  - "情境 E（T1184）：開設定視窗，捲動內容區到底，分頁列仍在可見範圍；切換分頁後內容區 `scrollTop` = 0。"
  - "執行：無真模型（不需要 claude / codex 回合）；先跑一次全部，失敗的情境查清原因再跑一次；結果逐情境寫 PASS / FAIL / PARTIAL 與證據（日誌行已去識別、截圖留在 temp 不 commit）。worktree 沒有 `node_modules` 時以 junction 指到主 checkout，收尾移除。"
  - "🔴 公開 repo（D176）：spec、回報區不寫家目錄路徑、客戶名、key、權杖；temp 路徑寫 `<temp>`。yolo：問題依 ct-exec § Questions For Tower 問塔台。Git：只 commit `affects_files` 列的檔；不 push。"
---

# T1189 — `v0.8.5-pre.6` 安裝版自動化驗收（A-65）

## 元資料

- **工單編號**：T1189
- **類型**：verification
- **狀態**：DONE
- **優先級**：P2
- **建立時間**：2026-12-27 21:00 (UTC+8)

## 背景

`v0.8.5-pre.6` 已發佈並由使用者安裝（A-65）。本版含 BUG-288 的修正與補強（T1182、T1185）、指揮塔讀檔加速與跨工作區快取（T1186、T1187）、設定分頁列固定（T1184）。BUG-288 還在 FIXED，需要安裝版驗收後才能 CLOSED。

## 任務

1. 寫 `e2e/t1189-acceptance-pre6.spec.ts`，涵蓋 memory_overrides 情境 A～E。
2. 對安裝版執行（memory_overrides 第 2、8 點）。
3. 回報區逐情境寫結果與證據；確認沒有殘留程序與 runtime 目錄。

## 驗收條件

- A～E 各有 PASS / FAIL / PARTIAL 與證據；A、B 全 PASS 才算 BUG-288 驗收通過。
- 沒有改產品程式；使用者正在用的 BAT 沒被動到；沒有殘留。

## 回報區

### 完成狀態

- **狀態**：DONE（A～E 全 PASS；A、B 全 PASS → BUG-288 安裝版驗收通過，可由塔台改 CLOSED）
- **完成時間**：2026-12-27 21:10 (UTC+8)
- **session_id**：1068149b-7bba-4b9c-a0e4-e43e91cdc7fb

### 結果摘要

新增 `e2e/t1189-acceptance-pre6.spec.ts`（2 個 test、10 個 case），對已安裝的 `C:\Program Files\BetterAgentTerminal`（`0.8.5-pre.6`）執行 3 次，3 次全部 PASS（每次約 41 s）。沒有改任何產品程式或其他測試檔；沒有真模型回合。

| 情境 | 結果 | 重點證據（第 3 次執行，於 `head_sha`） |
|---|---|---|
| V 版本 | PASS | `app.getVersion()` = `0.8.5-pre.6`（`BAT_E2E_EXPECT_VERSION`） |
| A（T1182，PDF iframe） | PASS | 有存活 PTY（registry 1 筆、server pid 檔存在）；Files 分頁預覽 temp PDF，主行程看到 iframe 的 `did-start-loading`（`mainLoading=false`）×2、`did-start-navigation main=false`；日誌 `pty:create held (reload: probing` 0 行；之後「+」→ 終端 的新分頁 89～90 ms 有 shell 輸出 |
| B（T1006 不回歸） | PASS | 主行程 `webContents.reload()` → `did-start-navigation main=true` → `pty:create held (reload: probing …)` → `reload detected 2 live PTYs — offering recovery` → Recovery 提示出現；按「恢復 session」→ `pty:create released (Terminal Server PTY list): 2 held create(s)`，2 個分頁都在，第一個分頁回應 `echo` |
| C1（T1185，`reload()`＋`stop()` 同一回合） | PASS | 事件：`did-start-loading` → `did-start-navigation main=true` → +2 ms `did-stop-loading`（沒有 `did-finish-load` / `did-fail-load`）；日誌 `held (reload: probing …)` → `released (reload stopped before finish): 0 held create(s)`；新分頁 114 ms 有 shell |
| C2（T1185，`loadURL` 不回應的本機 http → 800 ms 後 `stop()`） | PASS | 本機 http 收到 1 個請求、未回應；事件 `did-start-navigation main=true scheme=http` → +923 ms `did-stop-loading`；頁面仍是 `file:`（未提交）；日誌同 C1 為 `reload stopped before finish`；新分頁 73～80 ms 有 shell |
| D0 | PASS | 右側欄「塔台」→ 工作區 A 顯示 `T9101`、`T9102` |
| D1（T1186，切到 B） | PASS | 每次 DOM 變化記錄的狀態：`B:[] loading → B:[T9201,T9202]`；B 作用中的任何一格畫面都沒有 A 的工單 |
| D2（T1187，切回 A，快照） | PASS | `A:[T9101,T9102] loading → A:[T9101,T9102]`：A 作用中的第一格即是快照（loading 中），重讀完成後內容一致（兩張都 `ct-status-pending`） |
| D3（↻） | PASS | 在 BAT 外把 `T9101` 的 `status: PENDING` 改成 `BLOCKED`（大小相同、mtime 還原 → stamp 不變）；3 s 後畫面仍是 Pending（快取依 stamp，符合 T1141 設計）；按 ↻ → `ct-status-blocked`「🚫 Blocked」 |
| E（T1184） | PASS | 設定「一般」內容 `scrollHeight` 3285 / `clientHeight` 523；捲到底（`scrollTop` 2762）後分頁列位置不變（y 147.7）且在面板與視窗可見範圍內；切到第 4 個分頁 `scrollTop` = 0；第 4 分頁捲到底再切第 2 分頁 `scrollTop` = 0 |

### 驗證證據

- 執行指令：`BAT_E2E_EXECUTABLE="C:/Program Files/BetterAgentTerminal/BetterAgentTerminal.exe" BAT_E2E_EXPECT_VERSION=0.8.5-pre.6 npx playwright test e2e/t1189-acceptance-pre6.spec.ts`
- 第 1 次（spec 未 commit，base `82dba50a`）：2 passed（40.9 s），10 case 全 PASS
- 第 2 次（同上）：2 passed（40.9 s），10 case 全 PASS
- 第 3 次（commit 後，`96e30149`）：2 passed（40.4 s），10 case 全 PASS
- 沒有失敗的情境，所以沒有「查清原因再跑」的步驟；第 2、3 次是重現性與 `validated_sha` = `head_sha` 用。
- 截圖與 `t1189-results.json`：`<temp>/bat-t1189-shots/0.8.5-pre.6-<時間>/`（三次各一個資料夾，未 commit）。
- 日誌行（隔離 runtime 的 `<appData>/BetterAgentTerminal-runtime-e2e-t1189-*/Logs/debug-*.log`）只取 `[BUG-146]` / `reload detected` / `did-*` 行，內容只有分頁 id 與原因字串，不含路徑。

### 隔離與殘留

- 每個 test 各起一個隔離 runtime：`--runtime=e2e-t1189-<ts>`、`--runtime=e2e-t1189-ct-<ts>`（自己的 userData、remote port；`BAT_*` / `CT_*` 不繼承）；工作區是 `<temp>/bat-e2e-t1189-*` 下的新資料夾，結束後刪除（`temp workspaces removed: true`）。
- 使用者正在用的 BAT：執行前後列出 `BetterAgentTerminal.exe`（不含 `--runtime=e2e-`）：3 次都是「6 before, 6 still running after (untouched)」；spec 不關、不重開、不改它的 settings / 工作區 / Terminal Server，也沒有重裝。
- 每個實例關閉後：主程序 gone、Terminal Server gone、shell 0 存活（第 1 個實例 4 個、第 2 個 2 個）；結束時 `--runtime=e2e-t1189*` 程序 0 個、`<appData>` 下 `*t1189*` 目錄 0 個。
- worktree 的 `node_modules` 以 junction 指到主 checkout，收尾已移除（主 checkout 的 `node_modules` 仍在）；Playwright 的 `e2e-results/` 已刪除；`git status --porcelain` 為空。

### 落點檢查

- 結果：PASS
- C-0：`repo` = `better-agent-terminal`，`basename "$CT_HOME"` = `better-agent-terminal` → PASS
- C-1：工單在 `$CT_HOME/_ct-workorders/` 下 → PASS
- C-3：`e2e/t1189-acceptance-pre6.spec.ts` 最近的既有祖先 `e2e/` 存在 → present；C-0 PASS，僅記錄
- C-2：工單沒有 `branch` 欄位 → 不適用
- `CT_HOME`：已設定（主 checkout）；`CT_WORKTREE_BRANCH`：`ct/T1189`；`BAT_WORKSPACE_ID`：`8f9f46c0-94d8-40b7-88b4-731e5fd88bbf`；`CT_MODE`：`yolo`；`CT_INTERACTIVE`：`0`；`CT_RUN_MODE`：未設定；`BAT_REMOTE_TOKEN`：已設定

### 修改的檔案

- `e2e/t1189-acceptance-pre6.spec.ts`（新增）
- `_ct-workorders/T1189-acceptance-0-8-5-pre-6.md`（本回報）

### Commit

- worktree（`ct/T1189`）：`96e30149` test(e2e): T1189 v0.8.5-pre.6 installed-build acceptance (BUG-288, CT switch, settings tabs)
- 主 checkout：`e4ed6b60` chore: T1189 IN_PROGRESS (ct)；收尾的工單 commit 見 git log
- 未 push

### SHA

- `branch`：`ct/T1189`
- `base_sha`：`82dba50a815c1baa92de1c3aae51a57a660b916f`
- `validated_sha`：`96e30149709b98a0b35f647b14140407d2cc9f69`（第 3 次執行）
- `head_sha`：`96e30149709b98a0b35f647b14140407d2cc9f69`

### 偏差與觀察

- C 的「提交前中止」兩種時序都做得出來：C1 是 `reload()` 後同一回合 `stop()`（hold 已開始，2 ms 後 `did-stop-loading` 放行）；C2 是不回應的本機 http（必定未提交）。兩者都只有 `did-stop-loading`、沒有 `did-fail-load` / `did-fail-provisional-load`，與 T1183 / T1185 的分析一致。
- A 的 iframe 在主行程送出兩輪 `did-start-loading`（PDF viewer 的 `chrome-extension:` / `about:` 子框架），都是 `isMainFrame=false`，沒有任何 hold；這就是 T1182 前會卡住的觸發條件。
- D3 刻意用「大小與 mtime 不變」的改法，所以 ↻ 前畫面不更新是 T1141 的已知設計（stamp 相同就沿用快取），不是缺陷；↻ 一律全部重讀，正確更新。一般的外部修改（mtime 會變）由 `fs.watch` 自動重讀，本工單未另測。
- E 檢查的是主視窗內的設定面板（`.settings-panel`，ModalOverlay），不是另一個 BrowserWindow。
- spec 的情境 B 回答的是「恢復 session」（保留）；「重新開始」由既有的 `t1006-reload-fresh-start.spec.ts` 涵蓋，未在本工單重跑。

### 遭遇問題

- 無。

### 後續建議

- 塔台可將 BUG-288 由 FIXED 改 CLOSED（依據：`0.8.5-pre.6` 安裝版＋本工單 A / B / C PASS）。

### 互動紀錄

- [21:01] 啟動：`CT_MODE=yolo`、`CT_INTERACTIVE=0`；沒有需要問塔台的問題。
- [21:07] 第 1 次執行全 PASS；[21:08] 第 2 次全 PASS；[21:09] commit spec 後第 3 次全 PASS。

## 塔台收單補記（2026-12-27 21:11 (UTC+8)，D1115）

- 核對：`ct/T1189` 一個 commit `96e30149` = `validated_sha`，只有 `e2e/t1189-acceptance-pre6.spec.ts`；`bat_worktree_status` `outOfScopeFiles` []、`conflicts` []、`dirty` []；三次執行 10 / 10 PASS；使用者的 BAT 未被動到、無殘留。
- BUG-288 → CLOSED（A、B、C 全 PASS）；`_bug-tracker.md` 已移到 CLOSED、parser 測試 12 / 12。
- D / E（T1186 / T1187 / T1184）安裝版驗收通過。
- spec 合併進 main → U-287（斷點 E；main 自 base 只動 `_ct-workorders/**`，模式 ①）。

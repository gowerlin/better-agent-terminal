---
schema_version: 1
schema_kind: workorder
id: T1189
title: "`v0.8.5-pre.6` 安裝版自動化驗收（A-65）：BUG-288（iframe 不觸發 hold、View→Reload 仍提示、換頁中止後放行）、指揮塔切換工作區（不殘留、快照、↻）、設定分頁列固定"
type: verification
status: IN_PROGRESS
created_at: "2026-12-27T21:00:00+08:00"
started_at: "2026-12-27T21:01:18+08:00"
updated_at: "2026-12-27T21:01:18+08:00"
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
- **狀態**：IN_PROGRESS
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

（Worker 填寫）

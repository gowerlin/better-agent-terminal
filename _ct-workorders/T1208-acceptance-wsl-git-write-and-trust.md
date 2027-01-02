---
schema_version: 1
schema_kind: workorder
id: T1208
title: "安裝版自動化驗收（A-69 改自動）：WSL 遠端視窗 Git 面板 stage → unstage → commit（T1202）＋ BUG-291 信任提示偵測（T1205）；隔離實例、不動使用者的 WSL bat-server"
type: verification
status: IN_PROGRESS
started_at: "2027-01-02T16:17:54+08:00"
updated_at: "2027-01-02T16:17:54+08:00"
repo: better-agent-terminal
priority: P2
sizing: M
isolation: worktree
created_at: "2027-01-02T15:34:56+08:00"
depends_on:
  - T1207
related:
  - "A-69：略過、安排自動驗收（D1160）"
  - "派工版號（D1165）：`0.8.5-pre.8`：`BAT_E2E_EXPECT_VERSION=0.8.5-pre.8`，server bundle 用 `server-bundle-v0.8.5-pre.8`（GitHub Release，16:13 發佈）；使用者 A-70：完成，塔台已核對安裝版 helper / exe / `resources/package.json` 都是 0.8.5-pre.8；T1207 已進 main（`dea0d8d1`）"
  - "🔴 派工時機：T1207 合併進 main、`0.8.5-pre.8`（或之後的版本）發佈並由使用者安裝之後；塔台派工前確認安裝版 exe 與 `bat-terminal.mjs --version`，並把下方的版號改成實際版號"
  - "T1202（PLAN-081 PoC：`git:changes` / `git:stage` / `git:unstage` / `git:commit`，`electron/git/vscode-git/`、`WorkingChangesPanel.tsx`；本機隔離實測已 PASS，WSL 遠端只在 headless harness 驗過）；T1205（BUG-291：信任提示標記組；開發建置隔離實測已 PASS）"
  - "範本：遠端 `e2e/t0836-remote-upload-acceptance.spec.ts` / `e2e/t0763-remote-waiting-acceptance.spec.ts`（已安裝的 WSL bundle 以唯讀複製到 `/tmp/bat-e2e-<id>`、疊上要測的 headless JS、測試專用 server，不碰使用者的 `~/.local/bat-server`）、`e2e/t0550-wsl-acceptance.spec.ts`；安裝版寫法 `e2e/t1200-acceptance-pre7.spec.ts`、`e2e/fixtures/installed-version.ts`"
affects_files:
  - e2e/t1208-acceptance-wsl-git-write.spec.ts
  - _ct-workorders/T1208-acceptance-wsl-git-write-and-trust.md
renew_count: 0
worker_question_timeout: 30
interaction:
  mode_hint: yolo
  interactive: false
  intervention_type: context-dependent
memory_overrides:
  - "🔴 只新增一個 spec `e2e/t1208-acceptance-wsl-git-write.spec.ts`（opt-in 環境變數，照 t0836 / t1200 的寫法），不改產品程式或其他測試檔。spec 問題就修 spec；發現產品問題 → 不修，回報區寫證據、標 PARTIAL，由塔台開 BUG。"
  - "🔴 驗收的是**已安裝**的 `C:\\Program Files\\BetterAgentTerminal`（版號以派工時塔台寫入的為準）：`BAT_E2E_EXECUTABLE` 指向安裝版 exe、`BAT_E2E_EXPECT_VERSION` = 該版號；隔離 runtime（`--runtime=e2e-t1208-<ts>`，自己的 userData）。🔴 不碰使用者正在用的 BAT（不關、不重開、不改 settings / 工作區 / Terminal Server）、不重裝。"
  - "🔴 WSL：用 Ubuntu-24.04（或 `BAT_E2E_T1208_DISTRO`）。伺服器用與安裝版**同版號**的 server bundle（優先用 GitHub Release `server-bundle-v<版號>` 的 tarball，或安裝版精靈 cache 裡的同版 bundle），解到 `/tmp/bat-e2e-t1208` 以測試專用 port / data dir 起 headless bat-server；🔴 不動使用者的 `~/.local/bat-server`、systemd unit、WSL keep-alive 與既有 profile。測試 repo 在 WSL 的 `/tmp/bat-e2e-t1208-repo`（`git init`、設區域 user.name / email，不改全域 git 設定）。結束後停掉測試 server、刪掉 `/tmp/bat-e2e-t1208*`。"
  - "情境 A（T1202，WSL 遠端）：隔離實例以遠端 profile 連到測試 server、開 WSL 工作區（測試 repo），Git 面板「未提交的變更」：勾兩個檔 stage → 取消一個 → 輸入訊息 commit；在 WSL 以 `git` 確認 `git diff --cached`、`git log -1`、`git status` 與畫面一致；amend 一次（勾「修改上一次提交」）確認 `git log` 只多改寫一筆。另確認：路徑經遠端轉換後正確（只轉 cwd）、commit 訊息含中文與特殊字元原樣、隔離實例日誌 `[git-write]` 行不含路徑與訊息。"
  - "情境 B（T1205，BUG-291，本機）：同一個隔離安裝版實例宣告塔台，helper 派一張工單到**全新**的本機暫存資料夾（claude 從沒信任過）→ 日誌 `[agent-command] launch-suspect … pattern=\"claude folder trust\"`、縮圖 ⚠️（`blockedReason: 'trust'`）；🔴 不選 Yes、不讓 claude 進模型回合，記完就關；不動 `~/.claude.json`。"
  - "執行：無模型回合；先跑一次全部，失敗的情境查清原因再跑一次；commit 後再跑一次確認 `validated_sha` = `head_sha`。結果逐情境寫 PASS / FAIL / PARTIAL 與證據（日誌去識別、截圖留 temp 不 commit）。結束後確認沒有 `*t1208*` runtime 目錄、程序、本機暫存資料夾與 WSL `/tmp` 殘留，使用者的 BAT 程序數前後相同。worktree 沒有 `node_modules` 時以 junction 指到主 checkout，收尾移除。"
  - "🔴 公開 repo（D176）：spec、回報不寫家目錄路徑、客戶名、key、權杖；路徑寫 `<temp>`。yolo：問題依 ct-exec § Questions For Tower 問塔台。Git：只 commit `affects_files`；不 push。"
---

# T1208 — 安裝版自動化驗收：WSL 遠端 Git 寫入＋ BUG-291

## 元資料

- **工單編號**：T1208
- **類型**：verification
- **狀態**：IN_PROGRESS（2027-01-02 16:17 派工，版號 0.8.5-pre.8；16:17 開工）
- **建立時間**：2027-01-02 15:34 (UTC+8)

## 背景

T1202 的 Git 面板寫入操作本機實測通過，WSL 遠端只在 headless harness 驗過（A-69）；使用者選擇略過手動實測、改安排自動驗收。順便以安裝版驗 BUG-291（T1205 只在開發建置實測），兩項都通過就 BUG-291 CLOSED、PLAN-081 PoC 驗收完成。

## 任務

1. 寫 `e2e/t1208-acceptance-wsl-git-write.spec.ts`（情境 A、B）。
2. 對安裝版執行（memory_overrides 第 2、3、6 點）。
3. 回報區逐情境寫結果與證據；確認沒有殘留。

## 驗收條件

- A PASS → T1202 的 WSL 遠端實測完成；B PASS → BUG-291 可 CLOSED。
- 沒有改產品程式；使用者的 BAT 與 WSL bat-server 沒被動到；沒有殘留。

---

## 回報區

> 以下由 sub-session 填寫，請勿在指揮塔 session 中編輯

### 完成狀態

### 結果摘要

### 驗證證據

### 隔離與殘留

### 修改的檔案

### Commit

### 回報時間

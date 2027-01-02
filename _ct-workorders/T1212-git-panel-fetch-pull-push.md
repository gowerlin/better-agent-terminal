---
schema_version: 1
schema_kind: workorder
id: T1212
title: "Git 面板 fetch / pull / push 第一階段（PLAN-081）：不需輸入的遠端操作＋「拒絕回答」askpass＋錯誤說明與「在終端機開啟」＋進度 / 逾時 / 取消＋GPG 選項 A / B"
type: implementation
status: IN_PROGRESS
started_at: "2027-01-02T17:00:25+08:00"
updated_at: "2027-01-02T17:00:25+08:00"
repo: better-agent-terminal
project: PLAN-081
priority: P2
sizing: L
isolation: worktree
created_at: "2027-01-02T16:58:31+08:00"
depends_on: []
related:
  - "U-311：A（D1174）；T1209 研究（D1173）報告 `_ct-workorders/research/T1209-git-remote-ops-auth.md`：§3（各環境實測）、§5.1（stderr 與 exit code）、§5.2（pull 策略、push 被拒、upstream、進度、逾時與取消）、§6.2（GPG 選項 A、B）、§7.2（錯誤訊息與使用者處理表）、§7.3（第一階段範圍與拒絕回答 askpass 設定規則）、§8（docs 更正）"
  - "T1202 PoC：`electron/git/vscode-git/`（移植自 VS Code `extensions/git`，改動處標 `BAT (T1202)`）、`bat-git-service.ts`、`electron/handlers/git.ts`、`src/components/git-panel/`；T1211 衝突標示（`GitConflictBar.tsx`）"
  - "CLAUDE.md「Git 面板的寫入操作（PLAN-081 / T1202）」「Child Process Spawning」「PTY env 唯一組裝點」「Remote 資安」「遠端 Tower 通知（PLAN-036 K）」（`HELPER_CHANNEL_ROLES`）「Packaging / Release 前置檢查」（helper bundle：`build.extraResources` 的 scripts filter 與 `serverBundleHelperScripts` 要同步）；`docs/agent-guide/git-write-operations.md`"
  - "之後：逐段 stage P1（T1210，本單收單後再開，D1174）；第二階段 BAT 內 askpass 不做（PLAN-081 後續選項）"
affects_files:
  - electron/git/vscode-git/**
  - electron/handlers/git.ts
  - electron/preload.ts
  - electron/remote/headless-channel-status.ts
  - electron/remote/path-aware-channels.ts
  - electron/remote/protocol.ts
  - electron/__tests__/**
  - scripts/bat-git-askpass*
  - scripts/build-server-bundle.mjs
  - scripts/verify-helper-bundle.js
  - package.json
  - src/components/git-panel/**
  - src/components/GitPanel.tsx
  - src/types/electron.d.ts
  - src/styles/file-browser.css
  - src/locales/en.json
  - src/locales/zh-TW.json
  - src/locales/zh-CN.json
  - src/components/__tests__/**
  - docs/agent-guide/git-write-operations.md
  - CLAUDE.md
  - _ct-workorders/T1212-git-panel-fetch-pull-push.md
renew_count: 0
worker_question_timeout: 30
interaction:
  mode_hint: yolo
  interactive: false
  intervention_type: context-dependent
memory_overrides:
  - "🔴 範圍＝T1209 報告 §7.3 第一階段，不多做：移植 VS Code `git.ts` 的 fetch / pull / push 與錯誤判斷（改動處標 `BAT (T1212)`，檔頭版權與來源 commit 保留）；新 channel（名稱自訂，例 `git:fetch` / `git:pull` / `git:push` / `git:cancel`），🔴 不進 `HELPER_CHANNEL_ROLES`、handler 另拒 `ctx.helper`，本機與 headless 共用同一實作；`spawn`＋陣列參數、`GIT_TERMINAL_PROMPT=0`、Windows `-c core.longpaths=true`；既有 `git:*` 的參數與回傳不變。"
  - "🔴 「拒絕回答」askpass：新增一個 helper 腳本（只在 stderr 印 `bat-askpass: refused <username|password|passphrase|host-key>`、stdout 不輸出、exit 非 0），fetch / pull / push / commit 都套：使用者 env 沒有 `GIT_ASKPASS` 且 `git config --get core.askPass` 沒有值時才設 `GIT_ASKPASS`；使用者 env 已有 `SSH_ASKPASS` 時不動，否則設 `SSH_ASKPASS`＋`SSH_ASKPASS_REQUIRE=force`；不設 `GCM_INTERACTIVE`。🔴 env 只加在這幾個 git 子程序上，不改 `buildPtyEnv` / PTY env / 全域 `process.env`。腳本要能在安裝版與 server bundle 找到：新增 helper 時 `build.extraResources` 的 scripts filter 與 `serverBundleHelperScripts` 兩處都加，跑 `npm run verify:helpers`（CLAUDE.md「Packaging / Release 前置檢查」）。Windows 上腳本要能被 git / Git for Windows ssh / Windows OpenSSH 執行（報告 §4.1 `.cmd` 只收到第一行的觀察）。"
  - "🔴 行為（報告 §5.2）：`--progress` 進度以事件推給發起的視窗（節流）；閒置 timeout（例 60 s 無輸出）＋總上限（例 30 min）＋面板「取消」（收整棵程序樹）；取消 / 失敗後重查 repo 狀態；pull 照使用者的 `pull.rebase` / `pull.ff` 設定，分歧（`Need to specify how to reconcile divergent branches`）時問這一次用合併 / rebase / 只快轉，「記住」寫進該 repo 的 `pull.rebase`（預設不勾），🔴 不寫全域設定、不預設 `--autostash`；push 用 `--porcelain` 解析，被拒顯示「先拉取再推送」＋「拉取」按鈕，🔴 不做 force push；沒有 upstream →「發佈分支」（`push -u`，多個 remote 讓使用者選）；detached HEAD 停用 push 並說明；pull 後進入 merge / rebase → 沿用 T1211 衝突提示並提供「中止合併 / 中止 rebase」。不做自動 fetch。"
  - "🔴 錯誤說明（報告 §7.2 表）：依 stderr 顯示使用者看得懂的訊息與處理方法，附「在終端機開啟」：在該 repo 開新終端分頁並**預填**對應指令、🔴 不自動執行（沿用既有開分頁與預填路徑，不新增寫 PTY 的方式）；原始 stderr 照 T1202 做法附前 600 字。遠端視窗（WSL / SSH / Docker）的分頁開在該主機。GPG：選項 A（辨識簽章失敗＋`refused passphrase` 給說明）＋B（`commit.gpgsign` 為 true 時 commit timeout 拉長，例 180 s）。🔴 日誌不記遠端 URL 的帳號 / 密碼部分、不記 stderr 全文中的 URL 帳密；只記子命令、結果、毫秒。"
  - "🔴 測試與驗收：單元測試涵蓋 env 規則（使用者已有 `GIT_ASKPASS` / `core.askPass` / `SSH_ASKPASS` 時不蓋）、錯誤分類（§5.1 各 stderr）、porcelain 解析、逾時 / 取消、channel 拒 helper、source guard（PTY env 不變）。自動化驗收用系統暫存目錄的本機裸 repo（`file://`）與只聽 `127.0.0.1` 的暫存 ssh / http 測試伺服器（沿用 T1209 PoC 做法，用自建 `HOME` / `GIT_CONFIG_GLOBAL`＋`GIT_CONFIG_NOSYSTEM=1`、假帳密、暫存金鑰，用完刪除）：本機 Windows（Git for Windows ssh 與 Windows OpenSSH 兩種 `core.sshCommand`；確認報告 §3 S1 / S2 兩個卡住情境加上拒絕 askpass 後 1 s 內失敗）＋ WSL 無 tty 各跑 fetch / pull / push 成功與失敗。SSH / Docker 遠端只做到 headless 路徑的單元測試，實機留給發版後的安裝版自動化驗收單。🔴 不碰使用者的 credential store、Windows 認證管理員、`~/.ssh`、ssh-agent 金鑰；不連真實遠端；不在使用者桌面跳 GCM / pinentry 視窗。"
  - "🔴 關卡：`npm run typecheck` = 0、`npm run typecheck:electron` = 0、`npm run test:unit` 綠（負載逾時的既知偶發單跑通過即可）、`npm run test:legacy` 綠、`npx vite build` exit 0、`npm run verify:helpers` 通過。docs：`git-write-operations.md` 補 fetch / pull / push、askpass 規則、已知限制，並依報告 §8 改寫「GPG 會等到 60 s」。CLAUDE.md 只在「Git 面板的寫入操作」節改寫成仍 3～12 行（檔案上限 100,000 字元，目前約 99,956，要同時精簡）。worktree 沒有 `node_modules` 時以 junction 指到主 checkout，收尾移除。"
  - "🔴 範圍太大時的停止條件：後端（channel、askpass、錯誤分類、逾時 / 取消）＋基本畫面（三個按鈕、進度、錯誤說明）先完成並過關卡；pull 策略詢問、發佈分支、「在終端機開啟」、GPG B 若做不完，回報 PARTIAL 並列出剩下的項目，不要犧牲關卡。公開 repo（D176）：不寫家目錄路徑、真名、帳號、權杖。yolo：不得問使用者；問題依 ct-exec § Questions For Tower 問塔台。Git：只 commit affects_files；不 push。"
---

# T1212 — Git 面板 fetch / pull / push 第一階段

## 元資料
- **工單編號**：T1212
- **狀態**：IN_PROGRESS
- **建立時間**：2027-01-02 16:58 (UTC+8)
- **intervention_type**：context-dependent

## 目標

讓 Git 面板能 fetch / pull / push，而且**秘密完全不經 BAT**：使用者既有的 credential helper / SSH agent 能用的情境直接成功；需要輸入帳密、passphrase 或確認主機金鑰時在 1 s 內失敗，並告訴使用者原因與處理方法（附「在終端機開啟」預填指令）。BAT 內輸入密碼（第二階段）不在本單。

## 範圍

見 memory_overrides。依據 T1209 報告 §5.2、§6.2、§7.2、§7.3、§8。

## 驗收

- 關卡全綠（memory_overrides 第 6 點）
- 自動化驗收：本機 Windows（兩種 ssh）＋ WSL 各跑 fetch / pull / push 的成功與失敗情境，報告 §3 S1 / S2 兩個原本卡住的情境改成 1 s 內失敗
- 使用者既有的 `GIT_ASKPASS` / `core.askPass` / `SSH_ASKPASS` 不被覆蓋（單元測試）
- 既有 stage / unstage / commit / 衝突標示不回歸

## 預期產出

- 產品程式與測試、`docs/agent-guide/git-write-operations.md` 更新
- 回報區列：新增 channel 與 helper 腳本、env 規則、自動化驗收結果表、未實測項目

---

## 回報區

> 以下由 sub-session 填寫，請勿在指揮塔 session 中編輯

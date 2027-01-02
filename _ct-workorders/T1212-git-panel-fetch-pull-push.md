---
schema_version: 1
schema_kind: workorder
id: T1212
title: "Git 面板 fetch / pull / push 第一階段（PLAN-081）：不需輸入的遠端操作＋「拒絕回答」askpass＋錯誤說明與「在終端機開啟」＋進度 / 逾時 / 取消＋GPG 選項 A / B"
type: implementation
status: DONE
started_at: "2027-01-02T17:00:25+08:00"
updated_at: "2027-01-02T17:38:25+08:00"
completed_at: "2027-01-02T17:38:25+08:00"
session_ids:
  - "b4162833-628f-4fca-aecc-e6442d787ad2"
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
  - electron/remote/__tests__/path-aware-channels-coverage.test.ts
  - scripts/__tests__/server-bundle-helpers.test.mjs
  - scripts/__tests__/dev-deploy-headless.test.mjs
  - scripts/__tests__/verify-packaged-native.test.mjs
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
- **狀態**：DONE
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

### 完成狀態

- **狀態**：DONE（第一階段全部項目完成，含停止條件列的 pull 策略詢問、發佈分支、「在終端機開啟」、GPG B；關卡全綠）
- **完成時間**：2027-01-02T17:38:25+08:00
- **session_id**：b4162833-628f-4fca-aecc-e6442d787ad2
- **提問**：無（沒有問塔台）

### 落地檢查

- PASS。C-0：`repo: better-agent-terminal` = `basename $CT_HOME` = `better-agent-terminal`；C-1：工單在 `$CT_HOME/_ct-workorders/` 下；C-3：`affects_files` 抽查皆有既有上層目錄（informational）；C-2：frontmatter 無 `branch`。
- `CT_HOME` 已設定（主 checkout），`CT_WORKTREE_BRANCH` = `ct/T1212`；`CT_MODE=yolo`、`CT_INTERACTIVE=0`、`CT_RUN_MODE` 未設；`BAT_WORKSPACE_ID` = `8f9f46c0-94d8-40b7-88b4-731e5fd88bbf`（僅記錄）。
- worktree 沒有 `node_modules`：以 junction 指到主 checkout，收尾已移除（主 checkout 的 `node_modules` 未動）。

### SHA

- **branch**：`ct/T1212`
- **base_sha**：`d9bdeda9b606d5f7008f34aa2b4a32f73783e70e`
- **validated_sha**：`4398cb04bf4642e53a7f39da1cd7a056a648d23f`（關卡在提交前的工作目錄上跑；該工作目錄原樣提交成這個 commit，之後沒有再改產品檔）
- **head_sha**：`4398cb04bf4642e53a7f39da1cd7a056a648d23f`

### 產出摘要

**新增 channel**（`registerGitHandlers`，本機與 headless 共用；🔴 都不在 `HELPER_CHANNEL_ROLES`、handler 另以 `ctx.helper` 回 `FORBIDDEN`；都在 `PROXIED_CHANNELS`）

| channel | 參數 | 說明 |
|---|---|---|
| `git:sync-state` | `(cwd)` | 分支 / detached / 上游 / remotes / ↑↓ / merge-rebase-cherry-pick 進行中（只有名稱，沒有 URL） |
| `git:fetch` | `(cwd, { opId })` | `fetch --progress` |
| `git:pull` | `(cwd, { opId, mode?, remember? })` | `pull --progress [--no-rebase\|--rebase\|--ff-only]`；`remember` 只寫 `git config --local pull.rebase` |
| `git:push` | `(cwd, { opId, publish?: { remote } })` | `push --progress --porcelain`（發佈 `-u <remote> <branch>`）；不 force |
| `git:remote-progress` | `(opId)` | 最新階段＋百分比（只回發起者） |
| `git:cancel` | `(opId)` | 取消（Windows 收整棵樹） |
| `git:abort-operation` | `(cwd, kind)` | `merge / rebase / cherry-pick --abort` |

**helper 腳本**：`scripts/bat-git-askpass.sh`（git mode 100755）：stdout 不輸出、stderr 一行 `bat-askpass: refused <username|password|passphrase|host-key|unknown>`、exit 1；提示只比對、不執行。已加進 `build.extraResources` scripts filter 與 `serverBundleHelperScripts`（`npm run verify:helpers`：11 個 helper，兩處一致）；`build-server-bundle.mjs` 複製 `.sh` 後 `chmod 0o755`。

**env 規則**（唯一實作 `refusingAskpassEnv`，`electron/git/vscode-git/askpass-env.ts`；fetch / pull / push / commit 套用）：
- env 沒有 `GIT_ASKPASS`（空字串也算有）且 repo `git config --get core.askPass` 沒有值 → 設 `GIT_ASKPASS`；
- env 沒有 `SSH_ASKPASS` → 設 `SSH_ASKPASS`＋`SSH_ASKPASS_REQUIRE=force`；已有 → 兩個都不動；
- 不設 `GCM_INTERACTIVE`；Windows 名稱不分大小寫；只加在這幾個 git 子程序（不改 `buildPtyEnv` / PTY env / 全域 `process.env`，source guard 守住）；
- 找不到腳本（或 Linux / macOS 不可執行）→ 不設任何 askpass（同 T1212 前）。腳本位置依模組位置找（`defaultAskpassScript`：安裝版 `resources/scripts`、開發 `dist-electron/../scripts`、server bundle `<installRoot>/electron/remote/../../scripts`）。

**其他**：移植 VS Code `Repository.fetch / pull / push` 與錯誤判斷（`BAT (T1212)` 標示 8～11 點，檔頭版權與來源 commit 保留）；`exec` 加 `onOutput` / `idleTimeoutMs`、取消改收整棵樹；失敗分類 `classifyGitFailure`（§5.1 / §7.2）、porcelain 解析、`ProgressReader`、URL 帳密遮罩、detail 去掉進度行；逾時 `GIT_REMOTE_TIMEOUTS_MS`（閒置 60 s、總上限 30 min、簽章 commit 180 s）；日誌 `[git-remote] <op> <ms>ms <result>[/<reason>]`。畫面 `GitRemoteBar`（面板上方一列：擷取 / 拉取 / 推送或發佈分支、進度＋取消、錯誤說明＋處理方法＋git 原文＋「在終端機開啟」、分歧三選一＋記住（預設不勾）、多 remote 選擇、detached 停用說明、中止合併 / rebase）；`openGitTerminal` 沿用「+ → 終端」的開分頁流程＋`sendLaunchCommand`（不加 Enter）。三語系字串；docs 新增〈fetch / pull / push（T1212）〉各節並依報告 §8 改寫 GPG 限制；CLAUDE.md 該節改寫為 4 行（全檔 99,991 字元，與改前相同）。

**連帶修改（affects_files 外，為了讓既有測試關卡維持綠燈，內容只補清單）**：
- `electron/remote/__tests__/path-aware-channels-coverage.test.ts:107`：五個新 cwd channel 的 fixture（該測試要求每個 `PATH_ARG_SCHEMA` channel 都有 fixture；cwd 必須轉路徑，不能改列 path-free）。
- `scripts/__tests__/server-bundle-helpers.test.mjs`、`scripts/__tests__/dev-deploy-headless.test.mjs`、`scripts/__tests__/verify-packaged-native.test.mjs`：寫死的 helper 清單加 `bat-git-askpass.sh`、數量 10 → 11、檔名規則允許 `.sh`（T1166 加 `bat-p-worker.mjs` 時也同樣改過這三檔）。
- `scripts/verify-helper-bundle.js` 最後沒有改（一度把 `.sh` 加進「必備清單」，會讓既有 fixture 測試失敗，已還原；兩處清單一致性它本來就會檢查）。

### 偏差與決定（塔台請確認）

1. **進度改為視窗輪詢（400 ms），不是推送事件**：git 模組沒有 emit，要推事件得改 `electron/main.ts` 與 `electron/remote/headless-entry.ts` 的註冊（兩檔不在 affects_files）。輪詢同樣只給發起者（opId＋owner 綁定）、自帶節流。若要改成推送，建議另開小單（兩處註冊＋`PROXIED_EVENTS` / `PATH_FREE_EVENTS`）。
2. **只出 `.sh`，不出 `.cmd`**：Windows 執行 `.cmd` 會經 `cmd.exe` 解析提示文字，而 keyboard-interactive 提示由伺服器送來，有指令注入風險。實測 Windows 內建 OpenSSH 無法啟動 `.sh`（`CreateProcessW failed error:193`），一樣立即失敗（77 ms，原本卡 15 s），只是 stderr 沒有 `refused` 行，改由 ssh 自己的訊息分類。
3. askpass 種類多一個 `unknown`（認不出的提示，例如 2FA 驗證碼）。
4. 發現：這台 Git for Windows 2.56.1 把 `file:///C:/…` 當成 `/C:/…`（失敗），`file://C:/…` 才可用；只影響測試與驗收的寫法，產品不處理 URL。

### 驗證結果

| 關卡 | 結果 |
|---|---|
| `npm run typecheck` | 0 |
| `npm run typecheck:electron` | 0 |
| `npm run test:unit` | ✅ 726 檔通過、2 略過；12,667 項通過、44 略過（第一次跑有 15 項失敗，全在上面三個 `scripts/__tests__` 寫死清單，補清單後全過） |
| `npm run test:legacy` | ✅ 33 檔 / 472 項 |
| `npx vite build` | exit 0 |
| `npm run verify:helpers` | ✅ OK（11 個 runtime helper，兩處清單一致、import 封閉） |

新測試：`electron/__tests__/git-remote-ops.test.ts`（58 項：env 規則、腳本行為與 `git credential fill` 實呼叫、分類、porcelain / 進度 / 遮罩、file:// 各流程、假 `core.sshCommand` 看到的 env（預設 / 使用者已有 / 找不到腳本）、閒置逾時、取消與 owner、GPG 逾時與簽章失敗、channel 拒 helper、source guard）；`headless-git-write.test.ts` T1212 段（wss 上 sync-state → 發佈 → fetch、tower / worker `channel-not-allowed`）；`src/components/__tests__/git-panel-remote-t1212.test.tsx`（14 項，含 T1202 面板不回歸）；`git-handlers.test.ts` channel 清單 25 → 32。既有 T1202 / T1211 的 stage / unstage / commit / 衝突標示測試全過（不回歸）。

### 自動化驗收結果

做法：暫存目錄的 `file://` 裸 repo、只聽 `127.0.0.1` 的暫存 SSH 伺服器（paramiko，暫存主機金鑰＋無密碼 / 有密碼兩把暫存金鑰）、`git http-backend`＋Basic auth（假帳密）；自建 `HOME` / `GIT_CONFIG_GLOBAL`＋`GIT_CONFIG_NOSYSTEM=1`。產品 `registerGitHandlers` 以 esbuild 打包後執行：Windows 在 `electron.exe` 45.2.1 主行程（無 console），WSL Ubuntu 24.04 以 bat-server 內附 node 在 `setsid -w env -i`（無 tty）下執行。毫秒是整個 channel 呼叫（含前後讀狀態）。

| 情境 | Win：Git for Windows ssh | Win：內建 OpenSSH | WSL：OpenSSH 9.6 |
|---|---|---|---|
| S0 fetch / pull / push | ✅ 705 / 786 / 802 ms | ✅ 675 / 765 / 790 ms | ✅ 120 / 120 / 117 ms |
| S1 未知主機（無 askpass，對照） | ❌ 544 ms | ⏳ 卡到閒置上限（驗收設 8 s：8,498 ms） | ❌ 21 ms |
| **S1 未知主機（拒絕 askpass）** | ❌ **614 ms** `host-key` | ❌ **598 ms** `host-key` | ❌ **26 ms** `host-key` |
| S2 有密碼金鑰（無 askpass，對照） | ❌ 580 ms | ⏳ 卡到閒置上限（8,468 ms） | ❌ 25 ms |
| **S2 有密碼金鑰（拒絕 askpass）fetch / push** | ❌ **624 / 608 ms** `ssh-key` | ❌ **587 / 656 ms** `ssh-key` | ❌ **30 / 28 ms** `ssh-key` |

| 情境 | Windows（Electron 主行程） | WSL（無 tty） |
|---|---|---|
| file:// fetch / pull / push 成功 | ✅ 731 / 748 / 756 ms | ✅ 28 / 22 / 27 ms |
| file:// push 被拒 → `push-rejected` | ✅ | ✅ |
| file:// pull 分歧 → `divergent`，再以 rebase 拉取、推送 | ✅ | ✅ |
| file:// 遠端不存在 → `remote-unreachable` | ✅ | ✅ |
| http 沒有帳密 → `auth-required`（`refused username`） | ✅ 614 ms | ✅ 46 ms |
| http store 帳密正確 fetch / push | ✅ 810 / 1,004 ms | ✅ 30 / 38 ms |
| http 帳密錯誤 → `auth-failed` | ✅ 701 ms | ✅ 26 ms |

報告 §3 S1 / S2 兩個卡住情境（Windows 內建 OpenSSH）加上拒絕 askpass 後 1 s 內失敗 ✅。驗收用的伺服器、金鑰、repo、WSL `/tmp/ct-T1212-wsl` 都已刪除；沒有碰使用者的 credential store、認證管理員、`~/.ssh`、agent；沒有連真實遠端；沒有跳 GCM / pinentry 視窗。

### 未實測項目

- SSH / Docker 遠端實機（只有 headless 路徑單元測試）；macOS（launchd、Keychain）。
- Windows GCM GUI 登入（刻意不跳視窗）：登入視窗開著超過閒置 60 s 會被結束（已寫進 docs 已知限制）。
- GPG B 的 GUI pinentry 180 s（只以假 `gpg.program` 驗證 timeout 選擇）；OpenSSH < 8.4（不認 `SSH_ASKPASS_REQUIRE`）；Linux 桌面使用者自己的 `SSH_ASKPASS`（只有單元 / 假 ssh 驗證不覆蓋）；使用者 Windows ssh-agent 服務。
- 畫面只有 jsdom 測試，沒有在實機 BAT 看過版面。

### 遭遇問題

- 第一次完整 `test:unit` 15 項失敗：三個 `scripts/__tests__` 寫死 helper 清單（已補，見連帶修改）。
- 驗收腳本一度把「遠端不存在」情境寫錯（改 remote 名稱時 git 也改了 upstream），修正後通過；非產品問題。

### 互動紀錄

- [17:00] 開工；全程無使用者互動、無塔台提問。
- 執行中決定（時間未記錄）：askpass 只出 `.sh`（實測 Windows OpenSSH 無法執行時同樣立即失敗，避免 `.cmd` 注入風險）；進度改用視窗輪詢（`main.ts` / `headless-entry.ts` 不在 affects_files）。

### Commit

- 產品：`4398cb04`（worktree `ct/T1212`）
- 工單：本次收尾 commit（主 checkout，`--only` 本檔）

### 後續建議

- 進度改推送事件（需改 `main.ts` / `headless-entry.ts` 註冊）：可選。
- T1210 逐段 stage P1（D1174 既定）。
- 發版後的安裝版自動化驗收單：SSH / Docker 遠端實機 fetch / pull / push、askpass 腳本在安裝目錄與 server bundle 的可執行性。

---

### 塔台收尾補記（2027-01-02 17:41）

- 連帶修改的 4 個測試檔（`electron/remote/__tests__/path-aware-channels-coverage.test.ts`、`scripts/__tests__/` 三檔）是新增 helper 腳本與 cwd channel 後必要的清單補登，屬塔台開單漏列，已補進 `affects_files`（比照 T1180 先例）。
- 偏差 1（進度改視窗輪詢 400 ms）、2（只出 `.sh`、不出 `.cmd`）、3（askpass 種類 `unknown`）塔台接受；進度改推送事件列為可選後續，不開單。
- 合併：模式 ①，見決策日誌 D1175。

---
schema_version: 1
schema_kind: workorder
id: T1220
title: "BUG-292 修正：Linux 主機上 Git 面板的 git 子程序 `LC_ALL` / `LANG` 改用 `C.UTF-8`，git 失敗原文不再多一行 bash setlocale 警告"
type: bugfix
status: DONE
repo: better-agent-terminal
project: BUG-292
priority: P3
sizing: S
isolation: worktree
credit: api
api_max_budget_usd: 11.27
api_cost_usd: 2.43
merged_into_main: "fb1a2897babf60b2a5ea26dcea8bccce65866eba"
created_at: "2027-01-02T19:20:31+08:00"
started_at: "2027-01-02T19:25:06+08:00"
updated_at: "2027-01-02T19:30:56+08:00"
completed_at: "2027-01-02T19:30:56+08:00"
session_ids:
  - "548f5ce9-b433-4146-8499-f04bcbd85bcb"
depends_on: []
related:
  - "D1188（開單）；BUG-292 單（原因已由 T1215 查證：`electron/git/vscode-git/git.ts` 約 568–569 行固定 `LC_ALL` / `LANG=en_US.UTF-8`，Linux bat-server 的 child_process fd guard 以 `/bin/bash` 包裝子程序，distro 沒有 `en_US.UTF-8` 時 bash 印警告）"
  - "CLAUDE.md「Linux child_process 子程序只保留 stdio（T0807…）」「Git 面板的寫入操作（PLAN-081 / T1202）」；`docs/agent-guide/git-write-operations.md`"
affects_files:
  - electron/git/vscode-git/git.ts
  - electron/git/vscode-git/bat-git-service.ts
  - electron/__tests__/**
  - docs/agent-guide/git-write-operations.md
  - _ct-workorders/T1220-bug292-git-locale-linux.md
renew_count: 0
worker_question_timeout: 0
interaction:
  mode_hint: yolo
  interactive: false
  intervention_type: fire-and-forget
memory_overrides:
  - "🔴 修法＝BUG-292 單的方向 1：只在 git 實際執行的主機是 Linux（`process.platform === 'linux'`；本機 Linux 版主行程與 Linux headless bat-server 都算）時，把 Git 面板給 git 子程序的 `LC_ALL` / `LANG` 改成 `C.UTF-8`；Windows、macOS 的 env 逐字不變。修改處標 `BAT (T1220)`，`git.ts` 檔頭版權與來源保留（檔頭 BAT 修改清單照既有格式加一點）。判斷做成可測的小函式（平台當參數）。"
  - "🔴 不動 fd guard（`electron/child-process-fd-guard.ts`、T0807 不變式「env、argv 不變」）、不濾錯誤原文、不改 askpass 腳本。git 輸出解析與錯誤分類依賴英文訊息：`C.UTF-8` 也是英文，確認既有分類測試（fetch / pull / push 的 stderr 分類、T1212）全過。若 repo 內還有其他地方給 git（或 Git 面板其他子程序）寫死 `en_US.UTF-8`，一併列出；在 affects_files 內的照同一規則改，不在的只列在回報區不改。"
  - "🔴 驗證：單元測試（linux → `C.UTF-8`、win32 / darwin → 原值；其他 env 不受影響）。有 WSL（Ubuntu-24.04 等只有 `C.UTF-8` 的 distro）時，另在 WSL 內以 node 跑一個最小重現（經 bash 包裝、帶新 env 執行一個會失敗的 git 指令，確認 stderr 沒有 `setlocale` 行；舊 env 有），腳本放 scratchpad 或 `/tmp`，收尾刪除，🔴 不動使用者的 bat-server / systemd / profile；沒有 WSL 就照實寫「未實測」。不跑安裝版驗收（塔台下一版發版後排）。"
  - "🔴 關卡：`npm run typecheck:electron` = 0、`npm run typecheck` = 0、`npm run test:unit` 綠（負載逾時的既知偶發單跑通過即可）、`npx vite build` exit 0。docs：`git-write-operations.md` 補一句 Linux 的 locale 規則與原因（BUG-292）。🔴 不改 CLAUDE.md。worktree 沒有 `node_modules` 時以 junction 指到主 checkout，收尾移除。"
  - "🔴 平行：PLAN-081 P2 工單 T1219 同時在 `electron/git/vscode-git/**` 與同一份 docs 工作；本單只改 locale 相關的幾行與其測試，不重排、不重構其他程式碼，減少合併衝突。"
  - "🔴 API 額度 Worker（`CT_RUN_MODE=print`）：不啟動背景子代理、不用 Workflow；yolo 不得問使用者。公開 repo（D176）：不寫家目錄路徑、真名、權杖。Git：只 commit affects_files；不 push。BUG-292 單由塔台改狀態，Worker 不改。"
---

# T1220 — BUG-292：Linux 上 Git 面板的 locale

## 元資料
- **工單編號**：T1220
- **任務名稱**：BUG-292 修正
- **狀態**：DONE
- **建立時間**：2027-01-02 19:20 (UTC+8)
- **開始時間**：2027-01-02 19:25 (UTC+8)
- **完成時間**：2027-01-02 19:30 (UTC+8)
- **intervention_type**：fire-and-forget
- **affects_files**：見 frontmatter

## 工作量預估
- **預估規模**：小
- **Context Window 風險**：低
- **降級策略**：WSL 實測做不到 → 只交單元測試，回報寫「未實測」，仍可 DONE

## 現象（BUG-292）

- 預期：Git 面板錯誤說明下方的 git 原文只有 git / ssh 的輸出。
- 實際：沒有 `en_US.UTF-8` 的 Linux 主機（例：WSL Ubuntu-24.04）上，任何 git 失敗的原文第一行多 `/bin/bash: warning: setlocale: LC_ALL: cannot change locale (en_US.UTF-8)`。Windows 本機沒有。

## 預期產出

- `git.ts`（或 `bat-git-service.ts`）的 locale 判斷與測試、docs 一句說明
- 回報區：改動位置、其他寫死 `en_US.UTF-8` 的地方清單、WSL 實測結果（或未實測）

## 驗收條件

- [x] 關卡全綠（memory_overrides 第 4 點）
- [x] Linux 用 `C.UTF-8`、Windows / macOS 不變（單元測試）
- [x] 既有 git 錯誤分類測試全過

## Sub-session 執行指示

> 開始前把「開始時間」填入系統時間；完成後填回報區並更新狀態與完成時間。

---

## 回報區

> 以下由 sub-session 填寫，請勿在指揮塔 session 中編輯（唯一例外：`### 待塔台決策` 的 `塔台答覆 Q-n` 行由塔台新增）

### 完成狀態
- **狀態**：DONE（三項驗收條件都過）
- **session_id**：548f5ce9-b433-4146-8499-f04bcbd85bcb
- **執行環境**：`CT_MODE=yolo`、`CT_RUN_MODE=print`、`CT_INTERACTIVE=0`；沒有提問、沒有子代理、沒有 Workflow
- **落點檢查**：PASS。C-0 `repo` = `better-agent-terminal`，`basename "$CT_HOME"` = `better-agent-terminal`；C-1 工單在 `$CT_HOME/_ct-workorders/` 下；C-3 `affects_files` 都存在（新測試檔的上層 `electron/__tests__/` 也在）；C-2 工單沒寫 `branch`。`CT_HOME` 已設、`CT_WORKTREE_BRANCH` = `ct/T1220`；`BAT_WORKSPACE_ID` 沒有讀

### 產出摘要

**改動位置**（product commit `f9f5fce1`，在 `ct/T1220`）

- `electron/git/vscode-git/git.ts`
  - 新增匯出函式 `gitChildLocale(platform = process.platform)`，放在 `MAX_CLI_LENGTH` 下面：`linux` → `'C.UTF-8'`，其他平台 → `'en_US.UTF-8'`。
  - `Git.spawn` 的 env 改成 `LC_ALL: gitChildLocale()`、`LANG: gitChildLocale()`，加註 `BAT (T1220)`。`LANGUAGE: 'en'` 與其他鍵、`assign` 的順序都沒動，所以照舊蓋掉繼承來的 locale 和呼叫端傳入的 locale，跟上游一樣。
  - 檔頭保留版權與來源，BAT 修改清單照原格式加第 11 點〈BAT (T1220) changes〉。
  - 其他程式碼沒有重排或重構（為了減少跟 T1219 的合併衝突）。
  - 平台在 spawn 當下讀，所以本機 Linux 版主行程和 Linux headless bat-server 都會套用。
- `electron/__tests__/git-child-locale.test.ts`（新檔，9 個測試）
  - `gitChildLocale`：linux → `C.UTF-8`；win32 / darwin → `en_US.UTF-8`；不帶參數時等於 `process.platform` 的結果。
  - `Git.spawn`（mock `child_process.spawn`，只記錄參數）：暫改 `process.platform` 成 linux / win32 / darwin，確認 `LC_ALL` / `LANG` 分別是 `C.UTF-8` / `en_US.UTF-8` / `en_US.UTF-8`。
  - 繼承來的與呼叫端傳入的 `zh_TW` / `de_DE` locale 會被蓋掉。
  - 其他 env 逐鍵比對不變：`PATH` / `HOME` / `IGitOptions.env` / 呼叫端 env / `VSCODE_GIT_COMMAND` / `LANGUAGE` / `GIT_PAGER` / `GIT_TERMINAL_PROMPT`，`GIT_INDEX_FILE` 照舊去掉。
- `docs/agent-guide/git-write-operations.md`
  - 〈BAT 對移植碼的改動〉加一段「T1220（BUG-292）的改動」：Linux 的 locale 規則、原因、不改 fd guard、不濾錯誤原文。
  - 〈驗證〉加新測試檔一行。
  - 沒動 `bat-git-service.ts`，也沒改 CLAUDE.md。

**repo 內其他寫死 locale 的地方**（用 grep 查 `electron` / `src` / `scripts` 的 `en_US.UTF-8`、`LC_ALL`、`LANG:`）

- Git 面板子程序寫死 `en_US.UTF-8` 的地方只有 `git.ts` 這兩行，已經改了。
- `electron/pty-locale-env.ts`：PTY 的 locale，T0398 已經對 Linux 做過 `C.UTF-8` 判斷。不是 Git 面板，不在 affects_files，沒改。
- `electron/remote/ssh-args.ts:138–140`：ssh 子程序的 `LANG` / `LC_ALL` 用的是 `'C'`，不是 `en_US.UTF-8`，也不是 Git 面板，不在 affects_files，沒改。
- `git-handlers.test.ts:121` 的 `LANG: 'C.UTF-8'` 只是測試資料。

**關卡**（都在 `f9f5fce1` 上跑）

| 關卡 | 結果 |
|---|---|
| `npm run typecheck:electron` | exit 0（0 個錯誤） |
| `npm run typecheck` | exit 0（0 個錯誤） |
| `npx vite build` | exit 0 |
| `npm run test:unit` | 735 個測試檔：732 過、2 略過、1 個檔失敗。12810 個測試：12766 過、44 略過、0 失敗 |

- `test:unit` 那個失敗的檔是 `git-remote-ops.test.ts` 的 `afterAll` 清理（刪暫存目錄）在負載下超過 10 s hook 時限（`Hook timed out in 10000ms`），裡面的測試都過了。這是工單說的負載逾時偶發。
- 單獨重跑 `git-remote-ops.test.ts` 加 `git-child-locale.test.ts`：2 個檔、68 個測試全過，exit 0。
- 既有錯誤分類測試：`git-remote-ops`（T1212，fetch / pull / push 的 stderr 分類）、`git-write-handlers`、`headless-git-write`、`git-hunk-stage`、`git-handlers` 加新測試，6 個檔、132 個測試全過。

**依賴**：worktree 沒有 `node_modules`，照工單用 junction 指到主 checkout，收尾已經移除（只刪連結，主 checkout 的 `node_modules` 還在）。

### WSL 實測

在 WSL `Ubuntu-24.04` 上實測，結果符合預期：舊 env 有 `setlocale` 那一行，新 env 沒有。

- 這台 distro 的 `locale -a` 只有 `C` / `C.utf8` / `POSIX`。
- 重現腳本放在 Windows 暫存目錄，從 WSL 以 `node`（v26）執行，cwd 是 `/tmp`，跑完已刪除。
- 腳本做的事：用 `spawnSync('/bin/bash', ['-c', 'exec -a "$1" "${@:2}"', …, '/usr/bin/git', 'ls-remote', '/nonexistent-t1220-repo'])` 模擬 fd guard 的 bash 包裝，先去掉繼承的 `LANG` / `LC_*`，再帶 Git 面板的 env（`LANGUAGE=en`、`GIT_PAGER=cat`、`GIT_TERMINAL_PROMPT=0`）。
- 結果：

  | 帶的 locale | exit | stderr 行數 | 其中 `setlocale` 行數 | stderr 內容 |
  |---|---|---|---|---|
  | 舊的 `en_US.UTF-8` | 128 | 5 | 1 | 第一行是 `/bin/bash: warning: setlocale: LC_ALL: cannot change locale (en_US.UTF-8)`，後面 4 行是 git 的 `fatal: '/nonexistent-t1220-repo' does not appear to be a git repository` 等 |
  | 新的 `C.UTF-8` | 128 | 4 | 0 | 只有 git 的那 4 行英文原文 |

- 沒動使用者的 bat-server、systemd、profile。沒跑安裝版驗收（照工單由塔台在下一版發版後排）。

### 遭遇問題
- 第一次用 `cmd //c mklink /J` 建 junction 沒有成功，改用 PowerShell `New-Item -ItemType Junction` 才建好。
- 全套 `test:unit` 時 `git-remote-ops.test.ts` 的 afterAll 清理逾時，單獨重跑通過（見〈產出摘要〉的關卡段）。
- 沒有其他問題。

### 隔離分支證據
- branch：`ct/T1220`
- base_sha：`a0560fc9394fcb5579cf13f084f747d5d3ae12f1`
- validated_sha：`f9f5fce1e1b3df236efaf0f120fa7da2b2f5f0de`
- head_sha：`f9f5fce1e1b3df236efaf0f120fa7da2b2f5f0de`
- validated_sha ≠ head_sha 的說明：兩者相同（先 commit 才跑關卡）

### 互動紀錄
- 無（print 模式、yolo，沒有提問；執行中沒有讀到塔台補充段落）

### 回報時間
- 2027-01-02 19:30 (UTC+8)

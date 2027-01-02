---
schema_version: 1
schema_kind: workorder
id: T1220
title: "BUG-292 修正：Linux 主機上 Git 面板的 git 子程序 `LC_ALL` / `LANG` 改用 `C.UTF-8`，git 失敗原文不再多一行 bash setlocale 警告"
type: bugfix
status: IN_PROGRESS
repo: better-agent-terminal
project: BUG-292
priority: P3
sizing: S
isolation: worktree
credit: api
api_max_budget_usd: 11.27
created_at: "2027-01-02T19:20:31+08:00"
started_at: "2027-01-02T19:25:06+08:00"
updated_at: "2027-01-02T19:25:06+08:00"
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
- **狀態**：IN_PROGRESS
- **建立時間**：2027-01-02 19:20 (UTC+8)
- **開始時間**：2027-01-02 19:25 (UTC+8)
- **完成時間**：（Worker 填）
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

- [ ] 關卡全綠（memory_overrides 第 4 點）
- [ ] Linux 用 `C.UTF-8`、Windows / macOS 不變（單元測試）
- [ ] 既有 git 錯誤分類測試全過

## Sub-session 執行指示

> 開始前把「開始時間」填入系統時間；完成後填回報區並更新狀態與完成時間。

---

## 回報區

> 以下由 sub-session 填寫，請勿在指揮塔 session 中編輯（唯一例外：`### 待塔台決策` 的 `塔台答覆 Q-n` 行由塔台新增）

### 完成狀態
- **session_id**：

### 產出摘要

### WSL 實測

### 遭遇問題

### 隔離分支證據
- branch：`ct/T1220`
- base_sha：
- validated_sha：
- head_sha：
- validated_sha ≠ head_sha 的說明：

### 回報時間

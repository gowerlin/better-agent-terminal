---
schema_version: 1
schema_kind: bug
id: BUG-292
title: "Linux 主機（WSL 等）沒有 `en_US.UTF-8` locale 時，Git 面板的 git 失敗原文多一行 `/bin/bash: warning: setlocale: LC_ALL: cannot change locale (en_US.UTF-8)`"
status: FIXED
severity: low
reproducibility: "穩定重現：WSL Ubuntu-24.04（只有 C / C.utf8 / POSIX）遠端視窗，任何 git 失敗（T1215 ⑤ 未知主機）"
created_at: "2027-01-02T19:04:05+08:00"
updated_at: "2027-01-02T23:23:24+08:00"
fixed_in: "fb1a2897（main，T1220 `ct/T1220` f9f5fce1）"
impact:
  - git-panel
links:
  discovered_in: "T1215 安裝版自動化驗收〈觀察〉（D1184）"
  related: [T1212, T1215, T0807, PLAN-081]
---
# BUG-292 — Linux 主機 git 失敗原文多一行 setlocale 警告

| 欄位 | 內容 |
|------|------|
| 嚴重度 | 🟢 low（只是錯誤原文多一行雜訊；分類、說明、耗時都正確） |
| 可重現 | 穩定重現（沒有 `en_US.UTF-8` 的 Linux 主機） |
| **狀態** | ✅ FIXED（T1220 已進 main `fb1a2897`，D1193；待下一版安裝版驗收後 CLOSED） |
| 回報者 | T1215 Worker（安裝版驗收） |

## 現象

- 預期：Git 面板錯誤說明下方的 git 原文只有 git / ssh 的輸出。
- 實際：WSL 遠端視窗 git 原文第一行多了 `/bin/bash: warning: setlocale: LC_ALL: cannot change locale (en_US.UTF-8)`。Windows 本機沒有。

## 原因（T1215 已查證）

- 移植自 VS Code 的 `electron/git/vscode-git/git.ts:568-569` 給 git 子程序固定 `LC_ALL` / `LANG=en_US.UTF-8`。
- bat-server 在 Linux 安裝了 child_process fd guard（`scripts/bat-server.mjs:106` → `electron/child-process-fd-guard.ts`，T0807），每個子程序先經 `/bin/bash` 包裝再 exec；distro 沒有 `en_US.UTF-8` 時 bash 印出這行警告。
- askpass 腳本是 `#!/bin/sh`（dash），git 的 shell 也是 dash，兩者不印（`env -i LC_ALL=en_US.UTF-8 /bin/sh -c true` 無輸出、`/bin/bash -c true` 有）。
- 推論：沒有 `en_US.UTF-8` 的 Linux 主機上，所有 git 失敗的原文都會多這一行；Electron 主行程（本機 Linux 版）也經同一個 fd guard，可能同樣發生（未實測）。

## 修法方向（待開單時決定）

1. Git 面板：Linux 上 `LC_ALL` / `LANG` 改用一定存在的 `C.UTF-8`（注意 git 輸出解析要維持英文訊息；`C.UTF-8` 同樣是英文），標 `BAT (T####)`。
2. 或 fd guard 的 bash 包裝不印 locale 警告（影響所有 child_process，🔴 T0807 的不變式「env、argv 不變」要守住，風險較大）。
3. 或顯示原文前濾掉這一行（治標）。

塔台傾向 1（範圍最小、只動 Git 面板）。

## 修復紀錄

- 2027-01-02 19:20：使用者「BUG-292 也安排」→ 採方向 1，開 T1220（API 額度、worktree，D1188）。
- 2027-01-02 23:23：T1220 DONE（`gitChildLocale(platform)`：linux → `C.UTF-8`，其他平台原值；WSL 最小重現確認警告行消失），U-321：A → 已 ff 進 main `fb1a2897`（D1193）→ FIXED。下一版發佈後於 WSL 遠端視窗以安裝版驗收再 CLOSED。

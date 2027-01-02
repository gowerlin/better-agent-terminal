---
schema_version: 1
schema_kind: workorder
id: T1215
title: "安裝版自動化驗收（A-71）：0.8.5-pre.9 Git 面板 fetch / pull / push、拒絕回答 askpass、逐段 stage、衝突標示——本機視窗＋WSL 遠端視窗（＋SSH 遠端，能架才做）；隔離實例"
type: verification
status: IN_PROGRESS
started_at: "2027-01-02T18:38:59+08:00"
updated_at: "2027-01-02T18:38:59+08:00"
repo: better-agent-terminal
project: PLAN-081
priority: P2
sizing: M
isolation: worktree
created_at: "2027-01-02T18:37:32+08:00"
depends_on: []
related:
  - "A-71：完成（D1181，安裝版 exe ProductVersion 0.8.5.0、`bat-terminal.mjs --version` = v0.8.5-pre.9、`resources/scripts/bat-git-askpass.sh` 存在）"
  - "被驗收：T1211（衝突標示）、T1212（fetch / pull / push＋拒絕回答 askpass，報告的自動化驗收做法可沿用）、T1213（逐段 stage / unstage）；未實測清單見三張工單回報區〈未實測項目〉"
  - "範本：T1208（`e2e/t1208-acceptance-wsl-git-write.spec.ts`：隔離 runtime、WSL 測試 bat-server、測試 repo）、T1200 / T1189（安裝版 spec 與 `e2e/fixtures/installed-version.ts`）"
affects_files:
  - e2e/t1215-acceptance-pre9-git-panel.spec.ts
  - _ct-workorders/T1215-acceptance-pre9-git-panel.md
renew_count: 0
worker_question_timeout: 30
interaction:
  mode_hint: yolo
  interactive: false
  intervention_type: context-dependent
memory_overrides:
  - "🔴 只新增一個 spec `e2e/t1215-acceptance-pre9-git-panel.spec.ts`（opt-in 環境變數，照 t1208 / t1200 的寫法），不改產品程式或其他測試檔。spec 問題就修 spec；發現產品問題 → 不修，回報區寫證據（步驟、預期、實際、截圖路徑寫 `<temp>`）、標 PARTIAL，由塔台開 BUG。"
  - "🔴 驗收的是**已安裝**的 `C:\\Program Files\\BetterAgentTerminal`（0.8.5-pre.9）：`BAT_E2E_EXECUTABLE` 指向安裝版 exe、`BAT_E2E_EXPECT_VERSION` = `0.8.5-pre.9`；隔離 runtime（`--runtime=e2e-t1215-<ts>`，自己的 userData）。🔴 不碰使用者正在用的 BAT（不關、不重開、不改 settings / 工作區 / Terminal Server）、不重裝。"
  - "🔴 測試環境全部自建、用完刪除：系統暫存目錄的本機裸 repo（`file://`，注意 T1212 發現 Git for Windows 要寫 `file://C:/…`）＋只聽 `127.0.0.1` 的暫存 SSH 伺服器（沿用 T1212 PoC：暫存主機金鑰、無密碼 / 有密碼兩把暫存金鑰）；自建 `HOME` / `GIT_CONFIG_GLOBAL`＋`GIT_CONFIG_NOSYSTEM=1`、假帳密。🔴 不碰使用者的 credential store、Windows 認證管理員、`~/.ssh`、ssh-agent、全域 git 設定；不連真實遠端；不在使用者桌面跳 GCM / pinentry 視窗。"
  - "🔴 A 段（本機視窗）：Git 面板 ① fetch / pull / push 成功；② push 被拒 → 提示先拉取＋「拉取」；③ pull 分歧 → 三選一（選 rebase）後成功；④ 沒有上游 → 「發佈分支」；⑤ 未知主機（ssh）→ 1 s 內失敗並顯示主機金鑰說明＋「在終端機開啟」（按下後新分頁有預填指令、🔴 沒有執行）；⑥ 有密碼的金鑰 → 1 s 內失敗並顯示金鑰說明；⑦ 逐段：兩個 hunk 的檔只暫存第一段、再取消暫存，`git show :<path>` 符合預期；CRLF 檔一次；⑧ 衝突檔獨立一組、標示「衝突」、「在 VS Code 開啟」可按（🔴 不真的開 VS Code：只驗證按鈕狀態，或攔截呼叫）；⑨ 截圖 Git 面板上方列、錯誤說明、逐段 diff 各一張（存 `<temp>`），回報區描述版面是否正常。"
  - "🔴 B 段（WSL 遠端視窗，Ubuntu-24.04 或 `BAT_E2E_T1215_DISTRO`）：照 T1208 用與安裝版**同版號**的 server bundle（GitHub Release `server-bundle-v0.8.5-pre.9` 或精靈 cache 的同版 bundle）解到 `/tmp/bat-e2e-t1215` 以測試專用 port / data dir 起 headless bat-server，🔴 不動使用者的 `~/.local/bat-server`、systemd unit、keep-alive 與既有 profile；測試 repo 在 `/tmp/bat-e2e-t1215-repo`。跑 A 段的 ①～⑦，另確認 ⑩ server bundle 內的 `bat-git-askpass.sh` 可執行（mode 755）且 ⑤ 的 stderr 分類是 `host-key`；⑪ 衝突時「在 VS Code 開啟」在遠端視窗停用並顯示原因。結束後停掉測試 server、刪掉兩個 `/tmp` 目錄。"
  - "🔴 C 段（SSH 遠端，選做）：能在 WSL 內以只聽 `127.0.0.1` 的暫存 sshd（暫存主機金鑰、暫存使用者金鑰）讓隔離實例建立 SSH profile 連到測試 bat-server 就跑 ① 與 ⑦；架不起來（需要 sudo、精靈流程無法自動化等）就略過並寫原因，🔴 不為此改系統設定或裝套件。Docker：本機沒有 Docker（塔台已查），寫「不適用」。"
  - "🔴 判定：A、B 全部 PASS → DONE；任一產品問題 → PARTIAL。跑兩次確認穩定。公開 repo（D176）：spec、回報不寫家目錄路徑、客戶名、key、權杖；路徑寫 `<temp>`。yolo：問題依 ct-exec § Questions For Tower 問塔台。Git：只 commit `affects_files`；不 push。"
---

# T1215 — 安裝版自動化驗收：0.8.5-pre.9 Git 面板

## 元資料
- **工單編號**：T1215
- **狀態**：IN_PROGRESS
- **建立時間**：2027-01-02 18:37 (UTC+8)
- **intervention_type**：context-dependent

## 目標

以已安裝的 0.8.5-pre.9 自動化驗收 T1211～T1213 的 Git 面板新功能，補上三張工單沒有實測的部分：實機視窗與版面、遠端視窗（WSL，能架的話 SSH）、askpass 腳本在安裝目錄與 server bundle 可執行。

## 範圍

見 memory_overrides。

## 驗收

- A 段（本機）、B 段（WSL）全部 PASS，跑兩次穩定
- C 段有做就 PASS，沒做寫原因；Docker 不適用
- 測試環境全部清掉，沒有碰使用者的 BAT、憑證與設定

## 預期產出

- `e2e/t1215-acceptance-pre9-git-panel.spec.ts`
- 回報區：每段每項的結果表（含毫秒）、截圖描述、未測項目與原因

---

## 回報區

> 以下由 sub-session 填寫，請勿在指揮塔 session 中編輯

---
schema_version: 1
schema_kind: workorder
id: T1209
title: "研究（PLAN-081）：Git 面板 fetch / pull / push 與認證——只靠 credential helper / SSH agent 夠不夠、要不要在 BAT 內輸入密碼（askpass），含資安評估與遠端（WSL / SSH / Docker）行為（唯讀）"
type: research
status: PENDING
repo: better-agent-terminal
project: PLAN-081
priority: P2
sizing: M
created_at: "2027-01-02T16:32:35+08:00"
depends_on: []
related:
  - "U-308：A（D1167）"
  - "T1202（PoC：`electron/git/vscode-git/`、`bat-git-service.ts`，`GIT_TERMINAL_PROMPT=0`、沒有 askpass）、T1208（WSL 遠端驗收）；T1199 報告 `_ct-workorders/research/T1199-vscode-git-extension-reuse.md` §5（fetch / pull / push 列）、§7 下一步 1；`docs/agent-guide/git-write-operations.md`"
  - "VS Code `extensions/git` 的 askpass 設計（`askpass.ts`、`askpass-main.ts`、`ipc/`、`GIT_ASKPASS` / `SSH_ASKPASS` / `VSCODE_GIT_ASKPASS_*`；@ `3d82c900`）"
  - "BAT 相關規則：CLAUDE.md「Child Process Spawning」「Remote 資安（PLAN-018 T0182）」「遠端 Tower 通知（PLAN-036 K）」（權杖、`HELPER_CHANNEL_ROLES`）「API 額度模式（PLAN-078）」（秘密只在主行程記憶體、日誌與 IPC 不含秘密的寫法可參考）「PTY env 唯一組裝點」"
affects_files:
  - _ct-workorders/T1209-research-git-remote-ops-auth.md
  - _ct-workorders/research/T1209-git-remote-ops-auth.md
renew_count: 0
worker_question_timeout: 30
interaction:
  mode_hint: yolo
  interactive: false
  intervention_type: context-dependent
memory_overrides:
  - "🔴 唯讀研究：repo 只能寫本工單檔與報告 `_ct-workorders/research/T1209-git-remote-ops-auth.md`（給人看），commit 只列這兩個路徑（`git commit --only …`）。不改產品程式、不加相依、不開 BUG / PLAN、不改 `_ct-workorders/_*`。可在系統暫存目錄寫 PoC（例：本機裸 repo＋`file://` 或本機 sshd 的 fetch / push 試驗），不進 repo，用完刪除。不切分支、不 push 任何東西到真的遠端。"
  - "🔴 不碰使用者的憑證：不讀、不寫、不列出使用者的 git credential store、Windows 認證管理員、`~/.ssh`、`~/.gitconfig` 的 credential 設定、ssh-agent 內的金鑰；要看行為就用暫存目錄內自建的 `HOME` / `GIT_CONFIG_GLOBAL` / 假帳密。不連 GitHub 等真實遠端做認證測試。不干擾使用者正在用的 BAT。"
  - "🔴 至少回答：① 現在（`GIT_TERMINAL_PROMPT=0`、無 askpass）在本機 Windows（Git for Windows＋GCM）、WSL、SSH 遠端、Docker 遠端各自 fetch / pull / push 會怎樣（成功 / 卡住 / 立即失敗與錯誤訊息），哪些情境只靠既有 credential helper / SSH agent 就能用；② 若要在 BAT 內輸入密碼 / passphrase：VS Code 的 askpass 流程、移植到 BAT 要改哪些地方（主行程、headless、WSS 把提示送到 client 視窗）、秘密經過哪些行程與通道、怎麼做到不落地 / 不進日誌 / helper 拿不到；③ GPG 簽章要密碼（目前 60 s 逾時）的處理選項；④ pull 的合併 / rebase 策略、push 被拒（non-fast-forward）、upstream 未設定、長時間操作的進度與取消；⑤ 推薦方案與分階段（例：先只做「不需輸入」的 fetch / pull / push＋清楚的錯誤提示，再決定 askpass），每階段工作量估計與資安風險。"
  - "🔴 事實與推論分開；引用附檔案路徑 / 行號或連結＋版本。報告結論摘要放最前面。收工時把報告列進 frontmatter `deliverables`。"
  - "🔴 公開 repo（D176）：回報不寫家目錄路徑、真名、帳號、權杖、任何密碼片段。yolo：不得問使用者；問題依 ct-exec § Questions For Tower 問塔台。不送 API 請求。"
---

# T1209 — 研究：Git 面板 fetch / pull / push 與認證

## 研究目標

PLAN-081 PoC（T1202）讓 Git 面板能 stage / commit，但 fetch / pull / push 與需要輸入密碼的情境都還沒做。要決定：只靠使用者既有的 credential helper / SSH agent 是否足夠，還是要在 BAT 內提供輸入密碼（askpass），以及這件事的資安代價；並給出可分階段實作的推薦方案。

## 研究指引

見 memory_overrides 第 3、4 點。推薦要明確，並寫出「不做 askpass」時使用者會看到什麼、怎麼自己處理。

---

## 回報區

> 以下由 sub-session 填寫，請勿在指揮塔 session 中編輯

### 完成狀態

### 互動紀錄

### 調查結論

### 建議方向

### 建議下一步

### Renew 歷程
無

### 遭遇問題

### 回報時間

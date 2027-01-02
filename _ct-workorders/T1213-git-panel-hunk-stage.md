---
schema_version: 1
schema_kind: workorder
id: T1213
title: "Git 面板逐段 stage / unstage P1（PLAN-081）：host 重建 index blob（方案 C）＋「已暫存」/「變更」各看自己的 diff＋hunk「暫存此段」/「取消暫存此段」"
type: implementation
status: IN_PROGRESS
repo: better-agent-terminal
project: PLAN-081
priority: P2
sizing: M
isolation: worktree
credit: api
api_max_budget_usd: 15.21
created_at: "2027-01-02T17:42:51+08:00"
started_at: "2027-01-02T17:44:26+08:00"
updated_at: "2027-01-02T17:44:26+08:00"
depends_on: []
related:
  - "U-312：A（D1176）；U-311：A（D1174）；T1210 研究（D1170）報告 `_ct-workorders/research/T1210-git-partial-stage-diff.md`：§4.2 方案 C、§4.3 PoC 案例（全部要變成單元測試）、§4.4 邊界與規則、§5 遠端 channel 形狀、§6 P1 範圍"
  - "T1202 PoC（stage / unstage / commit）、T1211 衝突標示、T1212 fetch / pull / push（`git.ts` 已有 `onOutput` / `idleTimeoutMs`、`refusingAskpassEnv`，本單在其上加 Buffer 版 exec）；都已在 `main`"
  - "CLAUDE.md「Git 面板的寫入操作（PLAN-081 / T1202）」「Child Process Spawning」「遠端 Tower 通知（PLAN-036 K）」（`HELPER_CHANNEL_ROLES`）；`docs/agent-guide/git-write-operations.md`"
affects_files:
  - electron/git/vscode-git/**
  - electron/handlers/git.ts
  - electron/preload.ts
  - electron/remote/headless-channel-status.ts
  - electron/remote/path-aware-channels.ts
  - electron/remote/protocol.ts
  - electron/remote/__tests__/path-aware-channels-coverage.test.ts
  - electron/__tests__/**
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
  - _ct-workorders/T1213-git-panel-hunk-stage.md
renew_count: 0
worker_question_timeout: 0
interaction:
  mode_hint: yolo
  interactive: false
  intervention_type: context-dependent
memory_overrides:
  - "🔴 範圍＝T1210 報告 §6 的 P1，不做 P2（逐行選取）與 P3（上色、並排、虛擬捲動）：新 channel `git:file-diff(cwd, path, side: 'unstaged' | 'staged')` 與 `git:stage-hunks`（名稱可依 §5 調整，例 `git:stage-lines` 但只收整個 hunk），形狀照報告 §5：只傳 hunk 索引與 host 算的 `diffId`，不傳內容；host 重跑 diff 比對 `diffId`，不符回 `STALE`、畫面重讀。🔴 兩個都進 `PROXIED_CHANNELS`、`path-aware-channels.ts`（`first-string`）、headless channel 狀態表；不進 `HELPER_CHANNEL_ROLES`、handler 另拒 `ctx.helper`；本機與 headless 共用同一實作；既有 `git:*`（含 `git:diff`、T1212 的 channel）參數與回傳不變。"
  - "🔴 方案 C（報告 §4.2）：stage = 以 `git show :<path>` 的 bytes 為基底、依 `git diff`（index vs 工作目錄）選中的 hunk 逐行重建；unstage = 以 `HEAD:<path>` 為基底、套用 `git diff --cached` 中**沒選**的 hunk；每一行 context / `-` 都和基底比對，不符回 STALE；`hash-object -w --stdin`（🔴 **不帶 `--path`**）→ `update-index --cacheinfo <index 的 mode>,<hash>,<path>`。重建函式做成純函式，§4.3 表的全部案例（CRLF 三種組合、index 存 CRLF 後開 autocrlf、末行無換行兩案例含「只選標記後的行」、Big5、二進位拒絕、`git mv` 後改內容、`100755` 保留、部分 unstage、過期 STALE）都寫成單元測試，另用系統暫存目錄的真 git repo 跑一次整合測試。`git.ts` 補 Buffer 版 stdin / stdout（標 `BAT (T1213)`，檔頭版權與來源保留），host 處理原始 bytes、給畫面的文字另外解碼。"
  - "🔴 只能整檔（報告 §4.4，畫面顯示「只能整檔」並沿用既有整檔 stage / unstage）：二進位、超過 `git:diff` 的 5 MB 上限、rename 的部分 unstage、未追蹤檔的部分 stage（P1 不做，P2 再補；🔴 不得先 `git add -N`）、`git check-attr filter` 有值（LFS 等）、子模組、只改 mode、UTF-16 等非 ASCII 相容編碼、sparse index / `skip-worktree`。取 diff 固定 `--no-color --no-ext-diff --no-textconv --src-prefix=a/ --dst-prefix=b/`。子程序規則照 T1202：`spawn`＋timeout、`GIT_TERMINAL_PROMPT=0`、Windows `-c core.longpaths=true`、路徑放 `--` 後並經 `resolveRepoPaths`、內容走 stdin；日誌不記路徑與內容。"
  - "🔴 畫面：點「已暫存」/「變更」的檔案時帶上 `side`，各看自己那一份 diff（擴充 `GitPanel.tsx` 既有 `DiffView` 或在 `src/components/git-panel/` 新增元件，🔴 不新增前端相依）；hunk 標頭加「暫存此段」/「取消暫存此段」；成功後重讀變更清單與 diff；STALE 顯示「檔案已變更，已重新讀取」並重讀。遠端視窗照常可用；舊 bat-server 沒有新 channel 時停用按鈕（沿用 `unsupportedRemoteChannel`）。衝突檔不提供逐段（維持 T1211 的提示）。三語系字串。不做「捨棄選取的變更」。"
  - "🔴 關卡：`npm run typecheck` = 0、`npm run typecheck:electron` = 0、`npm run test:unit` 綠（負載逾時的既知偶發單跑通過即可）、`npm run test:legacy` 綠、`npx vite build` exit 0。既有 stage / unstage / commit / 衝突標示 / fetch / pull / push 測試全過（不回歸）。docs：`git-write-operations.md` 補逐段 stage 的規則與已知限制；CLAUDE.md 只在「Git 面板的寫入操作」節改，仍 ≤ 6 行，全檔不得超過目前字元數（上限 100,000，要同時精簡）。不跑 e2e 與實機；worktree 沒有 `node_modules` 時以 junction 指到主 checkout，收尾移除。"
  - "🔴 API 額度 Worker（`CT_RUN_MODE=print`）：不啟動背景子代理、不用 Workflow；範圍太大時的停止條件：host 重建函式＋兩個 channel＋單元 / 整合測試先完成並過關卡，畫面做不完就回報 PARTIAL 並列出剩下的項目，不要犧牲關卡。公開 repo（D176）：不寫家目錄路徑、真名、權杖。yolo：不得問使用者。Git：只 commit affects_files；不 push。"
---

# T1213 — Git 面板逐段 stage / unstage（P1）

## 元資料
- **工單編號**：T1213
- **狀態**：IN_PROGRESS
- **建立時間**：2027-01-02 17:42 (UTC+8)
- **intervention_type**：context-dependent

## 目標

Git 面板可以一段一段（hunk）暫存與取消暫存：點「變更」裡的檔案看工作目錄對 index 的 diff、按「暫存此段」；點「已暫存」的檔案看 index 對 HEAD 的 diff、按「取消暫存此段」。寫進 index 的內容由 host 以方案 C 重建，錯誤時拒絕而不是寫壞 index。

## 範圍

見 memory_overrides。依據 T1210 報告 §4.2～§4.4、§5、§6 P1。逐行選取（P2）不在本單。

## 驗收

- 關卡全綠（memory_overrides 第 5 點）
- §4.3 全部案例的單元測試＋真 git repo 整合測試通過
- 「只能整檔」的情況都不提供逐段按鈕
- 既有 Git 面板功能不回歸

## 預期產出

- 產品程式與測試、`docs/agent-guide/git-write-operations.md` 更新
- 回報區列：新 channel 形狀、「只能整檔」判斷表、測試案例對照表、未實測項目

---

## 回報區

> 以下由 sub-session 填寫，請勿在指揮塔 session 中編輯

---
schema_version: 1
schema_kind: workorder
id: T1221
title: "合併 T1219 ＋ T1218 → main（PLAN-081 P2 逐行 stage＋PLAN-080 驗收 spec；main 已含 T1220 產品變更，需重跑關卡）"
type: chore
status: PENDING
repo: better-agent-terminal
project: "PLAN-081 / PLAN-080"
sizing: S
created_at: "2027-01-02T23:23:24+08:00"
kind: merge
merges:
  - T1219
  - T1218
merge_mode: conflict
integration_worktree: "D:/ForgejoGit/@Gower_Labs/BMad-Guide/better-agent-terminal/.ct-integration/better-agent-terminal"
base_main_sha: "fb1a2897babf60b2a5ea26dcea8bccce65866eba"
merge_target: main
credit: api
api_max_budget_usd: 3.27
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
  - e2e/t1218-acceptance-decision-index-archive.spec.ts
  - _ct-workorders/T1221-merge-t1219-t1218-into-main.md
renew_count: 0
worker_question_timeout: 0
interaction:
  mode_hint: yolo
  interactive: false
  intervention_type: decision-requiring
memory_overrides:
  - "🔴 只在整合 worktree 工作；不動主 checkout、不動 `ct/T1219` / `ct/T1218` 的 worktree；不 ff `main`、不 push、不 `--force` / `reset --hard` / rebase。Windows 的 git 一律加 `-c core.longpaths=true`。"
  - "🔴 合併分支用 `ct-merge/T1219`（`ct-merge/T1218` 已存在，是 main 前進前的舊合併結果，不得使用、不得覆寫、不得刪除）；`ct-merge/T1219` 已存在就停下回報。"
  - "🔴 合併結果相對 `base_main_sha` 只應含上方 `affects_files`（`_ct-workorders/**` 不算）。`merge-tree` 對目前 `main` 各自預測無衝突；若仍有衝突：文件類（`docs/agent-guide/git-write-operations.md`、CLAUDE.md）兩邊內容都保留（T1220 的 locale 段與 T1219 的逐行段）；`electron/git/vscode-git/git.ts` 衝突時保留 T1220 的 `gitChildLocale` 與 T1219 的改動；需要改邏輯或範圍外的檔 → 停下回報 `PARTIAL`，不自行擴大範圍。"
  - "🔴 API 額度 Worker（`CT_RUN_MODE=print`）：不啟動背景子代理、不用 Workflow；yolo 不得問使用者。不跑 e2e、不碰使用者正在用的 BAT、不觸發 GitHub workflow。公開 repo（D176）：不寫家目錄路徑、真名、權杖。Git：只 commit 本工單檔（合併本身由 merge commit 記錄）；不 push。"
---

# T1221 — 合併 T1219 ＋ T1218 → main

## 元資料

- **工單編號**：T1221
- **任務名稱**：合併 T1219 ＋ T1218 → main
- **狀態**：PENDING
- **合併模式**：② 衝突解決（`merge-tree` 對目前 `main` 各自預測無衝突；不能塔台直接合併的原因是兩張的 base 之後 `main` 多了 T1220 的產品變更（`electron/git/vscode-git/git.ts`、`electron/__tests__/git-child-locale.test.ts`、`docs/agent-guide/git-write-operations.md`），T1219 又改到同一個檔與同一份 docs，需在合併結果上重跑關卡）
- **整合 worktree**：`D:/ForgejoGit/@Gower_Labs/BMad-Guide/better-agent-terminal/.ct-integration/better-agent-terminal`（detached 在 `fb1a2897`、乾淨）
- **base_main_sha**：`fb1a2897babf60b2a5ea26dcea8bccce65866eba`
- 使用者授權：U-322：A（T1218 合併進 main，D1194）；T1219 的 ff 在本單收單時經斷點 E 再問。

## 任務指令

依 control-tower `references/merge-workorder.md` 的 ② 規則與 § 共同護欄執行。兩個分支合在同一條合併分支：

1. 確認整合 worktree 乾淨（`status --porcelain` 為空）→ `switch -c ct-merge/T1219 fb1a2897babf60b2a5ea26dcea8bccce65866eba`。
2. `merge --no-ff -m "merge(ct): T1219 git panel line-level stage / unstage (PLAN-081 P2)" ct/T1219`（head 應為 `3d6f80ce9106c49b85bd7093a17a8a52e9703ee9`）。
3. `merge --no-ff -m "merge(ct): T1218 PLAN-080 acceptance spec for decision index archive" ct/T1218`（head 應為 `0228f87fd031a1d0ce3b8cfaff747261f878a8bc`）。
4. 整合 worktree 已有 `node_modules` 且 `package-lock.json` 相對 `base_main_sha` 沒變 → 直接用；否則 `npm ci` 與 `node node_modules/electron/install.js`。在最終 merge commit 上跑：
   - `npm run typecheck`、`npm run typecheck:electron`（基線 0 / 0）
   - `npm run test:unit` 全套（記數量；負載逾時的既知偶發單獨重跑 1 次再判定，記錄）
   - `npm run test:legacy`
   - `npx vite build`（exit 0）
   - `npx playwright test e2e/t1218-acceptance-decision-index-archive.spec.ts --list`（只確認 spec 能載入，不執行）
5. 確認 `git.ts` 同時有 T1220 的 `gitChildLocale` 與 T1219 的改動、`git-write-operations.md` 兩段都在、CLAUDE.md 字元數 ≤ 100,000。
6. 回報區填 merge_commit（兩個）、各自 parent1 / parent2、驗收結果與 SHA、範圍外檔案（相對 `base_main_sha`，`_ct-workorders/**` 不算）、衝突與解法。

## 驗收條件

- 兩個 merge commit 的 parent2 分別等於上方兩個 head；最終 head 的變更相對 `base_main_sha` 只有 `affects_files`。
- typecheck 0 / 0、`test:unit` 全過、`test:legacy` 全過、`vite build` OK、T1218 spec 可列出。

---

## 回報區

- merge_commit：
- 合併 commit 的 parent1 / parent2：
- 驗收結果（跑在哪個 SHA）：
- 範圍外檔案：
- 衝突檔逐一說明：

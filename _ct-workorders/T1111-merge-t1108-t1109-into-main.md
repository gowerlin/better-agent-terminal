---
schema_version: 1
schema_kind: workorder
id: T1111
title: "合併 T1108 ＋ T1109 → main（PR #41 參考實作 ①②；main 已含 T1107 產品變更，需重跑驗證）"
type: chore
status: PENDING
repo: better-agent-terminal
project: "PR #41 參考實作"
created_at: "2026-12-10T23:28:45+08:00"
updated_at: "2026-12-10T23:28:45+08:00"
kind: merge
merges:
  - T1108
  - T1109
merge_mode: conflict
integration_worktree: "D:/ForgejoGit/@Gower_Labs/BMad-Guide/better-agent-terminal/.ct-integration/better-agent-terminal"
base_main_sha: "e857f1d0172b86151b611f59bc972bef731a693c"
merge_target: main
affects_files:
  - CLAUDE.md
  - docs/agent-guide/tower-inbox.md
  - docs/agent-guide/README.md
  - docs/agent-guide/terminal-links.md
  - src/components/__tests__/inbox-markdown-links-t1108.test.tsx
  - src/components/inbox/InboxRefText.tsx
  - src/lib/__tests__/inbox-file-refs.test.ts
  - src/lib/inbox-file-refs.ts
  - electron/__tests__/open-external-guard.test.ts
  - electron/open-external-guard.ts
  - src/components/FileTree.tsx
  - src/components/__tests__/file-tree-unsupported-card-t1109.test.tsx
  - src/lib/__tests__/file-preview-open.test.ts
  - src/lib/file-preview-open.ts
  - src/locales/en.json
  - src/locales/zh-CN.json
  - src/locales/zh-TW.json
  - src/styles/file-browser.css
renew_count: 0
worker_question_timeout: 30
interaction:
  mode_hint: yolo
  interactive: false
  intervention_type: decision-requiring
memory_overrides:
  - "🔴 只在整合 worktree 工作；不動主 checkout、不動 `ct/T1108` / `ct/T1109` 的 worktree；不 ff `main`、不 push、不 `--force` / `reset --hard` / rebase。Windows 的 git 一律加 `-c core.longpaths=true`。"
  - "🔴 合併結果相對 `base_main_sha` 只應含上方 `affects_files`（`_ct-workorders/**` 不算）。文件類衝突（CLAUDE.md、`docs/agent-guide/tower-inbox.md`）兩邊內容都保留；程式碼衝突或需要改範圍外的檔 → 停下回報 `PARTIAL`，不自行擴大範圍。"
  - "🔴 e2e 只用隔離實例與 fake API；不碰使用者正在用的 BAT；不觸發 GitHub workflow。"
---

# T1111 — 合併 T1108 ＋ T1109 → main

## 元資料

- **合併模式**：② 衝突解決（`merge-tree` 對目前 `main` 各自預測無衝突；不能塔台直接合併的原因是兩張的 base `15f843a9` 之後 `main` 多了 T1107 的產品變更（`electron/main.ts`、`preload.ts`、`TerminalPanel.tsx`、`profile-window-front.ts`、CLAUDE.md、`docs/agent-guide/tower-inbox.md` 等），需在合併結果上重跑驗證；T1108 與 T1109 彼此也可能在 CLAUDE.md 相鄰處重疊）
- **整合 worktree**：`D:/ForgejoGit/@Gower_Labs/BMad-Guide/better-agent-terminal/.ct-integration/better-agent-terminal`（detached、乾淨）
- **base_main_sha**：`e857f1d0172b86151b611f59bc972bef731a693c`
- 使用者授權（U-192：A，D854）：本批合併結果通過〈收單 SHA 比對五步〉後由塔台 ff。

## 任務指令

依 control-tower `references/merge-workorder.md` 的 ② 規則與 § 共同護欄執行。兩個分支合在同一條合併分支：

1. 確認整合 worktree 乾淨 → `switch -c ct-merge/T1108 e857f1d0172b86151b611f59bc972bef731a693c`（分支已存在就停下回報）。
2. `merge --no-ff -m "merge(ct): T1108 inbox file refs CJK path and Markdown links (Refs #41)" ct/T1108`（head 應為 `a9e601a31ea5cfbea1aaa705e39725421b4a5132`）。
3. `merge --no-ff -m "merge(ct): T1109 file preview open externally and macro Office confirm (Refs #41)" ct/T1109`（head 應為 `c62e60848a44ae20498e16f89c08ab1bbac70511`）。
4. 整合 worktree 內 `npm ci`、`node node_modules/electron/install.js`、`npx vite build`，在最終 merge commit 上跑：
   - `npm run typecheck`、`npm run typecheck:electron`（基線 0 / 0）
   - `npm run test:unit` 全套（記數量；與本單無關的負載逾時單獨重跑 1 次再判定，記錄）
   - e2e `e2e/t1104-acceptance-pre1-a.spec.ts -g "BUG-270"`（T1107 的斷言）1 次
5. 回報區填 merge_commit（兩個）、各自 parent1 / parent2、驗收結果與 SHA、範圍外檔案（相對 `base_main_sha`，`_ct-workorders/**` 不算）、衝突與解法。

## 驗收條件

- 兩個 merge commit 的 parent2 分別等於上方兩個 head；最終 head 的變更相對 `base_main_sha` 只有 `affects_files`。
- typecheck 0 / 0、`test:unit` 全過、`vite build` OK、t1104 BUG-270 通過（或寫明失敗與原因）。

---

## 回報區

> 由 Worker 填寫。

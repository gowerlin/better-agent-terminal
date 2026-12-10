---
schema_version: 1
schema_kind: workorder
id: T1114
title: "合併 T1112 ＋ T1113 → main（點提醒拉到前面可設定、產出文件讀取端；兩張 base 不同、三語檔與 CLAUDE.md 重疊，需重跑驗證）"
type: chore
status: IN_PROGRESS
repo: better-agent-terminal
project: "0.8.3-pre.2 批次"
created_at: "2026-12-11T00:08:25+08:00"
started_at: "2026-12-11T00:09:18+08:00"
updated_at: "2026-12-11T00:09:18+08:00"
kind: merge
merges:
  - T1112
  - T1113
merge_mode: conflict
integration_worktree: "D:/ForgejoGit/@Gower_Labs/BMad-Guide/better-agent-terminal/.ct-integration/better-agent-terminal"
base_main_sha: "9e6d65eab3382c1d30add95c12f0ba3db662f3e6"
merge_target: main
affects_files:
  - CLAUDE.md
  - docs/agent-guide/tower-inbox.md
  - docs/agent-guide/README.md
  - docs/agent-guide/deliverables.md
  - src/components/SettingsPanel.tsx
  - src/components/TerminalPanel.tsx
  - src/components/__tests__/notify-hold-reminder-bring-front.test.tsx
  - src/lib/__tests__/window-bring-self-to-front.test.ts
  - src/lib/profile-window-front.ts
  - src/locales/en.json
  - src/locales/zh-CN.json
  - src/locales/zh-TW.json
  - src/stores/settings-store.ts
  - src/types/index.ts
  - src/components/ControlTowerDeliverablesView.tsx
  - src/components/ControlTowerPanel.tsx
  - src/components/FileTree.tsx
  - src/components/InboxPanel.tsx
  - src/components/__tests__/deliverables-t1113.test.tsx
  - src/components/inbox/DeliverableVersions.tsx
  - src/components/inbox/InboxDataSource.tsx
  - src/components/inbox/InboxDeliverablesSection.tsx
  - src/hooks/useDeliverables.ts
  - src/hooks/useIsRemoteWindow.ts
  - src/lib/__tests__/ct-deliverables.test.ts
  - src/lib/ct-deliverables.ts
  - src/state/fileTreeRevealBus.ts
  - src/state/openFileInFilesTab.ts
  - src/stores/__tests__/deliverables-seen-store.test.ts
  - src/stores/deliverables-seen-store.ts
  - src/stores/inbox-store.ts
  - src/styles/control-tower.css
  - src/styles/file-browser.css
  - src/styles/inbox.css
  - src/types/__tests__/fixtures/ct-deliverables-v6100/
  - src/types/control-tower.ts
renew_count: 0
worker_question_timeout: 30
interaction:
  mode_hint: yolo
  interactive: false
  intervention_type: decision-requiring
memory_overrides:
  - "🔴 只在整合 worktree 工作；不動主 checkout、不動 `ct/T1112` / `ct/T1113` 的 worktree；不 ff `main`、不 push、不 `--force` / `reset --hard` / rebase。Windows 的 git 一律加 `-c core.longpaths=true`。"
  - "🔴 合併結果相對 `base_main_sha` 只應含上方 `affects_files`（`_ct-workorders/**` 不算）。兩張都改 CLAUDE.md 與三個語系檔：文件與語系鍵衝突兩邊都保留（JSON 合併後必須是合法 JSON、鍵不重複、三語鍵集合一致）；程式碼衝突或需要改範圍外的檔 → 停下回報 `PARTIAL`，不自行擴大範圍。"
  - "🔴 e2e 只用隔離實例與 fake API；不碰使用者正在用的 BAT；不觸發 GitHub workflow。"
---

# T1114 — 合併 T1112 ＋ T1113 → main

## 元資料

- **合併模式**：② 衝突解決。T1112（base `23acf161`）開工後 `main` 合進 T1110 的產品變更；T1113（base `5dd651d8`）與 T1112 同改 CLAUDE.md 與三個語系檔。需在合併結果上重跑驗證。
- **整合 worktree**：`D:/ForgejoGit/@Gower_Labs/BMad-Guide/better-agent-terminal/.ct-integration/better-agent-terminal`（detached、乾淨）
- **base_main_sha**：`9e6d65eab3382c1d30add95c12f0ba3db662f3e6`
- 使用者授權（U-192：A，D854）：本批合併結果通過〈收單 SHA 比對五步〉後由塔台 ff。

## 任務指令

依 control-tower `references/merge-workorder.md` 的 ② 規則與 § 共同護欄執行。兩個分支合在同一條合併分支：

1. 確認整合 worktree 乾淨 → `switch -c ct-merge/T1112 9e6d65eab3382c1d30add95c12f0ba3db662f3e6`（分支已存在就停下回報）。
2. `merge --no-ff -m "merge(ct): T1112 notify reminder bring-to-front setting" ct/T1112`（head 應為 `80a88e7137bf42c2ac655647b91c35ba55cbcea4`）。
3. `merge --no-ff -m "merge(ct): T1113 deliverables reader, inbox section and tower tab (Refs #41)" ct/T1113`（head 應為 `323dd546757ef12be25088ac131f031794f2490a`）。
4. 整合 worktree 內 `npm ci`、`node node_modules/electron/install.js`、`npx vite build`，在最終 merge commit 上跑：
   - `npm run typecheck`、`npm run typecheck:electron`（基線 0 / 0）
   - `npm run test:unit` 全套（記數量；與本單無關的負載逾時單獨重跑 1 次再判定並記錄）；`src/locales/__tests__/i18n-completeness.test.ts` 必須通過
   - e2e `e2e/t1104-acceptance-pre1-a.spec.ts -g "BUG-270"` 1 次
5. 回報區填 merge_commit（兩個）、各自 parent1 / parent2、驗收結果與 SHA、範圍外檔案、衝突與解法。

## 驗收條件

- 兩個 merge commit 的 parent2 分別等於上方兩個 head；最終 head 相對 `base_main_sha` 只有 `affects_files`。
- typecheck 0 / 0、`test:unit` 全過、`vite build` OK、t1104 BUG-270 通過（或寫明失敗與原因）。

---

## 回報區

> 由 Worker 填寫。

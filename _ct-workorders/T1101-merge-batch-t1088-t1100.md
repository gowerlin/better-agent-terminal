---
schema_version: 1
schema_kind: workorder
id: T1101
title: "批次合併 T1088 / T1097 / T1098 / T1099 / T1095 / T1096 / T1100 → main（模式 ②，T1098 與 T1100 在 CLAUDE.md、electron/main.ts 有衝突）"
type: chore
status: IN_PROGRESS
repo: better-agent-terminal
project: "BUG-269 / 270 / 272 / 273、PR #35～#38、#40"
created_at: "2026-12-10T20:28:41+08:00"
updated_at: "2026-12-10T20:30:41+08:00"
started_at: "2026-12-10T20:30:41+08:00"
kind: merge
merges:
  - T1088
  - T1097
  - T1098
  - T1099
  - T1095
  - T1096
  - T1100
merge_mode: conflict
integration_worktree: "D:/ForgejoGit/@Gower_Labs/BMad-Guide/better-agent-terminal/.ct-integration/better-agent-terminal"
base_main_sha: "37de464835542e580a6d40ec4caff15d9d283383"
merge_target: main
affects_files:
  - CLAUDE.md
  - docs/agent-guide/logging.md
  - docs/agent-guide/notify-hold.md
  - docs/agent-guide/thumbnail-preview.md
  - docs/agent-guide/tower-inbox.md
  - docs/agent-guide/worker-launch-confirmation.md
  - docs/agent-guide/worker-tab-recycle.md
  - electron/__tests__/app-menu-hide.test.ts
  - electron/__tests__/claude-trust-prompt.test.ts
  - electron/__tests__/early-path-fix.test.ts
  - electron/__tests__/git-handlers.test.ts
  - electron/__tests__/main-stall-monitor.test.ts
  - electron/__tests__/notify-hold-contract-tower.test.ts
  - electron/__tests__/notify-hold-draft-diagnostics-t1088.test.ts
  - electron/__tests__/pty-manager-heartbeat-recovery.test.ts
  - electron/__tests__/skia-graphite-switch.test.ts
  - electron/app-menu-hide.ts
  - electron/early-path-fix.ts
  - electron/gpu-status-log.ts
  - electron/handlers/git.ts
  - electron/main.ts
  - electron/main-stall-monitor.ts
  - electron/notify-hold.ts
  - electron/pty-manager.ts
  - electron/remote/headless-entry.ts
  - electron/remote/path-aware-channels.ts
  - electron/terminal-attention.ts
  - electron/terminal-blocked-state.ts
  - src/App.tsx
  - src/components/__tests__/claude-trust-waiting.test.tsx
  - src/components/__tests__/file-tree-preview-scroll.test.tsx
  - src/components/__tests__/settings-skia-graphite.test.tsx
  - src/components/__tests__/thumbnail-preview-dedup.test.tsx
  - src/components/FileTree.tsx
  - src/components/FileTreeMarkdown.tsx
  - src/components/SettingsPanel.tsx
  - src/components/TerminalPanel.tsx
  - src/components/TerminalThumbnail.tsx
  - src/lib/__tests__/app-shortcut.test.ts
  - src/lib/__tests__/long-task-log.test.ts
  - src/lib/__tests__/notify-hold-reminder.test.ts
  - src/lib/__tests__/terminal-attention-trust.test.ts
  - src/lib/__tests__/tower-input-draft.test.ts
  - src/lib/app-shortcut.ts
  - src/lib/long-task-log.ts
  - src/lib/notify-hold-reminder.ts
  - src/lib/terminal-attention.ts
  - src/lib/tower-input-draft.ts
  - src/locales/en.json
  - src/locales/zh-CN.json
  - src/locales/zh-TW.json
  - src/main.tsx
  - src/stores/settings-store.ts
  - src/styles/env-snippets.css
  - src/types/electron.d.ts
  - src/types/index.ts
  - src/types/notify-hold.ts
  - _ct-workorders/T1101-merge-batch-t1088-t1100.md
renew_count: 0
worker_question_timeout: 30
interaction:
  mode_hint: yolo
  interactive: false
  intervention_type: decision-requiring
memory_overrides:
  - "🔴 只在整合 worktree 工作（目前 detached、乾淨）；從 `base_main_sha` 開新分支 `ct-merge/T1101`（已存在就停下回報）。不動主 checkout、不動各 `ct/T####` 的 worktree；不 ff `main`、不 push、不 `--force` / `reset --hard` / rebase。Windows 的 git 一律加 `-c core.longpaths=true`。"
  - "🔴 依序各做一次 `merge --no-ff`（commit 訊息 `merge(ct): T#### <標題>`），順序固定：T1088 → T1097 → T1098 → T1099 → T1095 → T1096 → T1100。塔台以 `git merge-tree` 試算：前六個乾淨，T1100 與 T1098 在 `CLAUDE.md`（Logging 節：T1098 改 `[gpu]` 那一行、T1100 在其後加停頓診斷日誌一行）與 `electron/main.ts`（T1098 改 `./gpu-status-log` import 與 Skia 決定段、T1100 在 `gpu-status-log` import 之後加 import、在 `whenReady` 接線）衝突。解法：兩邊都保留（T1098 的新 `[gpu]` 句子＋T1100 新增的一行；import 兩行都留、Skia 段用 T1098 的版本、T1100 的接線照留），不改任何一邊的邏輯。"
  - "🔴 各被合併分支的 `validated_sha`（= head）：T1088 `e7dc3ffd`、T1097 `5f33d6a9`、T1098 `f23a9a32`、T1099 `c94b9458`、T1095 `05695c51`、T1096 `b0b158cd`、T1100 `bb2d5820`；開工前確認各 `ct/T####` 仍是這些 SHA，不同就停下回報。"
  - "🔴 超出衝突解決的情況（例：衝突不只上述兩檔、需要改邏輯才能編譯或過測試）→ 回報 `PARTIAL` 並建議改模式 ③，不自行升級；合併後若測試失敗，先判斷是否為已知偶發（`shared-conout.test.ts` 真 node-pty、`headless-terminal.test.ts` 5 s 逾時：單跑通過即記錄），其餘失敗停下回報。"
  - "🔴 驗收（專案完整驗收，跑在最後一個 merge commit 上）：依需要 `npm ci`；`npm run typecheck` = 0、`npm run typecheck:electron` = 0、`npm run test:unit` 全過（記數量）、`npx vite build` exit 0（在 test:unit 之後跑）；e2e `e2e/t0787-notify-into-blocked-tower.spec.ts`（隔離實例，需先 build；T1088 改了 notify-hold）。另單跑：`electron/__tests__/skia-graphite-switch.test.ts`、`electron/__tests__/app-menu-hide.test.ts`、`src/lib/__tests__/app-shortcut.test.ts`、`electron/__tests__/main-stall-monitor.test.ts`、`electron/__tests__/claude-trust-prompt.test.ts`、`electron/__tests__/notify-hold-draft-diagnostics-t1088.test.ts`、`electron/__tests__/early-path-fix.test.ts`、`electron/__tests__/app-paths-bootstrap-order.test.ts`。"
  - "🔴 範圍外檔案：合併結果相對 `base_main_sha` 的變更（`_ct-workorders/**` 不算）必須都在上方 `affects_files`；沒有就寫「無」。"
  - "🔴 yolo：問題依 ct-exec § Questions For Tower 問塔台。"
---

# T1101 — 批次合併 7 個分支 → main

## 元資料
- **工單編號**：T1101
- **任務名稱**：批次合併 T1088 / T1097 / T1098 / T1099 / T1095 / T1096 / T1100 → main
- **狀態**：IN_PROGRESS
- **合併模式**：② 衝突解決（D824：`main` 已在各分支的 base 之後前進產品檔，直接合併判準第 1 條不成立；一次合併、跑一次完整驗收，比照 T1077）
- **整合 worktree**：`D:/ForgejoGit/@Gower_Labs/BMad-Guide/better-agent-terminal/.ct-integration/better-agent-terminal`
- **base_main_sha**：`37de464835542e580a6d40ec4caff15d9d283383`

## 任務指令
依 control-tower `references/merge-workorder.md` 的 ② 衝突解決規則執行；共同護欄見同檔 § 共同護欄。
1. `git -c core.longpaths=true -C "<integration_worktree>" switch -c ct-merge/T1101 <base_main_sha>`。
2. 依 `memory_overrides` 第 2 點的順序逐一 `merge --no-ff ct/T####`；T1100 的衝突依同點解法處理。
3. 跑第 5 點的驗收。

## 回報區
（必填：每個 merge commit 與其 parent1 / parent2、驗收結果與跑驗收時的 SHA、範圍外檔案（沒有寫「無」）、衝突檔逐一說明（雙方意圖、解法、理由））

---

---
schema_version: 1
schema_kind: workorder
id: T1094
title: "合併 T1089（BUG-271 關機結束紀錄補 claude session id）→ main"
type: chore
status: IN_PROGRESS
repo: better-agent-terminal
project: "BUG-271"
created_at: "2026-12-10T20:05:20+08:00"
updated_at: "2026-12-10T20:05:46+08:00"
started_at: "2026-12-10T20:05:46+08:00"
kind: merge
merges:
  - T1089
merge_mode: conflict
integration_worktree: "D:/ForgejoGit/@Gower_Labs/BMad-Guide/better-agent-terminal/.ct-integration/better-agent-terminal"
base_main_sha: "6271eefa5f17f3164976faac131a11723efb7402"
merge_target: main
affects_files:
  - CLAUDE.md
  - docs/agent-guide/terminal-server-recovery.md
  - docs/agent-guide/upgrade-interruption.md
  - electron/__tests__/session-end-record.test.ts
  - electron/__tests__/session-end-recovery-bug271.test.ts
  - electron/claude-session-name-record.ts
  - electron/main.ts
  - electron/pty-manager.ts
  - electron/session-end-record.ts
renew_count: 0
worker_question_timeout: 30
interaction:
  mode_hint: yolo
  interactive: false
  intervention_type: decision-requiring
memory_overrides:
  - "🔴 只在整合 worktree 工作（目前 detached、乾淨）；從 `base_main_sha` 開新分支 `ct-merge/T1089`（已存在就停下回報）。不動主 checkout、不動 `ct/T1089` 的 worktree；不 ff `main`、不 push、不 `--force` / `reset --hard` / rebase。Windows 的 git 一律加 `-c core.longpaths=true`。"
  - "🔴 不改產品程式邏輯：合併結果相對 `base_main_sha` 只應含 T1089 的 9 個檔。`main` 在 T1089 的 base（`b8931e40`）之後多了 T1091（`CLAUDE.md` 遠端 Tower 通知節一句、`docs/agent-guide/remote-tower-notify.md`、`scripts/_bat-connect-retry.mjs` 與其測試）——預期只有 `CLAUDE.md` 可能衝突，兩邊各保留自己的節。超出衝突解決的情況 → 回報 `PARTIAL` 並建議改模式 ③，不自行升級。"
  - "🔴 驗收（專案完整驗收）：整合 worktree 依需要 `npm ci`；`npm run typecheck` = 0、`npm run typecheck:electron` = 0、`npm run test:unit` 全過（記數量）、`npx vite build` exit 0。跑在 merge commit 上。"
  - "🔴 yolo：問題依 ct-exec § Questions For Tower 問塔台。"
---

# T1094 — 合併 T1089 → main

## 元資料
- **工單編號**：T1094
- **任務名稱**：合併 T1089 → main
- **狀態**：IN_PROGRESS
- **合併模式**：② 衝突解決（D814：T1091 先進 `main`，`main` 相對 T1089 的 base 多了產品檔，直接合併判準第 1 條不成立）
- **整合 worktree**：`D:/ForgejoGit/@Gower_Labs/BMad-Guide/better-agent-terminal/.ct-integration/better-agent-terminal`
- **base_main_sha**：`6271eefa5f17f3164976faac131a11723efb7402`

## 任務指令
依 control-tower `references/merge-workorder.md` 的 ② 衝突解決規則執行；共同護欄見同檔 § 共同護欄。
- 被合併分支：`ct/T1089`（Worker 回報的 `head_sha` = `validated_sha`：`b42d0317babbb23a51488f2824681b45b2fe7bc6`）
- 合併：`git -c core.longpaths=true -C "<integration_worktree>" switch -c ct-merge/T1089 <base_main_sha>` → `merge --no-ff -m "merge(ct): T1089 keep claude session ids in the shutdown record" ct/T1089`
- 驗收條件：`memory_overrides` 第 3 點；另單跑 `electron/__tests__/session-end-recovery-bug271.test.ts`、`session-end-record.test.ts`、`scripts/__tests__/bat-connect-retry.test.mjs`。

## 回報區
（必填：merge_commit、parent1 / parent2、驗收結果與跑驗收時的 SHA、範圍外檔案（沒有寫「無」）、衝突檔逐一說明（雙方意圖、解法、理由））

---

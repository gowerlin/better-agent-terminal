---
schema_version: 1
schema_kind: workorder
id: T1111
title: "合併 T1108 ＋ T1109 → main（PR #41 參考實作 ①②；main 已含 T1107 產品變更，需重跑驗證）"
type: chore
status: DONE
repo: better-agent-terminal
project: "PR #41 參考實作"
created_at: "2026-12-10T23:28:45+08:00"
updated_at: "2026-12-10T23:35:52+08:00"
started_at: "2026-12-10T23:30:32+08:00"
completed_at: "2026-12-10T23:35:52+08:00"
session_ids:
  - "b1f23934-a884-4630-ba28-ffefc9f6acc9"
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

### 完成狀態

- **狀態**：DONE（模式 ② 合併完成，兩個 merge 皆無衝突；驗收全綠；沒有範圍外檔案）
- **session_id**：b1f23934-a884-4630-ba28-ffefc9f6acc9
- 未 ff `main`、未 push；主 checkout 與 `ct/T1108` / `ct/T1109` 的 worktree 未動。

### 落點檢查

- 結果：**PASS**
- C-0：`repo` = `better-agent-terminal`，`basename(REPO_ROOT)` = `better-agent-terminal` → PASS（`REPO_ROOT` = `D:/ForgejoGit/@Gower_Labs/BMad-Guide/better-agent-terminal/better-agent-terminal`）
- C-1：工單在 `REPO_ROOT/_ct-workorders/` 之下 → PASS
- C-3：抽查 `CLAUDE.md`、`src/lib/inbox-file-refs.ts`、`src/components/FileTree.tsx`、`src/locales/en.json`、`docs/agent-guide/tower-inbox.md` 皆存在 → PASS（C-0 已通過，僅參考）
- C-2：工單無 `branch` 欄位；主 checkout 在 `main`
- `CT_HOME` 未設定（非隔離派工）；`BAT_WORKSPACE_ID` = `cc0afc4a-57e9-4f41-b2ed-a2d8bac9e36b`；`CT_MODE` = `yolo`、`CT_INTERACTIVE` = `0`

### 合併結果

- 整合 worktree：`D:/ForgejoGit/@Gower_Labs/BMad-Guide/better-agent-terminal/.ct-integration/better-agent-terminal`；開工前 `status --porcelain` 為空（原為 detached `c30e18f1`）
- 合併分支：`ct-merge/T1108`，從 `base_main_sha` `e857f1d0172b86151b611f59bc972bef731a693c` 開出（開工前不存在）
- 所有 git 指令帶 `-c core.longpaths=true`

| merge | commit | parent1 | parent2 | 預期 parent2 |
|---|---|---|---|---|
| T1108 | `fd48de7dae7bd008952383d7cefad38ff6792463` | `e857f1d0172b86151b611f59bc972bef731a693c`（= base_main_sha） | `a9e601a31ea5cfbea1aaa705e39725421b4a5132` | ✅ 相符 |
| T1109 | `5cc116110b77530fe683393196ba163b1730c429` | `fd48de7dae7bd008952383d7cefad38ff6792463`（T1108 merge） | `c62e60848a44ae20498e16f89c08ab1bbac70511` | ✅ 相符 |

- 最終 head（`ct-merge/T1108`）：`5cc116110b77530fe683393196ba163b1730c429`
- 合併時 `ct/T1108` / `ct/T1109` 的 ref 分別等於 `a9e601a3…` / `c62e6084…`（開工前以 `rev-parse` 確認）

### 衝突與解法

- **無衝突**。兩次 `merge --no-ff` 都由 ort 自動合併：
  - T1108：`CLAUDE.md`、`docs/agent-guide/tower-inbox.md` 自動合併（`main` 端是 T1107 的改動，T1108 改的是不同段落）。合併後確認兩邊內容都在：`CLAUDE.md` 含 T1107 與 T1108 各 1 處、`tower-inbox.md` 含 T1107 2 處與 T1108 6 處；兩檔無衝突標記。
  - T1109：只改自己的檔案，沒有與 T1108 / T1107 重疊（T1109 沒有改 `CLAUDE.md`）。

### 範圍外檔案

- **無**。`git diff --name-only e857f1d0..5cc11611` 共 18 個檔案，與工單 `affects_files` 18 項完全相同（無 `_ct-workorders/**`）。

### 驗收（全部在 `5cc116110b77530fe683393196ba163b1730c429` 上，= 最終 merge commit）

| 項目 | 結果 |
|---|---|
| `npm ci` | exit 0 |
| `node node_modules/electron/install.js` | exit 0 |
| `npx vite build` | exit 0 |
| `npm run typecheck` | exit 0，0 個 error（基線 0） |
| `npm run typecheck:electron` | exit 0，0 個 error（基線 0） |
| `npm run test:unit` 全套 | exit 0：Test Files 630 passed / 2 skipped（632）；Tests 11304 passed / 44 skipped（11348）；無逾時、不需重跑 |
| e2e `e2e/t1104-acceptance-pre1-a.spec.ts -g "BUG-270"`（隔離實例＋fake API，原始碼建置，未設 `BAT_E2E_EXECUTABLE`）1 次 | exit 0，`1 passed (2.4m)`：D1、D2 前景 / 背景 / 最小化 × call / gesture 共 6 項、D3-release-d1、D3a、D3b 全 PASS；D2-real-toast SKIP（Windows 系統 toast 無法由 Playwright 點擊，spec 原本設計） |

- 未觸發任何 GitHub workflow；未碰使用者正在用的 BAT。驗收用的暫存日誌放在整合 worktree 上層，結束時已刪除。

### 收單 SHA 比對參考

- 目前主 checkout `main` = `de97a5dfdace2cd732c15b580d4a107e6766ea12`，已比 `base_main_sha`（`e857f1d0`）前進；Worker 查 `git diff --name-only e857f1d0 main` 只有 `_ct-workorders/**`（6 檔），依〈收單 SHA 比對五步〉第 5 步可在整合分支再 `merge --no-ff main` 一次後 ff（產品樹相同，不需重跑驗收）。

### 遭遇問題

- 無。

### 互動紀錄

- 無（yolo，未向塔台提問）。

### 後續建議

- ff 後依〈合併完成後清理〉：整合 worktree `switch --detach`；`ct/T1108`、`ct/T1109`、`ct-merge/T1108` 保留至使用者同意刪除。

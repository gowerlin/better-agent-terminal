---
schema_version: 1
schema_kind: workorder
id: T1114
title: "合併 T1112 ＋ T1113 → main（點提醒拉到前面可設定、產出文件讀取端；兩張 base 不同、三語檔與 CLAUDE.md 重疊，需重跑驗證）"
type: chore
status: DONE
repo: better-agent-terminal
project: "0.8.3-pre.2 批次"
created_at: "2026-12-11T00:08:25+08:00"
started_at: "2026-12-11T00:09:18+08:00"
updated_at: "2026-12-11T00:15:04+08:00"
completed_at: "2026-12-11T00:15:04+08:00"
session_ids:
  - "4e8f3a49-5ff1-4614-a1f2-93560b407b37"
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

### 完成狀態

- **狀態**：DONE（兩個 merge 皆無衝突；驗收全綠；無範圍外檔案）
- **session_id**：4e8f3a49-5ff1-4614-a1f2-93560b407b37

### 落點檢查

- 結論：PASS。C-0：`repo` = `better-agent-terminal`、`basename(REPO_ROOT)` = `better-agent-terminal` → PASS；C-1 PASS（工單在主 checkout 之下）；C-3 資訊用（C-0 已 PASS）；C-2 無 `branch` 欄位。
- `CT_HOME` 未設（非 BAT worktree 派工，整合 worktree 由工單指定）；`BAT_WORKSPACE_ID` 已設定（只記存在）。
- 整合 worktree 開工前 `status --porcelain` 為空（HEAD detached 在 `cdfa32a2`）；`ct-merge/T1112` 原本不存在。

### 合併結果

| 合併 | merge_commit | parent1 | parent2 | 預期 head |
|---|---|---|---|---|
| T1112 | `6073bcc2772a268a2f3339f77d6e3be14e324e7f` | `9e6d65eab3382c1d30add95c12f0ba3db662f3e6`（base_main_sha） | `80a88e7137bf42c2ac655647b91c35ba55cbcea4` | ✅ 相符 |
| T1113 | `f69f01e1eb4e8055eeb0167638783ae0abae50de` | `6073bcc2772a268a2f3339f77d6e3be14e324e7f` | `323dd546757ef12be25088ac131f031794f2490a` | ✅ 相符 |

- 合併分支：`ct-merge/T1112`（整合 worktree），最終 head = `f69f01e1eb4e8055eeb0167638783ae0abae50de`。
- 指令：`git -c core.longpaths=true switch -c ct-merge/T1112 9e6d65ea…`、`merge --no-ff -m "merge(ct): T1112 notify reminder bring-to-front setting" ct/T1112`、`merge --no-ff -m "merge(ct): T1113 deliverables reader, inbox section and tower tab (Refs #41)" ct/T1113`。

### 衝突與解法

- **無衝突**。git `ort` 自動合併了 `CLAUDE.md`、`docs/agent-guide/tower-inbox.md`（T1112）與 `CLAUDE.md`、三個語系檔（兩張都改）。
- 自動合併結果核對：
  - `CLAUDE.md`：T1112 改「塔台等使用者回答時保留 Worker 通知」節的「過時草稿」行（加 `notifyHoldReminderBringToFront` 說明）；T1113 新增「## 產出文件讀取端（PLAN-075 / T1113）」節（在「待辦分頁的契約 v2 清單與回答」之後、「CT plugin 安裝」之前）。兩邊都保留，互不覆蓋。
  - 三個語系檔：以 Python `json.load`（`object_pairs_hook` 檢查重複鍵）核對 → 三檔皆合法 JSON、重複鍵 0；en 1758 鍵、zh-CN / zh-TW 各 1757 鍵，唯一差異是 `app.recoveryPromptAlive`（en 為 `_one` / `_other` 複數形、中文為單鍵），**base `9e6d65ea` 即如此**（i18n 複數規則，非本次合併造成）；`i18n-completeness.test.ts` 通過。

### 範圍外檔案

- 無。`git diff --name-only 9e6d65ea f69f01e1` 共 38 檔，全部在 `affects_files` 內（fixtures 4 檔在 `src/types/__tests__/fixtures/ct-deliverables-v6100/` 之下）。

### 驗收（全部在 `f69f01e1eb4e8055eeb0167638783ae0abae50de` 上，= 最終 merge commit）

| 項目 | 結果 |
|---|---|
| `npm ci` ＋ `node node_modules/electron/install.js` | exit 0 / 0（`electron-winstaller` install script 被擋屬預期） |
| `npx vite build` | exit 0 |
| `npm run typecheck` | 0 錯誤 |
| `npm run typecheck:electron` | 0 錯誤 |
| `npm run test:unit` | exit 0；Test Files 636 passed / 2 skipped（638）；Tests 11371 passed / 44 skipped（11415）；69 s；無逾時、未重跑 |
| `src/locales/__tests__/i18n-completeness.test.ts` | 全套內通過；另單獨跑一次 57 / 57 passed |
| e2e `e2e/t1104-acceptance-pre1-a.spec.ts -g "BUG-270"`（隔離實例＋fake API，source build） | 1 passed（2.4 m）：D1、D2 ×6、D3-release-d1、D3a、D3b PASS；D2-real-toast SKIP（Windows toast 由 OS 點擊，Playwright 無法點，spec 既定 SKIP） |

- validated_sha = head_sha = `f69f01e1eb4e8055eeb0167638783ae0abae50de`。
- 驗收後整合 worktree `status --porcelain` 為空（日誌寫在 worktree 外的 `.ct-integration/t1114-*.log`）。
- 未 ff `main`、未 push、未觸發 GitHub workflow、未碰使用者的 BAT。

### 遭遇問題

- 無。

### 互動紀錄

- 無（yolo，無提問）。

### 建議後續

- 塔台依〈收單 SHA 比對五步〉後 ff。提醒：`ct-merge/T1112` 從 `base_main_sha` `9e6d65ea` 開，`main` 之後多了只動 `_ct-workorders/**` 的工單 commit（`7e7a26df`、`bdcf4f2b` 與本單收尾 commit），所以 `main` 不是 `ct-merge/T1112` 的祖先，`--ff-only ct-merge/T1112` 會被拒；需塔台依 merge-workorder 慣例先處理這幾個工單 commit（本單未動，屬塔台範圍）。

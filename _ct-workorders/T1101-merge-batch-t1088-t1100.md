---
schema_version: 1
schema_kind: workorder
id: T1101
title: "批次合併 T1088 / T1097 / T1098 / T1099 / T1095 / T1096 / T1100 → main（模式 ②，T1098 與 T1100 在 CLAUDE.md、electron/main.ts 有衝突）"
type: chore
status: DONE
waiting_user: "U-184"
repo: better-agent-terminal
project: "BUG-269 / 270 / 272 / 273、PR #35～#38、#40"
created_at: "2026-12-10T20:28:41+08:00"
updated_at: "2026-12-10T20:41:15+08:00"
completed_at: "2026-12-10T20:41:15+08:00"
session_ids:
  - "550f7d6b-8abf-46ec-a559-e5d869f1f2d6"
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
- **狀態**：DONE
- **合併模式**：② 衝突解決（D824：`main` 已在各分支的 base 之後前進產品檔，直接合併判準第 1 條不成立；一次合併、跑一次完整驗收，比照 T1077）
- **整合 worktree**：`D:/ForgejoGit/@Gower_Labs/BMad-Guide/better-agent-terminal/.ct-integration/better-agent-terminal`
- **base_main_sha**：`37de464835542e580a6d40ec4caff15d9d283383`

## 任務指令
依 control-tower `references/merge-workorder.md` 的 ② 衝突解決規則執行；共同護欄見同檔 § 共同護欄。
1. `git -c core.longpaths=true -C "<integration_worktree>" switch -c ct-merge/T1101 <base_main_sha>`。
2. 依 `memory_overrides` 第 2 點的順序逐一 `merge --no-ff ct/T####`；T1100 的衝突依同點解法處理。
3. 跑第 5 點的驗收。

## 回報區

### 待塔台決策

#### Q-1：T1100 合併多出第 3 個衝突檔 `docs/agent-guide/logging.md`（純文件、相鄰插入），要直接解還是回報 PARTIAL？
- **提問時間**：2026-12-10T20:31:27+0800
- **現況**：前六個 merge 全部乾淨（最後一個 `65b1b366`）。`merge --no-ff ct/T1100` 衝突 3 檔：`CLAUDE.md`、`electron/main.ts`（與塔台試算相同；main.ts 只剩 import 一處衝突，Skia 段與 `whenReady` 接線已自動合併）＋ **`docs/agent-guide/logging.md`**（試算沒列到）。
- **logging.md 衝突內容**：T1096 改了「單一 userData 目錄」那一行（加 macOS 登入 shell PATH 隨機標記一句），T1100 在同一行正上方插入「停頓診斷日誌（T1100 / BUG-273）」整段（7 行）且保留該行的 base 版。兩邊不重疊，純文件。
- **已在整合 worktree 備好的解法（尚未 commit）**：T1100 的 7 行段落＋T1096 版本的 userData 行（順序同 T1100：段落在前）。核對：結果去掉 T1100 段落後與 `ct/T1096` 的 logging.md 只差 T1098 那一行（T1098 早已合入，預期）。不改任何程式邏輯。
- **選項**：
  - A. 照上述解法完成合併並跑完整驗收（推薦）
  - B. 依 `memory_overrides` 第 4 點字面回報 PARTIAL、建議改模式 ③
  - 其他
- **推薦與理由**：A。工單第 4 點的「衝突不只上述兩檔」本意是擋需要改邏輯的情況；這一檔是兩張工單在同一份 docs 的相鄰行各自補文件，解法機械、無邏輯判斷，改模式 ③ 只會重做同樣的事。
- **影響**：選 B 則本單停在此，整合分支只有前六個 merge commit。
- **是否阻擋後續步驟**：是（merge commit 與驗收都在等）。
- **塔台答覆 Q-1**（BAT 通道 `q-3d806a63-373a83b996c890a4`，choice 1）：A：照備好的解法完成合併並跑完整驗收。logging.md 是純文件的相鄰插入，兩邊都保留、不改邏輯，屬模式 ② 的衝突解決範圍；塔台試算時沒有疊上 T1096 所以漏掉這檔。回報區照常逐檔說明三個衝突檔。

### 完成狀態
- **結果**：DONE — 7 個分支依序 `--no-ff` 合入 `ct-merge/T1101`，完整驗收全綠，範圍外檔案無。未 ff `main`、未 push。
- **整合分支**：`ct-merge/T1101`（整合 worktree `D:/ForgejoGit/@Gower_Labs/BMad-Guide/better-agent-terminal/.ct-integration/better-agent-terminal`），head `3fffa3e754304110626c77f6ed04f640f06319f7`，worktree 乾淨。
- **session_id**：550f7d6b-8abf-46ec-a559-e5d869f1f2d6

### 落點檢查
- C-0 PASS（`repo` = `better-agent-terminal`，`basename(REPO_ROOT)` = `better-agent-terminal`）；C-1 PASS；C-3 PASS（資訊性）；C-2 不適用（無 `branch` 欄位）。`CT_HOME` 未設（非 worktree Worker）。`BAT_WORKSPACE_ID` = `cc0afc4a-57e9-4f41-b2ed-a2d8bac9e36b`（只記錄）。
- 開工前核對：整合 worktree 乾淨（原為 detached `4e7bd99f`）、`ct-merge/T1101` 不存在；7 個 `ct/T####` 的 head 與 `memory_overrides` 第 3 點完全相同（T1088 `e7dc3ffd`、T1097 `5f33d6a9`、T1098 `f23a9a32`、T1099 `c94b9458`、T1095 `05695c51`、T1096 `b0b158cd`、T1100 `bb2d5820`）。

### Merge commits（順序、SHA、parent1 / parent2）
| # | 工單 | merge commit | parent1 | parent2 | 衝突 |
|---|---|---|---|---|---|
| 1 | T1088 | `599f85a2e9c0cef483dd42aacba511d8131a8a30` | `37de464835542e580a6d40ec4caff15d9d283383`（base_main_sha） | `e7dc3ffdf67efa3b58fa077a1f8619f2f94b375f` | 無 |
| 2 | T1097 | `32a38209b8a96f1c7a70c70e70babb20b65d22fe` | `599f85a2…` | `5f33d6a9f16e52295a707cfb4802fa827743c7e3` | 無 |
| 3 | T1098 | `0e92fb9afee71a229a829623ebd8cf8b90217e38` | `32a38209…` | `f23a9a3277a889261174ff4206f048db50537658` | 無 |
| 4 | T1099 | `1ef551612d6f97d5754f9558367133352414a2eb` | `0e92fb9a…` | `c94b9458cc1129c6706e416ded644ae765d42c71` | 無 |
| 5 | T1095 | `a4edf08d63598d5c60cd5a1d339ae7522b5c3d20` | `1ef55161…` | `05695c5182b76f274af4a69f3f9a2472149c81d3` | 無 |
| 6 | T1096 | `65b1b3665fd2a901f018ff987288fd4f0c39ae54` | `a4edf08d…` | `b0b158cdfb31572fc562b101c7e6ba3d6bfa901b` | 無 |
| 7 | T1100 | `3fffa3e754304110626c77f6ed04f640f06319f7` | `65b1b3665fd2a901f018ff987288fd4f0c39ae54` | `bb2d5820cedaab40793119b928a907266e906418` | 3 檔（下節） |

commit 訊息一律 `merge(ct): T#### <工單標題>`；#7 另加一段說明衝突解法。

### 衝突檔逐一說明（只在 #7 T1100）
1. **`CLAUDE.md`**（Logging 節 `[gpu]` 那一條）
   - 意圖：HEAD 側（T1098 / BUG-269）把 `[gpu]` 句子改寫成「macOS 預設不再停用 Skia Graphite、`BAT_SKIA_GRAPHITE=0/1`、Settings `disableSkiaGraphite`」；T1100（BUG-273）保留舊 `[gpu]` 句子並在其後新增「停頓診斷日誌」一行。
   - 解法：取 T1098 的 `[gpu]` 句子＋T1100 新增的那一行（順序同 T1100：`[gpu]` 在前）。
   - 理由：兩邊改的是不同內容；舊 `[gpu]` 句子已被 T1098 取代，T1100 只是新增一行。依 `memory_overrides` 第 2 點。
2. **`electron/main.ts`**（`./gpu-status-log` import 一處）
   - 意圖：T1098 在 import 加 `readSkiaGraphiteSetting`；T1100 在該 import 之後加 `import { startMainStallMonitor } from './main-stall-monitor'`。
   - 解法：T1098 的 import 行＋T1100 新增的 import 行。Skia 決定段（`decideSkiaGraphite(…, () => readSkiaGraphiteSetting(resolvedUserData))`，第 207 行）與 T1100 在 `whenReady` 的接線（`startMainStallMonitor({ warn: … })`，第 2319 行）git 已自動合併，未手動改動。
   - 理由：兩個 import 互不相關，都要保留；依 `memory_overrides` 第 2 點。
3. **`docs/agent-guide/logging.md`**（塔台試算沒列到，經 Q-1 塔台答 A）
   - 意圖：T1096 在「單一 userData 目錄」那一行加 macOS 桌面版登入 shell PATH 隨機標記的說明；T1100 在同一行正上方插入「停頓診斷日誌（T1100 / BUG-273）」段落（7 行），該行保留 base 版。
   - 解法：T1100 的 7 行段落＋T1096 版的「單一 userData 目錄」行（段落在前）。
   - 核對：結果去掉 T1100 段落後與 `ct/T1096` 的 logging.md 只差 T1098 那一行（T1098 在 #3 合入，預期）。
   - 理由：相鄰插入、內容不重疊，純文件，不改邏輯。

### 範圍外檔案
無（合併結果相對 `base_main_sha` 的 57 個變更檔，扣掉 `_ct-workorders/**`，全部在 `affects_files` 內；以 `git diff --name-only 37de4648 HEAD` 與 `affects_files` 逐項比對）。

### 驗收（全部跑在 `3fffa3e754304110626c77f6ed04f640f06319f7` = 最後一個 merge commit）
- 依賴：`package.json` / `package-lock.json` 與整合 worktree 原本的 `4e7bd99f` 相同、`node_modules` 已在，未跑 `npm ci`。
- `npm run typecheck`：exit 0（0 錯誤）。
- `npm run typecheck:electron`：exit 0（0 錯誤）。
- `npm run test:unit`：exit 0，Test Files 626 passed / 2 skipped（628）、Tests 11151 passed / 44 skipped（11195）；沒有失敗，未遇到已知偶發。
- `npx vite build`（在 test:unit 之後）：exit 0。
- 單跑 8 檔（`skia-graphite-switch`、`app-menu-hide`、`app-shortcut`、`main-stall-monitor`、`claude-trust-prompt`、`notify-hold-draft-diagnostics-t1088`、`early-path-fix`、`app-paths-bootstrap-order`）：8 files / 102 tests passed。
- e2e `npx playwright test e2e/t0787-notify-into-blocked-tower.spec.ts`（隔離 runtime，build 之後）：2 passed（6.8 m），teardown 後 Terminal Server 不在、runtime userData 已刪。

### 遭遇問題
- 塔台試算的衝突清單少了 `docs/agent-guide/logging.md`（試算未疊上 T1096）。依 yolo 問塔台（Q-1），答 A 後照解法完成。
- 第一次 `--ask` 把純文字送進 stdin 得到 `ask: INVALID_INPUT`（helper 要 JSON），改送 JSON 後成功；題目沒有重複登記。

### 互動紀錄
- [20:31] Q-1: T1100 多出第 3 個衝突檔 logging.md，直接解或 PARTIAL？ → A（塔台）: 照備好的解法完成合併並跑完整驗收 → Action: commit `3fffa3e7`、跑完整驗收。

### 後續建議
- 塔台依 merge-workorder.md § 收單 SHA 比對五步核對後，在主 checkout `git -c core.longpaths=true merge --ff-only ct-merge/T1101`（主 checkout 目前在 `main`，`main` 在 `base_main_sha` 之後只有 `_ct-workorders/` 的 ct commit，ff 前需先把這些 commit 併入整合分支或改以 merge 方式處理，由塔台決定）。

---

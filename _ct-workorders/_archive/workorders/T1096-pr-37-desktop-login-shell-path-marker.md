---
schema_version: 1
schema_kind: workorder
id: T1096
title: "參考外部 PR #37 自行實作：macOS 桌面版登入 shell PATH 探測加隨機標記，規則對齊 headless（T0755）"
type: bugfix
status: DONE
repo: better-agent-terminal
priority: P2
sizing: S
isolation: worktree
created_at: "2026-12-10T20:08:52+08:00"
updated_at: "2026-12-10T20:16:33+08:00"
started_at: "2026-12-10T20:10:42+08:00"
completed_at: "2026-12-10T20:16:33+08:00"
session_ids:
  - "359747a5-9a20-4ac7-8dc7-ad3fc13d2f7b"
depends_on: []
related:
  - "T1093 回報區 PR #37 一節（兩個回歸風險、與 headless 規則不一致、bootstrap import 白名單限制）——動工前先讀；U-176：A（D809），D817"
  - "CLAUDE.md「Logging」節的「啟動期日誌（T0485）」與「單一 userData 目錄」第 ① 點（`app-paths-bootstrap` import 白名單，`electron/__tests__/app-paths-bootstrap-order.test.ts`）；「headless server 的登入 shell PATH（PLAN-057 / T0755）」節（規則來源：每次隨機標記、只取最後一組、只收絕對路徑、有換行 / NUL 整個不用）"
  - "外部 PR 慣例：commit 內文寫 `Designed from the external PR #37 as a reference only.`，不加外部作者 `Co-authored-by`（D176）"
affects_files:
  - electron/early-path-fix.ts
  - electron/__tests__/early-path-fix.test.ts
  - docs/agent-guide/logging.md
  - _ct-workorders/T1096-pr-37-desktop-login-shell-path-marker.md
renew_count: 0
worker_question_timeout: 30
interaction:
  mode_hint: yolo
  interactive: false
  intervention_type: context-dependent
memory_overrides:
  - "🔴 不 checkout / merge PR 分支：`gh pr diff 37 -R gowerlin/better-agent-terminal` 只當參考。不對 GitHub 做任何寫入。"
  - "🔴 規則（對齊 headless）：命令以每次隨機標記（`[A-Za-z0-9_]`）框住 `$PATH`，fish 用 `(string join : $PATH)`（🔴 不帶 `-n`）；只取最後一組；輸出有 NUL / 換行 → 整個不用；拆項後只保留 `/` 開頭的項目、去重保留首次；過濾後沒有任何項目 → 走既有的 Homebrew / nvm fallback（行為變更，回報區寫明）。只在 darwin 執行；stderr 照舊不讀；保留空白與非 ASCII 路徑。"
  - "🔴 `early-path-fix.ts` 只能 import 白名單內的模組（`app-paths-bootstrap-order.test.ts`）；隨機標記用 `Math.random` / `Date.now` 等不需新 import 的方式，或把 `crypto` 加進白名單並寫明理由（擇一，回報區說明）。不 import `headless-login-path.ts`。"
  - "🔴 改 `electron/**` → `npm run typecheck:electron` = 0；`npm run test:unit` 全過（記數量）；worktree 內先 `npm ci`。沒有 macOS 實機：以單元測試為主，回報區寫明限制。"
  - "🔴 yolo：問題依 ct-exec § Questions For Tower 問塔台。commit 到 `ct/T1096`，不 push、不合併。"
---

# T1096 — 參考 PR #37：桌面版登入 shell PATH 加隨機標記

## 背景

macOS 從 Finder / Dock 啟動時，`resolveGuiLaunchPath`（`electron/early-path-fix.ts`）以 `$SHELL -l -c 'echo $PATH'` 取整段 stdout 當 PATH，login shell 印到 stdout 的橫幅會混進 PATH。PR #37 方向正確，但 T1093 找到兩個回歸風險（PATH 有任何非絕對項目就整個拒絕且不走 fallback；舊 fish 沒有 `string join -n`），且固定標記與 headless（T0755）的規則不一致。

## 任務

1. 依 `memory_overrides` 第 2、3 點改寫 PATH 探測與解析。
2. 測試（`electron/__tests__/early-path-fix.test.ts`）：橫幅在前後、標記被偽造（只取最後一組）、空項 / `.` / `~/bin` 被丟掉但其餘保留、結尾多一個 `:`、fish 命令不含 `-n`、全部無效走 fallback、NUL / 換行整個不用、非 darwin 不執行；`app-paths-bootstrap-order.test.ts` 照過。
3. docs：`logging.md` 的 T0485 段若有描述 PATH 取法，同步更新。

## 驗收

- `npm run typecheck:electron` = 0；`npm run test:unit` 全過（記數量）。
- 回報區：與 PR #37 的差異逐條說明、行為變更（全部無效 → fallback）、限制。

---

## 回報區

### 完成狀態

- **狀態**：DONE
- **session_id**：359747a5-9a20-4ac7-8dc7-ad3fc13d2f7b
- **完成時間**：見 frontmatter `completed_at`

### 落點檢查

- 結果：PASS
- C-0：frontmatter `repo` = `better-agent-terminal`，`basename "$CT_HOME"` = `better-agent-terminal` → PASS
- C-1：工單在 `$CT_HOME/_ct-workorders/` 之下 → PASS
- C-3：`electron/early-path-fix.ts`、`electron/__tests__/early-path-fix.test.ts`、`docs/agent-guide/logging.md` 都存在 → PASS
- C-2：工單沒有 `branch` 欄位 → 不適用
- worktree：`CT_HOME` = 主 checkout，`CT_WORKTREE_BRANCH` = `ct/T1096`
- `BAT_WORKSPACE_ID`：`cc0afc4a-57e9-4f41-b2ed-a2d8bac9e36b`（只記錄）

### 做了什麼

`electron/early-path-fix.ts`（`resolveGuiLaunchPath`）：

- 命令改成 `$SHELL -l -c "printf '\n%s%s%s\n' '<marker>' \"$PATH\" '<marker>'"`；fish 的值是 `(string join : $PATH)`（不帶 `-n`）。`-l -c`、3000 ms timeout、`windowsHide` 不變，stderr 照舊不讀（`execFileSync` 只回 stdout）。
- 標記每次重產（`makeGuiLaunchPathMarker`）：`__BAT_GUI_PATH_<Date.now base36>_<24 個 hex>__`，只含 `[A-Za-z0-9_]`，以 `Math.random` / `Date.now` 產生。**選擇**：不 import `crypto`、`app-paths-bootstrap-order.test.ts` 的白名單不動（標記只是防止 rc 輸出剛好出現同字串，rc 檔在執行前不知道標記，不需要密碼學亂數）。`deps.makeMarker` 只給測試固定值。
- 解析（`parseGuiLaunchPath`，純函式）：只取最後一組標記之間的值（`extractGuiLaunchPathValue`，與 headless `extractMarkedValue` 同演算法）；值內有 `\n` / `\r` / NUL → 整段不用；以 `:` 拆項，只留 `/` 開頭的項目並去重（保留首次）；空白與非 ASCII 原樣保留。
- 沒有可用值（`no-marker` / `invalid-chars` / `no-absolute-entries`）→ 走原本 shell 失敗時的同一個 fallback（Homebrew / `/usr/local/bin` / volta / 最新 nvm 版本，接在繼承的 PATH 前）。fallback 結果多一個選用欄位 `reason`（含 `shell-failed`）；`applyGuiLaunchPathFix` 的回傳值與 bootstrap 的日誌行不變（`app-paths-bootstrap.ts` 未改）。
- 沒有 import `headless-login-path.ts`；import 仍只有 `child_process` / `fs`。

`electron/__tests__/early-path-fix.test.ts`：原 7 個案例改寫並擴充為 22 個（與 `app-paths-bootstrap-order.test.ts` 合計 32）：橫幅在前後、偽造標記（只取最後一組）、空項 / `.` / `~/bin` / 相對路徑被丟掉其餘保留並去重、結尾多一個 `:`、空白與非 ASCII、fish 命令（`/opt/homebrew/bin/fish` 與 `fish`）不含 `-n` / `--no-empty`、全部無效 → fallback、`$PATH` 為空 → fallback、換行 / CR / NUL 整段不用 → fallback、沒有標記（含空輸出、只有一個標記）→ fallback、shell 失敗 fallback（含 nvm 排序）、預設每次標記不同、標記字元集、非 darwin 不執行。

`docs/agent-guide/logging.md`：「單一 userData 目錄」段的「macOS GUI 啟動 PATH 修正」後補一句 PATH 取法與 fallback 條件（原文沒有描述取法，因行為改變而補）。

### 與 PR #37 的差異

（PR 內容依 T1093 回報區〈PR #37〉的分析；本單沒有另外 checkout 或對 GitHub 做任何操作。）

1. 標記：PR 用固定字串 `__BAT_PATH_START_7C3D__`，標記重複出現就整段拒絕 → 本單每次隨機、只取最後一組（對齊 T0755）。
2. 非絕對路徑項目：PR 只要有一項不是 `/` 開頭（`.`、`~/bin`、空項、結尾 `:`）就整段回 `null`、PATH 停在 macOS 精簡值且不走 fallback → 本單只丟掉那些項目、其餘照用。
3. fish：PR 用 `string join -n : $PATH`（舊 fish 沒有 `-n` → 只印兩個框線 → 拿不到 PATH）→ 本單用 `(string join : $PATH)`，空項由解析時丟掉。
4. 控制字元：PR 拒絕所有控制字元 → 本單只拒絕換行 / CR / NUL（同 headless；其他控制字元的項目照舊保留，與 T1096 前相同）。
5. 解析失敗：PR 回 `null`（不修 PATH）→ 本單走 fallback（見下節）。
6. 去重：本單在登入 shell 的項目內去重（PR 沒有）。不像 headless 再把原 PATH 獨有的項目接在後面：桌面版原本就是整段取代，這點沒改（不擴大範圍）。

### 行為變更

- 登入 shell 成功但值不能用（沒有標記、標記內有換行 / CR / NUL、沒有任何絕對路徑項目、`$PATH` 為空）→ 改走 Homebrew / nvm fallback。T1096 前：stdout 整段照用；空輸出（`trim()` 後為空）不改 PATH。原有測試「empty login shell output leaves PATH unchanged (no fallback)」因此改成 fallback 的斷言。
- 有效 PATH 中的空項、`.`、`~/bin` 等非絕對項目會被丟掉（T1096 前照原樣保留）；重複項目只留第一個。
- 橫幅不再混進 PATH 的第一 / 最後一項（本單要修的問題）。

### 驗證

- `npm run typecheck:electron` = 0（兩次：commit 前、commit 後於 `b0b158cd`）。
- `npm run test:unit`：
  - commit 前（工作樹內容與 `b0b158cd` 相同）：613 files passed / 2 skipped；10988 tests passed / 49 skipped，exit 0。
  - commit 後於 `b0b158cd` 重跑：1 failed / 10987 passed / 49 skipped。失敗的是 `electron/__tests__/shared-conout.test.ts`「Windows: real node-pty 1.1.0 with the shared Worker」（真 node-pty、負載下 watchdog 看到殘留 handle，與本單無關）；單獨重跑該檔 23 / 23 PASS，判定為負載下的偶發失敗。
- `electron/__tests__/early-path-fix.test.ts`＋`app-paths-bootstrap-order.test.ts`：2 files / 32 tests PASS（白名單測試照過）。
- 真 shell 抽測（scratchpad 腳本，非 macOS）：Git Bash `bash -l -c "echo banner-before; <命令>; echo banner-after"`，解析結果 ok、59 項、PATH 內不含橫幅。

### 限制

- 沒有 macOS 實機：zsh / fish 的實際行為以單元測試與 Git Bash 抽測為主；fish 的 `printf` / `(string join : $PATH)` 寫法與 headless（T0755）相同，未在 fish 實測。可在 `macos-acceptance.yml` 順帶確認 Finder 啟動後 PATH 正常。
- 標記不是密碼學亂數（見上方選擇理由）。

### SHA

- `branch`：`ct/T1096`
- `base_sha`：`5f7992989c2b6df30500f12eddde076230064318`
- `validated_sha`：`b0b158cdfb31572fc562b101c7e6ba3d6bfa901b`（commit 後重跑 typecheck 與 test:unit；commit 前的全綠那次是同一份工作樹內容）
- `head_sha`：`b0b158cdfb31572fc562b101c7e6ba3d6bfa901b`
- `git status --porcelain`（worktree）：空

### Commit

- 產品：`b0b158cd` fix(early-path-fix): mark the login shell PATH with a random marker (T1096)（內文含 `Designed from the external PR #37 as a reference only.`，沒有外部作者 `Co-authored-by`）。不 push、不合併。
- 工單：主 checkout `7b426345`（開工）＋本次收單 commit。

### 遭遇問題

- 全套單元測試第二次跑時 `shared-conout.test.ts` 偶發失敗一次（見〈驗證〉），單獨重跑通過；未修改。

### 互動紀錄

- 無（yolo，沒有向塔台提問；沒有塔台補充段落）。

### 後續建議

- 無必要後續工單。若要實機確認，可在下次 `macos-acceptance.yml` 檢查 Finder 啟動後的 `[startup] PATH fixed for GUI launch (source=login-shell)` 日誌行。

---

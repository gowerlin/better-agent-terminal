---
schema_version: 1
schema_kind: workorder
id: T1096
title: "參考外部 PR #37 自行實作：macOS 桌面版登入 shell PATH 探測加隨機標記，規則對齊 headless（T0755）"
type: bugfix
status: IN_PROGRESS
repo: better-agent-terminal
priority: P2
sizing: S
isolation: worktree
created_at: "2026-12-10T20:08:52+08:00"
updated_at: "2026-12-10T20:10:42+08:00"
started_at: "2026-12-10T20:10:42+08:00"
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

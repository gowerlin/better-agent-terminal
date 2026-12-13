---
schema_version: 1
schema_kind: workorder
id: T1133
title: "把 T1129「送出勾選」的實機 spec 正式收進 e2e/（真 claude 一則多行＋退回逐行）"
type: implementation
status: IN_PROGRESS
repo: better-agent-terminal
priority: P3
sizing: S
isolation: worktree
created_at: "2026-12-13T15:13:12+08:00"
started_at: "2026-12-13T15:14:34+08:00"
updated_at: "2026-12-13T15:14:34+08:00"
depends_on: []
related:
  - "T1129 回報區〈後續建議〉：把 `t1129-send-checked.spec.ts` 收進 `e2e/`"
  - "D929：使用者要求候選開單；D930：改發 `0.8.3` 正式版（取代 pre.7）"
  - "原檔已由塔台複製到主 checkout 的 `.private/handoff/t1129-send-checked.spec.ts`（`.private/` 在 `.gitignore`，不進 repo）"
affects_files:
  - e2e/t1129-inbox-send-checked.spec.ts
  - e2e/fixtures/**
  - docs/agent-guide/tower-inbox.md
  - _ct-workorders/T1133-e2e-spec-inbox-send-checked.md
renew_count: 0
worker_question_timeout: 30
interaction:
  mode_hint: yolo
  interactive: false
  intervention_type: context-dependent
memory_overrides:
  - "🔴 只改 `e2e/` 與 docs：不改產品程式（`src/`、`electron/`、`scripts/`、`build/`）。`e2e/fixtures/` 既有檔（例 `fake-line-editor.mjs`）的行為不變，只能新增或在不影響其他 spec 的前提下擴充。"
  - "🔴 原檔在主 checkout 的 `.private/handoff/t1129-send-checked.spec.ts`（worktree 裡沒有 `.private/`，以 `$CT_HOME/.private/handoff/…` 讀取）；不要把 `.private/` 的任何東西 commit 進 repo。"
  - "🔴 spec 裡不得寫死使用者家目錄或任何本機絕對路徑；輸出目錄用 `os.tmpdir()` 或沿用 `e2e/fixtures/acceptance-shots.ts` 的作法。回報區與 commit 內的路徑：使用者家目錄一律寫 `<使用者資料夾>`（公開 repo，D176 / D918）。"
  - "🔴 跑 spec 一律隔離實例（`--runtime=e2e-*`），不碰使用者正在用的 BAT；不 push、不發版、不觸發 GitHub workflow。"
  - "🔴 yolo：問題依 ct-exec § Questions For Tower 問塔台，不問使用者。"
---

# T1133 — 把 T1129「送出勾選」的實機 spec 收進 e2e/

## 背景

T1129 Worker 用一支臨時 spec 在隔離實例驗證「送出勾選」：A 段真的內嵌 claude 塔台收到一則兩行、只回一次；B 段以不開 bracketed paste 的假 TUI（`e2e/fixtures/fake-line-editor.mjs`）驗證退回逐行。spec 跑完就刪掉、沒有 commit，原檔已由塔台複製到 `.private/handoff/t1129-send-checked.spec.ts`。

## 任務

1. 以原檔為基礎新增 `e2e/t1129-inbox-send-checked.spec.ts`，整理成可重跑的正式 spec：
   - 輸出 / 證據目錄不寫死；臨時目錄與實例在 teardown 清乾淨（沿用其他 e2e 的隔離 fixture，例 `e2e/fixtures/electron-isolation.ts`）。
   - A 段需要真的 claude（要登入、會花 token）：預設**跳過**，以環境變數（名稱自訂，例 `BAT_E2E_REAL_CLAUDE=1`）才跑，跳過時 `test.skip` 註明原因；B 段（假 TUI）預設就跑。
   - 檔頭註解寫清楚：驗什麼、怎麼跑（需先 `npx vite build`）、A 段的開法與成本。
2. 若原檔用到的輔助（如資料夾信任對話框處理）適合抽到 `e2e/fixtures/`，可以抽，但不得改變既有 fixture 的行為。
3. docs：`docs/agent-guide/tower-inbox.md`「送出勾選」一節的驗證段補一行 spec 名稱與跑法。
4. commit 到 `ct/T1133`。

## 驗證

- `npx vite build` 後在隔離實例跑：不帶環境變數 → B 段 PASS、A 段 skipped；帶環境變數 → A、B 都 PASS（真 claude 一則兩行只回一次）。兩種各跑一次，回報區貼結果摘要。
- `npx playwright test --list` 列得出新 spec；沒有改產品程式（`git diff` 只有 `e2e/`、docs、工單）。
- 回報區寫 `base_sha` / `validated_sha` / `head_sha`；結束後沒有殘留程序。

---

## 回報區

（Worker 填寫）

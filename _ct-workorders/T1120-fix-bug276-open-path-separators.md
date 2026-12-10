---
schema_version: 1
schema_kind: workorder
id: T1120
title: "BUG-276 修正：送給 `shell:open-path` 的路徑在 Windows 統一分隔符（指揮塔「📦 產出」開檔與其他 renderer 呼叫端）"
type: bugfix
status: PENDING
repo: better-agent-terminal
priority: P3
sizing: S
isolation: worktree
created_at: "2026-12-11T01:25:18+08:00"
depends_on: []
related:
  - "BUG-276（T1116 觀察 2）；U-202：A（D878）"
  - "呼叫端：`src/components/ControlTowerDeliverablesView.tsx`（`group.latest.absPath`、`pathParentDir(latest.absPath)`）、`absPath` 來自 `src/lib/ct-deliverables.ts` 的 `joinRoot(folder, relPath)`（`src/lib/inbox-file-refs.ts`）；另有 `FileTree.tsx`、`PathLinker.tsx`、`MarkdownPreviewPanel.tsx` 等 `shell.openPath` 呼叫端"
  - "驗收 spec：`e2e/t1116-acceptance-pre2-b.spec.ts` D2（記錄器收到的路徑）"
affects_files:
  - src/lib/inbox-file-refs.ts
  - src/lib/ct-deliverables.ts
  - src/components/ControlTowerDeliverablesView.tsx
  - src/lib/__tests__/
  - e2e/t1116-acceptance-pre2-b.spec.ts
  - docs/agent-guide/deliverables.md
  - _ct-workorders/T1120-fix-bug276-open-path-separators.md
  - _ct-workorders/BUG-276-open-path-mixed-slashes.md
renew_count: 0
worker_question_timeout: 30
interaction:
  mode_hint: yolo
  interactive: false
  intervention_type: context-dependent
memory_overrides:
  - "🔴 修正點優先放在送出前的唯一位置（例：開檔用的絕對路徑組合函式，Windows 根目錄是 `C:\\` 形式時把相對段的 `/` 換成 `\\`），不在每個按鈕內聯。`joinRoot` 被連結判斷、`fs:stat`、已閱 key 等多處使用：改它之前先盤點所有 consumer，已閱紀錄的路徑 key（`localStorage` `bat:deliverables-seen:v1:*`）不得因此失效；若有風險，改成只在開檔前正規化。"
  - "🔴 遠端視窗（POSIX 路徑）與 macOS / Linux 路徑不變；主行程 `shell:open-path` 的安全確認判斷不碰。"
  - "🔴 驗證：`npm run typecheck` = 0、相關單元測試、`npx vite build` 成功；以 source build 跑 `e2e/t1116-acceptance-pre2-b.spec.ts`，可相加斷言 D2 記錄器收到的路徑分隔符一致。"
  - "🔴 不 push、不觸發 workflow。yolo：問題依 ct-exec § Questions For Tower 問塔台。T1117（改 `docs/agent-guide/deliverables.md`、可能動 `src/lib/ct-deliverables.ts`）、T1118 / T1119 可能同時在其他 worktree：同檔只做最小改動；e2e 失敗先單獨重跑一次再判。"
---

# T1120 — BUG-276：開檔路徑分隔符混用

## 背景

T1116 驗收時，指揮塔「📦 產出」的「以系統程式開啟」「開啟所在資料夾」送出 `<工作區根目錄（反斜線）>/docs/sheets/T1116-數據.xlsx`：根目錄是反斜線、相對部分是正斜線。Windows 的 `shell.openPath` 一般接受，但日誌與確認對話框顯示的路徑不一致。

## 任務

1. 盤點 renderer 送 `shell:open-path` 的呼叫端與路徑來源，找出哪些會混用（至少產出文件；檢查 T1109 檔案預覽卡片、待辦分頁連結、PathLinker）。
2. 在唯一位置正規化（見 memory_overrides），單元測試涵蓋 Windows 根目錄＋正斜線相對路徑、POSIX 根目錄、UNC 不受影響。
3. 以 source build 跑 t1116 spec，相加 D2 分隔符一致的斷言；更新 BUG-276 處置欄；`docs/agent-guide/deliverables.md`〈開檔〉若需補一句就補（與 T1117 可能同檔，只做最小改動）；commit 到 `ct/T1120`。

## 驗收

- Windows 上送出的路徑分隔符一致（附記錄器值）；POSIX / 遠端不變；已閱紀錄不失效。
- `npm run typecheck` = 0、單元測試通過、`npx vite build` 成功、t1116 spec（source build）通過。
- 回報區列〈相關通過案例〉：T1116 D1～D7、T1115 F1 / F2 仍成立的判定。

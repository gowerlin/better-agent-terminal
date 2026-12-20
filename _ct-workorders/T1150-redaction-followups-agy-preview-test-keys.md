---
schema_version: 1
schema_kind: workorder
id: T1150
title: "PLAN-078 遮罩收尾：agy 分頁畫面預覽經遮罩；tower-cards 測試的寫死假 key 改執行期組字串"
type: implementation
status: IN_PROGRESS
repo: better-agent-terminal
priority: P3
sizing: S
isolation: worktree
created_at: "2026-12-20T14:20:14+08:00"
started_at: "2026-12-20T14:22:29+08:00"
updated_at: "2026-12-20T14:22:29+08:00"
depends_on: [T1149]
related:
  - "PLAN-078；T1147 回報〈後續建議〉1、2；D978；使用者 2026-12-20「後續候選，可開單」（D982）"
affects_files:
  - src/lib/terminal-screen-preview.ts
  - src/lib/__tests__/terminal-screen-preview*.test.ts
  - electron/__tests__/tower-cards.test.ts
  - docs/agent-guide/thumbnail-preview.md
  - docs/agent-guide/api-credit-mode.md
  - _ct-workorders/T1150-redaction-followups-agy-preview-test-keys.md
renew_count: 0
worker_question_timeout: 30
interaction:
  mode_hint: yolo
  interactive: false
  intervention_type: context-dependent
memory_overrides:
  - "🔴 依賴 T1149：本單在 `ct-merge/T1147` ff 進 `main` 之後才派；base 必須含 T1147 的 `redactTerminalSecrets` 新規則與縮圖 `redactPreview`。"
  - "🔴 不改 CLAUDE.md（T1151 正在瘦身，避免衝突）；需要記錄的寫進 `docs/agent-guide/thumbnail-preview.md`、`api-credit-mode.md`。"
  - "🔴 agy 畫面預覽（T1013 / T1017）行為不變：仍唯讀取該分頁 xterm 可見畫面最後 8 個非空白列，不寫 PTY、不改擷取時機；只在產出的預覽文字上套 `redactTerminalSecrets`（或沿用 T1147 的 `redactPreview`，選一個唯一實作，不另寫一份規則）。沒有東西要遮時輸出逐字不變（既有測試期望值不改）。"
  - "🔴 `tower-cards.test.ts` 只改假 key 的寫法（執行期組字串），斷言的意義不變；改完整個 repo（`src electron scripts tests e2e docs CLAUDE.md`）`grep -E \"sk-ant-[A-Za-z0-9_-]{20,}\"` 為 0。"
  - "🔴 不讀、不用真實 API key（不得讀 `%LOCALAPPDATA%/bat-plan078/`）。公開 repo（D176）：回報區與 commit 不寫家目錄。不 push、不發版。"
  - "🔴 yolo：問題依 ct-exec § Questions For Tower 問塔台，不問使用者。"
---

# T1150 — 遮罩收尾（PLAN-078）

## 背景

T1147 讓一般分頁的縮圖預覽經遮罩，但 agy 分頁的預覽改讀 xterm 可見畫面（`src/lib/terminal-screen-preview.ts`，T1013），沒有經過遮罩；另外 `electron/__tests__/tower-cards.test.ts:111,114` 有兩行寫死的假 key 字串，讓整個 repo 的金鑰樣式 grep 不為 0（PLAN-078 原則 5）。

## 任務

1. agy 畫面預覽套用遮罩（唯一實作沿用 T1147 的規則），加測試：含 key 前綴...末碼與完整假 key 的畫面列被遮；沒有 key 時輸出不變。跨列換行的 key 若無法完整判斷，寫進已知限制。
2. `tower-cards.test.ts` 兩行假 key 改執行期組字串。
3. docs：`thumbnail-preview.md` 補一句 agy 畫面預覽也經遮罩；`api-credit-mode.md` 已知限制更新。
4. commit 到 `ct/T1150`。

## 驗證

- `npm run typecheck` = 0、`npm run typecheck:electron` = 0、`npx vite build` 成功；新測試＋`terminal-screen-preview` / `t1017-helper-agy-worker-preview` / `tower-cards` 既有測試全過。
- 整個 repo 金鑰樣式 grep = 0（見 memory_overrides）。
- 回報區寫 `base_sha` / `validated_sha` / `head_sha`；結束後沒有殘留程序。

---

## 回報區

（Worker 填寫）

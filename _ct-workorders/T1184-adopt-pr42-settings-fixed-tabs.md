---
schema_version: 1
schema_kind: workorder
id: T1184
title: "採用 PR #42：設定視窗上方分頁列固定、切分頁捲回頂端（cherry-pick 保留作者）＋分頁列窄視窗可橫向捲動"
type: implementation
status: IN_PROGRESS
created_at: "2026-12-27T18:49:56+08:00"
updated_at: "2026-12-27T18:52:37+08:00"
started_at: "2026-12-27T18:52:37+08:00"
repo: better-agent-terminal
priority: P3
sizing: S
isolation: worktree
credit: api
api_max_budget_usd: 15.21
depends_on: []
related:
  - "U-281：B（D1101）；T1183〈#42 檢查〉〈建議與拆單〉第 1 點"
  - "GitHub PR #42 head `42597218678e8fbebfb5bf4847532414290cec80`（1 commit，3 檔 +139 / −10）"
  - "CLAUDE.md「Dialog 不因點擊外部關閉（T0563）、Esc 統一（T0567）」節"
affects_files:
  - src/components/SettingsPanel.tsx
  - src/styles/settings.css
  - src/components/__tests__/settings-tabs-fixed.test.tsx
  - _ct-workorders/T1184-adopt-pr42-settings-fixed-tabs.md
renew_count: 0
worker_question_timeout: 0
interaction:
  mode_hint: yolo
  interactive: false
  intervention_type: context-dependent
memory_overrides:
  - "🔴 取得 PR：在本 worktree `git fetch origin pull/42/head` 後 `git cherry-pick -x 42597218678e8fbebfb5bf4847532414290cec80`（保留原作者；`-x` 留出處）。衝突 → `cherry-pick --abort`，回 PARTIAL 說明（T1183 判定無衝突）。不 push、不對 GitHub 寫入（不留言、不關 PR）。"
  - "🔴 另一個 commit（作者是你）：`src/styles/settings.css` 的 `.settings-tabs` 加 `overflow-x: auto`（窄視窗時最後一個分頁不被切掉；按鈕已是 `white-space: nowrap`），必要時隱藏捲軸外觀但保留可捲；`settings-tabs-fixed.test.tsx` 加一個斷言（樣式存在即可，jsdom 不算版面）。commit 訊息註明參考 PR #42。"
  - "🔴 不變：Dialog 規則（`ModalOverlay`、`onEscape`、[X]、焦點）、四個分頁的內容 JSX、設定持久化。不需實機 / UI 實測。"
  - "驗證：`npm run typecheck` = 0、`npm run test:unit`（全套；負載逾時的已知檔可單跑重驗並註明）、`npx vite build`。worktree 沒有 `node_modules` 時以 junction 指到主 checkout，收尾移除。"
  - "公開 repo（D176）：回報區提到貢獻者寫「PR 提出者」，不寫帳號名。Git：只 commit `affects_files` 列的檔。"
---

# T1184 — 採用 PR #42：設定視窗分頁列固定

## 元資料

- **工單編號**：T1184
- **類型**：implementation
- **狀態**：IN_PROGRESS
- **優先級**：P3
- **建立時間**：2026-12-27 18:49 (UTC+8)

## 背景

外部 PR #42 把設定視窗的分頁列（一般 / 外觀 / 語音 / 進階）移出可捲動區，內容長時不會把分頁列捲走；切分頁時內容捲回頂端。T1183 評估：無衝突、全套測試與 build 通過、不影響 Dialog 規則，建議直接採用並加 `overflow-x: auto`。

## 任務

1. 依 memory_overrides 第 1 點 cherry-pick PR commit。
2. 依第 2 點加 `overflow-x: auto` 與測試斷言（另一個 commit）。
3. 驗證（第 4 點）。

## 驗收條件

- main 之上有兩個 commit：PR 原 commit（作者保留、`-x` 出處）＋本單的 `overflow-x` commit。
- typecheck 0、`test:unit` 全套過、vite build 過。

## 回報區

（Worker 填寫）

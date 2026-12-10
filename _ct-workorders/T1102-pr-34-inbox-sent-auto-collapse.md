---
schema_version: 1
schema_kind: workorder
id: T1102
title: "參考外部 PR #34（`6693cd7b`）自行實作：待辦分頁已送出項目自動收合為精簡狀態卡片＋卡片視覺；修訂 D412（T0942）與 T1073 的已送出顯示"
type: improvement
status: IN_PROGRESS
repo: better-agent-terminal
priority: P2
sizing: M
isolation: worktree
created_at: "2026-12-10T20:30:51+08:00"
started_at: "2026-12-10T20:31:42+08:00"
updated_at: "2026-12-10T20:31:42+08:00"
depends_on: []
related:
  - "U-182：使用者在外部討論選 PR #34 作者畫的方案 C（送出後自動收合，D826）；PR #34 目前的唯一 commit `6693cd7b` 就是方案 C 的實作（D833 更正 D826 的「等改版」）"
  - "T1093 回報區〈PR #34〉一節（程式正確性、與 D412 / T1073 的衝突、三個觀察點、要改的檔）——動工前先讀"
  - "CLAUDE.md「待辦分頁的契約 v2 清單與回答（PLAN-068 W5 / T0908）」節的「已送出（T0942 / D412）」與「專案前綴（PLAN-074 / T1073）」兩點（🔴 送出的回答、`menu_open`、已送出紀錄 key、`data-inbox-*` 維持短形；只用文字節點與 `<button>`）；docs `docs/agent-guide/tower-inbox.md`「已送出（T0942）」「專案前綴（PLAN-074 / T1073）」"
  - "外部 PR 慣例：`gh pr diff 34 -R gowerlin/better-agent-terminal` 只當參考，commit 內文寫 `Designed from the external PR #34 as a reference only.`，不加外部作者 `Co-authored-by`（D176）"
affects_files:
  - src/components/inbox/InboxLists.tsx
  - src/styles/inbox.css
  - src/locales/en.json
  - src/locales/zh-TW.json
  - src/locales/zh-CN.json
  - src/components/__tests__/
  - src/stores/inbox-sent-store.ts
  - docs/agent-guide/tower-inbox.md
  - CLAUDE.md
  - _ct-workorders/T1102-pr-34-inbox-sent-auto-collapse.md
renew_count: 0
worker_question_timeout: 30
interaction:
  mode_hint: yolo
  interactive: false
  intervention_type: context-dependent
memory_overrides:
  - "🔴 不 checkout / merge / cherry-pick PR 分支；不對 GitHub 做任何寫入。行為照 PR #34：送出成功（`sent` / `held`）→ 收合為精簡狀態卡片（標題列＋已送出狀態與時間＋回答＋「修改 / 重送 ▾」展開）；失敗不收合；有塔台選擇列時不收合；卡片視覺（間距、邊框、已送出 / 待送色條與狀態標籤）。"
  - "🔴 在 PR 之上補三點（T1093 觀察）：① 收合卡片在 `inbox_features` 含 `dismiss` 時仍可勾選批次放棄 / 略過（不必展開）；② 回答文字顯示選項文字只限「使用者選了那個選項」的情況——自由回答（「其他」）剛好等於某個選項代碼時照原文顯示，不換成選項文字（需要時在 `inbox-sent-store` 記錄回答來源，仍只在記憶體）；③ 收合卡片可看到實際送出的那一行（例：`title` 或展開後顯示），T1073 前綴下送出文字照舊是短形。"
  - "🔴 不變：送出路徑、`checkInboxAnswer`、回答格式、`tower-inbox:answer` IPC、`menu_open`、已送出紀錄 key、所有 `data-inbox-*` 屬性與 `data-inbox-sent` / `data-inbox-sent-status` / `data-inbox-answer-status`、`held` 時的原因顯示（`HeldAnswerReason`）；🔴 卡片內容只用 React 文字節點與 `<button>`（不以 HTML 解譯）；推薦預設只在從未送出時套用（T0942）。"
  - "🔴 文件與規則修訂（使用者已決定，D826 / D833）：`tower-inbox.md`「已送出（T0942）」與「專案前綴（T1073）」改成新行為；CLAUDE.md「待辦分頁的契約 v2 清單與回答」節的「已送出（T0942 / D412）」一句同步改寫（只改必要文字）。既有測試照新行為改（PR 改了 7 個測試檔，照做），但 T0942 Q-1「送出後保留選擇、可改選重送」的意圖改以「展開後仍保留選擇」守住。"
  - "🔴 撞檔：base 是目前 `main`；進行中的批次合併 T1101 含 T1088（改 `src/locales/*.json`、`docs/agent-guide/tower-inbox.md`、CLAUDE.md）與 T1097（locales、CLAUDE.md），本單只改必要行，回報區列出可能衝突的檔，合併由塔台安排。"
  - "🔴 改 `src/**` → `npm run typecheck` = 0；`npm run test:unit` 全過（記數量）；`npx vite build` exit 0；worktree 內先 `npm ci`。"
  - "🔴 yolo：問題依 ct-exec § Questions For Tower 問塔台。commit 到 `ct/T1102`，不 push、不合併。"
---

# T1102 — 參考 PR #34：待辦分頁已送出自動收合

## 背景

PR #34（`6693cd7b`）把待辦分頁的已送出項目收合為精簡狀態卡片，並整理卡片視覺。作者在外部討論畫了三個方案，使用者選 C（送出後自動收合，焦點自然落在未作答的題目），PR 目前的實作就是 C（U-182，D826 / D833）。這會修改 D412（T0942：送出後保留整份表單、顯示「✓ 已送出：<整行>」）與 T1073 的已送出顯示，使用者已同意。

## 任務

1. 照 PR #34 實作收合與卡片視覺（`memory_overrides` 第 1 點），補三點（第 2 點），守住不變式（第 3 點）。
2. 文件與 CLAUDE.md 修訂（第 4 點）。
3. 測試：收合 / 展開 / 改選重送後再收合 / 失敗不收合 / 有塔台選擇列不收合 / `held` 原因仍顯示 / 收合時可勾選批次放棄 / 自由回答等於代碼時照原文 / 前綴下送出文字短形；PR 改的 7 個既有測試檔照新行為。

## 驗收

- typecheck 0；`npm run test:unit` 全過（記數量）；`npx vite build` exit 0。
- 回報區：與 PR 的差異（三點）、畫面描述、可能衝突的檔、不變式逐條確認。

---

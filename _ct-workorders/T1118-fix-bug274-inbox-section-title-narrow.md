---
schema_version: 1
schema_kind: workorder
id: T1118
title: "BUG-274 修正：待辦分頁窄側欄（約 280px）時區塊標題維持一行，右側按鈕不再把標題擠成直排"
type: bugfix
status: PENDING
repo: better-agent-terminal
priority: P3
sizing: S
isolation: worktree
created_at: "2026-12-11T01:25:18+08:00"
depends_on: []
related:
  - "BUG-274（T1116 觀察 1）；U-202：A（D878）"
  - "相關元件：`src/components/inbox/InboxSection.tsx`（`.inbox-section-head` / `.inbox-section-title`）、`src/components/inbox/InboxDeliverablesSection.tsx`、`src/components/inbox/TowerCardsSection.tsx` 與其樣式檔"
  - "驗收 spec：`e2e/t1116-acceptance-pre2-b.spec.ts`（A4 / D 版面量測與 280px 截圖）、`e2e/t1105-acceptance-pre1-b.spec.ts`（右側欄 220 / 280 / 500px）"
affects_files:
  - src/components/inbox/
  - src/styles/
  - src/components/__tests__/
  - e2e/t1116-acceptance-pre2-b.spec.ts
  - _ct-workorders/T1118-fix-bug274-inbox-section-title-narrow.md
  - _ct-workorders/BUG-274-inbox-section-title-wraps-vertically-at-280px.md
renew_count: 0
worker_question_timeout: 30
interaction:
  mode_hint: yolo
  interactive: false
  intervention_type: context-dependent
memory_overrides:
  - "🔴 只改版面（CSS 與必要的 class / 結構）；區塊順序、按鈕功能、文字、`data-*` 屬性、折疊狀態不變。500px 與工作區分頁寬度的外觀不變。"
  - "🔴 不回歸：T1105 / T1116 的版面斷言（`scrollWidth <= clientWidth`、元件在側欄內）仍成立；T1105 記的右側欄 220px 分頁列 `»` 凸出 3px（D846）若同一處樣式順手可修就修，否則不動並在回報區說明。"
  - "🔴 驗證：`npm run typecheck` = 0、相關元件測試、`npx vite build` 成功；以 source build 跑 `e2e/t1116-acceptance-pre2-b.spec.ts`，可在 spec 相加一個斷言（280px 時標題高度不超過一行，或寬度 ≥ 一個合理值）。截圖不 commit，存 `%TEMP%/bat-t1118-shots/`。"
  - "🔴 不 push、不觸發 workflow。yolo：問題依 ct-exec § Questions For Tower 問塔台。T1119 / T1120 可能同時在其他 worktree 跑：e2e 失敗先單獨重跑一次再判。"
---

# T1118 — BUG-274：待辦分頁窄側欄時區塊標題直排

## 背景

T1116（`v0.8.3-pre.2` 安裝版自動驗收）看到：右側欄 280px 時「💬 塔台訊息 3 未讀」「📦 產出文件 2 未閱」的標題被右側按鈕（「僅含檔案」、「僅未閱」等）擠得很窄，中文逐字換行排成直的。量不到溢出，所以驗收沒有判失敗。截圖：`%TEMP%\bat-t1116-shots\a4-cards-files-only-right-280.png`、`d-inbox-deliverables-right-280.png`。

## 任務

1. 找出區塊標題列的版面規則（flex 收縮），改成：標題保持一行（必要時 `…` 截斷並有 `title` 全文），右側按鈕在空間不足時換到下一行或縮小，不擠壓標題到一字寬。所有用同一標題列結構的區塊一起適用。
2. 在 `e2e/t1116-acceptance-pre2-b.spec.ts` 相加斷言（不改既有斷言），280px 時這兩個區塊標題不再直排；以 source build 跑過並截圖 280 / 500px。
3. 更新 BUG-274 處置欄（FIXED、commit）；commit 到 `ct/T1118`。

## 驗收

- 280px 截圖標題一行、按鈕可見可按；500px 與工作區分頁外觀與修改前一致（附前後截圖路徑）。
- `npm run typecheck` = 0、相關單元 / 元件測試通過、`npx vite build` 成功、t1116 spec（source build）通過。
- 回報區列〈相關通過案例〉：T1105 / T1116 的版面案例逐一判定仍成立。

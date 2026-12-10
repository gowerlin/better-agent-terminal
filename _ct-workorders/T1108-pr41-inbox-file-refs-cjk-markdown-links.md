---
schema_version: 1
schema_kind: workorder
id: T1108
title: "參考 PR #41 自行實作 ①：檔案參考支援中文路徑段與 Markdown 連結（顯示說明文字），修正路徑後接中文失去連結"
type: implementation
status: PENDING
repo: better-agent-terminal
priority: P2
sizing: M
isolation: worktree
created_at: "2026-12-10T23:08:01+08:00"
updated_at: "2026-12-10T23:08:01+08:00"
depends_on: []
related:
  - "T1106 評估（D851）功能塊 ①、〈不變式與安全檢查〉第 1～7 點；U-190：A（D852）"
  - "參考：PR #41 head `69c7b1cf`（`git fetch origin pull/41/head`）的 `src/lib/inbox-file-refs.ts`、`src/components/inbox/InboxRefText.tsx`、`src/lib/__tests__/inbox-file-refs.test.ts`"
  - "不變式：CLAUDE.md「待辦分頁的契約 v2 清單與回答」參考檔案連結（T0930 / T0934 / T0935 / T0936）；`docs/agent-guide/tower-inbox.md`〈參考檔案連結（T0930）〉"
affects_files:
  - src/lib/inbox-file-refs.ts
  - src/components/inbox/InboxRefText.tsx
  - src/lib/__tests__/inbox-file-refs.test.ts
  - src/components/__tests__/
  - docs/agent-guide/tower-inbox.md
  - CLAUDE.md
  - _ct-workorders/T1108-pr41-inbox-file-refs-cjk-markdown-links.md
renew_count: 0
worker_question_timeout: 30
interaction:
  mode_hint: yolo
  interactive: false
  intervention_type: context-dependent
memory_overrides:
  - "🔴 commit 訊息註明參考 PR #41（例 `Refs #41`；不寫 `Co-authored-by` 貢獻者）。不 merge / checkout PR 分支到本 worktree 的歷史，只讀它的檔案當參考。"
  - "🔴 不變式（T0930 / T0934 / T0935 / T0936）除 U-190 外全部維持：存在且在工作區根目錄之下才連；只用文字節點與 `<button>`；不新增事件 / IPC；收合摘要維持純文字；版號不算檔名；`command` 不執行。U-190：A → Markdown `[說明](路徑)` 只顯示「說明」、`title` 顯示實際相對路徑；不是存在的工作區檔就照原文顯示、不連。"
  - "🔴 改 `src/**` → `npm run typecheck` = 0；`npm run test:unit` 全過（記數量）；`npx vite build` exit 0；worktree 內先 `npm ci`。"
  - "🔴 不 push、不留言 PR。yolo：問題依 ct-exec § Questions For Tower 問塔台。"
---

# T1108 — 檔案參考：中文路徑段與 Markdown 連結

## 背景

PR #41 提出：塔台訊息與待辦清單裡 `docs/中文/盤點表.xlsx`、`D:/Projects/專案/a.md` 這類含中文段的路徑點不到；Markdown `[說明](file:///…)` / `[說明](相對路徑)` 也不能點。T1106 評估：值得採用，但 PR 的寫法有回歸——路徑後直接接中文（`已更新 docs/agent-guide/tower-inbox.md與 CLAUDE.md`）時整段被吃掉而失去連結（base 正常）。本單參考 PR 自行實作並修掉回歸。

## 任務

1. 路徑辨識：第一層 `/` 之後的段可含非 ASCII（中文）字元；最後一段在「`.副檔名`」之後遇到非 ASCII 字元或邊界就停（副檔名規則沿用 T0935：1～8 個英數字且含英文字母）。`看 文件/說明.md`（第一段就是中文）照舊不抓。
2. Markdown 連結：`[說明](file:///…)`（UTF-8 percent-decode、Windows `/D:/…` 正規化、拒絕 UNC / 非 file scheme）與 `[說明](相對路徑)`，解析後一律走既有 `resolveRefPath` 與存在檢查；顯示「說明」、`title` 顯示相對路徑（U-190：A）；`splitFileRefs` 的原文 round-trip 不變。
3. 測試：納入 T1106 探針的句子（含路徑後接中文、`，` `。` `、` 前的路徑、版號 `v0.8.3/v0.8.4`、`比例 1/2`、`and/or`、`TCP/IP`、網址內路徑、`../`、UNC、`javascript:`），逐句寫期望；既有測試不改期望。
4. 文件：`docs/agent-guide/tower-inbox.md`〈參考檔案連結（T0930）〉補中文路徑段與 Markdown 連結規則，把「文字不變」改成「文字不變，Markdown 連結顯示說明文字（T1108 / U-190）」；CLAUDE.md 對應那一行只補一句（T1108），不新增小節。

## 驗收

- 回報區：逐句期望表（PR 寫法 vs 本單）；〈相關通過案例〉T0930 / T0934 / T0935 / T0936 的既有測試全過。
- typecheck = 0、`test:unit` 全過、`vite build` OK。

---

## 回報區

> 由 Worker 填寫。

---
schema_version: 1
schema_kind: workorder
id: T1141
title: "PLAN-077 W5：指揮塔與待辦分頁重讀時，以 `fs:stat` 的 mtime / size 跳過沒變的 CT 檔（遠端省流量）"
type: implementation
status: IN_PROGRESS
repo: better-agent-terminal
priority: P3
sizing: M
isolation: worktree
created_at: "2026-12-18T10:07:19+08:00"
started_at: "2026-12-18T10:29:43+08:00"
updated_at: "2026-12-18T10:29:43+08:00"
depends_on: [T1139]
related:
  - "PLAN-077；T1137 回報區〈調查結論〉3（`reloadAll` 成本由熱區工單張數決定）、〈PoC 量測〉D / E、〈建議下一步〉W5；U-227：B（D945）"
affects_files:
  - src/components/ControlTowerPanel.tsx
  - src/components/inbox/InboxDataSource.tsx
  - src/components/DecisionsView.tsx
  - src/types/decision-log.ts
  - src/components/__tests__/**
  - docs/agent-guide/ct-tower-overview.md
  - docs/agent-guide/tower-inbox.md
  - CLAUDE.md
  - _ct-workorders/T1141-ct-reload-skip-unchanged.md
renew_count: 0
worker_question_timeout: 30
interaction:
  mode_hint: yolo
  interactive: false
  intervention_type: context-dependent
memory_overrides:
  - "🔴 依賴 T1139：本單在合併工單 T1145（T1139 / T1140 / T1142 / T1143）合進 `main` 之後才派；base 必須含 T1139 的讀檔上限參數與 T1140 的封存詳情讀取。"
  - "🔴 結果不得改變：跳過與不跳過時，畫面顯示的資料必須相同。mtime 與 size 都相同才跳過；`fs:stat` 失敗、檔案不見、上一次讀取是錯誤時一律重讀。手動 ↻ 一律全部重讀。快取只在記憶體，換工作區 / 關面板清掉。"
  - "🔴 不新增 IPC：只用既有 `fs:stat` / `fs:readFile` / `fs:readdir`（proxied）。舊 bat-server 的 `fs:stat` 回傳形狀若不同，回退成照舊重讀。"
  - "🔴 公開 repo（D176）：回報區與 commit 不寫家目錄（寫 `<使用者資料夾>`）、其他專案真名。不 push、不發版。"
  - "🔴 yolo：問題依 ct-exec § Questions For Tower 問塔台，不問使用者。"
---

# T1141 — CT 檔重讀時跳過沒變的檔（PLAN-077 W5）

## 背景

T1137 量到：`fs.watch` 觸發的整輪重讀（`ControlTowerPanel.tsx` `reloadAll`，待辦分頁 `InboxDataSource.tsx` 也逐張讀工單）成本主要由熱區工單張數決定（533 張 148 ms、1,000 張 295 ms）；遠端工作區每次重讀都把全部熱區工單（本 repo 約 9.4 MB）重新傳一次。塔台每回合都寫檔，大部分工單其實沒變。

## 任務

1. 在指揮塔與待辦分頁的重讀路徑，先 `fs:stat` 比對上一次讀取時的 mtime / size，沒變就沿用上一次的解析結果，有變才 `fs:readFile` 重新解析。兩邊共用同一個小工具（唯一實作），不要各寫一份。
2. 測試：沒變的檔不呼叫 `fs:readFile`、變了的檔會重讀、stat 失敗 / 上次錯誤會重讀、手動 ↻ 全部重讀、畫面資料與全讀一致。
3. 量測：用 T1137 的 harness 方式（分支 `ct/T1137` 的 `experiments/read-limit-eval/`）比較 533 張工單時一輪重讀的耗時與讀取位元組數（本機；遠端做不到就以 localhost WSS 近似並寫明）。
4. 一併處理兩個收尾（D952）：
   - T1140 的封存決策詳情讀取（`DecisionsView.tsx` `useArchivedDecisionDetail`）改帶 T1139 的 CT 讀取上限（`src/lib/file-read-limit.ts` 的常數，與 `readCtFile` 同一個 options），測試補一項；
   - `docs/agent-guide/ct-tower-overview.md` 合併後過時的兩句（T1145 回報〈後續〉）：「讀檔上限」節最後一行「分批顯示是 PLAN-077 W3，不在本單」、「決策頁」節「T1139 前沒有 CT 讀取上限參數，照現行呼叫」，改成合併後的現況；
   - CLAUDE.md「Terminal Server 存活判定與 recovery」節「被中斷的 agent 分頁」一點補一句 T1143（BUG-282：一鍵恢復的分頁在 SessionStart 前先記暫定 session id，只在 main 記憶體，唯一實作 `ClaudeSessionPersistence`）。
5. docs：`ct-tower-overview.md` / `tower-inbox.md` 補一句；CLAUDE.md「指揮塔總覽」節加一句唯一實作位置。
6. commit 到 `ct/T1141`。

## 驗證

- `npm run typecheck` = 0、`npx vite build` 成功；新測試＋指揮塔 / 待辦分頁既有測試全過。
- 實機（隔離實例，不碰使用者正在用的 BAT）：改一張工單後指揮塔與待辦分頁都更新；沒改的檔不重讀（以 debug 日誌或測試鉤子確認）。
- 回報區寫 `base_sha` / `validated_sha` / `head_sha` 與量測數字；結束後沒有殘留程序。

---

## 回報區

> 以下由 sub-session 填寫，請勿在指揮塔 session 中編輯

---
schema_version: 1
schema_kind: workorder
id: T1140
title: "PLAN-077 W3＋W4：決策頁分批顯示（萬列不卡）；展開已封存的決策時，到封存檔讀它的詳細紀錄"
type: implementation
status: IN_PROGRESS
repo: better-agent-terminal
priority: P2
sizing: M
isolation: worktree
created_at: "2026-12-18T10:07:19+08:00"
started_at: "2026-12-18T10:07:36+08:00"
updated_at: "2026-12-18T10:07:36+08:00"
depends_on: []
related:
  - "PLAN-077；T1137 回報區〈調查結論〉3、4、〈PoC 量測〉C、〈建議下一步〉W3 / W4；U-225：A、U-227：A（D943 / D945）"
  - "PoC：分支 `ct/T1137` 的 `experiments/read-limit-eval/harness/`（量測決策頁切頁 / 清空搜尋，可在 worktree 內 `git show ct/T1137:<路徑>` 取用）"
affects_files:
  - src/components/DecisionsView.tsx
  - src/types/decision-log.ts
  - src/components/ControlTowerPanel.tsx
  - src/styles/control-tower.css
  - src/locales/**
  - src/components/__tests__/**
  - src/types/__tests__/**
  - docs/agent-guide/ct-tower-overview.md
  - CLAUDE.md
  - _ct-workorders/T1140-decisions-view-batched-and-archive-detail.md
renew_count: 0
worker_question_timeout: 30
interaction:
  mode_hint: yolo
  interactive: false
  intervention_type: context-dependent
memory_overrides:
  - "🔴 不改解析結果：`parseDecisionLog` 的輸出與排序不變；分批只影響畫出幾列。搜尋仍搜全部決策，只是畫出符合的前 N 列並顯示總數。"
  - "🔴 W4 只讀、點了才讀：展開一筆熱檔裡沒有 `### D###` 詳情的決策時，依 `_decision-log.md` 的 `## 封存` 區連結（`_archive/decisions/*.md`）找到含該 ID 的封存檔再讀；路徑必須解析後仍在工作區 `_ct-workorders/` 之下，讀取一律經 `fs:readFile`（與 T1139 無依賴：CT 讀取若已有上限參數常數就沿用，沒有就照現行呼叫），每個封存檔讀過就快取在記憶體（`fs:changed` 時清掉）；找不到照現行顯示（不報錯）。不寫任何 CT 檔。"
  - "🔴 與 T1139 平行：T1139 也改 `ControlTowerPanel.tsx` 與語系檔，本單盡量把改動放在 `DecisionsView.tsx` 與 `decision-log.ts`，合併衝突由塔台的合併工單處理。"
  - "🔴 公開 repo（D176）：回報區與 commit 不寫家目錄（寫 `<使用者資料夾>`）、其他專案真名。不 push、不發版。"
  - "🔴 yolo：問題依 ct-exec § Questions For Tower 問塔台，不問使用者。"
---

# T1140 — 決策頁分批顯示與封存決策詳情（PLAN-077 W3＋W4）

## 背景

T1137 實測：決策頁 `DecisionsView.tsx` 每一列都畫，1 萬列切到決策頁 263 ms、清空搜尋框 429 ms；約 2,000～3,000 列以上就會卡。T1139 放寬 CT 檔上限到 4 MiB 後，決策日誌可以長到數萬列，所以決策頁要分批顯示（W3，PLAN-077 選項 B 的必要條件）。另外，已封存的決策在 BAT 展開時沒有詳情，因為只在熱檔內容裡找 `### D###`（W4，使用者 U-227 一併要求）。

## 任務

1. **W3**：決策頁先畫最新 N 列（建議 300，常數放一處）＋「顯示更多」（每次再加 N）；搜尋時畫符合的前 N 列並顯示「符合 X 筆，顯示前 N 筆」；切到決策頁、清空搜尋、資料重新載入都不得一次畫出全部列。保留現有的展開 / 收合、排序、篩選行為。
2. **W4**：照 memory_overrides 讀封存檔詳情；展開時顯示載入中，讀不到或找不到顯示現行的「沒有詳情」文字。
3. 測試：1 萬列時 DOM 列數 ≤ N、「顯示更多」與搜尋計數正確；封存決策展開會讀對應封存檔且只讀一次、路徑跑出 `_ct-workorders/` 不讀。
4. 量測：用 T1137 的 harness（或等效方式）重跑 1 萬列的「切到決策頁」與「清空搜尋框」，目標 < 50 ms，原始數字寫進回報區。
5. docs：`docs/agent-guide/ct-tower-overview.md` 補決策頁分批與封存詳情；CLAUDE.md「指揮塔總覽」節加一句（唯一實作位置與常數）。
6. commit 到 `ct/T1140`。

## 驗證

- `npm run typecheck` = 0、`npx vite build` 成功；新測試＋決策頁 / 指揮塔既有測試全過。
- 實機（隔離實例，不碰使用者正在用的 BAT）：本 repo 的決策日誌展開 D001～D860 範圍內任一筆（已封存）看得到詳情；合成 1 萬列決策日誌（≤ 512 KiB 時可直接用，否則等 T1139 合併後再驗，做不到就寫明）切頁不卡。
- 回報區寫 `base_sha` / `validated_sha` / `head_sha`；結束後沒有殘留程序。

---

## 回報區

> 以下由 sub-session 填寫，請勿在指揮塔 session 中編輯

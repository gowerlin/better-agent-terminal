---
schema_version: 1
schema_kind: workorder
id: T1113
title: "PLAN-075 產出文件讀取端：讀 CT 6.10.0 工單 `deliverables[]`，待辦分頁「📦 產出文件」精簡區＋指揮塔「📦 產出」頁籤（參考 PR #41 ④⑤⑥）"
type: implementation
status: IN_PROGRESS
repo: better-agent-terminal
priority: P2
sizing: L
isolation: worktree
created_at: "2026-12-10T23:49:13+08:00"
started_at: "2026-12-10T23:50:23+08:00"
updated_at: "2026-12-10T23:50:23+08:00"
depends_on: []
related:
  - "PLAN-075；U-193：C（D861，兩個畫面一起做）"
  - "契約（權威）：CT 6.10.0-pre.1 `D:/ForgejoGit/@Gower_Labs/BMad-Guide/BMad-Control-Tower/BMad-Control-Tower-v6.10.0-pre.1/skills/control-tower/references/work-order-template.md` § `deliverables`（約 1291～1384 行）；範例 `…/skills/control-tower/scripts/tests/fixtures/frontmatter/good/workorder-deliverables.md`、`workorder-deliverables-shorthand.md`、`workorder-deliverables-empty-list.md`；CT 回覆 `D:/ForgejoGit/@Gower_Labs/BMad-Guide/_ct-workorders/_reply-2026-12-10-pr41-deliverables-contract.md` § 3"
  - "參考實作：PR #41 head `69c7b1cf`（`git fetch origin pull/41/head`）的 `src/lib/ct-deliverables.ts`、`src/stores/deliverables-seen-store.ts`、`src/hooks/useDeliverables.ts`、`src/components/inbox/InboxDeliverablesSection.tsx`、`src/components/ControlTowerDeliverablesView.tsx`、`ControlTowerPanel.tsx` / `InboxPanel.tsx` 接線、CSS、三語字串、`deliverables-ui.test.tsx`、`ct-deliverables.test.ts`"
  - "評估：T1106 回報區〈不變式與安全檢查〉第 14、17、21 點與〈建議與拆單〉；CT T0660 另列 3 處（見 CT 回覆 § 3 第 7 點）"
affects_files:
  - src/lib/
  - src/stores/
  - src/hooks/
  - src/types/control-tower.ts
  - src/components/inbox/
  - src/components/InboxPanel.tsx
  - src/components/ControlTowerPanel.tsx
  - src/components/ControlTowerDeliverablesView.tsx
  - src/components/FileTree.tsx
  - src/state/
  - src/styles/inbox.css
  - src/styles/control-tower.css
  - src/styles/file-browser.css
  - src/locales/en.json
  - src/locales/zh-TW.json
  - src/locales/zh-CN.json
  - src/components/__tests__/
  - src/types/__tests__/fixtures/
  - docs/agent-guide/
  - CLAUDE.md
  - _ct-workorders/T1113-deliverables-reader-inbox-and-tower-tab.md
renew_count: 0
worker_question_timeout: 30
interaction:
  mode_hint: yolo
  interactive: false
  intervention_type: context-dependent
memory_overrides:
  - "🔴 commit 訊息註明參考 PR #41（`Refs #41`；不寫 `Co-authored-by` 貢獻者）。只讀 PR 與 CT 版本目錄的檔當參考；CT 範例工單**複製**成本 repo 的測試 fixture（`src/types/__tests__/fixtures/` 下），測試不得讀 repo 外或 `_ct-workorders/` 的真實檔（L133）。"
  - "🔴 只讀工單（熱區＋歸檔）frontmatter 的 `deliverables`：看到鍵就讀、不看 `inbox_features`；**不讀** `_tower-state.md` 的 `deliverables`、`_tower-config.yaml` 的 `deliverable_categories`、`user_actions` / `reminders` 的 `deliverable` / `file`（CT 延後或不採納）；不收 `category` 別名；不寫任何 CT 檔；不新增 IPC / channel（沿用 `fs:*`、`acquireDirWatch`、既有工單與 `loadArchivedOrders` 載入）。"
  - "🔴 讀法（CT 條文）：純字串 = `{ path }`；mapping 要非空 `path`；`path` 拒絕開頭 `/`、磁碟代號、`~`、`..` 路徑段、UNC，經既有 `resolveRefPath` 限工作區內；`_ct-workorders/` 下只放行 `_ct-workorders/research/**`；每單最多讀 20 筆；`summary` / `version` / `categories` / `path` 超長**截斷**不丟（上限同 CT）；`series` 比對不分大小寫；時間用工單 `completed_at`，沒有則 `created_at`；格式錯誤單筆略過並計數。"
  - "🔴 修 PR 的問題：T1106 第 14 點（待辦區在 `inboxVerdict` 不適用時不得 `fs:stat`）、第 17 點（超過 stat 上限的項目不得當成存在；原地覆寫的 `mtimeMs` 在待辦區也要更新 → 已閱復亮）、第 21 點（不讀狀態檔，無此路徑）；T0660 的連結欄位不看旗標（本單不做 ⑦）、`summary` 超長被丟、`category` 別名。未閱不計入待辦分頁標題數字；已閱存本機 `localStorage`（每工作區、有上限），docs 寫明與「已送出」只在記憶體的差別。"
  - "🔴 開檔：卡片點擊經 `openFileInFilesTab`；非文字檔的系統開啟沿用 T1109 的卡片 / `shell:open-path` 規則（主行程確認），遠端視窗不顯示外部開啟；舊版預覽橫幅（從版本歷史開舊版時）可做，切最新版照 PR。"
  - "🔴 改 `src/**` → `npm run typecheck` = 0；`npm run test:unit` 全過（記數量）；`npx vite build` exit 0；worktree 內先 `npm ci`。T1112 可能同時改三語檔 / Settings，合併時由塔台處理。不 push、不留言 PR。yolo：問題依 ct-exec § Questions For Tower 問塔台。"
---

# T1113 — 產出文件讀取端（待辦分頁＋指揮塔）

## 背景

PR #41 提議把 Worker 產出、給人審閱的文件集中顯示。CT 6.10.0 已定案只納入工單 frontmatter 的選用 `deliverables[]`（CT D1184 / D1185）。BAT 依 CT 條文做讀取端，參考 PR #41 的資料層與兩個視圖，並修掉 T1106 / T0660 找到的問題。使用者決定兩個畫面一起做（U-193：C）。

## 任務

1. **資料層**：參考 PR `ct-deliverables.ts`，改成只讀工單（含歸檔）`deliverables[]`，依 memory_overrides 的讀法；同 `series` 收合為版本軸（多檔名）、同正規化 `path` 收合為原地更新；`fs:stat` 有上限、超過上限的不當成存在；分類只用工單 `categories`。
2. **已閱追蹤**：本機 `localStorage`，綁 `(最新 path, mtimeMs)`，有新版或覆寫時復亮。
3. **指揮塔「📦 產出」頁籤**（方案 B）：搜尋、含歸檔、僅未閱、依時間 / 依分類分組、分頁、版本歷史；卡片可展開（路徑、摘要、工單、大小）。工作區沒有塔台分頁也能用。
4. **待辦分頁「📦 產出文件」精簡區**（方案 A）：只在 `inboxVerdict` 適用時顯示與讀檔；沒有資料時不佔版面；僅未閱、分頁、版本抽屜、「全部 →」與分類標籤跳指揮塔頁籤；未閱不計入分頁標題。
5. **開檔**：點卡片開檔案頁籤；舊版橫幅（看舊版時提示並可切最新版）。
6. **測試**：資料層（CT 三個範例 fixture：mapping 與簡寫讀出相同路徑、空清單；`_ct-workorders/research/` 放行、其他 `_ct-workorders/` 拒絕；`..` / `~` / 磁碟代號 / UNC；20 筆上限；截斷；`series` 大小寫；時間欄位）、已閱復亮、兩個視圖的元件測試（含版本不符時不 stat）。
7. **文件**：新增 `docs/agent-guide/deliverables.md`（契約摘要、讀法、畫面、已閱、上限、已知限制、驗證）並加進 `docs/agent-guide/README.md` 索引；CLAUDE.md 新增一節（3～12 行，照本檔撰寫規則：用途、🔴 必守規則、唯一實作位置、連到 docs）。

## 驗收

- typecheck = 0、`test:unit` 全過、`vite build` OK。
- 回報區：與 PR #41 的差異表、T1106 第 14 / 17 / 21 點與 T0660 三點的處理、〈相關通過案例〉（待辦分頁既有區塊、T0930 / T1108 連結、T1109 卡片、T1110 📎、指揮塔既有頁籤）、給 CT P3 聯合驗收的 BAT 端驗證步驟（新 / 舊 CT 工單各怎麼看）。

---

## 回報區

> 由 Worker 填寫。

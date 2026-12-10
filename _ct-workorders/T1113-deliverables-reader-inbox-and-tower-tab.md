---
schema_version: 1
schema_kind: workorder
id: T1113
title: "PLAN-075 產出文件讀取端：讀 CT 6.10.0 工單 `deliverables[]`，待辦分頁「📦 產出文件」精簡區＋指揮塔「📦 產出」頁籤（參考 PR #41 ④⑤⑥）"
type: implementation
status: DONE
repo: better-agent-terminal
priority: P2
sizing: L
isolation: worktree
created_at: "2026-12-10T23:49:13+08:00"
started_at: "2026-12-10T23:50:23+08:00"
completed_at: "2026-12-11T00:08:04+08:00"
updated_at: "2026-12-11T00:08:04+08:00"
session_ids:
  - "a27d0714-0f6b-412c-89a6-7e1ba275712a"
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

### 完成狀態
DONE — 資料層、已閱、待辦分頁「📦 產出文件」、指揮塔「📦 產出」頁籤、開檔與舊版橫幅、測試、文件全部完成；三個驗收 gate 通過。
- **session_id**：a27d0714-0f6b-412c-89a6-7e1ba275712a

### 落點檢查
- 結果：PASS。C-0：`repo` = `better-agent-terminal`，`basename "$CT_HOME"` = `better-agent-terminal` → PASS。C-1：工單在 `$CT_HOME/_ct-workorders/` 下 → PASS。C-3：`affects_files` 前 5 筆（`src/lib/` 等）皆存在 → PASS。C-2：工單無 `branch` 欄位，不適用。
- `CT_HOME` = 主 checkout；`CT_WORKTREE_BRANCH` = `ct/T1113`；`BAT_WORKSPACE_ID` = `cc0afc4a-57e9-4f41-b2ed-a2d8bac9e36b`（只記錄）；`CT_MODE` = `yolo`、`CT_INTERACTIVE` = `0`。
- 依賴：worktree 內 `npm ci`（exit 0；`electron-winstaller` install script 被擋屬預期）。

### worktree SHA
- **branch**：`ct/T1113`
- **base_sha**：`5dd651d8b567decc04f92ade1171c3f0799637dd`
- **validated_sha**：`323dd546757ef12be25088ac131f031794f2490a`（`test:unit` 開跑時工作樹內容與此 commit 完全相同：先開始跑測試、再於同一內容上 commit，期間未改任何檔；`vite build` 在 commit 之後跑）
- **head_sha**：`323dd546757ef12be25088ac131f031794f2490a`
- `git status --porcelain` = 空

### 產出摘要
一個產品 commit `323dd546`（31 檔，+2962 / −17，訊息含 `Refs #41`、不寫 PR 貢獻者）：
- 新增 `src/lib/ct-deliverables.ts`（解析、路徑規則、收集、stat 目標、分組、常數）、`src/hooks/useDeliverables.ts`、`src/stores/deliverables-seen-store.ts`、`src/components/inbox/InboxDeliverablesSection.tsx`、`src/components/inbox/DeliverableVersions.tsx`、`src/components/ControlTowerDeliverablesView.tsx`。
- 修改 `src/types/control-tower.ts`（`WorkOrder.deliverables` / `deliverablesSkipped`）、`src/stores/inbox-store.ts`（`deliverableOrders`、`requestControlTowerTab('deliverables', { category })`、`takeDeliverablesCategoryRequest`）、`src/components/inbox/InboxDataSource.tsx`（只多 parse，不多讀檔）、`src/components/InboxPanel.tsx`（gate 之後 render）、`src/components/ControlTowerPanel.tsx`（頁籤、自己的「含歸檔」、請求帶分類）、`src/state/fileTreeRevealBus.ts` / `openFileInFilesTab.ts` / `src/components/FileTree.tsx`（舊版橫幅）、`src/hooks/useIsRemoteWindow.ts`（`useIsKnownLocalWindow`）、三語字串（`deliverables.*` 37 鍵＋`controlTower.tab.deliverables`）、三個 CSS 檔。
- 測試：`src/lib/__tests__/ct-deliverables.test.ts`（17）、`src/stores/__tests__/deliverables-seen-store.test.ts`（6）、`src/components/__tests__/deliverables-t1113.test.tsx`（13）；fixture `src/types/__tests__/fixtures/ct-deliverables-v6100/`（CT 三個範例工單逐位元複製＋README 記 SHA-256；測試不讀 repo 外或 `_ct-workorders/` 真實檔）。
- 文件：新增 `docs/agent-guide/deliverables.md`、索引一行；CLAUDE.md 新增「產出文件讀取端（PLAN-075 / T1113）」節（7 行；CLAUDE.md 由 118,960 → 120,351 字元，原本已超過 100k 目標，未超 150k 上限）。

### 驗證結果
| Gate | 結果 |
|---|---|
| `npm run typecheck` | exit 0（0 errors） |
| `npm run test:unit` | exit 0：Test Files **635 passed / 2 skipped**（637）；Tests **11356 passed / 49 skipped**（11405） |
| `npx vite build` | exit 0 |
| 本單新增測試 | 36 個全過（17＋6＋13） |

- 未做 runtime smoke（沒有啟動 BAT 實機）；畫面行為以元件測試驗證。CT P3 聯合驗收步驟見下。

### 與 PR #41 的差異
| 項目 | PR #41 | 本實作 |
|---|---|---|
| 資料來源 | 工單＋`_tower-state.md` `deliverables`＋`deliverable_categories`（glob 自動分類）＋`user_actions` / `reminders` 的 `deliverable` / `file` 關聯（含 Settings 開關） | 只讀工單（熱區＋歸檔）`deliverables`，看到鍵就讀；其餘全不讀、無 Settings |
| 路徑 | 只經 `resolveRefPath`（接受工作區內絕對路徑），排除整個 `_ct-workorders/` | 先依 CT 拒絕開頭 `/`、磁碟、`~`、`..`、反斜線（含 UNC）、控制字元，再經 `resolveRefPath`；`_ct-workorders/` 只放行 `research/**`（不分大小寫比對） |
| 筆數 | 不限 | 每單 20 筆，其餘計入略過 |
| 超長欄位 | 整欄丟掉 | `summary` / `version` / `categories` 截斷（末字 `…`）；`path` 超長整筆略過 |
| `category` 別名 | 接受 | 不收 |
| stat 上限外 | 當成存在顯示 | 不顯示，另列「另有 N 份未檢查」；挑選依工單時間最新優先 |
| 重新 stat | 方案 A 不重新 stat；方案 B 每次 reloadAll 全部重 stat（頁籤沒顯示也會） | 每次資料重新載入都重 stat（兩邊都會覆寫復亮）；指揮塔頁籤只在顯示時掛載；重 stat 期間沿用上一輪結果、未檢查過的不顯示 |
| 待辦區 gate | hook 在 gate 前執行 | 區塊在 gate 之後才 render，不符零次 stat |
| 外部開啟 | 自己的白名單，待辦區點卡片直接外部開 | 點卡片一律 `openFileInFilesTab`；指揮塔卡片的「以系統程式開啟 / 開啟所在資料夾」沿用 T1109 白名單＋`shell:open-path`，只在**確定本機**視窗顯示（偵測完成前不顯示） |
| FileTree | 改寫非文字檔預覽 | 保留 T1109 卡片不動，只在預覽上方加舊版橫幅 |
| 未閱徽章 | 指揮塔頁籤標題徽章 | 只在待辦區塊標題與指揮塔頁籤內；頁籤標題、待辦分頁標題都不加 |
| 分類順序 | 依 `deliverable_categories` | 字母排序（不讀設定） |
| 不納入 | — | PR 的 T1108 / T1109 / T1110 部分（已由前單完成）、⑦ 連結欄位 |

### T1106 / T0660 問題的處理
- **T1106 #14**（版本不符仍 stat）：`InboxDeliverablesSection` 只在 `InboxPanel` 的 loading / applies / gate 判斷之後 render，hook 在元件內 → 不符時零次 `fs:stat`。測試「on a version mismatch … no fs:stat」守住。
- **T1106 #17a**（超過上限當成存在）：`buildDeliverableGroups` 只收 stat 結果非 null 的路徑；上限外的不檢查也不顯示（測試「checks at most DELIVERABLES_STAT_MAX paths … the rest are never shown」）。
- **T1106 #17b**（待辦區覆寫不復亮）：`useDeliverables` 的 `refresh` = 每次載入產生的 `InboxFiles` 物件，變了就重 stat → `mtimeMs` 更新 → 已閱紀錄比對失敗而復亮（測試「an in-place overwrite is unread again after the next reload」）。
- **T1106 #21**（狀態檔讀不到）：不讀狀態檔 `deliverables`，此路徑不存在。
- **T0660 連結欄位不看旗標**：不做（⑦ 不在本單），不讀 `user_actions` / `reminders` 的 `deliverable` / `file`。
- **T0660 `summary` 超長被丟**：改為截斷。
- **T0660 `category` 別名**：不收（測試守住）。
- T1106 #19（`localStorage` 需文件化）：docs〈已閱〉寫明與「已送出」只在記憶體的差別。

### 相關通過案例判定
（工單無〈相關通過案例〉節；依驗收要求逐項核對既有功能）
- 待辦分頁既有區塊：沒有產出文件時不 render 任何元素，`inbox-panel.test.tsx` 的固定區塊順序斷言（`decide … counts`）照舊通過；本單測試另驗有資料時新區塊在「👷」與「💬」之間、標題數字不變。`INBOX_SECTIONS` 未改。→ 不變。
- T0930 / T1108 連結：未改 `inbox-file-refs.ts`（只呼叫 `resolveRefPath`）；`inbox-file-refs.test.ts`、`inbox-markdown-links-t1108.test.tsx` 通過。→ 不變。
- T1109 卡片：`UnsupportedFileCard` 與 `FilePreview` 未改；橫幅加在 `.file-preview-body` 之外，只在 reveal 帶 `oldVersion` 時出現。`file-tree-unsupported-card-t1109.test.tsx` 通過。→ 不變。
- T1110 📎：`TowerCardsSection` 未改；`inbox-tower-card-attachments-t1110.test.tsx` 通過。→ 不變。
- 指揮塔既有頁籤：新頁籤插在「工單」之後，其他頁籤與工單頁籤的「含歸檔」行為不變（歸檔改為兩個勾選任一開著就讀，工單頁籤仍以自己的勾選決定是否顯示歸檔）；`inbox-panel.test.tsx` 的 ControlTowerPanel 案例、指揮塔相關測試通過。→ 不變。
- `openFileInFilesTab` 不帶第二參數時事件 detail 與以前逐字相同（`{ path }`）。

### 偏離與決定（yolo，未問塔台）
1. **`path` 超長不截斷**：memory_overrides 寫「`summary` / `version` / `categories` / `path` 超長截斷不丟」；但截斷後的路徑會指到別的檔（或不存在），所以 `path` 超過 500 字改為整筆略過並計數（與 CT 條文一致），其餘三欄照塔台指示截斷。影響極小（CT 自檢會擋超長 path）。若塔台要求 `path` 也截斷，改 `deliverablePathShapeOk` 一行即可。
2. **CT 條文與塔台指示不一致，需轉 CT**：CT 6.10.0-pre.1 `work-order-template.md` § `deliverables` 寫「BAT 讀到超長的欄位會丟掉該欄……不是截斷」，與本單（及 CT 回覆 § 3 第 7 點的建議）相反；建議 CT 在 P3 / P4 改成「截斷（`path` 超長整筆略過）」。
3. **反斜線**：工單列出的拒絕項沒有反斜線，但 CT 條文規定 `path` 不含反斜線，故一併拒絕（也擋 `..\` 與 UNC `\\`）。
4. **`series` 格式不符**（例如含空白或非 ASCII）：只丟 `series` 欄位、項目保留（退回依路徑收合），不算格式錯誤。
5. **指揮塔頁籤不加未閱徽章、只在顯示時掛載**：避免頁籤沒開時也做 `fs:stat`（T1106 #17b 的負擔）。
6. 待辦區精簡卡片不放外部開啟按鈕（點卡片＝檔案頁籤；非文字檔由 T1109 卡片提供系統開啟），外部開啟只在指揮塔卡片。

### 給 CT P3 聯合驗收的 BAT 端驗證步驟
見 `docs/agent-guide/deliverables.md`〈給 CT P3 聯合驗收的 BAT 端步驟〉。摘要：
1. 新 CT 工單（有 `deliverables`）＋契約 2 塔台：待辦區出現卡片、「N 未閱」、分頁標題數字不變；點檔名開「檔案」頁籤並變已閱；指揮塔頁籤可搜尋 / 分類 / 詳細；覆寫檔案後 `_ct-workorders/` 有變更或按 ↻ → 復亮；同 `series` 新檔 → 收成一組、「開啟此版」帶舊版橫幅、「切換到最新版」；歸檔後待辦區消失、指揮塔勾「含歸檔」仍可見。
2. 舊 CT 工單（無此鍵）：待辦分頁無新區塊、順序不變；指揮塔頁籤顯示「還沒有產出文件」。
3. 版本不符：待辦分頁只有 P-1 / P-2 / P-3，不檢查那些檔；指揮塔頁籤照常。
4. 格式錯誤（`../x.md`、`_ct-workorders/T….md`、21 筆）：一行「格式不符或路徑不允許，已略過」。

### 已知限制
- `fs:stat` 不分檔案與資料夾：`path` 指到資料夾時會顯示（CT 只寫檔案）。
- 超過 80 個不同路徑時較舊的不顯示；待辦區只看熱區工單。
- 已閱只存在各視窗 renderer 的 `localStorage`，不跨視窗同步。
- 工作區內 `_ct-workorders/` 外的文件被覆寫但工單目錄沒有變更時，要等下次 `_ct-workorders/` 變更或 ↻ 才重新檢查。

### 遭遇問題
- 無阻斷。元件測試初版兩個排序斷言寫錯（同一工單時間時依檔名排序），已修正測試期望值，非產品問題。
- `test:unit` 與 `vite build` 部分時間重疊執行（build 在測試進行中開始）；依賴 `dist-electron` 的測試會依當下有無產物決定是否跳過，49 skipped 與 T1106 記錄的 PR 數字相同。

### 互動紀錄
- [23:50] 開工（status → IN_PROGRESS，commit `a9d01ec9`）；落點 PASS；`npm ci` 背景執行。
- [00:06] 產品 commit `323dd546`；`vite build` exit 0。
- [00:07] `test:unit` exit 0；三個塔台補充檢查節點皆無新段落。

### 後續建議
- 轉知 CT：修 `work-order-template.md` § `deliverables`「丟掉該欄，不是截斷」一句（見〈偏離與決定〉2）。
- CT P3 聯合驗收時可順便確認 Codex Worker 寫的 `deliverables` 在兩個畫面的呈現。
- 合併時注意 T1112 可能同時改三語檔（工單已註明由塔台處理）。

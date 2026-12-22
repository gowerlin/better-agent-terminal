---
schema_version: 1
schema_kind: workorder
id: T1102
title: "參考外部 PR #34（`6693cd7b`）自行實作：待辦分頁已送出項目自動收合為精簡狀態卡片＋卡片視覺；修訂 D412（T0942）與 T1073 的已送出顯示"
type: improvement
status: DONE
repo: better-agent-terminal
priority: P2
sizing: M
isolation: worktree
created_at: "2026-12-10T20:30:51+08:00"
started_at: "2026-12-10T20:31:42+08:00"
updated_at: "2026-12-10T20:39:58+08:00"
completed_at: "2026-12-10T20:39:58+08:00"
session_ids:
  - "2fb87a93-6f3a-489e-8c72-9f569fe6eebf"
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

## 回報區

### 完成狀態

- **狀態**：DONE
- **完成時間**：2026-12-10T20:39:58+08:00
- **session_id**：2fb87a93-6f3a-489e-8c72-9f569fe6eebf
- **branch**：`ct/T1102`
- **base_sha**：`ab5a8cc104bbb02a4bd3bed44bc99aa4f33f57df`
- **validated_sha**：`9c877946bc82e23cb0a4f808c065643c2779e62d`
- **head_sha**：`9c877946bc82e23cb0a4f808c065643c2779e62d`（= validated_sha）
- **產品 commit**：`d25bdf94` feat(inbox): fold sent awaiting / action rows into compact status cards (T1102)；`9c877946` docs(inbox): name sentCard in the InboxLists header comment (T1102)（只改註解；之後在 `9c877946` 上重跑全部驗證）。commit 內文含 `Designed from the external PR #34 as a reference only.`，未加外部作者 `Co-authored-by`（D176）。未 push、未合併。

### 落點檢查

- C-0：`repo` = `better-agent-terminal`，`basename "$CT_HOME"` = `better-agent-terminal` → PASS
- C-1：工單在 `$CT_HOME/_ct-workorders/` 下 → PASS
- C-2：工單沒有 `branch` 欄位；目前分支 `ct/T1102`（= `CT_WORKTREE_BRANCH`）
- C-3：`affects_files` 抽查皆存在 → PASS
- 證據：`CT_HOME` = 主 checkout，`CT_WORKTREE_BRANCH` = `ct/T1102`，`BAT_WORKSPACE_ID` = `cc0afc4a-57e9-4f41-b2ed-a2d8bac9e36b`；`CT_MODE` = `yolo`、`CT_INTERACTIVE` = `0`
- 依賴：worktree 內 `npm ci` exit 0

### 結果摘要

參考 PR #34（`6693cd7b`，`gh pr diff 34 -R gowerlin/better-agent-terminal` 只讀）自行實作：⏸ 待你決定 / 🙋 待你執行 的已送出（`sent` / `held`）列自動收合成精簡狀態卡片，展開可修改 / 重送；卡片視覺（邊框、間距、已送出綠 / 待送藍色條與狀態膠囊）。CSS 與三語系字串照 PR 原樣；`InboxLists.tsx` 重寫成共用的 `useSentCollapse` / `SentPill` / `SentHeadControls` / `sentCard` / `rowSentAnswer`，並補上三點。

**畫面描述**
- 收合卡片：標題列〔勾選框（`dismiss` 時）· 題號（前綴下 `XX-U-48`）· 工單 / ref 標籤 ·（靠右）膠囊「✓ 已送出 · 15:42」或「✓ 已排入待送 · 15:42」〕→ 摘要一行（過長以 `…` 截斷，滑過看全文）→ 送出中 / 失敗狀態行（有時）→「回答：A 甲（推薦）」＋右側「修改 / 重送 ▾」→ `held` 的「保留原因：…」（T0966）。左側 3 px 綠（已送出）/ 藍（待送）色條。
- 展開：與 T0942 相同的完整列（保留選擇、「重新送出」、下方「✓ 已送出：U-1：A（15:42）」標記），標題列右側多膠囊與「收合 ▴」，建立時間移到標記下方。
- 何時收合：有新的已送出紀錄（重送成功、`held`、批次那一行）就收合；重送失敗維持展開；該列出現塔台選擇列時不收合（按「收合 ▴」也不收），選完塔台送出後收合；切分頁 / 重新掛載後從收合開始。

### 與 PR #34 的差異

1. **收合卡片保留批次勾選框**（T1093 觀察 ①）：`dismiss` 時勾選框畫在收合卡片標題列最前面，不必展開就能勾選後「放棄勾選」/「略過勾選」。PR 收合時不畫勾選框。
2. **選項文字只在使用者選了該選項時代換**（②）：`rowSentAnswer` 以紀錄裡既有的選擇（`InboxAwaitingSelection`：`other === false`、`checks === null`、`choice === 代號`）判斷；「其他」/ 自由回答欄文字剛好是 `B` → 顯示「回答：B」，不換成「B 乙」。回答來源用既有的 `selection.other` 即可，`inbox-sent-store` 不加欄位（只更新檔頭註解）。PR 只比對文字。
3. **看得到實際送出的那一行**（③）：收合時「回答」的 `title` = `<整行> — 已送出到塔台。`（同 PR）；**展開後的標記照 T0942 顯示整行**（`✓ 已送出：U-1：A（15:42）`，前綴下仍短形、不含 `XX-`）。PR 展開後的標記也換成去掉 id 的答案文字。
4. 其他實作差異（行為等價或更穩）：
   - 展開狀態記「展開時的那一筆紀錄物件」（`useSentCollapse`），而不是 PR 的布林＋在各送出路徑 `setExpanded(false)`：任何新紀錄（含經塔台選擇列送出、批次行）都會收合，送出路徑不用改。PR 在經塔台選擇列重送時不會收合。
   - 收合卡片用一般函式 `sentCard(t, …)` 產生 `<li>`，讓同一列收合 / 展開時沿用同一個 DOM 元素（與 PR 相同效果；改成獨立元件時既有測試握著的 `<li>` 會失效）。

### 修改的檔案

- `src/components/inbox/InboxLists.tsx`：收合卡片、膠囊、展開 / 收合鈕、`rowSentAnswer`、`useSentCollapse`、清單 class `inbox-entry-list`、檔頭註解 T1102 段
- `src/styles/inbox.css`：卡片、色條、膠囊、收合列樣式（照 PR）
- `src/locales/en.json` / `zh-TW.json` / `zh-CN.json`：`inbox.answer.sentPill` / `heldPill` / `sentAnswer` / `editResend` / `collapseSent`（照 PR）
- `src/stores/inbox-sent-store.ts`：只改檔頭註解（`selection.other` 的用途）
- `docs/agent-guide/tower-inbox.md`：「已送出（T0942）」加〈送出後自動收合（T1102）〉一點與測試清單；「專案前綴（T1073）」對照表改寫已送出那列、新增收合卡片「回答」一列
- `CLAUDE.md`：「待辦分頁的契約 v2 清單與回答」節「已送出（T0942 / D412）」一點改寫（只改這一句）
- 測試（PR 改的 7 個檔＋本單新增）：`inbox-sent-t0942`（PR 改寫＋展開標記改斷言整行＋新增 `T1102: the folded card` 6 案）、`inbox-prefix-t1073`（收合答案不含 id / 前綴、`title` 短形、展開標記短形不含 `XX-`）、`inbox-worker-wait-t0966`（收合答案與膠囊、展開後標記文字不變且原因仍在）、`inbox-plan069`（批次後 U-3 收合、勾選框在卡片上且已清掉，不需展開）、`inbox-multi-t0938` / `inbox-other-t0937` / `inbox-w5`（斷言前先展開，同 PR）

### 測試涵蓋（任務 3 逐項）

| 項目 | 測試 |
|---|---|
| 收合 / 展開 / 手動收合 | t0942 `sent → auto-collapses…`、`T1102: the folded card › keeps the head…` |
| 改選重送後再收合 | t0942 `sent → …resend re-collapses`、multiple choice、🙋 完成 / 失敗 |
| 失敗不收合 | t0942 `failures are shown as before…`（失敗重送維持展開、失敗行在上、舊標記在下） |
| 有塔台選擇列不收合 | t0942 `a row with the Tower chooser never folds…` |
| `held` 原因仍顯示 | t0966 4 種 reason（收合與展開都在） |
| 收合時可勾選批次放棄 | t0942 `① the batch check box stays…`、`without dismiss…no check box`、plan069 |
| 自由回答等於代碼照原文 | t0942 `② a free answer (「其他」) equal to a code…`（另含答案欄 `A`、選項 B 對照） |
| 前綴下送出文字短形 | t1073 `answers go out short…`（`title` 與展開標記） |
| 批次行讓展開的列再收合 | t0942 `a batch line folds an expanded row again` |

### 驗證

- `npm run typecheck`：exit 0，`error TS` 0 個
- `npm run test:unit`：exit 0，**614 files passed / 2 skipped；10993 tests passed / 44 skipped**（於 `9c877946`）。先前在 `d25bdf94` 跑一次為 10988 passed / 49 skipped（同 11037 個；skip 數差 5 是 `vite build` 產物存在與否決定的 dist 檢查，第二次跑前已有 `dist-electron`）
- `npx vite build`：exit 0
- inbox 相關 17 個測試檔 184 tests 全過（開發中單跑）
- 未做：實機畫面（AI 無法可靠判斷版面感受），需使用者在 BAT 待辦分頁看一次：多題並列時已送出卡片是否清楚、色條與膠囊在淺色主題的對比

### 不變式逐條確認

- 送出路徑 `useAnswerSender` → `sendInboxAnswer` → `tower-inbox:answer`：未改（diff 不含這兩個函式與 `inbox-answer.ts`）
- `checkInboxAnswer`、回答格式（`awaitingAnswerText` / `multiAnswerText` / `dismissAnswerText` / `actionAnswerText`）：未改（`src/lib/` 無變更）
- `tower-inbox:answer` IPC：未改（`electron/` 無變更）
- `menu_open`：未改（`menu` 仍原樣傳給 `sendInboxAnswer`）
- 已送出紀錄 key：未改（`recordInboxSent(scope, info.key …)` 未動；t1073 斷言 key 短形）
- 既有 `data-inbox-*`：全部保留；`data-inbox-sent` / `data-inbox-sent-status` / `data-inbox-answer-status` 在收合卡片的「回答」元素上，規則同 T0942（有進行中狀態行時不帶 `data-inbox-answer-status`）；新增 `data-inbox-collapsed` / `data-inbox-sent-pill` / `data-inbox-sent-toggle`
- `held` 原因（`HeldAnswerReason`）：收合與展開都顯示（t0966）
- 只用 React 文字節點與 `<button>`：是（`title` 屬性為字串；無 `dangerouslySetInnerHTML`）
- 推薦預設只在從未送出時套用：`selected` / `checkedCodes` 的判斷未改；展開後仍是送出時的選擇（t0942 remount 案例）
- T0942 Q-1「送出後保留選擇、可改選重送」：改由「展開後仍保留選擇」守住（t0942、t0938、t0937、plan069 的保留斷言都在，先展開再斷言）

### 可能衝突的檔（合併由塔台安排）

- `src/locales/en.json` / `zh-TW.json` / `zh-CN.json`：各在 `inbox.answer.heldMarker` 之後加 5 個鍵（與 T1088 / T1097 可能相鄰）
- `docs/agent-guide/tower-inbox.md`：「已送出（T0942）」節（加一大點、改測試清單一行）、「專案前綴（T1073）」對照表一列改寫＋新增一列（T1088）
- `CLAUDE.md`：「待辦分頁的契約 v2 清單與回答」節「已送出（T0942 / D412）」一行（T1088 / T1097）
- `InboxLists.tsx` / `inbox.css` / 測試檔：T1093 記載不在 T1088 範圍

### 遭遇問題

- 第一次把收合卡片寫成獨立元件時，既有測試握著的 `<li>` 在收合後被換掉（顯示 `sending`），改成函式產生 `<li>` 解決。
- 測試把 `Date.now` 固定，兩次送出的 `at` 相同；展開狀態因此改以紀錄物件判斷（每次送出都是新物件）。
- 無其他問題；沒有向塔台提問。

### 互動紀錄

- [20:31] 開工；yolo、`CT_INTERACTIVE=0`；無塔台補充段（驗證前、commit 前、回報前三個節點皆無新段落）。

### 後續建議

- 實機看一次卡片版面（深 / 淺色主題）。
- 回覆 PR #34（T1093 留言草稿需依「採用方案 C＋三點補強」改寫），由塔台處理。

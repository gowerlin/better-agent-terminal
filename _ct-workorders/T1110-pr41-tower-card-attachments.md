---
schema_version: 1
schema_kind: workorder
id: T1110
title: "參考 PR #41 自行實作 ③：塔台訊息卡 📎 附件徽章與「僅含檔案」篩選、收合預覽去 Markdown 格式（可見參考優先）"
type: implementation
status: DONE
repo: better-agent-terminal
priority: P3
sizing: S
isolation: worktree
created_at: "2026-12-10T23:08:01+08:00"
started_at: "2026-12-10T23:36:53+08:00"
updated_at: "2026-12-10T23:44:08+08:00"
completed_at: "2026-12-10T23:44:08+08:00"
session_ids:
  - "3334a78f-ded5-4439-98dc-d90ad7a389a2"
depends_on:
  - T1108
  - T1109
related:
  - "T1106 評估（D851）功能塊 ③、建議表第 ③ 列（headPathRefs 與加亮行共用 `INBOX_FILE_REF_MAX` = 40）"
  - "參考：PR #41 head `69c7b1cf` 的 `src/components/inbox/TowerCardsSection.tsx`、`src/lib/tower-card-view.ts`、`src/styles/inbox.css`"
  - "不變式：CLAUDE.md「塔台回合訊息卡」（內容只以文字節點顯示、未讀數不進標題）、T0934（只查顯示出來的行）"
affects_files:
  - src/components/inbox/TowerCardsSection.tsx
  - src/lib/tower-card-view.ts
  - src/lib/inbox-file-refs.ts
  - src/styles/inbox.css
  - src/locales/en.json
  - src/locales/zh-TW.json
  - src/locales/zh-CN.json
  - src/lib/__tests__/
  - src/components/__tests__/
  - docs/agent-guide/tower-inbox.md
  - _ct-workorders/T1110-pr41-tower-card-attachments.md
renew_count: 0
worker_question_timeout: 30
interaction:
  mode_hint: yolo
  interactive: false
  intervention_type: context-dependent
memory_overrides:
  - "🔴 從 T1108 / T1109 合併後的 `main` 開工（塔台合併後才派）。commit 訊息註明參考 PR #41。"
  - "🔴 可見的加亮行 / 展開內文的參考優先排入 `INBOX_FILE_REF_MAX`，收合卡片 head 路徑（📎 計數用）排在後面，不得擠掉原本會連結的行；📎 只算工作區內、不在 `_ct-workorders/` 的路徑參考。卡片內容仍只以文字節點顯示；收合摘要在 toggle `<button>` 內維持純文字（去 `**` 與 `[說明](路徑)` 語法只改字串）。"
  - "🔴 改 `src/**` → `npm run typecheck` = 0；`npm run test:unit` 全過（記數量）；`npx vite build` exit 0；worktree 內先 `npm ci`。不 push、不留言 PR。yolo：問題依 ct-exec § Questions For Tower 問塔台。"
---

# T1110 — 塔台訊息卡 📎 附件

## 背景

「💬 塔台訊息」最多 30 則，要找帶附檔的那則不容易。PR #41 在收合列加 `📎 N`，並有「📎 僅含檔案 (N)」篩選，開啟後在收合列下方列出可點的檔案 chip；收合預覽去掉 `**粗體**` 與 Markdown 連結語法。T1106 評估：採用（小改），PR 把 head 路徑和加亮行放在同一個 40 個上限裡交錯排入，可能擠掉原本會連結的行。

## 任務

1. `📎 N` 徽章、「僅含檔案」篩選與檔案 chip（chip 點了經既有 `openFileInFilesTab`）。
2. 參考數上限：可見參考優先、head 路徑後補；超過上限時 📎 計數以實際確認存在的為準（寫明規則）。
3. 收合預覽去格式（`tower-card-view.ts`）。
4. 測試：上限情境（多張卡片 + 長加亮行）不擠掉可見連結；篩選開關；未讀數不受影響。文件：`docs/agent-guide/tower-inbox.md`〈回合訊息卡：UI 與面板塔台〉補一段，T0934「只查顯示出來的行」的說明同步修正。

## 驗收

- typecheck = 0、`test:unit` 全過、`vite build` OK；回報區〈相關通過案例〉含 T0934 / T1108 的連結測試。

---

## 回報區

### 完成狀態

- **狀態**：DONE
- **完成時間**：2026-12-10T23:44:08+08:00
- **session_id**：3334a78f-ded5-4439-98dc-d90ad7a389a2

### 落點檢查

- 結果：PASS。C-0：`repo` = `better-agent-terminal`，`basename "$CT_HOME"` = `better-agent-terminal` → PASS；C-1：工單在 `$CT_HOME/_ct-workorders/` 下 → PASS；C-3：抽查 5 個 `affects_files` 皆存在 → PASS；C-2：工單無 `branch` 欄位。
- `CT_HOME` = `D:\ForgejoGit\@Gower_Labs\BMad-Guide\better-agent-terminal\better-agent-terminal`、`CT_WORKTREE_BRANCH` = `ct/T1110`、`BAT_WORKSPACE_ID` 已設定（只記錄）、`BAT_REMOTE_TOKEN` 已設定、`CT_MODE` = `yolo`、`CT_INTERACTIVE` = `0`。

### 結果摘要

參考 PR #41 head `69c7b1cf` 自行實作（未直接套 PR）：

1. **📎 N 徽章**：卡片收合列（toggle 按鈕之後、📌 之前）顯示 `📎 N`（`title` 列路徑）。附件 = 卡片 head（`towerCardFold` 開頭；「顯示全部」後為全文）中的路徑參照 / 檔名，經存在檢查**確實找到**、在工作區內、解析後不在 `_ct-workorders/` 下，同檔只算一次。CT 編號與寫成 `_ct-workorders/…` 的路徑一開始就不列候選（不占名額）。
2. **「📎 僅含檔案 (N)」篩選**：區標題按鈕列；開啟只列有 📎 的卡片，收合卡下方列檔案 chip（前 3 個檔名、其餘 `+N`）。chip 是既有 `RefLink`，點了經 `openFileInFilesTab`（不切換展開、不改已讀 / 釘選）。只是畫面篩選：未讀 / 張數、縮圖 `💬N`、待辦標題數字不變。與 PR 的差異：篩選開著時即使計數變 0 按鈕仍在（PR 會讓按鈕消失、無法關閉篩選）；篩選後無卡片時顯示一行說明；沒有 `folder` 不顯示。
3. **參照數上限規則（可見優先）**：`towerCardRefsToCheck` 先排所有顯示中的參照（T0934 原本會查的全部，依卡片順序），再補各卡 📎 候選，合計去重 ≤ `INBOX_FILE_REF_MAX` = 40。📎 候選絕不擠掉原本會連結的行。**超過上限時 📎 計數以實際確認存在的為準**：40 之後的候選不檢查、不計入、不出 chip（可能少算或不顯示 📎）。PR 的「每卡可見＋head 交錯排入」不採用。
4. **收合預覽去格式**：`stripPreviewInline`（`[說明](任何目標)` → 說明、`**粗體**` → 字），只改預覽字串、仍是按鈕內純文字；程式碼區塊內的備用行照原文。
5. **文件**：`docs/agent-guide/tower-inbox.md` 新增〈📎 附件與「僅含檔案」（T1110，參考 PR #41）〉、預覽取行規則補一句、〈塔台訊息卡片（T0934）〉的「只查顯示出來的行」改寫為「先查顯示的、再補 📎 候選、被摺掉的仍不查」，驗證清單與實作位置表同步。

### 變更檔案

- `src/lib/tower-card-view.ts`：`stripPreviewInline`、`towerCardAttachmentText`、`towerCardAttachmentRefs`、`towerCardRefsToCheck`、`towerCardAttachments`、`attachmentName`、`TOWER_CARD_CHIPS_MAX`；預覽接 `stripPreviewInline`。
- `src/components/inbox/TowerCardsSection.tsx`：徽章、篩選、chip、參照排序接線。
- `src/lib/inbox-file-refs.ts`：只改 `INBOX_FILE_REF_MAX` 註解。
- `src/styles/inbox.css`：`.inbox-filter-pill`、`.tower-card-attach-badge`、`.tower-card-attach-chips`、`.inbox-file-chip`、`.inbox-muted-inline`（顏色用既有 `--accent-color` 預設 `#3b82f6`）。
- `src/locales/{en,zh-TW,zh-CN}.json`：`inbox.cards.onlyFiles` / `onlyFilesTooltip` / `attachments` / `moreAttachments` / `noFiles`。
- 新測試：`src/lib/__tests__/tower-card-attachments-t1110.test.ts`（14）、`src/components/__tests__/inbox-tower-card-attachments-t1110.test.tsx`（7）。
- `docs/agent-guide/tower-inbox.md`。

### 驗證

| 項目 | 結果 |
|---|---|
| `npm ci`（worktree） | exit 0 |
| `npm run typecheck` | 0 錯誤（exit 0） |
| `npm run test:unit` | PASS：Test Files 632 passed / 2 skipped（634）、Tests 11320 passed / 49 skipped（11369），exit 0 |
| `npx vite build` | exit 0 |
| 突變檢查 | 把元件改回 PR #41 的逐卡交錯排序（可見＋head 接在一起）後，上限的 2 個畫面測試失敗（2 failed / 5 passed），確認測試抓得到「擠掉可見連結」；已還原（未進 commit） |

證據分類：原始碼與單元 / 畫面測試、build；未做實機（runtime smoke）。

### 相關通過案例判定

工單無客戶驗收案例表；以既有連結測試作為不回歸依據：

- T0934 `src/components/__tests__/inbox-tower-card-file-refs-t0934.test.tsx`：PASS（未修改）。其中「收合卡只查加亮行：D370 / T0999 不查」仍成立（📎 候選不含 CT 編號）；「摺疊卡只查 head、`late.md` 在顯示全部前不查」仍成立（📎 候選也只取 head）。
- T1108 `src/components/__tests__/inbox-markdown-links-t1108.test.tsx`、`src/lib/__tests__/inbox-file-refs.test.ts`：PASS（未修改）。
- 上三檔單獨重跑：3 files / 56 tests passed；另 T0935 / T0936 連結測試一併 PASS（5 files / 64 tests）。
- `src/components/__tests__/inbox-tower-cards.test.tsx`、`src/lib/__tests__/tower-card-view.test.ts`：PASS（未修改）。

### Commit

- 產品：`b0390416` feat(inbox): T1110 tower card attachments badge, files-only filter, preview cleanup (ref. PR #41)（訊息含 `Refs #41`）
- branch：`ct/T1110`
- base_sha：`01c8d8fd06c8942759a90f20ccb5651be7baeafa`
- validated_sha：`b03904165b0b5eaf5b3ce622b365522249195ebd`
- head_sha：`b03904165b0b5eaf5b3ce622b365522249195ebd`
- worktree `git status --porcelain`：空。未 push、未在 PR 留言。

### 遭遇問題

- 無阻擋。PR 的 chip 點擊對二進位文件走 `openDeliverableExternally`；本單依工單只走既有 `openFileInFilesTab`（檔案頁籤的外部開啟由 T1109 負責）。

### 後續建議

- CLAUDE.md「塔台回合訊息卡（PLAN-068 W3 / T0905）」節不在本單 `affects_files`，未加 T1110 一句；如需要由塔台補（內容：📎 / 僅含檔案、可見參照優先、唯一實作 `towerCardRefsToCheck` / `towerCardAttachments`）。
- 未實機確認徽章 / chip 的版面，可列入下次整合走場。

### 互動紀錄

- [23:36] 開工：landing PASS、`npm ci` 背景執行。
- [23:42] 突變檢查：PR 交錯排序 → 上限測試 2 failed，已還原。

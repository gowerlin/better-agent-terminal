---
schema_version: 1
schema_kind: workorder
id: T1129
title: "待辦分頁 ⏸ / 🙋 各加「送出勾選」：勾選的題合成一則多行訊息送進塔台"
type: implementation
status: IN_PROGRESS
repo: better-agent-terminal
priority: P2
sizing: M
isolation: worktree
created_at: "2026-12-13T14:34:28+08:00"
started_at: "2026-12-13T14:35:58+08:00"
updated_at: "2026-12-13T14:35:58+08:00"
depends_on: []
related:
  - "U-217：A（D919）一則多行訊息，CT 已逐行處理、只改 BAT"
  - "U-218 自由回答（D920）⏸ 與 🙋 都支援，各區各有自己的按鈕"
  - "U-219 自由回答（D921）只送標題有勾選的題"
  - "CT `memory-protocol.md`〈回答格式與解析〉：「一則訊息有好幾行回答時逐行處理」"
  - "PLAN-069 / T0922（勾選框與「放棄勾選（N）」/「全部放棄」工具列）、T0938（多選）、T0937（其他）、T1102（已送出收合）"
  - "T0965 / T0968 / T1021 / T1126（選單開著、選單將開、回答早於選單的保留與 Esc 規則）"
affects_files:
  - src/components/inbox/InboxLists.tsx
  - src/components/inbox/__tests__/**
  - src/lib/tower-inbox.ts
  - src/lib/__tests__/tower-inbox*.test.ts
  - src/lib/inbox-answer.ts
  - src/stores/inbox-sent-store.ts
  - src/locales/**
  - src/styles/**
  - electron/notify-hold.ts
  - electron/__tests__/notify-hold*.test.ts
  - electron/preload.ts
  - electron/pty-manager.ts
  - CLAUDE.md
  - docs/agent-guide/tower-inbox.md
  - docs/agent-guide/notify-hold.md
  - _ct-workorders/T1129-inbox-send-checked-multiline.md
renew_count: 0
worker_question_timeout: 30
interaction:
  mode_hint: yolo
  interactive: false
  intervention_type: context-dependent
memory_overrides:
  - "🔴 單行回答（每列自己的送出鈕、放棄 / 略過批次行）的畫面、送出文字、IPC、保留與 Esc 行為逐字不變；既有測試不得為了通過而改斷言（T0965 / T0968 / T1021 / T1126 / T0922 / T0938 / T1102 相關測試全部照跑）。"
  - "🔴 BAT 永遠不替使用者選答案：送出的每一行都是該列目前畫面上的選擇；不得把沒勾選的列、沒有有效選擇的列偷偷送出或補預設。"
  - "🔴 多行只能在確定塔台程式收得到「一則多行」時用（終端塔台：bracketed paste 已開啟；面板塔台：輸入框收得到換行）；判斷不了就退回逐行（每行照既有單行路徑排隊），絕不把含換行的原始文字直接寫進 PTY（換行會被當成 Enter 提前送出）。"
  - "🔴 `tower-inbox:answer` 仍不得加進 `HELPER_CHANNEL_ROLES`、handler 照舊拒 `ctx.helper`；日誌只記 id / 行數 / 長度，不記回答內容。"
  - "🔴 回報區與 commit 內的路徑：使用者家目錄一律寫 `<使用者資料夾>`（公開 repo，D176 / D918）。"
  - "🔴 不 push、不發版、不觸發 GitHub workflow；不改 CT 檔與 `_tower-state.md`。"
  - "🔴 yolo：問題依 ct-exec § Questions For Tower 問塔台，不問使用者。"
---

# T1129 — 待辦分頁「送出勾選」：勾選的題合成一則多行訊息送進塔台

## 背景

使用者回報：待辦分頁「⏸ 待你決定」同時有多題時，只能一題一題送；塔台開始處理第一題後，後面的回答被保留（卡住），塔台也要分好幾個回合處理，浪費 token。現在有「放棄勾選（N）」/「全部放棄」，沒有對應的送出。

使用者的決定：
- U-217：A —— 多題合成**一則多行訊息**（每題一行）送進塔台。CT 規則已寫「一則訊息有好幾行回答時逐行處理」，所以只改 BAT。
- U-218 —— ⏸ 與 🙋 **都支援，各區各有自己的按鈕**（比照「放棄勾選」每區一個），各送該區的題，一區一則訊息。
- U-219 —— **只送標題有勾選的題**（列標題的勾選框，就是現在放棄批次用的那個 `DismissCheck`）。

## 任務

1. **按鈕**：在 ⏸ 與 🙋 各自的工具列（`DismissToolbar` 那一排，`InboxLists.tsx`）加「送出勾選（N）」（🙋 同名；i18n 鍵自訂，三語都補）。勾選數 0 時停用。勾選框只在 `inbox_features` 含 `dismiss` 時才有，所以按鈕也只在那時出現（沒有 `dismiss` 時畫面維持現狀）。
2. **每列送出的那一行**（按下當下取，與該列自己的送出鈕會送的文字完全相同）：
   - ⏸：單選 `U-n：<代號>`、多選 `multiAnswerText`、「其他」`U-n：<文字>`；勾選了但該列沒有可送的選擇（該列送出鈕此刻是停用的，例如沒有推薦也沒選、「其他」空白）→ **整批不送**，提示哪幾題缺選擇，讓使用者補完或取消勾選。
   - 🙋：該列「失敗」輸入框打開且有說明 → `A-n：失敗 <說明>`；打開但空白 → 同上整批不送並提示；否則 `A-n：完成`。
   - 已送出過（T1102 收合中）的列被勾選：照樣送（等同重送），確認畫面標「重送」。
   - 各列的選擇狀態目前在各自的 row 元件內；怎麼讓工具列取到（lift state、registry、ref）由你決定，不得改變單列行為。
3. **頁內確認**（比照放棄批次的頁內確認，不用 `window.confirm`）：列出將送出的每一行（長形題號照 T1073 只改顯示、送出維持短形），確認後送出。
4. **傳送**：
   - 一區的勾選行依清單順序以 `\n` 合成一則訊息。`checkInboxAnswer` 放寬為：多行時**每一行**都要通過現有單行檢查（含放棄 / 略過批次行），另訂行數與總長上限（建議 ≤ 20 行、總長 ≤ 8,000 字，常數集中）；單行的判斷逐字不變。`NOTIFY_HOLD_ANSWER_MAX_CHARS` / `enqueueAnswer` 的單行限制同步調整，只對多行放寬。
   - **終端塔台**：以 bracketed paste（`ESC[200~` … `ESC[201~`）寫入整段，再送一次 Enter；只在確定塔台程式已開啟 bracketed paste（DECSET 2004）時這樣送。開啟與否怎麼得知（例如主行程掃 PTY 輸出的 `ESC[?2004h` / `l`，比照既有的唯讀掃描）由你設計；不確定 → 退回逐行（每行照既有單行路徑各排一筆，等同使用者連按每列送出），確認畫面說明會分成幾次送。
   - **面板塔台**（`sendPanelTowerAnswer`）：查證面板輸入框能否收多行並一次送出；可以就一則送，不行就退回逐行。
   - 遠端舊 bat-server 拒絕多行（回 `multiline` / `invalid`）→ 退回逐行，不報錯給使用者以外的地方。
5. **保留與選單規則**（`electron/notify-hold.ts`）：多行訊息視為**一筆**待送項目（同一個 Enter）。`answerIds` / `menu` / `questions` / 重複判斷要涵蓋訊息內所有 `U-n`。規則從嚴：任一行依現有規則應保留 → 整筆保留；選單 Esc 只在現有規則對這筆的題號會送 Esc、且沒有任何一行要求繼續保留時才送；判不出就保留。把多行時的判斷寫成表放進 docs。單行逐字不變。
6. **已送出紀錄**（`inbox-sent-store`）：整批送出後每一列都記成已送出（各自的那一行），失敗不記；被保留（`held`）照單列的處理。
7. **草稿**：多行貼上與既有草稿偵測（`tower-input-draft.ts`、`user-prompt-submit` 清草稿、T1125）不得互相誤判；有疑慮就加測試釘住。
8. 更新 CLAUDE.md「待辦分頁的契約 v2 清單與回答」與「塔台等使用者回答時保留 Worker 通知」兩節（只補幾行，細節進 docs）、`docs/agent-guide/tower-inbox.md`、`docs/agent-guide/notify-hold.md`。
9. commit 到 `ct/T1129`。

## 驗證

- `npm run typecheck` = 0、`npm run typecheck:electron` = 0、`npx vite build` 成功。
- `npm run test:unit` 全過（已知負載下偶發逾時的 `shared-conout` / `headless-*` 單跑通過即可，回報區註明）；新增測試至少涵蓋：多行 `checkInboxAnswer`（每行檢查、上限、單行不變）、兩區各自的「送出勾選」（只送勾選列、缺選擇整批不送、重送標示、🙋 完成 / 失敗）、notify-hold 多行一筆（保留從嚴、Esc 判斷、重複判斷、bracketed paste 寫入與退回逐行）。
- **實機**（隔離實例 `--runtime=e2e-*`，不碰使用者正在用的 BAT）：契約 2 的 claude 塔台分頁，從待辦分頁勾兩題 ⏸ 送出，確認 claude 輸入框收到兩行、只送出一次、塔台一個回合逐行處理（截圖或 `read-output` 證據）；再驗一次退回逐行（例如塔台未開 bracketed paste 的情境）。實機做不到 → 依停止條件回 PARTIAL，寫清楚缺什麼。
- 回報區寫明：多行判斷表、bracketed paste 偵測方式、退回逐行的條件、`base_sha` / `validated_sha` / `head_sha`；結束後沒有殘留程序。

## 停止條件

- claude CLI 收到 bracketed paste 多行仍會在換行處提前送出、或無法可靠判斷 bracketed paste 狀態 → 停下問塔台（可能改走逐行或其他做法，需使用者決定）。
- 需要改 CT 規則或回答格式才能完成 → 停下問塔台。

---

## 回報區

（Worker 填寫）

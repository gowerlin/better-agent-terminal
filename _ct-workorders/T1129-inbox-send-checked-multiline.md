---
schema_version: 1
schema_kind: workorder
id: T1129
title: "待辦分頁 ⏸ / 🙋 各加「送出勾選」：勾選的題合成一則多行訊息送進塔台"
type: implementation
status: DONE
repo: better-agent-terminal
priority: P2
sizing: M
isolation: worktree
created_at: "2026-12-13T14:34:28+08:00"
started_at: "2026-12-13T14:35:58+08:00"
updated_at: "2026-12-13T15:03:36+08:00"
completed_at: "2026-12-13T15:03:36+08:00"
session_ids:
  - "1149dde7-20a2-4758-bcdd-226ab7291f34"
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

### 完成狀態

- **狀態**：DONE
- **session_id**：1149dde7-20a2-4758-bcdd-226ab7291f34
- **branch**：`ct/T1129`
- **base_sha**：`d852396d5bdf8ad6aa86405876a421934d98527f`
- **validated_sha**：`b36c5b9f58c70f64b5d5a0aef2b86b270c98cd80`
- **head_sha**：`b36c5b9f58c70f64b5d5a0aef2b86b270c98cd80`（＝ validated_sha；所有關卡在這個 commit 上重跑過）

### 落地檢查

- **結果**：PASS
- C-0：`repo` = `better-agent-terminal`，`basename "$CT_HOME"` = `better-agent-terminal` → PASS
- C-1：工單在 `$CT_HOME/_ct-workorders/` 之下 → PASS
- C-3：`affects_files` 前 5 筆可測項目都存在 → PASS
- C-2：工單沒有 `branch` 欄位（不適用）
- `CT_HOME` = 主 checkout（`D:/ForgejoGit/@Gower_Labs/BMad-Guide/better-agent-terminal/better-agent-terminal`）；`CT_WORKTREE_BRANCH` = `ct/T1129`；`BAT_WORKSPACE_ID` = `cc0afc4a-57e9-4f41-b2ed-a2d8bac9e36b`（只記錄）
- 依賴：worktree 沒有 `node_modules`，依專案慣例在 worktree 執行 `npm ci`（exit 0）

### 結果摘要

待辦分頁 ⏸ 與 🙋 的工具列（有 `dismiss` 時）各多一個「送出勾選（N）」。只送勾選的列；每一行就是該列此刻自己的送出鈕會送的文字；勾選了但沒有可送內容的列會讓整批不送，並列出題號。頁內確認（題號照 T1073 顯示長形、送出維持短形，已送出過的列標「重送」）之後，合成**一則** `\n` 連接的多行訊息送進塔台：
- 面板塔台：一則（`textarea` 整段送出）。
- 塔台分頁：塔台程式已開 bracketed paste → 主機寫成一次 bracketed paste，再送一次 Enter；沒開或不知道 → 主機回 `invalid`，視窗逐行送。
- 每一列各自記成已送出（`held` 照單列處理），失敗的列不記、保留勾選。

單行回答（每列的送出鈕、放棄 / 略過批次行）的畫面、文字、IPC、保留與 Esc 行為都沒變，既有測試的斷言沒改。

### 多行判斷表（主機 `enqueueAnswer` / `send`，規則從嚴；完整版在 `docs/agent-guide/notify-hold.md`「多行回答（T1129）」）

| 項目 | 單行（不變） | 多行 |
|---|---|---|
| 收不收 | 照舊 | 另外要求 bracketed paste 已開；不是 → `multiline-unsupported`（對外 `invalid`），視窗逐行送 |
| 每分頁 8 筆上限 | 一行一筆 | 整則一筆、一個 Enter |
| 重複（T0964） | 同一行在待送 → 回那一筆 | 逐行比對（也比對其他多行項目裡的行）：全部都在 → 重複；部分在 → 只排沒在的行（剩一行就當單行回答） |
| prompt / `draft` / swap / atomic / 選單紀錄 | 照舊 | 和文字無關，照舊（整則） |
| 選單將開（T1021） | 該行 | **任一行**成立 → 整則保留 |
| 新題尚未有選單（T1126 (a)） | 該行的 `U-n` | 訊息內所有 `U-n`：任一題成立 → 整則保留 |
| 送不送 Esc（T0965 / T0968 / T1126 (a)） | `menuEscDecision` → fresh | **每一行**都得到 `esc` 才送一個 Esc；任一行不是（`A-n`、不在選單、過期）→ 不送，整則等選單關閉（`menuEscDecisionForLines`） |
| 已回答紀錄（T1126 (b)） | 該行的 `U-n` | 訊息內所有 `U-n` |
| 判不出 | — | 保留 |
| 送出前 bracketed paste 已關 | — | 在原位置拆成逐行的單行回答（第一行沿用 `holdId`，每行各一個 Enter，各自照單行規則；`splitIntoLines`） |

### bracketed paste 偵測方式

- `BracketedPasteTracker`（`electron/notify-hold.ts`，純函式）由 PtyManager 在 `enqueuePtyOutput` 唯讀掃描每段輸出（和 OSC 7501 掃描同一個位置，輸出原樣傳下去）：`ESC[?…2004…h` → 開，`…l` → 關，RIS（`ESC c`）→ 關。被切在兩段輸出之間的序列，用保留的短尾巴接起來。BAT 重開時從 replay 補掃最後一個狀態；PTY 結束 / ⏻ 重啟時清掉。讀取介面 `PtyManager.isBracketedPasteOn(id)`，回傳 `true` / `false` / `null`。
- 只有 `true` 才送一則。寫入的內容和 xterm 自己貼上時相同：`ESC[200~` ＋ 各行以 `\r` 連接 ＋ `ESC[201~`。
- **實測（停止條件查證）**：用 node-pty 直接起內嵌 claude 2.1.331（Windows ConPTY）。claude 啟動時送出 `ESC[?2004h`，資料夾信任對話框結束時先 `l`、進主畫面再 `h`。寫入兩行 bracketed paste 之後，輸入框顯示兩行、沒有開始回合；再送一個 `\r` → 一個回合，claude 回答它收到 2 行（`COUNT2`）。**停止條件不成立。**

### 退回逐行的條件

1. 塔台分頁的程式沒開 bracketed paste，或 BAT 還沒看到 2004（`false` / `null`）→ 主機拒絕，視窗逐行送（每行走單行路徑各排一筆）。
2. 遠端舊 bat-server（T1129 前，拒絕所有多行文字）回 `invalid` → 同上。
3. 已收下的多行項目，在送出前 bracketed paste 被關掉 → 主機在原位置拆成逐行。
4. 其他拒絕（面板 `draft`、`held-full`、找不到分頁…）**不**退回逐行：每一列顯示同一個失敗原因。

### 變更檔案

- `src/components/inbox/InboxLists.tsx`：「送出勾選」按鈕、頁內確認、提示、結果行；各列以 `useRowLine` 登記「此刻會送的那一行」（`collectRowLines`）；`useAnswerSender` 加 `sendLines`，待選塔台的狀態改成一般化的 `run`（單列行為不變）
- `src/lib/inbox-answer.ts`：`sendInboxAnswerLines`（一則，或逐行退回）
- `src/lib/tower-inbox.ts`：`checkInboxAnswerMessage`、`INBOX_ANSWER_MAX_LINES` = 20、`INBOX_MULTI_ANSWER_MAX_CHARS` = 8,000、`inboxAnswerLines`、`displayInboxLine`；`inboxAnswerIds` / `inboxAnswerLogIds` 多行時涵蓋每一行（單行結果不變）
- `electron/notify-hold.ts`：`BracketedPasteTracker`、多行 `enqueueAnswer`（逐行重複判斷、bracketed paste 前提）、`menuEscDecisionForLines`、`menuPendingForLines`、送出時寫 bracketed paste、`splitIntoLines`、handler 把 `multiline-unsupported` 對外轉成 `invalid`
- `electron/pty-manager.ts`：接上 tracker（輸出、replay、PTY 結束），新增 `isBracketedPasteOn`
- `src/locales/{zh-TW,zh-CN,en}.json`：`inbox.sendChecked.*`（三語言鍵相同）
- `src/styles/inbox.css`：確認清單與提示的樣式
- `CLAUDE.md`：「待辦分頁的契約 v2 清單與回答」與「塔台等使用者回答時保留 Worker 通知」各補一行
- `docs/agent-guide/tower-inbox.md`：新增「送出勾選」一節；`docs/agent-guide/notify-hold.md`：新增「多行回答（T1129）」一節（含判斷表）
- 新測試：`src/lib/__tests__/tower-inbox-multiline-t1129.test.ts`（8）、`electron/__tests__/notify-hold-multiline-t1129.test.ts`（22）、`src/components/inbox/__tests__/inbox-send-checked-t1129.test.tsx`（16）

### 驗證

在 `b36c5b9f`（= head_sha）上：
- `npm run typecheck`：exit 0（0 個錯誤）
- `npm run typecheck:electron`：exit 0（0 個錯誤）
- `npx vite build`：exit 0
- `npm run test:unit`：exit 0，648 個檔案通過 / 2 個略過；11,620 個測試通過 / 44 個略過（沒有偶發逾時）
- 新測試涵蓋：多行 `checkInboxAnswerMessage`（每行檢查、20 行 / 8,000 字上限、`\r` / 空行、單行和 `checkInboxAnswer` 相同）；兩區各自的「送出勾選」（只送勾選列、清單順序、缺選擇整批不送、「其他」/ 自由回答、單題、重送標示、確認開著時改了內容、退回逐行、held / 失敗、T1073 前綴、🙋 完成 / 失敗、兩區分開、面板一則）；notify-hold 多行一筆（偵測器含跨段與 RIS、一筆一個 Enter、off / unknown 拒絕、草稿保留、上限算一筆、送出前關掉 → 拆行、逐行重複、選單從嚴與 Esc、T1021、T1126 (b)、handler `invalid` 與 helper 拒絕、草稿不誤判、PtyManager source guard）

**實機（隔離實例 `--runtime=e2e-t1129-1797145197595`，不碰使用者正在用的 BAT；暫時性 spec，跑完就從 `e2e/` 刪除，見偏離 3）**：一個工作區、兩個宣告契約 2 的塔台分頁，`_tower-state.md` 有 U-1 / U-2 和 `inbox_features: ["recommended", "dismiss"]`。
- **A：真的內嵌 claude 2.1.331**（xterm `bracketedPasteMode` = true）。從待辦分頁勾 U-1、U-2 →「送出勾選（2）」→ 確認清單 `U-1：A` / `U-2：B` → 選塔台 A。claude 輸入框收到兩行（畫面 `❯ U-1：A` / `  U-2：B`），**只回答一次**：`LINES=2 FIRST=U-1：A LAST=U-2：B`（工作區 CLAUDE.md 要求 claude 回報收到幾行）。主機日誌：`[notify-hold] answer terminal=e2e-t1129-claude source=answer lines=2 len=11 (sending)` → `sent … part=text len=11` → `sent … part=enter len=0`（只有一個 Enter）；畫面結果行「已合成一則訊息送出（2 行）」，兩列收合成「✓ 已送出」。
- **B：退回逐行**（`e2e/fixtures/fake-line-editor.mjs`，從不開 bracketed paste）。同一批改送到塔台 B：`answer multiline refused terminal=e2e-t1129-fake lines=2 len=11 (bracketed paste unknown)` → renderer `one by one` → 兩筆單行（`U-1：A` 立即送、`U-2：B` 排在後面 `held`，之後送出）；fake TUI 的 `submitted.jsonl` = `["U-1：A", "U-2：B"]`（兩次各自送出）；結果行 `data-inbox-send-result="lines"`。
- 結果：`1 passed (24.3s)`；收尾日誌 `Terminal Server pid 23444 alive after teardown: false`、`runtime userData removed: true`。
- 證據（截圖、claude 畫面文字、results.json）在 `<使用者資料夾>/AppData/Local/Temp/claude/s/620642062825/scratchpad/t1129-out/`（暫存目錄，可能被清掉；重點已寫在上面）。
- **沒有殘留程序**：跑完後用 `Get-CimInstance Win32_Process` 查命令列含 `bat-t1129` / `probe-cwd` / `e2e-t1129` / `fake-line-editor` / `probe-claude-paste` 的程序：沒有。

### 偏離與決定

1. **`checkInboxAnswer` 沒有放寬，另外新增 `checkInboxAnswerMessage`。** 工單寫「`checkInboxAnswer` 放寬」，但既有測試 `tower-inbox.test.ts`、`tower-inbox-plan069.test.ts` 斷言多行文字回 `multiline`；🔴 memory_overrides 禁止為了通過而改斷言。所以 `checkInboxAnswer` 保持只收單行，host handler、`enqueueAnswer`、renderer 改用 `checkInboxAnswerMessage`（沒有 `\n` 的文字就是 `checkInboxAnswer` 本身；多行時每一行都要通過 `checkInboxAnswer`）。效果和工單要求的相同。
2. **主機內部的拒絕原因 `multiline-unsupported`，對外回 `invalid`。** `TowerInboxAnswerResult` 型別在 `src/types/notify-hold.ts`，不在 `affects_files`；又因為舊 bat-server 本來就回 `invalid`，視窗用同一條路退回逐行。主機日誌照樣記真正的原因。
3. **實機 spec 沒有 commit。** `e2e/` 不在 `affects_files`；spec 暫時複製到 `e2e/` 執行，跑完就刪掉，原檔留在暫存目錄 `…/scratchpad/t1129-send-checked.spec.ts`。建議後續開單把它正式收進 `e2e/`。
4. 沒改到的 `affects_files`：`src/stores/inbox-sent-store.ts`（現有的 `recordInboxSent` 已經夠用）、`electron/preload.ts`（`answer` 原樣傳文字，不需要改）。草稿偵測（`tower-input-draft.ts`）沒改：BAT 寫 bracketed paste 是自己的寫入，不經 `onUserInput`；用測試釘住了不會誤判。
5. 🙋「失敗」框打開但空白：單列自己的送出鈕會送 `A-n：失敗`（行為不變），但照工單規定，批次遇到這種列整批不送並提示。

### 已知限制

- 退回逐行時每一行是一筆待送項目：塔台被擋住（草稿、對話框）時超過 8 行，後面的行回 `held-full`（該列顯示失敗、保留勾選）。一則送出時整則只算一筆。
- 確認畫面沒辦法事先知道塔台此刻收不收得到多行（不新增查詢 channel），所以寫「會合成一則；收不到多行時改成逐行（N 次）」，送出後的結果行再說明實際走了哪一種。
- 沒有用 CT 真塔台（`/control-tower`）驗證 CT 會逐行解析；實機用的是一般 claude 加上工作區 CLAUDE.md，證明它收到的是一則兩行的訊息、只有一個回合。CT 的逐行規則是 CT 那邊的事（U-217 已確認）。

### 遭遇問題

- 第一次跑實機時，日誌多印了一次 `lines=2 lines=2`（`describe` 已經加了這個欄位）。修正後重新 build、重跑實機，通過。
- 第一次 probe 時，claude 的資料夾信任對話框預設選項是「No, exit」；改成先 ↓ 再 Enter。這只影響 probe，不影響產品。

### 後續建議

- 開一張單，把 `t1129-send-checked.spec.ts` 正式收進 `e2e/`（需要把 `e2e/**` 放進該單的 affects_files）。

### Commit

- 產品：`b36c5b9f` feat(inbox): send checked answers as one multi-line message (T1129)（在 `ct/T1129`）
- 工單：開工 `f6b9e7f4`（main checkout）；收尾 commit 見本檔最後一次 commit

### 互動紀錄

- [14:36] 開工；落地檢查 PASS；worktree 沒有 `node_modules` → `npm ci`
- [14:43] 停止條件查證：node-pty 起內嵌 claude，bracketed paste 兩行＋一次 Enter = 一個回合（COUNT2）→ 繼續
- [14:51] 兩個既有測試斷言多行回 `multiline` → 改成新增 `checkInboxAnswerMessage`，`checkInboxAnswer` 不動（偏離 1）
- [15:00] 實機隔離實例兩個階段都通過
- 塔台補充檢查（驗證前 / commit 前 / 寫回報前）：沒有新段落

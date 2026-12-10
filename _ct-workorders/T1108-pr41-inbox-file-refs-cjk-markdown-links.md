---
schema_version: 1
schema_kind: workorder
id: T1108
title: "參考 PR #41 自行實作 ①：檔案參考支援中文路徑段與 Markdown 連結（顯示說明文字），修正路徑後接中文失去連結"
type: implementation
status: DONE
repo: better-agent-terminal
priority: P2
sizing: M
isolation: worktree
created_at: "2026-12-10T23:08:01+08:00"
updated_at: "2026-12-10T23:19:54+08:00"
started_at: "2026-12-10T23:09:39+08:00"
completed_at: "2026-12-10T23:19:54+08:00"
session_ids:
  - "019d8eb2-1e38-4b99-93d0-70fe6ffbab63"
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

### 完成狀態

- **狀態**：DONE
- **摘要**：參考 PR #41 自行實作：句中路徑第一段之後可含中文；最後一段在「副檔名＋中文」處停（修掉 PR 寫法「路徑後接中文失去連結」的回歸，另外也避開 PR 寫法的兩個未列出回歸：`docs/a.md: 說明`、`docs/a.md-說明`）；Markdown `[說明](file:///…)` / `[說明](相對路徑)` 存在才連、只顯示「說明」、`title` 是相對路徑（U-190：A）。
- **session_id**：019d8eb2-1e38-4b99-93d0-70fe6ffbab63

### 落點檢查

- 結果：PASS
- C-0：工單 `repo` = `better-agent-terminal`；`basename "$CT_HOME"` = `better-agent-terminal` → PASS
- C-1：工單在 `$CT_HOME/_ct-workorders/` 之下 → PASS
- C-3：`affects_files` 抽查 `src/lib/inbox-file-refs.ts`、`src/components/inbox/InboxRefText.tsx`、`src/lib/__tests__/inbox-file-refs.test.ts`、`src/components/__tests__/`、`docs/agent-guide/tower-inbox.md` 全部存在 → PASS
- C-2：工單無 `branch` 欄位；目前分支 `ct/T1108`
- 證據：`CT_HOME` = `D:\ForgejoGit\@Gower_Labs\BMad-Guide\better-agent-terminal\better-agent-terminal`、`CT_WORKTREE_BRANCH` = `ct/T1108`、`BAT_WORKSPACE_ID` = `cc0afc4a-57e9-4f41-b2ed-a2d8bac9e36b`、`CT_MODE` = `yolo`、`CT_INTERACTIVE` = `0`

### worktree SHA

- **branch**：`ct/T1108`
- **base_sha**：`15f843a9835421b423b6abadad0b1104b2919b4f`
- **validated_sha**：`a9e601a31ea5cfbea1aaa705e39725421b4a5132`
- **head_sha**：`a9e601a31ea5cfbea1aaa705e39725421b4a5132`
- 說明：關卡先在未提交的工作樹跑過一輪，提交後在 `a9e601a3` 上三道關卡全部重跑（結果見〈驗證〉），之後沒有任何產品 commit。`git -C "$CT_WORKTREE" status --porcelain` 為空。

### 變更檔案

| 檔案 | 內容 |
|---|---|
| `src/lib/inbox-file-refs.ts` | `WIDE_PATH_CHAR`（非 ASCII 字母，排除中文標點區段）、新 `PATH_SOURCE`（第一段 ASCII，之後的段可含中文）、`cutAfterExtension`（最後一段在第一個「`.副檔名`＋〔`.`/`-`〕＋非 ASCII」處截斷，截斷後從截斷點重新掃描）、`markdownLinkRef` / `percentDecode`、`splitFileRefs` 認得 Markdown 連結、`TextPart` ref 多選用 `label` |
| `src/components/inbox/InboxRefText.tsx` | 連結成立時顯示 `label`（否則照舊 `text`）；檔頭註解更新 |
| `src/lib/__tests__/inbox-file-refs.test.ts` | +2 個 describe（中文路徑段 6 項、Markdown 連結 6 項）；既有測試未改 |
| `src/components/__tests__/inbox-markdown-links-t1108.test.tsx` | 新：存在的 Markdown 連結只顯示說明、`title` / `data-inbox-file-ref` 是相對路徑、點擊送 `workspace-switch-tab` + `file-tree-reveal`；不存在 / 工作區外 / URL 照原文、沒有按鈕；中文路徑連結文字不變、副檔名後的中文是文字 |
| `docs/agent-guide/tower-inbox.md` | 〈必守規則〉「文字不變，Markdown 連結顯示說明文字（T1108 / U-190）」；〈辨識規則〉表的路徑列與新 Markdown 列、「一律不連結」與中文規則；新小節〈Markdown 連結與中文路徑段（T1108）〉；〈已知限制〉補一條 |
| `CLAUDE.md` | 「待辦分頁的契約 v2 清單與回答」的參考檔案連結那一行補一句（T1108），未新增小節 |

### 逐句期望表（base `15f843a9` vs PR #41 `69c7b1cf` vs 本單）

探針以 tsx 載入三個版本的 `inbox-file-refs.ts`，列出 `splitFileRefs` 得到的參照（`[說明]` = label）；本單每句都驗過 round-trip（部分串接回原文）。

| 句子 | base | PR #41 | 本單 |
|---|---|---|---|
| `產出 docs/中文/盤點表.xlsx 已完成` | — | `docs/中文/盤點表.xlsx` | `docs/中文/盤點表.xlsx` |
| `路徑 D:/Projects/測試專案/報表.pdf，請確認` | — | `D:/Projects/測試專案/報表.pdf` | 同 PR |
| `看 文件/說明.md` | — | — | — |
| `已更新 docs/agent-guide/tower-inbox.md與 CLAUDE.md` | 兩個 | 🔴 只剩 `CLAUDE.md` | `docs/agent-guide/tower-inbox.md`、`CLAUDE.md` |
| `已更新 docs/agent-guide/tower-inbox.md與CLAUDE.md` | 兩個 | 🔴 `…tower-inbox.md與CLAUDE.md`（一個不存在的路徑） | 兩個 |
| `見 docs/中文/說明.md與 README.md` | `README.md` | `README.md` | `docs/中文/說明.md`、`README.md` |
| `見 docs/a.md，然後` / `見 docs/a.md。` / `改了 docs/a.md、docs/b.md` | 正確 | 正確 | 正確 |
| `請看docs/a/b.md，然後` | `docs/a/b.md` | 同 | 同 |
| `見 src/a.ts:12 與 docs/a.md: 說明` | `src/a.ts`、`docs/a.md` | 🔴 只剩 `src/a.ts`（`docs/a.md:` 吃進 `:`） | 同 base |
| `見 docs/a.md-說明` | `docs/a.md` | 🔴 — | 同 base |
| `升到 v0.8.3/v0.8.4 之後` | 候選 `v0.8.3/v0.8.4` | 同 | 同（照舊只是候選，不存在不連） |
| `比例 1/2 完成`、`and/or 與 TCP/IP` | — | — | — |
| `見 https://example.com/a/b.md`、`見 https://example.com/文件/a.md` | — | — | — |
| `看 ../docs/a.md` | 候選（`resolveRefPath` 擋） | 同 | 同 |
| `\\server\share\a.md` | — | — | — |
| `[WBS 盤點表](file:///D:/Projects/%E5%B0%88%E6%A1%88/WBS%2012-10.xlsx#L10)` | — | `D:/Projects/專案/WBS 12-10.xlsx [WBS 盤點表]` | 同 PR |
| `[SA 規格](docs/sa/spec.md#sec-1)`＋`[官網](https://…)`＋`[UNC](file://host/…)` | `docs/sa/spec.md`（裸路徑） | `docs/sa/spec.md [SA 規格]` | 同 PR |
| `[x](../../etc/passwd.md)` | 候選 | 候選 `[x]` | 候選 `[x]`（`resolveRefPath` 擋，不連） |
| `[x](javascript:alert(1))` | — | — | — |
| `[x](javascript%3Aalert.md)` | 候選名 `3Aalert.md` | 同 | 同（Markdown 目標 decode 後是 `javascript:` → 不當檔案連結） |
| `[說明](docs/%E4%B8%AD.md)` 與 ``[`docs/b.md`](https://x.test)`` | `AD.md`、`docs/b.md` | `docs/中.md [說明]`、`docs/b.md` | 同 PR |
| `[決策](D370)` 與 `[readme](README.md)` | `D370`、`README.md` | 加 label | 同 PR |
| `[POSIX](file:///home/u/ws/a.md)` | — | `/home/u/ws/a.md [POSIX]` | 同 PR |

與 PR 寫法的差別：PR 的 `PATH_SEG_TAIL` 允許任何非空白、非指定標點字元；本單只多收「非 ASCII 字母」（`WIDE_PATH_CHAR`），ASCII 部分維持 `[\w.\-@~]`，並在最後一段截斷。其餘：Markdown 失敗時從 `[` 的下一個字重新找（裡面的反引號參照照舊可連）、decode 後再擋 `scheme:` 與控制字元、`file:` 也去掉 `?query`；label 欄位名 `label`（PR 為 `displayText`）。

### 相關通過案例判定

工單無〈相關通過案例〉節；依驗收要求核對 T0930 / T0934 / T0935 / T0936 既有測試：

| 案例 | 測試 | 結果 |
|---|---|---|
| T0930 | `src/lib/__tests__/inbox-file-refs.test.ts`（既有段落）、`src/components/__tests__/inbox-file-refs-t0930.test.tsx` | 通過，斷言未改 |
| T0934 | `src/components/__tests__/inbox-tower-card-file-refs-t0934.test.tsx` | 通過，斷言未改（收合摘要仍純文字） |
| T0935 | 同單元測試 T0935 段、`inbox-bare-filename-refs-t0935.test.tsx` | 通過，斷言未改 |
| T0936 | 同單元測試 soleFileRef 段、`inbox-command-file-t0936.test.tsx` | 通過，斷言未改 |
| T0980 | `inbox-file-refs-recheck-t0980.test.tsx` | 通過 |

### 驗證

| 關卡 | 結果（在 `a9e601a3`） |
|---|---|
| `npm ci`（worktree） | exit 0 |
| `npm run typecheck` | exit 0（0 errors） |
| `npx vite build` | exit 0 |
| `npm run test:unit` | exit 0：Test Files 627 passed / 2 skipped；Tests **11172 passed / 44 skipped** |
| 單元 `inbox-file-refs.test.ts` | 47 passed（+12） |
| `src/components/__tests__/inbox-*` | 18 檔 187 passed |

- 第一輪（提交前、`vite build` 之前）全套有 1 個失敗：`electron/remote/__tests__/headless-terminal.test.ts` 〈create-agent-command …〉5 s 逾時（headless PTY，與本單無關）；單獨重跑 5/5 通過，之後兩輪全套都 0 失敗。
- `typecheck:electron` 未跑（本單沒改 `electron/**`）。

### 互動紀錄

- 無（yolo；未向塔台提問）。

### 遭遇問題

- 無阻擋。注意事項：🙋 指令欄（`InboxLists.tsx` 的 `<code>`，不在本單 `affects_files`）也經 `InboxRefText`，若 `command` 中含存在的 Markdown 檔案連結，畫面顯示說明文字（「複製指令」複製的仍是原文）；整個 `command` 就是一個 Markdown 檔案連結時走 T0936 行為 B，連結文字顯示原文。已寫進 docs〈Markdown 連結與中文路徑段（T1108）〉。

### 後續建議

- 若希望指令欄（`<code>`）一律顯示原文，可另開小單讓 `InboxRefText` 多一個「不顯示 label」參數並在 `InboxLists.tsx` 指令欄使用。
- PR #41 留言（說明採用方式與回歸）由塔台決定是否處理；本單未留言、未 push。

### Commit

- 產品：`a9e601a3`（`ct/T1108`，訊息含 `Refs #41`，未寫 `Co-authored-by` 貢獻者）
- 工單：見主 checkout 的工單 commit

---
schema_version: 1
schema_kind: workorder
id: T1137
title: "研究：BAT 讀檔上限 512 KiB 能否放寬、放寬到多少；CT 大檔的解析與顯示效能；選項 C（讀封存檔索引）可行性"
type: research
status: DONE
repo: better-agent-terminal
project: maintenance
priority: P2
sizing: M
created_at: "2026-12-18T09:34:55+0800"
started_at: "2026-12-18T09:36:53+0800"
updated_at: "2026-12-18T09:47:34+0800"
completed_at: "2026-12-18T09:47:34+0800"
session_ids:
  - "c6484236-49e7-4aae-9bdc-ec3adbd9fdcf"
depends_on: []
related:
  - "PLAN-077；D939；T0708 / BUG-172；專案A HANDOVER 2026-12-15；CT D1210"
affects_files:
  - _ct-workorders/T1137-research-file-read-limit.md
  - experiments/read-limit-eval/**
renew_count: 0
isolation: worktree
workdir: worktree ct/T1137
interaction:
  mode_hint: on
  interactive: true
  intervention_type: context-dependent
memory_overrides:
  - "🔴 worktree 隔離（比照 T1136）：所有實驗在 BAT 建立的 worktree（分支 `ct/T1137`）進行，依 ct-exec § Worktree Isolation。主 checkout 只能寫本工單檔（`git -C \"$CT_HOME\" commit --only _ct-workorders/<本檔>`）；主 checkout 的其他檔一律不改，不切分支、不 merge / rebase、不 push。"
  - "🔴 研究工單：不改產品程式（`src/`、`electron/`、`scripts/`、`native/`、`build/`、`package.json`、lock、設定檔等，worktree 內也不改）。量測需要暫時改上限時，只能在 PoC 腳本裡呼叫解析函式或自己組元件，不得改產品原始檔；需要 `npm ci`、`npx vite build`、既有測試時都在 worktree 內跑（BAT 不幫 worktree 裝依賴）。"
  - "🔴 PoC 放在 worktree 的 `experiments/read-limit-eval/`（合成大檔產生器、量測腳本、結果彙總），commit 到分支 `ct/T1137`；該目錄放自己的 `.gitignore` 擋 `node_modules/`、合成出來的大檔、log。收單前 `git -C \"$CT_WORKTREE\" status --porcelain` 必須為空。分支是否合回主線由使用者另行決定，本單不合併。"
  - "🔴 不碰使用者正在用的 BAT：不得啟動、結束、重裝安裝版或它的 Terminal Server，不讀寫它的 userData；需要實際啟動 BAT 量測時只能用 repo 建置＋隔離 userData（既有 e2e fixture `launchIsolated` 等）。不得讀、印、寫任何 `BAT_REMOTE_TOKEN` 值。"
  - "🔴 不改任何 CT 檔與其他專案：專案A、BMad-Guide 的檔只能唯讀參考（例如取得真實檔案的大小與列數），不得複製其內容進本 repo；合成檔用產生器做，內容是假資料。"
  - "🔴 互動：研究型工單可問使用者（`CT_INTERACTIVE=1`，每次最多 3 題，依 ct-exec 研究模式規則）。Git：主 checkout 只 commit 本工單檔；worktree 只 commit `experiments/read-limit-eval/` 下的檔（`git add <明確路徑>`，不用 `-A` / `.`）。禁止 `git stash`（含 `git stash list`）/ `git reset` / `git checkout -- <path>` / `git restore`（L138）。"
  - "公開 repo（D176）：回報區不寫真名、客戶名、家目錄路徑（寫 `<使用者資料夾>`）；其他專案只寫代稱（「發起專案」「CT 專案」）。"
  - "實測、外部資料、推論三者分開標示。"
---

# T1137 — 研究：BAT 讀檔上限能否放寬（PLAN-077）

## 元資料

- **工單編號**：T1137
- **任務名稱**：研究：BAT 讀檔上限 512 KiB 能否放寬、大檔效能、選項 C 可行性
- **狀態**：DONE
- **類型**：research
- **互動模式**：enabled（`on`，可問使用者，每次 ≤ 3 題）
- **intervention_type**：context-dependent
- **Renew 次數**：0
- **建立時間**：2026-12-18 09:34 (UTC+8)

## 研究目標

CT 的決策日誌規定「熱檔索引表保留全部決策」，索引只會一直變大，遲早超過 BAT 讀檔上限 512 KiB（超過就整檔讀不到）。另一個專案的塔台與 CT 塔台請 BAT 評估：上限能不能放寬、放寬到多少，大檔時 BAT 的解析與顯示撐不撐得住，以及不放寬時能不能改讀封存檔裡的索引。結論要能直接交給 CT 決定選項 B／C／D 與新的預算數字。

## 已知資訊

- 背景、選項 A～D、實測數據：`_ct-workorders/PLAN-077-file-read-limit-evaluation.md`。
- 上限所在：`electron/handlers/fs.ts`（約第 317 行，`fs:readFile` 的 `stat.size > 512 * 1024`）。T0708 / BUG-172 讓讀不到時顯示錯誤（`src/components/ControlTowerPanel.tsx` 約第 108～146 行）。
- 同一個 channel 的其他使用者：`src/components/FileTree.tsx`（檔案頁籤，`FILE_TOO_LARGE`）、`src/components/inbox/InboxDataSource.tsx`；決策頁 `src/components/DecisionsView.tsx`、型別 / 解析 `src/types/decision-log.ts`；總覽解析 `src/lib/ct-tower-overview.ts`；工單 / BUG / PLAN 讀取 `ControlTowerPanel.tsx`（`loadWorkOrders` 等）。`electron/handlers/ct-config.ts` 有自己的上限 `MAX_CT_CONFIG_FILE_BYTES`。
- `fs:readFile` 是 proxied channel：遠端視窗由 bat-server 回答，舊版 bat-server 的上限不會因本機升級而改變。
- CT 端的規則：已安裝 CT 的 `references/memory-protocol.md` § BAT 塔台面板讀取契約 › 大小預算（BAT 上限、CT 預算 400 KB、啟動時超預算提示）與 `references/decision-log-system.md` § 收斂（唯讀參考，CT skill 位置見 CLAUDE.md「CT plugin 安裝」節或使用者層 `.claude/skills/control-tower/`）。
- 真實檔案規模（唯讀量大小與列數即可）：決策日誌 32～36 萬 bytes、索引 1,200～1,300 列；`_tower-state.md` 約 32～35 萬 bytes。

## 調查範圍與要回答的問題

1. **上限的來歷與所有使用者**：512 KiB 是哪張單、為什麼定的（git log / 工單）；`fs:readFile` 所有呼叫點（本機與 headless／bat-server）一覽，各自讀什麼檔、讀了做什麼。放寬會影響哪些行為（例：檔案頁籤打開很大的檔、IPC / WSS 傳輸、記憶體）。
2. **放寬方式**：全部一起放寬，還是只對 CT 檔（`_ct-workorders/` 下）放寬，或讓呼叫者帶上限參數？各方案的改動範圍與風險；遠端（proxied）與舊 bat-server 的相容：新 BAT 連舊 bat-server 時會怎樣，CT 預算該怎麼對應 BAT 版本。
3. **大檔效能（PoC 重點）**：用產生器做合成的 `_decision-log.md`（索引 1k／3k／5k／10k 列＋對應詳細紀錄）、`_tower-state.md`（加大到 1／2／4 MiB）與熱區工單數，量測：
   - 讀檔（IPC 往返；本機，有條件時也量遠端）、解析（`decision-log.ts`、`ct-tower-overview.ts`、待辦分頁解析）各自耗時；
   - 決策頁、總覽頁、待辦分頁的首次顯示耗時與 DOM 節點數（jsdom 量相對值，或以 repo 建置＋隔離 userData 的實機量）；
   - `fs.watch` 觸發重讀（`reloadAll`）時每次的成本——塔台每回合都會寫檔，大檔時是否造成卡頓；
   - 每項至少 5 次取中位數，附原始數字。
   據此判斷要不要分頁、虛擬清單或延後載入，以及安全的上限值。
4. **選項 C 可行性**：BAT 依決策日誌 frontmatter `archive:` 清單讀 `_archive/decisions/*.md` 的索引，要改哪些地方、規模、風險；與現行「索引涵蓋熱檔每一筆決策」的顯示差異（例：先顯示熱檔、封存部分點了才載入）。
5. **其他熱檔**：`_tower-state.md`、工單 / BUG / PLAN、`_bug-tracker.md`、`_backlog.md` 是否一起放寬、建議值；各檔目前的實際大小分布（本 repo）。
6. **推薦**：給 CT 的建議（B／C／D 擇一或組合）、建議的 BAT 上限與 CT 預算數字、需要的 BAT 版本、BAT 端要開的實作單（範圍、規模、驗收方式）；列出需要使用者裁決的事項。

## PoC 規格

- 位置：worktree 的 `experiments/read-limit-eval/`，commit 到分支 `ct/T1137`（`.gitignore` 擋合成大檔與產物，不合回主線）。平台：本機 Windows；遠端量測做不到就寫明。
- 產生器的格式依 CT 的決策日誌與狀態檔格式（索引表欄位、`### D###` 詳細紀錄、frontmatter），內容一律假資料。
- 量測腳本與重現步驟一起放在 PoC 目錄；寫明 PoC 的限制（例：jsdom 數字只能比相對值）。

## 研究指引

- 先讀 `CLAUDE.md`（「指揮塔總覽」「右側欄「待辦」分頁」等節）、PLAN-077、T0708 / BUG-172；盤點用 `git ls-files`＋Grep 即可，不必逐檔閱讀。
- 可視需要用子代理平行處理（例：呼叫點盤點與歷史查找），但量測要在同一台機器、同一時段做完。

## 預期產出

- 回報區：〈調查結論〉逐題回答（附 `檔案:行`）、〈PoC 量測〉原始數字表／方法／限制／重現步驟、〈建議方向〉（給 CT 的建議與數字）、〈建議下一步〉（BAT 實作單拆法，另列需要使用者裁決的問題）。
- 回報區要能讓塔台直接整理成給 CT 塔台與發起專案的回覆。

## 驗收條件

- 六題都有判斷與理由；實測、外部資料、推論分開標示。
- PoC 數字可依回報區的步驟重現；`git -C "$CT_WORKTREE" status --porcelain` 為空；主 checkout 只改了本工單檔。
- 沒有碰使用者的 BAT 安裝版與 userData、沒有改其他專案與 CT 的檔、沒有任何權杖值出現在檔案或輸出中。

---

## 回報區

> 以下由 sub-session 填寫，請勿在指揮塔 session 中編輯

### 完成狀態

- **狀態**：DONE（六題都有判斷；PoC 量測完成）
- **完成時間**：2026-12-18 09:45 (UTC+8)
- **session_id**：c6484236-49e7-4aae-9bdc-ec3adbd9fdcf
- **標示**：〔實測〕本機量測／讀程式碼得到的事實；〔外部〕來自發起專案 HANDOVER 或 CT 規則檔；〔推論〕由前兩者推出、沒有直接量。

### 一句話結論

讀檔與解析都不是瓶頸（4 MiB：IPC 15 ms、解析 ≤ 7 ms、localhost WSS 31 ms）；**真正的瓶頸是決策頁把每一列都畫出來**（1 萬列切到決策頁 263 ms、清空搜尋框 429 ms）。
建議 **選項 B（只對 CT 檔放寬到 4 MiB，由呼叫者帶上限參數）＋ BAT 決策頁分批顯示＋ BAT 回報實際上限讓 CT 依此決定預算**；選項 C 不必做。

### 落地檢查

- PASS。C-0：`repo` = `better-agent-terminal`，`basename "$CT_HOME"` = `better-agent-terminal`。C-1：工單在 `$CT_HOME/_ct-workorders/` 下。
  C-3：`affects_files` 只有萬用字元與 `_ct-workorders/` 項目 → 不適用。C-2：工單沒有 `branch` 欄位。
- `CT_HOME` 已設；`CT_WORKTREE_BRANCH` = `ct/T1137`；`BAT_WORKSPACE_ID` = `cc0afc4a-57e9-4f41-b2ed-a2d8bac9e36b`（只記錄）。`CT_MODE` = `on`、`CT_INTERACTIVE` = `1`。

### 調查結論

#### 1. 上限的來歷與所有使用者

- 〔實測〕來歷：`git log -S "512 * 1024"` → 上游作者 commit `f72aab5f`（2026-02-08，「feat: add workspace tabs (Terminal/Files/Git), file browser with preview…」）把 `fs:readdir` / `fs:readFile`
  與 `stat.size > 512 * 1024` 一起放進 `electron/main.ts`，commit 訊息沒寫理由；`76b2c0d9`（T0406，PLAN-036 P2-I）原樣搬到 `electron/handlers/fs.ts:317`。
  `_ct-workorders/`（含封存）沒有任何工單訂這個數字或說明理由，後來的單（T0406 驗收步驟、T0181 報告、T0701、T0708）都當成既定值。
  〔推論〕它是檔案瀏覽器文字預覽的保護值，不是資安或協定上的限制。
- 〔實測〕T0708 / BUG-172（`50fe08d3`）只改 renderer：`readCtFile` / `formatCtReadError`（`src/components/ControlTowerPanel.tsx:105-148`），讀不到時顯示「無法讀取…（N KB，上限 512 KB）」、工單列成 UNKNOWN；
  BUG-172 第 46 行明寫「不改 512 KiB 上限本身（共用 handler）；若要放寬只針對 CT 檔另議」。
- 〔實測〕同一個 handler 的所有呼叫點（renderer，`window.electronAPI.fs.readFile`）：

| 呼叫點 | 讀什麼 | 讀不到（太大）時 |
|---|---|---|
| `ControlTowerPanel.tsx:130`（`readCtFile`，給 `:291` epics、`:324` sprint、`:362` `_bug-tracker.md`、`:380` `_backlog.md`、`:416` `_decision-log.md`、`:441/:471/:501` 封存單據、`:621` 熱區工單） | CT 檔 | 「無法讀取」＋ KB 數；工單列 UNKNOWN |
| `ControlTowerPanel.tsx:528-529` | `_tower-state.md`、`_tower-config.yaml`（總覽） | 顯示「File too large」，**不帶大小** |
| `ControlTowerPanel.tsx:390` | PLAN 檔（補優先級） | 靜默 |
| `inbox/InboxDataSource.tsx:28`（`readOptional`，`:69` 狀態檔、`:92-97` 每張工單） | 待辦分頁的 CT 檔 | 記進 `readErrors`，不帶大小 |
| `BugTrackerView.tsx:70`、`BacklogView.tsx:63` | 展開時的 BUG / PLAN 檔 | 通用錯誤訊息 |
| `FileTree.tsx:161`、`:396` | 檔案頁籤預覽；還原上次選的檔 | `File too large (NKB)`；還原時刪掉記錄 |
| `PathLinker.tsx:217` | agent 輸出中點的路徑 | `File too large (NKB)` |
| `GitPanel.tsx:180`、`:204` | 新檔的整檔 diff、File 檢視 | 顯示原始錯誤字串 |
| `MarkdownPreviewPanel.tsx:25` | 使用者開的 Markdown | 顯示原始錯誤字串 |
| `ClaudeAgentPanel.tsx:2154`、`:2669`；`CodexAgentPanel.tsx:256`、`:2273`、`:2740`、`:3758` | plan 檔 | 靜默 |

- 〔實測〕主行程與遠端：preload `electron/preload.ts:648`；`fs:readFile` 在 `PROXIED_CHANNELS`（`electron/remote/protocol.ts:69`）；本機 `main.ts:3558` 與 headless `remote/headless-entry.ts:1050` 都呼叫同一個 `registerFsHandlers`，
  所以**遠端視窗的上限由 bat-server 自己那份程式決定**。傳輸層：`WS_MAX_PAYLOAD_BYTES` = 32 MiB（`electron/remote/ws-limits.ts:13`，server 收）、client 收用 `ws` 預設 100 MiB（`remote-client.ts:405`）——離 512 KiB 很遠。
- 〔實測〕其他上限：`MAX_CT_CONFIG_FILE_BYTES = 512 * 1024`（`electron/handlers/ct-config.ts:66`，註解「Same cap as fs:readFile」，`ct:read-config-sources` 的 global / 預設層與設定編輯用；獨立常數）。
  `image:read-as-data-url` 10 MiB（`path-guard.ts:135`），不相關。renderer 沒有任何「查詢 server 上限」的機制；錯誤只帶 `size`，`zh-TW.json:1021` 等三個語系檔寫死「上限 512 KB」。
- 放寬會影響的行為：
  - 〔實測〕檔案頁籤 / PathLinker 預覽對整檔跑 highlight.js（`PathLinker.tsx:147-156`，副檔名不認得時 `highlightAuto` 跑所有已註冊語言）：Markdown 3.5 MB 約 104 ms、4 MiB 約 82 ms（只算 highlight，Node，不含逐行 DOM）。
    〔推論〕再加上逐行產生 DOM、`highlightAuto` 的倍數，全面放寬到 4 MiB 會讓「點一個大檔」卡上數百毫秒以上，Markdown 預覽同理——這是**不全面放寬**的主要理由。
  - 〔實測〕IPC / WSS / 解析成本見〈PoC 量測〉，4 MiB 都在 31 ms 內。

#### 2. 放寬方式與相容

| 方案 | 改動 | 風險 | 判斷 |
|---|---|---|---|
| 全部一起放寬 | `fs.ts:317` 一行 | 檔案頁籤、PathLinker、Git、Markdown 預覽、plan 檔都能讀進數 MiB，主執行緒 highlight / Markdown 卡頓（上題） | 不建議 |
| 只對 `_ct-workorders/` 下放寬（handler 依路徑判斷） | handler 加路徑判斷 | 規則藏在 handler 裡；檔案頁籤打開同一個決策日誌也會拿到大檔（又回到預覽卡頓）；`_ct-workorders` 名稱寫死在主行程 | 次選 |
| **呼叫者帶上限參數**（`fs:readFile(path, { maxBytes })`，主機端夾在 512 KiB～8 MiB；不帶 = 512 KiB） | handler＋preload 型別＋`readCtFile` / `readOptional` 帶參數；錯誤多回 `limit` | 低：預設不變，只有 CT 讀取改；舊 bat-server 忽略第二個參數 → 照舊 512 KiB、回同一個錯誤 | **建議** |

- 〔實測〕相容的事實：proxied channel 照原樣轉送參數（`path-aware-channels.ts:37` 對 `fs:readFile` 只看第一個字串參數）。〔推論，未實測〕新 BAT 連舊 bat-server：CT 檔超過 512 KiB 時照舊顯示「無法讀取」（舊 server 回 `File too large` ＋ `size`），不會壞；
  新 bat-server 給舊 BAT：舊 BAT 不帶參數 → 512 KiB，同上。建議錯誤多帶 `limit`，renderer 依它顯示上限（現在寫死「512 KB」，換成新上限後文字會錯）。
- CT 預算該怎麼對應 BAT 版本：CT 現在不知道使用者的 BAT 版本，所以預算固定 400 KB（〔外部〕`memory-protocol.md` § 大小預算「400 KB 預算保留」、CT D421）。
  〔推論〕建議 BAT 直接**回報實際上限**給塔台：`bat_whoami`（BAT MCP）多一個欄位，例 `ctReadLimitBytes`，值由回答這個分頁的主機給——塔台分頁的 helper / MCP 與該工作區的 `fs:readFile` 是同一個主機程序
  （本機 = 主行程；遠端 = bat-server），所以「新桌面版＋舊 bat-server」也會回報舊值（沒有欄位 = 512 KiB）。CT 規則：有這個欄位才用新預算，沒有就維持 400 KB。
  殘餘風險：同一個 repo 在別台裝了舊 BAT 的電腦上看，仍會「無法讀取」（不是靜默變空，≥ 0.7.1-pre.9）。

#### 3. 大檔效能（PoC 重點，數字見〈PoC 量測〉）

- 〔實測〕讀檔與解析：4 MiB 狀態檔 IPC 往返 14.5～15.1 ms、`parseTowerState` ≤ 6.5 ms；1 萬列決策日誌（1.7 MB）IPC 6.3 ms、`parseDecisionLog` 約 3～4 ms。**放寬到 4 MiB 在讀與解析上沒有問題。**
- 〔實測〕決策頁（`DecisionsView.tsx` 每列都畫，約 6 個 DOM 節點／列，沒有分頁或虛擬清單）：
  - 切到決策頁（`display:none` → 顯示，style＋layout）：1k 列 27 ms、3k 84 ms、5k 131 ms、10k 263 ms；
  - 搜尋框清空（全部列重建）：1k 38 ms、3k 116 ms、5k 197 ms、10k 429 ms（每按一次鍵都可能觸發）；
  - 隱藏時掛載（`ControlTowerPanel.tsx:1191`：決策頁不論顯示與否一直掛著）：10k 32 ms；`reloadAll` 後資料沒變的重繪：10k 9 ms；展開最舊一筆詳情：10k 13 ms。
  - 〔推論〕以 50 ms（long task）／100 ms（使用者感覺得到）為界：**不改畫面時約 2,000～3,000 列是上限**；超過就要分批顯示或虛擬清單。發起專案目前 1,274 列、每天約 35～58 列（〔外部〕索引每天 +6～10 KB ÷ 每列約 173 B），約 1～2 個月到 3,000 列。
- 〔實測〕`fs.watch` 觸發的整輪重讀（`ControlTowerPanel.tsx:691-700` `reloadAll`；`fs.watch` 遞迴監看，最後一個事件後 500 ms 送一次 `fs:changed`，`electron/handlers/fs.ts:119-125`）：
  成本主要由**熱區工單張數**決定——533 張（≈ 本 repo）148 ms、1,000 張 295 ms；決策日誌從 1,300 列加到 1 萬列、狀態檔從 35 KB 加到 1 MiB 只多約 15 ms。主執行緒的同步解析合計 8～18 ms、單段最長 ≤ 3 ms，
  其餘是依序 await 的 IPC，**不會造成卡頓**，只是更新慢一點。待辦分頁同時開著（`InboxDataSource.tsx:92-97` 也逐張讀工單）時 173～365 ms。
- 〔實測〕其他頁有顯示上限，不受檔案大小影響：總覽 todo 只顯示 5 筆（`ct-tower-overview.ts:44`）、待辦清單 50 筆（`tower-inbox.ts:132`）。
- 判斷：**分頁／虛擬清單只有決策頁需要**；延後載入沒必要（讀＋解析很便宜）。安全上限：CT 檔 4 MiB（前提是決策頁改成分批顯示）。

#### 4. 選項 C（讀封存檔索引）可行性

- 〔實測〕現況：本 repo 的封存檔（`_archive/decisions/_decision-log-D001-D185.md` 等 4 檔，19～26 萬 bytes）只有詳細紀錄、沒有索引；熱檔用 `## 封存` 條列連結（〔外部〕CT `decision-log-system.md` § 收斂 第 4、5 點），
  目前沒有 frontmatter `archive:` 欄位（那是 HANDOVER 的提案）。另外，**已封存的決策在 BAT 展開時沒有詳情**：`DecisionsView.tsx:19-45` 只在熱檔內容裡找 `### D###`，CT 也寫明這是預期的。
- 要改的地方〔推論〕：
  - BAT：`decision-log.ts` 讀 `archive:` 清單並解析每個封存檔的索引表；`ControlTowerPanel.tsx` `loadDecisions` 依清單讀封存檔（每檔仍在 512 KiB 內）；`DecisionsView.tsx` 多「封存的決策（N 檔）」區塊、點了才載入、
    搜尋時要先載入全部封存檔、詳情依所在檔查找。規模約中（M，含測試數百行）。
  - CT：§ 收斂第 4 點改成「索引列一起搬」、`*sync` 驗證第 8 點改成「熱檔索引 ∪ 各封存檔索引」、frontmatter 加 `archive:`、`memory-protocol.md` 的 BAT 讀取契約表。
- 風險〔推論〕：**舊 BAT 看到 C 的檔不會報錯，而是決策清單少掉已封存的部分**（例 1,209 筆變約 100 筆），使用者不會察覺——比 B 在舊 BAT 上「明確顯示無法讀取」差。
  搜尋全部決策時要讀的總位元組和 B 一樣，效能上沒有好處；只有「每個檔都在 512 KiB 內、舊 bat-server 也讀得到」這一點比 B 好。
- 顯示差異：熱檔部分立即顯示、封存部分點了才載入；搜尋要先載入封存（或只搜熱檔並提示）。
- 判斷：**不建議做 C**。它的唯一好處（相容舊 bat-server）可由 B 的「回報上限＋沒有欄位就維持 400 KB」涵蓋。
  另外建議一個與選項無關的小改善：BAT 展開沒有詳情的決策時，依 `## 封存` 的連結讀對應封存檔找詳情（只讀、點了才讀），補上「封存決策沒有詳情」這個現況缺口。

#### 5. 其他熱檔

- 〔實測〕本 repo 現況：`_decision-log.md` 255,188 B（894 列索引）、`_tower-state.md` 34,804 B、`_bug-tracker.md` 70,919 B、`_backlog.md` 18,682 B；熱區工單 533 張，中位數 16,402 B、p90 26,770 B、最大 90,596 B、合計 9.44 MB；
  BUG / PLAN 187 張，中位數 4,011 B、最大 30,121 B；封存工單最大 55,141 B。`_learnings.md`（225,837 B）BAT 不讀。
- 判斷：只有決策日誌接近上限。**建議所有經 `readCtFile` / 待辦分頁 `readOptional` 讀的 CT 檔用同一個上限（4 MiB）**，不要各檔各一個值——
  CT 的預算規則本來就是「同一個讀檔函式、上限相同」（〔外部〕`memory-protocol.md` § 大小預算 適用檔案）。`_tower-state.md` 4 MiB（frontmatter 佔一半）解析只要 6.5 ms，總覽與待辦畫面有顯示上限。
  〔推論〕臭蟲／待辦池頁和決策頁一樣每列都畫，但 CT 的 `*archive` 會讓它們維持很小，不必先改。`MAX_CT_CONFIG_FILE_BYTES` 維持 512 KiB（設定檔很小）。

#### 6. 推薦

見〈建議方向〉與〈建議下一步〉。

### PoC 量測

- 位置：分支 `ct/T1137` 的 `experiments/read-limit-eval/`（README 有方法、限制、重現步驟）；原始數字 `results/*.json`。平台：本機 Windows 11、Electron 45.2.1（Chromium 156）、Node v26.15.0；同一台機器、同一時段（2026-12-18 09:3x～09:4x）。
- 方法：每項 1 次暖身不計、7 次取中位數（highlight 5 次）。合成檔依真實檔校準（索引列約 175 B、詳細紀錄約 1.05 KB、工單 10～22 KB）。Electron 量測是自己的小 app（不是 BAT、userData 在 PoC `out/`），
  `fs:readdir` / `fs:readFile` 是 `fs.ts` 的複本、只拿掉 512 KiB 檢查；畫面用 esbuild 打包 BAT 真正的 `DecisionsView` 與 `control-tower.css`。
- 限制：遠端只量 localhost WSS（不含網路延遲與頻寬）；切頁只量 style＋layout（不含 paint）；`performance.memory` 是量化值，記憶體不列入；macOS / Linux 未量。

**A. 單次 IPC `fs:readFile` 往返（Electron，ms）**

| 檔 | bytes | 中位數 | 原始 |
|---|---|---|---|
| 決策日誌 1k×100 | 269,449 | 1.6 | 1.2 2.4 1.4 1.9 1.7 1.6 1.6 |
| 決策日誌 3k×100 | 604,478 | 2.8 | 2.4 3.2 2.6 3 2.8 3.1 2.7 |
| 決策日誌 5k×100 | 939,433 | 3.8 | 3.5 4.1 3.8 3.8 3.6 4.7 4.3 |
| 決策日誌 10k×100 | 1,776,913 | 6.3 | 6.2 6.4 6.3 6.2 6.3 6.7 5.9 |
| 決策日誌 3k×3k（詳細全留） | 3,582,490 | 13.0 | 13.5 13 13 12.3 12.5 13.7 12.3 |
| 狀態檔 0.5 MiB | 524,341 | 2.5 | 2.1 2.5 2.3 2.4 2.8 2.6 2.5 |
| 狀態檔 1 MiB | 1,048,653 | 4.1 | 3.7 4.1 4 4.7 4.9 4.3 3.8 |
| 狀態檔 2 MiB | 2,097,178 | 7.7 | 7.6 7.9 7.8 7 7.9 7.6 7.7 |
| 狀態檔 4 MiB | 4,194,405 | 15.1 | 15.1 15.1 14.2 15.3 13.8 15.1 14.4 |

（狀態檔列 frontmatter 佔 50%；佔 5% 的數字幾乎相同，見 `results/electron.json`。）

**B. 解析（Node，ms，中位數）**

| 檔 | bytes | 解析 |
|---|---|---|
| 決策日誌 1k／3k／5k／10k 列 | 0.27／0.60／0.94／1.78 MB | `parseDecisionLog` 0.29／0.82／1.51／4.19 |
| 決策日誌 1k×1k／3k×3k | 1.19／3.58 MB | 0.54／1.69 |
| 狀態檔 0.5／1／2／4 MiB（fm 50%） | — | `parseTowerState` 0.73／1.95／2.67／6.51；`parseTowerStateInbox` 0.96／1.29／2.85／6.55 |
| 狀態檔 4 MiB（fm 5%） | — | 0.52／0.52 |
| 工單 ×100／×533／×1000 | 1.7／9.2／17.3 MB | `parseWorkOrder` 合計 1.12／5.95／11.55 |

**C. 決策頁 `DecisionsView`（Electron 真實 Chromium，ms）**

| 列數 | DOM 節點 | 隱藏掛載 | 切到決策頁 | 顯示中掛載 | 資料未變重繪 | 展開最舊詳情 | 清空搜尋框 |
|---|---|---|---|---|---|---|---|
| 1,000 | 6,009 | 3.5 | 26.7 | 32.3 | 1.1 | 2.1 | 38.2 |
| 3,000 | 18,009 | 10.2 | 83.5 | 95.9 | 3.1 | 4.9 | 115.6 |
| 5,000 | 30,009 | 16.4 | 131.0 | 154.3 | 5.6 | 7.7 | 197.0 |
| 10,000 | 60,009 | 31.8 | 263.0 | 307.8 | 9.3 | 12.6 | 428.9 |
| 1,000（詳細全留，1.19 MB） | 6,009 | 3.0 | 25.1 | 29.3 | 0.9 | 2.0 | 33.9 |
| 3,000（詳細全留，3.58 MB） | 18,009 | 9.6 | 75.9 | 86.0 | 3.2 | 5.2 | 111.5 |

原始（切到決策頁）：1k `26.3 26.7 27.2 28.5 27.1 26.7 26.6`；3k `79.9 83.4 84.4 79.9 83.5 83.8 84.2`；5k `132.2 131 129.7 132.3 121.7 135.6 128.5`；10k `261.2 258.1 283.2 263 270.3 259.9 283.9`。
原始（清空搜尋框）：1k `40.1 39.3 37.7 37 35.9 38.2 39`；3k `116.3 115.6 116.4 115.5 112.8 113.7 117.2`；5k `196.6 207.9 209 278.3 197 192.9 196.7`；10k `441.1 444.3 417.8 427 515.6 423.1 428.9`。
其餘欄的原始數字在 `results/electron.json`（`raw*`）。同一時段跑了三輪（切頁、搜尋、隱藏掛載是第二、三輪才加的），同一欄各輪中位數差異在 ±20% 內，回報的是第三輪。結論看的是「詳細全留」與「只留 100 筆」幾乎相同：**成本跟列數走，不跟檔案大小走**。

**D. 整輪重讀（`reloadAll` 式：readdir＋逐張工單＋決策日誌＋狀態檔，Electron，ms）**

| 工作區 | 單一面板 | 面板＋待辦分頁同時 | 同步解析合計 | 單段最長 |
|---|---|---|---|---|
| 100 張工單、1,300 列、狀態 35 KB | 34.9 | 36.2 | 2.9 | 0.4 |
| 533 張、1,300 列、35 KB | 147.5 | 173.4 | 7.7 | 0.4 |
| 533 張、5,000 列、35 KB | 151.9 | 173.1 | 7.4 | 1.3 |
| 533 張、10,000 列、1 MiB | 162.4 | 188.3 | 11.0 | 2.7 |
| 1,000 張、10,000 列、1 MiB | 294.6 | 365.0 | 17.9 | 2.8 |

原始（單一面板）：`34.9 34.9 37.5 34.8 33.3 38.1 34.8`／`147.5 143.4 152.3 155.7 145.9 147.7 139.4`／`152.5 143.8 179.1 156.2 151.9 142.9 141.6`／`163.2 162.4 159.1 157.7 159 171.4 163.5`／`356 315.7 295.2 283.5 294.6 287.3 278.9`。

**E. 遠端近似（localhost `wss://`，自簽憑證，frame 同 `RemoteServer.sendFrame`，ms）**

| 檔 | bytes | 中位數 | 原始 |
|---|---|---|---|
| 決策日誌 1k×100 | 269,449 | 3.1 | 3.28 3.78 3.08 3.06 2.51 2.4 2.49 |
| 決策日誌 10k×100 | 1,776,913 | 13.6 | 15.72 13.99 13.51 13.58 20.38 13.56 12.75 |
| 決策日誌 3k×3k | 3,582,490 | 29.5 | 29.54 28.64 34.4 28.68 28.29 30.02 33.82 |
| 狀態檔 1 MiB | 1,048,653 | 8.1 | 7.96 8.68 7.88 8.81 7.95 8.19 8.06 |
| 狀態檔 4 MiB | 4,194,405 | 31.7 | 31.8 29.76 30.83 34.01 56.3 30.59 31.7 |

〔推論〕真實網路要再加「位元組 ÷ 頻寬」：4 MiB 在 100 Mbps 約 0.34 s、10 Mbps 約 3.4 s。但遠端每次 `reloadAll` 本來就會把全部熱區工單（本 repo 9.4 MB）重新傳一次，決策日誌變大只是增加一部分；
真正值得做的是「`fs:stat` 比對 mtime / size，沒變就不重讀」（見〈建議下一步〉候選）。

**F. 全面放寬時的預覽成本（highlight.js Markdown，Node，ms）**：0.27 MB 7.1、0.60 MB 12.4、1.19 MB 29.1、3.58 MB 103.6、4.19 MB（狀態檔）82.0（不含逐行 DOM）。

**重現步驟**（worktree 根目錄）：`npm ci` → `node experiments/read-limit-eval/gen.mjs` → `npx tsx experiments/read-limit-eval/bench-parse.ts` →
`node experiments/read-limit-eval/harness/build.mjs` → 清掉 `ELECTRON_RUN_AS_NODE` 後 `node_modules/electron/dist/electron.exe experiments/read-limit-eval/harness/main.cjs`（Git Bash 路徑先 `cygpath -m`）→
`node experiments/read-limit-eval/bench-wss.mjs` → `node experiments/read-limit-eval/bench-highlight.mjs`。輸出在 `experiments/read-limit-eval/out/`。

### 建議方向（給 CT）

1. **選 B，不選 C**；A（截短已封存索引列）先不做，留作很久以後的延後手段（D = B＋A 之後再議）。
2. 數字：
   - **BAT 對 CT 檔的上限 4 MiB（4,194,304 bytes）**；其他讀檔（檔案頁籤、PathLinker、Git、Markdown 預覽、plan 檔）維持 512 KiB。
   - **CT 預算 3 MiB（3,145,728 bytes）**，比例沿用現在的 400 KB / 512 KiB（約 78%）；〔推論〕以發起專案的成長速度（每天 +6～10 KB）估，索引要一到兩年以上才到 3 MiB。
   - **只在 BAT 回報上限時採用**：`bat_whoami` 有 `ctReadLimitBytes`（建議欄位名，待實作單確定）就用「上限 × 0.75」當預算；沒有這個欄位（舊 BAT、舊 bat-server、不在 BAT 裡）照舊 400 KB。
     超過 512 KiB 的檔在舊 BAT 會「無法讀取」（不是靜默變空），這點寫進 CT 的 BAT 讀取契約表。
3. 需要的 BAT 版本：實作單發佈的那一版（本單無法預定版號，預計 `0.8.4-pre.N` 線）；遠端工作區要 bat-server 也升到同一版（精靈升級）。
4. CT 那邊要改的規則：`memory-protocol.md` § 大小預算（上限與預算依 `ctReadLimitBytes`、超過時表格）、`decision-log-system.md` § 收斂（只有在預算超過時才收斂；索引表不動的規則不變）。

### 建議下一步（BAT 實作單拆法）

| 單 | 範圍 | 規模 | 驗收 |
|---|---|---|---|
| **W1 讀檔上限參數** | `fs:readFile(path, { maxBytes? })`：主機端夾在 512 KiB～8 MiB、不帶 = 512 KiB；錯誤多回 `limit`；`readCtFile` / `InboxDataSource.readOptional` 帶 4 MiB；三個語系的「上限 512 KB」改用 `limit`；總覽的狀態檔錯誤補上大小 | S～M | 單元測試（handler 夾值、舊呼叫逐字不變、proxied 參數轉送）；`npm run typecheck` / `typecheck:electron` = 0；超過 512 KiB 的合成 CT 檔在本機與遠端（headless）都讀得到，檔案頁籤開同一檔仍顯示 too large |
| **W2 回報上限給塔台** | `terminal:whoami`（`bat_whoami`）多 `ctReadLimitBytes`（只給已宣告塔台或全部分頁待定）；CT 契約文件同步 | S | helper / MCP 測試；舊欄位逐字不變 |
| **W3 決策頁分批顯示** | `DecisionsView` 先畫最新 N 列（例 300）＋「顯示更多」；搜尋時只畫符合的前 N 列並顯示總數；不改解析 | S～M | PoC 的 `harness/` 重跑：1 萬列切頁與清空搜尋 < 50 ms；既有測試全過 |
| 候選（不急）W4 封存詳情 | 展開沒有詳情的決策時，依 `## 封存` 連結讀封存檔找詳情（點了才讀） | S | 本 repo 實際封存檔可展開 D001～D860 |
| 候選（不急）W5 重讀省流量 | `reloadAll` / 待辦分頁以 `fs:stat` 的 mtime / size 跳過沒變的檔 | M | 遠端工作區一輪重讀的位元組數與耗時對照 |

W1＋W3 是 B 的必要條件（W3 不做，B 放寬後 3,000 列以上決策頁就會卡）；W2 讓 CT 能安全放寬預算。三張可一起排在同一批預覽版。

**需要使用者裁決的事項**

1. 選項：同意建議的 B（W1＋W2＋W3），不做 C？
2. 數字：BAT CT 檔上限 4 MiB、CT 預算 3 MiB（僅在 BAT 回報上限時）——還是要更保守（例 2 MiB／1.5 MiB）？
3. `ctReadLimitBytes` 只給已宣告的塔台，還是所有分頁都給？
4. W4、W5 是否開單（不影響 B 的結論）。

### 子代理與 Workflow 使用

| 種類 | 數量 | 用途 | 唯讀（怎麼保證） | tokens | 備註 |
|---|---|---|---|---|---|
| 子代理（Agent 工具） | 1 | 盤點 `fs:readFile` 呼叫點、512 KiB 來歷、遠端路徑與其他上限 | 是（Explore＋prompt 禁止寫入與寫入型 git 指令） | 83,817（工具回報） | 主 agent 抽查 `fs.ts:313-318`、`ControlTowerPanel.tsx:105-148 / 411-419 / 691-700 / 1191`、`InboxDataSource.tsx`、`PathLinker.tsx:147-156` 屬實 |

### 互動紀錄

- [09:36] 開工：CT_MODE=on、CT_INTERACTIVE=1；研究過程沒有向使用者提問，需要裁決的事列在〈建議下一步〉。

### 遭遇問題

- 無阻擋。Electron 42+ 的 binary 第一次 `require('electron')` 時下載到 worktree 的 `node_modules/`（不是使用者的 BAT 安裝）。`performance.memory` 是量化值，記憶體數字不列入結論。

### 驗收條件對照

- 六題都有判斷與理由，〔實測〕〔外部〕〔推論〕分開標示：✅
- PoC 可依上方步驟重現；`git -C "$CT_WORKTREE" status --porcelain` 為空：✅；主 checkout 只改本工單檔：✅（主 checkout `git status` 開工時乾淨）
- 沒有碰使用者的 BAT 安裝版與 userData（Electron 量測用自己的 app 與 PoC 目錄下的 userData）、沒有改其他專案與 CT 的檔（只讀大小與 CT 規則）、沒有權杖值出現在檔案或輸出中：✅

### Commit

- worktree（分支 `ct/T1137`）：`0acf6d17` experiment: T1137 read limit PoC（只含 `experiments/read-limit-eval/`）
- `branch`：`ct/T1137`
- `base_sha`：`e55268c92a5f0f424892850e79cfc43cd1ee84c7`
- `validated_sha`：`0acf6d17cfd80f81d0d14a9aaed191e42e779426`（量測跑的腳本與 commit 內容相同；README 與 `results/` 快照在量測後加入同一個 commit，不影響量測）
- `head_sha`：`0acf6d17cfd80f81d0d14a9aaed191e42e779426`
- 主 checkout：本工單檔（開工 commit＋收單 commit）。分支不合併（工單規定）。

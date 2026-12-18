---
schema_version: 1
schema_kind: workorder
id: T1137
title: "研究：BAT 讀檔上限 512 KiB 能否放寬、放寬到多少；CT 大檔的解析與顯示效能；選項 C（讀封存檔索引）可行性"
type: research
status: IN_PROGRESS
repo: better-agent-terminal
project: maintenance
priority: P2
sizing: M
created_at: "2026-12-18T09:34:55+0800"
started_at: "2026-12-18T09:36:53+0800"
updated_at: "2026-12-18T09:36:53+0800"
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
- **狀態**：IN_PROGRESS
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

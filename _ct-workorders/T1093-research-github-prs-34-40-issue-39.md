---
schema_version: 1
schema_kind: workorder
id: T1093
title: "研究：評估 GitHub open PR #34～#38、#40 與 issue #39（BUG-269 處置建議、輸入法組字時無回應），提出採用方式與留言草稿（唯讀）"
type: research
status: DONE
waiting_user: "U-180"
repo: better-agent-terminal
project: maintenance
priority: P2
sizing: M
created_at: "2026-12-10T19:53:54+08:00"
started_at: "2026-12-10T19:56:39+08:00"
updated_at: "2026-12-10T20:08:16+08:00"
completed_at: "2026-12-10T20:08:16+08:00"
session_ids:
  - "ec06aadb-2b59-4651-97cc-bd5974caf7de"
depends_on: []
related:
  - "U-176：A（D809）；外部 PR 慣例：D119（PR #19 不 merge、取骨架自行實作、`Co-authored-by` 保留出處）、D750 / D752（PR #25～#30 以 PR 為參考自行實作，留言草稿先給使用者看，再留言致謝後關閉）；上次的評估範本 T1051（PR #25）"
  - "BUG-269（OPEN，macOS `--disable-skia-graphite` 讓 GPU 合成退回軟體繪圖；`decideSkiaGraphite`，`electron/gpu-status-log.ts`；T0669 / BUG-164）——issue #39 是回報者的日誌分析"
  - "CLAUDE.md 各對應節（PR 涉及：檔案預覽、待辦分頁已送出 T0942、縮圖預覽 T0667 / T0714、headless 登入 shell PATH T0755、macOS 選單與快捷鍵、snippet 面板 docking）；進行中工單 T1088（notify-hold / 待辦相關檔）——#34 若與 T1088 改到同一檔要註明"
affects_files:
  - _ct-workorders/T1093-research-github-prs-34-40-issue-39.md
renew_count: 0
互動模式: disabled
worker_question_timeout: 30
interaction:
  mode_hint: yolo
  interactive: false
  intervention_type: context-dependent
memory_overrides:
  - "🔴 唯讀：只能寫本工單檔（`git commit --only _ct-workorders/T1093-research-github-prs-34-40-issue-39.md`）。不改產品程式、不改 BUG / PLAN 與 `_ct-workorders/_*` 檔。不切分支、不 push、不 checkout PR 分支到主 checkout（要跑 PR 的測試時只在暫存 worktree，結束後移除）。"
  - "🔴 GitHub 只讀：每個 `gh` 都帶 `-R gowerlin/better-agent-terminal`；只用 `gh pr view` / `gh pr diff` / `gh pr checks` / `gh issue view` / `gh api` GET。🔴 不得留言、review、approve、merge、close、加 label、rerun workflow——對外動作一律由塔台交使用者決定（留言草稿寫在回報區）。"
  - "🔴 隱私（公開 repo，D176）：回報區提到貢獻者時用 GitHub 帳號以外的代稱（「#39 提出者」「#34 / #40 提出者」），不寫真名；不貼家目錄、權杖。issue 內的日誌若含路徑或識別資訊，只摘類別。"
  - "🔴 yolo：不得問使用者；判讀問題依 ct-exec § Questions For Tower 問塔台。不開會耗 token 的 claude / codex / agy turn。"
---

# T1093 — 研究：GitHub PR #34～#38、#40 與 issue #39

## 研究目標

GitHub 上有 6 個 open PR 與 1 個 open issue，依 D119 / D752 慣例評估：PR 不直接 merge，判斷內容是否正確、是否符合本專案不變式，決定「參考自行實作 / 不採用 / 已有等效實作」，並備妥致謝留言草稿。

| # | 內容（標題摘要） |
|---|---|
| #34 | 待辦分頁：已送出項目自動收合成精簡卡片＋卡片視覺（+375 / −47，12 檔） |
| #35 | snippet 面板停靠左右時填滿側欄寬度（+7 / −1） |
| #36 | macOS：App 快捷鍵改用 Command，選單加 Hide 項目（+67 / −3，6 檔） |
| #37 | 登入 shell PATH 探測加框線，避免 shell 橫幅污染 PATH（+38 / −7） |
| #38 | 縮圖預覽文字沒變時不送通知（+17 / −2） |
| #40 | 檔案預覽：背景檔案變更刷新時保留捲動位置（+183 / −9） |
| issue #39 | 日誌分析：macOS 預設停用 Skia Graphite 讓 GPU 合成退回軟體繪圖（BUG-269）；另有數次 11～14 秒無回應，時間上與輸入法組字相近 |

## 要回答（每個 PR 一節）

1. 解決什麼問題、問題是否真的存在（對照目前 `main` 的程式）。
2. 實作是否正確：邊界情況、與 CLAUDE.md 不變式的衝突（例：#37 對照「headless server 的登入 shell PATH」節的隨機標記與只取最後一組規則；#38 對照縮圖預覽 T0667 的上限與 flush；#36 對照 macOS 選單與既有快捷鍵；#34 對照待辦分頁 T0942 的已送出紀錄、🔴 只用文字節點；#40 對照檔案預覽）。CI 結果（`gh pr checks`）。
3. 建議：參考自行實作（範圍、要改的檔、要補的測試、與進行中 T1088 是否撞檔）／不採用（理由）／已有等效實作。
4. 致謝留言草稿（繁體中文，與 D752 同一語氣：感謝、說明我們的處理方式與差異、為何不直接 merge）。

issue #39：

5. 摘要回報者的實測（GPU 狀態、CPU、改用 `BAT_SKIA_GRAPHITE=1` 後的結果、BUG-164 當機是否再出現），提出 BUG-269 的處置建議：改預設（Electron 45 起 macOS 不加 `--disable-skia-graphite`）／設定頁開關／兩者；附理由與風險、要改的檔與測試（source guard `electron/__tests__/skia-graphite-switch.test.ts`）。
6. 「11～14 秒無回應、與輸入法組字相近」：從 issue 提供的資訊判斷可能原因與下一步（要再收什麼資料、或開 BUG）；BAT 端程式可讀，但無 macOS 實機時寫明限制。
7. issue 回覆草稿。

## 研究指引

- 回報區：每個 PR 一節（問題、正確性、建議、草稿）＋〈issue #39〉＋〈建議的工單拆分〉（依優先序，標出可併的）。

---

## 回報區

### 完成狀態

- **狀態**：DONE（研究工單；7 個題目都有結論、建議與草稿）
- **session_id**：ec06aadb-2b59-4651-97cc-bd5974caf7de
- **完成時間**：見 frontmatter `completed_at`

### 落點檢查

- 結果：PASS
- C-0：frontmatter `repo` = `better-agent-terminal`，`basename(REPO_ROOT)` = `better-agent-terminal` → PASS（`REPO_ROOT` = 主 checkout，`CT_HOME` 未設定，非 worktree 派工）
- C-1：工單在 `REPO_ROOT/_ct-workorders/` 之下 → PASS
- C-3：`affects_files` 只有本工單檔（`_ct-workorders/` 之下不計）→ 不適用
- C-2：工單沒有 `branch` 欄位 → 不適用
- `BAT_WORKSPACE_ID`：`cc0afc4a-57e9-4f41-b2ed-a2d8bac9e36b`（只記錄）

### 做了什麼（證據來源）

- GitHub 只讀（全部帶 `-R gowerlin/better-agent-terminal`）：6 個 PR 的 `gh pr view --json` / `gh pr diff` / `gh pr checks`、issue #39 的 `gh issue view --json`（含留言，目前 0 則）。沒有留言、review、label、close、rerun。
- CI：6 個 PR 的 `gh pr checks` 都是「no checks reported」（外部 fork 的 PR，沒有跑任何 workflow）。
- 測試：在 scratchpad 的暫存 worktree（`git fetch origin pull/<n>/head` → `git worktree add --detach`，`node_modules` 以 junction 指向主 checkout）逐一跑各 PR 自帶與相關的既有測試，跑完先拆 junction 再 `git worktree remove` + `prune`；主 checkout 沒有切分支、沒有 checkout PR。結果見各節，**全部通過**。注意：測試是在各 PR 自己的 base 上跑（#34～#38 的 base 是 `1c3f2c7d`，#40 是 `eb781bf3`），不是目前的 `main`。
- 與目前 `main`（`868b667b`）的衝突：`git merge-tree --write-tree` 六個 PR 都可乾淨合併（只寫物件庫）。
- 對照的 `main` 程式與文件：`src/components/inbox/InboxLists.tsx`、`docs/agent-guide/tower-inbox.md`「已送出（T0942）」「專案前綴（T1073）」、`src/styles/env-snippets.css`、`src/components/SnippetPanel.tsx`、`src/App.tsx`（三個快捷鍵 handler、側欄 wrapper）、`src/components/TerminalPanel.tsx`（xterm 自訂按鍵、`fixImePosition`）、`node_modules/@xterm/xterm/src/browser/Terminal.ts`（keydown / `cancel`）、`electron/main.ts`（`buildMenu`、Skia Graphite switch）、`electron/early-path-fix.ts`、`electron/remote/headless-login-path.ts`、`electron/__tests__/app-paths-bootstrap-order.test.ts`、`src/components/TerminalThumbnail.tsx`、`src/components/FileTree.tsx`、`src/components/FileTreeMarkdown.tsx`、`src/components/MarkdownPreviewPanel.tsx`、`electron/gpu-status-log.ts`、`electron/__tests__/skia-graphite-switch.test.ts`、`electron/handlers/git.ts`、`electron/pty-manager.ts`（heartbeat）、BUG-269 / BUG-164。
- 隱私：下文以「#35～#39 提出者」（#35、#36、#37、#38 與 issue #39 是同一個 GitHub 帳號，也是 BUG-269 的外部測試者A）、「#34 / #40 提出者」（另一個帳號）稱呼；issue 內的路徑、PID、分頁 id 只摘類別。

### 總表

| # | 問題存在？ | 實作 | 測試（暫存 worktree） | 建議 | 優先 |
|---|---|---|---|---|---|
| #35 snippet 面板填滿側欄 | 是 | 正確 | CSS 無測試；`merge-tree` 乾淨 | 參考自行實作（照 PR） | 小，可併 |
| #36 macOS Cmd 快捷鍵＋Hide 選單 | 部分（影響範圍比 PR 描述小） | 正確 | 3 檔 15 tests PASS | 參考自行實作；修飾鍵改動需使用者確認；`main.ts` 等 T1089 收單 | 中 |
| #37 登入 shell PATH 加框線 | 是（少見） | 方向對，有 2 個回歸風險 | 2 檔 25 tests PASS | 參考自行實作，規則對齊 headless（T0755） | 中 |
| #38 縮圖預覽相同文字不通知 | 是（效益小） | 正確 | 2 檔 7 tests PASS | 參考自行實作（照 PR） | 小，可併 |
| #40 檔案預覽保留捲動 | 是 | 正確 | 2 檔 6 tests PASS | 參考自行實作（照 PR，加 1 項小改） | 中，可併 |
| #34 待辦已送出自動收合＋卡片視覺 | 部分（設計偏好） | 程式正確，但改了 D412 / T1073 定的顯示 | 28 檔 416 tests PASS | 先交使用者決定設計；建議只採卡片視覺、不收合不改字；等 T1088 收單 | 低 |
| issue #39 BUG-269 | 是 | — | — | 改預設＋反向逃生口（env），不做設定頁開關 | 高 |
| issue #39 卡頓 | 未定 | — | — | 開 BUG＋診斷記錄工單；請回報者下次抽 `sample` | 中 |

### PR #34 — 待辦分頁：已送出自動收合為精簡卡片＋卡片視覺（#34 / #40 提出者）

**1. 解決什麼、問題是否存在**
- 現況（T0942 / D412）：⏸ / 🙋 項目送出後保留整份表單，下方加「✓ 已送出：<整行>（HH:MM）」，送出鈕改「重新送出」，不攔不確認。PR 認為多題並列時已處理與未處理的不好分，而且有 `id_prefix` 時，標題是 `XX-U-48`、下方卻是短形的 `U-48：A`。
- 判斷：這是版面偏好，不是錯誤。兩點都屬實（T1073 文件 `tower-inbox.md:633` 明定「✓ 已送出：<整行>」維持短形送出文字，所以前綴下確實會出現短形）。

**2. 正確性**
- 程式：送出成功（`onAnswer` 回 `true`）→ `expanded=false` → 收合；失敗不收合；有塔台選擇列（`chooser`）時不收合；收合卡片仍保留 `data-inbox-sent` / `data-inbox-sent-status` / `data-inbox-answer-status`，`held` 時仍顯示 `HeldAnswerReason`；全部是 React 文字節點與 `title` 屬性（🔴 只用文字節點：符合）。送出路徑、`checkInboxAnswer`、回答格式、`inbox-sent-store` 都沒動。
- 與不變式的衝突（需使用者決定，不是 Worker 能定的）：
  - **T0942 / D412**：文件寫「該筆顯示『✓ 已送出：<送出的整行>』」「改選後再送……不攔、不跳確認」。PR 把標記內容改成去掉短 id、單選代碼換成「代碼＋選項文字」（例 `A 甲（推薦）`），完整行只在 `title`；改選要先按「修改 / 重送 ▾」展開——多一次點擊，不算確認對話框，但改變了 D412 的使用流程。
  - **T1073**：文件的對照表明定「✓ 已送出：<整行>」不變（短形送出文字）；PR 同時改了 `inbox-prefix-t1073.test.tsx` 的這條斷言。
  - PR 改了 7 個既有測試檔，其中 5 處是在斷言前先按展開鈕（T0942 Q-1 定下的「送出後保留」斷言本身沒刪），1 處改了 T1073 的顯示斷言，`inbox-sent-t0942` 的主要案例改寫。
- 其他觀察：
  - 收合卡片不顯示 `DismissCheck`、來源 / 類型標籤、`waitingOrders` 那行；有 `dismiss` 時，已送出但塔台還沒處理的項目要展開才能勾選批次放棄。
  - `formatRowSentText` 把整個答案等於某個選項代碼的情況換成選項文字；若使用者在「其他」填的自由文字剛好就是 `A`，會被顯示成選項 A 的文字（極少見，顯示問題）。多選 `A、C`、放棄 / 略過行不換。
  - 建立時間移到已送出標記下方（純版面）。
- CI：無。測試：`npx vitest run src/components/__tests__/inbox- src/lib/__tests__/inbox- src/lib/__tests__/tower-inbox src/stores/__tests__/inbox-sent-store.test.ts src/locales/__tests__/i18n-completeness.test.ts` → 28 files / 416 tests PASS。
- 撞檔：與進行中的 **T1088** 都改 `src/locales/`（三語系 json）、`docs/agent-guide/tower-inbox.md`、`CLAUDE.md`（若補文件）。`InboxLists.tsx` / `inbox.css` 不在 T1088 範圍。

**3. 建議**
- 不直接採用；先由塔台交使用者決定設計（建議以選項題問）：
  - **A（建議）**：只採「卡片視覺」：卡片間距、邊框、已送出 / 已排入待送的左側色條與狀態膠囊；不自動收合、不改「✓ 已送出：<整行>」文字（維持 D412 / T1073）。改動只在 `inbox.css`＋`InboxLists.tsx` 的 class，不動測試斷言。
  - B：照 PR 全收（自動收合＋去短 id＋代碼換選項文字），同時修訂 D412 與 T1073 文件、測試照 PR 改。
  - C：收合但不改字：收合卡片照舊顯示「✓ 已送出：<整行>」，只把表單收起來。
  - D：不採用。
- 若採 A / C：自行實作，要改 `src/components/inbox/InboxLists.tsx`、`src/styles/inbox.css`（C 另加 `src/locales/*.json`、`docs/agent-guide/tower-inbox.md`「已送出（T0942）」節），測試加在 `src/components/__tests__/inbox-sent-t0942.test.tsx`（C：收合 / 展開 / 重送再收合 / 失敗不收合 / `chooser` 不收合 / `held` 原因仍顯示 / 收合時勾選批次的處理）。🔴 等 T1088 收單後再派（撞 locales、`tower-inbox.md`）。

**4. 留言草稿**

> 感謝這個 PR，送出後的卡片狀態和整理過的視覺確實讓多題並列時好讀很多，測試也補得很完整（我們在本機跑過相關 28 個測試檔，全部通過）。
>
> 這個專案的外部 PR 我們一律不直接 merge，而是參考內容由我們自己實作並在 commit 註明出處（`Co-authored-by`），因為每個功能都要同步更新專案的規則文件與守門測試。
>
> 這次比較特別的是，「送出後保留整份表單、標記顯示送出的整行」是先前使用者明確決定的行為（避免看不出送過，也方便選錯時直接改選重送），有專案前綴時標記仍顯示短形送出文字也是刻意的。所以自動收合和標記文字的改動，我們會先請使用者決定；卡片間距、邊框與已送出 / 待送的色條這部分我們打算先採用。確定做法後會在這裡回報，再關閉這個 PR。再次感謝！

### PR #35 — snippet 面板停靠左右側欄時填滿寬度（#35～#39 提出者）

**1. 問題**：存在。`SnippetPanel.tsx:261` 的 `<aside className="snippet-sidebar" style={{ width, minWidth }}>` 預設 280px（`App.tsx:1146` 沒傳 `width`），停靠在左 / 右側欄（`.left-sidebar-wrapper` / `.right-sidebar-wrapper`，寬度由使用者拖曳）時：側欄比 280 寬 → 右邊空白；比 280 窄 → 面板被 `overflow: hidden` 截掉。只有停靠在工作區分頁時有 `.workspace-tab-content .snippet-sidebar` 填滿規則。

**2. 正確性**：正確。只擴充既有選擇器、加 `max-width: 100%` / `box-sizing: border-box`；兩個 wrapper class 在 `main` 確實存在（`App.tsx:1345` / `:1527` / `:1562`），wrapper 自己有 `border-left` / `border-right`，所以 snippet 的 `border-left: none` 不會少框線。不涉及 CLAUDE.md 不變式。CI：無；CSS 沒有測試，`merge-tree` 乾淨。

**3. 建議**：參考自行實作（照 PR 內容即可）。檔：`src/styles/env-snippets.css`。驗證：`npx vite build`＋實機把 snippet 停靠左 / 右側欄並拖寬、拖窄（Windows 即可驗，與平台無關）。不撞 T1088。可與 #38、#40 併成一張。

**4. 留言草稿**

> 感謝這個 PR 和前後對照截圖，問題很清楚：停靠在側欄時 snippet 面板仍用固定的 280px。
>
> 這個專案的外部 PR 我們一律不直接 merge，而是參考內容由我們自己實作並在 commit 以 `Co-authored-by` 註明出處（每次改動都要一併更新專案的文件與驗收紀錄）。這個修正我們會照你的做法採用，合入 main 後在這裡回報並關閉 PR。謝謝！

### PR #36 — macOS 快捷鍵改用 Command、選單加 Hide（#35～#39 提出者）

**1. 問題**
- (a) 修飾鍵：`App.tsx` 三個 window `keydown` handler（`:387` Ctrl/Cmd+B、Shift+M；`:428` N；`:443` `` ` `` 與上下鍵）接受 `metaKey || ctrlKey`。**但 PR 描述的影響比實際大**：焦點在終端（xterm）時，xterm 自己處理 Ctrl+B / Ctrl+N / Ctrl+方向鍵並送進 PTY，同時 `cancel(event, true)` 呼叫 `stopPropagation()`（`node_modules/@xterm/xterm/src/browser/Terminal.ts:379` 在 textarea 上掛 keydown、`:1307-1312` `cancel`），BAT 的 window handler 收不到 —— 所以在終端裡 Ctrl+B 本來就會送到 shell / tmux。實際受影響的是焦點**不在 xterm** 時：Claude / Codex 面板的輸入框、設定頁等一般輸入框（macOS 的 Ctrl+B / Ctrl+N 是 Cocoa 文字編輯的游標移動鍵，會被 BAT 吃掉變成收側欄 / 開新視窗）。macOS 的 Ctrl+方向鍵通常先被系統（Mission Control）拿走。Windows / Linux 拿掉 Meta（Win / Super）幾乎沒有實際差別。
- (b) Cmd+H：存在。`buildMenu()`（`electron/main.ts`）第一個 submenu（macOS 上就是 App 選單）只有三個開資料夾項目和 `quit`，沒有 `hide` / `hideOthers` / `unhide` role，所以 Cmd+H 沒作用。`main` 沒有其他地方用 Cmd+H。

**2. 正確性**：正確。`appShortcutModifier` 在 macOS 只認 Cmd（同時按 Ctrl 不算）、其他平台只認 Ctrl；`appMenuHideItems` 只在 darwin 回項目、放在 Quit 之上；有 source guard。符合 macOS 慣例，App.tsx 註解本來就寫 `Cmd+…`。注意：`ClaudeAgentPanel.tsx` / `CodexAgentPanel.tsx` / `PathLinker.tsx` 還有 15 處 `metaKey || ctrlKey`（PageUp / Home / 縮放 / Ctrl+P / Ctrl+F），PR 沒動，屬面板自己的快捷鍵，可留待後續一致化。CI：無。測試：`src/lib/__tests__/app-shortcut.test.ts`、`electron/__tests__/app-menu-hide.test.ts`、`electron/__tests__/skia-graphite-switch.test.ts`（同改 main.ts 的既有 guard）→ 3 files / 15 tests PASS。

**3. 建議**：參考自行實作，兩部分分開看：
- (b) Hide 選單：直接採用。改 `electron/main.ts`＋新檔 `electron/app-menu-hide.ts`＋測試。🔴 `main.ts` 是進行中 **T1089** 的範圍 → 等 T1089 收單（或併進 T1089 之後的單）再派。
- (a) 修飾鍵：建議採用（macOS 只認 Cmd），但這會改變 macOS 使用者的既有按法（原本按 Ctrl+B 收側欄的人要改按 Cmd+B），**請塔台交使用者確認**。改 `src/App.tsx`＋新檔 `src/lib/app-shortcut.ts`＋測試（另建議一條 source guard：App.tsx 三個 handler 都經 `appShortcutModifier`）。
- 限制：沒有 macOS 實機，Cmd+H 與 Cocoa 輸入框行為只能靠提出者已做的手動驗證與 `macos-acceptance.yml`；選單 role 是 Electron 標準功能，風險低。
- 文件：CLAUDE.md 目前沒有「macOS 選單與快捷鍵」小節，不必新增；在 `docs/agent-guide/` 相關頁（若無則略）或 CHANGELOG 記一筆即可。

**4. 留言草稿**

> 感謝這個 PR，Cmd+H 沒作用確實是漏了 App 選單的標準項目，修飾鍵的整理也符合 macOS 慣例。
>
> 補充一點我們查到的：焦點在終端時，xterm.js 會自己處理 Ctrl+B / Ctrl+N / Ctrl+方向鍵並停止事件往上傳，所以這些鍵在終端裡本來就會送到 shell；實際被 BAT 攔下的是焦點在 Claude / Codex 面板輸入框等一般輸入框的時候（macOS 上 Ctrl+B / Ctrl+N 是游標移動鍵）。
>
> 這個專案的外部 PR 我們一律不直接 merge，而是參考內容由我們自己實作並在 commit 以 `Co-authored-by` 註明出處。Hide 選單項目我們會照你的做法採用；macOS 快捷鍵只認 Command 會改變既有使用者的按法，我們會先確認後再一起做。完成後在這裡回報並關閉 PR，謝謝！

### PR #37 — macOS 登入 shell PATH 探測加框線（#35～#39 提出者）

**1. 問題**：存在但少見。`electron/early-path-fix.ts` 的 `resolveGuiLaunchPath` 以 `$SHELL -l -c 'echo $PATH'` 取 stdout 整段 `trim()` 當 PATH；login shell（`.zprofile` / `.zlogin` / `/etc/zprofile`、fish config）印到 stdout 的任何文字都會混進 PATH 的第一 / 最後一項。注意：這是 **macOS 從 Finder / Dock 啟動的桌面版**（T0485，bootstrap 期），**不是**工單提到的 headless server（`electron/remote/headless-login-path.ts`，T0755）；但 headless 那邊已經用「每次隨機標記、只取最後一組、只收絕對路徑」解了同一個問題，可當規則來源。

**2. 正確性**：方向對，但有兩個回歸風險與一個不一致：
- 🔴 **整個 PATH 被拒**：只要有一項不是 `/` 開頭（`.`、字面上的 `~/bin`、空項 `::`、結尾多一個 `:`——常見於 `export PATH=$PATH:` 寫法），`parseLoginShellPath` 就回 `null`，PATH 保持 GUI 的精簡值（`/usr/bin:/bin:/usr/sbin:/sbin`），而且**不走** Homebrew / nvm fallback（只有 shell 執行失敗才走）。目前 `main` 會照用這種 PATH（node / claude 找得到）。headless 的做法是丟掉非絕對路徑的項目、保留其他（`headless-login-path.ts:114`）。
- 🔴 **fish**：PR 改用 `string join -n : $PATH`；`-n`（`--no-empty`）在較舊的 fish 不存在時 `string join` 失敗、只印出兩個框線，值為空 → `null` → 同上不修 PATH（目前 `main` 的 `string join : $PATH` 可用）。headless 用 `(string join : $PATH)`，不帶 `-n`。
- 不一致：固定標記 `__BAT_PATH_START_7C3D__`，標記重複出現就整個拒絕；CLAUDE.md「headless server 的登入 shell PATH」節的規則是「每次隨機標記、只取最後一組」。
- 限制：`early-path-fix.ts` 只能 import `child_process` / `fs`（`app-paths-bootstrap-order.test.ts:42`），不能直接 import `headless-login-path.ts`；隨機標記要用 `Math.random` / `Date.now` 或把 `crypto` 加進白名單。
- 其餘正確：stderr 不受影響（`execFileSync` 只取 stdout）、保留空白與非 ASCII 路徑、拒絕控制字元、只在 darwin 執行。CI：無。測試：`electron/__tests__/early-path-fix.test.ts`＋`app-paths-bootstrap-order.test.ts` → 2 files / 25 tests PASS。

**3. 建議**：參考自行實作，規則對齊 headless：
- 命令：`printf '\n%s%s%s\n' '<marker>' "$PATH" '<marker>'`（fish：`(string join : $PATH)`），marker 每次隨機（`[A-Za-z0-9_]`）；取最後一組；拆項後只保留 `/` 開頭的項目、去重；有 NUL / 換行 → 整個不用；過濾後沒有任何項目 → 走既有 fallback（建議，比回 `null` 安全；需在工單寫明這是行為變更）。
- 檔：`electron/early-path-fix.ts`、`electron/__tests__/early-path-fix.test.ts`（橫幅前後、標記偽造、空項 / `.` / `~` 被丟掉但其餘保留、fish、全部無效走 fallback、bootstrap import 白名單不變）、`docs/agent-guide/logging.md`（T0485 段若有描述 PATH 取法）。抽共用純函式到無 import 的新檔也可以，但要改 `app-paths-bootstrap-order.test.ts` 的白名單，成本較高，不建議。
- 不撞 T1088 / T1089（`early-path-fix.ts` 不在兩者範圍）。
- 限制：沒有 macOS 實機；以單元測試為主，`macos-acceptance.yml` 可順帶確認 Finder 啟動後 PATH 正常。

**4. 留言草稿**

> 感謝這個 PR，login shell 印出的訊息混進 PATH 確實會讓 node / claude 找不到，框線的方向是對的。
>
> 我們評估時發現兩個情況會比現在更糟：(1) PATH 只要有一項不是絕對路徑（例如 `.`、空項 `::`、結尾多一個 `:`），整個 PATH 會被拒絕而維持 macOS 的精簡值；(2) 較舊的 fish 沒有 `string join -n`，會讓 fish 使用者完全拿不到 PATH。專案裡 headless server 對同一個問題已有既定規則（每次隨機標記、只取最後一組、只丟掉非絕對路徑的項目），我們會以那套規則實作桌面版這一段。
>
> 這個專案的外部 PR 我們一律不直接 merge，而是參考內容由我們自己實作並在 commit 以 `Co-authored-by` 註明出處。完成後會在這裡回報並關閉這個 PR，謝謝！

### PR #38 — 縮圖預覽文字沒變時不通知（#35～#39 提出者）

**1. 問題**：存在，效益小。`updatePreviewCache`（`TerminalThumbnail.tsx:112`）每次都通知訂閱者；agy 分頁的畫面預覽（T1013）與 150 ms 批次 flush 常算出相同文字。訂閱者是 `setPreview(string)`，React 對相同字串多半會略過重畫，但仍會跑回呼、偶爾多渲染一次。issue #39 的日誌也看到 `[render] Thumbnail render` 每秒 5～6 次（不能確定多少是相同文字造成）。

**2. 正確性**：正確。相同文字直接 return；第一次、改變、清成 `''` 都照常通知；`Map.set` 對既有 key 不改插入順序，所以 `MAX_PREVIEW_CACHE` 的淘汰行為不變；T0667 的三個上限與 150 ms flush 沒動（CLAUDE.md「終端縮圖預覽」節 🔴：符合）。export 兩個內部函式只為測試，可接受。CI：無。測試：`thumbnail-preview-dedup.test.tsx`＋`thumbnail-middle-click-close.test.tsx` → 2 files / 7 tests PASS。

**3. 建議**：參考自行實作（照 PR）。檔：`src/components/TerminalThumbnail.tsx`＋`src/components/__tests__/thumbnail-preview-dedup.test.tsx`；`docs/agent-guide/thumbnail-preview.md` 補一行。不撞 T1088（T1088 改 `TerminalPanel.tsx`，不是 `TerminalThumbnail.tsx`）。可與 #35、#40 併成一張。

**4. 留言草稿**

> 感謝這個 PR，改動小而且不影響縮圖預覽既有的上限與批次更新，測試也清楚。
>
> 這個專案的外部 PR 我們一律不直接 merge，而是參考內容由我們自己實作並在 commit 以 `Co-authored-by` 註明出處（同時要更新專案的文件）。這個修正我們會照你的做法採用，合入 main 後在這裡回報並關閉 PR。謝謝！

### PR #40 — 檔案預覽背景刷新時保留捲動位置（#34 / #40 提出者）

**1. 問題**：存在。`FileTree.tsx` 的 `fs.onChanged` 在 `changedPath === rootPath` 時 `setRefreshKey(k => k + 1)`——工作區內任何檔案變動都會觸發（agent 執行時很頻繁）；`FilePreview` 的 effect 每次都先 `setContent(null)` / `setLoading(true)`，預覽被換成「Loading...」，`.file-preview-body` 內容變短，捲動位置歸零。右側欄的 `MarkdownPreviewPanel.tsx` 本來就是原地重讀、不清內容，PR 等於把檔案樹預覽改成同樣做法。

**2. 正確性**：正確。
- 只有換檔時才重設成 Loading；同檔刷新原地重讀，內容相同時 `setContent(prev => prev === next ? prev : next)` 不觸發重畫；補上 `readFile` 的 `.catch`；錯誤 → 內容的切換有清 `error`。
- `MarkdownPreview` 的 `useMemo(renderMarkdown, [content])`：React 對相同的 `__html` 字串本來就不會重設 innerHTML、`[html]` effect 也不會重跑 mermaid，所以 memo 的效益是省掉每次父層重畫時的 marked＋DOMPurify 計算；不影響 T0879 的 ELK 說明。
- `selectedFilePath` 改變時 `scrollTop = 0`：換檔本來就會因 Loading 歸零，這行是保險，無害。
- dev 的 StrictMode 重跑 effect 時 `loadedPathRef` 已等於 `filePath`，但初始狀態本來就是 loading，不影響。
- 小缺口（可在自行實作時順手處理）：檔案被 agent 以「寫暫存檔再改名」方式儲存時，背景重讀可能剛好讀到 ENOENT → 顯示錯誤、內容被清掉、捲動歸零；建議同檔背景刷新失敗時保留舊內容（只有換檔或手動 ↻ 才顯示錯誤）。
- 觀察（不在本 PR）：檔案樹節點的 `key` 含 `refreshKey`（`FileTree.tsx:401`），每次 fs 變動整棵樹重新掛載；若有展開狀態或樹的捲動問題，另案處理。
- CI：無。測試：`file-tree-preview-scroll.test.tsx`＋`file-tree-markdown-elk.test.tsx` → 2 files / 6 tests PASS。

**3. 建議**：參考自行實作（照 PR，加上「同檔背景刷新失敗保留舊內容」）。檔：`src/components/FileTree.tsx`、`src/components/FileTreeMarkdown.tsx`、`src/components/__tests__/file-tree-preview-scroll.test.tsx`（加一條暫時性讀取失敗的案例）。不撞 T1088 / T1089。可與 #35、#38 併成一張。

**4. 留言草稿**

> 感謝這個 PR，agent 執行時預覽一直跳回頂端確實很干擾，修法和右側欄 Markdown 預覽原本的做法一致，測試三個情境也涵蓋得很好。
>
> 這個專案的外部 PR 我們一律不直接 merge，而是參考內容由我們自己實作並在 commit 以 `Co-authored-by` 註明出處。我們會照你的做法採用，另外多處理一個情況：檔案正在被改寫、背景重讀剛好失敗時保留原本的內容，不讓預覽閃成錯誤訊息。完成後在這裡回報並關閉 PR，謝謝！

### issue #39 — 日誌分析：Skia Graphite 與 11～14 秒無回應（#35～#39 提出者）

**5. 回報者的實測摘要（BUG-269）**
- 環境：MacBook Pro 16（M2 Pro、16 GB）、macOS 27.2.1、Electron 45；自建版（GPU 相關程式與上游相同）。
- 預設（加 `--disable-skia-graphite`）13 次啟動：每次 `gpu_compositing` / `rasterization` / `2d_canvas` 都是 `disabled_software`，每次啟動 1 秒內一行 `getGPUInfo` WARN「GPU access is disabled due to frequent crashes」（前面沒有任何 GPU 崩潰紀錄）；GPU 程序閒置 76～100% CPU。
- `BAT_SKIA_GRAPHITE=1` 4 次啟動（合計約 7.2 小時，含約 1 小時以上睡眠 / 閒置）：都是 `enabled`、0 次 GPU 崩潰、0 次 `feature status changed`、0 個 GPU WARN；12:19～13:19 每 30 秒取樣 119 筆：GPU 程序平均 7.5%、中位 6.9%、最高 24.5%（期間 5～9 個 agent 分頁）。縮圖重畫次數兩種設定相同（每秒 5～6 次），CPU 差異來自合成方式。
- BUG-164（Electron 41 的 Graphite CHECK 當機）：觀察期間沒有再出現；回報者自己說明觀察還不到半天以上連續使用。
- 卡頓與 GPU 無直接關聯：12:59、14:38 兩次都在 Graphite 開啟時發生，卡住期間 GPU 程序 CPU 低、沒有 GPU 狀態變化。

**BUG-269 處置建議：改預設＋反向逃生口（環境變數），不做設定頁開關。**
- 理由：
  - 證據一致：同一台機器開 / 關對照，關閉 Graphite 在 Chromium 156 等於沒有 GPU 合成（推論：Chromium 156 的 macOS 已沒有可用的 Ganesh 路徑，「frequent crashes」WARN 是 GPU 初始化失敗後的固定說法；未查 Chromium 變更紀錄，屬推論）。現況是**所有 macOS 使用者**都在軟體合成、持續耗電。
  - T0669 當初停用的理由是 Electron 41 的 CHECK；Electron 已升 45（T0784），理由很可能已不存在。
  - 設定頁開關成本高、收益低：switch 必須在 `app.whenReady` 前 append（`main.ts` 模組載入期），要在那時同步讀 `settings.json`，牴觸 CLAUDE.md「Logging」節的 userData 規則（不得在 import 期取 userData，`main.ts` 模組層也在其精神範圍）；只有少數人需要切換，env 足夠。日後若真的有人回報 Graphite 當機，再評估開關。
- 風險：BUG-164 的 CHECK 若在 Chromium 156 仍存在，macOS 使用者會偶發 GPU 程序崩潰。緩解：Chromium 會自動重啟 GPU 程序、T0669 已在 GPU 崩潰後通知所有視窗重畫可見終端（`system:gpu-process-gone`）、`[gpu]` 日誌記崩潰次數；使用者可用反向逃生口回到舊行為。
- 要改的檔：
  - `electron/gpu-status-log.ts`：`decideSkiaGraphite` darwin 預設 `{ disable: false }`；新增反向逃生口（建議沿用同一個變數：`BAT_SKIA_GRAPHITE=0` → 停用；`=1` 或未設 → 不停用），`reason` 改為例如 `darwin-default` / `env-disable` / `not-darwin`；`formatSkiaGraphiteDecision` 的日誌字串跟著改（例：`[gpu] skia graphite: not disabled (darwin default; BAT_SKIA_GRAPHITE=0 disables it)` / `disabled (BAT_SKIA_GRAPHITE=0, --disable-skia-graphite)`）；註解改寫 T0669 背景。
  - `electron/__tests__/skia-graphite-switch.test.ts`：`decideSkiaGraphite` / 日誌字串的案例改成新行為（darwin 預設不停用、`=0` 停用、其他值不停用、win32 / linux 永不加）；source guard 的三條 `main.ts` 字串（`const skiaGraphite = decideSkiaGraphite(...)`、`if (skiaGraphite.disable) app.commandLine.appendSwitch('disable-skia-graphite')`、`logger.log(formatSkiaGraphiteDecision(...))`）**不必變**，`disable-features` 只有一個的 guard 維持。
  - `electron/main.ts`：只有註解（`:195-197` 描述 T0669）需要更新；程式碼行可不動。🔴 `main.ts` 是 T1089 範圍 → 註解可等 T1089 收單後再改，或本單不改註解。
  - `docs/agent-guide/logging.md`（`[gpu]` 判讀、T0669 段）、`CLAUDE.md`「Logging」節 T0669 那句（「macOS 預設 `--disable-skia-graphite`…逃生口 `BAT_SKIA_GRAPHITE=1`」→ 改成新預設與反向逃生口；🔴「不得改成第二個 `disable-features`」保留）。`CLAUDE.md` 是 T1088 / T1089 範圍，改同一節以外的行，衝突風險低但要等合併順序。
  - BUG-269 修好後 FIXED，等回報者用正式預覽版驗收再 CLOSED；BUG-164 補註「Electron 45 起預設不再停用」。
- 驗證：單元測試；回報者以預覽版確認 `[gpu] skia graphite: not disabled (darwin default…)`、`gpu_compositing=enabled`、GPU 程序閒置 CPU；`macos-acceptance.yml` 可加一條讀 `[gpu]` 行的檢查（GitHub macOS runner 是 VM，GPU 狀態可能與實機不同，只能當輔助）。

**6. 「11～14 秒無回應、與輸入法組字相近」的判斷**
- 事實（回報者整理）：12:59（約 14 s）、14:38（約 12 s）兩次 BAT 主程序與畫面程序的日誌同時空白，macOS spindump 同時記錄 BAT `slow hid response`（13.6 s / 11.8 s），其他 App 正常；卡住期間各程序 CPU 不高；兩次都沒有 ERROR / WARN / 崩潰、空白期間沒有輔助腳本呼叫。17:03 那次較可能是整機變慢（17:05～17:08 其他 App 也有 `slow hid response`）。關閉行內組字期間仍有 17:03 與 16:09 兩次，所以「行內組字」不能單獨解釋。
- 判斷：型態是「主程序在等某件事」而不是在計算。BAT 端讀得到的候選（都**未證實**）：
  1. **主程序同步子程序呼叫**：`electron/handlers/git.ts` 的 git / gh handler 全用 `execFileSync`（`git:status` 5 s、`git:diff` 10 s、gh 15 s 等 timeout），在主程序執行期間整個主程序停住。git 面板載入、切工作區、Claude / Codex 面板取分支（`git:branch`）都會呼叫。12:59 當時電腦另有 npm 建置與打包、17:03 有防毒與 Spotlight 偏高，磁碟忙時 `git status -uall` 變慢的機率高。但這些呼叫不是週期性的，要卡住當下剛好觸發，所以只是候選。
  2. **macOS 輸入法查詢**：組字時 macOS 會向 App 查游標位置，Chromium 主程序可能要等畫面程序回應；BAT 把 xterm 的隱藏輸入框以 CSS＋`MutationObserver` 固定在視窗左下（`panels.css:323`、`TerminalPanel.tsx:623` `fixImePosition`，2025-12-17 起）。沒有日誌支持，且關閉行內組字後仍會卡。
  3. 系統資源被搶占（建置、防毒、Spotlight）——17:03 那次較像這類。
- BAT 目前缺的資料：主程序事件迴圈卡住多久沒有可靠紀錄（`[heartbeat] late pong` 只在超過週期＋逾時才記，14:38 卡 12 s 就沒記到；`late pong arrived after N late tick(s)` 也沒有毫秒數），畫面程序也沒有長任務紀錄。
- 下一步：
  - **開 BUG**（建議 medium，macOS，可重現性低）：「macOS 主程序偶發 11～14 秒無回應（spindump `slow hid response`），原因未明」，連結 issue #39。
  - **診斷記錄工單**（跨平台、只記錄不改行為）：主程序加事件迴圈停頓偵測（例：每 1 s 的計時器以 `performance.now()` 量延遲，超過約 2 s 記一行 `[main-stall] ~<ms>ms`；BAT 恢復後才寫得出來，但能給準確長度與時間）、`late pong arrived` 帶毫秒數、畫面程序以 `PerformanceObserver('longtask')` 記超過約 1 s 的長任務；另記錄 git / gh 同步 handler 超過 1 s 的耗時（`[git] slow <command> <ms>`，只記指令名與毫秒）。
  - 中期：把 `electron/handlers/git.ts` 的 `execFileSync` 改成非同步 `execFile`（避免主程序被 git 卡住，與卡頓原因無關也值得做；要逐一核對呼叫端，屬較大的單）。
  - 請回報者：下次卡住時在卡住期間執行 `sample <BAT 主程序 PID> 10`（主程序是程序名不含 Helper 的那個），並記下當時有沒有開 git 面板、切工作區、系統對話框或建置；有診斷版後附上 `[main-stall]` / `[git] slow` 行。
  - 輸入法選字框在左下、組字游標變黑方塊（回報者第 6 點）是另一個確定存在的介面問題：程式確實把輸入框固定在左下（所有平台都套用）；回報者說會另外提修法。建議等那個 PR，評估時要同時在 Windows 中文輸入法實機確認不回歸（這段程式最初就是為了調整輸入法選字框位置加的）。
- 限制：本工單沒有 macOS 實機；以上都是讀 BAT 程式與 issue 內容的推論，沒有任何一項有卡住當下的取樣佐證。

**7. issue 回覆草稿**

> 非常感謝這份詳細的日誌分析，開 / 關 Skia Graphite 的對照數據和卡頓時間的交叉比對都很有幫助。
>
> **Skia Graphite（我們內部的 BUG-269）**：你的數據顯示在 Electron 45 上加 `--disable-skia-graphite` 會讓 GPU 合成整個退回軟體繪圖，而當初停用它是為了避開 Electron 41 的 GPU 當機。我們打算改成 macOS 預設**不再停用** Skia Graphite，並保留反向的逃生口（設 `BAT_SKIA_GRAPHITE=0` 可回到停用）。發佈預覽版後會在這裡通知，也想請你幫忙確認 `[gpu]` 狀態與 GPU 程序的 CPU；如果在長時間使用下看到 `[gpu]` 的 GPU 崩潰紀錄，也請補在這裡。
>
> **11～14 秒無回應**：從你的整理來看，卡住時各程序 CPU 都不高，比較像主程序在等某件事，而不是在計算。我們會：
> 1. 加上主程序事件迴圈停頓的紀錄（會記下卡住的時間與毫秒數），以及 `late pong` 的毫秒數，讓之後不用靠系統日誌也能確認卡頓；
> 2. 檢查主程序裡會同步等待外部指令的地方（例如 git 相關的查詢），這些在磁碟很忙時可能讓整個視窗停住。
>
> 下次再卡住時，如果方便，請在卡住期間執行 `sample <BAT 主程序 PID> 10`（主程序是名稱不含 Helper 的那個），並記下當時有沒有開 Git 面板、切換工作區、系統對話框或大型建置；這能直接看出主程序停在哪裡。目前的資料還看不出卡頓和輸入法有因果關係，我們會持續留意。
>
> 輸入法選字框出現在左下、組字時游標變黑的問題，期待你的修正；我們評估時會一併確認 Windows 的中文輸入法不受影響。再次感謝！

### 建議的工單拆分（依優先序）

1. **修 BUG-269**：macOS 預設不再停用 Skia Graphite＋`BAT_SKIA_GRAPHITE=0` 反向逃生口。檔：`electron/gpu-status-log.ts`、`electron/__tests__/skia-graphite-switch.test.ts`、`docs/agent-guide/logging.md`、`CLAUDE.md`（Logging 節一句）；`electron/main.ts` 只有註解，等 T1089 收單再改或不改。可馬上派（`CLAUDE.md` 與 T1088 / T1089 同檔不同行，合併時注意順序）。
2. **外部 PR 小修合併單（#35＋#38＋#40）**：snippet 側欄填滿、縮圖相同文字不通知、檔案預覽保留捲動（＋同檔背景刷新失敗保留舊內容）。三者都在 renderer、互不相干，不撞 T1088 / T1089。commit 各自 `Co-authored-by` 對應作者。
3. **開 BUG（macOS 主程序偶發 11～14 秒無回應）＋診斷記錄工單**：`[main-stall]` 事件迴圈停頓、`late pong` 毫秒數、畫面程序長任務、git / gh 同步 handler 慢呼叫記錄（只記錄、不改行為）。git handler 改非同步另開較大的單。
4. **#37 參考實作**：桌面版登入 shell PATH 對齊 headless 規則（隨機標記、最後一組、只丟非絕對路徑項目、全部無效走 fallback）。檔：`electron/early-path-fix.ts`＋測試。可與 2 併，但它是 main 端 bootstrap，建議獨立一張好驗收。
5. **#36 參考實作**：Hide 選單（等 T1089 收單，`main.ts`）＋ macOS 只認 Cmd（先交使用者確認，會改變既有按法）。
6. **#34**：先交使用者決定設計（A 只採卡片視覺／B 全收並修訂 D412、T1073／C 收合不改字／D 不採用）；決定後等 T1088 收單再派。
7. issue #39 的輸入法選字框位置：等提出者的 PR，評估時加 Windows 中文輸入法實機驗收。

待使用者決定（塔台轉交）：#34 設計（第 6 項）、#36 macOS 修飾鍵（第 5 項）、BUG-269 改預設是否同意（第 1 項；建議同意）；所有 GitHub 留言與關閉 PR 由使用者決定時機（建議在對應工單合入 main 後再留言關閉）。

### 遭遇問題

- 第一次在暫存 worktree 建 junction 時，`cmd //c mklink` 因本機 `MSYS_NO_PATHCONV=1` 沒有正確執行，`vitest` 找不到 `vite`；當時 junction 沒建成、worktree 已移除。改用 PowerShell `New-Item -ItemType Junction`，並在移除 worktree 前先確認 junction 已拆掉，之後全部正常。主 checkout 的 `node_modules` 未受影響（513 個項目，`vite` 仍在）。
- 執行期間其他 Worker 持續在 `main` 上 commit（`main` 從 `b8931e40` 前進到 `868b667b`），`merge-tree` 以 `868b667b` 為準。

### 互動紀錄

- 無（yolo；沒有需要問塔台的判讀問題）。

### 產出與 Commit

- 只改本工單檔（研究結果寫在回報區）；暫存檔都在 session scratchpad，暫存 worktree 已移除。
- 工單檔以 `git commit --only _ct-workorders/T1093-research-github-prs-34-40-issue-39.md` 提交（沒有產品 commit）。

---
schema_version: 1
schema_kind: workorder
id: T1183
title: "研究：評估 GitHub PR #42（設定分頁列固定）、#43（指揮塔切換工作區效能）、#44（reload hold 只在主框架換頁，與 BUG-288 同根因）"
type: research
status: DONE
repo: better-agent-terminal
priority: P2
sizing: M
created_at: "2026-12-27T18:34:00+08:00"
updated_at: "2026-12-27T18:46:14+08:00"
started_at: "2026-12-27T18:33:59+08:00"
completed_at: "2026-12-27T18:46:14+08:00"
session_ids:
  - "fcc887bc-dab4-4d77-b875-9d56f1e5cdf3"
depends_on: []
related:
  - "使用者指示（U-280：A，D1098，2026-12-27）"
  - "前例：T1106（PR #41 評估，D851）→ T1108～T1111 參考實作、留言關閉（D867）；T1093（PR #34～#38 / #40）"
  - "#44 對照：BUG-288、T1182（main `0190df8c`，`isPageLoadNavigation`、`did-fail-provisional-load`）；CLAUDE.md「Recovery 提示期間的 `pty:create`」節、`docs/agent-guide/recovery-create-hold.md`"
  - "#43 對照：CLAUDE.md「指揮塔總覽」節（T1141 `CtReadCache`、T1139 讀檔上限、T1140 決策頁）、「右側欄「待辦」分頁」節（`acquireDirWatch`、唯讀不新增 channel）、「多 remote profile 同時連線」「遠端附件上傳暫存」（proxied 路由）；`docs/agent-guide/ct-tower-overview.md`"
  - "#42 對照：CLAUDE.md「Dialog 不因點擊外部關閉」節"
affects_files:
  - _ct-workorders/T1183-research-github-prs-42-43-44.md
renew_count: 0
worker_question_timeout: 30
interaction:
  mode_hint: yolo
  interactive: false
  intervention_type: context-dependent
memory_overrides:
  - "🔴 唯讀：只能寫本工單檔（`git commit --only _ct-workorders/T1183-research-github-prs-42-43-44.md`）。不改產品程式、不改 BUG / PLAN 與 `_ct-workorders/_*` 檔。不切分支、不 push、不 checkout PR 分支到主 checkout（要跑 PR 的測試時只在暫存 worktree，結束後移除）。"
  - "🔴 GitHub 只讀：每個 `gh` 都帶 `-R gowerlin/better-agent-terminal`；只用 `gh pr view` / `gh pr diff` / `gh pr checks` / `gh api` GET、`git fetch origin pull/<n>/head`。🔴 不得留言、review、approve、merge、close、加 label、rerun workflow——對外動作一律由塔台交使用者決定（留言草稿寫在回報區）。"
  - "🔴 隱私（公開 repo，D176）：回報區提到貢獻者時用代稱「PR 提出者」，不寫帳號名；不貼家目錄、權杖；PR 說明中的日誌節錄不轉貼到回報區（需要時只寫結論）。"
  - "🔴 #43 提到的 CT 端 issue（CT repo 的 *archive 開工提醒）只評估、寫成給 CT 塔台的一段摘要草稿（回報區），不寫 CT repo。"
  - "🔴 yolo：不得問使用者；判讀問題依 ct-exec § Questions For Tower 問塔台。不開會耗 token 的 claude / codex / agy turn。"
---

# T1183 — 研究：評估 GitHub PR #42 / #43 / #44

## 背景

同一位外部貢獻者 2026-12-25 送了三個 PR 到 `main`（各 1 commit，CI 未跑）：

- **#44** `fix/reload-hold-subframe-navigation`（4 檔 +296 / −47）：reload hold 改在 `did-start-navigation` 主框架換頁才開始、`did-fail-load` 看 `isMainFrame`；另加 `did-stop-loading` 防呆（主框架導航在 `did-finish-load` 前中止時放行）與 probe 期間的保護（`beginFinishProbe` / `endFinishProbe`），抽成 `electron/reload-recovery-hold.ts`。根因與 BUG-288 相同；我們已由 T1182 修好並合併（`0190df8c`，`did-fail-provisional-load` 處理中止的換頁）。
- **#43** `perf/ct-workspace-switch-cache`（15 檔 +916 / −88）：切換工作區時重置顯示（防殘影）、跨工作區共用 LRU 快取（8 個工作區）與 in-flight 去重、`fs:readdir` 加選用 `{ withStats }` 批次帶回 `mtimeMs` / `size`、工單列表分頁（50 / 100 / 200）、熱區工單過多時的 `*archive` 提示橫幅。
- **#42** `fix/settings-fixed-tabs`（3 檔 +139 / −10）：設定視窗上方分頁列移出可捲動區、切分頁時捲動歸零。

本專案處理外部 PR 的慣例：評估後由本專案參考實作（commit 註明參考 PR）或直接採用，留言致謝後關閉。本單只評估，不實作。

## 任務

1. **#44 對照 T1182**：逐一比對 PR 與 main 現行做法的差異，回答：
   - PR 的 `did-stop-loading` 防呆所涵蓋的情境（主框架換頁中止、`ERR_ABORTED`、使用者按停止、導向後又導向），T1182 的 `did-fail-provisional-load` 是否全部涵蓋？有沒有 T1182 會卡住而 PR 不會的順序（以 Electron 45 的事件順序為準，引用 Electron 文件或原始碼）？
   - probe 期間的保護（`did-finish-load` 內 `await probeServerPtyCount` 時，另一事件提前放行）在 main 現行程式是否會發生？
   - 結論：T1182 已足夠／需要補哪一點（列成可開單的最小修改，含測試情境）。
2. **#43 拆解與檢查**：拆成功能塊（① 切換防殘影；② 跨工作區共用快取＋去重；③ `fs:readdir` `withStats`；④ 分頁渲染；⑤ `*archive` 提示橫幅），每塊列改了哪些檔、行數、使用者價值，並對不變式逐條檢查（證據 `檔案:行`）：
   - T1141 `CtReadCache` 規則（stat 失敗 / 形狀不符 / 檔案不見 / 上次錯誤 → 重讀；↻ 一律全部重讀；只在記憶體）是否仍成立；跨工作區快取的鍵是否可能讓兩個工作區（含遠端 profile 視窗、同路徑不同主機）互相讀到對方的資料。
   - `fs:readdir` 是 proxied channel：新選項對舊 bat-server（不認得 `withStats`）會怎樣、renderer 有沒有 fallback；路徑檢查、併發上限、錯誤處理；`HELPER_CHANNEL_ROLES` 不受影響。
   - T1139 讀檔上限、`acquireDirWatch`、「唯讀、不新增 channel」、待辦分頁版本判定是否受影響。
   - 分頁與橫幅是 UI／產品決策：列出門檻（300 / 100）、可關閉狀態存哪裡、三語字串，並評估與 CT 端開工提醒是否重複。
   - 效能：在本 repo 熱區量級（約 90 張）與 PR 宣稱的 2,000+ 張各估一次收益，沒有量測就寫「未量測」。
3. **#42 檢查**：版面改動是否影響 Dialog 規則（`ModalOverlay`、Esc、焦點）、各分頁內容與既有測試、小視窗高度。
4. **驗證**：每個 PR 在各自的暫存 worktree（`git fetch origin pull/<n>/head`）跑 `npm ci`（或 junction 到主 checkout 的 `node_modules`，結束移除）、`npm run typecheck`、`npm run typecheck:electron`、PR 新增與相關測試；#42 / #43 再跑 `npm run test:unit` 全套與 `npx vite build`（記數量，與 main 基線 702 檔比）。並記下每個 PR rebase 到目前 `main` 是否衝突（`git merge-tree --write-tree`）。結束後移除暫存 worktree。
5. **建議**：每個 PR（#43 逐功能塊）給「直接採用（rebase 後合併）/ 改寫後採用 / 延後 / 不採用」與理由、預估工單拆法與順序、風險；每個 PR 一份留言草稿（致謝、採用方式與差異；#44 說明已由 T1182 修正並隨 `0.8.5-pre.5` 發佈、若有補強則註明參考此 PR）。

## 驗收

- 回報區：〈#44 對照結論〉〈#43 功能塊與不變式檢查〉〈#42 檢查〉〈驗證結果〉〈建議與拆單〉〈留言草稿〉〈給 CT 塔台的摘要草稿（#43 的 *archive 提醒）〉。
- 沒有對 GitHub 做任何寫入；沒有改產品程式；暫存 worktree 已移除。

## 塔台補充（執行中 #1）

> 2026-12-27 18:37 (UTC+8)，CT 塔台 ADVISORY（BMad-Guide D1347 / D1349，CT 6.15.0 製作中、未發布）；範圍與驗收不變。

- CT 6.15.0 會自己提醒熱區過多（CT issue #3 就是這件事），定案如下：設定鍵 `archive_hint_threshold`（`_tower-config.yaml` 或全域 config，整數 0～10000，預設 300，0 = 關閉）；條件 = 熱區 `_ct-workorders/T*.md` 數 **>** 門檻，**且**歸檔候選（最終態＋超過 `archive_days`）≥ ⌈門檻÷3⌉（預設 100）；位置 = 塔台開工面板一行＋`*clear`／收工清單的非阻擋項；文字草案「📦 熱區已有 N 張工單，其中 M 張可歸檔；建議執行 *archive，減少掃描範圍與 token 消耗。」；不自動 `*archive`、不寫 `awaiting_user` / `user_actions` / `reminders` / `_tower-state.md`。
- 評估 #43 的功能塊 ⑤（`*archive` 提示橫幅）時請對照上面這套：PR 的條件（總數 ≥ 300、已結 ≥ 100，不看 `archive_days`、門檻寫死）與 CT 的差在哪裡；BAT 該不該做（同一件事兩邊各提醒一次的問題），要做的話怎麼和 CT 對齊（讀同一個 `archive_hint_threshold`／`archive_days`、同一套計數、文字一致，或只在 CT 沒提醒時才顯示）。建議寫進〈建議與拆單〉，〈給 CT 塔台的摘要草稿〉改成回應這份定案。

## 回報區

### 完成狀態

- **狀態**：DONE（研究；回報區七節齊全；沒有改產品程式、沒有對 GitHub 寫入、暫存 worktree 已移除）
- **session_id**：fcc887bc-dab4-4d77-b875-9d56f1e5cdf3
- **結論一句話**：#44 不合併，但 T1182 有一個真的缺口（主框架換頁在提交前取消、或換頁途中 renderer 當掉時，Electron 45 只送 `did-stop-loading`，hold 不放），建議參考 PR 的 `did-stop-loading` 防呆補一張小單；#43 拆開處理（③ 直接採用，① ② 改寫後採用，④ 延後，⑤ 不採用）；#42 直接採用。

### 落點檢查

- C-0 PASS：`repo` = `better-agent-terminal`，`basename(REPO_ROOT)` = `better-agent-terminal`。C-1 PASS（工單在 REPO_ROOT 之下）。C-3 不適用（`affects_files` 只有本工單）。C-2 不適用（沒有 `branch` 欄位；HEAD = `main`）。
- `BAT_WORKSPACE_ID` = `8f9f46c0-94d8-40b7-88b4-731e5fd88bbf`（只記錄）。`CT_MODE` = `yolo`、`CT_INTERACTIVE` = `0`、`CT_RUN_MODE` 未設定、`CT_HOME` 未設定（不是 worktree 派工）。

### #44 對照結論

**比對對象**：PR head `16f9e775`（base `38904037`，落後 main 14 個 commit）vs main 的 T1182（`0190df8c`，已在 `v0.8.5-pre.5`，以 `git merge-base --is-ancestor` 確認）。

| 項目 | PR #44 | main（T1182） |
|---|---|---|
| hold 開始 | `did-start-navigation`，`isMainFrame && !isSameDocument`（`reload-recovery-hold.ts` `onDidStartNavigation`） | 相同條件，純函式 `isPageLoadNavigation`（`electron/handlers/pty.ts:126`），接線 `electron/main.ts:2702-2715` |
| `did-start-loading` | 只記日誌 | 只記日誌（`electron/main.ts:2697-2699`） |
| `did-fail-load` | 看 `isMainFrame` | 看 `isMainFrame`（`electron/main.ts:2718-2724`） |
| `did-fail-provisional-load` | 沒有聽 | 有聽，同一個 `releaseFailedReload`（`electron/main.ts:2725`） |
| `did-stop-loading` | 有：`holding && !probing && !pendingRecovery && !isLoadingMainFrame()` → 放行 | **沒有** |
| probe 期間保護 | `beginFinishProbe()`（`did-finish-load` 第一個 `await` 之前）＋ `finally endFinishProbe()` | 沒有（也不需要，見下） |
| 結構 | 抽成 `electron/reload-recovery-hold.ts`，可單元測試 | 留在 `main.ts`，以 source guard 測接線（`electron/__tests__/recovery-reload-hold-iframe-t1182.test.ts`） |

**Electron 45.2.1 的事件來源（原始碼）**：`shell/browser/api/electron_api_web_contents.cc`（tag `v45.2.1`）
- `WebContents::DidFinishNavigation`：`if (!navigation_handle->HasCommitted()) return;` 在最前面，`did-fail-provisional-load` 只在「已提交的錯誤頁」（`IsErrorPage()`）那一支送出，`did-fail-load` 再排除 `ERR_ABORTED`。⇒ **沒有提交就被取消的換頁（`ERR_ABORTED`）兩個 fail 事件都不送**。`electron.d.ts` 說 `did-fail-provisional-load`「emitted when the load was cancelled (e.g. `window.stop()`)」，與 45.2.1 的原始碼不符。
- `DidStopLoading` → `did-stop-loading`：整棵 frame tree 停止載入時送出，renderer 中途死掉也會送（原始碼註解：「Loading also stops when a renderer dies mid-load」）。
- `DidFinishLoad` → `did-finish-load` 只給主框架（`is_main_frame`）。

**實測（Electron 45.2.1，本機 `node_modules/electron/dist/electron.exe`，隱藏視窗＋本機 HTTP server，腳本在 scratchpad，只觀察事件）**：

| 情境 | 第一次載入後的事件 | T1182 | PR #44 |
|---|---|---|---|
| S1 換頁未提交就 `stop()` | 只有 `did-stop-loading`（`isLoadingMainFrame=false`）；沒有任何 fail、沒有 `did-finish-load` | 🔴 **卡住**（`reloadHold` 一直是 true） | 放行 |
| S7 `reload()` 後未提交就 `stop()` | 同 S1 | 🔴 **卡住** | 放行 |
| S2 換頁中又換頁（導向後又導向） | 第二個 `did-start-navigation` → `did-finish-load` → `did-stop-loading`；第一個被取消的不送事件 | 放行（第二個的 `did-finish-load` 走 `if (reloadHold)` 那段） | 放行 |
| S3 iframe 載入 | `did-start-navigation main=false` → `did-stop-loading`；沒有 `did-start-loading`／`did-finish-load` 配對問題 | 不 hold | 不 hold |
| S4 主框架錯誤頁（`ERR_UNSAFE_PORT`） | `did-fail-provisional-load` → `did-fail-load` → `did-finish-load` → `did-stop-loading` | 放行 | 放行 |
| S5 已提交、onload 前 renderer 當掉 | `did-stop-loading` → `render-process-gone`；沒有 fail、沒有 finish | 🔴 卡到下一次 reload 完成 | 放行 |
| S6 未提交時 renderer 當掉 | 同 S5 | 🔴 卡到下一次 reload 完成 | 放行 |
| 一般 reload（S4 / S2 觀察到的順序） | `did-finish-load` 之後 1 ms 內就有 `did-stop-loading` | 沒聽 `did-stop-loading`，無影響 | 若沒有 probe 保護，會在 `await probeServerPtyCount` 期間提前放行 → PR 的 `beginFinishProbe` 是必要的 |

**回答任務 1 的三問**：
1. PR 的 `did-stop-loading` 涵蓋的情境（主框架換頁中止、`ERR_ABORTED`、使用者按停止、導向後又導向），T1182 **沒有全部涵蓋**：「導向後又導向」有涵蓋（靠下一次 `did-finish-load`）；「換頁未提交就中止／停止」與「換頁途中 renderer 當掉」沒有涵蓋。T1182 在 `main.ts:2716-2717` 的註解「a cancelled one (ERR_ABORTED: `did-fail-provisional-load` only) ends it too」在 Electron 45 不成立（只有已提交的錯誤頁才有 `did-fail-provisional-load`）。
   - 實際風險：BAT 的主視窗沒有呼叫 `webContents.stop()`（`main.ts` 只有 `remoteServer.stop()`），renderer 也沒有 `beforeunload`；`render-process-gone` 只記日誌（`main.ts:2403`）。所以會中的只有「View→Reload 途中 renderer 當掉」與日後新增的取消路徑；卡住後，使用者再做一次 View→Reload 就會放行（那次的 `did-finish-load` 走 `if (reloadHold)`）。嚴重度低於 BUG-288（BUG-288 是 iframe 每次都會中），但症狀相同（`RECOVERY_PENDING`、沒有提示）。
2. probe 期間被另一事件提前放行：在 main 現行程式**不會發生**。main 的放行點只有 `releaseFailedReload`（主框架的 `did-fail-load`／`did-fail-provisional-load`）與 `did-finish-load` 自己；probe 期間要有主框架 fail，必須另一個主框架換頁失敗（第二次 reload 失敗），而那次換頁開始時 `isCreateHeld()` 已是 true、不會再 hold。PR 的 probe 保護只是因為它加了 `did-stop-loading`（實測緊跟在 `did-finish-load` 後面送）才需要；如果補 `did-stop-loading`，就一定要一起補。
3. 結論：**T1182 需要補一點**。最小修改（可開單）：
   - `electron/main.ts` 第一個視窗：加 `let reloadProbing = false`；`did-finish-load` 在第一個 `await` 之前，`if (reloadHold) reloadProbing = true`；處理完（含 probe 丟例外）用 `finally` 設回 false。
   - 加 `win.webContents.on('did-stop-loading', …)`：`reloadHold && !reloadProbing && !pendingRecovery && !win.webContents.isLoadingMainFrame()` → `reloadHold = false`、`releaseCreates('reload stopped before finish')`。
   - 改正 `main.ts:2716-2717` 的註解與 `docs/agent-guide/recovery-create-hold.md`「reload 的 hold」一段：`did-fail-provisional-load` 只在提交錯誤頁時送；未提交的取消只有 `did-stop-loading`。保留 `did-fail-provisional-load` listener（無害，錯誤頁時與 `did-fail-load` 同時送，`releaseFailedReload` 冪等）。
   - 建議同時採用 PR 的抽法（`createReloadRecoveryHold` 純模組，配合既有的 `isPageLoadNavigation`），用 PR 的單元測試形狀；接線仍以 source guard 守。
   - 測試情境：① hold 後只收到 `did-stop-loading`（`isLoadingMainFrame=false`）→ 放行；② `isLoadingMainFrame=true` 的 `did-stop-loading` → 不放行；③ `did-finish-load` 開始 probe 後收到 `did-stop-loading` → 不放行，probe 結束才依 `pendingRecovery` 放行或保留；④ probe 丟例外 → 仍放行（`finally`）；⑤ 沒 hold 時的 iframe `did-stop-loading` → 不動作；⑥ 第二個換頁取代第一個 → 第二個 `did-finish-load` 才放行；⑦ T1182 的 source guard（`holdCreates('reload: probing` 只有一處、`did-start-loading` 不 hold）照舊。
   - 可選：Electron 實測腳本保留成 opt-in e2e（例 `e2e/t####-reload-hold-events.spec.ts`）守 Electron 升版時的事件順序。

### #43 功能塊與不變式檢查

PR head `0b862cf5`（15 檔 +916／−88；base `38904037`）。

| 功能塊 | 檔案（約行數） | 使用者價值 |
|---|---|---|
| ① 切換防殘影 | `ControlTowerPanel.tsx`：render 期間 `if (renderedFolder !== workspaceFolderPath)` 同步換成目標工作區快照或清空（`:352`，約 +40）、各 loader 寫回快照（約 +60）、`orderBaselineRef` 重設；`ct-read-cache.ts` 快照 API（`getWorkspacePanelSnapshot`／`setWorkspacePanelSnapshot`，約 +25） | 高：切換到還沒讀完的工作區時不再看到上一個工作區的工單（與 BUG-127 同類的誤導） |
| ② 共用快取＋去重 | `ct-read-cache.ts`（+185／−25：in-flight 去重 `:153`、LRU 池 8 個工作區 `:90`、`getSharedCtReadCache` `:284`、`clearSharedCtReadCache` `:309`）；`InboxDataSource.tsx`（+27／−15，改用共用快取 `:179`）；`InboxPanel.tsx`（+2，↻ 清池）；`ControlTowerPanel.tsx` `readCacheFor` `:393`、↻ `:929` | 中～高：回到看過的工作區時不重讀沒變的工單；指揮塔與待辦同時冷讀時每檔只讀一次 |
| ③ `fs:readdir` `withStats` | `electron/handlers/fs.ts`（+20／−2，`:306`、`:316` 並行 32）、`preload.ts`（+5／−3）、`electron.d.ts`（+1／−1）、`types/file.ts`（+8）、`ct-read-cache.ts` 的 `knownStamp(s)`／`stampsFromReaddirEntries`（約 +40）；測試 `electron/__tests__/fs-readdir-with-stats.test.ts`（+75） | 中：每輪重讀少 N 次 `fs:stat` IPC；遠端每次 stat 是一趟 WSS 往返，收益最大 |
| ④ 分頁渲染 | `ControlTowerPanel.tsx`（50／100／200，`localStorage` `bat-ct-orders-page-size` `:58`，約 +60）、三語各 2 鍵、`control-tower.css` +5 | 低～中：大量工單時 DOM 少；本 repo 95 張會從今天起變成 2 頁（行為改變） |
| ⑤ `*archive` 提示橫幅 | `src/lib/ct-archive-hint.ts`（+38，`:8` 300、`:10` 100、`:12` 狀態集、`:34` 條件）、`ControlTowerPanel.tsx` 橫幅（`:1100`、`:1295`，約 +17）、三語各 1 鍵、css +34 | 低：CT 6.15.0 會自己提醒（見塔台補充 #1） |
| 測試 | `src/components/__tests__/ct-workspace-switch-perf.test.tsx`（+265，涵蓋 ① ② ④ ⑤） | — |

**T1141 `CtReadCache` 規則逐條**（main：`docs/agent-guide/ct-tower-overview.md:286`、CLAUDE.md「指揮塔總覽」節）：
- stat 失敗／形狀不符／檔案不見 → 重讀：✅ 仍成立。`knownStamp` 經 `fileStampOf` 檢查形狀；readdir 沒帶 stats（舊 server）→ map 為空 → 照舊 `fs:stat`；readdir 之後才消失的檔 → `readFile` 失敗、不留。stamp 仍在讀取前取得（readdir 在讀之前）。
- 上次錯誤 → 重讀：✅（`keep` 為假即 `entries.delete`）。
- ↻ 一律全部重讀：✅ 指揮塔 ↻ 呼叫 `clearSharedCtReadCache(folder)`；待辦 ↻ 也清池並以無快取呼叫 `loadInboxFiles`。⚠️ 但 `clearSharedCtReadCache` 是**把整個槽刪掉**（`ct-read-cache.ts:319`），`InboxDataSource` 在 mount 時取得的快取物件（`:179`）就脫離了池：之後指揮塔拿新槽、待辦用舊物件，共用與去重就失效，直到待辦重新 mount。結果仍正確，但 ② 的效益在第一次 ↻ 後消失。應改成就地 `slot.cache.clear()`、刪掉快照。
- 只在記憶體：✅（模組層 Map，每個 renderer 一份）。
- 🔴 **規則改變**（需塔台決策，不是 PR 的錯）：T1141 文件寫「換工作區／面板隱藏／待辦資料來源卸載就清掉」，PR 刪掉了隱藏時的清除（main `ControlTowerPanel.tsx` 的 `if (!isVisible) readCacheRef.current?.cache.clear()`）與卸載時的 `cache.clear()`，改成跨工作區保留 8 個。正確性仍靠 stat 比對（mtime＋size 都相同才沿用），與畫面顯示時的風險相同；若採用要同步改 CLAUDE.md 與 docs 的規則文字。
- 🔴 **缺陷：去重把兩種不同形狀的結果交給對方**。指揮塔與待辦對同一路徑用同一個 kind：`_bug-tracker.md`／`_backlog.md` 都是 `'ct-file'`（`ControlTowerPanel.tsx:179`、`InboxDataSource.tsx:47`），熱區工單都是 `'order'`。成功結果形狀相同，但錯誤形狀不同：指揮塔要 `{ kind: 'error', error: CtReadError }`（物件，`ControlTowerPanel.tsx:115`），待辦是 `{ kind: 'error', error: string }`／`{ kind: 'error' }`（`InboxDataSource.tsx:59`）。新增的 in-flight 去重（`ct-read-cache.ts:153`，key 只有 generation＋kind＋path＋stamp）會在冷讀同時發生時（PR 測試 3 就是這個情境）把待辦的錯誤結果交給指揮塔 → `formatCtReadError` 拿到字串或 `undefined`，錯誤訊息會顯示錯（推論自程式碼，未實機重現）。另外指揮塔的 drift 遙測（`ctDrift.log`）寫在指揮塔自己的 load 裡，待辦先讀時指揮塔直接拿結果 → 那次變更的 drift 不送。修法：兩邊 kind 分開（犧牲跨元件去重），或抽出一個兩邊共用的讀檔＋解析函式、錯誤形狀統一、drift 移到 load 之外以「解析結果第一次產生」為準。

**跨工作區快取的鍵**：
- 鍵 = `toPathKey(folder)`（`ct-read-cache.ts:285`），而 `toPathKey` 一律轉小寫（`src/utils/filePathKey.ts:13`）。同一個視窗內，遠端 Linux／macOS 主機上大小寫不同的兩個工作區（`/home/x/Proj` 與 `/home/x/proj`）會共用同一個槽：快取 entry 的鍵是原始路徑，檔案內容不會混；但**快照會混**（切換時先顯示另一個工作區的快照，直到重讀完成），而且清一個會清到另一個。罕見，但改寫時應改用不轉小寫的鍵（或只在 Windows 主機轉小寫）。
- 不同視窗（遠端 profile 視窗、detached 視窗）：每個 BrowserWindow 是獨立 renderer、模組狀態各一份；proxied IPC 依視窗綁定的 profile 路由（CLAUDE.md「多 remote profile 同時連線」節）。所以同路徑不同主機不會互讀。`ensurePoolBinding`（`:250`）比對 `electronAPI.fs.readFile` 的函式參考，正式環境 preload 物件不變，實際只對測試有作用。

**`fs:readdir` `withStats`（proxied channel）**：
- 舊 bat-server：handler 只收 `dirPath`，多的參數被忽略 → 回傳沒有 `mtimeMs`／`size` → `stampsFromReaddirEntries` 回空 map → `CtReadCache` 照舊 `fs:stat`。✅ 有 fallback，畫面相同。
- 路徑轉換：`fs:readdir` 是 `'first-string'`（`electron/remote/path-aware-channels.ts:36`），只轉第一個字串參數，options 原樣；結果 `normalizePathsInResult` 只改 `path` 欄位、其他欄位保留（`:298`）。PR 測試第 3 項驗過 WSL 轉換。
- 路徑檢查：沿用 `isPathAllowed(dirPath)`；子項目的 `fs.stat` 跟 `fs:stat` handler（`fs.ts:331`，同樣跟隨 symlink）的範圍相同，只多回 mtime／size、不回內容。可接受。
- 併發：主機端 32 個並行 stat、每檔各自 `catch`（消失的檔不帶 stats）；整體例外仍回 `[]`。
- `HELPER_CHANNEL_ROLES`：`fs:*` 不在其中（`electron/remote/helper-capability.ts` 沒有 `fs:`），不受影響；`PROXIED_CHANNELS` 本來就有 `fs:readdir`（`electron/remote/protocol.ts:69`）。不新增 channel ✅。
- preload 只在有 options 時才多送參數，其他呼叫者送出的內容不變 ✅。

**其他不變式**：
- T1139 讀檔上限：`readCtFile`／`readOptional` 照舊帶 `CT_FILE_READ_LIMIT_BYTES`，PR 沒動 ✅。
- `acquireDirWatch`：沒動 ✅。「唯讀、不新增 channel」✅。
- 待辦版本判定（`inboxVerdict`）：`InboxPanel.tsx` 只多 ↻ 清池，判定路徑沒動 ✅。
- ① 的快照：切回看過的工作區時，先顯示上次離開時的快照（可能已過時），重讀完成後更正；`orderBaselineRef` 重設讓這次重讀不跳 toast。比 main 現況（顯示上一個工作區的資料）好，但與 T1141「有沒有快取畫面都相同」的字面不同，採用時要寫進 docs。render 期間呼叫 `getWorkspacePanelSnapshot` 會改動 LRU 順序（render 中有副作用），StrictMode 下無害。

**④ 分頁與 ⑤ 橫幅（UI／產品決策）**：
- ④：每頁 50（預設）／100／200，存 `localStorage` `bat-ct-orders-page-size`（全域，不分工作區）；超過 50 張才出現分頁列；篩選、封存切換、每頁張數改變 → 回第 1 頁。三語：`controlTower.ordersRange`、`controlTower.ordersPageSize`，按鈕沿用 `deliverables.*Page`。本 repo 熱區 95 張 → 採用後預設就變 2 頁，所有 > 50 張的使用者都會看到行為改變。決策頁（T1140）用的是「前 300 列＋顯示更多」，兩種分批方式並存不一致。
- ⑤：門檻寫死 300／100；可關閉狀態存在元件 state（`dismissedArchiveHints`，記憶體，以 `ctDirPath` 為鍵；切換後回來、reload 後會再出現）；三語 `controlTower.archiveHint`（zh-TW「熱區已有 {{total}} 張工單（其中 {{closed}} 張已結案），建議在塔台執行 *archive 歸檔舊工單，可加快讀取並減少 token 消耗。」）。
- ⑤ 對照 CT 6.15.0 定案（塔台補充 #1）：

| 項目 | PR #43 ⑤ | CT 6.15.0 |
|---|---|---|
| 門檻 | 寫死 300，`>=` | `archive_hint_threshold`（0～10000，預設 300，0 關閉），`>` |
| 第二條件 | 「已結」≥ 100（寫死） | 歸檔候選 ≥ ⌈門檻÷3⌉（預設 100） |
| 「已結／候選」定義 | 狀態 ∈ `DONE`／`FIXED`／`FAILED`／`ABANDONED`，**不看 `archive_days`** | 最終態＋超過 `archive_days` |
| 計數範圍 | BAT 解析得到的熱區工單（`isWorkOrderFile`，含 `LB-T…` 這類前綴） | 熱區 `_ct-workorders/T*.md` |
| 位置 | 指揮塔工單頁橫幅，可關閉（記憶體） | 塔台開工面板一行＋`*clear`／收工清單的非阻擋項 |
| 文字 | 見上 | 「📦 熱區已有 N 張工單，其中 M 張可歸檔；建議執行 *archive，減少掃描範圍與 token 消耗。」 |

  差異會讓兩邊數字不同（例：剛 DONE 的單 PR 算、CT 不算；`FIXED`／`FAILED` 在本專案 `_local-rules.md`〈歸檔原則〉不是歸檔最終態），使用者同時看到兩個不同的 M。CT 開工面板本來就會提醒，BAT 再提醒一次是重複。

**效能估計**（未量測 PR 本身；以下以 T1141 的實測表 `docs/agent-guide/ct-tower-overview.md:293` 外推，屬推論）：
- ③：T1141「沒有檔案變更」一輪 533 張 = 本機 12.8 ms（535 次 stat）、localhost WSS 14.8 ms。省掉的是這 N 次 stat IPC → 本機 95 張約省 2～3 ms、2,000 張約省 40～50 ms；真實遠端（RTT 數十 ms）每 8 個 stat 一趟往返，95 張約 12 趟、2,000 張約 250 趟，收益會到秒級。
- ②（切回看過的工作區）：main 現況是切換就丟快取 = 第一輪全讀（533 張 58.7 ms、9.57 MB）。本 repo 95 張約 10 ms、1.7 MB（外推）；2,000 張約 220 ms、36 MB（外推，遠端要傳輸這麼多），② 之後沒變就是 0。
- ④：DOM 卡片 95 → 50、2,000 → 50；render 時間未量測。
- 以上都沒有在 PR 分支上實測，採用前若要報收益，需要沿用 T1137 的合成工作區量一次。

### #42 檢查

PR head `42597218`（3 檔 +139／−10）。改動：`.settings-tabs` 移出 `.settings-content`，成為 `.settings-panel`（flex column、`overflow: hidden`、`max-height: 80vh`）的直接子元素；`.settings-header`／`.settings-tabs`／footer 加 `flex-shrink: 0`，`.settings-content` 加 `min-height: 0`；切分頁時 `contentRef.scrollTop = 0`。
- Dialog 規則：外層仍是 `ModalOverlay className="settings-overlay" onEscape={onClose}`（`SettingsPanel.tsx:452`），[X] 不變；tablist 仍在 Dialog 內，`takeDialogFocus`／`restoreDialogFocus` 與 Esc 統一處理不受影響 ✅。
- 共用 class：`.settings-content` 也用在 `AboutPanel.tsx:22`（多 `min-height: 0`，無害）；`.settings-tabs` 只有 SettingsPanel 用。
- 既有測試與 e2e：`settings-*.test.tsx` 不依賴巢狀；e2e 的選擇器 `.settings-tabs [role="tab"]`／`.settings-tabs button`（`e2e/pre5-acceptance.spec.ts:85`、`e2e/t1066-tower-new-conversation.spec.ts:331`、`e2e/t1115-acceptance-pre2-a.spec.ts:521`、`e2e/site-media.spec.ts:657`）不依賴巢狀，仍可用。`site-media.spec.ts` 產生的網站截圖會變（分頁列底色與位置），下次重拍時注意。
- 小視窗：高度很矮時 header、tabs、footer 固定，內容區縮到可為 0、可捲動，比原本（tabs 跟著捲走）好。寬度：面板 `width: 450px; max-width: 90vw`，按鈕改 `white-space: nowrap`，視窗寬度 < 約 500 px 時最後一個分頁可能被 `overflow: hidden` 切掉（原本會換行）；可考慮 `.settings-tabs { overflow-x: auto }`。未實機目測。
- 各分頁內容：只搬 tablist 位置，四個分頁的內容 JSX 沒動 ✅。

### 驗證結果

暫存 worktree：`<scratchpad>/wt/pr42|pr43|pr44`（`git worktree add --detach`，`-c core.longpaths=true`），`node_modules` 以 junction 指到主 checkout（PR base `38904037` 到 main 之間 `package.json`／`package-lock.json` 沒變）。

| 檢查 | #42 | #43 | #44 |
|---|---|---|---|
| `npm run typecheck` | exit 0 | exit 0 | exit 0 |
| `npm run typecheck:electron` | exit 0 | exit 0 | exit 0 |
| PR 新增／相關測試 | `settings-tabs-fixed.test.tsx` 3／3 | `fs-readdir-with-stats.test.ts`＋`ct-workspace-switch-perf.test.tsx` 8／8 | `reload-recovery-hold.test.ts`＋`recovery-create-hold.test.ts` 21／21 |
| `npm run test:unit` | 702 passed、2 skipped（704 檔）；12,337 tests passed、49 skipped | 703 passed、2 skipped（705 檔）；12,342 tests passed、49 skipped | 未跑（任務只要求 #42／#43） |
| `npx vite build` | exit 0 | exit 0 | 未跑 |
| 與目前 main 合併（`git merge-tree --write-tree`） | 無衝突 | 無衝突 | 🔴 **衝突**：`electron/main.ts`（與 T1182 改同一段） |

- 檔數對照：main 基線 702 檔；PR base 比 main 少 T1182 的 1 個測試檔（= 701），#42 +1 → 702、#43 +2 → 703，數字一致，沒有測試消失。
- 三個 PR 兩兩之間：#42×#43、#43×#44 `merge-tree` 無衝突。
- 收尾：junction 以 `rmdir` 只移除連結（主 checkout 的 `node_modules` 仍在）、三個 worktree 以 `git worktree remove --force` 移除（裡面有 build 產物）、`refs/ct-review/pr42|43|44` 已刪、`git worktree prune`；`git status --porcelain` 為空。附帶：測試透過 junction 在主 checkout 的 `node_modules/.vite/vitest/` 寫了快取（未追蹤、無害）。
- Electron 事件實測腳本（`<scratchpad>/nav-probe/main.js`）只開隱藏視窗、`userData` 指到 scratchpad，以 `env -u ELECTRON_RUN_AS_NODE` 執行。

### 建議與拆單

| PR／功能塊 | 建議 | 理由 |
|---|---|---|
| #44 | **改寫後採用（只取 `did-stop-loading` 防呆＋probe 保護＋純模組抽法），不合併 PR** | 主因已由 T1182 修好並發佈；PR 與 main 衝突；但 PR 補上的是 T1182 真的缺的一點（實測 S1／S5–S7） |
| #43 ③ `withStats` | **直接採用**（拆出單獨一張） | 向後相容、不新增 channel、遠端收益最大、測試已有 |
| #43 ① 切換防殘影 | **改寫後採用** | 價值高；先做不依賴快照的最小版（切換時同步清空＋loading），快照等 ② 修好再接 |
| #43 ② 共用快取＋去重 | **改寫後採用**（需塔台決策改 T1141 規則） | 有缺陷（錯誤形狀交叉、drift 漏送、↻ 後脫離池、小寫鍵快照混用），修好後才採用 |
| #43 ④ 分頁 | **延後**（交使用者決定） | 本 repo 95 張今天就會變 2 頁；與 T1140「顯示更多」不一致；建議若做就沿用「前 N 張＋顯示更多」（N 例 200～300） |
| #43 ⑤ 橫幅 | **不採用** | CT 6.15.0 自己提醒；PR 條件與 CT 定案不同（`archive_days`、狀態集、`>=`），兩邊各提醒一次而且數字不同。若日後要做，只能讀同一個 `archive_hint_threshold`／`archive_days`、同一套最終態與計數、同一句文字；但 BAT 無從得知「CT 這次有沒有提醒」，所以建議根本不做 |
| #42 | **直接採用**（cherry-pick PR commit，保留作者） | 無衝突、全套測試與 build 通過、不影響 Dialog 規則；附一個可選的小修 `.settings-tabs { overflow-x: auto }` |

**拆單與順序**（建議）：
1. **#42 採用**（S）：cherry-pick `42597218`，跑 `test:unit`＋`vite build`；可選加 `overflow-x: auto`；dev 實機目測四個分頁與窄視窗。
2. **reload hold 補強**（S，P3；參考 PR #44）：上面〈#44 對照結論〉第 3 點的最小修改＋7 個測試情境＋docs 更正；可同時採用 `createReloadRecoveryHold` 模組。
3. **`fs:readdir` `withStats`**（S；參考／採用 PR #43 ③）：`fs.ts`、preload、型別、`CtReadCache` 的 `knownStamp(s)`；指揮塔與待辦的熱區 readdir 帶 `{ withStats: true }`；舊 server fallback 測試；docs「重讀時跳過沒變的檔」補一段。
4. **切換防殘影最小版**（S～M；參考 PR #43 ①）：切換時同步清空並顯示 loading（不含快照）；測試沿用 PR 測試 1。
5. **跨工作區共用快取**（M；參考 PR #43 ②＋①的快照；先由塔台決策 T1141 規則改成「跨工作區保留 N 個」）：修四個缺陷（kind／錯誤形狀與 drift、就地 clear、大小寫鍵、規則文字），再接快照；以 T1137 合成工作區實測一次收益。
6. ④ 等使用者決定；⑤ 不開單。
- 風險：② 動到 T1141 的規則文字與兩個元件的生命週期，是這批裡回歸風險最高的一張；③ 動到 proxied channel 的參數（向後相容已確認）；#44 補強只加一個 listener，但要守住 probe 保護，否則會在每次正常 reload 提前放行。

### 留言草稿

（對外動作由塔台交使用者決定；以下不含帳號名稱。）

**#44**
> 感謝你詳細的根因分析與日誌！這個問題（iframe 的 `did-start-loading` 讓 reload hold 一直不放，造成 `RECOVERY_PENDING`）我們也在同一天遇到，已在 main 以 T1182 修正（hold 改在主框架換頁的 `did-start-navigation` 才開始、只看主框架的失敗），並隨 `v0.8.5-pre.5` 發佈，所以這個 PR 會與 main 衝突。
> 你加的 `did-stop-loading` 防呆很有價值：我們在 Electron 45.2.1 實測，主框架換頁在提交前被取消、或換頁途中 renderer 當掉時，只會送 `did-stop-loading`，`did-fail-provisional-load` 不會送，T1182 在這兩種情況仍會卡住。我們會參考這個 PR 的做法（`did-stop-loading` 放行＋probe 期間保護、抽成可測試的模組）另外補上，commit 會註明參考 #44。這個 PR 先關閉，再次感謝！

**#43**
> 感謝這個完整的效能 PR 與測試！我們逐塊評估後的處理方式：
> - `fs:readdir` 的 `{ withStats }`：會直接採用（舊 bat-server 忽略參數、照舊 `fs:stat` 的 fallback 我們也確認過）。
> - 切換工作區防殘影：會採用，先做切換時同步清空的版本。
> - 跨工作區共用快取與去重：方向我們認同，但發現兩個需要先處理的地方——指揮塔與待辦分頁用同一個快取 kind 讀 `_bug-tracker.md`／`_backlog.md`／工單，兩邊錯誤結果的形狀不同，in-flight 去重會把待辦的錯誤結果交給指揮塔（錯誤訊息顯示錯、drift 遙測漏送）；另外 ↻ 會刪掉整個快取槽，讓待辦分頁拿著的快取脫離共用池；`toPathKey` 轉小寫在大小寫敏感的遠端主機上可能讓兩個工作區共用快照。我們會參考你的實作改寫後採用。
> - 工單列表分頁：會改變目前多數使用者的畫面（超過 50 張就分頁），先交由維護者決定，暫不採用。
> - `*archive` 提示：Control Tower 下一版會在塔台開工面板自己提醒（可設定門檻，並看 `archive_days`），BAT 不再另外提醒，避免兩邊各提醒一次、數字不同。
> 相關 commit 會註明參考 #43。這個 PR 先關閉，再次感謝！

**#42**
> 感謝修正！設定視窗的分頁列固定、切分頁時捲回頂端都很實用。我們確認過 Dialog 的 Esc、焦點規則不受影響，全套單元測試與 build 也都通過，會直接採用這個 commit（保留作者資訊）。再次感謝！

（實際採用方式定案後依結果調整用詞；#42 若是 cherry-pick 而非 merge，PR 會在採用後關閉。）

### 給 CT 塔台的摘要草稿（#43 的 *archive 提醒）

> BAT 塔台收到 CT 6.15.0 `archive_hint_threshold` 定案（D1347／D1349）。BAT 端評估外部 PR #43 的 `*archive` 提示橫幅後，**建議不採用**，由 CT 開工面板負責提醒，BAT 不重複提醒。PR 與定案的差異：門檻寫死 300 且用 `>=`（定案可設定、用 `>`、0 關閉）；第二條件是「狀態 ∈ DONE／FIXED／FAILED／ABANDONED 的張數 ≥ 100」，不看 `archive_days`（定案是最終態＋超過 `archive_days`，≥ ⌈門檻÷3⌉）；計數用 BAT 能解析的所有熱區工單檔（含 `XX-T…` 前綴），定案是 `_ct-workorders/T*.md`。兩邊同時顯示時 M 會不同。
> 請 CT 端確認兩點，供 BAT 日後如需顯示同一數字時對齊（目前不需要動作）：① 工單的「最終態」清單（本專案 `_local-rules.md`〈歸檔原則〉是 DONE／CLOSED／WONTFIX／DROPPED，`FIXED`／`FAILED`／`ABANDONED` 是否算）；② 計算「超過 `archive_days`」用哪個時間（`completed_at`、`updated_at` 或檔案 mtime）。BAT 不寫任何 CT 檔、不自動 `*archive`。

### 遭遇問題

- `electron.d.ts` 對 `did-fail-provisional-load` 的說明（「load was cancelled (e.g. `window.stop()`)」）與 Electron 45.2.1 原始碼及實測不符；T1182 依文件寫的註解因此有誤（已列進 #44 建議）。
- 第一次跑實測腳本時，關掉最後一個視窗讓 app 依預設結束，S2 之後沒跑到；加 `window-all-closed` 空 handler 後重跑完整 7 個情境。

### 互動紀錄

- [18:38] 📥 塔台補充（執行中 #1）於〈驗證前〉讀到（同時收到塔台跨 session 提醒重讀）→ ⑤ 改對照 CT 6.15.0 `archive_hint_threshold` 定案，寫進〈#43 功能塊與不變式檢查〉〈建議與拆單〉；〈給 CT 塔台的摘要草稿〉改成回應定案。範圍與驗收不變。
- 註：PR 的 typecheck／測試在這次讀取前已在背景開始（不受補充內容影響）。

### Commit

- 只 commit 本工單檔：開工 `e5763d1c`（`chore: T1183 start (ct)`）；收工 commit 見本工單的最後一個 commit（`chore: T1183 closeout … (ct)`）。沒有產品 commit、沒有 push。

## 塔台收單補記（2026-12-27 18:46 (UTC+8)，D1100）

- 核對：收工 `451bbee5` 只改本工單檔；主 checkout 乾淨；暫存 worktree 與 `refs/ct-review/*` 已清；沒有對 GitHub 寫入。七節齊全。
- 塔台採信：#44 指出 T1182 的真實缺口（主框架換頁未提交就取消、換頁途中 renderer 當掉 → Electron 45.2.1 只送 `did-stop-loading`），附 Electron 原始碼與實測 S1～S7；已補記進 BUG-288。#43 ② 的去重缺陷屬推論（未實機重現），採用前修。
- 下一步交使用者：採用範圍 U-281、PR 留言與關閉 U-282。

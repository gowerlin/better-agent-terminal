---
schema_version: 1
schema_kind: workorder
id: T1183
title: "研究：評估 GitHub PR #42（設定分頁列固定）、#43（指揮塔切換工作區效能）、#44（reload hold 只在主框架換頁，與 BUG-288 同根因）"
type: research
status: IN_PROGRESS
repo: better-agent-terminal
priority: P2
sizing: M
created_at: "2026-12-27T18:34:00+08:00"
updated_at: "2026-12-27T18:33:59+08:00"
started_at: "2026-12-27T18:33:59+08:00"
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

（Worker 填寫）

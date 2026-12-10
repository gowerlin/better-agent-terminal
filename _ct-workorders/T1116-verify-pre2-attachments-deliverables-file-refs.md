---
schema_version: 1
schema_kind: workorder
id: T1116
title: "v0.8.3-pre.2 自動驗收 B：塔台訊息 📎 與「僅含檔案」（T1110）、產出文件兩個畫面（T1113）、檔案參考中文路徑與 Markdown 連結（T1108）"
type: verification
status: IN_PROGRESS
repo: better-agent-terminal
priority: P2
sizing: M
isolation: worktree
created_at: "2026-12-11T01:07:11+08:00"
started_at: "2026-12-11T01:09:05+08:00"
updated_at: "2026-12-11T01:09:05+08:00"
depends_on: []
related:
  - "使用者指示（U-198：A，D871，2026-12-11）：v0.8.3-pre.2 新畫面比照 T1104 / T1105 安排安裝版自動驗收"
  - "T1110（`towerCardRefsToCheck` / `towerCardAttachments`，📎 徽章與 chip、「僅含檔案」篩選、收合預覽去 Markdown）；T1113（PLAN-075，待辦分頁「📦 產出文件」＋指揮塔「📦 產出」頁籤，`docs/agent-guide/deliverables.md`〈畫面〉〈已閱〉〈給 CT P3 聯合驗收的 BAT 端步驟〉）；T1108（`docs/agent-guide/tower-inbox.md`「Markdown 連結與中文路徑段（T1108）」）"
  - "可沿用的 e2e：`e2e/t1105-acceptance-pre1-b.spec.ts`（契約 2 狀態檔、待辦分頁、側欄寬度拖曳、對比與溢出量測）、`e2e/t0913-tower-inbox-integration.spec.ts`、`e2e/fixtures/electron-isolation.ts`（`BAT_E2E_EXECUTABLE` 跑安裝版）、`e2e/fixtures/fake-line-editor.mjs`；CT 範例工單 fixture `src/types/__tests__/fixtures/ct-deliverables-v6100/`"
affects_files:
  - e2e/t1116-acceptance-pre2-b.spec.ts
  - e2e/fixtures/
  - _ct-workorders/T1116-verify-pre2-attachments-deliverables-file-refs.md
renew_count: 0
worker_question_timeout: 30
interaction:
  mode_hint: yolo
  interactive: false
  intervention_type: context-dependent
memory_overrides:
  - "🔴 只新增或相加式擴充測試（新 spec、`e2e/fixtures/` 相加）；既有案例與 fixture 行為不變。不改產品程式（`src/`、`electron/`、`scripts/`、`build/`）。發現產品問題 → 不修，回報區列證據，由塔台開 BUG。"
  - "🔴 受測對象是已安裝的 `v0.8.3-pre.2`：`BAT_E2E_EXECUTABLE=C:/Program Files/BetterAgentTerminal/BetterAgentTerminal.exe`，一律隔離實例（`--runtime=e2e-*`）。開工先確認 exe 版號是 `0.8.3-pre.2`；不是或 Playwright 無法啟動安裝版時改跑 worktree 的 source build（`main` 與 tag `v0.8.3-pre.2` 產品碼相同，只差文件），回報區註明。"
  - "🔴 測試工作區、狀態檔、工單檔都建在 temp，不寫本 repo 的 `_ct-workorders/`。`shell.openPath` / `showItemInFolder` 若會被觸發，在測試端換成記錄器，不真的開外部程式。"
  - "🔴 截圖不 commit：存到 `%TEMP%/bat-t1116-shots/`（結束後保留給塔台看，回報區列完整絕對路徑）；其他 temp 目錄結束後刪除。不碰使用者正在用的 BAT 與設定；不用真的 API 金鑰。"
  - "🔴 不 push、不觸發 GitHub workflow。yolo：問題依 ct-exec § Questions For Tower 問塔台，不問使用者。做不出來的案例寫原因、標 SKIP，不卡整單；任一案例 FAIL 仍寫 `DONE`，在回報區標 FAIL。T1115 可能同時在另一個 worktree 跑隔離 e2e：失敗先單獨重跑一次再判 FAIL，回報區記重跑結果。"
---

# T1116 — v0.8.3-pre.2 自動驗收 B：📎、產出文件、檔案參考

## 背景

`v0.8.3-pre.2` 已發佈並安裝在本機（D866）。這版有幾個畫面沒有實機看過（U-198：A）。本單處理待辦分頁與指揮塔的畫面類項目：可量測的部分寫成斷言，觀感交塔台看截圖。點提醒拉到前面、檔案預覽開檔在 T1115。

## 任務

worktree 內 `npm ci`（跑 source build 時另 `npx vite build`），然後新增 `e2e/t1116-acceptance-pre2-b.spec.ts`。隔離實例的工作區放契約 2 `_tower-state.md`（同 t1105），並放下列各項需要的檔案。

1. **塔台訊息 📎 與「僅含檔案」**（T1110）
   - 讓契約 2 塔台產生幾張回合訊息卡（作法同既有 tower-cards e2e，例如以 `terminal:report-hook` 的 `stop` 帶 `last_assistant_message`；或照 t0913 用 fake-line-editor 的塔台）：一張只有純文字、一張內文提到 2 個存在的檔（其中一個中文路徑）、一張提到 1 個不存在的檔、一張含 Markdown 格式（粗體、清單、程式碼）。
   - A1：有檔的卡片顯示 📎 徽章與檔案數，展開後 chip 可點，點了切到「檔案」頁籤並選取該檔（`openFileInFilesTab`）；不存在的檔沒有 chip。
   - A2：「僅含檔案」篩選只留有 📎 的卡；取消後全部回來。
   - A3：收合預覽沒有 Markdown 符號（`**`、`` ` ``、`- `），展開內文照舊。
   - A4：右側欄 280px 與 500px 各截一張；徽章與 chip 不溢出（`scrollWidth <= clientWidth`）。
2. **產出文件兩個畫面**（T1113；照 `docs/agent-guide/deliverables.md`〈給 CT P3 聯合驗收的 BAT 端步驟〉，CT 端寫入改成直接在 temp 工單 frontmatter 放 `deliverables`）
   - D1 待辦分頁：一張熱區工單有 2 份存在的產出（一份 `docs/…`、一份 `_ct-workorders/research/…`）→「📦 產出文件」區兩張卡、標題「2 未閱」、待辦分頁標題數字不變；點檔名開到「檔案」頁籤，該卡變已閱。
   - D2 指揮塔「📦 產出」頁籤：搜尋、分類篩選、依時間 / 依分類、▸ 詳細（路徑、摘要、工單、大小、時間）；本機視窗有「以系統程式開啟」（放一份 `.xlsx`）與「開啟所在資料夾」（點了只斷言記錄器收到的路徑）。
   - D3 覆寫：覆寫其中一份（`mtimeMs` 變大），再讓 `_ct-workorders/` 有變更或按 ↻ → 該卡回到未閱。
   - D4 系列：同 `series` 另一張工單產出新檔名 → 收成一組、🕒2；「開啟此版」開舊檔，預覽上方有舊版橫幅，「切換到最新版」開新檔。
   - D5 歸檔：工單搬到 `_archive/workorders/` → 待辦區消失；指揮塔勾「含歸檔」後仍在（灰階）。
   - D6 舊工單與格式錯誤：沒有 `deliverables` 的工單 → 待辦分頁沒有本區、區塊順序不變；`../x.md`、`_ct-workorders/T….md` → 一行「格式不符或路徑不允許，已略過」。
   - D7 已閱跨重開：關閉隔離實例後以同一個 runtime 重開（若 fixture 會刪 userData 就跳過並寫原因）→ 已閱仍在。
   - 待辦區與指揮塔頁籤各截一張（280px / 500px 與工作區分頁）。
3. **檔案參考中文路徑與 Markdown 連結**（T1108）
   - 狀態檔 `awaiting_user` 的 `summary` 與塔台訊息卡內文放：句中中文路徑段（例 `docs/中文資料夾/說明.md`）、路徑後直接接中文（例 `見 docs/a.md的說明`）、Markdown `[說明](docs/a.md)`、`[說明](file:///<temp 工作區>/docs/a.md)`、指向不存在檔的 Markdown 連結。
   - L1：存在的都成連結；Markdown 連結只顯示「說明」、`title` 是相對路徑；不存在的保留原文、不是連結；路徑後接中文時連結停在副檔名。
   - L2：點連結切到「檔案」頁籤並選取該檔。
4. commit 新增的 spec 到 `ct/T1116`。

## 驗收

- T1110、T1113、T1108 各一行結論：`PASS`（附案例與次數）、`FAIL`（附證據）、`SKIP — 無法自動驗收`（附原因）；D1～D7 逐列寫出。
- 回報區寫明受測的是安裝版還是 source build、版號；截圖清單（完整絕對路徑）；版面上看到但不屬驗收範圍的問題列在〈觀察〉。
- 不改產品程式；既有案例與 fixture 行為不變；沒有動到使用者的 BAT 與設定；結束後沒有殘留程序與 temp 目錄（截圖目錄除外）。

---

## 回報區

（Worker 填寫）

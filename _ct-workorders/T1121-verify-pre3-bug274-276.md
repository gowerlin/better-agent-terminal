---
schema_version: 1
schema_kind: workorder
id: T1121
title: "v0.8.3-pre.3 安裝版自動驗收：BUG-274（待辦分頁窄側欄區塊標題）、BUG-275（開檔確認對話框語言）、BUG-276（開檔路徑分隔符）"
type: verification
status: IN_PROGRESS
repo: better-agent-terminal
priority: P2
sizing: M
isolation: worktree
created_at: "2026-12-11T02:16:44+08:00"
started_at: "2026-12-11T02:17:39+08:00"
updated_at: "2026-12-11T02:17:39+08:00"
depends_on: []
related:
  - "使用者指示（第一百六十一 session，2026-12-11）：選建議 1，比照 T1115 / T1116 以安裝版跑 spec 驗收 BUG-274～276"
  - "BUG-274 → T1118（`src/styles/inbox.css` `.inbox-section-head`，`e2e/t1116-acceptance-pre2-b.spec.ts` 已相加標題一行斷言）；BUG-275 → T1119（`readUiLanguageSync()` → `resolveUiLanguage`，`e2e/t1115-acceptance-pre2-a.spec.ts` F2 已相加語言斷言）；BUG-276 → T1120（`joinRoot`，`src/lib/inbox-file-refs.ts`，`e2e/t1116-acceptance-pre2-b.spec.ts` D2 已相加分隔符斷言）"
  - "上一輪：T1115 / T1116（`v0.8.3-pre.2` 安裝版，全 PASS）；回歸參考 `e2e/t1105-acceptance-pre1-b.spec.ts`（右側欄 220 / 280 / 500px）"
affects_files:
  - e2e/t1121-acceptance-pre3.spec.ts
  - _ct-workorders/T1121-verify-pre3-bug274-276.md
renew_count: 0
worker_question_timeout: 30
interaction:
  mode_hint: yolo
  interactive: false
  intervention_type: context-dependent
memory_overrides:
  - "🔴 受測對象是已安裝的 `v0.8.3-pre.3`：`BAT_E2E_EXECUTABLE=C:/Program Files/BetterAgentTerminal/BetterAgentTerminal.exe`，一律隔離實例（`--runtime=e2e-*`）。塔台已確認 exe FileVersion 與 `resources/package.json` 都是 `0.8.3-pre.3`；開工再確認一次，不是或 Playwright 無法啟動安裝版時改跑 worktree 的 source build（`main` 與 tag `v0.8.3-pre.3` 產品碼相同），回報區註明。"
  - "🔴 不改產品程式（`src/`、`electron/`、`scripts/`、`build/`），不改既有 spec 與 `e2e/fixtures/` 的既有行為。發現產品問題 → 不修，回報區列證據，由塔台開 BUG。只有任務 4 的可選案例可以新增 `e2e/t1121-acceptance-pre3.spec.ts`。"
  - "🔴 不真的開外部程式：沿用 T1115 / T1116 的作法，在隔離實例主行程記憶體把 `shell.openPath` / `shell.openExternal` / `shell.showItemInFolder` / `dialog.showMessageBox` 換成記錄器。不碰使用者正在用的 BAT 與設定；不用真的 API 金鑰。"
  - "🔴 截圖不 commit：存到 `%TEMP%/bat-t1121-shots/`（保留給塔台，回報區列完整絕對路徑）；其他 temp 目錄結束後刪除。不 push、不觸發 GitHub workflow。"
  - "🔴 yolo：問題依 ct-exec § Questions For Tower 問塔台，不問使用者。做不出來的案例寫原因、標 SKIP；任一案例 FAIL 仍寫 `DONE`，在回報區標 FAIL。失敗先單獨重跑一次再判 FAIL，回報區記重跑結果。"
---

# T1121 — v0.8.3-pre.3 安裝版自動驗收：BUG-274 / 275 / 276

## 背景

`v0.8.3-pre.3` 已發佈並安裝在本機（D886）。這版修了 T1115 / T1116 在 `pre.2` 驗收時發現的三張 BUG：

- **BUG-274**（T1118）：右側欄 280px 時，待辦分頁「💬 塔台訊息」「📦 產出文件」區塊標題被右側按鈕擠成一字一行。修正後標題保持一行，按鈕不夠放時換到下一行靠右，整行放不下才 `…` 截斷（有 `title` 全文）。
- **BUG-275**（T1119）：settings.json 沒有 `language` 時，含巨集 Office／執行檔的開檔確認對話框是英文，介面卻是繁中。修正後主行程對話框語言與介面相同（沒存語言 → zh-TW，不看系統語系）；離開確認、遠端 profile 失敗對話框也改用同一套規則。
- **BUG-276**（T1120）：指揮塔「📦 產出」的「以系統程式開啟」「開啟所在資料夾」送給 `shell:open-path` 的路徑混用 `\` 與 `/`。修正後 Windows 磁碟根目錄以 `\` 書寫時，相對段也換成 `\`；同一修正也涵蓋待辦分頁連結。

修正單都以 source build 跑過 spec，還沒有用安裝版跑過。三張修正單在 spec 已經相加了對應斷言（見 frontmatter `related`），本單用安裝版再跑一次。

## 任務

worktree 內 `npm ci`（只有改跑 source build 時才另外跑 `npx vite build`），然後以安裝版跑：

1. **BUG-274**：`e2e/t1116-acceptance-pre2-b.spec.ts`（含 T1118 相加的標題一行斷言），以及回歸 `e2e/t1105-acceptance-pre1-b.spec.ts` 兩個 test（220 / 280 / 500px）。截 280px 與 500px 的「💬 塔台訊息」「📦 產出文件」區塊，和 pre.2 的截圖 `%TEMP%\bat-t1116-shots\a4-cards-files-only-right-280.png`、`d-inbox-deliverables-right-280.png` 對照（若還在）。
2. **BUG-276**：同一支 `t1116` spec 的 D2（記錄器收到的路徑）。回報區逐列寫出記錄器收到的原文路徑（工作區根目錄可寫成 `<tmp>`），確認分隔符一致。
3. **BUG-275**：`e2e/t1115-acceptance-pre2-a.spec.ts` 的 T1109 test（含 T1119 相加的語言斷言）。隔離實例的 settings.json 沒有 `language`；回報區寫出確認對話框的 `title` / `message` / `buttons` 原文，並截一張真實原生對話框（比照 T1115 以 AbortSignal 關閉）。另外完整跑一次同檔的 T1107 / T1112 test（約 2 分鐘）當回歸。
4. **BUG-275 其他呼叫點（可選）**：若容易做，新增 `e2e/t1121-acceptance-pre3.spec.ts`，在沒有 `language` 的隔離實例：
   - E1：以 `shell:open-path` 開一個測試用的 `.bat` 或 `.exe`（最小內容、不會真的執行，記錄器自動回「取消」）→ 執行檔確認對話框的文字是繁中，取消後開檔 0 次。
   - E2：settings.json 存 `language: "en"` 再開一次 → 對話框是英文（確認存過的語言照用）。
   - 離開確認、遠端 profile 失敗對話框做不到就 SKIP 並寫原因。
   - 有新增 spec 才 commit 到 `ct/T1121`；沒有就不需要產品 commit。

## 驗收

- BUG-274、BUG-275、BUG-276 各一行結論：`PASS`（附案例與次數）、`FAIL`（附證據）、`SKIP — 無法自動驗收`（附原因）。
- T1105 / T1115 T1107 回歸結果各一行。
- 回報區寫明受測的是安裝版還是 source build、版號，並附截圖清單（完整絕對路徑）。
- 不改產品程式；既有 spec 與 fixture 沒改；沒有動到使用者的 BAT 與設定；沒有真的開啟外部程式；結束後沒有殘留程序與 temp 目錄。

---

## 回報區

（Worker 填寫）

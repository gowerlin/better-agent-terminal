---
schema_version: 1
schema_kind: workorder
id: T1124
title: "v0.8.3-pre.4 安裝版自動驗收：BUG-277（舊式遠端 profile 失敗說明）＋驗收 spec 讀安裝版版號（T1122）"
type: verification
status: IN_PROGRESS
repo: better-agent-terminal
priority: P3
sizing: S
isolation: worktree
created_at: "2026-12-11T03:19:46+08:00"
started_at: "2026-12-11T03:20:25+08:00"
updated_at: "2026-12-11T03:20:25+08:00"
depends_on: []
related:
  - "使用者已安裝 `v0.8.3-pre.4`（第一百六十一 session）；比照 T1121 以安裝版驗收"
  - "BUG-277 → T1123（`legacy: true` → 三語 `legacy` 說明；`e2e/t1121-acceptance-pre3.spec.ts` E4 / E2-remote 會記錄對話框原文，但 E4 只斷言標題、按鈕與 message 含 label）"
  - "T1122：`e2e/fixtures/installed-version.ts`（`BAT_E2E_EXPECT_VERSION` → 安裝版 `resources/package.json`），`t1116` 的版號斷言改讀安裝版"
affects_files:
  - e2e/t1124-acceptance-pre4.spec.ts
  - _ct-workorders/T1124-verify-pre4-bug277.md
renew_count: 0
worker_question_timeout: 30
interaction:
  mode_hint: yolo
  interactive: false
  intervention_type: context-dependent
memory_overrides:
  - "🔴 受測對象是已安裝的 `v0.8.3-pre.4`：`BAT_E2E_EXECUTABLE=C:/Program Files/BetterAgentTerminal/BetterAgentTerminal.exe`，一律隔離實例（`--runtime=e2e-*`）。塔台已確認 exe FileVersion 與 `resources/package.json` 都是 `0.8.3-pre.4`；開工再確認一次，不是就停下回報，不改跑 source build。"
  - "🔴 不改產品程式（`src/`、`electron/`、`scripts/`、`build/`），不改既有 spec 與 `e2e/fixtures/` 的既有行為。發現產品問題 → 不修，回報區列證據，由塔台開 BUG。只有任務 2 可以新增 `e2e/t1124-acceptance-pre4.spec.ts`。"
  - "🔴 不真的開外部程式、不真的連遠端：沿用 T1121 的記錄器作法（`shell.*` / `dialog.showMessageBox` 在隔離實例主行程換成記錄器）；遠端 profile 指向 127.0.0.1 已關閉的埠，結束時刪除。不碰使用者正在用的 BAT 與設定；不用真的 API 金鑰。"
  - "🔴 截圖不 commit：存到 `%TEMP%/bat-t1124-shots/`（保留給塔台，回報區列完整絕對路徑）；其他 temp 目錄結束後刪除。不 push、不觸發 GitHub workflow。"
  - "🔴 yolo：問題依 ct-exec § Questions For Tower 問塔台，不問使用者。做不出來的案例寫原因、標 SKIP；任一案例 FAIL 仍寫 `DONE`，在回報區標 FAIL。失敗先單獨重跑一次再判 FAIL，回報區記重跑結果。"
---

# T1124 — v0.8.3-pre.4 安裝版自動驗收：BUG-277

## 背景

`v0.8.3-pre.4` 已發佈並安裝在本機（D895）。這版只修了 BUG-277：遠端 profile 是舊版配對、沒有記錄伺服器指紋時，BAT 會為了安全拒絕連線，但對話框原本沿用「可以連到遠端伺服器，但其憑證指紋或存取權杖遭拒」的說明，與實際不符。T1123 改成專屬的三語說明，用 source build 跑過 `t1121` spec，還沒有用安裝版跑過。

## 任務

worktree 內 `npm ci`（不需要 `npx vite build`，受測的是安裝版），然後以安裝版：

1. **BUG-277**：跑 `e2e/t1121-acceptance-pre3.spec.ts`。回報區逐條寫出 E4（沒存語言 → zh-TW）與 E2-remote（`language: "en"`）的對話框 `title` / `message` / `detail` / `buttons` 原文，對照 T1123 回報區〈舊式 profile 失敗對話框原文〉；確認 detail 不再出現「可以連到…遭拒」／“is reachable … was rejected”。其他案例（E0～E3、E2、E2-quit）當回歸，各寫結果。
2. **把 detail 斷言補成自動化**：`t1121` 的 E4 刻意沒有斷言 detail（那時要對 pre.3 跑）。新增 `e2e/t1124-acceptance-pre4.spec.ts`：沒有釘選指紋的遠端 profile、沒存語言與存 `en` 各一次，斷言 detail 等於新的 `legacy` 說明（可 import 產品的字串函式或直接寫期望字串，擇一並在回報區說明），且不含舊的 trust 說明。照 T1122 的 `e2e/fixtures/installed-version.ts` 檢查受測版號。commit 到 `ct/T1124`。
3. **T1122 回歸**：以安裝版跑 `e2e/t1116-acceptance-pre2-b.spec.ts` 一次，版號斷言應讀到 `0.8.3-pre.4` 並通過（T1121 時這行是唯一紅字）；其他結果照實寫。

## 驗收

- BUG-277 一行結論：`PASS`（附案例與次數）、`FAIL`（附證據）、`SKIP`（附原因）；E4 / E2-remote 三欄原文。
- T1122 回歸一行結論；`t1121` 其他案例與 `t1124` 新 spec 的結果。
- 回報區寫明受測版號、截圖清單（完整絕對路徑）、`base_sha` / `validated_sha` / `head_sha`。
- 不改產品程式；既有 spec 與 fixture 沒改；沒有動到使用者的 BAT 與設定；沒有真的開啟外部程式或連到遠端；結束後沒有殘留程序與 temp 目錄。

---

## 回報區

（Worker 填寫）

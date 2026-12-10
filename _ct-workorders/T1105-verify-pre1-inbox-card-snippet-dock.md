---
schema_version: 1
schema_kind: workorder
id: T1105
title: "v0.8.3-pre.1 自動驗收 B：待辦分頁已送出卡片版面（T1102）、snippet 面板停靠側欄（PR #35 / T1095）"
type: verification
status: IN_PROGRESS
repo: better-agent-terminal
priority: P2
sizing: M
isolation: worktree
created_at: "2026-12-10T22:35:25+08:00"
started_at: "2026-12-10T22:36:56+08:00"
updated_at: "2026-12-10T22:36:56+08:00"
depends_on: []
related:
  - "使用者指示（D845，2026-12-10）：v0.8.3-pre.1 已安裝，安排自動化實機驗收（A-42）"
  - "T1102（PR #34 方案 C，已送出項目自動收合成精簡卡片，D826 / D833）；T1095 回報區〈#35 實機驗收〉四個步驟"
  - "可沿用的 e2e：`e2e/t0913-tower-inbox-integration.spec.ts`（待辦分頁、契約 2 清單與回答）、`e2e/fixtures/electron-isolation.ts`（`BAT_E2E_EXECUTABLE` 跑安裝版）；設計文件 `docs/agent-guide/tower-inbox.md`「已送出（T0942）」"
affects_files:
  - e2e/t1105-acceptance-pre1-b.spec.ts
  - e2e/fixtures/
  - _ct-workorders/T1105-verify-pre1-inbox-card-snippet-dock.md
renew_count: 0
worker_question_timeout: 30
interaction:
  mode_hint: yolo
  interactive: false
  intervention_type: context-dependent
memory_overrides:
  - "🔴 只新增或相加式擴充測試（新 spec、`e2e/fixtures/` 相加）；既有案例與 fixture 行為不變。不改產品程式（`src/`、`electron/`、`scripts/`、`build/`）。發現產品問題 → 不修，回報區列證據，由塔台開 BUG。"
  - "🔴 受測對象是已安裝的 `v0.8.3-pre.1`：`BAT_E2E_EXECUTABLE=C:/Program Files/BetterAgentTerminal/BetterAgentTerminal.exe`，一律隔離實例（`--runtime=e2e-*`）。開工先確認 exe 版號是 `0.8.3-pre.1`；安裝版無法由 Playwright 啟動時改跑 worktree 的 source build（`main` 與 tag `v0.8.3-pre.1` 產品碼相同，只差文件），回報區註明。"
  - "🔴 截圖不 commit：存到 `%TEMP%/bat-t1105-shots/`（結束後保留給塔台看，回報區列完整絕對路徑）；其他 temp 目錄結束後刪除。不碰使用者正在用的 BAT 與設定；不用真的 API 金鑰。"
  - "🔴 不 push、不觸發 GitHub workflow。yolo：問題依 ct-exec § Questions For Tower 問塔台，不問使用者。做不出來的案例寫原因、標 SKIP，不卡整單；任一案例 FAIL 仍寫 `DONE`，在回報區標 FAIL。T1104 可能同時在另一個 worktree 跑隔離 e2e：失敗先單獨重跑一次再判 FAIL，回報區記重跑結果。"
---

# T1105 — v0.8.3-pre.1 自動驗收 B：已送出卡片版面、snippet 停靠側欄

## 背景

`v0.8.3-pre.1` 已發佈並安裝在本機（D844）。A-42 的四個實機項目中，本單處理兩個版面類項目（原工單寫「AI 無法可靠判斷版面感受」）：改成可量測的斷言＋截圖，最後的觀感由塔台看截圖判斷。

## 任務

worktree 內 `npm ci`（跑 source build 時另 `npx vite build`），然後新增 `e2e/t1105-acceptance-pre1-b.spec.ts`：

1. **待辦分頁已送出卡片**（T1102）：隔離實例的工作區放契約 2 `_tower-state.md`（同 t0913 的作法），`awaiting_user` 至少 3 題（含一般選項、多選 `multi`、自由回答）、`user_actions` 至少 2 項。
   - S1：送出其中 2 題與 1 項 → 這些列收合成精簡卡片（膠囊「✓ 已送出 · HH:MM」、「回答：…」、「修改 / 重送 ▾」），未送出的列不變；展開 / 收合切換正常；失敗的送出不收合（可用沒有塔台的情況製造）。
   - S2：深色、淺色兩種主題各截一張待辦分頁（多題並列：已送出卡片與未送出列相鄰）。以 `getComputedStyle` 量膠囊文字、「回答：」文字、色條對背景的對比值（WCAG 公式），文字 < 4.5 或色條 < 3 記為「對比偏低」並附數值（不算 FAIL，交塔台判斷）。
   - S3：卡片在側欄寬度窄（約 280px）與寬（約 600px）時不溢出（`scrollWidth <= clientWidth`），長回答文字會截斷或換行、`title` 有完整整行。
2. **snippet 面板停靠側欄**（PR #35，T1095〈#35 實機驗收〉四步）
   - P1 / P2：snippet 面板停靠到右側欄、再到左側欄；各把側欄調到 > 280px（例如 500px）與 < 280px（例如 220px）：面板寬度 = 側欄內容寬度（±2px、不留空白）、沒有水平溢出、標題列按鈕與清單可見（`boundingBox` 在側欄內）。
   - P3：停靠在側欄時外框只有一條（量 wrapper 與面板的 border，不應兩層都有可見邊框）。
   - P4：停靠回工作區分頁 → 填滿分頁。
   - 每個狀態各截一張圖。側欄寬度若只能由拖曳改，用 Playwright 拖曳分隔線；若有存檔設定可用，寫在回報區用了哪種方式。
3. commit 新增的 spec 到 `ct/T1105`。

## 驗收

- T1102 卡片、#35 停靠各一行結論：`PASS`（附案例與次數）、`FAIL`（附證據）、`SKIP — 無法自動驗收`（附原因）；對比數值表與截圖清單（完整絕對路徑）。
- 回報區寫明受測的是安裝版還是 source build、版號。
- 不改產品程式；既有案例與 fixture 行為不變；沒有動到使用者的 BAT 與設定。

---

## 回報區

> 由 Worker 填寫。

---
schema_version: 1
schema_kind: plan
id: PLAN-067
title: "每週日誌清查：每週檢查一次 BAT 日誌、程序記憶體與測試穩定度，找出問題並提出改善計畫；塔台開工時超過一週沒清查就提示"
status: IN_PROGRESS
priority: medium
created_at: "2026-11-25T01:11:21+08:00"
updated_at: "2027-01-02T15:03:15+08:00"
review_interval_days: 7
last_review_at: "2027-01-02T15:02:44+08:00"
last_review_workorder: T1201
links:
  source: "使用者 2026-11-25 第一百三十 session `*plan`；D323"
  related: [T0892, BUG-216, BUG-217, BUG-218]
---

# PLAN-067 — 每週日誌清查

## 元資料

- **標題**：每週日誌清查（日誌、記憶體、測試穩定度 → 問題與改善計畫）
- **狀態**：IN_PROGRESS（常態運作的計畫；沒有完成日，停用時改 DROPPED）
- **優先級**：🟡 Medium
- **類型**：維運
- **建立時間**：2026-11-25 01:11 (UTC+8)

## 動機

T0892（2026-11-25）第一次檢查 `v0.8.0-pre.1` 的日誌，就找到 BUG-216（大型剪貼簿圖片卡住主行程）、BUG-217（指揮塔總覽日誌重複且含原文）兩個既有問題，以及 CT 端的 frontmatter 問題（HANDOVER，CT T0549）。這些問題平常不會有人看到。使用者要求定時檢查：每週一次，檢查 log，發現問題並提出改善計畫。

## 運作方式

### 觸發（塔台開工時）

- 塔台每次開工讀本檔 frontmatter `last_review_at`；距今 **≥ `review_interval_days`（7）天**，就在開工面板加一行提示：
  `⏰ 日誌清查已 N 天未做（上次 <日期>，<工單>）—— 要開這週的清查工單嗎？`
- 只提示、不自動派工；使用者同意後才開單。使用者說略過，本 session 不再提示（不改 `last_review_at`）。
- 規則寫在 `_local-rules.md`〈每週日誌清查（PLAN-067）〉。

### 清查工單（每週一張研究型工單）

以 T0892 為範本（`_ct-workorders/T0892-research-v080-pre1-log-review.md`，`memory_overrides` 照抄後改下列幾點）：

| 項目 | 內容 |
|---|---|
| 範圍 | 上次 `last_review_at` 之後的 `%APPDATA%\BetterAgentTerminal\Logs\debug-*.log`、`bat-scripts.log`（含輪替出的 `bat-scripts-*.log`）、`Crashes\` 新 dump；BAT 程序樹記憶體唯讀取樣（主行程、renderer、GPU、Terminal Server / holder）；可選：最近一週 GitHub Actions 的失敗紀錄（`gh run list -R gowerlin/better-agent-terminal --status failure`，唯讀） |
| 判定 | 每類錯誤 / 警告給：預期（附依據）／既有問題／新問題；附次數、第一次與最後一次時間、模組 tag |
| 產出 | 回報區〈調查結論〉＋〈改善計畫〉：每個問題的建議（開 BUG / 開 PLAN / 再觀察 / 補日誌），依影響排序 |
| 唯讀 | 只寫自己的工單檔；不干擾使用者正在用的 BAT；隱私規則同 T0892（不貼權杖、env、PTY 內容、對話、家目錄、真名） |
| 派工 | 不需 worktree 隔離；`--mode yolo --no-interactive` |

### 下次清查加查（一次性，查完從這裡刪掉）

- **`[notify-hold] reminder clicked … front=`**（A-43 略過改觀察，D876，2026-12-11）：`v0.8.3-pre.2` 起使用者實際點草稿提醒系統通知的紀錄。列出每筆 `front=` 值與次數；`restored` / `focused` 正常，`disabled` 只應在 Settings 關閉該開關時出現；點擊後沒有這一行、或 `front=` 是其他值（例如失敗）→ 列為問題。一週內沒有點過就寫「無資料」，留到下一次。（T1179：無資料，本期沒有草稿提醒，續留；T1201：提醒 1 次但沒人點，無資料，續留）
- **記憶體同條件取樣**（T1201〈改善計畫〉3）：BAT 已連續執行 ≥ 18 小時、分頁 ≥ 10 時取樣主行程 handle 與 renderer，與 T1179（18.5 h、14 分頁、handle 1,840）及 T1201 基準（剛啟動、3–4 分頁、handle 約 1,095）比較；條件不符就寫「條件不符」，續留。
- **BUG-282 / reload hold / `[renderer-unresponsive]` / BUG-290 補送**（T1201 無資料）：有現場紀錄就判讀，沒有就寫「無資料」，續留。

### 收單後（塔台）

1. 依〈改善計畫〉開 BUG / PLAN（使用者裁示要不要修、何時修）。
2. 更新本檔 frontmatter `last_review_at`（= 清查工單 `completed_at`）、`last_review_workorder`、`updated_at`，並在下方〈清查紀錄〉加一列。

## 清查紀錄

| 日期 | 工單 | 範圍 | 結論摘要 | 後續 |
|---|---|---|---|---|
| 2026-11-25 | T0892 | `v0.8.0-pre.1` 安裝後（2026-11-24 03:35 起）的日誌與記憶體 | 沒有 `v0.8.x` 回歸；兩個既有問題 | BUG-216（T0893 / T0895）、BUG-217（T0894）、CT HANDOVER（CT T0549） |
| 2026-12-03 | T1042 | 2026-11-25 之後（debug 日誌只覆蓋 11-30 06:53 起）的日誌、記憶體、CI 失敗 | 沒有新功能回歸；4 次升級全部接回 holder；BUG-216 / 217 確認已修；記憶體與 T0892 同量級。既有行為：Windows 關機後 agent 分頁無法一鍵恢復、升級空檔 helper 連線失敗、debug 日誌保留不到一週，另 2 項小修 | U-126（要開哪些 BUG / PLAN，使用者裁示） |
| 2026-12-10 | T1087 | 2026-12-03 之後的日誌（12-01 起全部保留，無缺口）、記憶體、CI 失敗 | 新功能紀錄正常；6 次升級全部接回 holder；9 次關機都寫出結束紀錄，但 4 次 Terminal Server 先死、recovery 清掉 session id（12 個分頁只能用 `--resume` 選單）；claude Worker 派到新資料夾停在信任提示 1 次；helper 連線重試沒有日誌；T1042 的 5 項改善 4 項確認生效 | U-175（要開哪些 BUG / PLAN，使用者裁示） |
| 2026-12-18 | T1138 | 2026-12-10 19:51 之後的日誌（無缺口）、T1092 一週記憶體 CSV、CI 失敗 | 7 次升級全部接回 holder；4 次關機都寫出結束紀錄；BUG-271 修正實機生效；停頓診斷 0 筆；CI 18 run 0 失敗；主行程記憶體斜率 0.38 MB/小時（未達門檻），renderer 隨分頁數成長（再觀察）；新小問題 2 個＋BUG-271 剩餘缺口＋日誌降噪 | BUG-271 CLOSED（D942）；後續單交 U-227；取樣排程已移除，目錄因多一個空的 `.sonar` 未刪（U-228） |
| 2026-12-25 | T1179 | 2026-12-18 09:48 之後的日誌（無缺口）、記憶體唯讀取樣 3 次、CI 失敗 | 新問題 0；11 次安裝（10 升級＋1 同版重裝）全部接回 holder；3 次關機＋1 次開機時間判斷都列出 agent 分頁；CT BUG-011 PASS（分界前後 `ask-invalid-input` / `no-message` 都 0）；BUG-282 無資料（沒有一鍵恢復）；T1142 兩項生效；CI 24 run 0 失敗；`sk-ant-` / `batcap.` 0；BUG-273 第一次有停頓資料（Windows renderer 1.2 s / 2.8 s）；日誌量 6.9 MB / 天（helper 連線＋縮圖 75%，新增 `[ct-read-cache]` 5.8%）；主行程 handle 1,840 再觀察 | 改善計畫 1（降噪）、4（啟動記版本）交 U-277；3 轉 CT |
| 2027-01-02 | T1201 | 2026-12-24 20:14Z 之後的日誌（無缺口）、記憶體唯讀取樣 2 次（剛重開）、CI 失敗與取消 | T1180 三項降噪全生效（6.9 → 1.1 MB / 天，每 hook −70～77%）、啟動 `version=` 14 / 14；3 次升級全接回 holder；ERROR / WARN 都是 BUG-288 / 289 原始事件；系統硬重開 1 次，開機時間判斷正確列出 6 個 agent 分頁；`--notify-id` 漏帶 0；CI 最終 0 失敗（取消 6 次都是 macOS runner）；BUG-282 無資料；新問題候選 1（低）：12-25 兩次疑似 claude 信任提示但 T1097 沒記錄；BUG-273 +1（renderer 4.05 s） | 改善計畫 1～4 交 U-301；BUG-273 已補資料 |

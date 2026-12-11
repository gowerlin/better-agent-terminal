---
schema_version: 1
schema_kind: bug
id: BUG-278
title: "契約 2 塔台輸入框其實是空的，BAT 卻判定有草稿而扣住 Worker 通知（選單內自由回答、評分調查單鍵），要使用者按 Enter 才放行"
status: CLOSED
severity: medium
reproducibility: "常見：塔台的 AskUserQuestion 選單用中文打自由回答並送出後；或用數字鍵回答 claude 的「How is Claude doing this session?」評分調查後"
created_at: "2026-12-12T02:12:51+08:00"
updated_at: "2026-12-12T03:24:09+08:00"
impact:
  - notify-hold
  - tower
links:
  discovered_in: "使用者回報：專案E 塔台的 Worker 幾乎每次都卡住、要到塔台按一下 Enter（2026-12-12，第一百六十三 session 讀 BAT 日誌判定）；U-210：A（D898）"
  related: [T1125, BUG-270, BUG-227, T1088, T0940, T0964]
---
# BUG-278 — 空的塔台輸入框被當成有草稿，Worker 通知卡在待送

| 欄位 | 內容 |
|------|------|
| 嚴重度 | 🟡 medium（通知沒有遺失，但 Worker 回報 / 提問要等使用者按 Enter 才進塔台，看起來像 Worker 卡住） |
| 可重現 | 常見（見下方兩種情境） |
| **狀態** | 🚫 CLOSED（`v0.8.3-pre.5` 使用者實機驗收 A-45 PASS（D908）） |
| 回報者 | 使用者（專案E 塔台） |

## 現象

- 預期：塔台輸入框是空的時，Worker 的 `T#### 完成` / `T#### 提問` 照常送進塔台並開始新回合。
- 實際：BAT 以為輸入框有字（`[notify-hold] … reason=draft`），把通知扣住，直到使用者在空的輸入框按 Enter（日誌 `draft cleared … keys: enter×1`）才放行。

## 日誌判讀（BAT `0.8.3-pre.4`，`debug-20261211-152051.log`，時間為 UTC）

先排除的部分：

- Worker 的 Enter 共 40 次，33 次在 3 秒內讓塔台開始新回合；7 次送到時塔台正在跑回合，claude 把它併進同一回合處理（提問都在該回合內答覆，T0029 / T0032 的完成在 26～27 秒內收單）。Enter 這條路沒有掉。
- 提問通道（`--ask` / `--answer`）22 題，答覆都在塔台回答的同一秒送到 Worker。

誤判的兩種情境：

1. **選單內的自由回答被當成草稿**（扣住 96 s、103 s）：
   - 17:46:34 `blocked reason=question`（AskUserQuestion 選單）→ 17:47:00 `cleared (mouse press)`（選單仍開著）→ 17:47:11 `draft set cause=printable bytes=5 (during prompt)`（在選單的自由回答欄打中文）→ 使用者送出選單答案，塔台回合繼續、17:48:07 回合結束。
   - 草稿沒有被清掉 → 17:48:05 T0035 提問 `held reason=draft`，90 s 提醒，17:49:48 使用者按 Enter 才放行（`heldFor=103s`）。
   - 17:26:59 同樣模式（`bytes=3 (during prompt)`）→ 17:31:11 T0036 完成被扣 96 s。
2. **評分調查的單鍵被當成草稿**（扣住 39 s）：
   - 17:57:56 塔台回合結束 → 17:57:58 `single-key prompt shown legend=rating` → 17:58:04 `draft set cause=printable bytes=1`（使用者按數字鍵回答調查；T0940 案 B 應判為不進輸入框，但沒有）。
   - 18:02:00 T0035 完成 `held reason=draft` → 18:02:39 使用者只按 Enter（`keys: enter×1`，`draftAge=275s`）才放行；這個 Enter 沒有觸發 `user-prompt-submit`，可見輸入框確實是空的。
   - 未查明為何 `answersSingleKeyPrompt` 沒有成立（推測：按鍵前的點擊 / 焦點回報寫入先 `take()` 掉調查紀錄；日誌沒有記這類寫入）。

其他扣住（使用者真的在打字、`reading` 往上捲）屬正常保護，不在本單範圍。

## 處置

- 2026-12-12 02:12 開單並 → FIXING：修正單 T1125（U-210：A，D898）。使用者另要求：卡住時畫面要明顯標示、可一鍵回報「我沒在輸入」並寫日誌檢查點。
- 2026-12-12 02:17 使用者追加：切換分頁 / 工作區、聚焦輸入區而沒有打字，不得算成輸入 → T1125 執行中補充 #1（D899）。
- 2026-12-12 02:22 使用者追加：打字後又清空輸入框，也要算沒有輸入 → T1125 執行中補充 #2（D900；併入 BUG-270 延後項）。
- 2026-12-12 02:28 使用者追加：清空後等連續 5 秒沒有輸入才放行，不是一空即送 → T1125 執行中補充 #3（D901）。
- 2026-12-12 02:49 → FIXED：T1125 `382ea098`（`ct/T1125`，D902）。
  - 情境 1：選單關閉時清掉在選單裡設起的草稿。
  - 情境 2：滑鼠按下不再消耗調查紀錄；全形 / AZERTY 數字也認得。
  - 新增：卡住橫條與縮圖 ⏸、「我沒在輸入」寫 `CHECKPOINT false-draft`、焦點 / 滑鼠 / 終端回報不算輸入、Backspace / Delete / Ctrl+U / Esc Esc 清空後等 5 s 無輸入才放行。
- **驗收**（實機，CLOSED 依據）：
  - ① 選單內中文自由回答送出後，Worker 回報不被扣。
  - ② 用（全形）數字回答評分調查、或先點分頁再按數字，Worker 回報不被扣。
  - ③ 打字後 Backspace 刪光，5 秒後 Worker 回報送出。
  - ④ 按「我沒在輸入」後，日誌有 `CHECKPOINT false-draft`。
- 2026-12-12 03:14 隨 `v0.8.3-pre.5` 發佈（`main` `f54564f0`，D907）。
- 2026-12-12 03:24 → CLOSED：使用者安裝 `v0.8.3-pre.5` 後完成實機驗收 A-45（上列 4 項，D908）。週清查繼續搜 `CHECKPOINT false-draft` / `single-key not answer`，看有沒有其他誤判來源。

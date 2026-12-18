---
schema_version: 1
schema_kind: plan
id: PLAN-077
title: "評估放寬 BAT 讀檔上限 512 KiB（CT 決策日誌索引與大小預算的結構性衝突，跨專案 HANDOVER）"
status: DONE
priority: medium
created_at: "2026-12-18T09:34:55+0800"
plan_type:
  - architecture
links:
  source: "專案A 塔台 HANDOVER（2026-12-15，該專案 commit `dada787dd`）＋ CT 塔台（BMad-Guide）訊息（CT D1210）；使用者 2026-12-18「讀檔上限 開 PLAN 和研究工單」；D939"
  related: [T1137, T0708, BUG-172]
---

# PLAN-077 — 評估放寬 BAT 讀檔上限 512 KiB

## 元資料

- **標題**：評估放寬 BAT 讀檔上限 512 KiB
- **狀態**：DONE（`v0.8.4-pre.1` 發佈、CT 6.11.0 聯合驗收 PASS，D964）
- **優先級**：🟡 Medium（兩個發起方都說不急）
- **類型**：架構調整（評估）
- **建立時間**：2026-12-18 09:34 (UTC+8)

## 動機

CT 有兩條規則互相拉扯：

1. `decision-log-system.md` § 收斂：熱檔 `_decision-log.md` 的索引表要保留全部決策（含已搬到封存檔的），BAT 的決策清單才完整。
2. `memory-protocol.md` § BAT 塔台面板讀取契約 › 大小預算：BAT 讀檔上限 524,288 bytes（512 KiB），超過就整檔讀不到；CT 預算 400 KB。

索引表只會變大，總有一天光是索引就超過預算，收斂就失效了。實測（2026-12-15）：

| 專案 | `_decision-log.md` | 其中索引 |
|---|---|---|
| 專案A（收斂後） | 319,596 B | 220,476 B／1,274 列 |
| BMad-Guide | 356,565 B | 209,513 B／1,209 列 |

專案A 估計索引每天增加 6～10 KB，約 20～30 個工作天後光是索引就超過 400 KB。

## 選項（取自 HANDOVER）

| | 做法 | 誰要改 |
|---|---|---|
| A | 已封存決策的索引列截短（只能延後） | CT |
| B | BAT 讀檔上限提高（例：4 MiB），CT 預算同比例放寬 | BAT＋CT |
| C | 索引分層：封存範圍的索引列搬進 `_archive/decisions/*.md`，BAT 依決策日誌 frontmatter `archive:` 清單需要時再讀 | BAT＋CT |
| D | B＋A | BAT＋CT |

專案A 建議 B；CT 等 BAT 評估後交使用者定 B／C／D，再改 CT 的兩節規則。

## 要 BAT 回答的事（兩個塔台合併）

1. 讀檔上限能否放寬、放寬到多少；決策頁、總覽頁幾千列時的解析與顯示效能，要不要分頁或延後載入。
2. 若不放寬，BAT 能不能依 frontmatter `archive:` 清單讀封存檔裡的索引（選項 C）。
3. 放寬時，同一個讀檔函式的其他熱檔（`_tower-state.md`、工單）是否一起放寬。

## 塔台已知（未分析程式，只是定位）

- 上限在 `electron/handlers/fs.ts` 的 `fs:readFile`（`stat.size > 512 * 1024` → `{ error: 'File too large', size }`），T0708 / BUG-172 讓指揮塔把它顯示成錯誤而不是空清單。
- 這個 channel 不只指揮塔用：`FileTree.tsx`（檔案頁籤）、`ControlTowerPanel.tsx`、`InboxDataSource.tsx` 都經它；遠端視窗經 proxied channel 由 bat-server 回答，所以舊版 bat-server 的上限不會跟著變。
- `ct-config.ts` 另有自己的上限（`MAX_CT_CONFIG_FILE_BYTES`），不在本題範圍，但研究時要確認。

## 研究工單 T1137（D939）

唯讀盤點＋worktree 內 PoC（合成大檔量測解析與顯示），不改產品程式、不改 CT 規則。產出交塔台，塔台回覆 CT 塔台與 專案A 塔台。

## 狀態

- 2026-12-18 09:34（D939）建立，**IN_PROGRESS**：使用者「讀檔上限 開 PLAN 和研究工單」；開研究單 **T1137**（`--isolation worktree`，分支 `ct/T1137`）。
- 2026-12-18 09:50（D941）T1137 DONE：讀檔與解析不是瓶頸（4 MiB：IPC 15 ms、解析 ≤ 7 ms、localhost WSS 31 ms），瓶頸是決策頁每列都畫（1 萬列切頁 263 ms、清空搜尋 429 ms）。建議 B：`fs:readFile` 加呼叫者上限參數、只對 CT 檔放寬到 4 MiB（W1）＋ `bat_whoami` 回報 `ctReadLimitBytes`（W2）＋決策頁分批顯示（W3）；CT 預算 3 MiB 只在 BAT 回報上限時採用；不做 C。等 U-225 / U-226 / U-227。PoC `0acf6d17` 在分支 `ct/T1137`（worktree 保留）。
- 2026-12-18 10:07（D943～D945）U-225：A（4 MiB／CT 預算 3 MiB）、U-226：A（`ctReadLimitBytes` 只給已宣告塔台）、U-227：A、B → 實作 T1139（W1＋W2）、T1140（W3＋W4）、T1141（W5，等 T1139）。CT 已採 B（CT D1213）。
- 2026-12-18 10:18（D951）T1139 DONE（W1＋W2，`ct/T1139` `0ec8667b`）；等 T1140 後同批合併，再派 T1141。
- 2026-12-18 10:23（D952）T1140 DONE（W3＋W4，`ct/T1140` `8da520cd`；1 萬列切頁 7.7 ms）；合併工單 T1145 派工；T1141 等 T1145 合進 main 後派。
- 2026-12-18 10:29（D954）T1139 / T1140 經 T1145 ff 進 main `dda1c453`；T1141 派工。
- 2026-12-18 10:44（D955）T1141 DONE（W5，`ct/T1141` `ff540dea`），等 U-230 合併。
- 2026-12-18 11:17（D956～D960）T1141 合進 main；`v0.8.4-pre.1` 發佈，含 W1～W5；等 CT 6.11.0 聯合驗收 J1～J10 後結案。
- 2026-12-18 14:20（D961～D964）**DONE**：CT 6.11.0-pre.1 × BAT 0.8.4-pre.1 聯合驗收（CT T0669）全部 PASS（CT D1221 / D1223）：J1～J3、J5～J7、J9、J10 由 CT 以模擬 `bat_whoami` 驗，真塔台分頁實機帶 `ctReadLimitBytes: 4194304`；J4 使用者在 BAT 實機 PASS（A-47，D963）；J8 以程式與測試證據回覆（U-233：B，D962），CT 列為已知未驗。CT 6.11.0 定稿（CT T0670）文件寫「BAT 0.8.4-pre.1 以上」，正式發布後 CT 再通知。PoC 分支 `ct/T1137` 與 worktree 仍保留（舊歷史，不得 push）。

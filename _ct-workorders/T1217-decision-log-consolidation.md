---
schema_version: 1
schema_kind: workorder
id: T1217
title: "決策日誌收斂（CT 6.16.0 § 收斂）：D861 起的詳細紀錄搬到 `_archive/decisions/`，熱檔回到約 200 KB"
type: docs
status: PENDING
repo: better-agent-terminal
project: "_decision-log.md"
priority: P2
sizing: S
credit: api
api_max_budget_usd: 3.92
created_at: "2027-01-02T19:20:31+08:00"
depends_on: []
related:
  - "D1188（開單）；CT 6.16.0 起塔台讀取預算 `_decision-log.md` 400 KB，收斂前 552,031 bytes（138%）"
  - "前四次收斂：`_archive/decisions/_decision-log-D001-D185.md`、`-D186-D425.md`、`-D426-D620.md`、`-D621-D860.md`（格式照這四檔）"
affects_files:
  - _ct-workorders/_decision-log.md
  - _ct-workorders/_archive/decisions/_decision-log-D861-*.md
  - _ct-workorders/T1217-decision-log-consolidation.md
renew_count: 0
worker_question_timeout: 0
interaction:
  mode_hint: yolo
  interactive: false
  intervention_type: fire-and-forget
memory_overrides:
  - "✅ 「Worker 不改塔台私有檔」→ 本工單變更為：**本單授權**修改 `_ct-workorders/_decision-log.md` 與新增 `_ct-workorders/_archive/decisions/_decision-log-D861-D<迄>.md`（CT `decision-log-system.md` § 收斂：「也可以開工單給 Worker（工單要寫明可改 `_decision-log.md` 與 `_archive/decisions/`）」）。其他塔台私有檔（`_tower-state.md`、`_learnings.md`、`_bug-tracker.md`、`_backlog.md`）仍不得改。"
  - "🔴 規則唯一來源：control-tower skill `references/decision-log-system.md` § 收斂（第 1～7 點）與 § 與 `*sync` 的關係 › 格式驗證，照做、不自創。詳細紀錄**原文**搬移（不摘要、不改字、位元組相同）；索引表**一列都不動**（不刪、不縮、不搬；索引封存是 CT 6.17.0 的規則，尚未定稿，本單不做）；舊的四個封存檔不改。"
  - "🔴 危害規則逐字留在熱檔：詳細紀錄裡有標 🔴 的規則，或記錄危害（資料遺失、誤刪、外洩、誤送的操作）與對應禁令的決策，不搬、整段留在熱檔；只是一般「不得」字樣的不算；**拿不準就留**。留下的每一筆在回報區列出 ID 與一句理由。"
  - "🔴 搬移用腳本：Python 以 `python -X utf8 -I -B` 執行、以二進位讀寫（保留 LF / CRLF 與結尾換行），腳本放自己的 scratchpad（沒有 scratchpad 時放 `%TEMP%/ct-T1217/`，收尾刪除），不放 repo；不用 heredoc。不要用 Read 工具整檔讀 `_decision-log.md`（約 552 KB）：以腳本與 Grep 找標題、🔴 與危害關鍵字，只讀需要判斷的段落。"
  - "🔴 API 額度 Worker（`CT_RUN_MODE=print`）：不啟動背景子代理、不用 Workflow；yolo 不得問使用者；公開 repo（D176）：不寫家目錄路徑、真名、權杖。Git：只 commit affects_files（熱檔與封存檔同一個 commit，`docs: consolidate decision log D861-D<迄> (ct)`）；不 push。"
---

# T1217 — 決策日誌收斂

## 元資料
- **工單編號**：T1217
- **任務名稱**：決策日誌收斂（D861 起）
- **狀態**：PENDING
- **建立時間**：2027-01-02 19:20 (UTC+8)
- **開始時間**：（Worker 填）
- **完成時間**：（Worker 填）
- **intervention_type**：fire-and-forget
- **affects_files**：見 frontmatter

## 工作量預估
- **預估規模**：小（機械搬移＋🔴 判斷）
- **Context Window 風險**：低（不要整檔讀）
- **降級策略**：🔴 判斷做不完 → 只搬確定不含 🔴 / 危害的範圍，其餘留熱檔，回報 PARTIAL 並列出沒判斷的 ID

## 輸入上下文

- `_ct-workorders/_decision-log.md` 收斂前 552,031 bytes（D1188 寫入後略多）；索引表 1,141 列約 181 KB；熱檔詳細紀錄 357 筆（最舊的從 D861 附近開始，熱檔中另有前幾次收斂留下的 🔴 紀錄）。
- 生效預算：BAT 回報 `ctReadLimitBytes` 4 MiB，但 CT 6.16.0 塔台讀取預算 400 KB 較小 → 目標收斂後熱檔約 **200 KB**。
- 索引表本身（約 181 KB）已超過 200 KB 的一半 → 照 § 收斂 第 2 點〈邊界〉：範圍往新的方向延伸，**可延伸到最新的決策**（含 D1188），直到熱檔 ≤ 約 200 KB，或只剩 🔴 / 危害紀錄為止。做不到 200 KB 時照該點記錄現況（收斂後 bytes、索引表 bytes）並寫出提示句。
- 範圍起點 `D861`（上次封存到 D860）。封存檔名 `_ct-workorders/_archive/decisions/_decision-log-D861-D<迄>.md`（照前四檔命名，例 `_decision-log-D861-D1188.md`）；開頭兩行照 § 收斂 第 3 點；其後照原順序（倒序）放詳細紀錄。
- 熱檔 `## 封存` 段追加一條（格式照現有四條：範圍、「不含留在熱檔的 🔴 / 危害相關 N 筆」、相對連結）。
- 熱檔頂部「最後更新」行照實更新（時間取系統時間，R-G001）。
- 收斂的決策紀錄（§ 收斂 第 6 點：收斂前後 bytes、級別、範圍、封存檔名）**不要**由 Worker 寫進決策日誌；寫在回報區，塔台收單時補成新的 D 編號。

## 預期產出
- `_ct-workorders/_archive/decisions/_decision-log-D861-D<迄>.md`（新）
- `_ct-workorders/_decision-log.md`（詳細紀錄減少、`## 封存` 多一條、索引表不變）

## 驗收條件
- [ ] 收斂後熱檔 ≤ 約 200 KB（或照〈邊界〉記錄做不到的原因與數字）
- [ ] 索引表區段（`## 決策索引` 到 `## 封存` 之前）收斂前後**位元組相同**（以腳本比對雜湊，回報兩個雜湊）
- [ ] 搬出的每一筆在封存檔中與原文位元組相同（腳本逐段比對，回報筆數）；熱檔＋封存檔沒有遺失或重複的詳細紀錄標題
- [ ] § 與 `*sync` 的關係 › 格式驗證：索引列數 vs 熱檔詳細紀錄數＋五個封存檔 `### D` 標題數；既有的不一致（例：D110～D118 有索引無詳細紀錄、合併標題）照實列出，**不修**
- [ ] 留在熱檔的 🔴 / 危害紀錄逐筆列 ID 與理由
- [ ] `git diff --stat` 只有 affects_files；一個 commit

## Sub-session 執行指示

> 開始前把「開始時間」填入系統時間；完成後填回報區並更新狀態與完成時間。

---

## 回報區

> 以下由 sub-session 填寫，請勿在指揮塔 session 中編輯（唯一例外：`### 待塔台決策` 的 `塔台答覆 Q-n` 行由塔台新增）

### 完成狀態
- **session_id**：

### 產出摘要

### 收斂紀錄（給塔台寫決策用）
- 收斂前 bytes：
- 收斂後 bytes：
- 索引表 bytes：
- 級別：BAT 回報上限 4 MiB；生效預算 400 KB（塔台讀取預算）
- 範圍與封存檔名：
- 留在熱檔的 🔴 / 危害紀錄：

### 格式驗證結果

### 遭遇問題

### 回報時間

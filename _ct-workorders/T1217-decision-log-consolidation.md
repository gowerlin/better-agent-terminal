---
schema_version: 1
schema_kind: workorder
id: T1217
title: "決策日誌收斂（CT 6.16.0 § 收斂）：D861 起的詳細紀錄搬到 `_archive/decisions/`，熱檔回到約 200 KB"
type: docs
status: DONE
repo: better-agent-terminal
project: "_decision-log.md"
priority: P2
sizing: S
credit: api
api_max_budget_usd: 3.92
api_cost_usd: 2.04
created_at: "2027-01-02T19:20:31+08:00"
started_at: "2027-01-02T19:24:58+08:00"
updated_at: "2027-01-02T19:27:47+08:00"
completed_at: "2027-01-02T19:27:47+08:00"
session_ids:
  - "b519d16e-346e-4570-b0c2-55715cc376b2"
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
- **狀態**：DONE
- **建立時間**：2027-01-02 19:20 (UTC+8)
- **開始時間**：2027-01-02 19:24 (UTC+8)
- **完成時間**：2027-01-02 19:27 (UTC+8)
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
- **狀態**：DONE（熱檔未到約 200 KB，已照 § 收斂 第 2 點〈邊界〉停下並記錄原因與數字，見下）
- **session_id**：b519d16e-346e-4570-b0c2-55715cc376b2
- **執行環境**：`CT_MODE=yolo`、`CT_RUN_MODE=print`、`CT_HOME` 未設定（主 checkout）；沒有提問（一般 0 題、需要使用者動手 0 題）；沒有用子代理或 Workflow
- **落點檢查**：PASS。C-0：`repo` = `better-agent-terminal`，`basename(REPO_ROOT)` = `better-agent-terminal`；C-1：工單在 REPO_ROOT 之下；C-2：工單沒有 `branch` 欄，目前在 `main`；C-3：affects_files 三項都在（熱檔、工單、封存目錄）

### 產出摘要
- 新增 `_ct-workorders/_archive/decisions/_decision-log-D861-D1188.md`（289,995 bytes）：D861～D1188 的詳細紀錄中 308 筆原文搬入（照熱檔原順序，倒序）；開頭兩行照 § 收斂 第 3 點。
- `_ct-workorders/_decision-log.md`：詳細紀錄 358 → 50 筆；`## 封存` 追加一條「D861～D1188（不含留在熱檔的 🔴 / 危害相關 20 筆）」；「最後更新」行改為系統時間 `2027-01-02 19:26 (UTC+8)`（腳本內以 `datetime.now()` 取得）；索引表一列都沒動；舊的四個封存檔沒動。
- 作法：Python（`python -X utf8 -I -B`）二進位讀寫，腳本在 `%TEMP%/ct-T1217/`（收尾已刪）；熱檔原本是 LF、沒有 CR，寫回後照舊。沒有用 Read 整檔讀熱檔，只用腳本列出標題、🔴 與危害關鍵字的所在行再判斷。

### 收斂紀錄（給塔台寫決策用）
- 收斂前 bytes：554,232
- 收斂後 bytes：264,505（封存檔 289,995）
- 索引表 bytes：181,595（`## 決策索引` 到 `## 封存` 之前，1,143 列）
- 級別：BAT 回報上限 4 MiB；生效預算 400 KB（塔台讀取預算）
- 範圍與封存檔名：D861～D1188（延伸到最新的決策，照〈邊界〉）→ `_ct-workorders/_archive/decisions/_decision-log-D861-D1188.md`
- 〈邊界〉現況：索引表 181,595 bytes 已超過 200 KB 的一半；搬完後熱檔剩 50 筆詳細紀錄，全部是 🔴 / 危害紀錄（前幾次留下的 30 筆 47,367 bytes＋本次留下 20 筆 34,387 bytes），所以停在 264,505 bytes，做不到約 200 KB。已低於塔台讀取預算 400 KB，之後量檔不會再提示，直到再次超過 400 KB。提示句：這個檔在沒有回報上限的 BAT 上可能讀不到，升級 BAT 後即可。
- 留在熱檔的 🔴 / 危害紀錄（本次範圍內 20 筆）：
  - 🔴 規則（9 筆）：
    - D1188：「🔴 不動 fd guard（T0807 不變式）」、「🔴 危害規則留熱檔」。
    - D1148：Git 寫入 channel「🔴 不進 `HELPER_CHANNEL_ROLES` 並拒 `ctx.helper`」（權限規則）。
    - D1087：CLAUDE.md 精簡時「🔴 規則保留」（拿不準就留）。
    - D995：CLAUDE.md 只精簡非 🔴 行、原文留在 docs（防規則遺失，拿不準就留）。
    - D993：W3 / W4 只精簡非 🔴 文字（同上）。
    - D987：CLAUDE.md 瘦身的 🔴 規則句逐一檢查全在（防規則遺失）。
    - D984：「每段 🔴 規則句在 CLAUDE.md 逐字保留」＋防遺失檢查。
    - D982：T1151「所有 🔴 行原文保留」。
    - D894：上次收斂的紀錄，含 🔴 / 危害保留規則（拿不準就留）。
  - 危害（11 筆）：
    - D1184：合併順序錯誤、`git branch -D` 強制刪分支的事故紀錄（拿不準就留）。
    - D1163：外部專案真名寫進公開 repo（違反 D176），改寫未 push 歷史（外洩）。
    - D959：同類改寫歷史；`ct/T1137` 祖先含真名「**不得 push**」（外洩禁令）。
    - D958：push 前掃描命中外部專案真名（外洩）。
    - D973：兩張工單禁止讀 A-48 的 key 檔、不用真實 key（外洩禁令）。
    - D971：使用者 key 檔只檢查形狀、不讀內容（外洩防護）。
    - D966：PLAN-078 必守原則「key 不外洩、公開 repo 不放 key」（外洩禁令）。
    - D1046：「settings.json 會被視窗整份覆寫」→ 校正值改存帳本檔（資料遺失）。
    - D952：Worker 清理時誤刪後以 git 還原（誤刪事故，拿不準就留）。
    - D916：驗收截圖目錄寫死、重跑覆寫上次證據 → 改成每次一個子目錄（資料遺失）。
    - D892：e2e 覆寫了 T1121 的證據檔（資料遺失紀錄，拿不準就留）。
- 範圍內判定為可搬、值得一提的（不是危害規則）：D937（🔴 只是「優先級 🔴 High」標籤）；只寫「worktree remove 不加 `--force`」的例行清理（D1171、D1149、D1062、D1042、D1031、D983、D954、D932、D928、D888）；`覆寫` 是別的意思的（D1084、D1055、D1053、D1007、D873）；只記一行「截圖目錄寫死會覆寫」觀察、處置決策在 D916（已留）的 D896；`forceReloadRenderer` 函式名（D1127）；使用者同意的刪分支 / 刪取樣目錄（D946、D885、D869、D865）；「金鑰樣式 grep 0」「去識別掃描」等例行檢查結果。

### 格式驗證結果
- **索引表雜湊**（`## 決策索引` 到 `## 封存` 之前，181,595 bytes）：收斂前 sha256 `2cae5bc23770355c68b2c2b74e81c0d7ecb5eb6295042531341530665e9bc7c4`，收斂後 `2cae5bc23770355c68b2c2b74e81c0d7ecb5eb6295042531341530665e9bc7c4`，相同。
- **搬移逐段比對**：搬出 308 筆，封存檔 308 筆，逐段位元組相同 308 / 308；留下的 50 筆逐段位元組相同。
- **沒有遺失或重複**：收斂前熱檔 358 個 `### D` 標題 = 收斂後熱檔 50 個＋新封存檔 308 個（同一組編號）；熱檔＋五個封存檔沒有重複標題。
- **數量**：索引 1,143 列（不重複，最大 D1188）；詳細紀錄標題 1,134 個 = 熱檔 50＋封存 D001-D185 122＋D186-D425 235＋D426-D620 185＋D621-D860 234＋D861-D1188 308。差 9。
- **編號**：有索引沒有詳細紀錄：D110～D118（9 筆，既有的不一致）；有詳細紀錄沒有索引：無。合併標題：`D001-D012（歷史決策）` 一個（既有，在 D001-D185 封存檔）。照工單不修。
- **排序**：索引表與熱檔詳細紀錄都是倒序。
- **BAT 讀得到**：只有一個 `| ID |` 表頭；索引每列以 `|` 開頭並結尾（缺列尾 0 列）。
- **大小**：264,505 bytes，低於塔台讀取預算 400 KB，高於目標約 200 KB（原因見〈邊界〉現況）。

### 遭遇問題
- 無。索引表本身約 182 KB，之後詳細紀錄再怎麼搬都不可能到約 200 KB；要再降只能等 CT 6.17.0 的索引封存規則。

### 回報時間
- 2027-01-02T19:27:03+08:00

### 互動紀錄
- 無（print 模式、沒有提問、沒有塔台補充）。

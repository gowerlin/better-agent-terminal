---
schema_version: 1
schema_kind: workorder
id: T1218
title: "PLAN-080 BAT 端驗收：安裝版 `0.8.5-pre.9` 決策頁讀索引封存檔＋`bat_whoami` `ctDecisionIndexArchive`（自造樣本；CT 6.17.0-pre.1 出來後同一份 spec 改指真實產出再跑）"
type: verification
status: IN_PROGRESS
repo: better-agent-terminal
project: PLAN-080
priority: P2
sizing: M
isolation: worktree
created_at: "2027-01-02T19:20:31+08:00"
started_at: "2027-01-02T19:25:20+08:00"
updated_at: "2027-01-02T19:25:20+08:00"
depends_on: []
related:
  - "D1188（開單）；PLAN-080（T1195 讀取端 DONE、隨 `v0.8.5-pre.7` 發佈；聯合驗收等 CT 6.17.0-pre.1）"
  - "規格：`docs/agent-guide/ct-tower-overview.md`「決策頁：分批顯示與封存決策的詳情」（T1195 段，索引封存檔格式與連結判斷）、`docs/agent-guide/helper-query-channels.md`（`ctDecisionIndexArchive`）；實作 `src/types/decision-log.ts`、`src/components/DecisionsView.tsx`"
  - "範本：T1215 `e2e/t1215-acceptance-pre9-git-panel.spec.ts`、T1189 `e2e/t1189-acceptance-pre6.spec.ts`（安裝版 exe、隔離 runtime、`e2e/fixtures/installed-version.ts`）"
affects_files:
  - e2e/t1218-acceptance-decision-index-archive.spec.ts
  - _ct-workorders/T1218-acceptance-decision-index-archive.md
renew_count: 0
worker_question_timeout: 30
interaction:
  mode_hint: yolo
  interactive: false
  intervention_type: fire-and-forget
memory_overrides:
  - "🔴 驗收的是**已安裝**的 `C:\\Program Files\\BetterAgentTerminal`（0.8.5-pre.9）：`BAT_E2E_EXECUTABLE` 指安裝版 exe、`BAT_E2E_EXPECT_VERSION=0.8.5-pre.9`；隔離 runtime（`--runtime=e2e-t1218-<ts>`，自己的 userData）。🔴 不碰使用者正在用的 BAT（不關、不重開、不改 settings / 工作區 / Terminal Server）、不重裝；收尾確認使用者的 BAT 程序前後都在、沒有殘留 `e2e-t1218` 程序與 runtime 目錄。"
  - "🔴 樣本：在系統暫存目錄建一個假的 CT 工作區（`_ct-workorders/_tower-state.md`＋`_decision-log.md`＋`_archive/decisions/`），🔴 不讀、不改本 repo 與任何真實專案的 `_ct-workorders/`。熱檔索引只留較新的一段，較舊的索引列放 `_archive/decisions/_decision-index-D001-D<n>.md`（格式照 docs：開頭兩行說明＋`| ID | 日期 | 決策 | 相關工單 |` 表、倒序、三位數補零），熱檔 `## 封存` 段以相對連結指過去；另有一個詳細紀錄封存檔 `_decision-log-D<起>-D<迄>.md`。spec 另收選用 env `BAT_E2E_T1218_CT_DIR`：有設時改用該目錄（CT 6.17.0-pre.1 的真實產出，唯讀複製到暫存目錄再開），期望值改由檔案計算，不寫死筆數。"
  - "🔴 案例（每項照實記 PASS / FAIL 與證據）：① 決策頁筆數徽章 = 熱檔索引＋索引封存檔的列數（以 ID 去重）、清單倒序；② 搜尋得到只在索引封存檔的決策；③ 同一 ID 同時在熱檔與索引封存檔 → 顯示熱檔那一列；④ 展開只在封存範圍的決策 → 從詳細紀錄封存檔讀出詳情，沒有詳情的顯示既有的「（無詳細紀錄區塊）」類訊息；⑤ `## 封存` 段連到不存在的索引封存檔 → 清單照常、有讀不到的提示（照 T1195 的行為，不自創期望）；⑥ 連結跑出 `_ct-workorders/`（例 `../x/_decision-index-D001-D010.md`）→ 不讀；⑦ 超過 300 列時「顯示更多」仍正常；⑧ 隔離實例中宣告為塔台的分頁（`bat-terminal.mjs --set-role tower --bat-contract 2`）`bat_whoami` / `terminal:whoami` 有 `ctDecisionIndexArchive: 1`，未宣告的分頁沒有這個鍵。"
  - "🔴 spec 為 opt-in（`BAT_E2E_T1218=1`，沒設就 skip），放 `e2e/`（playwright，`npm run test:e2e` 體系；不是 vitest）。跑兩次都要全 PASS 才算 DONE。worktree 沒有 `node_modules` 時以 junction 指到主 checkout，收尾移除。不改產品程式；若發現產品缺陷，不修，寫進回報區〈觀察〉（塔台開 BUG）。"
  - "🔴 yolo：不得問使用者。公開 repo（D176）：不寫家目錄路徑、真名、權杖；樣本內容用假資料。Git：只 commit affects_files；不 push。"
---

# T1218 — PLAN-080 BAT 端驗收（決策頁索引封存檔）

## 元資料
- **工單編號**：T1218
- **任務名稱**：安裝版 0.8.5-pre.9 決策頁讀索引封存檔的自動化驗收
- **狀態**：IN_PROGRESS
- **建立時間**：2027-01-02 19:20 (UTC+8)
- **開始時間**：2027-01-02 19:25 (UTC+8)
- **完成時間**：（Worker 填）
- **intervention_type**：fire-and-forget
- **affects_files**：見 frontmatter

## 工作量預估
- **預估規模**：中
- **Context Window 風險**：低
- **降級策略**：⑧ 接不上（例：隔離實例無法宣告塔台）→ 先完成 ①～⑦，回報 PARTIAL 並寫原因

## 輸入上下文

CT 6.17.0 會在收斂時把已封存範圍的**索引列**搬到 `_archive/decisions/_decision-index-D<起>-D<迄>.md`，但只在 `bat_whoami` 有 `ctDecisionIndexArchive` 時才搬。BAT 端（T1195）已隨 `v0.8.5-pre.7` 發佈，還沒在安裝版上以自動化驗收過。CT 6.17.0-pre.1 還沒出，所以本單先用自造樣本驗 BAT 端；CT pre.1 出來後，塔台以 `BAT_E2E_T1218_CT_DIR` 指向真實產出再跑同一份 spec，那一次才算 PLAN-080 聯合驗收。

## 預期產出
- `e2e/t1218-acceptance-decision-index-archive.spec.ts`
- 回報區：案例 ①～⑧ 結果表（兩次）、樣本說明、環境未被碰的證據、〈觀察〉

## 驗收條件
- [ ] ①～⑧ 兩次全 PASS（或照降級策略 PARTIAL）
- [ ] 使用者的 BAT 前後都在、無殘留
- [ ] `git diff --stat` 只有 affects_files

## Sub-session 執行指示

> 開始前把「開始時間」填入系統時間；完成後填回報區並更新狀態與完成時間。

---

## 回報區

> 以下由 sub-session 填寫，請勿在指揮塔 session 中編輯（唯一例外：`### 待塔台決策` 的 `塔台答覆 Q-n` 行由塔台新增）

### 完成狀態
- **session_id**：

### 產出摘要

### 案例結果

### 環境未被碰的證據

### 觀察

### 隔離分支證據
- branch：`ct/T1218`
- base_sha：
- validated_sha：
- head_sha：
- validated_sha ≠ head_sha 的說明：

### 回報時間

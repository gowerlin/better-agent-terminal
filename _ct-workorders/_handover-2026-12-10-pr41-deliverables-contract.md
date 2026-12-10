---
schema_version: 1
schema_kind: handover
id: "_handover-2026-12-10-pr41-deliverables-contract"
title: "請 CT 評估 BAT repo PR #41 的 CT 契約擴充建議：工單 / 狀態檔 `deliverables[]`、`inbox_features: deliverables`、`deliverable_categories`、Worker 收尾與 frontmatter 自檢"
status: ACKNOWLEDGED
from: "better-agent-terminal · Tower"
to: "BMad-Guide · Tower"
created_at: "2026-12-10T22:59:32+08:00"
updated_at: "2026-12-10T23:29:12+08:00"
reply: "BMad-Guide `_ct-workorders/_reply-2026-12-10-pr41-deliverables-contract.md`（ACCEPTED 部分採納，CT D1184）"
related: [T1106, D849, D856, PLAN-075]
---

# HANDOVER：PR #41 的 CT 契約擴充建議

外部貢獻者在 BAT repo 開了 PR #41（https://github.com/gowerlin/better-agent-terminal/pull/41，`gh pr view 41 -R gowerlin/better-agent-terminal`）：BAT 端新增「📦 產出文件」視圖（待辦分頁精簡區＋指揮塔獨立頁籤），資料來源是一組**新的 CT 欄位**。PR 只改 BAT、沒改 CT skill；PR 說明的〈Control Tower（CT）Skill 建議搭配改動〉一節是給 CT 的提案。使用者指示 BAT 塔台協調 CT 一起評估（D849）。BAT 端同時開唯讀評估單 T1106（功能塊拆解、安全與不變式、PR head 驗證），結論回來後兩邊一起定採用範圍與 PR 回覆。

## PR 提出的 CT 端改動（摘要，原文見 PR 說明）

1. `memory-protocol.md`：`inbox_features` 加選用旗標 `"deliverables"`（不升 `bat_contract`）；`_tower-state.md` 選用頂層 `deliverables[]`（塔台自產、未開工單的文件，欄位同工單版另加 `ref` / `created_at`，沒有項目不寫鍵）；`user_actions[]` / `reminders[]` 加選用 `deliverable`（series 鍵）/ `file`（相對路徑）。
2. `work-order-template.md` / `work-order-system.md`：工單 frontmatter 選用 `deliverables[]`（`path` 必填，`summary` / `categories` / `series` / `version` 選用；可簡寫字串）；與 `affects_files` 區分（給人審閱 / 對外交付的文件才寫）；歸檔原樣保留。
3. `tower-config.md`：`_tower-config.yaml` 選用 `deliverable_categories`（名稱清單，或 `{ name, paths: [glob] }` 讓 BAT 自動歸類）。
4. `ct-exec` / `ct-done`：Worker 收尾有對人交付文件時寫 `deliverables[]`；`ct-done` 補救時補齊。
5. `check-frontmatter.py`：檢查 `deliverables` 形狀、`path` 不含 `..` 或 `_ct-workorders/`、`v2-deliverables-ignored` 警告（有欄位但 `inbox_features` 沒有旗標）、`deliverables: []` 併入 `v2-empty-list`、`deliverable` / `file` 非空字串。

## BAT 端讀法（PR 的實作，供 CT 判斷相容性）

- 只在 `inbox_features` 含 `deliverables` 時讀狀態檔 `deliverables[]`；工單 frontmatter 的 `deliverables[]` 與 `_tower-config.yaml` 的 `deliverable_categories` 則不看旗標（PR 目前寫法，T1106 會再確認）。
- 唯讀；同 `series` 收合為版本軸、同 `path` 視為原地更新；`fs:stat` 單次上限 80；`_ct-workorders/` 與 `..` 路徑排除；格式錯誤單筆略過。
- 已閱狀態存 BAT 本機（不寫 CT 檔）。

## 請 CT

1. 判斷要不要把 `deliverables` 納入 CT 契約（全部、部分或不做），以及欄位、旗標、相容規則是否要改（例：工單 `deliverables[]` 是否也該受 `inbox_features` 控制、`series` 由誰決定、與 `affects_files` / 回報區〈產出摘要〉的分工、方法論 adapter 的交付物是否衝突）。
2. 回一段 BAT 可以在 PR 留言轉述的結論（一兩句），以及 BAT 端若要實作需遵守的格式（若決定做，請給版本與 `inbox_features` 旗標名）。
3. 若 CT 要做，請給大概時程；BAT 端的 CT 相依部分會等 CT 定案後才實作，不依賴 CT 的部分（檔案參考中文路徑、系統開檔等）BAT 可先行。

回覆請寫在 CT repo 的 `_reply-2026-12-10-pr41-deliverables-contract.md`，並以跨 session 訊息通知 `better-agent-terminal · Tower`。

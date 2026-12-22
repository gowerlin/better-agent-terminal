---
schema_version: 1
schema_kind: index
id: _backlog
index_kind: plans
generated_at: "2026-12-22T15:26:53+08:00"
generator: control-tower-sync
source_globs:
  - _ct-workorders/PLAN-*.md
exclude_globs:
  - _ct-workorders/_archive/**
  - _ct-workorders/examples/**
total: 19
breakdown:
  IDEA: 3
  PLANNED: 0
  IN_PROGRESS: 1
  DONE: 14
  DROPPED: 1
---

# Backlog

> ⚠️ 此文件由 `*sync` 自動生成，請勿手動編輯。
> 最後同步：2026-12-22 15:26 — *archive：25 張已結 PLAN 移到 `_archive/plans/`，列已移除（D1083）；2026-12-21 13:52 (UTC+8) — PLAN-079 DONE（BAT `v0.8.4`＋CT 6.12.0 正式版，D1055）。前次 2026-12-21 09:16 (UTC+8) — 開 PLAN-079。更前次 2026-12-20 18:44 (UTC+8) — PLAN-078 DONE（`v0.8.4-pre.4` 發佈、bat-batch 真送 10 / 10，D1028）。前次 2026-12-20 13:40 (UTC+8) — PLAN-078 → IN_PROGRESS（研究 T1146，U-234：B / U-235：A～D / U-236：A，D967～D970）。前次 2026-12-20 13:36 (UTC+8) — 開 PLAN-078（IDEA medium，訂閱額度與 API 額度分流、BAT「API 額度模式」，D966）。前次 2026-12-18 14:20 (UTC+8) — PLAN-077 DONE（CT 聯合驗收 PASS，D964）。前次 2026-12-18 10:07 (UTC+8) — PLAN-077 方向定案（D943～D945）。更早 2026-12-18 09:36 (UTC+8) — 開 PLAN-077（IN_PROGRESS medium，評估放寬 BAT 讀檔上限 512 KiB，跨專案 HANDOVER，研究 T1137，D939）。前次 2026-12-14 17:05 (UTC+8) — PLAN-076 DONE（研究 T1136 結論：七個模組都維持 Node，不開實作工單；Q-A / Q-C，D938）。前次 2026-12-14 15:56 (UTC+8) — PLAN-076 → IN_PROGRESS high（研究 T1136，U-223：A / U-224：C，D936 / D937）。前次 2026-12-14 15:53 (UTC+8) — 開 PLAN-076（IDEA low，評估哪些模組適合改用 Bun，D935）。前次 2026-12-11 01:05 (UTC+8) — PLAN-075 DONE（CT 6.10.0 正式版、P3 PASS，U-199：A，D870）。前次 2026-12-10 23:49 (UTC+8) — PLAN-075 → IN_PROGRESS（CT 6.10.0-pre.1 已出，U-193：C → T1113，D861）。前次 2026-12-10 23:29 (UTC+8) — 開 PLAN-075（PLANNED，產出文件讀取端，CT 6.10.0 工單 `deliverables[]`，D856）。前次 2026-12-09 07:51 (UTC+8) — PLAN-038 / 043 / 052 / 058 / 064 / 065 DONE（自動驗收盤點 T1076，可驗項目 PASS、其餘無法自動驗收依 D776 結案；PLAN-043 Phase 3 延後，D779）。前次 2026-12-09 07:41 (UTC+8) — PLAN-073 DONE（自動驗收 T1075 PASS，WSL / SSH 依 D776 結案，D778）。前次 2026-12-08 18:04 (UTC+8) — PLAN-074 DONE（CT 6.8.0 正式版、聯合驗收 PASS、#32 已關，D775）。前次 2026-12-08 14:45 (UTC+8) — PLAN-074 → IN_PROGRESS（CT 6.8.0-pre.1 已出，實作 T1073，D769）。前次 2026-12-08 13:19 (UTC+8) — PLAN-074 → PLANNED（CT 6.8.0 格式已定，D763）。前次 2026-12-08 12:57 (UTC+8) — 開 PLAN-074（IDEA low，待決題號前綴，GitHub #32，U-157：A，D761）。前次 2026-12-08 11:07 (UTC+8) — PLAN-073 → IN_PROGRESS（研究 T1069，U-145：A / U-146：A / U-147：A，D743–D745）。前次 2026-12-08 11:04 (UTC+8) — 開 PLAN-073（IDEA medium，BAT UI 調整 CT global / project 設定，U-144：B，D742）；統計列與 frontmatter 對齊。前次 2026-12-03 19:19 (UTC+8) — PLAN-072 DONE（`v0.8.2-pre.4` 實機重開機驗收 T1050 PASS，D696）。前次 2026-12-03 17:06 (UTC+8) — 開 PLAN-072（IN_PROGRESS medium，研究 T1043，Windows 關機後被中斷的 agent 分頁，T1042，U-126：A，D681）；PLAN-067 第 2 次清查 T1042 完成。前次 2026-11-30 05:53 (UTC+8) — PLAN-071 DONE（CT 6.5.0 正式版發佈、搭 BAT `0.8.1-pre.8`，CT D978，D603）。前次 2026-11-29 14:26 (UTC+8) — 開 PLAN-071（IN_PROGRESS medium，支援 Antigravity CLI agy，T0985 研究、P1 T0986，D536）。前次 2026-11-27 15:30 (UTC+8) — PLAN-070 DONE（CT 6.3.0 雙方驗收判定 PASS，CT D920，D417）。前次 2026-11-27 11:25 (UTC+8) — 開 PLAN-070（IN_PROGRESS medium，待你決定「其他」／放棄只記原因／多選，T0937 ＋ CT 提案，D393）。前次 2026-11-26 01:01 (UTC+8) — PLAN-069 DONE（`v0.8.0-pre.4` 發佈，D364）。前次 2026-11-25 20:57 (UTC+8) — PLAN-069 → IN_PROGRESS（CT 6.2.0-pre.1 規範完成，實作 T0922）。前次 2026-11-25 20:28 (UTC+8) — 開 PLAN-069（PLANNED medium，待辦分頁推薦項與放棄 / 批次放棄，HANDOVER 給 CT，D346）。前次 2026-11-25 18:55 (UTC+8) — PLAN-068 DONE（使用者實機驗收完成，D345）。前次 2026-11-25 18:53 (UTC+8) — PLAN-066 DONE（`v0.8.x` 經 T0921 併回 main，D343）。前次 2026-11-25 03:05 (UTC+8) — 開 PLAN-068（IN_PROGRESS medium，GitHub #24 塔台訊息不被淹沒，T0901 ＋ CT HANDOVER，D326）。前次 2026-11-25 01:11 (UTC+8) — 開 PLAN-067（IN_PROGRESS medium，每週日誌清查＋塔台開工逾期提示，D323）。前次 2026-11-23 15:13 (UTC+8) — 開 PLAN-066（IN_PROGRESS high，評估 Rust 改寫，研究 T0885，D304）。前次 2026-11-04 15:06 (UTC+8) — PLAN-052 → IN_PROGRESS（研究 T0848，D282）。前次 2026-11-04 15:01 (UTC+8) — PLAN-063 DONE（`v0.7.4-pre.8` 驗收 PASS）；開 PLAN-065（IDEA low，holder 模型，由 PLAN-063 子項 4 移出，D281）。前次 2026-11-04 08:52 (UTC+8) — PLAN-038 / 043 / 064 → IN_PROGRESS（T0827–T0831，D271）。前次 2026-11-04 08:45 (UTC+8) — 開 PLAN-064（IDEA low，Linux 缺中文字型時的啟動提示，D270）；PLAN-063 列描述改為已隨 `v0.7.4-pre.6` 發佈。前次 2026-11-04 01:53 (UTC+8) — PLAN-063 → IN_PROGRESS（T0821 `710e4179` 子項 1＋2 DONE，待發版）。前次 2026-11-04 01:34 (UTC+8) — PLAN-059 DONE（Q4 由 T0820 回答，D266）；開 PLAN-063（PLANNED medium，NSIS 升級中斷終端的緩解，T0821）。前次 2026-11-04 01:09 (UTC+8) — PLAN-061 DONE（交付版 `v0.7.4-pre.5` AppImage WSL 驗收 T0818 PASS）。前次 2026-11-04 00:56 (UTC+8) — PLAN-062 DONE（交付版 `v0.7.4-pre.5` linux-acceptance `41676550640` K1–K5 PASS）。前次 2026-11-03 21:11 (UTC+8) — PLAN-058 / 061 / 062 → IN_PROGRESS（D258：T0811 實作、T0812 / T0813 研究）。前次 2026-11-03 16:27 (UTC+8) — 開 PLAN-062（IDEA low，T0804 觀察，D251）。前次 2026-11-02 19:05 (UTC+8) — PLAN-061 依 T0789 結論縮小範圍、改 low，維持 IDEA（D229）。前次 2026-11-02 18:24 (UTC+8) — 開 PLAN-061（IDEA，PLAN-059 子項 B，OSC 7501 白名單，D227；前置 T0789）。前次 2026-11-02 17:10 (UTC+8) — PLAN-053 DONE（T0785 safeStorage async 完成）。前次 2026-11-02 16:56 (UTC+8) — 開 PLAN-060（IDEA，macOS 簽章，D224）；PLAN-053 的 Electron 45 已合回 main（T0784，`9f2ed99c`）。前次 2026-11-02 14:46 (UTC+8) — PLAN-053 IN_PROGRESS（目標 Electron 45，T0783 / T0784 / T0785，D223）。前次 2026-11-02 14:16 (UTC+8) — PLAN-029 DONE（T0780 刪除 `git-poc`，`16a3a326`）。前次 2026-11-02 14:07 (UTC+8) — PLAN-053 調 high（開 T0779）；PLAN-029 開 T0780（R3 刪除 `git-poc`）；PLAN-015 / 038 / 043 / 051 / 052 核對後維持 IDEA（D221）。前次 2026-11-02 14:00 (UTC+8) — PLAN-054 DONE（B4 / B8 已交付；B6 等 CT 契約另開新 PLAN，D220）。前次 2026-11-02 13:23 (UTC+8) — 開 PLAN-059（PLANNED，主 PLAN，D219）。前次 2026-11-02 05:26 (UTC+8) — PLAN-055 DONE（交付版 `v0.7.3-pre.4` 安裝版自動化實測 T0773，D215）。前次 2026-11-02 04:59 (UTC+8) — 第一百零四 session 塔台重啟（三）`*sync`：區段與 23 張 PLAN 檔一致，只修正 frontmatter 統計（total 22 → 23、DONE 10 → 11）；PLAN-055 B1（T0766）/ B2（T0767）皆 DONE、已隨 `v0.7.3-pre.4` 發佈，維持 IN_PROGRESS 等實機驗收。前次 2026-11-02 03:49 (UTC+8) — PLAN-055 IN_PROGRESS（T0766 B1 DONE，T0767 B2 進行中）；開 PLAN-058（IDEA，D214）；PLAN-057 DONE

## 統計
- 💡 Ideas: 3 | 📋 Planned: 0 | 🔄 In Progress: 1 | ✅ Done: 14 | 🚫 Dropped: 1

## Active

| ID | 標題 | 優先級 | 狀態 | 連結 |
|----|------|--------|------|------|
| PLAN-015 | refactor-dual-render-path-shared-helper | 🟢 low | 💡 IDEA | [PLAN-015](PLAN-015-refactor-dual-render-path-shared-helper.md) |
| PLAN-051 | BAT 跨塔台傳訊通道：不同專案的塔台（含 codex 塔台）經 BAT 互相送訊息，不依賴 SendMessage | 🟢 low | 💡 IDEA | [PLAN-051](PLAN-051-cross-tower-messaging-channel.md) |
| PLAN-060 | macOS 安裝檔改用 Apple Developer ID 簽章與公證（Electron 42 起未簽章 app 不顯示系統通知；本 fork 目前全為 ad-hoc；D224） | 🟢 low | 💡 IDEA | [PLAN-060](PLAN-060-macos-developer-id-signing.md) |
| PLAN-067 | 每週日誌清查：每週檢查 BAT 日誌、程序記憶體與測試穩定度，提出問題與改善計畫；塔台開工時超過一週沒清查就提示（首次 T0892，D323；第 2 次 T1042） | 🟡 medium | 🔄 IN_PROGRESS | [PLAN-067](PLAN-067-weekly-log-review.md) |

## Completed

| ID | 標題 | 完成時間 | 連結 |
|----|------|---------|------|
| PLAN-079 | API 額度 Worker：CT 塔台判斷可用且尚有附送額度時，派 Worker 以 `claude -p` 扣 API 額度（BAT `--credit api`、包裝程式、記帳；CT 6.12.0 判斷規則；W1～W3 T1165～T1167、驗收 CT P4＋T1168）；BAT `v0.8.4`＋CT 6.12.0 正式版（D1055） | 2026-12-21 | [PLAN-079](PLAN-079-api-credit-worker.md) |
| PLAN-078 | 訂閱額度與 API 額度分流、BAT「API 額度模式」（D966）：API key 加密保存、API 額度終端分頁、片段 `api-tab`、工作區預設、Claude Agent 面板 API 模式、`bat-batch`（Message Batches）、API 預整理工具（W0～W6，T1146～T1162）；`v0.8.4-pre.2`～`pre.4` 發佈，bat-batch 真送 10 / 10（D1028） | 2026-12-20 | [PLAN-078](PLAN-078-subscription-vs-api-credit-mode.md) |
| PLAN-077 | 評估放寬 BAT 讀檔上限 512 KiB（CT 決策日誌索引與大小預算衝突，專案A HANDOVER＋CT D1210）；B 方案：CT 檔 4 MiB、`ctReadLimitBytes` 只給塔台、決策頁分批與封存詳情、重讀跳過沒變的檔（T1139～T1141）；`v0.8.4-pre.1` 發佈，CT 聯合驗收 PASS（D964） | 2026-12-18 | [PLAN-077](PLAN-077-file-read-limit-evaluation.md) |
| PLAN-076 | 評估 BAT 哪些功能模組適合改用 Bun（執行環境 / 單一執行檔 / 工具鏈）；研究 T1136（worktree `ct/T1136`，PoC 實測）；DONE：七個模組都維持 Node、不開實作工單，PoC 分支只保留不合併（D938） | 2026-12-14 | [PLAN-076](PLAN-076-bun-rewrite-evaluation.md) |
| PLAN-075 | 產出文件（deliverables）讀取端：讀 CT 6.10.0 工單 `deliverables[]`（參考 PR #41 ④～⑥）；T1113 隨 `v0.8.3-pre.2` 發佈，CT P3 聯合驗收 T0662 PASS、CT 6.10.0 正式版，PR #41 已關（D856 / D861 / D866 / D867 / D870） | 2026-12-11 | [PLAN-075](PLAN-075-ct-workorder-deliverables-reader.md) |
| PLAN-058 | Claude 面板主回合中送出排進同一個 query（T0815 / T0819）；假 API e2e 清單 1～4 使用者可見行為 PASS，⑥b lifecycle 斷言另開 BUG-267；提問卡情境與真實模型無法自動驗收，依 D776 結案（T1076，D779） | 2026-12-09 | [PLAN-058](PLAN-058-claude-panel-persistent-streaming-input.md) |
| PLAN-052 | Docker 遠端：基底映像＋bundle volume、選既有容器、重跑更新（T0849～T0855）；docker-acceptance `48186196381` 28 / 28 PASS、V4.a PASS；Docker Desktop 真機無法自動驗收，依 D776 結案（T1076，D779） | 2026-12-09 | [PLAN-052](PLAN-052-docker-remote-usability.md) |
| PLAN-043 | WSL 環境自動化：Phase 2 已發佈（T0838～T0841）；Phase 2 剩 4 項實機無法自動驗收，依 D776 結案；Phase 3（從零安裝＋重開機接續）未開單、延後，要做時另開 PLAN（T1076，D779） | 2026-12-09 | [PLAN-043](PLAN-043-wsl-automation-phase2-3.md) |
| PLAN-068 | 塔台給使用者的總結與提問不被淹沒（GitHub #24）：每則訊息獨立、可回顧的清單（收件匣 / 訊息卡 / 分割檢視）與保留策略；BAT 研究 T0901＋ CT HANDOVER（D326）；DONE：`v0.8.0-pre.3` 發佈＋使用者實機驗收（D345） | 2026-11-25 | [PLAN-068](PLAN-068-tower-user-inbox-issue24.md) |
| PLAN-066 | 評估 BAT 改用 Rust 改寫：Tauri、全原生 Rust GUI、局部改寫三條路線的效能、記憶體、維護性比較（含最小 Tauri / Electron PoC）；先研究 T0885（D304）；DONE：`v0.8.x` 經 T0921 併回 main（D342 / D343） | 2026-11-25 | [PLAN-066](PLAN-066-rust-rewrite-evaluation.md) |
| PLAN-059 | Herdr 對照研究的借鏡（主 PLAN）：A 送文字前先看目標狀態（BUG-196 / T0788）、B OSC 7501 不限 codex（PLAN-061）完成；C 不做（CT D568）；Q4 由 T0820 回答 → D 移到 PLAN-063；E / F 只記錄 | 2026-11-04 | [PLAN-059](PLAN-059-herdr-comparison-borrowings.md) |
| PLAN-053 | Electron 41.2.1 → 41.10.7 → 45.2.1（T0779 / T0781 / T0783 / T0784 / T0785；macOS 簽章另見 PLAN-060） | 2026-11-02 | [PLAN-053](PLAN-053-electron-42-upgrade.md) |
| PLAN-050 | 跨 session 傳訊時辨識塔台 / Worker（Claude 分頁 session 命名與對應查詢，CT D067 需求；T0641–T0644，0.7.1-pre.1 T0645 實機） | 2026-10-18 | [PLAN-050](PLAN-050-claude-session-identity-for-cross-session.md) |
| PLAN-048 | Worker 問塔台 / 塔台答覆的結構化通道（CT-to-BAT 需求，BMad-Guide D036） | 2026-10-18 | [PLAN-048](PLAN-048-worker-ask-tower-channel.md) |

## Dropped

| ~~ID~~ | ~~標題~~ | 原因 | 連結 |
|--------|---------|------|------|
| ~~PLAN-014~~ | ~~evaluate-vscode-extension-vs-git-gui（2026-10-16 擱置；T0153 ABANDONED）~~ | 2026-10-16 使用者決定擱置 | [PLAN-014](PLAN-014-evaluate-vscode-extension-vs-git-gui.md) |

---
schema_version: 1
schema_kind: index
id: _backlog
index_kind: plans
generated_at: "2026-12-22T15:31:43+08:00"
generator: control-tower-sync
source_globs:
  - _ct-workorders/PLAN-*.md
exclude_globs:
  - _ct-workorders/_archive/**
  - _ct-workorders/examples/**
total: 21
breakdown:
  IDEA: 3
  PLANNED: 0
  IN_PROGRESS: 3
  DONE: 14
  DROPPED: 1
---

# Backlog

> ⚠️ 此文件由 `*sync` 自動生成，請勿手動編輯。
> 最後同步：2027-01-02 14:59 (UTC+8) — PLAN-081 IN_PROGRESS（T1202 PoC）

## 統計
- 💡 Ideas: 3 | 📋 Planned: 0 | 🔄 In Progress: 3 | ✅ Done: 14 | 🚫 Dropped: 1

## Active

| ID | 標題 | 優先級 | 狀態 | 連結 |
|----|------|--------|------|------|
| PLAN-081 | 評估直接使用或移植 VS Code 內建 git 延伸模組（`microsoft/vscode` `extensions/git`）到 BAT：可行路線、授權、工作量、維護成本 | 🟢 Low | 🔄 IN_PROGRESS | [PLAN-081](PLAN-081-vscode-git-extension-reuse.md) |
| PLAN-080 | 決策日誌索引封存（CT 6.17.0）：BAT 決策頁合併讀索引封存檔，`bat_whoami` 回報能力鍵 `ctDecisionIndexArchive` | 🟡 Medium | 🔄 IN_PROGRESS | [PLAN-080](PLAN-080-decision-index-archive-reader.md) |
| PLAN-067 | 每週日誌清查：每週檢查一次 BAT 日誌、程序記憶體與測試穩定度，找出問題並提出改善計畫；塔台開工時超過一週沒清查就提示 | 🟡 Medium | 🔄 IN_PROGRESS | [PLAN-067](PLAN-067-weekly-log-review.md) |
| PLAN-060 | macOS 安裝檔改用 Apple Developer ID 簽章與公證（Electron 42 起未簽章 app 不顯示系統通知） | 🟢 Low | 💡 IDEA | [PLAN-060](PLAN-060-macos-developer-id-signing.md) |
| PLAN-051 | BAT 跨塔台傳訊通道：不同專案的塔台（含 codex 塔台）經 BAT 互相送訊息，不依賴 Claude Code 的 SendMessage | 🟢 Low | 💡 IDEA | [PLAN-051](PLAN-051-cross-tower-messaging-channel.md) |
| PLAN-015 | refactor-dual-render-path-shared-helper | 🟢 Low | 💡 IDEA | [PLAN-015](PLAN-015-refactor-dual-render-path-shared-helper.md) |

## Completed

| ID | 標題 | 完成時間 | 連結 |
|----|------|---------|------|
| PLAN-079 | API 額度 Worker：CT 塔台判斷可用且尚有附送額度時，派 Worker 以 claude -p 扣 API 額度（BAT 派工 --credit api、包裝程式、記帳；CT 判斷規則） | 2026-12-21 | [PLAN-079](PLAN-079-api-credit-worker.md) |
| PLAN-078 | 訂閱額度與 API 額度分流：研究正確區分方式，設計 BAT 的「API 額度模式」（需要時才注入 API key、片段指定模式開新分頁、重複 / 批次工作的快捷） | 2026-12-20 | [PLAN-078](PLAN-078-subscription-vs-api-credit-mode.md) |
| PLAN-077 | 評估放寬 BAT 讀檔上限 512 KiB（CT 決策日誌索引與大小預算的結構性衝突，跨專案 HANDOVER） |  | [PLAN-077](PLAN-077-file-read-limit-evaluation.md) |
| PLAN-076 | 評估 BAT 哪些功能模組適合改用 Bun（執行環境 / 打包 / 工具鏈）：優缺點與風險 |  | [PLAN-076](PLAN-076-bun-rewrite-evaluation.md) |
| PLAN-075 | 產出文件（deliverables）讀取端：讀 CT 6.10.0 工單 frontmatter `deliverables[]`，在 BAT 顯示給人審閱的產出文件（參考 PR #41 ④～⑥） | 2026-12-11 | [PLAN-075](PLAN-075-ct-workorder-deliverables-reader.md) |
| PLAN-068 | 塔台給使用者的總結與提問不被淹沒（GitHub #24）：每則訊息獨立、可回顧的清單（收件匣 / 訊息卡 / 分割檢視），含清單維護與保留策略；BAT 與 CT 協作 | 2026-11-25 | [PLAN-068](PLAN-068-tower-user-inbox-issue24.md) |
| PLAN-066 | 評估 BAT 改用 Rust 改寫：Tauri、全原生 Rust GUI、局部改寫三條路線的效能、記憶體、維護性比較（含小型 PoC） | 2026-11-25 | [PLAN-066](PLAN-066-rust-rewrite-evaluation.md) |
| PLAN-059 | Herdr 對照研究的借鏡項目（主 PLAN）：送文字前先看目標狀態、OSC 7501 不限 codex、等任一 Worker、holder 模型、SSH stdio 遠端 | 2026-11-04 | [PLAN-059](PLAN-059-herdr-comparison-borrowings.md) |
| PLAN-058 | Claude 面板改用常駐串流輸入：每個面板一個常駐 query，主回合進行中送出也能排隊、不中斷 |  | [PLAN-058](PLAN-058-claude-panel-persistent-streaming-input.md) |
| PLAN-053 | 升級 Electron 42+（Chromium 148+）：Electron 41 已停止更新；Graphite out-of-order CHECK 改為 GPU 程序重啟 | 2026-11-02 | [PLAN-053](PLAN-053-electron-42-upgrade.md) |
| PLAN-052 | Docker 遠端路線可用性：發佈 `bat-server` 映像或讓精靈把伺服器套件裝進任意容器；「Use existing」可選容器；重跑精靈更新既有設定 |  | [PLAN-052](PLAN-052-docker-remote-usability.md) |
| PLAN-050 | 跨 session 傳訊時辨識塔台 / Worker：BAT 開的 Claude 分頁在 ListAgents 可辨識，並可查分頁 ↔ session 對應 | 2026-10-18 | [PLAN-050](PLAN-050-claude-session-identity-for-cross-session.md) |
| PLAN-048 | Worker 問塔台 / 塔台答覆的結構化通道（CT-to-BAT 需求） |  | [PLAN-048](PLAN-048-worker-ask-tower-channel.md) |
| PLAN-043 | WSL 環境自動化 Phase 2 / 3（由 PLAN-035 移出）：已安裝環境自動修正、從零安裝與重開機接續 | 2026-12-09 | [PLAN-043](PLAN-043-wsl-automation-phase2-3.md) |

## Dropped

| ID | 標題 | 原因 | 連結 |
|----|------|------|------|
| PLAN-014 | evaluate-vscode-extension-vs-git-gui | 2026-10-16 使用者決定擱置 | [PLAN-014](PLAN-014-evaluate-vscode-extension-vs-git-gui.md) |

## 後續待辦（延後的 BUG）

| ID | 標題 | 嚴重度 | 延後時間 | 連結 |
|----|------|--------|---------|------|
| _（無）_ | | | | |

---
schema_version: 1
schema_kind: index
id: _bug-tracker
index_kind: bugs
generated_at: "2027-01-02T19:20:31+08:00"
generator: control-tower-sync
source_globs:
  - _ct-workorders/BUG-*.md
exclude_globs:
  - _ct-workorders/_archive/**
  - _ct-workorders/examples/**
total: 25
breakdown:
  OPEN: 1
  FIXING: 1
  FIXED: 2
  VERIFY: 0
  CLOSED: 21
  WONTFIX: 0
---

# Bug Tracker

> ⚠️ 此文件由 `*sync` 自動生成，請勿手動編輯。
> 最後同步：2027-01-02 19:20 (UTC+8) — BUG-292 → FIXING（T1220）；frontmatter 計數補正（BUG-292 新開時漏改）

## 統計
- 🔴 Open: 1 | ⏳ Fixing: 1 | ✅ Fixed: 2 | 🧪 Verify: 0 | 🚫 Closed: 21 | ⛔ Won't Fix: 0 | **Total: 25**

## 🔴 Open / 處理中

| ID | 標題 | 嚴重度 | 報修時間 | 相關工單 | 連結 |
|----|------|--------|---------|---------|------|
| BUG-273 | macOS 偶發 11～14 秒無回應（spindump `slow hid response`），卡住時各程序 CPU 不高，原因未明 | 🟡 Medium | 2026-12-10 20:10 |  | [BUG-273](BUG-273-macos-main-process-unresponsive-11-14s.md) |

## ⏳ 修復中 (FIXING)

| ID | 標題 | 嚴重度 | 報修時間 | 相關工單 | 連結 |
|----|------|--------|---------|---------|------|
| BUG-292 | Linux 主機沒有 `en_US.UTF-8` 時，Git 面板 git 失敗原文多一行 bash setlocale 警告 | 🟢 Low | 2027-01-02 19:04 | T1215 / T1220 | [BUG-292](BUG-292-linux-git-setlocale-warning.md) |

## ✅ 已修復

| ID | 標題 | 嚴重度 | 報修時間 | 相關工單 | 連結 |
|----|------|--------|---------|---------|------|
| BUG-282 | 從「被中斷的 agent 分頁」一鍵恢復的 claude 分頁若沒回報 SessionStart，下次關機的結束紀錄仍沒有 session id | 🟢 Low | 2026-12-18 10:07 |  | [BUG-282](BUG-282-resumed-tab-no-session-id-on-shutdown.md) |
| BUG-269 | macOS 預設的 `--disable-skia-graphite` 在 Electron 45 讓 GPU 合成整個退回軟體繪圖，視窗開著時 GPU 程序持續 76～100% CPU | 🟡 Medium | 2026-12-09 12:20 |  | [BUG-269](BUG-269-macos-disable-skia-graphite-forces-software-compositing.md) |

## 🧪 驗收中 (VERIFY)

| ID | 標題 | 嚴重度 | 報修時間 | 相關工單 | 連結 |
|----|------|--------|---------|---------|------|
| _（無）_ | | | | | |

## 🚫 已關閉 (CLOSED)

| ID | 標題 | 嚴重度 | 關閉時間 | 相關工單 | 連結 |
|----|------|--------|---------|---------|------|
| BUG-291 | claude 2.1.354 起信任畫面改版，T1097 的信任提示偵測永遠判定不到（沒有 `launch-suspect` / ⚠️；BUG-272 回歸） | 🟢 Low | 2027-01-02 16:30 | T1203, T1205, T1208 | [BUG-291](BUG-291-claude-trust-prompt-markers-outdated.md) |
| BUG-290 | renderer 卡住、當掉或重新載入時，helper 派工的新分頁與 `--close-worker` 的關閉請求沒被處理就遺失（Worker 的 PTY 還在跑但沒有分頁） | 🟡 Medium | 2027-01-02 14:56 | T1198, T1200 | [BUG-290](BUG-290-external-tab-events-lost-when-renderer-hangs.md) |
| BUG-289 | 系統認可記憶體用完後 BAT 畫面（renderer）卡住、記憶體恢復也沒自己恢復，只能結束整個 BAT（Windows，`v0.8.5-pre.6`） | 🟡 Medium | 2027-01-02 14:56 | T1196, T1200 | [BUG-289](BUG-289-renderer-hang-after-commit-memory-exhaustion.md) |
| BUG-288 | 回答 Terminal Server Recovery 提示後，helper 派工仍持續回 `RECOVERY_PENDING`（exit 1、不建分頁），主程式沒有重開；新開的終端主畫面空白 | 🔴 High | 2026-12-27 21:11 | T1182, T1185, T1189 | [BUG-288](BUG-288-recovery-pending-persists-after-answer.md) |
| BUG-287 | Codex 面板預設模型 `gpt-6.3-astra` 在 ChatGPT 登入的帳號不能用：Settings「Codex 預設模型」留空時新對話第一則就失敗（`v0.8.5-pre.2`，T1174） | 🔴 High | 2026-12-22 15:11 |  | [BUG-287](BUG-287-codex-panel-default-model-unsupported.md) |
| BUG-286 | 從 BAT 工作區以 VS Code 開啟資料夾，約 10 秒後 VS Code 被關閉（`execFile` 10 秒逾時；當下沒開著 VS Code 時任何資料夾都會，使用者在專案C 遇到） | 🟡 Medium | 2026-12-21 15:22 |  | [BUG-286](BUG-286-vscode-open-closes-immediately.md) |
| BUG-285 | bat-batch `--dry-run` 與預算檢查低估輸入 token（實測估 39,074、實際 61,981），「最壞情況」花費比實際還低 | 🟢 Low | 2026-12-20 21:22 |  | [BUG-285](BUG-285-bat-batch-dry-run-underestimates-input.md) |
| BUG-283 | 片段編輯視窗「限定此工作區」的勾選框與文字分得太遠（勾選框在左、文字被擠到右側換行） | 🟢 Low | 2026-12-20 17:50 |  | [BUG-283](BUG-283-snippet-scope-checkbox-layout.md) |
| BUG-280 | 「在檔案管理員中開啟」實際是用預設程式開檔（Markdown 預覽面板 ↗）或只開上層資料夾（檔案樹右鍵），沒有在檔案總管中選取該檔 | 🟢 Low | 2026-12-13 16:44 |  | [BUG-280](BUG-280-open-in-explorer-opens-file-instead-of-reveal.md) |
| BUG-279 | 待辦分頁的回答早於塔台選單出現（menu_open 還沒寫、或回合已結束）時 BAT 直接送出，之後選單才打開，BAT 不送 Esc，選單卡住 | 🟡 Medium | 2026-12-12 04:27 |  | [BUG-279](BUG-279-inbox-answer-before-menu-opens-menu-stuck.md) |
| BUG-278 | 契約 2 塔台輸入框其實是空的，BAT 卻判定有草稿而扣住 Worker 通知（選單內自由回答、評分調查單鍵），要使用者按 Enter 才放行 | 🟡 Medium | 2026-12-12 03:24 |  | [BUG-278](BUG-278-phantom-draft-holds-worker-notifications.md) |
| BUG-272 | claude Worker 派到從沒開過的資料夾時停在 claude 的「信任這個資料夾？」提示，`--wait-started` 回 `LAUNCH_UNCONFIRMED`，要使用者手動確認 | 🟢 Low | 2026-12-10 22:55 |  | [BUG-272](BUG-272-claude-worker-stops-at-folder-trust-prompt.md) |
| BUG-271 | Windows 關機時 Terminal Server 先被結束，recovery 清掉 claude session id，結束紀錄只剩名稱，被中斷的分頁只能用 `--resume` 選單恢復 | 🟡 Medium | 2026-12-18 09:50 |  | [BUG-271](BUG-271-shutdown-record-loses-claude-session-id.md) |
| BUG-270 | Worker 回報有時卡在塔台「📨 待送」（判定塔台輸入框有未送出草稿），要到塔台按 Enter 才收到 | 🟡 Medium | 2026-12-10 22:55 |  | [BUG-270](BUG-270-worker-notify-held-as-tower-draft.md) |
| BUG-239 | BAT 從 Claude Code 底下啟動時，每個新分頁都繼承父 claude 的 session 身分變數（`CLAUDE_CODE_SESSION_ID`、`CLAUDECODE`、跨 session 訊息 socket 與權杖 `CLAUDE_CODE_MESSAGING_*` 等） | 🟡 Medium | 2026-11-29 21:40 |  | [BUG-239](BUG-239-pty-inherits-claude-session-identity-env.md) |
| BUG-218 | 完整 `npm run test:unit` 第一次執行時，4–6 個 RemoteServer / headless e2e 測試檔在 `beforeAll` 10 s 逾時（單獨重跑或第二次完整執行通過） | 🟢 Low | 2026-11-25 16:11 |  | [BUG-218](BUG-218-unit-suite-headless-e2e-hook-timeouts.md) |
| BUG-217 | 指揮塔總覽：`_tower-state.md` frontmatter YAML 解析失敗時每次重載都記一次，且附多行原文摘錄（把該工作區塔台狀態內容寫進 debug log） | 🟢 Low | 2026-11-25 16:31 |  | [BUG-217](BUG-217-ct-overview-yaml-error-log-spam.md) |
| BUG-216 | 終端 Ctrl+V 遇到大型剪貼簿圖片（數十 MB PNG）：主行程先讀出整張圖才比 10 MiB 上限，事件迴圈卡約 3 s；退回路徑兩步都失敗時 Ctrl+V 無聲失效；錯誤記成 `{}` | 🟢 Low | 2026-11-25 18:55 |  | [BUG-216](BUG-216-large-clipboard-image-paste.md) |
| BUG-164 | macOS：GPU 程序在建立 / 切換終端分頁時以同一個 CHECK 崩潰（`EXC_BREAKPOINT` @ `CrGpuMain`，累計 6 次） | 🟢 Low | 2026-10-19 18:12 |  | [BUG-164](BUG-164-macos-gpu-process-check-crash-on-tab-create-switch.md) |
| BUG-159 | codex 分頁在 BAT MCP 未注入、非系統管理員時接上 codex 共用 daemon，分頁內 helper 讀到其他分頁的 `BAT_*`（通知可能錯投） | 🟢 Low | 2026-11-03 15:59 |  | [BUG-159](BUG-159-codex-shared-daemon-inherits-other-tab-env.md) |
| BUG-136 | macOS：使用已久的 Codex 塔台分頁打字嚴重延遲，BAT Renderer 持續約 1 顆核心；同一程序新開的分頁正常。期間 GPU 行程崩潰 5 次 | 🟡 Medium | 2026-10-19 15:33 |  | [BUG-136](BUG-136-macos-old-terminal-typing-lag-renderer-cpu.md) |

## ⛔ 不修復 (WONTFIX)

| ID | 標題 | 嚴重度 | 關閉時間 | 相關工單 | 連結 |
|----|------|--------|---------|---------|------|
| _（無）_ | | | | | |

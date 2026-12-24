---
schema_version: 1
schema_kind: workorder
id: T1180
title: "日誌降噪（report-hook 的 helper 連線行、縮圖 render 行、`[ct-read-cache]` 沒有重讀的行）＋啟動時記 app 版本（T1179〈改善計畫〉1、4）"
type: implementation
status: IN_PROGRESS
created_at: "2026-12-25T04:19:30+08:00"
updated_at: "2026-12-25T04:20:33+08:00"
started_at: "2026-12-25T04:20:33+08:00"
repo: better-agent-terminal
priority: P2
sizing: S
isolation: worktree
credit: api
api_max_budget_usd: 15.21
depends_on: []
related:
  - "T1179〈改善計畫〉1、4（U-277：A，D1090）；T1138〈改善計畫〉5（降噪第一次提出）"
  - "CLAUDE.md「Logging」節；`docs/agent-guide/logging.md`"
affects_files:
  - electron/remote/remote-server.ts
  - src/components/TerminalThumbnail.tsx
  - src/components/ControlTowerPanel.tsx
  - src/components/inbox/InboxDataSource.tsx
  - electron/logger.ts
  - "electron/__tests__/** （只限本單新增或更新的測試）"
  - "electron/remote/__tests__/** （只限本單新增或更新的測試）"
  - "src/components/__tests__/** （只限本單新增或更新的測試）"
  - docs/agent-guide/logging.md
  - CLAUDE.md
  - _ct-workorders/T1180-log-noise-reduction-and-startup-version.md
renew_count: 0
worker_question_timeout: 0
interaction:
  mode_hint: yolo
  interactive: false
  intervention_type: context-dependent
memory_overrides:
  - "🔴 (a) `[RemoteServer] Helper authenticated / disconnected`（`electron/remote/remote-server.ts:1056`、`:1072`）：只有 `bat-hook.mjs` 的 `terminal:report-hook` 這類連線不記（`bat-scripts.log` 已有每筆 hook）。其他 helper（派工、notify、answer、close-worker、set-role、MCP、查詢…）的這兩行照舊、逐字不變（`headless-helper-capability.test.ts` 斷言 `Helper authenticated: role=tower …`）。怎麼分辨 hook 連線，先查實際的連線流程再決定（例如認證時帶的資訊，或只呼叫 `terminal:report-hook` 的連線改在斷線時判斷）；🔴 不改 helper 協定與權杖驗證、不改 `bat-hook.mjs` 的行為規則（exit 0、stdout 不輸出、時限）。認證失敗、權杖無效等錯誤行一律照記。"
  - "🔴 (b) `[render] Thumbnail render #N …`（`src/components/TerminalThumbnail.tsx:233`）：改成每 1,000 次記一行（第 1 次照記），格式保留 `#N` 與 id；🔴 不改縮圖 render 本身的行為、頻率與 T0667 上限。"
  - "🔴 (c) `[ct-read-cache] … unchanged, N read`（`src/components/ControlTowerPanel.tsx:702`、`src/components/inbox/InboxDataSource.tsx:118`）：`read === 0` 時不記，`read > 0` 照舊；🔴 不改 `CtReadCache` 的判斷與重讀行為（T1141）。既有測試 `ct-reload-skip-unchanged-t1141.test.tsx:236` 斷言 `3 unchanged, 0 read` 這行：改成斷言 `read > 0` 才記、`0 read` 不記，並在回報區寫明。"
  - "🔴 (d) 啟動記版本（`electron/logger.ts:322` `[startup] Debug logging started`）：同一行或下一行加 `version=<app 版本>`。🔴 `app-paths-bootstrap` 的 import 白名單與「第一個 import」規則不變（CLAUDE.md「Logging」），不得在 import 期呼叫 `app.getPath('userData')`；`logger.ts` 若不該 import electron，改由呼叫端（`app-paths-bootstrap` 的 `logger.init` 之後）傳入版本，或用 bootstrap 已有的資訊。headless bat-server 也有版本可記就一起記（同格式），沒有就寫明。既有 `logger-early-init.test.ts`、`logger-retention.test.ts` 斷言 `[startup] Debug logging started` 仍要過。"
  - "🔴 只記錄層的改動：不改任何功能行為、IPC、helper 輸出與 exit code。CLAUDE.md 只在「Logging」節加一行（≤ 100,000 字元，以 UTF-8 字元數量；目前 99,999，加多少就在同節精簡多少），細節寫進 `docs/agent-guide/logging.md`。"
  - "🔴 驗證：`npm run typecheck` = 0、`npm run typecheck:electron` = 0、`npm run test:unit`（全套；負載逾時的已知檔可單跑重驗並註明）、`npx vite build`。單元測試：(a) hook 連線不記、其他 helper 照記；(b) 第 1 次與第 1,000 次記、其他不記；(c) `0 read` 不記、`read > 0` 記；(d) 啟動行有 `version=`。不需要實機或 UI 實測。"
  - "🔴 公開 repo（D176）：程式、測試、回報區、commit 不寫家目錄路徑、客戶名、key。API 額度 Worker（`CT_RUN_MODE=print`）：不問使用者、不開背景子代理；問題依 ct-exec 規則處理。Git：只 commit `affects_files` 列的檔。不 push、不發版。"
---

# T1180 — 日誌降噪＋啟動時記版本

## 元資料

- **工單編號**：T1180
- **類型**：implementation
- **狀態**：IN_PROGRESS
- **優先級**：P2
- **對應**：T1179〈改善計畫〉1、4（U-277：A）
- **建立時間**：2026-12-25 04:19 (UTC+8)

## 背景

T1179 週清查：日誌量每天約 6.9 MB，上期約 3 MB。佔最多的是：
- helper 連線的 `authenticated` / `disconnected` 兩行，佔 43%，量跟 hook 次數成正比；
- 縮圖 render 行，佔 33%；
- 新來源 `[ct-read-cache]`，其中 73% 是「沒有重讀」的行。

另外，全新啟動的日誌不會印出 app 版本，清查時要從下一個檔反推。

## 任務

1. 依 memory_overrides (a)～(d) 實作。
2. 單元測試（第 6 點）。
3. 文件：`docs/agent-guide/logging.md` 寫明這幾行改成什麼條件才記，以及啟動行的 `version=`；CLAUDE.md「Logging」節最多一行。
4. 驗證（第 6 點）。

## 驗收條件

- [ ] (a)～(d) 完成，其他日誌行與所有功能行為不變
- [ ] typecheck 0 / 0、`test:unit` 全套、vite build 通過
- [ ] `git diff --stat` 只有 `affects_files` 的檔
- [ ] 回報區列：各項實作位置、hook 連線的判斷方式、預估降噪幅度（依 T1179 的行數比例）、D176 檢查

---

## 回報區

（Worker 填寫）

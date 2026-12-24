---
schema_version: 1
schema_kind: workorder
id: T1180
title: "日誌降噪（report-hook 的 helper 連線行、縮圖 render 行、`[ct-read-cache]` 沒有重讀的行）＋啟動時記 app 版本（T1179〈改善計畫〉1、4）"
type: implementation
status: DONE
created_at: "2026-12-25T04:19:30+08:00"
updated_at: "2026-12-25T04:28:07+08:00"
completed_at: "2026-12-25T04:28:07+08:00"
session_ids:
  - "05d26155-9fd7-4cc4-9722-e2e751d648d1"
started_at: "2026-12-25T04:20:33+08:00"
repo: better-agent-terminal
priority: P2
sizing: S
isolation: worktree
credit: api
api_max_budget_usd: 15.21
api_cost_usd: 4.93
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
  - "electron/app-paths-bootstrap.ts （塔台收單補列：(d) 呼叫端傳版本，D1091）"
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
- **狀態**：DONE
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

- [x] (a)～(d) 完成，其他日誌行與所有功能行為不變
- [x] typecheck 0 / 0、`test:unit` 全套、vite build 通過
- [ ] `git diff --stat` 只有 `affects_files` 的檔（未完全成立：多 `electron/app-paths-bootstrap.ts` 1 行，見回報區〈偏差〉）
- [x] 回報區列：各項實作位置、hook 連線的判斷方式、預估降噪幅度（依 T1179 的行數比例）、D176 檢查

---

## 回報區

### 完成狀態

- **狀態**：DONE
- **摘要**：(a)～(d) 完成，只改「記不記」與啟動行內容；所有驗證通過。偏差一項：(d) 照 memory_overrides 的寫法由呼叫端傳版本，改到 `affects_files` 沒列的 `electron/app-paths-bootstrap.ts`（1 行），見〈偏差〉。
- **session_id**：05d26155-9fd7-4cc4-9722-e2e751d648d1

### 落點檢查

- 結果：PASS
- C-0：`repo` = `better-agent-terminal`，`basename "$CT_HOME"` = `better-agent-terminal` → PASS
- C-1：工單在 `$CT_HOME/_ct-workorders/` 之下 → PASS
- C-3：抽查的 5 個 `affects_files` 都存在 → PASS
- C-2：工單沒有 `branch` 欄位 → 不適用
- 環境：`CT_HOME` 已設定（worktree），`CT_WORKTREE_BRANCH` = `ct/T1180`，`CT_MODE` = `on`，`CT_INTERACTIVE` = `0`，`CT_RUN_MODE` = `print`，`BAT_WORKSPACE_ID` = `8f9f46c0-94d8-40b7-88b4-731e5fd88bbf`，`BAT_REMOTE_TOKEN`：已設定

### 各項實作位置

| 項目 | 位置 | 做法 |
|---|---|---|
| (a) helper 連線兩行 | `electron/remote/remote-server.ts`：`HELPER_QUIET_CHANNEL`、`HelperConnection.authLog`、`acceptHelper`（不再當場記）、`logHelperAuthenticated`、`noteHelperFrameForLog`、`dropHelper`、`handleHelperFrame` 開頭 | 見下節 |
| (b) 縮圖 render 行 | `src/components/TerminalThumbnail.tsx`：`THUMBNAIL_RENDER_LOG_EVERY` = 1000、`shouldLogThumbnailRender(count)` | 第 1 次與每 1,000 次記（原本前 30 次＋每 50 次）；行的格式（`#N`、id、active）、render 本身不變 |
| (c) `[ct-read-cache]` | `src/components/ControlTowerPanel.tsx`（panel orders）、`src/components/inbox/InboxDataSource.tsx`（inbox orders） | `if (read > 0)` 才記；`takeStats` 照舊每次呼叫（計數照常歸零），`CtReadCache` 判斷與重讀不變 |
| (d) 啟動版本 | `electron/logger.ts` `init(userDataPath, options, appVersion?)`、模組變數 `startupAppVersion`；`electron/app-paths-bootstrap.ts` 傳 `app.getVersion()` | 行變成 `[startup] Debug logging started. PID=<pid> version=<版本> argv=…`；沒傳 → `version=unknown`；第一次 `init` 開不了日誌目錄時記住版本給下一次 `init`。`logger.ts` 仍不 import electron；bootstrap 的 import 白名單、第一個 import、不呼叫 `getPath` 都不變 |
| 文件 | `docs/agent-guide/logging.md` 新增「日誌降噪與啟動版本（T1180）」一點；`CLAUDE.md`「Logging」節加一行 | CLAUDE.md 99,999 → 99,993 字元（UTF-8 字元數）：同節精簡了 5 處措辭（renderer 說明、console.log 說明、測試檔路徑去掉目錄、停頓診斷的 docs 指向、bat-scripts 輪替的主詞），規則與唯一實作位置都保留；「完整說明」列的括號清單移掉 |

headless bat-server：不使用 `electron/logger.ts`（`scripts/bat-server.mjs` 把日誌寫到 `console`），沒有 `[startup] Debug logging started` 這一行，所以沒有加版本；`bat-server.mjs` 也不在 `affects_files`。它自己有 `--version` 與 `resolveVersion()`，若要啟動時印版本需另開單。

### hook 連線的判斷方式

- 查證：`bat-hook.mjs` 的認證訊框只有 `type` / `id` / `token`（`RemoteFrame` 沒有用途欄位），權杖是分頁自己的 `batcap.`，跟同分頁的 notify、派工、MCP、查詢完全一樣 → 認證當下分不出來。工單禁止改 helper 協定與權杖驗證，所以不在認證時判斷。
- 做法：`acceptHelper` 不再當場記 `authenticated`，改成連線狀態 `authLog: 'pending'`；`handleHelperFrame` 在處理每個訊框前呼叫 `noteHelperFrameForLog`：
  - 第一個 invoke 的 channel 是 `terminal:report-hook` → `quiet`，這條連線 `authenticated` / `disconnected` 都不記；
  - 其他 channel 的 invoke → 在處理（含授權檢查）之前記 `authenticated`，所以 `invoke denied` 之類的行仍在它之後；斷線照記 `disconnected`；
  - `ping` 等非 invoke 訊框不改變狀態；
  - 沒有任何 invoke 就斷線 → 斷線時 `authenticated` 與 `disconnected` 一起記；
  - `quiet` 的連線之後又呼叫別的 channel → 當下補記 `authenticated`，斷線也記。
- 兩行文字逐字不變（`headless-helper-capability.test.ts` 的 `Helper authenticated: role=tower …` 斷言照過）。差別只有 `authenticated` 的時間點從「認證完成」移到「第一個 invoke 之前」（或斷線時）。
- 不變：helper 協定、權杖驗證、`bat-hook.mjs`（沒有改）、認證失敗 / `Capability revoked` / `connection-limit` / `throttled` / `invoke denied` / `capability revoked` 等行的記錄規則。

### 預估降噪幅度（依 T1179 的行數比例）

| 來源 | T1179 佔比（行數 / 位元組） | 本單後 | 估計減少（行數） |
|---|---|---|---|
| `[RemoteServer]` helper 連線兩行 | 42.7% / 44.3% | 每天約 1.26 萬次 hook、約 1.3 萬條連線 → 約 97% 是 hook 連線 | 約 −41% |
| `Thumbnail render`（30,308 行） | 約 27.1% / 約 24% | 每 1,000 次一行（原本約每 50 次一行＋前 30 次）→ 約剩 2% | 約 −27% |
| `[ct-read-cache]` | 5.8% / 4.7% | 73% 是 `0 read` | 約 −4% |
| 合計 | | | **行數約少 7 成**（位元組約 7 成，約 6.9 MB / 天 → 約 2 MB / 天） |

這是依 T1179 一期的比例推算，實際要下次週檢量。

### 驗證

- `npm run typecheck`：0（exit 0）
- `npm run typecheck:electron`：0（exit 0）
- `npm run test:unit`（全套，於 `412a11fa`）：Test Files 699 passed / 2 skipped（701），Tests 12,318 passed / 48 skipped，exit 0；沒有逾時要重跑的檔
- `npx vite build`：exit 0（於 `412a11fa`）
- 單元測試：
  - (a) `electron/remote/__tests__/helper-connection-log-t1180.test.ts`（新，8 個）：tower / worker 的 hook 連線兩行都不記；其他 helper 兩行照記、順序與文字不變；被拒的 invoke 之前仍有 `authenticated`；沒有 invoke 的連線兩行照記；hook 後又呼叫別的 channel 會補記；錯的權杖照舊回 `Invalid token`。實際起 headless server（loopback）。
  - (b) `src/components/__tests__/thumbnail-render-log-t1180.test.tsx`（新，3 個）：1～3,000 次只記 1 / 1000 / 2000 / 3000；元件確實用它、行格式保留 `#N` 與 id（source guard）。
  - (c) `src/components/__tests__/ct-reload-skip-unchanged-t1141.test.tsx`（更新）：原本 L236 斷言 `[ct-read-cache] panel orders: 3 unchanged, 0 read` 會出現，**改成斷言不出現、所有 panel 行都不是 `0 read`**，並加斷言改一個檔後記 `2 unchanged, 1 read`；inbox 測試加斷言：第一次記 `0 unchanged, 2 read`、全部沒變時不多一行、改一個檔後記 `1 unchanged, 1 read`。
  - (d) `electron/__tests__/logger-startup-version-t1180.test.ts`（新，4 個）：`PID=… version=0.8.5-pre.4 argv=` 且只一行；沒傳寫 `version=unknown`；第一次開不了目錄時版本留給下一次；`logger.ts` 不 import electron、bootstrap 傳 `app.getVersion()`（source guard）。`electron/__tests__/app-paths-bootstrap-order.test.ts`（更新）：electron mock 補 `getVersion`（bootstrap 現在會呼叫它；不記進 `calls`，原本的 `calls` 斷言不變），加一個實際執行 bootstrap、讀出 `version=9.9.9-t1180` 的測試。既有 `logger-early-init.test.ts`、`logger-retention.test.ts` 的 `[startup] Debug logging started` 斷言照過。
- 不需要實機或 UI 實測（工單第 6 點）。

### 偏差

- **`electron/app-paths-bootstrap.ts` 不在 `affects_files`**：memory_overrides (d) 寫「`logger.ts` 若不該 import electron，改由呼叫端（`app-paths-bootstrap` 的 `logger.init` 之後）傳入版本」。`logger.ts` 不能 import electron（`app-paths-bootstrap-order.test.ts` 守住它只 import fs / path，Terminal Server 與測試也載入它），所以照這句改呼叫端：只把該行改成多傳 `app.getVersion()`（＋1 行註解）。因此 `git diff --stat` 多這一個檔，驗收條件「只有 `affects_files` 的檔」不完全成立。`CT_RUN_MODE=print` 不能問，判斷為 (d) 已明示的做法、`affects_files` 漏列，請收單時裁示。若不接受：`logger.ts` 沒有其他不 import electron 又可靠的版本來源（打包版與 `npm run dev` 的 `package.json` 位置不同），只能退掉 (d) 這部分。
- `electron/__tests__/app-paths-bootstrap-order.test.ts` 屬 `electron/__tests__/**`（本單更新的測試），在範圍內。

### Commit

- 產品 commit（`ct/T1180`）：`412a11fa` feat(logging): T1180 log noise reduction and startup version
- branch：`ct/T1180`
- base_sha：`bd6775c801714f509498d33f4b6a746327b85d0e`
- validated_sha：`412a11fac547e39d54cc553701c89a101f3351f1`
- head_sha：`412a11fac547e39d54cc553701c89a101f3351f1`（與 validated_sha 相同）
- 工單 commit：在 `$CT_HOME`（main checkout）以 `git commit --only` 提交本檔
- 未 push、未發版

### D176 檢查

- 對 staged diff 掃 `sk-ant-`、`ghp_`、`github_pat_`、`AKIA`、`AIza`、`PRIVATE KEY`、`batcap.` 權杖、家目錄路徑樣式、使用者名稱：0 命中。程式、測試、文件、commit 訊息都沒有家目錄路徑、客戶名、key；測試用的權杖都在執行時產生（`registry.issue`、`randomBytes`）。

### 遭遇問題

- worktree 沒有 `node_modules`：照專案慣例先跑 `npm ci`（10 s，`electron-winstaller` 的 install script 被擋屬預期，CLAUDE.md「npm 12 install scripts」）。
- `check-frontmatter.py` 第一次以 `~/…` 路徑呼叫時 Python 讀不到（Git Bash 路徑沒轉），改用 `cygpath -m` 後正常 PASS。

### 互動紀錄

- [04:20] Worker 以 `CT_RUN_MODE=print` 執行：不問使用者、不開背景子代理、不用 Workflow；本單沒有向塔台提問。

### 後續建議

- headless bat-server 啟動時是否也印版本（例如 `[bat-server] listening …` 行加 `version=`）：要改 `scripts/bat-server.mjs`，不在本單範圍。
- 下次週檢（PLAN-067）量實際日誌量，對照本單 7 成的預估。

### 塔台收尾補記（2026-12-25 04:29）

- 偏差裁示：接受。`electron/app-paths-bootstrap.ts` 的 1 行改動（`logger.init` 多傳 `app.getVersion()`）正是 memory_overrides (d) 指定的做法，是塔台開單時 `affects_files` 漏列；已補列。bootstrap 的 import 白名單、第一個 import、不呼叫 `getPath` 都不變（`app-paths-bootstrap-order.test.ts` 守住）。
- API 花費：`bat_get_state.apiCost` USD 4.93（71 輪，`final: true`），上限 15.21。
- headless bat-server 啟動印版本：列低優先候選（未開單）。

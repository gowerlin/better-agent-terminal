---
schema_version: 1
schema_kind: workorder
id: T1192
title: "headless bat-server 啟動時印出版本（`[bat-server] listening on …` 行尾加 `version=<版號>`，T1180 後續）"
type: implementation
status: DONE
created_at: "2026-12-29T13:11:41+08:00"
updated_at: "2026-12-29T13:23:39+08:00"
started_at: "2026-12-29T13:20:20+08:00"
completed_at: "2026-12-29T13:23:39+08:00"
session_ids:
  - "6ea1fb2c-53fc-4b26-b5e9-bf2f81bcf1ce"
repo: better-agent-terminal
priority: P3
sizing: S
credit: api
api_max_budget_usd: 15.21
api_cost_usd: 1.85
depends_on: []
related:
  - "T1180 回報區：headless bat-server 不用 `electron/logger.ts`、日誌寫到 `console`，所以沒有加版本；它自己有 `--version` 與 `resolveVersion()`，要印需另開單"
  - "CLAUDE.md「Logging」節「日誌降噪與啟動版本（T1180）」；`docs/agent-guide/logging.md`"
affects_files:
  - scripts/bat-server.mjs
  - "scripts/__tests__/** （只限本單新增或更新的測試）"
  - docs/agent-guide/logging.md
  - _ct-workorders/T1192-headless-bat-server-startup-version.md
renew_count: 0
worker_question_timeout: 0
interaction:
  mode_hint: yolo
  interactive: false
  intervention_type: context-dependent
memory_overrides:
  - "🔴 目標：`scripts/bat-server.mjs` 啟動成功時印的那一行（目前 `[bat-server] listening on <addr>:<port> (fingerprint: <前 16 碼>...)`）在**行尾**加 ` version=<版號>`，版號取自同檔既有的 `resolveVersion()`（與 `--version` 輸出相同）；讀不到版本時的寫法依 `resolveVersion()` 現有的 fallback，不另外猜。"
  - "🔴 這一行有人解析：`electron/docker-lifecycle.ts`、`electron/remote/ssh-start-server.ts`（以及 `electron/__tests__/docker-server-port.test.ts`、`electron/__tests__/ssh-start-server.test.ts`、多個 e2e）都比對 `listening on`。動工前先讀這些解析的 regex，確認行尾多一段不會改變它們取到的位址、port、fingerprint；任何一個會受影響 → 改用「下一行另印 `[bat-server] version=<版號>`」，兩種都會影響就停下、回報 PARTIAL 交塔台。🔴 不得改這些解析端（不在 `affects_files`）。"
  - "🔴 其他輸出不變：錯誤行、`--version`、`--help`、exit code。不改 server 的啟動流程、登入 shell PATH（T0755）、fd guard（T0807）的順序。"
  - "🔴 CLAUDE.md 不改（99,999 字元）；`docs/agent-guide/logging.md` 在 T1180 啟動版本那段加一句 headless bat-server 的寫法。"
  - "🔴 驗證：新增測試（版本出現在啟動行、格式；解析端的既有測試照過）、`npm run typecheck:electron` = 0、`npm run test:unit`（全套；負載逾時的已知檔可單跑重驗並註明）。不需要真的部署遠端。"
  - "🔴 公開 repo（D176）：程式、測試、回報區、commit 不寫家目錄路徑、客戶名、key、權杖、完整 fingerprint。API 額度 Worker（`CT_RUN_MODE=print`）：不問使用者、不開背景子代理；問題依 ct-exec 規則處理。Git：不隔離，直接在 `main` commit，只 commit `affects_files` 列的檔；同時有其他 Worker 在別的 worktree 工作，不要碰主 checkout 以外的目錄。不 push、不發版。"
---

# T1192 — headless bat-server 啟動時印版本

## 元資料

- **工單編號**：T1192
- **類型**：implementation
- **狀態**：DONE
- **優先級**：P3
- **對應**：T1180 後續（低優先候選，第一百八十三 session 由塔台安排）
- **建立時間**：2026-12-29 13:11 (UTC+8)

## 背景

T1180 讓本機 BAT 的 `[startup]` 行帶 `version=`，週清查時一眼就看得出是哪一版的日誌。headless bat-server（WSL、SSH、Docker 遠端）沒有用 `electron/logger.ts`，日誌直接寫到 console，所以沒有加。遠端日誌也一樣需要版本，才分得出是哪一版的 server bundle。

## 任務

1. 依 memory_overrides 實作（先確認解析端）。
2. 測試。
3. 文件。
4. 驗證。

## 驗收條件

- [ ] 啟動行（或下一行）有 `version=<版號>`，解析端的既有測試照過
- [ ] typecheck:electron 0、`test:unit` 全套通過
- [ ] `git diff --stat` 只有 `affects_files` 的檔
- [ ] 回報區列：採用的位置（行尾或下一行）與理由、各解析端 regex 的檢查結果、D176 檢查

---

## 回報區

### 完成狀態

- **狀態**：DONE
- **session_id**：6ea1fb2c-53fc-4b26-b5e9-bf2f81bcf1ce
- **環境**：`CT_MODE=yolo`、`CT_RUN_MODE=print`（API 額度 Worker；沒有問使用者、沒有背景子代理）

### 落地檢查

- **結果**：PASS
- C-0：frontmatter `repo` = `better-agent-terminal`，`basename(REPO_ROOT)` = `better-agent-terminal` → PASS
- C-1：工單在 repo 內 → PASS；C-3：`scripts/bat-server.mjs`、`docs/agent-guide/logging.md` 都存在 → PASS；C-2：工單沒有 `branch` 欄位（目前 `main`）
- `CT_HOME` 未設（不隔離）；`BAT_WORKSPACE_ID` = `8f9f46c0-94d8-40b7-88b4-731e5fd88bbf`（只記錄）

### 採用的位置：行尾

啟動行改成 `[bat-server] listening on <addr>:<port> (fingerprint: <前 16 碼>...) version=<版號>`。理由：下列解析端都只看 `listening on` 或 `listening on <addr>:` 開頭，行尾多一段不改變它們取到的東西；行尾比另印一行好，因為同一行就能對上是哪一版 server 在哪個位址啟動。

### 各解析端檢查結果

| 位置 | 比對方式 | 受影響？ |
|---|---|---|
| `electron/docker-lifecycle.ts` | 不解析 bat-server 輸出；`listening on` 只出現在註解（L287）與自己的錯誤訊息（L324） | 否 |
| `electron/remote/ssh-start-server.ts` | 不解析 bat-server 輸出；`listening on port ${port}` 是它自己 echo 的 systemd / launchd 檢查行（L374、L383） | 否 |
| `electron/__tests__/docker-server-port.test.ts` | 只在測試名稱 | 否（照過） |
| `electron/__tests__/ssh-start-server.test.ts` | 比對 ssh-start-server 自己 echo 的行 | 否（照過） |
| `e2e/t1075-acceptance-ui.spec.ts:433` | `/listening on 127\.0\.0\.1:/`（只看開頭） | 否 |
| `e2e/pre5-ssh-alias.spec.ts:181` | `grep "listening on"` 再印出 | 否（只多顯示版號） |
| `e2e/real-remote/plan039-real-remote-env.mjs:226` | 只是等待訊息文字，實際以 `/proc/net/tcp` 判斷 | 否 |
| 其他 e2e（`pre6-wizard-acceptance`、`t0550-wsl-acceptance`、Dockerfile） | 自己的 log 文字或註解，不解析 bat-server 輸出 | 否 |

全 repo（排除 `node_modules` / `dist*` / `_ct-workorders`）沒有任何程式解析 `fingerprint:` 段或行尾。解析端都沒改。

### 實作

- `scripts/bat-server.mjs`：啟動行尾加 ` version=${startupVersion()}`；`startupVersion()` 呼叫既有 `resolveVersion()`（與 `--version` 同值，package.json 沒有 `version` 時 `0.0.0`），只多一層 try/catch：讀版本本身出錯時也用 `resolveVersion()` 既有的 fallback `0.0.0`，不讓已在 listen 的 server 因為印版本而 exit 1。錯誤行、`--version`、`--help`、exit code、啟動流程（fd guard → 登入 shell PATH → createHeadlessServer → start）順序不變。
- 註：package.json 不是合法 JSON 時，Node 載入 `.mjs` 就先失敗（`Invalid package config`），到不了 `main()`，這是原本就有的行為，不受本單影響。
- `docs/agent-guide/logging.md`：T1180 啟動行那段補一句 headless bat-server 的寫法、放行尾的理由與測試檔。CLAUDE.md 未改。

### 變更檔案

- `scripts/bat-server.mjs`
- `scripts/__tests__/bat-server-startup-version.test.mjs`（新增）
- `docs/agent-guide/logging.md`
- `_ct-workorders/T1192-headless-bat-server-startup-version.md`

### 驗證

- 新測試 `scripts/__tests__/bat-server-startup-version.test.mjs`（以假 server-entry 啟動真的 `bat-server.mjs`）：① 啟動行完整格式、`version=` 與 `--version` 同值（`0.8.5-pre.6`）；② `listening on 127\.0\.0\.1:` 開頭與行首段逐字不變、行尾是 ` version=<版號>`；③ package.json 沒有 `version` → `--version` 與啟動行都是 `0.0.0`，server 照常啟動。3 / 3 PASS
- 解析端與相關既有測試：`bat-server-process-handlers.test.mjs`、`docker-server-port.test.ts`、`ssh-start-server.test.ts` 照過（4 檔 81 tests PASS）
- `npm run typecheck:electron` = 0
- `npm run test:unit` 全套：710 passed / 2 skipped 檔（12410 passed / 43 skipped tests），exit 0
- `git diff --stat`（產品 commit）只有 `affects_files` 的檔
- 沒有真的部署遠端（工單不要求）

### D176 檢查

- diff 掃描家目錄路徑、`sk-ant-`、`batcap.`、`token=`、使用者名稱：0 筆。測試的 fingerprint 是假值 `AA:BB:…`，回報區只記 workspace id 與 session id（非秘密）。

### Commit

- 產品：`309f6134` feat(T1192): headless bat-server startup line ends with version=<version>
- 工單：本次收尾 commit（只含本工單檔）
- 未 push、未發版

### 遭遇問題

- 新測試第一版用「壞掉的 package.json」測 fallback，發現 Node 在載入 `.mjs` 時就先解析 package.json 而失敗，改成測 package.json 沒有 `version`（`resolveVersion()` 既有的 fallback）。

### 互動紀錄

- 無（`CT_RUN_MODE=print`，沒有提問；執行中沒有塔台補充段落）

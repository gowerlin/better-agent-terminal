---
schema_version: 1
schema_kind: workorder
id: T1192
title: "headless bat-server 啟動時印出版本（`[bat-server] listening on …` 行尾加 `version=<版號>`，T1180 後續）"
type: implementation
status: PENDING
created_at: "2026-12-29T13:11:41+08:00"
updated_at: "2026-12-29T13:11:41+08:00"
repo: better-agent-terminal
priority: P3
sizing: S
credit: api
api_max_budget_usd: 15.21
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
- **狀態**：PENDING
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

（Worker 填寫）

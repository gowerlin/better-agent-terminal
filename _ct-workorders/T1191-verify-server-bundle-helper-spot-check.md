---
schema_version: 1
schema_kind: workorder
id: T1191
title: "`verify-server-bundle.js` 的 tarball helper 抽查清單補齊 `_bat-connect-retry.mjs`、`bat-hook.mjs`，並以測試守住它不再落後 `serverBundleHelperScripts`（T1044 後續）"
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
  - "T1044 回報區〈後續建議〉1：抽查清單只有 `bat-terminal` / `bat-notify` / `bat-mcp` / `_bat-cert` / `_bat-logger`，沒有 `_bat-connect-retry.mjs`、`bat-hook.mjs`"
  - "CLAUDE.md「Packaging / Release 前置檢查」節 **Helper bundle fail-fast**（`serverBundleHelperScripts` 與 `build.extraResources` 同一組）；`docs/agent-guide/packaging-release-checks.md`"
affects_files:
  - scripts/verify-server-bundle.js
  - "scripts/__tests__/** （只限本單新增或更新的測試）"
  - docs/agent-guide/packaging-release-checks.md
  - _ct-workorders/T1191-verify-server-bundle-helper-spot-check.md
renew_count: 0
worker_question_timeout: 0
interaction:
  mode_hint: yolo
  interactive: false
  intervention_type: context-dependent
memory_overrides:
  - "🔴 目標：`scripts/verify-server-bundle.js` 解開 tarball 後檢查 `staging/scripts/` 的 helper 清單（目前約第 245 行的陣列）涵蓋 `scripts/build-server-bundle.mjs` 的 `serverBundleHelperScripts` 全部檔案（至少補 `_bat-connect-retry.mjs`、`bat-hook.mjs`；以實際清單為準）。做法由 Worker 決定：直接引用同一份清單（`verify-server-bundle.js` 是 CommonJS，引用 ESM 要注意不得在 import 期執行建置），或補齊名稱＋新增測試斷言兩份清單一致（抽查清單 ⊇ `serverBundleHelperScripts`）。"
  - "🔴 只動檢查端：不改 `build-server-bundle.mjs` 的打包內容、`serverBundleHelperScripts`、`build.extraResources` 的 filter、`verify-helper-bundle.js`。其他檢查（`bin/node` 可執行、`bat-server`、node-pty、bundle 內容限制）與輸出文字照舊；缺檔時的錯誤訊息格式照舊。"
  - "🔴 CLAUDE.md 不改（99,999 字元）；`docs/agent-guide/packaging-release-checks.md` 若有列抽查清單就同步，沒有就加一行說明清單來源。"
  - "🔴 驗證：新增 / 更新的測試、`npm run test:unit`（全套；負載逾時的已知檔可單跑重驗並註明）、`npm run test:legacy`（若 `scripts/__tests__` 的測試歸它跑）。不需要真的建置 server bundle；若本機有現成 tarball 可額外跑一次 `node scripts/verify-server-bundle.js` 並記錄，沒有就寫明未跑。"
  - "🔴 公開 repo（D176）：程式、測試、回報區、commit 不寫家目錄路徑、客戶名、key。API 額度 Worker（`CT_RUN_MODE=print`）：不問使用者、不開背景子代理；問題依 ct-exec 規則處理。Git：不隔離，直接在 `main` commit，只 commit `affects_files` 列的檔；同時有其他 Worker 在別的 worktree 工作，不要碰主 checkout 以外的目錄。不 push、不發版。"
---

# T1191 — server bundle 驗證的 helper 抽查清單補齊

## 元資料

- **工單編號**：T1191
- **類型**：implementation
- **狀態**：PENDING
- **優先級**：P3
- **對應**：T1044〈後續建議〉1（低優先候選，第一百八十三 session 由塔台安排）
- **建立時間**：2026-12-29 13:11 (UTC+8)

## 背景

`verify-server-bundle.js` 會在 tarball 這一層抽查 headless PTY 要用的 helper 腳本。後來新增的 `_bat-connect-retry.mjs`（T1044）和 `bat-hook.mjs` 沒有加進這份清單。漏打包目前仍會被 `verify-helper-bundle.js` 在建置前擋下，所以這只是第二道檢查；但清單每次新增 helper 都會落後，最好改成跟著 `serverBundleHelperScripts` 走。

## 任務

1. 依 memory_overrides 改抽查清單，並讓它不再落後。
2. 測試：兩份清單一致（或改成同一份來源後的對應測試）。
3. 文件（若需要）。
4. 驗證。

## 驗收條件

- [ ] 抽查清單涵蓋 `serverBundleHelperScripts` 全部檔案，並有測試守住
- [ ] 其他檢查與輸出照舊；`test:unit` 全套通過
- [ ] `git diff --stat` 只有 `affects_files` 的檔
- [ ] 回報區列：採用的做法、補了哪些檔名、是否跑過真 tarball、D176 檢查

---

## 回報區

（Worker 填寫）

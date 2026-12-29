---
schema_version: 1
schema_kind: workorder
id: T1191
title: "`verify-server-bundle.js` 的 tarball helper 抽查清單補齊 `_bat-connect-retry.mjs`、`bat-hook.mjs`，並以測試守住它不再落後 `serverBundleHelperScripts`（T1044 後續）"
type: implementation
status: DONE
created_at: "2026-12-29T13:11:41+08:00"
started_at: "2026-12-29T13:14:48+08:00"
updated_at: "2026-12-29T13:18:30+08:00"
completed_at: "2026-12-29T13:18:30+08:00"
repo: better-agent-terminal
priority: P3
sizing: S
credit: api
api_max_budget_usd: 15.21
api_cost_usd: 2.22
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
session_ids:
  - "0f2b93a2-3007-44be-a131-f255dfd6cdf9"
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
- **狀態**：DONE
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

- [x] 抽查清單涵蓋 `serverBundleHelperScripts` 全部檔案，並有測試守住
- [x] 其他檢查與輸出照舊；`test:unit` 全套通過
- [x] `git diff --stat` 只有 `affects_files` 的檔
- [x] 回報區列：採用的做法、補了哪些檔名、是否跑過真 tarball、D176 檢查

---

## 回報區

### 完成狀態

- **狀態**：DONE
- **session_id**：0f2b93a2-3007-44be-a131-f255dfd6cdf9
- **執行環境**：`CT_MODE=yolo`、`CT_INTERACTIVE=0`、`CT_RUN_MODE=print`（API 額度 Worker）；不隔離（`CT_HOME` 未設），在 `main` 直接 commit

### 落點檢查

- **結果**：PASS
- C-0：frontmatter `repo` = `better-agent-terminal`，`basename(REPO_ROOT)` = `better-agent-terminal` → PASS
- C-1：工單在 repo 的 `_ct-workorders/` 之下 → PASS
- C-3：`scripts/verify-server-bundle.js`、`docs/agent-guide/packaging-release-checks.md` 存在；`scripts/__tests__/**` 為萬用字元略過 → 資訊性 PASS
- C-2：工單沒有 `branch` 欄位，略過（目前在 `main`）
- `BAT_WORKSPACE_ID`：`8f9f46c0-94d8-40b7-88b4-731e5fd88bbf`（只記錄）

### 採用的做法

- **同一份來源**：`scripts/verify-server-bundle.js` 執行時讀 `scripts/build-server-bundle.mjs` 的原始碼，解析 `const serverBundleHelperScripts = [...]`（解析方式同 `verify-helper-bundle.js`，另外先去掉陣列內的 `//` 註解，避免註解裡的引號字串被當成檔名）。`build-server-bundle.mjs` 載入時會跑 `main()`，所以不 import 它。
- 抽查清單 = `serverBundleHelperScripts` ＋ 原本的 5 個檔名（`baselineHelperScripts`，當下限、去重）。讀不到檔或清單不存在 / 為空 → `[verify-server-bundle] ❌ …` 並 exit 1。
- 為了讓測試能 `require` 解析函式，把原本的頂層迴圈包成 `main()`，只在 `require.main === module` 時執行，並 `module.exports` 三個名稱。CLI 行為不變：`--help`、參數解析、禁用樣式、絕對 symlink、`bin/node` 可執行、`bat-server`、node-pty 檢查的順序與文字都沒改；缺 helper 時仍是 `Missing required path: scripts<sep><name>`。唯一的順序差異：helper 改依 `serverBundleHelperScripts` 的順序檢查，所以多個缺檔時第一個報出來的檔名可能不同。
- **這次補上的檔名**（以實際清單為準，原本漏 5 個）：`bat-hook.mjs`、`_bat-connect-retry.mjs`、`bat-batch.mjs`、`_bat-batches.mjs`、`bat-p-worker.mjs`。

### 變更檔案

- `scripts/verify-server-bundle.js`：讀清單（`parseServerBundleHelperScripts` / `helperScriptsToSpotCheck` / `readHelperScriptsToSpotCheck`）、`main()` 包裝、exports
- `scripts/__tests__/verify-server-bundle-helpers.test.mjs`（新增，vitest 收）：7 個測試 —— 抽查清單 ⊇ `serverBundleHelperScripts`（含 `bat-hook.mjs`、`_bat-connect-retry.mjs`）、保留原 5 個且不重複、解析忽略註解 / 缺清單或空清單回 null、source guard（迴圈用解析結果、不再是字面陣列）、fixture tarball 端到端：全齊 → exit 0 且 stdout 是原本的 ✅ 行；缺 `bat-hook.mjs` 或 `_bat-connect-retry.mjs` → exit 1、stderr 恰為原格式訊息
- `docs/agent-guide/packaging-release-checks.md`：「Helper bundle fail-fast」下加一行說明 tarball 層的清單來源與測試
- 沒動：`build-server-bundle.mjs`、`serverBundleHelperScripts`、`build.extraResources` filter、`verify-helper-bundle.js`、CLAUDE.md

### 驗證

- `npx vitest run scripts/__tests__/verify-server-bundle-helpers.test.mjs`：7 passed
- `npm run test:unit`（全套）：exit 0，Test Files 709 passed | 2 skipped、Tests 12407 passed | 43 skipped
- `npm run test:legacy`：沒跑。`scripts/__tests__/**/*.test.mjs` 由 vitest 收（`vite.config.ts` `test.include`），legacy 只跑 `tests/` 底下 vitest 不收的檔
- **真 tarball**：本機有一份舊的 `dist-server/bat-server-linux-x64-v0.7.5-pre.1.tar.gz`，跑 `node scripts/verify-server-bundle.js <該檔>` → exit 1，`Missing required path: scripts\_bat-connect-retry.mjs`。這是預期結果：那份 tarball 早於 T1044，`staging/scripts/` 只有 6 個 helper（有 `bat-hook.mjs`、沒有 `_bat-connect-retry.mjs`）；前面的禁用樣式 / symlink / `bin` / node-pty 檢查都通過才走到 helper。目前版號的 tarball 本機沒有建置（工單不要求）
- `node scripts/verify-server-bundle.js --help`：exit 0，用法文字不變
- typecheck：本單只改 `scripts/` 的 JS 與 docs，不在 `typecheck` / `typecheck:electron` 範圍內，沒跑

### D176 檢查

- 對 `git diff HEAD -- scripts docs` 掃家目錄路徑、使用者名稱、`sk-ant-`、`ghp_`、`github_pat_`、`AKIA`、`AIza`、`PRIVATE KEY`、`batcap.` → 無命中。測試的暫存目錄用 `os.tmpdir()` 動態取得，不寫死路徑

### Commit

- 程式：`5eb4834b6729a8cac913dfea290ef225f41d2c21` `fix(T1191): verify-server-bundle spot-checks every serverBundleHelperScripts helper`
- 工單：本回報區與最後狀態另一個 commit（`git commit --only` 本檔）
- 不 push、不發版

### 遭遇問題

- 既有行為（本單未改）：檢查在 `try {}` 裡 `process.exit(1)` 時 `finally` 不會執行，解壓用的暫存目錄 `bat-server-verify-*` 會留在系統暫存資料夾。新測試讓子程序的 `TMPDIR` / `TEMP` / `TMP` 指向 fixture 目錄，由 `afterAll` 一起刪，不會殘留

### 後續建議

- （低優先）上述失敗時留下暫存目錄的問題，可以把 `fail()` 改成丟例外、由 `main()` 外層收尾並 exit 1；輸出不變。不在本單範圍

### 互動紀錄

- 無（`CT_RUN_MODE=print`，沒有提問；沒有讀到塔台補充段落）

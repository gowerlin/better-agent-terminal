---
schema_version: 1
schema_kind: workorder
id: T1122
title: "驗收 spec 的安裝版版號斷言改成讀安裝版 `resources/package.json`，不再寫死版號"
type: test
status: DONE
repo: better-agent-terminal
priority: P3
sizing: S
isolation: worktree
created_at: "2026-12-11T02:30:26+08:00"
started_at: "2026-12-11T02:31:47+08:00"
updated_at: "2026-12-11T02:36:00+08:00"
completed_at: "2026-12-11T02:36:00+08:00"
depends_on: []
session_ids:
  - "a778a2c1-677a-4aa6-97de-e70027d5b0fc"
related:
  - "U-207：A、B（D889）；T1121 回報區〈遭遇問題〉1：`e2e/t1116-acceptance-pre2-b.spec.ts:286` 寫死 `0.8.3-pre.2`，以 pre.3 安裝版跑一定紅字"
  - "塔台 todo 觀察（T1076）：`e2e/v071-pre2-acceptance.spec.ts` 版本寫死 `0.7.1-pre.2`"
affects_files:
  - e2e/t1116-acceptance-pre2-b.spec.ts
  - e2e/v071-pre2-acceptance.spec.ts
  - e2e/fixtures/
  - _ct-workorders/T1122-acceptance-spec-version-from-installed-build.md
renew_count: 0
worker_question_timeout: 30
interaction:
  mode_hint: yolo
  interactive: false
  intervention_type: context-dependent
memory_overrides:
  - "🔴 只改 e2e 測試（`e2e/**`），不改產品程式（`src/`、`electron/`、`scripts/`、`build/`）。"
  - "🔴 只改版號斷言的期望值來源：其他斷言、案例、截圖路徑都不動。版號斷言仍要存在（確認受測的是安裝版），只是期望值改成從安裝版讀出來，或由環境變數指定。"
  - "🔴 不碰使用者正在用的 BAT 與設定；e2e 一律隔離實例。不 push、不觸發 GitHub workflow。yolo：問題依 ct-exec § Questions For Tower 問塔台。"
---

# T1122 — 驗收 spec 的版號斷言改讀安裝版

## 背景

T1121 用 `v0.8.3-pre.3` 安裝版跑 `e2e/t1116-acceptance-pre2-b.spec.ts` 時，所有案例都通過，只有一行紅字：

```
expect.soft(results.version, 'installed build is 0.8.3-pre.2').toBe('0.8.3-pre.2')
```

這個斷言原本是要確認受測的真的是安裝版，但寫死版號，換一版就失敗。之前 `e2e/v071-pre2-acceptance.spec.ts` 也有同樣情形（寫死 `0.7.1-pre.2`）。

## 任務

1. 盤點 `e2e/` 中以字串寫死安裝版版號的斷言（至少上面兩處；`grep` 範例：`toBe('0\.`、`installed build is`）。
2. 改成：期望值優先取環境變數（例 `BAT_E2E_EXPECT_VERSION`，有設才用），否則讀 `BAT_E2E_EXECUTABLE` 同目錄 `resources/package.json` 的 `version`；兩者都拿不到時照實記錄並跳過該斷言（不要讓它變成永遠通過的空斷言）。共用的讀法若放進 `e2e/fixtures/`，只能新增，不改既有 export 的行為。
3. 以目前安裝的 `0.8.3-pre.3` 跑 `e2e/t1116-acceptance-pre2-b.spec.ts`（`BAT_E2E_EXECUTABLE=C:/Program Files/BetterAgentTerminal/BetterAgentTerminal.exe`）：版號斷言通過，其餘結果與 T1121 相同。`v071-pre2` 這支只要型別檢查通過、不必實跑（其他案例綁 0.7.1 的行為）。再設 `BAT_E2E_EXPECT_VERSION=0.0.0` 跑一次 t1116，確認版號斷言會失敗（證明沒有變成空斷言），然後回報。
4. commit 到 `ct/T1122`。

## 驗收

- 改了哪些檔、哪幾行；t1116 以安裝版 pass（版號斷言 PASS）、`BAT_E2E_EXPECT_VERSION=0.0.0` 時版號斷言 FAIL 的證據。
- spec 型別檢查（`tsc --noEmit` 單檔或專案設定）0 錯誤。
- 沒有改產品程式；其他斷言沒有改。
- 回報區列 `base_sha` / `validated_sha` / `head_sha`。

---

## 回報區

### 完成狀態

- **狀態**：DONE（驗收四項都成立）
- **完成時間**：2026-12-11T02:36:00+08:00
- **session_id**：a778a2c1-677a-4aa6-97de-e70027d5b0fc

### 落點檢查

- `PASS`：C-0 `repo` = `better-agent-terminal`，`basename "$CT_HOME"` = `better-agent-terminal`；C-1 工單在 `$CT_HOME/_ct-workorders/` 下；C-3 `e2e/t1116-…`、`e2e/v071-…`、`e2e/fixtures/` 都存在；C-2 工單無 `branch` 欄位。
- `CT_HOME` = `D:\ForgejoGit\@Gower_Labs\BMad-Guide\better-agent-terminal\better-agent-terminal`，`CT_WORKTREE_BRANCH` = `ct/T1122`，`BAT_WORKSPACE_ID` = `cc0afc4a-57e9-4f41-b2ed-a2d8bac9e36b`（只記錄）。`CT_MODE` = `yolo`、`CT_INTERACTIVE` = `0`。

### 盤點（任務 1）

`grep -rnE "toBe\('0\.|installed build is" e2e/` 與 `0\.[0-9]+\.[0-9]+-pre` 檢視後，以字串寫死**安裝版版號期望值**的斷言只有工單列的兩處：

- `e2e/t1116-acceptance-pre2-b.spec.ts:286`：`expect.soft(results.version, 'installed build is 0.8.3-pre.2').toBe('0.8.3-pre.2')`
- `e2e/v071-pre2-acceptance.spec.ts:60`：`const EXPECTED_VERSION = '0.7.1-pre.2'`，用於 `ENV.file-version`（exe FileVersion）與 `ENV.app-version.<tag>`（`app.getVersion()`）兩個紀錄。

其他命中（`pre5-ssh-alias.spec.ts:20`、`t1104-acceptance-pre1-a.spec.ts:53`）只是註解文字，不是斷言。

### 改動（任務 2）

| 檔案 | 行 | 內容 |
|---|---|---|
| `e2e/fixtures/installed-version.ts` | 新增（59 行） | `expectedInstalledVersion(executable?, env?)` → `{ version, source, detail }`：① `BAT_E2E_EXPECT_VERSION`（trim 後非空）→ `source: 'env'`；② `<dirname(BAT_E2E_EXECUTABLE)>/resources/package.json` 的 `version` → `'installed-package-json'`；③ 都拿不到（未設 exe、讀不到檔、不是 JSON、沒有字串 `version`）→ `version: null`、`'unavailable'`，`detail` 寫原因。另匯出 `EXPECT_VERSION_ENV`、`installedPackageJsonPath`。只新增檔案，`electron-isolation.ts` 未動。 |
| `e2e/t1116-acceptance-pre2-b.spec.ts` | 34（import）、287–297 | 仍只在 `E2E_EXECUTABLE` 時檢查；期望值取自 fixture，`log` 記期望值與來源，`results.expectedVersion` 寫進 `results.json`；有值 → `expect.soft(...).toBe(expected.version)`（訊息 `installed build is <v> (<source>)`）；沒值 → 不斷言，加 `test.info().annotations` `version-assertion-skipped`（原因）並在 log 記一行。 |
| `e2e/v071-pre2-acceptance.spec.ts` | 50（import）、61–63、321–325、330–334 | `EXPECTED_VERSION` 改由 fixture 取得；`ENV.file-version` 與 `ENV.app-version.<tag>` 比對邏輯不變（`===`），證據多寫期望值與來源；期望值是 `null` 時記 `NEEDS-HUMAN`（證據寫「no expected version, assertion skipped: <原因>」），不記 PASS。 |

其他斷言、案例、截圖路徑都沒改；沒有改 `src/`、`electron/`、`scripts/`、`build/`（`git diff --stat fb4fa948 HEAD` 只有上面 3 個檔）。

### 驗證（任務 3）

worktree 沒有 `node_modules`，先 `npm ci --no-audit --no-fund`（lock 與主 checkout 相同；749 packages，結尾的 `electron-winstaller` install-scripts 警告屬預期，見 CLAUDE.md「本機開發：npm 12 install scripts」）。

| 項目 | 指令 / 條件 | 結果 |
|---|---|---|
| 型別檢查 | `tsc -p <scratchpad>/tsconfig.t1122.json`（extends repo `tsconfig.json`：`strict`、`noUnusedLocals`、`noUnusedParameters`；`files` = 新 fixture＋兩支 spec，`types: ["node"]`；`--listFilesOnly` 確認三檔與 `electron-isolation.ts` 都在程式內） | exit 0，0 錯誤 |
| t1116 安裝版 | `BAT_E2E_EXECUTABLE=C:/Program Files/BetterAgentTerminal/BetterAgentTerminal.exe`，`BAT_E2E_EXPECT_VERSION` 未設，`npx playwright test e2e/t1116-acceptance-pre2-b.spec.ts` | **1 passed（37.8 s）**，exit 0。log：`version under test: 0.8.3-pre.3`、`expected version: 0.8.3-pre.3 — C:\Program Files\BetterAgentTerminal\resources\package.json version 0.8.3-pre.3` → 版號斷言 PASS |
| 其餘結果與 T1121 相同 | 本次 `results.json` 對 T1121 `bat-t1121-shots\t1116-run1\results.json` 逐欄比對（略過 `version` / `expectedVersion` / `shots` / `executable` / `fileUrl`） | 只差暫存目錄名（`t1113.d2.recorded[0..1]` 的 `bat-t1116-<亂碼>`）與 `t1113.d3Ct.mtime` / `d3Inbox.mtime`（每次建檔時間），其他欄位完全相同 |
| 空斷言反證 | 同上，另設 `BAT_E2E_EXPECT_VERSION=0.0.0` | **1 failed**，exit 1；唯一錯誤：`Error: installed build is 0.0.0 (env)`／`Expected: "0.0.0"`／`Received: "0.8.3-pre.3"`（第 293 行）。錯誤數 1，其他斷言沒有失敗 |
| v071-pre2 | 依工單只做型別檢查、不實跑 | 同上型別檢查 0 錯誤 |

證據副本：`%TEMP%\bat-t1122-shots\run1\results.json`（安裝版 pass）、`%TEMP%\bat-t1122-shots\run2\results.json`（`0.0.0`）；完整 log `%TEMP%\t1122-run1.log`、`%TEMP%\t1122-run2.log`。兩次都是隔離實例（spec 內 `launchIsolated` → `--runtime=e2e-t1116-*`），未碰使用者的 BAT。

### Commit / SHA

- `branch`：`ct/T1122`
- `base_sha`：fb4fa948eba4b7b1eda892de284bf6dbadd40e22
- `validated_sha`：7c7c98a192b33cb54ccf28229d6e267ba0ef84c4（兩次 t1116 都在此 HEAD 執行；型別檢查在 commit 前的同內容工作樹）
- `head_sha`：7c7c98a192b33cb54ccf28229d6e267ba0ef84c4
- 產品 commit：`7c7c98a1` `test(e2e): T1122 installed-build version assertions read resources/package.json or BAT_E2E_EXPECT_VERSION`
- `git -C "$CT_WORKTREE" status --porcelain` 為空（`node_modules/` 被 `.gitignore` 忽略）。未 push、未觸發 workflow。

### 遭遇問題

- 無。

### 後續建議

- 以後新寫的安裝版驗收 spec 可直接用 `e2e/fixtures/installed-version.ts`，不必再寫死版號。

### 互動紀錄

- [02:31] 開工；`CT_MODE=yolo`，無提問。

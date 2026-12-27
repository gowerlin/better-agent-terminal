---
schema_version: 1
schema_kind: workorder
id: T1171
title: "修 BUG-286：「以 VS Code 開啟」不再 10 秒後關掉 VS Code；Windows 預設 `code`／`.cmd` 能用、失敗都提示、設定說明更正、補測試"
type: bugfix
status: DONE
started_at: "2026-12-21T14:39:32+0800"
updated_at: "2026-12-27T21:22:53+0800"
completed_at: "2026-12-21T14:51:28+0800"
session_ids:
  - "375622ea-e4ed-4027-bd6a-63b96926995e"
repo: better-agent-terminal
priority: P2
sizing: S
isolation: worktree
created_at: "2026-12-21T14:38:27+0800"
depends_on: []
related:
  - "BUG-286；T1170 回報區 Q1～Q5（原因與修法建議，`5401ef9c`）；U-265：A、U-266：A（D1059 / D1060）"
affects_files:
  - electron/main.ts
  - electron/open-in-editor.ts
  - electron/__tests__/open-in-editor.test.ts
  - src/components/Sidebar.tsx
  - src/components/SettingsPanel.tsx
  - src/locales/en.json
  - src/locales/zh-TW.json
  - src/locales/zh-CN.json
  - _ct-workorders/T1171-fix-open-in-vscode.md
renew_count: 0
worker_question_timeout: 30
interaction:
  mode_hint: yolo
  interactive: false
  intervention_type: context-dependent
memory_overrides:
  - "🔴 範圍只限 `shell:open-in-editor` 這個入口（側欄工作區右鍵「以 VS Code 開啟」）。IPC channel 名稱、參數、回傳形狀（`{ success, error?: { type, executable, message } }`）不變；不改 preload 與 `electron.d.ts` 的型別（除非只是補註解）。不改其他 handler。"
  - "🔴 CLAUDE.md「Child Process Spawning」：用 `spawn` + 陣列參數；不得用 `child_process.exec` 或任何經 shell 的字串命令。Windows `.cmd`／`.bat` 優先改成解析同一安裝目錄的 GUI 主程式（`bin\\code.cmd` → 上一層 `Code.exe`，`bin\\code-insiders.cmd` → `Code - Insiders.exe`），不經 shell；找不到才回錯誤，不改用 `cmd.exe` 執行（若你判斷一定要經 `cmd.exe`，先問塔台）。「timeout 必設」的精神改成：等 `'spawn'`／`'error'` 事件最多 5 秒（逾時回 `EXEC_ERROR`、不殺程序），不得再用會殺掉程序的 `timeout`。"
  - "🔴 日誌（U-266：A）：失敗時照舊記完整資料夾路徑與執行檔路徑，另補 `code`／`signal`（有的話）；成功記一行 debug 即可。不記 env。"
  - "🔴 不碰使用者正在用的 BAT 安裝版：不啟動、結束、重裝它。可以自己啟動 VS Code 做對照實驗（同 T1170 做法），實驗只關自己開的視窗；開始與結束都確認沒有殘留自己的程序。"
  - "🔴 公開 repo（D176）：程式、測試、commit、回報區不寫專案C 真名與真實資料夾名、家目錄路徑（測試用 `C:\\Users\\demo`、ASCII 暫存資料夾）。"
  - "🔴 yolo：問題依 ct-exec § Questions For Tower 問塔台，不問使用者。Git：只 commit `affects_files` 列的檔，`git add` 明確路徑。"
---

# T1171 — 修 BUG-286：「以 VS Code 開啟」不再 10 秒後關掉 VS Code

## 元資料

- **工單編號**：T1171
- **類型**：bugfix
- **狀態**：DONE（原 FIXED，2026-12-27 塔台收尾補記）
- **優先級**：P2
- **對應**：BUG-286
- **建立時間**：2026-12-21 14:38 (UTC+8)

## 背景

T1170 查明（D1058）：`shell:open-in-editor`（`electron/main.ts:4066-4085`）以 `execFile(exe, ['--new-window', folder], { timeout: 10000, windowsHide: true })` 啟動 VS Code 並等程序結束。設定填 GUI 主程式（例 `Code - Insiders.exe`）且當下沒有同版 VS Code 在跑時，它成為 VS Code 主程序不會結束，10 秒一到被殺 → 視窗約 10 秒後消失（任何資料夾）。另外 Windows 上設定留空（預設 `code`／`code-insiders`）→ `ENOENT`；填 Settings placeholder 建議的 `bin\code.cmd` → Node 24 不經 shell 禁止執行 `.cmd`，同步丟 `EINVAL`，沒有提示也沒有日誌。使用者選 U-265：A（全部修）、U-266：A（日誌維持記完整路徑）。

## 任務

1. **抽出 `electron/open-in-editor.ts`**（純邏輯＋依賴注入，不 import electron）：解析執行檔（自訂路徑去頭尾引號；Windows 上 `.cmd`／`.bat` 與預設 `code`／`code-insiders` 在 PATH 上解析到的 `.cmd` → 對應的 GUI 主程式，規則見 memory_overrides 第 2 點；macOS / Linux 的 `code` 照舊直接執行）→ `spawn(exe, ['--new-window', folder], { detached: true, stdio: 'ignore', windowsHide: true })` → `'spawn'` 事件 `unref()` 回 `{ success: true }`；`'error'` `ENOENT` → `{ type: 'ENOENT' }`、其他 → `EXEC_ERROR`；同步例外也回 `EXEC_ERROR`（IPC 不得 reject）；等事件最多 5 秒。`main.ts` 只接線。
2. **`src/components/Sidebar.tsx`**：`EXEC_ERROR` 也提示使用者（沿用既有提示方式；有 Dialog 規範時照 CLAUDE.md「Dialog 不因點擊外部關閉」節，不新增 `window.alert` 以外的新樣式也可，但不得靜默）；`await` 包 try/catch。
3. **`src/components/SettingsPanel.tsx` 與三個語系檔**：VS Code 路徑的 placeholder／說明（`vscodePathHint` 等）改成與新行為一致（可填 `Code.exe`／`code.cmd`，或留空自動找）；三語系同步。
4. **測試** `electron/__tests__/open-in-editor.test.ts`（vitest 收得到的位置）：注入假 `spawn` 驗證 ① 選項含 `detached: true`、`stdio: 'ignore'`、沒有 `timeout`、呼叫 `unref()`；② `ENOENT`；③ 同步丟出 → `EXEC_ERROR`；④ Windows `.cmd` → GUI 主程式（含 Insiders、路徑含空白／`@`／中文）；⑤ 5 秒等不到事件 → `EXEC_ERROR` 且不殺程序（fake timers 時照 CLAUDE.md 不用 `vi.waitFor`）；另加 source guard：`shell:open-in-editor` 接線處不得出現 `execFile` 或 `timeout:`。
5. **對照實驗**（實機，不經 BAT UI）：用新模組以「沒有 VS Code 在跑」的狀態開 ASCII 資料夾與含 `@`／中文的暫存資料夾，30 秒後視窗仍在；預設空白、`bin\code.cmd`（或 Insiders 對應檔）、GUI `.exe` 三種設定各一次（本機有哪個版本就測哪個，沒有的寫「未測」）。
6. 驗證：`npm run typecheck` = 0、`npm run typecheck:electron` = 0、`npm run test:unit`（全套；負載逾時的已知檔可單跑重驗並註明）、`npx vite build`。

## 驗收條件

- [ ] 上列 1～6 完成；回報區列實驗結果（秒數、有無視窗）
- [ ] 其他 child_process 呼叫與 IPC 形狀不變（列出 `git diff --stat`，只有 `affects_files` 的檔）
- [ ] 回報區通過 D176 與金鑰檢查

---

## 回報區

### 結論摘要

- **已修好**：`shell:open-in-editor` 改由 `electron/open-in-editor.ts` 以 `spawn(exe, ['--new-window', folder], { detached: true, stdio: 'ignore' })` 啟動，`'spawn'` 事件即 `unref()` 回成功；不設 `timeout`、不等程序結束、不殺程序。實機：沒有 VS Code 在跑時開啟，30 秒後視窗仍在（6 / 6）。
- **Windows 預設與 `.cmd` 能用**：設定留空 → 在 PATH 找 `code`／`code-insiders`（`.exe` → `.cmd` → `.bat`），找到的 `.cmd`／`.bat` 與自訂的 `.cmd`／`.bat` 一律換成同一安裝目錄的 GUI 主程式（`bin\code.cmd` → `Code.exe`、`bin\code-insiders.cmd` → `Code - Insiders.exe`），不經 `cmd.exe`。不認得的 `.cmd` → `EXEC_ERROR`；GUI 主程式不存在 → `ENOENT`。
- **失敗都提示**：Sidebar 對 `EXEC_ERROR` 與 IPC 例外也 `alert`（新字串 `sidebar.vscodeOpenFailed`）；主行程任何情況都不 reject。
- **⚠️ 偏離工單**：工單任務 1 的 spawn 選項寫了 `windowsHide: true`，**實作沒有帶**。實測 `detached` ＋ `windowsHide: true` 會讓 VS Code 以隱藏視窗啟動（程序 10 個、可見視窗 0 個，30 秒都是）；拿掉後視窗正常（見〈對照實驗〉E0 / E0b）。GUI 主程式沒有主控台視窗要藏，所以拿掉不影響別的行為；測試改成斷言選項**沒有** `windowsHide`，並以 source guard 擋 `windowsHide: true`。證據明確、與驗收條件「30 秒後視窗仍在」直接衝突，故未停下問塔台，在此記錄。

### 修改內容

| 檔案 | 內容 |
|---|---|
| `electron/open-in-editor.ts`（新） | 純邏輯＋依賴注入（不 import electron）：`normalizeEditorPath`、`findOnWindowsPath`、`guiExecutableForBatch`、`resolveEditorExecutable`、`openInEditor`；`SPAWN_EVENT_WAIT_MS` = 5000（逾時回 `EXEC_ERROR`、不殺程序，之後晚到的 `spawn` 仍 `unref()`、晚到的 `error` 只記日誌） |
| `electron/main.ts` | handler 只接線（`spawn`、`fsSync.statSync` 判斷檔案存在、`process.env.PATH`、`logger.debug`／`logger.error`）；channel 名稱、參數、回傳形狀不變 |
| `src/components/Sidebar.tsx` | `ENOENT` 照舊 `vscodeNotFound`；其他失敗與 IPC 例外 → `vscodeOpenFailed`；`await` 包 try/catch |
| `src/components/SettingsPanel.tsx` | Windows placeholder 改成 GUI 主程式路徑；說明依平台顯示（Windows 用新鍵 `*HintWin`） |
| `src/locales/en.json`、`zh-TW.json`、`zh-CN.json` | `vscodePathHint`／`vscodeInsidersPathHint` 改成通用說明，新增 `vscodePathHintWin`／`vscodeInsidersPathHintWin`（可填 `Code.exe`／`code.cmd` 或留空自動找）、`sidebar.vscodeOpenFailed`；三語系同步 |
| `electron/__tests__/open-in-editor.test.ts`（新） | 20 個測試（見下） |

- 日誌（U-266：A）：失敗記 `[open-in-editor] Failed to open <資料夾> in <執行檔>: type=<…> message=<…> code=<…>[ signal=<…>]`（完整路徑照舊）；成功記一行 debug `[open-in-editor] spawned <執行檔>`；不記 env。
- 沒改 preload、`electron.d.ts`、其他 handler 與其他 child_process 呼叫。

### 測試（`electron/__tests__/open-in-editor.test.ts`）

① 選項 = `{ detached: true, stdio: 'ignore' }`（沒有 `timeout`、`shell`、`windowsHide`）、`'spawn'` 後 `unref()` 一次、不 `kill`；macOS / Linux 的 `code` 直接執行。② `'error'` `ENOENT` → `ENOENT`、其他 → `EXEC_ERROR`，日誌含 `code=`。③ `spawn` 同步丟出 → `EXEC_ERROR`、不 reject。④ Windows `.cmd`／`.bat` → GUI 主程式：`Code.exe`、`Code - Insiders.exe`、使用者安裝目錄（`C:\Users\demo\…`）、大寫檔名、路徑含空白／`@`／中文；不認得的 `.cmd` → `EXEC_ERROR`、GUI 不存在 → `ENOENT`（都不 spawn）；留空 → PATH 上的 `.cmd` 換成 GUI、PATH 上沒有 → `ENOENT`；PATH 搜尋順序。⑤ fake timers：4999 ms 未結束、5000 ms → `EXEC_ERROR`、不 `kill`、之後晚到的 `spawn` 仍 `unref()`（未用 `vi.waitFor`）。Source guard：`shell:open-in-editor` 接線處沒有 `execFile`、`timeout:`、`shell: true`；模組沒有 `execFile`／`exec(`／`.kill(`／`windowsHide: true`／electron import。

### 對照實驗（實機，不經 BAT UI）

方法：`esbuild` 把新模組打包成 CJS，以 repo 內 Electron `v45.2.1`（`ELECTRON_RUN_AS_NODE=1`，Node `v24.22.1`，腳本在 spawn 前刪掉這個變數，與 BAT 主行程相同）呼叫 `openInEditor`（真的 `child_process.spawn`），拿到結果後**輔助程序立即結束**；之後每 10 秒以 `Get-Process` 看 `Code - Insiders` 程序數與 `MainWindowHandle ≠ 0` 的視窗數。每組開始前確認 0 個 VS Code 程序（否則中止），結束時 `taskkill /T` 只關自己開的執行個體並確認 0 個殘留；全部結束後再確認 0 個。資料夾：scratchpad 內 ASCII 資料夾、`@demo\<中文資料夾名（含空白）>`。本機只裝 VS Code Insiders（`C:\Program Files\Microsoft VS Code Insiders`，`bin` 在 PATH 上）。

| # | 設定（code-insiders） | 資料夾 | 結果 | 10 s / 20 s / 30 s 可見視窗 |
|---|---|---|---|---|
| E0 | 留空，選項含 `windowsHide: true`（工單原寫法） | ASCII | `success`，10 ms 內 | 0 / 0 / 0（程序 10 個在跑，視窗隱藏）❌ |
| E0b | 留空，不帶 `windowsHide` | ASCII | `success` | 1 / 1 / 1 ✅ |
| E1 | 留空（PATH → `code-insiders.cmd` → `Code - Insiders.exe`） | ASCII | `success`，14 ms | 1 / 1 / 1 ✅ |
| E2 | 留空 | `@`／中文 | `success`，10 ms | 1 / 1 / 1 ✅ |
| E3 | `…\bin\code-insiders.cmd` | ASCII | `success`，11 ms（spawn 的是 `Code - Insiders.exe`） | 1 / 1 / 1 ✅ |
| E4 | `…\bin\code-insiders.cmd` | `@`／中文 | `success`，9 ms | 1 / 1 / 1 ✅ |
| E5 | `…\Code - Insiders.exe` | ASCII | `success`，8 ms | 1 / 1 / 1 ✅ |
| E6 | `…\Code - Insiders.exe` | `@`／中文 | `success`，8 ms | 1 / 1 / 1 ✅ |
| E7 | VS Code（非 Insiders）留空，未安裝 | ASCII | `ENOENT`（`Executable not found on PATH: code`），4 ms，有 error 日誌 | 0（預期） |

- 視窗標題長度在 ASCII（57）與中文資料夾（51）不同且穩定，顯示資料夾參數正確傳到 VS Code。
- 未測：VS Code 穩定版（`Code.exe`、`bin\code.cmd`）——本機沒安裝；對應邏輯由單元測試涵蓋。macOS / Linux 未實測（只在單元測試涵蓋「直接執行 `code`」）。
- 實驗腳本 `exp-all.ps1` 以 exit 128 結束，來源是最後一組 E7 結束時的 `$LASTEXITCODE`（沒有程序可關），所有組別的判讀行都完整輸出，不影響結果。

### 驗證

| 項目 | 結果 |
|---|---|
| `npm run typecheck` | 0 |
| `npm run typecheck:electron` | 0 |
| `npx vitest run electron/__tests__/open-in-editor.test.ts` | 20 passed |
| `npm run test:unit`（全套） | exit 0；Test Files 694 passed / 2 skipped（696），Tests 12241 passed / 44 skipped |
| `npx vite build` | exit 0 |
| 依賴 | worktree 先跑 `npm ci`（exit 0）；Electron binary 由 vitest globalSetup 下載 |

### 驗收條件對照

- [x] 任務 1～6 完成；實驗結果見上表（秒數、有無視窗）。偏離：spawn 不帶 `windowsHide`（理由見〈結論摘要〉）。
- [x] 其他 child_process 呼叫與 IPC 形狀不變。`git diff --stat 13100b5b..8fea7ce9`：`electron/__tests__/open-in-editor.test.ts` +258、`electron/main.ts` 29、`electron/open-in-editor.ts` +221、`src/components/SettingsPanel.tsx` 8、`src/components/Sidebar.tsx` 22、`src/locales/en.json` 7、`src/locales/zh-CN.json` 7、`src/locales/zh-TW.json` 7（8 檔，全在 `affects_files`）。
- [x] D176 與金鑰檢查：新增內容以 `.private/` 對照表的檢查樣式掃描 0 命中；金鑰樣式（`sk-ant-`、`ghp_`、`github_pat_`、`AKIA`、`AIza`、`PRIVATE KEY`、`batcap.`）在新增內容 0 命中（`main.ts` 既有一行註解提到 `batcap.`，非本單新增）；測試路徑用 `C:\Users\demo`；回報區不含家目錄與專案C 名稱。

### 落點檢查

- **結果**：PASS
- C-0：frontmatter `repo` = `better-agent-terminal`，`basename "$CT_HOME"` = `better-agent-terminal` → PASS
- C-1：工單位於 `$CT_HOME/_ct-workorders/` → PASS
- C-3：`electron/main.ts`、`src/components/Sidebar.tsx` 等存在於 worktree → PASS
- C-2：工單無 `branch` 欄位；worktree 分支 `ct/T1171`
- `CT_HOME`：已設定（main checkout）；`CT_WORKTREE_BRANCH` = `ct/T1171`；`BAT_WORKSPACE_ID` = `cc0afc4a-57e9-4f41-b2ed-a2d8bac9e36b`（只記錄）
- `CT_MODE=yolo`、`CT_RUN_MODE` 未設、`BAT_REMOTE_TOKEN` 已設定

### worktree SHA

- **branch**：`ct/T1171`
- **base_sha**：`13100b5b9e72b300f84b1757a215ae9d4d863f50`
- **validated_sha**：`8fea7ce905ae97b42114eb9c88c86720e7d09dc7`（驗證在最後一次修改後、commit 前的工作樹執行，內容即此 commit；之後沒有再改產品檔）
- **head_sha**：`8fea7ce905ae97b42114eb9c88c86720e7d09dc7`
- `git -C "$CT_WORKTREE" status --porcelain`：空

### 遭遇問題

- 工單 spawn 選項的 `windowsHide: true` 會隱藏 VS Code 視窗（E0），已改為不帶，見〈結論摘要〉。
- 實驗用的暫存資料夾與腳本都在 session scratchpad，不在 repo。

### 互動紀錄

- [14:39] 開工；`CT_MODE=yolo`，worktree `ct/T1171`。
- [14:46 前，實驗批次開始時間 14:46:06 之前] 實測發現 `detached` ＋ `windowsHide: true` 視窗隱藏 → 以實驗證據與驗收條件判定拿掉 `windowsHide`，記為偏離，未向塔台提問。

### Commit

- 開工（main checkout，工單）：`fc68656e`
- 產品（worktree `ct/T1171`）：`8fea7ce9`
- 收尾（main checkout，工單）：本次 commit

### 完成狀態

- **狀態**：FIXED（實作完成，待 BAT 內實機驗收：側欄右鍵「以 VS Code 開啟」）
- **session_id**：375622ea-e4ed-4027-bd6a-63b96926995e

## 塔台收尾補記（2026-12-27 21:22 (UTC+8)，第一百八十一 session）

- 狀態 FIXED → DONE（R-G003）：BUG-286 已於 `v0.8.5-pre.1` 實機驗收通過並 CLOSED（A-60，D1065）；`ct/T1171`、`ct-merge/T1171` 已刪（U-269：A，D1066）。不需再做任何事。

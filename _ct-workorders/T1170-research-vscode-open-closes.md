---
schema_version: 1
schema_kind: workorder
id: T1170
title: "研究：從 BAT 工作區以 VS Code 開啟專案C 資料夾，VS Code 開了就關（BUG-286）——找出原因與修法建議，不改程式"
type: research
status: DONE
started_at: "2026-12-21T14:31:48+08:00"
updated_at: "2026-12-21T14:36:07+08:00"
completed_at: "2026-12-21T14:36:07+08:00"
session_ids:
  - "fb79b03a-fd14-4be6-9be1-4fba6e80b2ee"
repo: better-agent-terminal
priority: P2
sizing: S
created_at: "2026-12-21T14:30:36+0800"
depends_on: []
related:
  - "BUG-286；U-263：C、U-264：A（D1056 / D1057）；歷史：BUG-021（VS Code ENOENT）、BUG-022（VS Code 自訂路徑）、BUG-038（`ELECTRON_RUN_AS_NODE` 洩漏）"
affects_files:
  - _ct-workorders/T1170-research-vscode-open-closes.md
renew_count: 0
worker_question_timeout: 30
interaction:
  mode_hint: yolo
  interactive: false
  intervention_type: context-dependent
memory_overrides:
  - "🔴 研究工單：不改產品程式與設定（`src/`、`electron/`、`scripts/`、`build/`、`docs/`、`package.json`、CLAUDE.md 等一律不改），只寫本工單檔。修法寫成建議，不實作。"
  - "🔴 不碰使用者正在用的 BAT：不啟動、結束、重裝 BAT 或它的 Terminal Server；不改 Settings、不寫 PTY、不派工。可唯讀：BAT userData（`%APPDATA%/BetterAgentTerminal/`）的 `Logs/debug-*.log`、`bat-scripts.log`、`settings.json`（只看 VS Code 相關鍵與工作區路徑設定）。不讀、不印、不寫任何 key 與 `BAT_REMOTE_TOKEN` 值。"
  - "🔴 可以自己啟動 VS Code 做對照實驗（`code` CLI 或 `Code.exe`，`execFile`／陣列參數），每次實驗後關掉自己開的視窗；不得關閉使用者原本開著的 VS Code 視窗。實驗用專案C 真實路徑時，路徑只在指令裡用，回報區一律寫代稱。"
  - "🔴 公開 repo（D176）：回報區、commit 不寫專案C 的真名或真實資料夾名（真實路徑對照：`.private/T0676-deid-mapping.md`〈專案C〉兩列；回報寫 `D:\\ForgejoGit\\@<專案C 中文名>\\<專案C 資料夾>`），家目錄寫 `<使用者資料夾>`。"
  - "實測、程式碼查證（附 `檔案:行`）、推論分開標示。yolo：需要使用者試的事（例如從 BAT 開別的資料夾）依 ct-exec § Questions For Tower 問塔台，最多 3 題；塔台會轉給使用者。Git：只 commit 本工單檔，`git add` 明確路徑。"
---

# T1170 — 研究：從 BAT 以 VS Code 開啟資料夾，VS Code 開了就關

## 元資料

- **工單編號**：T1170
- **類型**：research
- **狀態**：DONE
- **優先級**：P2
- **對應**：BUG-286
- **建立時間**：2026-12-21 14:30 (UTC+8)

## 背景

使用者在 BAT 工作區以 VS Code 開啟專案C 的資料夾（`D:\ForgejoGit\@<專案C 中文名>\<專案C 資料夾>`，路徑含 `@` 與中文），VS Code 開啟後馬上關閉或閃退。其他資料夾是否也會：使用者沒試過。本機 BAT 是 `v0.8.4` 安裝版。

塔台初步方向（未驗證）：① 路徑含 `@`／非 ASCII，BAT 傳給 VS Code 的參數被弄壞；② BAT 啟動 VS Code 時帶進不該有的 env（例 `ELECTRON_RUN_AS_NODE=1`，BUG-038；VS Code 帶這個變數會以 Node 模式執行並立即結束）——若是 ②，所有資料夾都會。

## 調查項目

| # | 問題 | 怎麼查 |
|---|---|---|
| Q1 | BAT「以 VS Code 開啟」有哪些入口（工作區右鍵、檔案頁籤、其他），各自怎麼啟動 VS Code（`code` CLI / `Code.exe` / `vscode://` URL / `shell.openExternal` / `spawn` 參數與 env、`shell` 選項） | 讀程式，附 `檔案:行` |
| Q2 | 使用者這次的操作在 BAT 日誌留下什麼（2026-12-21 14:00～14:30 前後的 VS Code 相關行、錯誤、子程序結束碼） | 唯讀 `debug-*.log`／`bat-scripts.log`，只擷取相關行 |
| Q3 | 只用 VS Code 自己（不經 BAT）以同樣的方式與參數開專案C 資料夾、開本 repo，會不會閃退；加上 / 去掉 `ELECTRON_RUN_AS_NODE=1` 等 BAT 可能帶的 env 時呢 | 對照實驗（memory_overrides 第 3 點） |
| Q4 | 原因（實測或程式證據支持的那一個）；與其他資料夾的關係（只有含 `@`／中文的路徑？所有資料夾？） | 綜合 Q1～Q3；需要使用者從 BAT 開別的資料夾才能確定時，問塔台 |
| Q5 | 修法建議（改哪個檔、怎麼改、會不會影響其他入口與平台），以及要不要補測試 | 只寫建議 |

## 驗收條件

- [ ] Q1～Q5 各有結論；原因有實測或程式證據，推論另標
- [ ] 回報區通過 D176（無專案C 真名、真實資料夾名、家目錄路徑）與金鑰檢查
- [ ] 只 commit 本工單檔

---

## 回報區

### 結論摘要

- **原因（實測＋程式＋日誌三方吻合）**：BAT 以 `execFile(<自訂路徑>, ['--new-window', folder], { timeout: 10000, windowsHide: true })` 啟動 VS Code（`electron/main.ts:4071`）。使用者的 Settings 把 VS Code Insiders 路徑設成 GUI 主程式 `Code - Insiders.exe`；當時沒有 VS Code Insiders 在跑，這個程序就成為 VS Code 的**主程序**、一直不會結束，10 秒一到 Node 的 `execFile` 逾時就以 `SIGTERM`（Windows = TerminateProcess）殺掉它 → 視窗出現約 10 秒後整個 VS Code 消失。
- **與路徑無關**：`@`／中文路徑不是原因；ASCII 路徑同樣被殺（實驗 A）。也不是 `ELECTRON_RUN_AS_NODE`（日誌與實驗 E 都排除）。
- **會不會發生取決於「當下有沒有已開著的 VS Code（同版本）」**：沒有 → 必定 10 秒後關閉（任何資料夾）；已有 → 新程序把參數轉交給既有執行個體後 2 秒左右自己結束，開啟成功（實驗 D）。
- **修法建議**：改成 `spawn(..., { detached: true, stdio: 'ignore' })` + `unref()`，以 `'spawn'` / `'error'` 事件判定成敗，不設逾時、不等程序結束；同時處理 Windows `.cmd`（`code` / `code.cmd`）目前 100% 無法執行的問題（見 Q5）。

### Q1：入口與啟動方式（程式碼查證）

- **唯一入口**：側欄工作區右鍵選單「以 VS Code 開啟」（`src/components/Sidebar.tsx:572-592`）。依 Settings `vscodeEditorType`（`code` / `code-insiders`）取 `vscodePath` 或 `vscodeInsidersPath`（`Sidebar.tsx:577-580`），呼叫 `window.electronAPI.shell.openInEditor(ws.folderPath, editorType, customPath)`（preload `electron/preload.ts:297`）。全 repo 沒有其他呼叫者（`grep openInEditor|open-in-editor`：只有 Sidebar、preload、型別、main）；沒有 `vscode://` URL、`shell.openExternal` 的 VS Code 入口；檔案頁籤沒有「以 VS Code 開啟」。
- **主行程** `ipcMain.handle('shell:open-in-editor')`（`electron/main.ts:4066-4085`，本機 only、非 proxied、非 helper channel）：
  - 執行檔 = 自訂路徑（去頭尾引號）或預設 `code` / `code-insiders`（`main.ts:4068-4070`）。
  - `execFile(executable, ['--new-window', folderPath], { timeout: 10000, windowsHide: true }, cb)`（`main.ts:4071`）：陣列參數、**不經 shell**、env 繼承主行程 `process.env`（沒有另給 `env`）、stdout/stderr 接 pipe、**10 秒逾時**、等待程序**結束**才 resolve。
  - 錯誤時 `logger.error('Failed to open …', err)`；`ENOENT` → renderer `alert(vscodeNotFound)`（`Sidebar.tsx:581-583`），其他錯誤（`EXEC_ERROR`）renderer 不顯示任何東西。
- 歷史：此 handler 自 `32e3cf4d`（2026-04-13，T0077–T0082）起即為 `execFile` + `timeout: 10000`；`windowsHide` 來自 `ad6486af`。

### Q2：使用者這次操作的日誌（唯讀擷取）

來源：`<appData>/BetterAgentTerminal/Logs/debug-20261221-140640.log`（BAT v0.8.4 本次啟動）。其他今日／昨日 `debug-*.log` 與 `bat-scripts.log` 都沒有 VS Code 相關行。

- Settings（只看 VS Code 鍵）：`vscodeEditorType = 'code-insiders'`、`vscodeInsidersPath = 'C:\Program Files\Microsoft VS Code Insiders\Code - Insiders.exe'`（GUI 主程式，不是 `bin\code-insiders.cmd`）。
- 兩次點擊，各一筆 `[ERROR] Failed to open D:\ForgejoGit\@<專案C 中文名>\<專案C 資料夾> in C:\Program Files\Microsoft VS Code Insiders\Code - Insiders.exe: Command failed: …`（行 1559、1584）。錯誤內容是 VS Code 主程序自己寫到 stderr 的啟動日誌（`[main …] [AgentHost:stderr] …`、`DEP0169`），證明 VS Code 以**正常 GUI 模式**啟動，不是 Node 模式。
- 時間對照（UTC）：

  | 次 | VS Code 主程序最早的 stderr 行 | BAT 記錄失敗 | 推算啟動 → 失敗 |
  |---|---|---|---|
  | 1 | `06:26:22.707Z` | `06:26:30.766Z` | 點擊約 `06:26:20.7` → 約 10.0 s |
  | 2 | `06:26:44.480Z` | `06:26:51.480Z` | 點擊約 `06:26:41.4` → 約 10.0 s |

  （推論：起點以第一次點擊前 renderer 的 focus 行 `06:26:19.108Z` 與 VS Code 首行反推；兩次都落在 10 s 逾時。）
- 日誌只記 `err.message` 與 stack，沒有 `killed` / `signal` / exit code，所以 BAT 日誌本身看不出「被逾時殺掉」——這也是建議補記的原因（Q5）。

### Q3：對照實驗（實測，2026-12-21 14:33～14:34）

環境：repo 內 Electron `v45.2.1`（與 BAT 0.8.4 同版，`ELECTRON_RUN_AS_NODE=1` 當 Node 24 用）跑 scratchpad 腳本，`execFile` 選項與 `main.ts:4071` 逐字相同、env 去掉 `ELECTRON_RUN_AS_NODE`。實驗前確認沒有任何 VS Code / VS Code Insiders 程序在跑（`Get-Process` 0 個）；實驗結束以 `taskkill /T` 只關自己開的執行個體，之後再確認 0 個殘留。

| # | 條件 | 結果 |
|---|---|---|
| A | BAT 寫法，ASCII 資料夾（scratchpad 內），無既有執行個體 | `killed: true, signal: SIGTERM`，`elapsed 10.06s`；之後數秒內所有 VS Code 子程序自行結束 |
| B | BAT 寫法，專案C 資料夾，無既有執行個體 | 第 7 秒有 VS Code 視窗（MainWindowHandle ≠ 0）；`killed: true, signal: SIGTERM`，`elapsed 10.04s`；之後視窗與程序全數消失 → **重現使用者現象** |
| C | 建議修法：`spawn(exe, args, { detached: true, stdio: 'ignore' })` + `unref()` | 0.01 s 回報 spawned；第 15 秒視窗仍在、主程序存活 |
| D | BAT 寫法，專案C 資料夾，**C 的執行個體還開著** | 新程序轉交後 `elapsed 2.22s` 正常結束（`error: false`），專案C 視窗開在既有執行個體 → 開啟成功 |
| E | BAT 寫法，額外帶 `ELECTRON_RUN_AS_NODE=1` | `exit code 9`、`0.03s`、stderr `bad option: --new-window`，**根本不出現視窗** → 與使用者「開了就關」的現象不符 |
| F | 預設 `code-insiders`、預設 `code`、自訂 `…\bin\code-insiders.cmd`（同 `execFile` 選項） | `code-insiders` / `code` → callback `ENOENT`（`bin` 只有 `.cmd` 與無副檔名的 sh 腳本，`execFile` 不經 shell 找不到）；`.cmd` → `execFile` **同步丟出 `EINVAL`**（Node 18.20.2+ 的 CVE-2024-27980 修正：不經 shell 禁止執行 `.cmd`／`.bat`） |

### Q4：原因與影響範圍

- **原因（實測＋程式＋日誌）**：`main.ts:4071` 的 `timeout: 10000` 在 VS Code GUI 執行檔成為主程序時，於 10 秒把它殺掉。
- **與其他資料夾的關係（實測）**：與路徑內容無關。任何資料夾，只要點擊當下沒有同一版 VS Code（Insiders）開著，就一定在約 10 秒後關閉；已開著時則成功。使用者「專案C 每次都會」符合「平常從 BAT 開 VS Code 時，VS Code 本來沒開」。因已能以 ASCII 資料夾重現，不需請使用者再從 BAT 試別的資料夾，未向塔台提問。
- **排除項**：塔台方向 ①（`@`／中文參數被弄壞）——實驗 B 的視窗標題長度與 D 的成功開啟顯示路徑正確傳遞，A 以 ASCII 路徑同樣失敗；方向 ②（`ELECTRON_RUN_AS_NODE`）——日誌中 VS Code 以 GUI 模式寫出 `[main …]` 行，且 E 的帶變數行為（0.03 s exit 9、無視窗）與現象不符。
- **連帶發現（實測＋程式，與本 BUG 不同症狀）**：在目前的 Electron 45 / Node 24 下，Windows 上「以 VS Code 開啟」只有「自訂路徑填 GUI `.exe`」一種設定能把視窗叫出來（且受上述 10 秒問題影響）：
  - 留空（預設 `code` / `code-insiders`）→ `ENOENT` → 跳「找不到」alert（BUG-021／BUG-022 的處理路徑）。
  - 依 Settings 的 placeholder 填 `…\bin\code.cmd`（`src/components/SettingsPanel.tsx:531`、`:543`）→ `execFile` 在 Promise executor 內**同步丟出** `EINVAL` → `ipcMain.handle` 回 rejected promise → Sidebar 的 `await` 丟例外，沒有 alert、沒有日誌行（推論：未在 BAT 內實測，依 Node 行為與 `main.ts:4070-4071` 結構推得）。

### Q5：修法建議（只寫建議，未實作）

1. **`electron/main.ts` `shell:open-in-editor`（建議抽成 `electron/open-in-editor.ts` 純邏輯＋依賴注入，main 只接線）**：
   - 改用 `spawn(executable, ['--new-window', folderPath], { detached: true, stdio: 'ignore', windowsHide: true })`，`'spawn'` 事件 → `child.unref()` 並回 `{ success: true }`；`'error'` 事件 → `ENOENT` 照舊回 `ENOENT`、其他回 `EXEC_ERROR`。**不設逾時、不等程序結束、不接 stdout/stderr pipe**（VS Code 主程序會一直寫 stderr，pipe 也有 `maxBuffer` 風險）。
   - **Windows `.cmd`／`.bat`**：副檔名為 `.cmd`／`.bat`（含預設 `code` / `code-insiders` 在 PATH 上解析到的 `.cmd`）時，改經 `cmd.exe /d /s /c` 並正確引號（或解析 `bin\code.cmd` 同層上一層的 `Code.exe` / `Code - Insiders.exe` 直接執行，較單純，避免 shell 引號與 `%`、`&`、`^` 問題；路徑含 `@`／中文已實測無妨）。`spawn` 包在 try/catch，同步例外也回 `EXEC_ERROR`，不讓 IPC reject。
   - 日誌：失敗時補記 `code` / `signal`。另外現行會記完整工作區路徑（本次日誌含專案C 真名）；要不要改成只記路徑長度屬日誌政策，建議塔台一併裁示（推論：BAT 日誌是本機檔、不在公開 repo，但使用者附日誌回報 BUG 時會帶出去）。
2. **renderer `src/components/Sidebar.tsx:577-583`**：`EXEC_ERROR` 也顯示錯誤（目前只處理 `ENOENT`）；`await` 包 try/catch。
3. **Settings 文案 `SettingsPanel.tsx:531`／`:543` 與 `vscodePathHint`**：在修好 `.cmd` 之前，placeholder 指向 `.cmd` 會誤導；修好後可保留。
4. **影響其他入口／平台**：只有這一個入口。macOS / Linux 的 `code` 是 shell 腳本（`execFile` 可直接執行；它本身會 fork 後快速結束，所以目前不受 10 秒影響，推論，未實測）；改 `detached` + `unref` 後行為相同（VS Code CLI 照樣轉交）。遠端 profile 視窗呼叫的是本機 handler，開的是本機路徑，與現況相同不變。
5. **測試**：建議新增 `electron/__tests__/open-in-editor.test.ts`（vitest 收得到的位置）：以注入的假 `spawn` 驗證 ① 選項含 `detached: true`、`stdio: 'ignore'`、沒有 `timeout`，且呼叫 `unref()`；② `'error'` `ENOENT` → `{ type: 'ENOENT' }`；③ 同步丟出 → `EXEC_ERROR` 而非 reject；④ `.cmd` 路徑走 Windows 分支；另加 source guard：`shell:open-in-editor` handler 內不得出現 `execFile` / `timeout`。實機驗收：Windows 上沒有開著 VS Code 時從 BAT 開專案C 與 ASCII 資料夾，等 30 秒視窗仍在；預設空白、`.cmd`、`.exe` 三種設定各試一次。

### 落點檢查

- **結果**：PASS
- C-0：frontmatter `repo` = `better-agent-terminal`，`basename(REPO_ROOT)` = `better-agent-terminal` → PASS
- C-1：工單位於 `REPO_ROOT/_ct-workorders/` → PASS
- C-3：`affects_files` 只有本工單檔（`_ct-workorders/` 下）→ 不適用
- C-2：工單無 `branch` 欄位；目前 `main`
- `BAT_WORKSPACE_ID`：`cc0afc4a-57e9-4f41-b2ed-a2d8bac9e36b`（只記錄）
- `CT_MODE=yolo`、`CT_INTERACTIVE=0`、`CT_RUN_MODE` 未設、`CT_HOME` 未設（非 worktree）

### 驗收條件對照

- [x] Q1～Q5 各有結論；原因有實測（A／B／D／E）、程式（`main.ts:4071`）與日誌（兩次 10.0 s）證據，推論另標
- [x] 回報區 D176：專案C 一律寫代稱，家目錄寫 `<appData>`；無 key、無 `BAT_REMOTE_TOKEN` 值（commit 前以 grep 自檢）
- [x] 只 commit 本工單檔

### 遭遇問題

- 無阻塞。實驗腳本放在 session scratchpad，未進 repo；實驗只關閉自己開的 VS Code 執行個體（開始前與結束後皆確認系統上 0 個 VS Code 程序）。

### 互動紀錄

- [14:31] 開工；`CT_MODE=yolo`，研究範圍內可由日誌與實驗定論，未向塔台提問。

### Commit

- 開工：`c50eacbd`
- 收尾：本次 commit（只含本工單檔）

### 完成狀態

- **狀態**：DONE
- **session_id**：fb79b03a-fd14-4be6-9be1-4fba6e80b2ee

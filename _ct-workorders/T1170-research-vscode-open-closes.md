---
schema_version: 1
schema_kind: workorder
id: T1170
title: "研究：從 BAT 工作區以 VS Code 開啟專案C 資料夾，VS Code 開了就關（BUG-286）——找出原因與修法建議，不改程式"
type: research
status: IN_PROGRESS
started_at: "2026-12-21T14:31:48+08:00"
updated_at: "2026-12-21T14:31:48+08:00"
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
- **狀態**：IN_PROGRESS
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

（Worker 填寫）

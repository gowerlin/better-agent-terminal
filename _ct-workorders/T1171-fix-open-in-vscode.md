---
schema_version: 1
schema_kind: workorder
id: T1171
title: "修 BUG-286：「以 VS Code 開啟」不再 10 秒後關掉 VS Code；Windows 預設 `code`／`.cmd` 能用、失敗都提示、設定說明更正、補測試"
type: bugfix
status: IN_PROGRESS
started_at: "2026-12-21T14:39:32+0800"
updated_at: "2026-12-21T14:39:32+0800"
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
- **狀態**：IN_PROGRESS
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

（Worker 填寫）

---
schema_version: 1
schema_kind: workorder
id: T1090
title: "研究：BUG-272 claude Worker 派到新資料夾停在信任提示——claude CLI 有沒有只對該次 cwd 生效的信任方式（唯讀）"
type: research
status: DONE
waiting_user: "U-178"
repo: better-agent-terminal
project: maintenance
priority: P3
sizing: S
created_at: "2026-12-10T19:53:54+08:00"
started_at: "2026-12-10T19:56:33+08:00"
updated_at: "2026-12-10T20:07:15+08:00"
completed_at: "2026-12-10T20:07:15+08:00"
session_ids:
  - "74459bc5-09a2-49a6-bf19-0c75b6977ba5"
depends_on: []
related:
  - "BUG-272；T1087 回報區〈調查結論〉5 的 `launch-unconfirmed` 列與〈改善計畫〉4；U-175：B（D808）"
  - "對照：codex 派工信任 `src/lib/codex-dispatch-trust.ts`（T1038 / BUG-257，只信任該次 cwd、inline table）；agy 派工信任 `buildAgyPromptCommand`（T1037 / BUG-256，`--settings` 只放命令列）；CLAUDE.md「Worker 啟動確認（T0600，D154）」「BAT MCP shim」「BAT hooks 狀態」各節（claude 已用 `--settings=<file>` 注入 hooks、`--mcp-config=`）"
affects_files:
  - _ct-workorders/T1090-research-bug272-claude-folder-trust.md
renew_count: 0
互動模式: disabled
worker_question_timeout: 30
interaction:
  mode_hint: yolo
  interactive: false
  intervention_type: context-dependent
memory_overrides:
  - "🔴 唯讀：只能寫本工單檔（`git commit --only _ct-workorders/T1090-research-bug272-claude-folder-trust.md`）。不改產品程式、不改 BUG-272 與任何 `_ct-workorders/_*` 檔。不切分支、不 push。"
  - "🔴 不改使用者的 claude 設定：不寫 `~/.claude.json`、`<使用者資料夾>/.claude/` 下任何檔、不改專案 `.claude/settings*.json`。實測只在暫存目錄、以暫時的 `CLAUDE_CONFIG_DIR`（指向暫存目錄）啟動 claude，不送 prompt、不開 turn，看完提示就 Ctrl+C；結束後刪除暫存目錄。不得用使用者正在用的 BAT 或其中的分頁實測。"
  - "🔴 隱私（公開 repo，D176）：不貼權杖、env 值、家目錄（寫 `<使用者資料夾>`）、真名。"
  - "🔴 yolo：不得問使用者；判讀問題依 ct-exec § Questions For Tower 問塔台。"
---

# T1090 — 研究：claude Worker 的資料夾信任

## 研究目標

BAT 派 claude Worker 到 claude 沒信任過的資料夾時，claude 停在「信任這個資料夾？」提示（BUG-272）。codex、agy 派工已以「只對該次 cwd 生效」的方式自動信任；要決定 claude 能不能比照。

要回答：

1. claude CLI（BAT 內嵌版號與目前系統版各記一次）的資料夾信任存在哪裡（例：`~/.claude.json` 的 `projects.<path>.hasTrustDialogAccepted` 或其他）、何時出現提示、哪些啟動方式會跳過（`-p` / `--print`、`--dangerously-skip-permissions`、`--settings`、環境變數、managed settings 等）。以 `claude --help`、內嵌 CLI 的說明、官方文件與暫存目錄實測為依據。
2. 有沒有**只對該次 spawn cwd 生效、不寫使用者設定檔、不擴大權限**的方式；若只有「寫入 `~/.claude.json`」一種，評估風險（並行寫入、格式變動、使用者設定被改）。
3. 與 BAT 現有 claude 注入的相容性：`--settings=<dataDir>/bat-mcp/claude-settings.json`（只有 hooks）能不能帶信任設定、會不會影響 BAT hooks 的判定（`hooksStatus`）。
4. 建議：(a) 可安全自動信任 → 修法（位置、條件：只限 helper / 面板派工、使用者自訂參數已含相關設定時不加、resume 不加）與測試；(b) 不能 → 替代方案（例：`--wait-started` 回 `LAUNCH_UNCONFIRMED` 時在 stderr 或查詢回傳裡提示「可能停在信任提示」、文件說明）。

## 研究指引

- 先讀 codex / agy 的派工信任實作與 CLAUDE.md 對應節，比照其約束。
- 回報區：〈claude 的信任機制〉〈實測〉〈可行方案與風險〉〈建議〉。

---

## 回報區

### 完成狀態

- **狀態**：DONE（研究，唯讀；結論：claude 沒有「只對該次 cwd 生效、不寫使用者設定」的信任方式 → 建議走 (b) 替代方案）
- **session_id**：74459bc5-09a2-49a6-bf19-0c75b6977ba5
- **完成時間**：見 frontmatter `completed_at`

### 落點檢查

- **結果**：PASS
- C-0：frontmatter `repo` = `better-agent-terminal`，`basename(REPO_ROOT)` = `better-agent-terminal` → PASS
- C-1：工單在 `REPO_ROOT/_ct-workorders/` 下 → PASS
- C-3：`affects_files` 只有本工單（`_ct-workorders/` 下）→ 不適用
- C-2：工單無 `branch` 欄位（目前 `main`）→ 不適用
- `CT_HOME` 未設（非 worktree）；`BAT_WORKSPACE_ID` = `cc0afc4a-57e9-4f41-b2ed-a2d8bac9e36b`（只記錄）
- 模式：`CT_MODE=yolo`、`CT_INTERACTIVE=0`

### 版本

| 來源 | 版號 | 說明 |
|---|---|---|
| 已安裝 BAT 內嵌 claude（`resources/app.asar.unpacked/.../claude-code/bin/claude.exe`） | 2.1.331 | 與 `package-lock.json` 一致；實測主要對象 |
| 系統 claude（`<使用者資料夾>/.local/bin/claude`） | 2.1.339 | 實測同一組案例 |
| （參考）本 repo `node_modules` 內的 claude-code | 2.1.316 | 比 lock 舊，本機 `node_modules` 未更新；未拿來實測 |

### claude 的信任機制

依據：兩版 `claude --help`、內嵌 2.1.331 二進位內的程式字串（函式名是壓縮後的名稱，只當佐證）、官方文件（https://code.claude.com/docs/en/settings 、 /env-vars 、 /security）與下方實測。

1. **存放位置**：全域設定檔（`$CLAUDE_CONFIG_DIR/.claude.json`，未設時 `~/.claude.json`）的 `projects["<路徑>"].hasTrustDialogAccepted: true`。官方文件只說 `~/.claude.json` 存「per-project state such as trust decisions」，沒有記載鍵名；claude 自己的錯誤訊息會寫「set projects[<path>].hasTrustDialogAccepted: true in <config>」。
   - Windows 的鍵是**正斜線**路徑（`C:/…`）；反斜線的鍵不算（實測 B1 / B2）。
2. **判斷順序**（`qI()`）：`CLAUDE_CODE_SANDBOXED` 有值 → 一律視為信任；本次 session 已在對話框按過「Yes」→ 信任；`projects[<專案路徑>]` 為 true → 信任；否則從 cwd 往上找祖先目錄的 `projects[<祖先>]`。
   - **專案路徑**用 git 的「canonical root」：worktree 對應到主 checkout，所以主 checkout 已信任時，worktree 內也不提示（實測 W）。BAT 的 `--isolation worktree` 派工在主 repo 已信任時不受 BUG-272 影響。
   - **往上找的範圍**：不在 git repo 內 → 一路找到磁碟根（實測 C：上層已信任即不提示）；在 git repo 內 → 只找到 repo 根為止，repo 外層的信任不算（實測 D / D2）。
   - 設了 `CLAUDE_CODE_IGNORE_PERSISTED_TRUST` 或 `--ignore-persisted-trust` 時，已存的信任全部不算（只會讓提示更多）。
3. **何時出現提示**：互動模式、目錄沒信任紀錄時，在第一個畫面顯示「Quick safety check: Is this a project you created or one you trust? … ❯ No, exit / Yes, I trust this folder」，預設游標在「No, exit」；不回答就一直停著。Ctrl+C → 「Claude Code didn't start because this folder isn't trusted. Run claude again and choose Yes, or run it in another folder.」。按 Yes 後 claude 自己把 `projects[cwd].hasTrustDialogAccepted = true` 寫進全域設定（之後永久信任）。
4. **提示期間 hooks 不跑**：claude 把 hooks 擋到信任之後（程式字串 `loadHooksModulesHeldForTrust`、`hookModulesAwaitTrust`），所以 `SessionStart` 不送 → BAT 看到 `agentStarted: false`、`--wait-started` exit 8（`LAUNCH_UNCONFIRMED`）。與 BUG-272 的時間線一致（使用者按 Enter 後 2 s 才 `session-start`）。
5. **會跳過提示的啟動方式**：

   | 方式 | 跳過？ | 依據 | 能不能用在 BAT Worker |
   |---|---|---|---|
   | `-p` / `--print`、stdout 不是 TTY | 會 | `--help` 原文 | ❌ Worker 是互動 TUI |
   | `--dangerously-skip-permissions` | **不會** | 實測 F | — |
   | `--settings <file-or-json>`（含 `hasTrustDialogAccepted` / `projects`） | **不會** | 實測 E；信任只讀全域設定檔，不讀 settings 合併結果 | — |
   | managed settings | 沒有對應鍵 | 官方文件三頁皆無；程式字串無此類設定鍵 | — |
   | `--trust-workspace` | 只屬 `claude ultrareview` 與自架 runner 子命令 | 程式字串 | ❌ 互動 session 不認 |
   | SDK `initialize` 的 `workspaceTrust` | 只在 stream-json／SDK host 模式 | 程式字串（「Only send true after showing the user a trust dialog」） | ❌ PTY Worker 不是 SDK host |
   | 環境變數 `CLAUDE_CODE_SANDBOXED=1` | 會（**所有目錄**都視為信任） | 實測 G；官方文件未記載 | ⚠️ 內部變數，見〈可行方案與風險〉 |
   | 環境變數 `CLAUBBIT` | 會（跳過整個對話框） | 程式字串；官方文件未記載 | ⚠️ Anthropic 內部 bot 用，另有 16 處其他行為 |
   | 全域設定已有 `projects[cwd 或其祖先 / canonical root]` | 會 | 實測 B1 / C / D2 / W | 需寫使用者設定檔 |

### 實測

- **方法**：`@lydell/node-pty`（本 repo `node_modules`）以 120x40 PTY 啟動 claude；cwd 與 `CLAUDE_CONFIG_DIR` 都在 session 暫存目錄下的 `t1090-<版本>/`，每個案例一個新的設定目錄（預先寫 `{"hasCompletedOnboarding":true,"theme":"dark", …案例的 projects}`）；子程序 env 去掉 `BAT_*` / `CT_*` / `CLAUDE*` / `ANTHROPIC*` / `CODEX_*` / `ANTIGRAVITY_*`，另加 `DISABLE_AUTOUPDATER=1`、`CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC=1`。不送 prompt、不按 Yes；輸出安靜 3 s 後送 Ctrl+C 兩次並結束。判斷：輸出含「Quick safety check / Yes, I trust this folder」= 出現提示。結束後刪除整個暫存目錄（已確認只剩探測腳本本身）。沒有用到使用者的 BAT 或其分頁，沒有寫使用者的 claude 設定。
- **結果**（2.1.331 與 2.1.339 完全相同）：

  | 案例 | cwd | 設定 | 提示？ |
  |---|---|---|---|
  | A | 非 git 新目錄 | 無信任紀錄 | ✅ 出現 |
  | B1 | 同上 | `projects["C:/…/work"]` = true（正斜線） | ❌ 不出現 |
  | B2 | 同上 | `projects["C:\\…\\work"]` = true（反斜線） | ✅ 出現 |
  | C | 同上 | 上一層（非 git）= true | ❌ 不出現（claude 另寫入 cwd 的 `false` 條目） |
  | D | git repo 的子目錄 | repo **外層**目錄 = true | ✅ 出現 |
  | D2 | git repo 的子目錄 | repo 根 = true | ❌ 不出現 |
  | E | 非 git 新目錄 | `--settings=<file>`，檔內 `hasTrustDialogAccepted: true` 與 `projects[cwd]` | ✅ 出現 |
  | E2 | 同上 | `--settings=<file>`，只有 `hooks`（= BAT 注入的形狀） | ✅ 出現 |
  | F | 同上 | `--dangerously-skip-permissions` | ✅ 出現 |
  | G | 同上 | env `CLAUDE_CODE_SANDBOXED=1` | ❌ 不出現（claude 寫入 cwd 的 `false` 條目） |
  | W | 主 repo 的 git worktree（`.bat-worktrees/repo/T9999`，分支 `ct/T9999`） | 主 repo 根 = true | ❌ 不出現 |
  | W2 | 同上 | 無信任紀錄 | ✅ 出現 |

- 每個案例 claude 都會改寫自己的全域設定檔（啟動計數等），證實用到的是暫存的 `CLAUDE_CONFIG_DIR`。

### 可行方案與風險

1. **只對該次 cwd 生效、不寫使用者設定、不擴大權限的方式：沒有。** claude 2.1.331 / 2.1.339 的互動模式只認全域設定檔的持久紀錄，或兩個未記載的內部環境變數；命令列參數與 `--settings` 都帶不進信任（E、F）。codex（`-c projects=…`）與 agy（`--settings '{"trustedWorkspaces":[…]}'`）那種「只放命令列」的做法在 claude 沒有對應物。
2. **`CLAUDE_CODE_SANDBOXED=1` 放進 Worker 分頁 env**（不建議）：
   - 不是只對 cwd：該程序內**任何目錄**都視為信任（含 Worker 之後切到的目錄）；另有約 12 處用到它（目錄移動時的權限關卡、重新啟動時往下傳等），語意是「claude 跑在沙箱容器裡」，與 BAT 實際環境不符，會放寬其他檢查。
   - 未記載的內部變數，隨時可能改名或改語意；PTY env 會被 Worker 裡再起的 claude 繼承，範圍擴散。
3. **`CLAUBBIT`**（不建議）：Anthropic 內部 bot 用，跳過對話框之外還改 16 處行為。
4. **BAT 寫入 `~/.claude.json`（或 `CLAUDE_CONFIG_DIR`）的 `projects["<cwd 正斜線>"].hasTrustDialogAccepted = true`**（不建議預設做）：
   - **永久**信任，不只該次 session；等於 BAT 代使用者永久回答一個安全提示，與 codex / agy 的單次做法不對等。
   - 並行寫入：每個執行中的 claude session 都會整份改寫這個檔，claude 自己用一把鎖（官方文件 `CLAUDE_CODE_CONFIG_LOCK_WAIT_MS` 提到「the lock on `~/.claude.json`」），鎖的協定未記載、BAT 無法正確參與 → 可能蓋掉 claude 剛寫入的狀態（使用者資料遺失），或 BAT 的寫入被 claude 蓋掉（白做）。
   - 格式變動：鍵名與路徑寫法未記載（Windows 必須正斜線，實測 B2）；路徑大小寫、符號連結、UNC、canonical root 的規則都在 claude 內部。
   - 違反本工單的隱含原則「不改使用者的 claude 設定」，也和 codex / agy 修法（D666 / H-6：只放命令列）的方向相反。
5. **BAT 看到提示文字時代為按「Yes」**（技術上可行，需使用者決策，不建議預設）：派出的 Worker 在派工後短時間內輸出含提示文字時，以 `{ auto: true }` 送方向鍵＋Enter。
   - 優點：寫入由 claude 自己完成（有鎖、格式正確），範圍就是該 cwd。
   - 缺點：仍是**永久**信任；是 BAT 替使用者回答安全提示；靠比對畫面文字，claude 改字串就失效（失效時退回現況，不會更糟）。選項順序與按鍵本工單**未實測**（只看了畫面，沒有按）。若要做，應是 Settings 預設關的開關、只限 helper / 面板派工的 Worker 與該次 spawn cwd、resume 不做。
6. **替代方案（不改 claude 行為）**：
   - (b1) `LaunchSuspectWatcher`（`electron/terminal-blocked-state.ts`）的 `LAUNCH_SUSPECT_PATTERNS` 加 claude 信任提示的固定字串（例 `Yes, I trust this folder`），只記 `[agent-command] launch-suspect … pattern="claude folder trust"`；不改狀態、不改 exit code、不改契約。注意它的視窗是派工後 10 s（`LAUNCH_SUSPECT_WINDOW_MS`），claude 冷啟動通常在內，但要在修正單實機確認。
   - (b2) 在 (b1) 之上，`--wait-started` 回 `LAUNCH_UNCONFIRMED` 時若該分頁命中此樣式，stderr 多一行提示（例 `wait-started: hint FOLDER_TRUST_PROMPT`），或在 state 查詢加一個欄位。這是對 T0600 契約的**相加**改動（stdout / exit code 不變），要 CT 端同意格式後才做；CT 可據此提示使用者「到該分頁選 Yes」而不是當成啟動失敗。
   - (b3) 文件：`docs/agent-guide/worker-launch-confirmation.md` 的已知限制寫明「派到 claude 沒信任過的資料夾（非已信任 repo 的 worktree）會停在信任提示，`--wait-started` 回 `unconfirmed`；到分頁選 Yes 一次即可，之後該資料夾永久信任」。
   - 不需修的情況（實測）：已信任 repo 內的子目錄、已信任 repo 的 worktree（含 `.bat-worktrees`）、已信任的非 git 目錄底下的非 git 子目錄。

### 與 BAT 現有 claude 注入的相容性

- `--settings=<dataDir>/bat-mcp/claude-settings.json` **不能**帶信任設定：claude 不從 settings 讀信任（實測 E）；只有 hooks 的設定檔也不影響提示是否出現（實測 E2）。所以 BAT 的 `--settings` / `--mcp-config=` 注入與信任無關，改不改都不會讓 BUG-272 變好或變壞。
- `hooksStatus`：提示期間 claude 擋住所有 hooks，BAT 收不到任何 hook 回報；依 `computeHooksStatus`（`electron/claude-hooks-status.ts`）此時分頁是 `none`（有啟動紀錄 → `launch.reason ?? 'no-report'`），使用者按 Yes 後第一個 hook 回報到達即變 `ok (injected, …)`。這是程式閱讀的推論，本工單沒有在 BAT 內實測。若採 (b2)，要注意不要把這段 `none` 誤報成 hooks 壞掉（例如 `--set-role` 的 2 s 等待只發生在塔台，Worker 不受影響）。

### 建議

- **結論**：(b)。claude 目前沒有可安全自動信任的方式；不採 2（內部 env）、3（內部 env）、4（寫使用者設定檔）。
- **建議開修正單**（範圍小，可與其他低優先項一起排）：
  1. (b1) `LAUNCH_SUSPECT_PATTERNS` 加 claude 信任提示字串，只記日誌；單元測試比照既有樣式（含跨 chunk 與 ANSI）。
  2. (b3) 文件補已知限制（worker-launch-confirmation.md；CLAUDE.md「Worker 啟動確認」節加一句連結即可）。
  3. (b2) 是否要讓 `--wait-started` / 查詢帶出提示，交塔台與 CT 端決定格式（相加、不改 exit code）；同意後再做。
- **方案 5（代按 Yes）**：只在使用者明確要「派到新資料夾也全自動」時再議；要做就 Settings 預設關、只限派工 Worker 的 spawn cwd、resume 不做，並先實測按鍵順序。
- **給 CT 端的備註**（不屬 BAT）：CT 驗收若需要新 repo，改用「已信任 repo 的 worktree」可避開提示（實測 W）；在已信任目錄底下 `git init` 的新 repo 仍會提示（實測 D）。
- **殘留風險**：結論依 2.1.331 / 2.1.339；claude 日後若加入命令列信任參數（例 `--trust-workspace` 擴及互動模式），應改走與 codex / agy 相同的單次信任做法。

### 遭遇問題

- 本 repo 的 `node_modules/@anthropic-ai/claude-code` 是 2.1.316，比 `package-lock.json`（2.1.331）舊（本機未重新 `npm ci`）；實測改用已安裝 BAT 內嵌的 2.1.331，不影響結論。
- node-pty 在程序結束後印 `AttachConsole failed`（`conpty_console_list_agent.js`），是殺程序後的雜訊，不影響結果。

### 互動紀錄

- [19:56] 開工；yolo、無待塔台決策。全程無提問。

### 子代理與 Workflow 使用

| 種類 | 數量 | 用途 | 唯讀（怎麼保證） | tokens | 備註 |
|---|---|---|---|---|---|
| 子代理（Agent 工具，web-fetch） | 1 | 讀官方文件 settings / env-vars / security 三頁，查信任相關記載 | 是（web-fetch 只有 WebFetch 工具） | ~123k（工具回報） | 主 agent 以 `--help` 原文與實測交叉核對 |

### 變更檔案

- `_ct-workorders/T1090-research-bug272-claude-folder-trust.md`（本工單；唯一變更）

### Commit

- 只 commit 本工單（`git commit --only`）；無產品變更。

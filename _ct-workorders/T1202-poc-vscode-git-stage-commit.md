---
schema_version: 1
schema_kind: workorder
id: T1202
title: "PoC（PLAN-081 路線 C）：移植 VS Code `extensions/git` 的 `git.ts`（status / add / reset / commit＋`GitStatusParser`），Git 面板加 stage / unstage / commit；本機與 headless 共用"
type: implementation
status: DONE
repo: better-agent-terminal
project: PLAN-081
priority: P2
sizing: L
isolation: worktree
created_at: "2027-01-02T14:58:56+08:00"
started_at: "2027-01-02T15:00:48+08:00"
updated_at: "2027-01-02T15:25:10+08:00"
completed_at: "2027-01-02T15:25:10+08:00"
session_ids:
  - "a2814a40-cc35-4f13-b8bb-398fd45cf218"
depends_on:
  - T1199
related:
  - "U-299：C（D1148）：使用者選現在開 PoC"
  - "T1199 研究報告 `_ct-workorders/research/T1199-vscode-git-extension-reuse.md` §2 路線 C、§5 功能差距、§7 推薦與 PoC（範圍與驗收照它）；量測基準 `microsoft/vscode` @ `3d82c900b387d9694f7bdc6ebda7218fb334b910`"
  - "BAT 現有 Git：`electron/handlers/git.ts`（`registerGitHandlers`，main.ts 與 `electron/remote/headless-entry.ts` 共用）、`electron/git/git-ipc.ts`、`electron/remote/protocol.ts`（`PROXIED_CHANNELS`）、`electron/remote/path-aware-channels.ts`、`electron/preload.ts`、`src/types/electron.d.ts`、`src/components/GitPanel.tsx`"
  - "CLAUDE.md「Child Process Spawning」「Type check」「Frontend unit tests」「遠端 Tower 通知（PLAN-036 K）」（`HELPER_CHANNEL_ROLES`）「Packaging / Release 前置檢查」（安裝檔白名單）「Logging」（`[git] slow`，T1100）各節；「CLAUDE.md 撰寫規則（T0595）」"
affects_files:
  - electron/git/vscode-git/**
  - electron/handlers/git.ts
  - electron/remote/protocol.ts
  - electron/remote/path-aware-channels.ts
  - electron/remote/headless-channel-status.ts
  - electron/preload.ts
  - src/types/electron.d.ts
  - src/components/GitPanel.tsx
  - src/components/git-panel/**
  - src/styles/**
  - src/locales/en.json
  - src/locales/zh-TW.json
  - src/locales/zh-CN.json
  - electron/__tests__/**
  - src/components/__tests__/**
  - docs/agent-guide/git-write-operations.md
  - docs/agent-guide/README.md
  - CLAUDE.md
  - _ct-workorders/T1202-poc-vscode-git-stage-commit.md
renew_count: 0
worker_question_timeout: 30
interaction:
  mode_hint: yolo
  interactive: false
  intervention_type: context-dependent
memory_overrides:
  - "🔴 範圍只有 PoC：stage / unstage（整檔）、commit（含 amend 與否由 Worker 判斷，做不完就只做一般 commit）、變更清單勾選與提交框。🔴 不做：fetch / pull / push 與 askpass、逐段 / 逐行 stage、diff 檢視、衝突處理、stash、分支操作；不改既有 `git:*` channel 的行為與回傳（既有的同步 `execFileSync` 不動）。"
  - "🔴 移植與授權：把 `microsoft/vscode` @ `3d82c900b387d9694f7bdc6ebda7218fb334b910` 的 `extensions/git/src/git.ts` 裡需要的部分（`Git` / `Repository` 的 `getStatus`、`add`、`reset`、`commit` 與其呼叫鏈，`GitStatusParser`，以及 `util.ts` 用到的函式）複製到 `electron/git/vscode-git/`；每個移植檔檔頭保留原 MIT 版權聲明並寫來源路徑與 commit，目錄放一份 `LICENSE.txt`（原文）。不帶遙測（`@vscode/extension-telemetry`、`aiKey`）。`vscode` 符號換成本地 shim（設定、日誌走 `logger`、`Uri` 換成路徑字串、`CancellationToken` 換成 `AbortSignal`）；🔴 模組不 import electron（headless 要能用），不在 import 期取 `app.getPath`。原始碼只從 GitHub 讀，可 sparse / shallow clone 到系統暫存目錄，不執行其中任何 script，用完刪除。"
  - "🔴 子程序（CLAUDE.md「Child Process Spawning」）：一律 `execFile` / `spawn`＋陣列參數＋timeout（status 5 s、add / reset 30 s、commit 60 s，可依實測調整並寫理由），`GIT_TERMINAL_PROMPT=0`，Windows 帶 `-c core.longpaths=true`；上游寫死字串的 `cp.exec`（例 `findGit` 的 `which git`）與沒有 timeout 的 `spawn` 一律改掉。路徑參數放在 `--` 之後，每個路徑 resolve 後必須在該 repo 根目錄之下，否則拒絕；commit 訊息以 stdin（`-F -`）或單一 argv 元素傳，不經 shell。"
  - "🔴 新 channel `git:stage` / `git:unstage` / `git:commit`：經 `registerHandler`（`registerGitHandlers`，本機與 headless 共用），加進 `PROXIED_CHANNELS` 與 `path-aware-channels.ts`（遠端路徑轉換），🔴 不加進 `HELPER_CHANNEL_ROLES`，handler 另以 `ctx.helper` 拒絕（helper / Worker 權杖不能寫 git）；參數在 handler 內收窄驗證（IPC 參數不在執行期驗證）。新 channel 用非同步 `spawn`，不得卡主行程。日誌只記子命令名、檔案數、毫秒與結果，不記路徑內容與 commit 訊息。"
  - "🔴 不新增執行期相依：`which` / `byline` / `file-type` 能不用就不用（改寫成 Node 內建）；真的需要時先問塔台（新增相依要塔台決策，且要加進安裝檔白名單，T0546）。不跑 `npm install <pkg>`；worktree 沒有 `node_modules` 時以 junction 指到主 checkout，收尾移除。"
  - "🔴 不回歸（CLAUDE.md No Regressions）：Git 面板既有功能（狀態、log、diff、提交圖、GitHub 連結）照舊；沒有 git repo 的工作區、遠端舊 bat-server（沒有新 channel）時按鈕停用並顯示原因，不報錯。Dialog 若有新增，照「Dialog 不因點擊外部關閉」規則（`ModalOverlay`、[X]、`onEscape`）。"
  - "🔴 測試：移植 `git.test.ts` 裡 `GitStatusParser` 相關測試到 vitest 收得到的位置（照 `vite.config.ts` `test.include`，不放 `tests/`）；新增 handler 測試（暫存目錄的真 git repo：stage → unstage → stage → commit，路徑逃出 repo 被拒、helper 呼叫被拒、timeout）；headless 路徑至少一個測試（沿用既有 headless handler 測試的做法）。"
  - "🔴 驗收關卡：`npm run typecheck` = 0、`npm run typecheck:electron` = 0、`npm run test:unit` 綠（負載逾時的既知偶發測試單跑通過即可，回報區寫明）、`npx vite build` exit 0；本機實機（`npm run dev` 或建置後）對一個暫存 repo 做一次 stage → commit 並截圖留 temp；WSL 遠端實機 Worker 做不到就寫「未驗」，由塔台交使用者（不算 PARTIAL）。"
  - "🔴 公開 repo（D176）：程式、測試、docs、回報區不寫家目錄路徑、客戶名、權杖。yolo：不得問使用者；問題依 ct-exec § Questions For Tower 問塔台。Git：只 commit `affects_files` 與〈允許的連帶修改〉範圍內的檔；不 push。"
---

# T1202 — PoC：Git 面板 stage / unstage / commit（移植 VS Code `git.ts`）

## 元資料
- **工單編號**：T1202
- **任務名稱**：PLAN-081 路線 C 的最小 PoC
- **狀態**：DONE
- **建立時間**：2027-01-02 14:58 (UTC+8)
- **intervention_type**：context-dependent
- **允許的連帶修改**：
  - `CLAUDE.md`：只新增一節（≤ 6 行，照「CLAUDE.md 撰寫規則」：用途、必守規則、唯一實作位置、連到 docs），同時在其他節把細節移到對應 docs 檔，讓總字元數 ≤ 100,000（目前 99,991）；不改任何 `##` 標題。
  - 既有 source guard 測試因新增 channel 需要更新計數或清單時（例：proxied / path-aware channel 綁定測試），可改該測試的預期值，回報區逐一列出原因。

## 工作量預估
- **預估規模**：大（T1199 估 1～2 人週）
- **Context Window 風險**：中
- **降級策略**：先完成後端（移植＋三個 channel＋測試）與最簡單的 UI（勾選＋提交框），amend、i18n 以外的細節做不完回報 PARTIAL 並列出剩餘項。

## 背景

T1199 結論：VS Code 內建 git 延伸模組「直接用」不划算，「只移植 `git.ts` 的 CLI 包裝與解析」划算（3,670 行、只用 7 個 `vscode` 符號、MIT）。使用者選現在開 PoC（U-299：C）。目標是驗證移植方式可行，讓 BAT 的 Git 面板能做最基本的寫入操作，並在本機與遠端（headless bat-server）共用同一套實作。

## 任務指令

1. 讀 T1199 報告 §2（路線 C）、§5、§7 與 BAT 現有 git 實作（frontmatter `related`）。
2. 照 memory_overrides 第 2 點移植 `git.ts` 需要的部分到 `electron/git/vscode-git/`，寫 shim，保留授權聲明。
3. 新增 `git:stage` / `git:unstage` / `git:commit`（第 3、4 點），preload 與型別。
4. `GitPanel.tsx`：變更清單每列加勾選（已 stage / 未 stage 分組或標示），提交框＋送出鈕；成功後重新整理狀態；失敗顯示 git 的錯誤摘要。三個語系補字串。
5. 測試（第 7 點）、docs `docs/agent-guide/git-write-operations.md`（唯一實作位置、移植來源與 commit、授權、channel 與安全規則、已知限制、之後怎麼跟上游）並在 `docs/agent-guide/README.md` 索引加一列；CLAUDE.md 照〈允許的連帶修改〉加一節。
6. 驗收關卡（第 8 點），回報。

## 預期產出
- 產品程式與測試（affects_files）。
- `docs/agent-guide/git-write-operations.md`。

## 驗收條件
- 本機暫存 repo：勾選兩個檔 stage → 取消一個 → commit 成功，`git log` 有新 commit、`git status` 與畫面一致。
- helper 權杖呼叫三個新 channel 都被拒；路徑逃出 repo 被拒；沒有 repo 時按鈕停用。
- 既有 Git 面板功能不回歸；typecheck ×2 = 0、test:unit 綠、vite build 成功。
- 移植檔都有 MIT 聲明與來源 commit；沒有新增執行期相依（或已經塔台同意）。

## Sub-session 執行指示

### 執行步驟
照〈任務指令〉1～6。遇到範圍或授權、相依的判斷，問塔台。

---

## 回報區

> 以下由 sub-session 填寫，請勿在指揮塔 session 中編輯

### 完成狀態
- **狀態**：DONE（Worker 步驟全部完成；WSL 遠端實機照工單寫「未驗」，由塔台交使用者，不算 PARTIAL）
- **session_id**：a2814a40-cc35-4f13-b8bb-398fd45cf218
- **落點檢查**：PASS。C-0 `repo` = `better-agent-terminal`，`basename "$CT_HOME"` = `better-agent-terminal`；C-1 工單在 `$CT_HOME/_ct-workorders/` 下；C-3 `affects_files` 抽查（`electron/handlers/git.ts` 等）存在；C-2 無 `branch` 欄位。`CT_HOME` 已設、`CT_WORKTREE_BRANCH` = `ct/T1202`、`BAT_WORKSPACE_ID` = `8f9f46c0-94d8-40b7-88b4-731e5fd88bbf`（僅記錄）。`CT_MODE=yolo`、`CT_INTERACTIVE=0`、`CT_RUN_MODE` 未設。
- **提問**：無（範圍內的判斷自行決定並記在下方〈判斷與偏離〉）
- **驗收條件**：
  | 條件 | 結果 | 證據 |
  |---|---|---|
  | 本機暫存 repo：勾兩檔 stage → 取消一個 → commit，`git log` 有新 commit、`git status` 與畫面一致 | PASS | 隔離 runtime 啟動建置後的 BAT（e2e fixture `launchIsolated`，不碰使用者的 userData / Terminal Server），暫時 spec 驅動：勾 `alpha.txt`、`beta.txt` → `git diff --cached` = 兩檔；取消 `beta.txt` → 只剩 `alpha.txt`；提交 → `git log -1` = `T1202 demo commit`、commit 只含 `alpha.txt`、`git status` = ` M README.md` / `?? beta.txt`，畫面「已暫存 0／變更 2（README.md、beta.txt）」與提交紀錄新列一致。截圖 4 張留在 `%TEMP%\ct-T1202\shots\`（`1-before.png`、`2-staged-two.png`、`3-message.png`、`4-committed.png`）；暫時 spec 跑完已刪、沒有 commit |
  | helper 權杖呼叫三個新 channel 都被拒 | PASS | 四個 channel（含 `git:changes`）都不在 `HELPER_CHANNEL_ROLES`；wss 上 tower / worker 權杖 → `Forbidden: channel-not-allowed`（`headless-git-write.test.ts`）；handler 另以 `ctx.helper` 回 `FORBIDDEN`，且沒有東西被暫存 / 提交（`git-write-handlers.test.ts`） |
  | 路徑逃出 repo 被拒 | PASS | `../x`、repo 外絕對路徑、`.`、空字串、`dir/../../x`、NUL、混一個壞路徑 → `PATH_OUTSIDE_REPO` / 拒絕，`git diff --cached` 為空 |
  | 沒有 repo 時按鈕停用 | PASS | 非 repo 工作區面板照舊顯示「不是 Git 儲存庫」，沒有勾選與提交框（UI 測試）；四個 channel 對非 repo 回 `NOT_A_REPO`；舊 bat-server（`No handler for channel: git:changes`）→ 唯讀舊清單＋提交框停用並顯示原因、不報錯（UI 測試） |
  | 既有 Git 面板功能不回歸 | PASS | 選提交紀錄 → 檔案清單 → diff 照舊（UI 測試）；既有 `git:*` handler 沒改（同步 `execFileSync` 不動），`git:status` 回傳不變（handler 測試）；既有 `git-handlers.test.ts`、`headless-git.test.ts` 全綠 |
  | typecheck ×2 = 0、test:unit 綠、vite build 成功 | PASS | 在 `5aa734d9` 上：`npm run typecheck` exit 0、`npm run typecheck:electron` exit 0、`npx vite build` exit 0、`npm run test:unit` exit 0（720 檔通過 / 2 skipped，12,535 tests），另跑 `npm run test:legacy` exit 0（33 / 33） |
  | 移植檔都有 MIT 聲明與來源 commit；沒有新增執行期相依 | PASS | `git.ts` / `util.ts` / `constants.ts` / `vscode-git-parser.test.ts` 檔頭保留上游 Microsoft MIT 聲明＋來源路徑與 `3d82c900b387d9694f7bdc6ebda7218fb334b910`；`LICENSE.txt` 與上游 blob 逐位元組相同（`cmp`）；`package.json` 沒動，`which` / `byline` / `file-type` 都沒用 |
  | WSL 遠端實機 | 未驗 | Worker 做不到，由塔台交使用者。已有的遠端證據：headless harness（真 wss＋真 git）stage → unstage → commit 通過、四個 channel 在 `PROXIED_CHANNELS`＋`path-aware`（只轉 cwd） |

### 產出摘要
- **移植（`electron/git/vscode-git/`）**：`git.ts`（`Git` exec / spawn / stream、`GitError`、`getGitErrorCode`、`GitStatusParser`、`Repository` 的 `getStatus` / `add` / `revert` / `reset` / `commit` / `handleCommitError` / `sanitizeRelativePath`）、`util.ts`（用到的 7 個函式）、`constants.ts`（`GitErrorCodes`、`CommitOptions`）、`LICENSE.txt`（原文）。BAT 改動處都標 `BAT (T1202)`：`vscode` 符號 → `vscode-shim.ts`（設定回預設、`silentLog`、`CancellationToken` → `AbortSignal`、`Uri` → 路徑字串）；每個子程序 timeout（逾時 Windows 以既有 `killProcessTree` 收整棵樹）；被 signal 結束視為失敗（上游把 `null` exit code 當成功）；基底 env 可注入（headless 用去掉 `BAT_*` 的 env）；`GIT_TERMINAL_PROMPT=0`；Windows `-c core.longpaths=true`；`windowsHide`。不帶遙測、沒有 `findGit` 的 `cp.exec('which git')`。模組不 import electron、import 期不做事。
- **服務（BAT 自寫）**：`bat-git-service.ts` `createGitWriteService`：參數收窄、`rev-parse --show-toplevel` 找根、`resolveRepoPaths`（每個路徑嚴格在根下，否則整個請求拒絕）、同一 repo 寫入序列化、timeout（status 5 s、add / reset 30 s、commit 60 s、rev-parse 5 s，理由寫在 docs）、錯誤碼對應、`[git-write] <op> files=<n> <ms>ms <result>` 日誌（不含路徑、訊息、git 輸出）。commit 訊息經 stdin（`--file -`）。
- **channel**：`git:changes`（唯讀，分開 index / worktree 狀態）、`git:stage`、`git:unstage`、`git:commit`（含 amend）；`registerGitHandlers` 內註冊（本機與 headless 共用）、`PROXIED_CHANNELS`、`PATH_ARG_SCHEMA`（`first-string`）、`headless-channel-status.ts` 註記；preload 與 `src/types/electron.d.ts`；型別唯一定義 `src/components/git-panel/git-write-types.ts`。
- **畫面**：`GitPanel.tsx` 選「未提交的變更」時第二欄改為 `WorkingChangesPanel.tsx`（已暫存 / 變更兩組勾選、rename 送新舊兩個路徑、提交框＋「修改上一次提交」＋Ctrl+Enter、成功顯示短 hash 並重新整理提交紀錄而不關閉欄、失敗顯示錯誤說明＋git 訊息）；`git-changes-model.ts`（純函式）；`file-browser.css` 樣式；三語系 `git.write.*`。沒有新增 Dialog。
- **測試**：`electron/__tests__/vscode-git-parser.test.ts`（上游 14 個：`GitStatusParser` 12、`splitInChunks`、`path helpers`）、`git-write-handlers.test.ts`（13：真 git 流程、路徑逃出、收窄、nothing to commit、amend、非 repo、helper 拒絕、hook 內看 `GIT_TERMINAL_PROMPT=0` / `core.longpaths=true`、訊息含特殊字元原樣、commit 逾時且之後沒有補上 commit、日誌不含路徑與訊息、既有 `git:status` 不變）、`headless-git-write.test.ts`（3：wss 流程＋root commit 的 `rm --cached`＋tower / worker 權杖被拒）、`src/components/__tests__/git-panel-write-t1202.test.tsx`（9）。
- **文件**：`docs/agent-guide/git-write-operations.md`（唯一實作位置、移植來源與 commit、授權、shim 對照、BAT 改動清單、channel 表、錯誤碼、timeout 理由、遠端 / 舊 server、已知限制、跟上游步驟、驗證）、`docs/agent-guide/README.md` 索引一列、CLAUDE.md 新增「## Git 面板的寫入操作（PLAN-081 / T1202）」一節（3 行＋標題，放在「Child Process Spawning」之後）。
- **連帶修改**（〈允許的連帶修改〉）：
  - `CLAUDE.md`：為維持 ≤ 100,000 字元（改後 99,991，與改前相同），把三行改寫得較短（🔴 規則都保留）：`CLAUDE.md:420`「遠端 Tower 通知」唯一實作那行、`CLAUDE.md:509`「選單開著時的回答」、`CLAUDE.md:249`「被中斷的 agent 分頁」；原文逐字移到對應 docs 檔最後的〈CLAUDE.md 原文（T1202 移出）〉：`docs/agent-guide/remote-tower-notify.md`、`docs/agent-guide/notify-hold.md`、`docs/agent-guide/terminal-server-recovery.md`。沒有改任何 `##` 標題。
  - `electron/remote/__tests__/path-aware-channels-coverage.test.ts`：source guard 要求每個 `PATH_ARG_SCHEMA` channel 都有 fixture，補四個新 channel 的 fixture（只轉 cwd）。
  - `electron/__tests__/git-handlers.test.ts`（在 affects_files 內）：`registerGitHandlers` 註冊的 channel 清單 21 → 25。
- **Commit**：產品 `5aa734d9`（`ct/T1202`，32 檔）；工單 commit 在 `$CT_HOME`（見下）。未 push。

#### 判斷與偏離（yolo，範圍內自行決定）
1. **多一個唯讀 channel `git:changes`**：既有 `git:status` 把 index / worktree 兩欄合成一欄（`status.trim()`），分不出已暫存與未暫存，而工單不允許改既有 channel 的回傳；`getStatus`＋`GitStatusParser` 本來就在移植範圍。它同時是舊 bat-server 的能力偵測（`No handler` → 停用並說明）。與三個寫入 channel 同規則（不進 `HELPER_CHANNEL_ROLES`、拒 `ctx.helper`）。
2. **unstage 用上游 `Repository.revert('HEAD', paths)`**（`git reset -q HEAD -- <paths>`；沒有 commit 時 `rm --cached -r`）：這是 VS Code「取消暫存」實際走的路徑；上游 `reset(treeish, hard)` 是整棵樹的 soft / hard reset，照工單一併移植但沒有 channel 呼叫它。
3. **amend 有做**：勾「修改上一次提交」；訊息留空時沿用原訊息（`--no-edit`）。
4. **逾時收整棵程序樹（Windows）**：`cmd\git.exe` 是啟動器，只 kill 它會讓真正的 git 等 hook 跑完後照樣提交（「回報逾時但 commit 還是進去」）；改用既有 `killProcessTree`，測試以 pre-commit `sleep 4`＋800 ms timeout 驗證逾時後 5 s 內沒有 commit 補上。
5. **移植檔保留上游排版**（tab、分號），方便之後對上游 diff；`catch (err)` 三處加 `: any`（BAT 開著 `useUnknownInCatchVariables`）。
6. **型別 SoT 放在 `src/components/git-panel/git-write-types.ts`**（affects_files 內），host 服務以 type-only import 引用（建置時抹除，headless 不受影響）。

#### 相依與安裝檔
- 沒有新增任何執行期相依；`package.json` / `build.files` 白名單不需要改（新程式都在 main bundle 內，`vite build` 產物 `dist-electron/main-*.js` 含 `[git-write]` 與 `core.longpaths=true`）。
- 上游原始碼：只從 GitHub sparse＋shallow clone（`--filter=blob:none`，只取 5 個檔）到系統暫存目錄，沒有執行其中任何 script，用完已刪除。
- worktree 沒有 `node_modules`：以 junction 指到主 checkout，收尾已移除（主 checkout 的 `node_modules` 不受影響）。

### 互動紀錄
- [15:00] Worker 啟動（`CT_MODE=yolo`、`CT_INTERACTIVE=0`），落點檢查 PASS，改 IN_PROGRESS（`fa022982`，`$CT_HOME`）。
- [15:04] 讀 T1199 報告與既有 git 實作 → 判斷需要 `git:changes`（見〈判斷與偏離〉1），自行決定、不問塔台（範圍內、錯了改動小）。
- [15:10] handler 測試首跑 1 失敗（測試自己少帶 `-uall`），修測試後 13 / 13。
- [15:11] path-aware 覆蓋測試要求新 channel 的 fixture → 依〈允許的連帶修改〉補上。
- [15:16] 第一次完整 `test:unit`：1 失敗 = `git-handlers.test.ts` 的 channel 清單（預期中），更新預期值。
- [15:19] 實機 e2e：Playwright `.check()` 對受控勾選框報「狀態沒變」（要等 `git add` 完成才換組，屬預期），改用 `.click()`；比對字串 `.trim()` 吃掉 ` M` 前空白，改 `.trimEnd()` 後 PASS。
- [15:22] 在 `5aa734d9` 上重跑全部關卡，全綠。

### Renew 歷程
無

### 遭遇問題
- 無阻塞。`test:unit` 沒有出現負載逾時的偶發失敗（兩次完整執行都綠）。
- 未做：`npm run build:server-bundle`（會下載 / 打包遠端 runtime，不在工單關卡內）；headless 相容性以 in-process headless harness（真 wss＋真 git）與 `headless-electron-free.test.ts` 驗證。
- 已知限制（詳見 docs）：沒有 askpass（需要密碼的 GPG 簽章會等到 60 s 逾時）；只做整檔；衝突檔可勾選但沒有特別提示；`Repository.kind` 沒有計算（沒有程式讀它）；taskkill 失敗時才退回 `child.kill()`。

### 隔離分支證據
- **branch**：`ct/T1202`
- **base_sha**：`9ae7ef0581ab7acea8052fa307ebd416d696d14b`
- **validated_sha**：`5aa734d9d19fdc1454fd7827450f1d8a7413a0fa`（typecheck ×2、vite build、test:unit、test:legacy 都在這個 commit 上重跑）
- **head_sha**：`5aa734d9d19fdc1454fd7827450f1d8a7413a0fa`（= validated_sha）
- `git -C "$CT_WORKTREE" status --porcelain`：空

### 回報時間
2027-01-02T15:23:57+08:00

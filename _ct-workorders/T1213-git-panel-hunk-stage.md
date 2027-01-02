---
schema_version: 1
schema_kind: workorder
id: T1213
title: "Git 面板逐段 stage / unstage P1（PLAN-081）：host 重建 index blob（方案 C）＋「已暫存」/「變更」各看自己的 diff＋hunk「暫存此段」/「取消暫存此段」"
type: implementation
status: DONE
repo: better-agent-terminal
project: PLAN-081
priority: P2
sizing: M
isolation: worktree
credit: api
api_max_budget_usd: 15.21
api_cost_usd: 6.86
created_at: "2027-01-02T17:42:51+08:00"
started_at: "2027-01-02T17:44:26+08:00"
updated_at: "2027-01-02T18:00:42+08:00"
completed_at: "2027-01-02T18:00:42+08:00"
session_ids:
  - "0ef7da58-4826-4a5d-9812-5e645d6c6953"
depends_on: []
related:
  - "U-312：A（D1176）；U-311：A（D1174）；T1210 研究（D1170）報告 `_ct-workorders/research/T1210-git-partial-stage-diff.md`：§4.2 方案 C、§4.3 PoC 案例（全部要變成單元測試）、§4.4 邊界與規則、§5 遠端 channel 形狀、§6 P1 範圍"
  - "T1202 PoC（stage / unstage / commit）、T1211 衝突標示、T1212 fetch / pull / push（`git.ts` 已有 `onOutput` / `idleTimeoutMs`、`refusingAskpassEnv`，本單在其上加 Buffer 版 exec）；都已在 `main`"
  - "CLAUDE.md「Git 面板的寫入操作（PLAN-081 / T1202）」「Child Process Spawning」「遠端 Tower 通知（PLAN-036 K）」（`HELPER_CHANNEL_ROLES`）；`docs/agent-guide/git-write-operations.md`"
affects_files:
  - electron/git/vscode-git/**
  - electron/handlers/git.ts
  - electron/preload.ts
  - electron/remote/headless-channel-status.ts
  - electron/remote/path-aware-channels.ts
  - electron/remote/protocol.ts
  - electron/remote/__tests__/path-aware-channels-coverage.test.ts
  - electron/__tests__/**
  - src/components/git-panel/**
  - src/components/GitPanel.tsx
  - src/types/electron.d.ts
  - src/styles/file-browser.css
  - src/locales/en.json
  - src/locales/zh-TW.json
  - src/locales/zh-CN.json
  - src/components/__tests__/**
  - docs/agent-guide/git-write-operations.md
  - CLAUDE.md
  - _ct-workorders/T1213-git-panel-hunk-stage.md
renew_count: 0
worker_question_timeout: 0
interaction:
  mode_hint: yolo
  interactive: false
  intervention_type: context-dependent
memory_overrides:
  - "🔴 範圍＝T1210 報告 §6 的 P1，不做 P2（逐行選取）與 P3（上色、並排、虛擬捲動）：新 channel `git:file-diff(cwd, path, side: 'unstaged' | 'staged')` 與 `git:stage-hunks`（名稱可依 §5 調整，例 `git:stage-lines` 但只收整個 hunk），形狀照報告 §5：只傳 hunk 索引與 host 算的 `diffId`，不傳內容；host 重跑 diff 比對 `diffId`，不符回 `STALE`、畫面重讀。🔴 兩個都進 `PROXIED_CHANNELS`、`path-aware-channels.ts`（`first-string`）、headless channel 狀態表；不進 `HELPER_CHANNEL_ROLES`、handler 另拒 `ctx.helper`；本機與 headless 共用同一實作；既有 `git:*`（含 `git:diff`、T1212 的 channel）參數與回傳不變。"
  - "🔴 方案 C（報告 §4.2）：stage = 以 `git show :<path>` 的 bytes 為基底、依 `git diff`（index vs 工作目錄）選中的 hunk 逐行重建；unstage = 以 `HEAD:<path>` 為基底、套用 `git diff --cached` 中**沒選**的 hunk；每一行 context / `-` 都和基底比對，不符回 STALE；`hash-object -w --stdin`（🔴 **不帶 `--path`**）→ `update-index --cacheinfo <index 的 mode>,<hash>,<path>`。重建函式做成純函式，§4.3 表的全部案例（CRLF 三種組合、index 存 CRLF 後開 autocrlf、末行無換行兩案例含「只選標記後的行」、Big5、二進位拒絕、`git mv` 後改內容、`100755` 保留、部分 unstage、過期 STALE）都寫成單元測試，另用系統暫存目錄的真 git repo 跑一次整合測試。`git.ts` 補 Buffer 版 stdin / stdout（標 `BAT (T1213)`，檔頭版權與來源保留），host 處理原始 bytes、給畫面的文字另外解碼。"
  - "🔴 只能整檔（報告 §4.4，畫面顯示「只能整檔」並沿用既有整檔 stage / unstage）：二進位、超過 `git:diff` 的 5 MB 上限、rename 的部分 unstage、未追蹤檔的部分 stage（P1 不做，P2 再補；🔴 不得先 `git add -N`）、`git check-attr filter` 有值（LFS 等）、子模組、只改 mode、UTF-16 等非 ASCII 相容編碼、sparse index / `skip-worktree`。取 diff 固定 `--no-color --no-ext-diff --no-textconv --src-prefix=a/ --dst-prefix=b/`。子程序規則照 T1202：`spawn`＋timeout、`GIT_TERMINAL_PROMPT=0`、Windows `-c core.longpaths=true`、路徑放 `--` 後並經 `resolveRepoPaths`、內容走 stdin；日誌不記路徑與內容。"
  - "🔴 畫面：點「已暫存」/「變更」的檔案時帶上 `side`，各看自己那一份 diff（擴充 `GitPanel.tsx` 既有 `DiffView` 或在 `src/components/git-panel/` 新增元件，🔴 不新增前端相依）；hunk 標頭加「暫存此段」/「取消暫存此段」；成功後重讀變更清單與 diff；STALE 顯示「檔案已變更，已重新讀取」並重讀。遠端視窗照常可用；舊 bat-server 沒有新 channel 時停用按鈕（沿用 `unsupportedRemoteChannel`）。衝突檔不提供逐段（維持 T1211 的提示）。三語系字串。不做「捨棄選取的變更」。"
  - "🔴 關卡：`npm run typecheck` = 0、`npm run typecheck:electron` = 0、`npm run test:unit` 綠（負載逾時的既知偶發單跑通過即可）、`npm run test:legacy` 綠、`npx vite build` exit 0。既有 stage / unstage / commit / 衝突標示 / fetch / pull / push 測試全過（不回歸）。docs：`git-write-operations.md` 補逐段 stage 的規則與已知限制；CLAUDE.md 只在「Git 面板的寫入操作」節改，仍 ≤ 6 行，全檔不得超過目前字元數（上限 100,000，要同時精簡）。不跑 e2e 與實機；worktree 沒有 `node_modules` 時以 junction 指到主 checkout，收尾移除。"
  - "🔴 API 額度 Worker（`CT_RUN_MODE=print`）：不啟動背景子代理、不用 Workflow；範圍太大時的停止條件：host 重建函式＋兩個 channel＋單元 / 整合測試先完成並過關卡，畫面做不完就回報 PARTIAL 並列出剩下的項目，不要犧牲關卡。公開 repo（D176）：不寫家目錄路徑、真名、權杖。yolo：不得問使用者。Git：只 commit affects_files；不 push。"
---

# T1213 — Git 面板逐段 stage / unstage（P1）

## 元資料
- **工單編號**：T1213
- **狀態**：DONE
- **建立時間**：2027-01-02 17:42 (UTC+8)
- **intervention_type**：context-dependent

## 目標

Git 面板可以一段一段（hunk）暫存與取消暫存：點「變更」裡的檔案看工作目錄對 index 的 diff、按「暫存此段」；點「已暫存」的檔案看 index 對 HEAD 的 diff、按「取消暫存此段」。寫進 index 的內容由 host 以方案 C 重建，錯誤時拒絕而不是寫壞 index。

## 範圍

見 memory_overrides。依據 T1210 報告 §4.2～§4.4、§5、§6 P1。逐行選取（P2）不在本單。

## 驗收

- 關卡全綠（memory_overrides 第 5 點）
- §4.3 全部案例的單元測試＋真 git repo 整合測試通過
- 「只能整檔」的情況都不提供逐段按鈕
- 既有 Git 面板功能不回歸

## 預期產出

- 產品程式與測試、`docs/agent-guide/git-write-operations.md` 更新
- 回報區列：新 channel 形狀、「只能整檔」判斷表、測試案例對照表、未實測項目

---

## 回報區

> 以下由 sub-session 填寫，請勿在指揮塔 session 中編輯

### 完成狀態

- **狀態**：DONE（P1 全部完成：host 重建函式＋兩個 channel＋單元 / 整合測試＋畫面；關卡全綠）
- **session_id**：0ef7da58-4826-4a5d-9812-5e645d6c6953
- **執行模式**：`CT_MODE=yolo`、`CT_INTERACTIVE=0`、`CT_RUN_MODE=print`（沒有問使用者、沒有背景子代理、沒有 Workflow）
- **提問**：無

### 落點檢查

- **結果**：PASS
- C-0：`repo` = `better-agent-terminal`，`basename "$CT_HOME"` = `better-agent-terminal` → PASS
- C-1：工單在 `$CT_HOME/_ct-workorders/` 下 → PASS；C-3：`affects_files` 前 5 項（去掉萬用字元後）都存在 → PASS；C-2：工單沒有 `branch` 欄位
- worktree：`CT_HOME` 已設定、`CT_WORKTREE_BRANCH` = `ct/T1213`；`BAT_WORKSPACE_ID` = `8f9f46c0-94d8-40b7-88b4-731e5fd88bbf`（只記錄）

### SHA 證據

- **branch**：`ct/T1213`
- **base_sha**：`6ceb4acfe2e96dbcc1fd0323ff401ae048d05e34`
- **validated_sha**：`7ceb38f857e5d1e316f9db386e133991662df839`
- **head_sha**：`7ceb38f857e5d1e316f9db386e133991662df839`（與 validated_sha 相同）
- 產品 commit：`6d85372b`（host：重建函式、channel、測試）、`7ceb38f8`（畫面、語系、CSS、docs、CLAUDE.md）
- 收尾時 `git -C "$CT_WORKTREE" status --porcelain --ignored` 為空（node_modules junction 已移除、`dist` / `dist-electron` 已刪）

### 產出摘要

**host（`electron/`）**
- `electron/git/vscode-git/hunk-stage.ts`（新，BAT 程式）：純函式 `parseGitDiff`（一個檔案的 diff → hunk，每行保留原始 bytes，CRLF 的 `\r` 留在內容裡）、`rebuildBlob`（方案 C：context / 沒取的 `-` 照抄基底、取的 `-` 丟掉、取的 `+` 寫入；接在沒換行的行之後先補換行（依基底用 LF 或 CRLF）；每個 context / `-` 行都和基底比 bytes 與「無結尾換行」旗標，不符丟 `StaleDiffError`）、`takeHunks`、`looksBinary`。行層級選取已在純函式支援（給 P2），channel 只收整個 hunk。
- `electron/git/vscode-git/git.ts`：加 `Git.execBuffer` / `Repository.execBuffer` 與 `BufferExecOptions`、`BatGitErrorCodes.OutputTooLarge`（檔頭 BAT (T1213) 第 10 點；`_exec` 不變，版權與來源保留）。
- `electron/git/vscode-git/bat-git-service.ts`：`fileDiff` / `stageHunks`、`GIT_FILE_DIFF_ARGS`、`GIT_FILE_DIFF_MAX_BYTES`（5 MB）、`GIT_STAGE_HUNKS_MAX`、timeout 加 `diff` / `read`（10 s）；寫入在同一 repo 佇列內重讀 diff 比對 `diffId`。
- `electron/handlers/git.ts`：註冊 `git:file-diff` / `git:stage-hunks`，`ctx.helper` → `FORBIDDEN`。
- `electron/preload.ts`、`src/types/electron.d.ts`：`getFileDiff` / `stageHunks`。
- `electron/remote/protocol.ts`（`PROXIED_CHANNELS`）、`path-aware-channels.ts`（`first-string`）、`headless-channel-status.ts`（註解：上線）；`HELPER_CHANNEL_ROLES` 未動。
- `src/components/git-panel/git-write-types.ts`：`GitDiffSide`、`GitWholeFileReason`、`GitDiffLine` / `GitDiffHunk` / `GitFileDiffResult`，錯誤碼加 `STALE` / `WHOLE_FILE_ONLY`。

**畫面**
- `src/components/git-panel/HunkDiffView.tsx`（新）：一側的 diff（上方標示「已暫存的變更（index 對 HEAD）」/「未暫存的變更（工作目錄對 index）」），每個 hunk 標頭「暫存此段」/「取消暫存此段」；成功後重讀清單與 diff；`STALE` 顯示「檔案已變更，已重新讀取。」並重讀；只能整檔顯示原因、不顯示按鈕（沒有 hunk 時下面顯示舊 diff）；舊 server / preload 沒有函式 → 改回舊 diff。
- `WorkingChangesPanel.tsx`：點「已暫存」/「變更」的列帶 `side`，選取標示也分兩側；衝突列不帶 side（維持 T1211）。
- `GitPanel.tsx`：`selectedSide`、`hunkUnsupported`、舊 diff 載入抽成 `loadLegacyDiff`；逐段操作後重讀狀態與清單。沒有新增前端相依。
- `src/styles/file-browser.css`：`.git-hunk-*`；三語系 `git.hunk.*` 與兩個錯誤碼字串。

**文件**
- `docs/agent-guide/git-write-operations.md`：新節〈逐段 stage / unstage（T1213）〉（必守規則、channel、只能整檔判斷表、測試對照、已知限制），唯一實作表與驗證清單補上。
- `CLAUDE.md`「Git 面板的寫入操作」節：加一行逐段規則，節內 6 行（含標題下 5 個項目），全檔 99,991 → 99,987 字元（同節精簡換出空間）。

### 新 channel 形狀

| channel | 參數 | 成功回傳 |
|---|---|---|
| `git:file-diff` | `(cwd, path, side: 'unstaged' \| 'staged')` | `{ ok: true, side, diffId, headerLines, hunks: [{ header, oldStart, oldCount, newStart, newCount, lines: [{ kind, oldNo, newNo, text, noEol? }] }], wholeFileOnly }` |
| `git:stage-hunks` | `(cwd, path, side, diffId, hunks: number[])` | `{ ok: true }`（`unstaged` = 暫存、`staged` = 取消暫存） |

- `diffId` = `sha256(side + "\0" + 原始 diff bytes)`（64 位十六進位）；名稱採工單建議的 `git:stage-hunks`（只收整個 hunk）。
- 失敗碼：`STALE`、`WHOLE_FILE_ONLY`，其餘沿用 T1202。
- 寫入：`hash-object -w --stdin`（不帶 `--path`）→ `update-index --cacheinfo <index mode>,<hash>,<path>`。

### 「只能整檔」判斷表

| 原因 | 條件 |
|---|---|
| `conflict` | index 有 stage 1–3 |
| `untracked` | `unstaged` 側且不在 index（或 intent-to-add 的 `new file`）；沒有 `git add -N` |
| `too-large` | diff > 5 MB（子程序在超過時即被結束） |
| `unparsable` | diff 不是單一檔案或行數對不上 |
| `binary` | `Binary files … differ` / `GIT binary patch`；寫入前基底 blob 有 NUL 也拒絕 |
| `submodule` | mode `160000` / `Subproject commit` |
| `rename` | diff 有 `rename from` / `copy from` |
| `new-file` | `staged` 側且 HEAD 沒有這個路徑（含 `git mv` 後的新路徑 → rename 的部分 unstage） |
| `deleted` | 這一側刪除了檔案 |
| `mode-only` | 沒有 hunk、只有 mode 變更 |
| `filter` / `encoding` | `check-attr filter working-tree-encoding` 有值（LFS、UTF-16…） |
| `skip-worktree` | `ls-files -v` 為 `S` 或小寫，或 `index.sparse=true` |

### 測試案例對照表（T1210 §4.3）

| 案例 | 單元 `git-hunk-stage.test.ts` | 真 git `git-hunk-stage-handlers.test.ts` |
|---|---|---|
| LF 兩個 hunk 只 stage 第一個 | ✅ | ✅（並確認兩側 diff 各自只剩對應 hunk） |
| 一段新增兩行只取第一行 | ✅（行層級） | —（channel 只收整個 hunk） |
| 工作檔 CRLF、`autocrlf=true`、index LF | ✅ | ✅ index 維持 LF |
| index 與工作檔都 CRLF、`autocrlf=false` | — | ✅ |
| index 存 CRLF、之後才開 `autocrlf=true` | — | ✅ index 維持 CRLF |
| 末行無換行、改最後一行 | ✅ | ✅ |
| 末行無換行、補換行並新增一行 | ✅ | ✅ |
| 只選標記後的行 / 標記前的行 | ✅（結果 `a\nb\nj\nk\n`，不是方案 B 的 `jk`） | — |
| Big5 只 stage 一段 | ✅ | ✅（bytes 一致、顯示 U+FFFD） |
| 二進位拒絕 | ✅ | ✅ `WHOLE_FILE_ONLY` |
| `git mv` 後改內容 | — | ✅ |
| `100755` 保留 | — | ✅ |
| 部分 unstage | ✅ | ✅（工作檔不變） |
| 過期 STALE | ✅（4 種不符） | ✅（diffId 不符、索引超出；index 未變） |
| 只能整檔：未追蹤 / 新檔 / 刪除 / 只改 mode / LFS / >5 MB / 衝突、參數檢查、helper 拒絕、channel 配置、日誌不含路徑 | — | ✅ |

另：`src/components/__tests__/git-panel-hunk-t1213.test.tsx`（7 項）：兩側各自的 diff 與按鈕、按鈕只送索引＋diffId、成功後重讀、`STALE`、只能整檔（有 / 沒有 hunk）、舊 server 改回舊 diff、衝突檔維持舊 diff。`git-handlers.test.ts` 的 channel 清單改為 34 個。

### 驗證

| 關卡 | 結果 |
|---|---|
| `npm run typecheck` | 0 錯誤 |
| `npm run typecheck:electron` | 0 錯誤 |
| `npm run test:unit` | exit 0：729 檔通過 / 2 略過；12,717 通過 / 44 略過（沒有偶發失敗） |
| `npm run test:legacy` | exit 0：33 檔、472 項通過 |
| `npx vite build` | exit 0 |
| 既有 Git 面板測試（stage / unstage / commit / 衝突 / fetch / pull / push、headless、path-aware coverage） | 全過（包含在 test:unit 內，另單跑 git 相關 6 檔 333 項通過） |

- 依賴：worktree 沒有 `node_modules`，以 junction 指到主 checkout，收尾已移除（主 checkout 的 `node_modules` 完好）。

### 未實測項目

- 沒有跑 e2e 與實機（工單範圍）：實際 Electron 視窗點按鈕、遠端（WSL / SSH / Docker）視窗的逐段操作、舊 bat-server 的停用行為都只有單元 / 元件測試。
- 遠端只驗證 channel 配置（`PROXIED_CHANNELS`、`first-string`、headless 未列不支援、不在 `HELPER_CHANNEL_ROLES`），沒有走 wss harness 的逐段整合測試。
- macOS / Linux 的真 git 整合測試沒跑（本機 Windows、Git for Windows）。
- `skip-worktree` / `index.sparse`、`working-tree-encoding`、子模組的判斷有程式但沒有真 git 測試。
- 長 diff（數千行）的畫面效能沒有量（P3 的虛擬捲動不在本單）。

### 遭遇問題

- 〈塔台補充〉檢查：§ Tower Addenda Check 的節點 1（驗證前）與節點 2（產品 commit 前）沒有在當下執行，收尾前（節點 3）補跑一次，沒有任何 `## 塔台補充（…）` 段落，不影響結果。
- 整合測試第一次跑時 1 項失敗，原因是測試自己 import 了不存在的 `PATH_AWARE_CHANNELS`（實際匯出是 `PATH_ARG_SCHEMA`），修正後通過；產品程式沒有改。

### 互動紀錄

- 無（yolo＋print，沒有提問）。

### 後續建議

- P2（逐行選取）：純函式 `rebuildBlob` 已支援行層級 `take(hunk, line)`，channel 可擴成 `selection: [{ hunk, lines }]`；同時補未追蹤檔的部分 stage（空基底＋`update-index --add`）與 rename 的部分 unstage（`HEAD:<舊路徑>` 當基底）。
- 安裝版自動化驗收：實機點「暫存此段」/「取消暫存此段」，含一個遠端視窗與一個舊 bat-server。

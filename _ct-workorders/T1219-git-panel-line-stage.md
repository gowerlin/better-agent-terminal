---
schema_version: 1
schema_kind: workorder
id: T1219
title: "Git 面板逐行 stage / unstage P2（PLAN-081）：行選取＋「暫存選取的行」/「取消暫存選取的行」、未追蹤檔部分 stage、rename 部分 unstage"
type: implementation
status: DONE
repo: better-agent-terminal
project: PLAN-081
priority: P2
sizing: M
isolation: worktree
credit: api
api_max_budget_usd: 15.21
api_cost_usd: 5.75
merged_by: T1221
merged_into_main: "ead19f2c8f9eda7afdbb3462c0bdb93616d49aec"
created_at: "2027-01-02T19:20:31+08:00"
started_at: "2027-01-02T19:25:14+08:00"
updated_at: "2027-01-02T19:39:24+08:00"
completed_at: "2027-01-02T19:39:24+08:00"
session_ids:
  - "94e1ebe1-7e2f-404f-8010-9a503ee1c371"
depends_on: []
related:
  - "D1188（開單）；T1210 研究報告 `_ct-workorders/research/T1210-git-partial-stage-diff.md` §4.4（未追蹤檔、rename 兩列）、§5（`git:stage-lines` 形狀）、§6 P2"
  - "T1213 P1（`ct/T1213` 回報區：`hunk-stage.ts` 的 `rebuildBlob` 已支援行層級、channel 只收整個 hunk；「只能整檔」判斷表的 `untracked` / `rename` / `new-file` 三列是本單要打開的）；都已在 `main`"
  - "CLAUDE.md「Git 面板的寫入操作（PLAN-081 / T1202）」「Child Process Spawning」；`docs/agent-guide/git-write-operations.md`〈逐段 stage / unstage（T1213）〉"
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
  - _ct-workorders/T1219-git-panel-line-stage.md
renew_count: 0
worker_question_timeout: 0
interaction:
  mode_hint: yolo
  interactive: false
  intervention_type: context-dependent
memory_overrides:
  - "🔴 範圍＝T1210 報告 §6 P2＋§4.4 的兩項整檔限制：① 逐行選取：`HunkDiffView` 加行選取（點選、Shift 範圍選、拖曳；鍵盤：上下移動、空白鍵切換），刪除行與新增行可分開選，context 行不可選；hunk 標頭保留「暫存此段」/「取消暫存此段」，有選取時另有「暫存選取的行」/「取消暫存選取的行」。② 未追蹤檔部分 stage：以空內容為基底、讀工作檔的行（或 `git diff --no-index`），`update-index --add --cacheinfo <mode>,<hash>,<path>`（Windows 或 `core.filemode=false` → `100644`；其他平台依執行位元 `100755` / `100644`）；🔴 不得 `git add -N`。③ rename 的部分 unstage：`staged` 側是 rename 時以 `HEAD:<舊路徑>` 當基底、套用沒選的行，寫回新路徑。不做：P3（上色、並排、行內差異、虛擬捲動）、「捨棄選取的變更」、衝突處理、進度推送事件、BAT 內 askpass。"
  - "🔴 channel：新增 `git:stage-lines(cwd, path, side, diffId, selection: [{ hunk, lines: number[] }])`（`lines` 是該 hunk 內 `lines` 陣列的索引，只能指 `+` / `-` 行）或擴充 `git:stage-hunks` 收行選取——擇一，回報寫理由；🔴 既有 `git:stage-hunks` / `git:file-diff` 的參數與回傳**向下相容**（舊呼叫逐字照舊）。`git:file-diff` 要讓未追蹤檔（`unstaged`）與 rename（`staged`）回傳可選的 hunk，而不是 `wholeFileOnly`；其他「只能整檔」原因（二進位、過大、filter、子模組、mode-only、skip-worktree、衝突、編碼…）不變。只傳索引與 `diffId`、不傳內容；host 重跑 diff 比對 `diffId`，不符 `STALE`。新 channel 進 `PROXIED_CHANNELS`、`path-aware-channels.ts`（`first-string`）、headless 狀態表；不進 `HELPER_CHANNEL_ROLES`、handler 另拒 `ctx.helper`。舊 bat-server 沒有新 channel 時行選取按鈕停用（沿用 `unsupportedRemoteChannel`），逐段照舊可用。"
  - "🔴 正確性：重建沿用 `rebuildBlob`（方案 C），每個 context / `-` 行與基底比對，不符 `STALE`；`hash-object -w --stdin` 不帶 `--path`。單元測試涵蓋：只選 `-`、只選 `+`、混選、同一 hunk 跨兩段選取、末行無換行（只選標記前 / 後）、CRLF、Big5、未追蹤檔部分 stage（含執行位元 / Windows）、未追蹤檔全選 = 整檔、rename 部分 unstage（新路徑保留、內容正確、`git status` 仍認得 rename 或照實記錄）、過期 STALE；另用系統暫存目錄的真 git repo 跑整合測試。子程序規則照 T1202 / T1213（`spawn`＋timeout、`GIT_TERMINAL_PROMPT=0`、Windows `-c core.longpaths=true`、路徑在 `--` 後經 `resolveRepoPaths`、內容走 stdin；日誌不記路徑與內容）。"
  - "🔴 關卡：`npm run typecheck` = 0、`npm run typecheck:electron` = 0、`npm run test:unit` 綠（負載逾時的既知偶發單跑通過即可）、`npm run test:legacy` 綠、`npx vite build` exit 0；既有 Git 面板功能（整檔 stage / unstage / commit / amend、逐段、衝突標示、fetch / pull / push、AI 訊息）測試全過（不回歸）。三語系字串。docs：`git-write-operations.md` 補逐行規則、判斷表更新、已知限制；CLAUDE.md 只在「Git 面板的寫入操作」節改，🔴 全檔字元數不得增加（上限 100,000，要同節精簡）。不跑 e2e 與實機；worktree 沒有 `node_modules` 時以 junction 指到主 checkout，收尾移除。"
  - "🔴 平行：BUG-292 修正單 T1220 同時在 `electron/git/vscode-git/git.ts`（spawn env 的 `LC_ALL` / `LANG`）與 `docs/agent-guide/git-write-operations.md` 另一節工作；本單不要改那兩行 env、不要改 docs 中與 locale 相關的段落。"
  - "🔴 API 額度 Worker（`CT_RUN_MODE=print`）：不啟動背景子代理、不用 Workflow。停止條件：host（channel、未追蹤檔、rename、重建）＋單元 / 整合測試先完成並過關卡；畫面做不完回報 PARTIAL 並列出剩下的項目，不犧牲關卡。yolo：不得問使用者。公開 repo（D176）：不寫家目錄路徑、真名、權杖。Git：只 commit affects_files；不 push。"
---

# T1219 — Git 面板逐行 stage / unstage（P2）

## 元資料
- **工單編號**：T1219
- **任務名稱**：Git 面板逐行 stage / unstage P2
- **狀態**：DONE
- **建立時間**：2027-01-02 19:20 (UTC+8)
- **開始時間**：2027-01-02 19:25 (UTC+8)
- **完成時間**：2027-01-02 19:39 (UTC+8)
- **intervention_type**：context-dependent
- **affects_files**：見 frontmatter

## 工作量預估
- **預估規模**：中
- **Context Window 風險**：中
- **降級策略**：見 memory_overrides 最後一點

## 目標

在 T1213 的逐段 stage 上加逐行選取：使用者在 diff 裡挑幾行，按「暫存選取的行」或「取消暫存選取的行」。同時補上 P1 只能整檔的兩種情況：未追蹤檔的部分 stage、rename 的部分 unstage。錯誤時拒絕，不寫壞 index。

## 範圍

見 memory_overrides。依據 T1210 報告 §4.4、§5、§6 P2。

## 預期產出

- 產品程式與測試、`docs/agent-guide/git-write-operations.md` 更新
- 回報區列：channel 形狀（選了哪個做法與理由）、更新後的「只能整檔」判斷表、測試案例對照表、未實測項目

## 驗收條件

- [ ] 關卡全綠（memory_overrides 第 4 點）
- [ ] 單元＋真 git 整合測試涵蓋第 3 點列的案例
- [ ] 既有 Git 面板功能不回歸；舊呼叫形狀不變

## Sub-session 執行指示

> 開始前把「開始時間」填入系統時間；完成後填回報區並更新狀態與完成時間。

---

## 回報區

> 以下由 sub-session 填寫，請勿在指揮塔 session 中編輯（唯一例外：`### 待塔台決策` 的 `塔台答覆 Q-n` 行由塔台新增）

### 完成狀態
- **狀態**：DONE（host、畫面、測試、docs 全部完成；關卡全綠）
- **session_id**：94e1ebe1-7e2f-404f-8010-9a503ee1c371
- **執行環境**：`CT_MODE=yolo`、`CT_RUN_MODE=print`、`CT_INTERACTIVE=0`；worktree `CT_HOME` 已設、`CT_WORKTREE_BRANCH=ct/T1219`；`BAT_WORKSPACE_ID=8f9f46c0-94d8-40b7-88b4-731e5fd88bbf`（只記錄）
- **落點檢查**：PASS — C-0 `repo`=`better-agent-terminal` 對 `basename $CT_HOME`=`better-agent-terminal`；C-1 工單在 `$CT_HOME/_ct-workorders/` 下；C-2 無 `branch` 欄位；C-3 參考（C-0 已 PASS）
- **提問**：無（沒有需要塔台決策的事項）
- **Commit**：worktree `ct/T1219` — `6fd89455`（host＋測試）、`3d6f80ce`（畫面、語系、CSS、docs、CLAUDE.md）；工單 commit 在 `$CT_HOME`（本次收尾）；未 push

### 產出摘要
- **host**（`electron/git/vscode-git/bat-git-service.ts`）
  - 新 `stageLines(cwd, path, side, diffId, selection)`：形狀檢查 → `RepoQueue` 內重跑 `readDiffInfo` → `diffId` 比對（不符 `STALE`）→ hunk / 行索引超出 `STALE`、指到 context 行 `INVALID_ARGS` → `writeRebuilt`（`rebuildBlob` 方案 C、`take` = 該行是否被選，unstage 反向）。
  - `readDiffInfo` 重構：`DiffInfo.target`（mode、是否 `--add`、基底 blob）取代 `index`；`stageHunks` 與 `stageLines` 共用 `writeRebuilt`（`hash-object -w --stdin` 不帶 `--path` → `update-index [--add] --cacheinfo`）。`stageHunks` 參數與回傳不變。
  - 未追蹤檔（`readUntrackedInfo`）：`ls-files --others --exclude-standard` 確認未追蹤且未忽略 → `lstat`（非一般檔案、空檔仍整檔）→ 大小 / filter / encoding / 二進位檢查 → clean 內容（`hash-object -- <path>` 不寫入，和工作檔 bytes 的 blob id 相同就用工作檔；不同才 `hash-object -w` 讀回）→ BAT 組的 `@@ -0,0 +1,N @@` diff；mode：Windows 或 `core.filemode=false` → `100644`，否則看執行位元。🔴 沒有 `git add -N`。
  - rename（staged 側）：HEAD 沒有該路徑時用 `git diff --cached -M --diff-filter=R --name-status -z` 找舊路徑，diff 改 `-M -- <舊> <新>`，基底 `HEAD:<舊>`，寫回新路徑（mode 取 index）。
  - 日誌 `[git-write] stage-lines|unstage-lines files=1 <ms>ms <result>`（不含路徑）。新常數 `GIT_STAGE_LINES_MAX` = 200,000。
- **接線**：`electron/handlers/git.ts`（`git:stage-lines`，`ctx.helper` → `FORBIDDEN`）、`electron/preload.ts` / `src/types/electron.d.ts`（`stageLines`）、`electron/remote/protocol.ts`（`PROXIED_CHANNELS`）、`path-aware-channels.ts`（`first-string`）、`headless-channel-status.ts`（註解：上線）、`src/components/git-panel/git-write-types.ts`（`GitLineSelection`、原因註解）。未進 `HELPER_CHANNEL_ROLES`。
- **畫面**：`src/components/git-panel/line-selection.ts`（純函式選取模型）、`HunkDiffView.tsx`（點選切換、Shift＋點選範圍、拖曳、↑ / ↓ 移動、空白鍵切換、Shift＋↑ / ↓ 延伸；工具列「已選取 N 行」「暫存選取的行」/「取消暫存選取的行」「清除選取」；hunk 按鈕保留；沒有 `stageLines` 或 `No handler` 時只停用行按鈕、逐段照舊）、`src/styles/file-browser.css`、三語系字串（新 6 鍵＋`untracked` / `new-file` / `rename` 原因文字更新）。
- **docs**：`docs/agent-guide/git-write-operations.md` 新增〈逐行 stage / unstage（T1219）〉（必守規則、channel、畫面、測試對照、已知限制），T1213 判斷表與已知限制同步更新；未動 locale 相關段落（T1220 範圍）。
- **CLAUDE.md**：只改「Git 面板的寫入操作」節（用途、逐段規則合併逐行＋不 `git add -N`），全檔 99,963 → 99,963 字元（未增加）。
- **既有測試調整**（預期行為改變，非回歸）：`git-hunk-stage-handlers.test.ts` 的 rename staged 側由 `new-file` 改為 `null`、未追蹤檔 `untracked` 案例改用空檔；`git-handlers.test.ts` 的 channel 清單 35 → 36。
- 未改 `git.ts` spawn env（T1220 範圍）。

### channel 形狀
- 選「**新增 `git:stage-lines(cwd, path, side, diffId, selection: [{ hunk, lines: number[] }])`**」，不擴充 `git:stage-hunks`。
- 理由：① 舊 bat-server 沒有新 channel 時只有它回 `No handler`，畫面可精準地只停用「暫存選取的行」（`unsupportedRemoteChannel` / `isWriteUnsupported`），逐段照舊可用；擴充 `git:stage-hunks` 的話舊 server 會把行選取當成錯誤參數回 `INVALID_ARGS`，分不出「不支援」與「參數錯」。② `git:stage-hunks` 的參數與回傳完全不動，舊呼叫逐字照舊。
- 規則：`selection` 1～10,000 筆、`hunk` 不重複非負整數、`lines` 非空不重複非負整數、合計 ≤ 200,000；只送索引與 `diffId`；`side` `unstaged` = 暫存、`staged` = 取消暫存。
- `git:file-diff` 回傳形狀不變；未追蹤檔（`unstaged`）與偵測到的 rename（`staged`）現在回可選 hunk、`wholeFileOnly: null`。

### 「只能整檔」判斷表（更新後）
| 原因 | 條件（依序） | T1219 變化 |
|---|---|---|
| `conflict` | index 有 stage 1–3 | 不變 |
| `untracked` | `unstaged` 側、不在 index，且被忽略 / 不是一般檔案（符號連結等）/ 空檔；或 intent-to-add 的 `new file` | **縮小**：一般未追蹤文字檔改為可逐段 / 逐行 |
| `too-large` | diff（或未追蹤檔大小 / clean 內容）超過 5 MB | 不變（未追蹤檔也套用） |
| `unparsable` | diff 不是單一檔案、hunk 行數對不上 | 不變 |
| `binary` | `Binary files` / `GIT binary patch` / 前 8,000 bytes 有 NUL | 不變（未追蹤檔也套用） |
| `submodule` | mode `160000` / `Subproject commit` | 不變 |
| `rename` | `rename from` / `copy from` 但不是偵測到的 staged rename；或偵測到的 rename 沒有 hunk（100 %） | **縮小**：staged 側 rename 有內容變更時可逐段 / 逐行 |
| `new-file` | `staged` 側、HEAD 沒有該路徑且找不到 rename 舊路徑 | **縮小**：`git mv` 後的新路徑改以 `HEAD:<舊>` 為基底 |
| `deleted` | 這一側刪除了檔案 | 不變 |
| `mode-only` | 沒有 hunk、只有 mode 變更 | 不變 |
| `filter` / `encoding` | `check-attr filter working-tree-encoding` 有值 | 不變（未追蹤檔也套用） |
| `skip-worktree` | `S` / 小寫 / `index.sparse` | 不變 |

### 測試案例對照表
| 案例（memory_overrides 第 3 點） | 單元（`electron/__tests__/git-line-stage.test.ts` 上半） | 真 git 整合（同檔下半，系統暫存目錄 repo） |
|---|---|---|
| 只選 `-` | ✅ | ✅ |
| 只選 `+` | ✅ | ✅ |
| 混選 | ✅ | ✅（工作檔不變、日誌不含路徑） |
| 同一 hunk 跨兩段選取 | ✅ | ✅ |
| 末行無換行：只選標記前 / 只選標記後 | ✅ | ✅ |
| CRLF | ✅ | ✅（`autocrlf=false`） |
| Big5 | ✅ | ✅（bytes 相同） |
| 部分 unstage（反向） | ✅ | ✅ |
| 未追蹤檔部分 stage | ✅（空基底） | ✅（status `AM`、剩下的行在 unstaged 側、`100644`） |
| 未追蹤檔執行位元 / Windows | — | ✅（依平台：POSIX＋filemode `100755`；Windows 或 `core.filemode=false` `100644`；本機 Windows 跑 `100644` 分支） |
| 未追蹤檔全選 = 整檔 | ✅ | ✅（index blob id = `git hash-object`） |
| 未追蹤檔 `autocrlf=true`＋CRLF（clean 形式） | — | ✅（存 LF，走 `hash-object -w` 分支） |
| 未追蹤仍整檔（被忽略、空檔、二進位） | — | ✅（`WHOLE_FILE_ONLY`、沒進 index） |
| rename 部分 unstage | — | ✅（新路徑保留、內容正確、`git diff --cached -M` 仍是 `R`；全部 unstage 後 `R100`、原因 `rename`） |
| `git:stage-hunks` 走同一路徑（未追蹤檔整段） | — | ✅ |
| 過期 STALE、索引超出、context 行 `INVALID_ARGS`、參數形狀、路徑越界 | — | ✅（index 不變） |
| channel 配置（proxied、first-string、headless 上線、非 helper、helper `FORBIDDEN`） | — | ✅ |
| 畫面：點選 / 取消 / Shift 範圍 / 拖曳 / 鍵盤 / 送出參數 / 成功後重讀與清除 / `STALE` / 舊 server（`No handler` 與無 preload）/ 只能整檔 | `src/components/__tests__/git-panel-lines-t1219.test.tsx`（8 例，含 `line-selection.ts` 模型） | — |

**關卡**（在 `3d6f80ce` 上）：
- `npm run typecheck` exit 0；`npm run typecheck:electron` exit 0
- `npm run test:unit` exit 0：734 files passed / 2 skipped；12,784 tests passed / 49 skipped（無偶發失敗）
- `npm run test:legacy` exit 0：33 files / 472 tests passed
- `npx vite build` exit 0
- 不回歸：既有 Git 面板測試（T1202 整檔 / commit / amend、T1211 衝突、T1212 遠端、T1213 逐段、T1214 AI 訊息）全在 test:unit 內通過；`git-panel-hunk-t1213.test.tsx` 未修改即通過

### 未實測項目
- 實機（Electron 視窗內的滑鼠拖曳、鍵盤焦點外觀、選取色在深淺主題的對比）與 e2e：工單範圍不跑。
- 遠端 headless：只有 channel 配置與 path-aware coverage 測試，沒有接真的 bat-server；舊 bat-server 的「只停用行按鈕」只用 mock 的 `No handler` 錯誤驗證。
- POSIX 的 `100755` 分支：本機是 Windows，整合測試走 `100644` 分支；POSIX 分支由同一測試在 CI（Linux）執行時覆蓋。
- 大量行選取（接近 200,000 行上限）的效能與長 diff 的 render 速度（虛擬捲動屬 P3）。

### 遭遇問題
- 自己手寫的單元測試 hunk 標頭行數寫錯（`+1,3` 應為 `+1,4`），第一次執行被 `parseGitDiff` 拒絕；修正後通過。無產品問題。
- testing-library 預設會 trim 文字，context 行查詢改用不含前綴空白的文字；無產品問題。

### 互動紀錄
- [19:25] Startup：讀工單、落點檢查 PASS、`CT_RUN_MODE=print`（不問人、不等待、不啟動背景子代理與 Workflow）。
- [19:31] host＋整合測試完成（21 例過），先 commit `6fd89455`（停止條件的 host 部分已落地）。
- [19:36] 畫面、語系、CSS、docs、CLAUDE.md 完成，commit `3d6f80ce`；關卡全綠。
- 塔台補充檢查三個節點：沒有新段落。

### 隔離分支證據
- branch：`ct/T1219`
- base_sha：`a0560fc9394fcb5579cf13f084f747d5d3ae12f1`
- validated_sha：`3d6f80ce9106c49b85bd7093a17a8a52e9703ee9`
- head_sha：`3d6f80ce9106c49b85bd7093a17a8a52e9703ee9`
- validated_sha ≠ head_sha 的說明：相同，無需說明
- `git -C "$CT_WORKTREE" status --porcelain`：空；node_modules junction 已移除（只刪連結，主 checkout 的 node_modules 完好）
- 依賴：worktree 沒有 `node_modules`，照工單以 junction 指到主 checkout

### 回報時間
- 2027-01-02T19:38:31+08:00
